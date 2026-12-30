// La canción del mundo 14, Bosque blanco: estrofa que corre sobre tambores secos y un estribillo que se puede cantar. Paso a paso, como las de canciones.ts.
import type { Music } from './music.ts';
import { NIEVE } from './bake-nieve.ts';
import { mtof, noise, tone } from './util.ts';
const R = (n: number): number => 2 ** (n / 12), vuelve = (bar: number, fin: number, a: number): number => (bar < fin ? bar : a + ((bar - fin) % (fin - a)));
type Frase = [number, number, number][];
// 0-1 entrada, 2-9 estrofa, 10-17 estribillo, 18-23 estrofa, 24-27 el claro, 28-43 estribillo grande (se repite)
/** Estribillo: un acorde por compás, ocho compases. Semitonos sobre re y tipo. */
const CORO: [number, 'M9' | 'm9' | 's'][] = [[8, 'M9'], [3, 'M9'], [10, 's'], [0, 'm9'], [8, 'M9'], [3, 'M9'], [10, 's'], [5, 'M9']];
/** La melodía, en ocho compases: paso, semitonos sobre re y largo. Todo sale de la misma llamada: tres, tres y cuatro. */
const TEMA: Frase = [[0, 7, 3], [3, 10, 3], [6, 12, 6], [12, 10, 4], [16, 7, 3], [19, 10, 3], [22, 15, 8], [32, 14, 3], [35, 12, 3], [38, 10, 6], [44, 5, 4], [48, 7, 10], [60, 7, 2], [62, 10, 2],
  [64, 7, 3], [67, 10, 3], [70, 12, 6], [76, 10, 4], [80, 7, 3], [83, 10, 3], [86, 15, 6], [92, 17, 4], [96, 17, 3], [99, 15, 3], [102, 14, 6], [108, 12, 4], [112, 14, 6], [118, 12, 4], [122, 9, 6]];
