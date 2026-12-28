// The audio system of Stellar Zero. Everything is synthesized at run time.
import { Ambience } from './ambience.ts';
import { bake, type Baked } from './bake.ts';
import { Booms } from './booms.ts';
import { Drive } from './drive.ts';
import { playEvent } from './fx.ts';
import { Graph, type Volumes } from './graph.ts';
import { MENU, Music, SONGS } from './music.ts';
import { Passers, type P, type Passer } from './passers.ts';
import { Rush } from './rush.ts';
import { clamp, noiseBuffer } from './util.ts';
import type { ShipParams } from './worklet.ts';

export type { Volumes };
export interface ShipAudio { speed: number /* m/s 0..100 */; load: number /* 0..1 */; airborne: boolean; airTime: number; fuel: number /*0..1*/; boost: number /*0..1*/; tunnel: number /*0..1 enclosed*/; alive: boolean; vx: number; /** Velocidad real en m/s, sin comprimir, y vertical. */ v?: number; vy?: number }
export type AudioEvent =
  | { t: 'jump'; q: number /*0..1 rebound quality*/; chain: number } | { t: 'land'; v: number /*fall speed m/s*/; surf: string } | { t: 'graze' } | { t: 'near' } | { t: 'cell' } | { t: 'crash' } | { t: 'fall' } | { t: 'boost' } | { t: 'shatter' } | { t: 'collapse'; pan: number; dist: number } | { t: 'machine'; kind: 'press' | 'blade' | 'crane'; pan: number; dist: number } | { t: 'launch'; v: number /* m/s hacia arriba */ } | { t: 'barrier' /* se rompe la barrera: onda a 86 y 104 m/s */ } | { t: 'shot' | 'boom' | 'ram' | 'zap' | 'pasa' | 'bocina' | 'bramido' | 'crujido'; pan: number; dist: number; mine?: boolean; /** Tamaño de la explosión (1, un coche; 4, el Caudillo). Si viene, `dist` es metros partido por su raíz. */ k?: number } | { t: 'thunder'; dist: number } | { t: 'finish' } | { t: 'lowfuel' } | { t: 'empty' } | { t: 'tilt' } | { t: 'ui'; k: 'move' | 'ok' | 'back' };

const LOOKAHEAD = 0.18;
/** Lo que tiene que golpear: va por fuera del compresor de la cama. */
const HITS = new Set<AudioEvent['t']>(['land', 'launch', 'barrier', 'crash', 'ram', 'near', 'pasa', 'collapse', 'crujido', 'bramido', 'thunder']);

export class GameAudio {
  private ctx: AudioContext | null = null;
  private graph: Graph | null = null;
  private starting: Promise<void> | null = null;
  private drive = new Drive();
  private params: ShipParams = { rpm: 900, load: 0, health: 1, speed: 0, boost: 0, air: 0, alive: true, steer: 0, choke: 0 };
  private music: Music | null = null;
  private ambience: Ambience | null = null;
  private world = 0;
  private bpm = SONGS[0]!.bpm;
  private worldSet = false;
  private intensity = 0.5;
  private volumes: Volumes = { master: 1, engine: 1, music: 1, fx: 1 };
  private paused = false;
  private mode: 'off' | 'game' | 'menu' = 'off';
  private origin = 0;           // context time of beat 0
  private originTarget = 0;
  private nextStep = 0;
  private beat = -1;
  private pausedAt = 0;
  private lastPlayed = new Map<string, number>();
  private baked: Baked | null = null;
  private booms: Booms | null = null;
  private passers: Passers | null = null;
  private rush: Rush | null = null;
  private flying = false;
  private jumpAt = -9;
  private seen = 0; private quiet = true;
  onBeat?: (beat: number) => void;

  static create(): GameAudio { return new GameAudio(); }

  /** Call on a user gesture. Builds the audio graph the first time; never throws. */
  async resume(): Promise<void> {
    try {
      if (!this.starting) this.starting = this.build();
      await this.starting;
      if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume();
    } catch (err) {
      console.warn('[audio] silent:', err);
    }
  }

