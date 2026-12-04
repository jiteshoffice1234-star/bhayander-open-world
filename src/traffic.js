// Living-city AI: traffic on the road graph, pedestrians on footpaths,
// a wanted system and police pursuit. Distance-aware and pooled for 8GB laptops.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Vehicle, VEHICLE_TYPES } from './vehicle.js';

const LANE = 3.2; // lane offset from road centre (left-hand traffic)

export class Traffic {
  constructor(scene, world, bus) {
    this.scene = scene; this.world = world; this.bus = bus;
    this.cars = []; this.peds = []; this.police = [];
    this.wanted = 0; this.wantedTimer = 0; this.time = 0;
    this.signalPhase = 0;
    this.bus.on('crime', d => this.raiseWanted(d.stars || 1));
  }

  spawnTraffic(count) {
    const types = ['hatch', 'sedan', 'suv', 'rickshaw', 'scooter', 'bike', 'bus'];
    for (let n = 0; n < count; n++) {
      const type = types[n % types.length];
      const car = new Vehicle(this.scene, type, 0, 0);
      this.resetOnGraph(car, true);
      this.cars.push(car);
    }
    // pedestrians: pooled simple figures
    const geo = new THREE.CapsuleGeometry(0.22, 0.9, 3, 6);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const inst = new THREE.InstancedMesh(geo, mat, CONFIG.pedCount);
    inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CONFIG.pedCount * 3), 3);
    const col = new THREE.Color();
    for (let p = 0; p < CONFIG.pedCount; p++) {
      const path = this.world.pedPaths[Math.floor(Math.random() * this.world.pedPaths.length)];
      const t = Math.random();
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.peds.push({ path, t, dir, speed: 0.9 + Math.random() * 0.8, alive: true, downT: 0 });
      col.setHSL(Math.random(), 0.45, 0.5); inst.setColorAt(p, col);
    }
    this.pedMesh = inst; this.scene.add(inst);
    // police pool (hidden until wanted)
    for (let i = 0; i < CONFIG.policeCars; i++) {
      const pc = new Vehicle(this.scene, 'police', 0, -1000);
      pc.mesh.visible = false; this.police.push(pc);
    }
  }

  resetOnGraph(car, anywhere) {
    const G = CONFIG.grid;
    const i = Math.floor(Math.random() * (G + 1)), j = Math.floor(Math.random() * (G + 1));
    const horiz = Math.random() < 0.5;
    const j2 = horiz ? THREE.MathUtils.clamp(j + (Math.random() < 0.5 ? 1 : -1), 0, G) : j;
    const i2 = horiz ? i : THREE.MathUtils.clamp(i + (Math.random() < 0.5 ? 1 : -1), 0, G);
    car.edge = { a: { x: this.world.node(i, j).x, z: this.world.node(i, j).z, i, j },
                 b: { x: this.world.node(i2, j2).x, z: this.world.node(i2, j2).z, i: i2, j: j2 } };
    car.t = anywhere ? Math.random() : 0;
    car.cruise = 7 + Math.random() * 5;
    car.pos.copy(this.edgePos(car, 0));
  }

  edgePos(car, t) {
    const a = car.edge.a, b = car.edge.b;
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    // left-hand traffic: offset to the left of travel direction
    const lx = -dz / len * LANE, lz = dx / len * LANE;
    return new THREE.Vector3(a.x + dx * t + lx, 0, a.z + dz * t + lz);
  }

  green(axis) { return (Math.floor(this.time / 8) % 2 === 0) ? axis === 'x' : axis === 'z'; }

  raiseWanted(stars) {
    this.wanted = Math.min(5, this.wanted + stars);
    this.wantedTimer = CONFIG.wanted.decaySeconds;
    this.bus.emit('wanted', this.wanted);
  }

  update(dt, player, playerVehicle) {
    this.time += dt; this.signalPhase = Math.floor(this.time / 8) % 2;
    // traffic cars
    for (const car of this.cars) {
      const a = car.edge.a, b = car.edge.b;
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      const axis = Math.abs(dx) > Math.abs(dz) ? 'x' : 'z';
      const distToNode = (1 - car.t) * len;
      let speed = car.cruise;
      // traffic signal
      const approaching = distToNode < 9;
      if (approaching && !this.green(axis)) speed = 0;
      // simple avoidance: player or another car just ahead in our lane
      const pos = car.pos, f = new THREE.Vector3(dx / len, 0, dz / len);
      const ahead = p => { const rel = p.clone().sub(pos); const d = rel.dot(f); return d > 0 && d < 8 && rel.clone().addScaledVector(f, -d).length() < 2.6; };
      const target = playerVehicle ? playerVehicle.pos : player.pos;
      if (ahead(target)) speed = 0;
      for (const o of this.cars) if (o !== car && ahead(o.pos)) { speed = 0; break; }
      car.t += (speed / len) * dt;
      // wrap: reached node -> pick next edge
      if (car.t >= 1) {
        car.edge = { a: b, b: this.pickNext(b, a) }; car.t = 0;
      }
      if (car.t < 0) { car.edge = { a: a, b: a }; car.t = 0; this.resetOnGraph(car, true); }
      const p = this.edgePos(car, Math.max(0, Math.min(1, car.t)));
      const prevHeading = car.heading;
      const ndx = p.x - car.pos.x, ndz = p.z - car.pos.z;
      if (Math.hypot(ndx, ndz) > 0.01) {
        const want = Math.atan2(ndx, ndz);
        let diff = want - prevHeading;
        while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
        car.heading = prevHeading + diff * Math.min(1, dt * 4);
      }
      car.pos.copy(p); car.speed = speed;
      car.mesh.position.copy(p); car.mesh.rotation.y = car.heading;
    }
    this.updatePeds(dt, playerVehicle);
    this.updateWanted(dt, player, playerVehicle);
  }

  pickNext(node, from) {
    const G = CONFIG.grid;
    const opts = [];
    if (node.i > 0) opts.push([node.i - 1, node.j]);
    if (node.i < G) opts.push([node.i + 1, node.j]);
    if (node.j > 0) opts.push([node.i, node.j - 1]);
    if (node.j < G) opts.push([node.j, node.j + 1]);
    const cands = [];
    for (const [i, j] of opts) {
      if (i === undefined) continue;
      const n = this.world.node(i, j);
      if (n.x === from.x && n.z === from.z) continue; // no U-turns unless dead end
      cands.push(n);
    }
    const list = cands.length ? cands : [this.world.node(from.i, from.j)];
    return list[Math.floor(Math.random() * list.length)];
  }

  updatePeds(dt, playerVehicle) {
    const m = new THREE.Matrix4();
    const player = playerVehicle ? playerVehicle.pos : null;
    for (let p = 0; p < this.peds.length; p++) {
      const ped = this.peds[p];
      if (!ped.alive) { ped.downT += dt; if (ped.downT > 12) { ped.alive = true; ped.downT = 0; ped.t = Math.random(); } }
      else {
        ped.t += ped.dir * ped.speed * dt / 380;
        if (ped.t > 1 || ped.t < 0) { ped.dir *= -1; ped.t = THREE.MathUtils.clamp(ped.t, 0, 1); }
        // run over check
        if (player) {
          const px = ped.path.x1 + (ped.path.x2 - ped.path.x1) * ped.t;
          const pz = ped.path.z1 + (ped.path.z2 - ped.path.z1) * ped.t;
          if (Math.hypot(px - player.x, pz - player.z) < 1.4 && Math.abs(playerVehicle.speed) > 4) {
            ped.alive = false; this.bus.emit('crime', { stars: 1, why: 'pedestrian' });
          }
        }
      }
      const px = ped.path.x1 + (ped.path.x2 - ped.path.x1) * ped.t;
      const pz = ped.path.z1 + (ped.path.z2 - ped.path.z1) * ped.t;
      m.makeRotationY(ped.dir > 0 ? Math.atan2(ped.path.x2 - ped.path.x1, ped.path.z2 - ped.path.z1) : 0);
      m.setPosition(px, ped.alive ? 0.62 : 0.2, pz);
      this.pedMesh.setMatrixAt(p, m);
    }
    this.pedMesh.instanceMatrix.needsUpdate = true;
  }

  updateWanted(dt, player, playerVehicle) {
    if (this.wanted > 0) {
      this.wantedTimer -= dt;
      if (this.wantedTimer <= 0) { this.wanted = Math.max(0, this.wanted - 1); this.wantedTimer = CONFIG.wanted.decaySeconds; this.bus.emit('wanted', this.wanted); }
      // deploy police
      const active = Math.min(this.wanted + 1, this.police.length);
      for (let i = 0; i < active; i++) {
        const pc = this.police[i];
        if (!pc.mesh.visible) {
          const a = player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 120, 0, (Math.random() - 0.5) * 120));
          pc.pos.set(THREE.MathUtils.clamp(a.x, -300, 300), 0, THREE.MathUtils.clamp(a.z, -300, 300));
          pc.mesh.visible = true;
        }
        // pursuit: steer toward player, world-collision aware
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
        // arrest: player stopped near police for a beat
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
        playerVehicle.speed *= 0.4; car.cruise = Math.max(2, car.cruise); this.bumpCount = (this.bumpCount || 0) + 1;
        if (this.bumpCount % 4 === 0) this.bus.emit('crime', { stars: 1, why: 'reckless driving' });
        this.bus.emit('crash');
      }
    }
  }
}
