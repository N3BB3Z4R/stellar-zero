// Colada (w5l3): el volcán de metal fundido. Un valle de basalto con un río encendido, el cono, su garganta con el metal que sube detrás de la nave, el lago, el bucle que se funde y las fuentes del final.
// El terreno es un mapa de alturas por filas de z (la pista va siempre hacia -z salvo en la vuelta y en el bucle). Lo que se mueve depende del metro de la nave: igual al reaparecer y en la repetición.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Presta, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { COLADA as C } from '../levels/nuevos/w5l3.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { lee } from '../render/dibujo-agua.ts';
import { shipMask } from '../render/pipeline.ts';
import { shared } from '../render/shared.ts';
import { fbm, mulberry, ridge } from '../render/geo.ts';
import { flechas } from '../render/materials.ts';
const { Fn, abs, attribute, cameraPosition, dFdx, dFdy, cross, dot, exp, float, fract, length, max, min, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, sin, smoothstep, step, time, varying, vec2, vec3, Discard } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const PZ = 16, /** la garganta por dentro */ RG = 208;
/** Metro de la nave, alto del metal en la garganta, cuánto ha reventado el volcán y hasta dónde está fundido el bucle. */
const uS = shared(0), uPoza = shared(-1e4), uRevienta = shared(0), /** la crecida del duelo: metros que sube el río y desde qué metro suyo */ uCrece = shared(0), uCreceS = shared(1e6), /** lo que se ve del techo de ceniza, dentro del bucle */ uTecho = shared(0);

const aire = (c: V, l: V, d: V): V => mix(mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.8)), c, exp(l.mul(uFogD).mul(-1.1)));
/** Metal fundido: placas de escoria negra que corren sobre el amarillo. `p` en metros, y es hacia donde corre. `vivo`, de 0 (costra) a 1 (recién abierto). */
const metal = (p: V, vivo: V, cerca: V): V => {
  const a: V = lee(p, 150, 260).toVar(), q: V = p.add(a.xy.sub(0.5).mul(26)).toVar(), b: V = lee(q, 62, 95, 0.31).toVar(), c: V = lee(q, 19, 27, 0.67).toVar();
  const red: V = b.w.mul(0.75).add(c.w.mul(0.45).mul(cerca)).add(a.z.sub(0.5).mul(1.1)).add(vivo.mul(0.55)).toVar(), k: V = smoothstep(0.28, 1.05, red).toVar();
  const costra: V = mix(vec3(0.016, 0.012, 0.014), vec3(0.075, 0.05, 0.045), c.z.mul(b.z).mul(1.6));
  return costra.add(vec3(1.5, 0.085, 0.006).mul(smoothstep(0.02, 0.4, k))).add(vec3(2.9, 0.62, 0.035).mul(smoothstep(0.34, 0.82, k))).add(vec3(1.9, 1, 0.16).mul(smoothstep(0.8, 1.05, k)));
};

