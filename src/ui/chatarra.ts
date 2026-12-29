// Pincel de chatarra para lienzos 2D: chapa pintada y saltada, pernos, tubos, soldaduras, cables, cristales y cifras de siete segmentos.
// Solo para lo que se pinta una vez (al cambiar de tamaño). `S` son los píxeles por unidad del lienzo.
export type C2 = CanvasRenderingContext2D; export type P = readonly (readonly [number, number])[];
export const TAU = Math.PI * 2, BLANCO = '#c9bda3', ROJO = '#a32c19', AMARILLO = '#dc9d1e', NEGRO = '#17130f', ACERO = '#5d574f';
export const lienzo = (w: number, h: number) => { const k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h)); return k; };
/** Donde se pintan las láminas: al terminar pasan a mapa de bits suelto. En Firefox, copiar de un lienzo que siga vivo obliga a esperar a la gráfica. */
export const tira = (w: number, h: number): [OffscreenCanvas, C2] => { const k = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); return [k, k.getContext('2d', { willReadFrequently: true }) as unknown as C2]; };
const azar = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647), paso = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

let M: Record<'salta' | 'borde' | 'mugre' | 'oxido', HTMLCanvasElement> | null = null;
/** Mosaico de ruido que casa consigo mismo: de él salen, con distinto corte, la mugre, el óxido y los desconchones. Se calcula una vez. */
function manchas() {
  if (M) return M; const N = 256, r = azar(4321), f = new Float32Array(N * N);
  for (const [cel, amp] of [[6, 0.4], [14, 0.27], [34, 0.2], [82, 0.13]] as const) { const g = Float32Array.from({ length: cel * cel }, r), q = N / cel; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / q, Y = y / q, i = X | 0, j = Y | 0, u = paso(0, 1, X - i), v = paso(0, 1, Y - j), G = (a: number, b: number) => g[(b % cel) * cel + (a % cel)]; f[y * N + x] += amp * ((G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v); } }
  const capa = (R: number, G: number, B: number, a: (v: number) => number) => { const k = lienzo(N, N), c = k.getContext('2d')!, d = c.createImageData(N, N); for (let i = 0; i < N * N; i++) { const n = 0.8 + r() * 0.4; d.data[i * 4] = R * n; d.data[i * 4 + 1] = G * n; d.data[i * 4 + 2] = B * n; d.data[i * 4 + 3] = 255 * a(f[i]); } c.putImageData(d, 0, 0); return k; };
  return (M = { salta: capa(0, 0, 0, (v) => paso(0.665, 0.69, v)), borde: capa(0, 0, 0, (v) => paso(0.5, 0.535, v)), mugre: capa(46, 32, 20, (v) => paso(0.4, 0.75, v) * 0.62), oxido: capa(126, 60, 24, (v) => paso(0.42, 0.68, v) * 0.85) });
}
const patron = (c: C2, k: HTMLCanvasElement, s: number, e = 0.42) => { const p = c.createPattern(k, 'repeat')!; p.setTransform(new DOMMatrix().translate((s * 37) % 256, (s * 91) % 256).scale(e)); return p; };
export const via = (c: C2, p: P, dx = 0, dy = 0) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy))); c.closePath(); };
/** Rectángulo con las esquinas cortadas. */
export const caja = (x: number, y: number, w: number, h: number, k = 5): P => [[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k]];
/** Corte a soplete: los bordes rectos salen algo torcidos. */
const tosco = (p: P, s: number, k = 0.7): P => { const r = azar(s * 977 + 5), o: [number, number][] = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]!, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)); for (let j = 0; j < n; j++) { const t = j / n, q = j ? k * 2 : 0; o.push([a[0] + (b[0] - a[0]) * t + (r() - 0.5) * q, a[1] + (b[1] - a[1]) * t + (r() - 0.5) * q]); } }); return o; };

