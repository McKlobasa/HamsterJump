import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
const root = new URL('../public/', import.meta.url).pathname, out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.existsSync(f) ? (r.setHeader('content-type', types[path.extname(f)] || 'text/plain'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const run = async (name, w, h, jobs) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(name, m.text())); p.on('pageerror', e => console.log(name, 'ERR', e.stack));
  await p.addInitScript(() => { window.HAMSTER_TEST = {}; });
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => HAMSTER_TEST.frame); await p.evaluate(() => document.fonts.ready);
  for (const [label, fn, arg] of jobs) { const r = await p.evaluate(fn, arg); if (r) console.log(name, label, r); await p.screenshot({ path: `${out}/${name}-${label}.jpg`, type: 'jpeg', quality: 80, animations: 'disabled' }); }
  await p.close();
};
// draw only the last frames; the rules step cheaply
const tick = `window.tick = (s, draw=2) => { const {game, view, frame} = HAMSTER_TEST, n = Math.round(s*60), d = view.gl.render; view.gl.render = () => {}; for (let i=0;i<n;i++){ if(i>=n-draw) view.gl.render = d; frame(1/60);} view.gl.render = d; }`;
const start = `(${() => { tick(0.5); }})()`;
const boot = [['title', tick + ';' + start]];
const press = `document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}))`, up = `document.body.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}))`;
const warp = n => `(()=>{ const {game}=HAMSTER_TEST; while(game.nextIndex<=${n}+4) game.addCircle(); const c=game.circles.find(c=>c.id>=${n} && ${n === 12 ? "c.kind==='cookie'" : n === 24 ? "c.kind==='moving'" : 'true'}) || game.circle(${n}); game.state='perched'; game.h.on=c.id; game.h.angle=1.2; game.camBottom=c.y-game.viewH*.27; game.height=c.y; if(c.life<99) c.life=c.lifeMax*.35; ${press}; tick(1.1); return c.kind+' '+c.id })()`;
const die = `(()=>{const {game}=HAMSTER_TEST; game.state='flying'; Object.assign(game.h,{x:1.2,y:game.camBottom-6,vx:0,vy:-9,on:-1}); let k=0; while(game.state!=='over'&&k++<400) tick(1/60,0); tick(HOLD); })()`;
const card = `document.getElementById('over').hidden=false`;
const at = n => `(()=>{const {game,view}=HAMSTER_TEST; game.reset(11,LAP); view.reset(0); game.startAt(${n}); document.body.classList.add('playing','running'); tick(.5); })()`;
const L = (n, lap = 0) => at(n).replace('LAP', lap);
const until = (ride, s) => `(()=>{const {game}=HAMSTER_TEST; let k=0; while(!(game.ride?.type==='${ride}' && game.ride.t>=${s}) && k++<600) tick(1/60,1); return game.state+' '+(game.ride?.type)+' '+game.ride?.t })()`;
await Promise.all([
  run('up', 390, 844, [['title', boot[0][1]], ['snack', L(205)], ['snack2', L(222)], ['sofa', L(252)], ['sofa2', L(268)], ['cage2', L(12, 1)]]),
  run('boot', 390, 844, [['wind', boot[0][1] + ';' + L(189) + ';' + until('boot', 1.3)], ['kick', until('boot', 1.75)], ['fly', until('boot', 2.2)], ['land', `tick(1)`]]),
  run('hand', 390, 844, [['reach', boot[0][1] + ';' + L(286) + ';' + until('hand', .6)], ['grab', until('hand', 1.15)], ['lift', until('hand', 1.9)], ['drop', until('drop', .5)], ['fall', until('drop', 1.2)], ['home', `tick(.6); HAMSTER_TEST.game.lap+' '+HAMSTER_TEST.game.state+' '+HAMSTER_TEST.game.height`]]),
]);
await b.close(); srv.close();
