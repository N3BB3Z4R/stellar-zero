// Hélices (w5l2): un salar blanco con un cortado, torres de refrigeración de medio kilómetro echando vapor, la torre por la que se baja, los tres ventiladores y las cintas que llevan de lado.
// El suelo se saca de la altura de la pista: si cambia el trazado, el salar va detrás. El vapor es un solo dibujo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Presta, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import type { Blade } from '../sim/types.ts';
import { bladeAngle } from '../sim/sim.ts';
import { HELICES } from '../levels/nuevos/w5l2.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { beam, box, prep, trunk, v3, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts';
import { fbm, mulberry } from '../render/geo.ts';
const { Fn, abs, atan, attribute, cameraPosition, cameraViewMatrix, dot, exp, float, fract, length, max, mix, mx_noise_float, mx_worley_noise_float, positionGeometry, positionWorld, pow, smoothstep, time, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

export const sitio: Sitio = {
  cielo: 0, sin: ['vistas', 'mega', 'siembra'],
  look: {
    sun: [0.86, 0.4, 0.14], sunCol: 0xffd6a8, sunI: 13, zenith: 0x2468a8, fog: 0x9db4c8, fogSun: 0xffcf9a, fogD: 0.00036, fogH: 0.0022, fogBase: -190, weather: 'dust', wet: 0, exposure: 0.95, sat: 1.14, key: 0.2, eye: [0.65, 1.4],
    shadow: [0.86, 0.98, 1.14], light: [1.07, 1.01, 0.92],
    // mediodía blanco en el salar, oro al bajar a la torre y ocaso rojo en la meta
    acts: [{ at: 0 }, { at: 0.36, sunI: 11 }, { at: 0.5, sunCol: 0xffb878, fog: 0xa8a4b0, fogSun: 0xffb070, sunI: 12 }, { at: 0.72, sunCol: 0xff9a58, fog: 0x8c86a8, fogSun: 0xff8a4c, zenith: 0x2a4c98 }, { at: 1, sunCol: 0xff7c44, fog: 0x7a6ca0, fogSun: 0xff6a38, zenith: 0x243a88, sunI: 13 }],
  },
};

/** La pista vista desde arriba, cada diez metros. */
class Plano {
  P: { s: number; p: P3; r: P3; u: P3; f: P3; x0: number; x1: number }[] = []; borde = -1650; private alto: number[] = []; private bajo: number[] = [];
  constructor(t: Taller) {
    const cu = (t.env as any).cu, o = new Float64Array(12), lv = t.lv;
    for (let s = -60; s < lv.length + 380; s += 10) {
      let y = 1e9, x0 = -15, x1 = 15; for (const b of lv.blocks) if (b.role === 'floor' && b.s0 < s + 40 && b.s1 > s - 40) y = Math.min(y, b.y0, b.y1); if (y > 1e8) y = this.y0; this.y0 = y;
      cu.at(s, 0, y, o, true); this.P.push({ s, p: v3(o[0], o[1], o[2]), r: v3(o[3], o[4], o[5]), u: v3(o[6], o[7], o[8]), f: v3(o[9], o[10], o[11]), x0, x1 });
    }
    // dos llanos: el alto sigue de cerca a la pista; el bajo, ciento y pico metros más abajo
    for (let k = 0; k <= 80; k++) { const z = 200 - k * 60; let a = 1e9, b = 1e9; for (const q of this.P) if (Math.abs(q.p.z - z) < 170) { if (q.s < HELICES.torre[0] - 40) a = Math.min(a, q.p.y); else b = Math.min(b, q.p.y); } this.alto.push(a); this.bajo.push(b); }
    for (const [L, d] of [[this.alto, 9], [this.bajo, 13]] as const) { for (let i = 1; i < L.length; i++) if (L[i]! > 1e8) L[i] = L[i - 1]!; for (let i = L.length - 2; i >= 0; i--) if (L[i]! > 1e8) L[i] = L[i + 1]!; const c = L.slice(); for (let i = 0; i < L.length; i++) { let q = 1e9; for (let j = -3; j <= 3; j++) q = Math.min(q, c[Math.max(0, Math.min(L.length - 1, i + j))]!); L[i] = q; } const e = L.slice(); for (let i = 0; i < L.length; i++) { let q = 0; for (let j = -2; j <= 2; j++) q += e[Math.max(0, Math.min(L.length - 1, i + j))]! / 5; L[i] = Math.min(q, e[i]!) - d; } }
  }
  private y0 = 0;
  private lee(L: number[], z: number) { const u = Math.max(0, Math.min(L.length - 1.001, (200 - z) / 60)), i = Math.floor(u); return L[i]! + (L[i + 1]! - L[i]!) * (u - i); }
  /** Cuánto se está ya en el llano de abajo. */
  cae(x: number, z: number) { const e = this.borde + fbm(x * 0.006, 3.1, 4) * 70 - Math.max(0, Math.abs(x - 210) - 420) * 0.22, d = e - z; return sm(-6, 12, d) * 0.45 + sm(20, 46, d + fbm(x * 0.02, z * 0.02, 3) * 16) * 0.4 + sm(46, 150, d) * 0.15; }
  suelo(x: number, z: number) { const k = this.cae(x, z), a = this.lee(this.alto, z), b = this.lee(this.bajo, z); return a + (b - a) * k; }
  lejos(x: number, z: number) { let d = 1e9; for (const q of this.P) d = Math.min(d, Math.hypot(q.p.x - x, q.p.z - z)); return d; }
  en(s: number) { return this.P[Math.max(0, Math.min(this.P.length - 1, Math.round((s + 60) / 10)))]!; }
  /** ¿Pasa por aquí la nave? `a`, metros a los lados; por debajo y por arriba, `b` y `c`. */
  hueco(p: P3, a = 24, b = 8, c = 22) { for (const q of this.P) { const dx = p.x - q.p.x, dy = p.y - q.p.y, dz = p.z - q.p.z; if (dy > -b - 6 && dy < c + 6 && dx * dx + dz * dz < a * a + 40 && Math.abs(dx * q.f.x + dz * q.f.z) < 14) return true; } return false; }
}

/** El salar: polígonos de sal con el reborde levantado, costra blanca y charcos quietos que hacen de espejo. */
function salar(t: Taller, pl: Plano, tira: (() => void)[]) {
  const X: number[] = [], Z: number[] = []; for (let i = 0; i <= 70; i++) { const u = i / 35 - 1; X.push(-500 + u * 1300 + u * u * u * 3400); }
  for (let z = 900; z > -5200;) { Z.push(z); const d = Math.abs(z - pl.borde + 60); z -= d < 170 ? 11 : d < 320 ? 34 : 80; } for (const z of [-5700, -6500, -8000]) Z.push(z); Z.unshift(3800, 2200, 1400);
  const P: number[] = [], C: number[] = [], I: number[] = [], n = X.length; for (const z of Z) for (const x of X) { P.push(x, pl.suelo(x, z), z); const k = pl.cae(x, z); C.push(Math.min(1, Math.sin(Math.min(1, k * 1.06) * Math.PI) * 1.4), k); }
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCae', new THREE.Float32BufferAttribute(C, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial(), w: V = positionWorld, l: V = length(w.sub(cameraPosition)); m.name = 'salar'; m.metalness = 0;
  const cel = (k: number): V => mx_worley_noise_float(w.xz.div(k)), borde = Fn(() => { const a: V = cel(15).toVar(), b: V = cel(94).toVar(); return vec2(smoothstep(0.5, 0.8, a), smoothstep(0.55, 0.85, b)); })().toVar(), mac: V = mx_noise_float(w.xz.div(210)).mul(0.5).add(0.5).toVar(), fino: V = mx_noise_float(w.xz.div(3.1)).mul(0.5).add(0.5), corte: V = attribute('aCae', 'vec2').x, charco: V = smoothstep(0.6, 0.72, mac).mul(corte.oneMinus()).mul(borde.x.mul(0.8).oneMinus());
  const capa: V = mx_noise_float(vec3(w.x.mul(0.004), w.y.mul(0.16), w.z.mul(0.004))).mul(0.5).add(0.5), sal: V = mix(vec3(0.5, 0.47, 0.44), vec3(0.86, 0.85, 0.84), max(borde.x.mul(smoothstep(900, 200, l)), borde.y.mul(0.8)).mul(0.7).add(fino.mul(0.2)).add(0.12)).mul(mac.mul(0.25).add(0.78)), roca: V = mix(vec3(0.33, 0.17, 0.12), vec3(0.72, 0.52, 0.42), capa);
  m.colorNode = mix(mix(sal, vec3(0.2, 0.3, 0.34), charco.mul(0.75)), roca, corte.clamp(0, 1)); m.roughnessNode = mix(float(0.82), float(0.07), charco);
  const q = new THREE.Mesh(g, m); q.name = 'salar'; q.receiveShadow = true; q.castShadow = false; q.frustumCulled = false; q.matrixAutoUpdate = false; t.root.add(q); tira.push(() => { g.dispose(); m.dispose(); });
}

/** Perfil de una torre de refrigeración: ancha abajo, cintura a tres cuartos y el labio algo abierto. */
const talle = (h: number) => { const d = (h - 0.74) / 0.74; return 0.6 * Math.sqrt(1 + 1.78 * d * d); };
/** Torre de refrigeración con el pie en el origen: `R`, radio del pie; `H`, alto. `fuera` dice qué trozos faltan. */
function torre(R: number, H: number, o: { rnd: () => number; fuera?: (p: P3) => boolean; dentro?: boolean; n?: number; m?: number }): Pieza[] {
  const L: Pieza[] = [], n = o.n ?? 40, m = o.m ?? 18, y0 = H * 0.055, P: number[] = [], pt = (i: number, j: number, d = 0) => { const h = j / m, a = (i / n) * Math.PI * 2, r = R * talle(h) - d; return v3(Math.cos(a) * r, y0 + h * (H - y0), Math.sin(a) * r); };
  const cara = (a: P3, b: P3, c: P3, d: P3) => P.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1); if (o.fuera?.(a.clone().add(c).multiplyScalar(0.5))) continue; cara(a, b, c, d); if (o.dentro) { const g = 4; cara(pt(i + 1, j, g), pt(i, j, g), pt(i, j + 1, g), pt(i + 1, j + 1, g)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); const N = g.attributes.normal!, Q = g.attributes.position!; if (!o.dentro) for (let i = 0; i < Q.count; i++) { const l = Math.hypot(Q.getX(i), Q.getZ(i)) || 1; N.setXYZ(i, Q.getX(i) / l, 0.12, Q.getZ(i) / l); }
  const c = new Float32Array(Q.count * 4); for (let i = 0; i < Q.count; i++) c.set([0.75 + 0.25 * Math.min(1, Q.getY(i) / H * 2), 0.35, 0.5, 1], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); L.push({ slot: 'concrete', g, tint: 0xfff0dc, tile: 30 });
  // las patas en aspa del pie, el anillo del labio, dos pasarelas con luz y las balizas: lo que dice cuánto mide
  const k = Math.round(n * 0.7); for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2, b = ((i + 0.5) / k) * Math.PI * 2, r = R * talle(0), p = v3(Math.cos(a) * r, y0 + 2, Math.sin(a) * r); if (o.fuera?.(p)) continue; for (const e of [b, b - (Math.PI * 2) / k]) L.push({ slot: 'concrete', g: prep(beam(p, v3(Math.cos(e) * r * 1.05, -6, Math.sin(e) * r * 1.05), R * 0.018), o.rnd()), tint: 0xb8b0a8, tile: 9 }); }
  for (const [h, w, slot] of [[1, 5, 'concrete'], [0.74, 2.4, 'steel'], [0.36, 2.4, 'steel']] as const) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, r = R * talle(h) + w * 0.4, y = y0 + h * (H - y0), p = v3(Math.cos(a) * r, y, Math.sin(a) * r), q = v3(Math.cos(b) * r, y, Math.sin(b) * r); if (o.fuera?.(p) || o.fuera?.(q)) continue; L.push({ slot, g: prep(beam(p, q, w, w), o.rnd()), tint: 0xc8c0b8, tile: 9 }); if (i % 5 === 0) L.push({ slot: 'fuego', g: prep(box(w * 0.7, w * 1.1, w * 0.7, p.clone().multiplyScalar(1).add(v3(0, w, 0))), o.rnd()) }); }
  return L;
}

