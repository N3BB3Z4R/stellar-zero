// La madre de las medusas (w1l3): colosal, cuelga a lo lejos, se te echa encima con los tentáculos por delante y se cierra a tu alrededor; se corre por dentro de ella y, al salir, te pasa por encima entera y se va hacia arriba.
// Es una sola malla que cambia de forma: abierta (campana de casi un kilómetro; al irse, de 300 m) o encogida (tubo de 60 m de ancho y 360 de largo). Todo va por metros de la nave: `x`, desde el golpe. Dentro se queda casi quieta y es la nave la que la recorre: por eso la pared pasa volando.
import * as THREE from 'three/webgpu';
import { MOVIL } from './movil.ts';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import type { Presta } from './propio.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { shared } from './shared.ts';
import { mulberry } from './geo.ts';
const { sqrt, abs, attribute, cameraPosition, cameraViewMatrix, clamp, cos, cross, dot, exp, float, floor, Fn, fract, length, max, mix, modelWorldMatrix, mx_noise_float, normalize, output, positionPrevious, positionWorld, pow, sin, smoothstep, step, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; const TAU = Math.PI * 2;
/** Encogida: largo y radio. Abierta: radio y alto. */
const LN = 360, RN = 31, RA = 480, HA = 410, MENOS = 0.3125;
/** Metros desde el golpe en que se sale por su boca. */
export const FUERA = 322;
// metros desde el golpe: boca por delante de la nave · derecha · arriba · inclinación de la boca (0 hacia delante, 90 hacia abajo, 155 atrás y abajo) · abierta · largo de los flecos
const GUION: [number, number, number, number, number, number, number][] = [
  [-900, 1150, -230, 235, 84, 1, 0.5], [-620, 900, -150, 205, 84, 1, 0.5], [-430, 700, -75, 180, 84, 1, 0.5], [-300, 540, -22, 150, 84, 1, 0.5], [-200, 370, -8, 122, 84, 1, 0.5], [-130, 200, 0, 98, 82, 1, 0.5], [-78, 70, 0, 70, 70, 0.9, 0.5], [-45, 14, 0, 38, 44, 0.55, 0.6], [-16, 4, 0, 13, 17, 0.16, 0.85], [10, 22, 0, 3, 0, 0, 1], [45, 78, 0, 3, 0, 0, 1], [110, 128, 0, 3, 0, 0, 1], [FUERA, -14, 0, 3, 0, 0, 1],
  [362, -105, 0, 8, 0, 0.1, 0.8], [385, -190, 0, 90, 60, 0.6, 0.4], [425, -130, -10, 185, 140, 0.9, 0.3], [490, 130, -60, 182, 146, 1, 0.3], [565, 370, -140, 154, 134, 0.88, 0.35], [720, 600, -250, 138, 120, 1, 0.42], [960, 710, -335, 180, 110, 0.9, 0.5], [1500, 950, -420, 430, 106, 1, 0.7], [2300, 1250, -500, 1000, 105, 1, 1]];
/** Curva sin rebotes que pasa por todos los puntos (Fritsch-Carlson). */
function curva(k: number) {
  const X = GUION.map((q) => q[0]!), Y = GUION.map((q) => q[k]!), n = X.length, d = X.slice(1).map((x, i) => (Y[i + 1]! - Y[i]!) / (x - X[i]!)), m = X.map((_, i) => (i === 0 ? d[0]! : i === n - 1 ? d[n - 2]! : d[i - 1]! * d[i]! <= 0 ? 0 : (2 * d[i - 1]! * d[i]!) / (d[i - 1]! + d[i]!)));
  return (x: number) => { if (x <= X[0]!) return k === 1 ? Y[0]! + X[0]! - x : Y[0]!; if (x >= X[n - 1]!) return Y[n - 1]!; let i = 0; while (x > X[i + 1]!) i++; const h = X[i + 1]! - X[i]!, t = (x - X[i]!) / h, u = 1 - t; return Y[i]! * (1 + 2 * t) * u * u + h * m[i]! * t * u * u + Y[i + 1]! * t * t * (3 - 2 * t) - h * m[i + 1]! * t * t * u; };
}
const [cD, cX, cY, cT, cA, cF] = [1, 2, 3, 4, 5, 6].map(curva) as ((x: number) => number)[];
/** Los tres apretones de dentro: metro en que te cruza cada uno. */
const APRIETA = [105, 190, 275];

/** abierta · largo de los flecos · reloj en compases · latido de la campana abierta */
const uF = shared(new THREE.Vector4(1, 0.5, 0, 0)), uFa = shared(new THREE.Vector4(1, 0.5, 0, 0)), /** metros de cada apretón desde la boca, hacia atrás; y cuánta luz hay dentro */ uA = shared(new THREE.Vector4(-1e4, -1e4, -1e4, 0)), uAa = shared(new THREE.Vector4(-1e4, -1e4, -1e4, 0)), uNave = shared(new THREE.Vector4());
/** Tamaño abierta (1 al venir, 0,31 al irse) · metros a la derecha de la pista · cuánto se apartan de la pista los tentáculos · nada */
const uE = shared(new THREE.Vector4(1, 0, 0, 0));
const anillo = (z: V, A: V) => { const g = (c: V) => { const d = z.negate().sub(c).div(26); return exp(d.mul(d).negate()); }; return g(A.x).add(g(A.y)).add(g(A.z)); };
/** Pliegues de dentro: arrugas de la pared cada 26 m, torcidas para que ninguna sea un aro. De 0 a 1. */
const pliegue = (z: V, a: V): V => pow(sin(z.mul(0.12).add(sin(a.mul(3)).mul(0.9)).add(sin(a.mul(5).add(z.mul(0.03))).mul(0.55))).mul(0.5).add(0.5), 4);
/** Aparta de la pista lo que cuelga: `X` en metros a su derecha, `s` el lado, `h` lo que deja libre. */
const aparta = (X: V, s: V, h: number): V => mix(X, s.mul(X.mul(X).add(h * h).sqrt()), uE.z);
/** Punto de la campana: `t` de 0 en el ápice a 1 en el borde, `a` el ángulo. */
const campana = (t: V, a: V, F: V, A: V): V => {
  const c = t.mul(Math.PI / 2), pt = pow(t.oneMinus(), 5), late = F.w.mul(F.x), zn = t.oneMinus().mul(-LN), za = cos(c).mul(uE.x.mul(-HA)).mul(late.mul(0.12).add(1)), cos16 = cos(a.mul(16)), borde = smoothstep(0.86, 1, t);
  const rn = pow(max(pt.oneMinus(), 0.0001), 0.5).mul(RN).mul(anillo(zn, A).mul(-0.2).add(1)).sub(pliegue(zn, a).mul(F.w.mul(1.5).add(1.7))).add(sin(a.mul(8).add(sin(zn.mul(0.045)).mul(1.5))).mul(0.7)), ra = pow(max(sin(c), 0.0001), 0.86).mul(uE.x.mul(RA)).mul(late.mul(t.mul(t)).mul(-0.13).add(1)).mul(smoothstep(0.9, 1, t).mul(-0.07).add(1)).add(cos16.mul(t).mul(uE.x.mul(5)));
  const r = mix(rn, ra, F.x).add(cos(a.mul(32).add(t.mul(9))).mul(borde).mul(mix(float(0.7), uE.x.mul(15), F.x))), z = mix(zn, za, F.x).add(cos16.mul(borde).mul(mix(float(2.4), uE.x.mul(28), F.x)));
  return vec3(sin(a).mul(r), cos(a).mul(r), z);
};
const luzAire = (c: V): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.85)), exp(l.mul(uFogD).mul(-0.4)).oneMinus().mul(0.85)); };
const AZUL = vec3(0.1, 0.85, 1.7), ROSA = vec3(1.7, 0.22, 0.95), ORO = vec3(2.1, 0.95, 0.35);

