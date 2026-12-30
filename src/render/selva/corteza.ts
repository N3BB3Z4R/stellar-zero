// El dibujo de la corteza: placas largas separadas por grietas hondas, con su fibra. Se calcula una vez y se repite; mide 14 m alrededor del tronco por 28 a lo largo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
type V = any; const { texture, vec2 } = TSL as any;
let dibujo: THREE.DataTexture | null = null;
/** Rojo y verde, la pendiente; azul, la altura (0 el fondo de la grieta); alfa, el tono de cada placa. */
function textura() {
  if (dibujo) return dibujo; const N = 512, h = new Float32Array(N * N), id = new Float32Array(N * N), az = (x: number, y: number, k: number) => { let a = Math.imul(x * 374761393 + y * 668265263 + k * 1274126177, 1103515245); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
  const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** Ruido periódico de X × Y celdas. */
  const ruido = (u: number, v: number, X: number, Y: number, k: number) => { const x = u * X, y = v * Y, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p: number, r: number) => az((((i + p) % X) + X) % X, (((j + r) % Y) + Y) % Y, k); return (q(0, 0) * (1 - s) + q(1, 0) * s) * (1 - t) + (q(0, 1) * (1 - s) + q(1, 1) * s) * t; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u0 = x / N, v0 = y / N, wx = (ruido(u0, v0, 6, 5, 1) - 0.5) * 0.09 + (ruido(u0, v0, 17, 13, 2) - 0.5) * 0.035, wy = (ruido(u0, v0, 9, 6, 3) - 0.5) * 0.1, X = 8, Y = 4, u = (u0 + wx) * X, i = Math.floor(u);
    // placas largas al tresbolillo: la frontera entre las dos más cercanas es la grieta
    let d1 = 9, d2 = 9, c = 0; for (let p = -2; p <= 2; p++) { const I = i + p, k = ((I % X) + X) % X, v = (v0 + wy) * Y + (k % 2) * 0.5, j = Math.floor(v); for (let q = -1; q <= 1; q++) { const J = (((j + q) % Y) + Y) % Y, dx = I + 0.5 + (az(k, J, 4) - 0.5) * 0.75 - u, dy = (j + q + 0.5 + (az(k, J, 5) - 0.5) * 0.7 - v) * 0.8, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; c = az(k, J, 6); } else if (d < d2) d2 = d; } }
    const b = d2 - d1, fib = ruido(u0 + wx * 0.7, v0, 74, 9, 7) * 0.55 + ruido(u0 + wx, v0, 150, 22, 8) * 0.45, corte = sm(0.62, 0.74, ruido(u0, v0 + wx * 0.8, 10, 46, 9)); // grietas menudas de través
    h[y * N + x] = sm(0.015, 0.2, b + (fib - 0.5) * 0.07) * (0.5 + 0.28 * c + 0.14 * sm(0.15, 0.7, b)) * (1 - 0.16 * corte) + (fib - 0.5) * 0.2 + 0.08; id[y * N + x] = c;
  }
  const D = new Uint8Array(N * N * 4), en = (v: number) => Math.max(0, Math.min(255, v * 255)); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; D[i * 4] = en(0.5 + (h[y * N + ((x + 1) % N)]! - h[y * N + ((x + N - 1) % N)]!) * 1.5); D[i * 4 + 1] = en(0.5 + (h[((y + 1) % N) * N + x]! - h[((y + N - 1) % N) * N + x]!) * 1.5); D[i * 4 + 2] = en(h[i]!); D[i * 4 + 3] = en(id[i]!); }
  dibujo = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); dibujo.wrapS = dibujo.wrapT = THREE.RepeatWrapping; dibujo.magFilter = THREE.LinearFilter; dibujo.minFilter = THREE.LinearMipmapLinearFilter; dibujo.generateMipmaps = true; dibujo.anisotropy = 8; dibujo.needsUpdate = true; return dibujo;
}
/** Metros que mide el dibujo alrededor y a lo largo. */
export const VUELTA = 14;
export const corteza = (p: V): V => texture(textura(), p.div(vec2(VUELTA, VUELTA * 2)));
