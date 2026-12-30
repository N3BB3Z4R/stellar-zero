// La rama que se dobla y te lanza (src/sim/rama.ts).
import test from 'node:test'; import assert from 'node:assert/strict';
import { Kit } from '../../src/levels/kit.ts'; import { newState, step } from '../../src/sim/sim.ts'; import { comba, doblada } from '../../src/sim/rama.ts'; import { vuelta } from '../../src/run/vuelta.ts'; import { T } from '../../src/sim/tuning.ts';
import type { Input, Level, SimEvent, State } from '../../src/sim/types.ts';
const nuevo = () => new Kit({ id: 'p', world: 11, index: 3, name: '', hint: '', g: 38, bpm: 116, m2: true });
const banco = (cae = 0) => { const b = nuevo().wide(200); if (cae) b.gap(20, -cae); return b.rama(420).gap(20).wide(700).build(); };
/** Salta `e` segundos después de que la rama devuelva; `e` = 9, nunca. Devuelve lo que sube sobre la rama en reposo y lo que vuela. */
function salto(lv: Level, v: number, e: number) {
  const st = newState(lv), ev: SimEvent[] = [], inp: Input = { dir: 0, jump: false, thr: 0 }; st.s = 100; st.v = st.thr = v; const y0 = lv.ramas![0]!.y; let alto = -99, bajo = 99, t0 = 0, q = -1;
  while (st.t < 12 && !st.dead && st.s < 1200) { const r = st.ramas?.[0]; inp.jump = !!r && st.t >= r[1] + T.ramaDura + e && st.t < r[1] + T.ramaDura + e + 0.6; ev.length = 0; step(lv, st, inp, ev); for (const x of ev) { if (x.t === 'jump') t0 = st.t; if (x.t === 'lanza') q = x.q; } if (r) { bajo = Math.min(bajo, st.y - y0); alto = Math.max(alto, st.y - y0); } if (t0 && st.mode !== 1 && st.t > t0 + 0.1) break; }
  return { alto, bajo, vuela: t0 ? st.t - t0 : 0, q, st };
}
test('saltar cuando devuelve sube más del doble que un salto normal, a cualquier velocidad', () => { for (const v of [60, 80, 110]) { const a = salto(banco(), v, 0), n = salto(banco(), v, 0.9); assert.equal(a.q, 1); assert.ok(n.alto > 2.5 && n.alto < 3.3, `normal ${n.alto}`); assert.ok(a.alto > 2.2 * n.alto, `${v}: ${a.alto} frente a ${n.alto}`); } });
test('el margen es de 120 ms a cada lado, y a destiempo no lanza', () => { for (const e of [-0.11, 0.11]) assert.ok(salto(banco(), 80, e).q > 0.95); for (const e of [-0.4, 0.4]) assert.equal(salto(banco(), 80, e).q, -1); });
test('cuanto más fuerte se cae, más se hunde y más lanza', () => { const a = salto(banco(), 80, 0), b = salto(banco(6), 80, 0); assert.ok(Math.abs(a.bajo + T.ramaPoco) < 0.1, `${a.bajo}`); assert.ok(b.bajo < -6 && b.bajo >= -T.ramaMucho - 0.1, `${b.bajo}`); assert.ok(b.alto > a.alto + 4); });
test('sin tocar nada se rueda por ella sin salir despedido ni perder escudo', () => { const r = salto(banco(6), 80, 9); assert.ok(r.alto < 1.6, `${r.alto}`); assert.equal(r.st.shield, 100); });
test('al devolver no hay escalón: la altura es continua', () => { for (let d = 0; d < 3; d += 1 / 120) assert.ok(Math.abs(comba(7, d + 1 / 120) - comba(7, d)) < 0.17); });
test('caer otra vez a media vuelta la dobla desde donde está', () => { const lv = banco(), st = newState(lv), inp: Input = { dir: 0, jump: false, thr: 0 }; st.s = 190; st.v = st.thr = 80; let y = 0; while (st.s < 600 && !st.dead) { inp.jump = !!st.ramas && st.t > st.ramas[0]![1] + 0.2 && st.jumps < 1; step(lv, st, inp); const z = doblada(st, 0); assert.ok(Math.abs(z - y) < 0.45, `salto de ${z - y} en ${st.s}`); y = z; } });
test('la hoja lanza siempre, sin tocar nada', () => { const lv = nuevo().wide(200).hoja(-40, 0).gap(30, 2.3).wide(400).build(), st = newState(lv), ev: SimEvent[] = []; st.s = 120; st.v = st.thr = 80; while (st.s < 400 && !st.dead) step(lv, st, { dir: 0, jump: false, thr: 0 }, ev); assert.equal(st.dead, 0); assert.ok(ev.some((e) => e.t === 'hoja')); });
test('al reaparecer, las ramas están quietas y no se sale encima de una', () => { const lv = banco(), st: State = newState(lv); st.s = 260; st.v = 80; for (let i = 0; i < 30; i++) step(lv, st, { dir: 0, jump: false, thr: 0 }); assert.ok(st.ramas?.length); st.s = 260; const r = vuelta(lv, st); assert.equal(r.ramas, undefined); assert.ok(r.s < 200); });
test('misma partida, mismo resultado', () => { const f = () => { const { st } = salto(banco(6), 97, 0.05); return JSON.stringify(st); }; assert.equal(f(), f()); });
