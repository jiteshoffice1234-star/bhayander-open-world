// HUD: money, stars, health, speed, objective, prompts, minimap + big map.
import { CONFIG } from './config.js?v=0.9.4';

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
    // GPS: destination + road-following route (Phase M2)
    this.route = null; this.dest = null; this.destList = null; this.destIdx = -1;
    this.gpsEl = document.createElement('div');
    this.gpsEl.style.cssText = 'position:fixed;left:12px;bottom:214px;color:#35d1ff;font:700 12px system-ui;background:rgba(0,0,0,.55);padding:4px 10px;border-radius:12px;z-index:20;display:none;';
    document.body.appendChild(this.gpsEl);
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
    if (this.gpsEl) {
      if (this.dest) {
        const t = vehicle ? vehicle.pos : player.pos;
        const d = Math.round(Math.hypot(this.dest.x - t.x, this.dest.z - t.z));
        this.gpsEl.style.display = 'block';
        this.gpsEl.textContent = 'GPS \u2192 ' + this.dest.name + ' \u00b7 ' + d + ' m';
      } else this.gpsEl.style.display = 'none';
    }
    // Phase M4 perf: the minimap used to repaint every frame (roads + route +
    // landmarks on a 2D canvas 60x a second). Repaint at ~10 Hz instead, and
    // immediately when a marker the player set changes.
    if (this._miniSkip === undefined) { this._miniSkip = 0; this._miniDirty = true; }
    if (this._miniDirty || ++this._miniSkip >= 6) { this._miniSkip = 0; this._miniDirty = false; this.drawMinimap(player, vehicle); }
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
    // GPS route: cyan polyline along real roads
    if (this.route && this.dest) {
      g.strokeStyle = '#35d1ff'; g.lineWidth = view.full ? 2.2 : 1.6; g.beginPath();
      let started = false;
      for (const p of this.route) {
        if (!view.full && (Math.abs(p.x - view.cx) > 300 + pad || Math.abs(p.z - view.cz) > 300 + pad)) { started = false; continue; }
        const sx = tx(p.x), sy = ty(p.z);
        if (!started) { g.moveTo(sx, sy); started = true; } else g.lineTo(sx, sy);
      }
      g.stroke();
    }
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
    if (this.dest) {
      const dx = tx(this.dest.x), dy = ty(this.dest.z);
      g.fillStyle = '#ff5f9e'; g.beginPath();
      g.moveTo(dx, dy - 7); g.lineTo(dx + 5, dy); g.lineTo(dx, dy + 7); g.lineTo(dx - 5, dy); g.closePath(); g.fill();
      if (view.full) { g.fillStyle = '#ff9ec4'; g.fillText(this.dest.name, dx, dy - 10); }
    }
    const px = tx(player.pos.x), pz = ty(player.pos.z);
    const h2 = vehicle ? vehicle.heading : player.heading;
    g.save(); g.translate(px, pz); g.rotate(-h2);
    g.fillStyle = '#66ddff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill();
    g.restore();
  }
  setTarget(t) { this._target = t; this._miniDirty = true; }
  nearestNode(x, z) {
    let best = -1, bd = Infinity;
    const N = this.world.nodes || [];
    for (let i = 0; i < N.length; i++) {
      const d = (N[i].x - x) * (N[i].x - x) + (N[i].z - z) * (N[i].z - z);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  setDestinationPoi(poi, pos) {
    this._miniDirty = true;
    const W = this.world;
    const start = this.nearestNode(pos.x, pos.z), goal = this.nearestNode(poi.x, poi.z);
    if (start < 0 || goal < 0) return false;
    // dijkstra over the real road graph, cheapest by edge length
    const dist = new Map([[start, 0]]), prev = new Map(), Q = [start], inQ = new Set([start]);
    while (Q.length) {
      let bi = 0;
      for (let i = 1; i < Q.length; i++) if (dist.get(Q[i]) < dist.get(Q[bi])) bi = i;
      const u = Q.splice(bi, 1)[0]; inQ.delete(u);
      if (u === goal) break;
      const du = dist.get(u);
      for (const ei of (W.adj.get(u) || [])) {
        const e = W.edges[ei];
        const v = e.a === u ? e.b : e.a;
        const nd = du + e.len;
        if (!dist.has(v) || nd < dist.get(v)) { dist.set(v, nd); prev.set(v, ei); if (!inQ.has(v)) { Q.push(v); inQ.add(v); } }
      }
    }
    if (!dist.has(goal)) return false;
    const pts = []; let cur = goal, guard = 0;
    while (cur !== start && guard++ < 100000) {
      const e = W.edges[prev.get(cur)];
      const from = e.a === cur ? e.b : e.a;
      const seq = e.a === from ? e.pts : e.pts.slice().reverse();
      pts.unshift.apply(pts, seq);
      cur = from;
    }
    pts.push({ x: poi.x, z: poi.z });
    this.route = pts; this.dest = { x: poi.x, z: poi.z, name: poi.name };
    return true;
  }
  cycleDestination(pos, world) {
    const pois = world.cityPois || [];
    if (!pois.length) { this.showToast('GPS: no places loaded yet'); return; }
    if (!this.destList) {
      this.destList = pois.map(p => ({ p, d: Math.hypot(p.x - pos.x, p.z - pos.z) }))
        .sort((a, b) => a.d - b.d).slice(0, 24);
      this.destIdx = -1;
    }
    this.destIdx = (this.destIdx + 1) % this.destList.length;
    const pick = this.destList[this.destIdx];
    if (this.setDestinationPoi(pick.p, pos)) this.showToast('GPS: ' + pick.p.name + ', ' + Math.round(pick.d) + ' m. Follow the cyan line (B next place, X clear)');
    else this.showToast('GPS: no road route to ' + pick.p.name);
  }
  clearDestination() {
    this._miniDirty = true;
    if (this.dest || this.destList) {
      this.route = null; this.dest = null; this.destList = null;
      this.showToast('GPS cleared');
    }
  }
}
