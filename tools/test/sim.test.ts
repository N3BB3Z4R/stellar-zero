import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Builder } from '../../src/levels/builder.ts'; import { newState, step } from '../../src/sim/sim.ts'; import type { Input, SimEvent, State } from '../../src/sim/types.ts';
const flat = (f?: (b: Builder) => void) => { const b = new Builder({ id: 't', world: 0, index: 0, name: '', hint: '', g: 38, bpm: 110 }); if (f) f(b); else b.floor(8000, -6, 6); return b.build(); };
function run(lv: ReturnType<typeof flat>, f: (st: State, i: Input, t: number) => void, dur: number, v = 60) { const st = newState(lv), i: Input = { dir: 0, jump: false, thr: 0 }, ev: SimEvent[] = []; st.v = st.thr = v; let top = 0; for (let k = 0; k < dur * 120; k++) { f(st, i, st.t); step(lv, st, i, ev); top = Math.max(top, st.y); } return { st, ev, top }; }
const near = (a: number, b: number, e: number) => assert.ok(Math.abs(a - b) <= e, `${a} no es ${b}±${e}`);
test('salto normal: 3 m y 0,79 s, con botecito de medio metro', () => {
  const r = run(flat(), (_, i, t) => { i.jump = t < 0.3; }, 0.95); near(r.top, 2.96, 0.05); const l = r.ev.find((e) => e.t === 'land')!; assert.ok(l); near((l as any).v, 15, 0.4); near(r.st.bdur, 0.33, 0.02);
});
test('rebote en lo alto del botecito: 5,9 m; al tocar: normal', () => {
  let p = -1; const r = run(flat(), (st, i, t) => { if (t < 0.3) i.jump = true; else if (st.mode === 2 && st.bt >= st.bdur / 2) { i.jump = true; p = t; } else if (p < 0) i.jump = false; }, 2); near(r.top, 5.9, 0.2);
});
test('mantener pulsado no da premio', () => { const r = run(flat(), (_, i) => { i.jump = true; }, 5); near(r.top, 2.96, 0.05); assert.ok(r.ev.filter((e) => e.t === 'jump').length >= 6); });
test('pulsar en pleno vuelo no hace nada', () => { const r = run(flat(), (_, i, t) => { i.jump = t < 0.2 || (t > 0.4 && t < 0.5); }, 1.2); assert.equal(r.st.jumps, 1); });
test('la diagonal se fija al despegar', () => { const r = run(flat(), (st, i, t) => { i.dir = t < 0.35 ? 1 : -1; i.jump = t > 0.1 && t < 0.35; }, 0.85); assert.ok(r.st.x > 8, String(r.st.x)); });
test('al tocar manda la flecha', () => {
  const go = (d: number) => { let tL = -1; const r = run(flat(), (st, i, t) => { if (st.mode === 2 && tL < 0) tL = t; i.dir = tL < 0 ? 1 : d; i.jump = t > 0.1 && t < 0.3; }, 1.1); return r.st.vx; };
  assert.ok(go(1) > 12); near(go(0), 0, 0.5); assert.ok(go(-1) < -12);
});
test('borde: con menos de media nave cae, con más aguanta', () => {
  const lv = flat((b) => b.floor(4000, 0)); const at = (x: number) => { const r = run(lv, (st) => { if (st.t === 0) st.x = x; }, 1); return r.st.dead || r.st.mode; };
  assert.equal(at(2.8), 0); assert.notEqual(at(3.3), 0);
});
test('combustible por tiempo', () => { const lv = flat((b) => b.floor(5420, -6, 6)); const f = (v: number) => run(lv, () => {}, 60, v).st.fuel; near(f(60), 40, 0.5); near(f(80), 31, 0.8); });
test('choque frontal y túnel', () => {
  const lv = flat((b) => { b.floor(200, -1, 1).tunnel(60, 0).floor(400, -1, 1); }); assert.equal(run(lv, () => {}, 6).st.dead, 0); const r = run(lv, (st) => { if (st.t === 0) st.x = 5; }, 6); assert.equal(r.st.dead, 1);
});
test('mismo resultado siempre', () => { const f = () => run(flat(), (_, i, t) => { i.jump = Math.sin(t * 5) > 0.3; i.dir = Math.sign(Math.sin(t * 3)); }, 8).st; assert.deepEqual(f(), f()); });
