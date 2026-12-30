// El apagón de «Azoteas» (w6l1): un rayo cae en la central, la ciudad se apaga por manzanas desde detrás hasta alcanzarte, y vuelve como una ola dorada que pasa por debajo hasta el horizonte.
// Todo va por el metro de la nave. No enciende ni apaga ninguna luz de escena: `red()` le dice a la pintura de la ciudad cuánta luz tiene cada manzana, y `Apagon.mueve` baja la niebla, el cielo y el sol que ya había.
//   4758 rayo en la central · 5080 te alcanza · 5170-5310 cuatro anuncios gigantes se vencen por encima, de lado y lado · 5318 vuelve la luz
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta } from './propio.ts';
import type { Taller } from './caida.ts';
import { beam, box, prep, v3, type Part } from './mega.ts';
import { uFogCol, uFogSun, uSkyGain } from './environment.ts';
import { mulberry } from './geo.ts';
import { shared } from './shared.ts';
const { abs, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, mix, normalize, positionGeometry, positionWorld, sin, smoothstep, step, time, varying, vec2, vec3 } = TSL as any; type V = any;

export const AP = { rayo: 4758, at: 5080, dentro: 238, vuelve: 5318 };
/** Metro por el que va el apagón, metro por el que va la vuelta, relámpago y metro de la nave. */
const uRed = shared(new THREE.Vector4(-1e5, -1e5, 0, 0));
/** Un punto de la calzada en el metro del golpe (x, z) y hacia dónde corre. */
const uEje = shared(new THREE.Vector4(0, 0, 0, -1));
const uNave = shared(new THREE.Vector3()), uAire = shared(new THREE.Vector3(0, 0, -1)), uLluvia = shared(0);
const LADO = 2.2, SUBE = 0.4;
const az = (a: V, b: V): V => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453));
/** Luz de la manzana de `w`: `luz` (1, como siempre), `oro` (recién vuelta), `ola` (la cresta de la vuelta) y `rayo` (relámpago). `lado`, tamaño de la manzana. */
export function red(w: V, lado: V): { luz: V; oro: V; ola: V; rayo: V } {
  const c: V = floor(w.xz.div(lado).add(0.5)).toVar(), q: V = c.mul(lado).sub(uEje.xy), a: V = dot(q, uEje.zw).add(AP.at).toVar(), l: V = abs(q.x.mul(uEje.w).sub(q.y.mul(uEje.z))).toVar(), r: V = az(c.x, c.y).toVar();
  const edad: V = uRed.x.sub(a.sub(l.mul(LADO)).sub(r.sub(0.5).mul(90))).toVar(), no: V = step(0, edad), tiembla: V = step(edad, 75).mul(step(0.55, fract(time.mul(11).add(r.mul(7))))).mul(0.7);
  const ed: V = uRed.y.sub(a.add(l.mul(SUBE)).add(r.mul(60))).toVar(), si: V = step(0, ed), oro: V = si.mul(exp(max(ed, 0).mul(-1 / 380)));
  return { luz: max(no.oneMinus().add(no.mul(tiembla)), si).toVar(), oro: oro.toVar(), ola: si.mul(exp(max(ed, 0).mul(-1 / 55))).toVar(), rayo: uRed.z };
}

const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const tabla = (P: readonly (readonly [number, number])[], x: number) => { if (x < P[0]![0]) return -1e5; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + ((q - p) * (x - a)) / (b - a); } return P[P.length - 1]![1]; };
const FRENTE = [[4764, 3700], [4786, 4180], [4830, 4430], [4900, 4690], [4970, 4890], [5030, 5030], [5080, 5110], [5104, 5700], [5140, 9500]] as const;
const VUELTA = [[5316, 5290], [5334, 5480], [5360, 5760], [5400, 6120], [5460, 6700], [5530, 7500], [5620, 9600]] as const;
/** Relámpagos: metro y fuerza. Tres descargas a oscuras, cada una con su réplica, y nunca más seguidas. */
const RAYOS = [[4758, 1.2], [4774, 0.7], [5098, 1], [5112, 0.6], [5178, 1.1], [5192, 0.6], [5262, 1.3], [5277, 0.7]] as const;
const destello = (s: number) => { let f = 0; for (const [m, k] of RAYOS) if (s >= m && s < m + 130) f = Math.max(f, k * Math.exp((m - s) / (m < 5000 ? 26 : 17))); return f; };

