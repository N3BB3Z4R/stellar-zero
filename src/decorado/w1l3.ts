// Carriles sueltos (w1l3): las medusas, el trono de la Reina y el arco que cae para hacer de rampa.
// Todas las medusas son dos mallas repetidas (campana y tentáculos): las que se pisan toman sitio, compás y altura de los suelos con `propio`; las de adorno, más grandes, van a su aire. Laten en el sombreador con el reloj de la partida: lo que se ve es lo que se pisa.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Block } from '../sim/types.ts';
import type { Propio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import { uFogCol, uFogD, uFogSun, uSun } from '../render/environment.ts';
import { prep, trunk, v3, type Part } from '../render/mega.ts';
import { mulberry } from '../render/geo.ts';
import { shared } from '../render/shared.ts'; import { MOVIL } from '../render/movil.ts';
import { blockOffset } from '../sim/sim.ts';
import { Madre } from '../render/madre.ts';
const { abs, atan, attribute, cameraPosition, clamp, cos, cross, dFdx, dFdy, dot, exp, float, Fn, fract, length, max, mix, normalize, normalView, output, positionGeometry, positionLocal, positionPrevious, positionViewDirection, positionWorld, pow, sin, smoothstep, step, varying, vec3, vec4 } = TSL as any;
type V = any; const TAU = Math.PI * 2;

/** Medidas de la campana que se pisa, en metros: llana hasta 25, borde a 32. */
/** Aumento de las que se pisan. */ const E = 1.35;
const PERFIL: [number, number][] = [[0, 0], [5, 0], [10, 0], [15, 0], [20, 0], [23, -0.06], [25, -0.35], [27, -1.2], [29, -3], [30.8, -6], [32, -10], [32.2, -14], [31.2, -18], [30, -20.5]];
const uB = shared(0), /** el del fotograma anterior, para la velocidad */ uBa = shared(0), /** dónde y hace cuánto se ha caído en una campana: x, z, segundos y cuál */ uToque = shared(new THREE.Vector4(0, 0, 99, -1));

function campana() {
  const na = MOVIL ? 48 : 72, p: number[] = [], u: number[] = [], ix: number[] = [], m = PERFIL.length;
  PERFIL.forEach(([r, y], j) => { for (let i = 0; i <= na; i++) { const a = (i / na) * TAU, o = j > m - 3 ? (j - m + 3) / 2 : 0, f = 1 + 0.018 * Math.cos(a * 16) * Math.max(0, (j - 7) / (m - 8)); p.push(Math.sin(a) * r * f, y + o * 1.5 * Math.cos(a * 16), Math.cos(a) * r * f); u.push(j / (m - 1), i / na); } });
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Tentáculos del borde y cuatro brazos con volantes. `aH`: cuánto baja (0 a 1), semilla, si es brazo y a qué lado del filo. Delante y detrás no hay ninguno: por ahí pasa la pista bajo la madre. */
function tentaculos() {
  const J = MOVIL ? 6 : 10, Q = 3, A = MOVIL ? 30 : 38, W = MOVIL ? 2 : 4;
  const p: number[] = [], n: number[] = [], h: number[] = [], ix: number[] = [], R = mulberry(77), pon = (x: number, y: number, z: number, nx: number, nz: number, t: number, s: number, b: number, l: number) => { p.push(x, y, z); n.push(nx, 0, nz); h.push(t, s, b, l); };
  for (let k = 0; k < 30; k++) { const a = ((k + R() * 0.5) / 30) * TAU; if (Math.abs(Math.sin(a)) < 0.25) continue; const L = 62 + R() * 52, s = R() * TAU, x = Math.sin(a) * 30, z = Math.cos(a) * 30, b0 = p.length / 3; for (let j = 0; j <= J; j++) { const t = j / J, w = 0.42 * (1 - t * 0.8); for (let i = 0; i < Q; i++) { const q = (i / Q) * TAU; pon(x + Math.cos(q) * w, -19 - t * L, z + Math.sin(q) * w, Math.cos(q), Math.sin(q), t, s, 0, 0); } } for (let j = 0; j < J; j++) for (let i = 0; i < Q; i++) { const c = b0 + j * Q + i, d = b0 + j * Q + ((i + 1) % Q); ix.push(c, d, c + Q, d, d + Q, c + Q); } }
  for (let k = 0; k < 4; k++) for (const g of [-0.22, 0.22]) { const a = (k + 0.5) * (TAU / 4), s = R() * TAU, x = Math.sin(a) * 11, z = Math.cos(a) * 11, b0 = p.length / 3; for (let j = 0; j <= A; j++) { const t = j / A, w = 3.4 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.12)) + 0.4; for (let i = 0; i <= W; i++) { const e = (i / W - 0.5) * 2, ola = Math.abs(e) * Math.sin(t * 36 + s + e * 2) * 1.5, c = Math.cos(a + g * 4), d = Math.sin(a + g * 4); pon(x + c * e * w + d * ola, -5 - t * 74, z - d * e * w + c * ola, d, c, t, s, 1, Math.abs(e)); } } for (let j = 0; j < A; j++) for (let i = 0; i < W; i++) { const c = b0 + j * (W + 1) + i; ix.push(c, c + W + 1, c + 1, c + 1, c + W + 1, c + W + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 4)); g.setIndex(ix); return g;
}
interface Medusa { M: THREE.Matrix4; /** aumento, metros que sube y baja, compases por latido y fase */ e: number; amp: number; lento: number; fase: number; /** 0 fría, 1 cálida */ tono: number; brillo: number; pisa?: Block; /** posada en la pista: se rodea, y no lleva tentáculos */ cria?: Block }

/** El latido, igual en las dos mallas: `k` es el retraso, 0 en el techo que se pisa. */
const latido = (t: V = uB) => { const D: V = attribute('aLate', 'vec4'), ph = t.mul(D.z).add(D.w); return { D, onda: (k: V) => sin(ph.sub(k).mul(TAU)).mul(D.y), abre: (k: V) => cos(ph.sub(k).mul(TAU)), ph }; };
/** La malla repetida ya viene colocada en `positionLocal`: solo se le suma lo que se deforma, girado y aumentado como ella. */
const vive = (forma: (t: V) => V) => Fn(() => { const E: V = attribute('aEje', 'vec4'), Z: V = attribute('aAtras', 'vec4').xyz, Y: V = cross(Z, E.xyz), p: V = positionLocal.toVar(), mas = (t: V): V => { const d: V = forma(t).sub(positionGeometry).mul(E.w).toVar(); return E.xyz.mul(d.x).add(Y.mul(d.y)).add(Z.mul(d.z)); }; positionPrevious.assign(p.add(mas(uBa))); return p.add(mas(uB)); })();
/** Aire de por medio, más ligero que el de la pista: lo gigante se ve desde lejos. */
const aire = (m: any) => { m.fog = false; m.outputNode = Fn(() => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return vec4(mix(output.rgb, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.85)), exp(l.mul(uFogD).mul(-0.5)).oneMinus().mul(0.9)), 1); })(); };

