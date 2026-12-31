// A qué paso corre el reloj del juego. Es el único sitio que lo decide: game.ts escala con él el fotograma entero, y audio.ts, la música de los mapas que van a compás.
// La simulación no se entera (cuenta sus propios segundos): tiempos, fantasmas y medallas valen igual a los dos ritmos.
import type { Level } from '../sim/types.ts'; import type { Modo } from './modos.ts';

/** El de Run y La Huida, y el de Rush y Three Lives: segundos de juego por segundo de verdad. */
export const NORMAL = 0.85, RAPIDO = 1;
/** El de una carrera. El robot va siempre a 1: sus medidas son de cuando no había otro. */
export const ritmoDe = (modo: Modo, robot = false): number => (modo > 0 || robot ? RAPIDO : NORMAL);
/** El de un fotograma: solo la salida, la carrera y la caída llevan el de la carrera. Menú, pausa, meta y repetición, a 1. */
export const ritmoEn = (fase: string, modo: Modo, robot = false): number => (fase === 'intro' || fase === 'run' || fase === 'dead' ? ritmoDe(modo, robot) : RAPIDO);

/** ¿Lleva el mapa algo que golpea o se mueve con el pulso de la canción? Es todo lo que en src/sim mira `lv.bpm`: piezas que van y vienen (prensas, grúas, muelas), aspas, piezas que encajan en el pulso, oleaje con sus mareas y barridos, cubiertas, gravedad y los golpes del duelo. */
export const aCompas = (lv: Level): boolean => !!(lv.blades.length || lv.olas?.length || lv.mareas?.length || lv.barridos?.length || lv.cubiertas?.length || lv.gravedad?.length || lv.duelo || lv.blocks.some((b) => b.motion || b.trigger?.pulso));
/** Cuánto se frena la canción: en esos mapas, lo mismo que el reloj, para que el golpe se siga oyendo donde se ve; en los demás suena entera y a su aire. */
export const tempoDe = (paso: number, compas: boolean): number => (compas ? paso : 1);
