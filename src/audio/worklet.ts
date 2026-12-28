// AudioWorklet: the pod-racer voice of the ship. Two slow giant twins simulated in WASM
// (one per gondola), dressed with pipe resonances, a sub, plasma and fusion layers,
// a flanged turbine, a speeding "wub", afterburner and wind.
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor(options?: unknown);
}
declare function registerProcessor(name: string, ctor: unknown): void;

export interface ShipParams {
  rpm: number; load: number; health: number; speed: number; boost: number; air: number; alive: boolean;
  steer: number /* -1..1 */; choke: number /* 0..1, the landing */;
}

interface Wasm {
  memory: WebAssembly.Memory;
  _initialize?: () => void;
  ship_init(sr: number): number;
  ship_set(rpmLeft: number, rpmRight: number, throttle: number, health: number): void;
  ship_render(frames: number): number;
}

const TAU = Math.PI * 2;

/** Two-pole state variable filter; good enough for noise shaping. */
class Svf {
  low = 0; band = 0; high = 0;
  f = 0.1; d = 0.7;
  set(hz: number, q: number): void {
    this.f = 2 * Math.sin(Math.PI * Math.min(hz, sampleRate / 6) / sampleRate);
    this.d = 1 / q;
  }
  run(x: number): void {
    this.low += this.f * this.band;
    this.high = x - this.low - this.d * this.band;
    this.band += this.f * this.high;
  }
}

/** Band-pass with unit gain at its centre. */
const peak = (f: Svf, x: number): number => { f.run(x); return f.band * f.d; };

/** Everything that exists twice, once per gondola. */
class Pod {
  pipe = [new Svf(), new Svf(), new Svf()];
  wub = new Svf();
  knock = new Svf();
  low = 0; fast = 0; slow = 0; sub = 0; saw = 0; ringA = 0; ringB = 0; pulse = 0;
  dcX = 0; dcY = 0;
  constructor(hz: number[]) { hz.forEach((f, i) => this.pipe[i]!.set(f, [4.5, 3.5, 2.5][i]!)); }
}

class ShipProcessor extends AudioWorkletProcessor {
  private wasm: Wasm | null = null;
  private want: ShipParams = { rpm: 900, load: 0, health: 1, speed: 0, boost: 0, air: 0, alive: true, steer: 0, choke: 0 };
  private cur = { rpm: 900, load: 0, speed: 0, boost: 0, air: 0, live: 1, steer: 0, choke: 0, open: 0 };
  private pods = [new Pod([57, 128, 236]), new Pod([66, 152, 278])];
  private seed = 12345;
  private wubPhase = 0;
  private stutter = 0;
  private whistle = [0, 0];
  private sweep = 0;
  private flange = new Float32Array(1024);
  private at = 0;
  private hiss = new Svf();
  private arcF = [new Svf(), new Svf()];
  private arcClump = 0; private arcSpark = 0; private arcSide = 0;
  private roar = new Svf();
  private windL = new Svf();
  private windR = new Svf();
  private gustPhase = 0;
  private boosting = false;
  private drop = 0; private dropPhase = 0;       // afterburner thump
  private exhale = 0;                            // hiss on release
  private pops = 0; private popWait = 0; private pop = 0; private popPhase = 0; private popLp = 0;
  private deadFor = 0;

  constructor(options?: { processorOptions?: { wasm?: ArrayBuffer | null; params?: ShipParams } }) {
    super(options);
    const o = options?.processorOptions;
    if (o?.params) {
      this.want = o.params;
      Object.assign(this.cur, { rpm: o.params.rpm, load: o.params.load, speed: o.params.speed, air: o.params.air, steer: o.params.steer, choke: o.params.choke });
    }
    this.hiss.set(3600, 0.8);
    this.arcF[0]!.set(2100, 3); this.arcF[1]!.set(3100, 3);
    this.pods[0]!.knock.set(640, 2.5); this.pods[1]!.knock.set(820, 2.5);
    try {
      if (o?.wasm) {
        const mod = new WebAssembly.Module(o.wasm);
        const imports: Record<string, Record<string, () => number>> = {};
        for (const i of WebAssembly.Module.imports(mod)) (imports[i.module] ??= {})[i.name] = () => 0;
        const x = new WebAssembly.Instance(mod, imports).exports as unknown as Wasm;
        x._initialize?.();
        x.ship_init(48000);
        this.wasm = x;
      }
    } catch (e) {
      this.wasm = null;
      this.port.postMessage({ error: String(e) });
    }
    this.port.onmessage = (e: MessageEvent<ShipParams>) => { this.want = e.data; };
    this.port.postMessage({ ready: true, wasm: this.wasm !== null });
  }

