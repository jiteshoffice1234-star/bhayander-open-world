// BHAYANDER OPEN WORLD - game bootstrap and main loop.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.9.4';
import { Input, IS_TOUCH } from './core/input.js?v=0.9.4';
import { TouchControls } from './touch.js?v=0.10.5';
import { Bus } from './core/bus.js?v=0.9.4';
import { Save } from './core/save.js?v=0.9.4';
import { World } from './world.js?v=0.10.5';
import { fetchCityLayers } from './mapdata.js?v=0.10.5';
import { Player } from './player.js?v=0.9.4';
import { Vehicle, VEHICLE_TYPES } from './vehicle.js?v=0.9.6';
import { LifeSystems } from './life.js?v=0.9.4';
import { Traffic } from './traffic.js?v=0.9.8';
import { NpcLife } from './npc.js?v=0.9.5';
import { DayNight } from './daynight.js?v=0.9.4';
import { Weather } from './weather.js?v=0.9.4c';
import { Missions } from './missions.js?v=0.9.8';
import { HUD } from './hud.js?v=0.10.5';
import { UI } from './ui.js?v=0.9.4';
import { Audio } from './audio.js?v=0.9.9';
import { Interiors } from './interiors.js?v=0.10.5';

const $ = id => document.getElementById(id);

class Game {
  constructor() {
    this.canvas = $('game');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !IS_TOUCH, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(IS_TOUCH ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1200);
    this.hemi = new THREE.HemisphereLight(0xcfe5ff, 0x8a7f6a, 0.9);
    this.sun = new THREE.DirectionalLight(0xfff2dd, 1.0);
    this.sun.position.set(120, 300, 120);
    this.scene.add(this.hemi, this.sun);
    // Phase G3: real sun shadows sized for the laptop profile (touch stays off)
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -85; sc.right = 85; sc.top = 85; sc.bottom = -85; sc.near = 60; sc.far = 720;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.5;
    this.scene.add(this.sun.target);
    this.input = new Input({ touch: IS_TOUCH });
    if (IS_TOUCH) { // lighter world so phones hold a playable frame rate
      CONFIG.trafficCounts = { sparse: 8, normal: 16, busy: 26 };
      CONFIG.pedCount = 30; CONFIG.policeCars = 2;
    }
    this.bus = new Bus();
    this.audio = new Audio();
    // Phase G8: audio reactions
    this.bus.on('money', (amt) => { if (amt > 0) this.audio.cash(); });
    this.bus.on('toast', (t) => { if (/MISSION PASSED|STORY COMPLETE/.test(t || '')) this.audio.jingle((t || '').includes('STORY')); });
    this.hud = new HUD(null, this.bus);
    this.ui = new UI(this);
    this.touch = new TouchControls(this);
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
    // weapons: 1 fists, 2 lathi, 3 pistol; pickups scattered near landmarks
    this.weapon = 'fist';
    this.owned = { fist: true, lathi: false, pistol: false };
    this.ammo = 0;
    this.weapons = {
      fist: { name: 'Fists', range: 1.9, dmg: 18, cd: 0.45, stars: 1 },
      lathi: { name: 'Lathi', range: 2.7, dmg: 40, cd: 0.6, stars: 1 },
      pistol: { name: 'Pistol', range: 55, dmg: 60, cd: 0.5, stars: 2 }
    };
    this.pickups = [];
    // ?debug=1 shows a tiny dev readout (position, heading, nearest pedestrian)
    this.debugEl = null;
    if (new URLSearchParams(location.search).has('debug')) {
      this.debugEl = document.createElement('div');
      this.debugEl.style.cssText = 'position:fixed;bottom:8px;right:8px;color:#7f7;font:12px monospace;background:rgba(0,0,0,.6);padding:4px 8px;z-index:30;white-space:pre;';
      document.body.appendChild(this.debugEl);
      window.__bhayander = this; // dev/test handle, only with ?debug=1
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
        if (osm) {
          try { osm.city = await fetchCityLayers('./src/data/city_layers.json'); }
          catch (e) { console.warn('city layers unavailable, procedural skyline', e); }
        }
        this.world = new World(this.scene, osm);
        // static meshes cast and receive sun shadows; additive glow quads stay unshadowed
        this.world.group.traverse((o) => {
          if ((o.isMesh || o.isInstancedMesh) && !(o.material && o.material.blending === THREE.AdditiveBlending)) { o.castShadow = true; o.receiveShadow = true; }
        });
        this.hud.world = this.world;
        this.daynight = new DayNight(this.scene, this.sun, this.hemi, this.camera);
        if (new URLSearchParams(location.search).get('night') === '1') this.daynight.t = 0.88; // [dev] force night for lighting checks
        this.weather = new Weather(this.scene, this.world); // Phase G4
        this.missions = new Missions(this.scene, this.world, this.bus, this.audio);
        this.missions.game = this;
        this.traffic = new Traffic(this.scene, this.world, this.bus);
        this.traffic.audio = this.audio; // horns for stopped traffic (Phase G6)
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
          v.honk = () => this.audio.horn(v.type);
          this.vehicles.push(v);
        }
        this.traffic.spawnTraffic(CONFIG.trafficCounts[this.settings?.traffic || 'normal']);
        this.npc = new NpcLife(this.world, this.traffic, this.bus); // Phase G5
        this.spawnPickups();
        this.life = new LifeSystems(this);
    this.interiors = new Interiors(this);
      }
      if (save) {
        this.player.pos.set(save.px, 0, save.pz);
        this.player.health = save.health ?? 100;
        this.player.heading = save.heading || 0;
        this.daynight.t = save.time ?? 0.35;
        this.hud.money = save.money ?? CONFIG.money.start;
        this.traffic.wanted = save.wanted || 0;
        this.missions.load(save.missions);
        if (save.life) this.life.load(save.life);
        if (save.weapons) {
          this.weapon = save.weapons.weapon || 'fist';
          this.owned = Object.assign(this.owned, save.weapons.owned || {});
          this.ammo = save.weapons.ammo || 0;
        }
      } else {
        this.hud.money = CONFIG.money.start;
      }
      this.hud.setWeapon(this.weapon, this.ammo, this.weapons);
      this.missions.resume();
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
      missions: this.missions.save(), weapons: { weapon: this.weapon, owned: this.owned, ammo: this.ammo }, life: this.life.save(), savedAt: Date.now()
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

