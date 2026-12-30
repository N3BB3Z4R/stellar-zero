/** Las dos rutas de La Huida, sacadas del viaje: por números de mapa y sin los que están en obras. */
import { enObras, MUNDOS, type Parada, VIAJE } from '../levels/viaje.ts';

/** Mapas de la ruta rápida, cada uno de un mundo. */
export const CORTA = 7;
/** Mundos en los que puede acabar la rápida: Convoy y Garganta. */
const FINALES = [9, 10];
export const listos = (obras: (id: string) => boolean = enObras): Parada[] => VIAJE.filter((p) => !obras(p.id));
/** Rápida: siete mundos distintos en el orden del viaje, y uno de sus mapas de cada uno. Sale del primero y acaba en uno de los finales; mientras no haya ninguno acabado, en el último que lo esté. */
export function rutaCorta(r: () => number, hay: readonly Parada[] = listos()): number[] {
  const mundos = MUNDOS.filter((m) => hay.some((p) => p.mundo === m)), F = mundos.filter((m) => FINALES.includes(m)), saca = <X>(l: X[]) => l.splice(Math.min(l.length - 1, Math.floor(r() * l.length)), 1)[0]!;
  const fin = F.length ? saca(F) : mundos[mundos.length - 1]!, medio = mundos.slice(1, mundos.indexOf(fin)), van = new Set([mundos[0]!, fin]); while (medio.length && van.size < CORTA) van.add(saca(medio));
  return mundos.filter((m) => van.has(m)).map((m) => saca(hay.filter((p) => p.mundo === m)).n);
}
/** El viaje entero: todos los acabados, en orden. */
export const rutaLarga = (hay: readonly Parada[] = listos()): number[] => hay.map((p) => p.n);
export const ruta = (r: () => number, larga = false): number[] => (larga ? rutaLarga() : rutaCorta(r));
/** La de las partidas guardadas cuando eran siete mundos, que no llevan la ruta escrita: se siguen por los mismos mapas. */
export const rutaDeAntes = (r: () => number, larga: boolean): number[] => (larga ? Array.from({ length: 21 }, (_, i) => i) : Array.from({ length: 7 }, (_, w) => w * 3 + Math.floor(r() * 3)));
/** ¿Es la completa de los 21? Tiene su marca aparte. */
export const es21 = (l: readonly number[]) => l.length === 21 && l.every((n, i) => n === i);
/** Cuánto se tarda, en minutos y redondeado: 35 los 21 mapas de antes. */
export const minutos = (mapas: number) => Math.max(5, Math.round((mapas * 35) / 21 / 5) * 5);
