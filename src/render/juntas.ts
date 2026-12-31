// Calidad Móvil: mallas sueltas del mismo material que están quietas se dibujan juntas, en una sola. En un teléfono cada dibujo cuesta procesador, por pocas caras que tenga.
// Las de siempre siguen en su sitio, sin dibujarse, y se miran cada fotograma: la que se esconde sale de la malla común y la que se mueve o cambia vuelve a dibujarse sola. Así nadie tiene que saber que esto existe.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Trozos } from './trozos.ts'; import { SOMBRAS } from './capas.ts';
/** Con más caras que estas, una malla ya vale su dibujo; y es lo que se busca en cada junta: menos, más dibujos; más, más caras fuera de la vista. */ const CARAS = 14000;
interface Suelta { o: THREE.Mesh; w: Float64Array; mat: unknown; geo: THREE.BufferGeometry; ver: number; capa: number; ini: number; ix: Uint32Array; puesta: boolean; sola: boolean }
const suyo = THREE.Object3D.prototype.onBeforeRender, V = new THREE.Vector3(), I = new THREE.Matrix4(), X = new THREE.Matrix4();
const seVe = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const mismo = (a: ArrayLike<number>, b: ArrayLike<number>) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i]! - b[i]!) > 1e-4) return false; return true; };
/** Lo colosal sale igual montado desde otro sitio si no cambia de tamaño (mega.ts: todo va en el vértice). Lo demás solo se junta si comparte matriz: entonces los vértices son los mismos. */
const viaja = (m: THREE.Material, e: number[]) => m.name.startsWith('coloso|') && [0, 4, 8].every((k) => Math.abs(Math.hypot(e[k]!, e[k + 1]!, e[k + 2]!) - 1) < 0.01);

/** Colgajos y adornos cuya sombra, en un teléfono, son dos o tres puntos que nadie distingue: cada uno era un dibujo más en la pasada de sombra. */
const MENUDAS = new Set(['hang_chain', 'hang_lamp', 'hang_sign', 'hang_weight', 'yoke', 'drone', 'bracket']);
/** Quita la sombra a lo menudo (o a todo, con `todo`) sin tocar lo demás. */
export const sinSombra = (r: THREE.Object3D | null | undefined, todo = false) => r?.traverse((o) => { if (!(o as THREE.Mesh).isMesh || !(todo || MENUDAS.has(o.userData.pieza))) return; o.castShadow = false; if (o.userData.sh) o.userData.sh = false; if (o.userData.capas !== undefined) o.userData.capas &= ~(SOMBRAS[0]! | SOMBRAS[1]! | SOMBRAS[2]!); });

/** Three rehace la matriz de cada objeto en cada pasada aunque no se haya movido, y con ella la de todo lo que lleva debajo: mil objetos, y casi ninguno se mueve. Así solo la rehace quien ha cambiado de sitio, giro o tamaño. */
function vaga(this: any) {
  const p = this.position, q = this.quaternion, s = this.scale, u = this.puesto as Float64Array;
  if (u[0] === p.x && u[1] === p.y && u[2] === p.z && u[3] === q.x && u[4] === q.y && u[5] === q.z && u[6] === q.w && u[7] === s.x && u[8] === s.y && u[9] === s.z && this.padre === this.parent) return;
  u[0] = p.x; u[1] = p.y; u[2] = p.z; u[3] = q.x; u[4] = q.y; u[5] = q.z; u[6] = q.w; u[7] = s.x; u[8] = s.y; u[9] = s.z; this.matrix.compose(p, q, s); this.matrixWorldNeedsUpdate = true; this.padre = this.parent;
}
export const perezosas = (r: THREE.Object3D) => r.traverse((o: any) => { if (o.matrixAutoUpdate && !o.puesto && o.updateMatrix === THREE.Object3D.prototype.updateMatrix) { o.puesto = new Float64Array(10).fill(NaN); o.updateMatrix = vaga; } });

