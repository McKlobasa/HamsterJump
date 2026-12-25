// Low-poly models. Each one is merged into a single vertex-coloured mesh.
import * as T from './vendor/three.min.js';
import { SNACK, SOFA, START } from './rules.js';

export const toon = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const M = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color();

// Collects shapes, then welds them into one geometry.
export class Builder {
  pos = []; col = [];
  add(geo, color, [x, y, z] = [0, 0, 0], scale = 1, [rx, ry, rz] = [0, 0, 0], jitter = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
    Array.isArray(scale) ? S.set(...scale) : S.setScalar(scale);
    M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), S);
    C.set(color);
    for (let i = 0; i < p.count; i++) {
      P.fromBufferAttribute(p, i).applyMatrix4(M);
      this.pos.push(P.x, P.y, P.z);
      const k = 1 + jitter * (((Math.floor(i / 3) * 7919) % 13) / 6 - 1);
      this.col.push(C.r * k, C.g * k, C.b * k);
    }
    return this;
  }
  tri(a, b, c, color) {
    C.set(color);
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(C.r, C.g, C.b);
    return this;
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.col), 3));
    g.computeVertexNormals();
    return g;
  }
  mesh() { return new T.Mesh(this.geometry(), toon); }
}

const ico = (r, d = 1) => new T.IcosahedronGeometry(r, d);
const disc = (r, h, n) => new T.CylinderGeometry(r, r, h, n);
const FLAT = [Math.PI / 2, 0, 0];
const at = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];

// ---- hamster ---------------------------------------------------------------
// Origin at the body's centre; feet at y = -0.5; faces +z.
export const FURS = [['#e8934a', '#b9622c'], ['#a9a4ad', '#6f6a78'], ['#f3d9a4', '#d1a765'], ['#8a5638', '#5a3324'], ['#5b5560', '#38333f'], ['#f7f0e6', '#d8c4b4']];
export function makeHamster([fur, dark] = FURS[0]) {
  const cream = '#fff0d6', pink = '#f58f98', ink = '#2a1a1c';
  const root = new T.Group(), b = new Builder(), eyes = new Builder(), dead = new Builder();
  b.add(ico(0.44), fur, [0, -0.08, -0.02], [1.02, 1, 0.92])
   .add(ico(0.35), cream, [0, -0.12, 0.13], [0.95, 1, 0.92])
   .add(ico(0.39), fur, [0, 0.31, 0.03], [1.08, 0.9, 0.95])
   .add(ico(0.13), dark, [0, 0.6, 0.06], [0.9, 0.7, 2])
   .add(ico(0.19), cream, [-0.17, 0.21, 0.27], [1, 0.9, 0.85])
   .add(ico(0.19), cream, [0.17, 0.21, 0.27], [1, 0.9, 0.85])
   .add(ico(0.055, 0), pink, [0, 0.31, 0.45], [1.3, 0.9, 1])
   .add(new T.CylinderGeometry(0.045, 0.045, 0.1, 4), '#ffffff', [0, 0.13, 0.41], [1.3, 1, 0.5], [0, Math.PI / 4, 0])
   .add(ico(0.09, 0), pink, [0, -0.3, -0.42]);
  for (const s of [-1, 1]) {
    eyes.add(ico(0.07), ink, [s * 0.17, 0.39, 0.36]).add(ico(0.024, 0), '#ffffff', [s * 0.17 + 0.025, 0.42, 0.425]);
    for (const turn of [-1, 1]) dead.add(new T.CylinderGeometry(0.028, 0.028, 0.24, 4), ink, [s * 0.18, 0.4, 0.42], 1, [0, 0, turn * Math.PI / 4]);
    b.add(ico(0.07, 0), pink, [s * 0.27, 0.25, 0.38], [1, 0.7, 0.4])
     .add(ico(0.12, 0), pink, [s * 0.2, -0.46, 0.14], [0.9, 0.5, 1.5]);
  }
  const body = b.mesh();
  root.add(body);
  const parts = { root, body, ears: [], arms: [], eyes: eyes.mesh(), dead: dead.mesh(), halo: makeHalo(), cap: makeSantaCap() };
  parts.dead.visible = parts.halo.visible = false;
  parts.cap.visible = isChristmas();
  body.add(parts.eyes, parts.dead, parts.cap);
  root.add(parts.halo);
  for (const s of [-1, 1]) {
    const ear = new Builder().add(ico(0.15), dark, [0, 0.1, 0], [1, 1, 0.45]).add(ico(0.095), pink, [0, 0.1, 0.05], [1, 1, 0.4]).mesh();
    ear.position.set(s * 0.27, 0.55, 0);
    ear.rotation.z = -s * 0.45;
    const arm = new Builder().add(ico(0.1), fur, [0, -0.1, 0], [0.8, 1.5, 0.8]).add(ico(0.07, 0), pink, [0, -0.25, 0.02]).mesh();
    arm.position.set(s * 0.36, 0.06, 0.16);
    root.add(ear, arm);
    parts.ears.push(ear); parts.arms.push(arm);
  }
  return parts;
}

