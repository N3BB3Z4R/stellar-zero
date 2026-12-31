// Calidad Móvil: el decorado fijo se aligera una vez, al cargar. Cada malla pierde las caras que, desde donde pasa la nave, no llegan a moverse un punto en la pantalla del teléfono, y de paso suelda sus vértices: en un Mali se paga por vértice, no por cara.
import * as THREE from 'three/webgpu';
import { MeshoptSimplifier as Mo } from 'three/addons/libs/meshopt_simplifier.module.js';
/** Lo que se aparta la malla por cada metro de distancia: algo más de un punto a 720 líneas. */ const POR_METRO = 0.0035, MIN = 0.02;
/** Zonas por distancia a la carrera; cada una se aligera con lo suyo y con el borde quieto, para que casen. */ const ZONAS = [0, 25, 60, 140, 320, 800, 1800];
import type { Trozos } from './trozos.ts';
const hechas = new WeakSet<THREE.BufferGeometry>(), V = new THREE.Vector3(), X = new THREE.Matrix4();
/** Cuánto se ha quitado y lo que ha tardado, para las herramientas. */ export const cuenta = { antes: 0, despues: 0, ms: 0, n: 0 };
const vale = (a: any) => a.array && !a.isInterleavedBufferAttribute && !a.isInstancedBufferAttribute && !a.isStorageBufferAttribute && a.usage !== THREE.DynamicDrawUsage;

/** Vértices iguales, uno solo. Mira los bits: no redondea ni se le escapa ningún atributo. */
function suelda(g: THREE.BufferGeometry, I: Uint32Array) {
  const A = Object.values(g.attributes) as THREE.BufferAttribute[], n = A[0]!.count, vistas = A.map((a) => { const b = a.array.BYTES_PER_ELEMENT * a.itemSize, t = a.array as Float32Array; return b % 4 ? null : new Int32Array(t.buffer, t.byteOffset, (n * b) / 4); }); if (vistas.some((v) => !v)) return I;
  const W = vistas.map((v) => v!.length / n); let m = 1; while (m < n * 2) m *= 2; const T = new Int32Array(m).fill(-1), de = new Int32Array(n).fill(-1);
  for (let j = 0; j < I.length; j++) { const i = I[j]!; if (de[i]! < 0) {
    let h = 0; for (let q = 0; q < W.length; q++) { const w = W[q]!, v = vistas[q]!; for (let k = 0; k < w; k++) { h = Math.imul(h ^ v[i * w + k]!, 0x9e3779b1); h ^= h >>> 15; } }
    for (let p = h & (m - 1); ; p = (p + 1) & (m - 1)) { const o = T[p]!; if (o < 0) { T[p] = de[i] = i; break; } let igual = true; for (let q = 0; q < W.length && igual; q++) { const w = W[q]!, v = vistas[q]!; for (let k = 0; k < w; k++) if (v[i * w + k] !== v[o * w + k]) { igual = false; break; } } if (igual) { de[i] = o; break; } }
  } I[j] = de[i]!; }
  return I;
}
/** Todo lo que no es la posición, junto, y lo que pesa cada número al simplificar. Las coordenadas de textura van en metros: pesan según su recorrido. */
function matices(g: THREE.BufferGeometry) {
  const L = Object.entries(g.attributes).filter(([k]) => k !== 'position') as [string, THREE.BufferAttribute][], n = g.attributes.position!.count, w = L.reduce((a, [, t]) => a + t.itemSize, 0); if (!w || w > 32) return null; const M = new Float32Array(n * w), P: number[] = []; let o = 0;
  for (const [k, t] of L) { for (let c = 0; c < t.itemSize; c++) { let a = Infinity, b = -Infinity; for (let i = 0; i < n; i++) { const v = t.getComponent(i, c); M[i * w + o + c] = v; if (v < a) a = v; if (v > b) b = v; } P.push(a === b ? 0 : k === 'normal' ? 0.4 : k === 'color' ? 0.6 : /uv/i.test(k) ? 2 / Math.max(1, b - a) : 2); } o += t.itemSize; }
  return { M, P, w };
}
type Trozo = { I: Uint32Array; err: number };
const recorta = (g: THREE.BufferGeometry, M: ReturnType<typeof matices>, { I, err }: Trozo, borde: boolean, caras = 0) => { const P = g.attributes.position!.array as Float32Array, F = ['ErrorAbsolute', 'Permissive', 'Prune', ...(borde ? ['LockBorder', 'Sparse'] : [])] as any; return M ? Mo.simplifyWithAttributes(I, P, 3, M.M, M.w, M.P.map((p) => p * err), null, Math.min(caras * 3, I.length), err, F)[0] : Mo.simplify(I, P, 3, 0, err, F)[0]; };

