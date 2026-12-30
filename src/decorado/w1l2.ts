// La caracola de «La diagonal»: se ve desde la flor, la pista entra por la boca y baja en espiral por cámaras de nácar hasta salir por la punta. Y los abanicos de coral, dibujados donde los pone la simulación.
// Todo se cuenta en coordenadas de pista y se deja ya doblado con la curva: por dentro la pared sigue a la calzada, y por fuera es la misma pared con púas.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { shared } from '../render/shared.ts';
const { abs, attribute, cameraPosition, clamp, cos, dot, exp, float, fract, length, max, mix, mx_noise_float, normalize, positionGeometry, positionWorld, pow, reflect, sign, sin, smoothstep, step, varying, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mz = (a: number, b: number, t: number) => a + (b - a) * t;

/** De la boca a la punta, en metros de pista. */
export function tramo(lv: Level): [number, number] { const i = lv.sections.findIndex((q) => q.name === 'Cueva de nácar'), p = lv.sections.find((q) => q.name === 'La punta')!, r = lv.blocks.find((b) => b.role === 'floor' && b.y1 > b.y0 && b.s0 > p.s)!; return [lv.sections[i]!.s + 10, r.s1 - 6]; }
/** Alto de la calzada, sin pisos ni rampas. */
const piso = (lv: Level, s: number) => { let y = 1e9; for (const b of lv.blocks) if (b.role === 'floor' && !b.lvl && b.s0 <= s + 45 && b.s1 >= s - 45) y = Math.min(y, b.y0); return y > 1e8 ? 0 : y; };
/** Radio de la concha por dentro. */
const radio = (t: number) => mz(98, 40, Math.pow(t, 0.8));
/** La segunda cámara tiene la pared rota por la izquierda: metros (sin tabiques en medio), vuelta en la que cae el centro y media vuelta que abarca. */
const ROTA = { s0: 3622, s1: 3760, an: Math.PI * 0.97, d: Math.PI * 0.34 };
/** Hasta dónde llega el boquete hacia un punto de la pared: menos de 1, aire. El borde es quebrado. */
const rota = (s: number, an: number) => { const x = (s - (ROTA.s0 + ROTA.s1) / 2) / ((ROTA.s1 - ROTA.s0) / 2), y = (an - ROTA.an) / ROTA.d, g = Math.atan2(y, x); return Math.hypot(x, y) / (0.86 + 0.09 * Math.sin(g * 5 + 1) + 0.05 * Math.sin(g * 11)); };
/** La tercera, a oscuras: de aquí a aquí, y la luz de la salida al final. */
const NEGRA = [3925, 3985, 4340, 4450] as const;
/** Hueco del tabique: media anchura, medio alto y centro sobre la calzada. */
const VANO = { w: 25, h: 19, y: 12, suelo: -1.7 };

/** Bolas por donde no puede ir decorado. */
function estorba(lv: Level, cu: Curve) { const [a, b] = tramo(lv), o = new Float64Array(12), L: { p: P3; r: number }[] = []; for (let s = a - 60; s < b; s += 40) { cu.at(s, 0, piso(lv, s) + 20, o); L.push({ p: v3(o[0], o[1], o[2]), r: radio(Math.max(0, (s - a) / (b - a))) + 45 }); } return L; }
export const sitio: Sitio = { estorba };

class Malla {
  p: number[] = []; n: number[] = []; d: number[] = []; i: number[] = [];
  /** `d`: metro a lo largo, vuelta de 0 a 1, oclusión y clase (0 dentro, 1 fuera, 2 tabique, 3 canto que luce). */
  v(p: P3, n: P3, d: [number, number, number, number]) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.d.push(...d); return this.p.length / 3 - 1; }
  /** Rejilla de filas de vértices ya puestos, cerrada o no de lado. */
  tela(filas: number[][], quita?: (a: number) => boolean) { for (let j = 1; j < filas.length; j++) { const A = filas[j - 1]!, B = filas[j]!; for (let k = 1; k < A.length; k++) { const q = [A[k - 1]!, A[k]!, B[k]!, B[k - 1]!]; if (quita && q.some(quita)) continue; this.i.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!); } } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(this.d, 4)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
  /** Normales calculadas por las caras, para lo que lleva bultos. */
  alisa(a: number, b: number, hacia: (k: number) => P3) { const N = new Float64Array((b - a) * 3), A = v3(), B = v3(), C = v3(), I = this.i, P = this.p; for (let q = 0; q < I.length; q += 3) { if (I[q]! < a || I[q]! >= b) continue; const [x, y, z] = [I[q]!, I[q + 1]!, I[q + 2]!]; A.fromArray(P, x * 3); B.fromArray(P, y * 3).sub(A); C.fromArray(P, z * 3).sub(A); B.cross(C); for (const k of [x, y, z]) { N[(k - a) * 3]! += B.x; N[(k - a) * 3 + 1]! += B.y; N[(k - a) * 3 + 2]! += B.z; } }
    for (let k = a; k < b; k++) { A.set(N[(k - a) * 3]!, N[(k - a) * 3 + 1]!, N[(k - a) * 3 + 2]!); if (A.lengthSq() < 1e-9) continue; A.normalize(); if (A.dot(hacia(k)) < 0) A.negate(); this.n[k * 3] = A.x; this.n[k * 3 + 1] = A.y; this.n[k * 3 + 2] = A.z; } }
}

