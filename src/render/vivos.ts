// Lo que se mueve en el mundo 3: bandadas que cruzan el cañón, piedras que se sueltan de la pared y el río del fondo.
// Todo se anima en la gráfica con el reloj: cada cosa es una sola malla para el nivel entero y el procesador no la toca.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Taller } from './caida.ts';
import { agua } from './canon.ts';
import { uFogCol, uFogSun, uSun, uZen } from './environment.ts';
import { gradNormal } from './materials.ts';
import { v3 } from './mega.ts';
const { abs, attribute, cos, dot, float, fract, max, mix, mx_noise_float, normalize, positionGeometry, positionViewDirection, positionWorld, pow, reflectVector, sin, smoothstep, time, vec3 } = TSL as any;
type V = any; const pos = (m: THREE.Matrix4) => v3().setFromMatrixPosition(m), TAU = Math.PI * 2;
const pon = (g: THREE.BufferGeometry, n: string, k: number, f: () => number[]) => { const N = g.attributes.position!.count, A = new Float32Array(N * k), v = f(); for (let i = 0; i < N; i++) A.set(v, i * k); g.setAttribute(n, new THREE.BufferAttribute(A, k)); return g; };

/** Bandadas a contraluz: vuelan en círculo sobre el abismo y baten las alas a su aire. */
export function bandadas(v: Taller, sitios: [s: number, x: number, y: number, r: number][]) {
  const L: THREE.BufferGeometry[] = []; for (const [s, x, y, R] of sitios) { const c = pos(v.marco(s, x, y)), giro = v.R() < 0.5 ? -1 : 1, base = v.R() * TAU; for (let i = 0; i < 16; i++) { const g = new THREE.BufferGeometry(), e = v.entre(1.5, 2.7); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0.5, 0.1, 0.1, 0, 0, -0.5, 0.5, 0.1, 0.1, 1.5, 0, -0.3, 0, 0, -0.5, 0, 0, 0.5, 0, 0, -0.5, -0.5, 0.1, 0.1, -0.5, 0.1, 0.1, 0, 0, -0.5, -1.5, 0, -0.3].map((q) => q * e), 3)); const fila = Math.ceil(i / 2) * (i % 2 ? 1 : -1); pon(g, 'uv', 2, () => [0, 0]); pon(g, 'aC', 4, () => [c.x, c.y + v.entre(-7, 7), c.z, (R + fila * v.entre(3, 5)) * giro]); pon(g, 'aF', 4, () => [base - Math.abs(fila) * v.entre(0.03, 0.05), v.R() * TAU, v.entre(6, 8.5), v.entre(14, 19)]); L.push(g); } }
  if (!L.length) return; const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), C: V = attribute('aC', 'vec4'), F: V = attribute('aF', 'vec4'), p: V = positionGeometry, R = C.w, r = abs(R), a = F.x.add(time.mul(F.w).div(r)), sg = R.sign(), dir = vec3(sin(a).negate().mul(sg), 0, cos(a)), fuera = vec3(cos(a).mul(sg), 0, sin(a)), late = sin(time.mul(F.z).add(F.y)).mul(smoothstep(-0.4, 0.5, sin(time.mul(0.6).add(F.y)))); // a ratos planean
  m.name = 'bandada'; m.colorNode = mix(vec3(0.012, 0.014, 0.02), uFogCol, 0.12); m.positionNode = vec3(C.x, C.y, C.z).add(fuera.mul(r)).add(vec3(0, sin(time.mul(0.35).add(F.x)).mul(9), 0)).add(fuera.mul(p.x)).add(dir.mul(p.z)).add(vec3(0, 1, 0).mul(p.y.add(abs(p.x).mul(late).mul(0.75))));
  const q = new THREE.Mesh(mergeGeometries(L, false)!, m); for (const g of L) g.dispose(); q.name = 'bandadas'; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; v.root.add(q);
}

