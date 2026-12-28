// Trastos que sueltan los enemigos: bidones, ruedas y cajas que botan y ruedan por la pista. Inofensivos: si tocan la nave, salen despedidos.
import * as THREE from 'three/webgpu';
import type { Assets } from '../render/assets.ts';
import type { WorldLook } from '../render/worlds.ts';
import type { Curve } from '../track/curve.ts';
import type { Particles } from './particles.ts';
import { damp, de, type P3, pintura, rnd, t3 } from './banda.ts';

interface Trasto { on: boolean; k: number; s: number; x: number; y: number; vs: number; vx: number; vy: number; t: number; giro: number; w: number; q: THREE.Quaternion; eje: P3; lado: number; p: P3 }
export interface Suelo { y: number; x0: number; x1: number }
const N = 12, RADIO = [0.62, 0.86, 0.62], CHISPA = new THREE.Color(9, 5, 1.6), POLVO = new THREE.Color(0.2, 0.17, 0.14), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), B = new THREE.Quaternion(), UNO = new THREE.Vector3(1, 1, 1);

function piezas(a: Assets) {
  if (a.get('banda_bidon')) return; const G = THREE, x = (g: THREE.BufferGeometry) => g.rotateZ(Math.PI / 2), aro = (r: number, y: number, h = 0.07) => x(new G.CylinderGeometry(r, r, h, 16).translate(0, y, 0));
  a.make('banda_bidon', [[x(new G.CylinderGeometry(0.56, 0.56, 1.5, 16)), 'metal_painted'], [aro(0.62, 0.72), 'steel'], [aro(0.62, -0.72), 'steel'], [aro(0.61, 0.25), 'rust'], [aro(0.61, -0.25), 'rust'], [aro(0.585, 0, 0.16), 'glow2'], [x(new G.CylinderGeometry(0.09, 0.09, 0.1, 8).translate(0.3, 0.78, 0)), 'brass']]);
  a.make('banda_goma', [[new G.TorusGeometry(0.6, 0.26, 9, 20).rotateY(Math.PI / 2), 'rubber'], [x(new G.CylinderGeometry(0.4, 0.4, 0.26, 12)), 'rust'], [aro(0.2, 0.15, 0.08), 'glow2'], [aro(0.2, -0.15, 0.08), 'glow2'], ...Array.from({ length: 10 }, (_, i): [THREE.BufferGeometry, string] => [new G.BoxGeometry(0.42, 0.1, 0.16).translate(0, 0.85, 0).rotateX((i / 10) * 6.2832), 'steel'])]);
  const c: [THREE.BufferGeometry, string][] = [[new G.BoxGeometry(1.06, 1.06, 1.06), 'rust'], [new G.BoxGeometry(0.3, 1.09, 0.3), 'glow2']]; for (const i of [-1, 1]) for (const j of [-1, 1]) c.push([new G.BoxGeometry(1.2, 0.15, 0.15).translate(0, i * 0.52, j * 0.52), 'metal_painted'], [new G.BoxGeometry(0.15, 1.2, 0.15).translate(i * 0.52, 0, j * 0.52), 'metal_painted'], [new G.BoxGeometry(0.15, 0.15, 1.2).translate(i * 0.52, j * 0.52, 0), 'metal_painted']); a.make('banda_caja', c); for (const k of ['banda_bidon', 'banda_goma', 'banda_caja']) pintura(a, k);
}

