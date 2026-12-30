// Controles táctiles. Mitad izquierda: palanca que nace donde se apoya el pulgar (a los lados gira; arriba y abajo acelera y frena; en diagonal, derrape).
// Mitad derecha: saltar en cualquier sitio, y encima dos botones, turbo (interruptor: así se puede saltar con él puesto) y warp (solo con la pieza montada).
import './tactil.css';
import { L } from './i18n.ts';
import { LARGO, medio, palanca } from './entrada.ts';
import type { Input } from '../sim/types.ts';

/** Pantalla de dedos: es lo que decide el panel compacto y con qué calidad se empieza. */
export const esMovil = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const TRAZO = { salta: '<path d="M4 20 16 8l12 12M4 29 16 17l12 12"/>', turbo: '<path d="M5 6 15 16 5 26M16 6l10 10-10 10"/>', warp: '<path d="M16 3v7M16 22v7M3 16h7M22 16h7"/><circle cx="16" cy="16" r="5.5"/>', pausa: '<path d="M11 7v18M21 7v18"/>' };
const svg = (k: keyof typeof TRAZO) => `<svg viewBox="0 0 32 32" aria-hidden="true">${TRAZO[k]}</svg>`;

export class Tactil {
  readonly el = document.createElement('div');
  private base: HTMLElement; private pomo: HTMLElement; private bot: Record<'salta' | 'turbo' | 'warp' | 'pausa', HTMLElement>;
  private dedo = -1; private bx = 0; private by = 0; private dx = 0; private dy = 0;
  private saltan = new Set<number>(); /** Toques más cortos que un fotograma: se guardan hasta que alguien los lee. */ private toque = false; private otro = false;
  private turbo = false; private pide = false; private dedoWarp = -1; private a = false; private clases = new Map<HTMLElement, string>();
  private pausa: () => void; private tiembla: () => boolean;