function piel() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, transparent: true }); m.forceSinglePass = true; m.name = 'madre'; m.fog = false; const H: V = attribute('aH', 'vec4'), t: V = varying(H.x), a: V = H.y, nl: V = varying(vec3(0, 1, 0), 'vMadreN');
  m.positionNode = Fn(() => { const p: V = campana(H.x, a, uF, uA).toVar(), e = 0.004, dt = campana(H.x.sub(e), a, uF, uA).sub(p), da = campana(H.x, a.add(0.02), uF, uA).sub(p); nl.assign(normalize(cross(dt, da))); positionPrevious.assign(campana(H.x, a, uFa, uAa)); return p; })();
  // metros por la pared, encogida: a lo largo y alrededor. El ángulo, sin costura
  const cs: V = varying(vec2(sin(a), cos(a))), an: V = varying(a), z = t.oneMinus().mul(LN).toVar(), arco = an.mul(RN), q3: V = vec3(cs.mul(RN), z).toVar(), dv: V = normalize(positionWorld.sub(cameraPosition));
  const N: V = normalize(varying(modelWorldMatrix.mul(vec4(nl, 0)).xyz)).toVar(), cara = dot(N, dv), Nv: V = N.mul(mix(float(1), float(-1), step(0, cara))).toVar(), roce = pow(abs(cara).oneMinus(), 2.2).toVar(), cerca = smoothstep(190, 15, length(positionWorld.sub(cameraPosition))).toVar();
  // membrana: manchas grandes y dos redes de venas, iguales a lo largo que alrededor para que nada se estire en rayas. Abierta, las mismas a otra escala
  const ab: V = varying(uF.x), qe: V = q3.mul(mix(vec3(1, 1, 1), vec3(2.4, 2.4, 1), ab)).toVar(), n1: V = mx_noise_float(qe.mul(0.04)).mul(0.5).add(0.5).toVar(), n2: V = mx_noise_float(qe.mul(0.13).add(7)).toVar(), n3: V = mx_noise_float(qe.mul(0.9).add(n2)).toVar();
  const v1: V = mx_noise_float(qe.mul(0.058).add(n2.mul(0.5)).add(21)).toVar(), v2: V = mx_noise_float(qe.mul(0.2).add(n3.mul(0.1)).add(3)).toVar(), vena = exp(v1.mul(v1).mul(-420)).toVar(), halo = exp(abs(v1).mul(-13)).toVar(), vena2 = exp(v2.mul(v2).mul(-420)).mul(n1).toVar(), arruga: V = pliegue(z.negate(), an).mul(ab.oneMinus()).toVar(), valle: V = pow(arruga.oneMinus(), 5).mul(ab.oneMinus()).toVar();
  // los dieciséis canales del borde al ápice: mandan de lejos; por dentro solo quedan insinuados y serpentean
  const cu = an.mul(16 / TAU).add(sin(z.mul(0.043)).mul(ab.oneMinus().mul(0.55).add(0.13))).add(n2.mul(0.25)).toVar(), k = abs(fract(cu).sub(0.5)).mul(TAU * RN / 16).toVar(), hilo = exp(k.mul(k).mul(-5)), tubo = exp(k.mul(-0.95)), fc = ab.mul(0.92).add(0.08).toVar();
  const par = step(0.5, fract(floor(cu).mul(0.5))), pulso = pow(sin(z.mul(0.06).add(n1.mul(5)).add(uF.z.mul(TAU))).mul(0.5).add(0.5), 4).toVar(), aprieta = varying(anillo(H.x.oneMinus().mul(-LN), uA)).toVar();
  const alZ: V = varying(modelWorldMatrix.mul(vec4(0, 0, 1, 0)).xyz), alA: V = normalize(cross(N, alZ));
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(Nv.add(alZ.mul(n2.mul(0.5).add(n3.mul(0.12)))).add(alA.mul(v1.mul(0.7).add(v2.mul(0.35)))), 0)).xyz);
  m.colorNode = mix(vec3(0.05, 0.03, 0.14), vec3(0.42, 0.12, 0.3), n1); m.roughnessNode = clamp(n3.mul(0.15).add(0.24), 0.1, 0.6); m.metalnessNode = float(0);
  // la luz de fuera se cuela por donde es fina; el cielo de verdad se ve a través
  const sol = pow(max(dot(dv, uSun), 0), 6), cielo: V = mix(uFogCol, uZen, smoothstep(-0.1, 0.7, dv.y)).mul(0.5).add(uFogSun.mul(sol.mul(1.9).add(0.12))), fina = n1.mul(0.6).add(n2.mul(0.25)).add(0.12).add(arruga.mul(0.25)).mul(valle.mul(-0.55).add(1)).max(0).toVar();
  const lado = smoothstep(-0.5, 0.6, sin(an.add(n1.mul(1.6)))), tono: V = mix(vec3(0.35, 0.4, 1.35), ROSA, lado).toVar(), otro: V = mix(ROSA, AZUL, par);
  let e: V = cielo.mul(mix(vec3(0.5, 0.55, 1.05), vec3(1.2, 0.55, 0.85), n1)).mul(fina).mul(1.1).add(tono.mul(fina.mul(fina).mul(0.32)));
  e = e.add(otro.mul(tubo.mul(0.16).add(hilo.mul(pulso.mul(1.6).add(0.3)))).mul(fc)).add(mix(vec3(1.5, 0.16, 0.5), vec3(1.7, 0.5, 0.42), n1).mul(vena.mul(pulso.mul(0.75).add(0.2)).add(halo.mul(0.09)).add(vena2.mul(0.24))).mul(ab.mul(0.7).add(1)));
  e = e.add(ORO.mul(arruga.mul(arruga)).mul(uF.w.mul(0.22).add(0.1))).add(mix(tono, vec3(0.8, 0.9, 1), 0.4).mul(roce).mul(0.3)).add(ORO.mul(smoothstep(0.968, 0.995, t)).mul(0.8));
  // deja ver el cielo por la membrana fina; venas, canales y arrugas, casi macizos
  const alfa = clamp(float(0.44).add(n1.mul(0.22)).add(vena.mul(0.4)).add(halo.mul(0.14)).add(vena2.mul(0.2)).add(arruga.mul(0.26)).add(roce.mul(0.2)).add(cerca.mul(0.05)).add(ab.mul(0.5)), 0, 1);
  m.emissiveNode = e.mul(aprieta.mul(0.6).add(1)).mul(uA.w.mul(0.35).add(0.85)); m.opacityNode = alfa; m.outputNode = vec4(luzAire(output.rgb), output.a); return m;
}
/** Los cuatro brazos: cintas con volantes, del fondo hacia la boca. `aH`: cuánto avanza, de lado a lado (-1 a 1), ángulo y semilla. */
const brazo = (H: V, F: V, A: V): V => {
  const u: V = H.x, l: V = H.y, a: V = H.z, s: V = H.w, fr = float(1).add(s.mul(0.013)), B = F.z.mul(TAU), zn = u.mul(LN * 0.96).sub(LN * 0.97), za = u.mul(uE.x.mul(670)).mul(F.y).sub(uE.x.mul(HA * 0.75)), z = mix(zn, za, F.x);
  const vol = abs(l).mul(abs(l)), ancho = sin(u.mul(2.7).add(0.35)).mul(2.6).add(1.2).mul(sin(u.mul(31).add(s)).mul(0.22).add(1)).mul(F.x.mul(uE.x.mul(5).add(1.5)).add(1)), tw = sin(u.mul(9).add(s).add(B.mul(0.25))).mul(0.75).add(0.5);
  const o1 = sin(u.mul(27).mul(fr).add(s.mul(3)).add(l.mul(1.4)).sub(B)).mul(vol).mul(1.5), o2 = sin(u.mul(71).mul(fr).add(s.mul(7)).sub(l.mul(2))).mul(vol).mul(0.22), sale = o1.add(o2).mul(F.x.mul(2.5).add(1));
  const R = mix(float(24).sub(anillo(zn, A).mul(3.2)).add(sin(u.mul(14).add(s).sub(B.mul(0.5))).mul(1.1)), u.mul(26).add(14).add(sin(u.mul(7).add(s).sub(B.mul(0.25))).mul(u).mul(16)).mul(uE.x.mul(2.4).add(0.25)), F.x);
  const cr = cos(tw), sr = sin(tw), rad = R.sub(l.mul(ancho).mul(sr)).add(sale.mul(cr)), tan = l.mul(ancho).mul(cr).add(sale.mul(sr)), sa = sin(a), ca = cos(a);
  const X = sa.mul(R).add(uE.y); return vec3(sa.mul(rad).add(ca.mul(tan)).add(aparta(X, sa.sign(), 66).sub(X).mul(F.x)), ca.mul(rad).sub(sa.mul(tan)), z);
};
function pielBrazo() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); m.name = 'brazo madre'; m.fog = false; const H: V = attribute('aH', 'vec4'), nl: V = varying(vec3(0, 1, 0), 'vBrazoN');
  m.positionNode = Fn(() => { const p: V = brazo(H, uF, uA).toVar(), a = brazo(H.add(vec4(0.0012, 0, 0, 0)), uF, uA).sub(p), b = brazo(H.add(vec4(0, 0.05, 0, 0)), uF, uA).sub(p); nl.assign(normalize(cross(a, b))); positionPrevious.assign(brazo(H, uFa, uAa)); return p; })();
  const u: V = varying(H.x), l: V = varying(H.y), s: V = varying(H.w), z = u.mul(LN), dv: V = normalize(positionWorld.sub(cameraPosition)), N: V = normalize(varying(modelWorldMatrix.mul(vec4(nl, 0)).xyz)).toVar(), c = dot(N, dv), Nv: V = N.mul(mix(float(1), float(-1), step(0, c))), roce = pow(abs(c).oneMinus(), 1.8), n: V = mx_noise_float(vec3(l.mul(2.2), z.mul(0.33), s)).mul(0.5).add(0.5).toVar(), n2: V = mx_noise_float(vec3(l.mul(9), z.mul(1.4), s.mul(3))).toVar();
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(Nv.add(vec3(n2.mul(0.3), n.sub(0.5).mul(0.5), n2.mul(-0.3))), 0)).xyz); m.colorNode = mix(vec3(0.3, 0.05, 0.16), vec3(0.75, 0.32, 0.42), n); m.roughnessNode = float(0.3); m.metalnessNode = float(0);
  // finos en el filo, donde la luz pasa; el nervio del centro lleva el pulso, y de él salen venas en espiga hacia los volantes
  const al = abs(l).toVar(), filo = smoothstep(0.55, 1, al), nervio = exp(al.mul(al).mul(-55)), espiga = pow(abs(sin(z.mul(0.9).sub(al.mul(5)).add(n2))), 22).mul(smoothstep(0.95, 0.15, al)), pulso = pow(sin(z.mul(0.075).sub(uF.z.mul(TAU * 2)).add(s)).mul(0.5).add(0.5), 5), calor: V = mix(vec3(1.5, 0.2, 0.62), vec3(1.7, 0.62, 0.3), n);
  const sol = pow(max(dot(dv, uSun), 0), 4);
  m.emissiveNode = calor.mul(filo.mul(0.34).add(n.mul(n).mul(0.16)).add(roce.mul(0.22)).add(0.03)).add(uFogSun.mul(filo.mul(0.35).add(0.12)).mul(sol.add(0.2))).add(AZUL.mul(nervio.mul(pulso.mul(1.5).add(0.06)).mul(n).add(espiga.mul(pulso.mul(0.7).add(0.12))))).add(vec3(1.6, 1.3, 1.1).mul(smoothstep(0.93, 1, al)).mul(n2.mul(0.5).add(0.5)).mul(0.6)).mul(uA.w.mul(0.3).add(0.8));
  m.outputNode = vec4(luzAire(output.rgb), 1); return m;
}
/** Los tentáculos: abierta, cuelgan del borde y de la bóveda y te rebasan por los dos lados de la pista; cerrada, cuelgan de la pared a los lados. `aH`: cuánto baja, vuelta del hilo, ángulo y semilla; `uv`: a qué parte del radio nace y a qué metro de la boca. */
const fleco = (H: V, F: V, A: V): V => {
  const t: V = H.x, s: V = H.w, B = F.z.mul(TAU), a = H.z, U: V = attribute('uv', 'vec2'), L = s.mul(0.09).add(0.55), g = mix(float(0.42), uE.x.mul(3.2).add(0.4), F.x).mul(t.mul(-0.8).add(1)).mul(sin(t.mul(60).add(s.mul(9))).mul(0.16).add(1)), lado = sin(a).sign();
  // cerrada: nace en la pared, entre 48 y 80 grados de lo alto, y cae
  const at = fract(s.mul(5.3)).mul(0.56).add(0.84), zn = U.y.sub(t.mul(t).mul(9)).add(sin(t.mul(5).add(s).sub(B.mul(0.5))).mul(t).mul(2.2)), wr = float(RN - 1).sub(anillo(U.y, A).mul(6)), xn = lado.mul(sin(at).mul(wr).sub(sin(t.mul(6).add(s.mul(4)).sub(B.mul(0.5))).mul(t).mul(1.3))), yn = cos(at).mul(wr).sub(t.mul(L).mul(34));
  const ra = uE.x.mul(RA * 0.93).mul(U.x).mul(F.w.mul(-0.13).add(1)), ond = sin(t.mul(6).sub(B.mul(0.5)).add(s)).mul(t).mul(uE.x.mul(26).add(8)), xa = sin(a).mul(ra).add(ond.mul(0.5)), ya = cos(a).mul(ra).add(ond), za = sqrt(U.x.mul(U.x).oneMinus().max(0)).mul(uE.x.mul(-HA * 0.96)).mul(t.oneMinus()).add(t.mul(uE.x.mul(1000)).mul(L).mul(F.y));
  const ax = aparta(xa.add(uE.y), lado, 36).sub(uE.y);
  // el grueso va en el plano que corta al hilo: en horizontal cuando cae
  const dn = vec3(cos(H.y).mul(g), 0, sin(H.y).mul(g)), da = vec3(cos(H.y).mul(g), sin(H.y).mul(g), 0); return mix(vec3(xn, yn, zn).add(dn), vec3(ax, ya, za).add(da), F.x);
};
function pielFleco() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'fleco madre'; m.fog = false; const H: V = attribute('aH', 'vec4'); m.positionNode = Fn(() => { positionPrevious.assign(fleco(H, uFa, uAa)); return fleco(H, uF, uA); })();
  const t: V = varying(H.x), s: V = varying(H.w), luz = pow(sin(t.mul(34).sub(uF.z.mul(TAU * 2)).add(s.mul(9))).mul(0.5).add(0.5), 12), c: V = mix(AZUL, ROSA, step(0.5, fract(s.mul(3.7)))); m.colorNode = c.mul(luz.mul(1.3).add(0.14)).add(vec3(0.5, 0.16, 0.3).mul(cos(varying(H.y)).mul(0.35).add(0.6)).mul(0.5)).mul(t.mul(-0.6).add(1)); m.outputNode = vec4(luzAire(output.rgb), 1); return m;
}
const malla = (n: number, k: number, f: (i: number, j: number) => [number, number, number, number], P: number[], H: number[], I: number[]) => { const b = H.length / 4; for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { H.push(...f(i, j)); P.push(0, 0, 0); } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = b + i * (k + 1) + j, c = a + k + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } };
function geo(f: (P: number[], H: number[], I: number[]) => void) { const P: number[] = [], H: number[] = [], I: number[] = []; f(P, H, I); const g = new THREE.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.577), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 4)); g.setIndex(I); return g; }

