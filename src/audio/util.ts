// Small Web Audio helpers shared by effects, music and ambience.
export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Two seconds of white noise, shared by every voice of a context. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 0x2545f491;
    for (let i = 0; i < d.length; i++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      d[i] = (s | 0) / 2147483648;
    }
    noiseCache.set(ctx, b);
  }
  return b;
}

/** Attack then exponential-like decay to silence; returns the time the voice may stop. */
export function env(g: AudioParam, t: number, peak: number, attack: number, decay: number, hold = 0): number {
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak, t + attack);
  g.setValueAtTime(peak, t + attack + hold);
  g.setTargetAtTime(0, t + attack + hold, decay / 4);
  const end = t + attack + hold + decay * 1.6;
  g.linearRampToValueAtTime(0, end);
  return end;
}

function dispose(src: AudioScheduledSourceNode, nodes: AudioNode[]): void {
  src.onended = () => { src.disconnect(); for (const n of nodes) n.disconnect(); };
}

export interface ToneOpts {
  type?: OscillatorType; f: number; to?: number; glide?: number; gain: number; attack?: number; decay: number; hold?: number;
  lp?: number; lpTo?: number; q?: number; detune?: number; pan?: number;
  /** FM: modulator ratio and index (in multiples of the carrier frequency). */
  fm?: number; index?: number;
}

function panTo(ctx: BaseAudioContext, dest: AudioNode, pan: number | undefined, nodes: AudioNode[]): AudioNode {
  if (!pan) return dest;
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(pan, -1, 1);
  p.connect(dest);
  nodes.push(p);
  return p;
}

export function tone(ctx: BaseAudioContext, dest: AudioNode, t: number, o: ToneOpts): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const nodes: AudioNode[] = [g];
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + (o.glide ?? o.decay));
  if (o.detune) osc.detune.value = o.detune;
  const end = env(g.gain, t, o.gain, o.attack ?? 0.004, o.decay, o.hold);
  let head: AudioNode = osc;
  if (o.lp !== undefined) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = o.q ?? 0.7;
    f.frequency.setValueAtTime(o.lp, t);
    if (o.lpTo !== undefined) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + o.decay);
    head.connect(f);
    head = f;
    nodes.push(f);
  }
  head.connect(g);
  g.connect(panTo(ctx, dest, o.pan, nodes));
  if (o.fm !== undefined) {
    const mod = ctx.createOscillator();
    const depth = ctx.createGain();
    mod.frequency.value = o.f * o.fm;
    depth.gain.setValueAtTime(o.f * (o.index ?? 1), t);
    depth.gain.setTargetAtTime(o.f * (o.index ?? 1) * 0.08, t, o.decay / 4);
    mod.connect(depth).connect(osc.frequency);
    mod.start(t);
    mod.stop(end);
    dispose(mod, [depth]);
  }
  osc.start(t);
  osc.stop(end);
  dispose(osc, nodes);
}

export interface NoiseOpts {
  type?: BiquadFilterType; f: number; to?: number; q?: number; gain: number; attack?: number; decay: number; hold?: number;
  pan?: number; panTo?: number; rate?: number;
}

export function noise(ctx: BaseAudioContext, dest: AudioNode, t: number, o: NoiseOpts): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  src.playbackRate.value = o.rate ?? 1;
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f, t);
  if (o.to !== undefined) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.attack ?? 0.004) + (o.hold ?? 0) + o.decay);
  const g = ctx.createGain();
  const nodes: AudioNode[] = [f, g];
  const end = env(g.gain, t, o.gain, o.attack ?? 0.004, o.decay, o.hold);
  src.connect(f).connect(g);
  if (o.panTo !== undefined) {
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(o.pan ?? 0, t);
    p.pan.linearRampToValueAtTime(o.panTo, end);
    g.connect(p).connect(dest);
    nodes.push(p);
  } else g.connect(panTo(ctx, dest, o.pan, nodes));
  src.start(t, (t * 0.7919) % 1.9);
  src.stop(end);
  dispose(src, nodes);
}

/** Lanza un sonido ya horneado. `to` mueve el lado a lo largo de `glide` segundos. */
export function play(ctx: BaseAudioContext, dest: AudioNode, t: number, b: AudioBuffer | undefined, o: { gain: number; rate?: number; pan?: number; to?: number; glide?: number; lp?: number; /** Segundos hasta que se apaga, si no llega al final. */ dur?: number }): void {
  if (!b || o.gain <= 0) return; const s = ctx.createBufferSource(), g = ctx.createGain(), nodes: AudioNode[] = [g]; s.buffer = b; s.playbackRate.value = o.rate ?? 1; g.gain.value = o.gain; let h: AudioNode = s;
  if (o.lp !== undefined) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = o.lp; h.connect(f); h = f; nodes.push(f); } h.connect(g); const d = panTo(ctx, dest, o.pan ?? (o.to ? 0.001 : 0), nodes);
  if (o.to !== undefined && d !== dest) { const p = (d as StereoPannerNode).pan; p.setValueAtTime(clamp(o.pan ?? 0, -1, 1), t); p.linearRampToValueAtTime(clamp(o.to, -1, 1), t + (o.glide ?? 0.4)); } g.connect(d); s.start(t); if (o.dur) { g.gain.setValueAtTime(o.gain, t + o.dur); g.gain.setTargetAtTime(0, t + o.dur, 0.08); s.stop(t + o.dur + 0.6); } dispose(s, nodes);
}

/** Struck body: decaying sine partials. */
export function modal(ctx: BaseAudioContext, dest: AudioNode, t: number, f: number, ratios: number[], gain: number, decay: number, pan = 0): void {
  for (let i = 0; i < ratios.length; i++) {
    const hz = f * ratios[i]!;
    if (hz > 15000) continue;
    tone(ctx, dest, t, { f: hz, gain: gain / (1 + i * 0.7), decay: decay / (1 + i * 0.45), attack: 0.002, pan });
  }
}

/** Impulse response: filtered decaying noise with optional discrete early echoes. */
export function impulse(ctx: BaseAudioContext, seconds: number, damp: number, echoes: number[] = [], predelay = 0.008): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const b = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let s = c ? 0x1234567 : 0x7654321;
    let lp = 0;
    const start = Math.floor(sr * predelay);
    for (let i = start; i < len; i++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      const x = (i - start) / (len - start);
      const a = damp + (1 - damp) * 0.9 * (1 - x) * (1 - x);
      lp += a * ((s | 0) / 2147483648 - lp);
      d[i] = lp * Math.pow(1 - x, 3.2);
    }
    for (let e = 0; e < echoes.length; e++) {
      const at = Math.floor(sr * echoes[e]! * (c ? 1.07 : 1));
      for (let i = 0; i < 60 && at + i < len; i++) d[at + i]! += (i % 2 ? -0.5 : 0.8) * Math.pow(0.66, e) * (1 - i / 60);
    }
  }
  return b;
}