function pielCampana() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); m.name = 'medusa'; const { abre } = latido(), T: V = attribute('aTono', 'vec4'), p: V = positionGeometry, u: V = (TSL as any).uv();
  m.positionNode = vive((b) => { const { onda, abre } = latido(b), rr: V = p.xz.length().div(32), f: V = smoothstep(24, 32, p.xz.length()), cupula = attribute('aTono', 'vec4').w.oneMinus().mul(rr.mul(rr).oneMinus().max(0)).mul(15), k = f.mul(0.16), cierra = abre(k).mul(f).mul(0.085).oneMinus(); return vec3(p.x.mul(cierra), p.y.add(cupula).add(onda(k)).add(abre(k).mul(smoothstep(0.75, 1, u.x)).mul(1.6)), p.z.mul(cierra)); });
  const q: V = varying(p.xz), r = q.length().toVar(), a = atan(q.x, q.y), junto: V | null = MOVIL ? varying(vec4(smoothstep(-0.1, 0.75, abre(float(0))), T.xyz)) : null /* en Móvil van en uno: no caben más de 16 */, sube: V = junto ? junto.x : varying(smoothstep(-0.1, 0.75, abre(float(0)))), tono: V = junto ? junto.y : varying(T.x), br: V = junto ? junto.z : varying(T.y), cual: V = junto ? junto.w : varying(T.z), cara: V = (TSL as any).faceDirection;
  // lo de dentro se mira a través de la piel: se corre con la vista, como si estuviera cuatro metros más abajo
  const vl: V = varying(vec3(0)), eje: V = attribute('aEje', 'vec4'), dv: V = normalize(cameraPosition.sub(positionWorld)), R: V = varying(eje.xyz), at: V = varying(attribute('aAtras', 'vec4').xyz), hond = vec3(dot(dv, R), 0, dot(dv, at)).xz.div(max(abs(dv.y), 0.22)).mul(-3.6).mul(smoothstep(30, 14, r)); void vl;
  // la luz de dentro: lo cerca que pasa la mirada del corazón, 9 m bajo el techo. Es de verdad un punto dentro de la campana, no un dibujo en la piel
  const pl: V = varying(p), mira: V = vec3(dot(dv, R), dot(dv, cross(at, R)), dot(dv, at)), al = cross(vec3(0, -9, 0).sub(pl), mira).length().toVar(), nucleo = exp(al.mul(al).mul(-0.012)), halo = exp(al.mul(-0.075)), grano = (TSL as any).mx_noise_float(pl.mul(vec3(0.34, 0.12, 0.34)).add(tono.mul(7))).mul(0.5).add(0.5);
  const w: V = q.add(hond).toVar(), lob: V = abs(w).sub(7.6).toVar(), dl = lob.length().sub(4.3), abierto = smoothstep(-0.4, 0.5, dot(normalize(lob.add(0.001)), vec3(0.707, 0.707, 0).xy)), gon = exp(dl.mul(dl).mul(-0.55)).mul(abierto.mul(0.75).add(0.25)).toVar(), dentro = exp(w.length().mul(-0.085));
  const rad = abs(fract(a.mul(16 / TAU).add(sin(r.mul(0.45)).mul(0.07))).sub(0.5)), canal = smoothstep(0.075, 0.02, rad.mul(r).mul(0.1).add(rad.mul(0.35))).mul(smoothstep(9, 17, r)).toVar(), fino = smoothstep(0.4, 0.5, abs(fract(a.mul(48 / TAU).add(sin(r.mul(0.8).add(a.mul(5))).mul(0.12))).sub(0.5))).mul(smoothstep(17, 26, r));
  const filo = smoothstep(0.55, 0.2, abs(r.sub(24.2))), filo2 = smoothstep(0.3, 0.1, abs(r.sub(22.6))), corre = smoothstep(0.8, 1, fract(r.mul(0.125).sub(uB.mul(2)))).mul(smoothstep(24, 18, r)).mul(smoothstep(5, 9, r)), falda = smoothstep(24, 31, r);
  const frio = mix(vec3(0.03, 0.5, 0.95), vec3(0.75, 0.16, 0.75), tono), calor = mix(vec3(1.5, 0.22, 0.55), vec3(1.5, 0.55, 0.12), tono), oro = vec3(2.6, 1.55, 0.45), hielo = vec3(0.35, 1.7, 2.3);
  const dt: V = uToque.z, on = r.mul(0), dist = q.sub(uToque.xy).length(), mia = step(abs(cual.sub(uToque.w)), 0.4), golpe = exp(abs(dist.sub(dt.mul(34))).mul(-0.7)).mul(exp(dt.mul(-2.2))).mul(mia); void on;
  const fr = pow(abs(dot(normalize(normalView), positionViewDirection)).oneMinus(), 2.5), manchas = (TSL as any).mx_noise_float(vec3(q.mul(0.16), tono.mul(9))).mul(0.5).add(0.5);
  m.colorNode = mix(frio.mul(0.07).add(0.008), vec3(0.2, 0.24, 0.36), canal.mul(0.3).add(manchas.mul(0.1))); m.roughnessNode = mix(float(0.2), float(0.42), manchas); m.metalnessNode = float(0);
  let e: V = frio.mul(manchas.mul(0.05).add(grano.mul(grano).mul(0.13)).add(0.015)).add(calor.mul(gon.mul(1.3).add(dentro.mul(0.25)).add(nucleo.mul(sube.mul(0.7).add(0.75))).add(halo.mul(grano.mul(0.5).add(0.25)).mul(0.5)))).add(frio.mul(canal.mul(0.42).add(fino.mul(0.22)))).add(calor.mul(smoothstep(0.84, 1, u.x)).mul(0.55)).add(mix(frio, vec3(0.7, 0.85, 1), 0.35).mul(fr).mul(0.8));
  const marca = mix(hielo, oro, sube).mul(filo.mul(1.7).add(filo2.mul(0.6)).add(corre.mul(sube.mul(0.8).add(0.25)))); e = e.mul(sube.mul(0.45).add(0.8)).add(marca.mul(step(0.5, T.w).mul(1))).add(hielo.mul(golpe).mul(2.4)); void cara;
  m.emissiveNode = e.mul(br); aire(m); return m;
}
function pielTentaculo() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'tentaculo'; const T: V = attribute('aTono', 'vec4'), H: V = attribute('aH', 'vec4'), p: V = positionGeometry, t = H.x, rr = p.xz.length().add(0.001), k = t.mul(0.55).add(0.16);
  m.positionNode = vive((b) => { const { onda, abre, ph } = latido(b), cierra = abre(k).mul(t.mul(1.4).add(1)).mul(H.z.oneMinus()).mul(0.085).oneMinus(), va = sin(ph.mul(TAU * 0.5).sub(t.mul(5)).add(H.y)).mul(t).mul(6.5), vb = cos(ph.mul(TAU * 0.25).sub(t.mul(3.4)).add(H.y.mul(2))).mul(t).mul(5), d = p.xz.div(rr);
    return vec3(p.x.mul(cierra).add(d.y.mul(va)).add(d.x.mul(vb.mul(0.5).add(t.mul(3)))), p.y.add(onda(k)), p.z.mul(cierra).sub(d.x.mul(va)).add(d.y.mul(vb.mul(0.5).add(t.mul(3))))); });
  const tt: V = varying(t), b: V = varying(H.z), l: V = varying(H.w), s: V = varying(H.y), tono: V = varying(T.x), br: V = varying(T.y), frio = mix(vec3(0.05, 0.55, 1), vec3(0.8, 0.2, 0.85), tono), calor = mix(vec3(1.3, 0.25, 0.6), vec3(1.4, 0.55, 0.2), tono), cuenta = pow(sin(tt.mul(7).sub(uB).add(s).mul(TAU)).mul(0.5).add(0.5), 9), nw: V = normalize(cross(dFdx(positionWorld), dFdy(positionWorld))), rz = pow(abs(dot(nw, normalize(cameraPosition.sub(positionWorld)))).oneMinus(), 2).mul(smoothstep(60, 260, length(positionWorld.sub(cameraPosition))).mul(0.85).add(0.15)) /* de cerca se verían las caras */, vet = (TSL as any).mx_noise_float(vec3(l.mul(3.4), tt.mul(34), s.mul(5))).mul(0.5).add(0.5).mul((TSL as any).mx_noise_float(vec3(l.mul(16), tt.mul(120), s.mul(9))).mul(0.6).add(0.8));
  m.colorNode = mix(frio.mul(tt.oneMinus().mul(0.2).add(rz.mul(0.3)).add(0.03)).add(hieloDe(cuenta).mul(tt.oneMinus())), calor.mul(pow(l, 7).mul(0.8).add(rz.mul(0.45)).add(vet.mul(vet).mul(0.4)).add(0.02)).mul(tt.oneMinus().mul(0.85).add(0.15)), b).mul(br); aire(m); return m;
}
const hieloDe = (k: V) => vec3(0.5, 1.6, 2).mul(k);

