// Primera huella: el río donde se hunde la quitanieves, la cascada helada que se raja mientras se baja por ella, el paso de los renos y los troncos que caen.
// Todo va en función del metro de la nave: al reaparecer y en la repetición sale igual. Los metros salen de las secciones del mapa.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Propio, Sitio } from '../render/propio.ts';
import type { Level } from '../sim/types.ts';
import { cascadaRota } from './w14l1-cascada.ts';
import { uFogCol, uFogSun, uSun, uZen } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { hielo as cala, normalHielo } from '../render/hielo.ts';
import { trunk } from '../render/mega.ts';
import { shared } from '../render/shared.ts';
const { abs, attribute, cameraPosition, dFdx, dFdy, dot, float, instanceIndex, length, mat2, max, mix, mx_noise_float, normalWorld, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, time, uv, varying, vec2, vec3 } = TSL as any;
type V = any; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const uS = shared(-1e6);
const seccion = (lv: Level, n: string) => { const i = lv.sections.findIndex((q) => q.name === n); return [lv.sections[i]!.s, lv.sections[i + 1]?.s ?? lv.length] as [number, number]; };
/** Los tres claros: río, cascada y renos con troncos. Ahí el bosque se aparta. */
const claros = (lv: Level) => [seccion(lv, 'El río'), [seccion(lv, 'La cascada')[0] - 30, seccion(lv, 'La cascada')[1] - 20], [seccion(lv, 'El paso de los renos')[0] + 10, seccion(lv, 'Troncos')[1] - 30]] as [number, number][];
export const sitio: Sitio = { estorba: (lv, cu) => { const o = new Float64Array(12), L: { p: THREE.Vector3; r: number }[] = []; claros(lv).forEach(([a, z], i) => { for (let s = a + 5; s < z; s += 26) for (const x of i === 1 ? [-84, -56, -28, 0, 28, 56, 84] : [-36, 0, 36]) { cu.at(s, x, 0, o as any, true); L.push({ p: v3(o[0], o[1]! - (i === 1 ? 14 : 6), o[2]), r: i === 1 ? 38 : 28 }); } }); return L; } };

