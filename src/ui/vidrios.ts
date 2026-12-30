// Aparatos de vidrio enteros, con su ampolla y su zócalo (`valvulas.ts` pinta solo la luz, para la chapa de Blender): tubos Nixie, válvulas de vacío, ampollas de plasma, ojo mágico, columnas de neón y cifras VFD y LCD.
// Cada uno se pinta una vez, en su lámina, al cambiar de tamaño: ahí van los halos y los degradados. En carrera, `pon` solo copia. Medidas en unidades; `S`, píxeles por unidad.
import { Cifras, tira, TAU } from './chatarra.ts';
import type { C2 } from './chatarra.ts';

/** Dibujos del mismo tamaño, uno al lado de otro. Se pintan todos antes de la primera copia. */
class Lamina {
  private k: OffscreenCanvas; private b?: ImageBitmap; private c: C2; private a: number; private S: number; readonly w: number; readonly h: number;
  constructor(n: number, w: number, h: number, S: number) { this.w = w; this.h = h; this.S = S; this.a = Math.ceil(w * S); [this.k, this.c] = tira(this.a * n, h * S); }
  pinta(i: number, f: (c: C2) => void): void { const { c, a, S } = this; c.save(); c.beginPath(); c.rect(i * a, 0, a, this.k.height); c.clip(); c.setTransform(S, 0, 0, S, i * a, 0); f(c); c.restore(); }
  /** `k`: opacidad. `y0`, `y1`: solo esa franja, de 0 a 1 desde arriba. */
  copia(c: C2, i: number, x: number, y: number, k = 1, y0 = 0, y1 = 1): void { if (k <= 0.01 || y1 <= y0) return; const { a, S } = this, H = this.k.height, p = Math.round(y0 * H), q = Math.max(1, Math.round(y1 * H) - p), v = c.globalAlpha; c.globalAlpha = v * Math.min(1, k); c.drawImage((this.b ??= this.k.transferToImageBitmap()), i * a, p, a, q, Math.round(x * S) / S, Math.round(y * S) / S + p / S, a / S, q / S); c.globalAlpha = v; }
}
/** Trazo con halo: dos pasadas difusas y el núcleo. */
const neon = (c: C2, S: number, t: () => void, g: number, halo: string, medio: string, nucleo: string, f = 1) => { c.lineCap = c.lineJoin = 'round'; c.shadowColor = halo; for (const [w, b, col] of [[g * 2.1, 9 * f, halo], [g * 1.5, 3.4 * f, medio]] as const) { c.shadowBlur = b * S; c.lineWidth = w; c.strokeStyle = col; t(); } c.shadowColor = 'transparent'; c.shadowBlur = 0; c.lineWidth = g * 0.82; c.strokeStyle = nucleo; t(); };
/** Ampolla cilíndrica de vidrio con cúpula y pezón, de `y` a `y + h`. */
const funda = (c: C2, x: number, y: number, w: number, h: number) => { const r = w / 2, t = y + 2.4; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, t + r * 0.9); c.bezierCurveTo(x, t + r * 0.24, x + r * 0.5, t, x + r - 1.4, t); c.quadraticCurveTo(x + r, y - 2, x + r + 1.4, t); c.bezierCurveTo(x + w - r * 0.5, t, x + w, t + r * 0.24, x + w, t + r * 0.9); c.lineTo(x + w, y + h); c.closePath(); };
/** Vidrio por dentro: oscuro en medio y más claro en el canto, que es donde se ve el grueso. */
const vidrio = (c: C2, x: number, w: number, a = 0.9) => { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(176,158,140,.62)'); g.addColorStop(0.1, `rgba(20,14,11,${a})`); g.addColorStop(0.9, `rgba(12,8,7,${a})`); g.addColorStop(1, 'rgba(120,104,92,.55)'); c.fillStyle = g; c.fill(); };
/** Reflejos: una raya larga a la izquierda, otra fina a la derecha y el azogue de la cúpula. */
const brillos = (c: C2, x: number, y: number, w: number, h: number, azogue: number) => {
  c.save(); funda(c, x, y, w, h); c.clip(); let g = c.createLinearGradient(0, y, 0, y + w * 0.62); g.addColorStop(0, `rgba(214,220,230,${azogue})`); g.addColorStop(0.55, `rgba(120,124,134,${azogue * 0.5})`); g.addColorStop(1, 'rgba(120,124,134,0)'); c.fillStyle = g; c.fillRect(x, y, w, w * 0.62);
  g = c.createLinearGradient(0, y + 4, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.6, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); c.fillStyle = g; c.beginPath(); c.roundRect(x + w * 0.1, y + w * 0.34, w * 0.085, h - w * 0.5, w * 0.05); c.fill(); c.globalAlpha = 0.45; c.beginPath(); c.roundRect(x + w * 0.86, y + w * 0.4, w * 0.045, h - w * 0.6, w * 0.03); c.fill(); c.restore();
  c.lineWidth = 0.7; c.strokeStyle = 'rgba(236,232,224,.4)'; funda(c, x, y, w, h); c.stroke();
};
/** Casquillo: aro de latón y zócalo de baquelita con sus patas. */
const casquillo = (c: C2, x: number, y: number, w: number, h: number) => { let g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#0d0a08'); g.addColorStop(0.3, '#4a3f36'); g.addColorStop(1, '#070504'); c.fillStyle = g; c.fillRect(x, y + h * 0.36, w, h * 0.64); g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#4a3008'); g.addColorStop(0.28, '#f0cf82'); g.addColorStop(0.55, '#a8772a'); g.addColorStop(1, '#3a2406'); c.fillStyle = g; c.fillRect(x - 0.8, y, w + 1.6, h * 0.42); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x - 0.8, y + h * 0.36, w + 1.6, 0.8); };

// trazos de alambre de cada cifra, en una caja de 10 × 18
const HILO = ['M5 0C8.3 0 10 3.4 10 9S8.3 18 5 18 0 14.6 0 9 1.7 0 5 0Z', 'M2.6 3.2L5.8 0V18', 'M.4 4.7C.6 1.8 2.4 0 5 0S9.6 1.9 9.6 4.8C9.6 8.2 6 11 .4 18H10', 'M.6 0H9.4L4.6 6.9C8 6.7 10 8.9 10 12.3S7.8 18 4.8 18C2.2 18 .5 16.6 0 14.2', 'M7.4 18V0L0 12.6H10', 'M9 0H1.6L.9 7.7C2 6.8 3.4 6.4 4.9 6.4 8 6.4 10 8.7 10 12.1S7.8 18 4.8 18C2.3 18 .6 16.6 0 14.4', 'M8.4 0C4 3 0 7.4 0 12.2 0 15.8 2 18 5 18S10 15.8 10 12.4 8 7 5.2 7C2.8 7 .8 8.6 .2 11', 'M0 0H10C6.6 5.4 4.2 11 3.6 18', 'M5 8.3C2.4 8.3 .8 6.6 .8 4.2S2.4 0 5 0 9.2 1.8 9.2 4.2 7.6 8.3 5 8.3C2 8.3 0 10.3 0 13.1S2 18 5 18 10 16 10 13.1 8 8.3 5 8.3Z', 'M1.6 18C6 15 10 10.6 10 5.8 10 2.2 8 0 5 0S0 2.2 0 5.6 2 11 4.8 11C7.2 11 9.2 9.4 9.8 7'];
/** Tubo Nixie de `w` × `h`. La cifra encendida es alambre naranja; detrás se adivinan las demás, y delante hay una malla fina. */
export class Nixie {
  private l: Lamina; readonly w: number; readonly h: number;
  constructor(w: number, h: number, S: number) {
    this.w = w; this.h = h; const l = (this.l = new Lamina(12, w, h, S)), x = 2, W = w - 4, b = h * 0.12, H = h - b, dw = W * 0.58, dh = Math.min(dw * 1.86, H * 0.68), dx = (w - dw) / 2, dy = H - dh - H * 0.075, e = dw / 10, ey = dh / 18, hilo = HILO.map((d) => new Path2D(d)), G = 1.55;
    for (let i = 0; i < 12; i++) l.pinta(i, (c) => {
      const on = i < 10, blanco = i === 11; funda(c, x, 0, W, H + 1); vidrio(c, x, W, 0.94); c.save(); funda(c, x, 0, W, H + 1); c.clip();
      if (on) { const g = c.createRadialGradient(w / 2, dy + dh / 2, 1, w / 2, dy + dh / 2, dh * 0.8); g.addColorStop(0, 'rgba(255,96,20,.42)'); g.addColorStop(0.6, 'rgba(255,70,10,.16)'); g.addColorStop(1, 'rgba(255,60,8,0)'); c.fillStyle = g; c.fillRect(0, 0, w, H); }
      c.lineCap = c.lineJoin = 'round'; hilo.forEach((p, n) => { if (n === i) return; c.save(); c.translate(dx + ((n % 3) - 1) * 0.5, dy + ((n % 2) - 0.5) * 0.5); c.scale(e, ey); c.lineWidth = 0.5; c.strokeStyle = on ? 'rgba(255,150,90,.1)' : 'rgba(206,176,150,.12)'; c.stroke(p); c.restore(); });
      if (on || blanco) { const p = hilo[on ? i : 8]!; c.save(); c.translate(dx, dy); c.scale(e, ey); if (on) neon(c, S * Math.min(e, ey), () => c.stroke(p), G, '#ff4d0a', '#ff8a30', '#ffe6bd'); c.restore(); }
      c.lineWidth = 0.3; c.strokeStyle = 'rgba(10,5,3,.3)'; c.beginPath(); for (let k = -h; k < w + h; k += 2.3) { c.moveTo(k, 0); c.lineTo(k + h * 0.58, h); c.moveTo(k, h); c.lineTo(k + h * 0.58, 0); } c.stroke(); c.restore(); brillos(c, x, 0, W, H + 1, 0.3); casquillo(c, x + 0.6, H, W - 1.2, b);
    });
  }
  /** `n` de 0 a 9; cualquier otra cosa, apagado. */
  pon(c: C2, n: number, x: number, y: number): void { this.l.copia(c, n >= 0 && n < 10 ? n : 10, x, y); }
  /** Número con tantos tubos como `n`; los que sobran delante se quedan apagados. */
  numero(c: C2, v: number, n: number, x: number, y: number, paso = this.w): void { for (let i = n - 1, r = Math.max(0, v); i >= 0; i--) { this.pon(c, r > 0 || i === n - 1 ? r % 10 : -1, x + i * paso, y); r = Math.floor(r / 10); } }
}

/** Colores de lo encendido: halo, medio, núcleo. */
const LUZ = { naranja: ['#ff5a0c', '#ff9a3a', '#fff0cc'], roja: ['#ff1a08', '#ff4a2c', '#ffd2c4'], blanca: ['#8fc4ff', '#dcecff', '#ffffff'], ambar: ['#ff960a', '#ffc044', '#fff4d0'], azul: ['#2b46ff', '#8296ff', '#eef0ff'] } as const, V = ['naranja', 'roja', 'blanca'] as const, A = ['ambar', 'azul', 'roja'] as const;
/** Válvula de vacío: placas grises dentro del vidrio y el filamento que las enciende. Una para cada trozo del depósito. */
export class Valvula {
  private l: Lamina; readonly w: number; readonly h: number;
  constructor(w: number, h: number, S: number) {
    this.w = w; this.h = h; const l = (this.l = new Lamina(4, w, h, S)), x = 2.2, W = w - 4.4, b = h * 0.2, H = h - b, px = w * 0.27, pw = w - px * 2, py = H * 0.34, ph = H * 0.52;
    const placas = (c: C2) => { let g = c.createLinearGradient(px, 0, px + pw, 0); g.addColorStop(0, '#1b1a19'); g.addColorStop(0.24, '#77736c'); g.addColorStop(0.5, '#3a3734'); g.addColorStop(0.78, '#6a665f'); g.addColorStop(1, '#141312'); c.fillStyle = g; c.fillRect(px, py, pw, ph); c.fillStyle = '#0a0908'; c.fillRect(w / 2 - pw * 0.17, py + ph * 0.1, pw * 0.34, ph * 0.8); c.fillStyle = '#8d877c'; c.fillRect(px - 1.4, py - 1.5, pw + 2.8, 1.4); c.fillRect(px - 1.4, py + ph, pw + 2.8, 1.4); c.strokeStyle = 'rgba(200,190,175,.5)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(px, py + ph); c.lineTo(px + 1, H); c.moveTo(px + pw, py + ph); c.lineTo(px + pw - 1, H); c.stroke(); };
    l.pinta(0, (c) => { funda(c, x, 0, W, H + 1); vidrio(c, x, W, 0.72); placas(c); brillos(c, x, 0, W, H + 1, 0.72); casquillo(c, x, H, W, b); });
    V.forEach((k, i) => l.pinta(i + 1, (c) => {
      const [halo, medio, nucleo] = LUZ[k]; funda(c, x, 0, W, H + 1); vidrio(c, x, W, 0.72); c.save(); funda(c, x, 0, W, H + 1); c.clip(); const g = c.createRadialGradient(w / 2, py + ph * 0.5, 1, w / 2, py + ph * 0.5, H * 0.62); g.addColorStop(0, medio); g.addColorStop(0.42, halo); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.85; c.fillStyle = g; c.fillRect(0, 0, w, H + 1); c.globalAlpha = 0.5; placas(c); c.globalAlpha = 1;
      neon(c, S, () => { c.beginPath(); c.moveTo(w / 2 - pw * 0.2, py + ph + 2); c.lineTo(w / 2 - pw * 0.2, py + 1); c.lineTo(w / 2, py + ph * 0.3); c.lineTo(w / 2 + pw * 0.2, py + 1); c.lineTo(w / 2 + pw * 0.2, py + ph + 2); c.stroke(); }, 1.9, halo, medio, nucleo, 0.8); c.restore(); brillos(c, x, 0, W, H + 1, 0.5); casquillo(c, x, H, W, b);
    }));
  }
  /** `k`: cuánto calor le queda al filamento, de 0 a 1. */
  pon(c: C2, tipo: 'naranja' | 'roja' | 'blanca', k: number, x: number, y: number): void { if (k < 0.99) this.l.copia(c, 0, x, y); if (k > 0.01) this.l.copia(c, 1 + V.indexOf(tipo), x, y, k < 0.99 ? 0.15 + k * 0.85 : 1); }
}

/** Ampolla de plasma de un escudo. Entera late despacio entre dos dibujos; reventada queda un culo de vidrio roto y negro. */
export class Ampolla {
  private l: Lamina; readonly w: number; readonly h: number;
  constructor(w: number, h: number, S: number) {
    this.w = w; this.h = h; const l = (this.l = new Lamina(8, w, h, S)), r = w / 2 - 2.2, X = w / 2, Y = r + 3, b = h * 0.19, H = h - b; let s = 91; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const bombo = (c: C2) => { c.beginPath(); c.moveTo(X - r * 0.5, H + 1); c.quadraticCurveTo(X - r * 0.52, Y + r * 1.02, X - r * 0.78, Y + r * 0.63); c.arc(X, Y, r, Math.PI * 0.79, Math.PI * 2.21); c.quadraticCurveTo(X + r * 0.52, Y + r * 1.02, X + r * 0.5, H + 1); c.closePath(); };
    A.forEach((k, i) => { const [halo, medio, nucleo] = LUZ[k]; for (const f of [0, 1]) l.pinta(i * 2 + f, (c) => {
      bombo(c); c.fillStyle = 'rgba(8,14,12,.8)'; c.fill(); c.save(); bombo(c); c.clip(); let g = c.createRadialGradient(X, Y + 1, 1, X, Y, r * 1.12); g.addColorStop(0, nucleo); g.addColorStop(0.26, medio); g.addColorStop(0.72, halo); g.addColorStop(1, 'rgba(0,30,18,.55)'); c.globalAlpha = 0.9; c.fillStyle = g; c.fillRect(0, 0, w, H + 1); c.globalAlpha = 1;
      neon(c, S, () => { c.beginPath(); for (let q = 0; q < 6; q++) { let a = (q + f * 0.5) * (TAU / 6) + 0.3, x = X, y = Y + 1; c.moveTo(x, y); for (let j = 0; j < 4; j++) { a += ((q * 7 + j * 5 + f * 3) % 5 - 2) * 0.17; x += Math.cos(a) * r * 0.26; y += Math.sin(a) * r * 0.26; c.lineTo(x, y); } } c.stroke(); }, 0.75, medio, medio, '#ffffff', 0.4);
      c.fillStyle = 'rgba(20,24,22,.85)'; c.fillRect(X - 1.1, Y + 2, 2.2, H); c.fillStyle = nucleo; c.beginPath(); c.arc(X, Y + 1, 3, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.72)'; c.beginPath(); c.ellipse(X - r * 0.46, Y - r * 0.46, r * 0.13, r * 0.34, 0.75, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(X + r * 0.6, Y + r * 0.4, r * 0.07, r * 0.26, 0.6, 0, TAU); c.fill(); c.restore(); c.lineWidth = 0.8; c.strokeStyle = 'rgba(240,250,244,.55)'; bombo(c); c.stroke(); casquillo(c, X - r * 0.62, H, r * 1.24, b);
    }); });
    l.pinta(6, (c) => { // reventada
      const p: [number, number][] = [[X - r * 0.5, H + 1], [X - r * 0.56, Y + r]]; for (const [x, y] of [[-0.86, 0.5], [-0.98, -0.12], [-0.66, 0.24], [-0.5, -0.34], [-0.3, 0.42], [0.02, 0.18], [0.24, 0.56], [0.52, 0.1], [0.7, 0.34], [0.99, -0.46], [0.88, 0.46]] as const) p.push([X + x * r, Y + y * r]); p.push([X + r * 0.56, Y + r], [X + r * 0.5, H + 1]); const t = () => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
      t(); const g = c.createLinearGradient(0, Y - r * 0.4, 0, H); g.addColorStop(0, 'rgba(120,130,126,.34)'); g.addColorStop(0.5, 'rgba(14,12,11,.86)'); g.addColorStop(1, 'rgba(4,3,3,.95)'); c.fillStyle = g; c.fill(); c.lineWidth = 0.9; c.strokeStyle = 'rgba(226,240,234,.7)'; c.stroke(); c.strokeStyle = '#4d463e'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X, H); c.lineTo(X - 0.6, Y + r * 0.5); c.lineTo(X + 3, Y + r * 0.1); c.stroke(); c.fillStyle = '#ff5a24'; c.beginPath(); c.arc(X + 3, Y + r * 0.1, 1.2, 0, TAU); c.fill(); casquillo(c, X - r * 0.62, H, r * 1.24, b); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(X - r * 0.62, H, r * 1.24, b);
    });
    l.pinta(7, (c) => { const g = c.createRadialGradient(X, Y, 1, X, Y, w / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, 'rgba(255,240,190,.9)'); g.addColorStop(1, 'rgba(255,150,40,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff6d8'; c.lineWidth = 1.1; c.beginPath(); for (let i = 0; i < 11; i++) { const a = az() * TAU, q = 5 + az() * 5; c.moveTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); c.lineTo(X + Math.cos(a) * w * 0.48, Y + Math.sin(a) * w * 0.48); } c.stroke(); });
  }
  /** `late`: vaivén del plasma, de 0 a 1. `brillo`: para que la última avise. */
  pon(c: C2, tipo: 'ambar' | 'azul' | 'roja' | 'rota', late: number, x: number, y: number, brillo = 1): void { if (tipo === 'rota') { this.l.copia(c, 6, x, y); return; } const i = A.indexOf(tipo) * 2; this.l.copia(c, i, x, y, brillo); this.l.copia(c, i + 1, x, y, late * brillo); }
  /** Fogonazo de cuando revienta. */
  chispa(c: C2, k: number, x: number, y: number): void { this.l.copia(c, 7, x, y, k); }
}

/** Ojo mágico (6E5) de radio `r`: el abanico verde se cierra con `q` y, junto, brilla más. */
export class Ojo {
  private l: Lamina; readonly r: number; private n = 16;
  constructor(r: number, S: number) {
    this.r = r; const d = r * 2 + 4, X = d / 2, l = (this.l = new Lamina(this.n + 1, d, d, S)); for (let i = 0; i <= this.n; i++) l.pinta(i, (c) => {
      const q = i / this.n, bien = q > 0.75, m = 0.02 + (1 - q) * 1.25; let g: CanvasGradient = c.createLinearGradient(0, 0, 0, d); g.addColorStop(0, '#e9dfcc'); g.addColorStop(0.4, '#7d756a'); g.addColorStop(1, '#221e1a'); c.fillStyle = g; c.beginPath(); c.arc(X, X, r + 1.6, 0, TAU); c.fill(); c.fillStyle = '#040605'; c.beginPath(); c.arc(X, X, r - 1.2, 0, TAU); c.fill();
      g = c.createRadialGradient(X, X, r * 0.24, X, X, r * 0.92); g.addColorStop(0, bien ? '#f2fff6' : '#c8ffdc'); g.addColorStop(0.35, bien ? '#7dffb4' : '#3df58c'); g.addColorStop(1, bien ? '#1fd873' : '#0b7a40'); const abanico = (e: number) => { c.beginPath(); c.moveTo(X, X); c.arc(X, X, r * 0.9, Math.PI / 2 + m + e, Math.PI * 2.5 - m - e); c.closePath(); c.fill(); };
      if (i) { c.fillStyle = 'rgba(40,190,105,.3)'; abanico(-Math.min(m, 0.16)); if (bien) { c.shadowColor = '#3dffa0'; c.shadowBlur = 7 * S; } c.fillStyle = g; abanico(0); c.shadowColor = 'transparent'; } else { c.fillStyle = 'rgba(30,120,70,.2)'; abanico(0); }
      if (q === 1) { c.fillStyle = '#ffffff'; c.fillRect(X - 0.9, X + r * 0.3, 1.8, r * 0.58); } c.strokeStyle = 'rgba(0,20,10,.28)'; c.lineWidth = 0.5; for (let k = 0.4; k < 0.9; k += 0.12) { c.beginPath(); c.arc(X, X, r * k, 0, TAU); c.stroke(); }
      g = c.createRadialGradient(X - r * 0.1, X - r * 0.12, 0.5, X, X, r * 0.3); g.addColorStop(0, '#6d665c'); g.addColorStop(1, '#0b0a09'); c.fillStyle = g; c.beginPath(); c.arc(X, X, r * 0.27, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(X - r * 0.36, X - r * 0.5, r * 0.34, r * 0.12, -0.7, 0, TAU); c.fill();
    });
  }
  paso(q: number): number { return Math.round(Math.min(1, Math.max(0, q)) * this.n); }
  pon(c: C2, q: number, x: number, y: number): void { this.l.copia(c, this.paso(q), x, y); }
}

/** Columna de neón: el gas naranja sube por un tubo fino. */
export class Columna {
  private l: Lamina; readonly w: number; readonly h: number;
  constructor(w: number, h: number, S: number) {
    this.w = w; this.h = h; const l = (this.l = new Lamina(3, w, h, S)), W = w - 5; for (const i of [0, 1, 2]) l.pinta(i, (c) => { const [halo, medio, nucleo] = i === 1 ? LUZ.naranja : LUZ.blanca; funda(c, 2.5, 0, W, h - 5); vidrio(c, 2.5, W, 0.86); if (i) neon(c, S, () => { c.beginPath(); c.moveTo(w / 2, 5); c.lineTo(w / 2, h - 6); c.stroke(); }, W * 0.4, halo, medio, nucleo, 0.55); else { c.strokeStyle = 'rgba(210,190,170,.4)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(w / 2, 5); c.lineTo(w / 2, h - 6); c.stroke(); } brillos(c, 2.5, 0, W, h - 5, 0.3); casquillo(c, 2, h - 6, W + 1, 6); });
  }
  pon(c: C2, k: number, blanca: boolean, x: number, y: number): void { const t = Math.min(1, Math.max(0, k)) * 0.86, f = 0.92 - t; this.l.copia(c, 0, x, y, 1, 0, f); this.l.copia(c, blanca ? 2 : 1, x, y, 1, f, 1); }
}

/** Pantalla fluorescente de vacío: cifras cian verdoso cortadas por la rejilla. */
export const vfd = (h: number, S: number) => new Cifras(h, S, '#dcfff6', '#14e2b2', 'rgba(120,255,226,.06)').rejilla();
/** LCD: segmentos oscuros sobre fondo ámbar, con los apagados a la vista. */
export const lcd = (h: number, S: number) => new Cifras(h, S, '#241002', '', 'rgba(60,26,2,.13)');
/** Fondo quieto de una pantalla, sobre un `cristal` ya pintado. */
export function fondo(c: C2, tipo: 'vfd' | 'lcd', x: number, y: number, w: number, h: number): void {
  c.save(); c.beginPath(); c.rect(x + 1, y + 1, w - 2, h - 2); c.clip(); if (tipo === 'lcd') { let g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#c9791a'); g.addColorStop(0.3, '#f0a63a'); g.addColorStop(1, '#b8640e'); c.fillStyle = g; c.fillRect(x, y, w, h); g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(60,20,0,.5)'); g.addColorStop(0.16, 'rgba(60,20,0,0)'); g.addColorStop(0.84, 'rgba(60,20,0,0)'); g.addColorStop(1, 'rgba(60,20,0,.5)'); c.fillStyle = g; c.fillRect(x, y, w, h); }
  else { c.fillStyle = 'rgba(20,90,78,.2)'; c.fillRect(x, y, w, h); c.lineWidth = 0.4; c.strokeStyle = 'rgba(130,255,226,.16)'; c.beginPath(); for (let i = 2; i < w; i += 2.4) { c.moveTo(x + i, y); c.lineTo(x + i, y + h); } c.stroke(); c.strokeStyle = 'rgba(255,150,90,.22)'; c.lineWidth = 0.7; c.beginPath(); for (const k of [0.24, 0.5, 0.76]) { c.moveTo(x, y + h * k); c.lineTo(x + w, y + h * k); } c.stroke(); } c.restore();
}
