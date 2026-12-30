// La torre: un rascacielos de kilómetro y pico entre rayos. Se da la vuelta a su base, se entra por el vestíbulo, se sube por el hueco de la escalera y se sale al tejado roto justo cuando el fuste de arriba se parte: la fachada es la pista.
// Todo se coloca leyendo la curva. El fuste gira con `Curve.bisagra` (src/track/vuelca.ts), que solo depende del metro de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Taller } from '../render/caida.ts';
import type { Presta, Propio, Sitio } from '../render/propio.ts';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { mulberry } from '../render/geo.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts';
import { tormenta } from '../render/tormenta6.ts';
import { ventanas } from '../render/ventanas6.ts';
import { Anicos, Flor, alumbra, hondo } from '../render/flor6.ts';
type P3 = THREE.Vector3; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number }; type V = any;
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z), UP = v3(0, 1, 0), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const HORMIGON = 0x9aa6b8, OSCURO = 0x3c4656, ACERO = 0x7c8898, AMBAR = 0xffb648, NEGRO = 0x0a0d10;
type Raya = [THREE.BufferGeometry, readonly [number, number, number]]; const BLANCO = [2.1, 2.2, 2.1] as const, CLARO = [2.2, 1.55, 0.72] as const;
const MEDIA = 172, HUECO = 152; // medio lado de la base y radio libre por dentro
const sec = (lv: Level, n: string) => lv.sections.find((e) => e.name === n)!.s;
/** Eje de la torre: el centro de la vuelta que da la escalera. */
function eje(lv: Level, cu: Curve) { const a = sec(lv, 'La escalera') + 150, z = sec(lv, 'Silencio') - 170, o = new Float64Array(12), c = v3(); let n = 0; for (let s = a; s < z; s += 4) { cu.at(s, 0, 0, o as any, true); const l = Math.hypot(o[3]!, o[5]!); c.add(v3(o[0]! + (o[3]! / l) * 127, 0, o[2]! + (o[5]! / l) * 127)); n++; } return c.multiplyScalar(1 / n); }

/** Pared de cristal que revienta cuando la nave la cruza. */
interface Cristal { s: number; m: THREE.InstancedMesh; B: M4; D: Float32Array; visto: boolean }

const uRoto = shared(0);
class Torre {
  v: Taller; q: Presta; r = mulberry(617); C: P3; suelo: number; techo: number; s0: number; s1: number; private o = new Float64Array(12);
  constructor(v: Taller, q: Presta) { this.v = v; this.q = q; this.C = eje(v.lv, v.env.cu); this.s0 = v.lv.vuelca!.s0; this.s1 = v.lv.vuelca!.s1; this.techo = this.p(this.s0 - 60).y; this.suelo = this.p(sec(v.lv, 'La escalera')).y; }
  en(s: number, x = 0, y = 0, z = 0, alt = this.v.hy(s)): M4 { const o = this.o; this.v.env.cu.at(s, 0, alt, o as any, true); const F = v3(o[9], o[10], o[11]).normalize(), R = v3(-F.z, 0, F.x).normalize(), U = v3().crossVectors(R, F); return new THREE.Matrix4().makeBasis(R, U, F.negate()).setPosition(o[0]!, o[1]!, o[2]!).multiply(T(x, y, z)); }
  p(s: number, x = 0, y = 0) { return v3().setFromMatrixPosition(this.en(s, x, y)); }
  pz(slot: string, g: THREE.BufferGeometry, tint = 0xffffff, tile = 8, panel = 0): Pieza { return { slot, g: prep(g, this.r()), tint, tile, panel }; }
  monta(L: Pieza[], C: P3, o: { sombra?: boolean; poda?: boolean; con?: number; ya?: boolean } = {}) { const M = new THREE.Matrix4().setPosition(C), I = M.clone().invert(); for (const p of L) p.g.applyMatrix4(I); return this.v.gigante(L, M, { sombra: false, ...o }); }