/** Los cuatro anuncios: metro, lado del que caen y cuánto se tumban. */
const ANUNCIOS = [[5178, 1, 70], [5218, -1, 73], [5256, 1, 69], [5292, -1, 72]] as const, ALTO = 60, ANCHO = 38, GIRO = 0.6;
const tumba = (s: number, b: number, fin: number) => { const t = (s - (b - 165)) / 118; if (t <= 0) return 0; if (t < 1) return fin * (0.05 * Math.sin(t * 9) * (1 - t) * t + t * t * t); const u = t - 1; return fin - 6 * Math.abs(Math.sin(u * 7)) * Math.exp(-u * 4.5); };

class Tira {
  p: number[] = []; i: number[] = []; a: Record<string, { n: number; v: number[] }> = {};
  pon(n: string, k: number[]) { (this.a[n] ??= { n: k.length, v: [] }).v.push(...k); }
  cuatro() { const q = this.p.length / 3; this.i.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  malla(m: THREE.Material, nombre: string, orden = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); for (const k in this.a) g.setAttribute(k, new THREE.Float32BufferAttribute(this.a[k]!.v, this.a[k]!.n)); g.setIndex(this.i); const q = new THREE.Mesh(g, m); q.name = nombre; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.renderOrder = orden; return q; }
}
const suma = (nombre: string) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.name = nombre; m.fog = false; return m; };

/** `marco(s, y)`: x a la derecha, y arriba del mundo, -z hacia delante, sobre la calzada del metro `s`. `libre`, si ahí cabe algo sin pisar la ciudad. */
export class Apagon {
  private cosas: { m: THREE.Mesh; a: number; b: number }[] = []; private tiran: { dispose(): void }[] = []; private carteles: { b: number; fin: number; M: THREE.Matrix4; m: THREE.Mesh[]; toca: boolean }[] = []; private antes = NaN; private rx = new THREE.Matrix4(); private p0 = v3(); private esc: any = null; private focos: THREE.Object3D[] = [];
  private t: Taller; private q: Presta;
  constructor(t: Taller, q: Presta, marco: (s: number) => THREE.Matrix4) {
    this.t = t; this.q = q;
    const R = mulberry(8108), M0 = marco(AP.at), F = v3(0, 0, -1).transformDirection(M0); uEje.value.set(M0.elements[12]!, M0.elements[14]!, F.x, F.z);
    q.remate({ at: AP.at, dentro: AP.dentro, voz: 'aire', cristal: 'agua', cuanto: 0.75, sombra: 0.6, dentroLuz: 0.96, luz: 0.55, foto: 0.74 });
    const pon = (m: THREE.Mesh, a: number, b: number) => { t.root.add(m); this.cosas.push({ m, a, b }); this.tiran.push(m.geometry); return m; };
    this.anuncios(marco, R, pon); this.central(marco, R, pon); this.chispas(marco, R, pon); this.vuelan(marco, R, pon); this.llueve(R, pon);
  }

