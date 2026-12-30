// La capa del jefe, por encima de cualquier canción: batería al doble y un riff grave en su tonalidad. Cada sexto de vida que pierde suma algo; al morir, corte seco y acorde.
// Entra, crece y se va en compás. La vida llega a golpes, así que aquí solo se apunta y lo demás ocurre al programar cada semicorchea.
import type { Music } from './music.ts';
import { mtof, tone } from './util.ts';
/** Riff en grados de la escala sobre el acorde que suene; dos compases. */
const RIFF: [number, number][] = [[0, 0], [2, 0], [3, 0], [5, 0], [7, 0], [8, 2], [10, 0], [12, 1], [14, -1], [16, 0], [18, 0], [19, 0], [21, 0], [23, 0], [24, 4], [26, 3], [28, 2], [30, 1]];
const R = (n: number): number => 2 ** (n / 12);

export class CapaJefe {
  private m: Music; private k: number | null = null; private on = false; private muere = false; private n = 0; private hasta = -1; private bus: GainNode; private solo: GainNode;
  /** `cama`, donde se mezcla con la canción; `fuera`, lo que suena durante el corte. */
  constructor(m: Music, cama: AudioNode, fuera: AudioNode) { this.m = m; this.bus = m.ctx.createGain(); this.bus.gain.value = 1.4; this.solo = m.ctx.createGain(); this.solo.gain.value = 0.8; this.bus.connect(cama); this.solo.connect(fuera); }
  get nodos(): AudioNode[] { return [this.bus, this.solo]; }
  /** Vida del jefe, de 1 a 0; `null` si se va. El 0 solo cuenta una vez, y si estaba. */
  pon(k: number | null): void { if (k !== null && k <= 0) { if (this.k !== null) this.muere = true; this.k = null; } else this.k = k; }

  step(step: number, t: number, sd: number): void {
    const { m } = this, i = step % 16;
    if (this.muere && i % 4 === 0) { this.muere = false; this.on = false; this.acaba(step, t, sd); }
    if (i === 0) { if (step < this.hasta) m.hit('x', t, 0.6, { to: this.solo }); const v = this.k !== null; if (v && !this.on) this.entra(t); if (!v && this.on) m.hit('z', t, 0.22, { rev: 0.3, to: this.bus }); this.on = v; if (v) this.n = this.falta(); }
    if (!this.on || step < this.hasta) return; if (i === 8) { const n = this.falta(); if (n > this.n) m.toque('martillo', t, 0.3, { rate: 1.3, rev: 0.2, to: this.bus }); this.n = n; }
    const n = this.n, to = this.bus;
    // batería al doble: bombo en cada pulso y caja en cada contratiempo
    if (i % 4 === 0) m.hit('X', t, 0.3, { to }); if (i % 4 === 2) m.hit('s', t, 0.3, { rate: 1.06, rev: 0.08, to }); if (i % 4 === 3 && i > 4) m.hit('X', t, 0.17, { to }); for (const h of [0, 0.5]) m.hit('h', t + h * sd, h ? 0.08 : 0.15, { pan: -0.25, rate: 1.05, to });
    // riff
    const { scale } = m.clave, s = scale.length, raiz = ((m.raiz % 12) + 12) % 12, j = Math.max(0, scale.indexOf(raiz)), g = (d: number): number => { const q = j + d, o = Math.floor(q / s); return o * 12 + scale[q - o * s]! - scale[j]!; }; let base = m.clave.tonic + raiz; while (base > 42) base -= 12; while (base < 31) base += 12;
    for (const [st, d] of RIFF) if (st === step % 32) { const q = base + g(d); m.toque('maquina', t, 0.3 + 0.02 * n, { rate: R(q - 34), dur: sd * 1.05, lp: 1800 + 1300 * n, to }); if (n >= 2) m.toque('maquina', t, 0.15, { rate: R(q + 12 - 34), dur: sd * 0.8, pan: 0.45, lp: 7000, to }); }
    // 1, chapa a contratiempo; 2, el riff a la octava (arriba); 3, timbales; 4, alarma de medio tono; 5, todo picado
    if (n >= 1 && (i === 3 || i === 6 || i === 11 || i === 14)) m.hit('k', t, 0.15, { rate: 1.35, pan: i % 2 ? 0.5 : -0.5, to });
    if (n >= 3 && (i === 6 || i === 7 || i === 9 || i === 12 || i === 13 || i === 15)) m.hit('t', t, 0.26, { rate: [1.4, 1.15, 0.95, 0.8][i % 4]!, pan: (i - 11) / 9, to });
    if (n >= 4 && (i === 0 || i === 8)) m.saws(t, [base + 36, base + 36 + g(4), base + 48 + (i ? 0 : -1)], { det: [-10, 10], g: 0.02, a: 0.005, dur: sd * 4, rel: 0.08, cut: 3800, to: 900, q: 3, dest: to, rv: 0.3 });
    if (n >= 5) { m.hit('s', t, 0.1 + (i % 4) * 0.03, { rate: 1.25, pan: 0.15, to }); if (i % 2) m.toque('maquina', t, 0.17, { rate: R(base + 12 - 34), dur: sd * 0.5, pan: -0.45, lp: 9000, to }); }
  }
  /** Sextos perdidos, de 0 a 5. */
  private falta(): number { return Math.max(0, Math.min(5, Math.floor((1 - (this.k ?? 1)) * 6 + 1e-6))); }
  private entra(t: number): void { this.m.hit('z', t, 0.3, { rev: 0.3, to: this.bus }); this.m.toque('martillo', t, 0.5, { rate: 0.8, rev: 0.25, to: this.bus }); }
  /** Todo calla de golpe y queda el acorde, hasta el primer 1 que deje al menos dos pulsos de silencio. */
  private acaba(step: number, t: number, sd: number): void {
    const { m } = this, fin = Math.ceil((step + 8) / 16) * 16, sec = (fin - step) * sd, C = m.corte.gain, r = m.clave.tonic + m.raiz, V = [r, r + 7, ...m.voz()]; this.hasta = fin; C.cancelScheduledValues(t); C.setValueAtTime(1, t); C.linearRampToValueAtTime(0, t + 0.012); C.setValueAtTime(0, t + sec - 0.006); C.linearRampToValueAtTime(1, t + sec);
    m.toque('martillo', t, 0.6, { rate: 0.75, to: this.solo }); m.hit('X', t, 0.55, { to: this.solo }); tone(m.ctx, this.solo, t, { f: mtof(r - (r > 51 ? 24 : 12)), gain: 0.4, attack: 0.004, decay: 1.6, hold: 0.3 });
    m.saws(t, V, { det: [-12, 0, 12], g: 0.03, a: 0.004, dur: Math.min(1.2, sec * 0.5), rel: 0.35, cut: 6500, to: 900, q: 1, dest: this.solo });
  }
}