  private noise(): number {
    let s = this.seed;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    this.seed = s;
    return (s | 0) / 2147483648;
  }

  process(_in: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0]!;
    const L = out[0]!, R = out[1] ?? out[0]!;
    const n = L.length, sr = sampleRate, dt = n / sr;
    const w = this.want, c = this.cur;
    const k = 1 - Math.exp(-dt / 0.035);
    c.rpm += (w.rpm - c.rpm) * k;
    c.load += (w.load - c.load) * k;
    c.speed += (w.speed - c.speed) * k;
    c.boost += (w.boost - c.boost) * k;
    c.air += (w.air - c.air) * k;
    c.steer += ((w.steer || 0) - c.steer) * k * 0.4;
    c.choke += ((w.choke || 0) - c.choke) * k;
    const running = w.alive && w.health > 0;
    c.live += ((running ? 1 : 0) - c.live) * k * 0.25;
    this.deadFor = running ? 0 : this.deadFor + dt;
    // The filter of the afterburner opens over a third of a second and shuts faster.
    c.open += (w.boost - c.open) * (1 - Math.exp(-dt / (w.boost > c.open ? 0.3 : 0.14)));

    // Afterburner edges: a falling thump on the way in, backfires and breath on the way out.
    if (!this.boosting && w.boost > 0.6 && running) { this.boosting = true; this.drop = 1; this.dropPhase = 0; this.pops = 0; }
    else if (this.boosting && w.boost < 0.3) { this.boosting = false; this.exhale = 1; this.pops = 7; this.popWait = 0.06; }
    const sick = running ? Math.max(0, (0.12 - w.health) / 0.12) : 0;
    if (sick > 0 && this.pops === 0 && (this.noise() + 1) * 0.5 < dt * (0.6 + 3 * sick)) this.pops = 1;
    if (this.pops > 0 && (this.popWait -= dt) <= 0) {
      this.pops--;
      this.popWait = 0.05 + 0.09 * (this.noise() + 1);
      this.pop = 0.55 + 0.4 * Math.abs(this.noise());
      this.popPhase = 0;
    }

    // Firing rate of the big twins: 18 Hz at idle, 45 Hz flat out, higher when they race in the air.
    const s = Math.min(1, c.speed / 100);
    const revs = Math.max(0, Math.min(1.35, (c.rpm - 900) / 2500));
    const fire = 18 + 27 * revs;
    const beat = 1.2 + 2.2 * s;
    const fl = fire * (1 + 0.07 * c.steer);
    const fr = (fire + beat) * (1 - 0.07 * c.steer);
    const gl = 1 + 0.28 * c.steer, gr = 1 - 0.28 * c.steer;

    // Raw gondola signals.
    let sim: Float32Array | null = null;
    if (this.wasm && this.deadFor < 3) {
      const x = this.wasm;
      // Two firings per two turns, so firings a second = rpm / 60.
      x.ship_set(fl * 60, fr * 60, 0.1 + 0.9 * c.load, w.alive ? w.health : 0);
      sim = new Float32Array(x.memory.buffer, x.ship_render(n), n * 2);
    }

