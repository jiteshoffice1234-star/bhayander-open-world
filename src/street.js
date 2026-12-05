// Phase G2 street detail: roll-down shop shutters and signboards, torn wall
// posters, sagging electric cables between street lights, drain covers, stray
// dogs and chai stalls. Everything is canvas-generated or primitive-built,
// instanced where it repeats, and seeded so every reload builds the same
// streets. Zero asset files, zero cost (see ASSET_CREDITS.md).
import * as THREE from 'three';
import { IS_TOUCH } from './core/input.js?v=0.9.3';

const texCache = new Map();
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296; }

function canvasTex(key, w, h, paint) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
  texCache.set(key, t); return t;
}

// Roll-down shutters: horizontal corrugation, rust blotches, grime at the base.
function shutterTex(variant) {
  return canvasTex('shutter' + variant, 128, 128, (g) => {
    const bases = ['#8a99a8', '#7d8a96', '#98a3a8', '#6f7a86', '#9aa8b4', '#5f6a76'];
    g.fillStyle = bases[variant % bases.length]; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      g.fillStyle = 'rgba(0,0,0,0.26)'; g.fillRect(0, y, 128, 2);
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, y + 2, 128, 3);
    }
    const r = rng(91 + variant);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = 'rgba(122,68,34,' + (0.10 + r() * 0.22).toFixed(2) + ')';
      const s = 3 + r() * 12; g.fillRect(r() * 128, r() * 128, s, s * (0.5 + r()));
    }
    g.fillStyle = 'rgba(20,18,14,0.34)'; g.fillRect(0, 104, 128, 24);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, 128, 4); g.fillRect(0, 0, 4, 128); g.fillRect(124, 0, 4, 128);
  });
}

const SHOP_SIGNS = [
  { t: 'SHREE GANESH STORES', bg: '#f5c518', fg: '#3a2a06' },
  { t: 'MUMBAI SWEETS', bg: '#d9483b', fg: '#fff2e0' },
  { t: 'HARI OM HARDWARE', bg: '#2e6f4e', fg: '#f2fff2' },
  { t: 'CELL POINT', bg: '#1d4f9e', fg: '#eaf2ff' },
  { t: 'MEDICAL & GENERAL', bg: '#f2f2ee', fg: '#c0392b' },
  { t: 'NEW FASHION TAILORS', bg: '#7a4f9e', fg: '#f6ecff' },
  { t: 'JAI MATA DI XEROX', bg: '#203040', fg: '#ffd98a' },
  { t: '\u0936\u094d\u0930\u0940 \u0915\u0943\u0937\u094d\u0923 \u0915\u093f\u0930\u093e\u0928\u093e', bg: '#ffe9b8', fg: '#6a3a08' }
];
function signTex(variant) {
  return canvasTex('shopsign' + variant, 256, 64, (g) => {
    const s = SHOP_SIGNS[variant];
    g.fillStyle = s.bg; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 58);
    g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 24px "Noto Sans", "Noto Sans Devanagari", Arial, sans-serif';
    g.fillText(s.t, 128, 33);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 58, 256, 6);
  });
}

const POSTERS = [
  { bg: '#f7e94a', ink: '#20201c', lines: ['SALE', '50% OFF'] },
  { bg: '#e8e4d8', ink: '#33404a', lines: ['TO LET', '1 BHK FLAT', 'CONTACT:'] },
  { bg: '#d84a3a', ink: '#fff3e0', lines: ['SUPERHIT', 'AAJ HI DEKHO'] },
  { bg: '#eef2f7', ink: '#203050', lines: ['TUITION', '10th - 12th', 'COMMERCE'] }
];
function posterTex(variant) {
  return canvasTex('poster' + variant, 96, 128, (g) => {
    const p = POSTERS[variant];
    g.fillStyle = p.bg; g.fillRect(0, 0, 96, 128);
    const r = rng(31 + variant);
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(90,70,40,0.12)'; g.fillRect(r() * 96, r() * 128, 6 + r() * 14, 4 + r() * 8); }
    g.fillStyle = p.ink; g.textAlign = 'center';
    g.font = 'bold 22px Arial'; g.fillText(p.lines[0], 48, 40);
    g.font = 'bold 14px Arial';
    for (let i = 1; i < p.lines.length; i++) g.fillText(p.lines[i], 48, 40 + i * 20);
    // torn bottom edge
    g.clearRect(70, 118, 26, 10); g.clearRect(4, 122, 18, 6);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.moveTo(70, 128); g.lineTo(88, 112); g.lineTo(70, 118); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, 0, 96, 3);
  });
}

