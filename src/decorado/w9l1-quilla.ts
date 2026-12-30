// El gran momento de Mar de fondo: el petrolero del que acabas de saltar te alcanza montado en la ola y te pasa por encima. Dos paredes de agua por los lados (manga.ts), la panza de techo y, al salir por la popa, el barco entero que se va, se cruza y se parte.
// Va por metros de la nave desde `PASA.at`. El casco son dos mitades que casan por una costura rota; el timón y la hélice van con la de popa.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import { PASA } from '../levels/nuevos/w9l1.ts';
import { alto } from '../sim/ola.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { mulberry } from '../render/geo.ts';
import { Manga } from '../render/manga.ts';
import { lee } from '../render/dibujo-agua.ts';
import { shared } from '../render/shared.ts'; import { uFogCol, uFogSun } from '../render/environment.ts';
const { float, max, min, normalGeometry, positionGeometry, sin, smoothstep, uv, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
export interface Manos { malla(t: Taller, L: Pieza[], mat: THREE.Material, n: string): THREE.Mesh; visible(o: THREE.Object3D): THREE.Object3D }
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const tabla = (P: readonly (readonly [number, number])[], x: number) => { if (x <= P[0]![0]) return P[0]![1]; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + ((q - p) * (x - a)) / (b - a); } return P[P.length - 1]![1]; };
/** Eslora, puntal, media manga y metro en que se parte. */
const LB = 320, HB = 34, MB = 25, ROTO = 168;
/** Metros desde el golpe y dónde va la proa: cuánto le saca a la nave. Desde el 1.000 se queda clavado en el 1.390. */
const PROA = [[-420, -300], [-140, -90], [-50, -34], [0, 14], [70, 88], [160, 176], [240, 256], [300, 336], [420, 430], [560, 500], [700, 510], [860, 450], [1000, 390]] as const;
/** Altura de la quilla sobre la calzada. */
const QUILLA = [[-140, 36], [0, 29], [70, 23], [200, 22], [290, 25], [400, 38], [520, 30], [680, -2], [860, -15]] as const;

/** Punto del casco: `u`, metros desde la popa; `j`, de la quilla (0) a la borda (7). */
const CORTE = [[0, 0], [0.5, 0], [0.8, 0], [0.92, 0.035], [0.98, 0.1], [1, 0.2], [1, 0.62], [1, 1]] as const;
function punto(u: number, j: number, d: number, o = v3()): P3 {
  const [x, h] = CORTE[j]!, pr = sm(225, LB, u), po = 1 - sm(0, 66, u), w = MB * (1 - po * (0.62 - h * 0.45)) * (1 - pr * (0.97 - h * 0.35)), y = h * HB + (1 - h) * (13 * (1 - sm(4, 62, u)) + 5 * sm(LB - 16, LB, u));
  return o.set(d * x * w, y, -(u + pr * 15 * h * h));
}
/** Costura: metros que se adelanta el borde roto en cada altura del corte. */
const diente = (j: number, d: number) => Math.sin(j * 2.7 + d * 1.9) * 7 + (j % 2 ? 4 : -4);