// Worn by every hamster on 25 December, by the player's own calendar.
export const isChristmas = (d = new Date()) => d.getMonth() === 11 && d.getDate() === 25;
function makeSantaCap() {
  const red = '#d8202f', dark = '#b3141f', white = '#ffffff';
  const b = new Builder().add(new T.CylinderGeometry(0.2, 0.31, 0.26, 9), red, [0, 0.12, 0])
    .add(new T.CylinderGeometry(0.11, 0.2, 0.24, 8), dark, [0.06, 0.33, 0], 1, [0, 0, -0.5])
    .add(new T.CylinderGeometry(0.05, 0.115, 0.26, 7), red, [0.22, 0.42, 0], 1, [0, 0, -1.35])
    .add(ico(0.1), white, [0.38, 0.38, 0]);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add(ico(0.095, 0), white, [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [1.25, 0.95, 1.25], [0, a, 0]); }
  const m = b.mesh();
  m.position.set(0.02, 0.6, 0.05);
  m.rotation.set(-0.08, 0, -0.1);
  return m;
}

export function makeHalo() {
  const m = new Builder().add(new T.TorusGeometry(0.3, 0.05, 4, 12), '#ffd23c', [0, 0.92, 0.02], 1, [Math.PI / 2 - 0.3, 0, 0]).mesh();
  m.material = new T.MeshBasicMaterial({ color: '#ffe27a' });
  return m;
}

// A see-through hamster with a halo and wings.
export function makeGhost() {
  const g = makeHamster(['#ffffff', '#dfe9ff']), mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.72, emissive: '#5a6a9a', fog: false });
  g.halo.visible = true;
  g.wings = [-1, 1].map(s => {
    const w = new T.Mesh(wingGeo, toon);
    w.position.set(s * 0.3, 0.1, -0.3); w.scale.set(s * 1.1, 1.1, 1.1);
    g.root.add(w);
    return w;
  });
  g.root.traverse(o => { if (o.material === toon) o.material = mat; });
  g.flap = t => { g.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(t * 8) * 0.7)); g.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (0.5 + Math.sin(t * 5 + i) * 0.25))); };
  return g;
}

// ---- blood -----------------------------------------------------------------
export const BLOOD = '#c4142a';
export function makePuddle(seed) {
  const b = new Builder(), n = 17, rnd = i => { const v = Math.sin(seed * 91.7 + i * 47.3) * 9999; return v - Math.floor(v); };
  const edge = i => { const a = ((i % n) / n) * Math.PI * 2, r = 0.95 + rnd(i % n) * 0.95; return [Math.cos(a) * r * 1.15, 0, Math.sin(a) * r * 1.25]; };
  for (let i = 0; i < n; i++) b.tri([0, 0.07, 0], edge(i + 1), edge(i), i % 3 ? BLOOD : '#a80f22');
  for (let i = 0; i < 9; i++) {
    const a = rnd(i + 30) * 6.28, d = 1.7 + rnd(i + 50) * 1.3;
    b.add(ico(0.1 + rnd(i + 70) * 0.13, 0), BLOOD, [Math.cos(a) * d, 0.02, Math.sin(a) * d * 0.8], [1.5, 0.3, 1.2]);
  }
  return b.mesh();
}

