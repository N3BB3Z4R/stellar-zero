// Reventar antes de llegar al fondo (src/sim/salva.ts, src/fx/tropieza.ts): si se da por perdida, no hay forma de pulsar que la salve.
import test from 'node:test'; import assert from 'node:assert/strict';
import { TODOS } from '../../src/levels/index.ts'; import { cloneState, newState, step } from '../../src/sim/sim.ts'; import { Salva } from '../../src/sim/salva.ts'; import type { Input, SimEvent, State } from '../../src/sim/types.ts';
let sem = 7; const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
/** Cae pulsando a su aire (de golpe en golpe de mando, a veces apuntando siempre al mismo lado) y dice si se posa. */
function sePosa(lv: any, st: State): boolean { const c = cloneState(st), I: Input = { dir: 0, jump: false, thr: 0, turbo: false }, ev: SimEvent[] = []; let n = 0; for (let i = 0; i < 720 && !c.dead && !c.done; i++) { if (n-- <= 0) { n = 3 + Math.floor(azar() * 70); I.dir = (Math.floor(azar() * 3) - 1) as Input['dir']; I.thr = (Math.floor(azar() * 3) - 1) as Input['thr']; I.turbo = azar() < 0.3; I.jump = azar() < 0.4; } ev.length = 0; step(lv, c, I, ev); if (c.mode !== 1 || ev.some((e) => e.t === 'land')) return true; } return c.done; }
const MAPAS = process.env.MAPAS ? process.env.MAPAS.split(',').map(Number) : [0, 6, 31];
for (const n of MAPAS) test(`mapa ${n}: a quien se da por perdido no lo salva ningún mando`, () => {
  const lv = TODOS[n]!(); let caidas = 0, perdidas = 0, salvables = 0, callado = 0, malas = 0;
  for (let s = 100, k = 0; s < lv.length - 300; s += lv.length / 90, k++) {
    const b = lv.blocks.find((q) => q.role === 'floor' && q.s0 < s && q.s1 > s + 5 && !q.trigger && !q.motion); if (!b) continue; const st = newState(lv), I: Input = { dir: (k % 2 ? 1 : -1), jump: false, thr: 0 };
    st.s = s; st.t = s / 80; st.x = k % 2 ? b.x1 - 2 : b.x0 + 2; st.y = b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / (b.s1 - b.s0); st.v = st.thr = 60 + (k % 5) * 12; st.mansos = true; let i = 0; for (; i < 240 && !st.dead && !(st.mode === 1 && st.vy < -4 && st.coyote <= 0); i++) { I.jump = k % 3 === 0 && i > 20; step(lv, st, I); } if (st.dead || st.mode !== 1 || st.vy >= -4) continue;
    caidas++; const S = new Salva(), antes = JSON.stringify(st); for (let j = 0; j < 7; j++) S.mira(lv, st, 0); assert.equal(JSON.stringify(st), antes, 'mirar no cambia la partida'); assert.ok(S.sabe);
    let posa = 0; for (let j = 0; j < (S.perdida ? +(process.env.VECES ?? 200) : 40); j++) if (sePosa(lv, st)) { posa++; break; } if (S.perdida) { perdidas++; malas += posa; } else if (posa) salvables++; else callado++;
  }
  console.log(`mapa ${n}: ${caidas} caídas, ${perdidas} perdidas, ${salvables} con salida, ${callado} dudosas, ${malas} mal`); assert.equal(malas, 0); assert.ok(perdidas > 5, 'sirve de algo');
});
