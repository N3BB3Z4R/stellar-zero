// La rama de la Selva colosal: se dobla con tu peso y te lanza. Diseño, en tools/ref/plan/SELVA-LUNA.md.
//
// Al caer encima se hunde (3,5 m rodando, hasta 7 cuanto más fuerte es la caída) y a los 1,2 s devuelve. Saltar justo entonces suma su subida: el doble de alto. A destiempo, un salto normal.
// El reloj empieza al pisarla y no depende de la velocidad ni de la música. Cuanto más alto se viene, más se hunde y más lanza: encadenar ramas es ir a más.
//   b.gap(20, -6).rama(245, { a: -2, b: 2 });                         // un escalón de 6 m y una rama ancha: se hunde casi 7
//   b.put(0, 330, -2.6, -1.6, { y: b.y + 4 * b.H, th: 3 }); b.gap(0, -1.2).floor(360, 0, 2);   // arriba a la izquierda, lanzado; a la derecha, por el suelo
//   b.rama(290, { a: 1, b: 2, ds: -40, sube: 3 });                    // con `ds` no avanza el cursor; `sube`, pisos. Encadenadas, cambiando de lado, con 16 m como mucho de centro a centro
//   b.hoja(-40, 1);                           // hoja que lanza siempre a 22 m/s, en el carril 1 y 40 m antes del cursor
// El salto sale 1,2 s después de pisarla, no en el borde. De la pisada a donde se cae lanzado (60, 80 y 110 m/s): tras un escalón de 6 m, 177, 236 y 325 m a la misma altura y 155, 207 y 285 a 4 pisos; pisada rodando, 148, 198 y 272, y 134, 179 y 246 a 2 pisos.
// Así que la rama acaba a unos 135 m de donde la pisa quien va a 110 y lo de arriba se SOLAPA con ella, al lado y nunca encima (se da con la cabeza): empieza donde cae el lento y dura hasta donde cae el rápido. Cada rama separa más al lento del rápido: tras dos o tres, suelo largo.
// Detrás de una rama, el suelo pegado y 1,2 m más abajo (`b.gap(0, -1.2)`), o un balcón (`b.gap(20, -8)`). Un hueco al mismo nivel es una trampa: en él cae, lanzado, quien va a la velocidad justa.
// Altura de un salto normal, 3 m (un piso son 2,3); lanzado, 7,5 m desde una rama pisada rodando, 12 tras caer de un salto normal y 14,5 tras otro lanzamiento. Vuelo a la misma altura: 0,8 s; 1,3, 1,6 y 1,75 (tras un escalón de 6 m, como tras otro lanzamiento).
// Para que haga falta la rama a cualquier velocidad, lo de arriba se sube en vez de alejarse: a 2 pisos o más un salto normal ya no llega; rodando se alcanzan 2, tras un salto 4 y tras un escalón o un vuelo, 5.
// Lo justo: que la rama alta sea el premio y debajo quede un camino bajo, o que el hueco lo salve un salto normal y lanzado se gane tiempo. La primera, sola y sobre suelo.
// Quien salta en el escalón cae más allá: a 47, 66 y 99 m del principio con un hueco de 20. Por eso, tras un escalón, 245 m de rama. Si a la punta le quedan menos de 1,2 s, apenas cede: no lanza, pero tampoco deja a nadie hundido.
// En una rama no hay botecito, y mantener pulsado no salta: hay que esperar. Nada de crestas (cambios fuertes de cabeceo) encima de una.
// Dibujo y sonido, en src/render/rama.ts. Robot: tools/bot/ramas.ts (`compasea`, con el error que se le diga). Prueba: tools/test/rama.test.ts.
import { T } from './tuning.ts';
import type { Level, SimEvent, State } from './types.ts';

export interface Rama { s0: number; s1: number; x0: number; x1: number; y: number; bloques: number[] }
/** Rama que se mece: cuál, el segundo en que empezó a bajar y los metros que baja. */
export type Doblez = readonly [id: number, t0: number, d: number];

/** Al devolver no se para en seco: se pasa un palmo y se queda temblando. */
const FRENA = 6, TIEMBLA = 9, CALMA = 1.4;
/** Altura de la rama `d` segundos después de pisarla, si baja `D` metros. */
export function comba(D: number, d: number): number {
  if (d <= 0) return 0; const P = T.ramaDura; if (d < P) return -D * Math.sin((Math.PI * d) / P);
  const u = d - P; return u > CALMA ? 0 : ((D * Math.PI) / P) * Math.exp(-FRENA * u) * (Math.sin(TIEMBLA * u) / TIEMBLA);
}
/** Lo que suma a un salto clavado una rama que baja `D` metros, en m/s. */
export const empuje = (D: number) => (D * Math.PI) / T.ramaDura;
/** Nota de un salto `d` segundos después de pisarla: 1 si es cuando devuelve, 0 a destiempo. */
export function nota(d: number): number { const e = d - T.ramaDura, m = Math.abs(e) - T.ramaClava; return m <= 0 ? 1 : Math.max(0, 1 - m / ((e < 0 ? T.ramaAntes : T.ramaTarde) - T.ramaClava)); }
export function doblez(st: State, id: number): Doblez | null { if (st.ramas) for (const q of st.ramas) if (q[0] === id) return q; return null; }
export function doblada(st: State, id: number, t = st.t): number { const q = doblez(st, id); return q ? comba(q[2], t - q[1]) : 0; }

/** La nave está sobre la rama `id`. Con `fall` > 0 acaba de caer en ella y la dobla otra vez, desde donde esté; rodando solo la dobla al entrar. */
export function pisa(lv: Level, st: State, id: number, fall: number, ev: SimEvent[] | null): void {
  const era = doblez(st, id); if (era && fall <= 0) return;
  const queda = (lv.ramas![id]!.s1 - st.s) / Math.max(30, st.v), cabe = queda < T.ramaDura ? 0.5 / Math.max(0.05, Math.sin((Math.PI * Math.max(0, queda)) / T.ramaDura)) : 99; // si la vuelta no cabe en lo que queda, apenas cede: nunca se llega a la punta con ella hundida
  const y = Math.max(0, -doblada(st, id)), D = Math.max(y, 0.1, Math.min(T.ramaMucho, cabe, T.ramaPoco + Math.max(0, fall - 4) * T.ramaCaida)), t0 = st.t - (Math.asin(Math.min(1, y / D)) * T.ramaDura) / Math.PI;
  st.ramas = [...(st.ramas ?? []).filter((q) => q[0] !== id && st.t - q[1] < T.ramaDura + CALMA), [id, t0, D]]; ev?.push({ t: 'rama', id, d: D });
}
const z = { id: -1, q: 0, v: 0 };
/** Si se salta ahora: de qué rama, con qué nota y lo que sumaría clavado. Vale también en la cortesía de después del borde. Objeto compartido. */
export function lanzada(lv: Level, st: State): typeof z {
  z.id = -1; z.q = z.v = 0; const l = st.ramas, q = l?.[l.length - 1]; if (!q) return z; const r = lv.ramas![q[0]]!;
  if (st.s < r.s0 - 1 || st.s > r.s1 + 14) return z; z.id = q[0]; z.q = nota(st.t - q[1]); z.v = empuje(q[2]); return z;
}
/** A cuántos m/s lanza ese bloque si es una hoja; si no, 0. */
export const hoja = (lv: Level, id: number) => lv.blocks[id]?.hoja ?? 0;
