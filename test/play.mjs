// Plays the real page in a browser with real mouse input, then checks the ordinary (unstepped) loop.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
const root = new URL('../public/', import.meta.url).pathname, out = process.argv[2];
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.existsSync(f) ? (r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const url = `http://localhost:${srv.address().port}/`;
{
  const p = await b.newPage({ viewport: { width: 390, height: 700 } }); p.on('pageerror', e => console.log('ERR', e.stack));
  await p.addInitScript(() => { window.HAMSTER_TEST = {}; }); await p.goto(url); await p.waitForFunction(() => HAMSTER_TEST.frame);
  await p.evaluate(() => {
    const T = HAMSTER_TEST, G = T.game.constructor; T.game.reset(3); T.game.viewH = T.view.viewH;
    const clone = g => Object.assign(Object.create(G.prototype), structuredClone({ ...g }));
    window.tick = (n, draw = 1) => { const d = T.view.gl.render; T.view.gl.render = () => {}; for (let i = 0; i < n; i++) { if (i >= n - draw) T.view.gl.render = d; T.frame(1 / 60); } T.view.gl.render = d; };
    window.plan = () => { const s = clone(T.game), ok = []; const from = s.h.on; s.press();
      for (let f = 1; f < 250; f++) { s.step(1/120); s.step(1/120); if (s.state !== 'perched') break; const k = clone(s); k.release(); while (k.state === 'flying') k.step(1/120); if (k.state === 'perched' && k.h.on > from) ok.push(f); }
      let bestI = 0, bestL = 0; for (let i = 0; i < ok.length; i++) { let j = i; while (ok[j+1] === ok[j] + 1) j++; if (j - i + 1 > bestL) { bestL = j - i + 1; bestI = i; } i = j; } return ok[bestI + (bestL >> 1)]; };
  });
  await p.mouse.move(200, 400);
  let landed = 0;
  for (let i = 0; i < 14; i++) {
    const f = await p.evaluate(() => plan()); if (!f) break;
    await p.mouse.down(); await p.evaluate(n => tick(n), f); await p.mouse.up();
    if (i === 1) { await p.evaluate(() => tick(16, 2)); await p.screenshot({ path: out + '/fly.jpg', type: 'jpeg' }); }
    const s = await p.evaluate(() => { let k = 0; while (HAMSTER_TEST.game.state === 'flying' && k++ < 400) tick(1, 0); tick(50); return [HAMSTER_TEST.game.state, HAMSTER_TEST.game.h.on, document.getElementById('height').textContent, HAMSTER_TEST.view.circles.size]; });
    if (s[0] !== 'perched') { console.log('died', s); break; } landed++;
    if (i === 1) await p.screenshot({ path: out + '/land.jpg', type: 'jpeg' });
    if (i === 13) console.log('after 14 jumps', s);
  }
  console.log('landed', landed);
  // a short tap must not throw the hamster off
  await p.mouse.down(); await p.evaluate(() => tick(8)); await p.mouse.up(); console.log('tap ->', await p.evaluate(() => (tick(20), HAMSTER_TEST.game.state)));
  // die, then restart
  await p.evaluate(() => { const g = HAMSTER_TEST.game; g.circles.length = 1; Object.assign(g.h, { x: 0, y: g.camBottom - 6, vy: -20, on: -1 }); g.state = 'flying'; tick(200); });
  await p.waitForTimeout(1300); console.log('over ->', await p.evaluate(() => [HAMSTER_TEST.game.state, document.getElementById('over').innerText.replace(/\n+/g, ' | '), localStorage['hamster-best']]));
  await p.mouse.down(); await p.mouse.up(); console.log('restart ->', await p.evaluate(() => (tick(2), [HAMSTER_TEST.game.state, HAMSTER_TEST.game.h.on, document.getElementById('over').hidden])));
}
{
  const p = await b.newPage({ viewport: { width: 320, height: 480 } }); p.on('pageerror', e => console.log('ERR', e.stack)); await p.goto(url); await p.waitForTimeout(800);
  await p.mouse.move(100, 300); await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up(); await p.waitForTimeout(500);
  await p.click('#mute'); console.log('live loop:', await p.evaluate(() => [document.body.className, document.getElementById('mute').ariaPressed]));
  await p.screenshot({ path: out + '/live.jpg', type: 'jpeg' });
}
await b.close(); srv.close();
