// El lomo del leviatán: el animal entero bajo la pista del mapa 1. Sube de las nubes por delante, sostiene cada placa con una apófisis de hueso, respira, aletea y se hunde cuando saltas a la meta.
// Todo se cuenta en coordenadas de pista (s, x, y) y se deja ya doblado con `Curve.at`; lo que vive va en el sombreador de vértices.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Curve } from '../track/curve.ts';
import type { Block, Level } from '../sim/types.ts';
import { motionOffset, topAt } from '../sim/sim.ts';
import type { Blasts } from '../fx/blast.ts';
import type { Cues } from '../fx/acts.ts';
import { Colossal } from './mega.ts';
import { uFogCol, uFogSun } from './environment.ts';
import { fbm, mulberry } from './geo.ts'; import { deGolpe, type Trozos } from './trozos.ts';
import { type Materials, SLOTS } from './materials.ts';
import { shared, sharedArray } from './shared.ts';
import type { WorldLook } from './worlds.ts';
const { abs, attribute, clamp, dot, float, floor, int, mix, mx_noise_float, normalView, normalWorld, normalize, positionGeometry, positionViewDirection, pow, sin, smoothstep, step, time, varying, vec3 } = TSL as any;
type V = any; type P = [number, number, number]; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mz = (a: number, b: number, t: number) => a + (b - a) * t;
const tramos = (K: [number, number][], x: number) => { if (x <= K[0]![0]) return K[0]![1]; for (let i = 1; i < K.length; i++) if (x <= K[i]![0]) return mz(K[i - 1]![1], K[i]![1], ss(K[i - 1]![0], K[i]![0], x)); return K[K.length - 1]![1]; };

/** De qué está hecha una pieza: `bat` es lo que aletea cada vértice en metros, `mec` cuánto sigue a la placa que sostiene (0 el cuerpo, 1 la placa) y `isla` a cuál de las que se mueven. */
interface Piel { slot: string | ((s: number, x: number, y: number) => string); tint?: THREE.ColorRepresentation; tile?: number; ao?: (i: number) => number; roce?: (i: number) => number; rnd?: number; bat?: (i: number) => number; mec?: (i: number) => number; isla?: number; cierra?: boolean; /** color de cada vértice, encima de `tint` */ tono?: (i: number) => THREE.Color }
const HUNDIDO = 175, PASO = 10;

