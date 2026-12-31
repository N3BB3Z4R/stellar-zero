// Marejada: lo que comparten cielo, mar y lluvia. El cielo es todo sombreador (sin foto): un muro de nubes negras con un solo hueco de luz, y debajo sus cortinas de agua.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from '../shared.ts';
import { capa, nubeEn } from '../nubes.ts'; import { MOVIL } from '../movil.ts';
const { Fn, If, abs, cameraPosition, dot, exp, float, floor, fract, length, max, min, mix, normalize, pow, sin, smoothstep, time, vec2, vec3 } = TSL as any;
type V = any;
/** Temporal: 0 en calma, 1 en lo peor. Hondo: 0 en el aire, 1 bajo el agua. Ojo: 1 dentro del ojo del huracán. Noche: 1 sin sol. */
export const uTemp = shared(0), uHondo = shared(0), uOjo = shared(0), uNoche = shared(0);
/** Color que enciende la ola a contraluz y color de lo hondo: cada mapa, su agua. */
export const uAgua = shared(new THREE.Color(0x1fa08a)), uAbismo = shared(new THREE.Color(0x021218));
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
  const y = d.y.toVar(), q = hueco(d, L).toVar(), t = time.mul(0.0032), T = uTemp, p = vec2(d.x, d.z).div(max(y.add(0.16), 0.05)).toVar(), ps = vec2(L.dir.x, L.dir.z).div(L.dir.y.add(0.16));
  // techo de nubes con sombra propia: la luz le entra por el lado del hueco
  const k = capa(p.mul(0.17).add(vec2(t, t.mul(1.7))), ps.sub(p), mix(float(0.5), float(0.93), T).sub(y.mul(0.14)).sub(uOjo.mul(0.2))).toVar(), tapa = k.x, luz = k.y.toVar();
  const r = length(vec2(q.x.mul(1.9), q.y.mul(mix(float(2.6), float(4.2), T)))).add(k.z.sub(0.3).mul(0.62)).toVar(), abre = smoothstep(mix(float(0.62), float(0.46), T), mix(float(0.12), float(0.06), T), r).mul(q.z).toVar(), orla = exp(max(r, 0).mul(-2.9)).mul(q.z).toVar();
  const claro = mix(L.fog.mul(1.1), L.zen.mul(1.15), smoothstep(0, 0.6, y)), panza = mix(L.fog.mul(mix(float(0.42), float(0.16), T)), L.fog.mul(mix(float(1.35), float(1.02), T)), luz).add(L.zen.mul(0.1));
  let c: V = mix(claro, panza, tapa); c = c.add(L.sol.mul(orla).mul(mix(float(0.5), luz.mul(luz).mul(1.9).add(k.w.mul(0.12)), tapa)).mul(0.72)); c = mix(c, L.sol.mul(mix(float(1.2), float(2.1), T)).add(L.fog.mul(0.4)), abre.mul(0.88)); c = c.add(L.sol.mul(pow(max(dot(d, L.dir), 0), 700).mul(9)).mul(uNoche.mul(0.6).oneMinus()));
  // en Móvil, lo que este sitio no tiene (ojo, lluvia, jirones) ni se calcula: manda una variable que vale lo mismo en toda la pantalla
  const pon = (si: V, f: (c: V) => V) => { if (!MOVIL) { c = f(c); return; } const v = c.toVar(); If(si, () => { v.assign(f(v)); }); c = v; }, llueve = MOVIL ? T.mul(uOjo.oneMinus()).greaterThan(0.001) : null;
  // jirones bajos y negros que corren por delante: dan el fondo
  pon(llueve, (c) => { const p2 = vec2(d.x, d.z).div(max(y.add(0.1), 0.045)), g1 = nubeEn(p2.mul(0.11).add(vec2(t.mul(3.4), t.mul(5)))), g2 = nubeEn(p2.mul(0.31).add(g1.zw.mul(0.3)).add(vec2(t.mul(5), 0))).y, bajas = smoothstep(0.62, 0.98, g1.x.mul(0.74).add(g2.mul(0.34))).mul(smoothstep(0.02, 0.1, y)).mul(smoothstep(0.6, 0.25, y)).mul(T).mul(uOjo.oneMinus());
  return mix(c, L.fog.mul(0.17).add(L.sol.mul(orla.mul(0.24))), bajas.mul(0.8)); });
  // rayos de luz que bajan del hueco al agua
  const bajo = L.dir.y.sub(y), ang = q.x.div(max(bajo.add(0.24), 0.08)), hebra = nubeEn(vec2(ang.mul(0.8).add(t.mul(2)), 0.3)).z.mul(nubeEn(vec2(ang.mul(1.9).sub(t.mul(3)), 0.7)).w).mul(1.9), rayos = hebra.mul(smoothstep(-0.02, 0.1, bajo)).mul(exp(q.x.mul(q.x).mul(-7))).mul(q.z); c = c.add(L.sol.mul(rayos).mul(mix(float(0.22), float(0.5), T)));
  // cortinas de lluvia: cuelgan de las nubes, torcidas por el viento, y a contraluz se encienden
  pon(llueve, (c) => { const u = q.x.add(y.mul(0.35)), masa = smoothstep(0.42, 0.72, nubeEn(vec2(u.mul(0.55).add(t.mul(1.2)), 0.13)).z), hilo = nubeEn(vec2(u.mul(3.4).add(t.mul(5)), y.mul(0.16).add(t.mul(9)))).y, cort = masa.mul(hilo.mul(0.7).add(0.45)).mul(smoothstep(0.36, 0.08, y.add(nubeEn(vec2(u.mul(1.3), 0.6)).w.mul(0.2)))).mul(T).mul(uOjo.oneMinus());
  return mix(c, L.fog.mul(0.5).add(L.sol.mul(orla.mul(0.85))), cort.mul(0.72)); });
  const hor = smoothstep(0.13, -0.01, y); c = mix(c, mix(L.fog.mul(mix(float(1), float(0.8), T)), L.sol, exp(q.x.mul(q.x).mul(-6)).mul(q.z).mul(0.72)), hor.mul(0.8));
  // ojo del huracán: una pared redonda de nube que gira, y arriba el cielo abierto
  pon(MOVIL ? uOjo.greaterThan(0.001) : null, (c) => { const az = TSL.atan(d.z, d.x).mul(1 / (Math.PI * 2)), v1 = nubeEn(vec2(az.mul(2).add(time.mul(0.003)), y.mul(0.8).add(az))), v2 = nubeEn(vec2(az.mul(6).add(time.mul(0.005)), y.mul(2.1)).add(v1.zw.mul(0.3))), vueltas = v1.x.mul(0.62).add(v2.y.mul(0.38)), pared = mix(L.fog.mul(0.3), L.fog.mul(1.7).add(L.sol.mul(0.3).mul(q.z)), smoothstep(0.15, 0.95, vueltas)), borde = smoothstep(0.5, 0.72, y.add(vueltas.mul(0.24))); // la costura cae detrás de la salida
  const est = pow(h2(floor(vec2(p.x, p.y).mul(130))), 90).mul(2.5); return mix(c, mix(pared, L.zen.mul(1.4).add(est).add(panza.mul(tapa).mul(0.6)), borde).add(L.sol.mul(orla.mul(0.6).add(abre))), uOjo.mul(smoothstep(0.02, 0.16, y))); });
  // rayo: enciende por dentro el trozo de nube donde cae
  const cerca = pow(max(dot(d, normalize(uRayo)), 0), 6); c = c.add(vec3(0.5, 0.62, 1).mul(L.bolt).mul(cerca.mul(luz.mul(2.6).add(0.5)).add(0.12)));
  return mix(c, aguaDe(y, L.fog), uHondo);
};
