import * as THREE from 'three/webgpu';
/** El ruido de siempre (`mx_noise_float`) leído de un cubo de 64³ que se repite cada 16: una lectura en vez de ocho sorteos por punto. */
export function cuboRuido(): THREE.Data3DTexture {
  const N = 64, P = 16, D = new Uint8Array(N * N * N), G = new Float32Array(P * P * P * 3); let s = 1337; const az = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  for (let i = 0; i < P * P * P; i++) { const z = az() * 2 - 1, a = az() * 6.2832, r = Math.sqrt(1 - z * z); G[i * 3] = r * Math.cos(a); G[i * 3 + 1] = r * Math.sin(a); G[i * 3 + 2] = z; }
  const q = P / N, F = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), g = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => { const i = ((((z % P) * P + (y % P)) * P + (x % P)) * 3); return G[i]! * dx + G[i + 1]! * dy + G[i + 2]! * dz; }, L = (a: number, b: number, t: number) => a + (b - a) * t;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x * q, Y = y * q, Z = z * q, i = X | 0, j = Y | 0, k = Z | 0, u = X - i, v = Y - j, w = Z - k, U = F(u), W = F(v), T = F(w);
    const n = L(L(L(g(i, j, k, u, v, w), g(i + 1, j, k, u - 1, v, w), U), L(g(i, j + 1, k, u, v - 1, w), g(i + 1, j + 1, k, u - 1, v - 1, w), U), W), L(L(g(i, j, k + 1, u, v, w - 1), g(i + 1, j, k + 1, u - 1, v, w - 1), U), L(g(i, j + 1, k + 1, u, v - 1, w - 1), g(i + 1, j + 1, k + 1, u - 1, v - 1, w - 1), U), W), T);
    D[(z * N + y) * N + x] = Math.max(0, Math.min(255, Math.round((n * 1.35 * 0.5 + 0.5) * 255))); }
  const t = new THREE.Data3DTexture(D, N, N, N); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