export class Juntas {
  root = new THREE.Group(); private L: { m: THREE.Mesh; S: Suelta[] }[] = [];
  constructor() { this.root.name = 'juntas'; this.root.matrixAutoUpdate = false; }
  /** Busca qué se puede juntar bajo `raices` y lo junta. Suelta el hilo entre malla y malla. */
  *junta(raices: (THREE.Object3D | null | undefined)[]): Trozos {
    const G = new Map<string, THREE.Mesh[]>(), centro = new Map<THREE.Mesh, THREE.Vector3>(), caras = (o: THREE.Mesh) => (o.geometry.index?.count ?? o.geometry.attributes.position!.count) / 3;
    // por la mitad, a lo largo de lo más largo, hasta que cada montón sea de un tamaño razonable
    const parte = (l: THREE.Mesh[]): THREE.Mesh[][] => { const n = l.reduce((a, o) => a + caras(o), 0); if (l.length < 2 || n <= CARAS * 1.4) return [l]; const b = new THREE.Box3().setFromPoints(l.map((o) => centro.get(o)!)), t = b.getSize(V), e = t.x > t.z ? 'x' : 'z'; l.sort((p, q) => centro.get(p)![e] - centro.get(q)![e]); let k = 0, s = 0; while (k < l.length - 1 && (s < n / 2 || !k)) s += caras(l[k++]!); return [...parte(l.slice(0, k)), ...parte(l.slice(k))]; };
    for (const r of raices) { if (!r) continue; r.updateWorldMatrix(true, true); r.traverse((q) => {
      const o = q as THREE.Mesh & Record<string, any>, g = o.geometry, mat = o.material as THREE.Material; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || Array.isArray(mat) || !g?.attributes.position?.count || o.onBeforeRender !== suyo || !o.frustumCulled || o.userData.capas !== undefined || g.morphAttributes.position || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity || !o.layers.mask) return;
      if ((g as any).isInstancedBufferGeometry || (g.index?.count ?? g.attributes.position.count) > CARAS * 3 || g.attributes.position.count > 2 * (g.index?.count ?? Infinity) /* comparte los vértices de otra mayor */ || Object.values(g.attributes as Record<string, any>).some((a) => a.isInterleavedBufferAttribute || a.isStorageBufferAttribute || a.usage === THREE.DynamicDrawUsage)) return;
      if (mat.transparent && !mat.depthWrite) return; // lo transparente se ordena por malla: junto, se vería distinto
      const e = o.matrixWorld.elements; if (o.matrixWorld.determinant() < 0) return; g.computeBoundingSphere(); V.copy(g.boundingSphere!.center).applyMatrix4(o.matrixWorld);
      const k = [mat.uuid, o.userData.sh ?? o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, Object.entries(g.attributes as Record<string, any>).map(([n, a]) => n + a.itemSize + a.array.constructor.name + a.normalized).sort().join(), viaja(mat, e) ? '' : e.map((x) => x.toFixed(4)).join()].join('|'); centro.set(o, V.clone());
      (G.get(k) ?? G.set(k, []).get(k)!).push(o);
    }); }
    for (const l of [...G.values()].flatMap(parte)) { if (l.length < 2) continue; yield; const f = l[0]!, B = new THREE.Matrix4().copy(f.matrixWorld); if (viaja(f.material as THREE.Material, B.elements)) { const e = B.elements; B.identity().setPosition(e[12]!, e[13]!, e[14]!); } I.copy(B).invert();
      const P: THREE.BufferGeometry[] = [], S: Suelta[] = []; let ini = 0, base = 0; for (const o of l) { const g = new THREE.BufferGeometry(), n = o.geometry.attributes.position!.count, ix = o.geometry.index ? Uint32Array.from(o.geometry.index.array) : Uint32Array.from({ length: n }, (_, i) => i); for (const [k, a] of Object.entries(o.geometry.attributes)) g.setAttribute(k, viaja(o.material as THREE.Material, o.matrixWorld.elements) && (k === 'position' || k === 'normal') ? (a as THREE.BufferAttribute).clone() : a); if (viaja(o.material as THREE.Material, o.matrixWorld.elements)) { X.multiplyMatrices(I, o.matrixWorld); g.attributes.position!.applyMatrix4(X); g.attributes.normal?.transformDirection(X); }
        g.setIndex(new THREE.BufferAttribute(ix, 1)); P.push(g); S.push({ o, w: Float64Array.from(o.matrixWorld.elements), mat: o.material, geo: o.geometry, ver: (o.geometry.attributes.position as THREE.BufferAttribute).version, capa: o.layers.mask, ini, ix: ix.map((i) => i + base), puesta: true, sola: false }); ini += ix.length; base += n; }
      const g = mergeGeometries(P); if (!g) continue; yield; if (!(g.index!.array instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index!.array), 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, f.material); m.name = 'junta ' + f.name; m.matrixAutoUpdate = false; m.matrix.copy(B); m.castShadow = f.castShadow; m.receiveShadow = f.receiveShadow; m.renderOrder = f.renderOrder; m.layers.mask = f.layers.mask; if (f.userData.sh !== undefined) m.userData.sh = f.userData.sh; this.root.add(m); for (const s of S) s.o.layers.mask = 0; this.L.push({ m, S }); }
    this.root.updateMatrixWorld(true); this.mira();
  }
  /** Cada fotograma, antes de dibujar. */
  mira() { for (const { m, S } of this.L) { let hay = false, som = false; const ix = m.geometry.index!, T = ix.array as Uint32Array; for (const s of S) {
    const { o } = s, fijo = o.geometry === s.geo && o.material === s.mat && (s.geo.attributes.position as THREE.BufferAttribute).version === s.ver && mismo(o.matrixWorld.elements, s.w), pon = fijo && !o.userData.fuera && seVe(o);
    if (s.sola === fijo) { s.sola = !fijo; o.layers.mask = fijo || o.userData.fuera ? 0 : s.capa; } else if (fijo && o.layers.mask) o.layers.mask = 0; /* el tubo se la devuelve al abrirse: saldría dos veces */ if (pon) { hay = true; if (o.castShadow) som = true; }
    if (pon !== s.puesta) { s.puesta = pon; if (pon) T.set(s.ix, s.ini); else T.fill(s.ix[0]!, s.ini, s.ini + s.ix.length); ix.addUpdateRange(s.ini, s.ix.length); ix.needsUpdate = true; }
  } m.visible = hay; m.castShadow = som; } }
  dispose() { for (const { m, S } of this.L) { m.geometry.dispose(); for (const s of S) if (!s.sola) s.o.layers.mask = s.capa; } this.L = []; this.root.clear(); this.root.removeFromParent(); }
}
