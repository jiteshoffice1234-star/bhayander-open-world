// HUD: money, stars, health, speed, objective, prompts, minimap + big map.
import { CONFIG } from './config.js?v=0.9.0';

export class HUD {
  constructor(world, bus) {
    this.world = world; this.bus = bus;
    this.money = CONFIG.money.start;
    this.wanted = 0; this.health = 100;
    this.el = {
      money: document.getElementById('hud-money'), stars: document.getElementById('hud-stars'),
      health: document.getElementById('hud-health-fill'), objective: document.getElementById('hud-objective'),
      prompt: document.getElementById('hud-prompt'), speed: document.getElementById('hud-speed'),
      toast: document.getElementById('hud-toast'), weapon: document.getElementById('hud-weapon'),
      fuel: document.getElementById('hud-fuel'), fuelFill: document.getElementById('hud-fuel-fill'),
      mini: document.getElementById('minimap'), big: document.getElementById('bigmap')
    };
    // day/night clock readout
    this.clockEl = document.createElement('div');
    this.clockEl.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);color:#fff;font:700 15px system-ui;letter-spacing:1px;background:rgba(0,0,0,.45);padding:5px 14px;border-radius:16px;z-index:20;';
    document.body.appendChild(this.clockEl);
    this.bus.on('money', amt => { this.money += amt; this.bus.emit('money-changed', this.money); });
    this.bus.on('wanted', w => this.wanted = w);
    this.bus.on('objective', t => this.el.objective.textContent = t ? 'OBJECTIVE: ' + t : '');
    this.bus.on('toast', t => this.showToast(t));
  }
  showToast(text, ms = 4200) {
    this.el.toast.textContent = text; this.el.toast.style.opacity = 1;
    clearTimeout(this._tt); this._tt = setTimeout(() => this.el.toast.style.opacity = 0, ms);
  }
  prompt(text) { this.el.prompt.textContent = text || ''; }
  setWeapon(key, ammo, weapons) { this._wpn = key; this._ammo = ammo; this._wpnName = weapons[key].name; }
  bigMsg(title, sub) {
    let el = document.getElementById('hud-big');
    if (!el) {
      el = document.createElement('div'); el.id = 'hud-big';
      el.innerHTML = '<div class="big-title"></div><div class="big-sub"></div>';
      document.body.appendChild(el);
    }
    el.querySelector('.big-title').textContent = title || '';
    el.querySelector('.big-sub').textContent = sub || '';
    el.classList.toggle('shown', !!title);
  }
  update(player, vehicle, daynight) {
    if (this.clockEl) {
      const h24 = Math.floor(daynight.hour), mn = Math.floor((daynight.hour - h24) * 60);
      const ampm = h24 < 12 ? 'AM' : 'PM';
      this.clockEl.textContent = (h24 % 12 || 12) + ':' + String(mn).padStart(2, '0') + ' ' + ampm;
    }
    this.el.money.textContent = '₹ ' + this.money.toLocaleString('en-IN');
    this.el.stars.textContent = '★'.repeat(this.wanted) + '☆'.repeat(5 - this.wanted);
    this.el.health.style.width = this.health + '%';
    this.el.speed.textContent = vehicle ? Math.round(Math.abs(vehicle.speed) * 3.6) + ' km/h' : '';
    if (this.el.weapon) this.el.weapon.textContent = this._wpnName ? (this._wpnName + (this._wpn === 'pistol' ? ' x' + this._ammo : '')) : '';
    if (this.el.fuel) {
      this.el.fuel.style.display = vehicle ? 'block' : 'none';
      if (vehicle) this.el.fuelFill.style.width = Math.max(0, vehicle.fuel || 0) + '%';
    }
    this.drawMinimap(player, vehicle);
  }
  drawMinimap(player, vehicle) {
    const c = this.el.mini, g = c.getContext('2d');
    this.drawMap(g, c.width, player, vehicle, { cx: player.pos.x, cz: player.pos.z, scale: c.width / 560, full: false });
  }
  drawBigMap(player, vehicle) {
    const c = this.el.big, g = c.getContext('2d');
    const e = this.world.extents;
    const span = Math.max(e.maxx - e.minx, e.maxz - e.minz);
    this.drawMap(g, c.width, player, vehicle, { cx: (e.minx + e.maxx) / 2, cz: (e.minz + e.maxz) / 2, scale: c.width / span * 0.98, full: true });
  }
  drawMap(g, size, player, vehicle, view) {
    const tx = x => size / 2 + (x - view.cx) * view.scale;
    const ty = z => size / 2 + (z - view.cz) * view.scale;
    const pad = 60 / view.scale;
    g.fillStyle = '#101219'; g.fillRect(0, 0, size, size);
    g.strokeStyle = '#3a3e52'; g.lineWidth = 1;
    const R = this.world.mapRoads || [];
    g.beginPath();
    for (let i = 0; i < R.length; i += 4) {
      const x1 = R[i], z1 = R[i + 1], x2 = R[i + 2], z2 = R[i + 3];
      if (!view.full && (Math.abs(x1 - view.cx) > 300 + pad || Math.abs(z1 - view.cz) > 300 + pad)) continue;
      g.moveTo(tx(x1), ty(z1)); g.lineTo(tx(x2), ty(z2));
    }
    g.stroke();
    const names = { station: 'STN', police: 'POL', hospital: 'HOS', market: 'MKT', petrol: 'PET', chai: 'CHAI', store: 'SHOP', showroom: 'SHOW', garage: 'GAR', flat: 'FLAT' };
    g.font = '9px sans-serif'; g.textAlign = 'center';
    for (const [k, v] of Object.entries(this.world.LANDMARKS)) {
      if (!view.full && Math.hypot(v.x - view.cx, v.z - view.cz) > 300 + pad) continue;
      g.fillStyle = '#f5b942';
      g.beginPath(); g.arc(tx(v.x), ty(v.z), 4, 0, 7); g.fill();
      if (view.full) { g.fillStyle = '#e8e6df'; g.fillText(names[k] || k, tx(v.x), ty(v.z) - 7); }
    }
    const target = this._target;
    if (target) { g.fillStyle = '#ffd24d'; g.beginPath(); g.arc(tx(target.x), ty(target.z), 5, 0, 7); g.fill(); }
    const px = tx(player.pos.x), pz = ty(player.pos.z);
    const h2 = vehicle ? vehicle.heading : player.heading;
    g.save(); g.translate(px, pz); g.rotate(-h2);
    g.fillStyle = '#66ddff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill();
    g.restore();
  }
  setTarget(t) { this._target = t; }
}
