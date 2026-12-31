// La Boca: un llano de sal al ocaso. La máquina adelanta a la nave por encima, se posa delante con la pista dentro, abre la boca y se la traga; al otro lado del tubo, su estómago.
// Todo se coloca leyendo la curva, en coordenadas de pista. Lo que se mueve depende del metro de la nave, y los dientes, del reloj de la simulación.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from '../render/shared.ts';
import { uBrasa, uCanto, uFondo, uHorno } from '../render/mundos/garganta.ts';
import type { Taller } from '../render/caida.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { beam, box, prep, trunk, v3, type Part } from '../render/mega.ts';
import { fauces, marfil, sombrea } from './w11l1-fauces.ts';
import { BOCA as B } from '../levels/nuevos/w11l1.ts';
import { motionOffset } from '../sim/sim.ts';
import { RADIO, cierre } from '../sim/tubo.ts';
import type { Block } from '../sim/types.ts';
type P3 = THREE.Vector3; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number };
const { attribute, smoothstep, uv, vec3 } = TSL as any;
const UP = v3(0, 1, 0), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mz = (a: number, b: number, k: number) => a + (b - a) * k;
const CARNE = 0xb4443c, ENCIA = 0x7c2a2c, MARFIL = 0xd6d2c8, CHAPA = 0x8a7468, NEGRO = 0x4a4440;

export const sitio: Sitio = {
  cielo: 9, sin: ['vistas', 'mega', 'siembra'],
  look: {
    sun: [-0.34, 0.15, 0.93], sunCol: 0xff8a48, sunI: 13, skyGain: 0.3, envGain: 0.3, zenith: 0x3a2050, fog: 0x8a5460, fogSun: 0xffa468, fogD: 0.0005, fogH: 0, weather: 'dust', wet: 0.25, key: 0.15, eye: [0.7, 1.4], shadow: [0.94, 0.94, 1.12], light: [1.08, 1, 0.92],
    acts: [{ at: 0 }, { at: 0.16 }, { at: 0.24, sunI: 11, fog: 0x7a4048 }, { at: 0.4, sky: 0.3, sunI: 7, fog: 0x4c2428, fogD: 0.0008 }, { at: 0.46, sunI: 2.4, sky: 0.08, fog: 0x2c0e12, fogSun: 0xff4218, fogD: 0.0013, zenith: 0x1c060a, key: 0.12 }, { at: 0.94, sunI: 3, fog: 0x2c0e12, fogSun: 0xff4218, fogD: 0.0013, zenith: 0x1c060a, key: 0.12 }, { at: 1, sunI: 5, fog: 0x4c1c12, fogSun: 0xff6a28, fogD: 0.0009 }],
  },
};

