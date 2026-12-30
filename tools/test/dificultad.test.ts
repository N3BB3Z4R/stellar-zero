import { test } from 'node:test'; import assert from 'node:assert/strict';
import { DIFICULTAD } from '../../src/levels/dificultad.ts'; import { VIAJE } from '../../src/levels/viaje.ts';
test('los 42 mapas del viaje, y solo ellos, llevan de uno a cinco galones', () => {
  assert.deepEqual(Object.keys(DIFICULTAD).sort(), VIAJE.map((p) => p.id).sort()); for (const [id, n] of Object.entries(DIFICULTAD)) assert.ok(Number.isInteger(n) && n >= 1 && n <= 5, `${id}: ${n}`);
});
