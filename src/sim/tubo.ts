// El tubo de La Garganta: suelo, paredes y techo son pista. Ver tools/ref/plan/MECANICAS.md, 11.
// La física es la de siempre: `x` son metros de pared y `y`, altura hacia el centro, así que la gravedad tira hacia la pared sin tocar nada. Aquí solo está lo que
// un plano no tiene: `x` da la vuelta y quien pasa del centro cae hacia el otro lado. La forma redonda la pone el dibujo (`dobla`).
import { T } from './tuning.ts';
import type { Block, Level, SimEvent, State } from './types.ts';

/** Tramo de tubo: el suelo se enrolla en los primeros `ent` metros y se desenrolla en los últimos. */
export interface Tubo { s0: number; s1: number; ent: number }
/** Radio, y vuelta entera en metros de pared. */
export const RADIO = 14, VUELTA = 2 * Math.PI * RADIO;
/** Desde este grado de cierre ya se pasa de un canto al otro. */
const CIERRA = 0.985;
const suave = (k: number) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
/** Cuánto se ha enrollado el suelo en `s`: 0, pista plana; 1, tubo cerrado. */
export function cierre(lv: Level, s: number): number { for (const q of lv.tubos ?? []) if (s > q.s0 && s < q.s1) return suave((s - q.s0) / q.ent) * suave((q.s1 - s) / q.ent); return 0; }
export const cerrado = (lv: Level, s: number) => cierre(lv, s) > CIERRA;
/** Metros que hay que sumar a `c` para tener su copia más cercana a `x`. Fuera del tubo, ninguno. */
export const copia = (lv: Level, s: number, x: number, c: number) => (cerrado(lv, s) ? Math.round((x - c) / VUELTA) * VUELTA : 0);
/** Tramo en que el tubo entero gira: el suelo se lleva a la nave de lado a `v` m/s (positivo, a la derecha). Lo que no es suelo está quieto. */
export interface Giro { s0: number; s1: number; v: number }
export function arrastre(lv: Level, s: number): number { for (const q of lv.giros ?? []) if (s > q.s0 && s < q.s1) return q.v * suave((s - q.s0) / 80) * suave((q.s1 - s) / 80); return 0; }
/** Flechas de luz en el suelo, entre dos metros, que corren desde `x0` hacia `x1`. */
export interface Flecha { s0: number; s1: number; x0: number; x1: number }
/** `x` siempre dentro de media vuelta a cada lado. */
export const recoge = (x: number) => x - Math.round(x / VUELTA) * VUELTA;
export const vecina = (lv: Level, st: State, b: Block, ox = 0) => copia(lv, st.s, st.x, (b.x0 + b.x1) / 2 + ox);

/** Rebote a compás dentro del tubo: sale con lo justo para pasar del centro y ya no se corta al soltar. Los demás saltos se quedan siempre por debajo. */
export function lanza(lv: Level, st: State, q: number, ev: SimEvent[] | null): void {
  if (!cerrado(lv, st.s)) return;
  if (q > T.tuboNota && cerrado(lv, st.s + st.v * 1.2)) { st.vy = Math.sqrt(2 * lv.g * RADIO + T.tuboCentro ** 2); st.cut = false; ev?.push({ t: 'cruza' }); }
  else st.vy = Math.min(st.vy, Math.sqrt(2 * lv.g * (RADIO - T.tuboFalta)));
}
/** Tras mover la nave: da la vuelta a `x` y, si ha pasado del centro, la cuelga de la pared de enfrente. */
export function rodea(lv: Level, st: State, ev: SimEvent[] | null): void {
  const k = cierre(lv, st.s); if (!k) return;
  if (k <= CIERRA) { const m = VUELTA / 2 - 1.5; if (Math.abs(st.x) > m) { st.x = Math.sign(st.x) * m; st.vx = st.commitVx = 0; } return; } // al enrollarse aún hay rendija: que nadie se cuele por ella
  if (st.y > RADIO) { st.y = 2 * RADIO - st.y; st.vy = -st.vy; st.x += VUELTA / 2; st.cruces = (st.cruces ?? 0) + 1; ev?.push({ t: 'cruce' }); }
  if (Math.abs(st.x) > VUELTA / 2) st.x = recoge(st.x);
}
/** Lleva `a` (un estado anterior) a las mismas cuentas que `b`: misma posición en el espacio, pero medida desde la pared de `b`. Para interpolar. */
export function iguala(a: { x: number; y: number; vy?: number }, b: { x: number }, cruces: number): void {
  if (cruces % 2) { a.x += VUELTA / 2; a.y = 2 * RADIO - a.y; if (a.vy !== undefined) a.vy = -a.vy; }
  a.x += Math.round((b.x - a.x) / VUELTA) * VUELTA;
}
/** Medio giro del cruce, en radianes. Quien lleva impulso para pasar del centro empieza a girar nada más despegar y acaba justo antes de posarse: hecho solo en el centro, la imagen daba la vuelta
 * en medio segundo y mareaba. Los demás saltos no giran. Solo depende de la altura y de si se sube o se baja, así que no puede desfasarse. */
export function medioGiro(y: number, vy: number, g: number): number {
  if (vy * vy <= 2 * g * (RADIO - y)) return 0; const c = T.tuboCentro, v0 = Math.sqrt(c * c + 2 * g * RADIO), v = Math.sqrt(c * c + 2 * g * Math.max(0, RADIO - y)), u = (v0 - v) / (v0 - c) / 2; // parte del vuelo hasta aquí
  const k = Math.PI * suave((u - T.tuboGira) / (1 - 2 * T.tuboGira)); return vy > 0 ? k : -k;
}
