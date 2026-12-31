// Banda sonora generativa: techno, breaks, jungla ambiental y vaporwave. Todo sintetizado, sin grabaciones.
// La forma dura 32 compases, lo que dura un nivel: groove, ruptura con subida, descarga y remate.
import { NUEVAS, TEMA } from './canciones.ts';
import { banda } from './bake.ts';
import { CapaJefe } from './capa-jefe.ts';
import { clamp, mtof, noise, tone } from './util.ts';

/** La del menú va detrás de los catorce mundos. */
export const MENU = 14;
type Ch = 'm9' | 'M9' | 'm7' | 'M7' | 's' | 'm11' | 'm74';
export interface Song {
  name: string; bpm: number; tonic: number; scale: number[];
  /** Acordes: semitonos sobre la tónica y tipo. */
  prog: [number, Ch][]; bars: number;
  kick: string; snare: string; hat: string; perc?: string; dbl?: boolean; hard?: number;
  bass: 'roll' | 'reese' | 'acid' | 'sub' | 'caida' | 'mar' | 'sucio' | 'maquina' | 'barro' | 'casco' | 'arco'; line: string; stab?: string; arp: number[]; arpWave: OscillatorType;
  hook: [number, number, number][]; pad: number; swing?: number;
  /** Bombo de la descarga, si no es el de siempre; compás desde el que se repite (4); arpegio y ruptura que caen sin fin. */
  kickD?: string; vuelta?: number; cascada?: boolean;
  /** La que no sale de la tabla: su función programa cada semicorchea. */
  toca?: (m: Music, step: number, t: number) => void;
}
const T: Record<Ch, number[]> = { m9: [0, 3, 7, 10, 14], M9: [0, 4, 7, 11, 14], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], s: [0, 5, 7, 10, 14], m11: [0, 3, 10, 14, 17], m74: [0, 3, 7, 10, 17] };
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

