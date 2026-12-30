// La marca de caída (src/sim/aterriza.ts): dice dónde se va a tocar suelo de verdad, y sobre un hueco no dice nada.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Kit } from '../../src/levels/kit.ts'; import { TODOS } from '../../src/levels/index.ts'; import { blockOffset, cloneState, newState, step } from '../../src/sim/sim.ts'; import { Aterriza } from '../../src/sim/aterriza.ts';
import type { Input, SimEvent, State } from '../../src/sim/types.ts';
const kit = () => new Kit({ id: 'p', world: 1, index: 3, name: '', hint: '', g: 38, bpm: 116, m2: true });
const solo = (a: SimEvent[]) => a.find((e) => e.t === 'land') as { id: number } | undefined;

test('en los 42 mapas, con lo pulsado sin cambiar, la nave cae donde se dijo al despegar', () => {
  let caidas = 0, huecos = 0, peor = 0;
  for (const n of [...Array(24).keys(), ...Array.from({ length: 11 }, (_, i) => 28 + i), 41, 42, 43, 44, 45, 46, 48, 49, 50]) {
    const lv = TODOS[n]!();
    for (let s = 120, k = 0; s < lv.length - 400; s += lv.length / 40, k++) {
      const st = newState(lv), b = lv.blocks.find((q) => q.role === 'floor' && q.s0 < s && q.s1 > s + 20 && q.x0 < 0 && q.x1 > 0 && !q.trigger && !q.motion && q.vagon === undefined); if (!b) continue;
      st.s = s; st.t = s / 80; st.y = b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / (b.s1 - b.s0); st.v = st.thr = 70 + (k % 4) * 12; st.mansos = true;
      const inp: Input = { dir: ((k % 3) - 1) as Input['dir'], jump: false, thr: 0 }, ev: SimEvent[] = []; for (let i = 0; i < 6; i++) step(lv, st, inp); inp.jump = true; for (let i = 0; i < 3; i++) step(lv, st, inp); if (k % 2) inp.jump = false; for (let i = 0; i < 3; i++) step(lv, st, inp); if (st.mode !== 1 || st.dead) continue;
      const A = new Aterriza(), antes = JSON.stringify(st); A.mira(lv, st, inp, 0, 900); assert.equal(JSON.stringify(st), antes, 'mirar no cambia la partida');
      const c: State = cloneState(st); let id = -1; while (!c.dead && !c.done && id < 0 && c.t - st.t < 5) { ev.length = 0; step(lv, c, inp, ev); id = solo(ev)?.id ?? -1; }
      if (id < 0 || c.dead) { assert.equal(A.hay, false, `mapa ${n}, m ${s | 0}: no hay donde caer`); huecos++; continue; }
      const f = { ...blockOffset(lv, c, lv.blocks[id]!) }, g = { ...blockOffset(lv, st, lv.blocks[id]!) }; if (g.gone) continue; assert.ok(A.hay, `mapa ${n}, m ${s | 0}: cae en ${c.s | 0} y no se dice`);
      const d = Math.hypot(A.s - g.s - (c.s - f.s), A.x - g.x - (c.x - f.x), A.y - g.y - (c.y - f.y)); peor = Math.max(peor, d); caidas++;
    }
  }
  assert.ok(caidas > 400 && huecos > 10, `${caidas} caídas y ${huecos} huecos`); assert.ok(peor < 0.01, `se va ${peor} m`);
});
test('a trozos, como en el móvil, da el mismo sitio', () => { const lv = kit().wide(200).gap(30).wide(600).build(), st = newState(lv), inp: Input = { dir: 0, jump: true, thr: 0 }; st.s = 172; st.v = st.thr = 80; for (let i = 0; i < 12; i++) step(lv, st, inp); const a = new Aterriza(), b = new Aterriza(); a.mira(lv, st, inp, 0, 900); for (let i = 0; i < 20 && !b.hay; i++) b.mira(lv, st, inp, 0, 30); assert.ok(a.hay && b.hay); assert.equal(a.s, b.s); assert.ok(a.s > st.s + 20); });
test('la dirección lo mueve, en el suelo no hay marca y sobre un hueco tampoco', () => {
  const lv = kit().wide(300).gap(400).wide(200).build(), st = newState(lv), A = new Aterriza(), inp: Input = { dir: 0, jump: true, thr: 0 }; st.s = 60; st.x = -8; st.v = st.thr = 80; A.mira(lv, st, inp, 0, 900); assert.equal(A.hay, false); for (let i = 0; i < 6; i++) step(lv, st, inp);
  A.mira(lv, st, inp, 0, 900); const x = A.x; assert.ok(A.hay); inp.dir = 1; A.mira(lv, st, inp, 0, 900); assert.ok(A.x > x + 1, `${x} → ${A.x}`);
  const q = newState(lv); q.s = 290; q.v = q.thr = 80; for (let i = 0; i < 6; i++) step(lv, q, inp); A.mira(lv, q, inp, 0, 900); assert.equal(A.hay, false);
});
