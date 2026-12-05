// Life systems: petrol refuelling, general store, vehicle showroom and
// ownership, garage, and the flat property. Gives the money in your pocket
// something to do and the city something to sell.
import { CONFIG } from './config.js?v=0.9.4';
import { Vehicle, VEHICLE_TYPES } from './vehicle.js?v=0.9.6';

export class LifeSystems {
  constructor(game) {
    this.game = game;
    this.owned = []; this.propertyOwned = false;
    this.spawned = null; this.spawnedKey = null;
    this.menuOpen = false; this._warned = false; this._stalled = false; this._key = null;
    const L = game.world.LANDMARKS;
    this.pois = {};
    for (const k of ['petrol', 'store', 'showroom', 'garage', 'flat']) if (L[k]) this.pois[k] = L[k];
  }

  dist(p) { return Math.hypot(this.game.player.pos.x - p.x, this.game.player.pos.z - p.z); }
  nearestPOI(r = 3.5) {
    let best = null, bd = r;
    for (const [k, p] of Object.entries(this.pois)) { const d = this.dist(p); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  // vehicle parked close to a POI (the pump), not close to the player
  vehicleAt(k, r = 9) {
    const p = this.pois[k]; if (!p) return null;
    let best = null, bd = r;
    for (const v of this.game.vehicles) {
      const d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  prompt() {
    if (this.menuOpen) return '';
    const k = this.nearestPOI(); if (!k) return '';
    const rs = n => 'Rs.' + Math.round(n).toLocaleString('en-IN');
    if (k === 'petrol') {
      const veh = this.vehicleAt('petrol');
      if (!veh) return 'Park a vehicle at the pump to refuel';
      const need = CONFIG.life.fuelMax - veh.fuel;
      return 'Press E - Refuel (' + rs(need * CONFIG.life.pricePerUnit) + ')';
    }
    if (k === 'store') return 'Press E - General store';
    if (k === 'showroom') return 'Press E - Bhayander Motors showroom';
    if (k === 'garage') return 'Press E - Garage';
    if (k === 'flat') return this.propertyOwned ? 'Press E - Your flat (rest and save)' : 'Press E - Flat for sale (' + rs(CONFIG.life.propertyPrice) + ')';
    return '';
  }

  tryInteract() {
    if (this.menuOpen) { this.closeMenu(); return true; }
    const k = this.nearestPOI(); if (!k || this.game.player.inVehicle) return false;
    if (k === 'petrol') { this.refuel(); return true; }
    return this.openPoiMenu(k);
  }

  // G9: menu for a POI key, callable from the street and from the counter
  // inside the matching interior (the kirana shop opens the same shop).
  openPoiMenu(k) {
    const rs = n => 'Rs.' + Math.round(n).toLocaleString('en-IN');
    if (k === 'store') {
      const st = CONFIG.life.store;
      this.openMenu('General store', [
        { label: st.vada.name + ' (+' + st.vada.heal + ' health)', price: st.vada.price, fn: () => this.buyStoreItem('vada') },
        { label: st.spray.name, price: st.spray.price, fn: () => this.buyStoreItem('spray') }
      ]);
      return true;
    }
    if (k === 'showroom') {
      this.openMenu('Bhayander Motors', CONFIG.life.showroom.map(s => ({
        label: VEHICLE_TYPES[s.type].name, price: s.price, fn: () => this.buyVehicle(s)
      })));
      return true;
    }
    if (k === 'garage') { this.garageMenu(); return true; }
    if (k === 'flat') {
      if (!this.propertyOwned) this.openMenu('Flat for sale', [{ label: 'Buy this flat', price: CONFIG.life.propertyPrice, fn: () => this.buyFlat() }]);
      else this.restAtFlat();
      return true;
    }
    return false;
  }

    buyStoreItem(id) {
    const it = CONFIG.life.store[id];
    if (this.game.hud.money < it.price) { this.game.hud.showToast('Not enough money.'); return; }
    this.game.hud.money -= it.price;
    if (id === 'vada') {
      this.game.player.health = Math.min(this.game.player.maxHealth, this.game.player.health + it.heal);
      this.game.hud.showToast('Vada pav. +health. -Rs.' + it.price);
    } else {
      this.game.traffic.wanted = 0;
      this.game.hud.showToast('Wanted level cleared. -Rs.' + it.price);
    }
    this.closeMenu();
  }

  buyVehicle(s) {
    if (this.owned.some(o => o.type === s.type)) { this.game.hud.showToast('You already own a ' + VEHICLE_TYPES[s.type].name + '.'); return; }
    if (this.game.hud.money < s.price) { this.game.hud.showToast('Not enough money.'); return; }
    this.game.hud.money -= s.price;
    this.owned.push({ type: s.type, fuel: CONFIG.life.fuelMax * 0.6 });
    this.game.hud.showToast(VEHICLE_TYPES[s.type].name + ' bought! Collect it at the garage. -Rs.' + s.price.toLocaleString('en-IN'));
    this.closeMenu();
  }

  buyFlat() {
    if (this.game.hud.money < CONFIG.life.propertyPrice) { this.game.hud.showToast('Not enough money for the flat.'); return; }
    this.game.hud.money -= CONFIG.life.propertyPrice;
    this.propertyOwned = true;
    this.game.hud.showToast('The flat is yours! Rest here to save and earn rent. -Rs.' + CONFIG.life.propertyPrice.toLocaleString('en-IN'));
    this.closeMenu();
  }

  restAtFlat() {
    this.game.player.health = this.game.player.maxHealth;
    this.game.saveGame().catch(() => {});
    this.game.hud.showToast('Rested. Health restored and game saved.');
  }

  garageMenu() {
    if (!this.owned.length) { this.game.hud.showToast("You don't own a vehicle yet. Buy one at Bhayander Motors."); return; }
    this.openMenu('Garage', this.owned.map(o => ({
      label: VEHICLE_TYPES[o.type].name + ' (' + Math.round(o.fuel) + '% fuel)',
      fn: () => this.bringOut(o)
    })));
  }

  bringOut(o) {
    const g = this.game.world.LANDMARKS.garage;
    const bay = { x: g.x, z: g.z + CONFIG.life.garageBayOffset };
    if (this.spawned && !this.spawned.driver && this.spawnedKey === o) {
      this.spawned.pos.set(bay.x, 0, bay.z);
      this.spawned.mesh.position.copy(this.spawned.pos);
      this.spawned.fuel = o.fuel;
    } else {
      if (this.spawned && !this.spawned.driver) {
        this.game.scene.remove(this.spawned.mesh);
        const i = this.game.vehicles.indexOf(this.spawned);
        if (i >= 0) this.game.vehicles.splice(i, 1);
      }
      const v = new Vehicle(this.game.scene, o.type, bay.x, bay.z, 0);
      v.fuel = o.fuel;
      this.game.vehicles.push(v);
      this.spawned = v; this.spawnedKey = o;
    }
    this.game.hud.showToast(VEHICLE_TYPES[o.type].name + ' brought out of the garage.');
    this.closeMenu();
  }

  refuel() {
    const veh = this.vehicleAt('petrol');
    if (!veh) { this.game.hud.showToast('Park a vehicle at the pump.'); return; }
    const need = CONFIG.life.fuelMax - veh.fuel;
    if (need < 1) { this.game.hud.showToast('The tank is already full.'); return; }
    const cost = Math.ceil(need * CONFIG.life.pricePerUnit);
    if (this.game.hud.money < cost) { this.game.hud.showToast('Not enough money for fuel. Need Rs.' + cost); return; }
    this.game.hud.money -= cost;
    veh.fuel = CONFIG.life.fuelMax;
    this._warned = false; this._stalled = false;
    this.game.hud.showToast('Tank full. -Rs.' + cost);
  }

  openMenu(title, items) {
    this.closeMenu();
    this.menuOpen = true; this._items = items;
    let el = document.getElementById('life-menu');
    if (!el) { el = document.createElement('div'); el.id = 'life-menu'; document.body.appendChild(el); }
    el.innerHTML = '<div class="lm-box"><div class="lm-title"></div><div class="lm-list"></div><div class="lm-hint">Press a number to buy, E to close</div></div>';
    el.querySelector('.lm-title').textContent = title;
    const list = el.querySelector('.lm-list');
    items.forEach((it, i) => {
      const row = document.createElement('div'); row.className = 'lm-row';
      const key = document.createElement('span'); key.className = 'lm-key'; key.textContent = String(i + 1);
      const name = document.createElement('span'); name.className = 'lm-name'; name.textContent = it.label;
      const price = document.createElement('span'); price.className = 'lm-price'; price.textContent = it.price ? 'Rs.' + it.price.toLocaleString('en-IN') : '';
      row.append(key, name, price);
      row.onclick = () => it.fn();
      list.appendChild(row);
    });
    el.classList.add('shown');
    this._key = e => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= items.length) items[n - 1].fn();
      else if (e.key === 'Escape') this.closeMenu();
    };
    window.addEventListener('keydown', this._key);
  }

  closeMenu() {
    this.menuOpen = false; this._items = [];
    const el = document.getElementById('life-menu');
    if (el) el.classList.remove('shown');
    if (this._key) { window.removeEventListener('keydown', this._key); this._key = null; }
  }

  update(dt) {
    if (this.menuOpen && !(this.game.interiors && this.game.interiors.inside) && !this.nearestPOI(6)) this.closeMenu();
    const veh = this.game.player.inVehicle;
    if (veh) {
      if (veh.fuel <= CONFIG.life.fuelMax * CONFIG.life.lowFrac && !this._warned) {
        this._warned = true;
        this.game.hud.showToast('Low fuel! Find a petrol pump.');
      }
      if (veh.fuel <= 0 && Math.abs(veh.speed) > 0.5 && !this._stalled) {
        this._stalled = true;
        this.game.hud.showToast('Out of fuel!');
      }
      if (veh.fuel > CONFIG.life.fuelMax * CONFIG.life.lowFrac) { this._warned = false; this._stalled = false; }
    }
  }

  onNewDay() {
    if (!this.propertyOwned) return;
    this.game.hud.money += CONFIG.life.propertyRent;
    this.game.hud.showToast('Rent collected from your flat: +Rs.' + CONFIG.life.propertyRent);
  }

  save() {
    if (this.spawnedKey && this.spawned) this.spawnedKey.fuel = this.spawned.fuel;
    return { owned: this.owned, propertyOwned: this.propertyOwned };
  }
  load(d) {
    if (!d) return;
    this.owned = Array.isArray(d.owned) ? d.owned : [];
    this.propertyOwned = !!d.propertyOwned;
  }
}