    const tail = Math.max(0, 1 - this.deadFor / 2) ** 2;
    const level = (0.72 + 0.2 * c.load + 0.14 * revs) * tail;
    const wubRate = 2.3 + 6.7 * s + 1.5 * c.boost;
    const firing = [fl, fr];
    const gains = [gl, gr];
    // Small speakers need the upper pipe and the growl; the chest needs the sub.
    const bright = (1 - 0.6 * c.choke) * (1 - 0.15 * c.air);
    const subGain = 0.34 * (1 - 0.4 * c.air);
    const drive = 1.5 + 0.9 * c.load + 0.5 * c.boost;
    const bias = 0.38, rest = Math.tanh(drive * bias);
    const whistleHz = 520 + 1900 * s + 420 * c.boost + 380 * c.air;
    const whistleGain = (0.012 + 0.036 * s + 0.012 * c.air) * c.live;
    const ringGain = (0.035 + 0.075 * c.load + 0.04 * c.boost) * c.live;
    this.roar.set(180 + 2300 * c.open * c.open + 300 * s, 1.1);
    this.gustPhase += dt;
    const gust = 1 + 0.16 * Math.sin(this.gustPhase * 2.1) + 0.09 * Math.sin(this.gustPhase * 5.3);
    const wind = Math.min(1.2, s + 0.25 * c.air);
    this.windL.set(220 + 1500 * wind * gust, 0.8);
    this.windR.set(250 + 1400 * wind / gust, 0.8);
    const windGain = 0.10 * wind * wind * (1 + 0.35 * c.air);
    this.sweep += dt * 0.23;
    const tapL = sr * (0.0032 + 0.0026 * Math.sin(this.sweep * Math.PI * 2));
    const tapR = sr * (0.0032 + 0.0026 * Math.sin(this.sweep * Math.PI * 2 + 2.1));

