// Las hojas de varios metros que bordean y rematan las ramas que lanzan: piel con manchas, nervios que se ramifican, borde comido y seco, y sol que las atraviesa.
import type * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { lee } from '../dibujo-agua.ts';
import { uFogSun, uSun } from '../environment.ts';
const { abs, cameraPosition, cameraViewMatrix, dot, float, fract, mix, normalize, normalView, positionWorld, pow, max, smoothstep, vec2, vec3 } = TSL as any; type V = any;
/** Retoca la piel de `rama-hoja`. `u`: de -1 a 1 a lo ancho y de 0 a 1 a lo largo; `cama`: 1 en la hoja que lanza, que conserva su verde claro y su borde entero. */
export function pielHojaGrande(m: THREE.MeshStandardNodeMaterial, u: V, z: V, cama: V) {
  const a: V = abs(u.x).toVar(), q: V = vec2(u.x.mul(3), u.y.mul(9)).add(z.mul(37)), A: V = lee(q, 4.6, 4.6).toVar(), B: V = lee(q, 1.1, 1.1, 0.4).toVar(), libre: V = float(1).sub(cama).toVar();
  // nervios laterales curvados y, entre ellos, los menudos que los cruzan
  const t: V = u.y.mul(11).sub(a.mul(1.9)).sub(a.mul(a).mul(0.8)).add(A.x.sub(0.5).mul(0.35)).toVar(), k: V = fract(t).sub(0.5).toVar(), lat: V = smoothstep(0.07, 0.015, abs(k)).mul(smoothstep(1.02, 0.7, a)), men: V = smoothstep(0.16, 0.04, abs(fract(a.mul(13).add(B.y.mul(1.6))).sub(0.5))).mul(0.35), nervio: V = max(smoothstep(0.075, 0.02, a), max(lat.mul(0.75), men)).toVar();
  const seco: V = smoothstep(0.72, 1.02, a.add(A.w.sub(0.5).mul(0.55))).toVar(), tono: V = fract(z.mul(7.13)), verde: V = mix(vec3(0.028, 0.12, 0.022), vec3(0.14, 0.24, 0.035), tono).mul(A.z.mul(1.1).add(0.4)).mul(B.z.mul(0.5).add(0.72)), hoja: V = mix(mix(verde, vec3(0.32, 0.4, 0.13), nervio.mul(0.6)), vec3(0.24, 0.13, 0.04), seco.mul(0.75)).mul(abs(k).mul(-0.5).add(1.1));
  const era: V = m.colorNode, luzEra: V = m.emissiveNode; m.colorNode = mix(hoja, era.mul(A.z.mul(0.35).add(0.82)), cama);
  // cada paño entre nervios se abomba: es lo que quita el aspecto de cartulina
  const lomo: V = vec3(u.x.sign().mul(k).mul(0.55), 0, k.mul(1.15)).add(vec3(A.x.sub(0.5), 0, A.y.sub(0.5)).mul(0.9)).mul(libre.mul(0.75).add(0.25)); m.normalNode = normalize(normalView.add(lomo.transformDirection(cameraViewMatrix).mul(lomo.length()).mul(0.8)));
  m.roughnessNode = mix(float(0.5), float(0.8), seco).add(B.w.sub(0.5).mul(0.25));
  const v: V = normalize(positionWorld.sub(cameraPosition)), pasa: V = pow(max(dot(v, uSun), 0), 2.5).mul(0.8).add(0.07), sol: V = vec3(0.42, 0.62, 0.06).mul(uFogSun).mul(pasa).mul(nervio.mul(-0.6).add(1)).mul(seco.mul(-0.7).add(1)).mul(A.z.mul(0.8).add(0.4)); m.emissiveNode = mix(hoja.mul(0.2).add(sol), luzEra, cama);
  // borde mordido y algún agujero de oruga, solo donde no se pisa
  const come: V = smoothstep(0.66, 0.74, B.w.mul(0.45).add(A.w.mul(0.55)).add(a.mul(0.12))), filo: V = smoothstep(0.98, 0.9, a.add(max(B.x.sub(0.45), 0).mul(0.5))); m.opacityNode = mix(filo.mul(float(1).sub(come)), float(1), cama); m.alphaTest = 0.5;
}
