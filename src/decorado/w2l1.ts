// El mar helado de «Escarcha»: oleaje congelado que sigue a la pista, la ballena que nada por debajo y al final salta, y el rompehielos que se cruza por dentro.
// Todo depende del metro de la nave; solo la placa que sube lee cuándo se pisó, como la simulación.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { fbm, mulberry, ridge } from '../render/geo.ts';
import { hielo as cala, normalHielo } from '../render/hielo.ts';
import { beam, box, prep, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts'; import { MOVIL } from '../render/movil.ts'; import { nMalla } from '../render/luz-movil.ts';
import { blockOffset } from '../sim/sim.ts';
import { PLACA } from '../levels/nuevos/w2l1.ts';
import { Agua } from './w2l1-agua.ts';
import { Ballena, CAE, COLA, HUNDE, NACE, SALE, SOPLO, TOCA } from './w2l1-ballena.ts'; import { materialMojado, uMoja } from './w2l1-mojado.ts'; import { Rotura } from './w2l1-rotura.ts'; import { carga, colgado, osamenta, pielHueso, tragado } from './w2l1-rincones.ts';
const { abs, attribute, cameraPosition, clamp, dot, exp, float, length, max, mix, mx_noise_float, normalize, normalWorld, output, positionWorld, pow, sin, smoothstep, sqrt, time, uv, varying, vec2, vec3, vec4, Fn } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mz = (a: number, b: number, t: number) => a + (b - a) * t;
const LIBRE = 4;

/** Metros que mandan, sacados del propio mapa. */
export function hitos(lv: Level) { const de = (n: string) => lv.sections.find((q) => q.name === n)!.s, rampa = lv.blocks.find((b) => b.role === 'floor' && b.y1 > b.y0 + 5)!; return { ola1: de('Ola helada') + 60, ola2: de('Ola grande') + 60, bahia: de('La bahía') + 330, placa: de('La placa'), proa: de('Por la brecha') + 170, popa: rampa.s1 - 34, mar: rampa.s1 + 360, salto: de('El último hielo') + 340, ult: de('El último hielo'), meta: de('Meta') }; }
const piso = (lv: Level, s: number) => { let y = 1e9; for (const b of lv.blocks) if (b.role === 'floor' && !b.propio && !b.lvl && b.s0 <= s + 45 && b.s1 >= s - 45) y = Math.min(y, b.y0); return y > 1e8 ? 0 : y; };

const uBal = shared(new THREE.Vector4(0, 0, 1, 0)), uBalK = shared(new THREE.Vector2(0, 0)); // sitio y rumbo de la ballena; coletazo y cuánto se ve
const conAire = (c: V, k = 0.7): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.8)), exp(l.mul(uFogD).mul(k).negate()).oneMinus().mul(0.95)); };
/** La ballena vista desde arriba en un punto del mapa: cuánto hay de cuerpo, el resplandor del agua alrededor y su lomo (−1 a 1 de lado a lado; metros hacia el morro). */
function silueta(w: V) {
  const q = w.sub(uBal.xy).div(1.4), a: V = dot(q, uBal.zw).toVar(), c0: V = q.x.mul(uBal.w).sub(q.y.mul(uBal.z)), c: V = c0.add(sin(a.mul(0.035).add(uBalK.x)).mul(smoothstep(30, -80, a)).mul(5)).toVar(), t: V = clamp(float(72).sub(a).div(144), 0, 1), k: V = abs(c).toVar();
  const gordo: V = pow(t.mul(3.2).min(1), 0.5).mul(smoothstep(1.02, 0.2, t)).mul(17).add(1.6).toVar(), cuerpo = smoothstep(gordo.add(3), gordo.sub(1), k).mul(smoothstep(80, 72, abs(a)));
  const al = a.sub(22).add(k.mul(0.75)), aleta = smoothstep(8, 4, abs(al)).mul(smoothstep(46, 40, k)), co = a.add(74).add(k.mul(0.5)), cola = smoothstep(7, 4, abs(co)).mul(smoothstep(30, 25, k));
  return { som: max(cuerpo, max(aleta, cola)).mul(uBalK.y), halo: smoothstep(130, 20, length(vec2(a.mul(0.62), c))).mul(uBalK.y), lado: c.div(gordo), a };
}
/** Lo que hay bajo el hielo, mar o pista: agua en penumbra y, si pasa por ahí, la ballena, a la profundidad que toca para que resbale respecto a las grietas al avanzar. */
const hondura = (hondo: number): V => { const d: V = normalize(positionWorld.sub(cameraPosition)).xz.div(1.31).toVar(), w: V = positionWorld.xz.add(d.div(sqrt(max(dot(d, d).oneMinus(), 0.2))).mul(hondo)).toVar(); return w; };
const debajo = (hondo: number, k = 1, w0?: V) => (): V => {
  const w: V = w0 ?? hondura(hondo), { som, halo, lado, a } = silueta(w);
  const luz = mx_noise_float(vec3(w.mul(0.07), 3)).mul(0.5).add(0.6), agua = mix(vec3(0.1, 0.24, 0.3).mul(luz), vec3(1.3, 2.7, 1.25).mul(k), halo.mul(halo).mul(0.8)), lomo = smoothstep(0.16, 0.02, abs(lado)).mul(0.5).add(smoothstep(0.55, 1, abs(lado)).mul(0.9)), pinta = smoothstep(0.15, 0.5, mx_noise_float(vec3(w.mul(0.16), a.mul(0.02))));
  return mix(agua, vec3(0.01, 0.04, 0.05).add(vec3(0.16, 0.42, 0.36).mul(k).mul(lomo.add(pinta.mul(0.3)))), som.mul(0.97));
};
export const sitio: Sitio = {
  sin: ['vistas', 'mega', 'siembra'],
  look: { ring: '', bajoHielo: debajo(20, 1.6), sun: [0.72, 0.17, -0.68], sunCol: 0xffa060, sunI: 9, skyGain: 0.42, envGain: 0.34, zenith: 0x1c4a86, fog: 0x7fa6cc, fogSun: 0xffb482, fogD: 0.00055, fogH: 0.004, fogBase: -40, weather: 'snow', acts: [{ at: 0 }, { at: 0.5, sunI: 10.5, fogD: 0.0007 }, { at: 1, sunI: 15, fogSun: 0xffd09a, fogD: 0.00045 }] },
};
let hielo: THREE.MeshStandardNodeMaterial | null = null, cercano: THREE.MeshStandardNodeMaterial | null = null, manto: THREE.MeshStandardNodeMaterial | null = null;
/** Un solo hielo para todo. aD: distancia a la pista, agua abierta, delgadez (deja pasar el sol; en el mar, nieve que lo tapa) y clase (0 mar, 1 pieza). */
function materialHielo() {
  if (hielo) return hielo; const m = (hielo = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide })); m.name = 'mar helado'; m.fog = false;
  const D: V = varying(attribute('aD', 'vec4')), P: V = positionWorld, w: V = P.xz, mar = D.w.oneMinus();
  const g: V = mx_noise_float(vec3(w.mul(0.012), 0.5)).toVar(), d1: V = mx_noise_float(P.mul(vec3(0.05, 0.02, 0.05))).toVar(), d2: V = mx_noise_float(P.mul(0.31)).toVar();
  const veta = (v: V, a: number): V => smoothstep(float(a), float(0), abs(v)), gr = veta(d1.add(d2.mul(0.09)), 0.02).mul(0.9).add(veta(d2.add(g.mul(0.4)), 0.03).mul(0.35)).toVar();
  const { som: som0, halo: halo0 } = silueta(w), som: V = som0.mul(mar).toVar(), halo: V = halo0.mul(mar);
  const nieve: V = smoothstep(0.12, 0.42, g.add(d1.mul(0.5)).add(smoothstep(45, 190, D.x).mul(0.6))).mul(mix(float(1), smoothstep(0.35, 0.75, normalWorld.y), D.w)).mul(halo.mul(0.95).oneMinus()).toVar();
  const hondo = mix(vec3(0.018, 0.13, 0.2), vec3(0.09, 0.4, 0.5), smoothstep(-0.5, 0.6, g.add(d1.mul(0.7)))).mul(mix(float(1), float(1.5), D.w)), claro: V = mix(hondo, vec3(0.12, 0.72, 0.74), halo.mul(0.85)).toVar(), limpio = mix(claro, vec3(0.62, 0.82, 0.9), gr.mul(0.7)), conSom = mix(limpio, vec3(0.002, 0.012, 0.022), som.mul(0.97));
  const placas = smoothstep(0.02, 0.1, mx_noise_float(vec3(w.mul(0.045), 7)).add(d2.mul(0.12)).sub(0.12)), agua = D.y.mul(placas.mul(0.9).oneMinus()).toVar();
  const col = mix(mix(conSom, vec3(0.74, 0.82, 0.9), nieve), vec3(0.006, 0.02, 0.03), agua);
  m.colorNode = col; m.roughnessNode = mix(mix(float(0.12).add(gr.mul(0.3)), float(0.85), nieve), float(0.06), agua); m.metalnessNode = float(0);
  const v = normalize(P.sub(cameraPosition)), contra = pow(max(dot(v, uSun), 0), 3), fino = D.z.mul(contra.mul(1.3).add(0.35));
  m.emissiveNode = claro.mul(uZen.mul(1.6).add(uFogCol.mul(0.5))).mul(nieve.oneMinus()).mul(agua.oneMinus()).mul(som.mul(0.95).oneMinus()).add(vec3(0.16, 0.62, 0.72).mul(fino)).add(uFogSun.mul(fino).mul(0.35));
  m.outputNode = Fn(() => vec4(conAire(output.rgb), 1))(); return m;
}
/** El hielo de cerca, con grietas y burbujas por dentro: el mar junto a la pista, los bloques y las placas. Quiere uv en metros. */
function materialCerca() {
  if (cercano) return cercano; const m = (cercano = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide })); m.name = 'hielo de cerca'; m.fog = false;
  const D: V = varying(attribute('aD', 'vec4')), P: V = positionWorld, w: V = P.xz, mar: V = D.w.oneMinus().toVar(), g: V = mx_noise_float(vec3(w.mul(0.012), 0.5)).toVar(), d2: V = mx_noise_float(P.mul(0.31)).toVar(), halo: V = silueta(w).halo.mul(mar).toVar(), wr: V = hondura(16), ab = debajo(16, 1, wr), tapa: V = silueta(wr).som.mul(mar).mul(0.72).oneMinus().toVar();
  const I = cala({ u: uv(), hondo: 2, escala: 2.4, pasos: 5, cortes: 2, rayas: mix(float(0.7), float(0.45), mar), burbujas: 0.8, escarcha: halo.mul(0.9).oneMinus().mul(0.75), polvo: mar.mul(halo.mul(0.8).oneMinus()).mul(0.6), fondo: (p: V) => mix(vec3(0.35, 0.6, 0.62).mul(D.z.add(0.5)), ab(), mar) });
  const nieve: V = smoothstep(0.1, 0.36, g.add(d2.mul(0.16)).add(smoothstep(60, 200, D.x).mul(0.5)).add(D.w.mul(0.12))).mul(mix(float(1), smoothstep(0.45, 0.8, (MOVIL ? nMalla : normalWorld).y), D.w)).mul(halo.mul(0.95).oneMinus()).max(D.z.mul(mar)).toVar();
  // la estela: agua batida, azul claro y con espuma, el doble de clara que la pista
  const t: V = time.mul(0.12), o1: V = mx_noise_float(vec3(w.mul(0.42), t.mul(2.2))).toVar(), o2: V = mx_noise_float(vec3(w.mul(0.42).add(37), t.mul(2.2))).toVar(), hilo = smoothstep(0.17, 0.02, abs(mx_noise_float(vec3(w.mul(0.16).add(vec2(o1, o2).mul(0.35)), t)))), esp: V = hilo.mul(0.75).add(smoothstep(0.1, 0.7, o1.add(mx_noise_float(vec3(w.mul(1.5), t.mul(3))).mul(0.7))).mul(0.5)).min(1).toVar(), batida: V = mix(vec3(0.05, 0.23, 0.38), vec3(0.72, 0.86, 0.96), esp);
  const placas = smoothstep(0.02, 0.1, mx_noise_float(vec3(w.mul(0.045), 7)).add(d2.mul(0.12)).sub(0.12)), agua: V = D.y.mul(placas.mul(0.9).oneMinus()).toVar(), limpio: V = nieve.oneMinus().mul(agua.oneMinus()).toVar();
  m.colorNode = mix(mix(I.col.mul(tapa), vec3(0.78, 0.85, 0.93).mul(d2.mul(0.08).add(1)), nieve), batida, agua); m.roughnessNode = clamp(mix(mix(I.rough, float(0.85), nieve), esp.mul(0.5).add(0.16), agua), 0.035, 1); m.metalnessNode = float(0); m.normalNode = normalHielo(I.nxy.mul(limpio).add(vec2(o1, o2).mul(agua).mul(0.3)), uv());
  const v = normalize(P.sub(cameraPosition)), fino = D.z.mul(pow(max(dot(v, uSun), 0), 3).mul(1.3).add(0.35)).mul(D.w);
  m.emissiveNode = I.em.mul(tapa).mul(uZen.mul(1.3).add(uFogCol.mul(0.55)).add(uFogSun.mul(0.12))).mul(limpio).add(vec3(0.16, 0.62, 0.72).mul(fino).add(uFogSun.mul(fino).mul(0.35)).mul(I.claro.mul(0.6).oneMinus()).mul(limpio.mul(0.75).add(0.25))).add(batida.mul(uFogCol).mul(0.16).mul(agua));
  m.outputNode = Fn(() => vec4(conAire(output.rgb), 1))(); return m;
}
/** La nieve caída en la calzada: azul en la sombra de las ondas y con chispas. */
function materialNieve() {
  if (manto) return manto; const m = (manto = new THREE.MeshStandardNodeMaterial()); m.name = 'nieve de la calzada'; m.fog = false;
  const u: V = uv(), D: V = varying(attribute('aD', 'vec4')), on: V = mx_noise_float(vec3(u.mul(vec2(0.9, 0.22)), 4)).toVar(), lej: V = length(positionWorld.sub(cameraPosition)).toVar(), gr: V = mx_noise_float(u.mul(7)).mul(smoothstep(30, 8, lej)).toVar(), ch = smoothstep(0.62, 0.8, mx_noise_float(u.mul(23))).mul(smoothstep(45, 8, lej));
  m.colorNode = mix(vec3(0.6, 0.73, 0.9), vec3(0.9, 0.93, 0.97), smoothstep(-0.45, 0.4, on.add(gr.mul(0.25)))).mul(D.x.mul(0.25).add(0.75)); m.roughnessNode = float(0.82).sub(ch.mul(0.6)); m.metalnessNode = float(0); m.emissiveNode = vec3(0.05, 0.1, 0.17).mul(D.x).add(uFogSun.mul(ch).mul(0.5));
  m.outputNode = Fn(() => vec4(conAire(output.rgb), 1))(); return m;
}
const suelto = (n: string, m: THREE.MeshStandardNodeMaterial | THREE.MeshBasicNodeMaterial) => { m.name = n; m.fog = false; m.side = THREE.DoubleSide; m.outputNode = Fn(() => vec4(conAire(output.rgb), output.a))(); return m; };
let canto: THREE.Material | null = null, franja: THREE.Material | null = null, chorreo: THREE.Material | null = null;
const materialCanto = () => (canto ??= suelto('canto', Object.assign(new THREE.MeshStandardNodeMaterial({ color: 0xf2f7ff, roughness: 0.85, metalness: 0 }), { emissiveNode: vec3(0.3, 0.36, 0.42) })));
const materialFranja = () => (franja ??= suelto('franja', new THREE.MeshStandardNodeMaterial({ color: 0x4f93ad, roughness: 0.4, metalness: 0 })));
let hueso: THREE.MeshStandardNodeMaterial | null = null; const materialHueso = () => (hueso ??= suelto('hueso', pielHueso(new THREE.MeshStandardNodeMaterial())) as THREE.MeshStandardNodeMaterial);
/** Agua a chorros: hilos que bajan y se deshacen. aD.x, de 0 arriba a 1 abajo. */
const materialChorro = () => (chorreo ??= suelto('chorreo', (() => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), u: V = uv(), D: V = varying(attribute('aD', 'vec4')), h: V = mx_noise_float(vec3(u.x.mul(1.7), u.y.mul(0.22).add(time.mul(3)), 1)).add(mx_noise_float(vec3(u.x.mul(5), u.y.mul(0.5).add(time.mul(5)), 2)).mul(0.5)); m.colorNode = vec3(0.7, 0.85, 0.95); m.opacityNode = smoothstep(-0.15, 0.55, h).mul(D.x.oneMinus()).mul(0.85); return m; })()));
class Malla {
  p: number[] = []; d: number[] = []; i: number[] = []; u: number[] = [];
  v(p: P3, d: [number, number, number, number], u = 0, w = 0) { this.p.push(p.x, p.y, p.z); this.d.push(...d); this.u.push(u, w); return this.p.length / 3 - 1; }
  tela(F: number[][]) { for (let j = 1; j < F.length; j++) for (let k = 1; k < F[j]!.length; k++) { const A = F[j - 1]!, B = F[j]!; this.i.push(A[k - 1]!, A[k]!, B[k]!, A[k - 1]!, B[k]!, B[k - 1]!); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(this.d, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
  /** Bloque de hielo roto, con las esquinas movidas. */
  bloque(w: number, h: number, l: number, M: THREE.Matrix4, r: () => number, fino = 0.25) { const E = [-1, 1].flatMap((y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => v3(x! * w * (0.32 + r() * 0.3), y * h * (0.42 + r() * 0.16), z! * l * (0.32 + r() * 0.3)).applyMatrix4(M))); for (const c of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) { const O = E[c[0]!]!, U = E[c[1]!]!.clone().sub(O).normalize(), W = E[c[3]!]!.clone().sub(O), n = U.clone().cross(W).normalize(), Q = n.clone().cross(U), a0 = r() * 90, b0 = r() * 90, q = c.map((k) => { const e = E[k]!.clone().sub(O); return this.v(E[k]!, [30, 0, k > 3 ? fino : 0.05, 1], a0 + e.dot(U), b0 + e.dot(Q)); }); this.i.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!); } }
}

const monta: Propio = (t, q) => {
  const { lv } = t, cu = t.env.cu as Curve, H = hitos(lv), o = new Float64Array(12), r = mulberry(2101), mio: THREE.BufferGeometry[] = [], mat = materialHielo(), matC = materialCerca();
  const pon = (g: THREE.BufferGeometry, mt: THREE.Material, n: string, M?: THREE.Matrix4) => { mio.push(g); const m = new THREE.Mesh(g, mt); m.name = n; m.matrixAutoUpdate = false; if (M) m.matrix.copy(M); m.castShadow = false; m.receiveShadow = true; m.userData.lejos = true; t.root.add(m); return m; };
  /** Marco a plomo en un metro de la pista: −z hacia delante. */
  const marco = (s: number, x = 0, y = 0) => { cu.at(s, 0, piso(lv, s), o, true); const F = v3(o[9], 0, o[11]).normalize(), D = v3(-F.z, 0, F.x); return new THREE.Matrix4().makeBasis(D, v3(0, 1, 0), F.clone().negate()).setPosition(o[0]! + D.x * x, o[1]! + y, o[2]! + D.z * x); };
  // --- alto del mar: el de la pista, con aire debajo; bajo el barco y el salto, llano
  const M0: { x: number; z: number; y: number; s: number }[] = [], nivel = (() => { cu.at(H.placa + 20, 0, piso(lv, H.placa - 60), o); return o[1]! - LIBRE; })();
  for (let s = -160; s < lv.length + 500; s += 20) { cu.at(s, 0, piso(lv, Math.max(0, Math.min(lv.length, s))), o); M0.push({ x: o[0]!, z: o[2]!, s, y: s > H.placa && s < H.mar ? nivel : o[1]! - LIBRE }); }
  const alto = (x: number, z: number): [number, number, number] => { let a = 0, w = 0, d = 1e18, s = 0; for (const k of M0) { const e = (k.x - x) ** 2 + (k.z - z) ** 2; if (e < d) { d = e; s = k.s; } const f = 1 / (e + 160) ** 1.6; a += k.y * f; w += f; } d = Math.sqrt(d); const lejos = sm(26, 90, d); return [a / w + lejos * (fbm(x * 0.011, 3, z * 0.011, 3) * 9 + Math.pow(Math.max(0, ridge(x * 0.016, 1, z * 0.016, 3)), 2) * 11 * sm(40, 160, d)), d, s]; };
  { // rejilla gruesa hasta el horizonte y, cerca de la pista, cada casilla partida en ocho
    const G = 72, x0 = Math.floor((Math.min(...M0.map((k) => k.x)) - 2600) / G) * G, x1 = Math.max(...M0.map((k) => k.x)) + 2600, z0 = Math.floor((Math.min(...M0.map((k) => k.z)) - 2600) / G) * G, z1 = Math.max(...M0.map((k) => k.z)) + 2600, cerca = new Map<number, Malla>(), L = new Malla(), V = new Map<string, number>();
    const casilla = (M: Malla, key: string, mapa: Map<string, number>, x: number, z: number) => { let v = mapa.get(key); if (v === undefined) { const [y, d, s] = alto(x, z), ag = s > H.proa + 40 && s < H.ult + 20 ? sm(74, 46, d + fbm(x * 0.03, 0, z * 0.03, 2) * 30) * sm(H.ult + 20, H.ult - 60, s) : 0, nv = sm(H.ult - 50, H.ult + 10, s) * sm(H.meta - 10, H.meta - 60, s) * sm(84, 60, d + fbm(x * 0.03, 4, z * 0.03, 2) * 16); v = M.v(v3(x, y, z), [d, ag, nv, 0], x, z); mapa.set(key, v); } return v; }, mapas = new Map<number, Map<string, number>>();
    for (let x = x0; x < x1; x += G) for (let z = z0; z < z1; z += G) { let d = 1e18, s = 0; for (const k of M0) { const e = (k.x - x - G / 2) ** 2 + (k.z - z - G / 2) ** 2; if (e < d) { d = e; s = k.s; } } const f = d < 230 * 230 ? 8 : 1, g = G / f, id = f > 1 ? Math.floor(s / 700) : -9; let M = L, Q = V; if (f > 1) { M = cerca.get(id) ?? new Malla(); cerca.set(id, M); Q = mapas.get(id) ?? new Map(); mapas.set(id, Q); }
      for (let i = 0; i < f; i++) for (let j = 0; j < f; j++) { const c = (a: number, b: number) => casilla(M, x + (i + a) * g + ',' + (z + (j + b) * g), Q, x + (i + a) * g, z + (j + b) * g), A = c(0, 0), B = c(1, 0), C = c(1, 1), D = c(0, 1); M.i.push(A, D, C, A, C, B); } }
    pon(L.geo(), mat, 'mar lejos'); for (const [id, M] of cerca) { const m = pon(M.geo(), matC, 'mar ' + id); t.vis.push({ m, s0: id * 700 - 60, s1: id * 700 + 760 }); }
  }
  // --- olas congeladas: se sube por el lomo; a los lados, el labio queda colgado
  for (const [s, h0] of [[H.ola1, 38], [H.ola2, 74]] as const) { const M = new Malla(), C = marco(s), y0 = -LIBRE; for (const d of [-1, 1]) { const F: number[][] = []; for (let i = 0; i <= 34; i++) { const u = i / 34, x = d * mz(25, 330, u), h = h0 * (0.55 + 0.45 * sm(0, 0.25, u)) * sm(1, 0.55, u) * (1 + fbm(u * 5, d, s, 2) * 0.35) + 1, z0 = fbm(u * 3, s, d, 2) * 26, fila: number[] = [];
      for (const [a, b, fino] of [[-2.6, -0.1, 0], [-1.7, 0.18, 0], [-1, 0.5, 0.1], [-0.5, 0.82, 0.3], [-0.1, 0.98, 0.7], [0.25, 1, 1], [0.55, 0.9, 1], [0.76, 0.7, 1], [0.8, 0.58, 1], [0.66, 0.66, 0.9], [0.4, 0.74, 0.7], [0.12, 0.66, 0.5], [0, 0.45, 0.3], [0.1, 0.22, 0.15], [0.4, 0.05, 0.05], [0.9, -0.1, 0]] as const) fila.push(M.v(v3(x + fbm(a * 3, u * 14, s, 2) * h * 0.1, y0 + b * h, a * h * 0.8 + z0).applyMatrix4(C), [30 + Math.abs(x) * 0.2, 0, fino, 1], x, fila.length * h * 0.16)); F.push(fila); } M.tela(F); } pon(M.geo(), matC, 'ola helada'); }
  // --- témpanos: el de la bahía, que se rodea, y los del horizonte
  const libre = (x: number, z: number, R: number) => M0.every((k) => (k.x - x) ** 2 + (k.z - z) ** 2 > (R + 45) ** 2), berg = (M: Malla, x: number, z: number, R: number, A: number, seed: number, caras = R > 90 ? 13 : 7) => { const g = new THREE.IcosahedronGeometry(1, caras), p = g.attributes.position!, y = alto(x, z)[0], mapa = new Map<string, number>(), I: number[] = []; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), key = a.toFixed(4) + b.toFixed(4) + c.toFixed(4); let v = mapa.get(key); if (v === undefined) { const n = 1 + fbm(a * 1.6 + seed, b * 1.2, c * 1.6, 4) * 0.5 + ridge(a * 2.4 + seed, b * 0.8, c * 2.4, 4) * 0.22, tajo = Math.round((a * 0.6 + c * 0.8) * 3 + seed) % 2 ? 0.86 : 1; v = M.v(v3(x + a * R * n, y + Math.max(-0.15, b) * A * n * tajo, z + c * R * n), [60, 0, Math.max(0, b) * 0.4, 1], Math.abs(Math.atan2(c, a)) * R, b * A); mapa.set(key, v); } I.push(v); } for (let i = 0; i < I.length; i += 3) if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > -0.16) M.i.push(I[i]!, I[i + 1]!, I[i + 2]!); g.dispose(); }; // la media bola de debajo del mar no se ve
  { const M = new Malla(), C = marco(H.bahia, 222), p = v3().setFromMatrixPosition(C); berg(M, p.x, p.z, 112, 210, 3, 24); pon(M.geo(), matC, 'témpano'); const L = new Malla(); for (let i = 0, n = 0; i < 400 && n < 34; i++) { const k = M0[Math.floor(r() * M0.length)]!, a = r() * 6.28, D = mz(150, 1500, r()), R = mz(26, 120, r() * r()), x = k.x + Math.cos(a) * D, z = k.z + Math.sin(a) * D; if (!libre(x, z, R * 1.5)) continue; n++; berg(L, x, z, R, R * mz(0.7, 1.9, r()), i); } pon(L.geo(), matC, 'témpanos'); }

  // --- el rompehielos: el casco mira a la nave; z crece hacia la proa. El suelo de dentro es y = 0
  const med = (H.proa + H.popa) / 2, LZ = (H.popa - H.proa) / 2, C = marco(med), agua = nivel - C.elements[13]!, L: Pieza[] = [], put = (slot: string, g: THREE.BufferGeometry, tint: number, panel = 0, tile = 9) => L.push({ slot, g: prep(g, r()), tint, panel, tile }), CUB = 36;
  const ancho = (z: number, y: number) => { const u = (LZ - z) / 170, f = Math.pow(Math.max(0, Math.min(1, u)), 0.55), fl = mz(0.62, 1.08, sm(agua, CUB, y)); return (38 + 18 * f) * (u < 1 ? mz(fl, 1, f * 0.6) : mz(0.86, 1, sm(agua, agua + 25, y))); }, tajamar = (y: number) => LZ + mz(-60, 34, sm(agua - 8, CUB + 10, y)); // la proa se inclina hacia fuera, como la de verdad
  const casco = (dentro: number) => { for (const d of [-1, 1]) { const ny = 20, n0 = 56, nz = n0 + 12, // las doce últimas columnas redondean la proa: así la brecha deja borde
         g: number[] = [], id: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) { const y = mz(agua - 8, CUB + sm(LZ - 200, LZ, mz(-LZ, LZ, Math.min(1, i / n0))) * 6, j / ny), u = Math.pow(Math.min(1, i / n0), 0.8), z1 = tajamar(y) - 34, z = mz(-LZ, z1, u), a = (Math.max(0, i - n0) / 12) * Math.PI * 0.5; g.push(d * Math.max(0, (ancho(mz(-LZ, LZ, u), y) - dentro) * Math.cos(a)), y, z + (34 - dentro) * Math.sin(a)); }
      const hueco = (x: number, y: number, z: number) => z > LZ - 150 && Math.abs(x) < 25 + fbm(y * 0.13, d * 3, 3, 2) * 9 && y > -30 + Math.abs(x) * 0.3 + fbm(x * 0.09, d, 0, 2) * 6 && y < 24 + fbm(x * 0.09, d + 9, 0, 2) * 9;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nz; i++) { const a = j * (nz + 1) + i, P = [a, a + 1, a + nz + 2, a + nz + 1], c = [0, 1, 2].map((e) => P.reduce((n, k) => n + g[k * 3 + e]!, 0) / 4); if (hueco(c[0]!, c[1]!, c[2]!)) continue; (d > 0) !== !!dentro ? id.push(P[0]!, P[2]!, P[1]!, P[0]!, P[3]!, P[2]!) : id.push(P[0]!, P[1]!, P[2]!, P[0]!, P[2]!, P[3]!); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.length / 3 * 2), 2)); G.setIndex(id); put(dentro ? 'metal_plate' : 'metal_painted', G, dentro ? 0x6c7a84 : 0xc8371c, 9); } };
  casco(0); casco(1.6);
  put('metal_plate', box(108, 1.6, 2 * LZ - 150, v3(0, CUB, -75)), 0x5c6a72, 12); put('metal_plate', box(84, 1.6, 90, v3(0, CUB, LZ - 105)), 0x5c6a72, 12); put('metal_plate', box(108, 1.6, 2 * LZ - 120, v3(0, -15, -60)), 0x3c464c, 10); // cubierta y sentina
  for (let z = -LZ + 8, i = 0; z < LZ - 90; z += 26, i++) { for (const d of [-1, 1]) { put('rust', box(2.2, CUB + 14, 2.6, v3(d * 44, CUB / 2 - 8, z)), 0x8a5236); put('rust', beam(v3(d * 43, CUB - 15, z), v3(d * 26, CUB - 2, z), 1.8), 0x8a5236); L.push({ slot: i % 2 ? 'fuego' : 'glow2', g: prep(box(0.6, 0.6, 9, v3(d * 41.6, 13, z + 13)), r()) }); } put('rust', box(90, 2.4, 2.6, v3(0, CUB - 2, z)), 0x8a5236); L.push({ slot: 'fuego', g: prep(box(16, 0.5, 1, v3(0, CUB - 3.6, z)), r()) });
    if (i % 2) for (const d of [-1, 1]) { put('steel', new THREE.CylinderGeometry(5, 5.6, 22, 14).translate(d * 33, -3, z + 13), 0x7d8c94, 0, 6); put('brass', new THREE.CylinderGeometry(5.8, 5.8, 1.4, 14).translate(d * 33, 8.4, z + 13), 0xc89a50, 0, 5); } }
  { const z0 = LZ - 190; for (const [w, h, l, y, z] of [[92, 18, 120, 0, 0], [78, 16, 96, 18, 4], [64, 15, 74, 34, 8], [104, 10, 26, 49, 26]] as const) put('metal_painted', box(w, h, l, v3(0, CUB + y + h / 2, z0 + z)), 0xe8e4da, 5); for (const d of [-1, 1]) { put('metal_painted', new THREE.CylinderGeometry(10, 12, 50, 18).translate(d * 24, CUB + 70, z0 - 22), 0xc8371c, 6); put('metal_painted', new THREE.CylinderGeometry(10.4, 10.4, 9, 18).translate(d * 24, CUB + 92, z0 - 22), 0x1c2226); }
    put('steel', beam(v3(0, CUB + 59, z0 + 26), v3(0, CUB + 124, z0 + 20), 2.4), 0xd8dcdc); put('steel', box(36, 1.4, 1.4, v3(0, CUB + 104, z0 + 21)), 0xd8dcdc); L.push({ slot: 'glow', g: prep(box(2, 2, 2, v3(0, CUB + 125, z0 + 20)), 0.4) }); for (let i = 0; i < 10; i++) L.push({ slot: 'fuego', g: prep(box(7, 3.6, 0.6, v3(-45 + i * 10, CUB + 54, z0 + 39.4)), 0.2) });
    for (const z of [LZ - 320, LZ - 430]) { put('metal_painted', box(8, 14, 8, v3(0, CUB + 7, z)), 0xe0a020, 4); put('metal_painted', beam(v3(0, CUB + 14, z), v3(24, CUB + 52, z + 34), 2.6), 0xe0a020); } }
  carga(put, L as any, LZ, CUB);
  const bultos = [-0.62, -0.3, 0.02, 0.32].map((k, i) => { const g = t.gigante(colgado(i) as any, C, { poda: false, sombra: false })!; g.name = 'bulto colgado'; return { g, x: i % 2 ? 25 : -25, z: k * LZ, f: 0.7 + i * 0.09 }; });
  { const M = new Malla(), F = (x: number, z: number, w: number) => { const G: number[][] = []; for (let j = 0; j <= 8; j++) G.push(Array.from({ length: 5 }, (_, i) => { const a = (i / 4 - 0.5) * w * (1 + j * 0.05); return M.v(v3(x + a, CUB - 1 - j * 6.1, z + Math.sin(i * 1.7) * 0.5).applyMatrix4(C), [j / 11, 0, 0, 1], a + x, -j * 6.1); })); M.tela(G); }; for (let i = 0; i < 12; i++) F((i % 2 ? 1 : -1) * (22 + r() * 6), mz(-LZ + 30, LZ - 120, (i + r() * 0.6) / 12), 3 + r() * 4); pon(M.geo(), materialChorro(), 'goteras de la bodega'); } // entra agua por la cubierta rajada
  { const m = pon(osamenta(marco, 3098, 3288), materialHueso(), 'osamenta'); m.castShadow = true; t.vis.push({ m, s0: 1900, s1: 3340 }); }
  { const B = marco(H.placa - 40); B.elements[13] = nivel; const b = t.gigante(tragado() as any, B, { poda: false, sombra: false })!; b.name = 'lo que se tragó el hielo'; }
  const barco = t.gigante(L, C, { poda: false, sombra: false })!; barco.name = 'rompehielos';
  // el hielo amontonado contra la proa, a los lados de la cuesta
  { const M = new Malla(); for (let i = 0; i < 150; i++) { const d = i % 2 ? 1 : -1, s = mz(H.placa + 285, H.proa + 60, r()), x = d * (24 + r() * r() * 90), e = mz(8, 30, r() * r()), k = sm(H.placa + 270, H.proa + 30, s), top = mz(nivel, C.elements[13]! - 14, k) - Math.abs(Math.abs(x) - 24) * 0.45 * k; const A = marco(s), y = Math.max(nivel - 1, top); A.setPosition(A.elements[12]! + A.elements[0]! * x, y, A.elements[14]! + A.elements[2]! * x); M.bloque(e, e * 0.35, e * mz(0.8, 1.4, r()), A.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.3) * 1.3, r() * 6, d * -r() * 0.9))), r, 0.6); } pon(M.geo(), matC, 'hielo de proa'); }
  // placas que se levantan con la pista, una a cada lado, y se vuelcan hacia fuera
  const alas = [-1, 1].map((d) => { const M = new Malla(); for (let i = 0; i < 9; i++) M.bloque(9, 6, 40, new THREE.Matrix4().makeTranslation(d * 21, -4, 150 - i * 36), r, 0.7); return { m: pon(M.geo(), matC, 'ala'), d }; }), base = marco(H.placa + 150); { const y = nivel + LIBRE; base.elements[13] = y; }
  // dos paredes fijas a los lados: con ellas al lado se ve que lo que sube es la placa. De la altura del final, con una franja oscura cada tres metros
  for (const d of [-1, 1]) { const M = new Malla(), N = new Malla(), n = 68, L0 = 340, al = PLACA.dy + LIBRE, B = marco(H.placa - 40); B.elements[13] = nivel; const cara = (z: number, h: number) => 29 + fbm(z * 0.045, h * 0.1, d * 7, 3) * 3 + h * 0.03, F: number[][] = [];
    for (let i = 0; i <= n; i++) { const z = (i / n) * L0, top = al * sm(-8, 26, z) * sm(L0 + 8, L0 - 30, z) + fbm(z * 0.08, 2, d, 2) * 1.4, fila: number[] = []; for (let j = 0; j <= 7; j++) { const h = mz(-2, top, j / 7); fila.push(M.v(v3(d * cara(z, h), h, -z).applyMatrix4(B), [30, 0, 0.12 + j * 0.05, 1], z, h)); } for (const [x, h] of [[37, top + 0.6], [44, top * 0.6], [50, -2]] as const) fila.push(M.v(v3(d * (x + fbm(z * 0.05, x, d, 2) * 3), h, -z).applyMatrix4(B), [30, 0, 0.1, 1], z, h + x)); F.push(fila); } M.tela(F); pon(M.geo(), matC, 'pared de hielo');
    for (let h = 2; h < al - 1; h += 3) { const G: number[][] = []; for (let i = 6; i <= n - 7; i++) { const z = (i / n) * L0; const gr = 0.12 + 0.75 * sm(-0.25, 0.4, fbm(z * 0.035, h * 3, d, 2)); G.push([0, gr].map((e) => N.v(v3(d * (cara(z, h + e) - 0.14), h + e + fbm(z * 0.05, h, d, 3) * 1.7, -z).applyMatrix4(B), [30, 0, 0, 1], z, e))); } N.tela(G); } pon(N.geo(), materialFranja(), 'franjas'); }
  // y el agua que chorrea de la placa por la cara de cada hueco
  const chorrea = (() => { const M = new Malla(); for (const b of lv.blocks) { if (b.trigger?.type !== 'losa' || b.s0 < H.placa + 40 || b.s0 > H.placa + 300 || lv.blocks.some((c) => c.trigger?.type === 'losa' && c.s1 === b.s0)) continue; const A = marco(b.s0 - 0.3), inv = base.clone().invert().multiply(A); inv.elements[13] = 0; const F: number[][] = []; for (let j = 0; j <= 6; j++) F.push(Array.from({ length: 7 }, (_, i) => { const x = mz(b.x0 + 0.3, b.x1 - 0.3, i / 6), h = -1.3 - j * 3.4; return M.v(v3(x, h, Math.sin(j / 6) * 3).applyMatrix4(inv), [j / 6, 0, 0, 1], x, h); })); M.tela(F); } return pon(M.geo(), materialChorro(), 'agua de la placa'); })();
  // el canto de la pista: medio metro largo de nieve prieta a plomo en todo borde, para que el suelo se despegue del mar
  { const M = new Malla(), fijo = lv.blocks.filter((b) => b.role === 'floor' && !b.propio && !b.trigger && !b.motion), hay = (s: number, x: number, y: number) => fijo.some((c) => c.s0 <= s && c.s1 >= s && c.x0 <= x && c.x1 >= x && Math.abs(c.y0 + ((c.y1 - c.y0) * (s - c.s0)) / (c.s1 - c.s0) - y) < 0.4), P = (s: number, x: number, y: number) => { cu.at(s, x, y, o); return M.v(v3(o[0], o[1], o[2]), [0, 0, 0, 1], x, s); }, tira = (s0: number, xa: number, ya: number, s1: number, xb: number, yb: number) => { const a = P(s0, xa, ya - 0.04), b = P(s1, xb, yb - 0.04), c = P(s1, xb, yb - 0.64), d = P(s0, xa, ya - 0.64); M.i.push(a, b, c, a, c, d); };
    for (const b of fijo) { const y = (s: number) => b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / (b.s1 - b.s0); for (const [s, e] of [[b.s0, -0.5], [b.s1, 0.5]] as const) for (let x = b.x0; x < b.x1 - 0.1; x += 3) { const x1 = Math.min(b.x1, x + 3); if (!hay(s + e, (x + x1) / 2, y(s))) tira(s + e * 0.16, x, y(s), s + e * 0.16, x1, y(s)); }
      for (const [x, e] of [[b.x0, -0.5], [b.x1, 0.5]] as const) for (let s = b.s0; s < b.s1 - 0.1; s += 10) { const s1 = Math.min(b.s1, s + 10), m = (s + s1) / 2; if (!hay(m, x + e, y(m))) tira(s, x + e * 0.5, y(s), s1, x + e * 0.5, y(s1)); } }
    pon(M.geo(), materialCanto(), 'canto'); }
  // --- témpanos bajo lo que se inclina o va a la deriva: el hielo sobresale por los lados y se mueve con su suelo
  const flota = lv.blocks.filter((b) => b.role === 'floor' && !b.propio && (b.motion || (b.y1 > b.y0 && b.y1 < b.y0 + 5))).map((b) => { const M = new Malla(), l = b.s1 - b.s0, a = b.x1 - b.x0, m0 = (b.s0 + b.s1) / 2; cu.at(m0, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 - b.th, o, true); const X = v3(o[3], o[4], o[5]), Y = v3(o[6], o[7], o[8]), Z = v3(o[9], o[10], o[11]).negate(), B0 = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o[0]!, o[1]!, o[2]!).multiply(new THREE.Matrix4().makeRotationX(Math.atan2(b.y1 - b.y0, l)));
    for (let z = -l / 2 + 9; z < l / 2 - 4; z += 15) M.bloque((a + 9) * mz(0.95, 1.2, r()), 5, 19, B0.clone().multiply(new THREE.Matrix4().makeTranslation(mz(-1.5, 1.5, r()), -2.75, z)), r, 0.7); const m = pon(M.geo(), matC, 'témpano a la deriva'); t.vis.push({ m, s0: b.s0 - 900, s1: b.s1 + 80 }); return { b, m, X, Y }; });
  // --- la nieve de la calzada, en lo tranquilo: una capa fina que deja libres los raíles y los finales
  for (const n of ['Primera luz', 'Ola helada', 'Silencio', 'Meta']) { const i = lv.sections.findIndex((q) => q.name === n), de = lv.sections[i]!.s, a = lv.sections[i + 1]?.s ?? lv.length, M = new Malla();
    for (const b of lv.blocks) { if (b.role !== 'floor' || b.surf !== 'normal' || b.motion || b.trigger || b.propio || b.firme || b.y1 !== b.y0 || b.s0 < de - 1 || b.s0 >= a) continue; const nz = Math.max(4, Math.ceil((b.s1 - b.s0) / 3)), nx = Math.ceil((b.x1 - b.x0) / 1.5), F: number[][] = [];
      for (let j = 0; j <= nz; j++) { const fila: number[] = []; for (let k = 0; k <= nx; k++) { const s = mz(b.s0 + 1.2, b.s1 - 1.2, j / nz), e = 1.1 + (fbm(s * 0.13, b.x0, 1, 2) + 0.5) * 0.9, x = mz(b.x0 + e, b.x1 - e, k / nx), borde = j === 0 || j === nz || k === 0 || k === nx, h = borde ? -0.04 : 0.05 + 0.09 * (0.5 + fbm(x * 0.35, 5, s * 0.09, 2)) + 0.12 * sm(3.4, 1.6, Math.min(x - b.x0, b.x1 - x)); cu.at(s, x, b.y0 + h, o); fila.push(M.v(v3(o[0], o[1], o[2]), [borde ? 0 : 1, 0, 0, 0], x, s)); } F.push(fila); } M.tela(F); }
    if (M.i.length) { const m = pon(M.geo(), materialNieve(), 'nieve ' + n); t.vis.push({ m, s0: de - 700, s1: a + 60 }); } }
  // --- la calzada que moja la ballena: del golpe a la meta, por encima de la nieve donde la hay
  { const M = new Malla(), a = H.salto + 20; for (const b of lv.blocks) { if (b.role !== 'floor' || b.motion || b.trigger || b.propio || b.y1 !== b.y0 || b.s1 < a + 10 || b.s0 > H.salto + 520) continue; const i0 = Math.max(a, b.s0 + 2), i1 = b.s1 - 2, nz = Math.max(3, Math.ceil((i1 - i0) / 5)), nx = Math.max(2, Math.ceil((b.x1 - b.x0) / 3)), F: number[][] = [];
    for (let j = 0; j <= nz; j++) F.push(Array.from({ length: nx + 1 }, (_, k) => { const s = mz(i0, i1, j / nz), x = mz(b.x0 + 1.2, b.x1 - 1.2, k / nx); cu.at(s, x, b.y0 + (b.s0 >= H.meta - 1 ? 0.3 : 0.05), o); return M.v(v3(o[0], o[1], o[2]), [j === 0 || j === nz || k === 0 || k === nx ? 0 : 1, 0, 0, 0], x, s); })); M.tela(F); }
    const m = pon(M.geo(), materialMojado(), 'calzada mojada'); m.renderOrder = 2; t.vis.push({ m, s0: H.salto - 60, s1: H.salto + 600 }); }
  // --- el momento: la ballena sale por detrás, pasa por encima chorreando y cae delante
  const recta = marco(H.salto), aplomo = (m: number, x: number, out: P3) => { cu.at(m, 0, piso(lv, Math.min(m, lv.length - 60)), o, true); return out.set(o[0]! + recta.elements[0]! * x, o[1]!, o[2]! + recta.elements[2]! * x); };
  const bal = new Ballena(H.salto, aplomo); t.root.add(bal.malla);
  const rota = new Rotura(H.salto, aplomo, (x, z) => alto(x, z)[0], q), chorros = new Agua(H.salto, bal, aplomo, (x, z) => alto(x, z)[0]); t.root.add(chorros.malla, rota.malla, rota.nube.mesh);
  q.remate({ at: H.salto, dentro: 245, voz: 'agua', cristal: 'escarcha', cuanto: 0.8, aviso: 330, sombra: 0.95, dentroLuz: 0.52, luz: 0.6 });

  // --- lo que hace la ballena por debajo: metro, cuánto va por delante, a qué lado y cuánto se ve
  const NADA = [[0, -170, 30, 0], [150, 60, 62, 1], [400, 95, -50, 1], [470, 60, 8, 1], [600, 52, -6, 1], [700, 90, 10, 1], [900, 140, 62, 1], [1300, 170, 70, 1], [1700, 150, -70, 1], [2200, 130, 64, 1], [2700, 190, -70, 1], [2950, 330, 0, 0], [4700, 235, -100, 0], [4800, 175, -90, 1], [4960, 118, -78, 1], [5040, 90, -30, 1], [5090, 52, 0, 1], [5180, 46, 0, 1], [5255, 226, -64, 1], [5320, 236, -66, 0], [5530, 200, -60, 0]] as const;
  const nada = (s: number) => { let i = 0; while (i < NADA.length - 2 && NADA[i + 1]![0] <= s) i++; const a = NADA[i]!, b = NADA[i + 1]!, k = sm(a[0], b[0], s); return [mz(a[1], b[1], k), mz(a[2], b[2], k), mz(a[3], b[3], k)] as const; }, B = v3(), B2 = v3();
  let antes = -1, ram = 0; const giro = new THREE.Euler(); const T4 = new THREE.Matrix4(), R4 = new THREE.Matrix4(), AZUL = new THREE.Color(0.75, 0.88, 1), id0 = lv.blocks.find((b) => b.trigger?.type === 'losa')!.id, donde = v3();
  const chorro = (p: P3, n: number, v: number, size: number) => q.polvo.P.emit({ p, n, v: v3(0, v, 0), vel: v * 0.8, spread: 12, color: AZUL, alpha: 0.4, size, life: 1.6, grav: 16, drag: 0.7 });
  let colg: THREE.InstancedMesh[] | null = null; // los carámbanos de los cantos, en tramos de 700 m: a más de 300 no llegan al píxel y eran 200 mil triángulos
  return {
    mueve: (s, seg, cam) => {
      if (!colg) { let raiz: THREE.Object3D = t.root; while (raiz.parent) raiz = raiz.parent; colg = (raiz.getObjectByName('carambanos')?.children ?? []) as THREE.InstancedMesh[]; }
      for (const m of colg) { const e = m.boundingSphere; if (e) m.visible = e.center.distanceTo(cam) < e.radius + 450; }
      const pasa = (m: number) => antes >= 0 && antes < m && s >= m && s - antes < 60, st = q.estado();
      { const [d, x, ve] = nada(s), m = s + d; cu.at(m, x, 0, o); B.set(o[0]!, 0, o[2]!); const x2 = nada(s + 8)[1]; cu.at(m + 8, x2, 0, o); B2.set(o[0]!, 0, o[2]!).sub(B).normalize(); uBal.value.set(B.x, B.z, B2.x, B2.z); uBalK.value.set(s * 0.02 + seg * 1.6, ve); }
      // el barco embiste: atrás y adelante mientras se ve venir, y el golpe que levanta la placa
      const golpe = sm(H.placa - 40, H.placa + 90, s), vaiven = Math.max(0, Math.sin((H.placa - s) * 0.011)) * 34 * sm(H.placa, H.placa - 200, s), atras = mz(46, 0, golpe) + vaiven - 0; ram = mz(0.035, 0, golpe) * Math.cos(s * 0.02);
      barco.visible = s > 1500 && s < 5600; barco.matrix.copy(C).multiply(T4.makeTranslation(0, 0, -atras)).multiply(R4.makeRotationX(ram)); barco.matrixWorldNeedsUpdate = true;
      let k = s > H.placa + 380 ? 1 : 0; for (const m of st?.marks ?? []) if (m[0] === id0) k = sm(0, 1, (st!.t - m[1]) / PLACA.dur); for (const a of alas) { a.m.matrix.copy(base).multiply(T4.makeTranslation(0, k * PLACA.dy * 0.92, 0)).multiply(R4.makeRotationZ(-a.d * k * 0.06)); a.m.matrixWorldNeedsUpdate = true; } chorrea.matrix.copy(base).multiply(T4.makeTranslation(0, k * PLACA.dy, 0)); chorrea.matrixWorldNeedsUpdate = true; chorrea.visible = s > H.placa - 500 && s < H.placa + 340;
      for (const b of bultos) { b.g.visible = barco.visible; const a = Math.sin(seg * b.f + b.z) * 0.13 + ram * 2, e = Math.cos(seg * b.f * 0.8 + b.z) * 0.07; b.g.matrix.copy(barco.matrix).multiply(T4.makeTranslation(b.x, CUB - 3, b.z)).multiply(R4.makeRotationFromEuler(giro.set(e, b.z, a))); b.g.matrixWorldNeedsUpdate = true; }
      uMoja.value.set(sm(-40, 40, s - H.salto) * (1 - 0.85 * sm(330, 540, s - H.salto)), seg % 600); bal.mueve(s, seg); rota.mueve(s, seg, cam); chorros.mueve(s, seg); if (antes >= 0) q.tiembla(Math.exp(-(((s - H.salto - 5) / 45) ** 2)) * Math.max(0, Math.min(8, s - antes)) * 0.035);
      if (pasa(H.placa - 330)) q.suena('bocina', 0, 60); if (pasa(H.placa - 120)) q.suena('grieta', -0.4, 20); if (pasa(H.placa)) { q.suena('rompeHielo', 0, 2); q.suena('crujido', 0, 6); q.suena('ram', 0, 10); q.suena('collapse', 0, 14); q.tiembla(1.5); for (const x of [-40, 0, 40]) chorro(donde.setFromMatrixPosition(marco(H.placa + 300, x, 0)), 120, 22, 2.4); }
      if (pasa(H.proa + 20)) q.suena('machine', 0, 12);
      // se anuncia: un bramido bajo la pista, el hielo que cruje a un lado y a otro y surtidores que se acercan; luego, la caída
      // la primera vez que asoma: resopla lejos, a la izquierda
      if (pasa(H.salto + SOPLO.en)) { q.suena('bramido', -0.5, 40); aplomo(H.salto + SOPLO.m, SOPLO.x, donde); chorro(donde, 200, 36, 2.6); }
      if (pasa(H.salto - 440)) { q.suena('bramido', 0, 26); q.tiembla(0.5); } for (let i = 0; i < 8; i++) { const d = i % 2 ? 1 : -1; if (pasa(H.salto - 400 + i * 46)) { q.suena(i % 3 ? 'grieta' : 'crujido', d * 0.6, 14); q.tiembla(0.25 + i * 0.07); chorro(aplomo(s + 120, d * 31, donde), 90, 20 + i * 2, 2.2); } }
      if (pasa(H.salto + SALE)) { q.suena('rompeHielo', -0.5, 16); q.suena('collapse', -0.5, 20); q.suena('bramido', -0.4, 14); q.tiembla(1.1); aplomo(H.salto + NACE.m, NACE.x, donde); chorro(donde, 320, 38, 3.2); }
      if (pasa(H.salto - 14)) q.suena('bramido', 0, 4);
      { const x = s - H.salto; if (x > SALE + 20 && x < 320) for (let i = Math.floor(antes / 7); i < Math.floor(s / 7) && i < Math.floor(antes / 7) + 8; i++) { bal.gotea(((i * 0.618) % 1) * 0.62 + 0.04, i % 2 ? 1 : -1, donde); q.polvo.P.emit({ p: donde, n: 9, v: v3(0, -6, 0), vel: 5, spread: 7, color: AZUL, alpha: 0.5, size: 1.5, life: 1.5, grav: 22, drag: 0.3 }); if (x > -10 && x < 240) { if (chorros.pie((i * 0.381) % 1, donde)) q.polvo.P.emit({ p: donde, n: 26, v: v3(0, 13, 0), vel: 8, spread: 7, color: AZUL, alpha: 0.4, size: 4.2, life: 1.2, grav: 9, drag: 0.9 }); } } }
      if (pasa(H.salto + COLA)) { q.suena('boom', 0.6, 14); q.suena('rompeHielo', 0.6, 18); q.tiembla(1.3); aplomo(H.salto + HUNDE.m, HUNDE.x, donde); chorro(donde, 300, 34, 3.2); }
      if (pasa(H.salto + TOCA)) { q.suena('boom', 0.6, 16); q.suena('collapse', 0.5, 24); q.tiembla(1.6); aplomo(H.salto + CAE.m, CAE.x, donde); donde.y -= 4; chorro(donde, 420, 46, 3.6); }
      if (st) for (const w of flota) if (w.b.motion && w.m.visible) { const f = blockOffset(lv, st, w.b); w.m.matrix.makeTranslation(w.X.x * f.x + w.Y.x * f.y, w.X.y * f.x + w.Y.y * f.y, w.X.z * f.x + w.Y.z * f.y); w.m.matrixWorldNeedsUpdate = true; }
      antes = s;
    },
    tira: () => { uBalK.value.set(0, 0); bal.tira(); rota.tira(); chorros.tira(); for (const g of mio) g.dispose(); },
  };
};
export default monta;
