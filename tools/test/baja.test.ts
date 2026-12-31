// La resolución que baja sola: baja hasta donde hace falta, vuelve si no sirve, no oscila y, si no hay manera, 30 firmes.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { Baja, PASO30, Ritmo } from '../../src/render/baja.ts';
/** Un teléfono de mentira: `pix` ms de gráfica a resolución entera, `fijo` lo que no depende de ella, y pantalla a `hz`. Devuelve los cambios de escalón y los por segundo del último tramo. */
function corre(seg: number, coste: (t: number) => { pix: number; fijo: number }, hz = 60) {
  const b = new Baja(), r = new Ritmo(), v = 1000 / hz, cambios: [number, number][] = []; let fin = 0, visto = 0, t = 0, i = 0, firmes = 0, hechos = 0;
  while (t < seg) { const c = coste(t), k = b.k; fin = Math.max(fin, visto - v) + Math.max(c.fijo, c.pix * k * k); let p = Math.max(visto + v, Math.ceil(fin / v - 1e-6) * v); if (b.firme) while (p - visto < PASO30) p += v; const dt = (p - visto) / 1000; visto = p; t += dt; const m = r.pon(dt); if (m) b.paso(m); if (b.i !== i) cambios.push([t, i = b.i]); if (t > seg - 20) { hechos++; if (b.firme) firmes++; } }
  return { b, cambios, fps: hechos / 20, firmes: firmes / hechos };
}
test('si va sobrado no toca nada', () => { const q = corre(120, () => ({ pix: 12, fijo: 5 })); assert.equal(q.cambios.length, 0); assert.equal(q.b.firme, false); });
test('baja hasta el escalón que llega a 60 y se queda', () => { const q = corre(120, () => ({ pix: 28, fijo: 5 })); assert.equal(q.b.k, 0.7); assert.ok(q.fps > 56, `${q.fps}`); assert.ok(q.cambios[1]![0] < 12, 'tarda demasiado en bajar'); });
test('no oscila: en diez minutos justo en el límite, pocos cambios', () => { const q = corre(600, () => ({ pix: 20, fijo: 5 })); assert.ok(q.cambios.length <= 13, `${q.cambios.length} cambios`); const ult = q.cambios.filter((c) => c[0] > 300); assert.ok(ult.length <= 4, `${ult.length} al final`); });
test('si el cuello no son los píxeles, devuelve la nitidez', () => { const q = corre(60, () => ({ pix: 8, fijo: 20 })); assert.equal(q.b.i, 0); assert.ok(q.cambios.length <= 4); assert.equal(q.b.firme, false, 'a 50 por segundo no se ata a 30'); });
test('si ni así llega a 45, 30 firmes', () => { for (const c of [{ pix: 90, fijo: 5 }, { pix: 8, fijo: 26 }]) for (const hz of [60, 120, 144]) { const q = corre(50, () => c, hz); assert.ok(q.firmes > 0.8, `${hz} Hz: ${q.firmes}`); assert.ok(q.fps > 28 && q.fps < 31.5, `${hz} Hz: ${q.fps}`); /* el medio de más son los tres segundos que prueba a soltarse */ } });
test('un tramo pesado baja y luego se recupera', () => { const q = corre(150, (t) => ({ pix: t > 10 && t < 40 ? 26 : 12, fijo: 5 })); assert.ok(q.cambios.some((c) => c[1] > 0)); assert.equal(q.b.i, 0); });
test('al soltar los 30, un segundo malo suelto no lo vuelve a atar; dos seguidos sí', () => {
  const ata = () => { const b = new Baja(); for (let i = 0; i < 60 && !b.firme; i++) b.paso(30); assert.ok(b.firme); let n = 0; while (b.firme && n++ < 200) b.paso(33.3); assert.ok(!b.firme); b.paso(33.3); /* el del cambio */ return b; };
  const a = ata(); for (const ms of [16.7, 30, 16.7, 16.7, 30, 16.7, 16.7]) a.paso(ms); assert.equal(a.firme, false); for (let i = 0; i < 60; i++) a.paso(16.7); assert.equal(a.firme, false);
  const c = ata(); c.paso(30); assert.equal(c.firme, false); c.paso(30); assert.equal(c.firme, true); });
test('un parón suelto no cuenta', () => { const r = new Ritmo(); for (let i = 0; i < 50; i++) r.pon(1 / 60); assert.equal(r.pon(3), 0); let m = 0; for (let i = 0; i < 70 && !m; i++) m = r.pon(1 / 60); assert.ok(Math.abs(m - 16.67) < 0.1); });
