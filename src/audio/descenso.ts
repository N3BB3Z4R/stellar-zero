// Lo que suena en la presa: los chorros al pasar, el aire de las bajadas, la losa que se suelta y el agua que crece desde que el muro revienta.
// Todo sale del metro de la nave, así que reaparecer a medias o repetir no lo descoloca.
import type { Level, State } from '../sim/types.ts';
import type { Baked } from './bake.ts';
import { CHORRO, LOSA } from './bake-m2.ts';
import type { Graph } from './graph.ts';
import type { P } from './passers.ts';
import { clamp, play } from './util.ts';

/** Paso más cercano de un chorro a la calzada: metro, metros de distancia, lado (-1 izquierda), grueso y metro en que se abre (negativo, siempre). */
export interface Boca { s: number; d: number; lado: number; r: number; abre: number }
interface Attr { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number; getW(i: number): number }
/** Saca las bocas de la malla «chorros» de render/presa.ts: `aJet` trae el avance por el chorro (x), dónde se abre (y) y el radio (w). */
export function bocas(pos: Attr, jet: Attr, largo: number, via: (s: number) => P): Boca[] {
  const V: P[] = [], D = 12, out: Boca[] = []; for (let s = 0; s <= largo; s += D) V.push({ ...via(s) }); let best = { d: 1e9, s: 0, c: { x: 0, y: 0, z: 0 }, r: 0 }, abre = 0, antes = 2;
  const cierra = (): void => { if (best.d > (abre < 0 ? 170 : 650)) return; /* los del reventón se oyen de lejos: al abrirse */ const i = Math.min(V.length - 2, Math.round(best.s / D)), a = V[i]!, b = V[i + 1]!, fx = b.x - a.x, fz = b.z - a.z, l = Math.hypot(fx, fz) || 1; out.push({ s: best.s, d: best.d, lado: clamp(((best.c.x - a.x) * -fz + (best.c.z - a.z) * fx) / l / Math.max(8, best.d), -1, 1), r: best.r, abre }); };
  for (let i = 0; i < pos.count;) {
    const t = jet.getX(i), c = { x: 0, y: 0, z: 0 }, r = jet.getW(i); let n = 0; if (t < antes) { if (antes < 2) cierra(); best = { d: 1e9, s: 0, c, r: 0 }; abre = jet.getY(i); } antes = t; for (; i < pos.count && jet.getX(i) === t && jet.getY(i) === abre; i++, n++) { c.x += pos.getX(i); c.y += pos.getY(i); c.z += pos.getZ(i); } c.x /= n; c.y /= n; c.z /= n;
    for (let k = 0; k < V.length; k++) { const v = V[k]!, x = c.x - v.x, y = c.y - v.y, z = c.z - v.z, m = best.d + r + 0.01; if (x * x + y * y + z * z > m * m) continue; /* el largo exacto, solo si puede ganar */ const d = Math.max(0, Math.hypot(x, y, z) - r); if (d < best.d && !(abre >= 0 && k * D < abre - 200)) best = { d, s: k * D, c, r }; }
  } if (antes < 2) cierra(); return out.sort((a, b) => a.s - b.s);
}

/** Metros antes de su marca a los que se abre un chorro del reventón (render/presa.ts). */
const ABRE = 330;

