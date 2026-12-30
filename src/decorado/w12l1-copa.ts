// Dosel, su gran momento: el puente se hunde y arrastra al árbol vecino, el de seiscientos metros. Se vence desde detrás por encima de la nave, se queda un instante colgado de sus lianas y cae hacia delante: se cruza su copa por dentro, con sol, y se sale lanzado por el agujero que ha abierto sobre el río.
// Todo va por metros de la nave, contados desde la rama que lanza. El hueco por el que se corre queda libre: 20 m a cada lado, 28 por encima y 18 por debajo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta, Vivo } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import { mulberry } from '../render/geo.ts'; import { lee } from '../render/dibujo-agua.ts'; import { shared } from '../render/shared.ts'; import { uFogCol, uFogSun, uSun, uZen } from '../render/environment.ts';
import { pasa } from '../fx/remate.ts';
import { Madera } from '../render/selva/madera.ts'; import { MATAS, Siembra, uNave } from '../render/selva/hojas.ts'; import { pielHojaGrande } from '../render/selva/hojagrande.ts';
const { abs, attribute, cameraPosition, cos, cross, dot, float, fract, length, max, mix, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, time, uv, varying, vec2, vec3 } = TSL as any; type N = any; type P3 = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, lim = (k: number) => Math.max(0, Math.min(1, k));
/** Metros de copa por dentro, y cuándo se vence, se cuelga y se suelta. */
export const COPA = { largo: 268, vence: -430, cuelga: -215, suelta: -122, toca: -14 };
/** Cuánto le falta para estar tumbado, en radianes, con la nave en el metro `x`. */
export function vuelco(x: number): number {
  if (x < COPA.vence) return 1.46 + 0.006 * Math.sin(x * 0.05); if (x < COPA.cuelga) return 1.46 - 1.06 * Math.pow((x - COPA.vence) / (COPA.cuelga - COPA.vence), 2.1);
  if (x < COPA.suelta) { const u = x - COPA.cuelga, k = u / (COPA.suelta - COPA.cuelga); return 0.4 - 0.05 * k + 0.035 * Math.sin(u * 0.13) * Math.exp(-u / 26); }
  if (x < COPA.toca) return 0.35 * (1 - Math.pow((x - COPA.suelta) / (COPA.toca - COPA.suelta), 2)); const u = x - COPA.toca; return 0.022 * Math.abs(Math.sin(u * 0.055)) * Math.exp(-u / 45);
}
/** El metro de la nave desde la rama, y su altura sin tirones. */
const uX = shared(-9999), uAlto = shared(0), uHojas = shared(0), uRayos = shared(0), uDir = shared(new THREE.Vector3(0, 0, -1)), uLado = shared(new THREE.Vector3(1, 0, 0)), CAJA = vec3(76, 48, 76);

