// Corre en otro hilo: pinta el osciloscopio del panel. En Firefox, sus dos trazos costaban en el principal más que el resto de los instrumentos juntos.
import { osciloscopio } from './valvulas.ts';
import type { C2 } from './chapa.ts';
let c: C2 | undefined;
/** `k`: su lienzo, una sola vez. `w`, `h`: tamaño en píxeles. Lo demás: instante, gas, turbo y nieve de una pintada. */
export interface Orden { k?: OffscreenCanvas; w?: number; h?: number; t?: number; gas?: number; turbo?: boolean; nieve?: number }
self.onmessage = ({ data: { k, w, h, t, gas, turbo, nieve } }: MessageEvent<Orden>) => {
  if (k) c = k.getContext('2d') as unknown as C2; if (!c) return;
  if (w && h) { c.canvas.width = w; c.canvas.height = h; c.setTransform(w / 70, 0, 0, h / 54, w / 2, h / 2); }
  if (t !== undefined) osciloscopio(c, 0, 0, 70, 54, t, gas!, turbo!, nieve!);
};
