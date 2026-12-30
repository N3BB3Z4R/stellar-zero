// The mixing graph, built on any audio context (live or offline).
import { impulse } from './util.ts';
import type { ShipParams } from './worklet.ts';

export interface Volumes { master: number; engine: number; music: number; fx: number }

// Fixed balance between the buses, before the user's volumes.
const TRIM = { engine: 0.78, music: 0.5, fx: 0.85, ambience: 0.7, hit: 1.25 };
/** Cuánto baja la cama (motor, música y ambiente, ya mezclados como siempre) para que los golpes tengan sitio por encima. */
const BED = 0.68;
const OPEN = 23900;
/** Con cuánto entra la cama en su compresor: el volumen general de fábrica, con el que se afinó el motor. */
const PRE = 0.8;

/** Un compresor de Web Audio sube el nivel por su cuenta; este número lo deja como estaba (medido con oido.ts). */
const LIMIT_UNDO = 0.777;

// Per world reverb: seconds, damping (lower = darker), wet amount.
const ROOMS: [number, number, number][] = [
  [2.4, 0.35, 0.22], [2.8, 0.5, 0.26], [3.4, 0.14, 0.28], [3.8, 0.25, 0.34], [1.8, 0.2, 0.2], [2.2, 0.22, 0.24], [2.6, 0.4, 0.24], [3.2, 0.4, 0.26], [3.0, 0.28, 0.26], [1.9, 0.34, 0.2], [3.6, 0.16, 0.32], [3.3, 0.24, 0.28], [1.1, 0.12, 0.1], [0.75, 0.1, 0.1], [3.0, 0.3, 0.3], // mar abierto, carretera, dentro de la máquina, selva, Luna y nieve, que se lo come todo; el último, el menú
];

ROOMS[9] = [1.7, 0.45, 0.15]; // el convoy: campo abierto

