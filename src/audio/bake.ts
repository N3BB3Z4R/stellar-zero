// Sonidos horneados: se calculan muestra a muestra una sola vez, en otro hilo y desde el menú, y en carrera solo se lanzan.
// Una explosión entera cuesta así una docena de nodos sin automatizar, y cada motor enemigo, cuatro.
import { recetasBanda } from './bake-banda.ts';
import { recetasM2 } from './bake-m2.ts';
import { recetasSelva } from './bake-selva.ts';
import { recetasNieve } from './bake-nieve.ts';
export type Motor = 'wasp' | 'hound' | 'moto' | 'buggy' | 'truck' | 'vulture' | 'boss';
export interface Baked {
  crack: AudioBuffer[]; body: AudioBuffer[]; sub: AudioBuffer[]; debris: AudioBuffer[]; rumble: AudioBuffer[]; whoosh: AudioBuffer[]; puff: AudioBuffer[]; plate: AudioBuffer[];
  /** Bucles: viento, presión en los oídos y motores de los saqueadores (el Doppler sale de cambiarles la velocidad). */
  wind: AudioBuffer[]; press: AudioBuffer[]; aviso: AudioBuffer[]; carga: AudioBuffer[]; agua: AudioBuffer[]; chorro: AudioBuffer[]; losa: AudioBuffer[]; rotura: AudioBuffer[]; motor: Partial<Record<Motor, AudioBuffer>>;
}
/** Un canal por elemento. */
export type Raw = Float32Array<ArrayBuffer>[];
const TAU = Math.PI * 2, exp = Math.exp;

/** Filtro de estado variable, estable hasta un sexto del muestreo. */
export class Svf {
  low = 0; band = 0; private f = 0.1; private d = 1; private sr: number;
  constructor(sr: number, hz = 1000, q = 0.7) { this.sr = sr; this.set(hz, q); }
  set(hz: number, q: number): void { this.f = 2 * Math.sin((Math.PI * Math.min(hz, this.sr / 6.5)) / this.sr); this.d = 1 / q; }
  run(x: number): number { this.low += this.f * this.band; const h = x - this.low - this.d * this.band; this.band += this.f * h; return h; }
}
export const rng = (seed: number) => { let s = seed | 0 || 1; return (): number => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s | 0) / 2147483648; }; };
export const bell = (t: number, c: number, a: number, b: number): number => { const u = (t - c) / (t < c ? a : b); return 1 / (1 + u * u); };

/** Un canal por función; se iguala al pico pedido y se cierra sin chasquido. */
export function make(sr: number, sec: number, fs: ((t: number, i: number) => number)[], peak = 0.95, fade = 0.03): Raw {
  const n = Math.floor(sec * sr), b: Raw = fs.map(() => new Float32Array(n)); let m = 1e-6;
  fs.forEach((f, c) => { const d = b[c]!; for (let i = 0; i < n; i++) { const v = f(i / sr, i); d[i] = v; const a = v < 0 ? -v : v; if (a > m) m = a; } });
  const z = Math.max(1, Math.floor(fade * sr)); for (const d of b) { for (let i = 0; i < n; i++) d[i]! *= (peak / m) * Math.min(1, (n - i) / z); } return b;
}
/** Cose el final con el principio para que el bucle no se note. */
export const loop = (b: Raw, x: number): Raw => b.map((s) => { const n = s.length - x, d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = i < x ? s[i]! * Math.sqrt(i / x) + s[n + i]! * Math.sqrt(1 - i / x) : s[i]!; return d; });

