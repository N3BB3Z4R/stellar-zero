// Mundo 8: la presa. Un muro de más de un kilómetro de alto: la calzada sale por su coronación, se descuelga y baja en zigzag por delante de la cara.
// Todo se coloca leyendo la curva del nivel: si cambia el trazado, el muro, los chorros y la riada van detrás. El agua es sombreador; por fotograma solo viaja un número, el metro de la nave.
import type { Trozos } from './trozos.ts'; import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { fbm } from './geo.ts';
import { beam, box, prep, v3, type Part } from './mega.ts';
import { Montes, pielMonte, pielPino } from './montes.ts';
import { Cauce, Riada } from './riada.ts';
import { shared } from './shared.ts';
import { uTarde } from './hitosPresa.ts';
const { Fn, abs, attribute, cameraPosition, cameraViewMatrix, dot, exp, float, floor, fract, length, max, mix, mx_noise_float, normalize, normalView, positionGeometry, positionView, positionViewDirection, positionWorld, pow, sin, smoothstep, step, time, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number };
/** Modelos propios (tools/blender/presa.py). */
export const PIEZAS_PRESA = ['pre_pila', 'pre_tubo', 'pre_senal', 'pre_guarda', 'pre_losa', 'pre_caseta', 'pre_pasarela', 'pre_compuerta'];
/** Metro por el que va la nave: abre los chorros del reventón y empuja la riada. */
const uNave = shared(0), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const clase = (g: THREE.BufferGeometry, a: Record<string, [number[], number]>) => { for (const k in a) g.setAttribute(k, new THREE.Float32BufferAttribute(a[k]![0], a[k]![1])); return g; };
/** Ruido barato de dos dimensiones. */
const n2: V = Fn(([p]: V) => { const i = floor(p), f = fract(p), w = f.mul(f).mul(f.mul(-2).add(3)), h = (o: V): V => { const q = i.add(o), a: V = fract(vec3(q.x, q.y, q.x).mul(0.1031)).toVar(); a.addAssign(dot(a, a.yzx.add(33.33))); return fract(a.x.add(a.y).mul(a.z)); }; return mix(mix(h(vec2(0, 0)), h(vec2(1, 0)), w.x), mix(h(vec2(0, 1)), h(vec2(1, 1)), w.x), w.y); }).setLayout({ name: 'ruidoPresa', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });
const azar = (n: V): V => fract(sin(n.mul(12.9898)).mul(43758.5453));

/** Un punto del muro en planta: dónde está la cara, hacia dónde mira, cuánto mide de largo hasta aquí y a qué altura acaba por arriba. */
interface Pie { p: P3; n: P3; u: number; top: number; s: number; via: number; off: number }
const SEP = 100, TALUD = 0.05, HONDO = 1420;

