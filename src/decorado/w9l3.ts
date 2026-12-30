// El Ojo (w9l3): la pared de nubes, el remolino con sus barcos dando vueltas, el petrolero partido en tres y el tubo de la ola que se cierra por detrás.
// El remolino se talla con la propia pista: baja por donde ella baja y le deja una terraza. El tubo es una manga sobre la curva. Nada cambia el número de luces ni se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Sitio } from '../render/propio.ts';
import { uFogCol, uFogD, uFogSun, uSun } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { box, prep, v3, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts';
import type { Level } from '../sim/types.ts';
const { abs, atan, attribute, cameraPosition, cos, dot, exp, float, length, max, min, mix, mx_noise_float, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, varying, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const TAU = Math.PI * 2, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, sec = (lv: Level, n: string) => lv.sections.find((q) => q.name === n)!.s;

// fuera, temporal; en el ojo, sol; dentro del remolino, agua; en el tubo, oro que crece desde el fondo; al salir, mar abierto con luz
export const sitio: Sitio = {
  sin: ['vistas', 'mega', 'siembra'],
  look: {
    weather: 'rain', wet: 0.8, sun: [0.42, 0.5, -0.76], sunCol: 0xffe2b0, fogH: 0.0008, fogBase: -500, fogD: 0.0022, fog: 0x33474f, fogSun: 0x5c6f74, sunI: 3, zenith: 0x14303a,
    acts: [{ at: 0 }, { at: 0.041, fogD: 0.0034, fog: 0x55686e }, { at: 0.077, fogD: 0.00045, fog: 0x7fa6b4, fogSun: 0xffe0a8, sunI: 14, zenith: 0x1c6494, sky: 0.5 }, { at: 0.178, fogD: 0.0004, fog: 0x5f93a0, fogSun: 0xffe0a8, sunI: 14, zenith: 0x1c6494, sky: 0.5 }, { at: 0.351, fogD: 0.0007, fog: 0x1f5560, fogSun: 0x9cc8b0, sunI: 8, zenith: 0x1c6494 }, { at: 0.425, fogD: 0.001, fog: 0x16302e, fogSun: 0x8a7440, sunI: 5 }, { at: 0.53, fogD: 0.0009, fog: 0x5a5a40, fogSun: 0xffc868, sunI: 8 }, { at: 0.578, fogD: 0.0004, fog: 0x8fb4bc, fogSun: 0xffe2b0, sunI: 15, zenith: 0x1c6494, sky: 0.5 }, { at: 1, fogD: 0.0004, fog: 0x8fb4bc, fogSun: 0xffd898, sunI: 16, zenith: 0x1c6494, sky: 0.5 }],
  },
};

/** Eje del remolino, y radio y altura (sin contar la pista) de su pared: el labio queda alto y la garganta, sin fondo a la vista. */
const CX = 370, CZ = -1670, PERFIL: [number, number][] = [];
const alturaDe = (r: number) => { let i = 0; while (i < PERFIL.length - 2 && PERFIL[i + 1]![0] < r) i++; const [a, h] = PERFIL[i]!, [b, k] = PERFIL[i + 1]!, t = Math.max(0, Math.min(1, (r - a) / (b - a))); return h + (k - h) * t; };
/** Metro de la nave, reloj y abertura del ojo de luz (0 a 1: se encoge si se afloja). */
const uN = shared(0), uT = shared(0), uAbre = shared(1), uBoca = shared(new THREE.Vector3());
const aire = (c: V, k = 0.6): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.8)), exp(l.mul(uFogD).mul(-k)).oneMinus().mul(0.95)); };
const M = new Map<string, THREE.Material>(), mat = (k: string, f: () => any): any => { let m = M.get(k); if (!m) { m = f() as THREE.Material; m.name = k; (m as any).fog = false; M.set(k, m); } return m; };

