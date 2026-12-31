// Lo que suaviza el dibujo de la nave y de la marca: que no rebote, que no se quede atrás y que dé lo mismo a cualquier ritmo de fotogramas.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Colchon, muelle, sigue } from '../../src/render/soltura.ts'; import { Compas } from '../../src/run/compas.ts';

test('volantazo: la nave dibujada nunca se separa más de 0,75 m, no se pasa al parar y da igual a 30, 60 y 144 imágenes', () => {
  const fin: number[] = []; for (const hz of [30, 60, 144]) { const o = { x: 0, v: 0 }; let x = 0, peor = 0, pasa = 0; const dt = 1 / hz; for (let t = dt; t < 1.0001; t += dt) { const u = t <= 0.5001 ? 15 : 0; x += u * dt; sigue(o, x, u, 30, 0.3, dt); peor = Math.max(peor, Math.abs(o.x - x)); if (!u) pasa = Math.max(pasa, o.x - x); if (Math.abs(t - 0.6) < dt / 2) fin.push(o.x); } assert.ok(peor < 0.75, `${hz}: ${peor}`); assert.ok(pasa < 0.01, `${hz}: se pasa ${pasa}`); }
  assert.ok(Math.max(...fin) - Math.min(...fin) < 0.12, String(fin));
});
test('caída de 20 m/s: el dibujo no se clava en un fotograma, no atraviesa la losa y se asienta en menos de medio segundo', () => {
  const c = new Colchon(), dt = 1 / 60, y = (t: number) => Math.max(0, 6 - 20 * t); let ant = 0, corte = 0, abajo = 0, tarde = 0; let va = 0; for (let t = 0; t < 1.2; t += dt) { const q = y(t), o = c.pon(t * 90, q, q <= 0, Math.max(0, 0.3 - t), dt), Y = q + o, v = (Y - ant) / dt; if (t > 0.1) corte = Math.max(corte, Math.abs(v - va)); va = v; ant = Y; abajo = Math.min(abajo, o); if (Math.abs(o) > 0.02 && t > 0.3) tarde = t; }
  assert.ok(corte < 9, `corte ${corte} de 20`); assert.ok(abajo > -0.3, String(abajo)); assert.ok(tarde < 0.75, String(tarde));
});
test('una losa que sube y un salto de sitio no dejan a la nave colgada', () => { const c = new Colchon(); for (let i = 0; i < 60; i++) c.pon(i * 1.5, i * 0.05, true, 0, 1 / 60); assert.ok(Math.abs(c.o.x) < 0.02); assert.ok(Math.abs(c.cuesta.x - 0.0333) < 0.004); c.pon(5000, 80, true, 0, 1 / 60); assert.equal(c.o.x, 0); });
test('el muelle llega y se queda', () => { const o = { x: 3, v: 0 }; for (let i = 0; i < 120; i++) muelle(o, 1, 12, 1 / 60); assert.ok(Math.abs(o.x - 1) < 1e-3); });
test('compás: con la hora redondeada a milisegundos o con temblor, los fotogramas duran lo mismo y el reloj no se adelanta', () => {
  for (const [hz, ruido] of [[60, 0], [60, 3], [144, 0.7]] as const) { const c = new Compas(), d: number[] = []; let ult = 0, suma = 0, s = 7; for (let i = 1; i <= 1200; i++) { s = (s * 16807) % 2147483647; const t = Math.round((i / hz) * 1000 + (s / 2147483647 - 0.5) * ruido) / 1000, q = c.pon(t - ult); ult = t; suma += q; if (i > 60) d.push(q); }
    assert.ok(Math.max(...d) - Math.min(...d) < (0.12 / hz), `${hz}/${ruido}: ${Math.min(...d)}..${Math.max(...d)}`); assert.ok(Math.abs(suma - ult) < 2.5 / hz, `${suma} ${ult}`); }
});
test('compás: un fotograma perdido cuenta doble, y al cambiar de 144 a 60 no se queda atrás', () => { const c = new Compas(); let r = 0, s = 0; for (let i = 0; i < 200; i++) { const q = i % 50 === 49 ? 2 / 60 : 1 / 60; r += q; const d = c.pon(q); s += d; assert.ok(Math.abs(d - q) < 0.002); } for (let i = 0; i < 400; i++) { r += 1 / 144; s += c.pon(1 / 144); } for (let i = 0; i < 400; i++) { r += 1 / 60; s += c.pon(1 / 60); } assert.ok(Math.abs(r - s) < 0.03, `${r} ${s}`); });