export const SONGS: Song[] = [
  // synthwave luminosa
  { name: 'Arrecife de nubes', bpm: 110, tonic: 50, scale: MAJOR, prog: [[5, 'M9'], [4, 'm7'], [9, 'm9'], [7, 's']], bars: 2, pad: 1500,
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'h.oh..oh..oh.ohh', perc: '...r..r....r..r.', bass: 'roll', line: 'x.xXx.xXx.xXx.Xx', arp: [0, 2, 4, 3, 1, 4, 2, 5], arpWave: 'sawtooth',
    hook: [[0, 4, 3], [6, 3, 2], [10, 2, 4], [16, 4, 3], [22, 5, 2], [26, 3, 5]] },
  // break helado
  { name: 'Astillero helado', bpm: 110, tonic: 52, scale: MINOR, prog: [[0, 'm11'], [8, 'M9'], [3, 'M7'], [10, 's']], bars: 2, pad: 1000, swing: 0.12,
    kick: 'x..x......x..x..', snare: '....x..g.g..x..g', hat: 'h.hhh.ohh.hhh.oh', perc: '..r...r...r..r..', bass: 'reese', line: 'x.....x...x.....', stab: '...x......x.....', arp: [4, 1, 3, 0, 5, 2, 3, 1], arpWave: 'triangle',
    hook: [[0, 5, 6], [8, 4, 6], [19, 3, 3], [24, 4, 7]] },
  // techno tribal
  { name: 'La Montaña Caída', bpm: 122, tonic: 48, scale: MINOR, prog: [[0, 'm9'], [0, 'm11'], [8, 'M9'], [5, 'm9']], bars: 2, pad: 850,
    kick: 'x...x...x...x...', snare: '....c.......c...', hat: '..o...o...o...oh', perc: 't..t..t.t..t.tt.', bass: 'roll', line: '..x..xX...x..xXx', stab: 'x..x..x.........', arp: [0, 3, 1, 4, 2, 3], arpWave: 'square',
    hook: [[2, 3, 2], [5, 4, 2], [8, 5, 5], [18, 4, 2], [21, 3, 2], [24, 2, 6]] },
  // jungla ambiental: la batería va al doble (186)
  { name: 'Cinturón de asteroides', bpm: 93, tonic: 45, scale: MINOR, prog: [[0, 'm9'], [5, 'm9'], [8, 'M9'], [7, 'm7']], bars: 2, pad: 1100, dbl: true,
    kick: 'x.x.......xx....x.x.......x.....', snare: '....x..g.g..x..g....x..g.g..x.gg', hat: 'h.h.h.h.o.h.h.h.h.h.h.h.o.h.h.hh', perc: '......r.......r.......r...r.....', bass: 'reese', line: 'x.......x..x....', arp: [0, 4, 2, 5, 3, 1], arpWave: 'triangle',
    hook: [[0, 5, 8], [12, 4, 4], [16, 3, 12]] },
  // techno industrial con ácido
  { name: 'Forja estelar', bpm: 133, tonic: 43, scale: PHRYGIAN, prog: [[0, 'm7'], [0, 'm9'], [1, 'M7'], [10, 'm7']], bars: 4, pad: 650, hard: 1,
    kick: 'x...x...x...x..x', snare: '....c.......c..g', hat: 'hhohhhohhhohhhoh', perc: 'k.....k..k....k.', bass: 'acid', line: 'x.Xx.xX.xx.X.xXs', stab: '..x.....x..x....', arp: [0, 1, 3, 1], arpWave: 'square',
    hook: [[0, 2, 2], [3, 2, 2], [6, 3, 3], [16, 2, 2], [19, 2, 2], [22, 4, 6]] },
  // big beat nocturno
  { name: 'Ciudad en la tormenta', bpm: 110, tonic: 49, scale: MINOR, prog: [[0, 'm9'], [8, 'M9'], [5, 'm9'], [7, 'm7']], bars: 2, pad: 900, hard: 0.6, swing: 0.08,
    kick: 'x.....x..x.x....', snare: '....x..g....x.g.', hat: 'hhohhhohhhohhhoh', perc: '..r..r....r..r..', bass: 'reese', line: 'x..x..x...x.x...', stab: 'x.....x...x.....', arp: [0, 2, 3, 4, 3, 2, 5, 4], arpWave: 'sawtooth',
    hook: [[0, 4, 3], [4, 5, 5], [14, 3, 3], [20, 4, 3], [24, 2, 7]] },
  // trance progresivo
  { name: 'Horizonte', bpm: 123, tonic: 54, scale: MINOR, prog: [[8, 'M9'], [10, 's'], [0, 'm9'], [3, 'M7']], bars: 2, pad: 1700,
    kick: 'x...x...x...x...', snare: '....c.......c...', hat: 'h.o.h.o.h.o.h.oh', perc: '...r..r...r..r.r', bass: 'roll', line: '..xx..xx..xx..xX', stab: 'x..x..x..x..x.x.', arp: [0, 2, 4, 5, 4, 2, 3, 1], arpWave: 'sawtooth',
    hook: [[0, 5, 3], [3, 4, 3], [6, 3, 4], [12, 4, 4], [16, 5, 3], [19, 6, 3], [22, 4, 8]] },
  // la presa: breakbeat con bajo que resbala y cascadas que no acaban de caer
  { name: 'El Descenso', bpm: 120, tonic: 47, scale: MINOR, prog: [[0, 'm9'], [10, 's'], [8, 'M9'], [7, 'm74']], bars: 2, pad: 1250, swing: 0.1, vuelta: 10, cascada: true,
    kick: 'x..x..x...x..x..', kickD: 'x...x...x...x...', snare: '....x..g.g..x..g', hat: 'h.hoh.hoh.hoh.oh', perc: 't....r..t..r.t..', bass: 'caida', line: 'X..x..x...X..x..', stab: '..x..x.....x....', arp: [0], arpWave: 'sawtooth',
    hook: [[0, 7, 3], [3, 6, 3], [6, 5, 5], [12, 4, 4], [16, 6, 3], [19, 5, 3], [22, 3, 4], [26, 2, 6]] },
  // menú: vaporwave lenta
  { name: 'Menú', bpm: 84, tonic: 50, scale: MAJOR, prog: [[5, 'M9'], [4, 'm7'], [2, 'm9'], [0, 'M9']], bars: 2, pad: 1300, swing: 0.16,
    kick: 'x......x..x.....', snare: '....x.......x...', hat: 'h.h.h.h.h.h.h.hh', bass: 'sub', line: 'x......x..x.....', arp: [0, 3, 4, 2, 5, 3], arpWave: 'triangle', hook: [[4, 5, 6], [14, 4, 4], [20, 3, 9]] },
];
TEMA.a = SONGS[0]!; SONGS.splice(8, 0, ...NUEVAS); // mundos 9 a 14, por delante del menú

/** Nota MIDI de un grado de la escala, que puede pasar de la octava o ser negativo. */
export function degree(s: Pick<Song, 'tonic' | 'scale'>, d: number): number {
  const n = s.scale.length, o = Math.floor(d / n); return s.tonic + o * 12 + s.scale[d - o * n]!;
}

