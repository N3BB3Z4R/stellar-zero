/** Dibujos de las mejoras: trazo claro y un color por tipo (--c). Los mismos valen para la carta grande y para el icono del marcador. */
import type { ModId } from './mods.ts';

const NAVE = 'M0-17 4-3 6 3 18 11 17 14 6 12 4 16H-4L-6 12-17 14-18 11-6 3-4-3Z';
const nave = (x: number, y: number, k = 1, giro = 0) => `<path class="n" transform="translate(${x} ${y}) rotate(${giro}) scale(${k})" d="${NAVE}"/>`;
const cohete = (x: number, y: number, g: number) => `<g transform="translate(${x} ${y}) rotate(${g})"><path class="n" d="M0-9 3-4V5H-3V-4Z"/><path class="f" d="M-2.4 5H2.4L0 14Z"/></g>`;
const enemigo = (x: number, y: number, k = 1) => `<path class="e" transform="translate(${x} ${y}) scale(${k})" d="M-9-3-4-7H4L9-3 7 5H-7Z"/>`;
const hex = (x: number, y: number, r: number) => `M${Array.from({ length: 6 }, (_, i) => `${(x + Math.cos((i * Math.PI) / 3 + 0.52) * r).toFixed(1)} ${(y + Math.sin((i * Math.PI) / 3 + 0.52) * r).toFixed(1)}`).join('L')}Z`;

const D: Record<ModId, string> = {
  enjambre: `<path class="t" d="M58 78C30 70 14 52 22 24M60 78C46 62 40 46 47 18M60 78C74 62 80 46 73 14M62 78C90 70 106 52 98 26"/>${cohete(22, 20, -14)}${cohete(47, 14, 8)}${cohete(73, 11, -6)}${cohete(98, 22, 14)}${nave(60, 74, 0.75)}`,
  lanza: `<path class="g" d="M57 62 52 6H68L63 62Z"/><path class="c" d="M59 62 58 8H62L61 62Z"/>${enemigo(60, 14, 1.25)}<path class="f" d="M60 2 63 9 71 5 67 13 76 16 67 19 71 27 63 23 60 31 57 23 49 27 53 19 44 16 53 13 49 5 57 9Z" opacity=".85"/>${nave(60, 74, 0.85)}`,
  arco: `<path class="r" d="M60 70 52 56 62 50 34 30M34 30 48 24 56 32 74 16M74 16 82 28 90 24 102 40"/><path class="t" d="M60 70 68 58 60 48 38 34"/>${enemigo(32, 26)}${enemigo(75, 13)}${enemigo(103, 43)}${nave(60, 76, 0.7)}`,
  minas: `<path class="t" d="M20 62A40 14 0 0 0 100 62M32 60A28 9 0 0 0 88 60"/><g transform="translate(60 40)">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path class="n" transform="rotate(${a})" d="M-3-17 0-28 3-17Z"/>`).join('')}<circle class="n" r="18"/><circle class="k" r="9"/><circle class="c" r="5"/></g>`,
  drones: `<path class="t" d="M14 34 52 10M106 34 68 10" stroke-dasharray="3 5"/>${[[24, 40, 0.9], [96, 40, 0.9], [60, 22, 1.15]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse class="a" cx="-15" cy="-6" rx="9" ry="2.6"/><ellipse class="a" cx="15" cy="-6" rx="9" ry="2.6"/><path class="n" d="M-15-5H-6L-8 4-3 10H3L8 4 6-5H15"/><circle class="k" r="6"/><circle class="c" cy=".5" r="3"/></g>`).join('')}${nave(60, 74, 0.8)}`,
  onda: `<ellipse class="a" cx="60" cy="58" rx="54" ry="19"/><ellipse class="g2" cx="60" cy="58" rx="38" ry="13"/><ellipse class="a" cx="60" cy="58" rx="22" ry="7.5"/><path class="t" d="M60 50V38M46 48 40 38M74 48 80 38"/>${enemigo(14, 34)}${enemigo(106, 34)}${nave(60, 24, 0.95)}`,
  burbuja: `<circle class="g3" cx="60" cy="45" r="38"/><path class="h" d="${[[60, 14], [40, 25], [80, 25], [26, 45], [94, 45], [40, 66], [80, 66], [60, 76]].map(([x, y]) => hex(x!, y!, 9.5)).join('')}"/><circle class="a" cx="60" cy="45" r="38"/><path class="n s" d="M34 26A33 33 0 0 1 52 13"/>${nave(60, 46, 1.05)}`,
  cable: `<path class="r" d="M60 0V20"/><path class="n" d="M52 20H68V27H52Z"/><path class="n" d="M60 27V33M47 38C47 56 73 56 73 40L67 44M47 38 53 33" fill="none"/><path class="t" d="M20 66 32 74M100 66 88 74M14 82H34M86 82H106"/>${nave(60, 68, 0.95)}`,
  warp: `<ellipse class="a" cx="60" cy="42" rx="52" ry="38"/><ellipse class="g2" cx="60" cy="40" rx="35" ry="25"/><ellipse class="a" cx="60" cy="38" rx="19" ry="13"/><path class="t" d="M60 38 8 6M60 38 112 6M60 38 6 70M60 38 114 70M60 38V2M60 38 2 38M60 38H118"/><ellipse class="c" cx="60" cy="38" rx="7" ry="5"/>${nave(60, 66, 0.95)}`,
  salto: `<path class="t" d="M10 82C22 40 40 40 52 58"/><path class="r" d="M52 58C62 12 86 8 104 44"/><path class="a" d="M44 68 52 60 60 68M44 76 52 68 60 76"/>${nave(86, 24, 0.85, 62)}<path class="n s" d="M4 86H34M92 86H116"/>`,
  turbina: `<circle class="n" cx="60" cy="38" r="32"/><circle class="k" cx="60" cy="38" r="26"/>${Array.from({ length: 9 }, (_, i) => `<path class="n" transform="translate(60 38) rotate(${i * 40})" d="M0-6 7-25-4-24Z"/>`).join('')}<circle class="c" cx="60" cy="38" r="7"/><path class="f" d="M34 62 24 88 42 72 46 90 56 74 60 92 64 74 74 90 78 72 96 88 86 62A34 34 0 0 1 34 62Z"/>`,
  iman: `<path class="n" d="M28 22V50A32 32 0 0 0 92 50V22H74V50A14 14 0 0 1 46 50V22Z"/><path class="f" d="M28 22H46V34H28ZM74 22H92V34H74Z"/><path class="t" d="M37 16C40 2 52 0 56 6M83 16C80 2 68 0 64 6M20 40C6 36 8 14 24 10M100 40C114 36 112 14 96 10"/><path class="c" d="M60 4 68 14 60 28 52 14Z"/>`,
};
export const dibujo = (id: ModId, cls = 'hu-d') => `<svg class="${cls}" viewBox="0 0 120 92" aria-hidden="true">${D[id]}</svg>`;
/** Silueta de la nave: una por vida. */
export const VIDA = `<svg class="hu-v" viewBox="-20 -19 40 38" aria-hidden="true"><path d="${NAVE}"/></svg>`;
/** La fauce de la Cosechadora, para el medidor de distancia. */
export const FAUCE = '<svg class="hu-f" viewBox="0 0 40 30" aria-hidden="true"><path d="M2 2H38L36 14 32 8 29 15 25 8 20 16 15 8 11 15 8 8 4 14ZM5 28 8 20 12 26 16 19 20 26 24 19 28 26 32 20 35 28Z"/></svg>';
