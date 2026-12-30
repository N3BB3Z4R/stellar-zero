// Mar de fondo (w9l1): alta mar al amanecer que se va cargando. Los espigones y el faro de la salida, el campo de molinos, las plataformas y el petrolero que sube en la ola y se cruza por delante hasta que su cubierta es la pista.
// El barco se dobla con la misma ola que la física (src/sim/ola.ts), en su sombreador: así lo que se ve es lo que se pisa. Todo sale del metro de la nave y del reloj de la partida.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Presta, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import { BARCO, PASA } from '../levels/nuevos/w9l1.ts'; import { quilla } from './w9l1-quilla.ts';
import { CORRE, alto, olaEn, periodo } from '../sim/ola.ts';
import { blockOffset } from '../sim/sim.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { hileras, mulberry } from '../render/geo.ts'; import { flechas } from '../render/materials.ts';
import { shared } from '../render/shared.ts'; import { uFogCol, uSkyGain } from '../render/environment.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { Fn, abs, float, fract, positionGeometry, positionPrevious, sin, smoothstep, uv, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number }; type Piel = Taller & { skin(g: THREE.BufferGeometry, slot: string, tile: number, tint?: THREE.ColorRepresentation, panel?: number): THREE.BufferGeometry; owned: { dispose(): void }[] };
const ESPUMA = new THREE.Color(0.8, 0.86, 0.9), GOTA = new THREE.Color(0.7, 0.8, 0.86);
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

export const sitio: Sitio = {
  sin: ['siembra', 'mega'],
  look: { sun: [0.5, 0.2, -0.84], sunCol: 0xffc489, sunI: 12, fog: 0x7c8c9c, fogSun: 0xffb070, fogD: 0.00042, zenith: 0x2a5a86,
    acts: [{ at: 0 }, { at: 0.335, fog: 0x6f98a8, fogSun: 0xffd8a0, sunCol: 0xffe2b4 }, { at: 0.58, fog: 0x54727e, fogSun: 0xffc888, fogD: 0.0005 }, { at: 0.665, fog: 0x3c525c, fogSun: 0x4a5250, fogD: 0.0007, sunI: 4, sky: 0.22, tint: 0xb0c4d8 }, { at: 0.745, fog: 0x20303a, fogSun: 0x1c282c, fogD: 0.0012, sunCol: 0xa8c0cc, sunI: 1.8, sky: 0.12, zenith: 0x0a1c26, key: 0.11, tint: 0x6c92b8 }, { at: 0.92, fog: 0x1e2e38, fogSun: 0x242e30, fogD: 0.0012, sunCol: 0xb8c4c4, sunI: 2, sky: 0.12, zenith: 0x0a1c26, key: 0.11, tint: 0x6c92b8 }, { at: 0.98, fog: 0x46565e, fogSun: 0xffb468, fogD: 0.0007, sunCol: 0xffb878, sunI: 9, sky: 0.3 }] },
};

/** `ola.ts` esconde todo el decorado del mundo; lo de este mapa se queda. */
const visible = (o: THREE.Object3D) => { let m = 1; Object.defineProperty(o.layers, 'mask', { get: () => m, set: (v: number) => { if (v) m = v; } }); return o; };
/** Una cara sin área deja la normal a cero y mancha media pantalla: se le pone una cualquiera. */
const sana = (g: THREE.BufferGeometry) => { const n = g.attributes.normal!; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.1)) n.setXYZ(i, 0, 1, 0); return g; };
const malla = (t: Taller, L: Pieza[], mat: THREE.Material, n: string) => { const v = t as Piel, g = mergeGeometries(L.map((p) => v.skin(p.g, p.slot, p.tile ?? 9, p.tint, p.panel ?? 0)), false)!, m = new THREE.Mesh(sana(g), mat); g.computeBoundingSphere(); v.owned.push(g); m.name = n; m.receiveShadow = true; m.castShadow = false; t.root.add(visible(m)); return m; };

