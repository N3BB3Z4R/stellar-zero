// La manga: la ola de Coronación en cualquier materia y para cualquier mapa. Una cabeza que sale de detrás, adelanta a la nave por fuera de la pista y, si se le pide, se cierra por encima hasta dejarte dentro. Va por metros de pista, no por reloj.
//   const m = new Manga(t, q, { at: 3200, materia: 'nieve', forma: 'tubo' }); return { mueve: m.mueve }; // en src/decorado/<id>.ts: con esto está el momento entero, remate incluido (fx/remate.ts)
// Formas: «muro», dos paredes abiertas que te adelantan y se van por delante, como la de Coronación; «tubo», se cierra sobre ti y sales por su boca (con un solo lado, la ola rompe por encima y cae al otro);
// «cortina», cae desde lo alto a los dos lados y te deja un túnel, de `at` a `at + dentro`: lo que la suelta (una ballena, una cuchara, una presa) lo pone el mapa a `alto` metros.
// Para verla en cualquier mapa sin tocar nada, en 5180: ?nivel=0&manga=nieve,tubo,2000 (materia, forma, metro y, si se quiere, lado).
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { pasa, type Golpe, type Voz } from '../fx/remate.ts';
import type { Taller } from './caida.ts';
import { lee } from './dibujo-agua.ts';
import { borbota, borbotaEn } from './dibujo-nube.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { BOLA, GASOLINA, HONGO, HUMO, LLAMA, Nubarron, RACIMO, SUELTO, type Bocanada } from './nubarron.ts';
import type { Presta } from './propio.ts';
import { shared } from './shared.ts';
const { Discard, Fn, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, int, interleavedGradientNoise, ivec2, length, max, min, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, reflect, screenCoordinate, select, sin, smoothstep, textureLoad, varying, vec2, vec3 } = TSL as any;
type V = any; type C3 = [number, number, number];
export type Materia = 'agua' | 'nieve' | 'arena' | 'luna' | 'ceniza' | 'vapor' | 'tierra' | 'lava' | 'fuego';
export interface Opciones {
  /** metro en que te alcanza y da el golpe */ at: number; materia: Materia; /** muro */ forma?: 'muro' | 'tubo' | 'cortina'; /** dos */ lados?: 'dos' | 'izquierda' | 'derecha';
  /** metros que te tiene dentro (muro 230, tubo 240, cortina 200) */ dentro?: number; /** a medida: metros desde `at` y cuánto le saca la cabeza a la nave */ guion?: [number, number][];
  /** metros de la cresta sobre la calzada (muro 9, tubo 15: el techo queda diez más arriba; cortina 34, de donde cae) */ alto?: number; /** metros del eje al pie de la pared (23) */ hueco?: number; /** metros bajo la calzada de los que arranca, o en función del metro (45) */ fondo?: number | ((s: number) => number);
  /** false: sigue el alabeo y la cuesta de la pista, para tramos girados o en tubo */ plano?: boolean;
  /** colores: claro (al sol), sombra y luz (lo que deja pasar o lo que arde) */ claro?: C3; sombra?: C3; luz?: C3;
  /** lo que arrastra: geometrías con atributo `color`, que quepan en una bola de 3 a 8 m */ trastos?: THREE.BufferGeometry[];
  /** retoques del remate común, o false para ponerlo aparte */ remate?: Partial<Golpe> | false;
}
interface Pinta { claro: C3; sombra: C3; luz: C3; voz: Voz; cristal: 'agua' | 'escarcha' | 'ceniza'; cuanto: number; tinte: C3; /** partículas: color, tamaño, opacidad, caída y vida */ gota: [C3, number, number, number, number] }
const PINTA: Record<Materia, Pinta> = {
  agua: { claro: [1.25, 1.5, 1.62], sombra: [0.004, 0.028, 0.022], luz: [0.05, 0.36, 0.28], voz: 'agua', cristal: 'agua', cuanto: 0.95, tinte: [0.72, 0.98, 1.04], gota: [[0.75, 0.88, 0.88], 3.6, 0.36, 14, 1.1] },
  nieve: { claro: [1.5, 1.5, 1.52], sombra: [0.5, 0.64, 0.92], luz: [1.2, 1.05, 0.85], voz: 'nieve', cristal: 'escarcha', cuanto: 0.95, tinte: [0.88, 0.96, 1.08], gota: [[0.86, 0.91, 1], 6.5, 0.34, 3, 1.7] },
  arena: { claro: [1.08, 0.78, 0.5], sombra: [0.3, 0.2, 0.14], luz: [1.5, 0.85, 0.36], voz: 'aire', cristal: 'ceniza', cuanto: 0.85, tinte: [1.16, 0.88, 0.62], gota: [[0.74, 0.5, 0.29], 6.5, 0.32, 1.5, 1.8] },
  luna: { claro: [0.92, 0.9, 0.86], sombra: [0.03, 0.032, 0.036], luz: [0.7, 0.68, 0.62], voz: 'nada', cristal: 'ceniza', cuanto: 0.7, tinte: [1, 1, 1], gota: [[0.6, 0.59, 0.56], 1.2, 0.4, 5, 2.6] },
  ceniza: { claro: [0.42, 0.4, 0.4], sombra: [0.07, 0.07, 0.08], luz: [0.7, 0.34, 0.14], voz: 'tierra', cristal: 'ceniza', cuanto: 0.95, tinte: [0.86, 0.84, 0.84], gota: [[0.24, 0.23, 0.23], 7, 0.36, 1, 2] },
  vapor: { claro: [1.3, 1.22, 1.14], sombra: [0.5, 0.46, 0.46], luz: [1.5, 0.75, 0.34], voz: 'aire', cristal: 'agua', cuanto: 0.6, tinte: [1.1, 0.98, 0.9], gota: [[0.86, 0.82, 0.8], 7, 0.26, -2, 1.7] },
  tierra: { claro: [0.36, 0.23, 0.14], sombra: [0.06, 0.045, 0.035], luz: [0.5, 0.34, 0.2], voz: 'tierra', cristal: 'ceniza', cuanto: 0.9, tinte: [0.96, 0.86, 0.72], gota: [[0.34, 0.25, 0.18], 5.5, 0.36, 5, 1.6] },
  lava: { claro: [9, 3.9, 0.85], sombra: [0.035, 0.022, 0.018], luz: [2.6, 0.4, 0.03], voz: 'fuego', cristal: 'ceniza', cuanto: 0.7, tinte: [1.24, 0.8, 0.54], gota: [[9, 2.6, 0.3], 0.3, 0, 18, 1.5] },
  fuego: { claro: [9, 5.4, 1.7], sombra: [0.022, 0.018, 0.016], luz: [3.2, 0.62, 0.05], voz: 'fuego', cristal: 'ceniza', cuanto: 0.7, tinte: [1.22, 0.82, 0.58], gota: [[8, 2.4, 0.3], 0.26, 0, -7, 1.5] },
};
/** Las bocanadas de gas de cada materia (nubarron.ts): cuántas, de qué capas, opacidad, tamaño, cuánto arden, cuánto las alumbra por debajo y su color, si no es el de la pared. */
const BOCA: Record<Materia, { n: number; capas: number[]; op: number; r: number; calor?: number; brasa?: number; claro?: C3; sombra?: C3; /** otras capas para la cresta */ arriba?: number[] }> = {
  agua: { n: 48, capas: [RACIMO, HUMO], op: 0.5, r: 0.8, claro: [1.05, 1.2, 1.24], sombra: [0.42, 0.56, 0.62] }, nieve: { n: 120, capas: [RACIMO, HONGO, BOLA], op: 0.96, r: 1 }, arena: { n: 120, capas: [RACIMO, HUMO, HONGO], op: 0.94, r: 1.08 },
  luna: { n: 64, capas: [SUELTO], op: 0.5, r: 0.85, sombra: [0.1, 0.1, 0.11] }, ceniza: { n: 120, capas: [HONGO, RACIMO, HUMO], op: 0.96, r: 1.12, brasa: 0.1 }, vapor: { n: 100, capas: [HUMO, RACIMO], op: 0.7, r: 1.1, brasa: 0.06 }, tierra: { n: 90, capas: [HUMO, RACIMO], op: 0.82, r: 0.86, claro: [0.52, 0.37, 0.25], sombra: [0.17, 0.125, 0.1] },
  lava: { n: 96, capas: [LLAMA, HUMO, HONGO], arriba: [HONGO, HUMO, RACIMO], op: 0.9, r: 0.9, calor: 1, brasa: 0.3, claro: [0.13, 0.11, 0.1], sombra: [0.05, 0.045, 0.045] }, fuego: { n: 210, capas: [GASOLINA, LLAMA, GASOLINA], arriba: [HONGO, RACIMO, GASOLINA, HUMO, HONGO], op: 1, r: 1.2, calor: 1.05, brasa: 0.5, claro: [0.075, 0.062, 0.058], sombra: [0.042, 0.036, 0.036] },
};
/** Guiones de fábrica: metros desde el golpe y cuánto le saca la cabeza a la nave. El del tubo se frena al final: sales tú por la boca. */
const GUION: Record<string, [number, number][]> = { muro: [[-170, -200], [-45, -45], [15, 35], [75, 110], [175, 215], [320, 430], [520, 820], [800, 1700]], tubo: [[-180, -220], [-75, -30], [-25, 42], [15, 92], [105, 190], [185, 150], [245, 26], [300, -70], [540, -460]], cortina: [[-400, 170], [900, 170]] };
/** Cortes de la pared, de la base a la cara, el labio y el lomo: metros desde el eje, altura (0 abajo, 1 cresta), metros de más y espuma. Abierta, a medio cerrar y cerrada. */
type P4 = [number, number, number, number]; const LOMO: P4[] = [[84, 1, 8.5, 0.5], [104, 1, 3, 0.25], [140, 1, -7, 0.25], [200, 1, -24, 0.3], [290, 1, -50, 0.3]];
const ABIERTA: P4[] = [[23, 0, 0, 1], [26, 0.1, 0, 0.7], [32, 0.3, 0, 0.2], [37.5, 0.52, 0, 0.12], [40.5, 0.72, 0, 0.12], [40.5, 0.86, 0, 0.16], [39, 0.93, 0, 0.25], [36.5, 0.985, 0, 0.4], [34, 1, 0, 0.55], [32, 1, -0.1, 0.8], [30.5, 1, -0.4, 0.95], [29.3, 1, -1, 1], [28.6, 1, -1.6, 1], [28.4, 1, -0.6, 1], [28.8, 1, 0.6, 1], [30, 1, 1.9, 1], [31.5, 1, 2.8, 1], [36, 1, 4.4, 0.95], [43, 1, 5.6, 0.7], [52, 1, 7, 0.4], [62, 1, 9.5, 0.45], [72, 1, 11, 0.85], ...LOMO];
const ARCO: P4[][] = [ABIERTA, [[23, 0, 0, 1], [26.5, 0.1, 0, 0.7], [32.5, 0.3, 0, 0.2], [37.5, 0.52, 0, 0.12], [39.3, 0.72, 0, 0.12], [38.8, 0.88, 0, 0.14], [36.4, 1, 0.4, 0.18], [33, 1, 2.9, 0.22], [28.8, 1, 4.9, 0.3], [24.4, 1, 6.2, 0.42], [20, 1, 6.8, 0.6], [15.8, 1, 6.7, 0.85], [12.2, 1, 5.6, 1], [11.4, 1, 7.2, 1], [13.4, 1, 9, 1], [17, 1, 10.2, 1], [21.5, 1, 11, 0.95], [28, 1, 11.4, 0.85], [37, 1, 11.4, 0.7], [47.5, 1, 11.3, 0.5], [59.5, 1, 11.5, 0.45], [71.5, 1, 11.7, 0.78], ...LOMO],
  [[23, 0, 0, 1], [26.5, 0.1, 0, 0.7], [32, 0.3, 0, 0.2], [36.5, 0.52, 0, 0.12], [38, 0.72, 0, 0.12], [36.8, 0.9, 0, 0.14], [33.5, 1, 2, 0.16], [28.5, 1, 5.2, 0.2], [22, 1, 7.8, 0.24], [15.5, 1, 9.4, 0.3], [9.5, 1, 10.2, 0.45], [4.5, 1, 10.4, 0.75], [-1, 1, 9.6, 1], [-1.6, 1, 11.4, 1], [1.5, 1, 13, 1], [6, 1, 14, 1], [12, 1, 14.8, 0.95], [20, 1, 15.3, 0.85], [30, 1, 15.4, 0.7], [42, 1, 14.6, 0.5], [56, 1, 13.4, 0.45], [70, 1, 12.4, 0.7], ...LOMO]];
