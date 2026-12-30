// Los postes y carteles del borde se deshacen en trama antes de pasar junto a la cámara: a 16 m están enteros y a 9 ya no se ven.
import type * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
type V = any;
const { attribute, dot, float, floor, fract, mix, positionWorld, screenCoordinate, smoothstep, step, vec2, vec3 } = TSL as V;

/** Verdadero donde queda señal. */
export const quedaCerca = (): V => smoothstep(9, 16, positionWorld.sub((TSL as V).cameraPosition).length()).greaterThan(fract(fract(dot(floor(screenCoordinate.xy), vec2(0.06711056, 0.00583715))).mul(52.9829189)));

const hechos = new WeakSet<THREE.Material>();
/** Al material de avisos: el armazón del poste (clase 5) sale en metal pintado y, de la clase 4 en adelante, todo se deshace de cerca. La clase 6 es una placa de flechas montada en un poste. */
export function postes(m: THREE.MeshStandardNodeMaterial): THREE.MeshStandardNodeMaterial {
  if (hechos.has(m)) return m; hechos.add(m); const n = m as V, k: V = attribute('aEdge', 'vec2').x, arm = step(float(4.5), k).mul(step(k, float(5.5)));
  n.colorNode = mix(n.colorNode, vec3(0.3, 0.29, 0.28), arm); n.roughnessNode = mix(n.roughnessNode, float(0.5), arm); n.metalnessNode = mix(n.metalnessNode, float(0.35), arm); n.emissiveNode = n.emissiveNode.mul(arm.oneMinus());
  n.maskNode = k.lessThan(3.5).or(quedaCerca()); return m;
}
