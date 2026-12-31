// La escalera de Horquillas (w8l2): la excavadora gigante, a caballo del camino, se vence y su brazo entero cae hacia la nave, bisagra al fondo y rueda por delante. Al dar contra el tajo se parte en cuatro, y esos cuatro trozos son los peldaños.
// Todo va por metros de la nave; la simulación tiene el suelo ya en su sitio y aquí la pieza llega a él.
import * as THREE from 'three/webgpu';
import type { Taller } from './caida.ts';
import type { Presta } from './propio.ts';
import { BAJA, PELDANOS, SUBE } from '../levels/nuevos/w8l2.ts';
import { roca } from './derrumbe.ts';
import { fbm, mulberry } from './geo.ts';
import { beam, box, prep, v3, type Part } from './mega.ts';
import { MOVIL } from './movil.ts';
type P3 = THREE.Vector3; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number };
const cl = (v: number) => Math.max(0, Math.min(1, v)), sm = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mz = (a: number, b: number, t: number) => a + (b - a) * t;
const FRESCA = 0xc4603a, OCRE = 0xb06c48, CLARA = 0xffd2a0, NARANJA = 0xf07818, AMARILLO = 0xffbe22, CREMA = 0xe4d8bc, OXIDO = 0x8a5a3c, POLVO = new THREE.Color(0xc08a5c), CHISPA = new THREE.Color(3, 1.5, 0.5);
/** Metros de la nave: cede el suelo, empieza el giro, da en el tajo y queda todo quieto, 164 m antes de pisarlo (1,2 s a fondo). La rueda, que no se pisa, acaba de asentarse un poco después. */
const CEDE = 5625, CAE = 5685, DA = 5896, QUIETO = 5912, RUEDA = 5966;
/** Ángulo del brazo en alto, el que le queda al ceder el suelo, y radio de la rueda. */
const ALZA = 1.2, R = 30, SUELTA = 5878, RG = 1.5;
/** En alto va vencido hacia la derecha, para cruzar el cielo al caer, y a mayor escala: encoge al acercarse, hasta medir justo la escalera. La máquina, a la escala de lejos. */
const LADO = 0.62, GRANDE = 1.7, EM = v3(1.55, 1.55, 1.08);
/** Lo que pide al resto del mapa. */
export interface Mina { en(s: number, x?: number, y?: number, z?: number, alt?: number): M4; pz(slot: string, g: THREE.BufferGeometry, tint: number, tile?: number, panel?: number): Pieza }
interface Trozo { m: THREE.Mesh; F: M4; J: M4; p: P3; q: THREE.Quaternion; l: number }

export class Brazo {
  private r = mulberry(9112); private y0: number; private T = new THREE.Matrix4(); private N = new THREE.Matrix4(); private p = v3(); private e = v3(); private c = v3(); private u = v3(1, 1, 1); private Q = new THREE.Quaternion(); private Q2 = new THREE.Quaternion(); private E = new THREE.Euler();
  private v: Taller; private q: Presta; private k: Mina;
  /** El marco de la bisagra: z, hacia la nave a lo largo del brazo tendido; y, hacia arriba. */
  private H = new THREE.Matrix4(); private B: Trozo[] = []; private W!: Trozo; private maq!: THREE.Mesh; private cables!: THREE.Mesh;
  constructor(v: Taller, q: Presta, k: Mina) {
    this.v = v; this.q = q; this.k = k; this.y0 = v.lv.blocks.find((b) => b.propio && b.s0 === PELDANOS[0]!.s)!.y0 + BAJA;
    const a = v3().setFromMatrixPosition(k.en(6340, 0, 0, 0, this.y0 - BAJA * 4)), z = v3().setFromMatrixPosition(k.en(6076, 0, 0, 0, this.y0 - BAJA + SUBE)).sub(a).normalize(), x = v3().setFromMatrixColumn(k.en(6340), 0), y = v3().crossVectors(z, x).normalize(); this.H.makeBasis(x.crossVectors(y, z), y, z).setPosition(a);
    PELDANOS.forEach((_, i) => this.trozo(i)); this.rueda(); this.maquina(); this.paredes(); this.piedras();
  }
  /** Altura de la calzada en la escalera, sin los escalones. */
  private alt(s: number) { return this.y0 - BAJA * cl((s - 6060) / 200) * 4; }
  private malla(L: Pieza[], M: M4, name: string, sombra = true) { const m = this.v.gigante(L, M, { sombra: false, poda: false, ya: true })!; m.name = name; m.castShadow = sombra && !MOVIL; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; return m; }
  private guarda(m: THREE.Mesh, F: M4, J: M4, l: number): Trozo { const p = v3(), q = new THREE.Quaternion(); F.decompose(p, q, v3()); return { m, F: F.clone(), J, p, q, l }; }

