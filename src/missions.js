// Mission system: story missions with original writing plus a repeatable
// delivery job. Markers are glowing pillars; objectives drive the HUD.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.9.4';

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
    done: 'Good driving. The market crowd noticed your parallel parking skills (or lack of them).', next: 'parcel-run'
  },
  {
    id: 'parcel-run', title: 'A Local Delivery',
    give: 'The spice vendor at Navghar Market has a parcel that cannot travel by rickshaw. Take any vehicle and come over.',
    objective: 'Drive to Navghar Market to pick up the parcel',
    target: () => game.world.LANDMARKS.market || game.world.station, radius: 12,
    needVehicle: true, reward: 300,
    done: 'Parcel strapped behind you. Handle it with care.', next: 'parcel-drop'
  },
  {
    id: 'parcel-drop', title: 'A Local Delivery II',
    give: 'The parcel goes to the hospital side. The vendor warns: last courier took three hours. Do not be him.',
    objective: 'Deliver the parcel to the hospital parking area',
    target: () => game.world.LANDMARKS.hospital || game.world.station, radius: 12,
    needVehicle: true, reward: 450,
    done: 'Delivered. The vendor tells half the market about you.', next: 'garage-favour'
  },
  {
    id: 'garage-favour', title: 'The Garage',
    give: 'Salam bhai at the garage waves you over. A customer scooter is missing and he suspects the wrong cousin.',
    objective: 'Walk to the garage and speak with Salam',
    target: () => game.world.LANDMARKS.garage || game.world.station, radius: 5, interact: true,
    reward: 200,
    done: 'Salam checks the lot twice: the scooter is really gone.', next: 'police-report'
  },
  {
    id: 'police-report', title: 'The Missing Vehicle',
    give: 'Salam says report it properly or the insurance will laugh. The police station is a short walk.',
    objective: 'Report the missing scooter at the police station (press E)',
    target: () => game.world.LANDMARKS.police || game.world.station, radius: 5, interact: true,
    reward: 250,
    done: 'The desk officer notes the plate and points at the station lot. "Check there first."', next: 'recovery-ride'
  },
  {
    id: 'recovery-ride', title: 'The Missing Vehicle II',
    give: 'The scooter turns up in the station lot, tank empty but intact. Bring it home to the garage.',
    objective: 'Drive a vehicle back to the garage for the owner',
    target: () => game.world.LANDMARKS.garage || game.world.station, radius: 10,
    needVehicle: true, reward: 600,
    done: 'The owner is overjoyed. Salam slips you a quiet bonus.', next: 'street-heat'
  },
  {
    id: 'street-heat', title: 'A Neighbourhood Dispute',
    give: 'Two rowdies have made the market lane their own. The chai seller asks, carefully, if you could "make them go somewhere else".',
    objective: 'Scatter the rowdies at Navghar Market (2 of them, fists or lathi)',
    target: () => game.world.LANDMARKS.market || game.world.station, radius: 16,
    reward: 500, koNeeded: 2,
    done: 'The lane is calm again. The chai seller will not take money from you now.', next: 'night-shift'
  },
  {
    id: 'night-shift', title: 'An Unusual Assignment',
    give: 'A note under your door: "Flat. After dark. Bring wheels. Payment in advance." Advance would be nice.',
    objective: 'After dark, drive to the flat for the private job',
    target: () => game.world.LANDMARKS.flat || game.world.station, radius: 10,
    needVehicle: true, reward: 800, gateNight: true,
    done: 'The night job paid well. No questions were asked.', next: 'coastal-run'
  },
  {
    id: 'coastal-run', title: 'A Night-time Chase',
    give: 'One last run before dawn: the western side, the petrol pump, before the sky turns grey. They said it cannot be done in one night.',
    objective: 'Race to the petrol pump on the western side before sunrise',
    target: () => game.world.LANDMARKS.petrol || game.world.station, radius: 12,
    needVehicle: true, reward: 1000, gateNight: true,
    done: 'You made it as the sky turned grey. Bhayander knows your name now.', next: null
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
    this.bus.on('ped-down', () => { // the fight mission counts rowdies scattered
      if (this.def && this.def.koNeeded) {
        this.koTally = (this.koTally || 0) + 1;
        this.bus.emit('toast', `${this.koTally} of ${this.def.koNeeded} scattered`);
        if (this.koTally >= this.def.koNeeded) this.complete();
      }
    });
  }
  get targetPos() {
    if (this.current) return this.current.target();
    return this.waypoint;
  }
  begin() { this.start('welcome'); }
  resume() { // after load or a fresh boot: continue the story where it left off
    if (this.progress.storyIndex >= STORY.length) {
      this.bus.emit('objective', 'Story complete! Free roam Bhayander or run deliveries at Navghar Market');
    } else this.start(STORY[this.progress.storyIndex].id);
  }
  start(id) {
    const def = STORY.find(s => s.id === id);
    if (!def) return;
    this.current = def; this.def = def; this.koTally = 0; this._gateToastT = 0;
    const t = def.target();
    this.marker.visible = true; this.marker.position.set(t.x, 13, t.z);
    this.bus.emit('objective', def.objective);
    this.bus.emit('toast', def.give);
    this.audio?.blip(520);
  }
  complete() {
    const def = this.def;
    this.bus.emit('money', def.reward);
    this.bus.emit('toast', `MISSION PASSED: ${def.title} (${this.progress.storyIndex + 1}/10). +Rs.${def.reward}`);
    this.audio?.blip(880);
    this.current = this.def = null; this.marker.visible = false;
    this.progress.storyIndex++;
    if (def.next === 'deliveries') this.bus.emit('objective', 'Side job: pick up a delivery at Navghar Market (repeatable)');
    else if (!def.next) {
      this.bus.emit('objective', 'Story complete! Free roam Bhayander or run deliveries at Navghar Market');
      this.bus.emit('toast', 'STORY COMPLETE: all 10 missions done. The city is yours.');
      this.audio?.blip(1040);
    }
    else this.bus.emit('mission-start', def.next);
  }
  onInteract() {
    if (this.def && this.def.interact) {
      const t = this.def.target();
      if (this.playerNear(t, this.def.radius)) this.complete();
    }
  }
  isNight() { const t = this.game.daynight ? this.game.daynight.t : 0.35; return t >= 0.79 || t < 0.25; }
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
      const gateOk = !this.def.gateNight || this.isNight();
      if (inVehOk && this.playerNear(t, this.def.radius)) {
        if (gateOk) this.complete();
        else {
          this._gateToastT = (this._gateToastT || 0) - dt;
          if (this._gateToastT <= 0) { this.bus.emit('toast', 'Not yet. Come back after dark.'); this._gateToastT = 18; }
        }
      }
    }
    if (vehicle && this.input) this.tryDelivery(vehicle);
  }
  save() { return { storyIndex: this.progress.storyIndex, deliveries: this.progress.deliveries }; }
  load(d) { if (d) { this.progress.storyIndex = d.storyIndex || 0; this.progress.deliveries = d.deliveries || 0; } }
}
