// Las canciones de los mundos 9 a 14 (las tres últimas, en canciones-selva.ts y cancion-nieve.ts). Van paso a paso, cada una con su forma (unos 90 s, lo que dura un mapa), en vez de salir de la tabla como las otras ocho.
import type { Music, Song } from './music.ts';
import { RESACA } from './bake-banda.ts';
import { nevada } from './cancion-nieve.ts';
import { selva, luna } from './canciones-selva.ts';
import { clamp, mtof, noise, tone } from './util.ts';

const DORIAN = [0, 2, 3, 5, 7, 9, 10], BLUES = [0, 3, 5, 6, 7, 9, 10], LOCRIAN = [0, 1, 3, 5, 6, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], TAU = Math.PI * 2, R = (n: number): number => 2 ** (n / 12);
/** Compás dentro de la forma: al acabar vuelve a la descarga, para que un mapa largo no termine flojo. */
const vuelve = (bar: number, fin: number, a: number): number => (bar < fin ? bar : a + ((bar - fin) % (fin - a)));
const abre = (m: Music, t: number, sec: number, de: number, a: number): void => { const F = m.sweep.frequency; F.cancelScheduledValues(t); F.setValueAtTime(de, t); if (a !== de) F.exponentialRampToValueAtTime(a, t + sec); };