  // --- cuatro anuncios de sesenta metros, vueltos hacia quien llega: se ven encendidos desde la cresta, se apagan con su manzana y el viento los vence, uno tras otro, por encima de la pista
  private anuncios(marco: (s: number) => THREE.Matrix4, R: () => number, pon: (m: THREE.Mesh, a: number, b: number) => THREE.Mesh) {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'anuncio'; m.fog = false; this.tiran.push(m);
    { const U: V = varying(attribute('aU', 'vec4')), x = U.x, y = U.y, sem = U.z, T = floor(time.mul(9)), pix = vec2(x, y).mul(vec2(76, 120)), g = abs(fract(pix).sub(0.5)), punto = smoothstep(0.5, 0.28, max(g.x, g.y)), mod = floor(vec2(x.mul(6), y.mul(10))), rm: V = az(mod.x.add(sem.mul(31)), mod.y).toVar(), junta = step(0.47, max(abs(fract(x.mul(6)).sub(0.5)), abs(fract(y.mul(10)).sub(0.5))));
      const A = mix(vec3(1, 0.1, 0.45), vec3(0.05, 0.75, 1), step(0.5, sem)), B = mix(vec3(1, 0.6, 0.1), vec3(0.65, 0.2, 1), step(0.5, fract(sem.mul(3.3)))), aro = length(vec2(x.sub(0.5), y.sub(0.62).mul(1.58))), onda = step(0.5, fract(aro.mul(9).sub(time.mul(0.8)))), letra = step(y, 0.26).mul(step(0.06, y)).mul(step(0.4, az(floor(x.mul(14)), floor(y.mul(34)).add(sem.mul(9))))).mul(step(abs(x.sub(0.5)), 0.42));
      const dibujo = mix(A.mul(0.16), mix(A, B, onda).mul(1.5), step(aro, 0.36)).add(B.mul(letra).mul(2)), r = red(positionWorld, float(31)), viva = r.luz;
      // roto: módulos que faltan, y unos pocos que se quedan encendidos a trompicones
      const roto = step(0.86, rm), franja = az(floor(y.mul(22)), floor(T.mul(0.5)).add(sem.mul(17))), loco = step(0.62, franja).mul(step(0.3, fract(rm.mul(13)))).mul(step(0.25, az(T, sem))), nieve = az(floor(pix.x), floor(pix.y).add(T)), falla = dibujo.mul(0.75).add(vec3(0.05, 0.2, 0.5).mul(nieve.mul(0.7))).mul(step(0.3, fract(y.mul(40).sub(time.mul(5)))));
      const cerca = exp(length(positionWorld.sub(uNave)).mul(-0.045)), brillo = smoothstep(0.55, 0.95, fract(x.mul(1.3).add(y.mul(2.1)).add(sem))), piel = vec3(0.012, 0.015, 0.022).add(vec3(0.03, 0.036, 0.05).mul(punto)).mul(cerca.mul(2.2).add(0.35).add(r.rayo.mul(brillo.mul(2.4).add(0.8)))), en: V = mix(piel.add(falla.mul(loco).mul(punto).mul(1.5)), dibujo.mul(punto.mul(0.75).add(0.25)), viva);
      m.colorNode = mix(mix(en, vec3(0.006, 0.007, 0.01), roto), vec3(0.03, 0.035, 0.05).mul(cerca.add(r.rayo).add(0.2)), junta.mul(0.85)); }
    for (const [b, d, fin] of ANUNCIOS) {
      const S: Part[] = [], st = (g: THREE.BufferGeometry, slot = 'steel', tint = 0x6f7a8c) => S.push({ slot, g: prep(g, R()), tint, tile: 6, panel: 0 } as Part), W = ANCHO / 2, H = ALTO, X = 1.6;
      // bastidor por detrás: marco, costillas, cruces y dos pasarelas con barandilla, que dan la escala
      for (const z of [-W, W]) st(box(1.6, H, 1.2, v3(X * 0.5, H / 2, z))); for (const y of [0, H]) st(box(1.6, 1.2, ANCHO + 1.2, v3(X * 0.5, y, 0)));
      for (let y = 6; y < H; y += 6) st(box(0.5, 0.5, ANCHO, v3(X, y, 0))); for (let z = -W + 6; z < W; z += 6.3) st(box(0.5, H, 0.4, v3(X, H / 2, z)));
      for (let y = 0; y < H; y += 20) { st(beam(v3(X + 0.6, y, -W), v3(X + 0.6, y + 20, W), 0.45)); st(beam(v3(X + 0.6, y, W), v3(X + 0.6, y + 20, -W), 0.45)); }
      for (const y of [20, 40]) { st(box(2.2, 0.2, ANCHO, v3(X + 1.6, y, 0)), 'rust', 0xa87848); st(box(0.1, 0.1, ANCHO, v3(X + 2.6, y + 1.1, 0)), 'rust', 0xa87848); for (let z = -W; z <= W; z += 3) st(box(0.1, 1.1, 0.1, v3(X + 2.6, y + 0.55, z)), 'rust', 0xa87848); }
      // focos de pie sobre la cara y cables sueltos que cuelgan al tumbarse
      for (let z = -W + 4; z < W; z += 7.5) for (const y of [1.5, H - 1.5]) { st(beam(v3(0, y, z), v3(-3.2, y, z), 0.18)); st(box(0.9, 0.7, 1.4, v3(-3.4, y, z))); }
      const M = marco(b); M.multiply(new THREE.Matrix4().makeTranslation(d * 31, 14, 0)); if (d < 0) M.multiply(new THREE.Matrix4().makeRotationY(Math.PI - GIRO)); else M.multiply(new THREE.Matrix4().makeRotationY(GIRO));
      // pies: cuatro patas de celosía hasta la azotea vieja
      { const L = this.t.trozo(b), P = (x: number, y: number, z: number) => v3(x, y, z).applyMatrix4(M); for (const z of [-W, -W / 3, W / 3, W]) { for (const x of [0.5, 5]) L.push({ slot: 'steel', g: prep(beam(P(x, -30, z), P(x, 0, z), 0.9), R()), tint: 0x6f7a8c, tile: 7, panel: 5 } as any); for (let y = -28; y < 0; y += 7) L.push({ slot: 'steel', g: prep(beam(P(0.5, y, z), P(5, y + 7, z), 0.4), R()), tint: 0x6f7a8c, tile: 7, panel: 5 } as any); } }
      const T = new Tira(), sem = R(); T.cuatro(); for (const [z, y] of [[-W, 0], [W, 0], [W, H], [-W, H]] as const) { T.p.push(-0.15, y, z); T.pon('aU', [z / ANCHO + 0.5, y / H, sem, 0]); }
      const cara = T.malla(m, 'anuncio'); cara.matrixAutoUpdate = false; pon(cara, 4300, 5420); const caja = this.t.gigante(S as any, M, { poda: false, sombra: false })!; this.cosas.push({ m: caja, a: 4300, b: 5420 }); this.carteles.push({ b, fin, M, m: [cara, caja], toca: false });
    }
  }