function awningTex() {
  return canvasTex('awning', 64, 64, (g) => {
    for (let x = 0; x < 64; x += 16) { g.fillStyle = '#d84a3a'; g.fillRect(x, 0, 8, 64); g.fillStyle = '#f4efe2'; g.fillRect(x + 8, 0, 8, 64); }
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, 64, 6);
  });
}

function chaiSignTex() {
  return canvasTex('chaisign', 128, 40, (g) => {
    g.fillStyle = '#20262e'; g.fillRect(0, 0, 128, 40);
    g.fillStyle = '#ffd98a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 22px Arial'; g.fillText('HOT CHAI', 64, 21);
  });
}

export function buildStreetDetail(world, buildings) {
  const g = world.group;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const place = (im, i, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { q.setFromEuler(e.set(0, ry, 0)); m4.compose(pv.set(x, y, z), q, sv.set(sx, sy, sz)); im.setMatrixAt(i, m4); };
  const mkInst = (geo, mat, n) => { const im = new THREE.InstancedMesh(geo, mat, Math.max(n, 1)); im.frustumCulled = false; g.add(im); return im; };
  const r = rng(4242);
  const counts = { shutters: 0, signs: 0, posters: 0, wires: 0, drains: 0, dogs: 0, stalls: 0, transformers: 0 };

  // ---- shutters, signboards and posters on street-facing walls ----
  const shutMats = [], signMats = [], postMats = [];
  for (let v = 0; v < 6; v++) shutMats.push(new THREE.MeshLambertMaterial({ map: shutterTex(v) }));
  for (let v = 0; v < SHOP_SIGNS.length; v++) signMats.push(new THREE.MeshLambertMaterial({ map: signTex(v) }));
  for (let v = 0; v < POSTERS.length; v++) postMats.push(new THREE.MeshLambertMaterial({ map: posterTex(v) }));
  const shutBatch = [], signBatch = [], postBatch = [];
  for (const b of buildings) {
    if (shutBatch.length >= 1500 || r() >= 0.5) continue;
    if (!b.fx && !b.fz) continue;
    const nx = b.fx, nz = b.fz, tx = -nz, tz = nx;
    const rad = (Math.abs(nx) * b.w + Math.abs(nz) * b.d) / 2;
    const span = (Math.abs(nx) > Math.abs(nz) ? b.d : b.w);
    if (span < 5) continue;
    const yaw = Math.atan2(nx, nz);
    const offs = span > 10 && r() < 0.5 ? [-span * 0.2, span * 0.2] : [(r() - 0.5) * span * 0.4];
    for (const off of offs) {
      const bx = b.x + nx * (rad + 0.1) + tx * off, bz = b.z + nz * (rad + 0.1) + tz * off;
      shutBatch.push({ x: bx, z: bz, yaw, v: Math.floor(r() * 6) });
      signBatch.push({ x: bx, z: bz, yaw, v: Math.floor(r() * SHOP_SIGNS.length) });
      if (span > 4.6) {
        const po = 1.8 + r() * (span / 2 - 2.3);
        postBatch.push({ x: bx + tx * po, z: bz + tz * po, yaw: yaw + (r() - 0.5) * 0.07, v: Math.floor(r() * POSTERS.length) });
      }
      if (shutBatch.length >= 1500) break;
    }
  }
  // Phase G3: shop strip on the station building's street-facing wall, so the
  // big landmark wall near spawn reads lived-in up close too.
  const stb = world.stationBuilding;
  if (stb) {
    const zf = stb.z + stb.d / 2 + 0.14;
    for (let i = 0; i < 4; i++) {
      const sx = stb.x - 12 + i * 8;
      shutBatch.push({ x: sx, z: zf, yaw: 0, v: i % 6 });
      signBatch.push({ x: sx, z: zf + 0.08, yaw: 0, v: (i + 2) % SHOP_SIGNS.length });
      if (i % 2 === 0) postBatch.push({ x: sx + 2.8, z: zf + 0.08, yaw: 0, v: i % POSTERS.length });
    }
  }

  const bucket = (batch, n) => { const out = []; for (let v = 0; v < n; v++) out.push(batch.filter(it => it.v === v)); return out; };
  const shutGeo = new THREE.PlaneGeometry(2.6, 2.7);
  const signGeo = new THREE.PlaneGeometry(3.1, 0.8);
  const postGeo = new THREE.PlaneGeometry(0.6, 0.85);
  bucket(shutBatch, 6).forEach((list, v) => { const im = mkInst(shutGeo, shutMats[v], list.length); list.forEach((it, i) => place(im, i, it.x, 1.35, it.z, it.yaw)); });
  bucket(signBatch, SHOP_SIGNS.length).forEach((list, v) => { const im = mkInst(signGeo, signMats[v], list.length); list.forEach((it, i) => place(im, i, it.x, 3.1, it.z, it.yaw)); });
  bucket(postBatch, POSTERS.length).forEach((list, v) => { const im = mkInst(postGeo, postMats[v], list.length); list.forEach((it, i) => place(im, i, it.x, 1.55, it.z, it.yaw)); });
  counts.shutters = shutBatch.length; counts.signs = signBatch.length; counts.posters = postBatch.length;

  // ---- sagging electric cables between street lights, plus transformers ----
  const lamps = world.lampPts || [];
  const pts = [];
  for (let i = 0; i < lamps.length && counts.wires < 900; i++) {
    for (const j of [i + 1, i + 2]) {
      if (j >= lamps.length) continue;
      const a = lamps[i], b2 = lamps[j];
      const d = Math.hypot(a.x - b2.x, a.z - b2.z);
      if (d > 26 || d < 4) continue;
      if (a.tx * b2.tx + a.tz * b2.tz < 0.2) continue;
      const px = -(b2.z - a.z), pz = (b2.x - a.x); const pl = Math.hypot(px, pz) || 1;
      const cx = px / pl, cz = pz / pl;
      const wires = 2 + (r() < 0.35 ? 1 : 0);
      for (let wI = 0; wI < wires; wI++) {
        const o = (wI - 1) * 0.16, sag = 0.5 + r() * 0.7, y0 = 5.05 - wI * 0.08;
        let prev = null;
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          const x = a.x + (b2.x - a.x) * t + cx * o, z = a.z + (b2.z - a.z) * t + cz * o;
          const y = y0 - Math.sin(Math.PI * t) * sag;
          if (prev) pts.push(prev[0], prev[1], prev[2], x, y, z);
          prev = [x, y, z];
        }
        counts.wires++;
      }
    }
  }
  if (pts.length) {
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x111318 })));
  }
  const transB = [];
  lamps.forEach((lp, i) => { if (i % 14 === 3 && transB.length < 40) transB.push(lp); });
  const tBody = mkInst(new THREE.BoxGeometry(0.75, 0.95, 0.55), new THREE.MeshLambertMaterial({ color: 0x707880 }), transB.length);
  const tRibs = mkInst(new THREE.BoxGeometry(0.8, 0.1, 0.6), new THREE.MeshLambertMaterial({ color: 0x5a626a }), transB.length);
  transB.forEach((lp, i) => { place(tBody, i, lp.x, 3.55, lp.z); place(tRibs, i, lp.x, 3.3, lp.z); });
  counts.transformers = transB.length;

  // ---- drain covers along the road edges ----
  const drains = [];
  if (world.roadsData && world.nodes) {
    outer:
    for (const w2 of world.roadsData) {
      if (w2[0] === 5) continue;
      const wd2 = (world.osm.widths[w2[0]] || 8);
      for (let i = 1; i < w2.length; i++) {
        const a = world.nodes[w2[i]], b2 = world.nodes[Math.min(i + 1, w2.length - 1)];
        let dx = b2.x - a.x, dz = b2.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const side = (i % 2) ? 1 : -1;
        const steps = Math.max(1, Math.floor(l / 26));
        for (let k = 0; k < steps; k++) {
          const t2 = (k + 0.5) / steps;
          drains.push({
            x: a.x + dx * l * t2 - dz * side * (wd2 / 2 - 0.7),
            z: a.z + dz * l * t2 + dx * side * (wd2 / 2 - 0.7),
            ry: Math.atan2(-dz, dx)
          });
          if (drains.length >= 260) break outer;
        }
      }
    }
  }
  const dIM = mkInst(new THREE.BoxGeometry(0.95, 0.05, 0.65), new THREE.MeshLambertMaterial({ color: 0x33363c }), drains.length);
  drains.forEach((d2, i) => place(dIM, i, d2.x, 0.07, d2.z, d2.ry));
  counts.drains = drains.length;

  // ---- stray dogs near the station district ----
  const stn2 = world.osm ? world.osm.station : { x: 0, z: 0 };
  const nodeArr = [];
  for (const key in world.nodes) { const n2 = world.nodes[key]; if (n2 && nodeArr.length < 4000) nodeArr.push(n2); }
  const nearRoad = (x, z) => { let m = 1e9; for (let i = 0; i < nodeArr.length; i += 2) { const dd = Math.hypot(nodeArr[i].x - x, nodeArr[i].z - z); if (dd < m) m = dd; } return m; };
  const dogs = [];
  let guard = 0;
  while (dogs.length < 14 && guard++ < 600) {
    const ang = r() * Math.PI * 2, dist2 = 20 + r() * 270;
    const x = stn2.x + Math.cos(ang) * dist2, z = stn2.z + Math.sin(ang) * dist2;
    if (world.colliders.some(c => x > c.minX - 1 && x < c.maxX + 1 && z > c.minZ - 1 && z < c.maxZ + 1)) continue;
    const nr = nearRoad(x, z);
    if (nr < 4.5) continue; // keep them off the carriageway
    dogs.push({ x, z, ry: r() * Math.PI * 2, c: [0x8a6a48, 0xb59a6a, 0x6e6258, 0x4a4038][dogs.length % 4] });
  }
  const dogMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const bIM = mkInst(new THREE.BoxGeometry(0.6, 0.28, 0.26), dogMat, dogs.length);
  const hIM = mkInst(new THREE.BoxGeometry(0.2, 0.2, 0.18), dogMat, dogs.length);
  const eIM = mkInst(new THREE.BoxGeometry(0.05, 0.1, 0.03), dogMat, dogs.length * 2);
  const tIM = mkInst(new THREE.BoxGeometry(0.26, 0.06, 0.06), dogMat, dogs.length);
  const lIM = mkInst(new THREE.BoxGeometry(0.07, 0.3, 0.07), dogMat, dogs.length * 4);
  const white = new THREE.Color(0xffffff);
  dogs.forEach((d3, i) => {
    const col = new THREE.Color(d3.c);
    bIM.setColorAt(i, col); hIM.setColorAt(i, col); tIM.setColorAt(i, col);
    eIM.setColorAt(i * 2, col); eIM.setColorAt(i * 2 + 1, col);
    const cy = Math.cos(d3.ry), sy = Math.sin(d3.ry);
    const at = (dx, dy, dz2) => ({ x: d3.x + dx * cy + dz2 * sy, y: dy, z: d3.z - dx * sy + dz2 * cy });
    let q2 = at(0, 0.44, 0); place(bIM, i, q2.x, q2.y, q2.z, d3.ry);
    q2 = at(0, 0.56, 0.32); place(hIM, i, q2.x, q2.y, q2.z, d3.ry);
    q2 = at(0.07, 0.68, 0.3); place(eIM, i * 2, q2.x, q2.y, q2.z, d3.ry);
    q2 = at(-0.07, 0.68, 0.3); place(eIM, i * 2 + 1, q2.x, q2.y, q2.z, d3.ry);
    q2 = at(0, 0.52, -0.36); place(tIM, i, q2.x, q2.y, q2.z, d3.ry, 1, 1, 1.2);
    for (let k = 0; k < 4; k++) { q2 = at((k % 2 ? 0.16 : -0.16), 0.15, (k < 2 ? 0.2 : -0.2)); place(lIM, i * 4 + k, q2.x, q2.y, q2.z, d3.ry); }
  });
  [bIM, hIM, eIM, tIM, lIM].forEach(im => { if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  counts.dogs = dogs.length;

  // ---- chai stalls (tapris) with striped awnings, kettle, stools ----
  const anchors = [stn2, world.LANDMARKS.market || stn2, world.LANDMARKS.store || stn2];
  const stalls = [];
  anchors.forEach((a3, ai) => {
    for (let k = 0; k < 2 && stalls.length < 5; k++) {
      const ang = r() * Math.PI * 2, dist2 = ai === 0 ? 14 + r() * 55 : 10 + r() * 40;
      const x = a3.x + Math.cos(ang) * dist2, z = a3.z + Math.sin(ang) * dist2;
      if (world.colliders.some(c => x > c.minX - 2.5 && x < c.maxX + 2.5 && z > c.minZ - 2.5 && z < c.maxZ + 2.5)) continue;
      if (nearRoad(x, z) < 10) continue;
      stalls.push({ x, z, ry: r() * Math.PI * 2 });
    }
  });
  const wood = new THREE.MeshLambertMaterial({ color: 0x7a5230 });
  const metal = new THREE.MeshLambertMaterial({ color: 0x4a4f58 });
  const awMat = new THREE.MeshLambertMaterial({ map: awningTex(), side: THREE.DoubleSide });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0xbfe6ef, transparent: true, opacity: 0.55 });
  const chaiMat = new THREE.MeshLambertMaterial({ map: chaiSignTex() });
  stalls.forEach((st3) => {
    const grp = new THREE.Group(); grp.position.set(st3.x, 0, st3.z); grp.rotation.y = st3.ry; g.add(grp);
    const add = (geo, mat, x, y, z, rx = 0) => { const mm = new THREE.Mesh(geo, mat); mm.position.set(x, y, z); mm.rotation.x = rx; grp.add(mm); return mm; };
    add(new THREE.BoxGeometry(2.1, 1.05, 1.0), wood, 0, 0.55, 0);
    add(new THREE.BoxGeometry(2.1, 1.5, 0.12), wood, 0, 0.85, -0.5);
    add(new THREE.BoxGeometry(2.5, 0.06, 1.6), awMat, 0, 2.35, 0.25, 0.18);
    [-1.05, 1.05].forEach(sx => add(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 5), metal, sx, 1.2, 0.55));
    add(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 10), metal, -0.6, 1.22, 0.1);
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 8), glassMat, 0.3, 1.18, 0.15);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 8), new THREE.MeshLambertMaterial({ color: 0xd84a3a }), 0.7, 0.18, 1.1);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 8), new THREE.MeshLambertMaterial({ color: 0x2e6f9e }), -0.5, 0.18, 1.1);
    add(new THREE.BoxGeometry(1.5, 0.45, 0.04), chaiMat, 0, 1.75, 0.6);
    world.addCollider({ minX: st3.x - 1.3, maxX: st3.x + 1.3, minZ: st3.z - 1.3, maxZ: st3.z + 1.3, h: 2.4 });
  });
  counts.stalls = stalls.length;

  // Phase G3: warm evening light at the chai stalls; glow quads everywhere,
  // real point lights only where the device can afford them.
  world.chaiNight = { lights: [], quads: [] };
  stalls.forEach((st3) => {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), new THREE.MeshBasicMaterial({ color: 0xffb264, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(st3.x, 0.12, st3.z);
    g.add(glow); world.chaiNight.quads.push(glow);
    if (!IS_TOUCH) { const pl = new THREE.PointLight(0xffb264, 0, 17, 2); pl.position.set(st3.x, 2.6, st3.z); g.add(pl); world.chaiNight.lights.push(pl); }
  });

  Object.assign(world.sceneryCounts, counts);
}