// ---------- 9. Marejada: 0-3 entrada, 4-19 groove, 20-27 ruptura, 28-43 descarga, 44-47 remate
// La pista sube con más fuerza en el 1 de cada compás (sim/ola.ts): ahí se salta, y ahí cae todo. Bajo, arpegio y filtro bajan hasta la mitad del compás y vuelven a crecer.
const ONDA = Float32Array.from({ length: 65 }, (_, i) => { const u = i / 64, c = (1 + Math.cos(TAU * u)) / 2; return u < 0.012 ? 0 : u > 0.965 ? Math.max(0, (1 - u) / 0.035) * 0.9 : 0.1 + 0.9 * c ** 1.6; });
/** El bajo de mar: una nota por compás que respira con la ola y se corta justo antes del golpe. */
function mar(m: Music, t: number, sec: number, n: number, g: number, luz: number): void {
  const { ctx } = m, f = ctx.createBiquadFilter(), v = ctx.createGain(), c = new Float32Array(65), k = new Float32Array(65); f.type = 'lowpass'; f.Q.value = 2.6; for (let i = 0; i < 65; i++) { c[i] = 130 + luz * ONDA[i]! ** 2.4; k[i] = g * ONDA[i]!; }
  f.frequency.setValueCurveAtTime(c, t, sec - 0.002); v.gain.value = 0; v.gain.setValueCurveAtTime(k, t, sec - 0.002); f.connect(v).connect(m.low); let u: OscillatorNode | undefined;
  for (const [w, a, d] of [['sawtooth', 0, -15], ['sawtooth', 0, 14], ['sawtooth', 12, 4], ['sine', 0, 0]] as const) { const o = ctx.createOscillator(); o.type = w; o.frequency.value = mtof(n + a); o.detune.value = d; if (w === 'sine') { const s = ctx.createGain(); s.gain.value = 2.2; o.connect(s).connect(v); o.onended = () => s.disconnect(); } else o.connect(f); o.start(t); o.stop(t + sec); if (w !== 'sine') u = o; } u!.onended = () => { f.disconnect(); v.disconnect(); };
}
const COPLA: [number, number, number][] = [[0, 5, 7], [8, 4, 3], [12, 6, 4], [16, 7, 8], [24, 5, 4], [28, 4, 4], [32, 6, 7], [40, 5, 3], [44, 7, 4], [48, 4, 12]];
function marejada(m: Music, step: number, t: number): void {
  const s = m.song, x = m.intensity, sd = m.stepSeconds, bar = Math.floor(step / 16), i = step % 16, b = vuelve(bar, 48, 28), intro = b < 4, brk = b >= 20 && b < 28, drop = b >= 28 && b < 44, coda = b >= 44, lleno = drop || coda, [root, ch] = s.prog[Math.floor(b / 2) % 4]!, V = m.voice(root, ch), N = [...V, ...V.map((n) => n + 12)], low = 32 + (root > 7 ? root - 12 : root), o = (1 + Math.cos((TAU * i) / 16)) / 2;
  // con el motor a fondo la música queda debajo: el golpe y la cuenta van también por la vía de los golpes, y el motor se aparta. Es una señal de juego, así que se oye aunque la música esté apagada
  if (m.heart) { if (i === 0) { m.fuerza = m.cede?.(t) ?? 1; m.toque('ola', t, 0.64 * m.fuerza, { to: m.heart }); m.hit('c', t, 0.24 * m.fuerza, { to: m.heart }); } if (i === 8) m.toque('resaca', t, 0.2 * m.fuerza, { rate: RESACA / (8 * sd), to: m.heart }); if (i === 12 || i === 14 || i === 15) m.toque('boya', t, [0.1, 0, 0.13, 0.17][i - 12]! * m.fuerza, { rate: R(N[i - (i > 12 ? 11 : 10)]! + 12 - 68), dur: 0.22, to: m.heart }); }
  if (i === 0) {
    // el 1: rompe la ola
    m.toque('ola', t, brk ? 0.62 : lleno ? 0.86 : 0.78, { rev: 0.14, to: m.drum }); m.bombo(t, lleno ? 'X' : 'x', brk ? 0.5 : 0.8, brk ? 0.7 : 0.3); m.hit('c', t, brk ? 0.14 : 0.34, { rev: 0.3 }); mar(m, t, 16 * sd, low, brk ? 0.13 : lleno ? 0.2 : 0.18, (brk ? 700 + (b - 20) * 170 : lleno ? 1900 : 1100) * (0.75 + 0.5 * x));
    m.saws(t, N.slice(1, 6), { det: [-9, 9], g: lleno ? 0.034 : 0.022, a: 0.004, dur: sd * 2.4, rel: 0.12, cut: 4600, to: 520, q: 1.4, dest: m.syn, dl: 0.35, rv: 0.4 }); m.toque('boya', t, intro ? 0.2 : 0.12, { rate: 2 ** ((N[4]! - 68) / 12), pan: -0.3, rev: 0.5, to: m.syn });
    abre(m, t, 16 * sd, brk ? 1500 * 1.32 ** (b - 20) : 15000, brk ? 1500 * 1.32 ** (b - 19) : 15000);
    if (b === 4 || b === 28 || b === 44) { m.hit('z', t, 0.34, { rev: 0.3 }); tone(m.ctx, m.low, t, { f: 82, to: 30, glide: 0.8, gain: 0.5, attack: 0.004, decay: 1.5 }); }
    if (intro || b % 8 === 7 || (brk && b % 2 === 0)) noise(m.ctx, m.pump, t + sd * 3, { type: 'lowpass', f: 420, to: 70, q: 0.8, gain: 0.3, attack: 0.12, decay: 2.6, pan: b % 4 ? 0.5 : -0.5 }); // trueno lejos
    if (b % 2 === 0) m.saws(t, V, { det: [-11, 0, 10], g: brk ? 0.038 : 0.022, a: 0.4, dur: 32 * sd - 0.3, rel: 0.4, cut: 900, peak: s.pad * (brk ? 1.7 : 1.1), to: 1100, dest: m.padIn, rv: 0.6 });
  }
  if (i === 8) m.toque('resaca', t, (brk ? 0.3 : lleno ? 0.26 : 0.22) * (b % 4 === 3 ? 1.25 : 1), { rate: RESACA / (8 * sd), to: m.pump });
  // tres campanas que suben hacia el salto
  if (i === 12 || i === 14 || i === 15) m.toque('boya', t, [0.13, 0, 0.16, 0.2][i - 12]! * (lleno ? 1.15 : 1), { rate: 2 ** ((N[i === 12 ? 2 : i === 14 ? 3 : 4]! + 12 - 68) / 12), pan: 0.35, rev: 0.25, dur: 0.3, to: m.syn });
  // batería: los otros tres pulsos, siempre por debajo del 1
  if (!brk && !(intro && b < 1)) {
    const K = lleno ? s.kickD! : s.kick; if (i && K[i] === 'x') m.bombo(t, 'x', lleno ? 0.44 : 0.4, 0.8);
    const q = s.snare[i]; if (q === 'x' && b > 1) { m.hit('s', t, lleno ? 0.27 : 0.23, { rev: 0.25 }); } else if (q === 'g' && b > 3 && x > 0.2) m.hit('s', t, 0.1, { rate: 1.14, pan: 0.2 });
    const h = s.hat[i]!; if (h !== '.' && b > 0) m.hit(h, t, (h === 'o' ? 0.2 : 0.14) * (0.55 + 0.6 * o), { pan: 0.25, rate: 0.98 + 0.05 * (i % 3) }); if (lleno && i % 2) m.hit('h', t, 0.1, { pan: -0.35, rate: 1.12 });
    if (s.perc![i] === 't' && b > 7) m.hit('t', t, 0.18, { rate: [1, 1.26, 0.84][i % 3]!, pan: i < 8 ? -0.4 : 0.4, rev: 0.2 }); if (b % 8 === 7 && i > 8 && i % 2) m.hit('t', t, 0.26, { rate: 1.5 - i * 0.05, pan: (i - 12) / 5, rev: 0.2 });
  } else if (b >= 26 && b < 28 && i < 14 && (b === 27 || i % 2 === 0)) m.hit('s', t, 0.07 + (b - 26) * 0.07 + i * 0.007, { rate: 0.88 + i * 0.016 + (b - 26) * 0.1, rev: 0.2 });
  // arpegio con la forma de la ola: arriba en el 1, abajo a mitad de compás
  if (!(intro && b < 2)) { const n = N[Math.round(o * 7)]! + 12; m.saws(t, [n], { det: [-6, 6], g: 0.019 * (0.35 + 0.75 * o) * (brk ? 1.4 : 1), a: 0.003, dur: sd * 0.55, rel: 0.07, cut: 700 + (1800 + 3200 * x) * o, to: 480, q: 3, dest: m.syn, dl: 0.4, rv: 0.25 }); }
  // copla: cuatro compases que se responden
  if (lleno || (brk && b >= 24)) for (const [st, k, len] of COPLA) if ((b % 4) * 16 + i === st) m.saws(t, [N[k]! + (b % 8 > 3 && k < 5 ? 12 : 0)], { det: brk ? [-6, 6] : [-15, -6, 0, 7, 15], g: brk ? 0.034 : 0.029, a: 0.014, dur: len * sd * 0.88, rel: 0.16, cut: 2300 + 3400 * x, to: 1500, dest: m.padIn, dl: 0.5, rv: 0.45 });
}