/** Luz de un mundo sobre la chapa: color del cielo y del sol (`r,g,b`), de qué lado viene (−1 izquierda, 1 derecha), color con el que se apaga el lado contrario y cuánto oscurece todo la noche. */
export interface Luz { cielo: string; sol: string; lado: number; umbria: string; noche: number }
/** Chapa recortada: canto grueso, acero con óxido debajo y pintura encima, saltada sobre todo en los bordes. `franjas`: zona amarilla y negra.*/
export function chapa(c: C2, S: number, forma: P, col: string, s: number, luz: Luz, franjas?: P): void {
  const m = manchas(), p = tosco(forma, s), ys = p.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), xs = p.map((q) => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), r = azar(s * 31 + 7), todo = (k: C2) => k.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
  c.save(); c.shadowColor = 'rgba(0,0,0,.62)'; c.shadowBlur = 13 * S; c.shadowOffsetY = 5 * S; c.fillStyle = '#120e0a'; via(c, p, 0, 3.4); c.fill(); c.restore();
  c.save(); via(c, p); c.clip(); let g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#8a8378'); g.addColorStop(1, '#3b352e'); c.fillStyle = g; todo(c); c.fillStyle = patron(c, m.oxido, s + 3, 0.3); todo(c); c.restore();
  // la pintura va en una hoja aparte: ahí se le abren los desconchones, y al pegarla su sombra les da grueso
  const X = Math.floor((x0 - 2) * S), Y = Math.floor((y0 - 2) * S), t = lienzo((x1 + 2) * S - X, (y1 + 2) * S - Y), q = t.getContext('2d')!; q.setTransform(S, 0, 0, S, -X, -Y); via(q, p); q.clip(); q.fillStyle = col; todo(q);
  if (franjas) { q.save(); via(q, franjas); q.clip(); q.fillStyle = AMARILLO; todo(q); q.fillStyle = NEGRO; for (let x = x0 - (y1 - y0) - 20; x < x1 + 20; x += 19) { via(q, [[x, y1 + 4], [x + 9.5, y1 + 4], [x + 9.5 + y1 - y0 + 8, y0 - 4], [x + y1 - y0 + 8, y0 - 4]]); q.fill(); } q.restore(); }
  q.fillStyle = patron(q, m.mugre, s, 0.8); todo(q); q.lineCap = 'round'; for (let i = 0; i < (x1 - x0) / 5; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = 4 + r() * 18; q.strokeStyle = r() < 0.5 ? 'rgba(255,250,235,.16)' : 'rgba(30,20,12,.26)'; q.lineWidth = 0.4 + r() * 0.5; q.beginPath(); q.moveTo(x, y); q.lineTo(x + l, y + (r() - 0.5) * l * 0.5); q.stroke(); }
  q.globalCompositeOperation = 'destination-out'; q.fillStyle = patron(q, m.salta, s + 11); todo(q); q.strokeStyle = patron(q, m.borde, s + 5); q.lineWidth = 11; via(q, p); q.stroke(); q.strokeStyle = patron(q, m.borde, s + 8, 0.22); q.lineWidth = 5; q.stroke();
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 0.9 * S; c.shadowOffsetY = 1.1 * S; c.shadowOffsetX = 0.4 * S; c.drawImage(t, X, Y); c.restore();
  // cielo por arriba, hollín por abajo y canto biselado
  c.save(); via(c, p); c.clip(); g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(255,250,238,.3)'); g.addColorStop(0.3, 'rgba(255,250,238,.04)'); g.addColorStop(0.5, 'rgba(12,7,3,0)'); g.addColorStop(1, 'rgba(12,7,3,.62)'); c.fillStyle = g; todo(c);
  const l = luz.lado, a = l > 0 ? x1 : x0, b = l > 0 ? x0 : x1; c.globalCompositeOperation = 'multiply'; g = c.createLinearGradient(a, y0, b, y1); g.addColorStop(0, '#fff'); g.addColorStop(1, luz.umbria); c.fillStyle = g; todo(c);
  c.globalCompositeOperation = 'overlay'; g = c.createLinearGradient(a, y0, b, y1); g.addColorStop(0, `rgba(${luz.sol},.62)`); g.addColorStop(0.6, `rgba(${luz.sol},0)`); c.fillStyle = g; todo(c); c.globalCompositeOperation = 'source-over'; g = c.createLinearGradient(0, y0, 0, y0 + 30); g.addColorStop(0, `rgba(${luz.cielo},.3)`); g.addColorStop(1, `rgba(${luz.cielo},0)`); c.fillStyle = g; todo(c);
  c.lineWidth = 2.6; c.strokeStyle = 'rgba(0,0,0,.6)'; via(c, p, l, -1.2); c.stroke(); c.lineWidth = 1.8; c.strokeStyle = 'rgba(255,248,230,.36)'; via(c, p, -l * 0.8, 0.9); c.stroke(); c.strokeStyle = `rgba(${luz.sol},.5)`; c.stroke(); c.restore();
}
/** Perno hexagonal, con el churrete de óxido que deja debajo. */
export function perno(c: C2, x: number, y: number, r = 4.5, a = x * 1.7): void {
  let g: CanvasGradient = c.createLinearGradient(0, y, 0, y + r * 5); g.addColorStop(0, 'rgba(98,42,14,.6)'); g.addColorStop(1, 'rgba(98,42,14,0)'); c.fillStyle = g; c.fillRect(x - r * 0.45, y, r * 0.9, r * 5);
  c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.arc(x, y + 1.3, r * 1.5, 0, TAU); c.fill(); g = c.createLinearGradient(0, y - r * 1.4, 0, y + r * 1.4); g.addColorStop(0, '#b3aca0'); g.addColorStop(1, '#3d3831'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.4, 0, TAU); c.fill();
  const h: P = [0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos(a + (i * TAU) / 6) * r, y + Math.sin(a + (i * TAU) / 6) * r] as const); c.fillStyle = 'rgba(0,0,0,.55)'; via(c, h, 0, 0.9); c.fill(); g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#efe9dc'); g.addColorStop(0.45, '#8d867b'); g.addColorStop(1, '#2f2a25'); c.fillStyle = g; via(c, h); c.fill();
}
/** Tubo de acero oxidado entre dos puntos, con abrazaderas. */
export function tubo(c: C2, S: number, x0: number, y0: number, x1: number, y1: number, r: number, abraza: number[] = []): void {
  c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); const l = Math.hypot(x1 - x0, y1 - y0), g = (a: string, b: string, d: string) => { const q = c.createLinearGradient(0, -r, 0, r); q.addColorStop(0, a); q.addColorStop(0.32, b); q.addColorStop(1, d); return q; };
  c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 8 * S; c.shadowOffsetY = 3 * S; c.fillStyle = g('#4b453d', '#a59d90', '#1b1713'); c.fillRect(0, -r, l, r * 2); c.restore(); c.fillStyle = patron(c, manchas().oxido, r * 7, 0.34); c.globalAlpha = 0.75; c.fillRect(0, -r, l, r * 2); c.globalAlpha = 1; c.fillStyle = g('rgba(0,0,0,.5)', 'rgba(255,245,225,.2)', 'rgba(0,0,0,.66)'); c.fillRect(0, -r, l, r * 2);
  for (const k of abraza) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(k * l - 5, -r - 2, 12, r * 2 + 5); c.fillStyle = g('#7d766b', '#d5cdbf', '#38322b'); c.fillRect(k * l - 5, -r - 2.4, 10, r * 2 + 4.8); } c.restore();
}
/** Cordón de soldadura, con el cerco tostado alrededor. */
export function soldadura(c: C2, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.6), a = Math.atan2(y1 - y0, x1 - x0); c.save(); c.lineCap = 'round'; for (const [w, k] of [[17, 'rgba(24,16,30,.2)'], [11, 'rgba(30,16,8,.36)']] as const) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n + Math.sin(i * 2.3) * 0.5, g = c.createLinearGradient(x, y - 3, x, y + 3); g.addColorStop(0, '#c4bcae'); g.addColorStop(0.5, '#6f685e'); g.addColorStop(1, '#26211c'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 2.1, 3.3, a + 0.3, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 0.5; c.stroke(); } c.restore();
}
/** Ventana de cristal grueso y oscuro, con su junta de goma. Detrás de las cifras no hay nada más. */
export function cristal(c: C2, x: number, y: number, w: number, h: number): void {
  c.fillStyle = 'rgba(0,0,0,.55)'; via(c, caja(x - 6, y - 5, w + 12, h + 12, 7)); c.fill(); let g = c.createLinearGradient(0, y - 5, 0, y + h + 5); g.addColorStop(0, '#0b0908'); g.addColorStop(0.8, '#2b2621'); g.addColorStop(1, '#6a6156'); c.fillStyle = g; via(c, caja(x - 5, y - 5, w + 10, h + 10, 7)); c.fill();
  const v = caja(x, y, w, h, 4); g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#020303'); g.addColorStop(1, '#0c1110'); c.fillStyle = g; via(c, v); c.fill(); c.save(); via(c, v); c.clip(); c.fillStyle = 'rgba(255,255,255,.035)'; via(c, [[x + w * 0.62, y], [x + w * 0.8, y], [x + w * 0.6, y + h], [x + w * 0.42, y + h]]); c.fill();
  c.fillStyle = patron(c, manchas().mugre, w, 0.7); c.globalAlpha = 0.3; c.fillRect(x, y + h - 5, w, 5); c.fillRect(x, y, 4, h); c.globalAlpha = 1; c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.16)'; via(c, v, 0, -0.7); c.stroke(); c.restore();
}
/** Rótulo de cinta troquelada, pegado algo torcido. `x`, `y`: centro. */
export function cinta(c: C2, t: string, x: number, y: number, a = 0, col = '#16120f', s = 9.6): void {
  c.save(); c.translate(x, y); c.rotate(a); c.font = `700 ${s}px "Bahnschrift","Segoe UI",sans-serif`; try { (c as any).letterSpacing = `${(s * 0.13).toFixed(1)}px`; } catch { /* sin espaciado */ } t = t.toUpperCase(); c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(t).width + s * 1.1, h = s * 1.42;
  c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(-w / 2 + 0.8, -h / 2 + 1.4, w, h); c.fillStyle = col; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(-w / 2, -h / 2, w, 0.9); c.fillStyle = '#f3ecdc'; c.fillText(t, 0, s * 0.07); c.restore();
}
/** Cable de goma por una curva, con brillo arriba. */
export function cable(c: C2, S: number, d: (k: C2) => void, r = 3, col = '#1d1a17'): void {
  c.save(); c.lineCap = 'butt'; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 5 * S; c.shadowOffsetY = 3 * S; c.lineWidth = r * 2; c.strokeStyle = '#080706'; c.beginPath(); d(c); c.stroke(); c.shadowColor = 'transparent'; c.lineWidth = r * 1.35; c.strokeStyle = col; c.stroke(); c.translate(-0.25 * r, -0.4 * r); c.lineWidth = r * 0.4; c.strokeStyle = 'rgba(255,248,232,.42)'; c.beginPath(); d(c); c.stroke(); c.restore();
}
/** Cristal rajado desde un punto: radios quebrados y un par de anillos. */
export function raja(c: C2, x: number, y: number, s: number, l: number): void {
  const r = azar(s * 9301 + 3), ray: [number, number][][] = []; for (let i = 0; i < 11; i++) { let a = (i / 11) * TAU + r() * 0.4, px = x, py = y; const q: [number, number][] = [[x, y]]; for (let k = 0, n = 3 + ((r() * 4) | 0); k < n; k++) { const d = l * (0.5 + r()); a += (r() - 0.5) * 0.7; px += Math.cos(a) * d; py += Math.sin(a) * d; q.push([px, py]); } ray.push(q); }
  for (const [o, col, w] of [[0.8, 'rgba(0,0,0,.6)', 1.2], [0, 'rgba(228,242,246,.62)', 0.7]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const q of ray) q.forEach(([a, b], k) => (k ? c.lineTo(a + o, b + o) : c.moveTo(a + o, b + o))); for (const k of [1, 2]) ray.forEach((q, i) => { const a = q[k], b = ray[(i + 1) % 11]![k]; if (a && b && i % 4 !== k) { c.moveTo(a[0] + o, a[1] + o); c.lineTo(b[0] + o, b[1] + o); } }); c.stroke(); }
}

