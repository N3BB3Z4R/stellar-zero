import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { Builder } from '../../src/levels/builder.ts'; import { conserva, crucero, medallas, premio, RITMO } from '../../src/levels/medallas.ts';
import { newState, step } from '../../src/sim/sim.ts'; import type { Level } from '../../src/sim/types.ts';
import { w1l1_antes } from '../../src/levels/w1.ts';
const L = LEVELS.map((f) => f()).filter((l) => !l.perfil);
test('con el manejo nuevo, oro, plata y bronce van en orden y el oro pide correr', () => { for (const l of LEVELS.map((f) => f()).filter((q) => q.perfil)) { const [o, p, b] = medallas(l); assert.ok(o < p && p < b && l.length / o > 90, l.id); } });
/** Segundos de la simulación de verdad, yendo recto a `v` desde `st` hasta el metro `fin`. */
function recto(lv: Level, v: number, fin: number, st = newState(lv)) { const t0 = st.t; while (!st.dead && !st.done && st.s < fin) step(lv, st, { dir: 0, jump: false, thr: Math.abs(v - st.thr) < 0.3 ? 0 : Math.sign(v - st.thr) }); assert.equal(st.dead, 0); return st.t - t0; }
test('el cálculo da lo mismo que la simulación, en llano y por un atajo', () => {
  const b = new Builder({ id: 't', world: 0, index: 0, name: '', hint: '', g: 38, bpm: 110 }); b.floor(4200, -6, 6); const llano = b.build(); for (const v of [56, 75, 85, 100]) { const r = recto(llano, v, llano.length); assert.ok(Math.abs(r - crucero(llano, v)) < 0.35, `a ${v}: ${r.toFixed(2)} y ${crucero(llano, v).toFixed(2)}`); }
  const l = w1l1_antes(), a = l.atajos[0]!, st = newState(l); st.s = a.s0 - 4; st.x = a.x; st.y = a.y; st.v = st.thr = 60; const m = a.s1 + 90 - st.s, real = m / 60 - recto(l, 60, a.s1 + 90, st), dicho = crucero(l, 60) - crucero(l, 60, [1]); assert.ok(Math.abs(real - dicho) < 0.6, `ahorra ${real.toFixed(2)} y se cuenta ${dicho.toFixed(2)}`);
});
test('a ritmo de oro, un segundo de turbo da el oro en cualquiera; donde no hay atajo, también saltarse los frenos', () => {
  const b = new Builder({ id: 't', world: 0, index: 0, name: '', hint: '', g: 38, bpm: 110 }); b.floor(4200, -6, 6); const lv = b.build(), va = (turbo: number) => { const st = newState(lv); st.v = st.thr = RITMO.oro; while (!st.done && st.s < 3000) step(lv, st, { dir: 0, jump: false, thr: 0, turbo: st.t > 5 && st.t <= 5 + turbo }); return st; }, sin = va(0), uno = va(1);
  assert.ok(sin.fuel - uno.fuel < 6, 'gasta poco'); for (const l of L) assert.ok(sin.t - uno.t > premio(l) / 2 + 0.1, `${l.id}: ${(sin.t - uno.t).toFixed(2)}`); for (const l of L) if (!l.atajos.length) assert.ok(crucero(l, RITMO.oro, [], true) < medallas(l)[0] - 0.3, l.id);
});
test('oro < plata < bronce, con sitio entre uno y otro', () => { for (const l of L) { const [o, p, b] = medallas(l); assert.ok(o * 1.08 < p && p * 1.15 < b, `${l.id}: ${o.toFixed(1)} ${p.toFixed(1)} ${b.toFixed(1)}`); } });
test('bronce a 60 y plata a 76 por la ruta normal, sin un solo atajo', () => { for (const l of L) { const [, p, b] = medallas(l); assert.ok(crucero(l, 60) < b - 3, `${l.id}, bronce`); assert.ok(crucero(l, 76) < p - 1.5, `${l.id}, plata`); } });
test('el oro cabe en los 21: con un solo atajo, el que sea, o sin ninguno a 90', () => { for (const l of L) { const [o] = medallas(l); assert.ok(crucero(l, 90) < o - 2, `${l.id} a 90: ${crucero(l, 90).toFixed(2)} y el oro ${o.toFixed(2)}`); for (const a of l.atajos) assert.ok(crucero(l, 85, [a.id]) < o - 0.6, `${l.id}, atajo ${a.id}: ${crucero(l, 85, [a.id]).toFixed(2)} y el oro ${o.toFixed(2)}`); } });
test('ir deprisa y nada más no da el oro', () => { for (const l of L) { assert.ok(premio(l) > 0.3, `${l.id}: el atajo apenas ahorra ${premio(l).toFixed(2)} s`); assert.ok(crucero(l, RITMO.oro) > medallas(l)[0] + 0.15, l.id); } });
test('la medalla ganada no se pierde ni cambia sola', () => { assert.equal(conserva(3, 2), 3); assert.equal(conserva(1, 2), 2); assert.equal(conserva(undefined, 1), 1); });