/** Chasquido: dos o tres roturas pegadas, secas y con pegada en medios. */
function crack(sr: number, k: number): Raw {
  const r = rng(911 + k * 77), a = new Svf(sr, 1500 + k * 350, 0.9), h = new Svf(sr, 420, 0.7), at = [0, 0.009 + k * 0.004, 0.021 + k * 0.006];
  return make(sr, 0.3, [(t) => { let e = 0; for (let i = 0; i < 3; i++) if (t >= at[i]!) e += exp(-(t - at[i]!) * (i ? 95 : 60)) * [1, 0.7, 0.5][i]!; const n = r(); a.run(n * e); const c = t < 0.0016 ? 1 - t / 0.0016 : 0; return h.run(Math.tanh((n * e * 0.55 + a.band * 1.1 + c * 1.6) * 2.6)); }], 0.95, 0.05);
}
/** Cuerpo: bola de fuego. Ruido que se apaga de agudo a grave, sacudido por la turbulencia y recortado como un micro desbordado. */
function body(sr: number, k: number): Raw {
  const mid = rng(31 + k), ch = (c: number) => {
    const r = rng(1201 + k * 97 + c * 13), a = new Svf(sr), b = new Svf(sr), w = new Svf(sr, 24 + k * 5, 0.7), w2 = new Svf(sr, 7, 0.7), ring = new Float32Array(Math.floor(sr * 0.21)); let lp = 0;
    return (t: number, i: number): number => {
      const n = r() * 0.8 + mid() * 0.35; lp += 0.35 * (n - lp); if ((i & 15) === 0) { const f = 95 + 4300 * exp(-t * 10) + 820 * exp(-t * 2.1); a.set(f, 0.8); b.set(f * 1.25, 0.7); w.set(24 + k * 5, 0.7); }
      a.run(lp + n * 0.25 * exp(-t * 14)); b.run(a.low); w.run(r()); w2.run(r()); const tur = Math.max(0.12, 1 + (w.low * 13 + w2.low * 16) * Math.min(1, 0.15 + t * 2.4)), e = (1 - exp(-t * 700)) * (0.95 * exp(-t * 7) + 0.5 * exp(-t * 2.3));
      let y = Math.tanh(b.low * tur * e * 7.5); const L = ring.length, p = i % L; y += 0.26 * ring[(p + L - Math.floor(sr * (0.083 + c * 0.011))) % L]! + 0.15 * ring[(p + L - Math.floor(sr * (0.171 - c * 0.013))) % L]!; ring[p] = y * 0.9; return y;
    };
  }; return make(sr, 1.9, [ch(0), ch(1)], 0.95, 0.25);
}
/** Subgrave que cae de unos 60 a 35 Hz, con armónicos para que también se intuya en altavoces pequeños. */
function sub(sr: number, k: number): Raw { let p = 0; return make(sr, 1.25, [(t) => { p += (TAU * (34 + 27 * exp(-t * 4.2) + (70 + k * 25) * exp(-t * 48))) / sr; const e = Math.min(1, t / 0.004) * (0.35 * exp(-t * 9) + 0.75 * exp(-t * 3.4)); return Math.tanh(Math.sin(p) * e * 1.9) + 0.12 * Math.sin(p * 2 + 0.6) * e; }], 0.95, 0.2); }
/** Escombros: chapas que tintinean, cascotes y gravilla que llegan tarde y se van espaciando. */
function debris(sr: number, k: number): Raw {
  const n = Math.floor(sr * 2.5), D = [new Float32Array(n), new Float32Array(n)], r = rng(4001 + k * 131), u = () => (r() + 1) / 2;
  for (let g = 0; g < 64; g++) {
    const at = 0.1 + 2 * u() ** 1.7, a = (0.25 + 0.75 * u() ** 2) * exp(-at * 1.25), pan = u(), chapa = g % 3 !== 0, f = chapa ? 380 * 2 ** (u() * 2.4) : 170 * 2 ** (u() * 1.6), k1 = chapa ? 26 + 44 * u() : 60 + 60 * u(), i0 = Math.floor(at * sr), L = Math.min(n - i0, Math.floor((chapa ? 0.32 : 0.09) * sr)), R = chapa ? [1, 1.35 + 0.4 * u(), 2.1 + 0.6 * u(), 3.3 + u(), 4.9 + u()] : [1, 1.9], ph = R.map(() => u() * 6);
    for (let i = 0; i < L; i++) { const t = i / sr; let y = r() * (chapa ? 0.8 * exp(-t * 150) + 0.12 * exp(-t * k1) : 0.9 * exp(-t * 110)); for (let m = 0; m < R.length; m++) y += (Math.sin(TAU * f * R[m]! * t + ph[m]!) * exp(-t * k1 * (1 + m * 0.6))) / (1.3 + m); y *= a * Math.min(1, i / 24); D[0]![i0 + i]! += y * Math.sqrt(1 - pan); D[1]![i0 + i]! += y * Math.sqrt(pan); }
  }
  const s = [new Svf(sr, 2400, 0.8), new Svf(sr, 2100, 0.8)]; return make(sr, 2.5, [0, 1].map((c) => (t: number, i: number) => { const g = r() > 0.988 - 0.012 * bell(t, 0.5, 0.25, 0.5) ? r() : 0; s[c]!.run(g * bell(t, 0.45, 0.2, 0.45)); return Math.tanh(D[c]![i]! * 1.5 + s[c]!.band * 1.2); }), 0.9, 0.3);
}
/** Trueno sordo: lo que llega de una explosión lejana o enorme. */
function rumble(sr: number, k: number): Raw {
  const ch = (c: number) => { const r = rng(7001 + k * 57 + c), a = new Svf(sr), w = new Svf(sr, 6 + k * 2, 0.8); return (t: number, i: number): number => { if ((i & 31) === 0) a.set(75 + 210 * exp(-t * 2.4), 1); a.run(r()); w.run(r()); return Math.tanh(a.low * Math.max(0.2, 1 + w.low * 26) * (1 - exp(-t * 26)) * exp(-t * 1.35) * 5); }; };
  return make(sr, 3.4, [ch(0), ch(1)], 0.95, 0.6);
}
/** Latigazo de aire de algo que pasa pegado; el pico cae en WHOOSH segundos. */
export const WHOOSH = 0.42;
function whoosh(sr: number, k: number): Raw {
  const r = rng(211 + k * 19), a = new Svf(sr), l = new Svf(sr, 130, 0.9); return make(sr, 1.15, [(t, i) => { const b = bell(t, WHOOSH, 0.075, 0.12), n = r(); if ((i & 15) === 0) a.set(340 + (1900 + k * 350) * bell(t, WHOOSH, 0.11, 0.15), 1.5); a.run(n); l.run(n); return (a.band * 0.75 + n * 0.05) * b ** 1.25 + l.low * 1.5 * bell(t, WHOOSH + 0.02, 0.05, 0.1) ** 1.5; }], 0.95, 0.2);
}
/** Soplido de polvo al caer: aire que se derrama hacia los lados. */
function puff(sr: number, k: number): Raw { const r = rng(607 + k * 3), a = new Svf(sr), g = new Svf(sr, 3000, 0.8); return make(sr, 1.1, [(t, i) => { const n = r(); if ((i & 15) === 0) a.set(190 + 1150 * exp(-t * 5.5), 0.9); a.run(n); g.run(r() > 0.99 ? r() * 3 : 0); return (a.band + n * 0.05 * exp(-t * 9)) * (1 - exp(-t * 42)) * exp(-t * 4.4) + g.band * 0.5 * exp(-t * 6); }], 0.9, 0.15); }
/** Golpe del chasis: chapa gruesa remendada, con una pieza suelta que repica. */
function plate(sr: number, k: number): Raw {
  const r = rng(83 + k * 7), f = [128, 151, 111][k % 3]!, P = [[1, 13, 1], [1.62, 17, 0.75], [2.41, 21, 0.6], [3.87, 30, 0.42], [5.3, 40, 0.3]], T = [0.085, 0.13, 0.165, 0.24].map((x) => x * (0.9 + k * 0.1));
  return make(sr, 0.7, [(t) => { let y = r() * exp(-t * 330) * 0.8; for (const [m, d, g] of P) y += Math.sin(TAU * f * m! * t + 1.4 * Math.sin(TAU * 41 * t) * exp(-t * 30)) * exp(-t * d!) * g!; for (let i = 0; i < 4; i++) { const u = t - T[i]!; if (u > 0) y += (Math.sin(TAU * (1240 + i * 310) * u) * 0.5 + r() * 0.4) * exp(-u * 75) * (0.4 - i * 0.07); } return Math.tanh(y * 1.1); }], 0.9, 0.1);
}