function casco(a: number, b: number, pon: (g: THREE.BufferGeometry, slot: string, tint: number, tile?: number, panel?: number) => void, r: () => number) {
  const n = Math.round((b - a) / 8), A = v3(), B = v3(), C = v3(), N = v3(), U = (i: number, j: number, d: number) => { const u = a + ((b - a) * i) / n; return i === 0 && a > 0 ? u + diente(j, d) : i === n && b < LB ? u + diente(j, d) : u; };
  for (const d of [-1, 1]) for (let j = 0; j < 7; j++) for (let i = 0; i < n; i++) {
    const P: number[] = [], M: number[] = []; for (const [e, f] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const u = U(i + e, j + f, d); punto(u, j + f, d, A); P.push(A.x, A.y, A.z);
      const q = j + f; punto(Math.min(LB, u + 3), q, d, B).sub(punto(Math.max(0, u - 3), q, d, C)); N.copy(punto(u, Math.min(7, q + 1), d, A)).sub(punto(u, Math.max(0, q - 1), d, C)); N.cross(B).multiplyScalar(-d); if (q === 0) N.set(0, -1, 0); if (N.lengthSq() < 1e-6) N.set(d, 0, 0); N.normalize(); if (q < 5 ? N.y > 0.2 : N.x * d < 0) N.negate(); M.push(N.x, N.y, N.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(8), 2)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const k = r(); pon(g, j < 6 && k < 0.09 ? 'rust' : 'metal_painted', j === 6 ? (k < 0.5 ? 0x26303a : 0x2e3a44) : j === 5 ? 0x8c2f1e : [0x9a3622, 0x93321f, 0xa03c26, 0x8c3222, 0x964028][(k * 5) | 0]!, 9, j < 5 ? 4 : 7);
  }
}
/** Número de calado con listones, como los pinta un astillero. */
const TRAZOS: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function cifra(n: string, x: number, y: number, u: number, d: number, h: number, pon: (g: THREE.BufferGeometry, slot: string, tint: number) => void) {
  const w = h * 0.55, T: Record<string, [number, number, number, number]> = { a: [0, h, w, 0], g: [0, h / 2, w, 0], d: [0, 0, w, 0], f: [0, h * 0.75, 0, h / 2], b: [w, h * 0.75, 0, h / 2], e: [0, h / 4, 0, h / 2], c: [w, h / 4, 0, h / 2] };
  [...n].forEach((c, i) => { for (const k of TRAZOS[c] ?? '') { const [a, b, l, v] = T[k]!; pon(box(0.18, Math.max(v, h * 0.13), Math.max(l, h * 0.13), v3(x + d * 0.08, y + b, -(u - d * (i * h * 0.85 + a + (l ? 0 : 0) + (l ? l / 2 - (l ? 0 : 0) : 0))))), 'metal_painted', 0xf0ece0); } });
}

export function quilla(t: Taller, q: Presta, h: Manos) {
  const r = mulberry(417), lv = t.lv, at = PASA.at, D = PASA.dentro, uT = shared(0), uLuz = shared(0), uAgua = shared(0);
  const base = t.surface() as any, m: any = base.clone(); for (const n of Object.keys(base)) if (n.endsWith('Node')) m[n] = base[n]; m.name = 'quilla'; m.side = THREE.DoubleSide;
  { // el mar de abajo le baila en la panza: dos redes de luz que se cruzan, solo en lo que mira hacia abajo
    const p: V = positionGeometry.xz, w: V = p.mul(0.62).add(vec2(sin(p.y.mul(0.21).add(uT.mul(1.3))).mul(1.7), sin(p.x.mul(0.27).sub(uT.mul(1.1))).mul(1.5))).toVar(), a: V = sin(w.x.add(sin(w.y.mul(1.31).add(uT.mul(1.9))).mul(1.4))), b: V = sin(w.y.mul(0.83).sub(uT.mul(1.6)).add(sin(w.x.mul(1.13)).mul(1.6))), n: V = a.mul(b).mul(0.5).add(0.5), red: V = n.mul(n).mul(n).mul(1.25), baja: V = max(normalGeometry.y.negate(), 0).mul(0.85).add(0.15);
    m.emissiveNode = (base.emissiveNode ?? vec3(0, 0, 0)).add(uFogSun.mul(0.55).add(vec3(0.05, 0.3, 0.26)).mul(red.mul(0.17).add(0.03)).mul(baja).mul(uLuz));
  }
  const popa: Pieza[] = [], proa: Pieza[] = [], en = (u: number) => (u < ROTO ? popa : proa), mete = (L: Pieza[]) => (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 9, panel = 0) => { L.push({ slot, g: prep(g, r()), tint, tile, panel }); }, pon = (u: number, g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 9, panel = 0) => mete(en(u))(g, slot, tint, tile, panel);
  casco(0, ROTO, mete(popa), r); casco(ROTO, LB, mete(proa), r);
  // espejo de popa y bulbo
  pon(0, box(MB * 1.4, HB - 13, 1, v3(0, 13 + (HB - 13) / 2, 0)), 'metal_painted', 0x26303a, 8, 5);
  pon(LB, new THREE.SphereGeometry(1, 28, 18).scale(5.6, 6.4, 19).translate(0, 7.5, -LB - 2), 'metal_painted', 0x7c2c1c, 4, 3);
  for (let i = 0; i < 150; i++) { const a = r() * 6.283, z = r() * 1.7 - 0.8, k = Math.sqrt(Math.max(0, 1 - z * z)), e = 0.14 + r() * r() * 0.42; pon(LB, new THREE.CylinderGeometry(e * 0.42, e, e * 1.2, 6).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 5.6 * k, 7.5 + Math.sin(a) * 6.4 * k, -LB - 2 - z * 19), 'concrete', r() < 0.5 ? 0xc8c2ac : 0x9c9684, 2); }
  for (let i = 0; i < 5; i++) pon(LB, new THREE.TorusGeometry(5.75 - i * 0.36, 0.13, 5, 26).scale(1, 1.14, 1).translate(0, 7.5, -LB - 3 - i * 3), 'steel', 0x6a3428);
  // la panza: quilla, cuadernas soldadas, ánodos, aletas de balance y tomas de mar
  for (let u = 24; u < LB - 20; u += 8) { const w = Math.abs(punto(u, 2, 1).x) * 2; pon(u, box(2.6, 0.5, 8.05, v3(0, punto(u, 0, 1).y - 0.2, -u)), 'metal_plate', 0x6c2c20, 5); if (u > 62 && u < 285) { pon(u, box(w, 0.28, 0.45, v3(0, -0.1, -u)), 'steel', 0x7a3a2c, 5); for (const x of [-12, -6, 6, 12]) if (Math.abs(x) < w / 2 - 1 && (u / 8 + x) % 2 === 0) pon(u, box(0.5, 0.42, 2.4, v3(x, -0.25, -u - 4)), 'steel', 0xb4bcbc, 3); } }
  for (const d of [-1, 1]) for (let u = 84; u < 232; u += 12) pon(u, box(0.45, 3.4, 11.9, v3(0, 0, 0)).rotateZ(d * 0.8).translate(d * (MB - 0.6), 0.6, -u - 6), 'metal_painted', 0x7c2c1c, 6, 6);
  const tomas: [number, number][] = [[-9.5, 96], [9.5, 118], [-9.5, 206], [9.5, 232], [9.5, 70]];
  for (const [x, u] of tomas) { pon(u, box(6.4, 0.5, 7.4, v3(x, -0.2, -u)), 'steel', 0x3c2c28, 4); pon(u, box(5.2, 0.3, 6.2, v3(x, -0.46, -u)), 'rust', 0x080706, 4); for (let i = -3; i < 4; i++) pon(u, box(0.24, 0.4, 6.2, v3(x + i * 0.74, -0.7, -u)), 'steel', 0x8a8078, 3); }
  // percebes a manchas y algas que cuelgan de los cantos
  for (let c = 0; c < 46; c++) { const u0 = 30 + r() * 275, j0 = r() * 4.6, d = r() < 0.5 ? -1 : 1, n = 12 + ((r() * 18) | 0); for (let i = 0; i < n; i++) { const u = Math.max(4, Math.min(LB - 3, u0 + (r() - 0.5) * 11)), jj = Math.max(0, Math.min(5.9, j0 + (r() - 0.5) * 1.1)), a = Math.floor(jj), p = punto(u, a, d).lerp(punto(u, a + 1, d), jj - a), e = 0.16 + r() * r() * 0.5; if (Math.abs(u - ROTO) < 12) continue; pon(u, new THREE.CylinderGeometry(e, e * 0.42, e * 1.3, 6, 1, false).rotateZ(jj > 3 ? d * 0.7 * (jj - 3) : 0).translate(p.x, p.y - e * 0.4, p.z), 'concrete', r() < 0.5 ? 0xc8c2ac : 0x9c9684, 2); } }
  for (let i = 0; i < 420; i++) { const u = 20 + r() * 296, d = r() < 0.5 ? -1 : 1, jj = 2 + r() * 1.9, a = Math.floor(jj), p = punto(u, a, d).lerp(punto(u, a + 1, d), jj - a), l = 1 + r() * r() * 5; if (Math.abs(u - ROTO) < 12) continue; pon(u, new THREE.ConeGeometry(0.1 + r() * 0.16, l, 3).rotateX(Math.PI).rotateZ((r() - 0.5) * 0.3).translate(p.x, p.y - l / 2, p.z), 'moss', r() < 0.6 ? 0x4c6a2c : 0x6a5c24, 2); }
  // cifras de calado a proa, en medio y a popa
  for (const d of [-1, 1]) for (const [u, x] of [[40, 0], [176, 0], [262, 0]] as const) for (let k = 0; k < 6; k++) { const y = 8 + k * 3.4, a = punto(u, 5, d), b = punto(u, 6, d), z = Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y))); cifra(String(12 + k * 2), a.x + (b.x - a.x) * z + x + d * 0.1, y, u, d, 1.7, mete(en(u))); }
  // quillote de popa, timón de quince metros y bocina de la hélice
  pon(0, box(2.6, 12, 34, v3(0, 7.4, -31)), 'metal_painted', 0x8c3020, 7, 5); pon(0, new THREE.CylinderGeometry(1.9, 1.5, 9, 18).rotateX(Math.PI / 2).translate(0, 8, -12), 'steel', 0x5c5450, 4);
  for (let i = 0; i < 5; i++) pon(0, box(1.9 - i * 0.28, 15.4, 2.1, v3(0, 8.2, 1.2 + i * 2)), 'metal_painted', i % 2 ? 0x8a2f1e : 0x9c3a26, 6, 4); pon(0, box(2.2, 2.4, 9, v3(0, 17, 4)), 'steel', 0x4c4844); for (const y of [3, 7, 11, 15]) pon(0, box(2.1, 0.24, 9.6, v3(0, y, 5)), 'steel', 0x6c4434);
  // cubierta, castillo, chimenea, tubos y grúas: el mismo barco, visto de lejos
  for (let u = 8; u < LB - 10; u += 12) { const w = Math.abs(punto(u, 7, 1).x) * 2; if (Math.abs(u - ROTO) > 9) pon(u, box(w - 0.4, 1, 12.1, v3(0, HB - 0.5, -u)), 'metal_painted', 0x8f4a3a, 8, 6); if (u > 62 && u < 290 && Math.abs(u - ROTO) > 9) for (const x of [-6, -3, 3, 6]) pon(u, box(0.9, 0.9, 12.1, v3(x, HB + 1.3, -u)), 'steel', x % 2 ? 0xc8ccc4 : 0xb06030, 5); if (u > 62 && u < 290) for (const d of [-1, 1]) pon(u, box(0.4, 9, 0.4, v3(d * (w / 2 - 2), HB + 4, -u)), 'steel', 0xc8c8c0); if (u % 24 === 8) for (const d of [-1, 1]) pon(u, box(1.4, 0.8, 1.4, v3(d * (w / 2 - 2), HB + 8.6, -u)), 'fuego'); }
  pon(0, box(40, 26, 30, v3(0, HB + 13, -30)), 'metal_painted', 0xe4e2d6, 8, 4.5); pon(0, box(56, 5, 12, v3(0, HB + 28, -42)), 'metal_painted', 0xf0eee4, 8, 4.5); for (let i = 0; i < 6; i++) { pon(0, box(36, 1.3, 0.5, v3(0, HB + 4 + i * 4, -45.3)), 'fuego'); pon(0, box(36, 1.3, 0.5, v3(0, HB + 4 + i * 4, -14.7)), 'fuego'); } pon(0, new THREE.CylinderGeometry(5, 6.6, 22, 18).translate(0, HB + 36, -22), 'metal_painted', 0xb8301c, 8, 5); pon(0, box(1, 26, 1, v3(0, HB + 42, -42)), 'steel', 0xe0e0e0);
  for (const u of [128, 214]) for (const d of [-1, 1]) { pon(u, box(2.2, 20, 2.2, v3(d * 12, HB + 10, -u)), 'metal_painted', 0xe0a828, 5, 6); pon(u, beam(v3(d * 12, HB + 19, -u), v3(d * 30, HB + 34, -u - 14), 1.5), 'metal_painted', 0xe0a828, 5); }
  // las dos anclas, sueltas de su escobén y colgando de la cadena
  for (const d of [-1, 1]) { const p = punto(284, 6, d), x = p.x + d * 1.6; for (let i = 0; i < 15; i++) pon(LB, new THREE.TorusGeometry(0.75, 0.2, 5, 9).scale(0.72, 1.15, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(x + d * Math.sin(i * 0.2) * 0.6, p.y - i * 1.45, -284), 'steel', 0x5c5450, 3); const y = p.y - 24; pon(LB, box(0.9, 7, 0.9, v3(x, y, -284)), 'steel', 0x4a4440, 3); for (const e of [-1, 1]) pon(LB, beam(v3(x, y - 3.4, -284), v3(x + e * 3.2, y + 0.4, -284), 0.8), 'steel', 0x4a4440, 3); }
  // las tripas, que solo se ven al partirse: pisos rotos, mamparos y fuego dentro
  for (const [L, e] of [[popa, -1], [proa, 1]] as const) { const f = mete(L); for (let i = 0; i < 6; i++) { const l = 10 + r() * 9; f(box(MB * 2 - 3, 0.7, l, v3(0, 3 + i * 5.6, -ROTO - e * (l / 2 + 7))), 'rust', 0x4a3a32, 5, 4); for (let k = 0; k < 3; k++) f(box(2 + r() * 5, 1.6 + r() * 2, 0.6, v3((r() - 0.5) * 40, 5 + i * 5.4, -ROTO - e * 24)), 'fuego'); } for (let i = -3; i < 4; i++) f(box(0.7, HB - 4, 12 + r() * 8, v3(i * 6.4, HB / 2, -ROTO - e * 18)), 'rust', 0x3a2e28, 6, 5); f(box(MB * 2 - 3, HB - 3, 1, v3(0, HB / 2, -ROTO - e * 25)), 'rust', 0x1a1412, 7, 6); for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 42, y = 2 + r() * 30; f(beam(v3(x, y, -ROTO - e * 14), v3(x + (r() - 0.5) * 5, y + (r() - 0.5) * 5, -ROTO - e * (7 + r() * 3)), 0.35), 'steel', 0x5c4c44, 3); } }
  // hélice: cinco palas alabeadas de bronce
  const pala = () => { const g = new THREE.PlaneGeometry(1, 1, 8, 8), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const k = p.getY(i) + 0.5, R = 1 + k * 6.4, w = 4.4 * Math.sqrt(Math.max(0.02, Math.sin(Math.PI * Math.min(1, k * 0.86 + 0.13)))), a = p.getX(i) * w, g0 = 1 - k * 0.62, s = (a + k * k * 1.6) * Math.cos(g0), z = a * Math.sin(g0); p.setXYZ(i, R * Math.sin(s / R), R * Math.cos(s / R), z); } g.computeVertexNormals(); return g; };
  const HE: Pieza[] = [{ slot: 'metal_painted', g: prep(new THREE.CylinderGeometry(1.5, 1.7, 3.6, 18).rotateX(Math.PI / 2), 0.4), tint: 0x7c5020, tile: 3 }, { slot: 'metal_painted', g: prep(new THREE.ConeGeometry(1.5, 2.6, 18).rotateX(Math.PI / 2).translate(0, 0, 3), 0.4), tint: 0x8a5a24, tile: 3 }]; for (let i = 0; i < 5; i++) HE.push({ slot: 'metal_painted', g: prep(pala().rotateZ((i * Math.PI * 2) / 5), 0.4 + i * 0.08), tint: 0x8c5c26, tile: 3 });
  const PO = h.malla(t, popa, m, 'quilla popa'), PR = h.malla(t, proa, m, 'quilla proa'), GI = h.malla(t, HE, m, 'helice');
  // el agua que escurre: cortinas rotas que cuelgan de los dos cantos y chorros de las tomas
  const X: number[] = [], K: number[] = [], I: number[] = [], tela = (x: number, y: number, u: number, w: number, l: number, a: number) => { const n = 6, b = X.length / 3, f = r() * 40, cx = Math.cos(a) * w / 2, cz = Math.sin(a) * w / 2; for (let i = 0; i <= n; i++) { const k = i / n, ab = 1 + k * 0.35; for (const e of [-1, 1]) { X.push(x + cx * e * ab, y - l * k, -u + cz * e * ab + k * k * 5); K.push((e + 1) / 2 + Math.round(f) * 2, k); } if (i < n) { const c = b + i * 2; I.push(c, c + 1, c + 2, c + 2, c + 1, c + 3); } } };
  for (const d of [-1, 1]) for (let u = 10; u < 300; u += 7 + r() * 6) { const p = punto(u, 3, d), x = d * Math.max(18.5, Math.abs(p.x)); tela(x + d * r() * 2, p.y + 1.6, u, 4 + r() * 5, 17 + r() * 9, r() * 0.5 - 0.25); if (r() < 0.55) tela(x + d * 1.5, p.y + 2, u + 3, 7 + r() * 7, 16 + r() * 8, 1.4 + r() * 0.3); }
  for (const [x, u] of tomas) for (const a of [0, 1.05, 2.1]) tela(x < 0 ? -18.4 : 18.4, 0.5, u, 3.4, 23, a);
  const ga = new THREE.BufferGeometry(); ga.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); ga.setAttribute('uv', new THREE.Float32BufferAttribute(K, 2)); ga.setIndex(I);
  const ma = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); ma.name = 'quilla agua'; ma.fog = false;
  { const u: V = uv(), k: V = u.y, x: V = u.x.mod(2), id: V = u.x.mul(3.7), cae: V = k.mul(k).mul(9).add(k.mul(7)).sub(uT.mul(15)), a: V = lee(vec2(id.mul(2.2), cae), 7, 46).z, b: V = lee(vec2(id.mul(4.1).add(3), cae.mul(1.3)), 5, 30).z, veta: V = smoothstep(0.42, 0.78, a.mul(0.6).add(b.mul(0.5))), borde: V = smoothstep(0, 0.22, x).mul(smoothstep(1, 0.78, x)), roto: V = smoothstep(1, 0.45, k.add(a.sub(0.5).mul(0.7)));
    ma.colorNode = uFogCol.mul(1.1).add(uFogSun.mul(0.5)).mul(veta.mul(1.1).add(0.35)).add(vec3(0.02, 0.09, 0.08)); ma.opacityNode = min(veta.mul(0.72).add(0.07), float(0.8)).mul(borde).mul(roto).mul(smoothstep(0, 0.05, k)).mul(uAgua); }
  const AG = new THREE.Mesh(ga, ma); AG.name = 'quilla agua'; AG.renderOrder = 4; t.root.add(h.visible(AG)); const own = (t as any).owned as { dispose(): void }[]; own.push(ga, ma);
  // contenedores que se caen de la cubierta antes de que asome la proa
  const CO = [[-250, 1, 0x1c7cc0], [-205, -1, 0xd0401c], [-150, 1, 0xe0a020], [-112, -1, 0x2c9a5a], [-70, 1, 0xc8c0b0]] as const, cont = CO.map(([, , c], i) => { const L: Pieza[] = [], f = mete(L); f(box(5, 5.2, 13, v3()), 'metal_plate', c, 4, 1.3); for (const e of [-1, 1]) for (const g of [-1, 1]) f(box(0.4, 5.5, 0.4, v3(e * 2.5, 0, g * 6.5)), 'steel', 0x40464a); return h.malla(t, L, m, 'contenedor ' + i); });
  for (const o of [PO, PR, GI, AG, ...cont]) { o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; }

  const habia = t.root.children.length, ola = new Manga(t, q, { at, materia: 'agua', forma: 'muro', dentro: D, alto: 25, hueco: 25, guion: [[-330, -230], [-190, -30], [-80, 75], [40, 130], [170, 175], [D, 225], [430, 520], [620, 980], [820, 1700]], sombra: [0.004, 0.024, 0.026], luz: [0.06, 0.34, 0.3], remate: { aviso: 330, dentro: D, sombra: 0.9, tinte: [0.72, 0.95, 1], dentroLuz: 0.86, luz: 0.5, sacude: 1.1, foto: 0.5, voz: 'metal', cristal: 'agua' } }); for (const o of t.root.children.slice(habia)) o.traverse((c) => { h.visible(c); });
  const M0 = t.marco(at), DX = v3().setFromMatrixColumn(M0, 0).setY(0).normalize(), F = v3().setFromMatrixColumn(M0, 2).setY(0).normalize().negate(), O = v3().setFromMatrixPosition(M0), RB = new THREE.Matrix4().makeBasis(DX, v3(0, 1, 0), F.clone().negate());
  const MM = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Matrix4(), E = new THREE.Euler(), p = v3(), P = q.polvo.P, ESP = new THREE.Color(0.78, 0.86, 0.9), HUMO = new THREE.Color(0.1, 0.1, 0.11), VV = v3(); let antes = 0, sa = -1e9, acc = 0, cruje = 0;
  const T = (x: number, y: number, z: number, o: THREE.Matrix4) => o.makeTranslation(x, y, z);
  /** Cómo se quiebra: arranca despacio, cae y rebota una vez. */
  const quiebra = (x: number) => { const k = Math.max(0, Math.min(1, (x - (PASA.parte - at)) / 300)); return k < 0.62 ? (k / 0.62) ** 2.4 : 1 - 0.09 * Math.sin(((k - 0.62) / 0.38) * Math.PI) * (1 - k * 0.4); };
  return (s: number, seg: number, cam: P3) => {
    const x = s - at, tt = q.estado()?.t ?? 0, dt = Math.min(0.05, Math.max(0, seg - antes)); antes = seg; ola.mueve(s, seg, cam);
    const vis = x > -160 && x < 2100; for (const o of [PO, PR, GI]) o.visible = vis; AG.visible = vis && x < 760; uT.value = tt % 600; uLuz.value = sm(-60, 30, x) * (1 - sm(D + 20, D + 200, x)) * 1.5 + 0.12; uAgua.value = 1 - sm(D + 120, D + 420, x);
    cont.forEach((o, i) => { const [x0, d] = CO[i]!, k = (x - x0) / 62, on = k > 0 && x < x0 + 330; o.visible = on; if (!on) return; const c = Math.min(1, k), y = 78 * (1 - c * c) + (k > 1 ? -2.5 * Math.min(1, (k - 1) * 1.2) + Math.sin(tt * 2 + i) * 0.7 : 0); o.matrix.makeRotationFromEuler(E.set(c * (1.9 + i * 0.4), i + c * 1.3, c * 1.2 * d)).premultiply(RB); o.matrix.setPosition(p.copy(O).addScaledVector(F, x0 + 235).addScaledVector(DX, d * (25 + (i % 3) * 4)).add(VV.set(0, y - 1, 0))); o.matrixWorldNeedsUpdate = true;
      if (sa < at + x0 + 62 && s >= at + x0 + 62 && s - sa < 12) { P.emit({ p, n: 60, v: v3(0, 26, 0), vel: 13, spread: 1, color: ESP, alpha: 0.5, size: 4.5, life: 1.7, grav: 20, drag: 0.6 }); q.suena('boom', d * 0.6, 90); q.tiembla(0.25); } });
    if (vis) {
      const lead = x > 1000 ? 1390 - x : tabla(PROA, x), lado = -118 * sm(D - 10, 660, x), rumbo = 0.2 * sm(D - 10, 520, x) * (1 - 0.6 * sm(600, 800, x)), roto = quiebra(x), c = x + lead - LB / 2, mar = alto(lv, s, tt, at + c) * sm(D, D + 220, x), cab = (0.05 * Math.sin(tt * 0.8) * 0.3 + 0.035 * (1 - sm(-20, 90, x)) + 0.12 * sm(D + 10, D + 170, x) * (1 - sm(D + 240, 780, x))) * (1 - roto), y = tabla(QUILLA, x) + mar - roto * 26 - 14 * sm(1000, 1900, x);
      // el centro del barco: avance, lado, rumbo, cabeceo y balance
      MM.copy(RB).multiply(Q.makeRotationFromEuler(E.set(cab, rumbo, Math.sin(tt * 0.9) * 0.02 * (x > D ? 2 : 0.6), 'YXZ'))); MM.setPosition(p.copy(O).addScaledVector(F, c).addScaledVector(DX, lado).add(VV.set(0, y, 0))); MM.multiply(T(0, 0, LB / 2, N));
      for (const [o, e] of [[PO, -1], [PR, 1]] as const) { o.matrix.copy(MM).multiply(T(0, 0, -ROTO, N)).multiply(Q.makeRotationFromEuler(E.set(e * roto * (e > 0 ? 0.5 : 0.36), -e * roto * 0.14, e * roto * 0.16))).multiply(T(0, 0, ROTO - e * 0 - e * roto * 9, N)); o.matrixWorldNeedsUpdate = true; }
      GI.matrix.copy(PO.matrix).multiply(T(0, 8, -7, N)).multiply(Q.makeRotationZ(tt * 5.2)); GI.matrixWorldNeedsUpdate = true; AG.matrix.copy(MM); AG.matrixWorldNeedsUpdate = true;
      acc += dt; if (acc > 0.05) {
        acc = 0;
        if (x > -40 && x < D + 60) for (const d of [-1, 1]) { p.set(d * (17 + Math.random() * 6), 0, -(LB - lead + 30 + Math.random() * 70)).applyMatrix4(MM); P.emit({ p, n: 7, v: v3(0, -12, 0), vel: 4, spread: 1, color: ESP, alpha: 0.4, size: 0.5, life: 0.9, grav: 26, drag: 0.1, stretch: 0.04 }); }
        if (x > D - 40 && x < D + 45) { p.set(Math.random() < 0.5 ? -21 : 21, 3, -6).applyMatrix4(MM); P.emit({ p, n: 16, v: F.clone().multiplyScalar(-14).add(v3(0, 8, 0)), vel: 15, spread: 1, color: ESP, alpha: 0.34, size: 4, life: 1.3, grav: 22, drag: 0.7 }); }
        if (roto > 0.02) { p.set((Math.random() - 0.5) * 40, 24, -ROTO).applyMatrix4(MM); P.emit({ p, n: 5, v: v3(-4, 16, 0), vel: 7, spread: 1, color: HUMO, alpha: 0.42, size: 13, life: 3.4, grav: -3, drag: 0.5 }); if (roto < 0.99) { p.set((Math.random() - 0.5) * 60, 0, -ROTO).applyMatrix4(MM); p.y = O.y + mar; P.emit({ p, n: 16, v: v3(0, 38, 0), vel: 16, spread: 1, color: ESP, alpha: 0.5, size: 8, life: 2.2, grav: 22, drag: 0.5 }); } }
      }
      // las planchas crujen mientras pasa; al partirse, un estampido y su eco
      if (x > 0 && x < D && Math.floor(x / 70) !== cruje) { cruje = Math.floor(x / 70); q.suena('boom', cruje % 2 ? -0.6 : 0.6, 110); q.tiembla(0.3); }
      for (const [z, k] of [[PASA.parte + 40, 0.8], [PASA.parte + 186, 1]] as const) if (sa < z && s >= z && s - sa < 12) { q.suena('boom', -0.5, 60); q.tiembla(k); p.set(0, 16, -ROTO).applyMatrix4(MM); for (let i = 0; i < 3; i++) q.blasts.add('bola', p.clone().add(v3((i - 1) * 16, i * 6, 0)), v3(0, 14, 0), 20 + i * 7, 1.6); }
    }
    sa = s;
  };
}
