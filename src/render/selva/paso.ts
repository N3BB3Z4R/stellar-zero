// Madera que se pisa, sin calzada encima: el lomo del árbol caído y las ramas que lanzan. Más clara y más seca que la corteza de alrededor: es lo que dice de lejos por dónde se va.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { lee } from '../dibujo-agua.ts';
import { uFogCol, uFogSun, uZen } from '../environment.ts';
const { attribute, cameraViewMatrix, cross, float, mix, normalize, normalWorldGeometry, smoothstep, vec2, vec3 } = TSL as any; type V = any;
/** `uv` en metros (a lo ancho, a lo largo) y `aOsc`, la sombra de cada vértice. `clara`: la de las ramas, casi blanca y con las rayas cruzadas del abedul. */
export function pielPaso(clara: boolean, u: V, osc: V, lado: V = vec3(1, 0, 0)): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), n0: V = normalize(normalWorldGeometry).toVar(), G: V = lee(u.mul(vec2(1, 0.12)), 23, 23).toVar(), p: V = vec2(u.x.add(G.z.sub(0.42).mul(3)), u.y.mul(0.11)), A: V = lee(p, 7, 7, 0.3).toVar(), B: V = lee(p, 2.3, 2.3, 0.7).toVar();
  const surco: V = smoothstep(0.3, 0.58, A.z.mul(0.6).add(B.z.mul(0.4))).toVar(), M: V = lee(u, 38, 38, 0.2).toVar(), tan: V = normalize(cross(vec3(0, 1, 0), cross(lado, vec3(0, 1, 0)))).toVar();
  let c: V; if (clara) { const k: V = lee(vec2(u.x.mul(0.2), u.y), 9, 9, 0.45).toVar(), raya: V = smoothstep(0.52, 0.74, k.z).mul(smoothstep(0.3, 0.55, M.w)); c = mix(mix(vec3(0.3, 0.23, 0.15), vec3(0.62, 0.5, 0.34), surco), vec3(0.13, 0.08, 0.045), raya.mul(0.7)).mul(M.z.mul(0.5).add(0.75)); }
  else c = mix(mix(vec3(0.05, 0.028, 0.015), vec3(0.36, 0.23, 0.125), surco), vec3(0.11, 0.15, 0.03), smoothstep(0.45, 0.62, M.w.mul(0.5).add(A.w.mul(0.3)).add(surco.oneMinus().mul(0.16))).mul(0.6)).mul(M.z.mul(0.7).add(0.65));
  c = c.mul(osc).toVar(); m.colorNode = c; m.roughnessNode = mix(float(0.95), float(0.72), surco); m.normalNode = normalize(n0.sub(tan.mul(A.x.sub(0.5).add(B.x.sub(0.5).mul(0.7)).mul(1.3)))).transformDirection(cameraViewMatrix);
  m.emissiveNode = c.mul(uZen.mul(0.9).add(uFogCol.mul(0.35)).add(uFogSun.mul(0.12))); return m;
}
/** Con los atributos de una malla suelta. */
export const pielLomo = () => pielPaso(false, attribute('uv', 'vec2'), attribute('aOsc', 'float'), attribute('aLado', 'vec3'));