  private async build(): Promise<void> {
    try {
      const ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
      void ctx.resume();
      this.ctx = ctx;
      const graph = new Graph(ctx);
      this.graph = graph;
      graph.setVolumes(this.volumes);
      graph.setPaused(this.paused);
      this.applyWorld();
      setInterval(() => this.tick(), 25);
      void this.prepara();
      const pending = this.mode;
      if (pending === 'menu') this.menuMusic();
      else if (pending === 'game') this.startMusic(this.pendingSimTime);
      try {
        const url = (await import('./worklet.ts?worker&url')).default;
        const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
        let wasm: ArrayBuffer | null = null;
        try {
          const res = await fetch(`${base}audio/ship_engine.wasm`);
          if (res.ok) wasm = await res.arrayBuffer();
        } catch { /* the worklet has its own fallback */ }
        await graph.addShip(url, wasm, this.params);
      } catch (err) {
        console.warn('[audio] no engine sound:', err);
      }
    } catch (err) {
      console.warn('[audio] silent:', err);
      this.ctx = null;
      this.graph = null;
    }
  }

  /** Hornea los sonidos; `now`, de un tirón (pruebas). Mientras tanto suenan los sencillos. */
  private async prepara(now = false): Promise<void> {
    const g = this.graph; if (!g) return;
    try { const b = await bake(g.ctx.sampleRate, now); this.baked = b; this.booms = new Booms(g.ctx, g.hitIn, b); this.passers = new Passers(g.ctx, g.hitIn, b); this.rush = new Rush(g, b); } catch (err) { console.warn('[audio] sin sonidos horneados:', err); }
  }
  private blast(t: number, k: number, d: number, pan: number): void {
    const g = this.graph!, w = this.booms!.hit(t, k, d, pan), at = t + Math.max(0, d - 15) / 340; if (w <= 0) return; g.duck(w, at); if (d < 17 && w > 0.72) g.deafen(clamp((w - 0.6) / 0.7, 0, 1), at);
  }
  /** Saqueadores en escena: cada motor suena donde está. `o`, quien escucha; `R` y `F`, su derecha y su frente. */
  traffic(list: readonly Passer[], o: P, R: P, F: P, dt: number): void { if (!this.paused && this.ctx?.state === 'running') this.passers?.update(list, o, R, F, dt); }
  /** Pórticos del nivel, metro de la nave y velocidad: cada uno da su latigazo de aire. */
  arches(list: readonly { s: number }[], s: number, v: number): void { if (!this.paused && this.ctx?.state === 'running') this.passers?.arches(list, s, v); }

  setShip(s: ShipAudio, dt: number): void {
    this.params = this.drive.update(s, dt);
    if (!this.graph) return;
    this.seen = this.ctx!.currentTime; this.quiet = false;
    this.rush?.update(s.alive ? s.v ?? (s.speed > 80 ? 80 + (s.speed - 80) / 0.45 : s.speed) : 0, this.params.air, dt);
    // en el aire sin haber saltado y subiendo: lo ha lanzado una rampa
    if (s.airborne && !this.flying && s.alive && (s.vy ?? 0) > 5 && this.ctx!.currentTime - this.jumpAt > 0.25) this.event({ t: 'launch', v: s.vy! }); this.flying = s.airborne;
    this.graph.ship?.port.postMessage(this.params);
    this.graph.setTunnel(clamp(s.tunnel, 0, 1));
    this.tickBeat();
  }

