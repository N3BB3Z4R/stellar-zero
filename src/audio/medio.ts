// Lo que cambia el oído entero: bajo el agua y en el vacío. Y los sonidos de las reglas de la Selva (la rama), la Luna (el cráter) y el Bosque blanco (nieve, surco y hielo).
import { banda, type Baked } from './bake.ts';
import { RAMA, TONO } from './bake-selva.ts';
import type { Graph } from './graph.ts';
import type { Music } from './music.ts';
import { clamp, play } from './util.ts';

/** Vacío que trae de serie cada mundo: en la Luna el sonido solo llega por el casco. */
const DE_SERIE: Record<number, number> = { 12: 0.6 };
interface Bucle { s: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode; p: StereoPannerNode }

type Firme = 'nieve' | 'surco' | 'hielo';
/** De cada firme: su bucle, el filtro (Hz callado y a tope), el nivel, y la velocidad del bucle, callado y a tope. */
const FIRMES: Record<Firme, [string, BiquadFilterType, number, number, number, number, number]> = { nieve: ['polvo', 'lowpass', 900, 5200, 0.62, 0.75, 1.1], surco: ['huella', 'highpass', 300, 900, 0.36, 0.85, 1.35], hielo: ['patin', 'highpass', 500, 1200, 0.3, 0.85, 1.2] };

