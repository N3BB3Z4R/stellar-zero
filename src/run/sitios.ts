// Dónde cabe una puerta de La Huida: sitio llano, ancho y a la vista, sin nada que esquivar. Sin three, para probarlo en la consola.
import type { Block, Level } from '../sim/types.ts';
/** Metros limpios antes y después de una puerta: los que se querrían y los que bastan (los carteles van por encima de todo y se leen desde más lejos). */
export const LIMPIO = [[110, 60], [70, 40], [55, 32]] as const;
/** La primera puerta de la partida tiene que salir pronto: se conforma con tres carriles y algo menos de hueco. */ const JUSTO = [[45, 28]] as const;
export interface Sitio { s: number; /** centro y bordes del suelo */ x: number; x0: number; x1: number; y: number }
type Curva = { at(s: number, x: number, y: number, o: Float64Array | number[], f?: boolean): unknown };
const CARRIL = 6, C = [-2, -1, 0, 1, 2], alto = (b: Block, s: number) => b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / Math.max(0.01, b.s1 - b.s0), toca = (a: number, b: number, p: number, q: number) => a < q && b > p;
/** ¿Cabe una puerta en `s`? `arcos`, los metros de los pórticos. */
export function cabe(lv: Level, cu: Curva, arcos: readonly number[], s: number, [antes, despues]: readonly [number, number] = LIMPIO[2], carriles = 4): Sitio | null {
  const a = s - antes, b = s + despues; if (a < 40 || b > lv.length - 140) return null;
  if (arcos.some((q) => Math.abs(q - s) < 40) || lv.atajos.some((q) => toca(a, b, q.s0 - 30, q.s1 + 30)) || lv.sprints.some((q) => q.e > s - 30 && q.e < s + 130) || lv.oleadas?.some((q) => toca(a, b, q.s0 - 250, q.s1 + 40)) || lv.claros?.some(([p, q]) => toca(s - 20, s + 20, p, q)) || lv.blades.some((q) => q.s > a && q.s < b) || lv.winds.some((q) => toca(a, b, q.s0, q.s1)) || (lv.lomo && toca(a, b, lv.lomo[0], lv.lomo[1]))) return null;
  // se ve entera desde dos segundos antes: sin curva ni cresta por medio
  const o = new Float64Array(12); cu.at(s, 0, 0, o, true); const fx = o[9]!, fy = o[10]!, fz = o[11]!; for (let q = Math.max(0, s - 190); q < s + 30; q += 10) { cu.at(q, 0, 0, o, true); if (o[9]! * fx + o[10]! * fy + o[11]! * fz < 0.945 || (q < s && o[10]! - fy > 0.09)) return null; }
  const ids = new Set<number>(); for (let k = Math.floor(a / 16); k <= Math.floor(b / 16); k++) for (const i of lv.bIndex[k] ?? []) ids.add(i); const l = [...ids].map((i) => lv.blocks[i]!).filter((q) => toca(a, b, q.s0, q.s1)); if (l.some((q) => q.motion || q.trigger || q.role !== 'floor')) return null;
  let va = C, y = 0; for (let q = a; q <= b; q += 4) { const h = C.map((c) => Math.max(-1e9, ...l.filter((z) => z.s0 <= q + 0.01 && z.s1 >= q - 0.01 && z.x0 <= c * CARRIL && z.x1 >= c * CARRIL).map((z) => alto(z, q)))), m = [...h].sort((p, r) => p - r)[2]!; if (m < -1e8 || h.some((z) => z > m + 0.5)) return null; va = va.filter((c) => Math.abs(h[c + 2]! - m) < 0.5); if (va.length < carriles || va[va.length - 1]! - va[0]! !== va.length - 1) return null; if (Math.abs(q - s) < 2.1) y = m; }
  const x0 = va[0]! * CARRIL - 3, x1 = va[va.length - 1]! * CARRIL + 3; return { s, x: (x0 + x1) / 2, x0, x1, y };
}
/** El sitio más cercano a `quiere` entre dos metros, o null. */
export function busca(lv: Level, cu: Curva, arcos: readonly number[], desde: number, hasta: number, quiere: number, pronto = false): Sitio | null { let r: Sitio | null = null; for (const m of pronto ? JUSTO : LIMPIO) { if (r) break; for (let s = Math.ceil(desde / 6) * 6; s <= hasta; s += 6) { if (r && Math.abs(r.s - quiere) <= Math.abs(s - quiere)) continue; r = cabe(lv, cu, arcos, s, m, pronto ? 3 : 4) ?? r; } } return r; }
/** Las puertas de un mapa: las puestas a mano (`Kit.puerta`) o una hacia la mitad. En el primer mapa de la partida, antes una temprana. Devuelve también cuál es la temprana. */
export function puertasDe(lv: Level, cu: Curva, arcos: readonly number[], azar: number, primero: boolean): (Sitio & { armas: boolean })[] {
  const out: (Sitio & { armas: boolean })[] = [], L = lv.length; if (primero) { const q = busca(lv, cu, arcos, 230, 1650, 420, true); if (q) out.push({ ...q, armas: true }); }
  if (lv.puertas) { for (const s of lv.puertas) { const q = cabe(lv, cu, [], s) ?? busca(lv, cu, arcos, s - 60, s + 60, s); if (q && !out.some((z) => Math.abs(z.s - q.s) < 400)) out.push({ ...q, armas: false }); } return out; }
  const q = busca(lv, cu, arcos, Math.max(L * 0.08, out.length ? out[0]!.s + 500 : 0), L * 0.94, L * (0.38 + 0.18 * azar)); if (q) out.push({ ...q, armas: false }); return out;
}
