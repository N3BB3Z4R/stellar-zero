// Los bloques de hielo que la ballena arranca en «Escarcha»: cortes irregulares, canto claro, vetas y agua verde por dentro, y nieve en la cara de arriba. El hielo es el de las columnas del 14-1.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogSun, uSun, uZen } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { hielo as cala, normalHielo } from '../render/hielo.ts';
const { abs, attribute, cameraPosition, dot, float, max, mix, mx_noise_float, normalWorld, normalize, positionWorld, pow, smoothstep, varying, vec2, vec3 } = TSL as any; type V = any;
/** Un bloque de 1,15 de lado partido a planos, sin dos cantos iguales. `aC`: metros al canto de su cara y, en y, cuánta nieve le toca. */
export function bloqueRoto(sem: number): THREE.BufferGeometry {
  const r = mulberry(sem * 97 + 11), L = 1.15, g = new THREE.BoxGeometry(L, L, L, 4, 3, 4).toNonIndexed(), p = g.attributes.position!, nn = g.attributes.normal!, U: number[] = [], C: number[] = [], v = new THREE.Vector3(), cortes = Array.from({ length: 7 }, () => { const a = r() * 6.283, e = (r() - 0.3) * 1.1; return { n: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), d: 0.52 + r() * 0.16 }; });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const N = [nn.getX(i), nn.getY(i), nn.getZ(i)], q = [v.x, v.y, v.z], ej = N.findIndex((k) => Math.abs(k) > 0.5), a = q[(ej + 1) % 3]!, b = q[(ej + 2) % 3]!; U.push((ej === 1 ? a : ej === 0 ? b : a) * 9 + ej * 23 + sem * 41, (ej === 1 ? b : v.y) * 9); C.push((L / 2 - Math.max(Math.abs(a), Math.abs(b))) * 9);
    for (const c of cortes) { const s = v.dot(c.n) - c.d; if (s > 0) v.addScaledVector(c.n, -s); } const k = 1 + fbm(v.x * 2.3 + sem, v.y * 2.3, v.z * 2.3, 2) * 0.16; p.setXYZ(i, v.x * k, v.y * k + (v.y > 0.4 ? fbm(v.x * 3, sem, v.z * 3, 2) * 0.1 : 0), v.z * k); }
  g.computeVertexNormals(); const A: number[] = []; for (let i = 0; i < p.count; i++) A.push(C[i]!, Math.max(0, Math.min(1, (nn.getY(i) - 0.25) / 0.3))); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(A, 2)); return g;
}
export function materialBloque(): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial(), v: V = varying(attribute('uv', 'vec2')), C: V = varying(attribute('aC', 'vec2')), ojo: V = normalize(positionWorld.sub(cameraPosition)).toVar(), sol: V = max(dot(ojo, uSun), 0).toVar(), cara: V = abs(dot(normalWorld, ojo)).toVar(), fino: V = pow(cara.oneMinus(), 1.6).toVar(), cielo: V = uFogCol.mul(0.55).add(uZen.mul(0.5)).toVar();
  const I = cala({ u: v, hondo: 4.5, escala: 4, pasos: 4, grietas: 0.7, rayas: 0.05, burbujas: 0.7, sueltas: true, escarcha: 0.25, polvo: 0, borde: C.x, alcance: [170, 50], fondo: (p: V) => mix(vec3(0.05, 0.27, 0.36), vec3(0.34, 0.8, 0.95), smoothstep(-0.3, 0.8, mx_noise_float(vec3(p.x.mul(0.5), p.y.mul(0.14), 3)).add(mx_noise_float(vec3(p.x.mul(2.3), p.y.mul(0.35), 7)).mul(0.5)))) });
  const velo: V = smoothstep(0.12, 0.62, mx_noise_float(vec3(v.mul(vec2(1.5, 0.16)), 1)).add(mx_noise_float(vec3(v.mul(vec2(4.1, 0.45)), 2)).mul(0.45)).add(0.16)).mul(0.42), canto: V = smoothstep(1.3, 0.05, C.x.add(mx_noise_float(v.mul(1.1)).mul(0.8))).mul(0.85), blanco: V = max(velo, canto).toVar(), nev: V = smoothstep(0.35, 0.6, C.y.add(mx_noise_float(v.mul(0.55)).mul(0.5)).add(mx_noise_float(v.mul(2.3)).mul(0.2))).toVar(), grueso: V = mix(float(0.3), float(1), fino.add(blanco).min(1)).toVar();
  const contra: V = max(dot(normalWorld, uSun).negate(), 0).mul(0.45).add(pow(sol, 3).mul(0.5)).add(fino.mul(0.22));
  m.colorNode = mix(mix(I.col.mul(vec3(1.2, 1.25, 0.9)).add(vec3(0.03, 0.08, 0.1)).mul(grueso), vec3(0.8, 0.9, 0.95), blanco), vec3(0.72, 0.78, 0.86), nev); m.roughnessNode = mix(mix(I.rough, float(0.5), blanco), float(0.86), nev);
  m.normalNode = normalHielo(I.nxy.add(vec2(mx_noise_float(vec3(v.mul(vec2(1.7, 0.4)), 4)), mx_noise_float(vec3(v.mul(vec2(0.7, 0.9)), 5))).mul(0.32)).mul(nev.oneMinus()).add(vec2(mx_noise_float(vec3(v.mul(1.9), 8)), mx_noise_float(vec3(v.mul(1.9), 9))).mul(nev).mul(0.14)), v);
  m.emissiveNode = I.em.mul(cielo).mul(vec3(1.15, 1.2, 0.85)).mul(grueso).add(mix(vec3(0.02, 0.13, 0.18), vec3(0.3, 0.74, 0.78), fino.mul(0.95).add(blanco.mul(0.35))).mul(cielo)).add(uFogSun.mul(mix(vec3(0.42, 0.88, 0.8), vec3(1.5, 1, 0.6), sol.mul(fino).mul(1.5).min(1))).mul(contra)).mul(nev.oneMinus()).add(vec3(0.88, 0.92, 0.97).mul(uZen.mul(0.2).add(uFogCol.mul(0.1))).mul(nev));
  m.name = 'bloque arrancado'; return m;
}
