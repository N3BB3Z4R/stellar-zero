// Hélices (w5l2): un salar blanco con un cortado, torres de refrigeración de medio kilómetro echando vapor, la torre por la que se baja, los ventiladores, las cintas que llevan de lado y la torre de bandas rojas, que suelta un ventilador de ochenta metros: baja rodando y se tumba en el hueco de la calzada.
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
import { SLOTS } from '../render/materials.ts';
import { MOVIL } from '../render/movil.ts';
import { BAJO, FONDO, RF, Rueda, SUBE, VEZ } from './w5l2-rueda.ts';
import { HONGO, HUMO, Nubarron, RACIMO } from '../render/nubarron.ts';
const { Fn, abs, atan, attribute, cameraPosition, cameraViewMatrix, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, mx_worley_noise_float, normalize, output, positionGeometry, positionPrevious, positionWorld, pow, select, sin, smoothstep, time, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

export const sitio: Sitio = {
  cielo: 0, sin: ['vistas', 'mega', 'siembra'],
  look: {
    sun: [-0.51, 0.39, -0.77], sunCol: 0xffd6a8, sunI: 13, zenith: 0x2468a8, fog: 0x9db4c8, fogSun: 0xffcf9a, fogD: 0.00036, fogH: 0.0022, fogBase: -190, weather: 'dust', wet: 0, exposure: 0.95, sat: 1.14, key: 0.2, eye: [0.65, 1.4],
    shadow: [0.86, 0.98, 1.14], light: [1.07, 1.01, 0.92],
    // mañana blanca en el salar y en el vapor (blanco al sol, azul en sombra); el oro llega al salir de la torre y el rojo, en la meta
    acts: [{ at: 0 }, { at: 0.36, sunI: 11 }, { at: 0.5, sunCol: 0xffe2c0, fog: 0xa4b6cc, fogSun: 0xffdcb4, sunI: 13 }, { at: 0.74, sunCol: 0xffdcb4, fog: 0x9cb0cc, fogSun: 0xffd2a4 }, { at: 0.88, sunCol: 0xffa868, fog: 0x8c8cb0, fogSun: 0xff9a5c, zenith: 0x2a4c98 }, { at: 1, sunCol: 0xff7c44, fog: 0x7a6ca0, fogSun: 0xff6a38, zenith: 0x243a88, sunI: 13 }],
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
  const capa: V = mx_noise_float(vec3(w.x.mul(0.004), w.y.mul(0.16), w.z.mul(0.004))).mul(0.5).add(0.5), sal: V = mix(vec3(0.55, 0.555, 0.58), vec3(0.89, 0.9, 0.92), max(borde.x.mul(smoothstep(900, 200, l)), borde.y.mul(0.8)).mul(0.7).add(fino.mul(0.2)).add(0.12)).mul(mac.mul(0.25).add(0.78)), roca: V = mix(vec3(0.33, 0.17, 0.12), vec3(0.72, 0.52, 0.42), capa);
  const junta: V = mx_worley_noise_float(w.xz.div(24).add(mx_noise_float(w.xz.div(17)).mul(0.22))).toVar(), cerca: V = smoothstep(620, 60, l), reborde: V = smoothstep(0.56, 0.78, junta).mul(cerca), llano: V = corte.oneMinus().clamp(0, 1);
  const corre: V = smoothstep(0.25, 0.75, mx_noise_float(vec3(w.x.mul(0.016).sub(time.mul(1.1)), w.z.mul(0.09).add(w.x.mul(0.03)), time.mul(0.12)))).mul(smoothstep(700, 90, l)), dv: V = w.sub(cameraPosition).div(l), contra: V = pow(max(dot(dv.xz, uSun.xz.normalize()), 0), 6), chispa: V = smoothstep(0.78, 0.93, mx_noise_float(vec3(w.xz.mul(2.6), l.mul(0.03)))).mul(smoothstep(260, 25, l));
  const fria: V = sal.mul(mix(vec3(0.74, 0.82, 0.93), vec3(1.05, 1.03, 1), reborde.max(corre.mul(0.75)))); m.emissiveNode = uFogSun.mul(chispa.mul(contra).mul(2.2).add(corre.mul(contra).mul(0.1))).mul(llano);
  m.colorNode = mix(mix(mix(sal, fria, cerca), vec3(0.2, 0.3, 0.34), charco.mul(0.75)), roca, corte.clamp(0, 1)); m.roughnessNode = mix(float(0.82), float(0.07), charco);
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

/** Focos al pie de las torres: abanicos de luz que suben por el hormigón en sombra. Una piel por fuera de cada una, todas en un dibujo. */
class Focos {
  private P: number[] = []; private A: number[] = [];
  pon(p: P3, R: number, H: number, n: number, hueco?: (p: P3) => boolean) {
    const N = 40, m = 8, y0 = H * 0.055, pt = (i: number, j: number) => { const h = (j / m) * 0.62, a = (i / N) * 6.28319, r = R * talle(h) + 1.5; return [p.x + Math.cos(a) * r, p.y + y0 + h * (H - y0), p.z + Math.sin(a) * r, (i / N) * n, j / m] as const; };
    for (let i = 0; i < N; i++) for (let j = 0; j < m; j++) { const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)] as const; if (hueco?.(v3((q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2, (q[0][2] + q[2][2]) / 2))) continue; for (const k of [0, 2, 1, 0, 3, 2] as const) { const e = q[k]; this.P.push(e[0], e[1], e[2]); this.A.push(e[3], e[4]); } }
  }
  monta(t: Taller, tira: (() => void)[]) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(this.A, 2));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), f: V = varying(attribute('aF', 'vec2')), x: V = fract(f.x).sub(0.5).mul(2), y: V = f.y, l: V = length(positionWorld.sub(cameraPosition)); m.name = 'focos'; m.fog = false;
    const cono: V = exp(x.div(y.mul(0.75).add(0.1)).pow(2).mul(-2.2)).mul(exp(y.mul(-3.1))).mul(smoothstep(1, 0.7, y)), par: V = fract(floor(f.x).mul(0.5)).mul(2);
    m.colorNode = mix(vec3(1, 0.5, 0.17), vec3(0.16, 0.72, 0.95), par); m.opacityNode = cono.mul(mx_noise_float(vec3(positionWorld.xz.div(7), positionWorld.y.div(60))).mul(0.35).add(0.75)).mul(exp(l.mul(uFogD).mul(-0.9))).mul(0.85);
    const h = new THREE.Mesh(g, m); h.name = 'focos'; h.frustumCulled = false; h.matrixAutoUpdate = false; h.renderOrder = 4; h.castShadow = h.receiveShadow = false; t.root.add(h); tira.push(() => { g.dispose(); m.dispose(); });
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

/** La torre que se raja: radio del pie, alto y dónde se arruga (de 0 a 1 de su alto): pie entero, falda, cintura y corona. */
const RC = 204, HC = 440, B1 = 0.15, B2 = 0.42, B3 = 0.8, LOB = 7;
/** Estado: cintura plegada, falda plegada y grieta, de 0 a 1, y el metro de la nave; el de ahora y el del fotograma anterior. */
const uE = shared(new THREE.Vector4()), uEa = shared(new THREE.Vector4()), /** de lejos se dibuja mayor, como una montaña que manda en el horizonte; llega a su tamaño antes de rajarse */ uG = shared(1);
/** Cuánto se ha plegado en `a`: un lado cede antes que el otro, y por eso la corona se ladea. */
const cede = (k: number, a: number, a0: number, dif: number) => { const l = Math.cos(a - a0) * 0.5 + 0.5; return sm(0, 1, k * (1 + dif) - l * dif); };
/** La cáscara en la CPU, para el polvo y los trozos: metros al eje y altura. */
const cuerpo = (a: number, h: number, c0: number, b0: number) => { const c = cede(c0, a, 0.6, 0.45), b = cede(b0, a, 3.4, 0.3), en = (x: number, y: number) => Math.max(0, Math.min(y - x, h - x)); return { y: HC * (Math.min(h, B1) + en(B1, B2) * (1 - 0.8 * b) + en(B2, B3) * (1 - 0.87 * c) + Math.max(0, h - B3) * (1 - 0.25 * b)), r: RC * talle(h) * (1 - 0.2 * c * sm(B2 - 0.12, 0.62, h) * (1 - sm(0.62, B3 + 0.1, h))) }; };
/** La misma cuenta en la gráfica, con los anillos doblados en rombos: `a`, vuelta; `h`, altura; `d`, metros hacia dentro. */
const forma = (E: V, a0: V, h: V, d: V): V => {
  const l1: V = cos(a0.sub(0.6)).mul(0.5).add(0.5), l2: V = cos(a0.sub(3.4)).mul(0.5).add(0.5), c: V = smoothstep(0, 1, E.x.mul(1.45).sub(l1.mul(0.45))).toVar(), b: V = smoothstep(0, 1, E.y.mul(1.3).sub(l2.mul(0.3))).toVar();
  const y: V = min(h, B1).add(h.sub(B1).clamp(0, B2 - B1).mul(b.mul(0.8).oneMinus())).add(h.sub(B2).clamp(0, B3 - B2).mul(c.mul(0.87).oneMinus())).add(max(h.sub(B3), 0).mul(b.mul(0.25).oneMinus())).mul(HC);
  const dh: V = h.sub(0.74).div(0.74), r0: V = dh.mul(dh).mul(1.78).add(1).sqrt().mul(0.6 * RC).mul(c.mul(0.2).mul(smoothstep(B2 - 0.12, 0.62, h)).mul(smoothstep(0.62, B3 + 0.1, h).oneMinus()).oneMinus());
  const pli = (x0: number, x1: number, n: number, k: V, am: number): V => { const u: V = h.sub(x0).div(x1 - x0).mul(n), w: V = smoothstep(0, 0.6, u).mul(smoothstep(n, n - 0.6, u)); return cos(u.mul(Math.PI)).mul(cos(a0.mul(LOB))).sub(abs(sin(u.mul(Math.PI))).mul(0.75)).mul(w).mul(k).mul(am); };
  const a: V = a0.add(c.mul(0.3).mul(smoothstep(B2, B3, h))).add(b.mul(-0.12).mul(smoothstep(B1, B2, h))), r: V = r0.add(pli(B2, B3, 5, c, 25)).add(pli(B1, B2, 4, b, 20)).sub(d); return vec3(cos(a).mul(r), y, sin(a).mul(r));
};
/** Menos niebla que lo demás: es lo que se persigue desde la salida. */
const lejano = (m: any, k = 0.3) => { m.fog = false; m.outputNode = Fn(() => { const d: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d).toVar(); return vec4(mix(output.rgb, mix(uFogCol, uFogSun, pow(max(dot(d.div(l), uSun), 0), 5).mul(0.8)), exp(l.mul(uFogD).mul(-k)).oneMinus().mul(0.92)), 1); })(); };
const hormigon = (a: V, h: V, w: V): V => { const n: V = mx_noise_float(vec3(a.mul(42), h.mul(3.2), 1.7)).mul(0.5).add(0.5), n2: V = mx_noise_float(vec3(a.mul(11), h.mul(9), 6.1)).mul(0.5).add(0.5), g: V = mx_noise_float(w.div(4.3)).mul(0.5).add(0.5), junta: V = smoothstep(0.9, 1, abs(fract(h.mul(62)).sub(0.5)).mul(2)), costilla: V = abs(fract(a.mul(98 / 6.28319 * 2)).sub(0.5)).mul(2), lama: V = smoothstep(0.62, 0.95, n.mul(0.7).add(n2.mul(0.45))); return mix(vec3(0.66, 0.62, 0.56).mul(n2.mul(0.45).add(g.mul(0.25)).add(0.5)), vec3(0.2, 0.17, 0.15), lama.mul(0.7)).mul(junta.mul(0.2).oneMinus()).mul(smoothstep(0.6, 1, costilla).mul(0.14).oneMinus()); };

