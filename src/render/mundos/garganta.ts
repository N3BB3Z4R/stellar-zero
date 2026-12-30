// Mundo 11, La Garganta: la máquina por dentro. Costillas de hueso y tendones pegados al tubo, émbolos que respiran a compás y ruedas dentadas por detrás, y al fondo el horno con los restos de lo que se ha comido.
// El paisaje de fuera no se ve desde dentro, así que esto no pasa por `vistas.ts`: lo monta y lo mueve `render/tubo.ts`. Unas pocas piezas que se recolocan delante de la nave según su metro; nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Mundo } from './index.ts';
import type { Level } from '../../sim/types.ts';
import type { Curve } from '../../track/curve.ts';
import { RADIO, cerrado } from '../../sim/tubo.ts';
import { mulberry } from '../geo.ts';
import { uBeat } from '../materials.ts';
import { shared } from '../shared.ts'; import { pelado, vano } from '../apagon.ts';
const { abs, attribute, dot, exp, float, fract, max, mix, mx_noise_float, normalGeometry, normalize, positionGeometry, positionView, smoothstep, vec3 } = TSL as any;
export const PIEZAS_GARGANTA: string[] = [];
export const garganta: Mundo = () => {};

/** Metro de la nave; luz propia de la placa; brasa que late al fondo; claridad de la boca (fuerza y metro hasta donde llega); faro de la nave; y amanecer (de qué metro a cuál). */
export const uNave = shared(0), uPlaca = shared(new THREE.Vector3(0.06, 0.08, 0.105)), uFondo = shared(new THREE.Vector3()), uBoca = shared(new THREE.Vector2()), uFaro = shared(0), uAlba = shared(new THREE.Vector2(1e6, 1e6 + 1)), uHorno = shared(1), /** brillo de los cantos encendidos */ uCanto = shared(1), /** color del metal fundido */ uBrasa = shared(new THREE.Vector3(1, 0.23, 0.035));
/** La luz de cada mapa: la última claridad entrando por la boca · a oscuras, con los faros y el latido · rojo vivo, y amanece al salir. */
const LUCES = [
  { placa: [0.045, 0.06, 0.1], fondo: [0.2, 0.17, 0.34], boca: 0.5, faro: 0.03, horno: 0.62, brasa: [0.95, 0.42, 0.12] },
  { placa: [0.032, 0.038, 0.052], fondo: [0.5, 0.03, 0.03], boca: 0, faro: 0.34, horno: 0.4, brasa: [1, 0.07, 0.05] },
  { placa: [0.09, 0.066, 0.062], fondo: [0.95, 0.2, 0.05], boca: 0, faro: 0.02, horno: 1.5, brasa: [1, 0.23, 0.035] },
] as const;
export function enciende(lv: Level) {
  const q = LUCES[lv.index % 3]!, a = lv.tubos![0]!, z = lv.tubos![lv.tubos!.length - 1]!; uPlaca.value.fromArray(q.placa as unknown as number[]); uFondo.value.fromArray(q.fondo as unknown as number[]); uBoca.value.set(q.boca, a.s0 + 1500); uFaro.value = q.faro; uHorno.value = q.horno; uBrasa.value.fromArray(q.brasa as unknown as number[]);
  lv.index % 3 === 2 ? uAlba.value.set(z.s1 - 1300, z.s1 - 150) : uAlba.value.set(1e6, 1e6 + 1);
}
/** Lo que alumbra una placa del tubo en el metro `s` por sí misma: dentro no llega el sol. */
export function luzPlaca(s: any): any {
  const d = s.sub(uNave), late = fract(uBeat).oneMinus(), lejos = smoothstep(60, 420, d), onda = smoothstep(0.1, 0, abs(fract(s.div(260).add(uBeat.mul(0.5))).sub(0.5))); // el latido viene corriendo desde el fondo
  return uPlaca.add(uFondo.mul(lejos.mul(late.mul(late).mul(0.6).add(0.55)).add(onda.mul(0.16)))).add(vec3(0.62, 0.42, 0.34).mul(uBoca.x).mul(smoothstep(uBoca.y, uBoca.y.sub(1450), s))).add(vec3(0.75, 0.85, 1).mul(uFaro).mul(smoothstep(-4, 14, d)).mul(smoothstep(130, 20, d))).add(vec3(1, 0.66, 0.36).mul(smoothstep(uAlba.x, uAlba.y, s)).mul(0.24));
}

