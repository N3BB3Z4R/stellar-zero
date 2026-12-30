import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { gates } from '../../src/render/street.ts'; import { aguanta, vuelta } from '../../src/run/vuelta.ts'; import { newState, step } from '../../src/sim/sim.ts';
import { guardado } from '../bot/salidas.ts'; import { acerca, cayendo, decide, limpio, medallaDe, nueva, quedan, salta, vigila } from '../../src/run/vidas.ts';
import { conserva } from '../../src/levels/medallas.ts'; import { sitio } from '../../src/run/caza.ts'; import { puntosDe } from '../../src/run/mods.ts'; import { falta, merecida } from '../../src/ui/cuenta.ts';
const S = { checkpoints: true, raiders: true, slow: false, wideWindow: false };

test('tres vidas: a la cuarta caída te alcanza', () => {
  const c = nueva(), v: string[] = [], q = [quedan(c)]; for (let i = 0; i < 4; i++) { c.caidas++; v.push(decide(c, S)); q.push(quedan(c)); }
  assert.deepEqual(v, ['vuelve', 'vuelve', 'vuelve', 'cazado']); assert.deepEqual(q, [3, 2, 1, 0, 0]);
});
test('sin enemigos se reaparece sin límite; sin puntos de control, cada caída empieza el mapa', () => {
  const c = nueva(); c.caidas = 40; assert.equal(decide(c, { ...S, raiders: false }), 'vuelve'); assert.equal(decide(c, { ...S, checkpoints: false }), 'empieza'); assert.equal(decide(c, { ...S, checkpoints: false, raiders: false }), 'empieza');
});
test('medallas: con caídas cuentan igual, el platino pide oro limpio y con enemigos, y las ayudas lo quitan todo', () => {
  const M = [60, 70, 80] as [number, number, number], con = (o: Partial<typeof S>, caidas = 0) => { const c = nueva(); vigila(c, { ...S, ...o }); vigila(c, S); c.caidas = caidas; return c; };
  assert.equal(medallaDe(59, M, con({})), 4); assert.equal(medallaDe(59, M, con({}, 1)), 3); assert.equal(medallaDe(59, M, con({ raiders: false })), 3); assert.equal(medallaDe(59, M, con({ checkpoints: false })), 4);
  assert.equal(medallaDe(65, M, con({})), 2); assert.equal(medallaDe(75, M, con({}, 3)), 1); assert.equal(medallaDe(81, M, con({})), 0); for (const o of [{ slow: true }, { wideWindow: true }]) assert.equal(medallaDe(59, M, con(o)), 0);
});
test('lo ganado no se pierde: el platino se conserva, vale los mismos puntos que el oro y las marcas viejas siguen', async () => {
  assert.equal(conserva(4, 1), 4); assert.equal(conserva(3, 4), 4); assert.equal(conserva(undefined, 2), 2); assert.equal(merecida(99, [60, 70, 80], 4), 4); assert.equal(falta(99, [60, 70, 80], 4), null);
  assert.equal(puntosDe({ a: { medal: 4 }, b: { medal: 3 }, c: { medal: 1 } }), 7);
  const G = globalThis as unknown as { localStorage: unknown }, mem = new Map<string, string>(); G.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  const { loadStore, saveStore } = await import('../../src/ui/store.ts'), s = loadStore(), id = LEVELS[0]!().id, otro = LEVELS[1]!().id; assert.equal(s.settings.checkpoints, true, 'puntos de control, de serie');
  s.best[id] = { time: 50, fuel: 9, chain: 1, shield: 25, medal: 4, assisted: false, date: '' }; s.best[otro] = { time: 70, fuel: 9, chain: 1, shield: 25, medal: 2, assisted: true, date: '' }; saveStore(s); const r = loadStore();
  assert.equal(r.best[id]!.medal, 4); assert.equal(r.best[otro]!.medal, 2); assert.equal(r.best[otro]!.assisted, true);
});
test('la máquina se acerca con cada caída y nunca más que a quien va despacio', () => {
  for (const v of [30, 45, 60, 75, 90]) { const d = [0, 1, 2, 3].map((n) => acerca(sitio(v), n)); assert.equal(d[0], sitio(v)); for (let i = 1; i < 4; i++) assert.ok(d[i]! <= d[i - 1]! && d[i]! >= 26, `${v}: ${d}`); } assert.ok(acerca(sitio(75), 3) < 60);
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