// ---- circles ---------------------------------------------------------------
const SKINS = [
  { rind: '#f07c1c', pith: '#ffe3b0', a: '#ff9f2e', b: '#ffb347', n: 10, juice: '#ffa030' },               // orange
  { rind: '#2f9e57', pith: '#e6f7c4', a: '#ff4f5e', b: '#ff6a70', n: 12, juice: '#ff5564', seeds: '#3a1720', full: true }, // watermelon
  { rind: '#8a5a35', pith: '#b6dc52', a: '#8ccb3a', b: '#a0d94c', n: 12, juice: '#9bd645', seeds: '#23301a', core: '#f6f8d4', full: true }, // kiwi
  { rind: '#f2c313', pith: '#fff6cc', a: '#ffe04a', b: '#ffea78', n: 8, juice: '#ffe04a' },                 // lemon
  { rind: '#f0705a', pith: '#ffe6da', a: '#f2475f', b: '#ff6b78', n: 10, juice: '#ff5c70' },                // grapefruit
];
const HALF = 0.42;
export const juiceOf = c => (c.kind === 'cookie' ? '#c98645' : SKINS[c.skin].juice);

function fruit(b, r, k) {
  b.add(disc(r, HALF * 2, 20), k.rind, [0, 0, 0], 1, FLAT, 0.05)
   .add(disc(r * 0.91, 0.04, 20), k.pith, [0, 0, HALF], 1, FLAT);
  const step = (Math.PI * 2) / k.n, gap = k.full ? 0 : 0.055, out = r * (k.full ? 0.84 : 0.83), z = HALF + 0.03;
  for (let i = 0; i < k.n; i++) {
    const a0 = i * step + gap, a1 = (i + 1) * step - gap, am = (a0 + a1) / 2, col = i % 2 ? k.a : k.b;
    const inner = at(am, r * 0.1, z), p0 = at(a0, out * 0.94, z), p1 = at(am, out, z), p2 = at(a1, out * 0.94, z), top = at(am, r * 0.56, z + 0.07);
    b.tri(inner, p0, top, col).tri(p0, p1, top, col).tri(p1, p2, top, col).tri(p2, inner, top, col);
    if (k.seeds) b.add(ico(0.06, 0), k.seeds, at(am, r * (k.core ? 0.38 : 0.6), z + 0.06), [1.5, 0.8, 0.7], [0, 0, am]);
  }
  if (k.core) b.add(ico(r * 0.24), k.core, [0, 0, z], [1, 1, 0.35]);
}

function cookie(b, r) {
  b.add(disc(r, HALF * 1.5, 13), '#d79a55', [0, 0, 0], 1, FLAT, 0.08)
   .add(disc(r * 0.88, 0.08, 11), '#e8b26c', [0, 0, HALF * 0.75], 1, FLAT);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, d = r * (0.18 + 0.62 * Math.sqrt(i / 9));
    b.add(ico(0.13 + (i % 3) * 0.025, 0), '#5a2f1e', at(a, d, HALF * 0.8), [1, 1, 0.8], [i, i * 2, 0]);
  }
}

const cracks = r => { // two dark zig-zags that appear as a cookie gives way
  const b = new Builder(), z = HALF + 0.03;
  for (const [a, turn] of [[0.4, 1], [2.6, -1], [4.5, 1]]) {
    let p = at(a, 0.05, z);
    for (let i = 1; i <= 4; i++) {
      const q = at(a + (i % 2 ? 0.3 : -0.1) * turn, (r * 0.97 * i) / 4, z), w = 0.05;
      b.tri([p[0] - w, p[1] - w, z], [p[0] + w, p[1] + w, z], q, '#4a2415');
      p = q;
    }
  }
  const m = b.mesh();
  m.material = new T.MeshBasicMaterial({ color: '#4a2415', side: T.DoubleSide });
  return m;
};