  private beast: { g: GainNode; pulse: GainNode; lp: BiquadFilterNode; grind: GainNode } | null = null;
  /** Rugido continuo de la Cosechadora: motor hondo, rodillos y chapa que chirría. 0 callada, 1 encima. */
  roar(k: number): void {
    const g = this.graph, ctx = this.ctx; if (!g || !ctx || ctx.state !== 'running') return;
    this.music?.setDanger(this.mode === 'game' ? clamp((k - 0.1) / 0.55, 0, 1) : 0, ctx.currentTime);
    if (!this.beast) {
      const out = ctx.createGain(), lp = ctx.createBiquadFilter(), src = ctx.createBufferSource(), grind = ctx.createGain(), bp = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), depth = ctx.createGain(); out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 90; lp.Q.value = 2; src.buffer = noiseBuffer(ctx); src.loop = true; src.playbackRate.value = 0.5; src.connect(lp); lp.connect(out);
      for (const [f, a] of [[27.5, 0.5], [41.4, 0.3], [55.6, 0.16]] as const) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; v.gain.value = a * 0.4; o.connect(v); v.connect(lp); o.start(); }
      bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 5; grind.gain.value = 0; src.connect(bp); bp.connect(grind); grind.connect(out); lfo.type = 'square'; lfo.frequency.value = 5.5; depth.gain.value = 0; lfo.connect(depth); depth.connect(grind.gain); lfo.start(); src.start(); const pulse = ctx.createGain(); out.connect(pulse).connect(g.sfxIn); this.beast = { g: out, pulse, lp, grind };
    }
    if (this.music) this.music.throb = this.beast.pulse.gain;
    const b = this.beast, t = ctx.currentTime; b.g.gain.setTargetAtTime(this.paused ? 0 : k * k * 0.85, t, 0.15); b.lp.frequency.setTargetAtTime(80 + 420 * k * k, t, 0.2); b.grind.gain.setTargetAtTime(k * k * 1.1, t, 0.2);
  }

  event(e: AudioEvent): void {
    this.drive.note(e);
    const g = this.graph, ctx = this.ctx;
    if (!g || !ctx || ctx.state !== 'running') return;
    if (this.paused && e.t !== 'ui') return;
    const now = ctx.currentTime;
    // Contact events can arrive every frame; keep them from piling up.
    if (e.t === 'jump') this.jumpAt = now;
    if (e.t === 'boom' && this.booms) { const k = e.k ?? 1; this.blast(now + 0.005, k, Math.max(0, e.dist) * Math.sqrt(k), e.pan); return; }
    if (e.t === 'pasa' && this.passers?.recent(now)) return;
    const gap = e.t === 'pasa' ? 0.12 : e.t === 'boost' ? 0.4 : e.t === 'shot' ? 0.045 : e.t === 'graze' ? 0.09 : e.t === 'ui' ? 0.025 : e.t === 'collapse' ? 0.25 : e.t === 'machine' ? 0.05 : 0.02;
    const key = e.t === 'machine' ? e.kind : e.t;
    if (now - (this.lastPlayed.get(key) ?? -1) < gap) return;
    this.lastPlayed.set(key, now);
    playEvent(ctx, e.t === 'ui' ? g.uiIn : HITS.has(e.t) ? g.hitIn : g.sfxIn, e, now + 0.005, SONGS[this.mode === 'menu' ? MENU : this.world]!, this.baked);
    if (e.t === 'crash' && this.booms) { this.blast(now + 0.005, 3, 2, 0); g.deafen(1, now + 0.005); }
    else if (e.t === 'ram') g.duck(0.85 / (1 + e.dist / 14), now); else if (e.t === 'land' && e.v > 17) g.duck(clamp(e.v / 42, 0, 0.75), now); else if (e.t === 'barrier') g.duck(0.8, now); else if (e.t === 'collapse') g.duck(0.8 / (1 + e.dist / 25), now);
  }

  setWorld(index: number, bpm: number): void {
    const world = clamp(Math.floor(index) || 0, 0, 6);
    const changed = world !== this.world || bpm !== this.bpm || !this.worldSet;
    this.world = world;
    this.bpm = bpm;
    this.worldSet = true;
    if (changed) this.applyWorld();
  }

  private applyWorld(): void {
    const g = this.graph;
    if (!g) return;
    g.setRoom(this.mode === 'menu' ? MENU : this.world);
    this.ambience?.release();
    this.ambience = this.worldSet && this.mode !== 'menu' ? new Ambience(g.ctx, g.ambienceIn, this.world) : null;
  }

  private pendingSimTime = 0;

  private newMusic(song: number, bpm: number): void {
    const g = this.graph!;
    this.music?.release(g.ctx.currentTime);
    this.music = new Music(g.ctx, g.musicIn); this.music.heart = g.hitIn;
    this.music.setSong(song, bpm);
    this.music.intensity = this.intensity;
    this.beat = -1;
  }

  private latency(): number { return this.ctx?.outputLatency || 0; }

  startMusic(simTime: number): void {
    const wasMenu = this.mode === 'menu';
    this.mode = 'game';
    this.pendingSimTime = simTime;
    if (!this.ctx || !this.graph) return;
    if (wasMenu || !this.ambience) this.applyWorld();
    this.newMusic(this.world, this.bpm);
    const now = this.ctx.currentTime;
    this.origin = this.originTarget = now - simTime - this.latency();
    this.pausedAt = this.paused ? now : 0;
    this.nextStep = Math.max(0, Math.ceil((now + 0.01 - this.origin) / this.music!.stepSeconds));
    this.tick();
  }

  syncMusic(simTime: number): void {
    this.pendingSimTime = simTime;
    if (!this.ctx || !this.music || this.mode !== 'game' || this.paused) return;
    const want = this.ctx.currentTime - simTime - this.latency();
    const error = want - this.origin;
    if (Math.abs(error) > 0.6) {          // a jump in time: realign at once
      this.origin = this.originTarget = want;
      this.nextStep = Math.max(0, Math.ceil((this.ctx.currentTime + 0.05 - want) / this.music.stepSeconds));
      this.beat = -1;
    } else if (Math.abs(error) > 0.04) this.originTarget = want;
  }

  setIntensity(x: number): void {
    this.intensity = clamp(x, 0, 1);
    if (this.music) this.music.intensity = this.intensity;
  }

  /** Fuera de la carrera no quedan motores, viento ni máquina. */
  private hush(): void { this.passers?.silence(); this.rush?.silence(); this.roar(0); }

  menuMusic(): void {
    if (this.mode === 'menu' && this.music) return;
    this.mode = 'menu'; this.hush();
    if (!this.ctx || !this.graph) return;
    this.applyWorld();
    this.newMusic(MENU, SONGS[MENU]!.bpm);
    this.origin = this.originTarget = this.ctx.currentTime + 0.08;
    this.nextStep = 0;
    this.tick();
  }

  stopMusic(): void {
    this.mode = 'off'; this.hush();
    if (this.ctx) this.music?.release(this.ctx.currentTime);
    this.music = null;
  }

  setPaused(p: boolean): void {
    if (p === this.paused) return;
    this.paused = p;
    if (!this.ctx || !this.graph) return;
    this.graph.setPaused(p);
    // The song holds its place while the game is paused.
    if (p) this.pausedAt = this.ctx.currentTime;
    else if (this.pausedAt) {
      const d = this.ctx.currentTime - this.pausedAt;
      this.origin += d;
      this.originTarget += d;
      this.pausedAt = 0;
    }
  }

  setVolumes(v: Volumes): void {
    this.volumes = { ...v };
    this.graph?.setVolumes(v);
  }

  private tickBeat(): void {
    const ctx = this.ctx, m = this.music;
    if (!ctx || !m || (this.paused && this.mode === 'game')) return;
    const b = Math.floor((ctx.currentTime - this.latency() - this.origin) / (m.stepSeconds * 4));
    if (b > this.beat && b >= 0) { this.beat = b; this.onBeat?.(b); }
  }

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    this.ambience?.tick(now);
    // cargando otro nivel nadie mueve la nave: que no se quede colgado el viento ni un motor enemigo
    if (!this.quiet && now - this.seen > 0.4) { this.quiet = true; this.hush(); }
    const m = this.music;
    if (!m || (this.paused && this.mode === 'game')) return;
    // Drift correction: move at most a millisecond per tick, which is inaudible.
    this.origin += clamp(this.originTarget - this.origin, -0.001, 0.001);
    // Background tabs throttle timers; look further ahead there.
    const ahead = typeof document !== 'undefined' && document.hidden ? 1.3 : LOOKAHEAD;
    const sd = m.stepSeconds;
    const behind = Math.ceil((now - this.origin) / sd);
    if (this.nextStep < behind) this.nextStep = behind;
    while (this.origin + this.nextStep * sd < now + ahead) {
      if (this.nextStep >= 0) m.step(this.nextStep, Math.max(now, this.origin + this.nextStep * sd));
      this.nextStep++;
    }
    this.tickBeat();
  }
}
