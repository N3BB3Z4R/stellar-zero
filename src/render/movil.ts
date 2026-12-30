// La calidad «Móvil»: una sola pasada de escena, materiales de dos lecturas, luz propia sin cálculo en gráfica y resolución que baja sola.
// Se decide una vez, antes de crear ningún material: cambiar entre ella y las demás recarga la página. También es la que corre sin WebGPU (Firefox en Android), sobre WebGL2.
import { esMovil } from '../ui/local.ts';
const hay = typeof document !== 'undefined', P = new URLSearchParams(hay ? location.search : '');
const elegida = (): number => { if (P.has('q')) return +P.get('q')!; try { const q = JSON.parse(localStorage.getItem('stellar-zero:store') ?? '').settings.quality; return typeof q === 'number' ? q : -1; } catch { return -1; } };
/** Índice de «Móvil» en `QUALITY`. */
export const Q_MOVIL = 4;
/** No hay WebGPU: se dibuja con WebGL2. Con `?gl` se fuerza para probar. */
export const GL: boolean = hay && (P.has('gl') || !navigator.gpu || !(await navigator.gpu.requestAdapter().catch(() => null)));
/** ¿Le toca la calidad Móvil con ese ajuste? (-1, automática) */
export const tocaMovil = (q: number): boolean => GL || q === Q_MOVIL || (q < 0 && esMovil());
export const MOVIL: boolean = hay && tocaMovil(elegida());
