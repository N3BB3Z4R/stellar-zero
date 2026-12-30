// Pone los ataques de las oleadas sobre lo ya construido: busca la altura del suelo y recorta el trozo que tira el taladro.
import { LANE, type Builder } from './builder.ts';
import { topAt } from '../sim/sim.ts';
import { D } from '../sim/duelo.ts';
import { O } from '../sim/oleada.ts';
import type { Ataque, AtaqueDuelo, AtaqueOleada, Block } from '../sim/types.ts';

/** `s`, metros desde el cursor. Taladro: tira `len` metros del `carril` (-2 a 2). Embestida: barre los dos carriles de `lado`. Barrera: muro bajo de lado a lado, menos el carril `libre`, que ha de ser de los de fuera. */
export type Golpe = { k: 'taladro'; s: number; carril: number; len?: number } | { k: 'embestida'; s: number; lado: -1 | 1; len?: number } | { k: 'barrera'; s: number; libre?: -2 | 2 } | Gesto;
/** Los del duelo. Zarpazo: barra de lado a lado, baja (se salta) o `alta` (se pasa por debajo). Lluvia: una bomba en cada carril de `carriles`, a `paso` metros una de otra. Pisotón: cae en `s` y la onda viene hacia la nave. */
export type Gesto = { k: 'zarpazo'; s: number; alta?: boolean } | { k: 'lluvia'; s: number; carriles: number[]; paso?: number } | { k: 'pisoton'; s: number };
export interface Encargo { s: number; g: Golpe; asalto?: number }

export function monta(b: Builder, pedidos: Encargo[]): Ataque[] {
  return pedidos.map(({ s, g, asalto }) => ({ s: s + g.s, g, asalto })).sort((p, q) => p.s - q.s).map(({ s, g, asalto = 0 }, id) => {
    if (g.k === 'zarpazo' || g.k === 'lluvia' || g.k === 'pisoton') return gesto(b, s, g, asalto, id); const m = LANE / 2, borde = 16, [x0, x1, len] = g.k === 'taladro' ? [g.carril * LANE - m, g.carril * LANE + m, g.len ?? 50] : g.k === 'embestida' ? (g.lado < 0 ? [-borde, -m, g.len ?? 40] : [m, borde, g.len ?? 40]) : (g.libre ?? 2) > 0 ? [-borde, LANE + m, 1.6] : [-LANE - m, borde, 1.6];
    const F = b.blocks.filter((q) => q.role === 'floor' && !q.atajo && !q.motion && !q.trigger && q.s0 < s + len && q.s1 > s && q.x0 < x1 - 0.5 && q.x1 > x0 + 0.5); if (!F.length) throw new Error(`${b.meta.id}: ${g.k} sin suelo en el m ${s}`);
    const y = Math.max(...F.map((q) => topAt(q, Math.max(s, q.s0)))), lado = g.k === 'embestida' ? g.lado : g.k === 'taladro' ? (g.carril > 0 ? 1 : -1) : (g.libre ?? 2) > 0 ? -1 : 1, a: AtaqueOleada = { id, k: g.k, s0: s, s1: s + len, x0, x1, y, lado };
    if (g.k === 'taladro') a.bloques = F.map((q) => corta(b, q, a)); return a;
  });
}
function gesto(b: Builder, s: number, g: Gesto, asalto: number, id: number): AtaqueDuelo {
  const F = b.blocks.find((q) => q.role === 'floor' && !q.atajo && !q.motion && !q.trigger && q.s0 <= s && q.s1 > s); if (!F) throw new Error(`${b.meta.id}: ${g.k} sin suelo en el m ${s}`);
  const o = { id, asalto, x0: -16, x1: 16, y: topAt(F, s), lado: (asalto % 2 ? -1 : 1) as -1 | 1 }; if (g.k === 'zarpazo') return { ...o, k: g.k, s0: s, s1: s + 1.2, ...(g.alta ? { alta: true } : null) };
  if (g.k === 'pisoton') return { ...o, k: g.k, s0: s - D.onda.corre, s1: s }; const p = g.paso ?? 45; return { ...o, k: g.k, s0: s, s1: s + p * (g.carriles.length - 1), bombas: g.carriles.map((c, i) => [s + p * i, c * LANE]) };
}
/** Parte un suelo en trozos y deja suelto el que cae; devuelve su número. */
function corta(b: Builder, q: Block, a: Ataque): number {
  const o = { ...q }, s0 = Math.max(o.s0, a.s0), s1 = Math.min(o.s1, a.s1), x0 = a.x0 - o.x0 < 2 ? o.x0 : a.x0, x1 = o.x1 - a.x1 < 2 ? o.x1 : a.x1, trozo = (p: Partial<Block>) => { const n = { ...o, ...p }; n.y0 = topAt(o, n.s0); n.y1 = topAt(o, n.s1); return n; }, mas = (p: Partial<Block>) => { b.blocks.push({ ...trozo(p), id: b.blocks.length }); };
  Object.assign(q, trozo({ s0, s1, x0, x1 }), { trigger: { type: 'collapse', delay: O.aviso.taladro, ataque: a.id } });
  if (s0 - o.s0 > 0.01) mas({ s1: s0 }); if (o.s1 - s1 > 0.01) mas({ s0: s1 }); if (x0 > o.x0) mas({ s0, s1, x1: x0 }); if (x1 < o.x1) mas({ s0, s1, x0: x1 }); return q.id;
}