/** El momento: la grieta llega al anclaje del ventilador, se arranca, cae de canto al salar, rueda a la derecha de la calzada, golpea un depósito, cruza por el hueco y baila como una moneda hasta quedar tumbado de suelo. Todo sale del metro de la nave: las cuentas, en w5l2-rueda.ts. */
function moneda(t: Taller, pl: Plano, q: Presta, rnd: () => number, tira: (() => void)[]) {
  const E = HELICES.hueco, c = E + HELICES.HUECO / 2, MC = t.marco(c), O = v3().setFromMatrixPosition(MC), X = v3().setFromMatrixColumn(MC, 0), Z = v3().setFromMatrixColumn(MC, 2), en = (x: number, y: number, z: number) => v3(x, y, z).applyMatrix4(MC), QC = new THREE.Quaternion().setFromRotationMatrix(MC), sal = (x: number, z: number) => { const p = en(x, 0, z); return pl.suelo(p.x, p.z) - O.y; };
  // la torre, a la derecha y por delante de donde cae; el ventilador mira a la calzada y a la nave
  const HV = 0.35, mira = v3(-0.82, 0, 0.57).normalize(), rv = RC * talle(HV), centro = v3(272, 0, 580), cuelga = centro.clone().addScaledVector(mira, rv + FONDO + 3), P = en(centro.x, 0, centro.z); P.y = pl.suelo(P.x, P.z) - 3; cuelga.y = P.y - O.y + HC * HV;
  const ru = new Rueda({ sal, cuelga, mira, hueco: HELICES.HUECO / 2, x: 48, cae: 85 }), mw = v3().addScaledVector(X, mira.x).addScaledVector(Z, mira.z), af = Math.atan2(mw.z, mw.x), giro = af - 5.2 * HV, S = (s: number) => E + s, { cruje, suelta, toca, golpe, tumba, quieto } = VEZ;
  const malla = (g: THREE.BufferGeometry, m: THREE.Material, n: string, sombra: boolean) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); const h = new THREE.Mesh(g, m); m.name = n; h.name = n; h.frustumCulled = false; h.matrixAutoUpdate = false; h.castShadow = h.receiveShadow = sombra; t.root.add(h); tira.push(() => { g.dispose(); m.dispose(); }); return h; };
  // la cáscara: losas con su grueso, cada una con sus vértices, para que las sueltas caigan enteras
  const A: number[] = [], Q: number[] = [], NA = 98, FH = [...Array.from({ length: 5 }, (_, i) => (i / 5) * B1), ...Array.from({ length: 16 }, (_, i) => B1 + (i / 16) * (B2 - B1)), ...Array.from({ length: 20 }, (_, i) => B2 + (i / 20) * (B3 - B2)), ...Array.from({ length: 9 }, (_, i) => B3 + (i / 8) * (1 - B3))], CARAS = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]] as const;
  for (let i = 0; i < NA; i++) for (let j = 0; j < FH.length - 1; j++) {
    const a0 = (i / NA) * 6.28319, a1 = ((i + 1) / NA) * 6.28319, h0 = FH[j]!, h1 = FH[j + 1]!, ac = (a0 + a1) / 2, hc = (h0 + h1) / 2, r = RC * talle(hc), da = Math.atan2(Math.sin(ac - af), Math.cos(ac - af)), dv = Math.hypot(da * rv, (hc - HV) * HC); if (dv < 33) continue;
    // las que rodean el ventilador se van con él; otras, después
    const esp = Math.abs(((((ac - giro - hc * 5.2) % 6.28319) + 9.42478) % 6.28319) - 3.14159) * r, azar = rnd(); let cuando = 1e6; if (dv < 62 && azar < 0.5) cuando = S(suelta) - 10 + rnd() * 90; else if (hc > 0.17 && azar < (esp < 24 ? 0.4 : 0.03)) cuando = S(suelta) + 30 + rnd() * 420;
    const V8 = [[a0, h0, 0], [a1, h0, 0], [a1, h1, 0], [a0, h1, 0], [a0, h0, 5], [a1, h0, 5], [a1, h1, 5], [a0, h1, 5]] as const; for (const k of CARAS) for (const o of [0, 2, 1, 0, 3, 2]) { const w = V8[k[o]!]!; A.push(w[0], w[1], w[2], azar); Q.push(ac, hc, cuando); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((A.length / 4) * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array((A.length / 4) * 3).fill(0.577), 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 3));
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, flatShading: true }), aP: V = attribute('aP', 'vec4'), aQ: V = attribute('aQ', 'vec3'), pie: V = vec3(P.x, P.y, P.z);
  const losa = (E: V): V => { const en: V = forma(E, aP.x, aP.y, aP.z).toVar(), ce: V = forma(E, aQ.x, aQ.y, float(2.5)).toVar(), tt: V = max(E.w.sub(aQ.z), 0).div(95).toVar(), an: V = tt.mul(aP.w.mul(5).add(0.7)), v: V = en.sub(ce).toVar(), s1: V = sin(an), c1: V = cos(an), v1: V = vec3(v.x.mul(c1).sub(v.y.mul(s1)), v.x.mul(s1).add(v.y.mul(c1)), v.z).toVar(), v2: V = vec3(v1.x, v1.y.mul(c1).sub(v1.z.mul(s1)), v1.y.mul(s1).add(v1.z.mul(c1))), sale: V = vec3(cos(aQ.x), 0, sin(aQ.x)).mul(tt.mul(13)); return select(tt.greaterThan(0), ce.add(v2).add(sale).sub(vec3(0, tt.mul(tt).mul(12), 0)), en).mul(uG).add(pie); };
  m.positionNode = Fn(() => { positionPrevious.assign(losa(uEa)); return losa(uE); })(); m.roughness = 0.9; m.metalness = 0;
  const vA: V = varying(aP), pinta: V = Fn(() => {
    const a: V = vA.x, h: V = vA.y, w: V = positionWorld, hondo: V = smoothstep(0.5, 4.5, vA.z).toVar();
    // la grieta: sube en espiral, dentada, y se abre; de lado a lado quedan los hierros
    const dg = (a0: number, k: number): V => abs(fract(a.sub(giro + a0).sub(h.mul(k)).div(6.28319).add(0.5)).sub(0.5)).mul(6.28319 * RC * 0.66), ruido: V = mx_noise_float(vec3(a.mul(26), h.mul(42), 0.3)).mul(13).add(mx_noise_float(vec3(a.mul(90), h.mul(130), 4)).mul(6)).toVar(), sube: V = smoothstep(h, h.add(0.1), uE.z.mul(1.12)).toVar(), d: V = min(dg(0, 5.2), dg(4.4, -4.1).add(3)).add(ruido).toVar(), an: V = sube.mul(uE.x.mul(6).add(7)).toVar();
    const hierro: V = max(smoothstep(0.86, 0.95, abs(fract(h.mul(HC / 2.6)).sub(0.5)).mul(2)), smoothstep(0.88, 0.96, abs(fract(a.mul(70)).sub(0.5)).mul(2))); const hueco: V = smoothstep(an.add(0.5), an.sub(1), d).mul(smoothstep(0, 0.05, sube)), quema: V = smoothstep(an.add(11), an, d).mul(sube);
    const banda: V = smoothstep(0.52, 0.522, h).mul(smoothstep(0.5, 0.49, fract(h.sub(0.52).mul(6.25)))).mul(mx_noise_float(vec3(a.mul(9), h.mul(5), 2)).mul(0.25).add(0.9)).clamp(0, 1), base: V = mix(hormigon(a, h, w), mix(vec3(0.62, 0.05, 0.03), vec3(0.86, 0.85, 0.82), 0), banda.mul(0.9)), blanca: V = smoothstep(0.52, 0.522, h).mul(banda.oneMinus());
    const u2: V = h.sub(B2).mul(5 / (B3 - B2)), u1: V = h.sub(B1).mul(4 / (B2 - B1)), dobla: V = abs(sin(u2.mul(Math.PI))).mul(uE.x).mul(smoothstep(0, 0.4, u2)).mul(smoothstep(5, 4.6, u2)).add(abs(sin(u1.mul(Math.PI))).mul(uE.y).mul(smoothstep(0, 0.4, u1)).mul(smoothstep(4, 3.6, u1))).clamp(0, 1), c: V = mix(mix(base.mul(dobla.mul(0.62).oneMinus()), vec3(0.84, 0.82, 0.78), blanca.mul(0.8)), vec3(0.13, 0.1, 0.085), quema.mul(0.75)); return vec4(mix(c.mul(hondo.mul(0.45).oneMinus()), vec3(0.05, 0.02, 0.01), hueco), hueco.mul(smoothstep(an.sub(1), an.sub(3), d)).mul(hierro.oneMinus()).mul(mx_noise_float(vec3(a.mul(18), h.mul(30).sub(time.mul(0.5)), 2)).mul(0.5).add(0.8)));
  })().toVar(); m.colorNode = pinta.rgb; m.emissiveNode = pinta.rgb.mul(uFogCol.mul(0.2).add(uZen.mul(0.1))).add(uFogSun.mul(vec3(3.4, 2.7, 1.9)).mul(pinta.a)); // por la raja sale el vapor de dentro, encendido por el sol, con los hierros a contraluz
  lejano(m); const cascara = malla(g, m, 'torre rajada', true);

  // el ventilador: aro de acero, cuatro palas como cubiertas de barco y el cubo. La cara de arriba, plana y enrasada: es la que se pisa
  const n = MOVIL ? 40 : 60, D: Pieza[] = [], pon = (g: THREE.BufferGeometry, slot: string, tint?: number, tile = 9, panel?: number) => D.push({ slot, g: prep(g, rnd()), tint, tile, panel } as Pieza), aro = (r: number, z: number, F: number, w: number, slot: string, tint?: number, k = n) => { for (let i = 0; i < k; i++) { const a = (i / k) * 6.28319, e = ((i + 1.03) / k) * 6.28319; pon(beam(v3(Math.cos(a) * r, Math.sin(a) * r, z), v3(Math.cos(e) * r, Math.sin(e) * r, z), F, w), slot, tint, 11, 6); } };
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, e = ((i + 1.03) / n) * 6.28319, r = RF - 2.9; pon(beam(v3(Math.cos(a) * r, Math.sin(a) * r, -FONDO / 2), v3(Math.cos(e) * r, Math.sin(e) * r, -FONDO / 2), FONDO, 5), 'metal_painted', 0xf2ae08, 14); } aro(RF - 5.8, -0.1, 0.5, 0.7, 'glow'); aro(RF - 0.1, -1, 1.6, 0.9, 'steel'); aro(RF - 0.1, 1 - FONDO, 1.6, 0.9, 'steel');
  for (let i = 0; i < 24; i++) { pon(box(1.1, 1.8, FONDO - 1.6, v3(RF - 0.2, 0, -FONDO / 2)).rotateZ(i * 0.2618), 'steel', 0x8c857c, 8); if (i % 2) pon(box(1.6, 3.4, 0.5, v3(RF - 2.8, 0, 0)).rotateZ(i * 0.2618), 'fuego'); }
  for (let k = 0; k < 4; k++) {
    const gira = (g: THREE.BufferGeometry) => g.rotateZ(k * Math.PI / 2), pala = new THREE.BoxGeometry(27.6, 18.8, 1.8, 10, 4, 1).translate(21.2, 0, -0.9), p = pala.attributes.position!; for (let i = 0; i < p.count; i++) if (p.getZ(i) < -1) p.setZ(i, -1.8 - (1 - (p.getY(i) / 9.4) ** 2) * 2.6); pala.computeVertexNormals();
    pon(gira(pala), 'snow', 0x9ca2a4, 9, 5); for (const e of [-1, 1]) pon(gira(box(25, 0.8, 0.6, v3(21.4, e * 9.1, 0))), 'glow'); for (const [x, w] of [[31.6, 3.4], [25.4, 1.4]] as const) pon(gira(box(w, 17.2, 0.24, v3(x, 0, 0))), 'snow', 0xe85a10, 9);
    pon(gira(box(26, 1.2, 4.4, v3(21, 0, -5.4))), 'steel', 0x9a938a, 8); pon(beam(v3(8, 0, -10.6), v3(RF - 4, 0, -10.6), 2.2, 2.2).rotateZ(k * Math.PI / 2 + Math.PI / 4), 'steel', 0x8c857c, 8);
  }
  pon(new THREE.CylinderGeometry(10.4, 9, FONDO - 1.4, 36).rotateX(Math.PI / 2).translate(0, 0, -FONDO / 2 + 0.62), 'snow', 0x6c6e70, 8, 5); aro(8.4, 0, 0.3, 0.6, 'glow', undefined, 28); for (let i = 0; i < 12; i++) pon(box(1, 1, 0.5, v3(6.4, 0, 0)).rotateZ(i * 0.5236), 'rust', undefined, 4);
  const disco = t.gigante(D, MC, { poda: false, sombra: false, ya: true })!; disco.castShadow = true; disco.name = 'ventilador suelto';
  { const q = disco.geometry.attributes.aSlot as THREE.BufferAttribute, piso = SLOTS.indexOf('snow'); for (let i = 0; i < q.count; i++) if (q.getX(i) === piso && q.getW(i) === 0.5) q.setW(i, 0); } // lo que se pisa, sin el canto a contraluz de lo gigante: con el sol de frente quemaba y no se leían los huecos
  // el tambor que se queda en la torre, con el hueco negro y los tirantes rotos
  const L1: Pieza[] = [], MT0 = new THREE.Matrix4().makeBasis(v3().crossVectors(v3(0, 1, 0), mw), v3(0, 1, 0), mw), hc = v3(Math.cos(af) * rv, HC * HV, Math.sin(af) * rv); for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.28319, e = ((i + 1.03) / 44) * 6.28319, r = RF + 3.6; L1.push({ slot: 'steel', g: prep(beam(v3(Math.cos(a) * r, Math.sin(a) * r, -1), v3(Math.cos(e) * r, Math.sin(e) * r, -1), 26, 3), rnd()), tint: 0x9c9488, tile: 10, panel: 6 }); if (i % 4 === 0) L1.push({ slot: 'fuego', g: prep(box(1.6, 3.4, 1.6, v3(RF + 3.6, 0, 12.6)).rotateZ(a), rnd()) }); }
  for (let i = 0; i < 4; i++) L1.push({ slot: 'rust', g: prep(beam(v3(Math.cos(i * 1.571 + 0.5) * RF, Math.sin(i * 1.571 + 0.5) * RF, -9), v3(Math.cos(i * 1.571 + 0.7) * 11, Math.sin(i * 1.571 + 0.7) * 11, -1 + i * 2), 2.6), rnd()), tile: 7 }); const tambor = t.gigante(L1, MT0, { poda: false, sombra: false })!; tambor.name = 'tambor';

  // el depósito que lo desvía: se vuelca hacia fuera desde el pie
  const gx = 55, gz = ru.golpe.z - RF - 9, RD = 10, HD = 34, ys = sal(gx, gz), L2: Pieza[] = [], pd = (g: THREE.BufferGeometry, slot: string, tint?: number) => L2.push({ slot, g: prep(g.translate(-RD, 0, 0), rnd(), false), tint, tile: 9, panel: 5 } as Pieza); pd(new THREE.CylinderGeometry(RD, RD, HD, 28, 3).translate(0, HD / 2, 0), 'metal_painted', 0xdadfdc); pd(new THREE.ConeGeometry(RD + 0.6, 5, 28).translate(0, HD + 2.5, 0), 'metal_painted', 0xc85a24); for (const h of [1, HD * 0.36, HD * 0.68, HD - 1]) pd(new THREE.TorusGeometry(RD + 0.2, 0.7, 6, 28).rotateX(Math.PI / 2).translate(0, h, 0), 'rust'); pd(new THREE.CylinderGeometry(RD + 0.15, RD + 0.15, 4, 28, 1, true).translate(0, HD * 0.84, 0), 'metal_painted', 0xff6a14);
  const MD = MC.clone().multiply(T(gx + RD, ys, gz)), deposito = t.gigante(L2, MD, { poda: false, sombra: false })!, GD = new THREE.Matrix4(); deposito.castShadow = true; deposito.name = 'depósito';
  // el muñón de la calzada rota donde acaba apoyado, y su compañero caído
  const L3: Pieza[] = [], bajo = sal(0, -36), alto = BAJO + SUBE - FONDO - 0.2; L3.push({ slot: 'concrete', g: prep(box(20, alto - bajo + 6, 7, v3(0, (alto + bajo - 6) / 2, -35)), rnd()), tint: 0xc8c0b4, tile: 9 }, { slot: 'concrete', g: prep(box(15, 3, 9, v3(0, 0, 0)).rotateX(0.32).rotateZ(0.2).translate(-31, bajo + 1.6, -49), rnd()), tint: 0xb8b0a4, tile: 9 }); for (let i = 0; i < 9; i++) L3.push({ slot: 'rust', g: prep(beam(v3(-9 + i * 2.2, alto - 1, -39), v3(-9.6 + i * 2.3 + (i % 3), alto + 0.6 - (i % 2) * 2, -42 - (i % 4)), 0.35), rnd()), tile: 4 }); t.gigante(L3, MC, { poda: false });

  // losas que se vienen con él: caen al otro lado de la rodada
  const TP: number[] = [], TA: number[] = [], TB: number[] = [], TC: number[] = [], caidas: { p: P3; s: number; r: number }[] = [], NT = MOVIL ? 10 : 24;
  for (let i = 0; i < NT; i++) {
    const r = 3.5 + rnd() ** 2 * 7, p = en(72 + r + rnd() * 62, 0, 690 + (rnd() - 0.5) * 150), y = pl.suelo(p.x, p.z) + r * 0.4, caeEn = 90 + rnd() * 80, llega = S(toca) - 50 + rnd() * 150; caidas.push({ p: v3(p.x, y, p.z), s: llega, r });
    const b = new THREE.BoxGeometry(r * 2, r * 0.75, r * 1.5, 4, 1, 3).toNonIndexed(), q0 = b.attributes.position!, sem = i * 7.3; for (let j = 0; j < q0.count; j++) { const px = q0.getX(j), py = q0.getY(j), pz = q0.getZ(j), n = (e: number) => (fbm(px * 0.21 + sem + e, pz * 0.23 + py * 0.3 + sem, 2) - 0.5) * r * 0.5; TP.push(px + n(0), py + (px * px) / (r * 5) + n(9) * 0.4, pz + n(5)); TA.push(p.x, y, p.z, llega); TB.push(caeEn, 1.2 + (i % 5) * 0.5, i * 1.9); TC.push(0); }
    for (let e = 0; e < 5; e++) { const z = (e / 4 - 0.5) * r * 1.3, h = beam(v3(r * 0.9, 0, z), v3(r * (1.25 + rnd() * 0.35), (rnd() - 0.3) * r * 0.5, z + (rnd() - 0.5) * r * 0.4), 0.28).toNonIndexed(), w = h.attributes.position!; for (let j = 0; j < w.count; j++) { TP.push(w.getX(j), w.getY(j), w.getZ(j)); TA.push(p.x, y, p.z, llega); TB.push(caeEn, 1.2 + (i % 5) * 0.5, i * 1.9); TC.push(1); } }
  }
  const gt = new THREE.BufferGeometry(); gt.setAttribute('position', new THREE.Float32BufferAttribute(TP, 3)); gt.setAttribute('aT', new THREE.Float32BufferAttribute(TA, 4)); gt.setAttribute('aU', new THREE.Float32BufferAttribute(TB, 3)); gt.setAttribute('aH', new THREE.Float32BufferAttribute(TC, 1)); gt.computeVertexNormals();
  const mt = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, flatShading: true }), aT: V = attribute('aT', 'vec4'), aU: V = attribute('aU', 'vec3'), aH: V = varying(attribute('aH', 'float'));
  const trozo = (E: V): V => { const tc: V = aU.x.div(12).sqrt().toVar(), tt: V = E.w.sub(aT.w).div(95).toVar(), u: V = tt.add(tc).clamp(0, 99).toVar(), falta: V = max(tt.negate(), 0).toVar(), y: V = aU.x.sub(min(u, tc).mul(min(u, tc)).mul(12)).add(exp(max(tt, 0).mul(-3.2)).mul(abs(sin(max(tt, 0).mul(6)))).mul(7)), an: V = aU.z.sub(falta.mul(aU.y)).add(exp(max(tt, 0).mul(-3)).mul(0.2)), l: V = aU.z.mul(0.17).sin().mul(0.22).sub(falta.mul(aU.y).mul(0.6)), p: V = positionGeometry, c1: V = cos(l), s1: V = sin(l), v: V = vec3(p.x.mul(c1).sub(p.y.mul(s1)), p.x.mul(s1).add(p.y.mul(c1)), p.z).toVar(); return vec3(v.x.mul(cos(an)).add(v.z.mul(sin(an))), v.y, v.z.mul(cos(an)).sub(v.x.mul(sin(an)))).mul(smoothstep(0, 0.2, u)).add(aT.xyz).add(vec3(0, y, 0)); };
  mt.positionNode = Fn(() => { positionPrevious.assign(trozo(uEa)); return trozo(uE); })(); mt.colorNode = mix(vec3(0.5, 0.47, 0.43).mul(mx_noise_float(positionWorld.div(2.6)).mul(0.25).add(0.8)), vec3(0.2, 0.06, 0.025), aH); mt.roughness = 0.92; mt.metalness = 0; mt.emissiveNode = uFogCol.mul(0.05); const pedazos = malla(gt, mt, 'trozos de torre', true);

  // la rodada: el surco sale por donde ya ha pasado; al bailar, deja su círculo
  const SP: number[] = [], SA: number[] = [], SI: number[] = [], w0 = v3(), w1 = v3(), d0 = v3(); for (let s = toca, i = 0; s <= quieto - 20; s += 3, i++) { ru.toca(s, w0); ru.toca(s + 3, w1); d0.copy(w1).sub(w0).setY(0).normalize(); for (const e of [-1, 1]) { const p = en(w0.x - d0.z * e * 4.6 - 5 * (s < golpe ? 1 : 0), w0.y + 0.2, w0.z + d0.x * e * 4.6); SP.push(p.x, p.y, p.z); SA.push(S(s), e); } if (i) SI.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
  const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3)); gs.setAttribute('aS', new THREE.Float32BufferAttribute(SA, 2)); gs.setIndex(SI); const ms = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), vS: V = varying(attribute('aS', 'vec2')); ms.polygonOffset = true; ms.polygonOffsetFactor = -2; ms.polygonOffsetUnits = -4;
  ms.colorNode = mix(vec3(0.1, 0.09, 0.1), vec3(0.3, 0.28, 0.28), mx_noise_float(positionWorld.div(2.4)).mul(0.5).add(0.5)); ms.opacityNode = smoothstep(uE.w.add(1), uE.w.sub(5), vS.x).mul(smoothstep(1, 0.72, abs(vS.y).add(mx_noise_float(positionWorld.div(1.7)).mul(0.22)))).mul(0.78); const surco = malla(gs, ms, 'surco', false); surco.renderOrder = 1;
  // sombra de contacto: estrecha mientras va de canto, redonda al tumbarse
  const ma = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), uvs: V = uv().sub(0.5).mul(2); ma.fog = false; ma.colorNode = vec3(0.01, 0.014, 0.03); ma.opacityNode = smoothstep(1, 0.35, length(uvs)).mul(uPisa).mul(0.6); ma.polygonOffset = true; ma.polygonOffsetFactor = -3; ma.polygonOffsetUnits = -6; const mancha = malla(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ma, 'mancha', false); mancha.renderOrder = 2;

  // polvo de sal: cada bocanada nace donde toca, en su metro; más el vapor que se escapa de la torre
  const N: { p: P3; s: number; r: number; op: number; v: P3; dur: number }[] = [], paso = MOVIL ? 12 : 6, nace = (x: number, z: number, s: number, r: number, op: number, dur: number, v = v3()) => { const p = en(x, sal(x, z) + r * 0.35, z); N.push({ p, s: S(s), r, op, v: v.transformDirection(MC).multiplyScalar(v.lengthSq() ? 12 : 0), dur }); };
  for (let i = 0; i < 16; i++) { const a = i * 0.3927; nace(48 + Math.cos(a) * 14, w0.copy(ru.toca(toca, w0)).z + Math.sin(a) * 14, toca + (i % 3) * 4, 13 + (i % 4) * 4, 0.95, 3.4, v3(Math.cos(a), 0.3, Math.sin(a))); }
  for (let s = toca + 8; s < tumba; s += paso) { ru.toca(s, w0); nace(w0.x + (rnd() - 0.3) * 6, w0.z + 6, s, 6 + rnd() * 5, 0.8, 2.6, v3(rnd() * 0.5, 0.5, 0.4)); }
  for (let i = 0; i < 9; i++) nace(gx + 6 + (i % 3) * 8, gz - 8 + (i % 4) * 6, golpe + 16 + i * 4, 9 + (i % 3) * 4, 0.85, 3, v3(0.7, 0.3, 0));
  for (let s = tumba; s < quieto - 30; s += paso * 1.6) { ru.toca(s, w0); if (Math.abs(w0.x) > 17) nace(w0.x * 1.12, w0.z * 1.12, s, 8 + rnd() * 5, 0.85, 1.7); }
  for (let i = 0; i < 26; i++) { const a = i * 0.2417, x = Math.cos(a) * 54, z = Math.sin(a) * 50; if (Math.abs(x) > 34) nace(x, z, quieto - 6 + (i % 3) * 3, 14 + (i % 3) * 5, 0.95, 1.9, v3(Math.cos(a), 0.1, Math.sin(a))); }
  for (const p of caidas) N.push({ p: p.p, s: p.s, r: p.r * 1.3, op: 0.8, v: v3(0, 4, 0), dur: 2.6 });
  const polvo = new Nubarron(q.blasts.texs, N.length), humo = new Nubarron(q.blasts.texs, MOVIL ? 18 : 34); polvo.claro.value.setRGB(1.3, 1.24, 1.16); polvo.sombra.value.setRGB(0.5, 0.58, 0.76); polvo.luz.value.setRGB(1.4, 1.05, 0.7); humo.claro.value.setRGB(1.45, 1.38, 1.28); humo.sombra.value.setRGB(0.46, 0.58, 0.86); humo.luz.value.setRGB(1.5, 1.1, 0.7); for (const n of [polvo, humo]) { t.root.add(n.mesh); tira.push(() => { n.mesh.geometry.dispose(); (n.mesh.material as THREE.Material).dispose(); }); }
  const nube = (p: (typeof polvo.L)[number], i: number, x: number, y: number, z: number, r: number, op: number, f: number, rompe: number) => { p.x = x; p.y = y; p.z = z; p.r = r; p.h = 1; p.op = op; p.capa = [RACIMO, HUMO, HONGO][i % 3]!; p.f = f; p.rompe = rompe; p.gira = i * 2.4; p.espejo = i % 2 ? 1 : -1; };

  let ant = -1e9; const V0 = new THREE.Vector4(), p = v3(), qd = new THREE.Quaternion(), M0 = new THREE.Matrix4(), uno = v3(1, 1, 1), k1 = v3(), chispa = new THREE.Color(14, 5.5, 1.2), blanca = new THREE.Color(0.9, 0.9, 0.95), vel = v3();
  return { P, mueve(s: number, seg: number, cam: THREE.Vector3) {
    const x = s - E, ce = sm(suelta + 20, golpe, x) * 0.5, b = sm(suelta + 80, golpe + 100, x) * 0.16, g = 1 + 1.5 * Math.max(0, Math.min(1, (cruje - 250 - x) / 3000)); V0.set(ce, b, Math.max(0, Math.min(1, (x - suelta + 800) / 800)), s); uG.value = g; uEa.value.copy(Math.abs(s - uE.value.w) < 60 ? uE.value : V0); uE.value.copy(V0); pedazos.visible = x > suelta && x < 300; surco.visible = x > toca && x < 400; cascara.visible = tambor.visible = x < 300;
    // la pieza: antes de crujir gira en su sitio, con la torre agrandada de lejos
    ru.en(x, p, qd); if (x < cruje) qd.multiply(QG.setFromAxisAngle(EJE, (x - cruje) * 0.012)); p.applyMatrix4(MC); qd.premultiply(QC); if (g > 1) p.sub(P).multiplyScalar(g).add(P); disco.matrix.compose(p, qd, k1.copy(uno).multiplyScalar(g)); disco.matrixWorldNeedsUpdate = true;
    const e0 = cuerpo(af, HV, 0, 0), e1 = cuerpo(af, HV, ce, b); p.set(Math.cos(af) * e1.r, HC * HV + e1.y - e0.y, Math.sin(af) * e1.r).multiplyScalar(g).add(P); tambor.matrix.copy(MT0).scale(k1).setPosition(p); tambor.matrixWorldNeedsUpdate = true;
    // el depósito cede de golpe, cae acelerando y rebota una vez
    const h = (x - golpe) / 80, cae = h <= 0 ? 0 : h < 1.5 ? 0.12 * Math.min(1, h * 6) + 1.42 * (h / 1.5) ** 2.4 : 1.54 - Math.abs(Math.sin((h - 1.5) * 5)) * 0.07 * Math.exp(-(h - 1.5) * 3); deposito.matrix.multiplyMatrices(MD, GD.makeRotationZ(-Math.min(1.54, cae))); deposito.matrixWorldNeedsUpdate = true;
    const pie = ru.pie(x), dura = x > toca; mancha.visible = x > toca - 60; if (mancha.visible) { ru.toca(x, w0); ru.toca(x + 2, w1); d0.copy(w1).sub(w0).setY(0); const f = Math.sqrt(Math.max(0, 1 - pie * pie)); ru.en(x, k1, QG); w0.x += (k1.x - w0.x) * f; w0.z += (k1.z - w0.z) * f; const ang = Math.atan2(X.x * d0.x + Z.x * d0.z, X.z * d0.x + Z.z * d0.z); M0.compose(en(w0.x, sal(w0.x, w0.z) + 0.3, w0.z), QG.setFromAxisAngle(ARRIBA, ang), k1.set(9 + 37 * f, 1, 26 + 20 * f)); mancha.matrix.copy(M0); mancha.matrixWorldNeedsUpdate = true; uPisa.value = sm(toca - 60, toca, x); }
    if (x > suelta && x < 200) { N.forEach((o, i) => { const w = polvo.L[i]!, k = (s - o.s) / 80; if (k < 0 || k > o.dur) w.op = 0; else { const a = 1 - Math.exp(-k * 1.4); nube(w, i, o.p.x + o.v.x * a, o.p.y + o.v.y * a + k * 1.5, o.p.z + o.v.z * a, o.r * (0.55 + 1.15 * Math.sqrt(k)), o.op * sm(0, 0.1, k) * (1 - sm(o.dur * 0.35, o.dur, k)), 6 + k * 14, k * 0.16); } }); polvo.pinta(cam); } else polvo.mesh.visible = false;
    if (x < 200) { const top = cuerpo(2, 1, ce, b).y, n = humo.L.length; humo.L.forEach((w, i) => { const k = (((seg / 34 + i / n) % 1) + 1) % 1, a = i * 2.4, r = 95 * (0.4 + k * 0.7) * ((i * 0.618) % 1); nube(w, i, P.x + (Math.cos(a) * r + k * k * 330) * g, P.y + (top - 45 + k * 470) * g, P.z + (Math.sin(a) * r + k * k * 120) * g, (66 + k * 95) * g, 0.95 * sm(0, 0.07, k) * (1 - sm(0.62, 1, k)), 10 + k * 40, k * k * 0.5); }); humo.pinta(cam); } else humo.mesh.visible = false;
    // lo que se oye, tiembla y salta, solo yendo hacia delante
    if (s > ant && s - ant < 40) {
      const pasa = (m: number) => ant < E + m && x >= m, lado = 0.6; if (pasa(cruje)) { q.suena('crujido', lado, 30); q.suena('barrier', lado, 120); q.tiembla(0.35); } if (pasa(cruje + 60)) { q.suena('crujido', lado, 12); q.tiembla(0.3); } if (pasa(suelta)) { q.suena('shatter', lado, 40); q.suena('collapse', lado, 70); q.tiembla(0.6); }
      if (pasa(toca)) { q.suena('boom', lado, 14); q.suena('collapse', lado, 30); q.tiembla(1.1); } if (pasa(toca + 46)) { q.suena('barrier', lado, 40); q.tiembla(0.5); } if (pasa(golpe)) { q.suena('crash', 0.3, 60); q.suena('boom', 0.3, 60); q.tiembla(0.6); } if (pasa(golpe + 120)) q.suena('collapse', 0.5, 120);
      for (let i = 0, m = tumba + 40; i < 12; i++, m += 26 - i * 1.7) if (m < quieto - 8 && pasa(m)) q.suena('barrier', i % 2 ? 0.3 : -0.3, 110 - i * 8); if (pasa(quieto - 4)) { q.suena('boom', 0, 8); q.suena('collapse', 0, 40); q.tiembla(1.2); q.foto(); } for (const o of caidas) if (o.r > 6 && pasa(o.s - E)) q.suena('barrier', lado, 90);
      const nc = MOVIL ? 6 : 16; if (x > cruje && x < suelta + 30) { ru.en(x, w0, QG); w1.set(Math.cos(seg * 9) * 38, Math.sin(seg * 9) * 38, -11).applyQuaternion(QG).add(w0).applyMatrix4(MC); q.polvo.P.emit({ p: w1, n: nc, v: vel.copy(mw).multiplyScalar(16), vel: 16, spread: 1.4, color: chispa, size: 0.8, life: 1.3, grav: 30, drag: 0.3, stretch: 0.04 }); }
      if (dura && x < quieto - 12) { ru.toca(x, w0); w0.applyMatrix4(MC); w0.y += 0.8; const lejos = Math.min(3, 1 + w0.distanceTo(cam) / 160); vel.copy(Z).multiplyScalar(x < tumba ? 34 : 0).add(v3(0, 16, 0)); q.polvo.P.emit({ p: w0, n: nc, v: vel, vel: 13, spread: 1.6, color: chispa, size: 0.22 * lejos, life: 0.8, grav: 34, drag: 0.4, stretch: 0.04 }); q.polvo.P.emit({ p: w0, n: nc / 2, v: vel, vel: 12, spread: 4, color: blanca, alpha: 0.45, size: 2.2 * lejos, life: 1, grav: 26, drag: 0.6 }); }
    }
    ant = s; if (x > toca && x < quieto) q.retumba(x < golpe ? 0.4 : 0.3 + 0.35 * sm(golpe, quieto, x));
  } };
}
const uPisa = shared(0), QG = new THREE.Quaternion(), EJE = v3(0, 0, 1), ARRIBA = v3(0, 1, 0);

