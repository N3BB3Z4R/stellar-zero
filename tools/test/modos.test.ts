// Los tres modos de un mapa: cuándo se abre cada uno, sus marcas por separado y lo que ponen en la chapa
import { test } from 'node:test'; import assert from 'node:assert/strict';
const caja = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => void caja.set(k, v), removeItem: (k: string) => void caja.delete(k) };
const { avanzaSiempre, chapaDe, completa, marcas, modoAbierto, modoPara, tambienTres } = await import('../../src/run/modos.ts'), { loadStore, saveStore } = await import('../../src/ui/store.ts'), { rev } = await import('../../src/levels/rev.ts');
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
test('Rush sin caídas vale por Three Lives: se queda la marca si no había o es mejor', () => {
  caja.clear(); const s = loadStore(); tambienTres(s, 'w1l1', R(60)); assert.equal(s.tres.w1l1!.time, 60); assert.ok(chapaDe(s, 'w1l1').tres); assert.ok(!chapaDe(s, 'w1l1').rush);
  tambienTres(s, 'w1l1', R(70)); assert.equal(s.tres.w1l1!.time, 60); tambienTres(s, 'w1l1', R(50)); assert.equal(s.tres.w1l1!.time, 50); s.tres.w1l1 = R(40, 0, true); tambienTres(s, 'w1l1', R(55)); assert.equal(s.tres.w1l1!.time, 55);
});
test('una marca de Rush de antes da la calavera solo si su fantasma no se para ni vuelve atrás', () => {
  const F = (n: number, cae = -1) => Array.from({ length: n }, (_, i) => [cae < 0 || i < cae ? i * 7 : (i - 12) * 7, 0, 0]).flat();
  assert.ok(avanzaSiempre(F(200))); assert.ok(!avanzaSiempre(F(200, 90))); assert.ok(!avanzaSiempre(F(12))); assert.ok(!avanzaSiempre(undefined));
  const con = (ghost: number[], mas = {}) => { caja.clear(); const s = loadStore(); s.rush.w1l1 = { ...R(45), ghost, ...mas }; saveStore(s); return loadStore(); };
  assert.equal(con(F(200)).tres.w1l1?.time, 45); assert.equal(con(F(200, 90)).tres.w1l1, undefined); assert.equal(con(F(200), { assisted: true }).tres.w1l1, undefined);
});
