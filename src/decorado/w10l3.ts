// El Acorazado (w10l3) por encima: dos costados con el foso de munición en medio, torretas, tubos que barren y que hacen de puente, el castillo a caballo de la pista y el gran cañón. Alrededor, la tormenta de polvo y la llanura pasando por debajo.
// Todo cuelga de la curva de la pista: es un buque articulado, y al trepar una duna se dobla. Lo que se mueve lee la simulación o el metro de la nave; en carrera no se crea nada.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta, Propio, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import type { State } from '../sim/types.ts';
import { blockOffset, markOf } from '../sim/sim.ts';
import { ACZ } from '../levels/nuevos/w10l3.ts';
import { uBolt, uFogCol, uFogSun, uSun } from '../render/environment.ts';
import { mulberry } from '../render/geo.ts';
import { shared } from '../render/shared.ts';
import { Manga } from '../render/manga.ts';
import { TormentaPartida } from '../render/tormenta-partida.ts';
import { SLOTS } from '../render/materials.ts';
const { Fn, abs, attribute, cameraPosition, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type M4 = THREE.Matrix4; type P3 = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), T4 = () => new THREE.Matrix4(), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** x: metro de la nave; y: reloj; z: lo que lleva encendido el cañón (metro); w: fogonazo. */
const uN = shared(new THREE.Vector4());
/** Golpe de carga del cañón: por dónde va y con cuánta fuerza. */
const uG = shared(new THREE.Vector4());
const NEGRO = new THREE.Color(0.05, 0.045, 0.05), HUMO = new THREE.Color(0.3, 0.24, 0.21), CHISPA = new THREE.Color(9, 3.4, 0.8);

export const sitio: Sitio = {
  cielo: 5, sin: ['vistas', 'mega', 'siembra'],
  piezas: ['aco_borda_a', 'aco_borda_b', 'aco_torreta', 'aco_tubo', 'aco_puente', 'aco_cierre', 'aco_tramo', 'aco_boca', 'aco_castillo', 'aco_cuaderna', 'aco_chimenea', 'raider_truck'],
  look: { weather: 'dust', sun: [0.45, 0.14, -0.88], sunCol: 0xff9a6a, sunI: 3.2, zenith: 0x0a0c18, fog: 0x2c2024, fogSun: 0xb8561f, fogD: 0.0013, fogH: 0.005, fogBase: -70, skyGain: 0.12, envGain: 0.3, key: 0.12, sat: 1.12, exposure: 1.1, wet: 0.35, line: 0xffb35a, accent: 0xff7a2e, shadow: [0.88, 0.96, 1.16], light: [1.1, 1, 0.88], acts: [{ at: 0 }, { at: 0.33, fog: 0x1c1a24, fogSun: 0x7a3a1c, sunI: 2 }, { at: 0.48, fog: 0x34241f, fogSun: 0xd8641c, sunI: 4 }, { at: 1, fog: 0x4a2c22, sunI: 5, fogSun: 0xff7a30 }] },
};

/** Altura de la cubierta principal: la de la pista, alisada, y hundida donde el cañón se levanta. */
function alturas(t: Taller) {
  const n = Math.ceil((t.lv.length + 1000) / 10), y: number[] = [], C = ACZ.canon;
  for (let i = 0; i < n; i++) { const s = i * 10 - 200; let m = 1e9; for (const b of t.lv.blocks) if (b.role === 'floor' && b.s0 < s + 40 && b.s1 > s - 40) m = Math.min(m, b.y0, b.y1); y.push(m > 1e8 ? y[i - 1] ?? 0 : m); }
  const z = y.map((_, i) => { let a = 0; for (let k = -7; k <= 7; k++) a += y[Math.max(0, Math.min(n - 1, i + k))]!; return Math.min(a / 15, y[i]!); });
  return (s: number) => { const u = Math.max(0, Math.min(n - 1.001, (s + 200) / 10)), i = Math.floor(u), k = u - i; return z[i]! * (1 - k) + z[i + 1]! * k - 55 * sm(C.s0 + 20, C.tubo + 60, s) * (1 - sm(C.boca - 20, C.boca + 40, s)); };
}