/** Bocanadas de vapor: caras que miran a la cámara, suben, crecen y se deshacen. `p`, sitio; `r`, tamaño; `h`, cuánto suben; `s`, segundos que tardan; `v`, adónde las lleva el viento. */
class Vapor {
  private A: number[] = []; private B: number[] = []; private C: number[] = [];
  pon(p: P3, r: number, h: number, seg: number, n: number, v: P3 = v3(h * 0.35, 0, h * 0.12), op = 1, ancho = 0.5, rnd = Math.random) { for (let i = 0; i < n; i++) { this.A.push(p.x + (rnd() - 0.5) * r * ancho * 2, p.y, p.z + (rnd() - 0.5) * r * ancho * 2, r * (0.8 + rnd() * 0.4)); this.B.push((i + rnd() * 0.5) / n, h, seg, op); this.C.push(v.x, v.z, rnd() * 50); } }
  /** `op`, cuánto se ve ahora; `col`, de qué está hecho. */
  monta(t: Taller, tira: (() => void)[], o: { op?: V; col?: [number, number, number] } = {}) {
    const n = this.A.length / 4, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    g.setAttribute('vA', new THREE.InstancedBufferAttribute(new Float32Array(this.A), 4)); g.setAttribute('vB', new THREE.InstancedBufferAttribute(new Float32Array(this.B), 4)); g.setAttribute('vC', new THREE.InstancedBufferAttribute(new Float32Array(this.C), 3));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), a: V = attribute('vA', 'vec4'), b: V = attribute('vB', 'vec4'), c: V = attribute('vC', 'vec3'), k: V = fract(time.div(b.z).add(b.x)).toVar(), q: V = positionGeometry, M: V = cameraViewMatrix, dx: V = vec3(M.element(0).x, M.element(1).x, M.element(2).x), dy: V = vec3(M.element(0).y, M.element(1).y, M.element(2).y); m.name = 'vapor'; m.fog = false;
    const cen: V = a.xyz.add(vec3(c.x.mul(k.mul(k)), b.y.mul(k.mul(1.35).sub(k.mul(k).mul(0.35))), c.y.mul(k.mul(k)))), R: V = a.w.mul(k.mul(1.5).add(0.75)); m.positionNode = cen.add(dx.mul(q.x).mul(R)).add(dy.mul(q.y).mul(R));
    const kv: V = varying(k), op: V = varying(b.w), sd: V = varying(c.z), dv: V = varying(cen.sub(cameraPosition)), rx: V = varying(vec2(dot(uSun, dx), dot(uSun, dy)));
    const p: V = uv().sub(0.5).mul(2), r: V = length(p), nz: V = mx_noise_float(vec3(p.mul(1.5).add(sd), time.mul(0.12).add(sd))).mul(0.6).add(mx_noise_float(vec3(p.mul(3.9).sub(sd), time.mul(0.2))).mul(0.32)), f: V = smoothstep(1, 0.25, r.add(nz.mul(0.62))), l: V = length(dv), d: V = dv.div(l), con: V = pow(max(dot(d, uSun), 0), 5), sol: V = dot(p, rx).mul(0.5).add(0.5).add(nz.mul(0.35)).clamp(0, 1);
    const luz: V = mix(uFogCol.mul(0.62).add(uZen.mul(0.18)), uFogSun.mul(1.05).add(0.22), sol.mul(sol)).add(uFogSun.mul(con).mul(f.oneMinus()).mul(1.4)); m.colorNode = mix(mix(uFogCol, uFogSun, con.mul(0.8)), luz.mul(vec3(...(o.col ?? [1, 1, 1]))), exp(l.mul(uFogD).mul(-0.5)));
    m.opacityNode = f.mul(smoothstep(0, 0.12, kv)).mul(smoothstep(1, 0.45, kv)).mul(op).mul(smoothstep(12, 70, l)).mul(0.62).mul(o.op ?? 1).clamp(0, 1);
    const h = new THREE.Mesh(g, m); h.name = 'vapor'; h.frustumCulled = false; h.matrixAutoUpdate = false; h.renderOrder = 6; h.castShadow = h.receiveShadow = false; t.root.add(h); tira.push(() => { g.dispose(); m.dispose(); });
  }
}

