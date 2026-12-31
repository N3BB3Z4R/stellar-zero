// Montes del mundo 8: un solo terreno en rejilla fina junto a la pista y ancha a lo lejos. La forma sale de una función, así que el río, los pinos y los chorros saben dónde pisan.
import type { Trozos } from './trozos.ts'; import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { fbm, mulberry, ridge } from './geo.ts';
import { uFogCol, uFogSun, uSun, uZen } from './environment.ts';
import { lee } from './dibujo-agua.ts'; import { MOVIL } from './movil.ts'; import { gradM, rampa } from './materiales-movil.ts'; import { SLOTS } from './materials.ts';
import { uTarde } from './hitosPresa.ts';
import type { Cauce } from './riada.ts';
import type { Materials } from './materials.ts';
const { abs, attribute, cameraViewMatrix, dot, float, floor, fract, max, mix, normalize, normalWorldGeometry, positionView, positionWorld, sin, smoothstep: suave, step, int, vec2, vec3 } = TSL as any; const smoothstep = (a: V, b: V, x: V): V => (MOVIL ? rampa : suave)(a, b, x);
type V = any; type P3 = THREE.Vector3;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export interface Muro { p: P3; n: P3; u: number }
export class Montes {
  eje: P3[]; muro: Muro[]; crest: number; c: Cauce;
  constructor(eje: P3[], muro: Muro[], crest: number, c: Cauce) { this.eje = eje; this.muro = muro; this.crest = crest; this.c = c; }
  /** Metros que hay desde la cara del muro hacia el valle: negativo, del lado del embalse. */
  fuera(x: number, z: number) { const M = this.muro; let b = 1e18, k = 0; for (let i = 0; i < M.length; i += 6) { const d = (M[i]!.p.x - x) ** 2 + (M[i]!.p.z - z) ** 2; if (d < b) { b = d; k = i; } } for (let i = Math.max(0, k - 6); i < Math.min(M.length, k + 7); i++) { const d = (M[i]!.p.x - x) ** 2 + (M[i]!.p.z - z) ** 2; if (d <= b) { b = d; k = i; } } const q = M[k]!, dx = x - q.p.x, dz = z - q.p.z, f = dx * q.n.x + dz * q.n.z; return f < 0 ? f : Math.hypot(dx, dz) * 0.35 + f * 0.65; }
  /** Metros en planta hasta la pista y techo que impone: hondo junto a ella, libre lejos. */
  cerca(x: number, z: number) { let c = 1e9, t = 1e9; for (const q of this.eje) { const d = Math.hypot(q.x - x, q.z - z); if (d < c) c = d; const y = q.y - 130 + sm(230, 820, d) * 940 + Math.max(0, d - 820) * 1.3; if (y < t) t = y; } return { c, t }; }
  alto(x: number, z: number): number {
    const w = this.fuera(x, z), { c, t } = this.cerca(x, z), g = ridge(x * 0.00085, z * 0.00085, 9, 4), m = fbm(x * 0.0031, z * 0.0031, 4, 3), lejos = sm(420, 760, c);
    // barrancos que bajan de la cumbre: hondos en la ladera, perdidos en el llano
    const b = Math.abs(fbm(x * 0.0046 + m * 1.1, z * 0.0046, 21, 2)), barranco = (1 - sm(0, 0.26, b)) * 52;
    let h = this.crest - 1480 + sm(330, 1350, w) * 1500 + g * 820 * sm(420, 1300, w) + m * 230; const tope = t + (g * 420 - 150 + m * 130) * sm(300, 760, c); h = Math.min(h, tope); { const y = this.crest + 160; if (h > y) h = y + (h - y) * 0.45; } h -= barranco * sm(180, 420, c);
    // bancos de roca: escalones anchos, más marcados en unas laderas que en otras
    { const P = 74, e = h / P + m * 0.7, i = Math.floor(e), f = e - i, k = 0.62 * sm(-0.15, 0.25, fbm(x * 0.0016, z * 0.0016, 33, 2)) * sm(200, 420, c) * (1 - lejos * 0.75); h += (i + sm(0.42, 0.95, f) - e) * P * k; }
    if (z > -440) { const C = this.c, y = C.Y(z), H = C.H(z), a = Math.abs(x - C.X(z)) + Math.max(0, fbm(x * 0.006, z * 0.006, 50, 3)) * 110, cau = sm(-330, -120, z); const lecho = y - 34, orilla = y + (a - H) * 0.42; const r = a < H ? lecho + (y + 3 - lecho) * sm(H * 0.72, H, a) : Math.max(orilla, Math.min(h, y + 26 + (a - H) * 1.5)); const q = Math.min(r, t + 114); // `t` va 130 m por debajo de la pista
      h += (q - h) * (q > h ? sm(-440, -330, z) : cau); }
    return h;
  }
  /** Rejilla: celdas de 48 m, partidas en cuatro donde la pista pasa a menos de 760 m. */
  *malla(): Trozos<THREE.BufferGeometry> {
    const G = 48, id = new Map<number, number>(), P: number[] = [], K: number[] = [], I: number[] = [], x0 = -2976, z0 = -5280, nx = 156, nz = 222, key = (i: number, j: number) => (j + 9) * 1000 + i + 9;
    const pto = (i: number, j: number) => { const k = key(i, j); let n = id.get(k); if (n === undefined) { const x = x0 + i * G * 0.5, z = z0 + j * G * 0.5; n = P.length / 3; id.set(k, n); P.push(x, this.alto(x, z), z); } return n; };
    const fino = new Uint8Array(nx * nz), pon = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (!i) yield; const x = x0 + (i + 0.5) * G, z = z0 + (j + 0.5) * G; let c = 1e18; for (let e = 0; e < this.eje.length; e += 2) { const q = this.eje[e]!; c = Math.min(c, (q.x - x) ** 2 + (q.z - z) ** 2); } if (c > 3400 ** 2 || this.fuera(x, z) < 320) continue; pon[j * nx + i] = 1; if (c < 760 ** 2) fino[j * nx + i] = 1; }
    const F = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && fino[j * nx + i]!;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (!(i & 15)) yield; if (!pon[j * nx + i]) continue; const a = i * 2, b = j * 2; if (F(i, j)) { for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) { const A = pto(a + u, b + v), B = pto(a + u + 1, b + v), C = pto(a + u, b + v + 1), D = pto(a + u + 1, b + v + 1); I.push(A, C, B, B, C, D); } } else { // el borde con las finas lleva su punto de en medio: así no se abren grietas
        const R = [pto(a, b)]; if (F(i, j - 1)) R.push(pto(a + 1, b)); R.push(pto(a + 2, b)); if (F(i + 1, j)) R.push(pto(a + 2, b + 1)); R.push(pto(a + 2, b + 2)); if (F(i, j + 1)) R.push(pto(a + 1, b + 2)); R.push(pto(a, b + 2)); if (F(i - 1, j)) R.push(pto(a, b + 1)); if (R.length === 4) I.push(R[0]!, R[3]!, R[1]!, R[1]!, R[3]!, R[2]!); else { const m = pto(a + 1, b + 1); for (let k = 0; k < R.length; k++) I.push(m, R[(k + 1) % R.length]!, R[k]!); } } }
    // la otra orilla del embalse, en la misma malla
    { const M = this.muro, L = M.at(-1)!.u, nu = Math.ceil((L + 1800) / 70), nw = 44, b0 = P.length / 3; for (let i = 0, k = 0; i <= nu; i++) { yield; const u = i * 70 - 300, U = Math.max(0, Math.min(L, u)), ex = u < 0 ? u : Math.max(0, u - L); while (k < M.length - 1 && M[k]!.u < U) k++; const q = M[k]!; for (let j = 0; j <= nw; j++) { const w = 1500 + (j / nw) * 3000, x = q.p.x - q.n.x * w - q.n.z * ex, z = q.p.z - q.n.z * w + q.n.x * ex; P.push(x, this.crest - 70 + ridge(x * 0.0009, z * 0.0009, 3, 4) * 980 * sm(1500, 3100, w) + fbm(x * 0.0035, z * 0.0035, 1, 3) * 110, z); if (i && j) { const a = b0 + (i - 1) * (nw + 1) + j - 1, b = a + nw + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } } } }
    // un pico suelto entre vecinos es un diente de sierra: se rebaja hasta que deja de cantar
    { const n = P.length / 3, s = new Float32Array(n), c = new Uint16Array(n); for (let v = 0; v < 4; v++) { yield; s.fill(0); c.fill(0); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k]!, b = I[i + ((k + 1) % 3)]!; s[a]! += P[b * 3 + 1]!; c[a]!++; s[b]! += P[a * 3 + 1]!; c[b]!++; } for (let i = 0; i < n; i++) { const m = s[i]! / Math.max(1, c[i]!) + 9; if (P[i * 3 + 1]! > m) P[i * 3 + 1] = m; } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); yield; g.computeVertexNormals(); yield;
    // hueco: lo que queda por debajo de sus vecinos guarda sombra y humedad
    const n = P.length / 3, s = new Float32Array(n), c = new Uint16Array(n); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k]!, b = I[i + ((k + 1) % 3)]!; s[a]! += P[b * 3 + 1]!; c[a]!++; s[b]! += P[a * 3 + 1]!; c[b]!++; } for (let i = 0; i < n; i++) K.push(Math.max(0, Math.min(1, 0.5 + (P[i * 3 + 1]! - s[i]! / Math.max(1, c[i]!)) * 0.035))); g.setAttribute('aHueco', new THREE.Float32BufferAttribute(K, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); return g;
  }
  /** Pinos en matas, donde la ladera no es un corte: son la vara de medir de los montes. */
  *pinos(max: number): Trozos<THREE.InstancedMesh> {
    const r = mulberry(77), L: number[] = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); for (let t = 0; t < 4200 && L.length < max * 4; t++) { if (!(t & 15)) yield;
      const e = this.eje[Math.floor(r() * this.eje.length)]!, a = r() * 6.283, d = 150 + r() ** 1.5 * 620, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; if (this.fuera(x, z) < 360) continue; const { c } = this.cerca(x, z); if (c < 130) continue; const y = this.alto(x, z), p = Math.hypot(this.alto(x + 12, z) - y, this.alto(x, z + 12) - y) / 12; if (p > 1.05 || (z > -330 && y < this.c.Y(z) + 7)) continue;
      const gx = (this.alto(x + 12, z) - y) / 12, gz = (this.alto(x, z + 12) - y) / 12, n = 3 + Math.floor(r() * 9); for (let k = 0; k < n; k++) { const dx = (r() - 0.5) * 70, dz = (r() - 0.5) * 70; L.push(x + dx, y + gx * dx + gz * dz - 3, z + dz, 11 + r() * 14); } }
    const cono = (h: number, w: number, y: number) => new THREE.ConeGeometry(w, h, 6, 1, true).translate(0, y + h / 2, 0), P: number[] = [], N: number[] = []; for (const g of [cono(0.62, 0.23, 0.08), cono(0.5, 0.15, 0.5)]) { const f = g.toNonIndexed(); P.push(...f.attributes.position!.array); N.push(...f.attributes.normal!.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((N.length / 3) * 2), 2));
    const m = new THREE.InstancedMesh(g, undefined as any, L.length / 4); for (let i = 0; i < L.length; i += 4) { const h = L[i + 3]!; M.compose(new THREE.Vector3(L[i]!, L[i + 1]!, L[i + 2]!), q.setFromAxisAngle(Y, i), new THREE.Vector3(h * 1.15, h, h * 1.15)); m.setMatrixAt(i / 4, M); } return m;
  }
}
/** Ladera: estratos que afloran donde corta, bancales y prado donde se tumba, cárcavas y derrubios. La luz de la sombra viene del cielo. */
export function pielMonte(mats: Materials): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial(), w: V = positionWorld, lej: V = positionView.z.negate().toVar(), n0: V = normalize(normalWorldGeometry).toVar(), cerca: V = smoothstep(700, 120, lej).toVar(), medio: V = smoothstep(2600, 500, lej).toVar();
  const A: V = lee(w.xz, 610, 610).toVar(), B: V = lee(w.xz.add(w.zy.mul(0.4)), 143, 143, 0.4).toVar(); let roc: V, hie: V; // en el móvil, una textura por punto: roca o prado, lo que mande
  if (MOVIL) { const p: V = step(0.745, n0.y.add(A.z.sub(0.42).mul(0.22)).add(B.z.sub(0.42).mul(0.18))).toVar(); roc = hie = mats.tri(int(mix(float(SLOTS.indexOf('rock')), float(SLOTS.indexOf('moss')), p).add(0.5)), { tile: mix(float(44), float(13), p), bump: 1.5 }); } else { roc = mats.tri('rock', { tile: 44, bump: 1.8 }); hie = mats.tri('moss', { tile: 13, bump: 1.3 }); }
  const lu = (c: V): V => dot(c, vec3(0.35, 0.5, 0.15));
  const az = (n: V): V => fract(sin(n.mul(12.9898)).mul(43758.5453)), capa = (h: V): V => { const i: V = floor(h).toVar(), f: V = h.sub(i); return mix(az(i), az(i.add(1)), smoothstep(0.7, 0.95, f)); };
  const h: V = w.y.add(A.z.sub(0.42).mul(60)).add(w.x.mul(0.07)).add(w.z.mul(0.045)).toVar(), estr: V = MOVIL ? capa(h.div(23)).mul(0.6).add(0.2).toVar() : capa(h.div(23)).mul(0.6).add(capa(h.div(6.1).add(40)).mul(0.4).mul(medio)).add(medio.oneMinus().mul(0.2)).toVar(), luzR: V = lu(roc.col).mul(1.6).add(0.35);
  const llano: V = n0.y.add(A.z.sub(0.42).mul(0.22)).add(B.z.sub(0.42).mul(0.18)).toVar(), prado: V = smoothstep(0.66, 0.83, llano).toVar(), hueco: V = attribute('aHueco', 'float').toVar(), derr: V = smoothstep(0.55, 0.68, llano).mul(prado.oneMinus()).toVar();
  const roca: V = mix(vec3(0.105, 0.098, 0.088), vec3(0.4, 0.34, 0.265), smoothstep(0.15, 0.85, estr)).mul(luzR).mul(mix(float(0.55), float(1.15), smoothstep(0.2, 0.62, hueco)));
  // bancales: bandas finas de muro seco siguiendo la curva de nivel, solo en el prado de media pendiente
  const ban: V = abs(fract(h.div(9)).sub(0.5)).mul(2).toVar(), muroS: V = smoothstep(0.8, 0.93, ban).mul(smoothstep(0.97, 0.86, n0.y)).mul(smoothstep(0.45, 0.6, A.z)).mul(cerca.mul(0.6).add(medio.mul(0.4))).toVar(), bosque: V = smoothstep(0.5, 0.66, B.z.mul(0.5).add(A.w.mul(0.55)).add(hueco.oneMinus().mul(0.12))).toVar();
  let verde: V = mix(vec3(0.1, 0.12, 0.045), vec3(0.185, 0.165, 0.075), smoothstep(0.3, 0.6, A.z)).mul(lu(hie.col).mul(1.9).add(0.35)); verde = mix(verde, vec3(0.022, 0.045, 0.026).mul(hie.col.g.mul(2).add(0.5)), bosque.mul(0.85)); verde = mix(verde, vec3(0.2, 0.17, 0.13).mul(luzR), muroS.mul(0.8));
  verde = mix(verde, vec3(0.05, 0.15, 0.055).mul(lu(hie.col).mul(2.4).add(0.4)), uTarde.mul(bosque.mul(0.5).oneMinus()).mul(0.75)); // ladera verde mientras la tarde lo tiñe todo de naranja
  const c0: V = mix(mix(roca, vec3(0.25, 0.215, 0.17).mul(luzR), derr.mul(0.6)), verde, prado).toVar(), // el fondo de los barrancos, mojado y oscuro
    c: V = c0.mul(smoothstep(0.42, 0.1, hueco).mul(0.5).oneMinus()).toVar(); m.colorNode = c; m.roughnessNode = float(0.95); m.metalnessNode = float(0);
  const bump: V = vec3(A.x.sub(0.5).mul(0.5).add(B.x.sub(0.5).mul(0.8).mul(medio)), 0, A.y.sub(0.5).mul(0.5).add(B.y.sub(0.5).mul(0.8).mul(medio))).mul(0.55), repisa: V = smoothstep(0.35, 0.75, estr).sub(0.5).mul(prado.oneMinus()).mul(0.4).mul(medio); m.normalNode = MOVIL ? gradM(bump.sub(vec3(0, repisa, 0)), normalize(mix(n0, roc.nrm.mundo, cerca.mul(0.4)))) : normalize(mix(normalize((TSL as any).transformNormalToView(normalize(n0.sub(bump).add(vec3(0, repisa, 0))))), mix(roc.nrm, hie.nrm, prado), cerca.mul(0.4)));
  const nw: V = MOVIL ? (m.normalNode as V).mundo : normalize(m.normalNode as V).transformDirection(cameraViewMatrix).toVar(), arr: V = nw.y.mul(0.5).add(0.5); m.emissiveNode = c.mul(uZen.mul(arr.mul(1.6).add(0.3)).add(uFogCol.mul(arr.mul(0.4).add(0.2))).add(uFogSun.mul(max(dot(nw, uSun), 0).mul(0.25).add(0.03)))).mul(smoothstep(0.1, 0.6, hueco).mul(0.6).add(0.4)); return m;
}
export function pielPino(): THREE.Material { const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), i: V = fract((TSL as any).float((TSL as any).instanceIndex).mul(0.618)), y: V = (TSL as any).positionGeometry.y; m.colorNode = mix(vec3(0.018, 0.034, 0.022), vec3(0.06, 0.085, 0.035), i.mul(0.6).add(y.mul(0.5))); m.emissiveNode = (m.colorNode as V).mul(uZen.mul(1.2).add(uFogCol.mul(0.4))); return m; }
