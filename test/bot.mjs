// Is every next circle reachable, and how far does an imprecise player get?
import { Game, RULES } from '../public/rules.js';
const LAP = Number(process.argv[3] || 0);
const DT = 1/120, clone = g => Object.assign(Object.create(Game.prototype), structuredClone({ ...g }));
function plan(g) { // press now, try each release time
  const s = clone(g); s.press(); let best = null;
  const from = s.h.on;
  for (let t = 0; t < 4.2; t += DT) {
    s.step(DT); if (s.state !== 'perched') break;
    if (Math.round(t / DT) % 2) continue;
    const f = clone(s); f.release(); if (f.state !== 'flying') continue;
    while (f.state === 'flying') f.step(DT);
    if ((f.state === 'riding' && f.ride.type === 'hand') || (f.state === 'perched' && f.h.on > from)) (best ??= []).push(t);
  }
  if (!best) return null;
  // aim for the centre of the widest window
  let w = [], cur = [best[0]];
  for (let i = 1; i <= best.length; i++) { if (best[i] - best[i-1] < DT*2.5) cur.push(best[i]); else { w.push(cur); cur = [best[i]]; } }
  w.sort((a,b) => b.length - a.length);
  return { t: w[0][w[0].length >> 1], width: w[0].length * DT * 2 };
}
const gauss = () => Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.283*Math.random());
for (const err of process.argv[2] ? [process.argv[2] / 1000] : [0, 0.03, 0.05, 0.08]) {
  const N = err ? 14 : 7, hs = [], cs = []; let stuck = 0, through = 0, widths = [[],[],[]];
  for (let n = 0; n < N; n++) {
    const g = new Game(n * 977 + 5); let ok = true; g.reset(n * 977 + 5, LAP);
    while (g.state === 'perched' && g.lap === LAP && ok) {
      const p = plan(g); if (!p) { stuck++; if(!err) console.log('stuck at', g.h.on, g.circle(g.h.on).kind); ok = false; break; }
      widths[g.lapIndex < 14 ? 0 : g.lapIndex < 34 ? 1 : 2].push(p.width);
      const T = Math.max(.3, p.t + gauss() * err); g.press();
      for (let t = 0; t < T; t += DT) g.step(DT); g.release();
      let k=0; while ((g.state === 'flying' || g.state === 'riding' || g.state === 'falling' || !k++) && g.state!=='over') g.step(DT);
      for (let i = 0; i < 30 && g.state === 'perched'; i++) g.step(DT);
      while (g.state === 'riding') g.step(DT);
      if (g.lap > LAP) through++;
    }
    hs.push(g.height); cs.push(g.nextIndex);
  }
  hs.sort((a,b)=>a-b); const m = a => a.length ? (a.reduce((x,y)=>x+y,0)/a.length*1000|0) : '-';
  console.log(`lap ${LAP + 1}, timing error ${err*1000}ms: median height ${hs[N>>1].toFixed(0)}, min ${hs[0].toFixed(0)}, max ${hs.at(-1).toFixed(0)}, finished lap ${through}/${N}, stuck ${stuck}, window ms early/mid/late ${widths.map(m)}`);
}