/** Un ventilador: palas anchas y torcidas, buje, aro con sus patas y luces en las puntas. */
function ventilador(t: Taller, pl: Plano, b: Blade, rnd: () => number) {
  const cu = (t.env as any).cu, o = new Float64Array(12); cu.at(b.s, b.x, b.y, o, true); const M = new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!), L: Pieza[] = [], A: Pieza[] = [], R = b.r1;
  for (let k = 0; k < b.n; k++) {
    const g = new THREE.BoxGeometry(R - b.r0, b.w * 2, Math.max(0.5, b.w * 0.45), 10, 2, 1).translate((R + b.r0) / 2, 0, 0), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) - b.r0) / (R - b.r0), a = 0.75 - u * 0.5, e = 0.7 + Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.45, y = p.getY(i) * e, z = p.getZ(i); p.setXYZ(i, p.getX(i), y, z + y * Math.tan(a)); }
    const gira = (q: THREE.BufferGeometry) => q.rotateZ((k * Math.PI * 2) / b.n); L.push({ slot: 'metal_painted', g: gira(prep(g, rnd())), tint: R > 60 || k ? 0xf4f6f4 : 0xff8a3a, tile: 9, panel: 5 }); if (R > 60) for (const e of [-1, 1]) L.push({ slot: 'glow2', g: gira(prep(box(R * 0.62, b.w * 0.09, b.w * 0.5, v3(R * 0.44, e * b.w * 0.8, 0)), rnd())) }); for (let u = R > 60 ? 0.85 : 0.72; u < 0.99; u += 0.13) L.push({ slot: u > 0.9 ? 'fuego' : 'metal_painted', g: gira(prep(box(R * 0.055, b.w * 2.35, b.w * 0.5, v3(R * u, 0, b.w * 0.05)), rnd())), tint: R > 60 ? 0xff7a1a : 0xd83a1c, tile: 9 });
  }
  L.push({ slot: 'steel', g: prep(new THREE.SphereGeometry(b.r0 * 1.15, 20, 12).scale(1, 1, 1.5), rnd(), false), tile: 8 });
  const giro = t.gigante(L, M, { poda: false, sombra: false })!; giro.castShadow = R < 40; giro.name = 'helice';
  // el aro no gira: gajos, nervios por fuera y cuatro patas hasta el suelo
  const n = Math.round(28 + R * 0.4), an = R + Math.max(1.6, R * 0.05), g = Math.max(1.4, R * 0.075), F = R * 0.3; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, c = ((i + 1.04) / n) * 6.28319, p = v3(Math.cos(a) * an, Math.sin(a) * an, 0), q = v3(Math.cos(c) * an, Math.sin(c) * an, 0); A.push({ slot: 'metal_painted', g: prep(beam(p, q, F, g), rnd()), tint: 0xd0a860, tile: 11, panel: 6 }); if (i % 3 === 0) A.push({ slot: 'steel', g: prep(box(g * 1.6, F * 0.22, F * 1.35, v3(g * 0.5 + an, 0, 0)), rnd()).rotateZ(a), tile: 8 }); if (i % 6 === 0) A.push({ slot: 'fuego', g: prep(box(g * 0.5, g * 0.9, g * 0.5, v3(an - g * 0.7, 0, F * 0.52)), rnd()).rotateZ(a) }); }
  const suelo = pl.suelo(o[0]!, o[2]!) - o[1]! - 6; for (const d of [-1, 1]) for (const z of [-1, 1]) A.push({ slot: 'steel', g: prep(beam(v3(d * an * 0.93, -an * 0.38, 0), v3(d * an * 1.35, suelo, z * R * 0.55), Math.max(1.6, R * 0.07)), rnd()), tint: 0xa89c90, tile: 10, panel: 6 }); for (const a of [0.4, 2.74]) A.push({ slot: 'steel', g: prep(beam(v3(Math.cos(a) * an, Math.sin(a) * an, F * -0.75), v3(0, 0, F * -0.75), Math.max(0.8, R * 0.032)), rnd()), tile: 8 });
  t.gigante(A, M, { poda: true }); const R0 = new THREE.Matrix4(); return { b, m: giro, pon: (a: number) => { giro.matrix.multiplyMatrices(M, R0.makeRotationZ(a)); giro.matrixWorldNeedsUpdate = true; } };
}

