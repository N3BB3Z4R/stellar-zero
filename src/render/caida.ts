// Mundo 3: la montaña era un gigante, y cayó. Cada nivel cuenta un trozo a una hora distinta: la cumbre al sol bajo, la garganta inundada y el valle encendido de noche.
// En cada tramo manda una sola cosa, puesta en la tangente de la curva, que es a donde mira la cámara; lo demás se aparta o se deshace en el aire.
import type { Trozos } from './trozos.ts'; import * as THREE from 'three/webgpu';
import type { Level } from '../sim/types.ts';
import { tajosDe } from './canon.ts';
import type { Environment } from './environment.ts';
import { noise } from './geo.ts';
import { escultura, type Traje } from './esculturas.ts';
import { casts } from './farshadow.ts';
import { box, prep, trunk, v3, type Part } from './mega.ts';
import { bandadas, desprendidas, rio } from './vivos.ts';
type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number }; type M4 = THREE.Matrix4;
/** Lo que se usa del taller de `vistas.ts`. */
export interface Taller {
  lv: Level; env: Environment; root: THREE.Group; look: Environment['look']; R(): number; vis: { m: THREE.Object3D; s0: number; s1: number }[]; surface(): THREE.Material; entre(a: number, b: number): number;
  marco(s: number, x?: number, y?: number, z?: number, giro?: number): M4; pisa(g: THREE.BufferGeometry, h: number): boolean; recto(s: number): boolean; orilla(s: number, d: number): number; lejosDe(p: P3): number; trozo(s: number): Pieza[]; hy(s: number): number;
  gigante(L: Pieza[], M: M4, o?: { sombra?: boolean; poda?: boolean; con?: number; ya?: boolean }): THREE.Mesh | null; borde(f: (s: number, d: number, i: number, n: number) => Pieza[] | null, o: { n: [number, number]; paso: number; hueco: [number, number]; sep: [number, number]; dos?: number; desde?: number }): void;
  cascada(M: M4, x: number, y: number, z: number, ancho: number, alto: number, o?: { giro?: number; sal?: number; op?: number; col?: [number, number, number] }): void; bruma(p: P3, ancho: number, alto: number, op?: number, col?: [number, number, number]): void; haz(p: P3, ancho: number, op?: number): void; vert(p: P3, u: number, v: number, k: number[], c: THREE.Color | [number, number, number], b?: [number, number]): number; W: { i: number[] };
  pilar(R: number, H: number): Pieza[]; colgada(R: number, H: number, y: number): Pieza[]; pueblo(n: number, r: number, y: (x: number, z: number) => number, slot?: string, tint?: number): Pieza[];
}
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z), RY = (a: number) => new THREE.Matrix4().makeRotationY(a), pos = (m: M4) => v3().setFromMatrixPosition(m);
/** Obra puesta en un punto del plano y mirando a la calzada del metro `de`; `y` se cuenta desde esa calzada. */
interface Hito { n: string; x: number; z: number; y: number; de: number; e: number; giro?: number; gx?: number; gz?: number; traje?: Traje }
function hito(v: Taller, h: Hito) {
  const p = pos(v.marco(h.de)), M = T(h.x, p.y + h.y, h.z).multiply(RY(Math.atan2(p.x - h.x, p.z - h.z) + (h.giro ?? 0))).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(h.gx ?? 0, 0, h.gz ?? 0))).scale(v3(h.e, h.e, h.e)); return planta(v, h.n, M, h.traje);
}
function planta(v: Taller, n: string, M: M4, traje?: Traje) { const m = new THREE.Mesh(escultura(n, traje), v.surface()); m.name = 'obra ' + n; m.matrixAutoUpdate = false; m.matrix.copy(M); m.receiveShadow = true; m.castShadow = false; m.userData.lejos = true; casts(m); v.root.add(m); return m; }

