// «Espiral» pasa en los anillos de un planeta. El planeta y la llanura de hielo son un solo dibujo que calcula cada rayo; los aros, el canal, el anillo que se parte y el que lo recoge son mallas de verdad.
// Lo que se mueve depende del metro de la nave, y los aros, del compás: al reaparecer sale igual.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Taller } from '../render/caida.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { ARO, GIRO, SUELTOS } from '../levels/nuevos/w7l1.ts';
import { anilloRoto, carambano, hieloDeEspacio, junta, pedrusco, type Trozo } from './w7l1-anillo.ts';
import { bladeAngle } from '../sim/sim.ts';
import { uSun } from '../render/environment.ts';
import { fbm } from '../render/geo.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { shared } from '../render/shared.ts'; import { MOVIL } from '../render/movil.ts'; import { soloSi } from '../render/materiales-movil.ts';
const { Fn, If, abs, cameraPosition, dot, exp, float, fract, length, max, min, mix, mx_noise_float, mx_worley_noise_float, normalize, positionWorld, pow, smoothstep, sqrt, step, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number };
const TAU = Math.PI * 2, cl = (x: number) => Math.max(0, Math.min(1, x)), ss = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Luz del primer kilómetro: por debajo del anillo, fría. */
const BAJO = { sunCol: 0xa9ccff, sunI: 10, fog: 0x2c3c5e, fogSun: 0x86aee0 };
export const sitio: Sitio = {
  cielo: 3, sin: ['vistas', 'mega', 'siembra'],
  look: {
    ring: '', skyGain: 2.6, weather: 'none', sun: [0.86, 0.3, -0.42], sunCol: 0xffe2b4, sunI: 15, zenith: 0x05060f, fog: 0x5a5470, fogSun: 0xffc98a, fogD: 0.00012, fogH: 0, fogBase: 0, deck: 'metal_plate', deckTint: 0x8c92a4, sideTint: 0x9a98b0,
    line: 0x7ff0ff, accent: 0xffb347, inlay: 0x9ffbe0, exposure: 1.05, key: 0.14, eye: [0.75, 1.35], sat: 1.14, wet: 0, shadow: [0.88, 0.97, 1.16], light: [1.07, 1.01, 0.92],
    acts: [{ at: 0, ...BAJO }, { at: 0.15, ...BAJO }, { at: 0.185, sunCol: 0xffe2b4, sunI: 15, fog: 0x5a5470, fogSun: 0xffc98a }, { at: 0.4, sunI: 16 }, { at: 0.62, sunCol: 0xffd6a0, fogSun: 0xffb070, sunI: 14 }, { at: 0.8, sunCol: 0xffb878, fog: 0x4a4478 }, { at: 1, sunI: 17 }],
  },
};

const sec = (lv: Level, n: string) => { const i = lv.sections.findIndex((q) => q.name === n); return [lv.sections[i]!.s, lv.sections[i + 1]?.s ?? lv.length] as [number, number]; };
/** El planeta, en metros del mundo: tan lejos que casi no se mueve. La llanura de hielo pasa a esta altura. */
const LEJOS = 42000, RP = 15500, uPla = shared(new THREE.Vector3()), uSuelo = shared(-150), uAni = shared(new THREE.Vector3()), uCorte = shared(new THREE.Vector4()), uLuna = shared(new THREE.Vector3()), uHoyo = shared(new THREE.Vector4(0, 0, 1, 0)), /** el sol que le da al planeta: a la salida del anillo roto, de lado */ uLuzP = shared(new THREE.Vector3(1, 0, 0));

