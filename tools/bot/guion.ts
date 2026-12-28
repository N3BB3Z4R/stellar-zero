// Ajuste rápido de atajos, sin búsqueda: un piloto de reglas (centrarse, saltar cerca del borde) con reflejos imprecisos. Orienta; lo que vale es atajos.ts.
// Uso: node tools/bot/guion.ts [filtro] [--n 200] [--err 60] [--v 60] [--traza]
import { LEVELS } from '../../src/levels/index.ts';
import { step, topAt } from '../../src/sim/sim.ts';
import type { Atajo, Input, Level } from '../../src/sim/types.ts';
import { rng, salida } from './plan.ts';
const arg = (n: string, d: number) => { const i = process.argv.indexOf(n); return i > 0 ? +process.argv[i + 1]! : d; };
function vuelo(lv: Level, a: Atajo, v: number, err: number, r: () => number, traza = false) {
  const st = salida(lv, a, v); st.s = a.s0 - 26; st.x = a.x - Math.sign(a.x) * 3 * r(); st.y = a.y; if (!lv.blocks.some((b) => b.role === 'floor' && !b.atajo && b.s0 < st.s && b.s1 > st.s && b.x0 < st.x && b.x1 > st.x && Math.abs(b.y0 - a.y) < 0.4)) st.s = a.s0 + 3; const D = lv.blocks.filter((b) => b.atajo === a.id), inp: Input = { dir: 0, jump: false, thr: 0 }, q: { t: number; k: 'd' | 'j'; v: number }[] = [], g = lv.g, fin = Math.min(lv.length - 1, a.s1 + 330); let pd = 0, pj = 0, sj = -1, diag = 0, sale = -1, log = '', pm = -1, lip = st.t; if (a.v) st.v = st.thr = a.v; const salta = a.clase === 'catapulta' || a.clase === 'afondo';
  while (!st.dead && !st.done && st.s < fin && st.t < 60) {
    const vq = a.v && st.s < a.s1 ? Math.max(a.v, v) : v, s = st.s + st.v * err, x = st.x + (st.mode === 1 ? st.vx : st.vx) * err; let d = 0, j = 0; const alto = st.atajo !== 0 || st.s < a.e, i = (() => { let z = -1; for (let k = 0; k < D.length; k++) if (D[k]!.s0 <= s + (st.mode === 1 ? 30 : 0)) z = k; return z; })();
    if (alto && sale < 0) {
      const c = D[Math.max(0, i)]!, n = D[i + 1], cx = (c.x0 + c.x1) / 2, ir = (tx: number, m = 0.7) => { const e = tx - x; return Math.abs(e) > m ? Math.sign(e) : 0; };
      if (i < 0) d = ir(a.x); else if (st.mode === 1) d = diag && st.vy > -6 ? diag : ir(((D.find((b) => b.s1 > s + 20) ?? c).x0 + (D.find((b) => b.s1 > s + 20) ?? c).x1) / 2, 0.4);
      else { const hueco = n ? n.s0 - c.s1 : 0; if (n && hueco > 1 && (c.s0 >= a.e || salta)) { const nx = (n.x0 + n.x1) / 2, dx = nx - cx, vy = 15 + Math.max(0, ((c.y1 - c.y0) / (c.s1 - c.s0)) * st.v), T = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * (n.y0 - c.y1)))) / g, sg = Math.abs(dx) > 4 ? Math.sign(dx) : 0, pre = sg ? Math.max(c.x0 + 2.4, Math.min(c.x1 - 2.4, nx - sg * 15 * T)) : nx; d = ir(Math.max(c.x0 + 2.2, Math.min(c.x1 - 2.2, pre))); diag = 0; if (s > c.s1 - 5 - st.v * err) { j = 1; d = sg; diag = sg; } } else d = ir(cx); }
    } else { const f = lv.blocks.filter((b) => b.role === 'floor' && !b.atajo && b.s0 <= s + 40 && b.s1 > s + 40).sort((p, z) => Math.abs((p.x0 + p.x1) / 2 - x) - Math.abs((z.x0 + z.x1) / 2 - x))[0]; if (f) { const t = Math.max(f.x0 + 3, Math.min(f.x1 - 3, x)); d = Math.abs(t - x) > 0.7 ? Math.sign(t - x) : 0; } }
    if (st.mode === 1 && st.jumped && st.jumpT < 0.22) j = 1; if (d !== pd) { pd = d; q.push({ t: st.t + r() * 2 * err, k: 'd', v: d }); } if (j !== pj) { pj = j; q.push({ t: Math.max(sj + (j ? 0 : 0.17), st.t + r() * 2 * err), k: 'j', v: j }); if (j) sj = q[q.length - 1]!.t; }
    for (let k = 0; k < q.length;) if (q[k]!.t <= st.t) { const e = q.splice(k, 1)[0]!; if (e.k === 'd') inp.dir = e.v; else inp.jump = !!e.v; } else k++;
    inp.thr = Math.abs(vq - st.thr) < 0.3 ? 0 : Math.sign(vq - st.thr); step(lv, st, inp); if (st.s < a.e) lip = st.t;
    if (st.s > a.e && sale < 0 && st.mode !== 1 && !lv.blocks[st.ground]?.atajo) { sale = st.s; diag = 0; } if (traza && st.mode !== pm) { log += ` ${['S', 'A', 'B'][st.mode]}${st.s.toFixed(0)}:${st.x.toFixed(1)},${st.y.toFixed(1)}@${st.v.toFixed(0)}`; pm = st.mode; }
  }
  return { ok: st.atajo === -a.id || (sale > a.s1 - 5), dead: st.dead, s: st.s, sale, t: st.t, log, lip };
}
const filt = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '', N = arg('--n', 200), err = arg('--err', 60) / 1000, v = arg('--v', 60);
for (const f of LEVELS) { const lv = f(); if (!lv.id.startsWith(filt)) continue; for (const a of lv.atajos) {
  const D = lv.blocks.filter((b) => b.atajo === a.id && b.s0 >= a.e), limpio = vuelo(lv, a, v, 0.0001, () => 0.5, true); let ok = 0, mu = 0, muOk = 0; const S: number[] = [], M: string[] = []; for (let k = 0; k < N; k++) { const r = vuelo(lv, a, v, err, rng(k * 7919 + a.id)); if (r.ok) ok++; else S.push(Math.round(r.sale)); if (r.dead) { mu++; if (r.ok) muOk++; M.push(`${Math.round(r.s)}/${r.dead}`); } }
  S.sort((p, q) => p - q); console.log(`${lv.id} #${a.id} ${a.clase} ${Math.round(a.s0)} labio ${Math.round(a.e)} fin ${Math.round(a.s1)} | acierto ${Math.round((100 * ok) / N)} % | mueren ${mu} (${muOk} tras lograrlo): ${M.slice(0, 6).join(' ')} | fallan en ${S.filter((_, i) => i % Math.max(1, Math.ceil(S.length / 8)) === 0).join(' ')}\n   piezas ${D.map((b) => `${b.s0.toFixed(0)}-${b.s1.toFixed(0)}:${((b.x0 + b.x1) / 2).toFixed(0)}`).join(' ')}\n   limpio${limpio.ok ? '' : ' FALLA'}${limpio.dead ? ' MUERE' : ''}${limpio.log}`);
} }