  // --- la central: a la izquierda y por debajo, con sus bobinas y sus pórticos; ahí cae el rayo
  private central(marco: (s: number) => THREE.Matrix4, R: () => number, pon: (m: THREE.Mesh, a: number, b: number) => THREE.Mesh) {
    const M = marco(5010).multiply(new THREE.Matrix4().makeTranslation(-128, -8, 0)), S: Part[] = [], st = (g: THREE.BufferGeometry, slot = 'steel', tint = 0x8a94a8) => S.push({ slot, g: prep(g, R()), tint, tile: 7, panel: 4 } as Part);
    st(box(80, 2, 98, v3(0, -1, 0)), 'concrete', 0x6c7686); // debajo, un edificio como los demás (decorado/w6l1.ts)
    for (const x of [-26, 0, 26]) for (const z of [-32, 0, 32]) { st(box(13, 9, 15, v3(x, 4.5, z)), 'metal_painted', 0x5f7a88); for (let k = -5; k <= 5; k += 2) st(box(15, 7, 0.5, v3(x, 4, z + k))); for (const k of [-4, 0, 4]) { for (let j = 0; j < 5; j++) st(box(1.7 - (j % 2) * 0.6, 0.8, 1.7 - (j % 2) * 0.6, v3(x + k, 9.6 + j * 0.8, z)), 'concrete', 0xb06a48); } }
    for (const z of [-46, -16, 16, 46]) { for (const x of [-38, 38]) { st(beam(v3(x - 3, 0, z), v3(x, 44, z), 0.8)); st(beam(v3(x + 3, 0, z), v3(x, 44, z), 0.8)); for (let y = 4; y < 40; y += 6) st(box(6 - y * 0.12, 0.4, 0.4, v3(x, y, z))); } st(box(82, 2.2, 2.2, v3(0, 42, z))); }
    st(beam(v3(0, 42, 0), v3(0, 96, 0), 1.6)); this.t.gigante(S as any, M, { poda: false, sombra: false });
    // el rayo y las tres descargas a oscuras: cada uno con su turno
    const T = new Tira(), raya = (a: THREE.Vector3, b: THREE.Vector3, w: number, n: number) => { for (const e of [v3(1, 0, 0), v3(0, 0, 1)]) { T.cuatro(); for (const [P, k] of [[a, -1], [a, 1], [b, 1], [b, -1]] as const) { T.p.push(P.x + e.x * w * k, P.y, P.z + e.z * w * k); T.pon('aN', [n, k]); } } };
    const rayo = (P: THREE.Vector3, n: number, h: number, w: number) => { for (let i = 0; i < 24; i++) { const Q = P.clone().add(v3((R() - 0.5) * h * 1.7, h * (0.6 + R() * 0.7), (R() - 0.5) * h * 1.7)); raya(P, Q, w * (0.6 + i * 0.03), n); if (R() < 0.45 && i > 2) { const A = P.clone(), sx = R() - 0.5, sz = R() - 0.5; for (let j = 0, k = 3 + R() * 5; j < k; j++) { const B = A.clone().add(v3((sx * 2 + R() - 0.5) * h, -h * 0.75 * R(), (sz * 2 + R() - 0.5) * h)); raya(A, B, w * 0.4 * (1 - j / 9), n); A.copy(B); } } P = Q; } };
    rayo(v3(0, 96, 0).applyMatrix4(M), 0, 24, 1.1); [[5420, -330], [5560, 300], [5760, -170]].forEach(([s, x], i) => rayo(v3(x, 60, 0).applyMatrix4(marco(s!)), i + 1, 30, 1.7));
    const m = suma('rayo-apagon'), N: V = attribute('aN', 'vec2'), k: V = varying(step(abs(N.x.sub(uTurno)), 0.5)), e: V = varying(N.y); m.colorNode = vec3(4.5, 6, 11).mul(smoothstep(1, 0.1, abs(e))); m.opacityNode = k.mul(uRed.z.min(1)); this.tiran.push(m); pon(T.malla(m, 'rayos', 3), 4700, 5420);
  }

