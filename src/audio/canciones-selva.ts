// Las canciones de los mundos 12 (Selva colosal) y 13 (Superficie lunar), paso a paso como las de canciones.ts.
import type { Music } from './music.ts';
import { TONO } from './bake-selva.ts';
import { mtof, tone } from './util.ts';
const R = (n: number): number => 2 ** (n / 12), vuelve = (bar: number, fin: number, a: number): number => (bar < fin ? bar : a + ((bar - fin) % (fin - a)));
const abre = (m: Music, t: number, sec: number, de: number, a: number): void => { const F = m.sweep.frequency; F.cancelScheduledValues(t); F.setValueAtTime(de, t); if (a !== de) F.exponentialRampToValueAtTime(a, t + sec); };
type Frase = [number, number, number][];

// ---------- 12. Selva colosal: 0-3 entrada, 4-19 groove, 20-25 el claro, 26-41 descarga, 42-45 remate
// La rama devuelve a los 1,2 s de pisarla, caiga donde caiga el pulso: aquí nada marca un salto. Los tambores van en grupos de tres y empujan sin señalar.
/** Troncos afinados, dos compases: paso, semitonos sobre el acorde y fuerza. Todo pentatónico. */
const TRONCOS: Frase = [[0, 0, 1], [3, 0, 0.6], [6, 7, 0.85], [8, 5, 0.55], [9, 0, 0.7], [12, 12, 0.8], [14, 7, 0.6], [16, 0, 1], [18, 0, 0.5], [19, 5, 0.75], [22, 7, 0.85], [24, 12, 0.6], [25, 12, 0.7], [27, 7, 0.75], [28, 5, 0.6], [30, 0, 0.8]];
/** El bajo de barro: paso, semitonos y largo. */
const FANGO: Frase[] = [[[0, 0, 2], [3, 0, 1], [6, 0, 1], [7, 12, 1], [10, 0, 2], [13, 7, 1], [14, 10, 1]], [[0, 0, 2], [3, 0, 1], [6, 12, 1], [7, 10, 1], [10, 7, 2], [13, 5, 1], [14, 3, 1]]];
/** La melodía, cuatro compases: paso, semitonos sobre fa y largo. */
const CANTO: Frase = [[0, 12, 3], [3, 15, 3], [6, 19, 4], [11, 17, 1], [12, 15, 4], [16, 12, 3], [19, 15, 3], [22, 17, 8], [32, 19, 3], [35, 22, 3], [38, 24, 4], [43, 22, 1], [44, 19, 4], [48, 17, 3], [51, 15, 3], [54, 12, 8]];
export function selva(m: Music, step: number, t0: number): void {
  const s = m.song, x = m.intensity, sd = m.stepSeconds, i = step % 16, t = t0 + (i % 2 ? s.swing! * sd : 0), b = vuelve(Math.floor(step / 16), 46, 26), intro = b < 4, brk = b >= 20 && b < 26, coda = b >= 42, lleno = b >= 26, c2 = (b % 2) * 16 + i, c4 = (b % 4) * 16 + i, calla = b === 25 && i >= 12, [root, ch] = s.prog[Math.floor(b / 2) % 4]!, V = m.voice(root, ch), N = [...V, ...V.map((n) => n + 12)], low = 29 + root, r = root > 6 ? root - 12 : root;
  const marimba = (n: number, g: number, pan: number, o: { rev?: number; dly?: number } = {}): void => m.toque('marimba', t, g, { rate: R(n - TONO.marimba), pan, rev: o.rev ?? 0.1, dly: o.dly, to: m.syn });
  if (i === 0) {
    abre(m, t, 16 * sd, brk ? 1100 * 1.55 ** (b - 20) : intro ? 2200 * 1.6 ** b : 17000, brk ? 1100 * 1.55 ** (b - 19) : intro ? 2200 * 1.6 ** (b + 1) : 17000);
    if (b === 4 || b === 26 || b === 34 || b === 42) { m.hit('z', t, 0.32, { rev: 0.3 }); m.toque('tronco', t, 0.6, { rev: 0.35, to: m.drum }); tone(m.ctx, m.low, t, { f: 84, to: 31, glide: 0.7, gain: 0.5, attack: 0.004, decay: 1.3 }); }
    if (b % 2 === 0) m.saws(t, V, { det: [-13, 0, 12], g: brk ? 0.034 : lleno ? 0.027 : 0.022, a: 0.3, dur: 32 * sd - 0.3, rel: 0.35, cut: s.pad * 0.6, peak: s.pad * (brk ? 1.9 : 1) * (0.8 + 0.6 * x), to: s.pad * 0.7, dest: m.padIn, rv: 0.55 });
    if (brk && b % 2 === 0) tone(m.ctx, m.low, t, { f: mtof(low), gain: 0.14, attack: 0.05, decay: 0.5, hold: 26 * sd });
  }
  // el coro: está lejos y es enorme
  if (i === 0 && (intro ? b % 2 === 0 : brk ? true : b % 4 === 0) && b !== 25) { const g = brk ? 0.28 : intro ? 0.34 : lleno ? 0.3 : 0.24; m.toque('voz', t, g, { rate: R(41 + r - TONO.voz), rev: 0.75, to: m.padIn }); if (brk || lleno) m.toque('voz', t, g * 0.5, { rate: R(48 + r - TONO.voz), pan: 0.4, rev: 0.8, to: m.padIn }); }
  if (calla && i === 12) m.toque('voz', t, 0.6, { rate: R(1), rev: 0.6, dur: 3.6 * sd, to: m.drum });
  if (b % 8 === 7 && i === 8 && !brk) m.toque('ave', t, 0.13, { rate: 0.8, pan: -0.8, a: 0.8, rev: 0.6, dly: 0.3, to: m.syn });
  // troncos: entran solos y no paran
  if (!calla) for (const [st, n, g] of TRONCOS) if (st === c2 && (b > 0 || i % 6 === 0)) m.toque('tambor', t, g * (intro ? 0.4 : brk ? 0.2 : lleno ? 0.3 : 0.34), { rate: R(n + r + 53 - TONO.tambor), pan: n > 6 ? 0.45 : n ? -0.45 : -0.1, rev: brk ? 0.4 : 0.14, to: m.drum });
  if (!brk && b % 4 === 3 && i > 7) m.toque('tambor', t, 0.13 + 0.02 * i, { rate: R([12, 12, 10, 7, 7, 5, 3, 0][i - 8]!), pan: (i - 11.5) / 5, rev: 0.2, to: m.drum });
  if (intro ? i === 0 || i === 10 : brk ? i === 0 || (b > 22 && i === 8) : false) m.toque('tronco', t, intro ? 0.62 : 0.5, { rate: i ? 1.19 : 1, rev: 0.3, to: m.drum });
  if (brk && b >= 24 && !calla) { m.toque('tambor', t, 0.1 + (b - 24) * 0.1 + i * 0.008, { rate: R((b - 24) * 5 + (i >> 2)), rev: 0.2, to: m.drum }); if (i % (b === 25 ? 1 : 2) === 0) m.hit('s', t, 0.07 + (b - 24) * 0.08 + i * 0.008, { rate: 0.9 + i * 0.02, rev: 0.15 }); }
  // semillas: todas las semicorcheas, con el acento cada tres
  if (!calla && b > 0) { m.toque('semillas', t, (step % 3 === 0 ? 0.24 : 0.12) * (brk ? 0.7 : 1), { rate: step % 3 === 0 ? 1 : 1.12, pan: 0.35, to: m.drum }); if (lleno) m.toque('semillas', t + sd / 2, 0.08, { rate: 1.25, pan: -0.4, to: m.drum }); }
  // el break va por debajo de la madera
  if (!brk && b > 1) {
    const K = lleno ? s.kickD! : s.kick; if (K[i] === 'x') m.bombo(t, 'x', lleno ? 0.74 : 0.7, 0.42);
    const q = s.snare[i]; if (q === 'x') { m.hit('s', t, 0.44, { rev: 0.16 }); if (lleno) m.toque('hojas', t, 0.16, { rate: 1.6, dur: 0.22, to: m.drum }); } else if (q === 'g' && x > 0.2) m.hit('s', t, 0.14, { rate: 1.14, pan: 0.15 });
    if (s.hat[i] === 'o') m.hit('o', t, lleno ? 0.24 : 0.15, { pan: 0.2 }); if (lleno) m.hit('h', t, i % 4 ? 0.09 : 0.15, { pan: -0.2 }); if (b % 2 && (i === 14 || i === 15)) m.hit('s', t, 0.2, { rate: 1.05 });
  }
  // bajo
  if (!brk && !intro) for (const [st, n, len] of FANGO[b % 4 === 3 ? 1 : 0]!) if (st === i) { const q = low + n; m.toque('barro', t, (lleno ? 0.4 : 0.34) * (n > 9 ? 0.72 : 1), { rate: R(q - TONO.barro), dur: len * sd * 0.9, lp: lleno ? 3600 + 4200 * x : 1300 + 2200 * x, to: m.low }); tone(m.ctx, m.low, t, { f: mtof(n > 7 ? q - 12 : q), gain: 0.27, attack: 0.004, decay: 0.1, hold: len * sd * 0.7 }); }
  // marimbas: una de seis notas sobre cuatro pulsos, así que nunca cae igual; la otra contesta
  if (!calla && b > 1) { const k = s.arp[step % 6]!; if (i % 4 !== 3 || brk) marimba(N[k % N.length]! + (lleno ? 12 : 0), (step % 3 === 0 ? 0.2 : 0.12) * (brk ? 1.25 : 1), -0.4, { dly: brk ? 0.4 : 0.15, rev: brk ? 0.4 : 0.12 }); if ((lleno || b >= 12) && i % 4 === 2) marimba(N[(k + 3) % N.length]! + 12, 0.13, 0.5, { dly: 0.2 }); }
  // acordes picados a lo vaporwave
  if (!intro && !brk && (i === 3 || i === 6 || i === 11) && b >= 8) m.saws(t, N.slice(1, 5), { det: [-10, 10], g: lleno ? 0.027 : 0.02, a: 0.004, dur: sd * 1.1, rel: 0.07, cut: 3300 * (0.6 + 0.7 * x), to: 500, q: 1.8, dest: m.syn, dl: 0.35, rv: 0.25 });
  // canto: marimba doblada con sierras; en el claro, sola y lejos
  if (lleno || (brk && b >= 20 && b < 24)) for (const [st, n, len] of CANTO) if (st === c4) { const q = 53 + n, alto = b >= 34 && n < 17 ? 12 : 0; marimba(q + 12, brk ? 0.3 : 0.26, 0.1, { rev: 0.3, dly: 0.35 }); if (lleno) m.saws(t, [q + alto], { det: [-15, -6, 0, 7, 14], g: coda ? 0.036 : 0.032, a: 0.01, dur: len * sd * 0.88, rel: 0.13, cut: 2300 + 3600 * x, to: 1500, dest: m.padIn, dl: 0.45, rv: 0.4, cae: st % 16 ? undefined : -2 }); }
}

