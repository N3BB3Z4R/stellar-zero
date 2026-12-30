// Un piloto que ve y pulsa como una persona: lo que decide ahora sale 200 ms después, con cada pulsación a ±60 ms de lo que quería. Mira dos segundos por delante, sin plan previo, y cambia de idea si lo que va a hacer no le lleva a buen sitio. Lo usa justo.ts.
import { cerrado } from '../../../src/sim/tubo.ts'; import { blockOffset, cloneState, step, topAt } from '../../../src/sim/sim.ts'; import type { Block, Input, Level, SimEvent, State } from '../../../src/sim/types.ts';
import { gas, search, TICK, vacios, via, type Path } from '../plan.ts'; import type { Ruta } from '../medidor/base.ts'; import { nombre } from './tramos.ts';
export const RETRASO = 0.2, ERROR = 0.06;
interface Tecla { /** cuándo sale */ t: number; /** cuándo quería */ p: number; k: 'd' | 'j'; v: number }
export interface Toque { /** estado al tocar */ st: State; b: number; /** estado al despegar */ de: State; desde: number }
export interface Vuelo { fin: State; pasa: boolean; ruta: Ruta; toques: Toque[] }

export function juega(lv: Level, salida: State, v: number, rnd: () => number, fin: number, hecho: (st: State) => boolean, err = ERROR, retraso = RETRASO, sabe: Path | null = null, ancho = 34): Vuelo {
  const st = cloneState(salida), inp: Input = { dir: 0, jump: st.prevJump, thr: 0 }, ruta: Ruta = { st: [cloneState(st)], in: [] }, toques: Toque[] = [], ev: SimEvent[] = []; let vg = v, prisa = -9, hastaP = -9, mano = 0, q: Tecla[] = [], ult = -9, antes = st.mode, de = ruta.st[0]!, desde = st.ground; via.id = 0; via.fin = fin;
  /** ¿Lo que tiene pensado le sigue llevando a buen sitio? Mira lo que queda del plan, y si es menos de segundo y medio, toca pensar otra vez. */
  const vale = (): boolean => {
    if (hastaP - st.t < 1.5) return false; const f = cloneState(st), g: Input = { dir: mano as Input['dir'], jump: inp.jump, thr: 0 }; let i = 0, m = mano; const n = Math.round((hastaP - st.t) * 120);
    for (let k = 0; k < n; k++) { while (i < q.length && q[i]!.t <= f.t) { const e = q[i++]!; if (e.k === 'd') m = e.v; else g.jump = !!e.v; } g.dir = m as Input['dir']; gas(lv, f, vg, g); step(lv, f, g); if (f.done) return true; if (f.dead) return false; }
    const b = lv.blocks[f.ground]; if (f.mode === 1 || f.support < 0.99 || (b && !lv.tubos && (f.x < b.x0 + 2.5 || f.x > b.x1 - 2.5))) return false; ult = st.t; return true;
  };
  const piensa = () => {
    // lo ya decidido sale igual; el plan nuevo empieza donde cree que estará dentro de un momento
    const hasta = st.t + retraso, queda = q.filter((e) => e.p < hasta), f = cloneState(st), g: Input = { dir: mano as Input['dir'], jump: inp.jump, thr: 0 }; let m = mano, j = inp.jump, i = 0; const L = [...queda].sort((a, b) => a.p - b.p);
    for (let k = 0; k < Math.round(retraso * 120) && !f.dead && !f.done; k++) { while (i < L.length && L[i]!.p <= f.t) { const e = L[i++]!; if (e.k === 'd') m = e.v; else j = !!e.v; } g.dir = m as Input['dir']; g.jump = j; gas(lv, f, vg, g); step(lv, f, g); }
    for (; i < L.length; i++) if (L[i]!.k === 'd') m = L[i]!.v; else j = !!L[i]!.v; ult = st.t; if (f.dead || f.done) return;
    const lejos = lv.g < 26 || /* saltos de tres segundos o más */ (!!lv.tubos && cerrado(lv, f.s)) || (!!lv.perfil && vacios(lv).some((z) => f.s > z[0] - 100 && (f.s < z[1] || (f.mode === 1 && f.s < z[1] + 300)))) || !!lv.ramas?.some((z) => f.s > z.s0 - 120 && f.s < z.s1 + 60);
    if (st.t - prisa > 2) vg = v; const T = lejos ? 58 : 30, mira = (w: number) => search(lv, f, w, T, lv.tubos ? 110 : lejos ? Math.max(60, ancho) : ancho, sabe, undefined, m);
    // si a su paso no hay por dónde, mete gas, que es lo que haría cualquiera ante un hueco largo
    let p = mira(vg); if (!p) for (const w of [v + 20, v + 40]) if (w <= 110 && w > vg && (p = mira(w))) { vg = w; prisa = st.t; break; }
    p ??= search(lv, f, vg, 14, 200, sabe, undefined, m) ?? search(lv, f, vg, 6, 60, sabe, undefined, m); if (!p) return;
    hastaP = f.t + (p.n * TICK) / 120; q = queda; let d = m, s = j ? 1 : 0, ld = Math.max(0, ...queda.filter((e) => e.k === 'd').map((e) => e.t)), lj = Math.max(0, ...queda.filter((e) => e.k === 'j').map((e) => e.t));
    for (let k = 0; k < p.n; k++) { const t = f.t + (k * TICK) / 120, e = (rnd() * 2 - 1) * err; if (p.dir[k] !== d) { d = p.dir[k]!; ld = Math.max(ld + 0.02, t + e); q.push({ t: ld, p: t, k: 'd', v: d }); } if (p.jump[k] !== s) { s = p.jump[k]!; lj = Math.max(lj + 0.05, t + (s ? e : e * 0.5)); q.push({ t: lj, p: t, k: 'j', v: s }); } }
    q.sort((a, b) => a.t - b.t);
  };
  piensa(); const t0 = st.t; let pasa = false;
  while (!st.dead && !st.done && st.t - t0 < 60) {
    while (q.length && q[0]!.t <= st.t) { const e = q.shift()!; if (e.k === 'd') mano = e.v; else inp.jump = !!e.v; } inp.dir = mano as Input['dir']; gas(lv, st, vg, inp); ev.length = 0; const era = st.ground; step(lv, st, inp, ev);
    const c = cloneState(st); ruta.st.push(c); ruta.in.push({ dir: inp.dir, jump: inp.jump });
    if (st.mode === 1 && antes !== 1) { de = ruta.st[ruta.st.length - 2]!; desde = era >= 0 ? era : desde; } for (const e of ev) if (e.t === 'land') toques.push({ st: c, b: e.id, de, desde });
    const toca = (antes === 1) !== (st.mode === 1); antes = st.mode; if (hecho(st)) { pasa = true; break; } if (toca || st.t - ult > (st.mode === 1 ? 0.4 : 0.3)) { if (toca || !vale()) piensa(); }
  }
  return { fin: st, pasa: pasa || st.done, ruta, toques };
}

