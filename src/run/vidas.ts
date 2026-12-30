// Las tres vidas de un mapa suelto y lo que decide el platino. Solo cuentas: la vista y el juego preguntan aquí. En La Huida las vidas las lleva huida.ts.
export const VIDAS = 3;
/** Lo que se necesita saber de los ajustes. */
export interface Reglas { checkpoints: boolean; raiders: boolean; slow: boolean; wideWindow: boolean }
/** La vuelta en curso, desde la salida: caídas, si ha tenido alguna ayuda y si los enemigos no se han apagado en ningún momento. */
export interface Vuelta { caidas: number; ayudas: boolean; enemigos: boolean }
export const nueva = (): Vuelta => ({ caidas: 0, ayudas: false, enemigos: true });
/** Se mira durante toda la vuelta: quitar una ayuda o encender los enemigos a mitad no borra lo que ya se ha corrido. */
export function vigila(c: Vuelta, S: Reglas): void { if (S.slow || S.wideWindow) c.ayudas = true; if (!S.raiders) c.enemigos = false; }
/** ¿Se juega con vidas? Hace falta la máquina que las cobra y un sitio al que volver. */
export const conVidas = (S: Reglas) => S.raiders && S.checkpoints;
export const quedan = (c: Vuelta) => Math.max(0, VIDAS - c.caidas);
/** Tras una caída ya contada: se vuelve con el reloj en marcha, la máquina te alcanza o se empieza el mapa otra vez. */
export const decide = (c: Vuelta, S: Reglas): 'vuelve' | 'cazado' | 'empieza' => (!S.checkpoints ? 'empieza' : S.raiders && c.caidas > VIDAS ? 'cazado' : 'vuelve');
/** Segundos que se ve cada final antes de volver. El reloj de la carrera los cuenta. */
export const espera = (cazado: boolean, dead: number) => (cazado ? 1.15 : dead === 2 ? 0.45 : 0.75);

export const PLATINO = 4;
/** Medalla de una vuelta: 4 platino, 3 oro, 2 plata, 1 bronce. El platino es el oro sin caerse ni una vez y con los enemigos encendidos. */
export const medallaDe = (t: number, m: readonly [number, number, number], c: Vuelta): 0 | 1 | 2 | 3 | 4 => (c.ayudas ? 0 : t <= m[0] ? (c.caidas === 0 && c.enemigos ? PLATINO : 3) : t <= m[1] ? 2 : t <= m[2] ? 1 : 0);

/** Lo cerca que se pone la máquina según lo que te ha visto caer: parte de la distancia de siempre, sin bajar del sitio que ya tenía quien va despacio. Es solo vista: la regla de los 250 (caza.ts) no lo mira. */
export const CERCA = [1, 0.78, 0.58, 0.42] as const;
export const acerca = (sitio: number, caidas: number) => (caidas <= 0 ? sitio : Math.max(Math.min(sitio, 26), sitio * CERCA[Math.min(VIDAS, caidas)]!));
/** A qué distancia está al reaparecer. */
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
