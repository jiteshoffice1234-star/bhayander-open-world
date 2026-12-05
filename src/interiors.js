// Phase G9: walk-in interiors. Stand at a door and press E to step inside;
// each room is a small low-poly scene placed far outside the city grid so it
// never z-fights with the streets, and the door inside walks you back out.
// The counters inside open the same shop menus as the street-side signs.
// Plain Lambert boxes only: no new textures, no new lights (perf budget).
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.9.4';

const IX = 12000, IZ = 12000, GAP = 100;

const REST_ITEMS = [
  { label: 'Misal pav (+40 health)', price: 80, heal: 40 },
  { label: 'Special veg thali (full health)', price: 150, heal: -1 }
];

const MATS = {};
const mat = (c, e) => {
  const k = c + (e ? 'e' : '');
  if (!MATS[k]) MATS[k] = e ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c });
  return MATS[k];
};

const SIZES = { store: 14, garage: 18, flat: 16, restaurant: 16, police: 18 };
const FLOORS = { store: 0x9a8f7a, garage: 0x6d7278, flat: 0xb08d5e, restaurant: 0x8a5a4a, police: 0x9aa4ac };
const WALLS = { store: 0x8d7a5e, garage: 0x79808a, flat: 0xcbb389, restaurant: 0xa8663f, police: 0xb9c2c9 };

export class Interiors {
  constructor(game) {
    this.game = game;
    this.inside = null;      // interior id while the player is in one
    this.returnPos = null;   // street spot to drop back at
    this._ext = null;        // saved world extents while inside
    this._checked = false;
    this.spots = {};         // id -> room anchors
    this.doors = {};         // id -> street door marker (landmark set)
    this.rdoors = [];        // real-footprint doors from city POIs
    this.buildAll();
    this.buildRealDoors();
  }

  buildAll() {
    const L = this.game.world.LANDMARKS;
    const defs = [
      { id: 'store', label: 'Kirana & More', lx: 'store', dz: 4.2 },
      { id: 'garage', label: 'the garage', lx: 'garage', dz: 5.2 },
      { id: 'flat', label: 'the flat', lx: 'flat', dz: -5.5 },
      { id: 'restaurant', label: 'Gomti Eats', lx: 'restaurant', dz: 4.8 },
      { id: 'police', label: 'the police station', lx: 'police', dz: 9.4 }
    ];
    defs.forEach((d, i) => {
      const lm = L[d.lx]; if (!lm) return;
      const ox = IX + (i % 3) * GAP, oz = IZ + Math.floor(i / 3) * GAP;
      const half = this.buildShell(d.id, ox, oz);
      this.buildProps(d.id, ox, oz, half);
      this.spots[d.id] = {
        ox, oz, half, label: d.label,
        enter: { x: ox, z: oz + half - 1.4 },
        exit: { x: ox, z: oz + half - 1.4 },
        counter: { x: ox, z: oz - half + 3.0 },
        bed: d.id === 'flat' ? { x: ox - half + 2.2, z: oz + 0.4 } : null
      };
      this.doors[d.id] = { x: lm.x, z: lm.z + d.dz, label: d.label };
    });
  }