/** Las cintas cruzadas, caucho oscuro con galones blancos que corren hacia donde llevan; y las que van en contra, turquesa apagado con galones que vienen hacia ti (tapan el rojo de serie, que es el del enemigo). */
function cintas(t: Taller, tira: (() => void)[]) {
  const P: number[] = [], K: number[] = [], I: number[] = [], cu = (t.env as any).cu, o = new Float64Array(12);
  for (const b of t.lv.blocks) if (b.cinta || b.surf === 'freno') { const e = b.cinta ? 0.35 : 0, n = Math.max(1, Math.round((b.s1 - b.s0) / 3)); for (let i = 0; i <= n; i++) for (const x of [b.x0 + e, b.x1 - e]) { const s = b.s0 + e + ((b.s1 - b.s0 - e * 2) * i) / n; cu.at(s, x, b.y0 + ((b.y1 - b.y0) * i) / n + 0.07, o); P.push(o[0]!, o[1]!, o[2]!); K.push(x, s - b.s0, b.cinta ?? 0, x - (b.x0 + b.x1) / 2); const a = P.length / 3 - 1; if (i && x > (b.x0 + b.x1) / 2) I.push(a - 3, a - 2, a, a - 3, a, a - 1); } }
  if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCin', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), k: V = attribute('aCin', 'vec4'), sg: V = k.z.sign(), x: V = k.x.mul(sg).sub(time.mul(abs(k.z))), z: V = abs(fract(k.y.div(7.5)).sub(0.5)).mul(7.5), u: V = fract(x.add(z.mul(0.9)).div(6)), gal: V = smoothstep(0.02, 0.05, u).mul(smoothstep(0.34, 0.31, u)), lama: V = smoothstep(0.42, 0.5, abs(fract(x.div(1.5)).sub(0.5))), contra: V = float(1).sub(abs(sg)), v: V = fract(k.y.sub(abs(fract(k.w.div(7).add(0.5)).sub(0.5)).mul(7)).div(6).add(time.mul(1.1))), gv: V = smoothstep(0.02, 0.06, v).mul(smoothstep(0.42, 0.38, v)), goma: V = smoothstep(0.42, 0.5, abs(fract(k.y.div(1.25)).sub(0.5))); m.name = 'cinta';
  m.colorNode = mix(mix(vec3(0.045, 0.045, 0.048).mul(lama.mul(0.7).oneMinus()), vec3(0.9, 0.92, 0.95), gal.mul(0.85)), mix(vec3(0.012, 0.045, 0.05).mul(goma.mul(0.6).oneMinus()), vec3(0.05, 0.19, 0.18), gv), contra); m.emissiveNode = mix(vec3(0.8, 0.88, 1).mul(gal).mul(0.6), vec3(0.012, 0.075, 0.068).mul(gv).add(vec3(0.001, 0.006, 0.006)), contra); m.roughness = 0.6; m.metalness = 0; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  const q = new THREE.Mesh(g, m); q.name = 'cinta'; q.receiveShadow = true; q.castShadow = false; q.frustumCulled = false; q.matrixAutoUpdate = false; t.root.add(q); tira.push(() => { g.dispose(); m.dispose(); });
}

