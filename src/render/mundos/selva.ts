// Mundo 12, Selva colosal: árboles de quinientos metros en niebla dorada. La pista es una rama; debajo, a doscientos metros, el dosel de otra selva con su río; al fondo, el árbol madre.
// Todo se coloca leyendo la curva del nivel. Lo que se mueve sale del sombreador: por fotograma viajan el metro, el sitio y el rumbo de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Mundo } from './index.ts';
import type { Taller } from '../caida.ts';
import { casts } from '../farshadow.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../environment.ts';
import { fbm, mulberry } from '../geo.ts';
import { lee } from '../dibujo-agua.ts';
import { box, prep, v3, type Part } from '../mega.ts';
import { shared } from '../shared.ts';
import { MOVIL } from '../movil.ts';
import { MATAS, pielHoja, Siembra, uNave, uRumbo } from '../selva/hojas.ts';
import { Madera, pielCorteza } from '../selva/madera.ts';
import { aire, pielAire } from '../selva/aire.ts';
import { BULTO, gigante, mariposas, pielGigante, pielMariposa, uMira } from '../selva/fauna.ts';
import { esculpe } from '../vistas.ts';
const { abs, attribute, cameraPosition, cameraViewMatrix, cos, cross, dot, exp, float, length, max, mix, normalize, normalWorldGeometry, positionGeometry, positionWorld, pow, reflect, sin, smoothstep, time, uv, varying, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number }; type RGB = [number, number, number];
const TAU = Math.PI * 2, UP = v3(0, 1, 0), uS = shared(0), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** La pista propia (`arquitectura.ts`, ficha «rama»; receta, tools/blender/pista_w12.py). */
export const PIEZAS_SELVA: string[] = ['labio_a', 'labio_b', 'costilla_g', 'costilla_p', 'rotura', 'boca', 'muro', 'pared', 'techo'].map((n) => 'sel_' + n);
/** Metros de pista por malla. */
const TRAMO = 600, HONDO = 230;
const VERDES: RGB[] = [[1, 1, 1], [1.25, 1.1, 0.7], [0.75, 0.95, 0.8], [1.1, 1.2, 0.85], [0.7, 0.85, 0.65], [1.5, 1.15, 0.55]];