export class Medio {
  private g: Graph; private agua = 0; private vac = 0; private propio: number | null = null; private mundo = 0; private dentro = false; private burb: Bucle | null = null; private pared: Bucle | null = null; private h = 0; private rama_: { s: AudioBufferSourceNode; v: GainNode } | null = null; private piso: Record<Firme, { k: number; b: Bucle | null }> = { nieve: { k: 0, b: null }, surco: { k: 0, b: null }, hielo: { k: 0, b: null } }; private canta = 0;
  constructor(g: Graph) { this.g = g; }
  private bucle(b: AudioBuffer | undefined, tipo: BiquadFilterType, hz: number, q: number, a: AudioNode = this.g.dentroIn): Bucle | null {
    if (!b) return null; const { ctx } = this.g, s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); s.buffer = b; s.loop = true; f.type = tipo; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(p).connect(a); s.start(); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); p.disconnect(); }; return { s, g, f, p };
  }
  private suelta(b: Bucle, tau: number): void { const t = this.g.ctx.currentTime; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, tau); b.s.stop(t + tau * 6); }

  /** De 0 (fuera) a 1 (hundida). Se puede llamar cada fotograma o una sola vez; el chapuzón y el golpe de aire salen solos al cruzar. */
  sumerge(k: number, suena = true): void {
    k = k > 0 ? clamp(k, 0, 1) : 0; if (k === this.agua || (k > 0 && k < 1 && Math.abs(k - this.agua) < 0.01)) return; const { g } = this, t = g.ctx.currentTime, sube = k > this.agua; this.agua = k; g.hunde(k, sube ? 0.05 : 0.035);
    if (k > 0 && !this.burb) this.burb = this.bucle(banda.burbujas, 'lowpass', 2600, 0.5); if (this.burb) { if (k > 0) this.burb.g.gain.setTargetAtTime(0.42 * k, t, 0.15); else { this.suelta(this.burb, 0.05); this.burb = null; } }
    if (!this.dentro && k > 0.5) { this.dentro = true; if (suena) { play(g.ctx, g.dentroIn, t + 0.003, banda.zambulle, { gain: 0.62 }); g.duck(0.8, t); } } else if (this.dentro && k < 0.3) { this.dentro = false; if (suena) play(g.ctx, g.dentroIn, t + 0.003, banda.emerge, { gain: 0.72 }); }
  }
  /** De 0 (aire) a 1 (nada): motor y golpes sin agudos y sin eco. `null` devuelve el del mundo. */
  vacio(k: number | null): void { this.propio = k === null ? null : clamp(k || 0, 0, 1); this.pon(); }
  /** Al cambiar de mundo o al volver al menú (-1). */
  entra(mundo: number): void { this.mundo = mundo; this.propio = null; this.pon(); }
  private pon(): void { const k = this.propio ?? DE_SERIE[this.mundo] ?? 0; if (k === this.vac || (k > 0 && k < 1 && Math.abs(k - this.vac) < 0.01)) return; this.vac = k; this.g.vacia(k, 0.08); }
  /** Hundida, el corazón va a compás: dos golpes cada dos pulsos. La llama el reloj de la música. */
  late(step: number, t: number, sd: number): void { if (this.agua < 0.4 || step % 8) return; const { g } = this, a = 0.5 * this.agua; play(g.ctx, g.dentroIn, t, banda.latido, { gain: a }); play(g.ctx, g.dentroIn, t + 1.7 * sd, banda.latido, { gain: a * 0.62, rate: 1.16 }); }

  /** La rama. «pisa», al caer encima: `k`, lo fuerte de la caída; el crujido se aprieta hasta el instante de saltar, dentro de `en` segundos, y una nota seca lo marca. «suelta», al dejarla: `k`, lo buena que es la salida. */
  rama(que: 'pisa' | 'suelta', k: number, m: Music | null, pan = 0, en = RAMA): void {
    const { g } = this, { ctx } = g, t = ctx.currentTime + 0.003; k = clamp(k || 0, 0, 1); const r = this.rama_; if (r) { r.v.gain.cancelScheduledValues(t); r.v.gain.setTargetAtTime(0, t, 0.018); r.s.stop(t + 0.12); this.rama_ = null; }
    if (que === 'pisa') { play(ctx, g.hitIn, t, banda.tronco, { gain: 0.24 + 0.3 * k, rate: 1.1 - 0.25 * k, pan }); const b = banda.cruje; if (!b) return; const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = b; v.gain.value = 0.34 + 0.3 * k; s.connect(v).connect(g.hitIn); s.start(t, clamp(RAMA - en, 0, RAMA - 0.1)); const o = ctx.createOscillator(), w = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 990; w.gain.value = 0; w.gain.setValueAtTime(0.75, t + en); w.gain.setTargetAtTime(0, t + en, 0.035); o.connect(w).connect(v); o.start(t + en); o.stop(t + en + 0.14); /* la nota seca: ahora */ s.onended = () => s.disconnect(); o.onended = () => { o.disconnect(); w.disconnect(); v.disconnect(); if (this.rama_?.s === s) this.rama_ = null; }; this.rama_ = { s, v }; return; }
    play(ctx, g.hitIn, t, banda.hojas, { gain: 0.3 + 0.5 * k, rate: 0.82 + 0.34 * k, pan }); if (k < 0.7) return; play(ctx, g.hitIn, t, banda.tambor, { gain: 0.4 * k, rate: 1.5, pan });
    const c = m?.clave, n = (c?.tonic ?? 53) + (m?.raiz ?? 0), N = n - 12 * Math.floor((n - 60) / 12); [0, 7, 12].forEach((d, i) => play(ctx, g.hitIn, t + i * 0.055, banda.marimba, { gain: 0.2 * k, rate: 2 ** ((N + d - TONO.marimba) / 12), pan })); // en la nota que suena
  }
  /** El cráter, cada fotograma: `h`, de 0 (el fondo, callado) a 1 (el borde); `pan`, el lado de la pared. */
  crater(h: number, b: Baked | null, pan = 0): void {
    h = h > 0.01 ? clamp(h, 0, 1) : 0; if (h === this.h || (h > 0 && Math.abs(h - this.h) < 0.006)) return; const t = this.g.ctx.currentTime; this.h = h; if (!h) { if (this.pared) { this.suelta(this.pared, 0.12); this.pared = null; } return; }
    const p = (this.pared ??= this.bucle(b?.wind[0], 'bandpass', 220, 1)); if (!p) { this.h = 0; return; } p.g.gain.setTargetAtTime(0.16 * h + 0.66 * h ** 2.2, t, 0.07); p.f.frequency.setTargetAtTime(190 * 6.5 ** h, t, 0.07); p.s.playbackRate.setTargetAtTime(0.65 + 0.75 * h, t, 0.09); p.p.pan.setTargetAtTime(clamp(pan, -1, 1) * 0.7, t, 0.08);
  }
  /** Lo que se pisa en el Bosque blanco, cada fotograma, de 0 (callado) a 1. */
  firme(q: Firme, k: number): void {
    k = k > 0.01 ? clamp(k, 0, 1) : 0; const p = this.piso[q], { g } = this, t = g.ctx.currentTime; if (q === 'hielo' && k > 0.3 && t > this.canta) { if (this.canta > 0) this.grieta(0.3, Math.sin(t * 7.3) * 0.8); this.canta = t + 3 + 4 * Math.abs(Math.sin(t * 3.1)); }
    if (k === p.k || (k > 0 && Math.abs(k - p.k) < 0.008)) return; p.k = k; if (q === 'nieve') g.nieva(k); if (!k) { if (p.b) { this.suelta(p.b, 0.05); p.b = null; } return; }
    const [b, tipo, f0, f1, n, r0, r1] = FIRMES[q]; p.b ??= this.bucle(banda[b], tipo, f0, 0.6, g.windIn); if (!p.b) { p.k = 0; return; } p.b.g.gain.setTargetAtTime(n * k ** 0.8, t, 0.04); p.b.f.frequency.setTargetAtTime(f0 * (f1 / f0) ** k, t, 0.05); p.b.s.playbackRate.setTargetAtTime(r0 + (r1 - r0) * k, t, 0.06);
  }
  /** El hielo se raja y canta: «piuuu», de agudo a grave, y vuelve de las orillas. `k`, lo cerca y lo grande. */
  grieta(k: number, pan = 0): void { k = clamp(k, 0, 1); const { g } = this; play(g.ctx, g.hitIn, g.ctx.currentTime + 0.003, banda.grieta, { gain: 0.12 + 0.5 * k, rate: 1.18 - 0.3 * k + 0.1 * Math.sin(g.ctx.currentTime * 5.7), pan: pan * 0.7 }); }
  /** Algo rompe el hielo por debajo. `k`, de una placa (0,3) a un submarino (1). */
  rompe(k: number, pan = 0): void { k = clamp(k, 0, 1); const { g } = this, t = g.ctx.currentTime + 0.003; play(g.ctx, g.hitIn, t, banda.quiebra, { gain: 0.35 + 0.6 * k, rate: 1.35 - 0.5 * k, pan: pan * 0.6 }); g.duck(0.5 + 0.5 * k, t); if (k > 0.6) play(g.ctx, g.hitIn, t + 0.9, banda.grieta, { gain: 0.35 * k, rate: 0.7, pan: -pan * 0.7 }); }
  /** Fuera de la carrera: nada de esto queda sonando. */
  calla(): void { this.sumerge(0, false); this.crater(0, null); for (const q of ['nieve', 'surco', 'hielo'] as const) this.firme(q, 0); this.canta = 0; const r = this.rama_; if (r) { this.rama_ = null; const t = this.g.ctx.currentTime; r.v.gain.setTargetAtTime(0, t, 0.03); r.s.stop(t + 0.2); } }
}
/** Lo que dura el crujido, para quien lo pinte. */
export { RAMA };
