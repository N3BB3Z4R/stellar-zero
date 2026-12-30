// La fachada que revienta (w6l3): los dos lados del muro cortina se despegan de la torre, se levantan y se cierran sobre la nave; el fuego corre por detrás y las plantas revientan en orden, desde la cola.
// Al llegar a la punta, los paños se abren como pétalos. Todo cuelga del fuste, en sus ejes: x a la derecha, y hacia fuera de la fachada, −z hacia la punta; `u` son los metros desde el principio de la torre.
// Cada cristal son dos triángulos de una sola pieza repetida, y su sitio lo calcula la gráfica: por fotograma solo viajan los números de `mueve`. Va por metros de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { prep, box, v3 } from './mega.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './geo.ts';
import { uSun } from './environment.ts';
import { shared } from './shared.ts';
const { Discard, Fn, abs, attribute, cameraPosition, cameraViewMatrix, cos, cross, dot, exp, float, floor, fract, modelWorldMatrixInverse, max, min, mix, modelWorldMatrix, mx_noise_float, normalGeometry, normalize, positionGeometry, positionLocal, positionPrevious, positionWorld, pow, reflect, select, sin, uv, varying, varyingProperty, vec2, vec3, vec4 } = TSL as any;
type V = any;
const pas = (a: V, b: V, x: V): V => { const t: V = x.sub(a).div(float(b).sub(a)).clamp(0, 1); return t.mul(t).mul(t.mul(-2).add(3)); };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const tira = (P: [number, number][], x: number) => { if (x <= P[0]![0]) return P[0]![1]; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + (q - p) * sm(a, b, x); } return P.at(-1)![1]; };
/** Metros de fachada que se levantan, medio ancho libre a ras de pista y largo de la torre. */
const U0 = 360, U1 = 1010, PIE = 19, FINAL = 940;
/** Cuánto le saca a la nave el cierre, y cuánto la fila que revienta; y cuánto se ha levantado. */
const CIERRE: [number, number][] = [[330, -60], [470, 40], [600, 105], [940, 105]], REVIENTA: [number, number][] = [[430, -130], [560, -10], [660, 88], [940, 100]], ALZA: [number, number][] = [[300, 0], [400, 0.2], [470, 0.44], [530, 0.6], [612, 1]];

// los materiales se guardan de una partida a otra: sus números, también
const uF = shared(new THREE.Vector4()), uA = shared(new THREE.Vector4()), uL = shared(0), uT = shared(0), uG = shared(0);