const monta: Propio = (t: Taller, q: Presta) => {
  const lv = t.lv, cu = (t.env as any).cu, A = t.env.assets as any, r = mulberry(91), hy = alturas(t), o = new Float64Array(12), fin = lv.length + 620;
  /** Marco de la pista en un punto: x a la derecha, y arriba, -z adelante, con su peralte. */
  const marco = (s: number, x: number, y: number, M = T4()) => { cu.at(s, x, y, o, true); return M.makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); };
  const RY = (a: number) => T4().makeRotationY(a), punto = (s: number, x: number, y: number) => { cu.at(s, x, y, o, true); return v3(o[0], o[1], o[2]); };
  // la pintura gastada y el hormigón salen a manchas de camuflaje a este tamaño: en lo grande del buque, acero cepillado mate, sin desconchones (z a 0)
  { const de = [SLOTS.indexOf('metal_painted'), SLOTS.indexOf('metal_plate')], a = SLOTS.indexOf('steel'); de.push(SLOTS.indexOf('concrete')); for (const n of ['aco_borda_a', 'aco_borda_b', 'aco_chimenea', 'aco_cuaderna', 'aco_castillo', 'aco_torreta', 'aco_puente']) for (const l of A.get(n)?.lod ?? []) for (const p of l) { const q = p.geo?.attributes.aSlot as THREE.BufferAttribute | undefined; if (!q) continue; for (let i = 0; i < q.count; i++) if (de.includes(Math.round(q.getX(i)))) { q.setX(i, a); q.setY(i, 7); q.setZ(i, 0); } q.needsUpdate = true; } }
  /** Copias de una pieza, en tandas de 350 m: la que se tiene cerca, entera; lejos, la malla ligera; detrás, nada. */
  const tandas: { a: number; z: number; cerca: THREE.InstancedMesh[]; lejos: THREE.InstancedMesh[] }[] = [];
  const pon = (n: string, L: { s: number; M: M4 }[], tinte = 0xffffff, sombra = false) => { const G = new Map<number, M4[]>(); for (const e of L) { const k = Math.floor(e.s / 350); if (!G.has(k)) G.set(k, []); G.get(k)!.push(e.M); } for (const [k, g] of G) { const [cerca, lejos] = ([0, 1] as const).map((l) => A.instances(n, g, t.look, l, tinte, sombra) as THREE.InstancedMesh[]) as [THREE.InstancedMesh[], THREE.InstancedMesh[]]; for (const im of [...cerca, ...lejos]) { im.computeBoundingSphere(); im.frustumCulled = true; t.root.add(im); } tandas.push({ a: k * 350, z: k * 350 + 350, cerca, lejos }); } };
  const pieza = (n: string, M: M4, tinte = 0xffffff): THREE.Mesh => { const m = (A.instances(n, [T4()], t.look, 0, tinte, false) as THREE.InstancedMesh[])[0]! as unknown as THREE.Mesh; m.matrixAutoUpdate = false; m.matrix.copy(M); m.frustumCulled = false; t.root.add(m); return m; };

  // costados: 34 m cada uno, puestos cada 30. Los de la izquierda, girados media vuelta
  { const L: Record<string, { s: number; M: M4 }[]> = { a: [], b: [] }; let i = 0; for (let s = -120; s < fin; s += 30, i++) for (const d of [-1, 1]) { const k = (i * 7 + (d > 0 ? 3 : 0)) % 5 < 2 ? 'b' : 'a', M = marco(s + 15, 0, hy(s + 15)); M.multiply(d > 0 ? T4().makeTranslation(0, 0, 17) : RY(Math.PI).multiply(T4().makeTranslation(0, 0, 17))); L[k]!.push({ s, M }); } pon('aco_borda_a', L.a!, 0x6a7488); pon('aco_borda_b', L.b!, 0x6a7488); }

  // torretas de adorno, a los dos lados, con sus tres tubos apuntando adelante; y las que barren
  const TO: { s: number; M: M4 }[] = [], TU: { s: number; M: M4 }[] = [], cerca = (s: number, m: number) => ACZ.tubos.some((e) => Math.abs(lv.blocks[e.id]!.s0 - s) < m) || (s > ACZ.castillo[0]! - 60 && s < ACZ.castillo[1]! + 60);
  { let k = 0; for (let s = 130; s < fin - 200; s += 215 + r() * 60, k++) { if (cerca(s, 60)) continue; const d = k % 2 ? 1 : -1, M = marco(s, d * 45, hy(s) + 2).multiply(RY(-d * (0.05 + r() * 0.35))); TO.push({ s, M }); for (const x of [-7, 0, 7]) TU.push({ s, M: M.clone().multiply(T4().makeTranslation(x, 4.4, -14)).multiply(T4().makeRotationX(0.05 + r() * 0.13)) }); } }
  const barren = ACZ.tubos.map(({ id, lado }) => { const b = lv.blocks[id]!, s = (b.s0 + b.s1) / 2, y = (b.y0 + b.y0 - b.th) / 2; TO.push({ s, M: marco(s, lado * 46, b.y0 - 6.2).multiply(RY(lado * Math.PI / 2)) }); const tip = lado > 0 ? b.x0 : b.x1, m = pieza('aco_tubo', T4()); return { b, m, M0: marco(s, 0, y), lado, tip }; });
  pon('aco_torreta', TO, 0x8890a2); pon('aco_tubo', TU, 0x8890a2);
  const tiende = ACZ.puentes.map(({ id }) => { const b = lv.blocks[id]!; return { b, m: pieza('aco_puente', T4()), M0: marco((b.s0 + b.s1) / 2, 0, b.y0).multiply(T4().makeTranslation(0, 0, 44)) }; });

  // el castillo a la entrada y a la salida del tramo; por dentro, cuadernas
  { const [a, z] = ACZ.castillo as [number, number], y = (s: number) => hy(s); pon('aco_castillo', [{ s: a, M: marco(a, 0, y(a)) }], 0x7c8498); pon('aco_castillo', [{ s: z, M: marco(z, 0, y(z) - 4).multiply(T4().makeScale(0.9, 0.8, 0.9)) }], 0x7c8498); const L: { s: number; M: M4 }[] = []; for (let s = a + 90; s < z; s += 38) L.push({ s, M: marco(s, 0, y(s) + 2) }); pon('aco_cuaderna', L, 0x6a7488); }
  // chimeneas: pocas al principio, bosque en el duelo
  { const L: { s: number; M: M4 }[] = [], P = [[430, 1], [1180, -1], [2700, 1], [2960, 1]]; for (let s = ACZ.duelo + 120, i = 0; s < fin - 100; s += 170, i++) P.push([s, i % 2 ? 1 : -1]); for (const [s, d] of P) L.push({ s: s!, M: marco(s!, d! * 46, hy(s!) - 3) }); pon('aco_chimenea', L, 0xc8c8cc); }

  // el cañón
  const C = ACZ.canon, Y = C.y;
    pon('aco_cierre', [{ s: C.tubo, M: marco(C.tubo, 0, Y + 0.6).multiply(T4().makeScale(1.5, 1.5, 1)) }], 0x7c8498); { const L: { s: number; M: M4 }[] = []; for (let s = C.tubo; s < C.boca - 95; s += 40) L.push({ s, M: marco(s, 0, Y) }); pon('aco_tramo', L, 0x8890a2); pon('aco_boca', [{ s: C.boca, M: marco(C.boca - 90, 0, Y) }], 0x8890a2); }
  // aros que se saltan, y anillos de carga que se encienden por detrás y corren hacia la boca
  { const caja = new THREE.BoxGeometry(1, 1.5, 3); A.make('aco_aro', [[caja, 'metal_painted'], [new THREE.BoxGeometry(1, 0.22, 3.2).translate(0, 0.86, 0), 'glow2']]); pon('aco_aro', ACZ.aros.map((e) => ({ s: e.s, M: marco(e.s + 1.5, (e.x0 + e.x1) / 2, Y + 0.8).multiply(T4().makeScale(e.x1 - e.x0, 1, 1)) })), 0xffa050); }
  // el lomo: los costados redondos del cañón asoman seis metros a cada lado de la pista; cada 60 m, un zuncho; y en la boca, cuellos encendidos desde dentro
  { const arco = (R: number, len: number, a: number, z: number) => [-1, 1].map((d) => new THREE.CylinderGeometry(R, R, len, 14, 1, true, d > 0 ? a : -z, z - a).rotateX(-Math.PI / 2)), tapa = (R: number, R1: number, len: number, a: number, z: number) => [-1, 1].map((d) => new THREE.RingGeometry(R, R1, 14, 1, d > 0 ? Math.PI / 2 - z : Math.PI / 2 + a, z - a).translate(0, 0, len / 2));
    A.make('aco_lomo', arco(15, 10.05, 0.66, 1.9).map((e) => [e, 'metal_plate'])); A.make('aco_zuncho', [...arco(16.6, 6, 0.72, 1.9), ...tapa(14.9, 16.6, 6, 0.72, 1.9)].map((e) => [e, 'concrete'])); A.make('aco_cuello', [...arco(15.5, 2.2, 0.7, 1.9), ...tapa(14.9, 15.5, 2.2, 0.7, 1.9)].map((e) => [e, 'glow2']));
    const L: { s: number; M: M4 }[] = [], Z: typeof L = [], B: typeof L = []; for (let s = C.tubo + 5; s < C.boca - 2; s += 10) L.push({ s, M: marco(s, 0, Y - 12.4) }); for (let s = C.tubo + 30; s < C.boca - 90; s += 60) Z.push({ s, M: marco(s, 0, Y - 12.4) }); for (let i = 0; i < 6; i++) B.push({ s: C.boca, M: marco(C.boca - 2 - i * 14, 0, Y - 12.4) }); pon('aco_lomo', L, 0x8a94a8); pon('aco_zuncho', Z, 0xd08a3a); pon('aco_cuello', B, 0xffb060); }
  // los anillos abrazan el tubo y pasan 8 m por encima de la nave: se corre por dentro
  const N = Math.floor((C.boca - 110 - C.tubo) / 40), g = new THREE.TorusGeometry(22, 0.7, 8, 56), aS = new Float32Array(N), im = new THREE.InstancedMesh(g, (() => { const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; const s: V = varying(attribute('aS', 'float')); m.colorNode = Fn(() => { const k: V = smoothstep(uN.z.add(8), uN.z.sub(30), s).toVar(), late: V = sin(uN.y.mul(22).sub(s.mul(0.09))).mul(0.3).add(0.8); /* tres golpes de luz que corren hacia la boca, cada uno más fuerte */ const tras: V = uG.x.sub(s).toVar(), ola: V = exp(max(tras, 0).mul(-0.014)).mul(step(0, tras)).mul(uG.y); return mix(vec3(0.5, 0.13, 0.03), vec3(1.7, 0.5, 0.1).mul(late), k).add(vec3(9, 4.4, 1.3).mul(ola)); })(); return m; })(), N);
  for (let i = 0; i < N; i++) { const s = C.tubo + 30 + i * 40; aS[i] = s; im.setMatrixAt(i, marco(s, 0, Y - 13.2)); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 1)); im.name = 'anillos'; im.frustumCulled = false; t.root.add(im);

  // pintura de las culatas: galones que corren y, al disparar, blanco
  const placas = ACZ.culatas.map((c) => { const w = c.x1 - c.x0 - 1, l = c.s1 - c.s0 - 1, uK = TSL.uniform(0) as V, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }); m.fog = false;
    m.colorNode = Fn(() => { const u: V = uv(), x: V = abs(u.x.sub(0.5)).mul(w), y: V = u.y.mul(l), gal: V = step(0.55, fract(y.add(x.mul(0.8)).div(9).sub(uN.y.mul(1.6)))), borde: V = max(step(w / 2 - 0.7, x), max(step(y, 1.2), step(l - 1.2, y))); return vec3(2.6, 0.85, 0.12).mul(gal.mul(0.34).add(borde)).mul(uK.mul(1.6).add(0.5)).add(vec3(0.5, 0.26, 0.1).mul(uK)); })();
    const seg = 10, gg = new THREE.PlaneGeometry(1, 1, 1, seg), p = gg.attributes.position!; for (let i = 0; i < p.count; i++) { const a = punto(c.s0 + 0.5 + (p.getY(i) + 0.5) * l, (c.x0 + c.x1) / 2 + p.getX(i) * w, c.y + 0.07); p.setXYZ(i, a.x, a.y, a.z); } const e = new THREE.Mesh(gg, m); e.frustumCulled = false; e.name = 'culata'; t.root.add(e); marco((c.s0 + c.s1) / 2, 0, c.y); return { c, e, uK, up: v3(o[6], o[7], o[8]), b: lv.blocks[c.id]!, tiro: -9 }; });

  // la llanura: lejos, abajo, y a toda velocidad; el foso entre los costados, encendido
  { const P: number[] = [], U: number[] = [], I: number[] = [], X = [-1500, -700, -300, -110, 0, 110, 300, 700, 1500]; let n = 0; for (let s = -300; s < fin + 900; s += 40, n++) { const e = Math.max(0, Math.min(fin, s)); cu.at(e, 0, hy(e) - 74, o, true); const l = Math.hypot(o[9]!, o[11]!) || 1, fx = o[9]! / l, fz = o[11]! / l, k = s - e; for (const x of X) { P.push(o[0]! - fz * x + fx * k, o[1]!, o[2]! + fx * x + fz * k); U.push(x, s); } }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < X.length - 1; k++) { const a = i * X.length + k, b = a + X.length; I.push(a, a + 1, b, b, a + 1, b + 1); } const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); gg.setIndex(I);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; m.colorNode = Fn(() => { const u: V = uv(), y: V = u.y.add(uN.y.mul(90)).toVar(), d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), a: V = mx_noise_float(vec2(u.x.mul(0.045), y.mul(0.006))).toVar(), b: V = mx_noise_float(vec2(u.x.mul(0.013), y.mul(0.011)).add(7)).toVar(), raya: V = smoothstep(0.25, 0.7, a.add(b.mul(0.5)));
      const suelo: V = mix(vec3(0.022, 0.014, 0.012), vec3(0.12, 0.07, 0.045), raya.mul(0.7).add(b.mul(0.25).add(0.2))).mul(uBolt.mul(5).add(1)), foso: V = smoothstep(30, 0, abs(u.x)).mul(vec3(0.5, 0.13, 0.03)).mul(step(0.5, fract(y.div(24))).mul(0.8).add(0.35)), sol: V = pow(max(dot(d0.div(l), uSun), 0), 4); return mix(mix(uFogCol, uFogSun, sol.mul(0.6)).mul(uBolt.mul(2).add(1)), suelo.add(foso), exp(l.mul(-0.0017))); })();
    const e = new THREE.Mesh(gg, m); e.name = 'llanura'; e.frustumCulled = false; t.root.add(e); }

  // escolta diminuta: camiones con faros que corren abajo, a los lados
  const K = 14, G2 = Array.from({ length: K }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (95 + r() * 130), d: (i / K) * 900 - 120, a: 30 + r() * 60, w: 0.1 + r() * 0.2, f: r() * 6.28 })), esc = (A.instances('raider_truck', G2.map(() => T4()), t.look, 0, 0xffffff, false) as THREE.InstancedMesh[]); for (const e of esc) { e.frustumCulled = false; e.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.root.add(e); }
  const luzG = new THREE.PlaneGeometry(1, 1), luces = new THREE.InstancedMesh(luzG, (() => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; m.colorNode = Fn(() => { const u: V = uv().sub(0.5), x: V = abs(u.x).mul(2), y: V = u.y.add(0.5); return vec3(1.5, 1.1, 0.7).mul(smoothstep(y.mul(0.9).add(0.1), 0, x)).mul(smoothstep(1, 0, y)).mul(smoothstep(0, 0.05, y)); })(); return m; })(), K); luces.frustumCulled = false; luces.name = 'faros escolta'; t.root.add(luces);

  // rayos: tres grietas de luz lejos, que se encienden con el relámpago y cambian de sitio en cada uno
  const raya = (() => { const P: number[] = [], U: number[] = [], rama = (x: number, y: number, z: number, w: number, k: number) => { for (let i = 0; i < k && y > -60; i++) { const X = x + (r() - 0.5) * 60, Z = z + (r() - 0.5) * 30, y1 = y - 26 - r() * 22; for (const [a, b, c] of [[x - w, y, z], [x + w, y, z], [X, y1, Z], [x + w, y, z], [X + w, y1, Z], [X, y1, Z]] as const) P.push(a, b, c); for (const e of [0, 1, 0, 1, 1, 0]) U.push(e, 0); if (r() < 0.3 && w > 1.4) rama(X, y1, Z, w * 0.5, 5); x = X; y = y1; z = Z; } }; rama(0, 520, 0, 3, 30); const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return gg; })();
  const rm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); rm.fog = false; rm.colorNode = vec3(3.2, 4.2, 9).mul(uBolt.mul(3)); const rayos = [0, 1, 2].map(() => { const e = new THREE.Mesh(raya, rm); e.frustumCulled = false; e.name = 'rayo'; e.position.y = -9999; t.root.add(e); return e; }); let bolt = 0, nR = 0;

  // la tormenta te alcanza por detrás y se cierra sobre el cañón; el disparo la parte en dos (tormenta-partida.ts)
  const manga = new Manga(t, q, { at: C.dis - 230, materia: 'arena', forma: 'tubo', dentro: 230, alto: 17, claro: [0.8, 0.46, 0.27], sombra: [0.13, 0.075, 0.06], luz: [1.6, 0.7, 0.24], remate: { callaFin: 45, luz: 0.32, foto: 1.3, tinte: [1.02, 0.8, 0.66], dentroLuz: 0.62, sacude: 1.2 } });
  const partida = new TormentaPartida(t, q, { dis: C.dis, s0: C.boca + 160, boca: C.boca, y: Y });
  // el fogonazo de la boca: lengua de fuego de cien metros y la onda que sale rodando por delante
  const uF = shared(0), lengua = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), (() => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; m.colorNode = Fn(() => { const p: V = positionGeometry, n: V = mx_noise_float(vec3(p.x.mul(3), p.y.mul(3), p.z.mul(2).add(uF.mul(5)))).mul(0.5).add(0.5), k: V = smoothstep(uF.mul(0.9), uF.mul(0.9).add(0.35), n); return mix(vec3(5, 1.1, 0.12), vec3(9, 5, 1.8), n).mul(k).mul(smoothstep(1, 0.25, uF)); })(); return m; })());
  const onda = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 72), (() => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.fog = false; m.colorNode = vec3(4.5, 2.4, 1).mul(smoothstep(1, 0.1, uF)); return m; })()); for (const e of [lengua, onda]) { e.frustumCulled = false; e.matrixAutoUpdate = false; e.visible = false; t.root.add(e); } lengua.name = 'fogonazo'; onda.name = 'onda';
  const M = T4(), F = v3(), Bo = marco(C.boca + 2, 0, Y - 13.2).clone(), dirB = v3(0, 0, -1).transformDirection(Bo), S2 = T4().makeRotationX(-Math.PI / 2), cam0 = v3(); let antes = -1, flash = 0;
  const gran = placas.reduce((a, e) => (Math.abs(e.c.s1 - C.boca) < 1 ? e : a), placas[0]!);

  const dispara = (e: (typeof placas)[number], st: State) => {
    const c = e.c, L = e === gran, k = L ? 1 : 0.45 + c.dy * 0.05, X = q.polvo; q.suena('boom', 0, L ? 4 : 16); q.suena('ram', 0, 10); q.tiembla(L ? 2.6 : 0.9 + c.dy * 0.08); q.empuja(L ? 5 : 2); flash = 1;
    for (const d of [-1, 1]) { const x = (d > 0 ? c.x1 + 2 : c.x0 - 2), p = punto(st.s + 26, x, c.y - 2); F.set(o[9]!, o[10]!, o[11]!); const v = F.clone().multiplyScalar(st.v * 0.6).add(v3(o[3], o[4], o[5]).multiplyScalar(d * 26)); q.blasts.add('bola', p, v, 5 + 5 * k, 0.8); X.P.emit({ p, n: 160, v, vel: 16, spread: 2, color: CHISPA, size: 0.22, life: 0.8, grav: 14, drag: 0.7, stretch: 0.03 }); X.P.emit({ p, n: 90, v, vel: 10, spread: 3, color: HUMO, alpha: 0.4, size: 3, life: 1.6, grav: -2, drag: 1.2 }); }
    if (L) { const p = v3().setFromMatrixPosition(Bo); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) q.blasts.add('bola', p.clone().addScaledVector(dirB, 20 + i * 40).add(v3(o[3], o[4], o[5]).multiplyScalar(d * (30 + i * 12))), dirB.clone().multiplyScalar(150 - i * 8), 26 - i * 3, 1 + i * 0.1); q.blasts.add('anillo', p.clone().addScaledVector(dirB, 26), dirB.clone().multiplyScalar(30), 120, 1.1); X.shock(p, 3); X.P.emit({ p, n: 700, v: dirB.clone().multiplyScalar(120), vel: 60, spread: 8, color: CHISPA, size: 0.5, life: 1.8, grav: 12, drag: 0.5, stretch: 0.03 }); }
  };

  return {
    mueve(s, seg, cam) {
      const st = q.estado(), dt = antes < 0 ? 0 : Math.max(0, Math.min(0.1, seg - antes)); antes = seg; cam0.copy(cam); for (const e of tandas) { const on = e.z > s - 130 && e.a < s + 2600, c = !e.lejos.length || e.a < s + 190; for (const m of e.cerca) m.visible = on && c; for (const m of e.lejos) m.visible = on && !c; } flash = Math.max(0, flash - dt * 3);
      const kC = Math.max(0, Math.min(1, (s - C.s0) / Math.max(1, C.boca - 80 - C.s0))); uN.value.set(s, seg % 1000, s > C.boca - 80 ? C.boca + 60 : C.tubo - 60 + (C.boca + 60 - C.tubo) * Math.min(1, kC * 1.25), flash);
      // carga: tres golpes de 200 m; el último llega a la boca 40 m (medio segundo) antes de pisar la culata
      { const E = C.boca - 120; let h = -1e4, f = 0; for (let i = 0; i < 3; i++) { const u = (s - (E - 480 + i * 240) + 200) / 200; if (u >= 0 && u < 1.2) { h = C.tubo + Math.min(1.25, u) * (C.boca - C.tubo); f = 0.45 + i * 0.35; } } uG.value.set(h, f, 0, 0); } manga.mueve(s, seg, cam); partida.mueve(s, seg, cam); if (!st) return;
      for (const e of barren) { const vis = e.b.s0 > s - 90 && e.b.s0 < s + 900; e.m.visible = vis; if (!vis) continue; const f = blockOffset(lv, st, e.b); e.m.matrix.copy(e.M0).multiply(M.makeTranslation(e.tip + e.lado * 50 + f.x, f.y, 0)).multiply(RY(e.lado * Math.PI / 2)); e.m.matrixWorldNeedsUpdate = true; }
      for (const e of tiende) { const vis = e.b.s1 > s - 90 && e.b.s0 < s + 900; e.m.visible = vis; if (!vis) continue; const f = blockOffset(lv, st, e.b); e.m.matrix.copy(e.M0).multiply(M.makeTranslation((e.b.x0 + e.b.x1) / 2 + f.x, f.y, 0)); e.m.matrixWorldNeedsUpdate = true; }
      for (const e of placas) { const vis = e.c.s1 > s - 60 && e.c.s0 < s + 700; e.e.visible = vis; if (!vis) continue; const m = markOf(st, e.c.id), y = blockOffset(lv, st, e.b).y; e.e.position.copy(e.up).multiplyScalar(y); const d = m < 0 ? -1 : st.t - m; e.uK.value = d < 0 ? 0.25 * sm(260, 20, e.c.s0 - s) * (0.5 + 0.5 * Math.sin(seg * 26)) : Math.max(0, 1 - d * 4); if (d >= 0 && d < 0.2 && Math.abs(e.tiro - m) > 0.01) { e.tiro = m; dispara(e, st); } }
      { const m = markOf(st, gran.c.id), d = m < 0 ? -1 : st.t - m; const on = d >= 0 && d < 0.8; lengua.visible = onda.visible = on; if (on) { const u = d / 0.8, a = 1 - (1 - u) ** 3; uF.value = u; lengua.matrix.copy(Bo).multiply(M.makeTranslation(0, 34 * a, -20 - 120 * a)).multiply(M.makeScale(20 + 44 * a, 20 + 40 * a, 40 + 110 * a)); onda.matrix.copy(Bo).multiply(M.makeTranslation(0, 0, -10 - 260 * u)).multiply(M.makeScale(24 + 150 * a, 24 + 150 * a, 60)); lengua.matrixWorldNeedsUpdate = onda.matrixWorldNeedsUpdate = true; } }
      for (let i = 0; i < K; i++) { const e = G2[i]!, z = s + ((((e.d + Math.sin(seg * e.w + e.f) * e.a) % 900) + 900) % 900) - 60; if (z > fin) continue; marco(z, e.x, hy(z) - 73, M); M.scale(v3(1.6, 1.6, 1.6)); for (const im2 of esc) im2.setMatrixAt(i, M); M.multiply(T4().makeTranslation(0, 1, -28)).multiply(S2).multiply(T4().makeScale(16, 46, 1)); luces.setMatrixAt(i, M); }
      for (const e of esc) e.instanceMatrix.needsUpdate = true; luces.instanceMatrix.needsUpdate = true;
      { const u = uBolt.value as number; if (u > 0.3 && bolt <= 0.3) { nR++; rayos.forEach((e, i) => { const z = nR * 2.399 + i * 1.9, p = punto(Math.min(fin, s + 620 + 320 * Math.abs(Math.sin(z * 3.1))), Math.sin(z) * 620, 0); e.position.set(p.x, p.y - 40, p.z); e.rotation.y = z; e.scale.setScalar(0.9 + 0.5 * Math.abs(Math.cos(z))); }); } bolt = u; }
      if (s > C.tubo && s < C.boca - 80 && dt > 0) q.tiembla(dt * 2.2 * kC);
    },
  };
};
export default monta;
