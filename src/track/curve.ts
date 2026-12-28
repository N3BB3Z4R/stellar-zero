import type { CurveKey } from '../sim/types.ts';
/** Convierte (s, x, y) de pista en mundo. Marcos cada 2 m, integrados desde guiñada, cabeceo y peralte. */
export class Curve {
  n: number; step = 2; p: Float64Array; f: Float32Array; r: Float32Array; u: Float32Array; before = 200;
  constructor(keys: CurveKey[], length: number) {
    this.n = Math.ceil((length + this.before + 1400) / this.step) + 2;
    this.p = new Float64Array(this.n * 3); this.f = new Float32Array(this.n * 3); this.r = new Float32Array(this.n * 3); this.u = new Float32Array(this.n * 3);
    let yaw = 0, k = 0; const p = [0, 0, 0];
    const val = (s: number) => {
      while (k < keys.length - 2 && keys[k + 1].s <= s) k++;
      const a = keys[k], b = keys[Math.min(k + 1, keys.length - 1)]; let t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0; t = Math.min(1, Math.max(0, t)); const q = t; t = t * t * (3 - 2 * t);
      return [a.yaw + (b.yaw - a.yaw) * t, a.pitch + (b.pitch - a.pitch) * t, a.roll + (b.roll - a.roll) * t, s > a.s && s < b.s && b.drift ? (b.drift * 6 * q * (1 - q)) / (b.s - a.s) : 0];
    };
    const D = Math.PI / 180;
    for (let i = 0; i < this.n; i++) {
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
  at(s: number, x: number, y: number, out: Float64Array | number[], frame = false) {
    const q = Math.min(this.n - 1.001, Math.max(0, (s + this.before) / this.step)), i = Math.floor(q) * 3, t = q - Math.floor(q), { p, r, u, f } = this;
    for (let j = 0; j < 3; j++) {
      const a = i + j, b = a + 3, R = r[a] + (r[b] - r[a]) * t, U = u[a] + (u[b] - u[a]) * t;
      out[j] = p[a] + (p[b] - p[a]) * t + R * x + U * y;
      if (frame) { out[3 + j] = R; out[6 + j] = U; out[9 + j] = f[a] + (f[b] - f[a]) * t; }
    }
    return out;
  }
}
