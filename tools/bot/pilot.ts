import type { Input, Level, State } from '../../src/sim/types.ts';
import { esLocal } from '../../src/ui/local.ts'; import { newState, step } from '../../src/sim/sim.ts';
import { TICK, gas, planFiel, planLevel, salida, search, via, type Path } from './plan.ts';
/** Con `&falla=1`, y solo en local: en la primera vuelta del duelo pasa de las armas, para ver el bucle. */
export function falla(lv: Level, v: number, ancho = 40): Path | null {
  const d = lv.duelo!, lvF: Level = { ...lv, duelo: { ...d, armas: d.armas.map((a) => (a.k === 'corazon' ? a : { ...a, x: 900 })) } }; via.fin = d.decide + 2; const a = planFiel(lvF, v, ancho); via.fin = 1e9; if (!a) return null;
  const st = newState(lv), i: Input = { dir: 0, jump: false, thr: 0 }; for (let k = 0; k < a.n * TICK; k++) { const n = Math.floor(k / TICK); i.dir = a.dir[n] as Input['dir']; i.jump = !!a.jump[n]; gas(lv, st, v, i); step(lv, st, i); }
  const b = planFiel(lv, v, ancho, st); return b && { ...b, dir: Int8Array.from([...a.dir.slice(0, a.n), ...b.dir.slice(0, b.n)]), jump: Uint8Array.from([...a.jump.slice(0, a.n), ...b.jump.slice(0, b.n)]), n: a.n + b.n };
}
/** Reproduce en el navegador la partida planificada. Solo para revisión. Con &atajo=n en la dirección, sale 150 m antes del atajo n y lo toma. */
export function pilot(lv: Level, v: number) {
  const a = lv.atajos[+(new URLSearchParams(location.search).get('atajo') ?? 0) - 1]; let p: Path | null = null, n = 0, t0 = -1; if (a) { via.id = a.id; via.fin = Math.min(lv.length - 1, a.s1 + 330); } else p = (lv.duelo && esLocal(location.hostname) && new URLSearchParams(location.search).has('falla') ? falla(lv, v) : null) ?? planFiel(lv, v) ?? planFiel(lv, v, 900) ?? planLevel(lv, v, 900); if (!p && !a) console.warn('sin plan para', lv.id);
  return (st: State, i: Input) => { if (a && (!p || st.t < t0)) { const t = st.t; Object.assign(st, salida(lv, a, v), { t }); p = search(lv, st, v, 400, 260, null); n = 0; if (!p) console.warn('sin plan para el atajo', a.id); } else if (st.t < t0) n = 0; t0 = st.t; const k = Math.floor(n++ / TICK); i.dir = p?.dir[k] ?? 0; i.jump = !!p?.jump[k]; gas(lv, st, v, i); };
}
