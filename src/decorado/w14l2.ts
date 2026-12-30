// El lago de «Lago negro»: hielo de noche con la aurora dentro, el submarino que primero es una sombra y luego lo rompe todo, las placas que se alzan, la grieta y los torpedos.
// Todo depende del metro de la nave: al reaparecer y en la repetición sale igual.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { hielo as cala, normalHielo } from '../render/hielo.ts';
import { beam, box, prep, type Part } from '../render/mega.ts';
import { abeto } from '../render/mundos/nieve.ts';
import { shared } from '../render/shared.ts';
import { blockOffset } from '../sim/sim.ts';
import { ABRE, ESCOTILLAS, SUB } from '../levels/nuevos/w14l2.ts';
const { abs, attribute, cameraPosition, clamp, dot, exp, float, length, max, mix, mx_noise_float, normalize, normalWorld, output, positionWorld, pow, sin, smoothstep, sqrt, step, time, uv, varying, vec2, vec3, vec4, Fn } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number }; type D4 = [number, number, number, number];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mz = (a: number, b: number, t: number) => a + (b - a) * t;
/** Metros del hielo a la calzada, y del lomo del submarino a su eje. */
const LIBRE = 2.6;

/** Metros que mandan, sacados del propio mapa. */
export function hitos(lv: Level) { const de = (n: string) => lv.sections.find((q) => q.name === n)!.s; return { negro: de('Hielo negro'), grieta: de('La grieta'), isla: de('La isla'), cincuenta: de('Las de cincuenta'), silencio: de('Silencio'), placa: de('La placa grande'), pop: de('El lomo') + 20, roto: de('El lago roto'), torpedos: de('Torpedos'), hogueras: de('Hogueras'), meta: de('Meta') }; }
const piso = (lv: Level, s: number) => { let y = 1e9; for (const b of lv.blocks) if (b.role === 'floor' && !b.propio && !b.lvl && b.s0 <= s + 45 && b.s1 >= s - 45) y = Math.min(y, b.y0); return y > 1e8 ? null : y; };

const uSub = shared(new THREE.Vector4(0, 0, 0, -1)), uSubK = shared(new THREE.Vector2(0, 1)), uS = shared(0); // sitio y rumbo del submarino; cuánto se ve y lo encendidas que van sus luces; metro de la nave
const conAire = (c: V, k = 0.7): V => { const d = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return mix(c, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.6)), exp(l.mul(uFogD).mul(k).negate()).oneMinus().mul(0.95)); };
/** La aurora en una dirección: cortinas plegadas, verdes abajo y violetas arriba. `n`, planos de altura. */
function aurora(d: V, n: number): V {
  const y: V = d.y.max(0.02).toVar(), base: V = d.xz.div(y.add(0.16)).toVar(), t: V = time.mul(0.02).toVar(); let c: V = vec3(0);
  for (let i = 0; i < n; i++) { const h = (i + 0.5) / n, q: V = base.mul(0.52 + h * 0.34).toVar(), pl: V = mx_noise_float(vec3(q.mul(0.75), t)).toVar(), v: V = mx_noise_float(vec3(q.x.mul(0.55).add(pl.mul(1.5)), q.y.mul(0.2).add(pl), t.mul(0.7).add(4))).toVar(), hoja: V = pow(abs(v).mul(4.2).oneMinus().max(0), 2.2), rayo = mx_noise_float(vec3(q.mul(5.5), t.mul(5))).mul(0.45).add(0.75); c = c.add(mix(vec3(0.05, 1, 0.5), vec3(0.5, 0.16, 0.95), float(Math.pow(h, 1.3))).mul(hoja).mul(rayo).mul(1 - h * 0.45)); }
  return c.mul(3.4 / n).mul(smoothstep(0.03, 0.2, d.y)).mul(smoothstep(1.05, 0.55, d.y).mul(0.7).add(0.3));
}
/** El submarino visto desde arriba en un punto del mapa: cuánto hay de casco, sus ojos de buey y el resplandor alrededor. */
function silueta(w: V) {
  const q = w.sub(uSub.xy), a: V = dot(q, uSub.zw).toVar(), c: V = abs(q.x.mul(uSub.w).sub(q.y.mul(uSub.z))).toVar(), L = SUB.len / 2, u: V = abs(a).div(L).toVar();
  const gordo: V = sqrt(u.mul(u).mul(u).oneMinus().max(0)).mul(25).toVar(), som = smoothstep(gordo.add(3), gordo.sub(2), c).mul(step(u, 1)), timon = smoothstep(5, 2, abs(a.add(L - 26))).mul(smoothstep(38, 34, c));
  const cel: V = a.div(17).fract().sub(0.5).mul(17), ojo: V = length(vec2(cel, c.sub(15))).toVar(), luz = smoothstep(3.8, 2, ojo).add(exp(ojo.mul(-0.26)).mul(0.6)).mul(step(u, 0.86)), foco = exp(length(vec2(a.sub(L + 26), c).div(vec2(34, 16))).mul(-1.8));
  return { som: max(som, timon).mul(uSubK.x), luz: luz.add(foco.mul(1.3)).mul(uSubK.x).mul(uSubK.y), halo: exp(max(c.sub(20), 0).mul(-0.028)).mul(smoothstep(1.5, 0.75, u)).mul(uSubK.x) };
}
/** Punto que se ve al mirar `hondo` metros por debajo del hielo: así la sombra resbala respecto a las grietas al avanzar. */
const hondura = (hondo: number): V => { const d: V = normalize(positionWorld.sub(cameraPosition)).xz.div(1.31).toVar(); return positionWorld.xz.add(d.div(sqrt(max(dot(d, d).oneMinus(), 0.2))).mul(hondo)).toVar(); };
const NARANJA = [3.4, 1.05, 0.16] as const;
const debajo = (hondo: number, k = 1) => (): V => { const w = hondura(hondo), { som, luz, halo } = silueta(w), n = mx_noise_float(vec3(w.mul(0.05), 3)).mul(0.5).add(0.6); return mix(vec3(0.01, 0.05, 0.085).mul(n), vec3(0.16, 1.15, 1.1), halo.mul(halo).mul(1.9)).mul(som.mul(0.96).oneMinus()).add(vec3(...NARANJA).mul(luz)).mul(k); };
/** Lo que el hielo refleja del cielo. */
const espejo = (n: number): V => { const d: V = normalize(positionWorld.sub(cameraPosition)).toVar(), fr = pow(abs(d.y).oneMinus(), 4).mul(0.75).add(0.06); return aurora(vec3(d.x, abs(d.y).max(0.05), d.z), n).mul(fr); };
export const sitio: Sitio = {
  sin: ['vistas', 'mega', 'siembra'],
  look: { ring: '', bajoHielo: (p: V) => debajo(16, 1.7)().add(espejo(2).mul(1.4)), weather: 'snow', fog: 0x14304a, fogSun: 0x3f9ab0, fogD: 0.0005, acts: [{ at: 0 }, { at: 0.6, fog: 0x102a40 }, { at: 1, fog: 0x18344c }] },
};

