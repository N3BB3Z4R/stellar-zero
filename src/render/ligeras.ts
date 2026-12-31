// Mallas con dos versiones en un mismo índice: la completa y, detrás, una ligera con los mismos vértices. Antes de cada dibujo se elige el trozo según quién mira: ni mallas, ni materiales, ni dibujos de más.
import * as THREE from 'three/webgpu';
import { MeshoptSimplifier as Mo } from 'three/addons/libs/meshopt_simplifier.module.js';
import { planos, toca } from './capas.ts';
import { MOVIL } from './movil.ts'; import { malla } from './peso.ts';
const NADA = 1e9, R = new Float64Array(16), C = new THREE.Vector3(), D = new THREE.Vector3(), hechas = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** ¿Es una pasada de sombra? */
const sombra = (s: any) => s.overrideMaterial?.isShadowPassMaterial === true;
interface Corte { n0: number; n1: number }
/** Normal y material de cada vértice: lo que la ligera tiene que respetar para poder verse de lejos. */
function matices(g: THREE.BufferGeometry) { const n = g.attributes.position!.count, A = new Float32Array(n * 6), N = g.attributes.normal!, S = g.attributes.aSlot!; for (let i = 0; i < n; i++) A.set([N.getX(i), N.getY(i), N.getZ(i), S.getX(i), S.getY(i), S.getW(i)], i * 6); return A; }

