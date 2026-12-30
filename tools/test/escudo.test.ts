// El escudo: de 0 a 100, cuatro golpes, uno más mata; vuelve solo hasta la mitad y el resto está en las franjas azules.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { Builder } from '../../src/levels/builder.ts'; import { Kit } from '../../src/levels/kit.ts'; import { escudoPrueba } from '../../src/levels/prueba-escudo.ts';
import { kitDe } from '../../src/run/mods.ts'; import { alCruzar } from '../../src/run/vuelta.ts';
import { golpe, newState, step, topAt } from '../../src/sim/sim.ts'; import { Curve } from '../../src/track/curve.ts'; import { T } from '../../src/sim/tuning.ts'; import type { Block, Input, Level, SimEvent, State } from '../../src/sim/types.ts';
import { search } from '../bot/plan.ts';
const META = { id: 't', world: 0, index: 0, name: '', hint: '', g: 38, bpm: 120 }, quieto: Input = { dir: 0, jump: false, thr: 0 };
const pista = (f: (b: Builder) => void = (b) => { b.floor(6000, -2, 2); }): Level => { const b = new Builder(META); f(b); return b.build(); };
const pasa = (lv: Level, st: State, s: number, ev: SimEvent[] | null = null) => { for (let k = Math.round(s * 120); k > 0 && !st.dead; k--) { step(lv, st, quieto, ev); st.fuel = 80; } };
/** Un golpe en cuanto se puede. */
const pega = (lv: Level, st: State, n?: number) => { while (st.grazeCd > 0) step(lv, st, quieto); assert.ok(golpe(st, 1, null, n)); };

