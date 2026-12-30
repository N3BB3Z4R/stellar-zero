// Panel de mando: chapa y cristales quietos, dos luces por lado que solo cambian de opacidad, y cada instrumento en su propio lienzo pequeño. Medidas en unidades de 1/200 del alto.
import { L } from './i18n.ts';
import type { WorldLook } from '../render/worlds.ts';
import { copia, escribe, filamentos, floja, fosforo, type Lamina, lamina, nixies, ojo, pantalla, puntos, tramos } from './valvulas.ts';
import type { Orden } from './osc-obrero.ts';
import { type C2, type Capa, CAPAS, CEJA, encaja, esquina, lisa, monitor, TAU, VENT } from './chapa.ts';

/** `luz`: sol por la izquierda y por la derecha, y fogonazos por la izquierda y por la derecha, de 0 a 1. `temblor`: ajuste de quien juega. */
export interface CabinState { speed: number; thr: number; fuel: number; tank: number; shield: number; progress: number; ghost?: number; chain: number; q: number; time: number; delta?: number; turbo: boolean; g: number; vx: number; vy: number; air: boolean; luz?: readonly number[]; temblor?: number }
type Color = [number, number, number];
const BONE = '#ece6d8', RED = '#ff3b24', AZUL = '#8fa2ff', AMBAR = '#ffb02e', A0 = Math.PI * 0.8, SW = Math.PI * 1.4, VMAX = 140;
const rgb = (h: number): Color => [(h >> 16) & 255, (h >> 8) & 255, h & 255], mez = (a: Color, b: Color, k: number): Color => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** El mismo matiz, con el canal más alto en `l` (0 a 1). */
const lleva = (c: Color, l: number, sat = 0.8) => { const g = (c[0] + c[1] + c[2]) / 3, v = c.map((x) => g + (x - g) * sat), m = Math.max(...v, 1), f = (x: number) => Math.round((x / m) * 255 * l); return `rgb(${f(v[0]!)},${f(v[1]!)},${f(v[2]!)})`; };
/** Columnas de la matriz de progreso y centro vertical de una ventana. */
const NP = 117, deY = (v: readonly number[]) => v[1]! + v[3]! / 2;
/** Lienzo de cada instrumento: algo más que su ventana. */
const SITIO = { ruta: [-242, 183, 484, 19], esfera: [-80, 46, 160, 160], carga: [-354, 76, 194, 108], rebote: [160, 76, 194, 108], escudo: [-554, 90, 180, 44], grav: [-554, 146, 180, 38], tiempo: [374, 90, 180, 44], rival: [374, 146, 180, 38] } as const;
type Sitio = keyof typeof SITIO; const SITIOS = Object.keys(SITIO) as Sitio[];
/** Rajas: instrumento, centro del golpe, semilla y cristal que ocupan (x0, x1, y0, y1). La primera, donde menos falta hace leer. */
const RAJA = [['rebote', 262, 118, 1, 162, 352, 78, 182], ['carga', -316, 134, 7, -352, -162, 78, 182], ['esfera', 24, 74, 13, -72, 72, 54, 182]] as const;
/** Juntas por las que saltan chispas. */
const JUNTAS = [[-364, 78], [364, 78], [-562, 94], [562, 94], [-152, 76], [152, 76]] as const, NB = 28;