/** Vuelta de los ventiladores de los lados. */
const uSopla = shared(0), uSoplaA = shared(0);
/** Los ventiladores que soplan de costado en Contracorriente. */
function soplo(t: Taller, pl: Plano, tira: (() => void)[], rnd: () => number) {
  const P: number[] = [], A: number[][] = [[], [], []], C: number[] = [], NP = 5, S: { s: number; d: number; r: number }[] = [];
  for (const [a, z, v] of HELICES.aire) for (let s = a + 25; s < z; s += 68) S.push({ s, d: v > 0 ? -1 : 1, r: 15 });
  for (const f of S) {
    const M = t.marco(f.s, f.d * (f.r * 0.62 + 21), 7, 0, -f.d * 0.86), e = M.elements, ejes = [[e[12]!, e[13]!, e[14]!], [e[0]!, e[1]!, e[2]!], [e[4]!, e[5]!, e[6]!]] as const, R = f.r;
    for (let k = 0; k < NP; k++) { const g = new THREE.BoxGeometry(R * 0.86, R * 0.34, 0.7, 6, 2, 1).toNonIndexed().translate(R * 0.53, 0, 0), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / R, y = p.getY(i) * (0.7 + 0.4 * Math.sin(Math.min(1, u * 1.1) * Math.PI)); p.setXYZ(i, p.getX(i), y, p.getZ(i) + y * Math.tan(0.7 - u * 0.4)); } g.rotateZ((k * 6.28319) / NP); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); ejes.forEach((q, n) => A[n]!.push(...q)); C.push(Math.hypot(p.getX(i), p.getY(i)) > R * 0.84 ? 1 : 0); } }
    const L: Pieza[] = [], n = 26, an = R * 1.05; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, c = ((i + 1.03) / n) * 6.28319; L.push({ slot: 'metal_painted', g: prep(beam(v3(Math.cos(a) * an, Math.sin(a) * an, 0), v3(Math.cos(c) * an, Math.sin(c) * an, 0), R * 0.24, R * 0.07), rnd()), tint: 0xd0a860, tile: 9, panel: 5 }); if (i % 4 === 0) L.push({ slot: 'fuego', g: prep(box(0.6, 1.4, 0.6, v3(an - 1.2, 0, R * 0.13)), rnd()).rotateZ(a) }); } L.push({ slot: 'steel', g: prep(new THREE.SphereGeometry(R * 0.13, 16, 10), rnd(), false), tile: 6 }); for (const a of [0.5, 2.6, 4.7]) L.push({ slot: 'steel', g: prep(beam(v3(Math.cos(a) * an, Math.sin(a) * an, -R * 0.11), v3(0, 0, -R * 0.11), R * 0.05), rnd()), tile: 6 });
    const suelo = pl.suelo(e[12]!, e[14]!) - e[13]! - 4; for (const d of [-1, 1]) L.push({ slot: 'steel', g: prep(beam(v3(d * an * 0.75, -an * 0.66, 0), v3(d * an * 0.95, suelo, -R * 0.2), R * 0.09), rnd()), tint: 0xa89c90, tile: 8 }); t.gigante(L, M, { poda: false, sombra: false });
  }
  const monta = (p: number[], a: number[][], m: THREE.Material, n: string) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); a.forEach((x, i) => g.setAttribute('aE' + i, new THREE.Float32BufferAttribute(x, 3))); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.computeVertexNormals(); const h = new THREE.Mesh(g, m); h.name = m.name = n; h.frustumCulled = false; h.matrixAutoUpdate = false; h.castShadow = h.receiveShadow = false; t.root.add(h); tira.push(() => { g.dispose(); m.dispose(); }); return h; };
  const E = [0, 1, 2].map((i) => attribute('aE' + i, 'vec3')) as V[], en = (a: V): V => { const p: V = positionGeometry, x: V = p.x.mul(cos(a)).sub(p.y.mul(sin(a))), y: V = p.x.mul(sin(a)).add(p.y.mul(cos(a))); return E[0].add(E[1].mul(x)).add(E[2].mul(y)).add(E[1].cross(E[2]).mul(p.z)); };
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, flatShading: true }), punta: V = varying(attribute('aPu', 'float')); m.positionNode = Fn(() => { positionPrevious.assign(en(uSoplaA)); return en(uSopla); })(); m.colorNode = mix(vec3(0.62, 0.64, 0.66), vec3(0.8, 0.2, 0.04), punta); m.roughness = 0.5; m.metalness = 0; m.emissiveNode = uFogCol.mul(0.05); const palas = monta(P, A, m, 'palas de los lados'); palas.geometry.setAttribute('aPu', new THREE.Float32BufferAttribute(C, 1));
  return (s: number, seg: number) => { const a = (seg * 1.7) % 6.28319; uSoplaA.value = Math.abs(a - uSopla.value) < 1 ? uSopla.value : a; uSopla.value = a; palas.visible = s > HELICES.aire[0]![0] - 700; };
}

