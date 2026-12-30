// Cascos varados · los témpanos del deshielo: hielo recién partido que se levanta del lago a los lados, con la luz de la salida entrándole por detrás.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogSun, uZen } from '../render/environment.ts';
import { fbm } from '../render/geo.ts';
import { hielo as hieloHondo } from '../render/hielo.ts';
const { abs, attribute, cameraPosition, dot, float, luminance, max, mix, mx_noise_float, normalize, positionWorld, pow, smoothstep, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
interface Marco { p: P3; r: P3; u: P3; f: P3 }
export interface Lago { marco: (s: number) => Marco; /** altura de la calzada y del agua, sobre el eje */ piso: (s: number) => number; agua: (s: number) => number; azar: () => number; conAire: (c: V, k?: number) => V }

/** Un trozo: `x` y `r` a la altura de la calzada, `h` lo que asoma sobre ella, `incl` metros que se va hacia fuera por metro que sube. */
interface Trozo { s: number; x: number; r: number; h: number; incl: number; cabeceo: number }

class Bloques {
  p: number[] = []; n: number[] = []; t: number[] = []; l: number[] = []; sem = 0;
  /** Los ejes de la pista (derecha, arriba, delante) son zurdos: se le da la vuelta para que la normal mire hacia fuera. */
  tri([q0, q1, q2]: [[P3, number[]], [P3, number[]], [P3, number[]]]) { const q = [q0, q2, q1], a = q[0]![0], m = q[1]![0].clone().sub(a).cross(q[2]![0].clone().sub(a)); if (m.lengthSq() < 1e-8) return; m.normalize(); for (const [p, t] of q) { this.p.push(p.x, p.y, p.z); this.n.push(m.x, m.y, m.z); this.t.push(t[0]!, t[1]!, t[2]!, t[3]!); this.l.push(t[4]!, t[5]!, this.sem); } }
  geo() { const g = new THREE.BufferGeometry(), at = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); at('position', this.p, 3); at('normal', this.n, 3); at('uv', this.t.flatMap((_, i) => (i % 4 === 0 ? [this.t[i]!, this.t[i + 1]!] : [])), 2); at('aT', this.t, 4); at('aL', this.l, 3); g.computeBoundingSphere(); return g; }
}