//      a b c d e f g
const SEG: Record<string, number> = { '0': 0b1111110, '1': 0b0110000, '2': 0b1101101, '3': 0b1111001, '4': 0b0110011, '5': 0b1011011, '6': 0b1011111, '7': 0b1110000, '8': 0b1111111, '9': 0b1111011, '-': 1, ' ': 0 }, ORDEN = '0123456789- :.';
/** Cifras de siete segmentos con halo, ya pintadas en una tira: en carrera solo se copian. */
export class Cifras {
  private k: OffscreenCanvas; private c: C2; private b?: ImageBitmap; private a: number; private m: number; private h: number; private S: number;
  constructor(h: number, S: number, nucleo: string, halo: string, apagado = 'rgba(255,226,190,.055)') {
    this.h = h; this.S = S;
    const w = h * 0.52, t = h * 0.125, m = (this.m = h * 0.3), a = (this.a = Math.ceil((w + m * 2) * S)), H = h / 2; [this.k, this.c] = tira(a * ORDEN.length, (h + m * 2) * S); const c = this.c;
    const T = [[0, 0, w, 0], [w, 0, w, H], [w, H, w, h], [0, h, w, h], [0, H, 0, h], [0, 0, 0, H], [0, H, w, H]] as const, hex = (j: number) => { const [x0, y0, x1, y1] = T[j]!, l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l, g = t * 0.14, n = t / 2, q = (d: number, e: number) => [x0 + ux * d - uy * e, y0 + uy * d + ux * e] as const; for (const [i, [X, Y]] of [q(g, 0), q(g + n, n), q(l - g - n, n), q(l - g, 0), q(l - g - n, -n), q(g + n, -n)].entries()) i ? c.lineTo(X, Y) : c.moveTo(X, Y); c.closePath(); };
    [...ORDEN].forEach((ch, i) => {
      c.save(); c.beginPath(); c.rect(i * a, 0, a, this.k.height); c.clip(); c.setTransform(S, 0, -0.09 * S, S, i * a + (m + h * 0.09) * S, m * S); const s = SEG[ch]; if (s !== undefined) { c.beginPath(); for (let j = 0; j < 7; j++) hex(j); c.fillStyle = apagado; c.fill(); }
      c.beginPath(); if (s === undefined) for (const y of ch === ':' ? [0.3, 0.7] : [0.95]) c.rect(-t * 0.1, y * h - t * 0.6, t * 1.15, t * 1.15); else for (let j = 0; j < 7; j++) if (s & (1 << (6 - j))) hex(j);
      if (halo) { c.fillStyle = halo; c.shadowColor = halo; c.shadowBlur = h * 0.3 * S; c.fill(); c.shadowBlur = h * 0.1 * S; c.fill(); c.shadowColor = 'transparent'; } c.fillStyle = nucleo; c.fill(); c.restore();
    });
  }
  /** Corta lo pintado con una rejilla fina, como la de las pantallas fluorescentes. */
  rejilla(): this { const c = this.c, p = 2.4 * this.S, g = Math.max(0.5, 0.42 * this.S); c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.5)'; for (let x = 0; x < this.k.width; x += p) c.fillRect(x, 0, g, this.k.height); for (let y = 0; y < this.k.height; y += p) c.fillRect(0, y, this.k.width, g); c.restore(); return this; }
  /** `x`: borde derecho. */
  pon(c: C2, s: string, x: number, y: number): void { const { h, S, m, a } = this, b = (this.b ??= this.k.transferToImageBitmap()); for (let i = s.length - 1; i >= 0; i--) { const n = ORDEN.indexOf(s[i]!), sep = n > 11; x -= h * (sep ? 0.25 : 0.74); c.drawImage(b, n * a, 0, a, b.height, Math.round((x - m) * S) / S, Math.round((y - m) * S) / S, a / S, b.height / S); } }
}
