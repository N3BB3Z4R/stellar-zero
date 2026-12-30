import * as THREE from 'three/webgpu';
import type { Trozos } from './trozos.ts'; import { topAt } from '../sim/sim.ts';
import type { Block, Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Assets } from './assets.ts';
import { Geo, fbm, mulberry } from './geo.ts';
import { slotCode } from './materials.ts';
import { rodajas } from './tramos.ts';

/** Cómo construye la pista un mundo. Los módulos son piezas del kit (x hacia fuera, z adelante, 0 = lo que se pisa) que se repiten, se estiran y se doblan con la curva. Un mundo sin descripción usa la losa de siempre. */
export interface Arquitectura {
  /** color que tiñe todo el armazón */ tinte: number;
  /** panza: superficie, hondo mínimo y máximo, y lo afilada que es la quilla; `recto`, sin ondas */ perfil: { slot: string; min: number; max: number; filo: number; recto?: boolean; /** con otro suelo debajo, panza fina y sin costillas: colgaban delante de la cámara del que va por abajo */ despeja?: boolean };
  /** módulos del borde por turno y su largo */ borde: { piezas: string[]; largo: number };
  /** costillas por turno, una cada `paso` metros; el módulo llega al borde en x = `ancho` y nace a `hondo` */ costilla: { piezas: string[]; paso: number; ancho: number; hondo: number };
  /** extremos, por ancho de módulo */ salida: { pieza: string; ancho: number }; llegada: { pieza: string; ancho: number };
  /** obstáculo: ancho, largo y alto del módulo, ancho de la banda de aviso si se salta o si no, y su arco: medio ángulo en grados, radio, cuánto se estrecha y altura del centro */ muro: { pieza: string; dim: [number, number, number]; placa: [number, number]; arco: [number, number, number, number] };
  /** pared y techo de túnel */ pared: { pieza: string; dim: [number, number, number] }; techo: { pieza: string; dim: [number, number, number] };
}
export const ARQ: Record<string, Arquitectura> = {
  arrecife: {
    tinte: 0xe9c2c8, perfil: { slot: 'coral', min: 1.3, max: 8, filo: 1.7 }, borde: { piezas: ['arr_labio_a', 'arr_labio_b'], largo: 12 },
    costilla: { piezas: ['arr_costilla_g', 'arr_costilla_p'], paso: 6, ancho: 8, hondo: 4 }, salida: { pieza: 'arr_rotura', ancho: 8 }, llegada: { pieza: 'arr_boca', ancho: 8 },
    muro: { pieza: 'arr_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.715, 0.12] }, pared: { pieza: 'arr_torax_l', dim: [1.2, 5, 5.7] }, techo: { pieza: 'arr_torax_t', dim: [6, 5, 1] },
  },
  presa: {
    tinte: 0xc4b8a4, perfil: { slot: 'concrete', min: 1.9, max: 2.6, filo: 0.75 }, borde: { piezas: ['pre_labio_a', 'pre_labio_b', 'pre_labio_a'], largo: 12 },
    costilla: { piezas: ['pre_costilla_g', 'pre_costilla_p'], paso: 8, ancho: 8, hondo: 4 }, salida: { pieza: 'pre_rotura', ancho: 8 }, llegada: { pieza: 'pre_boca', ancho: 8 },
    muro: { pieza: 'pre_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [58, 4.2, 0.72, 0.1] }, pared: { pieza: 'pre_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'pre_techo', dim: [6, 5, 1] },
  },
  astillero: {
    tinte: 0xc3d3de, perfil: { slot: 'rust', min: 1.5, max: 5, filo: 1.3 }, borde: { piezas: ['ast_labio_a', 'ast_labio_b', 'ast_labio_a'], largo: 12 },
    costilla: { piezas: ['ast_costilla_g', 'ast_costilla_p'], paso: 5, ancho: 8, hondo: 4 }, salida: { pieza: 'ast_rotura', ancho: 8 }, llegada: { pieza: 'ast_boca', ancho: 8 },
    muro: { pieza: 'ast_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.72, 0.1] }, pared: { pieza: 'ast_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'ast_techo', dim: [6, 5, 1] },
  },
  mina: {
    tinte: 0xc9ccd4, perfil: { slot: 'metal_plate', min: 0.3, max: 0.3, filo: 3 }, borde: { piezas: ['min_labio_a', 'min_labio_b', 'min_labio_a'], largo: 12 },
    costilla: { piezas: ['min_costilla_g', 'min_costilla_p'], paso: 6, ancho: 8, hondo: 1.9 }, salida: { pieza: 'min_rotura', ancho: 8 }, llegada: { pieza: 'min_boca', ancho: 8 },
    muro: { pieza: 'min_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.72, 0.1] }, pared: { pieza: 'min_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'min_techo', dim: [6, 5, 1] },
  },
  sillares: {
    tinte: 0xd8c6a8, perfil: { slot: 'rock', min: 0.8, max: 3, filo: 1.4 }, borde: { piezas: ['mon_labio_a', 'mon_labio_b', 'mon_labio_a'], largo: 12 },
    costilla: { piezas: ['mon_costilla_g', 'mon_costilla_p'], paso: 7, ancho: 8, hondo: 3.3 }, salida: { pieza: 'mon_rotura', ancho: 8 }, llegada: { pieza: 'mon_boca', ancho: 8 },
    muro: { pieza: 'mon_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.72, 0.1] }, pared: { pieza: 'mon_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'mon_techo', dim: [6, 5, 1] },
  },
  forja: {
    tinte: 0xc8bcb2, perfil: { slot: 'metal_plate', min: 2.6, max: 0.8, filo: 0.35, recto: true }, borde: { piezas: ['for_labio_a', 'for_labio_b', 'for_labio_a'], largo: 12 },
    costilla: { piezas: ['for_costilla_g', 'for_costilla_p'], paso: 8, ancho: 8, hondo: 4.1 }, salida: { pieza: 'for_rotura', ancho: 8 }, llegada: { pieza: 'for_boca', ancho: 8 },
    muro: { pieza: 'for_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.72, 0.1] }, pared: { pieza: 'for_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'for_techo', dim: [6, 5, 1] },
  },
  ciudad: {
    tinte: 0xc4cad6, perfil: { slot: 'concrete', min: 1.7, max: 0.4, filo: 0.4, recto: true }, borde: { piezas: ['ciu_labio_a', 'ciu_labio_b', 'ciu_labio_c'], largo: 12 },
    costilla: { piezas: ['ciu_costilla_g', 'ciu_costilla_p'], paso: 8, ancho: 8, hondo: 3.2 }, salida: { pieza: 'ciu_rotura', ancho: 8 }, llegada: { pieza: 'ciu_boca', ancho: 8 },
    muro: { pieza: 'ciu_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [20, 8, 1, -3.62] }, pared: { pieza: 'ciu_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'ciu_techo', dim: [6, 5, 1] },
  },
  horizonte: {
    tinte: 0x9488b4, perfil: { slot: 'basalt', min: 0.7, max: 0, filo: 0.6, recto: true }, borde: { piezas: ['hor_labio_a', 'hor_labio_b'], largo: 12 },
    costilla: { piezas: ['hor_costilla_g', 'hor_costilla_p'], paso: 8, ancho: 8, hondo: 3 }, salida: { pieza: 'hor_rotura', ancho: 8 }, llegada: { pieza: 'hor_boca', ancho: 8 },
    muro: { pieza: 'hor_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [14, 11.5, 1, -7.15] }, pared: { pieza: 'hor_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'hor_techo', dim: [6, 5, 1] },
  },
  bosque: {
    tinte: 0xd8d6d2, perfil: { slot: 'snow', min: 1.4, max: 4.6, filo: 1.5 }, borde: { piezas: ['bos_labio_a', 'bos_labio_b', 'bos_labio_a'], largo: 12 },
    costilla: { piezas: ['bos_costilla_g', 'bos_costilla_p'], paso: 7, ancho: 8, hondo: 3.9 }, salida: { pieza: 'bos_rotura', ancho: 8 }, llegada: { pieza: 'bos_boca', ancho: 8 },
    muro: { pieza: 'bos_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.72, 0.1] }, pared: { pieza: 'bos_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'bos_techo', dim: [6, 5, 1] },
  },
  rama: {
    tinte: 0xb09070, perfil: { slot: 'rock', min: 1.6, max: 8.5, filo: 2, despeja: true }, borde: { piezas: ['sel_labio_a', 'sel_labio_b', 'sel_labio_a'], largo: 12 },
    costilla: { piezas: ['sel_costilla_g', 'sel_costilla_p'], paso: 7, ancho: 8, hondo: 4.2 }, salida: { pieza: 'sel_rotura', ancho: 8 }, llegada: { pieza: 'sel_boca', ancho: 8 },
    muro: { pieza: 'sel_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.72, 0.1] }, pared: { pieza: 'sel_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'sel_techo', dim: [6, 5, 1] },
  },
  luna: {
    tinte: 0xe8e6e0, perfil: { slot: 'metal_plate', min: 0.5, max: 0.5, filo: 1.2 }, borde: { piezas: ['lun_labio_a', 'lun_labio_b', 'lun_labio_a'], largo: 12 },
    costilla: { piezas: ['lun_costilla_g', 'lun_costilla_p'], paso: 8, ancho: 8, hondo: 3.4 }, salida: { pieza: 'lun_rotura', ancho: 8 }, llegada: { pieza: 'lun_boca', ancho: 8 },
    muro: { pieza: 'lun_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [70, 4.2, 0.72, 0.1] }, pared: { pieza: 'lun_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'lun_techo', dim: [6, 5, 1] },
  },
  marejada: { // pontones y cubiertas de barco amarrados
    tinte: 0xc4d0d2, perfil: { slot: 'rust', min: 1.3, max: 1.6, filo: 0.5, recto: true }, borde: { piezas: ['mar_labio_a', 'mar_labio_b', 'mar_labio_a', 'mar_labio_c'], largo: 12 },
    costilla: { piezas: ['mar_costilla_g', 'mar_costilla_p'], paso: 6, ancho: 8, hondo: 3.4 }, salida: { pieza: 'mar_rotura', ancho: 8 }, llegada: { pieza: 'mar_boca', ancho: 8 },
    muro: { pieza: 'mar_muro', dim: [6, 5, 4.5], placa: [1.35, 1], arco: [20, 8, 1, -3.62] }, pared: { pieza: 'mar_pared', dim: [1.2, 5, 5.7] }, techo: { pieza: 'mar_techo', dim: [6, 5, 1] },
  },
};
/** Piezas de la pista que hay que pedir junto con otra que ya pide el mundo. */
export const CON: Record<string, string[]> = { coral_arch: [...new Set(Object.values(ARQ.arrecife!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[], pre_pila: [...new Set(Object.values(ARQ.presa!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[], hull_wreck: [...new Set(Object.values(ARQ.astillero!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[], mining_rig: [...new Set(Object.values(ARQ.mina!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[], mon_boca: [...new Set(Object.values(ARQ.sillares!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[] };
for (const [con, m] of [['furnace', 'forja'], ['tower_a', 'ciudad'], ['monolith_a', 'horizonte'], ['mar_faro', 'marejada']] as const) CON[con] = [...new Set(Object.values(ARQ[m]!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[];

/** Malla del armazón: todo con el material del kit, que lee la superficie de cada vértice. Un dibujo por tramo en vez de uno por material. */
export class GeoKit extends Geo {
  private P = new Float32Array(3 * 4096); private N = new Float32Array(3 * 4096); private C = new Float32Array(4 * 4096); private S = new Float32Array(4 * 4096); private n0 = 0; private code = slotCode('coral');
  /** Triángulos de los módulos en malla ligera, y qué trozos del índice completo sustituyen. */ private li: number[] = []; private fuera: [number, number][] = []; private suyo: [number, number][] = [];
  cambia(desde: number, ligera: number[]) { this.fuera.push([desde, this.i.length]); const a = this.li.length; for (const k of ligera) this.li.push(k); this.suyo.push([a, this.li.length]); }
  /** La malla en rodajas a lo largo de la carrera (`tramos.ts`): deja ordenado el índice de `g` y devuelve la ligera, que comparte los vértices, si hay módulos que cambiar. */
  parte(g: THREE.BufferGeometry, A: Float64Array) { const q = rodajas(g.attributes.position!.array, this.i, this.fuera, this.li, this.suyo, A); g.setIndex(new THREE.BufferAttribute(q.full, 1)); if (!q.lig) return { q, l: null }; const l = new THREE.BufferGeometry(); for (const n in g.attributes) l.setAttribute(n, g.attributes[n]!); l.setIndex(new THREE.BufferAttribute(q.lig, 1)); l.boundingSphere = g.boundingSphere!.clone(); return { q, l }; }
  override get count() { return this.n0; }
  /** Superficie de los próximos vértices. */
  con(slot: string) { this.code = slotCode(slot); return this; }
  private crece() { const x = (a: Float32Array) => { const b = new Float32Array(a.length * 2); b.set(a); return b; }; this.P = x(this.P); this.N = x(this.N); this.C = x(this.C); this.S = x(this.S); }
  override v(px: number, py: number, pz: number, _u = 0, _w = 0, ao = 1, _e = 0, _f = 99, rnd = 0.5, wear = 0) { return this.vn(px, py, pz, 0, 0, 0, ao, wear, rnd, 1, this.code, 0); }
  vn(px: number, py: number, pz: number, nx: number, ny: number, nz: number, ao: number, wear: number, rnd: number, luz: number, S: ArrayLike<number>, o: number) {
    const i = this.n0++, a = i * 3, b = i * 4; if (b + 4 > this.C.length) this.crece(); const { P, N, C } = this; P[a] = px; P[a + 1] = py; P[a + 2] = pz; N[a] = nx; N[a + 1] = ny; N[a + 2] = nz; C[b] = ao; C[b + 1] = wear; C[b + 2] = rnd; C[b + 3] = this.marca > 1 ? this.marca : luz; for (let k = 0; k < 4; k++) this.S[b + k] = S[o + k]!; return i;
  }
  lee(i: number): Punto { return [this.P[i * 3]!, this.P[i * 3 + 1]!, this.P[i * 3 + 2]!]; }
  override build() {
    const n = this.n0, P = this.P.slice(0, n * 3), N = this.N.slice(0, n * 3), I = this.i, sin = new Uint8Array(n); for (let k = 0; k < n; k++) sin[k] = N[k * 3] || N[k * 3 + 1] || N[k * 3 + 2] ? 0 : 1; // lo hecho a mano no trae normal: se saca de sus caras
    for (let t = 0; t < I.length; t += 3) { const a = I[t]!, b = I[t + 1]!, c = I[t + 2]!; if (!sin[a]) continue; const A = a * 3, B = b * 3, D = c * 3, x1 = P[B]! - P[A]!, y1 = P[B + 1]! - P[A + 1]!, z1 = P[B + 2]! - P[A + 2]!, x2 = P[D]! - P[A]!, y2 = P[D + 1]! - P[A + 1]!, z2 = P[D + 2]! - P[A + 2]!, x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const q of [A, B, D]) { N[q]! += x; N[q + 1]! += y; N[q + 2]! += z; } }
    for (let k = 0; k < n; k++) if (sin[k]) { const q = k * 3, l = Math.hypot(N[q]!, N[q + 1]!, N[q + 2]!) || 1; N[q]! /= l; N[q + 1]! /= l; N[q + 2]! /= l; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aSlot', new THREE.BufferAttribute(this.S.slice(0, n * 4), 4)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
}
type Punto = [number, number, number];

/** Levanta el armazón de los bloques según la descripción del mundo. */
export class Obra {
  private o = new Float64Array(12); private q: Punto = [0, 0, 0];
  a: Arquitectura; private lv: Level; private cu: Curve; private assets: Assets;
  constructor(a: Arquitectura, lv: Level, cu: Curve, assets: Assets) { this.a = a; this.lv = lv; this.cu = cu; this.assets = assets; }
  /** Copia un módulo vértice a vértice. `f` dice dónde cae cada punto (x, y, adelante) en s, x, y de pista; `k`, cuánto se estira en cada eje; `espejo`, si la x va al revés. */
  private *pon(g: GeoKit, pieza: string, f: (x: number, y: number, z: number, q: Punto) => void, k: Punto, espejo = false, rnd = 0): Trozos {
    const L = this.assets.get(pieza)?.lod, geo = L?.[0]?.[0]?.geo, lig = L?.[1]?.[0]?.geo; if (!geo) return; const n0 = g.i.length; yield* this.copia(g, g.i, geo, f, k, espejo, rnd); if (lig && lig !== geo) { const I: number[] = []; yield* this.copia(g, I, lig, f, k, espejo, rnd); g.cambia(n0, I); }
  }
  private *copia(g: GeoKit, I: number[], geo: THREE.BufferGeometry, f: (x: number, y: number, z: number, q: Punto) => void, k: Punto, espejo: boolean, rnd: number): Trozos {
    const at = geo.attributes as Record<string, THREE.BufferAttribute>, p = at.position!.array, n = at.normal!.array, c = at.color!.array, sl = at.aSlot!.array, ix = geo.index!.array, base = g.count, { o, q } = this, e = espejo ? -1 : 1;
    for (let i = 0, m = at.position!.count; i < m; i++) {
      if (!(i & 1023)) yield; const j = i * 3, h = i * 4; f(p[j]!, p[j + 1]!, -p[j + 2]!, q); this.cu.at(q[0], q[1], q[2], o, true); const a = (e * n[j]!) / k[0], b = n[j + 1]! / k[1], d = -n[j + 2]! / k[2], x = o[3]! * a + o[6]! * b + o[9]! * d, y = o[4]! * a + o[7]! * b + o[10]! * d, z = o[5]! * a + o[8]! * b + o[11]! * d, l = Math.hypot(x, y, z) || 1;
      g.vn(o[0]!, o[1]!, o[2]!, x / l, y / l, z / l, c[h]!, c[h + 1]!, (c[h + 2]! + rnd) % 1, c[h + 3]!, sl, h);
    }
    for (let i = 0; i < ix.length; i += 3) espejo ? I.push(base + ix[i]!, base + ix[i + 2]!, base + ix[i + 1]!) : I.push(base + ix[i]!, base + ix[i + 1]!, base + ix[i + 2]!);
  }
  /** Metros libres a un lado del suelo en `s`, hasta 4. */
  private libre(b: Block, s: number, lado: number) { const x = lado < 0 ? b.x0 : b.x1, y = topAt(b, s); let d = 4; for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const q = this.lv.blocks[id]!; if (q === b || q.s0 > s + 2 || q.s1 < s - 2 || q.y0 - q.th > y + 1.5 || Math.max(q.y0, q.y1) < y - 1.6) continue; const e = lado < 0 ? x - q.x1 : q.x0 - x; if (e > -0.3 && e < d) d = Math.max(0, e); } return d; }
  /** Trozos del ancho de un extremo que no tocan otro suelo a la misma altura. */
  private sueltos(b: Block, fin: boolean): [number, number][] {
    const s = fin ? b.s1 : b.s0, y = fin ? b.y1 : b.y0; let L: [number, number][] = [[b.x0, b.x1]];
    if (!(b.motion || b.trigger)) for (const q of this.lv.blocks) if (q !== b && q.role === 'floor' && !q.motion && !q.trigger && Math.abs((fin ? q.s0 : q.s1) - s) < 0.3 && Math.abs((fin ? q.y0 : q.y1) - y) < 0.25) L = L.flatMap(([u, v]) => ([[u, Math.min(v, q.x0)], [Math.max(u, q.x1), v]] as [number, number][]).filter(([m, n]) => n - m > 0.4));
    return L;
  }
  /** Todo lo que sostiene y remata una calzada. `abre(s, lado)`: ¿hay borde a ese lado? `sube`: la cara de delante la ocupa la placa de aviso. */
  *suelo(b: Block, g: GeoKit, abre: (s: number, lado: number) => boolean, sube: boolean): Trozos {
    const { a } = this, dyn = !!(b.motion || b.trigger), rnd = mulberry(b.id * 77 + 5), W = b.x1 - b.x0, xm = (b.x0 + b.x1) / 2, largo = b.s1 - b.s0, P = (s: number, x: number, y: number) => this.cu.at(s, x, y, this.o);
    const fina = b.atajo || a.perfil.despeja && this.lv.blocks.some((q) => q !== b && q.role === 'floor' && q.s1 > b.s0 && q.s0 < b.s1 && q.x1 > b.x0 - 4 && q.x0 < b.x1 + 4 && q.y0 < b.y0 - 2 && q.y0 > b.y0 - 20);
    // panza: fina junto al borde y quilla al centro
    const hondo = (s: number) => { const e = Math.min(1, Math.min(s - b.s0, b.s1 - s) / 9 + 0.1), k = Math.min(1.5, 0.55 + W / 16); return dyn || fina ? 1.1 * k : (a.perfil.min + (1.4 + Math.max(0, fbm(s * 0.045, b.id * 3.1, 1, 3) + 0.35) * a.perfil.max) * Math.sqrt(e)) * k; };
    g.con(a.perfil.slot); const n = Math.max(2, Math.ceil(largo / 3)), N = 8, r0 = rnd(); let pr: number[] = [];
    for (let i = 0; i <= n; i++) {
      yield; const s = b.s0 + (largo * i) / n, y = topAt(b, s), h = hondo(s), row: number[] = []; for (let k = 0; k <= N; k++) { const t = (k / N) * Math.PI, sn = Math.sin(t), x = xm - Math.cos(t) * (W / 2 - 0.02), m = a.perfil.recto ? 0 : fbm(x * 0.22 + 9, s * 0.17, b.id, 3), v = P(s, x + m * 0.9 * sn, y - 0.5 - Math.pow(sn, a.perfil.filo) * h * (0.85 + m)); row.push(g.v(v[0]!, v[1]!, v[2]!, 0, 0, 0.85 - sn * 0.4, 0, 99, r0)); }
      if (i) for (let k = 0; k < N; k++) g.quad(pr[k]!, row[k]!, row[k + 1]!, pr[k + 1]!); pr = row;
      if (i === 0 || i === n) { const v = P(s, xm, y - 0.4), c = g.v(v[0]!, v[1]!, v[2]!, 0, 0, 0.6, 0, 99, r0), fila = row.map((q) => { const p = g.lee(q); return g.v(p[0], p[1], p[2], 0, 0, 0.6, 0, 99, r0); }); for (let k = 0; k < N; k++) i ? g.i.push(c, fila[k + 1]!, fila[k]!) : g.i.push(c, fila[k]!, fila[k + 1]!); }
    }
    // costillas: de la quilla al borde, y la punta asoma por fuera solo si hay sitio
    const C = a.costilla, m = Math.max(1, Math.round(largo / C.paso)), hw = W / 2;
    if (!fina) for (let i = 0; i < m; i++) for (const d of [-1, 1]) {
      yield; const s = b.s0 + ((i + 0.5) * largo) / m, li = abre(s, d) ? Math.min(1, this.libre(b, s, d) / 4) : 0, pieza = C.piezas[dyn || li < 0.5 ? C.piezas.length - 1 : i % C.piezas.length]!, dk = Math.min(1.25, hondo(s) / C.hondo), va = (rnd() - 0.5) * 1.6, sq = Math.min(1, li * (0.85 + rnd() * 0.3));
      yield* this.pon(g, pieza, (x, y, z, q) => { const ss = Math.min(b.s1 - 0.1, Math.max(b.s0 + 0.1, s + va + z)); q[0] = ss; q[1] = xm + d * (x < C.ancho ? (x * hw) / C.ancho : hw + (x - C.ancho) * sq); q[2] = topAt(b, ss) + (y < -0.8 ? -0.8 + (y + 0.8) * dk : y); }, [1, 1, 1], d < 0, rnd() * 0.3);
    }
    // borde: tramos seguidos donde no hay otro suelo pegado
    for (const d of [-1, 1]) {
      const xb = d < 0 ? b.x0 : b.x1, np = Math.max(1, Math.round(largo / 2)), paso = largo / np; let ini = -1;
      for (let i = 0; i <= np; i++) {
        const ab = i < np && abre(b.s0 + (i + 0.5) * paso, d); if (ab && ini < 0) ini = i; if (ab || ini < 0) continue;
        const u = b.s0 + ini * paso, v = b.s0 + i * paso, k = Math.max(1, Math.round((v - u) / a.borde.largo)), l = (v - u) / k / a.borde.largo; ini = -1;
        for (let j = 0; j < k; j++) { yield; yield* this.pon(g, a.borde.piezas[(j + b.id) % a.borde.piezas.length]!, (x, y, z, q) => { q[0] = u + (j * a.borde.largo + z) * l; q[1] = xb + d * x; q[2] = topAt(b, q[0]) + y; }, [1, 1, l], d < 0, j * 0.13); }
      }
    }
    // extremos: la rotura al salir y el labio encendido al llegar
    for (const fin of [false, true]) { if (!fin && sube) continue; const E = fin ? a.salida : a.llegada, s = fin ? b.s1 : b.s0, y = fin ? b.y1 : b.y0; for (const [u, v] of this.sueltos(b, fin)) { const k = Math.max(1, Math.round((v - u) / E.ancho)), w = (v - u) / k, e = w / E.ancho; for (let j = 0; j < k; j++) { yield; yield* this.pon(g, E.pieza, (x, yy, z, q) => { q[0] = s + z; q[1] = u + (j + 0.5) * w + x * e; q[2] = y + yy; }, [e, 1, 1], false, j * 0.17); } } }
  }
  /** Banda de aviso en arco sobre el borde de cada valva, con la misma pintura que las placas rectas. `clase`: 0 se salta, 1 no. */
  banda(b: Block, g: Geo, clase: 0 | 1) {
    const { dim: [w, , h], placa, arco: [A, R, ex, y0] } = this.a.muro, W = b.x1 - b.x0, n = Math.max(1, Math.round(W / w)), kx = W / n / w, ky = b.th / h, al = placa[clase], N = 14, largo = (2 * A * Math.PI * R * 0.86) / 180, bt = topAt(b, b.s0) - b.th;
    for (let j = 0; j < n; j++) { let a = -1, c = -1; for (let i = 0; i <= N; i++) { const t = i / N, an = ((2 * t - 1) * A * Math.PI) / 180, u = (t - 0.5) * largo, f = (r: number, v: number) => { const q = this.cu.at(b.s0 - 0.36, b.x0 + ((j + 0.5) * W) / n + Math.sin(an) * r * ex * kx, bt + (y0 + Math.cos(an) * r) * ky, this.o); return g.v(q[0]!, q[1]!, q[2]!, u, v, 1, clase, al, 0.5, largo); }, d = f(R - al, 0), e = f(R, al); if (i) g.quad(a, d, e, c); a = d; c = e; } }
  }
  /** Obstáculo, pared de túnel o techo, dentro de su volumen de choque. Dice si es un obstáculo de cara, para ponerle la banda. */
  *bloque(b: Block, g: GeoKit): Trozos<boolean> {
    const { a } = this, W = b.x1 - b.x0, S = b.s1 - b.s0, t0 = (s: number) => topAt(b, s), xm = (b.x0 + b.x1) / 2;
    if (b.role === 'wall' && S > 20) { // pared de túnel: la cara buena mira al hueco
      const T = this.lv.blocks.find((q) => q.role === 'roof' && q.s0 < b.s1 && q.s1 > b.s0), d = (T ? (T.x0 + T.x1) / 2 : 0) > xm ? -1 : 1, x0 = d < 0 ? b.x1 : b.x0, [w, l, h] = a.pared.dim, n = Math.max(1, Math.round(S / l)), ks = S / n / l, kx = W / w, ky = b.th / h;
      for (let j = 0; j < n; j++) yield* this.pon(g, a.pared.pieza, (x, y, z, q) => { q[0] = b.s0 + (j * l + z) * ks; q[1] = x0 + d * x * kx; q[2] = t0(q[0]) - b.th + y * ky; }, [kx, ky, ks], d < 0, j * 0.07); return false;
    }
    const M = b.role === 'roof' ? a.techo : a.muro, [w, l, h] = M.dim, n = Math.max(1, Math.round(W / w)), m = b.role === 'roof' ? Math.max(1, Math.round(S / l)) : 1, kx = W / n / w, ks = S / m / l, ky = b.th / h;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) yield* this.pon(g, M.pieza, (x, y, z, q) => { q[0] = b.s0 + (j * l + z) * ks; q[1] = b.x0 + ((i + 0.5) * W) / n + x * kx; q[2] = t0(q[0]) - b.th + y * ky; }, [kx, ky, ks], false, (i + j) * 0.11);
    return b.role !== 'roof';
  }
}
