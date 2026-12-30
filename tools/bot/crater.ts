// La regla del cráter, medida. Uso: node tools/bot/crater.ts [--v 80,110] [--n 48] [--err 0.1] [--mapa 1: solo la muestra] [--ver]
//   Sin nada: lo que hace un cráter suelto con quien no toca nada, quien se va al fondo, quien surfea y quien se pega al borde; y luego la muestra entera con el robot.
import { newState, step } from '../../src/sim/sim.ts'; import { sube } from '../../src/sim/crater.ts'; import { lunaPrueba } from '../../src/levels/prueba-luna.ts'; import { Kit } from '../../src/levels/kit.ts';
import { attempt, planLevel, rng, via } from './plan.ts'; import type { Input, State } from '../../src/sim/types.ts';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; }, V = arg('--v', '80,110').split(',').map(Number), N = +arg('--n', '48'), E = +arg('--err', '0.1');
if (arg('--mapa', '0') === '0') for (const giro of [16, 22, 28]) {
  const b = new Kit({ id: 'c', world: 12, index: 3, name: '', hint: '', g: 12, bpm: 96, m2: true }); b.wide(200).crater(520, { giro }).gap(150, -8); const boca = b.s; b.floor(900, -4, 4); const lv = b.build(); lv.drain = 0;
  const manos: Record<string, (st: State, u: number) => number> = { nada: () => 0, fondo: (st) => (st.x < -3 ? 1 : st.x > 3 ? -1 : 0), surfea: (st, u) => (u < 0.72 ? -1 : u > 0.86 ? 1 : 0), borde: () => -1 };
  for (const v of V) for (const [k, f] of Object.entries(manos)) {
    const st = newState(lv), inp: Input = { dir: 0, jump: false, thr: 0 }; st.s = 60; st.v = st.thr = v; let um = 0, sal = 0, vuela = 0, cae = 0, y = 0;
    while (!st.dead && !st.done && st.t < 40) { const q = lv.crateres![0]!, u = st.s > q.s0 && st.s < q.s1 ? sube(q, st.x) : 0; inp.dir = u || st.s > q.s0 && st.s < q.s1 ? f(st, u) : 0; um = Math.max(um, u); step(lv, st, inp); if (!sal && st.s > q.s1) { sal = st.v; y = st.y; } if (sal && !cae && st.mode !== 1 && st.s > q.s1 + 5) { cae = st.s; } if (sal && !cae) vuela = st.s - q.s1; }
    console.log(`giro ${giro} a ${v}: ${k.padEnd(6)} sube hasta ${um.toFixed(2)}, sale a ${sal.toFixed(0)} m/s y ${y.toFixed(0)} m, vuela ${vuela.toFixed(0)} m${st.dead ? `, MUERE en ${(st.s - 200).toFixed(0)}` : ''}${cae && cae < boca ? ' corto' : ''}`);
  }
}
const lv = lunaPrueba(), donde = (s: number) => { const q = [...lv.sections].reverse().find((z) => z.s <= s); return `${q?.name} +${Math.round(s - (q?.s ?? 0))}`; }; via.prisa = +arg('--prisa', '0');
if (process.argv.includes('--ver')) for (const b of lv.blocks) console.log(b.id, b.role, Math.round(b.s0), Math.round(b.s1), b.x0.toFixed(0), b.x1.toFixed(0), b.y0.toFixed(0), b.y1.toFixed(0), b.surf, b.crater ?? '');
for (const v of V) {
  let far = 0; const p = planLevel(lv, v, 260, (s) => (far = s)); if (!p) { console.log(`${v}: sin plan, se atasca en ${donde(far)} (m ${Math.round(far)})`); continue; }
  console.log(`${v} m/s: plan ${p.end.t.toFixed(1)} s, saltos ${p.end.jumps}, combustible ${p.end.fuel.toFixed(0)}, escudo ${p.end.shield}`);
  const m: string[] = []; let ok = 0; for (let k = 0; k < N; k++) { const q = attempt(lv, p, v, E, rng(k * 7919 + 40)); q.done ? ok++ : m.push(donde(Math.round(q.s / 50) * 50) + (q.dead === 1 ? ' choque' : '')); }
  console.log(`    con ±${E * 1000} ms llegan ${ok}/${N}  ${[...new Set(m)].map((x) => `${m.filter((y) => y === x).length}× ${x}`).join(', ')}`);
}
