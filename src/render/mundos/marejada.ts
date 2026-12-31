// Mundo 9, Marejada: alta mar. Aquí, el guion del tiempo (calma, temporal, bajo el agua) y lo que va encima del mar; el mar está en `agua.ts` y el cielo en `temporal.ts`.
// Los tres sitios, por índice de mapa: alta mar al amanecer que se va cargando · temporal de noche · ojo del huracán.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { ampDe, hondo } from '../../sim/ola.ts';
import type { Taller } from '../caida.ts';
import { uFogCol, uFogD, uFogH, uFogSun, uSun, uZen } from '../environment.ts';
import { fbm } from '../geo.ts';
import { HOURS } from '../worlds.ts';
import { ondas } from '../ola.ts';
import { espumaEn } from '../mar.ts'; import { nubeEn } from '../nubes.ts'; import { MOVIL } from '../movil.ts';
import { altura } from './agua.ts';
import { flota, PIEZAS_FLOTA } from './flota.ts';
import type { Mundo } from './index.ts';
import { aguaDe, n1, nd, uAbismo, uAgua, uHondo, uNivel, uNoche, uOjo, uTemp } from './temporal.ts';
import { shared } from '../shared.ts';
const { Fn, abs, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, exp, float, floor, fract, hash, instanceIndex, length, max, mix, mod, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, time, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
export const PIEZAS_MAREJADA: string[] = PIEZAS_FLOTA;

/** Lo que el temporal le hace a la luz en cada sitio, y cuánto hay de entrada. */
const PEOR = [
  { agua: 0x2f9a7c, abismo: 0x08303c, base: 0, ojo: 0, noche: 0, fog: 0x2f4c50, sol: 0xe9dca4, zen: 0x0d2028, fogD: 0.0011, luz: 0.5, env: 0.6, key: 0.14, rayos: 0.8 },
  { agua: 0x1f9a60, abismo: 0x062420, base: 0.72, ojo: 0, noche: 1, fog: 0x10222e, sol: 0x7fa2c0, zen: 0x030810, fogD: 0.0012, luz: 0.75, env: 0.7, key: 0.115, rayos: 1.7 },
  { agua: 0x2ab4a4, abismo: 0x083a46, base: 0.1, ojo: 1, noche: 0, fog: 0x2b4652, sol: 0xffdca4, zen: 0x0f2c44, fogD: 0.0009, luz: 0.7, env: 0.7, key: 0.14, rayos: 1 },
];
/** Bajo el agua. */
const MAR = { fog: new THREE.Color(0x0d5a62), sol: new THREE.Color(0x8fe8d0), zen: new THREE.Color(0x0a3c48), fogD: 0.0052 };
const uVel = shared(new THREE.Vector3()), C = new THREE.Color(), lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Una malla de placas sueltas que se colocan solas en el sombreador. */
function placas(n: number, m: THREE.Material, nombre: string, orden = 6) { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position!); g.setAttribute('uv', p.attributes.uv!); g.instanceCount = n; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = false; o.renderOrder = orden; o.name = nombre; return o; }
const hoja = (n: string, suma = true) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending }); m.name = n; m.fog = false; return m; };