function monta(t: Taller, L: Medusa[]) {
  const G = [campana(), tentaculos()], mats = [pielCampana(), pielTentaculo()], out: THREE.InstancedMesh[] = [], R = v3(), U = v3(), Z = v3();
  G.forEach((g, k) => { const S = L.map((q, i) => ({ q, i })).filter(({ q }) => !k || !q.cria), N = S.length, late = new Float32Array(N * 4), tono = new Float32Array(N * 4), eje = new Float32Array(N * 4), atras = new Float32Array(N * 4), o = new THREE.InstancedMesh(g, mats[k]!, N); o.name = k ? 'tentaculos' : 'medusas';
    S.forEach(({ q, i }, n) => { q.M.extractBasis(R, U, Z); R.normalize(); Z.normalize(); late.set([0, q.amp / q.e, q.lento, q.fase], n * 4); tono.set([q.tono, q.brillo, i, q.pisa ? 1 : 0], n * 4); eje.set([R.x, R.y, R.z, q.e], n * 4); atras.set([Z.x, Z.y, Z.z, 0], n * 4); o.setMatrixAt(n, q.M); });
    g.setAttribute('aLate', new THREE.InstancedBufferAttribute(late, 4)); g.setAttribute('aTono', new THREE.InstancedBufferAttribute(tono, 4)); g.setAttribute('aEje', new THREE.InstancedBufferAttribute(eje, 4)); g.setAttribute('aAtras', new THREE.InstancedBufferAttribute(atras, 4)); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = !k; t.root.add(o); out.push(o); });
  return { o: out[0]!, tira() { for (const g of G) g.dispose(); for (const m of mats) m.dispose(); for (const o of out) o.dispose(); } };
}

