// Draws a Game with Three.js. Reads the rules' state, never changes it.
import * as T from './vendor/three.min.js';
import { RULES, START, TOP, HEAVEN, SNACK, SOFA, cageTop } from './rules.js';
import { toon, isChristmas, FURS, BLOOD, makeHamster, makeGhost, makePuddle, makeCircle, juiceOf, cloudGeometry, bambooGeometry, leafGeometry, columnGeometry, postGeometry, STALK, caneGeometry, pencilGeometry, makeEyeball, LOST_THINGS, makeFoot, makeHand, makeMeadow, makeCage, makeGates, makeMoon } from './models.js';

const FOV = 38, DOTS = 11, BITS = 90;
const TAN = Math.tan((FOV / 2) * Math.PI / 180);
const WALLS = ['posts', 'columns', 'bamboo', 'canes', 'pencils'];
const NONE = new T.Matrix4().makeScale(0, 0, 0);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Sky by height: [metres, top, bottom, light, bamboo, cloud]
const SKY = [
  [0, '#4fc3e8', '#fdf3c4', '#ffffff', '#86c440', '#ffffff'],
  [30, '#3f9fe6', '#ffe0b8', '#fff3df', '#79bd4e', '#ffffff'],
  [62, '#7a62c9', '#ff9d7a', '#ffd2b0', '#8aa548', '#ffd9c9'],
  [95, '#2c2a78', '#d2609a', '#e6b6e6', '#54847a', '#c39ad8'],
  [118, '#0d1038', '#3b3a92', '#b9c4ff', '#3d6c86', '#6d70b8'],
  [138, '#0d1038', '#3b3a92', '#b9c4ff', '#3d6c86', '#6d70b8'],
  [152, '#f7b95c', '#fff6dc', '#fff1d6', '#c9d38a', '#ffffff'],
  [196, '#f7b95c', '#fff6dc', '#fff1d6', '#c9d38a', '#ffffff'],
  [205, '#4b1275', '#a6e23c', '#f6ffe0', '#c9d38a', '#ff8fd6'],
  [234, '#4b1275', '#a6e23c', '#f6ffe0', '#c9d38a', '#ff8fd6'],
  [245, '#241615', '#7a5238', '#ffdcb0', '#c9d38a', '#8f827c'],
].map(([h, ...c]) => [h, ...c.map(x => new T.Color(x))]);

