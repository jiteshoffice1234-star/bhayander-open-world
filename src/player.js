// Third/first-person on-foot player. Kinematic capsule with gravity,
// building collision, camera orbit (pointer lock) and camera collision.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.9.2';
import { makeHuman, animateHuman } from './characters.js?v=0.9.2';

export class Player {
  constructor(scene, world, input, camera) {
    this.world = world; this.input = input; this.camera = camera;
    this.pos = new THREE.Vector3(CONFIG.spawn.x, 0, CONFIG.spawn.z);
    this.vel = new THREE.Vector3(); this.onGround = true;
    this.health = 100; this.maxHealth = 100; this.hurtT = 99;
    this.heading = 0; this.camYaw = 0; this.camPitch = 0.32;
    this.firstPerson = false;
    this.inVehicle = null; // set by Game when entering a vehicle
    this.animT = 0; this.lastX = this.pos.x; this.lastZ = this.pos.z;
    this.mesh = this.buildBody();
    scene.add(this.mesh);
  }

  buildBody() {
    // articulated character: painted face, hair, clothes and swinging limbs
    this.human = makeHuman({ skin: '#c99667', shirt: '#2f6f8f', pants: '#3a3f46', hair: '#14100c' });
    return this.human.group;    this.human.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return this.human.group;
  }

  respawn(spawn) { this.pos.set(spawn.x, 0, spawn.z); this.vel.set(0, 0, 0); this.health = this.maxHealth; this.hurtT = 99; }
  damage(n) {
    this.health = Math.max(0, this.health - n); this.hurtT = 0;
    if (this.health <= 0) this.bus?.emit?.('wasted');
  }
  tickRecovery(dt) {
    this.hurtT += dt;
    if (this.hurtT > 8 && this.health > 0 && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + 2 * dt);
  }

  update(dt) {
    if (this.inVehicle) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    // look
    this.camYaw -= this.input.mouse.dx * 0.0026;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + this.input.mouse.dy * 0.0026, -1.1, 1.1);
    // move relative to camera yaw
    let mx = 0, mz = 0;
    if (this.input.down('KeyW')) mz -= 1;
    if (this.input.down('KeyS')) mz += 1;
    if (this.input.down('KeyA')) mx -= 1;
    if (this.input.down('KeyD')) mx += 1;
    const sprint = this.input.down('ShiftLeft') || this.input.down('ShiftRight');
    const speed = sprint ? CONFIG.physics.sprintSpeed : CONFIG.physics.walkSpeed;
    const dir = new THREE.Vector3();
    if (mx || mz) {
      const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      dir.addScaledVector(fwd, -mz).addScaledVector(right, mx).normalize();
      this.heading = Math.atan2(dir.x, dir.z);
    }
    this.vel.x = dir.x * speed; this.vel.z = dir.z * speed;
    // jump + gravity
    if (this.onGround && this.input.down('Space')) { this.vel.y = CONFIG.physics.jumpVel; this.onGround = false; }
    this.vel.y -= CONFIG.physics.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y <= 0) { this.pos.y = 0; this.vel.y = 0; this.onGround = true; }
    this.collide();
    [this.pos.x, this.pos.z] = this.world.clampXZ(this.pos.x, this.pos.z, 4);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.heading;
    const sp = Math.hypot(this.pos.x - this.lastX, this.pos.z - this.lastZ) / Math.max(0.001, dt);
    this.lastX = this.pos.x; this.lastZ = this.pos.z;
    this.animT += dt * (1 + sp * 0.12);
    this.mesh.position.y += animateHuman(this.human, this.animT, sp);
    this.updateCamera();
  }

  collide() {
    const r = 0.45;
    for (const c of this.world.collidersNear(this.pos.x, this.pos.z)) {
      if (this.pos.y > c.h) continue;
      const nx = THREE.MathUtils.clamp(this.pos.x, c.minX, c.maxX);
      const nz = THREE.MathUtils.clamp(this.pos.z, c.minZ, c.maxZ);
      const dx = this.pos.x - nx, dz = this.pos.z - nz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        const d = Math.max(0.0001, Math.sqrt(d2));
        this.pos.x += (dx / d) * (r - d); this.pos.z += (dz / d) * (r - d);
      }
    }
  }

  updateCamera() {
    const head = this.pos.clone(); head.y += this.firstPerson ? 1.7 : 1.2;
    if (this.firstPerson) {
      this.camera.position.copy(head);
      const dir = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
      this.camera.lookAt(head.clone().add(dir));
    } else {
      const dist = 5.5;
      const dir = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
      const want = head.clone().addScaledVector(dir, dist);
      want.y = Math.max(0.8, want.y);
      // camera collision: shorten the boom if a building is in the way
      const ray = new THREE.Raycaster(head, dir.clone().normalize(), 0, dist);
      const boxes = this.world.collidersNear(this.pos.x, this.pos.z, dist + 2);
      let maxD = dist;
      for (const c of boxes) {
        const bb = new THREE.Box3(new THREE.Vector3(c.minX, 0, c.minZ), new THREE.Vector3(c.maxX, c.h, c.maxZ));
        const hit = ray.ray.intersectBox(bb, new THREE.Vector3());
        if (hit) maxD = Math.min(maxD, hit.distanceTo(head) - 0.3);
      }
      const p = head.clone().addScaledVector(dir.normalize(), Math.max(1.2, maxD)); p.y = Math.max(0.6, p.y); this.camera.position.copy(p);
      this.camera.lookAt(head);
    }
  }

  toggleCamera() { this.firstPerson = !this.firstPerson; }
}
