// Synthesized sound effects. Every function schedules disposable voices at time t.
import { clamp, modal, mtof, noise, play, tone } from './util.ts';
import type { Baked } from './bake.ts';
import { degree, type Song } from './music.ts';
import type { AudioEvent } from './audio.ts';

/** n-th note of the world's pentatonic scale, so rebound tones never clash with the harmony. */
function penta(song: Song, n: number): number {
  const idx = song.scale[2] === 3 ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5];
  return degree(song, idx[n % 5]! + 7 * Math.floor(n / 5));
}

export function playEvent(ctx: BaseAudioContext, out: AudioNode, e: AudioEvent, t: number, song: Song, b?: Baked | null): void {
  const note = (n: number, oct = 2): number => mtof(penta(song, n) + 12 * oct - (song.tonic > 49 ? 12 : 0));
  switch (e.t) {
    case 'jump': {
      const q = clamp(e.q, 0, 1);
      const chain = Math.max(0, Math.floor(e.chain));
      const f = note(chain % 11, 2);
      // The spring itself.
      tone(ctx, out, t, { f: 110, to: 230 + 120 * q, glide: 0.09, gain: 0.14, decay: 0.12 });
      noise(ctx, out, t, { f: 900, to: 3000 + 3000 * q, q: 1.4, gain: 0.05 + 0.05 * q, attack: 0.01, decay: 0.14 });
      // The tuned voice: pitch climbs with the chain, brightness with quality.
      tone(ctx, out, t, { f: f * 0.944, to: f, glide: 0.035, gain: 0.2, decay: 0.2 + 0.35 * q, fm: 2, index: 0.15 + 1.5 * q * q });
      tone(ctx, out, t, { type: 'triangle', f: f / 2, gain: 0.08, decay: 0.18 });
      if (q > 0.3) tone(ctx, out, t + 0.012, { f: f * 2, gain: 0.07 * q, decay: 0.25 });
      if (q > 0.85) {
        tone(ctx, out, t + 0.035, { f: f * 1.5, gain: 0.09, decay: 0.45, pan: -0.4 });
        tone(ctx, out, t + 0.07, { f: f * 2, gain: 0.08, decay: 0.55, fm: 3.5, index: 0.5, pan: 0.4 });
        noise(ctx, out, t + 0.02, { type: 'highpass', f: 6500, gain: 0.05, attack: 0.03, decay: 0.3 });
      }
      break;
    }
    case 'land': {
      // peso según la caída: un bote es un toque; desde muy alto, golpe hondo, chapa que se queja y amortiguador que hace tope
      const v = clamp(e.v / 22, 0.08, 1), w = clamp(e.v / 32, 0.05, 1) ** 0.8, r = 1.12 - 0.3 * w;
      tone(ctx, out, t, { f: 138 - 40 * w, to: 46 - 13 * w, glide: 0.09 + 0.09 * w, gain: 0.12 + 0.6 * w, attack: 0.003, decay: 0.16 + 0.36 * w });
      noise(ctx, out, t, { type: 'lowpass', f: 500 + 2900 * w, to: 160, gain: 0.08 + 0.3 * w, attack: 0.002, decay: 0.09 + 0.17 * w });
      play(ctx, out, t, b?.plate[Math.floor(t * 7) % 3], { gain: 0.06 + 0.34 * w, rate: r, lp: 1500 + 6000 * w });
      if (w > 0.5) { tone(ctx, out, t + 0.1, { f: 84, to: 40, glide: 0.08, gain: 0.34 * w, decay: 0.2 }); play(ctx, out, t + 0.1, b?.plate[1], { gain: 0.16 * w, rate: r * 0.86, lp: 2600 }); }
      // soplido de polvo que se derrama a los dos lados
      if (w > 0.12 && e.surf !== 'cristal') for (const d of [-1, 1]) play(ctx, out, t + 0.02, b?.puff[d < 0 ? 0 : 1], { gain: 0.08 + 0.42 * w, rate: 1.25 - 0.4 * w + d * 0.04, pan: d * 0.2, to: d * 0.95, glide: 0.5 });
      switch (e.surf) {
        case 'impulso':
          tone(ctx, out, t, { type: 'sawtooth', f: 180, to: 1500, glide: 0.22, gain: 0.1, decay: 0.26, lp: 3500, q: 5 });
          tone(ctx, out, t, { f: note(2, 2), to: note(7, 2), glide: 0.16, gain: 0.08, decay: 0.25 });
          break;
        case 'escarcha':
          noise(ctx, out, t, { type: 'highpass', f: 4200, gain: 0.16, attack: 0.01, decay: 0.35, pan: -0.2, panTo: 0.2 });
          modal(ctx, out, t + 0.01, 2350, [1, 1.51, 2.27], 0.06, 0.28);
          break;
        case 'iman':
          tone(ctx, out, t, { type: 'square', f: 62, gain: 0.22, decay: 0.12, lp: 500 });
          modal(ctx, out, t, 190, [1, 1.58, 2.41, 3.9], 0.14, 0.14);
          tone(ctx, out, t + 0.03, { type: 'sawtooth', f: 100, gain: 0.07, hold: 0.12, decay: 0.2, lp: 700 });
          break;
        case 'resonante':
          modal(ctx, out, t, note(0, 2), [1, 2.76, 5.4, 8.9], 0.2, 1.8);
          tone(ctx, out, t, { f: note(0, 1), gain: 0.08, decay: 1.2 });
          break;
        case 'brasa':
          noise(ctx, out, t, { type: 'highpass', f: 2800, gain: 0.14, attack: 0.02, hold: 0.12, decay: 0.45 });
          for (let i = 0; i < 6; i++) noise(ctx, out, t + 0.03 + i * 0.047, { f: 1500 + 700 * ((i * 5) % 6), q: 6, gain: 0.2, decay: 0.012, pan: (i % 3 - 1) * 0.4 });
          break;
        case 'cristal':
          modal(ctx, out, t, note(4, 3), [1, 2.32, 4.25], 0.11, 0.55, -0.3);
          modal(ctx, out, t + 0.022, note(7, 3), [1, 2.32], 0.08, 0.45, 0.3);
          break;
        default:
          noise(ctx, out, t, { f: 320, q: 2, gain: 0.1 * v, decay: 0.08 });
      }
      break;
    }
    case 'launch': { // la rampa te suelta: el suelo se queda atrás y el aire tira hacia arriba
      const w = clamp(e.v / 18, 0.2, 1);
      play(ctx, out, t, b?.plate[2], { gain: 0.12 + 0.14 * w, rate: 1.25, lp: 3000 }); play(ctx, out, t, b?.crack[1], { gain: 0.1 + 0.12 * w, rate: 0.7, lp: 1800 });
      tone(ctx, out, t, { f: 44, to: 104, glide: 0.34, gain: 0.2 + 0.3 * w, attack: 0.02, decay: 0.42 });
      for (const d of [-1, 1]) noise(ctx, out, t, { f: 260, to: 2700 + d * 200, q: 1.1, gain: 0.3 + 0.35 * w, attack: 0.2, decay: 0.55, pan: d * 0.15, panTo: d * 0.9 });
      break;
    }
    case 'barrier': { // estampido doble, hondo, y el aire que se abre a los lados
      for (const [d, a] of [[0, 1], [0.055, 0.7]] as const) play(ctx, out, t + d, b?.crack[2], { gain: 0.5 * a, rate: 0.62, lp: 2600 });
      play(ctx, out, t, b?.sub[1], { gain: 0.72, rate: 1.05 }); play(ctx, out, t, b?.body[1], { gain: 0.34, rate: 0.8, lp: 900 });
      for (const d of [-1, 1]) play(ctx, out, t + 0.02, b?.puff[d < 0 ? 0 : 1], { gain: 0.62, rate: 1.05 + d * 0.05, pan: d * 0.1, to: d, glide: 0.45 });
      break;
    }
    case 'graze':
      noise(ctx, out, t, { f: 3200, to: 1900, q: 3, gain: 0.75, attack: 0.012, decay: 0.12 });
      modal(ctx, out, t, 1130, [1, 1.83, 2.9], 0.1, 0.12);
      break;
    case 'near': {
      // A fat Doppler pass: air tearing by, a low body that drops in pitch, both crossing the ears.
      const side = Math.floor(t * 10) % 2 ? 1 : -1;
      play(ctx, out, t, b?.whoosh[1], { gain: 0.6, rate: 2.4, pan: side * 0.1, to: -side * 0.9, glide: 0.35 });
      noise(ctx, out, t, { f: 2400, to: 320, q: 1.4, gain: 0.7, attack: 0.09, decay: 0.34, pan: side * 0.2, panTo: -side * 0.9 });
      noise(ctx, out, t, { type: 'lowpass', f: 900, to: 90, q: 1.5, gain: 0.55, attack: 0.1, decay: 0.45, pan: side * 0.1, panTo: -side * 0.7, rate: 0.6 });
      tone(ctx, out, t, { type: 'sawtooth', f: 150, to: 58, glide: 0.3, gain: 0.16, attack: 0.09, decay: 0.36, lp: 700, pan: side * 0.3 });
      tone(ctx, out, t + 0.07, { f: 92, to: 44, glide: 0.3, gain: 0.22, attack: 0.06, decay: 0.32, pan: -side * 0.5 });
      break;
    }
    case 'trozo': { // chatarra que llega: chapa pequeña y una nota que sube con la racha
      const n = Math.min(14, Math.max(0, Math.floor(e.n))); tone(ctx, out, t, { f: note(n, 2), gain: 0.085, decay: 0.14, fm: 2, index: 0.6 }); modal(ctx, out, t, 1500 + n * 90, [1, 1.62, 2.7], 0.05, 0.07); break;
    }
    case 'suelda': // golpe de chapa, arco eléctrico y acorde de pieza puesta
      play(ctx, out, t, b?.plate[2], { gain: 0.75, rate: 0.8, lp: 4200 }); modal(ctx, out, t, 420, [1, 1.51, 2.31, 3.4], 0.2, 0.5); for (let i = 0; i < 7; i++) noise(ctx, out, t + 0.05 + i * 0.055, { f: 2600 + 900 * ((i * 3) % 4), q: 5, gain: 0.22, decay: 0.03, pan: ((i % 3) - 1) * 0.3 });
      for (const [i, k] of [0, 2, 4].entries()) tone(ctx, out, t + 0.12 + i * 0.05, { f: note(k, 2), gain: 0.13, decay: 0.5, fm: 3, index: 0.5 }); break;
    case 'cell':
      tone(ctx, out, t, { f: note(5, 2), gain: 0.16, decay: 0.2, fm: 3, index: 0.5 });
      tone(ctx, out, t + 0.07, { f: note(8, 2), gain: 0.16, decay: 0.45, fm: 3, index: 0.4 });
      noise(ctx, out, t + 0.05, { type: 'highpass', f: 7000, gain: 0.05, attack: 0.04, decay: 0.25 });
      break;
    case 'crash':
      noise(ctx, out, t, { type: 'lowpass', f: 6000, to: 120, q: 0.6, gain: 0.55, attack: 0.002, decay: 1.1 });
      tone(ctx, out, t, { f: 95, to: 26, glide: 0.5, gain: 0.45, decay: 0.8 });
      modal(ctx, out, t + 0.02, 173, [1, 1.47, 2.09, 3.31, 4.7], 0.13, 0.9);
      for (let i = 0; i < 9; i++) noise(ctx, out, t + 0.08 + i * i * 0.011, { f: 700 + ((i * 977) % 3000), q: 8, gain: 0.3 - i * 0.025, decay: 0.05, pan: ((i * 7) % 9) / 4.5 - 1 });
      break;
    case 'fall':
      tone(ctx, out, t, { type: 'triangle', f: 880, to: 110, glide: 1.4, gain: 0.13, attack: 0.05, decay: 1.5 });
      noise(ctx, out, t, { f: 1800, to: 200, q: 1.5, gain: 0.18, attack: 0.4, decay: 1.1 });
      break;
    case 'cruza': // el aire se tensa mientras la nave sube hacia el centro del tubo: tres cuartos de segundo, lo que tarda
      noise(ctx, out, t, { f: 340, to: 3800, q: 1.3, gain: 0.16, attack: 0.66, decay: 0.16, pan: -0.5, panTo: 0 });
      tone(ctx, out, t, { f: note(0, 1), to: note(0, 2), glide: 0.74, gain: 0.1, attack: 0.5, decay: 0.3, lp: 1800 });
      break;
    case 'cruce': // arriba pasa a ser abajo: golpe hondo, quinta abierta y el aire que se vacía hacia el otro lado
      tone(ctx, out, t, { f: 150, to: 38, glide: 0.2, gain: 0.5, attack: 0.003, decay: 0.55 });
      noise(ctx, out, t, { f: 3600, to: 260, q: 1.1, gain: 0.2, attack: 0.01, decay: 0.6, pan: 0, panTo: 0.5 });
      tone(ctx, out, t, { f: note(0, 2), gain: 0.11, decay: 0.7, pan: -0.35 }); tone(ctx, out, t + 0.03, { f: note(0, 2) * 1.5, gain: 0.09, decay: 0.8, pan: 0.35 });
      break;
    case 'boost':
      noise(ctx, out, t, { f: 250, to: 3800, q: 1.2, gain: 0.3, attack: 0.18, decay: 0.55 });
      tone(ctx, out, t, { type: 'sawtooth', f: 70, to: 420, glide: 0.4, gain: 0.13, attack: 0.03, decay: 0.55, lp: 900, lpTo: 2600 });
      tone(ctx, out, t, { f: 55, gain: 0.2, decay: 0.45 });
      break;
    case 'shatter':
      noise(ctx, out, t, { type: 'highpass', f: 3500, gain: 0.25, decay: 0.3 });
      for (let i = 0; i < 12; i++) modal(ctx, out, t + i * 0.018 + (i % 3) * 0.007, 1800 + ((i * 1301) % 4200), [1, 2.32], 0.055, 0.22, ((i * 5) % 11) / 5.5 - 1);
      break;
    case 'shot': { // cañón seco y pesado; el nuestro, más grave y centrado
      const g = 1 / (1 + e.dist / 30), k = e.mine ? 1 : 0.8, a = 0.9 + 0.2 * Math.random(); // cada tiro, un poco distinto
      noise(ctx, out, t, { type: 'lowpass', f: (e.mine ? 3400 : 2300) * a, to: 260, q: 1, gain: 0.26 * g * k, attack: 0.001, decay: 0.07, pan: e.pan });
      tone(ctx, out, t, { type: 'sawtooth', f: (e.mine ? 210 : 320) * a, to: 52 * a, glide: 0.05, gain: 0.13 * g * k, decay: 0.08, lp: 1500, pan: e.pan });
      break;
    }
    case 'zap':
      noise(ctx, out, t, { f: 5200, to: 900, q: 5, gain: 0.12, attack: 0.002, decay: 0.14, pan: e.pan * 0.6 });
      tone(ctx, out, t, { f: 640, to: 1500, glide: 0.07, gain: 0.05, decay: 0.12, fm: 2.7, index: 3, pan: e.pan * 0.6 });
      break;
    case 'pasa': { // un motor que te cruza de oído a oído
      const g = 1 / (1 + e.dist / 9), p = clamp(e.pan * 1.4, -1, 1);
      play(ctx, out, t, b?.whoosh[0], { gain: 0.75 * g, rate: 2.2, pan: p * 0.2, to: p || 0.6, glide: 0.3 });
      noise(ctx, out, t, { f: 1900, to: 380, q: 1.6, gain: 0.5 * g, attack: 0.07, decay: 0.3, pan: p, panTo: -p * 0.6 });
      tone(ctx, out, t, { type: 'sawtooth', f: 260, to: 118, glide: 0.28, gain: 0.15 * g, attack: 0.06, decay: 0.34, lp: 1300, pan: p });
      break;
    }
    case 'bocina': { // cuerno de guerra: tres notas graves que se rozan
      const g = 1 / (1 + e.dist / 40);
      for (const [f, d] of [[73, 0], [110, 0.03], [147, 0.05]] as const) tone(ctx, out, t + d, { type: 'sawtooth', f, to: f * 0.965, glide: 1.1, gain: 0.17 * g, attack: 0.09, hold: 0.55, decay: 0.5, lp: 900, pan: e.pan });
      noise(ctx, out, t, { type: 'lowpass', f: 700, to: 300, q: 1, gain: 0.12 * g, attack: 0.1, hold: 0.5, decay: 0.5, pan: e.pan });
      break;
    }
    case 'ram':
      if (b) { // chapa contra chapa: golpe, reniego del metal y trozos que saltan
        const g = 1 / (1 + e.dist / 16), n = Math.floor(t * 11) % 3; play(ctx, out, t, b.crack[n], { gain: 0.62 * g, rate: 0.72, pan: e.pan }); play(ctx, out, t, b.plate[n], { gain: 0.8 * g, rate: 1.05, pan: e.pan }); play(ctx, out, t + 0.015, b.plate[(n + 1) % 3], { gain: 0.42 * g, rate: 1.62, pan: e.pan * 0.6 }); play(ctx, out, t + 0.03, b.debris[n], { gain: 0.34 * g, rate: 1.2, pan: e.pan });
        tone(ctx, out, t, { f: 118, to: 38, glide: 0.13, gain: 0.5 * g, attack: 0.002, decay: 0.32, pan: e.pan * 0.4 }); break;
      }
      noise(ctx, out, t, { type: 'lowpass', f: 2600, to: 140, q: 0.8, gain: 0.5, attack: 0.001, decay: 0.28, pan: e.pan });
      tone(ctx, out, t, { f: 120, to: 34, glide: 0.18, gain: 0.4, decay: 0.32, pan: e.pan });
      modal(ctx, out, t, 211, [1, 1.51, 2.27, 3.4], 0.13, 0.5, e.pan);
      break;
    case 'ataque': {
      const n = Math.floor(t * 11) % 3, l = e.pan; if (!b) break;
      if (e.k === 'taladro') { play(ctx, out, t, b.crack[n], { gain: 0.6, rate: 0.6, pan: l }); play(ctx, out, t, b.rumble[0], { gain: 0.7, rate: 0.95, pan: l * 0.6 }); play(ctx, out, t + 0.05, b.debris[n], { gain: 0.6, rate: 0.85, pan: l }); tone(ctx, out, t, { f: 105, to: 33, glide: 0.3, gain: 0.5, attack: 0.002, decay: 0.7 }); }
      else if (e.k === 'embestida') { play(ctx, out, t, b.whoosh[2], { gain: 0.85, rate: 1.15, pan: l, to: -l * 0.5, glide: 0.5 }); play(ctx, out, t + 0.1, b.plate[n], { gain: 0.6, rate: 0.7, pan: l * 0.7 }); play(ctx, out, t, b.motor.truck, { gain: 0.4, rate: 1.7, pan: l, to: -l * 0.3, glide: 0.6, dur: 0.45 }); tone(ctx, out, t, { f: 90, to: 40, glide: 0.4, gain: 0.42, attack: 0.02, decay: 0.6, pan: l * 0.4 }); }
      else { const at = t + 0.27; noise(ctx, out, t, { f: 900, to: 240, q: 1.2, gain: 0.4, attack: 0.2, decay: 0.1, pan: l }); play(ctx, out, at, b.crack[n], { gain: 0.5, rate: 0.55, pan: l * 0.5 }); play(ctx, out, at, b.plate[n], { gain: 0.85, rate: 0.5, pan: l * 0.5 }); play(ctx, out, at + 0.01, b.plate[(n + 1) % 3], { gain: 0.45, rate: 0.82, pan: l * 0.3 }); tone(ctx, out, at, { f: 96, to: 31, glide: 0.2, gain: 0.55, attack: 0.002, decay: 0.55 }); }
      break;
    }
    case 'escudo': {
      const l = e.side * 0.75;
      if (e.k === 'vuelve') { // la placa encaja y canta su número; con la cuarta, el acorde
        play(ctx, out, t, b?.crack[1], { gain: 0.22, rate: 1.7 }); tone(ctx, out, t, { f: 150, to: 82, glide: 0.06, gain: 0.3, attack: 0.002, decay: 0.16 }); for (const k of e.n >= 4 ? [0, 1, 2, 3] : [e.n - 1]) tone(ctx, out, t + 0.05 + (e.n >= 4 ? k * 0.045 : 0), { f: note(Math.max(0, k) * 2, 2), gain: 0.2, decay: 0.4, fm: 2, index: 0.7 });
        break;
      }
      // cristal y chapa que saltan por el lado del golpe
      play(ctx, out, t, b?.crack[2], { gain: 0.6, rate: 1.15, pan: l }); play(ctx, out, t + 0.01, b?.plate[Math.floor(t * 11) % 3], { gain: 0.42, rate: 1.5, pan: l }); noise(ctx, out, t, { f: 3200, to: 1500, q: 2, gain: 0.55, attack: 0.002, decay: 0.2, pan: l }); tone(ctx, out, t, { type: 'triangle', f: 1240, to: 300, glide: 0.22, gain: 0.26, attack: 0.002, decay: 0.26, pan: l }); tone(ctx, out, t, { f: 130, to: 48, glide: 0.14, gain: 0.42, attack: 0.002, decay: 0.28, pan: l * 0.4 });
      if (e.n <= 0) { for (let i = 0; i < 3; i++) for (const f of [466, 330]) tone(ctx, out, t + 0.24 + i * 0.3 + (f < 400 ? 0.13 : 0), { type: 'square', f, gain: 0.2, attack: 0.004, hold: 0.07, decay: 0.06, lp: 2200 }); tone(ctx, out, t + 0.05, { f: 220, to: 55, glide: 0.9, gain: 0.35, attack: 0.02, decay: 1.1 }); } // a cero: se va la corriente y salta la alarma
      break;
    }
    case 'boom': {
      const g = 1 / (1 + e.dist / 45);
      noise(ctx, out, t, { type: 'lowpass', f: 700 + 4200 * g, to: 60, q: 0.7, gain: 0.75 * g, attack: 0.003, decay: 1.2, pan: e.pan, rate: 0.7 });
      tone(ctx, out, t, { f: 88, to: 23, glide: 0.45, gain: 0.55 * g, decay: 0.8, pan: e.pan * 0.5 });
      for (let i = 0; i < 4; i++) noise(ctx, out, t + 0.12 + i * 0.09, { f: 900 + ((i * 977) % 2400), q: 6, gain: 0.16 * g, decay: 0.06, pan: clamp(e.pan + (i % 2 ? 0.3 : -0.3), -1, 1) });
      break;
    }
    case 'arpon': // disparo nuestro: chasquido, cable que silba hacia arriba y golpe de retroceso
      play(ctx, out, t, b?.crack[0], { gain: 0.8, rate: 0.8 }); tone(ctx, out, t, { f: 170, to: 34, glide: 0.18, gain: 0.7, attack: 0.002, decay: 0.45 }); tone(ctx, out, t, { type: 'sawtooth', f: 420, to: 2600, glide: 0.2, gain: 0.2, attack: 0.002, decay: 0.3, lp: 5200 }); noise(ctx, out, t, { f: 1400, to: 5200, q: 1.6, gain: 0.5, attack: 0.002, decay: 0.32 }); modal(ctx, out, t + 0.02, 392, [1, 1.5, 2, 3], 0.12, 0.7, 0);
      break;
    case 'mazazo': // el arpón llega: plancha que se parte
      play(ctx, out, t, b?.plate[1], { gain: 0.95, rate: 0.5, pan: e.pan }); play(ctx, out, t, b?.crack[2], { gain: 0.8, rate: 0.6, pan: e.pan }); play(ctx, out, t + 0.06, b?.debris[1], { gain: 0.6, rate: 0.75, pan: e.pan }); tone(ctx, out, t, { f: 120, to: 30, glide: 0.25, gain: 0.7, attack: 0.002, decay: 0.7, pan: e.pan * 0.5 }); tone(ctx, out, t + 0.12, { type: 'sawtooth', f: 150, to: 82, glide: 0.5, gain: 0.26, attack: 0.05, hold: 0.15, decay: 0.45, lp: 700, pan: e.pan });
      break;
    case 'risa': // se va riéndose: seis golpes de garganta que bajan
      for (let i = 0; i < 6; i++) { const a = t + 0.15 + i * 0.21, f = (i ? 104 : 92) * 0.955 ** i, g = 0.4 - i * 0.035; tone(ctx, out, a, { type: 'sawtooth', f: f * 1.22, to: f * 0.9, glide: 0.13, gain: g, attack: 0.012, hold: 0.04, decay: 0.1, lp: 900, pan: e.pan }); tone(ctx, out, a, { type: 'square', f: f * 0.61, to: f * 0.45, glide: 0.13, gain: g * 0.5, attack: 0.012, hold: 0.04, decay: 0.1, lp: 420, pan: e.pan }); noise(ctx, out, a - 0.03, { f: 700, to: 1100, q: 3, gain: g * 0.5, attack: 0.01, decay: 0.09, pan: e.pan }); }
      break;
    case 'muerte': // revienta: grito que cae, golpe hondo y lluvia de chapa
      for (const [f, d] of [[196, 0], [131, 0.05], [98, 0.1]] as const) tone(ctx, out, t + d, { type: 'sawtooth', f: f * 1.5, to: f * 0.4, glide: 1.1, gain: 0.24, attack: 0.02, hold: 0.25, decay: 1, lp: 1300, pan: e.pan }); play(ctx, out, t, b?.rumble[0], { gain: 1, rate: 0.7 }); play(ctx, out, t, b?.crack[0], { gain: 0.9, rate: 0.45, pan: e.pan }); tone(ctx, out, t, { f: 84, to: 20, glide: 0.7, gain: 0.8, attack: 0.002, decay: 1.5 }); for (let i = 0; i < 5; i++) play(ctx, out, t + 0.35 + i * 0.19, b?.plate[i % 3], { gain: 0.4 - i * 0.05, rate: 0.75 + i * 0.13, pan: i % 2 ? 0.6 : -0.6 });
      break;
    case 'bramido': { // garganta inmensa: tres voces que resbalan, con aliento
      const g = 1 / (1 + e.dist / 70);
      for (const [f, a, b, d] of [[46, 1.5, 0.8, 0], [69.5, 1.42, 0.86, 0.06], [139, 1.3, 0.7, 0.14]] as const) { tone(ctx, out, t + d, { type: 'sawtooth', f, to: f * a, glide: 0.9, gain: 0.2 * g, attack: 0.35, hold: 0.5, decay: 0.7, lp: 520, pan: e.pan }); tone(ctx, out, t + d + 1.2, { type: 'triangle', f: f * a, to: f * b, glide: 1.5, gain: 0.26 * g, attack: 0.25, hold: 0.5, decay: 1.4, lp: 640, pan: e.pan }); }
      noise(ctx, out, t, { type: 'bandpass', f: 240, to: 480, q: 1.4, gain: 0.3 * g, attack: 0.5, hold: 0.8, decay: 1.8, pan: e.pan, rate: 0.6 });
      break;
    }
    case 'rama': { // una hoja que lanza; pisar la rama y soltarla, en medio.ts
      tone(ctx, out, t, { f: 130, to: 420, glide: 0.22, gain: 0.45, attack: 0.004, decay: 0.3 }); noise(ctx, out, t, { type: 'bandpass', f: 900, to: 4200, q: 1, gain: 0.36, attack: 0.02, decay: 0.45 });
      break;
    }
    case 'crujido': { // acero o piedra que cede: chirrido grave que baja a saltos
      const g = 1 / (1 + e.dist / 45);
      for (let i = 0; i < 5; i++) { const f = 210 - i * 26 + Math.random() * 40, d = i * 0.16 + Math.random() * 0.07; tone(ctx, out, t + d, { type: 'sawtooth', f, to: f * 0.62, glide: 0.3, gain: 0.1 * g, attack: 0.02, hold: 0.1, decay: 0.34, lp: 900, pan: e.pan }); noise(ctx, out, t + d, { type: 'bandpass', f: 700 + Math.random() * 900, to: 260, q: 5, gain: 0.26 * g, attack: 0.01, decay: 0.3, pan: e.pan }); }
      tone(ctx, out, t, { f: 54, to: 33, glide: 1.2, gain: 0.3 * g, attack: 0.1, hold: 0.4, decay: 0.8, pan: e.pan });
      break;
    }
    case 'collapse': {
      const g = 1 / (1 + Math.max(0, e.dist) / 35);
      const lp = 300 + 3000 * g;
      play(ctx, out, t, b?.rumble[0], { gain: 0.6 * g, rate: 0.85, pan: e.pan * 0.6 }); play(ctx, out, t + 0.12, b?.debris[1], { gain: 0.42 * g, rate: 0.72, pan: e.pan * 0.6, lp: 900 + 9000 * g });
      noise(ctx, out, t, { type: 'lowpass', f: lp, to: 90, gain: 0.5 * g, attack: 0.08, hold: 0.3, decay: 1.4, pan: e.pan, rate: 0.5 });
      tone(ctx, out, t, { f: 62, to: 28, glide: 1, gain: 0.3 * g, attack: 0.05, decay: 1.2, pan: e.pan });
      for (let i = 0; i < 5; i++) noise(ctx, out, t + 0.1 + i * 0.17, { f: (500 + i * 260) * (0.4 + g), q: 5, gain: 0.5 * g, decay: 0.07, pan: clamp(e.pan + (i % 2 ? 0.2 : -0.2), -1, 1) });
      break;
    }
    case 'machine': {
      const g = 1 / (1 + Math.max(0, e.dist) / 20);
      const pan = e.pan;
      if (e.kind === 'press') {
        noise(ctx, out, t, { type: 'highpass', f: 2500, gain: 0.14 * g, attack: 0.05, decay: 0.16, pan });
        tone(ctx, out, t + 0.2, { f: 105, to: 40, glide: 0.1, gain: 0.45 * g, decay: 0.3, pan });
        modal(ctx, out, t + 0.2, 240, [1, 1.71, 2.93], 0.16 * g, 0.35, pan);
      } else if (e.kind === 'blade') {
        noise(ctx, out, t, { f: 500, to: 2600, q: 2, gain: 0.8 * g, attack: 0.16, decay: 0.2, pan });
        modal(ctx, out, t + 0.14, 1270, [1, 2.14, 3.6], 0.07 * g, 0.6, pan);
      } else {
        tone(ctx, out, t, { type: 'sawtooth', f: 190, to: 300, glide: 0.5, gain: 0.09 * g, attack: 0.08, hold: 0.3, decay: 0.25, lp: 1400, pan });
        modal(ctx, out, t, 310, [1, 2.4], 0.1 * g, 0.3, pan);
        noise(ctx, out, t + 0.1, { f: 620, to: 480, q: 10, gain: 1.4 * g, attack: 0.15, decay: 0.45, pan });
      }
      break;
    }
    case 'thunder': {
      const d = Math.max(0, e.dist);
      const at = t + Math.min(2, d / 340);
      const g = 1 / (1 + d / 400);
      if (d < 500) noise(ctx, out, at, { type: 'highpass', f: 1200, gain: 0.4 * g, decay: 0.14 });
      noise(ctx, out, at, { type: 'lowpass', f: 180 + 1200 * g, to: 70, gain: 0.7 * g, attack: 0.04, hold: 0.25, decay: 2.6, rate: 0.6 });
      noise(ctx, out, at + 0.45, { type: 'lowpass', f: 420 * g + 100, to: 60, gain: 0.45 * g, attack: 0.1, decay: 1.8, rate: 0.4, pan: 0.4 });
      break;
    }
    case 'finish':
      [0, 2, 3, 5].forEach((n, i) => {
        tone(ctx, out, t + i * 0.11, { type: 'sawtooth', f: note(n, 1), gain: 0.09, hold: 0.06, decay: i === 3 ? 1.6 : 0.3, lp: 3200 });
        tone(ctx, out, t + i * 0.11, { f: note(n, 2), gain: 0.1, decay: i === 3 ? 1.6 : 0.4, fm: 2, index: 0.5 });
      });
      for (const n of [1, 3]) tone(ctx, out, t + 0.33, { type: 'triangle', f: note(n, 1), gain: 0.09, hold: 0.3, decay: 1.3 });
      break;
    case 'lowfuel':
      for (let i = 0; i < 2; i++) tone(ctx, out, t + i * 0.16, { type: 'square', f: 988, gain: 0.09, hold: 0.05, decay: 0.05, lp: 3000 });
      break;
    case 'tos':
      for (const [d, g] of [[0, 1], [0.11, 0.7], [0.27, 0.45]] as const) {
        noise(ctx, out, t + d, { type: 'lowpass', f: 1500 * g + 300, to: 140, gain: 0.34 * g, attack: 0.004, decay: 0.09 });
        tone(ctx, out, t + d, { type: 'sawtooth', f: 92 * g + 30, to: 38, glide: 0.08, gain: 0.2 * g, decay: 0.1, lp: 700 });
      }
      break;
    case 'empty':
      for (let i = 0; i < 4; i++) tone(ctx, out, t + i * (0.14 + i * 0.03), { type: 'square', f: 520 * Math.pow(0.8, i), to: 430 * Math.pow(0.8, i), gain: 0.1, decay: 0.12, lp: 1800 });
      break;
    case 'tilt':
      tone(ctx, out, t, { f: 320, to: 470, glide: 0.08, gain: 0.1, decay: 0.14, fm: 0.5, index: 1.2 });
      noise(ctx, out, t, { f: 900, q: 4, gain: 0.08, decay: 0.08 });
      break;
    case 'ui':
      if (e.k === 'move') tone(ctx, out, t, { type: 'triangle', f: note(5, 2), gain: 0.09, decay: 0.05 });
      else {
        const up = e.k === 'ok';
        tone(ctx, out, t, { type: 'triangle', f: note(up ? 3 : 5, 2), gain: 0.11, decay: 0.08 });
        tone(ctx, out, t + 0.06, { type: 'triangle', f: note(up ? 5 : 2, 2), gain: 0.11, decay: 0.14 });
      }
      break;
  }
}
