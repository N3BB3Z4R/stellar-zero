// El cañón del mundo 3. Cada nivel es un recorrido: la garganta aprieta, se abre y enseña algo. Aquí se dice a qué distancia está cada pared, cuánto sube, dónde es solo una aleta de roca y por qué grietas entra el sol.
import { fbm, noise, ridge } from './geo.ts';
import type { Level } from '../sim/types.ts';
import type { WorldLook } from './worlds.ts';
/** Pared: distancia a la pista, altura sobre ella y grosor (sin él, macizo). */
type Pared = [number, number, number?];
interface Corte { s: number; i: Pared; d: Pared; f: number }
/** Grieta por la que entra el sol: metro donde da en la pista, lado (-1 izquierda) y medio ancho. */
type Tajo = [number, number, number];
// La regla: por fuera de cada curva, abierto, que es a donde mira la cámara y donde está lo que manda; por dentro, pared.
const L: { cortes: Corte[]; tajos: Tajo[]; agua?: number }[] = [
  { // La cumbre: el sol, a la izquierda y algo detrás al salir, de frente en la Puerta de piedra y a la derecha al final
    cortes: [
      { s: -160, i: [330, 20], d: [58, 190], f: -230 }, { s: 420, i: [320, 10], d: [54, 210], f: -220 }, { s: 900, i: [330, -30], d: [66, 200], f: -230 }, { s: 1010, i: [230, 40], d: [100, 220], f: -230 }, { s: 1700, i: [220, 60], d: [120, 200], f: -220 },
      { s: 1860, i: [92, 200], d: [240, 40], f: -210 }, { s: 2260, i: [104, 220], d: [320, -20], f: -240 }, { s: 2500, i: [170, 160], d: [260, 40], f: -260 }, { s: 2700, i: [320, 0], d: [84, 220], f: -250 }, { s: 3240, i: [310, 10], d: [66, 230], f: -230 },
      { s: 3400, i: [60, 220], d: [42, 86, 26], f: -170 }, { s: 3800, i: [62, 230], d: [44, 80, 26], f: -170 }, { s: 3940, i: [92, 250], d: [290, 30], f: -240 }, { s: 5200, i: [130, 220], d: [280, 60], f: -240 }],
    tajos: [[3440, 1, 12], [3492, 1, 11], [3552, 1, 14], [3610, 1, 11], [3668, 1, 13], [3728, 1, 12], [3786, 1, 15]],
  },
  { // La garganta: selva inundada; la pared se cierra sobre los dos túneles y entre medias se abre al valle del agua
    cortes: [
      { s: -160, i: [130, 260], d: [130, 240], f: -96 }, { s: 200, i: [78, 280], d: [82, 270], f: -92 }, { s: 330, i: [58, 290], d: [60, 280], f: -90 }, { s: 480, i: [58, 270], d: [60, 280], f: -90 }, { s: 640, i: [300, -30], d: [78, 260], f: -100 }, { s: 960, i: [290, 10], d: [170, 220], f: -120 }, { s: 1540, i: [280, 60], d: [180, 220], f: -120 },
      { s: 1720, i: [62, 250], d: [62, 260], f: -96 }, { s: 1900, i: [60, 240], d: [58, 250], f: -92 }, { s: 2080, i: [330, -60], d: [84, 270], f: -100 }, { s: 3280, i: [330, -60], d: [92, 260], f: -110 },
      { s: 3420, i: [320, -10], d: [74, 250], f: -104 }, { s: 3900, i: [310, 0], d: [84, 260], f: -110 }, { s: 4120, i: [110, 250], d: [120, 240], f: -100 }, { s: 5400, i: [150, 260], d: [160, 250], f: -104 }],
    tajos: [], agua: 7,
  },
  { // El valle encendido: hora azul; un valle hondo de lucecitas con la avenida de guardianes al final
    cortes: [
      { s: -160, i: [100, 230], d: [220, 120], f: -200 }, { s: 300, i: [84, 260], d: [310, 0], f: -200 }, { s: 900, i: [96, 250], d: [300, 10], f: -210 }, { s: 1100, i: [190, 210], d: [200, 200], f: -210 }, { s: 1540, i: [170, 230], d: [230, 160], f: -210 },
      { s: 1720, i: [78, 260], d: [330, -70], f: -220 }, { s: 3380, i: [84, 270], d: [330, -70], f: -210 }, { s: 3560, i: [90, 250], d: [310, -20], f: -200 }, { s: 4400, i: [84, 260], d: [320, -10], f: -190 }, { s: 4720, i: [180, 250], d: [180, 250], f: -170 }, { s: 6200, i: [180, 240], d: [180, 240], f: -180 }],
    tajos: [],
  },
];
const sua = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
export const tajosDe = (lv: Level) => L[lv.index % 3]!.tajos;
interface Fila { f: number; w: { d: number; H: number; g: number }[]; t: { s: number; lado: number; w: number; k: number }[]; p: number }
/** Alto del terreno respecto a la calzada. `rumbo` da hacia dónde va la pista en cada metro: las grietas se abren justo en la línea del sol. */
export function canon(lv: Level, look: WorldLook, rumbo: (s: number) => number, rizos: [number, number][] = []) {
  const { cortes: C, tajos } = L[lv.index % 3]!, az = Math.atan2(look.sun[0], -look.sun[2]), seed = lv.index * 13.7, M = new Map<number, Fila>();
  const T = tajos.map(([s, lado, w]) => { const rel = az - rumbo(s) - lado * Math.PI / 2; return { s, lado, w, k: Math.max(-1.7, Math.min(1.7, -lado * Math.tan(Math.atan2(Math.sin(rel), Math.cos(rel))))) }; }); // cuánto avanza el sol a lo largo de la pista por cada metro que se aparta de ella
  const fila = (s: number): Fila => { let q = M.get(s); if (q) return q; let k = 0; while (k < C.length - 2 && C[k + 1]!.s <= s) k++; const a = C[k]!, b = C[k + 1]!, t = sua((s - a.s) / (b.s - a.s)), m = (x: number, y: number) => x + (y - x) * t;
    q = { f: m(a.f, b.f), p: 38 + noise(s * 0.0031, 2.2, seed) * 9, w: ([['i', 3.1], ['d', 8.7]] as const).map(([e, z]) => { const p = a[e], r = b[e], d = m(p[0], r[0]), ap = Math.min(1, d / 90); return { d: d + (noise(s * 0.012, z, seed) * 36 + noise(s * 0.041, z + 5, seed) * 15) * ap + Math.max(0, noise(s * 0.041, z + 5, seed)) * 9, H: m(p[1], r[1]) * (1 + noise(s * 0.0043, z, seed) * 0.35), g: m(p[2] ?? 400, r[2] ?? 400) }; }), t: T.filter((x) => Math.abs(x.s - s) < 260) };
    M.set(s, q); return q; };
  const alto = (x: number, s: number) => { const u = Math.abs(x), F = fila(s), lado = x < 0 ? -1 : 1, W = F.w[x < 0 ? 0 : 1]!, suelo = F.f + fbm(x * 0.016, s * 0.016, seed, 3) * 26, e = u - W.d; let h = e * 4; // por debajo de la calzada, cortado a pico
    if (e > 0) { const r = ridge(x * 0.0088, s * 0.0088, seed, 3), al = Math.max(0, W.H), sube = e * 2.05, top = al + r * (16 + al * 0.4); h = sube < top ? sube : top + (sube - top) * 0.1 + Math.max(0, e - 150) * 0.16 * r; // la cumbre sigue subiendo hacia atrás
      const p = F.p, q = (h + noise(s * 0.012, h * 0.006, seed + 7) * 22) / p, i = Math.floor(q), t = q - i, k = t < 0.5 ? t * 0.1 : 0.05 + (t - 0.5) * 1.9; h += ((i + k) * p - q * p) * Math.min(1, h / 14) * 0.95; } // bancales: cornisas llanas donde caben casas y árboles
    if (W.g < 390 && e > 0) h += (-64 + noise(x * 0.02, s * 0.02, seed) * 20 - h) * sua((e - W.H * 0.46 - W.g) / 50); h = Math.max(h, suelo);
    for (const t of F.t) if (t.lado === lado) { const q = Math.abs(s - t.s - (u - 14) * t.k) / (t.w * (1 + noise(u * 0.06, t.s, 3) * 0.35)); if (q < 1.35) h += (Math.min(h, -34) - h) * (1 - sua((q - 0.72) / 0.6)); }
    return h; };
  return (x: number, s: number) => { for (const [a, b] of rizos) if (s > a && s < b) { const t = (s - a) / (b - a); return alto(x, a) * (1 - t) + alto(x, b) * t; } return alto(x, s); }; // bajo un rizo el terreno pasa de un lado al otro sin más
}
/** Alto absoluto (respecto a la calzada) del agua del fondo en cada metro. */
export function agua(lv: Level): ((s: number) => number) | null { const { cortes: C, agua: A } = L[lv.index % 3]!; if (A === undefined) return null; return (s) => { let k = 0; while (k < C.length - 2 && C[k + 1]!.s <= s) k++; const a = C[k]!, b = C[k + 1]!; return a.f + (b.f - a.f) * sua((s - a.s) / (b.s - a.s)) + A; }; }
/** Reparte n columnas de cada fila según lo que mide de verdad la ladera: las paredes, que en planta no ocupan nada, se llevan casi todas. */
export function columnas(f: (x: number, s: number) => number, n: number) { const X1 = 443, D = 4, N = Math.floor((2 * X1) / D), M = new Map<number, number[]>(); return (s: number) => { let q = M.get(s); if (q) return q; const A = new Float64Array(N + 1); let y0 = f(-X1, s); for (let i = 1; i <= N; i++) { const x = -X1 + i * D, y = f(x, s); A[i] = A[i - 1]! + Math.hypot(D, (y - y0) * 1.1) * (0.35 + 1 / (1 + ((Math.abs(x) - 60) / 130) ** 2)); y0 = y; } q = []; for (let k = 0, i = 0; k < n; k++) { const t = (k / (n - 1)) * A[N]!; while (i < N - 1 && A[i + 1]! < t) i++; q.push(-X1 + (i + Math.min(1, (t - A[i]!) / Math.max(1e-6, A[i + 1]! - A[i]!))) * D); } M.set(s, q); return q; }; }
