import * as THREE from 'three/webgpu';
import { glb } from './glb.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Materials, resplandor, slotCode } from './materials.ts';
import type { WorldLook } from './worlds.ts';
import { insiste } from './hilo.ts';
import { CON } from './arquitectura.ts';
import { MeshoptSimplifier as Mo } from 'three/addons/libs/meshopt_simplifier.module.js';
import { aligera } from './ligeras.ts';
import { MOVIL } from './movil.ts'; import { pieza } from './peso.ts';
/** En Móvil, la pieza del kit con lo que se aprecia a 720 líneas: de cerca va la que en el PC es la ligera (dos o tres mil caras) y, de lejos, otra con la cuarta parte. Las que ya eran menudas se quedan con la suya. */
const ligero = (lod: Piece['lod'], box: THREE.Box3, name: string) => { if (!MOVIL) return; const z = box.getSize(new THREE.Vector3()).length(), n = (l: Piece['lod'][0]) => l.reduce((a, q) => a + (q.geo.index?.count ?? 0) / 3, 0), con = (l: Piece['lod'][0], e: number, t = 0) => l.map((q) => ({ ...q, geo: q.slot === 'kit' ? pieza(q.geo, e, t) : q.geo })); const l1 = lod[1]!.length ? lod[1]! : lod[0]!, l0 = n(lod[0]!) > 1200 && !/_(rotura|boca)$/.test(name) /* la testa de cada hueco se ve de frente y de cerca: su ligera deja los troncos en rombos */ ? l1 : lod[0]!; lod[0] = con(l0, n(l0) < 800 || l0 !== l1 ? 0.006 : Math.min(0.12, 0.012 + z * 0.0015)); lod[1] = n(l1) < 800 ? con(l1, 0.008) : con(l1, Math.min(0.8, 0.02 + z * 0.006), Math.floor(n(l1) * 0.25)); /* las ya menudas, casi enteras: los troncos quedaban en rombos */ };
export interface Piece { name: string; lod: { geo: THREE.BufferGeometry; slot: string }[][]; size: THREE.Vector3; min: THREE.Vector3; max: THREE.Vector3 }
/** Lo mismo que `mergeVertices` de three (igual redondeo, igual orden) para atributos de coma flotante sin índice. Aquel monta un texto por vértice: 100-160 ms por pieza con el menú parado. */
export function suelda(g: THREE.BufferGeometry) {
  const A = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], n = g.attributes.position!.count, w = A.reduce((a, [, t]) => a + t.itemSize, 0), K = new Int32Array(n * w); let o = 0, m = 1, u = 0;
  for (const [, t] of A) { const s = t.itemSize, v = t.array; for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) K[i * w + o + k] = v[i * s + k]! * 1e4 + 0.5; o += s; }
  while (m < n * 2) m *= 2; const T = new Int32Array(m).fill(-1), ix = new Uint32Array(n), de = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const a = i * w; let h = 0; for (let k = 0; k < w; k++) { h = Math.imul(h ^ K[a + k]!, 0x9e3779b1); h ^= h >>> 15; }
    for (let p = h & (m - 1); ; p = (p + 1) & (m - 1)) { const q = T[p]!; if (q < 0) { T[p] = ix[i] = u; de[u++] = i; break; } const b = de[q]! * w; let k = 0; while (k < w && K[a + k] === K[b + k]) k++; if (k === w) { ix[i] = q; break; } }
  }
  const r = new THREE.BufferGeometry(); for (const [name, t] of A) { const s = t.itemSize, v = new Float32Array(u * s); for (let j = 0; j < u; j++) for (let k = 0; k < s; k++) v[j * s + k] = t.array[de[j]! * s + k]!; r.setAttribute(name, new THREE.BufferAttribute(v, s)); }
  return r.setIndex(new THREE.BufferAttribute(u > 65535 ? ix : Uint16Array.from(ix), 1));
}
/** La de lejos: con los mismos vértices que la ligera, la quinta parte de triángulos (se aparta un 2-3 % del tamaño de la pieza). Con menos de 400 no compensa otro dibujo más. */
export function lejana(p: Piece) {
  if (p.lod[2]) return p.lod[2]; const { geo, slot } = p.lod[1]![0]!, ix = geo.index, n = geo.attributes.position!.count; if (!ix || ix.count < 1200 || !geo.attributes.aSlot || p.lod[1]!.length > 1) return (p.lod[2] = []);
  const A = new Float32Array(n * 6), N = geo.attributes.normal!.array, S = geo.attributes.aSlot.array; for (let i = 0; i < n; i++) { A.set([N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!, S[i * 4]!, S[i * 4 + 1]!, S[i * 4 + 3]!], i * 6); }
  const [I] = Mo.simplifyWithAttributes(new Uint32Array(ix.array), geo.attributes.position!.array as Float32Array, 3, A, 6, [0.5, 0.5, 0.5, 1, 1, 1], null, Math.floor(ix.count / 15) * 3, 0.03, ['Permissive', 'Prune']);
  if (I.length > ix.count * (MOVIL ? 0.75 : 0.5)) return (p.lod[2] = []); const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(new THREE.BufferAttribute(n > 65535 ? I : Uint16Array.from(I), 1)); return (p.lod[2] = [{ geo: g, slot }]);
}
/** Carga perezosa de piezas del kit. Si falta una, se omite sin romper la partida. */
export class Assets {
  pieces = new Map<string, Piece | null>(); pend = new Map<string, Promise<Piece | null>>(); mats: Materials;
  constructor(m: Materials) { this.mats = m; } /** Suelta el hilo entre pieza y pieza, que se preparan de una en una. */ respira?: () => Promise<void>; private cola: Promise<void> = Promise.resolve();
  async load(names: Iterable<string>, onP?: (p: number) => void) { const l = [...new Set([...names].flatMap((n) => [n, ...(CON[n] ?? [])]))]; let d = 0; await Promise.all(l.map((n) => this.one(n).then(() => onP?.(++d / l.length)))); }
  one(name: string): Promise<Piece | null> {
    let p = this.pend.get(name); if (p) return p;
    p = insiste(() => glb(name)).then(async (g) => { await Mo.ready; const suelto = () => (this.respira ? (this.cola = this.cola.then(this.respira)) : null); await suelto();
      const lod: Piece['lod'] = [[], []], box = new THREE.Box3(); g.scene.updateMatrixWorld(true);
      g.scene.traverse((o: any) => { if (!o.isMesh) return; let n: any = o, k = 0; while (n) { if (/_lod1/.test(n.name)) k = 1; n = n.parent; } const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 4).fill(0.7), 4)); if (k === 0) { geo.computeBoundingBox(); box.union(geo.boundingBox); } const sl = o.material.name.replace(/\.\d+$/, ''); lod[k].push({ geo, slot: name === 'billboard' && sl === 'glow' ? 'screen' : sl }); });
      for (const k of [0, 1]) if (lod[k].length) { const scr = lod[k].filter((q) => q.slot === 'screen'); for (const { geo } of scr) if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2)); lod[k] = lod[k].filter((q) => q.slot !== 'screen'); // una sola malla por pieza: la superficie va en un atributo
        const gs = lod[k].map(({ geo, slot }) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, q = new THREE.BufferGeometry(), c = g.attributes.color, nm = g.attributes.normal, nr = new Float32Array(n * 3), col = new Float32Array(n * 4); for (let i = 0; i < n; i++) { nr[i * 3] = nm.getX(i); nr[i * 3 + 1] = nm.getY(i); nr[i * 3 + 2] = nm.getZ(i); col[i * 4] = c.getX(i); col[i * 4 + 1] = c.getY(i); col[i * 4 + 2] = c.getZ(i); col[i * 4 + 3] = 1; } const code = slotCode(slot), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(code, i * 4); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g.attributes.position.array), 3)); q.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); q.setAttribute('color', new THREE.BufferAttribute(col, 4)); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); q.setAttribute('aSlot', new THREE.BufferAttribute(a, 4)); return q; });
        await suelto(); let geo = mergeGeometries(gs)!; await suelto(); geo = resplandor(geo) as typeof geo; await suelto(); lod[k] = [{ geo: suelda(geo), slot: 'kit' }, ...scr]; await suelto(); }
      ligero(lod, box, name); if (!lod[1].length) lod[1] = lod[0]; const pc: Piece = { name, lod, size: box.getSize(new THREE.Vector3()), min: box.min.clone(), max: box.max.clone() }; this.pieces.set(name, pc); return pc;
    }).catch((e) => { console.warn('pieza no disponible:', name, e?.message ?? e); this.pieces.set(name, null); this.pend.delete(name); /* el nivel siguiente la vuelve a pedir */ return null; });
    this.pend.set(name, p); return p;
  }
  /** Pieza hecha en código: geometrías con su superficie. */
  make(name: string, parts: [THREE.BufferGeometry, string][]) {
    const box = new THREE.Box3(), gs = parts.map(([geo, slot]) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position!.count, q = new THREE.BufferGeometry(), code = slotCode(slot), a = new Float32Array(n * 4), col = new Float32Array(n * 4).fill(0.85); for (let i = 0; i < n; i++) { a.set(code, i * 4); col[i * 4 + 3] = 1; } g.computeBoundingBox(); box.union(g.boundingBox!); q.setAttribute('position', g.attributes.position!); q.setAttribute('normal', g.attributes.normal!); q.setAttribute('color', new THREE.BufferAttribute(col, 4)); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); q.setAttribute('aSlot', new THREE.BufferAttribute(a, 4)); return q; });
    const l = [{ geo: suelda(resplandor(mergeGeometries(gs)!)), slot: 'kit' }], lod: Piece['lod'] = [l, l]; ligero(lod, box, name); this.pieces.set(name, { name, lod, size: box.getSize(new THREE.Vector3()), min: box.min.clone(), max: box.max.clone() });
  }
  get(n: string) { return this.pieces.get(n) ?? null; }
  mesh(name: string, look: WorldLook, tint = 0xffffff, key?: string): THREE.Group | null { const p = this.get(name); if (!p) return null; const g = new THREE.Group(); for (const m of p.lod[0]) { const q = new THREE.Mesh(m.geo, this.mats.slot(m.slot, tint, look, { key })); q.castShadow = q.receiveShadow = true; q.userData.pieza = name; g.add(q); } return g; }
  /** Instancias troceadas por cercanía para que el recorte por cámara sirva. */
  instances(name: string, mats: THREE.Matrix4[], look: WorldLook, lod: 0 | 1 | 2 = 0, tint = 0xffffff, shadow = true): THREE.InstancedMesh[] { const p = this.get(name); if (!p || !mats.length) return []; return (lod === 2 ? lejana(p) : p.lod[lod]!).map((m) => { const im = new THREE.InstancedMesh(m.geo, this.mats.slot(m.slot, tint, look), mats.length); mats.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = shadow; im.receiveShadow = true; im.userData.pieza = name; im.computeBoundingSphere(); if (shadow) aligera(im, 0.03); return im; }); }
}
