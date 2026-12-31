// Dibujo de El Convoy: los vehículos (src/sim/vagon.ts) están quietos en metros y lo que corre es la carretera, 80 m/s más deprisa de lo que va la nave.
// Solo existe en los niveles con `vagones`, la pista gira poco y sin rizos. Todo se monta en recto (x, alto, -metro) y al final `posa` lo dobla con la pista. Pocos dibujos: todas las cubiertas van en una malla por material y todas las carrocerías en otra; cada vértice sabe de qué vehículo es y el sombreador lo mueve. El paisaje, en copias que dan la vuelta solas. Nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl'; import { MOVIL } from './movil.ts';
import { desde, donde, type Manera, type Vagon } from '../sim/vagon.ts';
import type { Block, Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Particles } from '../fx/particles.ts';
import type { WorldLook } from './worlds.ts';
import { mulberry } from './geo.ts';
import { sitioDe } from './mundos/convoy.ts';
import { shared, sharedArray } from './shared.ts';
import { SLOTS, type Materials } from './materials.ts';
import type { Assets } from './assets.ts';
import { fuera as quita } from './propio.ts';
type V = any;
const { Fn, abs, attribute, cos, float, fract, int, max, mix, mod, mx_noise_float, normalize, normalLocal, positionGeometry, positionLocal, positionPrevious, pow, sin, smoothstep, step, varying, vec3, vec4 } = TSL as any;

/** Lo que corre el convoy por la carretera, en m/s: se suma a lo que corre la nave por encima. */
export const MARCHA = 80;
const SUELO = -7, /** vuelta del paisaje y lo que se deja por detrás */ VUELTA = 1800, ATRAS = 160, /** túnel: cada cuánto vuelve, dónde empieza y lo que mide */ TUNEL = { cada: 3600, s: 2300, largo: 560 }, /** puente del paso de montaña, en la misma vuelta */ PUENTE = { s: 700, largo: 540 }, MAX = 64;
/** Lo que dice cada color, siempre igual: verde, se va; rojo, viene hacia ti; ámbar, cambia de fila; blanco y rojo a golpes, se suelta. */
const COLOR: Record<Manera, [number, number, number]> = { acelera: [0.1, 4.2, 0.9], descuelga: [5, 0.12, 0.06], cruza: [5, 2.1, 0.05], suelta: [6, 0.5, 0.2] }, CODIGO: Record<Manera, number> = { acelera: 1, descuelga: 2, cruza: 3, suelta: 4 };
/** Cubierta de cada clase, para el sombreador. */
const TECHO = { barcaza: 0, caja: 1, plataforma: 2, cisterna: 3 } as const;
const ALTO_CARTEL = 1.32; // escala en alto del marco: es también lo que lo distingue en el sombreador
/** Lo que se va a mover y se avisa con cartel; el que sube la grúa tiene su propia seña. */
const especial = (v: Vagon) => !!v.k && !v.alza && v.clase !== 'barcaza';
/** Los dos carteles de un vehículo especial, [metro, lado]: por fuera del convoy, salvo el del final del que cruza de carril, que va hacia donde se mueve (al otro lado acabaría en mitad del salto siguiente). */
const carteles = (v: Vagon, f: number): [number, number][] => [[v.s0 + 1, f], [v.s1 - 2, v.k === 'cruza' ? Math.sign(v.d) || f : f]];

const v4 = () => Array.from({ length: MAX }, () => new THREE.Vector4());
// por vehículo: A, sitio (metros, x, alto, balanceo); P, el del fotograma de antes; E, eje (x, alto) y clase de techo; C, color de aviso y fuerza; K, qué hace, reloj, lado y si ya se mueve
const uA = sharedArray(v4(), 'vec4'), uP = sharedArray(v4(), 'vec4'), uE = sharedArray(v4(), 'vec4'), uC = sharedArray(v4(), 'vec4'), uK = sharedArray(v4(), 'vec4');
// O, de donde cuelga la pista en el mundo; S: metro de la nave, lo corrido, lo corrido en este fotograma, y lo corrido dentro de la vuelta del túnel
const uO = shared(new THREE.Vector3()), uS = shared(new THREE.Vector4()), /** tramos de pista sin nada del borde (Level.libres) */ uLibre = shared(new THREE.Vector4(-1, -1, -1, -1)), uVuelta = shared(0), uSeg = shared(0);

// el camino: cada PASO metros, el centro (y el giro repartido en 1.200 m) y los tres ángulos de la pista
const PASO = 8, ANTES = 200, FILAS_C = 1200, uCam = sharedArray(Array.from({ length: FILAS_C * 2 }, () => new THREE.Vector4()), 'vec4'), uTope = shared(1);
/** Punto de la pista en el mundo, con sus ejes. Hasta 26 m del centro se ladea con ella; más afuera el llano sigue a nivel, y a partir de 250 m gira despacio para no plegarse. */
const posa = (S0: V, x: V, y: V): { p: V; R: V; U: V } => {
  const S = float(S0).toVar(), q = S.add(ANTES).div(PASO).clamp(0, uTope).toVar(), i = int(q).toVar(), t = fract(q).toVar(), C = mix(uCam.element(i.mul(2)), uCam.element(i.mul(2).add(2)), t).toVar(), G = mix(uCam.element(i.mul(2).add(1)), uCam.element(i.mul(2).add(3)), t).toVar();
  const cy = cos(G.x).toVar(), sy = sin(G.x).toVar(), cp = cos(G.y).toVar(), sp = sin(G.y).toVar(), cr = cos(G.z), sr = sin(G.z), r0 = vec3(cy, 0, sy).toVar(), u0 = vec3(sy.mul(sp).negate(), cp, cy.mul(sp)).toVar(), f = vec3(sy.mul(cp), sp, cy.mul(cp).negate()), R = r0.mul(cr).sub(u0.mul(sr)).toVar(), U = u0.mul(cr).add(r0.mul(sr)).toVar();
  const X = float(x).toVar(), x1 = X.clamp(-26, 26).toVar(), x2 = X.clamp(-250, 250).toVar(), w = smoothstep(26, 60, abs(X)).toVar(), Uq = mix(U, vec3(0, 1, 0), w).toVar();
  return { p: C.xyz.add(f.mul(S.sub(q.mul(PASO).sub(ANTES)))).add(R.mul(x1)).add(r0.mul(x2.sub(x1))).add(vec3(cos(C.w), 0, sin(C.w)).mul(X.sub(x2))).add(Uq.mul(y)), R: mix(R, r0, w), U: Uq };
};
/** Una normal montada en recto, girada con la pista. */
const vira = (n: V, M: { R: V; U: V }): V => M.R.mul(n.x).add(M.U.mul(n.y)).add(TSL.cross(M.R, M.U).mul(n.z));
/** Lo mismo que `posa` para un punto ya puesto en recto. */
const dobla = (p: V) => posa(uO.z.sub(p.z), p.x.sub(uO.x), p.y.sub(uO.y));
const suyo = (): V => int(attribute('vg', 'float').add(0.5));
/** Lleva un punto a donde está su vehículo. */
const lleva = (p: V, A: V, E: V): V => { const x = p.x.sub(E.x), y = p.y.sub(E.y), c = cos(A.w), s = sin(A.w); return vec3(E.x.add(x.mul(c)).sub(y.mul(s)).add(A.y), E.y.add(x.mul(s)).add(y.mul(c)).add(A.z), p.z.sub(A.x)); };
const muevelo = (antes?: V): V => Fn((_: any, b: any) => {
  const p = (antes ?? positionLocal).toVar(), i = suyo().toVar(), A = uA.element(i).toVar(), E = uE.element(i).toVar(); if (b.needsPreviousData?.()) positionPrevious.assign(dobla(lleva(p, uP.element(i), E).toVar()).p);
  const n = normalLocal.toVar(), c = cos(A.w), s = sin(A.w); const M = dobla(lleva(p, A, E).toVar()); normalLocal.assign(vira(vec3(n.x.mul(c).sub(n.y.mul(s)), n.x.mul(s).add(n.y.mul(c)), n.z).toVar(), M)); return M.p;
})();

/** Lo que hace falta para vestirlo: piezas (tools/blender/convoy.py), materiales y la escena del monitor trasero. */
export interface Taller10 { assets: Assets; mats: Materials; rear: THREE.Scene }
/** Módulo puesto en un vehículo: metro, x, alto sobre el suelo y escala a lo largo; escala a lo ancho y a lo alto, vehículo y clase (1, rueda); color. */
type Copia = [s: number, x: number, y: number, ks: number, kx: number, ky: number, vg: number, clase: number, r: number, g: number, b: number];
/** Una clase de módulo, de cerca o de lejos: las copias ordenadas por metro, y se dibuja la ventana que toca. */
interface Tanda { L: Copia[]; m: THREE.Mesh; I: THREE.InstancedBufferAttribute[]; de: number; a: number }
const CERCA = 300, LEJOS = 1500, RUEDA = 1.5;
const PINTURA: [number, number, number][] = [[0.95, 0.34, 0.24], [0.3, 0.62, 0.72], [1, 0.72, 0.3], [0.5, 0.6, 0.42], [1, 0.94, 0.86], [0.62, 0.44, 0.78], [0.42, 0.44, 0.52]];