/** Ángulo de la hélice grande, para su sombra. */
const uGiro = shared(0);
/** La sombra de la hélice grande sobre la calzada, como si el sol estuviera detrás: gira con ella y junto al aro cae donde está la pala. */
function sombra(t: Taller, b: Blade, tira: (() => void)[]) {
  const P: number[] = [], K: number[] = [], I: number[] = [], cu = (t.env as any).cu, o = new Float64Array(12), rotas = new Set((t.lv.oleadas ?? []).flatMap((w: any) => w.bloques ?? [])), a = b.s - 178;
  t.lv.blocks.forEach((q, j) => { if (q.role !== 'floor' || q.s1 <= a || q.s0 >= b.s || rotas.has(j)) return; const s0 = Math.max(a, q.s0), s1 = Math.min(b.s, q.s1), n = Math.max(1, Math.round((s1 - s0) / 5)); for (let i = 0; i <= n; i++) for (const x of [q.x0, q.x1]) { const s = s0 + ((s1 - s0) * i) / n; cu.at(s, x, q.y0 + 0.11, o); P.push(o[0]!, o[1]!, o[2]!); K.push(x - b.x, (b.s - s) * 0.75 + q.y0 - b.y); const v = P.length / 3 - 1; if (i && x === q.x1) I.push(v - 3, v - 2, v, v - 3, v, v - 1); } });
  if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSom', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), p: V = attribute('aSom', 'vec2'), r: V = length(p), paso = (Math.PI * 2) / b.n, d: V = abs(fract(atan(p.y, p.x).sub(uGiro).div(paso).add(0.5)).sub(0.5)).mul(paso).mul(r); m.name = 'sombra de pala'; m.fog = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
  m.colorNode = vec3(0.004, 0.006, 0.016).add(uZen.mul(0.01)); m.opacityNode = max(smoothstep(b.w + 1.6, b.w - 0.6, d), smoothstep(b.r0 * 1.3, b.r0 * 1.1, r)).mul(smoothstep(b.r1, b.r1 - 3, r)).mul(0.72);
  const q = new THREE.Mesh(g, m); q.name = 'sombra de pala'; q.renderOrder = 1; q.castShadow = q.receiveShadow = false; q.frustumCulled = false; q.matrixAutoUpdate = false; t.root.add(q); tira.push(() => { g.dispose(); m.dispose(); });
}

