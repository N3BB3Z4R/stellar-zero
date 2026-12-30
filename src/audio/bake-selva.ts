// Los instrumentos de los mundos 12 y 13 (la madera de la Selva, el casco y la radio de la Luna) y los sonidos de sus reglas, horneados.
import { bell, loop, make, rng, Svf, type Raw } from './bake.ts';
const TAU = Math.PI * 2, exp = Math.exp, hz = (m: number): number => 440 * 2 ** ((m - 69) / 12), suave = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Nota MIDI a la que suena cada instrumento afinado sin transportar. */
export const TONO = { tambor: 53, marimba: 65, voz: 41, barro: 36, casco: 31, vidrio: 67 } as const;
/** Lo que tarda la rama en devolverte: la madera se queja cada vez más seguido hasta ese instante. */
export const RAMA = 1.2;

/** Tronco hueco con ranura: la lengua de madera y el aire de dentro. */
function tambor(sr: number): Raw { const f = hz(TONO.tambor), r = rng(811), a = new Svf(sr, 1300, 1.1); let p = 0; return make(sr, 0.5, [(t) => { p += (TAU * f * (1 + 0.12 * exp(-t * 60))) / sr; a.run(r()); return Math.tanh((Math.sin(p) * exp(-t * 9) + Math.sin(p * 2.76) * 0.42 * exp(-t * 19) + Math.sin(p * 5.4) * 0.22 * exp(-t * 38) + a.band * exp(-t * 170) * 1.5) * 1.35); }], 0.92, 0.08); }
/** Un árbol entero usado de bombo: el golpe del mazo, la madera y el suelo. */
function tronco(sr: number): Raw {
  const ch = (c: number) => { const r = rng(1487 + c * 17), a = new Svf(sr, 620, 1.4), l = new Svf(sr, 210, 0.8); let p = 0; return (t: number): number => { p += (TAU * (50 + 34 * exp(-t * 22))) / sr; const n = r(); a.run(n); l.run(n); return Math.tanh(Math.sin(p) * exp(-t * 5) * 1.5 + Math.sin(TAU * 236 * t) * exp(-t * 21) * 0.7 + Math.sin(TAU * 397 * t) * exp(-t * 30) * 0.45 + a.band * exp(-t * 60) * 1.6 + l.low * exp(-t * 6) * 0.55); }; };
  return make(sr, 1.1, [ch(0), ch(1)], 0.95, 0.3);
}
/** Marimba: la lámina (1, 3,93 y 9,2) y el tubo que tiembla un poco. */
function marimba(sr: number): Raw { const f = hz(TONO.marimba), r = rng(367), l = new Svf(sr, 900, 0.7); return make(sr, 1.2, [(t) => { l.run(r()); return (Math.sin(TAU * f * t) * exp(-t * 4.6) * (1 + 0.12 * Math.sin(TAU * 5.5 * t)) + Math.sin(TAU * f * 3.932 * t) * 0.34 * exp(-t * 15) + Math.sin(TAU * f * 9.24 * t) * 0.13 * exp(-t * 42) + l.low * exp(-t * 230) * 1.4) * Math.min(1, t / 0.0012); }], 0.9, 0.25); }
/** Un coro grave a lo lejos: seis gargantas que no van del todo juntas y pasan de la «o» a la «a». */
function voz(sr: number): Raw {
  const f = hz(TONO.voz), ch = (c: number) => { const r = rng(5531 + c * 23), P = [0.1, 0.35, 0.62, 0.8, 0.22, 0.5], a = new Svf(sr), b = new Svf(sr), d = new Svf(sr, 2350, 7), l = new Svf(sr, 3000, 0.6), w = new Svf(sr, 3, 0.8); return (t: number, i: number): number => { let y = 0; w.run(r()); for (let k = 0; k < 6; k++) { const v = f * (k === 5 ? 1.5 : k === 4 ? 0.5 : 1) * (1 + (k - 2) * 0.0035 + 0.007 * Math.sin(TAU * (4.3 + k * 0.37) * t + k * 2 + c) - 0.05 * exp(-t * (7 + k))); P[k] = (P[k]! + v / sr) % 1; const u = P[k]!; y += (u < 0.62 ? Math.sin((Math.PI * u) / 0.62) ** 2 : 0) - 0.31; }
    y += r() * 0.16; const o = suave(0.15, 0.9, t); if ((i & 31) === 0) { a.set(390 + 260 * o, 6); b.set(720 + 370 * o, 7); } a.run(y); b.run(y); d.run(y); l.run(a.band + b.band * 0.8 + d.band * 0.22 + y * 0.1); return Math.tanh(l.low * 0.8) * suave(0, 0.22, t) * (1 - suave(1.5, 2.8, t)) * (1 + w.low * 2); }; };
  return make(sr, 2.8, [ch(0), ch(1)], 0.9, 0.2);
}
/** Bajo de barro: dos sierras forzadas que mastican la nota dos veces. */
function barro(sr: number): Raw {
  const f = hz(TONO.barro), a = new Svf(sr), b = new Svf(sr), l = new Svf(sr, 150, 0.7); let p = 0, q = 0.4; return make(sr, 0.9, [(t, i) => { p = (p + f / sr) % 1; q = (q + (f * 1.009) / sr) % 1; const s = Math.tanh((p * 2 - 1 + (q * 2 - 1) * 0.8 + Math.sin(TAU * p + 3 * exp(-t * 6) * Math.sin(TAU * p * 3)) * 0.9) * 2.2), u = bell(t, 0.045, 0.03, 0.09) + 0.55 * bell(t, 0.3, 0.09, 0.14); if ((i & 15) === 0) { a.set(210 + 720 * u, 2); b.set(520 + 1500 * u, 3); } a.run(s); b.run(s); l.run(s); return Math.tanh((a.band * 1.2 + b.band * 0.7 + l.low * 0.9 + s * 0.06) * 1.9) * Math.min(1, t / 0.002) * exp(-t * 0.8); }], 0.95, 0.08);
}
/** Semillas en una calabaza. */
function semillas(sr: number): Raw { const r = rng(1213), h = new Svf(sr, 5200, 0.8), a = new Svf(sr, 7200, 1.6); return make(sr, 0.13, [(t) => { const n = r() * (r() > 0.2 ? 1 : 0.25); a.run(n); return (h.run(n) * 0.6 + a.band) * bell(t, 0.022, 0.009, 0.02) ** 1.4; }], 0.9, 0.03); }
/** Latigazo de hojas: la rama vuelve, el aire se abre y miles de hojas llegan un poco después. */
function hojas(sr: number): Raw {
  const ch = (c: number) => { const r = rng(2203 + c * 37), a = new Svf(sr), h = new Svf(sr, 3600, 0.7), g = new Svf(sr, 5200, 1.2), w = new Svf(sr, 26, 1); return (t: number, i: number): number => { const n = r(), b = bell(t, 0.07, 0.025, 0.05); if ((i & 7) === 0) a.set(500 + 3600 * b, 1.3); a.run(n); w.run(r()); h.run(n); g.run(r() > 0.975 ? r() * 5 : 0); const e = suave(0.03, 0.12, t) * exp(-t * 4.2); return Math.tanh(a.band * b * 1.9 + Math.sin(TAU * 120 * t) * exp(-t * 26) * 0.5 + (n - h.low) * 0.16 * e * Math.max(0.15, 1 + w.low * 9) + g.band * e * 0.75); }; };
  return make(sr, 1.2, [ch(0), ch(1)], 0.92, 0.4);
}
/** La rama se dobla: tirones de fibra, cada vez más seguidos y más agudos, hasta RAMA segundos. */
function cruje(sr: number): Raw {
  const ch = (c: number) => { const r = rng(4409 + c * 13), F = [186, 343, 690, 1290, 2350].map((f, k) => new Svf(sr, f * (1 + (c ? 0.008 : -0.008) * (k - 2)), 9 - k)), l = new Svf(sr, 85, 1.5); let p = 0, am = 1; return (t: number): number => { const u = Math.min(1, t / RAMA), v = 11 + 74 * u ** 1.8; p += (v * (1 + 0.5 * r())) / sr; if (p >= 1) { p -= 1; am = 0.45 + 0.55 * Math.abs(r()); } const x = exp(-p * (1000 / v)) * am * (1 + 0.6 * r()); let y = 0; for (let k = 0; k < 5; k++) { F[k]!.run(x); y += F[k]!.band * [0.5, 0.7, 1, 1.25, 1.25][k]! * (k > 2 ? 0.55 + 0.9 * u : 1); } l.run(r()); return Math.tanh(y * 1.5 + l.low * 0.6 * exp(-t * 3)) * (0.4 + 0.6 * u) * Math.min(1, t / 0.01) * (1 - suave(RAMA - 0.02, RAMA + 0.12, t)); }; };
  return make(sr, RAMA + 0.15, [ch(0), ch(1)], 0.92, 0.05);
}
/** Cuatro segundos de insectos: dos cigarras que se turnan y grillos por debajo. */
function insectos(sr: number): Raw {
  const x = Math.floor(0.4 * sr), ch = (c: number) => { const r = rng(9343 + c * 7), a = new Svf(sr, 4700 + c * 260, 7), b = new Svf(sr, 6100 - c * 300, 9); return (t: number): number => { const n = r(), z = 0.5 + 0.5 * Math.sin(TAU * (0.25 * t + c * 0.5)), tr = (0.5 + 0.5 * Math.sin(TAU * (46 + c * 3) * t)) ** 2; a.run(n); b.run(n); let g = 0; for (let k = 0; k < 3; k++) { const u = (t * (1.5 + k * 0.25) + k * 0.31 + c * 0.17) % 1; if (u < 0.2) g += Math.sin(TAU * (2850 + k * 410 + c * 60) * t) * Math.sin((Math.PI * u) / 0.2) * (Math.sin(TAU * 34 * t) > -0.2 ? 1 : 0.1); } return a.band * z * tr * 1.1 + b.band * (1 - z) * 0.35 + g * 0.09; }; };
  return loop(make(sr, 4.4, [ch(0), ch(1)], 0.9, 0.001), x);
}
/** Un pájaro del tamaño de un avión: graznido que cae, con garganta. */
function ave(sr: number): Raw { const r = rng(6421), a = new Svf(sr, 820, 2.5), b = new Svf(sr, 1900, 3), w = new Svf(sr, 38, 1.5); let p = 0; return make(sr, 1.7, [(t) => { const n = r(); w.run(n); const f = t < 0.5 ? 250 + 520 * Math.sin((Math.PI * t) / 0.62) : 700 * exp(-(t - 0.5) * 1.25) * (t < 0.62 ? 0.95 : 1); p += (TAU * f * (1 + w.low * 1.4)) / sr; const s = Math.sin(p + 1.9 * Math.sin(p) + 0.8 * Math.sin(p * 0.5)); a.run(s + n * 0.18); b.run(s); return Math.tanh((a.band + b.band * 0.7 + s * 0.12) * 1.3) * suave(0, 0.08, t) * (1 - 0.75 * bell(t, 0.53, 0.02, 0.03)) * (1 - suave(0.9, 1.65, t)); }], 0.9, 0.1); }