export class Lomo extends Colossal {
  private cu: Curve; private lv: Level; private B: Blasts; private cue: Cues; /** quita de en medio a los enemigos que van entre dos metros */ private barre: (s0: number, s1: number) => void; private a: number; private b: number; private Y0: number; private q0: number; private o = new Float64Array(12);
  private T: { p: number[]; n: number[]; c: number[]; s: number[]; m: number[]; v: number[]; i: number[] }[] = []; private corte: number[] = []; private trozos: { m: THREE.Mesh; s0: number; s1: number }[] = [];
  private uFrente = shared(-9999); private uHunde = shared(0); /** 0 en reposo, 1 con las dos aletas de la cola en alto, a los lados de la última cresta; negativo, el golpe contra las nubes */ private uCola = shared(0); private uLado = shared(v3(1, 0, 0)); private uIslas = sharedArray(Array.from({ length: 8 }, () => new THREE.Vector4()), 'vec4'); private islas: Block[] = []; private e = -9999; private tm = 0; private tris = 0; private R = mulberry(4021);
  /** Camino del espinazo: recto bajo la pista y, al llegar al cuello, se aparta a la derecha y se levanta para que la cabeza asome junto a la calzada. */
  private cam: { s: number; x: number; y: number; g: number }[] = [];
  constructor(mats: Materials, look: WorldLook, lv: Level, cu: Curve, glb: THREE.Object3D, B: Blasts, cue: Cues, barre: (s0: number, s1: number) => void, aTrozos = false) {
    super(mats, look); this.lv = lv; this.cu = cu; this.B = B; this.cue = cue; this.barre = barre; [this.a, this.b] = lv.lomo!; this.Y0 = lv.blocks.find((b) => b.role === 'floor' && b.s0 >= this.a)!.y0; this.q0 = this.a - 320;
    const Q0 = this.a + 70; { const L: typeof this.cam = []; let s = Q0; for (let q = Q0; q >= this.q0 - 90; q--) { const t = (Q0 - q) / 270, d = t >= 1 ? 0 : (112 * 6 * t * (1 - t)) / 270, g = Math.atan(d); L.push({ s, x: 112 * ss(0, 1, t), y: 46 * ss(0.5, 1, t), g }); s -= Math.cos(g); } this.cam = L.reverse(); }
    for (let k = 0; k <= 5; k++) this.corte.push(mz(this.q0 - 60, this.b + 80, k / 5)); this.corte[0] = -1e9; this.corte[5] = 1e9; for (let k = 0; k < 5; k++) this.T.push({ p: [], n: [], c: [], s: [], m: [], v: [], i: [] });
    { const o = cu.at(this.b - 250, 0, 0, this.o, true); this.uLado.value.set(o[3], o[4], o[5]); }
    if (!aTrozos) deGolpe(this.monta(glb));
  }
  *monta(glb: THREE.Object3D): Trozos {
    yield* this.tronco(); yield* this.cabeza(glb); yield; this.apofisis(); yield; this.conchas(); yield; this.puas(); yield; yield* this.vida();
    const m = this.piel(); for (const [k, t] of this.T.entries()) { if (!t.i.length) continue; yield; const g = new THREE.BufferGeometry(); for (const [n, l, z] of [['position', t.p, 3], ['normal', t.n, 3], ['color', t.c, 4], ['aSlot', t.s, 4], ['aMore', t.m, 4], ['aVive', t.v, 4], ['uv', new Array(t.p.length / 3 * 2).fill(0), 2]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(l, z)); g.setIndex(t.i); g.computeBoundingSphere(); g.boundingSphere!.radius += HUNDIDO; const x = new THREE.Mesh(g, m); x.name = 'lomo'; x.receiveShadow = true; x.castShadow = true; x.userData.sh = true; x.matrixAutoUpdate = false; this.owned.push(g); this.root.add(x); this.trozos.push({ m: x, s0: Math.max(this.q0, this.corte[k]!), s1: Math.min(this.b + (k === 4 ? 145 : 80), this.corte[k + 1]!) }); this.tris += t.i.length / 3; } this.T = [];
    this.espuma(); this.root.visible = false; (this.root as any).userData.tris = this.tris;
  }
  /** Bolas por donde no puede ir decorado. */
  static estorba(lv: Level, cu: Curve) { const o = new Float64Array(12), L: { p: THREE.Vector3; r: number }[] = [], [a, b] = lv.lomo!, pon = (s: number, x: number, y: number, r: number) => { cu.at(s, x, y, o); L.push({ p: v3(o[0], o[1], o[2]), r }); }; for (let s = a; s < b + 60; s += 36) pon(s, 0, -40, 78); for (let s = a - 320; s < a - 40; s += 40) pon(s, 105, -10, 85); for (const [s, r] of ALETAS) for (const d of [-1, 1]) for (const k of [0.45, 0.85]) pon(a + s + r * 60 * k, d * (40 + r * 60 * k), -10, 34 * r); for (const d of [-1, 1]) for (const [s, x, y] of [[62, 45, 0], [98, 72, 25], [128, 86, 55]] as const) pon(b + s, d * x, y, 40); return L; }

  // --- medidas del animal, en metros desde el principio del lomo
  private W(q: number) { const e = q - this.a; return tramos([[-140, 43], [120, 42], [560, 46], [900, 40], [1240, 26], [1440, 17], [1640, 11], [1820, 7]], e) * (1 + 0.05 * Math.cos(((e - 30) / 160) * TAU)); }
  /** 1 en el centro de cada vértebra, 0 en el hueco. */
  private vert(q: number) { const e = q - this.a; return e < 0 || e > 1290 ? 0.5 : 0.5 + 0.5 * Math.cos(((e - 30) / 160) * TAU); }
  /** Contorno del cuerpo de abajo a abajo pasando por arriba: canal en el centro, quilla a cada lado y flanco que se mete en las nubes. */
  private contorno(q: number): [number, number][] {
    const w = this.W(q), k = Math.min(1, w / 40), h = this.vert(q), c = ss(-150, 60, q - this.a), L: [number, number][] = [[0, -17 - (1 - h) * 3.5], [0.24, -17.6 - (1 - h) * 3], [0.46, mz(-19, -15, c)], [0.66, mz(-21, -9.5 + h, c)], [0.8, mz(-25, -5 + h * 2, c)], [0.92, mz(-30, -9.5, c)], [1, -21], [1.05, -34], [1.02, -50], [0.86, -66], [0.58, -82], [0.28, -92], [0, -95]];
    return L.map(([x, y]) => [x * w, -17 + (y + 17) * k]);
  }
  private alto(q: number, x: number) { const L = this.contorno(q), a = Math.abs(x); for (let i = 1; i < 7; i++) if (a <= L[i]![0]) return mz(L[i - 1]![1], L[i]![1], (a - L[i - 1]![0]) / (L[i]![0] - L[i - 1]![0])); return L[6]![1]; }
  /** Del cuerpo (metro q, lado, alto) a coordenadas de pista. */
  private sitio(q: number, x: number, y: number): P { const u = q - (this.a + 70 - this.cam.length + 1); if (u >= this.cam.length - 1) return [q, x, y]; const i = Math.max(0, Math.floor(u)), c = this.cam[i]!, d = this.cam[i + 1]!, f = u - i, g = mz(c.g, d.g, f); return [mz(c.s, d.s, f) + Math.sin(g) * x, mz(c.x, d.x, f) + Math.cos(g) * x, mz(c.y, d.y, f) + y]; }

  // --- taller
  private pieza(L: P[], I: number[], o: Piel, qs?: number[]) {
    const N = L.length, w = new Float64Array(N * 3), n = new Float64Array(N * 3), t = this.o, tint = new THREE.Color(o.tint ?? 0xffffff), rnd = o.rnd ?? this.R(); let vol = 0; const C = [0, 0, 0];
    L.forEach(([s, x, y], i) => { this.cu.at(s, x, this.Y0 + y, t); for (let j = 0; j < 3; j++) { w[i * 3 + j] = t[j]!; C[j]! += t[j]! / N; } });
    const cara = (k: number) => { const [a, b, c] = [I[k]! * 3, I[k + 1]! * 3, I[k + 2]! * 3], ux = w[b]! - w[a]!, uy = w[b + 1]! - w[a + 1]!, uz = w[b + 2]! - w[a + 2]!, vx = w[c]! - w[a]!, vy = w[c + 1]! - w[a + 1]!, vz = w[c + 2]! - w[a + 2]!; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as P; };
    if (o.cierra) { for (let k = 0; k < I.length; k += 3) { const f = cara(k), a = I[k]! * 3; vol += f[0] * (w[a]! - C[0]!) + f[1] * (w[a + 1]! - C[1]!) + f[2] * (w[a + 2]! - C[2]!); } if (vol < 0) for (let k = 0; k < I.length; k += 3) { const a = I[k]!; I[k] = I[k + 1]!; I[k + 1] = a; } }
    for (let k = 0; k < I.length; k += 3) { const f = cara(k); for (let h = 0; h < 3; h++) for (let j = 0; j < 3; j++) n[I[k + h]! * 3 + j]! += f[j]!; }
    const M = new Map<number, number>(), fija = typeof o.slot === 'string' ? this.clase(o.slot) : null;
    for (let k = 0; k < I.length; k += 3) {
      const q = L[I[k]!]!, cl = fija ?? this.clase((o.slot as (s: number, x: number, y: number) => string)(...q)); let z = 0; while (q[0] >= this.corte[z + 1]!) z++; const T = this.T[z]!;
      for (let h = 0; h < 3; h++) { const i = I[k + h]!, key = (i * 24 + cl[0]!) * 8 + z; let v = M.get(key); if (v === undefined) { v = T.p.length / 3; M.set(key, v); const l = Math.hypot(n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!) || 1, me = o.mec?.(i) ?? 0;
        T.p.push(w[i * 3]!, w[i * 3 + 1]!, w[i * 3 + 2]!); T.n.push(n[i * 3]! / l, n[i * 3 + 1]! / l, n[i * 3 + 2]! / l); T.c.push(o.ao?.(i) ?? 1, o.roce?.(i) ?? 0.3, rnd, 1); T.s.push(cl[0]! % 20, o.tile ?? 14, cl[1]!, cl[2]!); { const c = o.tono?.(i) ?? tint; T.m.push(c.r, c.g, c.b, 0); } T.v.push(qs?.[i] ?? L[i]![0], L[i]![1], o.bat?.(i) ?? 0, (o.isla ?? 0) * 2 + Math.min(1, me)); } T.i.push(v); }
    }
  }
  private clase(slot: string): [number, number, number] { return slot === 'glow' ? [20, 0, 1] : [Math.max(0, SLOTS.indexOf(slot)), /metal|steel|brass|rust/.test(slot) ? 0.55 : 0, 0]; }
  /** Une filas de puntos; `vuelta` cierra cada fila sobre sí misma. */
  private malla(F: P[][], o: Piel, vuelta = false, qs?: number[]) { const m = F[0]!.length, I: number[] = []; for (let i = 1; i < F.length; i++) for (let j = 0; j < (vuelta ? m : m - 1); j++) { const k = (j + 1) % m, a = (i - 1) * m + j, b = (i - 1) * m + k, c = i * m + k, d = i * m + j; I.push(a, b, c, a, c, d); } this.pieza(F.flat(), I, { ...o, cierra: vuelta || o.cierra }, qs); }
  /** Hueso o rama: tubo entre puntos que acaba en punta. */
  private vara(L: P[], r: (t: number) => number, lados: number, o: Piel) { const F: P[][] = [], A: number[] = []; L.forEach((c, i) => { const a = L[Math.max(0, i - 1)]!, b = L[Math.min(L.length - 1, i + 1)]!, d = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = v3().crossVectors(d, Math.abs(d.x) > 0.8 ? v3(0, 1, 0) : v3(1, 0, 0)).normalize(), w = v3().crossVectors(d, u), R = r(i / (L.length - 1)), f: P[] = []; for (let j = 0; j < lados; j++) { const g = (j / lados) * TAU, cx = Math.cos(g) * R, cy = Math.sin(g) * R; f.push([c[0] + u.x * cx + w.x * cy, c[1] + u.y * cx + w.y * cy, c[2] + u.z * cx + w.z * cy]); A.push(i / (L.length - 1)); } F.push(f); }); this.malla(F, { ao: (i) => 0.55 + 0.45 * A[i]!, roce: (i) => 0.3 + 0.6 * A[i]!, ...o }, true); }
  private bola(c: P, r: number, o: Partial<Piel> = {}) { const g = new THREE.OctahedronGeometry(r, r < 0.95 ? 0 : 1).attributes.position!, L: P[] = [], I: number[] = []; for (let i = 0; i < g.count; i++) { L.push([c[0] + g.getZ(i), c[1] + g.getX(i), c[2] + g.getY(i)]); I.push(i); } this.pieza(L, I, { slot: 'glow', cierra: true, ...o }); }

  // --- piezas
  private *tronco(): Trozos {
    const F: P[][] = [], Q: number[] = [], fin = this.b + 50, nq = Math.ceil((fin - (this.q0 + 60)) / PASO), S = 3, ao: number[] = [], roce: number[] = []; let zona: number[] = [];
    for (let i = 0; i <= nq; i++) { yield; const q = mz(this.q0 + 60, fin, i / nq), C = this.contorno(q), f: P[] = []; zona = [];
      const media = (j: number, u: number): [number, number] => { const p = (k: number) => { const r = Math.abs(k), z = Math.min(12, r), a = C[r > 12 ? 24 - r : z]!; return [k < 0 || r > 12 ? -a[0] : a[0], a[1]] as [number, number]; }, [a, b, c, d] = [p(j - 1), p(j), p(j + 1), p(j + 2)] as const, h = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return [h(0), h(1)]; };
      const lado: [number, number, number][] = []; for (let j = 0; j < 12; j++) for (let u = 0; u < S; u++) { if (j >= 8 && u % 2) continue; const [x, y] = media(j, u / S); lado.push([x, y, j + u / S]); } lado.push([0, C[12]![1], 12]);
      const todo = [...lado.slice(1).reverse().map(([x, y, z]) => [-x, y, -z] as const), ...lado];
      for (const [x, y, z] of todo) { const az = Math.abs(z), k = Math.min(1, this.W(q) / 40), n = fbm(q * 0.03, x * 0.06 + 40, y * 0.05, 3), surco = az > 6 ? Math.abs(Math.sin(y * 0.55)) * 0.9 : 0, pliegue = Math.pow(Math.abs(Math.sin(q * 0.09 + n * 2)), 6) * 0.9 * (az < 6 ? 1 : 0.3), d = (n * 3.4 - pliegue + (az > 7 ? surco : 0)) * k, r = Math.hypot(x, 26) || 1; f.push(this.sitio(q, x + (x / r) * d, y + (az < 7 ? d * 0.8 : 0))); Q.push(q); zona.push(az); ao.push(Math.max(0.4, 1 - pliegue * 0.35 - (az < 2 ? 0.25 * (1 - az / 2) : 0) - surco * 0.2)); roce.push(0.25 + Math.max(0, n) * 0.9 + (az > 3 && az < 5 ? 0.35 : 0)); }
      F.push(f); }
    // qué piel lleva cada cuadro: negra y mojada arriba, placas de roca en la quilla, musgo a manchas y panza clara, como el que saltó
    yield; const m = F[0]!.length, L = F.flat(), tono: THREE.Color[] = [], sl = new Map<P, string>(); L.forEach((p, i) => { const z = zona[i % m]!, q = Q[i]!, n = fbm(q * 0.021, (i % m) * 0.13, 3, 3), h = fbm(q * 0.05 + 70, (i % m) * 0.2, 9, 2); sl.set(p, z > 7.4 + n * 1.4 ? 'concrete' : 'basalt'); tono.push(PELLEJO.clone().lerp(MUSGO, z < 6.4 ? ss(0.04, 0.22, n) : 0).lerp(COSTRA, z < 6.4 ? ss(0.08, 0.26, h) * 0.8 : 0).lerp(PANZA, ss(6.8, 8, z))); });
    yield; const I: Record<string, number[]> = {}; for (let i = 1; i < F.length; i++) for (let j = 0; j < m - 1; j++) { const a = (i - 1) * m + j, b = a + 1, c = i * m + j + 1, d = i * m + j; for (const [x, y, z] of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) (I[sl.get(L[[x, y, z][Math.floor(this.R() * 3)]!]!)!] ??= []).push(x!, y!, z!); }
    // las normales se calculan con la malla entera, no por trozos de piel: si no, se verían las costuras
    yield; this.entera(L, I, { slot: 'basalt', tono: (i) => tono[i]!, tile: 17, ao: (i) => ao[i]!, roce: (i) => roce[i]!, rnd: 0.45, bat: (i) => this.cabecea(Q[i]!) }, Q);
  }
  private entera(L: P[], I: Record<string, number[]>, o: Piel, Q: number[]) { const todo: number[] = [], nom: string[] = []; for (const k in I) for (let i = 0; i < I[k]!.length; i += 3) { todo.push(I[k]![i]!, I[k]![i + 1]!, I[k]![i + 2]!); nom.push(k); } let n = 0; this.pieza(L, todo, { ...o, slot: () => nom[n++]! }, Q); }
  /** El cuello y la cabeza suben y bajan despacio; el resto del cuerpo, no: encima hay pista. */
  private cabecea(q: number) { return -5 * (1 - ss(this.a - 250, this.a - 20, q)); }

  /** Cabeza, aletas y cola salen de la escultura del que salta por encima, a mayor tamaño: es el mismo bicho. */
  private *cabeza(glb: THREE.Object3D): Trozos {
    const e = 1.86, qn = this.q0 + 88, zn = -88, tail = 2.9;
    const M0: any[] = []; glb.traverse((g) => { M0.push(g); }); for (const g of M0) { if (!g.isMesh) continue; yield; const slot = g.material.name.replace(/\.\d+$/, ''), p = g.geometry.attributes.position as THREE.BufferAttribute, c = g.geometry.attributes.color, X = g.geometry.index!.array as ArrayLike<number>, H: number[] = [], C: number[] = [], A: number[] = [];
      for (let i = 0; i < X.length; i += 3) { let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += Math.abs(p.getX(X[i + j]!)) / 3; y += p.getY(X[i + j]!) / 3; z += p.getZ(X[i + j]!) / 3; } const a = [X[i]!, X[i + 1]!, X[i + 2]!]; if (z < -80 && x < 27) H.push(...a); else if (z > 114 && x > 3) C.push(...a); else if (x > 24.6 && z > -82 && z < 12 && y < 4) A.push(...a); }
      const saca = (I: number[], f: (x: number, y: number, z: number) => [P, number, number], tile: number) => { if (!I.length) return; const M = new Map<number, number>(), L: P[] = [], Q: number[] = [], bat: number[] = [], ao: number[] = [], J = I.map((i) => { let k = M.get(i); if (k === undefined) { k = L.length; M.set(i, k); const [q, m, b] = f(p.getX(i), p.getY(i), p.getZ(i)); L.push(q); Q.push(m); bat.push(b); ao.push(c ? c.getX(i) : 1); } return k; }); this.pieza(L, J, { slot, tile, tint: slot === 'moss' ? 0xe8ffd8 : slot === 'basalt' ? PELLEJO : new THREE.Color(1.35, 1.3, 1.25), ao: (i) => ao[i]!, bat: (i) => bat[i]!, rnd: 0.4 }, Q); };
      yield; saca(H, (x, y, z) => { const q = qn + (z - zn) * e; return [this.sitio(q, -x * e, y * e - 47), q, this.cabecea(q)]; }, 20);
      yield; saca(C, (x, y, z) => { const s = this.b + 32 + (z - 114) * tail, a = Math.abs(x); return [[s, -x * tail, y * tail - 26 + a * 0.35], s, 0.0072 * a * a * tail]; }, 20);
      for (const [ds, r] of ALETAS) yield, saca(A, (x, y, z) => { const a = Math.abs(x) - 25, d = -Math.sign(x), g = 0.86, w = this.W(this.a + ds), yy = (y + 14) * r, rr = a * r; return [[this.a + ds + (z + 79) * r, d * (w * 0.9 + rr * Math.cos(g) - yy * Math.sin(g)), -24 + rr * Math.sin(g) + yy * Math.cos(g)], this.a + ds, 0.0042 * rr * rr / r]; }, 18);
    }
  }
  /** Una apófisis cada 20 m bajo cada placa: ancha abajo, fina en medio y abierta en palma arriba. */
  private apofisis() {
    for (const b of this.lv.blocks) { if (b.role !== 'floor' || b.s0 < this.a - 1 || b.s1 > this.b + 1 || b.trigger) continue; const isla = b.motion ? (this.islas.push(b), this.islas.length) : 0, n = Math.max(1, Math.round((b.s1 - b.s0) / 20)), xm = (b.x0 + b.x1) / 2, w = b.x1 - b.x0;
      for (let i = 0; i < n; i++) { const s = mz(b.s0, b.s1, (i + 0.5) / n), y0 = this.alto(s, xm) - 2.5, y1 = topAt(b, s) - this.Y0 - 1.5, F: P[][] = [], T: number[] = [], N = 10, k = 0.9 + this.R() * 0.25;
        for (const [t, l, a, c] of [[0, 7.6, 3.4, 0], [0.16, 5, 2, 0.4], [0.42, 3.4, 1.25, 1.2], [0.64, 3.6, 1.5, 1.1], [0.82, 5.4, w * 0.2, 0.5], [1, 7.4, w * 0.4, 0]] as const) { const f: P[] = []; for (let j = 0; j < N; j++) { const g = (j / N) * TAU, cs = Math.cos(g), sn = Math.sin(g), q = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.75); f.push([s + q(sn) * l * k + c, xm + q(cs) * a, mz(y0, y1, t) - (t > 0.8 ? Math.abs(cs) * -0.6 : 0)]); T.push(t); } F.push(f); }
        this.malla(F, { slot: 'concrete', tint: HUESO, tile: 6, isla, mec: (i) => ss(0.05, 0.85, T[i]!), ao: (i) => 0.6 + 0.4 * Math.sin(T[i]! * 2.6 + 0.3), roce: (i) => 0.25 + T[i]! * 0.5 }, true); }
      // la vértebra que las une, tumbada sobre el espinazo
      if (!isla) this.vara([[b.s0 + 1, xm, this.alto(b.s0, xm) + 0.2], [mz(b.s0, b.s1, 0.5), xm, this.alto(mz(b.s0, b.s1, 0.5), xm) + 0.5], [b.s1 - 1, xm, this.alto(b.s1, xm) + 0.2]], (t) => 2.6 + Math.sin(t * Math.PI) * 0.8, 8, { slot: 'concrete', tint: HUESO, tile: 7, ao: () => 0.85 }); }
  }
  /** Conchas a los lados de la calzada: caen hacia fuera desde el bordillo, escama sobre escama, y se cortan en cada hueco. */
  private conchas() {
    for (const d of [-1, 1]) for (const b of this.lv.blocks) {
      if (b.role !== 'floor' || b.s0 < this.a - 1 || b.s1 > this.b + 1 || b.trigger) continue; const xb = d < 0 ? b.x0 : b.x1, sm = (b.s0 + b.s1) / 2; if (this.lv.blocks.some((q) => q !== b && q.role === 'floor' && q.s0 < sm && q.s1 > sm && (d < 0 ? q.x1 <= b.x0 + 0.5 : q.x0 >= b.x1 - 0.5))) continue;
      const isla = b.motion ? this.islas.indexOf(b) + 1 : 0, n = Math.max(1, Math.round((b.s1 - b.s0) / 20)), l = (b.s1 - b.s0) / n, G = b.motion ? 0.62 : 1;
      for (let i = 0; i < n; i++) { const s0 = b.s0 + i * l, k = (0.85 + this.R() * 0.4) * G, F: P[][] = [], H: number[] = [], M = 7; for (let j = 0; j <= M; j++) { const t = j / M, s = s0 - 0.4 + t * (l + 1.6), en = Math.min(1, Math.min(t * 5 + 0.15, 1)) * (1 - 0.86 * Math.pow(t, 3.2)), r = (5.2 + 6.8 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.6)) * k * Math.max(0.2, en), alza = t * 0.5, y = topAt(b, s) - this.Y0;
          const f: P[] = [[0.9, -1.25], [r * 0.34, -1.2 - r * 0.09 + alza], [r * 0.7, -1.7 - r * 0.25 + alza], [r * 0.95, -2.2 - r * 0.48 + alza], [r, -2.9 - r * 0.6], [r * 0.6, -3.2 - r * 0.42], [0.9, -3.4]].map(([x, h], c) => { H.push(c); return [s, xb + d * Math.max(0.9, x!), y + h!] as P; }); F.push(f); }
        this.malla(F, { slot: 'concrete', tint: i % 2 ? HUESO : HUESO2, tile: 7, isla, mec: () => 1, ao: (c) => [0.6, 0.95, 1, 1, 0.8, 0.4, 0.35][H[c]!]!, roce: (c) => [0.2, 0.3, 0.55, 0.95, 0.9, 0, 0][H[c]!]! }, true); } }
  }
  /** Púas a lo largo de las dos quillas, abiertas hacia fuera: marcan el cuerpo por encima de la calzada y dicen por dónde sigue. */
  private puas() {
    for (let q = this.a - 60, i = 0; q < this.b - 10; q += 13, i++) for (const d of [-1, 1]) { const w = this.W(q), k = Math.min(1, w / 40), h = this.vert(q), g = (7 + h * 15 + this.R() * 4) * (0.35 + k * 0.65) * (q < this.a + 90 && d > 0 ? 0.45 : 1), x = d * Math.max(w * 0.8, 0), y = this.alto(q, x) - 1.5, L: P[] = []; if (q > this.a - 1 && Math.abs(x) < 17 && k > 0.45) continue;
      for (let j = 0; j <= 5; j++) { const t = j / 5; L.push(this.sitio(q + t * t * g * 0.62, x + d * (t * 0.62 - t * t * 0.14) * g, y + g * (t * 1.02 - t * t * 0.22))); } if (L.some((p) => p[0] > this.a - 330 && Math.abs(p[1]) < 21 && p[1] * d < 60 && p[2] > -5)) continue; const by = this.cabecea(q); this.vara(L, (t) => g * 0.085 * (1 - t * 0.94) + 0.06, 6, { slot: 'concrete', tint: HUESO, tile: 5, bat: () => by, rnd: this.R() });
      if (i % 3 === 0) { const c = this.sitio(q, x - d * 3.5, this.alto(q, x - d * 3.5) + 0.7); this.bola(c, 0.8 * (0.5 + k * 0.6), { bat: () => by, rnd: (q % 97) / 97 }); } }
  }
  /** Lo que lleva encima quien ha nadado mil años: percebes, coral y dos hileras de luces en los flancos. */
  private *vida(): Trozos {
    const R = this.R; for (let q = this.q0 + 80; q < this.b; q += 15) for (const d of [-1, 1]) { yield; const w = this.W(q), by = this.cabecea(q); for (const [z, y] of [[1.045, -30], [1.03, -46]] as const) { const k = Math.min(1, w / 40); this.bola(this.sitio(q + (y < -40 ? 7 : 0), d * w * z, -17 + (y + 17) * k), y < -40 ? 1.1 : 1.6 * (0.4 + k * 0.6), { bat: () => by, rnd: (q % 97) / 97 }); } }
    // sobre el cuello, que pasa a un palmo de la cámara: cresta de placas y luces en filas, para que no sea un llano
    for (let q = this.q0 + 120, i = 0; q < this.a + 60; q += 9, i++) { yield; const w = this.W(q), k = Math.min(1, w / 40), by = this.cabecea(q); for (const z of [-0.5, -0.22, 0.22, 0.5]) { const x = z * w, p = this.sitio(q, x, this.alto(q, x) + 0.4); if (Math.abs(p[1]) < 24) continue; if (Math.abs(z) > 0.4) { if (i % 2) this.bola(p, 0.9 * k, { bat: () => by, rnd: (q % 97) / 97 }); continue; } const g = (3.5 + R() * 3.5) * k, L: P[] = []; for (let j = 0; j <= 3; j++) { const t = j / 3; L.push(this.sitio(q + t * t * g * 0.9, x * (1 + t * 0.06), this.alto(q, x) - 1 + g * t)); } this.vara(L, (t) => g * 0.3 * (1 - t * 0.93), 5, { slot: 'basalt', tint: COSTRA, tile: 6, bat: () => by, rnd: R() }); } }
    // un par de luces en el fondo de cada hueco: ahí no se pisa
    for (let i = 0; i < 8; i++, yield) for (const x of [-15, -7.5, 0, 7.5, 15]) { const q = this.a + 110 + i * 160; this.bola([q + Math.abs(x) * 0.35, x, this.alto(q, x) + 0.6], x ? 1.1 : 1.6, { rnd: 0.2 }); }
    for (let i = 0; i < 46; i++) { yield; const q = this.a + R() * (this.b - this.a - 420), d = R() < 0.5 ? -1 : 1, w = this.W(q), z = 0.5 + R() * 0.42; if (R() < 0.6) { for (let j = 0; j < 7; j++) { const a = q + (R() - 0.5) * 9, x = d * w * z + (R() - 0.5) * 7, y = this.alto(a, x) - 0.4, r = 0.8 + R() * 1.5; this.vara([[a, x, y], [a, x + d * r * 0.25, y + r * 1.1], [a, x + d * r * 0.3, y + r * 0.7]], (t) => r * [1, 0.55, 0.12][Math.round(t * 2)]!, 6, { slot: 'concrete', tint: 0xd8cdbf, tile: 3, ao: (n) => (n >= 12 ? 0.25 : 1) }); } }
      else { const x = d * w * z, y = this.alto(q, x) - 1, h = 6 + R() * 8; for (let j = 0; j < 4; j++) { const g = R() * TAU, r = h * (0.35 + R() * 0.4); this.vara([[q, x, y], [q + Math.cos(g) * r * 0.3, x + Math.sin(g) * r * 0.3, y + h * 0.45], [q + Math.cos(g) * r, x + Math.sin(g) * r, y + h * (0.8 + R() * 0.3)]], (t) => h * 0.07 * (1 - t * 0.8), 5, { slot: 'coral', tint: 0xff8a74, tile: 5 }); } } }
  }

  // --- lo que vive: subir, hundirse, respirar, aletear y mecerse
  private vive(p: V): V {
    const a: V = attribute('aVive', 'vec4'), s = a.x, w = a.w.mod(2), id = int(floor(a.w.mul(0.5).add(0.01))), r = clamp(this.uFrente.sub(s).div(330), 0, 1).toVar(), sube = r.mul(r).mul(float(3).sub(r.mul(2))), libre = smoothstep(this.a, this.a - 180, s);
    const cola = smoothstep(this.b - 560, this.b - 330, s).mul(5), isla: V = this.uIslas.element(id).x, punta: V = a.z.mul(step(this.b + 4, s)).toVar(), alza: V = punta.mul(this.uCola).toVar(); // la cola se levanta más cuanto más hacia fuera: queda una V y por el medio pasa la pista
    const y = sube.sub(1).mul(HUNDIDO).add(sin(r.mul(Math.PI)).mul(libre).mul(26)).sub(this.uHunde.mul(HUNDIDO))
      .add(a.z.sub(abs(alza).mul(0.8)).mul(sin(time.mul(0.95).sub(abs(a.y).mul(0.013)).add(s.mul(0.004))))).add(alza.mul(3.4))
      .add(sin(time.mul(0.8).sub(s.mul(0.013))).mul(1.4).mul(smoothstep(22, 40, abs(a.y))).mul(w.oneMinus()).mul(step(abs(a.z), 0.01)));
    return p.add(vec3(0, 1, 0).mul(y)).add((this.uLado as V).mul(sin(time.mul(0.7).sub(s.mul(0.01))).mul(cola).mul(w.oneMinus()).add(isla.mul(w)).sub(a.y.sign().mul(abs(alza)).mul(1.1))));
  }
  private piel(): THREE.Material {
    const base = this.surface() as V, m = base.clone(); for (const k of ['colorNode', 'metalnessNode', 'normalNode', 'outputNode', 'aoNode']) m[k] = base[k]; m.fog = false; m.name = 'lomo'; m.positionNode = this.vive(positionGeometry);
    const kA: V = attribute('aSlot', 'vec4'), sl = kA.w, vv: V = attribute('aVive', 'vec4'), luz = step(0.75, sl), capa = floor(kA.x.add(0.5)), hueso = step(abs(capa.sub(SLOTS.indexOf('concrete'))), 0.25);
    // agua que escurre hacia abajo: hilos brillantes que corren por la piel
    const g = positionGeometry, hilo = smoothstep(0.12, 0.42, mx_noise_float(vec3(g.x.mul(0.33), g.y.mul(0.05).add(time.mul(0.5)), g.z.mul(0.33)))).toVar(), rim = pow(abs(dot(normalize(normalView), positionViewDirection)).oneMinus(), 3.2).mul(smoothstep(0.35, 0.85, normalWorld.y).mul(0.85).oneMinus()); // en lo llano y a ras la orilla encendida lo dejaría todo gris
    m.roughnessNode = mix(base.roughnessNode.mul(mix(float(0.52), float(0.85), hueso)).mul(hilo.mul(0.45).oneMinus()), float(0.5), luz).clamp(0.12, 1);
    const ola = pow(sin(vv.x.mul(0.013).sub(time.mul(1.7))).mul(0.5).add(0.5), 5).mul(1.6).add(0.4); // un latido de luz que corre de la cabeza a la cola, hacia donde vas
    m.emissiveNode = base.emissiveNode.mul(mix(float(1), ola, luz)).add(mix(uFogCol, uFogSun, 0.4).mul(rim).mul(hilo.mul(0.5).add(0.4)).mul(luz.oneMinus())); this.owned.push(m); return m;
  }
  /** Nube que se levanta a los lados del cuerpo y lo sigue: sin ella parecería cortado a cuchillo contra el mar de nubes. */
  private espuma() {
    const F: P[] = [], K: number[] = [], I: number[] = [], M = 9, n = Math.ceil((this.b + 60 - this.q0 - 70) / 15), t = this.o; for (const d of [-1, 1]) for (let i = 0; i <= n; i++) { const q = this.q0 + 70 + i * 15, w = this.W(q); for (let j = 0; j < M; j++) { const u = j / (M - 1), k = Math.min(1, w / 30), [s, x, y] = this.sitio(q, d * (w * 0.7 + u * 95 * k), 0); F.push([s, x, -76 + Math.sin(Math.min(1, u * 1.7) * Math.PI) * 26 * k - u * 22 + y * 0]); K.push(q, u, Math.sin(Math.min(1, u * 1.2) * Math.PI), 0); if (i && j) { const c = F.length - 1, a = c - M - 1, b = c - M, e = c - 1; d > 0 ? I.push(a, b, c, a, c, e) : I.push(a, c, b, a, e, c); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap(([s, x, y]) => { this.cu.at(s, x, this.Y0 + y, t); return [t[0]!, t[1]!, t[2]!]; }), 3)); g.setAttribute('aVive', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(K.length / 2), 2)); g.computeVertexNormals(); g.computeBoundingSphere(); g.boundingSphere!.radius += HUNDIDO;
    const m = new THREE.MeshStandardNodeMaterial(); m.name = 'lomo-espuma'; const a: V = attribute('aVive', 'vec4'), p: V = positionGeometry, r = clamp(this.uFrente.sub(a.x).div(330), 0, 1), h: V = mx_noise_float(vec3(p.x.mul(0.021), time.mul(0.22), p.z.mul(0.021))).mul(17).add(mx_noise_float(vec3(p.x.mul(0.07), time.mul(0.4), p.z.mul(0.07))).mul(6)), hv = varying(h);
    m.positionNode = p.add(vec3(0, 1, 0).mul(h.mul(a.z.add(0.35)).add(sin(r.mul(Math.PI)).mul(22).mul(a.z)).sub(r.sub(1).mul(r.sub(1)).mul(90)).sub(this.uHunde.mul(this.uHunde).mul(70)))); m.roughnessNode = float(1); m.colorNode = mix(vec3(0.42, 0.3, 0.52), vec3(1, 0.86, 0.78), smoothstep(-12, 12, hv)); m.emissiveNode = mix(vec3(0.09, 0.05, 0.16), vec3(0.5, 0.2, 0.13), smoothstep(-12, 14, hv));
    const x = new THREE.Mesh(g, m); x.name = 'lomo-espuma'; x.matrixAutoUpdate = false; this.owned.push(g, m); this.root.add(x); this.tris += I.length / 3;
  }

  private W3(q: number, x: number, y: number) { const [s, a, b] = this.sitio(q, x, y), o = this.cu.at(s, a, this.Y0 + b, this.o); return v3(o[0], o[1], o[2]); }
  private nube(q: number, x: number, y: number, k: number) { const p = this.W3(q, x, y), o = this.cu.at(q, 0, 0, this.o, true), d = Math.sign(x) || 1; this.B.add('humo', p, v3(o[3]! * d * 9, 10 + Math.random() * 14, o[5]! * d * 9), k * (0.8 + Math.random() * 0.5), 2.4 + Math.random(), { heat: 0, dens: 0.5, drag: 0.7, soot: 2.1, from: 0.05 }); }
  /** `t` es el reloj de la partida, el mismo que mueve las islas de la cola. */
  update(s: number, t: number, dt: number) {
    const ini = this.a - 560, on = s > ini - 40 && s < this.b + 560, was = this.e; this.e = s; this.root.visible = on; if (!on) return;
    const fr = this.q0 - 70 + (s - ini) * 7.2, b = this.b, hu = ss(b + 130, b + 380, s); this.uFrente.value = fr; this.uHunde.value = hu;
    // la cola asoma despacio mientras cruzas las islas, da un coletazo que barre a los que van delante y cae a tu espalda cuando saltas
    const co = 0.42 * ss(b - 330, b - 120, s) + 0.58 * ss(b - 48, b + 4, s) - 1.25 * ss(b + 124, b + 215, s); this.uCola.value = co;
    this.islas.forEach((b, i) => { this.uIslas.array[i + 1].x = motionOffset(b.motion!, t, this.lv.bpm); });
    for (const q of this.trozos) { q.m.visible = q.s1 > s - 160 && fr > q.s0 && hu < 0.999; q.m.castShadow = q.s1 > s - 60 && q.s0 < s + 200; }
    const cruza = (m: number) => was < m && s >= m && s - m < 60; if (cruza(ini + 30)) { this.cue.sound('bramido', 0.5, 30); this.cue.push(0.4); } if (cruza(this.a - 150)) { this.cue.sound('bramido', 0.6, 12); this.cue.shake(0.5); } if (cruza(this.a + 4)) this.cue.sound('crujido', 0, 10); if (cruza(this.a + 640)) this.cue.sound('bramido', -0.5, 60); if (cruza(this.b - 176)) this.cue.sound('crujido', 0.2, 12); if (cruza(b - 320)) this.cue.sound('bramido', 0.3, 70); if (cruza(b - 22)) { this.cue.sound('collapse', 0, 18); this.cue.sound('boom', 0, 24); this.cue.shake(0.8); this.cue.push(0.5); this.barre(s - 10, b + 145); for (let i = 0; i < 8; i++) this.nube(b + 40 + i * 11, (i % 2 ? 1 : -1) * (30 + i * 8), -52, 24); } if (cruza(b + 118)) { this.cue.sound('bramido', 0, 14); this.cue.shake(0.7); this.cue.push(0.6); } if (cruza(b + 205)) { this.cue.sound('boom', 0, 40); this.cue.shake(0.5); for (let i = 0; i < 8; i++) this.nube(b + 50 + i * 10, (i % 2 ? 1 : -1) * (30 + i * 9), -44, 40); }
    this.tm += dt; if (this.tm < 0.2) return; this.tm = 0; const R = Math.random, d = R() < 0.5 ? -1 : 1;
    if (fr > this.q0 && fr < this.b + 300) { const q = Math.min(this.b, fr - 90 - R() * 120); this.nube(q, d * this.W(q) * 1.1, -66, 40); if (s < this.a - 260) this.nube(this.q0 + 20 + R() * 100, d * 48, -95, 46); }
    else if (hu > 0 && hu < 1) this.nube(b + R() * 60, d * R() * 90, -60, 40); else if (co > 0.03 && co < 0.98 && hu <= 0) this.nube(b + 40 + R() * 90, d * (34 + R() * 60), -62, 26); else { const q = Math.min(this.b, s + 70 + R() * 260); this.nube(q, d * this.W(q) * 1.2, -64, 24); }
  }
}
const HUESO = new THREE.Color(2.1, 1.75, 1.3), HUESO2 = new THREE.Color(1.6, 1.25, 0.9), PELLEJO = new THREE.Color(2.2, 2.6, 3.1), MUSGO = new THREE.Color(1.5, 2.9, 1.7), COSTRA = new THREE.Color(3.4, 2.5, 1.9), PANZA = new THREE.Color(1.7, 1.5, 1.2);
/** Pares de aletas: metros desde el principio del lomo y tamaño. */
const ALETAS: [number, number][] = [[170, 2.3], [640, 1.9], [1060, 1.5], [1420, 1]];