  // --- transformadores: cada uno revienta en azul cuando le llega el frente, y suelta un puñado de chispas
  private chispas(marco: (s: number) => THREE.Matrix4, R: () => number, pon: (m: THREE.Mesh, a: number, b: number) => THREE.Mesh) {
    const T = new Tira(); const uno = (P: THREE.Vector3, turno: number, tam: number) => { const mete = (v: number[], tipo: number, ta: number) => { T.cuatro(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { T.p.push(P.x, P.y, P.z); T.pon('aV', [...v, tipo]); T.pon('aE', [a, b, turno, ta]); } }; mete([0, 0, 0], 0, tam); for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = 8 + R() * 26; mete([Math.cos(a) * r, 8 + R() * 30, Math.sin(a) * r], 1, 0.16 + R() * 0.2); } };
    for (let s = 4780; s < 5130; s += 22) for (const d of [-1, 1]) { const x = d * (24 + R() * 7), P = v3(x, -9, R() * 12).applyMatrix4(marco(s)); uno(P, s - Math.abs(x) * LADO - 8 + R() * 16, 8); }
    for (let i = 0; i < 70; i++) { const s = 4760 + R() * 900, d = R() < 0.5 ? -1 : 1, x = d * (120 + R() * 420); uno(v3(x, -30 - R() * 90, 0).applyMatrix4(marco(s)), s - Math.abs(x) * LADO, 34 + R() * 30); }
    for (let i = 0; i < 5; i++) uno(v3(-128 + (R() - 0.5) * 50, 6 + R() * 10, (R() - 0.5) * 60).applyMatrix4(marco(5010)), 3705 + i * 110, 60);
    const m = suma('chispas'), K: V = attribute('aV', 'vec4'), E: V = attribute('aE', 'vec4'), ed: V = uRed.x.sub(E.z).toVar(), va: V = step(0, ed).mul(step(ed, 420)), seg: V = ed.div(130).toVar();
    const c: V = positionGeometry.add(K.xyz.mul(seg)).sub(vec3(0, 1, 0).mul(seg.mul(seg).mul(15).mul(K.w))), v: V = K.xyz.sub(vec3(0, 1, 0).mul(seg.mul(30))).mul(K.w).add(vec3(0, 1e-3, 0)), ojo: V = normalize(cameraPosition.sub(c)), la: V = normalize(cross(mix(vec3(0, 1, 0), v, K.w), ojo).add(vec3(1e-4, 0, 0))), al: V = mix(normalize(cross(ojo, la)), normalize(v), K.w);
    const g: V = E.w.mul(va), lar: V = mix(float(1), float(7), K.w); m.positionNode = c.add(la.mul(E.x).mul(g)).add(al.mul(E.y).mul(g).mul(lar));
    const uv2: V = varying(E.xy), tip: V = varying(K.w), ap: V = varying(mix(exp(ed.max(0).mul(-0.022)).mul(step(0.3, fract(ed.mul(0.043))).mul(0.6).add(0.4)), smoothstep(1.5, 0.1, seg), K.w).mul(va)), r2 = length(uv2), halo = smoothstep(1, 0, r2);
    m.colorNode = mix(vec3(0.25, 0.6, 1.6).mul(halo.mul(halo).mul(1.6)).add(vec3(3, 5, 8).mul(smoothstep(0.16, 0, r2))), mix(vec3(1.5, 3, 6), vec3(6, 2.6, 0.7), smoothstep(0.9, 0.3, ap)).mul(smoothstep(1, 0.2, abs(uv2.x))), tip); m.opacityNode = ap; this.tiran.push(m); pon(T.malla(m, 'chispas', 3), 4740, 5420);
  }

