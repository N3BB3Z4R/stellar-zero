// Piedra caliza, setas, cristales y agua de una cueva. La luz va cocida en los vértices: color (`aC`) y de dónde viene (`aL`), así el relieve de la piedra se ilumina de verdad sin una sola luz de escena.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogD, uSun } from './environment.ts';
import { SLOTS, type Materials } from './materials.ts';
import { lee } from './dibujo-agua.ts';
import { shared } from './shared.ts';
const { abs, attribute, cameraPosition, cross, dFdx, dFdy, dot, exp, float, fwidth, length, max, min, mix, modelWorldMatrix, mx_noise_float, normalize, positionGeometry, positionWorld, pow, reflect, smoothstep, texture, time, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; export type P3 = THREE.Vector3; export type C3 = readonly [number, number, number];
export const NADA: C3 = [0, 0, 0];
/** Metro de la nave, día que entra, grietas de la bóveda y metro hasta el que la cueva está encendida. */
export const uS = shared(0), uDia = shared(0), uGrieta = shared(0), uFrente = shared(1e6);
/** El colmillo: cuánto le queda a la luz de la cueva (1, toda), cuánto alumbra la salida, y dónde está. */
export const uApaga = shared(1), uSale = shared(0), uBoca = shared(new THREE.Vector3());
/** Cuánto ha crecido el boquete: de 0, un punto al fondo, a 1, toda la pantalla. */
export const uAbre = shared(0), uAbre2 = shared(0), uSale2 = shared(0);
/** El golpe en el río: segundos (a 85 m/s) desde que se clava. */
export const uGolpe = shared(-1);
/** Dónde va la nave y hacia dónde: las esporas se apartan de su estela. */
export const uNave = shared(new THREE.Vector3()), uRumbo = shared(new THREE.Vector3(0, 0, -1));

/** Malla por trozos. `q`, hacia dónde mira la cara; `d` y `u`, según el material; `c`, luz que recibe (piedra, agua) o que da (seta, cristal). */
export class Malla {
  p: number[] = []; q: number[] = []; d: number[] = []; u: number[] = []; c: number[] = []; i: number[] = []; o: number[] = []; f: number[] = [];
  v(p: P3, q: P3, d: readonly [number, number, number, number], u: number, w: number, c: C3 = NADA) { this.p.push(p.x, p.y, p.z); this.q.push(q.x, q.y, q.z); this.d.push(d[0], d[1], d[2], d[3]); this.u.push(u, w); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  cara(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  /** Cose dos filas seguidas de vértices. */
  cose(a: number[] | null, b: number[]) { if (a) for (let i = 1; i < b.length; i++) this.cara(a[i - 1]!, a[i]!, b[i]!, b[i - 1]!); }
}

// ---------- el dibujo de la colada: chorreras verticales, anillos de crecida y churretes. Rojo y verde, la pendiente; azul, la altura; alfa, la mancha
const LU = 52, LV = 90;
let dibujo: THREE.DataTexture | null = null;
function colada() {
  if (dibujo) return dibujo; const N = 512, h = new Float32Array(N * N), m = new Float32Array(N * N), az = (x: number, y: number, k: number) => { let a = Math.imul(x * 374761393 + y * 668265263 + k * 1274126177, 1103515245); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
  const suma = (D: Float32Array, FU: number, FV: number, amp: number, k: number, f: (n: number) => number) => { const T = new Float32Array(FU * FV * 2); for (let i = 0; i < FU * FV; i++) { const a = az(i % FU, (i / FU) | 0, k) * 6.2832; T[i * 2] = Math.cos(a); T[i * 2 + 1] = Math.sin(a); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * FU, w = (y / N) * FV, i = u | 0, j = w | 0, a = u - i, b = w - j, g = (p: number, q: number) => { const c = (((j + q) % FV) * FU + ((i + p) % FU)) * 2; return T[c]! * (a - p) + T[c + 1]! * (b - q); }, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10); D[y * N + x]! += amp * f((g(0, 0) * (1 - s) + g(1, 0) * s) * (1 - t) + (g(0, 1) * (1 - s) + g(1, 1) * s) * t); } };
  const lomo = (n: number) => Math.sqrt(Math.min(1, Math.abs(n) * 2.2)), igual = (n: number) => n; // lomos redondos con el surco afilado: así chorrea la caliza
  suma(h, 7, 3, 1.7, 1, lomo); suma(h, 19, 5, 0.6, 2, lomo); suma(h, 47, 13, 0.16, 3, lomo); suma(h, 5, 7, 0.8, 4, igual); suma(h, 13, 17, 0.35, 5, igual); suma(h, 40, 60, 0.22, 6, igual); suma(h, 90, 140, 0.12, 10, igual);
  suma(m, 11, 2, 0.6, 7, igual); suma(m, 34, 4, 0.35, 8, igual); suma(m, 4, 6, 1.1, 9, igual); suma(m, 21, 33, 0.4, 11, igual);
  let lo = 1e9, hi = -1e9; for (const a of h) { lo = Math.min(lo, a); hi = Math.max(hi, a); } const D = new Uint8Array(N * N * 4), c = (v: number) => Math.max(0, Math.min(255, v * 255));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, du = ((h[y * N + ((x + 1) % N)]! - h[y * N + ((x + N - 1) % N)]!) * N) / LU / 2, dv = ((h[((y + 1) % N) * N + x]! - h[((y + N - 1) % N) * N + x]!) * N) / LV / 2; D[i * 4] = c(0.5 + du / 6); D[i * 4 + 1] = c(0.5 + dv / 6); D[i * 4 + 2] = c((h[i]! - lo) / (hi - lo)); D[i * 4 + 3] = c(0.5 + m[i]! * 0.6); }
  dibujo = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); dibujo.wrapS = dibujo.wrapT = THREE.RepeatWrapping; dibujo.magFilter = THREE.LinearFilter; dibujo.minFilter = THREE.LinearMipmapLinearFilter; dibujo.generateMipmaps = true; dibujo.anisotropy = 4; dibujo.needsUpdate = true; return dibujo;
}

// ---------- piezas comunes de los sombreadores
/** Bruma: tapa con la distancia, se tiñe de la luz que hay cerca y se posa sobre el agua. */
const aire = (c: V, K: V, alto: V, l: V): V => { const lejos = exp(l.mul(uFogD).mul(-0.85)).oneMinus(), baja = exp(max(alto, 0).div(-16)).mul(smoothstep(40, 420, l)).mul(0.42); return mix(c, uFogCol.mul(baja.mul(1.1).add(1)).add(K.mul(0.05)), min(lejos.add(baja), 0.95)); };
/** Cuánto está encendido ese metro: en la catedral la luz corre por la bóveda por delante de la nave. */
const prende = (s: V): V => varying(smoothstep(uFrente.add(90), uFrente, s).mul(0.94).add(0.06).mul(uApaga));
/** Luz de la única salida: rasante, desde el fondo del túnel, y más viva cuanto más cerca de ella. */
const salida = (N: V, dir: V): V => { const v = uBoca.sub(positionWorld).toVar(), d = length(v).toVar(), u = v.div(d).toVar(), c = dot(N, u).toVar(), canto = pow(max(dot(N, dir), 0).oneMinus(), 3).mul(max(dot(u, dir).negate(), 0)); return vec3(1.7, 1.36, 0.92).mul(max(c, 0).mul(1.5).add(canto.mul(1.3))).mul(uSale).div(d.mul(d).div(9000).add(1)); };
/** Hacia dónde crecen `u` y `w` sobre la superficie: para inclinar la normal y para mirar por dentro del cristal. */
const ejes = (N: V, U: V) => { const px = dFdx(positionWorld).toVar(), py = dFdy(positionWorld).toVar(), a = dFdx(U).toVar(), b = dFdy(U).toVar(), r1 = cross(py, N).toVar(), r2 = cross(N, px).toVar(), det = dot(px, r1).toVar(), k = float(1).div(det.add(det.lessThan(0).select(float(-1e-7), float(1e-7)))).toVar(); return [r1.mul(a.x).add(r2.mul(b.x)).mul(k).toVar(), r1.mul(a.y).add(r2.mul(b.y)).mul(k).toVar()] as [V, V]; };
const basico = (n: string, o: THREE.MeshBasicNodeMaterialParameters = {}) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, ...o }); m.name = n; m.fog = false; m.forceSinglePass = true; return m; };
const mira = () => { const d = cameraPosition.sub(positionWorld).toVar(), l = length(d).toVar(); return { l, dir: d.div(l).toVar() }; };