export class View {
  constructor(canvas) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true });
    this.gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.scene = new T.Scene();
    this.scene.fog = new T.Fog('#ffffff', 30, 75);
    this.cam = new T.PerspectiveCamera(FOV, 1, 1, 140);
    this.hemi = new T.HemisphereLight('#ffffff', '#a58f9c', 1.9);
    this.sun = new T.DirectionalLight('#ffffff', 2.1);
    this.sun.position.set(-5, 8, 9);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.colors = [1, 2, 3, 4, 5].map(() => new T.Color());
    this.o = new T.Object3D();
    this.addSky(); this.addScenery(); this.addEffects();
    this.puddles = [];               // stains stay for the whole visit
    this.reset(0);
  }

  addSky() {
    const mat = new T.ShaderMaterial({
      uniforms: { top: { value: this.colors[0] }, low: { value: this.colors[1] } }, depthTest: false, depthWrite: false, fog: false,
      vertexShader: 'varying float v; void main(){ v = uv.y; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: 'uniform vec3 top, low; varying float v; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(0., .95, v)), 1.);\n#include <colorspace_fragment>\n}',
    });
    const sky = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
    sky.frustumCulled = false; sky.renderOrder = -10;
    this.scene.add(sky);
  }

  addScenery() {
    this.scene.add(this.meadow = makeMeadow(RULES.groundY - 1));
    this.cages = [makeCage(RULES.groundY, cageTop(0) + START), makeCage(RULES.groundY, cageTop(1) + START, '#3f6fd9')];
    this.scene.add(...this.cages, this.gates = makeGates(HEAVEN + START + 5));
    this.moon = makeMoon(); this.moon.material = toon.clone(); this.moon.material.fog = false;
    this.scene.add(this.moon);

    const n = 220, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([((i * 0.6180339) % 1 - 0.5) * 110, ((i * 0.7548777) % 1 - 0.5) * 62, -45], i * 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
    this.stars = new T.Points(g, new T.PointsMaterial({ color: '#fff6d8', size: 0.32, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.scene.add(this.stars);

    this.cloudMat = new T.MeshLambertMaterial({ flatShading: true });
    this.clouds = Array.from({ length: 15 }, (_, i) => {
      const m = new T.Mesh(i ? this.clouds0 : (this.clouds0 = cloudGeometry()), this.cloudMat);
      m.userData = { x: ((i * 0.618) % 1 - 0.5) * 36, slot: i, drift: 0.12 + (i % 4) * 0.06 };
      m.position.z = -5 - (i % 5) * 3.2;
      m.scale.setScalar(0.65 + (i % 3) * 0.3);
      this.scene.add(m);
      return m;
    });

    // Bamboo: the two front stalks are the walls, the others are depth.
    const X = RULES.wall + 0.38;
    this.stalks = [[-X, 0, 1], [X, 0, 1], [-X - 1.9, -2.5, 1.1], [X + 2.1, -3, 1.05], [-X - 4, -1.5, 1.2], [X + 4.2, -1.6, 1.15], [-X - 6.6, -4, 1.3], [X + 6.8, -4, 1.3], [-X - 9.4, -2, 1.2], [X + 9.2, -2, 1.2]];
    this.sections = 14;
    const count = this.stalks.length * this.sections;
    this.bambooMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.leafMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.bamboo = new T.InstancedMesh(bambooGeometry(), this.bambooMat, count);
    this.leaves = new T.InstancedMesh(leafGeometry(), this.leafMat, count);
    this.columns = new T.InstancedMesh(columnGeometry(), toon, count);
    this.posts = new T.InstancedMesh(postGeometry(), toon, count);
    this.canes = new T.InstancedMesh(caneGeometry(), toon, count);
    this.pencils = new T.InstancedMesh(pencilGeometry(), toon, count);
    for (const m of [this.bamboo, this.leaves, this.columns, this.posts, this.canes, this.pencils]) { m.frustumCulled = false; this.scene.add(m); }
    this.angels = Array.from({ length: 5 }, (_, i) => {
      const g = makeGhost();
      g.root.position.z = -3 - (i % 3) * 1.6; g.root.scale.setScalar(1.1);
      this.scene.add(g.root);
      return g;
    });
    this.ghost = makeGhost();
    this.scene.add(this.ghost.root);

    // Floating oddities, each at a fixed height.
    const place = (mesh, y, i, scale) => { mesh.position.set(Math.sin(i * 2.3 + 1) * 3.6, y + START, -3 - (i % 3) * 1.7); mesh.scale.setScalar(scale); this.scene.add(mesh); return mesh; };
    this.eyeballs = Array.from({ length: 9 }, (_, i) => place(makeEyeball(), SNACK + 5 + i * 4.6, i, 0.7 + (i % 3) * 0.35));
    this.lostThings = Array.from({ length: 10 }, (_, i) => place(LOST_THINGS[i % LOST_THINGS.length](), SOFA + 5 + i * 5, i, 0.9 + (i % 2) * 0.3));
    this.foot = makeFoot(); this.hand = makeHand();
    this.scene.add(this.foot, this.hand.root);
    this.sway = [0, 0];

    const ribbon = new T.Mesh(new T.PlaneGeometry(RULES.wall * 2, 0.1), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }));
    ribbon.position.z = -0.9;
    this.scene.add(this.ribbon = ribbon);
  }

  addEffects() {
    this.dots = new T.InstancedMesh(new T.IcosahedronGeometry(0.11, 1), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }), DOTS);
    this.bitMesh = new T.InstancedMesh(new T.TetrahedronGeometry(0.17), new T.MeshLambertMaterial({ flatShading: true }), BITS);
    this.dots.frustumCulled = this.bitMesh.frustumCulled = false;
    this.bits = Array.from({ length: BITS }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, s: 1 }));
    this.nextBit = 0;
    const white = new T.Color('#fff');
    for (let i = 0; i < BITS; i++) this.bitMesh.setColorAt(i, white);
    this.scene.add(this.dots, this.bitMesh);
  }

  reset(fur) {
    if (this.ham) { this.scene.remove(this.ham.root); this.ham.root.traverse(o => o.geometry?.dispose()); }
    this.ham = makeHamster(FURS[fur % FURS.length]);
    this.scene.add(this.ham.root);
    for (const g of [this.ghost, ...this.angels]) g.cap.visible = isChristmas();
    this.ghost.root.visible = false; this.deadFor = 0; this.shake = 0;
    this.circles?.forEach(v => { this.scene.remove(v.root); v.dispose(); });
    this.circles = new Map();
    this.squash = 0; this.squashV = 0; this.tilt = 0; this.yaw = 0; this.trail = 0;
    this.bits.forEach(b => (b.life = 0));
  }

  // Returns how many world units tall the screen is at the gameplay plane.
  resize(w, h) {
    this.gl.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.viewH = Math.max(17, (RULES.wall * 2 + 0.9) / this.cam.aspect);
    this.cam.position.z = this.viewH / 2 / TAN;
    this.scene.fog.near = this.cam.position.z + 6; this.scene.fog.far = this.cam.position.z + 48;
    return this.viewH;
  }

  burst(x, y, color, n, power) {
    const c = new T.Color(color);
    for (let i = 0; i < n; i++) {
      const k = this.nextBit++ % BITS, a = Math.random() * 6.28, v = power * (0.4 + Math.random());
      Object.assign(this.bits[k], { life: 0.5 + Math.random() * 0.4, x, y, z: 0.4 * Math.random(), vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, s: 0.5 + Math.random() * 0.8 });
      this.bitMesh.setColorAt(k, c);
    }
    this.bitMesh.instanceColor.needsUpdate = true;
  }

  react(e, game) {
    const h = game.h, c = game.circles.find(k => k.id === e.circle);
    if (e.type === 'land') { this.squashV = -7 - e.speed * 0.25; this.burst(h.x - Math.cos(h.angle) * 0.5, h.y - Math.sin(h.angle) * 0.5, juiceOf(c), 12, 3); }
    if (e.type === 'launch') { this.squashV = 8; if (c) this.burst(h.x, h.y, juiceOf(c), 6 + e.power * 14, 2 + e.power * 3); }
    if (e.type === 'wall') { if (e.speed > 9) this.burst(h.x + e.side * 0.3, h.y, BLOOD, 5, 2.5); this.sway[e.side < 0 ? 0 : 1] = 1; this.burst(h.x + e.side * 0.4, h.y, h.y < cageTop(game.lap) + START ? '#dfe5ee' : h.y > HEAVEN + START ? '#ffe9a8' : '#8fcf4a', 6, 2.5); }
    if (e.type === 'crumble') this.burst(h.x - Math.cos(h.angle), h.y - Math.sin(h.angle), '#d79a55', 36, 4);
    if (e.type === 'kicked') { this.shake = 0.8; this.squashV = -10; this.burst(h.x, h.y, '#fff3c4', 26, 5); }
    if (e.type === 'grabbed') { this.squashV = -6; this.shake = 0.3; }
    if (e.type === 'ride' && e.ride === 'bounce') { this.squashV = -16; this.shake = 0.35; this.burst(h.x, h.y - 0.3, '#eccb8f', 18, 3.5); }
    if (e.type === 'splat') {
      this.shake = 1;
      this.burst(h.x, h.y, BLOOD, 46, 5.5); this.burst(h.x, h.y, '#8d0c1e', 14, 3.5); this.burst(h.x, h.y, '#fff6e0', 7, 4.5);
      const p = makePuddle(this.puddles.length + h.x);
      p.position.set(h.x, RULES.groundY + 0.05 + this.puddles.length * 0.004, 0.25); p.userData = { age: 0, lap: game.lap };
      this.scene.add(p); this.puddles.push(p);
      if (this.puddles.length > 8) { const old = this.puddles.shift(); this.scene.remove(old); old.geometry.dispose(); }
    }
  }

  draw(game, dt, best) {
    const midY = game.camBottom + this.viewH / 2, t = game.time;
    this.shake *= 1 - ease(7, dt);
    this.cam.position.x = Math.sin(t * 70) * this.shake * 0.25;
    this.cam.position.y = midY + Math.cos(t * 83) * this.shake * 0.35;
    this.sun.position.y = midY + 8; this.sun.target.position.y = midY;
    this.drawSky(Math.max(0, game.camBottom + this.viewH * RULES.perchAt), midY, t, game);
    this.drawBamboo(midY, dt, t, game.lap);
    this.drawRide(game, t);
    this.drawCircles(game, dt, t);
    this.drawHamster(game, dt, t);
    this.drawDead(game, dt, t);
    this.drawDots(game);
    this.drawBits(dt);
    const local = best - game.lap * TOP;
    this.ribbon.visible = local > 3 && local < TOP;
    this.ribbon.position.y = local + START;
    this.gl.render(this.scene, this.cam);
  }

  drawSky(height, midY, t, game) {
    let i = 0;
    while (i < SKY.length - 2 && height > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], k = Math.min(1, Math.max(0, (height - a[0]) / (b[0] - a[0])));
    this.colors.forEach((c, n) => c.lerpColors(a[n + 1], b[n + 1], k));
    const [top, low, light, bamboo, cloud] = this.colors;
    this.scene.fog.color.lerpColors(low, top, 0.45);
    this.sun.color.copy(light); this.hemi.color.copy(light);
    this.bambooMat.color.copy(bamboo); this.leafMat.color.copy(bamboo).multiplyScalar(0.8); this.cloudMat.color.copy(cloud);
    this.meadow.visible = midY < 60;
    this.stars.position.y = midY; this.stars.material.opacity = Math.max(0, Math.min(1, (height - 65) / 40, (150 - height) / 10));
    this.moon.visible = height > 64 && height < 150;
    this.moon.position.set(3.4, midY + 17 - Math.min(13, (height - 64) * 0.2), -26);
    const near = o => (o.visible = Math.abs(o.position.y - midY) < this.viewH * 0.8);
    this.cages.forEach((c, i) => (c.visible = i === Math.min(game.lap, 1) && midY < 62));
    for (const e of this.eyeballs) if (near(e)) e.rotation.set(-Math.atan2(game.h.y - e.position.y, 7), Math.atan2(game.h.x - e.position.x, 7), 0);
    this.lostThings.forEach((o, i) => { if (near(o)) o.rotation.set(Math.sin(t * 0.4 + i) * 0.4, t * 0.3 + i, Math.sin(t * 0.3 + i * 2) * 0.6); });
    this.gates.visible = Math.abs(midY - HEAVEN - 12) < 40;
    this.angels.forEach((g, i) => {
      const y = HEAVEN + START + 11 + i * 7;
      g.root.position.y = y + Math.sin(t * 1.2 + i * 2) * 0.5;
      g.root.position.x = Math.sin(i * 2.6 + t * 0.25) * 3.4;
      g.root.rotation.y = Math.cos(i * 2.6 + t * 0.25) * 0.5;
      g.root.visible = Math.abs(y - midY) < this.viewH;
      if (g.root.visible) g.flap(t + i);
    });
    const span = 46;
    for (const m of this.clouds) {
      const u = m.userData, far = 1 + m.position.z * -0.045, y0 = (u.slot / this.clouds.length) * span + 1.5;
      m.position.y = midY + ((((y0 - midY / far) % span) + span) % span) - span / 2;
      if (midY < 14 && m.position.y < 4) m.position.y += span;     // keep them off the meadow
      m.position.x = ((((u.x + t * u.drift) % 40) + 60) % 40) - 20;
    }
  }

  drawBamboo(midY, dt, t, lap) {
    const o = this.o, first = Math.floor((midY - (this.sections * STALK) / 2) / STALK);
    this.sway = this.sway.map(s => s * (1 - ease(5, dt)));
    let k = 0;
    this.stalks.forEach(([x, z, s], j) => {
      const push = j < 2 ? this.sway[j] * Math.sin(t * 38) * 0.14 : 0;
      for (let i = 0; i < this.sections; i++, k++) {
        const n = first + i, y = (n + 0.5) * STALK + (j * 0.83) % STALK, side = (n + j) % 2 ? 1 : -1, buried = y < RULES.groundY - STALK;
        // the walls change with the story: cage post, bamboo, heavenly column
        const kind = j < 2 && y < cageTop(lap) + START ? 'posts' : y > SOFA + START ? 'pencils' : y > SNACK + START ? 'canes' : y > HEAVEN + START ? 'columns' : 'bamboo';
        o.position.set(x + push, y, z); o.rotation.set(0, n * 1.3 + j, 0); o.scale.set(s, 1, s);
        o.updateMatrix();
        for (const m of WALLS) this[m].setMatrixAt(k, m === kind && !buried ? o.matrix : NONE);
        // front stalks only grow leaves outwards, to keep the play area clear
        const out = j < 2 ? (j ? 1 : -1) : side, show = !buried && kind === 'bamboo' && (n * 5 + j * 3) % 3 !== 0;
        o.position.set(x + push + out * 0.3, y + STALK / 2, z + 0.1);
        o.rotation.set(0, out < 0 ? Math.PI : 0, Math.sin(t * 1.3 + n + j) * 0.07); o.scale.setScalar(show ? s * 0.85 : 0);
        o.updateMatrix(); this.leaves.setMatrixAt(k, o.matrix);
      }
    });
    for (const m of WALLS) this[m].instanceMatrix.needsUpdate = true;
    this.leaves.instanceMatrix.needsUpdate = true;
  }

  // The foot that kicks you out of heaven, and the hand at the very top.
  drawRide(game, t) {
    const r = game.ride, h = game.h, foot = this.foot, hand = this.hand;
    foot.visible = r?.type === 'boot' && r.t < 2.5;
    if (foot.visible) {
      const s = r.x > 0 ? -1 : 1, wind = Math.min(1, r.t / 0.8), swing = Math.min(1, Math.max(0, (r.t - 1.55) / 0.15)), away = Math.max(0, r.t - 1.9) / 0.6;
      foot.scale.set(s, 1, 1);
      foot.position.set(r.x + s * (-9 * (1 - wind) ** 2 - 2.6 * (1 - swing) + 0.4 * swing - 11 * away * away), r.y - 1.1 + swing * 0.9 + Math.sin(t * 9) * 0.05, 0.5);
      foot.rotation.z = s * (-0.35 * wind * (1 - swing) + 0.55 * swing);
    }
    hand.root.visible = r?.type === 'hand' || r?.type === 'drop';
    if (!hand.root.visible) return;
    if (r.type === 'hand') {
      const down = 1 - (1 - Math.min(1, r.t / 0.85)) ** 3;
      hand.root.position.set(h.x, h.y + 18 * (1 - down), 0.1);
      hand.grip(Math.min(1, Math.max(0, (r.t - 0.85) / 0.18)));
    } else {
      hand.root.position.set(0, 9 + Math.max(0, r.t - 0.9) * 14, 0.1);
      hand.grip(1 - Math.min(1, Math.max(0, (r.t - 0.55) / 0.15)));
    }
  }

  drawCircles(game, dt, t) {
    const live = new Set();
    for (const c of game.circles) {
      if (c.dead) continue;
      live.add(c.id);
      let v = this.circles.get(c.id);
      if (!v) { this.circles.set(c.id, (v = makeCircle(c))); this.scene.add(v.root); }
      const worn = c.kind === 'cookie' ? 1 - c.life / c.lifeMax : 0, shake = worn > 0.5 ? (worn - 0.5) * 0.14 : 0;
      v.root.position.set(c.x + Math.sin(t * 61) * shake, c.y + Math.cos(t * 53) * shake, 0);
      v.wheel.rotation.z = c.rot;
      const on = c.id === game.h.on;
      v.arrow.material.opacity += ((on && !game.holding ? 0.95 : on ? 0.35 : c.id > game.h.on && game.state === 'perched' ? 0.6 : 0.25) - v.arrow.material.opacity) * ease(8, dt);
      if (v.cracks) { v.cracks.visible = worn > 0.2; v.cracks.scale.set(0.35 + worn * 0.65, 0.35 + worn * 0.65, 1); }
      for (const e of v.eyes) { e.rotation.set(-Math.atan2(game.h.y - c.y, 4), Math.atan2(game.h.x - c.x, 4) + 0.3, 0); e.scale.y = on && game.holding ? 0.35 : Math.sin(t * 0.9 + c.id * 2) > 0.985 ? 0.1 : 1; }
      v.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(t * 9) * 0.6));
    }
    for (const [id, v] of this.circles) if (!live.has(id)) { this.scene.remove(v.root); v.dispose(); this.circles.delete(id); }
  }

  drawHamster(game, dt, t) {
    const h = game.h, { root, ears, arms } = this.ham, c = game.circle(h.on);
    if (game.state === 'over') return;   // drawDead takes over
    this.ham.halo.visible = game.zone === 4;
    const flying = game.state !== 'perched', spin = c ? c.spin / RULES.spinMax : 0;
    // squash & stretch as a damped spring
    for (let n = 0; n < 2; n++) { this.squashV += (-260 * this.squash - 15 * this.squashV) * (dt / 2); this.squash += this.squashV * (dt / 2); }
    const s = 1 + Math.max(-0.45, Math.min(0.4, this.squash)) + (c ? Math.sin(t * 4) * 0.015 : 0);
    let up;
    if (c) { up = h.angle - Math.PI / 2; this.tilt = up; }
    else {
      up = h.vy > -2 ? Math.atan2(h.vy + 2, h.vx) - Math.PI / 2 : Math.sin(t * 11) * 0.25;
      if (game.state === 'falling' || game.ride?.type === 'boot' || game.ride?.type === 'bounce') up = t * 9;
      const d = Math.atan2(Math.sin(up - this.tilt), Math.cos(up - this.tilt));
      this.tilt += d * ease(12, dt);
    }
    const crouch = c ? -spin * 0.14 : 0;
    // in front of the circles while tumbling past them
    root.position.set(h.x, h.y, game.state === 'falling' || game.ride?.type === 'bounce' ? 1.2 : 0.12);
    root.rotation.set(0, 0, this.tilt + (c ? -c.dir * spin * 0.35 : 0));
    this.yaw += ((c ? c.dir * (0.25 + spin * 0.5) : Math.max(-0.7, Math.min(0.7, h.vx * 0.08))) - this.yaw) * ease(8, dt);
    this.ham.body.rotation.y = this.yaw;
    root.scale.set(1.12 / Math.sqrt(s + crouch), 1.12 * (s + crouch), 1.12 / Math.sqrt(s + crouch));
    root.translateY(-(1 - s - crouch) * 0.5);
    ears.forEach((e, i) => {
      const k = i ? 1 : -1;
      e.rotation.z = -k * 0.45 + (c ? c.dir * spin * 0.7 : 0) + (flying ? Math.sin(t * 24) * 0.18 : Math.sin(t * 1.7) * 0.04);
      e.position.x = k * 0.27 * Math.cos(this.yaw); e.position.z = -k * 0.27 * Math.sin(this.yaw);
    });
    arms.forEach((a, i) => {
      const k = i ? 1 : -1, want = flying ? k * (h.vy > 0 ? 2.75 : 2 + Math.sin(t * 26 + i * 2) * 0.7) : k * (0.3 + spin * 0.9);
      a.rotation.z += (want - a.rotation.z) * ease(16, dt);
      a.position.x = k * 0.36 * Math.cos(this.yaw) + 0.16 * Math.sin(this.yaw);
      a.position.z = -k * 0.36 * Math.sin(this.yaw) + 0.16 * Math.cos(this.yaw);
    });
    if (flying && (this.trail -= dt) < 0 && Math.hypot(h.vx, h.vy) > 7) {
      this.trail = 0.045;
      this.burst(h.x, h.y, '#ffffff', 1, 0.4);
    }
  }

  // Flattened hamster, spreading puddle, departing soul.
  drawDead(game, dt, t) {
    for (const p of this.puddles) { p.visible = p.userData.lap === game.lap; p.userData.age += dt; p.scale.setScalar(0.35 + 0.65 * ease(5, p.userData.age)); }
    if (game.state !== 'over') return;
    const { root, eyes, dead, halo, arms, ears, body } = this.ham, h = game.h, d = (this.deadFor += dt), hit = ease(28, d), wob = Math.sin(d * 34) * Math.exp(-d * 7) * 0.25;
    eyes.visible = halo.visible = false; dead.visible = true;
    body.rotation.y = 0;
    root.position.set(h.x, RULES.groundY + 0.42, 0.4);
    root.rotation.set(-0.95, 0, 0.12);
    root.scale.set(1.2 + 0.45 * hit + wob, 1.2 + 0.1 * hit - wob, 1.1 - 0.85 * hit);
    arms.forEach((a, i) => { const k = i ? 1 : -1; a.rotation.z = k * 1.9; a.position.set(k * 0.36, 0.06, 0.16); });
    ears.forEach((e, i) => { const k = i ? 1 : -1; e.rotation.z = -k * 0.8; e.position.set(k * 0.27, 0.55, 0); });
    const up = d - 0.45, g = this.ghost;
    g.root.visible = up > 0 && up < 9;
    if (g.root.visible) {
      const side = h.x > 0 ? -1 : 1, k = Math.min(1, up * 2);
      g.root.position.set(h.x + side * Math.sin(up * 1.6) * 0.8, RULES.groundY + 0.8 + up * 2.3, 0.9);
      g.root.rotation.set(0, Math.sin(up * 2) * 0.4, Math.sin(up * 1.6) * 0.15); g.root.scale.setScalar(k);
      g.flap(t);
    }
  }

  // Aim dots: long while you are learning, shorter the higher you get.
  drawDots(game) {
    const show = game.state === 'perched' && game.h.on >= 0 && game.circle(game.h.on).spin >= RULES.minSpinToLaunch;
    this.dots.visible = show;
    if (!show) return;
    const { vx, vy } = game.launchVelocity(), h = game.h, reach = lerp(0.075, 0.034, Math.min(1, h.on / 18)), edge = RULES.wall - 0.4, o = this.o;
    for (let i = 0; i < DOTS; i++) {
      const s = (i + 1.6) * reach;
      let x = h.x + vx * s;
      if (Math.abs(x) > edge) x = Math.sign(x) * (edge - (Math.abs(x) - edge) * RULES.wallBounce);
      o.position.set(x, h.y + vy * s - RULES.gravity * s * s / 2, 0.5);
      o.rotation.set(0, 0, 0); o.scale.setScalar(1.15 - i * 0.075); o.updateMatrix();
      this.dots.setMatrixAt(i, o.matrix);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }

  drawBits(dt) {
    const o = this.o;
    this.bits.forEach((b, i) => {
      b.life -= dt;
      b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      o.position.set(b.x, b.y, b.z + 0.5); o.rotation.set(b.life * 9, b.life * 7 + i, 0); o.scale.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 3) : 0);
      o.updateMatrix(); this.bitMesh.setMatrixAt(i, o.matrix);
    });
    this.bitMesh.instanceMatrix.needsUpdate = true;
  }
}