const coral = (pts: THREE.Vector3[], r: (t: number) => number, seg: number, rad: number, sem: number, tint: number): Part => ({ slot: 'coral', g: prep(trunk(pts, r, seg, rad, 0.26, sem), (sem * 0.37) % 1, false), tint });
const luz = (p: THREE.Vector3, r: number, slot = 'glow2'): Part => ({ slot, g: prep(new THREE.IcosahedronGeometry(r, 1).translate(p.x, p.y, p.z), 0.4, false) });
/** El trono: una puerta de coral sobre la pista con un abanico de astas detrás. La Reina espera sentada en el dintel. */
function trono(): Part[] {
  const L: Part[] = []; for (const d of [-1, 1]) {
    L.push(coral([v3(d * 120, -260, -10), v3(d * 78, -120, -4), v3(d * 47, -10, 0), v3(d * 39, 18, 0), v3(d * 25, 33, 0), v3(0, 37, 0)], (t) => 17 - t * 10, 44, 16, 11 + d, 0xff6a5a));
    L.push(coral([v3(d * 60, -70, 10), v3(d * 58, 0, 8), v3(d * 52, 34, 4), v3(d * 60, 66, -6)], (t) => 8 - t * 6.5, 22, 10, 31 + d, 0xffa088));
    for (let i = 0; i < 6; i++) { const a = 0.13 + i * 0.27, l = 126 - i * 13, x = Math.sin(a), y = Math.cos(a), p = v3(d * (x * l + 9), 33 + y * l, -34 + i * 3); L.push(coral([v3(d * (4 + i * 6), 33 - i * 1.5, -9), v3(d * (x * l * 0.45 + 6), 33 + y * l * 0.5, -20), v3(d * (x * l * 0.8 + 11), 33 + y * l * 0.76, -28), p], (t) => (6.4 - i * 0.5) * (1 - t * 0.86), 22, 9, 50 + i * 3 + d, i % 2 ? 0xff7a62 : 0xe85a6a)); L.push(luz(p, 2.6 - i * 0.2, i % 2 ? 'glow' : 'glow2')); }
    for (let i = 0; i < 5; i++) L.push(luz(v3(d * (34 - i * 6.5), 27.5 + Math.min(i, 3) * 2.2, 7.5), 0.9, 'fuego'));
  } return L;
}
/** El arco donde se estrella: dos patas a los lados de la pista y el lomo muy arriba. De pie en su propio marco; al caer se tumba hacia delante y la rampa pasa entre las patas. */
function arco(): Part[] {
  const L: Part[] = [], H = 205; for (const d of [-1, 1]) { L.push(coral([v3(d * 37, -34, 0), v3(d * 33, 20, 0), v3(d * 32, 95, -3), v3(d * 27, 160, -7), v3(d * 13, H - 6, -10), v3(0, H, -11)], (t) => 11 - t * 4.5, 52, 14, 80 + d, 0xff7a62)); for (let i = 0; i < 6; i++) { const y = 18 + i * 27, x = d * 38, p = v3(x + d * (15 + (i % 3) * 7), y + 17, 9 - i * 2); L.push(coral([v3(x - d * 5, y, 0), v3(x + d * 7, y + 5, 4), p], (t) => 3.2 - t * 2.5, 9, 7, 90 + i + d * 7, 0xffa088), luz(p, 1.5, i % 2 ? 'glow' : 'glow2')); } } return L;
}