const pielAgua = () => mat('remolino', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), W: V = positionWorld, x = W.x.sub(CX), z = W.z.sub(CZ), r = length(TSL.vec2(x, z)).toVar(), dentro = smoothstep(620, 330, r).toVar();
  // el dibujo gira entero, retorcido en espiral: nunca se deshilacha por mucho que dure la partida
  const a = atan(z, x).add(float(900).div(r.add(120))).sub(uT.mul(0.42)), ca = cos(a), sa = sin(a), n: V = normalize(attribute('normal', 'vec3'));
  const g1 = mx_noise_float(vec3(ca.mul(5), sa.mul(5), r.mul(0.05).add(W.y.mul(0.03)))), g2 = mx_noise_float(vec3(ca.mul(17), sa.mul(17), r.mul(0.16).add(W.y.mul(0.11)))), g3 = mx_noise_float(vec3(ca.mul(60), sa.mul(60), r.mul(0.6).add(W.y.mul(0.3)))), cerca = smoothstep(420, 60, length(W.sub(cameraPosition)));
  const mar = mx_noise_float(vec3(W.x.mul(0.05), W.z.mul(0.05), uT.mul(0.4))), rizo = mix(mar, g1.mul(0.6).add(g2.mul(0.5)), dentro), ne = normalize(n.add(vec3(rizo.mul(0.34), 0, g2.mul(0.3).add(mar.mul(0.2)))));
  const vista = normalize(cameraPosition.sub(W)), fr = pow(max(dot(ne, vista), 0).oneMinus(), 4).mul(0.8), sol = max(dot(ne, uSun), 0), brillo = pow(max(dot(ne, normalize(vista.add(uSun))), 0), 90);
  const hondo = smoothstep(-20, -420, W.y), agua = mix(mix(vec3(0.012, 0.075, 0.09), vec3(0.03, 0.24, 0.25), sol.mul(0.8).add(g1.mul(0.4)).max(0)), vec3(0.002, 0.018, 0.026), hondo);
  const brazos = smoothstep(0.35, 1, sin(a.mul(4).add(g1.mul(1.8)))).mul(dentro); // cuatro brazos de espuma: de lejos, lo que dice «remolino»
  const espuma = smoothstep(0.32, 0.7, g2.mul(0.75).add(g1.mul(0.55)).add(g3.mul(0.35).mul(cerca)).add(dentro.mul(0.13)).add(smoothstep(90, 0, abs(r.sub(410))).mul(0.16)).add(brazos.mul(0.34))).mul(dentro.mul(0.75).add(0.25)).mul(hondo.mul(0.55).oneMinus());
  const corte = length(W.sub(uBoca)).add(g2.mul(5)).div(46), filo = smoothstep(1.35, 1.02, corte);
  const c = mix(agua, mix(uFogCol, uFogSun, 0.25), fr).add(uFogSun.mul(brillo.mul(2.2))), blanco = vec3(0.62, 0.72, 0.74).mul(sol.mul(0.6).add(0.45)); m.colorNode = aire(mix(c, blanco, max(espuma, filo)), 0.7); m.opacityNode = TSL.step(1, corte); m.alphaTest = 0.5; return m;
});
const pielNube = () => mat('pared del ojo', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), q: V = positionGeometry, a = atan(q.z, q.x).add(uT.mul(0.02)), h: V = q.y, ca = cos(a), sa = sin(a), n = (k: number, y: number, w: V = float(0)) => mx_noise_float(vec3(ca.mul(k), sa.mul(k), h.mul(y).add(w).sub(uT.mul(0.03))));
  const b0 = n(5, 0.004).toVar(), b1 = n(14, 0.011).toVar(), b = b0.mul(0.52).add(b1.mul(0.36)).add(n(38, 0.03, b1.mul(0.5)).mul(0.2)).toVar(), franja = sin(h.mul(0.021).add(b.mul(5)).add(a.mul(3))).mul(0.5).add(0.5), alto = smoothstep(-40, 900, h);
  // el sol da de lleno en la pared de enfrente; la de su lado queda en sombra
  const luz = smoothstep(-0.7, 0.9, dot(vec3(ca, 0, sa), vec3(uSun.x, 0, uSun.z)).negate()).mul(0.75).add(0.25), c = mix(vec3(0.07, 0.11, 0.14), mix(vec3(0.42, 0.5, 0.56), vec3(1.25, 1.12, 0.92), luz), smoothstep(-0.35, 0.5, b).mul(0.6).add(alto.mul(0.45)).mul(franja.mul(0.3).add(0.7)));
  const rayo = pow(max(sin(uT.mul(1.7)).mul(sin(uT.mul(4.3))), 0), 14).mul(smoothstep(0.75, 1, cos(a.sub(uT.mul(0.02)).sub(TSL.floor(uT.mul(0.27)).mul(2.1))))).mul(smoothstep(500, 60, h));
  const den = smoothstep(520, 720, uN), t = c.add(vec3(1.6, 2, 2.6).mul(rayo)); m.colorNode = mix(aire(t.mul(0.28), 1.1), aire(t, 0.35), den); // desde fuera, un bulto oscuro que se funde con la lluvia
  m.opacityNode = smoothstep(1180, 760, h.add(b.mul(420))).mul(smoothstep(1235, 1080, h)); return m;
});
const pielTubo = () => mat('tubo de la ola', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), c0: V = attribute('aC', 'vec3'), d: V = attribute('aD', 'vec3'), q: V = attribute('aQ', 'vec4'); // metro, ángulo, radio, lo cerca que está la salida
  const e = q.x.sub(uN), cierra = smoothstep(-34, -190, e), lat = mx_noise_float(vec3(q.x.mul(0.02), cos(q.y).mul(1.4), sin(q.y).mul(1.4).add(uT.mul(0.5)))), R = q.z.mul(cierra.mul(0.72).oneMinus()).add(lat.mul(3.2).mul(smoothstep(-0.2, 0.7, d.y)));
  m.positionNode = c0.add(d.mul(R));
  const s: V = varying(q.x), a: V = varying(q.y), sal: V = varying(q.w), arriba: V = varying(d.y), ce: V = varying(cierra), giro = a.sub(s.mul(0.011)).sub(uT.mul(0.9)), ca = cos(giro), sa = sin(giro), corre = s.add(uT.mul(46));
  const g1 = mx_noise_float(vec3(ca.mul(3.2), sa.mul(3.2), corre.mul(0.012))), g2 = mx_noise_float(vec3(ca.mul(11), sa.mul(11), corre.mul(0.035))), g3 = mx_noise_float(vec3(ca.mul(34), sa.mul(34), corre.mul(0.12)));
  const vetas = smoothstep(0.12, 0.62, g2.mul(0.7).add(g1.mul(0.5)).add(g3.mul(0.3))), caust = pow(g2.add(g3.mul(0.5)).abs().oneMinus().max(0), 9), techo = smoothstep(-0.5, 0.95, arriba), luz = sal.mul(sal).mul(1.5).add(0.42), oro = vec3(1, 0.6, 0.2).mul(sal.pow(2.2)).toVar();
  // pared gris verdosa: el turquesa es de la ola de Rompiente (w9l2). El oro entra por el ojo y sube hacia la salida
  const c = mix(vec3(0.007, 0.022, 0.02), vec3(0.1, 0.19, 0.145), techo.mul(0.8).add(g1.mul(0.35)).clamp(0, 1)).mul(luz).add(oro.mul(techo.mul(0.5).add(0.12))).add(mix(vec3(0.3, 0.45, 0.32), vec3(1.5, 0.95, 0.36), sal).mul(caust.mul(techo).mul(luz).mul(0.5))), espuma = max(vetas.mul(0.55), ce);
  m.colorNode = aire(mix(c, mix(vec3(0.42, 0.5, 0.44), vec3(1.15, 0.86, 0.5), sal).mul(luz.add(0.15)), espuma.mul(0.8)), 0.8); return m;
});
/** La luz del final: un disco de sol con el borde de espuma, que se cierra si se va despacio. */
const pielOjo = () => mat('ojo de luz', () => {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), p: V = positionGeometry, r = length(p.xy), a = atan(p.y, p.x), n = mx_noise_float(vec3(cos(a.add(uT)).mul(3), sin(a.add(uT)).mul(3), r.mul(3).sub(uT.mul(2)))), ab = uAbre.mul(0.62).add(0.2);
  const anillo = smoothstep(ab, ab.add(0.16), r.add(n.mul(0.07))), lejos = smoothstep(60, 420, length(positionWorld.sub(cameraPosition)));
  m.colorNode = mix(vec3(2.4, 2.1, 1.5), vec3(0.95, 0.7, 0.36).mul(n.mul(0.5).add(0.9)), anillo); m.opacityNode = mix(lejos.mul(0.9), float(1), anillo).mul(smoothstep(8, 60, length(positionWorld.sub(cameraPosition)))); return m;
});

