/** Con qué se juega: teclado, mando o dedos. Aquí se leen los botones del mando y se sabe cómo se llama cada uno. */
import type { Input } from '../sim/types.ts';
import { L } from './i18n.ts';

export type Accion = 'left' | 'right' | 'up' | 'down' | 'jump' | 'turbo' | 'warp' | 'restart' | 'pause';
export type Botones = Record<Accion, number[]>;
export type Medio = 'teclado' | 'mando' | 'tactil';
type Mando = { id: string; axes: readonly number[]; buttons: readonly { pressed: boolean }[] };

/** Los botones de serie, por su número en la disposición estándar de los navegadores. La palanca izquierda gira y acelera siempre. */
export const botonesDeSerie = (): Botones => ({ left: [14], right: [15], up: [12], down: [13], jump: [0, 1], turbo: [7, 5], warp: [2, 4, 6], restart: [8, 3], pause: [9] });

/** Lo último que se ha usado: de eso dependen los nombres de los avisos y que se vean los controles táctiles. */
export const medio = {
  de: (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches ? 'tactil' : 'teclado') as Medio,
  oyen: new Set<() => void>(),
  usa(m: Medio) { if (this.de === m) return; this.de = m; for (const f of this.oyen) f(); },
};

const mandos = (): (Mando | null)[] => [...(navigator.getGamepads?.() ?? [])];
export const hayMando = (): boolean => mandos().some(Boolean);
/** Los botones apretados ahora mismo en cualquier mando. */
export const apretados = (lista: (Mando | null)[] = mandos()): number[] => [...new Set(lista.flatMap((g) => (g ? g.buttons.flatMap((b, n) => (b.pressed ? [n] : [])) : [])))];

/** Suma a las órdenes lo que diga el mando. Devuelve lo que va por pulsación (pausa y reinicio) y si se ha tocado algo. */
export function leeMando(P: Botones, i: Input, lista: (Mando | null)[] = mandos()): { pausa: boolean; reinicia: boolean; toca: boolean } {
  const r = { pausa: false, reinicia: false, toca: false };
  for (const g of lista) {
    if (!g) continue;
    const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, B = (k: Accion) => P[k].some((n) => g.buttons[n]?.pressed);
    if (Math.abs(x) > 0.3) i.dir = Math.sign(x) * Math.min(1, (Math.abs(x) - 0.3) / 0.45);
    if (B('left')) i.dir = -1; if (B('right')) i.dir = 1;
    if (Math.abs(y) > 0.5) i.thr = -Math.sign(y);
    if (B('up')) i.thr = 1; if (B('down')) i.thr = -1;
    if (B('jump')) i.jump = true; if (B('turbo')) i.turbo = true; if (B('warp')) i.warp = true;
    r.pausa ||= B('pause'); r.reinicia ||= B('restart');
    r.toca ||= Math.abs(x) > 0.3 || Math.abs(y) > 0.5 || g.buttons.some((b) => b.pressed);
  }
  return r;
}

type Marca = 'xbox' | 'play' | 'nintendo';
export const marcaDe = (id: string): Marca => (/054c|dualshock|dualsense|playstation|^wireless controller/i.test(id) ? 'play' : /057e|nintendo|joy-?con|switch|pro controller/i.test(id) ? 'nintendo' : 'xbox');
const NOMBRES: Record<Marca, string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'],
  play: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS'],
};
/** El mando que está puesto, o el último que se vio. */
let visto = '';
const marca = (): Marca => { const g = mandos().find(Boolean); if (g) visto = g.id; return marcaDe(visto); };
/** Cómo se llama un botón en el mando que se tiene en la mano. */
export function botonDe(n: number, m: Marca = marca()): string { return NOMBRES[m][n] ?? (n > 11 && n < 16 ? `${L.mando.cruceta} ${'↑↓←→'[n - 12]}` : `${L.mando.boton} ${n + 1}`); }
/** Cómo se llama el mando, para decir que está listo. */
export function nombreMando(): string { const m = marca(); return m === 'play' ? 'PlayStation' : m === 'nintendo' ? 'Nintendo' : /xbox|xinput|045e/i.test(visto) ? 'Xbox' : ''; }

/** Recorrido de la palanca, en píxeles: lo que no cuenta, giro a tope, lo que hace falta para acelerar y a partir de dónde la base sigue al dedo. */
const QUIETO = 7, TOPE = 42, GAS = 28;
export const LARGO = 58;
/** De lo que se ha movido el dedo a lo que hace la nave. Acelerar pide un gesto claro hacia arriba: girar mucho no debe tocar la velocidad. */
export function palanca(dx: number, dy: number): { dir: number; thr: number } {
  const x = Math.abs(dx), y = Math.abs(dy);
  return { dir: x < QUIETO ? 0 : Math.sign(dx) * Math.min(1, (x - QUIETO) / (TOPE - QUIETO)), thr: y >= GAS && y >= x * 0.7 ? -Math.sign(dy) : 0 };
}
