import type { Input, Level, State } from '../../src/sim/types.ts';
import { cloneState, newState } from '../../src/sim/sim.ts';
import { type Path, TICK, gas, search } from './plan.ts';
/** Piloto que corrige: sigue su plan y, si algo lo saca de él (la Cosechadora, un control, el warp), vuelve a planificar desde donde esté. El plan solo promete llegar vivo a su final, así que se renueva 3 s antes: agotarlo dejaba la nave sin sitio para saltar. Solo para revisión. */
export function pilotoVivo(nivel: () => Level, v: number) {
  let lv: Level | null = null, p: Path | null = null, n = 0, ult = 0;
  const plan = (st: State) => { const s: State = { ...cloneState(st), viaje: null }; p = search(lv!, s, v, 15 * 12, 70, null) ?? search(lv!, s, v, 15 * 2, 200, null); n = 0; ult = st.t; };
  return (st: State, i: Input) => {
    const L = nivel(); i.dir = 0; i.jump = false; if (L !== lv) { lv = L; plan(st.t < 0.1 ? st : newState(L)); } if (st.viaje || st.dead || st.done) { p = null; return; }
    const k = Math.floor(n / TICK); if (!p || k >= p.n - (p.end?.done ? 2 : Math.min(45, p.n >> 1)) || (n % TICK === 0 && k > 0 && (Math.abs(p.ss[k - 1]! - st.s) > 0.6 || Math.abs(p.xs[k - 1]! - st.x) > 0.3 || Math.abs(p.ys[k - 1]! - st.y) > 0.4) && st.t - ult > 0.1)) plan(st);
    if (p) { const q = Math.min(p.n - 1, Math.floor(n / TICK)); i.dir = p.dir[q] ?? 0; i.jump = !!p.jump[q]; } n++; gas(L, st, v, i);
  };
}