/** Las rejillas que lanzan: parrilla de acero sobre el pozo encendido, con el vapor a presión entre los barrotes. */
function chorros(t: Taller, va: Vapor, rnd: () => number) {
  const cu = (t.env as any).cu, o = new Float64Array(12); for (const c of HELICES.chorros) {
    const an = c.x1 - c.x0, cx = (c.x0 + c.x1) / 2, n = Math.round(c.len / 2.2), en = (s: number, x: number, y: number) => { cu.at(s, x, c.y + y, o, true); return new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); }, L = t.trozo(c.s);
    for (let i = 0; i <= n; i++) L.push({ slot: 'steel', g: prep(box(an, 0.35, 0.8, v3(0, -0.17, 0)).applyMatrix4(en(c.s + (i / n) * c.len, cx, 0)), rnd()), tint: 0xd8d4cc, tile: 4 }); for (const x of [c.x0, cx, c.x1]) for (let s = 2; s < c.len; s += 4) L.push({ slot: x === cx ? 'steel' : 'glow2', g: prep(box(0.5, 0.5, 4.02, v3(0, x === cx ? -0.25 : -0.1, 0)).applyMatrix4(en(c.s + s, x, 0)), rnd()), tile: 4 });
    L.push({ slot: 'glow', g: prep(box(an - 0.6, 0.2, c.len - 1, v3(0, 0, 0)).applyMatrix4(en(c.s + c.len / 2, cx, -0.75)), rnd()) }); for (let s = 3; s < c.len; s += 6) for (let x = c.x0 + 2; x < c.x1; x += 5) va.pon(v3().setFromMatrixPosition(en(c.s + s, x, -0.4)), 2.6, 30, 1.1, 3, v3(0, 0, 0), 0.5, 0.4, rnd);
  }
}

