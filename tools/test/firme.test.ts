// Marejada se pasa siempre: carril firme en cada marea y algo a la vista, suelo o mástil, dos segundos antes de cada decisión.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { TODOS } from '../../src/levels/index.ts'; import { firmes, mastil, pasos, suelos } from '../../src/render/asoma.ts'; import { tragado } from '../../src/sim/ola.ts';
for (const n of [30, 31, 32]) test(`mapa ${n}: en cada marea queda un carril de 6 m fuera del agua, sin más huecos que un salto`, () => {
  const lv = TODOS[n]!(), F = suelos(lv); assert.ok(lv.mareas?.length); for (const m of lv.mareas!) { let sin = 0, antes: [number, number] | null = null; for (let s = m.s0 + 1; s < m.s1; s++) {
    const L = firmes(lv, F, s).map((b) => [b.x0, b.x1] as [number, number]), ok = L.length > 0 && Math.max(...L.map((b) => b[1])) - Math.min(...L.map((b) => b[0])) >= 5.9; sin = ok ? 0 : sin + 1; assert.ok(sin <= 42, `m ${s}: ${sin} m sin firme`); if (!ok) { antes = null; continue; }
    if (antes) assert.ok(L.some((b) => Math.min(b[1], antes![1]) - Math.max(b[0], antes![0]) > 2.9), `m ${s}: el carril no empalma`); antes = [Math.min(...L.map((b) => b[0])), Math.max(...L.map((b) => b[1]))]; } }
});
test('la marea no se traga el carril firme', () => { const lv = TODOS[30]!(), b = lv.blocks.find((q) => q.seco)!, h = [{ a: b.s0 - 50, b: b.s1 + 50, p: 0 }]; assert.equal(tragado(h, b.s0 + 5, b), false); assert.equal(tragado(h, b.s0 + 5, { ...b, seco: false }), true); });
test('hay mástil en cada decisión con ola, más alto en las montañas', () => { const lv = TODOS[30]!(), P = pasos(lv); assert.ok(P.length > 20); assert.ok(P.every((p) => p.x1 - p.x0 >= 5.9 && mastil(lv, p.a) >= 12)); assert.ok(mastil(lv, 5800) > mastil(lv, 500) + 10); });
