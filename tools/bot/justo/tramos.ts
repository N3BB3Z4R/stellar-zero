// Qué se mueve en un mapa y en qué tramos se agrupa. Lo usa justo.ts.
import type { Block, Level, State } from '../../../src/sim/types.ts'; import { newState, topAt } from '../../../src/sim/sim.ts'; import { alza } from '../../../src/sim/crater.ts'; import { delante } from '../../../src/run/vuelta.ts';

/** Algo que se mueve, se hunde, se abre, gira o va a compás. `id`, su bloque, si lo tiene; `pulsos`, lo que tarda en repetirse. */
export interface Pieza { k: string; s0: number; s1: number; id?: number; pulsos?: number }
export interface Tramo { m0: number; m1: number; P: Pieza[]; /** segundos del ciclo común */ largo: number; /** alguna va con el reloj: si no, la hora da igual */ reloj: boolean }
const NOMBRE = { collapse: 'placa que cae al pisarla', arrive: 'pieza que llega', losa: 'losa que baja', duelo: 'suelo del remate' } as const;
export const nombre = (b: Block): string => {
  if (b.trigger) return b.trigger.type === 'collapse' && b.trigger.ataque !== undefined ? 'suelo que rompe el taladro' : b.trigger.type === 'collapse' && b.surf === 'cristal' ? 'cristal que se rompe' : b.role === 'floor' ? NOMBRE[b.trigger.type] : b.trigger.type === 'arrive' ? 'muro que llega' : 'muro que baja';
  if (b.motion) { const q = b.role === 'floor' ? 'plataforma' : b.role === 'press' ? (b.motion.shape === 'gota' ? 'roca que gotea' : 'prensa') : b.role === 'crane' ? 'grúa' : 'puerta'; return `${q} que ${b.motion.axis === 'x' ? 'va de lado' : 'sube y baja'}`; }
  if (b.vagon !== undefined) return 'vagón en marcha'; if (b.rama !== undefined) return 'rama'; return b.role === 'floor' ? 'calzada firme' : 'muro fijo';
};
export function piezas(lv: Level): Pieza[] {
  const P: Pieza[] = [], pt = 60 / lv.bpm;
  for (const b of lv.blocks) if (!b.atajo && (b.motion || b.trigger)) P.push({ k: nombre(b), s0: b.s0, s1: b.s1, id: b.id, pulsos: b.motion?.beats ?? (b.trigger?.pulso ? 1 : undefined) });
  for (const b of lv.blades) P.push({ k: 'aspa', s0: b.s, s1: b.s, pulsos: Math.abs(b.beats) / Math.max(1, b.n) });
  // la marea no tiene sitio fijo: va por trozos de 300 m
  for (const q of lv.mareas ?? []) { const o = (lv.olas ?? []).filter((w) => w.s0 < q.s1 && w.s1 > q.s0), n = Math.max(1, Math.round((q.s1 - q.s0) / 300)); for (let i = 0; i < n; i++) P.push({ k: 'marea', s0: q.s0 + ((q.s1 - q.s0) * i) / n, s1: q.s0 + ((q.s1 - q.s0) * (i + 1)) / n, pulsos: Math.max(4, ...o.map((w) => w.pulsos)) * q.cada }); }
  for (const q of lv.barridos ?? []) P.push({ k: 'ola de lado', s0: q.s, s1: q.s + 220 }); for (const q of lv.cubiertas ?? []) P.push({ k: 'cubierta que se inclina', s0: q.s0, s1: q.s1, pulsos: q.pulsos });
  for (const q of lv.giros ?? []) P.push({ k: 'tubo que gira', s0: q.s0, s1: q.s1 }); for (const q of lv.vagones ?? []) if (q.k) P.push({ k: `vagón que ${q.k}`, s0: q.s0, s1: q.s1, id: q.bloques[0]! });
  for (const q of lv.ramas ?? []) P.push({ k: 'rama', s0: q.s0, s1: q.s1, id: q.bloques[0]! }); for (const q of lv.gravedad ?? []) P.push({ k: q.flota ? 'flotar a compás' : 'cambio de peso', s0: q.s, s1: q.s + (q.flota ? q.flota * pt * 80 : 40), pulsos: q.flota ? 1 : 0.5 });
  return P.sort((a, b) => a.s0 - b.s0);
}
const mcd = (a: number, b: number): number => (b < 0.01 ? a : mcd(b, a % b));
const firme = (b: Block) => b.role === 'floor' && !b.atajo && !b.motion && !b.trigger && b.rama === undefined && !b.hoja && b.vagon === undefined;
/** ¿Cuántos metros seguidos de calzada firme hay entre `a` y `b`? */
function firmes(lv: Level, a: number, b: number): number { let m = 0; for (const q of lv.blocks) if (firme(q) && q.s1 > a && q.s0 < b && q.x1 - q.x0 > 5) m = Math.max(m, Math.min(b, q.s1) - Math.max(a, q.s0)); return m; }
/** Los tramos: piezas seguidas; se corta donde hay un respiro de 90 m, o de 30 si el tramo ya pasa de 400. */
export function tramos(lv: Level): Tramo[] {
  const out: Tramo[] = []; let P: Pieza[] = [], fin = 0;
  const cierra = () => { if (!P.length) return; const L = P.flatMap((p) => (p.pulsos ? [p.pulsos] : [])), max = Math.max(0, ...L); let c = L[0] ?? 0; for (const x of L) c = (c * x) / mcd(c, x); if (c > 32) c = max * 2; /* ciclo larguísimo: dos vueltas de la más lenta */ out.push({ m0: P[0]!.s0, m1: fin, P, largo: L.length ? (Math.max(4, c) * 60) / lv.bpm : 4, reloj: L.length > 0 }); P = []; };
  for (const p of piezas(lv)) { if (p.s0 > lv.length - 20) continue; if (P.length && (p.s0 > fin + 90 || (fin - P[0]!.s0 > 400 && (p.k === 'marea' || firmes(lv, fin, p.s0) > 30)))) cierra(); if (!P.length) fin = p.s1; P.push(p); fin = Math.max(fin, p.s1); }
  cierra(); return out;
}
/** Lo que se pone en marcha al acercarse ya va por donde iría viniendo de atrás a la misma velocidad; si no, saliendo a medio camino llega tarde. */
const llegan = (lv: Level, st: State) => { for (const b of lv.blocks) { if (b.trigger?.type !== 'arrive' && b.trigger?.type !== 'losa') continue; const d = st.s - (b.s0 - (b.trigger.dist ?? 120)); if (d > 0) st.marks = [...st.marks, [b.id, st.t - d / st.v]]; } };
/** Rodando por firme, a tres segundos del metro `m0`: el sitio más cercano con un segundo limpio delante. */
export function salida(lv: Level, m0: number, v: number, seg = 3): State | null {
  const ideal = Math.max(5, m0 - v * seg), S: number[] = []; for (let d = 0; d <= 160; d += 8) S.push(ideal - d); for (let s = ideal + 8; s < m0 - v * 0.8; s += 8) S.push(s); for (let d = 168; d <= 500; d += 8) S.push(ideal - d);
  let mejor: State | null = null, t = 0;
  for (const s of S) { if (s < 4) continue; for (const x of [0, -6, 6, -12, 12]) {
    const b = lv.blocks.filter((q) => firme(q) && s > q.s0 + 1 && s < q.s1 - 1 && x - 2 >= q.x0 && x + 2 <= q.x1).sort((p, q) => topAt(p, s) - topAt(q, s))[0]; if (!b) continue;
    const st = newState(lv); st.s = s; st.x = x; st.y = topAt(b, s) + alza(lv, b, s, x); st.v = st.thr = v; st.fuel = 80; st.t = s / 75 + 2; st.ground = b.id; llegan(lv, st); const a = delante(lv, st, 1).t; if (a >= 1) return st; if (a > t + 0.1) { t = a; mejor = st; }
  } }
  return mejor;
}
