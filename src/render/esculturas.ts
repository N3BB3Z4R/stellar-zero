// Esculturas colosales del mundo 3, modeladas con campos de distancia en Blender (tools/blender/montana.py): cara partida, cara de boca abierta, mano y guardián.
// Un fichero propio con enteros de 16 bits y sin normales pesa la cuarta parte que un GLB. Todas salen con el material colosal, que ya está compilado, y se comparten entre copias.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { insiste } from './hilo.ts';
import { SLOTS } from './materials.ts';
interface Trozo { n: string; t: string; v: number; i: number; w: number; lo: [number, number, number]; e: [number, number, number]; o: number }
let B: ArrayBuffer | null = null, base = 0, C: Trozo[] = []; const G = new Map<string, THREE.BufferGeometry>();
export const cargaEsculturas = async () => {
  if (B) return; const b = await insiste(async () => { const r = await fetch(`${import.meta.env.BASE_URL}models/montana.bin`); if (!r.ok) throw new Error('montana.bin ' + r.status); return r.arrayBuffer(); }), n = new DataView(b).getUint32(0, true);
  C = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); base = 4 + n; B = b;
};
/** De qué está hecha cada parte: superficie, metros por repetición (en unidades de la pieza), color y clase (0,5 piedra, 3 brasa). */
export interface Traje { piedra?: string; tile?: number; tinte?: THREE.ColorRepresentation | THREE.Color; oro?: THREE.ColorRepresentation | THREE.Color; ojos?: 1 | 2 | 3 | 0; /** Alto del pedestal que baja hasta perderse en lo hondo. */ peana?: number }
/** Geometría lista para el material colosal. Se guarda: la segunda copia no cuesta nada. */
export function escultura(n: string, o: Traje = {}): THREE.BufferGeometry {
  const key = n + JSON.stringify(o), hit = G.get(key); if (hit) return hit; const T = C.filter((q) => q.n === n && (q.t !== 'ojos' || o.ojos)), N = T.reduce((a, q) => a + q.v, 0), I = T.reduce((a, q) => a + q.i, 0), p = new Float32Array(N * 3), c = new Float32Array(N * 4), s = new Float32Array(N * 4), m = new Float32Array(N * 4), ix = N < 65536 ? new Uint16Array(I) : new Uint32Array(I); let v0 = 0, i0 = 0;
  for (const q of T) { let a = base + q.o; const P = new Uint16Array(B!, a, q.v * 3); a += (q.v * 6 + 3) & ~3; const K = new Uint8Array(B!, a, q.v * 2); a += (q.v * 2 + 3) & ~3; const X = q.w === 2 ? new Uint16Array(B!, a, q.i) : new Uint32Array(B!, a, q.i), oro = q.t === 'oro', luz = q.t === 'ojos', t = new THREE.Color(oro ? (o.oro ?? 0xffd890) : (o.tinte ?? 0xffffff)), S = [luz ? 0 : SLOTS.indexOf(oro ? 'brass' : (o.piedra ?? 'sandstone')), oro ? (o.tile ?? 8) * 0.5 : (o.tile ?? 8), oro ? 0.55 : 0, luz ? o.ojos! : 0.5];
    for (let i = 0; i < q.v; i++) { const j = v0 + i; for (let k = 0; k < 3; k++) p[j * 3 + k] = q.lo[k]! + (P[i * 3 + k]! / 65535) * q.e[k]!; c.set([K[i * 2]! / 255, K[i * 2 + 1]! / 255, 0.5, 1], j * 4); s.set(S, j * 4); m.set([t.r, t.g, t.b, 0], j * 4); } for (let i = 0; i < q.i; i++) ix[i0 + i] = v0 + X[i]!; v0 += q.v; i0 += q.i; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2), 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.setAttribute('aSlot', new THREE.BufferAttribute(s, 4)); g.setAttribute('aMore', new THREE.BufferAttribute(m, 4)); const f = o.peana ? mergeGeometries([g, peana(o, n === 'boca' ? 1.7 : 1)], false)! : g; f.computeBoundingSphere(); G.set(key, f); return f;
}
/** Pedestal de sillares que se ensancha hacia abajo, con un escalón arriba. */
function peana(o: Traje, a: number) {
  const h = o.peana!, g = new THREE.BoxGeometry(1, h, 1, 1, 8, 1).translate(0, -h / 2, 0), p = g.attributes.position!, N = p.count, t = new THREE.Color(o.tinte ?? 0xffffff), c = new Float32Array(N * 4), s = new Float32Array(N * 4), m = new Float32Array(N * 4), S = SLOTS.indexOf(o.piedra ?? 'sandstone');
  for (let i = 0; i < N; i++) { const y = p.getY(i), k = y > -h / 16 ? 1.12 : 1 - y / h * 0.3; p.setX(i, p.getX(i) * 58 * k * a); p.setZ(i, p.getZ(i) * 46 * k * a); c.set([1 + (y / h) * 0.5, 0.6, 0.5, 1], i * 4); s.set([S, o.tile ?? 8, 0, 0.5], i * 4); m.set([t.r, t.g, t.b, 0], i * 4); }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.setAttribute('aSlot', new THREE.BufferAttribute(s, 4)); g.setAttribute('aMore', new THREE.BufferAttribute(m, 4)); return g;
}
