// La nieve del Bosque blanco se hunde: todo lo que pasa la escribe. Las huellas viven en un mapa en coordenadas de pista (metro × lado) que se recorre en anillo a lo largo: al avanzar solo se borra la franja que entra.
// Se estampa dibujando: una pastilla por cosa, desde donde estaba hasta donde está, con mezcla de máximo. La malla de cerca se desplaza con ese mapa en el vértice; de lejos queda solo la luz.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { blockOffset, topAt } from '../sim/sim.ts'; import { centro, type Surco } from '../sim/nieve.ts';
import type { Block, Level, State } from '../sim/types.ts'; import type { Curve } from '../track/curve.ts';
import { uFogCol, uFogSun, uSun, uZen } from './environment.ts'; import { SLOTS, type Materials } from './materials.ts'; import { MOVIL } from './movil.ts'; import { enVista, ruido as ruidoM } from './materiales-movil.ts'; import { shared } from './shared.ts'; import type { WorldLook } from './worlds.ts'; import { Abridores } from './quien.ts'; import type { Particles } from '../fx/particles.ts';
const { Fn, abs, attribute, cameraPosition, cameraViewMatrix, clamp, cos, dot, emissive, exp, exp2, float, floor, fract, fwidth, int, ivec2, length, log2, max, min, mix, normalize, output, positionView, positionWorld, pow, sin, smoothstep, step, texture, textureLoad, uv, varying, vec2, vec3, vec4 } = TSL as any; type V = any;