/** Cajas y ruedas de lo que va al borde del camino. `l`: 1, luz del vehículo; 2, faro. */
class Chapa {
  p: number[] = []; n: number[] = []; c: number[] = []; g: number[] = []; r: number[] = []; i: number[] = []; vg = 0; private o: THREE.Vector3; constructor(o: THREE.Vector3) { this.o = o; }
  v(s: number, x: number, y: number, n: [number, number, number], c: readonly number[], l = 0, r: [number, number, number] = [0, 0, 0]) { this.p.push(this.o.x + x, this.o.y + y, this.o.z - s); this.n.push(...n); this.c.push(c[0]!, c[1]!, c[2]!, l); this.g.push(this.vg); this.r.push(...r); return this.p.length / 3 - 1; }
  caja(s0: number, s1: number, x0: number, x1: number, y0: number, y1: number, c: readonly number[], l = 0) {
    const Q = (n: [number, number, number], q: [number, number, number][]) => { const a = q.map(([s, x, y]) => this.v(s, x, y, n, y < SUELO + 2.4 ? c.map((k) => k * 0.6) : c, l)); this.i.push(a[0]!, a[1]!, a[2]!, a[0]!, a[2]!, a[3]!); };
    Q([0, 0, 1], [[s0, x0, y0], [s0, x1, y0], [s0, x1, y1], [s0, x0, y1]]); Q([0, 0, -1], [[s1, x1, y0], [s1, x0, y0], [s1, x0, y1], [s1, x1, y1]]); Q([-1, 0, 0], [[s1, x0, y0], [s0, x0, y0], [s0, x0, y1], [s1, x0, y1]]); Q([1, 0, 0], [[s0, x1, y0], [s1, x1, y0], [s1, x1, y1], [s0, x1, y1]]); Q([0, 1, 0], [[s0, x0, y1], [s0, x1, y1], [s1, x1, y1], [s1, x0, y1]]); Q([0, -1, 0], [[s1, x0, y0], [s1, x1, y0], [s0, x1, y0], [s0, x0, y0]]);
  }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 4], ['vg', this.g, 1], ['gira', this.r, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((this.p.length / 3) * 2), 2)); g.setIndex(this.i); return g; }
}

