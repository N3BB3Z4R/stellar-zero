import * as THREE from 'three/webgpu';
import { deGolpe, type Trozos } from './trozos.ts'; import { topAt } from '../sim/sim.ts';
import type { Atajo, Block, Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Assets } from './assets.ts';
import { Geo, fbm, hileras, mulberry, noise } from './geo.ts';
import { caeA, crestas } from '../track/crestas.ts'; import { hitos } from '../track/hitos.ts';
import { faros } from './faros.ts'; import { postes } from './trama.ts';
import { subidas } from '../track/subidas.ts';
import type { Materials } from './materials.ts';
import type { WorldLook } from './worlds.ts';
import { PISTAS } from './capas.ts'; import { MOVIL } from './movil.ts'; import { Tramo, anclas } from './tramos.ts'; import { cierre } from '../sim/tubo.ts'; import { ARQ, GeoKit, Obra } from './arquitectura.ts'; import { placaTubo } from './tubo.ts'; import { placaCrater } from './crater.ts';

export interface Mover { b: Block; obj: THREE.Object3D; R: THREE.Vector3; U: THREE.Vector3; F: THREE.Vector3; base: THREE.Vector3; /** su centro, visto desde `base` */ eje: THREE.Vector3; /** cómo se montó */ q0: THREE.Quaternion; hidden: boolean }
const LADEA = new THREE.Quaternion(), BRAZO = new THREE.Vector3();
/** Coloca una pieza que se mueve donde la tiene la simulación. Sin memoria: la que se hundió y vuelve al reaparecer sale entera y en su sitio. La que cae (`cae`) se ladea sobre su propio centro: las losas van montadas en coordenadas del mundo, y girándolas sobre el origen salían volando y al volver ya no se veían. */
export function posa(m: Mover, x: number, y: number, cae: boolean) {
  const p = m.obj.position.copy(m.base).addScaledVector(m.R, x).addScaledVector(m.U, y); m.obj.quaternion.copy(m.q0); if (!cae) return;
  LADEA.setFromAxisAngle(m.F, Math.max(-0.6, Math.min(0, y * 0.012)) * (m.b.id % 2 ? 1 : -1)); m.obj.quaternion.premultiply(LADEA); p.add(m.eje).sub(BRAZO.copy(m.eje).applyQuaternion(LADEA));
}
const CHUNK_KIT = 220; // el armazón de un mundo con arquitectura propia va en un solo material: tramos más cortos, y ni lejos ni en las sombras se dibuja lo que no se ve
const CHUNK = 1320; // cinco o seis materiales por tramo y dos dibujos cada uno; de 440 m eran más de cien dibujos por fotograma para 0,2 M de triángulos
const ROCKY = new Set(['coral', 'rock', 'basalt', 'sandstone']);