// ---------- batería calculada muestra a muestra una sola vez
type Kit = Record<string, AudioBuffer>;
const kits = new Map<number, Kit>();
function drumKit(ctx: BaseAudioContext): Kit {
  const sr = ctx.sampleRate, had = kits.get(sr); if (had) return had;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  const mk = (sec: number, f: (t: number, i: number) => number, peak = 0.95) => { const n = Math.floor(sec * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); let m = 0; for (let i = 0; i < n; i++) { d[i] = f(i / sr, i); m = Math.max(m, Math.abs(d[i]!)); } const fade = Math.floor(0.004 * sr); for (let i = 0; i < n; i++) d[i]! *= (peak / m) * Math.min(1, (n - i) / fade); return b; };
  const hp = (fc: number) => { const a = Math.exp((-2 * Math.PI * fc) / sr); let x1 = 0, y = 0; return (x: number) => { y = a * (y + x - x1); x1 = x; return y; }; };
  const lp = (fc: number) => { const a = 1 - Math.exp((-2 * Math.PI * fc) / sr); let y = 0; return (x: number) => (y += a * (x - y)); };
  const kick = (drive: number, len: number, tail: number) => { let ph = 0; const c = hp(1500); return mk(len, (t) => { ph += (2 * Math.PI * (46 + 58 * Math.exp(-t * 16) + 260 * Math.exp(-t * 75))) / sr; const v = Math.sin(ph) * Math.exp(-t * tail) + c(rnd()) * Math.exp(-t * 420) * 0.5; return Math.tanh(v * drive); }); };
  const metal = (t: number) => { let v = 0; for (const f of [263, 400, 421, 474, 587, 845]) v += Math.sign(Math.sin(2 * Math.PI * f * 8.2 * t)); return v / 6; };
  const hat = (len: number, k: number) => { const a = hp(7200), b = hp(6000); return mk(len, (t) => b(a(metal(t) * 0.7 + rnd() * 0.6)) * Math.exp(-t * k)); };
  const sn = (() => { const a = hp(900), l = lp(9500); let p1 = 0, p2 = 0; return mk(0.34, (t) => { p1 += (2 * Math.PI * (182 + 90 * Math.exp(-t * 60))) / sr; p2 += (2 * Math.PI * (331 + 60 * Math.exp(-t * 60))) / sr; const body = Math.sin(p1) * Math.exp(-t * 21) + Math.sin(p2) * 0.5 * Math.exp(-t * 30), n = l(a(rnd())) * (Math.exp(-t * 17) * 0.75 + Math.exp(-t * 130) * 0.7); return Math.tanh((body * 0.85 + n) * 2.1); }); })();
  const clap = (() => { const a = hp(850), l = lp(5200); return mk(0.42, (t) => { let e = 0; for (const d of [0, 0.011, 0.021]) if (t >= d) e = Math.max(e, Math.exp(-(t - d) * 190)); if (t > 0.03) e = Math.max(e, Math.exp(-(t - 0.03) * 13) * 0.8); return Math.tanh(l(a(rnd())) * e * 3); }); })();
  const tom = (() => { let p = 0; const l = lp(1800); return mk(0.32, (t) => { p += (2 * Math.PI * (96 + 75 * Math.exp(-t * 24))) / sr; return Math.tanh((Math.sin(p) * Math.exp(-t * 11) + l(rnd()) * Math.exp(-t * 70) * 0.7) * 1.7); }); })();
  const rim = (() => { const a = hp(500); return mk(0.09, (t) => a(Math.sin(2 * Math.PI * 1710 * t) + Math.sin(2 * Math.PI * 1120 * t) * 0.7 + rnd() * 0.4) * Math.exp(-t * 70)); })();
  const clank = (() => { const a = hp(350); return mk(0.5, (t) => { let v = 0; for (const [f, k] of [[317, 9], [543, 12], [811, 15], [1370, 22], [2210, 30]]) v += Math.sin(2 * Math.PI * f! * t + 2 * Math.sin(2 * Math.PI * 87 * t)) * Math.exp(-t * k!); return Math.tanh(a(v + rnd() * Math.exp(-t * 200)) * 0.9); }); })();
  const crash = (() => { const a = hp(3200); return mk(2.4, (t) => a(metal(t * 0.71) * 0.5 + rnd() * 0.9) * (Math.exp(-t * 1.9) + Math.exp(-t * 14) * 0.6)); })();
  const kit = { x: kick(1.9, 0.42, 7.5), X: kick(4.6, 0.36, 8.5), s: sn, c: clap, h: hat(0.06, 75), o: hat(0.3, 13), t: tom, r: rim, k: clank, z: crash }; kits.set(sr, kit); return kit;
}
const curve = (k: number) => { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5 - 1) * k; c[i] = Math.tanh(x) / Math.tanh(k); } return c; };
const plates = new Map<number, AudioBuffer>();
function plate(ctx: BaseAudioContext) { // reverberación de placa, larga y cada vez más oscura
  const had = plates.get(ctx.sampleRate); if (had) return had; const sr = ctx.sampleRate, n = Math.floor(sr * 3.6), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0, s = 11 + c * 977; for (let i = 0; i < n; i++) { const t = i / sr; s = (s * 16807) % 2147483647; const x = s / 1073741823.5 - 1, a = 0.62 * Math.exp(-t * 1.1) + 0.04; y += a * (x - y); d[i] = y * Math.exp(-t * 1.75) * Math.min(1, t / 0.018); } } plates.set(sr, b); return b;
}

export class Music {
  readonly ctx: BaseAudioContext; private out: GainNode; private nodes: AudioNode[] = []; private stops: OscillatorNode[] = []; private kit: Kit;
  readonly drum: GainNode; readonly low: GainNode; readonly syn: GainNode; readonly pump: GainNode; private dly: DelayNode[]; private dlyIn: GainNode; private rev: GainNode; readonly padIn: GainNode; readonly sweep: BiquadFilterNode; private dg: GainNode; private dk = 0; /** Adonde va el corazón: es un efecto, se oye aunque la música esté apagada. */ heart: AudioNode | null = null; /** Ganancia del rugido de la máquina: respira con el mismo corazón. */ throb: AudioParam | null = null;
  /** Pide al motor que se aparte un instante; devuelve con cuánta fuerza hay que pegar para que se oiga. */ cede: ((t: number) => number) | null = null; fuerza = 1;
  song: Song = SONGS[0]!; bpm = 110; intensity = 0.5;
  /** Tonalidad que suena ahora (la última canción cambia a medias) y, en semitonos sobre su tónica, el acorde. */
  clave: Song = SONGS[0]!; raiz = 0; /** La nave va en un vuelo largo: la canción de la Luna se abre. */ vuelo = false; abierta = false; private tipo: Ch = 'm7';
  /** Llave de toda la canción: la capa del jefe la cierra al morir. */
  readonly corte: GainNode; readonly capa: CapaJefe;