const TUBO: P4[][] = [ABIERTA, [[23, 0, 0, 1], [27, 0.1, 0, 0.7], [33, 0.3, 0, 0.2], [38, 0.52, 0, 0.12], [39.5, 0.74, 0, 0.12], [38, 0.9, 0, 0.14], [34, 1, 1.5, 0.16], [28, 1, 4.8, 0.2], [21, 1, 7.4, 0.28], [13.5, 1, 9, 0.4], [6, 1, 9.4, 0.6], [-0.5, 1, 8.6, 0.85], [-5.5, 1, 6.6, 1], [-6.5, 1, 8.4, 1], [-3.5, 1, 10.6, 1], [2, 1, 12, 1], [9, 1, 13, 0.95], [18, 1, 13.6, 0.85], [29, 1, 13.6, 0.7], [41, 1, 13.2, 0.5], [55, 1, 12.8, 0.45], [69, 1, 12.4, 0.75], ...LOMO],
  [[23, 0, 0, 1], [27, 0.1, 0, 0.7], [33, 0.3, 0, 0.2], [37.5, 0.52, 0, 0.12], [38.5, 0.74, 0, 0.12], [36, 0.93, 0, 0.14], [29, 1, 4.5, 0.16], [18, 1, 9, 0.2], [5, 1, 11, 0.25], [-8, 1, 10, 0.32], [-19, 1, 5.5, 0.5], [-26.5, 1, -2.5, 0.75], [-31, 0.2, 0, 1], [-35, 0.24, 0, 1], [-33, 0.86, 0, 1], [-27, 1, 4, 1], [-17, 1, 12, 0.95], [-5, 1, 15.8, 0.85], [10, 1, 16.8, 0.7], [26, 1, 16.2, 0.5], [44, 1, 14.6, 0.45], [62, 1, 12.6, 0.7], ...LOMO]];
