// Mide la muestra del tubo: si se pasa, por dónde, márgenes de cada cruce y caídas con error humano. Uso: node tools/bot/tubo.ts [--v 80,110] [--n 48] [--err 0.1] [--semilla 0] [--ver] [--remate: solo los dos cruces, con alguien corriente]
import { newState, step } from '../../src/sim/sim.ts'; import { VUELTA, copia } from '../../src/sim/tubo.ts'; import { tuboPrueba } from '../../src/levels/prueba-tubo.ts';
import { attempt, planLevel, rng, via } from './plan.ts'; import type { Input, SimEvent, State } from '../../src/sim/types.ts';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; };
const lv = tuboPrueba(), V = arg('--v', '80,110').split(',').map(Number), N = +arg('--n', '48'), E = +arg('--err', '0.1'), ver = process.argv.includes('--ver'); via.prisa = +arg('--prisa', '0');
const donde = (s: number) => { const q = [...lv.sections].reverse().find((z) => z.s <= s); return `${q?.name} +${Math.round(s - (q?.s ?? 0))}`; }, gr = (x: number) => Math.round((x / VUELTA) * 360);
if (ver) for (const b of lv.blocks) console.log(b.id, b.role, Math.round(b.s0), Math.round(b.s1), `${gr((b.x0 + b.x1) / 2)}°`, (b.x1 - b.x0).toFixed(0), b.surf);
/** Alguien corriente en el remate: al ver el muro de su pared salta, y al botar pulsa en lo alto con un error de ±err; si no cruza, lo vuelve a intentar en el bote siguiente. Devuelve muros pasados, intentos de rebote y cuántos metros le sobraron en el que menos. */
function remate(v: number, err: number, rnd: () => number, ve = 3.5) {
  const M = [...new Set(lv.blocks.filter((b) => b.role === 'wall' && !b.motion && b.s0 > lv.sections.find((q) => q.name === 'Rematar')!.s).map((b) => b.s0))].sort((a, b) => a - b), st = newState(lv), inp: Input = { dir: 0, jump: false, thr: 0 }; st.s = lv.sections.find((q) => q.name === 'Rematar')!.s - 60; st.v = st.thr = v; let pulsa = 0, suelta = 0, modo = 0, n = 0, sobra = 999, c = 0;
  while (!st.dead && st.s < M[M.length - 1]! + 40) { const w = lv.blocks.find((b) => b.role === 'wall' && !b.motion && b.s0 > st.s && b.s0 < st.s + v * ve && Math.abs(st.x - (b.x0 + b.x1) / 2 - copia(lv, st.s, st.x, (b.x0 + b.x1) / 2)) < 4); if (st.mode === 0 && w && st.t > suelta + 0.1) { pulsa = st.t; suelta = st.t + 0.25; } if (st.mode === 2 && modo !== 2 && w) { pulsa = st.t + st.bdur / 2 + (rnd() * 2 - 1) * err; suelta = pulsa + 0.2; n++; } modo = st.mode; inp.jump = st.t >= pulsa && st.t < suelta; step(lv, st, inp); if ((st.cruces ?? 0) > c) { c = st.cruces!; const q = M.find((s) => s > st.s); if (q) sobra = Math.min(sobra, q - st.s); } }
  return { pasa: M.filter((s) => s + 5 < st.s).length, de: M.length, n, sobra, muere: st.dead };
}
if (process.argv.includes('--remate')) { for (const v of V) for (const e of [0, 0.1, 0.15, 0.2]) { const R = Array.from({ length: 300 }, (_, k) => remate(v, e, rng(k * 7919 + 5))); console.log(`${v} m/s ±${e * 1000} ms: ${R.filter((r) => r.pasa === r.de).length}/300 pasan los ${R[0]!.de}; se quedan en el 1º ${R.filter((r) => r.pasa === 0).length}, 2º ${R.filter((r) => r.pasa === 1).length}; rebotes ${(R.reduce((t, r) => t + r.n, 0) / 300).toFixed(1)}; metros de sobra, ${Math.min(...R.map((r) => r.sobra)).toFixed(0)} el que menos`); } process.exit(0); }
for (const v of V) {
  let far = 0; const p = planLevel(lv, v, +arg('--ancho', '260'), (s) => (far = s)); if (!p) { console.log(`${v}: sin plan, se atasca en ${donde(far)} (m ${Math.round(far)})`); continue; }
  console.log(`${v} m/s: plan ${p.end.t.toFixed(1)} s, saltos ${p.end.jumps}, cruces ${p.end.cruces ?? 0}, escudo ${p.end.shield}, combustible ${p.end.fuel.toFixed(0)}`);
  const m: string[] = []; let ok = 0, cr = 0; for (let k = 0; k < N; k++) { const q = attempt(lv, p, v, E, rng((k + +arg('--semilla', '0')) * 7919 + 24)); cr += q.cruces ?? 0; q.done ? ok++ : m.push(donde(Math.round(q.s / 50) * 50) + (q.dead === 1 ? ' choque' : '')); }
  console.log(`    con ±${E * 1000} ms llegan ${ok}/${N}, ${(cr / N).toFixed(1)} cruces de media  ${[...new Set(m)].map((x) => `${m.filter((y) => y === x).length}× ${x}`).join(', ')}`);
}
void step; void (0 as unknown as SimEvent | State);
