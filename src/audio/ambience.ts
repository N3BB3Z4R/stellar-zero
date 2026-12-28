// One quiet looping bed per world plus a few sporadic details.
import { noise, noiseBuffer, modal, tone } from './util.ts';

interface Layer { type: BiquadFilterType; f: number; q: number; gain: number; lfo: number; depth: number; buffer?: 'rain' | 'embers' }
const BEDS: Layer[][] = [
  [{ type: 'bandpass', f: 520, q: 0.7, gain: 0.09, lfo: 0.09, depth: 220 }],
  [{ type: 'bandpass', f: 900, q: 2.2, gain: 0.07, lfo: 0.13, depth: 320 }, { type: 'lowpass', f: 160, q: 0.7, gain: 0.06, lfo: 0.05, depth: 40 }],
  [{ type: 'bandpass', f: 260, q: 0.9, gain: 0.13, lfo: 0.07, depth: 110 }],
  [{ type: 'lowpass', f: 90, q: 3, gain: 0.12, lfo: 0.04, depth: 30 }],
  [{ type: 'lowpass', f: 140, q: 1.2, gain: 0.17, lfo: 0.6, depth: 45 }, { type: 'highpass', f: 1500, q: 0.7, gain: 0.07, lfo: 0, depth: 0, buffer: 'embers' }],
  [{ type: 'highpass', f: 1800, q: 0.5, gain: 0.05, lfo: 0.11, depth: 300 }, { type: 'highpass', f: 900, q: 0.7, gain: 0.09, lfo: 0, depth: 0, buffer: 'rain' }],
  [{ type: 'bandpass', f: 700, q: 0.6, gain: 0.06, lfo: 0.08, depth: 260 }],
  [],
];

/** Looping buffer of sparse ticks: rain drops or furnace embers. */
function grains(ctx: BaseAudioContext, perSecond: number, decay: number): AudioBuffer {
  const sr = ctx.sampleRate, b = ctx.createBuffer(2, sr * 3, sr);
  let s = 0x3c6ef372;
  const rnd = (): number => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let k = 0; k < perSecond * 3; k++) {
      const at = Math.floor(rnd() * d.length), a = rnd() ** 3, len = Math.floor(sr * decay * (0.3 + rnd()));
      for (let i = 0; i < len; i++) d[(at + i) % d.length]! += (rnd() * 2 - 1) * a * Math.min(1, i / 40) * (1 - i / len) ** 2;
    }
  }
  return b;
}

export class Ambience {
  private ctx: BaseAudioContext;
  private out: GainNode;
  private sources: AudioScheduledSourceNode[] = [];
  private world: number;
  private next = 0;
  private count = 0;

  constructor(ctx: BaseAudioContext, dest: AudioNode, world: number) {
    this.ctx = ctx;
    this.world = world;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, ctx.currentTime);
    this.out.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2);
    this.out.connect(dest);
    for (const l of BEDS[world] ?? []) {
      const src = ctx.createBufferSource();
      src.buffer = l.buffer === 'rain' ? grains(ctx, 260, 0.006) : l.buffer === 'embers' ? grains(ctx, 14, 0.012) : noiseBuffer(ctx);
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = l.type;
      f.frequency.value = l.f;
      f.Q.value = l.q;
      const g = ctx.createGain();
      g.gain.value = l.gain;
      src.connect(f).connect(g).connect(this.out);
      src.start();
      this.sources.push(src);
      if (l.lfo) {
        const o = ctx.createOscillator(), d = ctx.createGain();
        o.frequency.value = l.lfo;
        d.gain.value = l.depth;
        o.connect(d).connect(f.frequency);
        o.start();
        this.sources.push(o);
      }
    }
  }

  /** Occasional creaks, pings and drips; call often with a short lookahead. */
  tick(now: number): void {
    if (now < this.next) return;
    const n = ++this.count;
    const r = ((n * 7919) % 101) / 101, pan = r * 1.6 - 0.8, t = now + 0.1;
    this.next = now + 3 + 6 * r;
    if (n === 1) return;
    switch (this.world) {
      case 1: noise(this.ctx, this.out, t, { f: 380 + 500 * r, to: 300, q: 18, gain: 0.22, attack: 0.3, decay: 0.8, pan }); break;
      case 2: noise(this.ctx, this.out, t, { type: 'lowpass', f: 220, gain: 0.2, attack: 0.5, decay: 1.6, pan, rate: 0.4 }); break;
      case 3: modal(this.ctx, this.out, t, 700 + 900 * r, [1, 2.7], 0.02, 1.4, pan); break;
      case 4: modal(this.ctx, this.out, t, 150 + 130 * r, [1, 2.2, 3.7], 0.035, 0.8, pan); break;
      case 5: tone(this.ctx, this.out, t, { f: 1700 + 900 * r, to: 900, glide: 0.06, gain: 0.03, decay: 0.08, pan }); this.next = now + 0.4 + 2 * r; break;
    }
  }

  release(): void {
    const t = this.ctx.currentTime;
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + 0.8);
    for (const s of this.sources) s.stop(t + 0.9);
    setTimeout(() => this.out.disconnect(), 3000);
  }
}
