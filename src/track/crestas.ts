import type { Block, Level } from '../sim/types.ts';

/** Metros en los que la pista se curva hacia abajo más de lo que la gravedad sujeta: a `v` m/s la nave despega sola. Solo en los mapas con el manejo nuevo. */
export function crestas(lv: Level, v = 105): number[] {
  const P = lv.perfil, out: number[] = []; if (!P) return out; const lim = -lv.g / (v * v);
  for (let i = 1; i < P.kv.length && i * 4 < lv.length; i++) if (P.kv[i]! < lim && P.kv[i - 1]! >= lim && (!out.length || i * 4 - out[out.length - 1]! > 60)) out.push(i * 4);
  return out;
}
/** Hacia dónde sigue el suelo tras la cresta `s`: `d`, −1 izquierda, 1 derecha, 0 de frente; `x`, el centro de la losa donde se cae. Compara la orilla de donde se despega con la primera losa al otro lado del hueco. */
export function caeA(lv: Level, s: number): { d: -1 | 0 | 1; x: number } {
  const en = (q: number) => lv.blocks.filter((b) => b.role === 'floor' && !b.atajo && b.s0 <= q && b.s1 > q), med = (L: Block[]) => (Math.min(...L.map((b) => b.x0)) + Math.max(...L.map((b) => b.x1))) / 2;
  let q = s + 2, a = en(q); if (!a.length) a = en(s - 4);
  for (let n = en(q); n.length && q < s + 140; n = en(q)) { a = n; q += 4; }
  while (q < s + 260 && !en(q).length) q += 4;
  const b = en(q + 2); if (!a.length || !b.length) return { d: 0, x: 0 }; const x = med(b), d = x - med(a); return { d: Math.abs(d) < 4 ? 0 : d < 0 ? -1 : 1, x };
}
