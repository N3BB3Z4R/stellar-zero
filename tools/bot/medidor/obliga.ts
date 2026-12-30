// El plan más perezoso: el camino que acaba el mapa tocando los mandos lo menos posible. Lo que quede es lo que el mapa obliga a hacer.
import { T } from '../../../src/sim/tuning.ts';
import { cloneState, newState, step } from '../../../src/sim/sim.ts';
import type { Input, Level, SimEvent, State } from '../../../src/sim/types.ts';
import { gas, planLevel, search, TICK, type Path, vacios } from '../plan.ts';
import { enRespiro, repite, respiros, type Ruta } from './base.ts';

interface Nudo { st: State; c: number; par: Nudo | null; dir: number; jump: boolean; ch: number }
const ev: SimEvent[] = [];
function haz(lv: Level, v: number, ancho: number, guia: Path | null): Path | null {
  // `guia`: el plan normal, que nunca se echa del haz; así siempre hay un camino que acaba y a partir de él se quita lo que sobra
  let H: Nudo[] = [{ st: newState(lv), c: 0, par: null, dir: 0, jump: false, ch: -9 }], G: Nudo | null = guia ? H[0]! : null, fin: Nudo | null = null; const inp: Input = { dir: 0, jump: false, thr: 0 };
  for (let k = 0; k < 15 * 400 && !fin; k++) {
    const vis = new Map<number, Nudo>(), G0 = G; G = null;
    for (const n of H) {
      const st = n.st, aire = st.mode === 1, pul = st.prevJump, dirs = aire && st.commitT > T.commitTime && st.vy > -4 ? [n.dir] : n.dir ? [n.dir, 0, -n.dir] : [0, -1, 1], gd = n === G0 && k < guia!.n ? guia!.dir[k]! : 9, gj = !!guia?.jump[k], js = pul ? [aire && st.jumpT < 0.3, false] : aire && st.coyote <= 0 ? [false] : [false, true];
      for (const d of dirs) for (let z = 0; z < js.length; z++) {
        const j = js[z]!; if (z && j === js[0]) continue; const s2 = cloneState(st); inp.dir = d; inp.jump = j; ev.length = 0;
        let c = n.c + (d !== n.dir ? (d ? 12 : 0.3) + (k - n.ch < 3 ? 2.5 : 0) : 0) + (d ? 0.02 : 0) + (j && !pul ? 14 : 0) + (pul && !j && aire && st.jumpT < T.cutTime + 0.07 ? 3 : 0);
        for (let i = 0; i < TICK && !s2.dead && !s2.done; i++) { gas(lv, s2, v, inp); step(lv, s2, inp, ev); }
        if (s2.dead || (lv.duelo && s2.shield < st.shield - 0.01) /* encajar golpes del caudillo no es pereza: gasta el escudo y el haz muere */ || Math.abs(s2.x) > 24 || lv.blocks[s2.ground]?.atajo || (s2.mode === 1 && s2.vy < 0 && s2.y < lv.killY[Math.min(lv.killY.length - 1, Math.floor(s2.s / 16))]! + 11)) continue;
        if (aire && s2.jumps > st.jumps) c += 9; if (st.mode === 0 && st.ground >= 0 && s2.jumps > st.jumps) c += Math.max(0, 9 - (lv.blocks[st.ground]!.s1 - st.s)) * 0.6;
        for (const e of ev) if (e.t === 'land') { const b = lv.blocks[e.id]!; c += Math.max(0, 8 - (s2.s - b.s0)) * 0.4 + (1 - s2.support) * 12; } else if (e.t === 'graze' || e.t === 'ember') c += 14; else if (e.t === 'tilt') c += 5; else if (e.t === 'jump' && st.mode === 2) c += 26; // solo rebota si de verdad no hay otra
        if (s2.mode !== 1) c += (1 - s2.support) * 1.2;
        const key = ((((Math.round(s2.x / 0.8) + 64) * 128 + Math.round(s2.y / 1.2 + 512) % 128) * 40 + Math.round(s2.vy / 3) + 16) * 9 + s2.mode * 3 + Math.sign(Math.round(s2.commitVx / 6)) + 1) * 2 + (j ? 1 : 0) + (lv.perfil && s2.mode === 1 && s2.airT > T.m2Vuelo - 0.2 && vacios(lv).some((q) => s2.s > q[0] && s2.s < q[1] + 300) ? (Math.round(s2.vx / 5) + 8) * 1e9 : 0), o = vis.get(key);
        if (!o || c < o.c) { const q: Nudo = { st: s2, c, par: n, dir: d, jump: j, ch: d !== n.dir ? k : n.ch }; vis.set(key, q); if (s2.done && (!fin || c < fin.c)) fin = q; }
        if (d === gd && j === gj) G = o && c >= o.c ? { st: s2, c, par: n, dir: d, jump: j, ch: d !== n.dir ? k : n.ch } : vis.get(key)!;
      }
    }
    if (!vis.size) return null;
    // fuera las que se han quedado paradas: no gastan nada y llenarían el haz
    let cab = 0; for (const q of vis.values()) cab = Math.max(cab, q.st.s); if (G) cab = Math.min(cab, (G as Nudo).st.s + 60); for (const [z, q] of vis) if (q.st.s < cab - 90) vis.delete(z);
    // cupo por sitio: si no, los que aún no han saltado, más baratos, echan del haz a los que sí
    const L = [...vis.values()].sort((a, b) => a.c - b.c), cupo = new Map<number, number>(), tope = Math.max(2, Math.ceil(ancho / 16)), resto: Nudo[] = []; H = [];
    for (const n of L) { if (H.length >= ancho) break; const q = (Math.round(n.st.x / 3) + 64) * 1024 + (Math.round(n.st.y / 2 + 1024) % 256) * 2 + (n.st.mode === 1 ? 1 : 0), c = cupo.get(q) ?? 0; if (c < tope) { H.push(n); cupo.set(q, c + 1); } else resto.push(n); }
    for (let i = 0; H.length < ancho && i < resto.length; i++) H.push(resto[i]!);
    if (G && !H.includes(G)) H.push(G);
  }
  if (!fin) return null; const seq: Nudo[] = []; for (let n: Nudo | null = fin; n?.par; n = n.par) seq.push(n); seq.reverse();
  return { n: seq.length, dir: Int8Array.from(seq, (q) => q.dir), jump: Uint8Array.from(seq, (q) => +q.jump), xs: Float32Array.from(seq, (q) => q.st.x), ys: Float32Array.from(seq, (q) => q.st.y), ss: Float32Array.from(seq, (q) => q.st.s), end: fin.st };
}
/** Como en `search`: primero con la nave hinchada, para que no viva de apurar bordes; si con la de verdad ese plan no llega a meta, menos hinchada, y al final tal cual. */
export function perezoso(lv: Level, v: number, g = planLevel(lv, v), ancho = 320): Path | null {
  const o = { ...T }; let p: Path | null = null;
  for (const k of [1, 0.5, 0]) {
    Object.assign(T, { hitHalfW: o.hitHalfW + (2.5 - o.hitHalfW) * k, hitHalfL: o.hitHalfL + (5 - o.hitHalfL) * k, hitH: o.hitH + (1.5 - o.hitH) * k, cornerForgive: o.cornerForgive + (0.05 - o.cornerForgive) * k, shipHalf: o.shipHalf + (1 - o.shipHalf) * k });
    let q: Path | null; try { q = haz(lv, v, ancho, g); } finally { Object.assign(T, o); }
    if (!q) continue; p = q; const r = repite(lv, q, v); if (r.st[r.st.length - 1]!.done) return q;
  }
  return p;
}

