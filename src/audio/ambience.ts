// One quiet looping bed per world plus a few sporadic details.
import { banda } from './bake.ts';
import { noise, noiseBuffer, modal, play, tone } from './util.ts';

interface Layer { type: BiquadFilterType; f: number; q: number; gain: number; lfo: number; depth: number; buffer?: 'rain' | 'embers'; /** Bucle horneado (bake-selva.ts); entra cuando sale del horno. */ banda?: string; rate?: number }
const BEDS: Layer[][] = [
  [{ type: 'bandpass', f: 520, q: 0.7, gain: 0.09, lfo: 0.09, depth: 220 }],
  [{ type: 'bandpass', f: 900, q: 2.2, gain: 0.07, lfo: 0.13, depth: 320 }, { type: 'lowpass', f: 160, q: 0.7, gain: 0.06, lfo: 0.05, depth: 40 }],
  [{ type: 'bandpass', f: 260, q: 0.9, gain: 0.13, lfo: 0.07, depth: 110 }],
  [{ type: 'lowpass', f: 90, q: 3, gain: 0.12, lfo: 0.04, depth: 30 }],
  [{ type: 'lowpass', f: 140, q: 1.2, gain: 0.17, lfo: 0.6, depth: 45 }, { type: 'highpass', f: 1500, q: 0.7, gain: 0.07, lfo: 0, depth: 0, buffer: 'embers' }],
  [{ type: 'highpass', f: 1800, q: 0.5, gain: 0.05, lfo: 0.11, depth: 300 }, { type: 'highpass', f: 900, q: 0.7, gain: 0.09, lfo: 0, depth: 0, buffer: 'rain' }],
  [{ type: 'bandpass', f: 700, q: 0.6, gain: 0.06, lfo: 0.08, depth: 260 }],
  [{ type: 'bandpass', f: 380, q: 0.6, gain: 0.08, lfo: 0.06, depth: 140 }, { type: 'lowpass', f: 120, q: 0.9, gain: 0.1, lfo: 0, depth: 0 }], // la presa: aire y agua lejana
  [{ type: 'lowpass', f: 210, q: 0.8, gain: 0.17, lfo: 0.11, depth: 90 }, { type: 'bandpass', f: 1250, q: 0.8, gain: 0.05, lfo: 0.17, depth: 520 }, { type: 'highpass', f: 1300, q: 0.7, gain: 0.07, lfo: 0, depth: 0, buffer: 'rain' }], // Marejada: mar hondo, viento que silba y lluvia
  [{ type: 'bandpass', f: 460, q: 0.5, gain: 0.1, lfo: 0.21, depth: 190 }, { type: 'lowpass', f: 115, q: 1.6, gain: 0.15, lfo: 0.9, depth: 28 }], // el Convoy: aire de carretera y ruedas por debajo
  [{ type: 'lowpass', f: 74, q: 4, gain: 0.17, lfo: 0.23, depth: 16 }, { type: 'bandpass', f: 285, q: 7, gain: 0.12, lfo: 0.31, depth: 24 }, { type: 'highpass', f: 1900, q: 0.7, gain: 0.05, lfo: 0, depth: 0, buffer: 'embers' }], // la Garganta: tripas de máquina
  [{ type: 'highpass', f: 1500, q: 0.6, gain: 0.05, lfo: 0, depth: 0, banda: 'insectos' }, { type: 'bandpass', f: 2300, q: 0.6, gain: 0.034, lfo: 0.12, depth: 900 }, { type: 'lowpass', f: 330, q: 0.6, gain: 0.1, lfo: 0.05, depth: 60 }], // la Selva: insectos, hojas y una cascada lejos
  [{ type: 'lowpass', f: 82, q: 2.2, gain: 0.11, lfo: 0.06, depth: 10 }, { type: 'bandpass', f: 410, q: 5, gain: 0.03, lfo: 0, depth: 0 }], // la Luna: la nave por dentro, nada más
  [{ type: 'bandpass', f: 640, q: 1.1, gain: 0.06, lfo: 0.07, depth: 330 }, { type: 'lowpass', f: 150, q: 0.7, gain: 0.07, lfo: 0.05, depth: 40 }], // el Bosque blanco: viento en las copas, y nada más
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
  private espera: Layer[] = [];

  constructor(ctx: BaseAudioContext, dest: AudioNode, world: number) {
    this.ctx = ctx;
    this.world = world;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, ctx.currentTime);
    this.out.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2);
    this.out.connect(dest);
    for (const l of BEDS[world] ?? []) if (l.banda) this.espera.push(l); else this.capa(l);
  }

  private capa(l: Layer): void {
    const { ctx } = this;
    {
      const src = ctx.createBufferSource();
      src.buffer = l.banda ? banda[l.banda]! : l.buffer === 'rain' ? grains(ctx, 260, 0.006) : l.buffer === 'embers' ? grains(ctx, 14, 0.012) : noiseBuffer(ctx);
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
    if (this.espera.length && banda[this.espera[0]!.banda!]) this.capa(this.espera.shift()!);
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
      case 7: noise(this.ctx, this.out, t, { type: 'lowpass', f: 300, to: 120, gain: 0.16, attack: 0.6, decay: 2, pan, rate: 0.6 }); break;
      case 8: noise(this.ctx, this.out, t, { type: 'lowpass', f: 380, to: 60, q: 0.8, gain: 0.3, attack: 0.15, decay: 3, pan, rate: 0.6 }); break;
      case 9: if (n % 3) for (let k = 0; k < 4; k++) play(this.ctx, this.out, t + [0, 0.11, 0.42, 0.53][k]!, banda[k % 2 ? 'via2' : 'via'], { gain: 0.09, rate: 0.8, pan, lp: 1500 }); else play(this.ctx, this.out, t, banda.bocina, { gain: 0.07, rate: 0.7 + 0.2 * r, pan, to: -pan, glide: 1.8, lp: 1100 }); break;
      case 10: play(this.ctx, this.out, t, banda[n % 3 === 0 ? 'martillo' : 'gemido'], { gain: n % 3 === 0 ? 0.13 : 0.17, rate: 0.6 + 0.3 * r, pan, lp: 700 }); break;
      case 11: { // un pájaro enorme que cruza, una rama que cede o el viento en las hojas
        const q = n % 4; if (q === 1) play(this.ctx, this.out, t, banda.ave, { gain: 0.17, rate: 0.5 + 0.35 * r, pan, to: -pan, glide: 2.4, lp: 1700 }); else if (q === 3) play(this.ctx, this.out, t, banda.cruje, { gain: 0.17, rate: 0.5 + 0.2 * r, pan, lp: 1300 }); else play(this.ctx, this.out, t, banda.hojas, { gain: 0.11, rate: 0.55 + 0.2 * r, pan, to: -pan * 0.5, glide: 1.5 }); this.next = now + 1.8 + 3.5 * r; break; }
      case 13: { // una rama que cruje, su carga de nieve que cae o el lago que canta muy lejos
        const q = n % 4; if (q === 0) play(this.ctx, this.out, t, banda.grieta, { gain: 0.07, rate: 0.7 + 0.2 * r, pan, lp: 1500 }); else if (q === 2) play(this.ctx, this.out, t, banda.descarga, { gain: 0.2, rate: 0.8 + 0.3 * r, pan }); else { play(this.ctx, this.out, t, banda.cruje, { gain: 0.15, rate: 0.62 + 0.25 * r, pan, dur: 0.5 + 0.7 * r }); if (q === 3) play(this.ctx, this.out, t + 1, banda.descarga, { gain: 0.16, pan }); } break; }
      case 12: if (n % 3) modal(this.ctx, this.out, t, 170 + 140 * r, [1, 2.3, 4.1], 0.035, 0.5, pan * 0.5); else tone(this.ctx, this.out, t, { f: 1250, gain: 0.008, attack: 0.004, decay: 0.05, hold: 0.09, pan: pan * 0.4 }); break;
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
