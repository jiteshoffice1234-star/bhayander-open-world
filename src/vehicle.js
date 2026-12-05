// Drivable vehicles: arcade kinematic physics tuned for low-end hardware.
// India drives on the left; turning and collision reflect that.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.9.4';

export const VEHICLE_TYPES = {
  hatch: { name: 'Maruti-style hatchback', maxFwd: 30, accel: 11, hand: { turn: 1.0, brake: 1.0 }, color: 0xdd4444, len: 3.6, wid: 1.6, h: 1.4 },
  sedan: { name: 'Sedan', maxFwd: 34, accel: 12, hand: { turn: 0.95, brake: 0.95 }, color: 0x2266cc, len: 4.3, wid: 1.7, h: 1.35 },
  suv: { name: 'SUV', maxFwd: 32, accel: 10, hand: { turn: 0.85, brake: 0.9 }, color: 0x2e2e34, len: 4.6, wid: 1.9, h: 1.8 },
  bike: { name: 'Motorcycle', maxFwd: 30, accel: 14, hand: { turn: 1.35, brake: 1.15 }, color: 0x111111, len: 1.9, wid: 0.7, h: 1.1 },
  scooter: { name: 'Scooter', maxFwd: 22, accel: 10, hand: { turn: 1.3, brake: 1.1 }, color: 0x33aa77, len: 1.7, wid: 0.65, h: 1.05 },
  rickshaw: { name: 'Auto-rickshaw', maxFwd: 20, accel: 8, hand: { turn: 1.1, brake: 0.85 }, color: 0xf5c518, len: 2.8, wid: 1.4, h: 1.8 },
  bus: { name: 'BEST-style bus', maxFwd: 20, accel: 5, hand: { turn: 0.6, brake: 0.75 }, color: 0x8b2f2f, len: 10, wid: 2.4, h: 3.0 },
  police: { name: 'Police jeep', maxFwd: 33, accel: 12, hand: { turn: 1.05, brake: 1.0 }, color: 0x1c3f9c, len: 4.4, wid: 1.8, h: 1.7 }
};

// night headlight beams: apex at the lamp, cone fanning forward (+z)
const BEAM_GEO = new THREE.ConeGeometry(0.75, 5.5, 10, 1, true);
BEAM_GEO.translate(0, -2.75, 0);
const BEAM_MAT = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

export class Vehicle {
  constructor(scene, type, x, z, heading = 0, paint = 0, taxi = false) {
    this.paint = paint; this.taxi = taxi;
    this.type = type; this.spec = VEHICLE_TYPES[type];
    this.pos = new THREE.Vector3(x, 0, z);
    this.heading = heading; this.speed = 0; this.steerVis = 0;
    this.driver = null; // player reference when occupied
    this.hp = 100; this.blinkT = 0; this._indSide = null; this._brakeOn = false;
    this.fuel = CONFIG.life.fuelMax * 0.6; // starts just over half a tank
    this.mesh = this.buildMesh();
    this.mesh.position.copy(this.pos);
    scene.add(this.mesh);
  }