/** Piedras que se desprenden de una cornisa y caen al fondo, cada una a su ritmo. */
export function desprendidas(v: Taller, sitios: [s: number, x: number, y: number][]) {
  const L: THREE.BufferGeometry[] = []; for (const [s, x, y] of sitios) for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(i ? v.entre(0.6, 2.2) : v.entre(3, 5), 0).scale(1, v.entre(0.6, 1), v.entre(0.7, 1.2)), c = pos(v.marco(s + v.entre(-14, 14), x + v.entre(-7, 7), y + v.entre(-4, 4))); pon(g, 'aC', 4, () => [c.x, c.y, c.z, v.entre(0, 1)]); pon(g, 'aF', 4, () => [v.entre(8, 13), v.entre(-3, 3), v.entre(-2, 2), v.R() * 0.9]); L.push(g); }
  if (!L.length) return; const m = new THREE.MeshStandardNodeMaterial(), C: V = attribute('aC', 'vec4'), F: V = attribute('aF', 'vec4'), t = fract(time.div(F.x).add(C.w)).mul(F.x).toVar(), cae = max(t.sub(1.2).sub(F.w), 0).toVar(), a = cae.mul(F.y), co = cos(a), se = sin(a), giro = (p: V): V => vec3(p.x.mul(co).sub(p.y.mul(se)), p.x.mul(se).add(p.y.mul(co)), p.z), p: V = giro(positionGeometry);
  m.name = 'desprendidas'; m.positionNode = vec3(C.x, C.y, C.z).add(p.mul(smoothstep(0, 0.8, t)).mul(smoothstep(F.x, F.x.sub(0.5), t))).add(vec3(F.z.mul(cae), cae.mul(cae).mul(-11), F.y.mul(cae)));
  m.colorNode = vec3(0.3, 0.25, 0.2); m.roughnessNode = float(0.95); m.emissiveNode = vec3(0.3, 0.25, 0.2).mul(uZen.mul(0.8).add(uFogCol.mul(0.15)));
  const q = new THREE.Mesh(mergeGeometries(L, false)!, m); for (const g of L) g.dispose(); q.name = 'desprendidas'; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; v.root.add(q);
}

/** El río del fondo: sigue la garganta, refleja el cielo y brilla hacia el sol. */
export function rio(v: Taller) {
  const nivel = agua(v.lv), tierra = v.env.suelo; if (!nivel || !tierra) return; const X = [-1, -0.75, -0.52, -0.32, -0.15, 0, 0.15, 0.32, 0.52, 0.75, 1], L = 324, o: number[] = [], G: { g: THREE.BufferGeometry; c: number }[] = [];
  for (let c = -160; c < v.lv.length + 760; c += L) { const P: number[] = [], U: number[] = [], I: number[] = []; for (let s = c, k = 0; s <= c + L; s += 12, k++) { const ha = v.env.ground.at(s - 9, 0, 0, o)[3]!, hb = v.env.ground.at(s + 9, 0, 0, o)[3]!, cv = (hb - ha) / 18, hasta = [-1, 1].map((d) => { let x = 24; while (x < 430 && tierra(d * x, s) < nivel(s) + 4) x += 6; return x + 8; }); /* de orilla a orilla: por dentro de la roca asomaba por detrás en otro tramo */ for (const u of X) { const x = u * hasta[u < 0 ? 0 : 1]!; v.env.ground.at(s, x * cv > 0.85 ? 0.85 / cv : x, v.hy(s) + nivel(s), o); P.push(o[0]!, o[1]!, o[2]!); U.push(x, s); } if (k) for (let i = 0; i < X.length - 1; i++) { const a = (k - 1) * X.length + i, b = a + X.length; I.push(a, a + 1, b + 1, a, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); G.push({ g, c }); }
  const m = new THREE.MeshStandardNodeMaterial(), u: V = TSL.uv() as any, w: V = positionWorld, on = (k: number, q: number): V => mx_noise_float(vec3(u.x.mul(k), u.y.mul(k * 0.55).add(time.mul(q)), time.mul(0.22))), h1 = on(0.05, 0.9).toVar(), h2 = on(0.19, 1.7).toVar(), n: V = gradNormal(vec3(h1, 0, h2).mul(0.16).add(vec3(h2, 0, h1).mul(0.08)), w).toVar();
  const f = pow(float(1).sub(max(dot(n, positionViewDirection), 0)), 4).toVar(), rv: V = normalize(reflectVector), sol = max(dot(rv, uSun), 0), esp = smoothstep(0.34, 0.62, h2.add(h1.mul(0.7))); m.name = 'rio'; m.normalNode = n; m.roughnessNode = float(0.14); m.colorNode = mix(vec3(0.012, 0.05, 0.045), vec3(0.6, 0.72, 0.68), esp.mul(0.35));
  m.emissiveNode = mix(uZen.mul(0.25), mix(uFogCol, uFogSun, pow(sol, 4)), smoothstep(-0.05, 0.5, rv.y).oneMinus().mul(0.7).add(0.3)).mul(f.mul(0.8).add(0.05)).add(uFogSun.mul(pow(sol, 90).mul(2.5)));
  for (const { g, c } of G) { const q = new THREE.Mesh(g, m); q.name = 'rio'; q.receiveShadow = true; q.castShadow = false; v.root.add(q); v.env.chunks.push({ g: q as any, s0: c - 100, s1: c + L + 100 }); } // a trozos, que aparecen y se van con los del terreno: suelto, el agua de otro tramo flotaba en el aire
}