// ---------- el petrolero
/** Casco por secciones: z a lo largo (hacia proa, negativo), media manga en cubierta y en la quilla. */
function casco(L0: number, L1: number): THREE.BufferGeometry[] {
  const N = 44, sec = (k: number) => { const s = L0 + (L1 - L0) * k, p = sm(0.8, 1, k), a = sm(0.05, 0, k); return { s, w: 24 * (1 - 0.62 * p) - 2 * a, b: 21 * (1 - 0.97 * p) - 6 * a, y: -0.6 + 1.6 * p }; }, perfil = [[1, 0], [1, -7], [0.98, -15], [0.9, -26], [0.2, -30]] as const, R: THREE.BufferGeometry[] = [];
  for (let j = 0; j < perfil.length - 1; j++) for (const d of [-1, 1]) {
    const p: number[] = [], q: number[] = [], P = (k: number, i: number) => { const c = sec(k), [m, y] = perfil[i]!, h = -y / 30, w = (c.w + (c.b - c.w) * Math.min(1, h * 1.5)) * m; return [d * w, c.y + y, -(c.s + 16 * sm(0.8, 1, k) * (1 - h))]; };
    for (let i = 0; i <= N; i++) { p.push(...P(i / N, j), ...P(i / N, j + 1)); if (i < N) { const a = i * 2; q.push(...(d > 0 ? [a, a + 1, a + 2, a + 2, a + 1, a + 3] : [a, a + 2, a + 1, a + 2, a + 3, a + 1])); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(q); g.computeVertexNormals(); R.push(g);
  } return R;
}
const largo = (w: number, h: number, l: number, p: P3) => new THREE.BoxGeometry(w, h, l, 1, 1, Math.max(1, Math.ceil(l / 12))).translate(p.x, p.y, p.z);
/** Tubo a lo largo, con tramos para que se doble con el casco. */
const tubo = (r: number, l: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, l, 10, Math.ceil(l / 14), true).rotateX(Math.PI / 2).translate(x, y, z);

/** El costado del castillo que da a la pista: ojos de buey y ventanas sueltas, pasarelas con barandilla, bajantes, escalas, churretes y salvavidas. */
function costado(d: number, pon: (g: THREE.BufferGeometry, slot: string, tint: number, tile?: number, panel?: number) => void, r: () => number) {
  const X = d * 16;
  for (let i = 0; i < 6; i++) {
    const y = 7 + i * 4.6; for (let k = 0; k < 9; k++) { const z = -13.5 - k * 4.1, luz = r() < 0.62; pon(box(0.36, 1.9, 2.5, v3(X - d * 0.02, y, z)), 'steel', 0x8c8c84, 3); pon(box(0.5, 1.4, 2, v3(X - d * 0.02, y, z)), luz ? 'fuego' : 'steel', luz ? 0xffffff : 0x10181c, 3); if (r() < 0.5) pon(box(0.14, 1.4 + r() * 1.6, 0.3 + r() * 0.5, v3(X - d * 0.02, y - 1.8, z + r() - 0.5)), 'rust', 0x7a3c20, 3); }
    if (i % 2 === 0) { pon(box(1.5, 0.22, 42, v3(X - d * 0.7, y + 2.3, -30)), 'steel', 0x4c5254, 3); for (const h of [0.6, 1.2]) pon(box(0.09, 0.09, 42, v3(X - d * 1.4, y + 2.3 + h, -30)), 'steel', 0xe8c040, 3); for (let k = 0; k < 15; k++) { pon(box(0.09, 1.2, 0.09, v3(X - d * 1.4, y + 2.9, -9.2 - k * 2.97)), 'steel', 0xe8c040, 3); if (k % 3 === 0) pon(beam(v3(X, y + 0.9, -9.2 - k * 2.97), v3(X - d * 1.3, y + 2.2, -9.2 - k * 2.97), 0.16), 'steel', 0x4c5254, 3); } }
  }
  for (const z of [-12, -25.4, -38, -50]) { pon(new THREE.CylinderGeometry(0.26, 0.26, 32, 8).translate(X - d * 0.4, 17, z), 'steel', 0xb8b4a4, 3); for (let y = 4; y < 32; y += 5) pon(box(0.7, 0.24, 0.8, v3(X - d * 0.3, y, z)), 'steel', 0x5c6064, 3); }
  for (const z of [-19, -44]) { for (const e of [-0.4, 0.4]) pon(box(0.1, 30, 0.1, v3(X - d * 0.5, 16, z + e)), 'steel', 0xe8c040, 3); for (let y = 2; y < 31; y += 0.9) pon(box(0.08, 0.08, 0.8, v3(X - d * 0.5, y, z)), 'steel', 0xe8c040, 3); }
  for (const z of [-16, -29, -47]) pon(new THREE.TorusGeometry(0.8, 0.24, 6, 16).rotateY(Math.PI / 2).translate(X - d * 0.35, 3.4, z), 'metal_painted', 0xff5a1c, 3);
  for (const z of [-22, -36]) { pon(box(0.3, 3.2, 1.9, v3(X, 1.9, z)), 'metal_painted', 0x2c5c74, 3); pon(box(0.5, 0.35, 1.2, v3(X - d * 0.1, 4, z)), 'fuego', 0xffffff); }
  pon(box(0.24, 1.5, 44, v3(X - d * 0.02, 0.9, -30)), 'metal_painted', 0xc83a24, 4, 6);
}
/** Tetrápodo de escollera: cuatro patas de hormigón que se traban. */
function tetrapodo(e: number, r: () => number) { const G = [[0, 1, 0], [0.943, -0.333, 0], [-0.471, -0.333, 0.816], [-0.471, -0.333, -0.816]].map(([x, y, z]) => new THREE.CylinderGeometry(0.36 * e, 0.58 * e, 1.5 * e, 9, 1).translate(0, 0.75 * e, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(x, y, z).normalize()))); return mergeGeometries(G)!.rotateX(r() * 6).rotateY(r() * 6); }

function petrolero(t: Taller, q: Presta) {
  const lv = t.lv, s0 = BARCO.popa, A = BARCO.alto, r = mulberry(91), LL = BARCO.proa - s0, ola = olaEn(lv, (BARCO.popa + BARCO.proa) / 2)!, k = (2 * Math.PI) / periodo(lv, ola) / CORRE;
  // fase de la ola en la popa, ahora y antes; amplitud; inclinación, ahora y antes
  const uF = shared(new THREE.Vector4()), uB = shared(new THREE.Vector4());
  const base = t.surface() as any, m: any = base.clone(); for (const n of Object.keys(base)) if (n.endsWith('Node')) m[n] = base[n]; m.name = 'petrolero'; m.side = THREE.DoubleSide;
  m.positionNode = Fn((_: any, b: any) => {
    const p: V = positionGeometry, s = p.z.negate().toVar(), cub: V = smoothstep(0, 60, s).mul(smoothstep(LL + 0.1, LL - 60, s)).toVar(), y = (f: V, i: V): V => sin(f.add(s.mul(k))).mul(uF.z).sub(p.x.mul(i).mul(cub.mul(0.999).add(0.001)));
    if (b.needsPreviousData?.()) positionPrevious.assign(vec3(p.x, p.y.add(y(uF.y, uB.y)), p.z)); return vec3(p.x, p.y.add(y(uF.x, uB.x)), p.z);
  })();
  const IM: THREE.BufferGeometry[] = []; let ancho = 6; const L: Pieza[] = [], pon = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 9, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel });
  casco(-26, LL + 4).forEach((g, i) => pon(g, 'metal_painted', i < 4 ? 0x2c3640 : 0xa83a22, 14, i < 6 ? 11 : 0));
  // cubierta: la misma chapa que se pisa, con el canto de cada boca pintado; por fuera, los pasillos
  for (const b of lv.blocks) if (b.propio && b.s0 >= s0 - 1 && b.role !== 'crane') {
    const l = b.s1 - b.s0, z = -((b.s0 + b.s1) / 2 - s0), x = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, y = b.y0 - A;
    if (b.role === 'floor') { const im = b.surf === 'impulso'; pon(largo(w, 1.1, l, v3(x, y - 0.55, z)), 'metal_painted', im ? 0x1a2a30 : 0x8f4a3a, 7, 6); if (im) { const g = new THREE.PlaneGeometry(w - 0.8, l - 0.8, 1, Math.ceil(l / 12)).rotateX(-Math.PI / 2).translate(x, y + 0.06, z), p = g.attributes.position!, u = g.attributes.uv!; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - b.x0) / hileras(w), -p.getZ(i)); IM.push(g); ancho = hileras(w); } for (const e of [-1, 1]) { pon(largo(0.22, 0.12, l, v3(x + e * (w / 2 - 0.2), y + 0.05, z)), 'glow2', 0xffffff); } for (const e of [-1, 1]) pon(box(w, 0.12, 0.4, v3(x, y + 0.05, z + e * (l / 2 - 0.2))), 'metal_painted', 0xffd23a, 3); }
    else { pon(box(w, b.th, l + 1, v3(x, y - b.th / 2, z)), 'metal_plate', 0xd8a020, 4, 3); pon(box(w + 0.3, 0.5, l + 1.3, v3(x, y - 0.4, z)), 'fuego', 0xffffff); }
  }
  for (const d of [-1, 1]) {
    pon(largo(5.6, 0.9, LL - 90, v3(d * 19.4, -0.6, -(LL - 90) / 2)), 'metal_painted', 0x5c6a62, 6, 6);
    for (const [x, y, R, c] of [[18.2, 1.4, 0.9, 0xc8ccc4], [20.2, 1.2, 0.7, 0xb06030], [21.6, 2.4, 0.5, 0xd8d0b0]] as const) pon(tubo(R, LL - 130, d * x, y, -(LL - 60) / 2), 'steel', c, 5);
    for (let z = 20; z < LL - 90; z += 26) { pon(box(5, 0.5, 0.7, v3(d * 20, 0.4, -z)), 'steel', 0x8c948c); if (z % 78 < 26) { pon(box(0.5, 13, 0.5, v3(d * 22.6, 6, -z)), 'steel', 0xc8c8c0); pon(box(1.4, 0.8, 1.4, v3(d * 22, 12.6, -z)), 'fuego', 0xffffff); } }
    pon(largo(0.16, 0.16, LL - 60, v3(d * 23.4, 1.3, -(LL - 60) / 2)), 'metal_painted', 0xe8e0c0);
    // grúas de manguera, con el brazo tendido hacia fuera
    for (const z of [190, 350]) { pon(box(2.4, 24, 2.4, v3(d * 21, 12, -z)), 'metal_painted', 0xe0a828, 5, 6); pon(beam(v3(d * 21, 23, -z), v3(d * 52, 38, -z - 26), 1.7), 'metal_painted', 0xe0a828, 5); pon(beam(v3(d * 21, 31, -z), v3(d * 50, 38, -z - 25), 0.3), 'steel', 0x404040); pon(box(0.24, 26, 0.24, v3(d * 51.5, 25, -z - 25.5)), 'steel', 0x404040); }
  }
  // el fondo de los tanques, que se ve por las escotillas, con su luz de aviso
  pon(largo(40, 1, LL - 100, v3(0, -8, -(LL - 100) / 2)), 'rust', 0x0e0b0a, 9, 9); pon(largo(16, 1, 96, v3(0, -8, -LL + 50)), 'rust', 0x0e0b0a, 9, 9); for (let z = 30; z < LL - 30; z += 40) for (const d of [-1, 1]) pon(box(1.2, 0.5, 14, v3(d * 11, -7.2, -z)), 'fuego', 0xffffff);
  // el castillo, a horcajadas sobre la pista: se entra por debajo del puente
  for (const d of [-1, 1]) { pon(box(8, 34, 44, v3(d * 20, 16.6, -30)), 'metal_painted', 0xe4e2d6, 8, 4.5); costado(d, pon, r); pon(box(5, 3, 13, v3(d * 27, 20, -26)), 'metal_painted', 0xff6a1c, 4); }
  pon(box(48, 7, 44, v3(0, 37, -30)), 'metal_painted', 0xe4e2d6, 8, 4.5); pon(box(40, 13, 34, v3(0, 47, -32)), 'metal_painted', 0xf0eee4, 8, 4.5); pon(box(62, 5, 14, v3(0, 56, -14)), 'metal_painted', 0xe4e2d6, 8, 4.5); pon(box(60, 2.2, 0.5, v3(0, 56.3, -6.8)), 'fuego', 0xffffff); pon(box(60, 2.2, 0.5, v3(0, 56.3, -21.3)), 'fuego', 0xffffff);
  for (let i = -3; i < 4; i++) pon(box(3, 0.8, 0.5, v3(i * 5.6, 33, -7.8)), 'glow', 0xffffff);
  pon(new THREE.CylinderGeometry(6, 8, 24, 18).translate(0, 64, -40), 'metal_painted', 0xb8301c, 8, 5); pon(new THREE.CylinderGeometry(6.2, 6.4, 5, 18).translate(0, 72, -40), 'metal_painted', 0x181818, 8); pon(box(1, 34, 1, v3(0, 76, -16)), 'steel', 0xe0e0e0); for (const y of [66, 74, 84]) pon(box(17 - (y - 66) * 0.6, 0.7, 0.7, v3(0, y, -16)), 'steel', 0xe0e0e0); pon(box(1.8, 1.8, 1.8, v3(0, 94, -16)), 'fuego', 0xffffff);
  // la compuerta de popa, caída al agua: es la rampa
  const R = s0 - BARCO.sube; for (let i = 0; i < 10; i++) { const a = i / 10, b = (i + 1) / 10; pon(beam(v3(0, -A * a - 0.6, R * a), v3(0, -A * b - 0.6, R * b), 18, 1.1), 'metal_painted', i % 2 ? 0x98482f : 0x7c3a2a, 7, 6); for (const d of [-1, 1]) pon(beam(v3(d * 8.8, -A * a + 0.02, R * a), v3(d * 8.8, -A * b + 0.02, R * b), 0.4, 0.14), 'glow2', 0xffffff); }
  for (const d of [-1, 1]) pon(beam(v3(d * 12, 22, -6), v3(d * 9.4, -A * 0.72, R * 0.72), 0.9), 'steel', 0x50565a);
  const M = t.marco(s0); M.elements[13] = t.marco(BARCO.sube - 80).elements[13]! + A; const D = v3().setFromMatrixColumn(M, 0), nave = malla(t, L, m, 'petrolero'), cajas = BARCO.cajas.map((c, i) => { const K: Pieza[] = [{ slot: 'metal_plate', g: prep(box(6, 3.2, 12, v3(c.x * 6, 1.6, -(c.s - s0 + 6))), r()), tint: [0xd0401c, 0x1c7cc0, 0xe0a020, 0x2c9a5a][i % 4]!, tile: 4, panel: 2.4 }]; for (const y of [0.15, 3.1]) K.push({ slot: 'fuego', g: prep(box(6.2, 0.2, 12.2, v3(c.x * 6, y, -(c.s - s0 + 6))), 0.5) }); for (const e of [-1.6, 1.6]) K.push({ slot: 'fuego', g: prep(box(0.5, 2.6, 0.1, v3(c.x * 6 + e, 1.6, -(c.s - s0) + 0.1), new THREE.Euler(0, 0, 0.6)), 0.5) }); return malla(t, K, m, 'caja'); }), B = lv.blocks.filter((b) => b.propio && b.role === 'crane');
  if (IM.length) { // la franja de impulso de la pasarela: las mismas flechas que en la losa, dobladas con el casco
    const fm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); fm.name = 'petrolero flechas'; fm.positionNode = m.positionNode;
    const H = flechas(uv().y, abs(fract(uv().x).sub(0.5)).mul(ancho), float(ancho / 2 - 0.55), 1); fm.colorNode = vec3(0.1, 0.9, 1).mul(H.dib.mul(H.luz.mul(4.6).add(0.75)));
    const g = mergeGeometries(IM)!, o = new THREE.Mesh(g, fm); o.frustumCulled = false; o.castShadow = false; o.name = 'petrolero flechas'; nave.add(o); (t as Piel).owned.push(g, fm);
  }
  for (const o of [nave, ...cajas]) { o.frustumCulled = false; o.matrixAutoUpdate = false; }
  let fa = 0, ia = 0, listo = false, bocina = false; const w = k * CORRE, p = v3(), P = q.polvo.P, MM = new THREE.Matrix4(), R2 = new THREE.Matrix4(), q2 = new THREE.Quaternion(), e2 = new THREE.Euler(), F = v3().setFromMatrixColumn(M, 2).negate();
  return (s: number) => {
    const st = q.estado(), tt = st?.t ?? 0, f = w * tt + k * (s0 - s), cub = lv.cubiertas![0]!, incl = Math.tan(((cub.grados * Math.PI) / 180) * Math.sin((2 * Math.PI * tt * lv.bpm) / 60 / cub.pulsos)), suelto = 1 - sm(BARCO.sube - 560, BARCO.sube - 230, s), corre = -900 * (1 - Math.min(1, Math.max(0, (s - BARCO.sube + 1020) / 720)));
    // suelto navega por la izquierda, tieso, con la mar que haya debajo; al ponerse delante se dobla con la ola de la pista
    let sube = 0, cae = 0; if (suelto > 0) { for (const z of [0, 155, 310, 465, 620]) { const h = alto(lv, s, tt, s0 + corre + z) / 5; sube += h; cae += (h * (z - 310)) / 240; } cae /= 160; sube -= cae * 310; }
    uF.value.set(f, listo ? fa : f, ola.amp * (1 - suelto), 0); uB.value.set(incl, listo ? ia : incl, 0, 0); fa = f; ia = incl; q2.setFromEuler(e2.set(Math.atan(cae) * suelto, 0, Math.sin(tt * 0.9) * 0.07 * suelto - 0.25 * suelto * (1 - suelto))); listo = true;
    const vis = s > BARCO.sube - 2100 && s < BARCO.proa + 150; nave.visible = vis; for (const c of cajas) c.visible = vis; if (!vis) { bocina = false; return; }
    MM.copy(M).multiply(R2.makeRotationFromQuaternion(q2)); MM.setPosition(p.setFromMatrixPosition(M).addScaledVector(D, -88 * suelto).addScaledVector(F, corre)); MM.elements[13]! += sube * suelto; nave.matrix.copy(MM); nave.matrixWorldNeedsUpdate = true;
    cajas.forEach((c, i) => { const x = st ? blockOffset(lv, st, B[i]!, tt).x : 0; c.matrix.copy(MM).multiply(T(x, -x * incl, 0)); c.matrixWorldNeedsUpdate = true; });
    if (!bocina && s > BARCO.sube - 760) { bocina = true; if (s < BARCO.sube - 560) { q.suena('boom', -0.7, 90); q.tiembla(0.5); } }
    // espuma en la proa y en la rampa
    if (s < BARCO.proa && ((tt * 60) | 0) % 3 === 0) for (const d of [-1, 1]) { p.set(d * 13, -A + ola.amp * Math.sin(f + k * LL) + 2, -LL - 4).applyMatrix4(MM); P.emit({ p, n: 10, v: v3(D.x * d * 14, 16, D.z * d * 14), vel: 9, spread: 1, color: ESPUMA, alpha: 0.4, size: 4, life: 1.6, grav: 14, drag: 0.8 }); }
  };
}

