// El gran momento de Cola (w10l1): el Arca vuelve por detrás, a caballo de la pista. Primero las dos proas con sus ruedas de treinta metros, una a cada lado; luego la panza, que cierra el cielo; y se va por delante, hacia el sol.
// Montada en recto (x a la derecha, y arriba, -z adelante) con el origen en el borde delantero de la panza. Dónde está depende solo del metro de la nave: al reaparecer y en la repetición sale igual.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from '../render/caida.ts';
import type { Presta } from '../render/propio.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { mulberry } from '../render/geo.ts';
import { HUMO, Nubarron, RACIMO } from '../render/nubarron.ts';
import { shared } from '../render/shared.ts';
const { Fn, abs, dot, mx_noise_float, normalView, normalize, positionGeometry, positionViewDirection, smoothstep, vec3 } = TSL as any;
type V = any; type Pieza = Part & { tile?: number; panel?: number };
/** Calzada; radio de las ruedas; largo de la panza y de las proas; ejes, en metros por delante del borde de la panza. */
const SUELO = -7, RR = 15, PANZA = 236, PROA = 150, EJES = [128, 84, 40, -14, -58, -102, -146, -190, -226], DENTRO = 300;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metros que la panza le saca a la nave, según los que le faltan a esta para el golpe: se echa encima, cruza y se escapa. */
const GUION: [number, number][] = [[-620, -520], [-440, -330], [-230, -150], [0, 0], [150, 108], [300, PANZA], [420, 390], [600, 760], [900, 1500]];
const PEND = GUION.map((_, i) => { const p = (k: number) => (GUION[k + 1]![1] - GUION[k]![1]) / (GUION[k + 1]![0] - GUION[k]![0]); if (!i) return p(0); if (i === GUION.length - 1) return p(i - 1); const a = p(i - 1), b = p(i); return (2 * a * b) / (a + b); });
const ventaja = (x: number) => { const G = GUION; if (x <= G[0]![0]) return G[0]![1]; for (let i = 1; i < G.length; i++) if (x <= G[i]![0]) { const [a, p] = G[i - 1]!, [b, q] = G[i]!, h = b - a, t = (x - a) / h, u = 1 - t; return p * (1 + 2 * t) * u * u + PEND[i - 1]! * h * t * u * u + q * t * t * (3 - 2 * t) - PEND[i]! * h * t * t * u; } return G[G.length - 1]![1]; };

