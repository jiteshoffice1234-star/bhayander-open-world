// Procedural Bhayander: road grid, blocks, buildings, footpaths, props,
// the railway corridor and the landmarks. Pure three.js, all code-generated.
// Slice 1 uses a stylised grid layout inspired by Bhayander East/West and its
// railway line; OSM-based real geometry lands in a later phase (see ROADMAP).
import * as THREE from 'three';
import { CONFIG } from './config.js';

const PITCH = CONFIG.block + CONFIG.road;
const W = CONFIG.grid * PITCH;
const R = CONFIG.road, B = CONFIG.block;

export const LANDMARKS = {}; // filled during build: name -> {x,z,icon,color}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.LANDMARKS = LANDMARKS; // shared registry, also exported for tools
    this.colliders = [];        // AABBs {minX,maxX,minZ,maxZ,h}
    this.hash = new Map();      // spatial hash cell -> collider indices
    this.roadNodes = [];        // [i,j] intersection points for traffic
    this.pedPaths = [];         // footpath segments {x1,z1,x2,z2}
    this.railY = CONFIG.railRow;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.build();
  }

  cellOf(x, z) {
    const cx = Math.floor((x + W / 2) / 38), cz = Math.floor((z + W / 2) / 38);
    return cx + ',' + cz;
  }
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
        if (list) for (const i of list) if (!out.includes(this.colliders[i])) out.push(this.colliders[i]);
      }
    return out;
  }

  // --- geometry helpers -------------------------------------------------
  roadCenter(i) { return i * PITCH + B + R / 2 - W / 2; } // road line index i in [0..grid]
  blockStart(i) { return i * PITCH - W / 2; }

  build() {
    this.buildGround();
    this.buildRoads();
    this.buildBlocks();
    this.buildRailway();
    this.buildProps();
    this.buildLandmarks();
  }

  buildGround() {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 400, W + 400),
      new THREE.MeshLambertMaterial({ color: 0x8a7f6a })
    );
    g.rotation.x = -Math.PI / 2; g.position.y = -0.05;
    this.group.add(g);
  }

  buildRoads() {
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x3c3c40 });
    const footMat = new THREE.MeshLambertMaterial({ color: 0x9d968a });
    const markMat = new THREE.MeshBasicMaterial({ color: 0xd8d3c2 });
    const roadLen = W, footLen = W;
    const addBox = (w, d, x, z, y, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), mat);
      m.position.set(x, y, z); this.group.add(m); return m;
    };
    // NS roads (varying x) and EW roads (varying z), grid+1 lines each
    for (let i = 0; i <= CONFIG.grid; i++) {
      const c = this.roadCenter(i);
      addBox(R, roadLen, c, 0, 0, roadMat);              // NS road
      addBox(roadLen, R, 0, c, 0, roadMat);              // EW road
      addBox(CONFIG.footpath, footLen, c - R / 2 - CONFIG.footpath / 2, 0, 0.12, footMat);
      addBox(CONFIG.footpath, footLen, c + R / 2 + CONFIG.footpath / 2, 0, 0.12, footMat);
      addBox(footLen, CONFIG.footpath, 0, c - R / 2 - CONFIG.footpath / 2, 0.12, footMat);
      addBox(footLen, CONFIG.footpath, 0, c + R / 2 + CONFIG.footpath / 2, 0.12, footMat);
      // centre dashes along NS road
      for (let s = 0; s < CONFIG.grid; s++) {
        const z = this.blockStart(s) + PITCH / 2;
        addBox(0.3, 3, c, z, 0.06, markMat);
        addBox(3, 0.3, z, c, 0.06, markMat);
      }
      // footpath segments for pedestrians
      this.pedPaths.push({ x1: c - R / 2 - CONFIG.footpath / 2, z1: -W / 2, x2: c - R / 2 - CONFIG.footpath / 2, z2: W / 2 });
      this.pedPaths.push({ x1: -W / 2, z1: c - R / 2 - CONFIG.footpath / 2, x2: W / 2, z2: c - R / 2 - CONFIG.footpath / 2 });
    }
    // traffic graph nodes at every intersection
    for (let i = 0; i <= CONFIG.grid; i++)
      for (let j = 0; j <= CONFIG.grid; j++)
        this.roadNodes.push({ i, j, x: this.roadCenter(i), z: this.roadCenter(j) });
  }

  buildBlocks() {
    const palette = [0xd9c9a8, 0xcfe0d8, 0xe8d8b0, 0xd8c8c0, 0xbcd0dc, 0xe0d0c8, 0xc8d8b8, 0xdfc2b0];
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x2b3a4a });
    const buildings = [], windowBands = [], signs = [];
    const centerI = CONFIG.grid / 2;
    for (let bi = 0; bi < CONFIG.grid; bi++) {
      for (let bj = 0; bj < CONFIG.grid; bj++) {
        if (bj === this.railY) continue; // railway corridor row
        const x0 = this.blockStart(bi) + 4, z0 = this.blockStart(bj) + 4;
        const inner = B - 8;
        const cx = x0 + inner / 2, cz = z0 + inner / 2;
        const distC = Math.hypot(bi - centerI, bj - centerI);
        const kind = (bi === 1 && bj === 1) ? 'police' : (bi === 8 && bj === 8) ? 'hospital'
          : (bi === 8 && bj === 1) ? 'market' : (bi === 1 && bj === 8) ? 'park' : (bi === 4 && bj === 6) ? 'petrol' : null;
        if (kind) { this.buildLandmark(kind, x0, z0, inner); LANDMARKS[kind] = { x: cx, z: cz }; continue; }
        const n = 2 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) {
          const w = 8 + Math.random() * (inner / n - 6), d = 8 + Math.random() * 10;
          const px = x0 + (k + 0.5) * (inner / n) + (Math.random() - 0.5) * 3;
          const pz = z0 + 4 + Math.random() * (inner - 12);
          const h = distC < 2.2 ? 18 + Math.random() * 26 : 7 + Math.random() * 11;
          buildings.push({ x: px, z: pz, w, d, h, color: palette[(bi * 7 + bj * 3 + k) % palette.length] });
          this.addCollider({ minX: px - w / 2, maxX: px + w / 2, minZ: pz - d / 2, maxZ: pz + d / 2, h });
          const bands = Math.max(1, Math.round(h / 6));
          for (let b = 1; b <= bands; b++)
            windowBands.push({ x: px, z: pz, w: w - 1, d: d - 1, y: (h / (bands + 1)) * b });
          if (distC < 3 && Math.random() < 0.5)
            signs.push({ x: px + w / 2 + 0.3, z: pz, y: 3 + Math.random() * 2, color: [0xff5533, 0x33cc66, 0xffcc33, 0x3388ff][(bi + bj + k) % 4] });
        }
      }
    }
    // instanced buildings
    const box = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial(), buildings.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    buildings.forEach((b, i) => {
      m4.compose(new THREE.Vector3(b.x, b.h / 2, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
      inst.setMatrixAt(i, m4); inst.setColorAt(i, col.setHex(b.color));
    });
    this.group.add(inst);
    // dark window bands slightly proud of facades
    const wInst = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0x1d2430 }), windowBands.length);
    windowBands.forEach((wb, i) => {
      m4.compose(new THREE.Vector3(wb.x, wb.y, wb.z), new THREE.Quaternion(), new THREE.Vector3(wb.w + 0.4, 1.2, wb.d + 0.4));
      wInst.setMatrixAt(i, m4);
    });
    this.group.add(wInst);
    // glowing shop signboards
    if (signs.length) {
      const sInst = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(), signs.length);
      signs.forEach((s, i) => {
        m4.compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion(), new THREE.Vector3(0.4, 1.4, 3));
        sInst.setMatrixAt(i, m4); sInst.setColorAt(i, col.setHex(s.color));
      });
      this.group.add(sInst);
    }
  }

  buildLandmark(kind, x0, z0, inner) {
    const cx = x0 + inner / 2, cz = z0 + inner / 2;
    const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); this.group.add(m); return m; };
    const addCol = (x, z, w, d, h) => this.addCollider({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
    if (kind === 'police') {
      put(new THREE.BoxGeometry(26, 10, 16), new THREE.MeshLambertMaterial({ color: 0xdfe6ee }), cx, 5, cz).name = 'police';
      addCol(cx, cz, 26, 16, 10);
      put(new THREE.BoxGeometry(10, 1.6, 0.5), new THREE.MeshBasicMaterial({ color: 0x1a4fd8 }), cx, 8, cz + 8.2);
    } else if (kind === 'hospital') {
      put(new THREE.BoxGeometry(30, 16, 18), new THREE.MeshLambertMaterial({ color: 0xf2f2ee }), cx, 8, cz);
      addCol(cx, cz, 30, 18, 16);
      put(new THREE.BoxGeometry(3, 3, 0.5), new THREE.MeshBasicMaterial({ color: 0xdd3344 }), cx, 12, cz + 9.2);
    } else if (kind === 'market') {
      put(new THREE.BoxGeometry(34, 5, 22), new THREE.MeshLambertMaterial({ color: 0xc8a24a }), cx, 2.5, cz);
      addCol(cx, cz, 34, 22, 5);
      for (let s = 0; s < 6; s++)
        put(new THREE.BoxGeometry(4, 2.4, 2.4), new THREE.MeshBasicMaterial({ color: [0xff6644, 0xffcc33, 0x44cc66, 0x55aaff, 0xff88cc, 0xffaa22][s] }), x0 + 6 + s * 5, 6.4, cz + 11.4);
    } else if (kind === 'park') {
      put(new THREE.PlaneGeometry(inner, inner), new THREE.MeshLambertMaterial({ color: 0x5d8b4a }), cx, 0.02, cz).rotation.x = -Math.PI / 2;
      for (let t = 0; t < 14; t++) this.placeTree(x0 + 4 + Math.random() * (inner - 8), z0 + 4 + Math.random() * (inner - 8));
    } else if (kind === 'petrol') {
      put(new THREE.BoxGeometry(20, 0.8, 12), new THREE.MeshLambertMaterial({ color: 0xf0f0f0 }), cx, 5.5, cz);
      for (const p of [-6, 6]) { put(new THREE.CylinderGeometry(0.3, 0.3, 5), new THREE.MeshLambertMaterial({ color: 0xcc3333 }), cx + p, 2.5, cz); addCol(cx + p, cz, 1.2, 1.2, 5); }
      put(new THREE.CylinderGeometry(0.25, 0.25, 11), new THREE.MeshLambertMaterial({ color: 0x888888 }), cx - 9, 5.5, cz);
      put(new THREE.CylinderGeometry(0.25, 0.25, 11), new THREE.MeshLambertMaterial({ color: 0x888888 }), cx + 9, 5.5, cz);
    }
  }

  buildRailway() {
    const row = this.railY, z0 = this.blockStart(row) + 4, cz = z0 + (B - 8) / 2;
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(W - 20, 0.4, 12), new THREE.MeshLambertMaterial({ color: 0x6b6255 }));
    ballast.position.set(0, 0.2, cz); this.group.add(ballast);
    const railMat = new THREE.MeshBasicMaterial({ color: 0x7a7468 });
    for (const off of [-2.2, 2.2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(W - 20, 0.15, 0.25), railMat);
      rail.position.set(0, 0.55, cz + off); this.group.add(rail);
    }
    for (let x = -W / 2 + 10; x < W / 2 - 10; x += 6) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 5.4), new THREE.MeshLambertMaterial({ color: 0x4a3f33 }));
      tie.position.set(x, 0.42, cz); this.group.add(tie);
    }
    // station: platform + building, placed near the middle (Bhayandar station)
    const sx = 0;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(46, 1.1, 7), new THREE.MeshLambertMaterial({ color: 0xb8b0a0 }));
    plat.position.set(sx, 0.55, cz + 8.5); this.group.add(plat);
    const stn = new THREE.Mesh(new THREE.BoxGeometry(34, 7, 12), new THREE.MeshLambertMaterial({ color: 0xe8d9a8 }));
    stn.position.set(sx, 3.5, cz + 17); this.group.add(stn);
    this.addCollider({ minX: sx - 17, maxX: sx + 17, minZ: cz + 11, maxZ: cz + 23, h: 7 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(14, 2, 0.4), new THREE.MeshBasicMaterial({ color: 0x2f66c4 }));
    board.position.set(sx, 6, cz + 23.2); this.group.add(board);
    LANDMARKS.station = { x: sx, z: cz + 12 };
    LANDMARKS.chai = { x: sx + 16, z: cz + 9 }; // chai stall on the platform
    const chai = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 3), new THREE.MeshLambertMaterial({ color: 0x9a6b3f }));
    chai.position.set(LANDMARKS.chai.x, 1.3, LANDMARKS.chai.z); this.group.add(chai);
    // the local train: a long rake shuttling along the corridor
    const train = new THREE.Group();
    for (let c = 0; c < 4; c++) {
      const coach = new THREE.Mesh(new THREE.BoxGeometry(18, 3.4, 3), new THREE.MeshLambertMaterial({ color: c === 0 ? 0x9a2020 : 0xb0b8c4 }));
      coach.position.x = c * 19; train.add(coach);
    }
    train.position.set(-W / 2 + 30, 2.2, cz); this.group.add(train);
    this.train = train; this.trainT = 0;
  }

  placeTree(x, z) {
    if (!this._treeTrunk) {
      this._treeTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 3), new THREE.MeshLambertMaterial({ color: 0x5a4632 }), 400);
      this._treeTop = new THREE.InstancedMesh(new THREE.SphereGeometry(1.8, 6, 5), new THREE.MeshLambertMaterial({ color: 0x3f7d3a }), 400);
      this._treeN = 0; this.group.add(this._treeTrunk, this._treeTop);
    }
    if (this._treeN >= 400) return;
    const m = new THREE.Matrix4();
    m.setPosition(x, 1.5, z); this._treeTrunk.setMatrixAt(this._treeN, m);
    m.setPosition(x, 3.8, z); this._treeTop.setMatrixAt(this._treeN, m);
    this._treeN++;
  }

  buildProps() {
    // streetlights along NS roads (instanced poles + glowing heads)
    const n = (CONFIG.grid + 1) * 10;
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 7), new THREE.MeshLambertMaterial({ color: 0x4a4a4a }), n);
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.25, 0.35), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), n);
    const m = new THREE.Matrix4(); let k = 0;
    for (let i = 0; i <= CONFIG.grid; i++) {
      const c = this.roadCenter(i);
      for (let s = 0; s < 10 && k < n; s++) {
        const z = this.blockStart(s) + PITCH / 2;
        m.setPosition(c - R / 2 - 0.6, 3.5, z); poles.setMatrixAt(k, m);
        m.setPosition(c - R / 2 - 0.2, 7, z); heads.setMatrixAt(k, m); k++;
      }
    }
    poles.count = heads.count = k; this.group.add(poles, heads);
    this.streetLamps = heads;
    // trees sprinkled along footpaths + a few parked cars (visual)
    for (let t = 0; t < 120; t++) {
      const i = Math.floor(Math.random() * (CONFIG.grid + 1));
      const c = this.roadCenter(i);
      const along = (Math.random() - 0.5) * (W - 40);
      if (Math.random() < 0.5) this.placeTree(c + (R / 2 + 2) * (Math.random() < 0.5 ? -1 : 1), along);
      else this.placeTree(along, c + (R / 2 + 2) * (Math.random() < 0.5 ? -1 : 1));
    }
  }

  buildLandmarks() {
    // chai stall interaction point + park/landmark registration happens above
  }

  update(dt) {
    // shuttle the train back and forth along the corridor (ping-pong)
    this.trainT += dt * 0.012;
    const range = W - 90;
    const phase = this.trainT % 2;
    const f = phase < 1 ? phase : 2 - phase; // 0 -> 1 -> 0 triangle wave
    this.train.position.x = -range / 2 + f * range;
    this.train.rotation.y = phase < 1 ? 0 : Math.PI;
  }

  // Node lookup for traffic AI
  node(i, j) { return this.roadNodes[i * (CONFIG.grid + 1) + j]; }
  inBounds(x, z, m = 6) { return Math.abs(x) < W / 2 - m && Math.abs(z) < W / 2 - m; }
}
