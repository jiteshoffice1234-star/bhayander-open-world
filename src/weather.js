// Phase G4: weather system. Clear / cloudy / rain states with smooth blends,
// cheap rain particles, wet-road tint, puddles, thunder flashes, umbrellas on
// some pedestrians, and slower traffic in rain. All effects are post-adjustments
// on top of the day/night system, so day and night both weather correctly.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { CONFIG } from './config.js?v=0.9.4';
import { IS_TOUCH } from './core/input.js?v=0.9.4';

const SKY_CLOUDY = new THREE.Color(0x6a7585), FOG_CLOUDY = new THREE.Color(0x77808e);
const CLOUD_WHITE = new THREE.Color(0xf4f6f9), CLOUD_GREY = new THREE.Color(0x99a3b3);
const SKY_RAIN = new THREE.Color(0x414c5c), FOG_RAIN = new THREE.Color(0x4a5566);

function streakTex() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 32);
  gr.addColorStop(0, 'rgba(210,225,240,0)'); gr.addColorStop(0.35, 'rgba(210,225,240,0.55)');
  gr.addColorStop(1, 'rgba(210,225,240,0)');
  g.fillStyle = gr; g.fillRect(3, 0, 2, 32);
  const t = new THREE.CanvasTexture(c); return t;
}

export class Weather {
  constructor(scene, world, isTouch = IS_TOUCH) {
    this.scene = scene; this.world = world; this.touch = isTouch;
    const q = new URLSearchParams(location.search);
    const force = q.get('weather') || (q.get('rain') ? 'rain' : null);
    this.state = force || 'clear';
    this.timer = 25 + Math.random() * 30;          // seconds until the next state change
    this.f = { clear: 1, cloudy: 0, rain: 0 };     // blend weight per state
    if (force) { this.f = { clear: 0, cloudy: 0, rain: 0 }; this.f[force] = 1; } // dev params start settled
    this.rainF = 0;                                // rain weight, read by traffic / player
    this.rainChain = 0;                            // back-to-back rain = monsoon spells
    this.thunderT = 14 + Math.random() * 20;
    this._blend = { clear: 0.14, cloudy: 0.10, rain: 0.07 }; // lerp speeds

    // rain streaks: one Points cloud that follows the camera
    const n = this.touch ? 420 : 1300;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 56;
      pos[i * 3 + 1] = Math.random() * 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 56;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainMat = new THREE.PointsMaterial({
      map: streakTex(), size: 1.15, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true, fog: false,
    });
    this.rain = new THREE.Points(g, this.rainMat);
    this.rain.frustumCulled = false; this.rain.visible = false;
    scene.add(this.rain);

    // puddles: flat dark discs near the lamps (which stand along the roads),
    // merged into ONE plain mesh (no instancing shader path)
    if (world.lampPts) {
      const pn = this.touch ? 140 : 300;
      const disc = new THREE.CircleGeometry(1, 10); disc.rotateX(-Math.PI / 2);
      const src = disc.attributes.position.array; // fan around origin, y = 0
      const pos = [], idx = [];
      for (let i = 0; i < pn; i++) {
        const L = world.lampPts[i % world.lampPts.length];
        const cx = L.x + (Math.random() - 0.5) * 9, cz = L.z + (Math.random() - 0.5) * 9;
        const rr = 0.8 + Math.random() * 1.4, base = pos.length / 3;
        for (let v = 0; v < src.length; v += 3) pos.push(cx + src[v] * rr, 0.05, cz + src[v + 2] * rr);
        for (let v = 1; v < src.length / 3 - 1; v++) idx.push(base, base + v, base + v + 1);
      }
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      pg.setIndex(idx);
      this.puddleMat = new THREE.MeshBasicMaterial({ color: 0x36455a, transparent: true, opacity: 0, depthWrite: false });
      this.puddles = new THREE.Mesh(pg, this.puddleMat);
      this.puddles.frustumCulled = false; this.puddles.visible = false;
      scene.add(this.puddles);
    }

    // wet look: one shared multiplier over the road/footpath vertex colours
    this.dryColor = new THREE.Color(0xffffff);
    this.wetColor = new THREE.Color(0x7e8a99);
    if (world.roadMesh) world.roadMesh.material.color.copy(this.dryColor);

    // thunder flash: a fullscreen div, no render cost
    if (typeof document !== 'undefined' && !document.getElementById('thunderflash')) {
      this.flashEl = document.createElement('div');
      this.flashEl.id = 'thunderflash';
      Object.assign(this.flashEl.style, {
        position: 'fixed', inset: '0', background: '#dfe8f2', opacity: '0',
        pointerEvents: 'none', zIndex: '40', mixBlendMode: 'screen',
      });
      document.body.appendChild(this.flashEl);
    }
  }

