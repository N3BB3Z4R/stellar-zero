// Montar un nivel sin parar la página: el trabajo va en funciones que sueltan (`yield`) entre pieza y pieza, y quien las recorre decide cuándo dejar respirar al navegador.
import type * as THREE from 'three/webgpu'; import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export type Trozos<T = void> = Generator<undefined, T, undefined>;
/** Todo de una vez, sin soltar: herramientas, pruebas y lo que sigue llamándose de la manera de siempre. */
export function deGolpe<T>(g: Trozos<T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** Se ha pedido otro mapa: lo que hubiera a medias no vale. */
export const CORTE = new Error('corte');

/** Primeros dibujos de un nivel, a trozos. Cada objeto nuevo (por pasada: color, profundidad, cada sombra) monta su sombreador y sube su malla, y un solo dibujo con muchos paraba la página más de un segundo.
 *  Mientras está puesto, un dibujo solo estrena objetos hasta agotar su plazo; los demás quedan para el siguiente (`faltan`), y con `salta` los ya estrenados no se repiten. */
export class Estreno {
  faltan = 0; nuevos = 0; salta = true; private fin = 0; private pronto = 0; private vistos = new WeakSet<object>(); private hechos = new WeakSet<object>(); private r: any; private sc: Set<THREE.Object3D>;
  constructor(r: THREE.WebGPURenderer, sc: (THREE.Object3D | undefined)[]) {
    this.r = r; this.sc = new Set(sc.filter((q) => !!q) as THREE.Object3D[]); const era = this.r._renderObjectDirect, yo = this, K: unknown[] = [];
    this.r._renderObjectDirect = function (this: any, o: any, mat: any, scene: any, cam: any, luces: any, grupo: any, corte: any, pasada: any) {
      if (!yo.sc.has(scene)) return era.call(this, o, mat, scene, cam, luces, grupo, corte, pasada); const src = this._currentSourceMaterial;
      K.length = 0; K.push(o, mat, this._currentRenderContext, luces); if (src !== null) K.push(src); const q = this._objects.getChainMap(pasada).get(K);
      if (q && yo.hechos.has(q) && q.version === mat.version) { if (yo.salta) this._nodes.updateBefore(q); /* de aquí cuelgan las sombras */ else era.call(this, o, mat, scene, cam, luces, grupo, corte, pasada); return; }
      if (yo.nuevos) { const n = performance.now(); if (n > yo.fin || (n > yo.pronto && !yo.vistos.has(mat))) { yo.faltan++; return; } } yo.vistos.add(mat); // un material nuevo puede costar 40 ms él solo: se empieza con el dibujo recién abierto
      yo.nuevos++; era.call(this, o, mat, scene, cam, luces, grupo, corte, pasada); K.length = 0; K.push(o, mat, this._currentRenderContext, luces); if (src !== null) K.push(src); const n = this._objects.getChainMap(pasada).get(K); if (n) yo.hechos.add(n);
    };
  }
  /** Antes de cada dibujo: milisegundos que puede gastar en estrenos. */
  plazo(ms: number) { this.pronto = performance.now() + ms * 0.2; this.fin = this.pronto + ms * 0.8;  this.faltan = this.nuevos = 0; }
  quita() { delete this.r._renderObjectDirect; }
}
/** Un paisaje puede ser una función corriente o una que suelta: con las dos vale. */
export function* suelta<T>(r: T | Trozos<T>): Trozos<T> { return r && typeof (r as Trozos<T>).next === 'function' ? yield* r as Trozos<T> : r as T; }
/** Lo mismo que `mergeGeometries` de three para piezas sin índice y con los mismos atributos, soltando entre pieza y pieza. */
export function* junta(G: THREE.BufferGeometry[]): Trozos<THREE.BufferGeometry> {
  const a = Object.keys(G[0]!.attributes), n = G.reduce((s, g) => s + g.attributes.position!.count, 0); if (G.some((g) => g.index || Object.keys(g.attributes).length !== a.length || a.some((k) => !g.attributes[k] || !((g.attributes[k] as THREE.BufferAttribute).array instanceof Float32Array)))) return mergeGeometries(G, false)!;
  const r = new BufferGeometry(); for (const k of a) { const w = G[0]!.attributes[k]!.itemSize, v = new Float32Array(n * w); let o = 0; for (const g of G) { const q = g.attributes[k]!.array; v.set(q, o); o += q.length; if (q.length > 3000) yield; } r.setAttribute(k, new BufferAttribute(v, w)); yield; } return r;
}
