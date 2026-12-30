// Grúas: el astillero de noche. Focos, soldaduras y nieve; y una grúa de medio kilómetro que se lleva el contenedor con la nave encima.
// Todo se coloca leyendo la curva. El contenedor grande va con el metro de la nave (`caja`): su suelo, en la simulación, es continuo y no se ve. Los pequeños repiten el vaivén de su suelo con el reloj de la partida.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { CAJA, PROA } from '../levels/nuevos/w2l2.ts';
import { motionOffset } from '../sim/sim.ts';
import type { Block } from '../sim/types.ts';
import type { Taller } from '../render/caida.ts';
import type { Presta, Propio, Sitio } from '../render/propio.ts';
import { uFogD } from '../render/environment.ts';
import { mulberry } from '../render/geo.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
const { abs, attribute, cameraPosition, dot, exp, float, floor, fract, length, mix, mx_noise_float, normalize, positionWorld, pow, sin, smoothstep, step, time, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number };
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z), UP = v3(0, 1, 0), TAU = Math.PI * 2;
const AMARILLO = 0xe0a018, NARANJA = 0xd8541c, AZUL = 0x2c5f8c, OXIDO = 0x8a5038, ACERO = 0x7c8894, COLORES = [0xc8481c, 0x2c6a94, 0x2f7f6c, 0xc89a24, 0x9a3030, 0x8894a0];

export const sitio: Sitio = {
  cielo: 5, sin: ['vistas', 'siembra', 'mega'],
  look: { weather: 'snow', skyGain: 0.16, envGain: 0.3, sun: [-0.62, 0.62, -0.42], sunCol: 0xbcd4ff, sunI: 4.2, zenith: 0x0a1c36, fog: 0x15293f, fogSun: 0x5a7ea0, fogD: 0.0007, fogH: 0.006, fogBase: -150, key: 0.13, eye: [0.8, 1.35], exposure: 1.15, wet: 0.5, line: 0x57cfff, accent: 0xffa030, inlay: 0xff8a26, acts: [] },
};

