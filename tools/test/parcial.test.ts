import { test } from 'node:test'; import assert from 'node:assert/strict';
import { parcial, pasaPor } from '../../src/run/parcial.ts';
/** Fantasma a partir de sus metros, uno por décima. */
const f = (...m: number[]) => m.flatMap((s) => [s, 0, 0]), casi = (a: number | undefined, b: number) => assert.ok(a !== undefined && Math.abs(a - b) < 1e-9, `${a} no es ${b}`);
test('el parcial interpola entre las dos muestras del fantasma', () => { casi(pasaPor(f(0, 5, 10, 15), 7.5), 0.15); casi(pasaPor(f(0, 5, 10, 15), 10), 0.2); casi(parcial(f(0, 5, 10, 15), 7.5, 0.1), -0.05); casi(parcial(f(0, 5, 10, 15), 7.5, 0.5), 0.35); });
test('lo que uno ya se ha pasado del control se descuenta', () => { casi(parcial(f(0, 5, 10), 5, 0.12, 6, 50), 0); casi(parcial(f(0, 5, 10), 5, 0.12, 4, 50), 0.02); casi(parcial(f(0, 5, 10), 5, 0.1, 5, 0), 0); });
test('con caídas vale la última vez que cruza el metro', () => {
  casi(pasaPor(f(0, 10, 20, 30, 5, 15, 25), 12), 0.47); // cruzó volando, cayó y volvió a pasar
  casi(pasaPor(f(0, 10, 20, 30, 20, 30), 20), 0.2); // reaparece en el propio control: ya lo había cruzado
  casi(pasaPor(f(0, 10, 20, 30, 19.99, 30), 20), 0.2); // lo mismo, con el redondeo a centímetros
});
test('sin mejor vuelta, con una rota o si no llega, no sale nada', () => { for (const g of [undefined, null, [], [1], f(5), f(0, 5, 10), [NaN, NaN, NaN, NaN, NaN, NaN]]) assert.equal(parcial(g, 50, 3), undefined); });
