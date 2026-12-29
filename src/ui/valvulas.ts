// Aparatos encendidos del panel: Nixie, válvulas de vacío, ampollas de plasma, ojo mágico, pantallas fluorescente y LCD, matriz de puntos y osciloscopio.
// Cada cifra y cada brillo se pinta una vez en una lámina pequeña; en carrera solo se copian trozos.
import { type C2, TAU } from './chapa.ts';

/** Fila de `n` celdas iguales, con sus medidas en unidades. Mapa de bits suelto y nunca un lienzo: Firefox lleva los lienzos a la gráfica, y copiar desde uno obliga a esperarla (1,4 ms por fotograma, con picos de 5). */
export interface Lamina { k: ImageBitmap; w: number; h: number; n: number }
export const lamina = (u: number, w: number, h: number, n: number, dib: (c: C2, i: number) => void): Lamina => { const W = Math.max(1, Math.ceil(w * u)), k = new OffscreenCanvas(W * n, Math.max(1, Math.ceil(h * u))), c = k.getContext('2d', { willReadFrequently: true }) as unknown as C2; for (let i = 0; i < n; i++) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(i * W, 0, W, k.height); c.clip(); c.setTransform(u, 0, 0, u, (i + 0.5) * W, k.height / 2); dib(c, i); c.restore(); } return { k: k.transferToImageBitmap(), w: W / u, h: k.height / u, n }; };
/** Copia la celda `i` centrada en `x`, `y`, a píxel entero: sale más nítida y cuesta la mitad. `q`: solo la parte izquierda, de 0 a 1. */
export const copia = (c: C2, l: Lamina, i: number, x: number, y: number, a = 1, q = 1) => { const W = l.k.width / l.n, H = l.k.height, u = W / l.w; c.globalAlpha = a; c.drawImage(l.k, i * W, 0, W * q, H, Math.round(x * u - W / 2) / u, Math.round(y * u - H / 2) / u, l.w * q, l.h); c.globalAlpha = 1; };