/** Metros de pista que guarda el mapa y su ancho; un punto cada 25 cm a lo largo y 12,5 de lado. */
export const LARGO = 300, ANCHO = 36; const NS = 1200, NX = 288, ATRAS = 40;
/** Lo que sobresale la nieve sin pisar. */ export const NIEVE = 0.6; const POSO = 0.05;
const rt = new THREE.RenderTarget(NS, NX, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; rt.texture.name = 'huellas';
const uVen = shared(new THREE.Vector2(0, 0)), uNave = shared(0);
/** Huellas en un punto de la pista: hondo (0 a 1), borde levantado (metros), pisado y fundido. */
export const huella = (s: V, x: V): V => texture(rt.texture, vec2(s.div(LARGO), x.add(ANCHO / 2).div(ANCHO))).level(float(0)).mul(step(uVen.x, s).mul(smoothstep(uVen.y, uVen.y.sub(25), s)));
/** Quien quiera enterarse de que algo pasa rozando el borde de la pista: metro, lado y fuerza. */
export const alPasar = new Set<(s: number, lado: -1 | 1, k: number) => void>();

// ---------- la curva de la pista, para colocar la malla en la gráfica
const NC = 8192, curva = new THREE.DataTexture(new Float32Array(NC * 3 * 4), NC, 3, THREE.RGBAFormat, THREE.FloatType); curva.minFilter = curva.magFilter = THREE.NearestFilter; curva.generateMipmaps = false;
let antes = 200, paso = 2;
function cargaCurva(cu: Curve) { const d = curva.image.data as Float32Array, n = Math.min(NC, cu.n); antes = cu.before; paso = cu.step; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { d[i * 4 + j] = cu.p[i * 3 + j]!; d[(NC + i) * 4 + j] = cu.r[i * 3 + j]!; d[(2 * NC + i) * 4 + j] = cu.u[i * 3 + j]!; } curva.needsUpdate = true; }
const marco = (s: V) => { const q: V = clamp(s.add(antes).div(paso), 0, NC - 2).toVar(), i: V = int(floor(q)).toVar(), t = fract(q), L = (f: number): V => mix(textureLoad(curva, ivec2(i, int(f))), textureLoad(curva, ivec2(i.add(1), int(f))), t).xyz; return { p: L(0).toVar(), r: L(1).toVar(), u: L(2).toVar() }; };

// ---------- la forma
const azar = (p: V): V => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
/** Ruido suave barato, de 0 a 1. */
const ruido = (p: V): V => { const i: V = floor(p).toVar(), f = fract(p), w: V = f.mul(f).mul(f.mul(-2).add(3)).toVar(); return mix(mix(azar(i), azar(i.add(vec2(1, 0))), w.x), mix(azar(i.add(vec2(0, 1))), azar(i.add(vec2(1, 1))), w.x), w.y); };
/** Lomos bajos que deja el viento. */
const lomos = (s: V, x: V): V => sin(s.mul(0.21).add(sin(x.mul(0.35)).mul(1.3))).mul(0.05).add(sin(x.mul(0.8).add(s.mul(0.11))).mul(0.03));
/** Altura sobre la losa a partir de las huellas `m`; `cae`, lo que se redondea al llegar al borde. */
const forma = (m: V, base: V, cae: V): V => base.mul(cae).add(m.g.mul(smoothstep(0.6, 0.15, m.r)).mul(cae.mul(0.7).add(0.3))).mul(smoothstep(1, 0.55, m.r)).add(POSO);
const redondo = (e: V): V => { const t: V = clamp(e.div(0.8), 0, 1).oneMinus().toVar(); return t.mul(t).oneMinus(); };

/** El techo de luz de la nieve: más alto que el de los demás suelos claros (con el suyo sale gris), pero sin llegar a quemar el relieve. */
const tope = (): V => { const c: V = max(output.rgb, 0).toVar(), l: V = max(dot(c, vec3(0.3, 0.55, 0.15)), 1e-4).toVar(); /* los motores bañan el fondo de azul: que se quede en azul de nieve y no en eléctrico */ c.assign(max(mix(vec3(l), c, min(float(0.36).div(max(c.b.div(l).sub(1), 0.36)), 1)), 0)); const m: V = max(max(c.r, c.g), max(c.b, 1e-4)).toVar(), e: V = max(m.sub(0.62), 0).toVar(); return vec4(c.mul(min(m, 0.62).add(e.div(e.div(0.75).add(1))).div(m)), output.a); };
/** Material común a la malla de cerca y a la cubierta de lejos. `E`, metros a los bordes (izquierda, derecha, principio, final). */
function viste(mat: THREE.MeshStandardNodeMaterial, mats: Materials, s: V, x: V, R: V, U: V, E: V) {
  // en el móvil, los dibujos de azar salen de dos lecturas, y la sombra del surco, de dos pasos
  const r1: V = MOVIL ? ruidoM(vec2(x.mul(0.35), s.mul(0.2))).toVar() : null, r2: V = MOVIL ? ruidoM(vec2(x.mul(3.1), s.mul(2.7))).toVar() : null;
  const F: V = normalize(vec3(U.y.mul(R.z).sub(U.z.mul(R.y)), U.z.mul(R.x).sub(U.x.mul(R.z)), U.x.mul(R.y).sub(U.y.mul(R.x)))).toVar(), dist: V = positionView.z.negate().toVar(), a = 0.16, b = 0.3;
  const m: V = huella(s, x).toVar(), H = (q: V): V => forma(q, float(NIEVE), float(1)), h: V = H(m).toVar(), xm = huella(s, x.sub(a)), xp = huella(s, x.add(a)), sm = huella(s.sub(b), x), sp = huella(s.add(b), x), libre: V = smoothstep(0.35, 0, m.r).toVar();
  const e: V = min(min(E.x, E.y), min(E.z, E.w)).toVar(), lado = mix(step(E.x, E.y).mul(2).sub(1), float(0), step(min(E.z, E.w), min(E.x, E.y))), alo = mix(float(0), step(E.z, E.w).mul(2).sub(1), step(min(E.z, E.w), min(E.x, E.y))), cuesta: V = clamp(e.div(0.8), 0, 1).oneMinus().mul(2 / 0.8).mul(NIEVE).mul(step(e, 0.8)).toVar();
  // ondas del viento, cruzadas a la marcha, que se borran a lo lejos antes de hacer aguas
  const ls = cos(s.mul(0.21).add(sin(x.mul(0.35)).mul(1.3))).mul(0.0105), lx = cos(x.mul(0.8).add(s.mul(0.11))).mul(0.024), cerca: V = smoothstep(130, 30, dist).toVar(), fase: V = s.mul(3.1).add(sin(x.mul(0.9)).mul(1.2)).add((r1 ? r1.r : ruido(vec2(x.mul(0.35), s.mul(0.2)))).mul(9)).toVar(), onda = sin(fase).add(sin(fase.mul(2).add(0.9)).mul(0.35)).mul(0.07).mul(smoothstep(0.03, 0.22, dot(U, uSun))).mul(libre).mul(cerca).mul((r1 ? r1.g : ruido(vec2(x, s).mul(0.13))).mul(1.4).sub(0.2));
  const nn = (k: number): V => texture(mats.n, vec2(x, s).div(k)).depth(SLOTS.indexOf('snow')).xy.mul(2).sub(1), /* solo el mapa de normales: el material va con las 16 texturas justas */ grano = (MOVIL ? nn(2.2) : nn(3.4).add(nn(0.72).mul(0.6).mul(smoothstep(30, 6, dist)))).mul(mix(float(0.75), float(0.35), m.b)).mul(smoothstep(120, 20, dist));
  // terrones donde se amontona y estrías a lo largo en lo pisado
  const bulto = smoothstep(0.04, 0.3, m.g).mul(smoothstep(0.7, 0.2, m.r)).toVar(), tr = (r2 ? r2.rg : vec2(ruido(vec2(x.mul(3.1), s.mul(2.7))), ruido(vec2(x.mul(3.1).add(37), s.mul(2.7))))).sub(0.5).mul(bulto).mul(1.7).mul(cerca), estria: V = sin(x.mul(21).add((r1 ? r1.b : ruido(vec2(x.mul(2), s.mul(0.15)))).mul(5))).mul(MOVIL ? 0.06 : 0.16).mul(m.b).mul(smoothstep(45, 12, dist));
  const gx: V = H(xp).sub(H(xm)).div(2 * a).add(cuesta.mul(lado)).add(grano.x).add(tr.x).add(estria).add(lx.mul(libre)), gs: V = H(sp).sub(H(sm)).div(2 * b).add(cuesta.mul(alo)).add(onda).add(grano.y).add(tr.y).add(ls.mul(libre));
  const N: V = normalize(U.sub(R.mul(gx)).sub(F.mul(gs))).toVar(), nl: V = dot(N, uSun).toVar();
  // cuánto tapan las paredes: lo que hay alrededor frente a lo que hay aquí
  const hondo: V = (MOVIL ? clamp(m.r.mul(m.r).mul(1.3), 0, 1) : clamp(H(huella(s, x.sub(0.8))).add(H(huella(s, x.add(0.8)))).mul(0.5).sub(h).mul(2.6), 0, 1)).toVar(), pared: V = clamp(abs(H(xp).sub(H(xm))).mul(1.7), 0, 1).mul(smoothstep(0.02, 0.3, m.r)).toVar(), azul: V = clamp(max(hondo, pared.mul(0.85)).add(m.r.mul(0.05)), 0, 1).toVar();
  // la sombra que echa cada labio dentro de su surco: unos pasos hacia el sol sobre el mismo mapa. Las sombras de la escena no la ven, porque la nieve no las hace
  const haz: V = vec3(dot(uSun, F), dot(uSun, R), dot(uSun, U)).toVar(), plano: V = haz.xy.div(max(length(haz.xy), 0.05)).toVar(), sube: V = clamp(haz.z.div(max(length(haz.xy), 0.05)), 0.16, 3).toVar(); let tapa: V = float(-1);
  for (const d of MOVIL ? [0.7, 1.9] : [0.45, 1, 1.8, 2.9]) tapa = max(tapa, H(huella(s.add(plano.x.mul(d)), x.add(plano.y.mul(d)))).sub(h).sub(sube.mul(d)));
  const sombra: V = smoothstep(-0.03, 0.12, tapa).toVar(), fosa: V = smoothstep(0.5, 0.92, m.r).toVar();
  const mancha = (r1 ? r1.a : ruido(vec2(x, s).mul(0.45))).mul(0.1).add(0.92), limpia: V = vec3(0.93, 0.955, 0.985).mul(mancha), pisada = vec3(0.76, 0.83, 0.9).mul(mancha), fund = vec3(0.16, 0.3, 0.42), col: V = mix(mix(mix(limpia, pisada, m.b.mul(0.75)), vec3(0.3, 0.45, 0.66), max(azul.mul(0.75), fosa.mul(0.8))), fund, m.a.mul(0.8)).toVar(), ao: V = hondo.mul(0.45).oneMinus().mul(sombra.mul(0.32).oneMinus()).mul(fosa.mul(0.22).oneMinus()).toVar();
  // con el sol a ras, la losa de debajo rayaba la nieve de sombra como curvas de nivel: se pregunta por un punto separado de ella, más cuanto más lejos
  (mat as any).receivedShadowPositionNode = positionWorld.add(U.mul(clamp(dist.mul(0.006).add(0.35), 0.35, 1.6))).add(uSun.mul(clamp(dist.mul(0.03).add(0.5), 0.5, 5))); (mat as any).receivedShadowNode = Fn(([q]: V[]) => q.mul(sombra.mul(0.88).oneMinus()).mul(fosa.mul(0.4).oneMinus()));
  // la luz envuelve y se cuela: lo que no mira al sol sigue encendido, y por dentro sale azul
  const env = max(clamp(nl.add(0.5).div(1.5), 0, 1).pow(2).sub(max(nl, 0)), 0);
  mat.colorNode = col; mat.roughnessNode = clamp(mix(float(0.82), float(0.5), m.b).sub(m.a.mul(0.3)), 0.08, 1); mat.metalnessNode = float(0); mat.aoNode = ao;
  mat.emissiveNode = col.mul(uFogSun).mul(env).mul(0.3).add(col.mul(uZen.mul(0.34).add(uFogCol.mul(0.16)))).add(vec3(0.05, 0.16, 0.34).mul(azul).mul(dot(uFogSun, vec3(0.3, 0.5, 0.2)).mul(0.35).add(dot(uFogCol, vec3(0.3, 0.5, 0.2)).mul(0.5)))).mul(ao); mat.normalNode = MOVIL ? enVista(N) : normalize(cameraViewMatrix.mul(vec4(N, 0)).xyz);
  if (MOVIL) { mat.outputNode = Fn(() => tope())(); return; } // sin destellos de faceta: a 720 puntos de alto apenas se ven
  // destellos: facetas al azar que devuelven el sol. La casilla crece con la distancia para no medir nunca menos de dos puntos de pantalla, y así no parpadea
  mat.outputNode = Fn(() => {
    const p = vec2(x, s), px: V = max(fwidth(p), vec2(0.0005)), c: V = exp2(max(log2(px.mul(2).div(0.012)).ceil(), vec2(0))).mul(0.012).toVar() /* cada eje por su lado: a ras de suelo, a lo largo caben muchos menos */, q: V = p.div(c).toVar(), id: V = floor(q).toVar(), r1: V = azar(id).toVar(), r2 = azar(id.add(vec2(31.7, 11.3))), vis = normalize(cameraPosition.sub(positionWorld)), hh: V = normalize(vis.add(uSun)).toVar(), t = vec3(dot(hh, R), dot(hh, U), dot(hh, F)), fn = normalize(vec3(r1.sub(0.5).mul(2.6), 1, r2.sub(0.5).mul(2.6)));
    const g = pow(max(dot(fn, t), 0), 260).mul(smoothstep(0.5, 0.2, length(fract(q).sub(0.5)))).mul(smoothstep(80, 20, dist)).mul(m.b.mul(0.7).oneMinus()), lit = dot(max(output.rgb.sub(emissive), 0), vec3(0.3, 0.5, 0.2)); return tope().add(vec4(uFogSun.mul(0.4).add(0.8).mul(g).mul(smoothstep(0.12, 0.45, lit)).mul(1.8), 0));
  })();
}
/** La cubierta de siempre, vestida de nieve: es lo que se ve de lejos y lo que asoma por debajo de cerca. */
export function cubiertaNieve(mats: Materials, look: WorldLook, key: string): THREE.MeshStandardNodeMaterial {
  void look; const mat = new THREE.MeshStandardNodeMaterial(); mat.name = key; const u: V = uv(), M = Fn(() => { const q = marco(uv().y); return q.r; })(), W = Fn(() => marco(uv().y).u)(), R: V = varying(M), U: V = varying(W); viste(mat, mats, u.y, u.x, normalize(R), normalize(U), vec4(9)); return mat;
}

// ---------- la malla de cerca, por losetas
interface Loseta { b: Block; s: number; x: number; l: number; w: number; y: number; dy: number; e: [number, number, number, number]; dyn: boolean }
/** Puntos de lado y a lo largo, hasta qué metro llega cada una y cuántas caben. */
const NIVELES = [[42, 32, 32, 64], [21, 16, 68, 64], [10, 8, 140, 96]] as const;
const TAPA = NIVELES[2]![2];
class Malla {
  g = new THREE.InstancedBufferGeometry(); A: Float32Array; B: Float32Array; C: Float32Array; n = 0; at: THREE.InstancedBufferAttribute[] = []; mesh: THREE.Mesh;
  constructor(nx: number, ns: number, tope: number, mat: THREE.Material) {
    const P: number[] = [], I: number[] = []; for (let j = 0; j <= ns; j++) for (let i = 0; i <= nx; i++) P.push(i / nx, 0, j / ns); for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; I.push(a, a + 1, c + 1, a, c + 1, c); }
    this.g.setIndex(I); this.g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); this.g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.g.setAttribute('uv', new THREE.Float32BufferAttribute(P.filter((_, i) => i % 3 !== 1), 2)); this.A = new Float32Array(tope * 4); this.B = new Float32Array(tope * 4); this.C = new Float32Array(tope * 4); for (const [k, a] of [['tA', this.A], ['tB', this.B], ['tC', this.C]] as const) { const q = new THREE.InstancedBufferAttribute(a, 4); q.setUsage(THREE.DynamicDrawUsage); this.at.push(q); this.g.setAttribute(k, q); }
    this.g.instanceCount = 1; this.mesh = new THREE.Mesh(this.g, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = -1; this.mesh.name = 'nieve';
  }
  pon(q: Loseta, dy: number) { const i = this.n * 4; if (i >= this.A.length) return; this.n++; this.A[i] = q.s; this.A[i + 1] = q.x; this.A[i + 2] = q.l; this.A[i + 3] = q.w; this.B[i] = q.y; this.B[i + 1] = q.dy; this.B[i + 2] = dy; this.C.set(q.e, i); }
  sube() { const n = this.n; this.g.instanceCount = Math.max(1, n); if (!n) this.A.fill(0, 0, 4); for (const a of this.at) a.needsUpdate = true; }
}
function mallaMat(mats: Materials): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial(); mat.name = 'nieve|malla'; const A: V = attribute('tA', 'vec4'), B: V = attribute('tB', 'vec4'), C: V = attribute('tC', 'vec4'), g: V = attribute('position', 'vec3');
  const s: V = A.x.add(g.z.mul(A.z)), x: V = A.y.add(g.x.mul(A.w)), E: V = vec4(C.x.add(g.x.mul(A.w)), C.y.add(g.x.oneMinus().mul(A.w)), C.z.add(g.z.mul(A.z)), C.w.add(g.z.oneMinus().mul(A.z)));
  mat.positionNode = Fn(() => { const q = marco(s), e = min(min(E.x, E.y), min(E.z, E.w)), lejos = smoothstep(uNave.add(TAPA - 6), uNave.add(TAPA - 50), s), h = forma(huella(s, x), lomos(s, x).add(NIEVE), redondo(e)).mul(lejos).add(0.01); return q.p.add(q.r.mul(x)).add(q.u.mul(B.x.add(B.y.mul(g.z)).add(B.z).add(h))); })();
  viste(mat, mats, varying(s), varying(x), normalize(varying(Fn(() => marco(s).r)())), normalize(varying(Fn(() => marco(s).u)())), varying(E)); return mat;
}

