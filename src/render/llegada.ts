// El final de cada mapa: un portón colosal que ya baja cuando llegas, se cierra a tu espalda y aguanta la embestida de la Cosechadora.
// Solo presentación: la simulación ha terminado y el reloj está parado. Todo se crea al cargar el nivel, para que se compile con lo demás.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Game } from '../game.ts';
import { casts } from './farshadow.ts';
import { mulberry } from './geo.ts';
import { detonate } from '../fx/blast.ts';
import { Colossal, beam, box, prep, v3, type Part } from './mega.ts';
const { attribute, sin, time, uniform, vec3, vec4 } = TSL as any;
type P3 = THREE.Vector3; const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, damp = THREE.MathUtils.damp, suave = (k: number) => { const q = clamp(k, 0, 1); return q * q * (3 - 2 * q); };
/** Metros de la meta al portón; altura del hueco de lejos y al cruzar; y los tiempos: corte de plano, cierre, embestida, segunda y fin. */
const TRAS = 30, ALTO = 62, BAJO = 24, CORTE = 0.3, CIERRE = 0.62, GOLPE = 1.16, OTRO = 1.8, FIN = 2.65, CAMARA = 84;
/** Sitio de la fauce cuando toca la chapa, y puntas de los colmillos que la atraviesan. */
const FAUCE = 20, COLMILLOS: [number, number][] = [[17.5, 12], [-17.5, 12], [19, 4], [-19, 4]];
const CHISPA = new THREE.Color(10, 5, 1.4), GRIETAS: [number, number][][] = [
  [[-30, 38], [-25, 34], [-21, 35], [-17, 30.5], [-12, 31.5], [-8, 26], [-3, 28], [1, 24.5], [6, 28], [11, 26.5], [17, 30.5], [22, 29], [26, 34], [31, 35.5]],
  [[-3, 28], [-5, 34], [-1, 39], [-4, 46], [0, 52]], [[1, 24.5], [4, 18], [0.5, 13], [3, 7]], [[-17, 30.5], [-21, 24], [-18, 18], [-23, 11]], [[17, 30.5], [21, 23], [17.5, 17], [22, 10]],
];

/** Cuánto se abolla la chapa en cada punto, a fondo: hacia los lados, hacia arriba y hacia ti. */
function bollo(x: number, y: number): [number, number, number] {
  const b = Math.exp(-((x / 25) ** 2 + ((y - 25) / 19) ** 2) * 1.25), borde = clamp((43 - Math.abs(x)) / 8, 0, 1) * clamp(y / 5, 0, 1) * clamp((62 - y) / 8, 0, 1), radio = Math.abs(Math.sin(Math.atan2(y - 25, x) * 3.5)), n = Math.sin(x * 0.93 + y * 0.37) * Math.sin(y * 1.13 - x * 0.21); let d = 15 * b + 2 * n * Math.sqrt(b) - 11 * radio * b * (1 - b);
  for (const [a, c] of COLMILLOS) d += 3 * Math.exp(-((x - a) ** 2 + (y - c) ** 2) / 8); const e = b * borde; return [x * 0.2 * e, (y - 25) * 0.2 * e, d * borde];
}

