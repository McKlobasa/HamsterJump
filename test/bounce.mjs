// Falls that start under RULES.safeFall metres bounce back to the first circle; higher ones end the run.
import assert from 'node:assert';
import { Game, RULES, START } from '../public/rules.js';
const DT = 1 / 120;
let low = 0, high = 0, nearest = 9;
for (const lap of [0, 1]) for (let seed = 1; seed <= 60; seed++) for (const metres of [0, 3, 6, 9.5, 9.99, 10.01, 14, 30]) {
  const g = new Game(seed); g.reset(seed, lap);
  while (g.circles.at(-1).y < metres + START) g.addCircle();
  // let go of nothing at this height, beside the circles so none catches the fall
  g.camBottom = Math.max(g.camBottom, metres + START - g.viewH * 0.58);
  const first = g.circles[0], count = g.circles.length;
  g.tryCatch = () => {};
  Object.assign(g.h, { x: ((seed * 7) % 38) / 10 * (seed % 2 ? 1 : -1), y: metres + START, vx: 0, vy: 0, on: -1, air: 0, peak: metres + START });
  g.state = 'flying';
  let bounced = false;
  for (let i = 0; i < 2400 && g.state !== 'over' && g.state !== 'perched'; i++) {
    g.step(DT);
    if (g.ride?.type === 'bounce') { bounced = true; assert(Math.abs(g.h.x) < RULES.wall - 0.2, 'inside the walls'); if (g.h.y < first.y + 1) nearest = Math.min(nearest, Math.hypot(g.h.x - first.x, g.h.y - first.y)); }
  }
  if (metres < RULES.safeFall) {
    low++;
    assert(bounced && g.state === 'perched' && g.h.on === first.id, `seed ${seed}, ${metres} m should bounce, got ${g.state}`);
    assert(g.circles.length >= count && g.circles.every(c => !c.dead), 'the way up is still there');
    for (let i = 0; i < 240; i++) g.step(DT);
    assert(Math.abs(g.camBottom + g.viewH * RULES.perchAt) < 0.3, 'camera is back at the bottom');
  } else { high++; assert(!bounced && g.state === 'over', `seed ${seed}, ${metres} m should splat`); }
}
// Full power from the first circle, let go anywhere, must never end the run.
for (let seed = 1; seed <= 20; seed++) for (let a = 0; a < 6.28; a += 0.2) {
  const g = new Game(seed), c = g.circles[0]; g.h.angle = a; g.placeOnRim(); c.spin = RULES.spinMax; g.launch(c);
  for (let i = 0; i < 2400 && g.state !== 'perched'; i++) { g.step(DT); assert.notEqual(g.state, 'over'); }
}
console.log(`ok: ${low} low falls bounced, ${high} high falls ended the run, closest pass to the first circle ${nearest.toFixed(2)}`);
