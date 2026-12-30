// Más sonidos horneados: el agua y el hormigón del mundo 8, los avisos de los ataques a la pista y la carga del escudo.
import { bell, loop, make, rng, Svf, type Raw } from './bake.ts';
const TAU = Math.PI * 2, exp = Math.exp, sube = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Agua en masa: un trueno que no acaba, con borbotones y rocío. Bucle de seis segundos. */
function agua(sr: number): Raw {
  const ch = (c: number) => { const r = rng(6203 + c * 41), g = new Svf(sr, 55, 0.8), m = new Svf(sr, 260, 0.6), a = new Svf(sr, 1500, 0.5), w = new Svf(sr, 3.2, 0.8), w2 = new Svf(sr, 13, 0.9); return (): number => { const n = r(); g.run(n); m.run(n); a.run(n); w.run(r()); w2.run(r()); const o = Math.max(0.35, 1 + w.low * 16), b = Math.max(0.3, 1 + w2.low * 9); return Math.tanh((g.low * 7 * o + m.band * 1.9 * b + a.band * 0.95 * o) * 0.8); }; };
  return loop(make(sr, 6.4, [ch(0), ch(1)], 0.95, 0.001), Math.floor(0.4 * sr));
}
/** Un chorro que pasa al lado: aire, cortina de agua y goterones. El pico cae en CHORRO segundos. */
export const CHORRO = 0.6;
function chorro(sr: number, k: number): Raw {
  const ch = (c: number) => { const r = rng(1709 + k * 31 + c * 7), a = new Svf(sr), l = new Svf(sr, 150, 0.8), h = new Svf(sr, 4200, 0.7); return (t: number, i: number): number => { const n = r(), b = bell(t, CHORRO, 0.16, 0.3); if ((i & 15) === 0) a.set(420 + (1500 + k * 300) * bell(t, CHORRO, 0.2, 0.34), 0.7); a.run(n); l.run(n); h.run(r() > 0.985 ? r() * 4 : n * 0.12); return (a.band * 0.9 + l.low * 1.6) * b ** 1.3 + h.band * 0.5 * bell(t, CHORRO + 0.12, 0.12, 0.35) ** 1.5; }; };
  return make(sr, 1.9, [ch(0), ch(1)], 0.95, 0.4);
}
/** La losa: se parte el apoyo, baja gimiendo LOSA segundos y pega abajo. */
export const LOSA = 4.5;
function losa(sr: number): Raw {
  const r = rng(3343), p = new Svf(sr, 900, 0.8), q = new Svf(sr), z = new Svf(sr, 85, 1), w = new Svf(sr, 9, 1), F = [73, 109, 164]; const ph = [0, 0, 0], A = [0, 0.07, 0.19, 0.34]; let d = 0;
  return make(sr, 6.3, [(t, i) => {
    const n = r(); let y = 0; p.run(n); for (const a of A) if (t >= a) y += p.band * exp(-(t - a) * 26) * (a ? 1.1 : 2.4); // el apoyo se rompe
    d += (TAU * (38 + 50 * exp(-t * 9))) / sr; y += Math.sin(d) * exp(-t * 5) * 1.3;
    const baja = sube(0.1, 0.7, t) * (1 - sube(LOSA - 0.25, LOSA, t)), v = Math.min(1, t / LOSA); w.run(r()); const trab = Math.max(0, 0.35 + w.low * 14); // roce a tirones
    if ((i & 31) === 0) q.set(330 + 260 * Math.sin(t * 2.1) + 420 * v, 5); q.run(n * trab); z.run(n); y += baja * (q.band * 1.05 + z.low * 2 * (0.6 + trab * 0.5));
    for (let k = 0; k < 3; k++) { ph[k]! += (TAU * F[k]! * (1.12 - 0.3 * v + 0.05 * Math.sin(t * (5 + k * 1.7)))) / sr; const s = ph[k]! % TAU; y += baja * Math.min(1, trab) * (s / Math.PI - 1) * [0.2, 0.15, 0.1][k]!; }
    const u = t - LOSA; if (u > 0) { y += (p.band * 1.8 + z.low * 3) * exp(-u * 9) + 1.9 * Math.sin(TAU * (34 * u + 5 * (1 - exp(-u * 12)))) * exp(-u * 3.6) + q.band * 0.7 * exp(-u * 3); }
    return Math.tanh(y * 0.95);
  }], 0.95, 0.4);
}
/** El muro revienta: tres roturas, un golpe hondo y el agua que sale. */
function rotura(sr: number): Raw {
  const ch = (c: number) => { const r = rng(8111 + c * 17), a = new Svf(sr), m = new Svf(sr, 1300, 0.6), w = new Svf(sr, 8, 0.9), g = new Svf(sr, 70, 0.9); let p = 0; return (t: number, i: number): number => { const n = r(); let e = 0; for (const [d, k] of [[0, 0.7], [0.16, 0.6], [0.36, 1]] as const) if (t >= d) e += exp(-(t - d) * 22) * k; m.run(n); w.run(r()); g.run(n); if ((i & 15) === 0) a.set(160 + 2600 * exp(-Math.max(0, t - 0.36) * 2.2), 0.7); a.run(n); const u = t - 0.36, tur = Math.max(0.3, 1 + w.low * 16); p += (TAU * (31 + 44 * exp(-Math.max(0, u) * 5))) / sr; const cola = u > 0 ? (1 - exp(-u * 30)) * exp(-u * 0.95) : 0; return Math.tanh(m.band * e * 2.6 + (a.low * 1.7 + g.low * 3) * tur * cola + (u > 0 ? Math.sin(p) * exp(-u * 2.3) * 1.2 : 0)); }; };
  return make(sr, 4.6, [ch(0), ch(1)], 0.95, 1);
}