/** Cuánto polvo hay en el aire desde que la torre toca el suelo. */
const uPolvo = shared(0);
/** La torre que cae: se vence sobre la pista mientras llegas y su cáscara, reventada, es la rampa. El ángulo sale del metro de la nave. */
function derrumbe(t: Taller, pl: Plano, q: Presta, rnd: () => number, tira: (() => void)[]) {
  const cu = (t.env as any).cu, o = new Float64Array(12), D = 165, H = 330, R = 96, rc = R * talle(D / H), B = t.lv.blocks.filter((b) => b.propio), s0 = HELICES.rampa, sc = s0 + 118, y = Math.max(...B.map((b) => b.y1)); cu.at(sc, 0, y - 1.5, o, true);
  const F = v3(o[9], 0, o[11]).normalize(), X = v3(-F.z, 0, F.x), P = v3(o[0], o[1]! - rc - 2, o[2]).addScaledVector(X, D), M0 = new THREE.Matrix4().makeBasis(X, v3(0, 1, 0), F.clone().negate()).setPosition(P), I = M0.clone().invert(), alza = pl.suelo(P.x, P.z) - P.y, L = torre(R, H, { rnd, dentro: true, n: 36, m: 18, fuera: (p) => pl.hueco(v3(-p.y, p.x, p.z).applyMatrix4(M0), 21, -1, 24) }); for (const p of L) p.g.rotateZ(Math.PI / 2);
  // los trozos de cáscara que se pisan: losas gruesas, con los hierros asomando y el canto encendido
  for (const b of B) for (let i = 0, n = Math.round((b.s1 - b.s0) / 8.5); i < n; i++) { const s = b.s0 + ((i + 0.5) * (b.s1 - b.s0)) / n, l = (b.s1 - b.s0) / n, h = b.y0 + (b.y1 - b.y0) * ((i + 0.5) / n), en = (x: number, yy: number) => { cu.at(s, x, h + yy, o, true); return new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!).premultiply(I).multiply(new THREE.Matrix4().makeRotationX(Math.atan2(b.y1 - b.y0, b.s1 - b.s0))); }, w = b.x1 - b.x0, c = (b.x0 + b.x1) / 2;
    L.push({ slot: 'concrete', g: prep(box(w, 3.2, l + 0.15, v3(0, -1.6, 0)).applyMatrix4(en(c, 0)), rnd()), tint: i % 2 ? 0xfff2e0 : 0xe8d8c4, tile: 9 }); for (const d of [-1, 1]) { L.push({ slot: 'glow2', g: prep(box(0.45, 0.5, l, v3(0, 0, 0)).applyMatrix4(en(c + d * w * 0.5, -0.1)), rnd()) }); if (rnd() < 0.7) L.push({ slot: 'rust', g: prep(beam(v3(0, -1, 0), v3(d * (1.5 + rnd() * 3), -2 + rnd() * 2, (rnd() - 0.5) * 4), 0.35).applyMatrix4(en(c + d * w * 0.5, 0)), rnd()), tile: 4 }); } }
  const m = t.gigante(L, M0, { poda: false, sombra: false })!; m.name = 'torre que cae'; m.castShadow = true; const a = s0 - 375, z = s0 - 125, G = new THREE.Matrix4(), E = new THREE.Matrix4(); let ant = 0;
  const va = new Vapor(); for (let i = 0; i < 22; i++) { const p = P.clone().addScaledVector(X, -rnd() * H).addScaledVector(F, (rnd() - 0.5) * 190); if (pl.hueco(p, 40, 30, 12)) p.y -= 22; va.pon(p, 24, 34, 7, 2, v3((rnd() - 0.5) * 60, 0, (rnd() - 0.5) * 60), 0.8, 0.5, rnd); } va.monta(t, tira, { op: uPolvo, col: [0.86, 0.72, 0.58] });
  return { P, X, H, R, mueve(s: number) {
    const k = Math.max(0, Math.min(1, (s - a) / (z - a))), g = k ** 2.7, bote = s > z ? Math.exp(-(s - z) / 45) * Math.abs(Math.sin((s - z) / 24)) * 0.018 : 0, cruje = k > 0 && k < 0.5 ? Math.sin(s * 0.4) * 0.002 : 0; m.visible = s > s0 - 1700 && s < s0 + 700;
    m.matrix.multiplyMatrices(M0, G.makeTranslation(0, alza * (1 - g), 0)).multiply(E.makeRotationZ(-(1 - g + bote + cruje) * Math.PI / 2)); m.matrixWorldNeedsUpdate = true; uPolvo.value = sm(z - 25, z + 40, s) * (1 - sm(z + 520, z + 980, s));
    if (s - ant < 40 && s > ant) { if (ant < a + 60 && s >= a + 60) { q.suena('barrier', 0.4, 160); q.tiembla(0.35); } if (ant < z && s >= z) { q.suena('barrier', 0, 40); q.tiembla(1.3); q.empuja(3); } } ant = s;
  } };
}

