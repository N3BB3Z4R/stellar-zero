// El gran momento de Autopista rota: una torre se vence a la derecha, entra en el agua a lo largo y la ola que levanta viene de lado, rompe por encima de la calzada y te deja dentro. Al salir, la autopista se hunde con el agua cayendo por los bordes.
// Todo va por metros de la nave: x = s − at, y `at` es donde te alcanza la ola. Marco propio: x a la derecha, y hacia arriba, z hacia atrás, con el origen en la calzada.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import type { Curve } from '../track/curve.ts';
import type { Block } from '../sim/types.ts';
import { blockOffset, topAt } from '../sim/sim.ts';
import { Manga } from '../render/manga.ts';
import { HUMO, Nubarron, RACIMO } from '../render/nubarron.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { lee } from '../render/dibujo-agua.ts';
import { shipMask } from '../render/pipeline.ts';
import { shared } from '../render/shared.ts';
import { mulberry } from '../render/geo.ts';
const { Fn, abs, attribute, cameraPosition, cross, dFdx, dFdy, dot, exp, float, length, max, min, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, reflect, sin, smoothstep, time, vec2, vec3 } = TSL as any;
type V = any; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const aire = (c: V, l: V, d: V): V => mix(mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.85)), c, exp(l.mul(uFogD).mul(-1.1)));
/** La torre: a qué distancia de la calzada pivota, cuánto por delante de `at`, medio ancho, y tramos en que se parte (sin escalar). Cae hacia la calzada y hacia ti: `GIRO`. */
const PIE = 610, ALANTE = 260, MEDIO = 33, TRAMO = 84, TRAMOS = 4, CAE = -600, TOCA = -250, ESCALA = 1.5, GIRO = 0.35, CX = -Math.cos(GIRO), CZ = Math.sin(GIRO), LARGA = TRAMO * TRAMOS * ESCALA, ANCHA = MEDIO * ESCALA;
/** Ya dentro de la manga, la mitad de arriba pasa a donde la deja la ola: tumbada a la derecha de las losas que se hunden. */
const PASA = 115, QX = 106, QZ = 420;
/** La ola: largo y ancho de su malla. */
const LARGO = 1200, NZ = 110, NC = 30;

export interface Trato { at: number; hunde: number; coches: number; agua: number; suelto(L: Pieza[], M: M4, n: string, sombra?: boolean): THREE.Mesh; bus(r: () => number, x: number, z: number, l: number, w: number, c: number): Pieza[]; coche(r: () => number, c?: number): Pieza[] }

