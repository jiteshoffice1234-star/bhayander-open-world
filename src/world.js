// World: real Bhayander geography from OpenStreetMap (ODbL attribution in
// ASSET_CREDITS.md and baked into the data file), with a stylised grid fallback
// if the map data cannot be loaded. Buildings and landmarks are procedural.
import * as THREE from 'three';
import { buildStreetDetail } from './street.js?v=0.9.4';
import { buildCityLayers } from './mapdata.js?v=0.10.4';

// ---------- canvas-built facades and signboards (zero asset files) ----------
const facadeCache = new Map(), signCache = new Map(), texCache = new Map();
export { facadeTex, facadeNightTex };
export function registerFacadeMat(m) { facadeMats.push(m); }

// Seeded rng so generated canvases are identical on every reload.
function texRnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296; }

// One facade tile: 4 window columns x 4 floors with per-window variety,
// sills, AC boxes and grime, so streets read as lived-in, not toy blocks.
function paintFacade(c, base, seed) {
  const x = c.getContext('2d'), W = c.width, H = c.height, rnd = texRnd(seed);
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) { // wall grain
    x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(24,28,36,0.06)';
    x.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 1 + rnd() * 3);
  }
  const cols = 4, cw = W / cols, rows = 4, rh = H / rows;
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const wx = i * cw + cw * 0.2, ww = cw * 0.6, wy = r * rh + rh * 0.16, wh = rh * 0.5;
    x.fillStyle = 'rgba(24,30,40,0.9)'; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = rnd() < 0.26 ? 'rgba(255,232,168,0.85)' : 'rgba(125,155,180,0.35)';
    x.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
    x.strokeStyle = 'rgba(58,56,52,0.9)'; x.lineWidth = 2; x.strokeRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(214,208,196,0.85)'; x.fillRect(wx - 3, wy + wh, ww + 6, 3);
    if (rnd() < 0.4) { // AC box under the window
      x.fillStyle = 'rgba(228,226,218,0.95)'; x.fillRect(wx + ww * 0.22, wy + wh + 5, ww * 0.5, rh * 0.11);
    }
    if (rnd() < 0.55) { // rain grime running from under the sill
      x.fillStyle = 'rgba(34,30,26,' + (0.08 + rnd() * 0.12).toFixed(3) + ')';
      x.fillRect(wx + rnd() * ww * 0.6, wy + wh + 3, 3 + rnd() * 5, rh - wh - rh * 0.16 - 3);
    }
  }
  for (let i = 0; i < 6; i++) { // age blotches
    x.fillStyle = 'rgba(42,38,32,' + (0.05 + rnd() * 0.08).toFixed(3) + ')';
    x.beginPath(); x.arc(rnd() * W, rnd() * H, 5 + rnd() * 16, 0, 7); x.fill();
  }
}

function facadeTex(base, seed) {
  const key = base + '|' + seed;
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  paintFacade(c, base, seed);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t);
  return t;
}

// Night twin of a facade texture: same window grid, some windows warm and
// lit, the rest dark. Used as emissiveMap so windows glow after dark.
function facadeNightTex(seed) {
  const key = 'fn' + seed;
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
  const rnd = texRnd(seed + 13);
  const cols = 4, cw = 256 / cols, rows = 4, rh = 256 / rows;
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const wx = i * cw + cw * 0.2, ww = cw * 0.6, wy = r * rh + rh * 0.16, wh = rh * 0.5;
    if (rnd() < 0.42) {
      x.fillStyle = 'rgba(255,214,140,0.95)'; x.fillRect(wx, wy, ww, wh);
      x.fillStyle = 'rgba(255,244,214,0.55)'; x.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
    } else { x.fillStyle = 'rgba(8,10,18,0.9)'; x.fillRect(wx, wy, ww, wh); }
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t);
  return t;
}

const facadeMats = [];
export function setFacadeNight(on) { for (const m of facadeMats) m.emissiveIntensity = on ? 1.0 : 0.0; }

function facadeMat(w, h, base) {
  const key = Math.round(w) + '|' + Math.round(h) + '|' + base;
  let m = facadeCache.get(key);
  if (m) return m;
  const t = facadeTex(base, 7).clone(); t.needsUpdate = true;
  t.repeat.set(Math.max(1, Math.round(w / 11)), Math.max(1, Math.round(h / 13)));
  const nt = facadeNightTex(7).clone(); nt.needsUpdate = true; nt.repeat.copy(t.repeat);
  m = new THREE.MeshLambertMaterial({ map: t, emissiveMap: nt, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.0 });
  facadeMats.push(m);
  facadeCache.set(key, m);
  return m;
}

// Subtle grain multiplied over the roads and open ground.
function noiseTex(brownish, seed) {
  const key = 'n' + brownish + '|' + seed;
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const x = c.getContext('2d'), rnd = texRnd(seed);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    x.fillStyle = 'rgba(' + (brownish ? '150,120,90' : '20,20,22') + ',' + (0.05 + rnd() * 0.13).toFixed(3) + ')';
    x.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t);
  return t;
}

function groundMat() {
  const t = noiseTex(true, 9).clone(); t.needsUpdate = true;
  t.repeat.set(160, 160);
  return new THREE.MeshLambertMaterial({ color: 0x8a7f6a, map: t });
}
function signMat(text, bg, fg) {
  const key = text + bg + fg;
  let m = signCache.get(key);
  if (m) return m;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 256, 64);
  x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(3, 3, 250, 58);
  x.fillStyle = fg; x.font = 'bold 26px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  m = new THREE.MeshBasicMaterial({ map: t });
  signCache.set(key, m);
  return m;
}
import { CONFIG } from './config.js?v=0.9.4';