  /** Azotea de la salida, con sus máquinas y sus claraboyas, y el edificio de oficinas que se cruza por dentro. */
  azotea() {
    const a = 0, z = sec(this.v.lv, 'El primer cristal') - 10, L: Pieza[] = [], r = this.r;
    for (let s = a - 60; s < z; s += 24) { const M = this.en(Math.max(0, s), 0, 0, Math.min(0, -s)), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M);
      for (const d of [-1, 1]) { L.push(this.pz('concrete', q(box(30, 3, 24.6, v3(d * 35, -3.4, -12))), HORMIGON, 9, 8), this.pz('concrete', q(box(2, 90, 24.6, v3(d * 50, -44, -12))), OSCURO, 12, 12)); if (r() < 0.7) { const k = r(), x = d * (26 + r() * 14); if (k < 0.4) { L.push(this.pz('metal_plate', q(box(9, 6, 13, v3(x, 1, -12))), ACERO, 5, 3)); for (const e of [-3, 3]) L.push(this.pz('steel', q(new THREE.CylinderGeometry(2.4, 2.4, 1.4, 14).translate(x, 4.6, -12 + e)), OSCURO, 4)); } else if (k < 0.7) L.push(this.pz('steel', q(new THREE.CylinderGeometry(0.2, 0.5, 34, 5).translate(x, 14, -12)), ACERO), this.pz('glow2', q(box(1.4, 1.4, 1.4, v3(x, 31, -12))))); else L.push(this.pz('concrete', q(box(12, 12, 10, v3(x, 4, -12))), HORMIGON, 7, 4), this.pz('glow2', q(box(0.4, 2.6, 5, v3(x - d * 6.2, 4, -12))))); } }
      L.push(this.pz('concrete', q(box(40, 2, 24.6, v3(0, -16, -12))), OSCURO, 9, 6)); for (let k = -1; k <= 1; k++) if (r() < 0.8) L.push(this.pz('fuego', q(box(7, 0.5, 1.2, v3(k * 12, -14.6, -12))))); }
    this.monta(L, this.p(z / 2));
  }
  /** La oficina: forjado de arriba, pilares, lámparas en fila y mesas; se entra y se sale rompiendo la fachada. */
  oficina() {
    const a = this.sa, z = a + 285, L: Pieza[] = [], r = this.r, alto = 17;
    for (let s = a; s < z; s += 15) { const M = this.en(s), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); L.push(this.pz('concrete', q(box(84, 3.4, 15.6, v3(0, alto + 1.7, -7.5))), HORMIGON, 9, 5), this.pz('concrete', q(box(84, 3, 15.6, v3(0, -6, -7.5))), OSCURO, 9, 5)); for (const x of [-12, 12]) L.push(this.pz('fuego', q(box(0.9, 0.35, 11, v3(x, alto - 0.3, -7.5)))));
      for (const d of [-1, 1]) { L.push(this.pz('metal_plate', q(box(0.8, alto + 6, 0.8, v3(d * 41, alto / 2 - 2, 0))), ACERO)); if (Math.round((s - a) / 15) % 3 === 0) L.push(this.pz('concrete', q(box(3.4, alto + 5, 3.4, v3(d * 22, alto / 2 - 2, 0))), HORMIGON, 5)); if (r() < 0.6) { const x = d * (27 + r() * 9); L.push(this.pz('metal_painted', q(box(5, 2.4, 2.6, v3(x, -3.2, -5))), 0xb08a5a, 4), this.pz('glow', q(box(2.2, 1.4, 0.2, v3(x, -1, -5))))); } } }
    // el resto del edificio, por arriba y por abajo: veinte pisos de fachada
    for (const s of [a + 4, z - 4]) { const M = this.en(s), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); for (let k = 0; k < 9; k++) { if (k < 3) L.push(this.pz('concrete', q(box(86, 15, 5, v3(0, 28 + k * 16, 0))), OSCURO, 10, 7), this.pz('steel', q(box(88, 1.2, 7, v3(0, 20 + k * 16, 0))), ACERO)); L.push(this.pz('concrete', q(box(86, 15, 5, v3(0, -17 - k * 16, 0))), OSCURO, 10, 7)); } }
    for (const d of [-1, 1]) { const M = this.en((a + z) / 2), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); for (let k = -9; k < 4; k++) if (k < -1 || k > 0) L.push(this.pz('concrete', q(box(5, 15, z - a, v3(d * 43, 12 + k * 16, 0))), OSCURO, 10, 7)); }
    this.monta(L, this.p((a + z) / 2));
  }
  get sa() { return sec(this.v.lv, 'El primer cristal') + 96; }

  /** La base: cuatro fachadas de 344 m, nueve metros de grueso, y por dentro el hueco con sus rellanos y el núcleo de ascensores. */
  base() {
    const { C, r } = this, pie = this.suelo - 210, alto = this.techo + 26, L: Pieza[] = [], paso = 21.5, n = 16, o = this.en(sec(this.v.lv, 'La escalera') - 200), R = v3().setFromMatrixColumn(o, 0), B = new THREE.Matrix4().makeBasis(R, UP, v3().crossVectors(R, UP)), q = (g: THREE.BufferGeometry) => g.applyMatrix4(B).translate(C.x, 0, C.z);
    for (let y = pie, j = 0; y < alto; y += paso, j++) for (let c = 0; c < 4; c++) { const G = new THREE.Matrix4().makeRotationY((c * Math.PI) / 2), w = (g: THREE.BufferGeometry) => q(g.applyMatrix4(G)); for (let i = 0; i < n; i++) { const x = -MEDIA + (i + 0.5) * paso; if (y > alto - 80 && r() < (y - alto + 80) / 95) continue; // arriba, mordida
          L.push(this.pz('concrete', w(box(paso - 3, paso - 4, 5, v3(x, y + paso / 2, MEDIA))), OSCURO, 11, 7), this.pz('metal_plate', w(box(2.6, paso, 11, v3(x - paso / 2, y + paso / 2, MEDIA))), ACERO, 7)); if (r() < 0.42) L.push(this.pz(r() < 0.6 ? 'fuego' : 'glow', w(box(paso * (0.3 + r() * 0.4), 1.4, 5.6, v3(x, y + 5 + r() * 9, MEDIA))))); } for (const x of [-4, 4]) if (y < alto - 60) L.push(this.pz('glow2', w(box(1.1, paso - 1, 1, v3(x * paso, y + paso / 2, MEDIA + 6)))));
      if (j % 2 === 0 && y < alto - 60) L.push(this.pz('steel', w(box(MEDIA * 2, 3, 12, v3(0, y, MEDIA))), HORMIGON, 9)); }
    // rellanos: anillos de balcones pegados a la fachada, y pasarelas al núcleo
    for (let y = this.suelo + 34, j = 0; y < this.techo - 24; y += 24, j++) for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.2832, g = (h: THREE.BufferGeometry) => q(h.rotateY(-a).translate(Math.cos(a) * HUECO, y, Math.sin(a) * HUECO)); L.push(this.pz('concrete', g(box(15, 1.6, 24.4, v3())), HORMIGON, 7, 4), this.pz('steel', g(box(0.4, 0.4, 24, v3(-7.3, 4, 0))), AMBAR)); if ((k * 7 + j * 3) % 5 === 0) L.push(this.pz('fuego', g(box(0.5, 0.7, 12, v3(-7.6, -0.6, 0))))); if ((k + j) % 4 === 0) L.push(this.pz('glow2', g(box(0.6, 6, 3.4, v3(7, 4, 0))))); }
    { const h = this.techo - pie - 6; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; L.push(this.pz('metal_plate', q(box(16, h, 16, v3(Math.cos(a) * 40, pie + h / 2, Math.sin(a) * 40), new THREE.Euler(0, -a, 0))), ACERO, 9, 6), this.pz(i % 2 ? 'glow' : 'fuego', q(box(1.2, h * 0.92, 1.2, v3(Math.cos(a) * 49.5, pie + h / 2, Math.sin(a) * 49.5))))); } for (let y = this.suelo + 34; y < this.techo; y += 48) L.push(this.pz('steel', q(new THREE.CylinderGeometry(52, 52, 4, 24).translate(0, y, 0)), HORMIGON, 8, 5)); }
    // suelo del vestíbulo, a lo hondo, y la boca de entrada
    L.push(this.pz('concrete', q(box(MEDIA * 2, 4, MEDIA * 2, v3(0, this.suelo - 18, 0))), OSCURO, 14, 9));
    this.monta(L, C.clone().setY((pie + alto) / 2));
  }
  /** Los otros haces de la base, que no se caen: escalones de la silueta. */
  hombros() { const { C } = this, L: Pieza[] = [], y0 = this.suelo - 200, M = this.en(this.s0 - 60), R = v3().setFromMatrixColumn(M, 0), F = v3().crossVectors(UP, R); for (const [x, z, h, w] of [[1.35, 0.4, 260, 150], [1.5, -0.6, 170, 130], [-1.75, 0.7, 120, 120]] as const) { const c = C.clone().addScaledVector(R, x * MEDIA).addScaledVector(F, z * MEDIA), H = this.techo + h - y0, B = new THREE.Matrix4().makeBasis(R, UP, v3().crossVectors(R, UP)).setPosition(c.x, y0, c.z); L.push(this.pz('concrete', box(w, H, w, v3(0, H / 2, 0)).applyMatrix4(B), OSCURO, 12, 9)); for (let i = -3; i <= 3; i++) for (const d of [-1, 1]) L.push(this.pz('metal_plate', box(3, H, 3, v3((i * w) / 6.4, H / 2, (d * w) / 2)).applyMatrix4(B), ACERO), this.pz('metal_plate', box(3, H, 3, v3((d * w) / 2, H / 2, (i * w) / 6.4)).applyMatrix4(B), ACERO)); for (let y = 60; y <= H; y += 60) L.push(this.pz(y % 120 ? 'steel' : 'glow2', box(w + 5, y % 120 ? 3 : 1.4, w + 5, v3(0, y, 0)).applyMatrix4(B), HORMIGON)); } this.monta(L, C.clone().setY(this.techo)); }

  /** El fuste: 920 m de rascacielos que se parten por la bisagra. Su cara de arriba es la pista: las ventanas son los huecos. */
  fuste: THREE.Mesh | null = null; flor: Flor | null = null; anicos: Anicos | null = null; private F0 = new THREE.Matrix4();
  caido() {
    const { v, s0, s1, r } = this, M = this.en(s0 + 30, 0, 0, 30), l = s1 - s0, y0 = v.hy(s0 + 30), W = 33, H = 58, L: Pieza[] = [], B: Raya[] = [], g = (s: number) => -(s - s0);
    for (const b of v.lv.blocks) if (b.propio && b.role === 'floor') { const w = b.x1 - b.x0, d = b.s1 - b.s0, z = g((b.s0 + b.s1) / 2), y = b.y0 - y0, x = (b.x0 + b.x1) / 2; L.push(this.pz('concrete', box(w, 1.6, d, v3(x, y - 0.8, z)), 0xc4ccd6, 9, 6)); for (const e of [b.x0, b.x1]) L.push(this.pz('steel', box(0.5, 2.6, d, v3(e, y - 1.35, z)), ACERO)); }
    for (const b of v.lv.blocks) if (b.propio && b.role === 'floor') for (let s = b.s0; s < b.s1 - 1; s += 10) for (let x = Math.round((b.x0 + 3) / 6) * 6; x < b.x1 - 1.5; x += 6) if (x > b.x0 + 2 && x < b.x1 - 2) L.push(this.pz('steel', box(4.7, 0.12, 8.3, v3(x, b.y0 - y0 + 0.03, g(s + 5))), r() < 0.5 ? 0xb9c4bf : 0xcfd6cc, 9));
    // el fuego de dentro asoma por las juntas de los paños, cada vez más hacia la punta
    for (const b of v.lv.blocks) if (b.propio && b.role === 'floor') for (let s = b.s0 + 5; s < b.s1 - 1; s += 10) for (let x = Math.round((b.x0 + 3) / 6) * 6; x < b.x1 - 4; x += 6) if (r() < 0.06 + 0.24 * sm(s0 + 200, s0 + 700, s)) { const c = r() < 0.5; L.push(this.pz('fuego', c ? box(0.1, 0.12, 3 + r() * 4, v3(x + 3, b.y0 - y0 + 0.02, g(s))) : box(1.6 + r() * 2.4, 0.12, 0.1, v3(x, b.y0 - y0 + 0.02, g(s + 5))))); }
    for (const d of [-1, 1]) for (let z = 0; z < l; z += 60) L.push(this.pz('glow', box(0.28, 0.4, 59, v3(d * 17.2, 0.2, -z - 30))), this.pz('glow', box(1.2, 1.2, 34, v3(d * (W + 0.8), -6, -z - 30))));
    const G: THREE.BufferGeometry[] = [], S: THREE.BufferGeometry[] = []; for (const b of v.lv.blocks) if (b.propio && b.role === 'floor') for (let s = b.s0; s < b.s1 - 1; s += 10) for (let x = Math.round((b.x0 + 3) / 6) * 6; x < b.x1 - 1.5; x += 6) if (x > b.x0 + 2) S.push(new THREE.PlaneGeometry(5.2, 9).rotateX(-Math.PI / 2).translate(x, b.y0 - y0 + 0.13, g(s + 5)));
    // cada hueco, por dentro: la calle a lo hondo, y alrededor un marco blanco de medio metro que lo dibuja desde lejos
    const hay = (s: number, x: number) => v.lv.blocks.some((b) => b.propio && b.role === 'floor' && s > b.s0 && s < b.s1 && x > b.x0 && x < b.x1);
    for (let s = s0; s < s1; s += 20) for (let k = -2; k <= 2; k++) { const x = k * 6, z = g(s + 10), vacio = !hay(s + 10, x); if (!vacio) continue; G.push(box(6.2, 1, 20.2, v3(x, -17, z))); if (Math.abs(k) === 2) G.push(box(0.6, 16, 20.2, v3(x * 1.26, -9, z)));
      for (const d of [-1, 1]) { if (hay(s + 10, x + d * 6)) { B.push([box(0.5, 0.3, 20, v3(x + d * 3.2, 0.06, z)), BLANCO]); G.push(box(0.6, 16, 20, v3(x + d * 2.9, -9, z))); } if (hay(s + 10 + d * 20, x)) { B.push([box(6.9, 0.3, 0.5, v3(x, 0.06, z - d * 10.2)), BLANCO]); G.push(box(6.4, 16, 0.6, v3(x, -9, z - d * 9.9))); } } }
    // las bandas de fuera: nervios, paños oscuros y ventanas con luz; a ras, para que la pista mande
    for (let z = 0, j = 0; z < l; z += 10, j++) for (const d of [-1, 1]) { L.push(this.pz('metal_plate', box(W - 17.5, 1.4, 2, v3(d * (W + 17.5) / 2, 0.3, -z)), ACERO, 5)); for (const x of [20.4, 25.4, 30.4]) { const luz = r() < 0.2; L.push(this.pz(luz ? 'fuego' : 'metal_painted', box(4, 0.6, 7.6, v3(d * x, -0.9, -z - 5)), luz ? 0xffffff : 0x1a2430, 5)); } if (j % 3 === 0) L.push(this.pz('steel', box(1.8, 3.4, 30, v3(d * W, 1, -z - 15)), HORMIGON, 6)); }
    for (let z = 0, j = 0; z < l; z += 30, j++) { for (const d of [-1, 1]) { L.push(this.pz('concrete', box(2, H - 4, 29, v3(d * W, -H / 2 - 1, -z - 15)), OSCURO, 11, 8), this.pz('metal_plate', box(4, H, 2.6, v3(d * W, -H / 2, -z)), ACERO)); if (j % 2) L.push(this.pz('glow', box(0.8, H * 0.8, 0.8, v3(d * (W + 2.1), -H / 2, -z)))); } L.push(this.pz('concrete', box(W * 2, 2, 29.4, v3(0, -H, -z - 15)), OSCURO, 11, 8), this.pz('concrete', box(W * 2, H - 20, 1.5, v3(0, -H / 2 - 9, -z)), OSCURO, 9)); }
    // dos aristas encendidas de arriba abajo y anillos de luz cada 150 m: en pie, se ve desde la salida
    for (const d of [-1, 1]) L.push(this.pz('glow2', box(1.6, 1.6, l, v3(d * (W + 1.4), -13, -l / 2)))); for (let z = 150; z < l; z += 150) for (const d of [-1, 1]) L.push(this.pz('glow', box(15, 0.8, 2.4, v3(d * 25.6, 0.9, -z))));
    // el arranque, hecho trizas: hierros y forjados que asoman por la rotura
    for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * W * 2, y = -3 - r() * (H - 4), a = v3(x, y, 0), b = a.clone().add(v3((r() - 0.5) * 12, (r() - 0.5) * 12, 8 + r() * 24)); if (b.y > -5) b.y = -5 - r() * 6; L.push(this.pz(i % 3 ? 'rust' : 'concrete', beam(a, b, i % 3 ? 0.6 : 4 + r() * 4, i % 3 ? 0.6 : 1.4), i % 3 ? 0x8a5a40 : HORMIGON, 5)); }
    // la corona: aletas y agujas a los lados de la punta, sin tapar la salida
    for (const d of [-1, 1]) { for (const [x, y, k] of [[W - 3, -6, 95], [W - 10, -24, 60], [12, -40, 120]] as const) L.push(this.pz('steel', beam(v3(d * x, y, -l + 10), v3(d * x * 0.9, y - 6, -l - k), 2.6), ACERO), this.pz('glow2', box(3, 3, 3, v3(d * x * 0.9, y - 6, -l - k)))); for (let k = 0; k < 5; k++) L.push(this.pz('concrete', box(3, 10 - k, 16, v3(d * (W + 1), 4 - k * 0.6, -l + 90 - k * 18)), HORMIGON, 6)); }
    this.F0.copy(M); this.fuste = this.v.gigante(L, M, { sombra: false, poda: false }); if (this.fuste) { this.fuste.name = 'fuste'; this.fuste.frustumCulled = false; const k = this.rayas(B, 'marcos'); k.matrixAutoUpdate = false; this.fuste.add(k); const c = (v.env as any).mats.cache; for (const [h, mt, n] of [[G, hondo(c), 'hondo'], [S, alumbra(c), 'alumbra']] as const) { const e = new THREE.Mesh(mergeGeometries(h, false)!, mt); e.name = n; e.frustumCulled = false; e.castShadow = e.receiveShadow = false; e.matrixAutoUpdate = false; this.fuste.add(e); } this.flor = new Flor((v.env as any).mats.cache); this.fuste.add(this.flor.root); this.anicos = new Anicos((v.env as any).mats.cache); v.root.add(this.anicos.malla); }
  }
  /** Rayas pintadas que alumbran, de color propio: los marcos de los huecos y los bordes anchos de «Lo que queda». */
  private rayas(B: Raya[], n: string) {
    const c = (this.v.env as any).mats.cache as Map<string, THREE.Material>, k = 'w6l3|rayas'; let m = c.get(k); if (!m) { m = new THREE.MeshBasicNodeMaterial(); m.name = k; (m as any).colorNode = (TSL as any).attribute('aTono', 'vec3'); c.set(k, m); }
    const g = mergeGeometries(B.map(([q, t]) => { const h = q.index ? q.toNonIndexed() : q, a = new Float32Array(h.attributes.position!.count * 3); for (let i = 0; i < a.length; i += 3) a.set(t, i); h.deleteAttribute('uv'); h.deleteAttribute('normal'); for (const x of Object.keys(h.attributes)) if (x !== 'position') h.deleteAttribute(x); h.setAttribute('aTono', new THREE.BufferAttribute(a, 3)); return h; }), false)!; const o = new THREE.Mesh(g, m); o.name = n; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; return o;
  }
  /** «Lo que queda»: el canto de cada losa quieta, en ámbar claro y a sesenta centímetros de ancho. */
  bordes() {
    const a = sec(this.v.lv, 'Lo que queda'), z = sec(this.v.lv, 'Don Apagón'), B: Raya[] = []; for (const b of this.v.lv.blocks) { if (b.role !== 'floor' || b.motion || b.trigger || b.atajo || b.s0 < a - 1 || b.s1 > z + 1) continue; const otra = (s: number, x: number) => this.v.lv.blocks.some((k) => k !== b && k.role === 'floor' && !k.motion && !k.trigger && Math.abs(k.y0 - b.y0) < 0.5 && s > k.s0 && s < k.s1 && x > k.x0 && x < k.x1);
      for (let s = b.s0; s < b.s1 - 0.5; s += 10) { const l = Math.min(10, b.s1 - s); for (const [x, d] of [[b.x0, 1], [b.x1, -1]] as const) if (!otra(s + l / 2, x - d)) B.push([box(0.6, 0.14, l + 0.1, v3(x + d * 0.3, 0.02, -l / 2)).applyMatrix4(this.en(s, 0, 0, 0, b.y0)), CLARO]); }
      for (const [s, d] of [[b.s0, 1], [b.s1, -1]] as const) for (let x = b.x0 + 3; x < b.x1; x += 6) if (!otra(s - d, x)) B.push([box(6, 0.14, 0.6, v3(x, 0.02, -d * 0.3)).applyMatrix4(this.en(s, 0, 0, 0, b.y0)), CLARO]); }
    if (B.length) this.v.root.add(this.rayas(B, 'bordes'));
  }
  /** Los rascacielos entre los que cae: sus plantas suben a los lados mientras la fachada baja. Y cascotes que caen más despacio que ella. */
  vecinos() {
    const L: Pieza[] = [], r = this.r; for (const [u, d, w, h] of [[150, -1, 50, 560], [240, 1, 54, 640], [360, -1, 46, 600], [470, 1, 44, 470], [570, -1, 58, 430], [700, 1, 50, 290], [830, -1, 44, 170]] as const) { const M = this.v.marco(this.s0 + u, d * (46 + w / 2), 0), H = h + 420, y0 = -420, q = (g: THREE.BufferGeometry) => g.applyMatrix4(M);
      L.push(this.pz('concrete', q(box(w, H, w, v3(0, y0 + H / 2, 0))), OSCURO, 12, 6)); for (let i = -2; i <= 2; i++) L.push(this.pz('metal_plate', q(box(2, H, 2, v3(-d * w / 2, y0 + H / 2, (i * w) / 4.4))), ACERO), this.pz('metal_plate', q(box(2, H, 2, v3((i * w) / 4.4, y0 + H / 2, w / 2))), ACERO)); for (let y = y0 + 150; y < h; y += 17) { L.push(this.pz('steel', q(box(w + 3, 1.6, w + 3, v3(0, y, 0))), HORMIGON)); for (let i = -2; i < 2; i++) { if (r() < 0.45) L.push(this.pz(r() < 0.4 ? 'fuego' : 'glow', q(box(0.6, 1.5, w / 8, v3((-d * w) / 2 - d * 0.3, y + 6, ((i + 0.5) * w) / 4.4))))); if (r() < 0.4) L.push(this.pz(r() < 0.4 ? 'fuego' : 'glow', q(box(w / 8, 1.5, 0.6, v3(((i + 0.5) * w) / 4.4, y + 6, w / 2 + 0.3))))); } }
      L.push(this.pz('steel', q(beam(v3(0, h, 0), v3(0, h + 50, 0), 1.4)), ACERO), this.pz('glow2', q(box(2.6, 2.6, 2.6, v3(0, h + 50, 0))))); } this.monta(L, this.p(this.s0 + 500));
    const n = 170, g = prep(new THREE.BoxGeometry(1, 0.5, 0.8), 0.5); (this.v as any).skin(g, 'concrete', 4, HORMIGON, 0); const m = new THREE.InstancedMesh(g, this.v.surface(), n); m.name = 'cascotes'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.visible = false; this.v.root.add(m); this.casc = m; for (let k = 0; k < n; k++) this.K.push((r() < 0.5 ? -1 : 1) * (18 + r() ** 1.5 * 44), r() * 190, r() * 420, 0.6 + r() ** 3 * 6, r() * 6.28, 0.5 + r() * 0.8);
  }
  private casc: THREE.InstancedMesh | null = null; private K: number[] = [];
  /** El edificio donde se cae al salir: una azotea redonda con lo que queda de su cúpula a los dos lados. Por delante y por arriba, nada: ahí se abre la ciudad. */
  cupula() {
    const s = this.sc + 80, M = this.en(s), R = 88, r = this.r, L: Pieza[] = [], P = (a: number, b: number) => v3(Math.sin(a) * Math.cos(b) * R, Math.cos(a) * R * 0.92 - 14, Math.sin(a) * Math.sin(b) * R).applyMatrix4(M);
    for (let i = 6; i < 9; i++) for (let k = 0; k < 28; k++) { const frente = Math.abs(Math.sin((k / 28) * 6.2832)); if (frente < 0.45 || r() < 0.2 * (8 - i)) continue; const a = 0.1 + (i / 9) * 1.5, a2 = 0.1 + ((i + 1) / 9) * 1.5, b = ((k + (i % 2) / 2) / 28) * 6.2832, b2 = ((k + (i % 2 ? 1 : 0) + ((i + 1) % 2) / 2 - (i % 2 ? 0.5 : 0)) / 28) * 6.2832; L.push(this.pz('steel', beam(P(a, b), P(a2, b), 1), HORMIGON), this.pz('steel', beam(P(a, b), P(a, b + 6.2832 / 28), 0.8), HORMIGON)); if ((k + i) % 3 === 0) L.push(this.pz('steel', beam(P(a, b), P(a2, b2 + 0.11), 0.5), ACERO)); if ((k * 5 + i) % 9 === 0) L.push(this.pz('fuego', box(1.6, 1.6, 1.6, P(a, b)))); }
    const N = this.v.marco(s, 0, -22), w = (g: THREE.BufferGeometry) => g.applyMatrix4(N); L.push(this.pz('concrete', w(new THREE.CylinderGeometry(R + 6, R + 10, 22, 40).translate(0, -8, 0)), HORMIGON, 10, 6)); for (let k = 0; k < 6; k++) L.push(this.pz('concrete', w(new THREE.CylinderGeometry(R - 4, R - 4, 34, 32).translate(0, -40 - k * 40, 0)), OSCURO, 12, 8), this.pz(k % 2 ? 'glow' : 'glow2', w(new THREE.CylinderGeometry(R + 1, R + 1, 1.4, 40, 1, true).translate(0, -20 - k * 40, 0)), 0xffffff));
    this.monta(L, this.p(s));
  }
  get sc() { return this.s1 + 46; }
  /** Restos de la punta a los dos lados de «Lo que queda»: plantas enteras colgando de sus hierros, y fuego. */
  restos() {
    const a = sec(this.v.lv, 'Lo que queda') + 30, z = sec(this.v.lv, 'Don Apagón') - 60, r = this.r; let d = 1; for (let s = a; s < z; s += 46) { d = -d; const M = this.v.marco(s, d * (42 + r() * 16), -26 + r() * 20, 0, (r() - 0.5) * 0.7), G = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.7, 0, d * (0.15 + r() * 0.5))), L: Pieza[] = [], q = (g: THREE.BufferGeometry) => g.applyMatrix4(G).applyMatrix4(M); const n = 3 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) { L.push(this.pz('concrete', q(box(34 - r() * 8, 1.8, 30 - r() * 8, v3((r() - 0.5) * 5, k * 9, (r() - 0.5) * 5))), HORMIGON, 8, 5)); for (const x of [-12, 0, 12]) for (const e of [-10, 10]) if (r() < 0.8) L.push(this.pz('metal_plate', q(box(1.2, 9, 1.2, v3(x, k * 9 + 4.5, e))), ACERO)); if (r() < 0.7) L.push(this.pz('fuego', q(box(8, 1.2, 0.8, v3((r() - 0.5) * 16, k * 9 + 3, (r() - 0.5) * 20))))); }
      for (let k = 0; k < 9; k++) { const p = v3((r() - 0.5) * 30, n * 9 - 8, (r() - 0.5) * 26); L.push(this.pz('rust', q(beam(p, p.clone().add(v3((r() - 0.5) * 12, 8 + r() * 14, (r() - 0.5) * 12)), 0.5)), 0x8a5a40)); } this.monta(L, this.v.lv ? v3().setFromMatrixPosition(M) : UP); }
  }

  /** La avenida del duelo: rascacielos vencidos a los dos lados, partidos por la mitad y ardiendo por la rotura. Ninguno cruza por encima: ahí va el caudillo. */
  vencidos() {
    const a = sec(this.v.lv, 'Don Apagón') + 260, z = this.v.lv.length - 420, r = this.r; let d = -1; for (let s = a, i = 0; s < z; s += 430 + r() * 90, i++) { d = -d; const w = 48 + r() * 16, h = 230 + r() * 120, M = this.v.marco(s, d * (118 + w / 2), -190).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.35, r(), d * (0.2 + r() * 0.16)))), L: Pieza[] = [], q = (g: THREE.BufferGeometry) => g.applyMatrix4(M);
      L.push(this.pz('concrete', q(box(w, h, w, v3(0, h / 2, 0))), OSCURO, 12, 6)); for (const e of [-1, 1]) for (let k = -2; k <= 2; k++) L.push(this.pz('metal_plate', q(box(2.2, h, 2.2, v3((k * w) / 4.2, h / 2, (e * w) / 2))), ACERO), this.pz('metal_plate', q(box(2.2, h, 2.2, v3((e * w) / 2, h / 2, (k * w) / 4.2))), ACERO));
      for (let y = 70; y < h; y += 15) { L.push(this.pz('steel', q(box(w + 3, 1.2, w + 3, v3(0, y, 0))), HORMIGON)); if (r() < 0.6) L.push(this.pz(r() < 0.35 ? 'glow2' : 'glow', q(box(w * (0.2 + r() * 0.5), 1.4, w + 1.6, v3((r() - 0.5) * w * 0.3, y + 6, 0))))); }
      for (let k = 0; k < 7; k++) { const x = (r() - 0.5) * w, e = (r() - 0.5) * w; L.push(this.pz('concrete', q(box(8 + r() * 12, 14 + r() * 26, 8 + r() * 12, v3(x, h + 6, e))), HORMIGON, 7, 4), this.pz('rust', q(beam(v3(x, h, e), v3(x + (r() - 0.5) * 24, h + 22 + r() * 26, e + (r() - 0.5) * 24), 0.9)), 0x8a5a40)); } for (let k = 0; k < 4; k++) L.push(this.pz('fuego', q(box(5 + r() * 8, 2, 5 + r() * 8, v3((r() - 0.5) * w * 0.8, h + 1.5, (r() - 0.5) * w * 0.8)))));
      this.v.gigante((L.forEach((p) => p.g.applyMatrix4(new THREE.Matrix4().copy(this.v.marco(s)).invert())), L), this.v.marco(s), { sombra: false }); this.v.bruma(v3(0, h, 0).applyMatrix4(M), 170, 120, 0.5); }
  }

  // --- cristales
  V: Cristal[] = []; private luz = shared(1);
  private vidrio(): THREE.Material { const mats = (this.v.env as any).mats, c = mats.cache as Map<string, THREE.Material>, k = 'w6l3|vidrio', h = c.get(k); if (h) return h; const { uv, vec3, abs, max, min, pow, cos, fract, positionWorld, cameraPosition, normalize, sin, float, instanceIndex, varying, Fn, Discard } = TSL as any, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.name = k; // cada paño, con su inclinación: refleja un trozo distinto de la tormenta; unos pocos, encendidos por dentro. Roto, se parte en picos
    const az: V = varying(fract(sin(float(instanceIndex).mul(12.9898)).mul(43758.5453))), P: V = positionWorld;
    m.colorNode = Fn(() => { const a: V = uv().sub(0.5).toVar(), g: V = az.mul(6.28), pico: V = min(min(a.x.mul(cos(g)).add(a.y.mul(sin(g))).add(0.26), a.x.mul(cos(g.add(2.2))).add(a.y.mul(sin(g.add(2.2)))).add(0.33)), a.x.mul(cos(g.add(4))).add(a.y.mul(sin(g.add(4)))).add(0.28)), marco: V = float(0.5).sub(max(abs(a.x), abs(a.y))), d: V = marco.mul(float(uRoto).oneMinus()).add(min(pico, marco).mul(uRoto)).toVar(); Discard(d.lessThan(0));
      const filo: V = d.div(0.035).clamp(0, 1).oneMinus().toVar(), I: V = normalize(P.sub(cameraPosition)), nube: V = pow(sin(I.y.mul(9).add(I.x.mul(5)).add(az.mul(2.4)).add(P.y.mul(0.03))).mul(0.5).add(0.5), 5), tajo: V = pow(sin(P.x.add(P.z).mul(0.07).add(P.y.mul(0.11)).add(az.mul(0.7))).mul(0.5).add(0.5), 14);
      return vec3(0.012, 0.022, 0.022).add(vec3(0.16, 0.24, 0.14).mul(nube)).add(vec3(0.42, 0.55, 0.5).mul(tajo).mul(0.6)).add(vec3(0.9, 0.42, 0.12).mul(az.greaterThan(0.93).select(float(0.35), float(0)))).add(vec3(0.42, 0.72, 0.68).mul(filo).mul(float(uRoto).mul(0.9).add(0.5))).mul(float(this.luz)); })(); c.set(k, m); return m; }
  cristal(s: number, w: number, h: number, nx: number, ny: number, y = -3, ds = 0) {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(w / nx, h / ny), this.vidrio(), nx * ny), D = new Float32Array(nx * ny * 6), r = this.r, B = this.en(s, 0, 0, -ds); m.name = 'cristal'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.matrix.copy(B); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D.set([((i + 0.5) / nx - 0.5) * w, y + ((j + 0.5) / ny) * h, r() - 0.5, r() - 0.5, r(), r() * 6.28], (j * nx + i) * 6); this.v.root.add(m); const c = { s: s + ds, m, B, D, visto: false }; this.V.push(c); this.rompe(c, 0); return c;
  }
  private Q = new THREE.Quaternion(); private a = v3(); private e = v3(); private uno = v3(1, 1, 1); private M = new THREE.Matrix4();
  /** `u`, metros desde que la nave lo cruza: los trozos salen con ella, se abren y se quedan atrás. */
  private rompe(c: Cristal, u: number) { const { D, m } = c, t = u / 80; for (let i = 0; i < m.count; i++) { const [x, y, a, b, k, g] = [D[i * 6]!, D[i * 6 + 1]!, D[i * 6 + 2]!, D[i * 6 + 3]!, D[i * 6 + 4]!, D[i * 6 + 5]!], d = Math.hypot(x, y - 3), cerca = Math.exp(-d * 0.035), q = u > 0 ? 1 - Math.exp(-t * 1.6) : 0; this.a.set(x + (x * 0.5 + a * 30 + (x < 0 ? -46 : 46)) * q * (0.4 + cerca), y + ((y - 2) * 0.4 + b * 24 + 8 * cerca) * q - 16 * t * t, -(70 * cerca + 26 * k) * q * 1.5); this.Q.setFromAxisAngle(this.e.set(Math.cos(g), Math.sin(g), a).normalize(), u > 0 ? t * (3 + k * 7) : 0); m.setMatrixAt(i, this.M.compose(this.a, this.Q, this.uno.setScalar(Math.max(1e-4, 1 - sm(0.12 + k * 0.12, 0.34 + k * 0.16, t))))); } m.instanceMatrix.needsUpdate = true; }

  // --- el rayo que la parte
  rayo: THREE.Mesh | null = null; private uR = shared(0);
  chispa() {
    const r = this.r, P: number[] = [], I: number[] = [], tira = (a: P3, b: P3, w: number, n: number, sal: number) => { const d = b.clone().sub(a), pts: P3[] = []; for (let i = 0; i <= n; i++) pts.push(a.clone().addScaledVector(d, i / n).add(v3((r() - 0.5) * sal, 0, (r() - 0.5) * sal * 0.4))); for (let i = 0; i < n; i++) { const p = pts[i]!, q = pts[i + 1]!, k = P.length / 3, g = w * (1 - (i / n) * 0.4); P.push(p.x - g, p.y, p.z, p.x + g, p.y, p.z, q.x - g, q.y, q.z, q.x + g, q.y, q.z); I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } return pts; };
    const c = tira(v3(0, 0, 0), v3(90, 900, -60), 3.4, 26, 70); for (let i = 0; i < 7; i++) { const p = c[3 + i * 3]!; tira(p, p.clone().add(v3((r() - 0.5) * 340, -60 - r() * 160, (r() - 0.5) * 120)), 1.5, 8, 44); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.name = 'w6l3|rayo'; m.fog = false; m.colorNode = (TSL as any).vec3(5, 7, 11).mul(this.uR); const o = new THREE.Mesh(g, m); o.name = 'rayo de la torre'; o.frustumCulled = false; o.position.copy(this.p(this.s0 - 10)); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(this.v.marco(this.s0 - 10))); this.v.root.add(o); this.rayo = o;
  }

  private M2 = new THREE.Matrix4(); private f = v3(); private antes = 0; private hecho = -1; private ruido = 0;
  cielo: ReturnType<typeof tormenta> | null = null;
  mueve(s: number, cam: P3) {
    const { s0, s1, q } = this, cu = this.v.env.cu, G = this.M, atras = s < this.antes - 5 || s > this.antes + 200; if (atras) this.hecho = -1; const cruza = (m: number) => !atras && this.antes < m && s >= m;
    cu.monta(s); if (this.fuste) { cu.bisagra!.matriz(G); this.fuste.matrix.multiplyMatrices(G, this.F0); this.fuste.matrixWorldNeedsUpdate = true; this.fuste.visible = s < s1 + 700; }
    uRoto.value = this.V.some((c) => s > c.s && s - c.s < 60) ? 1 : 0; for (const c of this.V) { const u = s - c.s; c.m.visible = u > -1400 && u < 60; if (c.m.visible && (u > 0 || c.visto)) { this.rompe(c, Math.max(0, u)); c.visto = u > 0; } if (cruza(c.s)) { q.suena('shatter', 0, 5); q.suena('shatter', 0.4, 20); q.empuja(3); q.tiembla(0.5); } }
    { const m = this.casc!; m.visible = s > s0 - 60 && s < s1 - 60; if (m.visible) { m.matrix.copy(this.fuste!.matrix); m.matrixWorldNeedsUpdate = true; for (let i = 0; i < m.count; i++) { const [x, y, z, e, g, k] = [0, 1, 2, 3, 4, 5].map((j) => this.K[i * 6 + j]!) as [number, number, number, number, number, number], Z = s - s0 - 10 + ((((z - (s - s0) * 0.35) % 420) + 420) % 420); this.a.set(x, ((y + (s - s0) * 0.85 * k) % 190) - 70, -Z); this.Q.setFromAxisAngle(this.e.set(Math.cos(g), 0.4, Math.sin(g)).normalize(), g + s * 0.03 * k); m.setMatrixAt(i, this.M2.compose(this.a, this.Q, this.f.set(e, e, e))); } m.instanceMatrix.needsUpdate = true; } }
    // tres descargas: la que la parte, otra al pisarla y la última cuando se clava
    let f = 0; for (const [m, k] of [[s0 - 400, 1], [s0 - 20, 0.7], [s1 - 120, 0.8]] as const) { const u = s - m; if (u > 0 && u < 46) f = Math.max(f, k * (1 - u / 46) * (Math.sin(u * 0.9) > -0.4 ? 1 : 0.2)); if (cruza(m)) { q.suena('thunder', 0, 120); q.tiembla(0.9); } } this.uR.value = f; if (this.rayo) this.rayo.visible = f > 0;
    if (this.cielo?.(cam, sm(s0 - 480, s0 - 220, s) * (1 - sm(s1 + 200, s1 + 420, s)), q.estado()?.t ?? 0)) q.suena('thunder', 0, 900);
    // cruje mientras cae y retumba al clavarse
    if (s > s0 - 330 && s < s1 - 130) { q.tiembla(0.05 + 0.07 * sm(s0 - 330, s0 + 300, s)); const now = q.estado()?.t ?? 0; if (Math.abs(now - this.ruido) > 0.7) { this.ruido = now; q.suena('boom', Math.sin(now * 3) * 0.7, 60 + 50 * Math.abs(Math.sin(now * 5))); } } if (cruza(s1 - 130)) { q.suena('boom', 0, 10); q.tiembla(1.4); q.empuja(5); }
    this.flor?.mueve(s - s0, q.estado()?.t ?? 0, f); this.anicos?.mueve(s - s1, q.estado()?.t ?? 0);
    this.antes = s;
  }
}
const monta: Propio = (v, q) => {
  const t = new Torre(v, q); t.azotea(); t.oficina(); t.base(); t.hombros(); t.caido(); t.vecinos(); t.cupula(); t.restos(); t.vencidos(); t.chispa(); t.bordes(); const pon = ventanas(v, 0.25, 1); for (const L of (v.env as any).lods as { l: number[]; r: number[] }[]) { L.l = L.l.map((d) => 40 + (d - 40) * 0.32); L.r = L.r.map((d) => (d > 60 ? Math.min(d * 0.5, 80) : d)); } /* con la niebla y la lluvia, la torre ligera basta a menos de la mitad de distancia */
  q.remate({ at: t.s0 + 600, dentro: 325, aviso: 330, voz: 'metal', cristal: 'ceniza', cuanto: 0.45, sombra: 0.5, tinte: [1.18, 0.9, 0.7], dentroLuz: 0.95, luz: 0.5, foto: 0.6 }); { const m = t.en(t.s0 + 30), f = v3().setFromMatrixColumn(m, 2).negate().setY(0).normalize(); t.cielo = tormenta(v, f); }
  t.cristal(t.sa + 6, 82, 26, 24, 8); t.cristal(t.sa + 278, 82, 22, 24, 7); { const s = sec(v.lv, 'El vestíbulo') + 190; t.cristal(s, 120, 66, 26, 15, -8); }
  for (const [s, x, y, w, h] of [[t.s0 + 20, 0, -60, 420, 200], [t.s0 - 200, 0, -20, 300, 60], [t.s1 + 60, -90, -60, 420, 160], [t.s1 + 60, 90, -60, 420, 160]] as const) v.bruma(t.p(s, x, y), w, h, s > t.s1 ? 0.22 : 0.6);
  return { mueve: (s, _seg, cam) => { pon(); t.mueve(s, cam); } };
};
export default monta;
export const sitio: Sitio = {
  sin: ['vistas', 'mega'],
  look: { sun: [-0.5, 0.62, 0.6], sunCol: 0xd2f0d8, sunI: 3.2, fog: 0x2a3630, fogSun: 0x8c9a58, fogD: 0.0011, zenith: 0x0c1412, line: 0xffc060, accent: 0xa8f0dc, inlay: 0xffb648, skyGain: 0.1, shadow: [0.92, 1.05, 0.98], light: [1.04, 1.03, 0.92], acts: [{ at: 0 }, { at: 0.24, fog: 0x2c3228, fogSun: 0xb0883c }, { at: 0.34, fog: 0x26332e, fogSun: 0x8fa070, fogD: 0.0008 }, { at: 0.55, fog: 0x2c302a, fogSun: 0xb07838 }, { at: 1, fog: 0x222e2a, fogSun: 0x8a9850 }] },
  estorba: (lv, cu) => {
    const B: { p: P3; r: number }[] = [], o = new Float64Array(12), pon = (s: number, r: number, y = 0) => { cu.at(s, 0, y, o as any, true); B.push({ p: v3(o[0], o[1], o[2]), r }); }, C = eje(lv, cu), { s0, s1 } = lv.vuelca!; cu.at(s0, 0, 0, o as any, true); const y = o[1]!, x0 = o[0]!, z0 = o[2]!; const fx = o[9]!, fz = o[11]!;
    for (let h = -300; h <= 60; h += 120) B.push({ p: v3(C.x, y + h, C.z), r: 290 }); for (let h = 0; h < 960; h += 70) B.push({ p: v3(x0 + fx * 30, y + h, z0 + fz * 30), r: 90 });
    for (let s = s0; s < s1; s += 60) { pon(s, 74); pon(s, 74, -80); } // y el abanico que barre al caer
    for (let a = 0.15; a < 1.5; a += 0.22) for (let d = 160; d < 960; d += 110) B.push({ p: v3(x0 + fx * d * Math.cos(a), y + d * Math.sin(a), z0 + fz * d * Math.cos(a)), r: 62 });
    for (let s = sec(lv, 'Don Apagón') + 260, d = 1; s < lv.length - 420; s += 475, d = -d) for (const h of [-90, 0, 80]) { cu.at(s, d * 135, h, o as any, true); B.push({ p: v3(o[0], o[1], o[2]), r: 60 }); }
    const a = sec(lv, 'El primer cristal') + 100; for (let s = a; s < a + 300; s += 60) for (const h of [-120, -50, 20, 90]) pon(s, 64, h); for (const h of [0, -80, -160, -240]) pon(s1 + 126, 110, h); return B;
  },
};
