// El valle encendido: un río de lava entre paredones y, enterrado hasta el pecho, un coloso de piedra. Se le entra por el hombro, se ve el horno que lleva dentro y se baja por su brazo hasta la mano.
// El brazo es pista: sus trozos salen de los mismos bloques que pisa la simulación (`propio`), y bajan con la misma cuenta. Lo de antes de pisarlo va en función del metro de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { detonate } from '../fx/blast.ts';
import type { Block, Level } from '../sim/types.ts';
import type { Taller } from '../render/caida.ts';
import { casts } from '../render/farshadow.ts';
import { escultura } from '../render/esculturas.ts';
import { fbm, ridge } from '../render/geo.ts';
import { beam, box, prep, trunk, v3, type Part } from '../render/mega.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { deGolpe, type Trozos } from '../render/trozos.ts';
const { abs, attribute, cameraPosition, float, length, mix, mx_noise_float, positionWorld, pow, smoothstep, time, vec2, vec3 } = TSL as any; type V = any;
type Pieza = Part & { tile?: number; panel?: number }; type M4 = THREE.Matrix4;
const brazoDe = (lv: Level) => lv.blocks.filter((b) => b.propio), sua = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const PIEDRA = 0xc9b49a, OSCURA = 0x6c6470;

export const sitio: Sitio = {
  sin: ['vistas', 'siembra'],
  look: { weather: 'ash', sun: [0.62, 0.24, -0.75], sunCol: 0xff9a58, sunI: 8.5, skyGain: 0.2, envGain: 0.26, zenith: 0x241a4a, fog: 0x4a2c3a, fogSun: 0xff6a2a, fogD: 0.0006, fogH: 0.005, fogBase: -90, trim: 'metal_painted', line: 0xc4f0ff, accent: 0x58d4ff, inlay: 0xffa040, deckTint: 0x8a8078, key: 0.14, shadow: [0.92, 0.96, 1.12], light: [1.1, 1, 0.9],
    acts: [{ at: 0, sunI: 11, fog: 0x5c3c4a }, { at: 0.3, fog: 0x4a2830 }, { at: 0.4, sunI: 9, fogSun: 0xff5a1c }, { at: 0.52, fog: 0x3a1c22, fogD: 0.0008, sunI: 6 }, { at: 0.8, fog: 0x40202a, sunI: 7 }, { at: 1, fog: 0x6a4650, fogSun: 0xffa060, sunCol: 0xffb878, sunI: 13 }] },
};

/** La lava del río: placas de costra negra que derivan, con las juntas al rojo; de lejos las vetas finas se funden en un resplandor, o hacen aguas. */
function lava(m: THREE.MeshStandardNodeMaterial, mats: any) {
  const a: V = attribute('color', 'vec4').a, roca: V = mats.tri('basalt', { tile: 18, bump: 1.4 }), p: V = positionWorld.xz, d: V = length(positionWorld.sub(cameraPosition)), t: V = time.mul(0.05);
  const ola: V = mx_noise_float(vec3(p.mul(0.0055), t)).toVar(), q: V = p.add(vec2(ola.mul(46), t.mul(60).add(ola.mul(-34)))), g: V = mx_noise_float(vec3(q.mul(0.021), t.mul(0.6))).toVar(), f: V = mx_noise_float(vec3(q.mul(0.085), t)).toVar();
  const junta: V = pow(abs(g).oneMinus().max(0), 13), fina: V = mix(pow(abs(f).oneMinus().max(0), 9), float(0.3), smoothstep(160, 520, d)), vivo: V = smoothstep(-0.15, 0.55, ola), bajo: V = smoothstep(0.8, 0.94, a.add(g.mul(0.05))).toVar();
  const calor: V = junta.mul(1.1).add(fina.mul(vivo.mul(0.55).add(0.05))).add(vivo.mul(vivo).mul(0.22)).toVar(); m.colorNode = mix(roca.col.mul(0.85), vec3(0.018, 0.013, 0.014), bajo); m.normalNode = roca.nrm; m.roughnessNode = mix(roca.orm.g, float(0.55), bajo);
  m.emissiveNode = mix(vec3(0.9, 0.06, 0.008), vec3(1, 0.42, 0.07), calor.clamp(0, 1)).mul(calor.mul(5.2).mul(mix(float(0.6), float(1), smoothstep(40, 95, abs(TSL.uv().x)))).add(0.05)).mul(bajo).add(vec3(1, 0.2, 0.03).mul(pow(a.clamp(0, 1), 3)).mul(0.3).mul(bajo.oneMinus())).add(roca.col.mul(vec3(0.16, 0.1, 0.13)).mul(bajo.oneMinus()));
}

