// Mission system: story missions with original writing plus a repeatable
// delivery job. Markers are glowing pillars; objectives drive the HUD.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.5.2';

const STORY = [
  {
    id: 'welcome', title: 'Welcome to Bhayander',
    give: 'You just moved to Bhayander. First order of business: cut chai at the station stall.',
    objective: 'Walk to the chai stall near Bhayandar station and press E',
    target: () => ({ x: game.world.LANDMARKS.chai.x, z: game.world.LANDMARKS.chai.z }),
    radius: 4, interact: true, reward: CONFIG.money.missionIntro,
    done: 'Chai sorted. The city already feels like home.', next: 'first-ride'
  },
  {
    id: 'first-ride', title: 'First Ride',
    give: 'Bhayander is too big to walk. Find a vehicle parked on the street and drive to the market.',
    objective: 'Get in any vehicle and drive to Navghar Market',
    target: () => game.world.LANDMARKS.market || game.world.station, radius: 12,
    needVehicle: true, reward: CONFIG.money.missionDrive,
    done: 'Good driving. The market crowd noticed your parallel parking skills (or lack of them).', next: 'deliveries'
  }
];

export class Missions {
  constructor(scene, world, bus, audio) {
    this.scene = scene; this.world = world; this.bus = bus; this.audio = audio;
    this.progress = { storyIndex: 0, deliveries: 0 };
    this.marker = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 1.6, 26, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    this.marker.visible = false; scene.add(this.marker);
    this.waypoint = null;
    this.current = null;
    this.bus.on('mission-start', id => this.start(id));
    this.bus.on('interact', () => this.onInteract());
  }
  get targetPos() {
    if (this.current) return this.current.target();
    return this.waypoint;
  }
  begin() { this.start('welcome'); }
  start(id) {
    const def = STORY.find(s => s.id === id);
    if (!def) return;
    this.current = def; this.def = def;
    const t = def.target();
    this.marker.visible = true; this.marker.position.set(t.x, 13, t.z);
    this.bus.emit('objective', def.objective);
    this.bus.emit('toast', def.give);
    this.audio?.blip(520);
  }
  complete() {
    const def = this.def;
    this.bus.emit('money', def.reward);
    this.bus.emit('toast', `MISSION PASSED: ${def.title}. +Rs.${def.reward}`);
    this.audio?.blip(880);
    this.current = this.def = null; this.marker.visible = false;
    this.progress.storyIndex++;
    if (def.next === 'deliveries') this.bus.emit('objective', 'Side job: pick up a delivery at Navghar Market (repeatable)');
    else this.bus.emit('mission-start', def.next);
  }
  onInteract() {
    if (this.def && this.def.interact) {
      const t = this.def.target();
      if (this.playerNear(t, this.def.radius)) this.complete();
    }
  }
  playerNear(t, r) {
    const p = this.game.player.pos;
    return Math.hypot(p.x - t.x, p.z - t.z) < r;
  }
  // delivery job loop, offered at the market
  tryDelivery(vehicle) {
    if (!vehicle) return false;
    const m = this.world.LANDMARKS.market;
    if (this.carrying) {
      const drop = this.dropAt;
      if (this.playerNear(drop, 9)) {
        this.carrying = false; this.progress.deliveries++;
        this.bus.emit('money', CONFIG.money.delivery);
        this.bus.emit('toast', `Delivery done. +Rs.${CONFIG.money.delivery} (${this.progress.deliveries} completed)`);
        this.audio?.blip(760);
        this.bus.emit('objective', 'Pick up another delivery at Navghar Market, or free roam');
        this.marker.visible = false; return true;
      }
    } else if (this.playerNear({ x: m.x, z: m.z }, 10)) {
      this.carrying = true;
      const hos = this.world.LANDMARKS.hospital || this.world.station;
      this.dropAt = { x: hos.x, z: hos.z };
      this.marker.visible = true; this.marker.position.set(this.dropAt.x, 13, this.dropAt.z);
      this.bus.emit('objective', 'Deliver the parcel to the hospital parking area');
      this.audio?.blip(600); return true;
    }
    return false;
  }
  update(dt, player, vehicle) {
    this.game = this.game || this._game;
    if (this.def && !this.def.interact) {
      const t = this.def.target();
      const inVehOk = !this.def.needVehicle || vehicle;
      if (inVehOk && this.playerNear(t, this.def.radius)) this.complete();
    }
    if (vehicle && this.input) this.tryDelivery(vehicle);
  }
  save() { return { storyIndex: this.progress.storyIndex, deliveries: this.progress.deliveries }; }
  load(d) { if (d) { this.progress.storyIndex = d.storyIndex || 0; this.progress.deliveries = d.deliveries || 0; } }
}
