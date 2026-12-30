// Tubos de lava: la cueva, sus luces y el hundimiento. Todo es a oscuras menos lo que alumbran los faros, las balizas que se encienden al acercarse, la base que se apaga delante de la nave y el sol que entra por los agujeros del techo.
// La roca y la obra se alumbran en su propio sombreador (faros, luces cocidas en los vértices con su hora de encenderse, y columnas de sol): no hay más luz de escena que un foco, para la pista. Todo sale del metro de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from '../render/caida.ts';
import type { Presta, Propio, Sitio, Vivo } from '../render/propio.ts';
import type { Block } from '../sim/types.ts';
import { blockOffset } from '../sim/sim.ts';
import { fbm, mulberry, ridge } from '../render/geo.ts';
import { shared, sharedArray } from '../render/shared.ts';
import { foco } from '../render/luces.ts';
import { SLOTS } from '../render/materials.ts';
import { estrellas, tierra } from '../render/mundos/luna.ts';
type V = any; type P3 = THREE.Vector3; type C3 = readonly [number, number, number];
const { Fn, abs, attribute, cameraPosition, cameraViewMatrix, dot, exp, float, fract, int, length, max, mix, mx_noise_float, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, time, varying, vec2, vec3, vec4 } = TSL as any;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (v: number) => Math.max(0, Math.min(1, v)), sm = (a: number, b: number, v: number) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
/** El sol entra casi a plomo, un poco de lado: las columnas se ven inclinadas. */
const SOL = v3(0.3, 0.9, -0.22).normalize();
/** Metros antes en que se enciende una baliza y en que se apaga un tramo de la base. */
const ANTES = 330, APAGA = 300;

export const sitio: Sitio = {
  sin: ['vistas', 'siembra', 'mega'],
  look: { sun: [SOL.x, SOL.y, SOL.z], sunCol: 0xfff4e4, sunI: 3, skyGain: 0.004, envGain: 0.5, zenith: 0x000002, fog: 0x050507, fogSun: 0x0a0a0c, fogD: 0.0002, key: 0.12, line: 0xcfe8ff, accent: 0xffb040, acts: [
    { at: 0, sunI: 13 }, { at: 0.048, sunI: 12 }, { at: 0.075, sunI: 1.6 }, { at: 0.56, sunI: 1.4 }, { at: 0.6, sunI: 6.5 }, { at: 0.75, sunI: 6 }, { at: 0.79, sunI: 1.5 }, { at: 0.94, sunI: 2 }, { at: 0.974, sunI: 14 }, { at: 1, sunI: 15 }] },
};

/** Cuánta luz ha entrado ya en la sala del hundimiento. */
const uAbre = shared(0), uSala = shared(new THREE.Vector2()), uDeslumbra = shared(0), uS = shared(0), uNave = shared(new THREE.Vector3()), uRumbo = shared(new THREE.Vector3(0, 0, -1));
/** Los cuatro agujeros del techo que quedan más cerca por delante: centro y radio (0, cerrado). */
const uHoyo = sharedArray([0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)), 'vec4');

/** Forma de la cueva en un metro: ancho a cada lado, alto y hondo desde la pista; cuánto es obra y cuánto cielo abierto tiene. */
type Corte = [s: number, izq: number, der: number, alto: number, hondo: number, obra: number, cielo: number];
interface Hoyo { s: number; x: number; r: number; /** metro de la nave en que se rompe */ cae: number; p: P3 }
/** Malla de la cueva: `aD` = metro, oclusión, obra y cielo; `aL` = luz cocida; `aU` = metros a lo ancho de la pared. */
class Malla {
  p: number[] = []; n: number[] = []; d: number[] = []; l: number[] = []; i: number[] = []; u: number[] = [];
  v(p: P3, n: P3, d: [number, number, number, number], l: number[], u = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.d.push(...d); this.l.push(l[0]!, l[1]!, l[2]!); this.u.push(u); return this.p.length / 3 - 1; }
  mete(g: THREE.BufferGeometry, M: THREE.Matrix4, d: [number, number, number, number], l: (p: P3) => number[]) {
    const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position!, N = q.attributes.normal!, a = v3(), b = v3(), m = new THREE.Matrix3().getNormalMatrix(M); for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(M); b.fromBufferAttribute(N, i).applyMatrix3(m).normalize(); this.i.push(this.v(a, b, d, l(a), a.y)); } q.dispose(); g.dispose();
  }
  geo() { const g = new THREE.BufferGeometry(), at = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); at('position', this.p, 3); at('normal', this.n, 3); at('aD', this.d, 4); at('aL', this.l, 3); at('aU', this.u, 1); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

/** Lo que alumbra un punto: faros, balizas, base y sol. `D` y `L`, los atributos de la malla. */
const alumbra = (P: V, N: V, D: V, L: V): V => {
  const w = P.sub(uNave).toVar(), d = length(w).toVar(), r = w.div(max(d, 0.01)).toVar(), c = dot(r, uRumbo).toVar();
  const cono = smoothstep(0.62, 0.95, c).mul(0.6).add(smoothstep(0.955, 0.995, c)).toVar(), cae = float(1).div(d.mul(d).mul(0.00004).add(1)), nl = max(dot(N, r.negate()), 0).mul(0.82).add(0.18), faro = vec3(1, 0.95, 0.84).mul(cono.mul(cae).mul(nl).mul(8)).add(vec3(0.5, 0.75, 1).mul(exp(d.mul(-0.045)).mul(nl).mul(0.5)));
  // cada tramo de luces tiene su momento: las balizas se encienden al llegar; la base, se apaga
  const tramo = D.x.div(24).floor().mul(24).toVar(), on = smoothstep(ANTES, ANTES - 14, tramo.sub(uS)), off = smoothstep(APAGA, APAGA + 10, D.x.div(40).floor().mul(40).sub(uS)), luz = L.mul(mix(on, off, step(0.5, D.z)));
  let sol: V = float(0), bote: V = float(0); const roto = mx_noise_float(P.mul(0.11)).mul(7).toVar(), S = vec3(SOL.x, SOL.y, SOL.z);
  for (let i = 0; i < 4; i++) { const h: V = uHoyo.element(i), q = P.sub(h.xyz).toVar(), a = dot(q, S).toVar(), e = length(q.sub(S.mul(a))).toVar(); sol = sol.add(smoothstep(h.w.add(2), h.w.sub(5), e.add(roto)).mul(step(1, h.w)).mul(step(a, 12))); bote = bote.add(exp(e.div(h.w.mul(1.5).add(1)).negate()).mul(h.w).mul(0.011).mul(smoothstep(60, -40, a))); }
  const da = max(dot(N, S), 0);
  return faro.add(luz).add(vec3(1, 0.93, 0.82).mul(max(sol.min(1), D.w).mul(da).mul(7))).add(vec3(0.62, 0.7, 0.86).mul(bote.min(0.9).add(D.w.mul(0.14)))).add(vec3(0.034, 0.042, 0.06)).add(vec3(0.17, 0.165, 0.16).mul(uAbre));
};

