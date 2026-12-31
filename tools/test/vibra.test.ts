import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Vibra } from '../../src/ui/vibra.ts';
const mando = (extra: object, x = 1) => ({ index: 0, axes: [x, 0], buttons: [], ...extra });
test('un golpe llega al mando en uso, se apaga solo y en pausa se corta', () => {
  const o: any[] = []; let cortes = 0; const v = new Vibra(() => true, () => [null, mando({ vibrationActuator: { playEffect: (_: string, q: any) => { o.push(q); return Promise.resolve(); }, reset: () => { cortes++; return Promise.resolve(); } } })]);
  v.paso(0.1, true); assert.equal(o.length, 0); v.evento({ t: 'crash' }); v.paso(0.1, true); assert.equal(o[0].strongMagnitude, 1); assert.ok(o[0].duration < 500);
  for (let i = 0; i < 40; i++) v.paso(0.05, true); const n = o.length; for (let i = 0; i < 20; i++) v.paso(0.05, true); assert.equal(o.length, n);
  v.retumba(5); v.paso(0.1, true); assert.ok(o.at(-1).strongMagnitude <= 1); v.paso(0.1, false); assert.equal(cortes, 1);
});
test('apagada, con teclado, sin motores o con un navegador que se niega: nada y sin errores', async () => {
  let n = 0; const m = (x: number) => () => [mando({ vibrationActuator: { playEffect: () => { n++; return Promise.reject(new Error('no')); } } }, x)];
  const quieta = new Vibra(() => false, m(1)); quieta.golpe(1); quieta.paso(0.1, true); const tecla = new Vibra(() => true, m(0)); tecla.golpe(1); tecla.paso(0.1, true); assert.equal(n, 0);
  const niega = new Vibra(() => true, m(1)); niega.golpe(1); niega.paso(0.1, true); assert.equal(n, 1); await new Promise((r) => setTimeout(r, 5));
  for (const l of [() => [mando({})], () => [mando({ vibrationActuator: null, hapticActuators: [] })], () => { throw new Error('prohibido'); }]) { const v = new Vibra(() => true, l as any); v.golpe(1); v.paso(0.1, true); v.paso(0.1, false); }
  let p = 0; const vieja = new Vibra(() => true, () => [mando({ hapticActuators: [{ pulse: (k: number) => { p = k; return Promise.resolve(); } }] })]); vieja.golpe(0.5); vieja.paso(0.1, true); assert.equal(p, 0.5);
});
test('teléfono: un golpe un pulso, más fuerte más largo, los temblores pequeños callan, los grandes momentos laten y en pausa se corta', () => {
  const o: any[] = [], v = new Vibra(() => true, () => [], (p) => { o.push(p); }), pasa = (n: number) => { for (let i = 0; i < n; i++) v.paso(1 / 60, true); };
  for (let i = 0; i < 120; i++) { v.sacude(0.004); v.paso(1 / 60, true); } assert.equal(o.length, 0); // temblor de fondo
  v.evento({ t: 'land', v: 12 } as any); pasa(60); assert.equal(o.length, 1); const flojo = o.pop(); v.evento({ t: 'land', v: 35 } as any); pasa(60); assert.equal(o.length, 1); assert.ok((o.pop()) > flojo * 1.5);
  v.evento({ t: 'crash' } as any); pasa(6); assert.ok(Array.isArray(o[0]) && v.ocupado); pasa(60); assert.ok(!v.ocupado); o.length = 0;
  for (let i = 0; i < 120; i++) { v.retumba(1); v.paso(1 / 60, true); } assert.ok(o.length >= 7 && o.length <= 13, String(o.length)); assert.ok(o.reduce((s, x) => s + x, 0) < 700); o.length = 0; pasa(30); assert.equal(o.length, 0);
  v.evento({ t: 'crash' } as any); pasa(6); o.length = 0; v.paso(1 / 60, false); assert.deepEqual(o, [0]); v.paso(1 / 60, false); assert.deepEqual(o, [0]);
});
test('teléfono: apagada, nada; con un mando en la mano, solo el mando', () => {
  const o: unknown[] = []; const v = new Vibra(() => false, () => [], (p) => { o.push(p); }); v.golpe(1); v.retumba(1); v.paso(0.1, true); assert.equal(o.length, 0);
  let n = 0; const w = new Vibra(() => true, () => [mando({ vibrationActuator: { playEffect: () => { n++; return Promise.resolve(); } } })], (p) => { o.push(p); }); w.golpe(1); w.paso(0.1, true); assert.equal(n, 1); assert.equal(o.length, 0);
});