const LANE = 3.2;

export class World {
  constructor(scene, osm) {
    this.scene = scene;
    this.osm = osm || null;
    this.colliders = [];
    this.hash = new Map();
    this.LANDMARKS = {};
    this.pedPaths = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    if (this.osm) this.buildOsm(); else this.buildGrid();
  }

  // ---------- shared collision helpers ----------
  addCollider(aabb) {
    const i = this.colliders.push(aabb) - 1;
    for (let cx = Math.floor(aabb.minX / 38); cx <= Math.floor(aabb.maxX / 38); cx++)
      for (let cz = Math.floor(aabb.minZ / 38); cz <= Math.floor(aabb.maxZ / 38); cz++) {
        const k = cx + ',' + cz;
        if (!this.hash.has(k)) this.hash.set(k, []);
        this.hash.get(k).push(i);
      }
  }
  collidersNear(x, z, r = 8) {
    const out = [];
    for (let cx = Math.floor((x - r) / 38); cx <= Math.floor((x + r) / 38); cx++)
      for (let cz = Math.floor((z - r) / 38); cz <= Math.floor((z + r) / 38); cz++) {
        const list = this.hash.get(cx + ',' + cz);
        if (list) for (const i of list) { const c = this.colliders[i]; if (!out.includes(c)) out.push(c); }
      }
    return out;
  }
  clampXZ(x, z, m = 6) {
    const e = this.extents;
    return [THREE.MathUtils.clamp(x, e.minx + m, e.maxx - m), THREE.MathUtils.clamp(z, e.minz + m, e.maxz - m)];
  }
  inBounds(x, z, m = 0) {
    const e = this.extents;
    return x > e.minx + m && x < e.maxx - m && z > e.minz + m && z < e.maxz - m;
  }

  // ---------- OSM world ----------
  buildOsm() {
    const d = this.osm, N = d.nodes;
    this.roadsData = d.roads;
    this.nodes = [];
    for (let i = 0; i < N.length; i += 2) this.nodes.push({ x: N[i], z: N[i + 1] });
    this.extents = d.extents;
    const e = d.extents;
    this.center = { x: (e.minx + e.maxx) / 2, z: (e.minz + e.maxz) / 2 };
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(e.maxx - e.minx + 500, e.maxz - e.minz + 500),
      groundMat());
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(this.center.x, -0.05, this.center.z);
    this.group.add(ground);

