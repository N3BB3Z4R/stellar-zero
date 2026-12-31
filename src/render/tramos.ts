// El armazón de la pista, a rodajas: cada malla lleva el índice ordenado a lo largo de la carrera y cada pasada dibuja solo las rodajas que ve.
// De cerca va la malla completa y, a partir de `CERCA`, la ligera. Las sombras y el retrovisor usan siempre la ligera: un tramo entero con todas sus caras salía hasta seis veces por fotograma.
import * as THREE from 'three/webgpu';
import { SOMBRAS, TODAS, VE, planos, pon, reparte, toca } from './capas.ts';
import type { Curve } from '../track/curve.ts'; import { MOVIL } from './movil.ts';
const CERCA = MOVIL ? 30 : 90, PASO = 20, TRAS = 260, NADA = 1e9, V = new THREE.Vector3(), W = new THREE.Vector3(), R = new Float64Array(16);
/** Rodajas de una malla, ya con su índice en orden. `ini` dice dónde empieza cada una (y dónde acaba la última). */
export interface Rodajas { full: Uint32Array; fi: Uint32Array; lig: Uint32Array | null; li: Uint32Array; C: Float64Array }

/** Puntos de la carrera cada `PASO` metros, para saber a qué rodaja va cada cara. */
export function anclas(cu: Curve, s0: number, s1: number) { const o = new Float64Array(12), n = Math.max(1, Math.ceil((s1 - s0) / PASO)), A = new Float64Array(n * 3); for (let i = 0; i < n; i++) { cu.at(s0 + ((i + 0.5) * (s1 - s0)) / n, 0, 0, o as any, true); A.set([o[0]!, o[1]!, o[2]!], i * 3); } return A; }

/** Reparte las caras en rodajas. Los módulos (`fuera`: su trozo del índice completo; `suyo`: el del ligero) van enteros a una: así las dos versiones casan en el corte. */
export function rodajas(P: ArrayLike<number>, I: number[], fuera: [number, number][], li: number[], suyo: [number, number][], A: Float64Array): Rodajas {
  const n = A.length / 3, cerca = (x: number, y: number, z: number) => { let b = 0, m = Infinity; for (let i = 0; i < n; i++) { const d = (A[i * 3]! - x) ** 2 + (A[i * 3 + 1]! - y) ** 2 + (A[i * 3 + 2]! - z) ** 2; if (d < m) { m = d; b = i; } } return b; };
  const de = new Uint8Array(I.length / 3), dl = new Uint8Array(li.length / 3); let p = 0;
  const sueltas = (z: number) => { for (; p < z; p += 3) { const a = I[p]! * 3; de[p / 3] = cerca(P[a]!, P[a + 1]!, P[a + 2]!); } };
  fuera.forEach(([a, b], k) => { sueltas(a); let x = 0, y = 0, z = 0, c = 0; for (let i = a; i < b; i += Math.max(1, Math.floor((b - a) / 16))) { const q = I[i]! * 3; x += P[q]!; y += P[q + 1]!; z += P[q + 2]!; c++; } const r = cerca(x / c, y / c, z / c); de.fill(r, a / 3, b / 3); p = b; dl.fill(r, suyo[k]![0] / 3, suyo[k]![1] / 3); }); sueltas(I.length);
  // la ligera lleva también lo que no es módulo
  const fijas: number[] = []; if (li.length) { let q = 0; for (const [a, b] of [...fuera, [I.length, I.length]]) { for (; q < a!; q += 3) fijas.push(q); q = b!; } }
  const monta = (L: [ArrayLike<number>, ArrayLike<number>, number[] | null][]) => { const c = new Uint32Array(n + 1); for (const [ix, d, s] of L) { const m = s ? s.length : ix.length / 3; for (let j = 0; j < m; j++) c[d[s ? s[j]! / 3 : j]! + 1]! += 3; } for (let i = 0; i < n; i++) c[i + 1]! += c[i]!; const o = c.slice(), out = new Uint32Array(c[n]!);
    for (const [ix, d, s] of L) { const m = s ? s.length : ix.length / 3; for (let j = 0; j < m; j++) { const t = s ? s[j]! : j * 3, r = d[t / 3]!, w = o[r]!; out[w] = ix[t]!; out[w + 1] = ix[t + 1]!; out[w + 2] = ix[t + 2]!; o[r] = w + 3; } } return [out, c] as const; };
  const [full, fi] = monta([[I, de, null]]), [lig, l0] = li.length ? monta([[I, de, fijas], [li, dl, null]]) : [null, fi], C = new Float64Array(n * 4), caja = new THREE.Box3(); // centro y radio, este en negativo; vacía: no toca nada
  for (let i = 0; i < n; i++) { caja.makeEmpty(); for (const [ix, d] of [[full, fi], [lig, l0]] as const) if (ix) for (let j = d[i]!; j < d[i + 1]!; j++) caja.expandByPoint(V.fromArray(P, ix[j]! * 3)); if (caja.isEmpty()) { C[i * 4 + 3] = NADA; continue; } caja.getCenter(V); C.set([V.x, V.y, V.z, -caja.getSize(W).length() / 2], i * 4); }
  return { full, fi, lig, li: l0, C };
}