  buildMesh() {
    const g = new THREE.Group(); const s = this.spec;
    const body = new THREE.Mesh(new THREE.BoxGeometry(s.wid, s.h * 0.55, s.len), new THREE.MeshLambertMaterial({ color: this.paint || s.color }));
    body.position.y = s.h * 0.5; g.add(body); this.bodyMesh = body; this.paintHex = this.paint || s.color;
    if (this.type !== 'bike' && this.type !== 'scooter') {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(s.wid * 0.9, s.h * 0.4, s.len * 0.5), new THREE.MeshLambertMaterial({ color: 0x222831 }));
      cabin.position.set(0, s.h * 0.95, -s.len * 0.05); g.add(cabin);
      // glass band so the cabin reads as windows, not a black box
      const glass = new THREE.Mesh(new THREE.BoxGeometry(s.wid * 0.94, s.h * 0.17, s.len * 0.42), new THREE.MeshLambertMaterial({ color: 0x9fc8dd }));
      glass.position.set(0, s.h * 0.97, -s.len * 0.05); g.add(glass);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10), new THREE.MeshLambertMaterial({ color: 0x14141a }));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(sx * (s.wid / 2), 0.34, sz * (s.len / 2 - 0.7));
        g.add(wheel); (this.wheels ||= []).push(wheel);
      }
    } else {
      for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 10), new THREE.MeshLambertMaterial({ color: 0x14141a }));
        wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.3, sz * 0.7); g.add(wheel);
        (this.wheels ||= []).push(wheel);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7), new THREE.MeshLambertMaterial({ color: 0x555555 }));
      bar.position.set(0, s.h * 0.9, 0.5); bar.rotation.x = Math.PI / 2.4; g.add(bar);
      if (this.type === 'scooter') {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(s.wid * 0.85, s.h * 0.3, s.len * 0.75), new THREE.MeshLambertMaterial({ color: this.paint || s.color }));
        deck.position.set(0, s.h * 0.45, 0); g.add(deck);
        const shield = new THREE.Mesh(new THREE.BoxGeometry(s.wid * 0.8, s.h * 0.5, 0.08), new THREE.MeshLambertMaterial({ color: this.paint || s.color }));
        shield.position.set(0, s.h * 0.62, s.len * 0.3); g.add(shield);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.55), new THREE.MeshLambertMaterial({ color: 0x22242a }));
        seat.position.set(0, s.h * 0.72, -0.15); g.add(seat);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
        lamp.position.set(0, s.h * 0.75, s.len * 0.42); g.add(lamp);
      } else {
        const tankM = new THREE.Mesh(new THREE.BoxGeometry(s.wid * 0.5, s.h * 0.28, s.len * 0.4), new THREE.MeshLambertMaterial({ color: this.paint || s.color }));
        tankM.position.set(0, s.h * 0.62, 0.1); g.add(tankM);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.6), new THREE.MeshLambertMaterial({ color: 0x22242a }));
        seat.position.set(0, s.h * 0.6, -0.3); g.add(seat);
      }
    }
    // head/tail lights
    const hl = new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), tl = new THREE.MeshBasicMaterial({ color: 0x882020 });
    this.tailMat = tl;
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), hl);
      h.position.set(sx * s.wid * 0.32, s.h * 0.55, s.len / 2 + 0.02); g.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), tl);
      t.position.set(sx * s.wid * 0.32, s.h * 0.55, -s.len / 2 - 0.02); g.add(t);
    }
    // amber indicators: a corner lamp on each side, front and rear (Phase G6)
    this.indL = new THREE.Group(); this.indR = new THREE.Group();
    const indMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
    for (const sx of [-1, 1]) {
      const grp = sx < 0 ? this.indL : this.indR;
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), indMat);
      f.position.set(sx * (s.wid / 2 + 0.02), s.h * 0.55, s.len / 2 - 0.15); grp.add(f);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), indMat);
      r.position.set(sx * (s.wid / 2 + 0.02), s.h * 0.55, -s.len / 2 + 0.15); grp.add(r);
      g.add(grp); grp.visible = false;
    }
    // smoke plume shown when badly damaged
    this.smoke = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0.45 }));
    this.smoke.position.set(0, s.h * 1.05, s.len * 0.28); this.smoke.visible = false; g.add(this.smoke);
    this.headlights = hl;
    if (this.taxi) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.45), new THREE.MeshLambertMaterial({ color: 0xf5c518 }));
      sign.position.set(0, s.h * 1.02, s.len * 0.1); g.add(sign);
    }
    if (this.type === 'police') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.4), new THREE.MeshBasicMaterial({ color: 0xff3344 }));
      bar.position.set(0, s.h * 1.3, 0); g.add(bar); this.siren = bar;
    }
    // night headlight beams
    this.beams = new THREE.Group();
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(BEAM_GEO, BEAM_MAT);
      b.rotation.x = -Math.PI / 2;
      b.position.set(sx * s.wid * 0.3, s.h * 0.5, s.len * 0.55);
      this.beams.add(b);
    }
    this.beams.visible = false;
    g.add(this.beams);
    g.traverse((o) => { if (o.isMesh && !(o.material && o.material.blending === THREE.AdditiveBlending)) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  setNight(n) { this.beams.visible = !!n; }

  setBrake(on) { // tail lights flare when slowing (Phase G6)
    if (this.tailMat) this.tailMat.color.setHex(on ? 0xff3311 : 0x882020);
    this._brakeOn = !!on;
  }

  setIndicator(side, on) { // 'L' | 'R' | null; blink handled in update
    this._indSide = on ? side : null;
    if (!on) { this.indL.visible = false; this.indR.visible = false; }
  }

  applyDamage(d) { // damage state: darker paint, a lean, a slower top speed, smoke when bad
    this.hp = Math.max(0, this.hp - d);
    const hits = Math.min(3, Math.floor((100 - this.hp) / 25) + (this.hp < 100 ? 1 : 0));
    if (this.bodyMesh) this.bodyMesh.material.color.setHex(this.paintHex).multiplyScalar(1 - 0.12 * hits);
    this.smoke.visible = this.hp < 35;
    return this.hp <= 0;
  }

  get forward() { return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)); }

  update(dt, input, world) {
    const p = CONFIG.physics, s = this.spec;
    let throttle = 0, steer = 0, brake = false, hand = false;
    if (this.driver) {
      if (input.down('KeyW')) throttle = 1;
      if (input.down('KeyS')) throttle = -1;
      if (input.down('KeyA')) steer = 1;
      if (input.down('KeyD')) steer = -1;
      if (input.down('Space')) hand = true;
      if (input.pressed('KeyH')) this.honk?.();
    } else throttle = 0;
    // fuel: burn while the player drives, stall the engine when dry
    if (this.driver) {
      this.fuel = Math.max(0, this.fuel - (Math.abs(throttle) * CONFIG.life.drainPerSec + CONFIG.life.idleDrain) * dt);
      if (this.fuel <= 0) throttle = 0;
    }
    // damage caps top speed and dulls acceleration (Phase G6)
    const maxF = s.maxFwd * (0.45 + 0.55 * (this.hp / 100));
    // longitudinal
    if (throttle > 0) this.speed += s.accel * dt * (1 - Math.min(1, this.speed / maxF));
    else if (throttle < 0 && this.speed > -p.carMaxRev) this.speed -= s.accel * 0.6 * dt;
    else this.speed *= (1 - p.drag * dt);
    if (hand) this.speed *= (1 - p.handbrakeGrip * dt);
    this.speed = THREE.MathUtils.clamp(this.speed, -p.carMaxRev, maxF);
    // steering scaled down at speed, reversed when going backwards; per-type curve
    const grip = (hand ? 1.8 : 1.0) * (s.hand ? s.hand.brake : 1.0);
    const spd = Math.abs(this.speed);
    this.heading += steer * p.turnRate * (s.hand ? s.hand.turn : 1.0) * grip * dt * Math.min(1, spd / 6) * Math.sign(this.speed || 1);
    // brake lights: slowing down under power or braking to a stop
    const braking = hand || (Math.abs(this.speed) > 0.5 && (throttle === 0 || Math.sign(throttle) !== Math.sign(this.speed)));
    if (braking !== this._brakeOn) this.setBrake(braking);
    // integrate
    const f = this.forward;
    const nx = this.pos.x + f.x * this.speed * dt, nz = this.pos.z + f.z * this.speed * dt;
    // collision against building AABBs using a coarse 3-point probe
    const probe = [new THREE.Vector3(nx, 0, nz),
      new THREE.Vector3(nx + f.x * s.len / 2, 0, nz + f.z * s.len / 2),
      new THREE.Vector3(nx - f.x * s.len / 2, 0, nz - f.z * s.len / 2)];
    let blocked = false;
    for (const pt of probe) {
      for (const c of world.collidersNear(pt.x, pt.z, 2)) {
        if (pt.x > c.minX - 0.6 && pt.x < c.maxX + 0.6 && pt.z > c.minZ - 0.6 && pt.z < c.maxZ + 0.6) { blocked = true; break; }
      }
      if (blocked) break;
    }
    if (blocked && world.inBounds(this.pos.x, this.pos.z)) {
      if (this.driver && Math.abs(this.speed) > 7) this.applyDamage(Math.abs(this.speed) * 0.55); // a hard wall hit hurts the car
      this.speed *= -0.25; // small bounce
    } else { this.pos.x = nx; this.pos.z = nz; }
    [this.pos.x, this.pos.z] = world.clampXZ(this.pos.x, this.pos.z, 5);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.heading;
    this.mesh.rotation.z = -this.steerVis * 0.03 * Math.sign(this.speed || 1); // body roll feel
    this.steerVis += (steer - this.steerVis) * Math.min(1, dt * 8);
    if (this.wheels) for (const w of this.wheels) w.rotation.x += this.speed * dt * 2.5;
    // indicators blink at 2.2 Hz while a side is set (player: follows steering)
    this.blinkT += dt;
    const indSide = this.driver ? (steer > 0 ? 'L' : steer < 0 ? 'R' : null) : this._indSide;
    const blinkOn = indSide && Math.floor(this.blinkT / 0.45) % 2 === 0;
    if (this.indL) this.indL.visible = blinkOn && indSide === 'L';
    if (this.indR) this.indR.visible = blinkOn && indSide === 'R';
    if (this.smoke && this.smoke.visible) {
      this.smoke.scale.setScalar(1 + 0.25 * Math.sin(this.blinkT * 5));
      this.smoke.position.y = this.spec.h * 1.05 + 0.1 * Math.sin(this.blinkT * 3);
    }
  }
}
