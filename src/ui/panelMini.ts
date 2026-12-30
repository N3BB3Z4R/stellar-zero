// Panel compacto: tres grupos de chatarra y vidrio atornillados al marco de la pantalla, con la pista a la vista entre ellos.
// Izquierda, chasis de amplificador: ampollas (una por placa de escudo), su tanto por ciento y válvulas (carga). Centro, tres tubos Nixie en su jaula. Derecha, hora en VFD, fantasma en LCD y monitor. Al encadenar asoma el ojo mágico del rebote.
// Medidas en unidades de 1/900 del alto. Lo quieto se pinta al cambiar de tamaño o de mundo; en carrera, solo lienzos pequeños, giros y opacidad.
import './panelMini.css';
import { L } from './i18n.ts';
import type { CabinState, Cockpit } from './cabina.ts';
import { ACERO, BLANCO, cable, caja, chapa, Cifras, cinta, cristal, perno, raja, ROJO, soldadura, TAU, tubo, via } from './chatarra.ts';
import type { C2, Luz, P } from './chatarra.ts';
import { SIGNALS } from './senales.ts';
import { WORLDS } from '../render/worlds.ts';
import type { WorldLook } from '../render/worlds.ts';
import { Ampolla, Columna, fondo, lcd, Nixie, Ojo, Valvula, vfd } from './vidrios.ts';

/** Lo que `ui.ts` usa de un panel. Si `Cockpit` gana algo público, el compilador lo pide también aquí. */
export type Panel = Pick<Cockpit, keyof Cockpit>;
/** `luz`: sol y fuego por cada lado (izquierda, derecha), de `luzCabina`. `temblor`: el ajuste de vibración. */
type Estado = CabinState & { luz?: readonly number[]; temblor?: number };

