// Marejada: lo que comparten cielo, mar y lluvia. El cielo es todo sombreador (sin foto): un muro de nubes negras con un solo hueco de luz, y debajo sus cortinas de agua.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from '../shared.ts';
const { Fn, abs, cameraPosition, dot, exp, float, floor, fract, length, max, min, mix, normalize, pow, sin, smoothstep, time, vec2, vec3 } = TSL as any;
type V = any;
/** Temporal: 0 en calma, 1 en lo peor. Hondo: 0 en el aire, 1 bajo el agua. Ojo: 1 dentro del ojo del huracán. Noche: 1 sin sol. */
export const uTemp = shared(0), uHondo = shared(0), uOjo = shared(0), uNoche = shared(0);
/** Dónde está el último rayo (dirección) y nivel del mar cuando la pista se hunde. */
export const uRayo = shared(new THREE.Vector3(0, 0.1, -1)), uNivel = shared(0);

const h2 = (q: V): V => { const a: V = fract(vec3(q.x, q.y, q.x).mul(0.1031)).toVar(); a.addAssign(dot(a, a.yzx.add(33.33))); return fract(a.x.add(a.y).mul(a.z)); };
/** Ruido de valor con su pendiente: x el valor (0 a 1), yz la derivada. Con una sola cuenta salen relieve y normal. */
export const nd: V = Fn(([p]: V) => {
  const i = floor(p).toVar(), f = fract(p).toVar(), u = f.mul(f).mul(f.mul(-2).add(3)).toVar(), du = f.mul(f.oneMinus()).mul(6);
  const a = h2(i).toVar(), b = h2(i.add(vec2(1, 0))).toVar(), c = h2(i.add(vec2(0, 1))).toVar(), d = h2(i.add(vec2(1, 1))).toVar(), k = a.sub(b).sub(c).add(d).toVar();
  return vec3(a.add(b.sub(a).mul(u.x)).add(c.sub(a).mul(u.y)).add(k.mul(u.x).mul(u.y)), du.x.mul(b.sub(a).add(k.mul(u.y))), du.y.mul(c.sub(a).add(k.mul(u.x))));
}).setLayout({ name: 'ruidoMar', type: 'vec3', inputs: [{ name: 'p', type: 'vec2' }] });
export const n1 = (p: V): V => nd(p).x;
/** Cuatro capas de nube. */
const nube: V = Fn(([p]: V) => { const q = p.toVar(), r = float(0).toVar(); for (const a of [0.5, 0.26, 0.14, 0.08]) { r.addAssign(nd(q).x.mul(a)); q.assign(vec2(q.x.mul(1.6).add(q.y.mul(1.2)), q.y.mul(1.6).sub(q.x.mul(1.2))).add(7.3)); } return r; }).setLayout({ name: 'nubeMar', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });

/** Color del agua mirando en una dirección, sin nada delante: de turquesa arriba a negro abajo. */
export const aguaDe = (y: V, fog: V): V => fog.mul(mix(float(0.22), float(1.9), smoothstep(-0.7, 0.75, y)));

