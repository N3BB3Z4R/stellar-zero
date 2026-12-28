// Explosiones por capas: chasquido, cuerpo, subgrave que cae, escombros y trueno. Pocas voces a la vez y manda la más grande.
import type { Baked } from './bake.ts';
import { clamp } from './util.ts';

interface Voice { t: number; w: number; g: GainNode; nodes: AudioNode[]; src: AudioBufferSourceNode[]; left: number; debris: boolean }
const MAX = 5, rnd = (a: number, b: number): number => a + Math.random() * (b - a);

export class Booms {
  private ctx: BaseAudioContext; private out: AudioNode; private b: Baked; private v: Voice[] = []; private low: { s: AudioBufferSourceNode; g: GainNode; t: number; w: number } | null = null; private n = 0; private load = 0; private loadT = 0; private lastT = -9; private lastW = 0; private farT = -9;
  constructor(ctx: BaseAudioContext, out: AudioNode, b: Baked) { this.ctx = ctx; this.out = out; this.b = b; }
  /** Voces sonando; vuelve a cero sola cuando acaba la última cola. */
  get live(): number { return this.v.length; }

  private steal(v: Voice, t: number): void { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.018); for (const s of v.src) s.stop(t + 0.1); this.v.splice(this.v.indexOf(v), 1); }

  /** `k`, tamaño (1, un coche; 4, el Caudillo). `d`, metros. Devuelve cuánto impone, de 0 a 1,5, para que la mezcla le haga sitio. */
  hit(t: number, k: number, d: number, pan: number): number {
    const { ctx, b } = this, w = k ** 0.42 / (1 + d / 32), at = t + clamp((d - 15) / 340, 0, 0.7), n = this.n++; let top = 0, weak: Voice | null = null, ww = 1e9;
    for (const v of this.v) { const q = v.w * Math.exp(-Math.max(0, t - v.t) / 0.5); if (q > top) top = q; if (q < ww) { ww = q; weak = v; } }
    // En una traca de seis por segundo el oído solo cuenta unas pocas: las demás ensucian. Cuanto más suena ya, más hay que imponer para entrar.
    const paso = t - this.lastT; this.load *= Math.exp(-Math.max(0, t - this.loadT) / 0.7); this.loadT = t; const L = this.load, lejana = d > 110;
    if (w < 0.06 || w < top * 0.22 || w < 0.16 * L || (paso < 0.1 && w < this.lastW * 1.35) || (lejana && (t - this.farT < 0.7 || L > 0.5))) return 0;
    if (lejana) this.farT = t; else { this.lastT = t; this.lastW = w; this.load += w; }
    if (this.v.length >= MAX) { if (ww > w) return 0; this.steal(weak!, t); }
    // la que no manda se queda en un petardazo corto y sin graves, y así la cadena se cuenta golpe a golpe
    const menor = w < top * 0.85 || (L > 0.9 && w < 0.62), aire = 1 / (1 + 0.3 * L), lp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), v: Voice = { t: at, w, g, nodes: [lp, g, p], src: [], left: 0, debris: false };
    lp.type = menor ? 'bandpass' : 'lowpass'; lp.Q.value = menor ? 0.3 : 0.5; lp.frequency.value = menor ? 780 : clamp(13000 * Math.exp(-d / 34) + 300, 300, 13000); p.pan.value = clamp(pan, -1, 1) * 0.85; lp.connect(g).connect(p).connect(this.out);
    g.gain.value = aire; if (menor) { g.gain.setValueAtTime(aire, at); g.gain.setTargetAtTime(0, at + 0.12, 0.13); }
    const put = (from: AudioBuffer[], gain: number, rate: number, late = 0): void => {
      if (gain < 0.012) return; const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = from[n % from.length]!; s.playbackRate.value = rate; a.gain.value = gain; s.connect(a).connect(lp); s.start(at + late); if (menor) s.stop(at + 0.9); v.src.push(s); v.nodes.push(a); v.left++;
      s.onended = () => { s.disconnect(); if (--v.left > 0) return; for (const q of v.nodes) q.disconnect(); const i = this.v.indexOf(v); if (i >= 0) this.v.splice(i, 1); };
    };
    const big = k ** -0.2, far = clamp((d - 25) / 70, 0, 1);
    put(b.crack, (menor ? 0.7 : 0.95) * w * Math.exp(-d / 38), big * rnd(0.92, 1.1)); put(b.body, 1.05 * w * (1 - 0.35 * far), big * rnd(0.9, 1.08));
    if (!menor) {
      let cascos = 0; for (const q of this.v) if (q.debris) cascos++; if (k > 0.65 && cascos < 2) { v.debris = true; put(b.debris, 0.5 * w * Math.exp(-d / 60), big * rnd(0.88, 1.12), 0.05); }
      if (d > 30 || k > 1.9) put(b.rumble, w * (0.7 + 0.6 * far), rnd(0.9, 1.1) * k ** -0.08);
      if (d < 110) this.sub(at, clamp(w, 0, 1.1) * (1 - 0.6 * far), clamp(k ** -0.06, 0.93, 1.06), n);
    } if (v.left) this.v.push(v); return (menor ? w * 0.5 : w * (1 - 0.55 * far)) * aire;
  }
  /** Un solo subgrave a la vez: dos se estorban y ensucian. El nuevo echa al viejo. */
  private sub(t: number, w: number, rate: number, n: number): void {
    const { ctx } = this, o = this.low; if (o) { if (o.w * Math.exp(-Math.max(0, t - o.t) / 0.25) > w) return; o.g.gain.setTargetAtTime(0, t, 0.02); o.s.stop(t + 0.12); }
    const s = ctx.createBufferSource(), g = ctx.createGain(), me = { s, g, t, w }; s.buffer = this.b.sub[n % 2]!; s.playbackRate.value = rate; g.gain.value = 0.82 * w; s.connect(g).connect(this.out); s.start(t); this.low = me; s.onended = () => { s.disconnect(); g.disconnect(); if (this.low === me) this.low = null; };
  }
}