// ---------- lo que está clavado al fondo: espigones, faro, molinos y plataformas
function espigones(t: Taller) {
  const r = mulberry(17), L: Pieza[] = [];
  for (const d of [-1, 1]) for (let s = -60; s < 400; s += 20) {
    const M = t.marco(s, d * (46 + sm(200, 400, s) * 26)), S: Pieza[] = [{ slot: 'concrete', g: prep(box(16, 18, 20.4, v3(0, -2, 0)), r()), tint: 0xb8b0a4, tile: 7, panel: 10 }, { slot: 'concrete', g: prep(box(3, 4, 20.4, v3(d * 6, 9, 0)), r()), tint: 0xc8c0b4, tile: 7 }];
    for (let i = 0; i < 11; i++) S.push({ slot: 'concrete', g: prep(tetrapodo(2.5 + r() * 1.3, r).translate(-d * (9 + r() * 5), -3 + r() * 4, (r() - 0.5) * 20), r()), tint: r() < 0.3 ? 0x6c7060 : 0xa8a298, tile: 4 });
    if ((s / 20) % 3 === 0) S.push({ slot: 'steel', g: prep(box(0.6, 12, 0.6, v3(-d * 6, 13, 0)), r()), tint: 0x606468 }, { slot: 'fuego', g: prep(box(1.6, 0.9, 1.6, v3(-d * 6.4, 19, 0)), r()) });
    for (const p of S) p.g.applyMatrix4(M); L.push(...S);
  }
  // el faro, en la punta de la derecha, y su gemelo caído en la otra
  { const M = t.marco(400, 74, 7), F: Pieza[] = [{ slot: 'concrete', g: prep(new THREE.CylinderGeometry(15, 19, 14, 20).translate(0, -4, 0), r()), tint: 0xb0a89c, tile: 7, panel: 7 }]; for (let i = 0; i < 6; i++) F.push({ slot: 'concrete', g: prep(new THREE.CylinderGeometry(9 - i * 0.75 - 0.75, 9 - i * 0.75, 14, 24).translate(0, 10 + i * 14, 0), r(), false), tint: i % 2 ? 0xc83a24 : 0xf0ece0, tile: 8 }); F.push({ slot: 'steel', g: prep(new THREE.CylinderGeometry(7.4, 6, 2.4, 20).translate(0, 88, 0), r()), tint: 0x30363a }, { slot: 'fuego', g: prep(new THREE.CylinderGeometry(3.6, 3.6, 7, 14).translate(0, 92.5, 0), r()) }, { slot: 'metal_painted', g: prep(new THREE.ConeGeometry(6, 6, 20).translate(0, 99, 0), r()), tint: 0xc83a24 }); for (const p of F) p.g.applyMatrix4(M); L.push(...F); }
  malla(t, L, t.surface(), 'espigon');
}
interface Molino { p: P3; giro: number; e: number; v: number; f: number; rota: boolean }
function molinos(t: Taller, q: Presta) {
  const r = mulberry(5), L: Molino[] = [], o = v3();
  for (let s = 620; s < 6950; s += 150) { if (s > BARCO.sube - 700 && s < BARCO.proa + 500) continue; const d = s > BARCO.sube - 1500 && s < BARCO.sube ? 1 : r() < 0.5 ? -1 : 1, x = d * (r() < 0.45 ? 78 + r() * 40 : 190 + r() * 330), M = t.marco(s + r() * 60, x), p = v3().setFromMatrixPosition(M); if (t.lejosDe(p) < 70 || (s > PASA.at - 150 && s < PASA.at + 1500 && Math.abs(x) < 190)) continue; o.setFromMatrixColumn(M, 2); L.push({ p, giro: Math.atan2(o.x, o.z) + (r() - 0.5) * 0.7, e: 0.85 + r() * 0.5, v: 0.5 + r() * 0.4, f: r() * 6, rota: s > 5280 && r() < 0.4 }); }
  const H = 128, tor: Pieza[] = [{ slot: 'metal_painted', g: prep(new THREE.CylinderGeometry(2.6, 5.2, H + 60, 18).translate(0, (H - 60) / 2, 0), 0.3, false), tint: 0xe8ecec, tile: 14 }, { slot: 'metal_painted', g: prep(new THREE.CylinderGeometry(6.4, 6.4, 26, 18).translate(0, -2, 0), 0.6, false), tint: 0xf0b818, tile: 9 }, { slot: 'steel', g: prep(new THREE.CylinderGeometry(9, 9, 1, 18).translate(0, 11.4, 0), 0.5), tint: 0x505860 }, { slot: 'metal_painted', g: prep(box(7, 7, 20, v3(0, H + 2, -3)), 0.4), tint: 0xe8ecec, tile: 9, panel: 5 }, { slot: 'fuego', g: prep(box(1.6, 1.6, 1.6, v3(0, H + 7, -8)), 0.2) }];
  const asp: Pieza[] = [{ slot: 'metal_painted', g: prep(new THREE.SphereGeometry(4, 14, 10).scale(1, 1, 1.3), 0.5, false), tint: 0xe8ecec }];
  for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(1, 74, 1, 1, 12, 1).translate(0, 40, 0), p = g.attributes.position!; for (let j = 0; j < p.count; j++) { const y = p.getY(j), k = (y - 3) / 74; p.setXYZ(j, p.getX(j) * (k < 0.15 ? 3 + k * 16 : 6.2 * (1 - k * 0.8)) + 0.8, y, p.getZ(j) * (2 - k * 1.7)); } g.computeVertexNormals(); g.rotateZ((i * Math.PI * 2) / 3); asp.push({ slot: 'metal_painted', g: prep(g, 0.4 + i * 0.1), tint: 0xeef0f0, tile: 16 }); }
  const v = t as Piel, junta = (K: Pieza[]) => { const g = mergeGeometries(K.map((p) => v.skin(p.g, p.slot, p.tile ?? 9, p.tint, p.panel ?? 0)), false)!; v.owned.push(g); return sana(g); }, A = new THREE.InstancedMesh(junta(tor), t.surface(), L.length), B = new THREE.InstancedMesh(junta(asp), t.surface(), L.length), M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Matrix4();
  const base = L.map((w, i) => { const K = new THREE.Matrix4().makeRotationY(w.giro).setPosition(w.p).scale(v3(w.e, w.e, w.e)); if (w.rota) K.multiply(Q.makeRotationZ(0.16)); A.setMatrixAt(i, K); return K; });
  for (const o of [A, B]) { o.frustumCulled = false; o.castShadow = false; o.name = 'molinos'; t.root.add(visible(o)); v.owned.push(o); } B.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return () => { const tt = q.estado()?.t ?? 0; L.forEach((w, i) => { M.copy(base[i]!).multiply(N.makeTranslation(0, H + 2, 10)).multiply(Q.makeRotationZ(w.rota ? w.f : w.f + tt * w.v)); B.setMatrixAt(i, M); }); B.instanceMatrix.needsUpdate = true; };
}
/** Plataforma de petróleo: cuatro patas como torres, tres pisos, grúa y la antorcha encendida. */
function plataforma(t: Taller, s: number, x: number, e: number, sem: number) {
  const r = mulberry(sem), L: Pieza[] = [], pon = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 9, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { pon(new THREE.CylinderGeometry(7, 8, 110, 16).translate(a * 34, -5, b * 34), 'metal_painted', 0xe0a020, 9, 9); pon(beam(v3(a * 34, 8, b * 34), v3(-a * 34, 44, b * 34), 2.2), 'steel', 0xb89038); pon(beam(v3(a * 34, 8, b * 34), v3(a * 34, 44, -b * 34), 2.2), 'steel', 0xb89038); }
  for (const [y, w, h] of [[53, 88, 9], [66, 78, 12], [80, 60, 11]] as const) { pon(box(w, h, w, v3(0, y, 0)), 'metal_plate', 0x8a9094, 8, 5); pon(box(w + 5, 0.9, w + 5, v3(0, y - h / 2, 0)), 'steel', 0x50585c); for (let i = 0; i < 9; i++) pon(box(2.4, 1.3, 1, v3((r() - 0.5) * w * 0.9, y + (r() - 0.5) * h * 0.6, (w / 2 + 0.3) * (r() < 0.5 ? 1 : -1))), 'fuego'); }
  for (let i = 0; i < 9; i++) { const w = 8 + r() * 14, h = 8 + r() * 18; pon(box(w, h, 8 + r() * 12, v3((r() - 0.5) * 50, 85 + h / 2, (r() - 0.5) * 50)), r() < 0.5 ? 'metal_painted' : 'rust', [0xc8c0b0, 0xb04a28, 0x56707c][(r() * 3) | 0]!, 7, 4); }
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) pon(beam(v3(a * 9 - 8, 86, b * 9), v3(a * 1.5 - 8, 166, b * 1.5), 1.5), 'metal_painted', 0xd84020); for (let y = 92; y < 160; y += 11) { const w = 18 * (1 - (y - 86) / 96); pon(box(w, 0.8, w, v3(-8, y, 0)), 'metal_painted', 0xd84020); }
  pon(beam(v3(30, 84, 0), v3(92, 132, 0), 2.6), 'metal_painted', 0xd8d0c0); pon(new THREE.ConeGeometry(5.5, 24, 12).translate(95, 146, 0), 'fuego'); pon(new THREE.ConeGeometry(3.4, 14, 10).rotateZ(-0.4).translate(100, 142, 2), 'fuego');
  const M = t.marco(s, x, 0, 0, x > 0 ? 0.4 : Math.PI - 0.4).scale(v3(e, e, e)); for (const p of L) p.g.applyMatrix4(M); return L;
}
/** Boyas y barcas que suben y bajan con la misma ola que la pista. */
function flota(t: Taller, q: Presta) {
  const r = mulberry(33), lv = t.lv, v = t as Piel, C: { s: number; M: THREE.Matrix4; f: number }[][] = [[], []];
  for (let s = 260; s < lv.length - 60; s += 70) { if ((s > BARCO.sube - 300 && s < BARCO.proa + 60) || (s > PASA.at - 100 && s < PASA.at + PASA.dentro + 200)) continue; const d = r() < 0.5 ? -1 : 1, k = r() < 0.7 ? 0 : 1; C[k]!.push({ s, M: t.marco(s, d * (k ? 48 + r() * 50 : 25 + r() * 14), 0, 0, k ? r() * 6 : 0), f: r() * 6 }); }
  const boya: Pieza[] = [{ slot: 'metal_painted', g: prep(new THREE.CylinderGeometry(3, 3.4, 3, 16), 0.3), tint: 0xe0381c, tile: 5 }, { slot: 'glow', g: prep(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 10).translate(0, 11, 0), 0.4) }]; for (let i = 0; i < 4; i++) { const a = i * 1.571; boya.push({ slot: 'metal_painted', g: prep(beam(v3(Math.cos(a) * 2.3, 1, Math.sin(a) * 2.3), v3(Math.cos(a) * 0.6, 10.4, Math.sin(a) * 0.6), 0.34), 0.4), tint: 0xf0c020 }); }
  { const B = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 3) => boya.push({ slot, g: prep(g, r2()), tint, tile }), r2 = mulberry(34); B(new THREE.TorusGeometry(3.3, 0.42, 6, 20).rotateX(Math.PI / 2), 'rubber', 0x20201e); B(new THREE.CylinderGeometry(3.46, 3.5, 0.8, 16, 1, true).translate(0, -1.1, 0), 'rust', 0x4c5a34, 2); B(new THREE.CylinderGeometry(3.05, 3.05, 0.24, 16, 1, true).translate(0, 1.0, 0), 'metal_painted', 0xf0ece0);
    for (const [y, w] of [[4, 1.9], [6.8, 1.35], [9.4, 0.85]] as const) B(new THREE.TorusGeometry(w, 0.13, 5, 14).rotateX(Math.PI / 2).translate(0, y, 0), 'steel', 0xc09828); for (let i = 0; i < 4; i++) { const a = i * 1.571, b = a + 1.571; B(beam(v3(Math.cos(a) * 2, 2, Math.sin(a) * 2), v3(Math.cos(b) * 1.1, 7.6, Math.sin(b) * 1.1), 0.15), 'rust', 0x8c5a24); B(box(1.5, 1.1, 0.1, v3(0, 0, 0)).rotateX(-0.5).translate(0, 5.4, 1.75).rotateY(a), 'steel', 0x1c2c4c, 1); B(box(0.4, 1.7, 0.12, v3(0, 0, 3.24)).rotateY(a + 0.4), 'rust', 0x7a3418, 2); B(new THREE.TorusGeometry(0.42, 0.12, 5, 10).translate(0, 1.8, 2.7).rotateY(a + 0.78), 'steel', 0x5c6064); }
    B(box(1.5, 1.5, 0.08, v3(0, 8.3, 0)), 'steel', 0xb4b8b8, 2); B(box(0.08, 1.5, 1.5, v3(0, 8.3, 0)), 'steel', 0xb4b8b8, 2); B(new THREE.CylinderGeometry(0.4, 0.9, 1.3, 10).translate(0, 5.2, 0), 'metal_painted', 0x9a7a30, 2); }
  const barca: Pieza[] = [{ slot: 'metal_painted', g: prep(box(7, 4, 20, v3(0, 0, 0)), 0.4), tint: 0x1c5c94, tile: 6 }, { slot: 'metal_painted', g: prep(box(7.4, 0.7, 20.4, v3(0, 2, 0)), 0.4), tint: 0xf0ece0 }, { slot: 'metal_painted', g: prep(box(5, 5, 6, v3(0, 4.6, 4)), 0.4), tint: 0xf4f0e4, tile: 5 }, { slot: 'fuego', g: prep(box(5.2, 1.4, 6.2, v3(0, 5.6, 4)), 0.4) }, { slot: 'steel', g: prep(box(0.4, 13, 0.4, v3(0, 9, 0)), 0.4), tint: 0xb0a890 }, { slot: 'steel', g: prep(beam(v3(0, 14, 0), v3(0, 5, -9), 0.3), 0.4), tint: 0xb0a890 }];
  const X = [boya, barca].map((K, j) => { const g = mergeGeometries(K.map((p) => v.skin(p.g, p.slot, p.tile ?? 6, p.tint)), false)!, o = new THREE.InstancedMesh(g, t.surface(), C[j]!.length); v.owned.push(g, o); o.frustumCulled = false; o.castShadow = false; o.name = 'flota'; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.root.add(visible(o)); return o; }), M = new THREE.Matrix4(), N = new THREE.Matrix4(), E = new THREE.Euler();
  return (s: number) => { const tt = q.estado()?.t ?? 0; C.forEach((L, j) => { L.forEach((c, i) => { const cerca = c.s > s - 200 && c.s < s + 1400, y = cerca ? alto(lv, s, tt, c.s) : 0, p = cerca ? (alto(lv, s, tt, c.s + 8) - y) / 8 : 0; M.copy(c.M).multiply(N.makeRotationFromEuler(E.set(Math.atan(p) + Math.sin(tt * 1.3 + c.f) * 0.09, 0, Math.sin(tt * 1.7 + c.f) * 0.12))); M.elements[13]! += y - 2.6; X[j]!.setMatrixAt(i, M); }); X[j]!.instanceMatrix.needsUpdate = true; }); };
}