/** Aire entre la cámara y lo enorme: la mitad de velo que lo demás, para que se vea desde un kilómetro. */
const conAire = (c: V, k = 0.55): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.6)), exp(l.mul(uFogD).mul(k).negate()).oneMinus().mul(0.9)); };

let nacar: THREE.MeshBasicNodeMaterial | null = null, flor: THREE.MeshBasicNodeMaterial | null = null;
const uT = shared(0), uBoca = shared(new THREE.Vector2(0, 1)); // reloj, y metro de la boca y largo
/** Nácar por dentro, porcelana a llamas por fuera. La luz es suya: el sol atraviesa la pared por donde da y el color cambia con el ángulo desde el que se mira. */
function materialNacar() {
  if (nacar) return nacar; const m = (nacar = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); m.name = 'nacar'; m.fog = false;
  const D: V = varying(attribute('aD', 'vec4')), n0: V = varying(attribute('normal', 'vec3')), u = D.x, w = D.y, ao = D.z, es = (k: number): V => step(abs(D.w.sub(k)), 0.5);
  const dir = normalize(cameraPosition.sub(positionWorld)), nn = normalize(n0), N: V = nn.mul(sign(dot(nn, dir).add(1e-4))).toVar(), ndv = clamp(dot(N, dir), 0, 1), P = positionWorld;
  const a = mx_noise_float(P.mul(0.021)).toVar(), b = mx_noise_float(P.mul(0.11)).toVar(), crece = u.add(a.mul(7)).add(sin(w.mul(TAU * 3)).mul(2)).toVar(), fina = mix(float(0.5), sin(crece.mul(0.9).add(b.mul(5))).mul(0.5).add(0.5), smoothstep(-0.3, 0.5, a).mul(exp(length(P.sub(cameraPosition)).mul(-0.004)))).toVar(), ancha = sin(crece.mul(0.21).add(b.mul(0.8))).mul(0.5).add(0.5);
  const fase = ndv.mul(1.15).add(a.mul(0.75)).add(b.mul(0.16)).add(u.mul(0.0012)), iris: V = mix(vec3(0.9, 0.84, 0.86), cos(fase.add(vec3(0, 0.3, 0.62)).mul(TAU)).mul(0.5).add(0.5), 0.55).toVar(), cielo: V = mix(vec3(dot(uZen, vec3(0.3, 0.5, 0.2))), uZen, 0.4);
  // cada cámara, su tono: coral a la entrada, malva, verde de mar en lo hondo y oro hacia la salida
  const hondo = u.sub(uBoca.x).div(uBoca.y).toVar(), tono: V = mix(mix(mix(vec3(1.08, 0.94, 0.86), vec3(0.95, 0.78, 1.12), smoothstep(0.12, 0.34, hondo)), vec3(0.6, 1.02, 1.04), smoothstep(0.42, 0.66, hondo)), vec3(1.2, 1.0, 0.72), smoothstep(0.78, 0.95, hondo)).toVar();
  const negra: V = smoothstep(NEGRA[0], NEGRA[1], u).mul(smoothstep(NEGRA[2], NEGRA[3], u).oneMinus()).toVar(), luz: V = mix(float(1), float(0.15), negra).toVar();
  const surco: V = smoothstep(0.0, 0.34, abs(sin(crece.mul(0.13)))).mul(0.42).add(0.58).toVar();
  // dentro
  const perla = mix(vec3(0.95, 0.86, 0.82), iris, 0.42).mul(mix(float(0.78), float(1), fina)).toVar(), pasa = smoothstep(-0.6, 1, dot(nn.negate(), uSun)).mul(0.9).add(0.1).mul(surco), fino = mix(float(0.35), float(1), ancha).mul(mix(float(0.7), float(1), fina));
  const amb = vec3(dot(uZen.mul(0.9).add(uFogCol.mul(0.75)), vec3(0.3, 0.5, 0.2))).mul(vec3(1.12, 0.94, 1.02)).add(cielo.mul(0.22)).mul(N.y.mul(0.45).add(0.6)).mul(surco), r = reflect(dir.negate(), N), brillo = pow(max(dot(r, uSun), 0), 18).mul(0.9).add(pow(max(r.y, 0), 3).mul(0.35)), canto = pow(ndv.oneMinus(), 3);
  const dentro = perla.mul(amb.mul(ao).add(vec3(1.5, 0.92, 0.62).mul(pasa).mul(fino).mul(1.5))).add(iris.mul(brillo.add(canto.mul(0.55))).mul(ao));
  const radio = smoothstep(0.0, 0.5, abs(sin(w.mul(TAU * 14).add(a.mul(2.5)).add(u.mul(0.03))))).mul(0.4).add(0.6).mul(smoothstep(0.0, 0.4, abs(sin(u.mul(0.21).add(b)))).mul(0.25).add(0.75));
  // tabiques: más finos, la luz los enciende hacia el hueco
  const tab = mix(vec3(1, 0.86, 0.77), iris, 0.36).mul(amb.mul(0.55).add(vec3(1.45, 0.82, 0.58).mul(pow(ao, 3)).mul(mix(float(0.55), float(1), fina)))).add(iris.mul(canto.mul(0.5))).mul(radio);
  // fuera: crema con llamas coral que siguen el crecimiento
  const llama = smoothstep(0.42, 0.6, sin(crece.mul(0.085).add(sin(w.mul(TAU * 4)).mul(1.5))).mul(0.5).add(0.5).add(b.mul(0.12))), piel = mix(vec3(0.98, 0.86, 0.7), vec3(0.78, 0.24, 0.16), llama.mul(0.85)).mul(mix(float(0.86), float(1.04), fina)).mul(mix(float(0.8), float(1.08), ancha)).mul(surco.mul(0.7).add(0.3)).toVar(), sol = clamp(dot(nn, uSun).mul(0.8).add(0.2), 0, 1);
  const fuera = piel.mul(uFogSun.mul(vec3(1.25, 1.1, 0.95)).mul(sol).mul(2.1).add(cielo.mul(nn.y.mul(0.5).add(0.8)).mul(1.1)).add(uFogCol.mul(0.55))).mul(ao).add(iris.mul(pow(ndv.oneMinus(), 2.5)).mul(0.5).mul(ao)).add(uFogSun.mul(pow(max(dot(r, uSun), 0), 30)).mul(1.2).mul(ao));
  const luce = mix(mix(vec3(1, 0.62, 0.36), vec3(0.4, 1, 0.9), iris.x), vec3(0.03, 0.8, 0.85), negra).mul(negra.mul(-0.9).add(2.6));
  m.colorNode = conAire(dentro.mul(tono).mul(luz).mul(es(0)).add(fuera.mul(es(1))).add(tab.mul(tono).mul(luz).mul(es(2))).add(luce.mul(es(3)))); return m;
}

