// El momento de «Espiral»: el anillo del planeta se rompe y se cruza entre sus pedazos. Todo sale del metro de la nave.
//   Una luna pequeña adelanta por la izquierda, hundida en el anillo; su estela levanta el hielo en una cresta que llega de fuera adentro y de atrás adelante, y lo parte en placas de cien metros.
//   Las placas se ponen de canto a los dos lados, se cierran por arriba, chocan en silencio y se deshacen; la última cruza de puente. Dentro del paso (`PASO`) no entra ninguna.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uSun } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { hielo as cala, normalHielo } from '../render/hielo.ts';
import type { Presta } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import { shared } from '../render/shared.ts';
const { abs, attribute, cameraPosition, dot, exp, float, fract, length, max, mix, mod, mx_noise_float, mx_worley_noise_vec2, normalWorld, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, time, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const tramo = (P: [number, number][], x: number) => { if (x <= P[0]![0]) return P[0]![1]; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + ((q - p) * (x - a)) / (b - a); } return P[P.length - 1]![1]; };
/** Medio ancho y alto que no pisa ninguna placa, en metros desde el eje de la calzada. */
export const PASO = { x: 24, y: 19 };
/** Lo que el frente de rotura le saca a la nave, desde el metro del golpe. */
const FRENTE: [number, number][] = [[-420, -330], [-200, -150], [-90, 10], [0, 215], [70, 330], [240, 400], [400, 520]];
/** La luna: cuánto va por delante de la nave y cuánto a la izquierda. */
const LUNA: [number, number][] = [[-460, -520], [-320, 180], [-200, 430], [0, 700], [160, 1150], [400, 2100], [900, 4200]], LADO: [number, number][] = [[-460, 560], [0, 560], [160, 900], [900, 2100]];
/** Radio de la luna. */
const RL = 235;

/** Una placa: dónde acaba (metro desde el golpe, lado, alto, vuelco en grados, giro en planta), cuánto mide, y a qué fase se parte (99, no se parte). */
export interface Placa { s: number; x: number; y: number; vuelco: number; planta: number; k: number; parte: number; retraso: number; v: number }
/** Reparto: dos filas de pared por lado, el techo que se cierra, el puente, y las de fuera, que hacen de cresta. */
export function reparto(): Placa[] {
  const R = mulberry(718), en = (a: number, b: number) => a + R() * (b - a), L: Placa[] = [];
  // pared baja y pared alta: de canto, inclinadas hacia dentro
  for (let i = 0; i < 8; i++) for (const d of [-1, 1]) { const s = -30 + i * 38 + (d > 0 ? 17 : 0); L.push({ s, x: d * en(31, 39), y: en(2, 12), vuelco: d * en(84, 97), planta: en(-9, 9), k: en(0.72, 0.92), parte: i % 3 === 1 ? 1.75 : 99, retraso: 0, v: i }); if (i > 0) L.push({ s: s + 12, x: d * en(38, 46), y: en(42, 50), vuelco: d * en(143, 157), planta: en(-14, 14), k: en(0.84, 1), parte: i % 3 === 2 ? 1.6 : 99, retraso: 0.12, v: i + 3 }); }
  // el techo: medio segundo largo sin cielo
  for (let i = 0; i < 6; i++) L.push({ s: 70 + i * 25, x: (i % 2 ? 1 : -1) * en(3, 12), y: en(48, 56), vuelco: en(-12, 12), planta: en(-35, 35), k: en(0.85, 1.05), parte: 99, retraso: 0, v: i + 1 });
  // el puente
  L.push({ s: 224, x: 0, y: 50, vuelco: 7, planta: 84, k: 1.15, parte: 99, retraso: 0.05, v: 2 });
  // las de fuera: la cresta, cada vez más alta hacia dentro
  for (let i = 0; i < 92; i++) { const d = i % 2 ? 1 : -1, f = i / 92, h = Math.pow(R(), 1.2), x = d * (100 + 420 * h); L.push({ s: -80 + f * 620 + en(-20, 20), x, y: en(-30, 36) + 34 * h, vuelco: d * en(60, 115), planta: en(-40, 40), k: en(0.6, 1.3) + 0.8 * h, parte: i % 5 === 1 ? en(1.7, 2.5) : 99, retraso: 0, v: i }); }
  return L;
}
const E1 = new THREE.Euler(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), EJ = v3();
/** Fase de una placa con la nave a `x` metros del golpe: 0, tumbada en el anillo; 1, en su sitio. La cresta va más adelantada cuanto más afuera. */
export const fase = (p: Placa, x: number) => (tramo(FRENTE, x) + x - p.s + (Math.abs(p.x) < 60 ? Math.abs(p.x) * 0.55 : Math.min(430, 40 + Math.abs(p.x) * 1.15))) / 150 - p.retraso;
/** Postura de la placa en la fase `f`, en el marco de su metro (x a la derecha, y arriba, −z adelante). `suelo`: altura del anillo. */
export function postura(p: Placa, f: number, suelo: number, P: P3, Q: THREE.Quaternion) {
  const d = Math.sign(p.x) || 1, k = Math.max(0, Math.min(1, f)), techo = Math.abs(p.x) < 20, sube = (techo ? sm(0, 0.62, k) : k * k * (2.1 - 1.1 * k)) + 0.055 * Math.sin(Math.min(1.6, Math.max(0, f - 0.86)) * 5) * Math.exp(-Math.max(0, f - 0.86) * 3) * sm(0.86, 1, f), cierra = sm(techo ? 0.55 : 0.42, 1.02, f), deriva = Math.max(0, f - 1), lejos = Math.abs(p.x) + 96 + 46 * p.k;
  // ola: antes de romperse, el hielo tumbado se hincha
  const ola = 16 * Math.exp(-((f + 0.25) ** 2) * 9) * (1 - k);
  P.set(d * (lejos + (Math.abs(p.x) - lejos) * cierra) + d * deriva * 1.6, suelo + ola + (p.y - suelo) * sube, 0);
  Q0.setFromEuler(E1.set(0.05 * Math.sin(p.s), p.planta * 0.03, 0.04 * Math.sin(p.s * 3))); Q1.setFromEuler(E1.set(0, (p.planta * Math.PI) / 180, (p.vuelco * Math.PI) / 180, 'ZYX')); E1.order = 'XYZ';
  Q.copy(Q0).slerp(Q1, sm(0.08, 1, f)); if (deriva > 0) Q.premultiply(Q2.setFromAxisAngle(EJ.set(Math.sin(p.s * 1.7), 0.3, 1).normalize(), -d * deriva * 0.028));
}