/** Lo que pasa cerca: tuberías que cruzan por encima de la calzada, montones de sal y las luces de dentro de la torre. */
function cercanias(t: Taller, pl: Plano, va: Vapor, rnd: () => number) {
  // sus metros van contados desde cada sección, y ninguna delante de los ventiladores: ahí no cruza nada
  for (const [n, ds] of [[0, 250], [1, 390], [2, 410], [3, 190], [6, 60], [9, -30], [9, 700], [10, 440]] as const) { const s = t.lv.sections[n]!.s + ds, k = pl.en(s), d = rnd() < 0.5 ? -1 : 1, h = 25 + rnd() * 9, X = v3(k.r.x, 0, k.r.z).normalize(), F = v3(k.f.x, 0, k.f.z).normalize(), at = (l: number, y: number, f: number) => k.p.clone().addScaledVector(X, l * d).addScaledVector(F, f).add(v3(0, y, 0)), a = at(46, 0, 0), b = at(-52, 0, 26), ya = pl.suelo(a.x, a.z) - k.p.y - 5, yb = pl.suelo(b.x, b.z) - k.p.y - 5, L: Pieza[] = [];
    for (const e of [0, 9]) L.push({ slot: 'metal_painted', g: prep(trunk([at(46, ya, e), at(46, h * 0.5, e), at(41, h, e), at(0, h + 3, 13 + e), at(-47, h, 26 + e), at(-52, h * 0.5, 26 + e), at(-52, yb, 26 + e)], () => (e ? 1.7 : 3), 40, 12, 0, 3), rnd(), false), tint: e ? 0xb04a2a : 0xd8dcd8, tile: 8 }); for (const l of [-30, -10, 12, 32]) L.push({ slot: 'rust', g: prep(new THREE.TorusGeometry(3.3, 0.6, 6, 16).rotateY(Math.PI / 2).applyMatrix4(new THREE.Matrix4().makeBasis(X, v3(0, 1, 0), F.clone().negate()).setPosition(at(l * 1, h + 3 - Math.abs(l) * 0.05, 13 - l * 0.28))), rnd(), false), tile: 5 });
    for (const p of L) if (!t.pisa(p.g, 2)) t.trozo(s).push(p); const w = at(44, h * 0.8, 0); va.pon(w, 5, 26, 3, 4, v3(10, 0, 4), 0.6, 0.3, rnd); }
  for (let s = 40; s < t.lv.length + 200; s += 26) { const k = pl.en(s), d = (rnd() < 0.5 ? -1 : 1) * (30 + rnd() ** 2 * 170), p = k.p.clone().addScaledVector(k.r, d), y = pl.suelo(p.x, p.z), h = 5 + rnd() * 15; if (Math.abs(pl.cae(p.x, p.z) - 0.5) < 0.49 || pl.hueco(v3(p.x, y + h, p.z), h * 1.6 + 20, 8, 20)) continue; t.trozo(s).push({ slot: 'snow', g: prep(new THREE.ConeGeometry(h * 1.5, h, 14, 3).translate(p.x, y + h / 2 - 0.4, p.z), rnd(), false), tint: 0xfff4e8, tile: 7 }); }
}

