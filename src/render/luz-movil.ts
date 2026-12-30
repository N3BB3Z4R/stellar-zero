// Luz de la calidad «Móvil»: sol con brillo barato (GGX aproximado, el de los juegos de teléfono) y ambiente de un cubo de 64 con sus mipmaps: dos lecturas y ninguna textura precalculada en gráfica.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from './shared.ts';
const { cubeTexture, diffuseContribution, exp2, float, max, metalness, min, mix, normalView, normalWorld, normalize, positionViewDirection, reflectVector, roughness, diffuseColor, vec2, vec3, vec4 } = TSL as any;
type V = any;
/** Cuánto ambiente hay ahora: lo que en las demás calidades es `scene.environmentIntensity`. */
export const uAmb = shared(1);
const uGiro = shared(new THREE.Vector2(1, 0)), LADO = 64, cubo = new THREE.CubeRenderTarget(LADO, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), C: V = cubeTexture(cubo.texture);
let de: THREE.Texture | null = null;
/** Pasa el cielo del mundo al cubo; una vez por mundo. `rot` es el mismo giro que lleva el cielo de fondo. */
export function ambiente(r: THREE.WebGPURenderer, cielo: THREE.Texture | undefined, rot: number) { uGiro.value.set(Math.cos(rot), Math.sin(rot)); if (cielo && cielo !== de) { de = cielo; cubo.fromEquirectangularTexture(r as any, cielo); } }
const lee = (d: V, nivel: V): V => { const g: V = uGiro; return C.sample(vec3(d.x.mul(g.x).add(d.z.mul(g.y)), d.y, d.z.mul(g.x).sub(d.x.mul(g.y)))).level(nivel).rgb.mul(uAmb); };

export class LuzMovil extends (THREE as any).LightingModel {
  direct({ lightDirection, lightColor, reflectedLight }: V) {
    const nl: V = normalView.dot(lightDirection).clamp().toVar(), h: V = normalize(lightDirection.add(positionViewDirection)), nh: V = normalView.dot(h).clamp(), lh: V = lightDirection.dot(h).clamp(), a2: V = max(roughness.mul(roughness), 0.004).toVar(), d: V = nh.mul(nh).mul(a2.mul(a2).sub(1)).add(1.00001).toVar(), e: V = lightColor.mul(nl).mul(1 / Math.PI).toVar();
    reflectedLight.directDiffuse.addAssign(e.mul(diffuseContribution)); reflectedLight.directSpecular.addAssign(e.mul(mix(vec3(0.04), diffuseColor.rgb, metalness)).mul(min(a2.mul(a2).div(d.mul(d).mul(max(lh.mul(lh), 0.1)).mul(a2.mul(4).add(2))), 60)));
  }
  indirect(b: V) {
    const { ambientOcclusion: ao, irradiance, reflectedLight: R } = b.context, nv: V = normalView.dot(positionViewDirection).clamp(), r4: V = roughness.mul(vec4(-1, -0.0275, -0.572, 0.022)).add(vec4(1, 0.0425, 1.04, -0.04)).toVar(), k: V = min(r4.x.mul(r4.x), exp2(nv.mul(-9.28))).mul(r4.x).add(r4.y), ab: V = vec2(-1.04, 1.04).mul(k).add(r4.zw), f0: V = mix(vec3(0.04), diffuseColor.rgb, metalness);
    R.indirectDiffuse.addAssign(lee(normalWorld, float(5)).add(irradiance.mul(1 / Math.PI)).mul(diffuseContribution).mul(ao)); R.indirectSpecular.addAssign(lee(reflectVector, roughness.mul(5)).mul(f0.mul(ab.x).add(ab.y)).mul(ao));
  }
}
/** Todos los materiales con luz pasan por aquí: ninguno pide el ambiente de three, que se calcula en gráfica. */
export function ponLuz() { const M = THREE.MeshStandardNodeMaterial.prototype as any; M.setupLightingModel = () => new LuzMovil(); M.setupEnvironment = () => null; }