/** El arco de la estrofa: cuatro compases a tirones. */
const TIRON: Frase = [[0, 0, 2], [3, 0, 1], [6, 3, 2], [8, 2, 2], [11, 0, 2], [14, -2, 2], [16, 0, 2], [19, 0, 1], [22, 7, 3], [26, 5, 2], [28, 3, 2], [30, 2, 2]];
export function nevada(m: Music, step: number, t: number): void {
  const s = m.song, x = m.intensity, sd = m.stepSeconds, i = step % 16, b = vuelve(Math.floor(step / 16), 44, 28), intro = b < 2, brk = b >= 24 && b < 28, gran = b >= 28, coro = gran || (b >= 10 && b < 18), sube = b === 9 || b === 27, calla = sube && i >= 14, u = (b - (gran ? 28 : 10)) % 8, [root, ch] = coro ? CORO[u]! : s.prog[Math.floor(b / 2) % 4]!, V = m.voice(root, ch), N = [...V, ...V.map((n) => n + 12)], r = root > 6 ? root - 12 : root, low = 38 + r, c2 = (b % 2) * 16 + i;
  const voz = (k: keyof typeof NIEVE, n: number, g: number, o: { dur?: number; pan?: number; rev?: number; dly?: number; to?: AudioNode; lp?: number } = {}): void => m.toque(k, t, g, { to: m.syn, ...o, rate: R(n - NIEVE[k]) });
  if (i === 0) {
    const F = m.sweep.frequency, a = brk ? 1500 * 1.6 ** (b - 24) : coro ? 17000 : intro ? 4000 : 9000, z = brk ? a * 1.6 : a; F.cancelScheduledValues(t); F.setValueAtTime(a, t); if (z !== a) F.exponentialRampToValueAtTime(z, t + 16 * sd);
    if (b === 10 || b === 28 || b === 36) { m.hit('z', t, 0.34, { rev: 0.3 }); tone(m.ctx, m.low, t, { f: 86, to: 32, glide: 0.7, gain: 0.5, attack: 0.004, decay: 1.3 }); }
    // el hielo canta: abre la canción, anuncia cada estribillo y firma sus finales
    if (b === 0 || b === 18 || b === 24) m.toque('grieta', t, 0.34, { rev: 0.3, to: m.pump });
    // coro a boca cerrada: la fundamental y la quinta, por debajo de todo
    if (coro || brk || b % 2 === 0) { const g = brk ? 0.1 : coro ? 0.13 : 0.12; voz('tarareo', (coro ? 38 : 50) + r, g, { rev: 0.3, to: m.padIn, dur: coro ? 15 * sd : undefined }); voz('tarareo', 45 + r, g * 0.8, { rev: 0.35, pan: 0.3, to: m.padIn, dur: coro ? 15 * sd : undefined }); }
    if (coro) m.saws(t, V, { det: [-13, 0, 12], g: 0.03, a: 0.05, dur: 16 * sd - 0.12, rel: 0.12, cut: 1700, peak: s.pad * (0.9 + 0.7 * x), to: 1500, dest: m.padIn, rv: 0.4 }); else if (b % 2 === 0) { voz('copa', N[2]!, 0.13, { pan: -0.35, rev: 0.5 }); voz('copa', N[4]!, 0.11, { pan: 0.35, rev: 0.5 }); }
  }
  if (sube && i === 14) m.toque('grieta', t, 0.42, { rate: 1.12, to: m.pump }); if (coro && u % 4 === 3 && i === 8) m.toque('grieta', t, 0.15, { rate: 0.84, pan: u > 4 ? 0.5 : -0.5, to: m.syn });
  if (b === 27 && i === 0) noise(m.ctx, m.pump, t, { type: 'bandpass', f: 500, to: 6800, q: 1.6, gain: 0.13, attack: 13 * sd, decay: 0.1 });
  // tambores graves, secos: galope de dos compases
  const G = 'X..x..X.x.x.X..xX..x..X.x..xx.xx'[c2]!; if (!calla && G !== '.' && !(brk && b < 26)) m.toque('parche', t, (G === 'X' ? 0.5 : 0.3) * (coro ? 0.74 : brk ? 0.7 : 0.84), { rate: G === 'X' ? 1 : i % 3 ? 1.33 : 1.19, pan: G === 'X' ? 0 : i % 3 ? 0.35 : -0.35, to: m.drum });
  if ((sube || (coro && u === 7)) && !calla && i > 5) m.toque('parche', t, 0.2 + i * 0.018, { rate: 0.95 + i * 0.05, pan: (i - 10) / 8, to: m.drum });
  if (!brk && b > 0 && !calla) {
    const K = coro ? s.kickD! : s.kick; if (K[i] === 'x') m.bombo(t, 'x', coro ? 0.72 : 0.56, coro ? 0.42 : 0.6);
    const q = s.snare[i]; if (q === 'x' && !intro) { m.hit('s', t, coro ? 0.46 : 0.3, { rev: coro ? 0.14 : 0.03 }); if (coro) m.hit('c', t, 0.28, { rev: 0.16 }); } else if (q === 'g' && !intro && x > 0.2) m.hit('s', t, 0.12, { rate: 1.15, pan: 0.15 });
    if (!intro) m.hit(i % 4 === 2 && coro ? 'o' : 'h', t, i % 4 === 2 ? (coro ? 0.24 : 0.15) : i % 2 ? 0.06 : 0.1, { pan: 0.22 }); if (gran && b >= 36) m.hit('h', t + sd / 2, 0.06, { pan: -0.3, rate: 1.1 });
  }
  // bajo: en la estrofa lo lleva el arco; en el estribillo, corcheas que empujan
  if (!brk && !intro && !calla) { if (coro ? i % 2 === 0 : 'x..x..x...x.x...'[i] === 'x') { const o = coro && i % 4 === 2 ? 12 : 0, l = low >= 38 ? low - 12 : low; m.saws(t, [l + 12 + o], { det: [-8, 7], g: 0.085, a: 0.004, dur: sd * (coro ? 1.4 : 1.1), rel: 0.04, cut: (coro ? 1500 : 700) * (0.7 + 0.6 * x), to: 220, q: 2.4, dest: m.low }); tone(m.ctx, m.low, t, { f: mtof(l), gain: 0.27, attack: 0.004, decay: 0.09, hold: sd * 0.9 }); } }
  if (!coro && !brk && b > 0 && !calla) for (const [st, n, len] of TIRON) if (st === c2) voz('arco', 50 + n + (r && Math.floor(b / 2) % 4 > 1 ? r : 0), 0.24, { dur: len * sd * 0.86, pan: -0.2, rev: 0.08 });
  // celesta: gotea en la estrofa y corre en el estribillo. Séptimas y novenas, nunca el acorde pelado
  if (!calla && b > 0) { const k = s.arp[(coro ? step : step * 3) % 8]! % N.length, pega = coro ? i % 4 !== 1 : [0, 3, 6, 10, 13].includes(i); if (pega) voz('celesta', N[k]! + 12, (coro ? 0.11 : 0.2) * (i % 4 ? 0.8 : 1) * (brk ? 1.2 : 1), { pan: step % 2 ? 0.4 : -0.4, dly: coro ? 0.15 : 0.35, rev: brk ? 0.4 : 0.12 }); }
  // la melodía: cristal, arco y sierras a la vez; en el claro la tararean, sin nadie más
  if (coro) for (const [st, n, len] of TEMA) if (st === u * 16 + i) { const q = 62 + n, d = len * sd * 0.9; voz('celesta', q + 12, 0.3, { rev: 0.25, dly: 0.25 }); voz('arco', q, gran ? 0.21 : 0.17, { dur: d, pan: 0.15, rev: 0.2 }); m.saws(t, [q], { det: [-14, -5, 0, 6, 14], g: gran ? 0.042 : 0.036, a: 0.012, dur: d, rel: 0.12, cut: 2600 + 3400 * x, to: 1700, dest: m.padIn, dl: 0.4, rv: 0.35, cae: st % 64 ? undefined : -2 }); if (gran && b >= 36) m.saws(t, [q + 12], { det: [-7, 7], wave: 'square', g: 0.016, a: 0.012, dur: d, rel: 0.1, cut: 3600, to: 1800, dest: m.syn, dl: 0.3, rv: 0.3 }); }
  if (brk) for (const [st, n, len] of TEMA) if (st < 64 && st === (b - 24) * 16 + i) { voz('tarareo', 50 + n, 0.16, { dur: len * sd * 0.95, rev: 0.5, to: m.padIn }); voz('celesta', 74 + n, 0.17, { rev: 0.4, dly: 0.4 }); }
}
