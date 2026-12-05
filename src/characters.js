// Low-poly human characters: painted faces, hair, clothes and limb pivots.
// Shared geometries and cached materials keep the draw-call budget low so
// this stays smooth on modest hardware. Every human walks, runs and idles.
import * as THREE from 'three';

const geoCache = new Map(), matCache = new Map(), faceCache = new Map();

function geo(w, h, d) {
  const k = w + '|' + h + '|' + d;
  let g = geoCache.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(k, g); }
  return g;
}
function mat(color) {
  let m = matCache.get(color);
  if (!m) { m = new THREE.MeshLambertMaterial({ color }); matCache.set(color, m); }
  return m;
}

function faceTex(skin, style) {
  const key = skin + ':' + style;
  let t = faceCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = skin; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#241a12'; x.lineWidth = 3; x.lineCap = 'round';
  x.beginPath(); x.moveTo(14, 22); x.lineTo(26, 21); x.stroke();
  x.beginPath(); x.moveTo(38, 21); x.lineTo(50, 22); x.stroke();
  x.fillStyle = '#ffffff';
  x.beginPath(); x.ellipse(20, 30, 5, 3.4, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(44, 30, 5, 3.4, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#1c130b';
  x.beginPath(); x.arc(21, 30.5, 2.2, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(45, 30.5, 2.2, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(70,45,30,0.5)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(32, 29); x.lineTo(32, 37); x.stroke();
  x.strokeStyle = '#8a4032'; x.lineWidth = 2.6;
  x.beginPath(); x.moveTo(26, 45); x.lineTo(38, 45); x.stroke();
  if (style === 1) { x.fillStyle = 'rgba(55,38,22,0.3)'; x.fillRect(16, 42, 32, 16); }
  if (style === 2) {
    x.strokeStyle = '#20242a'; x.lineWidth = 2;
    x.strokeRect(13, 25, 14, 10); x.strokeRect(37, 25, 14, 10);
    x.beginPath(); x.moveTo(27, 29); x.lineTo(37, 29); x.stroke();
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  faceCache.set(key, t);
  return t;
}

export const PED_PALETTES = [
  { skin: '#c6956b', shirt: '#d94f3d', pants: '#33383f', hair: '#14100c' },
  { skin: '#b9855c', shirt: '#2f6f8f', pants: '#2a2e34', hair: '#241a12' },
  { skin: '#a97248', shirt: '#3fa66a', pants: '#3d4046', hair: '#0f0c08' },
  { skin: '#d7a97c', shirt: '#e0b93b', pants: '#46403a', hair: '#181410' },
  { skin: '#8a5a35', shirt: '#7a4f9e', pants: '#2e3138', hair: '#100d09' },
  { skin: '#c6956b', shirt: '#cfd6dd', pants: '#33383f', hair: '#241a12' },
  { skin: '#b9855c', shirt: '#d46a9e', pants: '#3a3f46', hair: '#0f0c08' },
  { skin: '#c6956b', shirt: '#d94f8f', saree: '#d94f8f', hair: '#14100c', female: true },
  { skin: '#a97248', shirt: '#2aa189', saree: '#2aa189', hair: '#0f0c08', female: true },
  { skin: '#d7a97c', shirt: '#e07a2a', saree: '#e07a2a', hair: '#181410', female: true },
  { skin: '#b9855c', shirt: '#4f6fd9', saree: '#4f6fd9', hair: '#100d09', female: true }
];

// Builds an articulated human ~1.8 m tall, feet at y=0, facing +z.
export function makeHuman(opts = {}) {
  const skin = opts.skin || '#c6956b';
  const shirt = opts.shirt || '#2f6f8f';
  const pants = opts.pants || '#33383f';
  const hair = opts.hair || '#14100c';
  const style = opts.style || 0;
  const group = new THREE.Group();
  const skinMat = mat(skin), shirtMat = mat(shirt), pantsMat = mat(pants);
  // head with the painted face on its front (+z), hair cap and back panel
  const head = new THREE.Mesh(geo(0.27, 0.3, 0.27), [skinMat, skinMat, mat(hair), skinMat, new THREE.MeshLambertMaterial({ map: faceTex(skin, style) }), skinMat]);
  head.position.y = 1.62; group.add(head);
  const hairTop = new THREE.Mesh(geo(0.29, 0.09, 0.29), mat(hair)); hairTop.position.y = 1.8; group.add(hairTop);
  const female = !!opts.female;
  const lowerMat = mat(opts.saree || pants);
  const hairBack = new THREE.Mesh(female ? geo(0.32, 0.44, 0.08) : geo(0.29, 0.2, 0.06), mat(hair));
  hairBack.position.set(0, female ? 1.52 : 1.68, -0.14); group.add(hairBack);
  const torso = new THREE.Mesh(geo(0.46, 0.62, 0.28), shirtMat); torso.position.y = 1.1; group.add(torso);
  const mkArm = (sx) => {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.29, 1.34, 0);
    const arm = new THREE.Mesh(geo(0.12, 0.5, 0.12), shirtMat); arm.position.y = -0.25; pivot.add(arm);
    const hand = new THREE.Mesh(geo(0.11, 0.12, 0.11), skinMat); hand.position.y = -0.54; pivot.add(hand);
    group.add(pivot); return pivot;
  };
  const mkLeg = (sx) => {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.12, 0.8, 0);
    const leg = new THREE.Mesh(geo(0.15, 0.78, 0.15), pantsMat); leg.position.y = -0.39; pivot.add(leg);
    const shoe = new THREE.Mesh(geo(0.16, 0.09, 0.28), mat('#1a1c20')); shoe.position.set(0, -0.81, 0.05); pivot.add(shoe);
    group.add(pivot); return pivot;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  let legL = null, legR = null;
  if (female) {
    // saree: one flared skirt instead of swinging legs, small shoes beneath
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.38, 0.85, 8), lowerMat);
    skirt.position.y = 0.44; group.add(skirt);
    for (const sx of [-1, 1]) { const shoe = new THREE.Mesh(geo(0.16, 0.09, 0.28), mat('#1a1c20')); shoe.position.set(sx * 0.12, 0.05, 0.03); group.add(shoe); }
  } else { legL = mkLeg(-1); legR = mkLeg(1); }
  // Phase G4: every third human carries an umbrella, shown only in the rain
  let umbrella = null;
  if ((makeHuman.count = (makeHuman.count || 0) + 1) % 3 === 0) {
    umbrella = new THREE.Group();
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.3, 8), new THREE.MeshLambertMaterial({ color: 0x25333f }));
    canopy.position.y = 2.18; umbrella.add(canopy);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), new THREE.MeshLambertMaterial({ color: 0x24242a }));
    stick.position.y = 1.88; umbrella.add(stick);
    umbrella.visible = false;
    group.add(umbrella);
  }
  // Phase G3: every human (player and NPCs) casts and receives sun shadows
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, parts: { armL, armR, legL, legR, torso, head, umbrella } };
}