/** Las dos mallas de un trozo de pista. `f` solo la ve la cámara; `l`, todas las pasadas. Sin módulos no hay ligera y `f` es null. */
export class Tramo {
  private w: Float64Array; private g: Float64Array; /** Primera y última rodaja de cada pasada: cámara (completa), cámara (ligera) y las tres sombras. */ private r = new Int32Array(10); private li: Uint32Array; private fi: Uint32Array; private C: Float64Array; private ojo: THREE.Camera | null = null; private luz: (THREE.Camera | null)[] = [null, null, null];
  f: THREE.Mesh | null; l: THREE.Mesh;
  constructor(f: THREE.Mesh | null, l: THREE.Mesh, q: Rodajas) {
    this.f = f; this.l = l; this.fi = q.fi; this.li = q.li; this.C = q.C; this.w = new Float64Array(q.C.length); this.g = new Float64Array(q.C.length);
    if (f) { reparte(f, VE); f.onBeforeRender = (_r, _s, c) => { if (!this.ojo || c === this.ojo) this.rango(f, this.fi, this.r[0]!, this.r[1]!); else f.geometry.setDrawRange(NADA, 0); }; } reparte(l, TODAS); l.layers.mask = f ? TODAS & ~VE : TODAS;
    l.onBeforeRender = (_r, _s, c) => { if (this.ojo) { if (c === this.ojo) return this.rango(l, this.li, this.r[2]!, this.r[3]!); for (let i = 0; i < 3; i++) if (c === this.luz[i]) return this.rango(l, this.li, this.r[4 + i * 2]!, this.r[5 + i * 2]!); } l.geometry.setDrawRange(0, Infinity); };
  }
  private rango(m: THREE.Mesh, ini: Uint32Array, a: number, b: number) { if (b < a || ini[a] === ini[b + 1]) m.geometry.setDrawRange(NADA, 0); else m.geometry.setDrawRange(ini[a]!, ini[b + 1]! - ini[a]!); }
  /** Dónde está ahora cada rodaja: las losas que se mueven llevan su matriz. */
  private sitio(o: Float64Array) { const { C } = this, e = this.l.matrixWorld.elements; for (let j = 0; j < C.length; j += 4) { const x = C[j]!, y = C[j + 1]!, z = C[j + 2]!; o[j] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!; o[j + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!; o[j + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!; o[j + 3] = C[j + 3]!; } return o; }
  /** Una vez por fotograma, desde `capas()`: qué rodajas toca cada pasada, y en qué capas hace falta estar. */
  mira(P: Float64Array[], cam: THREE.Camera, luces: { shadow: { camera: THREE.Camera } }[] | undefined, n: number) {
    if (!this.l.visible) return; this.ojo = cam; const w = this.sitio(this.w), { r, f } = this, N = w.length / 4, c = V.setFromMatrixPosition(cam.matrixWorld); let i0 = N, i1 = -1, a0 = N, a1 = -1, b0 = N, b1 = -1;
    for (let i = 0, j = 0; i < N; i++, j += 4) { const q = -w[j + 3]!; if (q < 0 || !toca(P[0]!, w[j]!, w[j + 1]!, w[j + 2]!, w[j + 3]! - 7)) continue; if (f && Math.hypot(w[j]! - c.x, w[j + 1]! - c.y, w[j + 2]! - c.z) - q < CERCA) { if (i < i0) i0 = i; i1 = i; } else { if (i1 < 0) a1 = i; if (i < a0) a0 = i; if (i1 >= 0 && b0 > i) b0 = i; b1 = i; } }
    // lo ligero solo puede quedar a un lado de lo completo: si asoma por los dos, el lado corto pasa a completo
    if (i1 >= 0) { while (b0 <= i1) b0++; if (b1 < b0) b1 = -1; const hayA = a0 < i0, hayB = b1 > i1; if (hayA && hayB) { if (i0 - a0 < b1 - i1) { i0 = a0; a0 = b0; a1 = b1; } else i1 = b1; } else if (hayB) { a0 = b0; a1 = b1; } else if (!hayA) { a0 = N; a1 = -1; } } else { a1 = b1; }
    r[0] = i0; r[1] = i1; r[2] = a0; r[3] = a1; let m = a1 >= a0 ? VE : 0;
    for (let k = 0; k < 3; k++) { let u = 0, v = N - 1; this.luz[k] = null; if (k < n) { this.luz[k] = luces![k]!.shadow.camera; u = N; v = -1; if (this.l.castShadow) for (let i = 0, j = 0; i < N; i++, j += 4) if (w[j + 3]! <= 0 && toca(P[k + 1]!, w[j]!, w[j + 1]!, w[j + 2]!, w[j + 3]! - 14)) { if (i < u) u = i; v = i; } } r[4 + k * 2] = u; r[5 + k * 2] = v; if (v >= u) m |= SOMBRAS[k]!; }
    if (f) pon(f, (i1 >= i0 ? VE : 0) & f.userData.capas); pon(this.l, m & this.l.userData.capas);
  }
  /** Copia para el retrovisor: siempre la ligera, y solo lo que cabe en el tubo. */
  detras(c: THREE.Mesh) { c.onBeforeRender = (_r, _s, cam) => { planos(cam, R); const w = this.sitio(this.g), p = W.setFromMatrixPosition(cam.matrixWorld); let a = 1e6, b = -1; for (let i = 0, j = 0; j < w.length; i++, j += 4) if (w[j + 3]! <= 0 && Math.hypot(w[j]! - p.x, w[j + 1]! - p.y, w[j + 2]! - p.z) + w[j + 3]! < TRAS && toca(R, w[j]!, w[j + 1]!, w[j + 2]!, w[j + 3]! - 2)) { if (i < a) a = i; b = i; } this.rango(this.l, this.li, a, b); }; }
}