  attack() {
    const w = this.weapons[this.weapon];
    if (this.punchCd > 0 || this.dying) return;
    this.punchCd = w.cd;
    if (this.weapon === 'pistol') {
      if (this.ammo <= 0) { this.hud.showToast('Pistol is empty. Find ammo crates.'); return; }
      this.ammo--;
      const hit = this.traffic.shootNear(this.player, w.range);
      this.audio.blip(180);
      if (hit) this.bus.emit('crime', { stars: w.stars, why: 'shooting' });
      this.hud.setWeapon(this.weapon, this.ammo, this.weapons);
      return;
    }
    const hit = this.traffic.hitNear(this.player, w.range, w.dmg);
    if (hit) { this.bus.emit('crash'); this.bus.emit('crime', { stars: w.stars, why: 'assault' }); }
  }

  switchWeapon(w) {
    if (this.life && this.life.menuOpen) return;
    if (!this.owned[w]) { this.hud.showToast('You do not have the ' + this.weapons[w].name + ' yet.'); return; }
    if (this.weapon === w) return;
    this.weapon = w;
    this.hud.showToast(w === 'fist' ? 'Bare fists. 1 / 2 / 3 to switch weapons.' :
      this.weapons[w].name + ' equipped' + (w === 'pistol' ? ' - ' + this.ammo + ' rounds' : ''));
    this.hud.setWeapon(this.weapon, this.ammo, this.weapons);
    this.audio.blip(720);
  }

  debugWanted() {
    // dev-only: raise the wanted level without committing crimes
    this.traffic.raiseWanted(1);
  }

