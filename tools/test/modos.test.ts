// Los tres modos de un mapa: cuándo se abre cada uno, sus marcas por separado y lo que ponen en la chapa
import { test } from 'node:test'; import assert from 'node:assert/strict';
const caja = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => void caja.set(k, v), removeItem: (k: string) => void caja.delete(k) };
const { chapaDe, completa, marcas, modoAbierto, modoPara } = await import('../../src/run/modos.ts'), { loadStore, saveStore } = await import('../../src/ui/store.ts'), { rev } = await import('../../src/levels/rev.ts');
const R = (time: number, medal: 0 | 1 | 2 | 3 = 0, assisted = false) => ({ time, fuel: 9, chain: 1, shield: 25, medal, assisted, date: '', ghost: [1, 2, 3], mapa: rev('w1l1') });

test('cada modo se abre al acabar el de antes en ese mapa, con o sin medalla, y solo en ese', () => {
  const s = loadStore(), abre = (id = 'w1l1') => [0, 1, 2].map((m) => modoAbierto(s, id, m as 0)); assert.deepEqual(abre(), [true, false, false]); assert.equal(modoPara(s, 'w1l1', 2), 0);
  s.best.w1l1 = R(99); assert.deepEqual(abre(), [true, true, false]); assert.equal(modoPara(s, 'w1l1', 2), 1); s.rush.w1l1 = R(98); assert.deepEqual(abre(), [true, true, true]); assert.equal(modoPara(s, 'w1l1', 2), 2); assert.equal(modoPara(s, 'w1l1', 0), 0);
  assert.deepEqual(abre('w1l2'), [true, false, false]); s.settings.abreTodos = true; assert.deepEqual(abre('w1l2'), [true, true, true]);
});
test('las marcas y los fantasmas de cada modo van aparte y se guardan', () => {
  caja.clear(); const s = loadStore(); marcas(s, 0).w1l1 = R(50, 3); marcas(s, 1).w1l1 = R(45); marcas(s, 2).w1l1 = R(47); s.alas.push('w1l1'); s.modo = 1; saveStore(s); const r = loadStore();
  assert.deepEqual([0, 1, 2].map((m) => marcas(r, m as 0).w1l1!.time), [50, 45, 47]); assert.deepEqual(marcas(r, 2).w1l1!.ghost, [1, 2, 3]); assert.equal(r.modo, 1); assert.ok(completa(chapaDe(r, 'w1l1')));
});
test('la chapa: el metal es de Run, los sellos piden acabar sin ayudas y las alas van solas', () => {
  caja.clear(); const s = loadStore(); assert.deepEqual(chapaDe(s, 'w1l1'), { medal: 0, rush: false, tres: false, alas: false });
  s.best.w1l1 = R(50, 2); s.rush.w1l1 = R(45, 0, true); assert.deepEqual(chapaDe(s, 'w1l1'), { medal: 2, rush: false, tres: false, alas: false }); s.rush.w1l1 = R(45); s.alas.push('w1l1'); assert.deepEqual(chapaDe(s, 'w1l1'), { medal: 2, rush: true, tres: false, alas: true }); assert.ok(!completa(chapaDe(s, 'w1l1')));
});