/** Abanico: varillas que giran desde un pie hundido bajo la calzada. El canto de delante corta el suelo justo donde acaba el choque. */
const HONDO = 30;
function materialFlor(bpm: number) {
  if (flor) return flor; const m = (flor = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); m.name = 'abanico'; m.fog = false;
  // position = (vuelta de 0 a 1 de la varilla de atrás a la de delante, metros desde el pie, pliegue); aPie, el pie; aMed = (hacia la pista) y fase; aAlt = arriba y capa
  const g = positionGeometry, pie: V = attribute('aPie', 'vec3'), I: V = attribute('aMed', 'vec4'), U: V = attribute('aAlt', 'vec4');
  const p = fract(uT.mul(bpm / 60 / 8).add(I.w)), suave = (x: V): V => { const q = clamp(x, 0, 1); return q.mul(q).mul(q.mul(-2).add(3)); }, e: V = p.lessThan(0.5).select(suave(p.sub(0.2).div(0.3)).mul(2).sub(1), float(1).sub(suave(p.sub(0.7).div(0.3)).mul(2)));
  // en la simulación el canto va de 16 m (recogido) a 1 (abierto) desde el eje; el pie está a 16,5
  const llega = e.mul(7.5).add(8), del = TSL.atan(float(HONDO).div(llega.max(0.05))), ang = mix(float(1.98), del, g.x), abre = e.mul(0.5).add(0.5);
  const F = TSL.cross(I.xyz, U.xyz), onda = sin(uT.mul(1.7).add(g.y.mul(0.12)).add(g.x.mul(3))).mul(0.25).mul(smoothstep(30, 60, g.y));
  m.positionNode = pie.add(I.xyz.mul(cos(ang).mul(g.y))).add(U.xyz.mul(sin(ang).mul(g.y))).add(F.mul(g.z.mul(mix(float(1.6), float(0.55), abre)).add(onda).add(U.w)));
  const k: V = varying(g.x), h: V = varying(g.y), A: V = varying(abre), capa: V = varying(U.w), va = fract(k.mul(11)), ner = smoothstep(0.32, 0.48, abs(va.sub(0.5))), malla = mx_noise_float(vec3(k.mul(46), h.mul(0.62), capa)), calado = smoothstep(0.05, 0.14, abs(malla)).oneMinus(), hoja = max(ner, calado).toVar(), borde = smoothstep(0.955, 0.985, k), punta = smoothstep(0.9, 1, h.div(52));
  const contra = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0), 2), rosa = mix(vec3(0.95, 0.2, 0.26), vec3(1, 0.55, 0.3), clamp(h.sub(28).div(24), 0, 1)), c = mix(rosa.mul(0.5), rosa.mul(1.25), hoja).mul(uFogSun.mul(contra.add(0.7)).add(uZen.mul(0.5))).add(rosa.mul(0.16));
  m.colorNode = conAire(c.add(vec3(1, 0.8, 0.35).mul(borde.mul(3.2).add(punta.mul(1.1)))), 0.8); return m;
}

