// Las Muelas: rodillos de dientes de cien metros que se cierran por parejas alrededor del tubo, y la gran rueda de la salida. Figuras y un solo material que se alumbra solo: brasa, faro de la nave, chispa del golpe y boca de luz.
// Cada rodillo tiene una garganta tallada del radio del tubo: juntos, la pareja hace un aro completo y no queda cielo. Nunca entran en la pista: la punta del diente se para a 17 m del eje, y las placas acaban a 15,2.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mulberry } from './geo.ts';
import { SLOTS, type Materials } from './materials.ts';
import { noche, uFaros } from './apagon.ts';
import { uBrasa, uFondo, uHorno } from './mundos/garganta.ts';
import { shared } from './shared.ts';
const { abs, attribute, cameraPosition, cross, dot, exp, max, mix, mx_noise_float, normalWorld, normalize, positionLocal, positionView, positionWorld, pow, smoothstep, texture, uv, vec3 } = TSL as any;
const TAU = Math.PI * 2;
/** Chispa de la pareja que muerde delante, y de la que se cierra detrás: sitio y fuerza. Boca de luz del final: sitio y fuerza. */
export const uChispaA = shared(new THREE.Vector4()), uChispaB = shared(new THREE.Vector4()), uBocaFin = shared(new THREE.Vector4());
/** Del eje del rodillo al del tubo, cerrado; radio de la garganta; media altura del rodillo. */
export const EJE = 52, GARGANTA = 17, ALTO = 19.5;

