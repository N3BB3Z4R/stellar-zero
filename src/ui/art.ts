/** Arte propio en SVG: logotipo y pequeños iconos. */
import { L } from './i18n.ts';
import type { Chapa } from '../run/modos.ts';
const GLYPH: Record<string, [number, string]> = {
  E: [52, 'M52 5.5H5.5V94.5H52M5.5 50H42'],
  S: [56, 'M54 5.5H18L5.5 18V37.5L18 50H38L50.5 62.5V82L38 94.5H2'],
  T: [58, 'M0 5.5H58M29 5.5V100'],
  L: [48, 'M5.5 0V94.5H48'],
  A: [64, 'M5.5 100V27L27 5.5H37L58.5 27V100M5.5 64H58.5'],
  C: [58, 'M58 5.5H22L5.5 22V78L22 94.5H58'],
  R: [58, 'M5.5 100V5.5H39L52 18.5V41L39 54H5.5M32 54L51.5 100'],
  Z: [56, 'M2 5.5H50.5V20L5.5 80V94.5H56'],
  O: [66, 'M23 5.5H43L60.5 23V77L43 94.5H23L5.5 77V23Z'],
};
function word(text: string, x: number, y: number): { d: string; end: number } {
  let d = '';
  for (const ch of text) {
    const [w, p] = GLYPH[ch];
    d += `<path transform="translate(${x} ${y})" d="${p}"/>`;
    x += w + 17;
  }
  return { d, end: x - 17 };
}

export function wordmark(): string {
  const a = word('STELLAR', 96, 14), b = word('ZERO', 228, 138);
  const zx = b.end - 33, zy = 188;
  // la estela: trazos que se deshacen antes de llegar al borde
  let trail = '';
  const wakes: [number, number, number][] = [[160, 3.4, 1], [188, 2, 0.6], [214, 1.2, 0.35]];
  for (const [y, w, o] of wakes) {
    let x = 211;
    for (let i = 0, len = 62; i < 7 && x > 4; i++, len *= 0.66) {
      const x0 = Math.max(0, x - len);
      trail += `<path d="M${x0} ${y}H${x}" stroke-width="${w}" opacity="${(o * (1 - i / 8)).toFixed(2)}"/>`;
      x = x0 - 5 - i * 3;
    }
  }
  return `<svg class="ec-mark" viewBox="0 0 ${Math.max(a.end, b.end) + 54} 252" role="img" aria-label="${L.title}">
  <g transform="skewX(-14) translate(44 0)" fill="none">
    <g stroke="currentColor" stroke-width="11" stroke-linejoin="miter">${a.d}${b.d}</g>
    <g style="stroke:var(--sig)">${trail}<path d="M${zx} ${zy - 70}V${zy + 62}" stroke-width="4"/></g>
  </g></svg>`;
}