// ---------- las estampas
/** Una pastilla: de (s, x) a (s, x), medio ancho, hondo, borde en metros, fundido, pisado y si es un cráter. */
const TOPE = 700;
class Tampon {
  A = new Float32Array(TOPE * 4); B = new Float32Array(TOPE * 4); C = new Float32Array(TOPE * 4); n = 0; g = new THREE.InstancedBufferGeometry(); at: THREE.InstancedBufferAttribute[] = []; scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); borra: THREE.Mesh; uB = TSL.uniform(new THREE.Vector4()); mesh: THREE.Mesh;
  constructor() {
    const plano = new THREE.PlaneGeometry(1, 1), P = (p: V): V => vec4(p.x.mul(2).sub(1), float(1).sub(p.y.mul(2)), 0, 1); this.g.index = plano.index; this.g.setAttribute('position', plano.attributes.position!); for (const [k, a] of [['eA', this.A], ['eB', this.B], ['eC', this.C]] as const) { const q = new THREE.InstancedBufferAttribute(a, 4); q.setUsage(THREE.DynamicDrawUsage); this.at.push(q); this.g.setAttribute(k, q); }
    const A: V = attribute('eA', 'vec4'), B: V = attribute('eB', 'vec4'), C: V = attribute('eC', 'vec4'), g: V = attribute('position', 'vec3'), m = new THREE.NodeMaterial(), orla = B.x.mul(1.35).add(1.6), a0 = min(A.xy, A.zw).sub(orla), a1 = max(A.xy, A.zw).add(orla), p: V = mix(a0, a1, g.xy.add(0.5));
    m.vertexNode = P(vec2(p.x.sub(C.z).div(LARGO), p.y.add(ANCHO / 2).div(ANCHO))); const q: V = varying(p), vA: V = varying(A), vB: V = varying(B), vC: V = varying(C);
    m.fragmentNode = Fn(() => {
      const ab: V = vA.zw.sub(vA.xy).toVar(), t = clamp(dot(q.sub(vA.xy), ab).div(max(dot(ab, ab), 1e-6)), 0, 1), v: V = q.sub(vA.xy).sub(ab.mul(t)).toVar(), hw: V = vB.x, bu: V = ruido(q.mul(vec2(1.1, 1.7))).toVar(), fino = ruido(q.mul(vec2(3.3, 4.1))), cr: V = vC.y, d: V = length(v).add(bu.sub(0.5).mul(mix(float(0.3), hw.mul(0.3), cr))).toVar();
      const w = mix(float(0.42), hw.mul(0.4), cr), hondo = smoothstep(hw.add(0.12), hw.sub(w), d).mul(vB.y), an = mix(float(0.45), hw.mul(0.3), cr), sube = smoothstep(hw.sub(0.15), hw.add(an.mul(0.6)), d).mul(smoothstep(hw.add(an.mul(3)), hw.add(an.mul(0.6)), d)).mul(vB.z).mul(bu.mul(0.7).add(fino.mul(0.6)).add(0.35));
      return vec4(hondo, sube, smoothstep(hw, hw.sub(0.4), d).mul(vC.x), smoothstep(hw.add(0.3), hw.mul(0.4), d).mul(vB.w));
    })(); m.depthTest = m.depthWrite = false; m.side = THREE.DoubleSide; m.transparent = true; m.blending = THREE.CustomBlending; m.blendEquation = m.blendEquationAlpha = THREE.MaxEquation; m.blendSrc = m.blendDst = m.blendSrcAlpha = m.blendDstAlpha = THREE.OneFactor; m.name = 'huellas|estampa';
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    const z = new THREE.NodeMaterial(); z.vertexNode = Fn(() => { const p: V = attribute('position', 'vec3').xy.add(0.5); return P(vec2(mix((this.uB as V).x, (this.uB as V).y, p.x), p.y)); })(); z.fragmentNode = vec4(0, 0, 0, 0); z.depthTest = z.depthWrite = false; z.side = THREE.DoubleSide; z.blending = THREE.NoBlending; z.name = 'huellas|borra'; this.borra = new THREE.Mesh(plano, z); this.borra.frustumCulled = false; this.scene.add(this.borra, this.mesh);
  }
  /** Si cae en la costura del anillo, va dos veces. */
  pon(s0: number, x0: number, s1: number, x1: number, hw: number, hondo: number, borde: number, pisado = 1, fundido = 0, crater = 0) {
    const o = hw * 1.35 + 1.6, a = Math.floor((Math.min(s0, s1) - o) / LARGO), z = Math.floor((Math.max(s0, s1) + o) / LARGO);
    for (let k = a; k <= z && this.n < TOPE; k++) { const i = this.n++ * 4; this.A[i] = s0; this.A[i + 1] = x0; this.A[i + 2] = s1; this.A[i + 3] = x1; this.B[i] = hw; this.B[i + 1] = hondo; this.B[i + 2] = borde; this.B[i + 3] = fundido; this.C[i] = pisado; this.C[i + 1] = crater; this.C[i + 2] = k * LARGO; }
  }
}
let tampon: Tampon | null = null;