/** Copa de árbol: una bola abollada y algo aplastada, con la normal de la bola para que no se le vean las caras. */
function copa(R: number, z: number) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position!, n = g.attributes.normal!; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = R * (1 + noise(a * 2.1 + b * 1.3, c * 2.1 - b * 1.7, z) * 0.55 + noise(a * 5.3 - b * 3.1, c * 5.3 + b * 2.9, z + 5) * 0.28); p.setXYZ(i, a * k, b * k * 0.62, c * k); n.setXYZ(i, a, b * 1.3, c); } n.needsUpdate = true; return g;
}
/** Terrazas habitadas: casas con luz, cipreses y árboles donde la cornisa es llana. Son las que dicen cuánto mide la pared. */
function* terrazas(v: Taller, o: { paso: [number, number]; casas: number; arbol: number; alto?: number; hoja: number; muro: number; selva?: boolean }): Trozos {
  const { env, lv } = v, r = () => v.R(), f = env.suelo, q: number[] = []; if (!f) return;
  for (const d of [-1, 1]) for (let s = 10; s < lv.length + 160; s += v.entre(...o.paso)) { yield; let n = 0; for (let x = 40; x < 300 && n < 2; x += 7) {
    const y = f(d * x, s), e = Math.abs(f(d * (x + 4), s) - f(d * (x - 4), s)) / 8 + Math.abs(f(d * x, s + 5) - f(d * x, s - 5)) / 10; if (e > 0.5 || y < -60 || y > (o.alto ?? 230) || r() < 0.5) continue; n++;
    env.ground.at(s, d * x, v.hy(s) + (x < 120 ? Math.min(y, -9 + (x - 21) * 5) : y), q); const M = T(q[0]!, q[1]!, q[2]!).multiply(RY(-q[3]! + (r() - 0.5) * 0.6)), L: Pieza[] = [];
    if (r() < o.casas) { const w = v.entre(7, 13), h = v.entre(8, 17), k = r(); L.push({ slot: 'sandstone', g: prep(box(w, h + 10, w * 0.85, v3(0, h / 2 - 5, 0)), r()), tint: o.muro, tile: 7, panel: 5 }, { slot: 'concrete', g: prep(box(w * 1.16, 1, w, v3(0, h, 0)), r()), tint: o.muro, tile: 7 }); for (const z of [-1, 1]) L.push({ slot: 'fuego', g: prep(box(w * 0.24, h * 0.36, 0.5, v3((r() - 0.5) * w * 0.4, h * 0.3, z * w * 0.43)), r()) }); L.push({ slot: 'fuego', g: prep(box(0.5, h * 0.26, w * 0.2, v3(-d * w * 0.51, h * 0.45, 0)), r()) }); if (k < 0.4) L.push({ slot: 'concrete', g: prep(new THREE.ConeGeometry(w * 0.66, h * 0.7, 4).rotateY(Math.PI / 4).translate(0, h * 1.35, 0), r()), tint: 0xb06a48, tile: 6 }); else if (k < 0.55) L.push({ slot: 'sandstone', g: prep(box(w * 0.42, h * 1.5, w * 0.42, v3(w * 0.2, h * 1.2, 0)), r()), tint: o.muro, tile: 7, panel: 5 }); }
    else if (r() < o.arbol && o.selva) for (let i = 0; i < 3; i++) { const h = v.entre(9, 21), a = r() * 6.28, z = i * 8, X = Math.cos(a) * z, Z = Math.sin(a) * z, R = h * v.entre(0.38, 0.56); L.push({ slot: 'moss', g: prep(trunk([v3(X, -4, Z), v3(X + r() * 3, h * 0.5, Z), v3(X + (r() - 0.5) * 9, h, Z)], (t) => h * (0.045 - t * 0.02), 5, 5, 0.3, r() * 60), r(), false), tint: 0x8a7458, tile: 6 }); for (let k = 0; k < 3; k++) { const c = copa(R * (1 - k * 0.2), r() * 90).translate(X + (r() - 0.5) * R * 1.5, h * (0.82 + k * 0.12), Z + (r() - 0.5) * R * 1.5); L.push({ slot: 'moss', g: prep(c, r(), false), tint: o.hoja, tile: 3 }); } }
    else if (r() < o.arbol && x > 60) for (let i = 0; i < 3; i++) { const h = v.entre(9, 24), a = r() * 6.28, z = i * 5; L.push({ slot: 'moss', g: prep(new THREE.ConeGeometry(h * 0.13, h, 6, 2).translate(Math.cos(a) * z, h * 0.46, Math.sin(a) * z), r(), false), tint: o.hoja, tile: 5 }); }
    for (const p of L) { p.g.applyMatrix4(M); if (x > 70 || !v.pisa(p.g, 4)) v.trozo(s).push(p); } } }
}
/** Las cuchillas de luz que entran por los tajos de la aleta. */
const cuchillas = (v: Taller) => { for (const [s, , w] of tajosDe(v.lv)) if (s < v.lv.length) v.haz(pos(v.marco(s)), w, 1); };
/** Bancos de aire entre planos: en lo hondo y contra las paredes lejanas. */
const aire = (v: Taller, op: number, y0: number, paso = 260, libre = (_s: number, _d: number) => false) => { for (let s = 80; s < v.lv.length + 200; s += paso) for (const d of [-1, 1]) { if (libre(s, d)) continue; v.bruma(pos(v.marco(s + (d > 0 ? paso / 2 : 0), d * v.entre(150, 330), y0 + v.entre(-20, 20))), 760, 190, op); } };