let lago: THREE.MeshStandardNodeMaterial | null = null, lejano: THREE.MeshStandardNodeMaterial | null = null, cielo: THREE.MeshBasicNodeMaterial | null = null, raja: THREE.MeshBasicNodeMaterial | null = null, pino: THREE.MeshStandardNodeMaterial | null = null;
/** Hielo negro, nieve y agua. aD: distancia a la pista, agua abierta, delgadez del canto y nieve (0 a 1). `cerca`, con grietas por dentro; quiere uv en metros. */
function materialLago(cerca: boolean) {
  const ya = cerca ? lago : lejano; if (ya) return ya; const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); if (cerca) lago = m; else lejano = m; m.name = cerca ? 'lago de cerca' : 'lago'; m.fog = false;
  const D: V = varying(attribute('aD', 'vec4')), P: V = positionWorld, w: V = P.xz, g: V = mx_noise_float(vec3(w.mul(0.012), 0.5)).toVar(), d1: V = mx_noise_float(P.mul(vec3(0.05, 0.02, 0.05))).toVar(), d2: V = mx_noise_float(P.mul(0.31)).toVar(), arriba = smoothstep(0.45, 0.8, abs(normalWorld.y));
  // la nieve, en franjas que peina el viento
  const fr: V = mx_noise_float(vec3(w.x.mul(0.05).add(w.y.mul(0.012)), w.y.mul(0.011), 2)).toVar(), nieve: V = max(smoothstep(0.2, 0.42, fr.add(d2.mul(0.1)).add(smoothstep(70, 260, D.x).mul(0.25))).mul(0.85), smoothstep(0.35, 0.65, D.w.add(d1.mul(0.25)))).mul(arriba).toVar();
  const agua: V = smoothstep(0.35, 0.6, D.y.add(d1.mul(0.18))).toVar(), orla = smoothstep(0.24, 0.36, D.y.add(d1.mul(0.18))).mul(agua.oneMinus()), limpio: V = nieve.oneMinus().mul(agua.oneMinus()).toVar(), cantos = D.z.mul(D.z);
  const veta = (v: V, a: number): V => smoothstep(float(a), float(0), abs(v)); let col: V, em: V, rough: V;
  if (cerca) { const I = cala({ u: uv(), hondo: 2.4, escala: 2.6, pasos: 5, rayas: 0.7, burbujas: 0.7, sueltas: true, escarcha: 0.45, polvo: 0.5, fondo: debajo(16) }); col = I.col; em = I.em.mul(uZen.mul(1.6).add(uFogCol.mul(1.1)).add(0.06)); rough = I.rough; m.normalNode = normalHielo(I.nxy.mul(limpio), uv()); }
  else { const gr: V = veta(d1.add(d2.mul(0.09)), 0.02).add(veta(d2.add(g.mul(0.4)), 0.03).mul(0.4)).min(1).toVar(); col = mix(vec3(0.02, 0.09, 0.14), vec3(0.5, 0.7, 0.8), gr.mul(0.6)); em = col.mul(uFogCol).mul(0.8); rough = gr.mul(0.3).add(0.12); }
  const { luz } = silueta(hondura(16)); em = em.add(vec3(...NARANJA).mul(luz).mul(0.55));
  m.colorNode = mix(mix(mix(col, vec3(0.7, 0.8, 0.92), nieve), vec3(0.75, 0.88, 0.95), orla.max(cantos.mul(0.8))), vec3(0.004, 0.012, 0.02), agua); m.roughnessNode = clamp(mix(mix(rough, float(0.85), nieve), float(0.07), agua), 0.04, 1); m.metalnessNode = float(0);
  m.emissiveNode = em.mul(limpio).add(espejo(cerca ? 3 : 2).mul(limpio.mul(0.9).add(agua))).add(vec3(0.05, 0.1, 0.17).mul(nieve)).add(vec3(0.2, 0.62, 0.72).mul(orla.mul(0.5).add(cantos)));
  m.outputNode = Fn(() => vec4(conAire(output.rgb), 1))(); return m;
}
function materialCielo() { if (cielo) return cielo; const m = (cielo = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.name = 'aurora'; m.fog = false; m.colorNode = Fn(() => aurora(normalize(positionWorld.sub(cameraPosition)).toVar(), 6))(); return m; }
/** Rayas de luz sobre el hielo. aD: metro de la nave en que aparece, metro en que se apaga, clase (0 grieta, 1 torpedo) y de lado a lado (−1 a 1). */
function materialRaja() {
  if (raja) return raja; const m = (raja = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.name = 'grieta y torpedo'; m.fog = false; const D: V = varying(attribute('aD', 'vec4')), k: V = uS.sub(D.x).toVar(), hay = step(0, k).mul(step(uS, D.y)), punta = exp(k.max(0).mul(-0.09)), c = abs(D.w).oneMinus().max(0);
  m.colorNode = mix(vec3(0.85, 1.25, 1.4).mul(smoothstep(0.1, 0.45, c)).mul(punta.mul(2).add(1)), vec3(...NARANJA).mul(pow(c, 2)).mul(punta.mul(3).add(0.75)), D.z).mul(hay); return m;
}
function materialPino() {
  if (pino) return pino; const m = (pino = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide })); m.name = 'abeto del lago'; m.fog = false; const A: V = varying(attribute('aA', 'vec4')), n = mx_noise_float(positionWorld.mul(0.35)), carga: V = smoothstep(0.2, 0.75, normalWorld.y.add(n.mul(0.35))).mul(A.x).toVar();
  const col: V = mix(mix(vec3(0.06, 0.045, 0.035), vec3(0.018, 0.05, 0.045), A.x), vec3(0.68, 0.79, 0.92), carga.mul(0.9)).toVar(); m.colorNode = col; m.roughnessNode = float(0.9); m.metalnessNode = float(0); m.emissiveNode = col.mul(uFogCol.mul(0.8).add(vec3(0.01, 0.05, 0.045))); m.outputNode = Fn(() => vec4(conAire(output.rgb), 1))(); return m;
}