/** El valle: por dónde va el río y a qué altura, fila a fila de z, y las muestras de la pista que el terreno tiene que respetar. */
class Valle {
  z0: number; n: number; X: number[] = []; Y: number[] = []; W: number[] = []; S: number[] = []; K = new Map<number, number[]>(); T: number[] = []; g = v3(); /** el volcán hijo, al final del valle */ h = v3(); base = 0; boca = 0; lv: Level;
  constructor(t: Taller) {
    const cu: Curve = (t.env as any).cu, lv = (this.lv = t.lv), o = new Float64Array(12), fin = lv.length + 1100; this.z0 = 260;
    const filas: ([number, number, number] | undefined)[] = []; let zm = 0;
    for (let s = -190; s < fin; s += 4) {
      const y = t.hy(Math.max(0, Math.min(lv.length, s))); cu.at(s, 0, y, o, true); this.T.push(o[0]!, o[1]!, o[2]!); const i = this.T.length / 3 - 1; if (o[7]! > 0.7) { const c = this.clave(o[0]!, o[2]!); (this.K.get(c) ?? this.K.set(c, []).get(c)!).push(i); }
      if (s > C.horno - 10 && s < C.hornoFin + 10 || s > C.bucle - 30 && s < C.bucleFin + 30) continue; const f = Math.round((this.z0 - o[2]!) / PZ); if (f >= 0 && !filas[f]) filas[f] = [o[0]!, o[1]!, s]; zm = Math.min(zm, o[2]!);
    }
    this.n = Math.ceil((this.z0 - zm) / PZ) + 1; let a = filas.findIndex((q) => q); for (let i = 0; i < this.n; i++) { if (filas[i]) { a = i; continue; } let b = i; while (b < this.n && !filas[b]) b++; const p = filas[a]!, q = filas[b] ?? p, k = b > a ? Math.max(0, (i - a) / (b - a)) : 0; filas[i] = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; }
    const F = filas as [number, number, number][], en = (i: number) => F[Math.max(0, Math.min(this.n - 1, i))]!;
    { const q = en(this.n - 1); this.h.set(q[0], q[1] - 20, this.z(this.n - 1) + 40); }
    // el centro de la vuelta y su boca
    const c = v3(), p = v3(), m = 24; for (let i = 0; i < m; i++) { cu.at(C.horno + 140 + ((C.hornoFin - C.horno - 280) * i) / m, 0, 0, o); c.add(p.set(o[0]!, 0, o[2]!)); } this.g.copy(c.divideScalar(m)); cu.at(C.horno, 0, t.hy(C.horno), o); this.base = o[1]! - 16; cu.at(C.hornoFin, 0, t.hy(C.hornoFin), o); this.boca = o[1]!;
    for (let i = 0; i < this.n; i++) { let x = 0, y = 1e9; for (let k = -7; k <= 7; k++) x += en(i + k)[0]; const s = F[i]![2]; for (let k = -4; k <= 4; k++) y = Math.min(y, en(i + k)[1]); const lago = sm(C.lago - 260, C.lago + 20, s) * sm(C.bucleFin + 180, C.bucleFin - 20, s); this.X.push(x / 15); this.Y.push(y - 15 + 9 * lago); this.S.push(s); this.W.push(46 + 130 * lago + 26 * sm(C.duelo - 100, C.duelo + 500, s) + 10 * Math.sin(i * 0.17)); }
    for (let q = 0; q < 3; q++) { const y = [...this.Y]; for (let i = 0; i < this.n; i++) { let a2 = 0; for (let k = -3; k <= 3; k++) a2 += y[Math.max(0, Math.min(this.n - 1, i + k))]!; this.Y[i] = Math.min(y[i]!, a2 / 7); } }
  }
  private clave(x: number, z: number) { return (Math.floor(x / 60) + 4000) * 10000 + Math.floor(z / 60) + 4000; }
  z(i: number) { return this.z0 - i * PZ; }
  /** Lo que queda por debajo de la pista en ese punto: el terreno no puede subir de ahí. */
  techo(x: number, z: number) { let m = 1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of this.K.get(this.clave(x + i * 60, z + j * 60)) ?? []) { const d = Math.hypot(this.T[k * 3]! - x, this.T[k * 3 + 2]! - z); m = Math.min(m, this.T[k * 3 + 1]! - 13 + Math.max(0, d - 24) * 1.7); } return m; }
  /** Alto del terreno a `l` metros del río en la fila i. */
  alto(i: number, l: number) {
    const x = this.X[i]! + l, z = this.z(i), d = Math.abs(l) - this.W[i]!, y = this.Y[i]!, r = Math.hypot(x - this.g.x, z - this.g.z), e = Math.max(0, d);
    let h = d < 0 ? y - 5 : y - 5 + Math.min(24, d * 0.9) + e * 0.1 + fbm(x * 0.013, z * 0.013, 3, 4) * Math.min(34, e * 0.6) + ridge(x * 0.0042, z * 0.0042, 9, 5) * (210 + 330 * sm(900, 2600, d)) * sm(70, 620, d) * (1 - 0.5 * sm(900, 400, r));
    // el cono, abierto por donde pasa el río
    const top = this.boca + 26 + fbm(x * 0.02, z * 0.02, 7, 3) * 26, cono = top - Math.max(0, r - RG) * 0.36 - Math.max(0, r - RG - 420) * 0.16 + (ridge(x * 0.011, z * 0.011, 5, 4) - 0.4) * 34 * sm(RG, RG + 120, r); h = Math.max(h, Math.min(cono, y + e * (z > this.g.z ? 2.6 : 0.9)));
    const u = Math.hypot(x - this.h.x, z - this.h.z); h = Math.max(h, this.h.y + 330 - Math.max(0, u - 70) * 0.62 + (ridge(x * 0.009, z * 0.009, 2, 4) - 0.4) * 60 * sm(60, 200, u) - 90 * sm(70, 20, u));
    return Math.min(h, this.techo(x, z));
  }
}

function pinta(t: Taller, g: THREE.BufferGeometry, m: THREE.Material, n: string) { const q = new THREE.Mesh(g, m); q.name = n; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.matrixAutoUpdate = false; t.root.add(q); return q; }
const geo = (P: number[], I: number[], A?: number[], w = 4) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (A) g.setAttribute('aCol', new THREE.Float32BufferAttribute(A, w)); g.setIndex(I); g.computeVertexNormals(); return g; };
const M = new Map<string, THREE.Material>(), mat = (k: string, f: () => THREE.Material) => { let m = M.get(k); if (!m) M.set(k, (m = f())); return m; };

/** Río y lago: `aCol` lleva metros a un lado, metros a lo largo, ancho y si es lago. */
const pielRio = () => mat('rio', () => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; m.positionNode = Fn(() => { const p: V = positionGeometry.add(vec3(0, uCrece.mul(smoothstep(0, 260, attribute('aCol', 'vec4').y.sub(uCreceS))), 0)).toVar(); positionPrevious.assign(p); return p; })(); m.colorNode = Fn(() => {
  shipMask.assign(0.2); const q: V = varying(attribute('aCol', 'vec4')), d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), cerca: V = smoothstep(700, 60, l).toVar(), orilla: V = smoothstep(26, 2, q.z.sub(abs(q.x))).toVar(), centro: V = smoothstep(0.8, 0.1, abs(q.x).div(q.z));
  return aire(metal(vec2(q.x, q.y.sub(time.mul(mix(float(19), float(5), q.w)))), centro.mul(0.08).add(orilla.mul(0.12)).sub(q.w.mul(0.34)), cerca), l, d0.div(l)); })(); return m; });

