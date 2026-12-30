// Quién se dibuja en cada pasada, pieza a pieza: la cámara, la cascada de sombra cercana y las dos lejanas miran cada una sus capas. Sin esto, un tramo de 600 m se dibujaba entero en las cuatro.
import * as THREE from 'three/webgpu';
import type { Assets, Piece } from './assets.ts';
import type { Tramo } from './tramos.ts';

/** Armazones de pista montados: se miran a la vez que los lotes. */
export const PISTAS = new Set<Tramo[]>();

/** Capas: 9 lo que ve la cámara, 10 la sombra cercana, 8 y 11 la media y la lejana. La 0 sale en todas; la 7 es de `farshadow.ts`. */
export const VE = 1 << 9, S0 = 1 << 10, S1 = 1 << 8, S2 = 1 << 11, TODAS = VE | S0 | S1 | S2, SOMBRAS = [S0, S1, S2] as const;
const FIJA = 1 << 7, P = [0, 1, 2, 3].map(() => new Float64Array(16)), M = new THREE.Matrix4();
/** Los cuatro planos laterales de una cámara; los de cerca y lejos no hacen falta. */
export function planos(c: THREE.Camera, o: Float64Array) { const e = M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements; for (let k = 0; k < 4; k++) { const f = k >> 1, s = k & 1 ? -1 : 1, a = e[3]! + s * e[f]!, b = e[7]! + s * e[4 + f]!, d = e[11]! + s * e[8 + f]!, w = e[15]! + s * e[12 + f]!, n = 1 / Math.hypot(a, b, d); o[k * 4] = a * n; o[k * 4 + 1] = b * n; o[k * 4 + 2] = d * n; o[k * 4 + 3] = w * n; } }
export const toca = (o: Float64Array, x: number, y: number, z: number, r: number) => { for (let k = 0; k < 16; k += 4) if (o[k]! * x + o[k + 1]! * y + o[k + 2]! * z + o[k + 3]! < r) return false; return true; };

/** Copias de una pieza en un tramo. `a` completas, `b` ligeras, `c` las de lejos, `s` solo sombra (la más ligera que haya, para las cascadas media y lejana). `on` dice cuál lleva cada copia: 1 completa, 0 ligera, 3 lejos, 2 ninguna. */
export interface Lote { g: THREE.Object3D; C: Float64Array; on: Uint8Array | null; a: THREE.Object3D[]; b: THREE.Object3D[]; c?: THREE.Object3D[]; s: THREE.Object3D[] }
/** Esferas que envuelven cada copia: centro y radio. */
export function esferas(pc: Piece, L: THREE.Matrix4[], extra = 0) { const C = new Float64Array(L.length * 4), c = new THREE.Vector3(), r = pc.size.length() / 2; L.forEach((m, i) => { c.addVectors(pc.min, pc.max).multiplyScalar(0.5).applyMatrix4(m); C.set([c.x, c.y, c.z, r * m.getMaxScaleOnAxis() + extra], i * 4); }); return C; }
/** La copia que solo hace sombra, encogida un poco hacia su centro para no manchar a la completa. */
export const encoge = (pc: Piece, L: THREE.Matrix4[], k = 0.985) => { const c = new THREE.Vector3().addVectors(pc.min, pc.max).multiplyScalar(0.5), E = new THREE.Matrix4().makeScale(k, k, k).setPosition(c.x * (1 - k), c.y * (1 - k), c.z * (1 - k)); return L.map((m) => m.clone().multiply(E)); };
export const pon = (o: THREE.Object3D, m: number) => { o.layers.mask = (o.layers.mask & FIJA) | m; };
/** Marca una malla como repartida por capas. `game.ts` las enciende todas en el ensayo de carga (`showAll`). */
export const reparte = (o: THREE.Object3D, m: number) => { pon(o, m); o.userData.capas = o.layers.mask; };

