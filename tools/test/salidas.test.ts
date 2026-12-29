import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { gates } from '../../src/render/street.ts'; import { aguanta, vuelta } from '../../src/run/vuelta.ts';
import { newState, step } from '../../src/sim/sim.ts'; import { guardado, sale } from '../bot/salidas.ts';
const con = LEVELS.map((f) => { const lv = f(); return { lv, arcos: gates(lv).filter((g) => g.n) }; });
test('tras un choque hay dos segundos libres: ningún arco suelta la nave delante de una barrera o de un hueco', () => {
  const mal: string[] = [];
  for (const { lv, arcos } of con) for (const g of arcos) for (const x of [-12, -6, 0, 6, 12]) for (const v of [50, 60, 70]) { const t = aguanta(lv, vuelta(lv, guardado(lv, g, x, v, g.s / v)), 2); if (t < 1.99) mal.push(`${lv.id} arco ${g.n} carril ${x} a ${v}: ${t.toFixed(2)} s`); }
  assert.deepEqual(mal, []);
});
test('desde cada arco se puede seguir, aunque se tarde un segundo en reaccionar', () => {
  const mal: string[] = []; for (const { lv, arcos } of con) for (const g of arcos) { const n = vuelta(lv, guardado(lv, g, 0, 60, g.s / 60)); if (!sale(lv, n, 1) && !sale(lv, n, 1, 70)) mal.push(`${lv.id} arco ${g.n}`); }
  assert.deepEqual(mal, []);
});
test('se sale despacio, se recupera el ritmo en unos segundos y lo de delante vuelve a estar entero', () => {
  const { lv, arcos } = con[2]!, g = arcos[4]!, st = guardado(lv, g, 0, 60, 60), roto = lv.blocks.find((b) => b.s0 > g.s + 200)!.id, viejo = lv.blocks[0]!.id; st.marks = [[viejo, 1], [roto, 2]];
  const n = vuelta(lv, st); assert.ok(n.v <= 32 && n.thr === 60 && n.t === st.t); assert.deepEqual(n.marks, [[viejo, 1]]);
  for (let k = 0; k < 360 && !n.dead; k++) step(lv, n, { dir: 0, jump: false, thr: 0 }); assert.equal(n.dead, 0); assert.equal(n.v, 60); assert.equal(newState(lv).sale, undefined);
});
