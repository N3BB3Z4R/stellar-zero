// Ataques a la pista y escudo: cada aviso suena por donde viene el golpe y se corre de oído si la nave cambia de carril. Solo lee la simulación.
import type { Ataque, Level, State } from '../sim/types.ts';
import type { Baked } from './bake.ts';
import type { Graph } from './graph.ts';
import { clamp } from './util.ts';

export type Clase = Ataque['k'];
const N: Record<Clase, number> = { taladro: 0, embestida: 1, barrera: 2, zarpazo: 1, lluvia: 0, pisoton: 2 }, NIVEL: Record<Clase, number> = { taladro: 0.74, embestida: 0.42, barrera: 0.4, zarpazo: 0.42, lluvia: 0.6, pisoton: 0.5 };
interface Voz { a: Ataque; s: AudioBufferSourceNode; g: GainNode; p: StereoPannerNode; lado: number }
/** De qué lado viene: la embestida, de su arcén; lo demás, de donde está el sitio malo respecto a la nave. */
export const ladoDe = (a: Ataque, x: number): number => (a.k === 'embestida' ? a.lado * 0.85 : clamp(((Math.max(a.x0, -15) + Math.min(a.x1, 15)) / 2 - x) / 11, -0.9, 0.9));

export class Avisos {
  private g: Graph; private b: Baked; private v: Voz[] = []; private franja: { s: AudioBufferSourceNode; g: GainNode; r: number } | null = null;
  constructor(g: Graph, b: Baked) { this.g = g; this.b = b; }
  get live(): number { return this.v.length + (this.franja ? 1 : 0); }
  avisa(a: Ataque, x: number): void {
    const { ctx } = this.g, t = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), lado = ladoDe(a, x); s.buffer = this.b.aviso[N[a.k]]!; s.loop = N[a.k] === 1; g.gain.value = NIVEL[a.k]; p.pan.value = lado; s.connect(g).connect(p).connect(this.g.avisoIn); s.start(t);
    const v: Voz = { a, s, g, p, lado }; this.v.push(v); s.onended = () => { s.disconnect(); g.disconnect(); p.disconnect(); const i = this.v.indexOf(v); if (i >= 0) this.v.splice(i, 1); }; this.g.aparta(t, N[a.k] === 1 ? 1.4 : N[a.k] === 0 ? 1.9 : 0.95);
  }
  private corta(v: Voz): void { const t = this.g.ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.02); v.s.stop(t + 0.12); this.v.splice(this.v.indexOf(v), 1); }
  /** Ha golpeado: el aviso se calla. */
  pega(id: number): void { for (const v of this.v) if (v.a.id === id) { this.corta(v); return; } }
  /** Una campanada suelta: el paso a nivel de Autopista rota. */
  campana(pan: number, k: number): void { const { ctx } = this.g, s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = this.b.aviso[2]!; g.gain.value = k; p.pan.value = clamp(pan, -1, 1); s.connect(g).connect(p).connect(this.g.hitIn); s.start(); s.onended = () => { s.disconnect(); g.disconnect(); p.disconnect(); }; }
  silencio(): void { while (this.v.length) this.corta(this.v[0]!); this.apaga(); }
  private apaga(): void { const f = this.franja; if (!f) return; const t = this.g.ctx.currentTime; this.franja = null; f.g.gain.setTargetAtTime(0, t, 0.05); f.s.stop(t + 0.3); f.s.onended = () => { f.s.disconnect(); f.g.disconnect(); }; }

  /** Cada fotograma. `escudo`, si la franja azul está llenando ahora mismo. */
  update(lv: Level, st: State, vivo: boolean, escudo: boolean): void {
    if (!vivo) { if (this.v.length || this.franja) this.silencio(); return; } const t = this.g.ctx.currentTime;
    for (let i = this.v.length - 1; i >= 0; i--) { const v = this.v[i]!; let sigue = false; if (lv.oleadas?.[v.a.id] === v.a) for (const q of st.oleadas ?? []) if (q[0] === v.a.id) sigue = q[1] >= 0 && q[2] < 0; if (!sigue && v.a.k !== 'barrera') { this.corta(v); continue; } const l = ladoDe(v.a, st.x); if (Math.abs(l - v.lado) > 0.03) { v.lado = l; v.p.pan.setTargetAtTime(l, t, 0.03); } }
    if (!escudo) { this.apaga(); return; } const r = 0.8 + 0.8 * clamp(st.shield / 100, 0, 1.2);
    if (!this.franja) { const { ctx } = this.g, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = this.b.carga[0]!; s.loop = true; s.playbackRate.value = r; g.gain.value = 0; g.gain.setTargetAtTime(0.2, t, 0.05); s.connect(g).connect(this.g.avisoIn); s.start(t); this.franja = { s, g, r }; }
    else if (Math.abs(r - this.franja.r) > 0.01) { this.franja.r = r; this.franja.s.playbackRate.setTargetAtTime(r, t, 0.03); }
  }
}