// ---------- 10. El Convoy: 0-3 entrada, 4-19 groove, 20-27 el túnel, 28-47 descarga, 48-55 remate
/** Riff de bajo: paso, semitonos y largo. El segundo responde cada cuatro compases. */
const RIFF: [number, number, number][][] = [[[0, 0, 2], [3, 0, 1], [4, 12, 1], [6, 0, 2], [8, 3, 2], [10, 5, 1], [11, 6, 1], [12, 5, 1], [14, 3, 2]], [[0, 0, 2], [3, 0, 1], [4, 12, 1], [6, 10, 2], [8, 7, 1], [9, 6, 1], [10, 5, 2], [12, 3, 2], [14, -2, 2]]];
/** Bocinazos de la descarga: paso en cuatro compases, semitonos, largo. */
const METAL: [number, number, number][] = [[0, 0, 2], [3, 0, 2], [6, 3, 5], [16, 0, 2], [19, 0, 2], [22, -2, 6], [32, 0, 2], [35, 0, 2], [38, 5, 3], [42, 3, 5], [54, 3, 2], [57, 5, 2], [60, 7, 4]], SOLO: [number, number, number][] = [[0, 12, 3], [3, 15, 3], [6, 17, 2], [8, 18, 1], [9, 17, 1], [10, 15, 4], [16, 12, 2], [19, 10, 2], [22, 12, 8], [32, 12, 3], [35, 15, 3], [38, 17, 2], [40, 19, 4], [44, 22, 4], [48, 19, 2], [50, 18, 1], [51, 17, 3], [54, 15, 2], [56, 12, 8]];
function convoy(m: Music, step: number, t0: number): void {
  const s = m.song, x = m.intensity, sd = m.stepSeconds, t = t0 + (step % 2 ? s.swing! * sd : 0), bar = Math.floor(step / 16), i = step % 16, b = vuelve(bar, 56, 28), intro = b < 4, brk = b >= 20 && b < 28, drop = b >= 28 && b < 48, coda = b >= 48, lleno = drop || coda, r8 = s.prog[Math.floor(b / 2) % 8]![0], root = r8 > 5 ? r8 - 12 : r8, c4 = (b % 4) * 16 + i, calla = b === 27 && i >= 12; m.raiz = root;
  if (i === 0) {
    abre(m, t, 16 * sd, brk ? 700 * 1.42 ** (b - 20) : 16000, brk ? 700 * 1.42 ** (b - 19) : 16000); if (b === 4 || b === 28 || b === 48) { m.hit('z', t, 0.32, { rev: 0.25 }); tone(m.ctx, m.low, t, { f: 90, to: 30, glide: 0.6, gain: 0.55, attack: 0.004, decay: 1.2 }); }
    if (brk && b % 2 === 0) { m.saws(t, [51, 58, 61, 65, 70].map((n) => n + (b % 4 ? -2 : 0)), { det: [-10, 0, 9], g: 0.032, a: 0.3, dur: 32 * sd - 0.3, rel: 0.3, cut: 700, peak: 2600, to: 1500, dest: m.padIn, rv: 0.6 }); tone(m.ctx, m.low, t, { f: mtof(27), gain: 0.34, attack: 0.05, decay: 0.6, hold: 27 * sd }); }
  }
  // el tren: dos ejes, hueco, dos ejes. Entra solo, así que se le reconoce antes que a la batería
  const w = s.perc![i]!; if (w !== '.' && !calla) m.toque(w === 'X' || w === 'x' ? 'via' : 'via2', t, (w === 'X' ? 0.34 : w === 'x' ? 0.27 : 0.18) * (intro || brk ? 1.25 : 0.85), { pan: (Math.floor(step / 4) % 4) * 0.3 - 0.45, rate: 0.97 + 0.03 * (bar % 3), rev: brk ? 0.35 : 0.06, to: m.drum });
  if (!brk && s.hat[i] !== '.') m.hit(s.hat[i]!, t, s.hat[i] === 'o' ? 0.26 : 0.12, { pan: 0.2 });
  // frenos de aire: en la caja de cada dos compases y a la entrada de cada parte
  if (b % 2 === 1 && i === 12 && !calla) m.toque('freno', t, 0.24, { pan: b % 4 === 1 ? 0.6 : -0.6, rate: 1.1, rev: 0.15, to: m.syn }); if (lleno && i === 4 && b % 2 === 0) m.toque('freno', t, 0.17, { pan: -0.3, rate: 1.5, dur: 0.12, to: m.syn }); if ((b === 3 || b === 19) && i === 0) m.toque('chirrido', t, 0.15, { pan: -0.8, a: 0.8, rate: 1, rev: 0.4, to: m.syn });
  if (b === 27 && i === 4) m.toque('chirrido', t, 0.22, { rate: 0.95, dur: 8 * sd, rev: 0.4, to: m.pump }); if (calla && i === 12) m.toque('freno', t, 0.42, { rate: 0.9, rev: 0.3, to: m.pump });
  // batería
  if (!brk && b > 0) {
    const K = lleno ? s.kickD! : s.kick; if (K[i] === 'x') m.bombo(t, lleno ? 'X' : 'x', lleno ? 0.62 : 0.76, 0.42);
    const q = s.snare[i]; if (q === 'x' && b > 1) { m.hit('s', t, 0.5, { rev: 0.12 }); if (lleno) m.hit('c', t, 0.26, { rev: 0.15 }); } else if (q === 'g' && b > 3) m.hit('s', t, 0.13, { rate: 1.15, pan: 0.15 }); if (b % 4 === 3 && i > 11) m.hit(i % 2 ? 's' : 't', t, 0.2 + i * 0.01, { rate: 1.1 });
  } else if (brk && b >= 24 && !calla && (b === 27 || i % (b > 25 ? 2 : 4) === 0)) m.hit('s', t, 0.08 + (b - 24) * 0.05 + i * 0.006, { rate: 0.85 + (b - 24) * 0.1 + i * 0.01, rev: 0.15 });
  // bajo sucio
  if (!brk && !(intro && b < 2)) for (const [st, n, len] of RIFF[b % 4 === 3 ? 1 : 0]!) if (st === i) { const nn = n + root; m.toque('sucio', t, lleno ? 0.38 : 0.33, { rate: R(nn), dur: len * sd * 0.86, lp: lleno ? 5200 + 5000 * x : 1500 + 2600 * x, to: m.low }); tone(m.ctx, m.low, t, { f: mtof(27 + (nn > 7 ? nn - 12 : nn < 0 ? nn + 12 : nn)), gain: 0.27, attack: 0.004, decay: 0.1, hold: len * sd * 0.7 }); }
  // bocinas: dos toques al arrancar, de vez en cuando una que se cruza, y en la descarga hacen de metales
  const pita = (n: number, len: number, g: number, pan = 0): void => m.toque('bocina', t, g, { rate: R(n), dur: len * sd * 0.9, pan, rev: 0.22, dly: 0.12, to: m.syn });
  if (b < 1 && (i === 0 || i === 3)) pita(0, i ? 10 : 2, 0.4); if (b % 8 === 7 && !brk && i === 4) m.toque('bocina', t, 0.2, { rate: R(3), rate2: R(-1), glide: 7 * sd, pan: b % 16 === 7 ? -0.9 : 0.9, a: b % 16 === 7 ? 0.9 : -0.9, dur: 8 * sd, rev: 0.3, to: m.syn });
  if (brk && c4 === 0) pita(b < 24 ? -12 : 0, 14, 0.2); if (lleno) for (const [st, n, len] of METAL) if (st === c4) pita(n + root, len, 0.2, st % 2 ? 0.25 : -0.25);
  // acorde de séptima con novena aumentada, a contratiempo: la chulería
  if (s.stab![i] === 'x' && !intro && !brk) m.saws(t, [55, 61, 66, 70].map((n) => n + root), { det: [-8, 8], g: 0.027, a: 0.003, dur: sd * 0.7, rel: 0.04, cut: 4200, to: 700, q: 2.4, dest: m.syn, dl: 0.25, rv: 0.15 });
  if (lleno && (b % 8 > 3 || coda)) for (const [st, n, len] of SOLO) if (st === c4) m.saws(t, [51 + n], { det: [-8, 0, 8], wave: 'square', g: 0.02, a: 0.006, dur: len * sd * 0.86, rel: 0.06, cut: 2400 + 3600 * x, to: 1400, q: 2, dest: m.syn, dl: 0.4, rv: 0.25, cae: st % 16 ? undefined : -2 });
}

