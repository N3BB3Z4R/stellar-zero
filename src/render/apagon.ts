// El apagón de Las Muelas: a partir de una distancia de la cámara no queda luz, salvo la que llevan los disparos y los faros. Va en el color final de cada material, así que no toca ninguna luz de escena.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from './shared.ts';
const { diffuseColor, exp, float, mix, output, positionView, smoothstep, vec3, vec4 } = TSL as any;
/** Metros desde la cámara donde empieza lo oscuro (muy lejos: hay luz); metros por delante de los tres disparos en vuelo; fuerza de los faros. */
export const uOscuro = shared(1e6), uTiros = shared(new THREE.Vector3(-999, -999, -999)), uFaros = shared(0);
export const seApaga = (id: string) => id === 'w11l2';
const hechos = new WeakSet<THREE.Material>();
export function apaga(m: any): any {
  if (hechos.has(m)) return m; hechos.add(m); const antes = m.outputNode ?? output, d = positionView.z.negate(), k = smoothstep(uOscuro, uOscuro.add(8), d), luz = (q: any) => { const e = d.sub(q).div(20); return exp(e.mul(e).negate()); };
  const tiros = luz(uTiros.x).add(luz(uTiros.y)).add(luz(uTiros.z)), roja = /aviso/.test(m.name) ? 0.5 : 0.012; // los muros no se apagan del todo: a oscuras, pero justo
  m.outputNode = vec4(antes.rgb.mul(mix(float(1), float(roja), k)).add(vec3(diffuseColor.rgb).add(0.02).mul(vec3(0.9, 1.7, 2.2).mul(tiros).add(vec3(0.3, 0.34, 0.42).mul(uFaros).mul(smoothstep(48, 8, d)))).mul(k)), antes.a); return m;
}
/** Todo lo que haya colgado de `r`, menos lo que ya brilla por sí mismo. */
export function apagaTodo(r: THREE.Object3D) { r.traverse((o: any) => { if (o.material && !/^(cae|mancha|flechas|borde|bala)$/.test(o.material.name)) apaga(o.material); }); }
