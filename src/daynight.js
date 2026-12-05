// Day/night cycle: gradient sky dome with sun, moon, stars and drifting
// clouds, plus fog and streetlight state.
import * as THREE from 'three';
import { CONFIG } from './config.js?v=0.8.0';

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

const SKY_VERT = 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FRAG = [
  'uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;',
  'void main() {',
  '  vec3 d = normalize(vDir);',
  '  vec3 col = mix(bottomColor, topColor, smoothstep(-0.04, 0.42, d.y));',
  '  float halo = pow(max(dot(d, normalize(sunDir)), 0.0), 12.0);',
  '  col += sunColor * halo * 0.6;',
  '  gl_FragColor = vec4(col, 1.0);',
  '}'
].join('\n');

export class DayNight {
  constructor(scene, sunLight, hemiLight, camera) {
    this.scene = scene; this.sun = sunLight; this.hemi = hemiLight; this.camera = camera || null;
    this.t = 0.35; // start mid-morning
    this.scene.fog = new THREE.Fog(0xa8c4e0, 60, CONFIG.fog.mid);
    this._dir = new THREE.Vector3(); this._dir2 = new THREE.Vector3();

    const sky = new THREE.Group();
    // gradient dome that follows the camera
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 14), new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x87b8e8) }, bottomColor: { value: new THREE.Color(0xa8c4e0) },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(0xfff0c0) }
      }
    }));
    this.dome.renderOrder = -1; this.dome.frustumCulled = false;
    sky.add(this.dome);
    // stars on the upper hemisphere, faded in by update()
    const sp = [];
    for (let i = 0; i < 420; i++) {
      const ang = Math.random() * Math.PI * 2, y = 0.08 + Math.random() * 0.9, r = Math.sqrt(1 - y * y);
      sp.push(Math.cos(ang) * r * 860, y * 860, Math.sin(ang) * r * 860);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xdde8ff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    sky.add(new THREE.Points(sg, this.starMat));
    // sun and moon discs
    this.sunDisc = new THREE.Mesh(new THREE.CircleGeometry(26, 24), new THREE.MeshBasicMaterial({ color: 0xfff3cf, fog: false }));
    this.moonDisc = new THREE.Mesh(new THREE.CircleGeometry(17, 24), new THREE.MeshBasicMaterial({ color: 0xe4ebf6, fog: false }));
    sky.add(this.sunDisc, this.moonDisc);
    // drifting cloud puffs, lit by the sun so they darken at dusk
    this.cloudMat = new THREE.MeshBasicMaterial({ color: 0xf4f6f9, transparent: true, opacity: 0.85, fog: false, depthWrite: false });
    this.clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), this.cloudMat, 16);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 16; i++) {
      m4.compose(
        new THREE.Vector3((Math.random() - 0.5) * 1300, 150 + Math.random() * 160, (Math.random() - 0.5) * 1300),
        new THREE.Quaternion(),
        new THREE.Vector3(16 + Math.random() * 26, 4 + Math.random() * 4, 12 + Math.random() * 18)
      );
      this.clouds.setMatrixAt(i, m4);
    }
    this.clouds.frustumCulled = false;
    sky.add(this.clouds);
    this.sky = sky;
    scene.add(sky);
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
    // sky dome colours track the palette; the sun casts a warm halo
    const u = this.dome.material.uniforms;
    u.topColor.value.copy(sky); u.bottomColor.value.copy(fog);
    this._dir.set(Math.cos(a), Math.sin(a), 0.35).normalize();
    u.sunDir.value.copy(this._dir);
    u.sunColor.value.setHex(0xfff0c0).multiplyScalar(0.25 + this.sun.intensity * 0.75);
    if (this.camera) {
      this.sky.position.set(this.camera.position.x, 0, this.camera.position.z);
      const c = this.camera.position;
      this.sunDisc.position.copy(c).addScaledVector(this._dir, 820);
      this.sunDisc.lookAt(c);
      this.sunDisc.visible = this._dir.y > -0.06;
      this._dir2.set(-Math.cos(a), -Math.sin(a), 0.3).normalize();
      this.moonDisc.position.copy(c).addScaledVector(this._dir2, 820);
      this.moonDisc.lookAt(c);
      this.moonDisc.visible = this._dir2.y > 0.06;
    }
    this.clouds.rotation.y += dt * 0.002;
    this.cloudMat.color.setScalar(0.22 + 0.78 * this.sun.intensity);
    this.starMat.opacity = THREE.MathUtils.clamp(1 - this.sun.intensity / 0.3, 0, 1) * 0.9;
    const night = this.sun.intensity < 0.25;
    if (this._lamps !== night) {
      this._lamps = night;
      this.scene.traverse(o => { if (o.name === 'lampState') o.userData.on = night; });
    }
    return { night, hour: this.hour };
  }
}
