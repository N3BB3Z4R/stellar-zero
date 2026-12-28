// Salpicadero retro: un lienzo fijo con la chapa y otro encima con lo que se mueve. Medidas en unidades de 1/200 del alto.
import { L } from './i18n.ts';

export interface CabinState { speed: number; thr: number; fuel: number; tank: number; shield: number; progress: number; ghost?: number; chain: number; q: number; time: number; delta?: number; turbo: boolean; g: number; vx: number; vy: number; air: boolean }
type C2 = CanvasRenderingContext2D;
/** Monitor: borde izquierdo, borde superior y alto, en unidades de la cabina. */
const MON = [584, 24, 156] as const;
const BONE = '#ece6d8', RED = '#ff3b24', TAU = Math.PI * 2, A0 = Math.PI * 0.8, SW = Math.PI * 1.4, VMAX = 140;
//      a b c d e f g
const SEG: Record<string, number> = { '0': 0b1111110, '1': 0b0110000, '2': 0b1101101, '3': 0b1111001, '4': 0b0110011, '5': 0b1011011, '6': 0b1011111, '7': 0b1110000, '8': 0b1111111, '9': 0b1111011, '-': 1, ' ': 0 };

export class Cockpit {
  /** Marcas de sección y punto de la última caída, de 0 a 1. */
  marks: number[] = []; got = 0; death?: number;
  el = document.createElement('div'); private base = document.createElement('canvas'); private live = document.createElement('canvas'); private b: C2; private c: C2;
  private W = 0; private H = 0; private u = 1; private sig = '#ff7a59'; private last = ''; private sx = 0; private sy = 0; private vy0 = 0; private pop = 0; private chain = 0; private t = 0; private ndl = 0; private sh0 = 3;
  constructor(parent: Element) {
    this.el.className = 'cabina'; this.el.append(this.base, this.live); parent.appendChild(this.el); this.b = this.base.getContext('2d')!; this.c = this.live.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(this.el);
  }
  /** Hueco del monitor trasero, en píxeles de la ventana. Lo pinta la gráfica por debajo; aquí solo va el marco. */
  mirror: { x: number; y: number; w: number; h: number } | null = null;
  theme(sig: string) { this.sig = sig; this.resize(); }
  relabel() { this.resize(); }
  private resize() {
    const r = Math.min(devicePixelRatio, 2), w = Math.round(this.el.clientWidth * r), h = Math.round(this.el.clientHeight * r); if (!w || !h) return;
    for (const k of [this.base, this.live]) { k.width = w; k.height = h; } this.W = w; this.H = h; this.u = (h - 20 * r) / 200; this.last = ''; this.plate(); const e = w / this.u / 2; this.mirror = e - 580 > 50 ? { x: this.el.offsetLeft + (w / 2 + MON[0] * this.u) / r, y: this.el.offsetTop + (MON[1] * this.u) / r, w: ((Math.min(e - 30, MON[0] + 232) - MON[0]) * this.u) / r, h: (MON[2] * this.u) / r } : null;
  }
  /** Contorno superior de la chapa, en unidades desde el centro. */
  private lip(c: C2, d = 0) { const e = this.W / this.u / 2 + 20; c.moveTo(-e, 260); c.lineTo(-e, 74 + d); c.lineTo(-430, 62 + d); c.lineTo(-330, 58 + d); c.lineTo(-262, 12 + d); c.lineTo(262, 12 + d); c.lineTo(330, 58 + d); c.lineTo(430, 62 + d); c.lineTo(e, 74 + d); c.lineTo(e, 260); }
  private box(c: C2, x: number, y: number, w: number, h: number, r = 5) { c.beginPath(); c.roundRect(x, y, w, h, r); }
  /** Ventana hundida de cristal oscuro. */
  private glass(x: number, y: number, w: number, h: number) {
    const c = this.b; this.box(c, x - 4, y - 4, w + 8, h + 8, 8); let g = c.createLinearGradient(0, y - 4, 0, y + h + 4); g.addColorStop(0, '#0b0d0f'); g.addColorStop(0.5, '#23282c'); g.addColorStop(1, '#6d757b'); c.fillStyle = g; c.fill();
    this.box(c, x, y, w, h); g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#050a0b'); g.addColorStop(1, '#0d1719'); c.fillStyle = g; c.fill();
  }
  private screw(x: number, y: number, r = 4, a = x) { const c = this.b, g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r); g.addColorStop(0, '#c8cdd0'); g.addColorStop(1, '#3a4045'); c.fillStyle = '#0c0f11'; c.beginPath(); c.arc(x, y + 0.6, r + 1.2, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.strokeStyle = '#15181a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.8, y - Math.sin(a) * r * 0.8); c.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); c.stroke(); }
  private label(t: string, x: number, y: number, s = 9.5, al: CanvasTextAlign = 'center', col = 'rgba(236,230,216,.82)') { const c = this.b; c.font = `600 ${s}px "Bahnschrift","Segoe UI Variable Display","Segoe UI",sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillText(t.toUpperCase(), x, y + 1); c.fillStyle = col; c.fillText(t.toUpperCase(), x, y); }

  private plate() {
    const c = this.b, u = this.u, e = this.W / u / 2; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.W, this.H); c.setTransform(u, 0, 0, u, this.W / 2, 0);
    // chapa pintada con cepillado, desgaste y canto iluminado
    c.save(); c.beginPath(); this.lip(c); c.closePath(); let g: CanvasGradient = c.createLinearGradient(0, 10, 0, 200); g.addColorStop(0, '#6a747b'); g.addColorStop(0.12, '#49525a'); g.addColorStop(0.6, '#2d343a'); g.addColorStop(1, '#171b1f'); c.fillStyle = g; c.fill(); c.clip();
    let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1500; i++) { const y = 10 + rnd() * 190, x = (rnd() * 2 - 1) * e; c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.05)'; c.fillRect(x, y, 20 + rnd() * 120, 0.6); }
    for (let i = 0; i < 90; i++) { const x = (rnd() * 2 - 1) * e, y = 12 + rnd() * 186; c.strokeStyle = `rgba(220,226,230,${0.05 + rnd() * 0.12})`; c.lineWidth = 0.5 + rnd() * 0.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 26, y + (rnd() - 0.5) * 7); c.stroke(); }
    c.restore();
    c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = '#14181b'; c.beginPath(); this.lip(c, 4); c.stroke(); c.lineWidth = 3; g = c.createLinearGradient(-e, 0, e, 0); g.addColorStop(0, '#7f8a90'); g.addColorStop(0.35, '#dfe5e6'); g.addColorStop(0.5, '#a7b0b4'); g.addColorStop(0.7, '#e9edec'); g.addColorStop(1, '#737d83'); c.strokeStyle = g; c.beginPath(); this.lip(c, 1.5); c.stroke();
    // paneles laterales atornillados
    for (const d of [-1, 1]) {
      const x0 = d < 0 ? -e + 14 : 566, w = e - 580; if (w > 50) {
        c.save(); this.box(c, x0, 94, w, 96, 6); c.fillStyle = '#ddd4bf'; c.globalAlpha = 0.92; c.fill(); c.globalAlpha = 1; c.clip(); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(70,60,45,${rnd() * 0.07})`; c.fillRect(x0 + rnd() * w, 94 + rnd() * 96, 10 + rnd() * 40, 0.8); } g = c.createLinearGradient(0, 94, 0, 190); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,14,6,.55)'); c.fillStyle = g; c.fillRect(x0, 94, w, 96); c.fillStyle = this.sig; c.fillRect(x0, 112, w, 4); c.fillRect(x0, 119, w, 1.6); c.restore();
        for (const [px, py] of [[x0 + 9, 103], [x0 + w - 9, 103], [x0 + 9, 181], [x0 + w - 9, 181]] as const) this.screw(px, py, 3.4);
        if (d < 0) { c.save(); c.font = '700 17px "Bahnschrift","Segoe UI",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#23282b'; if (w > 150) c.fillText('STELLAR ZERO', x0 + 20, 143); c.restore(); for (let i = 0; i < Math.min(7, (w - 40) / 17); i++) { this.box(c, x0 + 20 + i * 17, 154, 9, 24, 3); c.fillStyle = '#14181a'; c.fill(); c.fillStyle = i % 3 ? '#8e989d' : this.sig; this.box(c, x0 + 21.5 + i * 17, i % 2 ? 155.5 : 165, 6, 11, 2); c.fill(); } }
        else for (let i = 0; i < 7; i++) { this.box(c, x0 + 20, 130 + i * 7, w - 40, 3.2, 1.6); c.fillStyle = 'rgba(12,14,15,.9)'; c.fill(); }
      }
    }
    // monitor trasero: caja de tubo atornillada sobre la chapa, con el cristal calado
    { const x = MON[0], y = MON[1], w = Math.min(e - 30, x + 232) - x, h = MON[2]; if (e - 580 > 50) {
      c.fillStyle = '#1b2024'; for (const q of [x + 16, x + w - 34]) { c.fillRect(q, 60, 18, 40); } g = c.createLinearGradient(0, y - 14, 0, y + h + 14); g.addColorStop(0, '#5b6368'); g.addColorStop(0.1, '#363d42'); g.addColorStop(1, '#14181b'); c.fillStyle = g; this.box(c, x - 14, y - 14, w + 28, h + 28, 12); c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(220,228,232,.35)'; this.box(c, x - 13, y - 13, w + 26, h + 26, 11); c.stroke();
      for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(200,206,210,${0.04 + rnd() * 0.1})`; c.lineWidth = 0.6; const a = x - 12 + rnd() * (w + 24), b = rnd() < 0.5 ? y - 12 + rnd() * 10 : y + h + 2 + rnd() * 10; c.beginPath(); c.moveTo(a, b); c.lineTo(a + rnd() * 18, b + rnd() * 3 - 1.5); c.stroke(); }
      this.box(c, x - 5, y - 5, w + 10, h + 10, 16); c.fillStyle = '#07090a'; c.fill(); c.save(); c.globalCompositeOperation = 'destination-out'; this.box(c, x, y, w, h, 13); c.fillStyle = '#000'; c.fill(); c.restore();
      g = c.createLinearGradient(x, y, x + w * 0.7, y + h); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(0.32, 'rgba(255,255,255,.02)'); g.addColorStop(0.33, 'rgba(255,255,255,0)'); c.fillStyle = g; this.box(c, x, y, w, h, 13); c.fill();
      for (const [px, py] of [[x - 7, y - 7], [x + w + 7, y - 7], [x - 7, y + h + 7], [x + w + 7, y + h + 7]] as const) this.screw(px, py, 3); this.label(L.hud.rear, x + w / 2, y + h + 7.5, 7.5); c.fillStyle = '#ff3b24'; c.beginPath(); c.arc(x + w - 14, y + h + 7.5, 2.2, 0, TAU); c.fill(); } }
    // tira de progreso en la visera
    this.glass(-236, 24, 472, 13);
    // ventanas: escudo y gravedad, depósito, velocímetro, rebote, tiempo
    this.glass(-552, 92, 176, 40); this.glass(-552, 148, 176, 34); this.glass(-352, 78, 190, 104); this.glass(162, 78, 190, 104); this.glass(376, 92, 176, 40); this.glass(376, 148, 176, 34);
    const G = L.holo; this.label(G.shield, -464, 83); this.label(G.grav, -464, 140, 8.5); this.label(G.fuel, -257, 69); this.label(G.chain, 257, 69); this.label(G.time, 464, 83); this.label(G.rival, 464, 140, 8.5);
    for (const d of [-1, 1]) { this.screw(d * 364, 84); this.screw(d * 364, 190); this.screw(d * 246, 50, 3.4); }
    // esfera
    c.beginPath(); c.arc(0, 126, 82, 0, TAU); g = c.createLinearGradient(0, 44, 0, 208); g.addColorStop(0, '#eef1f0'); g.addColorStop(0.25, '#8b959a'); g.addColorStop(0.55, '#353c41'); g.addColorStop(1, '#a9b2b6'); c.fillStyle = g; c.fill(); c.beginPath(); c.arc(0, 126, 76, 0, TAU); c.fillStyle = '#0a0d0f'; c.fill();
    c.beginPath(); c.arc(0, 126, 73, 0, TAU); g = c.createRadialGradient(0, 96, 5, 0, 126, 76); g.addColorStop(0, '#16242a'); g.addColorStop(1, '#060a0c'); c.fillStyle = g; c.fill();
    c.lineWidth = 5; c.strokeStyle = this.sig; c.beginPath(); c.arc(0, 126, 67, A0 + (SW * 85) / VMAX, A0 + SW); c.stroke();
    for (let v = 0; v <= VMAX; v += 5) { const a = A0 + (SW * v) / VMAX, m = v % 20 === 0, r1 = m ? 57 : 62; c.strokeStyle = v > 85 ? RED : BONE; c.lineWidth = m ? 2.4 : 1; c.beginPath(); c.moveTo(Math.cos(a) * r1, 126 + Math.sin(a) * r1); c.lineTo(Math.cos(a) * 69, 126 + Math.sin(a) * 69); c.stroke(); if (m) this.label(String(v * 6), Math.cos(a) * 45, 126 + Math.sin(a) * 45, 9, 'center', BONE); }
    this.label(G.speed, 0, 186, 8.5);
  }

  /** Cifras de siete segmentos, con los apagados a la vista. `x` es el borde derecho. */
  private digits(s: string, x: number, y: number, h: number, col: string) {
    const c = this.c, w = h * 0.52, t = h * 0.115, k = -0.09; for (let i = s.length - 1; i >= 0; i--) { const ch = s[i]!; if (ch === '.' || ch === ':') { x -= h * 0.2; c.fillStyle = col; for (const yy of ch === ':' ? [0.3, 0.7] : [0.96]) c.fillRect(x + h * 0.03 + (yy * h - h) * k * 1, y + yy * h - t / 2, t, t); continue; }
      x -= w + h * 0.17; const m = SEG[ch] ?? 0, H2 = h / 2, g = t * 0.6, bar = (a: number, b: number, d: number, e: number) => { const L0 = Math.hypot(d - a, e - b), ux = (d - a) / L0, uy = (e - b) / L0, px = -uy * t * 0.5, py = ux * t * 0.5, p = (X: number, Y: number) => [x + X - (Y - h) * -k, y + Y] as const, q = [p(a + ux * g, b + uy * g), p(a + ux * (g + t * 0.5) + px, b + uy * (g + t * 0.5) + py), p(d - ux * (g + t * 0.5) + px, e - uy * (g + t * 0.5) + py), p(d - ux * g, e - uy * g), p(d - ux * (g + t * 0.5) - px, e - uy * (g + t * 0.5) - py), p(a + ux * (g + t * 0.5) - px, b + uy * (g + t * 0.5) - py)]; c.beginPath(); q.forEach(([X, Y], n) => (n ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.fill(); };
      const S = [[0, 0, w, 0], [w, 0, w, H2], [w, H2, w, h], [0, h, w, h], [0, H2, 0, h], [0, 0, 0, H2], [0, H2, w, H2]] as const; for (let j = 0; j < 7; j++) { const on = m & (1 << (6 - j)); c.fillStyle = on ? col : 'rgba(236,230,216,.055)'; const [q0, q1, q2, q3] = S[j]!; bar(q0, q1, q2, q3); } }
  }

  /** Cristal rajado: radios quebrados y un par de anillos alrededor del golpe, siempre iguales para que no bailen. */
  private crack(x: number, y: number, seed: number, x0: number, x1: number, y0: number, y1: number) {
    const c = this.c; let n = seed * 9301; const rnd = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; }; c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); const ray: [number, number][][] = [];
    for (let i = 0; i < 11; i++) { let a = (i / 11) * TAU + rnd() * 0.4, px = x, py = y; const l: [number, number][] = [[x, y]], len = 3 + Math.floor(rnd() * 4); for (let k = 0; k < len; k++) { const d = 9 + rnd() * 20; a += (rnd() - 0.5) * 0.7; px += Math.cos(a) * d; py += Math.sin(a) * d; l.push([px, py]); } ray.push(l); }
    const draw = (o: number, col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const l of ray) l.forEach(([a, b], k) => (k ? c.lineTo(a + o, b + o) : c.moveTo(a + o, b + o))); for (const k of [1, 2]) ray.forEach((l, i) => { const p = l[k], q = ray[(i + 1) % ray.length]![k]; if (p && q && i % 4 !== k) { c.moveTo(p[0] + o, p[1] + o); c.lineTo(q[0] + o, q[1] + o); } }); c.stroke(); };
    draw(0.8, 'rgba(0,0,0,.55)', 1.2); draw(0, 'rgba(225,240,245,.55)', 0.7); c.fillStyle = 'rgba(235,245,250,.35)'; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill(); c.restore();
  }
  set(h: CabinState, dt: number) {
    if (h.shield < this.sh0) { this.sx += (Math.random() < 0.5 ? -1 : 1) * 16; this.sy += 9; } this.sh0 = h.shield;
    // la chapa pesa: se mece contra el movimiento y da un golpe al aterrizar
    this.t += dt; const hit = !h.air && this.vy0 < -9 ? -this.vy0 : 0; this.vy0 = h.air ? h.vy : 0; if (hit) this.sy = Math.min(9, hit * 0.35); const k = 1 - Math.exp(-9 * dt); this.sx += (-h.vx * 0.32 - this.sx) * k; this.sy += (-h.vy * 0.1 - this.sy) * k;
    this.el.style.transform = `translate3d(${this.sx.toFixed(2)}px,${this.sy.toFixed(2)}px,0) rotate(${(this.sx * 0.03).toFixed(3)}deg)`;
    if (h.chain > this.chain) this.pop = 1; this.chain = h.chain; this.pop = Math.max(0, this.pop - dt * 3); this.ndl += (h.speed - this.ndl) * (1 - Math.exp(-14 * dt));
    const low = h.fuel < h.tank * 0.2, blink = low && this.t % 0.5 < 0.27, key = [this.ndl.toFixed(1), h.fuel.toFixed(1), h.shield, h.chain, h.q.toFixed(1), h.time.toFixed(2), h.turbo, blink, this.got, this.pop.toFixed(1), h.thr | 0].join(); if (key === this.last || !this.W) return; this.last = key;
    const c = this.c, u = this.u, sig = this.sig; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.W, this.H); c.setTransform(u, 0, 0, u, this.W / 2, 0);
    // progreso
    const N = 58, lit = h.progress * N; for (let i = 0; i < N; i++) { c.fillStyle = i < lit - 1 ? sig : i < lit ? BONE : 'rgba(236,230,216,.1)'; c.fillRect(-232 + i * 8, 27.5, 5.6, 6); } this.marks.forEach((k, i) => { const x = -232 + k * 464; c.fillStyle = i < this.got ? '#7dffb8' : 'rgba(236,230,216,.75)'; c.beginPath(); c.moveTo(x, 23); c.lineTo(x + 5, 30); c.lineTo(x, 37); c.lineTo(x - 5, 30); c.fill(); }); if (this.death !== undefined) { c.fillStyle = RED; c.fillRect(-233 + this.death * 464, 24, 3, 13); } if (h.ghost !== undefined) { c.fillStyle = '#9fe8bf'; const x = -232 + h.ghost * 464; c.beginPath(); c.moveTo(x - 4, 23); c.lineTo(x + 4, 23); c.lineTo(x, 29); c.fill(); }
    // velocímetro: marca del acelerador y aguja
    let a = A0 + (SW * Math.min(VMAX, h.thr)) / VMAX; c.fillStyle = BONE; c.save(); c.translate(0, 126); c.rotate(a); c.beginPath(); c.moveTo(70, 0); c.lineTo(78, -4); c.lineTo(78, 4); c.fill(); c.restore();
    c.globalAlpha = 0.28; c.lineWidth = 9; c.strokeStyle = sig; c.beginPath(); a = A0 + (SW * Math.min(VMAX, this.ndl)) / VMAX; c.arc(0, 126, 62, A0, a); c.stroke(); c.globalAlpha = 1;
    this.digits(String(Math.round(h.speed * 6)), 27, 152, 24, h.turbo ? '#ffffff' : BONE); c.save(); c.translate(0, 126); c.rotate(a); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 5 * u; c.fillStyle = sig; c.beginPath(); c.moveTo(-14, -3); c.lineTo(60, -0.9); c.lineTo(60, 0.9); c.lineTo(-14, 3); c.fill(); c.restore(); c.fillStyle = '#c9ced0'; c.beginPath(); c.arc(0, 126, 6.5, 0, TAU); c.fill(); c.fillStyle = '#2a3034'; c.beginPath(); c.arc(0, 126, 3, 0, TAU); c.fill();
    // depósito: 24 barras que crecen y cifra
    const f = Math.max(0, Math.min(1, h.fuel / h.tank)); for (let i = 0; i < 24; i++) { const on = i < f * 24, x = -344 + i * 7.4, hh = 12 + i * 1.35; c.fillStyle = !on ? 'rgba(236,230,216,.09)' : i < 5 ? (blink ? RED : '#c8462f') : h.turbo ? '#ffffff' : sig; c.fillRect(x, 174 - hh, 5, hh); } this.digits(String(Math.ceil(h.fuel)).padStart(3, ' '), -172, 86, 34, blink ? RED : BONE);
    c.font = '700 13px "Bahnschrift","Segoe UI",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = h.turbo ? '#ffffff' : 'rgba(236,230,216,.13)'; c.fillText(L.holo.turbo, -343, 96);
    // rebote: el aro se enciende en el instante bueno; al lado, la cadena
    const R = 34, X = 212, Y = 130; c.lineWidth = 7; c.strokeStyle = 'rgba(236,230,216,.1)'; c.beginPath(); c.arc(X, Y, R, 0, TAU); c.stroke(); if (h.q > 0.02) { c.strokeStyle = h.q > 0.75 ? '#c8ffdf' : sig; c.globalAlpha = 0.35 + 0.65 * h.q; c.beginPath(); c.arc(X, Y, R, -Math.PI / 2, -Math.PI / 2 + TAU * h.q); c.stroke(); c.beginPath(); c.arc(X, Y, 22 * h.q, 0, TAU); c.fillStyle = c.strokeStyle; c.fill(); c.globalAlpha = 1; }
    const hot = this.pop > 0; this.digits(String(Math.min(99, h.chain)).padStart(2, ' '), 342, 104 - this.pop * 3, 50 + this.pop * 6, h.chain ? (hot ? '#ffffff' : sig) : 'rgba(236,230,216,.2)');
    // escudo y gravedad
    for (let i = 0; i < 3; i++) { const on = i < h.shield; c.fillStyle = on ? (h.shield === 1 ? RED : h.shield > 3 ? '#7fdcff' : '#9fe8bf') : 'rgba(236,230,216,.09)'; const x = -540 + i * 54; c.beginPath(); c.moveTo(x + 8, 101); c.lineTo(x + 48, 101); c.lineTo(x + 40, 123); c.lineTo(x, 123); c.fill(); } this.digits(String(Math.round(h.g * 10)), -450, 154, 22, BONE); c.fillStyle = 'rgba(236,230,216,.14)'; c.fillRect(-442, 162, 58, 6); c.fillStyle = sig; c.fillRect(-442, 162, 58 * Math.min(1, h.g / 60), 6);
    // tiempo y diferencia con el fantasma
    const z = Math.max(0, h.time), m = Math.floor(z / 60), T = `${m}:${(z % 60).toFixed(2).padStart(5, '0')}`; this.digits(T, 546, 99, 26, BONE); if (h.delta !== undefined) { this.digits(`${h.delta < 0 ? '-' : ' '}${Math.abs(h.delta).toFixed(2)}`, 540, 154, 22, h.delta < 0 ? '#9fe8bf' : sig); }
    if (h.shield < 3) this.crack(262, 118, 1, 150, 364, 70, 200); if (h.shield < 2) { this.crack(-205, 96, 7, -366, -150, 70, 200); this.crack(24, 74, 13, -78, 78, 40, 190); }
    // reflejo del cristal
    c.globalAlpha = 0.07; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-18, 92, 44, 26, -0.35, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
}