/** Junta figuras con su color; `luz`, lo que brilla sola. */
class Junta {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  mete(g: THREE.BufferGeometry, m: THREE.Matrix4 | null, col: [number, number, number], luz = 0) {
    if (m) g.applyMatrix4(m); const P = g.attributes.position!, N = g.attributes.normal!, b = this.p.length / 3; for (let k = 0; k < P.count; k++) { this.p.push(P.getX(k), P.getY(k), P.getZ(k)); this.n.push(N.getX(k), N.getY(k), N.getZ(k)); this.c.push(...col, luz); }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(b + k); g.dispose(); return this;
  }
  hecha() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('tinte', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); return g; }
}
const HUESO: [number, number, number] = [0.62, 0.5, 0.38], ACERO: [number, number, number] = [0.2, 0.19, 0.2], NEGRO: [number, number, number] = [0.07, 0.062, 0.064], CARNE: [number, number, number] = [0.3, 0.07, 0.05], COBRE: [number, number, number] = [0.42, 0.2, 0.1];
const TAU = Math.PI * 2, M = () => new THREE.Matrix4(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Tubo de sección ovalada y grueso variable que sigue unos puntos. */
function cuerda(p: THREE.Vector3[], r: (k: number) => [number, number], lados = 7): THREE.BufferGeometry {
  const q: number[] = [], ix: number[] = [], T = V(), A = V(), B = V(), n = p.length;
  for (let i = 0; i < n; i++) { T.subVectors(p[Math.min(n - 1, i + 1)]!, p[Math.max(0, i - 1)]!).normalize(); A.set(p[i]!.x, p[i]!.y, 0).normalize(); if (Math.abs(A.dot(T)) > 0.95) A.set(0, 0, 1); B.crossVectors(T, A).normalize(); A.crossVectors(B, T); const [u, w] = r(i / (n - 1)); for (let k = 0; k <= lados; k++) { const a = (k / lados) * TAU; q.push(p[i]!.x + A.x * Math.cos(a) * u + B.x * Math.sin(a) * w, p[i]!.y + A.y * Math.cos(a) * u + B.y * Math.sin(a) * w, p[i]!.z + A.z * Math.cos(a) * u + B.z * Math.sin(a) * w); if (i && k) { const e = i * (lados + 1) + k; ix.push(e - lados - 2, e - 1, e, e - lados - 2, e, e - lados - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const polar = (a: number, r: number, z = 0) => V(Math.sin(a) * r, -Math.cos(a) * r, z);
/** Orienta una pieza que apunta a +Y hacia fuera del tubo, en el ángulo `a`. */
const fuera = (a: number, r: number, z = 0) => M().makeRotationZ(a + Math.PI).setPosition(Math.sin(a) * r, -Math.cos(a) * r, z);

const TRAMO = 28;
/** Un tramo de esqueleto: vértebra, dos costillas que se afilan hacia arriba y tendones colgando hasta el tramo siguiente. */
function costillas(): THREE.BufferGeometry {
  const j = new Junta(), r = mulberry(7);
  for (const d of [-1, 1]) { const P: THREE.Vector3[] = []; for (let i = 0; i <= 22; i++) { const k = i / 22; P.push(polar(d * (0.12 + k * 2.55), 18.6 + Math.sin(k * Math.PI) * 2.6 + k * k * 2, -k * 7 * k)); } j.mete(cuerda(P, (k) => [1.5 * (1 - k * 0.8) + 0.12, 2.1 * (1 - k * 0.75) + 0.12], 8), null, HUESO); }
  j.mete(new THREE.BoxGeometry(5.5, 4.2, 7), M().setPosition(0, -20.6, 0), HUESO); for (const d of [-1, 1]) j.mete(new THREE.BoxGeometry(5, 1.2, 3), fuera(d * 0.24, 21.5), HUESO); j.mete(new THREE.ConeGeometry(1.7, 9, 5), M().makeRotationX(Math.PI).setPosition(0, -26, 1), HUESO);
  j.mete(new THREE.CylinderGeometry(1.5, 1.5, TRAMO, 8), M().makeRotationX(Math.PI / 2).setPosition(0, -21.5, -TRAMO / 2), NEGRO);
  for (let c = 0; c < 13; c++) { const a = 0.5 + (c / 13) * (TAU - 1) + (r() - 0.5) * 0.3, R = 19.5 + r() * 5, cae = 0.6 + r() * 2.6, g = 0.16 + r() * r() * 0.6, P: THREE.Vector3[] = []; for (let i = 0; i <= 6; i++) { const k = i / 6; P.push(polar(a, R + cae * 4 * k * (1 - k), -k * TRAMO)); } j.mete(cuerda(P, () => [g, g], 5), null, c % 3 ? NEGRO : c % 2 ? CARNE : COBRE); }
  for (let c = 0; c < 4; c++) j.mete(new THREE.BoxGeometry(0.5, 0.5, 1.6), fuera(0.9 + c * 1.45, 18.3, -4), [1, 0.35, 0.1], 2.4); // luces de servicio: van deprisa, dan la velocidad
  return j.hecha();
}
/** Émbolo del tamaño de un edificio, apuntando hacia fuera desde su cabeza: anillos, purgadores y una biela que se pierde en el horno. */
function embolo(): THREE.BufferGeometry {
  const j = new Junta(), cil = (r0: number, r1: number, h: number, y: number, c: typeof ACERO, luz = 0, n = 22) => j.mete(new THREE.CylinderGeometry(r1, r0, h, n), M().setPosition(0, y, 0), c, luz);
  cil(6.4, 7, 1.6, 0.8, ACERO); cil(7, 7, 6, 4.6, COBRE); for (const y of [2.4, 4.4, 6.4]) cil(7.3, 7.3, 0.7, y, NEGRO); cil(4.4, 4.4, 26, 20, ACERO, 0, 14); for (let k = 0; k < 5; k++) cil(4.8, 4.8, 0.8, 11 + k * 5, NEGRO, 0, 14); cil(2.2, 2.2, 0.3, -0.05, [1, 0.3, 0.06], 1.6, 12);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; j.mete(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 6), M().setPosition(Math.cos(a) * 5.4, -0.1, Math.sin(a) * 5.4), HUESO); } return j.hecha();
}
/** Bancada del émbolo: camisa, contrafuertes, pasarelas con luces y tubería. Mirándola se sabe cuánto mide: cada ventanita es una persona. */
function bancada(): THREE.BufferGeometry {
  const j = new Junta(), r = mulberry(19); j.mete(new THREE.CylinderGeometry(9.6, 8.6, 13, 20, 1, true), M().setPosition(0, 31, 0), ACERO); for (const y of [25, 29, 33, 37]) j.mete(new THREE.TorusGeometry(9.3, 0.7, 5, 22), M().makeRotationX(Math.PI / 2).setPosition(0, y, 0), y === 25 ? COBRE : NEGRO);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; j.mete(new THREE.BoxGeometry(2, 30, 3.4), M().makeRotationY(-a).setPosition(Math.cos(a) * 11.4, 34, Math.sin(a) * 11.4), k % 2 ? ACERO : NEGRO); }
  for (let k = 0; k < 40; k++) { const a = r() * TAU, y = 24 + r() * 18; j.mete(new THREE.BoxGeometry(0.34, 0.55, 0.34), M().makeRotationY(-a).setPosition(Math.cos(a) * 12.9, y, Math.sin(a) * 12.9), r() < 0.7 ? [1, 0.62, 0.3] : [0.5, 0.8, 1], 1.6); } return j.hecha();
}
/** Rueda dentada; gira en su plano (x, y). */
function rueda(): THREE.BufferGeometry {
  const j = new Junta(), R = 17; j.mete(new THREE.TorusGeometry(R - 1.6, 1.9, 6, 44), M().makeScale(1, 1, 1.5), ACERO); j.mete(new THREE.CylinderGeometry(4, 4, 6, 14), M().makeRotationX(Math.PI / 2), COBRE); j.mete(new THREE.CylinderGeometry(1.8, 1.8, 6.6, 10), M().makeRotationX(Math.PI / 2), [1, 0.35, 0.08], 1.2);
  for (let k = 0; k < 6; k++) j.mete(new THREE.BoxGeometry(2, R - 4, 2.4), M().makeRotationZ((k / 6) * TAU).multiply(M().setPosition(0, R / 2, 0)), NEGRO); for (let k = 0; k < 24; k++) j.mete(new THREE.BoxGeometry(2.1, 2.8, 4.4), M().makeRotationZ((k / 24) * TAU).multiply(M().setPosition(0, R + 0.9, 0)), ACERO); return j.hecha();
}
/** Restos de lo que se ha comido, medio hundidos en la brasa: medio barco, una torre de la ciudad y un coral. En local, +Y hacia el centro del tubo. */
const RESTOS: (() => THREE.BufferGeometry)[] = [
  () => { const j = new Junta(), P: [number, number, number][] = [[0, 0, 0.2], [6, 1, 3.6], [14, 1.6, 5.6], [26, 2, 6.2], [38, 2, 6]], g = new THREE.BufferGeometry(), p: number[] = [], ix: number[] = []; for (const [z, , w] of P) p.push(-w, 9 + (10 - z * 0.2), z, -w * 0.7, 0, z + (z ? 0 : 3), w * 0.7, 0, z + (z ? 0 : 3), w, 9 + (10 - z * 0.2), z); for (let i = 1; i < P.length; i++) for (let k = 0; k < 4; k++) { const a = (i - 1) * 4 + k, b = (i - 1) * 4 + ((k + 1) % 4); ix.push(a, b, b + 4, a, b + 4, a + 4); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const s = g.toNonIndexed(); s.computeVertexNormals(); j.mete(s, null, [0.34, 0.1, 0.07]);
    j.mete(new THREE.BoxGeometry(8, 9, 7), M().setPosition(0, 16, 30), HUESO); j.mete(new THREE.BoxGeometry(6, 3, 5), M().setPosition(0, 22, 30), [0.5, 0.48, 0.44]); for (let k = 0; k < 6; k++) j.mete(new THREE.BoxGeometry(0.8, 0.7, 0.2), M().setPosition(-2.6 + k * 1.05, 22.4, 27.4), [1, 0.7, 0.35], 1.5); j.mete(new THREE.CylinderGeometry(1.5, 1.8, 8, 10), M().setPosition(0, 25, 35), COBRE); j.mete(new THREE.CylinderGeometry(0.25, 0.4, 20, 5), M().setPosition(0, 25, 14), NEGRO); j.mete(new THREE.BoxGeometry(12, 0.4, 0.4), M().setPosition(0, 31, 14), NEGRO); return j.p.length ? inclina(j.hecha(), 0.32, 0.3) : j.hecha(); },
  () => { const j = new Junta(), r = mulberry(5); for (const [w, h, y] of [[11, 22, 11], [8.4, 14, 28], [5.6, 9, 39]] as const) { j.mete(new THREE.BoxGeometry(w, h, w), M().setPosition(0, y, 0), [0.16, 0.15, 0.18]); j.mete(new THREE.BoxGeometry(w + 0.8, 0.8, w + 0.8), M().setPosition(0, y + h / 2, 0), ACERO); for (let k = 0; k < h * 3; k++) { const l = Math.floor(r() * 4), u = (Math.floor(r() * 5) - 2) * (w / 5.6), q = M().makeRotationY((l * Math.PI) / 2); j.mete(new THREE.BoxGeometry(0.75, 0.9, 0.12), q.multiply(M().setPosition(u, y - h / 2 + 1 + Math.floor(r() * (h / 1.7)) * 1.6, w / 2 + 0.03)), r() < 0.75 ? [1, 0.6, 0.28] : [0.45, 0.8, 1], 1.1); } } j.mete(new THREE.CylinderGeometry(0.12, 0.35, 12, 5), M().setPosition(0, 49, 0), HUESO); return inclina(j.hecha(), -0.3, 0.42); },
  () => { const j = new Junta(), r = mulberry(31), rama = (p: THREE.Vector3, d: THREE.Vector3, l: number, g: number, n: number) => { const e = p.clone().addScaledVector(d, l), m = p.clone().lerp(e, 0.5).add(V((r() - 0.5) * l * 0.2, 0, (r() - 0.5) * l * 0.2)); j.mete(cuerda([p, m, e], (k) => [g * (1 - k * 0.35), g * (1 - k * 0.35)], 6), null, n > 2 ? [0.55, 0.2, 0.2] : [0.66, 0.34, 0.28]); if (n) for (let k = 0; k < (n > 2 ? 4 : 3); k++) rama(e, d.clone().add(V((r() - 0.5) * 1.7, r() * 0.3, (r() - 0.5) * 1.7)).normalize(), l * 0.68, g * 0.62, n - 1); else j.mete(new THREE.IcosahedronGeometry(g * 1.5, 0), M().setPosition(e), [0.8, 0.5, 0.4]); }; rama(V(), V(0.1, 1, 0).normalize(), 12, 2.6, 3); return j.hecha(); },
];
const inclina = (g: THREE.BufferGeometry, x: number, z: number) => { g.rotateX(x); g.rotateZ(z); return g; };

/** Material de todo lo de dentro, sin luces de escena: brasa desde fuera, claridad fría desde el tubo y humo rojo con la distancia. */
function piel(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'entrañas'; m.fog = false; const p = positionGeometry, n = normalGeometry, c = attribute('tinte', 'vec4'), q = (TSL as any).normalWorldGeometry ?? n; void q;
  const o = normalize(vec3(p.x, p.y, 0.001)), hacia = dot(n, o), roce = mx_noise_float(p.mul(0.55)).mul(0.5).add(0.62), d = positionView.length(), nube = exp(d.mul(-0.0052)).oneMinus();
  const calor = max(hacia, 0).mul(0.9).add(0.16), frio = max(hacia.negate(), 0).mul(0.9).add(abs(n.z).mul(0.22)), late = fract(uBeat).oneMinus();
  const col = c.xyz.mul(roce).mul(uBrasa.mul(1.6).mul(calor).mul(uHorno).add(vec3(0.5, 0.52, 0.6).mul(frio).mul(uHorno.mul(0.45).add(0.4)))).add(c.xyz.mul(c.w).mul(late.mul(0.5).add(0.7)));
  m.colorNode = mix(col, uFondo.mul(0.34), nube.mul(0.92)); return m;
}
/** Émbolos y ruedas están en su propio sistema, con +Y hacia fuera: la brasa les llega de +Y. */
function pielFuera(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'entrañas2'; m.fog = false; const p = positionGeometry, n = normalGeometry, c = attribute('tinte', 'vec4'), roce = mx_noise_float(p.mul(0.4)).mul(0.5).add(0.62), nube = exp(positionView.length().mul(-0.0052)).oneMinus(), late = fract(uBeat).oneMinus();
  const col = c.xyz.mul(roce).mul(uBrasa.mul(1.7).mul(max(n.y, 0).mul(0.8).add(abs(n.x).mul(0.4)).add(0.14)).mul(uHorno).add(vec3(0.5, 0.52, 0.6).mul(max(n.y.negate(), 0).mul(0.9).add(abs(n.z).mul(0.3))).mul(uHorno.mul(0.45).add(0.4)))).add(c.xyz.mul(c.w).mul(late.mul(0.5).add(0.7)));
  m.colorNode = mix(col, uFondo.mul(0.34), nube.mul(0.92)); return m;
}

/** Todo lo de detrás de las placas. Cada clase, un puñado de copias que se van poniendo delante según el metro de la nave, siempre iguales en el mismo sitio. */
export class Entranas {
  root = new THREE.Group(); private lv: Level; private cu: Curve; private fijas: { m: THREE.InstancedMesh; paso: number; n: number; pone: (k: number, i: number, m: THREE.InstancedMesh) => void; ult: Int32Array }[] = []; private emb: THREE.InstancedMesh; private rue: THREE.InstancedMesh; private luz: THREE.Mesh; private o = new Float64Array(12); private s0: number; private s1: number;
  constructor(lv: Level, cu: Curve) {
    this.lv = lv; this.cu = cu; const a = lv.tubos![0]!, z = lv.tubos![lv.tubos!.length - 1]!; this.s0 = a.s0 + a.ent * 0.8; this.s1 = z.s1 - z.ent * 0.8; enciende(lv); const A = piel(), B = pielFuera();
    const hace = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, name: string) => { const m = new THREE.InstancedMesh(g, mat, n); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) m.setMatrixAt(i, NADA); this.root.add(m); return m; };
    const fija = (m: THREE.InstancedMesh, paso: number, pone: (k: number, i: number, m: THREE.InstancedMesh) => void) => { this.fijas.push({ m, paso, n: m.count, pone, ult: new Int32Array(m.count).fill(-1e6) }); };
    fija(hace(costillas(), A, 26, 'costillar'), TRAMO, (k, i, m) => { m.setMatrixAt(i, pelado(this.lv, k * TRAMO) ? NADA : this.marco(k * TRAMO, G)); });
    // tres émbolos por corona, cada corona girada respecto a la anterior
    fija(hace(bancada(), B, 24, 'bancadas'), 72 / 3, (k, i, m) => { m.setMatrixAt(i, this.radial(k, 0)); }); this.emb = hace(embolo(), B, 24, 'émbolos'); this.rue = hace(rueda(), B, 8, 'ruedas');
    RESTOS.forEach((f, t) => fija(hace(f(), B, 3, 'restos'), 270, (k, i, m) => { const s = k * 270 + t * 90 + 40, h = ((k * 0.618 + t * 0.37) % 1) * TAU; if (s < this.s0 + 40 || s > this.s1 - 40) { m.setMatrixAt(i, NADA); return; } this.marco(s, G); m.setMatrixAt(i, G.multiply(H.makeRotationZ(h).setPosition(Math.sin(h) * 58, -Math.cos(h) * 58, 0)).multiply(H.makeRotationY(k * 1.7))); }));
    // la luz del fondo: siempre en el eje, siempre delante, a compás
    const l = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); l.name = 'fondo'; l.fog = false; const r = positionGeometry.xy.length(), late = fract(uBeat).oneMinus(); l.colorNode = mix(uFondo.mul(2.4), vec3(4, 2.2, 1.1), smoothstep(4, 0, r)).mul(late.mul(0.7).add(0.6)); l.opacityNode = exp(r.mul(-0.32)).mul(smoothstep(13, 8, r));
    this.luz = new THREE.Mesh(new THREE.CircleGeometry(13, 32), l); this.luz.frustumCulled = false; this.luz.name = 'fondo'; this.root.add(this.luz); this.pon(this.s0, 0);
  }
  /** Marco del eje del tubo en ese metro: +X derecha, +Y arriba, -Z adelante. */
  private marco(s: number, q: THREE.Matrix4) { if (s < this.s0 || s > this.s1 || vano(this.lv, s) > 5) return q.copy(NADA); const o = this.o; this.cu.at(s, 0, RADIO, o, true); return q.makeBasis(X.set(o[3]!, o[4]!, o[5]!), Y.set(o[6]!, o[7]!, o[8]!), Z.set(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); }
  private radial(k: number, sale: number) { const c = Math.floor(k / 3), a = ((k % 3) / 3) * TAU + c * 0.7, s = c * 72 + 20; if (s < this.s0 + 20 || s > this.s1 - 20) return G.copy(NADA); return this.marco(s, G).multiply(H.makeRotationZ(a + Math.PI).setPosition(Math.sin(a) * (24 + sale), -Math.cos(a) * (24 + sale), 0)); }
  /** `s`, metro de la nave; `t`, segundos de carrera. */
  pon(s: number, t: number) {
    uNave.value = s; for (const f of this.fijas) { let toca = false; const k0 = Math.max(0, Math.floor((s - f.paso * 1.2 - 20) / f.paso)); for (let k = k0; k < k0 + f.n; k++) { const i = k % f.n; if (f.ult[i] === k) continue; f.ult[i] = k; f.pone(k, i, f.m); toca = true; } if (toca) f.m.instanceMatrix.needsUpdate = true; }
    const p = (t * this.lv.bpm) / 60, k0 = Math.max(0, Math.floor((s - 48) / 24)); for (let k = k0; k < k0 + 24; k++) { const q = (p / 4 + (k % 3) / 3 + Math.floor(k / 3) * 0.13) % 1, e = q < 0.18 ? 1 - (1 - q / 0.18) ** 3 : 1 - ((q - 0.18) / 0.82) ** 1.6; this.emb.setMatrixAt(k % 24, this.radial(k, 9 * (1 - e))); } this.emb.instanceMatrix.needsUpdate = true; // golpe seco a compás y vuelta lenta: respira
    const r0 = Math.max(0, Math.floor((s - 60) / 80)); for (let k = r0; k < r0 + 8; k++) { const a = k * 2.4 + 0.9, m = k * 80 + 56; this.marco(m, G); if (m > this.s0 + 20 && m < this.s1 - 20) G.multiply(H.makeRotationZ((k % 2 ? 1 : -1) * t * 0.5).setPosition(Math.sin(a) * 39, -Math.cos(a) * 39, 0)); else G.copy(NADA); this.rue.setMatrixAt(k % 8, G); } this.rue.instanceMatrix.needsUpdate = true;
    const d = Math.min(s + 360, this.s1); if (d > s + 20 && cerrado(this.lv, d)) { this.marco(d, G); this.luz.matrixAutoUpdate = true; this.luz.position.setFromMatrixPosition(G); this.luz.quaternion.setFromRotationMatrix(G); this.luz.visible = true; } else this.luz.position.y = -9000;
  }
  dispose() { for (const m of this.root.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); (m as any).dispose?.(); } this.root.removeFromParent(); }
}
const NADA = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -9000, 0), G = new THREE.Matrix4(), H = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(); void float;
