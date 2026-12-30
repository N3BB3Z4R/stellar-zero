// Los instrumentos de los mundos 9 a 11 y del jefe, horneados: el mar, el tren y la máquina. Los afinados dicen a qué nota MIDI suenan sin transportar.
import { make, rng, Svf, type Raw } from './bake.ts';
const TAU = Math.PI * 2, exp = Math.exp, hz = (m: number): number => 440 * 2 ** ((m - 69) / 12), suave = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Nota de cada instrumento afinado. */
export const NOTA = { boya: 68, bocina: 51, sucio: 39, maquina: 34 } as const;
/** Lo que tarda la resaca en llegar al golpe: dos pulsos a 128. */
export const RESACA = 0.9375;

/** Rompe la ola: golpe hondo, muro de agua y espuma que se retira. */
function ola(sr: number): Raw {
  const ch = (c: number) => { const r = rng(2411 + c * 53), a = new Svf(sr), h = new Svf(sr, 3400, 0.6), w = new Svf(sr, 17, 0.8); let p = 0; return (t: number, i: number): number => { const n = r(); p += (TAU * (44 + 40 * exp(-t * 15) + 150 * exp(-t * 70))) / sr; if ((i & 15) === 0) a.set(260 + 3800 * exp(-t * 6), 0.7); a.run(n); h.run(r()); w.run(r()); return Math.tanh(Math.sin(p) * exp(-t * 4.6) * 1.7 + a.low * exp(-t * 5) * 1.5 + n * exp(-t * 120) * 1.1) + h.band * (1 - exp(-t * 14)) * exp(-t * 3.4) * Math.max(0.2, 1 + w.low * 7) * 0.62; }; };
  return make(sr, 1.5, [ch(0), ch(1)], 0.95, 0.4);
}
/** El mar se recoge: aire que sube y se corta en seco donde rompe la ola. */
function resaca(sr: number): Raw {
  const ch = (c: number) => { const r = rng(733 + c * 29), a = new Svf(sr), b = new Svf(sr); return (t: number, i: number): number => { const u = t / RESACA; if ((i & 15) === 0) { a.set(300 * 2 ** (u * 3.6), 1.6); b.set(900 * 2 ** (u * 2.8), 2.2); } const n = r(); a.run(n); b.run(n); return (a.band + b.band * 0.5) * u ** 2.2; }; };
  return make(sr, RESACA, [ch(0), ch(1)], 0.9, 0.012);
}
/** Campana de boya: hierro mojado, con el batido de los bronces viejos. */
function boya(sr: number): Raw {
  const f = hz(NOTA.boya), r = rng(97), R: [number, number, number][] = [[0.5, 1.6, 0.35], [1, 2.2, 1], [1.004, 2.4, 0.5], [2.01, 3.6, 0.5], [2.74, 5.5, 0.42], [3.76, 8, 0.25], [5.4, 13, 0.18]]; return make(sr, 2, [(t) => { let y = r() * exp(-t * 500) * 0.3; for (const [m, d, a] of R) y += Math.sin(TAU * f * m * t) * exp(-t * d) * a; return y; }], 0.9, 0.5);
}
/** Rueda sobre la junta del raíl. `k` 0, la primera; 1, la segunda, más aguda y corta. */
function via(sr: number, k: number): Raw {
  const r = rng(401 + k * 11), a = new Svf(sr, 2600 + k * 900, 1.2), P: [number, number, number][] = [[310, 45, 0.9], [742, 55, 0.8], [1630, 60, 0.6], [3170, 70, 0.5], [5210, 85, 0.35]]; return make(sr, 0.14, [(t) => { let y = Math.sin(TAU * (118 + 60 * exp(-t * 80)) * t) * exp(-t * 42) * (k ? 0.35 : 0.9); for (const [f, d, g] of P) y += Math.sin(TAU * f * (1 + k * 0.23) * t + 1.3 * Math.sin(TAU * 211 * t)) * exp(-t * d) * g; a.run(r()); return Math.tanh((y * 0.8 + a.band * exp(-t * 60) * 1.4) * 1.3); }], 0.9, 0.02);
}
/** Bocina de locomotora: cinco trompetas de aire en acorde de sexta, que arrancan un pelo bajas. */
function bocina(sr: number): Raw {
  const N = [0, 4, 7, 9, 12], ch = (c: number) => { const r = rng(877 + c), P = N.map((_, k) => k * 0.17), a = new Svf(sr, 780, 1.3), b = new Svf(sr, 1900, 1.8), h = new Svf(sr, 240, 0.7); return (t: number): number => { let y = 0; const s = 1 - 0.055 * exp(-t * 28); for (let k = 0; k < 5; k++) { P[k] = (P[k]! + (hz(NOTA.bocina + N[k]!) * s * (1 + (k - 2) * 0.0016 * (c ? 1 : -1))) / sr) % 1; y += (P[k]! < 0.22 ? 0.78 : -0.22) * (k === 0 ? 1.1 : 0.85); } y += r() * (0.2 + 0.8 * exp(-t * 30)); a.run(y); b.run(y); const o = h.run(y * 0.4 + a.band * 1.1 + b.band * 0.45); return Math.tanh(o * 0.75) * (1 - exp(-t * 130)); }; };
  return make(sr, 1.9, [ch(0), ch(1)], 0.9, 0.12);
}
/** Freno de aire: el golpe de la válvula y el soplido. */
function freno(sr: number): Raw {
  const ch = (c: number) => { const r = rng(1933 + c * 7), a = new Svf(sr, 5200, 0.9), b = new Svf(sr); return (t: number, i: number): number => { const n = r(); if ((i & 15) === 0) b.set(1500 + 2600 * exp(-t * 9), 1.1); const h = a.run(n); b.run(n); const e = exp(-t * 60) * 1.4 + (1 - exp(-t * 90)) * (0.8 * exp(-t * 7) + 0.25 * exp(-t * 3)); return Math.tanh((h * 0.7 + b.band * 0.8) * e * 1.4 + Math.sin(TAU * 170 * t) * exp(-t * 70)); }; };
  return make(sr, 0.75, [ch(0), ch(1)], 0.9, 0.2);
}
/** Zapatas que chillan contra la rueda: dos modos que se pelean y van cayendo. */
function chirrido(sr: number): Raw {
  const r = rng(599), w = new Svf(sr, 23, 1), v = new Svf(sr, 3300, 3); let p = 0, q = 0; return make(sr, 1.6, [(t) => { w.run(r()); const d = 1 - 0.16 * (t / 1.6) + w.low * 0.05; p += (TAU * 2050 * d) / sr; q += (TAU * 3120 * d) / sr; const e = suave(0, 0.12, t) * (1 - suave(1.2, 1.6, t)) * Math.max(0.1, 1 + w.low * 9); v.run(r()); return Math.tanh((Math.sin(p + 0.9 * Math.sin(q)) + 0.5 * Math.sin(q + 1.1 * Math.sin(p * 0.5)) + v.band * 0.25) * e); }], 0.9, 0.1);
}
/** Bajo de camión: una sierra forzada que dice «uau». */
function sucio(sr: number): Raw {
  const f = hz(NOTA.sucio), a = new Svf(sr), b = new Svf(sr), l = new Svf(sr, 170, 0.7); let p = 0, q = 0; return make(sr, 0.7, [(t, i) => { p = (p + f / sr) % 1; q = (q + (f * 1.007) / sr) % 1; const s = Math.tanh(((p * 2 - 1) + (q < 0.5 ? 0.7 : -0.7) + Math.sin(TAU * p * 2 + 2.4 * exp(-t * 9) * Math.sin(TAU * p)) * 0.8) * 2.6), u = suave(0, 0.07, t) * exp(-Math.max(0, t - 0.07) * 5); if ((i & 15) === 0) { a.set(240 + 950 * u, 2.4); b.set(700 + 1900 * u, 2.8); } a.run(s); b.run(s); l.run(s); return Math.tanh((a.band * 1.3 + b.band * 0.75 + l.low * 0.6 + s * 0.12) * 1.7) * Math.min(1, t / 0.002) * exp(-t * 0.7); }], 0.95, 0.08);
}
/** Bajo de la máquina: hierro que gruñe, con parciales que no casan. */
function maquina(sr: number): Raw {
  const f = hz(NOTA.maquina), a = new Svf(sr), l = new Svf(sr, 150, 0.7); let p = 0; return make(sr, 0.8, [(t, i) => { p += (TAU * f) / sr; const k = 0.9 + 3.6 * exp(-t * 11), s = Math.sin(p + k * Math.sin(p * 2) + k * 0.35 * Math.sin(p * 7.07)) + 0.6 * Math.sign(Math.sin(p * 1.003 + 0.4)); if ((i & 15) === 0) a.set(420 + 3000 * exp(-t * 8), 1.4); a.run(s); l.run(s); return Math.tanh((a.low * 0.8 + a.band * 0.5 + l.low * 0.5) * 2.4) * Math.min(1, t / 0.002) * exp(-t * 0.9); }], 0.95, 0.08);
}
/** Prensa: golpe de tonelada y la nave entera resonando. */
function martillo(sr: number): Raw {
  const r = rng(6007), a = new Svf(sr, 1900, 0.8), M: [number, number, number][] = [[93, 5, 1], [167, 4, 0.8], [291, 4.4, 0.75], [463, 5.2, 0.6], [738, 6.5, 0.5], [1187, 9, 0.4], [1931, 13, 0.28], [3109, 20, 0.2]]; return make(sr, 1.3, [(t) => { let y = Math.sin(TAU * (47 * t + 2.2 * (1 - exp(-t * 32)))) * exp(-t * 11) * 1.8; for (const [f, d, g] of M) y += Math.sin(TAU * f * t + 1.6 * exp(-t * 14) * Math.sin(TAU * 61 * t)) * exp(-t * d) * g * 0.6; a.run(r()); return Math.tanh((y + a.band * exp(-t * 38) * 1.8) * 1.15); }], 0.95, 0.3);
}
/** Un latido por dentro: carne y tubería. */
function latido(sr: number): Raw { const r = rng(15), l = new Svf(sr, 240, 0.8); let p = 0; return make(sr, 0.45, [(t) => { p += (TAU * (45 + 46 * exp(-t * 26))) / sr; l.run(r()); return Math.tanh((Math.sin(p) + 0.35 * Math.sin(p * 2) + 0.16 * Math.sin(p * 3)) * exp(-t * 10) * Math.min(1, t / 0.004) * 1.8 + l.low * exp(-t * 32) * 1.2); }], 0.95, 0.08); }
/** Chapa que se queja: tirones de un cable sobre un casco enorme. */
function gemido(sr: number): Raw {
  const ch = (c: number) => { const r = rng(3701 + c * 5), F = [117, 233, 349, 554, 831].map((f, k) => new Svf(sr, f * (1 + (c ? 0.006 : -0.006) * (k % 2 ? 1 : -1)), 14)), w = new Svf(sr, 5, 1); let p = 0; return (t: number): number => { w.run(r()); p += (52 + 26 * Math.sin(t * 1.9) + w.low * 160) / sr; const u = p % 1, x = exp(-u * 30) * (0.7 + 0.3 * r()); let y = 0; for (let k = 0; k < 5; k++) { F[k]!.run(x); y += F[k]!.band / (1 + k * 0.35); } return Math.tanh(y * 1.4) * suave(0, 0.5, t) * (1 - suave(1.5, 2.5, t)); }; };
  return make(sr, 2.5, [ch(0), ch(1)], 0.9, 0.2);
}
/** Cadena que corre: tres eslabones. */
function cadena(sr: number): Raw { const r = rng(271), h = new Svf(sr, 2900, 0.8); return make(sr, 0.13, [(t) => { let y = 0; for (let k = 0; k < 3; k++) { const u = t - [0, 0.021, 0.036][k]!; if (u >= 0) y += (Math.sin(TAU * (2300 + k * 710) * u) + Math.sin(TAU * (4130 + k * 390) * u) * 0.7 + r() * 0.8) * exp(-u * 110) * [0.6, 1, 0.5][k]!; } return h.run(y); }], 0.9, 0.03); }

export const recetasBanda = (sr: number): [string, () => Raw][] => ([['ola', ola], ['resaca', resaca], ['boya', boya], ['via', (s) => via(s, 0)], ['via2', (s) => via(s, 1)], ['bocina', bocina], ['freno', freno], ['chirrido', chirrido], ['sucio', sucio], ['maquina', maquina], ['martillo', martillo], ['latido', latido], ['gemido', gemido], ['cadena', cadena]] as [string, (sr: number) => Raw][]).map(([k, f]) => [`banda.${k}`, () => f(sr)]);
