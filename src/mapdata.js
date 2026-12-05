// Real Bhayander city layers from the City Pulse map project (city.json v3.3,
// OpenStreetMap ODbL + Overture Maps; credits in ASSET_CREDITS.md). The data
// was re-projected into game coordinates with the same transform that matches
// the road network to within centimetres, so buildings, water and POIs sit on
// the same ground the roads and traffic use. Falls back silently to the
// procedural skyline when the file is unavailable.
import * as THREE from 'three';
import { facadeTex, facadeNightTex, registerFacadeMat } from './world.js?v=0.10.4';

const Q = 10;                 // coords are stored x10 (decimetres)
const CH = 256;               // chunk size in metres, one merged mesh per chunk

// Bhayander palette: warm plaster tones, tall buildings drift to concrete grey
const PALETTE = [0xd9c9a8, 0xcfe0d8, 0xe8d8b0, 0xd8c8c0, 0xbcd0dc, 0xe0d0c8, 0xc8d8b8, 0xdfc2b0];

export async function fetchCityLayers(url) {
  const res = await fetch(url);
  if (!res.ok) return null;
  return await res.json();
}

export function buildCityLayers(world, city) {
  const blds = city.b || [];
  const chunks = new Map();
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const items = [];   // bbox summaries, same shape as the procedural list

  for (let bi = 0; bi < blds.length; bi++) {
    const [h, ty, flat] = blds[bi];
    const n = flat.length / 2;
    if (n < 3 || h <= 0) continue;
    const pts = [];
    for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(flat[2 * i] / Q, flat[2 * i + 1] / Q));
    // enforce clockwise-in-(x,z) winding so wall quads face outward
    let area2 = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      area2 += a.x * b.y - b.x * a.y;
    }
    if (area2 > 0) pts.reverse();
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p.x; cy += p.y; }
    cx /= n; cy /= n;
    // ?lite=1 (dev/test): keep only buildings near the origin so the city
    // builds with a small memory footprint for automated browser tests
    if (new URLSearchParams(location.search).get('lite') === '1' && (cx * cx + cy * cy) > 490000) continue;
    let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of pts) { if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x; if (p.y < minz) minz = p.y; if (p.y > maxz) maxz = p.y; }

    const key = Math.floor(cx / CH) + ',' + Math.floor(cy / CH);
    let c = chunks.get(key);
    if (!c) { c = { pos: [], nor: [], col: [], uv: [], idx: [], wallCount: 0 }; chunks.set(key, c); }

    // per-building colour: palette by hash, tall buildings drift to concrete
    const pal = new THREE.Color(PALETTE[(bi * 7 + (ty | 0)) % PALETTE.length]);
    const tall = Math.min(1, Math.max(0, (h - 15) / 40));
    pal.lerp(new THREE.Color(0xaab3bd), tall * 0.6);
    const shade = 0.88 + rnd() * 0.18;
    const r = pal.r * shade, g = pal.g * shade, b2 = pal.b * shade;

    let faces = null;
    try { faces = THREE.ShapeUtils.triangulateShape(pts, []); } catch (e) { continue; }
    if (!faces || !faces.length) continue;

    // walls: one quad per contour edge; winding gives the outward face, the
    // normal attribute must match it, and window UVs stay true to world scale
    for (let i = 0; i < n; i++) {
      const p = pts[i], q2 = pts[(i + 1) % n];
      const dx = q2.x - p.x, dz = q2.y - p.y;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const v0 = c.pos.length / 3;
      c.pos.push(p.x, 0, p.y, q2.x, 0, q2.y, q2.x, h, q2.y, p.x, h, p.y);
      for (let k = 0; k < 4; k++) c.nor.push(-dz / len, 0, dx / len);
      for (let k = 0; k < 4; k++) c.col.push(r, g, b2);
      c.uv.push(0, 0, len / 11, 0, len / 11, h / 13, 0, h / 13);
      c.idx.push(v0, v0 + 1, v0 + 3, v0 + 1, v0 + 2, v0 + 3);
      c.wallCount += 6;
    }
    // roof: triangulated cap; wind so it faces up (front faces are clockwise
    // in the xz plane when seen from above)
    for (const f of faces) {
      const v0 = c.pos.length / 3;
      const a = pts[f[0]], b = pts[f[1]], d = pts[f[2]];
      c.pos.push(a.x, h, a.y, b.x, h, b.y, d.x, h, d.y);
      for (let k = 0; k < 3; k++) c.nor.push(0, 1, 0);
      const rr = r * 0.8, rg = g * 0.8, rb = b2 * 0.8;
      for (let k = 0; k < 3; k++) c.col.push(rr, rg, rb);
      for (let k = 0; k < 3; k++) c.uv.push(0, 0);
      const up = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
      if (up < 0) c.idx.push(v0, v0 + 1, v0 + 2); else c.idx.push(v0, v0 + 2, v0 + 1);
    }

    items.push({ x: cx, z: cy, w: maxx - minx, d: maxz - minz, h, fx: 0, fz: 0, color: PALETTE[(bi * 7 + (ty | 0)) % PALETTE.length] });
    world.addCollider({ minX: minx, maxX: maxx, minZ: minz, maxZ: maxz, h });
  }

  // one shared wall material: neutral facade tile tinted by vertex colours,
  // night twin as emissive map so windows glow after dark
  const wallTex = facadeTex('#ffffff', 7);
  const nightTex = facadeNightTex(7);
  const wallMat = new THREE.MeshLambertMaterial({ map: wallTex, emissiveMap: nightTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.0, vertexColors: true });
  registerFacadeMat(wallMat);
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });

  let made = 0;
  for (const [, c] of chunks) {
    if (!c.idx.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(c.uv, 2));
    geo.setIndex(c.idx);
    // walls were pushed first: split into two material groups by counting
    const wcount = c.wallCount || 0;
    geo.addGroup(0, wcount, 0);
    geo.addGroup(wcount, c.idx.length - wcount, 1);
    const mesh = new THREE.Mesh(geo, [wallMat, roofMat]);
    mesh.name = 'cityChunk';
    mesh.matrixAutoUpdate = false;
    world.group.add(mesh);
    made++;
  }

  // water: sea, creek and lake polygons just above the ground plane
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x3f6a7e, transparent: true, opacity: 0.92 });
  const polys = (city.w || []).map(e => e[1] || e).concat(city.sea && city.sea.length ? [city.sea] : []);
  for (const flat of polys) {
    const pts = [];
    for (let i = 0; i < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i] / Q, -flat[i + 1] / Q));
    if (pts.length < 3) continue;
    const shape = new THREE.Shape(pts);
    const geo = new THREE.ShapeGeometry(shape);
    const m = new THREE.Mesh(geo, waterMat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.matrixAutoUpdate = false; m.updateMatrix();
    world.group.add(m);
  }
  // rivers as flat ribbons
  for (const flat of (city.rv || [])) {
    for (let i = 0; i + 3 < flat.length; i += 2) {
      const x1 = flat[i] / Q, z1 = flat[i + 1] / Q, x2 = flat[i + 2] / Q, z2 = flat[i + 3] / Q;
      const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1;
      const px = (dz / l) * 5, pz = (-dx / l) * 5;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([
        x1 - px, 0.02, z1 - pz, x1 + px, 0.02, z1 + pz, x2 + px, 0.02, z2 + pz,
        x1 - px, 0.02, z1 - pz, x2 + px, 0.02, z2 + pz, x2 - px, 0.02, z2 - pz], 3));
      geo.setIndex([0, 1, 2, 3, 4, 5]);
      const m = new THREE.Mesh(geo, waterMat); m.matrixAutoUpdate = false; m.updateMatrix();
      world.group.add(m);
    }
  }
  // landuse: parks and open ground tinted green
  const lumat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  let li = 0;
  for (const entry of (city.lu || [])) {
    const flat = entry[1] || entry;
    const pts = [];
    for (let i = 0; i < flat.length; i += 2) pts.push(new THREE.Vector2(flat[i] / Q, -flat[i + 1] / Q));
    if (pts.length < 3) continue;
    const col = new THREE.Color(li % 2 ? 0x8fae66 : 0xa3bd7c);
    const shape = new THREE.Shape(pts);
    const geo = new THREE.ShapeGeometry(shape);
    const cnt = geo.attributes.position.count;
    const cols = new Float32Array(cnt * 3);
    for (let k = 0; k < cnt; k++) { cols[k * 3] = col.r; cols[k * 3 + 1] = col.g; cols[k * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const m = new THREE.Mesh(geo, lumat);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.matrixAutoUpdate = false; m.updateMatrix();
    world.group.add(m);
    li++;
  }

  world.buildingList = items;
  world.cityPois = (city.pois || []).map(p => ({ name: p[0], type: p[1], x: p[2], z: p[3] }));
  world.cityPlaces = (city.places || []).map(p => ({ name: p[0], type: p[1], x: p[2], z: p[3] }));
  // rooftop clutter only; the real footprints replace the procedural boxes
  world.buildInstanced(world.buildingList, false);
  console.log('[city] real Bhayander layers: ' + items.length + ' buildings in ' + made + ' chunks, ' + world.cityPois.length + ' POIs');
  return { chunks: made, buildings: items.length };
}