export class Llegada extends Colossal {
  rebote = 1; /** ¿Está en marcha la escena del final? */ on = false; /** Fotograma del cambio de plano: sin desenfoque, que la cámara acaba de saltar. */ corta = false; private vista = false; private g: Game; private L: number; private G: number; private t = 0; private cb: (() => void) | null = null; private salta = false; private yendo = false; private puerta = new THREE.Group(); private chapa!: THREE.Mesh; private luz!: THREE.Mesh; private uLuz = uniform(0); private rest!: Float32Array; private dz!: Float32Array; private idx: number[] = []; private k = 0; private hay = false; private hs0 = 0; private h0 = BAJO; private mando0: number | null = null; private focos: THREE.Object3D[] = []; private hechos = 0; private cam0 = v3(); private F: P3; private U: P3; private R: P3; private pads = new Set<string>(); private stop = new AbortController(); private polvo: THREE.Color;
  constructor(g: Game) {
    super(g.mats, g.look); this.g = g; const lv = g.lv, L = (this.L = lv.length), G = (this.G = L + TRAS), o = new Float64Array(12), b = lv.blocks.find((q) => q.role === 'floor' && q.s0 < L && q.s1 >= L), y = b ? b.y0 + ((b.y1 - b.y0) * (L - b.s0)) / (b.s1 - b.s0) : 0; g.cu.at(G, 0, y, o, true);
    this.R = v3(o[3], o[4], o[5]); this.U = v3(o[6], o[7], o[8]); this.F = v3(o[9], o[10], o[11]); this.root.name = 'llegada'; this.root.position.set(o[0]!, o[1]!, o[2]!); this.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(this.R, this.U, this.F.clone().negate())); this.polvo = new THREE.Color(g.look.fog).lerp(new THREE.Color(g.look.fogSun), 0.4).multiplyScalar(g.look.sunI > 3 ? 0.7 : 0.4); { const c = this.polvo, gris = c.r * 0.3 + c.g * 0.6 + c.b * 0.1; c.lerp(new THREE.Color(gris * 1.08, gris, gris * 0.9), 0.65); }
    const r = mulberry(lv.index * 91 + 7), K = g.look, M: Part[] = [], put = (to: Part[], slot: string, q: THREE.BufferGeometry, tint?: number) => to.push({ slot, g: prep(q, r()), tint });
    // marco: dos torres con contrafuertes, dintel y corona. Baja hasta perderse en la niebla
    for (const d of [-1, 1]) {
      put(M, K.side, box(34, 170, 40, v3(62 * d, -75, 0)), K.sideTint); put(M, K.side, box(29, 58, 34, v3(59.5 * d, 39, 0)), K.sideTint); put(M, K.side, box(25, 62, 29, v3(57.5 * d, 98, 0)), K.sideTint); put(M, 'steel', box(33, 5, 38, v3(60 * d, 68, 0)), 0x8a8780); put(M, K.trim, box(38, 4, 44, v3(62 * d, 9, 0))); put(M, 'metal_plate', box(6, 134, 13, v3(45 * d, 62, 0)), 0x5a5854);
      for (const z of [-1, 1]) { put(M, 'glow2', box(0.9, 118, 0.7, v3(42.6 * d, 63, 6.7 * z))); for (const x of [51, 59, 67]) put(M, 'metal_plate', box(2.6, 116, 3, v3(x * d, 66, 17.4 * z)), 0x6d6a66); for (let i = 0; i < 6; i++) put(M, i % 2 ? 'glow' : 'glow2', box(5, 0.9, 0.8, v3(59 * d, 18 + i * 9, 17.4 * z))); }
      put(M, 'metal_plate', beam(v3(70 * d, 92, 0), v3(116 * d, -90, 0), 11, 16), 0x77736c); put(M, 'steel', beam(v3(72 * d, 50, 0), v3(100 * d, -26, 0), 5, 8), 0x8a8780); for (let i = 0; i < 9; i++) put(M, 'rust', box(3 + r() * 4, 2 + r() * 5, 3, v3((52 + r() * 18) * d, 14 + r() * 100, (r() < 0.5 ? -1 : 1) * 17.6)));
    }
    put(M, K.side, box(150, 17, 36, v3(0, 136, 0)), K.sideTint); put(M, 'metal_plate', box(132, 7, 42, v3(0, 126, 0)), 0x6d6a66); put(M, K.trim, box(156, 3, 40, v3(0, 146, 0))); for (let i = -3; i <= 3; i++) put(M, 'metal_plate', box(9, 24 - Math.abs(i) * 4, 15, v3(i * 21, 158 - Math.abs(i) * 2, 0)), 0x7d7a74); for (const z of [-1, 1]) for (let i = 0; i < 9; i++) put(M, 'glow', box(8, 1.3, 0.8, v3(-52 + i * 13, 126, 21.4 * z)));
    // umbral y muelle de salida: la pista sigue al otro lado, ya a salvo
    put(M, 'steel', box(92, 4, 15, v3(0, -2.2, 0)), 0x7c7973); put(M, 'metal_plate', box(46, 3.4, 172, v3(0, -1.85, -76)), K.deckTint); put(M, K.side, box(26, 9, 150, v3(0, -8, -76)), K.sideTint); for (const d of [-1, 1]) { put(M, K.trim, box(1.6, 1.5, 172, v3(23 * d, 0.1, -76))); put(M, 'glow2', box(0.6, 0.4, 168, v3(21.4 * d, -0.05, -77))); for (let i = 0; i < 4; i++) { put(M, 'metal_plate', box(2.4, 13, 2.4, v3(25 * d, 5, -24 - i * 40)), 0x6d6a66); put(M, 'glow', box(2.7, 1.2, 2.7, v3(25 * d, 12, -24 - i * 40))); } }
    for (let i = 0; i < 8; i++) for (const d of [-1, 1]) put(M, 'glow', beam(v3(7 * d, -0.12, -17 - i * 18), v3(0.4 * d, -0.12, -24 - i * 18), 1.1, 0.12));
    this.add(M, 20, 10); this.monta(r); this.root.add(this.puerta); this.grieta(r);
    for (const q of this.root.children as any[]) if (q.isMesh) { q.userData.lejos = true; casts(q); } this.root.traverse((q: any) => { if (q.isMesh) { q.castShadow = false; q.receiveShadow = q.name === 'colosal'; q.geometry.computeBoundingSphere(); } });
    const S = { signal: this.stop.signal, capture: true }; addEventListener('keydown', (e) => { const A = g.store.settings.keys; if (this.on && !e.repeat && (this.t > 0.5 || e.code === 'Enter' || e.code === 'Escape' || A.restart.includes(e.code))) this.salta = true; }, S); addEventListener('pointerdown', () => { if (this.on && this.t > 0.3) this.salta = true; }, S); this.pon(ALTO);
  }
  /** La hoja: lo que mira a la nave va en malla fina para poder abollarla; el resto son bloques. */
  private monta(r: () => number) {
    const P: Part[] = [], K = this.look, put = (slot: string, q: THREE.BufferGeometry, tint?: number) => P.push({ slot, g: prep(q, r()), tint }), fino = (w: number, h: number, d: number, x: number, y: number, z: number, nx: number, ny: number) => new THREE.BoxGeometry(w, h, d, nx, ny, 1).translate(x, y, z);
    put('metal_plate', box(87, 66, 4.6, v3(0, 33, 0.4)), 0x8a867e); put('metal_plate', new THREE.PlaneGeometry(87, 66, 42, 32).rotateY(Math.PI).translate(0, 33, -2.6), 0xb4aea2);
    for (let i = 0; i < 6; i++) { put('steel', fino(86, 2.4, 2.2, 0, 7.5 + i * 10.6, -3.5, 42, 1), 0x9a958c); put('steel', box(86, 2.6, 2.6, v3(0, 7.5 + i * 10.6, 3.6)), 0x9a958c); } for (let i = 0; i < 8; i++) { put('metal_painted', fino(2, 62, 1.5, -38.5 + i * 11, 33, -3.2, 1, 30), K.line); put('metal_plate', box(2.4, 62, 2, v3(-38.5 + i * 11, 33, 3.3)), 0x77736c); }
    for (const z of [-1, 1]) { for (let i = 0; i < 20; i++) put('metal_painted', box(4.3, 3.6, 0.7, v3(-41 + i * 4.32, 2.3, z < 0 ? -3 : 3)), i % 2 ? 0x17171a : 0xe0a21c); put(z < 0 ? 'glow2' : 'glow', fino(84, 0.8, 0.6, 0, 4.9, z < 0 ? -3 : 3.1, 42, 1)); }
    for (const z of [1]) { put(K.trim, new THREE.TorusGeometry(13, 1.5, 6, 32).translate(0, 33, 4 * z)); put('metal_painted', new THREE.CylinderGeometry(10, 10, 2.6, 28).rotateX(Math.PI / 2).translate(0, 33, 3.8 * z), K.line); put('glow', new THREE.TorusGeometry(8, 0.5, 5, 28).translate(0, 33, 5.4 * z)); for (let i = 0; i < 6; i++) put('steel', beam(v3(0, 33, 4.6 * z), v3(Math.cos(i * 1.047) * 19, 33 + Math.sin(i * 1.047) * 19, 4.4 * z), 1.9), 0x9a958c); }
    for (let i = 0; i < 15; i++) put('steel', new THREE.ConeGeometry(2.7, 6, 4).rotateX(Math.PI).translate(-40.6 + i * 5.8, -2.2, 0), 0xa8a298); this.add(P, 13, 0, this.puerta); const m = (this.chapa = this.puerta.children[0] as THREE.Mesh), p = m.geometry.attributes.position!; this.rest = (p.array as Float32Array).slice(); this.dz = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) if (this.rest[i * 3 + 2]! < -2.3 && this.rest[i * 3 + 1]! > 0.2) { const d = bollo(this.rest[i * 3]!, this.rest[i * 3 + 1]!); if (Math.abs(d[2]) > 0.02) { this.dz.set(d, i * 3); this.idx.push(i - (i % 3)); } } this.idx = [...new Set(this.idx)]; (p as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  }
  /** La raja y los haces de los focos que se cuelan por ella: un solo dibujo, a la vista solo tras el golpe. */
  private grieta(r: () => number) {
    const P: number[] = [], A: number[] = [], tri = (...q: [P3, number][]) => { for (const [p, a] of q) { P.push(p.x, p.y, p.z); A.push(a); } }, quad = (a: P3, b: P3, c: P3, d: P3, i: number, j: number) => tri([a, i], [b, i], [c, j], [a, i], [c, j], [d, j]);
    GRIETAS.forEach((G, n) => {
      const pts: P3[] = []; for (let i = 0; i + 1 < G.length; i++) { const [a, b] = [G[i]!, G[i + 1]!]; for (let k = 0; k < 3; k++) { const u = k / 3, x = lerp(a[0], b[0], u) + (k ? (r() - 0.5) * 1.4 : 0), y = lerp(a[1], b[1], u) + (k ? (r() - 0.5) * 1.4 : 0); const d = bollo(x, y); pts.push(v3(x + d[0], y + d[1], -4.2 - d[2])); } } const N = pts.length, w = pts.map((_, i) => (n ? 0.62 * (1 - i / N) : 1.35 * Math.sin((Math.PI * (i + 0.4)) / N) ** 0.6) * (0.45 + r() * 0.8)), no = pts.map((p, i) => { const q = pts[Math.min(N - 1, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!); return v3(-q.y, q.x, 0).normalize(); });
      for (let i = 0; i + 1 < N; i++) { const s = (j: number, k: number) => pts[j]!.clone().addScaledVector(no[j]!, w[j]! * k); quad(s(i, -1), s(i, 1), s(i + 1, 1), s(i + 1, -1), 9, 9); quad(s(i, 1), s(i + 1, 1), s(i + 1, 2.8), s(i, 2.8), 0.9, 0); quad(s(i, -1), s(i + 1, -1), s(i + 1, -2.8), s(i, -2.8), 0.9, 0); }
      if (n < 3) for (const d of [-1, 1]) { const foco = v3(17 * d, 35, 16); for (let i = 0; i + 1 < N; i++) { if (Math.abs(pts[i]!.x - foco.x) > 24 || r() < 0.3) continue; const largo = 26 + r() * 34, e = (j: number) => pts[j]!.clone().add(pts[j]!.clone().sub(foco).normalize().multiplyScalar(largo)); const q = 0.12 + r() * 0.24, m = pts[i]!.clone().lerp(pts[i + 1]!, 0.5), f = e(i).lerp(e(i + 1), 0.5); tri([pts[i]!, 0], [m, q], [f, 0], [pts[i]!, 0], [f, 0], [e(i), 0], [m, q], [pts[i + 1]!, 0], [e(i + 1), 0], [m, q], [e(i + 1), 0], [f, 0]); } }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aLuz', new THREE.BufferAttribute(new Float32Array(A), 1)); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; m.colorNode = vec4(vec3(1, 0.62, 0.3).mul(attribute('aLuz', 'float')).mul(this.uLuz).mul(sin(time.mul(31)).mul(0.14).add(0.9)), 1); this.owned.push(g, m); this.luz = new THREE.Mesh(g, m); this.luz.name = 'raja'; this.luz.visible = false; this.puerta.add(this.luz);
  }
  override dispose() { super.dispose(); this.stop.abort(); this.on = false; this.cb = null; }
  private pon(y: number, z = 0) { this.puerta.position.set(0, y, z); }
  private abolla(k: number) { if (Math.abs(k - this.k) < 0.004) return; this.k = k; const p = this.chapa.geometry.attributes.position!, n = this.chapa.geometry.attributes.normal!, a = p.array as Float32Array, q = n.array as Float32Array; for (const i of this.idx) { for (let j = i * 3; j < i * 3 + 9; j += 3) { a[j] = this.rest[j]! + this.dz[j]! * k; a[j + 1] = this.rest[j + 1]! + this.dz[j + 1]! * k; a[j + 2] = this.rest[j + 2]! - this.dz[j + 2]! * k; } const o = i * 3, ax = a[o + 3]! - a[o]!, ay = a[o + 4]! - a[o + 1]!, az = a[o + 5]! - a[o + 2]!, bx = a[o + 6]! - a[o]!, by = a[o + 7]! - a[o + 1]!, bz = a[o + 8]! - a[o + 2]!; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; for (let j = i; j < i + 3; j++) { q[j * 3] = x; q[j * 3 + 1] = y; q[j * 3 + 2] = z; } } p.needsUpdate = n.needsUpdate = true; this.luz.position.z = -(k - 1) * 13; }
  /** Todo como antes de llegar: portón abierto y sin una abolladura. */
  reset() { if (this.on && this.g['hunter']) this.g['hunter'].mando = this.mando0; for (const f of this.focos) f.visible = true; this.focos = []; this.on = this.yendo = this.salta = this.vista = this.corta = false; this.cb = null; this.abolla(0); this.luz.visible = false; this.uLuz.value = 0; }
  /** Se ha cruzado la meta. Al acabar la escena, o en cuanto se pulse algo, llama a `cb`. */
  cierra(cb: () => void) {
    const g = this.g, H = g['hunter'], S = g.st; if (Math.abs(S.s - this.L) > 40) { setTimeout(cb, 1500); return; } // mapas recortados de las pruebas: la meta no está aquí
    this.reset(); this.on = true; this.cb = cb; this.t = this.hechos = 0; this.h0 = this.puerta.position.y; this.hay = !!H && (g.store.settings.raiders || !!g.huida); /* aunque un barril cerca de la meta la tuviera lejos: aquí llega siempre */ this.mando0 = H?.mando ?? null; this.hs0 = S.s - (H?.d ?? 0); H?.root.traverse((q) => { if (q.name === 'foco') this.focos.push(q); }); this.pads = new Set(this.botones());
    this.cam0.copy(this.w(clamp(S.x + (S.x > 0 ? -5.5 : 5.5), -17, 17), 2.7, -CAMARA)); /* la nave le pasa rozando */ g.audio.event({ t: 'crujido', pan: 0, dist: 6 } as any);
  }
  private *botones() { let i = 0; for (const p of navigator.getGamepads?.() ?? []) { i++; if (p) for (let b = 0; b < p.buttons.length; b++) if (p.buttons[b]!.pressed) yield `${i}.${b}`; } }
  private w(x: number, y: number, z: number) { return this.root.localToWorld(v3(x, y, z)); }
  private suena(t: string, dist: number, pan = 0) { this.g.audio.event({ t, pan, dist } as any); }
  /** Cada fotograma, antes de colocar a la Cosechadora. */
  update(dt: number, s: number) {
    this.root.visible = s > this.L - 3200; if (!this.on) { this.pon(lerp(ALTO, BAJO, suave((s - this.L + 460) / 460))); return; } const g = this.g, st = g.st, H = g['hunter']; this.t += dt; const t = this.t;
    if (t > 0.5) for (const b of this.botones()) if (!this.pads.has(b)) this.salta = true; if (t > 0.5) this.pads = new Set(this.botones());
    if ((this.salta || t > (this.hay ? FIN : 1.9)) && !this.yendo) { this.yendo = true; const cb = this.cb; setTimeout(() => { if (!this.on || this.cb !== cb) return; this.reset(); g.camInit = true; cb?.(); }, 0); }
    st.v = damp(st.v, 86, 7, dt); const cae = clamp((t - 0.1) / (CIERRE - 0.1), 0, 1), tras = t - CIERRE, tiembla = t > GOLPE ? Math.sin(t * 90) * 0.4 * Math.exp(-(t - GOLPE) * 5) : 0; this.pon(tras < 0 ? this.h0 * (1 - cae * cae) : Math.max(0, Math.sin(tras * 20) * 0.9 * Math.exp(-tras * 9)), tiembla);
    if (t > CORTE) g['bx'].glow(this.w(0, 15, -36), 0xffd8b0, 2400); /* los focos del muelle: la única luz de destello, que ya existe */ if (this.hechos < 1 && t >= CIERRE) { this.hechos = 1; this.portazo(); } if (!this.hay || !H) return;
    // la máquina llega lanzada, se clava en la chapa, coge aire y vuelve a empujar
    const a = this.G - FAUCE, hs = t < GOLPE ? lerp(this.hs0, a, (t / GOLPE) ** 1.6) : a + 6.5 * this.k - 6 * Math.sin(Math.PI * clamp((t - GOLPE - 0.12) / (OTRO - GOLPE - 0.12), 0, 1)); H.mando = H.d = Math.max(1, st.s - hs); H['next'] = 9; for (const f of this.focos) f.visible = t < CIERRE - 0.2 || t >= GOLPE;
    if (t >= GOLPE) { const u = t - GOLPE, v = t - OTRO; this.abolla(v < 0 ? Math.min(1, u / 0.07) * (1 + 0.16 * Math.exp(-u * 9) * Math.cos(u * 40)) : 1 + 0.2 * Math.min(1, v / 0.06) * (1 + 0.5 * Math.exp(-v * 9) * Math.cos(v * 40))); this.luz.visible = true; this.uLuz.value = Math.min(1, u / 0.05) * (0.34 + 1.1 * Math.exp(-u * 6)) + (v > 0 ? 0.1 + 0.9 * Math.exp(-v * 6) : 0); }
    if (this.hechos < 2 && t >= GOLPE) { this.hechos = 2; this.embestida(1); } if (this.hechos < 3 && t >= OTRO) { this.hechos = 3; this.embestida(0.55); }
    if (t > GOLPE) { const G = GRIETAS[Math.floor(Math.random() * 3)]!, q = G[Math.floor(Math.random() * G.length)]!; g.parts!.emit({ p: this.w(q[0], q[1], -6 - bollo(q[0], q[1])[2]), n: 1100 * dt, v: this.F.clone().multiplyScalar(12), vel: 10, spread: 0.8, color: CHISPA, size: 0.34, life: 1, grav: 22, drag: 0.5, stretch: 0.03 }); }
  }
  /** El portón toca el suelo: cortina de polvo que sale rodando y chispas en las guías. */
  private portazo() {
    const g = this.g, P = g.parts!, { F, U } = this; g.shake += 1.2; this.suena('ram', 3); this.suena('collapse', 8); this.suena('boom', 16);
    for (let i = 0; i < 11; i++) P.emit({ p: this.w(-42 + i * 8.4, 0.8, -4), n: 90, v: F.clone().multiplyScalar(26).addScaledVector(U, 4), vel: 9, spread: 3.5, color: this.polvo, alpha: 0.42, size: 5, life: 1.9, drag: 1.3 });
    for (const d of [-1, 1]) for (const y of [2, 14]) P.emit({ p: this.w(41.5 * d, y, -5), n: 420, v: U.clone().multiplyScalar(9).addScaledVector(F, 9).addScaledVector(this.R, -8 * d), vel: 15, spread: 1.6, color: CHISPA, size: 0.36, life: 1, grav: 24, drag: 0.5, stretch: 0.03 });
  }
  /** La máquina contra la chapa. */
  private embestida(k: number) {
    const g = this.g, P = g.parts!, { F, U, R } = this; g.shake += 2.1 * k; this.suena('boom', k < 1 ? 14 : 2); this.suena('ram', k < 1 ? 6 : 0, 0.25); this.suena(k < 1 ? 'bramido' : 'collapse', 6); if (k === 1) { this.suena('crujido', 4); g.pipe.uFlash.value.set(1, 0.72, 0.42, 0.22); } g.shock(this.w(0, 24, -12), 5 * k); g['bx'].glow(this.w(0, 22, -26), 0xffa050, 5200 * k);
    for (const [n, G] of GRIETAS.entries()) for (let i = 0; i < G.length; i += n ? 2 : 1) { const [x, y] = G[i]!; P.emit({ p: this.w(x, y, -6 - bollo(x, y)[2]), n: 150 * k, v: F.clone().multiplyScalar(26).addScaledVector(U, 5).addScaledVector(R, x * 0.5), vel: 19, spread: 1, color: CHISPA, size: 0.4, life: 1.5, grav: 22, drag: 0.45, stretch: 0.032 }); }
    for (let i = 0; i < 7; i++) P.emit({ p: this.w(-39 + i * 13, 63, -4), n: 45 * k, v: F.clone().multiplyScalar(10).addScaledVector(U, -5), vel: 7, spread: 3, color: this.polvo, alpha: 0.45, size: 4.6, life: 1.8, grav: 6, drag: 1.1 }); for (const d of [-1, 1]) for (const y of [8, 26, 46]) P.emit({ p: this.w(43 * d, y, -5), n: 110 * k, v: F.clone().multiplyScalar(15).addScaledVector(R, -6 * d), vel: 7, spread: 2.6, color: this.polvo, alpha: 0.42, size: 4.2, life: 1.7, drag: 1.2 }); if (k === 1) for (const d of [-1, 1]) detonate(g.blasts, g['bx'], this.w(42 * d, 40, -5), 1.5, F.clone().multiplyScalar(10), U);
    g.debris.burst(this.w(0, 26, -16), F.clone().multiplyScalar(34).addScaledVector(U, 8), Math.round(16 * k), 17, 1.5, 9, true);
  }
  /** Plano fijo al otro lado, a ras de muelle: la nave sale de debajo del portón hacia ti y, detrás, se cierra. Devuelve false mientras manda la cámara de siempre. */
  camara(cam: THREE.PerspectiveCamera) {
    this.corta = false; if (!this.on || this.t < CORTE) return false; const g = this.g; if (!this.vista) { this.vista = this.corta = true; g['tun'] = 0; g.pipe.uSpeedFx.value = 0; g.ui.hudVisible(false); } const t = this.t, u = Math.max(0, t - GOLPE), j = g.shake * 0.4 * g.store.settings.shake, a = g.time * 38, z = suave((t - CORTE) / (FIN - CORTE)); cam.position.copy(this.cam0).addScaledVector(this.F, this.hay ? -5 * z : 0).addScaledVector(this.R, (Math.sin(a) + Math.sin(a * 1.73)) * 0.5 * j).addScaledVector(this.U, (Math.sin(a * 1.31 + 2) + Math.cos(a * 2.1)) * 0.5 * j); cam.up.copy(this.U); cam.lookAt(this.w(0, 24 + z * 2, -4)); cam.rotateZ(Math.sin(a * 0.83) * g.shake * 0.012 * g.store.settings.shake);
    const fov = clamp((60 - 7 * z + (this.hay && t > GOLPE ? 5 * Math.exp(-u * 7) : 0)) * Math.max(1, 1.5 / cam.aspect), 30, 85); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true); return true;
  }
}