/** Medalla: rombo con una, dos o tres muescas (se distinguen sin color). 0 = hueca. */
export function medal(m: number, cls = ''): string {
  const names = [L.medals.none, L.medals.bronze, L.medals.silver, L.medals.gold];
  const bars = m === 1 ? 'M7 10h6' : m === 2 ? 'M7 8.5h6M7 11.5h6' : m === 3 ? 'M7 7h6M6 10h8M7 13h6' : '';
  return `<svg class="ec-medal m${m} ${cls}" viewBox="0 0 20 20" role="img" aria-label="${names[m]}"><path class="b" d="M10 1.5L18.5 10 10 18.5 1.5 10Z"/>${bars ? `<path class="n" d="${bars}"/>` : ''}</svg>`;
}
/** Las tres piezas que se le ponen a la chapa, sobre el lienzo de 64 x 44 en el que la medalla está en (32, 25). */
const FUEGO = '<path class="fa" d="M17 27C11 20 17 16 14 8 20 11 22 14 23 17 23 9 29 7 30-1 37 4 36 10 38 14 40 12 43 9 42 4 50 11 53 20 47 27Z"/><path class="fb" d="M22 26C19 21 22 19 21 15 25 17 26 19 27 21 27 15 31 13 32 8 36 12 35 16 37 19 39 18 40 16 40 13 45 18 45 23 42 26Z"/>';
const UN_ALA = '<path class="al" d="M24 27C17 26 7 20 1 9 0 17 3 22 8 25L4 24.5C5 29 9 32 14 32.5L11 33.500C14 37 20 38 27 35Z"/><path class="ap" d="M8 25 20 28M14 32.500 22 31.500"/>', ALAS = `${UN_ALA}<g transform="translate(64 0) scale(-1 1)">${UN_ALA}</g>`;
const CALAVERA = '<path class="ca" d="M32 14.200C27.800 14.200 25.600 17 25.600 20.200 25.600 22.400 26.600 23.600 28 24.400V27.600H36V24.400C37.400 23.600 38.400 22.400 38.400 20.200 38.400 17 36.200 14.200 32 14.200Z"/><path class="co" d="M27.300 20.600a1.900 1.900 0 1 0 3.800 0 1.900 1.900 0 1 0-3.800 0ZM32.900 20.600a1.900 1.900 0 1 0 3.800 0 1.900 1.900 0 1 0-3.800 0ZM32 22.600 33 24.600H31ZM29.900 25.800h.8v1.800h-.8ZM31.600 25.800h.8v1.800h-.8ZM33.300 25.800h.8v1.800h-.8Z"/>';
const SUELTA = { rush: ['10 -3 44 32', FUEGO], tres: ['24 13 16 16', CALAVERA], alas: ['0 7 50 32', `${UN_ALA}<g transform="translate(50 0) scale(-1 1)">${UN_ALA}</g>`] } as const;
/** Una de esas piezas suelta, para cuentas y botones. */
export const pieza = (k: keyof typeof SUELTA, cls = '') => `<svg class="ec-pieza ${k} ${cls}" viewBox="${SUELTA[k][0]}" role="img" aria-label="${L.modos.parte[k]}">${SUELTA[k][1]}</svg>`;
/** La chapa de un mapa (run/modos.ts): el metal de la medalla y, encima, lo que se haya ganado. `antes` marca lo que es de ahora mismo, para que entre con un golpe. */
export function chapa(c: Chapa, cls = '', antes?: Chapa): string {
  const names = [L.medals.none, L.medals.bronze, L.medals.silver, L.medals.gold], de = (k: 'rush' | 'tres' | 'alas', d: string) => (c[k] ? `<g class="p-${k}${antes && !antes[k] ? ' ya' : ''}">${d}</g>` : '');
  const m = c.medal, bars = c.tres ? [0, 1, 2].slice(0, m).map((q) => `M${31 - (m - 1) * 1.7 + q * 3.4} 32h2`).join('') : m === 1 ? 'M27.500 25h9' : m === 2 ? 'M27.500 22.800h9M27.500 27.200h9' : m === 3 ? 'M28 20.800h8M26 25h12M28 29.200h8' : '';
  const dice = [names[m]!, ...(['rush', 'tres', 'alas'] as const).filter((k) => c[k]).map((k) => L.modos.parte[k])].join(', ');
  return `<svg class="ec-chapa m${m} ${cls}" viewBox="0 -2 64 44" role="img" aria-label="${dice}">${de('alas', ALAS)}${de('rush', FUEGO)}<g class="p-m${antes && m > antes.medal ? ' ya' : ''}"><path class="b" d="M32 10 47 25 32 40 17 25Z"/>${bars ? `<path class="n" d="${bars}"/>` : ''}</g>${de('tres', CALAVERA)}</svg>`;
}
export const LOCK = '<svg class="ec-lock" viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 9V6.5a3.5 3.5 0 017 0V9M4.5 9h11v8h-11z"/></svg>';

