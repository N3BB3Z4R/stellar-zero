// Los rincones de «Escarcha»: la osamenta clavada en el hielo del Silencio, lo que se quedó dentro de las paredes de la placa y la carga de la bodega.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { uFogCol, uFogSun, uSun, uZen } from '../render/environment.ts';
import { mulberry } from '../render/geo.ts';
import { beam, box, prep, type Part } from '../render/mega.ts';
const { attribute, clamp, cameraPosition, dot, float, mix, mx_noise_float, normalWorld, normalize, positionWorld, pow, smoothstep, varying, vec3 } = TSL as any; type V = any;
type Pieza = { slot: string; panel?: number; tile?: number } & Part; type Pon = (slot: string, g: THREE.BufferGeometry, tint: number, panel?: number, tile?: number) => void;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Hueso: un tubo por puntos que adelgaza hacia la punta, con cabeza gorda en el pie. */
const hueso = (P: THREE.Vector3[], R: number, punta = 0.35, n = 22) => {
  const c = new THREE.CatmullRomCurve3(P), g = new THREE.TubeGeometry(c, n, 1, 9), p = g.attributes.position!, o = v3(), q = v3();
  for (let i = 0; i <= n; i++) { const t = i / n, k = R * (1 - (1 - punta) * t) * (1 + 0.5 * Math.exp(-t * 14) + 0.06 * Math.sin(t * 19)) * (i === n ? 0.02 : 1); c.getPointAt(t, o); for (let j = 0; j <= 9; j++) { const a = i * 10 + j; q.fromBufferAttribute(p, a).sub(o).multiplyScalar(k).add(o); p.setXYZ(a, q.x, q.y, q.z); } }
  g.computeVertexNormals(); return g;
};
/** La osamenta: dos quijadas que se cruzan por encima de la pista, como el arco de un puerto ballenero, y detrás el costillar, abierto por arriba. `en`: marco de un metro de pista, visto desde la base. */
export function osamenta(en: (s: number) => THREE.Matrix4, s0: number, s1: number) {
  const L: THREE.BufferGeometry[] = [], r = mulberry(909), pon = (g: THREE.BufferGeometry, M: THREE.Matrix4, tint: number) => { let q = g.index ? g : mergeVertices(g); q = q.clone().applyMatrix4(M); const n = q.attributes.position!.count, k = ((tint >> 8) & 255) / 255, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = k; for (const e of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(e)) q.deleteAttribute(e); q.setAttribute('aK', new THREE.BufferAttribute(a, 1)); L.push(q); };
  const A = en(s0); for (const d of [-1, 1]) pon(hueso([v3(d * 27, -16, 6), v3(d * 33, 4, 2), v3(d * 27, 24, -2), v3(d * 11, 38, -5), v3(-d * 3, 43, -7)], 2.7, 0.42, 30), A, 0xe4d8bf);
  const n = 11; for (let i = 0; i < n; i++) { const u = i / (n - 1), e = 0.72 + 0.34 * Math.sin((0.12 + u * 0.8) * Math.PI), M = en(s0 + 38 + (s1 - s0 - 38) * u); for (const d of [-1, 1]) { if (r() < 0.12) continue; const roto = r() < 0.22 ? 0.62 : 1, w = r() * 2 - 1, P = [v3(d * 17, -18, 0), v3(d * 29 * e, -4, 1), v3(d * 33 * e, 12 * e, 2 + w), v3(d * 28 * e, 26 * e * roto, 4 + w * 2)]; if (roto === 1) P.push(v3(d * 17 * e, 36 * e, 7 + w * 3)); pon(hueso(P, 1.55 * e, roto < 1 ? 0.8 : 0.3), M, i % 3 ? 0xddd0b4 : 0xcfc2a8); } }
  // vértebras sueltas por el hielo, a los lados
  for (let i = 0; i < 12; i++) { const d = i % 2 ? 1 : -1, x = d * (24 + r() * 26), M = en(s0 + 20 + r() * (s1 - s0)).multiply(new THREE.Matrix4().makeTranslation(x, -3.2, 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r() * 0.7, r() * 6, r() * 0.8))), k = 1.6 + r() * 1.6; pon(new THREE.CylinderGeometry(k, k * 1.12, k * 1.3, 12, 3), M, 0xd6c9ae); for (const a of [0, 2.2, -2.2]) pon(beam(v3(), v3(Math.sin(a) * k * 2.6, Math.cos(a) * k * 2.6, 0), k * 0.45), M, 0xd6c9ae); }
  return mergeGeometries(L)!;
}
/** Hueso viejo: amarillento y poroso, con vetas a lo largo, nieve donde mira arriba y el sol que se le cuela por el canto. */
export const pielHueso = (m: THREE.MeshStandardNodeMaterial) => {
  const w: V = positionWorld, n1: V = mx_noise_float(w.mul(vec3(1.3, 0.22, 1.3))).toVar(), n2: V = mx_noise_float(w.mul(4.5)).toVar(), k: V = varying(attribute('aK', 'float')), nv = smoothstep(0.35, 0.75, normalWorld.y.add(n1.mul(0.35)));
  const c: V = mix(mix(vec3(0.3, 0.25, 0.17), vec3(0.72, 0.66, 0.52), smoothstep(-0.55, 0.35, n1.add(n2.mul(0.5)))).mul(k), vec3(0.85, 0.9, 0.96), nv).toVar(), v: V = normalize(w.sub(cameraPosition)), canto = pow(clamp(float(1).sub(dot(normalWorld, v).abs()), 0, 1), 2.5), sol = pow(clamp(dot(v, uSun), 0, 1), 3);
  m.colorNode = c; m.roughnessNode = mix(float(0.62), float(0.9), nv); m.metalnessNode = float(0); m.emissiveNode = c.mul(uZen.mul(0.55).add(uFogCol.mul(0.32))).add(uFogSun.mul(canto).mul(sol.mul(0.7).add(0.12))); return m;
};
/** Lo que el hielo se tragó: una hélice, un ancla y las cuadernas de un barco de madera, medio fuera de las paredes. z hacia atrás, y desde el mar. */
export function tragado(): Pieza[] {
  const L: Pieza[] = [], r = mulberry(313), M = new THREE.Matrix4(), pon = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 5) => L.push({ slot, g: prep(g, r()), tint, tile });
  { const G = new THREE.Matrix4().makeTranslation(29, 11, -178).multiply(M.makeRotationFromEuler(new THREE.Euler(0.3, -1.2, 0.2))).clone(); pon('brass', new THREE.SphereGeometry(1.7, 16, 12).scale(1, 1, 1.5).applyMatrix4(G), 0xc08a42); for (let i = 0; i < 4; i++) pon('brass', new THREE.SphereGeometry(1, 18, 12).scale(1.9, 3.6, 0.28).rotateY(0.6).translate(0, 4.4, 0).rotateZ((i * Math.PI) / 2).applyMatrix4(G), 0xc08a42); }
  { const G = new THREE.Matrix4().makeTranslation(-28.6, 9, -128).multiply(M.makeRotationFromEuler(new THREE.Euler(0.25, 1.25, 0.5))).clone(), p = (a: THREE.Vector3, b: THREE.Vector3, k: number) => pon('rust', beam(a, b, k).applyMatrix4(G), 0x7c5140); p(v3(0, -6, 0), v3(0, 7, 0), 1.1); p(v3(-4, 5, 0), v3(4, 5, 0), 0.8); for (const d of [-1, 1]) { p(v3(0, -6, 0), v3(d * 4, -4.4, 0), 1.1); p(v3(d * 4, -4.4, 0), v3(d * 5.6, -1, 0), 1.3); } for (let i = 0; i < 9; i++) pon('rust', new THREE.TorusGeometry(0.95, 0.26, 7, 12).scale(1, 1.4, 1).rotateY((i % 2) * 1.57).translate(Math.sin(i * 0.5) * 2, 8.4 + i * 1.7, 0).applyMatrix4(G), 0x6d4a3c); }
  for (let i = 0; i < 9; i++) for (const d of [-1, 1]) { const z = -236 - i * 5.2, x = d * 28.5; if (r() < 0.2) continue; pon('rust', hueso([v3(x + d * 4, -1, z), v3(x - d * 1.6, 5, z), v3(x - d * 0.6, 12, z + r() * 2), v3(x + d * 3.5, 17 + r() * 3, z + r() * 3)], 0.75, 0.7, 12), 0x5e4433); }
  return L;
}
/** La carga de la bodega, detrás de las columnas: contenedores apilados, tuberías, pasarela con barandilla y placas de hielo por la sentina. */
export function carga(put: Pon, L: Pieza[], LZ: number, CUB: number) {
  const r = mulberry(4242), T = [0xb0452c, 0x2f6d86, 0xc48c2c, 0x5f7358, 0x8b9298, 0x7a3440], z0 = -LZ + 12, z1 = LZ - 104;
  for (const d of [-1, 1]) {
    for (let z = z0 + 10; z < z1; z += 22) { const alto = 1 + Math.floor(r() * 3.4); for (let k = 0; k < alto; k++) { const g = r() < 0.14 ? 0.09 : 0, x = d * (40.6 + r() * 0.7), y = -14.2 + 4 + k * 8, w = r() - 0.5, G = new THREE.Matrix4().makeTranslation(x, y, z + w * 2.5).multiply(new THREE.Matrix4().makeRotationZ(d * g)), c = T[Math.floor(r() * T.length)]!; put('metal_painted', box(7.4, 7.7, 19, v3()).applyMatrix4(G), c, 0, 4); for (let q = -9; q <= 9; q += 1.5) put('metal_painted', box(0.35, 7, 0.55, v3(-d * 3.8, 0, q)).applyMatrix4(G), c, 0, 4); for (const q of [-9.3, 9.3]) put('steel', box(0.6, 7.9, 0.7, v3(-d * 3.75, 0, q)).applyMatrix4(G), 0x8d979c); } }
    for (const [x, y, k, c] of [[45.6, 27, 1.5, 0x9fb0b8], [45.9, 23.6, 0.9, 0xb5542e], [45.9, 21.6, 0.9, 0x9fb0b8]] as const) for (let z = z0; z < z1; z += 52) { const l = Math.min(52, z1 - z); put(k > 1 ? 'steel' : 'metal_painted', new THREE.CylinderGeometry(k, k, l, 12).rotateX(Math.PI / 2).translate(d * x, y, z + l / 2), c, 0, 6); put('brass', new THREE.CylinderGeometry(k * 1.35, k * 1.35, 1, 12).rotateX(Math.PI / 2).translate(d * x, y, z + 0.5), 0xb98c4c); }
    put('metal_plate', box(4.4, 0.35, z1 - z0, v3(d * 38.6, 16.8, (z0 + z1) / 2)), 0x56636b, 0, 3); for (const y of [18, 19.3]) put('steel', box(0.18, 0.18, z1 - z0, v3(d * 36.5, y, (z0 + z1) / 2)), 0xc9a04a); for (let z = z0; z < z1; z += 6.5) put('steel', box(0.2, 2.6, 0.2, v3(d * 36.5, 18.1, z)), 0xc9a04a);
    for (let z = z0; z < z1; z += 39) L.push({ slot: 'glow2', g: prep(box(0.3, 1.1, 3.4, v3(d * 45.2, 18.8, z + 20)), r()) });
  }
  for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * 66, k = 5 + r() * 9, G = new THREE.Matrix4().makeTranslation(x, -14.2 + r() * 0.5, z0 + r() * (z1 - z0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.16, r() * 6, (r() - 0.5) * 0.16))); put('ice', box(k, 0.9 + r() * 0.8, k * (0.6 + r() * 0.5), v3()).applyMatrix4(G), 0xa9d4e6, 0, 8); }
  for (let z = z0 + 6; z < z1; z += 26) for (let i = 0; i < 7; i++) { const l = 1.5 + r() * r() * 7; put('ice', new THREE.ConeGeometry(0.28 + l * 0.05, l, 6).rotateX(Math.PI).translate((r() - 0.5) * 80, CUB - 3 - l / 2, z + (r() - 0.5) * 2), 0xc4e6f2, 0, 4); }
}
/** Bulto que cuelga del techo de la bodega con sus cadenas; el origen, en el gancho. */
export function colgado(i: number): Pieza[] {
  const L: Pieza[] = [], r = mulberry(60 + i), pon = (slot: string, g: THREE.BufferGeometry, tint: number) => L.push({ slot, g: prep(g, r()), tint, tile: 4 }), c = [0xb0452c, 0x2f6d86, 0xc48c2c][i % 3]!;
  for (const x of [-2.6, 2.6]) for (const z of [-5.5, 5.5]) pon('steel', beam(v3(0, -6, 0), v3(x, -12, z), 0.22), 0xaab4b8); for (let k = 0; k < 6; k++) pon('steel', new THREE.TorusGeometry(0.4, 0.13, 6, 10).scale(1, 1.5, 1).rotateY((k % 2) * 1.57).translate(0, -k * 1.05 - 0.4, 0), 0xaab4b8);
  pon('metal_painted', box(6, 6, 13, v3(0, -15, 0)), c); for (let q = -6; q <= 6; q += 1.2) for (const d of [-1, 1]) pon('metal_painted', box(0.3, 5.6, 0.5, v3(d * 3.1, -15, q)), c); return L;
}
