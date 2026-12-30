// El suelo de la luna: un mapa de alturas por nivel, hecho al cargar (relieve, cráteres de 12 a 700 m y hueco para la pista), con la sombra del sol ya calculada: como no se mueve, sale nítida a cualquier distancia.
// Se dibuja con una sola malla de anillos que sigue a la nave y lee el mapa en la gráfica: un dibujo, unos 130.000 triángulos. El grano (cráteres de palmo a metros) es una baldosa que se repite a tres tamaños.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../../sim/types.ts';
import type { Curve } from '../../track/curve.ts';
import { mulberry } from '../geo.ts';
import { shared } from '../shared.ts';
type V = any;
const { Fn, abs, attribute, cameraPosition, cameraViewMatrix, clamp, dot, float, floor, fract, fwidth, ivec2, max, min, mix, normalize, positionGeometry, positionLocal, positionWorld, smoothstep, texture, textureLoad, varying, vec2, vec3, vec4 } = TSL as any;

/** Cámara, para los anillos; y el sol del nivel. */
export const uLuna = shared(new THREE.Vector3());
/** El suelo se curva a partir de `CERCA` metros: es lo que da horizonte. La misma cuenta en la malla y en lo que se apoya. */
const CERCA = 450, CAE = 42000;
export const caida = (d: number) => { const e = Math.max(0, d - CERCA); return (e * e) / CAE; };

/** Un cráter: centro, radio, frescura de 0 a 1. */
export interface Crater { x: number; z: number; r: number; f: number }
/** Perfil de un cráter de radio 1, en unidades de radio: cuenco, borde y manto que se apaga. */
const perfil = (t: number, r: number, f: number) => {
  const hondo = (r > 260 ? 0.2 : r > 90 ? 0.3 : 0.38) * f, labio = 0.075 * f;
  if (t < 1) { const plano = r > 260 ? Math.min(1, Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2)) : 1 - t * t, gradas = r > 260 && t > 0.45 ? Math.sin(t * 26) * 0.006 * f : 0, pico = r > 260 && t < 0.2 ? 0.11 * f * (1 - (t / 0.2) ** 2) ** 2 : 0; return labio * Math.min(1, t * t * t * 1.05) - hondo * (t < 0.42 && r > 260 ? 1 : plano) + gradas + pico; }
  return labio / (t * t * t);
};

/** Tablas por cráter (perfil, contorno y rayos), y ángulo aproximado de 0 a 512: con senos por punto, el suelo tardaba siete segundos. */
const TP = new Float32Array(772), TA = new Float32Array(514), TR = new Float32Array(514), PASO = Math.PI / 256;
const angulo = (y: number, x: number) => { const ax = Math.abs(x), ay = Math.abs(y), m = ax > ay ? ay / (ax || 1) : ax / (ay || 1), b = m * (0.9724 - 0.1919 * m * m), c = ax > ay ? b : Math.PI / 2 - b, d = x < 0 ? Math.PI - c : c; return Math.max(0, Math.min(512, ((y < 0 ? -d : d) / PASO + 256.5) | 0)); };

