// La ballena que salta por encima en «Escarcha»: cuerpo de 215 m con huesos que siguen una trayectoria, así se dobla de verdad al subir, colgarse y caer. Todo va por metros de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { normalHielo } from '../render/hielo.ts';
import { shared } from '../render/shared.ts';
const { Fn, abs, attribute, cameraPosition, clamp, dot, exp, float, length, max, mix, mx_noise_float, normalWorld, normalize, output, positionWorld, pow, smoothstep, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Tabla = readonly (readonly [number, number])[];
export const LARGO = 215;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PASO = 9, HUESOS = 28;
/** Curva suave por puntos [x, y], sin pasarse de largo. */
export const curva = (T: Tabla, x: number) => {
  let i = 0; while (i < T.length - 2 && T[i + 1]![0] <= x) i++; const a = T[i]!, b = T[i + 1]!, h = b[0] - a[0], m = (j: number) => { const p = T[Math.max(0, j - 1)]!, n = T[Math.min(T.length - 1, j + 1)]!; return (n[1] - p[1]) / (n[0] - p[0]); }, t = (x - a[0]) / h;
  if (t <= 0) return a[1] + m(i) * (x - a[0]); if (t >= 1) return b[1] + m(i + 1) * (x - b[0]);
  const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * h * m(i + 1);
};
/** Metros desde el golpe: cuánto le saca el morro a la nave. Rompe el hielo delante, sube, se queda colgada mientras te metes debajo y cae acelerando. */
const GANA: Tabla = [[-900, 335], [-800, 288], [-700, 247], [-600, 220], [-400, 215], [-330, 218], [-270, 222], [-200, 218], [-130, 196], [-60, 156], [0, 122], [40, 102], [80, 97], [140, 97], [215, 116], [270, 185], [305, 275], [345, 345], [400, 362], [500, 490]];
/** Metros de pista desde el golpe: altura del eje sobre la calzada, y a qué lado. Antes asoma el lomo una vez, lejos, para que se la vea venir; luego sale a la izquierda, tuerce hacia la pista, la cruza por encima y cae a la derecha. */
const SUBE: Tabla = [[-800, -120], [-620, -62], [-530, -15], [-440, -15], [-340, -75], [-200, -140], [-120, -76], [-60, -24], [0, 20], [60, 42], [130, 46], [220, 46], [300, 38], [420, 13], [495, -26], [575, -74], [835, -240]];
const LADO: Tabla = [[-800, -110], [-620, -92], [-480, -72], [-400, -78], [-200, -82], [-120, -78], [-60, -68], [0, -44], [60, -12], [130, 0], [220, 6], [300, 28], [420, 62], [495, 84], [575, 102], [835, 138]];
/** Donde rompe el agua al caer: metros desde el golpe y lado. */
export const CAE = { m: 450, x: 72 };
/** Donde se hunde la cola. */
export const HUNDE = { m: 555, x: 98 };
/** Donde resopla la primera vez que asoma, y con la nave a cuántos metros del golpe. */
export const SOPLO = { m: -522, x: -76, en: -790 };
/** Donde rompe el hielo al salir. */
export const NACE = { m: -42, x: -62 };
const cuando = (m: number) => { let x = -400; while (x + curva(GANA, x) < m) x++; return x; };
/** Metros de nave desde el golpe en que asoma, y en que la cola le pega al hielo al hundirse. */
export const SALE = cuando(NACE.m - 14), COLA = cuando(CAE.m + LARGO + 97);
/** Metros de nave desde el golpe en que el morro toca el agua. */
export const TOCA = (() => { let x = 0; while (x + curva(GANA, x) < CAE.m) x++; return x; })();

const ANCHO: Tabla = [[0, 2.5], [0.03, 8], [0.1, 14], [0.2, 19], [0.32, 22], [0.45, 21], [0.6, 16], [0.75, 9.5], [0.88, 4.8], [1, 2]], LOMO: Tabla = [[0, 1], [0.03, 4], [0.1, 8], [0.2, 13], [0.32, 17.5], [0.45, 18], [0.6, 14.5], [0.75, 9.5], [0.88, 5.5], [1, 2]], PANZA: Tabla = [[0, 3], [0.03, 8.5], [0.1, 16], [0.2, 21], [0.32, 22], [0.45, 19], [0.6, 13], [0.75, 8], [0.88, 5], [1, 2]];
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function geometria() {
  const p: number[] = [], c: number[] = [], uv: number[] = [], si: number[] = [], sw: number[] = [], I: number[] = [], r = mulberry(77);
  // aC: panza (1), percebe (1), junta de la boca u ojo (1)
  const v = (x: number, y: number, z: number, panza: number, perc = 0, negro = 0, vuelta = Math.atan2(x, y)) => { p.push(x, y, z); c.push(panza, perc, negro); uv.push(vuelta * 14, z); const k = Math.max(0, Math.min(HUESOS - 1.001, z / PASO)), i = Math.floor(k); si.push(i, i + 1, 0, 0); sw.push(1 - (k - i), k - i, 0, 0); return p.length / 3 - 1; };
  const tela = (F: number[][]) => { for (let j = 1; j < F.length; j++) for (let k = 1; k < F[j]!.length; k++) { const A = F[j - 1]!, B = F[j]!; I.push(A[k - 1]!, A[k]!, B[k]!, A[k - 1]!, B[k]!, B[k - 1]!); } };
  const piel = (u: number, a: number, saca = 0): P3 => { const s = Math.sin(a), k = Math.cos(a), w = curva(ANCHO, u), h = k > 0 ? curva(LOMO, u) : curva(PANZA, u); // a = 0, arriba
    const surco = sm(-0.05, -0.35, k) * sm(0.02, 0.07, u) * sm(0.56, 0.44, u), boca = Math.exp(-(((k + 0.12 - u * 1.1) / 0.035) ** 2)) * sm(0.24, 0.19, u), quilla = Math.pow(Math.max(0, k), 14) * sm(0.62, 0.8, u) * 1.6;
    const q = 1 + (-Math.pow(Math.abs(Math.cos(a * 9)), 4) * 0.1 * surco - boca * 0.07) + fbm(s * 2, u * 9, k * 2, 3) * 0.035; return v3(Math.sign(s) * Math.pow(Math.abs(s), 0.88) * w * q + s * saca, k * h * q + quilla + k * saca, u * LARGO); };
  { const F: number[][] = [], n = 108, m = 144; for (let i = 0; i <= n; i++) { const u = Math.pow(i / n, 1.12), fila: number[] = []; for (let j = 0; j <= m; j++) { const a = (j / m) * Math.PI * 2, k = Math.cos(a), P = piel(u, a), boca = Math.exp(-(((k + 0.12 - u * 1.1) / 0.03) ** 2)) * sm(0.24, 0.19, u); fila.push(v(P.x, P.y, P.z, sm(0.12, -0.24, k + fbm(u * 12, k * 3, 1, 2) * 0.25) * sm(0.92, 0.66, u), 0, Math.max(boca, Math.pow(Math.abs(Math.cos(a * 9)), 4) * 0.9 * sm(-0.05, -0.35, k) * sm(0.02, 0.07, u) * sm(0.56, 0.44, u)), a)); } F.push(fila); } tela(F); }
  // aletas: un eje, su cuerda y su grueso; el borde de ataque, con bultos
  const aleta = (eje: (t: number) => P3, cuerda: (t: number) => number, grueso: number, n: number, bulto: number, panza: number, vuelta = 0) => { const F: number[][] = []; for (let i = 0; i <= n; i++) { const t = i / n, E = eje(t), L = cuerda(t), fila: number[] = []; for (let j = 0; j <= 16; j++) { const a = (j / 16) * Math.PI * 2, q = Math.cos(a), dz = (0.15 - q * 0.5) * L - (q > 0.6 ? Math.max(0, Math.sin(t * 31)) * bulto * (q - 0.6) * 2.5 : 0), dy = Math.sin(a) * grueso * (1 - t * 0.8) * (0.55 + 0.45 * q), g = vuelta * sm(0, 0.25, t), z = E.z + 0.35 * L + dz * Math.cos(g) - dy * Math.sin(g), y = E.y + dy * Math.cos(g) + dz * Math.sin(g); fila.push(v(E.x, y, z, Math.sin(a) < 0 ? panza : 0.12)); } F.push(fila); } tela(F); };
  for (const d of [-1, 1]) {
    aleta((t) => v3(d * (14 + t * 42 - t * t * 5), -6 - t * 4 - t * t * 15, 58 + t * t * 34), (t) => 21 * Math.pow(1 - t, 0.45) * (0.72 + 0.42 * Math.sin(t * 2.7)) + 0.4, 2.8, 40, 2.4, 1, 0.95);
    aleta((t) => v3(d * t * 37, 0.4 + Math.sin(t * 2.6) * 2.4, 203 + t * t * 19 + t * 3), (t) => (19 - 6 * t) * Math.pow(1 - t, 0.6) + 0.3, 1.9, 26, 0.5, 0.75);
    // el ojo, con su párpado
    const O = piel(0.185, d * 1.62); for (const [R, neg, sale] of [[1.9, 0.35, -0.5], [1.05, 1, 0.75]] as const) { const F: number[][] = []; for (let i = 0; i <= 8; i++) { const fila: number[] = []; for (let j = 0; j <= 12; j++) { const a = (i / 8) * Math.PI, b = (j / 12) * Math.PI * 2; fila.push(v(O.x + d * (sale + Math.cos(a) * R * 0.75), O.y + Math.sin(a) * Math.cos(b) * R * 0.7, O.z + Math.sin(a) * Math.sin(b) * R * 1.2, 0, 0, neg)); } F.push(fila); } tela(F); }
  }
  { const F: number[][] = []; for (let i = 0; i <= 8; i++) { const t = i / 8, fila: number[] = []; for (let j = 0; j <= 10; j++) { const a = (j / 10) * Math.PI * 2; fila.push(v(Math.sin(a) * 1.7 * (1 - t), curva(LOMO, 0.64) - 1.5 + t * 7, 128 + t * 9 + (0.5 + Math.cos(a) * 0.5) * 15 * (1 - t * 0.9), 0)); } F.push(fila); } tela(F); }
  // tubérculos de la cabeza y percebes en corros: cabeza, garganta y borde de las aletas
  const bulto = (O: P3, N: P3, R: number, h: number, lados: number, perc: number) => { const X = v3(0.3, 0.2, 1).cross(N).normalize(), Y = N.clone().cross(X), F: number[][] = []; for (const [k, y] of perc ? [[1, -0.2], [0.72, 0.75], [0.5, 1], [0.34, 0.6]] as const : [[1, -0.2], [0.8, 0.5], [0.4, 0.92], [0, 1]] as const) F.push(Array.from({ length: lados + 1 }, (_, j) => { const a = (j / lados) * Math.PI * 2, q = O.clone().addScaledVector(X, Math.cos(a) * R * k).addScaledVector(Y, Math.sin(a) * R * k).addScaledVector(N, h * y); return v(q.x, q.y, q.z, 0, perc && y > 0.6 && k < 0.4 ? 0.2 : perc); })); tela(F); };
  const enPiel = (u: number, a: number) => { const O = piel(u, a), A = piel(u, a + 0.05).sub(O), B = piel(u + 0.01, a).sub(O), N = B.cross(A).normalize(); if (N.x * Math.sin(a) + N.y * Math.cos(a) < 0) N.negate(); return [O, N] as const; };
  for (const d of [-1, 1]) for (let f = 0; f < 3; f++) for (let i = 0; i < 9; i++) { const [O, N] = enPiel(0.03 + i * 0.016, d * (0.25 + f * 0.42 + r() * 0.1)); bulto(O, N, 0.9 + r() * 0.5, 0.9, 8, 0); }
  for (let g = 0; g < 26; g++) { const u0 = 0.03 + r() * r() * 0.5, a0 = (r() < 0.75 ? Math.PI + (r() - 0.5) * 3 : (r() - 0.5) * 2); for (let i = 0, n = 7 + r() * 15; i < n; i++) { const e = Math.sqrt(r()), b = r() * 6.28, [O, N] = enPiel(Math.max(0.01, u0 + Math.cos(b) * e * 0.018), a0 + Math.sin(b) * e * 0.2); const R = 0.35 + r() * 0.65 * (1.2 - e); bulto(O, N, R, R * 1.1, 7, 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(p.slice(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(I); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(v3(), 1e6); return g;
}
const uAgua = shared(new THREE.Vector2(0, 0)); // cuánto lleva corriendo el agua por la piel
let mat: THREE.MeshStandardNodeMaterial | null = null;
function material() {
  if (mat) return mat; const m = (mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide })); m.name = 'piel de ballena'; m.fog = false;
  const R: V = varying(attribute('aR', 'vec3')), C: V = varying(attribute('aC', 'vec3')), U: V = varying(attribute('uv', 'vec2'));
  const n1: V = mx_noise_float(R.mul(0.11)).toVar(), n2: V = mx_noise_float(R.mul(vec3(0.9, 0.9, 0.55))).toVar(), n3: V = mx_noise_float(R.mul(3.1)).toVar(), hilos: V = mx_noise_float(vec3(R.x.mul(0.8), R.y.mul(0.13).add(uAgua.x.mul(1.4)), R.z.mul(0.8))).toVar();
  const raya = (e: V, a: number, lim: number): V => smoothstep(a, 0, abs(mx_noise_float(e))).mul(smoothstep(lim, lim + 0.15, mx_noise_float(R.mul(0.07).add(lim * 40)))), cicatriz: V = raya(R.mul(vec3(0.5, 0.35, 0.06)), 0.018, 0.02).add(raya(R.mul(vec3(0.1, 0.16, 0.42)).add(9), 0.014, 0.1)).min(1).toVar();
  const lomo = mix(vec3(0.012, 0.017, 0.022), vec3(0.04, 0.05, 0.058), smoothstep(-0.35, 0.5, n1.add(n2.mul(0.35)))), panza = mix(vec3(0.42, 0.46, 0.47), vec3(0.86, 0.87, 0.82), smoothstep(-0.4, 0.4, n1.add(n2.mul(0.5)))), mancha = smoothstep(-0.25, 0.45, n1.add(n2.mul(0.25))).mul(0.6);
  const col: V = mix(mix(mix(lomo, panza, clamp(C.x.sub(mancha.mul(C.x)), 0, 1)), vec3(0.6, 0.62, 0.6), cicatriz.mul(0.6)), mix(vec3(0.42, 0.4, 0.34), vec3(0.78, 0.76, 0.68), n3.add(0.5)), C.y).mul(C.z.mul(0.9).oneMinus()).toVar(), mojado = smoothstep(0.05, 0.4, hilos), corre: V = smoothstep(0.18, 0.5, mx_noise_float(vec3(R.z.mul(1.15), R.y.mul(0.1).add(uAgua.x.mul(1.9)), R.x.mul(0.25)))).mul(smoothstep(-0.25, 0.3, n1.add(0.12))).toVar();
  m.colorNode = mix(col, vec3(0.8, 0.9, 0.95), corre.mul(0.5)); m.roughnessNode = clamp(mix(float(0.42).add(n2.mul(0.16)), float(0.12), mojado).add(C.y.mul(0.5)), 0.08, 1); m.metalnessNode = float(0); m.normalNode = normalHielo(vec2(n2.mul(0.09).add(n3.mul(0.07)).add(hilos.mul(0.16)), n1.mul(0.08).add(n3.mul(0.07)).add(cicatriz.mul(0.25))), U);
  const v: V = normalize(positionWorld.sub(cameraPosition)).toVar(), roza: V = abs(dot(normalWorld, v)).oneMinus().toVar(), canto = pow(roza, 3), abajo = smoothstep(0.2, -0.9, normalWorld.y); // por debajo la alumbra el hielo
  m.emissiveNode = col.mul(uZen.mul(0.22).add(uFogCol.mul(0.14)).add(vec3(0.2, 0.32, 0.36).mul(abajo))).add(uFogSun.mul(canto).mul(0.85)).add(uFogCol.mul(roza.mul(roza)).mul(0.16)).add(uFogCol.mul(corre).mul(0.22)).add(uFogCol.mul(mojado).mul(canto).mul(0.4));
  m.outputNode = Fn(() => { const d: V = positionWorld.sub(cameraPosition), l = length(d), sn = max(dot(normalize(d), uSun), 0); return vec4(mix(output.rgb, mix(uFogCol, uFogSun, pow(sn, 5).mul(0.8)), exp(l.mul(uFogD).mul(0.2).negate()).oneMinus().mul(0.95)), 1); })(); return m;
}
/** Sitio de la calzada en un metro y un lado, a plomo. */
export type Suelo = (m: number, x: number, out: P3) => P3;
export class Ballena {
  readonly malla: THREE.SkinnedMesh; private H: THREE.Bone[] = []; private at: number; private suelo: Suelo; private a = v3(); private b = v3(); private c = v3(); private X = v3(); private Y = v3(); private Z = v3();
  constructor(at: number, suelo: Suelo) {
    this.at = at; this.suelo = suelo; for (let i = 0; i < HUESOS; i++) { const h = new THREE.Bone(); h.matrixAutoUpdate = false; h.matrixWorldAutoUpdate = false; this.H.push(h); }
    const m = (this.malla = new THREE.SkinnedMesh(geometria(), material())); m.name = 'ballena'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = false; m.userData.lejos = true;
    m.bind(new THREE.Skeleton(this.H, this.H.map((_, i) => new THREE.Matrix4().makeTranslation(0, 0, -i * PASO))), new THREE.Matrix4()); this.mueve(at, 0); m.visible = false;
  }
  private punto(u: number, D: number, x: number, out: P3) { this.suelo(this.at + u, curva(LADO, u), out); out.y += curva(SUBE, u) + Math.sin(D * 0.027 - x * 0.03) * 5 * (D / LARGO) + 56 * sm(120, LARGO, D) * sm(600, 710, u + D) * sm(850, 775, u + D); return out; }
  /** Metro de la nave. */
  mueve(s: number, seg: number) {
    const x = s - this.at; this.malla.visible = x > -870 && x < 490; if (!this.malla.visible) return; uAgua.value.x = seg % 1000; const morro = x + curva(GANA, x);
    for (let i = 0; i < HUESOS; i++) { const D = i * PASO, u = morro - D, giro = sm(110, 460, u) * 1.15 - sm(50, -90, u) * 0.6; this.punto(u, D, x, this.a); this.punto(u + 6, D - 6, x, this.b); this.punto(u - 6, D + 6, x, this.c);
      this.Z.copy(this.c).sub(this.b).normalize(); this.X.set(0, 1, 0).cross(this.Z).normalize(); this.Y.copy(this.Z).cross(this.X); const k = Math.cos(giro), n = Math.sin(giro), h = this.H[i]!; this.b.copy(this.X).multiplyScalar(k).addScaledVector(this.Y, -n); this.c.copy(this.Y).multiplyScalar(k).addScaledVector(this.X, n); h.matrixWorld.makeBasis(this.b, this.c, this.Z).setPosition(this.a); }

  }
  /** De dónde cuelga el agua: `D` metros por detrás del morro, lado `d`, con la nave a `x` del golpe. Devuelve el metro de pista, contado también desde el golpe. */
  flanco(D: number, d: number, x: number, out: P3) { const k = Math.min(HUESOS - 1.001, D / PASO), i = Math.floor(k), u = D / LARGO; out.set(d * curva(ANCHO, u) * 0.86, -curva(PANZA, u) * 0.5, 0); this.c.copy(out).applyMatrix4(this.H[i + 1]!.matrixWorld); out.applyMatrix4(this.H[i]!.matrixWorld).lerp(this.c, k - i); return x + curva(GANA, x) - D; }
  /** Lo mismo, por la quilla: de ahí nacen juntas las dos cortinas. */
  quilla(D: number, x: number, out: P3) { const k = Math.min(HUESOS - 1.001, D / PASO), i = Math.floor(k); out.set(0, -curva(PANZA, D / LARGO) * 0.9, 0); this.c.copy(out).applyMatrix4(this.H[i + 1]!.matrixWorld); out.applyMatrix4(this.H[i]!.matrixWorld).lerp(this.c, k - i); return x + curva(GANA, x) - D; }
  /** Un punto de la panza de donde chorrea: `u`, a lo largo; `d`, lado. */
  gotea(u: number, d: number, out: P3) { const h = this.H[Math.min(HUESOS - 1, Math.round((u * LARGO) / PASO))]!; return out.set(d * curva(ANCHO, u) * 0.8, -curva(PANZA, u) * 0.55, 0).applyMatrix4(h.matrixWorld); }
  tira() { this.malla.geometry.dispose(); this.malla.skeleton.dispose(); }
}
