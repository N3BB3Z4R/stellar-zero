// Dibujo de las ramas que se doblan y de las hojas que lanzan (src/sim/rama.ts): hojas del borde que se quedan atrás al bajar y tiemblan al subir, el tronco de debajo, el canto que se enciende
// y la raya de luz que se pisa justo cuando la rama devuelve: saltar al cruzarla es saltar a tiempo. Tres mallas para todas las ramas del mapa; nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { comba, nota } from '../sim/rama.ts';
import { T } from '../sim/tuning.ts';
import type { Block, Level, SimEvent, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { mulberry } from './geo.ts';
import { shared, sharedArray } from './shared.ts'; import { pielPaso } from './selva/paso.ts'; import { pielHojaGrande } from './selva/hojagrande.ts';
const { abs, attribute, clamp, fract, mix, mx_noise_float, positionGeometry, positionWorld, sin, smoothstep, time, varying, vec3 } = TSL as any;

/** Sitios para ramas y hojas de un mapa. */
const CABEN = 48;
/** De cada una: altura, tirón de las hojas, luz del canto y sacudida. */
const uR = sharedArray(Array.from({ length: CABEN }, () => new THREE.Vector4()), 'vec4'), uRaya = shared(0);
interface Malla { p: number[]; n: number[]; u: number[]; /** número, soltura y sorteo */ r: number[]; /** hacia arriba */ a: number[]; i: number[] }
const malla = (): Malla => ({ p: [], n: [], u: [], r: [], a: [], i: [] });
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Ramas {
  root = new THREE.Group(); private lv: Level; private cu: Curve; private o = new Float64Array(12); private raya: THREE.Mesh; private hojas: Block[]; private toque = new Map<number, number>(); private M = new THREE.Matrix4();
  constructor(lv: Level, cu: Curve) {
    this.lv = lv; this.cu = cu; this.hojas = lv.blocks.filter((b) => b.hoja && !b.propio); const verde = malla(), madera = malla(), luz = malla(), clara = malla(), R = mulberry(91), n = lv.ramas?.length ?? 0;
    for (const [id, r] of (lv.ramas ?? []).entries()) {
      const L = r.s1 - r.s0, cx = (r.x0 + r.x1) / 2;
      // hojas del borde, unas caídas y otras levantadas hacia fuera: nunca tapan por dónde se pisa, y dicen de lejos cuál es una rama
      for (const d of [-1, 1]) for (let s = r.s0 + 3; s < r.s1 - 2; s += 3 + R() * 4) { const den = r.x1 - r.x0 < 14 && d * (r.x0 + r.x1) < 0 /* en las estrechas de un lado, por dentro no hay: se pasa por al lado y por debajo, y colgaban delante de la cámara */; if (den) continue; const alta = R() < 0.45; this.hoja(verde, id, s, (d < 0 ? r.x0 : r.x1) + d * (alta ? 1.1 : 0.3), r.y - (alta ? 0.3 : 0.8 + R()), d * (0.7 + R() * 0.45), (alta ? 7 + R() * 5 : 5 + R() * 6), alta ? 0.24 + R() * 0.16 : 0.55 + R() * 0.4, R()); }
      for (let k = 0; k < 9; k++) if (r.x1 - r.x0 >= 14 || (k - 4) * cx >= 0) this.hoja(verde, id, r.s1 - 1, r.x0 + ((k + 0.5) / 9) * (r.x1 - r.x0), r.y - 1.4 - R(), (k - 4) * 0.16, 5 + R() * 4, 1.1, R());
      // el tronco: grueso por donde nace y fino en la punta, con ramas cortas a los lados
      const W = r.x1 - r.x0, eje = (k: number) => cx + Math.sin(k * 4.1 + id) * W * 0.07, fina = W < 14, gordo = (k: number) => Math.max(fina ? 0.8 : 1.3, Math.min(6, W * (fina ? 0.13 : 0.3)) * (1 - 0.62 * k)); /* las estrechas pasan por encima de otras: tronco fino, que no baje a la cámara */ this.palo(madera, id, 26, (k) => { const g = gordo(k); return [r.s0 - 4 + (L + 6) * k, eje(k), r.y - (fina ? 1.6 : 2.7) - g, g]; });
      for (let k = 0; k < Math.round(L / 34); k++) { const q = (k + 0.4 + R() * 0.4) / Math.round(L / 34), d = k % 2 ? 1 : -1, g = gordo(q); this.palo(madera, id, 5, (e) => [r.s0 + L * q + e * 13, eje(q) + d * e * (W * 0.5 + 3 + R() * 2), r.y - (fina ? 2 : 3.2) - g * 0.8 + e * e * 1.4, g * 0.3 * (1.15 - e)]); }
      for (const d of [-1, 1]) this.canto(luz, id, r.s0, r.s1, d < 0 ? r.x0 : r.x1, d, r.y); this.punta(luz, id, r.s1, r.x0, r.x1, r.y);
      // si el mapa le quita la calzada, se pisa la madera: medio tronco claro, y un abanico de hojas grandes en la punta. Es lo que dice de lejos «esta lanza»
      if (r.bloques.every((q) => lv.blocks[q]!.propio)) { this.lomo(clara, id, r.s0, r.s1, r.x0, r.x1, r.y); for (let k = 0; k < 11; k++) { const e = (k - 5) / 5; if (Math.abs(e) > 0.35) this.hoja(verde, id, r.s1 - 7 - 5 * Math.abs(e), cx + e * (W * 0.5 + 1.2), r.y - 0.9, e * 0.95, 11 + R() * 5, 0.2 + R() * 0.12, R()); } }
    }
    for (const [k, b] of this.hojas.entries()) { if (n + k >= CABEN) break; this.cama(verde, n + k, b); }
    const g1 = this.monta(verde), g2 = this.monta(madera), g3 = this.monta(luz), rr = attribute('rama', 'vec3'), up = attribute('arriba', 'vec3'), q = uR.element(rr.x.toInt());
    // las hojas van tarde: suben cuando la rama ya baja, y al volver se agachan y tiemblan
    const flojo = rr.y.mul(rr.y), tiembla = sin(time.mul(31).add(rr.z.mul(40)).add(rr.y.mul(3))).mul(q.w).mul(0.45), brisa = sin(time.mul(1.3).add(rr.z.mul(20))).mul(0.22), pos = positionGeometry.add(up.mul(q.x.add(flojo.mul(q.y.add(tiembla).add(brisa)))));
    const hoja = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.46, metalness: 0 }); hoja.name = 'rama-hoja'; hoja.positionNode = pos;
    { const u = attribute('uv', 'vec2'), z = varying(rr.z), cama = varying(rr.y).mul(0).add(smoothstep(1.5, 2, varying(attribute('uv', 'vec2').y.mul(0).add(rr.z)))), nervio = smoothstep(0.1, 0.035, abs(u.x)), vena = smoothstep(0.3, 0.05, abs(fract(u.y.mul(9).sub(abs(u.x).mul(2.2))).sub(0.5))).mul(0.5), tono = fract(z.mul(7.13));
      const base = mix(mix(vec3(0.05, 0.24, 0.04), vec3(0.3, 0.44, 0.05), tono), vec3(0.32, 0.62, 0.1), cama), c = mix(base.mul(vena.mul(0.4).add(0.8)), mix(vec3(0.3, 0.42, 0.12), vec3(0.95, 1, 0.9), cama), nervio);
      hoja.colorNode = c; hoja.emissiveNode = c.mul(mix(0.22, 0.42, cama)).add(vec3(0.9, 1, 0.8).mul(nervio).mul(cama).mul(0.9)); pielHojaGrande(hoja, u, z, cama); }
    const palo = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 }); palo.name = 'rama-palo'; palo.positionNode = pos;
    { const u = attribute('uv', 'vec2'), f = mx_noise_float(vec3(u.x.mul(9), u.y.mul(0.35), 3)).add(mx_noise_float(vec3(u.x.mul(26), u.y.mul(1.4), 8)).mul(0.5)).toVar(), musgo = smoothstep(0.05, 0.55, mx_noise_float(positionWorld.mul(0.23)).add(f.mul(0.3))); palo.colorNode = mix(mix(vec3(0.035, 0.022, 0.013), vec3(0.16, 0.1, 0.055), smoothstep(-0.5, 0.6, f)), vec3(0.07, 0.12, 0.02), musgo.mul(0.7)); }
    // el canto: ámbar apagado en reposo, sube al volver y se pone blanco cuando toca saltar
    const canto = new THREE.MeshBasicNodeMaterial(); canto.name = 'rama-canto'; canto.positionNode = pos; { const k = varying(q.z).toVar(); canto.colorNode = mix(vec3(0.75, 0.36, 0.04), vec3(1, 1.05, 0.7), clamp(k.sub(0.35).mul(1.6), 0, 1)).mul(k.mul(k).mul(7).add(0.5)); }
    const lisa = pielPaso(true, attribute('uv', 'vec2'), varying(smoothstep(-0.2, 0.6, attribute('normal', 'vec3').y).mul(0.75).add(0.25))); lisa.name = 'rama-lomo'; lisa.positionNode = pos;
    for (const [g, m] of [[g1, hoja], [g2, palo], [g3, canto], ...(clara.i.length ? [[this.monta(clara), lisa] as const] : [])] as const) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.castShadow = m !== canto; q.receiveShadow = m !== canto; this.root.add(q); }
    const rm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); rm.name = 'rama-raya'; { const z = positionGeometry.z, x = abs(positionGeometry.x); rm.colorNode = mix(vec3(1, 0.5, 0.06), vec3(1, 1, 0.75), uRaya).mul(uRaya.mul(1.5).add(0.9)); rm.opacityNode = clamp(uRaya.mul(20), 0, 1).mul(smoothstep(0.5, 0.12, abs(z)).mul(0.55).add(smoothstep(0.16, 0.1, abs(z)))).mul(smoothstep(0.5, 0.47, x)); }
    const pl = new THREE.PlaneGeometry(1, 1); pl.rotateX(-Math.PI / 2); this.raya = new THREE.Mesh(pl, rm); this.raya.frustumCulled = false; this.raya.matrixAutoUpdate = false; this.raya.renderOrder = 4; this.raya.matrix.makeScale(0, 0, 0); this.root.add(this.raya);
  }
  private pon3(m: Malla, id: number, s: number, x: number, y: number, n: THREE.Vector3, u: number, w: number, flojo: number, z: number) { const o = this.o; this.cu.at(s, x, y, o, true); m.p.push(o[0]!, o[1]!, o[2]!); m.n.push(o[3]! * n.x + o[6]! * n.y + o[9]! * n.z, o[4]! * n.x + o[7]! * n.y + o[10]! * n.z, o[5]! * n.x + o[8]! * n.y + o[11]! * n.z); m.u.push(u, w); m.r.push(id, flojo, z); m.a.push(o[6]!, o[7]!, o[8]!); return m.p.length / 3 - 1; }
  /** Hoja larga doblada por el nervio que sale del borde, se abre y cae. `giro`, hacia dónde: 0 al frente, ±1 a los lados. */
  private hoja(m: Malla, id: number, s: number, x: number, y: number, giro: number, L: number, cae: number, z: number) {
    const a = giro * (Math.PI / 2) * 0.86, dx = Math.sin(a), ds = Math.cos(a), W = L * (0.17 + z * 0.09), N = 6; let P: number[] = [];
    for (let i = 0; i <= N; i++) { const k = i / N, w = W * Math.sin(Math.PI * Math.min(1, k * 0.93 + 0.05)) ** 0.75, h = L * (0.34 * k - cae * k * k * 0.8), e = L * k * (1 - 0.2 * k), fila: number[] = []; for (const c of [-1, 0, 1]) fila.push(this.pon3(m, id, s + ds * e - dx * c * w, x + dx * e + ds * c * w, y + h + Math.abs(c) * w * 0.35, v3(-c * 0.35 * ds + dx * cae * k * 0.8, 1, c * 0.35 * dx + ds * cae * k * 0.8).normalize(), c, k, 0.25 + k * L * 0.16, z)); if (i) for (const q of [0, 1]) m.i.push(P[q]!, P[q + 1]!, fila[q + 1]!, P[q]!, fila[q + 1]!, fila[q]!); P = fila; }
  }
  /** Hoja gigante que lanza: plana por donde se pisa, con el borde levantado. El sorteo 2 la marca como cama en el sombreador. */
  private cama(m: Malla, id: number, b: Block) {
    const N = 14, K = [-1, -0.62, -0.06, 0.06, 0.62, 1], cx = (b.x0 + b.x1) / 2, W = (b.x1 - b.x0) / 2 + 1.4, L = b.s1 - b.s0 + 7; let P: number[] = [];
    for (let i = 0; i <= N; i++) { const k = i / N, w = W * Math.min(1, 1.5 * Math.sin(Math.PI * (0.06 + k * 0.9)) ** 0.6), fila = K.map((c) => this.pon3(m, id, b.s0 - 2 + L * k, cx + c * w, b.y0 + 0.03 + Math.max(0, Math.abs(c) - 0.6) * 1.9 - (k < 0.1 ? (0.1 - k) * 9 : k > 0.92 ? (k - 0.92) * 14 : 0), v3(Math.abs(c) > 0.6 ? -c * 0.4 : 0, 1, 0).normalize(), c, k, 0, 2 + ((b.id * 0.37) % 0.9))); if (i) for (let q = 0; q < K.length - 1; q++) m.i.push(P[q]!, P[q + 1]!, fila[q + 1]!, P[q]!, fila[q + 1]!, fila[q]!); P = fila; }
    this.palo(m, id, 6, (e) => [b.s0 + (b.s1 - b.s0) * 0.5, cx + e * e * 5, b.y0 - 0.4 - e * 34, 0.7 + e * 0.8]);
  }
  private palo(m: Malla, id: number, N: number, f: (k: number) => number[]) { const C = 9; let P: number[] = []; for (let i = 0; i <= N; i++) { const [s, x, y, g] = f(i / N) as [number, number, number, number], de = f(Math.min(1, i / N + 0.02)), a = f(Math.max(0, i / N - 0.02)), eje = v3(de[1]! - a[1]!, de[2]! - a[2]!, de[0]! - a[0]!).normalize(), A = v3(eje.z, 0, -eje.x); if (A.lengthSq() < 0.01) A.set(1, 0, 0); A.normalize(); const B = v3().crossVectors(eje, A).normalize(), fila: number[] = []; for (let c = 0; c <= C; c++) { const t = (c / C) * Math.PI * 2, d = v3().addScaledVector(A, Math.cos(t)).addScaledVector(B, Math.sin(t)), h = g * (1 + 0.12 * Math.sin(t * 3 + i * 1.3)); fila.push(this.pon3(m, id, s + d.z * h, x + d.x * h, y + d.y * h, d, c / C, s * 0.5, 0, 0.5)); } if (i) for (let c = 0; c < C; c++) m.i.push(P[c]!, fila[c]!, fila[c + 1]!, P[c]!, fila[c + 1]!, P[c + 1]!); P = fila; } }
  /** Medio tronco por el que se corre: plano de canto a canto y redondo por fuera y por debajo, cerrado en las dos puntas. */
  private lomo(m: Malla, id: number, s0: number, s1: number, x0: number, x1: number, y: number) {
    const cx = (x0 + x1) / 2, w = (x1 - x0) / 2, N = Math.ceil((s1 - s0) / 7), C: [number, number, number, number][] = [[w, 0, 0, 1], [w + 0.7, -0.45, 0.7, 0.7], [w + 0.9, -1.2, 1, 0], [w * 0.8, -2.5, 0.5, -0.85], [0, -3, 0, -1]], F = [[-w * 0.5, 0, 0, 1], [0, 0, 0, 1], [w * 0.5, 0, 0, 1], ...C, ...C.slice(0, 4).reverse().map(([a, b, c, d]) => [-a, b, -c, d]), [-w * 0.5, 0, 0, 1]]; let P: number[] = [];
    for (let i = 0; i <= N; i++) { const s = s0 + ((s1 - s0) * i) / N, f = F.map(([a, h, nx, ny], j) => this.pon3(m, id, s, cx + a!, y + h! + (h ? 0 : 0.02), v3(nx!, ny!, 0), j * 0.001 + a! + h!, s, 0, 0.5)); if (i) for (let j = 0; j < F.length - 1; j++) m.i.push(P[j]!, P[j + 1]!, f[j + 1]!, P[j]!, f[j + 1]!, f[j]!); if (!i || i === N) { const c = this.pon3(m, id, s, cx, y - 1.2, v3(0, 0, i ? 1 : -1), 0, s, 0, 0.5); for (let j = 0; j < F.length - 1; j++) if (i) m.i.push(c, f[j]!, f[j + 1]!); else m.i.push(c, f[j + 1]!, f[j]!); } P = f; }
  }
  private canto(m: Malla, id: number, s0: number, s1: number, x: number, d: number, y: number) { let P: number[] = []; const N = Math.ceil((s1 - s0) / 5), U = v3(0, 1, 0); for (let i = 0; i <= N; i++) { const s = s0 + ((s1 - s0) * i) / N, f = [this.pon3(m, id, s, x - d * 0.28, y + 0.07, U, 0, 0, 0, 0), this.pon3(m, id, s, x + d * 0.12, y + 0.05, U, 0, 0, 0, 0), this.pon3(m, id, s, x + d * 0.14, y - 0.4, U, 0, 0, 0, 0)]; if (i) for (const q of [0, 1]) { if (d > 0) m.i.push(P[q]!, P[q + 1]!, f[q + 1]!, P[q]!, f[q + 1]!, f[q]!); else m.i.push(P[q]!, f[q + 1]!, P[q + 1]!, P[q]!, f[q]!, f[q + 1]!); } P = f; } }
  private punta(m: Malla, id: number, s: number, x0: number, x1: number, y: number) { const U = v3(0, 1, 0), a = this.pon3(m, id, s - 0.9, x0, y + 0.07, U, 0, 0, 0, 0), b = this.pon3(m, id, s - 0.9, x1, y + 0.07, U, 0, 0, 0, 0), c = this.pon3(m, id, s, x1, y + 0.07, U, 0, 0, 0, 0), d = this.pon3(m, id, s, x0, y + 0.07, U, 0, 0, 0, 0); m.i.push(a, b, c, a, c, d); }
  private monta(m: Malla) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', m.p, 3], ['normal', m.n, 3], ['uv', m.u, 2], ['rama', m.r, 3], ['arriba', m.a, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a.length ? a : new Array(n * 3).fill(0), n)); g.setIndex(m.i.length ? m.i : [0, 1, 2]); return g; }

  /** Una hoja acaba de lanzar a la nave. */
  evento(e: SimEvent, st: State) { if (e.t === 'hoja') this.toque.set(e.id, st.t); }
  /** Cada fotograma, con la nave en el metro `s` y el segundo `t`. */
  pon(s: number, t: number, st: State) {
    const n = this.lv.ramas?.length ?? 0, A = uR.array as THREE.Vector4[]; for (const v of A) v.set(0, 0, 0, 0); let ray = 0; this.raya.matrix.makeScale(0, 0, 0);
    for (const [id, t0, D] of st.ramas ?? []) {
      if (id >= CABEN) continue; const d = t - t0, P = T.ramaDura, r = this.lv.ramas![id]!, vel = (comba(D, d + 0.01) - comba(D, d - 0.01)) / 0.02, sube = Math.max(0, Math.min(1, (d - P * 0.5) / (P * 0.5))), q = nota(d); if (d < 0 || d > P + 1.6) continue;
      const baja = Math.max(0, 1 - (d - P) / 0.35), luz = d < P ? 0.25 * sube + 0.75 * q * q : Math.max(q, 0.3 * baja); A[id]!.set(comba(D, d), -vel * 0.085, luz, d < P ? sube * 0.8 : Math.max(0, 1 - (d - P) / 1.4));
      const cur = st.ramas![st.ramas!.length - 1]![0] === id && s > r.s0 - 1 && s < r.s1 + 2; if (!cur || d > P + 0.12) continue;
      // la raya: donde va a estar la nave cuando devuelva
      const m = Math.min(r.s1 - 1.2, s + Math.max(0, P - d) * st.v), o = this.o; this.cu.at(m, (r.x0 + r.x1) / 2, r.y + comba(D, d) + 0.16, o, true); this.M.set(o[3]!, o[6]!, -o[9]!, o[0]!, o[4]!, o[7]!, -o[10]!, o[1]!, o[5]!, o[8]!, -o[11]!, o[2]!, 0, 0, 0, 1); this.raya.matrix.copy(this.M).multiply(new THREE.Matrix4().makeScale(r.x1 - r.x0, 1, 5)); ray = Math.min(1, 0.2 + 0.8 * (d / P) ** 2);
    }
    this.raya.matrixWorldNeedsUpdate = true; uRaya.value = ray;
    for (const [k, b] of this.hojas.entries()) { if (n + k >= CABEN) break; const h = this.toque.get(b.id), d = h === undefined ? 9 : t - h; if (d >= 0 && d < 1.5) { const h = -3.2 * Math.exp(-3.4 * d) * Math.cos(d * 15) * Math.min(1, d * 14); A[n + k]!.set(h > 0 ? h * 0.2 : h, 0, 0, 0); } /* al volver apenas pasa de su sitio: la cámara viene justo detrás */; }
  }
  dispose() { for (const m of this.root.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } this.root.removeFromParent(); }
}