/** Dibujos de los paneles que llevan los drones en la pista, con los mismos trazos que `atlas()` en street.ts: suelo más alto, atajo y atajo que pide velocidad. */
const RAMPA = '<path d="M-112 76-30 14V76ZM-112 84H-38V98H-112ZM44 84H114V98H44ZM44-98 112-40 34 0Z"/><path fill="none" stroke="currentColor" stroke-width="24" d="M-60-2Q-6-66 58-52"/>';
export const PANEL = { sube: '<path d="M0-100 84-8H36V52H-36V-8H-84ZM-104 74H104V98H-104Z"/>', atajo: RAMPA, veloz: `${RAMPA}<path d="M-114-92h44v12h-44ZM-114-64h33v12h-33ZM-114-36h22v12h-22Z"/>` };
/** El atajo en pequeño, para las cuentas de los menús. */
export const ATAJO = `<svg class="ec-ata" viewBox="-118 -106 236 212" aria-hidden="true">${PANEL.atajo}</svg>`;

const diente = (x: number, y: number, h: number) => `M${x} ${y}l-3.5 ${h}-5.5 ${-h}Z`;
/** La Cosechadora de perfil: la boca en el origen, el cuerpo hacia la izquierda (170) y el suelo en y = 34. */
export const COSECHADORA = `<path class="k" d="M-152-88V-120H-141V-88ZM-130-90V-130H-118V-90ZM-106-92V-116H-96V-92Z"/><path class="f" d="M-152-120Q-155-134-145-143-147-131-141-120ZM-130-130Q-133-146-121-155-124-141-118-130ZM-106-116Q-108-127-100-134-102-124-96-116Z"/>
  <path class="n" d="M-172-90H-160V-103H-138V-97H-114V-107H-80V-90Z"/><path class="b1" d="M-74-36-6-48-8-2H-74Z"/><path class="b2" d="M-74-32-22-40-24-6H-74Z"/><path class="b3" d="M-74-28-42-32-44-12H-74Z"/>
  <g transform="translate(-37 -20)"><g class="tam"><path class="k" d="M0-15 4-9 10.6-10.6 9-4 15 0 9 4 10.6 10.6 4 9 0 15-4 9-10.6 10.6-9 4-15 0-9-4-10.6-10.6-4-9Z"/></g><circle class="n" r="4"/></g>
  <path class="n" d="M-172-90H-70L-44-85-8-75 17-58 10-47-34-42-68-35H-172Z"/><path class="r" d="M-64-84-44-80-12-70 9-58-28-54-64-58Z"/><path class="n s" d="M-172-62H-76M-150-90V-35M-118-90V-35M-88-90V-35"/><path class="o" d="M-38-72-9-63-13-58-40-65Z"/>
  <path class="t" d="${[0, 1, 2, 3, 4].map(i => diente(9 - i * 11, -47 + i * 1.5, 13 + (i % 2) * 5)).join('')}"/>
  <path class="n" d="M-172-3H-66L-36 1 6-8 19-2 9 10-20 15H-172Z"/><path class="t" d="${[0, 1, 2, 3].map(i => diente(12 - i * 11, -6 + i * 2.4, -(11 + (i % 2) * 4))).join('')}"/>
  <path class="t" d="M-18-56C8-60 30-48 36-24 24-40 6-45-16-45Z"/>
  <path class="k" d="M-172 14H-24A10 10 0 0 1-24 34H-172Z"/>${[0, 1, 2, 3, 4, 5].map(i => `<circle class="n" cx="${-27 - i * 25}" cy="24" r="6.5"/>`).join('')}`;
/** La nave de perfil, hacia la derecha, con la tobera en x = -20. */
export const NAVE_LADO = '<path class="f" d="M-20-3-44-1-20 3Z"/><path class="n" d="M-14-5-22-14-8-7Z"/><path class="n" d="M-20 2-14-5-4-7 3-10 10-6 25 1 10 5H-15Z"/><path class="k" d="M0-7 4-9 9-6 3-5Z"/>';
