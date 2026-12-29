// Roca del cañón del mundo 3. Tiene historia: capas anchas y desiguales, manchas de agua que bajan por la pared, musgo donde la cornisa es llana y humedad que brilla en lo hondo.
// La luz de relleno sale del cielo (azul) y del suelo soleado (cálido) según a dónde mira cada cara: en sombra se sigue leyendo la forma.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { gradNormal, type Materials } from './materials.ts';
import { shared } from './shared.ts';
const { attribute, cameraViewMatrix, dot, floor, float, fract, max, mix, mx_fractal_noise_float, mx_noise_float, normalize, normalView, positionView, positionWorld, sin, smoothstep, step, time, uv, vec2, vec3 } = TSL as any;
type V = any;
/** Tono de la piedra, color de lo que crece encima, y [cuánto crece, cuánta agua rezuma, luz del cielo en la sombra]. Cambian por nivel sin compilar nada. */
export const uPiedra = shared(new THREE.Color(1, 1, 1)), uVerde = shared(new THREE.Color(0.1, 0.2, 0.04)), uHist = shared(new THREE.Vector3(0.5, 0.3, 1)), /** Lucecitas de casas por el fondo del valle: solo de noche. */ uLuces = shared(0);
const TONO: { piedra: [number, number, number]; verde: [number, number, number]; hist: [number, number, number] }[] = [
  { piedra: [1.12, 0.98, 0.84], verde: [0.15, 0.12, 0.05], hist: [0.5, 0.25, 1] }, // hierba seca de altura
  { piedra: [0.72, 0.8, 0.72], verde: [0.05, 0.088, 0.026], hist: [1.15, 0.9, 1] }, // selva
  { piedra: [0.8, 0.82, 1], verde: [0.05, 0.1, 0.1], hist: [0.6, 0.5, 1] }, // hora azul
];
export const viste = (k: number) => { const T = TONO[k % 3]!; uPiedra.value.setRGB(...T.piedra); uVerde.value.setRGB(...T.verde); uHist.value.set(...T.hist); uLuces.value = k % 3 === 2 ? 1 : 0; };
export function pared(mats: Materials, u: { fog: V; sun: V; dir: V; zen: V }): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial(), wx: V = positionWorld, at: V = attribute('color', 'vec4'), slope: V = at.g, lej: V = positionView.z.negate().toVar(), cerca = smoothstep(420, 60, lej).toVar();
  const s1: V = mats.tri('rock', { tile: 30, bump: 1.5 }), s2: V = mats.tri('moss', { tile: 9, bump: 1.2 }), mac: V = mx_fractal_noise_float(wx.mul(0.021), 3).mul(0.5).add(0.5).toVar(), gran: V = mx_noise_float(vec3(wx.x.mul(0.0046), wx.y.mul(0.0062), wx.z.mul(0.0046))).toVar();
  // capas: una ancha y otra fina, con el canto blando; el grosor lo mueve el terreno, no un seno
  const azar = (n: V): V => fract(sin(n.mul(12.9898)).mul(43758.5453)), capa = (h: V): V => { const i: V = floor(h).toVar(), f: V = h.sub(i); return mix(azar(i), azar(i.add(1)), smoothstep(0.62, 0.98, f)); };
  const h: V = wx.y.mul(0.036).add(mac.mul(0.5)).add(gran.mul(1.7)).toVar(), veta: V = capa(h).mul(0.62).add(capa(h.mul(4.7).add(31)).mul(0.38)).toVar();
  const pie: V = smoothstep(0.86, 0.58, slope).toVar(), chorro: V = mx_noise_float(vec3(wx.x.mul(0.085), wx.y.mul(0.007), wx.z.mul(0.085))).toVar(), agua: V = smoothstep(0.08, 0.5, chorro).mul(pie).mul(uHist.y).toVar();
  const luzR: V = dot(s1.col, vec3(0.35, 0.5, 0.15)).toVar(), roca: V = mix(vec3(0.74, 0.56, 0.46), vec3(2.85, 2.35, 1.75), smoothstep(0.12, 0.88, veta.add(gran.mul(0.45)))).mul(mix(vec3(luzR), s1.col, 0.45)).mul(mac.mul(0.7).add(0.62)).mul(uPiedra).mul(smoothstep(-0.2, -0.55, chorro).mul(pie).mul(0.35).add(1)).mul(agua.mul(0.62).oneMinus()); // cal que baja clara y agua que baja oscura
  const crece: V = smoothstep(0.6, 0.94, slope.add(mac.sub(0.5).mul(0.6)).add(s2.col.g.sub(0.2).mul(1.1)).add(uHist.x.sub(0.5).mul(0.2))).mul(uHist.x.min(1)).toVar(), hoja: V = uVerde.mul(s2.col.g.mul(3.4).add(0.28)).mul(mac.mul(0.9).add(0.5));
  // arroyos: la uv del terreno es (distancia a la pista, metro), así que bajan justo por donde más cae la pared; blancos en lo empinado, mansos en la cornisa
  const sx: V = uv(), lado = step(0, sx.x).mul(57), cel: V = floor(sx.y.div(190).add(lado)).toVar(), suerte: V = azar(cel.add(3)).toVar(), eje: V = sx.y.div(190).add(lado).sub(cel).sub(suerte.mul(3.7).fract().mul(0.5).add(0.25)).mul(190).add(sin(wx.y.mul(0.047).add(cel)).mul(5)).add(sin(wx.y.mul(0.13).add(cel.mul(2.3))).mul(1.8)).toVar(), hay = step(suerte, uHist.y.mul(0.66)), cauce: V = eje.abs().div(suerte.mul(7).add(3)).toVar();
  const hebra: V = mx_noise_float(vec3(eje.mul(0.55), wx.y.mul(0.055).add(time.mul(1.5)), cel)).toVar(), moja: V = smoothstep(2.4, 0.8, cauce).mul(hay).toVar(), blanca: V = smoothstep(1.05, 0.45, cauce.add(hebra.mul(0.5))).mul(hay).mul(mix(float(0.28), float(0.92), pie)).toVar();
  const base: V = mix(mix(roca, hoja, crece).mul(moja.mul(0.5).oneMinus()), vec3(0.62, 0.72, 0.74), blanca).toVar();
  // relieve: cárcavas verticales y repisas que asoman, solo de cerca (de lejos hacían trama)
  const car: V = mx_noise_float(vec3(wx.x.mul(0.055), wx.y.mul(0.015), wx.z.mul(0.055))).toVar(), hondo = smoothstep(-0.46, 0.14, car), rel: V = gradNormal(vec3(0, veta.sub(0.5).mul(0.5), 0).mul(pie).mul(cerca), wx);
  const nrm: V = normalize(mix(s1.nrm, s2.nrm, crece).add(rel.sub(normalView))).toVar(), nw: V = nrm.transformDirection(cameraViewMatrix).toVar(), arr: V = nw.y.mul(0.5).add(0.5), sol: V = dot(nw, u.dir).mul(0.5).add(0.5).toVar(), hueco: V = mix(float(1), hondo.mul(0.55).add(0.45), pie).toVar();
  mat.colorNode = base.mul(hueco); mat.normalNode = nrm; mat.roughnessNode = mix(mix(s1.orm.g.mul(0.35).add(0.62), float(0.24), max(agua, moja)), float(0.95), crece.mul(moja.oneMinus())); mat.aoNode = s1.orm.r.mul(at.r);
  const cielo: V = u.zen.mul(arr.mul(arr).mul(2.3).add(0.4)).mul(uHist.z).add(u.fog.mul(arr.mul(0.3).add(0.1))), bote: V = u.sun.mul(sol.mul(sol).mul(sol).mul(0.34).add(max(nw.y.negate(), 0).mul(0.16)).add(0.03));

  // un punto cálido por celda, en racimos y solo donde se puede construir; de lejos no mengua, y así el fondo del valle se ve vivo y se sabe lo lejos que está
  const lz: V = sx.div(vec2(17, 21)).toVar(), ce: V = floor(lz).toVar(), k1: V = azar(ce.x.add(ce.y.mul(57.3))).toVar(), k2: V = azar(ce.x.mul(1.7).add(ce.y.mul(31.1)).add(5)).toVar(), dl: V = lz.sub(ce).sub(vec2(k1.mul(0.6).add(0.2), k2.mul(0.6).add(0.2))).mul(vec2(17, 21)).length(), rad: V = max(lej.mul(0.0021), 0.8), racimo = smoothstep(-0.38, 0.12, gran.add(mac.sub(0.5)));
  const luz: V = smoothstep(rad.mul(1.5), rad.mul(0.4), dl).mul(step(k1.mul(k2), 0.5)).mul(racimo).mul(smoothstep(0.6, 0.82, slope)).mul(sin(time.mul(k1.mul(3).add(1)).add(k2.mul(40))).mul(0.18).add(0.86)).mul(uLuces);
  mat.emissiveNode = base.mul(hueco.mul(hueco)).mul(cielo.add(bote)).mul(at.r).add(mix(vec3(1, 0.3, 0.07), vec3(1, 0.62, 0.26), k2).mul(luz).mul(16)); return mat;
}