  // ── el brazo ──
  /** Un tramo: arriba, la pasarela por la que se pisa, con sus rayas de luz; a los lados, los largueros; debajo, la celosía y la fila de cangilones. */
  private trozo(i: number) {
    const P = PELDANOS[i]!, k = this.k, r = this.r, pz = k.pz.bind(k), l = P.l, h = l / 2, L: Pieza[] = [], c = ((P.a + P.b) / 2) * 6, sube = i < 3 ? SUBE : 0, F = k.en(P.s + h, c, 0, 0, this.y0 - BAJA * (i + 1) + sube / 2).multiply(new THREE.Matrix4().makeRotationX(Math.atan(sube / l))), H = i === 3 ? 26 : 20, labio = i === 3 ? 2.4 : 0, B = 8.5, bar = (a: P3, b: P3, w: number, t: number, s = 'metal_painted') => L.push(pz(s, beam(a, b, w, w), t));
    L.push(pz('metal_plate', box(18, 0.9, l - labio, v3(0, -0.45, labio / 2)), 0x74767a, 6)); for (const x of [-8.7, 8.7]) L.push(pz('glow2', box(0.35, 0.16, l - labio - 0.6, v3(x, 0.05, labio / 2)), 0xffffff)); for (const z of [-h + labio + 0.35, h - 0.35]) L.push(pz('glow2', box(17.4, 0.16, 0.45, v3(0, 0.05, z)), 0xffffff));
    for (let z = -h + 5; z < h - 3; z += 7.6) L.push(pz('metal_painted', box(17, 0.06, 0.7, v3(0, 0.01, z)), AMARILLO, 3));
    const n = Math.round(l / 11.5), paso = l / n; for (const e of [-1, 1]) {
      bar(v3(e * 11.6, -0.8, -h), v3(e * 11.6, -0.8, h), 3.2, AMARILLO); bar(v3(e * B, -H, -h), v3(e * B, -H, h), 2.8, AMARILLO);
      for (let j = 0; j <= n; j++) { const z = -h + j * paso; bar(v3(e * 11.6, -1, z), v3(e * B, -H, z), 1.5, NARANJA); bar(v3(e * 8, -1.2, z), v3(e * 12, -1.6, z), 0.9, NARANJA); if (j < n) bar(v3(e * (j % 2 ? 11.6 : B), j % 2 ? -1 : -H, z), v3(e * (j % 2 ? B : 11.6), j % 2 ? -H : -1, z + paso), 1.5, AMARILLO); if (j % 2) L.push(pz('glow', box(1.4, 1.4, 1.4, v3(e * 13.4, -1, z)), 0xffffff), pz('glow2', box(1.6, 1.6, 1.6, v3(e * B, -H - 1.8, z)), 0xffffff)); }
      // los cabos arrancados: la punta se dobla hacia abajo, fuera del salto
      for (const f of [-1, 1]) { if (i === 3 && f < 0) continue; const z = f * h; bar(v3(e * 11.6, -1.4, z), v3(e * 11.4, -4.6, z + f * 8), 2.6, AMARILLO); bar(v3(e * B, -H, z), v3(e * B, -H + 1, z + f * 8), 2.4, AMARILLO); bar(v3(e * 11.6, -3, z), v3(e * (9 + r() * 3), -H * 0.6, z + f * (4 + r() * 4)), 1.1, OXIDO, 'rust'); }
      // tirantes que se soltaron, doblados por fuera
      for (let j = 0; j < 3; j++) { const z = mz(-h + 4, h - 14, r()), o = 14 + r() * 4; bar(v3(e * 12.5, 0, z), v3(e * o, 3 + r() * 3, z + 5), 0.5, 0x4a4038, 'rust'); bar(v3(e * o, 3 + r() * 2, z + 5), v3(e * (o + 3), -6 - r() * 5, z + 11), 0.5, 0x4a4038, 'rust'); }
    }
    for (let j = 0; j < n; j++) { const z = -h + j * paso; bar(v3(-B, -H, z), v3(B, -H, z), 1.3, NARANJA); bar(v3(j % 2 ? -B : B, -H, z), v3(j % 2 ? B : -B, -H, z + paso), 1.1, NARANJA); L.push(pz('rust', box(7.5, 5, 6, v3(0, -H - 3, z + paso / 2)), OXIDO, 4), pz('metal_painted', box(8.2, 1, 6.8, v3(0, -H - 5.4, z + paso / 2)), 0xb0482c, 4)); }
    // unos cangilones que saltaron, volcados junto a los largueros
    for (let j = 0; j < (i === 3 ? 4 : 2); j++) { const e = j % 2 ? 1 : -1, M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r() * 2, r() * 6, r())).setPosition(e * (18 + r() * 3), -5 - r() * 2, mz(-h, h, r())); L.push(pz('rust', box(6, 5, 6, v3()).applyMatrix4(M), OXIDO, 4), pz('metal_painted', box(6.8, 1, 6.8, v3(0, 2.6, 0)).applyMatrix4(M), 0xb0482c, 4)); }
    const z = 6340 - P.s - h; this.B.push(this.guarda(this.malla(L, F, 'brazo-' + i), F, new THREE.Matrix4().setPosition(0, 0, z), l));
  }
  /** La rueda de cangilones, con el eje en x. En la punta va girada para que se vea de cara. */
  private rueda() {
    const k = this.k, L: Pieza[] = [], pz = k.pz.bind(k), aro = (R0: number, t: number, x: number, c: number) => L.push(pz('metal_painted', new THREE.TorusGeometry(R0, t, 7, 44).rotateY(Math.PI / 2).translate(x, 0, 0), c, 6)); for (const x of [-4, 4]) { aro(R - 4, 1.6, x, AMARILLO); aro(R * 0.5, 1.1, x, NARANJA); } L.push(pz('rust', new THREE.CylinderGeometry(6, 6, 15, 20).rotateZ(Math.PI / 2), 0x5a4638, 5), pz('glow2', new THREE.CylinderGeometry(3, 3, 15.6, 16).rotateZ(Math.PI / 2), 0xffffff));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); for (const x of [-4, 4]) L.push(pz('metal_painted', beam(v3(x, y * 4, z * 4), v3(x, y * (R - 4), z * (R - 4)), 1.8, 1.8), i % 2 ? AMARILLO : NARANJA)); }
    for (let i = 0; i < 14; i++) { const M = new THREE.Matrix4().makeRotationX(((i + 0.5) / 14) * Math.PI * 2), g = (q: THREE.BufferGeometry) => q.applyMatrix4(M); L.push(pz('rust', g(box(12, 7, 8, v3(0, R - 0.5, 0))), OXIDO, 4), pz('metal_painted', g(box(12.8, 7.6, 1.2, v3(0, R - 0.5, 4))), 0xb0482c, 4)); for (let j = -2; j <= 2; j++) L.push(pz('steel', g(box(1.5, 3, 1.2, v3(j * 2.5, R + 4, 3.8))), 0xa8a49c, 2)); }
    const F = k.en(6106, 50, 12, 0, this.alt(6106) - 4).multiply(this.N.makeRotationFromEuler(new THREE.Euler(0.4, 0.62, -0.14))).scale(v3(RG, RG, RG)), J = new THREE.Matrix4().makeRotationZ(-0.95).setPosition(0, -7, 264 + 16); this.W = this.guarda(this.malla(L, F, 'rueda-brazo'), F, J, 0);
  }
  /** La máquina, a caballo del camino: dos orugas, el puente con la caseta, el mástil y el contrapeso. En el marco de la bisagra. */
  private maquina() {
    const k = this.k, L: Pieza[] = [], pz = k.pz.bind(k), bar = (a: P3, b: P3, w: number, t: number) => L.push(pz('metal_painted', beam(a, b, w, w), t)), T = v3(0, 128, -34);
    for (const e of [-1, 1]) { const x = e * 36; L.push(pz('rust', box(20, 13, 78, v3(x, -12, -38)), 0x3a322c, 5), pz('rust', box(22, 4, 70, v3(x, -5, -38)), 0x5a4638, 5), pz('metal_painted', box(15, 40, 44, v3(x, 16, -36)), CREMA, 8, 6), pz('metal_painted', box(16, 5, 46, v3(x, 24, -36)), NARANJA, 6)); for (let j = 0; j < 8; j++) L.push(pz('rust', new THREE.CylinderGeometry(6, 6, 22, 14).rotateZ(Math.PI / 2).translate(x, -13, -70 + j * 9.2), 0x2c2622, 4));
      bar(v3(e * 29, 30, -15), v3(e * 12, -2, 0), 5, NARANJA); bar(v3(e * 29, 4, -14), v3(e * 12, -3, 0), 4, AMARILLO); bar(v3(e * 26, 56, -20), T, 4.5, NARANJA); bar(v3(e * 26, 56, -56), T, 4.5, NARANJA); for (const y of [0.35, 0.65]) bar(v3(e * 26 * (1 - y), mz(56, 128, y), mz(-20, -34, y)), v3(e * 26 * (1 - y), mz(56, 128, y), mz(-56, -34, y)), 2.4, AMARILLO);
      bar(v3(e * 16, 50, -56), v3(e * 10, 62, -150), 4, AMARILLO); bar(T, v3(e * 10, 64, -148), 1.6, 0x4a4038); L.push(pz('glow', box(5, 3, 1, v3(x, 6, -13.4)), 0xffffff)); for (let j = 0; j < 5; j++) L.push(pz('glow2', box(0.6, 3.4, 5, v3(e * 28.3, 14, -20 - j * 8)), 0xffffff)); }
    bar(v3(-10, 110, -34), v3(10, 110, -34), 2.4, AMARILLO); L.push(pz('metal_painted', box(92, 18, 46, v3(0, 45, -37)), NARANJA, 9, 8), pz('metal_painted', box(60, 14, 34, v3(0, 60, -40)), CREMA, 8, 6), pz('metal_painted', box(62, 3, 36, v3(0, 68, -40)), 0xa04a30, 6), pz('concrete', box(40, 26, 26, v3(0, 58, -150)), 0x8a8070, 9), pz('metal_painted', box(16, 14, 16, v3(-34, 30, -8)), CREMA, 5, 4), pz('glow2', box(15, 6, 0.6, v3(-34, 32, 0.3)), 0xffffff), pz('glow', box(6, 6, 6, v3(0, 132, -34)), 0xffffff)); for (let j = -4; j <= 4; j++) L.push(pz('glow2', box(6, 4, 0.6, v3(j * 9, 46, -13.7)), 0xffffff));
    this.maq = this.malla(L, this.H.clone().scale(EM), 'excavadora-gigante', false); const C: Pieza[] = [], A = this.brazo(CEDE, new THREE.Matrix4()).premultiply(this.H.clone().invert()); for (const e of [-1, 1]) for (const z of [116, 176, 238]) C.push(pz('steel', beam(v3(T.x + e * 2, T.y, T.z).multiply(EM), v3(e * 11.6, 0, z).applyMatrix4(A), 1.6, 1.6), 0x3a3632)); this.cables = this.malla(C, this.H, 'tirantes', false);
  }
  /** Lo que lleva caído el brazo, de 0 a 1: aguanta, cede un poco a sacudidas y cae de una vez, cada vez más deprisa. */
  private caido(s: number) { if (s < CAE) { const u = cl((s - CEDE) / (CAE - CEDE)); return 0.1 * u * u + 0.01 * Math.sin(s * 0.9) * Math.sin(Math.PI * u); } return 0.1 + 0.9 * cl((s - CAE) / (DA - CAE)) ** 1.45; }
  /** El marco del brazo entero: un solo giro en la bisagra, de estar en alto y vencido a un lado a quedar tendido. */
  private brazo(s: number, o: M4) { const k = 1 - this.caido(s), g = 1 + (GRANDE - 1) * k * (2 - k); this.E.set(-ALZA, 0, -LADO, 'ZXY'); this.Q.identity().slerp(this.Q2.setFromEuler(this.E), k); return o.copy(this.H).multiply(this.N.makeRotationFromQuaternion(this.Q)).scale(this.e.set(g, g, g)); }
  /** Un tramo: con el brazo hasta el golpe; luego salta a su sitio de peldaño y se clava. */
  private pose(b: Trozo, s: number, o: M4) {
    if (s >= QUIETO) return o.copy(b.F); this.brazo(s, o).multiply(b.J); const k = cl((s - DA) / (QUIETO - DA)); if (!k) return o; const e = 1 - (1 - k) ** 3; o.decompose(this.p, this.Q, this.e); this.p.lerp(b.p, e); this.p.y += 2.2 * Math.sin(Math.PI * k) * (1 - k); this.Q.slerp(b.q, e); return o.compose(this.p, this.Q, this.u);
  }
  /** La rueda se arranca un poco antes del golpe, cae girando a un lado y se queda clavada de pie. */
  private poseRueda(s: number, o: M4) {
    const W = this.W; if (s >= RUEDA) return o.copy(W.F); const g = Math.min(s, CAE) * 0.02; this.brazo(Math.min(s, SUELTA), o).multiply(W.J).multiply(this.N.makeRotationX(g - CAE * 0.02)); const k = cl((s - SUELTA) / (RUEDA - SUELTA)); if (!k) return o; const h = cl(k / 0.55), e = h * h * (3 - 2 * h); o.decompose(this.p, this.Q, this.e); this.p.y = mz(this.p.y, W.p.y, h * h) + (k > 0.55 ? 5 * Math.sin((Math.PI * (k - 0.55)) / 0.45) * (1 - k) : 0); this.p.x = mz(this.p.x, W.p.x, e); this.p.z = mz(this.p.z, W.p.z, e); this.Q.slerp(W.q, e).multiply(this.Q2.setFromAxisAngle(this.c.set(1, 0, 0), 2.4 * (1 - k) ** 2 * sm(0, 0.3, k))); return o.compose(this.p, this.Q, this.e.lerp(this.c.set(RG, RG, RG), e));
  }

  // ── lo que se queda: las paredes con la herida fresca y los escombros donde se apoya todo ──
  private paredes() {
    const k = this.k, L: Pieza[] = [], C = k.en(6200, 0, 0, 0, this.alt(6200)), I = C.clone().invert(); const manto = (n: number, m: number, f: (i: number, j: number, o: P3) => void, d: number, tono: (i: number, j: number) => number) => { const P: P3[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => { const o = v3(); f(i, j, o); return o; })), G = new Map<number, number[]>(); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P[i]![j]!, b = P[i + 1]![j]!, c = P[i + 1]![j + 1]!, e = P[i]![j + 1]!, t = tono(i, j); let A = G.get(t); if (!A) G.set(t, (A = [])); for (const q of d > 0 ? [a, c, b, a, e, c] : [a, b, c, a, c, e]) A.push(q.x, q.y, q.z); } for (const [t, A] of G) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((A.length / 3) * 2), 2)); L.push({ slot: 'sandstone', g: prep(g, this.r()), tint: t, tile: 23 }); } };
    // perfil de la pared, de abajo arriba: pie, repisa donde estaba el banco, cara de la herida y dos pisos más
    const F0: [number, number][] = [[44, -110], [42, -80], [42, -50], [41, -26], [40, -6], [50, -3], [58, 2], [60, 12], [62, 22], [63, 32], [65, 40], [85, 40], [108, 41], [130, 43], [133, 54], [135, 66], [152, 68], [155, 84], [159, 98], [168, 102], [210, 84], [260, 0]], F = F0.flatMap((p, i) => (i ? [[(p[0] + F0[i - 1]![0]) / 2, (p[1] + F0[i - 1]![1]) / 2], p] : [p])) as [number, number][];
    for (const [d, a, z] of [[1, 6062, 6262], [-1, 6116, 6216]] as const) { const n = Math.round((z - a) / 5), S = PELDANOS.slice(0, 3).filter((p) => p.d === d), hay = (s: number) => S.some((p) => s > p.s - 6 && s < p.s + p.l + 6);
      manto(n, F.length - 1, (i, j, o) => { const s = a + ((z - a) * i) / n, [x, y] = F[j]!, cabo = sm(0, d > 0 ? 7 : 10, Math.min(i, n - i)) ** 0.7, w = fbm(s * 0.06, j * 0.65, d * 5, 3), nx = fbm(s * 0.021, j * 0.2, d * 9, 2), X = x + 15 + w * 9 + nx * 18 * (j > 28 ? 1 : 0.3), Y = -110 + cabo * (110 + y + w * 11 * (j > 30 ? 1.5 : j > 8 ? 0.6 : 0.2)); o.setFromMatrixPosition(k.en(s, d * Math.max(39, X), Y, 0, this.alt(s))).applyMatrix4(I); }, d, (i, j) => (j >= 8 && j <= 32 && hay(a + ((z - a) * (i + 0.5)) / n) ? FRESCA : OCRE)); }
    for (const [s, x, y, e] of [[6070, -14, -33, 15], [6104, 30, -34, 20], [6078, 36, -30, 15], [6100, 4, -40, 17], [6122, -24, -34, 14], [6160, -4, -42, 18], [6172, -28, -33, 15], [6150, 24, -34, 14], [6224, 8, -42, 18], [6214, -22, -34, 15], [6240, 32, -33, 16], [6290, -26, -38, 17], [6296, 26, -38, 16], [6330, 0, -44, 20]] as const) { const M = k.en(s, x, y, 0, this.alt(s)); M.premultiply(I); L.push(k.pz('rock', roca(400 + s + x, 2).scale(e, e * 0.9, e).applyMatrix4(M), 0xb8805a, 7)); }
    const m = this.malla(L, C, 'paredes-mina'); this.v.vis.push({ m, s0: 4500, s1: 6900 });
  }

  // ── los trozos sueltos: salen del golpe hacia los dos lados, nunca sobre la calzada ──
  private I!: THREE.InstancedMesh; private K: { b: number; m: number; l: P3; v: P3; e: P3; r: number; g: number }[] = [];
  private piedras() {
    const n = MOVIL ? 26 : 64, r = this.r, g0 = this.malla([this.k.pz('sandstone', roca(77, 1), CLARA, 3)], new THREE.Matrix4(), 'x', false); g0.removeFromParent(); const I = (this.I = new THREE.InstancedMesh(g0.geometry, g0.material as THREE.Material, n)); I.name = 'trozos'; I.frustumCulled = false; I.castShadow = I.receiveShadow = false; I.matrixAutoUpdate = false; this.v.root.add(I);
    for (let i = 0; i < n; i++) { const b = i % 4, d = i % 8 < 4 ? 1 : -1; this.K.push({ b, m: DA - 1 + r() * 8, l: v3(d * (17 + r() * 8), -12 - r() * 6, (r() - 0.5) * this.B[b]!.l), v: v3(d * (16 + r() * 34), 18 + r() * 34, (r() - 0.4) * 22), e: v3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r: 1.2 + r() ** 2.2 * 6, g: 1 + r() * 4 }); }
  }

  // ── cada fotograma ──
  private antes = -1e9; private puesto = '';
  mueve(s: number) {
    const t0 = this.antes; this.antes = s; const cerca = s > 4500 && s < 6900, vivo = s > CEDE - 5 && s < RUEDA + 260, fase = vivo ? 'v' : s < 6000 ? 'a' : 'z'; for (const b of this.B) b.m.visible = cerca; this.W.m.visible = this.maq.visible = cerca; this.cables.visible = cerca && s < CEDE + 26;
    if (cerca && (vivo || this.puesto !== fase || s < CEDE)) { this.puesto = fase; for (const b of this.B) { this.pose(b, s, b.m.matrix); b.m.matrixWorldNeedsUpdate = true; } this.poseRueda(s, this.W.m.matrix); this.W.m.matrixWorldNeedsUpdate = true; const u = cl((s - CEDE) / (CAE - CEDE)), t = u * u + 0.05 * Math.sin(s * 1.3) * Math.sin(Math.PI * u); this.maq.matrix.copy(this.H).multiply(this.N.makeRotationFromEuler(this.E.set(0.03 * t, 0, -0.07 * t, 'XYZ'))).scale(EM); this.maq.matrixWorldNeedsUpdate = true; }
    this.trozos(s, s > DA - 2 && s < DA + 300); if (s < t0 || s - t0 > 60) return; this.suena(t0, s);
  }
  private trozos(s: number, on: boolean) {
    this.I.visible = on; if (!on) return; this.K.forEach((k, i) => { const u = (s - k.m) / 80, r = u > 0 && u < 3.4 ? k.r * Math.min(1, u * 12) : 0; if (r) { this.p.copy(k.l).applyMatrix4(this.B[k.b]!.F); this.e.copy(k.v).transformDirection(this.H).multiplyScalar(k.v.length() * u); this.p.add(this.e); this.p.y -= 17 * u * u; } else this.p.set(0, -9999, 0); this.I.setMatrixAt(i, this.T.compose(this.p, this.Q.setFromAxisAngle(k.e, u * k.g), this.e.set(r, r, r))); }); this.I.instanceMatrix.needsUpdate = true;
  }
  /** Avisos, golpes y polvo: cada uno al cruzar su metro. `x`, hacia dónde sale el polvo. */
  private suena(t0: number, s: number) {
    const { q, p } = this, pasa = (m: number) => t0 < m && s >= m, k = MOVIL ? 0.45 : 1, P = (n: number, x: number, vy: number, vel: number, size: number, life: number, color = POLVO, alpha = 1) => q.polvo.P.emit({ p, n: Math.round(n * k), v: this.c.set(x, vy, 0).transformDirection(this.H).multiplyScalar(Math.hypot(x, vy)), vel, spread: 1, color, alpha, size, life, grav: alpha ? 5 : 26, drag: 0.9 });
    for (let j = 0; j < 4; j++) if (pasa(CEDE + 2 + j * 15)) { q.suena(j ? 'crujido' : 'collapse', 0.3, 50); q.tiembla(0.2 + j * 0.05); for (const e of [-1, 1]) { p.set(e * 36, -8, -10 - j * 16).applyMatrix4(this.H); P(26, e * 14, 9, 12, 9, 2.8); } p.set(j % 2 ? 8 : -8, 126, -34).applyMatrix4(this.H); P(60, 0, 8, 40, 1.2, 1.4, CHISPA, 0); this.brazo(s, this.T); p.set(0, 0, 60 + j * 60).applyMatrix4(this.T); P(40, 0, 4, 30, 1.2, 1.2, CHISPA, 0); }
    for (let j = 0; j < 5; j++) if (pasa(CAE + 20 + j * 34)) { q.suena('crujido', j % 2 ? 0.4 : -0.4, 70 - j * 10); q.tiembla(0.12 + j * 0.05); for (const e of [-1, 1]) { p.set(e * 14, 0, 2).applyMatrix4(this.H); P(30, e * 12, 10, 24, 1, 1.1, CHISPA, 0); } }
    const nube = (r: number) => q.blasts.add('hongo', p.clone(), v3(0, 12, 0), r, 2.2, { heat: 0.3 });
    if (pasa(DA)) { for (const [e, b] of [[-1, 0], [1, 1], [-1, 2]] as const) { p.set(e * 34, 8, 0).applyMatrix4(this.B[b]!.F); nube(26); } q.suena('boom', 0, 20); q.suena('collapse', 0, 40); q.tiembla(1); q.empuja(0.35); for (const b of this.B) for (const e of [-1, 1]) for (const z of [-0.35, 0.35]) { p.set(e * 22, -4, z * b.l).applyMatrix4(b.F); P(45, e * 30, 30, 20, 5.5, 2.4); p.y += 12; P(55, e * 40, 85, 30, 7, 2); P(16, e * 24, 20, 30, 1.1, 1.3, CHISPA, 0); } }
    if (pasa(mz(SUELTA, RUEDA, 0.55))) { q.suena('boom', 0.5, 25); q.tiembla(0.6); p.setFromMatrixPosition(this.W.F); p.x -= 8; p.y += 10; nube(24); for (const e of [-1, 1]) P(110, 26 * e + 8, 62, 34, 7, 2.2); P(120, 6, 26, 60, 1.6, 1.6, CHISPA, 0); }
    if (pasa(QUIETO + 6)) q.suena('crujido', -0.3, 70);
  }
}