/** Capa de relieve suave: valores al azar en una malla de paso `l`, unidos con curva. Con `gira`, la malla se cierra sobre sí misma. */
function capa(H: Float32Array, W: number, D: number, q: number, l: number, amp: number, seed: number, peso?: Float32Array, gira = false) {
  const r = mulberry(seed), gx = gira ? Math.round((W * q) / l) : Math.ceil((W * q) / l) + 4, gz = gira ? Math.round((D * q) / l) : Math.ceil((D * q) / l) + 4, G = new Float32Array(gx * gz); for (let i = 0; i < G.length; i++) G[i] = r() * 2 - 1;
  const fila = new Float32Array(gx), b = (t: number) => [(1 - t) ** 3 / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, (t * t * t) / 6], X = new Int32Array(W), B = new Float32Array(W * 4), paso = gira ? gx / W : q / l; amp *= 2.2;
  for (let i = 0; i < W; i++) { const u = i * paso, k = Math.floor(u); X[i] = k; B.set(b(u - k), i * 4); }
  for (let j = 0; j < D; j++) { const v = j * (gira ? gz / D : q / l), k = Math.floor(v), c = b(v - k); for (let i = 0; i < gx; i++) { let a = 0; for (let m = 0; m < 4; m++) a += G[((k + m) % gz) * gx + i]! * c[m]!; fila[i] = a; } for (let i = 0; i < W; i++) { const x = X[i]!, o = i * 4, a = fila[x % gx]! * B[o]! + fila[(x + 1) % gx]! * B[o + 1]! + fila[(x + 2) % gx]! * B[o + 2]! + fila[(x + 3) % gx]! * B[o + 3]!, n = j * W + i; H[n]! += a * amp * (peso ? peso[n]! : 1); } }
}
/** Sombra de un sol bajo: se recorre el mapa de cara al sol arrastrando la altura de su rayo. Devuelve cuánto asoma cada punto por encima de la sombra (negativo, a oscuras). */
function sombrea(H: Float32Array, W: number, D: number, q: number, sol: THREE.Vector3, vueltas = 1) {
  const S = new Float32Array(W * D).fill(-1e6), h = Math.hypot(sol.x, sol.z) || 1e-6, dx = sol.x / h, dz = sol.z / h, tan = sol.y / h, porX = Math.abs(dx) >= Math.abs(dz), N = porX ? W : D, M = porX ? D : W, m = porX ? dx : dz, l = (porX ? dz : dx) / Math.abs(m), baja = (q / Math.abs(m)) * tan, dir = m > 0 ? -1 : 1, id = porX ? (i: number, j: number) => j * W + i : (i: number, j: number) => i * W + j;
  for (let v = 0; v < vueltas; v++) for (let a = 0; a < N; a++) { const i = dir > 0 ? a : N - 1 - a; let p = i - dir; if (p < 0 || p >= N) { if (vueltas === 1) continue; p = (p + N) % N; } for (let j = 0; j < M; j++) { const y = j + l; let j0 = Math.floor(y); const f = y - j0; let j1 = j0 + 1; if (vueltas > 1) { j0 = (j0 + M) % M; j1 = (j1 + M) % M; } else { j0 = Math.max(0, Math.min(M - 1, j0)); j1 = Math.max(0, Math.min(M - 1, j1)); } const A = id(p, j0), B = id(p, j1); S[id(i, j)] = Math.max(H[A]!, S[A]!) * (1 - f) + Math.max(H[B]!, S[B]!) * f - baja; } }
  for (let i = 0; i < S.length; i++) S[i] = H[i]! - S[i]!; return S;
}

/** Baldosa de grano: relieve y cráteres que casan por los bordes. Guarda pendiente, claridad y sombra. La pendiente no depende del tamaño, así que la misma sirve a tres escalas. */
function baldosa(sol: THREE.Vector3) {
  const N = 1024, H = new Float32Array(N * N), r = mulberry(4021); for (const [l, a, s] of [[128, 2.2, 1], [48, 1.1, 2], [20, 0.55, 3], [8, 0.3, 4], [4, 0.17, 5]] as const) capa(H, N, N, 1, l, a, s, undefined, true);
  for (let k = 0; k < 1500; k++) { const R = Math.min(120, 3.2 / Math.pow(r() * 0.9985 + 0.0015, 0.56)), f = (0.12 + 0.88 * r() ** 2.6) * (R > 60 ? 0.6 : 1), cx = r() * N, cz = r() * N, e = Math.ceil(R * 2.2); for (let j = -e; j <= e; j++) for (let i = -e; i <= e; i++) { const x = Math.floor(cx) + i, z = Math.floor(cz) + j, ex = x - cx, ez = z - cz, t = Math.sqrt(ex * ex + ez * ez) / R; if (t > 2.2) continue; H[((z + N) % N) * N + ((x + N) % N)]! += perfil(t, 1, f) * R * 0.8 * (t > 1 ? 1 - (t - 1) / 1.2 : 1); } }
  const S = sombrea(H, N, N, 1, sol, 2), d = new Uint8Array(N * N * 4), c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, gx = (H[j * N + ((i + 1) % N)]! - H[j * N + ((i + N - 1) % N)]!) / 2, gz = (H[((j + 1) % N) * N + i]! - H[((j + N - 1) % N) * N + i]!) / 2, lap = H[j * N + ((i + 3) % N)]! + H[j * N + ((i + N - 3) % N)]! + H[((j + 3) % N) * N + i]! + H[((j + N - 3) % N) * N + i]! - 4 * H[o]!; d.set([c(128 + gx * 110), c(128 + gz * 110), c(128 - lap * 22), c(128 + S[o]! * 60)], o * 4); }
  const T = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 8; T.needsUpdate = true; return T;
}