class Astillero {
  v: Taller; q: Presta; r = mulberry(422); private o = new Float64Array(12); suelo = 0; luces: { p: P3; d: P3; l: number; r: number; c: [number, number, number] }[] = []; soldan: P3[] = []; mueve: ((s: number, seg: number, t: number) => void)[] = [];
  constructor(v: Taller, q: Presta) { this.v = v; this.q = q; let y = 1e9; for (let s = 0; s < v.lv.length; s += 40) y = Math.min(y, this.p(s).y); this.suelo = y - 95; }
  sec(n: string) { return this.v.lv.sections.find((e) => e.name === n)!.s; }
  /** Marco del metro `s` a la altura `alt` de pista, con su cuesta y su peralte: x a la derecha, −z hacia delante. */
  en(s: number, alt: number, x = 0, y = 0, z = 0): M4 { const o = this.o; this.v.env.cu.at(s, 0, alt, o as any, true); const F = v3(o[9], o[10], o[11]).normalize(), U = v3(o[6], o[7], o[8]).normalize(), R = v3().crossVectors(F, U).normalize(); return new THREE.Matrix4().makeBasis(R, v3().crossVectors(R, F), F.negate()).setPosition(o[0]!, o[1]!, o[2]!).multiply(T(x, y, z)); }
  p(s: number, x = 0, y = 0) { return v3().setFromMatrixPosition(this.en(s, this.v.hy(s), x, y)); }
  pz(slot: string, g: THREE.BufferGeometry, tint = 0xffffff, tile = 6, panel = 0): Pieza { return { slot, g: prep(g, this.r()), tint, tile, panel }; }
  /** Celosía de cuatro caras entre dos puntos. */
  celosia(A: P3, B: P3, w: number, paso: number, tint: number, gordo = 0.5): Pieza[] {
    const L: Pieza[] = [], d = B.clone().sub(A), n = Math.max(1, Math.round(d.length() / paso)), q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => v3((a! * w) / 2, 0, (b! * w) / 2).applyQuaternion(q)), at = (k: number, i: number) => A.clone().addScaledVector(d, i / n).add(C[k % 4]!);
    for (let k = 0; k < 4; k++) { L.push(this.pz('metal_painted', beam(at(k, 0), at(k, n), gordo), tint)); for (let i = 0; i < n; i++) L.push(this.pz('metal_painted', beam(at(k + (i % 2), i), at(k + ((i + 1) % 2), i + 1), gordo * 0.55), tint), this.pz('metal_painted', beam(at(k, i), at(k + 1, i), gordo * 0.5), tint)); } return L;
  }
  /** Piezas ya en coordenadas del mundo. */
  monta(L: Pieza[], C: P3, o: { con?: number; sombra?: boolean; poda?: boolean } = {}) { const M = new THREE.Matrix4().setPosition(C), I = M.clone().invert(); for (const p of L) p.g.applyMatrix4(I); return this.v.gigante(L, M, { sombra: false, ...o }); }
  foco(p: P3, d: P3, l = 90, r = 24, c: [number, number, number] = [1, 0.78, 0.5]) { this.luces.push({ p, d: d.clone().normalize(), l, r, c }); }
  /** Contenedor con nervios, marco y puertas. */
  contenedor(w: number, h: number, l: number, tint: number, p: P3): Pieza[] {
    const L = [this.pz('metal_painted', box(w * 0.97, h * 0.96, l * 0.99, p), tint, 5)]; const n = Math.max(3, Math.round(l / 3.2)); for (let i = 0; i < n; i++) for (const d of [-1, 1]) L.push(this.pz('metal_painted', box(0.35, h * 0.86, l / n * 0.5, v3(p.x + d * w * 0.49, p.y, p.z - l / 2 + (i + 0.5) * l / n)), tint, 5));
    for (const x of [-1, 1]) { for (const y of [-1, 1]) L.push(this.pz('steel', box(0.6, 0.6, l, v3(p.x + x * w * 0.49, p.y + y * h * 0.48, p.z)), 0x59636c)); for (const z of [-1, 1]) L.push(this.pz('steel', box(0.7, h, 0.7, v3(p.x + x * w * 0.49, p.y, p.z + z * l * 0.495)), 0x59636c)); }
    for (let k = -1; k < 2; k++) L.push(this.pz('steel', box(0.25, h * 0.84, 0.3, v3(p.x + k * w * 0.22, p.y, p.z + l * 0.5)), 0x8c979e)); return L;
  }

  /** El puerto helado: nieve pisada, hielo negro y charcos de luz bajo los focos. */
  tierra() {
    const v = this.v, c = (v.env as any).mats.cache as Map<string, THREE.Material>, a = v3(), b = v3(); a.setScalar(1e9); b.setScalar(-1e9); for (let s = 0; s < v.lv.length; s += 60) { const p = this.p(s); a.min(p); b.max(p); }
    const w = b.x - a.x + 7000, h = b.z - a.z + 7000, g = new THREE.PlaneGeometry(w, h, 1, 1).rotateX(-Math.PI / 2).translate((a.x + b.x) / 2, this.suelo, (a.z + b.z) / 2); let m = c.get('w2l2|puerto');
    if (!m) {
      const q = new THREE.MeshStandardNodeMaterial(), W: V = positionWorld.xz, n1: V = mx_noise_float(vec3(W.mul(0.006), 1)).toVar(), n2: V = mx_noise_float(vec3(W.mul(0.045), 4)).toVar(), hielo: V = smoothstep(0.02, 0.12, n1.add(n2.mul(0.16))).toVar(), lej: V = length(positionWorld.sub(cameraPosition)).toVar();
      const luz = (paso: number, off: number, r: number): V => { const u: V = W.div(paso).add(off), i: V = floor(u), az: V = fract(sin(dot(i, vec2(12.9898, 78.233))).mul(43758.5453)).toVar(), az2: V = fract(az.mul(57.31)), d: V = length(fract(u).sub(0.5).sub(vec2(az, az2).sub(0.5).mul(0.5))).mul(paso); return exp(d.div(r).pow(2).negate()).mul(step(0.35, az2)).mul(mix(vec3(1.6, 0.78, 0.3), vec3(0.75, 1.1, 1.5), step(0.72, az))); };
      const grieta: V = smoothstep(lej.mul(0.00002).add(0.03), 0.004, abs(mx_noise_float(vec3(W.mul(0.014), 9)))).mul(hielo), carril: V = smoothstep(0.42, 0.47, abs(fract(W.x.add(W.y.mul(0.35)).div(46)).sub(0.5))).mul(hielo.oneMinus()); const col: V = mix(vec3(0.34, 0.42, 0.5).mul(n2.mul(0.5).add(0.85)), vec3(0.018, 0.04, 0.06), hielo).mul(carril.mul(0.5).oneMinus()).add(vec3(0.3, 0.42, 0.5).mul(grieta.mul(0.5))).toVar();
      q.colorNode = col; q.roughnessNode = mix(float(0.9), float(0.16), hielo); q.metalnessNode = float(0); q.emissiveNode = luz(210, 0, 44).add(luz(137, 0.37, 22)).mul(col.add(0.05)).mul(1.5); q.name = 'w2l2|puerto'; m = q; c.set('w2l2|puerto', m);
    }
    const q = new THREE.Mesh(g, m); q.name = 'puerto'; q.receiveShadow = false; q.matrixAutoUpdate = false; v.root.add(q);
    for (let s = 60; s < v.lv.length + 300; s += 420) for (const d of [-1, 1]) { const p = v3().setFromMatrixPosition(v.marco(s, d * v.entre(160, 420))); v.bruma(p.setY(this.suelo + 34), 640, 110, 0.55, [0.75, 0.9, 1.1]); }
  }
  /** Muelles: pilas de contenedores, naves con las ventanas encendidas y pórticos a lo lejos. */
  muelles() {
    const v = this.v, r = this.r, G: Pieza[][] = [[], [], [], [], []], L = v.lv.length, y = this.suelo; let n = 0;
    for (let s = -60; s < L + 500; s += 34) for (const d of [-1, 1]) {
      const k = r(), x = d * (k < 0.55 ? 50 + r() * 110 : 170 + r() * 430), M = v.marco(Math.min(s, L + 200), x, 0, s > L + 200 ? L + 200 - s : 0, Math.round(r() * 4) * 0.39), p = v3().setFromMatrixPosition(M), dst = v.lejosDe(p); if (dst < 44) continue; M.elements[13] = y; const E: Pieza[] = [], z = G[Math.min(4, Math.max(0, Math.floor((s / L) * 5)))]!;
      if (r() < 0.62) { const a = 1 + Math.floor(r() * 3), h = 1 + Math.floor(r() * 5); for (let i = 0; i < a; i++) for (let j = 0, hh = Math.max(1, h - Math.floor(r() * 3)); j < hh; j++) E.push(this.pz('metal_painted', box(9, 9.4, 38, v3((i - a / 2) * 10.5, 5 + j * 9.6, (r() - 0.5) * 3)), COLORES[Math.floor(r() * 6)]!, 5, 3)); }
      else if (dst > 110) { const w = 50 + r() * 50, h = 28 + r() * 40, l = 80 + r() * 90; E.push(this.pz('metal_plate', box(w, h, l, v3(0, h / 2, 0)), 0x586a78, 10, 8), this.pz('snow', box(w + 3, 2, l + 3, v3(0, h, 0)), 0xb8ccdc, 8)); for (let i = 0; i < l / 16 - 1; i++) for (const e of [-1, 1]) if (r() < 0.75) E.push(this.pz('fuego', box(0.6, 5, 7, v3(e * (w / 2 + 0.2), h * (r() < 0.5 ? 0.35 : 0.7), -l / 2 + 12 + i * 16)))); for (const e of [-1, 1]) E.push(this.pz('fuego', box(w * 0.36, h * 0.45, 0.8, v3(0, h * 0.24, e * (l / 2 + 0.3))))); }
      for (const q of E) q.g.applyMatrix4(M); z.push(...E); n++;
    }
    // pórticos: los de cerca cruzan el borde de la pantalla; los de lejos dicen cuánto mide el puerto
    for (let s = 140, i = 0; s < L + 600; s += 165, i++) { const d = i % 2 ? 1 : -1, x = d * (i % 3 === 0 ? 74 : 150 + r() * 380), M = v.marco(Math.min(s, L + 200), x, 0, s > L + 200 ? L + 200 - s : 0, r() * 1.2 - 0.6), p = v3().setFromMatrixPosition(M); if (v.lejosDe(p) < 58) continue; const base = p.y; p.y = y; const H = Math.max(150, base - y + 50 + r() * 70); G[Math.min(4, Math.max(0, Math.floor((s / L) * 5)))]!.push(...this.portuaria(p, r() * TAU, H, [AMARILLO, NARANJA, AZUL][i % 3]!)); }
    G.forEach((q, i) => { if (q.length) this.monta(q, this.p((i + 0.5) * L / 5), { poda: true }); });
  }
  /** Grúa de torre con su pluma, su cabina encendida, focos y una carga colgando. */
  portuaria(p: P3, a: number, H: number, tint: number): Pieza[] {
    const L: Pieza[] = [], u = v3(Math.cos(a), 0, Math.sin(a)), c = p.clone().setY(p.y + H), w = 9, B = 95 + this.r() * 60; L.push(...this.celosia(p, c, w, 15, tint, 1.3), this.pz('metal_painted', box(13, 9, 13, c.clone().add(v3(0, 4, 0))), tint), this.pz('fuego', box(13.6, 3.4, 13.6, c.clone().add(v3(0, 3, 0)))));
    const e = c.clone().add(v3(0, 13, 0)), fin = e.clone().addScaledVector(u, B), cola = e.clone().addScaledVector(u, -B * 0.4), pico = e.clone().add(v3(0, 30, 0)); L.push(...this.celosia(e, fin, 6, 12, tint, 0.9), ...this.celosia(e, cola, 6, 12, tint, 0.9), ...this.celosia(e, pico, 5, 12, tint, 0.9), this.pz('concrete', box(12, 14, 12, cola.clone().add(v3(0, -6, 0))), 0x7c8894)); for (const q of [fin.clone().lerp(e, 0.25), cola]) L.push(this.pz('steel', beam(pico, q, 0.6), 0x59636c));
    for (const q of [fin, pico]) L.push(this.pz('glow2', box(2.4, 2.4, 2.4, q.clone().add(v3(0, 4, 0))))); const g = e.clone().addScaledVector(u, B * (0.5 + this.r() * 0.4)), l = 30 + this.r() * H * 0.4; L.push(this.pz('steel', beam(g, g.clone().add(v3(0, -l, 0)), 0.5), 0x59636c), this.pz('metal_painted', box(9, 9, 26, g.clone().add(v3(0, -l - 5, 0))), COLORES[Math.floor(this.r() * 6)]!, 5, 3));
    for (const k of [0.3, 0.75]) { const q = e.clone().addScaledVector(u, B * k).add(v3(0, -5, 0)); L.push(this.pz('fuego', box(5, 1.4, 5, q))); this.foco(q, v3(u.x * 0.15, -1, u.z * 0.15), 120, 34, this.r() < 0.7 ? [1, 0.74, 0.42] : [0.6, 0.85, 1.1]); } return L;
  }
  /** Barco en grada: casco de verdad a medio forrar, con las cuadernas al aire en la popa y soldadores por todas partes. −z es la proa. */
  casco(M: M4, Lar: number, B: number, H: number, tint: number, con: number, colgado = false): THREE.Mesh | null {
    const N = 40, K = 9, P: number[] = [], U: number[] = [], f = (i: number, k: number) => { const t = i / N, z = (t - 0.5) * Lar, pro = Math.min(1, t / 0.34), pop = Math.min(1, (1 - t) / 0.14), y = k / K, w = (B / 2) * Math.pow(Math.sin(pro * Math.PI / 2), 0.75 + (1 - y) * 0.9) * (0.72 + 0.28 * pop) * Math.pow(Math.min(1, y * 1.7 + 0.12), 0.5) * (1 + (1 - pro) * y * 0.25); return v3(w, y * H * (1 + (1 - pro) * 0.22), z - (1 - pro) * y * Lar * 0.06); };
    for (let i = 0; i < N * 0.72; i++) for (let k = 0; k < K; k++) { if (i > N * 0.5 && k > 3 + ((i * 7 + k * 3) % 5)) continue; for (const d of [-1, 1]) { const q = [f(i, k), f(i + 1, k), f(i + 1, k + 1), f(i, k + 1)].map((e) => v3(e.x * d, e.y, e.z)); for (const j of d > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { P.push(q[j]!.x, q[j]!.y, q[j]!.z); U.push(0, 0); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const L = [this.pz('metal_plate', g, tint, 14, 10)];
    for (let i = 14; i <= N; i += 1) for (const d of [-1, 1]) for (let k = 0; k < K; k += 2) { const a = f(i, k), b = f(i, Math.min(K, k + 2)); a.x *= d * 0.985; b.x *= d * 0.985; L.push(this.pz('rust', beam(a, b, 1.6, 2.4), 0x9a6248)); }
    for (const y of [0.3, 0.55, 0.8]) L.push(this.pz('metal_plate', box(B * 0.9, 1.6, Lar * 0.5, v3(0, H * y, Lar * 0.2)), 0x59636c, 10)); L.push(this.pz('metal_painted', box(B * 0.72, 2, Lar * 0.42, v3(0, H * 0.99, -Lar * 0.12)), 0x3c5a50, 8));
    for (let i = 0; i < 14; i++) { const t = 0.1 + this.r() * 0.85, d = this.r() < 0.5 ? -1 : 1, q = f(Math.round(t * N), 2 + Math.floor(this.r() * 7)); this.soldan.push(v3(q.x * d * 1.04, q.y, q.z).applyMatrix4(M)); }
    if (colgado) { for (const z of [-0.3, 0.05, 0.4]) for (const d of [-1, 1]) L.push(this.pz('steel', beam(v3(d * B * 0.42, H * 0.95, z * Lar), v3(d * B * 0.3, H + 150, z * Lar), 1.2), 0x9aa6ae), this.pz('metal_painted', box(5, 7, 7, v3(d * B * 0.42, H * 0.95, z * Lar)), AMARILLO)); for (let i = 1; i < 9; i++) L.push(this.pz('fuego', box(1.6, 0.5, 3, v3(0, -0.4, (i / 9 - 0.4) * Lar)))); for (let i = 5; i < N; i += 3) for (const k of [3, 6]) for (const d of [-1, 1]) { const q = f(i, k); L.push(this.pz('glow2', box(0.8, 0.8, 2.2, v3(q.x * d * 1.03, q.y, q.z)))); } return this.v.gigante(L, M, { sombra: false, poda: false }); }
    for (let i = 0; i < 7; i++) { const z = (i / 6 - 0.5) * Lar * 0.92; for (const d of [-1, 1]) { const x = d * (B / 2 + 11); L.push(...this.celosia(v3(x, -4, z), v3(x, H * 1.12, z), 6, 12, 0x8c9298, 0.7), this.pz('fuego', box(5, 1.6, 5, v3(x, H * 1.12, z)))); if (i % 2) this.foco(v3(x, H * 1.1, z).applyMatrix4(M), v3(-d, -0.9, 0).transformDirection(M), 80, 26); } }
    for (const q of L) q.g.applyMatrix4(M); return this.monta(L, v3().setFromMatrixPosition(M), { con, poda: true });
  }
  /** La proa del barco en obras, colgada de las grúas sobre el dique: baja de 67 a 44 m mientras llega la nave, y de ahí no pasa: el salto desde el piso alto pasa por debajo. */
  proa() {
    let alto = -1e9; const s = PROA.s, cen = this.en(s, this.v.hy(s)), inv = cen.clone().invert(); for (let k = -70; k <= 70; k += 10) alto = Math.max(alto, this.p(s + k).applyMatrix4(inv).y); const M = cen.clone().multiply(T(0, alto + 44, 0)), m = this.casco(M, 120, 34, 30, 0xe06a48, 0, true)!, D = new THREE.Matrix4(); m.frustumCulled = false; m.name = 'proa'; this.v.vis.push({ m, s0: s - 60, s1: s + 90 }); let ult = -1;
    this.mueve.push((S) => { const t = Math.max(0, Math.min(1, (S - PROA.a) / (PROA.z - PROA.a))), y = 23 * (1 - t * t * (3 - 2 * t)); if (y === ult) return; ult = y; m.matrix.copy(M).multiply(D.makeTranslation(0, y, 0)); m.matrixWorldNeedsUpdate = true; });
  }

  /** Contenedores en vaivén: el suelo lo dibuja la pista; aquí, la caja que lleva debajo, sus cables y el pórtico del que cuelga. */
  vaiven() {
    const v = this.v, B = v.lv.blocks.filter((b) => b.motion && b.role === 'floor'), fijos: Pieza[] = [], vistos: number[] = [];
    B.forEach((b, i) => {
      const s = (b.s0 + b.s1) / 2, M = this.en(s, b.y0, (b.x0 + b.x1) / 2), w = b.x1 - b.x0, l = b.s1 - b.s0, alt = 74, L: Pieza[] = this.contenedor(w + 0.6, 8.4, l, COLORES[(i * 5 + 1) % 6]!, v3(0, -5.8, 0));
      for (const x of [-1, 1]) for (const z of [-1, 1]) { const q = v3(x * (w / 2 + 0.9), -1.4, z * (l / 2 - 5)); L.push(this.pz('steel', beam(q, v3(x * (w / 2 + 0.9), alt, z * (l / 2 - 12)), 0.26), 0x69747c), this.pz('metal_painted', box(1.6, 3, 3, q), AMARILLO), this.pz('glow2', box(0.8, 0.8, 0.8, q.clone().add(v3(0, 2.2, 0))))); }
      const m = v.gigante(L, M, { sombra: false, poda: false })!; m.frustumCulled = false; const D = new THREE.Matrix4(); this.v.vis.push({ m, s0: b.s0, s1: b.s1 + 60 });
      this.mueve.push((S, _g, t) => { if (S < b.s0 - 1100 || S > b.s1 + 80) return; const k = motionOffset(b.motion!, t, v.lv.bpm); b.motion!.axis === 'x' ? D.makeTranslation(k, 0, 0) : D.makeTranslation(0, k, 0); m.matrix.copy(M).multiply(D); m.matrixWorldNeedsUpdate = true; });
      if (!vistos.some((e) => Math.abs(e - s) < 60)) { vistos.push(s); const Q = v.marco(s), h = Q.elements[13]! - this.suelo, P: Pieza[] = []; for (const z of [-l / 2 + 12, l / 2 - 12]) { for (const x of [-1, 1]) P.push(...this.celosia(v3(x * 58, -h, z), v3(x * 40, 80, z), 6, 14, AMARILLO, 1.1)); P.push(...this.celosia(v3(-62, 84, z), v3(62, 84, z), 8, 12, AMARILLO, 1.1)); for (const x of [-30, 0, 30]) { const q = v3(x, 79, z); P.push(this.pz('fuego', box(5, 1.2, 3, q))); this.foco(q.clone().applyMatrix4(Q), v3(-x * 0.012, -1, 0).transformDirection(Q), 74, 17); } } for (const q of P) q.g.applyMatrix4(Q); fijos.push(...P); }
    });
    this.monta(fijos, this.p(v.lv.length * 0.5), { poda: true });
  }

  /** La pluma: se sube por dentro de la celosía de una grúa y se baja por el otro brazo. */
  pluma() {
    const a = this.sec('La pluma') + 70, z = this.sec('El gancho') - 20, L: Pieza[] = [], N = Math.floor((z - a) / 18), W = 25, y0 = -13, y1 = 25, F = Array.from({ length: N + 1 }, (_, i) => { const M = this.en(a + i * 18, this.v.hy(a + i * 18)); return [[-W, y0], [W, y0], [W, y1], [-W, y1]].map(([x, y]) => v3(x, y, 0).applyMatrix4(M)); });
    for (let i = 0; i <= N; i++) { const q = F[i]!; for (const [k, j] of [[0, 1], [1, 2], [2, 3], [3, 0]] as const) L.push(this.pz('metal_painted', beam(q[k]!, q[j]!, 1.3), AMARILLO, 5)); if (i % 2) L.push(this.pz('glow', beam(q[3]!.clone().lerp(q[2]!, 0.3).add(v3(0, -1, 0)), q[3]!.clone().lerp(q[2]!, 0.7).add(v3(0, -1, 0)), 0.7))); if (!i) continue; const e = F[i - 1]!; for (let k = 0; k < 4; k++) L.push(this.pz('metal_painted', beam(e[k]!, q[k]!, 2.6), AMARILLO, 5)); const A = i % 2 ? e : q, B = i % 2 ? q : e; for (const [k, j] of [[0, 3], [1, 2], [3, 2], [0, 1]] as const) L.push(this.pz('metal_painted', beam(A[k]!, B[j]!, 1), 0xc08a18, 5)); }
    // la torre que la sostiene, en lo más alto, y las cargas que cuelgan debajo
    let alta = a, h = -1e9; for (let s = a; s < z; s += 10) { const y = this.p(s).y; if (y > h) { h = y; alta = s; } } const Q = this.v.marco(alta), H = h - this.suelo; for (const x of [-1, 1]) { const t = [...this.celosia(v3(x * 40, -H, 0), v3(x * 32, 120, 0), 12, 18, NARANJA, 1.8), this.pz('steel', beam(v3(x * 32, 118, 0), v3(x * 25, 20, -190), 1.1), 0x69747c), this.pz('steel', beam(v3(x * 32, 118, 0), v3(x * 25, 0, 200), 1.1), 0x69747c), this.pz('metal_painted', box(16, 16, 22, v3(x * 39, 14, 0)), NARANJA), this.pz('fuego', box(16.6, 6, 18, v3(x * 39, 16, 0)))]; for (const q of t) q.g.applyMatrix4(Q); L.push(...t); } { const t = this.celosia(v3(-36, 118, 0), v3(36, 118, 0), 9, 12, NARANJA, 1.4); for (const q of t) q.g.applyMatrix4(Q); L.push(...t); }
    for (let s = a + 60, i = 0; s < z - 60; s += 74, i++) { const M = this.v.marco(s, (i % 2 ? 1 : -1) * 17, -13), l = 24 + this.r() * 26, t = [this.pz('steel', beam(v3(0, 0, 0), v3(0, -l, 0), 0.6), 0x69747c), ...this.contenedor(10, 10, 32, COLORES[i % 6]!, v3(0, -l - 6, 0))]; for (const q of t) q.g.applyMatrix4(M); L.push(...t); }
    this.monta(L, this.p((a + z) / 2), { poda: true });
  }

  /** La grúa grande: gira sobre su torre con el contenedor debajo, y el contenedor va con la nave. */
  grua() {
    const v = this.v, cu = v.env.cu, S0 = this.sec('La grúa'), S1 = this.sec('El piso alto'), P0 = S0 + CAJA.medio, P1 = S1 - CAJA.medio, alt = v.lv.blocks.find((b) => b.propio && b.role === 'floor')!.y0, W = 19.6;
    const sua = (x: number, k = 9) => (x > 60 ? x : k * Math.log(1 + Math.exp(x / k))), caja = (s: number) => { const x = P0 + sua(s + CAJA.delante - P0); return P1 - sua(P1 - x); };
    // eje: a la derecha de la curva última. Hasta ahí la nave va derecha a la torre, con el brazo encima; luego la rodea
    const o = this.o; cu.at(S0 + 640, 0, alt, o as any, true); const R = 76, der = v3(o[3], 0, o[5]).normalize(), O = v3(o[0]!, 0, o[2]!).addScaledVector(der, R); let top = -1e9; for (let s = S0; s < S1; s += 20) top = Math.max(top, v3().setFromMatrixPosition(this.en(s, alt)).y); const YJ = top + 78, J: Pieza[] = [], TO: Pieza[] = [];
    // torre
    const pie = O.clone().setY(this.suelo), cab = O.clone().setY(YJ - 26); TO.push(...this.celosia(pie, cab, 38, 30, NARANJA, 4.4), ...this.celosia(pie, cab, 16, 26, 0x59636c, 2)); for (let y = this.suelo + 30, i = 0; y < YJ - 40; y += 34, i++) for (const d of [-1, 1]) { TO.push(this.pz('fuego', box(6, 2, 6, v3(O.x + d * 20, y, O.z + (i % 2 ? 20 : -20))))); } TO.push(this.pz('concrete', box(90, 24, 90, pie.clone().add(v3(0, 10, 0))), 0x7c8894, 12, 8)); this.monta(TO, O.clone().setY((this.suelo + YJ) / 2), { poda: true });
    // lo que gira: plato, cabina, brazo de 470 m, contrapeso y tirantes. +x es hacia la carga
    J.push(this.pz('metal_painted', new THREE.CylinderGeometry(36, 40, 16, 20).translate(0, -18, 0), NARANJA, 8), this.pz('fuego', new THREE.CylinderGeometry(36.6, 36.6, 4, 20).translate(0, -14, 0)), this.pz('metal_plate', box(70, 34, 44, v3(-10, 8, 0)), 0x8894a0, 10, 9), this.pz('fuego', box(12, 12, 45, v3(22, 8, 0))));
    for (const z of [-15, 15]) J.push(...this.celosia(v3(20, 6, z), v3(480, 6, z), 15, 24, AMARILLO, 2.2), ...this.celosia(v3(-20, 6, z), v3(-190, 6, z), 15, 24, AMARILLO, 2.2)); for (let x = 40; x < 480; x += 24) J.push(this.pz('metal_painted', beam(v3(x, 12, -15), v3(x, 12, 15), 1.8), AMARILLO)); for (let k = 0; k < 4; k++) J.push(this.pz('concrete', box(18, 46, 44, v3(-186 + k * 22, -12, 0)), 0x7c8894, 10, 6)); J.push(...this.celosia(v3(0, 10, 0), v3(0, 170, 0), 26, 26, NARANJA, 3)); for (const z of [-13, 13]) for (const x of [470, 330, 180, -180]) J.push(this.pz('steel', beam(v3(0, 168, z * 0.6), v3(x, 14, z), 2), 0x8c979e)); for (let x = 60; x < 480; x += 60) J.push(this.pz('fuego', box(9, 2.4, 9, v3(x, -4, x % 120 ? 15 : -15))));
    for (const q of [v3(480, 20, 0), v3(0, 174, 0), v3(-190, 20, 0)]) J.push(this.pz('glow2', box(6, 6, 6, q))); const M0 = new THREE.Matrix4().setPosition(O.x, YJ, O.z), brazo = v.gigante(J, M0, { sombra: false, poda: false })!; brazo.frustumCulled = false;
    // carro y cables (de altura uno, se estiran), y el contenedor con sus cuatro tirantes
    const CA: Pieza[] = [this.pz('metal_plate', box(26, 9, 46, v3(0, -4, 0)), NARANJA), this.pz('fuego', box(27, 2, 30, v3(0, -7, 0)))], carro = v.gigante(CA, M0, { sombra: false, poda: false })!, CB: Pieza[] = []; carro.frustumCulled = false; for (const x of [-7, 7]) for (const z of [-9, 9]) CB.push(this.pz('steel', box(1.1, 1, 1.1, v3(x, -0.5, z)), 0x8c979e)); const cable = v.gigante(CB, M0, { sombra: false, poda: false })!; cable.frustumCulled = false;
    const l = CAJA.medio * 2, HC = 16, C: Pieza[] = this.contenedor(W, HC, l, NARANJA, v3(0, -HC / 2 - 0.35, 0)); // techo: chapa nervada con el borde pintado y la raya que manda la vista
    C.push(this.pz('metal_painted', box(W, 0.5, l, v3(0, -0.27, 0)), 0xb8481a, 5, 3)); for (let z = -l / 2 + 2.2; z < l / 2 - 1; z += 1.9) C.push(this.pz('metal_painted', box(W - 1.6, 0.14, 0.8, v3(0, 0.02, z)), 0xe0682a, 5)); for (const z of [-1, 1]) { for (let k = 0; k < 10; k++) C.push(this.pz('metal_painted', box(W / 10, 0.3, 1.5, v3((k - 4.5) * W / 10, 0, z * (l / 2 - 0.75))), k % 2 ? 0x15181b : AMARILLO)); C.push(this.pz('fuego', box(W, 0.22, 0.2, v3(0, 0.05, z * (l / 2 + 0.05))))); } for (const d of [-1, 1]) { C.push(this.pz('metal_painted', box(1, 1.7, l, v3(d * 9.6, 0.45, 0)), AMARILLO), this.pz('glow', box(0.25, 0.22, l - 2, v3(d * 9.02, 1.05, 0)))); for (const z of [-1, 1]) { for (const y of [2.4, 3.9]) C.push(this.pz('steel', box(0.18, 0.18, 5, v3(d * 9.6, y, z * (l / 2 - 3))), 0x9aa6ae)); for (const e of [0.6, 5.4]) C.push(this.pz('metal_painted', box(0.45, 4, 0.45, v3(d * 9.6, 2.1, z * (l / 2 - e))), AMARILLO)); } /* barandilla, solo en las esquinas */ if (d > 0) for (const x of [-3, 3]) C.push(this.pz('glow2', box(0.16, 0.08, l - 8, v3(x, 0.05, 0)))); }
    for (const d of [-1, 1]) for (const z of [-1, 1]) { const q = v3(d * (W / 2 + 1.2), -2, z * (l / 2 - 4)), e = v3(d * 5, 33, z * 8); C.push(this.pz('metal_painted', box(3, 6, 6, q), AMARILLO), this.pz('steel', beam(q, e, 0.6), 0xb4c0c8), this.pz('fuego', box(1.3, 1.3, 1.3, q.clone().add(v3(0, 4, 0))))); } C.push(this.pz('metal_painted', box(16, 7, 24, v3(0, 36, 0)), AMARILLO, 5), this.pz('metal_painted', box(9, 9, 12, v3(0, 43, 0)), NARANJA, 5)); for (const d of [-1, 1]) for (const z of [-9, 0, 9]) C.push(this.pz('fuego', box(3.6, 1.2, 3.6, v3(d * 5, 32.2, z)))); for (const y of [34, 38]) C.push(this.pz('glow2', box(16.4, 0.6, 24.4, v3(0, y, 0))));
    const cont = v.gigante(C, this.en(P0, alt), { sombra: true, poda: false })!; cont.frustumCulled = false; cont.name = 'contenedor'; const u = v3(), g = v3(), K = new THREE.Matrix4(); let ult = -1;
    const pone = (s: number, _g = 0, t = 0) => { const c = caja(s); const bal = Math.min(1, Math.max(0, c - P0) / 60, Math.max(0, P1 - c) / 60); if (Math.abs(c - ult) < 1e-4 && !bal) return; ult = c; const M = this.en(c, alt); /* se balancea dos grados alrededor de la nave: solo el dibujo */ M.multiply(K.makeRotationZ(Math.sin(t * 1.25) * 0.035 * bal)).multiply(K.makeRotationX(Math.sin(t * 0.9 + 1) * 0.008 * bal)); cont.matrix.copy(M); g.set(0, 46, 0).applyMatrix4(M); u.set(g.x - O.x, 0, g.z - O.z); const d = u.length(), a = -Math.atan2(u.z, u.x); brazo.matrix.makeRotationY(a).setPosition(O.x, YJ, O.z); carro.matrix.makeRotationY(a).setPosition(O.x + u.x, YJ - 4, O.z + u.z); void d; cable.matrix.makeRotationY(a).setPosition(g.x, YJ - 10, g.z).multiply(K.makeScale(1, YJ - 10 - g.y, 1)); for (const q of [cont, brazo, carro, cable]) q.matrixWorldNeedsUpdate = true; }; pone(0); this.mueve.push(pone);
    // el tirón: la grúa engancha, salta la nieve del techo y chirría; al soltar en el piso alto, golpe seco
    const PX = this.q.polvo, e = v3(), h = v3(), NIEVE = new THREE.Color(1.5, 1.8, 2.2), CHISPA = new THREE.Color(12, 5.4, 1.5), D0 = P0 - CAJA.delante; let antes = -1, sueno = 0, pol = 0;
    const esquinas = (n: number, col: THREE.Color, chispa: boolean) => { for (const d of [-1, 1]) for (const z of [-0.8, -0.2]) { e.set(d * (W / 2 + 1), chispa ? 0 : -1, z * l * 0.5).applyMatrix4(cont.matrix); h.set(d * 6, chispa ? 14 : -3, 0); PX.P.emit({ p: e, n, v: h, vel: chispa ? 16 : 4, spread: 1, color: col, alpha: chispa ? 0 : 0.55, size: chispa ? 0.3 : 1.7, life: chispa ? 0.8 : 1.6, grav: chispa ? 30 : 12, drag: chispa ? 0.3 : 0.8 }); } };
    this.mueve.push((s, _g, t) => {
      const pasa = (m: number) => antes >= 0 && s - antes < 40 && antes < m && s >= m;
      if (pasa(D0 - 70)) this.q.suena('bocina', 0.2, 60);
      if (pasa(D0 - 90)) this.q.suena('grieta', 0.4, 20); if (pasa(D0)) { this.q.suena('rompeHielo', 0, 6); this.q.suena('ram', 0, 6); this.q.suena('crujido', 0, 20); this.q.tiembla(1.3); this.q.empuja(4); esquinas(60, CHISPA, true); esquinas(90, NIEVE, false); }
      if (s > D0 && s < P1) { if (Math.abs(t - pol) > 0.05 && s < D0 + 260) { pol = t; esquinas(5, NIEVE, false); } if (Math.abs(t - sueno) > 1.7) { sueno = t; this.q.suena('crujido', Math.sin(t * 2.3) * 0.8, 40); this.q.tiembla(0.18); } }
      if (pasa(P1 - CAJA.delante)) { this.q.suena('boom', 0, 45); this.q.suena('ram', 0, 8); this.q.tiembla(1.4); this.q.empuja(3); esquinas(80, CHISPA, true); }
      antes = s;
    });
    // lo que cuelga en el camino: contenedores que se esquivan y vigas que se saltan
    const X: Pieza[] = []; for (const b of v.lv.blocks.filter((q: Block) => q.propio && q.role === 'wall' && q.s1 - q.s0 < 40)) { const s = (b.s0 + b.s1) / 2, M = this.en(s, b.y0, (b.x0 + b.x1) / 2), w = b.x1 - b.x0, t: Pieza[] = [], lar = b.s1 - b.s0, z0 = lar / 2 + 0.15; if (b.th > 5) { t.push(...this.contenedor(w, b.th, lar, COLORES[b.id % 3 ? 4 : 0]!, v3(0, -b.th / 2, 0))); for (let k = 0; k < w / 6; k++) t.push(this.pz('fuego', box(3.6, 1, 0.3, v3(-w / 2 + 3 + k * 6, -b.th + 1.3, z0)))); t.push(this.pz('fuego', box(w, 0.45, 0.3, v3(0, -0.5, z0))), this.pz('fuego', box(w, 1, 0.3, v3(0, -b.th + 0.5, z0)))); this.foco(v3(0, -b.th + 1, 0).applyMatrix4(M), v3(0, -1, 0), 26, 7); } else t.push(this.pz('metal_painted', box(w + 6, b.th, lar, v3(0, -b.th / 2, 0)), AMARILLO), this.pz('fuego', box(w + 6, 0.35, 0.3, v3(0, -0.25, z0))), this.pz('fuego', box(w + 6, 0.35, 0.3, v3(0, -b.th + 0.3, z0)))); for (const x of [-1, 1]) t.push(this.pz('steel', beam(v3(x * (w / 2 - 1), 0, 0), v3(x * (w / 2 - 1), 130, 0), 0.5), 0x9aa6ae)); for (const q of t) q.g.applyMatrix4(M); X.push(...t); } this.monta(X, this.p((S0 + S1) / 2), { poda: false });
  }

  /** El dique seco: dos muros escalonados con luces en cada grada, y la compuerta al fondo. */
  dique() {
    const v = this.v, a = this.sec('El dique seco') + 60, z = v.lv.length + 240, L: Pieza[] = []; for (let s = a; s < z; s += 40) { const M = v.marco(Math.min(s, v.lv.length + 200), 0, 0, s > v.lv.length + 200 ? v.lv.length + 200 - s : 0), t: Pieza[] = []; for (const d of [-1, 1]) for (let k = 0; k < 5; k++) { const x = d * (48 + k * 11), y = -46 + k * 23; t.push(this.pz('concrete', box(14, 23.5, 41.5, v3(x + d * 5, y, 0)), 0x7c8c98, 10, 8), this.pz('snow', box(9, 0.8, 41.5, v3(x + d * 0.5, y + 12, 0)), 0xb8ccdc, 6)); if (k < 4) t.push(this.pz((k + Math.round(s / 40)) % 3 ? 'fuego' : 'glow', box(0.6, 1.2, 9, v3(x - d * 2.2, y + 5, 0)))); } if (Math.round((s - a) / 40) % 4 === 1) for (const d of [-1, 1]) { t.push(...this.celosia(v3(d * 60, 0, 0), v3(d * 60, 84, 0), 4, 10, 0x8c9298, 0.7), this.pz('fuego', box(9, 5, 2.4, v3(d * 58, 84, 0)))); this.foco(v3(d * 58, 84, 0).applyMatrix4(M), v3(-d * 0.62, -1, 0).transformDirection(M), 120, 30, [0.8, 0.95, 1.1]); } for (const q of t) q.g.applyMatrix4(M); L.push(...t); } this.monta(L, this.p((a + v.lv.length) / 2), { poda: true });
  }

  /** Conos de luz de los focos: aire con nieve dentro. Un solo dibujo. */
  conos() {
    const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], n = 12; for (const f of this.luces) { const e = Math.abs(f.d.y) > 0.9 ? v3(1, 0, 0) : UP, a = v3().crossVectors(f.d, e).normalize(), b = v3().crossVectors(f.d, a), k = P.length / 3; for (const t of [0, 1]) for (let i = 0; i <= n; i++) { const w = (i / n) * TAU, r = t ? f.r : 1.6, p = f.p.clone().addScaledVector(f.d, t * f.l).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r); P.push(p.x, p.y, p.z); U.push(i / n, t); C.push(...f.c); } for (let i = 0; i < n; i++) I.push(k + i, k + i + n + 1, k + i + 1, k + i + 1, k + i + n + 1, k + i + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    this.aditivo('conos', g, () => { const d: V = positionWorld.sub(cameraPosition), l: V = length(d).toVar(), t: V = uv().y, nieve: V = mx_noise_float(positionWorld.mul(0.09).add(vec3(0, time.mul(0.7), 0))).mul(0.5).add(0.5), fr: V = pow(abs(dot(normalize((TSL as any).normalWorldGeometry), normalize(d))), 1.6); return varying(attribute('aCol', 'vec3')).mul(fr).mul(t.oneMinus().pow(1.5)).mul(nieve.mul(0.8).add(0.5)).mul(exp(l.mul(uFogD).mul(-0.7))).mul(smoothstep(4, 40, l)).mul(0.3); });
  }
  /** Soldaduras: una estrella que parpadea a rachas y la lluvia de chispas que cae de ella. Todo en el sombreador. */
  soldaduras() {
    const P: number[] = [], Q: number[] = [], K: number[] = [], I: number[] = [], r = this.r; this.soldan.forEach((p, w) => { for (let j = 0; j < 23; j++) { const k = P.length / 3, f = r() * 90; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p.x, p.y, p.z); Q.push(x!, y!); K.push(w * 1.37, j ? r() + 0.01 : 0, (r() * 0 + f), j); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } }); if (!I.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map(() => 0.577), 3));
    const k: V = attribute('aK', 'vec4'), q: V = uv(), racha: V = step(0.35, fract(sin(floor(time.mul(0.6).add(k.x)).mul(12.9898).add(k.x.mul(7.1))).mul(43758.5453))), chispa: V = step(0.5, k.w), viva: V = fract(time.mul(0.9).add(k.z)).toVar();
    const der: V = vec3((TSL as any).cameraWorldMatrix[0].xyz), arr: V = vec3((TSL as any).cameraWorldMatrix[1].xyz), a: V = k.z.mul(6.283), vel: V = vec3((TSL as any).cos(a).mul(9), fract(k.z.mul(7.7)).mul(9), sin(a).mul(9)), cae: V = vel.mul(viva).mul(1.5).add(vec3(0, viva.mul(viva).mul(-34), 0)), tam: V = mix(float(13), float(0.34).mul(viva.oneMinus().mul(0.7).add(0.3)), chispa);
    this.aditivo('soldar', g, () => { const e: V = varying(q), ch: V = varying(chispa), rr: V = length(e), est: V = exp(rr.mul(-9)).mul(1.6).add(exp(abs(e.x.mul(e.y)).mul(-260)).mul(smoothstep(1, 0.1, rr)).mul(0.5)), tit: V = fract(sin(floor(time.mul(24)).add(varying(k.x))).mul(4375.85)).mul(0.8).add(0.3), l: V = length(positionWorld.sub(cameraPosition)); return mix(vec3(0.6, 0.85, 1.3).mul(est).mul(tit).mul(5), vec3(3.4, 1.7, 0.55).mul(smoothstep(1, 0.2, rr)).mul(varying(viva).oneMinus()).mul(1.6), ch).mul(varying(racha)).mul(exp(l.mul(uFogD).mul(-0.6))); }, (TSL as any).positionGeometry.add(cae.mul(chispa)).add(der.mul(q.x.mul(tam))).add(arr.mul(q.y.mul(tam))));
  }
  private aditivo(n: string, g: THREE.BufferGeometry, f: () => V, pos?: V) { const c = (this.v.env as any).mats.cache as Map<string, THREE.Material>; let m = c.get('w2l2|' + n); if (!m) { const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); q.fog = false; q.colorNode = f(); if (pos) q.positionNode = pos; q.name = 'w2l2|' + n; m = q; c.set('w2l2|' + n, m); } const q = new THREE.Mesh(g, m); q.name = n; q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = 3; this.v.root.add(q); }
}