/** `aT` = metros alrededor, metros sobre el agua, metros hasta el canto, 1 en lo recién partido; `aL` = de lado y altura respecto a la calzada, y semilla. */
function trozo(B: Bloques, L: Lago, q: Trozo) {
  const R = L.azar, en = (a: number, b: number) => a + R() * (b - a), k = L.marco(q.s), y0 = L.piso(q.s), ag = L.agua(q.s), alto = y0 + q.h - ag, fondo = -5, d = Math.sign(q.x), sem = (B.sem = Math.floor(R() * 900) / 10);
  const M = 5 + Math.floor(R() * 3), K = alto > 30 ? 12 : 6, S = 3, N = M * S, g0 = en(0, 6.28), esq = Array.from({ length: M }, (_, i) => ({ a: g0 + ((i + en(-0.3, 0.3)) / M) * 6.283, r: en(0.72, 1.2), y: en(0.25, 0.85), m: en(0.5, 0.92), y2: en(0.6, 1.05), m2: en(0.55, 0.95) }));
  const niv = Array.from({ length: K + 1 }, (_, j) => (j === 0 || j === K ? j / K : (j + en(-0.35, 0.35)) / K));
  // dos cortes ladeados por arriba: la cima es una arista partida, no una tapa
  const corte = [0, 1].map((i) => { const a = en(0, 6.28), p = en(0.5, 1.5); return { x: Math.cos(a) * p, z: Math.sin(a) * p, h: alto * (i ? en(0.9, 1) : 1) + q.r * 0.3 * i }; }), techo = (x: number, z: number) => Math.min(...corte.map((c) => c.h + c.x * x + c.z * z), alto + q.r * 0.5);
  const lado = (y: number) => q.x + d * (y - (y0 - ag)) * q.incl, pos = (x: number, y: number, z: number): P3 => k.p.clone().addScaledVector(k.r, lado(y) + x).addScaledVector(k.u, ag + y).addScaledVector(k.f, z + (y - (y0 - ag)) * q.cabeceo);
  const planta = (i: number, t: number): [number, number, number] => { const e = Math.floor(i / S) % M, f = (i % S) / S, r = (c: (typeof esq)[0]) => q.r * c.r * (1 + 0.65 * Math.pow(1 - t, 1.6)) * (t > c.y ? c.m : 1) * (t > c.y2 ? c.m2 : 1), A = esq[e]!, C = esq[(e + 1) % M]!, ra = r(A), rc = r(C), ax = Math.cos(A.a) * ra, az = Math.sin(A.a) * ra, cx = Math.cos(C.a) * rc, cz = Math.sin(C.a) * rc, mella = 1 + 0.16 * fbm(e * 7.1 + f * 2.3 + sem, t * 7, sem, 2); return [(ax + (cx - ax) * f) * mella, (az + (cz - az) * f) * mella, Math.min(f, 1 - f) * Math.hypot(cx - ax, cz - az)]; };
  const punto = (i: number, j: number, per: number): [P3, number[]] => { const t = niv[j]!, [x, z, c] = planta(i % N, t), y = Math.max(fondo, Math.min(fondo + t * (alto - fondo + q.r * 0.5), techo(x, z))); return [pos(x, y, z), [per, y, Math.min(c, Math.max(0, techo(x, z) - y) + 0.15), 0, lado(y) + x, y - (y0 - ag)]]; };
  for (let i = 0; i < N; i++) { const p0 = (i / N) * q.r * 6.3, p1 = ((i + 1) / N) * q.r * 6.3; for (let j = 0; j < K; j++) { const a = punto(i, j, p0), b = punto(i + 1, j, p1), c = punto(i + 1, j + 1, p1), e = punto(i, j + 1, p0); B.tri([a, e, c]); B.tri([a, c, b]); }
    // la rotura de arriba, en tres anillos con escalones
    const tapa = (n: number, f: number): [P3, number[]] => { const [x, z] = planta(n % N, 1), y = Math.max(fondo, techo(x * f, z * f) - (f < 1 ? 0.08 * q.r * (0.5 + 0.5 * Math.sin(n * 2.7 + f * 11 + sem)) : 0)); return [pos(x * f, y, z * f), [x * f + 40, z * f, f < 1 ? 2.5 : 0.1, 1, lado(y) + x * f, y - (y0 - ag)]]; };
    for (const [f0, f1] of [[1, 0.62], [0.62, 0.25], [0.25, 0]] as const) { const a = tapa(i, f0), b = tapa(i + 1, f0), c = tapa(f1 ? i + 1 : 0, f1), e = tapa(f1 ? i : 0, f1); B.tri([a, e, c]); B.tri([a, c, b]); }
    // el collar: escarcha apelmazada donde toca el agua, de borde roto
    const falda = (n: number, f: number): [P3, number[]] => { const [x, z] = planta(n % N, 0.06), g = f ? 1.3 + 0.3 * fbm(n % N, sem, 3, 2) + (n % N % 2) * 0.12 : 0.9, y = f ? 0.1 : 1.6; return [pos(x * g, y, z * g), [n * 1.3, -2, 0, 0, lado(y) + x * g, y - (y0 - ag)]]; }; { const a = falda(i, 1), b = falda(i + 1, 1), c = falda(i + 1, 0), e = falda(i, 0); B.tri([a, e, c]); B.tri([a, c, b]); } }
}

/** Tramos de témpanos entre dos metros, listos para poner. Todos con el mismo material. */
export function tempanos(L: Lago, a: number, b: number): { geo: THREE.BufferGeometry; s0: number; s1: number }[] {
  const R = L.azar, en = (p: number, q: number) => p + R() * (q - p), fuera: { geo: THREE.BufferGeometry; s0: number; s1: number }[] = [], T = 6;
  for (let c = 0; c < T; c++) { const B = new Bloques(), s0 = a + ((b - a) * c) / T, s1 = a + ((b - a) * (c + 1)) / T;
    for (const d of [-1, 1]) {
      // uno enorme por tramo y lado, con sus astillas; medianos arrimados a la calzada; y pedazos sueltos en el agua
      const G = { s: en(s0, s1), x: d * en(58, 88), r: en(13, 22), h: en(16, 46), incl: en(0.02, 0.22), cabeceo: en(-0.15, 0.15) }; trozo(B, L, G); for (let i = 0; i < 2; i++) trozo(B, L, { s: G.s + en(-22, 22), x: G.x - d * en(6, 20), r: en(4, 9), h: G.h * en(0.1, 0.7), incl: en(0.15, 0.42), cabeceo: en(-0.3, 0.3) });
      for (let i = 0; i < 2; i++) { const r = en(4, 9.5), m = { s: en(s0, s1), x: d * (18 + r * 1.25 + en(0, 9)), r, h: en(-16, 11), incl: en(0.03, 0.2), cabeceo: en(-0.2, 0.2) }; trozo(B, L, m); if (R() < 0.7) trozo(B, L, { ...m, s: m.s + en(-9, 9), x: m.x + d * en(3, 9), r: r * en(0.3, 0.6), h: m.h + en(-14, 8), incl: en(0.25, 0.5) }); }
      for (let i = 0; i < 9; i++) { const s = en(s0, s1), r = Math.pow(R(), 2) * 7 + 1.4; trozo(B, L, { s, x: d * en(8, 74), r, h: L.agua(s) - L.piso(s) + r * en(0.35, 1.5), incl: en(-0.3, 0.3), cabeceo: en(-0.4, 0.4) }); }
    } fuera.push({ geo: B.geo(), s0, s1 }); }
  return fuera;
}