/** Marcas que llegan de fuera (explosiones, disparos), en mundo; las recoge quien esté montado. */
export const marcas = { crater: (_p: THREE.Vector3, _k: number): void => {}, /** Un disparo que da en el suelo: agujero fundido. */ tiro: (p: THREE.Vector3): void => marcas.crater(p, -0.5) };
type Enemigo = { s: number; x: number; y: number; on: boolean; k: string; hs?: number; hx?: number };
const ANCHOS: Record<string, [number, number]> = { moto: [0.6, 0.92], buggy: [0.95, 0.95], truck: [1.3, 0.97], hound: [0.8, 0.92], boss: [3, 1] };

/** Color de la nieve en el aire. */ const AIRE = new THREE.Color(0.84, 0.91, 1);
export class Huellas {
  /** La mejor vuelta ([metro, x, y] cada décima): se dibuja como un surco viejo, medio relleno. No cambia nada. */ viejo?: number[]; private iv = 0; private van: Abridores; private P: Particles | null; private vA = new THREE.Vector3(); private vB = new THREE.Vector3();
  root = new THREE.Group(); private losetas: Loseta[] = []; private mallas: Malla[]; private mat: THREE.MeshStandardNodeMaterial; private T: Tampon; private hasta = -1e9; private s = -1e9; private us = 0; private ux = 0; private ps = -99; private pegada = false; private hechos: number[] = []; private rastro: number[] = []; private i0 = 0; private lv: Level; private cu: Curve; private o = new Float64Array(12);
  constructor(lv: Level, cu: Curve, look: WorldLook, mats: Materials, P: Particles | null) {
    this.P = P; this.van = new Abridores(lv, cu, look, mats); this.root.add(this.van.root);
    this.lv = lv; this.cu = cu; cargaCurva(cu); this.T = tampon ??= new Tampon(); this.mat = mallaMat(mats);
    const N = lv.blocks.filter((b) => b.role === 'floor' && b.surf === 'nieve'), sigue = (b: Block, s: number, x: number, y: number) => N.some((q) => q !== b && s >= q.s0 - 0.05 && s <= q.s1 + 0.05 && x > q.x0 && x < q.x1 && Math.abs(topAt(q, s) - y) < 0.25);
    for (const b of N) { const L = b.s1 - b.s0, W = b.x1 - b.x0, ni = Math.max(1, Math.ceil(L / 8)), nj = Math.max(1, Math.round(W / 6)), l = L / ni, w = W / nj; for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const s = b.s0 + i * l, x = b.x0 + j * w, m = s + l / 2, y0 = topAt(b, s), y1 = topAt(b, s + l), ym = (y0 + y1) / 2, F = 50, q: Loseta = { b, s, x, l, w, y: y0, dy: y1 - y0, dyn: !!b.trigger, e: [sigue(b, m, b.x0 - 0.3, ym) ? F : j * w, sigue(b, m, b.x1 + 0.3, ym) ? F : (nj - 1 - j) * w, sigue(b, b.s0 - 0.04, x + w / 2, b.y0) ? F : i * l, sigue(b, b.s1 + 0.04, x + w / 2, b.y1) ? F : (ni - 1 - i) * l] }; this.losetas.push(q); } }
    this.losetas.sort((a, b) => a.s - b.s); this.mallas = NIVELES.map(([nx, ns, , n]) => new Malla(nx, ns, n, this.mat)); this.root.add(...this.mallas.map((m) => m.mesh)); this.hechos = (lv.surcos ?? []).map(() => 0); marcas.crater = (p, k) => this.crater(p, k);
  }
  /** Altura de la nieve pisable en un punto, o -1e9 si no hay. */
  private suelo(s: number, x: number, y: number) { let m = -1e9; for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const b = this.lv.blocks[id]!; if (b.surf !== 'nieve' || b.role !== 'floor' || s < b.s0 || s > b.s1 || x < b.x0 - 0.5 || x > b.x1 + 0.5) continue; const t = topAt(b, s); if (Math.abs(t - y) < Math.abs(m - y)) m = t; } return m; }
  /** Punto del mundo a metro y lado: se busca cerca de la nave. */
  private crater(p: THREE.Vector3, k: number) {
    const o = this.o; let m = 1e9, a = 0; const d = (s: number) => { this.cu.at(s, 0, 0, o, true); return (p.x - o[0]!) * o[9]! + (p.y - o[1]!) * o[10]! + (p.z - o[2]!) * o[11]!; };
    for (let s = this.s - 30; s < this.s + 250; s += 10) { const q = Math.abs(d(s)); if (q < m) { m = q; a = s; } } a += d(a); d(a); const x = (p.x - o[0]!) * o[3]! + (p.y - o[1]!) * o[4]! + (p.z - o[2]!) * o[5]!, y = (p.x - o[0]!) * o[6]! + (p.y - o[1]!) * o[7]! + (p.z - o[2]!) * o[8]!, tiro = k < 0, r = tiro ? 0.4 : 1.8 + 2.4 * Math.min(2, k);
    if (Math.abs(x) < 20 && y - this.suelo(a, x, y) < 5) this.humo(p, tiro, k);
    if (Math.abs(x) < 20 && y - this.suelo(a, x, y) < 5) this.T.pon(a, x, a, x, r, tiro ? 0.85 : 1, tiro ? 0.12 : 0.95, 0.3, tiro ? 1 : 0.85, tiro ? 0 : 1);
  }
  /** Lo fundido echa vapor; lo que revienta levanta una corona de nieve. */
  private humo(p: THREE.Vector3, tiro: boolean, k: number) {
    const P = this.P, { vA, vB } = this, o = this.o; if (!P) return; vB.set(o[6]!, o[7]!, o[8]!);
    if (tiro) { P.emit({ p, v: vB.multiplyScalar(3), n: 3, spread: 0.3, vel: 0.8, life: 1.6, size: 0.7, color: AIRE, alpha: 0.22, grav: -1.5, drag: 0.8 }); return; }
    const f = 7 + 4 * Math.min(2, k); for (let i = 0; i < 6; i++) { const g = i * Math.PI / 3, c = Math.cos(g) * f, n = Math.sin(g) * f; vA.set(o[3]! * c + o[9]! * n + o[6]! * f, o[4]! * c + o[10]! * n + o[7]! * f, o[5]! * c + o[11]! * n + o[8]! * f); P.emit({ p, v: vA, n: 9, spread: 0.9, vel: 5, life: 1, size: 0.9, color: AIRE, alpha: 0.3, grav: 7, drag: 1.2 }); P.emit({ p, v: vA, n: 14, spread: 0.6, vel: 6, life: 1.1, size: 0.12, color: AIRE, alpha: 0.9, grav: 24, drag: 0.2 }); }
  }
  private abre(q: Surco, a: number, z: number, h = 0.98, borde = 0.62) { a = Math.max(a, q.s0); z = Math.min(z, q.s1); for (let s = a; s < z; ) { const e = Math.min(z, s + 3), x0 = centro(q, s).x, x1 = centro(q, e).x; this.T.pon(s, x0, e, x1, q.w / 2, h, borde); s = e; } }
  /** Antes de dibujar cada fotograma: `s`, `x`, `y`, la nave; `R`, los enemigos en marcha. */
  pon(r: THREE.WebGPURenderer, s: number, x: number, y: number, st: State | null, R: readonly Enemigo[], dt: number) {
    this.van.pon(s, st?.v ?? 26, dt, st ? this.P : null, st?.t ?? 0); if (st && !st.dead && this.pegada && dt > 0) this.cortina(s, x, y, st, dt);
    const T = this.T, salto = s < this.s - 3 || s > this.s + 40, a = s - ATRAS, z = a + LARGO - 2; let b0 = 0, b1 = 0;
    if (salto) { this.hasta = a; b1 = 1; this.pegada = false; (this.lv.surcos ?? []).forEach((q, i) => { this.hechos[i] = this.rastro[i] = a; void q; }); for (const e of R) e.hs = undefined; T.n = 0; this.iv = 0; }
    // la franja que entra, borrada; si cruza la costura, el resto queda para el fotograma siguiente
    let nz = z; if (!salto) { const k0 = Math.floor(this.hasta / LARGO), k1 = Math.floor(z / LARGO); if (k1 > k0) nz = k1 * LARGO; b0 = this.hasta / LARGO - k0; b1 = nz / LARGO - k0; }
    T.uB.value.set(b0, b1, 0, 0); this.hasta = nz; uVen.value.set(a + 1, nz); uNave.value = s;
    // por delante de quien abre queda el rastro viejo, medio relleno: el camino se lee aunque él vaya cerca
    (this.lv.surcos ?? []).forEach((q, i) => { if (q.quien && nz > this.rastro[i]!) { this.abre(q, this.rastro[i]!, nz, 0.46, 0.22); this.rastro[i] = nz; } const e = Math.min(nz, q.quien ? s + q.va : 1e9); if (e > this.hechos[i]!) { this.abre(q, this.hechos[i]!, e); this.hechos[i] = e; } });
    const G = this.viejo; if (G) for (; (this.iv + 2) * 3 <= G.length && G[this.iv * 3 + 3]! < nz; this.iv++) { const i = this.iv * 3, s0 = G[i]!, s1 = G[i + 3]!; if (s1 < a || s1 <= s0 || s1 - s0 > 20) continue; const h = this.suelo(s1, G[i + 4]!, G[i + 5]!); if (h > -1e8 && Math.abs(G[i + 2]! - h) < 0.5 && G[i + 5]! - h < 0.5) T.pon(s0, G[i + 1]!, s1, G[i + 4]!, 1.3, 0.45, 0.1, 0.35); }
    if (st) {
      const h = this.suelo(s, x, y), toca = h > -1e8 && y - h < 0.4 && !st.dead; if (toca) { if (!this.pegada && st.airT > 0.25) T.pon(s, x, s, x, 3.1, 1, 0.55, 0.8, 0, 1); T.pon(this.pegada ? this.us : s, this.pegada ? this.ux : x, s, x, 1.45, 0.96, 0.5); } this.pegada = toca; this.us = s; this.ux = x;
      if (toca && Math.abs(x) > 7 && Math.abs(s - this.ps) > 14) { this.ps = s; for (const f of alPasar) f(s, x < 0 ? -1 : 1, Math.min(1.3, st.v / 85)); }
    }
    for (const e of R) { const q = ANCHOS[e.k], h = q && e.on ? this.suelo(e.s, e.x, e.y) : -1e9; if (q && h > -1e8 && e.y - h < 0.9 && e.s > a && e.s < nz) { const v = e.hs !== undefined && Math.abs(e.hs - e.s) < 12; T.pon(v ? e.hs! : e.s, v ? e.hx! : e.x, e.s, e.x, q[0], q[1], 0.42); e.hs = e.s; e.hx = e.x; } else e.hs = undefined; }
    this.s = s; T.mesh.visible = T.n > 0; T.g.instanceCount = Math.max(1, T.n); if (T.n) for (const q of T.at) { q.clearUpdateRanges(); q.addUpdateRange(0, T.n * 4); q.needsUpdate = true; }
    const was = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(rt); r.autoClear = false; r.render(T.scene, T.cam); r.autoClear = ac; r.setRenderTarget(was); T.n = 0;
    // losetas
    const M = this.mallas; for (const m of M) m.n = 0; if (salto) this.i0 = 0; while (this.i0 < this.losetas.length && this.losetas[this.i0]!.s < s - 60) this.i0++;
    for (let i = this.i0; i < this.losetas.length; i++) { const q = this.losetas[i]!, d = q.s + q.l / 2 - s; if (d > TAPA) break; if (d < -22) continue; let dy = 0; if (q.dyn && st) { const o = blockOffset(this.lv, st, q.b); if (o.gone) continue; dy = o.y; } M[Math.abs(d) < NIVELES[0]![2] ? 0 : d < NIVELES[1]![2] ? 1 : 2]!.pon(q, dy); } for (const m of M) m.sube();
  }
  /** Lo que levanta la nave al abrir la nieve: por cada lado, una cortina que se queda en el aire y granos que caen. */
  private cortina(s: number, x: number, y: number, st: State, dt: number) {
    const P = this.P, k = Math.min(1.3, st.v / 85), fresca = (st.surco ?? -1) < 0 ? 1 : 0.3, o = this.cu.at(s, x, y, this.o, true); if (!P || k < 0.3) return; const { vA, vB } = this;
    for (const d of [-1, 1]) { const lado = d * (6 + Math.max(0, st.vx * d) * 0.5), al = 5.5 * k; for (let j = 0; j < 3; j++) { vA.setComponent(j, o[j]! + o[3 + j]! * d * 1.7 + o[6 + j]! * 0.35 - o[9 + j]! * 0.6); vB.setComponent(j, o[9 + j]! * st.v * 0.5 + o[3 + j]! * lado + o[6 + j]! * al); } P.emit({ p: vA, v: vB, n: 420 * k * fresca * dt, spread: 0.45, vel: 3, life: 0.8, size: 0.75, color: AIRE, alpha: 0.24, grav: 5, drag: 1.6 }); P.emit({ p: vA, v: vB, n: 620 * k * fresca * dt, spread: 0.3, vel: 5, life: 0.7, size: 0.07, color: AIRE, alpha: 1, grav: 26, drag: 0.2 }); }
  }
  dispose() { this.van.dispose(); for (const m of this.mallas) m.g.dispose(); this.mat.dispose(); this.root.removeFromParent(); marcas.crater = () => {}; }
}