/** Hueco del monitor trasero dentro de su grupo: izquierda, arriba, ancho y alto. Lo pinta la gráfica por debajo (`rearview.ts`). */
const MON = [240, 66, 182, 138] as const;
/** Lo que cada grupo se mete por debajo del borde de la pantalla, para que al temblar no asome el final. */
const FUERA = 14;
const VMAX = 140, HUESO = '#fff1d8', LLAMA = '#ff8f2e', ROTO = '#ff3b24';
/** Válvulas del depósito y a partir de qué velocidad hace falta turbo. */
const NV = 8, VT = 85;
const rgb = (n: number) => [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
/** La chapa se pinta con la luz de su mundo: el sol por su lado, la sombra del color del cielo y todo más oscuro donde es de noche. */
function luzDe(w: WorldLook): Luz {
  const f = rgb(w.fog), z = rgb(w.zenith), s = rgb(w.sunCol), c = f.map((v, i) => v * 0.65 + z[i]! * 0.35), y = (c[0]! * 0.3 + c[1]! * 0.55 + c[2]! * 0.15) / 255, k = 255 / Math.max(...c), t = 0.64 + 0.24 * Math.min(1, y * 2);
  return { cielo: c.map((v) => Math.min(255, v * Math.min(k, 1.7)) | 0).join(), sol: s.join(), lado: w.sun[0] < 0 ? -1 : 1, umbria: `rgb(${c.map((v) => ((v * k * 0.36 + 255 * 0.64) * t) | 0).join()})`, noche: limita(0.3 - y, 0.2) };
}
const limita = (v: number, m: number) => Math.min(m, Math.max(-m, v));

/** Lienzo colocado en unidades dentro de su grupo. Se repinta solo si cambia su clave. */
class Hoja {
  k = document.createElement('canvas'); c: C2; x: number; y: number; w: number; h: number; private last = '';
  constructor(padre: Element, clase: string, x: number, y: number, w: number, h: number) { this.k.className = clase; this.c = this.k.getContext('2d')!; this.x = x; this.y = y; this.w = w; this.h = h; padre.appendChild(this.k); }
  mide(U: number, r: number): void { const { k, x, y, w, h } = this; k.style.left = `${x * U}px`; k.style.top = `${y * U}px`; k.style.width = `${w * U}px`; k.style.height = `${h * U}px`; k.width = Math.round(w * U * r); k.height = Math.round(h * U * r); this.c.setTransform(U * r, 0, 0, U * r, 0, 0); this.last = ''; }
  limpia(): C2 { this.c.clearRect(0, 0, this.w + 1, this.h + 1); return this.c; }
  toca(clave: string): boolean { if (clave === this.last) return false; this.last = clave; this.limpia(); return true; }
}
/** Un puñado de aparatos sobre la misma chapa: tiembla por su cuenta, como lo que va mal atornillado. */
class Grupo {
  el = document.createElement('div'); base: Hoja; w: number; h: number; x = 0; y = 0; vx = 0; vy = 0;
  constructor(padre: Element, clase: string, w: number, h: number) { this.el.className = clase; this.w = w; this.h = h; this.base = new Hoja(this.el, '', 0, 0, w, h); padre.appendChild(this.el); }
}

export class PanelMini implements Panel {
  /** La brújula de arriba ya enseña el recorrido, los puntos y la caída: aquí solo se guardan. */
  marks: number[] = []; got = 0; death?: number;
  el = document.createElement('div'); /** `mal`: golpe reciente, de 0 a 1; el monitor pierde el sincronismo. */ mirror: { x: number; y: number; w: number; h: number; mal?: number } | null = null;
  private izq: Grupo; private cen: Grupo; private der: Grupo; private reb: Grupo; private todos: Grupo[]; private hojas: Hoja[]; private fuegos: Hoja[];
  private escudos: Hoja; private pct: Hoja; private valvulas: Hoja; private carga: Hoja; private faro: Hoja; private vel: Hoja; private colI: Hoja; private colD: Hoja; private tiempo: Hoja; private fan: Hoja; private fanC: Hoja; private ojo: Hoja; private cad: Hoja; private brV: Hoja; private brA: Hoja; private r1: Hoja; private r2: Hoja; private r3: Hoja; private lazo1: Hoja; private lazo2: Hoja; private cabo: Hoja; private cabo2: Hoja;
  private U = 0; private S = 0; private W = 0; private H = 0; private sig = SIGNALS[0]!; private look: WorldLook = WORLDS[0]!; private fuego: readonly number[] = [1, 0.42, 0.1]; private sucio = true; private cif!: { esc: Cifras; escA: Cifras; escR: Cifras; carga: Cifras; cargaR: Cifras; hora: Cifras; lcd: Cifras }; private ap!: { nix: Nixie; nixC: Nixie; val: Valvula; amp: Ampolla; ojo: Ojo; col: Columna };
  private t = 0; private sh0 = 0; private vx0 = 0; private vy0 = 0; private ndl = 0; private chain = 0; private pop = 0; private queda = 0; private sale = 0; private saleV = 0; private p1 = 0; private p1v = 0; private p2 = 0; private p2v = 0; private chispa = 0; private tOjo = 0; private lcdV = ''; private lcdP = ''; private lcdT = 0;
  constructor(parent: Element) {
    this.el.className = 'mini'; parent.appendChild(this.el); const G = (c: string, w: number, h: number) => new Grupo(this.el, c, w, h), h = (g: Grupo, c: string, x: number, y: number, w: number, a: number) => new Hoja(g.el, c, x, y, w, a);
    // los cables van detrás de las chapas, así que se cuelgan antes
    this.izq = G('izq', 384, 166); this.reb = G('reb', 170, 132); this.cen = G('cen', 216, 120); this.der = G('der', 456, 240); this.todos = [this.izq, this.cen, this.der, this.reb]; this.fuegos = this.todos.map((g) => h(g, 'fuego', 0, 0, g.w, g.h));
    this.lazo1 = h(this.izq, 'cable', 314, 50, 68, 84); this.cabo = h(this.izq, 'cable', 326, 100, 60, 66); this.lazo2 = h(this.der, 'cable', 52, 82, 190, 76); this.cabo2 = h(this.der, 'cable', 8, 172, 50, 68); for (const k of [this.lazo1, this.cabo]) this.izq.el.prepend(k.k); for (const k of [this.lazo2, this.cabo2]) this.der.el.prepend(k.k);
    this.brA = h(this.izq, 'brillo', 0, 62, 140, 60); this.brV = h(this.izq, 'brillo', 112, 62, 214, 60); this.escudos = h(this.izq, '', 12, 14, 118, 74); this.pct = h(this.izq, '', 18, 107, 96, 36); this.valvulas = h(this.izq, '', 128, 26, 180, 62); this.carga = h(this.izq, '', 134, 100, 104, 42); this.faro = h(this.izq, '', 252, 104, 44, 44); this.r2 = h(this.izq, 'raja', 134, 100, 104, 42);
    this.colI = h(this.cen, '', 26, 16, 18, 78); this.colD = h(this.cen, '', 172, 16, 18, 78); this.vel = h(this.cen, '', 45, 8, 126, 88); this.r1 = h(this.cen, 'raja', 45, 8, 126, 88);
    this.tiempo = h(this.der, '', 54, 170, 162, 46); this.fan = h(this.der, 'fan', 106, 104, 122, 58); this.fanC = h(this.der, 'fan', 122, 115, 96, 32); this.r3 = h(this.der, 'raja', MON[0], MON[1], MON[2], MON[3]);
    this.ojo = h(this.reb, '', 14, 18, 64, 64); this.cad = h(this.reb, '', 86, 20, 68, 68);
    this.hojas = [...this.todos.map((g) => g.base), ...this.fuegos, this.lazo1, this.cabo, this.lazo2, this.cabo2, this.brA, this.brV, this.escudos, this.pct, this.valvulas, this.carga, this.faro, this.r2, this.colI, this.colD, this.vel, this.r1, this.tiempo, this.fan, this.fanC, this.r3, this.ojo, this.cad];
    new ResizeObserver(() => this.mide()).observe(this.el);
  }
  /** El color del mundo llega antes de cada nivel: se repinta en el primer `set`, con la pantalla aún en negro. */
  theme(sig: string): void { if (sig !== this.sig) { this.sig = sig; this.look = WORLDS[SIGNALS.indexOf(sig)] ?? WORLDS[0]!; this.sucio = true; } }
  /** Luz exacta del nivel (la hora cambia dentro de un mundo) y color de sus explosiones; se pinta con la pantalla de carga delante. */
  mundo(look: WorldLook, sig: string, fuego: readonly number[]): void { this.look = look; this.sig = sig; this.fuego = fuego; this.sucio = true; if (this.U) this.pinta(); }
  relabel(): void { this.sucio = true; }

  private mide(): void {
    const w = this.el.clientWidth, h = this.el.clientHeight, r = Math.min(devicePixelRatio, 2); if (!w || !h) return; const U = Math.min(h / 900, w / 1180); if (w === this.W && h === this.H && U * r === this.S) return;
    this.W = w; this.H = h; this.U = U; this.S = U * r; this.vidrios();
    for (const g of this.todos) { const s = g.el.style; s.width = `${g.w * U}px`; s.height = `${g.h * U}px`; s.bottom = `${-FUERA * U}px`; } this.izq.el.style.left = this.der.el.style.right = `${-FUERA * U}px`; this.cen.el.style.left = `${w / 2 - (this.cen.w / 2) * U}px`; this.reb.el.style.left = `${w / 2 + 104 * U}px`;
    this.mirror = { x: w - (this.der.w - FUERA - MON[0]) * U, y: h - (this.der.h - FUERA - MON[1]) * U, w: MON[2] * U, h: MON[3] * U }; this.pinta();
  }

  // ───────── lo quieto ─────────
  /** Láminas de vidrios y cifras: solo dependen del tamaño. */
  private vidrios(): void { const S = this.S; this.cif = { esc: new Cifras(27, S, '#e8ebff', '#4660ff'), escA: new Cifras(27, S, HUESO, '#ff9a1f'), escR: new Cifras(27, S, '#ffd9cf', ROTO), carga: new Cifras(32, S, HUESO, LLAMA), cargaR: new Cifras(32, S, '#ffd9cf', ROTO), hora: vfd(32, S), lcd: lcd(20, S) }; this.ap = { nix: new Nixie(41, 84, S), nixC: new Nixie(33, 66, S), val: new Valvula(22, 56, S), amp: new Ampolla(29, 60, S), ojo: new Ojo(29, S), col: new Columna(15, 74, S) }; }
  private pinta(): void {
    this.sucio = false; const L0 = luzDe(this.look); for (const k of this.hojas) k.mide(this.U, this.S / this.U); this.pintaIzq(L0); this.pintaCen(L0); this.pintaDer(L0); this.pintaReb(L0);
    if (L0.noche > 0) for (const k of [...this.todos.map((g) => g.base), this.fan, this.lazo1, this.lazo2, this.cabo, this.cabo2]) { k.c.save(); k.c.globalCompositeOperation = 'source-atop'; k.c.fillStyle = `rgba(4,5,9,${L0.noche.toFixed(2)})`; k.c.fillRect(0, 0, k.w + 1, k.h + 1); k.c.restore(); }
    // lo que da luz propia no se apaga con la noche
    fondo(this.der.base.c, 'vfd', 56, 172, 158, 42); fondo(this.fan.c, 'lcd', 20, 14, 86, 26);
    // la misma chapa bajo un fogonazo: en carrera solo se le sube la opacidad
    const f = this.fuego.map((v) => (Math.min(1, v) ** 0.45 * 255) | 0); this.todos.forEach((g, i) => { const k = this.fuegos[i]!, c = k.c, b = g.base.k, copia = () => c.drawImage(b, 0, 0); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); copia(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.85; copia(); c.globalAlpha = 1; c.globalCompositeOperation = 'multiply'; const q = c.createLinearGradient(0, 0, 0, b.height); q.addColorStop(0, `rgb(${f.join()})`); q.addColorStop(1, `rgb(${f.map((v) => (v * 0.6) | 0).join()})`); c.fillStyle = q; c.fillRect(0, 0, b.width, b.height); c.globalCompositeOperation = 'destination-in'; copia(); c.restore(); });
  }
  private pintaIzq(luz: Luz): void {
    const S = this.S, c = this.izq.base.limpia(), G = L.holo;
    // chasis de amplificador: tapa de acero donde se clavan los vidrios y frente blanco con el canto a franjas
    tubo(c, S, 334, 166, 334, 56, 5.5, [0.55]); chapa(c, S, [[-6, 82], [12, 72], [312, 70], [326, 84], [326, 98], [-6, 98]], ACERO, 19, luz); chapa(c, S, [[-6, 91], [322, 89], [344, 100], [348, 166], [-6, 166]], BLANCO, 8, luz, [[304, 80], [360, 80], [360, 170], [304, 170]]); soldadura(c, 304, 97, 304, 158);
    c.fillStyle = 'rgba(0,0,0,.5)'; for (const [x, r] of [...[0, 1, 2, 3].map((i) => [27.5 + i * 29, 10] as const), ...Array.from({ length: NV }, (_, i) => [139.5 + i * 21.8, 9.5] as const)]) { c.beginPath(); c.ellipse(x, 86, r + 2, 3.4, 0, 0, TAU); c.fill(); }
    cristal(c, 18, 107, 96, 36); c.font = '700 17px "Bahnschrift","Segoe UI",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(214,220,255,.85)'; c.fillText('%', 101, 127);
    cristal(c, 134, 100, 104, 42); cinta(c, G.shield, 66, 101, -0.02); cinta(c, G.fuel, 274, 101, 0.02, '#8d1f12'); cinta(c, G.turbo, 274, 147, -0.02, '#16120f', 7.6); for (const [x, y] of [[8, 100], [126, 108], [314, 104], [330, 144]] as const) perno(c, x, y, 3.8);
    // resplandor de los vidrios sobre la chapa
    for (const [h, x0, x1, col] of [[this.brA, 28, 112, '80,105,255'], [this.brV, 38, 180, '255,120,30']] as const) { const k = h.limpia(); for (let x = x0; x <= x1; x += 12) { const g = k.createRadialGradient(x, 24, 1, x, 24, 36); g.addColorStop(0, `rgba(${col},.17)`); g.addColorStop(1, `rgba(${col},0)`); k.fillStyle = g; k.fillRect(x - 36, 8, 72, 52); } }
    let k = this.lazo1.limpia(); cable(k, S, (d) => { d.moveTo(20, 6); d.bezierCurveTo(54, -4, 70, 50, 28, 78); }, 3); cable(k, S, (d) => { d.moveTo(19, 8); d.bezierCurveTo(44, 6, 54, 48, 24, 74); }, 2.1, '#8e2417');
    k = this.cabo.limpia(); cable(k, S, (d) => { d.moveTo(8, 4); d.bezierCurveTo(36, 0, 32, 18, 33, 34); }, 2.8); this.enchufe(k, 33, 34);
    k = this.r2.limpia(); k.save(); via(k, caja(1, 1, 102, 40, 4)); k.clip(); raja(k, 12, 8, 7, 8); k.restore();
  }
  /** Clavija suelta al final de un cable. */
  private enchufe(c: C2, x: number, y: number): void { const g = c.createLinearGradient(x - 6, 0, x + 6, 0); g.addColorStop(0, '#5b1a10'); g.addColorStop(0.35, '#d5543a'); g.addColorStop(1, '#3c0f08'); c.fillStyle = '#0a0807'; c.fillRect(x - 6.6, y - 1, 13.2, 15); c.fillStyle = g; c.fillRect(x - 5.6, y, 11.2, 13); c.fillStyle = '#c9c0b0'; c.fillRect(x - 3.4, y + 14, 2, 7); c.fillRect(x + 1.4, y + 14, 2, 7); }
  private pintaCen(luz: Luz): void {
    const S = this.S, c = this.cen.base.limpia();
    // jaula de barra doblada: guarda los tubos y deja ver la pista entre ellos
    const barra = (d: (k: C2) => void) => cable(c, S, d, 3.1, luz.noche > 0.1 ? '#6f6960' : '#9a9184'); barra((d) => { d.moveTo(22, 96); d.lineTo(22, 26); d.quadraticCurveTo(22, 5, 44, 5); d.lineTo(172, 5); d.quadraticCurveTo(194, 5, 194, 26); d.lineTo(194, 96); });
    chapa(c, S, [[4, 98], [20, 90], [196, 90], [212, 98], [214, 124], [2, 124]], BLANCO, 15, luz, [[0, 84], [216, 84], [216, 126], [0, 126]]); c.fillStyle = 'rgba(0,0,0,.55)'; for (const x of [35, 66, 108, 150, 181]) { c.beginPath(); c.ellipse(x, 92.5, x === 35 || x === 181 ? 8 : 20, 3, 0, 0, TAU); c.fill(); }
    // marca de turbo junto a cada columna
    const y = 18 + 74 * (0.92 - (VT / VMAX) * 0.86); c.fillStyle = ROTO; via(c, [[17, y - 4], [27, y], [17, y + 4]]); c.fill(); via(c, [[199, y - 4], [189, y], [199, y + 4]]); c.fill(); for (const x of [16, 200]) perno(c, x, 101, 3.6); for (const x of [22, 194]) perno(c, x, 88, 2.6); cinta(c, L.holo.speed, 108, 100, 0, '#16120f', 8.2);
    // raja de arriba abajo por el canto de un tubo, sin cruzar la cifra
    const k = this.r1.limpia(); k.lineJoin = 'round'; for (const [o, col, w] of [[0.8, 'rgba(0,0,0,.7)', 1.5], [0, 'rgba(236,246,250,.85)', 0.8]] as const) { k.strokeStyle = col; k.lineWidth = w; k.beginPath(); for (const p of [[[103, 5], [107, 11], [104, 16], [112, 21], [117, 20], [120, 27], [118, 36], [121, 45], [119, 58]], [[107, 11], [114, 9], [118, 13]], [[112, 21], [108, 25], [100, 23], [95, 26]], [[118, 36], [114, 33]]]) p.forEach(([x, y], i) => (i ? k.lineTo(x! + o, y! + o) : k.moveTo(x! + o, y! + o))); k.stroke(); }
  }
  private pintaDer(luz: Luz): void {
    const S = this.S, c = this.der.base.limpia(), G = L.holo, [x, y, w, h] = MON;
    tubo(c, S, 72, 240, 72, 74, 6.5, [0.3, 0.62]); tubo(c, S, 456, 60, 380, 60, 7, [0.4]); tubo(c, S, 200, 196, 262, 196, 8, []);
    // tiempo: plancha roja con su ventana
    chapa(c, S, [[36, 166], [54, 154], [212, 157], [228, 168], [226, 240], [40, 240]], ROJO, 5, luz); cristal(c, 56, 172, 158, 42); cinta(c, G.time, 82, 159, -0.03); for (const [a, b] of [[45, 176], [45, 214], [196, 162]] as const) perno(c, a, b, 3.8);
    c.fillStyle = '#cfc6b6'; c.fillRect(66, 70, 12, 9); c.fillStyle = '#2c2721'; c.fillRect(66, 77, 12, 3);
    // monitor: caja de tubo blanca, con visera de acero y costado a franjas
    chapa(c, S, [[x - 26, y - 14], [x - 12, y - 24], [x + w + 4, y - 26], [x + w + 36, y - 16], [x + w + 36, 244], [x - 20, 244], [x - 27, y + h + 4]], BLANCO, 12, luz, [[x - 34, y + h + 9], [x + w + 40, y + h + 9], [x + w + 40, 250], [x - 34, 250]]); soldadura(c, x - 20, y + 30, x - 20, y + 104);
    c.fillStyle = 'rgba(0,0,0,.6)'; via(c, caja(x - 9, y - 7, w + 18, h + 18, 13)); c.fill(); let g = c.createLinearGradient(0, y - 8, 0, y + h + 8); g.addColorStop(0, '#080706'); g.addColorStop(0.85, '#231f1a'); g.addColorStop(1, '#5e564b'); c.fillStyle = g; via(c, caja(x - 8, y - 8, w + 16, h + 16, 13)); c.fill();
    const v = caja(x, y, w, h, 9); c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; via(c, v); c.fill(); c.restore();
    c.save(); via(c, v); c.clip(); g = c.createLinearGradient(0, y, 0, y + 26); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x, y, w, 26); c.fillStyle = 'rgba(255,255,255,.06)'; via(c, [[x + 8, y], [x + 74, y], [x + 26, y + h], [x - 40, y + h]]); c.fill(); c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,.2)'; via(c, v, 0, -0.8); c.stroke(); c.restore();
    chapa(c, S, [[x - 18, y - 17], [x + w + 10, y - 21], [x + w + 16, y - 6], [x - 22, y - 2]], ACERO, 19, luz); for (const [a, b] of [[x - 8, y - 10], [x + w + 4, y - 13], [x - 17, y + h - 4], [x + w + 14, y + 40]] as const) perno(c, a, b, 3.8); cinta(c, L.hud.rear, x + w / 2, y + h + 9, 0.012, '#16120f', 8.6);
    // fantasma: chapita con bisagra que solo está si hay contra quién correr
    let k = this.fan.limpia(); chapa(k, S, [[6, 6], [112, 4], [116, 46], [9, 50]], BLANCO, 27, luz); cristal(k, 20, 14, 86, 26); cinta(k, G.rival, 38, 7, -0.04, '#8d1f12', 7.8); perno(k, 12.5, 28, 2.6); perno(k, 108, 8, 2.6);
    k = this.lazo2.limpia(); cable(k, S, (d) => { d.moveTo(20, -2); d.bezierCurveTo(52, 34, 128, 40, 186, -2); }, 3.4); cable(k, S, (d) => { d.moveTo(20, 0); d.bezierCurveTo(44, 58, 134, 62, 186, 4); }, 2.4, '#b17d12');
    k = this.cabo2.limpia(); cable(k, S, (d) => { d.moveTo(46, 3); d.bezierCurveTo(18, 0, 22, 20, 21, 34); }, 2.8, '#8e2417'); this.enchufe(k, 21, 34);
    k = this.r3.limpia(); k.save(); via(k, caja(0, 0, w, h, 9)); k.clip(); raja(k, w * 0.74, h * 0.7, 5, 22); k.restore();
  }
  private pintaReb(luz: Luz): void {
    const S = this.S, c = this.reb.base.limpia(); tubo(c, S, 38, 132, 38, 90, 5.5, []); tubo(c, S, 128, 132, 128, 100, 5.5, []); chapa(c, S, [[78, 82], [92, 74], [154, 74], [164, 84], [160, 112], [148, 118], [14, 118], [8, 100], [24, 82]], BLANCO, 33, luz, [[0, 104], [170, 104], [170, 122], [0, 122]]);
    const o: [number, number][] = []; for (let i = 0; i < 10; i++) o.push([46 + Math.cos((i + 0.5) * TAU / 10) * 37, 50 + Math.sin((i + 0.5) * TAU / 10) * 37]); chapa(c, S, o, ACERO, 41, luz); for (const a of [0.12, 0.38, 0.62, 0.88]) perno(c, 46 + Math.cos(a * TAU) * 33, 50 + Math.sin(a * TAU) * 33, 2.3); cinta(c, L.holo.chain, 122, 97, -0.02, '#8d1f12', 8.8); perno(c, 88, 86, 2.8); perno(c, 154, 86, 2.8);
  }

  // ───────── lo que se mueve ─────────
  set(h: Estado, dt: number): void {
    if (!this.U) return; if (this.sucio) this.pinta(); const U = this.U, d = Math.min(dt, 0.04), t = (this.t += dt), golpe = !h.air && this.vy0 < -9 ? Math.min(9, -this.vy0 * 0.35) : 0, dano = h.shield < this.sh0; this.vy0 = h.air ? h.vy : 0; this.sh0 = h.shield;
    // cada grupo es un muelle distinto; no pasan de 6 píxeles, que es lo que la imagen del monitor sobra por debajo del marco
    if (dano) this.chispa = 1; this.chispa = Math.max(0, this.chispa - dt * 2.4); if (this.mirror) this.mirror.mal = dano ? 0.9 : Math.max(golpe > 7 ? 0.5 : 0, (this.mirror.mal ?? 0) - dt * 4); const te = Math.min(1.2, (h.temblor ?? 0.7) / 0.7), vib = Math.min(1, h.speed / 130) * (h.turbo ? 1 : 0.35) * te;
    for (let i = 0; i < 4; i++) { const g = this.todos[i]!, k = 330 + i * 80, a = 15 + i * 2; if (golpe) g.vy += golpe * (30 + i * 5) * te; if (dano) { g.vx += (i % 2 ? -1 : 1) * 260 * te; g.vy += 170 * te; } g.vx += ((-h.vx * 0.16 - g.x) * k - g.vx * a) * d; g.vy += ((-h.vy * 0.06 - g.y) * k - g.vy * a) * d; g.x = limita(g.x + g.vx * d, 6); g.y = limita(g.y + g.vy * d, 6); }
    for (let i = 0; i < 3; i++) { const g = this.todos[i]!; g.el.style.transform = `translate3d(${(g.x + Math.sin(t * 71 + i * 2) * vib * 0.8).toFixed(2)}px,${(g.y + Math.sin(t * 83 + i) * vib * 0.8).toFixed(2)}px,0) rotate(${(g.x * 0.05).toFixed(3)}deg)`; }
    // cables: dos péndulos empujados por la nave; la capa se inclina desde arriba, así las puntas no se sueltan
    const ax = dt > 0 ? limita((h.vx - this.vx0) / dt, 160) : 0; this.vx0 = h.vx; if (golpe || dano) { this.p1v += (golpe + (dano ? 14 : 0)) * 11; this.p2v -= (golpe + (dano ? 14 : 0)) * 14; } this.p1v -= (this.p1 * 60 + this.p1v * 2.6 + ax * 9) * d; this.p2v -= (this.p2 * 104 + this.p2v * 3.4 + ax * 12) * d; this.p1 = limita(this.p1 + this.p1v * d, 34); this.p2 = limita(this.p2 + this.p2v * d, 34); const aire = Math.sin(t * 9.1) * vib * 2.2;
    this.lazo1.k.style.transform = `skewX(${(this.p1 + aire).toFixed(2)}deg)`; this.lazo2.k.style.transform = `skewX(${(this.p1 * 0.8 - aire).toFixed(2)}deg)`; this.cabo.k.style.transform = `rotate(${(-this.p2 - aire).toFixed(2)}deg)`; this.cabo2.k.style.transform = `rotate(${(-this.p2 * 0.9 + aire).toFixed(2)}deg)`;
    if (h.luz) { const [, , a = 0, b = 0] = h.luz, F = this.fuegos; F[0]!.k.style.opacity = Math.min(1, a + b * 0.3).toFixed(2); F[1]!.k.style.opacity = F[3]!.k.style.opacity = Math.min(1, Math.max(a, b) * 0.8).toFixed(2); F[2]!.k.style.opacity = Math.min(1, b + a * 0.3).toFixed(2); }
    this.ndl += (h.speed - this.ndl) * (1 - Math.exp(-14 * dt)); this.pintaVivo(h, t); this.rebote(h, dt, d);
    this.r1.k.classList.toggle('si', h.shield < 75); this.r2.k.classList.toggle('si', h.shield < 50); this.r3.k.classList.toggle('si', h.shield < 25);
  }
  private pintaVivo(h: Estado, t: number): void {
    const { nix, val, amp, col } = this.ap, f = Math.min(1, Math.max(0, h.fuel / h.tank)), justa = f < 0.2, pulso = Math.round((0.6 + 0.4 * Math.sin(t * 9)) * 8) / 8, late = Math.round((0.5 + 0.5 * Math.sin(t * 2.4)) * 6) / 6, sh = Math.round(h.shield), ll = Math.floor(sh / 25), sola = sh <= 25 ? (t % 0.6 < 0.36 ? 1 : 0.4) : 1, rota = Math.round(this.chispa * 6) / 6;
    if (this.escudos.toca(`${sh},${late},${sola},${rota}`)) for (let i = 0; i < 4; i++) { const x = 1 + i * 29, c = this.escudos.c, q = sh / 25 - i; amp.pon(c, q <= 0 ? 'rota' : ll < 2 ? 'ambar' : 'azul', late, x, 13, q >= 1 ? sola : 0.25 + 0.6 * q); if (rota && i === ll) amp.chispa(c, rota, x, 8); }
    if (this.pct.toca(`${sh},${sola}`)) { const c = this.pct.c; c.globalAlpha = sola; (sh <= 0 ? this.cif.escR : sh <= 25 ? this.cif.escA : this.cif.esc).pon(c, String(sh), 71, 5); c.globalAlpha = 1; }
    const n = Math.ceil(f * NV * 8) / 8, av = justa ? pulso : 1; if (this.valvulas.toca(`${n},${av},${h.turbo}`)) for (let i = 0; i < NV; i++) { const k = Math.min(1, Math.max(0, n - i)); val.pon(this.valvulas.c, h.turbo ? 'blanca' : i < 2 ? 'roja' : 'naranja', k * (i < 2 ? av : 1), i * 21.8 + 0.5, 4); }
    const cg = Math.ceil(h.fuel); if (this.carga.toca(`${cg},${justa}`)) (justa ? this.cif.cargaR : this.cif.carga).pon(this.carga.c, String(cg).padStart(3, ' '), 98, 5);
    if (this.faro.toca(h.turbo ? '1' : '0')) { const c = this.faro.c, on = h.turbo; let g = c.createRadialGradient(22, 22, 8, 22, 22, 13); g.addColorStop(0, '#2a251f'); g.addColorStop(0.5, '#d6ccba'); g.addColorStop(1, '#39332c'); c.fillStyle = g; c.beginPath(); c.arc(22, 22, 12.5, 0, TAU); c.fill(); c.save(); if (on) { c.shadowColor = '#ff6a1f'; c.shadowBlur = 16 * this.S; } g = c.createRadialGradient(20, 19, 1, 22, 22, 9); g.addColorStop(0, on ? '#ffffff' : '#a8543c'); g.addColorStop(0.5, on ? '#ffc257' : '#5a2013'); g.addColorStop(1, on ? '#f0480e' : '#230c07'); c.fillStyle = g; c.beginPath(); c.arc(22, 22, 8.6, 0, TAU); c.fill(); if (on) c.fill(); c.restore(); c.strokeStyle = 'rgba(255,240,220,.28)'; c.lineWidth = 0.7; c.beginPath(); for (let a = 0; a < 6; a++) { c.moveTo(22, 22); c.lineTo(22 + Math.cos(a * TAU / 6) * 8.6, 22 + Math.sin(a * TAU / 6) * 8.6); } c.stroke(); }
    this.brV.k.style.opacity = ((0.12 + 0.88 * f) * (justa ? av : 1)).toFixed(2); this.brA.k.style.opacity = (Math.min(4, ll) / 4 * 0.85 * sola).toFixed(2);
    const kmh = Math.round(h.speed * 6); if (this.vel.toca(`${kmh}`)) nix.numero(this.vel.c, kmh, 3, 1.5, 2); const v = Math.round((Math.min(VMAX, this.ndl) / VMAX) * 90) / 90, tb = h.turbo; if (this.colI.toca(`${v},${tb}`)) { col.pon(this.colI.c, v, tb, 1.5, 2); this.colD.limpia(); col.pon(this.colD.c, v, tb, 1.5, 2); }
    const z = Math.max(0, h.time), m = Math.floor(z / 60); this.cif.hora.pon(this.tiempo.limpia(), `${m}:${(z % 60).toFixed(2).padStart(5, '0')}`, 156, 7);
    // LCD perezosa: la cifra anterior tarda un cuarto de segundo en irse, y hay un segmento flojo
    const de = h.delta, hay = de !== undefined; this.fan.k.classList.toggle('si', hay); this.fanC.k.classList.toggle('si', hay); if (hay && t - this.lcdT > 0.1) { const s = `${de < 0 ? '-' : ' '}${Math.min(99.99, Math.abs(de)).toFixed(2)}`; if (s !== this.lcdV) { this.lcdP = this.lcdV; this.lcdV = s; this.lcdT = t; } }
    if (hay) { const r = this.lcdP ? Math.max(0, Math.ceil((1 - (t - this.lcdT) / 0.26) * 3)) : 0, c = this.fanC.c; if (this.fanC.toca(`${this.lcdV},${r}`)) { if (r) { c.globalAlpha = r * 0.13; this.cif.lcd.pon(c, this.lcdP, 89, 6); c.globalAlpha = 1; } this.cif.lcd.pon(c, this.lcdV, 89, 6); c.fillStyle = 'rgba(240,166,58,.5)'; c.fillRect(61, 6, 2.6, 9); } }
  }
  /** Contador de rebote: asoma por el borde de abajo con el primer salto encadenado y se esconde al perder la cadena. */
  private rebote(h: Estado, dt: number, d: number): void {
    if (h.chain > this.chain) this.pop = 1; if (h.chain) this.queda = 0.7; else this.queda -= dt; const perdida = !h.chain; if (h.chain) this.chain = h.chain; this.pop = Math.max(0, this.pop - dt * 3.4);
    const ver = this.queda > 0; if (!ver) this.chain = 0; this.saleV += (((ver ? 1 : 0) - this.sale) * 260 - this.saleV * 19) * d; this.sale += this.saleV * d; const s = this.reb.el.style, g = this.reb; if (!ver && this.sale < 0.02) { this.sale = this.saleV = 0; if (s.visibility !== 'hidden') s.visibility = 'hidden'; return; } if (s.visibility !== 'visible') s.visibility = 'visible';
    s.transform = `translate3d(${g.x.toFixed(2)}px,${(g.y + (1 - this.sale) * 124 * this.U).toFixed(2)}px,0) rotate(${((1 - this.sale) * 14 + this.pop * -4 + g.x * 0.2).toFixed(2)}deg) scale(${(1 + this.pop * 0.12).toFixed(3)})`;
    if (this.cad.toca(`${this.chain}`)) this.ap.nixC.numero(this.cad.c, Math.min(99, this.chain), 2, 1, 1); this.cad.k.style.opacity = perdida ? '.45' : '1';
    const q = h.chain ? h.q : 0; if (this.t - this.tOjo > 0.032) { this.tOjo = this.t; if (this.ojo.toca(`${this.ap.ojo.paso(q)}`)) this.ap.ojo.pon(this.ojo.c, q, 1, 1); }
  }
}