/** Lo que se desprende de la bóveda, con todo lo que lleva pegado: gira sobre su centro `aO`, se abre hacia `aF.xz` (por `aF.y`) y cae desde el metro `aF.w`. */
const desprende = () => { const O: V = attribute('aO', 'vec3'), F: V = attribute('aF', 'vec4'), t = max(uS.sub(F.w), 0).div(85).toVar(), a = t.mul(1.1), e = normalize(vec3(F.z, 0.3, F.x)), q = positionGeometry.sub(O), c = a.cos(), s = a.sin(), g = q.mul(c).add(cross(e, q).mul(s)).add(e.mul(dot(e, q)).mul(c.oneMinus())); return { t, pos: O.add(g).add(vec3(F.x, 0, F.z).mul(t.mul(30).mul(F.y))).sub(vec3(0, 1, 0).mul(min(t.mul(t).mul(21), 700))) }; };
/** `piedra`: `aD` = metro, alto sobre el agua, sombra propia, calor de la grieta. `cae`: los trozos de bóveda, que se sueltan en su metro. `viva`: copias con su propio calor. */
function piedra(mats: Materials, tipo: 'fija' | 'cae' | 'viva' | 'colmillo') {
  const m = basico('piedra ' + tipo), cae = tipo === 'cae'; let viva: V = float(1);
  if (cae) { const d = desprende(); viva = varying(smoothstep(0.8, 0.1, d.t)); m.positionNode = d.pos; }
  // colmillo: gira entero con su matriz, y la luz que lleva cocida, con él. La costra que tapa su costado partido se despega en el metro `aF.w`, se abre hacia su lado `aF.xyz` y cae a plomo al río
  const gira = (v: V): V => tipo === 'colmillo' ? modelWorldMatrix.mul(vec4(v, 0)).xyz : v;
  if (tipo === 'colmillo') { const O: V = attribute('aO', 'vec3'), F: V = attribute('aF', 'vec4'), t = max(uS.sub(F.w), 0).div(85).toVar(), a = t.mul(1.7), e = normalize(cross(F.xyz, vec3(0.2, 1, 0.1))), q = positionGeometry.sub(O), c = a.cos(), s = a.sin(), g = q.mul(c).add(cross(e, q).mul(s)).add(e.mul(dot(e, q)).mul(c.oneMinus())), cae = min(t.mul(t).mul(30), 400), abajo = vec4(0, -1, 0, 0).mul(modelWorldMatrix).xyz; m.positionNode = O.add(g.mul(smoothstep(3.6, 2.6, t))).add(abajo.mul(cae)).add(F.xyz.mul(t.mul(34))).add(vec3(0, 1, 0).mul(min(t, 1).mul(8))); }
  const D: V = varying(attribute('aD', 'vec4')), K: V = varying(tipo === 'viva' ? attribute('aI', 'vec3') : attribute('aC', 'vec3')).mul(prende(attribute('aD', 'vec4').x)).toVar(), U: V = varying(attribute('aU', 'vec2')), L: V = tipo === 'viva' ? varying(attribute('aL', 'vec3').add(vec3(0.5, -0.3, 0.6))) : varying(gira(attribute('aL', 'vec3'))), { l, dir } = mira(), T = colada();
  const cerca = smoothstep(150, 25, l).toVar(), a: V = texture(T, U.div(vec2(LU, LV))).toVar(), b: V = texture(T, U.div(vec2(5.3, 7.1)).add(vec2(0.37, 0.11))).toVar(), S = SLOTS.indexOf('rock'), fino: V = texture(mats.c, U.div(4.6)).depth(S).rgb.toVar(), N0: V = normalize(varying(gira(attribute('normal', 'vec3')))).toVar(), [gU, gV] = ejes(N0, U);
  const pend = a.xy.sub(0.5).mul(4.4).mul(smoothstep(900, 200, l)).add(b.xy.sub(0.5).mul(1.5).mul(cerca)).toVar(), N: V = normalize(N0.sub(gU.mul(pend.x)).sub(gV.mul(pend.y))).toVar(), hueco = smoothstep(0.1, 0.55, a.z).mul(0.72).add(0.28).mul(mix(float(1), smoothstep(0.1, 0.5, b.z).mul(0.5).add(0.6), cerca)).mul(D.z).toVar();
  const gris = dot(fino, vec3(0.33)).mul(3.6).add(0.18), alb = mix(mix(vec3(0.74, 0.66, 0.54), vec3(0.5, 0.33, 0.2), smoothstep(0.52, 0.9, a.w)), vec3(0.3, 0.3, 0.28), smoothstep(0.46, 0.1, a.w)).mul(gris).toVar(), moja = smoothstep(0.42, 0.2, a.w).mul(0.7).add(smoothstep(0.55, 0.8, b.w).mul(0.3)).add(0.25).toVar();
  const ll = length(L).toVar(), ld = L.div(ll.add(1e-4)).toVar(), dif = mix(float(0.5), max(dot(N, ld).mul(0.8).add(0.2), 0).mul(1.5), ll), sol = max(dot(N, uSun), 0).mul(0.9).add(N.y.mul(0.18)).add(0.2).mul(uDia), amb = uFogCol.mul(N.y.mul(0.35).add(0.9)).add(vec3(0.012, 0.02, 0.026));
  const fr = pow(max(dot(N, dir), 0).oneMinus(), 4), R = reflect(dir.negate(), N), br = pow(max(dot(R, ld), 0), 26).mul(ll).mul(2.6), luz = K.mul(0.8).add(dot(K, vec3(0.3, 0.5, 0.35)).mul(vec3(0.42, 0.37, 0.32))).mul(dif).mul(4.2).add(amb.mul(0.8)).add(vec3(1.5, 1.22, 0.86).mul(sol).mul(3)).add(salida(N, dir).mul(3.4)), mojado = K.mul(br).add(K.mul(0.35).add(uFogCol.mul(0.9)).mul(fr)).mul(moja);
  let col: V = alb.mul(luz).mul(hueco).add(mojado.mul(hueco));
  if (cae) { const pq: V = varying(positionGeometry).toVar(), n1 = mx_noise_float(pq.mul(0.035)).toVar(), n2 = mx_noise_float(pq.mul(vec3(0.2, 0.42, 0.2))).toVar(), raja = smoothstep(0.05, 0.006, abs(n1.add(n2.mul(0.25)))).add(smoothstep(0.03, 0.004, abs(n2.sub(n1))).mul(0.6)).mul(smoothstep(uGrieta, uGrieta.sub(70), D.x)).mul(viva); col = col.add(vec3(5, 3.6, 1.9).mul(raja)); }
  // el costado partido enseña cómo creció: anillos a lo largo, del corazón de calcita al canto. `aD.w` = 2 + lado (de −1 a 1); 0 en lo demás
  if (tipo === 'colmillo') { const lado = abs(D.w.sub(2)).toVar(), r = lado.add(mx_noise_float(U.mul(vec2(0.12, 0.05))).mul(0.16)).add(b.w.sub(0.5).mul(0.05)).toVar(), anillo = r.mul(31).sin().mul(0.5).add(0.5).mul(r.mul(11.3).sin().mul(0.35).add(0.65)), nucleo = smoothstep(0.16, 0.07, r); col = mix(col, col.mul(mix(vec3(0.5, 0.31, 0.18), vec3(1.3, 1.22, 1.08), anillo).add(vec3(0.8, 0.95, 1).mul(nucleo))), smoothstep(0.4, 0.6, D.w)); }
  if (tipo === 'viva') { const cal: V = varying(attribute('aT', 'float')).toVar(), raja = smoothstep(0.09, 0.02, abs(b.z.sub(0.5)).min(abs(a.z.sub(0.55)))).add(smoothstep(0.6, 1, D.w).mul(1.1)).mul(smoothstep(0.02, 0.6, D.w)); col = col.add(mix(vec3(3.2, 0.42, 0.03), vec3(6, 1.5, 0.14), cal).mul(raja).mul(cal).mul(smoothstep(2, 45, l).mul(0.6).add(0.4))).add(vec3(0.5, 0.07, 0.01).mul(cal).mul(D.w.add(0.25))); }
  m.colorNode = aire(col, K, D.y, l); return m;
}
/** La salida al fondo del túnel: un boquete de luz de borde roto que crece con `uAbre`, con su resplandor; a ras de calzada se aclara para que se lea la pista de detrás. `aU`, de −1 a 1. */
function boca(uAbre: V, uSale: V) {
  const m = basico('boca de luz', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), U: V = varying(attribute('aU', 'vec2')), r = length(U).toVar(), an = U.div(r.add(1e-4)).toVar(), roto = mx_noise_float(vec3(an.mul(2.3), 1.7)).mul(0.1).add(mx_noise_float(vec3(an.mul(7), 4.1)).mul(0.035)).toVar(), R = mix(float(0.13), float(1.15), uAbre).toVar(), suelo = mix(float(1), smoothstep(-0.05, 0.32, U.y).mul(0.94).add(0.06), smoothstep(0.1, 0.5, uAbre)), cor = smoothstep(R, R.mul(0.8), r.add(roto.mul(uAbre.mul(1.5).add(0.6)))).mul(suelo), ray = mx_noise_float(vec3(an.mul(5), uS.mul(0.012))).mul(0.5).add(0.6), halo = exp(max(r.sub(R.mul(0.8)), 0).mul(-5)).mul(ray).mul(smoothstep(1, 0.6, r)).mul(suelo);
  m.colorNode = vec3(5.4, 4.5, 3.1).mul(cor).add(vec3(1.7, 1.12, 0.6).mul(halo)).mul(uSale); return m;
}
/** Setas: `aD` = metro, radio en el sombrero o tramo del pie (0 a 1), parte (0 pie, 1 encima, 2 láminas), alto sobre el agua. `aU` = vuelta entera de 0 a 1 y un número propio. */
function seta() {
  const m = basico('seta');
  const D: V = varying(attribute('aD', 'vec4')), K: V = varying(attribute('aC', 'vec3')).mul(prende(attribute('aD', 'vec4').x)).toVar(), U: V = varying(attribute('aU', 'vec2')), { l, dir } = mira(), N: V = normalize(varying(attribute('normal', 'vec3'))).toVar(), T = colada(), q = D.y.toVar();
  const t: V = texture(T, vec2(U.x.mul(3), q.mul(0.35).add(U.y))).toVar(), pi: V = texture(T, vec2(U.x.mul(2).add(U.y), q.mul(0.9))).toVar(), can = abs(dot(N, dir)).toVar(), fr = pow(can.oneMinus(), 2.5).toVar();
  // encima: carne mate que se enciende hacia el borde, donde la luz de dentro la cruza, con motas
  const mota = smoothstep(0.74, 0.86, pi.w).mul(smoothstep(0.97, 0.75, q)), estria = abs(U.x.mul(44).fract().sub(0.5)).mul(2).mul(smoothstep(0.45, 0.95, q)).mul(smoothstep(0.8, 0.25, fwidth(U.x.mul(44)))).toVar(), aro = q.mul(34).add(t.z.mul(5)).sin().mul(0.5).add(0.5), top = K.mul(pow(q, 5).mul(0.85).mul(estria.mul(0.65).oneMinus()).add(0.05).add(t.z.mul(0.1)).add(aro.mul(0.07))).add(K.mul(mota).mul(0.9)).add(K.mul(fr).mul(0.55)).add(uFogCol.mul(max(N.y, 0).mul(0.5).add(0.15))).add(vec3(0.5, 0.42, 0.3).mul(uDia).mul(max(dot(N, uSun), 0).add(0.15)));
  // debajo: láminas de luz del pie al borde
  const w = U.x.mul(56), ray = abs(w.fract().sub(0.5)).mul(2), nit = smoothstep(0.8, 0.25, fwidth(w)), lam = mix(float(0.55), smoothstep(0.15, 0.95, ray), nit), deb = K.mul(lam.mul(1.9).add(0.35)).mul(q.oneMinus().mul(0.9).add(0.65)).add(K.mul(K).mul(lam).mul(0.5));
  // pie: fibras, y la luz que baja del sombrero
  const fib = abs(U.x.mul(16).add(t.x.mul(0.8)).fract().sub(0.5)).mul(2).mul(smoothstep(0.7, 0.2, fwidth(U.x.mul(16)))).toVar(), pal = K.mul(0.75).add(dot(K, vec3(0.33)).mul(vec3(0.5, 0.44, 0.38))), pie = pal.mul(pow(q, 3).mul(1.1).add(0.1)).mul(t.z.mul(0.9).add(0.45)).mul(fib.mul(1.15).add(0.32)).add(K.mul(fr).mul(0.3).mul(q)).add(uFogCol.mul(t.z).mul(0.5));
  m.colorNode = aire(mix(mix(pie, top.mul(1.7), smoothstep(0.4, 0.6, D.z)), deb, smoothstep(1.4, 1.6, D.z)), K, D.w, l); return m;
}
/** Cristales: `aD` = metro, tramo de la raíz a la punta, lado a lado de la cara (−1 a 1), metros que se encoge al tenerlo encima. `aU`, metros sobre la cara. */
function cristal() {
  const m = basico('cristal'), A: V = attribute('aD', 'vec4'), pg: V = positionGeometry; m.positionNode = pg.add(vec3(0, 1, 0).mul(A.w.mul(smoothstep(15, 6, length(pg.sub(cameraPosition))))));
  const D: V = varying(A), K: V = varying(attribute('aC', 'vec3')).mul(prende(A.x)).toVar(), U: V = varying(attribute('aU', 'vec2')), { l, dir } = mira(), N0: V = normalize(varying(modelWorldMatrix.mul(vec4(attribute('normal', 'vec3'), 0)).xyz)).toVar(), N: V = N0.mul(dot(N0, dir).lessThan(0).select(float(-1), float(1))).toVar(), [gU, gV] = ejes(N, U), T = colada(), cn = max(dot(N, dir), 0.22).toVar();
  // por dentro: dos velos a distinta hondura, corridos según se mira
  const cor = vec2(dot(dir, gU), dot(dir, gV)).div(cn).toVar(), v1: V = texture(T, U.sub(cor.mul(1.1)).div(vec2(11, 19))), v2: V = texture(T, U.sub(cor.mul(3)).div(vec2(17, 23)).add(0.4)), den = smoothstep(0.35, 0.8, v1.z).mul(0.75).add(smoothstep(0.5, 0.75, v2.w).mul(0.9)).mul(smoothstep(260, 50, l)).add(smoothstep(50, 260, l).mul(0.45)).toVar(), faceta = dot(N0, vec3(0.62, 0.35, 0.7)).mul(0.5).add(0.5).toVar();
  const h = D.y.toVar(), canto = smoothstep(0.84, 0.97, abs(D.z)).toVar(), fr = pow(cn.oneMinus(), 3), cuerpo = K.mul(pow(h.oneMinus(), 2).mul(0.9).add(pow(h, 3).mul(0.7)).add(0.16)).mul(den.mul(1.1).add(0.35)).mul(cn.mul(0.55).add(0.6));
  const blanco = dot(K, vec3(0.33)), brillo = K.mul(0.7).add(blanco.mul(0.35)).mul(canto.mul(0.9).add(fr.mul(0.8))).add(uFogCol.mul(fr).mul(1.5)).add(vec3(1.2, 1, 0.7).mul(uDia).mul(pow(max(dot(reflect(dir.negate(), N), uSun), 0), 20)));
  m.colorNode = aire(cuerpo.mul(faceta.mul(3.6).add(0.5)).add(brillo.mul(faceta.add(0.5))), K, float(60), l); return m;
}
/** Agua quieta. Debajo hay una copia del revés de setas, cristales y paredes: lo que se ve de frente es casi todo reflejo; hacia abajo, agua negra. `aD` = metro, x, −, −. */
function agua() {
  const m = basico('agua de cueva', { transparent: true, depthWrite: false }), A: V = attribute('aD', 'vec4'), K: V = varying(attribute('aC', 'vec3')).mul(prende(A.x)).toVar(), { l, dir } = mira(), P = positionWorld, x: V = lee(P.xz.add(time.mul(0.45)), 47, 53).toVar(), y: V = lee(P.zx.sub(time.mul(0.25)), 13, 17).toVar(), cerca = smoothstep(420, 60, l).toVar();
  const cel = P.xz.div(44).floor().toVar(), az = dot(cel, vec2(12.99, 78.23)).sin().mul(43758.5).fract().toVar(), az2 = az.mul(91.7).fract(), cen = cel.add(0.5).add(vec2(az, az2).sub(0.5).mul(0.3)).mul(44), dg = P.xz.sub(cen).toVar(), rg = length(dg).toVar(), fg = time.mul(0.3).add(az.mul(7)).fract().toVar(), dr = rg.sub(fg.mul(15)).toVar(), onda = dr.mul(2.4).sin().mul(smoothstep(4.5, 0, abs(dr))).mul(fg.oneMinus()).mul(cerca).toVar(); // gotas que caen del techo
  const s = x.xy.sub(0.5).mul(0.22).add(y.xy.sub(0.5).mul(0.3).mul(cerca)).add(dg.div(rg.add(0.3)).mul(onda).mul(0.3)).toVar(), N = normalize(vec3(s.x, 1, s.y)).toVar(), c = max(dot(N, dir), 0).toVar(), F = pow(c.oneMinus(), 3).toVar(), sol = pow(max(dot(reflect(dir.negate(), N), uSun), 0), 90).mul(uDia);
  const raya = smoothstep(0.52, 0.72, x.z.mul(0.55).add(y.z.mul(0.45))).add(max(onda, 0).mul(0.8)), col = vec3(0.002, 0.02, 0.026).add(uFogCol.mul(F.mul(0.5).add(0.08))).add(K.mul(raya.mul(0.5).add(0.1)).mul(F.mul(0.8).add(0.3))).add(vec3(0.35, 0.5, 0.5).mul(uDia).mul(F.add(0.1))).add(vec3(2.4, 1.9, 1.2).mul(sol));
  const op = mix(float(0.93), float(0.3), F).add(raya.mul(0.2)).add(uDia.mul(0.2)), nie = exp(l.mul(uFogD).mul(-0.85)).oneMinus(); m.colorNode = vec4(aire(col, K, float(2), l), min(max(op, nie), 0.97)); return m;
}
/** Cuchillas de sol por la claraboya. `aD` = lado a lado, de arriba abajo, fuerza. */
function rayos(uDia: V) {
  const m = basico('rayos', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), D: V = varying(attribute('aD', 'vec4')), l = length(positionWorld.sub(cameraPosition)), po = mx_noise_float(vec3(D.x.mul(5), D.y.mul(0.8).sub(time.mul(0.05)), D.w)).mul(0.5).add(0.6);
  m.colorNode = vec3(1, 0.82, 0.52).mul(D.z).mul(uDia).mul(smoothstep(0, 0.35, D.x)).mul(smoothstep(1, 0.65, D.x)).mul(smoothstep(1, 0.25, D.y)).mul(po).mul(smoothstep(8, 60, l)).mul(exp(l.mul(uFogD).mul(-0.7))); return m;
}
/** Corona de agua que levanta el colmillo al clavarse: `aD` = ángulo, altura (0 a 1), desigualdad, capa. Crece, se abre y se deshace. */
function corona() {
  const m = basico('corona de agua', { transparent: true, depthWrite: false }), D: V = attribute('aD', 'vec4'), t = max(uGolpe.sub(D.w.mul(0.12)), 0).toVar(), k = min(t.div(2.1), 1).toVar(), sube = k.mul(k.oneMinus()).mul(4).toVar(), r = float(42).add(t.mul(17)).add(D.y.mul(D.y).mul(t.mul(13).add(3))).mul(D.w.mul(0.35).add(1)), h = D.y.mul(sube).mul(D.z.mul(74).add(34)).mul(D.w.mul(-0.45).add(1));
  m.positionNode = positionGeometry.add(vec3(D.x.cos().mul(r), h, D.x.sin().mul(r))); const E: V = varying(D), K: V = varying(k), { l } = mira(), a: V = texture(colada(), vec2(E.x.mul(1.91), E.y.mul(0.9).sub(K.mul(1.3)))).toVar(), b: V = texture(colada(), vec2(E.x.mul(5.7), E.y.mul(2.1).sub(K.mul(2.4)))).toVar(), hila = smoothstep(0.25, 0.75, a.z.mul(0.6).add(b.z.mul(0.5))), op = hila.mul(smoothstep(1, 0.55, E.y.add(b.w.sub(0.5).mul(0.5)))).mul(smoothstep(1, 0.6, K)).mul(smoothstep(0, 0.06, K));
  m.colorNode = vec4(aire(mix(vec3(0.16, 0.34, 0.38), vec3(0.95, 1.05, 1), hila.mul(0.6).add(E.y.mul(0.4))).mul(uSale.mul(0.8).add(0.45)), vec3(0), float(60), l), min(op.mul(1.15), 0.95)); return m;
}
/** Marcas finas de luz pegadas a la piedra o a la calzada. `aD.y` = 1 si se apagan al tenerlas encima. */
function marca() { const m = basico('marca', { transparent: true, depthWrite: false }), D: V = varying(attribute('aD', 'vec4')), { l } = mira(); m.colorNode = vec4(varying(attribute('aC', 'vec3')).mul(1.6), mix(float(1), smoothstep(14, 34, l), D.y).mul(smoothstep(420, 200, l)).mul(0.9)); return m; }

