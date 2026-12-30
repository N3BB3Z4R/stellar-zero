// El dibujo del agua del mundo 8: una textura que se calcula una vez y se repite a varias escalas. La usan la riada, los montes y la lámina de agua que cruza la calzada.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { abs, float, max, mix, positionView, smoothstep, texture, time, vec2, vec3 } = TSL as any;
type V = any;
/** Dibujo del agua, periódico: rojo y verde la pendiente, azul la altura, alfa la espuma (celdas rotas, como la de verdad). */
let dibujo: THREE.DataTexture | null = null;
function textura() {
  if (dibujo) return dibujo; const N = 512, h = new Float32Array(N * N), e = new Float32Array(N * N), D = new Uint8Array(N * N * 4), az = (x: number, y: number, k: number) => { let a = Math.imul(x * 374761393 + y * 668265263 + k * 1274126177, 1103515245); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
  const oct = (F: number, amp: number, k: number, cresta: boolean) => { const T = new Float32Array(F * F * 2); for (let i = 0; i < F * F; i++) { const a = az(i % F, (i / F) | 0, k) * 6.2832; T[i * 2] = Math.cos(a); T[i * 2 + 1] = Math.sin(a); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * F, w = (y / N) * F, i = u | 0, j = w | 0, a = u - i, b = w - j, g = (p: number, q: number) => { const c = (((j + q) % F) * F + ((i + p) % F)) * 2; return T[c]! * (a - p) + T[c + 1]! * (b - q); }, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10), v = (g(0, 0) * (1 - s) + g(1, 0) * s) * (1 - t) + (g(0, 1) * (1 - s) + g(1, 1) * s) * t; h[y * N + x]! += amp * (cresta ? 0.5 - Math.abs(v) * 1.6 : v); } };
  oct(5, 1, 1, false); oct(9, 0.55, 2, true); oct(18, 0.3, 3, true); oct(37, 0.15, 4, true); oct(74, 0.07, 5, false);
  const celda = (F: number, amp: number, k: number) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = h[y * N + x]! * 0.7, u = (x / N) * F + a, w = (y / N) * F + a * 0.6, i = Math.floor(u), j = Math.floor(w); let d1 = 9, d2 = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = (((i + p) % F) + F) % F, r = (((j + q) % F) + F) % F, dx = i + p + az(c, r, k) - u, dy = j + q + az(c, r, k + 7) - w, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } e[y * N + x]! += amp * Math.max(0, 1 - (d2 - d1) * 2.1); } };
  celda(11, 0.5, 11); celda(27, 0.32, 12); celda(61, 0.18, 13);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + ((x + 1) % N)]! - h[y * N + ((x + N - 1) % N)]!, dy = h[((y + 1) % N) * N + x]! - h[((y + N - 1) % N) * N + x]!, c = (v: number) => Math.max(0, Math.min(255, v * 255)); D[i * 4] = c(0.5 + dx * 4); D[i * 4 + 1] = c(0.5 + dy * 4); D[i * 4 + 2] = c(0.42 + h[i]! * 0.55); D[i * 4 + 3] = c(e[i]!); }
  dibujo = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); dibujo.wrapS = dibujo.wrapT = THREE.RepeatWrapping; dibujo.magFilter = THREE.LinearFilter; dibujo.minFilter = THREE.LinearMipmapLinearFilter; dibujo.generateMipmaps = true; dibujo.anisotropy = 8; dibujo.needsUpdate = true; return dibujo;
}
/** Lee el dibujo a `x`, `y` metros por repetición, corriendo con el agua. */
export const lee = (p: V, x: number, y: number, dx = 0): V => texture(textura(), p.div(vec2(x, y)).add(vec2(dx, dx * 0.37)));

/** Agua que cruza la calzada y frena: lámina clara que corre de lado, hoyuelos, hilos de espuma y un rompiente blanco en los bordes. `u` en metros, `borde` y `fin` la distancia a los lados y a los extremos. */
export function lamina(u: V, borde: V, fin: V, piso: V) {
  const lej: V = positionView.z.negate().toVar(), cerca: V = smoothstep(150, 25, lej).toVar(), p: V = vec2(u.y.add(u.x.mul(0.35)), u.x.sub(time.mul(11))).toVar(), a: V = lee(p, 19, 37).toVar(), b: V = lee(p, 6.5, 11, 0.37).toVar(), g: V = lee(p, 53, 61, 0.6).z.toVar();
  const orla: V = max(smoothstep(1.7, 0.15, borde), smoothstep(3.6, 0.4, fin)).toVar(), hay: V = max(orla.mul(0.8), smoothstep(0.42, 0.66, g.mul(0.55).add(a.z.mul(0.45))).mul(0.5)).toVar(), red: V = a.w.mul(0.6).add(b.w.mul(0.4)).toVar(), esp: V = smoothstep(float(0.96).sub(hay), float(1.26).sub(hay), red.add(0.13)).toVar();
  const hondo: V = smoothstep(0.28, 0.66, a.z.mul(0.6).add(b.z.mul(0.4))).toVar(), azul: V = mix(vec3(0.015, 0.2, 0.2), vec3(0.09, 0.5, 0.46), hondo), col: V = mix(mix(piso.mul(vec3(0.25, 0.6, 0.6)), azul, 0.78), vec3(0.62, 0.78, 0.78), esp.mul(0.9));
  return { col, rough: mix(float(0.06), float(0.55), esp), nxy: a.xy.sub(0.5).mul(0.5).add(b.xy.sub(0.5).mul(0.45).mul(cerca)).mul(esp.mul(0.6).oneMinus()), em: mix(azul.mul(0.34), vec3(0.13, 0.19, 0.19), esp).mul(abs(hondo).mul(0.5).add(0.6)) };
}