/** Viento de casco: rachas y bataneo; seis segundos bastan para que no se reconozca la vuelta. */
function wind(sr: number): Raw {
  const ch = (c: number) => { const r = rng(5003 + c * 71), a = new Svf(sr), b = new Svf(sr), h = new Svf(sr, 3600, 0.7), g = new Svf(sr, 0.9, 0.7), f = new Svf(sr, 9, 1.1); return (_t: number, i: number): number => { const n = r(); g.run(r()); f.run(r()); const ra = g.low * 34, ba = f.low * 9; if ((i & 31) === 0) { a.set(620 * (1 + Math.max(-0.5, Math.min(0.9, ra * 0.55))), 0.9); b.set(1500 * (1 + Math.max(-0.4, Math.min(0.7, ra * 0.4))), 1.3); } a.run(n); b.run(n); const y = h.run(n); return (a.band + b.band * 0.55 + y * 0.05) * Math.max(0.25, 1 + ra * 0.5 + ba * 0.55); }; };
  return loop(make(sr, 6.4, [ch(0), ch(1)], 0.95, 0.001), Math.floor(0.4 * sr));
}
/** Presión: el empujón grave del aire contra la cabina. */
function press(sr: number): Raw { const r = rng(9001), a = new Svf(sr, 62, 1.3), f = new Svf(sr, 7.5, 1); return loop(make(sr, 5.4, [() => { a.run(r()); f.run(r()); return Math.tanh(a.low * Math.max(0.15, 1 + f.low * 22) * 3); }], 0.95, 0.001), Math.floor(0.4 * sr)); }