/** Esporas: caen despacio de los sombreros y se abren al paso de la nave. `aD` = fase, metros que caen, tamaño, metro; `aU`, la esquina. */
function espora() {
  const m = basico('esporas', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), D: V = attribute('aD', 'vec4'), e: V = attribute('aU', 'vec2'), f = D.x.add(time.mul(1.1).div(D.y)).fract().toVar(), w = D.x.mul(77).add(time.mul(0.6));
  const q0 = positionGeometry.add(vec3(w.sin().mul(1.4), D.y.mul(f).negate(), w.mul(0.8).cos().mul(1.4))).toVar(), d = q0.sub(uNave).toVar(), al = dot(d, uRumbo).toVar(), la = d.sub(uRumbo.mul(al)).toVar(), ll = length(la).add(0.05).toVar(), abre = smoothstep(26, 2, al).mul(smoothstep(-90, -4, al)), q = q0.add(la.div(ll).mul(max(float(11).sub(ll), 0)).mul(abre)).toVar();
  const h = q.sub(cameraPosition).toVar(), lh = length(h).toVar(), x = normalize(cross(h, vec3(0, 1, 0))), y = normalize(cross(x, h)), r = D.z.mul(max(lh.div(70), 1)); m.positionNode = q.add(x.mul(e.x).mul(r)).add(y.mul(e.y).mul(r));
  const E: V = varying(e), k: V = varying(smoothstep(0, 0.12, f).mul(smoothstep(1, 0.8, f)).mul(smoothstep(4, 14, lh)).mul(smoothstep(330, 160, lh)).mul(prende(D.w))); m.colorNode = varying(attribute('aC', 'vec3')).mul(pow(max(length(E).oneMinus(), 0), 2)).mul(k).mul(2.6); return m;
}

