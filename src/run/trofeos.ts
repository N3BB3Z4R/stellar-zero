// Los trofeos: el arma de cada caudillo vencido. Aquí, las cuentas: cuáles se tienen, cuál se lleva y qué da en La Huida. Cómo cuelga de la nave, en render/trofeo.ts; su dibujo, en ui/trofeos.ts.
import { DURA, CABEN, DE_CAUDILLO, MODS, TIPO, maximo, nivel, type Equipo, type ModId } from './mods.ts';
import { dentro } from './fusion.ts'; import { MUNDOS } from '../levels/viaje.ts';

/** Un caudillo por mundo. */
export const TROFEOS = 14;
/** `lleva`: el que cuelga de la nave, o null si se ha quitado. */
export interface Trofeos { tengo: number[]; lleva: number | null }
const vale = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < TROFEOS;
/** Lo guardado; sin nada o con algo raro, vitrina vacía. Solo se lleva lo que se tiene. */
export function leeTrofeos(q: any): Trofeos {
  const tengo = Array.isArray(q?.tengo) ? [...new Set((q.tengo as unknown[]).filter(vale))] : []; return { tengo, lleva: vale(q?.lleva) && tengo.includes(q.lleva) ? q.lleva : null };
}
/** Recién ganado: se tiene y se lleva. Devuelve false si no hay tal caudillo. */
export function gana(t: Trofeos, n: number): boolean { if (!vale(n)) return false; if (!t.tengo.includes(n)) t.tengo.push(n); t.lleva = n; return true; }
/** Lo pone o, si ya se llevaba, lo quita. */
export function alterna(t: Trofeos, n: number): boolean { if (!t.tengo.includes(n)) return false; t.lleva = t.lleva === n ? null : n; return true; }

/** El arma de cada caudillo, por mundos: la que más se parece a la suya. Dos caudillos por arma y, en el orden del viaje, los siete primeros dan cada uno la suya; los otros siete las hacen crecer. */
export const ARMA: readonly ModId[] = ['drones', 'minas', 'onda', 'lanza', 'canon', 'arco', 'onda', 'lanza', 'minas', 'canon', 'enjambre', 'arco', 'drones', 'enjambre'];
/** Las armas que se llevan en los mapas sueltos: un tamaño por cada caudillo vencido. */
export function arsenalDe(t: Trofeos): Equipo { const e: Equipo = {}; for (const n of t.tengo) { const m = ARMA[n]; if (m) e[m] = nivel(e, m) + 1; } return e; }
/** Las armas de caudillo que ya pueden salir en La Huida: las ganadas y las de `ya`, que se dieron por abiertas a quien jugaba antes de que hubiera que ganarlas. */
export const barajaDe = (t: Trofeos, ya: readonly ModId[]): ModId[] => DE_CAUDILLO.filter((m) => ya.includes(m) || t.tengo.some((n) => ARMA[n] === m));
/** El primer mundo del viaje cuyo caudillo lleva esa arma. */
export const deQuien = (m: ModId) => MUNDOS.find((w) => ARMA[w] === m) ?? 0;
/** La que crece de verdad: la suya o, si está al máximo, metida en una fusión o sin abrir, la siguiente que quepa. Null si no cabe ninguna. */
export function premio(e: Equipo, n: number, hay: readonly ModId[]): ModId | null {
  const armas: ModId[] = MODS.filter((m) => TIPO[m] === 'arma'), i = Math.max(0, armas.indexOf(ARMA[n]!));
  for (let k = 0; k < armas.length; k++) { const m = armas[(i + k) % armas.length]!; if ((hay.includes(m) || nivel(e, m)) && nivel(e, m) < maximo(m) && !dentro(e, m)) return m; } return null;
}
/** Una vida o, con las cinco puestas, escudo para el mapa siguiente. */
export const botin = (vidas: number) => (vidas < CABEN ? { vidas: vidas + 1, regalo: 0 } : { vidas, regalo: DURA.escudo });
