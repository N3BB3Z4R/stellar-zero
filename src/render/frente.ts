// El reventón de Coronación: dos muros de agua que salen de detrás, adelantan a la nave por fuera de la pista y se cierran lejos, por delante.
// Va por metros de pista, no por reloj: a la misma altura del mapa, siempre la misma ola. La malla es una tira por lado y la coloca el sombreador leyendo el trazado de una textura.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import type { Cauce } from './riada.ts';
import { lee } from './dibujo-agua.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { shared } from './shared.ts';
import type { Ctx } from '../fx/blast.ts';
import type { Curve } from '../track/curve.ts';
const { Fn, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, int, ivec2, length, max, mix, normalize, positionPrevious, positionWorld, pow, reflect, select, sin, smoothstep, textureLoad, varying, vec2, vec3 } = TSL as any;
type V = any;
/** Guion: metros desde que empieza el reventón y cuánto le saca el frente a la nave. */
const GUION: [number, number][] = [[-60, -190], [60, -45], [120, 35], [180, 110], [280, 215], [420, 430], [620, 820], [900, 1700]];
export function ventaja(x: number) { let i = 0; while (i < GUION.length - 2 && GUION[i + 1]![0] <= x) i++; const [a, p] = GUION[i]!, [b, q] = GUION[i + 1]!; return p + (q - p) * Math.max(0, Math.min(1.5, (x - a) / (b - a))); }
/** Salpicadura en el cristal: de 0 a 1 según lo que lleva recorrido del reventón. */
export const moja = (x: number) => (x > 88 && x < 330 ? Math.min(1, (x - 88) / 20) * Math.min(1, (330 - x) / 90) : 0);
const uF = shared(-1e4), uFa = shared(-1e4), uS = shared(0), uReloj = shared(0);
const DS = 10;
/** Corte de la ola: metros desde el eje, altura (0, río; 1, cresta), metros de más y cuánta espuma lleva. De la base a la cara, el labio que vuelca hacia la pista y el lomo. */
const CORTE: [number, number, number, number][] = [[23, 0, 0, 1], [26, 0.1, 0, 0.7], [32, 0.3, 0, 0.2], [37.5, 0.52, 0, 0.12], [40.5, 0.72, 0, 0.12], [40.5, 0.86, 0, 0.16], [38, 0.95, 0, 0.3], [34, 1, 0, 0.55], [30.5, 1, -0.4, 0.95], [28.6, 1, -1.6, 1], [28.8, 1, 0.6, 1], [31.5, 1, 2.8, 1], [36, 1, 4.4, 0.95], [43, 1, 5.6, 0.7], [52, 1, 7, 0.4], [62, 1, 9.5, 0.45], [72, 1, 11, 0.85], [80, 1, 9.5, 0.6], [94, 1, 5, 0.25], [120, 1, -2, 0.22], [160, 1, -13, 0.25], [215, 1, -28, 0.3], [290, 1, -50, 0.3]];
let tira: THREE.DataTexture | null = null;

