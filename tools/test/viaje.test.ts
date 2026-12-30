// El viaje: los 42 en su orden, lo que abre cada mapa y que una partida de antes no pierda nada
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { TODOS } from '../../src/levels/index.ts';
import { abreCadena, alAcabar, deAntes, deDireccion, enObras, MUNDOS, numeroDe, parada, siguiente, VIAJE } from '../../src/levels/viaje.ts';
const ids = VIAJE.map((p) => p.id), nada = () => false;
test('son 42, tres por mundo, y el número de cada uno sirve ese mapa', () => {
  assert.equal(VIAJE.length, 42); assert.equal(new Set(ids).size, 42); assert.equal(new Set(MUNDOS).size, 14);
  VIAJE.forEach((p, i) => { assert.equal(p.puesto, i); const l = TODOS[p.n]!(); assert.equal(l.id, p.id, `el número ${p.n}`); if (!enObras(p.id)) assert.equal(l.world, p.mundo, p.id); /* las rectas de los mundos sin decorado usan el de otro */ assert.equal(p.id, `w${p.mundo + 1}l${p.k + 1}`); assert.equal(numeroDe(p.mundo), Math.floor(i / 3) + 1); });
  assert.equal(ids[0], 'w1l1'); assert.equal(ids[41], 'w11l3');
});
test('la cinta sale del propio mapa: en obras es la recta de prueba, y solo ella', () => {
  for (const p of VIAJE) { const l = TODOS[p.n]!(); assert.equal(enObras(p.id), l.hint === '' && l.blocks.length === 1, p.id); }
});
test('la dirección admite número e identificador', () => {
  assert.equal(deDireccion('w12l1'), parada('w12l1')!.n); assert.equal(deDireccion('0'), 0); assert.equal(deDireccion('39'), 39); assert.equal(parada(39), undefined);
});
test('de cero hasta el Corazón: cada mapa abre el que va detrás', () => {
  let a = abreCadena([], VIAJE, nada); assert.deepEqual(a, ['w1l1']);
  for (let i = 0; i < 41; i++) { a = alAcabar(a, ids[i]!, VIAJE, nada); assert.ok(a.includes(ids[i + 1]!), ids[i + 1]); if (i < 40) assert.ok(!a.includes(ids[i + 2]!)); assert.equal(siguiente(VIAJE[i]!.n)!.id, ids[i + 1]); }
  assert.equal(a.length, 42); assert.equal(siguiente(VIAJE[41]!.n), undefined);
});
test('lo que está en obras se deja jugar y no corta el paso', () => {
  const ob = (i: string) => i === 'w1l2' || i === 'w1l3', a = alAcabar(['w1l1'], 'w1l1', VIAJE, ob); for (const i of ['w1l1', 'w1l2', 'w1l3', 'w2l1']) assert.ok(a.includes(i), i); assert.deepEqual(alAcabar(['w1l1', 'w1l2'], 'w1l2', VIAJE, ob), ['w1l1', 'w1l2', 'w1l3', 'w2l1']); assert.deepEqual(alAcabar(['w1l1'], 'w1l3', VIAJE, ob), ['w1l1']);
});
test('una partida de los siete mundos no pierde nada y tiene abiertos los intercalados', () => {
  const hechos = [1, 2, 3, 4, 5, 6, 7].flatMap((w) => [1, 2, 3].map((k) => `w${w}l${k}`)), a = abreCadena(deAntes(21, hechos)); for (const h of hechos) assert.ok(a.includes(h), h);
  for (const w of [12, 14, 13, 8]) assert.ok(a.includes(`w${w}l1`), `w${w}l1`);
  const b = abreCadena(deAntes(5, hechos.slice(0, 4))); for (const h of hechos.slice(0, 5)) assert.ok(b.includes(h), h); assert.ok(!b.includes('w6l1'));
});