/** Bajo que se oye por el casco: la nota entra blanda y la chapa le contesta. */
function casco(sr: number): Raw { const f = hz(TONO.casco), r = rng(133), l = new Svf(sr, 190, 1.2); let p = 0; return make(sr, 1.8, [(t) => { p += (TAU * f * (1 + 0.35 * exp(-t * 45))) / sr; l.run(r()); return Math.tanh((Math.sin(p) + 0.42 * Math.sin(p * 2 + 0.4) * exp(-t * 1.5) + 0.24 * Math.sin(p * 3) * exp(-t * 4) + 0.1 * Math.sin(p * 5.02) * exp(-t * 9)) * exp(-t * 1.5) * 1.25 + (Math.sin(TAU * 176 * t) * 0.24 + Math.sin(TAU * 307 * t) * 0.15) * exp(-t * 15) + l.low * exp(-t * 48) * 0.7) * Math.min(1, t / 0.006); }], 0.95, 0.3); }
/** Sintetizador limpio, de vidrio: modulación sencilla y un poco de anchura. */
function vidrio(sr: number): Raw { const f = hz(TONO.vidrio), ch = (c: number) => (t: number): number => { const g = f * (1 + (c ? 0.0011 : -0.0011)); return (Math.sin(TAU * g * t + 1.5 * exp(-t * 5) * Math.sin(TAU * g * 2 * t) + 0.35 * exp(-t * 16) * Math.sin(TAU * g * 7 * t)) * exp(-t * 1.9) + 0.3 * Math.sin(TAU * g * 0.5 * t) * exp(-t * 2.6)) * Math.min(1, t / 0.004); }; return make(sr, 2.2, [ch(0), ch(1)], 0.9, 0.5); }
/** Percusión seca: un golpe de nudillo en la chapa, sin sala. */
function taco(sr: number): Raw { const r = rng(59), a = new Svf(sr, 2100, 1.4); let p = 0; return make(sr, 0.09, [(t) => { p += (TAU * (330 + 420 * exp(-t * 150))) / sr; a.run(r()); return Math.tanh((Math.sin(p) * exp(-t * 62) + a.band * exp(-t * 110) * 1.3) * 1.4); }], 0.92, 0.015); }
/** Dentro del traje: se coge aire, un clic de válvula y se suelta. */
function aliento(sr: number): Raw { const r = rng(3019), a = new Svf(sr), b = new Svf(sr, 2600, 1.4), l = new Svf(sr, 160, 1); return make(sr, 3, [(t, i) => { const n = r(), d = suave(0.02, 0.35, t) * (1 - suave(0.85, 1.12, t)), s = suave(1.42, 1.62, t) * (1 - suave(1.8, 2.9, t)); if ((i & 31) === 0) a.set(d > s ? 900 + 900 * t : 560 + 260 * s, 1.5); a.run(n); b.run(n); l.run(n); const c = t - 1.3; return a.band * (d * 0.75 + s) + b.band * (d * 0.35 + s * 0.12) + l.low * s * 0.8 + (c > 0 ? (Math.sin(TAU * 1450 * c) + n * 0.5) * exp(-c * 260) * 0.35 : 0); }], 0.9, 0.1); }
/** Radio: chasquido, alguien que habla sin que se le entienda y el pitido de fin. */
function radio(sr: number, k: number): Raw {
  const r = rng(7717 + k * 101), u = (): number => (r() + 1) / 2, S = Array.from({ length: 8 }, (_, i) => ({ t: 0.1 + i * 0.145 + 0.03 * r(), l: 0.075 + 0.06 * u(), a: 330 + 480 * u(), b: 950 + 1150 * u(), g: u() < 0.16 ? 0 : 0.6 + 0.4 * u() })), a = new Svf(sr), b = new Svf(sr), h = new Svf(sr, 480, 0.8), l = new Svf(sr, 2500, 0.8); let p = 0, j = 0;
  return make(sr, 1.75, [(t) => { while (j < 7 && t >= S[j + 1]!.t) j++; const q = S[j]!, e = t < 1.33 ? q.g * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - q.t) / q.l))) : 0; if (Math.floor(t * sr) % 32 === 0) { a.set(q.a, 5); b.set(q.b, 6); } p = (p + ((k ? 172 : 112) * (1 + 0.12 * Math.sin(t * 7 + k) - 0.1 * t)) / sr) % 1; const x = (exp(-p * 7) - 0.14) * e + r() * 0.05 * e; a.run(x); b.run(x); const n = r(), v = h.run(a.band * 1.3 + b.band * 0.9 + n * 0.035 + (t < 0.05 ? n * 0.4 : 0)); l.run(Math.tanh(v * 3.2)); return (l.low + (t > 1.42 && t < 1.62 ? Math.sin(TAU * 2500 * t) * 0.17 * Math.min(1, (t - 1.42) / 0.004, (1.62 - t) / 0.004) : 0)) * (1 - suave(1.64, 1.7, t)) * Math.min(1, t / 0.002); }], 0.9, 0.03);
}

