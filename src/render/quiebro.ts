// Muros que se rompen de verdad al cruzarlos: cristales partidos en estrella y listones que se astillan, cada uno desde el sitio exacto que ocupaba. La rotura nace delante del morro y corre más que la cámara, así que nunca se ve la nave al otro lado de un muro entero.
// Todo sale del metro de la nave: al reaparecer, en la repetición y a cámara lenta se ve igual. Una malla por muro para el vidrio y otra para la madera; el movimiento lo calcula la gráfica y por fotograma solo viaja un número.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mulberry } from './geo.ts';
import { uSun } from './environment.ts';
import { shared } from './shared.ts';
const { Fn, abs, attribute, cameraPosition, cross, dot, exp, float, max, min, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, smoothstep, step, varying, varyingProperty, vec3, vec4 } = TSL as any;
type V = any;
/** Metros antes del muro en los que empieza la rotura (el morro va cuatro por delante de la nave) y metros de nave por metro de radio: a fondo, 370 m/s. */
export const ANTES = 8, PASO = 0.36;
/** Radio roto cuando la nave va por `s`, para el agujero que se abre en el propio muro. */
export const radio = (s: number, s0: number) => Math.max(0, (s - s0 + ANTES) / PASO);
export interface Muro {
  /** marco del muro: x a la derecha, y arriba, −z hacia delante */ M: THREE.Matrix4;
  /** metro en el que lo cruza la nave */ s0: number;
  /** punto por el que entra, radio que se rompe y tamaño de cada cristal, con el origen de su cuadrícula */ c: [number, number]; r: number; celda: [number, number]; o?: [number, number];
  /** grueso de los listones (x, y y fondo); cada cuántos cristales va uno maestro y su ancho */ liston?: [number, number, number]; maestro?: [number, number];
  /** por debajo de aquí no hay cristal; y límites a los lados y arriba */ pie?: number; caja?: [number, number, number];
  /** color del vidrio a contraluz y de la pintura de los listones */ vidrio?: number; pintura?: number; semilla?: number;
}
const uS = shared(0);

const giro = (p: V, e: V, a: V): V => { const c: V = a.cos().toVar(), s: V = a.sin().toVar(); return p.mul(c).add(cross(e, p).mul(s)).add(e.mul(dot(e, p)).mul(c.oneMinus())); };
/** Dónde está cada trozo: `aC` centro y metro en que se suelta; `aV` velocidad (m/s) y giro; `aE` eje, y en `w` el canto (vidrio) o lo astillado (madera). */
const vuela = (roce: number, cae: number) => Fn(() => {
  const C: V = attribute('aC', 'vec4'), W: V = attribute('aV', 'vec4'), E: V = attribute('aE', 'vec4'), t: V = max(uS.sub(C.w).div(133), 0).toVar(), k: V = float(1).sub(exp(t.mul(-roce))).div(roce).toVar();
  const c: V = C.xyz.add(W.xyz.mul(k)).sub(vec3(0, t.mul(t).mul(cae * 0.5), 0)).toVar(), a: V = W.w.mul(k).toVar(), cerca: V = smoothstep(2, 7, c.sub(cameraPosition).length()).mul(step(0.0001, t)); // hasta que se suelta no está: ese sitio lo dibuja el muro
  varyingProperty('vec3', 'vQn').assign(giro(attribute('normal', 'vec3'), E.xyz, a)); varyingProperty('float', 'vQe').assign(E.w); varyingProperty('float', 'vQt').assign(t);
  const p: V = c.add(giro(positionGeometry, E.xyz, a).mul(cerca)).toVar(); positionPrevious.assign(p); return p;
})();
const materiales = (cache: Map<string, THREE.Material>): [THREE.Material, THREE.Material] => {
  let v = cache.get('quiebro|vidrio') as V, m = cache.get('quiebro|madera') as V; const N: V = varyingProperty('vec3', 'vQn'), e: V = varyingProperty('float', 'vQe'), t: V = varyingProperty('float', 'vQt'), tinte: V = varying(attribute('color', 'vec3'));
  if (!v) {
    v = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); v.name = 'quiebro|vidrio'; v.fog = false; v.positionNode = vuela(0.75, 15);
    const n: V = normalize(N), ojo: V = normalize(cameraPosition.sub(positionWorld)), brillo: V = pow(abs(dot(n, normalize(ojo.add(uSun)))), 40).mul(smoothstep(8, 40, positionWorld.sub(cameraPosition).length()).mul(0.92).add(0.08)).toVar(), contra: V = max(dot(ojo.negate(), uSun), 0), canto: V = smoothstep(0.93, 1, e).toVar(), suelto: V = smoothstep(0, 0.02, t).toVar();
    v.colorNode = tinte.mul(mix(float(1), contra.mul(1.1).add(0.35), suelto)).add(vec3(1, 0.96, 0.86).mul(brillo.mul(7).add(canto.mul(0.9)).mul(suelto)));
    v.opacityNode = mix(float(0.96), brillo.mul(0.8).add(canto.mul(0.5)).add(0.3).add(abs(dot(n, ojo)).oneMinus().mul(0.3)).min(0.95), suelto).mul(step(0.0001, t)).mul(smoothstep(4.5, 3, t)); cache.set(v.name, v);
  }
  if (!m) {
    m = new THREE.MeshBasicNodeMaterial(); m.name = 'quiebro|madera'; m.fog = false; m.positionNode = vuela(0.5, 17); const n: V = normalize(N), viva: V = smoothstep(0.35, 0.9, e).mul(step(0.0001, t)), veta: V = positionWorld.dot(vec3(3.1, 7.3, 1.7)).sin().mul(0.12).add(0.95);
    m.colorNode = mix(tinte.mul(veta), vec3(0.95, 0.6, 0.29).mul(veta), viva).mul(max(dot(n, uSun), 0).mul(2.2).add(max(n.y, 0).mul(0.4)).add(0.5)).mul(smoothstep(-0.02, 0.12, t).mul(0.9).add(0.1)); cache.set(m.name, m);
  }
  return [v, m];
};