let alga: THREE.MeshBasicNodeMaterial | null = null, rayo: THREE.MeshBasicNodeMaterial | null = null;
/** Algas y peces, un solo material. aB: metros sobre el pie, fase, clase (0 tallo, 1 hoja, 2 pez) y ancho de la hoja de 0 a 1; aO: rumbo del pez y largo de su viaje. */
function materialAlga() {
  if (alga) return alga; const m = (alga = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); m.name = 'algas'; m.fog = false;
  const B: V = attribute('aB', 'vec4'), O: V = attribute('aO', 'vec4'), pez = step(1.5, B.z), viaje = fract(uT.mul(0.035).add(B.y)).sub(0.5), h = B.x.div(100), hoja0 = step(0.5, B.z).mul(pez.oneMinus());
  const mece = sin(uT.mul(0.55).add(B.y.mul(TAU)).sub(h.mul(1.4))).mul(h.mul(h)).mul(1.9).toVar(), ola = sin(uT.mul(1.3).add(B.y.mul(40)).add(B.x.mul(0.09)).sub(B.w.mul(3))).mul(B.w).mul(hoja0).mul(1.8);
  m.positionNode = positionGeometry.add(vec3(mece, ola, mece.mul(0.6)).mul(pez.oneMinus())).add(O.xyz.mul(viaje.mul(O.w)).add(vec3(0, sin(uT.mul(1.1).add(B.y.mul(50))).mul(2.5), 0)).mul(pez));
  const C: V = varying(B), n: V = varying(attribute('normal', 'vec3')), dir = normalize(positionWorld.sub(cameraPosition)), contra = pow(max(dot(dir, uSun), 0), 3), luz = clamp(dot(n, uSun).mul(0.5).add(0.5), 0, 1), ve = mx_noise_float(vec3(C.x.mul(0.35), C.w.mul(5), C.y.mul(30))).mul(0.5).add(0.5), alto = smoothstep(20, 190, C.x);
  const tallo = mix(vec3(0.1, 0.13, 0.07), vec3(0.42, 0.3, 0.1), alto).mul(ve.mul(0.6).add(0.6)), hoja = mix(vec3(0.07, 0.15, 0.06), vec3(0.5, 0.36, 0.1), clamp(alto.mul(0.55).add(ve.mul(0.5)).add(fract(C.y.mul(13)).mul(0.4)).sub(0.3), 0, 1)).mul(C.w.mul(0.5).add(0.6)), pc = mix(vec3(1.6, 0.75, 0.25), vec3(0.35, 1.5, 1.35), step(0.5, fract(C.y.mul(7))));
  const amb = uZen.mul(0.7).add(uFogCol.mul(0.6)), c = mix(tallo, hoja, step(0.5, C.z)), vivo = c.mul(amb.add(uFogSun.mul(luz.mul(0.9).add(contra.mul(step(0.5, C.z)).mul(1.8)))));
  m.colorNode = conAire(mix(vivo, pc, step(1.5, C.z)), 0.9); return m;
}
/** Haces de luz entre los tallos: sumados, sin escribir fondo. */
function materialRayo() {
  if (rayo) return rayo; const m = (rayo = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.name = 'haces'; m.fog = false;
  const u: V = varying(attribute('aU', 'vec3')), d = length(positionWorld.sub(cameraPosition)), borde = pow(sin(clamp(u.x, 0, 1).mul(Math.PI)), 2), late = sin(uT.mul(0.4).add(u.z.mul(TAU))).mul(0.25).add(0.75);
  m.colorNode = uFogSun.mul(borde.mul(sin(clamp(u.y, 0, 1).mul(Math.PI))).mul(late).mul(smoothstep(25, 110, d)).mul(0.26)); return m;
}
/** El bosque: tallos de doscientos metros a los lados de la pista, antes de la caracola y después. Ningún pie a menos de 50 m de ninguna calzada. */
function bosque(t: Parameters<Propio>[0], a: number, b: number) {
  const { lv } = t, cu = t.env.cu, R = mulberry(1207), o = new Float64Array(12), pista: P3[] = [], sale: { m: THREE.Mesh; s0: number; s1: number }[] = [], geos: THREE.BufferGeometry[] = [], en = (p: number, q: number) => p + (q - p) * R();
  for (let s = 0; s <= lv.length + 300; s += 10) { cu.at(Math.min(s, lv.length), 0, 0, o); pista.push(v3(o[0]!, o[1]!, o[2]!).addScaledVector(v3(o[9]!, o[10]!, o[11]!), Math.max(0, s - lv.length))); }
  const alza = pista.map((p, i) => p.y + (i * 10 <= lv.length ? piso(lv, i * 10) : 0));
  const libre = (x: number, z: number, r: number) => pista.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 > r * r), CH = 560;
  /** Una hoja no puede cruzarse entre la nave y la isla que viene: fuera las que asoman cerca de la calzada, de cuarenta y cinco metros por debajo a veinticinco por encima. */
  const estorba = (x: number, y: number, z: number) => pista.some((p, i) => { const q = (p.x - x) ** 2 + (p.z - z) ** 2, h = y - alza[i]!; return q < 62 * 62 && h > -45 && h < 25 || q < 24 * 24; });
  const RY: number[] = [], RU: number[] = [], RI: number[] = [], sol = v3().copy((uSun as V).value);
  for (let c0 = 60; c0 < lv.length; c0 += CH) {
    const p: number[] = [], n: number[] = [], B: number[] = [], O: number[] = [], I: number[] = [], v = (x: number, y: number, z: number, nx: number, ny: number, nz: number, h: number, f: number, k: number, w: number, d = [0, 0, 0, 0]) => { p.push(x, y, z); n.push(nx, ny, nz); B.push(h, f, k, w); O.push(...d); return p.length / 3 - 1; };
    for (let s = c0; s < Math.min(c0 + CH, lv.length); s += 13) for (const d of [-1, 1]) {
      const hueco = d < 0 && s > ROTA.s0 - 60 && s < ROTA.s1 + 160; if (s > a - 330 && s < b + 120 && !hueco) continue; const lejos = R(); if (lejos < 0.45 && R() < 0.4) continue; cu.at(s, d * ((hueco ? 125 : 66) + lejos * lejos * 190), piso(lv, s), o); const x = o[0]!, y0 = o[1]! - 95, z = o[2]!; if (!libre(x, z, hueco ? 110 : 60)) continue;
      const alto = en(170, 270), r = en(1.5, 2.9), f = R(), g = en(0, TAU), NS = 18, F: number[][] = [];
      for (let j = 0; j <= NS; j++) { const h = (j / NS) * alto, rr = r * (1 - 0.75 * j / NS), cx = x + Math.sin(h * 0.022 + g) * 3, cz = z + Math.cos(h * 0.018 + g) * 3, fila: number[] = []; for (let k = 0; k <= 6; k++) { const an = (k / 6) * TAU; fila.push(v(cx + Math.cos(an) * rr, y0 + h, cz + Math.sin(an) * rr, Math.cos(an), 0, Math.sin(an), h, f, 0, k / 6)); } F.push(fila); }
      for (let j = 1; j <= NS; j++) for (let k = 1; k <= 6; k++) { const q = [F[j - 1]![k - 1]!, F[j - 1]![k]!, F[j]![k]!, F[j]![k - 1]!] as const; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
      for (let q = 0; q < 26; q++) { const h = mz(35, alto, (q + R() * 0.6) / 26), an = q * 2.4 + g, L = en(18, 34), W = en(1.8, 3.4), cx = x + Math.sin(h * 0.022 + g) * 3, cz = z + Math.cos(h * 0.018 + g) * 3, dx = Math.cos(an), dz = Math.sin(an); if (estorba(cx + dx * L, y0 + h, cz + dz * L) || estorba(cx + dx * L * 0.5, y0 + h, cz + dz * L * 0.5)) continue; let e: [number, number] | null = null; for (let j = 0; j <= 5; j++) { const w = j / 5, an2 = W * Math.sin(Math.PI * Math.min(1, w * 0.9 + 0.08)), y = y0 + h + L * (0.5 * w - 1.05 * w * w), k = (g: number) => v(cx + dx * L * w - dz * an2 * g, y + g * 0.5, cz + dz * L * w + dx * an2 * g, -dx * 0.4, 0.9, -dz * 0.4, h, f, 1, w), A = [k(-1), k(1)] as [number, number]; if (e) I.push(e[0], e[1], A[1], e[0], A[1], A[0]); e = A; } }
    }
    // bancos de peces voladores: diminutos y siempre por encima de la nave
    for (let q = 0; q < 5; q++) { const s = c0 + en(0, CH); if (s > a - 200 && s < b + 60 || s > lv.length - 60) continue; cu.at(s, en(-45, 45), piso(lv, s) + en(17, 42), o); const an = en(0, TAU), dx = Math.cos(an), dz = Math.sin(an), f = R(), D = [dx, 0, dz, en(180, 320)]; for (let j = 0; j < 34; j++) { const x = o[0]! + en(-13, 13), y = o[1]! + en(-4, 4), z = o[2]! + en(-13, 13), T = en(0.7, 1.3), P = (u: number, h: number, w: number) => v(x + dx * u * T - dz * w * T, y + h * T, z + dz * u * T + dx * w * T, 0, 1, 0, 0, f, 2, 0, D), m0 = P(1, 0, 0), m1 = P(-0.9, 0, 0), up = P(0, 0.35, 0), l = P(-0.3, 0.3, 1.3), r = P(-0.3, 0.3, -1.3); I.push(m0, up, m1, m0, l, m1, m0, r, m1); } }
    if (!I.length) continue; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); G.setAttribute('aO', new THREE.Float32BufferAttribute(O, 4)); G.setIndex(I); geos.push(G); const m = new THREE.Mesh(G, materialAlga()); m.name = 'algas'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.lejos = true; t.root.add(m); sale.push({ m, s0: c0, s1: c0 + CH });
  }
  for (let s = 180; s < lv.length - 100; s += 62) { if (s > a - 300 && s < b + 160) continue; const d = R() < 0.5 ? -1 : 1; cu.at(s, d * en(34, 95), piso(lv, s) - 45, o); const W = en(7, 17), L = en(170, 260), f = R(), base = RY.length / 3, S = v3().copy(sol).setY(Math.max(0.55, sol.y)).normalize(); for (let j = 0; j <= 4; j++) for (let k = 0; k <= 4; k++) { const w = (k / 4 - 0.5) * W; RY.push(o[0]! + o[3]! * w + S.x * L * (j / 4), o[1]! + S.y * L * (j / 4), o[2]! + o[5]! * w + S.z * L * (j / 4)); RU.push(k / 4, j / 4, f); } for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { const q = base + j * 5 + k; RI.push(q, q + 1, q + 6, q, q + 6, q + 5); } }
  { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(RY, 3)); G.setAttribute('aU', new THREE.Float32BufferAttribute(RU, 3)); G.setIndex(RI); geos.push(G); const m = new THREE.Mesh(G, materialRayo()); m.name = 'haces'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.lejos = true; t.root.add(m); }
  return { geos, mueve: (s: number) => { for (const k of sale) k.m.visible = s > k.s0 - 1300 && s < k.s1 + 120; } };
}