// Two curved arrows showing which way the circle turns.
function arrows(r, dir) {
  const b = new Builder(), z = HALF + 0.17, R = r * 0.6, w = 0.075;
  for (const start of [0, Math.PI]) {
    const N = 9, sweep = 1.5;
    for (let i = 0; i < N; i++) {
      const a = start + (i / N) * sweep * dir, c = start + ((i + 1) / N) * sweep * dir;
      b.tri(at(a, R - w, z), at(a, R + w, z), at(c, R + w, z)).tri(at(a, R - w, z), at(c, R + w, z), at(c, R - w, z));
    }
    const e = start + sweep * dir;
    b.tri(at(e, R - 0.24, z), at(e, R + 0.24, z), at(e + (0.36 / R) * dir, R, z));
  }
  const m = b.mesh();
  m.material = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false });
  return m;
}

const wingGeo = new Builder().add(ico(0.42), '#ffffff', [0.42, 0.1, 0], [1, 0.55, 0.22], [0, 0, 0.35])
  .add(ico(0.32), '#dff4ff', [0.36, -0.16, 0], [1, 0.45, 0.2], [0, 0, -0.1]).geometry();

export function makeCircle(c) {
  const root = new T.Group(), wheel = new T.Group(), b = new Builder();
  c.kind === 'cookie' ? cookie(b, c.r) : fruit(b, c.r, SKINS[c.skin]);
  const face = b.mesh(), arrow = arrows(c.r, c.dir);
  wheel.add(face, arrow);
  root.add(wheel);
  root.rotation.set(0.16, -0.3, 0);   // a slight tilt so the thickness reads
  const view = { root, wheel, arrow, wings: [], eyes: [], cracks: null };
  if (c.y > SNACK + START && c.y < SOFA + START) for (const s of [-1, 1]) {   // up here the food looks back
    const e = makeEyeball(c.r * 0.24);
    e.position.set(s * c.r * 0.27, c.r * 0.08, HALF + 0.2);
    root.add(e); view.eyes.push(e);
  }
  if (c.kind === 'cookie') { view.cracks = cracks(c.r); view.cracks.visible = false; wheel.add(view.cracks); }
  if (c.kind === 'moving') for (const s of [-1, 1]) {
    const w = new T.Mesh(wingGeo, toon);
    w.position.set(s * c.r * 0.82, 0.1, -0.5);
    w.scale.set(s * 1.25, 1.25, 1.25);
    root.add(w); view.wings.push(w);
  }
  view.dispose = () => root.traverse(o => { if (o.geometry && o.geometry !== wingGeo) o.geometry.dispose(); if (o.material && o.material !== toon) o.material.dispose(); });
  return view;
}

// ---- scenery ---------------------------------------------------------------
export function cloudGeometry() {
  return new Builder().add(ico(1), '#ffffff', [0, 0, 0], [1.3, 0.85, 0.8]).add(ico(0.8), '#ffffff', [1.15, -0.12, 0.1], [1.1, 0.75, 0.8])
    .add(ico(0.75), '#ffffff', [-1.15, -0.16, 0.1], [1.15, 0.7, 0.8]).add(ico(0.55), '#ffffff', [0.45, 0.5, 0], 1).geometry();
}

export const STALK = 2.6; // height of one bamboo section
export function bambooGeometry() {
  return new Builder().add(new T.CylinderGeometry(0.36, 0.4, STALK - 0.12, 7), '#ffffff', [0, 0, 0], 1, [0, 0, 0], 0.05)
    .add(new T.CylinderGeometry(0.47, 0.47, 0.16, 7), '#d9d9a8', [0, STALK / 2, 0]).geometry();
}
export function leafGeometry() {
  const b = new Builder();
  for (const [ry, rz, l] of [[0.5, -0.7, 1.5], [-0.4, -1.25, 1.8], [0.1, -1.9, 1.3]])
    b.add(new T.ConeGeometry(0.2, l, 4), '#ffffff', [Math.sin(-rz) * l * 0.5, Math.cos(rz) * l * 0.5, ry * 0.4], [1, 1, 0.35], [0, 0, rz], 0.06);
  return b.geometry();
}

