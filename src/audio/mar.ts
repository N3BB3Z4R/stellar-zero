// Lo que suena en el mar de Marejada: el agua que levanta la pista, la espuma de la cresta y la zambullida al caer a tiempo.
// La ola se hincha hasta el pulso y rompe después, así que el compás se puede llevar sin mirar. Todo sale del reloj de la simulación.
import { ampDe, desfase, olaEn, periodo } from '../sim/ola.ts';
import type { Level, State } from '../sim/types.ts';
import type { Baked } from './bake.ts';
import type { Graph } from './graph.ts';
import { clamp, play } from './util.ts';

export class Mar {
  private g: Graph; private b: Baked; private lv: Level; private st: State | null = null; private n = 0; private mudo = true;
  private src: AudioBufferSourceNode[] = []; private nodos: AudioNode[] = []; private ag: GainNode; private af: BiquadFilterNode; private eg: GainNode;
  constructor(g: Graph, b: Baked, lv: Level) {
    this.g = g; this.b = b; this.lv = lv; const { ctx } = g, N = <T extends AudioNode>(n: T): T => { this.nodos.push(n); return n; }, G = (): GainNode => { const q = N(ctx.createGain()); q.gain.value = 0; q.connect(g.windIn); return q; }; this.ag = G(); this.eg = G();
    this.af = N(ctx.createBiquadFilter()); this.af.type = 'lowpass'; this.af.Q.value = 0.7; this.af.frequency.value = 220; this.af.connect(this.ag); const e = N(ctx.createBiquadFilter()); e.type = 'highpass'; e.Q.value = 0.4; e.frequency.value = 2600; e.connect(this.eg);
    for (const [q, f, r] of [[b.agua[0]!, this.af, 0.8], [b.agua[0]!, e, 1.35]] as const) { const s = ctx.createBufferSource(); s.buffer = q; s.loop = true; s.playbackRate.value = r; s.connect(f); s.start(0, r); this.src.push(s); }
  }
  update(st: State, vivo: boolean): void {
    this.st = st; const o = vivo ? olaEn(this.lv, st.s) : null, a = o ? clamp(ampDe(o, st.s) / 4, 0, 1.2) : 0, t = this.g.ctx.currentTime; if (!o || a < 0.02) { this.calla(); return; } this.mudo = false;
    // `f`, vueltas desde el pulso: -0,25 el valle, 0 el pulso, 0,25 la cresta
    const f = desfase(this.lv, o, st.t) / periodo(this.lv, o), u = f <= 0 ? clamp(1 + f / 0.42, 0, 1) ** 2.2 : clamp(1 - f / 0.2, 0, 1) ** 1.5, e = f > 0 ? Math.sin(clamp(f / 0.42, 0, 1) * Math.PI) ** 1.5 : 0;
    this.ag.gain.setTargetAtTime(a * (0.22 + 0.62 * u), t, 0.035); this.af.frequency.setTargetAtTime(190 * 2 ** (3.3 * u), t, 0.035); this.eg.gain.setTargetAtTime(a * 0.34 * e, t, 0.04);
  }
  /** Ha caído en el agua: cerca del pulso salpica alto y claro; a destiempo, un golpe sordo. */
  cae(v: number): void { const st = this.st, o = st && olaEn(this.lv, st.s); if (!st || !o || ampDe(o, st.s) < 1) return; const k = clamp(1 - Math.abs(desfase(this.lv, o, st.t)) / 0.3, 0, 1); play(this.g.ctx, this.g.hitIn, this.g.ctx.currentTime, this.b.chorro[this.n++ % 2], { gain: clamp(0.12 + v / 90, 0, 0.4) * (0.55 + 0.6 * k), rate: 0.9 + 0.55 * k, lp: 1300 + 6500 * k, dur: 0.9 }); }
  calla(): void { if (this.mudo) return; this.mudo = true; const t = this.g.ctx.currentTime; this.ag.gain.setTargetAtTime(0, t, 0.12); this.eg.gain.setTargetAtTime(0, t, 0.12); }
  suelta(): void { this.mudo = false; this.calla(); const t = this.g.ctx.currentTime; for (const s of this.src) s.stop(t + 0.6); this.src[0]!.onended = () => { for (const s of this.src) s.disconnect(); for (const n of this.nodos) n.disconnect(); }; }
}
