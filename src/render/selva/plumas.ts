// Plumas de quetzal: cañón claro, barbas inclinadas que se separan en mechones, punta redonda y verde que vira a azul y a violeta según se mire. Todas en un solo dibujo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { lee } from '../dibujo-agua.ts';
import { uFogCol, uFogSun, uSun, uZen } from '../environment.ts';
const { abs, attribute, cameraPosition, cameraViewMatrix, cross, dot, exp, float, floor, fract, max, mix, modelWorldMatrix, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, time, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
/** Colores: 0 esmeralda larga, 1 carmesí, 2 oro, 3 turquesa. */
export class Plumero {
  P: number[] = []; Q: number[] = []; C: number[] = []; W: number[] = []; private m = new THREE.Matrix4(); private q = new THREE.Quaternion();
  /** Nace en `p`, crece hacia `dir`, enseña la cara a `cara`. `s`: metro en que se eriza. `v`: cuánto está enterrada, desde qué metro sale y cuánto tarda. */
  pon(p: P3, dir: P3, cara: P3, l: number, ancho: number, color: number, s: number, v: readonly number[] = [0, 0, 1]) { const y = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(y, cara).normalize(), z = new THREE.Vector3().crossVectors(x, y); this.q.setFromRotationMatrix(this.m.makeBasis(x, y, z)); this.P.push(p.x, p.y, p.z, l); this.Q.push(this.q.x, this.q.y, this.q.z, this.q.w); this.C.push(ancho, color, (this.P.length * 0.618) % 1, s); this.W.push(v[0]!, v[1]!, v[2]!); }
  geo() {
    const g = new THREE.InstancedBufferGeometry(), F = 7, P: number[] = [], I: number[] = []; for (let i = 0; i <= F; i++) for (const x of [-1, 0, 1]) P.push(x, i / F, 0); for (let i = 0; i < F; i++) for (const j of [0, 1]) { const a = i * 3 + j; I.push(a, a + 1, a + 4, a, a + 4, a + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); for (const [n, a, k] of [['iP', this.P, 4], ['iQ', this.Q, 4], ['iC', this.C, 4], ['iV', this.W, 3]] as const) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k)); g.instanceCount = this.P.length / 4; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return g;
  }
}
/** `uS`, el metro de la nave: al pasar se erizan y tiemblan. `uAbre`, lo que ruge: la corona se abre entera. */
export function pielPluma(uS: V, uAbre: V): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 }), a: V = attribute('iP', 'vec4'), q: V = attribute('iQ', 'vec4'), c: V = attribute('iC', 'vec4'), v: V = attribute('iV', 'vec3'), p: V = positionGeometry, e: V = p.y, L: V = a.w;
  const gira = (x: V): V => x.add(cross(q.xyz, cross(q.xyz, x).add(x.mul(q.w))).mul(2)), dq: V = c.w.sub(uS).sub(25).div(55), eriza: V = mix(exp(dq.mul(dq).negate()), uAbre, step(9e4, c.w)).toVar();
  const tiembla: V = sin(time.mul(c.z.mul(9).add(17)).add(c.z.mul(40)).sub(e.mul(5))).mul(eriza).mul(0.035).add(sin(time.mul(1.6).add(c.z.mul(19)).sub(e.mul(2.6))).mul(0.03)), cae: V = e.mul(e).mul(eriza.mul(-0.26).add(c.z.mul(0.12)).add(0.24)); // se vence por la punta; erizada, se pone tiesa
  const lo: V = vec3(p.x.mul(c.x).add(e.mul(e).mul(L).mul(c.z.sub(0.5)).mul(0.14)), e.mul(L).mul(eriza.mul(0.05).add(1)), abs(p.x).mul(c.x).mul(-0.22).add(L.mul(tiembla.sub(cae)))), w0: V = a.xyz.add(gira(lo)), sale: V = smoothstep(0, 1, uS.sub(v.y).div(v.z));
  m.positionNode = vec3(w0.x, w0.y.sub(v.x.mul(sale.oneMinus())), w0.z);
  const mu = (x: V): V => modelWorldMatrix.mul(vec4(gira(x), 0)).xyz, n0: V = normalize(varying(mu(vec3(0, e.mul(0.7), 1)))), tx: V = normalize(varying(mu(vec3(1, 0, 0)))), k: V = varying(vec4(p.x, e, L, c.x)), id: V = varying(vec2(c.y, c.z));
  // forma: estrecha en el cañón, ancha a dos tercios y redonda en la punta; los mechones se abren por el borde
  const x: V = k.x, y: V = k.y, ax: V = abs(x).toVar(), barba: V = y.mul(k.z).sub(ax.mul(k.w).mul(1.25)).toVar(), mech: V = lee(vec2(barba.mul(1.1), id.y.mul(31).add(step(0, x).mul(7))), 5, 5).toVar(), punta: V = y.sub(0.8).div(0.2).max(0), forma: V = smoothstep(0.02, 0.4, y).mul(0.72).add(0.2).mul(punta.mul(punta).oneMinus().max(0).sqrt()).mul(mech.z.sub(0.5).mul(0.42).add(0.94)), rot: V = smoothstep(0.3, 0.22, mech.w).mul(smoothstep(0.25, 0.7, ax)), canon: V = smoothstep(0.075, 0.035, ax.mul(y.mul(0.9).add(0.55)));
  m.opacityNode = step(ax, forma).mul(rot.oneMinus()).max(step(ax, 0.045).mul(step(y, 0.93)));
  const bor: V = ax.div(forma.max(0.05)).toVar(), hilo: V = abs(fract(barba.mul(3.2)).sub(0.5)).mul(2).toVar(), g: V = positionWorld.sub(cameraPosition), dist: V = dot(g, g).sqrt().toVar(), vis: V = g.div(dist), cerca: V = smoothstep(420, 90, dist), signo: V = step(0, x).mul(2).sub(1);
  const n1: V = normalize(n0.add(tx.mul(signo.mul(0.32).add(hilo.sub(0.5).mul(cerca).mul(0.5))))).toVar(), cara: V = step(0, dot(n1, vis)).mul(-2).add(1), nn: V = n1.mul(cara).toVar(), ang: V = abs(dot(nn, vis)).toVar(), es = (z: number): V => step(abs(id.x.sub(z)), 0.5);
  const verde: V = mix(mix(vec3(0.08, 0.03, 0.3), vec3(0.005, 0.2, 0.3), smoothstep(0.08, 0.4, ang)), vec3(0.015, 0.34, 0.1), smoothstep(0.35, 0.8, ang.add(mech.x.sub(0.5).mul(0.3)))), ojo: V = smoothstep(0.62, 0.7, y).mul(smoothstep(0.75, 0.6, bor));
  const col: V = verde.mul(es(0)).add(mix(vec3(0.42, 0.012, 0.02), vec3(0.68, 0.08, 0.02), y).mul(es(1))).add(mix(vec3(0.46, 0.16, 0.012), vec3(0.78, 0.46, 0.06), y).mul(es(2))).add(mix(vec3(0.01, 0.12, 0.2), vec3(0.02, 0.42, 0.42), smoothstep(0.2, 0.75, ang)).mul(es(3)));
  // punta de otro tono: ojo oscuro con cerco de oro en las largas, filo negro en las rojas
  const c1: V = mix(mix(col, vec3(0.34, 0.2, 0.03), smoothstep(0.57, 0.63, y).mul(es(0)).mul(smoothstep(0.98, 0.8, bor))), vec3(0.006, 0.02, 0.07), ojo.mul(es(0).add(0.0001))), c2: V = mix(c1, c1.mul(0.16), smoothstep(0.86, 0.93, y).mul(es(1).add(es(2)))), c3: V = c2.mul(mix(float(0.8), hilo.mul(0.65).add(0.45), cerca)).mul(mech.w.mul(0.5).add(0.72)).mul(smoothstep(0, 0.3, y).mul(0.65).add(0.35)).toVar(), C: V = mix(c3, vec3(0.34, 0.27, 0.17), canon.mul(0.65)).toVar();
  m.colorNode = C; m.roughnessNode = mix(float(0.36), float(0.6), hilo); m.metalnessNode = float(0); m.normalNode = normalize(nn.transformDirection(cameraViewMatrix));
  // a contraluz se encienden, como cualquier pluma delante del sol
  const con: V = max(dot(vis, uSun), 0), tras: V = max(dot(nn.negate(), uSun), 0); m.emissiveNode = C.mul(uZen.mul(nn.y.mul(0.5).add(0.85)).add(uFogCol.mul(0.25)).add(uFogSun.mul(tras.mul(pow(con, 2).mul(1.6).add(0.45)).add(0.08)))).add(verde.mul(pow(ang.oneMinus(), 3)).mul(uFogSun).mul(0.6).mul(es(0).add(es(3)))); void floor; return m;
}
