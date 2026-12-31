/** Vibración del mando y del teléfono. Mando, dos motores: el grave (golpes) y el agudo (zumbido). Teléfono, uno y sin fuerza: se imita con lo que dura cada pulso. Si el navegador no puede, no pasa nada. */
import type { SimEvent } from '../sim/types.ts';
import { esMovil } from './local.ts';

type Motor = { playEffect?(t: string, o: object): Promise<unknown>; reset?(): Promise<unknown>; pulse?(v: number, ms: number): Promise<unknown> };
type Mando = { index: number; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[]; vibrationActuator?: Motor | null; hapticActuators?: readonly Motor[] };
/** Cada cuánto se le habla al mando y cuánto dura cada orden, en segundos: se pisan un poco para que no tartamudee. */
/** El teléfono solo salta con golpes de verdad (no con cada temblor) y, en los grandes momentos, da latidos con aire entre medias: seguido cansa la mano y gasta batería. */
const CADA = 0.08, DURA = 0.13, GOLPE = 0.24, SUBE = 0.12, LATE = 0.17, tope = (k: number) => Math.min(1, Math.max(0, k)), calla = (p?: Promise<unknown>) => { p?.catch?.(() => 0); };

export class Vibra {
  private g = 0; private a = 0; private nivel = 0; private espera = 0; private suena = false; /** El que se está usando: -1, se juega con teclado. */ private cual = -1; private si: () => boolean; private lista: () => ArrayLike<Mando | null>;
  private tel: ((p: number | number[]) => unknown) | null; /** Teléfono: último nivel mandado, lo que queda del pulso y lo que falta para el próximo latido. */ private antes = 0; private queda = 0; private late = 0;
  constructor(si: () => boolean, lista: () => ArrayLike<Mando | null> = () => (navigator.getGamepads?.() ?? []) as unknown as ArrayLike<Mando | null>, tel: ((p: number | number[]) => unknown) | null = esMovil() ? (p) => navigator.vibrate?.(p) : null) { this.si = si; this.lista = lista; this.tel = tel; }
  /** El teléfono está dando un golpe: el toque de un botón lo cortaría. */
  get ocupado() { return this.queda > 0; }
  /** Golpe: fuerza de cada motor, de 0 a 1. Se apaga solo. */
  golpe(grave: number, agudo = grave * 0.6) { this.g = tope(Math.max(this.g, grave)); this.a = tope(Math.max(this.a, agudo)); }
  /** Lo mismo que se suma al temblor de cámara, también a trocitos por fotograma. */
  sacude(k: number) { this.g = tope(this.g + k * 0.6); this.a = tope(this.a + k * 0.3); }
  /** Rugido sostenido, de 0 a 1, para los grandes momentos: se llama en cada fotograma mientras dure. */
  retumba(k: number) { this.nivel = Math.max(this.nivel, tope(k)); }
  /** Han tocado una tecla: el mando descansa. */
  teclado() { this.cual = -1; }
  evento(e: SimEvent) {
    switch (e.t) {
      case 'land': if (e.v > 5) this.golpe(0.12 + Math.min(1, e.v / 35) * 0.7, Math.min(1, e.v / 35) * 0.4); break;
      case 'graze': this.golpe(0.55 + e.n * 0.008, 0.8); break;
      case 'labio': this.golpe(0.2, 0.5); break; case 'alcanza': this.golpe(0.8, 0.8); break; case 'shatter': case 'ariete': this.golpe(0.6, 0.7); break;
      case 'boost': case 'empuje': case 'turbo': this.golpe(0.25, 0.75); break; case 'hoja': this.golpe(0.3, 0.4); break; case 'borde': this.golpe(0.35, 0.3); break;
      case 'lanza': if (e.q > 0.5) this.golpe(0.4 * e.q, 0.4 * e.q); break; case 'rama': this.golpe(tope(e.d * 0.06), 0.1); break;
      case 'crash': this.golpe(1, 1); break; case 'fall': this.golpe(0.5, 0.2); break; case 'desenlace': if (e.cae) this.golpe(1, 0.7); break; case 'finish': this.golpe(0.6, 0.6); break;
    }
  }
  /** Una vez por fotograma. `corre`: se está jugando de verdad (en pausa, menús y repetición, quieto). */
  paso(dt: number, corre: boolean) {
    this.queda = Math.max(0, this.queda - dt); this.late -= dt; if (!corre) { this.g = this.a = this.nivel = this.antes = 0; if (this.suena) this.corta(); if (this.queda > 0) { this.queda = 0; this.pulso(0); } return; }
    if ((this.espera -= dt) <= 0) { this.espera = CADA; this.manda(); this.nivel = 0; }
    const f = Math.exp(-dt * 6); this.g *= f; this.a *= Math.exp(-dt * 9);
  }
  private manda() {
    try {
      const L = this.lista(); for (let i = 0; i < L.length; i++) { const p = L[i]; if (p && (p.buttons.some((b) => b.pressed || b.value > 0.3) || Math.abs(p.axes[0] ?? 0) > 0.3)) this.cual = i; }
      if (this.cual < 0 && this.tel) { this.telefono(); return; }
      const m = this.cual < 0 || !this.si() ? null : L[this.cual], g = Math.max(this.g, this.nivel * 0.85), a = Math.max(this.a, this.nivel * 0.45); if (!m || Math.max(g, a) < 0.04) { if (this.suena && !m) this.corta(); this.suena = false; return; }
      this.suena = true; const v = m.vibrationActuator; if (v?.playEffect) calla(v.playEffect('dual-rumble', { startDelay: 0, duration: DURA * 1000, strongMagnitude: g, weakMagnitude: a })); else calla(m.hapticActuators?.[0]?.pulse?.(Math.max(g, a), DURA * 1000));
    } catch { /* mando sin motores o navegador que no deja */ }
  }
  private telefono() {
    const x = Math.max(this.g, this.a * 0.7), sube = x - this.antes; this.antes = x; if (!this.si()) return;
    if (x >= GOLPE && sube > SUBE) { const ms = Math.round(14 + 96 * x * x); this.queda = ms / 1000; this.late = this.queda + LATE; this.pulso(x > 0.95 ? [ms, 45, 60] : ms); if (x > 0.95) this.queda += 0.105; }
    else if (this.nivel > 0.12 && this.late <= 0 && this.queda <= 0) { this.late = LATE; this.pulso(Math.round(8 + 34 * this.nivel)); }
  }
  private pulso(p: number | number[]) { try { this.tel?.(p); } catch { /* no deja */ } }
  private corta() { this.suena = false; try { const L = this.lista(); for (let i = 0; i < L.length; i++) calla(L[i]?.vibrationActuator?.reset?.()); } catch { /* igual */ } }
}
