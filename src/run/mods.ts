// Catálogo de mejoras de La Huida: qué hay, qué da cada nivel y qué tres se ofrecen en el taller.
import type { Kit } from './fisica.ts';

export type ModId = 'enjambre' | 'lanza' | 'arco' | 'minas' | 'drones' | 'onda' | 'burbuja' | 'cable' | 'warp' | 'salto' | 'turbina' | 'iman';
export type Tipo = 'arma' | 'casco' | 'motor';
export type Equipo = Partial<Record<ModId, number>>;
/** Cifras por nivel (la 0 es no tenerla). Las leen los textos, las armas y la física: así el cartel nunca miente. */
export const CIFRAS = {
  enjambre: [0, 4, 6, 9], lanza: [0, 15, 24, 36], arco: [0, 2, 4, 6], minas: [0, 15, 22, 30], drones: [0, 1, 2, 3], onda: [10, 14, 20, 28],
  burbuja: [0, 25, 18, 12], cable: [0, 1, 2, 3], warp: [0, 80, 110, 140], salto: [0, 1, 2], turbina: [0, 35, 55, 75], iman: [0, 5, 8, 12],
} as const satisfies Record<ModId, readonly number[]>;
/** Derribos que pide cada carga del warp. */
export const CARGA = [0, 8, 6, 4] as const;
export const TIPO: Record<ModId, Tipo> = { enjambre: 'arma', lanza: 'arma', arco: 'arma', minas: 'arma', drones: 'arma', onda: 'arma', burbuja: 'casco', cable: 'casco', warp: 'motor', salto: 'motor', turbina: 'motor', iman: 'motor' };
export const MODS = Object.keys(TIPO) as ModId[];
export const maximo = (id: ModId) => CIFRAS[id].length - 1;
export const nivel = (e: Equipo, id: ModId) => e[id] ?? 0;
export const cifra = (e: Equipo, id: ModId) => CIFRAS[id][nivel(e, id)] ?? 0;

/** Lo que el equipo cambia en la física. Las armas no tocan nada de esto. */
export function kitDe(e: Equipo): Kit {
  return { saltos: cifra(e, 'salto'), gasto: 1 - cifra(e, 'turbina') / 100, empuje: 1 + nivel(e, 'turbina') * 0.25, iman: cifra(e, 'iman'), escudo: nivel(e, 'burbuja') ? 1 : 0, regen: cifra(e, 'burbuja'), warp: cifra(e, 'warp') };
}
/** Tres cartas distintas. Nunca las tres del mismo tipo, siempre un arma hasta tener dos, y lo que ya llevas sale algo más. */
export function oferta(e: Equipo, r: () => number, fuera: readonly ModId[] = []): ModId[] {
  const libres = MODS.filter((m) => nivel(e, m) < maximo(m)), saca = (de: ModId[]) => { const p = de.map((m) => (nivel(e, m) ? 1.7 : 1) * (fuera.includes(m) ? 0.12 : 1)); let z = r() * p.reduce((a, b) => a + b, 0); for (let i = 0; i < de.length; i++) { z -= p[i]!; if (z <= 0) return de[i]!; } return de[de.length - 1]!; };
  const armas = MODS.filter((m) => TIPO[m] === 'arma' && nivel(e, m)).length, out: ModId[] = [];
  for (let k = 0; k < 3; k++) { let de = libres.filter((m) => !out.includes(m)); const q = k === 0 && armas < 2 ? de.filter((m) => TIPO[m] === 'arma') : k === 1 && !out.some((m) => TIPO[m] !== 'arma') ? de.filter((m) => TIPO[m] !== 'arma') : k === 2 && TIPO[out[0]!] === TIPO[out[1]!] ? de.filter((m) => TIPO[m] !== TIPO[out[0]!]) : de; if (q.length) de = q; if (de.length) out.push(saca(de)); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; } return out;
}
/** Un mapa al azar de cada mundo, del primero al último. */
export const ruta = (r: () => number, mundos = 7): number[] => Array.from({ length: mundos }, (_, w) => w * 3 + Math.floor(r() * 3));
/** Lo que corre la Cosechadora, en m/s: sube de mundo en mundo y un poco dentro de cada mapa. */
export const acoso = (tramo: number, avance: number) => 52 + tramo * 1.9 + avance * 3;
/** Cuánto aguantan los enemigos, de 1 a 2,2. */
export const dureza = (tramo: number) => 1 + tramo * 0.2;