  spawnPickups() {
    const mk = (type, x, z) => {
      const colors = { lathi: 0x8b5a2b, pistol: 0x333944, ammo: 0x3fae5a };
      const geo = type === 'lathi' ? new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6) : new THREE.BoxGeometry(0.45, 0.3, 0.3);
      const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: colors[type] }));
      mesh.position.set(x, 0.7, z); this.scene.add(mesh);
      this.pickups.push({ type, mesh, x, z, taken: false });
    };
    const st = this.world.station || CONFIG.spawn;
    mk('lathi', st.x + 8, st.z + 4);
    const mkt = this.world.LANDMARKS.market;
    if (mkt) {
      mk('pistol', mkt.x + 6, mkt.z + 3);
      mk('ammo', mkt.x + 8, mkt.z + 3);
      mk('ammo', mkt.x + 10, mkt.z + 5);
    } else { mk('pistol', st.x - 14, st.z + 10); mk('ammo', st.x - 16, st.z + 10); }
  }

  updatePickups(dt) {
    for (const p of this.pickups) {
      if (p.taken) continue;
      p.mesh.rotation.y += dt * 2;
      if (Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z) < 1.6) {
        p.taken = true; p.mesh.visible = false;
        this.audio.blip(880);
        if (p.type === 'lathi') { this.owned.lathi = true; this.hud.showToast('Lathi picked up. Press 2 to equip.'); }
        else if (p.type === 'pistol') { this.owned.pistol = true; this.hud.showToast('Pistol picked up. Press 3 to equip - and expect trouble.'); }
        else { this.ammo += 12; this.hud.showToast('+12 rounds.'); }
        this.hud.setWeapon(this.weapon, this.ammo, this.weapons);
      }
    }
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
      if (this.input.pressed('KeyQ') && !this.player.inVehicle) this.attack();
      if (this.input.pressed('Digit1')) this.switchWeapon('fist');
      if (this.input.pressed('Digit2')) this.switchWeapon('lathi');
      if (this.input.pressed('Digit3')) this.switchWeapon('pistol');
      if (this.debugEl && this.input.pressed('KeyG')) this.debugWanted();
      if (this.debugEl && this.input.pressed('KeyJ')) { this.owned.lathi = true; this.owned.pistol = true; this.ammo += 24; this.hud.setWeapon(this.weapon, this.ammo, this.weapons); this.hud.showToast('[dev] weapons granted'); }
      if (this.debugEl && this.input.pressed('KeyL')) { this.hud.money += 10000; this.hud.showToast('[dev] +Rs.10,000'); }
      if (this.debugEl && this.input.pressed('KeyN')) { this.daynight.t = (this.daynight.t + 0.5) % 1; this.hud.showToast('[dev] time skipped 12h'); }
      if (this.debugEl && this.input.pressed('KeyI') && this.interiors) this.interiors.devCycle();
      if (this.debugEl && this.input.pressed('KeyK') && this.life) {
        const order = ['store', 'showroom', 'garage', 'flat', 'petrol'];
        this._kI = ((this._kI ?? -1) + 1) % order.length;
        const p = this.life.pois[order[this._kI]];
        if (p) {
          const v = this.player.inVehicle;
          if (v) { v.pos.set(p.x, 0, p.z); v.speed = 0; } // dev: carry the vehicle with you
          this.player.pos.set(p.x + 2.2, 0, p.z + 2.2);
          this.hud.showToast('[dev] near ' + order[this._kI]);
        }
      }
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
      if (!this.life.menuOpen && (this.input.pressed('KeyP') || this.input.pressed('Escape'))) this.togglePause(true);
      if (this.input.pressed('KeyM')) this.toggleMap(true);
      if (this.input.pressed('KeyE')) { this.bus.emit('interact'); if (!this.tryChai() && !(this.npc && this.npc.tryTalk(this.player)) && !this.interiors.tryInteract()) this.life.tryInteract(); const v = this.player.inVehicle; if (v) this.missions.tryDelivery(v); }
      if (this.input.pressed('KeyB')) this.hud.cycleDestination(this.player.pos, this.world);
      if (this.input.pressed('KeyX')) this.hud.clearDestination();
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
          ' hdg ' + this.player.heading.toFixed(2) + ' want ' + this.traffic.wanted + ' ammo ' + this.ammo +
          ' ped ' + (nd < 0 ? 'none' : nd.toFixed(1) + 'm @' + np);
        const scn = this.world.sceneryCounts;
        if (scn) this.debugEl.textContent += ' | lamps ' + scn.lamps + ' trees ' + scn.trees + ' palms ' + scn.palms + ' zebra ' + scn.stripes + ' dash ' + scn.dashes + ' wires ' + (scn.wires || 0) + ' shutters ' + (scn.shutters || 0) + ' posters ' + (scn.posters || 0) + ' drains ' + (scn.drains || 0) + ' dogs ' + (scn.dogs || 0) + ' stalls ' + (scn.stalls || 0);
      }
      this.player.tickRecovery(dt);
      if (this.player.health <= 0 && !this.dying) this.wasted();
      // world + systems
      this.world.update(dt);
      const dn = this.daynight.update(dt);
      this.world.setNight?.(dn.night);
      this.traffic.setNight?.(dn.night);
      this.weather?.update(dt, this.daynight, this.camera);
      this.traffic.slowScale = 1 - 0.45 * (this.weather?.rainF || 0);
      this.traffic.setRain?.(this.weather?.rainF || 0);
      if (this._prevDayT !== undefined && this.daynight.t < this._prevDayT - 0.5) this.life.onNewDay();
      this._prevDayT = this.daynight.t;
      if (this.player) { // the shadow frustum tracks the player
        this.sun.target.position.set(this.player.pos.x, 0, this.player.pos.z);
        this.sun.target.updateMatrixWorld();
      }
      const veh = this.player.inVehicle;
      if (veh) {
        veh.update(dt, this.input, this.world);
        this.traffic.playerCollisions(veh, this.player);
        if (this.input.pressed('KeyR')) { const st = this.audio.radioNext(); this.hud.showToast(st === 'off' ? 'Radio off' : 'Radio: ' + st); }
        this.audio.engine(veh.speed, true, veh.type);
        this.vehicleCamera(veh, dt, this.player.firstPerson);
      } else {
        this.player.update(dt);
        this.audio.engine(0, false);
        // Phase G8: footsteps, surface from the rain state for now
        const sp = Math.hypot(this.player.vel.x || 0, this.player.vel.z || 0);
        if (sp > 0.5) {
          this._stepCd = (this._stepCd != null ? this._stepCd : 0) - dt;
          if (this._stepCd <= 0) {
            this._stepCd = sp > 6 ? 0.27 : 0.4;
            this.audio.step((this.weather && this.weather.rainF > 0.35) ? 'wet' : 'asphalt');
          }
        } else this._stepCd = 0;
      }
      const inV = !!veh;
      if (inV !== this._wasVeh) { if (inV) this.audio.radioAuto(); else this.audio.radioStop(); this._wasVeh = inV; }
      this.traffic.update(dt, this.player, veh);
      this.npc?.update(dt, this.daynight.t, this.player, this.weather?.rainF || 0);
      this.missions.update(dt, this.player, veh);
      this.updatePickups(dt);
      this.life.update(dt);
      // Phase G8: ambient audio bed
      this.audio.ensure();
      const _stn = this.world && this.world.station;
      this.audio.ambience(dt, { hour: this.daynight.hour, stationDist: _stn ? Math.hypot(this.player.pos.x - _stn.x, this.player.pos.z - _stn.z) : 999 });
      this.audio.rain(this.weather ? this.weather.rainF : 0);
      this.audio.siren(this.traffic.wanted > 0);
      // Phase G6: the parked line slowly rotates (a slot re-skins into a different ride)
      this.parkT = (this.parkT ?? 120) - dt;
      if (this.parkT <= 0 && this.vehicles.length) {
        this.parkT = 100 + Math.random() * 60;
        const i = Math.floor(Math.random() * this.vehicles.length);
        const old = this.vehicles[i];
        if (!old.driver) {
          this.scene.remove(old.mesh);
          const types = ['hatch', 'sedan', 'scooter', 'rickshaw', 'suv', 'bike'];
          const PAINTS = [0xb8352f, 0x2f6f8f, 0xd9d5cd, 0x3f7a45, 0xc8a23a, 0xe07a4a];
          const nv = new Vehicle(this.scene, types[Math.floor(Math.random() * types.length)], old.pos.x, old.pos.z, old.heading, PAINTS[Math.floor(Math.random() * PAINTS.length)]);
          nv.honk = () => this.audio.horn(nv.type);
          this.vehicles[i] = nv;
        }
      }
      // damage warn: once per drop below the smoking threshold
      if (veh && veh.hp < 35 && !this._dmgWarned) { this._dmgWarned = true; this.hud.showToast('Vehicle badly damaged - it is slower now.'); }
      if (veh && veh.hp >= 35) this._dmgWarned = false;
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
    if (this.player.inVehicle) return false;
    if (Math.hypot(this.player.pos.x - chai.x, this.player.pos.z - chai.z) < 3) {
      if (this.hud.money >= CONFIG.money.chaiHeal) {
        this.hud.money -= CONFIG.money.chaiHeal;
        this.player.health = this.player.maxHealth;
        this.hud.showToast('Cut chai. Full health, warm hands. -Rs.' + CONFIG.money.chaiHeal);
      } else this.hud.showToast('Not enough money for chai.');
      return true;
    }
    return false;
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
    else if (game.interiors && game.interiors.prompt()) game.hud.prompt(game.interiors.prompt());
    else if (game.life && game.life.prompt()) game.hud.prompt(game.life.prompt());
    else if (veh) game.hud.prompt('Press F to enter the ' + VEHICLE_TYPES[veh.type].name.toLowerCase());
    else game.hud.prompt('');
  } else if (game.hud) game.hud.prompt('');
}, 250);