export interface Muerte { /** metro del que salió por última vez */ s: number; /** donde se acaba */ m: number; por: 'muro' | 'corto' | 'de lado' | 'no hay suelo' | 'se pasa' | 'aspa o ataque' | 'sin combustible'; pieza: string; /** metros que faltan */ falta: number; /** metro de la pieza */ ps: number }
/** Por qué se ha muerto: contra qué ha dado o qué suelo le ha faltado. */
export function porque(lv: Level, z: Vuelo): Muerte {
  const S = z.ruta.st, f = z.fin; let i = S.length - 1; if (f.dead === 3) return { s: f.s, m: f.s, por: 'sin combustible', pieza: '', falta: 0, ps: f.s };
  while (i > 0 && S[i]!.mode === 1) i--; const borde = S[i]!, s = Math.round(borde.s);
  if (f.dead === 1) {
    let b: Block | undefined, d = 1e9; for (const id of lv.bIndex[Math.floor(f.s / 16)] ?? []) { const q = lv.blocks[id]!, o = blockOffset(lv, f, q); if (o.gone) continue; const top = topAt(q, f.s) + o.y, bot = Math.min(q.y0, q.y1) - q.th + o.y; if (f.y > top - 0.3 || f.y + 1.2 < bot || f.s + 4 < q.s0 + o.s || f.s - 4 > q.s1 + o.s) continue; const e = Math.max(q.x0 + o.x - f.x, f.x - q.x1 - o.x); if (e < 2.2 && Math.abs(f.s - q.s0) < d) { d = Math.abs(f.s - q.s0); b = q; } }
    return b ? { s, m: Math.round(f.s), por: 'muro', pieza: b.role === 'floor' ? `canto de ${nombre(b)}` : nombre(b), falta: 0, ps: Math.round(b.s0) } : { s, m: Math.round(f.s), por: 'aspa o ataque', pieza: '', falta: 0, ps: Math.round(f.s) };
  }
  // el suelo al que iba: el primero cuya altura cruza hacia abajo; si no hay nada bajo la nave, el siguiente
  const era = borde.ground, L = lv.blocks.filter((q) => q.role === 'floor' && !q.atajo && q.s1 > borde.s && q.s0 < f.s + 260 && q.id !== era); let lado: Muerte | null = null;
  for (let k = i + 1; k < S.length; k++) { const a = S[k - 1]!, c = S[k]!; if (c.vy > 0) continue; for (const q of L) { const o = blockOffset(lv, c, q), y = topAt(q, c.s - o.s) + o.y, fijo = topAt(q, c.s); const dentro = c.s >= q.s0 && c.s <= q.s1; if (!dentro) continue; const x = Math.max(q.x0 - c.x, c.x - q.x1); if (x > 9) continue;
    if (a.y >= fijo - 0.5 && c.y < fijo - 0.5 && (o.gone || Math.abs(o.y) > 2 || c.marea?.some((h) => c.s > h.a && c.s < h.b))) { if (x < 2) return { s, m: Math.round(c.s), por: 'no hay suelo', pieza: nombre(q), falta: Math.round(Math.abs(o.y)), ps: Math.round(q.s0) }; }
    const xo = Math.max(q.x0 + o.x - c.x, c.x - q.x1 - o.x); if (!lado && a.y >= y && c.y < y && xo > -2) lado = { s, m: Math.round(c.s), por: 'de lado', pieza: nombre(q), falta: Math.round((xo + 2) * 10) / 10, ps: Math.round(q.s0) }; } }
  if (lado) return lado; if (c0(lv, f)) return { s, m: Math.round(f.s), por: 'no hay suelo', pieza: 'marea', falta: 0, ps: Math.round(f.s) };
  const sig = L.filter((q) => q.s0 > borde.s).sort((a, b) => a.s0 - b.s0)[0]; let m = f.s; if (sig) { for (let k = i + 1; k < S.length; k++) if (S[k]!.vy <= 0 && S[k]!.y < sig.y0 - 0.5) { m = S[k]!.s; break; } }
  if (sig && m > sig.s1) return { s, m: Math.round(m), por: 'se pasa', pieza: nombre(sig), falta: Math.round(m - sig.s1), ps: Math.round(sig.s0) };
  return { s, m: Math.round(m), por: 'corto', pieza: sig ? nombre(sig) : '', falta: sig ? Math.round(sig.s0 - m) : 0, ps: Math.round(sig?.s0 ?? m) };
}
const c0 = (lv: Level, f: State) => !!lv.mareas && !!f.marea?.some((h) => f.s > h.a - 40 && f.s < h.b + 80);
