// Rompiente: la ola grande, el faro, el dique y el puerto. La ola se ve crecer a la derecha desde la salida, hace de pista, se cierra en tubo y se rompe por detrás de la nave.
// Se cuenta por anillos de pista: cada uno lleva su centro, su radio y hasta dónde se dobla; el sombreador la redondea, la mueve y la derrumba detrás. Una sola malla y un solo dibujo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { lee } from '../render/dibujo-agua.ts';
import { box, prep, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts';
import { RADIO, hitos } from '../levels/nuevos/w9l2.ts';
const { abs, attribute, cameraPosition, clamp, cos, dot, exp, float, length, max, min, mix, normalize, positionWorld, pow, reflect, sin, smoothstep, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GR = Math.PI / 180;
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Interpola suave por una lista de [metro, valor]. */
const guia = (L: [number, number][], s: number) => { if (s <= L[0]![0]) return L[0]![1]; for (let i = 1; i < L.length; i++) if (s < L[i]![0]) { const [a, x] = L[i - 1]!, [b, y] = L[i]!; return x + (y - x) * ss(a, b, s); } return L[L.length - 1]![1]; };
/** Cuánto pasa el agua por debajo de la calzada tumbada. */
const BAJO = 5;

/** De dónde a dónde hay ola. */
const tramo = (): [number, number] => [560, hitos.T1 + 330];
interface Anillo { c: P3; l: P3; /** centro: metros a la derecha del eje y alto */ x: number; y: number; R: number; /** hasta dónde se dobla, en grados */ g: number }
function anillo(cu: Curve, s: number, o: Float64Array): Anillo {
  const { R0, C0, T0, T1 } = hitos; cu.at(s, 0, 0, o, true, false); const g = Math.asin(Math.max(-1, Math.min(1, o[4]!))), l = v3(-o[11]!, 0, o[9]!).normalize();
  const R = guia([[560, 14], [1100, 26], [1700, 34], [R0, 40], [C0 - 60, RADIO], [T1 + 20, RADIO], [T1 + 300, 12]], s), pega = ss(C0 - 80, C0 + 120, s) * (1 - ss(T1 - 40, T1 + 200, s));
  const lejos = guia([[560, 230], [1500, 190], [R0, 140], [C0 - 200, 78], [C0, 60], [T1, 40], [T1 + 300, 150]], s), junto = -Math.sin(g) * (RADIO / Math.cos(g) - BAJO);
  return { c: v3(o[0], o[1], o[2]), l, x: lejos + (junto - lejos) * pega, y: (R - 3) * (1 - pega) + (RADIO - BAJO * Math.cos(g)) * pega, R, g: guia([[560, 80], [1100, 108], [R0, 126], [C0, 142], [C0 + 450, 128], [T0, 165], [T0 + 190, 262], [T1 - 190, 268], [T1 - 40, 170], [T1 + 120, 100], [T1 + 300, 60]], s) };
}
/** Bolas por donde no puede ir decorado ajeno. */
function estorba(_lv: Level, cu: Curve) { const o = new Float64Array(12), L: { p: P3; r: number }[] = [], [a, b] = tramo(); for (let s = a; s < b; s += 60) { const k = anillo(cu, s, o); L.push({ p: k.c.clone().addScaledVector(k.l, k.x + k.R * 0.6).setY(k.c.y + k.R), r: k.R * 1.7 + 30 }); } return L; }

export const sitio: Sitio = {
  cielo: 5, sin: ['mega', 'siembra'], estorba,
  look: {
    weather: 'rain', wet: 1, sun: [0.5, 0.22, -0.84], sunCol: 0xc4dcff, sunI: 4.6, skyGain: 0.11, envGain: 0.24, zenith: 0x0a2030, fog: 0x15303c, fogSun: 0x7fb8b0, fogD: 0.0008, fogH: 0.004, key: 0.125, exposure: 1.15, shadow: [0.86, 1.02, 1.14], light: [1.05, 1.01, 0.95],
    acts: [{ at: 0 }, { at: 0.2, fog: 0x122834, fogD: 0.001 }, { at: 0.42, fog: 0x1a4248, fogSun: 0x9fe0c8, sunI: 6.5, fogD: 0.0006 }, { at: 0.62, fog: 0x1c5450, fogSun: 0xb8ffdc, sunI: 7.5 }, { at: 0.72, fog: 0x0e3440 }, { at: 0.86, fog: 0x1a2e40, fogSun: 0x9ab8d8, sunI: 5, fogD: 0.0008 }, { at: 0.95, fog: 0x1e3040, fogSun: 0xa8b4c4, sunI: 5.2 }, { at: 1, fog: 0x263240, fogSun: 0xd8b498, sunI: 5.5 }],
  },
};

const uNave = shared(0), uHora = shared(0), /** relámpago que enciende la ola por detrás */ uRayo = shared(0), /** metro donde empieza y acaba el tubo */ uTubo = shared(new THREE.Vector2(0, 1));
/** Aire entre la cámara y lo enorme: algo menos de velo que lo demás. */
const conAire = (c: V, k = 0.6): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.6)), exp(l.mul(uFogD).mul(k).negate()).oneMinus().mul(0.92)); };