// ───────────── cifras
/** Trazo de alambre de una cifra Nixie, centrada, de media anchura `a` y media altura `b`. */
const alambre = (c: C2, d: number, a: number, b: number) => {
  c.beginPath(); if (d === 0) c.ellipse(0, 0, a, b, 0, 0, TAU); else if (d === 1) { c.moveTo(-a * 0.45, -b * 0.7); c.lineTo(a * 0.05, -b); c.lineTo(a * 0.05, b); } else if (d === 2) { c.moveTo(-a, -b * 0.5); c.bezierCurveTo(-a, -b * 1.17, a, -b * 1.17, a, -b * 0.45); c.bezierCurveTo(a, 0, -a * 0.6, b * 0.4, -a, b); c.lineTo(a, b); }
  else if (d === 3) { c.moveTo(-a * 0.9, -b); c.lineTo(a * 0.9, -b); c.lineTo(-a * 0.05, -b * 0.15); c.bezierCurveTo(a * 1.3, -b * 0.2, a * 1.3, b * 1.03, -a * 0.1, b); c.bezierCurveTo(-a * 0.6, b, -a * 0.9, b * 0.8, -a, b * 0.55); } else if (d === 4) { c.moveTo(a * 0.45, b); c.lineTo(a * 0.45, -b); c.lineTo(-a, b * 0.4); c.lineTo(a, b * 0.4); }
  else if (d === 5) { c.moveTo(a * 0.85, -b); c.lineTo(-a * 0.75, -b); c.lineTo(-a * 0.9, -b * 0.08); c.bezierCurveTo(-a * 0.3, -b * 0.42, a, -b * 0.35, a, b * 0.3); c.bezierCurveTo(a, b * 1.22, -a * 0.7, b * 1.17, -a, b * 0.6); } else if (d === 7) { c.moveTo(-a, -b); c.lineTo(a, -b); c.bezierCurveTo(a * 0.2, -b * 0.1, -a * 0.2, b * 0.4, -a * 0.3, b); } else if (d === 8) { c.ellipse(0, -b * 0.5, a * 0.8, b * 0.5, 0, 0, TAU); c.moveTo(a, b * 0.5); c.ellipse(0, b * 0.5, a, b * 0.5, 0, 0, TAU); }
  else { const s = d === 6 ? 1 : -1; c.moveTo(a * 0.7 * s, -b * s); c.bezierCurveTo(-a * 0.3 * s, -b * 0.7 * s, -a * s, -b * 0.1 * s, -a * s, b * 0.4 * s); c.bezierCurveTo(-a * s, b * 1.2 * s, a * s, b * 1.2 * s, a * s, b * 0.4 * s); c.bezierCurveTo(a * s, -b * 0.25 * s, -a * 0.7 * s, -b * 0.3 * s, -a * 0.95 * s, b * 0.3 * s); }
};
/** Lámina Nixie: cifras del 0 al 9 en naranja; la celda 10, las apagadas que se adivinan detrás. */
export const nixies = (u: number, w: number, h: number) => lamina(u, w + 14, h + 16, 11, (c, i) => {
  const k = h / 26; c.lineCap = c.lineJoin = 'round'; if (i > 9) { c.lineWidth = 0.5; c.strokeStyle = 'rgba(214,196,170,.2)'; for (const d of [8, 3, 0, 4]) { alambre(c, d, w / 2, h / 2); c.stroke(); } return; }
  for (const [g, col] of [[9.5, 'rgba(255,74,8,.1)'], [6.4, 'rgba(255,88,14,.17)'], [4.2, 'rgba(255,112,28,.5)'], [2.7, '#ff9d43'], [1.5, '#ffd79a']] as const) { c.lineWidth = g * k; c.strokeStyle = col; alambre(c, i, w / 2, h / 2); c.stroke(); }
});
//            a b c d e f g
const SEG = [0b1111110, 0b0110000, 0b1101101, 0b1111001, 0b0110011, 0b1011011, 0b1011111, 0b1110000, 0b1111111, 0b1111011], SIG = '0123456789-.: ';
const segmentos = (c: C2, ch: string, h: number, on: string, off: string) => {
  const w = h * 0.5, t = h * 0.12, x = -w / 2, y = -h / 2; if (ch === '.' || ch === ':') { c.fillStyle = on; for (const q of ch === ':' ? [0.3, 0.7] : [0.95]) c.fillRect(-t / 2 - (q - 0.5) * h * 0.09, y + q * h - t / 2, t, t); return; }
  const m = ch === '-' ? 1 : ch === ' ' ? 0 : SEG[+ch]!, H = h / 2, S = [[0, 0, w, 0], [w, 0, w, H], [w, H, w, h], [0, h, w, h], [0, H, 0, h], [0, 0, 0, H], [0, H, w, H]] as const; c.lineCap = 'butt'; c.lineWidth = t; c.save(); c.transform(1, 0, -0.09, 1, 0, 0);
  for (const luz of [false, true]) S.forEach(([a, b, d, e], j) => { if (!!(m & (1 << (6 - j))) !== luz) return; const l = Math.hypot(d - a, e - b), X = ((d - a) / l) * t * 0.62, Y = ((e - b) / l) * t * 0.62; c.strokeStyle = luz ? on : off; c.beginPath(); c.moveTo(x + a + X, y + b + Y); c.lineTo(x + d - X, y + e - Y); c.stroke(); }); c.restore();
};
/** Lámina de siete segmentos: fluorescente si lleva halo, LCD si no. */
export const pantalla = (u: number, h: number, on: string, off: string, halo = '') => lamina(u, h * 0.5 + 10, h + 12, SIG.length, (c, i) => { if (halo) { c.shadowColor = halo; c.shadowBlur = 6 * u; segmentos(c, SIG[i]!, h, on, 'transparent'); c.shadowColor = 'transparent'; c.shadowBlur = 0; } segmentos(c, SIG[i]!, h, on, off); });
/** Escribe con una lámina de `pantalla`, de derecha a izquierda desde `x`; `y` es el centro. */
export const escribe = (c: C2, l: Lamina, s: string, x: number, y: number, a = 1) => { const h = l.h - 12, u = l.k.width / l.n / l.w; for (let i = s.length - 1; i >= 0; i--) { const ch = s[i]!, p = ch === '.' || ch === ':', w = Math.round((p ? h * 0.2 : h * 0.67) * u) / u; copia(c, l, SIG.indexOf(ch), x - w / 2, y, a); x -= w; } };