export class Carga {
  g = new THREE.Group(); private l: Trasto[] = []; private im: THREE.InstancedMesh[] = []; private n = [0, 0, 0]; private a = new Float64Array(12);
  constructor(as: Assets, look: WorldLook, tint: number) {
    piezas(as); for (const k of ['banda_bidon', 'banda_goma', 'banda_caja']) { const p = as.get(k); if (!p) continue; const q = new THREE.InstancedMesh(p.lod[0]![0]!.geo, as.mats.slot('kit', tint, look, { key: 'raider' }), N); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.visible = false; for (let i = 0; i < N; i++) q.setMatrixAt(i, M.makeScale(0, 0, 0)); this.im.push(q); this.g.add(q); }
    for (let i = 0; i < N * 2; i++) this.l.push({ on: false, k: 0, s: 0, x: 0, y: 0, vs: 0, vx: 0, vy: 0, t: 0, giro: 0, w: 0, q: new THREE.Quaternion(), eje: new THREE.Vector3(1, 0, 0), lado: 1, p: new THREE.Vector3() });
  }
  limpia() { for (const c of this.l) c.on = false; for (const q of this.im) q.visible = false; }
  dispose() { for (const q of this.im) q.dispose(); }
  /** Suelta uno: `k` 0 bidón, 1 rueda, 2 caja. Velocidades en metros por segundo sobre la pista. */
  suelta(k: number, s: number, x: number, y: number, vs: number, vx: number, vy: number) {
    let m = 0; for (const c of this.l) if (c.on && c.k === k) m++; if (m >= N) return; const c = this.l.find((q) => !q.on); if (!c) return; c.on = true; c.k = k; c.s = s; c.x = x; c.y = y; c.vs = vs; c.vx = vx; c.vy = vy; c.t = 0; c.giro = Math.random() * 6; c.w = 0; c.q.random(); c.eje.randomDirection(); c.lado = Math.sign(vx) || 1;
  }
  /** `toca` avisa cuando uno da contra la burbuja de la nave. */
  update(dt: number, cu: Curve, suelo: (s: number, x: number, y: number) => Suelo | null, st: { s: number; x: number; y: number; v: number }, run: P3, U: P3, G: number, P: Particles, toca: (p: P3) => void) {
    const n = this.n; n[0] = n[1] = n[2] = 0; for (const c of this.l) {
      if (!c.on) continue; c.t += dt; const r = RADIO[c.k]!; c.vy -= G * 0.8 * dt; c.s += c.vs * dt; c.x += c.vx * dt; c.y += c.vy * dt; const g = c.vy < 0 ? suelo(c.s, c.x, c.y) : null, a = this.a;
      if (g && c.y < g.y + r) { const v = -c.vy; c.y = g.y + r; c.vy = v > 4 ? v * 0.46 : 0; c.vs = damp(c.vs, st.v * 0.55, 0.5, dt); if (c.k === 2) { c.eje.randomDirection(); c.w *= 0.8; } if (v > 5) { P.emit({ p: c.p, n: 26 + v * 2, v: de(run).multiplyScalar(0.7), vel: 8, spread: 0.4, color: CHISPA, size: 0.05, life: 0.45, grav: 24, drag: 0.5, stretch: 0.03 }); P.emit({ p: c.p, n: 4, v: de(run).multiplyScalar(0.55).addScaledVector(U, 1.5), vel: 1.5, spread: 0.4, color: POLVO, alpha: 0.2, size: 0.8, life: 0.6, drag: 2 }); } }
      if (Math.abs(c.s - st.s) < 2.6 && Math.abs(c.x - st.x) < 1.9 && Math.abs(c.y - st.y - 0.6) < 1.7) { c.lado = Math.sign(c.x - st.x) || c.lado; c.vx = c.lado * rnd(15, 24); c.vy = rnd(9, 15); c.vs = st.v * rnd(0.9, 1.2); toca(c.p); }
      if (c.t > 6 || c.s < st.s - 26 || c.y < st.y - 40) { c.on = false; continue; }
      const q = this.im[c.k]; cu.at(c.s, c.x, c.y, a, true); c.p.set(a[0]!, a[1]!, a[2]!); if (!q) continue; B.setFromRotationMatrix(M.makeBasis(t3(a[3], a[4], a[5]), t3(a[6], a[7], a[8]), t3(-a[9]!, -a[10]!, -a[11]!)));
      if (c.k === 2) { c.w = damp(c.w, c.vs * 0.16, 2, dt); c.q.premultiply(Q.setFromAxisAngle(c.eje, c.w * dt)); B.multiply(c.q); } else { c.giro -= (c.vs / r) * dt * 0.4; B.multiply(Q.setFromAxisAngle(t3(0, 1, 0), -Math.atan2(c.vx, Math.max(20, c.vs)) + Math.sin(c.t * 7 + c.s * 0.01) * 0.12)).multiply(Q.setFromAxisAngle(t3(0, 0, 1), Math.sin(c.t * 5 + c.k) * (c.k ? 0.22 : 0.08))).multiply(Q.setFromAxisAngle(t3(1, 0, 0), c.giro)); }
      if (n[c.k]! < N) q.setMatrixAt(n[c.k]!++, M.compose(c.p, B, UNO));
    } for (let k = 0; k < this.im.length; k++) { const q = this.im[k]!; q.visible = n[k]! > 0; q.count = Math.max(1, n[k]!); if (n[k]) q.instanceMatrix.needsUpdate = true; }
  }
}