export class Descenso {
  private g: Graph; private b: Baked; private lv: Level; private B: Boca[]; private s2: number; private cae = -1; private dura = LOSA; private era = -1; private k = 0; private w = 0; private ultimo = -9; private reventon = -9; private n = 0;
  private src: AudioBufferSourceNode[] = []; private nodos: AudioNode[] = []; private ag: GainNode; private af: BiquadFilterNode; private vg: GainNode; private vf: BiquadFilterNode; private una: GainNode;
  constructor(g: Graph, b: Baked, lv: Level, B: Boca[]) {
    this.g = g; this.b = b; this.lv = lv; this.B = B; this.s2 = lv.sections.find((q) => /revent/i.test(q.name))?.s ?? 1e9; for (const q of lv.blocks) if (q.trigger?.type === 'losa') { const s = q.s0 - (q.trigger.dist ?? 0); if (this.cae < 0 || s < this.cae) this.cae = s; this.dura = q.trigger.dur ?? LOSA; }
    const { ctx } = g, N = <T extends AudioNode>(n: T): T => { this.nodos.push(n); return n; }, G = (to: AudioNode): GainNode => { const q = N(ctx.createGain()); q.gain.value = 0; q.connect(to); return q; }; this.ag = G(g.windIn); this.vg = G(g.windIn); this.una = G(g.hitIn); this.una.gain.value = 1;
    this.af = N(ctx.createBiquadFilter()); this.af.type = 'lowpass'; this.af.Q.value = 0.5; this.af.frequency.value = 300; this.vf = N(ctx.createBiquadFilter()); this.vf.type = 'bandpass'; this.vf.Q.value = 1.6; this.vf.frequency.value = 500; this.af.connect(this.ag); this.vf.connect(this.vg);
    for (const [q, f] of [[b.agua[0]!, this.af], [b.wind[0]!, this.vf]] as const) { const s = ctx.createBufferSource(); s.buffer = q; s.loop = true; s.connect(f); s.start(); this.src.push(s); }
  }
  /** Agua encima, de 0 a 1: asoma con los primeros chorros, se planta al reventar y alcanza a la nave a los 270 m; desde ahí no deja de crecer. */
  private agua(s: number): number { const d = s - this.s2; if (d < -330) return 0; const f = (a: number, b: number): number => clamp((d - a) / (b - a), 0, 1); return 0.14 * f(-330, -100) + 0.26 * f(-40, 20) + 0.3 * f(20, 300) + 0.3 * f(300, this.lv.length - this.s2); }
  /** `baja`, metros por segundo hacia abajo. */
  update(st: State, vivo: boolean, baja: number, dt: number): void {
    const t = this.g.ctx.currentTime, s = st.s, a = this.era, salto = s < a || s - a > 40 || a < 0; this.era = s; if (!vivo) { this.calla(); return; } this.callado = false;
    if (salto) { this.una.gain.cancelScheduledValues(t); this.una.gain.setTargetAtTime(1, t, 0.02); }
    const pasa = (m: number): boolean => !salto && a < m && s >= m;
    if (this.cae >= 0 && pasa(this.cae)) { play(this.g.ctx, this.una, t, this.b.losa[0], { gain: 0.95, rate: LOSA / this.dura }); this.g.duck(0.95, t); this.g.duck(0.95, t + this.dura); }
    if (pasa(this.s2 - 330)) play(this.g.ctx, this.una, t, this.b.losa[0], { gain: 0.5, rate: 0.62, lp: 900, dur: clamp(280 / Math.max(40, st.v), 1.5, 6.5) }); // el muro se queja antes de ceder
    if (pasa(this.s2 - 40)) { play(this.g.ctx, this.una, t, this.b.rotura[0], { gain: 0.95 }); this.g.duck(1.05, t + 0.36); }
    if (!salto) for (const q of this.B) if (q.abre >= 0 && a < q.abre - ABRE && s >= q.abre - ABRE && t - this.reventon > 0.45) { this.reventon = t; this.revienta(q, t); break; }
    if (st.v > 35 && t - this.ultimo > 0.3) for (const q of this.B) if (q.d < 170) { const tc = (q.s - s) / st.v; if (tc > 0.42 || tc <= 0.3) continue; if (q.abre >= 0 && s < q.abre - 150) continue; this.ultimo = t; this.pasada(q, t, tc, st.v); break; }
    const k = this.agua(s); this.k += (k - this.k) * (1 - Math.exp(-dt / 0.3)); const w = clamp((baja - 9) / 32, 0, 1); this.w += (w - this.w) * (1 - Math.exp(-dt / 0.25)); this.pon(this.k, this.w, t, 0.06);
  }
  private callado = false;
  /** Muerto, en el menú o cargando: ni agua ni aire. */
  calla(): void { this.era = -1; if (this.callado) return; this.callado = true; const t = this.g.ctx.currentTime; this.pon(0, 0, t, 0.25); this.una.gain.setTargetAtTime(0, t, 0.08); }
  private fue = [0, 0];
  private pon(k: number, w: number, t: number, tau: number): void {
    if (Math.abs(k - this.fue[0]!) > 0.006 || (k === 0 && this.fue[0]! > 0)) { this.fue[0] = k; this.k = k; this.ag.gain.setTargetAtTime(1.45 * k, t, tau); this.af.frequency.setTargetAtTime(260 * 2 ** (k * 4.2), t, tau); }
    if (Math.abs(w - this.fue[1]!) > 0.008 || (w === 0 && this.fue[1]! > 0)) { this.fue[1] = w; this.w = w; this.vg.gain.setTargetAtTime(0.55 * w, t, tau); this.vf.frequency.setTargetAtTime(420 + 900 * w, t, tau); this.src[1]!.playbackRate.setTargetAtTime(0.85 + 0.5 * w, t, tau); }
  }
  /** Se abre una boca en la ladera: estampido apagado por la distancia, por su lado. */
  private revienta(q: Boca, t: number): void { play(this.g.ctx, this.una, t, this.b.rotura[0], { gain: clamp(0.85 / (1 + q.d / 260), 0, 0.6), rate: 0.95 + (this.n++ % 3) * 0.12, pan: clamp(q.lado * 0.8, -0.8, 0.8), lp: clamp(5200 - q.d * 7, 1400, 5000), dur: 1.5 }); }
  /** El pico cae justo al cruzarlo. */
  private pasada(q: Boca, t: number, tc: number, v: number): void { const rate = clamp(0.75 + v / 260, 0.85, 1.4), at = t + tc - CHORRO / rate, l = clamp(q.lado, -0.9, 0.9), g = clamp((1.15 * (0.7 + q.r / 14)) / (1 + q.d / 28), 0, 0.85); if (g < 0.05) return; const b = this.b.chorro[this.n++ % 2]; play(this.g.ctx, this.una, Math.max(t, at), b, { gain: g, rate, pan: l * 0.35, to: l, glide: tc + 0.2, lp: clamp(9000 - q.d * 70, 1500, 9000) }); }
  suelta(): void { const t = this.g.ctx.currentTime; for (const q of [this.ag, this.vg, this.una]) { q.gain.cancelScheduledValues(t); q.gain.setTargetAtTime(0, t, 0.05); } for (const s of this.src) s.stop(t + 0.4); this.src[0]!.onended = () => { for (const s of this.src) s.disconnect(); for (const n of this.nodos) n.disconnect(); }; }
}