/** Basalto: negro, con la luz del río por debajo, grietas encendidas cerca del metal y, en la garganta, la marca al rojo de por dónde acaba de pasar. `aCol.x`, metros sobre el metal más cercano. */
const pielRoca = () => mat('roca', () => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; m.colorNode = Fn(() => {
  shipMask.assign(0.2); const q: V = varying(attribute('aCol', 'vec4')), w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), n0: V = normalize(varying(attribute('normal', 'vec3'))).toVar(), lado: V = smoothstep(0.75, 0.45, abs(n0.y)).toVar();
  const uvR: V = mix(w.xz, vec2(w.x.add(w.z), w.y.mul(1.25)), lado).toVar(), a: V = lee(uvR, 118, 118).toVar(), b: V = lee(uvR, 31, 31, 0.3).toVar(), c: V = lee(uvR, 8.5, 8.5, 0.6).toVar(), cerca: V = smoothstep(420, 40, l).toVar();
  const n: V = normalize(n0.add(vec3(a.x.sub(0.5), b.z.sub(0.5).mul(0.3), a.y.sub(0.5)).mul(0.9)).add(vec3(b.x.sub(0.5), 0, b.y.sub(0.5)).mul(0.8)).add(vec3(c.x.sub(0.5), 0, c.y.sub(0.5)).mul(cerca).mul(0.6))).toVar();
  const base: V = mix(vec3(0.018, 0.018, 0.023), vec3(0.095, 0.085, 0.092), a.z.mul(0.5).add(b.z.mul(0.5)).mul(c.z.add(0.5))).toVar(), sobre: V = q.y.mul(w.y.sub(uPoza)).add(q.y.oneMinus().mul(q.x)).toVar();
  const luz: V = uFogSun.mul(max(dot(n, uSun), 0)).mul(2.6).add(uZen.mul(n.y.mul(0.5).add(0.5)).mul(1.3)).add(uFogCol.mul(0.6)).toVar(), rojo: V = vec3(1, 0.2, 0.025).mul(exp(max(sobre, 0).mul(mix(float(-0.034), float(-0.07), q.y)))).mul(n.y.mul(-0.35).add(0.75)).mul(2.1);
  const grieta: V = smoothstep(0.42, 0.9, b.w.mul(0.7).add(a.w.mul(0.5))).mul(exp(max(sobre, 0).mul(-0.11))).mul(0.75).toVar(), brasa: V = exp(max(sobre, 0).mul(-0.3)).mul(1.1);
  return aire(base.mul(luz.add(rojo)).add(vec3(3.2, 0.5, 0.03).mul(grieta.add(brasa.mul(c.z)))), l, d0.div(l)); })(); return m; });

function terreno(t: Taller, v: Valle) {
  const X: number[] = []; for (let k = -24; k <= 24; k++) { const e = Math.abs(k / 24); X.push(Math.sign(k) * (300 * e + 700 * e * e * e)); } for (const e of [1400, 1950, 2700, 3700]) { X.unshift(-e); X.push(e); } const P: number[] = [], A: number[] = [], I: number[] = [], w = X.length;
  for (let i = 0; i < v.n; i++) { for (const l of X) { const x = v.X[i]! + l, h = v.alto(i, l); P.push(x, h, v.z(i)); A.push(h - (Math.abs(v.z(i) - v.g.z) < RG + 40 ? v.base : v.Y[i]!) + Math.max(0, Math.abs(l) - v.W[i]!) * 0.35, 0, 0, 0); } if (i) for (let k = 0; k < w - 1; k++) { const a = (i - 1) * w + k, b = a + w, x = v.X[i]! + (X[k]! + X[k + 1]!) / 2; if (Math.hypot(x - v.g.x, v.z(i) + 8 - v.g.z) < RG - 12) continue; I.push(a, a + 1, b, b, a + 1, b + 1); } }
  pinta(t, geo(P, I, A), pielRoca(), 'basalto');
  const P2: number[] = [], A2: number[] = [], I2: number[] = [], K = 8; for (let i = 0; i < v.n; i++) { for (let k = -K; k <= K; k++) { const l = (k / K) * (v.W[i]! + 26); P2.push(v.X[i]! + l, v.Y[i]!, v.z(i)); A2.push(l, i * PZ, v.W[i]!, sm(C.lago - 260, C.lago, v.S[i]!) * sm(C.bucleFin + 180, C.bucleFin, v.S[i]!)); } if (i) for (let k = 0; k < 2 * K; k++) { if (v.z(i) < v.g.z + RG && v.z(i - 1) > v.g.z - RG) continue; const a = (i - 1) * (2 * K + 1) + k, b = a + 2 * K + 1; I2.push(a, a + 1, b, b, a + 1, b + 1); } }
  pinta(t, geo(P2, I2, A2), pielRio(), 'río de metal');
}

/** La garganta del volcán: el tubo de roca, los zunchos de hierro que dejaron los de la fundición y la poza que sube. Donde pasa la pista, se abre. */
function garganta(t: Taller, v: Valle, mueve: ((s: number) => void)[]) {
  const P: number[] = [], A: number[] = [], I: number[] = [], N = 112, H = 22, y0 = v.base - 30, y1 = v.boca + 30, cerca = (x: number, y: number, z: number, r: number) => { for (let k = 0; k < v.T.length; k += 3) if (Math.abs(v.T[k + 1]! + 6 - y) < r && Math.hypot(v.T[k]! - x, v.T[k + 2]! - z) < r) return true; return false; };
  for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) { const a = ((i % N) / N) * Math.PI * 2, y = y0 + ((y1 - y0) * j) / H, r = RG + 4 + (ridge(Math.cos(a) * 3, y * 0.02, Math.sin(a) * 3 + 5, 4) - 0.4) * -16 + (j === H ? 14 : 0); P.push(v.g.x + Math.cos(a) * r, y, v.g.z + Math.sin(a) * r); A.push(0, 1, 0, 0); }
  for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1, m = [0, 1, 2].map((q) => (P[a * 3 + q]! + P[(b + 1) * 3 + q]!) / 2) as [number, number, number]; if (cerca(...m, 31)) continue; I.push(a, a + 1, b, b, a + 1, b + 1); }
  pinta(t, geo(P, I, A), pielRoca(), 'garganta');
  const r = mulberry(53), L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint?: number, tile = 8) => L.push({ slot, g: prep(g, r()), tint, tile }), en = (a: number, R: number, y: number) => v3(Math.cos(a) * R, y, Math.sin(a) * R), alto = v.boca - v.base;
  for (let y = 26; y < alto + 20; y += 34) for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832, b = ((i + 1) / 40) * 6.2832, q = en((a + b) / 2, RG - 5, y).add(v.g); if (cerca(q.x, v.base + y, q.z, 30)) continue; p('rust', beam(en(a, RG - 5, y), en(b, RG - 5, y), 3.4), 0xb08068); if (i % 2) p('fuego', box(1.4, 3, 1.4, en(a, RG - 8, y + 3)), undefined, 2); }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832; for (let y = 0; y < alto + 10; y += 34) { const q = en(a, RG - 6, y + 17).add(v.g); if (!cerca(q.x, v.base + y + 17, q.z, 32)) p('metal_plate', beam(en(a, RG - 6, y), en(a, RG - 6, y + 34), 4.6), 0x9c8c84); } }
  t.gigante(L, new THREE.Matrix4().setPosition(v.g.x, v.base, v.g.z), { sombra: false, poda: false });
  const D = new THREE.CircleGeometry(RG + 6, 72).rotateX(-Math.PI / 2), n = D.attributes.position!, a4 = new Float32Array(n.count * 4); for (let i = 0; i < n.count; i++) { a4[i * 4] = n.getX(i); a4[i * 4 + 1] = n.getZ(i); a4[i * 4 + 2] = RG; a4[i * 4 + 3] = 0.6; } D.setAttribute('aCol', new THREE.BufferAttribute(a4, 4)); const poza = pinta(t, D, pielRio(), 'poza');
  mueve.push((s) => { const k = Math.max(0, Math.min(1, (s - C.horno) / (C.hornoFin - C.horno))), i = Math.max(0, Math.min(v.T.length / 3 - 1, Math.round((s + 190) / 4))) * 3, y = s < C.horno ? v.base + 1 : s > C.hornoFin ? v.boca - 12 + 30 * sm(C.hornoFin, C.hornoFin + 500, s) : Math.max(v.base + 1, v.T[i + 1]! - 24 + 11 * k); poza.matrix.makeTranslation(v.g.x, y, v.g.z); poza.matrixWorldNeedsUpdate = true; uPoza.value = y; });
}

