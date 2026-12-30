// Partidas con error humano por trozos de mapa, huecos que se ruedan y lo que da cada atajo.
import { T } from '../../../src/sim/tuning.ts';
import { BUCKET, cloneState, newState, step, topAt } from '../../../src/sim/sim.ts';
import type { Input, Level, State } from '../../../src/sim/types.ts';
import { attempt, gas, rng, salida, search, via, type Path } from '../plan.ts';
import { en, firme, type Ruta } from './base.ts'; import { gates } from '../../../src/render/street.ts'; import { alCruzar, vuelta } from '../../../src/run/vuelta.ts';

/** `s`, último apoyo; `causa`: labio es dar de morro contra el canto de un suelo. */
export interface Muerte { s: number; x: number; causa: 'choque' | 'caída' | 'labio' | 'seco'; k: number }
function causa(lv: Level, st: State): Muerte['causa'] {
  if (st.dead === 2) return 'caída'; if (st.dead === 3) return 'seco';
  for (const i of lv.bIndex[Math.floor(st.s / BUCKET)] ?? []) { const b = lv.blocks[i]!; if (b.role === 'floor' && Math.abs(st.s + T.hitHalfL - b.s0) < 4 && st.x + T.hitHalfW > b.x0 && st.x - T.hitHalfW < b.x1 && st.y + T.stepUp < topAt(b, b.s0) && st.y > b.y0 - b.th - 2) return 'labio'; }
  return 'choque';
}
/** Juega de `a` a `b` metros con cada semilla. Arranca antes de `a` para llegar ya con error, y tras morir reaparece más adelante: solo cuentan las muertes del trozo. */
export function trozo(lv: Level, p: Path, r: Ruta, v: number, err: number, a: number, b: number, semillas: number[]): Muerte[] {
  const out: Muerte[] = [], sale = (s: number) => { for (let i = en(r, s); i < r.st.length; i++) if (firme(lv, r.st[i]!)) return r.st[i]!; return null; };
  for (const k of semillas) {
    const rnd = rng(k * 7919 + Math.round(a) * 31 + Math.round(err * 1000)); let st: State | null = a < 30 ? r.st[0]! : sale(a - v * 1.1);
    for (let g = 0; st && st.s < b && g < 40; g++) {
      let apoyo = st.s, x = st.x; const e = attempt(lv, p, v, err, rnd, (q) => { if (q.mode !== 1) { apoyo = q.s; x = q.x; } }, st, (q) => q.s > b && q.mode !== 1); if (!e.dead) break;
      if (apoyo >= a && apoyo < b) out.push({ s: apoyo, x, causa: causa(lv, e), k }); st = sale(e.s + 5);
    }
  }
  return out;
}

/** Caídas en bucle: de cada muerte se vuelve al punto de control, como en el juego, y se sigue con el mismo pulso, hasta `veces` + 1 caídas más. Devuelve dónde se cae `veces` seguidas en el mismo tramo de 60 m; puede no ser donde fue la primera: lo típico es morir lejos y chocar luego siempre nada más salir. El control se cruza por el carril del plan o por otro, según la partida: nadie pasa siempre por el mismo. `sale`, cómo se reaparece. */
export function bucles(lv: Level, p: Path, r: Ruta, v: number, err: number, M: Muerte[], veces = 3, sale = vuelta): Muerte[] {
  const G = gates(lv).filter((g) => g.n).sort((a, b) => a.s - b.s), out: Muerte[] = [];
  for (const m of M) {
    const g = G.findLast((q) => q.s < m.s - 1), en0 = g && r.st[en(r, g.s)]!, x0 = [null, -12, -6, 6, 12][m.k % 5], cp = g && en0 ? alCruzar(x0 == null ? en0 : { ...en0, x: x0 }, g) : newState(lv), rnd = rng(m.k * 104729 + Math.round(m.s)); let t = r.st[en(r, m.s)]!.t, d = m, seguidas = 1;
    for (let n = 0; n <= veces && seguidas < veces; n++) { let ap = cp.s, x = cp.x; const e = attempt(lv, p, v, err, rnd, (q) => { if (q.mode !== 1) { ap = q.s; x = q.x; } }, sale(lv, cp, t), (q) => q.s > m.s + 60 && q.mode !== 1); if (!e.dead) break; t = e.t; seguidas = Math.abs(ap - d.s) <= 60 ? seguidas + 1 : 1; d = { s: ap, x, causa: causa(lv, e), k: m.k }; }
    if (seguidas >= veces) out.push(d);
  }
  return out;
}

