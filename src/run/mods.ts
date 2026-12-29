// Catálogo de mejoras de La Huida: qué hay, qué da cada nivel y qué tres se ofrecen en el taller.
import type { Kit } from './fisica.ts';

export type ModId = 'enjambre' | 'lanza' | 'arco' | 'minas' | 'drones' | 'onda' | 'canon' | 'burbuja' | 'cable' | 'ariete' | 'repuesto' | 'warp' | 'salto' | 'turbina' | 'iman' | 'deposito' | 'quillas' | 'muelles' | 'furia' | 'cadena';
export type Tipo = 'arma' | 'casco' | 'motor' | 'rara';
export type Equipo = Partial<Record<ModId, number>>;
/** Cifras por nivel (la 0 es no tenerla). Las leen los textos, las armas y la física: así el cartel nunca miente. */
export const CIFRAS = {
  enjambre: [0, 4, 6, 9], lanza: [0, 15, 24, 36], arco: [0, 2, 4, 6], minas: [0, 15, 22, 30], drones: [0, 1, 2, 3], onda: [10, 14, 20, 28], canon: [0, 8, 12, 17],
  burbuja: [0, 25, 18, 12], cable: [0, 1, 2, 3], ariete: [0, 1, 2, 3], repuesto: [0, 2, 2, 2],
  warp: [0, 80, 110, 140], salto: [0, 1, 2], turbina: [0, 35, 55, 75], iman: [0, 5, 8, 12], deposito: [0, 25, 50, 80], quillas: [0, 35, 60, 85], muelles: [0, 25, 50, 80],
  furia: [2, 4], cadena: [1, 2],
} as const satisfies Record<ModId, readonly number[]>;
/** Derribos que pide cada carga del warp. */
export const CARGA = [0, 8, 6, 4] as const;
export const TIPO: Record<ModId, Tipo> = { enjambre: 'arma', lanza: 'arma', arco: 'arma', minas: 'arma', drones: 'arma', onda: 'arma', canon: 'arma', burbuja: 'casco', cable: 'casco', ariete: 'casco', repuesto: 'casco', warp: 'motor', salto: 'motor', turbina: 'motor', iman: 'motor', deposito: 'motor', quillas: 'motor', muelles: 'motor', furia: 'rara', cadena: 'rara' };
export const MODS = Object.keys(TIPO) as ModId[];
/** Puntos de medalla (bronce 1, plata 2, oro 3; 63 en los 21 mapas) con los que cada pieza empieza a salir en el taller. Las doce que no están aquí salen desde el primer día. Abrir una da variedad, no ventaja: hay más donde elegir, no más que llevarse. */
export const ABRE: Partial<Record<ModId, number>> = { canon: 1, ariete: 3, muelles: 6, deposito: 10, furia: 15, quillas: 21, repuesto: 28, cadena: 36 };
export const puntosDe = (best: Record<string, { medal: number }>) => Object.values(best).reduce((a, r) => a + r.medal, 0);
export const abiertas = (puntos: number): ModId[] => MODS.filter((m) => (ABRE[m] ?? 0) <= puntos);
/** La próxima pieza y los puntos que faltan, o null si ya están todas. */
export const proxima = (puntos: number) => { const m = MODS.filter((q) => (ABRE[q] ?? 0) > puntos).sort((a, b) => ABRE[a]! - ABRE[b]!)[0]; return m ? { id: m, faltan: ABRE[m]! - puntos } : null; };
/** Las que se abren al pasar de `a` a `b` puntos. */
export const nuevas = (a: number, b: number) => abiertas(b).filter((m) => (ABRE[m] ?? 0) > a);
export const maximo = (id: ModId) => CIFRAS[id].length - 1;
export const nivel = (e: Equipo, id: ModId) => e[id] ?? 0;
export const cifra = (e: Equipo, id: ModId) => CIFRAS[id][nivel(e, id)] ?? 0;