const monta: Propio = (t, q) => {
  const a = new Astillero(t, q), piso = a.suelo, L = t.lv.length; a.tierra(); a.vaiven(); a.pluma(); a.grua(); a.dique(); a.proa();
  // barcos en grada: uno junto a la bajada, otro bajo el piso alto y otro cerrando el fondo
  const barco = (s: number, x: number, giro: number, Lar: number, B: number, H: number, c: number, con: number) => { const M = t.marco(s, x, 0, 0, giro); M.elements[13] = piso + 6; a.casco(M, Lar, B, H, c, con); };
  barco(a.sec('La grada') + 330, -175, 0.12, 520, 120, 150, 0x8a3a2c, 1); barco(a.sec('Turno de noche') + 520, 190, -0.2, 420, 100, 120, 0x40586c, 1); barco(a.sec('El piso alto') + 330, 190, 0.1, 520, 120, 170, 0x4a6a5c, 2); barco(a.sec('Cargas cruzadas') + 420, 210, 0.3, 460, 110, 140, 0x40586c, 2); barco(L + 200, 0, Math.PI, 420, 130, 190, 0x8a3a2c, 3);
  a.muelles(); for (let i = 0; i < 26; i++) { const s = 200 + (i * (L - 300)) / 26, d = i % 2 ? 1 : -1; a.soldan.push(a.p(s, d * (30 + a.r() * 40), a.r() * 40 - 18)); } a.conos(); a.soldaduras();
  return { mueve: (s, seg) => { const e = q.estado(), tt = e ? e.t : seg; for (const f of a.mueve) f(s, seg, tt); } };
};
export default monta;
