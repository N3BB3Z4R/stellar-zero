// El bucle del duelo: si al decidir le faltan golpes, la nave cruza la cortina y al otro lado vuelve a empezar la fase 2 con lo que ya le ha quitado. Nada se para: se conservan lado, altura sobre el suelo, velocidades, turbo, escudo y reloj; se olvida solo lo que hay de `desde` en adelante.
import { topAt } from './sim.ts'; import { alza } from './crater.ts'; import { sitio, esDuelo } from './duelo.ts'; import type { Block, Level, SimEvent, State } from './types.ts';

const W = 14.5, quieto = (b: Block) => b.role === 'floor' && !b.trigger && !b.motion && !b.atajo && b.vagon === undefined && b.rama === undefined && b.hoja === undefined && b.crater === undefined && b.surf !== 'brasa' && b.surf !== 'resonante';
/** Altura del suelo entero, de borde a borde y sin nada encima, en el metro `s`; null, no lo hay. */
function llano(B: Block[], s: number): number | null {
  const F: Block[] = []; for (const b of B) if (s >= b.s0 - 2 && s <= b.s1 + 2 && b.x1 > -W && b.x0 < W) { if (quieto(b)) { if (s >= b.s0 && s <= b.s1) F.push(b); } else if (b.role !== 'roof') return null; }
  F.sort((a, b) => a.x0 - b.x0); let x = -W, y: number | null = null; for (const b of F) { const h = topAt(b, s); if (y !== null && Math.abs(h - y) > 0.3) return null; y = h; if (b.x0 > x + 0.05) return null; x = Math.max(x, b.x1); } return x >= W ? y : null;
}
/** Dónde vuelve a entrar la nave, [metro, altura, metros de suelo entero que tiene delante]: cerca del principio de la fase 2, con toda la 1 atrás, la primera arma a 200 m o más y el primer golpe a 300. El primer metro con 110 de suelo entero; si no lo hay, el que más tenga. Si ni así se juntan 60 (Machete, en 10-3), se busca más atrás, desde donde cayó el último golpe de la fase 1, que ya pasó: el núcleo que quede ahí, si no se cogió, vuelve a estar. */
export function entrada(lv: Level): [number, number, number] {
  const d = lv.duelo!, f = d.fases[1]!, A = 260, B = lv.blocks.filter((b) => b.s1 > f - A - 5 && b.s0 < f + 560), n = 800, H = Array.from({ length: n }, (_, i) => llano(B, f - A + i)), L = new Array<number>(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) L[i] = H[i] === null ? 0 : i + 1 < n && H[i + 1] !== null && Math.abs(H[i + 1]! - H[i]!) < 0.5 ? L[i + 1]! + 1 : 1;
  const G = lv.oleadas ?? [], a1 = Math.min(...d.armas.filter((a) => a.s >= f).map((a) => a.s)), g1 = Math.min(...G.filter((a) => a.s0 >= f).map((a) => (esDuelo(a) ? Math.min(a.s0, sitio(a)) : a.s0))), arma = Math.max(0, ...d.armas.filter((a) => a.s < f).map((a) => a.s + 6)), golpe = (k: 's0' | 's1') => Math.max(0, ...G.filter((a) => a.s0 < f).map((a) => a[k] + 4));
  let m = -1; const busca = (i0: number, i1: number, tras: number) => { for (let i = i0; i <= i1; i++) { const s = f - A + i; if (!L[i] || s < tras || a1 - s < 200 || g1 - s < 300) continue; if (m < 0 || L[i]! > L[m]!) m = i; if (L[i]! >= 110) { m = i; return; } } };
  busca(A - 85, A + 150, Math.max(arma, golpe('s1'))); if (m < 0 || L[m]! < 60) busca(0, A - 85, golpe('s0'));
  if (m < 0) throw new Error(`${lv.id}: el duelo no tiene por dónde volver a la fase 2`); return [f - A + m, H[m]!, L[m]!];
}
/** Suelo que hay bajo la nave donde se decide. */
export function suelo(lv: Level, st: State): number { let r = -1e9; for (const b of lv.blocks) if (b.role === 'floor' && !b.trigger && st.s >= b.s0 && st.s <= b.s1 && st.x >= b.x0 - 2 && st.x <= b.x1 + 2) r = Math.max(r, topAt(b, st.s) + alza(lv, b, st.s, st.x)); return r > -1e8 ? r : lv.duelo!.remate[2]; }
/** La cortina se lleva por delante los muros que tiene en `[s, s + m]`: dentro de ella, y nada más salir, no se choca con nada. Los de donde se decide vuelven a estar al volver a la fase 2. */
export function barreMuros(lv: Level, st: State, s = lv.duelo!.decide, m = 260) { const L = lv.blocks.filter((b) => b.role !== 'floor' && b.role !== 'roof' && b.s1 > s && b.s0 < s + m && !st.rotos?.includes(b.id)).map((b) => b.id); if (L.length) st.rotos = [...(st.rotos ?? []), ...L]; }
/** Lo que se le ha quitado en esta vuelta, con lo de antes, pasa a `dano`, y la nave, a la entrada. `ds` y `dy`, lo que se ha movido: la vista lo resta para que nadie lo note. */
export function bucle(lv: Level, st: State, ev: SimEvent[] | null) {
  const d = lv.duelo!, [s, y] = d.entrada!, desde = Math.min(s, d.fases[1]! - 10), ds = s - st.s, dy = y - suelo(lv, st), atras = (id: number) => lv.blocks[id]!.s1 < desde; let mas = 0;
  st.duelo = st.duelo!.filter((q) => { if (q[0] < 0) return false; const a = d.armas[q[0]]!; if (a.s < d.fases[1]!) return true; mas += a.quita; return false; }); st.dano = (st.dano ?? 0) + mas; st.vueltas = (st.vueltas ?? 0) + 1;
  st.marks = st.marks.filter((q) => atras(q[0])); st.cells = st.cells.filter((id) => lv.cells[id]!.s < desde); if (st.oleadas) st.oleadas = st.oleadas.filter((q) => { const a = lv.oleadas![q[0]]!; return a.s0 < desde; });
  if (st.rotos) st.rotos = st.rotos.filter((id) => (id < 0 ? lv.blades[-1 - id]!.s < desde : atras(id))); if (st.barre) st.barre = st.barre.filter((q) => lv.barridos!.find((b) => b.id === q[0])!.s < desde);
  st.marea = st.marea && []; st.ramas = st.ramas && []; st.hund = st.grav = st.crater = st.vaiven = undefined; if (st.surco !== undefined) st.surco = -1; st.atajo = 0; st.ground = -1;
  st.s = s; st.y += dy; st.fuel = Math.max(st.fuel, 45); st.lowWarned = false; ev?.push({ t: 'bucle', ds, dy }); barreMuros(lv, st, s, 110);
}