class Boca {
  t: Taller; r = mulberry(1111); private o = new Float64Array(12); labio = B.labio + 330; fondo = B.tubo + 90; pie = v3(); C: P3; bisagra: P3; eje: P3; ir: P3;
  constructor(t: Taller) {
    this.t = t; this.C = this.p(this.labio, 0, 0); this.bisagra = this.p(this.fondo, 0, 30); const d = this.C.clone().sub(this.bisagra).setY(0).normalize(); this.eje = v3().crossVectors(d, UP).normalize(); this.ir = this.C.clone().sub(this.p(450)).setY(0).normalize();
  }
  /** Marco sin peralte del metro `s`: lado y avance llanos. */
  private marco(s: number) { this.t.env.cu.at(s, 0, this.t.hy(s), this.o as any, true); const o = this.o, f = v3(o[9], 0, o[11]).normalize(); return { p: v3(o[0], o[1], o[2]), f, d: v3().crossVectors(f, UP) }; }
  p(s: number, x = 0, y = 0) { const m = this.marco(s); return m.p.addScaledVector(m.d, x).addScaledVector(UP, y); }
  /** Pegado a la pista, con su peralte. */
  pe(s: number, x: number, y: number) { this.t.env.cu.at(s, x, this.t.hy(s) + y, this.o as any); return v3(this.o[0], this.o[1], this.o[2]); }
  pz(slot: string, g: THREE.BufferGeometry, tint = 0xffffff, tile = 9, panel = 0, flat = true): Pieza { return { slot, g: prep(g, this.r(), flat), tint, tile, panel }; }
  /** Tela por filas de puntos, mirando hacia la izquierda del avance de las filas; `vuelta`, hacia el otro lado. */
  tela(F: P3[][], vuelta = false) { const P: number[] = [], I: number[] = [], n = F[0]!.length; F.forEach((f, j) => f.forEach((q, i) => { P.push(q.x, q.y, q.z); if (i && j) { const a = j * n + i, q4 = [a - n - 1, a - n, a, a - 1]; vuelta ? I.push(q4[0]!, q4[1]!, q4[2]!, q4[0]!, q4[2]!, q4[3]!) : I.push(q4[0]!, q4[2]!, q4[1]!, q4[0]!, q4[3]!, q4[2]!); } })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
  /** De cero en los labios a uno en la garganta. */
  u(s: number) { return Math.max(0, Math.min(1, (s - this.labio) / (this.fondo - this.labio))); }
  W(s: number) { const u = this.u(s); return mz(118, 78, sm(0, 0.35, u)) - sm(0.62, 1, u) * 36; }
  H(s: number) { const u = this.u(s); return mz(150, 96, sm(0, 0.4, u)) - sm(0.62, 1, u) * 46; }
  /** Punto del paladar: `a`, de 0 (encía izquierda) a 1 (derecha). */
  arco(s: number, a: number, mas = 0) { const e = mz(168, 12, a) * Math.PI / 180, w = this.W(s) + mas, h = this.H(s) + mas; return this.p(s, Math.cos(e) * w, 26 + Math.sin(e) * (h - 26)); }
  junta(L: Pieza[], C: P3) { const M = new THREE.Matrix4().setPosition(C), I = M.clone().invert(); for (const q of L) q.g.applyMatrix4(I); const m = this.t.gigante(L, M, { sombra: false, poda: false })!; m.frustumCulled = false; m.userData.lejos = false; return m; }

  /** Un diente entre la encía y la punta. */
  diente(a: P3, b: P3, R: number): Pieza[] { const d = b.clone().sub(a); const H = d.length(), q = sombrea(this.pz('snow', marfil(H, R * 0.95, R * 1.1, this.r() * 40, 14, 14, 0.05), [0xd6d2c4, 0xbcb08c, 0xe0ded6][Math.floor(this.r() * 3)], 26, 0, false), (x, y, z) => mz(0.16, 1, sm(0, H * 0.6, y)) * (1 - 0.5 * sm(0.05, 0.4, fbm(x * 0.4, y * 0.08, z * 0.4, 3)))); q.g.applyMatrix4(new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, this.r() * 6)), v3(1, 1, 1))); return [q, this.pz('rust', trunk([a.clone().addScaledVector(d, -0.08), a.clone().addScaledVector(d, 0.1)], () => R * 1.3, 2, 9, 0.02, 1), NARANJA_OXIDO, 7)]; }

  /** Mandíbula de arriba: paladar con costillas, dientes, cara, faros y chimeneas. */
  arriba() {
    const L: Pieza[] = [], N = 18, S: number[] = []; for (let s = this.labio; s <= this.fondo; s += 26) S.push(s);
    const den = S.map((s, j) => Array.from({ length: N + 1 }, (_, i) => this.arco(s, i / N, fbm(j * 0.5, i * 0.4, 3, 3) * 7))), fue = S.map((s) => Array.from({ length: N + 1 }, (_, i) => this.arco(s, i / N, 26 + (i % 3 ? 0 : 5))));
    L.push(this.pz('coral', this.tela(den), ENCIA, 34, 0, false), this.pz('metal_plate', this.tela(fue, true), CHAPA, 22, 17, false));
    for (const e of [0, N]) L.push(this.pz('coral', this.tela(S.map((_, j) => [den[j]![e]!, fue[j]![e]!]), e === 0), CARNE, 14, 0, false));
    L.push(this.pz('rust', this.tela([den[0]!, fue[0]!], true), 0xffffff, 14, 0, false));
    // costillas de hierro con su luz: son las que dicen lo deprisa que se va
    for (let s = this.labio + 20, k = 0; s < this.fondo; s += 52, k++) { for (let i = 0; i < 12; i++) L.push(this.pz(k % 2 ? 'rust' : 'metal_plate', beam(this.arco(s, i / 12, -3), this.arco(s, (i + 1) / 12, -3), 5, 4), k % 2 ? 0xffffff : NEGRO, 8)); for (const a of [0.03, 0.5, 0.97]) L.push(this.pz('fuego', box(3.4, 1.6, 3.4, this.arco(s, a, -6)))); }
    // labio y cara
    for (let i = 0; i < 24; i++) L.push(this.pz('rust', beam(this.arco(this.labio - 6, i / 24, 12), this.arco(this.labio - 6, (i + 1) / 24, 12), 30, 26), 0xc89a80, 16));
    const cara = (x: number, y: number, z: number) => this.p(this.labio + z, x, y);
    for (const d of [-1, 1]) {
      L.push(this.pz('metal_plate', beam(cara(d * 96, 150, 10), cara(d * 18, 196, 10), 44, 60), CHAPA, 20, 15), this.pz('rust', beam(cara(d * 118, 96, 24), cara(d * 150, -30, 90), 34, 40), 0xffffff, 16));
      // ojos: los dos faros en rendija de la que te sigue por el retrovisor, bajo su ceja acorazada
      L.push(this.pz('metal_painted', beam(cara(d * 16, 168, -12), cara(d * 118, 206, 2), 58, 34), 0x7a1d12, 22, 16), this.pz('steel', beam(cara(d * 14, 181, -34), cara(d * 116, 217, -24), 15, 20), NEGRO, 10), this.pz('steel', beam(cara(d * 26, 155, -31), cara(d * 104, 182, -22), 7, 12), NEGRO, 10));
      L.push(this.pz('fuego', beam(cara(d * 27, 168, -31), cara(d * 98, 193, -23), 9, 6))); for (const [x, y] of [[126, 150], [138, 118]] as const) L.push(this.pz('steel', box(16, 16, 16, cara(d * x, y, -4)), NEGRO, 8), this.pz('glow', box(9, 9, 4, cara(d * x, y, -13))));
      for (let i = 0; i < 4; i++) { const a = cara(d * (30 + i * 19), 150 - i * 12, 70 + i * 30), b = a.clone().add(v3(0, 150 - i * 24, 0)); L.push(this.pz('metal_painted', trunk([a, b], () => 10 - i, 3, 12, 0.02, i), 0x9a5a48, 14, 11), this.pz('fuego', new THREE.CylinderGeometry(8 - i, 8 - i, 3, 12).translate(b.x, b.y, b.z))); }
    }
    for (const x of [-22, 0, 22]) L.push(this.pz('steel', beam(cara(x, 206, -8), cara(x * 1.4, 262, 60), 7), NEGRO, 9)); L.push(this.pz('metal_plate', beam(cara(-70, 218, 40), cara(70, 218, 40), 40, 70), CHAPA, 18, 13));
    // dientes de arriba: los de delante, colosales; entre unos y otros entra el sol
    for (const [i, a] of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].entries()) { const c = this.arco(this.labio + 6, a, 2), largo = [58, 44, 34, 40, 34, 44, 58][i]!; L.push(...this.diente(c, c.clone().add(v3(0, -largo, 0)), 9.5)); }
    for (let s = this.labio + 24, k = 0; s < this.fondo - 40; s += mz(34, 24, this.u(s)), k++) for (const d of [0, 1]) { const c = this.arco(s, d, 6), l = mz(62, 26, this.u(s)) * (k % 3 ? 0.8 : 1.15), h = this.p(s, 0, 0); L.push(...this.diente(c, c.clone().add(v3((h.x - c.x) * 0.06, -l, (h.z - c.z) * 0.06)), mz(9.5, 5.5, this.u(s)))); }
    // babas: hilos largos que cuelgan del paladar, siempre por encima de la nave
    for (let i = 0; i < 46; i++) { const s = mz(this.labio + 30, this.fondo - 120, this.r()), a = this.arco(s, 0.12 + this.r() * 0.76, 2), l = Math.min(14 + this.r() * 40, a.y - this.p(s).y - 34); if (l > 8) L.push(this.pz('ice', trunk([a, a.clone().add(v3(0, -l * 0.6, 0)), a.clone().add(v3(0, -l, 0))], (t) => 0.9 - t * 0.7 + (t > 0.9 ? 0.9 : 0), 6, 6, 0, 1), 0xffc8b8, 6, 0, false)); }
    return this.junta(L, this.bisagra);
  }

  /** Mandíbula de abajo: panza con luces y orugas, encía, lengua y la otra fila de dientes. */
  abajo() {
    const L: Pieza[] = [], S: number[] = [], N = 16; for (let s = this.labio; s <= this.fondo + 20; s += 26) S.push(s);
    const hondo = (x: number) => -44 + 34 * Math.pow(Math.abs(x), 2.4);
    L.push(this.pz('coral', this.tela(S.map((s, j) => Array.from({ length: N + 1 }, (_, i) => { const x = (i / N) * 2 - 1; return this.p(s, x * (this.W(s) + 16), hondo(x) + fbm(j * 0.6, i * 0.5, 8, 3) * 6); }))), ENCIA, 30, 0, false));
    L.push(this.pz('metal_plate', this.tela(S.map((s) => Array.from({ length: N + 1 }, (_, i) => { const e = (i / N) * Math.PI, w = this.W(s) + 30; return this.p(s, -Math.cos(e) * w, -12 - Math.sin(e) * mz(105, 80, this.u(s))); })), true), CHAPA, 24, 18, false));
    // la lengua va muy por debajo de la calzada: un hueco tiene que seguir pareciendo un hueco
    const LS = S.filter((s) => s > this.labio + 60 && s < this.fondo - 60); L.push(this.pz('coral', this.tela(LS.map((s, j) => Array.from({ length: 13 }, (_, i) => { const x = (i / 12) * 2 - 1; return this.pe(s, x * (30 + Math.sin(j * 0.7) * 3), -19 - Math.pow(Math.abs(x), 3) * 13 + (Math.abs(x) < 0.12 ? -3 : 0) + Math.sin(j * 1.3) * 1.6); }))), 0xd0584c, 16, 0, false));
    for (let s = this.labio + 10, k = 0; s < this.fondo - 60; s += mz(34, 24, this.u(s)), k++) for (const d of [-1, 1]) { const c = this.p(s, d * (this.W(s) + 1), -14), l = mz(54, 24, this.u(s)) * (k % 2 ? 0.75 : 1); L.push(...this.diente(c, c.clone().add(v3(0, l, 0)), mz(9, 5, this.u(s)))); }
    // incisivos de abajo, a los dos lados de la cuesta
    for (const [x, l] of [[-62, 62], [-42, 52], [-25, 40], [25, 40], [42, 52], [62, 62]] as const) { const c = this.p(this.labio + 4, x, -34); L.push(...this.diente(c, c.clone().add(v3(0, l, 0)), 8.5)); }
    for (let i = 0; i < 16; i++) L.push(this.pz('rust', beam(this.p(this.labio - 4, mz(-140, 140, i / 16), -26 - 22 * Math.sin((i / 16) * Math.PI)), this.p(this.labio - 4, mz(-140, 140, (i + 1) / 16), -26 - 22 * Math.sin(((i + 1) / 16) * Math.PI)), 26, 34), 0xc89a80, 16));
    // la panza, que es lo que se ve al pasar por encima: quilla, vigas, focos y orugas
    for (let s = this.labio + 20, k = 0; s < this.fondo; s += 60, k++) { const h = -14 - mz(105, 80, this.u(s)), w = this.W(s); for (const d of [-1, 1]) { L.push(this.pz('steel', beam(this.p(s, d * w * 0.95, -50), this.p(s, 0, h - 7), 9, 12), NEGRO, 10)); L.push(this.pz('glow', box(5, 3, 5, this.p(s, d * w * 0.5, h * 0.86 - 9))), this.pz('fuego', box(12, 2, 3, this.p(s + 30, d * w * 0.24, h - 6)))); if (k % 3 === 1) L.push(this.pz('rust', box(34, 40, 76, v3()).rotateY(Math.atan2(this.ir.x, this.ir.z)).translate(...(this.p(s, d * (w + 30), h + 6).toArray() as [number, number, number])), 0x9a8478, 14, 12)); } }
    L.push(this.pz('metal_plate', beam(this.p(this.labio, 0, -126), this.p(this.fondo, 0, -102), 26, 22), NEGRO, 14, 9));
    // el gaznate: tapa con un agujero por el que entra el tubo, y dientes a su alrededor
    { const s = this.fondo, c = this.p(s, 0, RADIO), d = this.p(s, 1, RADIO).sub(c), F = [27, 60, 150].map((R) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return c.clone().addScaledVector(d, Math.cos(a) * R).add(v3(0, Math.sin(a) * R * (R > 100 ? 0.8 : 1), 0)); })); L.push(this.pz('coral', this.tela(F), ENCIA, 20, 0, false));
      for (let i = 0; i < 32; i++) { const q = (i: number) => this.p(s - 3, Math.cos((i / 32) * 6.2832) * 50, RADIO + Math.sin((i / 32) * 6.2832) * 50); L.push(this.pz(i % 4 ? 'rust' : 'fuego', beam(q(i), q(i + 1), i % 4 ? 8 : 3), 0xffffff, 8)); } }
    // el gaznate: carne en anillos hasta donde el tubo ya se ha cerrado, para que por arriba no asome el cielo
    { const F: P3[][] = [], z = B.tubo + 400; for (let s = this.fondo - 6, j = 0; s <= z; s += 9, j++) { const c = this.p(s, 0, RADIO), d = this.p(s, 1, RADIO).sub(c), R = mz(62, 47, sm(this.fondo, z, s)) + (j % 5 === 0 ? -5 : j % 5 === 2 ? 3 : 0); F.push(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2, k = R + fbm(Math.cos(a) * 2, Math.sin(a) * 2, j * 0.4, 3) * 5; return c.clone().addScaledVector(d, Math.cos(a) * k).add(v3(0, Math.sin(a) * k, 0)); })); if (j % 10 === 5) for (let i = 0; i < 32; i++) if (i % 8 === 4) { const a = (i / 32) * Math.PI * 2; L.push(this.pz('fuego', box(3, 3, 3, c.clone().addScaledVector(d, Math.cos(a) * (R - 3)).add(v3(0, Math.sin(a) * (R - 3), 0))))); } } L.push(this.pz('coral', this.tela(F, true), CARNE, 18, 0, false)); }
    return this.junta(L, this.C);
  }

  /** El llano de sal, con lo que ha ido dejando a su paso. */
  llano() {
    let y = 1e9; for (let s = 0; s < B.tubo; s += 40) y = Math.min(y, this.p(s).y); this.pie = this.p(700).setY(y - 62); const L: Pieza[] = [], c = this.pie, r = this.r, n = 60, F: P3[][] = [];
    for (let j = 0; j <= n; j++) F.push(Array.from({ length: n + 1 }, (_, i) => { const k = (q: number) => { const e = (q / n) * 2 - 1; return Math.sign(e) * Math.pow(Math.abs(e), 1.7) * 5200; }, x = c.x + k(i), z = c.z + k(j), d = Math.hypot(k(i), k(j)); return v3(x, c.y + fbm(x * 0.004, z * 0.004, 2, 4) * 16 + sm(2600, 5000, d) * (160 + fbm(x * 0.0012, z * 0.0012, 5, 3) * 420), z); })); 
    // la sal tiene manchas y costras, y las orugas de la máquina han dejado dos roderas que llevan derecho a la boca
    { const g = this.pz('sand', this.tela(F), 0xfff2e6, 60, 0, false); sombrea(g, (x, _, z) => 0.5 + 0.62 * sm(-0.25, 0.3, fbm(x * 0.0045, z * 0.0045, 9, 4))); L.push(g); }
    for (const d of [-1, 1]) { const alto = (p: P3, h: number) => p.setY(c.y + fbm(p.x * 0.004, p.z * 0.004, 2, 4) * 16 + h), SS: number[] = []; for (let s = -120; s < this.labio + 40; s += 18) SS.push(s);
      L.push(this.pz('sand', this.tela(SS.map((s, j) => [[-40, -6], [-29, 7], [-23, 2.5], [23, 2.5], [29, 7], [40, -6]].map(([x, h]) => alto(this.p(s, d * 172 + x!), h! + (h! > 5 ? fbm(j * 0.7, d, 4, 2) * 5 : 0)))), true), 0x9a7466, 20, 0, false));
      for (let s = -110; s < this.labio + 30; s += 15) L.push(this.pz('sand', beam(alto(this.p(s, d * 172 - 22), 3), alto(this.p(s, d * 172 + 22), 3), 3, 5), 0x5c4038, 12, 0, false)); }
    // chatarra clavada en la sal: torres a medio comer, costillares y vigas, de más cerca a más lejos
    for (let i = 0; i < 46; i++) { const s = 60 + i * 36, d = i % 2 ? 1 : -1, x = d * mz(135, 480, Math.pow(r(), 1.4)), p = this.p(s, x).setY(c.y), giro = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.9)).setPosition(p), h = 40 + r() * 120, T: Pieza[] = [];
      if (i % 3 === 0) for (const q of (this.t as any).tower(h, 16 + r() * 14, r) as Part[]) T.push({ ...q, tile: 14, panel: 11 }); else if (i % 3 === 1) for (let k = 0; k < 6; k++) T.push(this.pz('rust', trunk([v3(-18, -10, k * 16), v3(-24, h * 0.35, k * 16), v3(-4, h * 0.62, k * 16)], (t) => 3.4 - t * 2, 7, 7, 0.05, k), 0xffffff, 9, 0, false), this.pz('rust', trunk([v3(18, -10, k * 16), v3(24, h * 0.35, k * 16), v3(4, h * 0.62, k * 16)], (t) => 3.4 - t * 2, 7, 7, 0.05, k), 0xffffff, 9, 0, false)); else for (let k = 0; k < 4; k++) T.push(this.pz('metal_painted', beam(v3(r() * 20, -14, r() * 20), v3(r() * 40 - 20, h * 0.6, r() * 40 - 20), 3 + r() * 3), [0xc87830, 0x708890, 0xa04838][k % 3], 8, 6));
      for (const q of T) q.g.applyMatrix4(giro); L.push(...T.filter((q) => !this.t.pisa(q.g, 34))); }
    this.junta(L, c); for (let s = 100; s < this.labio; s += 230) for (const d of [-1, 1]) this.t.bruma(this.p(s, d * (260 + r() * 300)).setY(c.y + 34), 900, 130, 0.5, [1.2, 0.9, 0.8]);
    for (const x of [-230, -80, 80, 230]) this.t.bruma(this.p(this.labio + 20, x).setY(c.y + 30), 420, 150, 0.7, [1.2, 0.85, 0.7]);
  }

  /** El estómago: caverna con todo lo que se ha tragado. */
  estomago() {
    const s = B.sale + 330, c = this.p(s, 0, 40), L: Pieza[] = [], r = this.r, F: P3[][] = [], R = 430; for (let j = 0; j <= 22; j++) F.push(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2, e = (j / 22 - 0.5) * Math.PI, k = R * (1 + fbm(Math.cos(a) * 2, Math.sin(a) * 2, e * 1.6 + 7, 4) * 0.35); return c.clone().add(v3(Math.cos(a) * Math.cos(e) * k, Math.sin(e) * k * 0.72, Math.sin(a) * Math.cos(e) * k)); }));
    L.push(this.pz('coral', this.tela(F, true), 0x9a3a34, 60, 0, false));
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832, q = (y: number, k: number) => c.clone().add(v3(Math.cos(a) * R * k, y, Math.sin(a) * R * k)); const costilla = this.pz('rust', trunk([q(-230, 0.62), q(-60, 0.93), q(120, 0.86), q(270, 0.42)], (t) => 13 - Math.abs(t - 0.4) * 10, 12, 8, 0.12, i), 0xc09080, 18, 0, false); if (!this.t.pisa(costilla.g, 22)) L.push(costilla); /* la que caía dentro del tubo llenaba la pantalla */ if (i % 2) L.push(this.pz('fuego', box(9, 9, 9, q(-40, 0.88)))); }
    for (let i = 0; i < 24; i++) { const a = r() * 6.2832, d = 90 + r() * 240, M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 1.1, r() * 6, (r() - 0.5) * 1.1)).setPosition(c.clone().add(v3(Math.cos(a) * d, -190, Math.sin(a) * d))), T = ((this.t as any).tower(110 + r() * 150, 24 + r() * 18, r) as Part[]).map((q) => ({ ...q, tile: 14, panel: 12 })); for (const q of T) q.g.applyMatrix4(M); L.push(...T.filter((q) => !this.t.pisa(q.g, 14))); }
    { const d = new THREE.CircleGeometry(R * 0.95, 40).rotateX(-Math.PI / 2).translate(c.x, c.y - 150, c.z); L.push(this.pz('fuego', d)); }
    this.junta(L, c);
  }
}
const NARANJA_OXIDO = 0xd08858;