/** Lo que pasa cerca: tuberías que cruzan por encima de la calzada, montones de sal y las luces de dentro de la torre. */
function cercanias(t: Taller, pl: Plano, va: Vapor, rnd: () => number) {
  // sus metros van contados desde cada sección, y ninguna delante de los ventiladores: ahí no cruza nada
  for (const [n, ds] of [[0, 250], [1, 300], [2, 330], [3, 420], [6, 60], [9, 640], [10, 470]] as const) { const s = t.lv.sections[n]!.s + ds, k = pl.en(s), d = rnd() < 0.5 ? -1 : 1, h = 25 + rnd() * 9, X = v3(k.r.x, 0, k.r.z).normalize(), F = v3(k.f.x, 0, k.f.z).normalize(), at = (l: number, y: number, f: number) => k.p.clone().addScaledVector(X, l * d).addScaledVector(F, f).add(v3(0, y, 0)), a = at(46, 0, 0), b = at(-52, 0, 26), ya = pl.suelo(a.x, a.z) - k.p.y - 5, yb = pl.suelo(b.x, b.z) - k.p.y - 5, L: Pieza[] = [];
    for (const e of [0, 9]) L.push({ slot: 'metal_painted', g: prep(trunk([at(46, ya, e), at(46, h * 0.5, e), at(41, h, e), at(0, h + 3, 13 + e), at(-47, h, 26 + e), at(-52, h * 0.5, 26 + e), at(-52, yb, 26 + e)], () => (e ? 1.7 : 3), 40, 12, 0, 3), rnd(), false), tint: e ? 0xb04a2a : 0xd8dcd8, tile: 8 }); for (const l of [-30, -10, 12, 32]) L.push({ slot: 'rust', g: prep(new THREE.TorusGeometry(3.3, 0.6, 6, 16).rotateY(Math.PI / 2).applyMatrix4(new THREE.Matrix4().makeBasis(X, v3(0, 1, 0), F.clone().negate()).setPosition(at(l * 1, h + 3 - Math.abs(l) * 0.05, 13 - l * 0.28))), rnd(), false), tile: 5 });
    for (const p of L) if (!t.pisa(p.g, 2)) t.trozo(s).push(p); const w = at(44, h * 0.8, 0); va.pon(w, 5, 26, 3, 4, v3(10, 0, 4), 0.6, 0.3, rnd); }
  for (let s = 40; s < t.lv.length + 200; s += 26) { const k = pl.en(s), d = (rnd() < 0.5 ? -1 : 1) * (30 + rnd() ** 2 * 170), p = k.p.clone().addScaledVector(k.r, d), y = pl.suelo(p.x, p.z), h = 5 + rnd() * 15; if (Math.abs(pl.cae(p.x, p.z) - 0.5) < 0.49 || pl.hueco(v3(p.x, y + h, p.z), h * 1.6 + 20, 8, 20)) continue; t.trozo(s).push({ slot: 'snow', g: prep(new THREE.ConeGeometry(h * 1.5, h, 14, 3).translate(p.x, y + h / 2 - 0.4, p.z), rnd(), false), tint: 0xfff4e8, tile: 7 }); }
}

