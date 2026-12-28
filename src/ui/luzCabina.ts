// Luz que recibe el panel de mando: el sol, según hacia dónde mira la cámara, y los fogonazos, según de qué lado vengan.
import { porLados } from '../render/materials.ts';
const o = [0, 0, 0, 0], tope = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** [sol por la izquierda, sol por la derecha, fuego por la izquierda, fuego por la derecha], de 0 a 1. `dia`: fuerza del sol del momento; `techo`: cuánto tapa el túnel. El panel mira hacia atrás: con el sol a la espalda le da de lleno, y a contraluz, de refilón. */
export function luzCabina(cam: { matrixWorld: { elements: ArrayLike<number> } }, sol: readonly [number, number, number], dia: number, techo: number): readonly number[] {
  const e = cam.matrixWorld.elements, n = 1 / Math.hypot(sol[0], sol[1], sol[2]), x = (sol[0] * e[0]! + sol[1] * e[1]! + sol[2] * e[2]!) * n, atras = (sol[0] * e[8]! + sol[1] * e[9]! + sol[2] * e[10]!) * n, k = tope(0.42 + dia / 19, 0, 1) * (1 - 0.9 * techo) * (0.8 + 0.2 * atras);
  o[0] = k * tope(0.22 - x * 1.1, 0.07, 1); o[1] = k * tope(0.22 + x * 1.1, 0.07, 1); o[2] = o[3] = 0; porLados(e, o); return o;
}