/** Por cuánto se multiplica la nota de un rebote para que el margen del perfecto (0,85) sea un `n` % más ancho. La nota es 4k(1-k), así que el margen de serie mide √0,15. */
const ancho = (n: number) => (n ? 0.85 / (1 - 0.15 * (1 + n / 100) ** 2) : 1);
/** Lo que el equipo cambia en la física. Las armas no tocan nada de esto. */
export function kitDe(e: Equipo): Kit {
  return { saltos: cifra(e, 'salto'), gasto: 1 - cifra(e, 'turbina') / 100, empuje: 1 + nivel(e, 'turbina') * 0.25, iman: cifra(e, 'iman'), dura: 1 + cifra(e, 'deposito') / 100, suelto: 1 - cifra(e, 'quillas') / 100, rebote: ancho(cifra(e, 'muelles')), escudo: nivel(e, 'burbuja') ? 1 : 0, regen: cifra(e, 'burbuja'), warp: cifra(e, 'warp') };
}
/** Tres cartas distintas. Nunca las tres del mismo tipo, siempre un arma hasta tener dos, lo que ya llevas sale algo más y las raras, de una en una y menos de la mitad. `fuera`: las que se acaban de rechazar. `hay`: las que ya han abierto las medallas. */
export function oferta(e: Equipo, r: () => number, fuera: readonly ModId[] = [], hay: readonly ModId[] = MODS): ModId[] {
  const libres = hay.filter((m) => nivel(e, m) < maximo(m)), saca = (de: ModId[]) => { const p = de.map((m) => (nivel(e, m) ? 1.7 : 1) * (TIPO[m] === 'rara' ? 0.45 : 1) * (fuera.includes(m) ? 0.12 : 1)); let z = r() * p.reduce((a, b) => a + b, 0); for (let i = 0; i < de.length; i++) { z -= p[i]!; if (z <= 0) return de[i]!; } return de[de.length - 1]!; };
  const armas = MODS.filter((m) => TIPO[m] === 'arma' && nivel(e, m)).length, out: ModId[] = [];
  for (let k = 0; k < 3; k++) { let de = libres.filter((m) => !out.includes(m) && !(TIPO[m] === 'rara' && out.some((o) => TIPO[o] === 'rara'))); const q = k === 0 && armas < 2 ? de.filter((m) => TIPO[m] === 'arma') : k === 1 && !out.some((m) => TIPO[m] !== 'arma') ? de.filter((m) => TIPO[m] !== 'arma') : k === 2 && TIPO[out[0]!] === TIPO[out[1]!] ? de.filter((m) => TIPO[m] !== TIPO[out[0]!]) : de; if (q.length) de = q; if (de.length) out.push(saca(de)); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; } return out;
}
/** Vidas al salir y las que caben. Con el tope, en la ruta completa se sigue teniendo algo que perder en el mapa 15; sin él, quien no muera llegaría al último con 23. */
export const VIDAS = 3, CABEN = 5;
/** Ruta rápida: un mapa al azar de cada mundo, del primero al último. Completa: los tres de cada uno, en orden. */
export const ruta = (r: () => number, larga = false, mundos = 7): number[] => (larga ? Array.from({ length: mundos * 3 }, (_, i) => i) : Array.from({ length: mundos }, (_, w) => w * 3 + Math.floor(r() * 3)));
/** Veces que se pueden pedir otras tres cartas en una partida. */
export const tiradas = (larga: boolean) => (larga ? 3 : 1);
/** Lo que corre la Cosechadora, en m/s. `p` es lo que se lleva de ruta, de 0 a 1: las dos rutas empiezan y acaban igual. La completa sube antes y luego más despacio: en línea recta, a 60 m/s la máquina se quedaba lejos en los mapas 5 y 10. `avance` es lo que se lleva de mapa. */
export const acoso = (p: number, avance: number, larga = false) => 52 + (larga ? p ** 0.6 : p) * 11.4 + avance * 3;
/** Cuánto aguantan los enemigos: de 1 a 2,2 en la rápida y a 3,4 en la completa, donde se llega con el triple de mejoras. */
export const dureza = (p: number, larga = false) => 1 + p * (larga ? 2.4 : 1.2);