// The cage: posts are drawn by the view, this is everything behind them.
export function makeCage(floorY, topY, tray = '#d9483f') {
  const b = new Builder(), W = 4.6, D = -3, H = topY - floorY, mid = (topY + floorY) / 2;
  const steel = '#b8c0cc', dim = '#8f98a8', bar = (x, y, z, len, r, rot, col = steel) => b.add(new T.CylinderGeometry(r, r, len, 5), col, [x, y, z], 1, rot);
  for (let i = -5; i <= 5; i++) bar(i * 0.92, mid, D, H, 0.05, [0, 0, 0], i % 2 ? steel : dim);
  for (const s of [-1, 1]) for (const z of [-1, -2]) bar(s * W, mid, z, H, 0.05, [0, 0, 0], dim);
  for (let y = floorY + 3; y < topY; y += 4) {
    bar(0, y, D, W * 2, 0.07, [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) bar(s * W, y, D / 2, -D, 0.07, [Math.PI / 2, 0, 0]);
  }
  bar(0, topY, D, W * 2 + 0.3, 0.14, [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    bar(s * W, topY, D / 2, -D, 0.14, [Math.PI / 2, 0, 0]);
    // the roof, bent open by whoever got out before you
    for (let i = 0; i < 4; i++) {
      const z = -0.3 - i * 0.75, l = 0.8 + ((i * 5) % 3) * 0.3, tip = s * (W - l * 0.95);
      bar(s * (W - l / 2), topY + 0.12, z, l, 0.05, [0, 0, Math.PI / 2 + s * -0.25]);
      bar(tip - s * 0.12, topY + 0.72, z, 0.95, 0.05, [0, 0, s * 0.35]);
    }
  }
  // tray and sawdust
  const box = (w, h, d, col, p) => { // axis-aligned block
    const x = w / 2, y = h / 2, z = d / 2, v = (a, c, e) => [p[0] + a * x, p[1] + c * y, p[2] + e * z];
    for (const [q, r, s, t] of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]])
      b.tri(v(...q), v(...r), v(...s), col).tri(v(...q), v(...s), v(...t), col);
  };
  box(10.2, 1.1, 6, tray, [0, floorY - 0.66, -1]); box(9.8, 0.1, 5.6, '#eccb8f', [0, floorY - 0.08, -1]);
  for (let i = 0; i < 34; i++) b.add(ico(0.2, 0), i % 3 ? '#f3d9a4' : '#d9b06d', [((i * 3.17) % 9.4) - 4.7, floorY - 0.02, 1.3 - ((i * 1.93) % 4.6)], [1.8, 0.35, 1.2], [0, i, 0]);
  // wheel, food, water, little house
  b.add(new T.TorusGeometry(1.35, 0.1, 5, 16), '#4aa3df', [2.5, floorY + 1.55, -2.3]).add(new T.TorusGeometry(1.35, 0.06, 4, 16), '#7cc4f0', [2.5, floorY + 1.55, -1.9]);
  for (let i = 0; i < 3; i++) bar(2.5, floorY + 1.55, -2.35, 2.6, 0.05, [0, 0, i * Math.PI / 3], '#4aa3df');
  bar(1.9, floorY + 0.7, -2.45, 1.8, 0.07, [0, 0, -0.6], dim); bar(3.1, floorY + 0.7, -2.45, 1.8, 0.07, [0, 0, 0.6], dim);
  b.add(new T.CylinderGeometry(0.65, 0.5, 0.4, 9), '#ffd447', [-0.6, floorY + 0.2, -1.9]);
  for (let i = 0; i < 7; i++) b.add(ico(0.15, 0), i % 2 ? '#7a4a2a' : '#a86d3c', [-0.6 + Math.cos(i * 2.4) * 0.35, floorY + 0.45, -1.9 + Math.sin(i * 2.4) * 0.3]);
  b.add(new T.CylinderGeometry(0.36, 0.36, 1.5, 8), '#bfe6fa', [-3.3, floorY + 4.6, D + 0.35]).add(new T.CylinderGeometry(0.38, 0.38, 0.3, 8), '#e2574c', [-3.3, floorY + 3.7, D + 0.35]);
  bar(-3.3, floorY + 3.3, D + 0.45, 0.6, 0.06, [0.3, 0, 0]);
  // a previous tenant
  b.add(ico(0.27, 1), '#f7f0dc', [-2.7, floorY + 0.22, -0.9], [1, 0.9, 1]).add(ico(0.14, 0), '#f7f0dc', [-2.62, floorY + 0.08, -0.65], [1.1, 0.7, 1]);
  for (const s of [-1, 1]) b.add(ico(0.075, 0), '#2a1a1c', [-2.62 + s * 0.12, floorY + 0.25, -0.66]);
  for (let i = 0; i < 3; i++) b.add(new T.TorusGeometry(0.24, 0.035, 3, 7, Math.PI), '#f7f0dc', [-3.3 - i * 0.22, floorY, -0.9], 1, [0, Math.PI / 2, 0]);
  return b.mesh();
}