// ---------- 11. La Garganta: 0-3 entrada, 4-11 groove, 12-19 los martillos, 20-23 sin aire, 24-39 la salida
/** El final está en fa: el si bemol que ha sonado diez compases como tónica sin salida pasa a ser el primer acorde de «Arrecife de nubes». */
const FA = 53, GRIETA = [0, 0, 1, 6], MARTILLO = 'x.....x...x.....', DIENTES: [number, number][][] = [[[0, 0], [2, 0], [3, 0], [6, 6], [8, 0], [10, 0], [11, 1], [14, 3]], [[0, 0], [2, 0], [3, 0], [6, 6], [8, 8], [10, 6], [12, 3], [14, 1]]];
let final: Song | null = null;
function garganta(m: Music, step: number, t: number): void {
  const x = m.intensity, sd = m.stepSeconds, bar = Math.floor(step / 16), i = step % 16, b = vuelve(bar, 40, 24); if (b >= 24) { salida(m, step, t, b, i); return; } m.clave = m.song;
  const intro = b < 4, pega = b >= 12 && b < 20, ahogo = b >= 20, g = GRIETA[Math.floor(b / 2) % 4]!, calla = b === 23 && i >= 12; m.raiz = g;
  if (i === 0) { abre(m, t, 16 * sd, ahogo ? 1400 * 0.72 ** (b - 20) : pega ? 9000 : 2600, ahogo ? 1400 * 0.72 ** (b - 19) : pega ? 9000 : 2600); if (b === 12) { m.hit('z', t, 0.3, { rev: 0.4 }); tone(m.ctx, m.low, t, { f: 80, to: 29, glide: 0.8, gain: 0.55, attack: 0.004, decay: 1.6 }); } }
  // el corazón: dos golpes cada dos pulsos; cuando falta el aire se acelera
  const cada = ahogo ? [8, 8, 4, 2][b - 20]! : 8, L = ahogo ? 0.8 : pega ? 0.5 : 0.72; if (!calla && i % cada === 0) { m.toque('latido', t, L, { to: m.drum }); if (cada > 2) m.toque('latido', t + sd * (cada === 8 ? 2.4 : 1.6), L * 0.62, { rate: 1.18, to: m.drum }); const P = m.pump.gain; P.cancelScheduledValues(t); P.setValueAtTime(P.value, t); P.linearRampToValueAtTime(0.5, t + 0.012); P.setTargetAtTime(1, t + 0.08, 0.14); }
  // la chapa que se queja y el roce de dos notas a medio tono
  if (i === 0 && (b === 0 || b % 4 === 2 || (ahogo && b % 2 === 0))) m.toque('gemido', t, intro ? 0.46 : 0.3, { rate: R([0, 1, -2, 0][Math.floor(b / 4) % 4]!), pan: -0.6, a: 0.6, rev: 0.4, to: m.pump });
  if (i === 0 && b % 2 === 0) m.saws(t, [58, 59 + (b % 4 ? 0 : 5)], { det: [-9, 0, 8], g: ahogo ? 0.03 : 0.02, a: 1, dur: 32 * sd - 0.4, rel: 0.3, cut: 380, peak: ahogo ? 2400 : 1300, to: 420, q: 2, dest: m.padIn, rv: 0.5 });
  // prensa
  if (!ahogo && b > 1 && (pega ? MARTILLO[i] === 'x' : i === 8 || (b % 4 === 3 && i === 14))) m.toque('martillo', t, pega ? (i ? 0.27 : 0.36) : 0.42, { rate: pega && i === 6 ? 1.19 : 1, pan: pega ? [0, 0, 0, 0, 0, 0, -0.5, 0, 0, 0, 0.5][i] ?? 0 : 0, rev: pega ? 0.16 : 0.32, to: m.drum });
  if (!calla && i % 2 === 1 && b > 0) m.toque('cadena', t, (pega ? 0.17 : 0.13) * (i % 4 === 3 ? 1.3 : 1), { rate: 0.9 + 0.12 * (step % 3), pan: Math.sin(step * 0.7) * 0.7, to: m.syn });
  if (b % 4 === 1 && i === 12) m.toque('freno', t, 0.2, { rate: 0.7, pan: 0.7, rev: 0.4, to: m.pump });
  // bajo de hierro: pedal y tritono
  if (!ahogo && b > 1) { const D = DIENTES[b % 4 === 3 ? 1 : 0]!; for (let k = 0; k < D.length; k++) { const [st, n] = D[k]!; if (st !== i || (!pega && (i === 2 || i === 10))) continue; const nn = n + g; m.toque('maquina', t, 0.36, { rate: R(nn > 9 ? nn - 12 : nn), dur: sd * (pega ? 1.5 : 1.1), lp: pega ? 6500 : 650 + 900 * x, to: m.low }); tone(m.ctx, m.low, t, { f: mtof(34 + (nn > 5 ? nn - 12 : nn)), gain: 0.24, attack: 0.004, decay: 0.12, hold: sd * 0.7 }); } }
  // batería rota al doble cuando pegan los martillos
  if (pega) { if ('x..x..x...x..x..'[i] === 'x') m.bombo(t, 'X', 0.4, 0.45); if (i % 8 === 4) m.hit('s', t, 0.4, { rev: 0.2 }); else if ('..g....g.g....g.'[i] === 'g') m.hit('s', t, 0.17, { rate: 1.2 }); for (const h of [0, 0.5]) m.hit('h', t + h * sd, h ? 0.08 : 0.16, { pan: 0.25 }); if (i === 6 || i === 14) m.hit('o', t, 0.2, { pan: 0.25 }); if (b % 4 === 3 && i > 7) m.hit('s', t, 0.12 + i * 0.012, { rate: 0.8 + i * 0.03 }); if (b >= 16 && (i === 0 || i === 6)) m.saws(t, [70, 71, 76], { det: [-12, 12], g: 0.024, a: 0.004, dur: sd * 2.5, rel: 0.1, cut: 4200, to: 700, q: 3, dest: m.syn, dl: 0.4, rv: 0.4, cae: 3 }); }
  if (b === 22 && i === 0) noise(m.ctx, m.pump, t, { type: 'bandpass', f: 240, to: 6200, q: 1.8, gain: 0.2, attack: sd * 27, decay: 0.12 }); if (ahogo && b > 21 && !calla) m.hit('s', t, 0.05 + (b - 22) * 0.09 + i * 0.006, { rate: 0.75 + (b - 22) * 0.2 + i * 0.02, rev: 0.25 });
}
/** La salida: el gancho, el arpegio y la línea de bajo del mundo 1, tal cual, una tercera menor más arriba y con todo encima. */
function salida(m: Music, step: number, t: number, b: number, i: number): void {
  const A = TEMA.a!, x = m.intensity, sd = m.stepSeconds, u = b - 24, alto = u >= 8, [root, ch] = A.prog[Math.floor(u / 2) % 4]!, V = m.voice(root, ch, FA), N = [...V, ...V.map((n) => n + 12)], low = FA + root - (FA + root > 59 ? 36 : 24), ci = (u % 2) * 16 + i; m.clave = final ??= { ...m.song, tonic: FA, scale: MAJOR };
  if (i === 0) { abre(m, t, sd, 18000, 18000); if (u % 8 === 0 || u === 12) { m.hit('z', t, 0.36, { rev: 0.35 }); tone(m.ctx, m.low, t, { f: 84, to: 31, glide: 0.8, gain: 0.5, attack: 0.004, decay: 1.4 }); } if (u % 4 === 0) m.toque('martillo', t, 0.34, { rev: 0.3, to: m.drum }); }
  if (ci === 0) m.saws(t, V, { det: [-11, 0, 10], g: 0.034, a: 0.12, dur: 32 * sd - 0.2, rel: 0.35, cut: 1800, peak: 3600, to: 2200, dest: m.padIn, rv: 0.6 });
  if (i % 4 === 0) m.bombo(t, 'x', 0.78, 0.6); if (i % 8 === 4) { m.hit('s', t, 0.46, { rev: 0.2 }); m.hit('c', t, 0.3, { rev: 0.25 }); } else if ('.......g.g.....g'[i] === 'g') m.hit('s', t, 0.14, { rate: 1.12 });
  m.hit(i % 4 === 2 ? 'o' : 'h', t, i % 4 === 2 ? 0.28 : 0.14, { pan: 0.22 }); if (alto) m.hit('h', t + sd / 2, 0.08, { pan: -0.3, rate: 1.1 }); if (u % 4 === 3 && i > 9) m.hit('s', t, 0.16 + i * 0.012, { rate: 0.9 + i * 0.02 });
  const z = A.line[i]!; if (z !== '.') { const up = z === 'X' ? 12 : 0; m.saws(t, [low + up], { det: [-6, 6], g: 0.17, a: 0.003, dur: sd * 0.6, rel: 0.035, cut: 1900, to: 230, q: 3, dest: m.low }); tone(m.ctx, m.low, t, { f: mtof(low + up), gain: 0.2, attack: 0.004, decay: sd * 1.1 }); }
  m.saws(t, [N[Math.min(7, A.arp[step % 8]!)]! + 12], { det: [-7, 7], g: 0.018 * [1, 0.45, 0.7, 0.5][i % 4]!, a: 0.003, dur: sd * 0.5, rel: 0.06, cut: 2600 + 2600 * x, to: 500, q: 3, dest: m.syn, dl: 0.45, rv: 0.2 });
  for (const [st, k, len] of A.hook) if (ci === st) { const n = N[Math.min(N.length - 1, k)]! + (alto && k < 4 ? 12 : 0), cut = 3600 + 3000 * clamp(x + 0.3, 0, 1); m.saws(t, [n], { det: [-16, -7, 0, 7, 16], g: 0.09, a: 0.01, dur: len * sd * 0.88, rel: 0.14, cut, to: 2400, dest: m.padIn, dl: 0.5, rv: 0.45 }); m.saws(t, [n - 12], { det: [-9, 9], wave: 'square', g: 0.042, a: 0.01, dur: len * sd * 0.88, rel: 0.12, cut: cut * 0.6, to: 1200, dest: m.syn, rv: 0.3 }); if (alto) m.toque('boya', t, 0.12, { rate: R(n - 68), rev: 0.4, to: m.syn }); }
}

