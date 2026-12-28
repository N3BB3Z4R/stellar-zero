import test from 'node:test';
import assert from 'node:assert/strict';
import { falta, merecida } from '../../src/ui/cuenta.ts';

const C = [47.22, 54.79, 72.56] as const;
test('lo que falta para la medalla siguiente', () => {
  assert.deepEqual(falta(60, C, 1), { m: 2, d: 5.21, c: 54.79 });
  assert.deepEqual(falta(80, C, 0), { m: 1, d: 7.44, c: 72.56 });
  assert.equal(falta(46.5, C, 3), null);
  assert.equal(falta(50, C, 3), null, 'un oro ganado con otros cortes sigue siendo oro');
});
test('marcas de antes que ya bajan del corte de ahora', () => {
  assert.deepEqual(falta(46.5, C, 2), { m: 3, d: 0, c: 47.22 });
  assert.deepEqual(falta(70, C, 0), { m: 1, d: 0, c: 72.56 });
  assert.deepEqual(falta(46.5, C, 0), { m: 3, d: 0, c: 47.22 });
});

test('una marca de antes se lleva la medalla de ahora, y ninguna baja', () => {
  assert.equal(merecida(46.5, C, 1), 3);
  assert.equal(merecida(50, C, 0), 2);
  assert.equal(merecida(60, C, 0), 1);
  assert.equal(merecida(80, C, 0), 0);
  assert.equal(merecida(80, C, 3), 3, 'un oro ganado con otros cortes sigue siendo oro');
});
