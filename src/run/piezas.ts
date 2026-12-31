// Las mejoras, atornilladas a la nave: doce piezas grandes en tres tamaños, ocho pequeñas y cuatro armazones. Todo sale de un GLB (tools/blender/pz_mejoras.py) y se funde al montar en una malla y un material; equipar solo cambia qué triángulos se dibujan.
// Cada nodo del GLB dice en su nombre qué es: pieza__tamaños__ancla__gesto__k__n (ver tools/blender/pz_base.py).
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { glb } from '../render/glb.ts';
import { insiste } from '../render/hilo.ts';
import { type Materials, slotCode, uBeat } from '../render/materials.ts';
import { shipMask } from '../render/pipeline.ts';
import type { ShipView } from '../render/ship.ts';
import type { WorldLook } from '../render/worlds.ts';
import { T } from '../sim/tuning.ts';
import type { State } from '../sim/types.ts';
import { type Equipo, type ModId, maximo, nivel, armazon as armazonDe } from './mods.ts';
import { CUENTA, FUSION, type FusionId, dentro, esFusion } from './fusion.ts';
const { Fn, abs, attribute, clamp, dot, float, int, mix, mx_noise_float, normalGeometry, normalLocal, normalView, normalize, positionGeometry, positionPrevious, positionViewDirection, pow, sin, smoothstep, step, storage, time, uniform, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type Id = ModId | 'armazon';
const { clamp: C, damp } = THREE.MathUtils, RAD = Math.PI / 180, Q = new THREE.Quaternion(), P = new THREE.Vector3(), EY = new THREE.Vector3(0, 1, 0), EZ = new THREE.Vector3(0, 0, 1), EX = new THREE.Vector3(1, 0, 0), INV = new THREE.Matrix4(), ML = new THREE.Matrix4();

/** Un nodo que se mueve por su cuenta, o lo quieto de una pieza en un ancla. */
interface Parte { id: Id; tam: string; /** 1 derecha o centro, -1 la copia del otro lado */ lado: number; ancla: THREE.Object3D; reposo: THREE.Matrix4; padre: Parte | null; gesto: string; k: number; pos: THREE.Vector3; q: THREE.Quaternion; esc: THREE.Vector3; /** en el espacio de la nave, sin espejo */ m: THREE.Matrix4; /** la de este fotograma, ya con espejo y golpe */ w: THREE.Matrix4; luz: number; sol: number; rojo: number; f: number; hondo: number; on: boolean; ix: number; /** matriz del fotograma anterior */ ult?: Float32Array; vivo?: boolean }
interface Tramo { id: Id; tam: string; ini: number; n: number; llama: boolean }
interface Listo { ship: ShipView; mats: Materials; look: WorldLook; suelo: THREE.Object3D; escena: THREE.Object3D }
let listo: Listo | null = null, cargada: Promise<THREE.Object3D> | null = null;
/** Baja las piezas (una vez) y apunta con qué se pintan. `suelo` es la marca de aterrizaje: sigue la losa que toca y de ella cuelgan los trazos. Se llama al cargar cada mapa de La Huida, antes de `monta`. */
export async function preparaPiezas(ship: ShipView, mats: Materials, look: WorldLook, suelo: THREE.Object3D) { cargada ??= insiste(() => Promise.all([glb('mejoras'), glb('fusiones').catch(() => null)])).then(([a, b]) => { const g = new THREE.Group(); g.add(a.scene); if (b) g.add(b.scene); return g; }, (e) => { cargada = null; throw e; }); listo = { ship, mats, look, suelo, escena: await cargada }; }

/** Pintura de cada ranura del modelo: con qué textura, de qué color y cómo luce. Luz 1: nuestra (cian). 2: boca de motor. 5: blanca. 6: aleta que se pone al rojo. */
const PINTA: Record<string, { capa?: string; c: number[]; pintado?: number; luz?: number }> = {
  metal_painted: { c: [0.7, 0.65, 0.555], pintado: 1 }, coral: { capa: 'metal_painted', c: [0.6, 0.05, 0.014], pintado: 1 }, sandstone: { capa: 'metal_painted', c: [0.75, 0.41, 0.03], pintado: 1 }, metal_plate: { c: [0.3, 0.33, 0.37] }, rust: { c: [0.9, 0.62, 0.45] }, steel: { c: [0.85, 0.87, 0.9] }, brass: { c: [1, 0.72, 0.42] }, rubber: { c: [0.02, 0.02, 0.022] }, glass: { c: [0.02, 0.05, 0.06] }, fabric: { c: [0.5, 0.05, 0.03] }, basalt: { capa: 'steel', c: [0.5, 0.45, 0.42], luz: 6 },
  glow: { c: [0.1, 0.8, 1], luz: 1 }, glow2: { c: [0.3, 0.85, 1], luz: 2 }, snow: { c: [0.85, 0.95, 1], luz: 5 },
};
/** Cuánto se aleja la cámara con cada armazón, en metros. */
const LADOS: ModId[] = ['turbina', 'salto', 'arco', 'drones', 'burbuja', 'ariete', 'quillas', 'minas', 'tormenta', 'cometa']; // las que, en su tamaño mayor, asoman del ancho que choca
const LEJOS = [0, 0.5, 1, 1.6];

/** Las armas en un mapa suelto: hacia qué punto del casco se encogen (derecha, arriba, atrás) y cuánto miden la primera vez y la segunda. */
const CHICA: Partial<Record<Id, [number, number, number, number, number]>> = { enjambre: [0, 0.6, -0.5, 0.8, 0.95], lanza: [0, 0.6, -0.2, 0.75, 0.9], arco: [0, 0.5, 0.3, 0.75, 0.9], minas: [0, 0.7, 0.8, 0.5, 0.62], drones: [1.6, 0.6, -0.1, 0.72, 0.88], onda: [0, 0.4, 0.9, 0.5, 0.62], canon: [-0.9, 0.6, -0.2, 0.8, 0.95] };

/** Fusión en marcha: segundos en los que la luz las junta, la nueva toca la nave y se acaba. */
const JUNTA = 0.95, CAE = 1.2, ACABA = 1.55;
interface Fundida { id: FusionId; e: Equipo; t: number; fase: 0 | 1 | 2 | 3; avisa(q: 'luz' | 'golpe' | 'fin', p: THREE.Vector3): void }
export class Piezas {
  private fus: Fundida | null = null; private carga = 0; private pares = new Set<Id>();
  private s: ShipView | null = null; private partes: Parte[] = []; private tramos: Tramo[] = []; private malla?: THREE.Mesh; private fuego?: THREE.Mesh; private todos!: Uint32Array; private todosF!: Uint32Array; private ahora!: THREE.StorageBufferAttribute; private antes!: THREE.StorageBufferAttribute;
  private e: Equipo = {}; private mira: ModId | null = null; private arma: 0 | 1 | 2 | 3 = 0; private flash = new Map<Id, number>(); private vuelo = [0, 0, 0].map(() => ({ x: 0, v: 0 })); private abanico = { x: 0, v: 0 }; private vira = { x: 0, v: 0 }; private t = 0; private tam = { a: 0, t: 0 }; private tiro = 0; private uChorro = uniform(new THREE.Vector4(0.4, 0, 0, 0));  private sitios = new Map<string, THREE.Vector3>(); private trazos?: THREE.Mesh; private brillo = 1; private uRaya = uniform(0); private lejos = 0;

  /** Funde todas las piezas y las cuelga de la nave. Se llama al montar cada mapa: si el mundo es otro, solo cambia el color. */
  monta(_rig: THREE.Object3D, _modelo: THREE.Object3D) { this.fus = null;
    if (!listo) return; const { ship, escena } = listo; ship.extra = this; if (this.s) return; this.s = ship;
    const n0 = (n: string) => ship.nodes[n]!, /* lo que se atornilla no depende de cómo pille a las alas */ reposos = new Map<THREE.Object3D, THREE.Matrix4>(), reposo = (o: THREE.Object3D) => { let r = reposos.get(o); if (!r) { r = ship.reposo(o).invert(); reposos.set(o, r); } return r; };
    escena.updateMatrixWorld(true); const quietas = new Map<string, Parte>(), nodos: { o: THREE.Object3D; t: string[] }[] = [], de = new Map<string, Parte>(); escena.traverse((o) => { const t = o.name.split('__'); if (t.length >= 6) nodos.push({ o, t }); });
    const G: { pos: number[]; nor: number[]; col: number[]; slot: number[]; pin: number[]; bind: number[]; parte: number[]; ix: number[] } = { pos: [], nor: [], col: [], slot: [], pin: [], bind: [], parte: [], ix: [] }, F: { pos: number[]; dat: number[]; cen: number[]; ix: number[] } = { pos: [], dat: [], cen: [], ix: [] }, v = new THREE.Vector3(), nm = new THREE.Vector3(), W = new THREE.Matrix4(), WB = new THREE.Matrix4(), NM = new THREE.Matrix3(), NB = new THREE.Matrix3();
    for (const { o, t } of nodos) for (const lado of t[2]!.endsWith('m') ? [1, -1] : [1]) {
      const id = t[0] as Id, tam = t[1]!; if (lado < 0) this.pares.add(id); const a = t[2]![0], L = lado > 0 ? 'R' : 'L', ancla = a === 'w' ? n0('wing' + L + '_in') : a === 'o' ? n0('wing' + L + '_out') : n0('body'), gesto = t[3]!, k = +t[4]!.replace('n', '-');
      let sube: THREE.Object3D | null = o.parent; while (sube && !de.has(sube.name + lado)) sube = sube.parent; const pa = sube ? de.get(sube.name + lado)! : null, local = new THREE.Matrix4().copy(sube ? sube.matrixWorld : escena.matrixWorld).invert().multiply(o.matrixWorld);
      let p: Parte; const suelta = gesto !== 'fijo' && gesto !== 'fuego', dentro = new THREE.Matrix4();
      const nueva = (m: THREE.Matrix4): Parte => { const q: Parte = { id, tam: '', lado, ancla, reposo: reposo(ancla), padre: suelta ? pa : null, gesto: suelta ? gesto : 'fijo', k, pos: new THREE.Vector3(), q: new THREE.Quaternion(), esc: new THREE.Vector3(), m: new THREE.Matrix4(), w: new THREE.Matrix4(), luz: 1, sol: 0, rojo: 0, f: this.partes.length * 0.37, hondo: suelta && pa ? pa.hondo + 1 : 0, on: false, ix: this.partes.length }; m.decompose(q.pos, q.q, q.esc); this.partes.push(q); return q; };
      if (suelta) p = nueva(local); else if (pa) { p = pa; dentro.copy(local); } else { const c = id + ancla.name; p = quietas.get(c) ?? nueva(new THREE.Matrix4()); quietas.set(c, p); dentro.copy(o.matrixWorld); }
      if (suelta) de.set(o.name + lado, p); for (const c of tam) if (!p.tam.includes(c)) p.tam += c; if (!pa && lado > 0) for (const c of tam) { const h = id + c; if (!this.sitios.has(h) || gesto !== 'fijo') { const z = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); const y = this.sitios.get(h); this.sitios.set(h, y ? y.lerp(z, 0.5) : z); } }
      if (gesto === 'fuego') { v.setFromMatrixPosition(dentro); const r = o.getWorldScale(P).x, ini = F.ix.length, NA = 14, NL = 9, b0 = F.dat.length / 4; for (let i = 0; i <= NL; i++) for (let j = 0; j <= NA; j++) { const w = (j / NA) * Math.PI * 2; F.pos.push(lado * (v.x + Math.cos(w) * r), v.y + Math.sin(w) * r, v.z); F.dat.push(i / NL, p.ix, k / 100, lado * v.x); F.cen.push(v.y); if (i < NL && j < NA) { const q = b0 + i * (NA + 1) + j, z = q + NA + 1; F.ix.push(q, q + 1, z, z, q + 1, z + 1); } } this.tramos.push({ id, tam, ini, n: F.ix.length - ini, llama: true }); continue; }
      const ini = G.ix.length; W.copy(dentro); WB.copy(o.matrixWorld); NM.getNormalMatrix(W); NB.getNormalMatrix(WB);
      o.traverse((h: any) => { if (!h.isMesh) return; let z: THREE.Object3D | null = h; while (z && z !== o) { if (z.name.split('__').length >= 6) return; z = z.parent; } // lo que cuelga y tiene nombre propio ya va aparte
        const g = h.geometry as THREE.BufferGeometry, s = h.material.name.replace(/\.\d+$/, ''), pi = PINTA[s] ?? PINTA.metal_plate!, [capa, tile, metal, clase] = slotCode(pi.capa ?? s) as [number, number, number, number], b0 = G.pos.length / 3, ap = g.attributes.position!, an = g.attributes.normal!, ac = g.attributes.color, x = lado;
        for (let i = 0; i < ap.count; i++) { v.fromBufferAttribute(ap as THREE.BufferAttribute, i); nm.fromBufferAttribute(an as THREE.BufferAttribute, i); const w = P.copy(v).applyMatrix4(WB); G.bind.push(x * w.x, w.y, w.z); v.applyMatrix4(W); nm.applyMatrix3(NM).normalize(); G.pos.push(x * v.x, v.y, v.z); G.nor.push(x * nm.x, nm.y, nm.z); G.col.push(ac ? ac.getX(i) : 1, ac ? ac.getY(i) : 0, ac ? ac.getZ(i) : 0.5, p.ix); G.slot.push(capa, tile * 0.45, metal, pi.luz ?? (clase === 3 || clase === 4 ? clase : 0)); G.pin.push(pi.c[0]!, pi.c[1]!, pi.c[2]!, pi.pintado ?? 0); }
        const I = g.index!; for (let i = 0; i < I.count; i += 3) { const [q0, q1, q2] = [b0 + I.getX(i), b0 + I.getX(i + 1), b0 + I.getX(i + 2)]; if (x > 0) G.ix.push(q0, q1, q2); else G.ix.push(q0, q2, q1); } });
      this.tramos.push({ id, tam, ini, n: G.ix.length - ini, llama: false });
    }
    this.rep = reposos; for (const o of reposos.keys()) this.anc.set(o, new THREE.Matrix4());
    const n = this.partes.length, mk = () => new THREE.StorageBufferAttribute(new Float32Array(n * 16), 16); this.ahora = mk(); this.antes = mk(); this.todos = new Uint32Array(G.ix); this.todosF = new Uint32Array(F.ix);
    const g = new THREE.BufferGeometry(), set = (o: THREE.BufferGeometry, nn: string, a: number[], w: number) => o.setAttribute(nn, new THREE.BufferAttribute(new Float32Array(a), w)); set(g, 'position', G.pos, 3); set(g, 'normal', G.nor, 3); set(g, 'color', G.col, 4); set(g, 'aSlot', G.slot, 4); set(g, 'aPinta', G.pin, 4); set(g, 'aBind', G.bind, 3); set(g, 'uv', new Array((G.pos.length / 3) * 2).fill(0), 2); g.setIndex(new THREE.BufferAttribute(new Uint32Array(Math.max(3, G.ix.length)), 1));
    const f = new THREE.BufferGeometry(); set(f, 'position', F.pos, 3); set(f, 'aLlama', F.dat, 4); set(f, 'aCentro', F.cen, 1); f.setIndex(new THREE.BufferAttribute(new Uint32Array(Math.max(3, F.ix.length)), 1));
    const cuelga = (q: THREE.BufferGeometry, m: THREE.Material, nn: string) => { const o = new THREE.Mesh(q, m); o.name = nn; o.frustumCulled = false; ship.root.add(o); return o; };
    this.malla = cuelga(g, this.piel(), 'pieza'); this.malla.castShadow = this.malla.receiveShadow = true; this.fuego = cuelga(f, this.llama(), 'pieza'); this.fuego.renderOrder = 4; this.trazos = this.rayas(); listo.suelo.add(this.trazos); this.reparte(); this.mueve(null, 0); this.sync();
  }
  /** Dónde está cada vértice: en su pieza, con la matriz de este fotograma y la del anterior (para que el suavizado temporal la siga). */
  private sitioDe(ix: V, g: V, gira = true): V { const n = this.partes.length, arr = storage(this.ahora, 'mat4', n).toReadOnly(), old = storage(this.antes, 'mat4', n).toReadOnly(); return Fn(() => { const i: V = int(ix.add(0.5)), m: V = arr.element(i).toVar(), q: V = vec4(g, 1).toVar(); if (gira) normalLocal.assign(m.mul(vec4(normalGeometry, 0)).xyz.normalize()); positionPrevious.assign(old.element(i).mul(q).xyz); return m.mul(q).xyz; })(); }
  /** Chapa de desguace: pintura con desconchones, óxido, churretes y hollín, y las luces de cada pieza. */
  private piel(): THREE.Material {
    const { mats, ship } = listo!, m = new THREE.MeshStandardNodeMaterial(); m.name = 'mejoras'; const vc: V = attribute('color', 'vec4'), sl: V = attribute('aSlot', 'vec4'), pi: V = attribute('aPinta', 'vec4'), b: V = varying(attribute('aBind', 'vec3')), is = (k: number): V => step(abs(sl.w.sub(k)), 0.25), n = this.partes.length, mat: V = storage(this.ahora, 'mat4', n).toReadOnly().element(int(vc.w.add(0.5))), pul: V = varying(vec3(mat.element(0).w, mat.element(1).w, mat.element(2).w)) /* luz, soldadura, al rojo */;
    const l1 = is(1), l2 = is(2), l5 = is(5), lit = l1.add(l2).add(l5).toVar(), gls = is(3), rub = is(4), liso = lit.add(gls).add(rub).min(1).toVar(), s = mats.tri(int(sl.x.add(0.5)), { tile: sl.y, bump: liso.oneMinus() }), ao: V = vc.r.toVar(), filo = smoothstep(0.5, 0.95, vc.g).toVar(), nz = (q: V) => mx_noise_float(q), gr: V = nz(b.mul(vec3(2.3, 2.9, 1.7))).toVar(), fi: V = nz(b.mul(vec3(13, 15, 8)).add(3)).toVar(), pin = pi.w;
    const lum = dot(s.col, vec3(0.3, 0.55, 0.15)).toVar(), viejo = smoothstep(0.36, 0.52, gr.mul(0.55).add(fi.mul(0.5)).add(filo.mul(0.34))).mul(pin), pel = filo.mul(smoothstep(-0.25, 0.25, fi)).mul(pin), ox = smoothstep(0.3, 0.56, gr.mul(0.7).add(fi.mul(0.35)).add(ao.oneMinus().mul(0.3))).mul(0.85), chu = smoothstep(0.3, 0.55, nz(b.mul(vec3(12, 1.1, 12)).add(9)).add(gr.mul(0.3))).mul(0.6);
    let c: V = mix(s.col.mul(pi.xyz).mul(2.1), pi.xyz.mul(lum.mul(0.5).add(0.72)).mul(vc.b.mul(0.24).add(0.86)), pin), r: V = mix(s.orm.g, float(0.36).add(fi.mul(0.08)), pin), me: V = mix(sl.z, float(0.05), pin);
    const chapa = vec3(0.2, 0.2, 0.205).mul(lum.add(0.6)); c = mix(c, chapa, viejo); me = mix(me, float(0.7), viejo); r = mix(r, float(0.5), viejo); c = mix(c, vec3(0.62, 0.6, 0.57), pel.mul(0.55)); me = mix(me, float(0.9), pel); r = mix(r, float(0.3), pel);
    c = mix(c, mix(vec3(0.3, 0.1, 0.03), vec3(0.1, 0.038, 0.02), smoothstep(-0.2, 0.4, fi)), ox); me = me.mul(ox.oneMinus()); r = mix(r, float(0.9), ox); c = mix(c, vec3(0.016, 0.013, 0.012), chu); r = mix(r, float(0.3), chu);
    c = mix(c, vec3(0.02), rub); r = mix(r, float(0.72), rub); me = me.mul(rub.oneMinus()); c = c.mul(ao.mul(0.6).add(0.4)); c = mix(c, vec3(0.02), lit); c = mix(c, vec3(0.02, 0.045, 0.055), gls); r = mix(r, float(0.06), gls); const col: V = c.toVar();
    m.colorNode = Fn(() => { shipMask.assign(1); return col; })(); m.roughnessNode = clamp(r, 0.05, 1); m.metalnessNode = mix(me, float(0.9), gls); m.normalNode = s.nrm; m.aoNode = mix(s.orm.r.mul(ao), float(1), liso);
    const cian = vec3(0.12, 0.78, 1), luz = cian.mul(l1).mul(4.6).add(mix(ship.uCol as V, vec3(1), 0.45).mul(l2).mul(9)).add(vec3(0.85, 0.95, 1).mul(l5).mul(6)).mul(pul.x).mul(sin(time.mul(23).add(b.z.mul(9))).mul(0.05).add(1));
    const vivo = pul.y.mul(smoothstep(-0.55, 0.35, fi.add(filo.mul(0.8)).add(pul.y.mul(1.1)).sub(0.75))), sol = mix(vec3(1, 0.36, 0.08), vec3(1, 0.93, 0.8), pul.y.min(1)).mul(vivo).mul(9), rojo = vec3(1, 0.16, 0.025).mul(pul.z).mul(is(6)).mul(2);
    m.emissiveNode = luz.add(sol).add(rojo).add(ship.uEdge.mul(pow(abs(dot(normalize(normalView), positionViewDirection)).oneMinus(), 5).mul(0.8))).add((ship.uFill as V).mul(col).mul(ao.mul(0.6).add(0.4)).mul(normalLocal.y.mul(0.3).add(0.7)).mul(lit.oneMinus())); m.positionNode = this.sitioDe(vc.w, positionGeometry); return m;
  }
  /** Chorro de cada turbina: un cono que se afila, con rombos de presión y el borde deshilachado. */
  private llama(): THREE.Material {
    const { ship } = listo!, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; const d: V = attribute('aLlama', 'vec4'), u: V = varying(d.x), U: V = this.uChorro, largo = U.x.mul(1.5).add(0.5).add(U.y.mul(2.2)).mul(d.z), w = positionGeometry;
    // el radio se saca del propio aro: el centro va en el dato
    const cy: V = attribute('aCentro', 'float'), rad = w.xy.sub(vec2(d.w, cy)), ab = pow(d.x.oneMinus().max(0), 0.75).mul(0.62).mul(sin(d.x.mul(17).sub(time.mul(31))).mul(0.12).mul(d.x.oneMinus()).add(1));
    m.positionNode = this.sitioDe(d.y, vec3(vec2(d.w, cy).add(rad.mul(ab).mul(0.5)), w.z.add(d.x.mul(largo).mul(sin(time.mul(47).add(d.w.mul(3))).mul(0.05).add(1)))), false);
    const ne = mx_noise_float(vec3(positionGeometry.xy.mul(7), u.mul(5).sub(time.mul(14)))).mul(0.5).add(0.6), romb = pow(abs(sin(u.mul(13))), 3).mul(0.7).mul(u.oneMinus()).add(0.45); m.colorNode = vec4(mix(vec3(1, 0.98, 0.95), ship.uCol as V, smoothstep(0, 0.32, u)).mul(pow(u.oneMinus().max(0), 1.7)).mul(ne).mul(romb).mul(U.x.mul(3).add(1.2).add(U.y.mul(4))), 1); return m;
  }
  /** Dos trazos finos en el suelo, en el ancho que de verdad choca: con piezas grandes a los lados la nave parece más ancha de lo que es. */
  private rayas() {
    const g = new THREE.BufferGeometry(), p: number[] = [], u: number[] = [], ix: number[] = []; for (const s of [-1, 1]) { const b = p.length / 3; for (const [z, a] of [[2.4, 0], [0.6, 1], [-7, 1], [-16, 0]] as const) for (const w of [-0.035, 0.035]) { p.push(s * T.shipHalf + w, 0.03, z); u.push(a, z); } for (let i = 0; i < 3; i++) { const q = b + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), d: V = attribute('uv', 'vec2'); m.fog = false; m.colorNode = vec4(vec3(0.12, 0.78, 1).mul(d.x).mul(this.uRaya).mul(1.6), 1); const o = new THREE.Mesh(g, m); o.name = 'pieza'; o.frustumCulled = false; o.renderOrder = 5; return o;
  }
  /** Rehace la lista de triángulos: solo lo que se lleva puesto. */
  private reparte() {
    if (!this.malla || !this.fuego) return; const mf = this.mira && esFusion(this.mira) ? this.mira : null, lleva = (id: Id, tam: string) => { let n = id === 'armazon' ? this.arma : nivel(this.e, id); if (id !== 'armazon') { if (mf && FUSION[mf].includes(id)) n = 0; /* si la fusión no trae modelo, se ven las dos de las que sale */ const f = dentro(this.e, id) ?? (mf && FUSION[mf].includes(id) ? mf : null); if (f && !this.sitios.has(f + '1')) n = 3; } if (id === this.mira) n = Math.min(maximo(id), n + 1); if (this.mapa) n = Math.min(1, n); return n > 0 && tam.includes(String(Math.min(3, n))); };
    let a = 0, b = 0; const I = this.malla.geometry.index!, J = this.fuego.geometry.index!; for (const t of this.tramos) if (lleva(t.id, t.tam)) { if (t.llama) { (J.array as Uint32Array).set(this.todosF.subarray(t.ini, t.ini + t.n), b); b += t.n; } else { (I.array as Uint32Array).set(this.todos.subarray(t.ini, t.ini + t.n), a); a += t.n; } }
    // con nada puesto queda un triángulo vacío: la malla se dibuja igual y su sombreador se compila al cargar
    if (!a) { I.array.fill(0, 0, 3); a = 3; } if (!b) { J.array.fill(0, 0, 3); b = 3; } I.clearUpdateRanges(); J.clearUpdateRanges(); I.addUpdateRange(0, a); J.addUpdateRange(0, b); I.needsUpdate = J.needsUpdate = true; this.malla.geometry.setDrawRange(0, a); this.fuego.geometry.setDrawRange(0, b);
    // cuanto más se lleva, menos luce cada cosa: junta, la nave no puede deslumbrar
    let suma = 0; for (const id of new Set(this.partes.map((p) => p.id))) if (id !== 'armazon') suma += esFusion(id) ? nivel(this.e, id) * CUENTA : Math.min(3, nivel(this.e, id)); this.brillo = 1 - 0.62 * C((suma - 4) / 24, 0, 1);
    for (const p of this.partes) p.on = [...p.tam].some((c) => lleva(p.id, c));
  }
  /** En los mapas sueltos (`mapa`), la nave sigue siendo la nuestra: sin armazón, siempre el modelo menor de cada arma y encogido hacia donde se apoya. */
  mapa = false; private encoge = new Map<Id, THREE.Matrix4>();
  private mide() { this.encoge.clear(); if (!this.mapa) return; for (const id of Object.keys(CHICA) as ModId[]) { const n = nivel(this.e, id); if (!n) continue; const [x, y, z, k1, k2] = CHICA[id]!, k = n > 1 ? k2 : k1; this.encoge.set(id, new THREE.Matrix4().makeScale(k, k, k).setPosition(x * (1 - k), y * (1 - k), z * (1 - k))); } }
  /** Lo que se lleva puesto y, en el taller, la pieza de la carta que se mira, ya con el tamaño que tendría. */
  pon(e: Equipo, mira: ModId | null = null) { if (this.fus) return; this.e = { ...e }; this.mira = mira; const n = this.mapa ? 0 : armazonDe(e); this.mide(); if (n > this.arma) this.flash.set('armazon', 0.6); this.arma = n; this.reparte(); }
  /** Pieza recién soldada: cae en su sitio al rojo blanco y se enfría en 0,6 s. */
  suelda(id: ModId) { this.flash.set(id, 0.6); }
  /** Costillas, chapas y luces que envuelven el casco según lo que se lleva sumado. */
  armazon(n: 0 | 1 | 2 | 3) { if (n === this.arma) return; if (n > this.arma) this.flash.set('armazon', 0.6); this.arma = n; this.reparte(); }
  /** El cañón gira según dispare y el raíl enciende sus anillos según cargue: `k` y `carga`, de 0 a 1. */
  gira(_dt: number, k: number, carga = 0) { this.tiro = k; this.carga = carga; }
  /** Las dos piezas de `antes` se sueltan, giran una alrededor de la otra por encima y se funden en `id`, que cae en su sitio. */
  funde(id: FusionId, antes: Equipo, e: Equipo, avisa: Fundida['avisa']) { this.fus = null; this.pon(antes); this.fus = { id, e: { ...e }, t: 0, fase: 0, avisa }; }
  private fundiendo(k: number) {
    const f = this.fus!, donde = (h: number) => this.s!.rig.localToWorld(new THREE.Vector3(0, h, 0)); f.t += k;
    if (f.fase === 0 && f.t >= JUNTA) { f.fase = 1; this.e = { ...f.e }; this.arma = armazonDe(f.e); this.reparte(); f.avisa('luz', donde(ALTO)); } if (f.fase === 1 && f.t >= CAE) { f.fase = 2; this.flash.set(f.id, 0.35); f.avisa('golpe', this.sitio(f.id, new THREE.Vector3())); } if (f.fase === 2 && f.t >= ACABA) { this.fus = null; f.avisa('fin', donde(0)); }
  }
  /** Dónde va esa pieza en este instante de la fusión, sobre su sitio de siempre; y cuánto está al rojo blanco. */
  private suelta(id: Id, m: THREE.Matrix4): number {
    const f = this.fus!; if (f.fase === 1 && id === f.id) { const u = C((f.t - JUNTA) / (CAE - JUNTA), 0, 1); m.premultiply(MC.makeTranslation(0, (ALTO - 0.9) * (1 - u * u), 0)); return 1; }
    const i = id === 'armazon' ? -1 : FUSION[f.id].indexOf(id); if (f.fase || i < 0) return 0; const suave = (x: number) => { const q = C(x, 0, 1); return q * q * (3 - 2 * q); }, u = suave(f.t / 0.34), a = i * Math.PI + 13 * f.t * f.t, r = 1.9 * (1 - suave((f.t - 0.6) / 0.35)), z = this.sitios.get(id + '3') ?? V1.set(0, 0.8, 0), sx = this.pares.has(id) ? 0 : z.x;
    m.premultiply(MC.makeTranslation(-sx, -z.y, -z.z)).premultiply(MC.makeRotationY(-a * u + (i ? Math.PI * u : 0))).premultiply(MC.makeScale(1 - 0.35 * u, 1 - 0.35 * u, 1 - 0.35 * u)).premultiply(MC.makeTranslation(sx + (Math.cos(a) * r - sx) * u, z.y + (ALTO + (i ? 0.25 : -0.25) * (r / 1.9) - z.y) * u, z.z + (Math.sin(a) * r - z.z) * u)); return suave((f.t - 0.25) / 0.7);
  }
  /** Metros de más que se aparta la cámara. */
  get aleja() { return this.lejos; }
  private nivelDe(id: ModId) { return C(nivel(this.e, id) + (id === this.mira ? 1 : 0), 1, Math.min(3, maximo(id))); }
  /** Dónde está la pieza: en el mundo si se da `out`; sin él, en el espacio de la nave. */
  sitio(id: ModId, out?: THREE.Vector3): THREE.Vector3 { const p = this.sitios.get(id + this.nivelDe(id)) ?? this.sitios.get(id + '1') ?? P.set(0, 0.8, 0); return out ? (this.s ? this.s.rig.localToWorld(out.copy(p)) : out.copy(p)) : p.clone(); }

  /** Cada fotograma, con la nave ya colocada: qué gesto hace cada pieza. */
  mueve(st: State | null, k: number) {
    if (this.fus) this.fundiendo(k); const t = (this.t += k), v = st?.v ?? 0, aire = !!st && st.mode === 1, vx = st?.vx ?? 0, pl = this.s!.plume, muelle = (o: { x: number; v: number }, a: number, w: number, z: number) => { for (let h = 0; h < 2; h++) { o.v += (w * w * (a - o.x) - 2 * z * w * o.v) * k * 0.5; o.x += o.v * k * 0.5; } return o.x; };
    for (const [id, f] of this.flash) if (f <= 0) this.flash.delete(id); else this.flash.set(id, f - k);
    // las alas se abren en cascada: cada tramo espera a que el anterior vaya por la mitad. En el taller se enseñan abiertas
    const abre = aire || this.mira === 'salto'; this.vuelo.forEach((o, i) => muelle(o, i ? C(this.vuelo[i - 1]!.x * 2 - (abre ? 0.7 : 1), 0, 1) : abre ? 1 : 0, abre ? 21 : 13, 0.62)); muelle(this.abanico, v > 20 || !st || this.mira === 'enjambre' ? 1 : 0.3, 7, 0.5); muelle(this.vira, C(vx / 15, -1, 1), 9, 0.5);
    const beat = uBeat.value % 1, golpe = Math.exp(-beat * 7), carga = pl?.carga ?? 0.4, turbo = pl?.turbo ?? 0; this.uChorro.value.set(damp(this.uChorro.value.x, 0.25 + carga * 0.75, 12, k), damp(this.uChorro.value.y, turbo, 9, k), 0, 0); if ((this.tam.t -= k) < 0) this.tam.t = 0.7; const q0 = 1 - this.tam.t / 0.7; this.tam.a += k * (q0 < 0.35 ? (Math.PI * 2) / 6 / 0.245 : 0); this.uRaya.value = damp(this.uRaya.value, this.arma === 3 || LADOS.some((id) => nivel(this.e, id) >= Math.min(3, maximo(id))) ? 1 : 0, 4, k); this.lejos = damp(this.lejos, LEJOS[this.arma]!, 2, k);
    for (const p of this.partes) { if (!p.on) continue; P.copy(p.pos); Q.copy(p.q); let luz = 1, rojo = 0; const id = p.id;
      switch (p.gesto) {
        case 'giro': p.f += k * p.k * 0.22 * (0.25 + v / 70); Q.multiply(QG.setFromAxisAngle(EZ, p.f)); break;
        case 'ala': { const o = this.vuelo[Math.min(2, p.hondo)]!.x, z = Math.sin(t * 38 + p.f) * 0.008 * Math.min(1, v / 60); Q.premultiply(QG.setFromAxisAngle(EY, (p.k * o) * RAD)).premultiply(QG.setFromAxisAngle(EZ, z + this.vira.x * p.lado * 0.05)); luz = 0.35 + 1.6 * C(o, 0, 1.1); break; }
        case 'pavo': { const o = this.abanico.x + this.vira.x * p.lado * 0.09; Q.premultiply(QG.setFromAxisAngle(EZ, -p.k * RAD * o + Math.sin(t * 27 + p.f * 5) * 0.012)); luz = 0.55 + 1.3 * Math.max(0, Math.sin(t * 5 - p.k * 0.05)) ** 6; break; }
        case 'bombo': { const a = (golpe * 0.13 + Math.sin(t * 95 + p.f) * 0.02) * (p.k / 100); P.addScaledVector(V1.set(0, 0, 1).applyQuaternion(p.q), a * p.esc.x); break; }
        case 'tambor': Q.multiply(QG.setFromAxisAngle(EZ, this.tam.a * Math.sign(p.k || 1))); break;
        case 'gatling': p.f -= k * (2 + this.tiro * 34); Q.multiply(QG.setFromAxisAngle(EZ, p.f)); break;
        case 'torreta': Q.premultiply(QG.setFromAxisAngle(EY, (Math.sin(t * 0.9) * 0.16 + Math.sin(t * 2.3) * 0.05) * (1 - this.tiro * 0.8) - this.vira.x * 0.12)); break;
        case 'plato': Q.premultiply(QG.setFromAxisAngle(EY, t * 1.7 * Math.sign(p.k || 1))); break;
        case 'quilla': Q.premultiply(QG.setFromAxisAngle(EZ, (this.vira.x * p.lado * 0.5 + Math.abs(this.vira.x) * 0.12) * (p.k / 100))); luz = 0.8 + Math.abs(this.vira.x) * 2; break;
        case 'gajo': { const w = Math.sin(t * 2.4 - p.k * 0.35); P.addScaledVector(V1.set(0, 1, 0).applyQuaternion(p.q), 0.035 * w); luz = 0.7 + 1.1 * Math.max(0, Math.sin(t * 4 - p.k)) ** 4; break; }
        case 'muelle': P.y += C((this.s?.squash ?? 0) * 0.35, -0.1, 0.12) * (p.k / 100); break;
        case 'pende': Q.premultiply(QG.setFromAxisAngle(EZ, this.vira.x * 0.4 + Math.sin(t * 5.1 + p.f) * 0.09)).premultiply(QG.setFromAxisAngle(EX, C(v / 110, 0, 1) * 0.5 + Math.sin(t * 7.3 + p.f) * 0.07)); break;
        case 'rayo': { const h = azar(Math.floor(t * 17) * 3 + p.f * 7), c = Math.floor(h * 4); if (c !== p.k) { P.y -= 999; break; } Q.multiply(QG.setFromAxisAngle(EX, azar(Math.floor(t * 34) + p.f) * 6.3)); luz = 1 + azar(Math.floor(t * 50)) * 1.4; break; }
        case 'raspa': { const g = -this.vira.x * p.lado; if (g < 0.35 || azar(Math.floor(t * 30) + p.f) < 0.25) { P.y -= 999; break; } Q.multiply(QG.setFromAxisAngle(EZ, azar(Math.floor(t * 30) + p.f * 3) * 6.3)); luz = 1 + g; break; }
        case 'anillo': { const q = C(this.carga * 6 - p.k, 0, 1); luz = 0.22 + 0.25 * Math.max(0, Math.sin(t * 2.4 - p.k * 0.9)) + q * 3.4; P.z -= q * 0.03; break; } // se encienden en fila, de atrás a la boca
        case 'retro': P.z += this.carga * 0.1 * (p.k / 100); break;
        case 'cuna': { const o = C(this.uChorro.value.y, 0, 1); Q.premultiply(QG.setFromAxisAngle(EY, p.k * o * RAD)); P.z -= o * 0.22; luz = 0.6 + o * 2.4; break; } // el morro se cierra al meter turbo
        case 'embiste': P.z += Math.sin(t * 41) * 0.006 * Math.min(1, v / 60) - turbo * 0.12 * (p.k / 100); break;
      }
      luz *= this.brillo; if (id === 'minas') luz *= 0.6; if (id === 'onda') luz *= 0.45 + 1.5 * golpe; else if (id === 'turbina' || id === 'cometa') luz *= 0.6 + carga * 0.7 + turbo; else if (id === 'arco' || id === 'tormenta') luz *= 0.5 + (Math.sin(t * 61 + p.f) > 0.2 ? 1.2 : 0.4); else if (id === 'lanza') { const c = (t * 0.45) % 1; rojo = c > 0.55 ? (1 - (c - 0.55) / 0.45) * 0.9 : c * 0.25; luz *= 0.5 + c * 1.3; } else if (id === 'canon') rojo = this.tiro * 0.5; else if (id === 'furia') luz *= 0.6 + turbo * 2.4;
      p.m.compose(P, Q, p.esc); if (p.padre) p.m.premultiply(p.padre.m);
      const f = Math.max(0, (this.flash.get(id) ?? 0) / 0.6), s0 = f > 0 ? f * f * (3 - 2 * f) : 0; let sol = s0; ML.copy(p.m); const en = this.encoge.get(id); if (en) ML.premultiply(en); if (sol > 0 && !this.fus) ML.premultiply(MC.makeTranslation(0, f * f * f * 0.9 + Math.sin(f * 34) * 0.05 * f, 0)); if (p.lado < 0) espeja(ML); if (this.fus) sol = Math.max(sol, this.suelta(id, ML)); p.w.copy(ML); p.luz = luz; p.sol = sol; p.rojo = rojo;
    }
  }
  /** Tras colocar la nave: matriz de cada pieza respecto a la raíz, pegada a su ancla (las alas flexan). */
  sync() {
    const s = this.s; if (!s || !this.malla) return; const A = this.ahora.array as Float32Array, B = this.antes.array as Float32Array; INV.copy(s.root.matrixWorld).invert(); for (const [o, W] of this.anc) W.multiplyMatrices(INV, o.matrixWorld).multiply(this.rep.get(o)!); const ve = s.root.visible && s.rig.visible; this.malla.visible = this.fuego!.visible = ve;
    for (const p of this.partes) { const i = p.ix * 16; if (!p.on) { p.vivo = false; continue; } const W = this.anc.get(p.ancla)!; ML.multiplyMatrices(W, p.w); if (p.vivo) B.set(p.ult!, i); ML.toArray((p.ult ??= new Float32Array(16))); if (!p.vivo) B.set(p.ult, i); p.vivo = true; ML.toArray(A, i); /* la fila de abajo va libre: luz, soldadura y calor */ A[i + 3] = p.luz; A[i + 7] = p.sol; A[i + 11] = p.rojo; }
    this.ahora.needsUpdate = this.antes.needsUpdate = true;
  }
  private anc = new Map<THREE.Object3D, THREE.Matrix4>(); private rep = new Map<THREE.Object3D, THREE.Matrix4>();
  dispose() { if (this.s?.extra === this) this.s.extra = null; for (const o of [this.malla, this.fuego, this.trazos]) if (o) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.s = null; this.anc.clear(); this.sitios.clear(); this.partes = []; this.tramos = []; this.malla = this.fuego = undefined; }
}
/** A qué altura de la nave se juntan. */ const ALTO = 1.7;
const azar = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }; // ruido de adorno: no toca la partida
const QG = new THREE.Quaternion(), V1 = new THREE.Vector3(), MC = new THREE.Matrix4();
/** La misma colocación, vista en un espejo (x al revés). */
function espeja(m: THREE.Matrix4) { const e = m.elements; e[1] = -e[1]!; e[2] = -e[2]!; e[4] = -e[4]!; e[8] = -e[8]!; e[12] = -e[12]!; }
