// Vuelo del disparo: node tools/bot/_vuelo.ts
import mk, { CATA } from '../../src/levels/nuevos/w13l3.ts';
import { newState, step } from '../../src/sim/sim.ts'; import { topAt } from '../../src/sim/sim.ts'; import { faltasDuelo } from '../../src/sim/duelo.ts';
const lv = mk!(); console.log(JSON.stringify(CATA), 'largo', lv.length);
for (const v of [60, 80, 110]) for (const salta of [false, true]) { const st = newState(lv); const s0 = CATA.rampa + 5; const b = lv.blocks.find((q) => q.role === 'floor' && q.s0 <= s0 && q.s1 > s0 && q.x0 <= 0 && q.x1 >= 0)!; Object.assign(st, { s: s0, x: 0, y: topAt(b, s0), v, thr: v, mansos: true }); let boca = 0, t0 = 0, top = -1e9, r = '', vb = 0; const e: any[] = [];
  while (st.s < CATA.duelo + 200 && !st.dead && st.t < 20) { st.fuel = 80; step(lv, st, { dir: 0, jump: salta && st.s > CATA.boca - 14, thr: 0 }, e); if (st.mode === 1 && !t0 && st.s > CATA.boca - 60) { t0 = st.t; vb = st.v; boca = st.s; } top = Math.max(top, st.y); if (t0 && st.mode !== 1 && !r) r = `cae en ${Math.round(st.s - CATA.boca)} v ${Math.round(st.v)} aire ${(st.t - t0).toFixed(1)}s`; }
  console.log(v, salta, 'sale', Math.round(boca - CATA.boca), 'v', Math.round(vb), 'alto', Math.round(top - topAt(b, s0)), r || 'NO', 'dead', st.dead, 's', Math.round(st.s - CATA.boca)); }
if (process.argv[2]) console.log(faltasDuelo(lv).join('\n') || 'duelo sin faltas');