export class Cockpit {
  /** Marcas de sección y punto de la última caída, de 0 a 1. */
  marks: number[] = []; got = 0; death?: number;
  el = document.createElement('div');
  /** Hueco del monitor trasero, en píxeles de la ventana. Lo pinta la gráfica por debajo; aquí solo va el marco. */
  mirror: { x: number; y: number; w: number; h: number; /** Golpe reciente: la imagen pierde el sincronismo. */ mal?: number } | null = null;
  private mx = 0; private my = 0; private mr = 0; private W = 0; private H = 0; private u = 1; private r = 1; private sig = '#ff7a59'; private look?: WorldLook; private fuego: readonly number[] = [9, 4, 1.4];
  /** Capas grandes: chapa, sol por cada lado, fuego por cada lado y cristales. En carrera solo se les toca la opacidad. */
  private capa = {} as Record<'base' | 'izq' | 'der' | 'fizq' | 'fder' | 'brillo' | 'cristal', HTMLCanvasElement>; private osc = document.createElement('canvas'); private hilo = new Worker(new URL('./osc-obrero.ts', import.meta.url), { type: 'module' }); private to = 0; private par = false; private nieve = 0; private lam = {} as { nv: Lamina; nc: Lamina; fil: Lamina; fos: Lamina; vfd: Lamina; lcd: Lamina; hueso: Lamina; rojo: Lamina; esc: Lamina; amb: Lamina; pct: Lamina; seg: Lamina; tur: Lamina; puntos: Lamina[] };
  private pz = {} as Record<Sitio, { k: HTMLCanvasElement; c: C2; key: string }>; private aguja = document.createElement('canvas'); private rajas: HTMLCanvasElement[] = []; private chis = document.createElement('canvas'); private ov = new Map<HTMLElement, number>();
  private fich?: Record<Capa, HTMLImageElement>; private nk = ''; private sucia = true; private tm = 0;
  private sx = 0; private sy = 0; private ax = 0; private ay = 0; private vy0 = 0; private pop = 0; private chain = 0; private t = 0; private ndl = 0; private nv = 0; private sh0 = 0; private rota = -9; private f0 = 0; private blink = false;
  private brasas = Array.from({ length: NB }, () => [0, 0, 0, 0, 0, 1]); private vivas = 0;
  constructor(parent: Element) {
    this.el.className = 'cabina'; const pon = (c: string) => { const k = c === 'aguja' ? this.aguja : c === 'osc' ? this.osc : c === 'chispas' ? this.chis : document.createElement('canvas'); k.className = c; this.el.append(k); return k; };
    for (const n of ['base', 'izq', 'der', 'fizq', 'fder', 'brillo'] as const) this.capa[n] = pon(n); { const k = pon('osc').transferControlToOffscreen(); this.hilo.postMessage({ k } satisfies Orden, [k]); } for (const n of SITIOS) { const k = pon('pieza'); this.pz[n] = { k, c: k.getContext('2d')!, key: '' }; }
    pon('aguja'); for (const _ of RAJA) this.rajas.push(pon('raja')); this.capa.cristal = pon('cristal'); pon('chispas'); parent.appendChild(this.el);
    new ResizeObserver(() => { clearTimeout(this.tm); if (!this.el.clientWidth) return; if (this.nk && this.nk !== this.mide().join()) this.tm = window.setTimeout(() => this.resize(), 120); else this.resize(); }).observe(this.el); void this.trae();
  }
  /** Color de señal del mundo. En los menús solo se apunta: se pinta al cargar el nivel. */
  theme(sig: string) { if (sig === this.sig) return; this.sig = sig; this.sucia = true; }
  /** Luz del nivel: tiñe las capas una sola vez, con la pantalla de carga delante. */
  mundo(look: WorldLook, sig: string, fuego: readonly number[]) { this.look = look; this.sig = sig; this.fuego = fuego; this.sucia = true; this.resize(); }
  relabel() { this.sucia = true; if (this.el.clientWidth) this.resize(); }
  /** Las capas de la carcasa, ya descomprimidas. Si alguna falla, queda la plancha lisa. */
  private async trae() { try { this.fich = Object.fromEntries(await Promise.all(CAPAS.map(async (n) => { const i = new Image(); i.src = `${import.meta.env.BASE_URL}ui/panel_${n}.webp`; await i.decode(); return [n, i]; }))) as Record<Capa, HTMLImageElement>; this.sucia = true; if (this.el.clientWidth || this.look) this.resize(); } catch { /* sin carcasa */ } }
  /** Tamaño en píxeles, también con la cabina oculta (la misma cuenta que `ui.css`). */
  private mide(): [number, number, number] { const r = Math.min(devicePixelRatio, 2), w = this.el.clientWidth || innerWidth + 60, h = this.el.clientHeight || Math.max(120, Math.min(innerHeight * 0.23, innerWidth * 0.34)); return [Math.round(w * r), Math.round(h * r), r]; }
  private resize() {
    const [W, H, r] = this.mide(); if (!W || !H) return; const u = (H - 20 * r) / 200, e = W / u / 2, nk = [W, H, r].join(), ve = this.el.clientWidth > 0; this.W = W; this.H = H; this.r = r; this.u = u;
    const m = monitor(e), x0 = ve ? this.el.offsetLeft : -30, y0 = ve ? this.el.offsetTop : innerHeight + 14 - H / r; this.mirror = m ? { x: x0 + (W / 2 + m[0] * u) / r, y: y0 + (m[1] * u) / r, w: (m[2] * u) / r, h: (m[3] * u) / r } : null; this.mr = m ? ((m[0] + m[2] / 2) * u) / r : 0; this.mx = this.mirror?.x ?? 0; this.my = this.mirror?.y ?? 0;
    if (nk === this.nk && !this.sucia) return; this.nk = nk; this.sucia = false; this.pinta(e);
  }
  private label(c: C2, t: string, x: number, y: number, s = 9.5, al: CanvasTextAlign = 'center', col = 'rgba(236,230,216,.82)') { c.font = `600 ${s}px "Bahnschrift","Segoe UI Variable Display","Segoe UI",sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillText(t.toUpperCase(), x, y + 1); c.fillStyle = col; c.fillText(t.toUpperCase(), x, y); }
  /** Pone un lienzo pequeño en su sitio de la cabina. Devuelve su esquina y su tamaño en píxeles. */
  private situa(k: HTMLCanvasElement, x: number, y: number, w: number, h: number) { const { W, H, u } = this, X = Math.round(W / 2 + x * u), Y = Math.round(y * u), a = Math.round(w * u), b = Math.round(h * u), s = k.style; s.left = `${(X / W) * 100}%`; s.top = `${(Y / H) * 100}%`; s.width = `${(a / W) * 100}%`; s.height = `${(b / H) * 100}%`; return [X, Y, a, b] as const; }
  /** Lo pone en su sitio y lo deja listo para pintar en unidades de la cabina, con el cero en el píxel `m`. */
  private coloca(k: HTMLCanvasElement, x: number, y: number, w: number, h: number, m = this.W / 2) { const u = this.u, [X, Y, a, b] = this.situa(k, x, y, w, h), c = k.getContext('2d')!; k.width = a; k.height = b; c.setTransform(u, 0, 0, u, m - X, -Y); return c; }

  /** Reparte la luz de un lado: fuerte en su esquina y floja en la otra; el fuego, además, baña la chapa cercana aunque le toque sombra. */
  private haz(c: C2, d: string, col: string, e: number) {
    const { width: w, height: h } = c.canvas, fu = d[0] === 'f', de = d.endsWith('der'), s = w / (2 * e), g = c.createLinearGradient(de ? w : 0, 0, de ? 0 : w, 0), a = fu ? 0.16 : 0.45; g.addColorStop(0, '#000'); g.addColorStop(0.45, `rgba(0,0,0,${(1 + a) / 2})`); g.addColorStop(1, `rgba(0,0,0,${a})`); c.globalCompositeOperation = 'destination-in'; c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (fu) { const q = c.createLinearGradient(de ? w : 0, 0, de ? w * 0.4 : w * 0.6, 0); q.addColorStop(0, col.replace('rgb(', 'rgba(').replace(')', ',.3)')); q.addColorStop(0.5, col.replace('rgb(', 'rgba(').replace(')', ',.1)')); q.addColorStop(1, col.replace('rgb(', 'rgba(').replace(')', ',0)')); c.globalCompositeOperation = 'destination-over'; c.fillStyle = q; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; c.drawImage(this.capa.base, 0, 0, w, h); c.setTransform(s, 0, 0, s, w / 2, CEJA * s); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath(); for (const v of Object.values(VENT)) c.roundRect(v[0], v[1], v[2], v[3], 4); c.moveTo(76, 126); c.arc(0, 126, 76, 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over';
  }
  /** Todo lo quieto: capas teñidas, ventanas, esfera, rótulos, aguja, rajas y cristales. */
  private pinta(e: number) {
    const { W, H, u, sig, fich } = this, k = this.look, m = monitor(e), G = L.holo, s = Math.min(u, 1.7), hoja = (n: Capa) => encaja(fich![n], e, H / u, s), HC = H + Math.round(CEJA * u), uni = (c: C2) => c.setTransform(u, 0, 0, u, W / 2, HC - H); for (const d of Object.values(this.capa)) { d.style.top = `${(1 - HC / H) * 100}%`; d.style.height = `${(HC / H) * 100}%`; }
    const cielo: Color = k ? mez(rgb(k.fog), rgb(k.zenith), 0.28) : [190, 200, 210], suelo: Color = k ? mez(rgb(k.fog), rgb(k.fogSun), 0.5) : cielo, lk = Math.min(1, 0.68 + 0.42 * Math.sqrt((cielo[0] * 0.3 + cielo[1] * 0.55 + cielo[2] * 0.15) / 255));
    const tinta = (d: HTMLCanvasElement, z: HTMLCanvasElement, f: (c: C2) => string | CanvasGradient, sube = 0) => { d.width = z.width; d.height = z.height; const c = d.getContext('2d')!; c.drawImage(z, 0, 0); if (sube) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = sube; c.drawImage(z, 0, 0); c.globalAlpha = 1; } c.globalCompositeOperation = 'multiply'; c.fillStyle = f(c); c.fillRect(0, 0, z.width, z.height); c.globalCompositeOperation = 'destination-in'; c.drawImage(z, 0, 0); c.globalCompositeOperation = 'source-over'; return c; };
    const c = tinta(this.capa.base, fich ? encaja(fich.base, e, H / u, u) : lisa(e, H / u, u), (q) => { const g = q.createLinearGradient(0, 0, 0, HC); g.addColorStop(0, lleva(cielo, lk, 0.7)); g.addColorStop(1, lleva(suelo, lk * 0.85, 0.55)); return g; }, 0.8); /* viene a media luz */
    const sol = lleva(k ? rgb(k.sunCol) : [255, 224, 190], 1, 0.95), fm = Math.max(...this.fuego), lum = lleva(this.fuego.map((v) => Math.pow(v / fm, 0.5) * 255) as Color, 1, 0.95); if (fich) { for (const [n, d] of [['izq', 'fizq'], ['der', 'fder']] as const) { const z = hoja(n); this.haz(tinta(this.capa[n], z, () => sol), n, sol, e); this.haz(tinta(this.capa[d], z, () => lum), d, lum, e); } for (const n of ['brillo', 'cristal'] as const) { const z = hoja(n), d = this.capa[n]; d.width = z.width; d.height = z.height; d.getContext('2d')!.drawImage(z, 0, 0); } for (const [n, d] of Object.entries(this.capa)) if (n !== 'base') { /* los tres tubos del escudo viejo, cocidos en las hojas de luz: fuera */ const q = d.getContext('2d')!, f = d.width / (2 * e); q.setTransform(f, 0, 0, f, d.width / 2, CEJA * f); q.globalCompositeOperation = 'destination-out'; q.globalAlpha = 0.85; q.fillStyle = '#000'; q.fillRect(-548, 95, 168, 34); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; } } uni(c); const g = esquina(e); if (!m && g) { /* sin sitio para el monitor: su hueco, tapado */ c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#05090a'; c.fillRect(566 + 10 * g, 18, 248 * g, 168); c.globalCompositeOperation = 'source-over'; }
    // números y rayas de la esfera
    c.lineWidth = 5; c.strokeStyle = sig; c.beginPath(); c.arc(0, 126, 67, A0 + (SW * 85) / VMAX, A0 + SW); c.stroke();
    for (let v = 0; v <= VMAX; v += 5) { const a = A0 + (SW * v) / VMAX, m = v % 20 === 0, r1 = m ? 57 : 62; c.strokeStyle = v > 85 ? RED : BONE; c.lineWidth = m ? 2.6 : 1; c.beginPath(); c.moveTo(Math.cos(a) * r1, 126 + Math.sin(a) * r1); c.lineTo(Math.cos(a) * 69, 126 + Math.sin(a) * 69); c.stroke(); if (m && v && v < VMAX) this.label(c, String(v * 6), Math.cos(a) * 45, 126 + Math.sin(a) * 45, 9.5, 'center', BONE); }
    // rótulos, sobre las plaquitas de la carcasa
    this.label(c, G.speed, 0, 106, 8); this.label(c, G.shield, -464, 83); this.label(c, G.grav, -464, 140.5, 8.5); this.label(c, G.time, 464, 83); this.label(c, G.rival, 464, 140.5, 8.5); this.label(c, G.fuel, -257, 69); this.label(c, G.chain, 257, 69);
    if (m) { const x = m[0] + m[2] / 2, y = m[1] + m[3] + 8; this.label(c, L.hud.rear, x, y, 8.5, 'center', '#f2ead6'); c.fillStyle = '#ff3b24'; c.beginPath(); c.arc(m[0] + m[2] - 14, y - 0.5, 2.4, 0, TAU); c.fill(); }
    // aguja, con su sombra y su eje: en carrera solo gira
    { const q = this.coloca(this.aguja, -66, 118, 132, 16); q.translate(0, 126); q.shadowColor = 'rgba(0,0,0,.8)'; q.shadowBlur = 4 * u; q.fillStyle = sig; q.beginPath(); q.moveTo(-15, -3.2); q.lineTo(61, -1); q.lineTo(61, 1); q.lineTo(-15, 3.2); q.fill(); q.shadowColor = 'transparent'; q.fillStyle = '#c9ced0'; q.beginPath(); q.arc(0, 0, 6.5, 0, TAU); q.fill(); q.fillStyle = '#2a3034'; q.beginPath(); q.arc(0, 0, 3, 0, TAU); q.fill(); }
    RAJA.forEach(([, x, y, sd, x0, x1, y0, y1], i) => this.crack(this.coloca(this.rajas[i]!, x0, y0, x1 - x0, y1 - y0), x, y, sd, x0, x1, y0, y1));
    if (fich) { /* los reflejos, más flojos sobre lo que se lee de reojo: velocidad, carga, escudos y rebote */ const q = this.capa.cristal.getContext('2d')!; q.setTransform(s, 0, 0, s, e * s, CEJA * s); q.globalCompositeOperation = 'destination-out'; q.fillStyle = 'rgba(0,0,0,.72)'; q.fillRect(-44, 138, 88, 47); q.fillStyle = 'rgba(0,0,0,.4)'; for (const n of ['carga', 'escudo', 'rebote'] as const) { const v = VENT[n]; q.fillRect(v[0], v[1], v[2], v[3]); } q.globalCompositeOperation = 'source-over'; }
    /* con margen vacío por debajo: por menos de 128 × 128 píxeles, Firefox no usa la gráfica y repintar cuesta cuatro veces más */ for (const n of SITIOS) { const [x, y, w, h] = SITIO[n]; this.coloca(this.pz[n].k, x, y, w, Math.max(h, 17e3 / (w * u * u)), Math.round(W / 2)); this.pz[n].key = ''; }
    for (const l of Object.values(this.lam).flat()) l.k.close(); this.lam = { nv: nixies(u, 14, 26), nc: nixies(u, 21, 40), fil: filamentos(u), fos: fosforo(u), vfd: pantalla(u, 25, '#c9fff4', 'rgba(120,255,226,.07)', '#1fe0bd'), lcd: pantalla(u, 21, '#ffb54a', 'rgba(255,181,74,.08)'), hueso: pantalla(u, 32, BONE, 'rgba(236,230,216,.06)'), rojo: pantalla(u, 32, RED, 'rgba(236,230,216,.06)'), esc: pantalla(u, 31, '#c3ccff', 'rgba(130,150,255,.07)', '#3b55ff'), amb: pantalla(u, 31, '#ffc04a', 'rgba(255,181,74,.07)', '#ff8a14'), pct: lamina(u, 18, 24, 3, (q, i) => { q.font = '600 15px "Bahnschrift","Segoe UI",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = [AZUL, AMBAR, RED][i]!; q.fillText('%', 0, 1); }), seg: tramos(u, 16, 30, [AZUL, AMBAR, RED]), tur: lamina(u, 70, 18, 2, (q, i) => { q.font = '700 13px "Bahnschrift","Segoe UI",sans-serif'; q.textBaseline = 'middle'; q.fillStyle = i ? '#ffffff' : 'rgba(236,230,216,.13)'; q.fillText(G.turbo, -33, 0); }), puntos: puntos(u, NP, sig) };
    /* el osciloscopio está en la esquina, que se encoge con la pantalla */ this.osc.hidden = g < 0.3; if (!this.osc.hidden) { const [, , w, h] = this.situa(this.osc, -566 - 95 * g, 109, 70 * g, 54); this.hilo.postMessage({ w, h } satisfies Orden); } this.coloca(this.chis, 0, 0, 150, 110).setTransform(u, 0, 0, u, 75 * u, 40 * u);
  }

  /** Cristal rajado: radios quebrados y un par de anillos alrededor del golpe, siempre iguales para que no bailen. */
  private crack(c: C2, x: number, y: number, seed: number, x0: number, x1: number, y0: number, y1: number) {
    let n = seed * 9301; const rnd = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; }; c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); const ray: [number, number][][] = [];
    for (let i = 0; i < 11; i++) { let a = (i / 11) * TAU + rnd() * 0.4, px = x, py = y; const l: [number, number][] = [[x, y]], len = 3 + Math.floor(rnd() * 4); for (let k = 0; k < len; k++) { const d = 9 + rnd() * 20; a += (rnd() - 0.5) * 0.7; px += Math.cos(a) * d; py += Math.sin(a) * d; l.push([px, py]); } ray.push(l); }
    const draw = (o: number, col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const l of ray) l.forEach(([a, b], k) => (k ? c.lineTo(a + o, b + o) : c.moveTo(a + o, b + o))); for (const k of [1, 2]) ray.forEach((l, i) => { const p = l[k], q = ray[(i + 1) % ray.length]![k]; if (p && q && i % 4 !== k) { c.moveTo(p[0] + o, p[1] + o); c.lineTo(q[0] + o, q[1] + o); } }); c.stroke(); };
    draw(0.9, 'rgba(0,0,0,.6)', 1.5); draw(0, 'rgba(232,244,248,.8)', 0.8); c.fillStyle = 'rgba(235,245,250,.35)'; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill(); c.restore();
  }
  private opa(k: HTMLElement, v: number) { v = v < 0.008 ? 0 : v; const a = this.ov.get(k); if (a === undefined || Math.abs(a - v) > 0.005 || (!v && a)) { this.ov.set(k, v); k.style.opacity = v.toFixed(3); } }
  /** Chispas por una junta de la chapa. */
  private chispea(n: number, jx?: number, jy = 0) {
    if (!this.vivas) { const J = JUNTAS[Math.floor(Math.random() * JUNTAS.length)]!, x = jx ?? J[0], y = jx === undefined ? J[1] : jy; this.chis.style.transform = `translate3d(${((this.W / 2 + (x - 75) * this.u) / this.r).toFixed(1)}px,${(((y - 40) * this.u) / this.r).toFixed(1)}px,0)`; }
    for (const b of this.brasas) { if (n <= 0) break; if (b[4]! > 0) continue; const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5, v = 60 + Math.random() * 170; b[0] = (Math.random() - 0.5) * 5; b[1] = (Math.random() - 0.5) * 8; b[2] = Math.cos(a) * v; b[3] = Math.sin(a) * v; b[4] = b[5] = 0.22 + Math.random() * 0.42; n--; this.vivas++; }
  }
  private arde(dt: number) {
    if (!this.vivas) { this.opa(this.chis, 0); return; } const c = this.chis.getContext('2d')!; c.clearRect(-75, -40, 150, 110); this.vivas = 0; c.lineCap = 'round'; for (const b of this.brasas) { if (b[4]! <= 0) continue; b[4]! -= dt; if (b[4]! <= 0) continue; this.vivas++; b[3]! += 520 * dt; b[0]! += b[2]! * dt; b[1]! += b[3]! * dt; const k = b[4]! / b[5]!; c.strokeStyle = k > 0.6 ? '#fff3cf' : k > 0.3 ? '#ffc05a' : '#ff6a24'; c.globalAlpha = Math.min(1, k * 2); c.lineWidth = 0.7 + k * 0.7; c.beginPath(); c.moveTo(b[0]!, b[1]!); c.lineTo(b[0]! - b[2]! * 0.026, b[1]! - b[3]! * 0.026); c.stroke(); } c.globalAlpha = 1; this.opa(this.chis, this.vivas ? 1 : 0);
  }
  private toca(n: Sitio, key: string, h: CabinState) { const p = this.pz[n]; if (p.key === key) return; p.key = key; const [x, y, w, a] = SITIO[n]; p.c.clearRect(x - 1, y - 1, w + 2, a + 2); this.dib[n](p.c, h); }

  set(h: CabinState, dt: number) {
    if (this.sucia && this.el.clientWidth) this.resize(); if (!this.W) return; const t = (this.t += dt), te = h.temblor ?? 1, es = Math.min(1.6, this.H / this.r / 248), z = h.luz, f = z ? Math.max(z[2]!, z[3]!) : 0, azar = Math.random() < 0.5 ? -1 : 1;
    // golpes: escudo perdido, caída fuerte y explosión pegada; la chapa los paga y saltan chispas por una junta
    if (h.shield < this.sh0) { this.ax += azar * 620; this.ay += 360; this.nv = this.nieve = 1; if (this.mirror) this.mirror.mal = 0.9; this.rota = t; this.chispea(20, -444 + Math.max(0, Math.min(3, Math.floor(h.shield / 25))) * 18.5, 108); } this.sh0 = h.shield;
    const hit = !h.air && this.vy0 < -9 ? -this.vy0 : 0; this.vy0 = h.air ? h.vy : 0; if (hit) { this.ay += Math.min(330, hit * 13); this.nv = Math.max(this.nv, Math.min(0.8, hit * 0.03)); if (hit > 20) { this.chispea(6 + hit * 0.2); this.nieve = Math.max(this.nieve, 0.6); if (this.mirror) this.mirror.mal = 0.5; } }
    if (z && f - this.f0 > 0.35) { this.ax += (z[2]! > z[3]! ? 300 : -300) * f; this.ay += 130 * f; this.nv = Math.max(this.nv, 0.5 * f); if (f > 0.8) this.chispea(7); } this.f0 = f;
    // la chapa pesa: cuelga de muelles, se mece contra el movimiento y rebota
    for (let q = Math.min(dt, 0.05); q > 0; q -= 0.008) { const p = Math.min(q, 0.008); this.ax += ((-h.vx * 0.32 - this.sx) * 340 - this.ax * 17) * p; this.ay += ((-h.vy * 0.1 - this.sy) * 340 - this.ay * 17) * p; this.sx += this.ax * p; this.sy += this.ay * p; } this.sx = Math.max(-17, Math.min(17, this.sx)); this.sy = Math.max(-9, Math.min(15, this.sy));
    const corre = Math.max(0, Math.min(1, (h.speed - 84) / 50)), T = te * ((h.turbo ? 1.5 : 0) + corre * 0.8), X = (this.sx + T * (Math.sin(t * 71) * 0.6 + Math.sin(t * 113 + 1) * 0.4)) * es, Y = (this.sy + T * (Math.sin(t * 83 + 2) * 0.6 + Math.sin(t * 127) * 0.4)) * es;
    this.el.style.transform = `translate3d(${X.toFixed(2)}px,${Y.toFixed(2)}px,0) rotate(${(this.sx * 0.022).toFixed(3)}deg)`; /* la imagen del monitor, que pinta la gráfica, va con la chapa */ if (this.mirror) { this.mirror.x = this.mx + X; this.mirror.y = this.my + Y + this.mr * this.sx * 0.00038; }
    // aguja: sigue a la velocidad, bota con los golpes y vibra con el turbo
    this.ndl += (h.speed - this.ndl) * (1 - Math.exp(-14 * dt)); this.nv *= Math.exp(-4 * dt); const a = A0 + (SW * Math.min(VMAX, this.ndl)) / VMAX; this.aguja.style.transform = `rotate(${(a + this.nv * 0.16 * Math.sin(t * 39) + te * (h.turbo ? 0.026 * Math.sin(t * 157) + 0.014 * Math.sin(t * 211) : corre * 0.008 * Math.sin(t * 97))).toFixed(4)}rad)`;
    // luces: solo opacidad
    if (z) { this.opa(this.capa.izq, z[0]!); this.opa(this.capa.der, z[1]!); this.opa(this.capa.fizq, z[2]!); this.opa(this.capa.fder, z[3]!); }
    // cristales rajados que parpadean: mucho al romperse, luego de vez en cuando; carga y velocidad nunca se apagan del todo
    const br = t - this.rota, s3 = h.shield < 75, s2 = h.shield < 50, tic = Math.max(0, Math.sin(br * 15.7)) * Math.max(0, 1 - br / 1.2); /* 2,5 veces por segundo, y cada vez menos: nada de destellos */ this.opa(this.rajas[0]!, s3 ? 1 : 0); this.opa(this.rajas[1]!, s2 ? 1 : 0); this.opa(this.rajas[2]!, s2 ? 0.85 : 0);
    this.opa(this.pz.rebote.k, !s3 ? 1 : br < 1.2 ? 1 - 0.65 * tic : t % 3.9 < 0.16 ? 0.45 : 1); const v2 = s2 && br < 1.2 ? 1 - 0.22 * tic : 1; this.opa(this.pz.esfera.k, v2); this.opa(this.pz.carga.k, s2 && br > 1.2 && t % 5.3 < 0.12 ? 0.78 : v2); this.arde(Math.min(dt, 0.05));
    if (h.chain > this.chain) this.pop = 1; this.chain = h.chain; this.pop = Math.max(0, this.pop - dt * 3); this.blink = h.fuel < h.tank * 0.2 && t % 0.5 < 0.27; const fu = Math.max(0, Math.min(1, h.fuel / h.tank));
    // resplandor de los aparatos en el metal: sube con la carga y el turbo, y se hunde un instante con los golpes
    this.opa(this.capa.brillo, (0.3 + 0.45 * fu + (h.turbo ? 0.25 : 0)) * (br < 1.2 ? 1 - 0.5 * tic : 1)); this.nieve = Math.max(0, this.nieve - dt * 1.6); if (this.mirror?.mal) this.mirror.mal = Math.max(0, this.mirror.mal - dt * 4);
    // lo que no para de moverse va a 30 por segundo y en dos fotogramas alternos, para que nunca caiga todo en el mismo
    const a30 = t - this.to > 1 / 40, b30 = this.par; if (a30) this.to = t; this.par = a30; if (b30 && !this.osc.hidden) this.hilo.postMessage({ t, gas: Math.min(1, h.speed / 110), turbo: h.turbo, nieve: this.nieve } satisfies Orden);
    // cada instrumento se repinta solo cuando cambia lo suyo
    this.toca('ruta', `${Math.round(h.progress * NP)},${this.got},${this.marks.length},${this.death ?? ''},${h.ghost === undefined ? '' : Math.round(h.ghost * 232)}`, h);
    if (a30) this.toca('esfera', `${Math.round(h.speed * 6)},${this.ndl.toFixed(1)},${Math.round(h.thr)},${h.turbo}`, h);
    if (b30) this.toca('carga', `${Math.ceil(h.fuel)},${Math.round(fu * 40)},${this.blink},${h.turbo}`, h);
    if (a30) this.toca('rebote', `${Math.round(h.q * 24)},${h.chain},${this.pop.toFixed(1)}`, h); this.luce = h.shield > 25 || t % 0.6 < 0.36; this.toca('escudo', `${Math.round(h.shield)},${this.luce}`, h); this.toca('grav', `${Math.round(h.g * 10)}`, h); this.toca('tiempo', h.time.toFixed(2), h); if (b30) this.toca('rival', h.delta === undefined ? '-' : `${Math.floor(t * 12)}`, h);
  }
  private dib: Record<Sitio, (c: C2, h: CabinState) => void> = {
    // matriz de puntos: recorrido, controles, última caída y fantasma
    ruta: (c, h) => { const [off, on] = this.lam.puntos, y = deY(VENT.ruta), n = Math.round(h.progress * NP), X = (k: number) => -NP * 2 + k * NP * 4; copia(c, off!, 0, 0, y); if (n) copia(c, on!, 0, 0, y, 1, n / NP); this.marks.forEach((k, i) => { const x = X(k); c.fillStyle = '#05090a'; c.fillRect(x - 5.2, y - 6, 10.4, 12); c.fillStyle = i < this.got ? '#7dffb8' : BONE; c.beginPath(); c.moveTo(x, y - 5.4); c.lineTo(x + 4.2, y); c.lineTo(x, y + 5.4); c.lineTo(x - 4.2, y); c.fill(); }); if (this.death !== undefined) { c.fillStyle = RED; c.fillRect(X(this.death) - 1.5, y - 5.5, 3, 11); } if (h.ghost !== undefined) { c.fillStyle = '#9fe8bf'; const x = X(h.ghost); c.beginPath(); c.moveTo(x - 4, y - 6); c.lineTo(x + 4, y - 6); c.lineTo(x, y - 0.5); c.fill(); } },
    // marca del acelerador, arco recorrido y la cifra en tres Nixie
    esfera: (c, h) => { let a = A0 + (SW * Math.min(VMAX, h.thr)) / VMAX; c.fillStyle = BONE; c.save(); c.translate(0, 126); c.rotate(a); c.beginPath(); c.moveTo(70, 0); c.lineTo(77, -4); c.lineTo(77, 4); c.fill(); c.restore(); c.globalAlpha = 0.34; c.lineWidth = 8; c.strokeStyle = this.sig; c.beginPath(); a = A0 + (SW * Math.min(VMAX, this.ndl)) / VMAX; c.arc(0, 126, 62, A0, a); c.stroke(); c.globalAlpha = 1; const s = String(Math.round(h.speed * 6)).padStart(3, ' '); for (let i = 0; i < 3; i++) this.nixie(c, this.lam.nv, s[i]!, -23 + i * 23, 160, h.turbo ? 0.7 : 0); },
    // una válvula por cada octavo de carga: la que se está gastando se va apagando
    carga: (c, h) => { const f = Math.max(0, Math.min(1, h.fuel / h.tank)) * 8; for (let i = 0; i < 8; i++) { const k = Math.min(1, f - i), x = -339.5 + 23.57 * i, baja = f <= 2, hueco = h.fuel < h.tank * 0.2 && !this.blink; if (k > 0) copia(c, this.lam.fil, baja ? 1 : h.turbo ? 2 : 0, x, 149, (0.35 + 0.65 * k) * (hueco ? 0.25 : 1)); } escribe(c, this.blink ? this.lam.rojo : this.lam.hueso, String(Math.ceil(h.fuel)), -170, 101); copia(c, this.lam.tur, h.turbo ? 1 : 0, -310, 96); },
    rebote: (c, h) => { ojo(c, this.lam.fos, 212, 130, h.q); const s = h.chain ? String(Math.min(99, h.chain)).padStart(2, ' ') : '  '; for (let i = 0; i < 2; i++) this.nixie(c, this.lam.nc, s[i]!, 286 + i * 37, 133, this.pop); },
    // tanto por ciento y un tramo por placa: ámbar que parpadea con la última, rojo sin ninguna
    escudo: (c, h) => { const n = Math.round(h.shield), k = n <= 0 ? 2 : n <= 25 ? 1 : 0, a = this.luce ? 1 : 0.4, l = this.lam; c.fillStyle = 'rgba(5,7,15,.86)'; c.fillRect(-546, 97, 164, 30); escribe(c, [l.esc, l.amb, l.rojo][k]!, String(n), -474, 112, a); copia(c, l.pct, k, -464, 116, a); for (let i = 0; i < 4; i++) { const q = Math.max(0, Math.min(1, n / 25 - i)), x = -443 + i * 18.5; copia(c, l.seg, k > 1 && this.luce ? 4 : 0, x, 112); if (q > 0) copia(c, l.seg, 1 + k, x, 112, q < 1 ? 0.55 : a, q); } },
    grav: (c, h) => { escribe(c, this.lam.lcd, String(Math.round(h.g * 10)), -450, 165); floja(c, this.lam.lcd, -450, 165); c.fillStyle = 'rgba(255,181,74,.16)'; c.fillRect(-442, 162, 58, 6); c.fillStyle = '#ffb54a'; c.fillRect(-442, 162, 58 * Math.min(1, h.g / 60), 6); },
    tiempo: (c, h) => { const z = Math.max(0, h.time); escribe(c, this.lam.vfd, `${Math.floor(z / 60)}:${(z % 60).toFixed(2).padStart(5, '0')}`, 545, 112); },
    // el LCD es lento: debajo queda un resto de la cifra anterior
    rival: (c, h) => { if (h.delta === undefined) return; const s = `${h.delta < 0 ? '-' : ''}${Math.abs(h.delta).toFixed(2)}`; if (this.resto) escribe(c, this.lam.lcd, this.resto, 540, 165, 0.24); this.resto = s; escribe(c, this.lam.lcd, s, 540, 165); floja(c, this.lam.lcd, 540, 165); },
  };
  private resto = ''; private luce = true;
  /** Una Nixie: las cifras apagadas detrás y, delante, la encendida; `mas` la pone al blanco. */
  private nixie(c: C2, l: Lamina, ch: string, x: number, y: number, mas: number) { if (!this.fich) copia(c, l, 10, x, y); if (ch === ' ') return; copia(c, l, +ch, x, y); if (mas > 0) { c.globalCompositeOperation = 'lighter'; copia(c, l, +ch, x, y, mas * 0.8); c.globalCompositeOperation = 'source-over'; } }
}