class Presa {
  v: Taller; pies: Pie[] = []; crest = 0; L: number; s1: number; s2: number;
  constructor(v: Taller) {
    this.v = v; this.L = v.lv.length; const sec = (r: RegExp, f: number) => v.lv.sections.find((q) => r.test(q.name))?.s ?? this.L * f; this.s1 = sec(/rampa/i, 0.085); this.s2 = sec(/revent/i, 0.685);
  }
  *monta(): Trozos {
    const { v } = this; yield; this.traza(); yield* this.muro(); yield* this.coronacion(); yield; this.embalse(); yield* this.montes(); yield* this.chorros(); yield; this.rio = new Riada(v, this.cauce, (x, z) => this.tierra.alto(x, z), (k, f) => this.mat(k, f)); yield* this.rio.monta();
  }
  /** Eje del muro: bajo la calzada en la coronación, apartado a la izquierda en La rampa y, desde la primera horquilla, recto: la pista da la vuelta y él sigue. */
  private traza() {
    const { v, L, s1 } = this, R: { p: P3; y: number }[] = [], ds = 10, a0 = -190, sH = v.lv.sections.find((q) => /horquilla/i.test(q.name))?.s ?? L * 0.16, n = Math.round((sH + 2100 - a0) / ds), o = v3(); this.crest = v.hy(0) - 0;
    for (let i = 0; i <= n; i++) { const s = a0 + i * ds; if (s <= sH) { o.setFromMatrixPosition(v.marco(s)); R.push({ p: o.clone(), y: o.y }); } else { const a = R.at(-1)!, d = a.p.clone().sub(R.at(-2)!.p).setY(0).setLength(ds); R.push({ p: a.p.clone().add(d), y: a.y }); } } this.crest = R[-a0 / ds]!.y;
    let S = R.map((q) => q.p.clone()); for (let k = 0; k < 3; k++) { const w = 22; S = S.map((_, i) => { const c = v3(); let m = 0; for (let j = -w; j <= w; j++) { const q = S[Math.max(0, Math.min(n, i + j))]!; c.add(q); m++; } return c.multiplyScalar(1 / m); }); }
    const E = R.map((q, i) => q.p.clone().lerp(S[i]!, sm(s1 - 60, s1 + 320, a0 + i * ds)).setY(q.y));
    // una muestra cada 12 m de planta: las roscas alisadas se quedan en un punto y no cuentan
    let Q: { p: P3; s: number; y: number }[] = []; E.forEach((p, i) => { const q = Q.at(-1), s = a0 + i * ds; if (!q || Math.hypot(p.x - q.p.x, p.z - q.p.z) > 12) Q.push({ p: p.clone(), s, y: p.y }); });
    const d0 = Q[0]!.p.clone().sub(Q[3]!.p).setY(0).normalize(); for (let k = 0; k < 120; k++) Q.unshift({ p: Q[0]!.p.clone().addScaledVector(d0, 16), s: a0, y: Q[0]!.y }); // antes de la salida sigue recto hacia atrás
    for (let k = 0; k < 2; k++) { const w = 9; Q = Q.map((q, i) => { if (q.s < s1 + 200) return q; const c = v3(); for (let j = -w; j <= w; j++) c.add(Q[Math.max(0, Math.min(Q.length - 1, i + j))]!.p); return { ...q, p: c.multiplyScalar(1 / (2 * w + 1)) }; }); }
    let u = 0; Q.forEach((e, i) => {
      const w = e.s < s1 - 60 ? 3 : 8, a = Q[Math.max(0, i - w)]!.p, b = Q[Math.min(Q.length - 1, i + w)]!.p, t = v3(b.x - a.x, 0, b.z - a.z); if (t.length() < 3) return; t.normalize(); const der = v3(-t.z, 0, t.x), hondo = Math.max(0, this.crest - e.y), k = sm(s1 - 20, s1 + 380, e.s), off = 17 * (1 - k) - (SEP + TALUD * hondo) * k, bajo = Math.min(this.crest - 2, e.y - 4);
      const p = e.p.clone().setY(0).addScaledVector(der, off); if (this.pies.length) { const q = p.clone().sub(this.pies.at(-1)!.p); if (q.dot(t) < 4) return; u += q.length(); }
      this.pies.push({ p, n: der, u, top: bajo + (this.crest + 12 - bajo) * sm(32, 78, -off), s: e.s, via: e.y, off });
    });
  }
  /** Pie del muro a `u` metros de su arranque. */
  en(u: number): Pie { const L = this.pies; let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; L[m]!.u <= u ? (a = m) : (b = m); } const A = L[a]!, B = L[b]!, t = Math.max(0, Math.min(1, (u - A.u) / Math.max(0.01, B.u - A.u))), k = (x: number, y: number) => x + (y - x) * t; return { p: A.p.clone().lerp(B.p, t), n: A.n.clone().lerp(B.n, t).normalize(), u, top: k(A.top, B.top), s: k(A.s, B.s), via: k(A.via, B.via), off: k(A.off, B.off) }; }
  get largo() { return this.pies.at(-1)!.u; }
  /** Punto de la cara a `u` y a la altura `y`, separado `sal` metros hacia el vacío. */
  cara(q: Pie, y: number, sal = 0) { return q.p.clone().addScaledVector(q.n, sal + TALUD * Math.max(0, this.crest - y)).setY(y); }

  /** La cara: contrafuertes cada 90 m y galerías cada 75, para que la luz rasante tenga dónde agarrarse. */
  private *muro(): Trozos {
    const BAY: [number, number][] = [[0, 13], [12, 13], [16, 0], [40, 0], [64, 0], [86, 0]], NIV: [number, number][] = [[0, 4], [4, 4], [5.5, 0], [28, 0], [52, 0], [74.5, 0]], cols: [number, number][] = [], filas: [number, number][] = [];
    for (let b = 0; b * 90 < this.largo - 90; b++) for (const [x, k] of BAY) cols.push([b * 90 + x, k]); for (let b = 0; b * 75 < HONDO; b++) for (const [y, k] of NIV) filas.push([b * 75 + y, k]);
    const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], nf = filas.length;
    for (const [u, k] of cols) { yield; const q = this.en(u); filas.forEach(([d, g]) => { const y = Math.min(q.top, this.crest + 12 - d), corte = q.top < this.crest + 11 ? (fbm(u * 0.05, 3, 1, 3) * 10) : 0, yy = d === 0 ? Math.min(y, q.top) + Math.min(0, corte - 2) * (q.off < 0 ? 1 : 0) : y, p = this.cara(q, yy, Math.max(k, g) + (k && g ? 1.5 : 0) - 0); P.push(p.x, p.y, p.z); U.push(u, this.crest + 12 - yy); C.push(k ? 1 : g ? 0.95 : 0.8, g, 0, 1); }); }
    for (let c = 0; c < cols.length - 1; c++) for (let f = 0; f < nf - 1; f++) { const a = c * nf + f, b = a + nf; I.push(a, a + 1, b, b, a + 1, b + 1); }
    let g = clase(new THREE.BufferGeometry(), { position: [P, 3], uv: [U, 2], color: [C, 4] }); g.setIndex(I); yield; { const p = g.toNonIndexed(); g.dispose(); g = p; } yield; g.computeVertexNormals(); yield; this.malla(g, this.hormigon(), 'presa');
  }
  private malla(g: THREE.BufferGeometry, m: THREE.Material, n: string, o: { orden?: number; sombra?: boolean } = {}) { g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.name = n; q.receiveShadow = !!o.sombra; q.castShadow = false; if (o.orden) q.renderOrder = o.orden; q.matrixAutoUpdate = false; this.v.root.add(q); return q; }
  private mat<T extends THREE.Material>(k: string, f: () => T): T { const c = (this.v.env as any).mats.cache as Map<string, THREE.Material>, key = 'presa|' + k; let m = c.get(key) as T | undefined; if (!m) { m = f(); m.name = key; c.set(key, m); } return m; }

  /** Piezas ya en coordenadas del mundo: se pasan a las del centro del nivel, que es lo que espera `gigante`. */
  private planta(L: Pieza[], poda: boolean) { const C = new THREE.Matrix4().setPosition(v3().setFromMatrixPosition(this.v.marco(this.L / 2))), I = C.clone().invert(); for (const p of L) p.g.applyMatrix4(I); this.v.gigante(L, C, { poda, sombra: false }); }

  /** Hormigón con cien años de fugas: tongadas, juntas, cal, óxido, verdín, y el agua que rebosa y baja pegada a la pared. */
  private hormigon() {
    return this.mat('muro', () => {
      const m = new THREE.MeshStandardNodeMaterial(), mats = (this.v.env as any).mats, q: V = uv(), at: V = attribute('color', 'vec4'), lej: V = positionView.z.negate().toVar(), cerca: V = smoothstep(500, 90, lej).toVar(), medio: V = smoothstep(1500, 350, lej).toVar();
      const a: V = mats.tri('concrete', { tile: 34, bump: 1.6 }), b: V = mats.tri('concrete', { tile: 6, bump: 1 }), luz: V = dot(a.col, vec3(0.35, 0.5, 0.15)).mul(dot(b.col, vec3(0.35, 0.5, 0.15)).mul(1.8).add(0.35)).toVar();
      const junta = (x: V, paso: number, w: number): V => { const f: V = abs(fract(x.div(paso)).sub(0.5)).mul(2).oneMinus().mul(paso / 2).toVar(); return smoothstep(float(w).add(lej.mul(0.0012)), float(w * 0.3), f); };
      const pan: V = vec2(floor(q.x.div(18).add(0.5)), floor(q.y.div(7.5).add(0.5))).toVar(), id: V = azar(pan.x.add(pan.y.mul(57.3))).toVar(), jv: V = junta(q.x, 18, 0.45).toVar(), jh: V = junta(q.y, 7.5, 0.22).mul(0.6).toVar(), ju: V = max(jv, jh).mul(medio).toVar();
      const mac: V = n2(q.mul(vec2(0.013, 0.009))).toVar(), chorr: V = n2(vec2(q.x.mul(0.16), q.y.mul(0.011))).toVar(), fino: V = n2(vec2(q.x.mul(0.9), q.y.mul(0.035))).toVar();
      const bajo: V = fract(q.y.div(75)).toVar(), moho: V = smoothstep(0.45, 0.85, chorr.mul(0.6).add(mac.mul(0.6)).add(bajo.oneMinus().mul(0.22)).sub(0.05)).toVar(), cal: V = smoothstep(0.62, 0.86, n2(vec2(q.x.mul(0.21).add(40), q.y.mul(0.016)))).mul(smoothstep(0.9, 0.05, bajo)).mul(fino.mul(0.7).add(0.4)).toVar(), oxi: V = smoothstep(0.66, 0.9, n2(vec2(q.x.mul(0.3).add(90), q.y.mul(0.02)))).mul(smoothstep(0.8, 0.02, bajo)).toVar();
      const gr: V = abs(mx_noise_float(vec3(q.x.mul(0.022), q.y.mul(0.016), 5)).add(n2(q.mul(0.12)).sub(0.5).mul(0.22))).toVar(), grieta: V = smoothstep(lej.mul(0.000012).add(0.012), 0.002, gr).mul(step(0.42, mac)).toVar();
      let c: V = vec3(0.92, 0.83, 0.7).mul(luz).mul(id.mul(0.3).add(0.86)).mul(mac.mul(0.5).add(0.72)).mul(1.5); c = mix(c, c.mul(vec3(0.3, 0.34, 0.26)), moho.mul(0.85)); c = mix(c, vec3(0.62, 0.6, 0.53), cal.mul(0.6)); c = mix(c, vec3(0.3, 0.12, 0.045), oxi.mul(0.65)); c = c.mul(ju.mul(0.62).oneMinus()).mul(grieta.mul(0.85).oneMinus());
      { c = mix(c, vec3(0.2, 0.4, 0.84).mul(dot(c, vec3(0.35, 0.5, 0.15))).mul(0.7), uTarde.mul(0.9)); } // con la luz de la tarde, el muro queda en sombra azulada: separa la calzada del monte
      // el rebose: láminas anchas por zonas, que se deshilachan al bajar
      const zona: V = smoothstep(0.5, 0.68, n2(vec2(q.x.mul(0.017).add(7), 2.5))).toVar(), ca: V = n2(vec2(q.x.mul(0.35), q.y.mul(0.014).sub(time.mul(0.95)))).mul(0.6).add(n2(vec2(q.x.mul(1.3), q.y.mul(0.045).sub(time.mul(2.2)))).mul(0.4)).toVar(), agua: V = smoothstep(0.3, 0.72, ca.add(zona.sub(0.62)).add(n2(vec2(q.x.mul(0.06), 9)).sub(0.5).mul(0.5))).mul(zona).mul(smoothstep(-2, 9, q.y)).toVar(), moja: V = max(zona, moho.mul(0.6)).toVar();
      c = c.mul(zona.mul(0.45).oneMinus()); const col: V = mix(c, vec3(0.66, 0.78, 0.78), agua.mul(0.9)).toVar(); m.colorNode = col; m.normalNode = normalize(mix(a.nrm, b.nrm, 0.35)); m.roughnessNode = mix(mix(float(0.92), float(0.42), moja), float(0.5), agua); m.aoNode = at.r;
      // relleno: cielo por arriba, valle encendido por abajo y el agua dejando pasar el sol
      const nw: V = normalize(m.normalNode as V).transformDirection(cameraViewMatrix).toVar(), arr: V = nw.y.mul(0.5).add(0.5), sn: V = max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0);
      const vent: V = q.div(vec2(5, 75)).add(vec2(0, 0.0)).toVar(), hv: V = azar(floor(vent.x).add(floor(vent.y).mul(31.7))), foco: V = smoothstep(lej.mul(0.0018).add(0.9), 0.3, abs(fract(vent.x).sub(0.5)).mul(5)).mul(smoothstep(lej.mul(0.0018).add(1.1), 0.4, abs(fract(vent.y).mul(75).sub(9)))).mul(step(0.62, hv)).mul(at.g.lessThan(1));
      m.emissiveNode = col.mul(uZen.mul(arr.mul(1.5).add(0.5)).add(uFogCol.mul(0.22)).add(uFogSun.mul(arr.oneMinus().mul(0.18).add(0.05)))).mul(at.r).add(uFogSun.mul(agua).mul(pow(sn, 3).mul(0.4))).add(vec3(1, 0.56, 0.2).mul(foco).mul(7)); return m;
    });
  }

  /** Lo de arriba: el paseo de coronación, almenas, casetas, compuertas, banderas y grúas. Lo que da escala. */
  private *coronacion(): Trozos {
    const { v, crest } = this, r = () => v.R(), L: Pieza[] = [], put = (slot: string, g: THREE.BufferGeometry, tint = 0xb0a694, tile = 8, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel }), mk = (q: Pie, y: number, sal: number) => new THREE.Matrix4().makeBasis(v3(q.n.z, 0, -q.n.x), v3(0, 1, 0), q.n).setPosition(this.cara(q, y, sal)); // x a lo largo del muro (hacia atrás), z hacia el vacío
    const en = (M: THREE.Matrix4, f: () => void) => { const k = L.length; f(); for (const p of L.slice(k)) p.g.applyMatrix4(M); if (L.slice(k).some((p) => v.pisa(p.g, 5))) for (const p of L.splice(k)) p.g.dispose(); };
    // tapa de la coronación
    const P: number[] = []; for (let u = 0; u < this.largo - 40; u += 15) { const a = this.en(u), b = this.en(u + 15), f = (q: Pie, sal: number, y = q.top) => this.cara(q, y, sal), q = [f(a, 4), f(b, 4), f(b, -31), f(a, -31), f(a, -31, crest - 60), f(b, -31, crest - 60)]; for (const i of [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4]) P.push(q[i]!.x, q[i]!.y, q[i]!.z); }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); put('concrete', g, 0x8d857a, 14); }
    for (let u = 6, i = 0; u < this.largo - 60; u += 90, i++) { yield;
      const q = this.en(u), alto = q.top > crest + 9; if (!alto) { if (q.off > 5) en(mk(q, q.top, 9), () => { put('concrete', box(11, 16, 7, v3(0, -6, 0))); put('rust', box(12.5, 1, 8.5, v3(0, 2.2, 0)), 0x8a6a4a); for (const e of [-3, 3]) put('fuego', box(1.6, 1.4, 0.4, v3(e, -5, 3.7))); });
        en(mk(q, crest, 24), () => { // torres de compuerta por fuera del paseo: pasan pegadas y tapan medio cielo
          const h = 30 + r() * 26, t = [0xc05a30, 0x3f8f88, 0xc99a3a][i % 3]!; put('concrete', box(15, h + 160, 15, v3(0, h / 2 - 80, 0)), 0xa89c88, 9, 7); put('concrete', box(19, 3, 19, v3(0, h, 0)), 0x8d857a); put('metal_painted', box(12, 9, 12, v3(0, h + 6, 0)), t, 6); put('rust', box(14, 0.8, 14, v3(0, h + 11, 0)), 0x9a7050); for (let k = 0; k < 3; k++) { put('fuego', box(1.8, 2.2, 0.4, v3(-3.6 + k * 3.6, h + 6.5, -6.2))); put('fuego', box(0.4, 1.8, 1.2, v3(7.6, 8 + k * 9, 0))); }
          put('steel', beam(v3(4, h + 11, 0), v3(4, h + 38, 0), 0.6)); put('glow', box(1.5, 1.5, 1.5, v3(4, h + 38, 0))); put('fabric', box(6, 13, 0.25, v3(0, h - 9, -7.8)), i % 2 ? 0xc8482c : 0xd8a040, 5); put('rust', beam(v3(7.7, -100, 0), v3(7.7, h, 0), 1.4), 0xa8805c);
        });
        if (i % 2) en(mk(this.en(u + 30), crest, -62 - r() * 30), () => { // torre de toma, plantada en el embalse
          const h = 34 + r() * 22, tubo = (a: number, b: number, l: number, y: number) => new THREE.CylinderGeometry(a, b, l, 18).translate(0, y, 0); put('concrete', tubo(8, 9.5, h + 60, h / 2 - 30), 0xa89c88, 9, 6); put('concrete', tubo(11.5, 9, 4, h + 1), 0x8d857a); put('metal_painted', tubo(6.5, 7, 7, h + 6), 0x3f8f88, 6); put('rust', tubo(0.5, 9, 5, h + 12), 0x9a7050); for (let k = 0; k < 6; k++) { const a = k * 1.05; put('fuego', box(1.6, 2, 1.6, v3(Math.cos(a) * 6.4, h + 6, Math.sin(a) * 6.4))); } put('steel', beam(v3(0, h + 14, 0), v3(0, h + 32, 0), 0.5)); put('glow', box(1.4, 1.4, 1.4, v3(0, h + 32, 0)));
        });
        continue; }
      en(mk(q, q.top, -8), () => { // torre de compuerta, con su caseta y su visera
        const h = 26 + r() * 22; put('concrete', box(16, h, 20, v3(0, h / 2, 0)), 0xa89c88, 9, 6); put('concrete', box(20, 3, 25, v3(0, h, 0)), 0x8d857a); put('metal_painted', box(13, 9, 16, v3(0, h + 6, 0)), [0xc05a30, 0x3f8f88, 0xc99a3a][i % 3]!, 6); put('rust', box(15, 0.8, 19, v3(0, h + 11, 0)), 0x9a7050); for (let k = 0; k < 4; k++) put('fuego', box(1.7, 2, 0.4, v3(-5 + k * 3.3, h + 6.5, 8.2))); put('steel', beam(v3(5, h + 11, -4), v3(5, h + 34, -4), 0.7)); put('glow', box(1.6, 1.6, 1.6, v3(5, h + 34, -4)));
      });
      if (i % 3 === 1) en(mk(this.en(u + 44), q.top, -10), () => { // grúa vencida sobre el vacío
        const a = 0.5 + r() * 0.35, H = 62, z = (y: number) => y * Math.tan(a - 0.42), p = (y: number, x: number, d: number) => v3(x, y, z(y) + d); for (const [x, d] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]] as const) put('metal_painted', beam(p(-3, x, d), p(H, x, d), 0.9), 0xd8902c, 5); for (let y = 0; y < H - 5; y += 6) { put('metal_painted', beam(p(y, -2.6, 2.6), p(y + 6, 2.6, 2.6), 0.5), 0xc87c28, 5); put('metal_painted', beam(p(y, 2.6, -2.6), p(y + 6, 2.6, 2.6), 0.5), 0xc87c28, 5); }
        const c = p(H, 0, 0); put('rust', box(7, 6, 7, c)); const fin = c.clone().add(v3(8, 14, 78)); for (const x of [-1.8, 1.8]) put('metal_painted', beam(c.clone().add(v3(x, 0, 0)), fin.clone().add(v3(x, 0, 0)), 0.8), 0xd8902c, 5); put('metal_painted', beam(c.clone().add(v3(0, 4, 0)), fin, 0.7), 0xd8902c, 5); for (let k = 0; k < 11; k++) { const e = c.clone().lerp(fin, k / 11), g = c.clone().lerp(fin, (k + 1) / 11); put('metal_painted', beam(e.add(v3(-1.8, 0, 0)), g.add(v3(1.8, 0, 0)), 0.45), 0xc87c28, 5); }
        for (const x of [-1.2, 1.2]) put('steel', beam(fin.clone().add(v3(x, 0, 0)), fin.clone().add(v3(x * 0.6, -96, 0)), 0.35)); put('concrete', box(9, 5, 6, fin.clone().add(v3(0, -98, 0)), new THREE.Euler(0.3, 0.5, 0.2)), 0x9a8f80); put('glow', box(1.4, 1.4, 1.4, fin.clone().add(v3(0, 2, 0))));
      });
    }
    // tuberías forzadas que bajan por la cara y conductos a lo largo de las galerías
    for (let u = 60, i = 0; u < this.largo - 200; u += 180, i++) { yield; const q = this.en(u), y0 = Math.min(q.top - 14, crest - 40); for (const e of i % 2 ? [-7, 7] : [0]) { const a = this.en(u + e); put('rust', beam(this.cara(a, y0, 6), this.cara(a, y0 - 640, 6), 6), 0xa8805c, 10); for (let k = 0; k < 16; k++) put('concrete', box(10, 3, 10, this.cara(a, y0 - 20 - k * 40, 6)), 0x9a8f80); } }
    for (const d of [70, 146, 296, 446, 596, 746, 896]) for (let u = 0; u < this.largo - 60; u += 45) { yield; const a = this.en(u), b = this.en(u + 45); if (a.top < crest - d + 14 || b.top < crest - d + 14) continue; put(d % 4 ? 'rust' : 'metal_painted', beam(this.cara(a, crest - d, 16), this.cara(b, crest - d, 16), 2.4), d % 4 ? 0x9a6e4c : 0x3f8f88, 7); }
    yield; this.planta(L, true);
  }

  /** El embalse, al borde: verde azulado, con el viento peinándolo y el sol encima. */
  private embalse() {
    const P: number[] = [], U: number[] = [], I: number[] = [], X = [-9, -24, -60, -160, -420, -1100, -2600, -4200], n = Math.ceil(this.largo / 60); for (let i = 0; i <= n; i++) { const q = this.en(Math.min(this.largo - 1, i * 60)), lado = q.off > 0 ? 17 + 12 : 31; X.forEach((x) => { const p = q.p.clone().addScaledVector(q.n, -lado + x + 9); P.push(p.x, Math.min(this.crest - 1.1, q.top + (q.off > 0 ? 2.4 : -5)), p.z); U.push(-x, q.u); }); if (i) for (let k = 0; k < X.length - 1; k++) { const a = (i - 1) * X.length + k, b = a + X.length; I.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = clase(new THREE.BufferGeometry(), { position: [P, 3], uv: [U, 2], normal: [P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3] }); g.setIndex(I);
    this.malla(g, this.mat('embalse', () => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), w: V = positionWorld.xz, l: V = length(positionWorld.sub(cameraPosition)).toVar(), h = (p: V): V => n2(p.mul(0.05).add(time.mul(0.35))).mul(2.2).add(n2(p.mul(0.21).sub(vec2(time.mul(0.9), 0))).mul(0.55)), e = 0.7, h0: V = h(w).toVar(), k: V = smoothstep(1600, 60, l).mul(0.32).add(0.05); const nn: V = normalize(vec3(h0.sub(h(w.add(vec2(e, 0)))).mul(k), e, h0.sub(h(w.add(vec2(0, e)))).mul(k))).toVar(); m.normalNode = normalize((TSL as any).transformNormalToView(nn)); const esp: V = smoothstep(14, 0, uv().x).mul(n2(w.mul(0.6).add(time)).mul(0.8).add(0.3)); m.colorNode = mix(vec3(0.015, 0.075, 0.075), vec3(0.7, 0.78, 0.76), esp); m.roughnessNode = float(0.1); m.metalnessNode = float(0); m.emissiveNode = uZen.mul(0.35).add(uFogCol.mul(0.12)).mul(vec3(0.5, 1, 0.95)).mul(h0.mul(0.2).add(0.6)); return m; }), 'embalse');
  }

  /** Montes a los dos lados: la otra orilla del embalse y la ladera del valle, con la carretera vieja bajando en horquillas. */
  private *montes(): Trozos {
    const { v, crest } = this; this.cauce = new Cauce(v, this.s2); const eje: P3[] = []; for (let s = 0; s < this.L + 1300; s += 50) eje.push(v3().setFromMatrixPosition(v.marco(s))); yield; this.tierra = new Montes(eje, this.pies, crest, this.cauce);
    yield; this.malla(yield* this.tierra.malla(), this.mat('monte', () => pielMonte((v.env as any).mats)), 'montes'); yield; const pi = yield* this.tierra.pinos(5200); pi.material = this.mat('pino', pielPino); pi.name = 'pinos'; pi.castShadow = pi.receiveShadow = false; pi.frustumCulled = false; pi.matrixAutoUpdate = false; v.root.add(pi);
    for (let u = 200; u < this.largo; u += 330) { yield; const q = this.en(u); v.bruma(this.cara(q, crest - 900 - v.R() * 120, 260 + v.R() * 200), 1100, 330, 0.75); if (q.off < -40) v.bruma(this.cara(q, crest - 520 - v.R() * 90, 40), 420, 190, 0.5); }
    for (let s = this.s1 + 700; s < this.L; s += 520) { const p = v3().setFromMatrixPosition(v.marco(s)); v.bruma(p.add(v3(0, -330, 0)), 900, 200, 0.55); }
  }

  /** Aliviaderos: chorros que salen del muro en parábola, por debajo de la calzada o muy por encima. Los del reventón se abren al llegar la nave. */
  private *chorros(): Trozos {
    const { v, crest } = this, P: number[] = [], N: number[] = [], U: number[] = [], K: number[] = [], I: number[] = [], bocas: Pieza[] = [], G = 26, NS = 34, NA = 12;
    const chorro = (q: Pie, y: number, vel: number, r0: number, alto: number, abre: number, gira = 0) => {
      const a = this.cara(q, y, -2), d = q.n.clone().applyAxisAngle(v3(0, 1, 0), gira), T = Math.sqrt((2 * alto) / G) * 1.02, pts: P3[] = []; for (let i = 0; i <= NS; i++) { const t = (i / NS) * T; pts.push(a.clone().addScaledVector(d, vel * t * (1 - 0.12 * (t / T))).add(v3(0, -0.5 * G * t * t, 0))); }
      const p: number[] = [], nr: number[] = [], uw: number[] = [], k: number[] = [], ix: number[] = [], lat = v3().crossVectors(d, v3(0, 1, 0)), f = v.R() * 60; let len = 0; pts.forEach((c, i) => { const t = i / NS, r = r0 * (1 + t * 4.2), tg = pts[Math.min(NS, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize(), up = v3().crossVectors(lat, tg); if (i) len += c.distanceTo(pts[i - 1]!); for (let j = 0; j <= NA; j++) { const w = (j / NA) * Math.PI * 2, n = lat.clone().multiplyScalar(Math.cos(w)).addScaledVector(up, Math.sin(w)); p.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nr.push(n.x, n.y, n.z); uw.push(j / NA, len); k.push(t, abre, f, r); } if (i) for (let j = 0; j < NA; j++) { const A = (i - 1) * (NA + 1) + j, B = A + NA + 1; ix.push(A, B, A + 1, B, B + 1, A + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const ng = g.toNonIndexed(), mal = v.pisa(ng, 9); g.dispose(); ng.dispose(); if (mal) return false;
      const b = P.length / 3; P.push(...p); N.push(...nr); U.push(...uw); K.push(...k); for (const i of ix) I.push(i + b); const fin = pts.at(-1)!; v.bruma(fin.clone().add(v3(0, 30, 0)), r0 * 26, r0 * 22, 0.7);
      const M = new THREE.Matrix4().makeBasis(v3(q.n.z, 0, -q.n.x), v3(0, 1, 0), q.n).setPosition(this.cara(q, y, 2)), R = r0 * 1.5, bo: Pieza[] = [{ slot: 'basalt', g: prep(new THREE.CylinderGeometry(R, R, 5, 20).rotateX(Math.PI / 2), 0.1), tint: 0x202428 }, { slot: abre < 0 ? 'rust' : 'concrete', g: prep(new THREE.TorusGeometry(R * 1.12, R * 0.22, 8, 22).translate(0, 0, 2.6), 0.4), tint: 0x9a7458, tile: 6 }, { slot: 'concrete', g: prep(box(R * 3.4, 3, 9, v3(0, -R * 1.5, 3)), 0.6), tint: 0xb0a694 }]; for (const e of bo) e.g.applyMatrix4(M); bocas.push(...bo); return true;
    };
    // aliviaderos: por parejas, a la altura que toque; si uno pisa la pista se prueba más arriba o más abajo
    let puestos = 0; for (let u = 116; u < this.largo - 200; u += 90) { yield; const q = this.en(u); if (v.R() < 0.18) continue; for (const e of v.R() < 0.55 ? [90, 130, 60, 180] : [200, 150, 260, 320]) if (chorro(q, crest - e, 52 + v.R() * 26, 3 + v.R() * 2.6, 300 + v.R() * 120, -1, (v.R() - 0.5) * 0.4)) { puestos++; break; } }
    // el reventón: bocas nuevas, mucho mayores, que se abren una tras otra; se ven de lado al salir de La losa y por detrás en la huida
    for (let u = 760; u < this.largo - 200; u += 125) { yield; const q = this.en(u); for (const e of [110 + v.R() * 160, 300, 420, 200]) if (chorro(q, crest - e, 80 + v.R() * 34, 8 + v.R() * 7, 420, this.s2 - 330 + v.R() * 520, (v.R() - 0.5) * 0.6)) { puestos++; break; } }
    (this.v.root.userData as any).chorros = puestos; this.planta(bocas, false);
    const g = clase(new THREE.BufferGeometry(), { position: [P, 3], normal: [N, 3], uv: [U, 2], aJet: [K, 4] }); g.setIndex(I); const q = this.malla(g, this.agua(), 'chorros', { orden: 2 }); q.frustumCulled = false;
  }
  /** Agua a presión: nervio blanco al salir, que se abre en jirones y deja pasar el sol. */
  private agua() {
    return this.mat('chorro', () => {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide }); m.fog = false; const k: V = varying(attribute('aJet', 'vec4')), q: V = uv(), t = k.x, d = positionWorld.sub(cameraPosition), l = length(d), dir = normalize(d), sn = max(dot(dir, uSun), 0), ab: V = step(0, k.y), cabeza: V = uNave.sub(k.y).add(330).mul(2.1), sale: V = mix(float(1), smoothstep(0, 26, cabeza.sub(q.y)), ab);
      const a2: V = abs(q.x.sub(0.5)).mul(2), f1: V = n2(vec2(a2.mul(5).add(k.z), q.y.mul(0.035).sub(time.mul(2.4)))), f2: V = n2(vec2(a2.mul(17).add(k.z), q.y.mul(0.12).sub(time.mul(6.5)))), f3: V = n2(vec2(a2.mul(2).add(k.z.mul(3)), q.y.mul(0.012).sub(time.mul(0.8)))), esp: V = f1.mul(0.5).add(f2.mul(0.28)).add(f3.mul(0.3)).toVar(), cara: V = abs(dot(normalize(normalView), positionViewDirection)).toVar();
      const luz: V = uFogCol.mul(0.85).add(uFogSun.mul(0.35)).add(uZen.mul(0.3)), c: V = mix(vec3(0.42, 0.66, 0.66), vec3(1, 1, 0.98), smoothstep(0.3, 0.75, esp)).mul(luz).mul(esp.mul(0.75).add(0.55)).add(uFogSun.mul(pow(sn, 5).mul(1.1)).mul(smoothstep(0.2, 0.8, esp)));
      const aire = mix(uFogCol, uFogSun, pow(sn, 4).mul(0.88)), ver = exp(l.mul(uFogD).mul(-0.55)); m.colorNode = mix(aire, c, ver); m.opacityNode = smoothstep(t.mul(0.42).add(0.16), t.mul(0.35).add(0.62), esp.add(t.oneMinus().mul(0.25))).mul(smoothstep(0.05, mix(float(0.35), float(0.85), t), cara)).mul(smoothstep(1, 0.7, t)).mul(sale).mul(smoothstep(6, 40, l)).mul(0.96).clamp(0, 1); return m;
    });
  }

  private rio!: Riada; private cauce!: Cauce; private tierra!: Montes;
  update(s: number) { uNave.value = s; this.rio.update(s); }
}
/** Levanta la presa y devuelve lo que hay que mover en cada fotograma. */
export function* presa(v: Taller): Trozos<(s: number) => void> { const p = new Presa(v); yield* p.monta(); return (s: number) => p.update(s); }
