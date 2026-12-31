// La otra grúa grande (w2l2): un brazo de celosía de 400 m, tieso hacia el cielo, que se queda sin cables y cae a lo largo de la pista. La nave corre por dentro.
// Todo va por el metro de la nave (`x`, contado desde el golpe). El brazo son diez tramos en cadena, sin fondo: cada uno añade su giro al anterior, y así se dobla al caer y el golpe lo recorre desde el pie hasta la punta.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { BRAZO } from '../levels/nuevos/w2l2.ts';
import type { Taller } from './caida.ts';
import { beam, box, prep, v3, type Part } from './mega.ts';
import type { Presta } from './propio.ts';
import { mulberry } from './geo.ts';
const { attribute, varying } = TSL as any;
type P3 = THREE.Vector3; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number };
export interface Foco { p: P3; d: P3; l: number; r: number; c: [number, number, number] }
/** Lo que presta el astillero: marco de un metro de pista, el piso del puerto y los conos de luz ya dibujados. */
export interface Astil { en(s: number, alt: number): M4; suelo: number; conos(l: Foco[]): THREE.Mesh }
const N = 10, TR = BRAZO.largo / N, W0 = 19.5, W1 = 16.5, Y0 = -7, Y1 = 17.5, AMARILLO = 0xe0a018, NARANJA = 0xd8541c, ACERO = 0x9aa6ae, NEGRO = 0x1a1e22, G = Math.PI / 180;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metros (desde el golpe) en que salta cada cable: dónde se ancla (metros antes del pie), a qué altura del brazo va y a qué lado. */
const CABLES = [{ x: -600, an: 190, d: 370, l: -1 }, { x: -540, an: 190, d: 370, l: 1 }, { x: -470, an: 110, d: 270, l: 1 }, { x: -52, an: 110, d: 270, l: -1 }];
/** Giro del tramo `i` respecto al anterior, en radianes, con la nave a `x` metros del golpe. */
export function giro(i: number, x: number): number {
  // cae hasta colgar del último cable, a 19 grados, con la nave ya debajo; ese cable salta y se cierra encima
  const u = Math.max(0, Math.min(1, (x + 480) / 330)), w = Math.max(0, Math.min(1, (x + 52) / 52)), cae = 1 - Math.pow(u, 1.5), cuelga = x > -150 ? Math.sin((x + 150) / 13) * 1.5 * Math.exp(-(x + 150) / 40) * (1 - w) : 0;
  if (i === 0) { let v = 58 * cae + 19 * (1 - Math.pow(w, 1.9)) + cuelga; for (const c of CABLES) if (x > c.x && c.x < -100) v += Math.sin((x - c.x) / 15) * 0.9 * Math.exp(-(x - c.x) / 60) * cae; if (x > 0 && x < 70) v += Math.sin((x / 70) * Math.PI) * 0.5; return v * G; }
  // al caer, la punta se queda atrás; el golpe corre del pie a la punta, y cada tramo rebota al recibirlo
  const llega = i * 5.2, lag = (0.45 * u + 0.8 * w) * (x < 0 ? 1 : 1 - sm(llega - 14, llega, x) ), y = x - llega, bote = y > 0 && i > 4 ? Math.max(0, Math.sin(y / 26)) * (i - 4) * 0.16 * Math.exp(-y / 45) : 0; let tira = 0; for (const c of CABLES) if (x > c.x) tira += Math.sin((x - c.x) / 9 - i * 0.7) * 0.22 * Math.exp(-(x - c.x) / 45) * (1 - w);
  return (lag + bote + tira) * G;
}
export class GruaCae {
  private r = mulberry(77); private m: THREE.Mesh[] = []; private M: M4[] = Array.from({ length: N + 1 }, () => new THREE.Matrix4()); private base: M4; private R = new THREE.Matrix4(); private Z = new THREE.Matrix4(); private Av = new THREE.Matrix4().makeTranslation(0, 0, -TR); private luz: { m: THREE.Mesh; i: number }[] = [];
  private col!: THREE.InstancedMesh; private cuelga: { i: number; p: P3; f: number; k: number }[] = []; private cab!: THREE.Mesh; private hilo!: THREE.Mesh; private pos!: Float32Array; private antes = NaN; private a = v3(); private b = v3(); private c = v3(); private ancla: P3[] = []; private s0 = BRAZO.pie - 1300; private s1 = BRAZO.at + 760; private t: Taller; private q: Presta;
  constructor(t: Taller, q: Presta, o: Astil) {
    this.t = t; this.q = q; this.base = o.en(BRAZO.pie, t.hy(BRAZO.pie)); this.pie(o); this.brazo(o); this.cables(); this.pone(-900, 0);
    q.remate({ at: BRAZO.at, dentro: 270, aviso: 430, voz: 'metal', cristal: 'escarcha', cuanto: 0.55, tinte: [1.16, 0.96, 0.8], dentroLuz: 0.9, foto: 0.2 });
  }
  private pz(slot: string, g: THREE.BufferGeometry, tint = 0xffffff, tile = 5, panel = 0): Pieza { return { slot, g: prep(g, this.r()), tint, tile, panel }; }
  private ver(m: THREE.Object3D) { m.frustumCulled = false; this.t.vis.push({ m, s0: this.s0, s1: this.s1 }); }
  /** Perfil en doble T entre dos puntos: dos alas y un alma. */
  private viga(L: Pieza[], a: P3, b: P3, w: number, tint: number) { const d = b.clone().sub(a).normalize(), n = Math.abs(d.y) > 0.8 ? v3(1, 0, 0) : v3().crossVectors(d, v3(0, 1, 0)).normalize(), u = v3().crossVectors(d, n).multiplyScalar(w * 0.42); L.push(this.pz('metal_painted', beam(a.clone().add(u), b.clone().add(u), w, w * 0.18), tint), this.pz('metal_painted', beam(a.clone().sub(u), b.clone().sub(u), w, w * 0.18), tint), this.pz('metal_painted', beam(a, b, w * 0.24, w * 0.7), tint)); }
  /** El pie: dos torres con la bisagra, la sala de máquinas encendida y las anclas de los cables. */
  private pie(o: Astil) {
    const L: Pieza[] = [], h = this.base.elements[13]! - o.suelo;
    for (const d of [-1, 1]) {
      const x = d * 31; for (const [ex, ez] of [[-6, -11], [6, -11], [6, 11], [-6, 11]]) this.viga(L, v3(x + ex! * 2.2, -h, ez! * 2.4), v3(x + ex!, 6, ez!), 3.4, NARANJA);
      for (let y = -h + 20, i = 0; y < -6; y += 22, i++) { const k = (y + h) / (h + 6), a = 13.2 - 7.2 * k, c = 26 - 15 * k; for (const z of [-1, 1]) this.viga(L, v3(x - a, y, z * c), v3(x + a * 0.92, y + 20, z * c * 0.92), 1.5, NARANJA); L.push(this.pz('metal_painted', box(a * 2, 1.6, c * 2, v3(x, y, 0)), NARANJA), this.pz('fuego', box(2.4, 1, 2.4, v3(x - d * a, y + 2, -c)))); }
      L.push(this.pz('metal_plate', box(15, 18, 30, v3(x, 12, 2)), 0x8894a0, 8, 7), this.pz('fuego', box(0.4, 1.3, 7, v3(x - d * 7.6, 15, 4))), this.pz('metal_painted', box(17, 1.4, 33, v3(x, 21.6, 2)), AMARILLO), this.pz('snow', box(16, 1, 31, v3(x, 22.6, 2)), 0xb8ccdc), this.pz('metal_painted', new THREE.CylinderGeometry(7.5, 7.5, 7, 22).rotateZ(Math.PI / 2).translate(x - d * 9.4, 0, 0), AMARILLO), this.pz('steel', new THREE.CylinderGeometry(3.4, 3.4, 10, 16).rotateZ(Math.PI / 2).translate(x - d * 9.6, 0, 0), ACERO), this.pz('glow2', box(1.4, 3, 1.4, v3(x, 25, 12))), this.pz('glow2', box(1.4, 3, 1.4, v3(x, 25, -9))));
      for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; L.push(this.pz('steel', new THREE.CylinderGeometry(0.55, 0.55, 0.8, 6).rotateZ(Math.PI / 2).translate(x - d * 13.1, Math.sin(a) * 5.8, Math.cos(a) * 5.8), ACERO)); }
      for (let k = 0; k < 7; k++) L.push(this.pz('metal_painted', box(0.4, 2.2, 2.2, v3(x - d * 7.7, 7, -9 + k * 4)), k % 2 ? NEGRO : AMARILLO)); for (const y of [23.4, 24.6]) L.push(this.pz('steel', box(0.2, 0.2, 33, v3(x - d * 8.4, y, 2)), ACERO));
    }
    const inv = this.base.clone().invert(); for (const c of CABLES) { const s = BRAZO.pie - c.an, A = v3(v3().setFromMatrixPosition(o.en(s, this.t.hy(s))).applyMatrix4(inv).x + c.l * 40, 14, c.an); /* desde el centro de la pista allí, no en línea recta: con la curva, una le caía encima */ this.ancla.push(A.clone().applyMatrix4(this.base)); L.push(this.pz('metal_painted', box(7, 9, 11, v3(A.x, 9, A.z)), NARANJA), this.pz('steel', new THREE.CylinderGeometry(3, 3, 8.4, 16).rotateZ(Math.PI / 2).translate(A.x, 14, A.z), ACERO), this.pz('glow2', box(1, 2, 1, v3(A.x, 18.6, A.z + 3)))); for (const e of [-1, 1]) this.viga(L, v3(A.x + e * 9, -h, A.z + 8), v3(A.x + e * 3, 6, A.z), 2.2, NARANJA); for (let y = -h + 15; y < 0; y += 18) L.push(this.pz('metal_painted', box(10, 1, 6, v3(A.x, y, A.z + 3)), NARANJA)); }
    const m = this.t.gigante(L, this.base, { sombra: false, poda: false })!; m.name = 'grua-pie'; this.ver(m);
  }
  /** Un tramo de cuarenta metros: cuatro vanos, con lo que se ve de cerca (cartelas, remaches, pasarela, escalera, cables y bombillas). */
  private tramo(i: number): Pieza[] {
    const L: Pieza[] = [], r = this.r, V = 4, l = TR / V, abre = i === 0, P = (d: number, y: number, z: number) => v3(d * (W0 + ((W1 - W0) * (y - Y0)) / (Y1 - Y0)), y, -z), c = i % 2 ? AMARILLO : 0xc47e12, osc = 0x2b333c, med = 0x8a5212, sala = i >= 4 && i <= 6, YM = 5.2;
    for (const d of [-1, 1]) {
      for (const y of [Y0, Y1]) this.viga(L, P(d, y, 0), P(d, y, TR), 2.5, c); this.viga(L, P(d, YM, 0), P(d, YM, TR), 1.3, c);
      for (let k = 0; k < V; k++) {
        const z = k * l, roto = r() < 0.14 && i > 1; this.viga(L, P(d, Y0, z), P(d, Y1, z), 1.6, k % 2 ? med : c); const a = k % 2 ? 0 : l, b = l - a;
        this.viga(L, P(d, Y0, z + a), P(d, YM, z + b), 0.95, osc); if (roto) { const q = P(d, YM, z + b), e = q.clone().add(v3(d * (2 + r() * 4), 5 + r() * 3, (r() - 0.5) * 5)); this.viga(L, q, e, 0.95, osc); L.push(this.pz('fuego', box(0.7, 0.7, 0.7, e))); } else this.viga(L, P(d, YM, z + b), P(d, Y1, z + a), 0.95, osc);
        for (const [y, g] of [[Y0 + 1.6, 4.2], [YM, 3.4], [Y1 - 1.6, 4.2]] as const) { const q = P(d, y, z); q.x -= d * 0.95; L.push(this.pz('metal_painted', box(0.22, g, g, q), med, 3)); for (const e of [-1, 0, 1]) for (const f of [-1, 1]) L.push(this.pz('steel', box(0.3, 0.34, 0.34, v3(q.x - d * 0.18, q.y + f * g * 0.36, q.z + e * g * 0.36)), ACERO)); }
        // bombillas con su jaula, a la altura de la nave y arriba
        for (const [y, w] of [[2.2, 1.1], [12.4, 0.8]] as const) { const q = P(d, y, z + l / 2); q.x -= d * 0.6; L.push(this.pz('fuego', box(0.5, 0.6, w, q)), this.pz('metal_painted', box(0.7, 0.3, w * 1.8, q.clone().add(v3(d * 0.3, 0.7, 0))), NEGRO)); }
        if (r() < 0.4) L.push(this.pz('metal_painted', box(0.3, 2.6, 5.4, P(d, YM + 3, z + l / 2).add(v3(-d * 0.4, 0, 0))), [NEGRO, NARANJA, 0x2c5f8c][k % 3]!, 4, 3));
      }
      // conducciones que corren por el costado, y la pasarela con barandilla del lado izquierdo, con su escalera
      for (const [y, w] of [[7, 0.5], [7.9, 0.35], [-2.2, 0.6]] as const) L.push(this.pz('steel', beam(P(d, y, 0).add(v3(-d * 0.7, 0, 0)), P(d, y, TR).add(v3(-d * 0.7, 0, 0)), w), y < 0 ? 0x8a5038 : ACERO));
    }
    { const x = -W0 + 3.1; L.push(this.pz('metal_plate', box(2.4, 0.25, TR, v3(x, -3.4, -TR / 2)), 0x7c8894, 4, 4)); for (const y of [-2.4, -1.3]) L.push(this.pz('steel', box(0.14, 0.14, TR, v3(x + 1.1, y, -TR / 2)), AMARILLO)); for (let z = 1; z < TR; z += 4) L.push(this.pz('steel', box(0.14, 2.2, 0.14, v3(x + 1.1, -2.3, -z)), AMARILLO)); const e = 26, xe = W0 - 2.6; for (const z of [-0.6, 0.6]) L.push(this.pz('steel', beam(v3(xe, Y0, -e + z), v3(xe - 2.4, Y1, -e + z), 0.2), ACERO)); for (let k = 0; k < 22; k++) { const u = k / 22; L.push(this.pz('steel', box(0.14, 0.14, 1.2, v3(xe - 2.4 * u, Y0 + (Y1 - Y0) * u, -e)), ACERO)); } }
    if (!abre) { // el techo: travesaños, aspas, los cables de izar y la nieve posada
      for (let k = 0; k < V; k++) { const z = k * l; this.viga(L, P(-1, Y1, z), P(1, Y1, z), 1.6, c); const a = k % 2 ? 1 : -1; this.viga(L, P(a, Y1, z), P(-a, Y1, z + l), 0.9, osc); L.push(this.pz('snow', box(W1 * 1.7, 0.5, 1.5, v3((r() - 0.5) * 4, Y1 + 1.1, -z)), 0xc4d6e4), this.pz('fuego', box(2, 0.4, 0.6, v3(a * 8, Y1 - 1.2, -z)))); for (const d of [-1, 1]) this.viga(L, P(d, Y1 - 5, z), v3(d * 10.5, Y1 - 0.4, -z), 0.8, med); }
      for (const x of [-4.5, -2.4, 2.4, 4.5]) L.push(this.pz('steel', beam(v3(x, Y1 + 1.9, 0), v3(x, Y1 + 1.9, -TR), 0.4), ACERO)); for (const d of [-1, 1]) L.push(this.pz('snow', box(1.9, 0.5, TR, P(d, Y1 + 1.5, TR / 2)), 0xc4d6e4));
    }
    for (const d of [-1, 1]) L.push(this.pz('snow', box(1.2, 0.35, TR, P(d, YM + 0.85, TR / 2)), 0xc4d6e4, 3)); // canto claro sobre el larguero de en medio
    if (sala) for (let k = 0; k < 8; k++) { // la sala de cables: chapa oscura por los lados y por arriba, sin cielo; la boca de luz queda al fondo
      const z = k * 5 + 2.5, t = [0x2a323b, 0x343d47, 0x232a32][k % 3]!, sal = (k % 2) * 0.35; L.push(this.pz('metal_plate', box(W1 * 2 + 3, 0.5, 5.02, v3(0, Y1 + 2.7 + sal, -z)), t, 5, 4)); for (const d of [-1, 1]) { const A = P(d, Y0 + (r() < 0.25 ? 5 : 0), z), B = P(d, Y1 + 2.6, z), D = B.clone().sub(A); L.push(this.pz('metal_plate', new THREE.BoxGeometry(0.5, D.length(), 5.02).rotateZ(-Math.atan2(D.x, D.y)).translate((A.x + B.x) / 2 + d * (1.5 + sal), (A.y + B.y) / 2, -z), t, 5, 4)); if (k % 4 === 1) L.push(this.pz('metal_painted', box(0.3, 3, 4, P(d, YM + 4.6, z).add(v3(d * 0.9, 0, 0))), med, 4, 3)); } }
    if (i === N - 1) { // la punta: el marco de las poleas, por cuyo hueco se sale
      for (const d of [-1, 1]) for (const [y, z] of [[13, 3], [1, 5]] as const) { const x = d * (W0 + 2.4); L.push(this.pz('metal_painted', new THREE.TorusGeometry(6.4, 1, 8, 28).rotateY(Math.PI / 2).translate(x, y, -TR - z), NARANJA), this.pz('steel', new THREE.CylinderGeometry(1.7, 1.7, 5, 14).rotateZ(Math.PI / 2).translate(x, y, -TR - z), ACERO)); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; L.push(this.pz('metal_painted', beam(v3(x, y, -TR - z), v3(x, y + Math.sin(a) * 6, -TR - z + Math.cos(a) * 6), 0.8), NARANJA)); } }
      this.viga(L, P(-1, Y1, TR), P(1, Y1, TR), 3.4, NARANJA); for (const d of [-1, 1]) { this.viga(L, P(d, Y0, TR), P(d, Y1 + 5, TR), 3.4, NARANJA); L.push(this.pz('glow2', box(2.6, 2.6, 2.6, P(d, Y1 + 7, TR)))); } for (let k = 0; k < 9; k++) L.push(this.pz('metal_painted', box(3.6, 2.2, 0.4, v3((k - 4) * 3.6, Y1, -TR - 1.6)), k % 2 ? NEGRO : AMARILLO)); L.push(this.pz('fuego', box(26, 0.8, 0.6, v3(0, Y1 - 2.2, -TR - 1.2))));
    }
    return L;
  }
  private brazo(o: Astil) {
    for (let i = 0; i < N; i++) { const m = this.t.gigante(this.tramo(i), this.base, { sombra: false, poda: false })!; m.name = 'brazo' + i; this.ver(m); this.m.push(m); }
    // focos: los de la punta miran a lo largo del brazo y barren el cielo al caer; los de los costados, hacia fuera
    const C: [number, number, number] = [1.5, 1.15, 0.74], F: [number, Foco[]][] = [[N - 1, [-1, 1].flatMap((d) => [{ p: v3(d * 15, Y1 + 3, -TR), d: v3(d * 0.07, 0.03, -1).normalize(), l: 330, r: 34, c: C }])]]; for (const i of [2, 4, 6]) F.push([i, [-1, 1].map((d) => ({ p: v3(d * (W1 + 1), Y1 + 1, -20), d: v3(d * 0.8, 0.45, -0.5).normalize(), l: 190, r: 26, c: C }))]); for (const [i, l] of F) { const m = o.conos(l); this.ver(m); this.luz.push({ m, i }); }
    // cabos con su gancho, que siguen colgando a plomo mientras el brazo gira
    const K: Pieza[] = [this.pz('steel', beam(v3(0, 0, 0), v3(0, -7, 0), 0.22), ACERO), this.pz('metal_painted', box(1.3, 1.6, 1.3, v3(0, -7.6, 0)), AMARILLO), this.pz('glow2', box(0.5, 0.4, 0.5, v3(0, -8.7, 0)))], g = this.t.gigante(K, this.base, { sombra: false, poda: false, ya: true })!; for (let i = 1; i < N; i++) for (const d of [-1, 1]) for (const z of [9, 29]) this.cuelga.push({ i, p: v3(d * (13.6 + this.r() * 1.6), Y1 - 1, -z - this.r() * 8), f: this.r() * 6, k: 0.6 + this.r() * 0.4 });
    this.col = new THREE.InstancedMesh(g.geometry, g.material as THREE.Material, this.cuelga.length); this.col.name = 'cabos'; this.col.castShadow = false; g.removeFromParent(); this.t.root.add(this.col); this.ver(this.col);
    // la cabina, colgada por fuera del costado izquierdo, delante de la nave cuando se suelta
    const c: Pieza[] = [this.pz('metal_painted', box(9, 9, 14, v3(0, 0, 0)), NARANJA, 5, 4), this.pz('fuego', box(9.3, 3.6, 11, v3(0, 1, -0.4))), this.pz('metal_painted', box(10.4, 1, 15.4, v3(0, 5, 0)), AMARILLO), this.pz('snow', box(10, 0.7, 15, v3(0, 5.8, 0)), 0xc4d6e4), this.pz('glow2', box(1, 1.6, 1, v3(0, 7, 5)))]; for (const z of [-5, 0, 5]) c.push(this.pz('metal_painted', box(9.6, 4, 0.5, v3(0, 1, z)), NEGRO)); this.cab = this.t.gigante(c, this.base, { sombra: false, poda: false })!; this.cab.name = 'cabina'; this.ver(this.cab);
  }
  /** Los cuatro tirantes: tubos de tres caras que se rehacen a mano solo mientras el momento está cerca. */
  private cables() {
    const n = 26, k = CABLES.length * 2, g = new THREE.BufferGeometry(), I: number[] = []; this.pos = new Float32Array(k * n * 3 * 3); for (let c = 0; c < k; c++) for (let j = 0; j < n - 1; j++) for (let e = 0; e < 3; e++) { const a = (c * n + j) * 3 + e, b = (c * n + j) * 3 + ((e + 1) % 3); I.push(a, b, a + 3, b, b + 3, a + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const br = new Float32Array(k * n * 3); for (let i = 0; i < br.length; i++) br[i] = Math.floor(i / 3) % n; g.setAttribute('aBr', new THREE.BufferAttribute(br, 1)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(k * n * 6), 2)); g.setIndex(I);
    const T = (this.t.env as any).mats.cache as Map<string, THREE.Material>; let m = T.get('w2l2|tirante'); if (!m) { const q = new THREE.MeshStandardNodeMaterial({ color: 0xaab6be, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }); q.emissiveNode = TSL.vec3(0.09, 0.075, 0.05).add(TSL.vec3(5, 2.1, 0.5).mul(TSL.smoothstep(22, 25, varying(attribute('aBr', 'float'))))) as any; q.name = 'w2l2|tirante'; m = q; T.set('w2l2|tirante', m); }
    this.hilo = new THREE.Mesh(g, m); this.hilo.name = 'tirantes'; this.t.root.add(this.hilo); this.ver(this.hilo);
  }
  /** Punto `d` metros brazo arriba, a la altura del techo. */
  private punto(d: number, x: number, y: number, o: P3) { const i = Math.min(N - 1, Math.floor(d / TR)); return o.set(x, y, -(d - i * TR)).applyMatrix4(this.M[i]!); }
  private tiraCables(x: number) {
    const n = 26, { a, b, c } = this; let w = 0; const P = this.pos;
    CABLES.forEach((q, i) => {
      this.punto(q.d, q.l * W1, Y1 + 1, a); b.copy(this.ancla[i]!); const t = Math.max(0, x - q.x) / 90, suelto = x > q.x ? 1 : 0, L = a.distanceTo(b), cae = 1 - Math.exp(-t * 1.5), tiem = suelto ? 0 : sm(q.x - 90, q.x, x) * Math.sin(x * 1.9) * 0.5;
      for (const arriba of [1, 0]) for (let j = 0; j < n; j++) {
        const u = j / (n - 1), lar = arriba ? 0.62 : 0.38, h = u * lar; if (arriba) c.copy(a).lerp(b, h); else c.copy(b).lerp(a, h); let lx = tiem * Math.sin(u * Math.PI);
        if (suelto) { const lat = Math.sin(u * 7 - t * 15) * u * u * 34 * Math.exp(-t * 1.1); if (arriba) { c.x += (a.x - c.x) * cae * 0.9; c.z += (a.z - c.z) * cae * 0.9; c.y += (a.y - h * L * 0.98 - c.y) * cae * u; c.y += Math.cos(u * 7 - t * 15) * u * u * 20 * Math.exp(-t * 1.2); lx += lat; } else { c.y += (b.y - c.y) * cae * 0.8 + Math.sin(u * 9 - t * 19) * u * 13 * Math.exp(-t * 1.6) - u * cae * 26; lx += lat * 0.6 + q.l * u * cae * 46; } }
        const g = 0.42; for (let e = 0; e < 3; e++) { const f = e * 2.094; P[w++] = c.x + lx * this.base.elements[0]! + Math.cos(f) * g; P[w++] = c.y + Math.sin(f) * g; P[w++] = c.z + lx * this.base.elements[2]! + Math.sin(f) * g * 0.4; }
      }
    });
    this.hilo.geometry.attributes.position!.needsUpdate = true;
  }
  private pone(x: number, t: number) {
    let M = this.M[0]!.copy(this.base); const { R, Z } = this;
    for (let i = 0; i < N; i++) { const g = x > -480 && x < 260 ? Math.sin(x / 23 - i * 0.8) * 0.5 * G * sm(-480, -300, x) * (1 - sm(20, 260, x)) : 0; M.multiply(R.makeRotationX(giro(i, x))); const s = this.m[i]!; s.matrix.copy(M); if (g) s.matrix.multiply(Z.makeRotationZ(g)); s.matrixWorldNeedsUpdate = true; const sig = this.M[i + 1]!; sig.copy(M).multiply(this.Av); M = sig; }
    for (const l of this.luz) { l.m.matrix.copy(this.m[l.i]!.matrix); l.m.matrixWorldNeedsUpdate = true; }
    // cabos a plomo, con vaivén: el golpe los sacude cuando les llega
    const g = Math.max(0, x); for (let k = 0; k < this.cuelga.length; k++) { const c = this.cuelga[k]!, d = c.i * TR - c.p.z, y = x - d * 0.13, am = 0.16 + (y > 0 ? 0.75 * Math.exp(-y / 110) : 0); this.a.copy(c.p).applyMatrix4(this.m[c.i]!.matrix); R.copy(this.base).setPosition(this.a).multiply(Z.makeRotationX(Math.sin(t * 2.3 * c.k + c.f + g * 0.05) * am)); this.col.setMatrixAt(k, R); } this.col.instanceMatrix.needsUpdate = true;
    // la cabina se descuelga: primero una bisagra, luego cae dando vueltas hacia fuera
    { const y = Math.max(0, x - 165) / 70, q = Math.max(0, y - 0.35); this.cab.matrix.copy(this.m[N - 1]!.matrix).multiply(R.makeTranslation(-20 - q * 16, 20 - 7 * Math.min(1, y / 0.35) ** 2 - 24 * q * q, -TR - 32)).multiply(Z.makeRotationZ(0.5 * Math.min(1, y / 0.35) ** 2 + q * 1.7)).multiply(R.makeRotationX(q * 0.9)); this.cab.matrixWorldNeedsUpdate = true; }
    if (x < 320) this.tiraCables(x);
  }
  private chispas(p: P3, n: number, v: P3, vel: number, fina = 1) { this.q.polvo.P.emit({ p, n, v, vel, spread: 1.2, color: CH, alpha: 0, size: 0.13 * fina, life: 1.3, grav: 30, drag: 0.25, stretch: 0.03 }); }
  private nieve(p: P3, n: number, v: P3, size: number) { this.q.polvo.P.emit({ p, n, v, vel: 7, spread: 5, color: NI, alpha: 0.42, size, life: 1.7, grav: 5, drag: 1.1 }); }
  mueve(s: number, seg: number) {
    if (s < this.s0 - 20 || s > this.s1 + 20) { this.antes = NaN; return; } const x = s - BRAZO.at, A = this.antes, va = x - A > 0 && x - A < 14, cruza = (m: number) => va && A < m && x >= m, { a, b, c, q } = this; this.antes = x; if (x === A) return; this.pone(x, seg);
    CABLES.forEach((k, i) => { // salta un cable: chasquido, estrella y chispas en la rotura; el brazo da un tirón
      if (cruza(k.x - 80)) q.suena('crujido', k.l * 0.7, 30); if (!cruza(k.x)) return; b.copy(this.ancla[i]!); this.punto(k.d, k.l * W1, Y1, a); c.copy(b).lerp(a, 0.38); q.suena('shatter', k.l * 0.8, 18); q.suena('ram', k.l * 0.6, 30); q.tiembla(0.5); q.blasts.add('destello', c, CERO, 26, 0.12, { heat: 1.2 }); this.chispas(c, 260, v3(0, 10, 0), 34, 2.2); this.chispas(b, 160, v3(0, 14, 0), 20, 1.6); this.nieve(b, 40, v3(0, 6, 0), 3);
    });
    if (cruza(-400)) q.suena('tilt', 0, 60); if (cruza(-290)) q.suena('crujido', -0.4, 20); if (cruza(-190)) { q.suena('bocina', 0, 90); q.suena('crujido', 0.4, 10); }
    if (cruza(-150)) { q.suena('tilt', 0, 10); q.tiembla(0.35); }
    // rozando la bisagra mientras cae, y nieve que se desprende del techo
    if (va && x > -330 && x < -20) { const d = (Math.floor(x / 3) % 2 ? 1 : -1); this.punto(2, d * W0, 0, a); this.chispas(a, 26, v3(0, 16, 0), 18, 1.4); this.punto(40 + ((x * 37) % 330 + 330) % 330, d * 15, Y1, a); this.nieve(a, 12, CERO, 1.4); }
    // el golpe corre brazo arriba: chispas y nieve a los dos lados, por delante de la nave
    if (va && x >= 0 && x < 60) { const d = (x / 52) * BRAZO.largo; if (d < BRAZO.largo) for (const e of [-1, 1]) { this.punto(d, e * (W0 + 2), Y0, a); this.chispas(a, 70, v3(e * 12, 26, 0), 26, 1.8); this.nieve(a, 26, v3(e * 13, 12, 0), 6); } }
    if (cruza(52)) { this.punto(BRAZO.largo - 2, 0, Y0 - 3, a); q.suena('boom', 0, 25); q.suena('thunder', 0, 60); q.suena('ram', 0, 10); q.tiembla(1.1); q.empuja(2); for (const e of [-1, 1]) { this.punto(BRAZO.largo - 2, e * 27, Y0, b); q.blasts.add('destello', b, CERO, 44, 0.16, { heat: 1.3 }); this.chispas(b, 420, v3(e * 10, 34, 0), 38, 2.4); this.nieve(b, 90, v3(e * 16, 18, 0), 9); } }
    if (cruza(130)) { q.suena('ram', 0.3, 40); q.tiembla(0.5); }
    // dentro: el hierro sigue soltando chispas y nieve a los lados
    if (va && x > 8 && x < 268 && Math.floor(x / 4) !== Math.floor(A / 4)) { const e = Math.floor(x / 4) % 2 ? 1 : -1, d = 130 + x + 34 + (Math.floor(x) * 7) % 26; if (d < BRAZO.largo) { this.punto(d, e * (W0 - 1), 6 + (Math.floor(x) * 5) % 9, a); this.chispas(a, 46, v3(-e * 3, 2, 0), 11, 1.1); this.punto(d + 14, -e * 14.5, Y1, b); this.nieve(b, 22, v3(0, -8, 0), 0.7); } if (Math.floor(x / 48) !== Math.floor(A / 48)) q.suena('crujido', e * 0.8, 12); }
    if (cruza(75)) q.suena('shatter', -0.8, 30); if (cruza(215)) { a.setFromMatrixPosition(this.cab.matrix); q.suena('boom', -0.8, 120); q.blasts.add('destello', a, CERO, 30, 0.14, { heat: 1.1 }); this.chispas(a, 300, v3(0, 12, 0), 30, 2.2); this.nieve(a, 50, v3(0, 6, 0), 3); }
  }
}
const CERO = v3(), CH = new THREE.Color(12, 5.4, 1.5), NI = new THREE.Color(0.42, 0.53, 0.72);