/** Cuatro segundos de burbujas que suben, con la masa de agua detrás. */
function burbujas(sr: number): Raw {
  const n = Math.floor(4 * sr), D = [new Float32Array(n), new Float32Array(n)], r = rng(8087), u = (): number => (r() + 1) / 2;
  for (let g = 0; g < 78; g++) { const i0 = Math.floor(u() * n), f = 230 * 2 ** (u() * 2.5), k = 13 + 26 * u(), L = Math.floor((3.2 / k) * sr), a = (0.2 + 0.8 * u() ** 2) * (330 / (f + 200)), pan = u(); let p = 0; for (let i = 0; i < L; i++) { const t = i / sr; p += (TAU * f * (1 + t * k * 0.16)) / sr; const y = Math.sin(p) * exp(-t * k) * Math.min(1, t / 0.004) * a, q = (i0 + i) % n; D[0]![q]! += y * Math.sqrt(1 - pan); D[1]![q]! += y * Math.sqrt(pan); } }
  return make(sr, 4, [(_t, i) => D[0]![i]!, (_t, i) => D[1]![i]!], 0.9, 0.0001);
}
/** La nave se hunde: el golpe y el agua que se cierra encima. */
function zambulle(sr: number): Raw { const ch = (c: number) => { const r = rng(2801 + c * 19), a = new Svf(sr), g = new Svf(sr, 700, 3); let p = 0; return (t: number, i: number): number => { const n = r(); if ((i & 15) === 0) a.set(150 + 6000 * exp(-t * 9), 0.8); a.run(n); g.run(r() > 0.995 ? r() * 9 : 0); p += (TAU * (38 + 70 * exp(-t * 12))) / sr; return Math.tanh(Math.sin(p) * exp(-t * 4.5) * 1.3 + a.low * exp(-t * 3.4) * 1.7 + g.band * suave(0.1, 0.4, t) * exp(-t * 2) * 0.8); }; }; return make(sr, 1.3, [ch(0), ch(1)], 0.95, 0.4); }
/** Y sale: el mundo se abre de golpe, el aire entra y el agua cae a los lados. */
function emerge(sr: number): Raw { const ch = (c: number) => { const r = rng(3907 + c * 31), a = new Svf(sr), h = new Svf(sr, 2800, 0.7), g = new Svf(sr, 3900, 2); let p = 0; return (t: number, i: number): number => { const n = r(); if ((i & 15) === 0) a.set(420 + 4600 * bell(t, 0.06, 0.03, 0.16), 0.8); a.run(n); h.run(n); g.run(r() > 0.99 ? r() * 5 : 0); p += (TAU * (52 + 60 * exp(-t * 20))) / sr; return Math.tanh((a.band * 1.5 + n * 0.3) * bell(t, 0.05, 0.02, 0.09) + Math.sin(p) * exp(-t * 8) * 0.9 + (n - h.low) * 0.13 * suave(0.05, 0.2, t) * exp(-t * 2.6) + g.band * 0.55 * suave(0.08, 0.3, t) * exp(-t * 2.4)); }; }; return make(sr, 1.6, [ch(0), ch(1)], 0.95, 0.5); }

export const recetasSelva = (sr: number): [string, () => Raw][] => ([['tambor', tambor], ['tronco', tronco], ['marimba', marimba], ['voz', voz], ['barro', barro], ['semillas', semillas], ['hojas', hojas], ['cruje', cruje], ['insectos', insectos], ['ave', ave], ['casco', casco], ['vidrio', vidrio], ['taco', taco], ['aliento', aliento], ['radio', (s) => radio(s, 0)], ['radio2', (s) => radio(s, 1)], ['burbujas', burbujas], ['zambulle', zambulle], ['emerge', emerge]] as [string, (sr: number) => Raw][]).map(([k, f]) => [`banda.${k}`, () => f(sr)]);
