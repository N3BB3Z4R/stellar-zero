// Las caídas de un mapa suelto: qué pasa tras cada una y qué quita las alas de su chapa. En Run y en Rush no tienen límite: se vuelve al último control con el reloj en marcha, y ese es todo el castigo. En Three Lives, la tercera devuelve a la salida. Solo cuentas: la vista y el juego preguntan aquí. En La Huida las vidas las lleva huida.ts.
import { type Modo, VIDAS } from './modos.ts';
/** Lo que se necesita saber de los ajustes. */
export interface Reglas { raiders: boolean; wideWindow: boolean }
/** La vuelta en curso, desde la salida: caídas, cuántas van seguidas sin cruzar un control y si ha tenido alguna ayuda (la ventana ampliada o ir sin enemigos). */
export interface Vuelta { caidas: number; seguidas: number; ayudas: boolean }
export const nueva = (): Vuelta => ({ caidas: 0, seguidas: 0, ayudas: false });
/** Se mira durante toda la vuelta: quitar una ayuda a mitad no borra lo que ya se ha corrido con ella. */
export function vigila(c: Vuelta, S: Reglas): void { if (S.wideWindow || !S.raiders) c.ayudas = true; }
/** Caídas que quedan antes de volver a la salida; sin límite, nada. */
export const quedan = (modo: Modo, c: Vuelta): number | undefined => (modo === 2 ? Math.max(0, VIDAS - c.caidas) : undefined);
/** Tras una caída: al último control cruzado, con el reloj en marcha. Si no hay ninguno al que volver, o si en Three Lives era la última, el mapa empieza otra vez con el reloj a cero. */
export const decide = (modo: Modo, c: Vuelta, hayControl: boolean): 'vuelve' | 'empieza' => (hayControl && quedan(modo, c) !== 0 ? 'vuelve' : 'empieza');
/** Segundos que se ve cada final antes de volver. El reloj de la carrera los cuenta. */
export const espera = (cazado: boolean, dead: number) => (cazado ? 1.15 : dead === 2 ? 0.7 : 0.75);

/** Medalla de una vuelta de Run: 3 oro, 2 plata, 1 bronce. Las caídas no la quitan: ya cuestan tiempo. */
export const medallaDe = (t: number, m: readonly [number, number, number], c: Vuelta): 0 | 1 | 2 | 3 => (c.ayudas ? 0 : t <= m[0] ? 3 : t <= m[1] ? 2 : t <= m[2] ? 1 : 0);
/** ¿Gana las alas? Acabar sin caerse ni una vez y sin ayudas, en cualquier modo y a cualquier tiempo. */
export const limpia = (c: Vuelta) => !c.ayudas && c.caidas === 0;

/** Lo cerca que se pone la máquina según las caídas seguidas en el mismo tramo; al cruzar un control vuelve a su sitio. Parte de la distancia de siempre, sin bajar del sitio que ya tenía quien va despacio. Es solo vista: la regla de los 250 (caza.ts) no lo mira. */
export const CERCA = [1, 0.78, 0.58, 0.42] as const;
export const acerca = (sitio: number, seguidas: number) => (seguidas <= 0 ? sitio : Math.max(Math.min(sitio, 26), sitio * CERCA[Math.min(CERCA.length - 1, seguidas)]!));
/** A qué distancia está al reaparecer, según las seguidas. */
export const DESDE = [120, 92, 66, 44] as const;

/** Grabación de la vuelta: s, x, y diez veces por segundo, sin rebobinar. Al reaparecer, la s da un salto atrás entre dos puntos: ahí no se interpola. */
export const salta = (g: ArrayLike<number>, i: number) => (i + 1) * 3 < g.length && g[(i + 1) * 3]! < g[i * 3]! - 0.05;
/** Lo que se graba mientras se cae: la nave sigue su vuelo y la gravedad manda. */
export const cayendo = (st: { s: number; x: number; y: number; v: number; vx: number; vy: number; dead: number }, d: number, g: number): [number, number, number] => (st.dead === 2 ? [st.s + st.v * d, st.x + st.vx * d, st.y + st.vy * d - (g * d * d) / 2] : [st.s, st.x, st.y]);
/** El trozo más largo sin caídas entre los segundos `a` y `b` de la grabación, para la repetición. Se deja fuera también lo de justo antes de cada una. */
export function limpio(g: ArrayLike<number>, a: number, b: number): [number, number] {
  let r: [number, number] = [a, a], ini = a; const fin = (t: number, sig: number) => { if (t - ini > r[1] - r[0]) r = [ini, t]; ini = sig; };
  for (let i = Math.max(0, Math.floor(a * 10)); i < b * 10; i++) if (salta(g, i)) fin(i / 10 - 1.6, i / 10 + 0.3);
  fin(b, b); return r;
}
