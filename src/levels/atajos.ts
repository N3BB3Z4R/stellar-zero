// Atajos: una rampa lanza la nave a una ruta alta más rápida, y quien falla cae a la calzada. Se piden con Kit.atajo() y se montan
// en build(), cuando ya se sabe qué hay debajo. Medir cada uno con tools/bot/atajos.ts: ahorro, acierto y qué pasa al fallar.
import type { Builder, Opts } from './builder.ts';
import { topAt } from '../sim/sim.ts';
import type { Block } from '../sim/types.ts';

/** trampolin: lanza solo a una pista larga · islas: saltos en diagonal a compás · catapulta: hay que saltar en el labio y se vuela muy lejos
 *  afondo: la rampa no impulsa, hay que traer `v` · cornisa: tira estrecha que se cae detrás de ti · placas: una placa que suena te devuelve hacia arriba; solo quien pulsa en lo alto del botecito llega a la pista de encima */
export type Clase = 'trampolin' | 'islas' | 'catapulta' | 'afondo' | 'cornisa' | 'placas';
/** `ds`: metros desde el cursor · `xs`: eje de cada pieza alta, en metros · `w`, `len`, `gap`: ancho, largo y hueco de las piezas · `sol`: metros que se solapan dos cornisas al cambiar de lado · `cae`: segundos que aguantan · `adel`: metros de margen para quien salta pronto · `cel`: en qué piezas hay celda */
export interface Traza extends Opts { ds?: number; xs?: number[]; len?: number | number[]; gap?: number; v?: number; h?: number; m?: number; cel?: number[]; pad?: number; dy?: number; sube?: number; sol?: number; adel?: number; cae?: number }
export interface Pedido { clase: Clase; s: number; x: number; o: Traza }

/** Altura de la ruta alta sobre la calzada: caben debajo un rebote encadenado y la cámara de quien salta. */
export const alto = (g: number) => 7.6 + 112.5 / g;
/** Metros que se vuelan al salir a `v` y `vy` hasta caer `dh` más arriba, con el gas puesto en `gas`. */
export function vuela(g: number, v: number, vy: number, dh: number, gas = 60) { const t = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * dh))) / g; let d = 0; for (let q = 0; q < t; q += 1 / 120) { d += v / 120; v = v > gas ? Math.max(gas, v - (v > 80 ? 12 : 34) / 120) : Math.min(gas, v + 40 / 120); } return d; }

class Ruta {
  b: Builder; g: number; id: number; s: number; y: number; y0: number; s0: number; k = 0; e = 0; h = 0; m = 0; x: number; p: Block[] = [];
  constructor(b: Builder, q: Pedido) {
    this.b = b; this.g = b.meta.g; this.id = b.atajos.length + 1; this.s = this.s0 = q.s; this.x = q.x;
    const f = b.blocks.find((z) => z.role === 'floor' && !z.motion && !z.trigger && !z.atajo && z.s0 <= q.s + 0.1 && z.s1 > q.s + 1 && z.x0 <= q.x && z.x1 >= q.x); if (!f) throw new Error(`${b.meta.id}: el atajo de ${q.s} m no tiene calzada`); this.y = this.y0 = topAt(f, q.s);
  }
  /** Pieza de la ruta alta en el cursor. */
  pieza(len: number, x: number, o: Opts = {}, ds = 0) { const c = this.b.put(0, len, 0, 0, { w: 9, th: 0.25, surf: 'impulso', ...o, y: this.y }); c.s0 = this.s + ds; c.s1 = this.s + len; const w = c.x1 - c.x0; c.x0 = x - w / 2; c.x1 = x + w / 2; c.lvl = 3; c.atajo = this.id; this.s += len; this.y = c.y1; this.p.push(c); return c; }
  vacio(len: number, y = this.y) { this.s += len; this.y = y; }
  celda(c: Block, k = 0.5) { const s = c.s0 + (c.s1 - c.s0) * k; this.b.cells.push({ id: this.b.cells.length, s, x: (c.x0 + c.x1) / 2, y: topAt(c, s) + 1, risky: true }); }
  /** Plancha, arranque suave y cuesta: al perder el apoyo la nave sale con vy = pendiente · velocidad. */
  rampa(o: Traza, surf: Opts['surf'] = 'impulso') {
    const h = (this.h = o.h ?? 7.5), m = (this.m = o.m ?? 0.25), w = 8; this.y += 0.34; this.pieza(o.pad ?? 34, this.x, { w, surf, th: 0.8 }); const a = 14 * m * 0.45; this.k = this.s;
    this.pieza(14, this.x, { w, surf, up: a, th: 0.9 }); this.pieza((h - 0.34 - a) / m, this.x, { w, surf, up: h - 0.34 - a, th: 0.9 + a }); this.e = this.s;
  }
  fin(clase: string, v: number) { this.b.atajos.push({ id: this.id, clase, s0: this.s0, k: this.k, e: this.e, s1: this.s, x: this.x, y: this.y0, v, fin: this.p[this.p.length - 1]!.id }); }
}

