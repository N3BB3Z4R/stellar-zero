// La marea de Mareas: el peso cambia por tramos, y siempre a compás. La línea está en un metro fijo (se ve de lejos), pero la gravedad no cambia hasta el siguiente medio pulso de la música:
// así suena con ella y el trazado sabe, con un margen de 30 m a fondo, qué peso hay en cada sitio. Todo sale del estado: al reaparecer y en la repetición sale igual.
import type { Level, SimEvent, State } from './types.ts';

/** Desde el metro `s` se pesa `g`. Con `flota`, la nave sube sola hasta `y` y se queda ahí `flota` pulsos justos; después pesa `g`. */
export interface Tramo { s: number; g: number; flota?: number; y?: number }
/** Por qué tramo va la nave, cuándo empieza a notarse y de qué peso viene. Se cambia entero, nunca se muta. */
export interface Marcha { i: number; t: number; de: number }
/** Segundos que tarda en pasar de un peso a otro. */
export const PASO = 0.2;
const suave = (k: number) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
/** Tramo que toca en el metro `s`; -1 antes del primero. */
export function tramoEn(lv: Level, s: number): number { const Z = lv.gravedad!; let i = -1; while (i + 1 < Z.length && Z[i + 1]!.s <= s) i++; return i; }
const peso = (lv: Level, i: number) => (i < 0 ? lv.g : lv.gravedad![i]!.g);
/** Segundos que se flota en ese tramo; 0 si no se flota. */
export const flota = (lv: Level, i: number) => (i < 0 ? 0 : ((lv.gravedad![i]!.flota ?? 0) * 60) / lv.bpm);
/** Lo que pesa la nave ahora. Solo lee. */
export function pesaAhora(lv: Level, st: State): number {
  const q = st.grav; if (!q) return peso(lv, tramoEn(lv, st.s)); const F = flota(lv, q.i), d = st.t - q.t;
  if (F && d >= 0 && d < F) { const y = lv.gravedad![q.i]!.y ?? 14; return Math.max(-30, Math.min(34, (st.y - y) * 5 + st.vy * 4)); } // un muelle sin rebote: sube, se para y se queda
  return F ? peso(lv, d < 0 ? q.i - 1 : q.i) : q.de + (peso(lv, q.i) - q.de) * suave(d / PASO);
}
/** ¿Está flotando? Segundos que lleva, o -1. */
export function flotando(lv: Level, st: State): number { const q = st.grav; if (!q) return -1; const F = flota(lv, q.i), d = st.t - q.t; return F && d >= 0 && d < F ? d : -1; }
/** Pasa de tramo al cruzar una línea y devuelve lo que pesa la nave. */
export function gravita(lv: Level, st: State, ev: SimEvent[] | null): number {
  const Z = lv.gravedad!, i = tramoEn(lv, st.s); let q = st.grav;
  if (!q || i < q.i) st.grav = q = { i, t: -9, de: peso(lv, i) }; // al salir, al reaparecer o al volver atrás
  else if (i > q.i && st.t >= q.t + flota(lv, q.i)) { // los dos compases se flotan enteros
    const c = (60 / lv.bpm) * (Z[q.i + 1]!.flota ? 1 : 0.5), t = Math.ceil(st.t / c + 0.02) * c; // para flotar, en el pulso; lo demás, en el medio pulso
    st.grav = { i: q.i + 1, t, de: pesaAhora(lv, st) }; ev?.push({ t: 'gravedad', i: q.i + 1 });
  }
  return pesaAhora(lv, st);
}
