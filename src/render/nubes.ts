// Nubes con bulto para los cielos de temporal: un dibujo de coliflor que se calcula una vez y se lee a varias escalas, con su propia sombra hacia el sol.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { exp, max, normalize, smoothstep, texture, vec2, vec4 } = TSL as any;
type V = any;
const N = 512, azar = (x: number, y: number, k: number) => { let a = Math.imul(x * 374761393 + y * 668265263 + k * 1274126177, 1103515245); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
let nubes: THREE.DataTexture | null = null;
/** Rojo, los bultos repartidos por igual de 0 a 1; verde, el deshilachado; azul y alfa, dos ruidos anchos para torcer. Con coma flotante: el cielo los estira y a 8 bits salían escalones. */
function dibujo() {
  if (nubes) return nubes; const A = N * N, R = new Float32Array(A), G = new Float32Array(A), B = new Float32Array(A), C = new Float32Array(A), P = (x: number) => x & (N - 1);
  const suma = (T: Float32Array, F: number, k: number, am: number, tipo: 0 | 1) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * F, w = (y / N) * F, i = Math.floor(u), j = Math.floor(w); let v = 0;
    if (tipo) { let d = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = (i + p + F) % F, r = (j + q + F) % F, X = i + p + azar(c, r, k) - u, Y = j + q + azar(c, r, k + 5) - w, e = X * X + Y * Y; if (e < d) d = e; } v = 1 - Math.min(1, d * 1.15); }
    else { const a = u - i, b = w - j, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10), g = (p: number, q: number) => azar((i + p) % F, (j + q) % F, k); v = (g(0, 0) * (1 - s) + g(1, 0) * s) * (1 - t) + (g(0, 1) * (1 - s) + g(1, 1) * s) * t; }
    T[y * N + x]! += v * am; } };
  suma(B, 4, 1, 0.6, 0); suma(B, 9, 2, 0.28, 0); suma(B, 19, 3, 0.12, 0); suma(C, 4, 4, 0.6, 0); suma(C, 9, 5, 0.28, 0); suma(C, 19, 6, 0.12, 0);
  const T = new Float32Array(A); suma(T, 5, 11, 0.36, 0); suma(T, 7, 12, 0.3, 1); suma(T, 15, 13, 0.19, 1); suma(T, 33, 14, 0.11, 1); suma(T, 71, 15, 0.06, 1); const E = new Float32Array(A); suma(E, 14, 21, 0.4, 0); suma(E, 31, 22, 0.27, 1); suma(E, 67, 23, 0.18, 1); suma(E, 120, 24, 0.1, 0);
  // todo torcido por los ruidos anchos: ninguna celda queda redonda
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = P(Math.round(y + (C[i]! - 0.5) * 96)) * N + P(Math.round(x + (B[i]! - 0.5) * 96)); R[i] = T[j]!; G[i] = E[j]!; }
  for (const W of [R, G]) { const O = W.slice().sort(); for (let i = 0; i < A; i++) { let a = 0, b = A - 1; while (b - a > 1) { const m = (a + b) >> 1; if (O[m]! <= W[i]!) a = m; else b = m; } W[i] = a / A; } }
  const D = new Uint16Array(A * 4), h = THREE.DataUtils.toHalfFloat; for (let i = 0; i < A; i++) { D[i * 4] = h(R[i]!); D[i * 4 + 1] = h(G[i]!); D[i * 4 + 2] = h(B[i]!); D[i * 4 + 3] = h(C[i]!); }
  nubes = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.HalfFloatType); nubes.wrapS = nubes.wrapT = THREE.RepeatWrapping; nubes.magFilter = THREE.LinearFilter; nubes.minFilter = THREE.LinearMipmapLinearFilter; nubes.generateMipmaps = true; nubes.anisotropy = 4; nubes.needsUpdate = true; return nubes;
}
/** Lee el dibujo: `p` en repeticiones. */
export const nubeEn = (p: V): V => texture(dibujo(), p);
/** Una capa de nubes en `p` (repeticiones), con el sol hacia `haciaSol` y `cubre` de 0 a 1. x lo tapada, y la luz que le llega, z el espesor, w el deshilachado. */
export const capa = (p: V, haciaSol: V, cubre: V, borde = 0.16): V => {
  const w: V = nubeEn(p.mul(0.5)).toVar(), q: V = p.add(w.zw.sub(0.5).mul(0.22)).toVar(), a: V = nubeEn(q).toVar(), f: V = nubeEn(q.mul(3.3).add(0.37)).y.toVar(), u: V = cubre.oneMinus().toVar(), d: V = a.x.mul(0.8).add(f.mul(0.2)).toVar();
  const s: V = nubeEn(q.add(normalize(haciaSol.add(vec2(1e-4, 0))).mul(0.045))).x.mul(0.8).add(f.mul(0.2)), e: V = max(d.sub(u), 0).toVar();
  return vec4(smoothstep(u, u.add(borde), d), exp(max(s.sub(u), 0).mul(-2.6).sub(max(s.sub(d), 0).mul(5))), e, f);
};