type P2 = [number, number];
class Saco { p: number[] = []; n: number[] = []; c: number[] = []; v: number[] = []; e: number[] = []; k: number[] = [];
  geo(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(), f = (a: number[], w: number) => new THREE.BufferAttribute(new Float32Array(a), w); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('aC', f(this.c, 4)); g.setAttribute('aV', f(this.v, 4)); g.setAttribute('aE', f(this.e, 4)); g.setAttribute('color', f(this.k, 3)); return g; } }

export function quiebro(cache: Map<string, THREE.Material>, q: Muro): { root: THREE.Group; mueve(s: number): void; tira(): void } {
  const r = mulberry(q.semilla ?? 77), [cw, ch] = q.celda, [ox, oy] = q.o ?? [0, 0], [cx, cy] = q.c, [lx, ly, lz] = q.liston ?? [0.8, 0.9, 0.7], [cada, ancho] = q.maestro ?? [0, 0], pie = q.pie ?? -1e9, [x0, x1, y1] = q.caja ?? [-1e9, 1e9, 1e9], G = new Saco(), W = new Saco(), I = new THREE.Vector3(), J = new THREE.Vector3(), K = new THREE.Vector3(), O = new THREE.Vector3(); q.M.extractBasis(I, J, K); O.setFromMatrixPosition(q.M);
  const dir = (x: number, y: number, z: number) => [I.x * x + J.x * y + K.x * z, I.y * x + J.y * y + K.y * z, I.z * x + J.z * y + K.z * z] as const, eje = () => { const z = r() * 2 - 1, a = r() * 6.283, h = Math.sqrt(1 - z * z); return [h * Math.cos(a), h * Math.sin(a), z] as const; };
  const tv = new THREE.Color(q.vidrio ?? 0xe8c896), tp = new THREE.Color(q.pintura ?? 0x2a2018);
  /** Un trozo: su sitio en el muro, el empuje según lo lejos que cae del golpe y las caras, en ejes del muro y desde su centro. */
  const trozo = (S: Saco, x: number, y: number, peso: number, T: { p: number[]; n: number[]; e: number[] }, tono: THREE.Color, k = 1) => {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), u = Math.min(1, d / q.r), sale = q.s0 - ANTES + d * PASO + r() * 0.8, fz = (165 - 125 * u) * (0.5 + r() * 0.6) * peso, fr = (7 + 26 * u * (1 - 0.5 * u)) * (0.4 + r()) * peso, z = d < 0.01 ? 0 : 1 / d;
    const c = dir(x, y, 0), v = dir(dx * z * fr + (r() - 0.5) * 9, dy * z * fr + 3 + r() * 8, -fz), a = eje(), w = (2 + r() * 7) * (r() < 0.5 ? -1 : 1) * k;
    for (let i = 0; i < T.e.length; i++) { const p = dir(T.p[i * 3]!, T.p[i * 3 + 1]!, T.p[i * 3 + 2]!), n = dir(T.n[i * 3]!, T.n[i * 3 + 1]!, T.n[i * 3 + 2]!); S.p.push(...p); S.n.push(...n); S.c.push(O.x + c[0], O.y + c[1], O.z + c[2], sale); S.v.push(...v, w); S.e.push(...a, T.e[i]!); S.k.push(tono.r, tono.g, tono.b); }
  };
  const placa = (L: P2[], tono: THREE.Color) => { let x = 0, y = 0; for (const p of L) { x += p[0]; y += p[1]; } x /= L.length; y /= L.length; const T = { p: [] as number[], n: [] as number[], e: [] as number[] }; for (let i = 0; i < L.length; i++) { const a = L[i]!, b = L[(i + 1) % L.length]!; T.p.push(0, 0, 0, a[0] - x, a[1] - y, 0, b[0] - x, b[1] - y, 0); T.e.push(0, 1, 1); for (let k = 0; k < 3; k++) T.n.push(0, 0, 1); } trozo(G, x, y, 1, T, tono); };
  /** Tira de madera de `a` a `b` a lo largo de un eje, con las dos puntas en cuña. */
  const tira = (T: { p: number[]; n: number[]; e: number[] }, vert: boolean, u0: number, u1: number, g0: number, g1: number, h: number) => { const m = Math.min(1.1, (u1 - u0) * 0.3), f = (u: number, g: number, z: number): [number, number, number] => (vert ? [g, u, z] : [u, g, z]), gm = g0 + (g1 - g0) * (0.2 + r() * 0.6), A = [f(u0 + m, g0, h), f(u1 - m, g0, h), f(u1 - m, g1, h), f(u0 + m, g1, h)], B = [f(u0 + m, g0, -h), f(u1 - m, g0, -h), f(u1 - m, g1, -h), f(u0 + m, g1, -h)], P0 = f(u0, gm, h * (r() - 0.5)), P1 = f(u1, gm, h * (r() - 0.5));
    const tri = (a: number[], b: number[], c: number[], ea: number, eb: number, ec: number) => { const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, mx = (a[0]! + b[0]! + c[0]!) / 3 - (vert ? gm : (u0 + u1) / 2), my = (a[1]! + b[1]! + c[1]!) / 3 - (vert ? (u0 + u1) / 2 : gm), mz = (a[2]! + b[2]! + c[2]!) / 3; if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; const t = b; b = c; c = t; const e = eb; eb = ec; ec = e; } for (const [p, e] of [[a, ea], [b, eb], [c, ec]] as const) { T.p.push(p[0]!, p[1]!, p[2]!); T.n.push(nx / l, ny / l, nz / l); T.e.push(e); } };
    const cara = (a: number[], b: number[], c: number[], d: number[]) => { tri(a, b, c, 0, 0, 0); tri(a, c, d, 0, 0, 0); }; cara(A[0]!, A[1]!, A[2]!, A[3]!); cara(B[0]!, B[1]!, B[2]!, B[3]!); cara(A[0]!, A[1]!, B[1]!, B[0]!); cara(A[3]!, A[2]!, B[2]!, B[3]!);
    for (const [q0, a, b, c, d] of [[P0, A[0]!, A[3]!, B[3]!, B[0]!], [P1, A[1]!, A[2]!, B[2]!, B[1]!]] as const) { tri(q0, a, b, 1, 0.45, 0.45); tri(q0, b, c, 1, 0.45, 0.45); tri(q0, c, d, 1, 0.45, 0.45); tri(q0, d, a, 1, 0.45, 0.45); } };
  /** Un tramo de listón entre dos nudos, partido en dos o tres; el maestro, además, rajado a lo largo. */
  const liston = (vert: boolean, x: number, y: number, largo: number, w: number) => { const n = largo > 7 ? 2 + (r() < 0.5 ? 1 : 0) : 1 + (r() < 0.5 ? 1 : 0), corte = [0]; for (let i = 1; i < n; i++) corte.push((i + (r() - 0.5) * 0.5) / n); corte.push(1); const lon = w > 1.6 ? 3 : 1; for (let i = 0; i < n; i++) for (let j = 0; j < lon; j++) { const a = corte[i]! * largo, b = corte[i + 1]! * largo, me = (a + b) / 2, g = w / lon, ge = (j + 0.5) * g - w / 2, T = { p: [] as number[], n: [] as number[], e: [] as number[] }; for (let k = 0; k < 2; k++) tira(T, vert, a - me - r() * 0.7, b - me + r() * 0.7, (k - 1) * g * 0.5, k * g * 0.5, lz * (0.42 + r() * 0.12)); trozo(W, vert ? x + ge : x + me, vert ? y + me : y + ge, 0.85, T, tp, 0.8); } };
  const i0 = Math.floor((cx - q.r - ox) / cw), i1 = Math.ceil((cx + q.r - ox) / cw), j0 = Math.floor((cy - q.r - oy) / ch), j1 = Math.ceil((cy + q.r - oy) / ch), dentro = (x: number, y: number) => Math.hypot(x - cx, y - cy) < q.r && y > pie && x > x0 && x < x1 && y < y1;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const X = ox + i * cw, Y = oy + j * ch, mx = X + cw / 2, my = Y + ch / 2;
    if (dentro(mx, my)) { // el cristal: estrella desde donde le da la onda, con un anillo roto en medio
      const hx = X + cw * (0.25 + r() * 0.5), hy = Y + ch * (0.25 + r() * 0.5), n = 7 + Math.floor(r() * 4), rayo: { a: number; b: P2; m: P2 }[] = [], tono = tv.clone().multiplyScalar(0.7 + r() * 0.5); const borde = (a: number): P2 => { const c = Math.cos(a), s = Math.sin(a), t = Math.min(c > 0 ? (X + cw - hx) / c : c < 0 ? (X - hx) / c : 1e9, s > 0 ? (Y + ch - hy) / s : s < 0 ? (Y - hy) / s : 1e9); return [hx + c * t, hy + s * t]; };
      for (let k = 0; k < n; k++) { const a = ((k + (r() - 0.5) * 0.7) / n) * 6.2832, b = borde(a), f = 0.3 + r() * 0.3; rayo.push({ a, b, m: [hx + (b[0] - hx) * f, hy + (b[1] - hy) * f] }); } const esq = ([[X, Y], [X + cw, Y], [X + cw, Y + ch], [X, Y + ch]] as P2[]).map((p) => ({ p, a: (Math.atan2(p[1] - hy, p[0] - hx) + 6.2832) % 6.2832 }));
      for (let k = 0; k < n; k++) { const u = rayo[k]!, w = rayo[(k + 1) % n]!, au = (u.a + 6.2832) % 6.2832, d = (w.a - u.a + 12.5664) % 6.2832, E = esq.map((z) => ({ p: z.p, d: (z.a - au + 6.2832) % 6.2832 })).filter((z) => z.d > 1e-4 && z.d < d).sort((a, b) => a.d - b.d); placa([[hx, hy], u.m, w.m], tono); placa([u.m, u.b, ...E.map((z) => z.p), w.b, w.m], tono); }
    }
    if (dentro(X, my)) { const M = cada && i % cada === 0; liston(true, X, Y, ch, M ? ancho : lx); } if (dentro(mx, Y)) liston(false, X, Y, cw, ly);
  }
  // esquirlas y astillas menudas, que llenan el aire
  for (let k = 0; k < 520; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * q.r * 0.9, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (!dentro(x, y)) continue; const w = 0.12 + r() * 0.5; placa([[x, y], [x + w, y + w * (r() - 0.3)], [x + w * (r() - 0.3), y + w * 1.3]], tv); }
  for (let k = 0; k < 260; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * q.r * 0.8, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (!dentro(x, y)) continue; const T = { p: [] as number[], n: [] as number[], e: [] as number[] }, l = 0.4 + r() * 1.3; tira(T, r() < 0.5, -l / 2, l / 2, -0.05, 0.05, 0.05); for (let i = 0; i < T.e.length; i++) T.e[i] = 1; trozo(W, x, y, 1.05, T, tp, 2); }
  const [mv, mm] = materiales(cache), gv = G.geo(), gw = W.geo(), root = new THREE.Group(); root.name = 'quiebro';
  for (const [g, m, n, o] of [[gw, mm, 'listones', 0], [gv, mv, 'cristales', 4]] as const) { const h = new THREE.Mesh(g, m); h.name = n; h.frustumCulled = false; h.castShadow = h.receiveShadow = false; h.matrixAutoUpdate = false; h.renderOrder = o; root.add(h); }
  return { root, mueve: (s) => { const on = s > q.s0 - 420 && s < q.s0 + 480; root.visible = on; if (on) uS.value = s; }, tira: () => { gv.dispose(); gw.dispose(); } };
}
