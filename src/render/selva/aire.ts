// El aire de la Selva: polen que flota, enjambres que brillan a contraluz y gotas que caen de hoja en hoja. Una caja que va con la cámara y da la vuelta sola: un dibujo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mulberry } from '../geo.ts';
import { uFogCol, uFogSun, uSun } from '../environment.ts';
const { abs, attribute, cameraPosition, cameraWorldMatrix, cos, cross, dot, float, fract, max, min, mix, normalize, positionGeometry, pow, sin, smoothstep, time, varying, vec3 } = TSL as any; type V = any;
const N = 1100, CAJA = vec3(110, 56, 110);

/** `iR`: sitio en la caja y clase (menos de 0,55, polen; hasta 0,8, insecto; lo demás, gota). */
export function pielAire(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.fog = false; m.forceSinglePass = true;
  const i: V = attribute('iR', 'vec4'), f: V = fract(i.w.mul(91.7)).mul(60).toVar(), bicho: V = smoothstep(0.55, 0.551, i.w).mul(smoothstep(0.801, 0.8, i.w)).toVar(), gota: V = smoothstep(0.8, 0.801, i.w).toVar(), u: V = positionGeometry;
  const vuela: V = mix(vec3(sin(time.mul(0.5).add(f)), sin(time.mul(0.4).add(f.mul(2))), cos(time.mul(0.45).add(f.mul(3)))).mul(1.6), vec3(sin(time.mul(5.1).add(f)).add(sin(time.mul(11).add(f.mul(3))).mul(0.4)), sin(time.mul(6.3).add(f.mul(2))).mul(0.8), cos(time.mul(4.7).add(f.mul(5)))).mul(0.9), bicho).mul(gota.oneMinus());
  const p: V = fract(i.xyz.sub(cameraPosition.add(vec3(0, time.mul(gota.mul(26).add(0.3)), 0)).div(CAJA))).sub(0.5).mul(CAJA).add(vuela).toVar(), l: V = p.length().toVar(), X: V = cameraWorldMatrix.element(0).xyz, Y: V = cameraWorldMatrix.element(1).xyz;
  const t: V = max(l.mul(mix(float(0.0018), float(0.0028), bicho)), 0.03), lado: V = normalize(cross(vec3(0, 1, 0), p.add(vec3(0.001, 0, 0))));
  const flor: V = X.mul(u.x).add(Y.mul(u.y)).mul(t).mul(2), hilo: V = lado.mul(u.x).mul(max(l.mul(0.0014), 0.03)).add(vec3(0, 1, 0).mul(u.y).mul(1.1)); m.positionNode = cameraPosition.add(p).add(mix(flor, hilo, gota));
  // a contraluz se enciende; de espaldas al sol apenas se ve
  const sol: V = pow(max(dot(p.div(max(l, 0.1)), uSun), 0), 3), ala: V = sin(time.mul(38).add(f)).mul(0.35).add(0.75), pulso: V = pow(sin(time.mul(1.3).add(f.mul(4))).mul(0.5).add(0.5), 2);
  const luz: V = varying(mix(mix(pulso.mul(0.7).add(0.3), ala.mul(1.3), bicho), float(0.8), gota).mul(sol.mul(1.6).add(0.3)).mul(smoothstep(5, 14, l)).mul(smoothstep(54, 34, l))), tono: V = varying(mix(mix(uFogSun.mul(vec3(1.3, 1.15, 0.6)), uFogSun.mul(1.7), bicho), uFogCol.add(vec3(0.35, 0.4, 0.4)), gota)), k: V = varying(u), g: V = varying(gota);
  m.colorNode = tono.mul(luz).mul(mix(pow(smoothstep(0.5, 0, k.length()), 2), smoothstep(0.5, 0, abs(k.x)).mul(smoothstep(0.5, 0.1, abs(k.y))).mul(min(k.y.oneMinus(), 1)), g)); return m;
}
export function aire(mat: THREE.Material): THREE.Mesh {
  const r = mulberry(4242), C = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) C[i] = r();
  // los insectos van en enjambres: cada veinte comparten sitio
  let e = [0, 0, 0], q = 0; for (let i = 0; i < N; i++) if (C[i * 4 + 3]! > 0.55 && C[i * 4 + 3]! < 0.8) { if (q++ % 20 === 0) e = [r(), r(), r()]; for (let a = 0; a < 3; a++) C[i * 4 + a] = (e[a]! + (r() - 0.5) * (a === 1 ? 0.1 : 0.07) + 1) % 1; }
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as any) as THREE.InstancedBufferGeometry; g.setAttribute('iR', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = N;
  const m = new THREE.Mesh(g, mat); m.name = 'aire'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 4; return m;
}