/** Un plato boca abajo de tres kilómetros sobre el bucle: alto en medio y caído por detrás de las montañas. */
function techo(x: number, y: number, z: number) { const P: number[] = [], A: number[] = [], I: number[] = [], N = 48, H = 9; for (let j = 0; j <= H; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * 6.2832, k = j / H, R = 3000 * k ** 1.3; P.push(x + Math.cos(a) * R, y + 640 - 700 * k ** 3.4, z + Math.sin(a) * R); A.push(Math.cos(a) * R, Math.sin(a) * R, R, 0); if (i && j) { const b = j * (N + 1) + i, c = b - N - 1; I.push(c - 1, c, b - 1, b - 1, c, b); } } return geo(P, I, A); }
const pielTecho = () => mat('techo', () => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.fog = false; m.opacityNode = uTecho; m.colorNode = Fn(() => {
  shipMask.assign(0.2); const q: V = varying(attribute('aCol', 'vec4')), p: V = q.xy.add(vec2(time.mul(14), 0)).toVar(), luz: V = exp(q.z.div(-1500)).toVar(); // el mismo dibujo del lago, cinco veces mayor
  return metal(p.mul(0.2), luz.mul(0.3).sub(0.3), float(1)).mul(luz.mul(0.7)); })(); return m; });

