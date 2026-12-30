import { test } from 'node:test'; import assert from 'node:assert/strict'; import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { availableParallelism } from 'node:os';
import { LEVELS, TALLER } from '../../src/levels/index.ts'; import { gates } from '../../src/render/street.ts'; import { aguanta, vuelta } from '../../src/run/vuelta.ts';
import { newState, step } from '../../src/sim/sim.ts'; import { guardado, sale } from '../bot/salidas.ts';
const HACE = [...LEVELS, TALLER[0]!], con = (n: number) => { const lv = HACE[n]!(); return { lv, arcos: gates(lv).filter((g) => g.n) }; };
/** Lo que falla en el mapa `n`: `choca`, arcos que sueltan la nave delante de algo; `preso`, arcos desde los que no se puede seguir. */
function repasa(n: number): { choca: string[]; preso: string[] } {
  const { lv, arcos } = con(n), choca: string[] = [], preso: string[] = [];
  for (const g of arcos) {
    for (const x of [-12, -6, 0, 6, 12]) for (const v of [50, 60, 70]) { const t = aguanta(lv, vuelta(lv, guardado(lv, g, x, v, g.s / v)), 2); if (t < 1.99) choca.push(`${lv.id} arco ${g.n} carril ${x} a ${v}: ${t.toFixed(2)} s`); }
    // lo que va a compás está cada vez en un sitio, y el reloj no se para al caerse: a dos horas distintas
    for (const h of lv.blocks.some((b) => b.motion) || lv.blades.length ? [0, 0.9] : [0]) { const st = guardado(lv, g, 0, 60, g.s / 60 + h), s = vuelta(lv, st); if (!sale(lv, s, 1) && !sale(lv, s, 1, 70)) preso.push(`${lv.id} arco ${g.n}${h ? ` a +${h} s` : ''}`); }
  }
  return { choca, preso };
}
// cada mapa es una cuenta aparte: se reparten entre hilos
if (!isMainThread) parentPort!.on('message', (n: number) => parentPort!.postMessage(repasa(n)));
else {
const cola = HACE.map((_, n) => n), todo = { choca: [] as string[], preso: [] as string[] };
const hecho = Promise.all(Array.from({ length: Math.min(8, Math.max(2, availableParallelism() - 2), cola.length) }, () => new Promise<void>((ok, mal) => { const w = new Worker(new URL(import.meta.url)), da = () => { const n = cola.shift(); if (n === undefined) void w.terminate().then(() => ok()); else w.postMessage(n); }; w.on('message', (r: typeof todo) => { todo.choca.push(...r.choca); todo.preso.push(...r.preso); da(); }); w.on('error', mal); da(); })));
test('tras un choque hay dos segundos libres: ningún arco suelta la nave delante de una barrera o de un hueco', async () => { await hecho; assert.deepEqual(todo.choca, []); });
test('desde cada arco se puede seguir, aunque se tarde un segundo en reaccionar', async () => { await hecho; assert.deepEqual(todo.preso, []); });
test('se sale despacio, se recupera el ritmo en unos segundos y lo de delante vuelve a estar entero', () => {
  const { lv, arcos } = con(3), g = arcos[4]!, st = guardado(lv, g, 0, 60, 60), roto = lv.blocks.find((b) => b.s0 > g.s + 200)!.id, viejo = lv.blocks[0]!.id; st.marks = [[viejo, 1], [roto, 2]];
  const n = vuelta(lv, st); assert.ok(n.v <= 32 && n.thr === 60 && n.t === st.t); assert.deepEqual(n.marks, [[viejo, 1]]);
  for (let k = 0; k < 360 && !n.dead; k++) step(lv, n, { dir: 0, jump: false, thr: 0 }); assert.equal(n.dead, 0); assert.equal(n.v, 60); assert.equal(newState(lv).sale, undefined);
});
}
