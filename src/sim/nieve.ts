// Bosque blanco: la nieve honda frena y no rebota, el surco de otro corre más y te lleva, y en el hielo se patina. Regla y diseño, en S/wt/NIEVE.md.
// Los surcos que cuentan son del mapa y no cambian nunca; los que abren los enemigos sueltos, los disparos y la nave solo se ven (src/render/huellas.ts).
import { T } from './tuning.ts';
import type { Level, State } from './types.ts';

/** Quién lo abre: va delante de verdad y se le ve pasar. Sin nadie, ya estaba hecho. */
export type Quien = 'quitanieves' | 'moto' | 'trineo';
/** Camino de nieve pisada: puntos [metro, x] unidos con curvas suaves y ancho `w`. Sobre un hueco no hay nada: sigue al otro lado. `roto`, acaba en un agujero: por aquí se cayó. `va`, metros que le saca a la nave quien lo abre. `viejo`, solo se ve. */
export interface Surco { id: number; pts: [number, number][]; w: number; s0: number; s1: number; roto?: boolean; quien?: Quien; va: number }

const c = { x: 0, /** metros de lado por metro de avance */ d: 0 };
/** Centro del surco en el metro `s`. Objeto compartido. */
export function centro(q: Surco, s: number): typeof c {
  const P = q.pts; let i = 0; while (i < P.length - 2 && P[i + 1]![0] <= s) i++;
  const [a, x] = P[i]!, [b, z] = P[i + 1]!, L = b - a, t = L > 0 ? Math.min(1, Math.max(0, (s - a) / L)) : 1;
  c.x = x + (z - x) * t * t * (3 - 2 * t); c.d = L > 0 ? ((z - x) * 6 * t * (1 - t)) / L : 0; return c;
}
/** En qué surco va la nave (su número) o -1. Donde se juntan dos, manda el que ya llevaba. */
export function surcoEn(lv: Level, s: number, x: number, era = -1): number {
  let m = 1e9, r = -1; for (const q of lv.surcos ?? []) { if (s < q.s0 || s > q.s1) continue; const d = Math.abs(x - centro(q, s).x), k = q.id === era ? -1 : 0; if (d < q.w / 2 - k * 0.4 && d + k * 9 < m) { m = d + k * 9; r = q.id; } } return r;
}
/** Lo que se pisa: se mira con la nave en el suelo y al caer; en el aire vale lo último. */
export function pisa(lv: Level, st: State): void { st.surco = st.surf === 'nieve' ? surcoEn(lv, st.s, st.x, st.surco) : -1; }
/** ¿Nieve sin pisar? Ahí el salto sale más bajo y la caída no rebota. */
export const honda = (st: State) => st.surf === 'nieve' && (st.surco ?? -1) < 0;
/** Por cuánto se multiplica la velocidad que pide el gas. */
export const firme = (st: State) => (st.surf === 'hielo' ? T.hieloV : st.surf !== 'nieve' ? 1 : (st.surco ?? -1) < 0 ? T.nieveV : T.surcoV);
/** A qué velocidad de lado lleva el surco: sigue sus curvas y tira hacia el centro. Con la flecha, casi nada: del surco se sale cuando se quiere. */
export function lleva(lv: Level, st: State, dir: number): number {
  const q = (st.surco ?? -1) < 0 ? undefined : lv.surcos![st.surco!]; if (!q || st.surf !== 'nieve') return 0; const o = centro(q, st.s), k = 1 - Math.min(1, Math.abs(dir)) * T.surcoSuelta;
  return (o.d * st.v + Math.max(-T.surcoTira, Math.min(T.surcoTira, (o.x - st.x) * T.surcoMuelle))) * k;
}