/** Convierte los bloques del nivel en malla. Lo que se pisa y lo que se ve salen de los mismos datos. */
export class TrackView {
  group = new THREE.Group(); movers: Mover[] = []; /** Qué vértices son de cada muro fijo, para poder quitarlo de la vista. */ private muros = new Map<number, { m: THREE.Mesh; a: number; n: number; era?: Float32Array }[]>(); private buckets = new Map<string, Geo>(); private o = new Float64Array(12);
  lv: Level; cu: Curve; look: WorldLook; mats: Materials; assets: Assets; private obra?: Obra;
  constructor(lv: Level, cu: Curve, look: WorldLook, mats: Materials, assets: Assets, aTrozos = false) { this.lv = lv; this.cu = cu; this.look = look; this.mats = mats; this.assets = assets; if (!aTrozos) deGolpe(this.monta()); }
  *monta(): Trozos {
    const { lv, cu, look, mats, assets } = this, sub = subidas(lv), arq = ARQ[look.arq ?? '']; if (arq) this.obra = new Obra(arq, lv, cu, assets);
    const de = new Map<number, Map<Geo, [number, number]>>(), malla = new Map<Geo, THREE.Mesh>();
    for (const b of lv.blocks) { cu.de(b);
      if (b.propio || b.hoja) continue; yield; const dyn = !!(b.motion || b.trigger || b.rama !== undefined), suyos = b.role === 'wall' && !dyn ? new Map<Geo, [number, number]>() : null, sink = (key: string) => { const g = b.vagon !== undefined ? this.bucket('v|' + key) : this.cubo(key, (b.s0 + b.s1) / 2, dyn ? b.id : -1); if (suyos && !suyos.has(g)) suyos.set(g, [g.count, 0]); g.marca = b.seco ? 2 : 1; return g; };
      if (b.role === 'press' || b.role === 'crane' || b.role === 'rock' || b.role === 'pillar' || (b.role === 'gate' && dyn)) { if (this.piece(b)) continue; }
      if (b.role === 'floor') yield* this.floor(b, sink, sub.has(b.id)); else yield* this.box(b, sink); if (b.vagon !== undefined) for (const [k, g] of this.buckets) if (k[0] === 'v') { g.vg ??= []; while (g.vg.length < g.count) g.vg.push(b.vagon); } /* de qué vehículo es cada vértice: src/render/convoy.ts */ const u = sub.get(b.id); if (u) this.sube(b, u.dh, u.desde, sink); if (suyos) { for (const [g, r] of suyos) r[1] = g.count - r[0]; de.set(b.id, suyos); }
    }
    cu.lado = 0; for (const a of lv.atajos) this.rampa(a); for (const s of crestas(lv)) this.cresta(s); for (const h of hitos(lv)) if (!h.cresta) this.pilones(this.bucket(`${Math.floor(h.s / CHUNK)}|aviso|`), h.s - 0.9, h.x0, h.x1, h.y, h.primero ? h.alto * 1.5 : h.alto, h.primero ? 2.4 : 1);
    const F = faros(lv, cu); if (F.length) this.group.add(...F);
    const dynG = new Map<number, THREE.Group>();
    for (const [key, g] of this.buckets) {
      if (!g.i.length) continue; yield; const [where, kind, slot] = key.split('|');
      const mat = kind === 'kit' ? mats.slot('kit', arq!.tinte, look) : kind === 'deck' ? mats.deck(slot, look) : kind === 'aviso' ? postes(mats.aviso(look)) : kind === 'strip' ? mats.slot('glow', 0xffffff, look) : kind === 'warn' ? mats.slot('glow2', 0xffffff, look) : mats.slot(slot, kind === 'side' ? look.sideTint : 0xffffff, look);
      const m = new THREE.Mesh(g.build(), mat); malla.set(g, m); m.castShadow = kind !== 'strip' && kind !== 'warn' && kind !== 'aviso' && !(kind === 'deck' && this.alSol(m.geometry, where[0] === 'd' ? 0.4 : 0.08)); m.receiveShadow = true; m.userData.sh = m.castShadow; m.geometry.computeBoundingSphere(); if (g.vg) m.geometry.setAttribute('vg', new THREE.Float32BufferAttribute(g.vg, 1));
      if (where[0] === 'd') { const id = +where.slice(1); if (lv.blocks[id].atajo && kind !== 'deck') m.castShadow = m.userData.sh = false; let q = dynG.get(id); /* cada cornisa va suelta: que solo su losa haga sombra */ if (!q) { q = new THREE.Group(); dynG.set(id, q); this.addMover(lv.blocks[id], q, new THREE.Vector3()); } q.add(m); } else { m.matrixAutoUpdate = false; this.group.add(m); }
      if (g instanceof GeoKit) { yield; const id = +where.slice(1), b = lv.blocks[id]!, r = where[0] === 'd' ? g.parte(m.geometry, anclas(cu, b.s0, b.s1)) : g.parte(m.geometry, anclas(cu, (id - 1) * CHUNK_KIT, (id + 2) * CHUNK_KIT)); if (MOVIL && where[0] === 'd') continue; /* en el móvil, las losas quietas van juntas (juntas.ts) */ let l: THREE.Mesh | null = null; if (r.l) { l = new THREE.Mesh(r.l, mat); l.matrixAutoUpdate = m.matrixAutoUpdate; l.castShadow = m.castShadow; l.receiveShadow = true; l.userData.sh = m.castShadow; l.userData.par = -1; m.userData.par = 1; m.parent!.add(l); } const T = new Tramo(l ? m : null, l ?? m, r.q); (l ?? m).userData.tramo = T; if (l) m.userData.tramo = null; this.tramos.push(T); }
    }
    this.buckets.clear(); for (const [id, q] of de) this.muros.set(id, [...q].flatMap(([g, [a, n]]) => { const m = malla.get(g); return m && n ? [{ m, a, n }] : []; })); PISTAS.add(this.tramos);
  }
  /** Quita de la vista un obstáculo reventado (ariete de La Huida): todos los vértices del muro a un mismo punto, sin mallas ni materiales nuevos. */
  rompe(id: number) { for (const q of this.muros.get(id) ?? []) { const p = q.m.geometry.attributes.position as THREE.BufferAttribute, v = p.array as Float32Array, i = q.a * 3; if (q.era) continue; q.era = v.slice(i, i + q.n * 3); for (let k = 3; k < q.n * 3; k++) v[i + k] = v[i + (k % 3)]!; p.addUpdateRange(i, q.n * 3); p.needsUpdate = true; } for (const m of this.movers) if (m.b.id === id) m.hidden = true; }
  /** Todo entero otra vez: el mismo nivel puede jugarse suelto después, sin volver a montarse. */
  recompone() { for (const l of this.muros.values()) for (const q of l) if (q.era) { const p = q.m.geometry.attributes.position as THREE.BufferAttribute; (p.array as Float32Array).set(q.era, q.a * 3); p.addUpdateRange(q.a * 3, q.n * 3); p.needsUpdate = true; q.era = undefined; } for (const m of this.movers) m.hidden = false; }
  /** Losa que mira entera al sol: la sombra la hace la panza (se dibujan las caras de atrás), así que ella sobra. En bucles y barriles no se cumple. */
  private alSol(g: THREE.BufferGeometry, min: number) { const [x, y, z] = new THREE.Vector3(...this.look.sun).normalize().toArray(), n = g.attributes.normal!; for (let i = 0; i < n.count; i++) if (n.getX(i) * x + n.getY(i) * y + n.getZ(i) * z < min) return false; return true; }
  private turn = 0; private tramos: Tramo[] = [];
  /** Solo dibuja y proyecta sombra lo que está al alcance. */
  cull(p: THREE.Vector3, dist: number) { if (this.turn++ % 8) return; for (const m of this.group.children as any[]) { const b = m.geometry?.boundingSphere; if (!b || !m.isMesh || m.matrixAutoUpdate) continue; const d = b.center.distanceTo(p) - b.radius; m.visible = d < dist; m.castShadow = m.userData.sh && d < 260; } }
  private bucket(k: string) { let g = this.buckets.get(k); if (!g) this.buckets.set(k, (g = new Geo())); return g; }
  /** Malla donde va una superficie. Con arquitectura propia, todo menos la cubierta y las placas cae en una sola, y la superficie viaja en el vértice. */
  private cubo(key: string, s: number, dyn = -1): Geo {
    const [kind, slot] = key.split('|'), kit = this.obra && kind !== 'deck' && kind !== 'aviso', k = `${dyn >= 0 ? 'd' + dyn : kit ? 'k' + Math.floor(s / CHUNK_KIT) : Math.floor(s / CHUNK)}|${kit ? 'kit|' : key}`; if (!kit) return this.bucket(k);
    let g = this.buckets.get(k) as GeoKit | undefined; if (!g) this.buckets.set(k, (g = new GeoKit())); return g.con(kind === 'warn' ? 'glow2' : kind === 'strip' ? 'glow' : slot || 'coral');
  }
  private addMover(b: Block, obj: THREE.Object3D, base: THREE.Vector3) { const s = (b.s0 + b.s1) / 2, c = this.cu.at(s, (b.x0 + b.x1) / 2, topAt(b, s), this.o), eje = new THREE.Vector3(c[0], c[1], c[2]).sub(base), o = this.cu.at(s, 0, 0, this.o, true); this.movers.push({ b, obj, base, eje, q0: obj.quaternion.clone(), R: new THREE.Vector3(o[3], o[4], o[5]), U: new THREE.Vector3(o[6], o[7], o[8]), F: new THREE.Vector3(o[9], o[10], o[11]), hidden: false }); this.group.add(obj); }
  private slices(b: Block, step = 3) { const n = Math.max(2, Math.ceil((b.s1 - b.s0) / step)), a: number[] = []; for (let i = 0; i <= n; i++) a.push(b.s0 + ((b.s1 - b.s0) * i) / n); return a; }
  /** Suelo corriente a la vista. El que tira un taladro lo parece hasta que cae: sin bordillo que lo delate. */ private quieto(q: Block) { return !q.motion && (!q.trigger || q.trigger.ataque !== undefined); }
  private open(b: Block, s: number, side: number) { // ¿hay otro suelo contiguo a este lado?
    const x = side < 0 ? b.x0 : b.x1, y = topAt(b, s); for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const q = this.lv.blocks[id]; if (q === b || q.role !== 'floor' || !this.quieto(q) || !q.seco !== !b.seco) continue; if (s < q.s0 - 0.1 || s > q.s1 + 0.1 || Math.abs(topAt(q, s) - y) > 0.25) continue; if (side < 0 ? q.x1 > x - 0.3 && q.x0 < x - 0.3 : q.x0 < x + 0.3 && q.x1 > x + 0.3) return false; } return true;
  }
  private joined(b: Block, end: number) { const s = end ? b.s1 : b.s0, y = end ? b.y1 : b.y0; return this.lv.blocks.some((q) => q !== b && q.role === 'floor' && this.quieto(q) && !q.seco === !b.seco && Math.abs((end ? q.s0 : q.s1) - s) < 0.3 && Math.abs((end ? q.y0 : q.y1) - y) < 0.25 && q.x0 <= b.x0 + 0.1 && q.x1 >= b.x1 - 0.1); }
  private P(s: number, x: number, y: number) { return this.cu.at(s, x, y, this.o); }

  private *floor(b: Block, sink: (k: string) => Geo, 
sube = false): Trozos {
    if (b.crater !== undefined) return placaCrater(this.lv, this.cu, b, sink, this.look.trim);
    if (this.lv.tubos) return placaTubo(this.lv, this.cu, b, sink, this.look.trim);
    const { look } = this, sl = this.slices(b), g = sink('deck|' + (b.surf === 'normal' ? b.firme ?? b.surf : b.surf)), dyn = !this.quieto(b), rnd = mulberry(b.id * 77 + 5)(), W = b.x1 - b.x0, xm = (b.x0 + b.x1) / 2, j0 = !dyn && this.joined(b, 0), j1 = !dyn && this.joined(b, 1), bev = this.obra ? 0 : 0.1, hil = hileras(W);
    let prev: number[] = [];
    const L: boolean[] = [], R: boolean[] = [];
    sl.forEach((s, i) => {
      const y = topAt(b, s), l = dyn || this.open(b, Math.min(b.s1 - 0.2, Math.max(b.s0 + 0.2, s)), -1), r = dyn || this.open(b, Math.min(b.s1 - 0.2, Math.max(b.s0 + 0.2, s)), 1); L.push(l); R.push(r);
      const end = Math.min(j0 ? 99 : s - b.s0, j1 ? 99 : b.s1 - s), row: number[] = [];
      for (const x of [b.x0 + (l ? bev : 0), xm, b.x1 - (r ? bev : 0)]) { const e = Math.min(l ? x - b.x0 : 99, r ? b.x1 - x : 99), q = this.P(s, x, y); row.push(g.v(q[0], q[1], q[2], x, s, hil, Math.min(e, W / 2), end, rnd * 0.98 + (b.lvl ?? 0), (x - b.x0) / hil)); }
      if (i) for (let k = 0; k < 2; k++) g.quad(prev[k], prev[k + 1], row[k + 1], row[k]); prev = row;
    });
    if (this.obra) return yield* this.obra.suelo(b, sink('kit|') as GeoKit, (s, d) => dyn || this.open(b, Math.min(b.s1 - 0.2, Math.max(b.s0 + 0.2, s)), d), sube);
    // laterales y panza
    const rocky = ROCKY.has(look.side) && !dyn && b.surf === 'normal' && !b.atajo, sg = sink('side|' + (rocky ? look.side : look.side === 'coral' ? 'metal_painted' : 'metal_plate')), tg = sink('trim|' + look.trim), th = b.th;
    const prof = (s: number, i: number) => {
      const y = topAt(b, s), pts: [number, number, number][] = [];
      if (rocky) { // roca colgante: más profunda en el centro y rota en los extremos
        const ek = Math.min(1, Math.min(s - b.s0, b.s1 - s) / 9 + 0.12), dep = (2 + (3.2 + fbm(s * 0.045, b.id * 3.1, 1, 3) * 9) * Math.sqrt(ek)) * Math.min(1.6, 0.6 + W / 14); const N = 8;
        for (let k = 0; k <= N; k++) { const t = k / N, a = t * Math.PI, x = xm - Math.cos(a) * (W / 2 + 0.25 + Math.sin(a) * 0.4), n = fbm(x * 0.22 + 9, s * 0.17, b.id, 3); pts.push([x + n * 0.9 * Math.sin(a), y - 0.55 - Math.pow(Math.sin(a), 0.7) * dep * (0.8 + n), 0.95 - Math.sin(a) * 0.45]); }
      } else { const rib = i % 2 ? 0 : 0.18; pts.push([b.x0 + 0.05, y - 0.5, 0.8], [b.x0 + 0.12 - rib, y - th * 0.85, 0.7], [b.x0 + W * 0.16, y - th - 0.25 - rib, 0.5], [xm - W * 0.12, y - th - 1.1 - rib, 0.55], [xm + W * 0.12, y - th - 1.1 - rib, 0.55], [b.x1 - W * 0.16, y - th - 0.25 - rib, 0.5], [b.x1 - 0.12 + rib, y - th * 0.85, 0.7], [b.x1 - 0.05, y - 0.5, 0.8]); }
      return pts;
    };
    let pr: number[] = [], pt: number[] = []; const S2 = rocky ? this.slices(b, 2.2) : sl;
    S2.forEach((s, i) => { const row = prof(s, i).map(([x, y, ao]) => { const q = this.P(s, x, y); return sg.v(q[0], q[1], q[2], x, s, ao, 0, 99, rnd); }); if (i) for (let k = 0; k < row.length - 1; k++) sg.quad(pr[k], row[k], row[k + 1], pr[k + 1]); pr = row; });
    for (const s of [b.s0, b.s1]) { const f = s === b.s0, pts = prof(s, 0), y = topAt(b, s), c = this.P(s, xm, y - 0.5), ci = sg.v(c[0], c[1], c[2], 0, s, 0.7, 0, 99, rnd), row = pts.map(([x, yy, ao]) => { const q = this.P(s, x, yy); return sg.v(q[0], q[1], q[2], x, s, ao, 0, 99, rnd); }); for (let k = 0; k < row.length - 1; k++) f ? sg.i.push(ci, row[k], row[k + 1]) : sg.i.push(ci, row[k + 1], row[k]); }
    // canto biselado metálico alrededor de la cubierta
    sl.forEach((s, i) => {
      const y = topAt(b, s), row: number[] = [];
      for (const [x, yy, w] of [[b.x0 + bev, y, 1], [b.x0, y - bev, 1], [b.x0 - 0.03, y - 0.55, 0.3], [b.x1 + 0.03, y - 0.55, 0.3], [b.x1, y - bev, 1], [b.x1 - bev, y, 1]] as const) { const q = this.P(s, x, yy); row.push(tg.v(q[0], q[1], q[2], x, s, 1, 0, 99, rnd, w)); }
      if (i) { if (L[i] || L[i - 1]) { tg.quad(pt[0], row[0], row[1], pt[1]); tg.quad(pt[1], row[1], row[2], pt[2]); } if (R[i] || R[i - 1]) { tg.quad(row[5], pt[5], pt[4], row[4]); tg.quad(row[4], pt[4], pt[3], row[3]); } } pt = row;
    });
    // bordillo esculpido por fuera de la zona jugable, con canal de luz y aletas colgantes
    if (b.surf !== 'cristal') for (const side of [-1, 1]) { const O = side < 0 ? L : R, xb = side < 0 ? b.x0 : b.x1, lg = sink('warn|'); let a: number[] = [], e2: number[] = []; const wing = (this.lv.world * 3 + 1) % 4; sl.forEach((s, i) => { const y = topAt(b, s), taper = Math.min(1, Math.min(s - b.s0, b.s1 - s) / 5 + 0.02), h = (0.42 + (wing === 1 ? 0.12 * Math.sin(s * 0.35) : 0)) * taper, w = 0.75 * (0.5 + taper * 0.5), pf: [number, number, number, number][] = [[0.0, -0.1, 0.6, 0], [0.16, h * 0.62, 1, 0.8], [0.34, h, 1, 1], [w, h * 0.55, 1, 1], [w + 0.12, -0.35, 0.8, 0.4], [w * 0.55, -1.1 * taper - 0.3, 0.6, 0.2], [0, -0.6, 0.5, 0]]; const row = pf.map(([dx, dy, ao, we]) => { const q = this.P(s, xb + side * dx, y + dy); return tg.v(q[0], q[1], q[2], s, dx, ao, 0, 99, rnd, we); }), lr = [[w * 0.98 + 0.02, h * 0.5], [w + 0.1, h * 0.5 - 0.17]].map(([dx, dy]) => { const q = this.P(s, xb + side * dx, y + dy); return lg.v(q[0], q[1], q[2], s, dx, 1, 0, 99, 0.6); }); if (i && (O[i] || O[i - 1])) { for (let k = 0; k < row.length - 1; k++) side > 0 ? tg.quad(a[k], a[k + 1], row[k + 1], row[k]) : tg.quad(a[k], row[k], row[k + 1], a[k + 1]); side > 0 ? lg.quad(e2[0], e2[1], lr[1], lr[0]) : lg.quad(e2[0], lr[0], lr[1], e2[1]); } a = row; e2 = lr; }); }
    for (const [s, f, j] of [[b.s0, 1, j0], [b.s1, 0, j1]] as const) if (!j) { const y = topAt(b, s), a = [[b.x0, y], [b.x1, y], [b.x1, y - 0.6], [b.x0, y - 0.6]].map(([x, yy]) => { const q = this.P(s, x, yy); return tg.v(q[0], q[1], q[2], x, s, 1, 0, 99, rnd, 0.6); }); f ? tg.quad(a[0], a[3], a[2], a[1]) : tg.quad(a[0], a[1], a[2], a[3]); }
  }
  /** Placa de cara al jugador en el metro `s`. `clase`: 0 flechas hacia arriba, 1 muro. */
  private placa(g: Geo, s: number, x0: number, x1: number, y0: number, y1: number, clase = 0) { const m = (x0 + x1) / 2, a = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => { const q = this.P(s, x!, y!); return g.v(q[0]!, q[1]!, q[2]!, x! - m, y! - y0, 1, clase, y1 - y0, 0.5, x1 - x0); }); g.quad(a[0]!, a[1]!, a[2]!, a[3]!); }
  /** Plataforma más alta que lo anterior: frente amarillo y negro con el canto encendido, un poste con flecha a cada lado y flechas pintadas en el suelo de antes. */
  private sube(b: Block, dh: number, desde: Block[], sink: (k: string) => Geo) {
    const g = sink('aviso|'), y = b.y0, s = b.s0, dyn = !!(b.motion || b.trigger); this.placa(g, s - 0.09, b.x0 + 0.05, b.x1 - 0.05, y - Math.min(Math.max(1.5, dh - 0.12), 3.2), y - 0.02);
    for (const d of [-1, 1]) {
      const xb = d < 0 ? b.x0 : b.x1, xc = xb + d * 1.5, libre = !this.lv.blocks.some((q) => q !== b && q.s1 > s - 3 && q.s0 < s + 4 && (d < 0 ? q.x0 < xb - 0.4 && q.x1 > xb - 2.6 : q.x1 > xb + 0.4 && q.x0 < xb + 2.6) && q.y0 - q.th < y + 5 && q.y0 > y - 9); if (!libre) continue;
      const caja = (s0: number, s1: number, x0: number, x1: number, y0: number, y1: number) => { const v = [[s0, x0, y0], [s0, x1, y0], [s0, x1, y1], [s0, x0, y1], [s1, x0, y0], [s1, x1, y0], [s1, x1, y1], [s1, x0, y1]].map(([ss, x, yy]) => { const q = this.P(ss!, x!, yy!); return g.v(q[0]!, q[1]!, q[2]!, x!, ss!, 0.9, 5, 99, 0.5, 0.7); }); for (const [i, j, k, l] of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]] as const) g.quad(v[i]!, v[j]!, v[k]!, v[l]!); };
      caja(s + 0.3, s + 0.52, xc - 0.11, xc + 0.11, y - 1, y + 1.5); caja(s + 0.3, s + 0.52, Math.min(xb, xc), Math.max(xb, xc), y - 0.75, y - 0.5); caja(s + 0.22, s + 0.42, xc - 0.85, xc + 0.85, y + 1.35, y + 3.95); this.placa(g, s + 0.17, xc - 0.78, xc + 0.78, y + 1.42, y + 3.88, 6);
    }
    if (dyn) return; for (const q of desde) {
      if (q.motion || q.trigger) continue; const x0 = Math.max(q.x0, b.x0 - 1.5) + 0.4, x1 = Math.min(q.x1, b.x1 + 1.5) - 0.4, W = x1 - x0; if (W < 2) continue; const n = Math.max(1, Math.round(W / 6)), w = Math.min(2.1, (W / n) * 0.4), e = Math.min(q.s1, s) - 1.4, p = (ss: number, x: number, k: number) => { const v = this.P(ss, x, topAt(q, ss) + 0.035); return g.v(v[0]!, v[1]!, v[2]!, x, k, 1, 2, 1, 0.5, 9); };
      for (let k = 0; k < 4; k++) { const a = e - k * 4.4, t1 = 1.25, c = w * 0.85; if (a - c - t1 < q.s0 + 1) break; for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * W) / n; g.quad(p(a - t1, x, k), p(a - c - t1, x + w, k), p(a - c, x + w, k), p(a, x, k)); g.quad(p(a - c - t1, x - w, k), p(a - t1, x, k), p(a, x, k), p(a - c, x - w, k)); } }
    }
  }
  /** Cresta que lanza a fondo: flechas blancas en el suelo que corren hacia el despegue y, a cada lado, un pilón con una luz que sube. */
  private cresta(s: number) {
    const sink = (k: string) => this.bucket(`${Math.floor(s / CHUNK)}|${k}`), g = sink('aviso|'), fijo = (ss: number) => this.lv.blocks.filter((b) => b.role === 'floor' && !b.atajo && !b.motion && !b.trigger && ss >= b.s0 && ss <= b.s1), y0 = Math.min(...fijo(s).map((b) => topAt(b, s))), en = (ss: number) => fijo(ss).filter((b) => Math.abs(topAt(b, ss) - y0) < 0.3), L = en(s); if (!L.length) return;
    const p = (b: Block, ss: number, x: number, k: number) => { const v = this.P(ss, x, topAt(b, ss) + 0.04); return g.v(v[0]!, v[1]!, v[2]!, x, k, 1, 3, 1, 0.5, 9); }, { d } = caeA(this.lv, s);
    // la losa siguiente está a un lado: las tres últimas filas apuntan hacia allí, estiradas a lo largo para que se lean a ras
    if (d) for (let k = 0; k < 3; k++) for (const x of [-12, -6, 0, 6, 12]) { const a = s - 5.5 - k * 9.5, h = 3.9, b = en(a).find((q) => x > q.x0 && x < q.x1); if (!b || a - h < b.s0 || a + h > b.s1) continue; const v = (ss: number, xx: number) => p(b, ss, x + d * xx, k * 0.7 - xx * 0.5), Q = (...e: number[]) => (d > 0 ? g.quad(e[0]!, e[1]!, e[2]!, e[3]!) : g.quad(e[3]!, e[2]!, e[1]!, e[0]!)); Q(v(a - h, -2), v(a - h, -0.6), v(a, 2.2), v(a, 0.8)); Q(v(a, 0.8), v(a, 2.2), v(a + h, -0.6), v(a + h, -2)); }
    for (let k = d ? 4 : 0; k < (d ? 7 : 5); k++) for (const x of [-12, -6, 0, 6, 12]) { const a = s - 1 - k * 8, b = en(a - 1).find((q) => x > q.x0 && x < q.x1); if (!b || a - 5 < b.s0 || a > b.s1) continue; const w = 2, h = 1.5, c = 2.4; g.quad(p(b, a - h, x, k), p(b, a - c - h, x + w, k), p(b, a - c, x + w, k), p(b, a, x, k)); g.quad(p(b, a - c - h, x - w, k), p(b, a - h, x, k), p(b, a, x, k), p(b, a - c, x - w, k)); }
    this.pilones(g, s, Math.min(...L.map((q) => q.x0)), Math.max(...L.map((q) => q.x1)), y0, 6.4);
  }
  /** Un poste a cada lado con una luz que sube: la altura dice cuánto hay que saltar. */
  private pilones(g: Geo, s: number, x0: number, x1: number, y0: number, H: number, /** cuánto se ensancha */ m = 1) {
    if (cierre(this.lv, s) > 0.5) return; // dentro del tubo crecen hacia el centro, que es por donde va la cámara
    for (const d of [-1, 1]) {
      const xc = (d < 0 ? x0 : x1) + d * 1.5, v = [[0, -0.5, -1.2], [0, 0.5, -1.2], [0, 0.3, H], [0, -0.3, H], [0.7, -0.5, -1.2], [0.7, 0.5, -1.2], [0.5, 0.3, H], [0.5, -0.3, H]].map(([a, x, y]) => { const q = this.P(s + 0.2 + a!, xc + x! * m, y0 + y!); return g.v(q[0]!, q[1]!, q[2]!, x!, y!, 0.9, 5, 99, 0.5, 0.7); }); for (const [i, j, k, l] of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]] as const) g.quad(v[i]!, v[j]!, v[k]!, v[l]!);
      this.placa(g, s + 0.12, xc - 0.2 * m, xc + 0.2 * m, y0 + 0.2, y0 + H - 0.25, 4);
    }
  }
  /** Rampa de atajo: flechas pintadas que corren hacia el labio, cada vez más juntas, y dos paneles de flechas al pie y en el labio. */
  private rampa(a: Atajo) {
    const L = this.lv.blocks.filter((b) => b.atajo === a.id && b.s1 <= a.e + 0.1), sink = (k: string) => this.cubo(k, (a.s0 + a.e) / 2), g = sink('aviso|'), y = (s: number) => { const b = L.find((q) => s >= q.s0 && s <= q.s1) ?? L[0]!; return topAt(b, s); }, x0 = L[0]!.x0, x1 = L[0]!.x1, m = (x0 + x1) / 2, w = 3.1;
    const p = (s: number, x: number, k: number) => { const q = this.P(s, x, y(s) + 0.045); return g.v(q[0]!, q[1]!, q[2]!, x, -k, 1, 2, 1, 0.5, 9); };
    for (let s = a.s0 + 1.5, k = 0; s + 5.2 < a.e - 0.4; k++, s += 7.4 - 2.2 * ((s - a.s0) / (a.e - a.s0))) for (const d of [-1, 1]) { const e = s + 2.6, h = 1.9, n = 2; for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n, A = p(e - u0 * 2.6, m + d * w * u0, k), B = p(e - u1 * 2.6, m + d * w * u1, k), C = p(e - u1 * 2.6 + h, m + d * w * u1, k), D = p(e - u0 * 2.6 + h, m + d * w * u0, k); d > 0 ? g.quad(A, B, C, D) : g.quad(B, A, D, C); } }
    for (const s of [a.s0 + 0.6, a.e - 0.8]) for (const d of [-1, 1]) {
      const xc = (d < 0 ? x0 : x1) + d * 1.35, yy = y(s), caja = (s0: number, s1: number, xa: number, xb: number, y0: number, y1: number) => { const v = [[s0, xa, y0], [s0, xb, y0], [s0, xb, y1], [s0, xa, y1], [s1, xa, y0], [s1, xb, y0], [s1, xb, y1], [s1, xa, y1]].map(([ss, x, z]) => { const q = this.P(ss!, x!, z!); return g.v(q[0]!, q[1]!, q[2]!, x!, ss!, 0.9, 5, 99, 0.5, 0.7); }); for (const [i, j, k, l] of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]] as const) g.quad(v[i]!, v[j]!, v[k]!, v[l]!); };
      caja(s + 0.14, s + 0.38, xc - 0.12, xc + 0.12, Math.min(yy - 0.6, a.y - 0.2), yy + 1.2); caja(s + 0.05, s + 0.27, xc - 0.95, xc + 0.95, yy + 1.05, yy + 4.15); this.placa(g, s, xc - 0.87, xc + 0.87, yy + 1.13, yy + 4.07, 6);
    }
  }
  /** Muro, techo o dintel con biseles, zócalo y franja de aviso en la cara de choque. */
  private *box(b: Block, sink: (k: string) => Geo): Trozos {
    if (this.obra) { if ((yield* this.obra.bloque(b, sink('kit|') as GeoKit)) && b.x1 - b.x0 > 2) this.obra.banda(b, sink('aviso|'), b.th <= 92 / this.lv.g ? 0 : 1); return; }
    const g = sink('trim|' + (this.look.deck === 'sandstone' ? 'sandstone' : this.look.deck === 'asphalt' ? 'concrete' : 'metal_plate')), rnd = mulberry(b.id * 31 + 1)(), sl = this.slices(b, 4), e = Math.min(0.18, (b.x1 - b.x0) * 0.1); let pr: number[] = [];
    const ring = (s: number, ins: number) => { const t = topAt(b, s), bt = t - b.th + 0.0, X0 = b.x0 + ins, X1 = b.x1 - ins; return ([[X0, bt + ins, 0.45, 0], [X0, t - e - ins, 1, 1], [X0 + e, t - ins, 1, 1], [X1 - e, t - ins, 1, 1], [X1, t - e - ins, 1, 1], [X1, bt + ins, 0.45, 0], [X0, bt + ins, 0.45, 0]] as const).map(([x, y, ao, w]) => { const q = this.P(s, x, y); return g.v(q[0], q[1], q[2], x, s, ao, 0, 99, rnd, w); }); };
    const rows: [number, number][] = [[b.s0, e], ...sl.map((s, i) => [i === 0 ? s + e : i === sl.length - 1 ? s - e : s, 0] as [number, number]), [b.s1, e]];
    rows.forEach(([s, ins], i) => { const row = ring(s, ins); if (i) for (let k = 0; k < 6; k++) g.quad(pr[k], pr[k + 1], row[k + 1], row[k]); if (i === 0) for (let k = 1; k < 5; k++) g.i.push(row[0], row[k + 1], row[k]); if (i === rows.length - 1) for (let k = 1; k < 5; k++) g.i.push(row[0], row[k], row[k + 1]); pr = row; });
    // franja luminosa en la cara que ve el jugador
    const w = sink(b.role === 'roof' ? 'strip|' : 'warn|'), t = topAt(b, b.s0), bt = t - b.th, y1 = b.role === 'roof' ? bt + 0.35 : t - 0.35, y0 = y1 - 0.16, m = 0.3;
    if (b.role === 'wall' && b.x1 - b.x0 > 2 && (!b.motion || this.lv.tubos)) { const alto = b.th <= 92 / this.lv.g; this.placa(sink('aviso|'), b.s0 - 0.08, b.x0 + 0.12, b.x1 - 0.12, this.lv.tubos ? t - b.th + 0.3 : alto ? t - Math.min(b.th - 0.1, 2.2) : t - 1.5, t - 0.12, alto ? 0 : 1); }
    else if (b.x1 - b.x0 > 0.9) { const a = [[b.x0 + m, y0], [b.x1 - m, y0], [b.x1 - m, y1], [b.x0 + m, y1]].map(([x, y]) => { const q = this.P(b.s0 - 0.04, x, y); return w.v(q[0], q[1], q[2], x, y, 1, 0, 99, 0.5); }); w.quad(a[0], a[1], a[2], a[3]); }
    // luces interiores de túnel
    if (b.role === 'roof' && b.s1 - b.s0 > 20) { const q = sink('strip|'); for (let s = b.s0 + 4; s < b.s1 - 2; s += 9) for (const x of [b.x0 + 0.5, b.x1 - 0.9]) { const y = topAt(b, s) - b.th - 0.03, a = [[s, x], [s, x + 0.35], [s + 2.6, x + 0.35], [s + 2.6, x]].map(([ss, xx]) => { const v = this.P(ss, xx, y); return q.v(v[0], v[1], v[2], xx, ss, 1, 0, 99, 0.4); }); q.quad(a[0], a[3], a[2], a[1]); } }
  }
  /** Obstáculos con modelo del kit, ajustado al volumen de choque exacto. */
  private piece(b: Block): boolean {
    const rnd = mulberry(b.id * 13 + 3), w = this.lv.world, name = b.role === 'press' ? 'press_head' : b.role === 'crane' ? (w === 4 ? 'press_head' : w === 3 ? 'asteroid_b' : 'crane_hook') : b.role === 'rock' ? (w === 3 ? 'asteroid_' + 'abcd'[Math.floor(rnd() * 4)] : rnd() < 0.5 ? 'boulder_a' : 'boulder_b') : b.role === 'pillar' ? (w === 2 ? 'column' : w === 6 ? 'monolith_a' : 'post') : 'container';
    const p = this.assets.get(name); if (!p) return false; const m = this.assets.mesh(name, this.look, b.role === 'press' ? 0xffb08a : 0xffffff)!, sc = (s: number) => (s < 0.01 ? 1 : s), t = topAt(b, (b.s0 + b.s1) / 2);
    const g = new THREE.Group(), o = this.cu.at((b.s0 + b.s1) / 2, (b.x0 + b.x1) / 2, t - b.th, this.o, true), kx = (b.x1 - b.x0) / sc(p.size.x), ky = b.th / sc(p.size.y), kz = (b.s1 - b.s0) / sc(p.size.z);
    m.scale.set(kx, ky, kz); m.position.set(-(p.min.x + p.max.x) / 2 * kx, -p.min.y * ky, -(p.min.z + p.max.z) / 2 * kz); g.add(m);
    if (b.role === 'press' || b.role === 'crane') { // vástago o cables
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(b.role === 'press' ? 0.8 : 0.07, b.role === 'press' ? 0.8 : 0.07, 40, 12), this.plain()); rod.position.y = b.th + 20; rod.castShadow = true; g.add(rod);
    }
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(o[3], o[4], o[5]), new THREE.Vector3(o[6], o[7], o[8]), new THREE.Vector3(-o[9], -o[10], -o[11])));
    const base = new THREE.Vector3(o[0], o[1], o[2]); g.position.copy(base); if (b.motion || b.trigger) this.addMover(b, g, base); else this.group.add(g); return true;
  }
  private _plain?: THREE.Material; private plain() { return (this._plain ??= Object.assign(new THREE.MeshStandardNodeMaterial({ color: 0x55585c, metalness: 0.9, roughness: 0.35 }))); }
  dispose() { PISTAS.delete(this.tramos); for (const t of this.tramos) { t.f?.geometry.dispose(); t.l.geometry.dispose(); } this.group.traverse((o: any) => { if (o.isMesh && !o.isInstancedMesh && this.group.children.includes(o)) o.geometry.dispose(); }); this.group.removeFromParent(); }
}
