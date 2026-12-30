import { NUEVOS } from './nuevos/index.ts';
/** El viaje: los mundos en el orden en que se juegan, por su índice de código (el de `world`, los colores y los nombres). El número que ve quien juega es su puesto aquí. */
export const MUNDOS: readonly number[] = [0, 1, 2, 11, 3, 4, 13, 5, 12, 6, 7, 8, 9, 10];
/** Número de cada mapa en `TODOS` y en `?nivel=`. No cambia nunca: también lo llevan los retos y las partidas guardadas. */
const NUMERO: Record<number, readonly [number, number, number]> = { 7: [21, 28, 29], 8: [30, 31, 32], 9: [33, 34, 35], 10: [36, 37, 38], 11: [41, 42, 43], 12: [44, 45, 46], 13: [48, 49, 50] };

/** Un mapa del viaje: `n`, su número fijo; `mundo`, índice de código; `k`, de 0 a 2 en su mundo; `puesto`, de 0 a 41. */
export interface Parada { id: string; n: number; mundo: number; k: number; puesto: number }
export const VIAJE: readonly Parada[] = MUNDOS.flatMap((mundo, i) => [0, 1, 2].map((k) => ({ id: `w${mundo + 1}l${k + 1}`, n: NUMERO[mundo]?.[k] ?? mundo * 3 + k, mundo, k, puesto: i * 3 + k })));
const POR_N = new Map(VIAJE.map((p) => [p.n, p])), POR_ID = new Map(VIAJE.map((p) => [p.id, p]));
/** El mapa del viaje con ese número o ese id; nada si es una muestra. */
export const parada = (q: number | string): Parada | undefined => (typeof q === 'number' ? POR_N.get(q) : POR_ID.get(q));
export const siguiente = (n: number): Parada | undefined => { const p = POR_N.get(n); return p && VIAJE[p.puesto + 1]; };
/** El número de mundo que se enseña, de 1 a 14. */
export const numeroDe = (mundo: number): number => (MUNDOS.indexOf(mundo) + 1) || mundo + 1;
/** En obras: su sitio en `nuevos` está vacío y se corre la recta de prueba. Lleva la cinta en el menú, se juega igual y no cuenta ni para abrir los siguientes ni en La Huida. Al llegar el mapa se quita sola. En los siete primeros mundos, el hueco lo llena el mapa de antes, que está acabado. */
export const enObras = (id: string): boolean => NUEVOS[id] === null && !/^w[1-7]l/.test(id);
/** `?nivel=`: un número, como siempre, o el id. */
export const deDireccion = (q: string | null): number => (q === null ? 0 : parada(q)?.n ?? (+q || 0));

/** Completa lo que hay abierto: el primero lo está siempre, y uno en obras no corta el paso al que le sigue. */
export function abreCadena(ids: Iterable<string>, lista: readonly { id: string }[] = VIAJE, obras: (id: string) => boolean = enObras): string[] {
  const s = new Set(ids), r: string[] = []; let pasa = true;
  for (const p of lista) { const si: boolean = pasa || s.has(p.id); if (si) r.push(p.id); pasa = si && obras(p.id); }
  return r;
}
/** Lo que se abre al acabar `id`. En obras no cuenta. */
export function alAcabar(ids: readonly string[], id: string, lista: readonly { id: string }[] = VIAJE, obras: (id: string) => boolean = enObras): string[] {
  const i = lista.findIndex((p) => p.id === id), sig = lista[i + 1]; return abreCadena(i < 0 || !sig || obras(id) ? ids : [...ids, sig.id], lista, obras);
}
/** De un guardado de antes, que solo contaba niveles: los que tenía abiertos siguen abiertos, y cada mapa acabado abre además el que ahora le sigue. */
export function deAntes(abiertos: number, hechos: readonly string[], lista: readonly Parada[] = VIAJE, obras: (id: string) => boolean = enObras): string[] {
  return abreCadena(lista.flatMap((p) => { const l = p.n < abiertos ? [p.id] : [], sig = lista[p.puesto + 1]; if (sig && (hechos.includes(p.id) || (p.n < 20 && p.n + 1 < abiertos))) l.push(sig.id); return l; }), lista, obras);
}
