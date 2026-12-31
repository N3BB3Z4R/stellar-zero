import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { gates } from '../../src/render/street.ts'; import { aguanta, vuelta } from '../../src/run/vuelta.ts'; import { newState, step } from '../../src/sim/sim.ts';
import { guardado } from '../bot/salidas.ts'; import { acerca, cayendo, decide, limpia, limpio, medallaDe, nueva, quedan, salta, vigila } from '../../src/run/caidas.ts';
import { conserva } from '../../src/levels/medallas.ts'; import { sitio } from '../../src/run/caza.ts'; import { puntosDe } from '../../src/run/mods.ts'; import { falta, merecida } from '../../src/ui/cuenta.ts';
const S = { raiders: true, wideWindow: false }, trasCaer = (n: number) => { const c = nueva(); c.caidas = n; return c; };

test('en Run y Rush las caídas no tienen límite: al último control siempre; el mapa solo empieza otra vez si no hay ninguno al que volver', () => {
  for (const m of [0, 1] as const) for (const n of [1, 3, 40]) { assert.equal(decide(m, trasCaer(n), true), 'vuelve'); assert.equal(decide(m, trasCaer(n), false), 'empieza'); assert.equal(quedan(m, trasCaer(n)), undefined); }
});
test('en Three Lives la tercera caída devuelve a la salida', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => quedan(2, trasCaer(n))), [3, 2, 1, 0, 0]); assert.deepEqual([1, 2, 3].map((n) => decide(2, trasCaer(n), true)), ['vuelve', 'vuelve', 'empieza']); assert.equal(decide(2, trasCaer(1), false), 'empieza');
});
test('medallas: con caídas cuentan igual; las alas piden no caerse, a cualquier tiempo; las ayudas lo quitan todo', () => {
  const M = [60, 70, 80] as [number, number, number], con = (o: Partial<typeof S>, caidas = 0) => { const c = nueva(); vigila(c, { ...S, ...o }); vigila(c, S); c.caidas = caidas; return c; };
  assert.equal(medallaDe(59, M, con({})), 3); assert.equal(medallaDe(59, M, con({}, 9)), 3); assert.equal(medallaDe(59, M, con({ raiders: false })), 0);
  assert.deepEqual([con({}), con({}, 1), con({ raiders: false }), con({ wideWindow: true })].map(limpia), [true, false, false, false]);
  assert.equal(medallaDe(65, M, con({})), 2); assert.equal(medallaDe(75, M, con({}, 3)), 1); assert.equal(medallaDe(81, M, con({})), 0); assert.equal(medallaDe(59, M, con({ wideWindow: true })), 0);
});
test('lo ganado no se pierde: el platino de antes se lee como oro y alas, y las marcas viejas siguen', async () => {
  assert.equal(conserva(3, 1), 3); assert.equal(conserva(undefined, 2), 2); assert.equal(merecida(99, [60, 70, 80], 3), 3); assert.equal(falta(99, [60, 70, 80], 3), null);
  assert.equal(puntosDe({ a: { medal: 3 }, b: { medal: 3 }, c: { medal: 1 } }), 7);
  const G = globalThis as unknown as { localStorage: unknown }, mem = new Map<string, string>(); G.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  const { loadStore, saveStore } = await import('../../src/ui/store.ts'), s = loadStore(), id = LEVELS[0]!().id, otro = LEVELS[1]!().id;
  s.best[id] = { time: 50, fuel: 9, chain: 1, shield: 25, medal: 4 as 3, assisted: false, date: '' }; s.best[otro] = { time: 70, fuel: 9, chain: 1, shield: 25, medal: 2, assisted: true, date: '' }; saveStore(s); const r = loadStore();
  assert.equal(r.best[id]!.medal, 3); assert.deepEqual(r.alas, [id]); saveStore(r); assert.deepEqual([loadStore().best[id]!.medal, loadStore().alas], [3, [id]]); assert.equal(r.best[otro]!.medal, 2); assert.equal(r.best[otro]!.assisted, true);
});
test('la máquina se acerca con cada caída seguida, nunca más que a quien va despacio, y a partir de la tercera ya no', () => {
  for (const v of [30, 45, 60, 75, 90]) { const d = [0, 1, 2, 3].map((n) => acerca(sitio(v), n)); assert.equal(d[0], sitio(v)); for (let i = 1; i < 4; i++) assert.ok(d[i]! <= d[i - 1]! && d[i]! >= 26, `${v}: ${d}`); for (const n of [4, 40]) assert.equal(acerca(sitio(v), n), d[3]); } assert.ok(acerca(sitio(75), 3) < 60);
});
test('el reloj sigue al volver y la grabación no se rebobina', () => {
  const lv = LEVELS[4]!(), g = gates(lv).filter((a) => a.n)[1]!, cp = guardado(lv, g, 0, 60, 20), n = vuelta(lv, cp, 31.5); assert.equal(n.t, 31.5); assert.equal(vuelta(lv, cp).t, 20); assert.equal(vuelta(lv, newState(lv), 7).t, 7); step(lv, n, { dir: 0, jump: false, thr: 0 }); assert.ok(n.t > 31.5);
  const rec: number[] = []; for (let i = 0; i < 100; i++) rec.push(i * 6, 0, 0); for (let i = 0; i < 100; i++) rec.push(300 + i * 6, 0, 0); assert.ok(salta(rec, 99) && !salta(rec, 98) && !salta(rec, 199));
  assert.deepEqual(limpio(rec, 2, 9), [2, 9]); const [a, b] = limpio(rec, 5, 18); assert.ok(a > 10 && b === 18); assert.deepEqual(cayendo({ s: 9, x: 1, y: 0, v: 50, vx: 0, vy: 0, dead: 1 }, 1, 40), [9, 1, 0]); assert.ok(cayendo({ s: 9, x: 1, y: 0, v: 50, vx: 0, vy: 0, dead: 2 }, 1, 40)[2] < -10);
});
test('a cualquier hora que se vuelva hay dos segundos libres, desde los arcos y desde la salida', () => {
  const mal: string[] = []; for (const f of LEVELS) { const lv = f(), sale = [newState(lv), ...gates(lv).filter((g) => g.n).map((g) => guardado(lv, g, 0, 60, g.s / 60))]; if (!lv.blocks.some((b) => b.motion)) continue;
    sale.forEach((cp, i) => { for (let k = 1; k <= 16; k++) { const t = cp.t + k * 0.61, l = aguanta(lv, vuelta(lv, cp, t), 2); if (l < 1.99) mal.push(`${lv.id} arco ${i} +${(k * 0.61).toFixed(1)} s: ${l.toFixed(2)}`); } }); }
  assert.deepEqual(mal, []);
});