export function arcaEncima(t: Taller, q: Presta, at: number, M0: THREE.Matrix4) {
  const r = mulberry(977), oxido = 0xa8553a, hierro = 0x5c6068, hueso = 0xd8d0c0, ambar = 0xe0a030;
  const caja = (L: Pieza[], s0: number, s1: number, x0: number, x1: number, y0: number, y1: number, slot = 'metal_painted', tint = hierro, tile = 6, panel = 0) => { L.push({ slot, g: prep(box(Math.abs(x1 - x0), y1 - y0, s1 - s0, v3((x0 + x1) / 2, (y0 + y1) / 2, -(s0 + s1) / 2)), r()), tint, tile, panel }); };
  const barra = (L: Pieza[], s0: number, x0: number, y0: number, s1: number, x1: number, y1: number, w: number, slot = 'metal_plate', tint = hierro) => { L.push({ slot, g: prep(beam(v3(x0, y0, -s0), v3(x1, y1, -s1), w), r()), tint, tile: 5 }); };
  /** Tubo a lo largo, con sus bridas. */
  const tubo = (L: Pieza[], s0: number, s1: number, x: number, y: number, R: number, slot: string, tint: number, cada = 14) => { L.push({ slot, g: prep(new THREE.CylinderGeometry(R, R, s1 - s0, 12, 1, true).rotateX(Math.PI / 2).translate(x, y, -(s0 + s1) / 2), r(), false), tint, tile: 4 }); for (let s = s0 + 2; s < s1; s += cada) L.push({ slot: 'metal_plate', g: prep(new THREE.CylinderGeometry(R * 1.3, R * 1.3, 0.7, 12).rotateX(Math.PI / 2).translate(x, y, -s), r()), tint: hierro, tile: 3 }); };
  const mallas: THREE.Mesh[] = [], pon = (L: Pieza[], sombra: boolean, n: string) => { const m = t.gigante(L, M0.clone(), { poda: false, sombra, ya: true })!; m.name = n; m.userData.queda = true; mallas.push(m); return m; };

  // --- el cuerpo
  const C: Pieza[] = [], N: Pieza[] = [], cuerpoL = C, menudoL = N, soldadores: THREE.Vector3[] = [];
  for (const d of [-1, 1]) {
    // la proa de cada lado: un casco afilado por encima de sus ruedas, con pasarela, faros y rejas
    for (let i = 0; i < 6; i++) { const a = i * 25, u = i / 5, y1 = 58 - u * 20; caja(C, a, a + 25.2, d * 16, d * (36 - u * 6), 25.5, y1, 'metal_painted', oxido, 9, 10); caja(C, a + 2, a + 23, d * 15.4, d * 16, 28, 31, 'metal_plate', hueso, 5, 4); caja(N, a + 4, a + 21, d * 15.2, d * 15.5, 33, 33.8, 'fuego'); caja(C, a, a + 25, d * 13.6, d * 16, 25.4, 26, 'grate', hierro, 3); for (let s = a + 1; s < a + 25; s += 6) barra(N, s, d * 13.7, 26, s, d * 13.7, 27.3, 0.16); barra(N, a, d * 13.7, 27.3, a + 25, d * 13.7, 27.3, 0.16); }
    barra(C, PROA - 2, d * 23, 40, PROA + 16, d * 23, 29, 11, 'metal_plate', hueso); for (const x of [18, 22, 26, 30]) { caja(C, PROA + 1, PROA + 5, d * x - 1.6, d * x + 1.6, 26.5, 30, 'metal_plate', hierro, 3); caja(N, PROA + 5, PROA + 5.4, d * x - 1.2, d * x + 1.2, 27, 29.6, 'glow2'); }
    // faldones de la panza: abiertos por abajo y cada tercer paño, por donde entra el sol raso
    for (let s = -PANZA, i = 0; s < 0; s += 14.75, i++) { if (i % 3 !== 1) caja(C, s, s + 14.2, d * 30, d * 31.5, 5, 26, 'metal_painted', i % 2 ? oxido : 0x8a4630, 7, 6); else for (const y of [9, 15, 21]) barra(N, s, d * 30.6, y, s + 14.2, d * 30.6, y, 0.7); barra(C, s, d * 30.4, 4, s, d * 30.4, 26, 1.5); }
    // tubería y depósitos colgados
    tubo(C, -PANZA + 6, -4, d * 4.2, 20.4, 0.75, 'rust', 0xc09070); tubo(C, -PANZA + 4, -8, d * 11.6, 21, 1.05, 'metal_painted', 0x3a7a94, 18); tubo(C, -PANZA + 10, -20, d * 6.3, 21.6, 0.45, 'brass', 0xe0c080, 9);
    for (const s of [-44, -118, -174]) { const e = s + (d > 0 ? 0 : -22), c = d > 0 ? ambar : hueso; C.push({ slot: 'metal_painted', g: prep(new THREE.CapsuleGeometry(2.7, 17, 6, 18).rotateX(Math.PI / 2).translate(d * 9, 19.4, -e), r(), false), tint: c, tile: 5 }); for (const o of [-6, 0, 6]) C.push({ slot: 'metal_plate', g: prep(new THREE.TorusGeometry(2.85, 0.24, 6, 20).translate(d * 9, 19.4, -(e + o)), r()), tint: hierro, tile: 3 }); caja(N, e - 1, e + 1, d * 9 - 0.5, d * 9 + 0.5, 16.2, 16.6, 'fuego'); }
  }
  // techo de la panza por paños a distinta altura, cuadernas con luz y el labio delantero
  for (let s = -PANZA, i = 0; s < -1; s += 11.8, i++) { const y = 23.4 + (i % 3) * 0.9; caja(C, s, s + 11.8, -31, 31, y, y + 5, 'metal_plate', [0x70665e, 0x5a6470, 0x7a5a48][i % 3]!, 7, 4); caja(C, s, s + 1.3, -29, 29, 21.6, 24, 'metal_plate', 0x82868c, 5); if (i % 2) for (const x of [-13.4, 13.4]) caja(N, s + 0.2, s + 1.1, x - 1.5, x + 1.5, 21.2, 21.6, 'fuego'); else caja(N, s + 0.3, s + 1, -1.6, 1.6, 21.2, 21.6, 'glow2'); }
  caja(C, -9, 3, -38, 38, 25, 64, 'metal_painted', oxido, 11, 12); caja(C, 3, 6, -34, 34, 22, 28, 'metal_plate', hueso, 7, 6); for (let k = -6; k <= 6; k++) caja(N, 6, 6.4, k * 5 - 1.5, k * 5 + 1.5, 24.4, 25.8, k % 2 ? 'fuego' : 'glow2');
  caja(C, -PANZA, -9, -36, 36, 29, 52, 'metal_painted', oxido, 11, 12); caja(C, -120, -40, -24, 24, 52, 82, 'concrete', 0xb8b0a8, 9, 5); caja(C, -104, -56, -17, 17, 82, 102, 'concrete', 0xc8c0b8, 9, 4); for (const x of [-12, 12]) C.push({ slot: 'metal_painted', g: prep(new THREE.CylinderGeometry(5, 6.5, 46, 14).translate(x, 74, 158), r()), tint: 0xc8872a, tile: 8 });
  // popa: lo que se ve al quedarse atrás
  for (const d of [-1, 1]) { caja(C, -PANZA - 7, -PANZA, d * 27, d * 38, 24, 58, 'metal_plate', hueso, 6, 5); barra(C, -PANZA - 4, d * 27, 58, -PANZA + 26, d * 24, 78, 3, 'metal_painted', oxido); caja(N, -PANZA - 7.4, -PANZA - 7, d * 31, d * 34, 27, 54, 'fuego'); caja(C, -PANZA - 3, -PANZA - 2.4, d * 16.5, d * 27.5, 1, 20, 'rust', 0x3a3438, 3, 3); for (let y = 25; y < 57; y += 1.4) barra(N, -PANZA - 7.5, d * 28, y, -PANZA - 7.5, d * 29.6, y, 0.16, 'metal_plate', ambar); for (let k = 0; k < 4; k++) for (let j = 0; j < 2 + (k % 2); j++) caja(C, -PANZA + 2 + k * 13.5, -PANZA + 14.6 + k * 13.5, d * 8, d * 23, 52 + j * 6.2, 58 + j * 6.2, 'metal_painted', [0x3a7a94, 0xc8462e, 0xd0a03a, 0x5a8a5a][(k + j + (d > 0 ? 1 : 0)) % 4]!, 4); }
  caja(C, -PANZA - 5, -PANZA, -28, 28, 47, 50, 'metal_plate', hierro, 5, 4); caja(C, -PANZA - 9, -PANZA, -28, 28, 28, 29.6, 'grate', ambar, 3); for (let x = -27; x <= 27; x += 3.6) barra(N, -PANZA - 9, x, 29.6, -PANZA - 9, x, 32, 0.2, 'metal_plate', hueso); barra(N, -PANZA - 9, -28, 32, -PANZA - 9, 28, 32, 0.25, 'metal_plate', hueso);
  for (const x of [-19, -9.5, 0, 9.5, 19]) { C.push({ slot: 'metal_plate', g: prep(new THREE.CylinderGeometry(3, 3.9, 6, 20, 1, true).rotateX(Math.PI / 2).translate(x, 40, PANZA + 3), r()), tint: hierro, tile: 4 }); N.push({ slot: 'fuego', g: prep(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 20).rotateX(Math.PI / 2).translate(x, 40, PANZA + 0.8), r()) }); } for (let k = -7; k <= 7; k++) caja(N, -PANZA - 0.5, -PANZA, k * 4.4 - 1.4, k * 4.4 + 1.4, 30.5, 31.8, k % 2 ? 'fuego' : 'glow2');
  const U: Pieza[] = []; // el último eje, que derrapa entero
  // ejes en pórtico: el travesaño va por arriba y baja a cada rueda por una pierna con escalerilla
  for (const e0 of EJES) for (const d of [-1, 1]) {
    const ult = e0 === EJES[EJES.length - 1], e = ult ? 0 : e0, C = ult ? U : cuerpoL, N = ult ? U : menudoL;
    caja(C, e - 2.2, e + 2.2, d * 14.3, d * 16.5, 6, 26, 'metal_plate', ambar, 4, 3); C.push({ slot: 'metal_plate', g: prep(new THREE.CylinderGeometry(3.6, 3.6, 2.6, 18).rotateZ(Math.PI / 2).translate(d * 15.4, SUELO + RR, -e), r()), tint: hierro, tile: 3 });
    for (const o of [-6, 6]) { barra(C, e + o, d * 15.6, 25, e + o * 0.3, d * 15.4, 11, 1, 'steel', 0xc8ccd0); barra(C, e + o, d * 15.6, 25, e + o * 0.7, d * 15.5, 19, 1.7, 'metal_painted', ambar); }
    for (const o of [-0.5, 0.5]) barra(N, e + o, d * 14.1, 7, e + o, d * 14.1, 25, 0.14, 'metal_plate', hueso); for (let y = 7.5; y < 25; y += 0.9) barra(N, e - 0.5, d * 14.1, y, e + 0.5, d * 14.1, y, 0.1, 'metal_plate', hueso); caja(N, e - 0.6, e + 0.6, d * 14, d * 14.3, 4.6, 5.6, 'fuego');
    if (e0 < 0) { caja(C, e - 2.6, e + 2.6, 0, d * 15, 20.6, 24, 'metal_plate', 0x9a7430, 5, 4); C.push({ slot: 'metal_plate', g: prep(new THREE.SphereGeometry(2.5, 16, 10).translate(0, 21.2, -e), r(), false), tint: hierro, tile: 3 }); }
  }
  // soldadores en sus barquillas: miden lo que una persona, y son los que dicen lo grande que es
  for (const [s, x] of [[-30, 6], [-76, -7], [-90, 9], [-132, -5], [-164, 6], [-206, -8], [112, 13], [60, -13], [16, 13]] as const) { const y = 17.4; caja(N, s - 1.5, s + 1.5, x - 0.8, x + 0.8, y - 0.2, y, 'grate', ambar, 2); for (const o of [-1.4, 1.4]) { barra(N, s + o, x - 0.7, y, s + o, x - 0.7, 24, 0.09); barra(N, s + o, x + 0.7, y, s + o, x + 0.7, 24, 0.09); } for (const dx of [-0.8, 0.8]) barra(N, s - 1.5, x + dx, y + 1, s + 1.5, x + dx, y + 1, 0.09, 'metal_plate', ambar);
    caja(N, s - 0.16, s + 0.16, x - 0.26, x - 0.04, y, y + 0.85, 'fabric', 0x3a4a6a, 1); caja(N, s - 0.16, s + 0.16, x + 0.04, x + 0.26, y, y + 0.85, 'fabric', 0x3a4a6a, 1); caja(N, s - 0.2, s + 0.2, x - 0.32, x + 0.32, y + 0.85, y + 1.5, 'fabric', 0xe07a20, 1); barra(N, s, x + 0.3, y + 1.4, s + 0.6, x + 0.2, y + 1.7, 0.18, 'fabric', 0xe07a20); N.push({ slot: 'metal_painted', g: prep(new THREE.SphereGeometry(0.24, 10, 8).translate(x, y + 1.74, -s), r(), false), tint: 0xf0e8d0, tile: 1 }); soldadores.push(v3(x + 0.2, y + 2, -(s + 0.9))); }
  const cuerpo = pon(C, true, 'arca encima'), menudo = pon(N, false, 'arca, lo menudo'), ultimo = pon(U, true, 'último eje');

  // --- ruedas: neumático con hombros, tacos en espiga, llanta honda y tuercas. Una malla por eje
  const ruedas = EJES.map((e, i) => { const L: Pieza[] = [], fino = i > 1; for (const d of [-1, 1]) {
    const X = d * 22, gira = (g: THREE.BufferGeometry) => g.rotateZ(-Math.PI / 2 * d).translate(X, 0, 0);
    L.push({ slot: 'fabric', g: prep(gira(new THREE.LatheGeometry([[8.6, -4.4], [10.6, -5], [13.2, -4.9], [14.2, -4.1], [14.35, 0], [14.2, 4.1], [13.2, 4.9], [10.6, 5], [8.6, 4.4]].map(([a, b]) => new THREE.Vector2(a, b)), 52)), r(), false), tint: 0x34323a, tile: 3 });
    L.push({ slot: 'metal_painted', g: prep(gira(new THREE.LatheGeometry([[0, -2], [3, -2], [3.6, -0.9], [7, -1.6], [7.6, -4], [8.8, -4.5]].map(([a, b]) => new THREE.Vector2(a, b)), 32)), r(), false), tint: ambar, tile: 5 }); L.push({ slot: 'metal_painted', g: prep(gira(new THREE.LatheGeometry([[8.8, 4.5], [7.6, 4], [7, 1.6], [3.6, 0.9], [3, 2], [0, 2]].map(([a, b]) => new THREE.Vector2(a, b)), 32)), r(), false), tint: ambar, tile: 5 });
    for (const [R, x] of [[9.4, 4.75], [12.4, 5]] as const) L.push({ slot: 'fabric', g: prep(new THREE.TorusGeometry(R, 0.2, 5, 44).rotateY(Math.PI / 2).translate(X - d * x, 0, 0), r()), tint: 0x6a6068, tile: 2 }); for (let k = 0; k < 28; k++) if (k % 7 < 5) { const g = new THREE.BoxGeometry(0.4, 1.5, 0.5 + (k % 3) * 0.35).translate(X - d * 5, 10.9, 0).rotateX((k / 28) * Math.PI * 2); L.push({ slot: 'fabric', g: prep(g, r()), tint: 0xb0a090, tile: 2 }); }
    for (let k = 0; k < 26; k++) for (const o of [-1, 1]) { const g = new THREE.BoxGeometry(4.9, 1.1, 1.5); g.rotateY(o * 0.5); g.translate(X + o * 2.5, 14.55, 0); g.rotateX(((k + (o > 0 ? 0.5 : 0)) / 26) * Math.PI * 2); L.push({ slot: 'fabric', g: prep(g, r()), tint: 0x4a4650, tile: 2 }); }
    for (let k = 0; k < (fino ? 16 : 10); k++) { const a = (k / (fino ? 16 : 10)) * Math.PI * 2; L.push({ slot: 'steel', g: prep(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 6).rotateZ(Math.PI / 2).translate(X - d * 1.7, Math.cos(a) * 5.2, Math.sin(a) * 5.2), r()), tint: 0xd8d8e0, tile: 1 }); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, g = new THREE.BoxGeometry(0.7, 3.4, 1.3).translate(X - d * 1.9, 5.6, 0).rotateX(a); L.push({ slot: 'metal_painted', g: prep(g, r()), tint: hueso, tile: 3 }); } }
    return { e, m: pon(L, true, 'ruedas del arca') }; });
  // árbol de transmisión, que gira más deprisa que las ruedas
  const E: Pieza[] = []; for (let s = -PANZA + 8; s < -14; s += 22) { E.push({ slot: 'steel', g: prep(new THREE.CylinderGeometry(0.62, 0.62, 21, 10).rotateX(Math.PI / 2).translate(0, 0, -(s + 10.5)), r()), tint: 0xd0d4d8, tile: 3 }); for (let k = 0; k < 4; k++) E.push({ slot: 'metal_painted', g: prep(box(0.5, 2.3, 0.8, v3(0, 0, 0)).rotateZ((k * Math.PI) / 4).translate(0, 0, -s), r()), tint: ambar, tile: 2 }); } const arbol = pon(E, false, 'árbol del arca');

  // --- haces de los faros, que barren la pista por delante de ella
  const uHaz = shared(0) as V, mh = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); mh.fog = false;
  mh.colorNode = Fn(() => { const p: V = positionGeometry, l: V = p.z.negate().div(260).toVar(), canto: V = abs(dot(normalize(normalView), normalize(positionViewDirection))), vaho: V = mx_noise_float(vec3(p.x.mul(0.05), p.y.mul(0.05), p.z.mul(0.02))).mul(0.3).add(0.8); return vec3(1.7, 1.05, 0.55).mul(l.oneMinus().max(0).pow(2)).mul(smoothstep(0.03, 0.9, canto.toVar())).mul(vaho).mul(uHaz); })();
  const gh = new THREE.CylinderGeometry(24, 1.4, 260, 28, 8, true).translate(0, 130, 0).rotateX(-Math.PI / 2), haces = [-1, 1].map((d) => { const m = new THREE.Mesh(gh, mh); m.name = 'faro del arca'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.queda = true; m.renderOrder = 3; t.root.add(m); return { d, m }; });

  // --- la polvareda de las ruedas, con el gas de las explosiones: nace en el suelo, por fuera, y se queda atrás
  const nub = new Nubarron(q.blasts.texs, 72); nub.claro.value.setRGB(1.15, 0.78, 0.62); nub.sombra.value.setRGB(0.42, 0.26, 0.36); nub.luz.value.setRGB(1.4, 0.75, 0.42); nub.mesh.userData.queda = true; t.root.add(nub.mesh); const banda: THREE.Object3D[] = []; // los saqueadores del arcén se quitan de debajo de las ruedas
  const azar = nub.L.map(() => [r(), r(), r(), r()] as const);

  q.remate({ at, dentro: DENTRO, aviso: 330, voz: 'metal', cristal: 'ceniza', cuanto: 0.55, tinte: [1.08, 0.86, 0.72], dentroLuz: 0.84, luz: 0.75, sacude: 1.15, foto: 0.42 });

  const capas = mallas.map((m) => m.layers.mask), A = new THREE.Matrix4(), B = new THREE.Matrix4(), K = new THREE.Matrix4(), Q = new THREE.Matrix4(), p = v3(), w = v3(), sal = new THREE.Color(0.95, 0.66, 0.5), chispa = new THREE.Color(11, 6, 2.2), brasa = new THREE.Color(9, 3.4, 0.8); let visto = 0, son = 0, patina = false;
  const cambia = (m: THREE.Mesh, M: THREE.Matrix4) => { m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; };
  return (s: number, seg: number, cam: THREE.Vector3) => {
    if (visto < 3) { visto++; mallas.forEach((m, i) => { m.layers.mask = capas[i]!; }); }
    if (!banda.length) { let o: THREE.Object3D = t.root; while (o.parent) o = o.parent; o.traverse((h) => { if (h.name === 'saqueador' && h.children[0]) banda.push(h.children[0]); }); }
    const x = s - at, ve = x > -620 && x < 860; for (const m of mallas) m.visible = ve && x > -430; /* antes va toda por detrás de la cámara: de ella solo se ven los faros */ for (const h of haces) h.m.visible = ve && x < 60; if (!ve) { nub.mesh.visible = false; son = 0; return; } if (x > 430) for (const { e, m } of ruedas) if (e < EJES[EJES.length - 3]!) m.visible = false; // ya lejos, las tapan las tres últimas
    for (const h of banda) h.visible = x < -330 || x > 520;
    const S = s + ventaja(x), lado = -230 * sm(400, 860, x), rumbo = 0.2 * sm(400, 560, x), bota = Math.sin(S * 0.05) * 0.22 + Math.sin(S * 0.131 + 1) * 0.12;
    A.copy(M0).multiply(B.makeTranslation(lado, 0, -S)).multiply(K.makeRotationY(rumbo));
    B.copy(A).multiply(K.makeTranslation(0, bota, 0)).multiply(Q.makeRotationZ(Math.sin(S * 0.037) * 0.006)); cambia(cuerpo, B); cambia(menudo, B); const derrapa = 0.27 * sm(150, 205, x) * (1 - 1.7 * sm(225, 275, x) + 0.7 * sm(285, 340, x)), fin = EJES[EJES.length - 1]!; cambia(ultimo, Q.copy(B).multiply(K.makeTranslation(0, 0, -fin)).multiply(new4.makeRotationY(derrapa)));
    if (x > 160 && x < 330 && !patina && seg > 0 && seg < 0.2) { q.suena('collapse', 0.5, 12); q.tiembla(0.5); } patina = x > 160 && x < 330;
    cambia(arbol, Q.copy(B).multiply(K.makeTranslation(0, 19.2, 0)).multiply(new4.makeRotationZ(s * 0.32)));
    // lo que rueda por la calzada: lo suyo más lo que corre el convoy
    const vuelta = -(S + s) / RR; for (const { e, m } of ruedas) cambia(m, Q.copy(A).multiply(K.makeTranslation(0, SUELO + RR + Math.sin(S * 0.09 + e) * 0.25, -e)).multiply(yaw4.makeRotationY(e === fin ? derrapa : 0)).multiply(new4.makeRotationX(vuelta)));
    uHaz.value = 0.5 * sm(-600, -430, x) * (1 - sm(-60, 40, x)); for (const { d, m } of haces) cambia(m, Q.copy(B).multiply(K.makeTranslation(d * 22, 28, -PROA - 6)).multiply(new4.makeRotationFromEuler(giro.set(-0.19 + Math.sin(s * 0.017 + d) * 0.02, d * 0.07 + Math.sin(s * 0.021 + d * 1.4) * 0.1, 0))));
    // avisos: bocina de barco, y otra al echarse encima
    const fase = x > -500 ? (x > -210 ? 2 : 1) : 0; if (seg > 0 && seg < 0.2 && fase > son) q.suena('bocina', fase === 1 ? -0.4 : 0.4, fase === 1 ? 60 : 12); son = fase;
    nub.L.forEach((b, i) => { const [a, c, f, g] = azar[i]!, e = EJES[i % EJES.length]!, d = i % 2 ? 1 : -1, u = (a + s / 95) % 1, atras = u * 74; p.set(d * (25 + c * 9 + u * 22), SUELO + 2 + u * (9 + f * 9), -(e - 11 - atras)).applyMatrix4(A); b.x = p.x; b.y = p.y; b.z = p.z; b.r = 5 + u * (13 + g * 9); b.h = 0.8; b.capa = i % 3 ? HUMO : RACIMO; b.f = 8 + u * 44; b.gira = (g - 0.5) * 1.4; b.espejo = c > 0.5 ? 1 : -1; b.op = 0.62 * sm(0, 0.12, u) * (1 - sm(0.55, 1, u)) * (1 - sm(560, 840, x)); b.rompe = 0.12 + u * 0.4; }); nub.pinta(cam);
    if (seg <= 0 || seg > 0.2 || x > 520) return; const P = q.polvo.P;
    // sal que escupen los tacos, chispas de soldar y aceite encendido que gotea: solo lo que cae cerca
    for (const e of EJES) { const o = S + e - s; if (o < -10 || o > 190) continue; for (const d of [-1, 1]) P.emit({ p: p.set(d * 21, SUELO + 1.5, -(e - 7)).applyMatrix4(A), n: (e === fin && patina ? 900 : 260) * seg, v: w.set(d * 5, 13, 22).transformDirection(A).multiplyScalar(24), vel: 9, spread: 4, color: sal, alpha: 0.9, size: 0.34, life: 0.9, grav: 26, drag: 0.5, stretch: 0.015 }); }
    soldadores.forEach((z, i) => { const o = S - z.z - s; if (o < -6 || o > 150 || Math.sin(s * 0.11 + i * 2.1) < -0.25) return; P.emit({ p: p.copy(z).applyMatrix4(B), n: 300 * seg, v: w.set(0, -3, 0), vel: 7, spread: 0.2, color: i % 3 ? chispa : brasa, size: 0.09, life: 0.8, grav: 20, drag: 0.4, stretch: 0.035 }); });
  };
}
const new4 = new THREE.Matrix4(), yaw4 = new THREE.Matrix4(), giro = new THREE.Euler();
