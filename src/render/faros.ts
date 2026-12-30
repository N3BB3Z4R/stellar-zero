// Faros de la franja azul: a ras de pista una franja en llano no se ve a 200 m, así que dos astas de luz añil marcan su entrada y un velo bajo recorre sus bordes.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { topAt } from '../sim/sim.ts';
const { attribute, vec3, vec4, sin, time, pow, abs, smoothstep, mix } = TSL as any;
let mat: THREE.MeshBasicNodeMaterial | null = null;
/** `aFaro`: a lo ancho (-1 a 1), a lo alto (0 a 1), metros a lo largo y clase (0 asta, 1 velo). */
function material() {
  if (mat) return mat; mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); mat.name = 'faros'; mat.fog = false; mat.forceSinglePass = true;
  const a = attribute('aFaro', 'vec4').toVar(), alma = smoothstep(1, 0.35, abs(a.x)), ola = pow(sin(a.y.mul(9).sub(time.mul(6))).mul(0.5).add(0.5), 4), onda = pow(sin(a.z.mul(0.16).sub(time.mul(7))).mul(0.5).add(0.5), 3);
  const pie = smoothstep(0.11, 0.19, a.y).mul(0.67).add(0.33); // por debajo de los 3 m, a un tercio: detrás está la caja siguiente
  const asta = alma.mul(smoothstep(1, 0.25, a.y)).mul(pie), velo = pow(a.y.oneMinus(), 2).mul(onda.mul(0.4).add(0.22));
  mat.colorNode = vec4(mix(vec3(0.14, 0.2, 2.6), vec3(1.6, 1.9, 5), pow(alma, 5).mul(a.w.oneMinus()).mul(ola.mul(0.5).add(0.35))), mix(asta, velo, a.w)); return mat;
}
export function faros(lv: Level, cu: Curve): THREE.Mesh[] {
  return lv.blocks.filter((b) => b.surf === 'escudo' && b.role === 'floor' && !b.motion && !b.trigger).map((b) => {
    const P: number[] = [], A: number[] = [], I: number[] = [], o = new Float64Array(12), v = (s: number, x: number, y: number, ...a: number[]) => { cu.at(s, x, y, o); P.push(o[0]!, o[1]!, o[2]!); A.push(...a); }, cara = () => { const n = P.length / 3 - 4; I.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); };
    for (const x of [b.x0 + 0.25, b.x1 - 0.25]) {
      const s = b.s0 + 0.5, y = topAt(b, s), h = 26, w = 0.5;
      for (const [dx, ds] of [[w, 0], [0, w]] as const) { for (const q of [0, 1]) for (const d of [-1, 1]) v(s + ds * d, x + dx * d, y + h * q, d, q, 0, 0); cara(); }
      for (let a = b.s0; a < b.s1 - 0.1; a += 4) { const c = Math.min(b.s1, a + 4); for (const q of [0, 1]) for (const t of [a, c]) v(t, x, topAt(b, Math.min(t, b.s1 - 0.01)) + 1.3 * q, 0, q, t, 1); cara(); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aFaro', new THREE.BufferAttribute(new Float32Array(A), 4)); g.setIndex(I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material()); m.name = 'faros'; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; m.userData.sh = false; return m;
  });
}