/** Montón de figuras con uv en metros y `pinta`: esmalte, azar, luz propia y hueco (1, a la vista; 0, al fondo). */
class Monton {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; i: number[] = [];
  mete(g: THREE.BufferGeometry, m: THREE.Matrix4 | null, c: (x: number, y: number, z: number) => [number, number, number, number]) {
    const P0 = g.attributes.position!, C: number[] = []; for (let k = 0; k < P0.count; k++) C.push(...c(P0.getX(k), P0.getY(k), P0.getZ(k)));
    if (m) g.applyMatrix4(m); const P = g.attributes.position!, N = g.attributes.normal!, b = this.p.length / 3;
    for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), a = Math.abs(N.getX(k)), e = Math.abs(N.getY(k)), f = Math.abs(N.getZ(k)); this.p.push(x, y, z); this.n.push(N.getX(k), N.getY(k), N.getZ(k)); if (f >= a && f >= e) this.u.push(x, y); else if (a >= e) this.u.push(z, y); else this.u.push(x, z); }
    for (const k of C) this.c.push(k); if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(b + k); g.dispose(); return this;
  }
  hecha() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('pinta', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); return g; }
}
const s01 = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Rodillo de moler, con el eje en Y. Veinte filas de cinco muelas, al tresbolillo; unas rotas, otras comidas, y trozos de pista clavados entre ellas. */
export function rodillo(): THREE.BufferGeometry {
  const FILAS = 20, COLS = 5, NA = FILAS * 10, NH = COLS * 9, j = new Monton(), r = mulberry(77), azar = Array.from({ length: FILAS * COLS }, () => r());
  // perfil de la garganta, repartido por longitud de arco: radio y altura
  const perfil = (h: number) => EJE - (Math.abs(h) < GARGANTA + 3.4 ? Math.sqrt((GARGANTA + 3.4) ** 2 - h * h) : 0) - 0.8, L: [number, number, number][] = [[perfil(-ALTO), -ALTO, 0]]; for (let i = 1; i <= 800; i++) { const h = -ALTO + (2 * ALTO * i) / 800, q = L[i - 1]!; L.push([perfil(h), h, q[2] + Math.hypot(perfil(h) - q[0], h - q[1])]); }
  const largo = L[800]![2], en = (t: number): [number, number, number, number] => { const w = t * largo; let i = 1; while (i < 800 && L[i]![2] < w) i++; const a = L[Math.max(0, i - 6)]!, b = L[Math.min(800, i + 6)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [L[i]![0], L[i]![1], (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  const p: number[] = [], u: number[] = [], c: number[] = [], ix: number[] = [];
  for (let k = 0; k <= NH; k++) { const [R, h, nr, nh] = en(k / NH), v = (k / NH) * COLS, col = Math.min(COLS - 1, Math.floor(v)), fv = v - col;
    for (let i = 0; i <= NA; i++) { const a = (i / NA) * TAU, w = (i / NA) * FILAS + (col % 2) * 0.5, fil = Math.floor(w) % FILAS, fu = w - Math.floor(w), z = azar[fil * COLS + col]!, dx = Math.abs(fu - 0.5) * 2, dy = Math.abs(fv - 0.5) * 2;
      const cuerpo = (1 - s01(0.62, 0.95, dx)) * (1 - s01(0.62, 0.96, dy)), surco = 1 - 0.28 * Math.exp(-(((fu - 0.5) * 9) ** 2)) - 0.2 * Math.exp(-(((fv - 0.5) * 9) ** 2)), punta = 0.86 + 0.14 * Math.cos((dx - 0.5) * 7) * Math.cos((dy - 0.5) * 7), rota = z < 0.13 ? 0.35 + 0.3 * s01(0.2, 0.8, fu) : z > 0.9 ? 1 - 0.5 * s01(0.45, 0.6, fv) : 1, d = 3.4 * cuerpo * surco * punta * rota * (1 - s01(ALTO - 4.5, ALTO - 1.5, Math.abs(h)));
      const q = R + nr * d, y = h + nh * d; p.push(Math.cos(a) * q, y, -Math.sin(a) * q); u.push((i / NA) * TAU * R, (k / NH) * largo); c.push(cuerpo * (z < 0.13 ? 0.35 : 1), z, 0, 0.12 + 0.88 * s01(0.1, 2.6, d)); if (i && k) { const A = k * (NA + 1) + i, B = A - NA - 1; ix.push(B - 1, A, B, B - 1, A - 1, A); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); for (const x of p) j.p.push(x); const N = g.attributes.normal!.array; for (let k = 0; k < N.length; k++) j.n.push(N[k]!); for (const x of u) j.u.push(x); for (const x of c) j.c.push(x); for (const x of ix) j.i.push(x); g.dispose();
  // tapas con llantas, eje y luces de servicio: cada una es una persona
  for (const d of [-1, 1]) { const f = new THREE.Shape(), T = 44; for (let i = 0; i <= T * 4; i++) { const a = (i / (T * 4)) * TAU, q = i % 4 < 2 ? 47 : 43.6; i ? f.lineTo(Math.cos(a) * q, Math.sin(a) * q) : f.moveTo(q, 0); }
    for (let k = 0; k < 9; k++) { const h = new THREE.Path(), a = (k / 9) * TAU; h.absarc(0, 0, 35, a + 0.08, a + TAU / 9 - 0.08, false); h.absarc(0, 0, 17, a + TAU / 9 - 0.17, a + 0.17, true); h.closePath(); f.holes.push(h); }
    j.mete(new THREE.ExtrudeGeometry(f, { depth: 3, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.7, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -1.5), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, d * (ALTO + 0.6), 0), (x, y) => { const q = Math.hypot(x, y); return [0, 0.75, 0, q > 34 && q < 36 ? 0.45 : 1]; });
    for (const [R, g] of [[39.5, 1.1], [15, 1.6]] as const) j.mete(new THREE.TorusGeometry(R, g, 6, 44), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, d * (ALTO + 2.6), 0), () => [0, 0.9, 0, 1]);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; j.mete(new THREE.BoxGeometry(22, 2.2, 1.6), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(27, d * (ALTO + 3), 0)), () => [0, 0.9, 0, 1]); for (const e of [0.18, 0.35, 0.52]) j.mete(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 6), new THREE.Matrix4().makeRotationY(a + e).multiply(new THREE.Matrix4().makeTranslation(42.2, d * (ALTO + 2.6), 0)), () => [0.35, 0.9, 0, 1]); j.mete(new THREE.BoxGeometry(0.7, 0.8, 2.4), new THREE.Matrix4().makeRotationY(a + 0.35).multiply(new THREE.Matrix4().makeTranslation(37.2, d * (ALTO + 2.4), 0)), () => [0, 0, 1, 1]); } }
  for (const d of [-1, 1]) j.mete(new THREE.CylinderGeometry(40, 40, 0.8, 36), new THREE.Matrix4().makeTranslation(0, d * (ALTO - 1.6), 0), () => [0, 0.3, 0, 0.22]);
  j.mete(new THREE.CylinderGeometry(8, 8, 2 * ALTO + 26, 18), null, () => [0, 0.7, 0, 0.9]);
  // trozos de pista clavados: la losa y su canto blanco, todavía encendido
  for (let k = 0; k < 16; k++) { const a = ((Math.floor(r() * FILAS) + 0.02) / FILAS) * TAU, [R, h, nr, nh] = en(0.12 + 0.76 * r()), m = new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(R + nr * 1.5, h + nh * 1.5, 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 1.4, (r() - 0.5) * 0.5, (r() - 0.5) * 1.6))), l = 3 + r() * 3.5; j.mete(new THREE.BoxGeometry(2.6, 0.5, l), m, () => [0, 0.95, 0, 1]); j.mete(new THREE.BoxGeometry(0.22, 0.56, l * 0.9), m.clone().multiply(new THREE.Matrix4().makeTranslation(1.28, 0.05, 0)), () => [0, 0, 0.55, 1]); }
  return j.hecha();
}