/** Aguacero: hilos largos que cruzan de lado, y detrás cortinas enteras que pasan de largo. La lluvia menuda de siempre sigue por debajo. */
function aguacero(agua = false) {
  const m = hoja('aguacero'), S = agua ? 90 : 130, i = instanceIndex, h: V = vec3(hash(i), hash(i.add(9973)), hash(i.add(19937))), cae = agua ? vec3(1.5, 1.1, 2) : vec3(-17, -46, 9), w: V = h.mul(S).add(cae.mul(time)), rel = fract(w.sub(cameraPosition).div(S).add(0.5)).sub(0.5).mul(S), l = length(rel), hay = agua ? uHondo.mul(step(0.01, uHondo)) : step(hash(i.add(11)), uTemp.mul(0.94).add(0.06)).mul(uHondo.oneMinus());
  m.vertexNode = Fn(() => { const vp: V = cameraViewMatrix.mul(vec4(rel.add(cameraPosition), 1)).toVar(), vv: V = cameraViewMatrix.mul(vec4(cae.sub(uVel), 0)).xyz.toVar(), g = positionGeometry.xy, a: V = vp.xyz.add(vv.mul(g.y.mul(agua ? 0.012 : 0.05))).toVar(), d = vv.xy.sub(vp.xy.div(max(vp.z.negate(), 1)).mul(vv.z.negate())), nn = d.div(max(length(d), 0.01)); return cameraProjectionMatrix.mul(vec4(a.xy.add(vec2(nn.y.negate(), nn.x).mul(g.x.mul(l.mul(0.0013).add(0.03)).mul(hay))), a.z, 1)); })();
  const u: V = uv(), f = varying(smoothstep(S * 0.5, S * 0.3, l).mul(smoothstep(7, 18, l)).mul(hay)); m.fragmentNode = vec4(uFogCol.mul(1.8).add(uFogSun.mul(0.4)).add(0.07).mul(smoothstep(0, 0.5, u.x).mul(smoothstep(1, 0.5, u.x))).mul(smoothstep(0, 0.3, u.y).mul(smoothstep(1, 0.7, u.y))).mul(f).mul(agua ? 1.1 : 3.4), 0); return placas(agua ? 2600 : 16000, m, agua ? 'nieve marina' : 'aguacero');
}
/** Cortinas de agua que el viento cruza por delante, entre el mar y el muro de nubes. */
function cortinas() {
  const m = hoja('cortinas', false), S = 420, i = instanceIndex, h = vec2(hash(i.add(41)), hash(i.add(983))), rel = fract(h.mul(S).add(vec2(time.mul(-34), time.mul(20))).sub(cameraPosition.xz).div(S).add(0.5)).sub(0.5).mul(S), l = length(rel), k = smoothstep(S * 0.5, S * 0.32, l).mul(smoothstep(30, 90, l)).mul(smoothstep(0.35, 1, uTemp)).mul(uHondo.oneMinus());
  m.vertexNode = Fn(() => { const g = positionGeometry.xy, c: V = cameraViewMatrix.mul(vec4(rel.x.add(cameraPosition.x), cameraPosition.y.add(18), rel.y.add(cameraPosition.z), 1)); return cameraProjectionMatrix.mul(vec4(c.x.add(g.x.mul(130)).add(g.y.mul(-34)), c.y.add(g.y.mul(120)), c.z, 1)); })();
  const u: V = uv(), q = varying(vec2(k, hash(i.add(3)).mul(40))), r = MOVIL ? nubeEn(vec2(u.x.mul(46).add(q.y), u.y.mul(2.2).add(time.mul(5)).add(q.y)).div(vec2(9, 4))).w.mul(1.7).sub(0.35).clamp(0, 1).mul(nubeEn(vec2(u.x.mul(7).add(q.y), u.y.mul(1.4).add(time.mul(1.6))).div(4)).z.mul(1.7).sub(0.35).clamp(0, 1)) /* dos lecturas del dibujo de nubes en vez de dos ruidos con cuentas: es lo que más pantalla tapa en el temporal */ : n1(vec2(u.x.mul(46).add(q.y), u.y.mul(2.2).add(time.mul(5)).add(q.y))).mul(n1(vec2(u.x.mul(7).add(q.y), u.y.mul(1.4).add(time.mul(1.6))))); m.fragmentNode = vec4(uFogCol.mul(1.15).add(uFogSun.mul(0.16)), smoothstep(0.12, 0.62, r).mul(smoothstep(0, 0.3, u.x).mul(smoothstep(1, 0.7, u.x))).mul(smoothstep(0, 0.25, u.y).mul(smoothstep(1, 0.6, u.y))).mul(q.x).mul(0.4)); return placas(26, m, 'cortinas', 5);
}
/** Espuma arrancada: jirones que saltan de cada cresta y el viento trae hacia la nave. */
function jirones() {
  const O = ondas, N = 480, m = hoja('jirones', false), i = instanceIndex, j = mod(float(i), 3), z = hash(i.add(77)), vida = fract(time.mul(hash(i.add(5)).mul(0.25).add(0.3)).add(z)).toVar(), r = hash(i.add(floor(time.mul(hash(i.add(5)).mul(0.25).add(0.3)).add(z)).mul(131))); // cada vida, otro sitio
  const x0 = r.mul(2).sub(1), x: V = x0.mul(abs(x0)).mul(620).add(TSL.sign(x0).mul(24)), k = floor(hash(i.add(31)).mul(4)).sub(1); let sc: V = float(0), A: V = float(0); for (const q of [0, 1, 2]) { const es = step(abs(j.sub(q)), 0.5), s = O.cresta(k, q); sc = sc.add(es.mul(s)); A = A.add(es.mul(O.amp(s, q))); }
  const viento = O.uF.mul(-1).add(vec3(0.35, 0, 0)), P = Fn(() => { const s = sc.sub(vida.mul(3)).toVar(), y = altura(O, x, s).x.add(O.uN.x); return O.uP.add(O.uF.mul(s.sub(O.uS.x))).add(vec3(O.uF.z.negate(), 0, O.uF.x).mul(x)).mul(vec3(1, 0, 1)).add(vec3(0, y, 0)).add(viento.mul(vida.mul(vida.mul(20).add(24)))).add(vec3(0, sin(vida.mul(2.6)).mul(A.mul(0.22).add(2)), 0)); })();
  const fuerza = smoothstep(4, 20, A).mul(smoothstep(0, 0.12, vida)).mul(smoothstep(1, 0.35, vida)).mul(uHondo.oneMinus()), tam = A.mul(0.42).add(5).mul(vida.mul(1.1).add(0.6)).mul(step(0.004, fuerza));
  m.vertexNode = Fn(() => { const c: V = cameraViewMatrix.mul(vec4(P, 1)), g = positionGeometry.xy, w = cameraViewMatrix.mul(vec4(viento, 0)).xy, e = normalize(w.add(vec2(0.001, 0))); return cameraProjectionMatrix.mul(vec4(c.xy.add(e.mul(g.x.mul(tam).mul(2.1))).add(vec2(e.y.negate(), e.x).mul(g.y.mul(tam))), c.z, 1)); })();
  const u: V = uv(), q = varying(vec2(z.mul(91), fuerza)), d = varying(length(P.sub(cameraPosition))), e1 = espumaEn(vec2(u.x.mul(0.34).add(q.x), u.y.mul(0.5).add(q.x)), 1), e2 = espumaEn(vec2(u.x.mul(0.9).sub(q.x), u.y.mul(1.7)), 1), n = e1.w.mul(0.42).add(e1.z.mul(0.22)).add(e2.z.mul(0.36)), b = length(u.sub(0.5)).mul(2); void nd;
  m.fragmentNode = vec4(uFogCol.mul(1.15).add(uFogSun.mul(e2.x.mul(0.5).add(0.12))), smoothstep(0.3, 0.92, n.mul(smoothstep(1, 0.15, b)).mul(1.5)).mul(q.y).mul(0.62).mul(smoothstep(14, 60, d)).mul(exp(d.mul(-0.0009)))); return placas(N, m, 'jirones', 5);
}
/** Rayos de sol bajo el agua: planchas de luz inclinadas alrededor de la cámara. */
function columnas() {
  const m = hoja('columnas'), S = 260, i = instanceIndex, h = vec2(hash(i), hash(i.add(991))), rel = fract(h.mul(S).sub(cameraPosition.xz).div(S).add(0.5)).sub(0.5).mul(S), l = length(rel), ancho = hash(i.add(7)).mul(9).add(4), k = uHondo.mul(smoothstep(S * 0.5, S * 0.28, l)).mul(smoothstep(9, 34, l));
  m.vertexNode = Fn(() => { const g = positionGeometry.xy, y = uNivel.sub(g.y.oneMinus().sub(0.5).mul(120)), b = vec3(rel.x.add(cameraPosition.x), y, rel.y.add(cameraPosition.z)).sub(uSun.div(max(uSun.y, 0.3)).mul(uNivel.sub(y)).mul(vec3(0.6, 0, 0.6))), c: V = cameraViewMatrix.mul(vec4(b, 1)); return cameraProjectionMatrix.mul(vec4(c.x.add(g.x.mul(ancho).mul(g.y.mul(-0.6).add(1)).mul(step(0.002, k))), c.yz, 1)); })();
  const u: V = uv(), q = varying(vec2(k, hash(i.add(3)).mul(40))), raya = n1(vec2(u.x.mul(6).add(q.y), time.mul(0.35).add(q.y))); m.fragmentNode = vec4(uFogSun.mul(smoothstep(0, 0.35, u.x).mul(smoothstep(1, 0.65, u.x))).mul(raya).mul(pow(u.y, 1.6)).mul(q.x).mul(0.2), 0); return placas(46, m, 'columnas');
}
/** Fondo del mar bajo el tramo sumergido, con la luz de la superficie bailando encima. */
function fondo(t: Taller) {
  const A = t.lv.aguas; if (!A?.length) return null; const P: number[] = [], I: number[] = [], NX = 48, p = new THREE.Vector3();
  for (const a of A) {
    const y0 = p.setFromMatrixPosition(t.marco(a.a)).y, paso = 16, n = Math.ceil((a.z - a.a + 900) / paso), b0 = P.length / 3; let hon = 0; for (let s = a.s0; s < a.s1; s += 20) hon = Math.max(hon, y0 - p.setFromMatrixPosition(t.marco(s)).y);
    for (let i = 0; i <= n; i++) { const s = a.a - 200 + i * paso, M = t.marco(s); for (let j = 0; j <= NX; j++) { const u = (j / NX) * 2 - 1, x = Math.sign(u) * (Math.abs(u) * 130 + Math.abs(u) ** 3 * 420); p.set(x, 0, 0).applyMatrix4(M); const orilla = Math.min(1, Math.max(0, (Math.abs(x) - 30) / 240)), h = fbm(p.x * 0.006, p.z * 0.006, 3, 4) * 46 * (0.35 + orilla) + fbm(p.x * 0.03, p.z * 0.03, 8, 3) * 7 + orilla * orilla * 34; P.push(p.x, y0 - hon - 26 + Math.min(h, 12 + orilla * (hon - 6)), p.z); } }
    const w = NX + 1; for (let i = 0; i < n; i++) for (let j = 0; j < NX; j++) { const q = b0 + i * w + j; I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.MeshBasicNodeMaterial(); m.name = 'fondo'; m.side = THREE.DoubleSide;
  m.colorNode = Fn(() => { const w: V = positionWorld, N = TSL.normalWorld, r = n1(w.xz.mul(0.09).add(vec2(0, n1(w.xz.mul(0.02)).mul(9)))), k1 = float(1).sub(abs(n1(w.xz.mul(0.13).add(time.mul(0.35))).mul(2).sub(1))), k2 = float(1).sub(abs(n1(w.zx.mul(0.17).sub(time.mul(0.28))).mul(2).sub(1))), red = pow(k1.mul(k2), 5).mul(1.9); return mix(vec3(0.16, 0.2, 0.17), vec3(0.42, 0.42, 0.33), r).mul(N.y.mul(0.7).add(0.3)).mul(uFogCol.mul(1.5).add(uFogSun.mul(red.add(0.12)))); })();
  const o = new THREE.Mesh(g, m); o.name = 'fondo'; o.castShadow = false; o.matrixAutoUpdate = false; return o;
}

export const marejada: Mundo = (t) => {
  const { lv, env, root, look } = t, k = Math.max(0, HOURS[8]!.findIndex((h) => h.acts === look.acts)), Q = PEOR[k]!, peor = { fog: new THREE.Color(Q.fog), sol: new THREE.Color(Q.sol).multiplyScalar(0.58), zen: new THREE.Color(Q.zen) };
  const L = [aguacero(), aguacero(true), cortinas(), jirones(), columnas()], f = fondo(t); if (f) { L.push(f as any); const A = lv.aguas!; t.vis.push({ m: f, s0: A[0]!.a + 1000, s1: A.at(-1)!.z }); } for (const o of L) { o.userData.mar = true; root.add(o); } void aguaDe; void dot; void normalize;
  const mueve = flota(t), antes = new THREE.Vector3(); let ta = 0;
  uAgua.value.set(Q.agua); uAbismo.value.set(Q.abismo);
  return (s, seg, cam) => {
    let a = 0; for (const o of lv.olas ?? []) a += Math.max(ampDe(o, s), ampDe(o, s + 260) * 0.8); const h = hondo(lv, s), T = Math.min(1, Math.max(Q.base, (a - 5) / 21)), M = env.mood; uTemp.value = T; uHondo.value = h; uOjo.value = Q.ojo; uNoche.value = Q.noche;
    { const A = lv.aguas?.find((q) => s > q.a && s < q.z); if (A) uNivel.value = ondas.uP.value.y >= -1e8 ? ondas.uN.value.x : 0; }
    uFogCol.value.lerp(peor.fog, T).lerp(MAR.fog, h); uFogSun.value.lerp(peor.sol, T).lerp(MAR.sol, h); uZen.value.lerp(peor.zen, T).lerp(MAR.zen, h); uFogD.value = lerp(lerp(uFogD.value, Q.fogD, T), MAR.fogD, h); uFogH.value = look.fogH * (1 - h) * (1 - T * 0.5);
    M.sunI *= lerp(lerp(1, Q.luz, T), 0.4, h); M.key = lerp(lerp(M.key, Q.key, T), 0.15, h); env.sun.intensity = M.sunI; env.sun.color.lerp(C.copy(MAR.sol), h * 0.8); const e = env.root.parent as THREE.Scene | null; if (e) e.environmentIntensity *= lerp(lerp(1, Q.env, T), 0.8, h);
    env.lluvia = (0.15 + 0.85 * T) * (1 - h); env.rayos = Math.max(0, T - 0.45) * 1.8 * Q.rayos * (1 - h);
    const dt = seg - ta; if (dt > 0.001 && dt < 0.2 && cam.distanceTo(antes) < 60) uVel.value.lerp(C2.copy(cam).sub(antes).divideScalar(dt), 0.3); antes.copy(cam); ta = seg; mueve(s, seg, cam);
  };
};
const C2 = new THREE.Vector3();