let agua: THREE.MeshBasicNodeMaterial | null = null;
function materialOla() {
  if (agua) return agua; const m = (agua = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); m.name = 'ola grande'; m.fog = false;
  // position = centro del anillo; aLado = derecha y metro; aForma = radio, doblez en radianes y sitio en el perfil (0 pie, 1 labio, 2 fin del lomo)
  const C: V = attribute('position', 'vec3'), L: V = attribute('aLado', 'vec4'), F: V = attribute('aForma', 'vec3'), s: V = L.w;
  const enTubo: V = smoothstep(uTubo.x, uTubo.x.add(90), s).mul(smoothstep(uTubo.y.add(40), uTubo.y.sub(40), s)), cae: V = smoothstep(-35, -190, s.sub(uNave)).mul(enTubo);
  const q: V = min(F.z, 1), lomo: V = max(F.z.sub(1), 0), R: V = F.x.mul(cae.mul(0.4).oneMinus());
  const vaiven: V = sin(s.mul(0.023).add(uHora.mul(1.3))).mul(0.06).add(sin(s.mul(0.061).sub(uHora.mul(2.1))).mul(0.035)), tope: V = F.y.mul(vaiven.add(1)).add(cae.mul(1.1));
  // el lomo vuelve por fuera, cada vez más grueso, y se tiende hasta el mar
  const an: V = mix(tope.mul(q), float(1.35), smoothstep(0, 0.75, lomo)), grueso: V = smoothstep(0, 0.5, lomo).mul(0.3).add(lomo.mul(0.12)).mul(R), rizo: V = sin(s.mul(0.17).add(q.mul(9)).add(uHora.mul(4))).mul(0.5).add(sin(s.mul(0.39).sub(uHora.mul(5))).mul(0.4)).mul(smoothstep(0.45, 1, q)).mul(R.div(30));
  const r: V = R.add(grueso).add(rizo), tiende: V = smoothstep(0.7, 1, lomo), X: V = sin(an).mul(r).add(tiende.mul(R).mul(2.4)), Y: V = mix(cos(an).mul(r).negate(), R.negate().sub(4), tiende).sub(F.x.sub(R));
  m.positionNode = C.add(L.xyz.mul(X)).add(vec3(0, 1, 0).mul(Y));
  const vF: V = varying(vec3(s, q, lomo)), vA: V = varying(an), vC: V = varying(cae), vL: V = varying(L.xyz), vR: V = varying(F.x);
  const dir = normalize(cameraPosition.sub(positionWorld)), n0: V = normalize(vL.mul(sin(vA)).negate().add(vec3(0, 1, 0).mul(cos(vA)))), arco: V = vA.mul(vR).toVar(), cerca: V = smoothstep(420, 40, length(positionWorld.sub(cameraPosition))).toVar();
  // el agua sube por la cara y se dobla: el dibujo se estira a lo alto y corre hacia el labio
  const p: V = vec2(vF.x.add(arco.mul(0.35)), arco.sub(uHora.mul(26))).toVar(), a: V = lee(p, 46, 150).toVar(), b: V = lee(p, 13, 44, 0.3).toVar(), g: V = lee(vec2(vF.x, arco.sub(uHora.mul(12))), 190, 260, 0.7).toVar();
  const N: V = normalize(n0.add(vec3(a.x.sub(0.5).mul(0.9).add(b.x.sub(0.5).mul(0.7).mul(cerca)), a.y.sub(0.5).mul(0.5), b.y.sub(0.5).mul(0.6).mul(cerca)))).toVar(), nd: V = clamp(abs(dot(N, dir)), 0, 1).toVar();
  // a contraluz es verde por dentro: más cuanto más fina, y ahí es donde el rayo la enciende
  const fina: V = smoothstep(0.18, 0.92, vF.y).mul(max(vF.z.oneMinus(), 0)).toVar(), luna: V = pow(max(dot(dir.negate(), uSun), 0), 2).mul(0.9).add(0.35), venas: V = a.z.mul(0.6).add(b.z.mul(0.4)).toVar(), pasa: V = mix(vec3(0.004, 0.02, 0.03), vec3(0.03, 0.33, 0.29), fina.mul(fina).mul(pow(venas.mul(1.45), 2).mul(0.9).add(0.12))).mul(luna.mul(1.15).add(uRayo.mul(3.2)));
  const cielo: V = mix(uFogCol, uZen, 0.4).mul(uRayo.mul(1.5).add(1)), fres = pow(nd.oneMinus(), 4).mul(0.75).add(0.03), br = pow(max(dot(reflect(dir.negate(), N), uSun), 0), 60).mul(1.6);
  // espuma: vetas que suben, el labio blanco y, donde ya se ha roto, todo
  const labio: V = smoothstep(0.86, 0.99, vF.y).mul(smoothstep(0.5, 0.1, vF.z)), pie: V = smoothstep(0.09, 0.0, vF.y).mul(0.8), red = a.w.mul(0.62).add(b.w.mul(0.38)), hay: V = max(max(labio.mul(0.86), pie), smoothstep(0.5, 0.78, g.z).mul(0.4).add(g.w.mul(0.14))).add(vC.mul(0.9)).toVar(), esp: V = smoothstep(float(1.0).sub(hay), float(1.3).sub(hay), red.add(0.2)).toVar();
  const blanca = vec3(0.62, 0.7, 0.72).mul(vec3(dot(mix(uFogCol, uFogSun, 0.35), vec3(0.33, 0.5, 0.17))).mul(vec3(1.15, 1.45, 1.42)).add(vec3(0.03, 0.045, 0.05)).add(uRayo.mul(0.7))).mul(pow(venas.mul(1.5), 2).mul(0.75).add(b.w.mul(0.45)).add(0.22));
  m.colorNode = conAire(mix(pasa.add(cielo.mul(fres)).add(uFogSun.mul(br)), blanca, esp.mul(0.92))); return m;
}