/** La gran rueda: 320 m de lado a lado, con el tubo pasando por el cubo. En su plano (x, y). */
export function granRueda(): THREE.BufferGeometry {
  const j = new Monton(), r = mulberry(5), f = new THREE.Shape(), N = 44, RAD = 9, dien = (k: number) => { k = Math.abs(k - 0.5) * 2; return k < 0.4 ? 1 : k > 0.72 ? 0 : 1 - (k - 0.4) / 0.32; };
  for (let i = 0; i <= N * 8; i++) { const a = (i / (N * 8)) * TAU, q = 148 + 13 * dien((i / 8) % 1); i ? f.lineTo(Math.cos(a) * q, Math.sin(a) * q) : f.moveTo(q, 0); }
  const aro = new THREE.Path(); aro.absarc(0, 0, 42, 0, TAU, true); f.holes.push(aro); for (let k = 0; k < RAD; k++) { const h = new THREE.Path(), a = (k / RAD) * TAU, m = (TAU / RAD) * 0.5; h.absarc(0, 0, 120, a + 0.09, a + 2 * m - 0.09, false); h.absarc(0, 0, 62, a + 2 * m - 0.19, a + 0.19, true); h.closePath(); f.holes.push(h); }
  j.mete(new THREE.ExtrudeGeometry(f, { depth: 22, bevelEnabled: true, bevelSize: 1.6, bevelThickness: 2.4, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -11), null, (x, y) => { const q = Math.hypot(x, y); return [q > 149 ? 0.55 : 0, 0.3 + 0.3 * Math.sin(q), 0, q > 120 && q < 124 ? 0.6 : 1]; });
  for (const d of [-1, 1]) { for (const [R, g] of [[134, 3.4], [57, 3]] as const) j.mete(new THREE.TorusGeometry(R, g, 8, 96), new THREE.Matrix4().makeTranslation(0, 0, d * 13), () => [0, 0.8, 0, 1]);
    for (let k = 0; k < RAD; k++) { const a = (k / RAD) * TAU; for (const e of [-1, 1]) j.mete(new THREE.BoxGeometry(62, 1.6, 5), new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(91, e * 3.6, d * 14)), () => [0, 0.6, 0, 0.9]); }
    for (let k = 0; k < 72; k++) { const a = (k / 72) * TAU; j.mete(new THREE.CylinderGeometry(1.5, 1.5, 3, 8), new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(142.5, 0, d * 13.6)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), () => [0.25, 0.5, 0, 1]); }
    for (let k = 0; k < 260; k++) { const a = r() * TAU, q = r() < 0.6 ? 125 + r() * 5 : 48 + r() * 4; j.mete(new THREE.BoxGeometry(0.7, 1.1, 0.6), new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(q, 0, d * 13.6)), () => [0, r(), 1, 1]); } }
  return j.hecha();
}