// Walk/run/idle cycle. speed is m/s; returns the vertical bob to add to the group.
export function animateHuman(h, t, speed) {
  const p = h.parts;
  if (speed > 0.4) {
    const run = speed > 4.5;
    const amp = run ? 0.9 : 0.5;
    const phase = t * (run ? 11 : 7.5);
    const s = Math.sin(phase);
    if (p.legL) { p.legL.rotation.x = s * amp; p.legR.rotation.x = -s * amp; }
    if (run) { p.armL.rotation.x = (-s - 0.9) * 0.9; p.armR.rotation.x = (s - 0.9) * 0.9; }
    else { p.armL.rotation.x = -s * amp * 0.8; p.armR.rotation.x = s * amp * 0.8; }
    p.torso.rotation.x = run ? 0.15 : 0.05;
    return Math.abs(Math.sin(phase)) * (run ? 0.07 : 0.035);
  }
  const sway = Math.sin(t * 1.4) * 0.05;
  p.legL.rotation.x *= 0.85; p.legR.rotation.x *= 0.85;
  p.armL.rotation.x += (sway - p.armL.rotation.x) * 0.12;
  p.armR.rotation.x += (-sway - p.armR.rotation.x) * 0.12;
  p.torso.rotation.x *= 0.9;
  return 0.012 * (1 + Math.sin(t * 2.2));
}
