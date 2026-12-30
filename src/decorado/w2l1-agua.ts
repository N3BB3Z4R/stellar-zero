// El agua que chorrea de los costados de la ballena en «Escarcha». Cuelga de los flancos y va con ellos; las vetas bajan acelerando, porque el dibujo se mueve en segundos de caída y no en metros. Dos de las tres capas de cada lado nacen de la quilla y se abren en bóveda: las cortinas se juntan encima de la nave. Nada cae sobre la pista: lo que iba a caer encima se aparta a su lado.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogSun, uSun, uZen } from '../render/environment.ts';
import { shared } from '../render/shared.ts';
import { type Ballena, SALE, type Suelo } from './w2l1-ballena.ts';
const { attribute, cameraPosition, dot, max, mix, mx_noise_float, normalize, positionWorld, pow, smoothstep, sqrt, step, varying, vec3 } = TSL as any;
type V = any; const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const COLS = 96, FILAS = 12, CAPAS = [-2.2, 0.4, 3.2], /** las seis cortinas y, a cada lado, la salpicadura del pie */ HOJAS = 2 * CAPAS.length + 2, D0 = 5, D1 = 176, /** metros libres a cada lado del eje de la pista */ LIBRE = 22, uT = shared(0);
export class Agua {
  readonly malla: THREE.Mesh; private at: number; private bal: Ballena; private suelo: Suelo; private mar: (x: number, z: number) => number; private pos: THREE.BufferAttribute; private dat: THREE.BufferAttribute; private pies: number[] = []; private P = new THREE.Vector3(); private O = new THREE.Vector3(); private X = new THREE.Vector3();
  constructor(at: number, bal: Ballena, suelo: Suelo, mar: (x: number, z: number) => number) {
    this.at = at; this.bal = bal; this.suelo = suelo; this.mar = mar; const n = HOJAS * (COLS + 1) * (FILAS + 1), I: number[] = [], g = new THREE.BufferGeometry(), capa = new Float32Array(n);
    for (let h = 0; h < HOJAS; h++) { const b = h * (COLS + 1) * (FILAS + 1); capa.fill(h < 2 * CAPAS.length ? h * 3.7 : 100 + h, b, b + (COLS + 1) * (FILAS + 1)); for (let i = 0; i < COLS; i++) for (let j = 0; j < FILAS; j++) { const a = b + i * (FILAS + 1) + j, c = a + FILAS + 1; I.push(a, a + 1, c, c, a + 1, c + 1); } }
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.dat = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('aW', this.dat); g.setAttribute('aL', new THREE.BufferAttribute(capa, 1)); g.setIndex(I);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'agua de la ballena';
    // aW: metros a lo largo, metros caídos, parte de la caída, caudal
    const A: V = varying(attribute('aW', 'vec4')), L: V = varying(attribute('aL', 'float')), q: V = sqrt(max(A.y, 0).mul(0.2)).sub(uT).toVar(), n1: V = mx_noise_float(vec3(A.x.mul(0.8), q.mul(1.7), L)).toVar(), n2: V = mx_noise_float(vec3(A.x.mul(2.7), q.mul(3), L.add(5))).toVar(), nb: V = mx_noise_float(vec3(A.x.mul(0.21), q.mul(0.55), L.add(9))).toVar();
    const grueso: V = A.w.mul(1.05).add(nb.mul(1.5)).add(n1.mul(0.7)).sub(A.z.mul(0.62)).toVar(), hilo: V = smoothstep(-0.05, 0.85, grueso.add(n2.mul(0.7))), gotas: V = smoothstep(0.3, 0.55, mx_noise_float(vec3(A.x.mul(5.2), q.mul(10), L)).add(grueso.clamp(-0.3, 0.15))).mul(smoothstep(0.35, 0.75, A.z)), pie: V = step(50, L).toVar(), /** chorros sueltos: entre uno y otro se ve el cielo, y más cuanto más han caído */ chorro: V = smoothstep(-0.02, 0.16, mx_noise_float(vec3(A.x.mul(0.3), q.mul(0.22), L.add(21))).add(mx_noise_float(vec3(A.x.mul(0.95), q.mul(0.5), L.add(2))).mul(0.45)).sub(A.z.mul(0.1))).toVar(), denso: V = smoothstep(0.35, 1.1, grueso).mul(smoothstep(0.85, 0.3, A.z)).toVar();
    const v: V = positionWorld.sub(cameraPosition).toVar(), sol: V = pow(max(dot(normalize(v), uSun), 0), 5).toVar(), cielo: V = uFogCol.mul(0.5).add(uZen.mul(0.5)).toVar(), espuma: V = smoothstep(0.02, 0.6, n2.add(n1.mul(0.6)).add(A.z.mul(0.75))).toVar(), brillo: V = smoothstep(-0.1, 0.65, n2.add(n1.mul(0.4)).add(A.z.mul(0.35))).mul(1.25).add(0.6).toVar();
    m.colorNode = mix(vec3(0.04, 0.27, 0.3).mul(cielo).add(uFogSun.mul(sol.mul(0.9).add(0.02)).mul(vec3(0.24, 0.72, 0.56))), vec3(0.86, 0.96, 1).mul(cielo).mul(brillo).add(uFogSun.mul(sol.mul(0.7).add(0.03)).mul(brillo)), max(max(espuma, denso.oneMinus().mul(0.85)), pie));
    const bruma: V = smoothstep(-0.25, 0.5, mx_noise_float(vec3(A.x.mul(0.19), A.y.mul(0.24).sub(uT.mul(1.5)), L)).add(mx_noise_float(vec3(A.x.mul(0.6), A.y.mul(0.6).sub(uT.mul(3)), L)).mul(0.5)).add(0.38).sub(A.z.mul(0.75))).mul(smoothstep(1, 0.55, A.z)).mul(0.88);
    m.opacityNode = mix(max(hilo.mul(mix(0.55, 0.93, denso)), gotas.mul(0.75)).mul(chorro).mul(smoothstep(0, 0.05, A.z)).mul(smoothstep(1, 0.86, A.z)), bruma, pie).mul(smoothstep(0, 0.35, A.w)).mul(smoothstep(4, 16, v.length()));
    this.malla = new THREE.Mesh(g, m); this.malla.name = 'agua de la ballena'; this.malla.frustumCulled = false; this.malla.matrixAutoUpdate = false; this.malla.renderOrder = 905; this.malla.userData.lejos = true; this.mueve(at + 60, 0); this.malla.visible = false;
  }
  mueve(s: number, seg: number) {
    const x = s - this.at, on = (this.malla.visible = x > SALE + 6 && x < 335); this.pies.length = 0; if (!on) return; uT.value = seg % 600; const total = sm(SALE + 6, SALE + 45, x) * sm(335, 255, x), p = this.pos.array as Float32Array, w = this.dat.array as Float32Array, { P, O, X } = this; let k = 0;
    for (let l = 0; l < 2; l++) for (let c = 0; c < CAPAS.length; c++) { const d = l ? 1 : -1, fuera = CAPAS[c]!; let mar = 0;
      for (let i = 0; i <= COLS; i++) { const D = D0 + ((D1 - D0) * i) / COLS, techo = c < 2, m = techo ? this.bal.quilla(D, x, P) : this.bal.flanco(D, d, x, P); this.suelo(this.at + m, 0, O); this.suelo(this.at + m, 1, X).sub(O); if (i % 8 === 0) mar = this.mar(P.x, P.z);
        const lat = (P.x - O.x) * X.x + (P.z - O.z) * X.z, a = lat + d * fuera, b = techo ? d * Math.max(LIBRE + c * 1.5, d * lat + 8) : Math.abs(a) < LIBRE + c * 1.5 ? Math.sign(a) * (LIBRE + c * 1.5) : a, H = P.y - mar, W = total * (techo ? sm(44, 29, Math.abs(b - lat)) : sm(20, 9, Math.abs(b - a))) * sm(3, 12, H) * sm(D0, D0 + 22, D) * sm(D1, D1 - 45, D); if (W > 0.4 && c === 1 && i % 4 === 0) this.pies.push(P.x + X.x * (b - lat), mar, P.z + X.z * (b - lat));
        for (let j = 0; j <= FILAS; j++) { const f = j / FILAS, h = f * Math.max(0.1, H), va = (b - lat) * (1 - (1 - f) ** (techo ? 5 : 3)) + Math.sin(D * 0.31 + c * 2 + h * 0.16 - seg * 2.3) * 1.1 * f, n = k++; p[n * 3] = P.x + X.x * va; p[n * 3 + 1] = P.y - h; p[n * 3 + 2] = P.z + X.z * va; w[n * 4] = D + c * 31; w[n * 4 + 1] = h; w[n * 4 + 2] = f; w[n * 4 + 3] = W; } } }
    // la salpicadura: al pie de la segunda cortina, hacia fuera
    for (let l = 0; l < 2; l++) { const d = l ? 1 : -1, b0 = (l * CAPAS.length + 1) * (COLS + 1) * (FILAS + 1); for (let i = 0; i <= COLS; i++) { const a = b0 + i * (FILAS + 1) + FILAS, x0 = p[a * 3]!, y0 = p[a * 3 + 1]!, z0 = p[a * 3 + 2]!, W = w[a * 4 + 3]!, D = D0 + ((D1 - D0) * i) / COLS;
      for (let j = 0; j <= FILAS; j++) { const f = j / FILAS, n = k++; p[n * 3] = x0 + X.x * d * f * 5; p[n * 3 + 1] = y0 - 1 + f * 13; p[n * 3 + 2] = z0 + X.z * d * f * 5; w[n * 4] = D; w[n * 4 + 1] = f * 13; w[n * 4 + 2] = f; w[n * 4 + 3] = W; } } }
    this.pos.needsUpdate = true; this.dat.needsUpdate = true;
  }
  /** Un sitio donde el agua da en el hielo, o nada. `a`, de 0 a 1. */
  pie(a: number, out: THREE.Vector3) { const n = this.pies.length / 3; if (!n) return false; const i = Math.floor(a * n) * 3; out.set(this.pies[i]!, this.pies[i + 1]! + 1.5, this.pies[i + 2]!); return true; }
  tira() { this.malla.geometry.dispose(); (this.malla.material as THREE.Material).dispose(); }
}