type Luz = { fog: V; sol: V; zen: V; dir: V; bolt: V };
/** Hueco de luz: cuánto se ve, y a qué distancia angular está del centro. */
const hueco = (d: V, L: Luz): V => { const H = normalize(vec3(L.dir.x, 0, L.dir.z)), a = normalize(vec3(d.x, 0, d.z).add(vec3(1e-4, 0, 0))), az = a.z.mul(H.x).sub(a.x.mul(H.z)), del = smoothstep(0, 0.3, dot(a, H)); return vec3(az, d.y.sub(L.dir.y), del); };
/** El cielo barato, para el reflejo en el agua: degradado, hueco y techo negro. */
export const cieloAgua = (d: V, L: Luz): V => {
  const y = max(d.y, 0), q = hueco(d, L), g = exp(q.x.mul(q.x).mul(-9).sub(q.y.mul(q.y).mul(26))).mul(q.z), techo = mix(L.fog, L.zen, smoothstep(0, 0.55, y)).mul(mix(float(1), float(0.42), uTemp));
  return techo.add(L.sol.mul(g.mul(mix(float(1.5), float(1.05), uTemp)))).add(vec3(0.5, 0.62, 0.9).mul(L.bolt.mul(0.5)));
};
/** El cielo entero, para el fondo. */
export const cieloMarejada = (d: V, L: Luz): V => {
  const y = d.y.toVar(), q = hueco(d, L).toVar(), t = time.mul(0.012), T = uTemp, p = vec2(d.x, d.z).div(max(y.add(0.16), 0.05)).toVar();
  const w1 = nube(p.mul(0.7).add(vec2(t, t.mul(1.7)))).toVar(), w2 = nube(p.mul(1.7).add(w1.mul(2.4)).sub(vec2(t.mul(2), 0))).toVar(); // el segundo ruido, torcido por el primero: nubes con bulto y no manchas
  const luz = smoothstep(0.32, 0.68, w2), tapa = smoothstep(mix(float(0.58), float(0.14), T), mix(float(0.82), float(0.42), T), w1.mul(0.6).add(w2.mul(0.5)).add(y.mul(0.1)));
  const claro = mix(L.fog.mul(1.1), L.zen.mul(1.15), smoothstep(0, 0.6, y)), panza = mix(L.fog.mul(mix(float(0.5), float(0.1), T)), L.fog.mul(mix(float(1.1), float(0.85), T)), luz).add(L.zen.mul(0.08));
  // el hueco: borde roto por las nubes, más ancho que alto, con la luz comiéndose los bordes
  const r = length(vec2(q.x.mul(1.9), q.y.mul(mix(float(2.6), float(4.2), T)))).add(w2.sub(0.45).mul(0.42)), abre = smoothstep(mix(float(0.6), float(0.44), T), mix(float(0.2), float(0.12), T), r).mul(q.z).toVar(), orla = exp(r.mul(-3.2)).mul(q.z);
  let c: V = mix(claro, panza, tapa); c = c.add(L.sol.mul(orla).mul(luz.mul(1.6).add(0.4)).mul(0.62)); c = mix(c, L.sol.mul(mix(float(1.2), float(2.1), T)).add(L.fog.mul(0.4)), abre.mul(0.9)); c = c.add(L.sol.mul(pow(max(dot(d, L.dir), 0), 700).mul(9)).mul(uNoche.mul(0.6).oneMinus()));
  // rayos de luz que bajan del hueco al agua
  const bajo = L.dir.y.sub(y), ang = q.x.div(max(bajo.add(0.24), 0.08)), hebra = n1(vec2(ang.mul(7).add(t.mul(4)), 3)).mul(n1(vec2(ang.mul(17).sub(t.mul(6)), 9))).mul(1.7), rayos = hebra.mul(smoothstep(-0.02, 0.1, bajo)).mul(exp(q.x.mul(q.x).mul(-7))).mul(q.z); c = c.add(L.sol.mul(rayos).mul(mix(float(0.22), float(0.5), T)));
  // cortinas de lluvia colgando del muro y horizonte
  const cort = smoothstep(0.5, 0.85, n1(vec2(d.x.div(max(abs(d.z), 0.2)).mul(5).add(y.mul(2.2)).add(t), 21))).mul(smoothstep(0.34, 0.05, y)).mul(T); c = mix(c, L.fog.mul(0.42), cort.mul(0.55).mul(abre.oneMinus()));
  const hor = smoothstep(0.13, -0.01, y); c = mix(c, mix(L.fog.mul(mix(float(1), float(0.8), T)), L.sol, exp(q.x.mul(q.x).mul(-6)).mul(q.z).mul(0.72)), hor.mul(0.85));
  // ojo del huracán: una pared redonda de nube que gira, y arriba el cielo abierto
  const az = TSL.atan(d.z, d.x), vueltas = nube(vec2(az.mul(3.2).add(y.mul(2.6)).add(time.mul(0.03)), y.mul(5))).mul(0.75).add(nube(vec2(az.mul(9.55).add(y.mul(5)).add(time.mul(0.05)), y.mul(16))).mul(0.4)), pared = mix(L.fog.mul(0.3), L.fog.mul(1.7).add(L.sol.mul(0.3).mul(q.z)), smoothstep(0.3, 0.85, vueltas)), borde = smoothstep(0.5, 0.72, y.add(vueltas.mul(0.24))); // az·3,2 no cierra la vuelta: la costura cae detrás de la salida
  const est = pow(h2(floor(vec2(p.x, p.y).mul(130))), 90).mul(2.5); c = mix(c, mix(pared, L.zen.mul(1.4).add(est), borde).add(L.sol.mul(orla.mul(0.6).add(abre))), uOjo.mul(smoothstep(0.02, 0.16, y)));
  // rayo: enciende por dentro el trozo de nube donde cae
  const cerca = pow(max(dot(d, normalize(uRayo)), 0), 6); c = c.add(vec3(0.5, 0.62, 1).mul(L.bolt).mul(cerca.mul(luz.mul(2.6).add(0.5)).add(0.12)));
  return mix(c, aguaDe(y, L.fog), uHondo);
};