/** Placa de hielo de unos 100 × 72 × 11 m: contorno de roturas rectas, caras con escalones y canto en lascas. `aU`, metros en la cara; `aB`, metros hasta el borde; `aC`, 1 en el canto. */
export function placa(sem: number): THREE.BufferGeometry {
  const R = mulberry(900 + sem * 31), N = 64, cortes = Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.8 * (R() - 0.5)) / 6) * Math.PI * 2; return [Math.cos(a), Math.sin(a), (0.68 + R() * 0.3)] as const; }), P: number[] = [], U: number[] = [], B: number[] = [], C: number[] = [], I: number[] = [];
  const radio = (a: number) => { let r = 9; for (const [x, z, d] of cortes) { const c = Math.cos(a) * x + Math.sin(a) * z; if (c > 0.05) r = Math.min(r, d / c); } return r * (1 + 0.035 * fbm(Math.cos(a) * 9 + sem, Math.sin(a) * 9, sem, 3)); }, RA = Array.from({ length: N }, (_, i) => radio((i / N) * Math.PI * 2));
  const gr = (x: number, z: number, d: number) => { const n = fbm(x * 0.03 + sem * 7, z * 0.03, d * 9 + sem, 3), e = Math.floor(n * 5) / 5; return d * (5 + 4.2 * (e * 0.8 + n * 0.2) + 0.5 * fbm(x * 0.16, z * 0.16, sem + d, 2)); }, xz = (i: number, k: number) => { const a = (i / N) * Math.PI * 2, r = RA[i % N]! * k; return [Math.cos(a) * r * 50, Math.sin(a) * r * 36] as const; };
  const pon = (x: number, y: number, z: number, u: number, v: number, b: number, c: number) => { P.push(x, y, z); U.push(u, v); B.push(b); C.push(c); return P.length / 3 - 1; }, KS = [1, 0.965, 0.86, 0.7, 0.5, 0.28];
  for (const d of [1, -1]) { const F = KS.map((k) => Array.from({ length: N }, (_, i) => { const [x, z] = xz(i, k); return pon(x, gr(x, z, d) - (k === 1 ? d * 1.1 : 0), z, x, z, (1 - k) * 40 * RA[i]!, 0); })), c = pon(0, gr(0, 0, d), 0, 0, 0, 40, 0); for (let j = 0; j < KS.length; j++) for (let i = 0; i < N; i++) { const q = (i + 1) % N, a = F[j]![i]!, b = F[j]![q]!; const T = j + 1 < KS.length ? [a, F[j + 1]![i]!, b, b, F[j + 1]![i]!, F[j + 1]![q]!] : [a, c, b]; if (d < 0) for (let t = 0; t < T.length; t += 3) { const z = T[t + 1]!; T[t + 1] = T[t + 2]!; T[t + 2] = z; } I.push(...T); } }
  // el canto: lascas sueltas, con su cara cada una
  { const M = 4, G = Array.from({ length: M + 1 }, (_, j) => Array.from({ length: N }, (_, i) => { const k = 1 + (j && j < M ? 0.045 * (R() - 0.35) : 0), [x, z] = xz(i, k), a = gr(x, z, 1) - 1.1, b = gr(x, z, -1) + 1.1; return v3(x, a + ((b - a) * j) / M, z); })); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = (i + 1) % N, a = G[j]![i]!, b = G[j]![q]!, c = G[j + 1]![i]!, e = G[j + 1]![q]!; for (const T of [[a, b, c], [b, e, c]]) I.push(...T.map((p) => pon(p.x, p.y, p.z, (i / N) * 270 + (p === b || p === e ? 4 : 0), p.y, 0, 1))); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('uv', g.attributes.aU!); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Añico: cristal de facetas rectas, de un metro. */
function anico(sem: number) { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position!, U: number[] = []; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 0.7 + 0.6 * fbm(a * 1.4 + sem, b * 1.4, c * 1.4, 2); p.setXYZ(i, a * k * 1.4, b * k * 0.55, c * k * 0.9); U.push(p.getX(i) * 6 + (i % 3), p.getZ(i) * 6); } g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('uv', g.attributes.aU!); g.setAttribute('aB', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(1.2), 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(0.7), 1)); g.computeVertexNormals(); return g; }