/** Un tramo de torre, con el corte de abajo en y = 0: nervios, cornisas por piso, forjados rotos y hierros en los cortes. */
function tramo(r: () => number, k: number): [Pieza[], Pieza[]] {
  const L: Pieza[] = [], F: Pieza[] = [], W = MEDIO * 2, h = TRAMO, p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 12, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel });
  p(box(W - 2, h - 5, W - 2, v3(0, h / 2, 0)), 'steel', 0xc4dcf0, 12, 11);
  for (let j = 0; j <= 10; j++) for (const e of [-1, 1]) { const g = j % 5 ? 0.7 : 2.4, a = (j / 10 - 0.5) * W; p(box(g, h - 1 - r() * 3, g + 0.6, v3(a, h / 2, (e * W) / 2)), 'concrete', 0xffe4c4, 9); p(box(g + 0.6, h - 1 - r() * 3, g, v3((e * W) / 2, h / 2, a)), 'concrete', 0xffe4c4, 9); }
  for (let y = 4; y < h; y += 8.4) p(box(W + 2.2, 0.9, W + 2.2, v3(0, y, 0)), 'concrete', 0xf4d4b4, 8);
  for (let y = 6; y < h - 3; y += 3.95) for (const e of [-1, 1]) for (let j = 0; j < 10; j++) if (r() < 0.42) { const a = ((j + 0.5) / 10 - 0.5) * W; F.push({ slot: 'fuego', g: prep(box(3.4, 1.7, 0.2, v3(a, y, (e * W) / 2 - e * 0.85)), r()) }); if (r() < 0.6) F.push({ slot: 'fuego', g: prep(box(0.2, 1.7, 3.4, v3((e * W) / 2 - e * 0.85, y, a)), r()) }); }
  // los cortes: forjados mordidos, tabiques y hierros que asoman
  for (const y of k ? [0, h] : [h]) { for (let i = 0; i < 9; i++) { const a = 5 + r() * 15; p(box(a, 1.1, 5 + r() * 15, v3((r() - 0.5) * (W - a), y + (r() - 0.5) * 5, (r() - 0.5) * (W - 14)), new THREE.Euler((r() - 0.5) * 0.3, r(), (r() - 0.5) * 0.3)), 'concrete', 0xc8b8a4, 6); } for (let i = 0; i < 16; i++) { const a = v3((r() - 0.5) * W, y, (r() - 0.5) * W); p(beam(a, a.clone().add(v3((r() - 0.5) * 7, (y ? 1 : -1) * (3 + r() * 6), (r() - 0.5) * 7)), 0.4), 'rust', 0xa88468, 5); } }
  if (k === TRAMOS - 1) { p(box(W * 0.7, 12, W * 0.7, v3(0, h + 5, 0)), 'concrete', 0xf4d4b4, 8, 9); p(box(1.8, 44, 1.8, v3(6, h + 32, 0)), 'metal_plate', 0xb4b8bc, 6); for (let i = 0; i < 4; i++) p(new THREE.CylinderGeometry(4, 4, 6, 14).translate((i - 1.5) * 9, h + 13, 9), 'metal_painted', 0xd8d0c4, 6); F.push({ slot: 'glow2', g: prep(new THREE.IcosahedronGeometry(2, 1).translate(6, h + 55, 0), r()) }); for (const e of [-1, 1]) F.push({ slot: 'glow2', g: prep(box(34, 7, 0.6, v3(0, h - 9, e * (MEDIO + 1.6))), r()) }); }
  return [L, F];
}
/** Junta piezas en una geometría suelta con su color por vértice; lo que alumbra pasa de 1. */
function tinta(L: Pieza[], M?: M4): THREE.BufferGeometry {
  const X: number[] = [], C: number[] = [], c = new THREE.Color(); for (const e of L) { const g = e.g.index ? e.g.toNonIndexed() : e.g; if (M) g.applyMatrix4(M); const p = g.attributes.position!, luz = e.slot === 'fuego' || e.slot.startsWith('glow'); c.set(e.tint ?? 0xffffff); if (luz) c.setRGB(26, 17, 8); for (let i = 0; i < p.count; i++) { X.push(p.getX(i), p.getY(i), p.getZ(i)); C.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((X.length / 3) * 2), 2)); g.computeVertexNormals(); return g;
}
/** Trozo de fachada arrancado: forjado, ventanas (alguna encendida) y hierros en el corte. */
function pano(r: () => number): Pieza[] {
  const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number) => L.push({ slot, g: prep(g, r()), tint });
  for (const y of [-2.6, 0, 2.6]) p(box(8.6 - r() * 2.4, 0.5, 1.1, v3((r() - 0.5) * 1.2, y, 0)), 'concrete', 0xe8ccac); for (let i = 0; i <= 3; i++) p(box(0.45, 5.4 - r() * 1.6, 0.7, v3((i - 1.5) * 2.5, (r() - 0.5) * 0.8, 0)), 'concrete', 0xd8bc9c);
  for (const y of [-1.3, 1.3]) for (let i = 0; i < 3; i++) { const q = r(); if (q < 0.2) continue; p(box(2.1, 2.1, 0.14, v3((i - 1) * 2.5, y, 0)), q > 0.68 ? 'fuego' : 'steel', 0x9cc4dc); } for (let i = 0; i < 6; i++) { const a = v3((r() < 0.5 ? -1 : 1) * 3.6, (r() - 0.5) * 5, 0); p(beam(a, a.clone().add(v3(Math.sign(a.x) * (0.8 + r() * 1.6), (r() - 0.5) * 1.4, (r() - 0.5) * 1.4)), 0.1), 'rust', 0x8c6c50); } return L;
}
function farola(): Pieza[] { const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number) => L.push({ slot, g: prep(g, 0.5), tint }); p(box(0.36, 9, 0.36, v3(0, 4.5, 0)), 'metal_plate', 0x505a64); p(box(0.9, 1, 0.9, v3(0, 0.4, 0)), 'metal_plate', 0x30383e); p(box(3.4, 0.24, 0.3, v3(-1.6, 9, 0)), 'metal_plate', 0x505a64); p(box(1.5, 0.26, 0.6, v3(-2.9, 8.9, 0)), 'metal_plate', 0x505a64); p(box(1.3, 0.16, 0.5, v3(-2.9, 8.72, 0)), 'fuego', 0); return L; }
/** Pesquero de 15 m, con su caseta, su mástil y la borda roja. */
function barco(r: () => number): Pieza[] {
  const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number) => L.push({ slot, g: prep(g, r()), tint }), q = new THREE.Shape(); q.moveTo(-2.3, 7).lineTo(2.3, 7).lineTo(2.4, -2).quadraticCurveTo(1.8, -6, 0, -8).quadraticCurveTo(-1.8, -6, -2.4, -2).lineTo(-2.3, 7);
  const capa = (k: number, y: number, h: number, c: number) => p(new THREE.ExtrudeGeometry(q, { depth: h, bevelEnabled: false, curveSegments: 5 }).rotateX(Math.PI / 2).scale(k, 1, k).translate(0, y + h, 0), 'metal_painted', c); capa(0.72, -1.6, 1, 0x7c2a1c); capa(0.9, -0.6, 1.1, 0xb83420); capa(1, 0.5, 1.2, 0xf0ece0); capa(1.04, 1.7, 0.25, 0xc83a2a);
  p(box(2.9, 2.6, 3.6, v3(0, 3.2, 2.6)), 'metal_painted', 0xf4f0e4); p(box(3, 0.8, 3.7, v3(0, 3.7, 2.6)), 'steel', 0x18242e); p(box(3.3, 0.25, 4.2, v3(0, 4.6, 2.6)), 'metal_painted', 0xc83a2a); p(box(0.2, 7, 0.2, v3(0, 5, -1)), 'metal_plate', 0xc8c4b8); p(beam(v3(0, 8.2, -1), v3(0, 2, -7), 0.09), 'metal_plate', 0xc8c4b8); p(box(0.5, 0.5, 0.5, v3(0, 8.6, -1)), 'fuego', 0); for (const e of [-1, 1]) p(box(0.1, 0.5, 0.9, v3(e * 1.55, 3.7, 2)), 'fuego', 0); return L;
}