export function makeGates(y) {
  const b = new Builder(), gold = '#ffcf4d', deep = '#e0a52c', white = '#fffaf0', z = -7;
  for (const s of [-1, 1]) {
    b.add(new T.CylinderGeometry(0.75, 0.85, 10, 9), white, [s * 5.4, y + 4, z], 1, [0, 0, 0], 0.03).add(new T.CylinderGeometry(1.1, 0.8, 0.8, 9), gold, [s * 5.4, y + 9.2, z]).add(ico(0.85, 1), gold, [s * 5.4, y + 10.3, z]);
    for (let i = 0; i < 6; i++) { // doors, half open
      const k = i / 5, x = s * (4.5 - k * 2.6), h = 6 + k * 2, zz = z + k * 1.4;
      b.add(new T.CylinderGeometry(0.09, 0.09, h, 5), i % 2 ? deep : gold, [x, y - 0.8 + h / 2, zz]).add(new T.ConeGeometry(0.2, 0.5, 5), gold, [x, y - 0.6 + h, zz]);
    }
    for (const h of [0.3, 4.4]) b.add(new T.CylinderGeometry(0.1, 0.1, 3, 5), gold, [s * 3.2, y + h, z + 0.7], 1, [0, s * 0.5, Math.PI / 2]);
    b.add(new T.TorusGeometry(0.7, 0.09, 4, 12), gold, [s * 3.2, y + 2.4, z + 0.75], 1, [0, s * 0.5, 0]);
  }
  for (let i = 0; i < 9; i++) b.add(ico(1.6, 1), '#ffffff', [i * 2.6 - 10.4, y - 1.6 - (i % 2) * 0.5, z + 0.6 - (i % 3)], [1.3, 0.75, 0.9]);
  return b.mesh();
}

export function columnGeometry() {
  return new Builder().add(new T.CylinderGeometry(0.4, 0.4, STALK - 0.1, 9), '#fff8ec', [0, 0, 0], 1, [0, 0, 0], 0.05)
    .add(new T.CylinderGeometry(0.52, 0.52, 0.22, 9), '#ffcf4d', [0, STALK / 2, 0]).geometry();
}
export function caneGeometry() {
  const b = new Builder();
  for (let i = 0; i < 4; i++) b.add(new T.CylinderGeometry(0.4, 0.4, STALK / 4, 8), i % 2 ? '#ffffff' : '#ff3d8b', [0, (i - 1.5) * STALK / 4, 0], 1, [0, i * 0.4, 0]);
  return b.geometry();
}
export function pencilGeometry() {
  return new Builder().add(new T.CylinderGeometry(0.42, 0.42, STALK - 0.05, 6), '#f5b82e', [0, 0, 0], 1, [0, 0, 0], 0.08)
    .add(new T.CylinderGeometry(0.435, 0.435, 0.1, 6), '#c98a14', [0, STALK / 2, 0]).geometry();
}