/** Pasos a lo largo y alrededor de la campana, los brazos y los flecos; en el móvil, los que se notan. */ const [NM, KM, NB, KB, NF, KF] = MOVIL ? [110, 96, 260, 8, 20, 3] : [190, 160, 480, 14, 40, 5];
export class Madre {
  private M: THREE.Mesh[] = []; private F = new THREE.Matrix4(); private at: number; private q: Presta; private antes = NaN; private dado = 0; private G = new THREE.Matrix4(); private t: Taller; private o = new Float64Array(12); private p = new THREE.Vector3(); private v = new THREE.Vector3(); private c = new THREE.Color(0.5, 4, 7);
  /** `at`: metro en que la boca alcanza la nave. `y`, la altura de su suelo. La pista, recta desde 60 m antes hasta 340 después. */
  constructor(t: Taller, q: Presta, at: number, y: number) {
    this.at = at; this.q = q; this.t = t; const o = this.o, R = mulberry(41); t.env.cu.at(at, 0, y, o, true); this.F.makeBasis(new THREE.Vector3(o[3], o[4], o[5]), new THREE.Vector3(o[6], o[7], o[8]), new THREE.Vector3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!);
    this.pon(geo((P, H, I) => malla(NM, KM, (i, j) => [Math.max(0.0045, i / NM), (j / KM) * TAU, 0, 0], P, H, I)), piel(), 'madre');
    this.pon(geo((P, H, I) => { for (const [k, a] of [1.12, 1.78, -1.12, -1.78].entries()) { const s = k * 1.7 + R(); malla(NB, KB, (i, j) => [i / NB, (2 * j) / KB - 1, Math.PI - a, s], P, H, I); } }), pielBrazo(), 'brazos madre');
    // sesenta en el borde y ochenta por la bóveda, a menos de 130 m del medio, que son los que pasan a los lados
    const N = 140, uv: number[] = [], gf = geo((P, H, I) => { for (let k = 0; k < N; k++) { let a = ((k + R() * 0.6) / 60) * TAU, r = 1; if (k >= 60) { const X = (k % 2 ? 1 : -1) * (0.02 + R() * 0.25), Y = R() * 1.9 - 0.95; r = Math.min(0.99, Math.hypot(X, Y)); a = Math.atan2(X, Y); } const s = R() * 5, z = -6 - ((k * 0.618) % 1) * (LN - 60); malla(NF, KF, (i, j) => { uv.push(r, z); return [i / NF, (j / KF) * TAU, a, s]; }, P, H, I); } });
    gf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); this.pon(gf, pielFleco(), 'flecos madre');
    this.plancton(R); q.remate({ at, dentro: FUERA, aviso: 250, voz: 'agua', cristal: 'agua', cuanto: 0.45, tinte: [0.92, 0.72, 1.18], dentroLuz: 0.86, luz: 0.7, sacude: 0.8 });
  }
  private pon(g: THREE.BufferGeometry, m: THREE.Material, n: string) { const o = new THREE.Mesh(g, m); o.name = n; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.matrixAutoUpdate = false; this.t.root.add(o); this.M.push(o); }
  /** Plancton encendido, quieto dentro de ella: se aparta de la nave. */
  private plancton(R: () => number) {
    const n = 420, S = new Float32Array(n * 4), g = new THREE.PlaneGeometry(1, 1), w = new THREE.Vector3(); for (let i = 0; i < n; i++) { const z = -(8 + R() * (FUERA + 60)); let x = 0, y = 0; do { const a = R() * TAU, r = 5 + 21 * Math.sqrt(R()); x = Math.sin(a) * r; y = 4 + Math.cos(a) * r; } while (Math.abs(x) < 17 && y < 5 && y > -3); w.set(x, y, z).applyMatrix4(this.F); S.set([w.x, w.y, w.z, R()], i * 4); }
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); const m = new THREE.MeshBasicNodeMaterial(); m.name = 'plancton'; m.fog = false; m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; const s: V = attribute('aS', 'vec4'), q: V = (TSL as any).positionGeometry;
    m.positionNode = Fn(() => { const d: V = s.xyz.sub(uNave.xyz).toVar(), l = length(d).toVar(), p = s.xyz.add(d.div(l.add(0.1)).mul(exp(l.mul(-0.16)).mul(11))).add(vec3(sin(uF.z.mul(4).add(s.w.mul(40))), cos(uF.z.mul(3).add(s.w.mul(70))), 0).mul(0.5)), v: V = normalize(cameraPosition.sub(p)), r: V = normalize(cross(vec3(0, 1, 0), v)), k = s.w.mul(s.w).mul(0.62).add(0.16).mul(uNave.w); return p.add(r.mul(q.x.mul(k))).add(cross(v, r).mul(q.y.mul(k))); })();
    const w2: V = varying(s.w), u: V = (TSL as any).uv().sub(0.5).mul(2), dd = u.dot(u), cola = exp(dd.mul(-5)).sub(0.0067).max(0); m.colorNode = mix(vec3(0.4, 2.2, 3), vec3(3, 0.8, 1.9), step(0.62, fract(w2.mul(9)))).mul(cola).mul(sin(uF.z.mul(TAU).add(w2.mul(60))).mul(0.35).add(0.75)); m.opacityNode = cola;
    const o = new THREE.InstancedMesh(g, m, n), I = new THREE.Matrix4(); for (let i = 0; i < n; i++) o.setMatrixAt(i, I); o.name = 'plancton'; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; this.t.root.add(o); this.M.push(o);
  }
  mueve(s: number, compas: number) {
    const x = s - this.at, on = x > -2400 && x < 2300, [bell, arms, frin, plan] = this.M as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh]; bell.visible = arms.visible = frin.visible = on; plan.visible = x > -260 && x < FUERA + 90; if (!on) { this.antes = x; return; }
    const f = uF.value, A = uA.value, salto = !(Math.abs(x - this.antes) < 20), sube = Math.min(1, Math.max(0, (x + 420) / 260)) * (x < FUERA + 60 ? 1 : Math.max(0.25, 1 - (x - FUERA - 60) / 900)); uFa.value.copy(f); uAa.value.copy(A);
    // el latido: se cierra de golpe y se abre despacio
    const ph = (compas * 0.5) % 1, late = ph < 0.28 ? Math.sin((ph / 0.28) * Math.PI * 0.5) : Math.pow(Math.cos(((ph - 0.28) / 0.72) * Math.PI * 0.5), 1.4), d = cD!(x), abre = cA!(x);
    f.set(abre, cF!(x), compas, late); uE.value.set(x < FUERA ? 1 : MENOS, cX!(x), Math.min(1, Math.max(0, (95 - Math.abs(cX!(x))) / 65)), 0); const an = APRIETA.map((c) => d - (c - x) * 1.7); A.set(x > -20 ? an[0]! : -1e4, x > -20 ? an[1]! : -1e4, x > -20 ? an[2]! : -1e4, sube); if (salto) { uFa.value.copy(f); uAa.value.copy(A); }
    const T = (cT!(x) * Math.PI) / 180, G = this.G; G.makeRotationX(Math.PI - T).setPosition(cX!(x), cY!(x) + late * abre * (x < FUERA ? 22 : 9), -(x + d)); G.premultiply(this.F);
    for (const m of [bell, arms, frin]) { m.matrix.copy(G); m.matrixWorldNeedsUpdate = true; }
    const e = this.q.estado(); if (e) { this.t.env.cu.at(e.s, e.x, e.y + 1, this.o, true); uNave.value.set(this.o[0]!, this.o[1]!, this.o[2]!, plan.visible ? 1 : 0); }
    if (!salto && x > this.antes) for (const c of APRIETA) if (this.antes < c && x >= c) { this.q.tiembla(0.35); this.q.suena('resonante', 0, 8); this.dado++; }
    this.antes = x;
  }
  tira() { for (const m of this.M) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); (m as Partial<THREE.InstancedMesh>).dispose?.(); } }
}