/** El bucle: la pista es nuestra. Chapa fría por delante; por detrás se pone al blanco, se comba y cae. */
function bucle(t: Taller, mueve: ((s: number) => void)[]) {
  const cu: Curve = (t.env as any).cu, P: number[] = [], A: number[] = [], I: number[] = [], o = [0, 0, 0], r = mulberry(8), D: number[] = [];
  const cara = (n: number, m: number, f: (u: number, w: number) => [number, number, number], q: (u: number, w: number) => [number, number]) => { const b0 = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [s, x, y] = f(i / n, j / m), [b, k] = q(i / n, j / m); cu.at(s, x, y, o); P.push(o[0]!, o[1]!, o[2]!); A.push(s, x, b, k); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = b0 + i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } };
  for (const b of t.lv.blocks) { if (!b.propio) continue; const L = b.s1 - b.s0, W = b.x1 - b.x0, n = Math.max(2, Math.round(L / 2.5)), m = Math.max(2, Math.round(W / 2)), T = b.role === 'wall' ? b.th : 1.6; const s = (u: number) => b.s0 + u * L, x = (w: number) => b.x0 + w * W, br = (u: number, w: number): [number, number] => [Math.min(Math.min(u, 1 - u) * L, Math.min(w, 1 - w) * W), b.surf === 'impulso' ? 1 : 0];
    const M3 = b.role === 'wall'; cara(n, m, (u, w) => [s(u), x(w), b.y0], M3 ? () => [9, 3] : br); cara(n, m, (u, w) => [s(u), x(w), b.y0 - T], () => [9, 2]); for (const w of [0, 1]) cara(n, 1, (u, h) => [s(u), x(w), b.y0 - h * T], () => [0, 2]); for (const u of [0, 1]) cara(1, m, (h, w) => [s(u), x(w), b.y0 - h * T], (h) => (M3 ? [h * T, 3] : [0, 2]));
    for (let k = 0; k < L * W * 0.018; k++) { cu.at(s(r()), x(r()), b.y0 - T, o); D.push(o[0]!, o[1]!, o[2]!, s(0.5)); } }
  const pasa: V = uS.sub(attribute('aCol', 'vec4').x), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const q: V = varying(attribute('aCol', 'vec4'));
  m.positionNode = Fn(() => { const a: V = attribute('aCol', 'vec4'), e: V = max(pasa.sub(40), 0).toVar(), n: V = sin(a.x.mul(0.9).add(a.y.mul(1.7))).mul(sin(a.x.mul(0.37).sub(a.y.mul(0.8)))).mul(0.5).add(0.5), cae: V = min(e.mul(e).mul(0.00042).mul(n.mul(1.3).add(0.25)), 46), p: V = positionGeometry.sub(vec3(0, cae, 0)).toVar(); positionPrevious.assign(p); return p; })();
  m.colorNode = Fn(() => { shipMask.assign(0.2);
    const d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), n: V = normalize(cross(dFdx(positionWorld), dFdy(positionWorld))).toVar(), p: V = vec2(q.y, q.x).toVar(), a: V = lee(p, 17, 17).toVar(), b: V = lee(p, 5, 5, 0.4).toVar(), e: V = uS.sub(q.x).toVar(), h: V = smoothstep(2, 46, e.add(a.z.sub(0.5).mul(22)).add(smoothstep(2.8, 0, q.z).mul(24))).toVar(), roto: V = smoothstep(240, 640, e).toVar();
    Discard(a.z.mul(0.5).add(b.w.mul(0.35)).add(b.z.mul(0.2)).lessThan(roto.mul(1.05)));
    const junta: V = smoothstep(0.1, 0.02, min(abs(fract(p.x.div(6).add(0.5)).sub(0.5)).mul(6), abs(fract(p.y.div(5)).sub(0.5)).mul(5))), chapa: V = mix(vec3(0.05, 0.052, 0.06), vec3(0.15, 0.15, 0.165), a.z.mul(0.6).add(b.z.mul(0.4))).mul(junta.mul(0.75).oneMinus());
    const luz: V = uFogSun.mul(max(abs(dot(n, uSun)), 0)).mul(0.55).add(uZen.mul(2)).add(uFogCol).add(vec3(0.6, 0.16, 0.04).mul(max(n.y.negate(), 0))), sup: V = step(q.w, 1.5), filo: V = smoothstep(0.62, 0.4, q.z).mul(smoothstep(0.12, 0.24, q.z)).mul(sup), F = flechas(q.x, fract(q.y.div(6).add(0.5)).sub(0.5).mul(6), float(2.5), 1), imp: V = step(0.5, q.w).mul(sup).mul(F.dib).mul(F.luz.mul(1.3).add(0.3)), raya: V = smoothstep(0.16, 0.1, abs(fract(p.x.div(6).add(0.5)).sub(0.5)).mul(6)).mul(step(0.45, fract(p.y.div(11)))).mul(sup), frio: V = chapa.mul(luz).mul(0.75).add(vec3(0.08, 2.3, 2.9).mul(filo)).add(vec3(1.1, 0.55, 0.05).mul(raya)).add(vec3(0.1, 2.6, 3).mul(imp));
    const red: V = smoothstep(0.35, 0.8, b.w.mul(0.6).add(a.w.mul(0.5)).add(h.mul(0.7)).sub(0.25)), cal: V = vec3(1.7, 0.1, 0.006).mul(h).add(vec3(4.6, 1.1, 0.07).mul(red).mul(h)).add(vec3(5, 4, 1.8).mul(smoothstep(0.75, 1, h.mul(b.z.add(0.45)))));
    const tira: V = smoothstep(0.46, 0.54, abs(fract(q.y.add(q.z).div(3.2)).sub(0.5)).mul(2)), muro: V = mix(vec3(0.03, 0.02, 0.02), vec3(3, 1.5, 0.05), tira);
    return aire(mix(mix(frio, muro, step(2.5, q.w)), cal, smoothstep(0.02, 0.5, h)), l, d0.div(l)); })();
  const g = geo(P, I, A); const G = pinta(t, g, m, 'bucle que se funde'); t.vis.push({ m: G, s0: C.bucle - 200, s1: C.bucleFin + 100 });
  // cabeza abajo se ve el horizonte entero: una corona de montañas, con el pie encendido, tapa lo que el cielo trae de casa; y encima, un techo de ceniza que el lago enciende por debajo
  const Q: number[] = [], J: number[] = [], K: number[] = []; cu.at(C.bucle, 0, 0, o); const y0 = o[1]!; for (let i = 0; i <= 240; i++) { const a = (i / 240) * 6.2832, h = 430 + ridge(Math.cos(a) * 6, Math.sin(a) * 6, 4, 5) * 420, e = ridge(Math.cos(a) * 21, Math.sin(a) * 21, 8, 3); [[-500, 0, 2150], [30, 4, 2090 + e * 120], [h * 0.45, 70, 2170 + e * 190], [h, 160, 2380]].forEach(([y, k, R]) => { Q.push(o[0]! + Math.cos(a) * R!, y0 + y!, o[2]! + Math.sin(a) * R!); K.push(k!, 0, 0, 0); }); if (i) for (let j = 0; j < 3; j++) { const b = i * 4 + j; J.push(b - 4, b - 3, b, b, b - 3, b + 1); } } const corona = pinta(t, geo(Q, J, K), pielRoca(), 'corona'); const cielo = pinta(t, techo(o[0]!, y0, o[2]!), pielTecho(), 'techo de ceniza'); cielo.renderOrder = -1;
  mueve.push((s) => { corona.visible = s > C.bucle + 130 && s < C.bucle + 340; const k = (uTecho.value = sm(C.bucle + 40, C.bucle + 125, s) * sm(C.bucle + 420, C.bucle + 340, s)); cielo.visible = k > 0; });
  gotas(t, D.length / 4, 'goteo', C.bucle - 100, C.bucleFin + 300, (i) => [D[i * 4]!, D[i * 4 + 1]!, D[i * 4 + 2]!, D[i * 4 + 3]!, 0, 0, 0, 0.35 + r() * 0.75], (a, b) => { const k: V = fract(time.mul(0.62).add(a.w.mul(7.31)).add(b.w.mul(13.7))).mul(1.6).toVar(), ya: V = step(18, uS.sub(a.w)).mul(step(uS.sub(a.w), 480)); return { p: a.xyz.sub(vec3(0, k.mul(k).mul(21), 0)), r: b.w.mul(ya), v: float(1).add(k.mul(1.4)), cal: float(1).sub(k.mul(0.35)) }; });
}