// ---- odd things above heaven -----------------------------------------------
const cube = new T.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);   // unit block
export function makeEyeball(r = 1) { // looks along +z
  return new Builder().add(ico(r, 2), '#fffdf4').add(ico(r * 0.56), '#37b36b', [0, 0, r * 0.62], [1, 1, 0.75]).add(ico(r * 0.32), '#1d1420', [0, 0, r * 0.93], [1, 1, 0.5])
    .add(ico(r * 0.1, 0), '#ffffff', [r * 0.17, r * 0.2, r * 1.03]).mesh();
}
export const LOST_THINGS = [
  () => new Builder().add(disc(0.9, 0.18, 14), '#e8b93a', [0, 0, 0], 1, FLAT).add(disc(0.7, 0.24, 14), '#ffd766', [0, 0, 0], 1, FLAT).add(cube, '#c8922a', [0, 0, 0.13], [0.2, 0.8, 0.1]).mesh(),
  () => { const b = new Builder().add(cube, '#e23d3d', [0, 0, 0], [2, 0.9, 1.1]); for (const x of [-0.55, 0.55]) for (const z of [-0.28, 0.28]) b.add(new T.CylinderGeometry(0.2, 0.2, 0.25, 8), '#f05a50', [x, 0.55, z]); return b.mesh(); },
  () => { const b = new Builder(); for (let i = 0; i < 6; i++) b.add(new T.CylinderGeometry(0.42, 0.42, 0.34, 8), i % 2 ? '#ffffff' : '#4b8fe0', [0, 0.9 - i * 0.33, 0]); return b.add(ico(0.55), '#4b8fe0', [0.35, -1.1, 0], [1.6, 0.75, 0.8]).add(ico(0.3), '#ffffff', [1.05, -1.1, 0], [0.9, 1, 1.2]).mesh(); },
  () => { const b = new Builder().add(disc(0.8, 0.2, 12), '#37b6a6', [0, 0, 0], 1, FLAT); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(disc(0.11, 0.24, 6), '#15554d', [x * 0.22, y * 0.22, 0], 1, FLAT); return b.mesh(); },
  () => new Builder().add(new T.CylinderGeometry(0.3, 0.3, 1.8, 8), '#8d5bd1').add(new T.ConeGeometry(0.28, 0.6, 8), '#6f3fb5', [0, 1.15, 0]).add(new T.CylinderGeometry(0.32, 0.32, 1, 8), '#efe3ff', [0, -0.1, 0]).mesh(),
];

const SKIN = '#f6bd96', SKIN2 = '#eaa57d';
// Whoever runs heaven wears sandals. Toes point to +x, origin near the toes.
export function makeFoot() {
  const b = new Builder().add(ico(1), SKIN, [-1.9, 0, 0], [2.2, 0.75, 0.95]).add(ico(0.9), SKIN2, [-3.5, 0.15, 0], [0.95, 0.95, 0.9])
    .add(new T.CylinderGeometry(0.62, 0.7, 3, 8), SKIN, [-3.5, 1.9, 0]).add(new T.CylinderGeometry(1, 1.9, 6, 9), '#ffffff', [-3.5, 5.4, 0], 1, [0, 0, 0], 0.04).add(new T.TorusGeometry(1.75, 0.13, 4, 10), '#ffcf4d', [-3.5, 2.6, 0], 1, FLAT)
    .add(ico(1), '#a9693a', [-2.1, -0.72, 0], [2.7, 0.2, 1.1]);
  for (let i = 0; i < 5; i++) b.add(ico(0.36 - i * 0.035), SKIN, [0.05 - i * 0.14, -0.15, 0.62 - i * 0.32], [1.2, 1, 1]);
  for (const x of [-0.8, -1.9]) b.add(new T.TorusGeometry(0.86, 0.13, 4, 10), '#a9693a', [x, -0.1, 0], [1, 0.92, 1], [0, Math.PI / 2, 0]);
  return b.mesh();
}