    const side = [0, 0];
    for (let i = 0; i < n; i++) {
      this.wubPhase = (this.wubPhase + wubRate / sr) % 1;
      const wub = 0.5 - 0.5 * Math.cos(this.wubPhase * TAU);
      const wubOpen = wub * wub;
      for (let g = 0; g < 2; g++) {
        const p = this.pods[g]!, hz = firing[g]!;
        let x: number;
        if (sim) x = sim[2 * i + g]! * 0.36;
        else {
          // Without the module: a soft lopsided pulse train.
          p.pulse = (p.pulse + hz * 0.5 / sr) % 1;
          const a = p.pulse, b = (p.pulse + 0.625) % 1;
          x = (Math.exp(-a * 14) * Math.sin(a * 60) + 0.8 * Math.exp(-b * 14) * Math.sin(b * 60) + 0.1 * this.noise()) * c.live;
        }
        const mag = Math.abs(x);
        p.fast += 0.02 * (mag - p.fast);
        p.slow += 0.0015 * (mag - p.slow);
        p.low += 0.045 * (x - p.low);                   // about 350 Hz
        // Sub at the firing rate and its octave, breathing with the engine's own pulses.
        p.sub = (p.sub + hz / sr) % 1;
        const throb = Math.min(1.6, 0.55 + p.fast * 1.6);
        const sub = (Math.sin(p.sub * TAU) * 0.55 + Math.sin(p.sub * 2 * TAU + 0.7)) * subGain * throb * c.live;
        const pipes = peak(p.pipe[0]!, x) * 1.5 + peak(p.pipe[1]!, x) * 1.15 * bright + peak(p.pipe[2]!, x) * 0.95 * bright;
        const clank = peak(p.knock, Math.max(0, p.fast - p.slow) * this.noise()) * 1.1 * bright;
        const raw = p.low * 0.55 + pipes + sub;
        let y = (Math.tanh(drive * (raw + bias)) - rest) * 0.5 + clank + x * 0.07 * bright;
        // The wub: a saw two octaves of the firing rate through a filter that opens and shuts.
        p.saw = (p.saw + hz * 4 / sr) % 1;
        p.wub.set(140 + 620 * wubOpen, 3.2);
        p.wub.run(p.saw * 2 - 1);
        y = y * (0.78 + 0.34 * wub) + p.wub.low * (0.06 + 0.07 * s + 0.04 * c.load) * (0.35 + 0.65 * wub) * c.live;
        // Fusion drone: ring modulation locked to the firing rate.
        p.ringA = (p.ringA + hz * 7.5 / sr) % 1;
        p.ringB = (p.ringB + hz * 1.5 / sr) % 1;
        y += Math.sin(p.ringA * TAU) * Math.sin(p.ringB * TAU) * ringGain * (0.7 + 0.6 * wubOpen);
        // Asymmetry leaves an offset behind.
        const dc = y - p.dcX + 0.997 * p.dcY;
        p.dcX = y; p.dcY = dc;
        side[g] = dc * gains[g]!;
      }
      let l = side[0]! + side[1]! * 0.22;
      let r = side[1]! + side[0]! * 0.22;
      // Landing: the engines choke and catch again.
      if (c.choke > 0.01) {
        this.stutter = (this.stutter + 13 / sr) % 1;
        const duck = 1 - c.choke * (this.stutter < 0.5 ? 0.75 : 0.25);
        l *= duck; r *= duck;
      }
      l *= level; r *= level;

      // Turbine whistle through a slow flanger.
      this.whistle[0] = (this.whistle[0]! + whistleHz / sr) % 1;
      this.whistle[1] = (this.whistle[1]! + whistleHz * 1.006 / sr) % 1;
      this.hiss.run(this.noise());
      const tone = (Math.sin(this.whistle[0]! * TAU) + Math.sin(this.whistle[1]! * TAU)) * 0.5 + this.hiss.band * 0.8;
      const tl = this.flange[(this.at - (tapL | 0)) & 1023]!;
      const tr = this.flange[(this.at - (tapR | 0)) & 1023]!;
      this.flange[this.at] = tone + 0.55 * tl;
      this.at = (this.at + 1) & 1023;
      l += (tone + tl) * whistleGain;
      r += (tone + tr) * whistleGain;

      // Electric arc: clumps of sparks.
      if ((this.noise() + 1) * 0.5 < (3 + 8 * c.load + 6 * c.boost) / sr) { this.arcClump = 1; this.arcSide ^= 1; }
      this.arcClump *= 0.9993;
      if (this.arcClump > 0.02 && this.noise() > 0.985) this.arcSpark = this.arcClump;
      this.arcSpark *= 0.985;
      const arc = peak(this.arcF[this.arcSide]!, this.arcSpark * this.noise()) * 0.3 * c.live;
      l += arc * (this.arcSide ? 0.4 : 1);
      r += arc * (this.arcSide ? 1 : 0.4);

      // Afterburner: falling thump, then a sustained roar.
      let extra = 0;
      if (this.drop > 0.002) {
        this.dropPhase += (34 + 100 * this.drop * this.drop) / sr;
        extra += Math.sin(this.dropPhase * TAU) * Math.min(1, (1 - this.drop) * 60) * this.drop * 0.5;
        this.drop *= 0.99994;
      }
      this.roar.run(this.noise());
      if (c.open > 0.01) extra += this.roar.low * 0.2 * c.open * c.live;
      if (this.pop > 0.001) {
        this.popLp += 0.2 * (this.noise() - this.popLp);
        this.popPhase += (60 + 110 * this.pop) / sr;
        extra += this.popLp * this.pop * 0.9 + Math.sin(this.popPhase * TAU) * this.pop * 0.3;
        this.pop *= 0.9986;
      }
      let breathe = 0;
      if (this.exhale > 0.002) { breathe = this.hiss.high * this.exhale * 0.1; this.exhale *= 0.99991; }

      this.windL.run(this.noise());
      this.windR.run(this.noise());
      l += extra + breathe + this.windL.band * windGain;
      r += extra + breathe + this.windR.band * windGain;
      // Soft ceiling.
      L[i] = l > 0.5 || l < -0.5 ? Math.sign(l) * (0.5 + 0.42 * Math.tanh((Math.abs(l) - 0.5) / 0.42)) : l;
      R[i] = r > 0.5 || r < -0.5 ? Math.sign(r) * (0.5 + 0.42 * Math.tanh((Math.abs(r) - 0.5) / 0.42)) : r;
    }
    return true;
  }
}

registerProcessor('estela-ship', ShipProcessor);