const monta: Propio = (t, q) => {
  const { lv } = t, cu = t.env.cu, [a, b] = tramo(lv), o = new Float64Array(12), N = 84;
  interface Aro { s: number; c: P3; r: P3; u: P3; f: P3; R: number }
  const aro = (s: number): Aro => { const z = ss(0, 1, 0) + Math.max(0, Math.min(1, (s - a) / (b - a))), Ra = radio(z), y = piso(lv, s); cu.at(s, 0, y, o, true); const r = v3(o[3], o[4], o[5]), u = v3(o[6], o[7], o[8]); return { s, c: v3(o[0], o[1], o[2]).addScaledVector(u, Ra * 0.3), r, u, f: v3(o[9], o[10], o[11]), R: Ra }; };
  const en = (k: Aro, an: number, d: number) => k.c.clone().addScaledVector(k.r, Math.cos(an) * d).addScaledVector(k.u, Math.sin(an) * d), P = v3();
  uBoca.value.set(a, b - a); const mat = materialNacar(), dentro: { m: THREE.Mesh; s0: number; s1: number }[] = [], propias: THREE.BufferGeometry[] = [];
  const pon = (M: Malla, mt: THREE.Material, n: string) => { const g = M.geo(), m = new THREE.Mesh(g, mt); m.name = n; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; m.userData.lejos = true; propias.push(g); t.root.add(m); return m; };
  // --- por dentro: pared con costillas de crecimiento y un tabique cada compás y pico, en cuatro trozos
  const CADA = 80, nT = Math.floor((b - a - 90) / CADA);
  for (let k = 0; k < 4; k++) {
    const M = new Malla(), s0 = mz(a, b, k / 4), s1 = mz(a, b, (k + 1) / 4), filas: number[][] = [];
    const aire = new Set<number>(), sM = (ROTA.s0 + ROTA.s1) / 2, pared = (s: number, an: number) => { const A = aro(s), bul = fbm(Math.cos(an) * 1.4 + 3, Math.sin(an) * 1.4, A.s * 0.012, 3) * 7, cerca = Math.min(1, Math.abs(((A.s - a - 60) / CADA + 0.5) % 1 - 0.5) * 6); P.set(0, 0, 0).addScaledVector(A.r, -Math.cos(an)).addScaledVector(A.u, -Math.sin(an)); return { A, p: en(A, an, A.R + bul - 3), ao: 0.55 + 0.45 * cerca }; };
    for (let j = 0, n = Math.round((s1 - s0) / 8); j <= n; j++) { const s = mz(s0, s1, j / n), fila: number[] = []; for (let i = 0; i <= N; i++) { const an = (i / N) * TAU, q = rota(s, an), f = q < 1 ? 1 / Math.max(q, 0.05) : 1, W = pared(sM + (s - sM) * f, ROTA.an + (an - ROTA.an) * f), v = M.v(W.p, P, [W.A.s, i / N, W.ao, 0]); if (q < 1) aire.add(v); fila.push(v); } filas.push(fila); }
    M.tela(filas); for (let q = 0; q < M.i.length; q += 3) if (aire.has(M.i[q]!) && aire.has(M.i[q + 1]!) && aire.has(M.i[q + 2]!)) { M.i.splice(q, 3); q -= 3; }
    if (sM >= s0 && sM < s1) { const F: number[][] = [], K = 120; for (const [gr, ao] of [[-3, 0.5], [0, 1], [5, 1], [8, 0.8]] as const) { const fila: number[] = []; for (let h = 0; h <= K; h++) { const g = (h / K) * TAU, x = Math.cos(g), y = Math.sin(g), e = 1 / rota(sM + x * (ROTA.s1 - ROTA.s0) / 2, ROTA.an + y * ROTA.d), W = pared(sM + (x * e * (ROTA.s1 - ROTA.s0)) / 2, ROTA.an + y * e * ROTA.d); W.p.addScaledVector(P, -gr); fila.push(M.v(W.p, P.clone().addScaledVector(W.A.f, -x * 1.5), [W.A.s, h / K, ao, 2])); } F.push(fila); } M.tela(F); } // el grueso de la concha en el corte
    for (let i = 0; i < nT; i++) { const s = a + 60 + i * CADA; if (s < s0 || s >= s1 || s > ROTA.s0 && s < ROTA.s1) continue; const A = aro(s), F: number[][] = [], C: number[][] = [], y0 = -A.R * 0.3;
      for (let j = 0; j <= 9; j++) { const z = j / 9, fila: number[] = []; for (let h = 0; h <= N; h++) { const an = (h / N) * TAU, hx = Math.cos(an) * VANO.w, hy = Math.max(VANO.suelo, VANO.y + Math.sin(an) * VANO.h) + y0, e = Math.pow(z, 0.85), W = A.R + 5, x = mz(hx, Math.cos(an) * W, e), y = mz(hy, Math.sin(an) * W, e), fondo = -Math.sin(z * Math.PI * 0.5) * A.R * 0.34; P.copy(A.f).multiplyScalar(-1).addScaledVector(A.r, -Math.cos(an) * 0.7 * z).addScaledVector(A.u, -Math.sin(an) * 0.7 * z).normalize(); fila.push(M.v(A.c.clone().addScaledVector(A.r, x).addScaledVector(A.u, y).addScaledVector(A.f, fondo), P, [A.s + z * 40, h / N, 1 - z * 0.72, 2])); } F.push(fila); }
      M.tela(F); for (let j = 0; j <= 4; j++) { const g = (j / 4) * TAU, fila: number[] = []; for (let h = 0; h <= N; h++) { const an = (h / N) * TAU, rr = 0.55, ex = Math.cos(g) * rr, x = Math.cos(an) * (VANO.w + ex), y = Math.max(VANO.suelo, VANO.y + Math.sin(an) * (VANO.h + ex)) + y0; fila.push(M.v(A.c.clone().addScaledVector(A.r, x).addScaledVector(A.u, y).addScaledVector(A.f, Math.sin(g) * rr - 0.3), A.f, [i * 9, h / N, 1, 3])); } C.push(fila); } M.tela(C); }
    dentro.push({ m: pon(M, mat, 'nacar'), s0, s1 });
  }
  // --- por fuera
  const X = new Malla(), aros: Aro[] = []; for (let s = a - 40; s <= b; s += 10) aros.push(aro(s)); const centro = (() => { const c = v3(); let n = 0; for (const k of aros) if (k.s > a + 350) { c.add(k.c); n++; } return c.multiplyScalar(1 / n); })();
  const dentroDe = (p: P3) => aros.some((k) => k.s > a - 20 && p.distanceToSquared(k.c) < (k.R * 0.99) ** 2);
  /** Barre un tubo por una fila de aros, con varices, púas en el hombro y las normales por las caras. */
  const barre = (L: Aro[], gordo: (i: number) => number, quita: boolean, pua: (i: number) => number) => { const a0 = X.p.length / 3, F: number[][] = [], C: P3[] = []; L.forEach((k, i) => { const fila: number[] = []; for (let h = 0; h <= N; h++) { const an = (h / N) * TAU, var_ = Math.pow(Math.max(0, Math.sin(k.s * 0.078)), 6) * 0.09, d = k.R * (1 + var_ + fbm(Math.cos(an) * 2 + 9, Math.sin(an) * 2, k.s * 0.01, 3) * 0.05 + 0.022 * Math.cos(an * 14) + 0.03 * Math.sin(k.s * 0.32)) + gordo(i) + pua(i) * Math.pow(Math.max(0, Math.cos(an - 0.75)), 40) * k.R; fila.push(X.v(en(k, an, d), k.u, [k.s, h / N, 0.72 + 0.28 * Math.sin(an) + var_ * 2, 1])); C.push(k.c); } F.push(fila); }); X.tela(F, quita ? (v) => dentroDe(P.fromArray(X.p, v * 3)) : undefined); const T2 = v3(); X.alisa(a0, X.p.length / 3, (v) => T2.fromArray(X.p, v * 3).sub(C[v - a0]!)); };
  barre(aros.filter((k) => k.s >= a), () => 6, false, (i) => (i % 8 === 4 ? 0.42 * (1 - i / 170) : 0));
  // el labio de la boca se abre como una trompeta y vuelve hacia fuera
  { const A = aro(a), F: number[][] = [], n0 = X.p.length / 3, C: P3[] = []; for (let j = 0; j <= 14; j++) { const z = j / 14, fila: number[] = []; for (let h = 0; h <= N; h++) { const an = (h / N) * TAU, ond = 1 + 0.07 * Math.sin(an * 9) * z + 0.1 * Math.max(0, Math.sin(an)) * z, d = (A.R - 2 + Math.pow(z, 1.7) * 74 * ond), at = -Math.sin(z * 2.35) * 62; fila.push(X.v(en(A, an, d).addScaledVector(A.f, at), A.f, [a - z * 90, h / N, 0.85, 0])); C.push(A.c.clone().addScaledVector(A.f, -160)); } F.push(fila); } X.tela(F); const T2 = v3(); X.alisa(n0, X.p.length / 3, (v) => C[v - n0]!.clone().sub(T2.fromArray(X.p, v * 3))); }
  // la espira: tres vueltas y media que suben cada vez más finas desde el cuerpo
  { const K = aro(a + 330), r0 = Math.hypot(K.c.x - centro.x, K.c.z - centro.z), a0 = Math.atan2(K.c.z - centro.z, K.c.x - centro.x), giro = (() => { const Q = aro(a + 430), d = Math.atan2(Q.c.z - centro.z, Q.c.x - centro.x) - a0; return Math.sign(Math.atan2(Math.sin(d), Math.cos(d))); })(), L: Aro[] = []; let y = K.c.y + 30; const n = 250;
    for (let i = 0; i <= n; i++) { const z = i / n, v = z * 3.7, e = Math.pow(0.5, v), Ra = mz(96, 138, ss(0, 0.12, z)) * Math.pow(0.55, v) * (1 - z * 0.35) + 2, d = r0 * Math.pow(0.56, v) * (1 - z * z), an = a0 + giro * v * TAU, c = v3(centro.x + Math.cos(an) * d, y, centro.z + Math.sin(an) * d); y += Ra * 0.041 * ss(-0.05, 0.12, z); const r = v3(Math.cos(an), 0, Math.sin(an)); L.push({ s: i * 9 * (0.4 + e * 0.6), c, r, u: v3(0, 1, 0), f: v3(-Math.sin(an) * giro, 0, Math.cos(an) * giro), R: Ra }); }
    barre(L, () => 0, true, (i) => (i % 9 === 4 ? 0.5 : 0)); }
  const cascara = pon(X, mat, 'caracola');
  // --- la flor: dos capas de varillas por abanico, todas en un dibujo
  { const p: number[] = [], pi: number[] = [], me: number[] = [], al: number[] = [], ix: number[] = []; for (const w of lv.blocks) { if (!w.propio || !w.motion) continue; const d = w.x0 > 0 ? 1 : -1, s = (w.s0 + w.s1) / 2, y = w.y0 - w.th; cu.at(s, d * 16.5, y - HONDO, o, true); for (const [capa, largo, atras] of [[0, 52, 0], [1.3, 45, 0.02]] as const) { const NK = 66, NR = 12, base = p.length / 3; for (let j = 0; j <= NR; j++) for (let k = 0; k <= NK; k++) { const u = k / NK, L = largo * (1 - 0.1 * Math.pow(Math.abs((u * 11) % 1 - 0.5) * 2, 3)) * (0.86 + 0.14 * Math.sin(Math.min(1, u * 1.4 + 0.2) * Math.PI)); p.push(u * (1 - atras), mz(3, L, j / NR), (Math.abs((u * 11) % 1 - 0.5) * 2 - 0.5) * (0.4 + (j / NR) * 0.8)); pi.push(o[0]!, o[1]!, o[2]!); me.push(-d * o[3]!, -d * o[4]!, -d * o[5]!, w.motion.phase + (d > 0 ? 0.5 : 0)); al.push(o[6]!, o[7]!, o[8]!, capa); }
      for (let j = 0; j < NR; j++) for (let k = 0; k < NK; k++) { const v = base + j * (NK + 1) + k; ix.push(v, v + 1, v + NK + 2, v, v + NK + 2, v + NK + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aPie', new THREE.Float32BufferAttribute(pi, 3)); g.setAttribute('aMed', new THREE.Float32BufferAttribute(me, 4)); g.setAttribute('aAlt', new THREE.Float32BufferAttribute(al, 4)); g.setIndex(ix); propias.push(g); const m = new THREE.Mesh(g, materialFlor(lv.bpm)); m.name = 'abanicos'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.lejos = true; t.root.add(m); }
  const algas = bosque(t, a, b); propias.push(...algas.geos);
  return { mueve: (s) => { algas.mueve(s); uT.value = q.estado()?.t ?? 0; for (const k of dentro) k.m.visible = s > a - 900 && s < k.s1 + 160; cascara.visible = s < a + 60 || s > b - 40; }, tira: () => { for (const g of propias) g.dispose(); } };
};
export default monta;