// A child's hand reaching down. The hamster is held at the origin.
export function makeHand() {
  const root = new T.Group(), b = new Builder().add(ico(1.7), SKIN, [0, 3.7, -0.6], [1.15, 1.1, 0.7]).add(new T.CylinderGeometry(0.95, 1.05, 2.4, 8), SKIN2, [0, 6, -0.6]);
  for (let i = 0; i < 9; i++) b.add(new T.CylinderGeometry(1.6 + i * 0.05, 1.55 + i * 0.05, 1.1, 9), i % 2 ? '#ffffff' : '#3f7fd6', [0, 7.4 + i * 1.1, -0.6]);
  root.add(b.mesh());
  const finger = (x, z, len, side) => { // curls in when rotated
    const f = new Builder().add(new T.CylinderGeometry(0.42, 0.38, len, 7), SKIN, [0, -len / 2, 0]).add(ico(0.43), SKIN2, [0, -len, 0]).add(new T.CylinderGeometry(0.36, 0.3, len * 0.6, 7), SKIN, [-side * 0.3, -len * 1.25, 0], 1, [0, 0, -side * 0.45])
      .add(ico(0.33), SKIN2, [-side * 0.55, -len * 1.55, 0]).mesh();
    f.position.set(x, 3.2, z); f.userData.side = side;
    root.add(f);
    return f;
  };
  const fingers = [finger(-1.25, -0.9, 1.9, -1), finger(-1.4, -0.2, 2.1, -1), finger(-1.25, 0.5, 1.9, -1), finger(1.45, 0.3, 1.75, 1)];
  return { root, grip: k => fingers.forEach(f => (f.rotation.z = f.userData.side * (0.55 * (1 - k)))) };
}

export function postGeometry() {
  return new Builder().add(new T.CylinderGeometry(0.2, 0.2, STALK, 7), '#c3cad6').add(new T.CylinderGeometry(0.3, 0.3, 0.2, 7), '#8f98a8', [0, STALK / 2, 0]).geometry();
}

export function makeMeadow(groundY) {
  const b = new Builder();
  const hill = (x, z, w, h, d, col) => b.add(ico(1, 2), col, [x, groundY - 0.3, z], [w, h, d], [0, x, 0], 0.05);
  b.add(new T.CylinderGeometry(60, 60, 3, 40), '#7cc552', [0, groundY - 1.5, -30], 1, [0, 0, 0], 0.04);
  hill(-15, -20, 14, 6.5, 6, '#5fb35a'); hill(14, -24, 17, 8.5, 6, '#4fa562'); hill(1, -34, 22, 9.5, 6, '#418f69');
  hill(-6, -9, 5, 1.6, 3, '#8fd45b'); hill(7, -8, 5, 1.3, 3, '#86cc55');
  const tree = (x, z, s) => b.add(new T.CylinderGeometry(0.14, 0.22, 1.4, 5), '#8a5836', [x, groundY + 0.6 * s, z], s)
    .add(ico(0.95), '#3f9b50', [x, groundY + 1.9 * s, z], s, [0, x, 0], 0.07).add(ico(0.65), '#57b257', [x + 0.4 * s, groundY + 2.6 * s, z + 0.2], s, [0, z, 0], 0.07);
  for (const [x, z, s] of [[-2.8, -7, 1], [3.4, -8, 1.25], [-8.5, -6, 1.4], [9.5, -7, 1.6], [-12, -9, 1.8], [14, -10, 1.8], [0.4, -13, 1.1]]) tree(x, z, s);
  const petals = ['#ff7d8f', '#ffd447', '#ffffff', '#c79bff'];
  for (let i = 0; i < 46; i++) {
    const x = ((i * 7.31) % 26) - 13, z = -4 + ((i * 3.77) % 6), s = 0.7 + (i % 4) * 0.12;
    if (Math.abs(x) < 5.8) continue;   // the cage stands here
    b.add(new T.CylinderGeometry(0.03, 0.03, 0.5, 3), '#3f9b50', [x, groundY + 0.2, z], s)
     .add(ico(0.16, 0), petals[i % 4], [x, groundY + 0.48 * s, z], [s, s * 0.6, s], [0.5, i, 0]).add(ico(0.07, 0), '#ffb020', [x, groundY + 0.55 * s, z + 0.1], s);
  }
  return b.mesh();
}

export function makeMoon() {
  const b = new Builder().add(ico(3.4, 2), '#fdf0c8', [0, 0, 0], 1, [0, 0, 0], 0.03);
  for (const [x, y, s] of [[-1.2, 0.9, 0.7], [1, -0.4, 0.95], [-0.5, -1.6, 0.5], [1.4, 1.5, 0.4]])
    b.add(disc(s, 0.1, 9), '#e5cf9c', [x, y, Math.sqrt(11.2 - x * x - y * y)], 1, [Math.PI / 2 - y * 0.3, 0, -x * 0.3]);
  return b.mesh();
}
