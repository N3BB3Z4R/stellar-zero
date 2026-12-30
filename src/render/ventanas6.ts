// Las ventanas de la ciudad (mundo 6), mapa a mapa: cuántas van apagadas y cuánto alumbran. Es una variable global, así que se deja como estaba en cuanto el decorado se descuelga, se salga por donde se salga.
import type { Taller } from './caida.ts';
import { uVentanas } from './materials.ts';
/** Devuelve con qué cambiarlas en carrera: a partir de qué sorteo van apagadas (0,62, un tercio; 0,25, dos tercios) y su brillo. */
export function ventanas(v: Taller, umbral = 0.62, brillo = 1) {
  let ido = false; const pon = (u = umbral, b = brillo) => { if (!ido) uVentanas.value.set(u, b); };
  (v.env as any).root.addEventListener('removed', () => { ido = true; uVentanas.value.set(0.62, 1); }); pon(); return pon;
}
