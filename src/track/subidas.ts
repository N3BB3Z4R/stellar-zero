import { topAt } from '../sim/sim.ts';
import type { Block, Level } from '../sim/types.ts';

/** Suelo que empieza más alto que lo que hay justo antes: ahí hay que saltar hacia arriba. `dh` es el escalón y `desde` los suelos de los que se viene. */
export interface Subida { b: Block; dh: number; desde: Block[] }
/** Todas las subidas de un nivel, por bloque. */
export function subidas(lv: Level): Map<number, Subida> {
  const out = new Map<number, Subida>(), atras = (2.7 * 20 * 38) / lv.g, suelo = lv.blocks.filter((b) => b.role === 'floor' && !b.atajo);
  if (lv.vagones) return out; // en el convoy los avisos van con cada vehículo
  for (const b of suelo) {
    if (b.s0 < 30) continue; let h = -1e9; const desde: Block[] = [];
    for (const q of suelo) {
      if (q === b || q.s0 >= b.s0 - 2 || q.s1 < b.s0 - atras || q.x1 < b.x0 - 3 || q.x0 > b.x1 + 3) continue; const y = topAt(q, Math.min(q.s1, b.s0)); if (y < b.y0 - 14) continue;
      desde.push(q); h = Math.max(h, y);
    }
    if (desde.length && b.y0 - h >= 0.8) out.set(b.id, { b, dh: b.y0 - h, desde });
  }
  return out;
}