  constructor(ctx: BaseAudioContext, dest: AudioNode) {
    this.ctx = ctx; this.kit = drumKit(ctx); const k = <N extends AudioNode>(n: N): N => { this.nodes.push(n); return n; }, G = (v: number) => { const g = k(ctx.createGain()); g.gain.value = v; return g; };
    this.out = G(1); this.out.connect(dest);
    const glue = k(ctx.createDynamicsCompressor()); glue.threshold.value = -17; glue.ratio.value = 3; glue.attack.value = 0.012; glue.release.value = 0.16; glue.knee.value = 8; const air = k(ctx.createBiquadFilter()); air.type = 'highshelf'; air.frequency.value = 4200; air.gain.value = 5; const trim = G(0.78); this.corte = G(1); glue.connect(air).connect(trim).connect(this.corte).connect(this.out); this.capa = new CapaJefe(this, glue, this.out); this.nodes.push(...this.capa.nodos);
    this.drum = G(0.9); const sat = k(ctx.createWaveShaper()); sat.curve = curve(1.7); sat.oversample = '2x'; this.drum.connect(sat).connect(glue);
    this.pump = G(1); this.pump.connect(glue); this.low = G(0.74); const lsat = k(ctx.createWaveShaper()); lsat.curve = curve(1.4); this.low.connect(lsat).connect(this.pump);
    this.sweep = k(ctx.createBiquadFilter()); this.sweep.type = 'lowpass'; this.sweep.frequency.value = 16000; this.sweep.Q.value = 0.9; this.sweep.connect(this.pump); this.syn = G(1); this.syn.connect(this.sweep);
    // coro de cinta para los colchones, con un poco de deriva de afinación
    this.padIn = G(1); this.padIn.connect(this.syn); for (const [d, r, p] of [[0.013, 0.31, -0.8], [0.019, 0.23, 0.8]] as const) { const dl = k(ctx.createDelay(0.1)), o = ctx.createOscillator(), dp = G(0.0035), pn = k(ctx.createStereoPanner()); dl.delayTime.value = d; o.frequency.value = r; o.connect(dp).connect(dl.delayTime); o.start(); this.stops.push(o); pn.pan.value = p; this.padIn.connect(dl).connect(pn).connect(this.syn); }
    // eco de lado a lado
    this.dlyIn = G(1); const l = k(ctx.createDelay(2)), r = k(ctx.createDelay(2)), pl = k(ctx.createStereoPanner()), pr = k(ctx.createStereoPanner()), fb = G(0.42), f = k(ctx.createBiquadFilter()), h = k(ctx.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = 3200; h.type = 'highpass'; h.frequency.value = 320; pl.pan.value = -0.75; pr.pan.value = 0.75; this.dlyIn.connect(h).connect(l).connect(r).connect(f).connect(fb).connect(l); l.connect(pl).connect(this.sweep); r.connect(pr).connect(this.sweep); this.dly = [l, r];
    this.rev = G(1); const cv = k(ctx.createConvolver()), rh = k(ctx.createBiquadFilter()), rg = G(0.9); rh.type = 'highpass'; rh.frequency.value = 220; cv.buffer = plate(ctx); this.rev.connect(rh).connect(cv).connect(rg).connect(this.pump); this.dlyIn.connect(this.rev);
    this.dg = G(0); this.dg.connect(this.out);
  }
  /** La máquina encima, de 0 a 1: entra una capa más. El compás y la sincronía no se tocan. */
  setDanger(k: number, t: number): void { if (Math.abs(k - this.dk) < 0.015 && (k > 0 || this.dk === 0)) return; this.dg.gain.setTargetAtTime(k <= 0 ? 0 : 0.35 + 0.65 * k, t, k > this.dk ? 0.3 : 0.22); this.dk = k; }
  setSong(index: number, bpm: number): void { this.clave = this.song = SONGS[index] ?? SONGS[0]!; this.ponBpm(bpm > 20 ? bpm : this.song.bpm); }
  /** Cambia el tempo sin cambiar de canción; quien la lleva recoloca el origen (GameAudio.alPaso). */
  ponBpm(bpm: number): void { this.bpm = bpm; for (const d of this.dly) d.delayTime.value = clamp(45 / this.bpm, 0.05, 1.9); }
  /** Apaga lo ya programado y libera el bus. */
  release(t: number): void { const g = this.out.gain; g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.6); setTimeout(() => { for (const o of this.stops) { try { o.stop(); } catch { /* ya parado */ } } for (const n of this.nodes) n.disconnect(); }, 2500); }
  get stepSeconds(): number { return 15 / this.bpm; }

