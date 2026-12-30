// El convoy: vehículos que hacen de pista y se mueven (src/sim/vagon.ts).
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { convoyPrueba } from '../../src/levels/prueba-convoy.ts'; import { convoy, desde, donde } from '../../src/sim/vagon.ts'; import { newState, step } from '../../src/sim/sim.ts'; import type { Input, Level, SimEvent, State } from '../../src/sim/types.ts';
import { planLevel, search } from '../bot/plan.ts'; import { adelanta, reaparece } from '../bot/convoy.ts';
const lv = convoyPrueba(), L = lv.vagones!, cual = (k: string) => L.findIndex((v) => v.k === k), copia = (i: number, st: State, t: number) => ({ ...donde(lv, st, i, t) });
/** Estado con el vehículo `i` avisando desde el segundo 0. */
const avisado = (i: number): State => { const st = newState(lv); st.marks = [[L[i]!.bloques[0]!, 0]]; return st; };
test('sin avisar está en su sitio, y las cuatro maneras llegan a donde deben', () => {
  for (const k of ['acelera', 'descuelga', 'cruza', 'suelta']) { const i = cual(k), v = L[i]!; assert.ok(i >= 0, k); assert.deepEqual([copia(i, newState(lv), 50).s, copia(i, newState(lv), 50).x], [0, 0]); const st = avisado(i), q = copia(i, st, v.aviso + v.dur + 6), antes = copia(i, st, v.aviso * 0.5); if (k !== 'suelta') assert.ok(Math.abs(antes.s) + Math.abs(antes.x) < 0.01, `${k} se mueve antes de tiempo`);
    if (k === 'acelera') assert.ok(q.s > 30); if (k === 'descuelga') assert.ok(q.s < -30); if (k === 'cruza') { assert.ok(Math.abs(q.x + v.x0 + v.x1) < 0.01); assert.equal(q.s, 0); } if (k === 'suelta') assert.ok(q.gone || q.y < -5); }
});
test('avisa dos segundos largos antes de llegar a él, a cualquier velocidad', () => {
  for (const v of [60, 80, 110]) L.forEach((q, i) => { if (!q.k) return; const st = newState(lv); st.v = v; let t = -1; for (let s = q.s0 - 900; s < q.s0; s += v / 120) { st.s = s; st.t += 1 / 120; convoy(lv, st, 1 / 120, []); if (desde(lv, st, i) >= 0) { t = (q.s0 - s) / v; break; } } assert.ok(t >= 2, `vehículo ${i} a ${v}: ${t.toFixed(2)} s`); });
});
test('en su fila no se pisan, se muevan o no los de al lado', () => {
  // cada uno, en reposo y ya movido, contra sus vecinos en reposo y ya movidos
  const fin = L.map((v, i) => [copia(i, newState(lv), 0), copia(i, avisado(i), v.k ? v.aviso + v.dur + 6 : 0)]);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) for (const p of fin[i]!) for (const q of fin[j]!) { const a = L[i]!, b = L[j]!; if (a.k === 'suelta' && p !== fin[i]![0] || b.k === 'suelta' && q !== fin[j]![0]) continue; const ds = Math.min(a.s1 + p.s, b.s1 + q.s) - Math.max(a.s0 + p.s, b.s0 + q.s), dx = Math.min(a.x1 + p.x, b.x1 + q.x) - Math.max(a.x0 + p.x, b.x0 + q.x); assert.ok(ds <= 0 || dx <= 0, `${i} y ${j} se pisan ${ds.toFixed(0)} m`); }
});
test('arrastra a la nave que lleva encima', () => {
  const i = cual('cruza'), v = L[i]!, st = newState(lv); st.s = (v.s0 + v.s1) / 2 - 90; st.x = (v.x0 + v.x1) / 2; st.y = v.y; st.v = 0; st.marks = [[v.bloques[0]!, -v.aviso]]; st.ground = v.bloques[0]!; const x0 = st.x, inp: Input = { dir: 0, jump: false, thr: 0 }, ev: SimEvent[] = []; st.s = v.s0 + 30;
  for (let k = 0; k < 120 * v.dur; k++) step(lv, st, inp, ev); assert.equal(st.dead, 0); assert.ok(Math.sign(v.d) * (st.x - x0) > Math.abs(v.d) * 0.6, `se ha movido ${(st.x - x0).toFixed(1)} de ${v.d.toFixed(1)}`);
});
test('dos partidas iguales acaban igual', () => {
  const juega = () => { const st = newState(lv), ev: SimEvent[] = []; for (let k = 0; k < 120 * 25 && !st.dead; k++) step(lv, st, { dir: (Math.floor(k / 37) % 3) - 1 as -1 | 0 | 1, jump: k % 90 < 20, thr: 1 }, ev); return JSON.stringify([st.s, st.x, st.y, st.t, st.marks]); }; assert.equal(juega(), juega());
});
test('se pasa a 60, 80 y a fondo', () => { for (const v of [60, 80, 110]) { let c = 0; assert.ok(planLevel(convoyPrueba(), v, 160, (s) => (c = s)), `a ${v} se atasca en ${c.toFixed(0)}`); } });
test('hay salida desde cada control, estén como estén los vehículos', () => {
  for (const ds of [-1.5, 0, 2]) { const l: Level = adelanta(ds); for (const s of l.controles!) { let c = 0; assert.ok(search(l, reaparece(l, s, 60), 80, 90, 100, null, (z) => (c = z)), `desde ${s} con ${ds} s se atasca en ${c.toFixed(0)}`); } }
});
test('ninguna fila sirve sola', () => {
  for (const f of [-1, 1]) { const l = convoyPrueba(); for (const w of l.vagones!) if (w.clase !== 'barcaza' && Math.sign(w.x0 + w.x1) === -f && w.k !== 'cruza') for (const i of w.bloques) { l.blocks[i]!.x0 += 1000; l.blocks[i]!.x1 += 1000; } assert.equal(planLevel(l, 80, 140), null, f < 0 ? 'izquierda' : 'derecha'); }
});