/** Hojas sueltas que llueven alrededor de la cámara, cada una dando vueltas a su aire. Un dibujo. */
function pielLlueve(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const i: N = attribute('iR', 'vec4'), t: N = time.mul(i.w.mul(3).add(2.4)).add(i.w.mul(40)), g: N = positionGeometry;
  const p: N = fract(i.xyz.sub(cameraPosition.add(vec3(sin(t.mul(0.4)).mul(3), time.mul(i.w.mul(7).add(9)), 0)).div(CAJA))).sub(0.5).mul(CAJA), a: N = vec3(cos(t), sin(t).mul(0.6), sin(t.mul(0.7))), b: N = normalize(cross(a, vec3(0.3, 1, 0.2))), l: N = p.length(), e: N = uHojas.mul(i.w.mul(1.1).add(0.8)).mul(smoothstep(5, 13, l));
  m.positionNode = cameraPosition.add(p).add(normalize(a).mul(g.y).add(b.mul(g.x)).mul(e)); const con: N = pow(max(dot(normalize(p), uSun), 0), 2), k: N = varying(vec3(con, i.w, smoothstep(22, 38, l)));
  m.colorNode = mix(mix(vec3(0.05, 0.11, 0.02), vec3(0.3, 0.24, 0.04), k.y).mul(uZen.mul(0.8).add(uFogSun.mul(k.x.mul(1.6).add(0.22)))), uFogCol, k.z.mul(0.7)); return m;
}
/** Los que huyen: cuerpo y dos alas que baten. iA: lado, alto, metro en que sale y cuánto tarda; iB: de dónde a dónde, respecto a la nave, tamaño y fase; iC: color. */
function pielAve(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const A: N = attribute('iA', 'vec4'), B: N = attribute('iB', 'vec4'), C: N = attribute('iC', 'vec3'), g: N = positionGeometry, k: N = uX.sub(A.z).div(A.w).toVar(), kk: N = k.clamp(0, 1), f: N = sin(time.mul(B.w.mul(4).add(11)).add(B.w.mul(30))).toVar(), w: N = abs(g.x);
  const vive: N = smoothstep(0, 0.06, k).mul(smoothstep(1, 0.9, k)), y: N = g.y.add(f.mul(w).mul(0.75)).add(f.mul(w).mul(w).mul(0.2)), o: N = vec3(uNave.x, uAlto, uNave.z).add(uDir.mul(mix(B.x, B.y, kk))).add(uLado.mul(A.x.add(sin(time.mul(1.3).add(B.w.mul(20))).mul(1.6)))).add(vec3(0, 1, 0).mul(A.y.mul(kk.mul(0.5).add(0.6)).add(sin(time.mul(2).add(B.w.mul(9))).mul(1.1))));
  m.positionNode = o.add(uLado.mul(g.x).add(vec3(0, 1, 0).mul(y)).add(uDir.mul(g.z)).mul(B.z).mul(vive)); const l: N = varying(length(o.sub(cameraPosition))), ala: N = varying(w), luz: N = varying(f.mul(g.x.sign()).mul(0.18).add(0.62)), punta: N = smoothstep(0.55, 0.8, ala);
  m.colorNode = mix(mix(C, mix(C.zxy, vec3(0.02, 0.03, 0.05), 0.35), punta).mul(uZen.mul(0.9).add(uFogSun.mul(0.5))).mul(luz), uFogCol, l.mul(-0.0021).exp().oneMinus()); return m;
}
/** Sol que entra por los rotos: cuchillas que miran a la cámara y siguen la dirección del sol. */
function pielRayo(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.fog = false; m.forceSinglePass = true; const i: N = attribute('iR', 'vec4'), g: N = positionGeometry, c: N = i.xyz.add(uSun.mul(g.y.mul(74).add(22))), l: N = normalize(cross(uSun, c.sub(cameraPosition)));
  m.positionNode = c.add(l.mul(g.x.mul(i.w))); const k: N = varying(vec3(g.x, g.y, i.w)), cerca: N = varying(smoothstep(6, 26, length(c.sub(cameraPosition)))), q: N = lee(vec2(k.x.mul(k.z).add(k.z.mul(9)), k.y.mul(9).add(time.mul(0.6))), 9, 60).x;
  m.colorNode = uFogSun.mul(smoothstep(0.5, 0.05, abs(k.x))).mul(smoothstep(-0.5, -0.2, k.y)).mul(smoothstep(0.5, 0.3, k.y)).mul(q.mul(0.9).add(0.25)).mul(cerca).mul(uRayos).mul(0.17); return m;
}
/** El río del claro: cielo y sol en el agua, espuma en las orillas y vetas que corren. */
function pielRio(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; const w: N = positionWorld, u: N = uv(), d: N = w.sub(cameraPosition).toVar(), l: N = length(d).toVar(), v: N = d.div(l).toVar(), p: N = vec2(u.x, u.y.sub(time.mul(9)));
  const A: N = lee(p, 46, 90).toVar(), B: N = lee(p.add(vec2(7, time.mul(-3))), 13, 24).toVar(), n: N = normalize(vec3(A.x.sub(0.5).mul(0.5).add(B.x.sub(0.5).mul(0.35)), 1, A.y.sub(0.5).mul(0.5).add(B.y.sub(0.5).mul(0.35)))).toVar(), r: N = v.sub(n.mul(dot(v, n).mul(2))).toVar(), fr: N = pow(max(dot(v, n).add(1), 0).min(1), 3).mul(0.9).add(0.08);
  const o: N = abs(attribute('aO', 'float')), sol: N = pow(max(dot(r, uSun), 0), 90).mul(3).add(pow(max(dot(r, uSun), 0), 9).mul(0.5)), esp: N = smoothstep(0.8, 1, o.add(B.z.sub(0.5).mul(0.4))).mul(0.6).add(smoothstep(0.7, 0.86, A.z.mul(0.6).add(B.z.mul(0.5))).mul(0.4));
  const c: N = mix(vec3(0.02, 0.075, 0.055), uZen.mul(0.9).add(uFogCol.mul(0.6)), fr).add(uFogSun.mul(sol)).add(uFogCol.add(uFogSun.mul(0.25)).mul(esp).mul(0.7)); m.colorNode = mix(c.mul(pasa(w)), mix(uFogCol, uFogSun, 0.25), l.mul(-0.00042).exp().oneMinus()); return m;
}