// Motor de un saqueador: explosiones que hacen sonar tubos. [pulsos/s, tubos [Hz, Q, nivel], golpe cojo, ruido, silbido Hz y nivel, apretado]
const M: Record<Motor, [number, [number, number, number][], number, number, number, number, number]> = {
  wasp: [88, [[430, 3.5, 1], [1180, 5, 0.9], [2650, 6, 0.42]], 0.72, 0.42, 1860, 0.06, 2],
  hound: [66, [[205, 3, 0.8], [560, 4, 1], [1320, 5, 0.7]], 0.45, 0.28, 0, 0, 2.6],
  moto: [126, [[420, 4, 1], [1500, 5, 0.8], [3100, 6, 0.3]], 0.85, 0.22, 0, 0, 2.2],
  buggy: [84, [[250, 3, 0.8], [780, 4, 1], [1900, 5, 0.6]], 0.6, 0.3, 0, 0, 2.4],
  truck: [36, [[130, 3, 1], [390, 4, 0.9], [980, 5, 0.6]], 0.55, 0.4, 2180, 0.07, 2.4],
  vulture: [20, [[105, 2.4, 1], [310, 2, 0.8], [1150, 2.5, 0.5]], 0.9, 0.9, 940, 0.05, 1.8],
  boss: [28, [[84, 3, 1], [240, 3, 0.9], [690, 4, 0.7], [1500, 5, 0.35]], 0.7, 0.5, 830, 0.09, 3],
};
/** Dos segundos que casan solos: pulsos enteros, ruido repetido y los filtros ya asentados de una vuelta previa. */
function motor(sr: number, k: Motor): Raw {
  const [hz, tubos, cojo, ruido, sil, sg, ap] = M[k], n = sr * 2, r = rng(hz * 131 + 7), F = tubos.map(([f, q]) => new Svf(sr, f, q)), x = new Float32Array(n), N = Math.round(hz * 2), amp = Array.from({ length: N }, (_, i) => (i % 2 ? cojo : 1) * (0.86 + 0.14 * r())), aire = new Svf(sr, 2300, 0.8);
  for (let i = 0; i < n; i++) { const f = (i * N) / n, j = Math.floor(f), u = (f - j) / hz, e = exp(-u * Math.max(60, hz * 3)); x[i] = amp[j]! * (exp(-u * 900) * (1 - exp(-u * 9000)) * 3 + e * r() * ruido); }
  const o = new Float32Array(n); for (let v = 0; v < 2; v++) for (let i = 0; i < n; i++) { let y = 0; for (let q = 0; q < F.length; q++) { F[q]!.run(x[i]!); y += F[q]!.band * tubos[q]![2]; } aire.run(x[i]!); if (v) { const t = i / sr; o[i] = Math.tanh((y + aire.band * 0.35) * ap) + (sil ? Math.sin(TAU * sil * t + 2.2 * Math.sin(TAU * 3 * t)) * sg : 0); } }
  return make(sr, 2, [(_t, i) => o[i]!], 0.9, 0);
}