function* cumbre(v: Taller): Trozos {
  yield; hito(v, { n: 'cara', x: -185, z: -1330, y: 45, de: 200, e: 4.7, giro: 0.1, traje: { tile: 5, tinte: 0xfff0dc } });
  yield; hito(v, { n: 'mano', x: -1060, z: -1565, y: 150, de: 2090, e: 3.6, giro: 0.3, traje: { tile: 5.5, tinte: 0xfff0dc } });
  yield; hito(v, { n: 'guardia', x: -690, z: -430, y: -170, de: 2800, e: 3.8, traje: { tile: 5.5, tinte: 0xfff0dc, peana: 90 } });
  yield; { const m = T(-1590, v.marco(3700).elements[13]! + 170, -190); v.gigante(v.colgada(180, 250, 420), m, { con: 1 }); for (const a of [0.4, 1.3, 2.4]) v.cascada(m, Math.cos(a) * 172, -9, Math.sin(a) * 172, 26, 560, { giro: Math.PI / 2 - a, sal: 26 }); }
  yield; yield* terrazas(v, { paso: [26, 60], casas: 0.5, arbol: 0.8, hoja: 0x626e40, muro: 0xffe6c4 }); yield; cuchillas(v); yield; aire(v, 0.5, -170, 260, (s, d) => d < 0 && s < 1700);
  yield; bandadas(v, [[330, -120, 46, 70], [1050, -60, 60, 60], [2180, 60, 40, 90], [2950, -90, 50, 70], [3900, 120, 40, 80]]); yield; desprendidas(v, [[380, 62, 60], [760, 72, 70], [1180, 104, 80], [2020, -100, 80], [2800, 92, 70], [3180, 74, 70], [4040, -98, 80]]);
}
function* garganta(v: Taller): Trozos {
  yield; hito(v, { n: 'boca', x: 0, z: -596, y: 10, de: 100, e: 2.1, traje: { tile: 11, tinte: 0xd8e4d0, ojos: 1 } });
  yield; { const p = v.marco(2600).elements[13]!, m = T(700, p + 90, -1450); v.gigante(v.pilar(150, 520), m, { con: 0 }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; v.cascada(m, Math.cos(a) * 143, -20, Math.sin(a) * 143, v.entre(18, 40), 330, { giro: Math.PI / 2 - a, sal: 24 }); } }
  yield; hito(v, { n: 'guardia', x: -200, z: -960, y: -120, de: 3500, e: 3.4, traje: { tile: 5.5, tinte: 0xd8e4d0, ojos: 1, peana: 90 } });
  yield; yield* terrazas(v, { paso: [16, 38], casas: 0.16, arbol: 1, hoja: 0x5c7040, muro: 0xe8f0d8, selva: true }); yield; aire(v, 0.6, -80, 240); yield; rio(v);
  yield; bandadas(v, [[700, -110, 30, 60], [1500, -120, 40, 80], [2300, -130, 30, 80], [2900, -110, 36, 70], [3600, -100, 40, 70], [4400, 0, 60, 70]]); yield; desprendidas(v, [[820, 90, 70], [2420, 94, 80], [3060, 100, 80], [3620, 86, 70]]);
}
function* valle(v: Taller): Trozos {
  const tr: Traje = { tile: 5.5, tinte: 0xc8d0f0, oro: 0x8c7860, ojos: 3 };
  yield; hito(v, { n: 'guardia', x: 130, z: -1190, y: -120, de: 100, e: 4.4, traje: { ...tr, peana: 110 } });
  yield; { const p = v.marco(2600).elements[13]!; hito(v, { n: 'mano', x: -750, z: -1710, y: 60, de: 2500, e: 4, traje: { tile: 5.5, tinte: 0xc8d0f0 } }); v.gigante(v.pueblo(26, 90, () => 8, 'concrete', 0xc8d0f0), T(-750, p + 90, -1700), { con: 0 }); }
  yield; hito(v, { n: 'boca', x: -585, z: -470, y: -262, de: 3750, e: 3.6, traje: tr }); for (const [x, y, z, w, h] of [[-575, -690, -650, 980, 230], [-500, -665, -700, 760, 170], [-690, -660, -680, 760, 180]] as const) v.bruma(v3(x, y, z), w, h, 0.8); // asoma de la niebla hasta la nariz: el resto está enterrado
  for (let s = v.lv.length - 560, i = 0; i < 4; i++, s += 150) for (const d of [-1, 1]) { yield; planta(v, 'guardia', v.marco(s, d * 74, -56, 0, -d * 0.7).scale(v3(1.5, 1.5, 1.5)), tr); }
  yield; yield* terrazas(v, { paso: [18, 44], casas: 0.75, arbol: 0.7, hoja: 0x5a7a90, muro: 0xb8c4e8 }); yield; aire(v, 0.45, -150, 260, (s) => s > 3600 && s < 4500);
  yield; desprendidas(v, [[560, -92, 80], [1900, -88, 80], [2700, -90, 80], [3640, -96, 80], [4200, -92, 70]]);
}
export const caida = (v: Taller): Trozos => [cumbre, garganta, valle][v.lv.index % 3]!(v);
