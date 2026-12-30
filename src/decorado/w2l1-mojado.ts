// La calzada mojada por el agua de la ballena en «Escarcha»: una película oscura con charcos que reflejan el sol, y que se seca al rato. No tapa las marcas ni los bordes: nunca pasa de media opacidad.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogSun, uSun, uZen } from '../render/environment.ts';
import { shared } from '../render/shared.ts';
const { attribute, cameraPosition, dot, max, mix, mx_noise_float, normalize, positionWorld, pow, reflect, smoothstep, varying, vec3 } = TSL as any;
type V = any;
/** x, cuánto queda de agua; y, segundos: los charcos tiemblan. */
export const uMoja = shared(new THREE.Vector2(0, 0));
export function materialMojado() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); m.name = 'calzada mojada';
  const D: V = varying(attribute('aD', 'vec4')), w: V = positionWorld, n1: V = mx_noise_float(w.mul(vec3(0.13, 0, 0.13))).toVar(), n2: V = mx_noise_float(w.mul(vec3(0.5, 0, 0.5))).toVar(), onda: V = mx_noise_float(vec3(w.x.mul(1.7), uMoja.y.mul(2.2), w.z.mul(1.7))).toVar(), onda2: V = mx_noise_float(vec3(w.x.mul(1.7), uMoja.y.mul(2.2).add(9), w.z.mul(1.7))).toVar();
  const charco: V = smoothstep(-0.12, 0.2, n1.add(n2.mul(0.35)).add(uMoja.x.sub(1).mul(0.7))).toVar(), v: V = normalize(w.sub(cameraPosition)).toVar(), N: V = normalize(vec3(onda.mul(0.07), 1, onda2.mul(0.07))), R: V = reflect(v, N).toVar(), f: V = pow(max(dot(v, N).negate(), 0).oneMinus(), 4).toVar(), sol: V = max(dot(R, uSun), 0).toVar();
  m.colorNode = mix(vec3(0.012, 0.02, 0.028), mix(uFogCol, uZen, smoothstep(0, 0.5, R.y)).mul(0.75), f.mul(0.85).add(0.06)).add(uFogSun.mul(pow(sol, 26).mul(0.7).add(pow(sol, 260).mul(2.5)))).add(uFogCol.mul(smoothstep(0.42, 0.6, onda.add(n2.mul(0.3)))).mul(0.25));
  m.opacityNode = charco.mul(0.38).add(0.12).mul(D.x).mul(smoothstep(0, 0.3, uMoja.x)); return m;
}