export class Graph {
  readonly ctx: BaseAudioContext;
  readonly engineIn: GainNode;
  readonly sfxIn: GainNode;
  readonly uiIn: GainNode;
  readonly ambienceIn: GainNode;
  readonly musicIn: GainNode;
  /** Golpes (explosiones, choques, pasadas, aterrizajes): no pasan por el compresor de la cama, así conservan la pegada. */
  readonly hitIn: GainNode;
  readonly windIn: GainNode;
  /** Los avisos: suenan como los golpes, pero ni el agua ni el vacío los tapan. */
  readonly avisoIn: GainNode;
  /** Lo que se oye dentro del casco (latido, aliento, radio): sin sala y sin filtros. */
  readonly dentroIn: GainNode;
  readonly musicOut: GainNode;
  readonly boomVol: GainNode;
  private avisoVol: GainNode; private dentroVol: GainNode; private mojado: BiquadFilterNode; private golpeLp: BiquadFilterNode; private motorLp: BiquadFilterNode; private fxLp: BiquadFilterNode; private golpeG: GainNode; private aguaG: GainNode; private nieveLp: BiquadFilterNode; private motorG: GainNode; private fxG: GainNode; private caveG: GainNode; private agua = 0; private vac = 0;
  private bed: GainNode;
  private aside: GainNode;
  private outVol: GainNode;
  private deaf: BiquadFilterNode;
  private tunLp: BiquadFilterNode;
  private tunGain: GainNode;
  private musicDuck: GainNode;
  private ducked = { t: -9, k: 0 };
  private deafAt = -9;
  ship: AudioWorkletNode | null = null;
  private master: GainNode;
  private engineVol: GainNode;
  private fxVol: GainNode;
  private musicVol: GainNode;
  private gates: GainNode[];
  private caveSend: GainNode;
  private rooms: (ConvolverNode | null)[] = [];
  private roomSend: GainNode;
  private roomReturn: GainNode;
  private room: ConvolverNode | null = null;
  private tunnel = 0;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const gain = (v: number, to: AudioNode): GainNode => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    // Master: gentle compression, then a soft knee that can never reach full scale.
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = (i - 1024) / 1024, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= 0.62 ? a : 0.62 + 0.27 * Math.tanh((a - 0.62) / 0.27));
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    shaper.connect(ctx.destination);
    // Tope rápido para cuando coinciden cama y golpes; `undo` deshace la ganancia que el compresor añade por su cuenta.
    const top = ctx.createDynamicsCompressor(); top.threshold.value = -6; top.knee.value = 6; top.ratio.value = 14; top.attack.value = 0.002; top.release.value = 0.14;
    // El volumen general va al final: así la mezcla (motor, golpes, música) es la misma a cualquier volumen.
    this.outVol = gain(1, shaper);
    const undo = gain(LIMIT_UNDO, this.outVol); top.connect(undo);
    const bedOut = gain(BED, top);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;
    comp.connect(bedOut);
    this.master = gain(PRE, comp);
    // Oído tapado: transparente salvo justo después de una explosión pegada.
    this.deaf = ctx.createBiquadFilter(); this.deaf.type = 'lowpass'; this.deaf.Q.value = 0.5; this.deaf.frequency.value = OPEN; const lp = (to: AudioNode): BiquadFilterNode => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = OPEN; f.connect(to); return f; }; this.aguaG = gain(1, this.master); this.mojado = lp(this.aguaG); this.deaf.connect(this.mojado); // el agua tapa la cama y también sus ecos
    this.aside = gain(1, this.deaf); this.vacioG = gain(1, this.aside); this.bed = gain(1, this.vacioG);
    this.golpeG = gain(1, top); this.golpeLp = lp(this.golpeG); this.boomVol = gain(TRIM.hit * PRE, this.golpeLp); this.avisoVol = gain(TRIM.hit * PRE, top); this.dentroVol = gain(TRIM.hit * PRE, top);

    this.engineVol = gain(TRIM.engine, this.bed);
    this.fxVol = gain(TRIM.fx, this.bed);
    this.musicOut = gain(1, this.bed);
    this.tunLp = ctx.createBiquadFilter(); this.tunLp.type = 'lowpass'; this.tunLp.Q.value = 0.6; this.tunLp.frequency.value = OPEN; this.lenLp = ctx.createBiquadFilter(); this.lenLp.type = 'lowpass'; this.lenLp.Q.value = 0.9; this.lenLp.frequency.value = OPEN; this.ahogoLp = lp(this.musicOut); this.nieveLp = lp(this.ahogoLp); this.lenLp.connect(this.nieveLp); this.tunLp.connect(this.lenLp);
    this.tunGain = gain(1, this.tunLp);
    this.musicDuck = gain(1, this.tunGain);
    this.musicVol = gain(TRIM.music, this.musicDuck);

    this.motorG = gain(1, this.engineVol); this.motorLp = lp(this.motorG); this.fxG = gain(1, this.fxVol); this.fxLp = lp(this.fxG);
    this.motorOla = gain(1, this.motorLp); this.engineIn = gain(0, this.motorOla);
    const sfxGate = gain(1, this.fxLp);
    const ambGate = gain(1, this.fxLp);
    const musicGate = gain(1, this.musicVol);
    const hitGate = gain(1, this.boomVol), windGate = gain(1, this.fxLp); this.avisoIn = gain(1, this.avisoVol); this.dentroIn = gain(1, this.dentroVol);
    this.hitIn = hitGate; this.windIn = windGate;
    this.gates = [sfxGate, ambGate, musicGate, hitGate, windGate, this.avisoIn, this.dentroIn];
    this.sfxIn = sfxGate;
    this.uiIn = gain(1, this.fxVol);
    this.ambienceIn = gain(TRIM.ambience, ambGate);
    this.musicIn = musicGate;

    // Tunnel: engine and effects echo off close walls.
    const cave = ctx.createConvolver();
    cave.buffer = impulse(ctx, 1.3, 0.22, [0.043, 0.079, 0.131, 0.197]);
    this.caveG = gain(1, this.mojado); cave.connect(this.caveG);
    this.caveSend = gain(0, cave);
    this.engineVol.connect(this.caveSend);
    this.fxVol.connect(this.caveSend);
    this.boomVol.connect(this.caveSend); this.avisoVol.connect(this.caveSend);

    this.roomReturn = gain(1, this.mojado);
    this.roomSend = ctx.createGain();
    this.fxVol.connect(this.roomSend);
    this.musicOut.connect(this.roomSend);
    this.boomVol.connect(this.roomSend); this.avisoVol.connect(this.roomSend);
  }

  /** La música se aparta un instante (y lo demás, un pelín) cuando algo grande revienta. `w`, lo que impone: 0..1,5. */
  duck(w: number, t: number): void {
    const k = Math.min(1, Math.max(0, (w - 0.42) / 0.6)); if (k < 0.05) return;
    if (this.ducked.k * Math.exp(-Math.max(0, t - this.ducked.t) / 0.35) > k) return;
    this.ducked = { t, k }; const hold = t + 0.09 + 0.13 * k;
    for (const [p, amt, back] of [[this.musicDuck.gain, 0.62, 0.2 + 0.12 * k], [this.bed.gain, 0.36, 0.14 + 0.08 * k]] as const) { p.cancelScheduledValues(t); p.setTargetAtTime(1 - amt * k, t, 0.012); p.setTargetAtTime(1, hold, back); }
  }
  private motorOla: GainNode;
  /** El motor le cede el sitio al golpe de la ola (Marejada) y vuelve en un pulso. */
  cede(t: number): void { const p = this.motorOla.gain; p.setTargetAtTime(0.42, Math.max(0, t - 0.03), 0.012); p.setTargetAtTime(1, t + 0.13, 0.11); }
  /** Un aviso pide sitio: la cama baja 5 dB durante `sec` segundos y vuelve sola. */
  aparta(t: number, sec: number): void { const p = this.aside.gain; p.cancelScheduledValues(t); p.setTargetAtTime(0.56, t, 0.03); p.setTargetAtTime(1, t + sec, 0.12); }
  /** Explosión pegada: la cama se queda sorda medio segundo y vuelve sola. No se encadena, para que nunca sea un estado permanente. */
  deafen(k: number, t: number): void {
    if (t - this.deafAt < 1.1 || k <= 0) return; this.deafAt = t; const f = this.deaf.frequency, low = 5200 * Math.pow(0.12, Math.min(1, k)), back = 0.3 + 0.3 * k;
    f.cancelScheduledValues(t); f.setValueAtTime(OPEN, t); f.exponentialRampToValueAtTime(low, t + 0.025); f.setValueAtTime(low, t + 0.08 + 0.1 * k); f.exponentialRampToValueAtTime(OPEN, t + 0.08 + 0.1 * k + back);
  }
  private vacioG: GainNode; private ahogoLp: BiquadFilterNode;
  /** Los grandes momentos: `k`, cuánto se ahoga la música (0 a 1); `calla`, el instante de silencio antes del golpe, en que solo se oye lo que viene. */
  ahoga(k: number, calla: number): void { const t = this.ctx.currentTime; this.ahogoLp.frequency.setTargetAtTime(k <= 0 ? OPEN : OPEN * Math.pow(380 / OPEN, Math.min(1, k)), t, k <= 0 ? 0.09 : 0.05); this.vacioG.gain.setTargetAtTime(calla ? 0.05 : 1, t, calla ? 0.03 : 0.02); }
  /** Visión túnel, de 0 a 1: la música se estrecha y se aleja un poco. */
  squeeze(k: number, tau: number): void { const t = this.ctx.currentTime; this.tunLp.frequency.setTargetAtTime(k <= 0 ? OPEN : OPEN * Math.pow(3300 / OPEN, Math.pow(k, 1.3)), t, tau); this.tunGain.gain.setTargetAtTime(1 - 0.24 * k, t, tau); }

  setRoom(world: number): void {
    const [seconds, damp, wet] = ROOMS[world] ?? ROOMS[0]!;
    let next = this.rooms[world];
    if (!next) {
      next = this.ctx.createConvolver();
      next.buffer = impulse(this.ctx, seconds, damp, [], 0.02);
      this.rooms[world] = next;
    }
    if (next !== this.room) {
      if (this.room) { this.roomSend.disconnect(); this.room.disconnect(); }
      this.roomSend.connect(next);
      next.connect(this.roomReturn);
      this.room = next;
    }
    this.roomSend.gain.value = wet;
  }

  /** Bajo el agua, de 0 a 1: se tapa todo menos los avisos y lo de dentro del casco. */
  hunde(k: number, tau: number): void { this.agua = k; this.lleva(this.mojado.frequency, OPEN * Math.pow(430 / OPEN, Math.pow(k, 0.6)), tau); this.lleva(this.aguaG.gain, 1 - 0.32 * k, tau); this.golpes(tau); }
  /** Nieve honda, de 0 a 1: a la música se le tapan un poco los agudos. */
  nieva(k: number): void { this.lleva(this.nieveLp.frequency, OPEN * Math.pow(3000 / OPEN, Math.pow(k, 0.8)), 0.07); }
  /** Vacío, de 0 a 1: al motor y al ruido de fuera les faltan los agudos, y no hay eco. La música va por los auriculares. */
  vacia(k: number, tau: number): void { this.vac = k; const q = Math.pow(k, 0.45); this.lleva(this.motorLp.frequency, OPEN * Math.pow(520 / OPEN, q), tau); this.lleva(this.fxLp.frequency, OPEN * Math.pow(380 / OPEN, q), tau); this.lleva(this.motorG.gain, 1 - 0.45 * k, tau); this.lleva(this.fxG.gain, 1 - 0.35 * k, tau); this.lleva(this.roomReturn.gain, 1 - 0.8 * k, tau); this.lleva(this.caveG.gain, 1 - 0.8 * k, tau); this.golpes(tau); }
  private golpes(tau: number): void { const k = Math.max(this.agua, this.vac); this.lleva(this.golpeLp.frequency, OPEN * Math.pow(620 / OPEN, Math.pow(k, 0.7)), tau); this.lleva(this.golpeG.gain, 1 - 0.12 * k, tau); }
  /** Lleva un mando a `v` y lo clava al llegar: a un nodo callado Chrome no le calcula la curva, y el primer golpe saldría con el valor de antes. */
  private lleva(p: AudioParam, v: number, tau: number): void { const t = this.ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); p.setValueAtTime(v, t + tau * 8); }
  /** Tiempo frenado, de 0 a 1: la música se queda en el fondo. */
  lento(x: number): void { if (x === this.lenK) return; this.lenK = x; this.lenLp.frequency.setTargetAtTime(OPEN * Math.pow(420 / OPEN, x), this.ctx.currentTime, 0.04); } private lenLp: BiquadFilterNode; private lenK = 0;
  setTunnel(x: number): void {
    if (Math.abs(x - this.tunnel) < 0.01 && !(x === 0 && this.tunnel !== 0)) return;
    this.tunnel = x;
    this.caveSend.gain.setTargetAtTime(0.75 * x, this.ctx.currentTime, 0.12);
  }

  setVolumes(v: Volumes): void {
    const t = this.ctx.currentTime;
    const c = (x: number): number => (x >= 0 ? Math.min(x, 1) : 0);
    this.outVol.gain.setTargetAtTime(c(v.master) / PRE, t, 0.03);
    this.engineVol.gain.setTargetAtTime(TRIM.engine * c(v.engine), t, 0.03);
    this.fxVol.gain.setTargetAtTime(TRIM.fx * c(v.fx), t, 0.03);
    for (const g of [this.boomVol, this.avisoVol, this.dentroVol]) g.gain.setTargetAtTime(TRIM.hit * PRE * c(v.fx), t, 0.03);
    this.musicVol.gain.setTargetAtTime(TRIM.music * c(v.music), t, 0.03);
  }

  private encendido = false;
  /** El motor tiene puerta propia, cerrada de serie: solo la abre la nave en carrera. Ni al quitar la pausa ni al volver al menú se abre sola. */
  motor(abre: boolean, tau = 0.04): void { if (abre === this.encendido) return; this.encendido = abre; this.engineIn.gain.setTargetAtTime(abre ? 1 : 0, this.ctx.currentTime, tau); }

  setPaused(p: boolean): void {
    for (const g of this.gates) g.gain.setTargetAtTime(p ? 0 : 1, this.ctx.currentTime, 0.04);
  }

  /** Loads the worklet and the engine module. Effects and music keep working if this fails. */
  async addShip(workletUrl: string, wasm: ArrayBuffer | null, params: ShipParams): Promise<void> {
    await this.ctx.audioWorklet.addModule(workletUrl);
    this.ship = new AudioWorkletNode(this.ctx, 'estela-ship', {
      numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm, params },
    });
    this.ship.connect(this.engineIn);
  }
}
