import * as THREE from 'three/webgpu';
import type { Level } from '../sim/types.ts'; import type { Curve } from '../track/curve.ts';
import { MOVIL } from './movil.ts';
import { mulberry } from './geo.ts'; import { bloqueHielo } from './hielo-bloque.ts';
/** Bloque de hielo partido a planos: un prisma torcido al que se le cortan esquinas. Unos 2 m de alto; el pie, en y = 0. */
export function tempano(k: number): THREE.BufferGeometry {
  const r = mulberry(k * 131 + 7), g = new THREE.BoxGeometry(1.5 + r() * 0.8, 2, 1.2 + r() * 0.7, 6, 8, 6).toNonIndexed(), P = g.attributes.position!, v = new THREE.Vector3(), cortes = Array.from({ length: 11 }, (_, i) => { const a = r() * 6.283, e = i < 3 ? 0.5 + r() * 0.6 : (r() - 0.35) * 0.9; return { n: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), d: 0.62 + r() * 0.3 }; }), lx = (r() - 0.5) * 0.5, lz = (r() - 0.5) * 0.4;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P as THREE.BufferAttribute, i); for (const c of cortes) { const s = v.dot(c.n) - c.d; if (s > 0) v.addScaledVector(c.n, -s); } const y = v.y + 1; P.setXYZ(i, v.x + lx * y, y, v.z + lz * y); }
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
/** Carámbano de 1,6 m con sus anillos; cuelga de y = 0. */
export function carambano(k: number): THREE.BufferGeometry {
  let n = 14; const r = mulberry(k * 77 + 3), L = 1.6, R = 0.09 + r() * 0.05, q: THREE.Vector2[] = [], f = r() * 6; if (MOVIL) n = 6; for (let i = 0; i <= n; i++) { const t = i / n; q.push(new THREE.Vector2(Math.max(0.001, R * (1 - t) ** 0.8 * (1 + 0.13 * Math.sin(t * 46 + f) * (1 - t * 0.5)) + (t < 0.06 ? 0.05 * (1 - t / 0.06) : 0)), -t * L)); }
  const g = new THREE.LatheGeometry(q.reverse(), MOVIL ? 5 : 7); return g; /* con su `uv` aunque el hielo no lo use: las texturas de pantalla (sombra de contacto, reflejos) lo piden a toda malla y sin el avisa la consola */
}

/** Carámbanos que cuelgan del canto de cada plataforma del mundo helado al que se llega volando: de frente a la cámara. Un solo dibujo por tramo de pista; nada nace en carrera. */
export function colgantes(lv: Level, cu: Curve, alta: boolean): THREE.Group {
  const G = new THREE.Group(); G.name = 'carambanos'; if (lv.world !== 1) return G;
  const r = mulberry(lv.index * 91 + 5), T = 700, M: THREE.Matrix4[][] = [], q = new Float64Array(12), v = (i: number, k = 1) => new THREE.Vector3(q[i]! * k, q[i + 1]! * k, q[i + 2]! * k), m = new THREE.Matrix4(), gi = new THREE.Matrix4();
  for (const b of lv.blocks) {
    if (b.role !== 'floor' || b.motion || b.trigger || b.s0 < 30 || lv.blocks.some((q) => q !== b && q.role === 'floor' && q.s0 < b.s0 - 0.5 && q.s1 > b.s0 - 1.5 && q.x0 < b.x1 && q.x1 > b.x0 && q.y0 > b.y0 - b.th - 2.5)) continue;
    let x = b.x0 + 0.3; const L = (M[Math.floor(b.s0 / T)] ??= []); while (x < b.x1 - 0.2) { const largo = 0.4 + r() ** 2 * 1.5, an = 1.1 + largo * 0.7; cu.at(b.s0 - 0.12 - r() * 0.12, x, b.y0 - 0.42, q, true); m.makeBasis(v(3), v(6), v(9, -1)).setPosition(v(0)).multiply(gi.makeRotationY(r() * 6)).scale(new THREE.Vector3(an, largo, an)); L.push(m.clone()); x += 0.16 + r() * 0.5; }
  }
  const g = [carambano(1), carambano(5)], mat = bloqueHielo({ grosor: 0.35, nieve: 0, alta });
  M.forEach((L, i) => { if (!L.length) return; const o = new THREE.InstancedMesh(g[i % 2]!, mat, L.length); L.forEach((q, k) => o.setMatrixAt(k, q)); o.computeBoundingSphere(); o.renderOrder = 900; G.add(o); });
  return G;
}
