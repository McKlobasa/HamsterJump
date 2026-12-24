// Pure game rules: no Three.js, no DOM. Everything you would tune lives in RULES.
export const RULES = {
  gravity: 16,
  spinAccel: 6.5,        // rad/s² while the screen is held
  spinMax: 7.5,          // rad/s
  spinBrake: 5,          // rad/s² when nobody is holding
  launchPerSpin: 2.45,   // launch speed (units/s) per rad/s of spin
  minSpinToLaunch: 1,    // shorter taps keep the hamster on, so a slip isn't fatal
  hamsterRadius: 0.5,
  catchMargin: 0.14,     // extra reach when grabbing a circle
  wall: 4.2,             // the bamboo stands at x = ±wall
  wallBounce: 0.8,
  groundY: -3.4,
  safeFall: 10,          // metres: falls that start lower than this bounce back to the first circle
  perchAt: 0.27,         // where the current circle rests on screen, from the bottom
};

// The story, in metres climbed. World y = metres + START.
export const START = 2;
// A lap runs from the cage to the hand, then starts again in a bigger, harder cage.
export const TOP = 285, BOOT_AT = 190;
export const cageTop = lap => (lap ? 34 : 18);
export const ZONES = [
  { id: 'out', title: 'You’re out!', line: 'Don’t look down.' },
  { at: 60, id: 'high', title: 'Way too high', line: 'Hamsters bounce, right?' },
  { at: 105, id: 'space', title: 'Running out of air', line: 'Nobody can hear you squeak.' },
  { at: 150, id: 'heaven', title: 'Heaven', line: 'You’re early.' },
  { at: 195, id: 'snack', title: 'Snack dimension', line: 'The fruit is looking at you.' },
  { at: 240, id: 'sofa', title: 'Under the sofa', line: 'So this is where everything goes.' },
];
export const HEAVEN = 150, SNACK = 195, SOFA = 240;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Game {
  constructor(seed = Date.now()) { this.viewH = 17; this.reset(seed); }

  reset(seed = Date.now(), lap = 0) {
    this.seed = seed >>> 0;
    this.time = 0;
    this.height = lap * TOP;         // best metres this run, all laps together
    this.events = [];
    this.nextIndex = 0;
    this.startLap(lap);
  }

  startLap(lap) {
    this.lap = lap;
    this.reach = 0;                  // best metres within this lap
    this.state = 'perched';          // perched | flying | riding | falling | over
    this.holding = false;
    this.booted = false;
    this.ride = null;                // scripted moments: boot, hand, drop, bounce
    this.zone = 0;                   // how many ZONES have been reached
    this.fall = null;
    this.circles = [];
    this.lapIndex = 0;
    this.camBottom = -this.viewH * RULES.perchAt;
    this.h = { x: 0, y: 0, vx: 0, vy: 0, angle: Math.PI / 2, on: -1, from: -1, air: 0, peak: 0 };
    this.fillCircles();
    this.h.on = this.circles[0].id;
    this.placeOnRim();
  }

  // Jump straight to a height within the lap (used by test/shots.mjs).
  startAt(metres) {
    while (this.circles.at(-1).y < metres) this.addCircle();
    const c = this.circles.at(-1);
    Object.assign(this.h, { on: c.id, angle: Math.PI / 2 });
    this.placeOnRim();
    this.camBottom = c.y - this.viewH * RULES.perchAt;
    this.reach = this.h.y - START;
    this.height = this.lap * TOP + this.reach;
    while (this.zone < ZONES.length && this.reach >= this.zoneAt(this.zone) + 6) this.zone++;
    this.booted = metres >= SNACK;
    this.fillCircles();
  }

  zoneAt(i) { return ZONES[i].at ?? cageTop(this.lap); }

  random() { // mulberry32
    let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---- level ---------------------------------------------------------------
  fillCircles() {
    while (!this.circles.length || (this.circles.at(-1).y < this.camBottom + this.viewH * 2 && this.circles.at(-1).y < TOP + 4)) this.addCircle();
  }

  addCircle() {
    const i = this.lapIndex++, prev = this.circles.at(-1), rnd = () => this.random();
    // later laps start half as hard again and end beyond the first lap's hardest
    const hard = clamp((i - 2) / 40 + Math.min(this.lap, 2) * 0.4, 0, 1 + Math.min(this.lap, 3) * 0.12);
    const c = { id: this.nextIndex++, x: 0, y: 0, r: 1.5, dir: rnd() < 0.5 ? 1 : -1, kind: 'fruit', skin: Math.floor(rnd() * 5),
                rot: rnd() * 6, spin: 0, baseX: 0, amp: 0, rate: 0, phase: 0, life: Infinity, lifeMax: Infinity, dead: false };
    if (prev) {
      if (c.skin === prev.skin) c.skin = (c.skin + 1 + Math.floor(rnd() * 4)) % 5;   // never the same fruit twice running
      c.r = lerp(1.45, 0.9, hard) + rnd() * 0.15;
      c.y = prev.y + lerp(4.1, 5.8, hard) + rnd() * 0.6;
      const reach = RULES.wall - c.r - 0.35;
      for (let tries = 0; tries < 12; tries++) {
        c.x = lerp(-reach, reach, rnd());
        if (Math.abs(c.x - prev.baseX) > 1.2) break;
      }
      const roll = rnd();
      if (i >= (this.lap ? 3 : 8) && roll < lerp(0.15, 0.4, hard)) {
        c.kind = 'moving';
        c.amp = lerp(0.8, 1.7, rnd());
        c.x = clamp(c.x, -reach + c.amp, reach - c.amp);
        c.rate = lerp(0.8, 1.3, hard);
        c.phase = rnd() * 6;
      } else if (i >= (this.lap ? 3 : 5) && roll > lerp(0.85, 0.65, hard)) {
        c.kind = 'cookie';
        c.life = c.lifeMax = lerp(7, 4.5, hard);
      }
    }
    c.baseX = c.x;
    this.circles.push(c);
  }

  circle(id) { return this.circles.find(c => c.id === id); }

  // ---- input ---------------------------------------------------------------
  press() {
    if (this.state !== 'perched') return;
    this.holding = true;
    this.events.push({ type: 'press' });
  }

  release() {
    if (!this.holding) return;
    this.holding = false;
    const c = this.circle(this.h.on);
    if (this.state === 'perched' && c.spin >= RULES.minSpinToLaunch) this.launch(c);
  }

  // Finger lost without a real release (incoming call, tab switch): just slow down.
  cancel() { this.holding = false; }

  // Velocity the hamster would leave with right now.
  launchVelocity(c = this.circle(this.h.on)) {
    const v = c.spin * RULES.launchPerSpin;
    return { vx: -Math.sin(this.h.angle) * v * c.dir, vy: Math.cos(this.h.angle) * v * c.dir };
  }

  launch(c) {
    Object.assign(this.h, this.launchVelocity(c), { on: -1, from: c.id, air: 0, peak: this.h.y });
    this.state = 'flying';
    this.events.push({ type: 'launch', power: c.spin / RULES.spinMax, circle: c.id });
  }

  // ---- simulation ----------------------------------------------------------
  placeOnRim() {
    const c = this.circle(this.h.on), d = c.r + RULES.hamsterRadius;
    this.h.x = c.x + Math.cos(this.h.angle) * d;
    this.h.y = c.y + Math.sin(this.h.angle) * d;
  }

  step(dt) {
    this.time += dt;
    const R = RULES, h = this.h;
    for (const c of this.circles) {
      const held = this.holding && c.id === h.on;
      c.spin = held ? Math.min(R.spinMax, c.spin + R.spinAccel * dt) : Math.max(0, c.spin - R.spinBrake * dt);
      c.rot += c.spin * c.dir * dt;
      if (c.amp) c.x = c.baseX + Math.sin(this.time * c.rate + c.phase) * c.amp;
    }

    if (this.state === 'perched') {
      const c = this.circle(h.on);
      h.angle += c.spin * c.dir * dt;
      this.placeOnRim();
      if (c.kind === 'cookie' && (c.life -= dt) <= 0) {
        c.dead = true;
        this.events.push({ type: 'crumble', circle: c.id });
        this.holding = false;
        Object.assign(h, { vx: 0, vy: 0, on: -1, from: c.id, air: 0, peak: h.y });
        this.state = 'flying';
      }
    } else if (this.state === 'flying') {
      h.air += dt;
      h.vy -= R.gravity * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.peak = Math.max(h.peak, h.y);
      const edge = R.wall - R.hamsterRadius * 0.8;
      if (Math.abs(h.x) > edge && h.x * h.vx > 0) {
        h.x = Math.sign(h.x) * edge;
        h.vx *= -R.wallBounce;
        this.events.push({ type: 'wall', side: Math.sign(h.x), speed: Math.abs(h.vx) });
      }
      this.tryCatch();
    }

    if (this.state === 'perched' || this.state === 'flying' || this.ride?.type === 'boot') this.reach = Math.max(this.reach, h.y - START);
    this.height = Math.max(this.height, this.lap * TOP + this.reach);
    if (this.zone < ZONES.length && this.reach >= this.zoneAt(this.zone)) this.events.push({ type: 'zone', zone: ZONES[this.zone++] });
    this.moveCamera(dt);
    if (this.state === 'riding') this.stepRide(dt);
    else if (this.state === 'perched' && !this.booted && h.y - START >= BOOT_AT) this.startRide('boot', 2.8);
    else if ((this.state === 'perched' || this.state === 'flying') && h.y - START >= TOP) this.startRide('hand', 2.7);

    const floor = R.groundY + 0.4;
    if (this.state === 'flying') {
      if (h.y <= floor) this.hitFloor();
      else if (h.y < this.camBottom - 0.8) {   // missed: now watch the whole way down
        this.state = 'falling';
        this.fall = { from: h.y, t: 0, time: clamp(0.3 + Math.sqrt(h.y - floor) * 0.11, 0.3, 1.8) };
        this.events.push({ type: 'fall', time: this.fall.time });
      }
    } else if (this.state === 'falling') {
      const k = Math.min(1, (this.fall.t += dt) / this.fall.time);
      h.y = lerp(this.fall.from, floor, k * (0.45 + 0.55 * k));
      h.vy = -30;
      this.camBottom = clamp(h.y - this.viewH * 0.45, -this.viewH * R.perchAt, this.camBottom);
      if (k === 1) this.hitFloor();
    }
    this.fillCircles();
    // near the bottom nothing is thrown away, because a low fall leads back to the first circle
    if (this.camBottom > R.safeFall + START + 1) this.circles = this.circles.filter(c => c.id === h.on || (!c.dead && c.y > this.camBottom - 4));
  }

  // ---- scripted moments ------------------------------------------------------
  startRide(type, time) {
    this.holding = false;
    this.state = 'riding';
    this.ride = { type, time, t: 0, x: this.h.x, y: this.h.y, to: -1, acted: false };
    if (type === 'boot') {
      this.booted = true;
      const goal = Math.max(SNACK + START + 3, this.h.y + 7);
      while (this.circles.at(-1).y < goal) this.addCircle();
      this.ride.to = this.circles.find(c => c.y >= goal).id;
    }
    this.events.push({ type: 'ride', ride: type });
  }

  stepRide(dt) {
    const r = this.ride, h = this.h, land = c => {
      Object.assign(h, { on: c.id, angle: Math.PI / 2, vx: 0, vy: 0 });
      this.ride = null;
      this.state = 'perched';
      this.placeOnRim();
      this.events.push({ type: 'land', circle: c.id, speed: 14 });
    };
    r.t += dt;
    const act = when => { if (r.acted || r.t < when) return false; this.events.push({ type: r.type === 'boot' ? 'kicked' : 'grabbed' }); h.on = -1; return (r.acted = true); };

    if (r.type === 'boot') {           // a foot winds up, then kicks the hamster out of heaven
      if (h.on >= 0) this.placeOnRim();
      if (act(1.7)) { r.x = h.x; r.y = h.y; this.circles = this.circles.filter(c => c.y < r.y || c.id >= r.to); }
      if (!r.acted) return;
      const c = this.circle(r.to), k = Math.min(1, (r.t - 1.7) / (r.time - 1.7)), top = c.y + c.r + RULES.hamsterRadius;
      h.x = lerp(r.x, c.x, k); h.y = lerp(r.y, top, 1 - (1 - k) ** 2) + Math.sin(k * Math.PI) * 1.5; h.vy = 20;
      if (k === 1) land(c);
    } else if (r.type === 'hand') {    // grabbed, lifted away, dropped into the next cage
      h.vx = h.vy = 0;
      if (act(1)) { r.x = h.x; r.y = h.y; }
      if (r.acted) h.y = r.y + Math.max(0, (r.t - 1.2) / 1.5) ** 2 * 20;
      else if (h.on >= 0) this.placeOnRim();
      if (r.t >= r.time) {
        this.startLap(this.lap + 1);
        this.startRide('drop', 1.5);
        this.h.on = -1;
        this.events.push({ type: 'lap', lap: this.lap });
      }
    } else if (r.type === 'bounce') {  // up off the sawdust and back onto the first circle
      const c = this.circles[0], k = clamp((r.t - 0.1) / (r.time - 0.1), 0, 1), side = r.x < 0 ? -1 : 1, arc = Math.sin(k * Math.PI);
      h.x = lerp(r.x, c.x, k) + side * arc * Math.max(0, 3.4 - Math.abs(r.x)) * 0.9;   // swing around the circle, not through it
      h.y = lerp(r.y, c.y + c.r + RULES.hamsterRadius, k) + arc * 3.2;
      h.vy = 10;
      const base = -this.viewH * RULES.perchAt;
      this.camBottom += (base - this.camBottom) * (1 - Math.exp(-dt * 6));
      if (k === 1) land(c);
    } else {
      const c = this.circles[0], k = clamp((r.t - 0.7) / (r.time - 0.7), 0, 1);
      h.x = c.x; h.y = lerp(9, c.y + c.r + RULES.hamsterRadius, k * k); h.vy = -8;
      if (k === 1) land(c);
    }
  }

  hitFloor() {
    if (this.h.peak - START >= RULES.safeFall) return this.splat();
    this.h.y = RULES.groundY + 0.4;
    for (const c of this.circles) { c.dead = false; c.life = c.lifeMax; }   // crumbled cookies return, so the way up is whole
    this.startRide('bounce', 1);
  }

  splat() {
    this.state = 'over';
    this.h.y = RULES.groundY + 0.4;
    this.h.vx = this.h.vy = 0;
    this.events.push({ type: 'splat' });
  }

  skipFall() { if (this.state === 'falling') this.fall.t = this.fall.time; }

  tryCatch() {
    const R = RULES, h = this.h;
    for (const c of this.circles) {
      if (c.dead || (c.id === h.from && h.air < 0.25)) continue;
      const dx = h.x - c.x, dy = h.y - c.y;
      if (Math.hypot(dx, dy) > c.r + R.hamsterRadius + R.catchMargin) continue;
      h.angle = Math.atan2(dy, dx);
      h.on = c.id;
      this.state = 'perched';
      c.spin = 0;
      this.placeOnRim();
      this.events.push({ type: 'land', circle: c.id, speed: Math.hypot(h.vx, h.vy) });
      return;
    }
  }

  // Like Doodle Jump, the view only ever climbs.
  moveCamera(dt) {
    const h = this.h, c = this.circle(h.on);
    const want = this.state === 'perched' ? c.y - this.viewH * RULES.perchAt
               : this.state === 'flying' || (this.ride?.type === 'boot' && this.ride.acted) ? h.y - this.viewH * 0.58 : this.camBottom;
    if (want > this.camBottom) this.camBottom += (want - this.camBottom) * (1 - Math.exp(-dt * (this.state === 'flying' ? 9 : 4)));
  }
}
