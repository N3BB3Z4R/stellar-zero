// La losa que cae: polvo y chispas en los dos cantos mientras baja, cables que saltan en cada pórtico y el golpe al llegar abajo. Devuelve la sacudida.
import * as THREE from 'three/webgpu';
import { losaDe, reventonDe, vuelco } from '../render/hitosPresa.ts';
import { rocia } from '../render/frente.ts';
import type { Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Ctx } from './blast.ts';
const v3 = () => new THREE.Vector3(), CHISPA = new THREE.Color(9, 5, 1.6), POLVO = new THREE.Color(0.34, 0.31, 0.27);
export class Derrumbe {
  private a = new Float64Array(12); private p = v3(); private v = v3(); private U = v3(); private F = v3(); private R = v3(); private abajo = false; private ic = 0; private acc = 0;
  update(lv: Level, cu: Curve, st: State, X: Ctx, dt: number): number {
    const Z = losaDe(lv), t = vuelco.t, s2 = reventonDe(lv); if (!Z || t < 0 || t > Z.dur + 1) { this.abajo = false; this.ic = 0; return s2 > 0 ? rocia(X, cu, st.s, Z ? Z.y - Z.dy : 0, st.v, s2, dt) : 0; }
    const y = Z.y - Z.dy * ((k) => k * k * (3 - 2 * k))(Math.min(1, t / Z.dur)), en = (s: number, x: number, h: number) => { cu.at(s, x, h, this.a, true); this.U.set(this.a[6]!, this.a[7]!, this.a[8]!); this.F.set(this.a[9]!, this.a[10]!, this.a[11]!).normalize(); this.R.crossVectors(this.F, this.U); return this.p.set(this.a[0]!, this.a[1]!, this.a[2]!); }; let sh = 0;
    if (t < Z.dur) {
      this.acc += dt; if (this.acc > 0.05) { this.acc = 0; for (const d of [-1, 1]) for (const e of [25, 60, 105]) { const p = en(st.s + e + Math.random() * 25, d * 17.4, y); X.P.emit({ p, n: 26, v: this.v.copy(this.U).multiplyScalar(5).addScaledVector(this.R, d * 3), vel: 5, spread: 1.4, color: POLVO, alpha: 0.3, size: 1.5, life: 1.1, drag: 1.2 }); X.P.emit({ p, n: 40, v: this.v.copy(this.U).multiplyScalar(9), vel: 8, spread: 0.6, color: CHISPA, size: 0.07, life: 0.7, grav: 20, drag: 0.4, stretch: 0.04 }); } }
      // cada pórtico suelta sus cables cuando la nave está a medio segundo
      const s = Z.s0 + 20 + this.ic * 84; if (s < Z.s1 - 20 && st.s > s - st.v * 0.55) { this.ic++; for (const x of [-14, 14]) { const p = en(s, x, Z.y + 15); X.P.emit({ p, n: 420, v: this.v.copy(this.U).multiplyScalar(4), vel: 16, spread: 0.6, color: CHISPA, size: 0.1, life: 0.8, grav: 22, drag: 0.4, stretch: 0.05 }); } sh += 0.22; }
      sh += (t < 0.4 ? 1.6 : 0.5) * dt * 4;
    } else if (!this.abajo) {
      this.abajo = true; for (const d of [-1, 1]) for (let e = 12; e < 130; e += 22) { const p = en(st.s + e, d * 18.5, y); X.P.emit({ p, n: 90, v: this.v.copy(this.U).multiplyScalar(13).addScaledVector(this.R, d * 4), vel: 7, spread: 2.5, color: POLVO, alpha: 0.4, size: 2.6, life: 1.7, drag: 1.1 }); X.D.burst(p, this.v.copy(this.U).multiplyScalar(14), 4, 9, 1, 1); } sh += 1.1;
    }
    return sh;
  }
}