class Selva {
  v: Taller; L: number; r: () => number; mad = new Map<number, Madera>(); sie = new Map<string, Siembra>(); eje: P3[] = [];
  /** Metro junto al que crece el árbol madre. */ sM: number;
  constructor(v: Taller) {
    this.v = v; this.L = v.lv.length; this.sM = Math.min(1500, this.L * 0.62); this.r = mulberry(v.lv.index * 131 + 5); for (let s = -400; s < this.L + 900; s += 25) this.eje.push(this.P(s));
    this.bestias(); this.madre(); this.troncos(); this.arcos(); this.apoyos(); this.orillas(); this.lejanos(); this.dosel(); this.cierra(); this.rayos(); this.aves(); this.mariposas(); this.motas(); this.v.root.add(aire(this.mat('aire', pielAire)));
  }
  /** Un punto en el marco de la pista: metro, lado y altura sobre la calzada. Más allá de los extremos sigue recto. */
  P(s: number, x = 0, y = 0) { const t = Math.max(0, Math.min(this.L, s)); return v3().setFromMatrixPosition(this.v.marco(t, x, y, t - s)); }
  en(a: number, b: number) { return a + this.r() * (b - a); }
  tint(k = 0): RGB { const c = VERDES[Math.floor(this.r() * VERDES.length)]!, l = this.en(0.8, 1.2) * (1 - k); return [c[0] * l, c[1] * l, c[2] * l]; }
  madera(s: number) { const k = Math.floor(s / TRAMO); return this.mad.get(k) ?? this.mad.set(k, Object.assign(new Madera(), { seed: k * 31 + 3 })).get(k)!; }
  hoja(k: string, s: number, p: P3, esc: number, q = new THREE.Quaternion().setFromAxisAngle(UP, this.r() * TAU), c = this.tint(), blando = 1) { const id = k + '|' + (k === 'lejos' ? Math.floor(s / 750) : Math.floor(s / 300)); (this.sie.get(id) ?? this.sie.set(id, new Siembra()).get(id)!).pon(p, esc, q, c, blando); }
  mat<T extends THREE.Material>(k: string, f: () => T): T { const c = (this.v.env as any).mats.cache as Map<string, THREE.Material>, key = 'selva|' + k; let m = c.get(key) as T | undefined; if (!m) { m = f(); m.name = key; c.set(key, m); } return m; }
  /** Tramos en los que la bóveda se cierra sobre la pista; entre uno y otro, claros desde los que se ve lejos. */
  cerrado(s: number) { return s > 560 && s < this.L - 260 && (s - 560) % 760 < 300; }
  /** Donde el mapa pide sitio, nada cruza la pista por encima ni la sujeta por debajo. */
  claro(s: number) { return !!this.v.lv.claros?.some(([a, z]) => s > a && s < z); }
  /** ¿Estorba a la nave o a la cámara? */
  libre(p: P3, r: number) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([p.x - r, p.y - r, p.z, p.x + r, p.y - r, p.z, p.x, p.y + r, p.z, p.x, p.y - r, p.z - r, p.x, p.y - r, p.z + r, p.x, p.y + r, p.z], 3)); const m = this.v.pisa(b, r * 0.5 + 1); b.dispose(); return !m; }
  /** Copa: ramillas que salen de `raiz` y se abren hasta la cáscara, cada una con su ramillete mirando hacia fuera. Cuatro hechuras: sombrilla, redonda, a jirones y llorona. */
  copa(s: number, c: P3, R: number, alto: number, n: number, esc: number, raiz?: P3) {
    const t = Math.floor(this.r() * 4), h = alto * [0.62, 1.35, 1.1, 1.2][t]!, f = this.r() * 90, m = this.madera(s), q = new THREE.Quaternion(), giro = new THREE.Quaternion(), hueco = this.r() * TAU;
    for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * [0.75, 1.5, 1.3, 1.05][t]!, a = i * 2.399 + this.r() * 0.8, w = Math.sqrt(Math.max(0, 1 - y * y)), lob = 0.78 + 0.5 * fbm(Math.cos(a) * 1.3 + f, Math.sin(a) * 1.3, y * 2, 2) + this.r() * 0.18, o = v3(Math.cos(a) * w, y, Math.sin(a) * w); if (t === 2 && Math.cos(a - hueco) > 0.55 && y < 0.7) continue;
      const p = v3(c.x + o.x * R * lob, c.y + y * h * lob, c.z + o.z * R * lob), e = esc * this.en(0.72, 1.35), z = this.cerca(p), d = Math.hypot(p.x - z.x, p.z - z.z); if (p.y > z.y - 12 && d < 52 + e && !this.cerrado(s)) continue; if (p.distanceTo(z) < 70 && !this.libre(p, e * 1.1)) continue;
      q.setFromUnitVectors(UP, o.add(v3(0, t === 0 ? 1.5 : 0.55, 0)).normalize()).multiply(giro.setFromAxisAngle(UP, this.r() * TAU)); this.hoja(t === 3 && y < 0.5 ? 'lloron' : 'copa', s, p, e, q.clone(), this.tint(y < 0 ? 0.3 : 0));
      if (raiz && i % 2 === 0) { const k = raiz.clone().lerp(p, 0.5).add(v3(0, -raiz.distanceTo(p) * 0.09, 0)); m.tubo([raiz, k, p], (u) => esc * 0.05 * (1 - u * 0.75), 4, 5, { musgo: 0.6 }); } }
  }
  cerca(p: P3) { let d = 1e18, b = this.eje[0]!; for (const q of this.eje) { const e = q.distanceToSquared(p); if (e < d) { d = e; b = q; } } return b; }
  /** Rama con sus copas en la punta. */
  rama(s: number, pts: P3[], r0: number, o: { copas?: number; R?: number; esc?: number; cuelga?: number; fin?: number } = {}) {
    const m = this.madera(s), c = m.tubo(pts, (t) => r0 * (1 - t * (1 - (o.fin ?? 0.16))), 11, 9, { musgo: 0.9 }), n = o.copas ?? 3, R = o.R ?? r0 * 5; for (let i = 0; i < n; i++) { const t = 1 - i * 0.24, p = c.getPointAt(Math.max(0.2, t)), z = p.clone(); this.copa(s, p.add(v3((this.r() - 0.5) * R * 0.9, R * this.en(0.15, 0.4), (this.r() - 0.5) * R * 0.9)), R * this.en(0.75, 1.15), R * 0.6, 11, (o.esc ?? R * 0.52) * 0.92, z); }
    for (let i = 0; i < (o.cuelga ?? 0); i++) { const p = c.getPointAt(this.en(0.25, 0.95)), l = this.en(8, 20); p.y -= r0 * 0.5; if (this.libre(p.clone().add(v3(0, -l * 0.5, 0)), l * 0.5)) this.hoja('colgante', s, p, l); } return c;
  }

  /** El gigante: cuello y cabeza a la altura de la pista, a un lado; el cuerpo, abajo entre las copas. */
  bicho: { s: number; d: number }[] = [];
  bestias() {
    const g = gigante(esculpe), H = new THREE.Matrix4(); for (const f of this.L > 2600 ? [0.26, 0.72] : [0.28]) for (let k = 0; k < 24; k++) { // se busca un sitio cercano donde quepa entero
      const s = this.L * f + (k >> 1) * 18 * (k % 4 < 2 ? 1 : -1), d = k % 2 ? 1 : -1; if (s > this.L - 180 || s < 200 || !this.v.recto(s) || d > 0 && s > this.sM - 900 && s < this.sM + 260) continue; const M = this.v.marco(s, d * (this.v.orilla(s, d) + 25), 0).multiply(H.makeScale(d, 1, 1)); if (BULTO.some((q) => { const p = q.p.clone().applyMatrix4(M); return this.v.lejosDe(p) < (q.p.y > -30 ? q.r + 9 : 0) || q.p.y <= -30 && this.cerca(p).distanceTo(p) < q.r + 26; })) continue;
      const m = new THREE.Mesh(g, this.mat('gigante', pielGigante)); m.name = 'gigante'; m.matrixAutoUpdate = false; m.matrix.copy(M); m.castShadow = false; m.receiveShadow = true; this.v.root.add(m); this.v.vis.push({ m, s0: s - 100, s1: s + 60 }); this.bicho.push({ s, d });
      for (let i = 0; i < 30; i++) { const q = BULTO[5 + (i % 4)]!, a = this.r() * TAU, e = Math.sqrt(this.r()) * 0.7, p = q.p.clone().add(v3(Math.cos(a) * e * q.r, q.r * Math.sqrt(1 - e * e) - 1, Math.sin(a) * e * q.r + this.en(-12, 12))).applyMatrix4(M); this.hoja(i % 3 ? 'helecho' : 'mata', s, p, this.en(7, 13)); } break;
    }
  }
  /** ¿Queda este punto entre la nave que llega y el gigante? */
  tapa(s: number, x: number) { const vac = this.v.lv.vacio; return !!vac && s > vac[0] && s < vac[1] || this.bicho.some((b) => Math.sign(x) === b.d && s > b.s - 190 && s < b.s + 330 && Math.abs(x) < 200); }
  bandas: { m: THREE.Mesh; s: number; x: number; o: number }[] = [];
  mariposas() { const m0 = this.mat('mariposa', pielMariposa); for (let s = 340, i = 0; s < this.L - 400; s += 900, i++) { const m = mariposas(m0); this.v.root.add(m); this.v.vis.push({ m, s0: s - 60, s1: s + 520 }); const x = i % 2 ? 1 : -1; let o = 0; for (let q = s; q < s + 560; q += 16) o = Math.max(o, this.v.orilla(Math.min(this.L, q), x)); this.bandas.push({ m, s, x, o }); /* en carrera ya no se puede preguntar por la orilla */ } }
  private F = v3(); private X = v3(); private Y = v3();
  /** Vuelan delante de la nave, algo más despacio que ella: se la alcanza y se quedan atrás. */
  anima(s: number) {
    for (const b of this.bandas) { const e = s - b.s; if (e < -300 || e > 560) continue; const q = Math.min(this.L, b.s + 45 + Math.max(e * 0.3, 0) + Math.max(0, e) * 0.55), o = this.o; (this.v.env as any).cu.at(q, b.x * (b.o + 5 + Math.sin(e * 0.02) * 3), this.v.hy(q) + 5 + Math.sin(e * 0.031) * 2, o, true); this.F.set(o[9]!, o[10]!, o[11]!); this.X.set(o[3]!, o[4]!, o[5]!); this.Y.set(o[6]!, o[7]!, o[8]!); b.m.matrix.makeBasis(this.X, this.Y, this.F.negate()).setPosition(o[0]!, o[1]!, o[2]!); b.m.matrixWorldNeedsUpdate = true; }
    let c = 1e9; for (const b of this.bicho) if (Math.abs(b.s - s) < Math.abs(c)) c = b.s - s; uMira.value = -0.15 - 1.25 * sm(150, -12, c);
  }

  /** El árbol madre: se ve desde la salida y crece hasta que se pasa a su pie. Otro, más allá de la meta. */
  madre() {
    for (const [s, x, k] of [[this.sM, 300, 2], [this.L + 900, -260, 2.2]] as const) {
      let p = this.P(s, x), t = 0; while (this.v.lejosDe(p) < 118 * k && t++ < 30) p = this.P(s, x + Math.sign(x) * t * 25); const y0 = p.y - HONDO - 30, R = 62 * k, H = 620 * k, m = this.madera(Math.min(this.L, s)), c = m.tronco(p.x, p.z, y0, H, R, { na: 110, nh: 56, raices: 9 });
      for (let i = 0; i < 13; i++) { const a = i * 2.399, h = 0.5 + 0.5 * (i / 12), q = c.getPointAt(Math.min(0.99, h)), l = this.en(150, 250) * k * (1.15 - h * 0.45), d = v3(Math.cos(a), 0, Math.sin(a)); this.rama(Math.min(this.L, s), [q, q.clone().addScaledVector(d, l * 0.35).add(v3(0, l * 0.18, 0)), q.clone().addScaledVector(d, l * 0.72).add(v3(0, l * 0.26, 0)), q.clone().addScaledVector(d, l).add(v3(0, l * 0.4, 0))], 17 * k * (1.1 - h * 0.5), { copas: 3, R: 62 * k, esc: 30 * k }); }
      const giro = this.v.marco(Math.max(0, Math.min(this.L, s - 700))), F = v3().setFromMatrixPosition(giro).sub(p).setY(0).normalize(), M = new THREE.Matrix4().makeBasis(v3().crossVectors(UP, F), UP, F).setPosition(p.x, 0, p.z); // el agua cae por la cara que se ve al llegar
      this.v.cascada(M, 0, y0 + H * 0.74, R * 0.85, 34 * k, H * 0.62, { sal: 55 * k, op: 1 }); this.v.cascada(M, 26 * k, y0 + H * 0.6, R * 0.95, 13 * k, H * 0.4, { sal: 40 * k, op: 0.8 }); for (let i = 0; i < 4; i++) this.v.bruma(p.clone().addScaledVector(F, R + 70).setY(y0 + H * (0.08 + i * 0.09)), 330 * k, 150 * k, i ? 0.13 : 0.4); this.v.bruma(p.clone().setY(y0 + 40), 700, 200, 0.7);
      this.aldea(Math.min(this.L, s), p, R, y0 + H * 0.36, F);
    }
  }
  /** Casas de luz pegadas a un tronco: son lo que dice cuánto mide. */
  aldea(s: number, c: P3, R: number, y: number, F: P3) {
    const L: Pieza[] = [], a0 = Math.atan2(F.z, F.x), pon = (slot: string, g: THREE.BufferGeometry, tint?: number, tile = 5) => L.push({ slot, g: prep(g, this.r()), tint, tile }); for (let i = 0; i < 16; i++) { const a = a0 + (this.r() - 0.5) * 2.3, h = y + (i % 5) * 17 + this.r() * 6, q = R * 1.12, x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q, w = this.en(5, 8), rot = new THREE.Euler(0, -a, 0), e = v3(x, h, z); pon('rust', box(w * 1.7, 0.8, w * 2, e.clone().add(v3(0, -0.6, 0)), rot), 0x8a6a48); pon('concrete', box(w, w * 0.9, w * 1.1, e.clone().add(v3(0, w * 0.45, 0)), rot), 0xb08a60); pon('fuego', box(w * 1.04, w * 0.34, w * 0.55, e.clone().add(v3(0, w * 0.45, 0)), rot)); const te = new THREE.ConeGeometry(w * 1.15, w * 0.9, 6).translate(x, h + w * 1.3, z); pon('moss', te, 0x9a8a50); }
    this.v.trozo(s).push(...L);
  }
  /** Troncos a los dos lados: los de cerca cruzan el borde de la pantalla, los de media distancia acompañan. */
  troncos() {
    const { L } = this; let d = 1; for (let s = 60; s < L + 500; s += this.en(46, 82)) { d = this.r() < 0.72 ? -d : d; const cerca = this.r() < 0.55, R = cerca ? this.en(6, 11) : this.en(13, 26), o = this.v.orilla(Math.min(L, s), d), x = d * (o + R * 1.9 + (cerca ? this.en(7, 24) : this.en(60, 210))), p = this.P(s, x); if (this.v.lejosDe(p) < R * 1.5 + o + 5 || this.tapa(s, x) || cerca && this.claro(s) || d > 0 && s > this.sM - 1300 && s < this.sM + 190 && R > 7.5) continue; /* por ahí se ve el árbol madre */ this.arbol(Math.min(L, s), p, R, cerca ? this.en(360, 440) : this.en(400, 520), !cerca); }
  }
  arbol(s: number, p: P3, R: number, H: number, grande: boolean) {
    const y0 = p.y - HONDO - 14, y = p.y, m = this.madera(s), c = m.tronco(p.x, p.z, y0, H, R, { na: grande ? 36 : 26, nh: 20, inclina: v3(this.en(-26, 26), 0, this.en(-26, 26)) }), n = grande ? 6 : 4;
    for (let i = 0; i < n; i++) { const t = Math.min(0.99, (HONDO + 62 + i * (H - HONDO - 70) / n) / H), q = c.getPointAt(t), a = i * 2.399 + this.r(), l = this.en(3.6, 5.6) * R + 16, e = v3(Math.cos(a), 0, Math.sin(a)), fin = q.clone().addScaledVector(e, l).add(v3(0, l * 0.34, 0)); this.rama(s, [q, q.clone().addScaledVector(e, l * 0.4).add(v3(0, l * 0.06, 0)), fin], R * 0.34, { copas: 2, R: grande ? 30 : 19, esc: grande ? 15 : 9.5, cuelga: grande ? 0 : 3 }); }
    // enredaderas que abrazan el tronco, con sus hojas pegadas a la corteza
    if (!grande || R < 17) for (let i = 0; i < (grande ? 2 : 3); i++) { const g = this.r(), v = this.en(0.7, 1.5) * (i % 2 ? -1 : 1), t0 = (HONDO + this.en(-95, -50)) / H, t1 = (HONDO + this.en(35, 95)) / H, r = this.en(0.22, 0.6), P = Array.from({ length: 13 }, (_, k) => { const u = k / 12, z = c.piel(t0 + (t1 - t0) * u, g + v * u + 0.05 * Math.sin(k * 2.1)); return z.p.addScaledVector(z.n, r * 0.45); }); m.tubo(P, (u) => r * (1.15 - 0.7 * u), 40, 5, { musgo: 0.8 }); for (let k = 0; k < 9; k++) { const u = this.r(), z = c.piel(t0 + (t1 - t0) * u, g + v * u); if (this.libre(z.p, 3)) this.hoja(k % 3 ? 'mata' : 'grande', s, z.p, this.en(1.8, 3.6), new THREE.Quaternion().setFromUnitVectors(UP, z.n), this.tint(), 0.8); } }
    // helechos y platanillos sentados en la corteza
    for (let i = 0; i < (grande ? 10 : 16); i++) { const z = c.piel((HONDO + this.en(-46, 46)) / H, this.r()), h = z.p.addScaledVector(z.n, -0.4), g = new THREE.Quaternion().setFromUnitVectors(UP, z.n.clone().add(v3(0, 0.9, 0)).normalize()); if (h.distanceTo(this.cerca(h)) > 22 || this.libre(h, 4)) this.hoja(['helecho', 'mata', 'colgante', 'grande'][i % 4]!, s, h, this.en(3.5, 7) * (grande ? 1.5 : 1), i % 4 === 2 ? undefined : g); }
    // hongos de estante, en escalera y metidos en la madera
    for (let i = 0; i < 3; i++) { const t = (HONDO + this.en(-50, 32)) / H, a = this.r(), w0 = this.en(1.3, 2.6) * (grande ? 1.6 : 1), n2 = 5 + Math.floor(this.r() * 5), G: THREE.BufferGeometry[] = []; for (let k = 0; k < n2; k++) { const w = w0 * (1 - k * 0.07) * this.en(0.45, 1.1), z = c.piel(t + k * w0 * 0.42 / H, a + (this.r() - 0.5) * 0.11); G.push(new THREE.LatheGeometry([[0.02, -0.75], [0.35, -0.55], [0.72, -0.24], [0.95, -0.06], [1, 0.03], [0.93, 0.11], [0.6, 0.24], [0.02, 0.42]].map(([x, q]) => new THREE.Vector2(x! * w, q! * w)), 12).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(this.en(-0.16, 0.16), 0, this.en(-0.16, 0.16))).setPosition(z.p.addScaledVector(z.n, w * 0.1)))); } G.forEach((g, k) => this.v.trozo(s).push({ slot: 'sandstone', g: prep(g, this.r(), false), tint: [0x8a5a34, 0xb09468, 0x6a4226, 0x9c8a68][(i + (k >> 1)) % 4], tile: 3 })); }
    void y;
  }
  /** Ramas enormes que cruzan por encima, con lianas: la bóveda por la que se corre. */
  arcos() {
    let d = 1; for (let s = 210; s < this.L - 60; s += this.en(150, 250)) { d = -d; if (this.claro(s)) continue; const o = this.v.orilla(s, d) + 34, h = this.en(36, 58), a = this.P(s - 10, d * (o + 16), h - 26), b = this.P(s, 0, h), e = this.P(s + 26, -d * (o + 34), h + 12), q = this.P(s + 6, d * (o + 40), -HONDO); if (this.v.lejosDe(q) < 40 || this.tapa(s, d * (o + 40))) continue; const m = this.madera(s); const tr = m.tronco(q.x, q.z, q.y - 10, HONDO + h + 150, 11, { na: 34, nh: 24 }); if (!this.libre(b, 9)) continue;
      const c = this.rama(s, [tr.getPointAt((a.y - 4 - q.y) / (HONDO + h + 150)) /* nace en el eje del tronco, que va torcido */, a, this.P(s - 3, d * o * 0.45, h - 5), b, e], 5.4, { copas: 4, R: 24, esc: 12, cuelga: 9, fin: 0.35 }); for (let i = 0; i < 12; i++) { const p = c.getPointAt(this.en(0.15, 0.95)); this.hoja(i % 3 ? 'helecho' : 'grande', s, p.add(v3(0, 4, 0)), this.en(4, 8)); }
      // raíces aéreas: bajan sueltas de la rama en manojos y se pierden en la niebla de abajo
      { const z = mulberry(Math.floor(s) * 7 + 5), R = (x: number, y: number) => x + z() * (y - x); for (let i = 0; i < 9; i++) { const t = c.getPointAt(i % 2 ? R(0.1, 0.32) : R(0.8, 0.96)), l = R(60, 170), r = R(0.18, 0.7), g = R(0, TAU), w = R(0.6, 2.4); if (![0.1, 0.3, 0.5, 0.7, 0.95].every((k) => this.libre(t.clone().add(v3(0, -l * k, 0)), 6))) continue; m.tubo([0, 0.2, 0.42, 0.66, 1].map((k) => t.clone().add(v3(Math.cos(g + k * 4) * w * k, -l * k, Math.sin(g + k * 5) * w * k))), (k) => r * (1.5 - 1.2 * k), 14, 5, { musgo: 0.7 }); } }
      for (let i = 0; i < 3; i++) { const t = c.getPointAt(this.en(0.2, 0.9)), u = this.P(s + this.en(30, 90), (this.r() < 0.5 ? -1 : 1) * (o + this.en(-8, 20)), this.en(16, 60)), comba = this.en(6, 16); if ([0.25, 0.5, 0.75].every((k) => this.libre(t.clone().lerp(u, k).add(v3(0, -4 * comba * k * (1 - k), 0)), 4))) { const w = m.liana(t, u, comba, this.en(0.25, 0.6)); for (let j = 1; j < 6; j++) { const z = w.getPointAt(j / 6), l = this.en(3, 8); if (this.libre(z.clone().add(v3(0, -l * 0.6, 0)), l * 0.6)) this.hoja('colgante', s, z, l); } } }
    }
  }
  /** Lo que sostiene la pista: gruesas ramas que salen de un tronco y pasan por debajo. */
  apoyos() {
    let d = 1; for (let s = 40; s < this.L; s += this.en(105, 150)) { d = -d; if (this.claro(s)) continue; const o = this.v.orilla(s, d), q = this.P(s, d * (o + 46), -HONDO); if (this.v.lejosDe(q) < 34 || this.tapa(s, d * (o + 46))) continue; const m = this.madera(s); m.tronco(q.x, q.z, q.y - 10, HONDO + this.en(130, 200), 9.5, { na: 32, nh: 24 }); const c = m.tubo([this.P(s, d * (o + 44), -34), this.P(s + 2, d * (o + 16), -17), this.P(s + 5, 0, -11), this.P(s + 9, -d * (o + 14), -12), this.P(s + 14, -d * (o + 34), -5)], (t) => 4.6 * (1 - t * 0.7), 20, 14, { musgo: 1 }); this.copa(s, c.getPointAt(1).add(v3(0, 2, 0)), 13, 8, 8, 6.5); for (let i = 0; i < 7; i++) this.hoja(i % 2 ? 'helecho' : 'mata', s, c.getPointAt(this.en(0.02, 0.3)).add(v3(0, 3, 0)), this.en(3, 6)); }
  }
  /** Matas que asoman por los bordes de la rama: por fuera y por debajo de lo que se pisa, a ráfagas, para que el canto se lea. */
  orillas() {
    for (const b of this.v.lv.blocks) { if (b.role !== 'floor' || b.motion || b.trigger || b.propio || b.s1 - b.s0 < 12) continue; for (const d of [-1, 1]) for (let s = b.s0 + 3; s < b.s1 - 2; s += this.en(2.6, 5.4)) { if (fbm(s * 0.021, d * 7, 3, 2) < -0.12) continue; const h = (b.y0 + (b.y1 - b.y0) * (s - b.s0) / (b.s1 - b.s0)), p = this.Q(s, (d > 0 ? b.x1 : b.x0) + d * this.en(1.5, 2.8), h - this.en(0.5, 1.5)), k = this.r(), q = new THREE.Quaternion().setFromAxisAngle(UP, this.r() * TAU); const e = k > 0.88 && !b.lvl ? this.en(5, 11) : this.en(1.9, 3.6), x = d > 0 ? b.x1 : b.x0; /* pegado a otro suelo no es borde: la mata saldría en mitad de la pista */ if (this.v.lv.blocks.some((c) => c !== b && c.role === 'floor' && c.s0 < s + 4 && c.s1 > s - 4 && c.x0 < x + d * 3.5 + 3 && c.x1 > x + d * 3.5 - 3)) continue; this.hoja(k < 0.45 ? 'helecho' : k < 0.75 ? 'mata' : k < 0.88 ? 'grande' : b.lvl ? 'mata' : 'colgante', s, p, e, q, undefined, 1.3); } }
  }
  private o = new Float64Array(12);
  /** Punto exacto de la calzada, con su peralte. */
  Q(s: number, x: number, y: number) { (this.v.env as any).cu.at(s, x, y, this.o, true); return v3(this.o[0], this.o[1], this.o[2]); }
  /** Selva de fondo hasta el kilómetro y medio: tres árboles de verdad, con contrafuertes y ramas que se abren, y sus ramilletes en la punta de cada una. La niebla los separa. */
  lejanos() {
    const { L } = this, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), cor = this.mat('corteza lejana', () => pielCorteza((this.v.env as any).mats, true));
    const tipos = [0, 1, 2].map((k) => { const m = Object.assign(new Madera(), { seed: 40 + k * 9 }), H = 440, fin: P3[] = [], c = m.tronco(0, 0, 0, H, [15, 19, 12][k]!, { na: MOVIL ? 7 : 11, nh: MOVIL ? 6 : 9, raices: 5, inclina: v3([18, -10, 30][k], 0, [-8, 22, 12][k]) }), n = [6, 5, 7][k]!; for (let i = 0; i < n; i++) { const q = c.getPointAt(Math.min(0.97, [0.62, 0.72, 0.5][k]! + (i / n) * 0.36)), a = i * 2.399 + k, l = [92, 70, 78][k]! * (1.15 - (i / n) * 0.45), d = v3(Math.cos(a), 0, Math.sin(a)), p = q.clone().addScaledVector(d, l).add(v3(0, l * [0.3, 0.75, 0.45][k]!, 0)); m.tubo([q, q.clone().addScaledVector(d, l * 0.45).add(v3(0, l * [0.06, 0.24, 0.12][k]!, 0)), p], (t) => 5.5 * (1 - t * 0.78), MOVIL ? 3 : 4, MOVIL ? 3 : 5, { musgo: 0.6 }); fin.push(p); } fin.push(c.getPointAt(1)); return { g: m.geo(), fin, H }; }), L2 = new Map<string, THREE.Matrix4[]>();
    for (let i = 0; i < L * 0.13; i++) { const s = this.en(-200, L + 1300), d = this.r() < 0.5 ? -1 : 1, x = d * (230 + this.r() ** 1.3 * 1000), p = this.P(s, x); if (this.v.lejosDe(p) < 200 || this.v.lv.vacio && Math.abs(x) < 640 && s > this.v.lv.vacio[0] + 260 && s < this.v.lv.vacio[1] + 700 || x > 0 && x < 520 && s > this.sM - 900 && s < this.sM + 100) continue; const k = Math.floor(this.r() * 3), T = tipos[k]!, e = this.en(0.75, 1.27); p.y -= HONDO + 20; M.compose(p, Q.setFromAxisAngle(UP, this.r() * TAU), v3(e, e, e)); const id = k + '|' + Math.floor(Math.max(0, s) / 1500); (L2.get(id) ?? L2.set(id, []).get(id)!).push(M.clone());
      T.fin.forEach((f) => { const c = f.clone().applyMatrix4(M); for (let j = 0; j < 2; j++) { const w = this.en(24, 38) * e, o = v3(this.en(-1, 1), this.en(-0.1, 0.7), this.en(-1, 1)); this.hoja('lejos', Math.max(0, Math.min(L, s)), c.clone().addScaledVector(o, w * (j ? 0.8 : 0.3)), w, new THREE.Quaternion().setFromUnitVectors(UP, o.add(v3(0, 1.3, 0)).normalize()), this.tint(j ? 0.15 : 0), 0.4); } }); }
    for (const [id, l] of L2) { const [k, z] = id.split('|').map(Number) as [number, number], im = new THREE.InstancedMesh(tipos[k]!.g, cor, l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.name = 'árboles lejanos'; im.userData.recorta = 2.5; /* solo lo mira el móvil */ im.renderOrder = 1; /* después de lo cercano: lo tapado no se pinta */ im.castShadow = im.receiveShadow = false; im.frustumCulled = MOVIL; /* en el móvil, los tramos que quedan detrás no se mandan */ this.v.root.add(im); this.v.vis.push({ m: im, s0: z * 1500 - 900, s1: (z + 1) * 1500 + 150 }); }
  }
  /** El dosel de abajo: copas apretadas a doscientos metros, con un río que asoma. */
  dosel() {
    const { L } = this, G = 13, X = 46, n = Math.ceil((L + 1900) / G), P: number[] = [], K: number[] = [], I: number[] = [], az = (i: number, j: number, k: number) => { const q = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return q - Math.floor(q); }, W = 2 * X + 1;
    for (let j = 0; j <= n; j++) { const s = j * G - 500; for (let i = -X; i <= X; i++) { const u = i / X, x = u * 340 + Math.sign(u) * Math.pow(Math.abs(u), 4) * 900, p = this.P(s, x), y0 = this.P(s).y; const c = 27, ci = Math.floor(p.x / c), cj = Math.floor(p.z / c); let h = 0, id = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const A = ci + a, B = cj + b, e = 13 + az(A, B, 3) * 13, dx = (A + 0.2 + az(A, B, 1) * 0.6) * c - p.x, dz = (B + 0.2 + az(A, B, 2) * 0.6) * c - p.z, q = 1 - (dx * dx + dz * dz) / (e * e); if (q > 0) { const z = Math.sqrt(q) * e * 0.85 + az(A, B, 4) * 15; if (z > h) { h = z; id = az(A, B, 5); } } }
        const eje = 70 * Math.sin(s * 0.0043) + 45 * Math.sin(s * 0.0101 + 1), rio = 1 - sm(17, 30, Math.abs(x - eje) + fbm(x * 0.03, s * 0.03, 2, 2) * 14), monte = fbm(p.x * 0.004, p.z * 0.004, 8, 3) * 46 + sm(260, 900, Math.abs(x)) * 60; P.push(p.x, y0 - HONDO + (h + monte * (1 - rio)) * (1 - rio) - rio * 9, p.z); K.push(rio, id, Math.min(1, h / 24)); if (j && i > -X) { const a = (j - 1) * W + i + X - 1, b = a + W; I.push(a, a + 1, b, b, a + 1, b + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDos', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); // partido por trozos que comparten los vértices: solo se dibuja lo que la niebla deja ver
    const fil = 116, cu = 2 * X * 6; for (let j = 0; j < n; j += fil) { const h = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'aDos', 'uv']) h.setAttribute(k, g.attributes[k]!); h.setIndex(I.slice(j * cu, (j + fil) * cu)); h.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const m = new THREE.Mesh(h, this.mat('dosel', pielDosel)), s0 = j * G - 500; m.name = 'dosel'; m.renderOrder = 1; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; this.v.root.add(m); this.v.vis.push({ m, s0: s0 - 900, s1: s0 + fil * G + 180 }); }
    for (let s = 60; s < L + 700; s += 210) for (const d of [-1, 1]) { this.v.bruma(this.P(s + this.en(-60, 60), d * this.en(110, 330), -HONDO + this.en(48, 80)), this.en(420, 720), this.en(70, 130), 0.6); if (this.r() < 0.5) this.v.bruma(this.P(s, d * this.en(420, 800), this.en(-80, 60)), 800, 190, 0.4); }
  }
  cierra() {
    const cor = this.mat('corteza', () => pielCorteza((this.v.env as any).mats)), hoja = this.mat('hoja', pielHoja); for (const [k, m] of this.mad) { if (m.vacia) continue; const o = new THREE.Mesh(m.geo(), cor); o.name = 'madera'; o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; o.userData.lejos = true; casts(o); this.v.root.add(o); if (k * TRAMO < this.sM - TRAMO || k * TRAMO > this.sM + TRAMO) this.v.vis.push({ m: o, s0: k * TRAMO - 450, s1: (k + 1) * TRAMO + 110 }); }
    const base = new Map<string, THREE.BufferGeometry>(); for (const [id, q] of this.sie) { const [k, i] = id.split('|') as [string, string], b = base.get(k) ?? base.set(k, MATAS[k]!()).get(k)!, m = q.malla(b, hoja), T = k === 'lejos' ? 750 : 300; this.v.root.add(m); const s0 = +i * T; if (k === 'lejos') { m.renderOrder = 1; this.v.vis.push({ m, s0: s0 - 900, s1: s0 + T + 150 }); } else this.v.vis.push({ m, s0: k === 'copa' || k === 'lloron' ? s0 - 450 : s0, s1: s0 + T + (k === 'copa' || k === 'lloron' ? 60 : 0) }); }
  }
  /** Luz que baja entre las copas: láminas a lo largo del sol que siempre dan la cara. */
  rayos() {
    const P: number[] = [], D: number[] = [], I: number[] = [], S = v3(...this.v.look.sun).normalize(); for (let s = 90; s < this.L + 400; s += this.en(20, 40)) { const c = this.P(s, this.en(-95, 95), this.en(-60, 0)), w = this.en(3, 15), l = this.en(120, 210), b = P.length / 3, f = this.r() * 90; for (const [u, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { const p = c.clone().addScaledVector(S, l * t); P.push(p.x, p.y, p.z); D.push(u, t, w, f); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aRayo', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I); const m = new THREE.Mesh(g, this.mat('rayos', () => {
      const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); q.fog = false; const a: V = attribute('aRayo', 'vec4'), lado: V = normalize(cross(uSun, positionGeometry.sub(cameraPosition))); q.positionNode = positionGeometry.add(lado.mul(a.x.mul(a.z)));
      const k: V = varying(a), d: V = positionWorld.sub(cameraPosition), l: V = length(d), con: V = pow(max(dot(normalize(d), uSun), 0), 2).mul(0.85).add(0.15), n: V = lee(vec2(k.x.mul(k.z).add(k.w.mul(7)), k.w.mul(3).add(time.mul(0.35))), 13, 23).z; q.colorNode = uFogSun.mul(con).mul(smoothstep(0.25, 0.6, n)).mul(smoothstep(1, 0.25, abs(k.x))).mul(smoothstep(0, 0.35, k.y)).mul(smoothstep(1, 0.6, k.y)).mul(smoothstep(14, 70, l)).mul(exp(l.mul(uFogD).mul(-1.3))).mul(0.2); return q;
    })); m.name = 'rayos'; m.frustumCulled = false; m.renderOrder = 3; this.v.root.add(m);
  }
  /** Bandadas: van y vienen junto a la pista y, al llegar la nave, se abren como un puño que se suelta. */
  aves() {
    const g = new THREE.InstancedBufferGeometry(), P: number[] = [], A: number[] = [], tri = (...q: [number, number, number, number][]) => { for (const [x, y, z, a] of q) { P.push(x, y, z); A.push(a); } }; // morro en -z; a = cuánto aletea
    for (const d of [-1, 1]) { tri([0, 0.05, -1.1, 0], [d * 0.16, 0, -0.1, 0], [0, 0.14, 0, 0]); tri([0, 0.14, 0, 0], [d * 0.16, 0, -0.1, 0], [d * 0.05, 0, 1, 0]); tri([0, -0.1, 0, 0], [d * 0.16, 0, -0.1, 0], [0, 0.05, -1.1, 0]); tri([0, 0, 0.7, 0], [d * 0.34, 0, 1.5, 0], [0, 0, 1.25, 0]); tri([d * 0.1, 0, -0.35, 0], [d * 1.05, 0, -0.55, d * 1.05], [d * 0.1, 0, 0.38, 0]); tri([d * 1.05, 0, -0.55, d * 1.05], [d * 0.95, 0, 0.28, d * 0.95], [d * 0.1, 0, 0.38, 0]); tri([d * 1.05, 0, -0.55, d * 1.05], [d * 2.1, 0, 0.12, d * 2.1], [d * 0.95, 0, 0.28, d * 0.95]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aAla', new THREE.Float32BufferAttribute(A, 1)); const C: number[] = [], D: number[] = [], K: number[] = []; let n = 0;
    for (let s = 230, i = 0; s < this.L; s += this.en(260, 420), i++) { const lado = i % 2 ? 1 : -1, c = this.P(s, lado * this.en(8, 26), this.en(9, 20)), f = this.P(s + 10).sub(this.P(s)).normalize(), x = v3().crossVectors(f, UP); for (let k = 0; k < 46; k++) { const p = c.clone().add(v3(this.en(-15, 15), this.en(-6, 10), this.en(-22, 22))), e = p.clone().sub(this.P(s, 0, 4)), dir = x.clone().multiplyScalar(Math.sign(e.dot(x) || 1) * this.en(0.35, 1)).add(v3(0, this.en(0.15, 0.95), 0)).addScaledVector(f, this.en(0.7, 1.7)); C.push(p.x, p.y, p.z, s - 120 + k * 0.8); D.push(dir.x, dir.y, dir.z, this.en(1, 1.9)); K.push(this.r(), i % 3 === 1 ? 1 : 0); n++; } }
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(D), 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(K), 2)); g.instanceCount = n;
    const m = new THREE.Mesh(g, this.mat('aves', () => {
      const q = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), c: V = attribute('iC', 'vec4'), d: V = attribute('iD', 'vec4'), k: V = attribute('iK', 'vec2'), a: V = attribute('aAla', 'float'), e: V = max(uS.sub(c.w), 0).toVar(), vu: V = e.mul(e).div(e.add(45)).toVar(), f: V = k.x.mul(40), g0: V = time.mul(0.55).add(f);
      const casa: V = c.xyz.add(vec3(cos(g0).mul(9), sin(g0.mul(1.7)).mul(2.2), sin(g0).mul(9))), dir: V = normalize(mix(vec3(sin(g0).negate(), 0.05, cos(g0)), d.xyz, smoothstep(0, 25, e))).toVar(), lad: V = normalize(cross(dir, vec3(0, 1, 0))).toVar(), arr: V = cross(lad, dir), al: V = sin(time.mul(mix(float(7), float(17), smoothstep(0, 20, e))).add(f)).mul(0.75).add(0.15), esc: V = d.w.mul(smoothstep(900, 700, e)), p: V = positionGeometry.mul(esc);
      q.positionNode = casa.add(d.xyz.mul(vu.mul(0.95))).add(lad.mul(p.x)).add(arr.mul(p.y.add(abs(a).mul(al).mul(esc)))).sub(dir.mul(p.z)); const con: V = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), uSun), 0), 3), pl: V = varying(k.y), pun: V = varying(abs(a)); q.colorNode = mix(mix(vec3(0.62, 0.6, 0.5), vec3(0.06, 0.14, 0.2), pl), vec3(0.03, 0.03, 0.035), smoothstep(1.3, 1.9, pun)).mul(uFogCol.mul(1.1).add(uFogSun.mul(0.55))).add(uFogSun.mul(con).mul(0.7)); return q;
    })); m.name = 'aves'; m.frustumCulled = false; this.v.root.add(m);
  }
  /** Luciérnagas y polen: puntos de luz que flotan entre las hojas. */
  motas() {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as any) as THREE.InstancedBufferGeometry, C: number[] = [], n = Math.min(2600, Math.round(this.L * 0.8)); for (let i = 0; i < n; i++) { const p = this.P(this.en(0, this.L + 200), (this.r() < 0.5 ? -1 : 1) * this.en(8, 70), this.en(-26, 26)); C.push(p.x, p.y, p.z, this.r()); } g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, this.mat('motas', () => { const q = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); q.fog = false; const c: V = attribute('iC', 'vec4'), f: V = c.w.mul(60), w: V = c.xyz.add(vec3(sin(time.mul(0.7).add(f)), sin(time.mul(0.9).add(f.mul(2))).mul(0.7), cos(time.mul(0.6).add(f.mul(3)))).mul(2.2)), l0: V = length(w.sub(cameraPosition)), R: V = (TSL as any).cameraWorldMatrix; q.positionNode = w.add(R.element(0).xyz.mul(positionGeometry.x).add(R.element(1).xyz.mul(positionGeometry.y)).mul(max(l0.mul(0.0035), 0.34))); const r: V = length(uv().sub(0.5)).mul(2), b: V = varying(sin(time.mul(2.1).add(f.mul(5))).mul(0.5).add(0.5).pow(2)); q.colorNode = vec3(1, 0.78, 0.22).mul(smoothstep(1, 0, r).pow(3)).mul(b).mul(2.4).mul(varying(exp(l0.mul(-0.006)).mul(smoothstep(4, 14, l0)))); return q; })); m.name = 'luciérnagas'; m.frustumCulled = false; m.renderOrder = 4; this.v.root.add(m);
  }
  update(s: number) { uS.value = s; this.anima(s); const cu = (this.v.env as any).cu; cu.at(Math.max(0, Math.min(this.L, s)), 0, this.v.hy(Math.max(0, Math.min(this.L, s))) + 1, this.o, true); uNave.value.set(this.o[0]!, this.o[1]!, this.o[2]!); uRumbo.value.set(this.o[9]!, this.o[10]!, this.o[11]!); }
}
/** Copas vistas desde arriba, cada una con su verde, y el río con el cielo dentro. */
function pielDosel(): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial(), w: V = positionWorld, k: V = varying(attribute('aDos', 'vec3')), n0: V = normalize(normalWorldGeometry).toVar(), Z: V = lee(vec2(w.x.mul(0.8).sub(w.z.mul(0.6)), w.x.mul(0.6).add(w.z.mul(0.8))), 233, 233).toVar(), A: V = lee(w.xz.add(w.y.mul(0.5)).add(Z.xy.mul(30)), 26, 26).toVar(), B: V = lee(vec2(w.x.mul(0.6).add(w.z.mul(0.8)), w.z.mul(0.6).sub(w.x.mul(0.8))).add(w.yx.mul(0.6)).add(Z.yx.mul(14)), 8.5, 8.5, 0.4).toVar(), claro: V = smoothstep(0.42, 0.6, lee(w.xz.add(time.mul(3)), 410, 410, 0.2).z).toVar(), rio: V = smoothstep(0.45, 0.75, k.x).toVar(), v: V = normalize(w.sub(cameraPosition)).toVar();
  const c: V = mix(mix(vec3(0.03, 0.07, 0.016), vec3(0.13, 0.15, 0.03), k.y), vec3(0.06, 0.1, 0.045), A.w).mul(mix(vec3(0.55, 0.75, 0.8), vec3(1.55, 1.3, 0.75), Z.z)).mul(claro.mul(0.75).add(0.5)).mul(B.z.mul(2.1).add(0.15)).mul(k.z.mul(0.8).add(0.2)).toVar(), nn: V = normalize(n0.sub(vec3(A.x.sub(0.5).mul(1.2).add(B.x.sub(0.5)), 0, A.y.sub(0.5).mul(1.2).add(B.y.sub(0.5))))).toVar(), ola: V = lee(w.xz.add(vec2(time.mul(2.2), time.mul(1.1))), 34, 34).toVar(), na: V = normalize(vec3(ola.x.sub(0.5).mul(0.35), 1, ola.y.sub(0.5).mul(0.35)));
  const rf: V = reflect(v, na), esp: V = pow(max(dot(rf, uSun), 0), 90).mul(5).add(pow(max(dot(rf, uSun), 0), 8).mul(0.6)); m.colorNode = mix(c, vec3(0.03, 0.04, 0.025), rio); m.roughnessNode = float(0.9); m.metalnessNode = float(0); m.normalNode = normalize(mix(nn, na, rio)).transformDirection(cameraViewMatrix);
  m.emissiveNode = mix(c.mul(uZen.mul(1.9).add(uFogCol.mul(0.7))).add(vec3(0.5, 0.62, 0.08).mul(c.g.mul(3)).mul(uFogSun).mul(pow(max(dot(v, uSun), 0), 3))), uFogCol.mul(0.75).add(uFogSun.mul(esp)), rio); return m;
}
export const selva: Mundo = (t) => { const s = new Selva(t); return (m) => s.update(m); };