const monta: Propio = (t, q) => {
  const M = new Boca(t), lv = t.lv, bpm = lv.bpm, arriba = M.arriba(), abajo = M.abajo(); M.llano(); M.estomago();
  // --- lo que muerde: un solo modelo de colmillo y otro de muela, repetidos
  const funde = (L: Pieza[], n: number, name: string) => { const m0 = t.gigante(L, new THREE.Matrix4(), { sombra: false, poda: false, ya: true })!; m0.removeFromParent(); const m = new THREE.InstancedMesh(m0.geometry, m0.material as THREE.Material, Math.max(1, n)); m.name = name; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return m; };
  const torno = (P: [number, number][], n = 10) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
  /** Le quita lo de torneado: estrías, mellas y manchas, sin salirse de su bulto. */
  const muele = (q: Pieza, y0: number, y1: number) => { const p = q.g.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 - 0.07 * Math.max(0, Math.sin(a * 6 + y * 0.12)) - 0.16 * Math.max(0, fbm(x * 0.5, y * 0.16, z * 0.5, 3)); p.setXYZ(i, x * k, y, z * k); } q.g.computeVertexNormals(); return sombrea(q, (x, y, z) => mz(1, 0.2, sm(y0, y1, y)) * (1 - 0.6 * sm(0.02, 0.35, fbm(x * 0.6, y * 0.08, z * 0.6 + 4, 3)))); };
  const col = funde([muele(M.pz('snow', torno([[0, 0], [1.1, 0.15], [1.9, 0.9], [2.5, 2.4], [2.8, 5], [2.95, 9], [3, 13], [3.1, 18], [3.2, 26], [3.4, 33], [3.5, 40]], 22), MARFIL, 20, 0, false), 6, 34), M.pz('steel', torno([[2.75, 5], [3.25, 5.2], [3.25, 6.6], [2.85, 6.8]]), 0xffffff, 5), M.pz('rust', torno([[3.4, 30], [4.3, 31], [4.5, 44], [2, 46], [2, 110]]), 0xffffff, 7)], 40, 'colmillos');
  const muela = funde([muele(M.pz('snow', torno([[3.5, -3], [3.45, 0], [3.3, 1.6], [2.9, 4], [2.4, 5.9], [1.8, 7.5], [0.9, 8.9], [0, 9.2]], 18), MARFIL, 14, 0, false), 6, -1), M.pz('rust', torno([[3.9, -4], [4, 0.6], [3.2, 1]]), 0xffffff, 5)], 100, 'muelas');
  const o = new Float64Array(12); interface D { b: Block; p: P3; u: P3; r: P3; f: P3; k: number; malla: THREE.InstancedMesh; i: number; m: number; e: number }
  const lista: D[] = []; let nc = 0, nm = 0;
  const llana = (b: Block, x: number, e: number) => { t.env.cu.at((b.s0 + b.s1) / 2, x, b.y0 - b.th, o, true); lista.push({ b, p: v3(o[0], o[1], o[2]), r: v3(o[3], o[4], o[5]), u: v3(o[6], o[7], o[8]), f: v3(o[9], o[10], o[11]), k: 1, malla: col, i: nc++, m: lista.length, e }); };
  for (const b of B.dientes) { const w = b.x1 - b.x0, n = Math.round(w / 6); for (let i = 0; i < n; i++) llana(b, b.x0 + (w * (i + 0.5)) / n, w / n / 6); }
  /** Marco de la pared del tubo en el ángulo `a`: hacia arriba es hacia el centro. */
  const pared = (s: number, a: number) => { t.env.cu.at(s, 0, RADIO, o, true); const c = v3(o[0], o[1], o[2]), R = v3(o[3], o[4], o[5]), U = v3(o[6], o[7], o[8]), f = v3(o[9], o[10], o[11]), n = R.clone().multiplyScalar(Math.sin(a)).addScaledVector(U, -Math.cos(a)); return { c, p: c.clone().addScaledVector(n, RADIO), u: n.clone().negate(), r: R.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a)), f }; };
  for (const b of B.muerde) { const q = pared((b.s0 + b.s1) / 2, (b.x0 + b.x1) / 2 / RADIO); lista.push({ b, ...q, k: 1, malla: muela, i: nm++, m: lista.length, e: 1 }); }
  for (const b of B.fijos) { t.env.cu.at((b.s0 + b.s1) / 2, 0, b.y0 - b.th, o, true); const q = new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!).multiply(new THREE.Matrix4().makeScale(0.95, 1.5, 1.2)); muela.setMatrixAt(nm++, q); }
  // la señal en el suelo: roja desde medio segundo antes de morder y mientras está cerrada
  const luz = new THREE.InstancedMesh(new THREE.PlaneGeometry(6, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), lista.length); luz.name = 'muerde'; luz.frustumCulled = false; luz.matrixAutoUpdate = false; const ROJO = new THREE.Color(3, 0.12, 0.05), VERDE = new THREE.Color(0.05, 0.5, 0.45), c = new THREE.Color();
  const P = v3(), X = v3(), Y = v3(), Z = v3(), A = new THREE.Matrix4(), E = new THREE.Matrix4();
  for (const d of lista) { const y = d.malla === col ? -d.b.y0 + d.b.th : 0; void y; X.copy(d.r); Y.copy(d.u); Z.copy(d.f).negate(); E.makeBasis(X.multiplyScalar(d.e), Y, Z).setPosition(d.p.clone().addScaledVector(d.u, (d.malla === col ? -(d.b.y0 - d.b.th - suelo(d.b)) : 0) + 0.14).addScaledVector(d.f, -7)); luz.setMatrixAt(d.m, E); luz.setColorAt(d.m, VERDE); }
  function suelo(b: Block) { let y = -1e9; for (const f of lv.blocks) if (f.role === 'floor' && f.s0 <= b.s0 + 5 && f.s1 >= b.s0) y = Math.max(y, f.y0); return y; }
  // --- la campanilla: una bola de carne y hierro que cuelga del otro lado del tubo
  const bolas = [...new Set(B.bola.map((b) => b.s0))].map((s0) => { const L = B.bola.filter((b) => b.s0 === s0), x = L.reduce((a, b) => a + (b.x0 + b.x1) / 2, 0) / L.length, q = pared(s0 + 4.5, 0); return { m: L[0]!.motion!, a: x / RADIO, ...q }; });
  const bola = funde([M.pz('coral', torno([[0, 0.1], [2.6, 0.3], [5, 1.5], [6.8, 3.6], [7.5, 6], [7, 8.6], [5, 11], [3, 13], [1.9, 15.5]], 26), 0xe0645a, 7, 0, false), M.pz('steel', torno([[6.9, 5], [7.9, 5.2], [7.9, 6.8], [6.9, 7]], 26), 0xffffff, 5), M.pz('fuego', torno([[7.88, 5.6], [8.05, 5.7], [8.05, 6.3], [7.88, 6.4]], 26))], 2, 'campanilla'), tallo = funde([M.pz('coral', torno([[1.7, 0], [1.4, 0.3], [1.6, 0.6], [2.6, 0.9], [4, 1]], 16), CARNE, 5, 0, false)], 2, 'tallo');
  // la garganta, que muerde a compás delante de la nave sin llegar nunca al hueco por el que pasa
  const NG = 14, aro = funde([muele(M.pz('snow', torno([[4.6, -4], [4.8, 0], [4.5, 4], [4, 8], [3.3, 12], [2.4, 15], [1.5, 17.6], [0.7, 19.1], [0, 19.4]], 18), MARFIL, 18, 0, false), 12, 0), M.pz('rust', torno([[5.6, -6], [5.8, 1], [4.6, 2]]), 0xffffff, 6)], NG * 3, 'garganta'), GA = [0, 1, 2].flatMap((j) => { const s = M.fondo - 14 + j * 74, c = M.p(s, 0, RADIO), d = M.p(s, 1, RADIO).sub(c); return Array.from({ length: NG }, (_, i) => { const a = ((i + j * 0.5) / NG) * Math.PI * 2 + 0.22, n = d.clone().multiplyScalar(Math.cos(a)).add(v3(0, Math.sin(a), 0)); return { c, u: n.clone().negate(), n, r: d.clone().multiplyScalar(-Math.sin(a)).add(v3(0, Math.cos(a), 0)), j, i }; }); });
  // por dónde viene la campanilla: media luna de suelo roja debajo, más viva en el lado hacia el que va
  const mediaLuna = (d: number) => { const p: number[] = [], w: number[] = [], ix: number[] = []; for (let i = 0; i <= 10; i++) for (const [j, z] of [[0, 34], [1, -5]] as const) { const a = (d * i * 0.9) / 10; p.push(Math.sin(a) * (RADIO - 0.25), -Math.cos(a) * (RADIO - 0.25), z); w.push(i / 10, j); if (i && j) { const k = i * 2 + 1; ix.push(k - 3, k - 2, k, k - 3, k, k - 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).fill(0.577), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(ix); return g; };
  const rojo = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); rojo.name = 'barrido'; rojo.forceSinglePass = true; { const w = uv(); (rojo as any).colorNode = vec3(2.6, 0.12, 0.04); (rojo as any).opacityNode = smoothstep(0.82, 0.95, w.x).mul(1.4).add(0.16).mul(smoothstep(0, 0.9, w.y)); }
  const barre = [-1, 1].map((d) => { const m = new THREE.InstancedMesh(mediaLuna(d), rojo, bolas.length); m.name = 'barrido'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.dentro = true; for (let i = 0; i < bolas.length; i++) m.setColorAt(i, VERDE); return m; });
  // El trago: el borde de las dos placas que vienen, en cian; el de la que se pisa se apaga
  const uAhora = shared(0), bp: number[] = [], bw: number[] = [], bi: number[] = [], cu = t.env.cu, pto = (s: number, x: number, y: number, k: number) => { cu.at(s, x, y, o); bp.push(o[0]!, o[1]!, o[2]!); bw.push(k); return bw.length - 1; }, tira4 = (a: number, e: number, v: number, u: number) => bi.push(a, e, v, a, v, u);
  const llano = cu.tubo; cu.tubo = (s) => cierre(lv, s); // el decorado se monta con la pista aún sin enrollar
  for (const b of B.gajos) { const y = b.y0 + 0.42, L = 18, W = 16; for (const [x, d] of [[b.x0, 1], [b.x1, -1]] as const) for (let i = 0, a = 0, e = 0; i <= L; i++) { const s = b.s0 + ((b.s1 - b.s0) * i) / L, u = pto(s, x - d * 0.3, y + 0.5, b.s0), v = pto(s, x + d * 0.2, y + 0.05, b.s0); if (i) tira4(a, e, v, u); a = u; e = v; }
    for (const [ds, y0, y1] of [[0, y, y], [-0.1, b.y0 + 0.5, b.y0 - 1.1]] as const) for (let i = 0, a = 0, e = 0; i <= W; i++) { const x = b.x0 + ((b.x1 - b.x0) * i) / W, u = pto(b.s0 + ds, x, y0, b.s0), v = pto(b.s0 + (ds ? ds : 1.5), x, y1, b.s0); if (i) tira4(a, e, v, u); a = u; e = v; } }
  cu.tubo = llano; const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gb.setAttribute('turno', new THREE.Float32BufferAttribute(bw, 1)); gb.setIndex(bi);
  const cian = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); cian.name = 'borde'; cian.forceSinglePass = true; { const d = attribute('turno', 'float').sub(uAhora), on = smoothstep(205, 175, d).mul(smoothstep(-45, 0, d)); (cian as any).colorNode = vec3(0.4, 2.7, 3.4).mul(on); (cian as any).opacityNode = on; }
  const bordes = new THREE.Mesh(gb, cian); bordes.name = 'bordes'; bordes.frustumCulled = false; bordes.renderOrder = 3; bordes.userData.dentro = true; t.root.add(bordes, ...barre);
  /** Una luz por sección: ámbar en Paredes, brasa que crece en El trago, verde ácido apagado en De lado a lado, y ámbar otra vez. */
  const LUZ = { ambar: [0.95, 0.42, 0.12, 0.2, 0.17, 0.34, 0.62], brasa: [1.25, 0.13, 0.04, 0.6, 0.07, 0.03, 1.5], verde: [0.42, 0.8, 0.08, 0.14, 0.32, 0.05, 0.6] }, tinta = [...LUZ.ambar], tinte = () => { uBrasa.value.set(tinta[0]!, tinta[1]!, tinta[2]!); uFondo.value.set(tinta[3]!, tinta[4]!, tinta[5]!); uHorno.value = tinta[6]!; };
  const G = [col, muela, luz, bola, tallo, aro]; for (const m of [muela, bola, tallo]) m.userData.dentro = true; luz.userData.dentro = true; t.root.add(...G); muela.count = nm; col.count = nc;
  const F = fauces(M, q, t.root, funde, pared, { at: B.come + 40, fondo: M.fondo, tubo: B.tubo, cierre: (s) => cierre(lv, s) }); q.remate({ at: B.come + 40, aviso: 340, dentro: 335, luz: 0.2, voz: 'metal', cristal: 'agua', cuanto: 0.6, tinte: [1.1, 0.82, 0.74], dentroLuz: 0.5, sacude: 1.2, foto: 0.3 });
  const vuelo = new THREE.Matrix4(), giro = new THREE.Matrix4(), C0 = new THREE.Matrix4().setPosition(M.C), B0 = new THREE.Matrix4().setPosition(M.bisagra); let fue = 0;
  return {
    mueve(s, _seg, _cam) {
      { const a = sm(B.trago - 60, B.lado - 250, s) * 0.6 + sm(B.trago - 60, B.trago + 60, s) * 0.4, v = sm(B.lado - 60, B.lado + 60, s), z = sm(B.lado + 760, B.lado + 860, s); for (let i = 0; i < 7; i++) tinta[i] = mz(mz(mz(LUZ.ambar[i]!, LUZ.brasa[i]!, a), LUZ.verde[i]!, v), LUZ.ambar[i]!, z); tinte(); uCanto.value = 1 - 0.65 * sm(B.trago, B.trago + 90, s) * (1 - v); uAhora.value = s; bordes.visible = s > B.trago - 200 && s < B.lado; }
      const st = q.estado(), T = st?.t ?? 0;
      // llega por detrás, pasa por encima, se deja caer delante y abre la boca; con la nave dentro, la cierra
      const lejos = (1 - sm(250, 880, s)) * 3700, alto = s > 985 ? 0 : 150 * (1 - Math.pow(Math.max(0, (s - 800) / 185), 2.2)); vuelo.makeTranslation(-M.ir.x * lejos, alto, -M.ir.z * lejos);
      const abre = (1 - sm(1000, 1340, s)) * 4.4 + sm(B.come - 260, B.come + 140, s) * 3; giro.makeRotationAxis(M.eje, (abre * Math.PI) / 180);
      abajo.matrix.multiplyMatrices(vuelo, C0); arriba.matrix.copy(vuelo).multiply(B0).multiply(giro); abajo.matrixWorldNeedsUpdate = arriba.matrixWorldNeedsUpdate = true; col.matrix.copy(vuelo); col.matrixWorldNeedsUpdate = true;
      const pasa = (m: number) => fue < m && s >= m && s - fue < 40; if (s > 330 && s < 900) q.tiembla(0.012); if (pasa(300)) q.suena('machine', 0, 60); if (pasa(520)) q.suena('bramido', 0, 40); if (pasa(985)) { q.suena('boom', 0, 60); q.suena('collapse', 0, 90); q.tiembla(1.3); q.empuja(-0.6); } if (pasa(1030)) q.suena('bramido', 0, 60); fue = s; F.mueve(s, T);
      for (const d of lista) { if (Math.abs(d.b.s0 - s) > 900) continue; const m = d.b.motion!, y = motionOffset(m, T, bpm); let p = ((T * bpm) / 60 / m.beats + m.phase) % 1; if (p < 0) p++; const cerca = p > 0.36 && p < 0.86;
        A.makeBasis(X.copy(d.r).multiplyScalar(d.e), Y.copy(d.u), Z.copy(d.f).negate()).setPosition(d.malla === col ? X.copy(d.p).addScaledVector(d.u, y + (p > 0.38 && p < 0.5 ? Math.sin(T * 90 + d.i) * 0.25 : 0)) : X.copy(d.p).addScaledVector(d.u, y - 10 + 0.6)); d.malla.setMatrixAt(d.i, A); luz.setColorAt(d.m, cerca ? c.copy(ROJO).multiplyScalar(p < 0.5 ? 0.45 + 0.55 * Math.sin(p * 220) ** 2 : 1) : VERDE); }
      col.instanceMatrix.needsUpdate = muela.instanceMatrix.needsUpdate = luz.instanceColor!.needsUpdate = true;
      if (s > B.lengua && s < B.tubo + 500) { GA.forEach((g, i) => { const p = ((T * bpm) / 60 / 2 + g.j * 0.33 + (g.i % 2) * 0.5) % 1, m = Math.max(0, Math.sin(p * Math.PI * 2)) ** 3, R = 53 - 5 * m - g.j; A.makeBasis(X.copy(g.r), Y.copy(g.u), Z.crossVectors(g.r, g.u)).setPosition(P.copy(g.c).addScaledVector(g.n, R)); aro.setMatrixAt(i, A); }); aro.instanceMatrix.needsUpdate = true; } aro.matrix.copy(vuelo); aro.matrixWorldNeedsUpdate = true;
      bolas.forEach((b, i) => { const a = b.a + motionOffset(b.m, T, bpm) / RADIO, n = X.copy(b.r).multiplyScalar(Math.sin(a)).addScaledVector(b.u, -Math.cos(a)), Q = b.c.clone().addScaledVector(n, RADIO), u = n.clone().negate(), r = v3().crossVectors(u, b.f); A.makeBasis(r, u, b.f.clone().negate()).setPosition(Q); for (const [k, m] of barre.entries()) { const va = motionOffset(b.m, T + 0.05, bpm) - motionOffset(b.m, T - 0.05, bpm), fu = Math.min(1, Math.abs(va)) * ((k ? 1 : -1) * va > 0 ? 1 : 0.25); m.setMatrixAt(i, E.makeBasis(r, u, b.f.clone().negate()).setPosition(b.c)); m.setColorAt(i, c.setScalar(0.25 + fu)); } A.scale(v3(1.42, 1.12, 1.15)); bola.setMatrixAt(i, A); const top = b.c.clone().addScaledVector(b.r, -Math.sin(b.a) * 17).addScaledVector(b.u, Math.cos(b.a) * 17), de = Q.clone().addScaledVector(u, 13), d = top.sub(de), l = d.length(); A.makeBasis(r, d, b.f.clone().negate()).setPosition(de).scale(v3(2, 1, 2)); void l; tallo.setMatrixAt(i, A); }); for (const m of barre) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true; bola.instanceMatrix.needsUpdate = tallo.instanceMatrix.needsUpdate = true;
    },
    tira() { F.tira(); for (let i = 0; i < 7; i++) tinta[i] = LUZ.ambar[i]!; tinte(); uCanto.value = 1; bordes.removeFromParent(); gb.dispose(); cian.dispose(); rojo.dispose(); for (const m of barre) { m.removeFromParent(); m.dispose(); m.geometry.dispose(); } for (const m of G) { m.dispose(); m.geometry.dispose(); } (luz.material as THREE.Material).dispose(); },
  };
};
export default monta;