export class Frente {
  s2: number; private s0: number; private n: number;
  constructor(v: Taller, c: Cauce, s2: number, pon: (g: THREE.BufferGeometry, m: THREE.Material, n: string) => void, mat: <T extends THREE.Material>(k: string, f: () => T) => T, trastos: () => THREE.BufferGeometry[]) {
    this.s2 = s2; this.s0 = s2 - 420; this.n = 210; this.traza(v, c); pon(this.tiras(), mat('frente', () => this.agua()), 'frente'); pon(this.flota(trastos()), mat('frente-restos', () => this.pecios()), 'restos del frente');
  }
  /** El trazado, metido en una textura: arriba, eje, altura de la calzada y río; abajo, techo de la ola a cada lado y hacia dónde cae la derecha. */
  private traza(v: Taller, c: Cauce) {
    const { n, s0 } = this, D = new Float32Array(n * 3 * 4), X: number[] = [], Y: number[] = [], Z: number[] = [], RX: number[] = [], RZ: number[] = [], T = [6, 6, 11, 11].map((t) => new Array<number>(n).fill(t)); // cerca a la izquierda, cerca a la derecha y lo mismo lejos
    for (let i = 0; i < n; i++) { const e = v.marco(s0 + i * DS).elements; X.push(e[12]!); Y.push(e[13]!); Z.push(e[14]!); RX.push(e[0]!); RZ.push(e[2]!); }
    // la cresta nunca corta la línea entre los ojos y la calzada que viene: en las curvas, por dentro, la ola va baja
    for (let i = 0; i < n; i++) for (let j = i + 6; j < Math.min(n, i + 42); j++) for (const xb of [-16, 0, 16]) { const ax = X[i]!, ay = Y[i]! + 4.6, az = Z[i]!, bx = X[j]! + RX[j]! * xb, by = Y[j]!, bz = Z[j]! + RZ[j]! * xb;
      for (let k = i + 1; k < j; k++) { const f = (k - i) / (j - i), dx = ax + (bx - ax) * f - X[k]!, dz = az + (bz - az) * f - Z[k]!, lat = dx * RX[k]! + dz * RZ[k]!; if (Math.abs(lat) > 21) { const l = (lat < 0 ? 0 : 1) + (Math.abs(lat) > 56 ? 2 : 0); T[l]![k] = Math.min(T[l]![k]!, ay + (by - ay) * f - Y[k]! - (l > 1 ? 13 : 6.5)); } } }
    for (const t of T) { const m = t.map((_, i) => Math.max(-22, Math.min(...t.slice(Math.max(0, i - 3), i + 4)))); for (let i = 0; i < n; i++) { let a = 0, w = 0; for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { a += m[j]!; w++; } t[i] = a / w; } }
    const sua = (A: number[]) => A.map((_, i) => { let a = 0, w = 0; for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) { a += A[j]!; w++; } return a / w; }), Ys = sua(Y);
    for (let i = 0; i < n; i++) { D.set([X[i]!, Ys[i]!, Z[i]!, Math.min(c.Y(Z[i]!), Ys[i]! - 18)], i * 4); D.set([T[0]![i]!, T[1]![i]!, RX[i]!, RZ[i]!], (n + i) * 4); D.set([T[2]![i]!, T[3]![i]!, 0, 0], (2 * n + i) * 4); }
    if (tira && tira.image.width === n) (tira.image as any).data = D; else tira = new THREE.DataTexture(D, n, 3, THREE.RGBAFormat, THREE.FloatType); tira.needsUpdate = true;
  }
  /** Dónde cae un punto de la ola. `a`, metros por detrás del frente; `l`, desde el eje; `h` y `e`, como en CORTE. */
  private sitio = (F: V, a: V, lado: V, l: V, h: V, e: V): V => {
    const S: V = F.sub(a).toVar(), u: V = S.sub(this.s0).div(DS).clamp(0, this.n - 1.01).toVar(), i: V = int(floor(u)), k: V = fract(u), t = tira!, A: V = mix(textureLoad(t, ivec2(i, 0)), textureLoad(t, ivec2(i.add(1), 0)), k).toVar(), B: V = mix(textureLoad(t, ivec2(i, 1)), textureLoad(t, ivec2(i.add(1), 1)), k).toVar(), L2: V = mix(textureLoad(t, ivec2(i, 2)), textureLoad(t, ivec2(i.add(1), 2)), k).toVar(), d: V = S.sub(uS).toVar();
    // cabeza que se encabrita, cuerpo que aguanta y cola que se va calmando
    const E: V = smoothstep(-16, 26, a).mul(smoothstep(16, 48, a).mul(smoothstep(140, 50, a)).mul(0.14).add(1)).mul(smoothstep(90, 620, a).oneMinus()).toVar(), cierra: V = smoothstep(260, 560, d).toVar();
    const techo: V = mix(mix(select(lado.lessThan(0), B.x, B.y), select(lado.lessThan(0), L2.x, L2.y), smoothstep(44, 70, l)), float(-16), cierra), onda: V = sin(S.mul(0.105).add(lado)).mul(1.5).add(sin(S.mul(0.041).sub(lado.mul(2)).sub(F.mul(0.02))).mul(2.6)).add(sin(a.mul(0.37).add(l.mul(0.21)).sub(uReloj.mul(2.1))).mul(1.1)).add(sin(a.mul(0.23).sub(l.mul(0.33)).add(lado.mul(2)).add(uReloj.mul(1.6))).mul(1.3)).toVar(), pico: V = sin(a.mul(0.43).add(lado).add(uReloj)).mul(sin(a.mul(0.27).sub(uReloj.mul(1.3)))).mul(smoothstep(0.8, 1, h)).mul(smoothstep(46, 30, l)).toVar();
    const x: V = l.add(sin(S.mul(0.067).add(lado.mul(1.7))).add(1).mul(h).mul(2.6)).add(pico.mul(2.4).add(smoothstep(0.8, 1, h).mul(1.2))).sub(cierra.mul(24)).max(0).mul(lado).toVar(), y: V = A.w.add(A.y.add(techo).sub(A.w).add(onda).mul(h).add(e).mul(E)).sub(E.oneMinus().mul(7)).toVar();
    return vec3(A.x.add(B.z.mul(x)), y, A.z.add(B.w.mul(x)));
  };
  private tiras() {
    const Q: number[] = [], C: number[] = [], N: number[] = [], I: number[] = [], AA = [-16, -10, -5, 0, 5, 10, 16, 23, 30, 37, 44, 51, 58, 65, 72, 80, 88, 96, 104, 112, 121, 130, 140, 150, 160, 171, 183, 196, 210, 226, 244, 264, 286, 310, 338, 370, 406, 446, 490, 540, 590, 630], m = CORTE.length;
    for (const lado of [-1, 1]) { const b = Q.length / 4; let arco = 0; const arcos = CORTE.map((p, j) => { if (j) { const q = CORTE[j - 1]!; arco += Math.hypot(p[0] - q[0], (p[1] - q[1]) * 45 + p[2] - q[2]); } return arco; });
      AA.forEach((a, i) => CORTE.forEach((p, j) => { const q = CORTE[Math.min(m - 1, j + 1)]!, o = j === m - 1 ? CORTE[j - 1]! : q; Q.push(a, lado, arcos[j]!, p[3]); C.push(p[0], p[1], p[2], j === m - 1 ? -1 : 1); N.push(o[0], o[1], o[2]); if (i && j) { const w = b + (i - 1) * m + j - 1, z = w + m; I.push(w, z, w + 1, z, z + 1, w + 1); } })); }
    return this.geo({ aOla: [Q, 4], aCorte: [C, 4], aSig: [N, 3] }, I);
  }
  private geo(A: Record<string, [number[], number]>, I: number[]) { const g = new THREE.BufferGeometry(), n = A.aOla![0].length / 4; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); for (const k in A) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k]![0], A[k]![1])); g.setIndex(I); return g; }
  private agua() {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const q: V = attribute('aOla', 'vec4'), c: V = attribute('aCorte', 'vec4'), sig: V = attribute('aSig', 'vec3');
    const nv: V = varying(Fn(() => { const p: V = this.sitio(uF, q.x, q.y, c.x, c.y, c.z).toVar(), ps: V = this.sitio(uF, q.x.sub(4), q.y, c.x, c.y, c.z), pq: V = this.sitio(uF, q.x, q.y, sig.x, sig.y, sig.z); return normalize(cross(ps.sub(p), pq.sub(p).mul(c.w)).mul(q.y).add(vec3(0, 1e-4, 0))); })());
    m.positionNode = Fn(() => { const p: V = this.sitio(uF, q.x, q.y, c.x, c.y, c.z).toVar(); positionPrevious.assign(this.sitio(uFa, q.x, q.y, c.x, c.y, c.z)); return p; })();
    m.colorNode = Fn(() => {
      const o: V = varying(q), k: V = varying(c), w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), S: V = uF.sub(o.x), h: V = k.y;
      const g0: V = normalize(nv).toVar(), g: V = select(dot(g0, d).greaterThan(0), g0.negate(), g0).toVar(), cerca: V = smoothstep(500, 40, l).toVar();
      // el dibujo corre hacia delante y sube por la cara
      const p: V = vec2(o.z.sub(uReloj.mul(9)).add(o.y.mul(37)), S.sub(uF.mul(0.72)).sub(uReloj.mul(16))).toVar(), a: V = lee(p, 63, 170).toVar(), b: V = lee(vec2(p.x.add(p.y.mul(0.12)), p.y), 27, 61, 0.31).toVar(), f: V = lee(vec2(p.x.sub(p.y.mul(0.1)), p.y), 9.5, 23, 0.67).toVar();
      const rel: V = a.xy.sub(0.5).mul(1.1).add(b.xy.sub(0.5).mul(1.1)).add(f.xy.sub(0.5).mul(cerca).mul(0.9)).toVar(), nn: V = normalize(g.add(vec3(rel.y.mul(0.8), rel.x.mul(0.9), rel.y.mul(-0.5)))).toVar(), alto: V = a.z.mul(0.4).add(b.z.mul(0.35)).add(f.z.mul(0.25)).toVar();
      const luz: V = uFogCol.mul(0.95).add(uFogSun.mul(0.42)).add(uZen.mul(0.35)), r: V = reflect(d, nn).toVar(), cielo: V = mix(mix(vec3(0.012, 0.035, 0.03), uFogCol.mul(0.8), smoothstep(-0.05, 0.4, r.y)), uZen.mul(1.2).add(uFogCol.mul(0.2)), smoothstep(0.3, 0.85, r.y)), fr: V = pow(max(dot(d, nn).negate(), 0).oneMinus().clamp(0, 1), 4).mul(0.6).add(0.03);
      // la pared deja pasar la luz donde es fina: negra abajo, turquesa encendida bajo el labio
      const fino: V = smoothstep(0.35, 1, h).toVar(), honda: V = mix(vec3(0.004, 0.028, 0.022), vec3(0.03, 0.2, 0.15), fino.mul(0.8).add(alto.sub(0.45).mul(0.5)).clamp(0, 1)).mul(alto.mul(1.1).add(0.45)).add(vec3(0.05, 0.36, 0.28).mul(luz).mul(fino.mul(fino)).mul(smoothstep(0.42, 0.7, alto).mul(0.8).add(0.12)));
      const c1: V = mix(honda, cielo, fr).add(uFogSun.mul(pow(max(dot(r, uSun), 0), 40)).mul(1.4)).toVar();
      // espuma: hierve en la cabeza y en el labio, se descuelga en hilos por la cara y se rompe en celdas por el lomo
      const hilos: V = lee(vec2(p.x.mul(0.16).add(b.y.mul(5)), p.y), 21, 34, 0.13).z.toVar(), cabeza: V = smoothstep(95, 8, o.x), hay: V = max(max(o.w.mul(0.98), cabeza.mul(1.15)), smoothstep(0.5, 0.72, hilos).mul(h.mul(0.6).add(0.3))).add(smoothstep(0.55, 0.75, alto).mul(0.25)).toVar();
      const fina: V = lee(p, 17, 27, 0.5).w.mul(0.55).add(lee(p, 5, 8, 0.2).w.mul(0.45).mul(cerca)).add(cerca.oneMinus().mul(0.16)).toVar(), esp: V = smoothstep(float(0.98).sub(hay), float(1.34).sub(hay), fina.add(0.12)).toVar();
      const blanco: V = mix(vec3(0.16, 0.44, 0.46), vec3(1.25, 1.5, 1.62), smoothstep(0.32, 0.78, fina.mul(0.65).add(f.z.mul(0.3)).add(b.z.mul(0.28)))).mul(luz).mul(b.z.mul(1.1).add(0.4)).mul(dot(nn, uSun).mul(0.45).add(0.85)).mul(nn.y.mul(0.2).add(0.85));
      const col: V = mix(c1, blanco, esp.mul(0.94)), aire: V = mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.8)); return mix(aire, col, exp(l.mul(uFogD).mul(-1.1)));
    })(); return m;
  }
  /** Lo que lleva dentro: árboles, tejados y vagones dando tumbos en la cresta. */
  private flota(T: THREE.BufferGeometry[]) {
    const P: number[] = [], K: number[] = [], Q: number[] = [], C: number[] = [], N: number[] = [], I: number[] = []; T.forEach((g, i) => { const p = g.attributes.position!, c = g.attributes.color!, b = P.length / 3, lado = i % 2 ? 1 : -1, a = 18 + ((i * 0.618) % 1) * 230, l = 34 + ((i * 0.37) % 1) * 42; for (let k = 0; k < p.count; k++) { P.push(p.getX(k), p.getY(k), p.getZ(k)); K.push(c.getX(k), c.getY(k), c.getZ(k)); Q.push(a, lado, i * 1.7, 0.7 + ((i * 0.53) % 1)); C.push(l, 1, 4 + (l - 34) * 0.15, 1); N.push(0, 0, 0); I.push(b + k); } g.dispose(); });
    const g = this.geo({ aOla: [Q, 4], aCorte: [C, 4], aTinte: [K, 3] }, I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
  }
  private pecios() {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), q: V = attribute('aOla', 'vec4'), c: V = attribute('aCorte', 'vec4'), co: V = attribute('aTinte', 'vec3');
    m.positionNode = Fn(() => { const p: V = TSL.positionGeometry as any, gi = (t: V): V => { const an: V = t.mul(q.w).mul(1.5).add(q.z).toVar(), s: V = sin(an), k: V = cos(an), y: V = p.y.mul(k).sub(p.z.mul(s)).toVar(), z: V = p.y.mul(s).add(p.z.mul(k)).toVar(), b: V = q.z.mul(3).add(t.mul(0.4)); return vec3(p.x.mul(cos(b)).add(z.mul(sin(b))), y, z.mul(cos(b)).sub(p.x.mul(sin(b)))); }; positionPrevious.assign(this.sitio(uFa, q.x, q.y, c.x, c.y, c.z).add(gi(uReloj))); return this.sitio(uF, q.x, q.y, c.x, c.y, c.z).add(gi(uReloj)); })();
    m.colorNode = co.mul(0.8); m.roughnessNode = float(0.45); m.metalnessNode = float(0); m.emissiveNode = co.mul(uFogCol.mul(0.5).add(uZen.mul(0.3))).mul(0.6); return m;
  }
  /** Devuelve el metro de pista por el que va el frente. */
  update(s: number, t: number) { const x = s - this.s2, F = s + ventaja(x); uFa.value = Math.abs(F - uF.value) < 200 ? uF.value : F; uF.value = F; uS.value = s; uReloj.value = t % 500; return F; }
  static ve(x: number) { return x > 0 && x < 900; }
}
const agua = new THREE.Color(0.75, 0.88, 0.88); let acc = 0; const o = new Float64Array(12), p = new THREE.Vector3(), v = new THREE.Vector3();
/** Rociones: del frente, que levanta una nube, y del labio que pasa junto a la nave. */
export function rocia(X: Ctx, cu: Curve, s: number, y: number, vel: number, s2: number, dt: number): number {
  const x = s - s2; if (x < 40 || x > 460) return 0; const d = ventaja(x); acc += dt; if (acc > 0.04) { acc = 0;
    for (const lado of [-1, 1]) { const echa = (e: number, l: number, h: number, n: number, size: number, alpha: number, sube: number) => { cu.at(s + e, lado * l, y + h, o, true); p.set(o[0]!, o[1]!, o[2]!); v.set(o[9]! * vel * 1.2 + o[6]! * sube - o[3]! * lado * 5, o[10]! * vel + o[7]! * sube, o[11]! * vel * 1.2 + o[8]! * sube - o[5]! * lado * 5); X.P.emit({ p, n, v, vel: 8, spread: 4, color: agua, alpha, size, life: 1.1, grav: 14, drag: 0.7 }); };
      if (d > -40 && d < 420) { echa(d - 4, 40 + Math.random() * 40, 14, 34, 4.2, 0.36, 22); echa(d - 26, 31, 9, 20, 2.4, 0.34, 11); echa(d - 50 - Math.random() * 60, 70, 20, 16, 3, 0.26, 10); } if (x > 90) { echa(18 + Math.random() * 90, 30, 7, 12, 1.1, 0.35, 5); echa(20 + Math.random() * 60, 29, 6, 26, 0.16, 0.8, 7); } } }
  return Math.exp(-(((d - 5) / 45) ** 2)) * dt * 7;
}