class Tubos implements Vivo {
  t: Taller; q: Presta; r = mulberry(1307); H: Corte[]; hoyos: Hoyo[] = []; private o = new Float64Array(12); private alturas: Float32Array; private L: number; private luces: { s: number; p: P3; c: C3; r: number }[] = []; private faro!: THREE.SpotLight; private hojas: { b: Block; m: THREE.Object3D; p: P3; R: P3; U: P3 }[] = []; private antes = -1; private oscuro = 0; private abre: [number, number] = [0, 0]; private cielo = new THREE.Group(); private tierra!: THREE.Object3D; private tam = 1; private bases: { s: number; f: () => void }[] = [];
  constructor(t: Taller, q: Presta) {
    this.t = t; this.q = q; const lv = t.lv, S = (n: string) => lv.sections.find((e) => e.name === n)!.s; this.L = lv.length + 700;
    // altura que guía la cueva: la de la calzada, sin saltos bruscos
    { const n = Math.ceil((this.L + 300) / 10), a = new Float32Array(n).fill(NaN); for (const b of lv.blocks) if (b.role === 'floor' && !(b.trigger?.type === 'losa')) for (let i = Math.max(0, Math.ceil((b.s0 + 300) / 10)); i * 10 - 300 <= b.s1 && i < n; i++) { const y = b.y0 + (b.y1 - b.y0) * lim((i * 10 - 300 - b.s0) / (b.s1 - b.s0)); a[i] = Number.isNaN(a[i]!) ? y : Math.min(a[i]!, y); }
      let u = 0; for (let i = 0; i < n; i++) if (!Number.isNaN(a[i]!)) { for (let k = u + 1; k < i; k++) a[k] = Number.isNaN(a[u]!) ? a[i]! : a[u]! + ((a[i]! - a[u]!) * (k - u)) / (i - u); if (!u && Number.isNaN(a[0]!)) a.fill(a[i]!, 0, i); u = i; } a.fill(a[u]!, u); this.alturas = new Float32Array(n); for (let i = 0; i < n; i++) { let e = 0, w = 0; for (let k = -4; k <= 4; k++) { e += a[Math.max(0, Math.min(n - 1, i + k))]!; w++; } this.alturas[i] = e / w; } }
    this.abre = [S('El hundimiento'), S('La ese de luz')]; this.oscuro = S('Solo los faros') + 170; uSala.value.set(...this.abre); const A = S('Solo los faros'), C = S('Colmillos'), T = S('El tobogán'), B = S('Base Selene'), Z = S('Silencio'), U = S('El hundimiento'), E = S('La ese de luz'), P = S('Cinco puertas'), F = S('Salida');
    this.H = [[-300, 66, 74, 74, 20, 0, 1], [A - 190, 62, 70, 78, 30, 0, 1], [A - 110, 56, 60, 90, 60, 0, 0.6], [A - 40, 58, 58, 84, 50, 0, 0], [A + 180, 84, 78, 58, 34, 0, 0], [A + 520, 96, 100, 70, 60, 0, 0], [C - 110, 60, 60, 40, 26, 0, 0], [C + 50, 34, 34, 8.4, 12, 0, 0], [T - 70, 34, 34, 8.4, 12, 0, 0], [T + 60, 66, 66, 60, 24, 0, 0], [B - 170, 78, 78, 80, 34, 0, 0], [B - 40, 72, 72, 76, 30, 0, 0], [B - 20, 60, 60, 68, 24, 1, 0], [B + 330, 56, 56, 56, 30, 1, 0], [B + 700, 31, 31, 34, 12, 1, 0], [Z - 40, 31, 31, 34, 12, 1, 0], [Z - 25, 30, 30, 24, 16, 0, 0], [Z + 110, 90, 90, 60, 60, 0, 0], [U + 120, 230, 230, 150, 150, 0, 0], [U + 700, 250, 240, 170, 130, 0, 0], [E - 60, 200, 180, 150, 90, 0, 0], [E + 260, 130, 140, 110, 56, 0, 0], [P - 60, 90, 90, 80, 34, 0, 0], [P - 40, 60, 60, 66, 20, 1, 0], [P + 240, 34, 34, 42, 12, 1, 0], [P + 420, 31, 31, 34, 12, 1, 0], [F - 60, 31, 31, 34, 12, 1, 0], [F - 40, 40, 40, 30, 14, 0, 0], [F + 90, 70, 70, 60, 16, 0, 0.5], [F + 190, 240, 240, 60, 15, 0, 1], [F + 900, 700, 700, 70, 15, 0, 1]];
    for (const [s, x, r, cae] of [[A + 70, 6, 34, -1e5], [U + 190, 54, 34, U - 60], [U + 330, -62, 40, U + 60], [U + 500, 22, 58, U + 60], [U + 720, -78, 46, U + 400], [U + 900, 78, 50, U + 560], [U + 1090, -74, 46, U + 740], [E + 210, 60, 34, E - 150], [E + 430, -52, 40, E + 60]] as const) this.hoyos.push({ s, x, r, cae, p: this.techo(s, x) });
  }
  alt(s: number) { const u = Math.max(0, (s + 300) / 10), i = Math.min(this.alturas.length - 2, Math.floor(u)); return this.alturas[i]! + (this.alturas[i + 1]! - this.alturas[i]!) * Math.min(1, u - i); }
  /** Marco horizontal en un metro, a la altura de la pista. */
  en(s: number, x = 0, y = 0): THREE.Matrix4 { const o = this.o; this.t.env.cu.at(s, 0, this.alt(s), o as any, true); const F = v3(o[9], 0, o[11]).normalize(), R = v3(-F.z, 0, F.x); return new THREE.Matrix4().makeBasis(R, v3(0, 1, 0), F.negate()).setPosition(o[0]!, o[1]!, o[2]!).multiply(new THREE.Matrix4().makeTranslation(x, y, 0)); }
  corte(s: number): Corte { const H = this.H; let k = 0; while (k < H.length - 2 && H[k + 1]![0] <= s) k++; const a = H[k]!, b = H[k + 1]!, t = sm(a[0], b[0], s); return a.map((x, i) => x + (b[i]! - x) * t) as Corte; }
  techo(s: number, x: number) { const h = this.corte(s); return v3(x, h[3] * Math.sqrt(Math.max(0.05, 1 - (x / (x > 0 ? h[2] : h[1])) ** 2)), 0).applyMatrix4(this.en(s)); }
  luzEn(s: number, p: P3, cerca = this.luces.filter((l) => Math.abs(l.s - s) < 170)) { const c = [0, 0, 0]; for (const l of cerca) { const k = 1 / (1 + (p.distanceToSquared(l.p) / (l.r * l.r)) ** 1.3); if (k > 0.012) for (let i = 0; i < 3; i++) c[i]! += l.c[i]! * k; } return c; }
  mat<K extends THREE.Material>(k: string, f: () => K): K { const c = (this.t.env as any).mats.cache as Map<string, THREE.Material>; let m = c.get(k) as K | undefined; if (!m) { m = f(); m.name = k; c.set(k, m); } return m; }
  pon(o: THREE.Object3D, s0 = -1e6, s1 = 1e6) { o.castShadow = o.receiveShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); this.t.root.add(o); if (s0 > -1e6) this.t.vis.push({ m: o, s0, s1 }); return o; }

  // ---------- roca y obra
  private piel(cae: boolean) { return this.mat(cae ? 'w13l2|techo que cae' : 'w13l2|cueva', () => {
    // de una sola cara: si la cámara se mete en la roca del techo bajo, ve a través
    const m = new THREE.MeshBasicNodeMaterial(), mats = (this.t.env as any).mats, D: V = varying(attribute('aD', 'vec4')), L: V = varying(attribute('aL', 'vec3')), an: V = varying(attribute('aU', 'float')), n0: V = varying(attribute('normal', 'vec3')), P: V = positionWorld; m.fog = false;
    if (cae) { // cada pedazo cae a peso y girando desde que la nave pasa por su metro
      const C: V = attribute('aC', 'vec4'), t: V = max(uS.sub(C.w), 0).div(80).toVar(), g: V = t.mul(C.x.add(C.z).mul(0.37).sin().mul(0.7)), q: V = positionGeometry.sub(C.xyz).toVar(), c = g.cos(), s = g.sin(); m.positionNode = C.xyz.add(vec3(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)), q.z)).add(attribute('aV', 'vec3').mul(t.min(3))).sub(vec3(0, t.mul(t).mul(13), 0));
    }
    const roca = int(float(SLOTS.indexOf('basalt') + 0.5).toVar()), pos = cae ? { pos: varying(positionGeometry) } : {}, a: V = mats.tri(roca, { tile: float(17).toVar(), ...pos }), b: V = mats.tri(roca, { tile: float(83).toVar(), ...pos });
    // la normal de la textura viene en el espacio de la cámara
    const mundo = (n: V): V => vec4(n, 0).mul(cameraViewMatrix).xyz, cara: V = normalize(n0).toVar(), dir = cameraPosition.sub(P), lado: V = dot(cara, dir).lessThan(0).select(float(-1), float(1)), base: V = cara.mul(lado).toVar(), obra = step(0.5, D.z).toVar(), nt: V = mundo(a.nrm).add(mundo(b.nrm)).mul(0.5).toVar(), N: V = normalize(base.mul(0.9).add(nt.sub(cara.mul(dot(nt, cara))).mul(mix(float(1.5), float(0.25), obra)))).toVar();
    // coladas viejas: repisas a lo largo del tubo y costra rojiza en lo alto
    const lej: V = length(dir).toVar(), veta: V = mx_noise_float(vec3(D.x.mul(0.006), an.mul(0.16), 3)).toVar(), raya = smoothstep(0.1, 0.0, abs(fract(an.mul(0.075).add(veta.mul(0.5))).sub(0.5))).mul(0.55), piedra: V = mix(vec3(0.15, 0.135, 0.13), vec3(0.4, 0.35, 0.31), smoothstep(-0.4, 0.5, veta.add(a.col.g.sub(0.3)))).mul(a.col.g.mul(1.7).add(0.3)).mul(b.col.g.mul(1.3).add(0.5)).mul(raya.oneMinus());
    // obra: planchas claras, cuadernas cada diez metros y una franja ámbar a media altura
    const linea = (x: V, paso: number, g: number): V => smoothstep(lej.mul(0.0012).add(g), float(g * 0.3), abs(fract(x.div(paso)).sub(0.5)).oneMinus().sub(0.5).mul(paso)), costilla = smoothstep(0.7, 0.62, abs(fract(D.x.div(10)).sub(0.5)).mul(10).sub(4.3).negate().add(0.62)).toVar(), junta = max(linea(D.x, 5, 0.07), linea(an, 4, 0.07)).toVar(), franja = smoothstep(0.55, 0.4, abs(abs(an).sub(15))).toVar(), sucio = mx_noise_float(vec3(D.x.mul(0.12), an.mul(0.05), 7)).mul(0.3).add(0.8);
    const chapa: V = mix(mix(vec3(0.3, 0.31, 0.33), vec3(0.13, 0.14, 0.16), costilla), vec3(0.75, 0.36, 0.05), franja.mul(costilla.oneMinus())).mul(sucio).mul(junta.mul(0.6).oneMinus()), col: V = mix(piedra, chapa, obra).mul(D.y.mul(0.8).add(0.2)).toVar();
    // tiras de luz de la base, a tramos de cuarenta metros
    const viva = smoothstep(APAGA, APAGA + 10, D.x.div(40).floor().mul(40).sub(uS)), tira = smoothstep(0.42, 0.3, abs(abs(an).sub(24))).mul(step(0.12, fract(D.x.div(10)))).mul(obra).mul(viva).mul(cae ? 0 : 1);
    // lava viva muy al fondo de la sala grande: da la hondura y recorta la pista
    const sala = smoothstep(uSala.x.add(20), uSala.x.add(200), D.x).mul(smoothstep(uSala.y.add(60), uSala.y.sub(120), D.x)).mul(step(0.1, D.z)).mul(obra.oneMinus()).mul(cae ? 0 : 1).toVar(), hondo = abs(an).toVar(), rio = smoothstep(70, 25, hondo.add(mx_noise_float(vec3(D.x.mul(0.02), an.mul(0.02), 11)).mul(34))), costra = abs(mx_noise_float(vec3(D.x.mul(0.05), an.mul(0.06), time.mul(0.04)))).toVar(), fina = abs(mx_noise_float(vec3(D.x.mul(0.17), an.mul(0.19), 5))), lava: V = vec3(2.7, 0.5, 0.045).mul(smoothstep(0.17, 0.0, costra).mul(0.8).add(smoothstep(0.1, 0.0, fina).mul(0.35))).add(vec3(0.16, 0.022, 0.004)).mul(rio).add(vec3(0.42, 0.11, 0.025).mul(exp(hondo.mul(-0.012))).mul(col.add(0.05)).mul(5)).mul(sala);
    const c: V = col.mul(alumbra(P, N, D, L)).add(lava).add(vec3(0.75, 0.92, 1).mul(tira.mul(3.4))).toVar(), polvo = exp(lej.mul(-0.0011)).oneMinus().mul(D.w.oneMinus());
    m.colorNode = mix(c, vec3(0.022, 0.025, 0.032).add(vec3(0.1, 0.094, 0.085).mul(uAbre)).add(vec3(0.16, 0.042, 0.01).mul(exp(hondo.mul(-0.012))).mul(sala)), polvo.mul(0.7)); return m;
  }); }
  private cueva() {
    const NA = 84, ds = 12, s0 = -280, fin = this.L - 20, tramo = 50, NS = Math.ceil((fin - s0) / ds), filas: { p: P3[]; u: number[]; h: Corte; s: number; l: number[][]; ao: number[] }[] = [];
    for (let j = 0; j <= NS; j++) { const s = s0 + (j / NS) * (fin - s0), M = this.en(s), h = this.corte(s), cerca = this.luces.filter((l) => Math.abs(l.s - s) < 170), F = { p: [] as P3[], u: [] as number[], h, s, l: [] as number[][], ao: [] as number[] };
      for (let i = 0; i <= NA; i++) { const a = (i / NA) * TAU - Math.PI / 2, c = Math.cos(a), n = Math.sin(a), rx = c > 0 ? h[2] : h[1], ry = n > 0 ? h[3] : h[4], k = h[5] > 0.5 ? 0.6 : 0.82, X = Math.sign(c) * Math.abs(c) ** k * rx, Y = Math.sign(n) * Math.abs(n) ** k * ry, w = s * 0.012, g = fbm(w + c * 0.9, n * 1.4 + 3, c * 1.2 + 7, 4), e = ridge(w * 2.4 + c * 2, n * 3.3, c * 2.6 + 2, 4), gordo = sm(36, 130, Math.min(rx, ry + 30)), f = h[5] > 0.5 ? 1 : 1 + gordo * (0.4 * Math.max(-0.35, g) + 0.17 * (0.5 - e)) + (1 - gordo) * (0.1 * Math.max(0, g) + 0.05 * e), p = v3(X * f, Y * (n > 0 && ry < 14 ? 1 + 0.35 * Math.max(0, g) : f), 0).applyMatrix4(M); F.p.push(p); F.u.push((Math.abs(a + Math.PI / 2 > Math.PI ? a - TAU + Math.PI / 2 : a + Math.PI / 2) / Math.PI) * (rx + ry) * 0.8); F.l.push(this.luzEn(s, p, cerca)); F.ao.push(h[5] > 0.5 ? 1 : lim(1.15 - e * 0.9)); } filas.push(F); }
    const abierto = (j: number, i: number) => { const F = filas[j]!, n = Math.sin(((i + 0.5) / NA) * TAU - Math.PI / 2); if (n < 0.2) return false; const p = F.p[i]!.clone().add(filas[j + 1]!.p[i + 1]!).multiplyScalar(0.5); if (F.h[6] > 0.55 && n > (F.s > 3000 ? 0.32 : 0.8)) return true; for (const q of this.hoyos) { const m = v3().subVectors(p, q.p); m.addScaledVector(SOL, -m.dot(SOL)); if (m.length() < q.r) return true; } return false; }, m = this.piel(false);
    for (let a = 0; a < NS; a += tramo) { const G = new Malla(), z = Math.min(NS, a + tramo), n = v3(), e1 = v3(), e2 = v3();
      for (let j = a; j <= z; j++) { const F = filas[j]!, A = filas[Math.max(0, j - 1)]!, B = filas[Math.min(NS, j + 1)]!; for (let i = 0; i <= NA; i++) { e1.subVectors(B.p[i]!, A.p[i]!); e2.subVectors(F.p[i === NA ? 1 : i + 1]!, F.p[i === 0 ? NA - 1 : i - 1]!); n.crossVectors(e2, e1).normalize(); G.v(F.p[i]!, n, [F.s, F.ao[i]!, F.h[5] > 0.5 ? 1 : 0.2, F.h[6]], F.l[i]!, F.u[i]!); } }
      for (let j = a; j < z; j++) for (let i = 0; i < NA; i++) { if (abierto(j, i)) continue; const p = (j - a) * (NA + 1) + i, q = p + NA + 1; G.i.push(p, p + 1, q, p + 1, q + 1, q); }
      const o = new THREE.Mesh(G.geo(), m); o.name = 'cueva'; this.pon(o, filas[a]!.s - 500, filas[z]!.s + 60); }
  }
  /** Columnas del tramo bajo: del suelo al techo, más anchas en los extremos. Y colmillos en las cuevas altas. */
  private colmillos() {
    const G = new Malla(), giro = (R: (t: number) => number, y0: number, y1: number, k: number) => { const pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(Math.max(0.05, R(i / 12)), y0 + ((y1 - y0) * i) / 12)), g = new THREE.LatheGeometry(pts, 12), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + 0.35 * fbm(x * 0.3 + k, y * 0.25, z * 0.3, 3); p.setXYZ(i, x * f, y, z * f); } g.computeVertexNormals(); return g; };
    // pedazos de techo caídos en los peraltes
    for (const b of this.t.lv.blocks) if (b.role === 'rock' && b.propio && b.th < 10) { const s = (b.s0 + b.s1) / 2, w = b.x1 - b.x0, n = Math.round(w / 6), o = this.o; for (let i = 0; i < n; i++) { const x = b.x0 + (w * (i + 0.5)) / n; this.t.env.cu.at(s, x, b.y0 - b.th * 0.52, o as any, true); const g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position!; for (let k = 0; k < P.count; k++) { const f = 1 + 0.4 * fbm(P.getX(k) + i * 5 + s, P.getY(k), P.getZ(k), 3); P.setXYZ(k, P.getX(k) * f, P.getY(k) * f, P.getZ(k) * f); } g.computeVertexNormals();
      const M = new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!).multiply(new THREE.Matrix4().makeScale((w / n) * 0.62, b.th * 0.56, 3.8)); G.mete(g, M, [s, 1, 0, 0], () => [0.16, 0.12, 0.08]); } }
    for (const b of this.t.lv.blocks) if (b.role === 'rock' && b.propio && b.th > 10) { const s = (b.s0 + b.s1) / 2, w = (b.x1 - b.x0) / 2; const n = Math.max(1, Math.round(w / 2.6)), r = w / n; for (let i = 0; i < n; i++) { const x = b.x0 + r * (2 * i + 1), M = this.en(s, x); M.elements[13] = this.en(s).elements[13]! + (b.y0 - 9 - this.alt(s)); G.mete(giro((t) => r * (0.95 + 2.2 * Math.abs(t - 0.42) ** 2.2 * 2), -2, 14, i + s), M, [s, 0.95, 0, 0], (p) => this.luzEn(s, p).map((c) => c * 1.6)); } }
    for (let s = 640; s < this.L - 900; s += 17 + this.r() * 26) { const h = this.corte(s); if (h[5] > 0.02 || h[6] > 0.02 || h[3] < 30) continue; const d = this.r() < 0.5 ? -1 : 1, x = d * (0.25 + 0.62 * this.r()) * (d > 0 ? h[2] : h[1]), top = h[3] * Math.sqrt(1 - (x / (d > 0 ? h[2] : h[1])) ** 2), l = Math.min(top - 14, 10 + this.r() * top * 0.55); if (l < 6 || this.hoyos.some((q) => Math.abs(q.s - s) < q.r + 30)) continue; G.mete(giro((t) => l * 0.14 * t ** 1.4 + 0.2, top - l, top + 8, s), this.en(s, x), [s, 0.9, 0, 0], (p) => this.luzEn(s, p)); }
    this.pon(new THREE.Mesh(G.geo(), this.piel(false))).name = 'colmillos';
  }
  /** Pedazos del techo: tapan cada agujero hasta que la nave llega a su metro. */
  private pedazos() {
    const G = new Malla(), C: number[] = [], A: number[] = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), n = v3(0, 1, 0), X = v3(1, 0, 0).cross(SOL).normalize(), Y = v3().crossVectors(SOL, X); void n;
    for (const h of this.hoyos) if (h.cae > -1e4) for (let k = 0, N = Math.round(h.r * 0.42); k < N; k++) { const a = k * 2.4, d = Math.sqrt((k + 0.5) / N) * h.r, R = h.r * (0.24 + this.r() * 0.17), p = h.p.clone().addScaledVector(X, Math.cos(a) * d).addScaledVector(Y, Math.sin(a) * d), g = new THREE.DodecahedronGeometry(1, 0), P = g.attributes.position!; for (let i = 0; i < P.count; i++) { const f = 1 + 0.45 * fbm(P.getX(i) * 0.7 + k * 3, P.getY(i) * 0.7, P.getZ(i) * 0.7 + h.s, 2); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f); } g.computeVertexNormals(); q.setFromAxisAngle(v3(this.r() - 0.5, this.r() - 0.5, this.r() - 0.5).normalize(), this.r() * 3); M.compose(p, q, v3(R * (0.8 + this.r() * 0.5), R * 0.62, R)); const a0 = G.p.length / 3, cae = h.cae + d * 0.9 + this.r() * 20; G.mete(g, M, [h.s, 0.9, 0, 0], () => [0, 0, 0]);
      // al caer se abre hacia su lado: ninguno tapa la calzada
      const E = this.en(h.s), lx = p.clone().applyMatrix4(E.clone().invert()).x, lado = lx < 0 ? -1 : 1, V = v3().setFromMatrixColumn(E, 0).multiplyScalar((lado * Math.max(0, 30 + R * 1.3 - Math.abs(lx))) / 2.4); for (let i = a0; i < G.p.length / 3; i++) { C.push(p.x, p.y, p.z, cae); A.push(V.x, 0, V.z); } }
    const g = G.geo(); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aV', new THREE.Float32BufferAttribute(A, 3)); const o = new THREE.Mesh(g, this.piel(true)); o.name = 'techo que cae'; o.frustumCulled = false; this.pon(o, this.hoyos[1]!.s - 700, this.hoyos[8]!.s + 80);
  }

  // ---------- luces que se ven
  /** Tubos y puntos de luz: `aK` = color y clase (0 baliza, 1 base, 2 siempre), `aE` = metro. */
  private luminoso(L: { g: THREE.BufferGeometry; M: THREE.Matrix4; c: C3; k: number; s: number }[], nombre: string) {
    const P: number[] = [], K: number[] = [], E: number[] = [], a = v3(); for (const l of L) { const q = l.g.index ? l.g.toNonIndexed() : l.g, p = q.attributes.position!; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).applyMatrix4(l.M); P.push(a.x, a.y, a.z); K.push(...l.c, l.k); E.push(l.s); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 1)); g.computeBoundingSphere();
    const m = this.mat('w13l2|balizas', () => { const q = new THREE.MeshBasicNodeMaterial(), k: V = varying(attribute('aK', 'vec4')), e: V = varying(attribute('aE', 'float')), d = e.sub(uS).toVar(), on = smoothstep(ANTES, ANTES - 10, d).mul(step(0.35, fract(d.mul(0.11))).max(smoothstep(ANTES - 20, ANTES - 34, d))), off = smoothstep(APAGA, APAGA + 10, d); q.fog = false; q.colorNode = k.xyz.mul(mix(mix(on, off, step(0.5, k.w)), float(1), step(1.5, k.w)).mul(0.985).add(0.015)); return q; });
    const o = new THREE.Mesh(g, m); o.name = nombre; o.frustumCulled = false; this.pon(o);
  }
  private balizas() {
    const L: Parameters<Tubos['luminoso']>[0] = [], lv = this.t.lv, FRIO: C3 = [2.2, 4.2, 5.6], AMBAR: C3 = [6, 2.5, 0.35], caja = (w: number, h: number, l: number) => new THREE.BoxGeometry(w, h, l), suelo = lv.blocks.filter((b) => b.role === 'floor' && !b.trigger && !b.motion && b.crater === undefined && b.s1 - b.s0 > 25), A = lv.sections[1]!.s - 60, F = lv.sections.at(-1)!.s + 120;
    const M = (b: Block, s: number, x: number, y = 0) => { const o = this.o; this.t.env.cu.at(s, x, b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / (b.s1 - b.s0) + y, o as any, true); return new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); };
    for (const b of suelo) { if (b.s1 < A || b.s0 > F) continue; const sigue = lv.blocks.some((q) => q.role === 'floor' && q !== b && Math.abs(q.s0 - b.s1) < 1 && q.x0 <= b.x0 + 4 && q.x1 >= b.x1 - 4), viene = lv.blocks.some((q) => q.role === 'floor' && q !== b && Math.abs(q.s1 - b.s0) < 1 && q.x0 <= b.x0 + 4 && q.x1 >= b.x1 - 4);
      for (let s = b.s0 + 6; s < b.s1 - 2; s += 24) for (const x of [b.x0 - 0.5, b.x1 + 0.5]) { L.push({ g: caja(0.3, 0.75, 0.5), M: M(b, s, x, 0.8), c: FRIO, k: 0, s }); this.luces.push({ s, p: v3().setFromMatrixPosition(M(b, s, x, 1)), c: [0.16, 0.3, 0.42], r: 26 }); }
      const w = b.x1 - b.x0, m = (b.x0 + b.x1) / 2; if (!sigue) { L.push({ g: caja(w - 0.6, 0.14, 0.9), M: M(b, b.s1 - 0.7, m, 0.1), c: AMBAR, k: 0, s: b.s1 }); for (const x of [b.x0 - 0.4, b.x1 + 0.4]) L.push({ g: caja(0.35, 3, 0.35), M: M(b, b.s1 - 0.6, x, 1.5), c: AMBAR, k: 0, s: b.s1 }); this.luces.push({ s: b.s1, p: v3().setFromMatrixPosition(M(b, b.s1, m, 1)), c: [0.4, 0.17, 0.03], r: 16 }); } if (!viene) { L.push({ g: caja(w - 0.6, 0.5, 0.3), M: M(b, b.s0 - 0.2, m, -0.2), c: FRIO, k: 0, s: b.s0 }); } }
    for (const b of lv.blocks) if (b.role === 'rock' && b.propio && b.th < 10) for (let i = 0; i < 4; i++) { const x = b.x0 + 1.5 + ((b.x1 - b.x0 - 3) * i) / 3, o = this.o; this.t.env.cu.at(b.s0 - 0.4, x, b.y0 - b.th * 0.3, o as any, true); L.push({ g: caja(0.7, 1.9, 0.5), M: new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!), c: AMBAR, k: 0, s: b.s0 }); }
    // la cinta de luz del borde de los peraltes
    for (const c of lv.crateres ?? []) for (let s = c.s0 + 20; s < c.s1 - 8; s += 24) for (const d of [-1, 1]) { const y = c.y + c.H * sm(0, c.ent, s - c.s0) * (c.sal ? sm(0, c.sal, c.s1 - s) : 1), o = this.o; this.t.env.cu.at(s, c.cx + d * (c.W + 1.6), y + 0.8, o as any, true); const m = new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); L.push({ g: caja(0.35, 0.8, 1.2), M: m, c: FRIO, k: 0, s }); this.luces.push({ s, p: v3().setFromMatrixPosition(m), c: [0.16, 0.3, 0.42], r: 30 }); }
    // focos de la base, cocidos en la pared
    for (const [a, z] of [['Base Selene', 'Silencio'], ['Cinco puertas', 'Salida']] as const) { const s0 = lv.sections.find((e) => e.name === a)!.s - 10, s1 = lv.sections.find((e) => e.name === z)!.s - 50; for (let s = s0; s < s1; s += 20) { const h = this.corte(s); this.luces.push({ s, p: v3(0, h[3] * 0.8, 0).applyMatrix4(this.en(s)), c: [0.1, 0.14, 0.19], r: h[2] * 0.8 }); } }
    this.luminoso(L, 'balizas');
  }

  // ---------- compuertas
  private compuertas() {
    const G = new Malla(), L: Parameters<Tubos['luminoso']>[0] = [], lv = this.t.lv, por = new Map<number, Block[]>(), VERDE: C3 = [0.5, 6, 2], ROJO: C3 = [6, 0.45, 0.2]; for (const b of lv.blocks) if (b.role === 'wall' && b.propio) por.set(b.s0, [...(por.get(b.s0) ?? []), b]);
    const cara = (g: Malla, w: number, h: number, p: number, M: THREE.Matrix4, s: number, ao = 1) => g.mete(new THREE.BoxGeometry(w, h, p), M, [s, ao, 0, 0], (q) => this.luzEn(s, q).map((c) => c + 0.05)), mat = this.piel(false), mh = this.hojaMat();
    for (const [s0, B] of por) { const s = s0 + 3, base = this.en(s), piso = Math.min(...B.map((b) => b.y0 - b.th)) - (B.length === 1 && B[0]!.th > 9 && B[0]!.th < 11 ? 3.4 : 0), h = this.corte(s), T = (x: number, y: number) => base.clone().multiply(new THREE.Matrix4().makeTranslation(x, y + piso - this.alt(s), 0));
      for (const d of [-1, 1]) cara(G, 12, h[3] + 10, 9, T(d * 25, h[3] / 2), s); cara(G, 62, h[3] - 10, 9, T(0, 13.6 + (h[3] - 10) / 2), s); L.push({ g: new THREE.BoxGeometry(37, 0.35, 0.4), M: T(0, 13.9).multiply(new THREE.Matrix4().makeTranslation(0, 0, 4.7)), c: ROJO, k: 2, s });
      // por dónde se pasa: en verde, encima del hueco y en el suelo
      let x0 = -15, x1 = 15, y = 13.1; for (const b of B) { if (b.th < 5) { y = 3.6; } else if (b.th < 11) y = 2.9; else if (b.x0 < -14 && b.x1 < 14) x0 = Math.max(x0, b.x1); else if (b.x1 > 14) x1 = Math.min(x1, b.x0); } const w = x1 - x0 - 0.8, m = (x0 + x1) / 2; if (y > 13) { L.push({ g: new THREE.BoxGeometry(w, 0.9, 0.5), M: T(m, y).multiply(new THREE.Matrix4().makeTranslation(0, 0, 4.8)), c: VERDE, k: 2, s }); for (const x of [x0 + 0.3, x1 - 0.3]) L.push({ g: new THREE.BoxGeometry(0.3, 0.12, 60), M: T(x, 0.15).multiply(new THREE.Matrix4().makeTranslation(0, 0, 34)), c: VERDE, k: 0, s }); }
      for (const b of B) { const g = new Malla(), W = b.x1 - b.x0, H = b.th; g.mete(new THREE.BoxGeometry(W, H, 6), new THREE.Matrix4(), [s, 1, H < 5 ? 1 : H < 11 ? 2 : b.x0 > -14 ? 3 : 4, 0], () => [0.05, 0.05, 0.05]); const o = new THREE.Mesh(g.geo(), mh), q = this.o; o.name = 'compuerta'; this.pon(o, s - 700, s + 30); this.t.env.cu.at(s, 0, 0, q as any, true); const M = this.en(s); o.matrix.copy(M); this.hojas.push({ b, m: o, p: v3().setFromMatrixPosition(T((b.x0 + b.x1) / 2, b.y0 - H / 2 - piso)), R: v3().setFromMatrixColumn(M, 0), U: v3(0, 1, 0) }); } }
    const o = new THREE.Mesh(G.geo(), mat); o.name = 'marcos'; o.frustumCulled = false; this.pon(o); this.luminoso(L, 'señales');
  }
  /** Hoja de compuerta: chapa con franjas de aviso y el canto por donde se pasa, en verde. `aD.z`: qué canto (1 arriba, 2 abajo, 3 izquierda, 4 derecha). */
  private hojaMat() { return this.mat('w13l2|compuerta', () => {
    const m = new THREE.MeshBasicNodeMaterial(), D: V = varying(attribute('aD', 'vec4')), L: V = varying(attribute('aL', 'vec3')), q: V = varying(positionGeometry), N: V = normalize(varying(((TSL as any).modelWorldMatrix.mul(vec4(attribute('normal', 'vec3'), 0))).xyz)), P: V = positionWorld; m.fog = false;
    const diag = smoothstep(0.46, 0.5, abs(fract(q.x.add(q.y).div(5)).sub(0.5)).mul(2)), placa = smoothstep(0.08, 0.03, abs(fract(q.x.div(3)).sub(0.5)).mul(3)).max(smoothstep(0.08, 0.03, abs(fract(q.y.div(3)).sub(0.5)).mul(3))), rasca = mx_noise_float(P.mul(0.5)).mul(0.25).add(0.85), col: V = mix(vec3(0.62, 0.3, 0.03), vec3(0.03, 0.03, 0.035), diag).mul(placa.mul(0.5).oneMinus()).mul(rasca);
    m.colorNode = col.mul(alumbra(P, N, vec4(D.x, 1, 0, 0), L).add(vec3(0.16, 0.15, 0.14))); return m; }); }

  // ---------- columnas de sol
  private columnas() {
    const P: number[] = [], K: number[] = [], N: number[] = [], I: number[] = [], X = v3(1, 0, 0).cross(SOL).normalize(), Y = v3().crossVectors(SOL, X), NA = 26, LARGO = 330; const p = v3(), n = v3();
    for (const h of this.hoyos) for (const f of [1, 0.62]) { const a0 = P.length / 3; for (let j = 0; j < 2; j++) for (let i = 0; i <= NA; i++) { const a = (i / NA) * TAU; n.copy(X).multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); p.copy(h.p).addScaledVector(n, h.r * f * (1 + 0.12 * Math.sin(a * 3 + h.s))).addScaledVector(SOL, j ? -LARGO : 14); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); K.push(j, h.cae, h.r, h.s); } for (let i = 0; i < NA; i++) { const a = a0 + i, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); g.computeBoundingSphere();
    const m = this.mat('w13l2|columnas', () => { const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), k: V = varying(attribute('aK', 'vec4')), nn: V = normalize(varying(attribute('normal', 'vec3'))), w: V = positionWorld, dir = cameraPosition.sub(w), l = length(dir).toVar(), S = vec3(SOL.x, SOL.y, SOL.z), e = dir.div(l).toVar(), pe = normalize(e.sub(S.mul(dot(e, S)))), cara = pow(abs(dot(nn, pe)), 3.2), abre = smoothstep(0, 130, uS.sub(k.y)); q.fog = false; q.forceSinglePass = true;
      const humo = mx_noise_float(w.mul(vec3(0.022, 0.009, 0.022)).add(vec3(0, time.mul(0.05), 0))).mul(0.9).add(0.7).max(0.12), sube = pow(k.x.oneMinus(), 0.8); q.colorNode = vec3(1, 0.93, 0.8).mul(cara.mul(abre).mul(humo).mul(sube).mul(smoothstep(10, 160, l)).mul(0.3)); return q; });
    const o = new THREE.Mesh(g, m); o.name = 'columnas de sol'; o.frustumCulled = false; o.renderOrder = 6; this.pon(o);
    // el polvo que flota dentro
    const Q: number[] = [], E: number[] = [], J: number[] = []; for (const h of this.hoyos) for (let i = 0; i < 260; i++) { const a = this.r() * TAU, d = Math.sqrt(this.r()) * h.r * 0.95; p.copy(h.p).addScaledVector(X, Math.cos(a) * d).addScaledVector(Y, Math.sin(a) * d).addScaledVector(SOL, -this.r() * 240); const b = Q.length / 3, z = 0.1 + this.r() ** 3 * 0.42; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Q.push(p.x, p.y, p.z); E.push(u!, v!, z, h.cae); } J.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); gp.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4)); gp.setIndex(J);
    const mp = this.mat('w13l2|polvo', () => { const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), e: V = attribute('aE', 'vec4'), ve: V = varying(e), c: V = positionGeometry.add(vec3(sin(time.mul(0.21).add(positionGeometry.y)), sin(time.mul(0.17).add(positionGeometry.x)), sin(time.mul(0.19).add(positionGeometry.z))).mul(1.6)), v: V = (TSL as any).modelViewMatrix.mul(vec4(c, 1)); q.fog = false; q.vertexNode = (TSL as any).cameraProjectionMatrix.mul(v.add(vec4(e.xy.mul(e.z), 0, 0))); q.colorNode = vec3(1, 0.94, 0.82).mul(smoothstep(1, 0.1, length(vec2(ve.x, ve.y))).mul(smoothstep(20, 150, uS.sub(ve.w))).mul(1.1)); return q; });
    const op = new THREE.Mesh(gp, mp); op.name = 'polvo al sol'; op.frustumCulled = false; op.renderOrder = 7; this.pon(op);
  }

  /** Nube que suelta cada trozo de techo al desprenderse: crece y se va en tres segundos. */
  private nubes() {
    const Q: number[] = [], E: number[] = [], J: number[] = []; for (const h of this.hoyos) if (h.cae > -1e4) for (let i = 0; i < 16; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.5) / 16) * h.r * 0.9, b = Q.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Q.push(h.p.x + Math.cos(a) * d, h.p.y - 4, h.p.z + Math.sin(a) * d); E.push(u!, v!, h.r * (0.3 + this.r() * 0.25), h.cae + d * 0.9); } J.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4)); g.setIndex(J);
    const m = this.mat('w13l2|nubes', () => { const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), e: V = attribute('aE', 'vec4'), ve: V = varying(e), t: V = uS.sub(e.w).div(80), T: V = uS.sub(ve.w).div(80), v: V = (TSL as any).modelViewMatrix.mul(vec4(positionGeometry.sub(vec3(0, max(t, 0).mul(max(t, 0)).mul(5), 0)), 1)); q.fog = false; q.vertexNode = (TSL as any).cameraProjectionMatrix.mul(v.add(vec4(e.xy.mul(e.z).mul(max(t, 0).mul(0.6).add(0.5)), 0, 0))); const r: V = length(vec2(ve.x, ve.y)), n: V = mx_noise_float(vec3(ve.x.mul(2.2), ve.y.mul(2.2), ve.w.add(T))).mul(0.5).add(0.6); q.colorNode = vec3(0.52, 0.47, 0.41).mul(n); q.opacityNode = smoothstep(1, 0.15, r).mul(n).mul(smoothstep(0, 0.25, T)).mul(smoothstep(3, 0.8, T)).mul(0.5); return q; });
    const o = new THREE.Mesh(g, m); o.name = 'polvareda'; o.frustumCulled = false; o.renderOrder = 5; this.pon(o);
  }
  /** Al salir, el sol ciega medio segundo. */
  private deslumbre() {
    const m = this.mat('w13l2|deslumbre', () => { const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }); q.fog = false; q.vertexNode = vec4(positionGeometry.xy, 0.5, 1); q.colorNode = vec3(1, 0.96, 0.88).mul(uDeslumbra); return q; }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.name = 'deslumbre'; o.frustumCulled = false; o.renderOrder = 50; const F = this.t.lv.sections.at(-1)!.s; this.pon(o, F - 60, F + 260);
  }

  monta() {
    this.balizas(); this.compuertas(); this.cueva(); this.colmillos(); this.pedazos(); this.columnas(); this.nubes(); this.deslumbre();
    const T = tierra(v3(Math.sin(0.2) * Math.cos(0.3), Math.sin(0.3), -Math.cos(0.2) * Math.cos(0.3)), 0.25, 0.32, v3(0.84, 0.25, 0.4).normalize()), d = v3(Math.sin(0.2) * Math.cos(0.3), Math.sin(0.3), -Math.cos(0.2) * Math.cos(0.3)), E = estrellas(); T.o.position.copy(d).multiplyScalar(T.D); T.o.lookAt(0, 0, 0); this.tierra = T.o; this.tam = T.o.scale.x; this.cielo.add(T.o, E); this.cielo.name = 'cielo'; this.t.root.add(this.cielo);
    this.faro = foco(0xfff0d8, 26, 460, 0.36, 0.7, 0); this.faro.castShadow = false; this.t.root.add(this.faro, this.faro.target); return this;
  }
  mueve = (s: number, _seg: number, cam: P3) => {
    const st = this.q.estado(), o = this.o, cu = this.t.env.cu, lv = this.t.lv, x = st?.x ?? 0, y = st?.y ?? this.alt(s); uS.value = s; uAbre.value = sm(this.abre[0], this.abre[0] + 420, s) * (1 - sm(this.abre[1] + 250, this.abre[1] + 560, s)); this.cielo.position.copy(cam); const F = lv.sections.at(-1)!.s, fin = s > F - 1200; this.cielo.visible = s < this.oscuro || (s > this.abre[0] - 80 && s < this.abre[1] + 520) || s > F - 420; /* en lo cerrado no hay cielo, ni por una rendija */ uDeslumbra.value = 0.5 * sm(F + 35, F + 60, s) * (1 - sm(F + 60, F + 105, s)); this.cielo.rotation.y = fin ? 0.41 : 0; this.tierra.scale.setScalar(this.tam * (fin ? 1.5 : 1));
    cu.at(s, x, y, o as any, true); uNave.value.set(o[0]! + o[6]! * 1.6, o[1]! + o[7]! * 1.6, o[2]! + o[8]! * 1.6); this.faro.position.set(o[0]! + o[6]! * 15 - o[9]! * 8, o[1]! + o[7]! * 15 - o[10]! * 8, o[2]! + o[8]! * 15 - o[11]! * 8);
    // los faros miran a donde va la pista, no de frente: en las curvas se adelantan
    cu.at(s + 120, x * 0.6, y, o as any); this.faro.target.position.set(o[0]!, o[1]!, o[2]!); this.faro.target.updateMatrixWorld(); uRumbo.value.set(o[0]!, o[1]! + 6, o[2]!).sub(uNave.value).normalize();
    let k = 0; for (const h of this.hoyos) { if (h.s < s - 160 || k > 3) continue; (uHoyo.array[k++] as THREE.Vector4).set(h.p.x, h.p.y, h.p.z, h.r * sm(20, 130, s - h.cae)); } while (k < 4) (uHoyo.array[k++] as THREE.Vector4).set(0, 0, 0, 0);
    if (st) for (const h of this.hojas) { if (!h.m.visible) continue; const f = blockOffset(lv, st, h.b); h.m.matrix.setPosition(h.p.x + h.R.x * f.x, h.p.y + f.y, h.p.z + h.R.z * f.x); h.m.matrixWorldNeedsUpdate = true; }
    if (this.antes >= 0 && s > this.antes && s - this.antes < 40) for (const h of this.hoyos) if (this.antes < h.cae + 10 && s >= h.cae + 10) { this.q.suena('collapse', lim((h.x + 80) / 160) * 2 - 1, 90); this.q.tiembla(0.5); } this.antes = s;
  };
  tira = () => { this.faro.intensity = 0; };
}
const monta: Propio = (t, q) => new Tubos(t, q).monta();
export default monta;