const monta: Propio = (t, q) => {
  const lv = t.lv, cu = (t.env as any).cu, R = mulberry(932), o = new Float64Array(12), geos: THREE.BufferGeometry[] = [];
  const LABIO = sec(lv, 'El labio'), VUELTA = sec(lv, 'Primera vuelta'), PECIO = sec(lv, 'El pecio'), GARG = sec(lv, 'La garganta'), OJO = sec(lv, 'El ojo'), DUELO = sec(lv, 'Capitán Resaca'), FIN = OJO + 190, BOCA = GARG + 60;
  const suelo = (s: number) => { let y = 0, d = 1e9; for (const b of lv.blocks) if (b.role === 'floor') { const k = s < b.s0 ? b.s0 - s : s > b.s1 ? s - b.s1 : 0; if (k < d || k === d && b.y0 < y) { d = k; y = Math.min(b.y0, b.y1); } } return y; };
  const en = (s: number, x = 0, y = 0) => { cu.at(s, x, suelo(s) + y, o, true); return v3(o[0], o[1], o[2]); };
  const pon = (g: THREE.BufferGeometry, m: THREE.Material, n: string, s0: number, s1: number, orden = 0) => { const k = new THREE.Mesh(g, m); k.name = n; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; k.renderOrder = orden; k.userData.mar = true; t.root.add(k); t.vis.push({ m: k, s0, s1 }); geos.push(g); return k; };

  // el perfil sale de la propia pista: 9 m por debajo de ella en cada radio, siempre bajando hacia dentro
  PERFIL.length = 0; { const v: [number, number][] = []; for (let s = VUELTA; s < BOCA; s += 60) { const p = en(s); v.push([Math.hypot(p.x - CX, p.z - CZ), p.y - 9]); } v.sort((a, b) => a[0] - b[0]); let y = 1e9; for (let i = v.length - 1; i >= 0; i--) { y = Math.min(y, v[i]![1]); v[i]![1] = y; } const [r, h] = v[0]!; PERFIL.push([60, h - 480], [r - 75, h - 240], [r - 25, h - 52], ...v, [v.at(-1)![0] + 40, 0], [460, 9], [560, 3], [700, -3], [3400, -3]); }
  // --- el remolino: una rejilla de anillos, tallada bajo la pista
  { const NA = 300, rs: number[] = []; for (let r = 60; r < 430; r += 5) rs.push(r); for (let r = 430; r < 3400; r *= 1.13) rs.push(r); rs.push(3400);
    const P = new Float32Array(rs.length * (NA + 1) * 3), I: number[] = [], pista: { p: P3; r: P3 }[] = []; for (let s = LABIO - 260; s < BOCA + 10; s += 5) pista.push({ p: en(s), r: v3(o[3], o[4], o[5]) }); uBoca.value.copy(en(BOCA, 0, 12));
    rs.forEach((r, i) => { for (let j = 0; j <= NA; j++) { const a = (j / NA) * TAU, x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, k = i * (NA + 1) + j; let y = alturaDe(r) + (r < 700 ? fbm(Math.cos(a) * 3, Math.sin(a) * 3, r * 0.02, 3) * 9 : 0);
      if (r < 700) for (const c of pista) { const dx = x - c.p.x, dz = z - c.p.z, d = Math.hypot(dx, dz); if (d > 60) continue; const l = Math.max(-18, Math.min(18, dx * c.r.x + dz * c.r.z)); y = Math.min(y, c.p.y + l * c.r.y - 5 + Math.max(0, d - 21) * 2.6); }
      P.set([x, y, z], k * 3); } });
    for (let i = 0; i < rs.length - 1; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); { const n = g.attributes.normal!; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    pon(g, pielAgua(), 'remolino', 710, BOCA + 60); }

  // --- la pared de nubes: un estadio de un kilómetro. Tras el tubo, la misma, mayor, alrededor del duelo
  const nube = (() => { const L: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const h = (i / 14) * 1300 - 60; L.push(new THREE.Vector2(1000 + Math.pow(Math.max(0, h) / 1300, 1.6) * 620, h)); } return pon(new THREE.LatheGeometry(L, 72), pielNube(), 'pared del ojo', 0, lv.length + 900, -3); })();
  const centro = en((DUELO + lv.length) / 2);

  // --- lo que gira en el remolino: pesqueros con el farol encendido, contenedores y mástiles. Dicen cuánto mide
  const giran: { g: THREE.Group; w: number }[] = [];
  { const casco: Pieza[] = [], add = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 6) => casco.push({ slot, g: prep(g, R()), tint, tile });
    add(box(5, 3, 17, v3(0, 1, 0)), 'metal_painted', 0xb8402c); add(box(3.6, 3.4, 5, v3(0, 4, 3)), 'metal_painted', 0xe8e4d8); add(box(0.4, 11, 0.4, v3(0, 7, -2)), 'rust', 0xc0a080); add(box(1.3, 1.3, 1.3, v3(0, 13, -2)), 'fuego'); const caja: Pieza[] = [{ slot: 'metal_painted', g: prep(box(6, 6, 15, v3()), R()), tint: 0x3a86a0, tile: 6 }];
    [[395, 0.075, 7], [300, 0.11, 6], [225, 0.15, 6], [150, 0.24, 5]].forEach(([r, w, n], i) => { const g = new THREE.Group(); g.position.set(CX, 0, CZ); for (let k = 0; k < n!; k++) { const a = (k / n!) * TAU + R() * 0.5, rr = r! + (R() - 0.5) * 26, b = (k + i) % 3 !== 0, P0 = b ? casco : caja, m = new THREE.Matrix4().compose(v3(Math.cos(a) * rr, alturaDe(rr) + 1, Math.sin(a) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, -a + Math.PI, 0.5 + (R() - 0.5) * 0.4, 'YXZ')), v3(1, 1, 1).multiplyScalar(b ? 1.5 : 1.3)); const h = t.gigante(P0.map((p) => ({ ...p, g: p.g.clone() })), m, { poda: false, sombra: false }); if (h) { h.userData.mar = true; h.removeFromParent(); g.add(h); } } g.userData.mar = true; t.root.add(g); t.vis.push({ m: g, s0: 710, s1: BOCA + 40 }); giran.push({ g, w: w! }); }); }

  // --- el petrolero, partido en tres: costillas, forro y vigas del techo. La pista lo cruza por dentro
  for (let i = 0; i < 3; i++) { const L: Pieza[] = [], add = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 10, panel = 0) => L.push({ slot, g: prep(g, R()), tint, tile, panel }), W = 27, H = 27, Z = 84;
    for (const d of [-1, 1]) { add(box(1, H + 12, Z, v3(d * W, H / 2 - 6, 0)), 'rust', 0xb07058, 14, 9); add(box(1.4, 5, Z, v3(d * W, H + 1, 0)), 'metal_painted', 0xa8321f, 10); add(box(0.8, 1, Z, v3(d * (W - 1), 15, 0)), 'fuego'); }
    for (let z = -Z / 2 + 4; z <= Z / 2 - 4; z += 12.6) { for (const d of [-1, 1]) add(box(3.4, H + 12, 1.3, v3(d * (W - 2), H / 2 - 6, z)), 'steel', 0x8c8078, 8); const roto = R() < 0.3; add(box(roto ? W * 0.9 : W * 2, 2.2, 1.6, v3(roto ? -W * 0.55 : 0, H + 2, z)), 'steel', 0x8c8078, 8); }
    add(box(W * 1.1, 1, Z * 0.7, v3(-W * 0.45, H + 4, 3)), 'rust', 0x9a5a44, 14, 9); if (i === 0) { add(box(W * 2 + 8, 9, 5, v3(0, H + 6, Z / 2)), 'metal_painted', 0xc23a24, 12); for (const d of [-1, 1]) add(box(5, H + 20, 5, v3(d * (W + 1.5), H / 2 - 3, Z / 2)), 'metal_painted', 0xc23a24, 12); } if (i === 2) { add(box(22, 26, 16, v3(-W - 6, H + 14, 0)), 'metal_painted', 0xd8d2c4, 9, 5); for (const y of [8, 15, 22]) add(box(22.6, 1.6, 12, v3(-W - 6, H + y, 0)), 'fuego'); }
    const s = PECIO + 120 + 46 + i * 93; en(s); const F = v3(o[9], o[10], o[11]), U = v3(o[6], o[7], o[8]), D = v3(o[3], o[4], o[5]), p = en(s), m = new THREE.Matrix4().makeBasis(D, U, F.negate()).setPosition(p.x, p.y, p.z), h = t.gigante(L, m, { poda: false, sombra: false }); if (h) { h.userData.mar = true; h.name = 'petrolero'; t.vis.push({ m: h, s0: 710, s1: s + 420 }); } }

  // --- el tubo: de la garganta a la luz. El eje sube con el peralte, así que la pista siempre va pegada a la pared
  const eje = (s: number) => { const k = sm(BOCA + 380, BOCA + 40, s), r = 36 + 24 * k + 22 * sm(OJO - 60, FIN, s), p = en(s, 0, r - 8 - 8 * k), F = v3(o[9], o[10], o[11]), X = v3(-F.z, 0, F.x).normalize(), Y = v3().crossVectors(X, F).normalize(); return { p, r, F, X, Y }; };
  { const NA = 56, PASO = 7, N = Math.ceil((FIN - BOCA) / PASO), C: number[] = [], D: number[] = [], Q: number[] = [], I: number[] = [];
    for (let i = 0; i <= N; i++) { const s = BOCA + i * PASO, { p, r, X, Y } = eje(s); for (let j = 0; j <= NA; j++) { const a = (j / NA) * TAU, x = Math.cos(a), y = Math.sin(a); C.push(p.x, p.y, p.z); D.push(X.x * x + Y.x * y, X.y * x + Y.y * y, X.z * x + Y.z * y); Q.push(s, a, r, i / N); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); pon(g, pielTubo(), 'tubo de la ola', BOCA - 160, FIN + 260);
    const p = en(FIN, 0, 48), F = v3(o[9], 0, o[11]).normalize(), ojo = pon(new THREE.RingGeometry(0.001, 1, 64, 24), pielOjo(), 'ojo de luz', BOCA + 300, FIN + 20, 4); ojo.position.copy(p); ojo.lookAt(p.clone().sub(F)); ojo.scale.setScalar(64); }

  // cinco pecios clavados de proa en el techo de la ola, lejos de la línea y con el farol encendido
  [[0.2, 1.25], [0.36, 2.05], [0.52, 1.0], [0.67, 1.8], [0.82, 1.35]].forEach(([f, a], i) => { const s = BOCA + (OJO - BOCA) * f!, { p, r, F, X, Y } = eje(s), n = X.clone().multiplyScalar(Math.cos(a!)).addScaledVector(Y, Math.sin(a!)), L: Pieza[] = [], add = (g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 6) => L.push({ slot, g: prep(g, R()), tint, tile });
    add(box(6, 4, 20, v3(0, 0, 0)), 'rust', [0x9a4a30, 0x5c6a62, 0x3a5a6a][i % 3]!, 8); add(box(6.6, 0.8, 20.6, v3(0, 2.2, 0)), 'metal_painted', 0xb8a888); add(box(4.4, 4.4, 6, v3(0, 4.6, 5)), 'metal_painted', 0xc8c0a8); add(box(4.6, 1.1, 6.2, v3(0, 5.4, 5)), 'fuego'); add(box(0.5, 13, 0.5, v3(0, 8, -3)), 'steel', 0x8c8078); add(box(5, 0.4, 0.4, v3(0, 12, -3)), 'steel', 0x8c8078);
    const z = n.clone().multiplyScalar(-0.8).addScaledVector(F, i % 2 ? 0.6 : -0.6).normalize(), x = v3().crossVectors(F, z).normalize(), y = v3().crossVectors(z, x), M = new THREE.Matrix4().makeBasis(x, y, z).scale(v3(1.25, 1.25, 1.25)).setPosition(p.x + n.x * (r - 5), p.y + n.y * (r - 5), p.z + n.z * (r - 5)), h = t.gigante(L, M, { poda: false, sombra: false }); if (h) { h.userData.mar = true; h.name = 'pecio del tubo'; t.vis.push({ m: h, s0: BOCA - 160, s1: s + 30 }); } });

  // --- el mar del juego es un plano que sigue a la nave: dentro del ojo y del remolino estorba
  let mar: THREE.Object3D | undefined, abre = 1, antes = -1; const golpes: [number, string, number][] = [[LABIO + 30, 'collapse', 0.5], [PECIO + 125, 'collapse', 0.35], [BOCA, 'collapse', 0.9], [FIN, 'collapse', 0.8]];
  return {
    mueve: (s, seg) => {
      if (!mar) { let r: THREE.Object3D = t.root; while (r.parent) r = r.parent; mar = r.getObjectByName('marejada'); }
      if (antes >= 0 && s > antes && s - antes < 20) for (const [m, son, k] of golpes) if (antes < m && s >= m) { q.suena(son, 0, 20); q.tiembla(k); } antes = s;
      if (mar) mar.visible = s < 725 || s > OJO - 60; const st = q.estado(), v = st ? st.v : 90, k = sm(50, 98, v); abre += (k - abre) * 0.04; uN.value = s; uT.value = seg % 3600; uAbre.value = Math.max(abre, sm(FIN - 420, FIN - 140, s));
      const fuera = s > (GARG + OJO) / 2; nube.position.set(fuera ? centro.x : CX, fuera ? centro.y : 0, fuera ? centro.z : CZ); nube.scale.set(fuera ? 2.6 : 1, fuera ? 1.35 : 1, fuera ? 2.6 : 1); nube.visible = s < GARG + 200 || s > OJO; for (const e of giran) e.g.rotation.y = -seg * e.w;
    },
    tira: () => { for (const g of geos) g.dispose(); },
  };
};
export default monta;