test('cuatro golpes dejan el escudo a cero y la nave viva; el quinto mata', () => {
  const lv = pista(), st = newState(lv); for (const q of [75, 50, 25, 0]) { pega(lv, st); assert.equal(st.shield, q); assert.equal(st.dead, 0); } pega(lv, st); assert.equal(st.dead, 1);
});
test('un golpe gordo quita la mitad, y por encima de cero ninguno mata', () => {
  const lv = pista(), st = newState(lv); pega(lv, st, T.golpeGordo); assert.equal(st.shield, 50); pega(lv, st); pega(lv, st, T.golpeGordo); assert.equal(st.shield, 0); assert.equal(st.dead, 0); pega(lv, st); assert.equal(st.dead, 1);
});
test('tras un golpe, un segundo intocable', () => {
  const lv = pista(), st = newState(lv); assert.ok(golpe(st, 0, null)); pasa(lv, st, 0.98); assert.ok(!golpe(st, 0, null)); assert.equal(st.shield, 75); pasa(lv, st, 0.04); assert.ok(golpe(st, 0, null)); assert.equal(st.shield, 50);
});
test('a los 6 s sin daño vuelve una placa en 1 s, otra 3 s después, y ahí se para', () => {
  const lv = pista(), st = newState(lv), ev: SimEvent[] = []; st.shield = 25; golpe(st, 0, null); assert.equal(st.shield, 0);
  pasa(lv, st, 5.99, ev); assert.equal(st.shield, 0); pasa(lv, st, 0.51); assert.ok(st.shield > 11 && st.shield < 14, String(st.shield)); pasa(lv, st, 0.51, ev); assert.equal(st.shield, 25); pasa(lv, st, 1.95, ev); assert.equal(st.shield, 25); pasa(lv, st, 1.05, ev); assert.equal(st.shield, 50);
  pasa(lv, st, 25, ev); assert.equal(st.shield, 50); assert.deepEqual(ev.filter((e) => e.t === 'placa').map((e) => (e as { n: number }).n), [1, 2]);
  const a = newState(lv); golpe(a, 0, null); pasa(lv, a, 30); assert.equal(a.shield, 75, 'por encima de la mitad no sube solo');
});
test('un golpe a medias vuelve a empezar la cuenta', () => {
  const lv = pista(), st = newState(lv); st.shield = 25; golpe(st, 0, null); pasa(lv, st, 6.5); golpe(st, 0, null); assert.equal(st.shield, 0); assert.equal(st.dead, 0); pasa(lv, st, 5.9); assert.equal(st.shield, 0); pasa(lv, st, 1.2); assert.equal(st.shield, 25);
});
test('la franja azul llena a 50 por segundo hasta 100 y no se pasa', () => {
  const k = new Kit(META).map(Array<string>(20).fill('00000')).map(Array<string>(20).fill('sssss')).map(Array<string>(10).fill('00000')), lv = k.build(), st = newState(lv), s0 = lv.blocks.find((b) => b.surf === 'escudo')!.s0; st.v = st.thr = 60; st.shield = 50; st.calma = -1e6;
  while (st.surf !== 'escudo') step(lv, st, quieto); assert.ok(st.s >= s0); const n0 = st.shield; pasa(lv, st, 0.5); assert.ok(Math.abs(st.shield - n0 - 25) < 0.1, String(st.shield)); pasa(lv, st, 1); assert.equal(st.shield, 100);
});
/** Metros antes de la franja desde los que se ve seguida, con la cámara 6 m por encima del suelo: lo que la tapa son las crestas. */
const aLaVista = (lv: Level, b: Block): number => {
  const cu = new Curve(lv.curve, lv.length), o = new Float64Array(12), alto = (s: number) => { const q = lv.blocks.find((k) => k.role === 'floor' && !k.atajo && s >= k.s0 && s <= k.s1); return q ? topAt(q, s) : null; };
  const en = (s: number, y: number) => { cu.at(s, 0, y, o); return [o[0]!, o[1]!, o[2]!] as const; }, Q = en((b.s0 + b.s1) / 2, topAt(b, (b.s0 + b.s1) / 2) + 0.2); let d = 0;
  for (let m = 10; m <= 200; m += 10) { const s = b.s0 - m, y = alto(s); if (y === null) continue; /* hueco: ahí se va por el aire */ const P = en(s, y + 6); for (let k = s + 5; k < b.s0; k += 5) { const h = alto(k); if (h === null) continue; const G = en(k, h), f = Math.hypot(G[0] - P[0], G[2] - P[2]) / Math.hypot(Q[0] - P[0], Q[2] - P[2]); if (f < 1 && P[1] + (Q[1] - P[1]) * f < G[1]) return d; } d = m; }
  return d;
};
test('las franjas de la lista están quietas en la ruta, se ven venir y recargan 50 por segundo', () => {
  for (const f of LEVELS) { const lv = f(); for (const b of lv.blocks.filter((q) => q.surf === 'escudo')) {
    const m = `${lv.id}, franja del m ${Math.round(b.s0)}`, st = newState(lv), d = aLaVista(lv, b); assert.ok(!b.trigger && !b.motion && !b.atajo, m); assert.ok(d >= 120, `${m}: solo se ve desde ${d} m`);
    Object.assign(st, { s: b.s0 + 2, x: (b.x0 + b.x1) / 2, y: topAt(b, b.s0 + 2), v: 60, thr: 60, shield: 25, calma: -1e6 }); step(lv, st, quieto); assert.equal(st.surf, 'escudo', m); const n = st.shield; pasa(lv, st, 0.3); assert.equal(st.dead, 0, m); assert.ok(Math.abs(st.shield - n - 15) < 0.6, `${m}: da ${st.shield - n}`);
  } }
});
test('las celdas dan combustible y nada de escudo', () => { const lv = pista((b) => { b.floor(400, -2, 2).cell(-340, 0); b.floor(600, -2, 2); }), st = newState(lv), ev: SimEvent[] = []; st.shield = 75; st.fuel = 40; st.v = st.thr = 60; for (let k = 0; k < 360; k++) step(lv, st, quieto, ev); assert.ok(ev.some((e) => e.t === 'cell')); assert.equal(st.shield, 75); assert.ok(st.fuel > 45); });
test('un aspa quita una placa, no la vida', () => {
  const lv = pista((b) => { b.floor(400, -2, 2).blade(-200, 0, 1, { r: 9, beats: 12, n: 4 }); b.floor(600, -2, 2); }); let tocadas = 0;
  for (let t = 0; t < 8; t++) { const st = newState(lv), ev: SimEvent[] = []; st.t = t * 0.7; st.v = st.thr = 60; pasa(lv, st, 6, ev); assert.equal(st.dead, 0); const n = ev.filter((e) => e.t === 'graze').length; if (n) { tocadas++; assert.equal(n, 1); } } assert.ok(tocadas > 0);
});
test('la brasa quema una placa por segundo', () => { const lv = new Kit(META).map(Array<string>(4).fill('00000')).map(Array<string>(40).fill('bbbbb')).build(), st = newState(lv); st.v = st.thr = 60; while (st.surf !== 'brasa') step(lv, st, quieto); pasa(lv, st, 3); assert.equal(st.shield, 25); pasa(lv, st, 1); assert.equal(st.shield, 0); assert.equal(st.dead, 0); pasa(lv, st, 1.1); assert.equal(st.dead, 1); });
test('al volver de un arco se sale con lo que hubiera, y nunca con menos de 50', () => { const lv = pista(), g = { s: 100, y: 0, x0: -15, x1: 15 }; for (const [a, b] of [[0, 50], [25, 50], [75, 75], [100, 100]] as const) { const st = newState(lv); st.shield = a; assert.equal(alCruzar(st, g).shield, b); } });
test('La Huida: la mejora sube el tope a 125 y se recupera hasta él', () => {
  const lv = pista((b) => { b.floor(9000, -2, 2); }), st = newState(lv); st.kit = kitDe({ burbuja: 3 }); st.shield = 25; golpe(st, 0, null); pasa(lv, st, 10.1); assert.equal(st.shield, 50); pasa(lv, st, 45); assert.equal(st.shield, 125); golpe(st, 0, null); assert.equal(st.shield, 100);
});
test('el bot acaba los 21 mapas y el de prueba, con tres placas o más', { timeout: 240000 }, () => {
  const mal: string[] = []; for (const f of [...LEVELS, escudoPrueba]) { const lv = f(), p = search(lv, newState(lv), 80, 15 * 200, 40, null) ?? search(lv, newState(lv), 80, 15 * 200, 160, null); if (!p?.end.done || p.end.shield < 75) mal.push(`${lv.id}: ${p ? p.end.shield : 'sin camino'}`); } assert.deepEqual(mal, []);
});