// Avisos. Cada uno, su dibujo: la carraca que acelera (taladro), el claxon a dos toques (camión) y la campana de paso a nivel (barrera).
/** Taladro: dos segundos justos. El primero marca el sitio; el segundo, el motor sube de vueltas. */
function carraca(sr: number): Raw {
  const f = new Svf(sr, 2300, 0.8), r = rng(557); let p = 0, q = 0, u = 0; return make(sr, 2.03, [(t) => { const k = sube(0.9, 1.95, t); p += (11 + 5 * t + 20 * k) / sr; q += (TAU * (620 + 120 * t + 1250 * k * k)) / sr; u = p % 1; const e = exp(-u * (6 - 2.4 * k)) * Math.min(1, u * 40), v = Math.sin(q + 2.6 * Math.sin(q * 1.5) * e) + 0.4 * Math.sign(Math.sin(q * 0.5)); f.run(v + r() * 0.5 * e); return Math.tanh((v * 0.35 + f.band * 1.1) * e * 2.2) * (0.62 + 0.38 * k); }], 0.9, 0.03);
}
/** Embestida: «meec-meec». Bucle de 0,8 s que empieza y acaba en silencio; suena hasta que entra. */
function claxon(sr: number): Raw {
  const f = new Svf(sr, 1250, 1.1), g = new Svf(sr, 2700, 1.4), P = [0, 0, 0], F = [392, 494, 587]; return make(sr, 0.8, [(t) => { let y = 0; for (let k = 0; k < 3; k++) { P[k] = (P[k]! + (F[k]! * (1 - 0.03 * exp(-(t % 0.4) * 40))) / sr) % 1; y += P[k]! < 0.32 ? 0.68 : -0.32; } f.run(y); g.run(y); const e = t < 0.24 ? Math.min(1, t / 0.008, (0.24 - t) / 0.02) : t >= 0.32 && t < 0.66 ? Math.min(1, (t - 0.32) / 0.008, (0.66 - t) / 0.03) : 0; return Math.tanh((y * 0.25 + f.band * 0.9 + g.band * 0.6) * 1.5) * Math.max(0, e); }], 0.9, 0.001);
}
/** Barrera: campana doble, ocho toques en el segundo que tarda en caer. */
function campana(sr: number): Raw {
  const R: [number, number, number][] = [[1, 9, 1], [1.51, 12, 0.7], [2.42, 17, 0.6], [3.3, 26, 0.4]], r = rng(71); return make(sr, 1.45, [(t) => { let y = 0; for (let k = 0; k < 8; k++) { const u = t - k * 0.125; if (u < 0) break; if (u > 0.5) continue; const f = k % 2 ? 1175 : 1568; y += r() * exp(-u * 700) * 0.7; for (const [m, d, a] of R) y += Math.sin(TAU * f * m * u) * exp(-u * d) * a; } return Math.tanh(y * 0.8); }], 0.9, 0.2);
}
/** La franja azul: un arpa eléctrica que chispea. Bucle de un segundo (todo son frecuencias enteras). */
function carga(sr: number): Raw {
  const ch = (c: number) => (t: number): number => { let y = 0; for (let k = 0; k < 5; k++) { const f = [220, 330, 440, 660, 990][k]! + (c ? 1 : 0); y += Math.sin(TAU * f * t + 1.1 * Math.sin(TAU * f * 2 * t)) * (0.55 + 0.45 * Math.cos(TAU * (t * 12 - k / 5 + c * 0.25))) / (1 + k * 0.45); } return y; };
  return make(sr, 1, [ch(0), ch(1)], 0.8, 0);
}
export const recetasM2 = (sr: number): [string, () => Raw][] => [['aviso.0', () => carraca(sr)], ['aviso.1', () => claxon(sr)], ['aviso.2', () => campana(sr)], ['carga.0', () => carga(sr)], ['agua.0', () => agua(sr)], ['chorro.0', () => chorro(sr, 0)], ['chorro.1', () => chorro(sr, 1)], ['losa.0', () => losa(sr)], ['rotura.0', () => rotura(sr)]];
