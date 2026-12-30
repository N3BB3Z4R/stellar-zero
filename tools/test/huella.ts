// Huella de la simulación: el bot juega un nivel y se resume cada paso en un número. Si cambia, los mapas sueltos ya no son los de siempre.
// Regenerar (solo si la física cambia a propósito): node tools/test/huella.ts
import { LEVELS } from '../../src/levels/index.ts';
import { Builder } from '../../src/levels/builder.ts';
import { bladeHit, cloneState, newState, step } from '../../src/sim/sim.ts';
import { T } from '../../src/sim/tuning.ts';
import type { Input, Level, SimEvent, State } from '../../src/sim/types.ts';
import { TICK, gas, search } from '../bot/plan.ts';

const CAMPOS = ['t', 's', 'x', 'y', 'vx', 'vy', 'v', 'thr', 'fuel', 'mode', 'bt', 'bdur', 'impact', 'airT', 'commitT', 'commitVx', 'coyote', 'jumpT', 'tiltT', 'pressAge', 'ground', 'chain', 'best', 'support', 'jumps', 'nears'] as const;
const F = new Float64Array(1), U = new Uint32Array(F.buffer);
const mete = (h: number, n: number) => { F[0] = n; h = Math.imul(h ^ U[0]!, 0x01000193); return Math.imul(h ^ U[1]!, 0x01000193) >>> 0; };
const texto = (h: number, s: string) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h; };
/** Resumen de lo que el nivel tiene de físico: si otra rama lo cambia, su huella deja de valer y hay que regenerarla. */
export const huellaNivel = (lv: Level) => texto(0x811c9dc5, JSON.stringify([lv.g, lv.bpm, lv.length, lv.drain, lv.blocks, lv.blades, lv.cells, lv.winds, lv.sprints]));
export const mira = (h: number, st: State) => { for (const k of CAMPOS) h = mete(h, +st[k]); h = texto(h, st.surf); return mete(mete(mete(h, +st.turbo), st.marks.length), st.cells.length); };

/** Solo se compara el movimiento: el escudo va siempre lleno, para que un golpe de más o de menos no corte la partida, y se para al tocar un aspa, que antes mataba y ahora quita una placa. */
const DANO = ['graze', 'ember', 'crash', 'placa'], suena = (ev: SimEvent[]) => ev.map((e) => e.t).filter((e) => !DANO.includes(e)).join();
const aspa = (lv: Level, st: State) => lv.blades.some((b) => Math.abs(st.s - b.s) < T.hitHalfL + 0.4 && bladeHit(b, st, lv.bpm));

/** El bot planifica y se repite su partida paso a paso. */
export function huellaBot(lv: Level, v: number): number {
  const p = search(lv, newState(lv), v, 15 * 40, 40, null) ?? search(lv, newState(lv), v, 15 * 40, 400, null); let h = 0x811c9dc5; if (!p) return 0;
  const st = newState(lv), inp: Input = { dir: 0, jump: false, thr: 0 }, ev: SimEvent[] = []; for (let n = 0; n < p.n * TICK && !st.dead && !st.done; n++) { const k = Math.floor(n / TICK); inp.dir = p.dir[k]!; inp.jump = !!p.jump[k]; gas(lv, st, v, inp); const n0 = ev.length; st.shield = T.shield; step(lv, st, inp, ev); if (aspa(lv, st)) { ev.length = n0; break; } h = mira(h, st); }
  return texto(h, suena(ev));
}
/** Mandos a lo loco con semilla fija: cae, choca, roza, se queda sin combustible y pisa de todo. */
export function huellaLoca(lv: Level, semilla: number): number {
  let h = 0x811c9dc5, z = semilla; const r = () => { z = (Math.imul(z, 1103515245) + 12345) & 0x7fffffff; return z / 0x7fffffff; }, inp: Input = { dir: 0, jump: false, thr: 0, turbo: false }, ev: SimEvent[] = [];
  for (let k = 0; k < 14; k++) { let st = newState(lv); st.s = lv.length * r() * 0.9; st.y = 6 + r() * 8; st.mode = 1; st.x = (r() - 0.5) * 14; st.fuel = r() < 0.2 ? 2 : 60; for (let n = 0; n < 1400 && !st.dead && !st.done; n++) { if (n % 14 === 0) { inp.dir = Math.round(r() * 2 - 1); inp.jump = r() < 0.4; inp.thr = Math.round(r() * 2 - 0.6); inp.turbo = r() < 0.25; if (r() < 0.1) st = cloneState(st); } const n0 = ev.length; st.shield = T.shield; step(lv, st, inp, ev, r() < 0.5 ? 1 : 0); if (aspa(lv, st)) { ev.length = n0; break; } h = mira(h, st); } }
  return texto(h, suena(ev));
}
/** Pista de laboratorio, ajena a los mapas: tiene de todo y no la cambia nadie. */
export function laboratorio(): Level {
  const b = new Builder({ id: 'huella', world: 0, index: 0, name: '', hint: '', g: 38, bpm: 120 }), S = ['normal', 'impulso', 'escarcha', 'iman', 'resonante', 'brasa', 'cristal', 'freno'] as const;
  b.floor(120, -1, 1); for (let i = 0; i < 24; i++) { b.gap(6 + (i % 5) * 3, (i % 3) - 1).floor(50 + (i % 3) * 25, -1, i % 4 ? 1 : 0, { surf: S[i % 8]!, up: i % 6 === 5 ? 3 : 0, trigger: i % 7 === 3 ? { type: 'collapse', delay: 0.6 } : undefined }).cell(-20, (i % 3) - 1); if (i % 4 === 1) b.wall(-24, 3, i % 3 ? -1 : 1); if (i % 5 === 2) b.wind(-60, 50, 4); if (i % 6 === 2) b.crane(-34, 0, { amp: 1, beats: 8 }); if (i % 8 === 6) b.tunnel(40, 0); if (i % 9 === 7) b.blade(-15, 1, 3, { r: 5, beats: 8 }); }
  return b.floor(200, -1, 1).build();
}
export const NIVELES = [0, 4, 11, 16, 20];
export function todas() { const o: Record<string, [number, number, number, number]> = {}; for (const i of NIVELES) { const lv = LEVELS[i]!(); o[lv.id] = [huellaNivel(lv), huellaBot(lv, 60), huellaBot(lv, 80), huellaLoca(lv, 77 + i)]; } const l = laboratorio(); o.huella = [huellaNivel(l), huellaBot(l, 60), huellaBot(l, 80), huellaLoca(l, 5)]; return o; }
if (process.argv[1]?.endsWith('huella.ts')) { const t = Date.now(), o = todas(); console.log(JSON.stringify(o)); console.error(Date.now() - t, 'ms'); }