  buildShell(id, ox, oz) {
    const w = this.game.world;
    const half = SIZES[id] / 2;
    const box = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); w.group.add(mesh); return mesh; };
    const col = (x, z, wD, dD, h) => w.addCollider({ minX: x - wD / 2, maxX: x + wD / 2, minZ: z - dD / 2, maxZ: z + dD / 2, h });
    box(new THREE.BoxGeometry(half * 2 + 2, 0.2, half * 2 + 2), mat(FLOORS[id]), ox, -0.1, oz);
    const H = 3, T = 0.5, gapW = 3.4, segW = (half * 2 - gapW) / 2;
    for (const s of [-1, 1]) {
      box(new THREE.BoxGeometry(T, H, half * 2), mat(WALLS[id]), ox + s * half, H / 2, oz);
      col(ox + s * half, oz, T, half * 2, H);
    }
    box(new THREE.BoxGeometry(half * 2, H, T), mat(WALLS[id]), ox, H / 2, oz - half);
    col(ox, oz - half, half * 2, T, H);
    for (const s of [-1, 1]) {
      const cx = ox + s * (gapW / 2 + segW / 2);
      box(new THREE.BoxGeometry(segW, H, T), mat(WALLS[id]), cx, H / 2, oz + half);
      col(cx, oz + half, segW, T, H);
    }
    box(new THREE.BoxGeometry(0.3, H, T + 0.1), mat(0x4a3a28), ox - gapW / 2 - 0.15, H / 2, oz + half);
    box(new THREE.BoxGeometry(0.3, H, T + 0.1), mat(0x4a3a28), ox + gapW / 2 + 0.15, H / 2, oz + half);
    box(new THREE.BoxGeometry(1.4, 0.16, 0.5), mat(0xffd9a0, true), ox, H - 0.1, oz);
    return half;
  }

  // M3: real-footprint doors. Real POIs from the city layers become extra
  // walk-in doors across the whole map, each snapped to the nearest road
  // node so the player walks up from the street. One shared room per kind;
  // the label carries the POI's real name.
  buildRealDoors() {
    const w = this.game.world;
    const pois = w.cityPois || [];
    if (!pois.length || !w.nodes || !w.nodes.length) return;
    const MAP = { store: ['mall', 'marketplace'], restaurant: ['cafe'], garage: ['fuel'], police: ['police'] };
    const CAPS = { store: 10, restaurant: 8, garage: 6, police: 4 };
    this.rdoors = [];
    const near = (px, pz, list, r) => list.some(d => Math.hypot(d.x - px, d.z - pz) < r);
    const taken = Object.values(this.doors);
    for (const [kind, types] of Object.entries(MAP)) {
      const cand = pois.filter(p => types.includes(p.type) && p.name);
      const cap = CAPS[kind], step = Math.max(1, Math.floor(cand.length / cap));
      let made = 0;
      for (let i = 0; i < cand.length && made < cap; i += step) {
        const poi = cand[i];
        let bn = null, bd = 1e18;
        for (const n of w.nodes) { const dd = (n.x - poi.x) * (n.x - poi.x) + (n.z - poi.z) * (n.z - poi.z); if (dd < bd) { bd = dd; bn = n; } }
        if (!bn || bd > 8100) continue; // no street within 90m: skip
        const dl = Math.hypot(bn.x - poi.x, bn.z - poi.z) || 1;
        const ux = (bn.x - poi.x) / dl, uz = (bn.z - poi.z) / dl; // toward the street
        const x = bn.x - ux * 1.4, z = bn.z - uz * 1.4;           // just off the kerb
        if (near(x, z, this.rdoors, 16) || near(x, z, taken, 12)) continue;
        const label = poi.name.length > 26 ? poi.name.slice(0, 25) + '...' : poi.name;
        this.rdoors.push({ id: kind, x, z, label, dir: { x: ux, z: uz } });
        this.doorFrame(x, z);
        made++;
      }
    }
    if (this.rdoors.length) console.log('[interiors] real-footprint doors: ' + this.rdoors.length + ' of ' + pois.length + ' POIs');
  }

  doorFrame(x, z) {
    const g = this.game.world.group;
    const add = (geo, mx, px, py, pz) => { const m = new THREE.Mesh(geo, mx); m.position.set(px, py, pz); g.add(m); };
    const post = new THREE.BoxGeometry(0.22, 2.3, 0.22), lintel = new THREE.BoxGeometry(2.0, 0.22, 0.26);
    add(post, mat(0x4a3a28), x - 0.9, 1.15, z);
    add(post, mat(0x4a3a28), x + 0.9, 1.15, z);
    add(lintel, mat(0xffd9a0, true), x, 2.3, z);
  }

  buildProps(id, ox, oz, half) {
    const w = this.game.world;
    const p = (x, z, wD, h, dD, c, col, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(wD, h, dD), mat(c));
      m.position.set(ox + x, y === undefined ? h / 2 : y, oz + z); w.group.add(m);
      if (col) w.addCollider({ minX: ox + x - wD / 2, maxX: ox + x + wD / 2, minZ: oz + z - dD / 2, maxZ: oz + z + dD / 2, h });
      return m;
    };
    if (id === 'store') {
      p(-half + 0.9, -1, 0.8, 2.2, 5, 0x3f7a45, true);            // shelf wall
      p(-half + 0.9, -half + 2.2, 0.8, 2.2, 2.6, 0xc96a2e, true); // shelf corner
      p(2.6, -half + 1.2, 1, 1, 1, 0x2f6f8f);                     // crates
      p(3.8, -half + 1.4, 0.9, 0.8, 0.9, 0xc8a23a);               // sacks
      p(0, -half + 1.2, 5, 1.05, 1.2, 0x7a4f2e, true);            // counter
      p(1.4, -half + 1.2, 0.4, 0.3, 0.4, 0x22262e);               // weighing scale
    } else if (id === 'garage') {
      p(-2, -half + 1, 8, 1.1, 1.2, 0x5a4a3a, true);              // workbench
      p(-2, -half + 0.55, 6, 1.5, 0.15, 0x9a3b2e, false, 2.2);    // tool board
      p(3, 1, 4, 0.2, 5, 0x22262e, false, 0.1);                   // lift pad
      p(half - 1.2, -3, 0.7, 1, 0.7, 0xc8a23a);                   // oil drums
      p(half - 1.2, -1.9, 0.7, 1, 0.7, 0x3f7a45);
      p(-half + 1, 2.5, 1.4, 0.9, 1.4, 0x1d1d22, true);           // tyre stack
      p(0, -half + 1.2, 5, 1.05, 1.2, 0x4a4f58, true);            // service counter
    } else if (id === 'flat') {
      p(-half + 2.2, -2, 4.6, 0.55, 3.2, 0x8a3b3b, true);         // bed
      p(-half + 2.2, -3.2, 1.4, 0.25, 0.7, 0xf0f0f0, false, 0.68);// pillow
      p(half - 0.9, -3, 1.2, 2.4, 2, 0x6b5236, true);             // wardrobe
      p(-1.5, -half + 0.8, 2.6, 1.5, 0.18, 0x11131a, false, 1.9); // TV
      p(-1.5, -half + 1.3, 3, 0.5, 0.9, 0x4a3a28, true);          // TV unit
      p(half - 1.3, 2.5, 1.4, 0.95, 3.4, 0x9aa4ac, true);         // kitchen slab
      p(half - 1.3, 1.2, 0.8, 1.9, 0.9, 0xdfe6ee, true);          // fridge
      p(0, 0.6, 4, 0.06, 3, 0x2f6f8f, false, 0.03);               // rug
    } else if (id === 'restaurant') {
      for (const tx of [-3, 3]) for (const tz of [-1.8, 2.4]) {
        p(tx, tz, 1.7, 0.08, 1.7, 0xd9c9a8, false, 0.75);         // table top
        p(tx, tz, 0.25, 0.75, 0.25, 0x4a3a28);                    // leg
        p(tx - 1.1, tz, 0.45, 0.45, 0.45, 0x9a3b2e);              // stools
        p(tx + 1.1, tz, 0.45, 0.45, 0.45, 0x9a3b2e);
      }
      p(0, -half + 1.2, 5, 1.1, 1.2, 0x7a4f2e, true);             // counter
      p(1.2, -half + 1.2, 0.5, 0.4, 0.4, 0xc8c8c8, false, 1.35);  // kettle
      p(-2.5, -half + 0.55, 3, 1.2, 0.12, 0x1d1d22, false, 2.3);  // menu board
    } else if (id === 'police') {
      p(0, -half + 1.4, 9, 1.05, 1.4, 0x6b5236, true);            // duty desk
      p(-1.5, -half + 1.4, 0.7, 0.5, 0.2, 0x11131a, false, 1.35); // monitors
      p(1.5, -half + 1.4, 0.7, 0.5, 0.2, 0x11131a, false, 1.35);
      p(-3, 0.5, 3.4, 0.45, 0.8, 0x8a6a42, true);                 // waiting benches
      p(3, 0.5, 3.4, 0.45, 0.8, 0x8a6a42, true);
      p(half - 1.55, 2, 0.25, 2.6, 3.2, 0x9aa4ac, true);          // cell partition
      for (let i = 0; i < 5; i++) p(half - 1.35, 0.6 + i * 0.65, 0.12, 2.6, 0.12, 0x3a3f46, false, 1.3); // bars
      p(2.5, -half + 0.55, 2.6, 1.3, 0.12, 0xd9d5cd, false, 2.2); // notice board
    }
  }

  dist(p) { return Math.hypot(this.game.player.pos.x - p.x, this.game.player.pos.z - p.z); }

  // If a save dropped the player inside a room (or they reloaded mid-visit),
  // adopt that room once instead of letting the city clamp yank them back.
  detectOnce() {
    if (this._checked || !this.game.player) return;
    this._checked = true;
    const p = this.game.player.pos;
    if (Math.abs(p.x - IX) < GAP * 3 && Math.abs(p.z - IZ) < GAP * 3) {
      for (const [id, s] of Object.entries(this.spots)) {
        if (Math.hypot(p.x - s.ox, p.z - s.oz) < s.half + 3) {
          this.inside = id; this.widen();
          this.returnPos = { x: this.doors[id].x, z: this.doors[id].z, yaw: 0 };
          break;
        }
      }
    }
  }

  widen() { if (!this._ext) { this._ext = this.game.world.extents; this.game.world.extents = { minx: -1e9, maxx: 1e9, minz: -1e9, maxz: 1e9 }; } }
  narrow() { if (this._ext) { this.game.world.extents = this._ext; this._ext = null; } }

  prompt() {
    if (this.game.life && this.game.life.menuOpen) return '';
    this.detectOnce();
    if (this.inside) {
      const s = this.spots[this.inside];
      if (this.dist(s.exit) < 3.0) return 'Press E - Step back outside';
      const atBed = s.bed && this.dist(s.bed) < 2.2;
      const atCounter = this.dist(s.counter) < 2.6;
      if (this.inside === 'police') {
        if (!atCounter) return '';
        return this.game.traffic.wanted > 0 ? 'Press E - Pay the fine (Rs.500)' : 'Press E - Report at the desk';
      }
      if (this.inside === 'store' && atCounter) return 'Press E - Talk to the kirana owner';
      if (this.inside === 'garage' && atCounter) return 'Press E - Talk to the mechanic';
      if (this.inside === 'restaurant' && atCounter) return 'Press E - Order at the counter';
      if (this.inside === 'flat' && atBed) return this.game.life.propertyOwned ? 'Press E - Rest and save' : 'Press E - Ask about the flat';
      return '';
    }
    for (const d of Object.values(this.doors)) if (this.dist(d) < 3.5) return 'Press E - Enter ' + d.label;
    for (const d of this.rdoors) if (this.dist(d) < 3.2) return 'Press E - Enter ' + d.label;
    return '';
  }

  tryInteract() {
    if (this.game.life && this.game.life.menuOpen) return false;
    this.detectOnce();
    if (this.inside) {
      const s = this.spots[this.inside];
      if (this.dist(s.exit) < 3.0) { this.exitInterior(); return true; }
      const atBed = s.bed && this.dist(s.bed) < 2.2;
      const atCounter = this.dist(s.counter) < 2.6;
      if (!atBed && !atCounter) return false;
      const life = this.game.life;
      if (this.inside === 'store' && atCounter) { life.openPoiMenu('store'); return true; }
      if (this.inside === 'garage' && atCounter) { life.garageMenu(); return true; }
      if (this.inside === 'flat' && atBed) { life.propertyOwned ? life.restAtFlat() : life.openPoiMenu('flat'); return true; }
      if (this.inside === 'restaurant' && atCounter) { this.orderFood(); return true; }
      if (this.inside === 'police' && atCounter) { this.reportDesk(); return true; }
      return false;
    }
    if (this.game.player.inVehicle) return false;
    for (const [id, d] of Object.entries(this.doors)) {
      if (this.dist(d) < 3.5) { this.enterInterior(id, d); return true; }
    }
    for (const d of this.rdoors) {
      if (this.dist(d) < 3.2) { this.enterInterior(d.id, d); return true; }
    }
    return false;
  }

  enterInterior(id, door) {
    const s = this.spots[id], pl = this.game.player;
    door = door || this.doors[id];
    let rx, rz;
    if (door.dir) { rx = door.x + door.dir.x * 3.2; rz = door.z + door.dir.z * 3.2; } // real door: back onto the street
    else { const ox = door.x - s.ox, oz = door.z - s.oz, len = Math.hypot(ox, oz) || 1; rx = door.x + (ox / len) * 4.0; rz = door.z + (oz / len) * 4.0; }
    this.returnPos = { x: rx, z: rz, yaw: pl.camYaw };
    pl.pos.set(s.enter.x, 0, s.enter.z);
    pl.camYaw = 0;
    this.inside = id;
    this.widen();
    this.game.hud.showToast('Inside ' + (door.label || s.label) + '. The door behind you takes you back out.');
  }

  // dev: ?debug=1 helper. KeyI while outside steps you into the next
  // interior right at its counter; while inside it drops you at that room's
  // exit door. Exists so the browser test rig can reach every room.
  devCycle() {
    if (this.game.player.inVehicle) return;
    if (this.inside) {
      const s = this.spots[this.inside];
      this.game.player.pos.set(s.exit.x, 0, s.exit.z);
      this.game.hud.showToast('[dev] at the exit of ' + s.label);
      return;
    }
    const ids = Object.keys(this.spots);
    this._devI = ((this._devI ?? -1) + 1) % ids.length;
    const id = ids[this._devI];
    this.enterInterior(id);
    const s = this.spots[id];
    const t = s.bed || s.counter;
    this.game.player.pos.set(t.x, 0, t.z);
    this.game.hud.showToast('[dev] inside ' + s.label + ' at the counter');
  }

  exitInterior() {
    const pl = this.game.player;
    pl.pos.set(this.returnPos.x, 0, this.returnPos.z);
    pl.camYaw = this.returnPos.yaw;
    this.inside = null;
    this.narrow();
  }

  orderFood() {
    const life = this.game.life, hud = this.game.hud, pl = this.game.player;
    life.openMenu('Gomti Eats', REST_ITEMS.map(it => ({
      label: it.label, price: it.price,
      fn: () => {
        if (hud.money < it.price) { hud.showToast('Not enough money.'); return; }
        hud.money -= it.price;
        pl.health = it.heal < 0 ? pl.maxHealth : Math.min(pl.maxHealth, pl.health + it.heal);
        hud.showToast('Hot from the kitchen. -Rs.' + it.price);
        life.closeMenu();
      }
    })));
  }

  reportDesk() {
    const hud = this.game.hud, tr = this.game.traffic;
    if (!tr || !(tr.wanted > 0)) { hud.showToast('No charges on you. Keep it that way.'); return; }
    if (hud.money < 500) { hud.showToast('The fine is Rs.500. Come back with the money.'); return; }
    hud.money -= 500; tr.wanted = 0; tr.wantedTimer = 0;
    this.game.bus.emit('wanted', 0);
    hud.showToast('Fine paid. The case is closed. -Rs.500');
  }
}