export interface Hueco { s0: number; s1: number; /** medio ancho despejado y cuánto baja el suelo ahí */ ancho: number; hondo: number }
export class Suelo {
  W: number; D: number; q: number; x0: number; z0: number; H: Float32Array; pts: Float32Array; crateres: Crater[] = []; private alt: THREE.DataTexture; private dat: THREE.DataTexture; grano: THREE.DataTexture; private sol: THREE.Vector3; mat: THREE.MeshStandardNodeMaterial; malla: THREE.Mesh;
  /** Altura media de la pista cerca de cada punto, para el horizonte. */ y0 = 0;
  constructor(lv: Level, cu: Curve, hy: (s: number) => number, sol: THREE.Vector3, puestos: Crater[] = [], huecos: Hueco[] = []) {
    this.sol = sol.clone().normalize(); const o = new Float64Array(12), P: number[] = []; let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9;
    // por dónde va la pista: punto, medio ancho y lo más bajo que se pisa
    for (let s = -90; s < lv.length + 500; s += 8) { const k = Math.max(0, Math.floor(s / 16)); let y = 1e9, w = 9; for (const id of lv.bIndex[Math.min(k, lv.bIndex.length - 1)] ?? []) { const b = lv.blocks[id]!; if (b.role !== 'floor' || b.s0 > s + 10 || b.s1 < s - 10) continue; y = Math.min(y, b.y0, b.y1); w = Math.max(w, -b.x0, b.x1); } if (y > 1e8) y = hy(s); let hondo = 8.5; for (const h of huecos) if (s > h.s0 - 30 && s < h.s1 + 30) { w = Math.max(w, h.ancho); hondo = Math.max(hondo, h.hondo); } cu.at(s, 0, y, o as any); const X = o[0]!, Z = o[2]!; P.push(X, o[1]! - hondo, Z, w); ax = Math.min(ax, X); bx = Math.max(bx, X); az = Math.min(az, Z); bz = Math.max(bz, Z); }
    this.pts = new Float32Array(P); const n = P.length / 4, M = 1500; this.x0 = ax - M; this.z0 = az - M; const LX = bx - ax + 2 * M, LZ = bz - az + 2 * M, q = (this.q = Math.max(4, Math.sqrt((LX * LZ) / 2.6e6))), W = (this.W = Math.ceil(LX / q)), D = (this.D = Math.ceil(LZ / q)), H = (this.H = new Float32Array(W * D)), peso = new Float32Array(W * D);
    // altura de base (la de la pista, repartida) y peso del relieve, en una malla gruesa
    { const e = 64, gw = Math.ceil((W * q) / e) + 2, gd = Math.ceil((D * q) / e) + 2, B = new Float32Array(gw * gd), C = new Float32Array(gw * gd); for (let j = 0; j < gd; j++) for (let i = 0; i < gw; i++) { const x = this.x0 + i * e, z = this.z0 + j * e; let a = 0, b = 0, m = 1e18; for (let k = 0; k < n; k += 6) { const d = (P[k * 4]! - x) ** 2 + (P[k * 4 + 2]! - z) ** 2, w = 1 / (d + 6000) ** 2; a += P[k * 4 + 1]! * w; b += w; if (d < m) m = d; } B[j * gw + i] = a / b; C[j * gw + i] = Math.sqrt(m); }
      for (let j = 0; j < D; j++) { const v = (j * q) / e, y = Math.floor(v), g = v - y; for (let i = 0; i < W; i++) { const u = (i * q) / e, x = Math.floor(u), f = u - x, a = y * gw + x, l = (T: Float32Array) => (T[a]! * (1 - f) + T[a + 1]! * f) * (1 - g) + (T[a + gw]! * (1 - f) + T[a + gw + 1]! * f) * g, d = l(C); H[j * W + i] = l(B); peso[j * W + i] = 0.12 + 0.88 * Math.min(1, Math.max(0, (d - 40) / 420)); } } }
    capa(H, W, D, q, 760, 62, lv.index + 11, peso); capa(H, W, D, q, 290, 20, lv.index + 12, peso); capa(H, W, D, q, 110, 5, lv.index + 13, peso); capa(H, W, D, q, 38, 1.1, 14); capa(H, W, D, q, 15, 0.35, 15);
    // cráteres: muchos pequeños y pocos grandes; los puestos a mano, enteros
    const r = mulberry(lv.index * 71 + 5), area = LX * LZ, claro = new Float32Array(W * D).fill(1), K = this.crateres; for (let k = 0, N = Math.min(5200, area / 6200); k < N; k++) { const R = Math.min(420, 13 / Math.pow(r() * 0.9994 + 0.0006, 0.54)); K.push({ x: this.x0 + r() * LX, z: this.z0 + r() * LZ, r: R, f: 0.16 + 0.84 * r() ** 2.1 }); }
    K.push(...puestos); K.sort((a, b) => b.r - a.r);
    for (const c of K) { let d = 1e18; if (c.r > 40 && !puestos.includes(c)) for (let k = 0; k < n; k += 3) d = Math.min(d, (P[k * 4]! - c.x) ** 2 + (P[k * 4 + 2]! - c.z) ** 2); if (Math.sqrt(d) < c.r * 1.15) c.f *= 0.3; /* bajo la pista, los grandes van gastados */
      const e = c.r * 3, rayos = c.f > 0.86 && c.r > 24, E = rayos ? c.r * 7 : e, i0 = Math.max(0, Math.floor((c.x - E - this.x0) / q)), i1 = Math.min(W - 1, Math.ceil((c.x + E - this.x0) / q)), j0 = Math.max(0, Math.floor((c.z - E - this.z0) / q)), j1 = Math.min(D - 1, Math.ceil((c.z + E - this.z0) / q)), fa = r() * 6, r2 = 1 / (c.r * c.r);
      const gr = c.r > 24, tb = c.r > 40, lim = rayos ? 49 : gr ? 10.9 : 9;
      if (tb) for (let k = 0; k < 770; k++) { const g = k / 256; TP[k] = perfil(g, c.r, c.f) * c.r * (g > 2 ? Math.max(0, 3 - g) : 1); }
      if (gr) for (let k = 0; k <= 512; k++) { const a = k * PASO - Math.PI; TA[k] = 1 / (1 + 0.05 * Math.sin(a * 3 + fa) + 0.035 * Math.sin(a * 7 + fa * 3)); if (rayos) TR[k] = 0.22 + 0.936 * Math.max(0, Math.sin(a * 5 + fa) * 0.5 + Math.sin(a * 11 + fa * 2) * 0.5); }
      for (let j = j0; j <= j1; j++) { const z = this.z0 + j * q - c.z, zz = z * z; for (let i = i0; i <= i1; i++) {
        const x = this.x0 + i * q - c.x, t2 = (x * x + zz) * r2; if (t2 > lim) continue; const t = Math.sqrt(t2), o2 = j * W + i, ia = gr ? angulo(z, x) : 0, g = gr ? t * TA[ia]! : t;
        if (g < 3) { if (tb) { const u = g * 256, k = u | 0; H[o2]! += TP[k]! + (TP[k + 1]! - TP[k]!) * (u - k); } else H[o2]! += perfil(g, c.r, c.f) * c.r * (g > 2 ? 3 - g : 1); }
        if (rayos) { const v = 1 - t / 7; claro[o2]! += v * Math.sqrt(v) * TR[ia]! * (t < 1 ? 0.6 : 1); }
      } } }
    // los cráteres que se corren: el terreno los abraza por debajo y por fuera llega a ras de su borde
    const dentro = new Set<number>(); { const cr = ((lv as any).crateres ?? []) as { s0: number; s1: number; cx: number; W: number; H: number; f: number; ent: number; sal: number }[], su = (v: number) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, cerca = new Float32Array(cr.length ? W * D : 0).fill(1e9), pide = new Float32Array(cerca.length);
      for (const [n0, c] of cr.entries()) { const b = lv.blocks.find((z) => (z as any).crater === n0); if (!b) continue; for (let k = 0; k < n; k++) { const s = -90 + k * 8; if (s > c.s0 - 6 && s < c.s1 + 6) dentro.add(k); } for (let s = c.s0; s <= c.s1; s += 14) { cu.at(s, c.cx, b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / (b.s1 - b.s0), o as any); const X = o[0]!, Y = o[1]!, Z = o[2]!, h = c.H * su((s - c.s0) / c.ent) * (c.sal ? su((c.s1 - s) / c.sal) : 1), R = c.W + 230, i0 = Math.max(0, Math.floor((X - R - this.x0) / q)), i1 = Math.min(W - 1, Math.ceil((X + R - this.x0) / q)), j0 = Math.max(0, Math.floor((Z - R - this.z0) / q)), j1 = Math.min(D - 1, Math.ceil((Z + R - this.z0) / q)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const ex = this.x0 + i * q - X, ez = this.z0 + j * q - Z, d2 = ex * ex + ez * ez, a = j * W + i, lim = Math.min(230, cerca[a]!) + c.W; if (lim <= 0 || d2 >= lim * lim) continue; const d = Math.sqrt(d2), e = d - c.W; const u = Math.max(0, Math.min(1, (d - q - c.f) / (c.W - c.f))); cerca[a] = e; pide[a] = Y + (e > 0 ? h - 3 - e * 0.05 : h * u * u - 5.5); } } }
      for (let a = 0; a < cerca.length; a++) if (cerca[a]! < 230) { const k = su((cerca[a]! - 14) / 210); H[a] = pide[a]! * (1 - k) + H[a]! * k; } }
    // el hueco de la pista: nada sube más que ella
    for (let k = 0; k < n; k++) { if (dentro.has(k)) continue; const X = P[k * 4]!, Y = P[k * 4 + 1]!, Z = P[k * 4 + 2]!, w = P[k * 4 + 3]! + 5, R = w + 80, i0 = Math.max(0, Math.floor((X - R - this.x0) / q)), i1 = Math.min(W - 1, Math.ceil((X + R - this.x0) / q)), j0 = Math.max(0, Math.floor((Z - R - this.z0) / q)), j1 = Math.min(D - 1, Math.ceil((Z + R - this.z0) / q)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const ex = this.x0 + i * q - X, ez = this.z0 + j * q - Z, d2 = ex * ex + ez * ez; if (d2 > R * R) continue; const d = Math.sqrt(d2), e = Math.max(0, d - w), y = Y + 0.012 * e * e + e * 0.05, o2 = j * W + i; if (H[o2]! > y) H[o2] = y; } }
    this.y0 = 0; for (let k = 0; k < n; k++) this.y0 += P[k * 4 + 1]! / n;
    const S = sombrea(H, W, D, q, this.sol), F = new Uint16Array(W * D * 4), hf = THREE.DataUtils.toHalfFloat, mar = new Float32Array(W * D); capa(mar, W, D, q, 520, 1, 77); capa(mar, W, D, q, 170, 0.5, 78);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const o2 = j * W + i, a = i ? o2 - 1 : o2, b = i < W - 1 ? o2 + 1 : o2, c = j ? o2 - W : o2, d = j < D - 1 ? o2 + W : o2, k = Math.max(0, Math.min(1, mar[o2]! * 0.9 + 0.5)); F[o2 * 4] = hf((H[b]! - H[a]!) / (2 * q)); F[o2 * 4 + 1] = hf((H[d]! - H[c]!) / (2 * q)); F[o2 * 4 + 2] = hf(Math.max(-30, Math.min(30, S[o2]!))); F[o2 * 4 + 3] = hf(Math.min(2.4, claro[o2]!) * (0.66 + 0.5 * k * k * (3 - 2 * k))); }
    const T = (d: any, f: THREE.PixelFormat, t: THREE.TextureDataType, m: THREE.MagnificationTextureFilter) => { const x = new THREE.DataTexture(d, W, D, f, t); x.magFilter = m; x.minFilter = m as any; x.generateMipmaps = false; x.needsUpdate = true; return x; };
    this.alt = T(H, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter); this.dat = T(F, THREE.RGBAFormat, THREE.HalfFloatType, THREE.LinearFilter); this.grano = baldosa(this.sol); this.mat = this.material(); this.malla = this.anillos();
  }
  /** Altura del suelo, sin la curvatura. */
  y(x: number, z: number) { const u = Math.max(0, Math.min(this.W - 1.01, (x - this.x0) / this.q)), v = Math.max(0, Math.min(this.D - 1.01, (z - this.z0) / this.q)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, H = this.H, a = j * this.W + i; return (H[a]! * (1 - f) + H[a + 1]! * f) * (1 - g) + (H[a + this.W]! * (1 - f) + H[a + this.W + 1]! * f) * g; }
  /** Metros en planta hasta el borde de la calzada. */
  lejos(x: number, z: number) { let m = 1e9; const P = this.pts; for (let k = 0; k < P.length; k += 4) { const d = Math.hypot(P[k]! - x, P[k + 2]! - z) - P[k + 3]!; if (d < m) m = d; } return m; }
  private anillos() {
    const N = 128, p: number[] = [], c: number[] = [], I: number[] = []; for (let l = 0; l < 6; l++) { const e = 3 * 2 ** l, h = N / 2, id = (i: number, j: number) => b + (j + h) * (N + 1) + i + h, b = p.length / 3; for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) { p.push(i * e, 0, j * e); c.push(e); } const k = l ? h / 2 - 2 : 0; for (let j = -h; j < h; j++) for (let i = -h; i < h; i++) { if (i >= -k && i < k && j >= -k && j < k) continue; I.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('cel', new THREE.Float32BufferAttribute(c, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(I); const m = new THREE.Mesh(g, this.mat); m.name = 'suelo-lunar'; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.userData.own = [this.alt, this.dat, this.grano]; return m;
  }
  private material() {
    const m = new THREE.MeshStandardNodeMaterial(), org = vec2(this.x0, this.z0), dim = vec2(this.W, this.D), q = this.q; m.name = 'suelo-lunar'; m.fog = false;
    m.positionNode = Fn(() => {
      const c: V = attribute('cel', 'float'), g: V = positionGeometry.xz, base = floor(uLuna.xz.div(c.mul(2))).mul(c.mul(2)), k = smoothstep(0.72, 0.94, max(abs(g.x), abs(g.y)).div(c.mul(64))), odd = fract(g.div(c.mul(2)).add(0.25)).sub(0.25).mul(2).mul(c), p = base.add(g).sub(odd.mul(k)).toVar();
      const t = clamp(p.sub(org).div(q), vec2(0), dim.sub(1.01)).toVar(), i = floor(t).toVar(), f = t.sub(i).toVar(), h = (a: number, b: number): V => textureLoad(this.alt, ivec2(i.add(vec2(a, b)))).r, y = mix(mix(h(0, 0), h(1, 0), f.x), mix(h(0, 1), h(1, 1), f.x), f.y), e = max(p.sub(uLuna.xz).length().sub(CERCA), 0);
      return vec3(p.x, y.sub(e.mul(e).div(CAE)), p.y);
    })();
    const P: V = positionWorld, d: V = texture(this.dat, P.xz.sub(org).div(q).add(0.5).div(dim)).toVar(); this.viste(m, P.xz, d.xy, d.z, d.w, float(1)); return m;
  }
  /** Piel de regolito para cualquier malla: `p`, metros en planta; `g`, pendiente; `s`, metros que asoma sobre la sombra; `a`, claridad. */
  viste(m: THREE.MeshStandardNodeMaterial, p: V, g: V, s: V, a: V, k: V) {
    const sol = vec3(this.sol.x, this.sol.y, this.sol.z), T = this.grano;
    const f = Fn(() => {
      const t1: V = texture(T, p.div(23.7)).toVar(), t2: V = texture(T, p.div(131).add(0.37)).toVar(), t3: V = texture(T, p.div(719).add(0.71)).toVar(), dis = cameraPosition.sub(positionWorld).length(), c1 = smoothstep(420, 60, dis), c3 = smoothstep(160, 900, dis);
      const G = g.add(t1.xy.sub(0.502).mul(2.32).mul(c1.mul(0.75))).add(t2.xy.sub(0.502).mul(2.32).mul(0.85)).add(t3.xy.sub(0.502).mul(2.32).mul(c3.mul(0.55))).toVar(), n = normalize(vec3(G.x.negate(), 1, G.y.negate())).toVar();
      const v = normalize(cameraPosition.sub(positionWorld)), mu0 = max(dot(n, sol), 0), mu = max(dot(n, v), 0);
      // sombras: la del mapa y las del grano, con el borde de un píxel
      const w = fwidth(s).mul(0.8).add(0.12), l0 = smoothstep(w.negate(), w, s), l = (t: V, c: V): V => { const e = fwidth(t.w).mul(0.7).add(0.012); return mix(float(1), smoothstep(float(0.5).sub(e), float(0.5).add(e), t.w), c); }, luz = l0.mul(l(t1, c1)).mul(l(t2, float(1))).mul(l(t3, c3)).toVar();
      // el polvo lunar no apaga hacia el horizonte como la cal: devuelve casi lo mismo se mire como se mire
      const tono = float(0.135).mul(a).mul(t1.z.sub(0.5).mul(0.55).mul(c1).add(t2.z.sub(0.5).mul(0.5)).add(1)), ley = min(float(0.62).div(mu0.add(mu).add(0.1)), 2.1); return vec4(n, tono.mul(ley).mul(luz)).add(vec4(0, 0, 0, 0));
    })().toVar();
    const col = vec3(1, 0.985, 0.965); m.colorNode = col.mul(f.w).mul(k); m.roughnessNode = float(1); m.metalnessNode = float(0); m.normalNode = normalize(cameraViewMatrix.mul(vec4(f.xyz, 0)).xyz);
    /* a la sombra solo llega la luz de la Tierra */ m.emissiveNode = vec3(0.42, 0.62, 1).mul(a.mul(0.0075)).mul(f.y).mul(k); void varying; void positionLocal;
  }
  dispose() { this.alt.dispose(); this.dat.dispose(); this.grano.dispose(); this.mat.dispose(); this.malla.geometry.dispose(); }
}
