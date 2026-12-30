// Sirena de la losa: suena desde 260 m antes de soltarse hasta que la caída va lanzada. Solo lee la simulación.
import type { Level, State } from '../sim/types.ts';
import type { Graph } from './graph.ts';

export class Sirena {
  private lv: Level | null = null; private s0 = -1; private voz: { o: OscillatorNode; w: OscillatorNode; g: GainNode } | null = null;
  update(g: Graph, lv: Level, st: State, vivo: boolean): void {
    if (lv !== this.lv) { this.lv = lv; this.s0 = lv.world !== 7 ? Infinity : lv.blocks.reduce((m, b) => (b.trigger?.type === 'losa' && !b.propio && !b.trigger.maza ? Math.min(m, b.s0) : m), Infinity); }
    const si = vivo && st.s > this.s0 - 260 && st.s < this.s0 + 110; if (!si) { this.calla(g); return; } if (this.voz) return;
    const { ctx } = g, t = ctx.currentTime, o = ctx.createOscillator(), w = ctx.createOscillator(), d = ctx.createGain(), lp = ctx.createBiquadFilter(), v = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 560; w.type = 'triangle'; w.frequency.value = 1.1; d.gain.value = 170; w.connect(d).connect(o.frequency); lp.type = 'bandpass'; lp.frequency.value = 900; lp.Q.value = 0.9; v.gain.value = 0; v.gain.setTargetAtTime(0.11, t, 0.5);
    o.connect(lp).connect(v).connect(g.hitIn); o.start(t); w.start(t); this.voz = { o, w, g: v }; o.onended = () => { o.disconnect(); w.disconnect(); d.disconnect(); lp.disconnect(); v.disconnect(); };
  }
  calla(g: Graph): void { const q = this.voz; if (!q) return; const t = g.ctx.currentTime; this.voz = null; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, 0.15); q.o.stop(t + 0.8); q.w.stop(t + 0.8); }
}
