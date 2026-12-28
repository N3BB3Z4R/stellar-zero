// Motores de los saqueadores: cada uno suena donde está, y el tono sube al acercarse y cae al cruzarte (Doppler). Lo mueve su posición real.
import { WHOOSH, type Baked, type Motor } from './bake.ts';
import { clamp } from './util.ts';

export interface P { x: number; y: number; z: number }
export interface Passer { on: boolean; k: string; p: P }
interface Voice { m: Passer; src: AudioBufferSourceNode; lp: BiquadFilterNode; g: GainNode; pan: StereoPannerNode; x: number; y: number; z: number; vx: number; vy: number; vz: number; d: number; vr: number; side: number; age: number; air: number; seen: boolean; r0: number; f0: number; g0: number; p0: number; /** Cuánto se mueve respecto a ti (0, va contigo) y su afinación propia. */ mov: number; det: number }
const MAX = 4, FAR = 115, LEVEL: Record<Motor, number> = { wasp: 0.95, hound: 0.85, moto: 0.75, buggy: 0.8, truck: 1.05, vulture: 1, boss: 1.35 };

export class Passers {
  private ctx: BaseAudioContext; private out: AudioNode; private b: Baked; private v: Voice[] = []; private n = 0; private last = -9; private arch = -1;
  constructor(ctx: BaseAudioContext, out: AudioNode, b: Baked) { this.ctx = ctx; this.out = out; this.b = b; }
  get live(): number { return this.v.length; }
  /** Hace muy poco que sonó un latigazo: el aviso suelto de «pasa» sobraría. */
  recent(t: number): boolean { return t - this.last < 0.45; }