const monta: Propio = (t: Taller, q: Presta) => {
  const rnd = mulberry(5207), pl = new Plano(t), tira: (() => void)[] = [], va = new Vapor(), focos = new Focos(); salar(t, pl, tira); cintas(t, tira);
  // la torre de la bajada: su centro es el de la espiral
  const [a, z] = HELICES.torre, C = v3(); { let n = 0; for (const k of pl.P) if (k.s > a + 130 && k.s < a + 130 + 1090 * 0.72) { const m = pl.en(k.s); C.add(v3(m.p.x + m.r.x * 174, 0, m.p.z + m.r.z * 174)); n++; } C.multiplyScalar(1 / n); }
  let y0 = 1e9; for (const k of pl.P) if (k.s > a && k.s < z) y0 = Math.min(y0, k.p.y); y0 -= 14; const RT = 262, HT = 560, MT = T(C.x, y0, C.z), dentro: Pieza[] = []; for (let h = 0; h < 6; h++) for (let i = 0; i < 40; i++) { const g = (i / 40) * 6.28319, y = 26 + h * 46, r = RT * talle((y - HT * 0.055) / (HT * 0.945)) - 7, p = v3(Math.cos(g) * r, y, Math.sin(g) * r); if (!pl.hueco(p.clone().add(v3(C.x, y0, C.z)), 27, 10, 24)) dentro.push({ slot: h % 2 ? 'glow' : 'fuego', g: prep(box(1.6, 7, 9, v3(0, 0, 0)).rotateY(-g).translate(p.x, p.y, p.z), rnd()) }); }
  t.gigante(dentro, MT, { poda: false, sombra: false });
  // en el fondo, tumbado y mirando al cielo, el ventilador que hace el tiro
  const fondo: Pieza[] = []; for (let k = 0; k < 9; k++) { const g = new THREE.BoxGeometry(104, 1.6, 34, 8, 1, 2).translate(66, 0, 0), p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getZ(i) * (0.55 - p.getX(i) * 0.0028)); fondo.push({ slot: 'metal_painted', g: prep(g.rotateY((k * 6.28319) / 9), rnd()), tint: k % 3 ? 0xd0d4d4 : 0xff8a3a, tile: 12, panel: 8 }); } fondo.push({ slot: 'steel', g: prep(new THREE.SphereGeometry(20, 24, 12).scale(1, 0.6, 1), rnd(), false), tile: 9 }); const MF = T(C.x, y0 + 13, C.z), tumbado = t.gigante(fondo, MF, { poda: false, sombra: false })!, GF = new THREE.Matrix4();
  t.gigante(torre(RT, HT, { rnd, dentro: true, n: 84, m: 40, fuera: (p) => pl.hueco(p.clone().add(v3(C.x, y0, C.z)), 27, 10, 26) }), MT, { poda: false });
  focos.pon(v3(C.x, y0, C.z), RT, HT, 26, (p) => pl.hueco(p, 34, 10, 30));
  va.pon(v3(C.x, y0 + HT - 60, C.z), 150, 560, 30, 26, v3(420, 0, 160), 1, 0.55, rnd); va.pon(v3(C.x, y0 - 10, C.z), 60, 230, 13, 12, v3(0, 0, 0), 0.5, 0.8, rnd);
  // las demás, a los dos lados y delante, cada una con su columna de vapor
  // donde antes caía la torre se sigue sin plantar nada, y se gastan los mismos sorteos (derrumbe viejo y sus cinco ventiladores): así el resto del salar queda como estaba
  const mon = moneda(t, pl, q, mulberry(6202), tira), viejo = pl.en(HELICES.hueco - 285), cae = { P: viejo.p.clone().addScaledVector(v3(viejo.r.x, 0, viejo.r.z).normalize(), RC * 0.6), R: RC }, S: [number, number, number][] = [[C.x, C.z, RT + 60], [cae.P.x, cae.P.z, cae.R + 90]]; for (let k = 0; k < 24372; k++) rnd(); let i = 0; cercanias(t, pl, va, rnd); chorros(t, va, rnd); for (let k = 0; k < 195; k++) rnd(); const soplan = soplo(t, pl, tira, rnd);
  // entre la pista y la torre que cae no se planta ninguna: se la ve desde la salida
  const corta = (x: number, w: number, R: number, cP = cae.P) => [0, 500, 1000, 1500, 3000, 3400, 3800, 4200].some((s) => { const k = pl.en(s).p, ux = cP.x - k.x, uz = cP.z - k.z, f = ((x - k.x) * ux + (w - k.z) * uz) / (ux * ux + uz * uz); return f > 0.02 && f < 1.25 && Math.hypot(k.x + ux * f - x, k.z + uz * f - w) < R + cae.R * 1.7 * f + 20; });
  // detrás de la hélice grande y alrededor de la torre que cae, cielo limpio
  const grande = t.lv.blades.find((b) => b.r1 > 90)!, k0 = pl.en(grande.s - 260), tapa = (x: number, w: number, R: number) => { const dx = x - k0.p.x, dz = w - k0.p.z, f = dx * k0.f.x + dz * k0.f.z, l = dx * k0.r.x + dz * k0.r.z; return f > 60 && f < 1500 && Math.abs(l) < f * 0.5 + R; };
  for (let s = 150; s < t.lv.length + 300; s += 215) for (let e = 0; e < 14; e++) { const k = pl.en(s), d = (i % 2 ? 1 : -1) * (190 + rnd() * (e < 7 ? 420 : 1100)), H = 150 + rnd() ** 1.6 * 330, R = H * 0.4, x = k.p.x + k.r.x * d + k.f.x * 240, w = k.p.z + k.r.z * d + k.f.z * 240; if (tapa(x, w, R) || corta(x, w, R) || pl.lejos(x, w) < R + 45 || Math.abs(pl.cae(x, w) - 0.5) < 0.49 || S.some(([p, r, c]) => Math.hypot(p - x, r - w) < c + R + 40)) continue;
    S.push([x, w, R]); const y = pl.suelo(x, w), T1 = torre(R, H, { rnd, n: 30, m: 12 }); if (Math.hypot(x - mon.P.x, w - mon.P.z) < R + RC + 40 || corta(x, w, R, mon.P)) { for (let k = 0; k < 40; k++) rnd(); i++; break; } t.gigante(T1, T(x, y, w), { poda: false }); if (pl.lejos(x, w) < R + 420) focos.pon(v3(x, y, w), R, H, 14); va.pon(v3(x, y + H - R * 0.3, w), R * 0.62, H * 1.5, 24 + rnd() * 8, 13, v3(H * 0.9, 0, H * 0.35), 1, 0.3, rnd); i++; break; }
  // respiraderos a ras de pista: chorros cortos a los lados que se atraviesan con la vista, nunca con la calzada
  for (let s = 60; s < t.lv.length; s += 70 + rnd() * 90) { const k = pl.en(s), d = (rnd() < 0.5 ? -1 : 1) * (34 + rnd() * 40), p = k.p.clone().addScaledVector(k.r, d), y = pl.suelo(p.x, p.z); if (pl.hueco(p, 26) || (s > grande.s - 300 && s < grande.s + 40)) continue; va.pon(v3(p.x, y, p.z), 9, 60 + rnd() * 40, 4.5, 4, v3(14, 0, 6), 0.55, 0.4, rnd); }
  // Contracorriente: el viento de costado arrastra sal a ras de calzada, de los ventiladores al otro lado
  for (const [de, a1, v] of HELICES.aire) for (let s = de - 10; s < a1; s += 9) { const k = pl.en(s), d = v > 0 ? 1 : -1, p = k.p.clone().addScaledVector(k.r, -d * (34 + rnd() * 10)); va.pon(v3(p.x, k.p.y - 3 + rnd() * 3, p.z), 5 + rnd() * 5, 6, 2.2, 3, v3(k.r.x * d * 95, 0, k.r.z * d * 95), 0.55, 0.6, rnd); }
  focos.monta(t, tira); va.monta(t, tira); sombra(t, grande, tira);
  let antes = 0; const H = t.lv.blades.filter((b) => b.propio).map((b) => ventilador(t, pl, b, rnd));
  return { mueve: (s, seg, cam) => { const st = q.estado(); mon.mueve(s, seg, cam); soplan(s, seg); if (s > antes && s - antes < 40) for (const h of H) if (h.b.s > antes && h.b.s <= s) { const k = h.b.r1 / 56; q.suena('pasa', h.b.dir * 0.6, 50 - k * 35); q.tiembla(k * 0.5); q.empuja(k * 2.5); } antes = s; tumbado.visible = s > a - 700 && s < z + 100; tumbado.matrix.multiplyMatrices(MF, GF.makeRotationY(seg * 0.9)); tumbado.matrixWorldNeedsUpdate = true; if (st) { for (const h of H) h.pon(bladeAngle(h.b, st.t, t.lv.bpm)); uGiro.value = bladeAngle(grande, st.t, t.lv.bpm) % (Math.PI * 2); } }, tira: () => { for (const f of tira) f(); } };
};
export default monta;
