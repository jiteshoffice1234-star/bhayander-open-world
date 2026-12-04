// Day/night cycle: sun, sky, fog and streetlight state.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.5.2';

const PALETTES = [ // [t, sky, fog, hemi, sun]
  { t: 0.00, sky: 0x0a0e1c, fog: 0x0a0e1c, hemi: 0.25, sun: 0.00 },
  { t: 0.22, sky: 0x33415e, fog: 0x3c4a66, hemi: 0.5, sun: 0.15 },
  { t: 0.27, sky: 0xf0a45c, fog: 0xd8986a, hemi: 0.7, sun: 0.7 },
  { t: 0.35, sky: 0x87b8e8, fog: 0xa8c4e0, hemi: 0.9, sun: 1.0 },
  { t: 0.65, sky: 0x87b8e8, fog: 0xa8c4e0, hemi: 0.9, sun: 1.0 },
  { t: 0.74, sky: 0xe07a4a, fog: 0xc8754e, hemi: 0.6, sun: 0.6 },
  { t: 0.80, sky: 0x22304e, fog: 0x28365a, hemi: 0.4, sun: 0.1 },
  { t: 1.00, sky: 0x0a0e1c, fog: 0x0a0e1c, hemi: 0.25, sun: 0.0 }
];

export class DayNight {
  constructor(scene, sunLight, hemiLight) {
    this.scene = scene; this.sun = sunLight; this.hemi = hemiLight;
    this.t = 0.35; // start mid-morning
    this.scene.fog = new THREE.Fog(0xa8c4e0, 60, CONFIG.fog.mid);
  }
  get hour() { return this.t * 24; }
  setFogDistance(d) { this.scene.fog.far = d; }
  update(dt) {
    this.t = (this.t + dt / CONFIG.dayLength) % 1;
    const a = this.t * Math.PI * 2 - Math.PI / 2;
    this.sun.position.set(Math.cos(a) * 300, Math.max(12, Math.sin(a) * 300), 120);
    // palette lerp
    let p0 = PALETTES[0], p1 = PALETTES[PALETTES.length - 1];
    for (let i = 0; i < PALETTES.length - 1; i++)
      if (this.t >= PALETTES[i].t && this.t <= PALETTES[i + 1].t) { p0 = PALETTES[i]; p1 = PALETTES[i + 1]; break; }
    const f = p1.t === p0.t ? 0 : (this.t - p0.t) / (p1.t - p0.t);
    const sky = new THREE.Color(p0.sky).lerp(new THREE.Color(p1.sky), f);
    const fog = new THREE.Color(p0.fog).lerp(new THREE.Color(p1.fog), f);
    this.scene.background = sky; this.scene.fog.color = fog;
    this.hemi.intensity = p0.hemi + (p1.hemi - p0.hemi) * f;
    this.sun.intensity = p0.sun + (p1.sun - p0.sun) * f;
    const night = this.sun.intensity < 0.25;
    if (this._lamps !== night) {
      this._lamps = night;
      this.scene.traverse(o => { if (o.name === 'lampState') o.userData.on = night; });
    }
    return { night, hour: this.hour };
  }
}
