import type { CurveKey } from '../sim/types.ts'; import { RADIO } from '../sim/tubo.ts'; import { Bisagra, type Vuelca } from './vuelca.ts';
/** Convierte (s, x, y) de pista en mundo. Marcos cada 2 m, integrados desde guiñada, cabeceo y peralte. */
export class Curve {
  n: number; step = 2; p: Float64Array; f: Float32Array; r: Float32Array; u: Float32Array; before = 200; /** el mar de Marejada: levanta todo lo que se apoya en la pista (src/render/ola.ts) */ ola?: { alto(s: number): number; /** radianes que se tumba la cubierta de un barco; positivo, hacia la derecha */ ladeo?(s: number): number }; /** el tubo: cuánto se ha enrollado la pista en `s`, de 0 a 1 (src/render/tubo.ts) */ tubo?: (s: number) => number; /** la terraza que resbala: de `s0` a `s1` todo va rígido por `via`, los marcos del salto, según `k` (0, arriba; 1, donde queda). Quien monta algo al cargar lo ve ya en su sitio final. */ trineo?: { s0: number; s1: number; largo: number; k: number; via: number[][] };
  constructor(keys: CurveKey[], length: number) {
    this.n = Math.ceil((length + this.before + 1400) / this.step) + 2;
    this.p = new Float64Array(this.n * 3); this.f = new Float32Array(this.n * 3); this.r = new Float32Array(this.n * 3); this.u = new Float32Array(this.n * 3);
    let yaw = 0, k = 0; const p = [0, 0, 0];
    const val = (s: number) => {
      while (k < keys.length - 2 && keys[k + 1].s <= s) k++;
      const a = keys[k], b = keys[Math.min(k + 1, keys.length - 1)]; let t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0; t = Math.min(1, Math.max(0, t)); const q = t; t = t * t * (3 - 2 * t);
      return [a.yaw + (b.yaw - a.yaw) * t, a.pitch + (b.pitch - a.pitch) * t, a.roll + (b.roll - a.roll) * t, s > a.s && s < b.s && b.drift ? (b.drift * 6 * q * (1 - q)) / (b.s - a.s) : 0];
    };
    const D = Math.PI / 180, js = keys.find((q) => q.salto);
    for (let i = 0; i < this.n; i++) {
      if (js && !this.trineo && i * this.step - this.before >= js.s) { // el hueco que recorre la terraza: marcos cada 2 m, girando poco a poco y sin peralte
        const via: number[][] = [], n = Math.round(js.salto! / 2), sp = Math.sin(js.pitch * D), cp = Math.cos(js.pitch * D); for (let j = 0; j <= n; j++) { via.push([p[0]!, p[1]!, p[2]!, yaw]); if (j === n) break; const t = (j + 0.5) / n; yaw += (((js.vira ?? 0) * D) / n) * 6 * t * (1 - t); p[0]! += Math.sin(yaw) * cp * 2; p[1]! += sp * 2; p[2]! -= Math.cos(yaw) * cp * 2; }
        this.trineo = { s0: js.s, s1: js.s + (js.terraza ?? 500), largo: js.salto!, k: 1, via };
      }
      const [ya, pi, ro, dr] = val(i * this.step - this.before); yaw += ((ya * D) / 100) * this.step;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pi * D), sp = Math.sin(pi * D), cr = Math.cos(ro * D), sr = Math.sin(ro * D);
      const f = [sy * cp, sp, -cy * cp], r0 = [cy, 0, sy], u0 = [-sy * sp, cp, cy * sp];
      for (let j = 0; j < 3; j++) {
        this.p[i * 3 + j] = p[j]; this.f[i * 3 + j] = f[j];
        this.r[i * 3 + j] = r0[j] * cr - u0[j] * sr; this.u[i * 3 + j] = u0[j] * cr + r0[j] * sr; p[j] += (f[j] + r0[j] * dr) * this.step;
      }
    }
  }
  /** Escribe posición en out[0..2]; si `frame`, también right, up, forward en out[3..11]. */
  at(s: number, x: number, y: number, out: Float64Array | number[], frame = false, conOla = true) {
    const k = this.tubo ? this.tubo(s) : 0; if (k > 0) return this.enrolla(k, s, x, y, out, frame);
    const q = Math.min(this.n - 1.001, Math.max(0, (s + this.before) / this.step)), J = this.trineo && this.salta(s, q) || 0, i = (Math.floor(q) + J) * 3, t = q - Math.floor(q) - J, { p, r, u, f } = this; // J: sin mezclar los dos lados del salto
    for (let j = 0; j < 3; j++) {
      const a = i + j, b = a + 3, R = r[a] + (r[b] - r[a]) * t, U = u[a] + (u[b] - u[a]) * t;
      out[j] = p[a] + (p[b] - p[a]) * t + R * x + U * y;
      if (frame) { out[3 + j] = R; out[6 + j] = U; out[9 + j] = f[a] + (f[b] - f[a]) * t; }
    }
    const Z = this.trineo; if (Z && Z.k < 1 && s >= Z.s0 && s < Z.s1) this.resbala(out, frame);
    this.bisagra?.pon(s, out, frame);
    if (this.ola && conOla) { const h = this.ola.alto(s); out[1]! += h; const l = this.ola.ladeo?.(s) ?? 0; if (l) { out[1]! -= x * Math.tan(l); if (frame) this.tumba(out, l); } if (frame) { const d = (this.ola.alto(s + 1) - h); out[9 + 1]! += d; const l = Math.hypot(out[9]!, out[10]!, out[11]!); for (let j = 9; j < 12; j++) out[j]! /= l; out[6] = out[4]! * out[11]! - out[5]! * out[10]!; out[7] = out[5]! * out[9]! - out[3]! * out[11]!; out[8] = out[3]! * out[10]! - out[4]! * out[9]!; } }
    return out;
  }
  private tumba(o: Float64Array | number[], l: number) { const c = Math.cos(l), n = Math.sin(l); for (let j = 3; j < 6; j++) { const R = o[j]!, U = o[j + 3]!; o[j] = R * c - U * n; o[j + 3] = U * c + R * n; } }
  /** Entre los dos marcos del salto de la terraza no se interpola: se prolonga el de este lado. `lado` lo fija quien dobla una pieza que asoma por el corte: −1, antes; 1, en la terraza. */
  lado = 0; de(b: { s0: number; s1: number }) { const Z = this.trineo; this.lado = !Z ? 0 : b.s1 <= Z.s0 && b.s1 > Z.s0 - 9 ? -1 : b.s0 >= Z.s0 && b.s0 < Z.s0 + 9 ? 1 : 0; }
  private salta(s: number, q: number) { const S = this.trineo!.s0, j = Math.ceil((S + this.before) / this.step), F = Math.floor(q), l = this.lado || (s < S ? -1 : 1); return l < 0 ? (F >= j - 1 && s < S + 40 ? j - 2 - F : 0) : F <= j - 1 && s > S - 40 ? j - F : 0; }
  /** Antes de dibujar cada fotograma. Mueve la torre que cae y pone la terraza donde le toca con la nave en `s`: arranca a los 40 m de pisarla y llega 110 antes de que se acabe, vaya como vaya. */
  monta(s: number) { this.bisagra?.monta(s); const Z = this.trineo; if (Z) { const t = Math.min(1, Math.max(0, (s - Z.s0 - 40) / (Z.s1 - Z.s0 - 150))); Z.k = t * t * (3 - 2 * t); } }
  /** Lo mismo que `resbala`, como matriz. */
  rigida(M: { set(...n: number[]): unknown }) { const o = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]; this.resbala(o, true); return M.set(o[3]!, o[6]!, o[9]!, o[0]!, o[4]!, o[7]!, o[10]!, o[1]!, o[5]!, o[8]!, o[11]!, o[2]!, 0, 0, 0, 1); }
  /** Lleva un punto (y su marco) de la terraza ya parada a donde está ahora. */
  resbala(o: Float64Array | number[], frame: boolean) {
    const Z = this.trineo!, B = Z.via.at(-1)!, q = Z.k * (Z.via.length - 1), i = Math.min(Z.via.length - 2, Math.floor(q)), t = q - i, a = Z.via[i]!, b = Z.via[i + 1]!, g = -(a[3]! + (b[3]! - a[3]!) * t - B[3]!), c = Math.cos(g), n = Math.sin(g), x = o[0]! - B[0]!, z = o[2]! - B[2]!;
    o[0] = a[0]! + (b[0]! - a[0]!) * t + x * c + z * n; o[1]! += a[1]! + (b[1]! - a[1]!) * t - B[1]!; o[2] = a[2]! + (b[2]! - a[2]!) * t - x * n + z * c; if (frame) for (let j = 3; j < 12; j += 3) { const X = o[j]!, W = o[j + 2]!; o[j] = X * c + W * n; o[j + 2] = -X * n + W * c; }
  }
  /** La torre que cae con la nave encima (vuelca.ts). */ bisagra?: Bisagra; vuelca(v?: Vuelca) { this.bisagra = v && new Bisagra(v, this); return this; }
  private q = new Float64Array(12); private z = [0, 0, 0];
  /** La pista plana doblada en un arco de radio RADIO / k con el eje por encima. */
  private enrolla(k: number, s: number, x: number, y: number, out: Float64Array | number[], frame: boolean) {
    const q = this.q, pon = (k: number, s: number, o: Float64Array | number[]) => { const t = this.tubo; this.tubo = undefined; this.at(s, 0, 0, q, true); this.tubo = t; const c = k / RADIO, a = c * x, h = y - (c > 1e-6 ? (1 - Math.cos(a)) * (y - 1 / c) : 0), X = c > 1e-6 ? (1 / c - y) * Math.sin(a) : x; for (let j = 0; j < 3; j++) o[j] = q[j]! + q[3 + j]! * X + q[6 + j]! * h; return a; };
    const a = pon(k, s, out); if (!frame) return out; const c = Math.cos(a), n = Math.sin(a); for (let j = 0; j < 3; j++) { const R = q[3 + j]!, U = q[6 + j]!; out[3 + j] = R * c + U * n; out[6 + j] = U * c - R * n; out[9 + j] = q[9 + j]!; }
    if (k < 1) { pon(this.tubo!(s + 1), s + 1, this.z); let l = 0, d = 0; for (let j = 0; j < 3; j++) { out[9 + j] = this.z[j]! - out[j]!; l += out[9 + j]! ** 2; } l = Math.sqrt(l); for (let j = 0; j < 3; j++) { out[9 + j]! /= l; d += out[9 + j]! * out[3 + j]!; } l = Math.sqrt(1 - d * d); for (let j = 0; j < 3; j++) out[3 + j] = (out[3 + j]! - out[9 + j]! * d) / l; for (let j = 0; j < 3; j++) { const b = (j + 1) % 3, e = (j + 2) % 3; out[6 + j] = out[3 + b]! * out[9 + e]! - out[3 + e]! * out[9 + b]!; } }
    return out;
  }
}
