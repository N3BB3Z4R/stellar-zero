// La losa que cae, a la vista: se ladea, se le abren las juntas y cada trozo que se suelta se va dando tumbos. Solo dibujo: para la física sigue plana.
import * as THREE from 'three/webgpu';
import type { Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { losaDe, vuelco } from './hitosPresa.ts';
import type { Mover } from './track.ts';
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, GRADO = Math.PI / 180;
/** Radianes a los `t` segundos de soltarse: primero cede la derecha, a mitad de camino la izquierda, y al tocar fondo queda a nivel. */
const giro = (t: number, dur: number) => (t <= 0 ? 0 : GRADO * (6 * sm(0.1, 0.9, t) - 11.5 * sm(dur * 0.48, dur * 0.74, t) + 5.5 * sm(dur * 0.88, dur, t) + 0.5 * Math.sin(t * 7.5) * sm(0, 0.5, t) * (1 - sm(dur * 0.9, dur, t))));
const Q = new THREE.Quaternion(), P = new THREE.Quaternion(), C = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix4(), o = new Float64Array(12);
/** La nave rueda sobre la losa ladeada: baja o sube con su lado y se inclina con ella. */
export function ladeaNave(lv: Level, s: number, x: number, p: THREE.Vector3, R: THREE.Vector3, U: THREE.Vector3, F: THREE.Vector3) {
  const L = losaDe(lv); if (!L || vuelco.t <= 0 || s < L.s0 || s > L.s1) return; const g = giro(vuelco.t, L.dur) * sm(L.s0, L.s0 + 14, s) * (1 - sm(L.s1 - 14, L.s1, s)); if (!g) return; p.addScaledVector(U, -x * Math.sin(g)); Q.setFromAxisAngle(F, g); R.applyQuaternion(Q); U.applyQuaternion(Q);
}
export function ladeaPieza(lv: Level, st: State, m: Mover, y: number, cu: Curve) {
  coloca(lv, st, m, y, cu); if (cu.trineo) m.obj.matrix.premultiply(cu.rigida(M) as THREE.Matrix4);
}
function coloca(lv: Level, st: State, m: Mover, y: number, cu: Curve) {
  const L = losaDe(lv)!, b = m.b, g = m.obj, k1 = cu.trineo?.k; g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = true; g.matrix.makeTranslation(m.base.x, m.base.y, m.base.z); if (vuelco.t <= 0 || st.s < b.s0 - 900) return;
  const k = Math.min(1, vuelco.t / L.dur), suelta = Math.max(0, -y - L.dy * k * k * (3 - 2 * k)), d = b.id % 2 ? 1 : -1; if (cu.trineo) cu.trineo.k = 1; cu.at((b.s0 + b.s1) / 2, 0, b.y0, o); if (cu.trineo) cu.trineo.k = k1!; C.set(o[0]!, o[1]!, o[2]!);
  // encoge a lo largo: entre fila y fila se abre un palmo que va a más
  const e = -0.075 * sm(0.15, 1.6, vuelco.t), { x, z } = m.F, f = m.F.y; N.set(1 + e * x * x, e * x * f, e * x * z, 0, e * x * f, 1 + e * f * f, e * f * z, 0, e * x * z, e * f * z, 1 + e * z * z, 0, 0, 0, 0, 1);
  Q.setFromAxisAngle(m.F, giro(vuelco.t, L.dur) + Math.min(0.9, suelta * 0.018) * d); if (suelta > 0) Q.multiply(P.setFromAxisAngle(m.R, -Math.min(0.8, suelta * 0.013)));
  g.matrix.premultiply(M.makeTranslation(-C.x, -C.y, -C.z)).premultiply(N).premultiply(M.makeRotationFromQuaternion(Q)).premultiply(M.makeTranslation(C.x + m.U.x * y, C.y + m.U.y * y, C.z + m.U.z * y));
}