/** Planeta de gas con bandas y la llanura del anillo, por rayos: qué toca primero cada uno, y la sombra del uno en el otro. */
function fondo() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide }); m.name = 'planeta y anillo'; m.fog = false;
  m.fragmentNode = Fn(() => {
    const d: V = normalize(positionWorld.sub(cameraPosition)).toVar(), C: V = cameraPosition, L: V = C.sub(uPla).toVar(), R2 = float(RP * RP);
    // esfera
    const b = dot(L, d).toVar(), c = dot(L, L).sub(R2), h = b.mul(b).sub(c).toVar(), tS = b.negate().sub(sqrt(max(h, 0))).toVar(), toca = step(0, h).mul(step(0, tS)).toVar(), N: V = L.add(d.mul(tS)).div(RP).toVar();
    const canto = smoothstep(0, RP * RP * 0.012, h), si = (k: V, f: () => V): V => (MOVIL ? soloSi(k.greaterThan(0), () => vec4(f(), 1)).xyz : f()) /* en Móvil, cada punto paga solo lo que tiene delante */;
    const cP: V = si(toca, () => { const luz = dot(N, uLuzP).toVar(), dia = smoothstep(-0.12, 0.5, luz), lat = N.y.add(mx_noise_float(N.mul(vec3(3, 14, 3))).mul(0.02)).toVar();
    const v1 = mx_noise_float(vec3(lat.mul(17), 3.1, 7.7)).toVar(), v2 = mx_noise_float(vec3(lat.mul(52), 1.2, N.x.mul(1.4))), rizo = mx_noise_float(vec3(N.x.mul(9), lat.mul(60), N.z.mul(9)));
    const gas: V = mix(mix(vec3(0.95, 0.66, 0.4), vec3(1, 0.88, 0.68), smoothstep(-0.35, 0.35, v1)), vec3(0.62, 0.32, 0.26), smoothstep(0.12, 0.5, v2.add(rizo.mul(0.35)))).toVar();
    // la sombra del anillo cruza el planeta en rayas
    const P0: V = N.mul(RP).toVar(), ta = P0.y.negate().div(uLuzP.y), rA = length(P0.add(uLuzP.mul(ta)).xz).toVar(), raya = step(0, ta).mul(smoothstep(21000, 22000, rA)).mul(smoothstep(60000, 52000, rA)).mul(mx_noise_float(vec3(rA.mul(0.0011), 5, 1)).mul(0.5).add(0.6));
    const borde = pow(float(1).sub(max(dot(N, d.negate()), 0)), 3); return gas.mul(dia.mul(1.25).mul(raya.mul(0.86).oneMinus()).add(0.012)).add(vec3(1, 0.62, 0.34).mul(borde).mul(dia.mul(1.1).add(0.03))); });
    // una luna de hielo, detrás del anillo grande: ocupa siempre el mismo trozo de cielo
    const lc = dot(d, uLuna), RL = 0.15, lx: V = d.sub(uLuna.mul(lc)).div(RL).toVar(), l2 = dot(lx, lx).toVar(), hayL = step(0, lc).mul(smoothstep(1, 0.985, l2)).toVar(), nL: V = lx.sub(uLuna.mul(sqrt(max(float(1).sub(l2), 0)))).toVar(), cL: V = si(hayL, () => { const mar = mx_noise_float(nL.mul(2.3)).add(mx_noise_float(nL.mul(7)).mul(0.5)), grieta = smoothstep(0.05, 0, abs(mx_noise_float(nL.mul(4.2).add(3)))); return mix(vec3(0.62, 0.7, 0.8), vec3(1, 0.97, 0.9), smoothstep(-0.4, 0.5, mar)).mul(grieta.mul(0.4).oneMinus()).mul(smoothstep(-0.05, 0.55, dot(nL, uSun)).mul(1.15).add(0.015)); });
    // llanura del anillo
    const lado = step(uSuelo, C.y).toVar(), dy = mix(max(d.y, 1e-5), min(d.y, -1e-5), lado), tA = uSuelo.sub(C.y).div(dy).toVar(), hayA = step(1e-4, d.y.mul(lado.mul(2).sub(1)).negate()), Q: V = C.add(d.mul(tA)).toVar(), q: V = Q.sub(uAni).toVar(), r = length(q.xz).toVar();
    const dentro = smoothstep(21000, 21600, r).mul(smoothstep(61000, 57000, r)), llanura = (): V => { const lejos = tA.toVar(), ancha = mx_noise_float(vec3(r.mul(0.0011), 5, 1)).mul(0.5).add(0.5), media = mx_noise_float(vec3(r.mul(0.006), 2, 9)).mul(0.5).add(0.5), fina = mix(float(0.5), mx_noise_float(vec3(r.mul(0.045), 8, 4)).mul(0.5).add(0.5), exp(lejos.mul(-0.00022)));
    const an = TSL.atan(q.z, q.x).mul(LEJOS).toVar(), g1 = mx_noise_float(vec3(r.mul(0.07), 3, an.mul(0.006))), g2 = mx_noise_float(vec3(r.mul(0.34), 9, an.mul(0.05))), cerca = exp(lejos.mul(-0.0008)).toVar(), grano = mix(float(1), smoothstep(-0.4, 0.6, g1.add(g2.mul(0.7))).mul(1.45).add(0.1), cerca);
    // de cerca, el anillo son témpanos sueltos: cara al sol encendida, la otra azul, y su sombra en el de al lado
    const bulto: V = vec3(1, 1, 1).toVar(); If(cerca.greaterThan(0.05), () => {
      const cw: V = vec2(r, an).mul(0.021).add(vec2(g1, g2).mul(0.35)).toVar(), so: V = vec2(uSun.x.mul(q.x).add(uSun.z.mul(q.z)), uSun.z.mul(q.x).sub(uSun.x.mul(q.z))).div(r), w0 = mx_worley_noise_float(cw, float(1)).toVar(), w1 = mx_worley_noise_float(cw.add(so.mul(0.24)), float(1)).toVar(), bl = smoothstep(0.52, 0.4, w0), al = smoothstep(-0.12, 0.2, w1.sub(w0));
      bulto.assign(mix(vec3(1, 1, 1), mix(vec3(0.5, 0.52, 0.62).mul(smoothstep(0.2, 0.5, w1).mul(0.75).add(0.25)), mix(vec3(0.34, 0.5, 0.86), vec3(1.75, 1.62, 1.42), al), bl), smoothstep(0.05, 0.4, cerca)));
    });
    const den = smoothstep(0.3, 1.0, ancha.mul(0.5).add(media.mul(0.45)).add(fina.mul(0.42))).toVar(), hueco = smoothstep(0.02, 0.07, abs(fract(r.div(9300)).sub(0.5)));
    const om: V = uSun, bb = dot(q, om), hh = bb.mul(bb).sub(dot(q, q).sub(R2)), noche = step(bb, 0).mul(smoothstep(0, RP * RP * 0.06, hh)).toVar();
    const frente = pow(max(dot(normalize(vec3(d.x, 0, d.z)), normalize(vec3(uSun.x, 0, uSun.z))), 0), 3), hielo: V = mix(vec3(0.42, 0.33, 0.4), vec3(1, 0.84, 0.64), smoothstep(0.35, 0.85, den)), cA: V = hielo.mul(den.mul(0.85).add(0.1)).mul(grano).mul(frente.mul(0.8).add(0.55)).mul(noche.mul(0.95).oneMinus()).mul(bulto).add(vec3(0.02, 0.025, 0.05)).mul(mix(vec3(0.5, 0.78, 1.15), vec3(1, 1, 1), lado));
    // en la cornisa, el lado de fuera de la llanura está arrancado: `uCorte` lleva la dirección, la distancia y cuánto
    const fuera = d.x.mul(uCorte.x).add(d.z.mul(uCorte.y)).mul(tA).sub(uCorte.z).add(g1.mul(45)), roto = smoothstep(-30, 30, fuera).mul(uCorte.w).oneMinus().mul(smoothstep(uHoyo.z.mul(0.62), uHoyo.z, length(Q.xz.sub(uHoyo.xy)).add(g1.mul(170)).add(g2.mul(40))).oneMinus().mul(uHoyo.w).mul(0.93).oneMinus());
    const aA = hayA.mul(dentro).mul(roto).mul(hueco.mul(0.85).add(0.15)).mul(smoothstep(0.02, 0.45, den).mul(0.72).add(0.28)).mul(mix(float(1), grano.min(1), cerca.mul(0.55))).toVar(); return MOVIL ? vec4(cA, aA) : { xyz: cA, w: aA }; };
    const ani: V = MOVIL ? soloSi(hayA.mul(dentro).greaterThan(0), llanura) : llanura(), cA: V = ani.xyz, aA: V = ani.w, delante = step(tA, mix(float(1e9), tS, toca));
    const kA = aA.mul(mix(float(1), delante, toca)).toVar(), kP = toca.mul(canto).toVar(), col: V = mix(cP, cA, kA); // el anillo, sobre el planeta o sobre las estrellas
    const base: V = mix(mix(cL, cA, kA), col, step(0.001, kP)), solo = max(kA, kP); return vec4(mix(cA, base, max(hayL, step(0.001, kP))), max(solo, hayL));
  })();
  return m;
}