/** Una vez por fotograma, con la cámara ya en su sitio. */
export function capas(L: Lote[], cam: THREE.Camera, luces: { shadow: { camera: THREE.Camera } }[] | undefined) {
  cam.layers.mask = 1 | VE; cam.updateMatrixWorld(); planos(cam, P[0]!); const n = Math.min(3, luces?.length ?? 0); for (let i = 0; i < n; i++) { const c = luces![i]!.shadow.camera; c.layers.mask = 1 | SOMBRAS[i]!; planos(c, P[i + 1]!); }
  for (const l of L) { if (!l.g.visible) continue; const { C, on } = l; let a = 0, b = 0, c = 0, far = 0;
    for (let i = 0, j = 0; j < C.length; i++, j += 4) { const q = on === null ? 0 : on[i]; if (q === 2) continue; const x = C[j]!, y = C[j + 1]!, z = C[j + 2]!, r = -C[j + 3]!; let m = q === 1 ? a : q ? c : b; // cada malla mira solo sus copias
      if (!(m & VE) && toca(P[0]!, x, y, z, r - 7)) m |= VE; if (n ? !(m & S0) && toca(P[1]!, x, y, z, r - 7) : true) m |= S0; if (q === 1) a = m; else if (q) c = m; else b = m;
      for (let k = 1; k < n; k++) if (!(far & SOMBRAS[k]!) && toca(P[k + 1]!, x, y, z, r - 14)) far |= SOMBRAS[k]!; }
    for (const o of l.a) pon(o, a & o.userData.capas); for (const o of l.b) pon(o, (b | far) & o.userData.capas); if (l.c) for (const o of l.c) pon(o, c & o.userData.capas); for (const o of l.s) pon(o, far & o.userData.capas); }
  for (const T of PISTAS) for (const t of T) t.mira(P, cam, luces, n);
}

/** Torre de la ciudad de abajo, vista siempre desde más de ochenta metros por encima: la malla ligera sin caras que miran al suelo, cristales apagados ni piezas menudas. Las ventanas encendidas se quedan. */
export function bajo(as: Assets, k: string): string {
  const n = k + '_bajo'; if (as.get(n)) return n; const pc = as.get(k); if (!pc) return k; const l = pc.lod[1].map(({ geo, slot }) => {
    const p = geo.attributes.position!, sl = geo.attributes.aSlot, ix = geo.index; if (!ix || !sl) return { geo, slot }; const N = p.count, par = new Int32Array(N), id = new Map<string, number>(), raiz = (i: number) => { while (par[i] !== i) i = par[i] = par[par[i]!]!; return i; }, of = new Int32Array(N);
    for (let i = 0; i < N; i++) { par[i] = i; const q = `${Math.round(p.getX(i) * 50)},${Math.round(p.getY(i) * 50)},${Math.round(p.getZ(i) * 50)},${sl.getX(i)},${sl.getW(i)}`; const h = id.get(q); if (h === undefined) id.set(q, (of[i] = i)); else of[i] = h; }
    const I = ix.array, lo = new Map<number, number[]>(); for (let i = 0; i < I.length; i += 3) { const a = raiz(of[I[i]!]!); par[raiz(of[I[i + 1]!]!)] = a; par[raiz(of[I[i + 2]!]!)] = a; }
    for (let i = 0; i < I.length; i++) { const v = I[i]!, r = raiz(of[v]!); let b = lo.get(r); if (!b) lo.set(r, (b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9])); for (let d = 0; d < 3; d++) { const q = p.getComponent(v, d); b[d] = Math.min(b[d]!, q); b[d + 3] = Math.max(b[d + 3]!, q); } }
    const out: number[] = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let i = 0; i < I.length; i += 3) { const v = [I[i]!, I[i + 1]!, I[i + 2]!], w = sl.getW(v[0]!), b = lo.get(raiz(of[v[0]!]!))!; if (w === 3 || (w !== 1 && w !== 2 && Math.hypot(b[3]! - b[0]!, b[4]! - b[1]!, b[5]! - b[2]!) < 4)) continue; A.fromBufferAttribute(p, v[0]!); B.fromBufferAttribute(p, v[1]!).sub(A); C.fromBufferAttribute(p, v[2]!).sub(A); B.cross(C).normalize(); if (B.y < -0.8) continue; out.push(...v); }
    const g = new THREE.BufferGeometry(); for (const [q, t] of Object.entries(geo.attributes)) g.setAttribute(q, t); g.setIndex(out); return { geo: g, slot }; });
  as.pieces.set(n, { ...pc, name: n, lod: [l, l] }); return n;
}
