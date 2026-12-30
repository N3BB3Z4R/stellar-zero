// Mundo 8, último tercio: el río desbordado. Una lámina ancha y plana a lo ancho, que baja con el valle por escalones y siempre va por debajo de la calzada; en el salto de esquí ya está a cota de valle.
// El dibujo del agua es una textura que se calcula una vez (pendiente, altura y espuma) y se repite a varias escalas. Todo corre río abajo un poco más que la nave: el desenfoque lo sabe y no lo embarra.
import type { Trozos } from './trozos.ts'; import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { box, v3 } from './mega.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lee } from './dibujo-agua.ts';
import { shipMask } from './pipeline.ts';
import { shared } from './shared.ts';
import { mulberry } from './geo.ts';
import { pilas } from './siembra-presa.ts';
import { Frente } from './frente.ts';
const { Fn, abs, attribute, cameraPosition, dot, exp, float, fract, length, max, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, reflect, sin, smoothstep, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Frente de la ola (metros de río), cuánto ha corrido el agua y cuánto en el último fotograma. */
const uFrente = shared(-1e4), uCorre = shared(0), uPaso = shared(0), /** De lo que flota: z de la nave, metros bajados, reloj y último paso. */ uDeriva = shared(new THREE.Vector4());

/** El cauce, en planta y en alzado, contado por la z del mundo: en este tramo la pista baja recta hacia +z. */
export class Cauce {
  z0 = -320; z1 = 4700; paso = 10; n = Math.round((4700 + 320) / 10); x: number[] = []; w: number[] = []; h: number[] = []; ruta: { s: number; p: P3 }[] = []; s0: number;
  constructor(v: Taller, s0: number) {
    this.s0 = s0; const R = this.ruta; for (let s = s0 - 260; s < v.lv.length + 60; s += 10) R.push({ s, p: v3().setFromMatrixPosition(v.marco(s)) });
    const { n, z0, paso } = this, fin = R.at(-1)!.p, techo: number[] = [], eje: number[] = [];
    for (let i = 0; i <= n; i++) { const z = z0 + i * paso; let m = 1e9, x = 0, c = 0; for (const q of R) { const d = Math.abs(q.p.z - z); if (d < 110) m = Math.min(m, q.p.y); if (d < 260 && q.p.z > 330) { x += q.p.x; c++; } } techo.push(m); eje.push(c ? x / c : z < 600 ? NaN : fin.x); }
    const x0 = eje.find((q) => !Number.isNaN(q))!; for (let i = 0; i <= n; i++) if (Number.isNaN(eje[i]!)) eje[i] = x0;
    // escalones: cada 300 m una poza casi llana y un rápido; nunca sube
    const bajo = Math.min(...techo) - 20, T = techo.map((t, i) => { let m = t; for (let k = 0; k < i; k++) m = Math.min(m, techo[k]!); return Math.max(bajo, m - 21); }), P = 30, W = T.map((_, i) => { const a = Math.floor(i / P) * P, y = (k: number) => T[Math.min(n, k)]!, f = sm(0.62, 1, (i - a) / P); return Math.min(T[i]!, y(a + P) + (Math.min(T[i]!, y(a) - 4) - y(a + P)) * (1 - f) * 0.75); });
    for (let i = 0; i <= n; i++) { const z = z0 + i * paso; W[i]! > bajo && (W[i] = W[i]! + (bajo - W[i]!) * sm(1560, 1880, z)); } for (let i = 1; i <= n; i++) W[i] = Math.min(W[i]!, W[i - 1]!);
    const media = (A: number[], w: number) => A.map((_, i) => { let t = 0; for (let j = -w; j <= w; j++) t += A[Math.max(0, Math.min(n, i + j))]!; return t / (2 * w + 1); });
    this.x = media(media(eje, 14), 14); this.w = media(media(W, 4), 3).map((y, i) => Math.min(y, W[i]! + 2)); this.h = this.x.map((_, i) => { const z = z0 + i * paso; return 170 + 110 * sm(100, 700, z) + 480 * sm(1150, 1850, z) + 420 * sm(1800, 2500, z); });
  }
  private en(A: number[], z: number) { const u = Math.max(0, Math.min(this.n - 0.001, (z - this.z0) / this.paso)), i = Math.floor(u); return A[i]! + (A[i + 1]! - A[i]!) * (u - i); }
  X(z: number) { return this.en(this.x, z); } Y(z: number) { return this.en(this.w, z); } H(z: number) { return this.en(this.h, z); }
  /** Metro de río donde va la pista a `s`. */
  Z(s: number) { const R = this.ruta, i = Math.max(0, Math.min(R.length - 2, Math.floor((s - R[0]!.s) / 10))), t = Math.max(0, Math.min(1, (s - R[i]!.s) / 10)); return R[i]!.p.z + (R[i + 1]!.p.z - R[i]!.p.z) * t; }
}

/** Alto de la ola en un punto (x, z del mundo): la misma cuenta para el agua, las estelas y lo que flota. */
const ola: V = Fn(([x, z, bravo]: V) => { const w: V = z.sub(uCorre), a: V = sin(w.mul(0.047).add(x.mul(0.021))).mul(0.9).add(sin(w.mul(0.083).sub(x.mul(0.05)).add(1.7))).mul(0.75).add(sin(w.mul(0.029).add(x.mul(0.011)).add(4))), tras: V = uFrente.sub(z); return a.mul(bravo.mul(2.6).add(0.75)).add(smoothstep(0, 50, tras).mul(smoothstep(230, 40, tras)).mul(15)).sub(smoothstep(30, -25, tras).mul(75)); }).setLayout({ name: 'olaRiada', type: 'float', inputs: [{ name: 'x', type: 'float' }, { name: 'z', type: 'float' }, { name: 'bravo', type: 'float' }] });
const aire = (c: V, l: V, d: V): V => mix(mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.8)), c, exp(l.mul(uFogD).mul(-1.15)));
const luz = (): V => uFogCol.mul(0.95).add(uFogSun.mul(0.42)).add(uZen.mul(0.35));

