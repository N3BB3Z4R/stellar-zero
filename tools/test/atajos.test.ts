import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { newState, step, topAt } from '../../src/sim/sim.ts'; import type { SimEvent } from '../../src/sim/types.ts';
const L = LEVELS.map((f) => f());
import { w1l1_antes } from '../../src/levels/w1.ts';
test('todos los niveles sin rehacer tienen atajo', () => { assert.deepEqual(L.filter((l) => !l.perfil && !l.atajos.length).map((l) => l.id), []); });
test('bajo la ruta alta cabe un salto normal con su nave', () => {
  for (const l of L) for (const b of l.blocks) if (b.atajo && b.s0 >= l.atajos[b.atajo - 1]!.e) for (const q of l.blocks) if (!q.atajo && q.role === 'floor' && q.s1 > b.s0 && q.s0 < b.s1 && q.x1 > b.x0 - 1.7 && q.x0 < b.x1 + 1.7) { const z = Math.min(b.y0, b.y1) - b.th - Math.max(q.y0, q.y1); assert.ok(z > 112.5 / l.g + 1.2, `${l.id}, ${Math.round(b.s0)} m: quedan ${z.toFixed(1)} m`); }
});
test('la rampa deja libre media calzada', () => {
  for (const l of L) for (const a of l.atajos) for (let s = a.s0 + 1; s < a.s0 + 34; s += 4) { const f = l.blocks.filter((b) => b.role === 'floor' && !b.atajo && b.s0 <= s && b.s1 > s && Math.abs(topAt(b, s) - a.y) < 0.5), libre = (x0: number, x1: number) => { let w = 0; for (let x = x0 + 0.25; x < x1; x += 0.5) if (f.some((b) => b.x0 <= x && b.x1 >= x)) w += 0.5; return w; }; assert.ok(Math.max(libre(-20, a.x - 4), libre(a.x + 4, 20)) >= 11, `${l.id}, ${Math.round(s)} m`); }
});
test('el primer atajo se logra yendo recto y avisa al subir y al terminar', () => {
  const l = w1l1_antes(), a = l.atajos[0]!, st = newState(l), ev: SimEvent[] = []; st.s = a.s0 - 4; st.x = a.x; st.y = a.y; st.v = st.thr = 60; while (!st.dead && st.s < a.s1 + 90) step(l, st, { dir: 0, jump: false, thr: 0 }, ev);
  assert.equal(st.dead, 0); assert.deepEqual(ev.filter((e) => e.t === 'atajo').map((e) => (e as any).fin), [false, true]);
});