  constructor(raiz: Element, pausa: () => void, tiembla: () => boolean) {
    this.pausa = pausa; this.tiembla = tiembla; const e = this.el; e.className = 'tac';
    e.innerHTML = `<div class="tac-pal"><u class="ar"></u><u class="ab"></u><u class="iz"></u><u class="de"></u><span class="gas"></span><span class="fre"></span><b></b></div>
      <div class="tac-b salta" data-b="salta">${svg('salta')}<span></span></div><div class="tac-b turbo" data-b="turbo">${svg('turbo')}<span>TURBO</span></div><div class="tac-b warp" data-b="warp">${svg('warp')}<span>WARP</span></div><div class="tac-b pausa" data-b="pausa">${svg('pausa')}</div>`;
    const q = (s: string) => e.querySelector<HTMLElement>(s)!; this.base = q('.tac-pal'); this.pomo = q('.tac-pal b');
    this.bot = { salta: q('.salta'), turbo: q('.turbo'), warp: q('.warp'), pausa: q('.pausa') };
    raiz.append(e);
    e.addEventListener('pointerdown', (v) => this.baja(v)); e.addEventListener('pointermove', (v) => this.mueve(v));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) e.addEventListener(t, (v) => this.sube(v.pointerId));
    e.addEventListener('touchstart', (v) => v.preventDefault(), { passive: false }); e.addEventListener('contextmenu', (v) => v.preventDefault()); // sin lupa, sin zum y sin menú al dejar el dedo
    addEventListener('resize', () => this.reposa()); this.reposa();
  }

  private baja(v: PointerEvent) {
    if (!this.a) return; v.preventDefault(); try { this.el.setPointerCapture(v.pointerId); } catch { /* ya se ha levantado */ }
    const b = (v.target as HTMLElement).closest<HTMLElement>('[data-b]')?.dataset.b;
    if (b === 'pausa') { this.pausa(); return; }
    if (b === 'turbo') { this.turbo = !this.turbo; this.tic(); return; }
    if (b === 'warp') { this.dedoWarp = v.pointerId; this.pide = true; this.tic(); return; }
    if (v.clientX >= innerWidth / 2 || b === 'salta') { if (this.saltan.size) this.otro = true; this.saltan.add(v.pointerId); this.toque = true; this.tic(); return; }
    if (this.dedo >= 0) return; this.dedo = v.pointerId; this.dx = this.dy = 0; this.bx = v.clientX; this.by = v.clientY; this.coloca(); this.clase(this.base, 'viva', true);
  }
  private mueve(v: PointerEvent) {
    if (v.pointerId !== this.dedo) return; let dx = v.clientX - this.bx, dy = v.clientY - this.by; const d = Math.hypot(dx, dy);
    if (d > LARGO) { const k = 1 - LARGO / d; this.bx += dx * k; this.by += dy * k; dx -= dx * k; dy -= dy * k; } // la base va detrás del dedo: dar la vuelta es siempre un gesto corto
    this.dx = dx; this.dy = dy; this.coloca();
  }
  private sube(id: number) {
    this.saltan.delete(id); if (id === this.dedoWarp) this.dedoWarp = -1;
    if (id === this.dedo) { this.dedo = -1; this.dx = this.dy = 0; this.clase(this.base, 'viva', false); this.reposa(); }
  }
  /** Sin dedo, la palanca espera en su rincón, por encima del panel. */
  private reposa() { if (this.dedo >= 0) return; const w = innerWidth, h = innerHeight; this.bx = Math.min(130, Math.max(78, w * 0.13)); this.by = h - Math.max(h * 0.17, 60) - 78; this.coloca(); }
  private coloca() { this.base.style.translate = `${this.bx.toFixed(1)}px ${this.by.toFixed(1)}px`; this.pomo.style.translate = `${this.dx.toFixed(1)}px ${this.dy.toFixed(1)}px`; }
  private tic() { if (this.tiembla()) navigator.vibrate?.(9); }
  private clase(e: HTMLElement, c: string, si: boolean) { const k = this.clases.get(e) ?? ''; if (k.includes(` ${c}`) === si) return; this.clases.set(e, si ? `${k} ${c}` : k.replace(` ${c}`, '')); e.classList.toggle(c, si); }

  /** Al pausar, morir o quitarlo de la vista: nada queda pulsado. */
  suelta() { this.saltan.clear(); this.toque = this.otro = this.turbo = this.pide = false; this.dedoWarp = -1; if (this.dedo >= 0) this.sube(this.dedo); }
  /** Suma los dedos a las órdenes. */
  lee(i: Input, fuel: number) {
    if (!this.a) return;
    if (this.dedo >= 0) { const p = palanca(this.dx, this.dy); if (p.dir) i.dir = p.dir; if (p.thr) i.thr = p.thr; }
    if (!this.otro && (this.saltan.size || this.toque)) i.jump = true; // con un segundo dedo encima del primero, un paso en blanco: es otra pulsación
    if (fuel <= 0 || i.thr < 0) this.turbo = false;
    if (this.turbo) i.turbo = true; if (this.dedoWarp >= 0 || this.pide) i.warp = true;
  }
  /** La física ya ha dado al menos un paso con estas órdenes. Hasta entonces los toques cortos se guardan: a 120 Hz o más hay fotogramas sin ningún paso. */
  gasta() { if (this.otro) this.otro = false; else this.toque = false; this.pide = false; }
  /** Una vez por fotograma. `corre`: hay carrera en pantalla. `warp`: carga de 0 a 1, o -1 si no se lleva. */
  pinta(corre: boolean, muerta: boolean, i: Input, warp: number) {
    const a = corre && medio.de === 'tactil';
    if (a !== this.a) { this.a = a; this.suelta(); if (a) this.textos(); this.el.classList.toggle('va', a); }
    if (!a) return; if (muerta) this.turbo = false;
    const c = this.clase.bind(this), B = this.bot, viva = this.dedo >= 0;
    c(this.base, 'iz-si', viva && i.dir < -0.05); c(this.base, 'de-si', viva && i.dir > 0.05); c(this.base, 'ar-si', viva && i.thr > 0); c(this.base, 'ab-si', viva && i.thr < 0);
    c(B.salta, 'si', this.saltan.size > 0); c(B.turbo, 'si', this.turbo); c(B.warp, 'hay', warp >= 0); c(B.warp, 'lleno', warp >= 1);
    if (warp >= 0) { const g = Math.round(Math.min(1, warp) * 40) / 40; if (g !== this.g) { this.g = g; B.warp.style.setProperty('--g', String(g)); } }
  }
  private g = -1;
  private textos() { const T = L.mando, t = (e: Element, s: string) => { e.textContent = s; }; t(this.base.querySelector('.gas')!, T.gas); t(this.base.querySelector('.fre')!, T.freno); t(this.bot.salta.querySelector('span')!, T.salta); }
}

/** Al empezar a correr con los dedos: pantalla completa y tumbada, donde el navegador deje (en iPhone no se puede). Tiene que salir de un toque. */
export function aPantalla() {
  if (medio.de !== 'tactil' || !esMovil()) return; const d = document.documentElement, o = screen.orientation as ScreenOrientation & { lock?(m: string): Promise<void> };
  const tumba = () => { void o?.lock?.('landscape').catch(() => 0); };
  if (document.fullscreenElement) tumba(); else void d.requestFullscreen?.({ navigationUI: 'hide' }).then(tumba).catch(() => 0);
}