export class Convoy {
  root = new THREE.Group(); /** la nave va por dentro de un túnel de la carretera */ dentro = false;
  private propio = false; private lv: Level; private cu: Curve; private m = new Float64Array(12); private g = new THREE.Vector3(); /** 0, llanura de sal; 1, paso de montaña; 2, dentro de la tormenta */ private sitio: number; private o = new THREE.Vector3(); private copias = new Map<THREE.Material, THREE.Material>(); private hechas: { dispose(): void }[] = []; private corrido = 0; private s = 0; private t = 0; private listo = false; private pisado = -1; private bote = 0; private pol = 0; private tunel: THREE.Object3D[] = []; private q = new THREE.Vector3(); private vel = new THREE.Vector3(); private humo = new THREE.Color(); private look: WorldLook; private X: Taller10; private tandas: Tanda[] = [];
  constructor(lv: Level, cu: Curve, look: WorldLook, pista: THREE.Object3D, fuera: (THREE.Object3D | null | undefined)[], X: Taller10) {
    this.lv = lv; this.cu = cu; this.sitio = sitioDe(lv); this.look = look; this.X = X; const a = new Float64Array(12); cu.at(0, 0, 0, a, true); this.o.set(a[0]!, a[1]!, a[2]!); uO.value.copy(this.o); { const l = lv.libres ?? []; uLibre.value.set(l[0]?.[0] ?? -1, l[0]?.[1] ?? -1, l[1]?.[0] ?? -1, l[1]?.[1] ?? -1); }
    // como en el mar: por capas y sin tocar las luces
    for (const g of fuera) g?.traverse((o: any) => { if (o.isLight || o.userData.queda) return; o.layers.mask = 0; if (o.userData.capas) o.userData.capas = 0; });
    if (quita(lv, 'convoy')) { this.propio = true; return; } // lo pinta su mapa
    this.camino(); pista.traverse((o: any) => { if (!o.isMesh || !o.geometry.attributes.vg) return; this.endereza(o.geometry); o.material = this.copia(o.material); o.frustumCulled = false; });
    this.root.add(...this.carrocerias(), this.paneles(), this.carretera(), ...this.paisaje()); this.saqueadores(); this.espejo();
  }
  /** Apunta el camino para el sombreador. */
  private camino() {
    const C = uCam.array as THREE.Vector4[], a = this.m, fin = Math.min(FILAS_C - 2, Math.floor((this.lv.length + 1380 + ANTES) / PASO)), Y: number[] = []; uTope.value = fin - 0.001;
    for (let i = 0; i < FILAS_C; i++) { this.cu.at(Math.min(i, fin) * PASO - ANTES, 0, 0, a, true); const p = Math.asin(Math.max(-1, Math.min(1, a[10]!))), y = Math.atan2(a[9]!, -a[11]!); Y.push(y); C[i * 2]!.set(a[0]!, a[1]!, a[2]!, 0); C[i * 2 + 1]!.set(y, p, Math.asin(Math.max(-1, Math.min(1, -a[4]! / Math.cos(p)))), 0); }
    const n = 75; let u = 0; const en = (i: number) => Y[Math.max(0, Math.min(FILAS_C - 1, i))]!; for (let i = -n; i <= n; i++) u += en(i); for (let i = 0; i < FILAS_C; i++) { C[i * 2]!.w = u / (2 * n + 1); u += en(i + n + 1) - en(i - n); }
  }
  /** La pista llega doblada; sus vehículos se guardan en recto, que es como se mueven, y `posa` los vuelve a doblar ya en su sitio. */
  private endereza(g: THREE.BufferGeometry) {
    if (g.userData.recto) return; g.userData.recto = true; const P = g.attributes.position!, N = g.attributes.normal, vg = g.attributes.vg!, a = this.m, o = this.o; let S = 0, de = -1;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = vg.getX(i); if (k !== de) { de = k; const v = this.lv.vagones![k]!; let m = Infinity; for (let s = v.s0 - 24; s <= v.s1 + 24; s += 8) { this.cu.at(s, 0, 0, a); const d = (x - a[0]!) ** 2 + (y - a[1]!) ** 2 + (z - a[2]!) ** 2; if (d < m) { m = d; S = s; } } }
      for (let j = 0; j < 8; j++) { this.cu.at(S, 0, 0, a, true); const d = (x - a[0]!) * a[9]! + (y - a[1]!) * a[10]! + (z - a[2]!) * a[11]!; S += d; if (Math.abs(d) < 1e-4) break; }
      this.cu.at(S, 0, 0, a, true); const X = x - a[0]!, Y = y - a[1]!, Z = z - a[2]!; P.setXYZ(i, o.x + X * a[3]! + Y * a[4]! + Z * a[5]!, o.y + X * a[6]! + Y * a[7]! + Z * a[8]!, o.z - S);
      if (N) { const u = N.getX(i), v = N.getY(i), w = N.getZ(i); N.setXYZ(i, u * a[3]! + v * a[4]! + w * a[5]!, u * a[6]! + v * a[7]! + w * a[8]!, -(u * a[9]! + v * a[10]! + w * a[11]!)); }
    } P.needsUpdate = true; if (N) N.needsUpdate = true;
  }
  /** Punto de la pista y, si se da, una velocidad (derecha, arriba, atrás) girada con ella. */
  private en(q: THREE.Vector3, s: number, x: number, y: number, v?: THREE.Vector3) { const a = this.m; this.cu.at(s, x, y, a, true); q.set(a[0]!, a[1]!, a[2]!); if (v) { const { x: d, y: h, z: t } = v; v.set(a[3]! * d + a[6]! * h - a[9]! * t, a[4]! * d + a[7]! * h - a[10]! * t, a[5]! * d + a[8]! * h - a[11]! * t); } return q; }
  private guarda<Q extends { dispose(): void }>(x: Q): Q { this.hechas.push(x); return x; }
  /** Copia de un material de la pista que sigue a su vehículo y se enciende con su aviso. */
  private copia(m: any): THREE.Material {
    let c: any = this.copias.get(m); if (c) return c; c = m.clone(); for (const k of Object.keys(m)) if (k.endsWith('Node')) c[k] = m[k]; this.copias.set(m, c); c.positionNode = muevelo(m.positionNode ? vec3(m.positionNode) : undefined);
    const C: V = varying(uC.element(suyo())), e = m.emissiveNode ? vec3(m.emissiveNode) : vec3(0), n = String(m.name); if (/aviso/.test(n)) return c;
    c.emissiveNode = n.startsWith('glow') ? mix(e, C.xyz.mul(1.4), C.w) : e.add(C.xyz.mul(C.w).mul(/deck/.test(n) || m.userData.cubierta ? 0.045 : 0.02));
    if (/deck/.test(n) && !/impulso|freno|escudo|resonante|brasa|recarga/.test(n)) this.techo(c); return c;
  }
  /** Tres cubiertas que se distinguen de lejos: caja, chapa clara con costillas cada 3 m; plataforma, tablas con cinchas; cisterna, lomo claro con pasarela oscura en medio. La barcaza, como la pista. */
  private techo(c: any) {
    const E: V = uE.element(suyo()), clase: V = varying(E.w), x: V = varying(positionGeometry.x.sub(E.x)), s: V = varying(uO.z.sub(positionGeometry.z)), es = (k: number) => step(abs(clase.sub(k)), 0.4), a = abs(x), base = c.colorNode ? vec3(c.colorNode) : vec3(0.05), gasto = mx_noise_float(vec3(x.mul(0.5), s.mul(0.09), 3)).mul(0.22).add(1);
    const chapa = vec3(0.5, 0.52, 0.53).mul(mix(float(0.5), float(1), smoothstep(0.1, 0.3, abs(fract(s.div(3)).sub(0.5)).mul(2)))), tabla = vec3(0.36, 0.2, 0.095).mul(fract(sin(TSL.floor(x.div(0.85)).mul(12.9)).mul(43.7)).mul(0.5).add(0.7)).mul(step(0.06, fract(x.div(0.85)))), cincha = step(abs(fract(s.div(12)).sub(0.5)).mul(12), 0.45), lomo = vec3(0.46, 0.45, 0.42).mul(smoothstep(5.5, 1, a).mul(0.6).add(0.5)).mul(step(0.05, abs(fract(s.div(9)).sub(0.5)))), pasarela = vec3(0.07, 0.075, 0.085).mul(step(0.4, fract(s.mul(0.8))).mul(0.8).add(0.6));
    c.colorNode = base.mul(es(0)).add(chapa.mul(es(1)).add(mix(tabla, vec3(0.55, 0.52, 0.45), cincha).mul(es(2))).add(mix(pasarela, lomo, smoothstep(1.1, 1.2, a)).mul(es(3))).mul(gasto));
  }
  /** Copia de un material con sus nodos. */
  private clon(m: any): any { const c = m.clone(); for (const k of Object.keys(m)) if (k.endsWith('Node')) c[k] = m[k]; return this.guarda(c); }
  /** Los vehículos, montados con módulos de Blender: cola, costados de 12 m, cabeza tractora, ejes con sus ruedas y escapes. Una malla por clase de módulo, en copias. */
  private carrocerias(): THREE.Mesh[] {
    const { assets: A, mats } = this.X, P = new Map<string, Copia[]>(), pon = (n: string, ...c: Copia) => { const l = P.get(n); l ? l.push(c) : P.set(n, [c]); };
    if (!A.get('cv_poste')) { const B = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z); A.make('cv_poste', [[B(0.32, 3.9, 0.32, -1.1, -0.1, 0), 'steel'], [B(0.32, 3.9, 0.32, 1.1, -0.1, 0), 'steel'], [B(5.3, 0.36, 0.7, 0, 1.45, 0), 'metal_painted'], [B(5.3, 0.36, 0.7, 0, 6.55, 0), 'metal_painted'], [B(0.36, 5.4, 0.7, -2.5, 4, 0), 'metal_painted'], [B(0.36, 5.4, 0.7, 2.5, 4, 0), 'metal_painted'], [B(4.8, 4.9, 0.12, 0, 4, -0.3), 'rubber'], [B(2.4, 0.3, 0.3, 0, -1.2, 0), 'steel']]); }
    this.lv.vagones!.forEach((v, i) => {
      const { s0, s1, x0, x1, y } = v, w = x1 - x0, m = (x0 + x1) / 2, r = mulberry(i * 31 + 7), f = m < 0 ? -1 : 1, q = r(), T = PINTURA[Math.floor(r() * PINTURA.length)]!, gris: [number, number, number] = [0.7, 0.68, 0.72], b = v.clase === 'barcaza';
      const cuerpo = b ? 'cv_barcaza' : v.clase === 'cisterna' ? 'cv_cisterna' : v.clase === 'plataforma' ? (q < 0.5 ? 'cv_plata' : 'cv_volquete') : q < 0.36 ? 'cv_caja' : q < 0.7 ? 'cv_tren' : 'cv_lona', cola = b ? 'cv_barcaza_cola' : v.clase === 'cisterna' ? 'cv_cisterna_cola' : v.clase === 'plataforma' ? 'cv_plata_cola' : 'cv_caja_cola';
      const ky = (y - SUELO) / (v.clase === 'caja' ? 9.3 : v.clase === 'cisterna' ? 8.15 : 7), a = s0 + 0.6, z = s1 - 7.5, n = Math.max(1, Math.round((z - a) / 12)), l = (z - a) / n;
      pon(cola, s0 + 0.15, m, 0, 1, 1, ky, i, 0, ...T); for (let k = 0; k < n; k++) pon(cuerpo, a + k * l, m, 0, l / 12, 1, ky, i, 0, ...T);
      for (const x of b ? [-6.5, 6.5] : [m]) pon('cv_cabeza', s1 - 7.4, x, 0, 1, Math.min(1, w / 7), Math.min(1.12, ky), i, 0, ...T);
      const ejes = [s0 + 7]; for (let s = s0 + 42; s < s1 - 40; s += b ? 26 : 34) ejes.push(s); ejes.push(s1 - 17); for (const d of [-1, 1]) { const X = d < 0 ? x0 - 0.45 : x1 + 0.45; for (const s of ejes) { pon('cv_ejes', s, X, 0, d, d, 1, i, 0, ...gris); for (const k of [-3.6, 0, 3.6]) pon('cv_rueda', s + k, X - d * 0.66, RUEDA, d, d, 1, i, 1, ...T); } pon('cv_rueda', s1 - 0.9, X - d * 0.9, RUEDA, d, d, 1, i, 1, ...T); }
      for (const d of b ? [-1, 1] : [f]) { const X = d < 0 ? x0 - 0.95 : x1 + 0.95; pon('cv_escape', s1 - 11, X, y - SUELO, 1, 1, 1, i, 0, ...gris); if (especial(v)) for (const [s, e] of carteles(v, d)) pon('cv_poste', s, e < 0 ? x0 - 3.6 : x1 + 3.6, y - SUELO, 1, ALTO_CARTEL, 1.3, i, 0, ...gris); }
    });
    const o: THREE.Mesh[] = [], I: V = attribute('aI', 'vec4'), J: V = attribute('aJ', 'vec4'), Q: V = attribute('aT', 'vec4'), sl: V = attribute('aSlot', 'vec4'), pg = positionGeometry, vg = int(J.z.add(0.5));
    const sitio = (antes: boolean): V => { const g = uS.y.mul(0.13), rod = J.w, y = mix(pg.y, pg.y.mul(cos(g)).add(pg.z.mul(sin(g)).mul(I.w)), rod), z = mix(pg.z, pg.z.mul(cos(g)).sub(pg.y.mul(sin(g)).mul(I.w)), rod), tela = step(abs(sl.x.sub(SLOTS.indexOf('fabric'))), 0.25).mul(step(sl.w, 0.5)), S = I.x.sub(z.mul(I.w)), bate = sin(S.mul(1.9).add(uK.element(vg).y.mul(0)).add(uSeg.mul(17)).add(pg.y.mul(0.8))).mul(0.17).add(sin(S.mul(0.7).add(uSeg.mul(9))).mul(0.12)).mul(tela).mul(TSL.sign(pg.x));
      const p = vec3(uO.x.add(I.y).add(pg.x.add(bate).mul(J.x)), uO.y.add(SUELO).add(I.z).add(y.mul(J.y)), uO.z.sub(S)), A = (antes ? uP : uA).element(vg).toVar(), q = lleva(p, A, uE.element(vg)); /* la caja bota sobre la ballesta; la rueda no se despega del suelo */ return vec3(q.x, q.y.sub(A.z.clamp(-0.4, 0.4).mul(rod)).add(sin(uSeg.mul(31).add(S.mul(2.3))).mul(0.035).mul(rod)), q.z).toVar(); };
    const mueve = Fn((_: any, b: any) => { const M = dobla(sitio(false)), hunde = vec3(0, smoothstep(16, 9, TSL.length(M.p.xz.sub((TSL as any).cameraPosition.xz))).mul(step(abs(J.y.sub(ALTO_CARTEL)), 0.01)).mul(16), 0).toVar(); /* el marco del cartel se hunde junto a la cámara mientras su panel se apaga */ if (b.needsPreviousData?.()) positionPrevious.assign(dobla(sitio(true)).p.sub(hunde)); const n = normalLocal.toVar(), g = uS.y.mul(0.13), y = mix(n.y, n.y.mul(cos(g)).add(n.z.mul(sin(g)).mul(I.w)), J.w), z = mix(n.z, n.z.mul(cos(g)).sub(n.y.mul(sin(g)).mul(I.w)), J.w), w = uA.element(vg).w, X = n.x.mul(TSL.sign(J.x)); normalLocal.assign(vira(vec3(X.mul(cos(w)).sub(y.mul(sin(w))), X.mul(sin(w)).add(y.mul(cos(w))), z.mul(TSL.sign(I.w))).toVar(), M)); return M.p.sub(hunde); })();
    const k0 = mats.slot('kit', 0xffffff, this.look) as any, mat = this.clon(k0); mat.name = 'convoy'; mat.positionNode = mueve; const C: V = varying(uC.element(vg)), t: V = varying(Q), s: V = varying(sl), es = (n: string) => step(abs(s.x.sub(SLOTS.indexOf(n))), 0.25), pinta = es('metal_painted').add(es('fabric')).min(1).mul(step(s.w, 0.5)), cola = step(1.5, s.w).mul(step(s.w, 2.5)), baja = smoothstep(4.2, 0, varying(pg.y.add(I.z)));
    // en Móvil las luces por vértice ya ocupan sitio y con estos cuatro envíos pasaba de los dieciséis que caben: pintura y piloto se deciden en el vértice y van en dos
    if (MOVIL) { const ev = (n: string) => step(abs(sl.x.sub(SLOTS.indexOf(n))), 0.25), pt: V = varying(vec4(mix(vec3(1), Q.xyz, ev('metal_painted').add(ev('fabric')).min(1).mul(step(sl.w, 0.5))), pg.y.add(I.z))), co: V = uC.element(vg), pil: V = varying(vec4(mix(vec3(2.6, 0.12, 0.05), co.xyz.mul(1.6), co.w), step(1.5, sl.w).mul(step(sl.w, 2.5)))); mat.colorNode = vec3(k0.colorNode).mul(pt.xyz).mul(mix(vec3(1), vec3(0.9, 0.74, 0.68), smoothstep(4.2, 0, pt.w).mul(0.7))); mat.emissiveNode = mix(vec3(k0.emissiveNode), pil.xyz, pil.w); }
    else { mat.colorNode = vec3(k0.colorNode).mul(mix(vec3(1), t.xyz, pinta)).mul(mix(vec3(1), vec3(0.9, 0.74, 0.68), baja.mul(0.7))); mat.emissiveNode = mix(vec3(k0.emissiveNode), mix(vec3(2.6, 0.12, 0.05), C.xyz.mul(1.6), C.w), cola); }
    const m1 = this.guarda(new THREE.MeshBasicNodeMaterial()); m1.name = 'convoy atrás'; m1.positionNode = mueve; m1.colorNode = mix(t.xyz.mul(0.09).mul(max(normalLocal.y, 0).add(0.5)), vec3(1.6, 1.3, 0.9), step(0.5, s.w).mul(step(s.w, 1.5))); this.atras = m1;
    for (const [n, L] of P) { const pz = A.get(n); if (!pz) continue; L.sort((a, b) => a[0] - b[0]); for (const l of [0, 1] as const) {
      const g0 = pz.lod[l][0]!.geo, G = this.guarda(new THREE.InstancedBufferGeometry()); G.index = g0.index; for (const k of ['position', 'normal', 'color', 'aSlot']) G.setAttribute(k, g0.attributes[k]!); if (!g0.attributes.uv) g0.setAttribute('uv', new THREE.BufferAttribute(new Uint8Array(g0.attributes.position!.count * 4), 4, true)); G.setAttribute('uv', g0.attributes.uv!); /* algo del motor lo pide y avisa por consola si falta */ let M = 1; for (let i = 0, j = 0; i < L.length; i++) { while (L[i]![0] - L[j]![0] > (l ? LEJOS : CERCA) + 300) j++; M = Math.max(M, i - j + 1); }
      const I = [4, 4, 4].map((w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(M * w), w); a.setUsage(THREE.DynamicDrawUsage); return a; }); G.setAttribute('aI', I[0]!); G.setAttribute('aJ', I[1]!); G.setAttribute('aT', I[2]!); G.instanceCount = 1; const q = new THREE.Mesh(G, mat); q.name = `${n} ${l}`; q.frustumCulled = false; q.matrixAutoUpdate = false; q.castShadow = !l; q.receiveShadow = true; o.push(q); this.tandas.push({ L, m: q, I, de: l ? CERCA : -160, a: l ? LEJOS : CERCA });
    } } this.ventana(0); return o;
  }
  private atras: THREE.Material | null = null; private vent = -1e9;
  /** Mete en cada malla las copias que caen en su ventana. Solo al avanzar 50 m: el resto de fotogramas no viaja nada. */
  private ventana(s: number) { if (Math.abs(s - this.vent) < 50) return; this.vent = s; for (const T of this.tandas) { let n = 0; const [I, J, Q] = T.I.map((a) => a.array as Float32Array) as [Float32Array, Float32Array, Float32Array], M = T.I[0]!.count; for (const c of T.L) { const d = c[0] - s; if (d < T.de || n >= M) continue; if (d >= T.a) break; const k = n * 4; I[k] = c[0]; I[k + 1] = c[1]; I[k + 2] = c[2]; I[k + 3] = c[3]; J[k] = c[4]; J[k + 1] = c[5]; J[k + 2] = c[6]; J[k + 3] = c[7]; Q[k] = c[8]; Q[k + 1] = c[9]; Q[k + 2] = c[10]; n++; } (T.m.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(1, n); T.m.visible = n > 0; for (const a of T.I) a.needsUpdate = true; } }
  /** El monitor trasero tiene su propia escena: allí también se mueven los vehículos y corre la calzada. */
  private espejo() {
    const R = this.X.rear, hechos = new Map<any, any>(); R.traverse((o: any) => { if (!o.isMesh || !o.geometry.attributes.vg) return; this.endereza(o.geometry); o.frustumCulled = false; let c = hechos.get(o.material); if (!c) { c = this.clon(o.material); c.positionNode = muevelo(); hechos.set(o.material, c); } o.material = c; });
    const g = new THREE.Group(); g.name = 'convoy atrás'; for (const T of this.tandas) if (T.de < 0) { const m = new THREE.Mesh(T.m.geometry, this.atras!); m.frustumCulled = false; m.matrixAutoUpdate = false; g.add(m); } const c = this.root.children.find((o) => o.name === 'carretera') as THREE.Mesh, k = this.guarda(new THREE.MeshBasicNodeMaterial()); k.name = 'calzada atrás'; k.positionNode = (c.material as any).positionNode; k.colorNode = vec3((c.material as any).colorNode).mul(0.4); const m = new THREE.Mesh(c.geometry, k); m.frustumCulled = false; m.matrixAutoUpdate = false; g.add(m); R.add(g);
  }
  /** Los avisos: cartel grande por fuera en las dos puntas de lo que se va a mover, con un haz encima, y la trasera entera del mismo color. Fondo lleno y símbolo oscuro desde que se ve: doble galón, se va; eslabón roto, se descuelga; flecha, cambia de fila; aspa, se suelta. Al avisar late. Lo que no se mueve no lleva cartel. */
  private paneles(): THREE.Mesh {
    const p: number[] = [], u: number[] = [], g: number[] = [], c: number[] = [], ix: number[] = [], o = this.o; this.lv.vagones!.forEach((v, i) => { if (!especial(v)) return; const f = v.x0 + v.x1 < 0 ? -1 : 1, cod = CODIGO[v.k!], lado = Math.sign(v.d) || 1;
      const cuadro = (s: number, x0: number, x1: number, y0: number, y1: number, tipo: number, ancho = 1, suelto = 0) => { const n = p.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { p.push(o.x + x0 + a * (x1 - x0), o.y + y0 + b * (y1 - y0), o.z - s); u.push((a * 2 - 1) * ancho, b * 2 - 1); g.push(i); c.push(cod, lado, suelto, tipo); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      for (const [s, e] of carteles(v, f)) { const x = e < 0 ? v.x0 - 3.6 : v.x1 + 3.6; cuadro(s, x - 3, x + 3, v.y + 2, v.y + 8.4, 0, 1, 1); cuadro(s, x - 0.5, x + 0.5, v.y + 8.4, v.y + 30, 1); }
      const y0 = Math.max(SUELO + 2.2, v.y - 5.8), y1 = v.y - 0.7, k = (v.x1 - v.x0) / (y1 - y0); cuadro(v.s0 - 0.5, v.x0, v.x1, y0, y1, 0, k); });
    const G = this.guarda(new THREE.BufferGeometry()); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('vg', new THREE.Float32BufferAttribute(g, 1)); G.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); G.setIndex(ix);
    const m = this.guarda(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.name = 'panel'; m.fog = false; m.forceSinglePass = true; m.positionNode = muevelo(positionGeometry);
    const q: V = varying(attribute('uv', 'vec2')), t: V = varying(attribute('color', 'vec4')), C: V = varying(uC.element(suyo())), K: V = varying(uK.element(suyo()));
    const es = (k: number) => step(abs(t.x.sub(k)), 0.5), ax = abs(q.x), galon = (y0: number) => step(abs(q.y.sub(y0).add(ax.mul(0.75))), 0.17).mul(step(ax, 0.68)), dentro = step(max(ax, abs(q.y)), 0.8);
    const lx = q.x.mul(t.y), flecha = max(step(abs(q.y), 0.17).mul(step(-0.75, lx)).mul(step(lx, 0.15)), step(0.05, lx).mul(step(lx.add(abs(q.y).mul(0.95)), 0.78)));
    const R = TSL.length(TSL.vec2(ax.sub(0.42), q.y)), eslabon = step(abs(R.sub(0.29)), 0.11).mul(step(0.24, ax)).add(step(abs(q.x.add(q.y.mul(0.35))), 0.09).mul(step(abs(q.y), 0.8))).min(1), aspa = step(abs(ax.sub(abs(q.y))), 0.2).mul(dentro);
    const dibujo = es(1).mul(max(galon(0.72), galon(0.12))).add(es(2).mul(eslabon)).add(es(3).mul(flecha)).add(es(4).mul(aspa)).min(1), late = K.w.mul(sin(K.y.mul(16)).mul(0.5).add(0.9)), fondo = es(1).mul(vec3(0.04, 1.35, 0.3)).add(es(2).mul(vec3(1.7, 0.05, 0.03))).add(es(3).mul(vec3(1.9, 0.8, 0.02))).add(es(4).mul(vec3(1.5, 1.4, 1.35))), tinta = mix(vec3(0.01, 0.01, 0.012), vec3(1.5, 0.03, 0.02), es(4));
    const panel = mix(fondo, tinta, dibujo).mul(late.add(1)), sube = smoothstep(1, -1, q.y), haz = C.xyz.mul(C.w).mul(sube).mul(smoothstep(1, 0, ax)).mul(0.8);
    m.colorNode = mix(panel, haz, t.w); m.opacityNode = mix(mix(float(1), smoothstep(9, 16, TSL.length(TSL.positionWorld.sub((TSL as any).cameraPosition))), t.z), C.w.mul(sube).mul(smoothstep(1, 0.2, ax)).mul(0.75), t.w);
    const M = new THREE.Mesh(G, m); M.name = 'paneles'; M.frustumCulled = false; M.matrixAutoUpdate = false; M.castShadow = false; M.renderOrder = 3; return M;
  }
  /** Altura del suelo a los lados según el sitio: sal lisa, paredes de montaña con su barranco bajo el puente, o dunas. `S`, metro del suelo. */
  private alto(x: V, S: V): V {
    const a = abs(x), N = (kx: number, ks: number, z: number): V => mx_noise_float(vec3(x.mul(kx), S.mul(ks), z)), fuera = smoothstep(24, 60, a);
    if (this.sitio === 0) return N(0.02, 0.016, 0).mul(1.5).sub(0.5).mul(fuera);
    if (this.sitio === 2) return N(0.013, 0.021, 0).mul(9).add(N(0.05, 0.06, 3).mul(2)).add(1.5).mul(fuera);
    const w = mod(S, TUNEL.cada), tun = smoothstep(TUNEL.s - 50, TUNEL.s + 30, w).mul(smoothstep(TUNEL.s + TUNEL.largo + 50, TUNEL.s + TUNEL.largo - 30, w)), pu = smoothstep(PUENTE.s - 34, PUENTE.s - 6, w).mul(smoothstep(PUENTE.s + PUENTE.largo + 34, PUENTE.s + PUENTE.largo + 6, w));
    const cresta = abs(N(0.0052, 0.0044, 0)).oneMinus(), monte = smoothstep(30, 330, a).mul(cresta.mul(cresta).mul(210).add(30)).add(pow(abs(N(0.021, 0.018, 5)).oneMinus(), 2).mul(52).mul(smoothstep(27, 74, a))).add(N(0.06, 0.06, 9).mul(5).mul(fuera)).add(tun.mul(smoothstep(27, 66, a)).mul(46));
    return mix(monte, monte.mul(smoothstep(90, 420, a)).sub(smoothstep(19.5, 34, a).mul(120).mul(smoothstep(560, 160, a))), pu);
  }
  /** Calzada, rayas, arcén y llano, en una sola lámina que sigue a la nave a saltos de una fila: las filas no se despegan del suelo que corre. */
  private carretera(): THREE.Mesh {
    const h = this.sitio, [ANCHO, LARGO, FILAS, COLS] = ([[4600, 5600, 140, 90], [900, 2550, 170, 112], [800, 1700, 110, 90]] as const)[h]!, celda = LARGO / FILAS;
    const g = this.guarda(new THREE.PlaneGeometry(1, 1, COLS, FILAS).rotateX(-Math.PI / 2)), m = this.guarda(new THREE.MeshStandardNodeMaterial()), q = positionGeometry, u = q.x.mul(2), x = TSL.sign(u).mul(pow(abs(u), 2.4)).mul(ANCHO), d = float(0.5).sub(q.z).mul(LARGO).sub(ATRAS + 60).sub(mod(uS.y, celda)), s = d.add(uS.y); m.name = 'carretera';
    m.positionNode = Fn((_: any, b: any) => { const S = uS.x.add(d).toVar(), h = this.alto(x, s).add(SUELO).toVar(), X = x.toVar(); if (b.needsPreviousData?.()) positionPrevious.assign(posa(S.add(uS.z), X, h).p); return posa(S, X, h).p; })(); const eje = (k: 'R' | 'U'): V => varying(Fn(() => posa(uS.x.add(d), x, float(0))[k])()), ejes = { R: eje('R'), U: eje('U') };
    const X: V = varying(x), S: V = varying(s), D: V = varying(d), a = abs(X), e = 5, Hv: V = varying(this.alto(x, s)), nv: V = varying(vec3(this.alto(x.sub(e), s).sub(this.alto(x.add(e), s)), float(e * 2), this.alto(x, s.add(e)).sub(this.alto(x, s.sub(e))))), n1 = mx_noise_float(vec3(X.mul(0.35), S.mul(0.06), 0)).toVar(), n2 = mx_noise_float(vec3(X.mul(1.6), S.mul(0.5), 5)).mul(smoothstep(260, 60, D)).toVar(), lej = smoothstep(500, 90, D);
    const raya = (c: V, w: number) => smoothstep(D.mul(0.0016).add(w + 0.08), float(w), abs(a.sub(c))), guion = step(fract(S.div(14)), 0.42), via = smoothstep(18.6, 18, a), bache = smoothstep(0.9, 0.5, abs(fract(S.div(22)).sub(0.5).mul(22))).mul(via).mul(lej), N0 = normalize(nv); let N: V = N0;
    // culebras de polvo que cruzan la calzada, más cuanto más cerca de la tormenta
    const cul = smoothstep(0.12, 0.62, mx_noise_float(vec3(X.mul(0.11).add(S.mul(0.02)).sub(uSeg.mul(1.7)), S.mul(0.012), 2)).add(mx_noise_float(vec3(X.mul(0.5).sub(uSeg.mul(4)), S.mul(0.05), 6)).mul(0.4))).mul([0.4, 0.12, 0.85][h]!);
    const T = new THREE.Color(this.look.fog).lerp(new THREE.Color(this.look.fogSun), 0.45), rod = smoothstep(1.6, 0, abs(abs(a.sub(6.5)).sub(3))).mul(0.35), asf = vec3(0.045, 0.047, 0.052).mul(n1.mul(0.35).add(n2.mul(0.25)).add(1).sub(rod)), blanca = raya(float(16.4), 0.22).add(raya(float(15), 0.16).mul(guion)).add(raya(float(0), 0.2).mul(guion)).min(1);
    let suelo: V, rug: V = float(0.92), met: V = float(0);
    if (h === 0) {
      // costra de sal: placas con el borde levantado, rodadas viejas, charcos que hacen de espejo y una vía de tren
      const pl = (k: number) => (TSL as any).mx_worley_noise_float(vec3(X.mul(k), S.mul(k), 0)), g1 = smoothstep(0.5, 0.78, pl(0.11)).mul(smoothstep(900, 200, D)), g2 = smoothstep(0.5, 0.75, pl(0.42)).mul(lej), mancha = mx_noise_float(vec3(X.mul(0.006), S.mul(0.0035), 4)).toVar(), agua = smoothstep(0.16, 0.24, mancha.add(n1.mul(0.05))).mul(smoothstep(27, 34, a)).toVar(), hue = smoothstep(0.32, 0.18, abs(fract(X.add(mx_noise_float(vec3(S.mul(0.004), 1, 0)).mul(26)).mul(0.052)).sub(0.5))).mul(smoothstep(0.05, 0.3, mx_noise_float(vec3(X.mul(0.02), S.mul(0.002), 8)))).mul(smoothstep(700, 100, D));
      const sal = vec3(0.62, 0.55, 0.56).mul(n1.mul(0.13).add(n2.mul(0.2)).add(mancha.mul(0.3)).add(0.86)).mul(hue.mul(0.32).oneMinus()).add(vec3(0.16, 0.14, 0.14).mul(g1.add(g2.mul(0.6))));
      const r = X.sub(46), bal = smoothstep(4.2, 3, abs(r)), tra = step(fract(S.mul(0.8)), 0.4).mul(step(abs(r), 1.9)).mul(lej), hie = smoothstep(D.mul(0.0012).add(0.2), float(0.12), abs(abs(r).sub(1.1)));
      suelo = mix(mix(mix(sal, vec3(0.07, 0.06, 0.075), agua), vec3(0.2, 0.165, 0.16).mul(n2.mul(0.8).add(0.9)), bal), vec3(0.07, 0.05, 0.045), bal.mul(tra)); suelo = mix(suelo, vec3(0.6, 0.52, 0.46), hie); rug = mix(mix(float(0.86), float(0.045), agua.mul(bal.oneMinus())), float(0.22), hie); met = hie.mul(0.9);
    } else if (h === 1) {
      const t = this.X.mats.tri('rock', { tile: 13, pos: vec3(X, Hv, S), nor: N }), fino = mx_noise_float(vec3(X.mul(0.09), Hv.mul(0.16), S.mul(0.07))).toVar(), fino2 = mx_noise_float(vec3(X.mul(0.2), Hv.mul(0.35), S.mul(0.17).add(9))).toVar(), lum = pow(vec3(t.col), vec3(1.5)).mul(1.5), nieve = smoothstep(0.66, 0.84, N.y.add(fino.mul(0.35)).add(fino2.mul(0.2))).mul(smoothstep(26, 90, Hv.add(n1.mul(18)))), t2 = mx_noise_float(vec3(X.mul(0.02), Hv.mul(0.09), S.mul(0.02))).mul(0.3).add(0.95);
      suelo = mix(lum.mul(vec3(0.6, 0.62, 0.74)).mul(t2.add(fino.mul(0.5)).add(fino2.mul(0.35))), vec3(0.62, 0.68, 0.8), nieve.mul(0.85)); rug = mix(float(0.9), float(0.6), nieve); N = normalize(N0.add(vec3(n2.mul(0.18), 0, n1.mul(0.16)))).add(vec3(fino.mul(0.55), 0, fino2.mul(0.55)).mul(smoothstep(24, 40, a)));
    } else suelo = vec3(T.r * 0.55 + 0.05, T.g * 0.5 + 0.035, T.b * 0.42 + 0.025).mul(n1.mul(0.3).add(n2.mul(0.25)).add(0.8).add(sin(S.mul(0.55).add(X.mul(0.3)).add(n1.mul(3))).mul(0.12).mul(lej)));
    const polvo = h === 0 ? vec3(0.5, 0.42, 0.43) : h === 1 ? vec3(0.3, 0.32, 0.4) : vec3(T.r * 0.7 + 0.05, T.g * 0.6 + 0.04, T.b * 0.5 + 0.03);
    m.colorNode = mix(mix(mix(asf, vec3(0.62, 0.6, 0.54), blanca.mul(0.9)).mul(bache.mul(-0.5).add(1)), polvo, cul), suelo, via.oneMinus()); m.roughnessNode = mix(rug, float(h === 1 ? 0.62 : 0.72), via); m.metalnessNode = met.mul(via.oneMinus()); m.normalNode = TSL.transformNormalToView(normalize(vira(mix(N, vec3(0, 1, 0), via).toVar(), ejes)));
    const o = new THREE.Mesh(g, m); o.name = 'carretera'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = true; o.castShadow = false; return o;
  }
  /** Copias que pasan corriendo y vuelven a salir por delante. `l`: [metro, x, tamaño, giro, alto]. La malla, con el origen en la calzada y el avance hacia -z. `eje`: gira sobre ese punto (alto, fondo), como las aspas. */
  private corre(g: THREE.BufferGeometry, m: any, l: number[][], nombre: string, L = VUELTA, crece = true, eje?: [number, number]): THREE.Mesh {
    const G = this.guarda(new THREE.InstancedBufferGeometry()); G.index = g.index; for (const k of Object.keys(g.attributes)) G.setAttribute(k, g.attributes[k]!); G.instanceCount = l.length; G.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(l.flatMap((q) => [q[0]!, q[1]!, q[2]!, q[3]!])), 4)); G.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(l.map((q) => q[4] ?? 0)), 1)); this.guarda(m); m.name = nombre;
    const I: V = attribute('aI', 'vec4'), H: V = attribute('aH', 'float'), u = L === VUELTA ? uVuelta : uS.w; m.positionNode = Fn((_: any, b: any) => {
      const d = mod(I.x.sub(u).add(L + ATRAS), L).sub(ATRAS).toVar(), c = cos(I.w), s = sin(I.w), q = positionGeometry.toVar(), n = normalLocal.toVar(), sale = crece ? smoothstep(L - ATRAS, L - ATRAS - 350, d) : float(1);
      if (eje) { const w = uSeg.mul(0.8).add(I.x), k = cos(w), z = sin(w); q.assign(vec3(q.x.mul(k).sub(q.y.mul(z)), q.x.mul(z).add(q.y.mul(k)).add(eje[0]), q.z.add(eje[1]))); n.assign(vec3(n.x.mul(k).sub(n.y.mul(z)), n.x.mul(z).add(n.y.mul(k)), n.z)); } const M = uS.x.add(d), hay = (a: V, z: V) => step(a, M).mul(step(M, z)); q.mulAssign(I.z.mul(nombre === 'guardarrail' ? float(1) : step(120, abs(I.y)).add(hay(uLibre.x, uLibre.y).add(hay(uLibre.z, uLibre.w)).oneMinus()).min(1)));
      const X = I.y.add(q.x.mul(c)).add(q.z.mul(s)).toVar(), Y = H.add(SUELO).add(q.y.mul(sale)).toVar(), S = uS.x.add(d).sub(q.z.mul(c)).add(q.x.mul(s)).toVar(), J = posa(S, X, Y); normalLocal.assign(vira(vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s))).toVar(), J));
      if (b.needsPreviousData?.()) positionPrevious.assign(posa(S.add(uS.z), X, Y).p); return J.p;
    })();
    const o = new THREE.Mesh(G, m); o.name = nombre; o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = false; o.receiveShadow = false; return o;
  }
  private paisaje(): THREE.Object3D[] {
    const h = this.sitio, { assets: A, mats } = this.X, r = mulberry(1010 + h), rango = (a: number, b: number) => a + (b - a) * r(), cada = (d: number, L = VUELTA) => Array.from({ length: Math.round(L / d) }, (_, i) => [i * d, 0, 1, 0]), O = new THREE.Vector3(0, -SUELO, 0), dentro = (q: number[], T: { s: number; largo: number }, m: number) => q[0]! > T.s - m && q[0]! < T.s + T.largo + m, /** nada del arcén dentro del túnel ni en el puente */ claro = (l: number[][]) => (h === 1 ? l.filter((q) => !dentro(q, TUNEL, 40) && !dentro(q, PUENTE, 30)) : l);
    const hecho = (f: (c: Chapa) => void) => { const c = new Chapa(O); f(c); return this.guarda(c.build()); }, mat = (luz = 1) => { const m = new THREE.MeshStandardNodeMaterial(), c: V = varying(attribute('color', 'vec4')); m.colorNode = c.xyz; m.emissiveNode = c.xyz.mul(step(0.5, c.w)).mul(luz); m.roughness = 0.6; m.metalness = 0.3; return m; }, Y = SUELO, gris = [0.4, 0.42, 0.44], osc = [0.14, 0.15, 0.17], Z: THREE.Object3D[] = [];
    const pieza = (n: string, l: number[][], L = VUELTA, crece = true, eje?: [number, number], k: 0 | 1 = 0, tono = 0xffffff) => { const g = A.get(n)?.lod[k][0]?.geo; if (!g || !l.length) return; const o = this.corre(g, this.clon(mats.slot('kit', tono, this.look)), l, n, L, crece, eje); Z.push(o); return o; };
    // guardarraíl, farolas con el brazo hacia la calzada y pórticos muy por encima de donde se vuela
    const rail = hecho((c) => { for (const d of [-1, 1]) { const x = d * 20; c.caja(-6, 6, x - 0.12, x + 0.12, Y + 0.8, Y + 1.5, gris); for (const s of [-6, -2, 2]) c.caja(s, s + 0.3, x, x + d * 0.4, Y, Y + 1.5, osc); c.caja(-6, -5.6, x - d * 0.3, x - d * 0.14, Y + 1.05, Y + 1.35, [3, 0.7, 0.1], 1); } });
    const farola = hecho((c) => { for (const d of [-1, 1]) { const x = d * 24; c.caja(-0.3, 0.3, x - 0.3, x + 0.3, Y, Y + 21, osc); c.caja(-0.2, 0.2, Math.min(x, x - d * 6), Math.max(x, x - d * 6), Y + 20.4, Y + 21, osc); c.caja(-1.2, 1.2, Math.min(x - d * 3, x - d * 6.4), Math.max(x - d * 3, x - d * 6.4), Y + 20, Y + 20.4, [4, 2.6, 1.2], 1); } });
    // el travesaño, siempre 14 m por encima del vagón más alto del mapa: el paisaje corre a su aire y un pórtico puede tocar en cualquier metro
    const V0 = Y + Math.max(26, this.lv.blocks.reduce((a, b) => (b.role === 'floor' ? Math.max(a, b.y0) : a), 0) + 14 - Y), pata = V0 - Y > 30 ? 1.7 : 1;
    const portico = hecho((c) => { for (const d of [-1, 1]) c.caja(-pata, pata, d * 25 - pata, d * 25 + pata, Y, V0 + 4, osc); for (const y of [0, 3.4]) c.caja(-0.8, 0.8, -26, 26, V0 + y, V0 + y + 0.7, osc); for (let x = -24; x < 24; x += 4) c.caja(-0.3, 0.3, x, x + 0.5, V0, V0 + 3.6, osc); for (const x of [-13, 13]) c.caja(0.9, 1.1, x - 7, x + 7, V0 - 1, V0 + 4.5, [0.03, 0.2, 0.32]); });
    Z.push(this.corre(rail, mat(), cada(12), 'guardarrail'), this.corre(farola, mat(), claro(cada([90, 45, 120][h]!, TUNEL.cada)), 'farolas', TUNEL.cada), this.corre(portico, mat(), claro(cada(600, TUNEL.cada).map((q) => [q[0]! + 150, 0, 1, 0])), 'porticos', TUNEL.cada));
    // línea de alta tensión con sus cables colgando de torre a torre
    const linea = (x: number) => { pieza('cv_torre', cada(225).map((q) => [q[0]!, x, 1, 0]), VUELTA, false); const cab = hecho((c) => { for (const [y, w] of [[37.6, 13], [45.6, 10.5], [53.6, 8], [62, 0]] as const) for (const d of w ? [-1, 1] : [1]) { let p: number[] = []; for (let k = 0; k <= 10; k++) { const t = k / 10, yy = Y + y - 11 * 4 * t * (1 - t), n = [c.v(t * 225, d * w, yy - 0.13, [0, 1, 0], [0.03, 0.03, 0.035]), c.v(t * 225, d * w, yy + 0.13, [0, 1, 0], [0.03, 0.03, 0.035])]; if (k) c.i.push(p[0]!, n[0]!, n[1]!, p[0]!, n[1]!, p[1]!); p = n; } } }), cm = mat(); cm.side = THREE.DoubleSide; Z.push(this.corre(cab, cm, cada(225).map((q) => [q[0]!, x, 1, 0]), 'cables', VUELTA, false)); };
    const rocas = (n: number, x0: number, x1: number, k0: number, k1: number) => { for (const [i, k] of ['boulder_a', 'boulder_b'].entries()) pieza(k, claro(Array.from({ length: n }, (_, j) => [(j + 0.5 * i) * (TUNEL.cada / n) + rango(-8, 8), (r() < 0.5 ? 1 : -1) * rango(x0, x1), rango(k0, k1), rango(0, 6), -0.6])), TUNEL.cada, true, undefined, 1, [0xb09aa0, 0x7480a0, 0xa06a50][h]); };
    if (h === 0) {
      linea(78); const mo = Array.from({ length: 9 }, (_, i) => [i * 200 + rango(-40, 40), (i % 3 === 2 ? -1 : 1) * rango(180, 520), rango(0.9, 1.25), rango(-0.35, 0.35)]); pieza('cv_molino', mo); pieza('cv_aspas', mo, VUELTA, true, [122.4, -6.6]);
      pieza('cv_paso', [[900, 0, 1, 0], [2700, 0, 1, 0]], TUNEL.cada); rocas(34, 30, 160, 0.5, 1.6); pieza('container', Array.from({ length: 26 }, (_, i) => [i * 138 + rango(-30, 30), (i % 2 ? 1 : -1) * rango(27, 36), rango(1.2, 1.7), rango(0, 6), -0.4]), TUNEL.cada, true, undefined, 1);
      pieza('cv_grua', [[1500, -92, 1, 0.5], [3300, 128, 1, -0.4]], TUNEL.cada); pieza('cv_torreta', [[2100, -70, 1, 2.2, 2]], TUNEL.cada);
    } else if (h === 1) {
      rocas(70, 25, 70, 0.8, 3.2); const n = PUENTE.largo / 60; pieza('cv_puente', Array.from({ length: n }, (_, i) => [PUENTE.s + 30 + i * 60, 0, 1, 0]), TUNEL.cada, false);
      // túnel: aros de hormigón con dos líneas de luz, boca de obra y el monte por encima
      const R = 27, aro = hecho((c) => { const N = 14, q: number[] = []; for (const s of [-10, 10]) for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI; q.push(c.v(s, Math.cos(a) * R, Y + Math.sin(a) * R * 1.15, [-Math.cos(a), -Math.sin(a), 0], k % 7 === 0 ? [0.12, 0.13, 0.14] : [0.2, 0.2, 0.2])); } for (let k = 0; k < N; k++) { const a = q[k]!, b = q[k + 1]!, d = q[k + N + 1]!, e = q[k + N + 2]!; c.i.push(a, b, e, a, e, d); } c.caja(-10, -8.6, -R, -R + 1.6, Y, Y + 17, osc); c.caja(-10, -8.6, R - 1.6, R, Y, Y + 17, osc); for (const d of [-1, 1]) { c.caja(-6, 4, d * 25 - 0.3, d * 25 + 0.3, Y + 9, Y + 9.7, [5, 2.6, 0.8], 1); c.caja(-3, 3, d * 13 - 0.8, d * 13 + 0.8, Y + 26.4, Y + 26.8, [4.4, 3.6, 2.6], 1); } });
      const tm = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), tc: V = varying(attribute('color', 'vec4')), tp: V = varying(positionGeometry); /* sin sol: la luz es la de sus dos líneas */ tm.colorNode = mix(tc.xyz.mul(vec3(1, 0.62, 0.34)).mul(smoothstep(9, 0, abs(tp.y.sub(9.4))).mul(0.55).add(smoothstep(12, 30, tp.y).mul(0.3)).add(0.09)).mul(mx_noise_float(tp.mul(vec3(0.4, 0.15, 0.4))).mul(0.4).add(1)), tc.xyz, step(0.5, tc.w)); const tun = this.corre(aro, tm, Array.from({ length: TUNEL.largo / 20 }, (_, i) => [TUNEL.s + 10 + i * 20, 0, 1, 0]), 'tunel', TUNEL.cada, false); tun.castShadow = true;
      const arco = (w: number, a: number): THREE.Shape => { const S = new THREE.Shape().moveTo(-w, -6).lineTo(-w, a - 9).lineTo(-w + 9, a).lineTo(w - 9, a).lineTo(w, a - 9).lineTo(w, -6), H = new THREE.Path(); for (let k = 0; k <= 22; k++) { const t = (k / 22) * Math.PI, x = Math.cos(t) * R, y = Math.sin(t) * R * 1.15; k ? H.lineTo(x, y) : H.moveTo(x, y); } H.lineTo(-R, -6).lineTo(R, -6); S.holes.push(H); return S; }, cu = this.guarda(new THREE.ExtrudeGeometry(arco(46, 47), { depth: 16, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 1.2, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -8));
      const bm = new THREE.MeshStandardNodeMaterial(), bp: V = varying(positionGeometry), arc = TSL.length(vec3(bp.x, bp.y.div(1.15), 0)), borde = smoothstep(31.4, 31, arc); bm.colorNode = vec3(this.X.mats.tri('concrete', { tile: 9 }).col).mul(mix(float(0.55), smoothstep(-0.05, 0.05, sin(TSL.atan(bp.y, bp.x).mul(30))).mul(0.5).add(0.45), borde)).mul(smoothstep(0, 46, bp.y).mul(-0.35).add(1)); bm.emissiveNode = vec3(5, 2.4, 0.7).mul(smoothstep(0.35, 0.2, abs(arc.sub(32.4)))).mul(step(0, bp.y)); bm.roughness = 0.85;
      const nx = 26, nz = 44, cg = this.guarda(new THREE.PlaneGeometry(1, 1, nx, nz).rotateX(-Math.PI / 2)), cp = cg.attributes.position!; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i) * 190, s = (0.5 - cp.getZ(i)) * TUNEL.largo, b = Math.min(s, TUNEL.largo - s), n = Math.sin(x * 0.06 + s * 0.031) * 5 + Math.sin(x * 0.13 - s * 0.09) * 3 + Math.sin(s * 0.21 + x * 0.02) * 2, f = Math.min(1, b / 90); cp.setXYZ(i, x, 41 + n * Math.min(1, b / 14) + 46 * f * f * (3 - 2 * f) - Math.max(0, Math.abs(x) - 40) * 0.42, -s); } cg.computeVertexNormals(); const cm = new THREE.MeshStandardNodeMaterial(); cm.colorNode = vec3(this.X.mats.tri('rock', { tile: 22 }).col).mul(vec3(0.62, 0.64, 0.74)); cm.roughness = 0.9;
      const bo = this.corre(cu, bm, [[TUNEL.s, 0, 1, 0], [TUNEL.s + TUNEL.largo, 0, 1, 0]], 'boca', TUNEL.cada, false), ce = this.corre(cg, cm, [[TUNEL.s, 0, 1, 0]], 'cerro', TUNEL.cada, false); this.tunel = [tun, bo]; Z.push(ce, ...this.tunel);
    } else {
      linea(66); rocas(40, 28, 120, 0.6, 2.2); pieza('container', Array.from({ length: 44 }, (_, i) => [i * 81 + rango(-20, 20), (i % 2 ? 1 : -1) * rango(27, 44), rango(1.3, 1.9), rango(0, 6), -1.1]), TUNEL.cada, true, undefined, 1);
      pieza('cv_vagon', Array.from({ length: 12 }, (_, i) => [i * 300 + rango(-60, 60), rango(34, 60), 1.1, rango(-0.9, 0.9), -1.4]), TUNEL.cada); pieza('cv_grua', [[700, 86, 1.1, 0.4], [2500, 92, 1.1, -0.5]], TUNEL.cada); pieza('cv_chimenea', [[1300, 74, 0.8, 1, -4], [3100, 82, 0.9, 2, -6]], TUNEL.cada); pieza('cv_paso', [[1700, 0, 1, 0]], TUNEL.cada);
    }
    return Z;
  }
  /** Saqueadores del convoy: motos y buggies que suben por el arcén y se ponen al lado, por debajo de los techos, y camiones más afuera. Puro adorno: salen del reloj, y nunca pisan una fila ni un panel. */
  private manada: { o: THREE.Object3D; k: number; lado: number; x: number; T: number; f: number; ver: number }[] = [];
  private saqueadores() { const A = this.X.assets, F = [['moto', 1.7, -1, 17.2, 13], ['moto', 1.7, 1, 17.4, 17], ['moto', 1.7, 1, 16.4, 19], ['buggy', 1.6, -1, 17, 23], ['buggy', 1.6, 1, 17, 29], ['truck', 2, 1, 31, 31], ['truck', 2, -1, 31, 37]] as const; for (const [i, [n, k, lado, x, T]] of F.entries()) { if (n === 'truck' && this.sitio === 1) continue; const m = A.mesh('raider_' + n, this.look, 0xffffff, 'raider') as THREE.Object3D | null; if (!m) continue; m.scale.setScalar(k); const o = new THREE.Group(); o.name = 'saqueador'; o.add(m); this.root.add(o); this.manada.push({ o, k, lado, x, T, f: i * 5.3 + 3, ver: 0 }); } }
  private ronda(s: number, t: number, dt: number, P: Particles | null, humea: boolean) { for (const [i, q] of this.manada.entries()) {
    const f = ((t + q.f) % q.T) / q.T, sube = Math.min(1, f / 0.3), baja = Math.max(0, (f - 0.72) / 0.28), e = 1 - (1 - sube) ** 2, d = -70 + e * (100 + 14 * Math.sin(t * 0.7 + i * 2)) + baja * baja * (i % 2 ? 420 : -190), v = Math.sin(t * 1.3 + i * 1.7), x = q.lado * (q.x + 0.9 * v), y = SUELO + 0.05 + 0.09 * Math.abs(Math.sin(t * 9 + i)); q.o.visible = d > -60 && d < 330; if (!q.o.visible) continue;
    this.en(q.o.position, s + d, x, y); q.o.rotation.set(Math.asin(this.m[10]!) + 0.02 * Math.sin(t * 7 + i), -Math.atan2(this.m[9]!, -this.m[11]!) - q.lado * 0.05 * Math.cos(t * 1.3 + i * 1.7), -q.lado * 0.16 * Math.cos(t * 1.3 + i * 1.7) * (q.k < 1.8 ? 1 : 0.2) + Math.asin(this.m[4]!), 'YXZ');
    if (!P || !humea) continue; this.vel.set(0, 2.4, 34); P.emit({ p: this.en(this.q, s + d - 3, x, y + 0.5, this.vel), n: 70 * dt, v: this.vel, vel: 3, spread: 0.9, color: this.humo.set(this.look.fogSun).lerp(DUST, 0.6).multiplyScalar(0.3), alpha: 0.13, size: 1.2, life: 0.9, drag: 0.5 });
    if (sube >= 1 && baja === 0 && (t * 1.1 + i * 0.37) % 1.9 < 0.22) { this.vel.set(-q.lado * 34, 16, -190); P.emit({ p: this.en(this.q, s + d + 2, x, y + 2.6, this.vel), n: 90 * dt, v: this.vel, vel: 3, spread: 0.2, color: this.humo.setRGB(11, 2.6, 0.4), size: 0.12, life: 0.35, drag: 0, stretch: 0.05 }); }
  } }
  /** Al principio de cada fotograma. `s` y `t`, los de la nave ya interpolados. */
  pon(s: number, t: number, st: State, dt: number, P: Particles | null) {
    if (this.propio) return;
    const lv = this.lv, L = lv.vagones!, sigue = this.listo && Math.abs(s - this.s) < 20 && t >= this.t; uS.value.set(s, s + MARCHA * t, sigue ? MARCHA * (t - this.t) : 0, (s + MARCHA * t) % TUNEL.cada); uVuelta.value = (s + MARCHA * t) % VUELTA; this.corrido = uS.value.w; this.s = s; this.t = t; this.listo = true; uSeg.value = t; this.ventana(s);
    this.dentro = this.sitio === 1 && this.corrido > TUNEL.s && this.corrido < TUNEL.s + TUNEL.largo; const falta = (TUNEL.s - this.corrido + TUNEL.cada) % TUNEL.cada; for (const o of this.tunel) o.visible = this.dentro || falta < 1700 || this.corrido < TUNEL.s + TUNEL.largo + 200 && this.corrido > TUNEL.s;
    const i0 = st.mode !== 1 && st.ground >= 0 ? lv.blocks[st.ground]!.vagon ?? -1 : -1; if (i0 !== this.pisado) { if (i0 >= 0) this.bote = t; this.pisado = i0; } this.pol += dt; const humea = this.pol > 0.05; const dp = this.pol; if (humea) this.pol = 0; this.ronda(s, t, dp, P, humea);
    for (let i = 0; i < L.length; i++) {
      const v = L[i]!, A: THREE.Vector4 = uA.array[i], B: THREE.Vector4 = uP.array[i], d = v.k ? desde(lv, st, i, t) : -1, q = donde(lv, st, i, t); B.copy(A);
      const g = i === i0 ? 0.16 * Math.exp(-(t - this.bote) * 4) * Math.cos((t - this.bote) * 15) : 0, w = t * 6.5 + i * 2.1; A.set(q.s, q.x + 0.05 * Math.sin(t * 1.7 + i), q.y - g + 0.035 * Math.sin(w) + 0.02 * Math.sin(w * 2.7), q.giro + 0.0035 * Math.sin(t * 3.1 + i * 1.3)); if (!sigue) B.copy(A);
      uE.array[i].set(this.o.x + (v.x0 + v.x1) / 2, this.o.y + v.y - 5, 0, TECHO[v.clase]); const C: THREE.Vector4 = uC.array[i], K: THREE.Vector4 = uK.array[i];
      if (d < 0 || !v.k) { C.set(0, 0, 0, 0); K.set(0, t % 100, 0, 0); } else { const c = COLOR[v.k], fin = d > v.aviso + (v.k === 'suelta' ? 9 : v.dur), prisa = d > v.aviso - 1 ? 9 : 4, on = v.k === 'suelta' ? (Math.sin(d * prisa * 3) > 0 ? 1 : 0.12) : v.k === 'cruza' ? (Math.sin(d * prisa * 2) > -0.2 ? 1 : 0.1) : 1, k = fin ? Math.max(0, 1 - (d - v.aviso - v.dur) * 2) : Math.min(1, d * 6) * on; C.set(c[0], c[1], c[2], v.alza ? k * 0.3 : k); K.set(CODIGO[v.k], d, Math.sign(v.d) || 1, k > 0.02 || !fin ? 1 : 0); }
      if (P && humea && v.s1 + q.s > s - 30 && v.s0 + q.s < s + 330) this.vivo(v, q.s, q.x, q.y, d, dp, P, s);
    }
  }
  /** Polvo de las ruedas, humo del que tira y chispas del que frena o se suelta. */
  private vivo(v: Vagon, ds: number, dx: number, dy: number, d: number, dt: number, P: Particles, s: number) {
    const q = this.q, m = (v.x0 + v.x1) / 2, f = m < 0 ? -1 : 1, en = (S: number, x: number, y: number) => this.en(q, S + ds, x + dx, y + dy), atras = (k: number, y: number) => { this.vel.set(0, y, MARCHA * k); this.en(this.g, v.s0 + ds, 0, 0, this.vel); return this.vel; }, avisa = d >= 0 && d < v.aviso + v.dur;
    if (v.s0 < s + 220) for (const x of v.clase === 'barcaza' ? [v.x0, v.x1] : [f < 0 ? v.x0 : v.x1]) P.emit({ p: en(v.s0 + 3, x, SUELO + 0.8), n: 55 * dt, v: atras(0.8, 2.5), vel: 4, spread: 1.6, color: this.humo.set(this.look.fogSun).lerp(DUST, 0.6).multiplyScalar(0.3), alpha: 0.12, size: 1.5, life: 1.1, drag: 0.5 });
    if (!avisa) return;
    if (v.k === 'acelera') P.emit({ p: en(v.s1 - 9.5, (f < 0 ? v.x0 : v.x1) + f * 0.9, v.y + 3.6), n: 190 * dt, v: atras(0.35, 15), vel: 3, spread: 0.6, color: this.humo.setRGB(0.02, 0.02, 0.022), alpha: 0.5, size: 1.5, life: 1.2, drag: 0.8 });
    else if (v.k === 'descuelga') for (const x of [v.x0, v.x1]) P.emit({ p: en(v.s0 + 6, x, SUELO + 0.5), n: 420 * dt, v: atras(0.7, 6), vel: 7, spread: 0.6, color: this.humo.setRGB(9, 3, 0.6), size: 0.09, life: 0.6, grav: 14, drag: 0.4, stretch: 0.03 });
    else if (v.k === 'suelta') { const k = d > v.aviso - 1 ? 1600 : 700; for (const S of [v.s1 + 0.5, v.s0 - 0.5]) P.emit({ p: en(S, m, v.y - 0.6), n: k * dt, v: atras(0.4, 10), vel: 12, spread: 1.4, color: this.humo.setRGB(10, 4.6, 1.1), size: 0.1, life: 0.8, grav: 22, drag: 0.4, stretch: 0.03 }); }
  }
  dispose() { this.root.removeFromParent(); for (const x of this.hechas) x.dispose(); for (const c of this.copias.values()) c.dispose(); }
}
const DUST = new THREE.Color(0xb8a58c);
/** Metro de la pista contado desde el sitio de descanso de ese bloque: `s` menos lo que se ha movido su vehículo. */
export const enSuSitio = (lv: Level, st: State, b: Block, s: number) => (b.vagon === undefined ? s : s - donde(lv, st, b.vagon).s);