/** Una acción obligada: I/D flecha, S salto, R salto en el botecito. `i` es el paso de 1/120 s en que se pulsa. */
export interface Accion { i: number; t: number; s: number; k: 'I' | 'D' | 'S' | 'R' }
export function acciones(r: Ruta): Accion[] {
  const out: Accion[] = []; let d = 0, j = false;
  r.in.forEach((q, i) => { const st = r.st[i]!; if (q.dir !== d) { d = q.dir; if (d) out.push({ i, t: st.t, s: st.s, k: d < 0 ? 'I' : 'D' }); } if (q.jump !== j) { j = q.jump; if (j) out.push({ i, t: st.t, s: st.s, k: st.mode === 2 ? 'R' : 'S' }); } }); return out;
}
/** Desde cada instante, segundos que se aguanta sin tocar nada antes de llevarse un golpe o morir (hasta el último apoyo, o hasta el choque). Tope, 4. */
export function quietas(lv: Level, r: Ruta, v: number): { s: number; t: number; q: number }[] {
  const out: { s: number; t: number; q: number }[] = [], inp: Input = { dir: 0, jump: false, thr: 0 };
  for (let i = 0; i < r.st.length; i += TICK) { const st = cloneState(r.st[i]!); if (st.done) break; const t0 = st.t, e0 = st.shield; let last = t0; inp.dir = 0; inp.jump = false; while (!st.dead && !st.done && st.shield >= e0 && st.t - t0 < 4) { gas(lv, st, v, inp); step(lv, st, inp); if (st.mode !== 1) last = st.t; } out.push({ s: r.st[i]!.s, t: t0, q: st.dead ? (st.dead === 1 ? st.t : last) - t0 : st.shield < e0 ? st.t - t0 : 4 }); }
  return out;
}
export interface Rato { s0: number; s1: number; dur: number }
/** Tiempo entre acciones obligadas, sin contar los respiros puestos a propósito. */
export function ritmo(lv: Level, r: Ruta, A: Accion[]): { ratos: Rato[]; dur: number; rest: number } {
  const R = respiros(lv), n = r.st.length - 1, libre = new Float64Array(n + 1); for (let i = 1; i <= n; i++) libre[i] = libre[i - 1]! + (enRespiro(R, r.st[i]!.s) ? 0 : 1 / 120);
  const c = [0, ...A.map((a) => a.i), n], ratos: Rato[] = []; for (let k = 1; k < c.length; k++) ratos.push({ s0: r.st[c[k - 1]!]!.s, s1: r.st[c[k]!]!.s, dur: libre[c[k]!]! - libre[c[k - 1]!]! });
  return { ratos, dur: libre[n]!, rest: n / 120 - libre[n]! };
}
/** Ventana, en ms, en la que aún vale pulsar el salto `a`: [antes, después]. Tope, 500 por lado. */
export function margen(lv: Level, r: Ruta, v: number, a: Accion): [number, number] | null {
  const i0 = Math.max(0, a.i - 64), inp: Input = { dir: 0, jump: false, thr: 0 };
  const vale = (off: number) => {
    const N = a.i - i0 + off; if (N < 0) return false; const st = cloneState(r.st[i0]!);
    for (let q = 0; q < N; q++) { const z = r.in[Math.min(r.in.length - 1, i0 + q)]!; inp.dir = z.dir; inp.jump = i0 + q < a.i && z.jump; gas(lv, st, v, inp); step(lv, st, inp); if (st.dead || st.done) return false; }
    if (st.mode === 1 && st.coyote <= 0) return false; const antes = st.jumps; inp.dir = r.in[Math.min(r.in.length - 1, i0 + N)]!.dir; inp.jump = true;
    for (let q = 0; q < TICK; q++) { gas(lv, st, v, inp); step(lv, st, inp); if (st.done) return true; if (st.dead) return false; }
    return st.jumps > antes && !!search(lv, st, v, 30, 40, null, undefined, inp.dir);
  };
  if (!vale(0)) return null;
  const lado = (g: 1 | -1) => { let ok = 0, no = 60; for (const z of [6, 15, 30, 60]) if (vale(g * z)) ok = z; else { no = z; break; } if (ok === 60) return 60; while (no - ok > 2) { const m = (ok + no) >> 1; if (vale(g * m)) ok = m; else no = m; } return ok; };
  return [Math.round(lado(-1) / 0.12), Math.round(lado(1) / 0.12)];
}