/** Datos a la vista de las otras: lo que no se lee aquí lo pone cada función. */
/** La canción del primer mundo, que vuelve en la última. La pone music.ts: importarla de allí cerraba un círculo y, según qué fichero se cargara antes, no arrancaba. */
export const TEMA: { a: Song | null } = { a: null };
export const NUEVAS: Song[] = [
  // tormenta de noche: el mar entero respira a compás
  { name: 'Marejada', bpm: 128, tonic: 44, scale: DORIAN, prog: [[0, 'm9'], [3, 'M9'], [10, 'M9'], [5, 's']], bars: 2, pad: 1500, kick: 'x.........x.....', kickD: 'x...x...x...x...', snare: '....x..g....x..g', hat: '..h.h.o.h.h.h.o.', perc: '...t.....t..t...', bass: 'mar', line: 'x...............', arp: [7, 7, 6, 5, 4, 2, 1, 0, 0, 0, 1, 2, 4, 5, 6, 7], arpWave: 'sawtooth', hook: [], toca: marejada },
  // electro de carretera y vía
  { name: 'El Convoy', bpm: 144, tonic: 51, scale: BLUES, prog: [[0, 'm7'], [0, 'm7'], [3, 'm7'], [0, 'm7'], [5, 'm7'], [3, 'm7'], [0, 'm7'], [10, 'm7']], bars: 2, pad: 1000, swing: 0.1, kick: 'x..x..x...x.....', kickD: 'x...x...x..xx...', snare: '....x..g.g..x...', hat: '..o...o...o...o.', perc: 'X2.xx2..X2.xx2..', bass: 'sucio', line: 'x..xX.x.x.xxx.x.', stab: '..x....x..x....x', arp: [], arpWave: 'square', hook: [], toca: convoy },
  // dentro de la máquina; la salida es la del mundo 1
  { name: 'La Garganta', bpm: 105, tonic: 46, scale: LOCRIAN, prog: [[0, 'm7'], [0, 'm7'], [1, 'M7'], [6, 'M7']], bars: 2, pad: 700, kick: 'x..x..x...x..x..', kickD: 'x...x...x...x...', snare: '....x.......x...', hat: '.c.c.c.c.c.c.c.c', perc: MARTILLO, bass: 'maquina', line: 'x.xx..x.x.xx..x.', arp: [], arpWave: 'sawtooth', hook: [], toca: garganta },
  // madera, coro lejano y breaks: se corre por las ramas
  { name: 'Selva colosal', bpm: 116, tonic: 53, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 'm11'], [3, 'M9'], [5, 's'], [8, 'M9']], bars: 2, pad: 1350, swing: 0.1, kick: 'x..x..x...x.x...', kickD: 'x...x...x...x.x.', snare: '....x..g.g..x..g', hat: '..o...o...o...o.', perc: 'x..x..x.x.x.x.x.', bass: 'barro', line: 'x..x..xx..x..x..', arp: [0, 3, 5, 2, 4, 6], arpWave: 'triangle', hook: [], toca: selva },
  // casi nada, y de golpe todo
  { name: 'Superficie lunar', bpm: 96, tonic: 55, scale: [0, 2, 4, 6, 7, 9, 11], prog: [[0, 'M9'], [4, 'm7'], [9, 'm9'], [2, 's']], bars: 2, pad: 1900, kick: 'x.........x.....', kickD: 'x..x......x..x..', snare: '....x.......x...', hat: '..h...h...h...h.', perc: '....t..t....t...', bass: 'casco', line: 'x.....x.....x...', arp: [0, 2, 4, 5, 7, 5, 4, 2], arpWave: 'triangle', hook: [], toca: luna },
  // cristal y tambores secos: un estribillo que corre por la nieve
  { name: 'Bosque blanco', bpm: 112, tonic: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0, 'm9'], [0, 'm11'], [8, 'M9'], [10, 's']], bars: 2, pad: 2100, kick: 'x.....x...x.....', kickD: 'x...x...x...x...', snare: '....x..g....x..g', hat: 'h.h.h.h.h.h.h.h.', perc: 'X..x..X.x.x.X..x', bass: 'arco', line: 'x..x..x...x.x...', arp: [6, 3, 5, 1, 4, 7, 2, 5], arpWave: 'triangle', hook: [], toca: nevada },
];
/** Compás en que empieza cada parte y total, para medir y para el laboratorio. */
export const PARTES: Record<string, [string, number][]> = { Marejada: [['entrada', 0], ['groove', 4], ['ruptura', 20], ['descarga', 28], ['remate', 44], ['fin', 48]], 'El Convoy': [['entrada', 0], ['groove', 4], ['túnel', 20], ['descarga', 28], ['remate', 48], ['fin', 56]], 'La Garganta': [['entrada', 0], ['groove', 4], ['martillos', 12], ['sin aire', 20], ['salida', 24], ['alto', 32], ['fin', 40]], 'Selva colosal': [['entrada', 0], ['groove', 4], ['ruptura', 20], ['descarga', 26], ['remate', 42], ['fin', 46]], 'Superficie lunar': [['entrada', 0], ['groove', 4], ['se acerca', 14], ['órbita', 24], ['alto', 32], ['fin', 40]], 'Bosque blanco': [['entrada', 0], ['estrofa', 2], ['estribillo', 10], ['estrofa', 18], ['claro', 24], ['estribillo grande', 28], ['fin', 44]] };