export class TorreOla {
  private M0: M4; /** del mundo al marco propio */ I: M4; private W: number; private t: Taller; private q: Presta; private o: Trato; private tr: { m: THREE.Mesh; f: THREE.Mesh }[] = []; private manga: Manga; private nub: Nubarron; private mallas: THREE.Mesh[] = []; private bulto: THREE.Mesh; private flot: THREE.InstancedMesh[] = []; private far: THREE.InstancedMesh; private caidas: THREE.InstancedMesh; private losas: Block[]; private antes = NaN; private roto = 0; /** qué farolas tienen calzada debajo */ private pisa: boolean[] = []; /** altura de la calzada donde alcanza la ola */ private y0: number;
  /** eje de la cresta, altura, medio largo y reloj */ private uO = shared(new THREE.Vector4(150, 0, 100, 0)); private S: number[][] = [];
  constructor(t: Taller, q: Presta, o: Trato) {
    this.t = t; this.q = q; this.o = o; const cu = (t.env as any).cu as Curve, a = new Float64Array(12); this.y0 = t.hy(o.at); cu.at(o.at, 0, this.y0, a, true); const F = v3(a[9], 0, a[11]).normalize(), D = v3().crossVectors(F, v3(0, 1, 0)); this.M0 = new THREE.Matrix4().makeBasis(D, v3(0, 1, 0), F.clone().negate()).setPosition(a[0]!, a[1]!, a[2]!); this.I = this.M0.clone().invert(); this.W = o.agua - a[1]!;
    const r = mulberry(771); for (let k = 0; k < TRAMOS; k++) { const [L, f] = tramo(r, k); this.tr.push({ m: o.suelto(L, this.M0, 'la torre'), f: o.suelto(f, this.M0, 'luces de la torre', false) }); }
    // --- lo que arrastra la manga: farolas, coches con los faros puestos, un autobús y el pesquero
    const cab: THREE.BufferGeometry[] = []; for (let i = 0; i < 34; i++) { const g = i === 3 ? tinta(o.bus(r, 0, 0, 12, 3, 0xd8a424), T(0, 1.4, 0)) : i === 6 ? tinta(barco(r)) : i === 14 ? tinta(o.bus(r, 0, 0, 11, 3, 0xb03a2c), T(0, 1.4, 0)) : i % 6 === 1 ? tinta(farola(), T(0, -4.5, 0)) : i % 6 === 4 || i % 6 === 2 ? tinta(pano(r)) : tinta(o.coche(r), T(0, -1, 0)); cab.push(g); }
    this.manga = new Manga(t, q, { at: o.at, materia: 'agua', forma: 'tubo', lados: 'derecha', dentro: 240, alto: 18, fondo: -this.W + 2, claro: [1.75, 1.84, 1.66], sombra: [0.003, 0.03, 0.022], luz: [0.05, 0.3, 0.17], trastos: cab, remate: { aviso: 330, dentro: 240, tinte: [0.7, 1.02, 0.86], cuanto: 1, luz: 0.58, foto: 0.4 } }); for (const g of cab) g.dispose();
    // --- la ola que levanta la torre, antes de romper
    { const P: number[] = [], I: number[] = []; for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NC; j++) { P.push(j / NC, 0, (0.5 - i / NZ) * LARGO - 90); if (i && j) { const b = i * (NC + 1) + j, c = b - NC - 1; I.push(b, c, b - 1, c, c - 1, b - 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.bulto = this.pon(new THREE.Mesh(g, this.pielOla()), 'la ola que viene'); this.bulto.matrix.copy(this.M0); }
    // lo que flota encima: es lo que dice cuánto mide
    const mp = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }), co: V = attribute('color', 'vec3'); mp.colorNode = min(co, vec3(1)); mp.emissiveNode = max(co.sub(1), 0).mul(0.5);
    for (const [g, n] of [[tinta(o.coche(r, 0xb03a2c)), 26], [tinta(o.coche(r, 0xd8d4c8)), 26], [tinta(o.bus(r, 0, 0, 12, 3, 0xd8a424), T(0, 2, 0)), 8], [tinta(barco(r)), 7], [tinta(pano(r)).scale(1.7, 1.7, 1.7), 34]] as const) { const m = new THREE.InstancedMesh(g, mp, n); this.pon(m, 'a flote en la ola'); this.flot.push(m); for (let i = 0; i < n; i++) this.S.push([(r() - 0.5) * 900, 0.03 + r() * 0.62, r() * 6.28, 0.5 + r()]); }
    // farolas de la recta, a los dos lados: la cabeza de la ola las dobla al pasar
    this.far = new THREE.InstancedMesh(tinta(farola()), mp, 36); this.pon(this.far, 'farolas'); for (let i = 0; i < 36; i++) { const s = o.at - 390 + Math.floor(i / 2) * 40, e = i % 2 ? 15 : -15; this.pisa.push(t.lv.blocks.some((b) => b.s0 <= s - 1 && b.s1 >= s + 1 && b.x0 <= Math.min(e, 14.9) + (e < 0 ? 0.6 : 0) && b.x1 >= Math.max(e, -14.9) - (e > 0 ? 0.6 : 0))); }
    // --- cascadas por los bordes de cada losa que se hunde
    this.losas = t.lv.blocks.filter((b) => b.trigger?.type === 'losa' && b.s0 >= o.hunde - 1 && b.s1 <= o.coches + 1); { const P: number[] = [], U: number[] = [], I: number[] = []; for (let i = 0; i <= 5; i++) for (let j = 0; j <= 9; j++) { const v = j / 9; P.push(j ? 9.5 * Math.sqrt(v) : -1.5, j ? -(v ** 1.5) : 0.012, (0.5 - i / 5) * 20); U.push(i / 5, v); if (i && j) { const b = i * 10 + j, c = b - 10; I.push(b, c, b - 1, c, c - 1, b - 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); this.caidas = new THREE.InstancedMesh(g, this.pielCaida(), this.losas.length * 2); this.pon(this.caidas, 'cascadas de la calzada'); }
    // --- polvo del derrumbe y, al entrar en el agua, la corona de espuma
    this.charco(cu);
    this.nub = new Nubarron(q.blasts.texs, 150); this.nub.luz.value.setRGB(1, 0.8, 0.6); t.root.add(this.nub.mesh);
  }
  private pon<M extends THREE.Mesh>(m: M, n: string): M { m.name = n; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; this.t.root.add(m); this.mallas.push(m); return m; }
  /** Metros que se dejan sin edificios: el cono por el que se ve la torre entera y el sitio donde cae. */
  despeja(x: number, d: number) { return x > 14 && ((d > -700 && d < 430 && x < Math.min(740, 60 + (d + 700) * 0.95)) || (d > 380 && d < 720 && x < 190)); }
  /** El agua que deja la ola en los dos carriles de la derecha: una lámina fina, con la calzada y sus rayas a la vista por debajo. */
  private charco(cu: Curve) {
    const P: number[] = [], U: number[] = [], I: number[] = [], o = new Float64Array(12), { at } = this.o; for (const b of this.t.lv.blocks) { if (b.role !== 'floor' || b.trigger || b.motion || b.s1 < at + 20 || b.s0 > this.o.hunde - 2 || b.x1 < 6) continue; const n = Math.max(1, Math.round((b.s1 - b.s0) / 10)), x0 = Math.max(3.4, b.x0), x1 = Math.min(14.2, b.x1), q0 = P.length / 3; for (let i = 0; i <= n; i++) for (const x of [x0, x1]) { const s = b.s0 + ((b.s1 - b.s0) * i) / n; cu.at(s, x, topAt(b, s) + 0.06, o); P.push(o[0]!, o[1]!, o[2]!); U.push(x, s); } for (let i = 0; i < n; i++) { const a = q0 + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.fog = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; const u: V = TSL.uv() as any;
    const ond: V = Fn(() => lee(vec2(u.x.add(time.mul(1.3)), u.y.sub(time.mul(2.2))), 5, 9))(), fina: V = Fn(() => lee(vec2(u.x.sub(time.mul(0.8)), u.y.mul(0.5).add(time.mul(1.4))), 2.3, 3.1, 0.4))();
    m.colorNode = Fn(() => { shipMask.assign(0.2); const d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), n: V = normalize(vec3(ond.x.sub(0.5).mul(0.3), 1, ond.y.sub(0.5).mul(0.3))), r: V = reflect(d, n).toVar(), sol: V = max(dot(r, uSun), 0); return aire(mix(mix(uFogCol, uZen, smoothstep(0.05, 0.6, abs(r.y))).mul(0.75).add(uFogSun.mul(pow(sol, 24)).mul(1.5)), uFogCol.add(uFogSun.mul(0.5)), smoothstep(0.6, 0.85, fina.w.mul(0.6).add(ond.w.mul(0.4)))), l, d); })();
    m.opacityNode = Fn(() => { const b: V = u.x.add(ond.x.mul(3)), e: V = smoothstep(4.2, 6.4, b); return mix(float(0.42), float(0.85), smoothstep(0.6, 0.85, fina.w.mul(0.6).add(ond.w.mul(0.4)))).mul(e); })(); this.agua = this.pon(new THREE.Mesh(g, m), 'carril encharcado');
  }
  private agua!: THREE.Mesh;
  /** Forma de la ola: `c`, de 0 (el pie, hacia la calzada) a 1 (detrás); `z`, metros por delante de `at`. La misma cuenta que en el sombreador. */
  private forma(c: number, z: number): [number, number] { const u = this.uO.value, e = Math.exp(-(((z - 150) / u.z) ** 2)), k = Math.min(1, c / 0.2), f = c < 0.2 ? k * k * (3 - 2 * k) : (1 - sm(0.2, 1, c)) ** 1.15, o = 1 + 0.1 * Math.sin(z * 0.045 + u.w * 0.8) + 0.06 * Math.sin(z * 0.121 - u.w * 1.3); return [u.x + (c - 0.2) * 190 + (1 - e) * 26 - f * 6 + 5 * Math.sin(z * 0.031 + u.w * 0.5), this.W + u.y * e * f * o]; }
  private pielOla() {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const u: V = this.uO, W = this.W, e0: V = (z: V) => exp(z.sub(150).div(u.z).pow(2).negate());
    m.positionNode = Fn(() => { const c: V = positionGeometry.x.toVar(), z: V = positionGeometry.z.negate().toVar(), e: V = e0(z).toVar(), f: V = smoothstep(0, 0.2, c).mul(pow(smoothstep(0.2, 1, c).oneMinus(), 1.15)).toVar(), o: V = sin(z.mul(0.045).add(u.w.mul(0.8))).mul(0.1).add(sin(z.mul(0.121).sub(u.w.mul(1.3))).mul(0.06)).add(1);
      const q: V = vec3(u.x.add(c.sub(0.2).mul(190)).add(e.oneMinus().mul(26)).sub(f.mul(6)).add(sin(z.mul(0.031).add(u.w.mul(0.5))).mul(5)), u.y.mul(e).mul(f).mul(o).add(W - 0.6), z.negate()).toVar(); positionPrevious.assign(q); return q; })();
    m.colorNode = Fn(() => {
      shipMask.assign(0.2); const w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), g: V = positionGeometry, c: V = g.x, h: V = w.y.sub(this.o.agua).div(max(u.y, 1)).clamp(0, 1.2).toVar();
      const p: V = vec2(g.z, w.y.mul(1.5).add(c.mul(120)).add(time.mul(7))).toVar(), a: V = lee(p, 71, 53).toVar(), b: V = lee(p, 23, 17, 0.31).toVar(), f: V = lee(p, 8, 11, 0.6).toVar();
      const n0: V = normalize(cross(dFdx(w), dFdy(w))).toVar(), n1: V = n0.mul(dot(n0, d).sign().negate()), n: V = normalize(n1.add(vec3(a.x.sub(0.5), b.x.sub(0.5).mul(0.6), a.y.sub(0.5)).mul(0.7)).add(vec3(f.x.sub(0.5), 0, f.y.sub(0.5)).mul(0.5))).toVar(), r: V = reflect(d, n).toVar(), sol: V = max(dot(r, uSun), 0).toVar(), fr: V = pow(max(dot(d, n).negate(), 0).oneMinus().clamp(0, 1), 4).mul(0.5).add(0.03);
      const cielo: V = mix(mix(uFogCol, uFogSun, pow(sol, 5)).mul(0.9), uZen.mul(1.1).add(uFogCol.mul(0.18)), smoothstep(0.05, 0.6, abs(r.y))), tras: V = smoothstep(0.45, 1, h).mul(pow(max(dot(d, uSun), 0), 2).mul(0.9).add(0.12)).mul(a.z.add(0.35)).toVar(); // cerca de la cresta el agua es fina y deja pasar el sol
      const cuerpo: V = mix(vec3(0.004, 0.03, 0.03), vec3(0.012, 0.085, 0.08), a.z.mul(0.5).add(b.z.mul(0.5))).add(vec3(0.06, 0.34, 0.2).mul(tras)).toVar(), veta: V = a.w.mul(0.4).add(b.w.mul(0.35)).add(f.w.mul(0.25)).toVar(), hay: V = max(smoothstep(0.72, 1.0, h), max(smoothstep(0.1, 0.0, h), smoothstep(0.1, 0.9, h).mul(0.35).add(0.22))).mul(smoothstep(1, 8, u.y)).toVar(), esp: V = smoothstep(hay.mul(0.8).oneMinus().sub(0.1), hay.mul(0.8).oneMinus().add(0.22), veta).toVar();
      const col: V = mix(cuerpo, cielo, fr).add(uFogSun.mul(pow(sol, 70)).mul(1.8)), blanco: V = uFogCol.mul(0.75).add(uFogSun.mul(0.6)).mul(b.z.mul(0.5).add(0.62)); return aire(mix(col, blanco, esp), l, d);
    })(); return m;
  }
  private pielCaida() {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.fog = false; const v: V = TSL.uv() as any;
    const vet: V = Fn(() => { const w: V = positionWorld, p: V = vec2(w.x.add(w.z), w.y.mul(0.32).add(time.mul(9))); return lee(p, 7, 13).w.mul(0.5).add(lee(p, 2.7, 9, 0.4).w.mul(0.5)); })();
    m.colorNode = Fn(() => { shipMask.assign(0.2); const d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), k: V = smoothstep(0.42, 0.85, vet.add(v.y.mul(0.16))); return aire(mix(vec3(0.02, 0.16, 0.15).add(uFogSun.mul(pow(max(dot(d, uSun), 0), 3)).mul(0.4)), uFogCol.mul(0.8).add(uFogSun.mul(0.6)), k), l, d); })();
    m.opacityNode = Fn(() => smoothstep(v.y.mul(0.42).add(0.16), v.y.mul(0.42).add(0.5), vet.add(0.12)).mul(0.86).mul(smoothstep(0, 0.05, v.x)).mul(smoothstep(1, 0.95, v.x)))(); return m;
  }
  private A = v3(); private M = new THREE.Matrix4(); private N = new THREE.Matrix4(); private E = new THREE.Euler(); private K = new THREE.Color();
  private en(x: number, y: number, z: number) { return this.A.set(x, y, z).applyMatrix4(this.M0); }
  mueve(s: number, seg: number, cam: THREE.Vector3, dt: number) {
    const x = s - this.o.at, { q, W, M, N } = this, antes = this.antes, pasa = (m: number) => x - antes < 60 && antes < m && x >= m; this.antes = x; this.manga.mueve(s, seg, cam);
    // --- la torre: cruje, se inclina casi nada y, de golpe, se va; los tramos de arriba se quedan atrás y se parten por los cortes
    const p = Math.max(0, Math.min(1, (x - CAE) / (TOCA - CAE))), ve = x > -2300 && x < 1000, bote = x > TOCA ? Math.sin((x - TOCA) * 0.05) * Math.exp(-(x - TOCA) / 45) * 0.05 : 0, ang = 0.05 * sm(CAE - 190, CAE + 40, x) + 1.49 * p ** 2.7 - bote, hunde = 8 + 48 * sm(TOCA + 10, TOCA + 260, x), dobla = 0.075 * p * p * (1 - sm(TOCA - 40, TOCA + 25, x));
    M.makeTranslation(PIE, W - hunde, -ALANTE).multiply(N.makeRotationY(GIRO)).multiply(N.makeRotationZ(ang)).multiply(N.makeScale(ESCALA, ESCALA, ESCALA)).multiply(N.makeTranslation(MEDIO, 0, 0)); // pivota en la arista del lado de la calzada
    this.tr.forEach(({ m, f }, k) => { if (k) { const roto = sm(TOCA - 6, TOCA + 60, x) * [0, 0.05, -0.07, 0.06][k]!; M.multiply(N.makeTranslation(-MEDIO, TRAMO + sm(CAE, TOCA, x) * 1.6, 0)).multiply(N.makeRotationZ(-dobla + roto)).multiply(N.makeTranslation(MEDIO, 0, roto * 60)); } if (x > PASA && k > 1) { M.makeTranslation(QX, W - 6 + Math.sin(seg * 0.5) * 0.8, -QZ).multiply(N.makeRotationY(-0.06)).multiply(N.makeRotationX(-Math.PI / 2 + (k === 2 ? 0.09 : -0.03))).multiply(N.makeRotationY(0.35)).multiply(N.makeScale(ESCALA, ESCALA, ESCALA)); if (k === 3) M.multiply(N.makeTranslation(3, TRAMO + 5, 0)); } /* la mitad de arriba, donde la deja la ola */ m.visible = ve; m.castShadow = x > CAE - 200 && x < 0; m.matrix.copy(this.M0).multiply(M); m.matrixWorldNeedsUpdate = true; f.matrix.copy(m.matrix); f.matrixWorldNeedsUpdate = true; const apaga = CAE + 30 + k * 45; f.visible = ve && (x < apaga || (x < apaga + 26 && Math.floor(seg * 17) % 3 === 0)); });
    if (pasa(CAE - 150)) { q.suena('crujido', 0.5, 40); q.tiembla(0.3); } if (pasa(CAE - 10)) { q.suena('crujido', 0.6, 14); q.tiembla(0.8); } if (pasa(CAE + 90)) { q.suena('collapse', 0.6, 16); q.suena('bramido', 0.5, 50); } if (pasa(-370)) { q.suena('crujido', 0.6, 12); q.tiembla(0.8); } if (pasa(TOCA)) { q.suena('boom', 0.6, 14); q.suena('collapse', 0.5, 14); q.tiembla(2.2); }
    // los cristales saltan piso a piso, de abajo arriba
    if (dt && x > CAE - 40 && x < TOCA) { const n = Math.floor(((x - CAE + 40) / (TOCA - CAE + 40)) * 32); if (n !== this.roto) { this.roto = n; const k = Math.min(TRAMOS - 1, Math.floor(n / 8)), y = ((n % 8) + 0.5) * 10.4, m = this.tr[k]!.m.matrix; q.suena('cristal', 0.5, 30); for (let i = 0; i < 9; i++) { const lado = i % 3 === 0; this.A.set(lado ? -MEDIO - 1 : (i / 8 - 0.5) * 50, y, lado ? (i / 8 - 0.5) * 50 : MEDIO + 1).applyMatrix4(m); q.polvo.P.emit({ p: this.A, n: 16, v: v3(0, 4, 0).addScaledVector(v3(this.M0.elements[8], 0, this.M0.elements[10]), 14), vel: 13, spread: 3, color: this.K.setRGB(2.4, 2.5, 2.4), alpha: 1, size: 1.3, life: 1.7, grav: 26, drag: 0.4 }); } } }
    // --- la ola: nace donde ha entrado la torre, se abre a lo largo y se acerca
    const u = this.uO.value; u.set(66 + 120 * (1 - sm(TOCA, -30, x)) ** 1.3 + 34 * sm(5, 45, x) * (1 - sm(215, 245, x)), (-W + 34) * sm(TOCA + 6, -45, x) * (1 - sm(245, 430, x)), 130 + 420 * sm(TOCA, 0, x), seg % 500); const hay = x > TOCA + 6 && x < 560; this.bulto.visible = hay; let n = 0; for (const m of this.flot) { m.visible = hay; for (let i = 0; i < m.count; i++, n++) { if (!hay) continue; const [z, c, g, v] = this.S[n]!, [px, py] = this.forma(c!, z!), [qx, qy] = this.forma(c! + 0.02, z!), inc = Math.atan2(qy - py, qx - px); M.makeRotationFromEuler(this.E.set(Math.sin(seg * v! + g!) * 0.35, g! + Math.sin(seg * 0.4 * v!) * 0.6, 0)); M.premultiply(N.makeRotationZ(inc * 0.8)); M.setPosition(px, py - 0.2, -z!); m.setMatrixAt(i, M.premultiply(this.M0)); } if (hay) m.instanceMatrix.needsUpdate = true; }
    // rocío de la cresta
    if (hay && dt && x < 300) for (let i = 0; i < 3; i++) { const z = x + 40 + Math.random() * 420, [px, py] = this.forma(0.2, z); q.polvo.P.emit({ p: this.en(px, py + 1, -z), n: 9, v: v3(0, 9, 0), vel: 9, spread: 8, color: this.K.setRGB(0.95, 0.92, 0.86), alpha: 0.3, size: 5.5, life: 1.3, grav: 9, drag: 0.8 }); }
    this.agua.visible = x > 20 && x < 420;
    // dentro, cristales que llueven del labio
    if (dt && x > -20 && x < 235) q.polvo.P.emit({ p: this.en(13 + Math.random() * 7, 13 + Math.random() * 6, -x - 50 - Math.random() * 70), n: 3, v: v3(0, -3, 0), vel: 6, spread: 6, color: this.K.setRGB(1.9, 2.4, 2.2), alpha: 0.8, size: 0.24, life: 1.2, grav: 12, drag: 0.4 });
    // --- farolas: de pie, y dobladas por la cabeza de la ola
    { const v = x > -900 && x < 300; this.far.visible = v; if (v) { const cab = x < -75 ? x - 30 - Math.max(0, -75 - x) * 1.8 : x + Math.min(92, 42 + (x + 25) * 1.25); for (let i = 0; i < 36; i++) { const e = i % 2 ? 1 : -1, z = -390 + Math.floor(i / 2) * 40, k = sm(-10, 45, cab - z); M.makeTranslation(e * 15.9 - k * k * 6 * (e > 0 ? 0 : 1), -0.6 - k * k * 30, -z).multiply(N.makeRotationZ(k * 1.5)); if (e < 0) M.multiply(N.makeRotationY(Math.PI)); if (!this.pisa[i]) M.makeScale(0, 0, 0); this.far.setMatrixAt(i, M.premultiply(this.M0)); } this.far.instanceMatrix.needsUpdate = true; } }
    // --- cascadas: cada losa derrama por sus dos cantos hasta que se deshace
    { const st = q.estado(), v = x > 60 && s < this.o.coches + 120; this.caidas.visible = v; if (v) { this.losas.forEach((b, i) => { const f = st ? blockOffset(this.t.lv, st, b) : null, y = b.y0 - this.y0 + (f?.y ?? 0), alto = f?.gone ? 0 : Math.max(0.01, y - W); for (const e of [0, 1]) { M.makeTranslation(e ? b.x1 : b.x0, y - 0.25, -((b.s0 + b.s1) / 2 - this.o.at)); M.multiply(N.makeScale(e ? 1 : -1, alto, (b.s1 - b.s0) / 20)); this.caidas.setMatrixAt(i * 2 + e, M.premultiply(this.M0)); } }); this.caidas.instanceMatrix.needsUpdate = true; } }
    this.humo(x, cam);
  }
  /** Bocanadas: el polvo del pie y de los cortes mientras cae; después, la corona de agua a lo largo de toda la torre. */
  private humo(x: number, cam: THREE.Vector3) {
    const L = this.nub.L; if (x < CAE - 30 || x > 760) { this.nub.mesh.visible = false; return; } const { W, A } = this, agua = sm(TOCA - 25, TOCA + 25, x); this.nub.claro.value.setRGB(0.8 + agua * 0.12, 0.66 + agua * 0.3, 0.54 + agua * 0.44); this.nub.sombra.value.setRGB(0.3 - agua * 0.02, 0.27 + agua * 0.13, 0.28 + agua * 0.18);
    L.forEach((p, i) => { const h = (i * 0.618) % 1, h2 = (i * 0.377) % 1, h3 = (i * 0.755) % 1;
      if (i < 28) { const nace = CAE - 10 + h * 230, e = (x - nace) / 190, k = Math.min(TRAMOS - 1, i % 4); if (e <= 0 || e >= 1) { p.op = 0; return; } if (k) { A.set((h2 - 0.5) * 2 * MEDIO, 2, MEDIO + 5).applyMatrix4(this.tr[k]!.m.matrix); } else this.en(PIE + ANCHA + (h2 - 0.5) * 160, W + 6 + e * 34, -ALANTE + 60 + h3 * 20); p.x = A.x; p.y = A.y + e * 5; p.z = A.z; p.r = (k ? 13 : 24) + e * 34; p.h = 1; p.capa = i % 2 ? RACIMO : HUMO; p.f = 6 + e * 46; p.op = sm(0, 0.12, e) * (1 - sm(0.55, 1, e)) * 0.85; p.rompe = e * 0.6; p.gira = h * 6 + e * 0.5; p.calor = 0; return; }
      if (i >= 124) { // el agua que hierve al pie de la torre tumbada, y después
        const g = (i - 124) / 26, e = (x * 0.006 + h) % 1; if (x < PASA) { p.op = 0; return; } this.en(QX - ANCHA - 4 + (h2 - 0.5) * 10, W + 2 + e * 7, -QZ - 6 - g * 262); p.x = A.x; p.y = A.y; p.z = A.z; p.r = 7 + e * 11; p.h = 0.8; p.capa = i % 2 ? RACIMO : HUMO; p.f = 10 + e * 40; p.op = sm(0, 0.15, e) * (1 - sm(0.5, 1, e)) * 0.7; p.rompe = e * 0.6; p.gira = h * 6; p.calor = 0; return; }
      if (i >= 88) { // la cresta que se deshace mientras viene, a lo largo
        const e = (x * 0.011 + h) % 1, z = 40 + ((i - 88) / 36) * 520, sube = sm(TOCA + 60, -90, x) * (1 - sm(245, 380, x)), [px, py] = this.forma(0.17, z); if (sube <= 0) { p.op = 0; return; } this.en(px - e * 9, py + 2 + e * 5, -z); p.x = A.x; p.y = A.y; p.z = A.z; p.r = 9 + h2 * 5 + e * 9; p.h = 0.8; p.capa = i % 2 ? RACIMO : HUMO; p.f = 8 + e * 40; p.op = sm(0, 0.15, e) * (1 - sm(0.55, 1, e)) * 0.85 * sube; p.rompe = e * 0.6; p.gira = h * 6 + e; p.calor = 0; return; }
      // sube, se para y cae por su peso; las del frente, hacia la calzada
      const nace = TOCA - 8 + h * 26 + (1 - h2) * 6, e = (x - nace) / (150 + h3 * 170); if (e <= 0 || e >= 1) { p.op = 0; return; } const alto = 110 + h3 * 170, a = h2 * LARGA, cara = i % 3, sal = cara === 1 ? ANCHA + 8 + e * 40 : cara === 2 ? -ANCHA - 8 - e * 30 : 0; /* a los dos lados de la torre, y encima */ this.en(Math.max(62, PIE + CX * a + sal * CZ), W + alto * 4 * e * (1 - e) * (1 - e * 0.35) + 4, -ALANTE + CZ * a - sal * CX); p.x = A.x; p.y = A.y; p.z = A.z; p.r = 26 + h * 20 + e * 40; p.h = 1.5 - e * 0.5; p.capa = i % 3 ? RACIMO : HUMO; p.f = 8 + e * 44; p.op = sm(0, 0.06, e) * (1 - sm(0.5, 1, e)) * 0.95; p.rompe = e * 0.7; p.gira = (h - 0.5) * 0.9; p.calor = 0; });
    this.nub.pinta(cam);
  }
  tira() { for (const m of this.mallas) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