  setState(s) {
    if (this.state === s) return;
    this.state = s;
    if (s === 'rain') this.rainChain++;
    else this.rainChain = 0;
    // spell lengths stretch when rains come back to back (monsoon feel)
    const base = { clear: 110, cloudy: 95, rain: 100 }[s] || 100;
    this.timer = base + Math.random() * base;
    if (this.rainChain > 0 && s === 'rain') this.timer *= 1.6;
  }

  next() {
    // clear -> cloudy -> rain loop, with monsoon spells chaining extra rain
    if (this.rainChain > 0 && this.state === 'rain' && Math.random() < 0.5) { this.setState('cloudy'); return; }
    const order = { clear: 'cloudy', cloudy: Math.random() < 0.55 ? 'rain' : 'clear', rain: 'cloudy' };
    this.setState(order[this.state]);
  }

  update(dt, daynight, camera) {
    // state timing
    this.timer -= dt;
    if (this.timer <= 0) this.next();
    // blend weights toward the active state
    const step = this._blend[this.state];
    this.f.clear += ((this.state === 'clear' ? 1 : 0) - this.f.clear) * Math.min(1, step * dt);
    this.f.cloudy += ((this.state === 'cloudy' ? 1 : 0) - this.f.cloudy) * Math.min(1, step * dt);
    this.f.rain += ((this.state === 'rain' ? 1 : 0) - this.f.rain) * Math.min(1, step * dt);
    const c = this.f.cloudy, r = this.f.rain;
    this.rainF = r;

    // ---- apply on top of the day/night palette ----
    if (daynight) {
      const dim = 1 - (0.45 * c + 0.30 * r);
      daynight.sun.intensity *= dim;
      daynight.hemi.intensity *= 1 - (0.22 * c + 0.16 * r);
      const baseSky = new THREE.Color(daynight.scene.background);
      const baseFog = new THREE.Color(daynight.scene.fog.color);
      baseSky.lerp(c > r ? SKY_CLOUDY : SKY_RAIN, Math.max(c, r) * 0.85);
      baseFog.lerp(c > r ? FOG_CLOUDY : FOG_RAIN, Math.max(c, r) * 0.85);
      daynight.scene.background = baseSky;
      daynight.scene.fog.color = baseFog;
      // the visible sky is the gradient dome; daynight resets its uniforms from
      // the palette each frame, so weather re-tints them right after
      const du = daynight.dome && daynight.dome.material && daynight.dome.material.uniforms;
      if (du) {
        const tw = Math.max(c, r) * 0.85;
        du.topColor.value.lerp(c > r ? SKY_CLOUDY : SKY_RAIN, tw);
        du.bottomColor.value.lerp(c > r ? FOG_CLOUDY : FOG_RAIN, tw);
      }
      if (daynight.cloudMat) daynight.cloudMat.color.copy(CLOUD_WHITE).lerp(CLOUD_GREY, Math.max(c, r) * 0.8);
      // rain pulls the fog wall closer
      if (this._baseFogFar === undefined && daynight.scene.fog.far) this._baseFogFar = daynight.scene.fog.far;
      if (this._baseFogFar) daynight.setFogDistance(this._baseFogFar * (1 - 0.38 * r));
    }

    // ---- wet roads and puddles ----
    if (this.world.roadMesh) this.world.roadMesh.material.color.copy(this.dryColor).lerp(this.wetColor, r);
    if (this.puddles) { this.puddles.visible = r > 0.02; this.puddleMat.opacity = 0.55 * r; }

    // ---- rain particles around the camera ----
    this.rain.visible = r > 0.03;
    if (this.rain.visible && camera) {
      this.rainMat.opacity = 0.6 * r;
      this.rain.position.set(camera.position.x, 0, camera.position.z);
      const p = this.rain.geometry.attributes.position;
      const arr = p.array, n = arr.length / 3;
      const fall = dt * 15;
      for (let i = 0; i < n; i++) {
        arr[i * 3 + 1] -= fall * (1 + (i % 5) * 0.08);
        arr[i * 3] += dt * 1.6; // light wind drift
        if (arr[i * 3 + 1] < 0) { arr[i * 3 + 1] = 18 + Math.random() * 4; arr[i * 3] = (Math.random() - 0.5) * 56; arr[i * 3 + 2] = (Math.random() - 0.5) * 56; }
      }
      p.needsUpdate = true;
    }

    // ---- thunder ----
    if (r > 0.6) {
      this.thunderT -= dt;
      if (this.thunderT <= 0) { this.thunderT = 16 + Math.random() * 26; this.flash(); }
    }
  }

  flash() {
    if (!this.flashEl) return;
    this.flashEl.style.transition = 'none';
    this.flashEl.style.opacity = '0.5';
    requestAnimationFrame(() => {
      this.flashEl.style.transition = 'opacity 0.45s ease-out';
      this.flashEl.style.opacity = '0';
    });
  }
}