/** Gotas de metal en un solo dibujo: `aA` y `aB` son ocho números por gota y `f` dice dónde está, lo gorda que es, lo que se estira en vertical y lo caliente que va. */
function gotas(t: Taller, n: number, nombre: string, s0: number, s1: number, dame: (i: number) => number[], f: (a: V, b: V) => { p: V; r: V; v: V; cal: V }) {
  const b = new THREE.IcosahedronGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.attributes.position!); g.instanceCount = n; const A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const q = dame(i); A.set(q.slice(0, 4), i * 4); B.set(q.slice(4), i * 4); } g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
  const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; const e: V = f(attribute('aA', 'vec4'), attribute('aB', 'vec4')); m.positionNode = Fn(() => { const p: V = e.p.add(positionGeometry.mul(e.r).mul(smoothstep(6, 70, length(e.p.sub(cameraPosition))).mul(0.85).add(0.15)).mul(vec3(1, e.v, 1))).toVar(); positionPrevious.assign(p); return p; })(); const c: V = varying(e.cal);
  m.colorNode = Fn(() => { shipMask.assign(0.2); const d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(); return aire(mix(vec3(1.5, 0.09, 0.006), vec3(8, 3, 0.4), c.clamp(0, 1).pow(1.5)), l.mul(0.6), d0.div(l)); })();
  t.vis.push({ m: pinta(t, g, m, nombre), s0, s1 });
}

/** Fuentes de metal: chorros que suben de los respiraderos junto a la pista, y la grande, la del cráter, que revienta a la salida del bucle. */
function fuentes(t: Taller, v: Valle) {
  const r = mulberry(91), F: { p: P3; h: number; n: number; w: number; s: number }[] = [], fila = (s: number) => { let i = 0, d = 1e9; v.S.forEach((q, k) => { const e = Math.abs(q - s); if (e < d) { d = e; i = k; } }); return i; };
  for (let s = 180, k = 0; s < t.lv.length; s += 250 + r() * 210, k++) { if (s > C.horno - 60 && s < C.sangria + 150 || s > C.bucle - 60 && s < C.bucleFin) continue; const i = fila(s), d = k % 2 ? 1 : -1, l = d * (62 + r() * 34); if (v.techo(v.X[i]! + l, v.z(i)) < v.Y[i]! + 40) continue; F.push({ p: v3(v.X[i]! + l, Math.max(v.Y[i]!, v.alto(i, l)), v.z(i)), h: 34 + r() * 46, n: 150, w: 9, s }); }
  const L: number[][] = []; for (const f of F) for (let i = 0; i < f.n; i++) { const a = r() * 6.28, e = r() ** 0.7 * f.w, vy = Math.sqrt(2 * 26 * f.h * (0.45 + r() * 0.55)); L.push([f.p.x, f.p.y, f.p.z, r(), Math.cos(a) * e, vy, Math.sin(a) * e, 0.22 + r() ** 2 * 0.85]); }
  gotas(t, L.length, 'fuentes', -1e4, 1e5, (i) => L[i]!, (a, b) => { const T: V = b.y.mul(2).div(26), k: V = fract(time.div(T).add(a.w)).mul(T).toVar(); return { p: a.xyz.add(vec3(b.x.mul(k), b.y.mul(k).sub(k.mul(k).mul(13)), b.z.mul(k))), r: b.w, v: abs(b.y.sub(k.mul(26))).mul(0.035).add(1), cal: float(1).sub(k.div(T).mul(0.8)) }; });
  const G: number[][] = []; for (let i = 0; i < 520; i++) { const a = r() * 6.28, e = r() ** 0.8 * 74; G.push([v.g.x + Math.cos(a) * 60, v.boca, v.g.z + Math.sin(a) * 60, r(), Math.cos(a) * e, 75 + r() * 95, Math.sin(a) * e, 1.4 + r() ** 4 * 6]); }
  const N = G.length; for (let i = 0; i < 260; i++) { const a = r() * 6.28, e = r() ** 0.8 * 40; G.push([v.h.x + Math.cos(a) * 30, v.h.y + 260, v.h.z + Math.sin(a) * 30, r(), Math.cos(a) * e, 70 + r() * 80, Math.sin(a) * e, 1.8 + r() ** 4 * 6]); } void N;
  gotas(t, G.length, 'erupción', -1e4, 1e5, (i) => G[i]!, (a, b) => { const T: V = b.y.mul(2).div(17), k: V = fract(time.div(T).add(a.w)).mul(T).toVar(), g: V = mix(float(0.42), float(1), uRevienta); return { p: a.xyz.add(vec3(b.x.mul(k), b.y.mul(k).sub(k.mul(k).mul(8.5)).mul(g), b.z.mul(k)).mul(vec3(g, 1, g))), r: b.w.mul(g), v: float(1.35), cal: float(1).sub(k.div(T).mul(0.75)) }; });
}

