import type { Level } from '../sim/types.ts';
import { topAt } from '../sim/sim.ts';
import { crestas } from './crestas.ts';

/** Poste a cada lado de un borde. `alto` dice cuánto hay que saltar: corto, un toque; largo, el salto entero. */
export interface Hito { s: number; x0: number; x1: number; y: number; alto: number; /** borde del hueco que anuncia */ hueco: number; /** ya lo dibuja la señal de cresta */ cresta: boolean; /** el primer hueco del mapa, que enseña a saltar: postes gordos */ primero: boolean }
export interface Hueco { s: number; len: number; dy: number }
/** Sitios sin ningún suelo a lo ancho. */
export function huecos(lv: Level): Hueco[] {
  const out: Hueco[] = []; let fin = 0, y = 0; for (const b of lv.blocks.filter((q) => q.role === 'floor' && !q.atajo).sort((p, q) => p.s0 - q.s0)) { if (b.s0 > fin + 1 && fin > 0) out.push({ s: fin, len: b.s0 - fin, dy: b.y0 - y }); if (b.s1 > fin) { fin = b.s1; y = b.y1; } } return out;
}
/** Con la cámara a ras de pista un hueco en llano no se ve hasta tenerlo encima: los postes, a más de dos segundos. Solo en los mapas con el manejo nuevo; tras una cresta, los de la cresta. */
export function hitos(lv: Level): Hito[] {
  if (!lv.perfil || lv.vagones) return []; const C = crestas(lv), out: Hito[] = [];
  for (const h of huecos(lv)) {
    const c = C.find((q) => h.s > q - 12 && h.s < q + 45), s = c ?? h.s, L = lv.blocks.filter((b) => b.role === 'floor' && !b.atajo && (!b.motion || b.flota) && !b.trigger && (c === undefined ? Math.abs(b.s1 - s) < 1.5 : b.s0 <= s && b.s1 >= s)); if (!L.length) continue;
    out.push({ hueco: h.s, cresta: c !== undefined, s, x0: Math.min(...L.map((b) => b.x0)), x1: Math.max(...L.map((b) => b.x1)), y: Math.min(...L.map((b) => topAt(b, Math.min(b.s1, s)))), alto: h.len < 30 && c === undefined ? 3.2 : 6.4, primero: !out.length });
  }
  return out;
}
