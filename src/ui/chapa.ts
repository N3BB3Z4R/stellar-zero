// Carcasa del panel de mando: medidas comunes y encaje de las capas hechas en Blender (`tools/blender/panel.py`) en cualquier ancho de pantalla. Una vez por tamaño, nunca en carrera.
export type C2 = CanvasRenderingContext2D;
/** De abajo arriba: chapa, luz por cada lado, resplandor de los aparatos y cristales (estos van por encima de las cifras). */
export const CAPAS = ['base', 'izq', 'der', 'brillo', 'cristal'] as const; export type Capa = (typeof CAPAS)[number];
export const TAU = Math.PI * 2;
/** Lo que las capas grandes sobresalen por arriba de la cabina, en unidades: cables y sombra. */
export const CEJA = 20;
/** Ventanas de los instrumentos: x, y, ancho y alto, en unidades de 1/200 del alto y con el cero en el centro. */
export const VENT = { escudo: [-552, 92, 176, 40], grav: [-552, 148, 176, 34], carga: [-352, 78, 190, 104], rebote: [162, 78, 190, 104], tiempo: [376, 92, 176, 40], rival: [376, 148, 176, 34], ruta: [-236, 187, 472, 11] } as const;
/** Media anchura y alto que cubren las imágenes, y dónde empiezan las esquinas, que son lo que se adapta a la pantalla. */
const FE = 2560 / 3, FH = 240, FIJO = 566, TIRA = 50;
/** Cuánto se encogen las esquinas con la cabina de media anchura `e`: 1, nada. */
export const esquina = (e: number) => Math.max(0, Math.min(1, (e - FIJO) / (FE - FIJO)));
/** Hueco del monitor: x, y, ancho y alto. Si la pantalla es tan estrecha que no cabe, nada. */
export const monitor = (e: number) => { const k = esquina(e); return k > 0.22 ? ([FIJO + 18 * k, 24, 232 * k, 156] as const) : null; };
export const lienzo = (w: number, h: number): [HTMLCanvasElement, C2] => { const k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h)); return [k, k.getContext('2d')!]; };

/** Lleva una capa al ancho de la cabina (`hu`, su alto en unidades; `s`, píxeles por unidad). El centro va tal cual. Las esquinas se encogen si falta sitio; si sobra, la izquierda se prolonga con sus franjas en espejo y la derecha con las aletas del radiador: el monitor nunca se estira. */
export function encaja(im: HTMLImageElement, e: number, hu: number, s: number): HTMLCanvasElement {
  const [k, c] = lienzo(2 * e * s, (hu + CEJA) * s), q = im.width / (2 * FE), X = (x: number) => Math.round((e + x) * s), pon = (x0: number, x1: number, d0: number, d1: number) => c.drawImage(im, (x0 + FE) * q, 0, (x1 - x0) * q, im.height, X(d0), 0, X(d1) - X(d0), FH * s); c.imageSmoothingQuality = 'high';
  if (e < FE) { pon(-FIJO, FIJO, -FIJO, FIJO); if (e > FIJO) { pon(-FE, -FIJO, -e, -FIJO); pon(FIJO, FE, FIJO, e); } return k; }
  pon(-FE, FE, -FE, FE); pon(FE - 5, FE - 1, FE - 1, e + 2); for (let i = 0, d = -FE; d > -e; i++, d -= TIRA) { if (i % 2 === 0) c.setTransform(-1, 0, 0, 1, X(d) + X(d - TIRA), 0); pon(-FE, TIRA - FE, d - TIRA, d); c.setTransform(1, 0, 0, 1, 0, 0); } return k;
}
/** Si la carcasa no se puede descargar: una plancha oscura con la misma silueta, para que los instrumentos se lean igual. */
export function lisa(e: number, hu: number, s: number): HTMLCanvasElement {
  const [k, c] = lienzo(2 * e * s, (hu + CEJA) * s), m = monitor(e); c.setTransform(s, 0, 0, s, e * s, CEJA * s); c.fillStyle = '#1b1f21'; c.beginPath(); for (const [i, p] of [[-e, 230], [-e, 28], [-FIJO, 52], [FIJO, 52], [FIJO + 6, 10], [e, 10], [e, 230]].entries()) if (i) c.lineTo(p[0]!, p[1]!); else c.moveTo(p[0]!, p[1]!); c.closePath(); c.moveTo(88, 126); c.arc(0, 126, 88, 0, TAU); c.fill();
  c.fillStyle = '#030506'; c.beginPath(); for (const v of Object.values(VENT)) c.roundRect(v[0], v[1], v[2], v[3], 4); c.moveTo(76, 126); c.arc(0, 126, 76, 0, TAU); c.fill(); if (m) c.clearRect(...m); return k;
}