export function copa(t: Taller, q: Presta, h: { s: number; y: number; Q: (s: number, x: number, y: number) => P3; mat: (k: string, f: () => THREE.Material) => THREE.Material; corteza: THREE.Material; hoja: THREE.Material }): Vivo {
  const { root } = t, r = mulberry(9041), en = (a: number, b: number) => a + r() * (b - a), V = (z: number, x: number, y: number) => h.Q(h.s + z, x, h.y + y);
  const cuelga = (g: THREE.BufferGeometry, m: THREE.Material, n: string, s0: number, s1: number) => { const k = new THREE.Mesh(g, m); k.name = n; k.matrixAutoUpdate = false; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; root.add(k); t.vis.push({ m: k, s0: h.s + s0, s1: h.s + s1 }); return k; };
  const dir = V(100, 0, 0).sub(V(0, 0, 0)).setY(0).normalize(), lado = V(0, 1, 0).sub(V(0, 0, 0)).setY(0).normalize(), pie = V(-330, -78, -44); uDir.value.copy(dir); uLado.value.copy(lado);
  const giro = () => new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), r() * TAU), W = COPA.largo;

  // --- la madera: el tronco cae por la izquierda, se abre en horca y una de las dos pasa por debajo de la pista; de las dos salen costillas que se cierran por encima
  const M = new Madera(), H = new Siembra(), CO = new Siembra(); M.seed = 23;
  const izq = M.tubo([pie.clone(), V(-190, -68, -26), V(-60, -50, -10), V(40, -41, 2), V(140, -38, 9), V(230, -44, 16), V(320, -66, 30)], (u) => 19 * Math.pow(1 - u, 0.75) + 2.2, 46, 26, { musgo: 0.7 });
  const der = M.tubo([V(-96, -55, -16), V(-50, -30, -42), V(-8, 14, -46), V(40, 42, -26), V(100, 40, -6), V(180, 38, 6), V(262, 50, 20), V(318, 74, 34)], (u) => 9.5 * (1 - u * 0.8), 40, 16, { musgo: 0.75 });
  const mata = (c: P3, e: number, S = H, claro = 0.62) => { const k = en(0.7, 1.3) * claro; S.pon(c, e, giro(), [k * en(0.95, 1.25), k, k * 0.75], 1); };
  // costillas: suben por un lado, cruzan a 33-44 m de la pista y bajan por el otro; cada una torcida a su manera
  for (let i = 0; i < 10; i++) { const z = 2 + i * 27 + en(-4, 4), d = i % 2 ? 1 : -1, sesgo = en(18, 44), a = en(33, 42), R = i % 3 ? en(2.6, 3.8) : en(4.6, 6), p = [V(z - 14, d * 40, 4), V(z, d * 34, 20), V(z + sesgo * 0.3, d * 17, a), V(z + sesgo * 0.6, -d * 8, a + en(1, 6)), V(z + sesgo * 0.85, -d * 29, a - 8), V(z + sesgo, -d * 41, en(2, 12)), V(z + sesgo + 8, -d * 48, -16)];
    const c = M.tubo(p, (u) => R * (1 - u * 0.78), 26, 10, { musgo: 0.8 });
    for (let j = 0; j < 9; j++) { const u = 0.12 + j * 0.095, o = c.getPointAt(u), f = v3(en(-1, 1), en(0.1, 1), en(-1, 1)).normalize(), l = en(9, 20), b = o.clone().addScaledVector(f, l * 0.55).add(v3(0, 2, 0)), e = o.clone().addScaledVector(f, l); M.tubo([o, b, e], (k) => R * 0.26 * (1 - k * 0.8), 5, 5, { musgo: 0.6 }); mata(e, en(5, 9)); if (j % 2) mata(b, en(4, 6)); }
    // lianas que cuelgan por fuera de lo que se corre, y cortinas de hojas en ellas
    for (let j = 0; j < 3; j++) { const x = (j % 2 ? 1 : -1) * en(22, 30), o = V(z + en(0, 24), x, a - en(4, 10)), e = o.clone().add(v3(0, -en(18, 38), 0)); M.liana(o, e, 1.5, 0.28, 6); CO.pon(o, en(9, 15), giro(), [1, 1.05, 0.8], 1); } }
  // ramas que cruzan por los dos lados, cerca y bajas: son las que dan la velocidad
  for (let i = 0; i < 26; i++) { const d = i % 2 ? 1 : -1, z = -8 + i * 10.4, y = en(-14, 22), x = en(23, 27); M.tubo([V(z - 6, d * 41, y - 8), V(z + 4, d * (x + 5), y - 1), V(z + 17, d * x, y + 3), V(z + 32, d * (x + 9), y + 12)], (u) => 1.7 * (1 - u * 0.75), 8, 7, { musgo: 0.8 }); mata(V(z + 32, d * (x + 9), y + 13), en(5, 8)); }
  // el follaje: una funda alrededor del hueco, más cerrada en el medio y con rotos por donde entra el sol; debajo de la pista no hay, para que se vea dónde se pisa
  for (let i = 0; i < 760; i++) { const z = -22 + r() * (W + 26), a = en(-0.78, Math.PI + 0.78), k = z / W, e = en(5, 9.5), capa = r() < 0.6 ? 0 : en(6, 26), claro = Math.sin(z * 0.09 + a * 2.3) + Math.sin(z * 0.041 - a * 3.1) > 1.05; if (claro || r() < smoothK(0.8, 1.05, k) * 0.7) continue;
    const X = 21 + e * 0.95 + capa, Y = 29 + e * 0.95 + capa * 0.8; mata(V(z, Math.cos(a) * X, Math.sin(a) * (Math.sin(a) < 0 ? X : Y)), e, H, capa ? 1.15 : 0.5); }
  for (let i = 0; i < 130; i++) { const a = r() * TAU, k = en(0.1, 1), z = en(-10, 330); mata(V(z, Math.cos(a) * (58 + 26 * k), 12 + Math.sin(a) * (54 + 20 * k)), en(12, 19), H, 1.25); }
  // nidos en tres horquillas: trenzas de ramas, anchos como la nave
  for (const [z, x, y] of [[58, -27, 8], [126, 28, 14], [204, -28, 12]] as const) { const c = V(z, x, y); for (let i = 0; i < 30; i++) { const a = r() * TAU, R = en(3.4, 5), y0 = en(-2, 1), g = en(1.2, 2.4), p = [0, 0.5, 1].map((u) => c.clone().add(v3(Math.cos(a + g * u) * R, y0 + en(-0.6, 0.8), Math.sin(a + g * u) * R))); M.tubo(p, () => en(0.16, 0.34), 5, 4, { musgo: 0.1 }); } M.tubo([c.clone().add(v3(0, -9, 0)).addScaledVector(lado, x > 0 ? 9 : -9), c.clone().add(v3(0, -2.5, 0)), c.clone().add(v3(0, -1.5, 0)).addScaledVector(dir, 3)], () => 2.2, 4, 8, { musgo: 0.8 }); }
  // raíces: arrancadas, con la cepa al aire
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, u = lado.clone().multiplyScalar(Math.cos(a)).add(v3(0, Math.sin(a), 0)), l = en(22, 46), b = pie.clone(); M.tubo([b.clone().addScaledVector(dir, 16).addScaledVector(u, 14), b.clone().addScaledVector(dir, -6).addScaledVector(u, 21), b.clone().addScaledVector(dir, -20).addScaledVector(u, 20 + l * 0.6), b.clone().addScaledVector(dir, -24 - en(0, 16)).addScaledVector(u, 20 + l)], (k) => 5 * (1 - k * 0.88), 10, 8, { musgo: 0.4 }); }

  // --- hojas del tamaño de la nave, con su nervio y su comba: salen de las costillas hacia dentro
  const gG = new THREE.BufferGeometry(); { const P: number[] = [], U: number[] = [], Z: number[] = [], I: number[] = [], nl = 9, na = 6;
    for (let i = 0; i < 150; i++) { const a = en(-0.55, Math.PI + 0.55), z = en(-6, W + 6), L = en(6, 11), w = L * en(0.24, 0.34), X = 22 + L * 0.8, Y = 29 + L * 0.8, o = V(z, Math.cos(a) * X, Math.sin(a) * (Math.sin(a) < 0 ? X : Y)), D = lado.clone().multiplyScalar(-Math.cos(a)).add(v3(0, -Math.sin(a) - 0.25, 0)).addScaledVector(dir, en(-0.9, 0.9)).normalize(), T = v3().crossVectors(D, v3(en(-0.5, 0.5), 1, en(-0.5, 0.5))).normalize(), K = v3().crossVectors(T, D), b = P.length / 3, s = r(), cae = en(0.15, 0.5);
      for (let y = 0; y <= nl; y++) for (let x = 0; x <= na; x++) { const u = y / nl, e = (x / na) * 2 - 1, an = w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.94)), 0.7) * (1 - u * 0.25), p = o.clone().addScaledVector(D, u * L * 0.86).addScaledVector(T, e * an).addScaledVector(K, Math.abs(e) * an * 0.32 + Math.sin(u * 19 + e * 3 + s * 9) * 0.09 * Math.abs(e)); p.y -= cae * L * u * u; P.push(p.x, p.y, p.z); U.push(e, u); Z.push(s); if (y && x) { const j = b + y * (na + 1) + x; I.push(j - na - 2, j - na - 1, j - 1, j - na - 1, j, j - 1); } } }
    gG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gG.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); gG.setAttribute('aZ', new THREE.Float32BufferAttribute(Z, 1)); gG.setIndex(I); gG.computeVertexNormals(); }
  const grande = h.mat('hoja grande', () => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), z: N = attribute('aZ', 'float'), u: N = uv(); m.colorNode = vec3(0.05, 0.12, 0.02); m.emissiveNode = vec3(0, 0, 0); m.positionNode = positionGeometry.add(vec3(sin(time.mul(2.1).add(z.mul(30))), sin(time.mul(3.3).add(z.mul(17)).add(u.y.mul(3))), cos(time.mul(1.7).add(z.mul(23)))).mul(u.y.mul(u.y)).mul(0.55)); pielHojaGrande(m, u, varying(z), float(0)); m.emissiveNode = (m.emissiveNode as any).mul(0.3); m.colorNode = (m.colorNode as any).mul(0.42); return m; });

  const a0 = -900, a1 = 760, cae = [cuelga(M.geo(), h.corteza, 'árbol madre que cae', a0, a1), cuelga(H.malla(MATAS.copa!(), h.hoja).geometry, h.hoja, 'su copa', a0, a1), cuelga(CO.malla(MATAS.colgante!(), h.hoja).geometry, h.hoja, 'sus cortinas', a0, a1), cuelga(gG, grande, 'sus hojas grandes', a0, 420)];
  cae[0]!.receiveShadow = true;
  { const m = new Madera(), y0 = pie.y - 190; m.seed = 31; m.tronco(pie.x, pie.z, y0, 172, 25, { na: 40, nh: 24, raices: 8 }); cuelga(m.geo(), h.corteza, 'cepa', a0, 0); }

  // --- lo que se abre delante: el río y sus dos orillas de copas, hasta donde se pierde la vista
  const L = t.lv.length, o0 = V(W, 0, 0); let bajo = 1e9; for (let s = h.s; s < L; s += 60) bajo = Math.min(bajo, h.Q(s, 0, 0).y - 104); const yr = bajo - 74, eje = (d: number) => o0.clone().addScaledVector(dir, d).addScaledVector(lado, Math.sin(d / 420 + 0.4) * 110 - 40 + d * 0.05).setY(yr);
  { const P: number[] = [], U: number[] = [], O: number[] = [], I: number[] = [], n = 60, w = 4; for (let i = 0; i <= n; i++) { const d = -260 + i * 60, c = eje(d), T = eje(d + 5).sub(eje(d - 5)).normalize(), S = v3(-T.z, 0, T.x), a = 95 + 30 * Math.sin(d / 170); for (let j = 0; j <= w; j++) { const e = (j / w) * 2 - 1; P.push(c.x + S.x * e * a, yr, c.z + S.z * e * a); U.push(e * a, d); O.push(e); if (i && j) { const k = i * (w + 1) + j; I.push(k - w - 2, k - 1, k - w - 1, k - w - 1, k - 1, k); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I); const m = h.mat('río del claro', pielRio); m.side = THREE.DoubleSide; cuelga(g, m, 'río del claro', -500, 1900); }
  const B = new Siembra(); for (let i = 0; i < 620; i++) { const d = -200 + r() * 3100, e = r() < 0.5 ? 1 : -1, k = Math.pow(r(), 1.5), x = 120 + 30 * Math.sin(d / 170) + k * 520, c = eje(d).addScaledVector(lado, e * x), s = en(24, 44); c.y = yr + Math.min(46, 4 + k * 40) + (k > 0.35 ? (k - 0.35) * 170 : 0) - (k > 0.35 && Math.abs(d) < 1700 && x < 260 ? 40 : 0); mata(c, s, B, 1.1); }
  cuelga(B.malla(MATAS.lejos!(), h.hoja).geometry, h.hoja, 'orillas', -500, 1900);

  // al fondo del valle, tres mesas de roca con sus cascadas: cierran la vista y dicen lo lejos que está todo
  for (const [d, x, R, alto] of [[1750, -330, 170, 70], [2150, 150, 210, 130], [1900, 640, 150, 40]] as const) { const p = o0.clone().addScaledVector(dir, d).addScaledVector(lado, x).setY(bajo + 104 + alto), m = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z), f = Math.atan2(-dir.z, -dir.x); t.gigante(t.pilar(R, 560), m, { con: 0 }); for (const g of [-0.7, 0.05, 0.6]) t.cascada(m, Math.cos(f + g) * R * 0.96, -14, Math.sin(f + g) * R * 0.96, en(20, 44), 300, { giro: Math.PI / 2 - f - g, sal: 22 }); t.bruma(p.clone().setY(yr + 40).addScaledVector(dir, -R - 30), R * 2.4, 150, 0.6); }

  // --- lo pequeño: bandadas que huyen, guacamayos que cruzan la copa con la nave, hojas que llueven y sol
  const inst = (base: THREE.BufferGeometry, at: Record<string, [number[], number]>, n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(base.index); g.setAttribute('position', base.attributes.position!); for (const k in at) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(at[k]![0]), at[k]![1])); g.instanceCount = n; return g; };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.1, 0.7, 0.1, 0, 0.1, 0, -0.1, -0.2, -0.1, 0, 0.1, 0, 0, -1.15, 0.55, 0.04, 0.3, 0.5, 0.02, -0.12, 1, 0, 0.02, -0.55, 0.04, 0.3, -0.5, 0.02, -0.12, -1, 0, 0.02, 0.06, 0, -0.2, -0.06, 0, -0.2], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 11, 4, 3, 4, 12, 11, 4, 12, 1, 5, 6, 1, 6, 11, 5, 7, 6, 3, 9, 8, 3, 12, 9, 8, 9, 10]);
    const A: number[] = [], C: number[] = [], K: number[] = [], n1 = 420, n2 = 26; for (let i = 0; i < n1; i++) { const d = r() < 0.5 ? -1 : 1, x = d * en(15, 74); A.push(x, Math.abs(x) < 24 ? en(20, 58) : en(-6, 58), en(-420, -90), en(150, 260)); C.push(en(-40, 10), en(90, 260), en(1.8, 3.4), r()); K.push(...(r() < 0.6 ? [0.75, 0.78, 0.7] : r() < 0.6 ? [0.06, 0.32, 0.1] : [0.6, 0.06, 0.03])); }
    for (let i = 0; i < n2; i++) { const d = i % 2 ? 1 : -1; A.push(d * en(12.5, 19), en(4, 17), en(-70, 60), en(190, 290)); C.push(en(8, 30), en(60, 150), en(1.6, 2.2), r()); K.push(...([[0.85, 0.05, 0.02], [0.02, 0.22, 0.8], [0.9, 0.55, 0.03]] as const)[i % 3]!); }
    cuelga(inst(g, { iA: [A, 4], iB: [C, 4], iC: [K, 3] }, n1 + n2), h.mat('los que huyen', pielAve), 'los que huyen', -440, 380); }
  { const g = new THREE.BufferGeometry(), n = 620; g.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.6, 0, 0.22, 0, 0, 0, 0.62, 0, -0.22, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); cuelga(inst(g, { iR: [Array.from({ length: n * 4 }, () => r()), 4] }, n), h.mat('llueven hojas', pielLlueve), 'llueven hojas', -5400, 1900); }
  { const R: number[] = [], n = 15; for (let i = 0; i < n; i++) { const p = V(14 + i * 19, en(-24, 24), en(-12, 0)); R.push(p.x, p.y, p.z, en(5, 13)); } const k = cuelga(inst(new THREE.PlaneGeometry(1, 1, 1, 6), { iR: [R, 4] }, n), h.mat('sol por los rotos', pielRayo), 'sol por los rotos', -60, 520); k.renderOrder = 4; }

  q.remate({ at: h.s + COPA.toca, dentro: W - COPA.toca - 6, voz: 'tierra', cristal: 'agua', cuanto: 0.45, tinte: [0.97, 1, 0.84], dentroLuz: 0.7, luz: 0.8, sacude: 1.15, foto: 0.42 });
  const A = new THREE.Matrix4(), Pm = new THREE.Matrix4().makeTranslation(pie.x, pie.y, pie.z), Bm = new THREE.Matrix4().makeTranslation(-pie.x, -pie.y, -pie.z), tierra = new THREE.Color(0.34, 0.27, 0.17), verde = new THREE.Color(0.3, 0.36, 0.12), agua = new THREE.Color(0.8, 0.88, 0.86); let antes = 1e9;
  const nube = (p: P3, n: number, col: THREE.Color, size: number, sube: number, spread = 14) => q.polvo.P.emit({ p, n, v: v3(0, sube, 0), vel: 15, spread, color: col, alpha: 0.2, size, life: 2.4, drag: 0.8 } as any);
  return { mueve: (s) => {
    const x = s - h.s; uX.value = x; uAlto.value = Math.abs(uNave.value.y - uAlto.value) > 40 ? uNave.value.y : uAlto.value + (uNave.value.y - uAlto.value) * 0.06;
    uHojas.value = 0.22 + 0.2 * lim((x + 420) / 200) * lim((700 - x) / 260) + 0.45 * lim((x + 30) / 30) * lim((400 - x) / 160); uRayos.value = lim((x + 20) / 60) * lim((500 - x) / 160);
    if (x < a0 || x > a1) { antes = x; return; }
    A.makeRotationAxis(lado, vuelco(x)).multiply(Bm).premultiply(Pm); for (const m of cae) { m.matrix.copy(A); m.matrixWorldNeedsUpdate = true; }
    if (x > antes && x - antes < 40) { const cruza = (z: number) => antes < z && x >= z;
      if (cruza(COPA.vence + 8)) { q.suena('crujido', -0.6, 120); q.tiembla(0.5); for (let i = 0; i < 5; i++) nube(V(-330 + i * 9, -60 + i * 5, -34), 70, tierra, 5, 12); }
      if (cruza(COPA.cuelga)) { q.suena('crujido', 0, 40); q.suena('boom', 0, 200); q.tiembla(0.9); } if (cruza(COPA.suelta)) { q.suena('crujido', 0.4, 20); q.suena('collapse', -0.3, 120); q.tiembla(0.7); }
      if (cruza(COPA.toca)) { q.suena('collapse', 0, 15); q.suena('boom', 0, 30); for (let i = 0; i < 9; i++) for (const d of [-1, 1]) nube(V(i * 28, d * 27, -10), 46, i % 2 ? verde : tierra, 4, 7, 9); }
      if (cruza(W - 20)) { q.suena('boom', 0, 120); for (let i = 0; i < 6; i++) for (const d of [-1, 1]) nube(V(W + 40 + i * 14, d * (34 + i * 7), -52), 90, agua, 5, 34, 12); } }
    antes = x;
  } };
}
function smoothK(a: number, b: number, v: number) { const k = lim((v - a) / (b - a)); return k * k * (3 - 2 * k); }