// ---------- 13. Superficie lunar: 0-3 entrada, 4-13 groove, 14-23 se acerca, 24-39 la órbita (se repite)
// Cerrada, solo hay casco, nudillos en la chapa, aliento y radio. Se abre en la órbita y en cada vuelo largo (`m.vuelo`), en la semicorchea en que despega, y se cierra al tocar.
const PASOS: Frase[] = [[[0, 0, 5], [6, 0, 3], [10, 7, 5]], [[0, 0, 5], [6, 0, 3], [11, -1, 1], [12, -5, 4]]];
/** Tres notas de vidrio y mucho hueco: paso en cuatro compases y semitonos sobre sol. */
const VIDRIO: Frase = [[0, 23, 0], [3, 18, 0], [6, 14, 0], [35, 21, 0], [38, 18, 0], [46, 14, 0]];
/** El canto de la órbita: paso en cuatro compases, semitonos sobre sol y largo. */
const ORBITA: Frase = [[0, 14, 6], [6, 18, 6], [12, 19, 4], [16, 21, 10], [26, 18, 6], [32, 23, 6], [38, 21, 6], [44, 18, 4], [48, 14, 14]];
export function luna(m: Music, step: number, t: number): void {
  const s = m.song, x = m.intensity, sd = m.stepSeconds, i = step % 16, bar = Math.floor(step / 16), b = vuelve(bar, 40, 24), orb = b >= 24, alto = b >= 32, open = orb || m.vuelo, c2 = (b % 2) * 16 + i, c4 = (b % 4) * 16 + i, [root, ch] = s.prog[Math.floor(b / 2) % 4]!, V = m.voice(root, ch), N = [...V, ...V.map((n) => n + 12)], pie = b < 14 && !open ? 0 : root > 6 ? root - 12 : root, low = 31 + pie, nuevo = open && !m.abierta, cierra = !open && m.abierta; m.abierta = open;
  // la compuerta: el filtro general salta de golpe
  if (nuevo) { const F = m.sweep.frequency; F.cancelScheduledValues(t); F.setTargetAtTime(17000, t, 0.03); m.hit('z', t, 0.36, { rev: 0.5 }); m.toque('casco', t, 0.6, { rate: 0.75, rev: 0.3, to: m.drum }); tone(m.ctx, m.low, t, { f: 90, to: 32, glide: 0.8, gain: 0.5, attack: 0.004, decay: 1.6 }); }
  else if (cierra) { const F = m.sweep.frequency; F.cancelScheduledValues(t); F.setTargetAtTime(1500, t, 0.05); m.toque('casco', t, 0.6, { rate: 0.84, to: m.drum }); }
  else if (!open && i === 0) { const F = m.sweep.frequency; F.cancelScheduledValues(t); F.setTargetAtTime(b < 14 ? 1500 : 1500 * 1.12 ** (b - 13), t, 0.3); }
  if (b === 23 && !m.vuelo && i === 0) m.saws(t, V, { det: [-10, 10], g: 0.03, a: 14 * sd, dur: 15 * sd, rel: 0.03, cut: 300, peak: 6000, dest: m.pump, rv: 0.4 });
  const calla = b === 23 && i >= 12 && !m.vuelo;
  // bajo de casco
  if (!calla) for (const [st, n, len] of PASOS[b % 2]!) if (st === i) { m.toque('casco', t, open ? 0.38 : b < 14 ? 0.12 : 0.16, { rate: R(low + n - TONO.casco), dur: len * sd * (open ? 0.98 : 1.2), to: m.low }); if (open) m.saws(t, [low + n + 12], { det: [-12, 0, 11], g: 0.062, a: 0.006, dur: len * sd * 0.9, rel: 0.06, cut: 500, peak: 1100 + 900 * x, to: 300, q: 1.6, dest: m.low }); }
  // percusión seca: ni una cola
  if (!calla && b > 1) {
    if (s.snare[i] === 'x') { m.toque('taco', t, open ? 0.3 : 0.26, { to: m.drum }); if (open) { m.hit('s', t, 0.46, { rev: 0.35 }); m.hit('c', t, 0.26, { rev: 0.3 }); } } else if ((c2 === 7 || c2 === 26 || c2 === 31) && b > 3) m.toque('taco', t, 0.11, { rate: 1.4, pan: 0.3, to: m.drum }); else if (b > 7 && c2 === 19) m.toque('taco', t, 0.13, { rate: 0.7, pan: -0.3, to: m.drum });
    if (!open && b > 5 && i % 4 === 2) m.hit('h', t, b < 14 ? 0.07 : 0.11, { pan: 0.25 }); if (!open && b >= 14 && i % 4 === 0) m.hit('r', t, 0.05 + 0.006 * (b - 14), { pan: -0.35 });
    if (!open && b > 5 && s.kick[i] === 'x') m.bombo(t, 'x', 0.17, 0.85);
  }
  if (open && !calla) {
    if (s.kickD![i] === 'x') m.bombo(t, 'x', 0.76, 0.45); m.hit(i % 4 === 2 ? 'o' : 'h', t, i % 4 === 2 ? 0.22 : i % 2 ? 0.09 : 0.14, { pan: 0.22 }); if (alto) m.hit('h', t + sd / 2, 0.07, { pan: -0.3, rate: 1.1 }); if (i === 7 || i === 9) m.hit('s', t, 0.13, { rate: 1.13 });
    if (orb && b % 4 === 3 && i > 11) m.hit('s', t, 0.15 + 0.02 * i, { rate: 0.8 + 0.03 * i, rev: 0.2 }); if (orb && b % 8 === 0 && i === 0 && !nuevo) m.hit('z', t, 0.3, { rev: 0.4 });
    // el cielo: acorde ancho, por medios compases para que se cierre al caer
    if (i % 8 === 0 || nuevo) m.saws(t, [...V, V[0]! + 12], { det: [-14, 0, 13], g: 0.032, a: nuevo ? 0.01 : 0.06, dur: (8 - (i % 8)) * sd - 0.04, rel: 0.12, cut: 2600, peak: 4200 + 2600 * x, to: 2400, dest: m.padIn, rv: 0.6 });
    m.saws(t, [N[s.arp[step % 8]! % N.length]! + 12], { det: [-6, 6], g: 0.024 * [1, 0.5, 0.75, 0.55][i % 4]!, a: 0.003, dur: sd * 0.5, rel: 0.06, cut: 2800 + 2800 * x, to: 600, q: 2.6, dest: m.syn, dl: 0.45, rv: 0.25 });
    if (orb) for (const [st, n, len] of ORBITA) if (st === c4) { const q = 55 + n; m.saws(t, [q + (alto ? 12 : 0)], { det: [-15, -6, 0, 7, 15], g: 0.04, a: 0.014, dur: len * sd * 0.9, rel: 0.18, cut: 2600 + 3400 * x, to: 1700, dest: m.padIn, dl: 0.5, rv: 0.5 }); m.toque('vidrio', t, 0.2, { rate: R(q + 12 - TONO.vidrio), rev: 0.4, dly: 0.3, to: m.syn }); }
  }
  // vidrio
  if (!orb && b > 1) for (const [st, n] of VIDRIO) if (st === c4) m.toque('vidrio', t, 0.23, { rate: R(55 + n - TONO.vidrio), pan: st % 2 ? 0.35 : -0.35, rev: 0.5, dly: 0.45, to: m.syn }); if (!open && b >= 14 && i % 4 === 2) m.toque('vidrio', t, 0.05 + 0.006 * (b - 14), { rate: R(N[(step >> 2) % N.length]! - TONO.vidrio), pan: 0.4, dly: 0.35, to: m.syn });
  // quien va dentro: el aliento cada dos compases y, de vez en cuando, la radio. No pasan por el filtro
  if (!open && c2 === 0 && b !== 22) m.toque('aliento', t, b < 4 ? 0.28 : 0.23, { lp: 2600, to: m.pump }); if (!open && ((b % 8 === 1 && i === 8) || (b % 8 === 5 && i === 4))) m.toque(b % 8 === 1 ? 'radio' : 'radio2', t, b < 4 ? 0.18 : 0.16, { pan: b % 8 === 1 ? -0.45 : 0.45, to: m.pump }); if (b === 23 && i === 12 && !m.vuelo) m.toque('radio', t, 0.2, { dur: 3.5 * sd, to: m.pump });
}