export class Riada {
  c: Cauce; mallas: THREE.Mesh[] = []; private frente!: Frente; private ola: THREE.Mesh[] = []; private was = 0; private t = 0;
  constructor(v: Taller, c: Cauce, suelo: (x: number, z: number) => number, mat: <T extends THREE.Material>(k: string, f: () => T) => T) {
    this.c = c; this.monta = () => this.trozos(v, c, suelo, mat);
  }
  monta: () => Trozos;
  private *trozos(v: Taller, c: Cauce, suelo: (x: number, z: number) => number, mat: <T extends THREE.Material>(k: string, f: () => T) => T): Trozos {
    yield* this.agua(v, suelo, mat); yield; this.estelas(v, mat); yield; yield* this.restos(v, mat); yield;
    this.frente = new Frente(v, c, c.s0, (g, m, n) => this.ola.push(this.pon(v, g, m, n)), mat, () => { const L: THREE.BufferGeometry[] = [], T = trastos(mulberry(4580)); for (let i = 0; i < 24; i++) L.push(mergeGeometries(T(i), false)!); return L; }); this.mallas.length -= 2; yield;
    for (let z = -100, i = 0; z < 3300; z += 210, i++) for (const d of [-1, 1]) v.bruma(v3(c.X(z) + d * (c.H(z) * 0.97 + 20), c.Y(z) + 20, z + (d > 0 ? 105 : 0)), 420, 95, 0.55);
  }
  private pon(v: Taller, g: THREE.BufferGeometry, m: THREE.Material, n: string, orden = 0) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); const q = new THREE.Mesh(g, m); q.name = n; q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.matrixAutoUpdate = false; q.renderOrder = orden; v.root.add(q); this.mallas.push(q); return q; }

  private *agua(v: Taller, suelo: (x: number, z: number) => number, mat: any): Trozos {
    const { c } = this, P: number[] = [], A: number[] = [], I: number[] = [], X: number[] = []; for (let k = -20; k <= 20; k++) X.push(Math.sign(k) * (0.62 * Math.abs(k / 20) + 0.58 * (k / 20) ** 2)); const n = Math.round((c.z1 - 100 - c.z0) / 12);
    for (let i = 0; i <= n; i++) { yield; const z = c.z0 + (i / n) * (c.z1 - 100 - c.z0), y = c.Y(z), H = c.H(z), rap = Math.min(1, Math.max(0, (c.Y(z - 25) - c.Y(z + 25)) / 50 - 0.15) * 4.2); X.forEach((e) => { const x = c.X(z) + e * H, su = suelo(x, z), hondo = y - su; P.push(x, Math.abs(e) > 0.8 && z < 1600 ? Math.min(y, su + 2 + (1 - Math.abs(e)) * 150) : y, z); // si la orilla queda baja, el agua se derrama por ella
      A.push(rap, Math.max(-1, Math.min(1, hondo / 26))); }); if (i) for (let k = 0; k < X.length - 1; k++) { const a = (i - 1) * X.length + k, b = a + X.length; I.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aRio', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals();
    this.pon(v, g, mat('riada', () => {
      const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const at: V = attribute('aRio', 'vec2');
      m.positionNode = Fn(() => { const p: V = positionGeometry, y: V = ola(p.x, p.z, at.x).toVar(); positionPrevious.assign(p.add(vec3(0, y, uPaso.negate()))); return p.add(vec3(0, y, 0)); })();
      m.colorNode = Fn(() => {
        shipMask.assign(0.2);
        const q: V = varying(at), rap: V = q.x, w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), p: V = vec2(w.x, w.z.sub(uCorre)).toVar(), tras: V = uFrente.sub(w.z).toVar();
        const cerca: V = smoothstep(900, 60, l).toVar(), a: V = lee(p, 210, 640).toVar(), b: V = lee(vec2(p.x.add(p.y.mul(0.05)), p.y), 74, 190, 0.31).toVar(), f: V = lee(vec2(p.x.sub(p.y.mul(0.08)), p.y), 23, 52, 0.67).toVar();
        const pend: V = a.xy.sub(0.5).mul(vec2(0.95, 0.5)).add(b.xy.sub(0.5).mul(vec2(0.95, 0.55))).add(f.xy.sub(0.5).mul(vec2(0.8, 0.6)).mul(cerca)).mul(rap.mul(0.9).add(1)).toVar(), nn: V = normalize(vec3(pend.x.negate(), 1, pend.y.negate())).toVar();
        const alto: V = a.z.mul(0.45).add(b.z.mul(0.35)).add(f.z.mul(0.2)).toVar();
        // el cielo en la cara de cada ola: abajo se refleja el monte, oscuro; arriba, el azul
        const r: V = reflect(d, nn).toVar(), ry: V = abs(r.y).toVar(), cielo: V = mix(mix(vec3(0.012, 0.035, 0.03), uFogCol.mul(0.85), smoothstep(0.08, 0.42, ry)), uZen.mul(1.2).add(uFogCol.mul(0.2)), smoothstep(0.3, 0.85, ry)), fr: V = pow(max(dot(d, nn).negate(), 0).oneMinus().clamp(0, 1), 4).mul(0.72).add(0.03).toVar();
        const honda: V = mix(vec3(0.003, 0.02, 0.014), vec3(0.022, 0.105, 0.066), smoothstep(0.4, 0.72, alto).mul(0.85).add(rap.mul(0.15)));
        const c1: V = mix(honda, cielo, fr).add(uFogSun.mul(pow(max(dot(r, uSun), 0), 60)).mul(1.6)).toVar();
        // espuma: solo donde rompe. `hay` dice cuánta toca; el dibujo de celdas, dónde se rompe
        const orilla: V = smoothstep(0.32, 0.02, q.y).toVar(), ola1: V = smoothstep(0, 14, tras).mul(smoothstep(260, 30, tras)).toVar(), hilo: V = lee(vec2(p.x.add(b.x.sub(0.5).mul(16)).add(a.y.sub(0.5).mul(40)), p.y), 61, 560, 0.13).z.toVar(), veta: V = smoothstep(0.54, 0.7, hilo).mul(smoothstep(0.42, 0.62, lee(p, 520, 900, 0.77).z.add(a.z.sub(0.42).mul(0.5)))).toVar();
        const hay: V = max(max(rap.mul(0.4).add(0.6).mul(smoothstep(0, 0.35, rap)).mul(smoothstep(0.4, 0.58, b.z.mul(0.35).add(hilo.mul(0.65)))).mul(0.95), orilla.mul(0.9)), max(ola1.mul(1.15), max(veta.mul(0.62), smoothstep(0.56, 0.74, alto).mul(0.6)))).toVar();
        const fina: V = lee(p, 31, 58, 0.5).w.mul(0.62).add(lee(p, 9, 14, 0.2).w.mul(0.38).mul(cerca)).add(cerca.oneMinus().mul(0.12)).toVar(), esp: V = smoothstep(float(0.98).sub(hay), float(1.3).sub(hay), fina.add(0.12)).toVar();
        // alrededor de la espuma, agua con aire dentro: turquesa. Y la espuma gorda, más blanca que la que se deshace
        const airosa: V = smoothstep(float(0.62).sub(hay), float(1.12).sub(hay), fina.mul(0.4).add(b.z.mul(0.35)).add(0.3)).mul(smoothstep(0.03, 0.3, hay)).toVar(), blanco: V = mix(vec3(0.36, 0.62, 0.6), vec3(0.93, 1.04, 1.06), smoothstep(0.35, 0.8, fina.mul(0.75).add(f.z.mul(0.5)))).mul(luz()).mul(b.z.mul(0.9).add(0.55)).mul(nn.x.mul(uSun.x).add(nn.z.mul(uSun.z)).mul(0.9).add(0.95));
        return aire(mix(mix(c1, vec3(0.05, 0.2, 0.17).mul(b.z.add(0.5)), airosa.mul(0.6)), blanco, esp.mul(0.92)), l, d);
      })(); return m;
    }), 'riada');
  }

  /** Donde el agua choca con una pila: bigote de espuma y estela en uve, pegados a la ola. */
  private estelas(v: Taller, mat: any) {
    const { c } = this, P: number[] = [], U: number[] = [], K: number[] = [], I: number[] = [], NX = 6, NZ = 12; for (const q of pilas(v.lv, (s, x, y) => { const M = v.marco(s, x, y - v.hy(s)); return v3().setFromMatrixPosition(M); })) {
      if (q.p.z < -40 || q.p.z > 3400 || Math.abs(q.p.x - c.X(q.p.z)) > c.H(q.p.z) * 0.9 || q.s < c.s0) continue; const w = 26 * q.e + 6, b = P.length / 3, f = (q.s * 0.37) % 1;
      for (let j = 0; j <= NZ; j++) for (let k = 0; k <= NX; k++) { const t = j / NZ, x = q.p.x + (k / NX - 0.5) * 2 * w * (0.55 + t * 0.9), z = q.p.z - 13 * q.e + t * 105, y = c.Y(z), rap = Math.min(1, Math.max(0, (c.Y(z - 25) - c.Y(z + 25)) / 50 - 0.15) * 4.2); P.push(x, y, z); U.push((k / NX) * 2 - 1, t); K.push(rap, f); if (j && k) { const a = b + (j - 1) * (NX + 1) + k - 1, e = a + NX + 1; I.push(a, e, a + 1, e, e + 1, a + 1); } }
    }
    if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aRio', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
    this.pon(v, g, mat('estelas', () => {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; const at: V = attribute('aRio', 'vec2'), q: V = TSL.uv() as any, t: V = q.y, x: V = abs(q.x);
      m.positionNode = positionGeometry.add(vec3(0, ola(positionGeometry.x, positionGeometry.z, at.x).add(1.1), 0)); const w: V = positionWorld, d0: V = w.sub(cameraPosition), l: V = length(d0).toVar(), p: V = vec2(w.x, w.z.sub(uCorre)).toVar(), fina: V = lee(p, 17, 34, 0.5).w.mul(0.6).add(lee(p, 7, 11, 0.2).w.mul(0.4)).toVar();
      const uve: V = smoothstep(0.3, 0, abs(x.sub(t.mul(0.62).add(0.16)))).mul(smoothstep(1, 0.25, t)), choque: V = smoothstep(0.22, 0.05, t).mul(smoothstep(0.75, 0.2, x)), dentro: V = smoothstep(t.mul(0.6).add(0.2), 0, x).mul(smoothstep(0.85, 0.1, t)).mul(0.75), hay: V = max(max(uve, choque.mul(1.25)), dentro).mul(smoothstep(0, 0.05, t)).toVar();
      m.colorNode = aire(vec3(0.9, 0.97, 0.95).mul(luz()).mul(fina.mul(0.4).add(0.68)), l, d0.div(l)); m.opacityNode = smoothstep(float(0.95).sub(hay), float(1.3).sub(hay), fina.add(0.14)).mul(smoothstep(10, 60, uFrente.sub(w.z))).mul(0.95); return m;
    }), 'estelas', 1);
  }

  /** Lo que se lleva por delante: árboles con sus raíces, tejados, vagones y vallas. Dan la escala y bajan más despacio que la corriente. */
  private *restos(v: Taller, mat: any): Trozos {
    const r = mulberry(815), L: THREE.BufferGeometry[] = [], VUELTA = 900, T = trastos(r);
    for (let i = 0; i < 46; i++) { yield; const k = i % 7, g = mergeGeometries(T(k), false)!, e = (k < 3 ? 1.25 : 0.95) + r() * 0.6; g.applyMatrix4(new THREE.Matrix4().compose(v3(), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.35, (r() - 0.5) * (k < 3 ? 1.1 : 6), (r() - 0.5) * 0.5)), v3(e, e, e))); const lado = i % 2 ? 1 : -1, a = new Float32Array(g.attributes.position!.count * 4); for (let j = 0; j < a.length; j += 4) a.set([lado * (0.1 + r() * 0 + ((i * 0.618) % 1) * 0.62), (i / 46) * VUELTA + 0, 0.8 + ((i * 0.377) % 1) * 0.4, i], j); g.setAttribute('aVa', new THREE.BufferAttribute(a, 4)); L.push(g); }
    const g = mergeGeometries(L, false)!, tx = perfil(this.c);
    this.pon(v, g, mat('restos', () => {
      const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, vertexColors: false }), va: V = attribute('aVa', 'vec4'), U: V = uDeriva;
      const zc: V = U.x.add(fract(va.y.add(U.y.mul(va.z)).sub(U.x).div(VUELTA)).mul(VUELTA)).sub(60).toVar(), sitio = (z: V): V => TSL.textureLoad(tx, (TSL as any).ivec2((TSL as any).int(z.sub(this.c.z0).div(this.c.paso).clamp(0, this.c.n - 1)), 0));
      m.positionNode = Fn(() => { const k: V = z0fr(zc, this.c), A: V = sitio(zc).toVar(), B: V = sitio(zc.add(this.c.paso)).toVar(), S: V = mix(A, B, k).toVar(), x: V = S.x.add(va.x.mul(S.z)).toVar(), y: V = S.y.add(ola(x, zc, float(0.15))).toVar(), gi: V = sin(U.z.mul(0.7).add(va.w.mul(2.1))).mul(0.12), p: V = positionGeometry.toVar(); p.y.addAssign(p.x.mul(gi).add(p.z.mul(sin(U.z.mul(0.9).add(va.w))).mul(0.08))); const o: V = p.add(vec3(x, y.sub(0.6), zc)).toVar(); positionPrevious.assign(o.sub(vec3(0, 0, U.w.mul(va.z)))); return o; })();
      const c: V = attribute('color', 'vec3'); m.colorNode = c.mul(0.9); m.roughnessNode = float(0.55); m.metalnessNode = float(0); m.emissiveNode = c.mul(luz()).mul(0.4); return m;
    }), 'restos');
  }

  update(s: number) {
    const ya = performance.now() / 1000, dt = Math.min(0.05, Math.max(0, ya - this.t)), ds = s - this.was, corre = ds > 0 && ds < 25 ? ds : 0; this.t = ya; this.was = s; const ve = s > this.c.s0 - 230; for (const m of this.mallas) m.visible = ve; if (!ve) return;
    const paso = corre * 1.16 + dt * 14, lento = corre * 0.42 + dt * 16; uCorre.value += paso; uPaso.value = paso; { const x = s - this.c.s0, F = this.frente.update(s, ya); for (const m of this.ola) m.visible = Frente.ve(x); uFrente.value = x < 0 ? -1e3 : this.c.Z(F) + Math.max(0, x - 500) * 3; } const U = uDeriva.value as THREE.Vector4; U.x = this.c.Z(s); U.y += lento; U.z = ya % 1000; U.w = lento;
  }
}
/** Lo que arrastra el agua, por piezas sueltas: 0-2, árbol; 3 y 5, tejado; 4, vagón; 6, valla. */
export function trastos(r: () => number) {
  const col = new THREE.Color();
  const pinta = (g: THREE.BufferGeometry, h: number, k = 1) => { g = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); g.computeVertexNormals(); col.setHex(h).multiplyScalar(k); const n = g.attributes.position!.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const palo = (a: P3, b: P3, r0: number, r1: number) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.clone().normalize())); const c = a.clone().add(b).multiplyScalar(0.5); return g.translate(c.x, c.y, c.z); };
  const arbol = () => { const h = 28 + r() * 24, G = [pinta(palo(v3(0, 0.4, -h / 2), v3(0, 0.8, h / 2), 1.3, 0.3), 0x4a3524)]; for (let k = 0; k < 7; k++) { const a = r() * 6.28; G.push(pinta(palo(v3(0, 0.4, -h / 2), v3(Math.cos(a) * 3.6, 0.5 + Math.sin(a) * 3.6, -h / 2 - 2 - r() * 2), 0.5, 0.1), 0x5a4028)); } for (let k = 0; k < 22; k++) { const t = 0.16 + (k / 22) * 0.82, a = k * 2.4, e = (1 - t) * 8.5 + 1.6, q = v3(0, 0.6, -h / 2 + t * h); G.push(pinta(palo(q, q.clone().add(v3(Math.cos(a) * e, Math.sin(a) * e * 0.7, -e * 0.55)), 0.9 + e * 0.12, 0.05).scale(1, 1, 1), k % 2 ? 0x1c3019 : 0x2a4022)); } return G; };
  const tejado = () => { const w = 11 + r() * 6, l = 14 + r() * 8, G: THREE.BufferGeometry[] = []; for (const e of [-1, 1]) { G.push(pinta(box(w * 0.62, 0.7, l, v3(e * w * 0.25, 3, 0), new THREE.Euler(0, 0, -e * 0.62)), 0x8a4a34)); G.push(pinta(box(w * 0.05, 6, l * 0.94, v3(e * w * 0.44, -1.4, 0)), 0xd8c8a4)); } G.push(pinta(box(w * 0.86, 5, 0.5, v3(0, -0.6, l * 0.46)), 0xd8c8a4), pinta(box(2, 5, 2, v3(w * 0.2, 5, l * 0.2)), 0x8a5a44)); return G; };
  const vagon = () => { const h = [0x8f3426, 0xa88a4a, 0x2f6a70][Math.floor(r() * 3)]!, G = [pinta(box(6, 5.4, 19, v3(0, 1, 0)), h), pinta(box(6.4, 0.5, 19.6, v3(0, 3.9, 0)), h, 0.6)]; for (let k = -3; k <= 3; k++) for (const e of [-1, 1]) G.push(pinta(box(0.3, 4.8, 0.5, v3(e * 3.1, 1, k * 2.8)), h, 0.55)); return G; };
  const valla = () => { const G = [pinta(box(16, 7, 0.6, v3(0, 2.6, 0), new THREE.Euler(-0.7, 0, 0)), 0xb8b09a), pinta(box(16.6, 1, 0.8, v3(0, 5.2, -2.3), new THREE.Euler(-0.7, 0, 0)), 0x8f3426)]; for (const e of [-6, 0, 6]) G.push(pinta(box(0.7, 10, 0.7, v3(e, 0, 1), new THREE.Euler(-0.7, 0, 0)), 0x4a4a46)); return G; };
  return (i: number) => { const k = i % 7; return k < 3 ? arbol() : k === 3 || k === 5 ? tejado() : k === 4 ? vagon() : valla(); };
}
/** Eje, altura y ancho del cauce metidos en una textura de una fila, para lo que baja flotando. */
let tira: THREE.DataTexture | null = null;
function perfil(c: Cauce) { const D = new Float32Array((c.n + 1) * 4); for (let i = 0; i <= c.n; i++) D.set([c.x[i]!, c.w[i]!, c.h[i]!, 0], i * 4); if (tira) (tira.image as any).data = D; else tira = new THREE.DataTexture(D, c.n + 1, 1, THREE.RGBAFormat, THREE.FloatType); tira.needsUpdate = true; return tira; }
const z0fr = (z: V, c: Cauce): V => fract(z.sub(c.z0).div(c.paso));
