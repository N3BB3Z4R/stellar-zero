// Los cráteres de la Superficie lunar: media caña en curva. Cuanto más alto por la pared, más deprisa se sale; quien pasa del borde, se cae. Diseño, en tools/ref/plan/SELVA-LUNA.md.
// CÓMO SE USA (pieza `b.crater`, en kit.ts; el nivel, con `m2: true` y g = 12):
//   b.wide(120);                                                // siempre se llega rodando o volando a su boca, que es llana
//   b.crater(520, { giro: 22 }).gap(150, -8);                   // gira a la derecha: empuja hacia la pared izquierda. Acaba en rampa que lanza
//   b.crater(620, { giro: -22, W: 40, H: 22 }).control(-560);   // se cae dentro: dale 450 m o más, que a 80 se vuela la mitad que a 130
//   b.crater(500, { cx: -48, W: 30, avanza: false });           // dos bocas a la vez: en el aire se elige; el segundo, sin `avanza`, mueve el cursor
//   b.crater(500, { cx: 48, W: 30, H: 24, sale: 9 }).gap(170, -10).wide(300);
// Tras un cráter con `sal`, suelo tan ancho como él (quien iba alto sale por el lado); y donde se cae volando, también.
// `W`, medio ancho; `H`, alto del borde; `f`, medio fondo llano; `ent`, metros en que se levantan las paredes; `sal`, metros en que se bajan (0: cortado, se sale volando desde donde se esté);
// `giro`, grados cada 100 m (positivo, a la derecha); `sale`, lo que sube la rampa final. Cosas en la pared: `b.enCrater(ds, u, h)` da celda y `b.roca(ds, u, ancho, alto)`, piedra, con u de -1 (borde izquierdo) a 1.
// Vuelo desde la rampa normal (sale 7) hasta 8 m más abajo: 200 m a 80, 360 a 110 y 440 o más a 125. Giros de 14 a 26; con más de 26, a fondo no se aguanta dentro.
//
// La física es la de siempre: `x`, metros a lo ancho; `y`, altura de verdad, así que en el aire todo cae recto. Aquí está lo que un plano no tiene: el alto del suelo según `x`, el vaivén de la pared y el empujón.
import { T } from './tuning.ts';
import type { Block, Input, Level, SimEvent, State } from './types.ts';

export interface Crater { s0: number; s1: number; /** alto del fondo en la boca */ y: number; cx: number; W: number; H: number; f: number; ent: number; sal: number }
const suave = (k: number) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
/** Cuánto se han levantado las paredes en `s`, de 0 a 1. */
export const abre = (q: Crater, s: number) => suave((s - q.s0) / q.ent) * (q.sal ? suave((q.s1 - s) / q.sal) : 1);
/** De 0 (fondo) a 1 (borde), a lo ancho. */
export const sube = (q: Crater, x: number) => { const t = (Math.abs(x - q.cx) - q.f) / (q.W - q.f); return t < 0 ? 0 : t > 1 ? 1 : t; };
/** Alto de la pared sobre el fondo. */
export const alto = (q: Crater, s: number, x: number) => { const t = sube(q, x); return t ? q.H * abre(q, s) * t * t : 0; };
/** Pendiente a lo ancho (tangente; positiva, sube hacia la derecha). */
export const cuesta = (q: Crater, s: number, x: number) => (2 * q.H * abre(q, s) * sube(q, x) * Math.sign(x - q.cx)) / (q.W - q.f);
export const craterDe = (lv: Level, b: Block | undefined): Crater | null => (b?.crater === undefined ? null : lv.crateres![b.crater]!);
/** Metros que levanta el cráter a este suelo en (s, x). */
export const alza = (lv: Level, b: Block, s: number, x: number) => { const q = craterDe(lv, b); return q ? alto(q, s, x) : 0; };
/** Lo rápido que sube el suelo bajo la nave por moverse por él. En la boca, con tope: saltar o botar en una pared que aún se levanta lanzaba la nave a más de un kilómetro. */
export const trepa = (q: Crater, st: State) => { const w = ((alto(q, st.s + 0.5, st.x) - alto(q, st.s - 0.5, st.x)) * st.v) + cuesta(q, st.s, st.x) * (st.vx + (st.vaiven ?? 0)); return st.s < q.s0 + q.ent ? Math.min(T.craterBoca, w) : w; };

/** El cráter que pisa la nave o del que viene volando. */
export const mio = (lv: Level, st: State): Crater | null => (st.crater === undefined ? null : lv.crateres![st.crater]!);
/** El empujón de la pared, de 0 a 1: lo que brilla la franja y lo que suena. */
export const empujon = (lv: Level, st: State) => { const q = mio(lv, st); if (!q || st.mode === 1) return 0; const t = sube(q, st.x); return t * t * abre(q, st.s); };

/** El tope de la salida: subir por la pared, la rampa y el salto se sumaban, y se volaba kilómetro y pico por encima del mapa. Al saltar, lo justo para despegarse de la pared, y en la rampa de salida, el tope; en el aire, lo que sobra se pierde en un par de décimas, sin tirón. En segundos de subida, así que con más peso el tope sube igual. */
export function vuela(lv: Level, st: State): void {
  if (st.mode === 0 || st.crater === undefined) return; // el bote también: caer en la pared cruzándola devolvía cincuenta metros por segundo
  const tope = T.craterSale * lv.g, q = lv.crateres![st.crater]!;
  if (st.mode === 1 && st.airT === 0 && st.jumped) st.vy = Math.min(st.vy, st.s > q.s1 - 50 ? tope : Math.max(tope, st.vy - T.jumpV + 3));
  if (st.vy > tope) st.vy += (tope - st.vy) * Math.min(1, T.dt / (st.s > q.s1 - 50 ? 0.03 : T.craterSuelta));
}

/** Tras el gas: la altura en la pared pone la velocidad, y en el aire, que no hay, no se pierde. `v0`, la de antes del gas. Frenar siempre frena. */
export function lanzado(st: State, q: Crater, inp: Input, v0: number): void {
  if (inp.thr < 0) return;
  if (st.mode === 1) { st.v = Math.max(st.v, v0); return; }
  const t = sube(q, st.x), u = t * t * abre(q, st.s), meta = T.craterV0 + (T.craterV1 - T.craterV0) * u;
  if (meta > v0) st.v = Math.max(st.v, Math.min(meta, v0 + T.craterA * u * T.dt)); else st.v = Math.max(st.v, v0 - T.craterCae * T.dt);
}
/** Vaivén: la curva echa hacia la pared de fuera y la pared devuelve al fondo. Guarda inercia: es lo que hace que apetezca columpiarse. Devuelve metros por segundo a lo ancho. */
export function mece(st: State, q: Crater, curva: number): number {
  let w = st.vaiven ?? 0;
  if (st.mode === 1) w -= w * T.craterAire * T.dt;
  else { const p = cuesta(q, st.s, st.x); w += (-T.craterPeso * p / Math.sqrt(1 + p * p) - T.craterCurva * st.v * st.v * curva - T.craterRoza * w) * T.dt; }
  return (st.vaiven = w);
}
/** Al tocar suelo: de qué cráter es. Fuera de ellos no queda nada de la regla. */
export function pisa(st: State, b: Block, ev: SimEvent[] | null): void {
  if (b.crater === st.crater) return; if (b.crater === undefined) { st.crater = undefined; st.vaiven = undefined; return; }
  st.crater = b.crater; st.vaiven ??= 0; ev?.push({ t: 'crater', id: b.crater });
}