  // --- lo que arranca el viento: chapas, antenas, letras y cajas de aire. Van pegadas a los lados y por arriba, nunca por delante de la pista
  private vuelan(marco: (s: number) => THREE.Matrix4, R: () => number, pon: (m: THREE.Mesh, a: number, b: number) => THREE.Mesh) {
    const T = new Tira(), G: THREE.BufferGeometry[][] = [], I = v3();
    { const ch: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const b = box(0.62, 0.07, 6.4, I.clone().set((i - 4) * 0.6, Math.sin(i * 0.55) * 0.5 + (i & 1) * 0.14, 0)); ch.push(b); } G.push(ch); } // chapa ondulada y doblada
    G.push([box(0.16, 9, 0.16, v3(0, 0, 0)), ...[-3, -1.6, -0.2, 1.2, 2.6, 3.8].map((y, i) => box(3.8 - i * 0.45, 0.1, 0.1, v3(0, y, 0))), box(0.1, 0.1, 2.4, v3(0, -2.4, 0))]); // antena
    G.push([box(5.4, 0.5, 0.9, v3(0, 2.6, 0)), box(0.5, 5.4, 0.9, v3(-2.6, 0, 0)), box(3.4, 0.5, 0.9, v3(-0.6, 0, 0)), box(5.4, 0.5, 0.9, v3(0, -2.6, 0)), box(0.12, 6.4, 0.12, v3(-1, 0, 0.7)), box(0.12, 6.4, 0.12, v3(1.4, 0, 0.7))]); // letra de neón con su bastidor
    G.push([box(2.8, 2, 2, v3(0, 0, 0)), ...[-0.7, -0.35, 0, 0.35, 0.7].map((y) => box(2.4, 0.1, 0.24, v3(0, y, 1.08))), box(0.5, 0.5, 2.8, v3(1.6, 0.4, 0))]); // aparato de aire
    for (let n = 0; n < 150; n++) { const s = AP.at - 20 + (n / 150) * 330 + R() * 8, arr = R() < 0.3, d = R() < 0.5 ? -1 : 1, x = arr ? (R() - 0.5) * 34 : d * (18.5 + R() * R() * 18), y = arr ? 17 + R() * 12 : -5 + R() * 24, k = Math.floor(R() * 4) % 4, e = (0.55 + R() * 0.9) * (arr ? 0.8 : 1), M = marco(s), O = v3(x, y, 0).applyMatrix4(M), D = v3(arr ? d * 6 : d * (2 + R() * 6), 2 + R() * 9, -(24 + R() * 26)).transformDirection(M).multiplyScalar(26 + R() * 24), ax = v3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), vel = 0.05 + R() * 0.075;
      for (const g of G[k]!) { const p = g.attributes.position as THREE.BufferAttribute, no = g.attributes.normal as THREE.BufferAttribute, b = T.p.length / 3, ix = g.index!; for (let i = 0; i < p.count; i++) { T.p.push(p.getX(i) * e, p.getY(i) * e, p.getZ(i) * e); T.pon('normal', [no.getX(i), no.getY(i), no.getZ(i)]); T.pon('aO', [O.x, O.y, O.z, s]); T.pon('aD', [D.x / 100, D.y / 100, D.z / 100, vel]); T.pon('aX', [ax.x, ax.y, ax.z, k + R() * 0 + (n % 7) * 0.1]); } for (let i = 0; i < ix.count; i++) T.i.push(b + ix.getX(i)); } }
    for (const l of G) for (const g of l) g.dispose();
    const m = new THREE.MeshBasicNodeMaterial(); m.name = 'vuelan'; m.fog = false; const O: V = attribute('aO', 'vec4'), D: V = attribute('aD', 'vec4'), X: V = attribute('aX', 'vec4'), u: V = uRed.w.sub(O.w).toVar(), an: V = u.mul(D.w).toVar(), ca: V = cos(an), sa: V = sin(an), gira = (p: V): V => p.mul(ca).add(cross(X.xyz, p).mul(sa)).add(X.xyz.mul(dot(X.xyz, p)).mul(ca.oneMinus()));
    const nace: V = smoothstep(-230, -170, u).mul(smoothstep(AP.at - 40, AP.at + 5, uRed.w)); m.positionNode = O.xyz.add(D.xyz.mul(u)).add(gira(positionGeometry).mul(nace));
    const n: V = normalize(varying(gira(attribute('normal', 'vec3')))), lp: V = varying(positionGeometry), kk: V = varying(X.w), a: V = uNave.sub(positionWorld).toVar(), di: V = length(a).toVar(), faro: V = max(dot(n, a.div(di)), 0).mul(0.8).add(0.2).div(di.mul(di).mul(0.0016).add(1)), mug: V = az(floor(lp.x.mul(5)).add(floor(lp.z.mul(4))), floor(lp.y.mul(5))).mul(0.35).add(0.65);
    const alb: V = mix(mix(vec3(0.3, 0.32, 0.36), vec3(0.42, 0.44, 0.46), step(0.9, kk)), mix(vec3(0.62, 0.12, 0.26), vec3(0.4, 0.42, 0.4), step(2.9, kk)), step(1.9, kk)).mul(mug), oxi: V = step(0.35, fract(kk.mul(10).mul(0.37)));
    m.colorNode = mix(alb, alb.mul(vec3(1.15, 0.62, 0.36)), oxi.mul(0.6)).mul(vec3(0.75, 0.9, 1).mul(faro.mul(1.5)).add(vec3(0.6, 0.75, 1.2).mul(uRed.z).mul(max(n.y.mul(0.7).add(0.4), 0.05)).mul(1.6)).add(uFogCol.mul(0.8))); this.tiran.push(m); pon(T.malla(m, 'vuelan'), AP.at - 60, 5440);
  }

  // --- la lluvia: un bloque de gotas fijo al mundo que se repite alrededor de la cámara; la raya sale de lo que cae menos lo que corre la nave
  private llueve(R: () => number, pon: (m: THREE.Mesh, a: number, b: number) => THREE.Mesh) {
    const T = new Tira(); for (let i = 0; i < 5200; i++) { T.cuatro(); const x = R(), y = R(), z = R(), k = R(); for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { T.p.push(x, y, z); T.pon('aG', [a, b, k]); } }
    const m = suma('lluvia'), G: V = attribute('aG', 'vec3'), B = vec3(84, 52, 84), cae = vec3(9, -46, 3), c0: V = positionGeometry.mul(B).add(cae.mul(time)).sub(cameraPosition), d: V = fract(c0.div(B)).sub(0.5).mul(B).toVar(), v: V = cae.sub(uAire).mul(0.017).toVar(), la: V = normalize(cross(v, d)), D: V = length(d).toVar();
    m.positionNode = cameraPosition.add(d).add(v.mul(G.y.sub(0.5))).add(la.mul(G.x.mul(0.011).mul(D.mul(0.05).add(0.7)))); const on: V = varying(step(G.z, uLluvia).mul(smoothstep(5, 12, D)).mul(smoothstep(42, 26, D))); const uu: V = varying(G.y);
    m.colorNode = vec3(0.6, 0.8, 1.05).mul(uRed.z.mul(2.2).add(0.55)); m.opacityNode = on.mul(smoothstep(0, 0.3, uu)).mul(smoothstep(1, 0.7, uu)).mul(0.42); this.tiran.push(m); pon(T.malla(m, 'lluvia', 4), -1e5, 1e5);
  }

  mueve = (s: number) => {
    const { q, t } = this, f = destello(s), osc = sm(5058, 5094, s) * (1 - sm(AP.vuelve + 10, AP.vuelve + 130, s)), oro = sm(AP.vuelve + 30, AP.vuelve + 150, s) * (1 - sm(5560, 5840, s)); uRed.value.set(tabla(FRENTE, s), tabla(VUELTA, s), f, s);
    uTurno.value = s < 5000 ? 0 : s < 5170 ? 1 : s < 5250 ? 2 : 3; uLluvia.value = 0.28 + 0.24 * sm(4745, 5000, s) + 0.48 * osc;
    // la luz que ya hay: niebla, cielo y sol, que cada fotograma salen de las horas del mapa
    uFogSun.value.multiplyScalar(1 - 0.94 * osc); uFogCol.value.multiplyScalar(1 - 0.72 * osc); uSkyGain.value *= 1 - 0.68 * osc; const M = t.env.mood; M.sunI = M.sunI * (1 - 0.6 * osc) + f * 9;
    uFogCol.value.r += f * 0.02 + oro * 0.02; uFogCol.value.g += f * 0.032 + oro * 0.01; uFogCol.value.b += f * 0.065; uSkyGain.value *= 1 + f * 2.2; if (oro > 0) uFogSun.value.lerp(ORO, oro * 0.5);
    if (!this.esc) { let e: any = t.root; while (e.parent) e = e.parent; if (e.isScene) { this.esc = e; e.traverse((x: any) => { if (x.name === 'reflector') this.focos.push(x); }); } } if (this.esc) this.esc.environmentIntensity *= 1 - 0.45 * osc + f * 0.8;
    const o = this.o; t.env.cu.at(s, 0, 0, o, true); const y = o[1]! + 3; uNave.value.set(o[0]!, y, o[2]!); const e = q.estado(), v = e?.v ?? 0; uAire.value.set(o[9]! * v, o[10]! * v, o[11]! * v);
    { const hay = s < 5074 || s > 5346; for (const x of this.focos) x.visible = hay; } // los cañones de luz del final también van a la red
    for (const c of this.cosas) c.m.visible = s > c.a && s < c.b;
    for (const c of this.carteles) { const g = (tumba(s, c.b, c.fin) * Math.PI) / 180; this.rx.makeRotationZ(g); for (const m of c.m) { m.matrix.multiplyMatrices(c.M, this.rx); m.matrixWorldNeedsUpdate = true; } }
    // lo que se oye y se siente, solo si se pasa por ahí corriendo
    const a = this.antes; this.antes = s; if (!(s > a && s - a < 12)) return; const pasa = (m: number) => a < m && s >= m;
    if (pasa(AP.rayo)) { q.suena('thunder', -0.6, 60); q.suena('collapse', -0.6, 60); q.tiembla(0.5); } for (const [m, k] of RAYOS) if (m > AP.at && k >= 1 && pasa(m + 12)) { q.suena('thunder', m % 2 ? 0.5 : -0.5, 60); q.tiembla(0.3); }
    for (let m = 4840, i = 0; m < AP.at; m += 60 - i * 4, i++) if (pasa(m)) { q.suena('boom', i & 1 ? 0.8 : -0.8, 130 - i * 22); q.tiembla(0.08 + i * 0.05); }
    for (const c of this.carteles) if (pasa(c.b - 47)) { q.suena('collapse', c.M.elements[0]! > 0 ? 0.4 : -0.4, 26); q.tiembla(0.6); q.empuja(0.12); }
  };
  private o = new Float64Array(12);
  tira() { for (const q of this.tiran) q.dispose(); uRed.value.set(-1e5, -1e5, 0, 0); uLluvia.value = 0; }
}
const uTurno = shared(0), ORO = new THREE.Color(1.25, 0.62, 0.16);
