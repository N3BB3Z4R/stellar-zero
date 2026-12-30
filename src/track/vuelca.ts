// Un trozo recto de pista que gira entero alrededor de su principio según por dónde va la nave: la torre de w6l3, que cae con ella encima.
import type { Curve } from './curve.ts';
/** De qué metro a qué metro va. Al cargar está ya caída, que es como la ven quienes montan algo. */
export interface Vuelca { s0: number; s1: number }
/** Cabeceo de la torre ya caída, en grados. */
export const FIN = -22;
// metros desde su principio y ángulo: en pie hasta el rayo, vencida al salir de la escalera, a 34° al pisarla y tumbada 140 m antes de la punta
const K: [number, number][] = [[-420, 88], [-280, 80], [-130, 57], [0, 36], [200, 21], [420, 6], [620, -10], [780, FIN]];
/** Ángulo de la torre, en grados, con la nave en el metro `s`: curva suave por los puntos de arriba. */
export function caeA(v: Vuelca, s: number) {
  const u = s - v.s0; if (u <= K[0]![0]) return K[0]![1]; if (u >= K.at(-1)![0]) return FIN; let i = 0; while (K[i + 1]![0] < u) i++;
  const m = (j: number) => (j <= 0 || j >= K.length - 1 ? 0 : (K[j + 1]![1] - K[j - 1]![1]) / (K[j + 1]![0] - K[j - 1]![0])), [a, p] = K[i]!, [b, q] = K[i + 1]!, h = b - a, t = (u - a) / h, t2 = t * t, t3 = t2 * t;
  return p * (2 * t3 - 3 * t2 + 1) + m(i) * h * (t3 - 2 * t2 + t) + q * (3 * t2 - 2 * t3) + m(i + 1) * h * (t3 - t2);
}
/** Gira puntos y marcos de ese trozo. `a`, lo que falta para tumbarse, en radianes. */
export class Bisagra {
  a = 0; v: Vuelca; private P = [0, 0, 0]; private X = [1, 0, 0]; private o = new Float64Array(12);
  constructor(v: Vuelca, cu: Curve) { this.v = v; const o = cu.at(v.s0, 0, 0, this.o, true); this.P = [o[0]!, o[1]!, o[2]!]; const l = Math.hypot(o[3]!, o[5]!); this.X = [o[3]! / l, 0, o[5]! / l]; }
  monta(s: number) { this.a = ((caeA(this.v, s) - FIN) * Math.PI) / 180; }
  /** Gira el punto (y el marco) si es de la torre. */
  pon(s: number, o: Float64Array | number[], frame: boolean) { if (this.a === 0 || s < this.v.s0 || s > this.v.s1 + 12) return; const c = Math.cos(this.a), n = Math.sin(this.a); for (let j = 0; j < 3; j++) o[j]! -= this.P[j]!; for (let j = 0; j < (frame ? 12 : 3); j += 3) this.rota(o, j, c, n); for (let j = 0; j < 3; j++) o[j]! += this.P[j]!; }
  // alrededor de X (a la derecha): lo de delante sube
  private rota(o: Float64Array | number[], j: number, c: number, n: number) { const [x, , z] = this.X as [number, number, number], a = o[j]!, b = o[j + 1]!, e = o[j + 2]!, d = (a * x + e * z) * (1 - c); o[j] = a * c - z * b * n + x * d; o[j + 1] = b * c + (z * a - x * e) * n; o[j + 2] = e * c + x * b * n + z * d; }
  /** Lo mismo, como matriz. */
  matriz<T extends { set(...n: number[]): T }>(M: T): T { const o = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], a = this.v.s0 + 1; this.pon(a, o, true); return M.set(o[3]!, o[6]!, o[9]!, o[0]!, o[4]!, o[7]!, o[10]!, o[1]!, o[5]!, o[8]!, o[11]!, o[2]!, 0, 0, 0, 1); }
}