class Malla {
  p: number[] = []; d: number[] = []; i: number[] = []; u: number[] = [];
  v(p: P3, d: D4, u = 0, w = 0) { this.p.push(p.x, p.y, p.z); this.d.push(...d); this.u.push(u, w); return this.p.length / 3 - 1; }
  tela(F: number[][]) { for (let j = 1; j < F.length; j++) for (let k = 1; k < F[j]!.length; k++) { const A = F[j - 1]!, B = F[j]!; this.i.push(A[k - 1]!, A[k]!, B[k]!, A[k - 1]!, B[k]!, B[k - 1]!); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(this.d, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
  /** Placa rota: tapa lisa en y = 0 que cubre de x0 a x1 y de z0 a z1 (hacia −z), con el borde mellado por fuera y el canto claro. */
  placa(x0: number, x1: number, largo: number, th: number, M: THREE.Matrix4, r: () => number, nieve = 0, fuera = 2.4) {
    const cx = (x0 + x1) / 2, cz = -largo / 2, N: [number, number][] = [], nx = Math.max(3, Math.round((x1 - x0) / 6)), nz = Math.max(3, Math.round(largo / 6)); for (let i = 0; i < nx; i++) N.push([mz(x0, x1, i / nx), 0]); for (let i = 0; i < nz; i++) N.push([x1, -largo * i / nz]); for (let i = 0; i < nx; i++) N.push([mz(x1, x0, i / nx), -largo]); for (let i = 0; i < nz; i++) N.push([x0, -largo * (1 - i / nz)]);
    const O = N.map(([x, z]) => [x + (x <= x0 + 0.1 ? -1 : x >= x1 - 0.1 ? 1 : 0) * r() * fuera, z + (z > -0.1 ? 0.3 : z < -largo + 0.1 ? -0.3 : 0)] as const), vert = (x: number, y: number, z: number, d: D4, u: number, w: number) => this.v(v3(x, y, z).applyMatrix4(M), d, u, w), n = O.length, a0 = r() * 50;
    const c = vert(cx, 0, cz, [20, 0, 0, nieve], cx + a0, cz), dentro = O.map(([x, z]) => vert(mz(cx, x, 1 - 1.1 / Math.max(4, Math.abs(x - cx) + 2)), 0, mz(cz, z, 1 - 1.1 / Math.max(4, Math.abs(z - cz) + 2)), [20, 0, 0, nieve], x + a0, z)), borde = O.map(([x, z]) => vert(x, 0, z, [20, 0, 0.85, nieve], x + a0, z));
    const lado = O.map(([x, z], i) => vert(x, 0, z, [20, 0, 1, 0], i * 4, 0)), bajo = O.map(([x, z], i) => vert(mz(cx, x, 0.9 + r() * 0.08), -th * (0.8 + r() * 0.4), mz(cz, z, 0.97), [20, 0, 0.35, 0], i * 4, th)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.i.push(c, dentro[i]!, dentro[j]!, dentro[i]!, borde[i]!, borde[j]!, dentro[i]!, borde[j]!, dentro[j]!, lado[i]!, bajo[i]!, bajo[j]!, lado[i]!, bajo[j]!, lado[j]!); }
  }
}

const monta: Propio = (t, q) => {
  const { lv } = t, cu = t.env.cu as Curve, H = hitos(lv), o = new Float64Array(12), r = mulberry(1402), mio: THREE.BufferGeometry[] = [], fuegos: { p: P3; e: number }[] = [], matC = materialLago(true), matL = materialLago(false), tele = H.pop + SUB.len;
  const pon = (g: THREE.BufferGeometry, mt: THREE.Material, n: string, s0 = -1e9, s1 = 1e9) => { mio.push(g); const m = new THREE.Mesh(g, mt); m.name = n; m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = true; m.userData.lejos = true; t.root.add(m); if (s0 > -1e8) t.vis.push({ m, s0, s1 }); return m; };
  const alt: number[] = []; { let y = 0; for (let s = 0; s <= lv.length + 20; s += 20) { const p = piso(lv, s); if (p !== null) y = p; alt.push(y); } } const hy = (s: number) => alt[Math.max(0, Math.min(alt.length - 1, Math.round(s / 20)))]!;
  /** Marco a plomo en un metro de la pista: −z hacia delante. */
  const marco = (s: number, x = 0, y = 0, base = hy(s)) => { cu.at(s, 0, base, o, true); const F = v3(o[9], 0, o[11]).normalize(), D = v3(-F.z, 0, F.x); return new THREE.Matrix4().makeBasis(D, v3(0, 1, 0), F.clone().negate()).setPosition(o[0]! + D.x * x, o[1]! + y, o[2]! + D.z * x); };
  /** El del suelo de un bloque, con su inclinación y su peralte. */
  const suelo = (s: number, y: number) => { cu.at(s, 0, y, o, true); return new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(o[9], o[10], o[11]).negate()).setPosition(o[0]!, o[1]!, o[2]!); };

  // --- el lago: sigue a la pista, 2,6 m por debajo; en la orilla y en la isla se hace nieve
  const nevado = (s: number) => Math.max(sm(470, 330, s), sm(H.isla - 40, H.isla + 110, s) * sm(H.cincuenta + 20, H.cincuenta - 90, s), sm(H.meta - 110, H.meta + 40, s)), roto = (s: number) => sm(H.placa - 30, H.placa + 60, s) * sm(H.torpedos + 60, H.torpedos - 40, s);
  const M0: { x: number; z: number; y: number; s: number }[] = []; for (let s = -200; s < lv.length + 600; s += 20) { cu.at(s, 0, hy(s), o); M0.push({ x: o[0]!, z: o[2]!, s, y: o[1]! - LIBRE }); }
  const alto = (x: number, z: number): [number, number, number] => { let a = 0, w = 0, d = 1e18, s = 0; for (const k of M0) { const e = (k.x - x) ** 2 + (k.z - z) ** 2; if (e < d) { d = e; s = k.s; } const f = 1 / (e + 160) ** 1.6; a += k.y * f; w += f; } d = Math.sqrt(d); const orilla = Math.max(sm(420, 640, d), nevado(s) * sm(24, 120, d)); return [a / w + orilla * (6 + fbm(x * 0.008, 3, z * 0.008, 3) * 16) + sm(620, 1700, d) * (60 + fbm(x * 0.0016, 1, z * 0.0016, 4) * 420), d, s]; };
  { const G = 72, x0 = Math.floor((Math.min(...M0.map((k) => k.x)) - 2600) / G) * G, x1 = Math.max(...M0.map((k) => k.x)) + 2600, z0 = Math.floor((Math.min(...M0.map((k) => k.z)) - 2600) / G) * G, z1 = Math.max(...M0.map((k) => k.z)) + 2600, cerca = new Map<number, Malla>(), mapas = new Map<number, Map<string, number>>(), L = new Malla(), VV = new Map<string, number>();
    const punto = (M: Malla, mapa: Map<string, number>, x: number, z: number) => { const key = x + ',' + z; let v = mapa.get(key); if (v === undefined) { const [y, d, s] = alto(x, z); v = M.v(v3(x, y, z), [d, roto(s) * sm(150, 60, d + fbm(x * 0.02, 0, z * 0.02, 2) * 70), 0, Math.max(nevado(s) * sm(400, 60, d), sm(400, 520, d + fbm(x * 0.01, 5, z * 0.01, 2) * 90))], x, z); mapa.set(key, v); } return v; };
    for (let x = x0; x < x1; x += G) for (let z = z0; z < z1; z += G) { let d = 1e18, s = 0; for (const k of M0) { const e = (k.x - x - G / 2) ** 2 + (k.z - z - G / 2) ** 2; if (e < d) { d = e; s = k.s; } } const f = d < 230 * 230 ? 8 : 1, g = G / f, id = Math.floor(s / 700); let M = L, Q = VV; if (f > 1) { M = cerca.get(id) ?? new Malla(); cerca.set(id, M); Q = mapas.get(id) ?? new Map(); mapas.set(id, Q); }
      for (let i = 0; i < f; i++) for (let j = 0; j < f; j++) { const c = (a: number, b: number) => punto(M, Q, x + (i + a) * g, z + (j + b) * g), A = c(0, 0), B = c(1, 0), C = c(1, 1), D = c(0, 1); M.i.push(A, D, C, A, C, B); } }
    pon(L.geo(), matL, 'lago lejos'); for (const [id, M] of cerca) pon(M.geo(), matC, 'lago ' + id, id * 700 - 60, id * 700 + 760); }

  // --- la aurora: una cúpula que va con la cámara
  const cup = pon(new THREE.SphereGeometry(5200, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.497), materialCielo(), 'aurora'); cup.frustumCulled = false; cup.renderOrder = -5; cup.receiveShadow = false;

  // --- abetos: en corro en la orilla, la isla y la meta; en fila, al otro lado del lago
  { const forma = ([0, 1, 2] as const).map((n) => abeto(0.16, 0.16, n, r)), tr = new Map<string, THREE.Matrix4[]>(), planta = (s: number, x: number, e: number) => { const M = marco(s, x), p = v3().setFromMatrixPosition(M), [y, d] = alto(p.x, p.z); if (d < 27) return; const n = d < 75 ? 0 : d < 190 ? 1 : 2, k = n + '|' + Math.floor(s / 500), l = tr.get(k) ?? []; tr.set(k, l); l.push(new THREE.Matrix4().makeRotationY(r() * 6.28).scale(v3(e, e * mz(0.85, 1.15, r()), e)).setPosition(p.x, y - 0.6, p.z)); };
    for (let s = -120; s < lv.length + 420; s += 9) { const k = nevado(s); for (const d of [-1, 1]) { if (r() < k) planta(s + r() * 9, d * mz(29, 75, r()), mz(17, 36, r())); if (r() < k) planta(s + r() * 9, d * mz(75, 260, r()), mz(24, 48, r())); if (r() < 0.95) planta(s + r() * 9, d * mz(440, 640, r()), mz(34, 62, r())); if (r() < 0.6) planta(s + r() * 9, d * mz(620, 900, r()), mz(40, 70, r())); } }
    for (const [k, l] of tr) { const [n, i] = k.split('|').map(Number) as [number, number], im = new THREE.InstancedMesh(forma[n]!, materialPino(), l.length); l.forEach((m, j) => im.setMatrixAt(j, m)); im.computeBoundingSphere(); im.name = 'abetos del lago ' + n; im.castShadow = false; im.receiveShadow = n === 0; t.root.add(im); t.vis.push({ m: im, s0: i * 500 - [700, 1100, 2600][n]!, s1: i * 500 + 620 }); } mio.push(...forma); }

  // --- cabañas y hogueras
  { const casa = (L: Pieza[], M: THREE.Matrix4, e: number) => { const P: Pieza[] = [], put = (slot: string, g: THREE.BufferGeometry, tint = 0xffffff) => P.push({ slot, g: prep(g, r()), tint, tile: 4 }); put('rust', box(9, 6, 8, v3(0, 2.4, 0)), 0x6a4a34); for (const d of [-1, 1]) put('metal_painted', new THREE.BoxGeometry(7.4, 1.3, 10).rotateZ(-d * 0.72).translate(d * 2.7, 6.9, 0), 0xdfeaf6); for (const d of [-1, 1]) { put('fuego', box(1.7, 1.7, 0.3, v3(d * 2.3, 3, 4.1))); put('fuego', box(0.3, 1.7, 1.7, v3(d * 4.6, 3, 0))); } put('rust', box(1.3, 4, 1.3, v3(2.6, 9, -2)), 0x584840); for (const p of P) { p.g.applyMatrix4(new THREE.Matrix4().copy(M).multiply(new THREE.Matrix4().makeScale(e, e, e))); L.push(p); } };
    const fuego = (L: Pieza[], M: THREE.Matrix4, e: number) => { for (let i = 0; i < 6; i++) { const a = i * 1.05, g = beam(v3(Math.cos(a) * 1.9 * e, 0, Math.sin(a) * 1.9 * e), v3(0, 2.6 * e, 0), 0.5 * e); g.applyMatrix4(M); L.push({ slot: 'rust', g: prep(g, r()), tint: 0x4a3020 }); } const br = new THREE.IcosahedronGeometry(1.1 * e, 1).scale(1, 0.4, 1).translate(0, 0.25 * e, 0); br.applyMatrix4(M); L.push({ slot: 'fuego', g: prep(br, r()) }); fuegos.push({ p: v3(0, 0.9 * e, 0).applyMatrix4(M), e }); };
    const en = (s: number, x: number) => { const M = marco(s, x), p = v3().setFromMatrixPosition(M); M.elements[13] = alto(p.x, p.z)[0]; return M; }; for (const [nom, S] of [['orilla', [[40, -36], [90, 40], [210, -44], [300, 38]]], ['isla', [[H.isla + 120, 36], [H.isla + 190, -40], [H.isla + 250, 44], [H.isla + 330, -36], [H.isla + 390, 40]]], ['meta', [[H.meta + 30, -38], [H.meta + 90, 42], [H.meta + 150, -44], [H.meta + 230, 38], [H.meta + 300, -40], [H.meta + 360, 46]]]] as const) { const L: Pieza[] = []; for (const [s, x] of S) { casa(L, en(s, x + Math.sign(x) * 12).multiply(new THREE.Matrix4().makeRotationY(-Math.sign(x) * 1.2)), mz(1.1, 1.6, r())); fuego(L, en(s + 34, x * 0.72), 1.5); } if (nom === 'meta') for (const d of [-1, 1]) for (let i = 0; i < 5; i++) fuego(L, en(H.meta - 60 + i * 55, d * 24), 1.9); const m = t.gigante(L, new THREE.Matrix4(), { poda: false, sombra: false }); if (m) m.name = 'cabañas ' + nom; } }

  // --- las placas que se alzan sobre su borde cercano; a los lados, dos trozos más que se vuelcan
  const alza = lv.blocks.filter((b) => b.propio && b.surf === 'hielo' && b.y1 > b.y0 + 1).map((b) => { const len = b.s1 - b.s0, B = suelo(b.s0, b.y0), M = new Malla(), I = new THREE.Matrix4(), gr = len > 60 ? 9 : len > 30 ? 6 : 3.4, hip = Math.hypot(len, b.y1 - b.y0); M.placa(b.x0, b.x1, hip, gr, I, r, 0, len > 30 ? 3.4 : 1.6); const m = pon(M.geo(), matC, 'placa que se alza', b.s0 - 1100, b.s1 + 40), F = len > 60 ? [-1, 1].map((d) => { const N = new Malla(); N.placa(d > 0 ? 20 : -74, d > 0 ? 74 : -20, 92, 9, I, r, 0.3, 9); return { d, m: pon(N.geo(), matC, 'ala de la placa', b.s0 - 1500, b.s1 + 40) }; }) : []; return { b, m, B, an: Math.atan2(b.y1 - b.y0, len), F, de: len > 60 ? [b.s0 - 175, b.s0 - 60] : len > 30 ? [b.s0 - 480, b.s0 - 280] : [b.s0 - 330, b.s0 - 190], visto: false }; });
  // --- lo que flota: su témpano debajo, que sube y baja con él
  const flota = lv.blocks.filter((b) => b.role === 'floor' && b.motion).map((b) => { const M = new Malla(); M.placa(b.x0 - 1.5, b.x1 + 1.5, b.s1 - b.s0 + 2, 4, suelo(b.s0 - 1, b.y0 - 0.9), r, 0.2, 5); const m = pon(M.geo(), matC, 'témpano', b.s0 - 1100, b.s1 + 60); cu.at((b.s0 + b.s1) / 2, 0, b.y0, o, true); return { b, m, X: v3(o[3], o[4], o[5]), Y: v3(o[6], o[7], o[8]) }; });
  // --- trozos sueltos en el agua negra, tumbados o de canto; ninguno pisa la calzada
  { const M = new Malla(), T4 = new THREE.Matrix4(); for (let i = 0; i < 190; i++) { const s = mz(H.placa + 60, H.torpedos + 10, r()), d = r() < 0.5 ? -1 : 1, e = mz(7, 34, r() * r()), x = d * (e * 0.8 + mz(s > H.pop - 60 && s < tele + 70 ? 46 : 26, 170, r() * r())), A = marco(s, x, -LIBRE + 0.9), can = r() < 0.22; A.multiply(T4.makeRotationFromEuler(new THREE.Euler(can ? mz(0.3, 0.75, r()) : (r() - 0.5) * 0.09, r() * 6, can ? 0 : (r() - 0.5) * 0.09))); M.placa(-e / 2, e / 2, e * mz(0.7, 1.3, r()), mz(2, 5, r()), A, r, r() * 0.7, e * 0.2); } pon(M.geo(), matC, 'témpanos', H.silencio - 700, H.torpedos + 200); }

  // --- la grieta y los torpedos: una raya que corre hacia lo que va a faltar y lo recorta
  { const M = new Malla(), cinta = (P: P3[], A: number[], fin: number, clase: number, w: number) => { const F: number[][] = []; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)]!, b = P[Math.min(P.length - 1, i + 1)]!, l = b.clone().sub(a).setY(0).normalize(), n = v3(-l.z, 0, l.x).multiplyScalar(w * (clase ? 1 : 0.6 + r() * 0.8)); F.push([-1, 0, 1].map((e) => M.v(p.clone().addScaledVector(n, e), [A[i]!, fin, clase, e]))); }); M.tela(F); }, en = (s: number, x: number, y: number) => { cu.at(s, x, y, o); return v3(o[0], o[1], o[2]); };
    for (const b of lv.blocks) if (b.trigger?.type === 'losa') { const torp = b.s0 > H.torpedos, t0 = b.s0 - ABRE.dist, cae = t0 + ABRE.delay * 80, y = b.y0 + 0.07, mitad = (b.x0 + b.x1) / 2, corre = 85, P: P3[] = [], A: number[] = [];
      if (torp) { const d = mitad >= 0 ? 1 : -1, n = 26; for (let i = 0; i <= n; i++) { const u = i / n; P.push(en(b.s0 + 30 + (1 - u) * 40, mz(d * 210, mitad, u), y + (Math.abs(mz(d * 210, mitad, u)) > 16 ? -LIBRE + 0.4 : 0.05))); A.push(t0 + u * corre); } cinta(P, A, cae + 25, 1, 1.5); }
      else { const n = 30; for (let i = 0; i <= n; i++) { const u = i / n; P.push(en(mz(b.s0 - 130, b.s0, u), mitad + (r() - 0.5) * 3.4 * (i === n ? 0 : 1), y)); A.push(t0 + u * corre * 0.7); } cinta(P, A, cae + 400, 0, 0.42); }
      const borde: P3[] = [], C: number[] = [], esq = [[b.s0, b.x0], [b.s0, b.x1], [b.s1, b.x1], [b.s1, b.x0], [b.s0, b.x0]]; for (let e = 0; e < 4; e++) for (let i = 0; i < 9; i++) { const u = i / 9, s = mz(esq[e]![0]!, esq[e + 1]![0]!, u), x = mz(esq[e]![1]!, esq[e + 1]![1]!, u); borde.push(en(s + (r() - 0.5) * 1.6, x + (r() - 0.5) * 1.1, y)); C.push(t0 + corre * 0.7 + (s - b.s0) * 0.5); } borde.push(borde[0]!.clone()); C.push(C[C.length - 1]!); cinta(borde, C, cae + (torp ? 25 : 400), torp ? 1 : 0, torp ? 0.7 : 0.45);
      // y las rajas cortas por dentro, que dicen «esto se va»
      for (let k = 0; k < 7 && !torp; k++) { const p: P3[] = [], a: number[] = [], s = mz(b.s0 + 4, b.s1 - 10, r()); let x = mz(b.x0 + 1, b.x1 - 1, r()); for (let i = 0; i < 5; i++) { x = Math.max(b.x0 + 0.4, Math.min(b.x1 - 0.4, x + (r() - 0.5) * 5)); p.push(en(s + i * 2.4, x, y)); a.push(t0 + corre * 0.8 + i * 3); } cinta(p, a, cae, 0, 0.22); } }
    const m = pon(M.geo(), materialRaja(), 'grieta', H.grieta - 700, H.meta); m.receiveShadow = false; m.renderOrder = 4; }

  // --- el submarino. y = 0, el lomo que se pisa; z negativa, hacia la proa
  const C = marco(H.pop, 0, SUB.alto, hy(H.pop - 60)), W = -SUB.alto - LIBRE, L: Pieza[] = [], put = (slot: string, g: THREE.BufferGeometry, tint = 0xffffff, tile = 9, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel }), LN = SUB.len, z1 = LN - SUB.proa;
  { const g: number[] = [], id: number[] = [], nz = 60, na = 26; for (let i = 0; i <= nz; i++) { const u = i / nz, z = mz(-46, LN - 1, u), cola = sm(-46, 40, z), pr = sm(z1 - 10, LN, z), an = mz(5, 27, Math.pow(cola, 0.6)) * mz(1, 0.42, pr * pr), yc = -13, plano = mz(15.4, 9.4, sm(z1 - 26, z1 + 6, z)), sube = z > z1 ? ((z - z1) / SUB.proa) * SUB.sube : 0, R = 13; for (let j = 0; j <= na; j++) { const a = (j / na) * Math.PI * 2, x = Math.sin(a) * an, y = yc + Math.cos(a) * R; g.push(z > 0 ? Math.sign(x) * Math.max(Math.abs(x), Math.cos(a) > 0.82 ? Math.min(plano, an) * Math.min(1, Math.abs(Math.sin(a)) * 1.9) : 0) : x, (z > -8 ? Math.min(-0.25, y + (Math.cos(a) > 0 ? Math.cos(a) * 1.6 : 0)) : y - 3) + sube, -z); } }
    for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; id.push(a, a + 1, b, a + 1, b + 1, b); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.length / 3 * 2), 2)); G.setIndex(id); put('metal_painted', G, 0x5c6e7a, 8, 7); }
  // cubierta: planchas, orillas encendidas y escotillas a ras
  for (let z = 0; z < 340; z += 20) { put('metal_plate', box(30, 0.5, 19.4, v3(0, -0.25, -z - 10)), 0x6e7d88, 6); for (const d of [-1, 1]) put('fuego', box(0.45, 0.3, 11, v3(d * 15.1, 0.05, -z - 10))); } put('metal_plate', box(30, 0.5, 19.6, v3(0, -0.25, -350)), 0x6e7d88, 6); for (const [ds, a, c] of ESCOTILLAS) { const x = (a + c) * 3, w = (c - a + 1) * 6; put('metal_painted', box(w, 2.4, 7, v3(x, 1.2, -ds - 3.5)), 0xb8481c, 6, 4); put('fuego', box(w - 0.6, 0.35, 0.2, v3(x, 2.1, -ds + 0.05))); for (let i = 0; i <= c - a; i++) put('steel', new THREE.CylinderGeometry(2, 2.2, 0.5, 18).translate((a + i) * 6, 2.5, -ds - 3.5), 0x9aa6ae); }
  { const an = Math.atan2(SUB.sube, SUB.proa); for (let i = 0; i < 4; i++) { const z = (i + 0.5) * SUB.proa / 4, y = z / SUB.proa * SUB.sube; put('metal_plate', new THREE.BoxGeometry(18, 0.5, SUB.proa / 4 / Math.cos(an) - 0.3).rotateX(an).translate(0, y - 0.25, -z1 - z), 0x7c8b96, 6); for (const d of [-1, 1]) put('fuego', new THREE.BoxGeometry(0.45, 0.3, 12).rotateX(an).translate(d * 9.1, y + 0.05, -z1 - z)); } }
  for (let z = 26; z < 340; z += 26) for (const d of [-1, 1]) if (d > 0 || z < 330) { const x = d * 12.4; put('fuego', new THREE.CylinderGeometry(1.15, 1.15, 0.1, 16).translate(x, 0.06, -z)); put('steel', new THREE.TorusGeometry(1.4, 0.16, 6, 20).rotateX(Math.PI / 2).translate(x, 0.05, -z), 0xb4c0c8); }
  for (const [x, z] of [[-9, 60], [8, 110], [-6, 170], [9, 215], [-10, 250]] as const) put('steel', new THREE.CylinderGeometry(2.2, 2.2, 0.12, 20).translate(x, 0.05, -z), 0x9aa6ae);
  for (let z = 14; z < z1; z += 13) for (const d of [-1, 1]) { put('steel', new THREE.TorusGeometry(1.7, 0.38, 8, 18).rotateY(Math.PI / 2).translate(d * 26.6, -9, -z), 0x8a969e); put('fuego', new THREE.SphereGeometry(1.5, 12, 8).scale(0.5, 1, 1).translate(d * 26.5, -9, -z)); }
  { const [a, b] = SUB.torre, zc = -(a + b) / 2, l = b - a; put('metal_painted', box(11.6, 17, l - 0.4, v3(3, 8.5, zc)), 0x46545e, 7, 5); put('metal_painted', new THREE.CylinderGeometry(5.8, 5.8, 17, 20).translate(3, 8.5, zc + l / 2 - 0.2), 0x46545e, 7); put('metal_painted', box(34, 1.2, 9, v3(3, 12.5, zc - 2)), 0x39464f, 7); put('metal_painted', box(13, 1.2, l + 6, v3(3, 17.4, zc)), 0xb8481c, 7); for (const [x, h] of [[1, 34], [4.5, 27], [6, 40]] as const) put('steel', new THREE.CylinderGeometry(0.5, 0.7, h, 10).translate(x, 17 + h / 2, zc + 3), 0x8a969e); put('steel', box(3.4, 2, 2.4, v3(1, 51, zc + 4)), 0x8a969e); put('fuego', box(2.4, 1.2, 0.3, v3(1, 51, zc + 5.3))); for (const x of [-1, 3, 7]) put('fuego', new THREE.SphereGeometry(1.25, 14, 8).translate(x, 11.5, zc + l / 2 + (x === 3 ? 5.4 : 3))); for (let i = 0; i < 3; i++) for (const d of [-1, 1]) put('fuego', box(0.3, 1.8, 2.4, v3(3 + d * 5.9, 8, zc - 10 + i * 10))); }
  for (const d of [-1, 1]) put('metal_painted', box(22, 1.4, 15, v3(d * 24, -9, 26)), 0x39464f, 7); put('metal_painted', box(1.8, 26, 17, v3(0, -2, 34)), 0xb8481c, 7);
  const sub = t.gigante(L, C, { poda: false, sombra: false })!; sub.name = 'submarino'; sub.frustumCulled = false;

  // --- por dónde anda la sombra: metro de la nave, cuánto va su centro por delante, a qué lado, cuánto se ve y lo encendidas que lleva las luces
  /** Donde revienta el hielo en el final, al lado de la segunda placa. */ const FIN = H.hogueras + 400, C2 = marco(FIN - 300, -92);
  const NADA = /* primera vez: te alcanza por debajo y se va por delante */ [[0, -500, 40, 0, 1], [H.negro + 10, -330, -24, 0, 1.2], [H.negro + 80, 10, -24, 1, 1.3], [H.negro + 330, 110, -20, 1, 1.5], [H.negro + 470, 520, 60, 0, 1], /* segunda: cruza de lado a lado */ [H.grieta - 60, 330, 150, 0, 1], [H.grieta + 50, 130, 48, 1, 1.5], [H.grieta + 300, 80, -30, 1, 1.5], [H.grieta + 430, 420, -160, 0, 1], [H.cincuenta, 700, 160, 0, 0], [H.silencio - 200, 560, 90, 0, 0.5], [H.silencio - 60, 420, 30, 1, 0.25], [H.silencio + 20, 330, 0, 1, 0.1], [H.placa - 290, 0, 0, 1, 2.2], [H.placa - 200, 0, 0, 0, 2.2], /* al final, por detrás */ [H.hogueras - 160, -420, 30, 0, 1.6], [H.hogueras, -60, 0, 1, 1.6], [FIN - 230, 170, -50, 1, 2.2], [FIN - 140, 200, -80, 0, 2.2], [9e9, 0, 0, 0, 0]] as const, mitad = H.pop + LN / 2 - 20;
  const nada = (s: number) => { let i = 0; while (i < NADA.length - 2 && NADA[i + 1]![0] <= s) i++; const a = NADA[i]!, b = NADA[i + 1]!, k = sm(a[0], b[0], s), fijo = s > H.roto ? 0 : sm(H.silencio - 60, H.silencio + 60, s); return [mz(s + mz(a[1], b[1], k), mitad, fijo), mz(a[2], b[2], k), mz(a[3], b[3], k), mz(a[4], b[4], k)] as const; }, B = v3(), B2 = v3(), T4 = new THREE.Matrix4(), R4 = new THREE.Matrix4(), dd = v3(), donde = v3(), BLANCO = new THREE.Color(0.8, 0.92, 1), FUEGO = new THREE.Color(2.6, 0.85, 0.16), LENGUA = v3(0, 7.5, 0), CHISPA = v3(0, 9, 0); let antes = -1, llama = -9;
  const chorro = (p: P3, n: number, v: number, size: number, spread = 12) => q.polvo.P.emit({ p, n, v: v3(0, v, 0), vel: v * 0.8, spread, color: BLANCO, alpha: 0.4, size, life: 1.7, grav: 17, drag: 0.7 });
  return {
    mueve: (s, seg, cam) => {
      const pasa = (m: number) => antes >= 0 && antes < m && s >= m && s - antes < 60; uS.value = s; cup.matrix.makeTranslation(cam.x, cam.y - 60, cam.z); cup.matrixWorldNeedsUpdate = true;
      { const [m, x, ve, lu] = nada(s); cu.at(Math.max(0, m), x, 0, o); B.set(o[0]!, 0, o[2]!); cu.at(Math.max(0, m) + 10, nada(s + 10)[1], 0, o); B2.set(o[0]!, 0, o[2]!).sub(B).normalize(); uSub.value.set(B.x, B.z, B2.x, B2.z); uSubK.value.set(ve, lu * (0.85 + 0.15 * Math.sin(seg * 3))); }
      // rompe el hielo: sube de golpe, se pasa un poco y se asienta
      const u = sm(H.placa - 300, H.placa - 185, s), cae = sm(H.placa - 205, H.placa - 35, s), y = mz(-290, -108, u) * (1 - cae), an = 0.78 * (1 - Math.pow(cae, 1.6)), atras = mz(260, 215, u) * (1 - cae); sub.visible = s > H.placa - 305 && s < tele + 700; sub.matrix.copy(C).multiply(T4.makeTranslation(0, y - Math.sin(cae * Math.PI) * 4, atras)).multiply(R4.makeRotationX(an));
      sub.matrixWorldNeedsUpdate = true;
      if (pasa(FIN - 235)) { q.suena('bramido', -0.6, 30); q.suena('collapse', -0.6, 20); q.tiembla(1.3); } for (const [m, z] of [[FIN - 225, 285], [FIN - 200, 300], [FIN - 170, 260], [FIN - 130, 310]] as const) if (pasa(m)) for (const d of [-1, 1]) chorro(donde.set(d * 24, -LIBRE, -z).applyMatrix4(C2), 130, 34, 3.4, 24);
      // hogueras: lenguas que nacen en las brasas y chispas que suben
      if (Math.abs(seg - llama) > 0.05) { llama = seg; for (const f of fuegos) { dd.copy(f.p).sub(cam as any); if (dd.lengthSq() > 300 * 300) continue; q.polvo.P.emit({ p: f.p, n: 9, v: LENGUA, vel: 1.1, spread: 0.75 * f.e, color: FUEGO, size: 1.9 * f.e, life: 0.62, drag: 0.4 }); if (Math.random() < 0.3) q.polvo.P.emit({ p: f.p, n: 2, v: CHISPA, vel: 3, spread: f.e, color: FUEGO, size: 0.22, life: 1.8, drag: 0.5, stretch: 0.03 }); } }
      for (const a of alza) { const k = sm(a.de[0]!, a.de[1]!, s), re = k + Math.sin(k * Math.PI) * 0.06; if (s < a.b.s0 - 1500 || s > a.b.s1 + 60) continue; a.m.matrix.copy(a.B).multiply(R4.makeRotationX(a.an * re)); a.m.matrixWorldNeedsUpdate = true; for (const f of a.F) { f.m.matrix.copy(a.B).multiply(T4.makeTranslation(0, -LIBRE + 1, 0)).multiply(R4.makeRotationX(a.an * re * 1.55)).multiply(T4.makeRotationZ(-f.d * k * 0.22)); f.m.matrixWorldNeedsUpdate = true; }
        if (pasa(a.de[0]!)) { const g = a.b.s1 - a.b.s0; q.suena('crujido', 0, g > 60 ? 6 : 26); if (g > 30) q.tiembla(g > 60 ? 1.3 : 0.4); for (let i = 0; i < 3; i++) chorro(donde.set(mz(a.b.x0, a.b.x1, i / 2), 0, -g).applyMatrix4(a.B), g > 60 ? 90 : 34, g > 60 ? 24 : 11, g > 60 ? 2.6 : 1.4); } }
      if (pasa(H.negro + 130)) q.suena('machine', -0.3, 20); if (pasa(H.grieta - 60)) { q.suena('ram', 0, 10); q.suena('crujido', 0, 8); q.tiembla(1); }
      if (pasa(H.placa - 298)) { q.suena('bramido', 0, 14); q.suena('collapse', 0, 14); q.tiembla(1.6); } for (const [m, z] of [[H.placa - 292, 20], [H.placa - 275, 60], [H.placa - 250, 0], [H.placa - 110, 150], [H.placa - 70, 260], [H.placa - 45, 400]] as const) if (pasa(m)) for (const d of [-1, 1]) chorro(donde.set(d * 30, W, -z).applyMatrix4(C), 130, 32, 3.2, 26);
      for (const b of lv.blocks) if (b.trigger?.type === 'losa' && b.s0 > H.torpedos) { const m = b.s0 - ABRE.dist; if (pasa(m)) q.suena('machine', b.x0 + b.x1 > 0 ? 0.5 : -0.5, 60); if (pasa(m + ABRE.delay * 80)) { cu.at((b.s0 + b.s1) / 2, (b.x0 + b.x1) / 2, b.y0, o); chorro(donde.set(o[0]!, o[1]!, o[2]!), 90, 26, 2.4); q.suena('boom', 0, 60); } } else if (b.trigger?.type === 'losa' && pasa(b.s0 - ABRE.dist)) q.suena('crujido', 0, 30);
      const st = q.estado(); if (st) for (const w of flota) if (w.m.visible) { const f = blockOffset(lv, st, w.b); w.m.matrix.makeTranslation(dd.set(0, 0, 0).addScaledVector(w.X, f.x).addScaledVector(w.Y, f.y)); w.m.matrixWorldNeedsUpdate = true; } antes = s;
    },
    tira: () => { uSubK.value.set(0, 0); for (const g of mio) g.dispose(); },
  };
};
export default monta;
