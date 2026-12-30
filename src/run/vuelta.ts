// Volver a la pista tras un choque. El arco guarda cómo ibas; aquí se decide dónde y a qué velocidad sales, para que nunca te suelte encima de una barrera o de un hueco.
import { blockOffset, BUCKET, cloneState, step, topAt } from '../sim/sim.ts';
import { calma } from '../sim/oleada.ts';
import { T } from '../sim/tuning.ts'; import { alza } from '../sim/crater.ts';
import type { Block, Input, Level, State } from '../sim/types.ts';

/** `v`, velocidad de salida en m/s; `suave`, segundos que tarda la nave en volver a tirar con todo; `libre`, segundos de calzada sin nada delante que se buscan; `atras`, metros que se puede retroceder; `lado`, lo que pesa cada metro que quede de lado hasta la siguiente plataforma. */
export const SALIDA = { v: 32, suave: 2.2, libre: 2.2, atras: 160, lado: 0.45 };
const quieto: Input = { dir: 0, jump: false, thr: 0 };

/** Lo que se guarda al cruzar el arco `g`: sobre la calzada, de frente y con lo justo de combustible y escudo para seguir. */
export function alCruzar(st: State, g: { s: number; y: number; x0: number; x1: number }, /** gas máximo que se conserva */ tope = 75): State {
  const c = cloneState(st), en = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  c.s = g.s; c.x = en(c.x, g.x0 + 3, g.x1 - 3); c.y = g.y; c.vx = c.vy = c.commitVx = 0; c.mode = 0; c.support = 1; c.ground = -1; c.surf = 'normal'; c.tiltT = 0; c.slip = c.turbo = c.resonant = false; c.bt = c.impact = c.airT = 0; c.chain = 0; c.pressAge = 9; c.crater = c.vaiven = undefined;
  c.v = en(c.v, 50, 70); c.thr = en(c.thr, 50, tope); c.fuel = Math.max(c.fuel, 45); c.shield = Math.max(c.shield, T.solo); return c;
}
/** Segundos que se aguanta desde `st` sin tocar nada, hasta `max`. Sin mejoras de La Huida: lo que ellas perdonan no cuenta como vía libre. */
export function aguanta(lv: Level, st: State, max: number): number {
  const c = cloneState(st), t0 = c.t; c.kit = undefined; c.shield = T.shield; c.calma = 0; c.grazeCd = 0;
  while (!c.dead && !c.done && c.t - t0 < max) { step(lv, c, quieto); if (c.shield < T.shield) break; }
  return c.t - t0;
}
/** Altura de la calzada en (s, x), la más cercana a `y`. */
function suelo(lv: Level, s: number, x: number, y: number): number | null {
  let r: number | null = null;
  for (const id of lv.bIndex[Math.floor(Math.max(0, s) / BUCKET)] ?? []) { const b = lv.blocks[id]!; if (b.role !== 'floor' || b.motion || b.trigger || b.atajo || b.rama !== undefined || b.hoja || s < b.s0 || s > b.s1 || x - 1.6 < b.x0 || x + 1.6 > b.x1) continue; const h = topAt(b, s) + alza(lv, b, s, x); if (r === null || Math.abs(h - y) < Math.abs(r - y)) r = h; }
  return r;
}
/** Lo que hay delante saliendo desde `st` sin tocar nada: `t`, segundos hasta el primer tropiezo, como mucho `max`; si es un hueco, el tiempo de caída no cuenta: ahí ya no se puede hacer nada, y con él salían carrerillas de 50 m, cortas para alcanzar una placa que está arriba. `s`, el metro del borde, o -1. */
export function delante(lv: Level, st: State, max: number): { t: number; s: number } {
  const c = cloneState(st), t0 = c.t; c.kit = undefined; c.shield = T.shield; c.calma = 0; c.grazeCd = 0; let t = 0, s = c.s;
  while (!c.dead && !c.done && t < max) { step(lv, c, quieto); if (c.shield < T.shield) return { t: c.t - t0, s: -1 }; if (c.mode !== 1) { t = c.t - t0; s = c.s; } else if (c.t - t0 > max + 3) break; }
  return c.dead === 2 ? { t, s } : { t: c.dead ? c.t - t0 : max, s: -1 };
}
/** Metros de lado desde `x` hasta el primer suelo que hay pasado el borde `s`. */
function deLado(lv: Level, s: number, x: number): number {
  let s0 = 1e9, r = 0; for (const b of lv.blocks) if (b.role === 'floor' && !b.atajo && b.rama === undefined && !b.hoja && b.s0 > s - 2 && b.s0 < s + 160) { if (b.s0 > s0 + 24) continue; const l = Math.max(0, b.x0 + 2 - x, x - b.x1 + 2); if (b.s0 < s0 - 24) { s0 = b.s0; r = l; } else { s0 = Math.min(s0, b.s0); r = Math.min(r, l); } }
  return r;
}
/** Salidas con más brío, de menos a más: `v`, a cuánto se sale; `suave`, lo que tarda en volver el empuje entero. Para cuando lo de delante es un hueco y con la tranquila se llega justo: ahí falta carrerilla, no tiempo. */
const BRIO = [{ v: 32, suave: 1.2 }, { v: 32, suave: 0.5 }, { v: 42, suave: 0.5 }, { v: 52, suave: 0.2 }], /** segundos de margen que se dan por buenos para pulsar el salto, y los que hay que tener como poco hasta el borde */ HOLGURA = 0.4, HASTA = 1.25;
/** Margen del primer salto saliendo desde `st` hacia el borde `borde`: segundos seguidos en los que se puede pulsar y caer en la otra orilla, yendo hacia ella desde que da tiempo a reaccionar; con `tope` ya no se busca más. `t`, lo que se tarda en llegar al borde. A trozos: son miles de pasos de simulación. */
function* margenPoco(lv: Level, st: State, borde: number, tope = HOLGURA): Generator<void, { m: number; t: number }> {
  let s0 = 1e9; const L: Block[] = []; for (const b of lv.blocks) if (b.role === 'floor' && !b.atajo && b.rama === undefined && !b.hoja && b.s0 > borde - 2 && b.s0 < borde + 160) { L.push(b); s0 = Math.min(s0, b.s0); }
  const orilla = L.filter((b) => b.s0 < s0 + 24), c = cloneState(st), fotos: State[] = []; c.kit = undefined; let t = 0;
  const hacia = (q: State): number => { let m = 1e9, d = 0; for (const b of orilla) { const x = blockOffset(lv, q, b).x, k = (b.x0 + b.x1) / 2 + x, lo = Math.min(k, b.x0 + x + 3), hi = Math.max(k, b.x1 + x - 3), e = Math.max(0, lo - q.x, q.x - hi); if (e < m) { m = e; d = e < 0.4 ? 0 : Math.sign(k - q.x); } } return d; };
  /** Ya va por debajo de todo lo que hay delante: no hace falta verla caer hasta el fondo. */ const perdida = (q: State): boolean => L.every((b) => q.y < Math.min(b.y0, b.y1) + blockOffset(lv, q, b).y - 8);
  for (let k = 0; k < 1200 && !c.dead && !c.done && c.s < borde + c.v * 0.1; k++) { const va = c.t - st.t > 0.35; if (va && k % 6 === 0) fotos.push(cloneState(c)); if (c.mode !== 1) t = c.t - st.t; step(lv, c, { dir: va ? hacia(c) : 0, jump: false, thr: 0 }); }
  yield; let seguidos = 0, m = 0;
  for (let n = fotos.length - 1; n >= 0 && m < tope; n--) { const f = fotos[n]!; if (f.t - st.t < t - 0.75) break; const llega = (dir: number): boolean => { const q = cloneState(f); let aire = false; for (let i = 0; i < 480 && !q.dead && !q.done; i++) { step(lv, q, { dir, jump: i < 2 || q.vy > 0, thr: 0 }); if (q.mode === 1) { aire = true; if (q.vy < 0 && i % 8 === 0 && perdida(q)) break; } else if (aire) return true; } return false; };
    const d = hacia(f); seguidos = llega(d) || (d !== 0 && llega(0)) || (d !== 1 && llega(1)) || (d !== -1 && llega(-1)) ? seguidos + 0.05 : 0; m = Math.max(m, seguidos); yield; }
  return { m, t };
}
const entero = <R>(g: Generator<void, R>): R => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
export const margen = (lv: Level, st: State, borde: number, tope = HOLGURA): { m: number; t: number } => entero(margenPoco(lv, st, borde, tope));
/** Estado con el que se vuelve desde el arco `cp`: despacio y, si hace falta, más atrás o por otro carril. Gana lo que menos te mueve de donde ibas y, si lo siguiente es un salto, lo que mejor mira a donde se cae; si nada llega a `libre`, lo que más tiempo deja. `t`, la hora a la que se sale: el reloj no se para al caerse, y lo que se mueve a compás ya va por ahí. */
export const vuelta = (lv: Level, cp: State, t0 = cp.t): State => entero(vueltaPoco(lv, cp, t0));
/** Lo mismo, a trozos: el juego lo va calculando mientras dura la caída, para que volver no dé un tirón. */
export function* vueltaPoco(lv: Level, cp: State, t0 = cp.t): Generator<void, State> {
  const sitios: { d: number; x: number; c: number }[] = [];
  for (let d = 0; d <= SALIDA.atras && cp.s - d > 4; d += 8) for (const x of new Set([cp.x, -12, -6, 0, 6, 12])) sitios.push({ d, x, c: d * 0.1 + Math.abs(x - cp.x) * 0.35 });
  sitios.sort((a, b) => a.c - b.c); let mejor: State | null = null, nota = -1, bien = 1e9;
  for (const q of sitios) {
    if (q.c >= bien) break; const s = cp.s - q.d, y = suelo(lv, s, q.x, cp.y); if (y === null) continue;
    const c = cloneState(cp); c.t = t0; c.s = s; c.x = q.x; c.y = y; c.ramas = undefined; c.v = Math.min(cp.v, SALIDA.v); c.sale = SALIDA.suave; c.marks = cp.marks.filter(([id]) => lv.blocks[id]!.s1 < s); calma(lv, c);
    const a = delante(lv, c, SALIDA.libre + 0.6), lado = a.s < 0 ? 0 : deLado(lv, a.s, q.x) * SALIDA.lado;
    if (a.t >= SALIDA.libre) { if (q.c + lado < bien) { bien = q.c + lado; mejor = c; } } else if (bien === 1e9 && a.t - lado * 0.03 > nota + 0.05) { nota = a.t - lado * 0.03; mejor = c; }
    yield;
  }
  if (!mejor) { mejor = cloneState(cp); mejor.t = t0; return mejor; }
  const a = delante(lv, mejor, SALIDA.libre + 0.8); if (a.s < 0) return mejor;
  let m = (yield* margenPoco(lv, mejor, a.s)).m; for (const q of BRIO) { if (m >= HOLGURA) break; const c = cloneState(mejor); c.v = Math.min(cp.v, q.v); c.sale = q.suave; const e = delante(lv, c, SALIDA.libre + 0.8); if (e.s < 0 || e.t < HASTA) continue; /* a otro ritmo se cruza con otra cosa */ const n = yield* margenPoco(lv, c, e.s); if (n.t >= HASTA && n.m > m + 0.01) { m = n.m; mejor = c; } }
  return mejor;
}