/** El segmento flojo de un LCD viejo: el de arriba a la izquierda de la última cifra, a medio encender. */
export const floja = (c: C2, l: Lamina, x: number, y: number) => { const h = l.h - 12; c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 0.6; c.fillRect(x - h * 0.64, y - h * 0.43, h * 0.16, h * 0.37); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };

// ───────────── brillos
const halo = (c: C2, rx: number, ry: number, st: readonly (readonly [number, string])[]) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [k, v] of st) g.addColorStop(k, v); c.save(); c.scale(rx, ry); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
/** Filamentos de las válvulas: naranja, rojo y al blanco. */
export const filamentos = (u: number) => lamina(u, 34, 60, 3, (c, i) => { const [a, b, d] = [['255,196,104', '255,122,32', '255,74,8'], ['255,120,90', '255,46,24', '220,20,10'], ['255,255,255', '255,226,176', '255,170,84']][i]!; halo(c, 16, 29, [[0, `rgba(${a},.95)`], [0.22, `rgba(${b},.72)`], [0.55, `rgba(${d},.26)`], [1, `rgba(${d},0)`]]); for (const [w, col] of [[3.4, `rgba(${b},.75)`], [1.7, i === 1 ? '#ffd9cc' : '#fff6e0']] as const) { c.lineWidth = w; c.lineCap = 'round'; c.strokeStyle = col; c.beginPath(); for (const x of [-1.7, 1.7]) { c.moveTo(x, -12); c.lineTo(x, 12); } c.stroke(); } });
/** Plasma de los escudos: verde, rojo y azul; la celda 3, la ampolla reventada. */
export const plasma = (u: number) => lamina(u, 56, 36, 4, (c, i) => {
  if (i > 2) { c.fillStyle = 'rgba(2,3,3,.78)'; c.beginPath(); c.ellipse(0, 0, 19, 11.5, 0, 0, TAU); c.fill(); let sd = 23; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; c.strokeStyle = 'rgba(214,232,236,.6)'; c.lineWidth = 0.7; for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU + r() * 0.5; c.beginPath(); c.moveTo(3, -1); c.lineTo(3 + Math.cos(a) * (5 + r() * 4), -1 + Math.sin(a) * (3 + r() * 3)); c.lineTo(3 + Math.cos(a + 0.4) * (11 + r() * 5), -1 + Math.sin(a + 0.4) * (8 + r() * 3)); c.stroke(); } return; }
  const [a, b] = [['190,255,214', '62,232,136'], ['255,196,180', '255,58,32'], ['214,242,255', '74,190,255']][i]!; halo(c, 27, 17, [[0, `rgba(${a},.55)`], [0.4, `rgba(${b},.5)`], [0.75, `rgba(${b},.15)`], [1, `rgba(${b},0)`]]); c.fillStyle = `rgba(${b},.82)`; c.beginPath(); c.roundRect(-17, -7.6, 34, 15.2, 7.6); c.fill(); c.fillStyle = `rgba(${a},.85)`; c.beginPath(); c.roundRect(-14, -4.2, 28, 8.4, 4.2); c.fill();
  c.lineWidth = 0.8; c.strokeStyle = 'rgba(255,255,255,.75)'; for (let j = 0; j < 3; j++) { c.beginPath(); for (let x = -15; x <= 15; x += 1.5) { const y = Math.sin(x * 0.42 + j * 2.1) * (5.5 - (x * x) / 60) * (0.5 + j * 0.25); if (x > -15) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
});
export const fosforo = (u: number) => lamina(u, 72, 72, 1, (c) => { const g = c.createRadialGradient(0, 0, 9, 0, 0, 33); g.addColorStop(0, '#e4ffe9'); g.addColorStop(0.3, '#7dffa6'); g.addColorStop(0.8, '#22d672'); g.addColorStop(1, '#0b7a3f'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 33, 0, TAU); c.arc(0, 0, 9.6, 0, TAU, true); c.fill(); c.strokeStyle = 'rgba(4,40,20,.28)'; c.lineWidth = 0.5; for (let r = 12; r < 33; r += 2.2) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } });
/** Ojo mágico: el abanico verde se abre camino hasta juntarse abajo cuando `q` llega a 1, que es el instante bueno. */
export const ojo = (c: C2, l: Lamina, x: number, y: number, q: number) => { const on = q > 0.02, h = on ? Math.max(0, (0.96 - q) * 1.45) : 1.4, a0 = Math.PI / 2 + h, a1 = Math.PI / 2 - h + TAU; c.save(); c.beginPath(); c.moveTo(x, y); c.arc(x, y, 34, a0, a1); c.closePath(); c.clip(); copia(c, l, 0, x, y, on ? 0.55 + 0.45 * q : 0.3); if (q > 0.75) { c.globalCompositeOperation = 'lighter'; copia(c, l, 0, x, y, 0.55); } c.restore(); };
/** Tira de puntos de progreso: `n` columnas cada 4 unidades y tres filas, apagada (celda 0) y encendida (celda 1). */
export const puntos = (u: number, n: number, sig: string) => [['rgba(236,230,216,.13)'], [sig]].map(([col]) => lamina(u, n * 4, 12, 1, (c) => { c.fillStyle = col!; for (let i = 0; i < n; i++) for (const y of [-3.7, 0, 3.7]) c.fillRect(-n * 2 + i * 4 + 0.5, y - 1.45, 3, 2.9); }));
/** Osciloscopio del motor: la traza anterior se apaga despacio; la onda sube con el gas, se descontrola con el turbo y los golpes la llenan de nieve. */
export const osciloscopio = (c: C2, x: number, y: number, w: number, h: number, t: number, gas: number, turbo: boolean, nieve: number) => {
  c.fillStyle = 'rgba(2,13,7,.4)'; c.fillRect(x - w / 2, y - h / 2, w, h); const A = h * (0.05 + 0.24 * gas + (turbo ? 0.14 : 0)), f = 0.13 + 0.16 * gas, N = 44; c.beginPath();
  for (let i = 0; i <= N; i++) { const k = i / N, X = x + (k - 0.5) * w, s = k * w * f, v = Math.sin(s + t * 13) * 0.62 + Math.sin(s * 2.7 - t * 21) * 0.28 + (turbo ? Math.sin(s * 5.3 + t * 47) * 0.55 : Math.sin(s * 6.1 + t * 33) * 0.1) + (Math.random() - 0.5) * (0.12 + nieve * 2.4), Y = y + Math.max(-h * 0.46, Math.min(h * 0.46, v * A + (nieve ? (Math.random() - 0.5) * nieve * h * 0.3 : 0))); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(70,255,140,.28)'; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = turbo ? '#e9fff0' : '#9dffc0'; c.lineWidth = 1.15; c.stroke(); if (nieve > 0.05) { c.fillStyle = 'rgba(170,255,200,.75)'; for (let i = 0; i < 46 * nieve; i++) c.fillRect(x + (Math.random() - 0.5) * w, y + (Math.random() - 0.5) * h, 1.7, 0.9); }
};