/** Monta un atajo pedido desde el trazado. */
export function montar(b: Builder, q: Pedido) {
  const r = new Ruta(b, q), { o } = q, g = r.g, K = 38 / g, A = r.y0 + alto(g) + (o.dy ?? 0), V = 100, xs = o.xs ?? [q.x], cel = new Set(o.cel ?? [0, xs.length - 1]), pz = (extra: Opts = {}): Opts => ({ w: o.w, surf: o.surf ?? 'impulso', trigger: o.trigger, motion: o.motion, ...extra }), limpia = (z: Opts) => Object.fromEntries(Object.entries(z).filter(([, v]) => v !== undefined)) as Opts;
  let v = 0; const largo = (i: number, d: number) => (Array.isArray(o.len) ? o.len[i] ?? d : o.len ?? d);
  if (q.clase === 'trampolin') {
    r.rampa(o); r.vacio(vuela(g, V, r.m * V, A - r.y) - 40, A);
    xs.forEach((x, i) => { if (i) r.vacio(o.gap ?? 40 * K, r.y + (o.sube ?? 0)); const c = r.pieza(largo(i, 166), x, limpia(pz({ w: o.w ?? 10 }))); if (cel.has(i)) { r.celda(c, 0.42); } });
  } else if (q.clase === 'islas') {
    r.rampa(o); r.vacio(vuela(g, V, r.m * V, A - r.y) - 40, A);
    xs.forEach((x, i) => { if (i) r.vacio(o.gap ?? 48 * K, r.y + (o.sube ?? 0)); const c = r.pieza(largo(i, 40 + 32 * K + (i ? 0 : 30)), x, limpia(pz())); if (cel.has(i)) r.celda(c, i ? 0.55 : 0.7); });
  } else if (q.clase === 'catapulta') {
    r.rampa({ h: 8.4, m: 0.32, ...o }); const vy = r.m * V + 15, d0 = vuela(g, V, vy, A - r.y), d1 = vuela(g, V, vy, A - r.y, 110), L = d1 - d0 + 16 + (o.adel ?? 38); r.vacio(d0 - (o.adel ?? 38), A); // empieza pasado el punto al que llega quien no salta: ese cae limpio por debajo, sin dar con el canto
    xs.forEach((x, i) => { if (i) r.vacio(o.gap ?? 48 * K, r.y + (o.sube ?? 0)); const c = r.pieza(largo(i, i ? 80 : L), x, limpia(pz({ w: o.w ?? 8 }))); if (cel.has(i)) { r.celda(c, 0.35); r.celda(c, 0.8); } });
  } else if (q.clase === 'afondo') {
    v = o.v ?? 92; r.rampa(o, 'normal'); r.vacio(vuela(g, v, r.m * v + 15, A - r.y, v) - (o.adel ?? 24), A);
    xs.forEach((x, i) => { if (i) r.vacio(o.gap ?? 48 * K, r.y + (o.sube ?? 0)); const c = r.pieza(largo(i, 170), x, limpia(pz())); if (cel.has(i)) { r.celda(c, 0.3); r.celda(c, 0.7); } });
  } else if (q.clase === 'cornisa') {
    r.rampa(o); r.vacio(vuela(g, V, r.m * V, A - r.y) - 40, A); const w = o.w ?? 6.5, seg = largo(0, 46), cae = (d: number): Opts => ({ surf: 'impulso', trigger: { type: 'collapse', delay: d } }), aguanta = o.cae ?? 0.5;
    r.pieza(90, xs[0]!, { w: 9, ...cae(0.8) }); xs.slice(1).forEach((x, i) => { const c = r.pieza(seg, x, { w, ...cae(aguanta) }, x === xs[i] ? 0 : -(o.sol ?? 18)); if (cel.has(i + 1)) r.celda(c, 0.6); });
  } else {
    r.rampa(o); const vy = r.m * V, d = vuela(g, V, vy, A - r.y), cae = Math.sqrt(vy * vy - 2 * g * (A - r.y)), bota = 0.84 * cae, h = (bota * bota) / 2 / g, sube = o.sube ?? 6, v1 = 84; r.vacio(d - 34, A); r.pieza(largo(0, 60), xs[0]!, { surf: 'resonante', w: 11 });
    // desde lo alto del rebote, con un salto bien pulsado, hasta la pista de encima
    r.vacio(34 + (v1 * bota) / g + vuela(g, v1 - (12 * bota) / g, 15 + 0.5 * cae, sube - h) - (o.adel ?? 42) - (r.s - r.p[r.p.length - 1]!.s0), A + sube); xs.slice(1).forEach((x, i) => { if (i) r.vacio(o.gap ?? 48 * K); const c = r.pieza(largo(i + 1, 150), x, limpia(pz())); r.celda(c, 0.35); r.celda(c, 0.75); });
  }
  r.fin(q.clase, v);
}