/** Aligera la geometría en su sitio, antes de su primer dibujo. Con `corte` (ligeras.ts) guarda sus dos versiones. */
function pon(g: THREE.BufferGeometry, L: Uint32Array[], corte?: [number, number]) {
  const n = L.reduce((a, l) => a + l.length, 0), T = new Uint32Array(n); let o = 0; for (const l of L) { T.set(l, o); o += l.length; }
  const de = new Int32Array(g.attributes.position!.count).fill(-1), S: number[] = []; for (let i = 0; i < n; i++) { const v = T[i]!; if (de[v]! < 0) { de[v] = S.length; S.push(v); } T[i] = de[v]!; }
  for (const [k, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const w = a.itemSize, r = new (a.array.constructor as any)(S.length * w); for (let i = 0; i < S.length; i++) for (let c = 0; c < w; c++) r[i * w + c] = a.array[S[i]! * w + c]!; const b = new THREE.BufferAttribute(r, w, a.normalized); b.name = a.name; g.setAttribute(k, b); }
  g.setIndex(new THREE.BufferAttribute(S.length > 65535 ? T : Uint16Array.from(T), 1)); if (corte) { g.userData.corte = { n0: corte[0], n1: corte[1] }; g.setDrawRange(0, corte[0]); }
}
const apta = (g: THREE.BufferGeometry, min: number) => { const P = g.attributes.position; return !!P && !hechas.has(g) && !(g as any).isInstancedBufferGeometry && !g.groups.length && !Object.keys(g.morphAttributes).length && P.itemSize === 3 && P.array instanceof Float32Array && (g.index?.count ?? P.count) >= min * 3 && Object.values(g.attributes).every(vale); };
const indice = (g: THREE.BufferGeometry) => g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: g.attributes.position!.count }, (_, i) => i);
const apunta = (a: number, g: THREE.BufferGeometry, t0: number) => { cuenta.antes += a / 3; cuenta.despues += g.index!.count / 3; cuenta.ms += performance.now() - t0; cuenta.n++; };