const M = ABIERTA.length * 2 - 1, DS = 10, N = 212, G = 24;
const FILAS = [-16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 25, 30, 35, 40, 46, 52, 58, 65, 72, 80, 88, 96, 105, 114, 124, 134, 145, 156, 168, 180, 193, 206, 220, 235, 250, 266, 283, 300, 320, 342, 366, 392, 420, 450, 484, 522, 566, 610, 640];
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** El doble de puntos, por una curva suave que pasa por los de la tabla. */
const fino = (T: P4[]) => { const R: number[] = []; for (let i = 0; i < T.length; i++) { R.push(...T[i]!); if (i < T.length - 1) { const a = T[Math.max(0, i - 1)]!, b = T[i]!, c = T[i + 1]!, d = T[Math.min(T.length - 1, i + 2)]!; for (let k = 0; k < 4; k++) R.push(-0.0625 * a[k]! + 0.5625 * b[k]! + 0.5625 * c[k]! - 0.0625 * d[k]!); } } return R; };
const tex = (D: Float32Array, w: number, h: number) => { const t = new THREE.DataTexture(D, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
const v3 = (c: C3): V => vec3(c[0], c[1], c[2]), az = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

export class Manga {
  private o: Opciones; private P: Pinta; private q: Presta; private G: [number, number][]; private s0: number; private via: THREE.DataTexture; private per: THREE.DataTexture; private mallas: THREE.Mesh[] = []; private t: Taller; private antes = NaN; private acc = 0; private forma: string; private D: number;
  private uF = shared(-1e4); private uFa = shared(-1e4); private uS = shared(0); private uT = shared(0); private uVida = shared(1); private nub: Nubarron;
  constructor(t: Taller, q: Presta, o: Opciones) {
    this.o = o; this.t = t; this.q = q; this.forma = o.forma ?? 'muro'; const p = PINTA[o.materia]; this.P = { ...p, claro: o.claro ?? p.claro, sombra: o.sombra ?? p.sombra, luz: o.luz ?? p.luz }; this.G = o.guion ?? GUION[this.forma]!; this.s0 = o.at - 420; this.D = o.dentro ?? (this.forma === 'muro' ? 230 : this.forma === 'tubo' ? 240 : 200);
    this.via = this.traza(); const T = this.forma === 'tubo' ? (o.lados && o.lados !== 'dos' ? TUBO : ARCO) : [ABIERTA, ABIERTA, ABIERTA]; this.per = tex(new Float32Array(T.flatMap(fino)), M, 3); this.pon(this.tiras(), this.materia(), 'manga'); if (o.trastos?.length) this.pon(this.flota(o.trastos), this.pecios(), 'restos de la manga');
    const z = BOCA[o.materia], w = (this.nub = new Nubarron(q.blasts.texs, z.n, o.materia === 'luna')); w.claro.value.setRGB(...(z.claro ?? this.P.claro)); w.sombra.value.setRGB(...(z.sombra ?? this.P.sombra)); w.luz.value.setRGB(...this.P.luz); w.brasa.value = z.brasa ?? 0; t.root.add(w.mesh);
    if (o.remate !== false) q.remate({ at: o.at, dentro: this.D, voz: this.P.voz, cristal: this.P.cristal, cuanto: this.P.cuanto, tinte: this.P.tinte, dentroLuz: this.forma === 'muro' ? 0.84 : 0.72, ...(this.forma === 'cortina' ? { aviso: 240 } : null), ...o.remate });
  }
  private pon(g: THREE.BufferGeometry, m: THREE.Material, n: string) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); const q = new THREE.Mesh(g, m); q.name = n; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.matrixAutoUpdate = false; this.t.root.add(q); this.mallas.push(q); }
  /** El trazado en una textura: sitio y fondo · derecha y techo izquierdo · arriba y techo derecho · techos lejos. */
  private traza() {
    const { t, o } = this, D = new Float32Array(N * 4 * 4), O = new Float64Array(12), X: number[] = [], Y: number[] = [], Z: number[] = [], R: number[][] = [], U: number[][] = [], alto = o.alto ?? (this.forma === 'tubo' ? 15 : 9), T = [alto, alto, alto + 5, alto + 5].map((a) => new Array<number>(N).fill(a)), llano = o.plano !== false;
    for (let i = 0; i < N; i++) { const s = this.s0 + i * DS, e = t.marco(s).elements; X.push(e[12]!); Y.push(e[13]!); Z.push(e[14]!); if (llano) { R.push([e[0]!, 0, e[2]!]); U.push([0, 1, 0]); } else { t.env.cu.at(s, 0, t.hy(s), O as any, true); R.push([O[3]!, O[4]!, O[5]!]); U.push([O[6]!, O[7]!, O[8]!]); } }
    if (this.forma === 'muro' && llano) { // la cresta nunca corta la línea entre los ojos y la calzada que viene: en las curvas, por dentro, va baja
      for (let i = 0; i < N; i++) for (let j = i + 6; j < Math.min(N, i + 42); j++) for (const xb of [-16, 0, 16]) { const ax = X[i]!, ay = Y[i]! + 4.6, az = Z[i]!, bx = X[j]! + R[j]![0]! * xb, by = Y[j]!, bz = Z[j]! + R[j]![2]! * xb; for (let k = i + 1; k < j; k++) { const f = (k - i) / (j - i), dx = ax + (bx - ax) * f - X[k]!, dz = az + (bz - az) * f - Z[k]!, lat = dx * R[k]![0]! + dz * R[k]![2]!; if (Math.abs(lat) > 21) { const l = (lat < 0 ? 0 : 1) + (Math.abs(lat) > 56 ? 2 : 0); T[l]![k] = Math.min(T[l]![k]!, ay + (by - ay) * f - Y[k]! - (l > 1 ? 13 : 6.5)); } } }
      for (const a of T) { const m = a.map((_, i) => Math.max(-22, Math.min(...a.slice(Math.max(0, i - 3), i + 4)))); for (let i = 0; i < N; i++) { let b = 0, w = 0; for (let j = Math.max(0, i - 3); j <= Math.min(N - 1, i + 3); j++) { b += m[j]!; w++; } a[i] = b / w; } }
    }
    for (let i = 0; i < N; i++) { let y = 0, w = 0; for (let j = Math.max(0, i - 3); j <= Math.min(N - 1, i + 3); j++) { y += Y[j]!; w++; } const f = o.fondo ?? 45; D.set([X[i]!, llano ? y / w : Y[i]!, Z[i]!, -(typeof f === 'function' ? f(this.s0 + i * DS) : f)], i * 4); D.set([...R[i]!, T[0]![i]!], (N + i) * 4); D.set([...U[i]!, T[1]![i]!], (2 * N + i) * 4); D.set([T[2]![i]!, T[3]![i]!, 0, 0], (3 * N + i) * 4); }
    return tex(D, N, 4);
  }
  /** Cuánto se ha cerrado a `a` metros de la cabeza: 0 abierta, 1 por encima, 2 cerrada. */
  private cierre = (a: V): V => (this.forma === 'tubo' ? smoothstep(10, 78, a).mul(2).mul(smoothstep(330, 470, a).oneMinus()) : a.mul(0));
  private corte = (j: V, a: V): V => { const c: V = this.cierre(a).toVar(), f: V = floor(min(c, 1.999)), x: V = int(j); return this.forma === 'tubo' ? mix(textureLoad(this.per, ivec2(x, int(f))), textureLoad(this.per, ivec2(x, int(f).add(1))), c.sub(f)) : textureLoad(this.per, ivec2(x, int(f))); };
  private en = (S: V): V[] => { const u: V = S.sub(this.s0).div(DS).clamp(0, N - 1.01).toVar(), i: V = int(floor(u)), k: V = fract(u); return [0, 1, 2, 3].map((r) => mix(textureLoad(this.via, ivec2(i, r)), textureLoad(this.via, ivec2(i.add(1), r)), k).toVar()); };
  /** Dónde cae un punto: `a`, metros por detrás de la cabeza; `j`, columna del corte; `sal`, metros que se separa de la pared hacia la pista. */
  private sitio = (F: V, a: V, lado: V, j: V, sal: V = null): V => {
    const S: V = F.sub(a).toVar(), [A, B, U, L] = this.en(S) as [V, V, V, V], hueco = (this.o.hueco ?? 23) / 23;
    if (this.forma === 'cortina') { // sale despedida de la cumbrera y cae a los lados: una parábola, y la cabeza solo dice cuánto lleva cayendo cada tramo
      const alto = this.o.alto ?? 34, c0 = Math.sqrt((2 * alto) / G), v: V = j.div((M - 1) / 2).toVar(), fuera: V = smoothstep(1, 1.08, v), f: V = select(v.lessThan(1), v, float(2).sub(v)).toVar(), Tt: V = float(alto).sub(A.w).mul(2 / G).sqrt(), vent: V = smoothstep(this.o.at - 8, this.o.at + 8, S).mul(smoothstep(this.o.at + this.D - 8, this.o.at + this.D + 8, S).oneMinus());
      const tau: V = min(f.mul(Tt), a.div(78).max(0).mul(vent)).toVar(), l: V = tau.mul((21.5 * hueco) / c0).add(fuera.mul(tau.mul(1.5).add(0.6))).add(sin(S.mul(0.31).add(tau.mul(3)).sub(this.uT.mul(5))).mul(tau).mul(0.35)), y: V = float(alto).sub(tau.mul(tau).mul(G / 2)).add(fuera.mul(1.2)); return A.xyz.add(B.xyz.mul(l.mul(lado))).add(U.xyz.mul(y));
    }
    const c: V = this.corte(j, a).toVar(), l: V = c.x.mul(hueco).toVar(), h: V = c.y, d: V = S.sub(this.uS).toVar(), tubo = this.forma === 'tubo', quieto: V = this.cierre(a).mul(0.25).oneMinus();
    // cabeza que se encabrita, cuerpo que aguanta y cola que se va calmando
    const E: V = smoothstep(-16, 26, a).mul(smoothstep(16, 48, a).mul(smoothstep(140, 50, a)).mul(0.14).add(1)).mul(smoothstep(tubo ? 420 : 90, tubo ? 640 : 620, a).oneMinus()).mul(this.uVida).toVar(), lejos: V = tubo ? float(0).mul(a) : smoothstep(260, 560, d).toVar();
    const techo: V = mix(mix(select(lado.lessThan(0), B.w, U.w), select(lado.lessThan(0), L.x, L.y), smoothstep(44, 70, l)), float(-16), lejos), onda: V = sin(S.mul(0.105).add(lado)).mul(1.5).add(sin(S.mul(0.041).sub(lado.mul(2)).sub(F.mul(0.02))).mul(2.6)).add(sin(a.mul(0.37).add(l.mul(0.21)).sub(this.uT.mul(2.1))).mul(1.1)).add(sin(a.mul(0.23).sub(l.mul(0.33)).add(lado.mul(2)).add(this.uT.mul(1.6))).mul(1.3)).mul(quieto).toVar();
    const x: V = l.add(sin(S.mul(0.067).add(lado.mul(1.7))).add(1).mul(h).mul(2.6).mul(quieto)).sub(lejos.mul(24)).sub(sal ?? 0).toVar(), y: V = A.w.add(techo.sub(A.w).add(onda).mul(h).add(c.z).mul(E)).sub(E.oneMinus().mul(7)); return A.xyz.add(B.xyz.mul((tubo ? x : x.max(0)).mul(lado))).add(U.xyz.mul(y));
  };
  /** La cuenta de `sitio` en la CPU, sin el rizo, para las bocanadas. Devuelve cuánta pared hay ahí. */
  private donde(p: Bocanada, F: number, s: number, a: number, lado: number, j: number, sal: number) {
    const S = F - a, D = this.via.image.data as Float32Array, u = Math.max(0, Math.min(N - 1.01, (S - this.s0) / DS)), i = Math.floor(u), k = u - i, e = (r: number, c: number) => { const w = (r * N + i) * 4 + c; return D[w]! + (D[w + 4]! - D[w]!) * k; }, hueco = (this.o.hueco ?? 23) / 23, tubo = this.forma === 'tubo', fondo = e(0, 3); let x = 0, y = 0, E = 1;
    if (this.forma === 'cortina') { const alto = this.o.alto ?? 34, tau = j * Math.sqrt((2 * (alto - fondo)) / G); x = (tau * 21.5 * hueco) / Math.sqrt((2 * alto) / G) + 2 - sal; y = alto - (tau * tau * G) / 2 + 1; E = sm(0, 40, a - tau * 78) * sm(this.o.at - 8, this.o.at + 8, S) * (1 - sm(this.o.at + this.D - 8, this.o.at + this.D + 8, S)); }
    else {
      const C = this.per.image.data as Float32Array, ci = tubo ? sm(10, 78, a) * 2 * (1 - sm(330, 470, a)) : 0, f = Math.min(1, Math.floor(ci)), jj = Math.max(0, Math.min(M - 1.01, j)), ji = Math.floor(jj), q = (r: number, c: number) => { const w = (r * M + ji) * 4 + c; return C[w]! + (C[w + 4]! - C[w]!) * (jj - ji); }, cc = (c: number) => q(f, c) + (q(f + 1, c) - q(f, c)) * (ci - f), l = cc(0) * hueco, h = cc(1), lejos = tubo ? 0 : sm(260, 560, S - s);
      E = sm(-16, 26, a) * (1 - sm(tubo ? 420 : 90, tubo ? 640 : 620, a)) * this.uVida.value; const t0 = lado < 0 ? e(1, 3) : e(2, 3), t1 = e(3, lado < 0 ? 0 : 1), techo = (t0 + (t1 - t0) * sm(44, 70, l)) * (1 - lejos) - 16 * lejos; x = l + (Math.sin(S * 0.067 + lado * 1.7) + 1) * h * 2.6 * (1 - ci * 0.25) - lejos * 24 - sal; if (!tubo) x = Math.max(0, x); y = fondo + ((techo - fondo) * h + cc(2)) * E - (1 - E) * 7;
    }
    p.x = e(0, 0) + e(1, 0) * x * lado + e(2, 0) * y; p.y = e(0, 1) + e(1, 1) * x * lado + e(2, 1) * y; p.z = e(0, 2) + e(1, 2) * x * lado + e(2, 2) * y; return E;
  }
  /** Cada bocanada nace en la cabeza, en la cresta o al pie, trepa por la pared mientras se queda atrás, crece y se deshace. Todo sale del reloj: nada que guardar ni que rehacer al reaparecer. */
  private hierve(F: number, s: number, seg: number, cam: THREE.Vector3) {
    const W = this.nub, Z = BOCA[this.o.materia], L = this.dos, cae = this.forma === 'cortina', tubo = this.forma === 'tubo';
    W.L.forEach((p, i) => {
      const lado = L[i % L.length]!, T = 2.8 + az(i, 3) * 2.2, c = seg / T + az(i, 7), n = Math.floor(c) % 997, k = c - Math.floor(c), r = (m: number) => az(i * 1.37 + m * 17.3, n), z = (i * 0.618034) % 1, H = Z.arriba && z >= 0.3 && z < 0.66 ? Z.arriba : Z.capas, capa = H[Math.floor(r(1) * H.length)]!, arde = capa >= GASOLINA; let a: number, j: number, sal: number, R: number, op = Z.op;
      if (cae) { a = F - this.o.at - r(2) * this.D; j = z < 0.6 ? 0.86 + r(3) * 0.14 - k * 0.12 : r(3) * 0.5 + k * 0.45; sal = r(4) * 3; R = z < 0.6 ? 7 + r(5) * 6 : 3.5 + r(5) * 3; op *= z < 0.6 ? 1 : 0.6; }
      else if (z < 0.3) { a = -14 + r(2) * 26 + k * T * 20; j = 3 + r(3) * 38 + k * 5; sal = r(4) * 4; R = 8 + r(5) * 7; }
      else if (z < 0.66) { a = 14 + r(2) * 236 + k * T * 12; j = 13 + r(3) * 26 + k * 7; sal = r(4) * 2.5 - 1; R = (7 + r(5) * 6.5) * (Z.arriba && !arde ? 1.4 : 1); }
      else { a = 4 + r(2) * 220 + k * T * 12; j = 3 + r(3) * 6 + k * 5; sal = r(4) * 3 - 1.5; R = 6 + r(5) * 5; }
      if (tubo && a > 40 && j < 24 && z < 0.66) j = 24 + r(6) * 20; // por dentro del tubo, nada que tape
      p.r = R * Z.r * (0.62 + 0.72 * Math.pow(k, 0.6)); p.op = op * sm(0, 0.16, k) * (1 - sm(0.6, 1, k)) * sm(0, 0.35, this.donde(p, F, s, a, lado, j, sal)); p.h = arde ? 1.3 : 1; p.capa = capa; p.f = arde ? 5 + k * 50 : 14 + k * 38; p.rompe = k * k * (arde ? 0.45 : 0.7); p.calor = (Z.calor ?? 0) * (arde ? 1 - k * 0.5 : 0.6 * (1 - k)); p.gira = arde ? (r(7) - 0.5) * 0.9 : r(7) * 6.283 + (r(8) - 0.5) * k * 1.2; p.espejo = r(9) < 0.5 ? 1 : -1; p.sem = i * 0.618 + n * 0.37;
    }); W.pinta(cam);
  }
  private get dos() { const l = this.o.lados ?? 'dos'; return l === 'dos' ? [-1, 1] : l === 'izquierda' ? [-1] : [1]; }
  private tiras() {
    const Q: number[] = [], I: number[] = [], T = fino(this.forma !== 'tubo' ? ABIERTA : this.dos.length < 2 ? TUBO[2]! : ARCO[2]!), F = this.forma === 'cortina' ? Array.from({ length: 65 }, (_, i) => -4 + i * 8) : FILAS; let arco = 0; const arcos = Array.from({ length: M }, (_, j) => { if (this.forma === 'cortina') return Math.abs(j - (M - 1) / 2) * 3.2; if (j) { const a = j * 4, b = a - 4; arco += Math.hypot(T[a]! - T[b]!, (T[a + 1]! - T[b + 1]!) * 52 + T[a + 2]! - T[b + 2]!); } return arco; });
    for (const lado of this.dos) { const b = Q.length / 4; F.forEach((a, i) => { for (let j = 0; j < M; j++) { Q.push(a, lado, j, arcos[j]!); if (i && j) { const w = b + (i - 1) * M + j - 1, z = w + M; I.push(w, z, w + 1, z, z + 1, w + 1); } } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((Q.length / 4) * 3), 3)); g.setAttribute('aOla', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); return g;
  }
  private materia() {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), { uF, uFa, uT, P } = this, mat = this.o.materia, nubosa = mat !== 'agua' && mat !== 'lava' && mat !== 'fuego', q: V = attribute('aOla', 'vec4'), sg: V = select(q.z.lessThan(M - 1.5), float(1), float(-1)); m.fog = false;
    const T0: V = Fn(() => normalize(this.sitio(uF, q.x.sub(4), q.y, q.z).sub(this.sitio(uF, q.x, q.y, q.z)).add(vec3(0, 1e-4, 0))))(), B0: V = Fn(() => normalize(this.sitio(uF, q.x, q.y, q.z.add(sg)).sub(this.sitio(uF, q.x, q.y, q.z)).mul(sg).add(vec3(0, 1e-4, 0))))(), vT: V = varying(T0), vB: V = varying(B0), nV: V = normalize(cross(T0, B0).mul(q.y).add(vec3(0, 1e-4, 0)));
    const bulto: V = nubosa ? borbotaEn(vec2(q.w.sub(uT.mul(7)).add(q.y.mul(17)), uF.sub(q.x).sub(uF.mul(0.6)).sub(uT.mul(10))), 150, 150, 4).z.sub(0.62).mul(11).add(borbotaEn(vec2(q.w.sub(uT.mul(11)), uF.sub(q.x).sub(uF.mul(0.6)).sub(uT.mul(13))), 57, 57, 4).z.sub(0.62).mul(5).mul(smoothstep(260, 120, q.x))).mul(smoothstep(-16, 14, q.x)) : null;
    m.positionNode = Fn(() => { const p: V = this.sitio(uF, q.x, q.y, q.z).toVar(), e: V = nubosa ? nV.mul(bulto).toVar() : vec3(0); positionPrevious.assign(nubosa ? this.sitio(uFa, q.x, q.y, q.z).add(e) : this.sitio(uFa, q.x, q.y, q.z)); return nubosa ? p.add(e) : p; })();
    const co: V = varying(Fn(() => (this.forma === 'cortina' ? vec3(q.z.div((M - 1) / 2).min(1), 0.5, 0.3) : this.corte(q.z, q.x).yzw))());
    m.colorNode = Fn(() => {
      const o: V = varying(q), w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), S: V = uF.sub(o.x), T: V = normalize(vT).toVar(), B: V = normalize(vB).toVar(), g0: V = normalize(cross(T, B)).toVar(), g: V = select(dot(g0, d).greaterThan(0), g0.negate(), g0).toVar(), cerca: V = smoothstep(420, 30, l).toVar(), solea: V = pasa(w).mul(0.6).add(0.4).toVar();
      const luz: V = uFogCol.mul(0.95).add(uFogSun.mul(0.42)).add(uZen.mul(0.35)).mul(solea).toVar(), col: V = (mat === 'agua' ? this.agua(o, co, S, d, g, T, B, luz, cerca) : mat === 'lava' ? this.lava(o, co, S, d, g, T, B, luz, cerca) : mat === 'fuego' ? this.fuego(o, co, S, d, g, T, B, luz, cerca) : this.nube(o, co, S, d, g, T, B, luz, cerca)).toVar();
      const aire: V = mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.8)); void P; return mix(aire, col, exp(l.mul(uFogD).mul(mat === 'lava' || mat === 'fuego' ? -0.5 : -1.1)));
    })(); return m;
  }
  /** El agua de Coronación: negra abajo, encendida bajo el labio, espuma en la cabeza, hilos por la cara y celdas por el lomo. */
  private agua(o: V, k: V, S: V, d: V, g: V, T: V, B: V, luz: V, cerca: V): V {
    const { uT, uF, P } = this, h: V = k.x, p: V = vec2(o.w.sub(uT.mul(9)).add(o.y.mul(37)), S.sub(uF.mul(0.72)).sub(uT.mul(16))).toVar(), a: V = lee(p, 63, 170).toVar(), b: V = lee(vec2(p.x.add(p.y.mul(0.12)), p.y), 27, 61, 0.31).toVar(), f: V = lee(vec2(p.x.sub(p.y.mul(0.1)), p.y), 9.5, 23, 0.67).toVar();
    const rel: V = a.xy.sub(0.5).mul(1.1).add(b.xy.sub(0.5).mul(1.1)).add(f.xy.sub(0.5).mul(cerca).mul(0.9)).toVar(), nn: V = normalize(g.sub(B.mul(rel.x).mul(0.95)).sub(T.mul(rel.y).mul(0.8))).toVar(), alto: V = a.z.mul(0.4).add(b.z.mul(0.35)).add(f.z.mul(0.25)).toVar();
    const r: V = reflect(d, nn).toVar(), cielo: V = mix(mix(v3(P.sombra).mul(1.4), uFogCol.mul(0.8), smoothstep(-0.05, 0.4, r.y)), uZen.mul(1.2).add(uFogCol.mul(0.2)), smoothstep(0.3, 0.85, r.y)), fr: V = pow(max(dot(d, nn).negate(), 0).oneMinus().clamp(0, 1), 4).mul(0.6).add(0.03);
    const fi: V = smoothstep(0.35, 1, h).toVar(), honda: V = mix(v3(P.sombra), v3(P.luz).mul(0.55), fi.mul(0.8).add(alto.sub(0.45).mul(0.5)).clamp(0, 1)).mul(alto.mul(1.1).add(0.45)).add(v3(P.luz).mul(luz).mul(fi.mul(fi)).mul(smoothstep(0.42, 0.7, alto).mul(0.8).add(0.12))).add(v3(P.luz).mul(uFogSun).mul(pow(max(dot(d, uSun), 0), 3)).mul(fi).mul(alto).mul(1.6));
    const c1: V = mix(honda, cielo, fr).add(uFogSun.mul(pow(max(dot(r, uSun), 0), 40)).mul(1.4)).toVar(), hilos: V = lee(vec2(p.x.mul(0.16).add(b.y.mul(5)), p.y), 21, 34, 0.13).z.toVar(), cabeza: V = smoothstep(95, 8, o.x), hay: V = max(max(k.z.mul(0.98), cabeza.mul(1.15)), smoothstep(0.5, 0.72, hilos).mul(h.mul(0.6).add(0.3))).add(smoothstep(0.55, 0.75, alto).mul(0.25)).toVar();
    const fina: V = lee(p, 17, 27, 0.5).w.mul(0.55).add(lee(p, 5, 8, 0.2).w.mul(0.45).mul(cerca)).add(cerca.oneMinus().mul(0.16)).toVar(), esp: V = smoothstep(float(0.98).sub(hay), float(1.34).sub(hay), fina.add(0.12)).toVar(), blanco: V = mix(v3(P.luz).mul(1.4).add(0.08), v3(P.claro), smoothstep(0.32, 0.78, fina.mul(0.65).add(f.z.mul(0.3)).add(b.z.mul(0.28)))).mul(luz).mul(b.z.mul(1.1).add(0.4)).mul(dot(nn, uSun).mul(0.45).add(0.85)).mul(nn.y.mul(0.2).add(0.85));
    return mix(c1, blanco, esp.mul(0.94));
  }
  /** Lo que hierve: bollos a tres escalas que ruedan hacia arriba y hacia delante, luz que envuelve, pliegues en sombra y contraluz en los bordes finos. La cabeza se deshace en jirones. */
  private nube(o: V, k: V, S: V, d: V, g: V, T: V, B: V, luz: V, cerca: V, P: Pinta = this.P): V {
    const { uT, uF } = this, tierra = this.o.materia === 'tierra', dura = this.o.materia === 'luna', y0: V = S.sub(uF.mul(0.6)).toVar(), a: V = borbota(vec2(o.w.sub(uT.mul(7)).add(o.y.mul(17)), y0.sub(uT.mul(10))), 150, 150).toVar(), b: V = borbota(vec2(o.w.sub(uT.mul(11)).add(a.x.mul(9)), y0.sub(uT.mul(13))), 57, 57, 0.31).toVar(), c: V = borbota(vec2(o.w.sub(uT.mul(15)).add(b.x.mul(4)), y0.sub(uT.mul(16))), 19, 19, 0.67).toVar();
    const fina = tierra ? 3 : 1.1, rel: V = a.xy.sub(0.5).mul(4.4).add(b.xy.sub(0.5).mul(2.5)).add(c.xy.sub(0.5).mul(cerca).mul(fina)).toVar(), nn: V = normalize(g.add(B.mul(rel.x)).add(T.mul(rel.y))).toVar(), alto: V = a.z.mul(0.5).add(b.z.mul(0.36)).add(c.z.mul(0.14)).toVar(), pliegue: V = smoothstep(0.35, 0.75, alto).toVar();
    Discard(smoothstep(-15, 24, o.x.add(alto.sub(0.5).mul(60))).lessThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.96).add(0.02)));
    const n1: V = dot(nn, uSun).toVar(), dado: V = dura ? smoothstep(0.02, 0.5, n1) : pow(n1.mul(0.5).add(0.5), 1.5).mul(dot(g, uSun).mul(0.25).add(0.8)), haz: V = pow(max(dot(d, uSun), 0), 4).toVar(), fino: V = smoothstep(0.82, 1, k.x).mul(alto.mul(0.9).add(0.25)).mul(dura || tierra ? 0.12 : 1).toVar();
    const sol: V = uFogSun.mul(dura ? 1.5 : 1.1).add(0.14).mul(pasa(positionWorld).mul(0.75).add(0.25)).toVar(), alba: V = tierra ? mix(v3(P.sombra).mul(2.2), v3(P.claro), b.z).mul(c.z.mul(0.9).add(0.5)) : v3(P.claro), fondo: V = v3(P.sombra).mul(luz).mul(nn.y.mul(0.4).add(0.95)).mul(dura ? 1 : 1.5);
    return alba.mul(sol).mul(dado).mul(pliegue.mul(0.7).add(0.3)).add(fondo.mul(pliegue.mul(0.62).add(0.38))).add(v3(P.luz).mul(sol).mul(fino.mul(haz.mul(0.9).add(0.22)).add(haz.mul(smoothstep(0.5, 0.8, alto)).mul(dura ? 0.1 : 0.35)))).add(this.o.materia === 'vapor' || this.o.materia === 'ceniza' ? v3(P.luz).mul(smoothstep(0.55, 0.2, alto)).mul(smoothstep(0.75, 0.1, k.x)).mul(0.6) : vec3(0, 0, 0));
  }
  /** Costra negra que se parte en placas y deja ver lo de dentro; el labio y la cabeza, al blanco. */
  private lava(o: V, k: V, S: V, d: V, g: V, T: V, B: V, luz: V, cerca: V): V {
    const { uT, uF, P } = this, y0: V = S.sub(uF.mul(0.55)).toVar(), a: V = borbota(vec2(o.w.sub(uT.mul(5)).add(o.y.mul(37)), y0.sub(uT.mul(6))), 118, 142).toVar(), b: V = borbota(vec2(o.w.sub(uT.mul(6)).add(a.x.mul(7)), y0.sub(uT.mul(7))), 41, 53, 0.31).toVar(), c: V = lee(vec2(o.w.sub(uT.mul(8)).add(b.x.mul(3)), y0.sub(uT.mul(8))), 13, 17, 0.67).toVar();
    const rel: V = a.xy.sub(0.5).mul(2.2).add(b.xy.sub(0.5).mul(2)).add(c.xy.sub(0.5).mul(cerca).mul(1.1)).toVar(), nn: V = normalize(g.add(B.mul(rel.x)).add(T.mul(rel.y))).toVar(), placa: V = a.z.mul(0.45).add(b.z.mul(0.42)).add(c.z.sub(0.5).mul(0.2)).add(0.1).toVar();
    const cabeza: V = smoothstep(120, 0, o.x).toVar(), labio: V = smoothstep(0.5, 1, k.z).mul(smoothstep(0.93, 1, k.x)).toVar(), abre: V = cabeza.mul(0.2).add(labio.mul(0.13)).add(a.w.sub(0.5).mul(0.3)).toVar(), grieta: V = smoothstep(0.34, 0.2, c.z).mul(smoothstep(abre.add(0.74), abre.add(0.5), placa)).mul(cerca).mul(0.55), c1: V = max(smoothstep(abre.add(0.47), abre.add(0.3), placa), grieta).toVar();
    const costra: V = v3(P.sombra).mul(luz.mul(2.4).add(uFogSun.mul(max(dot(nn, uSun), 0)).mul(2))).mul(c.z.mul(0.8).add(0.6)).add(v3(P.luz).mul(0.012)).add(v3(P.luz).mul(0.03).mul(pow(max(dot(d, nn).negate(), 0).oneMinus().clamp(0, 1), 3))); return mix(costra, v3(P.luz), smoothstep(0.1, 0.6, c1)).add(v3(P.claro).mul(pow(c1, 3)).mul(0.5));
  }
  /** Lenguas que suben y se rompen, con huecos por los que se ve lo de detrás, y humo por arriba. */
  private fuego(o: V, k: V, S: V, d: V, g0: V, T: V, B: V, luz: V, cerca: V): V {
    const { uT, uF, P } = this, x: V = S.sub(uF.mul(0.35)).toVar(), y: V = o.w.toVar(), g: V = borbota(vec2(x, y.sub(uT.mul(26))), 61, 74).toVar(), a: V = borbota(vec2(x.add(g.x.mul(9)), y.sub(uT.mul(44))), 27, 63, 0.3).w, b: V = borbota(vec2(x.sub(g.y.mul(5)), y.sub(uT.mul(61))), 11, 29, 0.6).w, n: V = a.mul(0.52).add(b.mul(0.26)).add(g.z.mul(0.34)).toVar(), alt: V = smoothstep(4, 78, y).toVar();
    const c: V = smoothstep(0.42, 0.86, n.add(alt.oneMinus().mul(0.12))).toVar(), humo: V = smoothstep(0.34, 0.62, alt.add(g.z.sub(0.6).mul(0.8)).add(b.sub(0.5).mul(0.25))).toVar(), Z = BOCA.fuego, negro: V = this.nube(o, k, S, d, g0, T, B, luz, cerca, { ...P, claro: Z.claro!, sombra: Z.sombra!, luz: [0.5, 0.2, 0.08] });
    return mix(v3(P.luz).mul(c.mul(0.85).add(0.1)).add(v3(P.claro).mul(pow(c, 4)).mul(alt.oneMinus().mul(0.8).add(0.1))), negro.add(v3(P.luz).mul(0.34).mul(smoothstep(0.62, 0.36, g.z)).mul(smoothstep(1, 0.3, alt))), humo);
  }
  /** Lo que lleva dentro, dando tumbos por la cara y por la cresta. */
  private flota(T: THREE.BufferGeometry[]) {
    const X: number[] = [], K: number[] = [], Q: number[] = [], E: number[] = []; T.forEach((g0, i) => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position!, c = g.attributes.color, L = this.dos, lado = L[i % L.length]!, a = 14 + ((i * 0.618) % 1) * 250, j = 5 + Math.floor(((i * 0.37) % 1) * 30); for (let k = 0; k < p.count; k++) { X.push(p.getX(k), p.getY(k), p.getZ(k)); if (c) K.push(c.getX(k), c.getY(k), c.getZ(k)); else K.push(0.4, 0.4, 0.4); Q.push(a, lado, j, i * 1.7); E.push(0.7 + ((i * 0.53) % 1), 0.5 + ((i * 0.71) % 1) * 2.5); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); g.setAttribute('aTinte', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aOla', new THREE.Float32BufferAttribute(Q, 4)); g.setAttribute('aVa', new THREE.Float32BufferAttribute(E, 2)); g.computeVertexNormals(); return g;
  }
  private pecios() {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), q: V = attribute('aOla', 'vec4'), e: V = attribute('aVa', 'vec2'), co: V = attribute('aTinte', 'vec3'), arde = this.o.materia === 'lava' || this.o.materia === 'fuego';
    m.positionNode = Fn(() => { const p: V = positionGeometry, an: V = this.uT.mul(e.x).mul(1.7).add(q.w).toVar(), s: V = sin(an), k: V = cos(an), y: V = p.y.mul(k).sub(p.z.mul(s)).toVar(), z: V = p.y.mul(s).add(p.z.mul(k)).toVar(), b: V = q.w.mul(3).add(this.uT.mul(0.5)), gi: V = vec3(p.x.mul(cos(b)).add(z.mul(sin(b))), y, z.mul(cos(b)).sub(p.x.mul(sin(b)))).toVar(); positionPrevious.assign(this.sitio(this.uFa, q.x, q.y, q.z, e.y).add(gi)); return this.sitio(this.uF, q.x, q.y, q.z, e.y).add(gi); })();
    m.colorNode = co.mul(0.85); m.roughnessNode = float(0.6); m.metalnessNode = float(0); m.emissiveNode = co.mul(uFogCol.mul(0.5).add(uZen.mul(0.3))).mul(0.5).add(arde ? v3(this.P.luz).mul(0.12) : vec3(0)); return m;
  }
  private ventaja(x: number) { const G1 = this.G; let i = 0; while (i < G1.length - 2 && G1[i + 1]![0] <= x) i++; const [a, p] = G1[i]!, [b, q] = G1[i + 1]!; return p + (q - p) * Math.max(0, Math.min(1.5, (x - a) / (b - a))); }
  /** Cada fotograma: el metro de la nave y el reloj de la partida. */
  mueve = (s: number, seg: number, cam?: THREE.Vector3) => {
    const x = s - this.o.at, fin = this.forma === 'muro' ? 900 : this.forma === 'tubo' ? 560 : this.D + 160, on = x > (this.forma === 'cortina' ? -330 : -185) && x < fin, F = s + this.ventaja(x), dt = Math.max(0, Math.min(0.05, seg - this.antes || 0)); this.antes = seg; for (const m of this.mallas) m.visible = on;
    this.uFa.value = Math.abs(F - this.uF.value) < 200 ? this.uF.value : F; this.uF.value = F; this.uS.value = s; this.uT.value = seg % 500; this.uVida.value = this.forma === 'tubo' ? 1 - sm(fin - 250, fin - 20, x) : 1; if (on && dt) this.rocia(s, F - s, x, dt); if (on) this.hierve(F, s, seg, cam ?? this.C0); else this.nub.mesh.visible = false;
  };
  private C0 = new THREE.Vector3(); private C = new THREE.Color(); private p = new THREE.Vector3(); private v = new THREE.Vector3(); private O = new Float64Array(12);
  /** La nube que levanta la cabeza, lo que se desprende del labio y el temblor cuando te rebasa. */
  private rocia(s: number, d: number, x: number, dt: number) {
    const { q, P } = this, X = q.polvo; if (!X?.P) return; const vel = Math.max(20, q.estado()?.v ?? 80), [c, size, alpha, grav, life] = P.gota; this.C.setRGB(c[0], c[1], c[2]); this.acc += dt; q.tiembla(Math.exp(-(((d - 5) / 45) ** 2)) * dt * 3.2); if (this.acc < 0.04) return; this.acc = 0; const alto = this.o.alto ?? (this.forma === 'tubo' ? 15 : 9), k = (this.o.hueco ?? 23) / 23;
    for (const lado of this.dos) { const echa = (e: number, l: number, h: number, n: number, z: number, al: number, sube: number) => { const o = this.O; this.t.env.cu.at(s + e, lado * l * k, this.t.hy(s + e) + h, o as any, true); this.p.set(o[0]!, o[1]!, o[2]!); this.v.set(o[9]! * vel * 1.15 + o[6]! * sube - o[3]! * lado * 5, o[10]! * vel + o[7]! * sube, o[11]! * vel * 1.15 + o[8]! * sube - o[5]! * lado * 5); X.P.emit({ p: this.p, n, v: this.v, vel: 8, spread: 4, color: this.C, alpha: al, size: z * size, life, grav, drag: 0.8 }); };
      if (this.forma === 'cortina') { if (x > -170 && x < this.D) { echa(Math.max(20, -x) + Math.random() * 90, 21, 1, 22, 0.5, alpha, 6); echa(Math.max(8, -x) + Math.random() * 40, 19, 3, 14, 0.12, alpha * 1.6, 3); } continue; }
      if (d > -40 && d < 420) { echa(d - 4, 40 + Math.random() * 36, alto + 3, 30, 1.15, alpha, 20); echa(d - 26, 31, alto - 2, 20, 0.7, alpha, 10); echa(d - 50 - Math.random() * 60, 60, alto + 8, 14, 0.85, alpha * 0.75, 9); } if (d > 20 && x < this.D) { echa(18 + Math.random() * 90, 29, alto - 1, 12, 0.32, alpha, 4); echa(20 + Math.random() * 60, 27, alto - 2, 22, 0.05, Math.min(1, alpha * 2.2), 6); } }
  }
}
/** Solo en 5180: ?manga=materia,forma,metro,lado; varias, separadas por punto y coma. */
export function mangaDePrueba(t: Taller, q: Presta): { mueve: (s: number, seg: number, cam: THREE.Vector3) => void } | null { const a = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('manga'); if (!a) return null; const L = a.split(';').map((x) => x.split(',')).map((x) => new Manga(t, q, { materia: x[0] as Materia, forma: (x[1] || 'muro') as 'muro', at: +(x[2] || 1500), lados: (x[3] || 'dos') as 'dos' })); return { mueve: (s, seg, cam) => { for (const m of L) m.mueve(s, seg, cam); } }; }
