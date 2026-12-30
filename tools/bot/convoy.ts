// Mide la muestra del convoy: caídas con error humano, por qué fila se va y si hay salida lleguen como lleguen los vehículos. Uso: node tools/bot/convoy.ts [--v 60,80,110] [--n 24] [--err 0.1] [--filas] [--fases]
//   --filas: qué pasa si solo se quiere una fila · --fases: los vehículos echan a andar antes o después de lo previsto, desde la salida y desde cada punto de control
import { cloneState, newState } from '../../src/sim/sim.ts'; import { convoyPrueba } from '../../src/levels/prueba-convoy.ts'; import { vuelta } from '../../src/run/vuelta.ts';
import { attempt, planLevel, rng, search, type Path } from './plan.ts'; import type { Level, State } from '../../src/sim/types.ts';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1]! : d; };
export const sitio = (lv: Level, s: number) => { const q = [...lv.sections].reverse().find((z) => z.s <= s); return `${q?.name} +${Math.round(s - (q?.s ?? 0))}`; };
/** El mapa con los vehículos echando a andar `ds` segundos antes (o después) de lo previsto. */
export function adelanta(ds: number, lv = convoyPrueba()): Level { for (const v of lv.vagones!) v.seg += ds; return lv; }
/** Sale de un punto de control, como al reaparecer. */
export function reaparece(lv: Level, s: number, v: number): State { const c = newState(lv); c.s = s; c.v = c.thr = v; c.t = 20; return vuelta(lv, c, 20.4); }
/** Fila que se pisa en cada vehículo con pareja: I, D o · */
export function filas(lv: Level, p: Path): string { return lv.vagones!.map((v, i) => { const n = [...p.ss].findIndex((s, k) => s > v.s0 + 25 && s < v.s1 - 10 && p.xs[k]! > v.x0 - 1 && p.xs[k]! < v.x1 + 1); return n < 0 || v.clase === 'barcaza' ? '' : `${i}${v.x0 < 0 ? 'I' : 'D'}`; }).filter(Boolean).join(' '); }
if (process.argv[1]?.endsWith('convoy.ts')) {
  const lv = convoyPrueba(), V = arg('--v', '60,80,110').split(',').map(Number), N = +arg('--n', '24'), E = +arg('--err', '0.1'); console.log(`${Math.round(lv.length)} m, ${lv.vagones!.length} vehículos`);
  for (const v of V) {
    let far = 0; const p = planLevel(lv, v, 200, (s) => (far = s)); if (!p) { console.log(`${v}: sin plan, se atasca en ${sitio(lv, far)}`); continue; }
    console.log(`${v} m/s: ${p.end.t.toFixed(1)} s, saltos ${p.end.jumps}, escudo ${p.end.shield.toFixed(0)}, combustible ${p.end.fuel.toFixed(0)}, filas ${filas(lv, p)}`);
    const m: string[] = []; let ok = 0, sal = 0; for (let k = 0; k < N; k++) { const q = attempt(lv, p, v, E, rng(k * 7919 + 24)); sal += q.jumps; q.done ? ok++ : m.push(sitio(lv, Math.round(q.s / 40) * 40) + ` (${q.dead})`); } if (N) console.log(`   con ±${E * 1000} ms llegan ${ok}/${N}, ${((100 * (N - ok)) / sal).toFixed(1)} caídas por cada 100 saltos  ${[...new Set(m)].map((x) => `${m.filter((y) => y === x).length}× ${x}`).join(', ')}`);
    if (process.argv.includes('--filas')) for (const f of [-1, 1]) { const l = convoyPrueba(); for (const w of l.vagones!) if (w.clase !== 'barcaza' && Math.sign(w.x0 + w.x1) === -f && w.k !== 'cruza') for (const i of w.bloques) { const b = l.blocks[i]!; b.x0 += 1000; b.x1 += 1000; } let c = 0; const q = planLevel(l, v, 200, (s) => (c = s)); console.log(`   solo ${f < 0 ? 'izquierda' : 'derecha'}: ${q ? `llega en ${q.end.t.toFixed(1)} s, combustible ${q.end.fuel.toFixed(0)}` : `muere en ${sitio(l, c)}`}`); }
    if (process.argv.includes('--fases')) for (const ds of [-1.5, -0.8, 0.8, 2]) { const l = adelanta(ds); let c = 0; const q = planLevel(l, v, 160, (s) => (c = s)), r = l.controles!.map((s) => { let z = 0; return search(l, reaparece(l, s, 60), v, 90, 120, null, (k) => (z = k)) ? 'ok' : 'muere en ' + sitio(l, z); }); console.log(`   ${ds > 0 ? '+' : ''}${ds} s: ${q ? 'llega' : 'muere en ' + sitio(l, c)}; desde los controles: ${r.join(', ')}`); }
  }
}
void cloneState;