/** Peñasco: caja redondeada y abollada. */
function pena(w: number, h: number, d: number, z: number, redondo = 0.55) {
  const g = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), e = a.getZ(i), l = Math.hypot(x, y, e), m = Math.max(Math.abs(x), Math.abs(y), Math.abs(e)), q = redondo * (m / l) * 1.12 + 1 - redondo, k = q * (1 + fbm(x * 1.4 + z, y * 1.4 - z, e * 1.4 + z * 0.3, 4) * 0.3); a.setXYZ(i, x * k * w / 2, y * k * h / 2, e * k * d / 2); } return g;
}

const monta: Propio = (v: Taller, q) => {
  const { lv, env } = v, B = brazoDe(lv), s0 = Math.min(...B.map((b) => b.s0)), s1 = Math.max(...B.map((b) => b.s1)), y0 = B[0]!.y0, dy = B[0]!.trigger!.dy!, dur = B[0]!.trigger!.dur!, r = () => v.R(), o = new Float64Array(12);
  const en = (s: number, x: number, y: number) => { env.cu.at(s, x, y, o as any, true); const U = v3(o[6], o[7], o[8]), F = v3(o[9], o[10], o[11]).normalize(), D = v3().crossVectors(F, U).normalize(); return new THREE.Matrix4().makeBasis(D, U, F.negate()).setPosition(o[0]!, o[1]!, o[2]!); }, C = en(s0, 0, y0);
  const P = (L: Pieza[], slot: string, g: THREE.BufferGeometry, tint = PIEDRA, tile = 9, suave = false) => { L.push({ slot, g: prep(g, r(), !suave), tint, tile }); };
  const malla = (L: Pieza[], padre: THREE.Object3D, sombra = true) => { const m = v.gigante(L, new THREE.Matrix4(), { poda: false, sombra: false })!; m.removeFromParent(); m.matrixAutoUpdate = true; m.matrix.identity(); m.position.set(0, 0, 0); m.receiveShadow = true; m.userData.lejos = true; padre.add(m); if (sombra) casts(m); return m; };
  const estatua = (n: string, traje: any, padre: THREE.Object3D, p: THREE.Vector3, e: number, giro: [number, number, number]) => { const m = new THREE.Mesh(escultura(n, traje), v.surface()); m.name = 'obra ' + n; m.position.copy(p); m.scale.setScalar(e); m.rotation.set(...giro); m.receiveShadow = true; m.castShadow = false; m.userData.lejos = true; padre.add(m); return m; };

  // --- el valle: río de lava que se abre en lago alrededor del coloso, con paredones de basalto
  const lago = (s: number) => sua((s - s0 + 900) / 500) * (1 - sua((s - s1 - 500) / 700)), cauce = (x: number, s: number) => { const n = Math.max(lago(s), 0.42 * sua((s - 5150) / 400) * (1 - sua((s - 7300) / 400))), w = 74 + n * 190, u = Math.abs(x + Math.sin(s * 0.0042) * 40 * (1 - n)), e = u - w - fbm(x * 0.01, s * 0.012, 5, 3) * 40; if (e < 0) { const i = fbm(x * 0.017, s * 0.017, 9, 3); return i > 0.27 ? Math.min(16, (i - 0.27) * 260) : -4; } return -2 + Math.min(210, e * 1.7) + ridge(x * 0.009, s * 0.009, 8) * Math.min(1, e / 70) * 80 + Math.max(0, e - 150) * 0.3; };
  const n0 = env.root.children.length; deGolpe((env as any).terrain('basalt', 'lava', -92, cauce, true) as Trozos);
  for (const m of env.root.children.slice(n0) as THREE.Mesh[]) { const c = m.geometry.attributes.color!, u = m.geometry.attributes.uv!; for (let i = 0; i < c.count; i++) c.setW(i, Math.max(0, Math.min(1, 1 - (cauce(u.getX(i), u.getY(i)) + 2) / 6))); } // cuánta lava, contado desde el río y no desde la salida: si no, donde la pista baja la lava trepaba por la orilla
  lava((env.root.children[env.root.children.length - 1] as THREE.Mesh).material as THREE.MeshStandardNodeMaterial, (env as any).mats);
  for (let s = 100; s < lv.length + 300; s += 250) for (const d of [-1, 1]) v.bruma(v3().setFromMatrixPosition(v.marco(Math.min(s, lv.length), d * v.entre(90, 200), -84 + v.entre(-8, 6))), 420, 60, 0.3, [1.5, 0.5, 0.24]);

  // --- a los lados: cascadas de lava, guardianes hundidos y arcos de roca que cruzan por encima
  for (let s = 260, i = 0; s < lv.length - 200; s += s > 5000 && s < 7400 ? 360 : 430, i++) { const d = i % 2 ? 1 : -1; if (s > s0 - 700 && s < s1 + 200) continue; const x = d * v.entre(215, 260), m = v.marco(s, x, 60, -d * Math.PI / 2 * 0.8), G: Pieza[] = []; for (const e of [-1, 1]) P(G, 'basalt', pena(60, 260, 70, r() * 90).translate(e * 42, -60, -14), 0x8a8088, 16, true); P(G, 'basalt', pena(120, 34, 60, r() * 90).translate(0, 74, -20), 0x8a8088, 16, true); v.gigante(G, m); (v.cascada as any)(m, 0, 62, 12, 34, 190, { lava: true, sal: 14 }); v.bruma(v3(0, -112, 40).applyMatrix4(m), 210, 130, 0.8, [3.2, 1, 0.3]); }
  const TR = { tile: 7, tinte: 0xb8a494, oro: 0x9a7448, ojos: 3 as const };
  for (const [s, x, e, gz, y] of [[560, 104, 1.6, -0.16, -118], [1250, -112, 1.9, 0.2, -140], [2060, 108, 1.7, -0.12, -124], [4500, -150, 2.2, 0.12, -150], [5120, 160, 2.4, -0.18, -160], [5400, -165, 2.8, 0.1, -165], [6760, -165, 2.8, 0.16, -170], [5750, -150, 2.2, 0.18, -170], [6420, 160, 2.6, -0.1, -165], [7560, -120, 2, 0.12, -130], [7700, 124, 2, -0.12, -130]] as const) { const m = new THREE.Group(); m.applyMatrix4(v.marco(s, x, y)); estatua('guardia', TR, m, v3(), e, [0.05, -Math.sign(x) * 0.75, gz]); v.root.add(m); v.vis.push({ m, s0: s - 100, s1: s + 160 }); if (s > 4400 && s < 7400) v.bruma(v3().setFromMatrixPosition(v.marco(s, x * 1.05, -60)), 190, 150, 0.8, [3.2, 1, 0.3]); } // los del duelo, con el resplandor de la lava a los pies
  for (const [s, R0, h] of [[840, 74, 66], [1760, 84, 70]] as const) { const L: Pieza[] = [], m = v.marco(s, 0, 0, 0, 0.16); P(L, 'basalt', trunk([v3(-R0 * 1.5, -110, 10), v3(-R0, 10, 4), v3(-R0 * 0.45, h * 0.86, 0), v3(R0 * 0.2, h, -4), v3(R0 * 0.85, h * 0.5, 0), v3(R0 * 1.3, -110, 6)], (t) => 25 - Math.sin(t * Math.PI) * 11, 44, 14, 0.4, r() * 90), 0x9a8c88, 14, true); v.gigante(L, m); }

  // --- el coloso. Todo cuelga de `coloso`, que se hunde entero con el brazo; el origen, donde acaba el hombro
  const coloso = new THREE.Group(); coloso.applyMatrix4(C); v.root.add(coloso); const cuerpo = new THREE.Group(), brazo = new THREE.Group(); coloso.add(cuerpo, brazo);
  { const L: Pieza[] = [], N = 9, Z = (i: number) => 14 + i * 25;
    for (let i = 0; i < N; i++) { const w = 30 + Math.sin((i / (N - 1)) * Math.PI) * 13, h = 30 + Math.sin((i / (N - 1)) * Math.PI) * 24, K = 13; // costillas labradas y, por fuera, los peñascos del pecho
      for (let j = 0; j < K; j++) { const a = -0.25 + (j / K) * (Math.PI + 0.5), b = -0.25 + ((j + 1) / K) * (Math.PI + 0.5), p = (t: number, e: number) => v3(Math.cos(t) * w * e, Math.sin(t) * h * e, Z(i)); P(L, 'sandstone', beam(p(a, 1), p(b, 1), 8, 9), PIEDRA, 6); if (j % 2 === i % 2 && j > 1 && j < K - 2) P(L, 'fuego', beam(p(a, 0.9), p(b, 0.9), 1, 1.4)); const c = p((a + b) / 2, 1.42); if (!(i > 2 && i < 6 && j > 8 && j < 11)) P(L, 'concrete', pena(26, 30, 34, i * 13 + j * 7).rotateZ((a + b) / 2).translate(c.x, c.y, c.z), j % 3 ? 0xffdcb4 : 0xd0b496, 14, true); } }
    for (const [x, y, z, w, h, d] of [[-78, -60, 60, 90, 150, 130], [74, -64, 70, 84, 150, 140], [-70, -70, 170, 96, 130, 120], [70, -70, 176, 90, 130, 110], [-64, 66, 70, 74, 62, 96], [62, 64, 70, 66, 58, 90], [0, 96, 120, 130, 44, 150], [-66, 52, 176, 60, 60, 70], [66, 48, 178, 60, 60, 70], [-150, 0, 120, 130, 150, 130], [-205, 44, 120, 110, 90, 100], [128, 8, 120, 100, 120, 120], [-140, -84, 120, 200, 80, 170]] as const) P(L, 'concrete', pena(w, h, d, x + z).translate(x, y, z), 0xffdcb4, 18, true); P(L, 'concrete', trunk([v3(-128, -10, 128), v3(-130, 40, 120), v3(-132, 96, 112)], (k) => 66 - k * 18, 14, 16, 0.22, 7), 0xffdcb4, 18, true);
    for (const [x, y, z, e] of [[-104, 18, 160, 26], [98, -14, 170, 24], [-172, -40, 150, 26]] as const) P(L, 'fuego', new THREE.IcosahedronGeometry(e, 2).translate(x, y, z)); // el fuego de dentro, por las juntas
    P(L, 'concrete', trunk([v3(-215, 40, 120), v3(-300, 34, 190), v3(-318, -30, 270), v3(-262, -96, 330)], (k) => 44 - k * 17, 26, 14, 0.3, 21), 0xffdcb4, 18, true); // el otro brazo
    // hombro del que sale el brazo: anillo de dovelas
    for (let j = 0; j < 16; j++) { const a = (j / 16) * Math.PI * 2, c = v3(Math.cos(a) * 46, Math.sin(a) * 46 + 4, 6); P(L, 'sandstone', pena(26, 24, 30, j * 3.1, 0.3).rotateZ(a).translate(c.x, c.y, c.z), 0xd2bea2, 8, true); }
    // el horno: ascua entre barrotes, a la izquierda
    P(L, 'fuego', new THREE.IcosahedronGeometry(15, 3).scale(0.7, 1.15, 1.6).translate(-38, 14, 118)); for (let j = -3; j <= 3; j++) P(L, 'basalt', beam(v3(-25, -8, 118 + j * 7), v3(-27, 38, 118 + j * 8), 2.4), 0x5a5056, 5); P(L, 'fuego', new THREE.BoxGeometry(70, 1, 220).translate(0, -26, 120));
    malla(L, cuerpo); estatua('boca', { ...TR, tile: 11 }, cuerpo, v3(-132, 158, 118), 1.42, [0.16, 0.3, 0.07]);
    v.bruma(v3(-30, 8, 118).applyMatrix4(C), 120, 90, 0.7, [3.4, 1.1, 0.3]); v.bruma(v3(0, -86, 120).applyMatrix4(C), 640, 150, 0.8, [2.6, 0.8, 0.26]);
    // la otra mano, que sale de la lava y se agarra a la orilla
    estatua('mano', { tile: 9, tinte: 0xc0ac96, oro: 0x9a7448 }, v.root, v3(-258, -34, 336).applyMatrix4(C), 1.2, [0, new THREE.Euler().setFromRotationMatrix(C, 'YXZ').y + 0.3, -0.14]); }

  // --- el brazo: por debajo, el hueso, que no se cae; encima, un trozo por fila
  const R = 18, filas = new Map<number, Block[]>(); for (const b of B) { const i = Math.round((b.s0 - s0) / R); (filas.get(i) ?? filas.set(i, []).get(i)!).push(b); }
  { const L: Pieza[] = [], hueso = (a: number, z: number, g: number, h: number) => P(L, 'basalt', trunk([v3(0, -36, -a), v3(2, -32, -(a + z) / 2), v3(0, -34, -z)], (t) => g + (h - g) * t + Math.sin(t * Math.PI) * 3, 14, 16, 0.2, a), PIEDRA, 9, true); hueso(-30, 11.5 * R, 25, 20); hueso(12 * R, 18 * R, 21, 16); hueso(18 * R, 23 * R, 15, 17);
    for (const [i, g] of [[12, 15], [18, 11]] as const) P(L, 'fuego', new THREE.IcosahedronGeometry(g, 2).scale(1.5, 1, 1).translate(0, -38, -i * R)); // codo y muñeca, al rojo
    // el codo, una bola que asoma por los dos lados; las venas de lava, por los costados; y la mano: palma ancha, el pulgar a la izquierda y cuatro dedos que se cierran hacia arriba
    P(L, 'sandstone', pena(56, 50, 44, 3, 0.95).translate(0, -31, -11 * R), PIEDRA, 9, true); for (const e of [-1, 1]) P(L, 'sandstone', pena(20, 24, 30, 5 + e, 0.95).translate(e * 27, -6, -11 * R), 0xd8c2a4, 7, true);
    for (const e of [-1, 1]) for (const [a, z, X] of [[0.5, 9.6, 23], [12.6, 17.4, 19], [18.8, 22, 17]] as const) { let p0 = v3(e * X, -24, -a * R); for (let u = a + 0.8; u <= z; u += 0.8) { const p1 = v3(e * (X + Math.sin(u * 2.3) * 1.5), -22 + Math.sin(u * 4.1 + e) * 7, -u * R); P(L, 'fuego', beam(p0, p1, 1.5)); p0 = p1; } }
    P(L, 'sandstone', pena(78, 20, 86, 8, 0.5).translate(0, -25, -24.4 * R), PIEDRA, 9, true);
    const dedo = (q: [number, number, number][], g: number, sem: number) => { const V = q.map((k) => v3(k[0], k[1], -k[2] * R)); P(L, 'concrete', trunk(V, (t) => g * (1 - t * 0.45), 18, 12, 0.07, sem), 0xffdcb4, 12, true); for (let i = 1; i < V.length; i++) { const k = 2.12 * g * (1 - (i / (V.length - 1)) * 0.45); P(L, 'concrete', pena(k, k, k, sem + i, 0.98).translate(V[i]!.x, V[i]!.y, V[i]!.z), 0xf0ccA4, 12, true); } };
    dedo([[-28, -24, 22.4], [-50, -12, 23], [-56, 10, 23.8], [-44, 27, 24.8], [-31, 31, 25.4]], 9, 4);
    dedo([[-32, -24, 26], [-46, -12, 27.6], [-50, 12, 28.2], [-41, 30, 28.2], [-29, 35, 27.8]], 7.5, 5); dedo([[-22, -26, 26.6], [-29, -16, 29.6], [-34, 14, 30.8], [-31, 34, 30.4], [-25, 42, 29.6]], 7.5, 6);
    dedo([[22, -26, 26.6], [29, -16, 29.6], [34, 12, 30.8], [31, 32, 30.4], [25, 39, 29.6]], 7.5, 7); dedo([[32, -24, 26], [45, -12, 27.4], [48, 8, 28], [40, 23, 27.8], [30, 27, 27.4]], 6.6, 8);
    for (let j = 0; j < 14; j++) { const p = (k: number) => { const g = -3.45 + (k / 14) * 3.76; return v3(Math.cos(g) * 24, -10 + Math.sin(g) * 24, -18 * R); }; P(L, 'brass', beam(p(j), p(j + 1), 8, 4), 0xd8a860, 6); } // la muñeca: pulsera ancha de bronce, por debajo y a los lados
    for (const [i, a] of [[4.5, 34]] as const) { P(L, 'brass', new THREE.TorusGeometry(a, 3.4, 10, 44).translate(0, -7, -i * R), 0xd8a860, 7, true); for (let j = 0; j < 14; j++) { const g = (j / 14) * 6.283; P(L, j % 2 ? 'glow' : 'brass', new THREE.OctahedronGeometry(j % 2 ? 1.5 : 2.6).translate(Math.cos(g) * a, -7 + Math.sin(g) * a, -i * R + 3.2), 0xe8c080); } } // el brazalete: se pasa por dentro
    malla(L, brazo); }
  const trozos: { m: THREE.Mesh; i: number; d: number; ha: boolean }[] = [];
  for (const [i, bs] of filas) { const L: Pieza[] = []; for (const b of bs) { const w = b.x1 - b.x0, c = (b.x0 + b.x1) / 2, z = -(i + 0.5) * R, dedo = w < 9, liso = (a: number, h: number, d: number, X: number, Y: number, Zz: number, t: number) => P(L, 'sandstone', box(a, h, d, v3(X, Y, Zz)), t, 6);
      liso(w, 1.6, R - 0.35, c, -0.8, z, i % 2 ? 0xfff2dc : 0xe6d4bc); P(L, 'sandstone', pena(w + 5, dedo ? 11 : 20, R + 5, i * 5 + c, dedo ? 0.7 : 0.35).translate(c, dedo ? -7.6 : -12.4, z), PIEDRA, 8, true);
      for (const e of [-1, 1]) P(L, 'glow2', box(0.24, 0.22, R - 1.2, v3(c + e * (w / 2 - 0.2), 0.1, z))); for (let x = b.x0 + 4.5; x < b.x1 - 3; x += 6) P(L, 'brass', box(0.35, 0.08, R * 0.5, v3(x + 1.5, 0.05, z)), 0xb08850, 4);
      const n = filas.get(i + 1); if (!n || !n.some((k) => k.x0 < b.x1 - 1 && k.x1 > b.x0 + 1)) P(L, 'glow2', box(w - 0.6, 0.2, 0.5, v3(c, 0.1, z - R / 2 + 0.6))); }
    trozos.push({ m: malla(L, brazo, i % 2 === 0), i, d: bs[0]!.trigger!.delay!, ha: false }); }

  // --- lo que pasa. Antes de pisarlo, según el metro: el brazo está en alto y encaja cuando la nave va por el pecho
  const GOLPE = s0 - 150, ALTO = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, -1), v3(0.56, 0.8, -0.22).normalize()), LLANO = new THREE.Quaternion(), EJE = v3(1, 0, 0), QT = new THREE.Quaternion(), id = B[0]!.id, mano = v3(); let antes = -1e9;
  const revienta = (z: number, x: number, y: number, k: number) => detonate(q.blasts, q.polvo, mano.set(x, y, z).applyMatrix4(coloso.matrixWorld), k, v3(), v3(0, 1, 0));
  const mueve = (s: number) => {
    const cerca = s > s0 - 2600 && s < s1 + 900; coloso.visible = cerca; if (!cerca) { antes = s; return; }
    const k = (s - (s0 - 900)) / (GOLPE - s0 + 900), a = k <= 0 ? 0 : k >= 1 ? 1 : 0.3 * sua(k / 0.7) + 0.7 * Math.max(0, (k - 0.62) / 0.38) ** 2.2, temblor = k > 1 ? Math.exp(-(s - GOLPE) / 40) * Math.sin((s - GOLPE) * 0.16) * 0.012 : 0; brazo.quaternion.slerpQuaternions(ALTO, LLANO, a).multiply(QT.setFromAxisAngle(EJE, temblor));
    const st = q.estado(); let t = -1; if (st) for (const m of st.marks) if (m[0] === id) { t = st.t - m[1]; break; }
    const cae = t < 0 ? 0 : dy * sua(t / dur); coloso.position.setFromMatrixPosition(C); coloso.position.y -= cae;
    if (antes < GOLPE && s >= GOLPE && s < GOLPE + 60) { q.tiembla(1); q.empuja(0.6); coloso.updateMatrixWorld(true); revienta(-6, 34, -6, 1.5); revienta(-6, -34, -6, 1.5); }
    for (const p of trozos) { const e = t < 0 ? -1 : t - p.d, ha = e > 0; p.m.position.y = ha ? -0.5 * lv.g * e * e : 0; p.m.rotation.z = ha ? Math.sin(p.i * 2.4) * 0.05 * e * e : 0; p.m.visible = e < 4; if (ha && !p.ha && p.i % 4 === 1 && s < s1 + 200) revienta(-(p.i + 0.5) * R, 0, -8, 0.8); p.ha = ha; }
    antes = s;
  };
  return { mueve };
};
export default monta;
