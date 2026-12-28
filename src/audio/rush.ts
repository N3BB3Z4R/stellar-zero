// Lo que se oye por ir deprisa: viento desde 85 m/s, presión en los oídos y la música que se cierra con la visión túnel. Al frenar se abre de golpe.
import type { Baked } from './bake.ts';
import type { Graph } from './graph.ts';
import { clamp } from './util.ts';

export class Rush {
  private g: Graph; private b: Baked; private wg: GainNode; private pg: GainNode; private hi: BiquadFilterNode; private ws: AudioBufferSourceNode; private k = 0; private w = 0; private was = [0, 0, 0]; private wait = 0;
  constructor(g: Graph, b: Baked) {
    const { ctx } = g; this.g = g; this.b = b; this.wg = ctx.createGain(); this.pg = ctx.createGain(); this.hi = ctx.createBiquadFilter(); this.wg.gain.value = this.pg.gain.value = 0; this.hi.type = 'lowpass'; this.hi.Q.value = 0.4; this.hi.frequency.value = 1500;
    const s = (this.ws = ctx.createBufferSource()), p = ctx.createBufferSource(); s.buffer = b.wind[0]!; p.buffer = b.press[0]!; s.loop = p.loop = true; s.connect(this.hi).connect(this.wg).connect(g.windIn); p.connect(this.pg).connect(g.windIn); s.start(); p.start();
  }
  /** `v`, metros por segundo de verdad; `air`, de 0 a 1 si vuela. */
  update(v: number, air: number, dt: number): void {
    const t = this.g.ctx.currentTime, tun = clamp((v - 80) / 48, 0, 1), sp = clamp((v - 85) / 43, 0, 1), up = tun > this.k; dt = clamp(dt, 0, 0.05); this.wait -= dt;
    // al frenar en seco: una bocanada, y la música vuelve entera
    if (this.k > 0.5 && tun < this.k - 0.22 && this.wait <= 0) { this.wait = 2; const s = this.g.ctx.createBufferSource(), a = this.g.ctx.createGain(); s.buffer = this.b.puff[1]!; s.playbackRate.value = 1.5; a.gain.value = 0.55 * this.k; s.connect(a).connect(this.g.windIn); s.start(t); s.onended = () => { s.disconnect(); a.disconnect(); }; }
    this.k += (tun - this.k) * (1 - Math.exp(-dt / (up ? 0.4 : 0.09))); const q = Math.min(1, sp ** 1.25 * (1 + 0.25 * air)); this.w += (q - this.w) * (1 - Math.exp(-dt / (q > this.w ? 0.25 : 0.1)));
    const { was, w, k } = this; if (Math.abs(w - was[0]!) > 0.006 || (w < 0.002 && was[0]! > 0)) { const z = w < 0.002 ? 0 : w; was[0] = z; this.wg.gain.setTargetAtTime(0.78 * z, t, 0.04); this.pg.gain.setTargetAtTime(0.7 * z ** 1.4, t, 0.05); this.hi.frequency.setTargetAtTime(1300 + 7200 * z, t, 0.05); this.ws.playbackRate.setTargetAtTime(0.8 + 0.5 * z, t, 0.06); }
    if (Math.abs(k - was[1]!) > 0.008 || (k < 0.004 && was[1]! > 0)) { const z = k < 0.004 ? 0 : k; was[1] = z; this.g.squeeze(z, up ? 0.05 : 0.025); }
  }
  silence(): void { this.k = 0; this.w = 0; this.was = [1, 1, 0]; this.update(0, 0, 0.016); }
}
