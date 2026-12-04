// BHAYANDER OPEN WORLD - game bootstrap and main loop.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Input } from './core/input.js';
import { Bus } from './core/bus.js';
import { Save } from './core/save.js';
import { World } from './world.js?v=0.3.7';
import { Player } from './player.js';
import { Vehicle, VEHICLE_TYPES } from './vehicle.js';
import { Traffic } from './traffic.js?v=0.3.7';
import { DayNight } from './daynight.js';
import { Missions } from './missions.js';
import { HUD } from './hud.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';

const $ = id => document.getElementById(id);

class Game {
  constructor() {
    this.canvas = $('game');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1200);
    this.hemi = new THREE.HemisphereLight(0xcfe5ff, 0x8a7f6a, 0.9);
    this.sun = new THREE.DirectionalLight(0xfff2dd, 1.0);
    this.sun.position.set(120, 300, 120);
    this.scene.add(this.hemi, this.sun);
    this.input = new Input();
    this.bus = new Bus();
    this.audio = new Audio();
    this.hud = new HUD(null, this.bus);
    this.ui = new UI(this);
    this.state = 'menu';
    this.clock = new THREE.Clock();
    this.autosaveT = 0;
    window.addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    });
    this.bus.on('arrest', () => this.arrest());
    this.bus.on('damage', amt => this.hurtPlayer(amt));
    this.punchCd = 0; this.dying = false;
    // ?debug=1 shows a tiny dev readout (position, heading, nearest pedestrian)
    this.debugEl = null;
    if (new URLSearchParams(location.search).has('debug')) {
      this.debugEl = document.createElement('div');
      this.debugEl.style.cssText = 'position:fixed;bottom:8px;right:8px;color:#7f7;font:12px monospace;background:rgba(0,0,0,.6);padding:4px 8px;z-index:30;white-space:pre;';
      document.body.appendChild(this.debugEl);
    }
    this.renderer.setAnimationLoop(() => this.tick());
  }

  applyGraphics(s) {
    this.settings = s;
    const fogDist = { near: CONFIG.fog.near, mid: CONFIG.fog.mid, far: CONFIG.fog.far }[s.draw];
    if (this.daynight) this.daynight.setFogDistance(fogDist);
    this.renderer.shadowMap.enabled = s.shadows;
    if (this.sun) { this.sun.castShadow = s.shadows; }
  }

  async newGame() {
    await this.startWorld(null);
  }
  async continueGame() {
    const rec = Save.migrate(await Save.get('slot1'));
    if (!rec) { this.hud?.showToast('No saved game found. Starting fresh.'); await this.startWorld(null); return; }
    await this.startWorld(rec);
  }

  async startWorld(save) {
    this.state = 'loading'; this.ui.show('loading');
    $('loading-text').textContent = 'Building Bhayander...';
    await new Promise(r => setTimeout(r, 30)); // let the loading screen paint
    try {
      if (!this.world) {
        let osm = null;
        try {
          const res = await fetch('./src/data/bhayander_roads.json');
          if (res.ok) osm = await res.json();
        } catch (e) { console.warn('OSM map data unavailable, using grid fallback', e); }
        this.world = new World(this.scene, osm);
        this.hud.world = this.world;
        this.daynight = new DayNight(this.scene, this.sun, this.hemi);
        this.missions = new Missions(this.scene, this.world, this.bus, this.audio);
        this.missions.game = this;
        this.traffic = new Traffic(this.scene, this.world, this.bus);
        if (this.world.station) { CONFIG.spawn.x = this.world.station.x; CONFIG.spawn.z = this.world.station.z; }
        this.player = new Player(this.scene, this.world, this.input, this.camera);
        // parked vehicles near the spawn, nudged out of buildings
        this.vehicles = [];
        const spawnTypes = ['hatch', 'sedan', 'scooter', 'rickshaw', 'suv', 'bike'];
        for (let i = 0; i < spawnTypes.length; i++) {
          // station vehicle stand: a row right by the spawn, like a real station lot
          let x = CONFIG.spawn.x + (i - 2.5) * 2.6, z = CONFIG.spawn.z - 2.5;
          let tries = 0;
          while (tries++ < 20 && this.world.collidersNear(x, z, 2).some(c => x > c.minX - 1.5 && x < c.maxX + 1.5 && z > c.minZ - 1.5 && z < c.maxZ + 1.5)) x += 4;
          const v = new Vehicle(this.scene, spawnTypes[i], x, z, Math.PI / 2);
          this.vehicles.push(v);
        }
        this.traffic.spawnTraffic(CONFIG.trafficCounts[this.settings?.traffic || 'normal']);
      }
      if (save) {
        this.player.pos.set(save.px, 0, save.pz);
        this.player.health = save.health ?? 100;
        this.player.heading = save.heading || 0;
        this.daynight.t = save.time ?? 0.35;
        this.hud.money = save.money ?? CONFIG.money.start;
        this.traffic.wanted = save.wanted || 0;
        this.missions.load(save.missions);
      } else {
        this.hud.money = CONFIG.money.start;
      }
      this.bus.emit('objective', 'Free roam: explore Bhayander (M for map, F to enter vehicles)');
      this.state = 'playing'; this.ui.hideAll();
      $('hud').classList.remove('hidden');
      this.input.lockPointer();
    } catch (err) {
      console.error(err);
      $('loading-text').textContent = 'Something went wrong starting the game: ' + err.message;
      this.state = 'menu';
    }
  }

  saveGame() {
    const data = {
      px: this.player.pos.x, pz: this.player.pos.z, health: this.player.health,
      money: this.hud.money, time: this.daynight.t, wanted: this.traffic.wanted,
      missions: this.missions.save(), savedAt: Date.now()
    };
    return Save.put('slot1', data);
  }

  quitToMenu() { this.state = 'menu'; this.ui.show('menu'); $('hud').classList.add('hidden'); this.input.unlockPointer(); }

  togglePause(on) {
    if (this.state !== 'playing' && !on) return;
    this.state = on ? 'paused' : 'playing';
    if (on) { this.ui.show('pause'); this.input.unlockPointer(); }
    else { this.ui.hideAll(); $('hud').classList.remove('hidden'); this.input.lockPointer(); }
  }

  toggleMap(on) {
    if (on) { this.state = 'map'; this.ui.show('map'); this.hud.drawBigMap(this.player, this.player.inVehicle); this.input.unlockPointer(); }
    else { this.state = 'playing'; this.ui.hideAll(); $('hud').classList.remove('hidden'); this.input.lockPointer(); }
  }

  setWaypoint(x, z) { this.missions.waypoint = { x, z }; this.hud.showToast('Waypoint set'); }

  punch() {
    if (this.punchCd > 0 || this.dying) return;
    this.punchCd = CONFIG.combat.punchCooldown;
    const hit = this.traffic.punchNear(this.player);
    if (hit) { this.bus.emit('crash'); this.bus.emit('crime', { stars: 1, why: 'assault' }); }
  }

  hurtPlayer(amt) {
    if (this.dying) return;
    this.player.damage(amt);
  }

  wasted() {
    this.dying = true;
    this.hud.bigMsg('WASTED', 'You black out on the street...');
    this.traffic.wanted = 0; this.traffic.wantedTimer = 0; this.bus.emit('wanted', 0);
    const fine = Math.min(CONFIG.combat.wastedFine, this.hud.money);
    setTimeout(() => {
      const st = this.world.station || CONFIG.spawn;
      if (this.player.inVehicle) this.exitVehicle();
      this.player.respawn({ x: st.x, z: st.z });
      this.player.health = this.player.maxHealth;
      this.hud.money = Math.max(0, this.hud.money - fine);
      this.hud.showToast('Hospital bill: Rs.' + fine + '. Take it easy out there.');
      this.hud.bigMsg('', '');
      this.dying = false;
    }, 3200);
  }

  arrest() {
    const pol = this.world.LANDMARKS.police;
    this.hud.bigMsg('BUSTED', 'The police take you in...');
    this.player.respawn({ x: pol.x, z: pol.z + 14 });
    if (this.player.inVehicle) this.exitVehicle();
    const fine = Math.round(this.hud.money * 0.1);
    this.hud.money = Math.max(0, this.hud.money - fine);
    this.traffic.wanted = 0; this.traffic.wantedTimer = 0;
    this.bus.emit('wanted', 0);
    this.hud.showToast(`Busted. Released with a Rs.${fine} fine. Stay out of trouble.`);
    setTimeout(() => this.hud.bigMsg('', ''), 2600);
  }

  enterExitVehicle() {
    if (this.player.inVehicle) {
      const v = this.player.inVehicle;
      v.driver = null; this.player.inVehicle = null;
      this.player.pos.copy(v.pos).add(new THREE.Vector3(Math.cos(v.heading) * 2.2, 0, -Math.sin(v.heading) * 2.2));
      this.audio.engine(0, false);
      return;
    }
    let best = null, bd = 4;
    for (const v of this.vehicles) {
      const d = v.pos.distanceTo(this.player.pos);
      if (d < bd) { bd = d; best = v; }
    }
    if (best) {
      best.driver = this.player; this.player.inVehicle = best;
      this.hud.showToast(VEHICLE_TYPES[best.type].name + ' - W/S to drive, Space handbrake, F to exit');
    }
  }

  tick() {
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.state === 'playing' && this.world) {
      // global keys
      if (this.input.pressed('KeyF')) this.enterExitVehicle();
      if (this.input.pressed('KeyQ') && !this.player.inVehicle) this.punch();
      if (this.debugEl && this.input.pressed('KeyT') && !this.player.inVehicle) {
        // dev-only: teleport 1.5 m in front of the nearest living pedestrian
        let bd = 1e9, bp = null;
        for (const ped of this.traffic.peds) {
          if (!ped.alive) continue;
          const px = ped.path.x1 + (ped.path.x2 - ped.path.x1) * ped.t;
          const pz = ped.path.z1 + (ped.path.z2 - ped.path.z1) * ped.t;
          const d = Math.hypot(px - this.player.pos.x, pz - this.player.pos.z);
          if (d < bd) { bd = d; bp = { px, pz, ped }; }
        }
        if (bp) {
          const dx = bp.px - this.player.pos.x, dz = bp.pz - this.player.pos.z, dl = Math.hypot(dx, dz) || 1;
          this.player.pos.set(bp.px - (dx / dl) * 1.5, 0, bp.pz - (dz / dl) * 1.5);
          this.player.camYaw = Math.atan2(dx, dz) + Math.PI;
          this.player.heading = Math.atan2(dx, dz);
          this.player.vel.set(0, 0, 0);
        }
      }
      if (this.input.pressed('KeyV')) { this.player.toggleCamera(); }
      if (this.input.pressed('KeyP') || this.input.pressed('Escape')) this.togglePause(true);
      if (this.input.pressed('KeyM')) this.toggleMap(true);
      if (this.input.pressed('KeyE')) { this.bus.emit('interact'); this.tryChai(); const v = this.player.inVehicle; if (v) this.missions.tryDelivery(v); }
      // combat timers + death check
      this.punchCd = Math.max(0, this.punchCd - dt);
      if (this.debugEl) {
        let nd = -1, np = null;
        for (const ped of this.traffic.peds) {
          if (!ped.alive) continue;
          const px = ped.path.x1 + (ped.path.x2 - ped.path.x1) * ped.t;
          const pz = ped.path.z1 + (ped.path.z2 - ped.path.z1) * ped.t;
          const d = Math.hypot(px - this.player.pos.x, pz - this.player.pos.z);
          if (nd < 0 || d < nd) { nd = d; np = px + ',' + pz; }
        }
        this.debugEl.textContent = 'pos ' + this.player.pos.x.toFixed(1) + ',' + this.player.pos.z.toFixed(1) +
          ' hdg ' + this.player.heading.toFixed(2) + ' ped ' + (nd < 0 ? 'none' : nd.toFixed(1) + 'm @' + np);
      }
      this.player.tickRecovery(dt);
      if (this.player.health <= 0 && !this.dying) this.wasted();
      // world + systems
      this.world.update(dt);
      const dn = this.daynight.update(dt);
      const veh = this.player.inVehicle;
      if (veh) {
        veh.update(dt, this.input, this.world);
        this.traffic.playerCollisions(veh, this.player);
        this.audio.engine(veh.speed, true);
        this.vehicleCamera(veh, dt, this.player.firstPerson);
      } else {
        this.player.update(dt);
        this.audio.engine(0, false);
      }
      this.traffic.update(dt, this.player, veh);
      this.missions.update(dt, this.player, veh);
      // chai heal + mission marker on the hud map
      this.hud.setTarget(this.missions.targetPos || null);
      this.hud.health = this.player.health;
      this.hud.update(this.player, veh, dn);
      // autosave
      this.autosaveT += dt;
      if (this.autosaveT > 60) { this.autosaveT = 0; this.saveGame().catch(() => {}); }
    }
    this.input.endFrame();
    if (this.world) this.renderer.render(this.scene, this.camera);
    else { this.renderer.setClearColor(0x0a0e1c); this.renderer.clear(); }
  }

  vehicleCamera(veh, dt, firstPerson) {
    const f = veh.forward;
    if (firstPerson) {
      this.camera.position.copy(veh.pos).add(new THREE.Vector3(f.x * 0.3, 1.25, f.z * 0.3));
      this.camera.lookAt(veh.pos.clone().add(new THREE.Vector3(f.x * 12, 1.0, f.z * 12)));
    } else {
      const want = veh.pos.clone().addScaledVector(f, -8.5).add(new THREE.Vector3(0, 4.2, 0));
      this.camera.position.lerp(want, Math.min(1, dt * 4));
      this.camera.lookAt(veh.pos.clone().addScaledVector(f, 6).add(new THREE.Vector3(0, 1.2, 0)));
    }
  }

  tryChai() {
    const chai = this.world.LANDMARKS.chai;
    if (this.player.inVehicle) return;
    if (Math.hypot(this.player.pos.x - chai.x, this.player.pos.z - chai.z) < 3) {
      if (this.hud.money >= CONFIG.money.chaiHeal) {
        this.hud.money -= CONFIG.money.chaiHeal;
        this.player.health = this.player.maxHealth;
        this.hud.showToast('Cut chai. Full health, warm hands. -Rs.' + CONFIG.money.chaiHeal);
      } else this.hud.showToast('Not enough money for chai.');
    }
  }
}

// Show interaction prompt when near the chai stall
const game = new Game();
window.game = game; // debugging aid
setInterval(() => {
  if (game.state === 'playing' && game.player && !game.player.inVehicle) {
    const chai = game.world.LANDMARKS.chai;
    const chaiNear = Math.hypot(game.player.pos.x - chai.x, game.player.pos.z - chai.z) < 3;
    let veh = null, vd = 4;
    for (const v of game.vehicles || []) {
      const d = v.pos.distanceTo(game.player.pos);
      if (d < vd) { vd = d; veh = v; }
    }
    if (chaiNear) game.hud.prompt('Press E - Cut chai (Rs.' + CONFIG.money.chaiHeal + ')');
    else if (veh) game.hud.prompt('Press F to enter the ' + VEHICLE_TYPES[veh.type].name.toLowerCase());
    else game.hud.prompt('');
  } else if (game.hud) game.hud.prompt('');
}, 250);