const monta: Propio = (t: Taller, q: Presta) => {
  const rnd = mulberry(5207), pl = new Plano(t), tira: (() => void)[] = [], va = new Vapor(); salar(t, pl, tira); cintas(t, tira);
  // la torre de la bajada: su centro es el de la espiral
  const [a, z] = HELICES.torre, C = v3(); { let n = 0; for (const k of pl.P) if (k.s > a + 130 && k.s < a + 130 + 1090 * 0.72) { const m = pl.en(k.s); C.add(v3(m.p.x + m.r.x * 174, 0, m.p.z + m.r.z * 174)); n++; } C.multiplyScalar(1 / n); }
  let y0 = 1e9; for (const k of pl.P) if (k.s > a && k.s < z) y0 = Math.min(y0, k.p.y); y0 -= 14; const RT = 262, HT = 560, MT = T(C.x, y0, C.z), dentro: Pieza[] = []; for (let h = 0; h < 6; h++) for (let i = 0; i < 40; i++) { const g = (i / 40) * 6.28319, y = 26 + h * 46, r = RT * talle((y - HT * 0.055) / (HT * 0.945)) - 7, p = v3(Math.cos(g) * r, y, Math.sin(g) * r); if (!pl.hueco(p.clone().add(v3(C.x, y0, C.z)), 27, 10, 24)) dentro.push({ slot: h % 2 ? 'glow' : 'fuego', g: prep(box(1.6, 7, 9, v3(0, 0, 0)).rotateY(-g).translate(p.x, p.y, p.z), rnd()) }); }
  t.gigante(dentro, MT, { poda: false, sombra: false });
  // en el fondo, tumbado y mirando al cielo, el ventilador que hace el tiro
  const fondo: Pieza[] = []; for (let k = 0; k < 9; k++) { const g = new THREE.BoxGeometry(104, 1.6, 34, 8, 1, 2).translate(66, 0, 0), p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getZ(i) * (0.55 - p.getX(i) * 0.0028)); fondo.push({ slot: 'metal_painted', g: prep(g.rotateY((k * 6.28319) / 9), rnd()), tint: k % 3 ? 0xd0d4d4 : 0xff8a3a, tile: 12, panel: 8 }); } fondo.push({ slot: 'steel', g: prep(new THREE.SphereGeometry(20, 24, 12).scale(1, 0.6, 1), rnd(), false), tile: 9 }); const MF = T(C.x, y0 + 13, C.z), tumbado = t.gigante(fondo, MF, { poda: false, sombra: false })!, GF = new THREE.Matrix4();
  t.gigante(torre(RT, HT, { rnd, dentro: true, n: 84, m: 40, fuera: (p) => pl.hueco(p.clone().add(v3(C.x, y0, C.z)), 27, 10, 26) }), MT, { poda: false });
  va.pon(v3(C.x, y0 + HT - 60, C.z), 150, 560, 30, 26, v3(420, 0, 160), 1, 0.55, rnd); va.pon(v3(C.x, y0 - 10, C.z), 60, 230, 13, 12, v3(0, 0, 0), 0.5, 0.8, rnd);
  // las demás, a los dos lados y delante, cada una con su columna de vapor
  const cae = derrumbe(t, pl, q, rnd, tira), S: [number, number, number][] = [[C.x, C.z, RT + 60]]; for (const l of [0, 90, 180, 270, 340]) S.push([cae.P.x - cae.X.x * l, cae.P.z - cae.X.z * l, cae.R + 10]); let i = 0; cercanias(t, pl, va, rnd);
  // detrás de la hélice grande y alrededor de la torre que cae, cielo limpio
  const grande = t.lv.blades.find((b) => b.r1 > 90)!, k0 = pl.en(grande.s - 260), tapa = (x: number, w: number, R: number) => { const dx = x - k0.p.x, dz = w - k0.p.z, f = dx * k0.f.x + dz * k0.f.z, l = dx * k0.r.x + dz * k0.r.z; return f > 60 && f < 1500 && Math.abs(l) < f * 0.5 + R; };
  for (let s = 150; s < t.lv.length + 300; s += 215) for (let e = 0; e < 14; e++) { const k = pl.en(s), d = (i % 2 ? 1 : -1) * (190 + rnd() * (e < 7 ? 420 : 1100)), H = 150 + rnd() ** 1.6 * 330, R = H * 0.4, x = k.p.x + k.r.x * d + k.f.x * 240, w = k.p.z + k.r.z * d + k.f.z * 240; if (tapa(x, w, R) || pl.lejos(x, w) < R + 45 || Math.abs(pl.cae(x, w) - 0.5) < 0.49 || S.some(([p, r, c]) => Math.hypot(p - x, r - w) < c + R + 40)) continue;
    S.push([x, w, R]); const y = pl.suelo(x, w); t.gigante(torre(R, H, { rnd, n: 30, m: 12 }), T(x, y, w), { poda: false }); va.pon(v3(x, y + H - R * 0.3, w), R * 0.62, H * 1.5, 24 + rnd() * 8, 13, v3(H * 0.9, 0, H * 0.35), 1, 0.3, rnd); i++; break; }
  // respiraderos a ras de pista: chorros cortos a los lados que se atraviesan con la vista, nunca con la calzada
  for (let s = 60; s < t.lv.length; s += 70 + rnd() * 90) { const k = pl.en(s), d = (rnd() < 0.5 ? -1 : 1) * (34 + rnd() * 40), p = k.p.clone().addScaledVector(k.r, d), y = pl.suelo(p.x, p.z); if (pl.hueco(p, 26) || (s > grande.s - 300 && s < grande.s + 40)) continue; va.pon(v3(p.x, y, p.z), 9, 60 + rnd() * 40, 4.5, 4, v3(14, 0, 6), 0.55, 0.4, rnd); }
  va.monta(t, tira); sombra(t, grande, tira);
  let antes = 0; const H = t.lv.blades.filter((b) => b.propio).map((b) => ventilador(t, pl, b, rnd));
  return { mueve: (s, seg) => { const st = q.estado(); cae.mueve(s); if (s > antes && s - antes < 40) for (const h of H) if (h.b.s > antes && h.b.s <= s) { const k = h.b.r1 / 56; q.suena('pasa', h.b.dir * 0.6, 50 - k * 35); q.tiembla(k * 0.5); q.empuja(k * 2.5); } antes = s; tumbado.visible = s > a - 700 && s < z + 100; tumbado.matrix.multiplyMatrices(MF, GF.makeRotationY(seg * 0.9)); tumbado.matrixWorldNeedsUpdate = true; if (st) { for (const h of H) h.pon(bladeAngle(h.b, st.t, t.lv.bpm)); uGiro.value = bladeAngle(grande, st.t, t.lv.bpm) % (Math.PI * 2); } }, tira: () => { for (const f of tira) f(); } };
};
export default monta;