export class Flor {
  root = new THREE.Group(); private ya = false;
  constructor(cache: Map<string, THREE.Material>) {
    this.root.name = 'flor'; this.root.matrixAutoUpdate = false; const r = mulberry(6173);
    this.marcos(cache, r); this.fuego(cache); this.vidrios(cache, r); this.hierros(cache, r);
  }
  /** Metro de la nave en que revienta la planta que está en `u`. */
  static cuando(u: number) { let a = 380, b = 1400; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (m + tira(REVIENTA, m) < u) a = m; else b = m; } return a; }
  /** El muro cortina doblado: sitio del punto (u, w de 0 a 1, lado), a `d` metros hacia dentro. Deja en `t` el seno y el coseno de su inclinación, y su largo. */
  private dobla(F: V, u: V, w: V, lado: V, d: V) {
    const e: V = F.z.mul(pas(F.y, F.y.add(120), u).oneMinus()).toVar(), az: V = fract(sin(floor(u.div(36)).mul(12.9898).add(lado.mul(4.1))).mul(43758.5453)).toVar(), o: V = F.w.mul(pas(float(800), float(985), u)).mul(az.mul(0.45).add(0.72)).clamp(0, 1).toVar();
    const a0: V = mix(e.mul(1.4).add(sin(u.mul(0.05).sub(F.x.mul(0.07)).add(lado)).mul(0.045).mul(e)), az.mul(0.3).add(0.62), o).toVar(), k: V = mix(e.mul(0.0471), float(-0.0125), o).add(0.0002).toVar(), L: V = mix(mix(float(13.5), float(35.4), e), az.mul(22).add(48), o).toVar(), an: V = a0.add(k.mul(w).mul(L)).toVar(), s: V = sin(an).toVar(), c: V = cos(an).toVar();
    return { p: vec3(sin(an).sub(sin(a0)).div(k).add(PIE).sub(s.mul(d)).mul(lado), cos(a0).sub(c).div(k).add(0.5).add(c.mul(d)), u.negate()) as V, s, c, L, e, o };
  }
  private malla(g: THREE.BufferGeometry, m: THREE.Material, n: string, orden = 0) { const o = new THREE.Mesh(g, m); o.name = n; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.matrixAutoUpdate = false; o.renderOrder = orden; this.root.add(o); }
  private copia(g: THREE.BufferGeometry, D: Record<string, [number[], number]>, n: number) { const G = new THREE.InstancedBufferGeometry(); G.index = g.index; for (const k of ['position', 'normal', 'uv']) if (g.attributes[k]) G.setAttribute(k, g.attributes[k]!); for (const [k, [a, t]] of Object.entries(D)) G.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), t)); G.instanceCount = n; return G; }

  /** El esqueleto: un bastidor de acero por ventana, a contraluz del fuego. */
  private marcos(cache: Map<string, THREE.Material>, r: () => number) {
    const Q: number[] = []; for (let u = U0 + 5; u < U1; u += 10) for (const l of [-1, 1]) for (let i = 0; i < 8; i++) if (r() > 0.05) Q.push(u, (i + 0.5) / 8, l, r());
    // en la pieza, x va de −0,5 a 0,5 del ancho del paño; y es el grueso y z el largo, en metros
    const g = mergeGeometries([box(0.15, 1.9, 10, v3(-0.5, 0, 0)), box(1, 1.5, 0.9, v3(0, 0, 4.6)), box(1, 0.5, 0.35, v3(0, 0, 0)), box(0.06, 0.6, 10, v3(0.05, 0, 0))].map((h) => prep(h, 0.5)), false)!;
    let m = cache.get('w6l3|bastidor') as V; if (!m) {
      m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'w6l3|bastidor'; const q: V = attribute('aQ', 'vec4'), nL: V = varyingProperty('vec3', 'vBn'), vOb: V = varyingProperty('vec3', 'vBo'), g3: V = positionGeometry;
      const pon = (F: V) => { const h = this.dobla(F, q.x, q.y, q.z, g3.y), x: V = g3.x.mul(h.L).div(8); return { h, p: h.p.add(vec3(h.c.mul(x).mul(q.z), h.s.mul(x), g3.z.mul(h.e.greaterThan(0.015).select(float(1), float(0))))) as V }; };
      m.positionNode = Fn(() => { positionPrevious.assign(pon(uA).p); const { h, p } = pon(uF), n: V = normalGeometry; vOb.assign(vec3(q.x.add(g3.z), q.y.add(g3.x.div(8)).mul(h.L), q.z)); nL.assign(vec3(n.y, abs(n.x).add(abs(n.z)), h.p.y)); return h.e.lessThan(0.015).select(vec3(0, -30, q.x.negate()), p); })();
      m.colorNode = Fn(() => { const O: V = vOb, mancha: V = mx_noise_float(vec3(O.x.mul(0.05).sub(uT.mul(4.2)), O.y.mul(0.22), uT.mul(0.9).add(O.z))).toVar(), roce: V = mx_noise_float(vec3(O.x.mul(0.9), O.y.mul(2.4), O.z.mul(3))).toVar(), late: V = pas(float(-0.25), float(0.6), mancha.add(roce.mul(0.3))).mul(1.5).add(0.12).toVar(), canto: V = nL.y.clamp(0, 1), cara: V = nL.x.clamp(0, 1), c: V = vec3(0.008, 0.010, 0.012).mul(roce.mul(0.9).add(1)).toVar(); c.addAssign(vec3(1.5, 0.44, 0.08).mul(canto).mul(late).mul(pas(float(-20), float(60), uG.add(positionLocal.z))).mul(0.05)); c.addAssign(vec3(0.05, 0.11, 0.10).mul(cara).mul(roce.mul(0.8).add(0.8)).mul(exp(nL.z.mul(-0.16)))); c.addAssign(vec3(0.09, 0.12, 0.13).mul(uL).mul(cara.mul(0.7).add(0.3))); return c; })(); cache.set(m.name, m);
    }
    this.malla(this.copia(g, { aQ: [Q, 4] }, Q.length / 4), m, 'bastidores');
  }

  /** El fuego que corre por detrás de los bastidores: humo negro y lenguas que adelantan a la nave. */
  private fuego(cache: Map<string, THREE.Material>) {
    const P: number[] = [], Q: number[] = [], I: number[] = [], nu = 82, nw = 10; for (const l of [-1, 1]) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) { P.push(0, 0, 0); Q.push(U0 + ((U1 - U0) * i) / nu, (j / nw) * 1.04, l, 0); if (i < nu && j < nw) { const k = P.length / 3 - 1, n = nw + 1; I.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I);
    let m = cache.get('w6l3|incendio') as V; if (!m) {
      m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'w6l3|incendio'; const q: V = attribute('aQ', 'vec4'), vq: V = varying(q, 'vIq'), vx: V = varyingProperty('vec2', 'vIx');
      m.positionNode = Fn(() => { positionPrevious.assign(this.dobla(uA, q.x, q.y, q.z, float(-3.6)).p); const h = this.dobla(uF, q.x, q.y, q.z, float(-3.6)); vx.assign(vec2(h.e, h.L)); return h.p; })();
      m.colorNode = Fn(() => {
        const u: V = vq.x, w: V = vq.y.mul(vx.y), T: V = uT, n1: V = mx_noise_float(vec3(u.mul(0.035).sub(T.mul(4.6)), w.mul(0.13), T.mul(0.7).add(vq.z.mul(9)))).toVar(), n2: V = mx_noise_float(vec3(u.mul(0.12).sub(T.mul(11)), w.mul(0.42).add(n1.mul(1.6)), T.mul(1.9))).toVar(), n3: V = mx_noise_float(vec3(u.mul(0.42).sub(T.mul(19)), w.mul(1.15).add(n2.mul(2.2)), T.mul(3.1))).toVar();
        const d: V = uG.sub(u), vivo: V = pas(float(-20), float(45), d.add(n1.mul(70)).add(w.mul(0.8))).toVar(), h: V = n1.mul(0.9).add(n2.mul(0.66)).add(n3.mul(0.42)).add(0.14).sub(uF.w.mul(0.14)).add(exp(abs(d.sub(20)).mul(-0.03)).mul(0.3)).sub(vq.y.mul(0.1)).mul(vivo).toVar(); Discard(vivo.lessThan(0.12).or(vx.x.lessThan(0.05)));
        const c: V = vec3(0.014, 0.012, 0.012).mul(n3.add(1.1)).add(vec3(0.42, 0.05, 0.006).mul(pas(float(0.08), float(0.5), h))).add(vec3(2.3, 0.85, 0.13).mul(pas(float(0.44), float(0.86), h))).add(vec3(2.6, 2.1, 0.9).mul(pas(float(0.78), float(1.15), h))); return c;
      })(); cache.set(m.name, m);
    }
    this.malla(g, m, 'incendio');
  }

  /** El vuelo de un trozo: sale del paño con el empujón, casi al paso de la nave, luego pesa y gira sobre su eje. `A` y `B`, el hueco que deja libre a los lados y por encima. */
  private vuela(q: V, z: V, k: V, A: number, B: number) {
    const U: V = uF.x, t: V = max(U.sub(q.w), 0).div(92).toVar(), h = this.dobla(vec4(min(U, q.w), min(uF.y, q.w.add(105)), uF.z, uF.w), q.x, q.y, q.z, float(0.25)), p: V = h.p.toVar(), suelto: V = pas(float(0), float(0.12), t).toVar();
    const f: V = exp(t.mul(-2.1)).oneMinus().toVar(), va: V = k.w.mul(74).add(38).add(z.z.mul(22)), dentro: V = k.w.mul(7).add(k.x.mul(4)).sub(h.o.mul(30)).mul(f); p.x.subAssign(h.s.mul(dentro).mul(q.z)); p.y.addAssign(h.c.mul(dentro)); p.addAssign(vec3(k.x.mul(7), k.y.mul(6), 0).mul(f)); p.z.subAssign(va.mul(exp(t.mul(-0.4)).oneMinus()).mul(2.5)); p.y.subAssign(t.mul(t).mul(z.w.mul(3).add(3.5)));
    // nunca en el hueco por donde se ve la pista: se aparta a los lados y por encima
    const cabe: V = max(max(abs(p.x).div(A), p.y.div(B)), 0.05).toVar(), sale: V = mix(float(1), max(float(1).div(cabe), 1), suelto).toVar(); p.x.assign(p.x.mul(sale)); p.y.assign(select(p.y.greaterThan(0), p.y.mul(sale), p.y));
    const e: V = normalize(k.xyz.add(vec3(0.01, 0.02, 0.03))).toVar(), an: V = t.mul(z.w.mul(8).add(3)).mul(k.y.greaterThan(0).select(float(1), float(-1))).toVar(), s: V = sin(an).toVar(), c: V = cos(an).toVar(), gira = (v: V): V => v.mul(c).add(cross(e, v).mul(s)).add(e.mul(dot(e, v)).mul(c.oneMinus()));
    return { h, p, t, suelto, gira };
  }

  /** Trozos grandes de bastidor, arrancados con el paño: dan la escala entre las esquirlas. */
  private hierros(cache: Map<string, THREE.Material>, r: () => number) {
    const Q: number[] = [], Z: number[] = [], K: number[] = []; for (let u = U0 + 5; u < U1; u += 10) for (const l of [-1, 1]) for (let i = 0; i < 2; i++) { Q.push(u, 0.12 + r() * 0.85, l, Flor.cuando(Math.ceil((u + 5) / 20) * 20) + r() * 7); Z.push(3.6 + r() * 3.8, 0, 1, r() * 0.35); K.push(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r() * 0.7); }
    // un montante, dos travesaños partidos a distinta altura y un resto de otro montante, en tamaño uno
    const g = mergeGeometries([box(0.09, 0.09, 1.5, v3(-0.4, 0, 0)), box(0.95, 0.07, 0.07, v3(0.05, 0, 0.42)), box(0.6, 0.07, 0.07, v3(-0.1, 0, -0.3)), box(0.07, 0.08, 0.7, v3(0.42, 0, 0.5), new THREE.Euler(0, 0.16, 0))].map((h) => prep(h, 0.5)), false)!;
    let m = cache.get('w6l3|hierros') as V; if (!m) {
      m = new THREE.MeshBasicNodeMaterial(); m.name = 'w6l3|hierros'; const q: V = attribute('aQ', 'vec4'), z: V = attribute('aZ', 'vec4'), k: V = attribute('aK', 'vec4'), n: V = varyingProperty('vec3', 'vHn'), o: V = varyingProperty('vec3', 'vHo');
      m.positionNode = Fn(() => { const { p, t, suelto, gira } = this.vuela(q, z, k, 24, 21), vida: V = pas(float(2.1), float(3), t).oneMinus().mul(suelto); n.assign(gira(normalGeometry)); o.assign(positionGeometry.add(k.xyz.mul(9))); return p.add(gira(positionGeometry.mul(z.x).mul(vida))); })();
      m.colorNode = Fn(() => { const N: V = normalize(n).toVar(), roce: V = mx_noise_float(o.mul(5)).toVar(), punta: V = pas(float(0.25), float(0.6), mx_noise_float(o.mul(2.1))); return vec3(0.03, 0.036, 0.04).mul(roce.mul(0.7).add(1)).add(vec3(0.62, 0.2, 0.04).mul(pow(abs(N.x), 2)).mul(roce.mul(0.5).add(0.7))).add(vec3(0.14, 0.2, 0.17).mul(max(N.y, 0))).add(vec3(1.9, 0.5, 0.06).mul(punta)).add(vec3(0.5, 0.6, 0.65).mul(uL)); })(); cache.set(m.name, m);
    }
    this.malla(this.copia(g, { aQ: [Q, 4], aZ: [Z, 4], aK: [K, 4] }, Q.length / 4), m, 'hierros');
  }

  /** Los cristales: seis trozos por ventana, que montados son el paño, y menudos que saltan con ellos. */
  private vidrios(cache: Map<string, THREE.Material>, r: () => number) {
    const Q: number[] = [], Z: number[] = [], K: number[] = [], pon = (u: number, w: number, l: number, tu: number, tw: number, planta: number, menudo: number) => { Q.push(u, w, l, Flor.cuando(planta) + r() * 7); Z.push(tu, tw, menudo, r()); K.push(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r()); };
    for (let u = U0; u < U1; u += 10) { const planta = Math.ceil((u + 10) / 20) * 20; for (const l of [-1, 1]) for (let i = 0; i < 8; i++) { for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) pon(u + ((a + 0.5) * 10) / 3, (i + (b + 0.5) / 2) / 8, l, 10 / 3, 0.5, planta, 0); for (let k = 0; k < 4; k++) pon(u + r() * 10, (i + r()) / 8, l, 0.35 + r() ** 2 * 1.3, 0, planta, 1); } }
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    let m = cache.get('w6l3|cristales') as V; if (!m) {
      m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'w6l3|cristales';
      const q: V = attribute('aQ', 'vec4'), z: V = attribute('aZ', 'vec4'), k: V = attribute('aK', 'vec4'), nW: V = varyingProperty('vec3', 'vVn'), vr: V = varyingProperty('vec4', 'vVr'), vt: V = varyingProperty('vec2', 'vVt');
      m.positionNode = Fn(() => {
        const { h, p, t, suelto, gira } = this.vuela(q, z, k, 17.5, 15), X: V = vec3(h.c.mul(q.z), h.s, 0), N: V = vec3(h.s.negate().mul(q.z), h.c, 0), ancho: V = select(z.z.greaterThan(0.5), z.x, h.L.div(8).mul(z.y)).toVar(), vida: V = pas(float(1.9), float(2.9), t.add(k.w.mul(0.5))).oneMinus().mul(select(z.z.greaterThan(0.5), suelto, float(1))).mul(h.e.greaterThan(0.015).select(float(1), float(0))).toVar();
        const v: V = X.mul(positionGeometry.x.mul(ancho)).add(vec3(0, 0, 1).mul(positionGeometry.z.mul(z.x))).mul(vida), fin: V = p.add(gira(v)).toVar(), I: V = normalize(fin.sub(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz)).toVar();
        // la vista en los ejes del trozo: con ella se saca el canto, sin un triángulo de más
        const hondo: V = dot(I, gira(N)).toVar(), g: V = float(0.13).div(max(abs(hondo), 0.35)).mul(z.z.mul(-0.55).add(1)); vt.assign(vec2(dot(I, gira(X)).div(max(ancho, 0.2)), dot(I, gira(vec3(0, 0, 1))).negate().div(max(z.x, 0.2))).mul(g).clamp(-0.07, 0.07));
        nW.assign(modelWorldMatrix.mul(vec4(gira(N), 0)).xyz); vr.assign(vec4(suelto, z.w, k.x, z.z)); return fin;
      })();
      const pinta: V = Fn(() => {
        const a: V = uv().sub(0.5).toVar(), g1: V = vr.y.mul(6.28), lado = (o: V, ang: number, d: V | number): V => o.x.mul(cos(g1.add(ang))).add(o.y.mul(sin(g1.add(ang)))).add(d);
        // pico de cuatro o cinco lados, distinto en cada trozo; la cara de atrás es el mismo, corrido lo que manda el grueso
        const forma = (o: V): V => min(min(lado(o, 0, vr.z.mul(0.11).add(0.2)), lado(o, 1.9, vr.y.mul(0.26).add(0.1))), min(lado(o, 3.3, vr.z.mul(-0.1).add(0.24)), lado(o, 4.5, vr.y.mul(-0.2).add(0.4))));
        const marco: V = float(0.5).sub(max(abs(a.x), abs(a.y))).toVar(), cara: V = mix(marco, min(forma(a), marco), vr.x).toVar(), tras: V = mix(marco, min(forma(a.add(vt)), marco), vr.x).toVar(); Discard(max(cara, tras).lessThan(0));
        const canto: V = select(cara.lessThan(0), float(1), float(0)).toVar(), N: V = normalize(nW).toVar(), I: V = normalize(positionWorld.sub(cameraPosition)).toVar(), R: V = reflect(I, N).add(vec3(a.x, a.y, a.x.sub(a.y)).mul(0.5)).toVar(), fr: V = pow(abs(dot(N, I)).oneMinus().clamp(0, 1), 3).mul(0.9).add(0.1).toVar();
        // el fuego de los dos lados, en lenguas, sobre un vidrio casi negro
        const l1: V = sin(R.x.mul(6).add(R.y.mul(9)).add(vr.y.mul(17)).add(uT.mul(3))).toVar(), lengua: V = sin(R.z.mul(8).sub(R.y.mul(5)).add(l1.mul(1.7)).add(vr.z.mul(6))).mul(0.5).add(0.5).toVar(), fuego: V = vec3(1.5, 0.32, 0.04).mul(pas(float(0.35), float(0.85), lengua)).add(vec3(2.2, 1.25, 0.3).mul(pas(float(0.8), float(1), lengua))).toVar();
        const sol: V = pow(max(dot(normalize(R), normalize(uSun)), 0), 40).mul(4).toVar(), filo: V = pas(float(0.014), float(0), abs(cara)).toVar(), fondo: V = pas(float(0.012), float(0), abs(tras)).mul(canto.oneMinus()).mul(vr.x).toVar();
        const c: V = vec3(0.05, 0.12, 0.115).mul(a.y.mul(0.9).add(1)).add(fuego.mul(fr.mul(1.2).add(0.24)).mul(vr.x.mul(0.9).add(0.1))).add(vec3(0.95, 1.05, 0.95).mul(sol)).add(vec3(0.5, 0.95, 0.88).mul(filo)).add(vec3(0.16, 0.4, 0.36).mul(fondo)).add(vec3(0.9, 1, 1.05).mul(uL).mul(fr.add(0.2))).toVar();
        c.assign(mix(c, vec3(0.03, 0.15, 0.125).add(fuego.mul(0.25)).add(vec3(0.5, 0.95, 0.88).mul(filo.mul(0.7))), canto));
        return vec4(c, mix(fr.mul(0.45).add(pas(float(0.35), float(0.9), lengua).mul(vr.x).mul(0.24)).add(filo.mul(0.5)).add(fondo.mul(0.25)).add(sol.mul(0.2)).add(0.2), float(0.9), canto).clamp(0, 0.95));
      })(); m.colorNode = pinta.rgb; m.opacityNode = pinta.a; cache.set(m.name, m);
    }
    this.malla(this.copia(g, { aQ: [Q, 4], aZ: [Z, 4], aK: [K, 4] }, Q.length / 4), m, 'cristales', 4);
  }

  /** `U`, metro de la nave desde el pie de la torre; `t`, reloj de la partida; `rayo`, cuánto alumbra el relámpago. */
  mueve(U: number, t: number, rayo: number) {
    uT.value = t;
    this.root.visible = U > U0 - 60 && U < 1330; if (!this.root.visible) { this.ya = false; return; }
    const F = uF.value as THREE.Vector4, A = uA.value as THREE.Vector4; A.copy(F); F.set(U, U + tira(CIERRE, U), tira(ALZA, U), sm(700, FINAL - 25, U)); if (!this.ya || Math.abs(A.x - U) > 30) A.copy(F); this.ya = true; uG.value = U + tira(REVIENTA, U) + 45; uL.value = rayo;
  }
}

