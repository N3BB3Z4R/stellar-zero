// Qué hay de verdad entre dos puntos del mundo: un rayo contra lo que se dibuja. La física no sabe de rocas, suelo ni agua; esto sí. Solo se usa con la nave ya perdida, y en las herramientas.
import * as THREE from 'three/webgpu';
const FUERA = /cielo|sky|nube|niebla|humo|polvo|lluvia|diana|marca|sombra|halo|rayo|luz|estela|trail|part/i;
export interface Toque { p: THREE.Vector3; n: THREE.Vector3; o: THREE.Object3D; agua: boolean; d: number }
export class Topa {
  private r = new THREE.Raycaster(); private L: THREE.Object3D[] = []; private hits: THREE.Intersection[] = []; private dir = new THREE.Vector3();
  /** Lo primero sólido yendo de `a` a `b`. `salvo`: ramas que no cuentan (la nave, la pista). */
  entre(raiz: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, salvo?: Set<THREE.Object3D>): Toque | null { return this.todo(raiz, a, b, salvo)[0] ?? null; }
  todo(raiz: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, salvo?: Set<THREE.Object3D>): Toque[] {
    const L = this.L, d = this.dir.copy(b).sub(a), l = d.length(); if (l < 1e-3) return []; L.length = 0; this.junta(raiz, salvo); this.r.set(a, d.divideScalar(l)); this.r.near = 0; this.r.far = l; this.hits.length = 0;
    for (const o of L) o.raycast(this.r, this.hits); L.length = 0;
    return this.hits.sort((x, y) => x.distance - y.distance).map((h) => ({ p: h.point, n: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0), o: h.object, agua: esAgua(h.object), d: h.distance }));
  }
  private junta(o: THREE.Object3D, salvo?: Set<THREE.Object3D>) { if (!o.visible || salvo?.has(o)) return; if ((o as any).isMesh && solido(o as THREE.Mesh)) this.L.push(o); for (const c of o.children) this.junta(c, salvo); }
}
const AGUA = /agua|mar|water|lago|sea/i, /** El material sin el nombre del mapa: en «Arrecife de nubes» todo parecía una nube. */ nombre = (o: any): string => ((Array.isArray(o.material) ? o.material[0] : o.material)?.name ?? '').split('|')[0];
export const esAgua = (o: THREE.Object3D) => AGUA.test(o.name + ' ' + nombre(o));
/** `quieto`: además, que su forma sea la que se conoce aquí. Lo que mueve la tarjeta (el mar, las nubes) no la tiene; las piezas del decorado solo se mecen un palmo. */
export const solido = (o: THREE.Mesh, quieto = false) => { const m: any = Array.isArray(o.material) ? o.material[0] : o.material; return !!m && m.visible && !FUERA.test(o.name) && !FUERA.test(nombre(o)) && (!m.transparent || /agua|mar|water|cristal|vidrio|glass/i.test(o.name + ' ' + nombre(o))) && !(o.geometry as any).isInstancedBufferGeometry && !(quieto && m.positionNode && nombre(o) !== 'kit'); };