/** Aro dentado de los tramos con luz: por dentro, muelas que asoman entre las placas; por fuera, engranaje. */
export function corona(): THREE.BufferGeometry {
  const j = new Monton(), f = new THREE.Shape(), h = new THREE.Path(), N = 30, M = 14, diente = (k: number) => { k = Math.abs((k % 1) - 0.5) * 2; return k < 0.45 ? 1 : k > 0.7 ? 0 : 1 - (k - 0.45) / 0.25; };
  for (let i = 0; i <= N * 8; i++) { const a = (i / (N * 8)) * TAU, r = 40 + 5 * diente((i / 8) % 1); i ? f.lineTo(Math.cos(a) * r, Math.sin(a) * r) : f.moveTo(r, 0); }
  for (let i = 0; i <= M * 10; i++) { const a = -(i / (M * 10)) * TAU, k = (i / 10) % 1, r = 22.5 - 5 * diente(k) + 0.7 * Math.max(0, Math.cos((k - 0.5) * 22)) * diente(k); i ? h.lineTo(Math.cos(a) * r, Math.sin(a) * r) : h.moveTo(r, 0); }
  f.holes.push(h); for (let k = 0; k < 10; k++) { const q = new THREE.Path(), a = ((k + 0.5) / 10) * TAU; q.absarc(Math.cos(a) * 34.5, Math.sin(a) * 34.5, 3.1, 0, TAU, true); f.holes.push(q); }
  j.mete(new THREE.ExtrudeGeometry(f, { depth: 7, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.9, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -3.5), null, (x, y) => { const r = Math.hypot(x, y); return [r < 23 ? 1 : 0, 0.5 + 0.4 * Math.sin(Math.atan2(y, x) * 5), 0, r < 23.5 && r > 21.5 ? 0.4 : 1]; });
  for (const d of [-1, 1]) { j.mete(new THREE.TorusGeometry(28.2, 0.9, 6, 60), new THREE.Matrix4().makeTranslation(0, 0, d * 4.4), () => [0, 0.8, 0, 1]); for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; j.mete(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 6), new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(25.4, 0, d * 4.6)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), () => [0.2, 0.5, 0, 1]); if (k % 2) j.mete(new THREE.BoxGeometry(0.5, 2.2, 0.4), new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(30.6, 0, d * 4.6)), () => [0, 0, 0.8, 1]); } }
  return j.hecha();
}

/** Mandíbula de Los dientes: encía de hierro y dos filas de colmillos curvos hacia la nave. La punta se queda a 22 m del eje, por fuera de las placas: recorta la que viene, y no la tapa nunca. */
export function mandibula(): THREE.BufferGeometry {
  const j = new Monton(), r = mulberry(19), N = 26;
  for (const [R, g, z] of [[43, 3.4, 0], [40, 2.2, 5.5], [40.6, 2.4, -5]] as const) j.mete(new THREE.TorusGeometry(R, g, 9, 78), new THREE.Matrix4().makeTranslation(0, 0, z), (x, y) => [0, 0.55 + 0.35 * Math.sin(Math.atan2(y, x) * 13), 0, 0.75 + 0.25 * Math.sin(Math.atan2(y, x) * 39)]);
  for (let k = 0; k < N; k++) { const a = ((k + (r() - 0.5) * 0.25) / N) * TAU, fila = k % 2, L = (fila ? 13.5 : 17.5) * (r() < 0.12 ? 0.55 : 0.9 + r() * 0.12), g = new THREE.ConeGeometry(fila ? 1.9 : 2.5, L, 10, 7), P = g.attributes.position!, z = r(); // la punta mira al eje y se vence hacia la nave
    for (let i = 0; i < P.count; i++) { const t = P.getY(i) / L + 0.5, x = P.getX(i), w = P.getZ(i), s = 1 + 0.45 * Math.sin(t * Math.PI) * (1 - t); P.setXYZ(i, x * s, P.getY(i), w * s * 0.8 + 5.5 * t * t); } g.computeVertexNormals();
    j.mete(g, new THREE.Matrix4().makeRotationZ(a + Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, -(40 - L / 2), fila ? -4 : 4)), (_x, y) => { const t = y / L + 0.5; return [1, z, 0, 0.18 + 0.82 * s01(0, 0.4, t)]; });
    j.mete(new THREE.TorusGeometry(fila ? 2.3 : 2.9, 0.7, 5, 10), new THREE.Matrix4().makeRotationZ(a + Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, -39.2, fila ? -4 : 4)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), () => [0, 0.2, 0, 0.6]);
    if (k % 3 === 0) j.mete(new THREE.BoxGeometry(0.6, 2.6, 0.5), new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(42, 0, 7.4)), () => [0, 0, 0.9, 1]); }
  return j.hecha();
}

