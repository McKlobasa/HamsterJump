// Santa caps: on every hamster on 25 December by the player's own clock, and on no other day. Saves pictures to <outdir>.
import assert from 'node:assert'; import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
const root = new URL('../public/', import.meta.url).pathname, out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.existsSync(f) ? (r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (now, timezoneId) => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, timezoneId });
  p.on('pageerror', e => { console.log('ERR', e.stack); process.exitCode = 1; });
  await p.clock.setFixedTime(new Date(now));
  await p.addInitScript(() => { window.HAMSTER_TEST = {}; });
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => HAMSTER_TEST.frame);
  await p.evaluate(() => { window.tick = s => { const { view, frame } = HAMSTER_TEST, n = Math.round(s * 60), d = view.gl.render; view.gl.render = () => {}; for (let i = 0; i < n; i++) { if (i === n - 1) view.gl.render = d; frame(1 / 60); } }; tick(0.5); });
  return p;
};
const caps = p => p.evaluate(() => { const v = HAMSTER_TEST.view; return [v.ham, v.ghost, ...v.angels].map(g => g.cap.visible); });
const zone = 'Europe/Ljubljana';
await Promise.all([['2026-12-24T22:59:00Z', zone, false], ['2026-12-24T23:01:00Z', zone, true], ['2027-12-25T22:59:00Z', zone, true], ['2026-12-25T23:01:00Z', zone, false], ['2026-12-26T03:00:00Z', 'America/New_York', true], ['2026-11-25T12:00:00Z', zone, false]].map(async ([now, tz, want]) => {
  const p = await open(now, tz), seen = await caps(p);
  assert(seen.length === 7 && seen.every(v => v === want), `${now} in ${tz}: ${seen}`);
  await p.close();
}));
const p = await open('2026-12-25T08:30:00Z', zone), shot = n => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
await shot('title');
await p.evaluate(() => { document.body.classList.add('playing', 'running'); const g = HAMSTER_TEST.game; g.press(); tick(0.7); });
await shot('spin');
await p.evaluate(() => { const { game, view } = HAMSTER_TEST; game.reset(11); view.reset(1); game.startAt(160); tick(0.5); });
await shot('heaven');
await p.evaluate(() => { const g = HAMSTER_TEST.game; g.state = 'flying'; Object.assign(g.h, { x: 1.2, y: g.camBottom - 6, vx: 0, vy: -9, on: -1, peak: 160 }); for (let i = 0; i < 400 && g.state !== 'over'; i++) tick(1 / 60); tick(1); });
await shot('splat');
await b.close(); srv.close();
console.log('ok: caps only on 25 December');