/** Hielo de espacio: negro azulado en lo grueso, azul encendido donde lo atraviesa el sol, burbujas y fracturas dentro, canto casi blanco. */
export function hieloDeEspacio(nombre: string, alSol = false): THREE.MeshStandardNodeMaterial {
  const ojo: V = normalize(positionWorld.sub(cameraPosition)), sol: V = max(dot(ojo, uSun), 0);
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), u: V = varying(attribute('aU', 'vec2')), borde: V = varying(attribute('aB', 'float')), lasca: V = varying(attribute('aC', 'float')), sem: V = varying(attribute('aS', 'float')), v: V = u.add(vec2(sem.mul(37.1), sem.mul(11.7))).toVar();
  const I = cala({ u: v, hondo: 6, escala: 5, pasos: 5, grietas: 1.35, rayas: 0.12, burbujas: 0.9, sueltas: true, escarcha: 0.3, polvo: 0, borde, alcance: [260, 80] });
  const n1: V = mx_noise_float(vec3(v.mul(0.045), sem)).toVar(), n2: V = mx_noise_float(vec3(v.mul(0.17), sem.add(4))).toVar(), veta: V = smoothstep(0.02, 0.0, abs(mx_noise_float(vec3(v.mul(0.032).add(n2.mul(0.12)), sem.add(9))))).toVar(), fino: V = max(smoothstep(-0.35, 0.75, n1.add(n2.mul(0.22)).add(v.y.sub(sem.mul(11.7)).mul(0.012))).mul(0.62), exp(borde.mul(-0.13))).toVar();
  const NL: V = dot(normalWorld, uSun).toVar(), tras: V = max(NL.negate(), 0).mul(0.8).add(pow(sol, 3).mul(0.7)).add(0.035).toVar(), W1: V = mx_worley_noise_vec2(v.mul(0.036).add(n2.mul(0.05)), 1).toVar(), plano: V = smoothstep(0.016, 0.003, W1.y.sub(W1.x)).add(smoothstep(0.09, 0, W1.y.sub(W1.x)).mul(0.16)).toVar(), tono: V = fract(W1.x.mul(3.7).add(sem)).mul(0.3).add(0.7), filo: V = smoothstep(2.6, 0.2, borde.add(n2.mul(2))).mul(lasca.oneMinus()).toVar(), nieve: V = smoothstep(0.1, 0.55, n1.mul(-1).add(n2.mul(0.7))).mul(0.26).mul(lasca.oneMinus()).toVar(), blanco: V = max(max(filo.mul(0.85), max(veta.mul(0.35), plano.mul(0.7))), nieve).toVar(), ras: V = pow(abs(dot(normalWorld, ojo)).oneMinus(), 3).toVar();
  m.colorNode = mix(I.col.mul(vec3(0.5, 0.66, 0.95)).mul(tono).add(vec3(0.006, 0.016, 0.04)), vec3(0.8, 0.88, 0.98), blanco); m.roughnessNode = mix(I.rough, float(0.62), blanco); m.normalNode = normalHielo(I.nxy.add(vec2(n2, mx_noise_float(vec3(v.mul(0.31), sem.add(2)))).mul(0.3)), v);
  const dentro: V = mix(vec3(0.012, 0.06, 0.24), vec3(0.5, 0.95, 1.22), fino).mul(fino.mul(fino).mul(1.5).add(0.05)).mul(tono).mul(tras).mul(blanco.mul(0.45).oneMinus());
  const em: V = dentro.mul(3.2).add(I.em.mul(vec3(0.5, 0.75, 1.2)).mul(0.5)).add(vec3(1.5, 1.12, 0.74).mul(pow(sol, 6).mul(fino).mul(1.6).add(filo.mul(tras).mul(1.3)).add(ras.mul(tras).mul(0.8)))).add(vec3(0.5, 0.8, 1.2).mul(lasca.mul(0.16).add(veta.mul(0.22))).mul(tras.add(0.12))); /* a contraluz no se quema: conserva el azul y las fracturas */ const e2: V = alSol ? em.mul(vec3(0.1, 0.2, 0.38)) : em; m.emissiveNode = e2.div(max(e2.x, max(e2.y, e2.z)).mul(0.42).add(1));
  if (alSol) m.colorNode = (m.colorNode as V).mul(mix(vec3(1, 1, 1), vec3(0.1, 0.17, 0.29), smoothstep(-0.1, 0.5, NL))); // las piezas sueltas dan la cara al sol de lleno: ahí el hielo es azul, no blanco
  m.name = 'anillo roto: ' + nombre; return m;
}
/** Junta piezas de hielo (ya colocadas en el mundo) en una sola malla con los datos que pide `hieloDeEspacio`: `u` por punto, metros al borde y si es lasca. */
export interface Trozo { g: THREE.BufferGeometry; u: number[]; b: number[]; c: number; s: number }
export function junta(L: Trozo[]): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], U: number[] = [], B: number[] = [], C: number[] = [], S: number[] = []; for (const q of L) { const p = q.g.attributes.position!, n = q.g.attributes.normal!; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(q.u[i * 2]!, q.u[i * 2 + 1]!); B.push(q.b[i]!); C.push(q.c); S.push(q.s); } q.g.dispose(); }
  const g = new THREE.BufferGeometry(), F = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('uv', F(U, 2)); g.setAttribute('aU', F(U, 2)); g.setAttribute('aB', F(B, 1)); g.setAttribute('aC', F(C, 1)); g.setAttribute('aS', F(S, 1)); g.computeBoundingSphere(); return g;
}
/** Carámbano de `H` metros con la raíz en el origen: nervado, algo torcido y con anillos de goteo. */
export function carambano(H: number, R: number, sem: number): Trozo {
  const NA = 16, NY = 18, u: number[] = [], b: number[] = [], q = (i: number, j: number) => { const a = (i / NA) * Math.PI * 2, y = j / NY, r = R * Math.pow(1 - y, 0.8 + 0.25 * Math.sin(sem)) * (1 + 0.5 * Math.exp(-y * 14) + 0.2 * Math.sin(a * 5 + sem + y * 3) + 0.09 * Math.sin(y * 46 + sem) + 0.3 * fbm(Math.cos(a) * 1.5 + sem, y * 5, Math.sin(a) * 1.5, 3)), t = R * 0.5 * y * y; return v3(Math.cos(a) * r + t * Math.sin(sem * 7), -y * H, Math.sin(a) * r + t * Math.cos(sem * 5)); }, P: number[] = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) for (const [x, y] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const) { const p = q(x % NA, y); P.push(p.x, p.y, p.z); u.push((x / NA) * R * 7, p.y); b.push(0.8 + (1 - y / NY) * R * 0.9); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const N: number[] = [], e = v3(), f = v3(); for (let k = 0; k < P.length; k += 3) { const v = k / 3, j = Math.floor(v / 6 / NA), i = Math.floor(v / 6) % NA, o = [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]][v % 6]!, X = i + o[0]!, Y = j + o[1]!; e.subVectors(q((X + 1) % NA, Y), q((X + NA - 1) % NA, Y)); f.subVectors(q(X % NA, Math.min(NY, Y + 1)), q(X % NA, Math.max(0, Y - 1))); e.cross(f); if (e.lengthSq() < 1e-9) e.set(0, -1, 0); e.normalize(); N.push(e.x, e.y, e.z); } g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return { g, u, b, c: 0, s: sem % 9 };
}
/** Pedrusco de hielo partido, de radio `R`: facetas rectas, cada una con su dibujo. */
export function pedrusco(R: number, sem: number): Trozo {
  const g = new THREE.IcosahedronGeometry(1, R > 4 ? 1 : 0), p = g.attributes.position!, u: number[] = [], b: number[] = [], a = v3(), c = v3(), d = v3(), e = v3(), f = v3(); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); let k = 1 + 0.5 * fbm(a.x * 1.4 + sem, a.y * 1.4, a.z * 1.4, 2); for (const [x, y, z, l] of [[0.6, 0.7, 0.3, 0.62], [-0.8, 0.2, 0.5, 0.7], [0.1, -0.9, -0.4, 0.55]] as const) { const h = a.x * x + a.y * y + a.z * z; if (h * k > l) k = l / h; } p.setXYZ(i, a.x * k * R * 1.3, a.y * k * R * 0.85, a.z * k * R); }
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); c.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2); e.subVectors(c, a).normalize(); f.subVectors(d, a).cross(e).normalize().cross(e); for (const [q, w] of [[a, 0.4], [c, 2.4], [d, 1.6]] as const) { u.push(q.dot(e) + i, q.dot(f)); b.push(w + R * 0.25); } } g.computeVertexNormals(); return { g, u, b, c: 0.35, s: sem % 9 };
}
export interface Roto { mueve(s: number): void; tira(): void }
/** `golpe`, metro en que alcanza a la nave; `dentro`, metros de paso; `suelo`, altura del anillo en el mundo; `uHoyo`, el roto en el dibujo del anillo (x, z, radio, cuánto). */
export function anilloRoto(t: Taller, q: Presta, o: { golpe: number; dentro: number; suelo: number; uHoyo: V }): Roto {
  const tirar: { dispose(): void }[] = [], G0 = o.golpe, R = mulberry(4471), en = (a: number, b: number) => a + R() * (b - a), D = new THREE.Object3D(), Pz = v3(), Qz = new THREE.Quaternion(), UNO = v3(1, 1, 1), M = new THREE.Matrix4(), pon = (m: THREE.Mesh) => { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; t.root.add(m); return m; };
  const hielo = (nombre: string) => { const m = hieloDeEspacio(nombre); tirar.push(m); return m; }, sol: V = max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0);
  const serie = (g: THREE.BufferGeometry, n: number, m: THREE.Material, nombre: string) => { const S = new Float32Array(n); for (let i = 0; i < n; i++) S[i] = R() * 9; g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 1)); const x = new THREE.InstancedMesh(g, m, n); x.name = nombre; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tirar.push(g, x); pon(x); return x; };

  // ----- las placas
  const L = reparto(), NF = 5, mat = hielo('placa'), marcos = L.map((p) => t.marco(G0 + p.s, 0, 0)), por: number[][] = Array.from({ length: NF }, () => []); L.forEach((p, i) => por[p.v % NF]!.push(i)); const mallas = por.map((ids, f) => serie(placa(f), ids.length, mat, 'anillo roto: placas'));
  const alto = marcos.map((m) => o.suelo - m.elements[13]! + 6);
  // ----- los añicos: unos salen de las placas que se parten, otros van sueltos cerca del paso
  const parten = L.map((p, i) => [p, i] as const).filter(([p]) => p.parte < 90), POR = 22, SUELTOS = 170, NA = parten.length * POR + SUELTOS, an = serie(anico(3), NA, hielo('añico'), 'anillo roto: añicos');
  const A = Array.from({ length: NA }, (_, i) => { const suelto = i >= parten.length * POR, d = i % 2 ? 1 : -1; return { k: suelto ? -1 : Math.floor(i / POR), p: suelto ? v3(d * en(23, 34), en(-14, 34), 0) : v3(en(-42, 42), en(-4, 4), en(-30, 30)), v: v3(en(-1, 1), en(-1, 1), en(-1, 1)).multiplyScalar(26), e: v3(en(-1, 1), en(-1, 1), en(-1, 1)).normalize(), r: suelto ? en(0.4, 1.9) : en(1.5, 8) * (R() < 0.2 ? 1.6 : 1), g: en(-3, 3), s: en(-60, 330), m: null as THREE.Matrix4 | null }; });
  for (const a of A) if (a.k < 0) a.m = t.marco(G0 + a.s, a.p.x, a.p.y);

  // ----- polvo de diamante: cristales que destellan, siempre alrededor de la cámara y quietos en el mundo
  const uPol = shared(0), uEst = shared(new THREE.Vector4(0, 0, 0, 0));
  { const n = 2600, g = new THREE.OctahedronGeometry(1, 0), S = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) S[i] = R(); g.setAttribute('aP', new THREE.InstancedBufferAttribute(S, 4)); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), a: V = attribute('aP', 'vec4'), C: V = vec3(150, 80, 150), c: V = cameraPosition, q0: V = mod(a.xyz.mul(C).sub(c), C).sub(C.mul(0.5)).toVar(), l: V = length(q0), tam: V = a.w.mul(a.w).mul(0.16).add(0.035).mul(smoothstep(5, 14, l)).mul(uPol); m.positionNode = positionGeometry.mul(tam).add(q0).add(c); m.fog = false;
    const br: V = varying(pow(abs(sin(time.mul(a.w.mul(5).add(2)).add(a.x.mul(40)))), 6).mul(3).add(0.25).mul(smoothstep(75, 40, l))); m.colorNode = mix(vec3(0.6, 0.85, 1.3), vec3(1.5, 1.15, 0.8), varying(a.y)).mul(br).mul(uPol); const x = new THREE.InstancedMesh(g, m, n); x.name = 'anillo roto: polvo de diamante'; for (let i = 0; i < n; i++) x.setMatrixAt(i, M.identity()); tirar.push(g, m, x); pon(x).renderOrder = 6; }

  // ----- nubes de hielo molido: en cada choque, y la proa de la luna. Tarjetas con bordes comidos por el ruido y la luz de un lado
  const NN = parten.length * 2 + 26, nub = (() => { const g = new THREE.PlaneGeometry(1, 1), S = new Float32Array(NN), F = new THREE.InstancedBufferAttribute(new Float32Array(NN), 1); F.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NN; i++) S[i] = R() * 50; g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 1)); g.setAttribute('aF', F); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), s0: V = varying(attribute('aS', 'float')), f: V = varying(attribute('aF', 'float')), p: V = uv().sub(0.5).mul(2).toVar(), r: V = length(p), n1: V = mx_noise_float(vec3(p.mul(1.6).add(s0), s0)).toVar(), n2: V = mx_noise_float(vec3(p.mul(4.3).add(n1.mul(0.8)).sub(s0), s0)).toVar(), n3: V = mx_noise_float(vec3(p.mul(11), s0.add(3))), den: V = smoothstep(0.15, 0.95, r.oneMinus().mul(1.5).add(n1.mul(0.55)).add(n2.mul(0.4)).add(n3.mul(0.16)).sub(0.1)).mul(smoothstep(1, 0.75, r)).toVar(); m.fog = false; m.opacityNode = den.mul(f).mul(0.62); m.colorNode = mix(vec3(0.05, 0.09, 0.19), vec3(0.95, 0.86, 0.78), smoothstep(-0.35, 0.65, p.x.mul(0.45).add(n2.mul(0.9)).add(n1.mul(0.5)))).mul(pow(sol, 4).mul(1.6).add(0.75)); const x = new THREE.InstancedMesh(g, m, NN); x.name = 'anillo roto: nubes'; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tirar.push(g, m, x); pon(x).renderOrder = 4; return { x, F }; })();
  const nubeEn = (i: number, p: P3, r: number, op: number, cam: P3) => { D.position.copy(p); D.up.set(0, 1, 0); D.lookAt(cam); D.scale.setScalar(op > 0.004 ? r : 0); D.updateMatrix(); nub.x.setMatrixAt(i, D.matrix); nub.F.setX(i, op); };

  // ----- la luna: cráteres de verdad en la malla, y grietas encendidas por el lado que roza
  const M0 = t.marco(G0, 0, 0), ade = v3().setFromMatrixColumn(M0, 2).negate().setY(0).normalize(), der = v3(-ade.z, 0, ade.x), cen = v3().setFromMatrixPosition(M0), luna = (() => {
    const g = new THREE.IcosahedronGeometry(1, 40), p = g.attributes.position!, a = v3(), cr = Array.from({ length: 34 }, () => ({ d: v3(en(-1, 1), en(-1, 1), en(-1, 1)).normalize(), r: 0.07 + 0.3 * Math.pow(R(), 2.6) })); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).normalize(); let h = 0.05 * fbm(a.x * 2.2, a.y * 2.2, a.z * 2.2, 4) + 0.014 * fbm(a.x * 11, a.y * 11, a.z * 11, 3); for (const c of cr) { const e = a.distanceTo(c.d) / c.r; if (e < 1.5) h += c.r * (e < 1 ? -0.2 * (1 - e * e) + 0.05 * e ** 6 : 0.05 * (1 - (e - 1) / 0.5) ** 2); } a.multiplyScalar(1 + h); p.setXYZ(i, a.x, a.y, a.z); } const h = g; h.computeVertexNormals(); { const N = h.attributes.normal!; for (let i = 0; i < N.count; i++) { a.fromBufferAttribute(p, i).normalize(); N.setXYZ(i, N.getX(i) * 0.75 + a.x * 0.25, N.getY(i) * 0.75 + a.y * 0.25, N.getZ(i) * 0.75 + a.z * 0.25); } }
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.93 }), l: V = varying(positionLocal), g1: V = mx_noise_float(l.mul(3.1)).toVar(), g2: V = mx_noise_float(l.mul(14)).toVar(), g3: V = mx_noise_float(l.mul(52)), gr: V = smoothstep(0.035, 0, abs(mx_noise_float(l.mul(2.6).add(g2.mul(0.05)).add(7)))).toVar(); m.colorNode = mix(vec3(0.055, 0.06, 0.075), vec3(0.135, 0.13, 0.132), smoothstep(-0.7, 0.8, g1.add(g2.mul(0.4)).add(g3.mul(0.3)))).mul(gr.mul(0.55).oneMinus()); m.emissiveNode = vec3(0.012, 0.016, 0.03).add(vec3(0.2, 0.55, 1.1).mul(gr).mul(0.35)); m.name = 'anillo roto: luna'; tirar.push(h, m); const x = new THREE.Mesh(h, m); x.name = 'anillo roto: luna'; return pon(x); })();
  const todo: THREE.Object3D[] = [...mallas, an, nub.x, luna, t.root.getObjectByName('anillo roto: polvo de diamante')!];

  q.remate({ at: G0, aviso: 320, dentro: o.dentro, voz: 'nada', cristal: 'escarcha', cuanto: 0.6, tinte: [0.62, 0.86, 1.25], dentroLuz: 0.85, luz: 0.45, foto: 0.42 });
  let ant = 1e9; const W = v3(), cam = v3(), LP = v3(), fases = new Float32Array(L.length), Mp = L.map(() => new THREE.Matrix4());
  return {
    mueve(s) {
      const x = s - G0, on = x > -520 && x < 1500; for (const m of todo) m.visible = on; o.uHoyo.value.w = sm(-330, -40, x) * (1 - sm(1300, 1800, x)); if (!on) { ant = s; return; }
      // luna y roto en el anillo
      LP.copy(cen).addScaledVector(ade, x + tramo(LUNA, x)).addScaledVector(der, -tramo(LADO, x)); LP.y = o.suelo + 70; luna.position.copy(LP); luna.scale.setScalar(RL); luna.rotation.set(0.3 + x * 0.0006, x * 0.0011, 0.2); W.copy(cen).addScaledVector(ade, 160); o.uHoyo.value.x = W.x; o.uHoyo.value.y = W.z; o.uHoyo.value.z = 120 + 1100 * sm(-260, 160, x);
      uPol.value = sm(-170, 20, x) * (1 - 0.75 * sm(280, 700, x)) * (1 - sm(900, 1400, x));
      // placas
      const F = tramo(FRENTE, x) + x; por.forEach((ids, f) => { ids.forEach((i, n) => { const p = L[i]!, a = fase(p, x); fases[i] = a; postura(p, a, alto[i]!, Pz, Qz); const roto = p.parte < 90 ? 1 - sm(p.parte, p.parte + 0.1, a) : 1, atras = x > p.s + 90 && Math.abs(p.x) < 90 ? 0 : 1; M.compose(Pz, Qz, UNO.setScalar(Math.max(1e-4, p.k * roto * atras))); Mp[i]!.compose(Pz, Qz, UNO.setScalar(p.k)).premultiply(marcos[i]!); M.premultiply(marcos[i]!); mallas[f]!.setMatrixAt(n, M); }); mallas[f]!.instanceMatrix.needsUpdate = true; });
      // añicos: al partirse salen de donde estaba la placa y se frenan despacio; los sueltos despiertan con el frente
      A.forEach((a, i) => { if (a.k >= 0) { const [p, j] = parten[a.k]!, z = fases[j]! - p.parte; if (z < 0 || z > 4) { an.setMatrixAt(i, M.makeScale(0, 0, 0)); return; } const l = 1 - Math.exp(-z * 1.5); W.copy(a.p).multiplyScalar(1 + l * 0.5).addScaledVector(a.v, l).applyMatrix4(Mp[j]!); D.quaternion.setFromAxisAngle(a.e, a.g * (0.5 + l * 3)); /* dentro del paso, ninguno */ Pz.copy(W).applyMatrix4(M.copy(marcos[j]!).invert()); if (Math.abs(Pz.x) < PASO.x + 6 && Pz.y < PASO.y + 14 && Pz.y > -30) { Pz.x = (Pz.x < 0 ? -1 : 1) * (PASO.x + 6 + a.r); W.copy(Pz).applyMatrix4(marcos[j]!); } M.compose(W, D.quaternion, UNO.setScalar(a.r * (1 - 0.6 * sm(1.4, 4, z)))); } else { const z = (F - a.s) / 150, k = sm(-0.1, 0.8, z); D.quaternion.setFromAxisAngle(a.e, a.g * z * 1.4); M.compose(W.setFromMatrixPosition(a.m!).add(Pz.set(0, -60 * (1 - k), 0)), D.quaternion, UNO.setScalar(Math.max(1e-4, a.r * k))); } an.setMatrixAt(i, M); }); an.instanceMatrix.needsUpdate = true;
      // nubes
      parten.forEach(([p, j], n) => { const z = fases[j]! - p.parte; W.setFromMatrixPosition(Mp[j]!); for (let e = 0; e < 2; e++) nubeEn(n * 2 + e, Pz.copy(W).add(EJ.set(e * 9 - 4, e * 12 - 6, e * 14 - 7)), (60 + 150 * (1 - Math.exp(-Math.max(0, z) * 1.6))) * (e ? 0.7 : 1), sm(0, 0.12, z) * (1 - sm(0.5, 3.2, z)) * (Math.abs(p.x) < 60 ? 0.5 : 0.9), cam); });
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, r = RL * (1.05 + 0.18 * Math.sin(i * 7.3)); W.copy(LP).addScaledVector(ade, Math.cos(a) * r).addScaledVector(der, Math.sin(a) * r); W.y = o.suelo + 25 + 45 * Math.max(0, Math.cos(a)) + 20 * Math.sin(i * 3.1); nubeEn(parten.length * 2 + i, W, 170 + 70 * Math.sin(i * 5.7), sm(-480, -380, x) * (1 - sm(500, 1100, x)) * 0.9, cam); }
      nub.x.instanceMatrix.needsUpdate = true; nub.F.needsUpdate = true;
      // golpes mudos: solo el casco tiembla cuando chocan dos cerca
      if (s - ant > 0 && s - ant < 30) for (const e of [60, 128, 196]) if (ant < G0 + e && s >= G0 + e) q.tiembla(0.5); ant = s;
    },
    tira() { for (const g of tirar) g.dispose(); },
    /** la cámara, para las tarjetas */ ...{ mira: (c: P3) => cam.copy(c) },
  } as Roto & { mira(c: P3): void };
}