    this.buildRoadMesh(d.roads);
    this.buildRail(d.rails);
    this.buildTrafficGraph(d.roads);
    if (d.city) {
      try { buildCityLayers(this, d.city); }
      catch (e) { console.warn('city layers failed, procedural skyline fallback', e); this.buildBuildings(d.roads); }
    } else this.buildBuildings(d.roads);
    this.buildStation();
    this.buildCityLandmarks();
    this.buildLifePOIs();
    this.buildPedPaths();
    this.buildMinimapData(d.roads);
    this.buildScenery();
    buildStreetDetail(this, this.buildingList || []);
  }

  // Roads as one merged BufferGeometry: a quad per segment, width by class.
  buildRoadMesh(roads) {
    const pos = [], col = [], uv = [];
    const cRoad = new THREE.Color(0x3c3c40), cFoot = new THREE.Color(0x9d968a);
    const widths = this.osm.widths;
    const quad = (x1, z1, x2, z2, w, color) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
      const nx = dz / len * w / 2, nz = -dx / len * w / 2;
      const y = 0.03;
      // two triangles: p1a p1b p2b, p1a p2b p2a
      pos.push(x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x2 - nx, y, z2 - nz);
      pos.push(x1 + nx, y, z1 + nz, x2 - nx, y, z2 - nz, x2 + nx, y, z2 + nz);
      for (const q of [[x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x2 - nx, z2 - nz], [x1 + nx, z1 + nz], [x2 - nx, z2 - nz], [x2 + nx, z2 + nz]])
        uv.push(q[0] / 7, q[1] / 7); // world-planar mapping, seamless across segments
      for (let k = 0; k < 6; k++) col.push(color.r, color.g, color.b);
    };
    for (const w of roads) {
      const t = w[0], wd = widths[t] || 8;
      for (let i = 1; i < w.length - 1; i++) {
        const a = this.nodes[w[i]], b = this.nodes[w[i + 1]];
        quad(a.x, a.z, b.x, b.z, wd, cRoad);
        if (t <= 2 && (i % 3 === 0)) quad(a.x, a.z, b.x, b.z, wd + 2.4, cFoot); // footpath ribbons on main roads
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const roadMesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map: noiseTex(false, 3) }));
    this.group.add(roadMesh);
    this.roadMesh = roadMesh;
  }

  buildRail(rails) {
    if (!rails.length) return;
    const pos = [];
    const quad = (x1, z1, x2, z2, w) => {
      const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
      const nx = dz / len * w / 2, nz = -dx / len * w / 2, y = 0.06;
      pos.push(x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x2 - nx, y, z2 - nz);
      pos.push(x1 + nx, y, z1 + nz, x2 - nx, y, z2 - nz, x2 + nx, y, z2 + nz);
    };
    let longest = null;
    for (const w of rails) {
      if (!longest || w.length > longest.length) longest = w;
      for (let i = 0; i < w.length - 1; i++) {
        const a = this.nodes[w[i]], b = this.nodes[w[i + 1]];
        quad(a.x, a.z, b.x, b.z, 8);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x6b6255 })));
    // local train shuttling along the longest track
    const pts = longest.map(i => this.nodes[i]);
    const rail = this.makeOffsetPath(pts, 0);
    this.trainPath = rail; this.trainLen = rail.len;
    const train = new THREE.Group();
    for (let c = 0; c < 4; c++) {
      const coach = new THREE.Mesh(new THREE.BoxGeometry(18, 3.4, 3), new THREE.MeshLambertMaterial({ color: c === 0 ? 0x9a2020 : 0xb0b8c4 }));
      coach.position.x = c * 19; train.add(coach);
    }
    train.position.y = 2.2; this.group.add(train); this.train = train;
  }

  // Traffic graph: split ways at shared nodes, offset each edge for LHT lanes.
  buildTrafficGraph(roads) {
    const usage = new Map();
    for (const w of roads) for (let i = 1; i < w.length; i++) usage.set(w[i], (usage.get(w[i]) || 0) + 1);
    this.edges = []; this.adj = new Map();
    const addAdj = (n, ei) => { if (!this.adj.has(n)) this.adj.set(n, []); this.adj.get(n).push(ei); };
    for (const w of roads) {
      if (w[0] === 5) continue; // service roads stay out of through-traffic
      let start = 1;
      for (let i = 1; i < w.length; i++) {
        const isEnd = i === w.length - 1, isNode = (usage.get(w[i]) || 0) >= 2;
        if (isEnd || (isNode && i > start)) {
          const pts = w.slice(start, i + 1).map(n => this.nodes[n]);
          if (pts.length >= 2) {
            const off = this.makeOffsetPath(pts, LANE);
            const ei = this.edges.length;
            this.edges.push({ pts: off.pts, len: off.len, a: w[start], b: w[i], width: this.osm.widths[w[0]] || 8 });
            addAdj(w[start], ei); addAdj(w[i], ei);
          }
          start = isEnd ? start : i;
        }
      }
    }
  }

  // Offset a polyline sideways by `off` metres (positive = right of travel).
  makeOffsetPath(pts, off) {
    const out = []; let len = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)];
      let dx = q.x - r.x, dz = q.z - r.z; const l = Math.hypot(dx, dz) || 1;
      const nx = dz / l, nz = -dx / l; // right of travel
      out.push({ x: p.x + nx * off, z: p.z + nz * off, s: 0 });
    }
    for (let i = 1; i < out.length; i++) {
      len += Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z);
      out[i].s = len;
    }
    return { pts: out, len: Math.max(0.001, len) };
  }

  posOnPath(path, s) {
    const pts = path.pts;
    s = THREE.MathUtils.clamp(s, 0, path.len);
    let lo = 0, hi = pts.length - 1;
    while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (pts[mid].s <= s) lo = mid; else hi = mid; }
    const a = pts[lo], b = pts[hi];
    const seg = (b.s - a.s) || 0.001, f = (s - a.s) / seg;
    return new THREE.Vector3(a.x + (b.x - a.x) * f, 0, a.z + (b.z - a.z) * f);
  }

  buildBuildings(roads) {
    const palette = [0xd9c9a8, 0xcfe0d8, 0xe8d8b0, 0xd8c8c0, 0xbcd0dc, 0xe0d0c8, 0xc8d8b8, 0xdfc2b0];
    const items = [];
    const stn = this.osm.station;
    let seed = 42;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (const w of roads) {
      if (w[0] === 5) continue;
      const wd = this.osm.widths[w[0]] || 8;
      let side = rnd() < 0.5 ? 1 : -1, nextAt = rnd() * 20;
      let s = 0;
      const pts = [];
      for (let i = 1; i < w.length; i++) pts.push(this.nodes[w[i]]);
      const path = this.makeOffsetPath(pts, 0);
      while (s < path.len) {
        const p = this.posOnPath(path, s);
        if (Math.hypot(p.x - stn.x, p.z - stn.z) > 45) {
          const q = this.posOnPath(path, Math.min(path.len, s + 12));
          let dx = q.x - p.x, dz = q.z - p.z; const l = Math.hypot(dx, dz) || 1;
          const bx = p.x + (dz / l) * side * (wd / 2 + 6 + rnd() * 4);
          const bz = p.z + (-dx / l) * side * (wd / 2 + 6 + rnd() * 4);
          const bw = 7 + rnd() * 8, bd = 7 + rnd() * 8;
          const h = w[0] <= 1 ? 14 + rnd() * 22 : 6 + rnd() * 12;
          if (!items.some(it => Math.abs(it.x - bx) < 9 && Math.abs(it.z - bz) < 9)) {
            let fx = p.x - bx, fz = p.z - bz; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
            items.push({ x: bx, z: bz, w: bw, d: bd, h, fx, fz, color: palette[(items.length * 7 + w[0]) % palette.length] });
          }
          side *= -1;
        }
        s += 24 + rnd() * 14;
        if (items.length >= 6000) break;
      }
      if (items.length >= 6000) break;
    }
    this.buildingList = items;
    this.buildInstanced(items);
  }

  buildInstanced(items, withBoxes = true) {
    const VARIANTS = ['#d9c9a8', '#cfe0d8', '#e8d8b0', '#d8c8c0', '#bcd0dc', '#dfc2b0'];
    const box = new THREE.BoxGeometry(1, 1, 1);
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x8f8a80 });
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    // Bucket by facade variant and texture repeat so window scale stays true
    // per building; each bucket is one instanced draw call.
    const rx = w => Math.max(1, Math.round(w / 11)), ry = h => Math.max(1, Math.round(h / 13));
    const buckets = new Map();
    items.forEach((b, i) => { if (!withBoxes) return;
      const v = (i * 7 + Math.round(b.w) + Math.round(b.h)) % VARIANTS.length;
      const k = v + ':' + rx(b.w) + ':' + ry(b.h);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(b);
      this.addCollider({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, h: b.h });
    });
    if (withBoxes) for (const [k, list] of buckets) {
      const parts = k.split(':'), v = +parts[0], mx = +parts[1], my = +parts[2];
      const t = facadeTex(VARIANTS[v], v * 131 + 17).clone(); t.needsUpdate = true;
      t.repeat.set(mx, my);
      const side = new THREE.MeshLambertMaterial({ map: t });
      const inst = new THREE.InstancedMesh(box, [side, side, roofMat, roofMat, side, side], list.length);
      list.forEach((b, i) => {
        m4.compose(new THREE.Vector3(b.x, b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
        inst.setMatrixAt(i, m4);
        const j = 0.9 + (((i * 2654435761 + v * 97) >>> 0) % 256) / 256 * 0.16; // gentle per-building brightness jitter
        inst.setColorAt(i, col.setRGB(j, j, j));
      });
      this.group.add(inst);
    }
    // rooftop water tanks: the Indian skyline detail
    const tanks = [];
    items.forEach((b, i) => { if (b.h >= 12) tanks.push({ x: b.x + ((i % 3) - 1) * 2.4, z: b.z, h: b.h, blue: i % 4 === 0 }); });
    if (tanks.length) {
      const t = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.95, 0.95, 1.6, 10), new THREE.MeshLambertMaterial({ color: 0xffffff }), tanks.length);
      tanks.forEach((b, i) => {
        m4.compose(new THREE.Vector3(b.x, b.h + 0.8, b.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
        t.setMatrixAt(i, m4); t.setColorAt(i, col.setHex(b.blue ? 0x2a5a8a : 0x181a1f));
      });
      this.group.add(t);
    }
    // rooftop clutter: AC units and dishes finish the lived-in skyline
    const acs = [], dishes = [];
    items.forEach((b, i) => {
      if (b.h < 8) return;
      for (let k = 0; k < 1 + (i % 3); k++)
        acs.push({ x: b.x + (((i * 7 + k * 11) % 5) - 2) * b.w / 4.5, z: b.z + (((i * 3 + k * 7) % 5) - 2) * b.d / 4.5, h: b.h, rust: (i + k) % 7 === 0 });
      if (b.h >= 10 && i % 3 === 0) dishes.push({ x: b.x + b.w / 4, z: b.z - b.d / 4, h: b.h });
    });
    if (acs.length) {
      const a = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.5, 0.6), new THREE.MeshLambertMaterial(), acs.length);
      acs.forEach((p, i) => {
        m4.compose(new THREE.Vector3(p.x, p.h + 0.25, p.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
        a.setMatrixAt(i, m4); a.setColorAt(i, col.setHex(p.rust ? 0x9a6a4a : 0xdadad2));
      });
      this.group.add(a);
    }
    if (dishes.length) {
      const d = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.1, 0.28, 8), new THREE.MeshLambertMaterial({ color: 0xcfd2d6 }), dishes.length);
      dishes.forEach((p, i) => {
        m4.compose(new THREE.Vector3(p.x, p.h + 0.45, p.z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
        d.setMatrixAt(i, m4);
      });
      this.group.add(d);
    }
  }

  buildStation() {
    const s = this.osm.station;
    const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); this.group.add(m); return m; };
    const addCol = (x, z, w, d, h) => this.addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
    // platform on the west side, station building beside it, chai stall nearby
    put(new THREE.BoxGeometry(46, 1.1, 8), new THREE.MeshLambertMaterial({ color: 0xb8b0a0 }), s.x - 8, 0.55, s.z);
    put(new THREE.BoxGeometry(30, 7, 13), new THREE.MeshLambertMaterial({ color: 0xe8d9a8 }), s.x - 26, 3.5, s.z);
    addCol(s.x - 26, s.z, 30, 13, 7);    this.stationBuilding = { x: s.x - 26, z: s.z, w: 30, d: 13, h: 7 };
    put(new THREE.BoxGeometry(13, 2, 0.4), new THREE.MeshBasicMaterial({ color: 0x2f66c4 }), s.x - 26, 6, s.z + 6.9);
    put(new THREE.BoxGeometry(3, 2.6, 3), new THREE.MeshLambertMaterial({ color: 0x9a6b3f }), s.x - 12, 1.3, s.z + 6);
    this.LANDMARKS.station = { x: s.x - 12, z: s.z + 6 };
    this.LANDMARKS.chai = { x: s.x - 12, z: s.z + 9 };
    this.station = { x: s.x - 10, z: s.z + 14 };
  }

  buildCityLandmarks() {
    // spread market / police / hospital / petrol / park over nearby intersections
    const near = [];
    for (const [n, eis] of this.adj) {
      if (eis.length < 3) continue; // proper junctions only
      const nd = this.nodes[n];
      const d = Math.hypot(nd.x - this.osm.station.x, nd.z - this.osm.station.z);
      if (d > 120 && d < 1400) near.push({ n, nd, d, ang: Math.atan2(nd.z - this.osm.station.z, nd.x - this.osm.station.x) });
    }
    const want = { market: 0, police: Math.PI / 2, hospital: Math.PI, petrol: -Math.PI / 2 };
    const picked = {};
    for (const [kind, ang] of Object.entries(want)) {
      let best = null;
      for (const c of near) {
        let da = Math.abs(((c.ang - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const score = da * 2 + c.d / 1400;
        if (!best || score < best.score) best = { c, score };
      }
      if (best) picked[kind] = best.c.nd;
    }
    const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); this.group.add(m); return m; };
    const addCol = (x, z, w, d, h) => this.addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
    for (const [kind, nd] of Object.entries(picked)) {
      if (!nd) continue;
      if (kind === 'market') {
        put(new THREE.BoxGeometry(34, 5, 22), facadeMat(34, 5, '#c8a24a'), nd.x, 2.5, nd.z);
        addCol(nd.x, nd.z, 34, 22, 5);
      } else if (kind === 'police') {
        put(new THREE.BoxGeometry(26, 10, 16), facadeMat(26, 10, '#dfe6ee'), nd.x, 5, nd.z);
        addCol(nd.x, nd.z, 26, 16, 10);
      } else if (kind === 'hospital') {
        put(new THREE.BoxGeometry(30, 16, 18), facadeMat(30, 16, '#f2f2ee'), nd.x, 8, nd.z);
        addCol(nd.x, nd.z, 30, 18, 16);
      } else if (kind === 'petrol') {
        put(new THREE.BoxGeometry(20, 0.8, 12), new THREE.MeshLambertMaterial({ color: 0xf0f0f0 }), nd.x, 5.5, nd.z);
        put(new THREE.CylinderGeometry(0.25, 0.25, 11), new THREE.MeshLambertMaterial({ color: 0x888888 }), nd.x - 9, 5.5, nd.z);
        put(new THREE.CylinderGeometry(0.25, 0.25, 11), new THREE.MeshLambertMaterial({ color: 0x888888 }), nd.x + 9, 5.5, nd.z);
      }
      this.LANDMARKS[kind] = { x: nd.x, z: nd.z };
    }
  }


  buildLifePOIs() {
    // life-system POIs: general store, vehicle showroom, garage, flat
    const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); this.group.add(m); return m; };
    const addCol = (x, z, w, d, h) => this.addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
    const st = this.osm ? this.osm.station : { x: 0, z: 62 };
    const mk = this.LANDMARKS.market || { x: st.x + 200, z: st.z - 120 };
    // general store beside the market
    const store = { x: mk.x + 22, z: mk.z + 18 };
    put(new THREE.BoxGeometry(8, 4, 6), facadeMat(8, 4, '#7a4f9e'), store.x, 2, store.z);
    put(new THREE.BoxGeometry(8, 1.2, 0.3), signMat('KIRANA & MORE', '#f5c518', '#3a2a06'), store.x, 3.4, store.z + 3.05);
    addCol(store.x, store.z, 8, 6, 4);
    this.LANDMARKS.store = store;
    // vehicle showroom with a display pad out front
    const show = { x: mk.x + 38, z: mk.z + 18 };
    put(new THREE.BoxGeometry(13, 5.5, 10), facadeMat(13, 5.5, '#3a7bd5'), show.x, 2.75, show.z);
    put(new THREE.BoxGeometry(10, 1.4, 0.3), signMat('BHAVAN MOTORS', '#1d4f9e', '#eaf2ff'), show.x, 4.8, show.z - 5.05);
    addCol(show.x, show.z, 13, 10, 5.5);
    put(new THREE.BoxGeometry(14, 0.2, 8), new THREE.MeshLambertMaterial({ color: 0x2a2f3a }), show.x, 0.1, show.z + 7);
    [0x33aa77, 0xdd4444, 0x2e2e34].forEach((c, i) =>
      put(new THREE.BoxGeometry(1.6, 1.1, 3), new THREE.MeshLambertMaterial({ color: c }), show.x - 4.5 + i * 4.5, 0.65, show.z + 7));
    this.LANDMARKS.showroom = show;
    // garage near the station with a spawn bay in front
    const gar = { x: st.x + 28, z: st.z + 20 };
    put(new THREE.BoxGeometry(10, 4.5, 8), facadeMat(10, 4.5, '#8a8f98'), gar.x, 2.25, gar.z);
    put(new THREE.BoxGeometry(10, 1, 0.3), signMat('AUTO GARAGE', '#66dd66', '#0b2b0b'), gar.x, 3.2, gar.z + 4.05);
    addCol(gar.x, gar.z, 10, 8, 4.5);
    put(new THREE.BoxGeometry(6, 0.15, 4), new THREE.MeshLambertMaterial({ color: 0x22262e }), gar.x, 0.08, gar.z + 7);
    this.LANDMARKS.garage = gar;
    // flat for sale near the station
    const flat = { x: st.x + 42, z: st.z + 28 };
    put(new THREE.BoxGeometry(9, 12, 9), facadeMat(9, 12, '#d9a441'), flat.x, 6, flat.z);
    addCol(flat.x, flat.z, 9, 9, 12);
    put(new THREE.BoxGeometry(7, 1.2, 0.3), signMat('FLATS FOR SALE', '#d9a441', '#402a08'), flat.x, 9.5, flat.z - 4.65);
    this.LANDMARKS.flat = flat;
    // G9: neighbourhood restaurant, a short walk from the showroom
    const rest = { x: mk.x + 62, z: mk.z + 18 };
    put(new THREE.BoxGeometry(10, 4.5, 7), facadeMat(10, 4.5, '#d96b3a'), rest.x, 2.25, rest.z);
    put(new THREE.BoxGeometry(9, 1.1, 0.3), signMat('GOMTI EATS', '#ffd9a0', '#4a1e08'), rest.x, 3.6, rest.z + 3.55);
    addCol(rest.x, rest.z, 10, 7, 4.5);
    this.LANDMARKS.restaurant = rest;
  }

  buildPedPaths() {
    // footpath walks: mostly around the station so streets feel alive at spawn,
    // a few spread wider for exploring, plus short walks right around the
    // player spawn and market so combat and street life start within reach
    const all = this.edges.filter(e => e.width >= 9);
    const st = this.osm ? this.osm.station : { x: 0, z: 0 };
    // main.js relocates CONFIG.spawn to the station AFTER the world builds,
    // so anchor spawn-district walks to the real station instead
    const sp = this.osm ? this.osm.station : CONFIG.spawn;
    const mid = e => e.pts[Math.floor(e.pts.length / 2)];
    const nearSt = all.filter(e => Math.hypot(mid(e).x - st.x, mid(e).z - st.z) < 700);
    // the spawn district has only narrow roads, so spawn walks use every road there
    const nearSp = this.edges.filter(e => Math.hypot(mid(e).x - sp.x, mid(e).z - sp.z) < 300);
    const cands = nearSp.concat(nearSp, nearSt.length >= 25 ? nearSt : all, all);
    const used = new Set();
    for (let i = 0; i < 90 && cands.length; i++) {
      const e = cands[Math.floor(Math.random() * cands.length)];
      const key = e.pts[0].x + ',' + e.pts[0].z;
      if (used.has(key)) continue;
      used.add(key);
      let a = e.pts[0], b = e.pts[e.pts.length - 1];
      if (nearSp.includes(e)) {
        // clip spawn-area walks to ~70 m so peds linger where the player starts
        const m = mid(e);
        const clip = e.pts.filter(p => Math.hypot(p.x - m.x, p.z - m.z) < 35);
        if (clip.length >= 2) { a = clip[0]; b = clip[clip.length - 1]; }
      }
      this.pedPaths.push({ x1: a.x, z1: a.z, x2: b.x, z2: b.z });
    }
    // a busy stretch right by the player spawn: window the nearest road so
    // peds cross the opening area instead of hiding far along the network
    if (this.edges.length) {
      let bestE = null, bestD = 1e9, bestI = 0;
      for (const e of this.edges) {
        for (let i = 0; i < e.pts.length; i++) {
          const d = Math.hypot(e.pts[i].x - sp.x, e.pts[i].z - sp.z);
          if (d < bestD) { bestD = d; bestE = e; bestI = i; }
        }
      }
      const c = bestE.pts[bestI];
      // road sample points can be tens of metres apart, so build the walk from
      // the lane direction at the nearest point rather than nearby samples
      const pPrev = bestE.pts[Math.max(0, bestI - 1)], pNext = bestE.pts[Math.min(bestE.pts.length - 1, bestI + 1)];
      let dx = pNext.x - pPrev.x, dz = pNext.z - pPrev.z;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl; dz /= dl;
      const L = 24;
      const a = { x: c.x - dx * L, z: c.z - dz * L }, b = { x: c.x + dx * L, z: c.z + dz * L };
      this.pedPaths.unshift({ x1: b.x, z1: b.z, x2: a.x, z2: a.z });
      this.pedPaths.unshift({ x1: a.x, z1: a.z, x2: b.x, z2: b.z });
    }
  }

  buildMinimapData(roads) {
    const out = [];
    for (const w of roads) {
      for (let i = 1; i < w.length - 1; i += 2) {
        const a = this.nodes[w[i]], b = this.nodes[w[i + 1]];
        out.push(a.x, a.z, b.x, b.z);
      }
    }
    this.mapRoads = out;
  }


  buildScenery() {
    // street lights, trees, palms and zebra crossings: instanced scenery
    const stn = this.osm.station, widths = this.osm.widths;
    const lamps = [], trees = [], palms = [];
    let seed = 7777;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (const w of this.roadsData) {
      if (w[0] === 5) continue;
      const wd = widths[w[0]] || 8;
      let side = 1;
      for (let i = 1; i < w.length; i++) {
        const a = this.nodes[w[i]], b = this.nodes[Math.min(i + 1, w.length - 1)];
        let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1;
        dx /= l; dz /= l;
        const ox = -dz * side, oz = dx * side, off = wd / 2 + 2.2;
        if (w[0] <= 2 && lamps.length < 420) lamps.push({ x: a.x + ox * off, z: a.z + oz * off, tx: -ox, tz: -oz });
        if (i % 2 === 0 && trees.length < 700 && rnd() < 0.5 && Math.hypot(a.x - stn.x, a.z - stn.z) > 30) {
          const spot = { x: a.x + ox * (off + 1.4), z: a.z + oz * (off + 1.4) };
          if (!this.colliders.some(c => spot.x > c.minX - 1 && spot.x < c.maxX + 1 && spot.z > c.minZ - 1 && spot.z < c.maxZ + 1)) {
            ((w[0] <= 1 && rnd() < 0.28) ? palms : trees).push(spot);
          }
        }
        side *= -1;
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
    const place = (im, i, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => {
      q.setFromEuler(e.set(0, ry, 0)); m4.compose(pos.set(x, y, z), q, sc.set(sx, sy, sz)); im.setMatrixAt(i, m4);
    };
    const mkInst = (geo, mat, n) => { const im = new THREE.InstancedMesh(geo, mat, Math.max(n, 1)); im.frustumCulled = false; this.group.add(im); return im; };

    // street lights: pole, arm, head and a glow cone that appears at night
    this.lampHeadMat = new THREE.MeshBasicMaterial({ color: 0x6b6b60 });
    const poles = mkInst(new THREE.CylinderGeometry(0.08, 0.13, 5.4, 6), new THREE.MeshLambertMaterial({ color: 0x5a6068 }), lamps.length);
    const arms = mkInst(new THREE.BoxGeometry(0.1, 0.1, 1.7), poles.material, lamps.length);
    const heads = mkInst(new THREE.BoxGeometry(0.5, 0.16, 0.8), this.lampHeadMat, lamps.length);
    this.lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const cones = mkInst(new THREE.ConeGeometry(2.1, 6.0, 12, 1, true), this.lampGlowMat, lamps.length);
    this.lampGlowMesh = cones; cones.visible = false;

    // Phase G3: warm light pools on the road under each lamp at night
    const poolGeo = new THREE.CircleGeometry(3.4, 16); poolGeo.rotateX(-Math.PI / 2);
    this.lampPoolMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending });
    this.lampPoolMesh = mkInst(poolGeo, this.lampPoolMat, lamps.length);
    this.lampPoolMesh.visible = false;
    lamps.forEach((p, i) => place(this.lampPoolMesh, i, p.x + p.tx * 1.45, 0.06, p.z + p.tz * 1.45));
    lamps.forEach((p, i) => {
      place(poles, i, p.x, 2.7, p.z);
      place(arms, i, p.x + p.tx * 0.8, 5.25, p.z + p.tz * 0.8, Math.atan2(p.tx, p.tz));
      place(heads, i, p.x + p.tx * 1.45, 5.2, p.z + p.tz * 1.45, Math.atan2(p.tx, p.tz));
      place(cones, i, p.x + p.tx * 1.45, 2.2, p.z + p.tz * 1.45);
    });

    // trees: two canopy blobs with varied greens; palms on the main roads
    const greens = [0x2f7a3d, 0x3c8f4a, 0x27682f, 0x4a9a55];
    const trunks = mkInst(new THREE.CylinderGeometry(0.16, 0.26, 2.8, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2e }), trees.length);
    const cans = mkInst(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), trees.length * 2);
    trees.forEach((p, i) => {
      place(trunks, i, p.x, 1.4, p.z);
      const c = new THREE.Color(greens[i % 4]);
      place(cans, i * 2, p.x, 3.3, p.z, rnd() * 3, 1.55, 1.2, 1.55); cans.setColorAt(i * 2, c);
      place(cans, i * 2 + 1, p.x + 0.9, 4.1, p.z + 0.4, rnd() * 3, 0.9, 0.75, 0.9); cans.setColorAt(i * 2 + 1, c.clone().multiplyScalar(0.85));
    });
    const frondGeo = new THREE.PlaneGeometry(0.5, 2.6); frondGeo.translate(0, 1.3, 0);
    const pTrunks = mkInst(new THREE.CylinderGeometry(0.1, 0.19, 4.6, 6), new THREE.MeshLambertMaterial({ color: 0x8a6a44 }), palms.length);
    const fronds = mkInst(frondGeo, new THREE.MeshLambertMaterial({ color: 0x3f8f4e, side: THREE.DoubleSide }), palms.length * 7);
    const qx = new THREE.Quaternion(), qy = new THREE.Quaternion(), axis = new THREE.Vector3();
    palms.forEach((p, i) => {
      place(pTrunks, i, p.x, 2.3, p.z);
      for (let fr = 0; fr < 7; fr++) {
        const ang = (fr / 7) * Math.PI * 2 + (i % 3) * 0.35;
        qy.setFromAxisAngle(axis.set(0, 1, 0), ang);
        qx.setFromAxisAngle(axis.set(1, 0, 0), 1.15 + (fr % 2) * 0.2);
        q.copy(qy).multiply(qx);
        m4.compose(pos.set(p.x, 4.4, p.z), q, sc.set(1, 1, 1));
        fronds.setMatrixAt(i * 7 + fr, m4);
      }
    });

    // zebra crossings at junctions around the station
    const stripes = [];
    for (const [n, eis] of this.adj) {
      if (eis.length < 3) continue;
      const nd = this.nodes[n];
      if (Math.hypot(nd.x - stn.x, nd.z - stn.z) > 300) continue;
      const done = new Set();
      for (const ei of eis) {
        if (done.has(ei)) continue; done.add(ei);
        const ed = this.edges[ei]; if (!ed) continue;
        const ref = ed.a === n ? this.nodes[ed.b] : this.nodes[ed.a];
        if (!ref) continue;
        let dx = ref.x - nd.x, dz = ref.z - nd.z; const l = Math.hypot(dx, dz) || 1;
        dx /= l; dz /= l;
        const px = -dz, pz = dx, wd = ed.width || 8;
        const cx = nd.x + dx * (wd / 2 + 1.6), cz = nd.z + dz * (wd / 2 + 1.6);
        for (let sI = -2; sI <= 2; sI++) stripes.push({ x: cx + px * sI * 1.15, z: cz + pz * sI * 1.15, ry: Math.atan2(px, pz), len: wd * 0.68 });
      }
    }
    const strip = mkInst(new THREE.BoxGeometry(1, 0.05, 1), new THREE.MeshBasicMaterial({ color: 0xd9d8d2 }), stripes.length);
    stripes.forEach((sp, i) => place(strip, i, sp.x, 0.05, sp.z, sp.ry, 0.85, 1, sp.len));

    // dashed centre lines on the main roads
    const dashes = [];
    for (const w of this.roadsData) {
      if (w[0] > 1) continue;
      for (let i = 1; i < w.length - 1; i += 2) {
        const a = this.nodes[w[i]], b = this.nodes[w[i + 1]];
        if (!a || !b) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        dashes.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, ry: Math.atan2(dx, dz) });
        if (dashes.length > 2200) break;
      }
      if (dashes.length > 2200) break;
    }
    const dash = mkInst(new THREE.BoxGeometry(1, 0.04, 1), new THREE.MeshBasicMaterial({ color: 0xd8d8d2 }), dashes.length);
    dashes.forEach((d, i) => place(dash, i, d.x, 0.05, d.z, d.ry, 0.32, 1, 2.6));
    this.lampPts = lamps;
    this.sceneryCounts = { lamps: lamps.length, trees: trees.length, palms: palms.length, stripes: stripes.length, dashes: dashes.length };
  }

  setNight(n) {
    if (this._night === n) return;
    this._night = n;
    setFacadeNight(n); // emissive lit windows after dark
    if (this.chaiNight) {
      for (const l of this.chaiNight.lights) l.intensity = n ? 1.5 : 0;
      for (const q2 of this.chaiNight.quads) q2.material.opacity = n ? 0.4 : 0;
    }
    if (this.lampHeadMat) this.lampHeadMat.color.setHex(n ? 0xffe2a0 : 0x6b6b60);
    if (this.lampGlowMesh) this.lampGlowMesh.visible = n;
    if (this.lampPoolMesh) this.lampPoolMesh.visible = n;
  }

  update(dt) {
    if (this.trainPath) {
      this.trainT = (this.trainT || 0) + dt * 9;
      const L = this.trainLen;
      const f = this.trainT % (L * 2);
      const s = f < L ? f : L * 2 - f;
      const p = this.posOnPath(this.trainPath, s);
      const q = this.posOnPath(this.trainPath, Math.min(L, s + 1));
      this.train.position.set(p.x, 2.2, p.z);
      this.train.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    }
  }

  // ---------- stylised grid fallback (previous v0.1 world) ----------
  buildGrid() {
    // Kept as an offline fallback; original grid generator lives in git history.
    const G = CONFIG.grid, PITCH = CONFIG.block + CONFIG.road, W = G * PITCH, R = CONFIG.road, B = CONFIG.block;
    this.extents = { minx: -W / 2, maxx: W / 2, minz: -W / 2, maxz: W / 2 };
    this.center = { x: 0, z: 0 };
    const rc = i => i * PITCH + B + R / 2 - W / 2;
    const mat = new THREE.MeshLambertMaterial({ color: 0x3c3c40 });
    for (let i = 0; i <= G; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(R, 0.1, W), mat); m.position.set(rc(i), 0, 0); this.group.add(m);
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, R), mat); m2.position.set(0, 0, rc(i)); this.group.add(m2);
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W + 400, W + 400), groundMat());
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; this.group.add(ground);
    this.station = { x: 0, z: 62 };
    this.LANDMARKS = { station: { x: 0, z: 50 }, chai: { x: 16, z: 50 } };
    this.trainPath = null;
    const railZ = G / 2 * PITCH - W / 2 + B / 2;
    const rr = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, 12), new THREE.MeshLambertMaterial({ color: 0x6b6255 }));
    rr.position.set(0, 0.2, railZ); this.group.add(rr);
    this.LANDMARKS.police = { x: -W / 4, z: -W / 4 }; this.LANDMARKS.market = { x: W / 4, z: -W / 4 };
    this.LANDMARKS.hospital = { x: W / 4, z: W / 4 }; this.LANDMARKS.petrol = { x: -W / 4, z: W / 4 }; this.LANDMARKS.store = { x: W / 4, z: -W / 4 + 18 }; this.LANDMARKS.showroom = { x: W / 4, z: -W / 4 + 30 }; this.LANDMARKS.garage = { x: 0, z: 84 }; this.LANDMARKS.flat = { x: -W / 4, z: W / 4 + 18 };
    this.pedPaths.push({ x1: -W / 2, z1: railZ + 20, x2: W / 2, z2: railZ + 20 });
  }
}
