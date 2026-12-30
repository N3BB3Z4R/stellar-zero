// Lo que le faltaba a la colonia (w4l2): cuadernas gigantes que sujetan la bóveda de la entrada, y las columnas de roca de la gran sima, con andamios, luces y cables.
import * as THREE from 'three/webgpu';
import { beam, box, v3, type Part } from '../../render/mega.ts';
import { fbm, mulberry } from '../../render/geo.ts';
import type { Veta } from '../w4l2.ts';
type Pieza = Part & { tile?: number; panel?: number };
const TAU = Math.PI * 2;

/** Costillas de acero pegadas a la bóveda, de `a` a `z`: dan la escala y el compás de la carrera. */
export function cuadernas(e: Veta, a: number, z: number) {
  let L: Pieza[] = [], c0 = a, i = 0; const N = 20;
  for (let s = a; s <= z; s += 78, i++) {
    const cara = (d: number, k: number) => Array.from({ length: N + 1 }, (_, j) => { const an = -0.5 + (j / N) * (Math.PI + 1), M = e.guia(s + d), h = e.corte(s + d), c = Math.cos(an), n = Math.sin(an), rx = c > 0 ? h[2] : h[1], ry = n > 0 ? h[3] : h[4]; return v3(Math.sign(c) * Math.abs(c) ** 0.86 * rx * k, Math.sign(n) * Math.abs(n) ** 0.86 * ry * k, 0).applyMatrix4(M); });
    const A = cara(-5, 0.9), B = cara(5, 0.9), C = cara(0, 0.8), t = i % 3 ? 0x9a5a38 : 0xf0b020;
    for (let j = 0; j < N; j++) {
      L.push(e.pz('metal_painted', beam(A[j]!, A[j + 1]!, 2.6), t, 7), e.pz('metal_painted', beam(B[j]!, B[j + 1]!, 2.6), t, 7), e.pz('metal_painted', beam(C[j]!, C[j + 1]!, 3.4), 0xe8701c, 7, 4), e.pz('steel', beam(j % 2 ? A[j]! : B[j]!, C[j + 1]!, 1.2), 0x7c8288), e.pz('steel', beam(j % 2 ? C[j]! : C[j + 1]!, j % 2 ? B[j + 1]! : A[j]!, 1.2), 0x7c8288));
      if (j % 3 === 1) { const D = C[j]!.clone().lerp(C[j + 1]!, 0.5), H = v3().setFromMatrixPosition(e.guia(s)).sub(D).normalize(); L.push(e.pz('glow2', beam(C[j]!.clone().lerp(C[j + 1]!, 0.15).addScaledVector(H, 2.4), C[j]!.clone().lerp(C[j + 1]!, 0.85).addScaledVector(H, 2.4), 1.3))); }
    }
    for (const j of [3, N - 3]) e.foco(s, C[j]!, [15, 7, 2.2], 34); e.foco(s, C[N / 2]!, [3, 5, 8], 38);
    if (s - c0 > 380) { e.monta(L, e.p((c0 + s) / 2)); L = []; c0 = s; }
  }
  e.monta(L, e.p((c0 + z) / 2));
}