/** Copia de `geo` (comparte los vértices) con la ligera detrás de la completa. `err`: lo que puede apartarse, en metros de la pieza. `pos` y `parte`: si las caras van por piezas sueltas, dónde está cada vértice montado y de cuál es (primer número). */
export function dobla(geo: THREE.BufferGeometry, err: number, pos = 'position', parte = '', fiel = false): THREE.BufferGeometry {
  const ya = hechas.get(geo); if (ya) return ya; hechas.set(geo, geo); const ix = geo.index, P = geo.attributes[pos]; if (!ix || ix.count < 900 || !P || !(P.array instanceof Float32Array) || P.itemSize !== 3) return geo;
  const I = new Uint32Array(ix.array), Q = parte ? geo.attributes[parte]! : null, G = new Map<number, number[]>(); if (Q) for (let i = 0; i < I.length; i += 3) { const k = Math.round(Q.getX(I[i]!)); let l = G.get(k); if (!l) G.set(k, (l = [])); l.push(I[i]!, I[i + 1]!, I[i + 2]!); }
  const L: Uint32Array[] = []; for (const q of Q ? [...G.values()].map((l) => Uint32Array.from(l)) : [I]) L.push(fiel && geo.attributes.aSlot ? Mo.simplifyWithAttributes(q, P.array, 3, matices(geo), 6, [0.5, 0.5, 0.5, 1, 1, 1].map((w) => w * err * 4), null, 0, err, ['ErrorAbsolute', 'Permissive', 'Prune'] as any)[0] : Mo.simplify(q, P.array, 3, 0, err, ['ErrorAbsolute', 'Permissive', 'Prune'] as any)[0]);
  const n1 = L.reduce((a, l) => a + l.length, 0); if (n1 > I.length * 0.7) return geo; const T = new (P.count > 65535 ? Uint32Array : Uint16Array)(I.length + n1); T.set(I); let o = I.length; for (const l of L) { T.set(l, o); o += l.length; }
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(new THREE.BufferAttribute(T, 1)); g.setDrawRange(0, I.length); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; g.userData.corte = { n0: I.length, n1 } satisfies Corte; hechas.set(geo, g); hechas.set(g, g); return g;
}
/** Las sombras de `m`, con la malla ligera. Con `fuera`, la malla no se dibuja si no cabe en lo que mira la cámara (para las que llevan `frustumCulled` a falso). Con `lejos`, a partir de esos metros también se ve la ligera. */
export function aligera(m: THREE.Mesh, err: number, o: { pos?: string; parte?: string; fuera?: boolean; lejos?: number } = {}) {
  m.geometry = dobla(m.geometry, err, o.pos, o.parte, !!o.lejos); if (o.fuera && !m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
  m.onBeforeRender = (_r, s, cam, g) => {
    const c = g.userData.corte as Corte | undefined, som = sombra(s); if (c) { if (som || (o.lejos && D.setFromMatrixPosition(cam.matrixWorld).distanceTo(C.setFromMatrixPosition(m.matrixWorld)) > o.lejos)) g.setDrawRange(c.n0, c.n1); else g.setDrawRange(0, c.n0); } else if (o.fuera) g.setDrawRange(0, Infinity);
    if (o.fuera) { const b = g.boundingSphere!, e = m.matrixWorld; C.copy(b.center).applyMatrix4(e); planos(cam, R); if (!toca(R, C.x, C.y, C.z, -b.radius * e.getMaxScaleOnAxis() * 1.15 - 1)) g.setDrawRange(NADA, 0); }
  };
}

/** Decorado fijo y larguísimo en una sola malla: sus caras se ordenan a lo largo de la carrera y cada cámara dibuja de la primera rodaja que ve a la última. `A`: puntos de la carrera (x, y, z). No cambia nada de lo que se ve. */
export function rodaja(m: THREE.Mesh, A: Float64Array) {
  if (MOVIL) malla(m, A); const g = m.geometry, P = g.attributes.position; if (!P) return; const ix = g.index?.array, N = ix ? ix.length : P.count, t = N / 3; if (t < (MOVIL ? 9000 : 6000)) return; if (!g.boundingSphere) g.computeBoundingSphere();
  m.updateWorldMatrix(true, false); { // solo los puntos que caen dentro, y no más de cuarenta
    const b = g.boundingSphere!, c = b.center.clone().applyMatrix4(m.matrixWorld), r = b.radius + 60, D: number[] = []; for (let i = 0; i < A.length; i += 3) if (Math.hypot(A[i]! - c.x, A[i + 1]! - c.y, A[i + 2]! - c.z) < r) D.push(i); const k = Math.min(40, D.length); if (k < 4) return; A = Float64Array.from(Array.from({ length: k }, (_, j) => D[Math.floor((j + 0.5) * D.length / k)]!).flatMap((i) => [A[i]!, A[i + 1]!, A[i + 2]!]));
  }
  const n = A.length / 3; const I = m.matrixWorld.clone().invert(), L = new Float64Array(A.length); for (let i = 0; i < n; i++) C.fromArray(A, i * 3).applyMatrix4(I).toArray(L, i * 3);
  const de = new Uint8Array(t), ini = new Uint32Array(n + 1), v = (i: number) => (ix ? ix[i]! : i); for (let k = 0; k < t; k++) { const a = v(k * 3), x = P.getX(a), y = P.getY(a), z = P.getZ(a); let b = 0, d = Infinity; for (let i = 0; i < n; i++) { const q = (L[i * 3]! - x) ** 2 + (L[i * 3 + 1]! - y) ** 2 + (L[i * 3 + 2]! - z) ** 2; if (q < d) { d = q; b = i; } } de[k] = b; ini[b + 1]! += 3; }
  for (let i = 0; i < n; i++) ini[i + 1]! += ini[i]!; const o = ini.slice(), T = new (P.count > 65535 ? Uint32Array : Uint16Array)(N), B = Array.from({ length: n }, () => new THREE.Box3()); for (let k = 0; k < t; k++) { const b = de[k]!; for (let j = 0; j < 3; j++) { const a = v(k * 3 + j); T[o[b]!++] = a; B[b]!.expandByPoint(C.fromBufferAttribute(P as THREE.BufferAttribute, a)); } }
  g.setIndex(new THREE.BufferAttribute(T, 1)); const S = B.map((b) => b.getBoundingSphere(new THREE.Sphere()));
  m.onBeforeRender = (_r, _s, cam) => {
    if (m.geometry !== g) return; planos(cam, R); const e = m.matrixWorld, z = e.getMaxScaleOnAxis(); let a = n, b = -1; for (let i = 0; i < n; i++) { if (ini[i] === ini[i + 1]) continue; const s = S[i]!; C.copy(s.center).applyMatrix4(e); if (toca(R, C.x, C.y, C.z, -s.radius * z - 5)) { if (i < a) a = i; b = i; } }
    if (b < 0) g.setDrawRange(NADA, 0); else g.setDrawRange(ini[a]!, ini[b + 1]! - ini[a]!);
  };
}

/** Copias puestas de más lejos a más cerca (la primera, la del final del nivel): las que ya quedan atrás de la cámara están a la cola y no se dibujan. Se pone encima de lo que ya elija `aligera`. */
export function cola(m: THREE.InstancedMesh) {
  const antes = m.onBeforeRender, n = m.count, b = m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere!), X = new THREE.Matrix4(); m.frustumCulled = false;
  m.onBeforeRender = (r, s, cam, g, mat, gr) => { antes.call(m, r, s, cam, g, mat, gr); planos(cam, R); let k = n; for (; k > 0; k--) { m.getMatrixAt(k - 1, X); X.premultiply(m.matrixWorld); C.copy(b.center).applyMatrix4(X); if (toca(R, C.x, C.y, C.z, -b.radius * X.getMaxScaleOnAxis() - 2)) break; } if (k) m.count = k; else { m.count = n; g.setDrawRange(NADA, 0); } };
}