  hit(k: string, t: number, g: number, o: { pan?: number; rate?: number; rev?: number; to?: AudioNode } = {}): void {
    const { ctx } = this, s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = this.kit[k]!; s.playbackRate.value = o.rate ?? 1; v.gain.value = g; let e: AudioNode = v; if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; v.connect(p); e = p; } s.connect(v); e.connect(o.to ?? this.drum); let rv: GainNode | undefined; if (o.rev) { rv = ctx.createGain(); rv.gain.value = o.rev; e.connect(rv).connect(this.rev); } s.start(t); s.onended = () => { v.disconnect(); e.disconnect(); rv?.disconnect(); };
  }
  /** Notas de un acorde plegadas en la misma octava: los cambios se enlazan solos. */
  voice(root: number, c: Ch, tonic = this.song.tonic): number[] { this.raiz = root; this.tipo = c; const lo = tonic + 7; return T[c].slice(1).map((i) => { let m = tonic + root + i; while (m >= lo + 12) m -= 12; while (m < lo) m += 12; return m; }).sort((a, b) => a - b); }
  /** El acorde que suena ahora. */
  voz(): number[] { return this.voice(this.raiz, this.tipo, this.clave.tonic); }
  /** Un instrumento horneado (bake-banda.ts). `rate2` en `glide` segundos, si resbala; `a`, lado al que se va; `dur`, si se corta antes de acabar. */
  toque(k: string, t: number, g: number, o: { to: AudioNode; rate?: number; rate2?: number; glide?: number; pan?: number; a?: number; dur?: number; lp?: number; rev?: number; dly?: number }): void {
    const b = banda[k]; if (!b) return; const { ctx } = this, s = ctx.createBufferSource(), v = ctx.createGain(), N: AudioNode[] = [v], r = o.rate ?? 1, dura = b.duration / Math.min(r, o.rate2 ?? r); let e: AudioNode = s; s.buffer = b; s.playbackRate.value = r; if (o.rate2) { s.playbackRate.setValueAtTime(r, t); s.playbackRate.linearRampToValueAtTime(o.rate2, t + (o.glide ?? 1)); }
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.8; f.frequency.value = o.lp; e.connect(f); e = f; N.push(f); } e.connect(v); e = v; if (o.pan || o.a) { const p = ctx.createStereoPanner(); p.pan.value = o.pan ?? 0; if (o.a !== undefined) { p.pan.setValueAtTime(o.pan ?? 0, t); p.pan.linearRampToValueAtTime(o.a, t + (o.dur ?? dura)); } v.connect(p); e = p; N.push(p); } e.connect(o.to);
    for (const [q, d] of [[o.rev, this.rev], [o.dly, this.dlyIn]] as const) if (q) { const w = ctx.createGain(); w.gain.value = q; e.connect(w).connect(d); N.push(w); }
    v.gain.value = g; s.start(t); if (o.dur && o.dur < dura) { v.gain.setValueAtTime(g, t + o.dur); v.gain.setTargetAtTime(0, t + o.dur, 0.012); s.stop(t + o.dur + 0.08); } s.onended = () => { s.disconnect(); for (const n of N) n.disconnect(); };
  }
  /** Bombo que aparta lo demás hasta `hueco` (1, nada). */
  bombo(t: number, k: 'x' | 'X', g: number, hueco: number): void { this.hit(k, t, g); const P = this.pump.gain; P.cancelScheduledValues(t); P.setValueAtTime(P.value, t); P.linearRampToValueAtTime(hueco, t + 0.012); P.setTargetAtTime(1, t + 0.05, 0.085); }
  /** Varias sierras desafinadas por un filtro común. */
  saws(t: number, ms: number[], o: { det: number[]; g: number; a: number; dur: number; rel: number; cut: number; to?: number; peak?: number; q?: number; wave?: OscillatorType; dest: AudioNode; dl?: number; rv?: number; sub?: boolean; /** Semitonos por encima de los que llega resbalando. */ cae?: number }): void {
    const { ctx } = this, f = ctx.createBiquadFilter(), v = ctx.createGain(), end = t + o.dur + o.rel * 4; f.type = 'lowpass'; f.Q.value = o.q ?? 0.8; f.frequency.setValueAtTime(o.cut, t); if (o.peak) f.frequency.linearRampToValueAtTime(o.peak, t + o.a + 0.01); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + Math.max(o.a + 0.03, o.dur));
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(o.g, t + o.a); v.gain.setValueAtTime(o.g, t + Math.max(o.a, o.dur)); v.gain.setTargetAtTime(0, t + Math.max(o.a, o.dur), o.rel); f.connect(v).connect(o.dest); const extra: AudioNode[] = []; for (const [amt, d] of [[o.dl, this.dlyIn], [o.rv, this.rev]] as const) if (amt) { const s = ctx.createGain(); s.gain.value = amt; v.connect(s).connect(d); extra.push(s); }
    let last: OscillatorNode | undefined; ms.forEach((m, j) => o.det.forEach((d, i) => { const w = ctx.createOscillator(); w.type = o.wave ?? 'sawtooth'; if (o.cae) { w.frequency.setValueAtTime(mtof(m + o.cae), t); w.frequency.exponentialRampToValueAtTime(mtof(m), t + Math.min(0.16, o.dur * 0.6)); } else w.frequency.value = mtof(m); w.detune.value = d + ((j * 7 + i * 3) % 5) - 2; w.connect(f); w.start(t); w.stop(end); last = w; })); if (last) last.onended = () => { f.disconnect(); v.disconnect(); for (const e of extra) e.disconnect(); };
  }

  /** Programa una semicorchea. `step` cuenta desde el pulso 0. */
  step(step: number, t0: number): void {
    if (this.song.toca) { this.song.toca(this, step, t0); this.capa.step(step, t0, this.stepSeconds); if (this.dk > 0.04) { const n = this.clave.tonic + this.raiz; this.miedo(step, step % 16, t0, this.stepSeconds, n - (n > 59 ? 36 : n > 51 ? 24 : 12) + (n < 40 ? 12 : 0)); } return; }
    const s = this.song, x = this.intensity, sd = this.stepSeconds, menu = s === SONGS[MENU], bar = Math.floor(step / 16), i = step % 16, t = t0 + (i % 2 ? (s.swing ?? 0) * sd : 0);
    // 0-3 entrada, 4-11 groove, 12-15 ruptura, 16-27 descarga, 28-31 remate; después repite desde 4
    const b = bar < 32 ? bar : (s.vuelta ?? 4) + ((bar - 32) % (32 - (s.vuelta ?? 4))), intro = b < 4, brk = b >= 12 && b < 16, drop = b >= 16 && b < 28, coda = b >= 28, n = Math.floor(bar / s.bars) % s.prog.length, [root, ch] = s.prog[n]!, V = this.voice(root, ch), low = s.tonic + root - (s.tonic + root > 51 ? 24 : 12) + (s.tonic + root < 40 ? 12 : 0);
    const N = [...V, ...V.map((m) => m + 12)], ci = step % (s.bars * 16);
    if (i === 0) { // apertura del filtro general y golpes de sección
      const F = this.sweep.frequency; F.cancelScheduledValues(t); if (intro) { F.setValueAtTime(700 * 2 ** (b * 0.9), t); F.exponentialRampToValueAtTime(700 * 2 ** ((b + 1) * 0.9), t + 16 * sd); } else if (brk) { const k = b - 12; F.setValueAtTime(900 * 2 ** (k * 1.05), t); F.exponentialRampToValueAtTime(900 * 2 ** ((k + 1) * 1.05), t + 16 * sd); } else F.setValueAtTime(menu ? 6500 : 17000, t);
      if (!menu && (b === 4 || b === 16 || b === 28)) { this.hit('z', t, 0.3, { rev: 0.25 }); tone(this.ctx, this.low, t, { f: 78, to: 31, glide: 0.7, gain: 0.55, attack: 0.004, decay: 1.4 }); }
      if (!menu && b === 14) noise(this.ctx, this.syn, t, { type: 'bandpass', f: 380, to: 7600, q: 1.6, gain: 0.13, attack: sd * 30, decay: 0.12 });
    }
    if (s.cascada && b === 12 && i === 0) this.sinfin(t, 64 * sd);
    // colchón
    if (ci === 0) { const d = s.bars * 16 * sd, open = s.pad * (0.75 + x * 0.7) * (brk ? 1.5 : 1); this.saws(t, V, { det: [-11, 0, 10], g: menu ? 0.03 : brk ? 0.036 : 0.021, a: 0.35, dur: d - 0.25, rel: 0.35, cut: open * 0.6, peak: open, to: open * 0.7, dest: this.padIn, rv: 0.55 }); if (brk || menu || s.bass === 'sub') tone(this.ctx, this.low, t, { f: mtof(low), gain: 0.16, attack: 0.05, decay: 0.5, hold: d * 0.8 }); }
    // batería
    const thin = brk && b < 15, kOn = !brk || (b === 15 && i < 8), K = drop && s.kickD ? s.kickD : s.kick, L = K.length, reps = s.dbl ? 2 : 1;
    for (let h = 0; h < reps; h++) {
      const p = s.dbl ? (step * 2 + h) % L : (step % L), at = t + (h * sd) / 2, vary = b % 4 === 3 && p >= L * 0.75, lv = menu ? 0.5 : 1;
      if (K[p] === 'x' && kOn) { const hard = s.hard ?? 0; this.hit(hard > 0.8 ? 'X' : 'x', at, (hard > 0.8 ? 0.62 : 0.78) * lv); const P = this.pump.gain; P.cancelScheduledValues(at); P.setValueAtTime(P.value, at); const duck = s.dbl ? 0.62 : menu ? 0.7 : 0.36; P.linearRampToValueAtTime(duck, at + 0.012); P.setTargetAtTime(1, at + 0.05, s.dbl ? 0.05 : 0.085); }
      const q = s.snare[p]; if (q !== '.' && q !== undefined && !(intro && b < 2) && !thin) { if (q === 'g') { if (x > 0.25) this.hit('s', at, 0.13, { rate: 1.12, pan: 0.15 }); } else this.hit(q === 'c' ? 'c' : 's', at, (q === 'c' ? 0.42 : 0.5) * lv, { rev: menu ? 0.5 : 0.16 }); }
      if (vary && !brk && !menu && (p % 4 === 2 || (coda && p % 2 === 1))) this.hit('s', at, 0.2 + 0.018 * (p % 8), { rate: 1.05 });
      const w = s.hat[p % s.hat.length]; if (w && w !== '.' && !(thin && b < 13)) this.hit(w, at, (w === 'o' ? 0.3 : p % 4 === 0 ? 0.3 : 0.18) * (thin ? 0.6 : 1) * lv, { pan: 0.22, rate: 0.97 + 0.05 * ((p * 7) % 3) });
      const c = s.perc?.[p % s.perc.length]; if (c && c !== '.' && !intro && !thin && x > 0.2) this.hit(c, at, c === 't' ? 0.26 : c === 'k' ? 0.14 : 0.1, { pan: c === 'r' ? -0.4 : p % 3 ? 0.35 : -0.35, rate: c === 't' ? [1, 1.26, 0.84][p % 3]! : 1, rev: 0.2 });
    }
    if (b === 15 && !menu) { if (i % (i < 8 ? 2 : 1) === 0) this.hit('s', t, 0.1 + i * 0.022, { rate: 0.9 + i * 0.022, rev: 0.15 }); }
    // bajo
    const z = s.line[i]!; if (z !== '.' && !brk && !(intro && b < 1 && i < 8)) {
      const up = z === 'X' ? 12 : 0, f = mtof(low + up), op = 0.7 + x * 0.6;
      if (s.bass === 'roll') { this.saws(t, [low + up], { det: [-6, 6], g: 0.17, a: 0.003, dur: sd * 0.6, rel: 0.035, cut: 1500 * op, to: 210, q: 3, dest: this.low }); tone(this.ctx, this.low, t, { f, gain: 0.26, attack: 0.004, decay: sd * 1.1 }); }
      else if (s.bass === 'reese') { let len = 1; while (i + len < 16 && s.line[i + len] === '.') len++; const c0 = (drop ? 900 : 480) * op; this.saws(t, [low], { det: [-19, 0, 17], g: 0.125, a: 0.008, dur: len * sd * 0.92, rel: 0.04, cut: c0 * 0.5, peak: c0, to: c0 * 0.4, q: 2.2, dest: this.low }); tone(this.ctx, this.low, t, { f: mtof(low), gain: 0.3, attack: 0.006, decay: 0.1, hold: len * sd * 0.7 }); }
      else if (s.bass === 'acid') { const acc = z === 'X', cut = 260 + 1500 * op * (drop ? 1 : 0.55) * (0.6 + 0.4 * Math.sin((step / 128) * Math.PI * 2)); this.saws(t, [low + 12 + (z === 's' ? 13 : acc ? 12 : [0, 0, 3, 0][i % 4]!)], { det: [0], g: acc ? 0.13 : 0.09, a: 0.003, dur: sd * (z === 's' ? 1.1 : 0.7), rel: 0.03, cut: cut * (acc ? 2.4 : 1.5), to: 190, q: 13, dest: this.low, dl: 0.12 }); if (i % 4 === 2) tone(this.ctx, this.low, t, { f: mtof(low), gain: 0.36, attack: 0.004, decay: sd * 2 }); }
      else if (s.bass === 'caida') { let len = 1; while (i + len < 16 && s.line[i + len] === '.') len++; const c0 = (drop ? 1500 : 800) * op; this.saws(t, [low + 12], { det: [-11, 11], g: 0.13, a: 0.005, dur: len * sd * 0.86, rel: 0.045, cut: c0, to: 230, q: 3.2, dest: this.low, cae: up || 5 }); tone(this.ctx, this.low, t, { f: mtof(low + (up ? 7 : 0)), to: mtof(low), glide: 0.12, gain: 0.32, attack: 0.005, decay: 0.12, hold: len * sd * 0.62 }); }
      else tone(this.ctx, this.low, t, { f, gain: 0.24, attack: 0.01, decay: sd * 3 });
    }
    // golpes de acorde a lo rave
    if (s.stab?.[i] === 'x' && !intro && !brk && (drop || coda || b >= 8)) this.saws(t, N.slice(1, 5), { det: [-9, 9], g: 0.032, a: 0.003, dur: sd * 0.9, rel: 0.05, cut: 3800 * (0.6 + x * 0.6), to: 520, q: 2, dest: this.syn, dl: 0.4, rv: 0.25 });
    // cascada: el acorde baja nota a nota en tres octavas a la vez; la de arriba entra callada y la de abajo se va, así que no acaba de caer
    if (s.cascada && !(intro && b < 1)) { const n = V.length, p = n - 1 - (step % n), ac = [1, 0.5, 0.72, 0.55][i % 4]!; for (let o = 0; o < 3; o++) { const h = Math.sin((Math.PI * (o * n + p + 0.5)) / (3 * n)) ** 2; if (h > 0.22 && (h > 0.5 || i % 2 === 0)) this.saws(t, [V[p]! + 12 * o], { det: h > 0.7 ? [-6, 6] : [0], g: (h > 0.7 ? 0.021 : 0.03) * h * ac * (brk ? 1.35 : 1), a: 0.003, dur: sd * 0.55, rel: 0.07, cut: (1500 + 3600 * x) * ac + 500, to: 480, q: 2.4, dest: this.syn, dl: 0.42, rv: 0.3 }); } }
    // arpegio
    if (!s.cascada && (menu ? i % 2 === 0 : !(intro && b < 2)) && (x > 0.2 || menu)) { const k = s.arp[(menu ? step >> 1 : step) % s.arp.length]!, m = N[Math.min(N.length - 1, k)]! + (s.dbl || menu ? 0 : 12), ac = [1, 0.45, 0.7, 0.5][i % 4]!; if (menu || (step * 5) % 7 !== 3) this.saws(t, [m], { det: s.arpWave === 'triangle' ? [0, 5] : [-7, 7], wave: s.arpWave, g: (s.arpWave === 'triangle' ? 0.05 : 0.02) * ac * (brk ? 1.3 : 1), a: 0.003, dur: sd * 0.5, rel: 0.06, cut: (1200 + 3600 * x) * ac + 400, to: 420, q: 3, dest: this.syn, dl: 0.45, rv: 0.2 }); }
    // gancho: pocas notas, siempre del acorde
    if (drop || (menu && bar % 8 >= 4) || (coda && x > 0.4)) for (const [st, k, len] of s.hook) if (step % 32 === st) this.saws(t, [N[Math.min(N.length - 1, k)]! + (s.dbl ? 12 : 0) + (drop && b >= 24 && k < 4 ? 12 : 0)], { det: menu ? [-5, 5] : [-16, -7, 0, 7, 16], wave: menu ? 'triangle' : 'sawtooth', g: menu ? 0.05 : 0.027, a: 0.012, dur: len * sd * 0.85, rel: 0.12, cut: 2200 + 3500 * x, to: 1500, dest: this.padIn, dl: 0.5, rv: 0.4 });
    if (this.dk > 0.04 && !menu) this.miedo(step, i, t0, sd, low);
    if (!menu) this.capa.step(step, t, sd);
  }
  /** Vértigo de la ruptura: seis voces a una octava que caen dos octavas en `sec` segundos, cada una con el volumen de su altura. */
  private sinfin(t: number, sec: number): void {
    const { ctx } = this, N = 6, M = 33; for (let k = 0; k < N; k++) { const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), c = new Float32Array(M), f = mtof(this.song.tonic + 60 - 12 * k), rv = ctx.createGain(); for (let i = 0; i < M; i++) { const u = i / (M - 1), h = (N + 1 - k - 2 * u) / (N + 1); c[i] = 0.075 * Math.sin(Math.PI * h) ** 2 * Math.min(1, u * 6, (1 - u) * 12); }
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 4, t + sec); g.gain.value = 0; g.gain.setValueCurveAtTime(c, t, sec); p.pan.value = k % 2 ? 0.5 : -0.5; rv.gain.value = 0.5; o.connect(g).connect(p).connect(this.pump); p.connect(rv).connect(this.rev); o.start(t); o.stop(t + sec + 0.05); o.onended = () => { o.disconnect(); g.disconnect(); p.disconnect(); rv.disconnect(); }; }
  }
  /** Corazón grave a compás (cada dos pulsos; cada uno, si ya te muerde) y un bajo nervioso que se roza con la tónica. */
  private miedo(step: number, i: number, t: number, sd: number, low: number): void {
    const k = this.dk, cada = k > 0.62 ? 4 : 8, h = this.heart ?? this.dg, g = 0.35 + 0.65 * k;
    if (step % cada === 0) for (const [d, a, f] of [[0, 1, 76], [Math.min(1.6 * sd, 0.21), 0.66, 66]] as const) { tone(this.ctx, h, t + d, { f, to: f * 0.6, glide: 0.13, gain: 0.56 * a * g, attack: 0.005, decay: 0.24 }); tone(this.ctx, h, t + d, { type: 'triangle', f: f * 2.1, to: f * 1.1, glide: 0.06, gain: 0.36 * a * g, attack: 0.003, decay: 0.12 }); if (d === 0 && this.throb) { this.throb.setTargetAtTime(1 + 0.9 * k, t, 0.014); this.throb.setTargetAtTime(1 - 0.45 * k, t + 0.1, 0.09); } }
    const N = ['0', '.', '0', '0', '.', '0', 'o', '.', '0', '0', '.', '0', '.', '0', '1', '1'][i]!; if (N !== '.') { const m = low + 12 + (N === 'o' ? 12 : N === '1' ? 1 : 0); this.saws(t, [m], { det: [-9, 8], g: 0.075 * (N === '1' ? 1.2 : 1), a: 0.003, dur: sd * 0.55, rel: 0.03, cut: 420 + 2300 * k * k, to: 170, q: 4.5, dest: this.dg }); }
    if (k > 0.35 && (i === 3 || i === 6 || i === 11 || i === 14)) this.hit('k', t, 0.085 * k, { pan: i % 2 ? 0.45 : -0.45, rate: 1.5, to: this.dg });
    if (k > 0.55 && step % 16 === 0) this.saws(t, [low + 36, low + 37], { det: [-6, 6], g: 0.013 * k, a: sd * 6, dur: sd * 14, rel: 0.2, cut: 1500, peak: 3400, q: 1.5, dest: this.dg, rv: 0.5 });
  }
}
