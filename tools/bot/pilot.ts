import type { Input, Level, State } from '../../src/sim/types.ts';
import { TICK, gas, planFiel, planLevel, salida, search, via, type Path } from './plan.ts';
/** Reproduce en el navegador la partida planificada. Solo para revisión. Con &atajo=n en la dirección, sale 150 m antes del atajo n y lo toma. */
export function pilot(lv: Level, v: number) {
  const a = lv.atajos[+(new URLSearchParams(location.search).get('atajo') ?? 0) - 1]; let p: Path | null = null, n = 0, t0 = -1; if (a) { via.id = a.id; via.fin = Math.min(lv.length - 1, a.s1 + 330); } else p = planFiel(lv, v) ?? planFiel(lv, v, 900) ?? planLevel(lv, v, 900); if (!p && !a) console.warn('sin plan para', lv.id);
  return (st: State, i: Input) => { if (a && (!p || st.t < t0)) { const t = st.t; Object.assign(st, salida(lv, a, v), { t }); p = search(lv, st, v, 400, 260, null); n = 0; if (!p) console.warn('sin plan para el atajo', a.id); } else if (st.t < t0) n = 0; t0 = st.t; const k = Math.floor(n++ / TICK); i.dir = p?.dir[k] ?? 0; i.jump = !!p?.jump[k]; gas(lv, st, v, i); };
}
