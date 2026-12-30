// Lo común del medidor: cargar el nivel, repetir un plan estado a estado y cortar el mapa en trozos.
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
import { cloneState, newState, step } from '../../../src/sim/sim.ts';
import type { Input, Level, State } from '../../../src/sim/types.ts';
import { attempt, gas, rng, TICK, type Path } from '../plan.ts';

/** De dónde sale un nivel: su id, o `fichero.ts:funcion`. */
export type Fuente = { id?: string; fichero?: string };
export async function fabrica(q: Fuente): Promise<() => Level> {
  if (q.fichero) {
    const k = q.fichero.lastIndexOf(':'), ruta = k > 1 ? q.fichero.slice(0, k) : q.fichero, fn = k > 1 ? q.fichero.slice(k + 1) : 'default', m = await import(pathToFileURL(resolve(ruta)).href);
    if (typeof m[fn] !== 'function') throw new Error(`${ruta} no exporta la función «${fn}». Hay: ${Object.keys(m).filter((z) => typeof m[z] === 'function').join(', ')}`); return m[fn];
  }
  const { LEVELS, TALLER } = await import('../../../src/levels/index.ts'), todos = [...LEVELS, ...TALLER], f = todos.find((g) => g.name === q.id) ?? todos.find((g) => g().id === q.id); if (!f) throw new Error(`no hay ningún nivel «${q.id}»`); return f;
}

/** Partida entera, paso a paso: `st[i]` es el estado tras `i` pasos y `in[i]` los mandos que llevan al siguiente. */
export interface Ruta { st: State[]; in: { dir: number; jump: boolean }[] }
export function repite(lv: Level, p: Path, v: number): Ruta {
  const r: Ruta = { st: [newState(lv)], in: [] }, st = newState(lv), inp: Input = { dir: 0, jump: false, thr: 0 }; let mal = 0;
  for (let i = 0; i < p.n && !st.dead && !st.done; i++) {
    inp.dir = p.dir[i]!; inp.jump = !!p.jump[i];
    for (let k = 0; k < TICK && !st.dead && !st.done; k++) { gas(lv, st, v, inp); step(lv, st, inp); r.in.push({ dir: inp.dir, jump: inp.jump }); r.st.push(cloneState(st)); }
    mal = Math.max(mal, Math.abs(st.s - p.ss[i]!));
  }
  if (mal < 0.5 && st.done) return r;
  // el bot lleva mandos que el plan no guarda: se graba una partida suya sin errores
  const q: Ruta = { st: [newState(lv)], in: [] }; attempt(lv, p, v, 0, rng(1), (s, i) => { q.in.push({ dir: i.dir, jump: i.jump }); q.st.push(cloneState(s)); }); return q;
}
/** Primer estado de la ruta que pasa del metro `s`. */
export function en(r: Ruta, s: number): number { let a = 0, b = r.st.length - 1; while (a < b) { const m = (a + b) >> 1; if (r.st[m]!.s < s) a = m + 1; else b = m; } return a; }
/** ¿Se puede reaparecer aquí? En suelo firme, entero y quieto. */
export function firme(lv: Level, q: State) { const b = lv.blocks[q.ground]; return q.mode === 0 && q.support === 1 && !!b && !b.motion && !b.trigger; }

export const seccion = (lv: Level, s: number) => { let n = '(inicio)'; for (const q of lv.sections) if (q.s <= s + 1) n = q.name; return n; };
/** Tramos de respiro puestos a propósito, en metros. */
export const respiros = (lv: Level) => lv.sections.flatMap((q, i) => (q.rest ? [[q.s, lv.sections[i + 1]?.s ?? lv.length] as [number, number]] : []));
export const enRespiro = (R: [number, number][], s: number) => R.some(([a, b]) => s >= a && s < b);
