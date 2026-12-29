// Volver a la pista tras un choque. El arco guarda cómo ibas; aquí se decide dónde y a qué velocidad sales, para que nunca te suelte encima de una barrera o de un hueco.
import { BUCKET, cloneState, step, topAt } from '../sim/sim.ts';
import type { Input, Level, State } from '../sim/types.ts';

/** `v`, velocidad de salida en m/s; `suave`, segundos que tarda la nave en volver a tirar con todo; `libre`, segundos sin nada delante que se buscan; `atras`, metros que se puede retroceder. */
export const SALIDA = { v: 32, suave: 2.2, libre: 2.2, atras: 128 };
const quieto: Input = { dir: 0, jump: false, thr: 0 };

/** Lo que se guarda al cruzar el arco `g`: sobre la calzada, de frente y con lo justo de combustible y escudo para seguir. */
export function alCruzar(st: State, g: { s: number; y: number; x0: number; x1: number }): State {
  const c = cloneState(st), en = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  c.s = g.s; c.x = en(c.x, g.x0 + 3, g.x1 - 3); c.y = g.y; c.vx = c.vy = c.commitVx = 0; c.mode = 0; c.support = 1; c.ground = -1; c.surf = 'normal'; c.tiltT = 0; c.slip = c.turbo = c.resonant = false; c.bt = c.impact = c.airT = 0; c.chain = 0; c.pressAge = 9;
  c.v = en(c.v, 50, 70); c.thr = en(c.thr, 50, 75); c.fuel = Math.max(c.fuel, 45); c.shield = Math.max(c.shield, 1); return c;
}
/** Segundos que se aguanta desde `st` sin tocar nada, hasta `max`. Sin mejoras de La Huida: lo que ellas perdonan no cuenta como vía libre. */
export function aguanta(lv: Level, st: State, max: number): number {
  const c = cloneState(st), t0 = c.t; c.kit = undefined; c.shield = 1;
  while (!c.dead && !c.done && c.t - t0 < max) { step(lv, c, quieto); if (c.shield < 1) break; }
  return c.t - t0;
}
/** Altura de la calzada en (s, x), la más cercana a `y`. */
function suelo(lv: Level, s: number, x: number, y: number): number | null {
  let r: number | null = null;
  for (const id of lv.bIndex[Math.floor(Math.max(0, s) / BUCKET)] ?? []) { const b = lv.blocks[id]!; if (b.role !== 'floor' || b.motion || b.trigger || b.atajo || s < b.s0 || s > b.s1 || x - 1.6 < b.x0 || x + 1.6 > b.x1) continue; const h = topAt(b, s); if (r === null || Math.abs(h - y) < Math.abs(r - y)) r = h; }
  return r;
}
/** Estado con el que se vuelve desde el arco `cp`: despacio y, si hace falta, más atrás o por otro carril. Gana lo que menos te mueve de donde ibas; si nada llega a `libre`, lo que más tiempo deja. */
export function vuelta(lv: Level, cp: State): State {
  const sitios: { d: number; x: number; c: number }[] = [];
  for (let d = 0; d <= SALIDA.atras && cp.s - d > 4; d += 8) for (const x of new Set([cp.x, -12, -6, 0, 6, 12])) sitios.push({ d, x, c: d * 0.1 + Math.abs(x - cp.x) * 0.35 });
  sitios.sort((a, b) => a.c - b.c); let mejor: State | null = null, m = -1;
  for (const q of sitios) {
    const s = cp.s - q.d, y = suelo(lv, s, q.x, cp.y); if (y === null) continue;
    const c = cloneState(cp); c.s = s; c.x = q.x; c.y = y; c.v = Math.min(cp.v, SALIDA.v); c.sale = SALIDA.suave; c.marks = cp.marks.filter(([id]) => lv.blocks[id]!.s1 < s);
    const t = aguanta(lv, c, SALIDA.libre); if (t > m + 0.05) { m = t; mejor = c; } if (t >= SALIDA.libre) break;
  }
  return mejor ?? cloneState(cp);
}