/** Trozos donde un error puede matar: alrededor de cada mando del plan, y donde soltarlos con la nave algo desviada mata en 2 s. En lo demás no hace falta jugar. */
export function peligrosos(lv: Level, r: Ruta, v: number): [number, number][] {
  const L: [number, number][] = [], inp: Input = { dir: 0, jump: false, thr: 0 }; let d = 0, j = false;
  for (let i = 0; i < r.in.length; i++) {
    const q = r.in[i]!, s0 = r.st[i]!.s; if (q.dir !== d || (q.jump && !j)) L.push([s0 - 0.4 * v, s0 + 1.3 * v]); d = q.dir; j = q.jump; if (i % 12) continue;
    for (const dx of [-4.5, -2.2, 0, 2.2, 4.5]) {
      const st = cloneState(r.st[i]!); st.x += dx; const t0 = st.t, e0 = st.shield; let ap = st.s, n = 0; inp.dir = 0; inp.jump = false; while (!st.dead && !st.done && st.t - t0 < 2) { gas(lv, st, v, inp); step(lv, st, inp); if (st.mode !== 1) { ap = st.s; n++; } }
      if (lv.oleadas && !st.dead && st.shield < e0) L.push([ap - 1.4 * v, st.s + 0.3 * v]); // un ataque que da también es peligro
      if (st.dead && (n > 6 || !dx || st.dead === 1)) L.push([ap - 1.4 * v, Math.max(ap, st.s) + 0.3 * v]);
    }
  }
  const out: [number, number][] = []; for (const [a, b] of L.sort((p, q) => p[0] - q[0])) { const u = out[out.length - 1]; if (u && a < u[1] + v) u[1] = Math.max(u[1], b); else out.push([Math.max(0, a), b]); } return out;
}

export { huecos, type Hueco } from '../../../src/track/hitos.ts'; import type { Hueco } from '../../../src/track/hitos.ts';
/** Parte del ancho con suelo desde la que se pasa a `v` sin tocar nada ni llevarse un golpe; -1 si es un balcón (se cae a un suelo más bajo). Se llega rodando, así que el caucho de antes del borde cuenta. */
export function rueda(lv: Level, h: Hueco, v: number): number {
  let hay = 0, pasa = 0, cae = 0;
  const inp: Input = { dir: 0, jump: false, thr: 0 }, llega = lv.blocks.filter((b) => b.trigger?.type === 'arrive').map((b) => [b.id, -9] as const);
  sitio: for (let x = -12; x <= 12; x += 1.5) {
    // atrás mientras haya suelo seguido a esa x, hasta 45 m
    let s = h.s - 1, y = NaN; const suelo = (q: number) => { let t = NaN; for (const b of lv.blocks) if (b.role === 'floor' && !b.atajo && q >= b.s0 && q <= b.s1 && x > b.x0 + 1 && x < b.x1 - 1) { const z = topAt(b, q); if (!(z < t)) t = z; } return t; };
    if (Number.isNaN((y = suelo(s)))) continue; hay++; const y0 = y; for (; s > h.s - 45 && s > 5; s -= 3) { const z = suelo(s - 3); if (!(Math.abs(z - y) < 0.5)) break; y = z; }
    for (const t0 of [0, 1.1, 2.3]) { const st = newState(lv); Object.assign(st, { t: t0, s, x, y, v, thr: v, marks: llega }); const e0 = st.shield; while (!st.dead && st.shield >= e0 && st.s < h.s + h.len + 200) { step(lv, st, inp); if (st.s > h.s + h.len && st.mode !== 1 && st.surf === 'freno') continue sitio; /* caer en el agua se paga con velocidad: no es gratis */ if (st.s > h.s + h.len + 3 && st.mode === 0 && st.shield >= e0) { pasa++; if (st.y < y0 - 2) cae++; continue sitio; } } }
  }
  return cae > pasa / 2 ? -1 : pasa / Math.max(1, hay);
}

/** Segundos de un tramo con atajo, por abajo o por arriba, para el piloto perfecto. */
export function atajo(lv: Level, id: number, v: number, arriba: boolean): { ok: boolean; t: number } {
  const a = lv.atajos[id - 1]!, st = salida(lv, a, v), viejo = { ...via }; via.fin = Math.min(lv.length - 1, a.s1 + 330); via.id = arriba ? id : 0;
  try { const p = search(lv, cloneState(st), v, Math.ceil((via.fin - st.s) / (v / 15)) + 60, 140, null); return { ok: !!p && p.end.s >= via.fin - 1 && (!arriba || p.end.atajo === -id), t: p ? p.end.t - (p.end.s - via.fin) / Math.max(20, p.end.v) : 0 }; } finally { Object.assign(via, viejo); }
}
