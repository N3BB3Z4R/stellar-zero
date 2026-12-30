// La regla del cráter (src/sim/crater.ts): más alto, más deprisa; quien se pasa, se cae; en el fondo, seguro.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Kit } from '../../src/levels/kit.ts'; import { newState, step } from '../../src/sim/sim.ts'; import { alto, sube } from '../../src/sim/crater.ts';
import type { Input, SimEvent, State } from '../../src/sim/types.ts';
const hace = () => { const b = new Kit({ id: 'c', world: 12, index: 3, name: '', hint: '', g: 12, bpm: 96, m2: true }); b.wide(200).crater(520, { giro: 22 }).gap(150, -8).floor(900, -4, 4); const lv = b.build(); lv.drain = 0; return lv; };
const corre = (mano: (st: State, u: number) => number, v = 80, thr = 0) => { const lv = hace(), q = lv.crateres![0]!, st = newState(lv), inp: Input = { dir: 0, jump: false, thr }, ev: SimEvent[] = []; st.s = 100; st.v = st.thr = v; let um = 0, sale = 0; while (!st.dead && st.s < q.s1 + 700) { const en = st.s > q.s0 && st.s < q.s1; inp.dir = en ? mano(st, sube(q, st.x)) : 0; step(lv, st, inp, ev); if (en) { um = Math.max(um, sube(q, st.x)); sale = st.v; if (st.mode === 0) assert.ok(Math.abs(st.y - alto(q, st.s, st.x) - Math.max(0, (st.s - q.s1 + 45) * 7 / 45)) < 0.4, 'pegada a la pared'); } } return { st, um, sale, ev }; };
const surfea = (_: State, u: number) => (u < 0.72 ? -1 : u > 0.86 ? 1 : 0);
test('sin tocar nada a 80 no se sale nadie, y el que surfea sale mucho más deprisa', () => { const a = corre(() => 0), b = corre(surfea); assert.equal(a.st.dead, 0); assert.equal(b.st.dead, 0); assert.ok(a.sale < 95); assert.ok(b.sale > 112, String(b.sale)); });
test('por el fondo se va seguro y sin ganar nada', () => { const a = corre((st) => (st.x < -3 ? 1 : st.x > 3 ? -1 : 0), 110); assert.equal(a.st.dead, 0); assert.ok(a.sale <= 110.5); });
test('quien empuja siempre hacia fuera se cae por el borde', () => { const a = corre(() => -1); assert.equal(a.st.dead, 2); });
test('frenar en la pared frena', () => { const a = corre(surfea, 100, -1); assert.ok(a.sale < 70, String(a.sale)); });
test('la rampa lanza, avisa del borde y fuera no queda nada de la regla', () => { const a = corre(surfea); assert.ok(a.ev.some((e) => e.t === 'borde')); assert.equal(a.st.crater, undefined); assert.equal(a.st.vaiven, undefined); });
test('determinista', () => { assert.deepEqual(corre(surfea).st, corre(surfea).st); });