/** Lo que dejaron los de la fundición: el canal que cruza por encima vertiendo a los lados, los altos hornos de la orilla y la cuchara que se vuelca al llegar. */
function obra(t: Taller, v: Valle, mueve: ((s: number) => void)[]) {
  const r = mulberry(29), fila = (s: number) => { let i = 0, d = 1e9; v.S.forEach((q, k) => { const e = Math.abs(q - s); if (e < d) { d = e; i = k; } }); return i; }, pon = (L: Pieza[], slot: string, g: THREE.BufferGeometry, tint?: number, tile = 10, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel });
  const canal = (s: number, H: number, caen: number[], giro: number) => { const L: Pieza[] = [], m = t.marco(s, 0, 0, 0, giro);
    pon(L, 'basalt', box(620, 13, 26, v3(0, H, 0)), 0x9a8c88, 14, 12); for (const z of [-14, 14]) pon(L, 'rust', box(620, 7, 4, v3(0, H + 9, z)), 0xb08068, 9); pon(L, 'fuego', box(620, 2, 22, v3(0, H + 8, 0)));
    for (const x of [-250, -158, -78, 78, 158, 250]) { for (const d of [-1, 1]) pon(L, 'metal_plate', beam(v3(x + d * 11, -120, 0), v3(x + d * 6, H - 4, 0), 7, 20), 0xa89a94, 12, 14); for (let y = -60; y < H - 14; y += 30) { pon(L, 'rust', box(24, 4, 22, v3(x, y, 0)), 0xb08068, 8); pon(L, 'fuego', box(14, 1.2, 22.6, v3(x, y + 4, 0))); } }
    t.gigante(L, m, { con: s < C.lago ? 0 : 1 }); for (const x of caen) { t.cascada(m, x, H + 9, 15, 26, H + 60, { lava: true, sal: 12 } as object); t.bruma(v3(x, -30, 24).applyMatrix4(m), 130, 100, 0.7, [3, 0.95, 0.3]); } };
  canal(690, 74, [-54, 120], 0.12); canal(2860, 82, [56, -118], -0.1); canal(C.lago + 330, 78, [-112, 118], 0.1); canal(C.duelo + 1010, 80, [-56, 116], -0.12); canal(C.duelo + 2330, 84, [58, -114], 0.14);
  // altos hornos: ciento y pico metros, con ventanas de un metro
  const torre = (s: number, d: number, H: number, g: number) => { const i = fila(s), l = d * (v.W[i]! + 34 + r() * 26), y = Math.max(v.Y[i]!, v.alto(i, l)) - 14, L: Pieza[] = [], cil = (a: number, b: number, h: number, y0: number, n = 18) => new THREE.CylinderGeometry(b, a, h, n, 1).translate(0, y0 + h / 2, 0), m = new THREE.Matrix4().makeRotationY(d > 0 ? -Math.PI / 2 : Math.PI / 2).setPosition(v.X[i]! + l, y, v.z(i));
    pon(L, 'metal_plate', cil(19, 23, H * 0.3, 0), 0x8c8480, 9, 10); pon(L, 'rust', cil(23, 13, H * 0.55, H * 0.3), 0xa87058, 10, 8); pon(L, 'metal_plate', cil(14, 15, H * 0.12, H * 0.85), 0x8c8480, 8); pon(L, 'fuego', cil(10, 10, 2, H * 0.97)); for (let k = 0; k < 7; k++) pon(L, k % 2 ? 'steel' : 'rust', cil(24.5 - Math.max(0, k - 2) * 1.7, 24.5 - Math.max(0, k - 2) * 1.7, 2.2, H * (0.08 + k * 0.12)), 0x9a8a82, 6);
    for (let k = 0; k < 26; k++) { const a = r() * 6.28, h = H * (0.06 + r() * 0.74), R = h < H * 0.3 ? 21.5 : 23 - ((h / H - 0.3) / 0.55) * 9; pon(L, 'fuego', box(1.3, 1.9, 1.3, v3(Math.cos(a) * R, h, Math.sin(a) * R))); }
    for (const [x, z, k] of [[34, -8, 0.9], [44, 6, 1.15], [54, -4, 0.75]] as const) { pon(L, 'rust', cil(4.4, 3.2, H * k, 0, 12), 0x9c6c58, 8); pon(L, 'fuego', cil(2.6, 2.6, 1, H * k, 10)); pon(L, 'steel', beam(v3(x - 30, H * 0.5, 0), v3(0, H * 0.7, 0), 2.6)); for (const q of L.slice(-3, -1)) q.g.translate(x, 0, z); }
    pon(L, 'metal_plate', beam(v3(0, 12, 20), v3(0, 4, 44), 9, 4), 0x9a8a82); t.gigante(L, m, { con: g }); t.cascada(m, 0, 7, 44, 9, 44, { lava: true, sal: 8 } as object); };
  for (const [s, d, H] of [[250, 1, 150], [C.lago + 60, -1, 190], [C.lago + 210, 1, 165], [C.lago + 470, -1, 150], [C.bucleFin + 330, 1, 170], [C.bucleFin + 520, -1, 150]] as const) torre(s, d, H, s < C.lago ? 0 : 1); for (let s = C.duelo + 160, k = 0; s < t.lv.length + 200; s += 230 + r() * 120, k++) torre(s, k % 2 ? 1 : -1, 120 + r() * 90, 2 + (k >> 2));
  // la cuchara: grúa de pórtico y crisol de treinta metros que se vuelca cuando la nave baja hacia él
  { const s = 2590, m = t.marco(s), L: Pieza[] = []; for (const x of [-86, 60]) { for (const z of [-16, 16]) pon(L, 'metal_plate', beam(v3(x, -130, z * 1.6), v3(x, 100, z), 7), 0xa89a94, 10, 12); for (let y = -70; y < 96; y += 28) pon(L, 'rust', box(5, 5, 38, v3(x, y, 0)), 0xb08068, 7); } for (const z of [-16, 16]) pon(L, 'metal_painted', box(170, 12, 7, v3(-13, 104, z)), 0xff8a3c, 12, 14); pon(L, 'rust', box(24, 9, 40, v3(-50, 113, 0)), 0xb08068, 8); for (const z of [-15, 15]) pon(L, 'steel', beam(v3(-50, 108, z), v3(-50, 66, z), 1.6)); t.gigante(L, m, { con: 0 });
    const K: Pieza[] = [], cub = new THREE.CylinderGeometry(15, 11, 30, 28, 1, true).translate(0, -15, 0); pon(K, 'metal_plate', cub, 0x8c8480, 8); pon(K, 'metal_plate', new THREE.CylinderGeometry(11, 9, 5, 28).translate(0, -32, 0), 0x8c8480, 8); pon(K, 'fuego', new THREE.CylinderGeometry(14, 14, 1, 28).translate(0, -3, 0)); for (const y of [-2, -14, -27]) pon(K, 'rust', new THREE.TorusGeometry(15.4 + y * 0.13, 1.3, 8, 32).rotateX(Math.PI / 2).translate(0, y, 0), 0xb08068, 6); pon(K, 'steel', new THREE.CylinderGeometry(2.2, 2.2, 36, 12).rotateX(Math.PI / 2).translate(0, -8, 0));
    const M0 = m.clone().multiply(new THREE.Matrix4().makeTranslation(-50, 72, 0)), o = t.gigante(K, M0, { sombra: false, poda: false })!, R = new THREE.Matrix4(); o.frustumCulled = false; t.vis.push({ m: o, s0: s - 700, s1: s + 60 }); mueve.push((q) => { o.matrix.copy(M0).multiply(R.makeRotationZ(-0.95 * sm(s - 420, s - 160, q))); o.matrixWorldNeedsUpdate = true; }); t.cascada(m, -33, 62, 0, 9, 150, { lava: true, sal: 6 } as object); t.bruma(v3(-28, -60, 10).applyMatrix4(m), 120, 90, 0.7, [3, 0.95, 0.3]); }
}

