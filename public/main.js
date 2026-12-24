import { Game, RULES } from './rules.js';
import { obituary, nameOf, bounceLine } from './story.js';
import { View } from './view.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), STEP = 1 / 120;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

const game = new Game(), sound = new Sound();
let best = Number(store.get('hamster-best')) || 0, bestAtStart = best, overAt = 0, lost = Number(store.get('hamster-lost')) || 0, cardTimer = 0, bannerTimer = 0, left = 0, finger = null, view;

try { view = new View($('stage')); } catch { $('hint').textContent = 'This browser can’t show 3D graphics, so the game can’t start here.'; }

function resize() { game.viewH = view.resize(innerWidth, innerHeight); }

function restart() {
  bestAtStart = best;
  clearTimeout(cardTimer); clearTimeout(bannerTimer);
  game.reset(); view.reset(lost); left = 0;
  $('fade').classList.remove('on');
  $('over').hidden = true;
  $('banner').classList.remove('on');
  $('gore').replaceChildren();
  show();
}

function show() {
  $('height').textContent = Math.max(0, Math.floor(game.height)) + ' m';
  $('best').textContent = best >= 1 ? 'Best ' + Math.floor(best) + ' m' : '';
}

function finish() {
  overAt = performance.now();
  const record = Math.floor(game.height) > Math.floor(bestAtStart);
  $('overName').textContent = nameOf(lost);
  $('overLine').textContent = obituary(game, record && bestAtStart >= 1);
  $('overHeight').textContent = Math.max(0, Math.floor(game.height)) + ' m';
  $('overBest').textContent = (record ? 'New best ' : 'Best ') + Math.floor(best) + ' m';
  lost++;
  $('overLost').textContent = lost === 1 ? '1 hamster lost' : lost + ' hamsters lost';
  store.set('hamster-best', String(best));
  store.set('hamster-lost', String(lost));
  splatterScreen();
  cardTimer = setTimeout(() => { $('over').hidden = false; document.body.classList.remove('running'); }, 1100);   // let the splat land first
}

// A few drops on the "camera", mostly near the edges.
function splatterScreen() {
  const NS = 'http://www.w3.org/2000/svg', svg = $('gore'), w = innerWidth, h = innerHeight;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  for (let i = 0; i < 9; i++) {
    const r = (0.02 + Math.random() * 0.05) * Math.min(w, h), side = i % 2, x = (side ? 0.74 : 0) * w + Math.random() * 0.26 * w, y = (0.12 + Math.random() * 0.7) * h, n = 11;
    const pts = Array.from({ length: n }, (_, k) => { const a = (k / n) * 6.283, d = r * (0.6 + Math.random() * 0.75); return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`; });
    const blob = document.createElementNS(NS, 'polygon'); blob.setAttribute('points', pts.join(' '));
    const drip = document.createElementNS(NS, 'rect');
    for (const [k, v] of Object.entries({ x: x - r * 0.14, y, width: r * 0.28, height: r * (2 + Math.random() * 3), rx: r * 0.14 })) drip.setAttribute(k, v);
    drip.style.transformOrigin = `${x}px ${y}px`;
    svg.append(blob, drip);
  }
}

function announce({ title, line }) {
  $('bannerTitle').textContent = title; $('bannerLine').textContent = line;
  $('banner').classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('banner').classList.remove('on'), 2600);
}

function press() {
  sound.start();
  if (game.state === 'over') { if (performance.now() - overAt > 700) restart(); return; }
  if (game.state === 'falling') return game.skipFall();
  document.body.classList.add('playing', 'running');
  game.press();
}

function frame(dt) {
  left += Math.min(dt, 0.05);
  while (left >= STEP) { game.step(STEP); left -= STEP; }
  for (const e of game.events.splice(0)) {
    view.react(e, game); sound.play(e);
    if (e.type === 'zone') announce(e.zone);
    if (e.type === 'ride') $('banner').classList.remove('on');
    if (e.type === 'ride' && e.ride === 'boot') announce({ title: 'Wait.', line: 'You still have a pulse. Out.' });
    if (e.type === 'ride' && e.ride === 'bounce') announce({ title: 'Boing!', line: bounceLine() });
    if (e.type === 'ride' && e.ride === 'hand') announce({ title: 'Gotcha!', line: 'You were never getting away.' });
    if (e.type === 'lap') announce({ title: 'Cage no. ' + (e.lap + 1), line: 'Bigger. Meaner. Home.' });
    if (e.type === 'fall') $('banner').classList.remove('on');
    if (e.type === 'splat') finish();
  }
  if (game.height > best) best = game.height;
  $('fade').classList.toggle('on', game.ride?.type === 'hand' && game.ride.t > game.ride.time - 0.45);
  const c = game.circle(game.h.on);
  sound.spin(game.holding && c ? c.spin / RULES.spinMax : 0);
  show();
  view.draw(game, dt, bestAtStart);
}

if (view) {
  view.reset(lost);
  $('tagline').textContent = nameOf(lost) + ' wants out. The only way is up.';
  resize();
  addEventListener('resize', resize);
  addEventListener('pointerdown', e => { if (e.target.closest('#mute') || finger !== null || e.button > 0) return; finger = e.pointerId; try { $('stage').setPointerCapture(finger); } catch {} press(); });
  addEventListener('pointerup', e => { if (e.pointerId === finger) { finger = null; game.release(); } });
  addEventListener('pointercancel', e => { if (e.pointerId === finger) { finger = null; game.cancel(); } });
  addEventListener('keydown', e => { if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) press(); } });
  addEventListener('keyup', e => { if (e.code === 'Space') game.release(); });
  addEventListener('blur', () => { finger = null; game.cancel(); });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  const setMute = on => { sound.mute(on); $('mute').setAttribute('aria-pressed', on); $('mute').setAttribute('aria-label', on ? 'Turn sound on' : 'Turn sound off'); store.set('hamster-muted', on ? '1' : ''); };
  setMute(store.get('hamster-muted') === '1');
  $('mute').onclick = () => setMute(!sound.muted);

  let last = performance.now();
  const loop = now => { frame((now - last) / 1000); last = now; requestAnimationFrame(loop); };
  if (window.HAMSTER_TEST) Object.assign(window.HAMSTER_TEST, { game, view, frame }); // the tests step the clock themselves
  else requestAnimationFrame(loop);
}