  private open(m: Passer, d: number): void {
    const { ctx } = this, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), pan = ctx.createStereoPanner(); src.buffer = this.b.motor[m.k as Motor]!; src.loop = true; lp.type = 'lowpass'; lp.Q.value = 0.6; g.gain.value = 0; src.connect(lp).connect(g).connect(pan).connect(this.out); src.start(ctx.currentTime, (this.n++ * 0.37) % 2);
    this.v.push({ m, src, lp, g, pan, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, d, vr: 0, side: 0, age: 0, air: 0, seen: true, r0: 1, f0: 0, g0: 0, p0: 0, mov: 1, det: 0.93 + 0.14 * ((this.n * 0.618) % 1) });
  }
  private close(v: Voice, t: number): void { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.05); v.src.stop(t + 0.35); v.src.onended = () => { v.src.disconnect(); v.lp.disconnect(); v.g.disconnect(); v.pan.disconnect(); }; this.v.splice(this.v.indexOf(v), 1); }
  silence(): void { const t = this.ctx.currentTime; while (this.v.length) this.close(this.v[0]!, t); }

  /** `o`, quien escucha; `R` y `F`, su derecha y su frente. */
  update(list: readonly Passer[], o: P, R: P, F: P, dt: number): void {
    const t = this.ctx.currentTime; dt = clamp(dt, 0.004, 0.05); for (const v of this.v) v.seen = false; let best: Passer | null = null, bs = 0, bd = 0;
    for (const m of list) {
      if (!m.on || !this.b.motor[m.k as Motor]) continue; const x = m.p.x - o.x, y = m.p.y - o.y, z = m.p.z - o.z, d = Math.hypot(x, y, z); if (d > FAR) continue;
      let v: Voice | null = null; for (const q of this.v) if (q.m === m) { v = q; break; }
      if (!v) { const s = LEVEL[m.k as Motor] / (4 + d); if (s > bs) { bs = s; best = m; bd = d; } continue; }
      v.seen = true; this.move(v, x, y, z, d, R, F, dt, t);
    }
    for (let i = this.v.length - 1; i >= 0; i--) if (!this.v[i]!.seen) this.close(this.v[i]!, t);
    if (best) { if (this.v.length >= MAX) { let w: Voice | null = null, ws = 1e9; for (const q of this.v) { const s = LEVEL[q.m.k as Motor] / (4 + q.d); if (s < ws) { ws = s; w = q; } } if (bs > ws * 1.6) this.close(w!, t); } if (this.v.length < MAX) this.open(best, bd); }
  }
  private move(v: Voice, x: number, y: number, z: number, d: number, R: P, F: P, dt: number, t: number): void {
    const lat = x * R.x + y * R.y + z * R.z, fwd = x * F.x + y * F.y + z * F.z, first = v.age === 0, k = v.age < 0.05 ? 1 : 0.4; v.age += dt;
    if (!first) { const jump = Math.hypot(x - v.x, y - v.y, z - v.z) > 14; if (!jump) { v.vx += ((x - v.x) / dt - v.vx) * k; v.vy += ((y - v.y) / dt - v.vy) * k; v.vz += ((z - v.z) / dt - v.vz) * k; v.vr += ((d - v.d) / dt - v.vr) * k; } } v.x = x; v.y = y; v.z = z; v.d = d; if (v.age < 0.03) return;
    // tono: algo más exagerado que el real, que a estas velocidades es lo que se recuerda
    const rate = clamp(Math.exp(-v.vr / 235), 0.58, 1.7) * v.det, sp = Math.hypot(v.vx, v.vy, v.vz), az = lat / Math.max(d, 3.5); if (Math.abs(az) > Math.abs(v.side)) v.side = az; else v.side += (az - v.side) * (1 - Math.exp(-dt / (fwd < 0 ? 0.8 : 0.15)));
    // quien va a tu lado sin más se funde con la mezcla; quien se te echa encima o se va, no
    { const q = clamp((sp - 5) / 24, 0, 1); v.mov += (q - v.mov) * (1 - Math.exp(-dt / (q > v.mov ? 0.12 : 1.1))); }
    const near = Math.min(1, (7 / (d + 1.5)) ** 1.15), g = LEVEL[v.m.k as Motor] * near * (0.14 + 0.86 * v.mov) * (fwd < 0 ? 0.85 : 1) * clamp((FAR - d) / 25, 0, 1) * clamp(v.age / 0.15, 0, 1), f = clamp(600 + 8500 / (1 + (d / 13) ** 1.4), 600, 9000) * (fwd < 0 ? 0.62 : 1), pan = clamp(v.side, -0.92, 0.92);
    if (Math.abs(rate - v.r0) > 0.004) { v.r0 = rate; v.src.playbackRate.setTargetAtTime(rate, t, 0.016); } if (Math.abs(g - v.g0) > 0.02 * v.g0 + 0.0005) { v.g0 = g; v.g.gain.setTargetAtTime(g, t, 0.02); } if (Math.abs(f - v.f0) > 0.04 * v.f0) { v.f0 = f; v.lp.frequency.setTargetAtTime(f, t, 0.025); } if (Math.abs(pan - v.p0) > 0.015) { v.p0 = pan; v.pan.pan.setTargetAtTime(pan, t, 0.02); }
    // latigazo de aire: se calcula cuándo pasará más cerca y se lanza antes, para que el pico caiga justo ahí
    v.air -= dt; const s2 = sp * sp, tc = -(x * v.vx + y * v.vy + z * v.vz) / Math.max(1, s2); if (v.air <= 0 && v.age > 0.1 && sp > 13 && tc > 0 && tc < 0.3) { const miss = Math.sqrt(Math.max(0, d * d - tc * tc * s2)); if (miss < 10) { v.air = 0.9; this.last = t + tc; this.whip(t, tc, miss, sp, (lat + (v.vx * R.x + v.vy * R.y + v.vz * R.z) * tc) / Math.max(3, miss)); } }
  }
  /** Pórticos: el aire que partes al cruzarlos, a los dos lados y clavado al instante del paso. `s`, metro; `v`, m/s. */
  arches(list: readonly { s: number }[], s: number, v: number): void {
    if (v < 62) return; if (s < this.arch - 300) this.arch = -1;
    for (const a of list) { const tc = (a.s - s) / v; if (tc <= 0 || tc > 0.3 || a.s === this.arch) continue; this.arch = a.s; const t = this.ctx.currentTime, lejos = 10.4 - 2.2 * clamp((v - 62) / 60, 0, 1); this.whip(t, tc, lejos, v, -1); this.whip(t, tc + 0.012, lejos, v * 0.94, 1); return; }
  }
  private whip(t: number, tc: number, miss: number, sp: number, side: number): void {
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), rate = clamp(0.55 + sp / 95, 0.7, 1.75), at = t + tc - WHOOSH / rate, late = Math.max(0, t - at); s.buffer = this.b.whoosh[this.n++ % 3]!; s.playbackRate.value = rate; g.gain.value = clamp(1.15 - miss / 11, 0.2, 1) * clamp(sp / 65, 0.35, 1.15) * 1.1; side = clamp(side, -1, 1);
    p.pan.setValueAtTime(side * 0.1, t); p.pan.linearRampToValueAtTime(side * 0.55, t + tc); p.pan.linearRampToValueAtTime(side * 0.95, t + tc + 0.16); s.connect(g).connect(p).connect(this.out); s.start(Math.max(t, at), late * rate); s.onended = () => { s.disconnect(); g.disconnect(); p.disconnect(); };
  }
}