/** La columna de humo del cráter, encendida por abajo, y la calima del río. */
function humo(t: Taller, v: Valle) {
  const r = mulberry(17); for (let i = 0; i < 26; i++) { const k = i / 25, a = r() * 6.28, e = 40 + k * 190; t.bruma(v3(v.g.x + Math.cos(a) * e + k * k * 420, v.boca + 60 + k * 980, v.g.z + Math.sin(a) * e - k * 160), 330 + k * 620, 300 + k * 380, 0.85, k < 0.22 ? [2.4, 0.75, 0.3] : [0.42 - k * 0.12, 0.3, 0.36]); }
  for (let i = 0; i < 16; i++) { const k = i / 15; t.bruma(v3(v.h.x + k * k * 300 + (r() - 0.5) * 60, v.h.y + 330 + k * 620, v.h.z), 170 + k * 420, 190 + k * 260, 0.85, k < 0.25 ? [2.6, 0.8, 0.3] : [0.4, 0.28, 0.34]); }
  for (let i = 8; i < v.n; i += 22) { const d = r() < 0.5 ? -1 : 1; if (Math.abs(v.z(i) - v.g.z) < RG + 60) continue; t.bruma(v3(v.X[i]! + d * (v.W[i]! + 40), v.Y[i]! + 26, v.z(i)), 230, 90, 0.4, [2.2, 0.72, 0.3]); }
}

const monta: Propio = (t: Taller, q: Presta) => {
  const v = new Valle(t), mueve: ((s: number) => void)[] = []; terreno(t, v); garganta(t, v, mueve); bucle(t, mueve); fuentes(t, v); obra(t, v, mueve); humo(t, v); const F2 = t.lv.duelo!.fases[1]!; { let i = 0; while (i < v.n - 1 && v.S[i]! < F2) i++; uCreceS.value = i * PZ - 120; } let antes = -1e9;
  return { mueve(s) {
    uS.value = s; uCrece.value = 9.5 * sm(F2 - 160, F2 + 420, s); uRevienta.value = sm(C.bucleFin - 60, C.bucleFin + 260, s); for (const f of mueve) f(s);
    const cruza = (m: number) => antes < m && s >= m && s - antes < 60; /* se oye subir el metal, cada vez más cerca y por el lado de dentro */ for (let k = 0; k < 5; k++) if (cruza(C.horno + 40 + k * 210)) { q.suena(k % 2 ? 'collapse' : 'bramido', -0.7, 62 - k * 12); q.tiembla(0.4 + k * 0.14); } if (cruza(F2 - 120)) { q.suena('bramido', 0, 24); q.suena('collapse', 0, 30); q.tiembla(0.9); } if (cruza(C.bucle + 60)) { q.suena('collapse', 0, 20); q.tiembla(0.6); } if (cruza(C.bucleFin - 30)) { q.suena('boom', 0, 12); q.suena('collapse', 0, 10); q.tiembla(1.6); } antes = s;
  } };
};
export default monta;

/** Su propio cielo, su luz y nada del paisaje de su mundo. */
export const sitio: Sitio = {
  cielo: 4, sin: ['vistas', 'siembra', 'mega'],
  look: { weather: 'ash', skyGain: 0.3, sun: [0.62, 0.2, -0.76], sunCol: 0xff9a5c, sunI: 9, fog: 0x2c1c38, fogSun: 0xff6a30, fogD: 0.00034, fogH: 0.002, fogBase: -200, zenith: 0x1a1238, deckTint: 0x5a5c62, line: 0xffa030, accent: 0x25e8ff, ring: '',
acts: [{ at: 0 }, { at: 0.11, sunI: 8, fog: 0x34182c, fogSun: 0xff5a20 }, { at: 0.24, sunI: 13, fog: 0x3a2850, fogSun: 0xff8a48 }, { at: 0.37, sunI: 9, fog: 0x1c2444, fogSun: 0xff6a2c }, { at: 0.5, sunI: 10, fog: 0x2c1836, fogSun: 0xd04a24 }, { at: 0.72, sunI: 7, fog: 0x18163c, fogSun: 0xe04a28 }, { at: 1, sunI: 9, fog: 0x2a1430, fogSun: 0xff6a30 }] },
};