const monta: Propio = (t, q) => {
  const lv = t.lv, R = mulberry(48), tirar: { dispose(): void }[] = [], mats = (t.env as any).mats, [rio, cas, cla] = claros(lv) as [[number, number], [number, number], [number, number]], o3 = v3();
  const en = (r: number, z: number) => r + R() * (z - r), pt = (s: number, x: number, y: number) => o3.setFromMatrixPosition(t.marco(s, x, t.hy(Math.min(lv.length, s)) + y));
  /** Manta apoyada en la pista: `alto(s, x)` respecto a la calzada. */
  const manta = (a: number, z: number, xs: number[], paso: number, alto: (s: number, x: number) => number, m: THREE.Material, n: string) => {
    const P: number[] = [], U: number[] = [], I: number[] = [], K = xs.length; for (let s = a, j = 0; s <= z + 0.1; s += paso, j++) for (let i = 0; i < K; i++) { const p = pt(s, xs[i]!, alto(s, xs[i]!)); P.push(p.x, p.y, p.z); U.push(xs[i]!, s); if (i && j) { const c = (j - 1) * K + i - 1; I.push(c, c + 1, c + K, c + 1, c + K + 1, c + K); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.name = n; o.receiveShadow = true; t.root.add(o); tirar.push(g, m); return o;
  };
  const w: V = positionWorld, ojo: V = normalize(w.sub(cameraPosition)), sol: V = max(dot(ojo, uSun), 0), u: V = uv(), ambiente: V = uZen.mul(0.26).add(uFogCol.mul(0.12));
  const nieve = () => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), n: V = mats.tri('snow', { tile: 9, bump: 0.25 }), c: V = mix(vec3(0.6, 0.72, 0.9), vec3(0.9, 0.93, 0.97), mx_noise_float(w.mul(0.07)).mul(0.5).add(0.5)).mul(n.col.g.mul(0.3).add(0.78)).toVar(); // sastrugi: lomos afilados que peina el viento, valles azules, ráfagas de polvo a ras y brillo de cristales
    const v: V = w.xz.mul(mat2(0.94, 0.34, -0.34, 0.94)).toVar(), lomo = (k: number, z: number): V => abs(mx_noise_float(vec3(v.mul(vec2(0.055, 0.21)).mul(k), z))).oneMinus(), L: V = lomo(1, 1).mul(0.65).add(lomo(2.7, 4).mul(0.35)).toVar(), cerca: V = smoothstep(170, 40, length(w.sub(cameraPosition))).toVar();
    const raf: V = smoothstep(0.12, 0.62, mx_noise_float(vec3(v.x.mul(0.05).sub(time.mul(0.9)), v.y.mul(0.5), time.mul(0.25))).add(mx_noise_float(vec3(v.x.mul(0.016).sub(time.mul(0.3)), v.y.mul(0.05), 7)).mul(0.7))).toVar(), chispa: V = smoothstep(0.62, 0.8, mx_noise_float(w.mul(9))).mul(smoothstep(50, 12, length(w.sub(cameraPosition)))).mul(pow(sol, 2).add(0.25));
    const cs: V = mix(c.mul(mix(vec3(0.5, 0.64, 0.86), vec3(1.06, 1.04, 1), smoothstep(0.55, 0.95, L))), vec3(0.95, 0.96, 1), raf.mul(0.55)).toVar(); m.colorNode = cs; m.normalNode = normalize(n.nrm.add(vec3(dFdx(L), dFdy(L), 0).mul(cerca).mul(-1.6).clamp(-0.5, 0.5))); m.roughnessNode = mix(float(0.84), float(0.5), smoothstep(0.85, 0.97, L)); m.emissiveNode = cs.mul(ambiente).add(uFogSun.mul(chispa).mul(1.4)).add(uFogSun.mul(raf).mul(pow(sol, 2)).mul(0.12)); (m as any).receivedShadowPositionNode = w.add(vec3(0, 1, 0).mul(length(w.sub(cameraPosition)).mul(0.008).add(0.6).min(2.4))).add(uSun.mul(length(w.sub(cameraPosition)).mul(0.03).add(0.8).min(6))); m.name = 'nieve del claro'; return m; };

  // ----- el río: hielo negro con grietas, nieve en la orilla, placas sueltas que se hunden a tu paso
  const ANCHO = [-66, -54, -46, -38, -28, -18, -8, 0, 8, 18, 28, 38, 46, 54, 66];
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), lago: V = smoothstep(cas[0] + 470, cas[0] + 480, u.y).mul(48), orilla: V = smoothstep(25, 40, abs(u.x).sub(lago).add(mx_noise_float(w.mul(0.11)).mul(8))).toVar(), rota: V = smoothstep(50, -40, u.y.sub(uS)).toVar(), calva: V = smoothstep(0.1, 0.5, mx_noise_float(vec3(u.mul(vec2(0.09, 0.03)), 3)).add(mx_noise_float(vec3(u.mul(vec2(0.4, 0.16)), 5)).mul(0.4))).toVar();
    // hielo negro con hondura: fracturas, burbujas y la corriente por debajo; las grietas se abren al acercarte tú
    const I = cala({ u, hondo: 3.4, escala: 3, pasos: 5, grietas: rota.mul(1.1).add(0.7), rayas: 0.7, burbujas: 1, sueltas: true, escarcha: calva.mul(0.9).add(0.15), polvo: 1, viento: [7, -5], borde: float(99), alcance: [190, 60], fondo: (p: V) => { const c: V = mx_noise_float(vec3(p.x.mul(0.16), p.y.mul(0.05).add(time.mul(0.5)), 2)); return mix(vec3(0.004, 0.03, 0.05), vec3(0.03, 0.2, 0.24), smoothstep(-0.1, 0.6, c)); } }), claro: V = vec3(0.84, 0.89, 0.96);
    m.colorNode = mix(I.col, claro, orilla); m.roughnessNode = mix(I.rough, float(0.82), orilla); m.normalNode = normalHielo(I.nxy.mul(orilla.oneMinus()), u);
    m.emissiveNode = mix(I.em.mul(uFogCol.mul(0.55).add(uZen.mul(0.5))).add(uFogSun.mul(pow(sol, 6).mul(0.35)).add(uFogCol.mul(0.16)).mul(pow(max(dot(ojo.negate(), normalWorld), 0).oneMinus(), 3))), claro.mul(ambiente), orilla); m.name = 'río del claro';
    manta(rio[0] - 20, rio[1] + 20, ANCHO, 10, (s, x) => { const a = Math.abs(x), punta = Math.min(sm(rio[0] - 20, rio[0] + 30, s), sm(rio[1] + 20, rio[1] - 30, s)); return -2.6 + sm(26, 46, a) * 2.5 - sm(50, 66, a) * 16 - (1 - punta) * 12; }, m, 'río del claro');
    // y el lago al que se sale por el arco de la cascada
    const l0 = cas[0] + 500, l1 = cas[1] + 40; manta(l0, l1, [-150, -120, -96, -76, -60, -44, -28, -14, 0, 14, 28, 44, 60, 76, 96, 120, 150], 10, (s, x) => { const a = Math.abs(x), punta = Math.min(sm(l0, l0 + 40, s), sm(l1, l1 - 50, s)); return -3 + sm(70, 100, a) * 3 - sm(120, 150, a) * 20 - (1 - punta) * 11; }, m, 'lago de la salida'); }
  const hielo = (n: string) => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), p: V = positionGeometry, a: V = mx_noise_float(vec3(p.x.mul(1.3), p.y.mul(0.12), p.z.mul(1.3))), b: V = smoothstep(0, 0.55, a.add(normalWorld.y.mul(0.5))).toVar(), f: V = pow(abs(dot(normalWorld, ojo)).oneMinus(), 3); m.colorNode = mix(vec3(0.12, 0.42, 0.62), vec3(0.86, 0.94, 1), b); m.roughnessNode = mix(float(0.14), float(0.6), b); m.emissiveNode = mix(vec3(0.02, 0.2, 0.34), vec3(0.2, 0.36, 0.44), b).mul(uFogCol.mul(0.8).add(uZen.mul(0.4))).add(uFogSun.mul(pow(sol, 3).mul(0.4).add(f.mul(0.25)))); m.name = n; tirar.push(m); return m; };
  const trozo = (r: number, y: number, k: number) => { const g = new THREE.CylinderGeometry(r, r * 0.9, y, k, 1), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), e = 1 + 0.28 * Math.sin(a * 2 + k) + 0.16 * Math.sin(a * 5 + 1); p.setX(i, p.getX(i) * e); p.setZ(i, p.getZ(i) * e); } const s = g.toNonIndexed(); g.dispose(); s.computeVertexNormals(); return s; };
  /** Lo que se mueve pieza a pieza: matriz de reposo y una función del metro de la nave. Solo se tocan las que están cerca. */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = v3(), Z = v3(), nada = new THREE.Matrix4().makeScale(0, 0, 0), sueltas: ((s: number) => void)[] = [];
  const coro = <X extends { s: number; M: THREE.Matrix4 }>(g: THREE.BufferGeometry, m: THREE.Material, L: X[], antes: number, tras: number, pon: (x: X, d: number) => void, sombra = false) => { const im = new THREE.InstancedMesh(g, m, L.length), s0 = Math.min(...L.map((x) => x.s)) - antes, s1 = Math.max(...L.map((x) => x.s)) + tras; im.frustumCulled = false; im.castShadow = sombra; im.receiveShadow = true; im.name = 'suelto ' + m.name; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.root.add(im); tirar.push(g, im); L.forEach((_, i) => im.setMatrixAt(i, nada)); sueltas.push((s) => { const v = im.visible = s > s0 && s < s1; if (!v) return; L.forEach((x, i) => { const d = s - x.s; if (d < -antes || d > tras) { im.setMatrixAt(i, nada); return; } pon(x, d); im.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), Z).premultiply(x.M)); }); im.instanceMatrix.needsUpdate = true; }); return im; };
  const bloque = hielo('placas del río');
  coro(trozo(1, 1, 9), bloque, Array.from({ length: 70 }, (_, i) => { const s = rio[0] + 90 + ((rio[1] - rio[0] - 110) * i) / 70, d = i % 2 ? 1 : -1, r = en(3, 7.5); return { s, M: t.marco(s, d * en(19 + r, 34), t.hy(s) - 2.1), d, r, a: R() * 6, k: en(0.6, 1.3) }; }), 420, 260, (x, d) => { const k = sm(-50, 40, d) * x.k, baja = Math.max(0, d - 30) * 0.02; P.set(0, 0.35 + k * 1.1 - baja, 0); E.set(k * 0.3, x.a, x.d * k * 0.42); Z.set(x.r, 1.1, x.r); });
  // el faro de la quitanieves, que se va hundiendo río abajo
  const faro = (() => { const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), c: V = u.sub(0.5).mul(2), l: V = length(c); m.colorNode = mix(vec3(1, 0.5, 0.16), vec3(1, 0.92, 0.7), smoothstep(0.5, 0, l)).mul(smoothstep(1, 0, l).pow(2)).mul(mx_noise_float(vec3(c.mul(2.2), time.mul(0.8))).mul(0.35).add(0.75)).mul(1.7); m.opacityNode = float(1); m.fog = false; m.name = 'faro hundido'; const o = new THREE.Mesh(g, m); o.name = 'faro hundido'; o.matrixAutoUpdate = false; o.frustumCulled = false; o.renderOrder = 2; t.root.add(o); tirar.push(g, m); return o; })();

  const arco = cas[0] + 511;
  // ----- la cascada, entera, en su fichero
  const rota = cascadaRota(t, q, { labio: cas[0] + 90, golpe: cas[0] + 216, arco });

  // ----- el claro: nieve a la altura de la pista, con la manada y los troncos encima
  manta(cla[0] - 40, cla[1] + 30, [-84, -68, -56, -44, -32, -22, -14, 0, 14, 22, 32, 44, 56, 68, 84], 9, (s, x) => { const a = Math.abs(x), p = sm(cla[0] - 40, cla[0] + 40, s) * sm(cla[1] + 30, cla[1] - 40, s); return -2.9 + fbm(x * 0.05, s * 0.02, 4, 2) * 3.4 * sm(17, 40, a) - sm(56, 84, a) * 18 - (1 - p) * 13; }, nieve(), 'claro');
  const hueco = (() => { const [a, z] = seccion(lv, 'El paso de los renos'), F = lv.blocks.filter((b) => b.role === 'floor' && b.s1 > a && b.s0 < z).sort((p, q) => p.s0 - q.s0), H: number[] = []; let e = F[0]!.s1; for (const b of F) { if (b.s0 > e + 30) H.push((b.s0 + e) / 2); e = Math.max(e, b.s1); } return H; })();
  const reno = renos(), mr = reno.m; tirar.push(reno.g, mr);
  const manada = Array.from({ length: 40 }, (_, i) => { const h = i % 2, sH = hueco[Math.min(h, hueco.length - 1)]!; return { s: sH, M: new THREE.Matrix4(), d: h ? -1 : 1, u: (Math.floor(i / 2) - 9) * 4.3 + en(-1.2, 1.2), z: en(-9, 9) }; }), A = v3(), B = v3();
  // vienen en paralelo por un lado, tuercen y cruzan por el hueco
  const camino = (x: { s: number; d: number; z: number }, k: number, p: THREE.Vector3) => { const c = 40, giro = 14; let X: number, S: number; if (k > -c + giro) { X = -x.d * k; S = x.s + x.z; } else if (k > -c - giro) { const e = (k + c + giro) / (2 * giro); X = x.d * (c - giro * e * e * 0.98); S = x.s + x.z - giro * (1 - e) * (1 - e); } else { X = x.d * c; S = x.s + x.z - giro + (k + c + giro); } const a = Math.abs(X); return p.setFromMatrixPosition(t.marco(S, X, t.hy(x.s) - 2.7 - sm(56, 84, a) * 18)); };
  coro(reno.g, mr, manada, 520, 170, (x, d) => { const k = d * 0.42 + 6 + x.u; camino(x, k, A); camino(x, k + 1.5, B); P.copy(A); E.set(0, Math.atan2(A.x - B.x, A.z - B.z), 0); Z.setScalar(2.1); }, true);
  // troncos: se inclinan dos segundos antes y caen atravesados
  const palos = lv.blocks.filter((b) => b.propio && b.role === 'wall').map((b) => { const entero = b.x1 - b.x0 > 26, lado = !entero && b.x1 > 12 ? -1 : 1, r = entero ? 0.95 : 2.4; return { s: b.s0 + 2, M: t.marco(b.s0 + 2, lado > 0 ? b.x0 - 9 : b.x1 + 9, b.y0 - r - (entero ? 0 : 0.1)), r, lado, entero, L: b.x1 - b.x0 + (entero ? 24 : 9), x: (b.x0 + b.x1) / 2, y: b.y0 }; });
  const gt = (() => { const L: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.72, 1, 1, 12, 6).translate(0, 0.5, 0).toNonIndexed()]; for (let i = 0; i < 9; i++) L.push(new THREE.CylinderGeometry(0.05, 0.16, 1.7, 5).translate(0, 0.85, 0).rotateZ(1.1).rotateY(i * 2.4).scale(1, 0.045, 1).translate(0, 0.42 + i * 0.06, 0).toNonIndexed()); const g = mergeGeometries(L)!; for (const x of L) x.dispose(); return g; })();
  const mt = new THREE.MeshStandardNodeMaterial(), sn: V = smoothstep(0.62, 0.85, normalWorld.y.add(mx_noise_float(w.mul(0.9)).mul(0.5))), ct: V = mix(mix(vec3(0.07, 0.045, 0.03), vec3(0.3, 0.2, 0.13), mx_noise_float(positionGeometry.mul(vec3(9, 1.4, 9))).mul(0.5).add(0.5)), vec3(0.84, 0.89, 0.96), sn); mt.colorNode = ct; mt.roughnessNode = float(0.88); mt.emissiveNode = ct.mul(ambiente); mt.name = 'troncos'; tirar.push(mt);
  const cae = (x: { r: number; L: number; lado: number }, d: number) => { const k = Math.min(1, Math.max(0, (d + 250) / 150)); P.set(0, 0, 0); E.set(0, 0, -x.lado * (0.06 + (Math.PI / 2 - 0.06) * k * k)); Z.set(x.r, x.L, x.r); };
  if (palos.length) coro(gt, mt, palos, 560, 120, cae, true); const altos = palos.filter((x) => x.entero); if (altos.length) coro(copa(), pinocha(ambiente, tirar), altos, 560, 120, (x, d) => { cae(x, d); Z.set(1, 1, 1); }, true);

  const NP = v3(), NV = v3(0, 5, 0), NC = new THREE.Color(0.86, 0.92, 1);
  // ----- golpes que se oyen, cada uno en su metro
  const golpes: [number, string, number, number, number][] = [[rio[0] - 60, 'crujido', 0, 30, 0.35], [rio[0] + 60, 'crujido', 0.4, 14, 0.2], ...palos.map((p) => [p.s - 100, 'crujido', -0.5, 12, 0.5] as [number, string, number, number, number])]; let antes = -1e9;
  return {
    mueve(s, seg, cam) {
      rota.mueve(s, seg, cam);
      uS.value = s; for (const f of sueltas) f(s);
      const v = s > rio[0] - 200 && s < rio[1] + 60; faro.visible = v; if (v) { const z = rio[0] + 125 + Math.max(0, s - rio[0]) * 0.22, k = sm(rio[0] + 420, rio[0] + 200, s) * sm(rio[0] - 40, rio[0] + 30, s); faro.matrix.copy(t.marco(z, -5, t.hy(z) + 0.09)).scale(Z.set(24 * k + 0.01, 1, 40 * k + 0.01)); }
      if (s > antes && s < antes + 60) { for (const x of palos) if (x.s - 100 > antes && x.s - 100 <= s) for (const e of [-1, 0, 1]) { NP.setFromMatrixPosition(t.marco(x.s, x.x + e * 9, x.y)); q.polvo.P.emit({ p: NP, n: 34, v: NV, vel: 8, spread: 4, color: NC, size: 0.12, life: 1.3, grav: 9, drag: 0.8, stretch: 0.01 }); }
        for (const [g, n, p, d, k] of golpes) if (g > antes && g <= s) { q.suena(n, p, d); q.tiembla(k); if (k > 0.6) q.empuja(0.4); } } antes = s;
    },
    tira() { rota.tira(); for (const x of tirar) x.dispose(); },
  };
};
/** La copa del abeto que cae: faldones de rama caídos, más allá del borde de la pista. En metros a lo largo del tronco. */
function copa() {
  const L: THREE.BufferGeometry[] = [], R = mulberry(77); for (let i = 0; i < 9; i++) { const y = 43 + i * 2.1, r = 5.6 * (1 - i / 10.5) + 0.6, g = new THREE.ConeGeometry(r, 4.6, 22, 3, true).toNonIndexed(), p = g.attributes.position!; for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), f = (2.3 - p.getY(k)) / 4.6, e = 1 + f * (0.3 * Math.sin(a * 7 + i) + 0.2 * Math.sin(a * 13 + i * 2)); p.setXYZ(k, p.getX(k) * e, p.getY(k) - f * f * 1.4 * (1 + 0.5 * Math.sin(a * 9 + i)), p.getZ(k) * e); } g.rotateY(R() * 6).translate(0, y, 0); g.computeVertexNormals(); L.push(g); }
  const g = mergeGeometries(L)!; for (const x of L) x.dispose(); return g;
}
function pinocha(ambiente: V, tirar: { dispose(): void }[]) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), p: V = positionGeometry, n: V = mx_noise_float(p.mul(vec3(3.1, 1.2, 3.1))), sn: V = smoothstep(-0.1, 0.4, abs(normalWorld.y).add(n.mul(0.9)).add(mx_noise_float(p.mul(0.7)).mul(0.5))), c: V = mix(mix(vec3(0.015, 0.05, 0.035), vec3(0.06, 0.13, 0.07), n.mul(0.5).add(0.5)), vec3(0.86, 0.91, 0.97), sn); m.colorNode = c; m.roughnessNode = float(0.9); m.emissiveNode = c.mul(ambiente).mul(1.3); m.name = 'copa caída'; tirar.push(m); return m;
}
/** Un reno al galope: cuerpo, cuello, patas y cuerna en una malla; las patas las mueve la gráfica. */
function renos() {
  const L: THREE.BufferGeometry[] = [], pon = (P: number[][], r: (t: number) => number, seg: number, rad: number, k: [number, number, number, number]) => { const c = trunk(P.map((p) => v3(p[0], p[1], p[2])), r, seg, rad, 0.02, 3), g = c.toNonIndexed(), n = g.attributes.position!.count, A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set(k, i * 4); g.setAttribute('aP', new THREE.BufferAttribute(A, 4)); c.dispose(); L.push(g); };
  pon([[0, 1.3, 1], [0, 1.42, 0.7], [0, 1.36, 0], [0, 1.4, -0.6], [0, 1.36, -0.95]], (t) => 0.13 + 0.25 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)), 0.6), 8, 7, [0, 0, 0, 0]); pon([[0, 1.45, -0.75], [0, 1.72, -1.15], [0, 1.92, -1.42]], (t) => 0.27 - t * 0.11, 4, 6, [0, 0, 0, 1]); pon([[0, 1.95, -1.3], [0, 1.95, -1.55], [0, 1.82, -1.92]], (t) => 0.16 - t * 0.075, 3, 6, [0, 0, 0, 0]);
  for (const d of [-1, 1]) { for (const [z, f] of [[-0.62, d * 0.35], [0.72, Math.PI + d * 0.35]] as const) pon([[d * 0.2, 1.3, z], [d * 0.2, 0.72, z], [d * 0.2, 0.05, z]], (t) => 0.125 - Math.min(0.08, t * 0.13), 4, 5, [f, 1.3, 1, 0]); pon([[d * 0.09, 2.04, -1.4], [d * 0.34, 2.4, -1.2], [d * 0.5, 2.85, -1.25], [d * 0.36, 3.2, -1.5]], (t) => 0.05 - t * 0.025, 5, 4, [0, 0, 0, 1]); pon([[d * 0.34, 2.4, -1.2], [d * 0.42, 2.7, -1.65]], () => 0.03, 2, 4, [0, 0, 0, 1]); }
  const g = mergeGeometries(L, false)!; for (const x of L) x.dispose(); const m = new THREE.MeshStandardNodeMaterial(), a: V = attribute('aP', 'vec4'), p: V = positionGeometry, fa: V = time.mul(11.5).add(float(instanceIndex).mul(2.4)), an: V = sin(fa.add(a.x)).mul(0.85).mul(a.z), y0: V = p.y.sub(a.y);
  m.positionNode = positionLocal.add(vec3(0, abs(an).mul(abs(y0)).mul(0.5).add(max(sin(fa), 0).mul(0.9)), 0)); const c: V = mix(vec3(0.15, 0.1, 0.075), vec3(0.62, 0.56, 0.5), varying(a.w)); m.colorNode = c; m.roughnessNode = float(0.9); m.emissiveNode = c.mul(uZen.mul(0.3).add(uFogCol.mul(0.15))).add(uFogSun.mul(pow(max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0), 6).mul(0.2))); m.name = 'renos del claro';
  return { g, m };
}
export default monta;