const HAZ = { fija: (m: Materials) => piedra(m, 'fija'), cae: (m: Materials) => piedra(m, 'cae'), viva: (m: Materials) => piedra(m, 'viva'), colmillo: (m: Materials) => piedra(m, 'colmillo'), boca: () => boca(uAbre, uSale), boquete: () => boca(uAbre2, uSale2), seta, cristal, agua, rayos: () => rayos(uDia), haz: () => rayos(uSale), corona, marca, espora };
export type Materia = keyof typeof HAZ; let deQuien: Materials | null = null; const hechos = new Map<Materia, THREE.MeshBasicNodeMaterial>();
export function materia(mats: Materials, k: Materia) { if (deQuien !== mats) { deQuien = mats; hechos.clear(); } let m = hechos.get(k); if (!m) hechos.set(k, (m = HAZ[k](mats))); return m; }

// ---------- la luz
export interface Foco { p: P3; c: C3; k: number }
/** Luz que llega a un punto suelto, mire a donde mire: para lo que se mueve. */
export function alumbra(focos: Foco[], p: P3): [number, number, number] { const o: [number, number, number] = [0, 0, 0]; for (const f of focos) { const d2 = f.p.distanceToSquared(p), a = 1 - d2 / (ALCANCE * ALCANCE); if (a > 0) for (let i = 0; i < 3; i++) o[i]! += (f.c[i]! * f.k * a * a * 0.6) / (1 + d2 / 230); } const m = Math.max(...o), t = 1 / (1 + m * 0.42), q = t * Math.min(1.15, 0.22 + m * t * 0.95); return [o[0] * q, o[1] * q, o[2] * q]; }
const ALCANCE = 190;
/** De la malla a la geometría: normal hacia donde mira la cara y, si `cuece`, la luz de los focos cercanos. `esp`: copia del revés para el agua, con lo que devuelva como altura del agua en ese metro. */
export function geometria(M: Malla, focos: Foco[] | null, esp?: (s: number) => number) {
  const g = new THREE.BufferGeometry(), n = M.p.length / 3, at = (k: string, a: number[] | Float32Array, z: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); at('position', M.p, 3); g.setIndex(M.i); g.computeVertexNormals(); const N = g.attributes.normal!.array as Float32Array, C = Float32Array.from(M.c), L = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i += 3) if (N[i]! * M.q[i]! + N[i + 1]! * M.q[i + 1]! + N[i + 2]! * M.q[i + 2]! < 0) { N[i] = -N[i]!; N[i + 1] = -N[i + 1]!; N[i + 2] = -N[i + 2]!; }
  if (focos) { const B = new THREE.Box3().setFromArray(M.p).expandByScalar(ALCANCE), F = focos.filter((f) => B.containsPoint(f.p)), A2 = ALCANCE * ALCANCE; for (let i = 0; i < n * 3; i += 3) { const x = M.p[i]!, y = M.p[i + 1]!, z = M.p[i + 2]!; let r = 0, v = 0, b = 0, lx = 0, ly = 0, lz = 0, W = 0; for (const f of F) { const a = f.p.x - x, h = f.p.y - y, c = f.p.z - z, d2 = a * a + h * h + c * c; if (d2 > A2) continue; const d = Math.sqrt(d2 + 1), co = (a * N[i]! + h * N[i + 1]! + c * N[i + 2]!) / d, cae = 1 - d2 / A2, e = ((f.k * cae * cae) / (1 + d2 / 230)) * Math.max(0.04, co * 0.78 + 0.22), w = e; r += f.c[0] * e; v += f.c[1] * e; b += f.c[2] * e; lx += (a / d) * w; ly += (h / d) * w; lz += (c / d) * w; W += w; }
      const m = Math.max(r, v, b), t0 = 1 / (1 + m * 0.42), t = t0 * Math.min(1.15, 0.22 + m * t0 * 0.95); /* charcos de luz: lo poco alumbrado se queda oscuro */ C[i] = r * t; C[i + 1] = v * t; C[i + 2] = b * t; W += 1e-5; L[i] = lx / W; L[i + 1] = ly / W; L[i + 2] = lz / W; } }
  if (esp) { const p = g.attributes.position!.array as Float32Array; for (let i = 0; i < n; i++) { p[i * 3 + 1] = 2 * esp(M.d[i * 4]!) - p[i * 3 + 1]!; N[i * 3 + 1] = -N[i * 3 + 1]!; L[i * 3 + 1] = -L[i * 3 + 1]!; } }
  at('aD', M.d, 4); at('aU', M.u, 2); at('aC', C, 3); at('aL', L, 3); if (M.o.length) { at('aO', M.o, 3); at('aF', M.f, 4); } g.computeBoundingSphere(); return g;
}
