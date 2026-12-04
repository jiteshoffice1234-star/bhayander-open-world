// HUD: money, stars, health, speed, objective, prompts, minimap + big map.
import { CONFIG } from './config.js';

export class HUD {
  constructor(world, bus) {
    this.world = world; this.bus = bus;
    this.money = CONFIG.money.start;
    this.wanted = 0; this.health = 100;
    this.el = {
      money: document.getElementById('hud-money'), stars: document.getElementById('hud-stars'),
      health: document.getElementById('hud-health-fill'), objective: document.getElementById('hud-objective'),
      prompt: document.getElementById('hud-prompt'), speed: document.getElementById('hud-speed'),
      toast: document.getElementById('hud-toast'),
      mini: document.getElementById('minimap'), big: document.getElementById('bigmap')
    };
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
  update(player, vehicle, daynight) {
    this.el.money.textContent = '₹ ' + this.money.toLocaleString('en-IN');
    this.el.stars.textContent = '★'.repeat(this.wanted) + '☆'.repeat(5 - this.wanted);
    this.el.health.style.width = this.health + '%';
    this.el.speed.textContent = vehicle ? Math.round(Math.abs(vehicle.speed) * 3.6) + ' km/h' : '';
    this.drawMinimap(player, vehicle);
  }
  drawMinimap(player, vehicle) {
    const c = this.el.mini, g = c.getContext('2d');
    this.drawMap(g, c.width, player, vehicle, 0.14);
  }
  drawBigMap(player, vehicle) {
    const c = this.el.big, g = c.getContext('2d');
    this.drawMap(g, c.width, player, vehicle, c.width / (CONFIG.grid * (CONFIG.block + CONFIG.road)));
  }
  drawMap(g, size, player, vehicle, scale) {
    const W = CONFIG.grid * (CONFIG.block + CONFIG.road);
    const cx = size / 2, cy = size / 2;
    const tx = x => cx + x * scale, ty = z => cy + z * scale;
    g.fillStyle = '#101219'; g.fillRect(0, 0, size, size);
    g.strokeStyle = '#3a3e52'; g.lineWidth = Math.max(2, CONFIG.road * scale);
    for (let i = 0; i <= CONFIG.grid; i++) {
      const c = i * (CONFIG.block + CONFIG.road) + CONFIG.block + CONFIG.road / 2 - W / 2;
      g.beginPath(); g.moveTo(tx(c), ty(-W / 2)); g.lineTo(tx(c), ty(W / 2)); g.stroke();
      g.beginPath(); g.moveTo(tx(-W / 2), ty(c)); g.lineTo(tx(W / 2), ty(c)); g.stroke();
    }
    // railway corridor
    g.strokeStyle = '#7a6f52'; g.lineWidth = 3;
    const rz = (CONFIG.railRow * (CONFIG.block + CONFIG.road)) - W / 2 + CONFIG.block / 2;
    g.beginPath(); g.moveTo(tx(-W / 2), ty(rz)); g.lineTo(tx(W / 2), ty(rz)); g.stroke();
    // landmarks
    const names = { station: 'STN', police: 'POL', hospital: 'HOS', market: 'MKT', petrol: 'PET', park: 'PARK', chai: 'CHAI' };
    g.font = '9px sans-serif'; g.textAlign = 'center';
    for (const [k, v] of Object.entries(this.world?.LANDMARKS || {})) {
      g.fillStyle = '#f5b942';
      g.beginPath(); g.arc(tx(v.x), ty(v.z), 4, 0, 7); g.fill();
      if (scale > 0.5) { g.fillStyle = '#e8e6df'; g.fillText(names[k] || k, tx(v.x), ty(v.z) - 7); }
    }
    // mission marker / waypoint
    const target = this._target;
    if (target) { g.fillStyle = '#ffd24d'; g.beginPath(); g.arc(tx(target.x), ty(target.z), 5, 0, 7); g.fill(); }
    // player arrow
    const px = tx(player.pos.x), pz = ty(player.pos.z);
    const h = vehicle ? vehicle.heading : player.heading;
    g.save(); g.translate(px, pz); g.rotate(-h);
    g.fillStyle = '#66ddff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill();
    g.restore();
  }
  setTarget(t) { this._target = t; }
}