/** Copia ligera de una pieza del kit, con lo que puede apartarse en metros. */
export function pieza(geo: THREE.BufferGeometry, err: number, caras = 0): THREE.BufferGeometry {
  if (!apta(geo, 40)) return geo; const t0 = performance.now(), g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); const I = suelda(g, indice(geo)); pon(g, [recorta(g, matices(g), { I, err }, false, caras)]); hechas.add(g); apunta(geo.index?.count ?? geo.attributes.position!.count, g, t0); return g;
}
/** Mallas hechas de piezas sueltas en un mismo dibujo (la nave): cada pieza por su lado, con la forma que tiene montada (`pos`). `parte`: de qué pieza es cada vértice. */
export function piezas(g: THREE.BufferGeometry, err: number, pos: string, parte: string) {
  const t0 = performance.now(), I = indice(g), Q = g.attributes[parte]!, B = g.attributes[pos]!.array as Float32Array, G = new Map<number, number[]>(); suelda(g, I); for (let i = 0; i < I.length; i += 3) { const k = Math.round(Q.getX(I[i]!)); (G.get(k) ?? G.set(k, []).get(k)!).push(I[i]!, I[i + 1]!, I[i + 2]!); }
  const n = Q.count, N = g.attributes.normal!, C = g.attributes.color!, A = g.attributes.aSlot!, M = g.attributes.aMore!, U = g.attributes.uv!, D = new Float32Array(n * 15); for (let i = 0; i < n; i++) D.set([N.getX(i), N.getY(i), N.getZ(i), C.getX(i), C.getY(i), C.getZ(i), A.getX(i), A.getZ(i), A.getW(i), M.getX(i), M.getY(i), M.getZ(i), M.getW(i), U.getX(i), U.getY(i)], i * 15);
  const W = (err: number) => [1, 1, 1, 2, 2, 2, 50, 50, 50, 50, 50, 50, 50].map((w) => w * err).concat(2, 2), L = [...G.values()].map((l) => [l, l.some((v) => M.getW(v) === 7) ? 0.014 : err] as const /* las tiras de luz de las placas son finas y dicen cuánto escudo queda */).map(([l, e]) => Mo.simplifyWithAttributes(Uint32Array.from(l), B, 3, D, 15, W(e), null, 0, e, ['ErrorAbsolute', 'Permissive', 'Prune', 'Sparse'] as any)[0]); const a = I.length; pon(g, L); hechas.add(g); apunta(a, g, t0);
}
/** Una malla fija del decorado, o varias con la misma geometría. `A`: puntos de la carrera (x, y, z). `suelta`: se mueve por su cuenta, así que puede acercarse (lo gigante, solo hasta donde cabe). Lo que mueve la gráfica se salta, porque su forma no está en los vértices, salvo que diga `userData.recorta`: un número, cuánto más de la cuenta se le puede quitar. */
export function malla(ms: THREE.Mesh | THREE.Mesh[], A: Float64Array, suelta = false) {
  const H = Array.isArray(ms) ? ms : [ms], m = H[0]!, g = m.geometry; if (H.some((h) => { const t = h.material as any; return Array.isArray(t) || (t.positionNode && !h.userData.recorta) || t.wireframe || (h as any).isSkinnedMesh || h.userData.pieza; }) || !apta(g, 60)) return; const c = g.userData.corte as { n0: number; n1: number } | undefined; if (!c && (g.drawRange.start || g.drawRange.count !== Infinity)) return; hechas.add(g);
  const t0 = performance.now(); if (!g.boundingSphere) g.computeBoundingSphere(); const b = g.boundingSphere!, n = A.length / 3, cerca = (x: number, y: number, z: number, L = A, k = n) => { let d = Infinity; for (let i = 0; i < k; i++) { const q = (L[i * 3]! - x) ** 2 + (L[i * 3 + 1]! - y) ** 2 + (L[i * 3 + 2]! - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); };
  const I = indice(g), N0 = I.length; let I0 = I, I1: Uint32Array | null = null; suelda(g, I); if (c) { I0 = I.slice(0, c.n0); I1 = I.slice(c.n0, c.n0 + c.n1); } const M = matices(g);
  let d = Infinity, z = 0; for (const h of H) { const im = h as THREE.InstancedMesh; h.updateWorldMatrix(true, false); for (let i = 0; i < (im.isInstancedMesh ? im.count : 1); i++) { if (im.isInstancedMesh) { im.getMatrixAt(i, X); X.premultiply(h.matrixWorld); } else X.copy(h.matrixWorld); const e = X.getMaxScaleOnAxis(); V.copy(b.center).applyMatrix4(X); d = Math.min(d, cerca(V.x, V.y, V.z) - b.radius * e); z = Math.max(z, e); } } if (suelta) d = Math.max(Math.min(d, 12), b.radius * z * 0.6); if (!(z > 0)) return;
  const mas = Math.max(...H.map((h) => +h.userData.recorta || (h.name === 'vista' ? 1.6 : 1))), err = (q: number) => (Math.max(MIN, POR_METRO * q) / z) * mas; if (I1) { const q = err(Math.max(0, d)), l0 = recorta(g, M, { I: I0, err: q }, false), l1 = recorta(g, M, { I: I1, err: q * 4 }, false); pon(g, [l0, l1], [l0.length, l1.length]); return apunta(N0, g, t0); }
  if (suelta || H.length > 1 || (m as THREE.InstancedMesh).isInstancedMesh || b.radius * z < 25 || d > ZONAS[ZONAS.length - 1]!) { pon(g, [recorta(g, M, { I, err: err(Math.max(0, d)) }, false)]); return apunta(N0, g, t0); }
  // malla grande que pasa cerca: a zonas. Solo cuentan los puntos de la carrera que pueden ser el más cercano
  const P = g.attributes.position!, C: number[] = []; V.copy(b.center).applyMatrix4(m.matrixWorld); const tope = d + 2 * b.radius * z + 1; for (let i = 0; i < n; i++) if (Math.hypot(A[i * 3]! - V.x, A[i * 3 + 1]! - V.y, A[i * 3 + 2]! - V.z) < tope + b.radius * z) C.push(A[i * 3]!, A[i * 3 + 1]!, A[i * 3 + 2]!);
  const L = Float64Array.from(C), k = L.length / 3, zona = new Int8Array(P.count).fill(-1), en = (i: number) => { if (zona[i]! < 0) { V.fromBufferAttribute(P as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); const q = cerca(V.x, V.y, V.z, L, k) - 10; let j = ZONAS.length - 1; while (j && q < ZONAS[j]!) j--; zona[i] = j; } return zona[i]!; };
  const R: number[][] = ZONAS.map(() => []); for (let i = 0; i < I.length; i += 3) R[Math.min(en(I[i]!), en(I[i + 1]!), en(I[i + 2]!))]!.push(I[i]!, I[i + 1]!, I[i + 2]!);
  const solo = R.filter((r) => r.length).length < 2; pon(g, R.flatMap((r, j) => r.length ? [recorta(g, M, { I: Uint32Array.from(r), err: err(ZONAS[j]!) }, !solo)] : [])); apunta(N0, g, t0);
}
/** Todo lo que cuelga de `raices`. Suelta el hilo entre malla y malla. */
export function* adelgaza(raices: (THREE.Object3D | null | undefined)[], A: Float64Array, suelta = false): Trozos { const G = new Map<THREE.BufferGeometry, THREE.Mesh[]>(); for (const r of raices) r?.traverse((o: any) => { if (o.isMesh && !hechas.has(o.geometry)) (G.get(o.geometry) ?? G.set(o.geometry, []).get(o.geometry)!).push(o); }); for (const L of G.values()) { malla(L, A, suelta); yield; } }
