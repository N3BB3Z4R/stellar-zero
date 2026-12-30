// La voz de los grandes momentos (src/fx/remate.ts): un rumor que crece con los metros, el instante de silencio, el golpe y el aire de la salida.
import type { Graph } from './graph.ts';
import { noise, noiseBuffer, tone } from './util.ts';
import type { rem as Rem, Voz } from '../fx/remate.ts';
/** De cada materia: graves (de, a), cuerpo (de, a, estrechez), cuánto pesa cada uno, y el estallido (de, a, segundos, fuerza, siseo). */
const VOCES: Record<Voz, { g: [number, number]; c: [number, number, number]; p: [number, number]; e: [number, number, number, number, number] }> = {
  agua: { g: [70, 210], c: [420, 1500, 0.5], p: [0.9, 0.42], e: [6400, 210, 2.6, 0.75, 0.3] }, tierra: { g: [48, 130], c: [170, 420, 0.8], p: [1.15, 0.4], e: [2600, 90, 2.4, 0.95, 0.05] }, nieve: { g: [55, 150], c: [900, 3000, 0.4], p: [0.85, 0.3], e: [7800, 260, 2.8, 0.6, 0.36] },
  fuego: { g: [62, 190], c: [320, 880, 0.6], p: [0.95, 0.42], e: [4200, 120, 2.2, 0.85, 0.12] }, metal: { g: [50, 120], c: [210, 330, 9], p: [0.95, 0.75], e: [3600, 140, 2, 0.8, 0.16] }, aire: { g: [80, 170], c: [320, 1500, 1.3], p: [0.5, 0.5], e: [5200, 300, 1.8, 0.45, 0.22] }, nada: { g: [34, 58], c: [60, 90, 2], p: [0.8, 0.1], e: [220, 40, 1.4, 0.5, 0] },
};
export class VozRemate {
  private g: Graph; private src: AudioBufferSourceNode; private lo: BiquadFilterNode; private bp: BiquadFilterNode; private gl: GainNode; private gb: GainNode; private out: GainNode; private muda = true;
  constructor(g: Graph) {
    this.g = g; const { ctx } = g, F = (t: BiquadFilterType, f: number, q: number) => { const n = ctx.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; return n; }, G = (to: AudioNode, v = 0) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.out = G(g.hitIn); this.gl = G(this.out, 1); this.gb = G(this.out, 0.4); this.lo = F('lowpass', 80, 1.1); this.bp = F('bandpass', 500, 0.6); this.lo.connect(this.gl); this.bp.connect(this.gb); this.src = ctx.createBufferSource(); this.src.buffer = noiseBuffer(ctx); this.src.loop = true; this.src.playbackRate.value = 0.8; this.src.connect(this.lo); this.src.connect(this.bp); this.src.start();
  }
  /** Cada fotograma, en carrera. */
  lleva(r: typeof Rem): void {
    const { g } = this, t = g.ctx.currentTime, V = VOCES[r.voz], k = r.sube; if (k <= 0 && !r.golpe && !r.sale) { this.calla(); return; } this.muda = false; const mix = (a: number, b: number) => a * Math.pow(b / a, k);
    const fg = mix(...V.g); this.lo.frequency.setTargetAtTime(fg, t, 0.06); this.bp.frequency.setTargetAtTime(mix(V.c[0], V.c[1]), t, 0.06); this.bp.Q.value = V.c[2]; /* El filtro se come casi todo el ruido: sin esta compensación el anuncio queda 8 dB por debajo de la música y no se oye venir nada. */ this.gl.gain.setTargetAtTime(V.p[0] * Math.sqrt(7000 / fg), t, 0.05); this.gb.gain.setTargetAtTime(V.p[1] * 2.6, t, 0.05); this.out.gain.setTargetAtTime(Math.pow(k, 0.8) * 0.62, t, r.calla ? 0.02 : 0.05); g.ahoga(r.calla ? 1 : Math.max(0, k * 0.75 - r.dentro), r.calla);
    if (r.golpe) this.golpe(r.voz, r.golpe, t); if (r.sale) noise(g.ctx, g.hitIn, t, { type: 'bandpass', f: 2600, to: 500, q: 0.7, gain: 0.3 * r.sale, attack: 0.05, decay: 1.1 });
  }
  private golpe(v: Voz, k: number, t: number): void { const { ctx, hitIn: d } = this.g, [de, a, sec, f, siseo] = VOCES[v].e; tone(ctx, d, t, { f: 84, to: 27, glide: 1.1, gain: 0.95 * k, attack: 0.004, decay: 1.7 }); tone(ctx, d, t, { type: 'triangle', f: 46, to: 31, glide: 1.6, gain: 0.4 * k, attack: 0.01, decay: 2.2 }); noise(ctx, d, t, { type: 'lowpass', f: de, to: a, q: 0.6, gain: f * k, attack: 0.006, decay: sec }); if (siseo) noise(ctx, d, t + 0.03, { type: 'highpass', f: 2600, to: 1400, q: 0.5, gain: siseo * k, attack: 0.05, decay: sec * 0.8 }); }
  calla(): void { if (this.muda) return; this.muda = true; this.out.gain.setTargetAtTime(0, this.g.ctx.currentTime, 0.08); this.g.ahoga(0, 0); }
}