const monta: Propio = (t, q) => {
  const { lv } = t, cu = t.env.cu, o = new Float64Array(12), [a, b] = tramo(), { R0, R1, C0, T0, T1 } = hitos, propias: THREE.BufferGeometry[] = []; uTubo.value.set(T0 + 60, T1);
  /** Sitio a `x` metros del eje y `y` sobre el mar, derecho y mirando a lo largo de la pista. */
  const sitioEn = (s: number, x: number, y: number) => { cu.at(s, 0, 0, o, true, false); const l = v3(-o[11]!, 0, o[9]!).normalize(); return new THREE.Matrix4().makeBasis(l, v3(0, 1, 0), v3(-l.z, 0, l.x)).setPosition(o[0]! + l.x * x, o[1]! + y, o[2]! + l.z * x); };
  const deMar = (m: THREE.Mesh | null) => { if (m) m.userData.mar = true; return m; };
  // --- la ola
  const NQ = 44, NL = 12, W = NQ + NL + 1, P: number[] = [], L: number[] = [], F: number[] = [], I: number[] = []; let n = 0;
  for (let s = a; s <= b; s += s > C0 - 100 && s < T1 + 100 ? 7 : 12, n++) {
    const k = anillo(cu, s, o); for (let i = 0; i < W; i++) { P.push(k.c.x + k.l.x * k.x, k.c.y + k.y, k.c.z + k.l.z * k.x); L.push(k.l.x, 0, k.l.z, s); F.push(k.R, k.g * GR, i <= NQ ? i / NQ : 1 + (i - NQ) / NL); }
    if (n) for (let i = 1; i < W; i++) { const z = n * W + i; I.push(z - 1, z, z - W, z - 1, z - W, z - W - 1); }
  }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aLado', new THREE.Float32BufferAttribute(L, 4)); g.setAttribute('aForma', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); propias.push(g); const m = new THREE.Mesh(g, materialOla()); m.name = 'ola grande'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false; m.userData.lejos = true; deMar(m); t.root.add(m); }
  // --- el faro de la salida y los dos de la bocana: torre a franjas sobre su roca, y la luz que gira
  const pz = (G: Pieza[], g: THREE.BufferGeometry, slot: string, tint?: number, tile = 9) => { G.push({ slot, g: prep(g, G.length * 0.37), tint, tile }); };
  const roca = (r: number, h: number, x: number, y: number, z: number) => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const k = 1 + 0.26 * Math.sin(p.getX(i) * 5.1 + p.getY(i) * 3.3 + x) * Math.cos(p.getZ(i) * 4.3 + z); p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * h * k, p.getZ(i) * r * k); } g.computeVertexNormals(); return g.translate(x, y, z); };
  const focos: P3[] = [], faro = (s: number, x: number, H: number, rojo: number) => {
    const G: Pieza[] = [], M = sitioEn(s, x, 0); pz(G, roca(H * 0.42, H * 0.16, 0, -6, 0), 'rock', 0x59626a); pz(G, roca(H * 0.26, H * 0.12, H * 0.3, -7, H * 0.2), 'rock', 0x4c555c); pz(G, roca(H * 0.22, H * 0.1, -H * 0.3, -7, H * 0.28), 'rock', 0x4c555c);
    for (let i = 0; i < 6; i++) { const r = (k: number) => H * (0.105 - 0.045 * (k / 6)); pz(G, new THREE.CylinderGeometry(r(i + 1), r(i), H / 6 + 0.1, 24).translate(0, H * 0.06 + (i + 0.5) * (H / 6), 0), 'concrete', i % 2 ? rojo : 0xe4e8e6, 8); }
    pz(G, new THREE.CylinderGeometry(H * 0.085, H * 0.075, H * 0.025, 24).translate(0, H * 1.07, 0), 'steel', 0x3a4046); pz(G, new THREE.CylinderGeometry(H * 0.045, H * 0.045, H * 0.085, 16).translate(0, H * 1.12, 0), 'fuego'); pz(G, new THREE.ConeGeometry(H * 0.07, H * 0.07, 20).translate(0, H * 1.2, 0), 'metal_painted', rojo);
    for (const y of [0.3, 0.55, 0.8]) pz(G, box(H * 0.02, H * 0.035, H * 0.2, v3(0, H * y, 0)), 'fuego'); deMar(t.gigante(G, M, { poda: false })); focos.push(v3(0, H * 1.12, 0).applyMatrix4(M));
  };
  faro(330, -74, 78, 0xb0261c); faro(lv.length - 60, -62, 62, 0x1d7a4c); faro(lv.length - 60, 62, 62, 0xb0261c);
  const haz = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); haz.name = 'haz del faro'; haz.fog = false;
  { const u: V = attribute('uv', 'vec2'); haz.colorNode = vec3(1, 0.86, 0.62).mul(pow(u.x.oneMinus(), 2)).mul(smoothstep(0, 0.5, u.y).mul(smoothstep(1, 0.5, u.y))).mul(0.55); }
  const luces = focos.map((p) => {
    const g = new THREE.BufferGeometry(), pp: number[] = [], uv: number[] = [], ix: number[] = []; for (const [w, h] of [[1, 0], [0, 1]] as const) for (const z of [-1, 1]) { const k = pp.length / 3; for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) { const an = (v - 0.5) * 2 * (1.5 + u * 34); pp.push(an * w, an * h, z * u * 460); uv.push(u, v); } ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); propias.push(g); const m = new THREE.Mesh(g, haz); m.name = 'haz del faro'; m.position.copy(p); m.castShadow = false; m.frustumCulled = false; deMar(m); t.root.add(m); return m;
  });
  // --- el dique: pilas bajo la calzada y, a los dos lados, el montón de tetrápodos donde rompe el mar
  {
    const G: Pieza[] = [], mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint: number) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint); };
    const tetra = (r: number, k: number) => { const g = new THREE.CylinderGeometry(r * 0.26, r * 0.42, r, 7).translate(0, r * 0.5, 0), e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(k * 2.1, k * 3.7, k * 1.3)), D = [v3(0, 1, 0), v3(0.94, -0.33, 0), v3(-0.47, -0.33, 0.82), v3(-0.47, -0.33, -0.82)].map((v) => g.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v)).applyMatrix4(e)); g.dispose(); return D; };
    for (const f of lv.blocks) if (f.role === 'floor' && !f.trigger && f.s0 >= R0 + 120 && f.s1 <= R1 - 255) for (let s = f.s0 + 10; s < f.s1; s += 30) mete(s, (f.x0 + f.x1) / 2, (f.y0 - 1.6 - 14) / 2, box(Math.max(6, f.x1 - f.x0 - 3), f.y0 - 1.6 + 14, 13, v3()), 'concrete', 0x5e6668);
    let k = 1; for (let s = R0 - 10; s < R1 + 10; s += 13) for (const d of [-1, 1]) for (const [x, y, r] of [[25, -3, 9], [35, -5, 10]] as const) { k++; const az = Math.sin(k * 12.9) * 0.5; for (const g of tetra(r * (1 + az * 0.3), k)) mete(s + az * 6, d * (x + az * 5), y + az * 2, g, 'concrete', k % 3 ? 0x3e4648 : 0x525a5a); }
    for (let s = R0 + 40; s < R1; s += 90) for (const d of [-1, 1]) { mete(s, d * 21, 12, box(0.9, 34, 0.9, v3()), 'steel', 0x5a6266); mete(s, d * 20, 28.6, box(3.4, 0.7, 1.6, v3()), 'fuego', 0xffffff); }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- Los Dientes: agujas negras a los dos lados de las olas de lado, con luces de baliza; dicen lo deprisa que se va
  {
    const G: Pieza[] = [], mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 12) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint, tile); };
    for (let s = 700, i = 0; s < 1640; s += 62, i++) { const d = i % 2 ? 1 : -1, cerca = i % 3 === 0, x = d * (cerca ? 42 + (i % 4) * 4 : 74 + ((i * 23) % 40)), h = cerca ? 26 + (i % 5) * 5 : 48 + ((i * 31) % 52), w = h * 0.24 + 4, g = new THREE.ConeGeometry(1, 1, 9, 7).translate(0, 0.5, 0), p = g.attributes.position!;
      for (let j = 0; j < p.count; j++) { const Y = p.getY(j), k = 1 + 0.34 * Math.sin(Y * 11 + i * 3 + p.getX(j) * 4) * Math.cos(p.getZ(j) * 5 + i); p.setXYZ(j, (p.getX(j) * k + Math.sin(i * 1.7) * Y * Y * 0.55) * w, Y * h * (0.95 + 0.1 * Math.sin(j * 2.3)), p.getZ(j) * k * w); } g.computeVertexNormals(); mete(s, x, -14, g, 'basalt', 0x3c4448); if (cerca) { mete(s + w * 0.6, x - d * w * 0.5, -10, roca(w * 0.8, 9, i, 0, 0), 'basalt', 0x343c40); mete(s, x + Math.sin(i * 1.7) * 0.55 * w, h - 14, box(1.6, 2.4, 1.6, v3()), 'fuego'); } }
    // la plataforma de petróleo que resiste entre las montañas, con la antorcha encendida
    const S = 2230, X = -150; for (const a of [-34, 34]) for (const c of [-30, 30]) { mete(S + c, X + a, 6, new THREE.CylinderGeometry(6, 7, 130, 14), 'concrete', 0x5a6468); for (const y of [10, 34]) mete(S + c * 0, X + a, y, box(2.4, 2.4, 60, v3()), 'steel', 0x4a5258); }
    mete(S, X, 72, box(92, 9, 82, v3()), 'metal_plate', 0x5a5a50); mete(S, X, 82, box(80, 3, 70, v3()), 'metal_plate', 0x6a4a28); for (let i = 0; i < 9; i++) { const h = 8 + ((i * 7) % 14); mete(S - 24 + (i % 3) * 24, X - 28 + Math.floor(i / 3) * 26, 83 + h / 2, box(18, h, 17, v3()), 'metal_painted', [0x6a6e6c, 0x6a3a20, 0x44545c][i % 3]!, 6); mete(S - 24 + (i % 3) * 24 - 8.8, X - 28 + Math.floor(i / 3) * 26, 84 + h * 0.6, box(12, 1.4, 0.5, v3()), 'fuego'); }
    for (let k = 0; k < 6; k++) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const w = 11 - k * 1.6; mete(S + c * w, X + 14 + a * w, 97 + k * 13, box(1.3, 14, 1.3, v3()), 'steel', 0x6a5a30); mete(S + c * w, X + 14, 104 + k * 13, box(w * 2, 0.9, 0.9, v3()), 'steel', 0x6a5a30); } mete(S, X + 14, 176, box(3, 3, 3, v3()), 'fuego');
    { const g = box(2.2, 2.2, 70, v3(0, 0, -35)).applyMatrix4(new THREE.Matrix4().makeRotationX(0.6)); mete(S + 40, X + 30, 78, g, 'steel', 0x5a5248); } for (const [y, w, h] of [[121, 7, 13], [130, 4.6, 12], [138, 2.4, 10]] as const) mete(S + 98, X + 30, y, new THREE.SphereGeometry(1, 10, 8).scale(w, h, w), 'fuego');
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- barcos en la ola: dicen cuánto mide
  {
    const G: Pieza[] = []; for (const [s, an] of [[R0 + 150, 48], [C0 + 330, 78], [C0 + 700, 66]] as const) {
      const k = anillo(cu, s, o), z = an * GR, X = k.l.clone().multiplyScalar(Math.cos(z)).add(v3(0, Math.sin(z), 0)), Y = k.l.clone().multiplyScalar(-Math.sin(z)).add(v3(0, Math.cos(z), 0)), M = new THREE.Matrix4().makeBasis(X, Y, v3().crossVectors(X, Y)).setPosition(k.c.clone().addScaledVector(k.l, k.x + Math.sin(z) * (k.R - 1)).add(v3(0, k.y - Math.cos(z) * (k.R - 1), 0)));
      const B: [THREE.BufferGeometry, string, number][] = [[box(17, 3.2, 5.4, v3(0, 0.6, 0)), 'metal_painted', 0x8a2a20], [box(13, 0.6, 6, v3(-0.6, 2.4, 0)), 'metal_painted', 0xdadfdc], [box(5, 4, 4, v3(-3.5, 4.4, 0)), 'metal_painted', 0xe8ece8], [box(5.2, 1.1, 4.2, v3(-3.5, 5.1, 0)), 'fuego', 0xffffff], [box(0.35, 9, 0.35, v3(2.4, 6.6, 0)), 'steel', 0x606a70], [box(1, 1, 1, v3(2.4, 11.4, 0)), 'fuego', 0xffffff]]; for (const [g, sl, c] of B) pz(G, g.applyMatrix4(M), sl, c, 4);
    }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- el carguero hundido: la pista lo cruza por dentro. Cuadernas, planchas que faltan, hélice y contenedores por el fondo
  {
    const G: Pieza[] = [], T2 = lv.blocks.find((k) => k.role === 'roof')!, A = T2.s0, Z = T2.s1, mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint: number) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint, 7); };
    for (let s = A - 26, i = 0; s <= Z + 40; s += 11, i++) { const e = ss(Z + 60, Z - 40, s), w = 19 * (0.45 + 0.55 * e), roto = i % 5 === 3 || s < A - 10; for (const d of [-1, 1]) { mete(s, d * w, 8, box(1.4, 27 - (roto ? 9 : 0), 1.6, v3(0, roto ? -4 : 0, 0)), 'rust', 0x3a2c26); if (i % 3 === 0) mete(s, d * w * 0.5, 22.5, box(w, 1.3, 1.5, v3()), 'rust', 0x34261f); if (!roto) { const g = box(0.7, 13 + (i % 3) * 5, 10.4, v3(d * 0.9, (i % 3) * 2 - 1, 5.4)); mete(s, d * w, 6, g, 'metal_plate', i % 2 ? 0x2c1a18 : 0x26201e); } } }
    for (let i = 0; i < 5; i++) { const g = box(5, 26, 1.6, v3(0, 15, 0)).applyMatrix4(new THREE.Matrix4().makeRotationZ((i / 5) * Math.PI * 2)).applyMatrix4(new THREE.Matrix4().makeRotationY(0.5)); mete(A - 80, 44, 14, g, 'rust', 0x4a4030); } mete(A - 74, 44, 14, new THREE.CylinderGeometry(4, 5.5, 16, 16).rotateX(Math.PI / 2), 'rust', 0x40382c);
    const CO = [0x35160f, 0x12242e, 0x2c2c14, 0x162a1e]; for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * (26 + ((i * 17) % 60)), g = box(6, 6, 15, v3()).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * 0.7, i * 1.9, i * 0.4))); mete(A - 130 + i * 15, x, -9 - ((i * 7) % 9), g, 'metal_painted', CO[i % 4]!); }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- el puerto: dos espigones con luces, grúas y el pueblo encendido detrás de la meta
  {
    const G: Pieza[] = [], E = lv.length, mete = (s: number, x: number, y: number, g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 9) => { g.applyMatrix4(sitioEn(s, x, y)); pz(G, g, slot, tint, tile); };
    for (let s = E - 420, i = 0; s < E + 120; s += 30, i++) for (const d of [-1, 1]) { const x = d * (44 + Math.max(0, E - 150 - s) * 0.22); mete(s, x, -4, box(16, 13, 31, v3()), 'concrete', 0x4e5658); mete(s, x + d * 9, -5, roca(9, 7, i, 0, d), 'rock', 0x3e4649); if (i % 2) { mete(s, x, 8, box(0.6, 12, 0.6, v3()), 'steel', 0x505a60); mete(s, x - d, 14, box(2.6, 0.7, 1.2, v3()), 'fuego'); } }
    for (const [s, x, h] of [[E + 60, 120, 74], [E + 150, -130, 84], [E + 240, 150, 92], [E + 330, -170, 80]] as const) { const d = Math.sign(x); for (const a of [-9, 9]) for (const c of [-8, 8]) mete(s + c, x + a, h * 0.36, box(2, h * 0.8, 2, v3()), 'metal_painted', 0x6e3a1c); mete(s, x - d * 22, h * 0.76, box(96, 4, 5, v3()), 'metal_painted', 0x6e3a1c); mete(s, x, h * 0.95, box(3, h * 0.36, 3, v3()), 'metal_painted', 0x6e3a1c); mete(s, x - d * 66, h * 0.72, box(2, 2, 2, v3()), 'fuego'); mete(s, x, h * 1.14, box(2, 2, 2, v3()), 'fuego'); }
    for (let i = 0; i < 64; i++) { const fila = i % 4, x = (((i * 37) % 64) - 31.5) * 15, h = 14 + ((i * 29) % 17) + fila * 13, w = 13 + ((i * 11) % 9), s = E + 330 + fila * 46; mete(s, x, h / 2 - 4, box(w, h, 16, v3()), 'concrete', [0x6e6660, 0x5c6468, 0x74645a][i % 3]!, 7); for (let y = 6; y < h - 6; y += 6.5) for (const c of [-0.28, 0, 0.28]) if ((i * 7 + y * 3 + c * 50) % 5 > 1.7) mete(s - 8.3, x + c * w, y, box(1.7, 2.1, 0.4, v3()), 'fuego'); }
    deMar(t.gigante(G, new THREE.Matrix4(), { poda: false }));
  }
  // --- lo que pasa: truenos en metros fijos, el agua que cae del labio y el rompiente que viene detrás
  const RAYOS = [180, 640, 1240, 1760, 2230, R0 + 60, R0 + 420, R1 + 90, C0 + 60, C0 + 520, T0 + 40, T0 + 330, T1 - 60, T1 + 420, T1 + 900, lv.length - 900, lv.length - 420], blanco = new THREE.Color(0.5, 0.62, 0.64), p = v3(), va = v3(); let antes = -1, luz = 0, seg0 = 0, ruge = 0;
  const cae = (z: number, x: number, y: number, n: number, size: number) => { cu.at(z, x, y, o, true); p.set(o[0]!, o[1]!, o[2]!); va.set(o[9]!, o[10]!, o[11]!).multiplyScalar(70); va.y -= 8; q.polvo.P.emit({ p, n, v: va, vel: 14, spread: 14, color: blanco, alpha: 0.16, size, life: 1.1, grav: 20, drag: 0.5, stretch: 0.02 }); };
  return {
    mueve: (s, seg) => {
      const dt = Math.min(0.1, Math.max(0, seg - seg0)); seg0 = seg; uNave.value = s; uHora.value = q.estado()?.t ?? seg; if (Math.abs(s - antes) > 60) antes = s;
      for (const r of RAYOS) if (antes < r && s >= r) { luz = 1; q.suena('thunder', 0.5, 260); } antes = s; luz = Math.max(0, luz - dt * 1.5); uRayo.value = luz * (Math.sin(luz * 46) > -0.35 ? 1 : 0.3);
      for (let i = 0; i < luces.length; i++) { luces[i]!.rotation.y = seg * 0.9 + i * 1.7; luces[i]!.visible = i ? s > lv.length - 1500 : s < 1300; }
      if (s > T0 + 40 && s < T1 + 60 && dt > 0) { cae(s - 55, -30, 40, 500 * dt, 1.4); cae(s - 45, 20, 24, 400 * dt, 1.2); cae(s + 90, -26, 46, 260 * dt, 0.5); ruge -= dt; if (ruge < 0) { ruge = 0.9; q.suena('collapse', -0.3, 60); q.tiembla(0.12); } }
    },
    tira: () => { for (const g of propias) g.dispose(); haz.dispose(); uRayo.value = 0; },
  };
};
export default monta;