/** Lo que sigue cayendo después: añicos de la fachada que llueven despacio por «Lo que queda» y cogen un destello al girar. A los lados y por encima, nunca por el pasillo de la pista. */
const uN = shared(new THREE.Vector4());
export class Anicos {
  malla: THREE.Mesh;
  constructor(cache: Map<string, THREE.Material>, n = 1600) {
    const r = mulberry(9311), Q: number[] = []; for (let i = 0; i < n; i++) Q.push(r(), r(), r(), r()); const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', b.attributes.position!); g.setAttribute('uv', b.attributes.uv!); g.setIndex(b.index); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4)); g.instanceCount = n;
    let m = cache.get('w6l3|añicos') as V; if (!m) {
      m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.name = 'w6l3|añicos'; const q: V = attribute('aQ', 'vec4'), br: V = varyingProperty('float', 'vNb'), L = vec3(170, 110, 190);
      m.positionNode = Fn(() => {
        const T: V = uN.x, cae: V = vec3(q.w.sub(0.5).mul(5), q.w.mul(9).add(9).negate(), 0).mul(T), C: V = cameraPosition, p: V = fract(q.xyz.add(cae.sub(C).div(L)).add(0.5)).sub(0.5).mul(L).add(C).toVar(), v: V = cameraViewMatrix.mul(vec4(p, 1)).xyz.toVar(), libre: V = max(pas(float(13), float(22), abs(v.x)), pas(float(8), float(15), v.y));
        const g1: V = T.mul(q.w.mul(5).add(2.5)).add(q.x.mul(40)).toVar(), X: V = vec3(cos(g1), sin(g1.mul(0.7)).mul(0.6), sin(g1)), Y: V = normalize(vec3(sin(g1.mul(0.7)).mul(-0.6), cos(g1.mul(0.7)), q.y.sub(0.5))), k: V = q.w.mul(q.w).mul(0.75).add(0.16).mul(libre).mul(uN.y);
        br.assign(pow(abs(sin(g1.add(q.y.mul(6)))), 14).mul(3.2).add(0.16).mul(pas(float(95), float(50), v.z.negate())).mul(uN.y)); return p.add(X.mul(positionGeometry.x.mul(k))).add(Y.mul(positionGeometry.y.mul(k)));
      })();
      m.colorNode = Fn(() => { const a: V = uv(); Discard(a.x.add(a.y.mul(0.8)).lessThan(0.55).or(a.x.sub(a.y).greaterThan(0.5))); return mix(vec3(0.75, 0.95, 0.85), vec3(1.25, 0.72, 0.34), uN.z).mul(br); })(); cache.set(m.name, m);
    }
    this.malla = new THREE.Mesh(g, m); this.malla.name = 'añicos'; this.malla.frustumCulled = false; this.malla.castShadow = this.malla.receiveShadow = false;
  }
  /** `d`, metros desde la punta de la torre; `t`, reloj. */
  mueve(d: number, t: number) { const k = sm(-60, 60, d) * (1 - sm(1000, 1400, d)); this.malla.visible = k > 0; if (k > 0) (uN.value as THREE.Vector4).set(t, k, 1 - sm(0, 700, d) * 0.8, 0); }
}