/** El material de todo ello. Esmalte rajado en los dientes, óxido y grasa en el resto. */
export function esmalte(mats: Materials): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'esmalte'; m.fog = false; const M = mats as any, A = attribute('pinta', 'vec4'), U = uv(), ox = SLOTS.indexOf('rust'), ac = SLOTS.indexOf('metal_plate');
  const c1 = texture(M.c, U.div(7)).depth(ox).rgb, c2 = texture(M.c, U.div(9)).depth(ac).rgb, nt = texture(M.n, U.div(7)).depth(ox).xy.mul(2).sub(1), sucio = mx_noise_float(positionLocal.mul(0.16)).toVar(), raja = mx_noise_float(vec3(U.mul(0.42), A.y.mul(37))).toVar();
  const grieta = smoothstep(0.035, 0.0, abs(raja)).mul(smoothstep(-0.2, 0.3, sucio)), hierro = mix(c1, c2.mul(0.8), smoothstep(0.25, 0.7, A.y)).toVar(), marfil = mix(vec3(0.82, 0.74, 0.58), vec3(0.6, 0.42, 0.24), smoothstep(-0.1, 0.5, sucio)).mul(c1.g.mul(0.9).add(0.55)).mul(A.y.mul(0.35).add(0.75));
  const pie = smoothstep(0.35, 0.8, A.w), acero = mix(vec3(dot(hierro, vec3(0.33))).mul(vec3(1, 0.93, 0.86)), hierro, smoothstep(-0.1, 0.45, sucio).mul(0.6).add(0.12)).mul(smoothstep(0.45, -0.35, sucio).mul(0.55).oneMinus()), alb = mix(acero, marfil, A.x.mul(pie)).mul(grieta.mul(0.85).oneMinus()).mul(A.w.mul(0.85).add(0.15)).toVar();
  const N0 = normalize(normalWorld), T = normalize(cross(N0, vec3(0.31, 0.87, 0.38))), B = cross(N0, T), N = normalize(N0.add(T.mul(nt.x).add(B.mul(nt.y)).mul(0.55))).toVar(), P = positionWorld, V = normalize(cameraPosition.sub(P)).toVar(), d = positionView.length().toVar(), k = noche(positionView.z.negate()).toVar();
  const brillo = A.x.mul(0.9).add(0.35), foco = (q: any, col: any, lejos: number) => { const l = q.xyz.sub(P), e = l.length(), L = l.div(max(e, 0.01)), h = normalize(L.add(V)); return col.mul(q.w).mul(exp(e.div(-lejos))).mul(max(dot(N, L), 0).mul(alb).add(alb.mul(0.1)).add(pow(max(dot(N, h), 0), 26).mul(0.7).mul(brillo).mul(A.w))); };
  const canto = pow(max(dot(N, V), 0).oneMinus(), 3), calor = uBrasa.mul(uHorno).mul(max(dot(N, V.negate()).mul(0.5).add(0.62), 0)).mul(0.95).add(vec3(0.34, 0.36, 0.44).mul(max(dot(N, V), 0).add(0.25))), luz = alb.mul(calor).add(uBrasa.mul(uHorno).mul(canto).mul(0.32).mul(A.w));
  const nube = exp(d.mul(-0.0009)).oneMinus(), dia = mix(luz, uFondo.mul(0.4).add(uBrasa.mul(uHorno).mul(0.06)), nube);
  const faro = alb.mul(vec3(0.95, 1.0, 1.12)).mul(max(dot(N, V), 0).mul(0.9).add(0.1)).mul(uFaros).mul(smoothstep(75, 6, d)).mul(0.5);
  (m as any).colorNode = dia.mul(k.oneMinus()).add(faro).add(foco(uChispaA, vec3(0.82, 0.93, 1.15), 60)).add(foco(uChispaB, vec3(1.15, 0.88, 0.62), 75)).add(foco(uBocaFin, vec3(1.2, 0.62, 0.3), 120)).add(mix(vec3(1.5, 0.72, 0.28), vec3(1.2, 1.5, 1.8), smoothstep(0.7, 0.5, A.z)).mul(A.z).mul(1.4).mul(k.mul(0.75).oneMinus())); return m;
}
