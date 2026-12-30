// Lo que podría moverse al cambiar el orden de juego: el número de cada mapa, su caudillo, su aspecto y la ruta de La Huida
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { TODOS } from '../../src/levels/index.ts'; import { enObras, parada, VIAJE } from '../../src/levels/viaje.ts';
import { cual } from '../../src/fx/jefe_modelo.ts'; import { aspecto } from '../../src/render/propio.ts'; import { lookOf, WORLDS } from '../../src/render/worlds.ts';
import { mulberry } from '../../src/render/geo.ts'; import { ruta } from '../../src/run/ruta.ts';
// Escrito a mano a propósito: retos, partidas y enlaces guardan estos números
const FIJOS = 'w1l1 w1l2 w1l3 w2l1 w2l2 w2l3 w3l1 w3l2 w3l3 w4l1 w4l2 w4l3 w5l1 w5l2 w5l3 w6l1 w6l2 w6l3 w7l1 w7l2 w7l3 w8l1 . . . . . . w8l2 w8l3 w9l1 w9l2 w9l3 w10l1 w10l2 w10l3 w11l1 w11l2 w11l3 . . w12l1 w12l2 w12l3 w13l1 w13l2 w13l3 . w14l1 w14l2 w14l3'.split(' ');
test('cada número abre el mapa de siempre, del 0 al 50', () => { assert.equal(TODOS.length, 51); FIJOS.forEach((id, n) => { const l = TODOS[n]!(); if (id === '.') assert.equal(parada(n), undefined, `${n} es muestra`); else assert.equal(l.id, id, `${n}`); }); });
test('el caudillo y el aspecto van con el mundo del mapa, no con su puesto', () => {
  for (const p of VIAJE) { const l = TODOS[p.n]!(); assert.equal(l.world, p.mundo, p.id); assert.equal(l.index % 3, p.k, p.id); /* los decorados eligen por index % 3 */
    if (!enObras(p.id)) { assert.equal(!!l.duelo, p.k === 2, p.id); if (l.duelo) assert.equal(cual(l), p.mundo, p.id); }
    const a = aspecto(l.world, p.k, {}); assert.deepEqual(a, lookOf(p.mundo, p.k)); assert.equal(a.name, WORLDS[p.mundo]!.name); }
});
test('La Huida: con la misma semilla, la misma ruta, en el orden del viaje', () => {
  for (const larga of [false, true]) for (let z = 1; z < 60; z++) { const a = ruta(mulberry(z), larga); assert.deepEqual(a, ruta(mulberry(z), larga)); const q = a.map((n) => parada(n)!); q.forEach((p, i) => { assert.ok(!enObras(p.id)); if (i) assert.ok(p.puesto > q[i - 1]!.puesto); }); if (!larga) { assert.equal(a.length, 7); assert.equal(new Set(q.map((p) => p.mundo)).size, 7); } else assert.equal(a.length, VIAJE.filter((p) => !enObras(p.id)).length); }
});