// ---------- el temporal
/** Rayos a compás de la partida mientras dura el temporal: alumbran cielo, niebla y mar; y la lluvia gorda que cruza de lado. */
function temporal(t: Taller, q: Presta) {
  const L = t.lv.length, D0 = L * 0.69, D1 = L * 0.94, r = mulberry(71), rayos = [0, 1, 2].map(() => { const K: Pieza[] = []; const rama = (p: P3, n: number, w: number, dx: number) => { for (let i = 0; i < n; i++) { const z = p.clone().add(v3((r() - 0.5) * 70 + dx, -46 - r() * 24, (r() - 0.5) * 30)); K.push({ slot: 'glow2', g: prep(beam(p, z, w * (1 - (i / n) * 0.5)), 0.5) }); if (n > 6 && r() < 0.45) rama(z, 4, w * 0.45, r() < 0.5 ? -34 : 34); p = z; } }; rama(v3(0, 620, 0), 11, 5, 0); const m = malla(t, K, t.surface(), 'rayo'); m.frustumCulled = false; m.matrixAutoUpdate = false; return m; }), M = new THREE.Matrix4(), p = v3(), F = v3(), D = v3(); let golpe = -1, antes = 0;
  return (s: number, seg: number) => {
    const dt = Math.min(0.05, Math.max(0, seg - antes)), tt = q.estado()?.t ?? 0, k = sm(D0 - 250, D0, s) * (1 - sm(D1, D1 + 200, s)), P = 3.75, n = Math.floor(tt / P), f = tt - n * P, luz = k > 0.3 ? Math.exp(-f * 6) * (Math.sin(f * 60) > -0.4 ? 1 : 0.3) : 0; antes = seg;
    if (luz > 0.01) { uSkyGain.value *= 1 + 5 * luz; (uFogCol.value as THREE.Color).multiplyScalar(1 + 2.6 * luz); }
    if (k > 0.3 && n !== golpe) { golpe = n; rayos.forEach((m, i) => { M.copy(t.marco(Math.min(L + 300, s + 900 + ((n * 137 + i * 211) % 500)), ((n * 311 + i * 97) % 900) - 450)); m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }); q.suena('boom', ((n * 0.37) % 2) - 1, 140); }
    rayos.forEach((m, i) => { m.visible = luz > 0.12 && i === n % 3; });
    if (k > 0.1 && dt > 0) { M.copy(t.marco(s + 46)); D.setFromMatrixColumn(M, 0); F.setFromMatrixColumn(M, 2); for (let i = 0; i < 3; i++) { p.setFromMatrixPosition(M).addScaledVector(D, ((seg * 97 + i * 31) % 70) - 20); p.y += 26; q.polvo.P.emit({ p, n: 260 * dt * k, v: F.clone().multiplyScalar(-20).addScaledVector(D, -34).add(v3(0, -52, 0)), vel: 9, spread: 1, color: GOTA, alpha: 0.35, size: 0.1, life: 0.7, grav: 10, drag: 0, stretch: 0.05 }); } }
  };
}

const monta: Propio = (t, q) => {
  espigones(t); const barco = petrolero(t, q), aspas = molinos(t, q), olas = flota(t, q), rayos = temporal(t, q), pasa = quilla(t, q, { malla, visible });
  malla(t, [...plataforma(t, 1500, -330, 1.25, 3), ...plataforma(t, 2950, 300, 1.5, 4)], t.surface(), 'plataforma'); malla(t, [...plataforma(t, 5080, -240, 1.4, 6), ...plataforma(t, 6120, 260, 1.5, 7), ...plataforma(t, 7200, -300, 1.4, 8)], t.surface(), 'plataforma');
  return { mueve(s, seg, cam) { barco(s); aspas(); olas(s); rayos(s, seg); pasa(s, seg, cam); } };
};
export default monta;