const decora: Propio = (t, q) => {
  const { lv, look } = t, L: Medusa[] = [], o = new Float64Array(12), cu = t.env.cu, r = mulberry(1303), k = (m: number) => m / lv.length, D = lv.duelo!, tr = D.trono!;
  // la hora: tarde encendida, anochece sobre las medusas, casi a oscuras con la Reina y amanece en el arco
  const noche = { sky: 0.2, sunI: 3.4, sunCol: 0xb888ff, fog: 0x3a3c86, fogSun: 0xb85a9a, zenith: 0x0c1c58, key: 0.13, fogD: 0.00042 }; look.acts = [{ at: 0 }, { at: k(2000) }, { at: k(2500), ...noche, sky: 0.3, sunI: 5, fog: 0x5a52a0, fogSun: 0xff7a78 }, { at: k(3000), ...noche }, { at: k(tr.s - 140), ...noche, sky: 0.13, sunI: 2.4, fog: 0x1c2058, fogSun: 0x74306a, zenith: 0x070f38, key: 0.1 }, { at: k(D.s1 - 100), ...noche, sky: 0.2, sunI: 4 }, { at: k(D.s1 + 330), sunCol: 0xffc888, sunI: 12, fog: 0x8aa0d8, fogSun: 0xffc48a, key: 0.2 }, { at: 1, sunCol: 0xffd8a0, sunI: 13, fog: 0x9ab0e0, fogSun: 0xffd09a, key: 0.21 }] as any;
  const P = lv.blocks.filter((b) => b.propio && b.role === 'floor'), G: Block[] = P; let i = 0;
  for (const b of G) { const s = (b.s0 + b.s1) / 2; cu.at(s, (b.x0 + b.x1) / 2, b.y0, o, true); L.push({ M: new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!).scale(v3(E, E, E)), e: E, amp: b.motion!.amp, lento: 1, fase: b.motion!.phase, tono: i++ % 2, brillo: 1, pisa: b }); }
  const otra = (s: number, x: number, y: number, e: number, tono: number, brillo = 0.8, sube = 4.5) => { const M = t.marco(s, x, y), p = v3().setFromMatrixPosition(M); if (Math.abs(x) > 1 && t.lejosDe(p) < e * 40 + 25) return; L.push({ M: M.scale(v3(e, e, e)), e, amp: e * sube, lento: 0.5, fase: r(), tono, brillo }); };
  // las crías posadas en la pista: del ancho de lo que choca
  const crias: { b: Block; n: number; M: THREE.Matrix4 }[] = []; for (const b of lv.blocks) if (b.propio && b.role === 'wall') { const e = (b.x1 - b.x0) / 61; cu.at((b.s0 + b.s1) / 2, (b.x0 + b.x1) / 2, b.y0 - b.th + e * 20, o, true); const M = new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!).scale(v3(e, e, e)); crias.push({ b, n: L.length, M }); L.push({ M, e, amp: 0.25, lento: 1, fase: 0, tono: 0.9, brillo: 1.7, cria: b }); }
  // la madre, que traga la pista entera; las demás, a los lados, cada vez más y más cerca según se llega
  const traga = lv.sections.find((z) => z.name === 'Dentro de la madre')!.s + 40, mam = new Madre(t, q, traga, lv.blocks.find((b) => b.role === 'floor' && b.s0 <= traga && b.s1 > traga)!.y0);
  for (const [s, x, y, e, c] of [[900, 420, 130, 3.4, 0], [1500, -560, 210, 5, 1], [2050, 380, 60, 3, 1], [2420, -330, 90, 3.2, 0.2], [2650, 300, 20, 2.4, 0], [2800, -620, 230, 6, 1], [3000, 460, 160, 4.4, 0.8], [3130, -260, 10, 2.2, 0], [3350, 300, -10, 2.6, 1], [3500, -480, 60, 3.6, 0.3], [4300, 620, 190, 5, 1], [4900, -640, 150, 5.5, 0], [5500, 560, 90, 4.2, 0.4], [6500, -420, 120, 4, 0.8]] as const) otra(s, x, y, e, c);
  // dos bancos de crías: uno alumbra el lado oscuro del duelo; el otro sube con la nave en la cuesta de la meta
  for (let j = 0; j < 9; j++) { const d = j % 3 === 2 ? 1 : -1; otra(5330 + j * 135, d * (105 + r() * 90), -30 + r() * 60, 0.9 + r() * 0.9, r(), 1.25, 9); }
  for (let j = 0; j < 13; j++) otra(7860 + j * 74, (j % 2 ? 1 : -1) * (70 + r() * 95), -25 + r() * 75, 0.7 + r() * 1.1, r(), 1.3, 11);
  const M = monta(t, L), Mc = new THREE.Matrix4(), dx = v3();

  t.gigante(trono(), t.marco(tr.s, 0, 0, 0), { poda: false });
  // el arco: de pie delante; con la nave a 430 m empieza a vencerse y cae a 200, siempre antes de que se llegue
  const sa = lv.sections.find((z) => z.name === 'El arco')!.s + 150, M0 = t.marco(sa, 0, 0, 0), A = t.gigante(arco(), M0.clone(), { poda: false })!, giro = new THREE.Matrix4(), X = v3(1, 0, 0), base = v3().setFromMatrixPosition(M0); A.frustumCulled = false; let antes = -1, dado = -1;
  return {
    mueve(s) {
      const st = q.estado(); if (st) {
        uBa.value = uB.value; uB.value = (st.t * lv.bpm) / 240; if (Math.abs(uB.value - uBa.value) > 0.1) uBa.value = uB.value; const b = st.ground >= 0 ? lv.blocks[st.ground] : undefined;
        if (st.mode === 2 && b?.propio && st.bt < 0.05 && Math.abs(st.t - dado) > 0.2) { dado = st.t; const c = G.findIndex((g) => Math.abs((g.s0 + g.s1) / 2 - st.s) < 30); if (c >= 0) { const g = G[c]!; uToque.value.set((st.x - (g.x0 + g.x1) / 2) / E, ((g.s0 + g.s1) / 2 - st.s) / E, 0, c); cu.at(st.s, st.x, st.y + 0.3, o, true); q.polvo.P.emit({ p: v3(o[0], o[1], o[2]), n: 90, v: v3(o[9], o[10], o[11]).multiplyScalar(st.v * 0.7).addScaledVector(v3(o[6], o[7], o[8]), 9), vel: 9, spread: 2, color: new THREE.Color(0.8, 5, 8), size: 0.22, life: 0.9, grav: 20, drag: 0.6 }); q.tiembla(0.25); } }
        for (const c of crias) if (c.b.motion && Math.abs(c.b.s0 - st.s) < 900) { const f = blockOffset(lv, st, c.b); dx.setFromMatrixColumn(c.M, 0).normalize().multiplyScalar(f.x); Mc.copy(c.M); Mc.elements[12]! += dx.x; Mc.elements[13]! += dx.y; Mc.elements[14]! += dx.z; M.o.setMatrixAt(c.n, Mc); M.o.instanceMatrix.needsUpdate = true; }
        uToque.value.z = dado < 0 || st.t < dado ? 99 : st.t - dado;
      }
      mam.mueve(s, uB.value);
      const e = Math.max(0, Math.min(1, (s - sa + 430) / 230)), a = Math.min(1, Math.pow(e, 2.6)), reb = e >= 1 ? Math.max(0, 1 - (s - sa + 200) / 60) : 0; A.visible = s > sa - 1500;
      if (a !== antes || reb > 0) { A.matrix.copy(M0).multiply(giro.makeRotationAxis(X, -a * (Math.PI / 2 - 0.12) + Math.sin(reb * Math.PI) * 0.02)); A.matrix.elements[13]! -= a * 15; A.matrixWorldNeedsUpdate = true; if (antes >= 0 && antes < 1 && a >= 1) { q.tiembla(0.8); q.suena('ram', 0, 12); for (let j = 0; j < 5; j++) for (const d of [-1, 1]) { cu.at(sa + 20 + j * 38, d * 36, -4, o, true); q.polvo.P.emit({ p: v3(o[0], o[1], o[2]), n: 26, v: v3(0, 7, 0), vel: 9, spread: 7, color: new THREE.Color(0.8, 0.55, 0.55), alpha: 0.4, size: 6, life: 2.2, drag: 1 }); } } antes = a; }
      void base;
    },
    tira() { M.tira(); mam.tira(); },
  };
};
export default decora;