let mat: THREE.MeshBasicNodeMaterial | null = null;
/** Hielo limpio por dentro, blanco en cantos y roturas, nevado arriba. La luz viene de la salida, delante: lo delgado se enciende. */
export function materialTempano(conAire: Lago['conAire']) {
  if (mat) return mat; const m = (mat = new THREE.MeshBasicNodeMaterial()); m.name = 'témpanos'; m.fog = false;
  const T: V = varying(attribute('aT', 'vec4')).toVar(), Q: V = varying(attribute('aL', 'vec3')).toVar(), P: V = positionWorld, E: V = normalize(cameraPosition.sub(P)).toVar(), u: V = T.xy.add(vec2(Q.z.mul(3.1), 0)).toVar(), r1: V = mx_noise_float(P.mul(0.35)).toVar(), r2: V = mx_noise_float(P.mul(vec3(1.3, 0.5, 1.3))).toVar(), r3: V = mx_noise_float(P.mul(0.9).add(31)).toVar();
  const n0: V = normalize(varying(attribute('normal', 'vec3'))).toVar(), N: V = normalize(n0.add(vec3(r1, r2, r3).mul(0.2))).toVar(), fino: V = pow(abs(dot(N, E)).oneMinus(), 1.7).toVar();
  const I = hieloHondo({ u, hondo: 4.5, escala: 4, pasos: 5, grietas: 0.9, rayas: 0.05, burbujas: 0.7, sueltas: true, escarcha: 0.25, polvo: 0, borde: T.z, alcance: [230, 70] });
  const nieve: V = smoothstep(0.42, 0.72, n0.y.add(r1.mul(0.25))).toVar(), velo: V = smoothstep(0.1, 0.6, mx_noise_float(vec3(u.mul(vec2(0.9, 0.09)), Q.z)).add(r2.mul(0.3)).add(0.1)).mul(0.5), canto: V = smoothstep(1.3, 0.05, T.z.add(r3.mul(0.8))).mul(0.8), collar: V = smoothstep(8, 0.5, T.y.add(r1.mul(4)).add(r3.mul(1.5))).toVar(), blanco: V = max(max(velo, canto), max(collar, T.w.mul(0.35))).toVar();
  // la luz de fuera en láminas inclinadas: la misma lámina atraviesa un témpano y sigue en el siguiente
  const cielo: V = uFogCol.mul(0.6).add(uZen.mul(0.5)).toVar(), lam: V = smoothstep(0.08, 0.5, mx_noise_float(vec2(Q.x.add(Q.y.mul(0.5)).mul(0.055), Q.z.mul(0.004))).add(0.08)).toVar(), alto: V = smoothstep(-58, 14, Q.y).toVar(), arriba: V = N.y.mul(0.35).add(0.65);
  const gris = (c: V, k: number): V => mix(c, vec3(luminance(c)), k), dentro: V = gris(I.col.mul(vec3(1.2, 1.2, 0.86)).add(vec3(0.04, 0.09, 0.1)), 0.42).mul(cielo).mul(arriba).mul(2.3).add(vec3(0.05, 0.13, 0.15).mul(fino.add(0.35)).mul(cielo).mul(2)).add(gris(I.em, 0.35).mul(cielo).mul(1.6)), fuera: V = vec3(0.8, 0.9, 0.95).mul(cielo.add(vec3(0.03, 0.045, 0.055))).mul(arriba).mul(3.1);
  const paso: V = max(fino, canto.mul(0.7)).mul(0.75).add(0.1).mul(lam.mul(2.1).add(0.2)).mul(alto.mul(0.85).add(0.15)), calor: V = uFogSun.mul(mix(vec3(0.4, 0.95, 0.85), vec3(1.4, 0.95, 0.6), smoothstep(0.25, 0.85, lam.mul(fino.add(0.45))))).mul(paso).mul(nieve.mul(0.6).oneMinus());
  m.colorNode = conAire(mix(mix(dentro, fuera, blanco), vec3(0.92, 0.95, 0.98).mul(cielo.add(vec3(0.04, 0.05, 0.055))).mul(float(2.7).add(lam.mul(0.35))), nieve).add(calor), 0.75); return m;
}
