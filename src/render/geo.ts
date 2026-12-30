import * as THREE from 'three/webgpu';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
const pn = new ImprovedNoise();
export const noise = (x: number, y = 0, z = 0) => pn.noise(x, y, z);
export const fbm = (x: number, y: number, z: number, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * pn.noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 3.7; z = z * 2.03 + 7.1; a *= 0.5; } return s; };
export const ridge = (x: number, y: number, z: number, o = 5) => { let a = 0.5, s = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(pn.noise(x, y, z)) * 1.6; n = Math.max(0, n); n *= n * w; w = Math.min(1, n * 1.6); s += n * a; x = x * 2.07 + 5.2; y = y * 2.07 + 1.3; z = z * 2.07 + 9.1; a *= 0.5; } return s; };
export function mulberry(a: number) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Hileras de flechas que caben en un suelo de `w` metros: ancho de cada una. La cubierta lo lleva en color.r, y en color.g la hilera en que cae el vértice. */
export const hileras = (w: number) => w / Math.max(1, Math.round(w / 6.6));

/** Acumulador de geometría con los atributos que usan los materiales. */
export class Geo {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; e: number[] = []; r: number[] = []; i: number[] = []; /** color.w de los próximos vértices: 2, carril firme que la marea no hunde (src/render/ola.ts) */ marca = 1; /** vehículo de cada vértice, solo en el convoy */ vg?: number[];
  get count() { return this.p.length / 3; }
  v(px: number, py: number, pz: number, u = 0, w = 0, ao = 1, edge = 0, end = 99, rnd = 0.5, wear = 0) { this.p.push(px, py, pz); this.uv.push(u, w); this.c.push(ao, wear, rnd, this.marca); this.e.push(edge, end); this.r.push(rnd); return this.count - 1; }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.e, 2)); g.setAttribute('aRnd', new THREE.Float32BufferAttribute(this.r, 1)); g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