/** Las luces de la avenida, vista desde arriba: `x` a lo ancho y `z` a lo largo, en metros. Faros que vienen, pilotos que se van, farolas, cruces y azoteas con ventanas. */
const calle = (x: V, z: V): V => {
  const az = (a: V, b: V): V => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453)), ax: V = abs(x).toVar(), ca: V = floor(x.div(3.6)).toVar(), va: V = select(x.greaterThan(0), float(1), float(-1)).toVar(), zz: V = z.add(uT.mul(va).mul(26)).div(17).add(ca.mul(0.37)).toVar(), hay: V = az(floor(zz), ca).greaterThan(0.38).select(float(1), float(0)), fx: V = fract(x.div(3.6)).sub(0.5).mul(3.6), fz: V = fract(zz).sub(0.5).mul(17), coche: V = exp(abs(abs(fx).sub(0.7)).mul(-2.6)).mul(exp(abs(fz).mul(-0.55))).mul(hay).mul(pas(float(11.5), float(10.5), ax));
  const lz: V = fract(z.div(28)).sub(0.5).mul(28), farola: V = exp(ax.sub(14).pow(2).add(lz.pow(2)).mul(-0.045)), qz: V = fract(z.div(126)).sub(0.5).mul(126).toVar(), cruce: V = pas(float(9), float(7), abs(qz)).toVar(), cx: V = x.add(uT.mul(18)).div(15), coche2: V = exp(abs(abs(qz).sub(3)).mul(-1.1)).mul(exp(abs(fract(cx).sub(0.5).mul(15)).mul(-0.5))).mul(az(floor(cx), floor(z.div(126))).greaterThan(0.4).select(float(1), float(0)));
  const cel: V = vec2(floor(x.div(5)), floor(z.div(5))).toVar(), casa: V = pas(float(18), float(20), ax).mul(cruce.oneMinus()).toVar(), ven: V = az(cel.x, cel.y).greaterThan(0.84).select(float(1), float(0)).mul(pas(float(0.5), float(0.3), max(abs(fract(x.div(5)).sub(0.5)), abs(fract(z.div(5)).sub(0.5)))));
  return select(x.greaterThan(0), vec3(2.2, 1.9, 1.3), vec3(1.9, 0.16, 0.06)).mul(coche).add(vec3(0.85, 0.5, 0.16).mul(farola)).add(vec3(1.3, 1.2, 0.9).mul(coche2)).add(vec3(0.05, 0.09, 0.09).mul(pas(float(17), float(15), ax).add(cruce).clamp(0, 1))).add(mix(vec3(0.5, 0.3, 0.09), vec3(0.12, 0.4, 0.36), az(cel.y, cel.x)).mul(ven).mul(casa).mul(0.8));
};
/** Lo hondo de cada hueco: las paredes son ventana a la calle, ciento diez metros por debajo. Arriba, el canto del forjado. */
export const hondo = (cache: Map<string, THREE.Material>): THREE.Material => {
  let m = cache.get('w6l3|hondo') as V; if (m) return m; m = new THREE.MeshBasicNodeMaterial(); m.name = 'w6l3|hondo'; const P: V = varyingProperty('vec3', 'vGp'), C: V = varyingProperty('vec3', 'vGc');
  m.positionNode = Fn(() => { P.assign(positionGeometry); C.assign(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz); return positionLocal; })();
  m.colorNode = Fn(() => { const I: V = P.sub(C).toVar(), k: V = float(110).add(P.y).div(max(I.y.negate(), 0.4)).toVar(), h: V = P.add(I.mul(k)).toVar(), lejos: V = exp(max(P.z.sub(h.z), 0).mul(-0.0032)).toVar(), forjado: V = pas(float(-2.4), float(-2.1), P.y).toVar(); return mix(calle(h.x, h.z).mul(0.5).mul(lejos).add(vec3(0.006, 0.016, 0.02)), vec3(0.05, 0.028, 0.014).add(vec3(0.3, 0.1, 0.02).mul(pas(float(0.35), float(0.7), mx_noise_float(P.mul(0.5))))), forjado); })(); cache.set(m.name, m); return m;
};
/** La luz del suelo que vale: cada paño, encendido por dentro, y un pulso que corre hacia delante. */
export const alumbra = (cache: Map<string, THREE.Material>): THREE.Material => {
  let m = cache.get('w6l3|alumbra') as V; if (m) return m; m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.name = 'w6l3|alumbra'; const P: V = varying(positionGeometry, 'vUp');
  m.colorNode = Fn(() => { const a: V = uv().sub(0.5).toVar(), d: V = max(abs(a.x), abs(a.y)), pulso: V = pow(sin(P.z.mul(0.07).add(uT.mul(9))).mul(0.5).add(0.5), 6); return vec3(0.12, 0.2, 0.175).mul(pas(float(0.5), float(0.36), d).mul(0.65).add(0.35)).mul(pulso.mul(0.7).add(0.75)); })(); cache.set(m.name, m); return m;
};
