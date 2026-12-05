// Living-city AI: traffic driving the real OSM road graph (left-hand traffic),
// pedestrians on footpaths, a wanted system and police pursuit.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.9.4';
import { makeHuman, animateHuman, PED_PALETTES } from './characters.js?v=0.9.4';
import { Vehicle } from './vehicle.js?v=0.9.4';

export class Traffic {
  constructor(scene, world, bus) {
    this.scene = scene; this.world = world; this.bus = bus;
    this.cars = []; this.peds = []; this.police = [];
    this.wanted = 0; this.wantedTimer = 0; this.time = 0;
    this.bus.on('crime', d => this.raiseWanted(d.stars || 1));
  }

  spawnTraffic(count) {
    const edges = this.world.edges || [];
    if (!edges.length) return;
    const st = this.world.station || { x: 0, z: 0 };
    const near = edges.filter(e => {
      const m = e.pts[Math.floor(e.pts.length / 2)];
      return Math.hypot(m.x - st.x, m.z - st.z) < 1100;
    });
    const pool = near.length >= 12 ? near : edges;
    const types = ['hatch', 'sedan', 'suv', 'rickshaw', 'scooter', 'bike', 'bus'];
    const PAINTS = [0xb8352f, 0x2f6f8f, 0xd9d5cd, 0x33363c, 0x3f7a45, 0xc8a23a, 0x7a4f9e, 0xe07a4a];
    for (let n = 0; n < count; n++) {
      const type = types[n % types.length];
      const carLike = type === 'hatch' || type === 'sedan' || type === 'suv';
      const taxi = type === 'sedan' && Math.random() < 0.3;
      const paint = taxi ? 0x15171c : (carLike && Math.random() < 0.75 ? PAINTS[n % PAINTS.length] : 0);
      const car = new Vehicle(this.scene, type, 0, 0, 0, paint, taxi);
      this.resetOnEdge(car);
      this.cars.push(car);
    }
    const geo = new THREE.CapsuleGeometry(0.22, 0.9, 3, 6);
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), CONFIG.pedCount);
    inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CONFIG.pedCount * 3), 3);
    const col = new THREE.Color();
    const sp = CONFIG.spawn;
    const nearPaths = this.world.pedPaths.filter(p =>
      Math.hypot((p.x1 + p.x2) / 2 - sp.x, (p.z1 + p.z2) / 2 - sp.z) < 150);
    for (let p = 0; p < CONFIG.pedCount; p++) {
      // the first batch lives right around the spawn so the opening streets bustle
      const path = (p < 6 && nearPaths.length) ? nearPaths[p % Math.min(2, nearPaths.length)] :
        (p < 18 && nearPaths.length) ? nearPaths[p % nearPaths.length] :
        this.world.pedPaths[Math.floor(Math.random() * Math.max(1, this.world.pedPaths.length))] ||
        { x1: 0, z1: 0, x2: 10, z2: 0 };
      this.peds.push({ path, t: Math.random(), dir: Math.random() < 0.5 ? 1 : -1, speed: 0.9 + Math.random() * 0.8, alive: true, downT: 0, hp: 34, fleeT: 0, fx: 0, fz: 0 });
      col.setHSL(Math.random(), 0.45, 0.5); inst.setColorAt(p, col);
    }
    this.pedMesh = inst; this.scene.add(inst);
    // near-field LOD: the closest pedestrians become detailed walking humans
    this.pedLods = [];
    for (let i = 0; i < 12; i++) {
      const h = makeHuman(PED_PALETTES[i % PED_PALETTES.length]);
      h.group.visible = false; this.scene.add(h.group);
      this.pedLods.push(h);
    }
    for (let i = 0; i < CONFIG.policeCars; i++) {
      const pc = new Vehicle(this.scene, 'police', 0, -1000);
      pc.mesh.visible = false; this.police.push(pc);
    }
  }

  resetOnEdge(car) {
    const edges = this.world.edges;
    car.edge = edges[Math.floor(Math.random() * edges.length)];
    car.s = Math.random() * car.edge.len;
    car.dir = Math.random() < 0.5 ? 1 : -1;
    car.cruise = 7 + Math.random() * 5;
    car.axis = Math.abs(car.edge.pts[car.edge.pts.length - 1].x - car.edge.pts[0].x) >
               Math.abs(car.edge.pts[car.edge.pts.length - 1].z - car.edge.pts[0].z) ? 'x' : 'z';
    const p = this.posOn(car);
    car.pos.set(p.x, 0, p.z);
  }

  posOn(car) {
    const s = car.dir > 0 ? car.s : car.edge.len - car.s;
    return this.world.posOnPath(car.edge, s);
  }

  green(axis) { return (Math.floor(this.time / 8) % 2 === 0) ? axis === 'x' : axis === 'z'; }

  raiseWanted(stars) {
    this.wanted = Math.min(5, this.wanted + stars);
    this.wantedTimer = CONFIG.wanted.decaySeconds;
    this.bus.emit('wanted', this.wanted);
  }

  setNight(n) {
    for (const c of this.cars) c.setNight?.(n);
    for (const c of this.police) c.setNight?.(n);
    for (const c of this.rbCars || []) c.setNight?.(n);
  }

  setRain(f) { // umbrellas go up in the rain (Phase G4); the 12 near-field humans carry them
    for (const h of this.pedLods) {
      const u = h && h.parts && h.parts.umbrella;
      if (u) u.visible = f > 0.35;
    }
  }

  update(dt, player, playerVehicle) {
    this.time += dt;
    for (const car of this.cars) {
      const e = car.edge;
      const sToEnd = car.dir > 0 ? e.len - car.s : car.s;
      let speed = car.cruise * (this.slowScale ?? 1);
      if (sToEnd < 10 && !this.green(car.axis)) speed = 0;
      const pos = car.pos, f = this.forwardOn(car);
      const ahead = p => { const rel = p.clone().sub(pos); const d = rel.dot(f); return d > 0 && d < 8 && rel.clone().addScaledVector(f, -d).length() < 2.6; };
      const target = playerVehicle ? playerVehicle.pos : player.pos;
      if (ahead(target)) speed = 0;
      for (const o of this.cars) if (o !== car && ahead(o.pos)) { speed = 0; break; }
      car.s += speed * dt;
      if (car.s >= e.len) this.turnOntoNext(car);
      const p = this.posOn(car);
      // a car ploughing into the player on foot hurts
      if (!playerVehicle) {
        const pd = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
        if (pd < 1.6 && speed > 4) this.bus.emit('damage', CONFIG.combat.carHitDamage);
      }
      const ndx = p.x - car.pos.x, ndz = p.z - car.pos.z;
      if (Math.hypot(ndx, ndz) > 0.01) {
        const want = Math.atan2(ndx, ndz);
        let diff = want - car.heading;
        while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
        car.heading += diff * Math.min(1, dt * 4);
      }
      car.pos.copy(p); car.speed = speed;
      car.mesh.position.copy(p); car.mesh.rotation.y = car.heading;
    }
    this.updatePeds(dt, playerVehicle, player);
    this.updateWanted(dt, player, playerVehicle);
    this.updateRoadblock(player);
  }

  forwardOn(car) {
    const p2 = this.world.posOnPath(car.edge, Math.min(car.edge.len, (car.dir > 0 ? car.s : car.edge.len - car.s) + 2));
    const d = p2.clone().sub(car.pos); if (d.lengthSq() < 0.001) return new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
    return d.normalize();
  }

  turnOntoNext(car) {
    // arrived at the far node of the current edge; choose a continuation
    const e = car.edge;
    const endNode = car.dir > 0 ? e.b : e.a;
    const options = (this.world.adj.get(endNode) || []).filter(ei => this.world.edges[ei] !== e);
    if (!options.length) { car.dir *= -1; car.s = THREE.MathUtils.clamp(car.s, 0, e.len); return; }
    const next = this.world.edges[options[Math.floor(Math.random() * options.length)]];
    car.edge = next;
    car.dir = next.a === endNode ? 1 : -1;
    car.s = 0;
    car.axis = Math.abs(next.pts[next.pts.length - 1].x - next.pts[0].x) >
               Math.abs(next.pts[next.pts.length - 1].z - next.pts[0].z) ? 'x' : 'z';
  }

  pedPos(ped) {
    return { px: ped.path.x1 + (ped.path.x2 - ped.path.x1) * ped.t, pz: ped.path.z1 + (ped.path.z2 - ped.path.z1) * ped.t };
  }

  hitNear(player, range, dmg) {
    // damage the nearest pedestrian in front of the player; witnesses panic and run
    let best = null, bd = range;
    const f = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
    for (let p = 0; p < this.peds.length; p++) {
      const ped = this.peds[p];
      if (!ped.alive) continue;
      const q = this.pedPos(ped);
      const dx = q.px - player.pos.x, dz = q.pz - player.pos.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * f.x + dz * f.z) / (d || 1) > 0.3) { bd = d; best = ped; }
    }
    if (best) {
      best.hp -= dmg;
      if (best.hp <= 0) { best.alive = false; best.downT = 0; }
      this.panicNear(player.pos, 14);
    }
    return best;
  }

  shootNear(player, range) {
    // first living pedestrian in a tight line of fire
    let best = null, bd = range;
    const f = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
    for (const ped of this.peds) {
      if (!ped.alive) continue;
      const q = this.pedPos(ped);
      const dx = q.px - player.pos.x, dz = q.pz - player.pos.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * f.x + dz * f.z) / (d || 1) > 0.9) { bd = d; best = ped; }
    }
    if (best) { best.alive = false; best.downT = 0; this.panicNear(player.pos, 18); }
    return best;
  }

  panicNear(pos, r) {
    for (const ped of this.peds) {
      if (!ped.alive || ped.fleeT > 0) continue;
      const q = this.pedPos(ped);
      if (Math.hypot(q.px - pos.x, q.pz - pos.z) < r) ped.fleeT = 5 + Math.random() * 3;
    }
  }

  updatePeds(dt, playerVehicle, player) {
    const m = new THREE.Matrix4();
    const target = playerVehicle ? playerVehicle.pos : player ? player.pos : null;
    for (let p = 0; p < this.peds.length; p++) {
      const ped = this.peds[p];
      const span = Math.max(1, Math.hypot(ped.path.x2 - ped.path.x1, ped.path.z2 - ped.path.z1));
      if (!ped.alive) { ped.downT += dt; if (ped.downT > 12) { ped.alive = true; ped.downT = 0; ped.hp = 34; ped.t = Math.random(); ped.fx = 0; ped.fz = 0; } }
      else {
        const busy = ped.activity && ped.activity !== 'walk' && ped.fleeT <= 0;
        if (!busy) ped.t += ped.dir * ped.speed * dt / span; // G5: phone/chai/wait/shop stand their ground
        if (ped.t > 1 || ped.t < 0) { ped.dir *= -1; ped.t = THREE.MathUtils.clamp(ped.t, 0, 1); }
        if (target && Math.abs(playerVehicle ? playerVehicle.speed : 0) > 4) {
          const q = this.pedPos(ped);
          if (Math.hypot(q.px - target.x, q.pz - target.z) < 1.4) {
            ped.alive = false; this.bus.emit('crime', { stars: 1, why: 'pedestrian' });
          }
        }
      }
      const base = this.pedPos(ped);
      // panicked peds run from the player, then drift back onto their path
      if (ped.alive && ped.fleeT > 0) {
        ped.fleeT -= dt;
        if (target) {
          const dx = base.px + ped.fx - target.x, dz = base.pz + ped.fz - target.z, dl = Math.hypot(dx, dz) || 1;
          ped.fx += (dx / dl) * 3.4 * dt; ped.fz += (dz / dl) * 3.4 * dt;
        }
      } else { ped.fx *= Math.pow(0.35, dt); ped.fz *= Math.pow(0.35, dt); }
      m.setPosition(base.px + ped.fx, ped.alive ? 0.62 : 0.2, base.pz + ped.fz);
      this.pedMesh.setMatrixAt(p, m);
    }
    this.updatePedLods(dt, player, playerVehicle);
    this.pedMesh.instanceMatrix.needsUpdate = true;
  }

  updatePedLods(dt, player, playerVehicle) {
    // swap the capsule of the closest pedestrians for detailed walking humans
    const target = playerVehicle ? playerVehicle.pos : player ? player.pos : null;
    if (!target) { for (const h of this.pedLods) h.group.visible = false; this._lodPeds = []; return; }
    const near = [];
    for (let p = 0; p < this.peds.length; p++) {
      const ped = this.peds[p];
      if (!ped.alive) continue;
      const q = this.pedPos(ped);
      const d = Math.hypot(q.px + ped.fx - target.x, q.pz + ped.fz - target.z);
      if (d < 60) near.push({ p, ped, d, q });
    }
    near.sort((a, b) => a.d - b.d);
    const m = new THREE.Matrix4();
    this._lodPeds = [];
    for (let i = 0; i < this.pedLods.length; i++) {
      const h = this.pedLods[i];
      const n = near[i];
      this._lodPeds.push(n ? n.ped : null);
      if (!n) { h.group.visible = false; continue; }
      h.group.visible = true;
      const ped = n.ped;
      ped.phase = (ped.phase || Math.random() * 10) + dt * (1 + ped.speed * 0.8);
      const busy = ped.activity && ped.activity !== 'walk' && ped.fleeT <= 0;
      const speed = busy ? 0 : (ped.fleeT > 0 ? ped.speed + 2.4 : ped.speed);
      const bob = animateHuman(h, ped.phase, speed);
      h.group.position.set(n.q.px + ped.fx, bob, n.q.pz + ped.fz);
      h.group.rotation.y = ped.fleeT > 0
        ? Math.atan2(n.q.px + ped.fx - target.x, n.q.pz + ped.fz - target.z)
        : Math.atan2(ped.path.x2 - ped.path.x1, ped.path.z2 - ped.path.z1) * ped.dir;
      m.makeScale(0, 0, 0);
      this.pedMesh.setMatrixAt(n.p, m);
    }
  }

  updateRoadblock(player) {
    const want = this.wanted >= 3;
    if (want && !this.roadblock) this.spawnRoadblock(player);
    if (!want && this.roadblock) this.clearRoadblock();
    if (this.roadblock) {
      const on = Math.floor(this.time * 6) % 2 ? 0xff3344 : 0x3355ff;
      for (const car of this.roadblock) car.siren.material.color.setHex(on);
    }
  }

  spawnRoadblock(player) {
    // two police cars parked across the road ~75 m ahead of the player
    if (!this.rbCars) {
      this.rbCars = [new Vehicle(this.scene, 'police', 0, -2000), new Vehicle(this.scene, 'police', 0, -2000)];
      for (const c of this.rbCars) c.mesh.visible = false;
    }
    const f = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
    const probe = { x: player.pos.x + f.x * 75, z: player.pos.z + f.z * 75 };
    let best = null, bd = 1e9;
    for (const e of this.world.edges || []) {
      for (let i = 0; i < e.pts.length; i += 3) {
        const p = e.pts[i];
        const d = Math.hypot(p.x - probe.x, p.z - probe.z);
        if (d < bd) { bd = d; best = { p, e, i }; }
      }
    }
    if (!best) return;
    const pts = best.e.pts;
    const a = pts[Math.max(0, best.i - 2)], b = pts[Math.min(pts.length - 1, best.i + 2)];
    const rh = Math.atan2(b.x - a.x, b.z - a.z);
    const pxn = Math.cos(rh), pzn = -Math.sin(rh);
    this.roadblock = [];
    for (let i = 0; i < 2; i++) {
      const car = this.rbCars[i];
      const cx = best.p.x + pxn * (i ? 3.4 : -3.4), cz = best.p.z + pzn * (i ? 3.4 : -3.4);
      car.pos.set(cx, 0, cz);
      car.mesh.position.copy(car.pos);
      car.mesh.rotation.y = rh + (i ? 0.5 : -0.5);
      car.mesh.visible = true;
      if (!car.rbCollider) { car.rbCollider = { rb: true }; this.world.addCollider(car.rbCollider); }
      const c = car.rbCollider;
      c.minX = cx - 2.2; c.maxX = cx + 2.2; c.minZ = cz - 2.2; c.maxZ = cz + 2.2;
      this.roadblock.push(car);
    }
    this.bus.emit('toast', 'Police roadblock set up ahead!');
  }

  clearRoadblock() {
    for (const car of this.roadblock || []) {
      car.mesh.visible = false; car.pos.set(0, 0, -2000);
      if (car.rbCollider) { car.rbCollider.minX = 1e9; car.rbCollider.maxX = 1e9 + 1; car.rbCollider.minZ = 1e9; car.rbCollider.maxZ = 1e9 + 1; }
    }
    this.roadblock = null;
  }

  updateWanted(dt, player, playerVehicle) {
    if (this.wanted > 0) {
      this.wantedTimer -= dt;
      if (this.wantedTimer <= 0) { this.wanted = Math.max(0, this.wanted - 1); this.wantedTimer = CONFIG.wanted.decaySeconds; this.bus.emit('wanted', this.wanted); }
      const active = Math.min(this.wanted + 1, this.police.length);
      for (let i = 0; i < active; i++) {
        const pc = this.police[i];
        if (!pc.mesh.visible) {
          const a = player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 120, 0, (Math.random() - 0.5) * 120));
          const [cx, cz] = this.world.clampXZ(a.x, a.z, 30);
          pc.pos.set(cx, 0, cz); pc.mesh.visible = true;
        }
        const target = playerVehicle ? playerVehicle.pos : player.pos;
        const dx = target.x - pc.pos.x, dz = target.z - pc.pos.z, d = Math.hypot(dx, dz) || 1;
        const want = Math.atan2(dx, dz);
        let diff = want - pc.heading;
        while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
        pc.heading += THREE.MathUtils.clamp(diff, -1.4 * dt, 1.4 * dt);
        const spd = Math.min(26, 10 + this.wanted * 4);
        const f = new THREE.Vector3(Math.sin(pc.heading), 0, Math.cos(pc.heading));
        const nx = pc.pos.x + f.x * spd * dt, nz = pc.pos.z + f.z * spd * dt;
        let blocked = false;
        for (const c of this.world.collidersNear(nx, nz, 2))
          if (nx > c.minX - 0.7 && nx < c.maxX + 0.7 && nz > c.minZ - 0.7 && nz < c.maxZ + 0.7) { blocked = true; break; }
        if (!blocked) { pc.pos.x = nx; pc.pos.z = nz; } else pc.heading += 1.2 * dt;
        pc.mesh.position.copy(pc.pos); pc.mesh.rotation.y = pc.heading;
        pc.siren.material.color.setHex(Math.floor(this.time * 6) % 2 ? 0xff3344 : 0x3355ff);
        if (!playerVehicle && d < 3) this.bus.emit('damage', CONFIG.combat.policeContactDps * dt);
        if (d < 5 && (!playerVehicle || Math.abs(playerVehicle.speed) < 2)) {
          pc.arrestT = (pc.arrestT || 0) + dt;
          if (pc.arrestT > 1.6) { pc.arrestT = 0; this.bus.emit('arrest'); }
        } else pc.arrestT = 0;
      }
      for (let i = active; i < this.police.length; i++) { this.police[i].mesh.visible = false; this.police[i].pos.set(0, 0, -1000); }
    }
  }

  playerCollisions(playerVehicle, player) {
    if (!playerVehicle) return;
    for (const car of this.cars) {
      const d = car.pos.distanceTo(playerVehicle.pos);
      if (d < 3.4 && Math.abs(playerVehicle.speed) > 6) {
        playerVehicle.speed *= 0.4;
        this.bumpCount = (this.bumpCount || 0) + 1;
        if (this.bumpCount % 4 === 0) this.bus.emit('crime', { stars: 1, why: 'reckless driving' });
        this.bus.emit('crash');
      }
    }
  }
}