/** Marco de la pista en un metro: x a la derecha, y arriba, −z hacia delante, con su peralte. */
const O = new Float64Array(12);
function en(cu: Curve, s: number, x: number, y: number): M4 { cu.at(s, x, y, O, true); const U = v3(O[6], O[7], O[8]), F = v3(O[9], O[10], O[11]).normalize(), R = v3().crossVectors(F, U).normalize(); U.crossVectors(R, F); return new THREE.Matrix4().makeBasis(R, U, F.negate()).setPosition(O[0]!, O[1]!, O[2]!); }
const pos = (m: M4) => v3().setFromMatrixPosition(m);
/** Peñasco de hielo. */
function hielo(R: number, z: number, d = 1) { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = R * (1 + fbm(a * 1.4 + z, b * 1.4, c * 1.4 + z, 3) * 0.9); p.setXYZ(i, a * k * 1.25, b * k * 0.8, c * k); } return g; }

const monta: Propio = (t: Taller, q) => {
  const { lv } = t, cu = t.env.cu, r = () => t.R(), hy = (s: number) => t.hy(s), L = (slot: string, g: THREE.BufferGeometry, tint?: number, tile = 9, panel = 0): Pieza => ({ slot, g: prep(g, r()), tint, tile, panel }), mov: ((s: number, seg: number, cam: P3) => void)[] = [], propias: { dispose(): void }[] = [];
  const estado = () => q.estado()?.t ?? 0;
  // --- planeta y llanura
  let bajoR = 0; const LP = v3();
  let techo = -1e9; for (let s = 0; s < 1000; s += 40) { cu.at(s, 0, hy(s), O); techo = Math.max(techo, O[1]! + 78); }
  // hielo de espacio en una malla cada 600 m, que se apaga al quedar atrás
  const grupos = new Map<number, Trozo[]>(), suelta = (s: number, c: Trozo) => { const k = Math.floor(s / 600); grupos.set(k, [...(grupos.get(k) ?? []), c]); };
  // carámbanos que cuelgan del anillo en el primer kilómetro, a los dos lados del camino
  for (let s = 70, i = 0; s < 960; s += 27, i++) { const d = i % 2 ? 1 : -1, x = d * (i % 5 === 0 ? t.entre(42, 56) : t.entre(60, 190)), W = pos(t.marco(s, x, 0)), H = t.entre(45, 100), R = H * t.entre(0.13, 0.22), c = carambano(H, R, i * 1.37 + 1); c.g.translate(W.x, techo + 3, W.z); if (!t.pisa(c.g, 6)) suelta(s, c); }
  { let y = 1e9; for (let s = 0; s < lv.length; s += 40) { cu.at(s, 0, hy(s), O); y = Math.min(y, O[1]!); } const bajo = (bajoR = y - 95), a = -0.35, [m0, m1] = sec(lv, 'Silencio'), [c0, c1] = sec(lv, 'La cornisa'); uAni.value.set(Math.sin(a) * LEJOS, bajo, -Math.cos(a) * LEJOS);
    // tres sitios: por debajo del anillo hasta el m 950, donde se cruza; encima; y en la cornisa, sin suelo por fuera y con el planeta debajo
    mov.push((s) => { uSuelo.value = techo + (bajo - techo) * ss(950, 1080, s); const k = ss(c0 - 330, c0, s) * (1 - ss(c1 - 40, c1 + 260, s)); let e = -0.36 * k, g = a; uLuzP.value.copy(uSun.value); if (k > 0) { cu.at(s, 0, 0, O, true); const h = Math.atan2(O[9]!, -O[11]!) - a; g += k * (0.5 * (h - Math.round(h / TAU) * TAU) + 0.35); } { /* al salir del anillo roto, el planeta entero de frente; cambia de sitio con el cielo tapado */ const f = ss(m0 + 165, m0 + 215, s) * (1 - ss(m1 + 500, m1 + 1000, s)); if (f > 0) { cu.at(m1 + 60, 0, 0, O, true); const h0 = Math.atan2(O[9]!, -O[11]!), h = h0 + 0.3 - g, l = h0 + 2.0; uLuzP.value.lerp(LP.set(Math.sin(l), 0.24, -Math.cos(l)).normalize(), f).normalize(); g += f * (h - Math.round(h / TAU) * TAU); e += 0.27 * f; } }
      uPla.value.set(Math.sin(g) * LEJOS * Math.cos(e), bajo + Math.sin(e) * LEJOS, -Math.cos(g) * LEJOS * Math.cos(e));
      const w = ss(c0 - 90, c0 + 60, s) * (1 - ss(c1 - 20, c1 + 130, s)); if (w > 0) { cu.at(s, 0, 0, O, true); const n = Math.hypot(O[9]!, O[11]!) || 1; uCorte.value.set(-O[11]! / n, O[9]! / n, 60, w); } else uCorte.value.w = 0; });
    { const h = -2.3, e = 0.3; uLuna.value.set(Math.sin(h) * Math.cos(e), Math.sin(e), -Math.cos(h) * Math.cos(e)); } const g = new THREE.SphereGeometry(6000, 48, 32), m = new THREE.Mesh(g, fondo()); m.name = 'planeta y anillo'; m.frustumCulled = false; m.renderOrder = -50; m.castShadow = m.receiveShadow = false; t.root.add(m); propias.push(g, m.material as THREE.Material); mov.push((_, __, cam) => { m.position.copy(cam); }); }
  // --- hielo suelto: cerca pasa como una ráfaga, abajo acompaña
  for (let s = 40; s < lv.length + 200; s += 13) { const d = r() < 0.5 ? -1 : 1, k = r(), x = d * (k < 0.35 ? t.entre(30, 60) : t.entre(60, 260)), R = k < 0.35 ? t.entre(0.8, 3) : t.entre(3, 15), M = t.marco(s, x, t.entre(-60, k < 0.35 ? 18 : 60)), sem = r() * 90; if (r() < 0.75) { const c = pedrusco(R, sem); c.g.applyMatrix4(M); if (!t.pisa(c.g, 5)) suelta(Math.max(0, s), c); continue; } const g = hielo(R, sem).applyMatrix4(M); if (!t.pisa(g, 5)) t.trozo(s).push({ slot: 'basalt', g: prep(g, r()), tint: 0xb8a69c, tile: 6 }); }
  { const m = hieloDeEspacio('suelto', true); propias.push(m); for (const [k, L] of grupos) { const x = new THREE.Mesh(junta(L), m); x.name = 'hielo suelto'; x.castShadow = x.receiveShadow = false; t.root.add(x); propias.push(x.geometry); mov.push((s) => { x.visible = s < k * 600 + 700 && s > k * 600 - 2600; }); } }

  // --- el momento: el anillo se rompe (w7l1-anillo.ts)
  { const [a, z] = sec(lv, 'Silencio'), golpe = a + 90, r0 = anilloRoto(t, q, { golpe, dentro: z + 10 - golpe, suelo: bajoR, uHoyo }) as ReturnType<typeof anilloRoto> & { mira(c: P3): void }; mov.push((s, _, cam) => { r0.mira(cam); r0.mueve(s); }); propias.push({ dispose: () => r0.tira() }); }

  // --- los aros: llanta dentada, buje y palas. Giran con la simulación
  for (const b of [...lv.blades, ...SUELTOS.map((u) => ({ s: u.s, x: 0, y: hy(u.s) + ARO.eje * u.k, r0: ARO.r0 * u.k, r1: ARO.r1 * u.k, n: 5, w: 2.2, beats: u.beats, phase: 0, dir: u.dir, corta: true }))]) {
    const M = en(cu, b.s, b.x, b.y), P: Pieza[] = [], R = b.r1 + 1.5, N = 36, fin = b.dir < 0, Q = (g: THREE.BufferGeometry, claro: number, tile: number, panel: number) => L('metal_painted', g, fin ? 0xc4301c : claro, tile, panel), h = b.y - hy(b.s);
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, z = ((i + 1) / N) * TAU, p = (k: number, e: number) => v3(Math.cos(k) * e, Math.sin(k) * e, 0); P.push(L(fin ? 'basalt' : 'metal_painted', beam(p(a, R), p(z, R), fin ? 5.5 : 3.2, 5), fin ? 0x4a4654 : i % 3 ? 0xd8c8b0 : 0xe07a34, 7, 5)); if (!fin) P.push(L('brass', beam(p(a, R + 1), p(a, R + 4.4), 3, 3.4), undefined, 5)); else if (i % 6 === 0) P.push(Q(beam(p(a, R + 2), p(a + 0.16, R + 17), 3.6, 4), 0, 7, 5)); if (i % 2) P.push(L('glow', beam(p(a, R - 1.8), p(z, R - 1.8), 0.4, 5.3))); }
    P.push(L('steel', new THREE.CylinderGeometry(b.r0 - 1, b.r0 - 1, 5, 20).rotateX(Math.PI / 2), 0xb0b4c0), L('glow2', new THREE.TorusGeometry(b.r0 - 1.5, 0.6, 5, 24).translate(0, 0, 2.7)), L('brass', new THREE.SphereGeometry(4, 14, 10).translate(0, 0, 2)));
    for (let k = 0; k < b.n && !('corta' in b); k++) { const G = new THREE.Matrix4().makeRotationZ((k / b.n) * TAU), a = (x: Pieza) => { x.g.applyMatrix4(G); P.push(x); }; a(fin ? Q(box(b.r1 - b.r0 + 3, b.w * 2 - 0.8, 1.6, v3((b.r0 + b.r1) / 2, 0, 0)), 0, 6, 4) : L('metal_plate', box(b.r1 - b.r0 + 3, b.w * 2 - 0.8, 1.6, v3((b.r0 + b.r1) / 2, 0, 0)), 0x8a8ea0, 6, 4)); for (const e of [-1, 1]) a(L('glow', box(b.r1 - b.r0, 0.6, 2.1, v3((b.r0 + b.r1) / 2, e * (b.w - 0.3), 0)))); if (!fin) for (let x = b.r0 + 4; x < b.r1 - 2; x += 5.5) for (const e of [-1, 1]) a(L('glow', beam(v3(x, 0, 0.95), v3(x + 2.2 * -b.dir, e * (b.w - 0.9), 0.95), 0.7, 0.5))); }
    const m = t.gigante(P, M, { poda: false, sombra: false })!, G = new THREE.Matrix4(); m.name = 'aro'; m.frustumCulled = false; mov.push((s) => { m.visible = s > b.s - 1500 && s < b.s + 1; /* cruzada, la pala quedaba entre la nave y la cámara y llenaba la pantalla */ if (!m.visible) return; m.matrix.copy(M).multiply(G.makeRotationZ(bladeAngle(b as (typeof lv.blades)[number], estado(), lv.bpm))); m.matrixWorldNeedsUpdate = true; });
    // marco fijo por fuera, partido, con luces; y la ranura por la que la pala cruza la calzada
    const F: Pieza[] = [], R2 = R + 11; for (let i = 0; i < 40; i++) { if (fin || i % 10 > 6) continue; const a = (i / 40) * TAU + 0.3, z = ((i + 1) / 40) * TAU + 0.3, p = (k: number, e: number) => v3(Math.cos(k) * e, Math.sin(k) * e, 0); F.push(L('basalt', beam(p(a, R2), p(z, R2), 7, 11), 0xa89cc0, 9, 6)); if (i % 2) F.push(L('glow2', beam(p(a, R2 - 3.8), p(z, R2 - 3.8), 0.5, 1))); }
    const y0 = -h; F.push(L('basalt', box(31, 0.12, 3, v3(0, y0 + 0.06, 0)), 0x101018)); for (const e of [-1, 1]) F.push(L('glow', box(31, 0.16, 0.45, v3(0, y0 + 0.1, e * 1.9)))); t.gigante(F, M, { poda: false, sombra: false, con: Math.floor(b.s / 1500) });
  }

  // --- la cornisa: el borde de fuera se suelta a trozos 60 m por delante de la nave, siempre fuera de la calzada
  { const [a, z] = sec(lv, 'La cornisa'); for (let s = a + 190, i = 0; s < z - 50; s += 34, i++) { const y = hy(s); if (y < -50) continue; const M = en(cu, s, 0, y), c = v3(20.5, -1.6, 0), P = [L('concrete', box(8.6, 3, 31, v3(0, 0, 0)), 0xe0d4d0, 9, 6), L('glow2', box(0.5, 0.3, 29, v3(-3.9, 1.6, 0))), L('basalt', box(6, 5, 24, v3(0.4, -3.6, 0)), 0x8c84a4, 9)], m = t.gigante(P, M, { poda: false, sombra: false })!, A = new THREE.Matrix4(), G = new THREE.Matrix4(), ej = v3(0.3, 0, i % 2 ? -1 : -0.7).normalize(); m.name = 'borde'; m.frustumCulled = false;
      mov.push((n) => { m.visible = n > s - 480 && n < s + 40; if (!m.visible) return; const k = Math.max(0, (n - s + 60) / 80); A.makeTranslation(c.x + k * 7, c.y - k * k * 24, 0); m.matrix.copy(M).multiply(A).multiply(G.makeRotationAxis(ej, k * 0.8)); m.matrixWorldNeedsUpdate = true; }); } }

  // --- el canal: costillas y placas alrededor de la pista que da la vuelta
  { const [a, z] = sec(lv, 'El canal'), s0 = a + 110, s1 = z - 30, NC = 16, R = 36, yc = 13, P: Pieza[] = [], p = (s: number, k: number, e = R) => { const y = hy(s); cu.at(s, Math.cos(k) * e, y + yc + Math.sin(k) * e, O); return v3(O[0], O[1], O[2]); };
    for (let s = s0, i = 0; s <= s1; s += 22, i++) for (let k = 0; k < NC; k++) { const A = (k / NC) * TAU, B = ((k + 1) / NC) * TAU, gordo = i % 4 === 0; P.push(L(gordo ? 'metal_painted' : 'brass', beam(p(s, A), p(s, B), gordo ? 3.4 : 1.6, gordo ? 5 : 2), gordo ? 0xe07a34 : 0xe8d8b8, 8, gordo ? 5 : 0)); if (gordo && k % 2) P.push(L('glow', beam(p(s, A, R - 2.4), p(s, B, R - 2.4), 0.6)));
      if (s + 22 <= s1) { if (k % 4 === 0) P.push(L('steel', beam(p(s, A), p(s + 22, A), 1.8), 0xc8ccd8, 8)); if (k % 8 === 2) P.push(L('glow2', beam(p(s, A, R - 1.4), p(s + 22, A, R - 1.4), 0.5))); if (k % 4 === 1 || (k % 4 === 2 && i % 3)) P.push(L('metal_plate', beam(p(s, (A + B) / 2, R + 1.5), p(s + 21, (A + B) / 2, R + 1.5), 13, 1.2), 0x9890b0, 12, 6)); } }
    const M = t.marco((s0 + s1) / 2), I = M.clone().invert(); for (const x of P) x.g.applyMatrix4(I); t.gigante(P, M, { sombra: false }); }

  // --- pistas lejanas de escala: arcos rotos en la honda
  { const [a, z] = sec(lv, 'La honda'); for (let s = a + 120, i = 0; s < z; s += 190, i++) { const M = t.marco(s, 0, -6, 0, (r() - 0.5) * 0.5), P: Pieza[] = [], R = 62 + (i % 3) * 16, d0 = i % 2 ? 0.25 : 1.1; for (let k = 0; k < 13; k++) { const A = d0 + k * 0.17, B = A + 0.17, e = (k0: number) => v3(Math.cos(k0) * R, Math.sin(k0) * R, 0); P.push(L('basalt', beam(e(A), e(B), 9 - Math.abs(k - 6) * 0.5, 15), 0xb0a4c8, 10, 7), L(k % 2 ? 'glow2' : 'brass', beam(e(A).multiplyScalar(0.92), e(B).multiplyScalar(0.92), 0.7, 3))); } t.gigante(P, M, { con: 40 + (i >> 1), sombra: false }); } }

  // --- el anillo grande: a la izquierda de la rampa y girado 45 grados hacia la cámara, para que se vea entero. Se abre en dos mitades mientras la nave recorre los últimos 280 m
  const labio = lv.blocks.filter((b) => b.role === 'floor' && b.y1 > b.y0 + 5).sort((p, q) => q.s1 - p.s1)[0]!, sL = labio.s1, RG = 380;
  { const NG = 60, ANCHO = 74, ESC = 0.55, m0 = en(cu, sL, 0, labio.y1), ade = v3().setFromMatrixColumn(m0, 2).negate().setY(0).normalize(), der = v3(-ade.z, 0, ade.x), pie = pos(m0).addScaledVector(ade, 330).addScaledVector(der, -215).add(v3(0, -70, 0));
    const M0 = new THREE.Matrix4().makeRotationY(Math.atan2(-ade.x, -ade.z) + Math.PI / 4).scale(v3(ESC, ESC, ESC)).setPosition(pie);
    // en el marco M0 el centro está arriba; ángulo 0, el pie; crece hacia delante
    const pt = (a: number, e = RG) => v3(0, RG - Math.cos(a) * e, -Math.sin(a) * e), gajo = (i: number): Pieza[] => { const a = (i / NG) * TAU, z = ((i + 1) / NG) * TAU, P: Pieza[] = [], tr = (x: Pieza) => { P.push(x); }, largo = pt(a).distanceTo(pt(z)), m = (a + z) / 2, G = new THREE.Matrix4().makeRotationX(m).setPosition(pt(m)), k = (g: THREE.BufferGeometry) => g.applyMatrix4(G);
      tr(L('concrete', k(box(ANCHO, 9, largo + 0.6, v3(0, -5, 0))), i % 5 ? 0xe8dcd4 : 0xc8a890, 15, 9)); for (const x of [-14, 14]) tr(L('glow', k(box(1.6, 0.5, largo * 0.55, v3(x, -0.3, 0))))); for (const d of [-1, 1]) { tr(L('metal_painted', k(box(8, 26, largo * 0.94, v3(d * (ANCHO / 2 + 1), -2, 0))), i % 5 ? 0xf0e2cc : 0xe07a34, 12, 6)); tr(L('glow', k(box(0.9, 1.2, largo * 0.9, v3(d * (ANCHO / 2 - 2), 0.5, 0))))); tr(L('glow2', k(box(0.8, 1, largo * 0.6, v3(d * (ANCHO / 2 + 3.8), -1, 0))))); } tr(L('brass', k(box(ANCHO + 20, 17, 6, v3(0, -5, largo / 2))), undefined, 9)); tr(L('basalt', k(box(ANCHO * 0.6, 14, largo * 0.5, v3(0, -15, 0))), 0x8c84a4, 11, 7));
      for (const x of t.pueblo(3, 12, () => 0, 'concrete', 0xd8d0e0)) { x.g.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI).setPosition(0, -22, 0)); k(x.g); P.push(x); } return P; };
    // dos mitades: se rompe por arriba y por el pie, y cada una se tumba hacia su lado; luego siguen yéndose despacio
    const partes: [number, number, number][] = [[0, 30, 1], [30, 60, -1]], AB = sL - 280, CE = sL - 110;
    const rotos: P3[] = []; for (const [i0, i1, lado] of partes) { const P: Pieza[] = []; for (let i = i0; i < i1; i++) P.push(...gajo(i)); const m = t.gigante(P, M0, { poda: false, sombra: false })!, c = pt((((i0 + i1) / 2) / NG) * TAU), G = new THREE.Matrix4(), A = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z), B = new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z), ej = v3(1, 0, 0.12 * lado).normalize(), D = new THREE.Matrix4(); m.name = 'anillo'; m.frustumCulled = false; if (lado > 0) for (const e of [i0, i1]) rotos.push(pt((e / NG) * TAU));
      mov.push((s) => { m.visible = s > sL - 2700 && s < sL + 900; if (!m.visible) return; const k = ss(AB, CE, s) + 0.5 * cl((s - CE) / 900); D.makeTranslation(0, -45 * k, -165 * lado * k); m.matrix.copy(M0).multiply(D).multiply(A).multiply(G.makeRotationAxis(ej, -0.42 * lado * k)).multiply(B); m.matrixWorldNeedsUpdate = true; }); }
    // el estallido: solo al cruzar esos metros corriendo
    let ant = 0; const w = v3(); mov.push((s) => { const pasa = (d: number) => ant < sL + d && s >= sL + d && s - ant < 30; for (const [d, i] of [[-280, 1], [-240, 0], [-200, 1], [-150, 0]] as const) if (pasa(d)) { q.suena('boom', -0.4, 60); q.tiembla(d === -280 ? 1.6 : 0.8); w.copy(rotos[i]!).applyMatrix4(M0); for (const x of [-16, 14]) q.blasts.add('bola', w.clone().add(v3(x, 0, 0)), v3(0, 6, 0), 26, 1.3); } if (pasa(-280)) q.empuja(3); ant = s; }); }

  // --- el segundo anillo, tumbado: borde alto por fuera a lo largo de la curva, y el resto de la vuelta hasta cerrarse, con el buje en medio
  { const [a, z] = sec(lv, 'Contra el giro'), P: Pieza[] = [], paso = 20; for (let s = a + 60, i = 0; s < z + 40; s += paso, i++) { const M = en(cu, s + paso / 2, 0, hy(s + paso / 2)), k = (g: THREE.BufferGeometry) => g.applyMatrix4(M); P.push(L('concrete', k(box(3, 15, paso + 1, v3(-26, 2, 0))), 0xe0d4d0, 11, 6), L('metal_painted', k(box(5, 2.4, paso * 0.96, v3(-26, 10, 0))), i % 4 ? 0xe4d6c0 : 0xe07a34, 8), L('glow', k(box(0.6, 0.9, paso * 0.9, v3(-24.2, 6, 0)))), L('basalt', k(box(5, 6, paso + 1, v3(-22, -8, 0))), 0x8c84a4, 12, 7), L('steel', k(box(1.2, 1.2, paso + 1, v3(21, -7, 0))), 0xb0b4c0)); /* debajo de la calzada, nada: un fondo ahí parecía suelo */ if (i % 3 === 0) P.push(L('brass', k(box(4, 24, 3, v3(-28.5, 3, 0))), undefined, 7), L('glow2', k(box(1, 1, 1, v3(-28.5, 16, 0))))); if (i % 3 === 1) for (const e of [-2.4, 2.4]) P.push(L('glow', k(beam(v3(-24.2, 3, e + 2), v3(-24.2, 1, e - 1), 0.7)))); }
    const mid = (a + 200 + z) / 2, M = t.marco(mid), I = M.clone().invert(), c1 = pos(en(cu, a + 260, 0, hy(a + 260))), c2 = pos(en(cu, z - 60, 0, hy(z - 60))), m0 = en(cu, a + 260, 0, 0), der = v3().setFromMatrixColumn(m0, 0).setY(0).normalize(), RB = (100 / GIRO) * (180 / Math.PI), C = c1.clone().addScaledVector(der, RB); C.y = (c1.y + c2.y) / 2;
    const A1 = Math.atan2(c2.z - C.z, c2.x - C.x), A0 = Math.atan2(c1.z - C.z, c1.x - C.x); let vuelta = A0 - A1; while (vuelta < 0) vuelta += TAU; const n = Math.round((vuelta * RB) / 26), e = (k: number, R: number, y: number) => v3(C.x + Math.cos(k) * R, c2.y + (c1.y - c2.y) * cl((k - A1) / vuelta) + y, C.z + Math.sin(k) * R);
    for (let i = 10; i < n - 10; i++) { const k0 = A1 + (vuelta * i) / n, k1 = A1 + (vuelta * (i + 1)) / n; P.push(L('concrete', beam(e(k0, RB, -6), e(k1, RB, -6), 9, 42), 0xe8dcd4, 13, 8), L('metal_painted', beam(e(k0, RB + 26, 0), e(k1, RB + 26, 0), 15, 4), i % 4 ? 0xe4d6c0 : 0xe07a34, 10, 6), L('glow', beam(e(k0, RB + 23, 4), e(k1, RB + 23, 4), 0.9))); }
    for (let i = 0; i < 6; i++) { const k = A1 + (i / 6) * TAU; P.push(L('steel', beam(e(k, 40, -30), e(k, RB - 34, -26), 5, 4), 0xb0b4c0, 10, 6)); } P.push(L('brass', new THREE.SphereGeometry(44, 28, 18).translate(C.x, C.y - 26, C.z), undefined, 16), L('glow2', new THREE.TorusGeometry(47, 1.6, 6, 48).rotateX(Math.PI / 2).translate(C.x, C.y - 26, C.z)), L('fuego', new THREE.CylinderGeometry(18, 18, 6, 24).translate(C.x, C.y + 17, C.z)));
    for (const x of P) x.g.applyMatrix4(I); t.gigante(P, M, { sombra: false }); }
  return { mueve: (s, seg, cam) => { for (const f of mov) f(s, seg, cam); }, tira: () => { for (const g of propias) g.dispose(); } };
};
export default monta;