/** Todo lo que hay que hornear: nombre («crack.0», «motor.wasp») y cómo se hace. */
export function recipes(sr: number): [string, () => Raw][] {
  const o = [...recetasBanda(sr), ...recetasSelva(sr), ...recetasNieve(sr)], add = (k: string, n: number, f: (sr: number, i: number) => Raw): void => { for (let i = 0; i < n; i++) o.push([`${k}.${i}`, () => f(sr, i)]); };
  add('crack', 3, crack); add('body', 3, body); add('sub', 2, sub); add('debris', 3, debris); add('rumble', 2, rumble); add('whoosh', 3, whoosh); add('puff', 2, puff); add('plate', 3, plate); add('wind', 1, wind); add('press', 1, press); for (const k of Object.keys(M) as Motor[]) o.push([`motor.${k}`, () => motor(sr, k)]); o.push(...recetasM2(sr)); return o;
}
const done = new Map<number, Promise<Baked>>();
/** Instrumentos de bake-banda.ts y bake-selva.ts, a mano en cuanto salen del horno; van los primeros. */
export const banda: Record<string, AudioBuffer> = {};
/** Hornea en otro hilo para no parar la imagen; si no se puede, en este y a ratos. `now`, aquí y de un tirón (pruebas). */
export function bake(sr: number, now = false): Promise<Baked> {
  const had = done.get(sr); if (had) return had;
  const b: Baked = { crack: [], body: [], sub: [], debris: [], rumble: [], whoosh: [], puff: [], plate: [], wind: [], press: [], aviso: [], carga: [], agua: [], chorro: [], losa: [], rotura: [], motor: {} }, listo = new Set<string>();
  const put = (k: string, raw: Raw): void => { const q = new AudioBuffer({ length: raw[0]!.length, numberOfChannels: raw.length, sampleRate: sr }), [a, i] = k.split('.') as [keyof Baked, string]; raw.forEach((d, c) => q.copyToChannel(d, c)); ((a as string) === 'banda' ? banda : (b[a] as Record<string, AudioBuffer>))[i] = q; listo.add(k); };
  const p = new Promise<Baked>((ok) => {
    if (now) { for (const [k, f] of recipes(sr)) put(k, f()); ok(b); return; }
    const solo = (): void => { const r = recipes(sr).filter(([k]) => !listo.has(k)), go = (): void => { const q = r.shift(); if (!q) { ok(b); return; } put(q[0], q[1]()); setTimeout(go, 60); }; go(); };
    try { const w = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<[string, Raw] | null>) => { if (e.data) put(...e.data); else { w.terminate(); ok(b); } }; w.onerror = () => { w.terminate(); solo(); }; w.postMessage(sr); } catch { solo(); }
  }); done.set(sr, p); return p;
}