/** Columnas de roca comidas por la cintura, a los dos lados de la sima, con anillos de andamio y cables entre ellas. */
export function columnas(e: Veta, a: number, z: number) {
  const r = mulberry(771), ant: (THREE.Vector3 | null)[] = [null, null]; const roca: THREE.BufferGeometry[] = []; let L: Pieza[] = [], c0 = a, i = 0;
  for (let s = a; s < z; s += 58, i++) {
    const d = i % 2 ? 1 : -1, h = e.corte(s), M = e.guia(s + r() * 24), x = d * (i % 4 < 2 ? 66 + r() * 22 : 128 + r() * 40), R = Math.abs(x) < 100 ? 11 + r() * 5 : 20 + r() * 10, y0 = -h[4] * 1.05, y1 = h[3] * 1.05, g = new THREE.CylinderGeometry(1, 1, 1, 28, 34, true), p = g.attributes.position!;
    for (let k = 0; k < p.count; k++) { const t = p.getY(k) + 0.5, an = Math.atan2(p.getZ(k), p.getX(k)), w = Math.abs(t - 0.6) * 2, c = Math.cos(an), n = Math.sin(an), q = R * (1 + 1.5 * w ** 2.4 + 0.5 * fbm(c * 1.6 + i * 3, t * 9, n * 1.6, 3) + 0.1 * Math.sin(t * 34 + c * 2)); p.setXYZ(k, x + c * q, y0 + (y1 - y0) * t, n * q); }
    g.computeVertexNormals(); g.applyMatrix4(M); roca.push(g);
    const col = (y: number) => { const t = (y - y0) / (y1 - y0); return R * (1.12 + 1.5 * (Math.abs(t - 0.6) * 2) ** 2.4) + 3; };
    for (const y of [-64 - r() * 20, -18 - r() * 14, 26 + r() * 18]) {
      const q = col(y), G = (u: THREE.BufferGeometry) => u.applyMatrix4(M); L.push(e.pz('metal_painted', G(new THREE.TorusGeometry(q, 1.5, 5, 30).rotateX(Math.PI / 2).translate(x, y, 0)), i % 3 ? 0xe8701c : 0xf0b020, 5), e.pz('steel', G(new THREE.CylinderGeometry(q + 4, q + 4, 0.8, 30, 1, true).translate(x, y + 3, 0)), 0x5a5048, 5));
      for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU + i, X = x + Math.cos(an) * (q + 2.2), Z = Math.sin(an) * (q + 2.2); L.push(e.pz('glow2', G(box(2, 2.6, 2, v3(X, y + 1.8, Z))))); }
      e.foco(s, v3(x - d * (q + 6), y, 0).applyMatrix4(M), [12, 5.6, 1.8], 26);
    }
    const P = v3(x - d * R, 34, 0).applyMatrix4(M), o = d > 0 ? 1 : 0; if (ant[o]) for (const b of [0, 9]) { const A = ant[o]!.clone().add(v3(0, b, 0)), B = P.clone().add(v3(0, b, 0)); let u = A; for (let k = 1; k <= 6; k++) { const w = A.clone().lerp(B, k / 6).add(v3(0, -Math.sin((k / 6) * Math.PI) * 13, 0)); L.push(e.pz('steel', beam(u, w, 0.6), 0x3a3c40)); u = w; } } ant[o] = P;
    if (s - c0 > 300) { e.monta(L, e.p((c0 + s) / 2)); L = []; c0 = s; }
  }
  e.monta(L, e.p((c0 + z) / 2)); return roca;
}

/** Las columnas llevan la misma roca que la cueva y reciben sus focos por la cara que les mira. Va después de `cueva()`, que es quien crea el material. */
export function viste(e: Veta, roca: THREE.BufferGeometry[]) {
  const mat = e.mat('w4l2|roca', () => { throw new Error('la cueva va antes'); }), P = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3(), C = new THREE.Vector3();
  for (const g of roca) {
    g.computeBoundingSphere(); C.copy(g.boundingSphere!.center); const R = g.boundingSphere!.radius, luces = e.luces.filter((l) => l.p.distanceTo(C) < R + l.r * 3), p = g.attributes.position!, nor = g.attributes.normal!, A = new Float32Array(p.count), L = new Float32Array(p.count * 4);
    for (let k = 0; k < p.count; k++) { P.fromBufferAttribute(p, k); N.fromBufferAttribute(nor, k); A[k] = 0.62 + 0.3 * N.y; for (const l of luces) { D.copy(l.p).sub(P); const q = D.length(), f = Math.max(0.08, 0.25 + 0.75 * (D.dot(N) / q)) / (1 + ((q * q) / (l.r * l.r)) ** 1.5); for (let c = 0; c < 3; c++) L[k * 4 + c]! += l.c[c]! * f; } L[k * 4 + 3] = 0.35; }
    g.setAttribute('aAo', new THREE.Float32BufferAttribute(A, 1)); g.setAttribute('aLuz', new THREE.Float32BufferAttribute(L, 4)); const m = new THREE.Mesh(g, mat); m.name = 'columna'; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; e.v.root.add(m);
  }
}
