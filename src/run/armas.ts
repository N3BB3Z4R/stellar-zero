// Armas de La Huida. Disparan solas, pero quien manda es tu vuelo: rebote perfecto, roce, caída larga y turbo. Todo se crea al cargar y pasa por warm(); en carrera solo se mueven matrices y números.
// Colores: lo nuestro es cian, blanco y violeta, también la lanza; lo de ellos, naranja y rojo. Así se lee de un vistazo de quién es cada disparo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Blasts, type Ctx, detonate } from '../fx/blast.ts';
import { Cintas, Faros } from '../fx/faros.ts';
import type { Raiders } from '../fx/raiders.ts';
import { scorch } from '../render/materials.ts';
import { BUCKET, blockOffset, topAt } from '../sim/sim.ts';
import type { Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { ArmasFusion } from './armasFusion.ts';
import { type Equipo, type ModId, cifra, efecto, nivel } from './mods.ts';
import { type RGB, Trazos } from './trazos.ts';
const { abs, attribute, atan, dot, float, fract, length, mix, mx_noise_float, normalView, positionGeometry, positionLocal, positionViewDirection, pow, sin, smoothstep, time, uniform, uv, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Marco = { p: P3; F: P3; R: P3; U: P3 }; type Blanco = ReturnType<Raiders['blancos']>[number];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a: number, b: number) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp;
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), CERO = new THREE.Matrix4().makeScale(0, 0, 0), COL = new THREE.Color(), AZUL: RGB = [3, 8, 14], VIOLETA: RGB = [6, 6, 17], ORO: RGB = [15, 6, 2.2], VERDE: RGB = [2, 13, 6], BLANCO: RGB = [13, 13, 14], CLARO: RGB = [8, 11, 15], C = (c: RGB, k = 1) => new THREE.Color(c[0] * k, c[1] * k, c[2] * k);
const NC = 24, NM = 8, ND = 3, NA = 6, NT = 44, SITIOS = [[-4.7, 2.5, 1.6], [4.7, 2.5, 1.6], [-7, 4.6, -0.6]] as const;

/** Pinta una pieza de un color (y brillo propio) para poder unir muchas en una sola malla. */
export function tinta(g: THREE.BufferGeometry, c: number, e = 0): THREE.BufferGeometry { const n = g.index ? g.toNonIndexed() : g, k = n.attributes.position!.count, q = new THREE.Color(c), d = new Float32Array(k * 4); for (let i = 0; i < k; i++) d.set([q.r, q.g, q.b, e], i * 4); n.setAttribute('aT', new THREE.BufferAttribute(d, 4)); return n; }
/** Chapa pintada con desconchones, óxido y mugre; `borde` la separa del fondo cuando va lejos o deprisa. */
export function chapa(borde = 0.9) {
  const m = new THREE.MeshStandardNodeMaterial(), aT: V = attribute('aT', 'vec4'), g: V = positionGeometry, frio: V = smoothstep(1.2, 0.2, aT.w), roce: V = smoothstep(0.24, 0.5, mx_noise_float(g.mul(vec3(17, 23, 9)))).mul(frio), oxido: V = smoothstep(0.1, 0.55, mx_noise_float(g.mul(4.3).add(7))).mul(frio), mugre: V = mx_noise_float(g.mul(2.6)).mul(0.3).add(0.78);
  m.colorNode = mix(mix(aT.xyz.mul(mugre), vec3(0.15, 0.062, 0.026), oxido.mul(0.75)), vec3(0.5, 0.48, 0.45), roce.mul(0.7)); m.roughnessNode = mix(float(0.5), float(0.86), oxido).sub(roce.mul(0.2)); m.metalnessNode = float(0.45).add(roce.mul(0.5)).sub(oxido.mul(0.3));
  m.emissiveNode = aT.xyz.mul(aT.w).mul(sin(time.mul(9)).mul(0.2).add(1)).add(aT.xyz.mul(pow(abs(dot(normalView, positionViewDirection)).oneMinus(), 3)).mul(borde)); return m;
}

export interface Mundo { raiders: Raiders; blasts: Blasts; bx: Ctx; lv: Level; cu: Curve; suena(t: string, pan: number, dist: number): void; tiembla(k: number): void; nota(texto: string, tipo?: string): void; usa(m: ModId): void; /** aleja a la Cosechadora */ empuja(m: number, p: P3): void; /** metros a los que va, o null si no está */ maquina(): number | null }
interface Cohete { on: boolean; t: number; d: number; a: P3; m: P3; n: P3; b: P3; r: Blanco | null; p: P3; w: number; dano: number }
interface Mina { f: 0 | 1 | 2; t: number; s0: number; x0: number; y0: number; s1: number; x1: number; y1: number; p: P3; g: number }
interface Aro { t: number; d: number; r: number; c: RGB; frente: boolean; quieto: P3 | null; b: THREE.Matrix4 }
interface Bala { on: boolean; t: number; d: number; a: P3; b: P3; r: Blanco | null; dano: number; /** del cañón: más larga y clara */ larga: boolean }

export class Armas {
  g = new THREE.Group(); private faros = new Faros(); private cintas = new Cintas(NC, new THREE.Color(0.35, 0.8, 1.5), 16); private trazos = new Trazos(); private mc: THREE.InstancedMesh; private mm: THREE.InstancedMesh; private md: THREE.InstancedMesh; private ma: THREE.InstancedMesh; private mv: THREE.InstancedMesh; private esfera: THREE.Mesh; private uE = uniform(0); private uG = uniform(0);
  private co: Cohete[] = []; private mi: Mina[] = []; private ar: Aro[] = []; private ba: Bala[] = []; private dr = SITIOS.map((q) => ({ o: v3(...q), v: v3(), p: v3(), t: Math.random(), n: 0, r: null as Blanco | null, giro: 0 }));
  private m!: Mundo; private e: Equipo = {}; private a12 = new Float64Array(12); private t = 0; private cola: { n: number; dano: number } = { n: 0, dano: 6 }; private colaT = 0; private espera = 0; private tc = 2; private ta = 1.4; private tm = 3; private lado = 1; private ie = 0; private ultimo: State | null = null;
  private lz = { r: null as Blanco | null, p: v3(), k: 0, calor: 0, tick: 0, frio: false }; private arco = { t: 0, n: [] as { r: Blanco; p: P3 }[] }; private esc = 0; private tk = 0; private nk = 0; /** Vueltas del cañón rotativo, de 0 a 1. */ giro = 0; fusion = new ArmasFusion(this.trazos, this.faros, (r, k) => this.pega(r, k));
  constructor() {
    const metal = chapa();
    const inst = (g: THREE.BufferGeometry, mt: THREE.Material, n: number, orden = 0) => { const o = new THREE.InstancedMesh(g, mt, n); o.frustumCulled = false; o.castShadow = false; o.renderOrder = orden; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) o.setMatrixAt(i, CERO); this.g.add(o); return o; };
    this.mc = inst(mergeGeometries([tinta(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8).rotateX(Math.PI / 2), 0xe9eef0), tinta(new THREE.ConeGeometry(0.1, 0.34, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.56), 0x2f7bd0, 1), tinta(new THREE.BoxGeometry(0.5, 0.03, 0.2).translate(0, 0, 0.3), 0x24313a), tinta(new THREE.BoxGeometry(0.03, 0.5, 0.2).translate(0, 0, 0.3), 0x24313a)])!, metal, NC);
    { const p: THREE.BufferGeometry[] = [tinta(new THREE.IcosahedronGeometry(0.62, 1), 0x2b3a40), tinta(new THREE.TorusGeometry(0.64, 0.09, 6, 18).rotateX(Math.PI / 2), 0x49ff9a, 5)]; for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7]] as const) p.push(tinta(new THREE.ConeGeometry(0.12, 0.42, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(x, y, z).normalize())).translate(x * 0.72, y * 0.72, z * 0.72), 0xd8d2c4)); this.mm = inst(mergeGeometries(p)!, metal, NM); }
    { const p: THREE.BufferGeometry[] = [tinta(new THREE.SphereGeometry(0.42, 14, 10).scale(1, 0.72, 1.25), 0xdfe6e8), tinta(new THREE.BoxGeometry(0.5, 0.16, 1.1).translate(0, 0.24, 0.1), 0xc2371c), tinta(new THREE.SphereGeometry(0.17, 10, 8).translate(0, 0, 0.5), 0x4fc8ff, 7), tinta(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 7).rotateX(Math.PI / 2).translate(0, -0.26, -0.55), 0x1c262b)]; for (const d of [-1, 1]) p.push(tinta(new THREE.TorusGeometry(0.4, 0.06, 6, 18).rotateX(Math.PI / 2).translate(d * 0.95, 0.06, 0), 0x26343b), tinta(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 16).translate(d * 0.95, 0.06, 0), 0x3fa6dd, 1.4), tinta(new THREE.BoxGeometry(0.62, 0.07, 0.16).translate(d * 0.48, 0.04, 0), 0x9aa6aa)); this.md = inst(mergeGeometries(p)!, metal, ND); }
    // aro: frente de la onda, con la cola hacia dentro y vetas que giran
    const am = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); am.fog = false; { const q: V = uv().sub(0.5).mul(2), r: V = length(q), an: V = atan(q.y, q.x), vetas: V = mx_noise_float(vec3(an.mul(9), r.mul(2.2).sub(time.mul(3)), 0)).mul(0.55).add(0.75); am.colorNode = vec4(vec3(1).mul(smoothstep(1, 0.965, r)).mul(smoothstep(0.93, 0.97, r).mul(1.5).add(pow(smoothstep(0.35, 0.97, r), 3).mul(0.4).mul(vetas))), float(1)); }
    this.ma = inst(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), am, NA, 5); for (let i = 0; i < NA; i++) this.ma.setColorAt(i, COL.setRGB(0, 0, 0));
    const vm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); vm.fog = false; vm.colorNode = vec4(vec3(1).mul(pow(abs(dot(normalView, positionViewDirection)).oneMinus(), 5)).mul(smoothstep(1, 0.1, positionLocal.y)).mul(0.5), float(1)); this.mv = inst(new THREE.SphereGeometry(1, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), vm, NA, 5); for (let i = 0; i < NA; i++) this.mv.setColorAt(i, COL.setRGB(0, 0, 0));
    // burbuja: red de hexágonos que solo se marca en el contorno, y entera un instante al ganarla o perderla
    const em = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); em.fog = false; { const s: V = vec2(1, 1.7320508), q: V = uv().mul(vec2(26, 15)), h1: V = fract(q.div(s)).sub(0.5).mul(s), h2: V = fract(q.sub(s.mul(0.5)).div(s)).sub(0.5).mul(s), hc: V = abs(TSL.select(dot(h1, h1).lessThan(dot(h2, h2)), h1, h2) as V), red: V = smoothstep(0.42, 0.49, dot(hc, s.mul(0.5)).max(hc.x)), fr: V = pow(abs(dot(normalView, positionViewDirection)).oneMinus(), 3); em.colorNode = vec4(vec3(0.16, 0.55, 0.8).mul(fr.mul(red.mul(1.1).add(0.4)).mul(this.uE).add(red.mul(0.7).add(fr).mul(this.uG))), float(1)); }
    this.esfera = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), em); this.esfera.scale.set(3.3, 1.7, 3.5); this.esfera.frustumCulled = false; this.esfera.renderOrder = 4; this.g.add(this.esfera, this.faros.mesh, this.cintas.mesh, this.trazos.mesh); this.g.name = 'armas';
    for (let i = 0; i < NC; i++) this.co.push({ on: false, t: 0, d: 1, a: v3(), m: v3(), n: v3(), b: v3(), r: null, p: v3(), w: 0, dano: 6 }); for (let i = 0; i < NM; i++) this.mi.push({ f: 0, t: 0, s0: 0, x0: 0, y0: 0, s1: 0, x1: 0, y1: 0, p: v3(), g: Math.random() * 9 }); for (let i = 0; i < NA; i++) this.ar.push({ t: 1, d: 1, r: 1, c: AZUL, frente: false, quieto: null, b: new THREE.Matrix4() }); for (let i = 0; i < NT; i++) this.ba.push({ on: false, t: 0, d: 1, a: v3(), b: v3(), r: null, dano: 2, larga: false });
  }
  get mundo() { return this.m; }
  /** Mapa nuevo. */
  entra(m: Mundo) { this.m = m; this.limpia(); }
  equipa(e: Equipo) { this.e = e; this.fusion.equipa(e); }
  /** Vuelta al control o mapa nuevo: nada en el aire. */
  limpia() { for (const q of this.co) q.on = false; for (const q of this.mi) q.f = 0; for (const q of this.ar) q.t = 1; for (const q of this.ba) q.on = false; this.faros.limpia(); this.cintas.limpia(); this.cola.n = 0; this.lz.r = null; this.lz.k = 0; this.arco.t = 0; this.fusion.limpia(); this.tc = 1.5; this.ta = 1.2; this.tm = 3; for (const d of this.dr) d.r = null; }
  dispose() { this.g.removeFromParent(); this.faros.dispose(); this.cintas.dispose(); this.trazos.dispose(); for (const o of [this.mc, this.mm, this.md, this.ma, this.mv]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); o.dispose(); } this.esfera.geometry.dispose(); (this.esfera.material as THREE.Material).dispose(); }

  // --- gatillos: los llama la partida con lo que dice la simulación
  /** Roce: salva inmediata. Sin enjambre, dos cohetes. */
  roce() { const n = cifra(this.e, 'enjambre'); this.salva(Math.max(2, n)); }
  /** Rebote perfecto (o caída larga): onda que barre lo que haya cerca. */
  onda(c: Marco, r: number, dano: number, golpe = false) { const col = golpe ? ORO : AZUL; this.aro(c, r, 0.42, col); this.aro(c, r * 0.62, 0.3, BLANCO); this.m.bx.shock(c.p, 1.1); this.m.tiembla(0.3); this.m.suena('boom', 0, 16); for (const q of this.m.raiders.blancos(this.ultimo?.s ?? 0, -r, r + 6)) if (q.p.distanceTo(c.p) < r + 3) this.pega(q, dano); this.m.bx.P.emit({ p: c.p, n: 700, v: c.F.clone().multiplyScalar((this.ultimo?.v ?? 60) * 0.96).addScaledVector(c.U, 2), vel: r * 1.9, spread: 0.6, color: C(col, 0.7), size: 0.07, life: 0.5, drag: 1.4, stretch: 0.03 }); }
  /** Boca del warp, a la entrada y a la salida. */
  portal(c: Marco, sale: boolean) { this.aro(c, sale ? 13 : 9, 0.4, AZUL, true, !sale); this.aro(c, sale ? 7 : 5, 0.3, BLANCO, true, !sale); this.m.bx.shock(c.p, 1.6); this.faros.golpe(c.p.clone().addScaledVector(c.U, 0.6), c.F.clone().multiplyScalar(this.ultimo?.v ?? 60), 7, [9, 14, 20], 0.22, 1); if (sale) for (const q of this.m.raiders.blancos(this.ultimo?.s ?? 0, -14, 20)) if (q.p.distanceTo(c.p) < 18) this.pega(q, 16); }
  destello() { this.uG.value = 1; }
  private aro(c: Marco, r: number, d: number, col: RGB, frente = false, quieto = false) { const q = this.ar.reduce((a, b) => (b.t / b.d > a.t / a.d ? b : a)); q.t = 0; q.d = d; q.r = r; q.c = col; q.frente = frente; q.quieto = quieto ? c.p.clone().addScaledVector(c.U, 0.8) : null; }
  private salva(n: number, dano = 6) { this.cola.n = Math.min(18, this.cola.n + n); this.cola.dano = dano; this.espera = 4; }
  /** Parte del daño que notan los enemigos con nombre propio: toda en La Huida, poca en los mapas. */ rey = 1;
  private pega(r: Blanco, k: number) { this.m.raiders.golpea(r, r.k === 'boss' ? k * this.rey : k, this.ultimo!); }
  private pan(p: P3, c: Marco) { return clamp(p.clone().sub(c.p).dot(c.R) / 14, -1, 1); }

  /** Suelo firme bajo (s, x), con sus bordes. */
  private suelo(st: State, s: number, x: number, y: number) { const lv = this.m.lv; let r: { y: number; x0: number; x1: number } | null = null; for (const id of lv.bIndex[Math.floor(Math.max(0, s) / BUCKET)] ?? []) { const b = lv.blocks[id]!; if (b.role !== 'floor' || b.motion || b.trigger || s < b.s0 + 2 || s > b.s1 - 2) continue; const f = blockOffset(lv, st, b), h = topAt(b, s) + f.y; if (Math.abs(h - y) > 9 || x < b.x0 - 7 || x > b.x1 + 7) continue; if (!r || Math.abs(h - y) < Math.abs(r.y - y)) r = { y: h, x0: b.x0, x1: b.x1 }; } return r; }
  private at(s: number, x: number, y: number, o: P3) { this.m.cu.at(Math.max(0, s), x, y, this.a12, true); return o.set(this.a12[0]!, this.a12[1]!, this.a12[2]!); }

  update(dt: number, c: Marco, st: State, vivo: boolean, cam: P3) {
    dt = Math.min(dt, 0.033); this.t += dt; this.ultimo = st; const m = this.m, run = c.F.clone().multiplyScalar(st.v), nariz = c.p.clone().addScaledVector(c.F, 2.6).addScaledVector(c.U, 0.75), ritmo = st.turbo ? cifra(this.e, 'furia') : 1, todos = m.raiders.blancos(st.s, -40, 300), cerca = todos.filter((r) => r.t > 1.5 && r.s > st.s - 3 && r.s < st.s + 95);
    this.trazos.empieza(cam); this.cintas.arrastra(run.clone().multiplyScalar(0.86), dt);
    if (vivo && !st.dead) { this.enjambre(dt, c, st, cerca, ritmo); this.lanza(dt, c, st, cerca, nariz, run, ritmo); this.rayos(dt, c, st, cerca, nariz, run, ritmo); this.siembra(dt, c, st, ritmo); this.canon(dt, c, st, cerca, run, ritmo); if (ritmo > 2) this.arde(c, run); } else { this.lz.k = 0; this.cola.n = 0; this.giro = damp(this.giro, vivo ? 0 : 0.12, 1.6, dt); }
    this.fusion.update(dt, c, st, m, todos, vivo && !st.dead, ritmo); this.vuelan(dt, c, st, cam, run); this.minas(dt, c, st, todos, run); this.escolta(dt, c, st, cerca, run, vivo && !st.dead, ritmo); this.balas(dt, run, c); this.aros(dt, c); this.viaje(c, st);
    const extra = vivo && !st.dead && st.shield > 100; this.uE.value = damp(this.uE.value, extra ? 1 : 0, 6, dt); this.uG.value = Math.max(0, this.uG.value - dt * 1.8); this.esfera.visible = this.uE.value + this.uG.value > 0.02 && !st.dead; this.esfera.position.copy(c.p).addScaledVector(c.U, 0.75); this.esfera.quaternion.setFromRotationMatrix(M4.makeBasis(c.R, c.U, c.F.clone().negate()));
    this.trazos.acaba(); this.cintas.flush(); this.faros.update(dt);
  }

  // --- enjambre
  private enjambre(dt: number, c: Marco, st: State, cerca: Blanco[], ritmo: number) {
    const n = cifra(this.e, 'enjambre'); if (n) { this.tc -= dt * ritmo; if (this.tc < 0) { if (cerca.length) { this.tc = 4; this.salva(n, 5 + nivel(this.e, 'enjambre')); this.m.usa('enjambre'); } else this.tc = 0.25; } }
    if (!this.cola.n) return; this.colaT -= dt; if (!cerca.length) { this.espera -= dt; if (this.espera < 0) this.cola.n = 0; return; } if (this.colaT > 0) return; this.colaT = 0.045; const q = this.co.find((z) => !z.on); if (!q) return; this.cola.n--;
    const r = cerca[this.cola.n % cerca.length]!, d = (this.lado = -this.lado); q.on = true; q.t = 0; q.d = rnd(0.62, 0.9); q.r = r; q.w = rnd(0, 6.28); q.dano = this.cola.dano; q.a.copy(c.p).addScaledVector(c.R, d * 1.6).addScaledVector(c.U, 0.6); q.p.copy(q.a); q.b.copy(r.p); q.m.copy(q.a).addScaledVector(c.R, d * rnd(5, 13)).addScaledVector(c.U, rnd(3, 11)).addScaledVector(c.F, rnd(4, 13)); q.n.copy(r.p).addScaledVector(c.R, rnd(-9, 9)).addScaledVector(c.U, rnd(5, 12)).addScaledVector(c.F, -rnd(4, 12)); this.faros.golpe(q.a, c.F.clone().multiplyScalar(st.v), 1.3, [6, 10, 15], 0.09); this.m.suena('pasa', d * 0.4, 7);
  }
  private vuelan(dt: number, c: Marco, st: State, cam: P3, run: P3) {
    let hay = false; this.co.forEach((q, i) => {
      if (!q.on) { this.mc.setMatrixAt(i, CERO); this.cintas.quita(i); return; } hay = true; q.t += dt / q.d; for (const z of [q.a, q.m, q.n]) z.addScaledVector(run, dt); if (q.r?.on) q.b.copy(q.r.p); else q.b.addScaledVector(run, dt);
      const u = clamp(q.t, 0, 1), e = u * u * (1.5 - 0.5 * u), n = 1 - e, was = q.p.clone().addScaledVector(run, dt), gira = Math.sin(u * Math.PI) * 1.3; q.p.copy(q.a).multiplyScalar(n * n * n).addScaledVector(q.m, 3 * n * n * e).addScaledVector(q.n, 3 * n * e * e).addScaledVector(q.b, e * e * e).addScaledVector(c.R, Math.cos(q.t * 15 + q.w) * gira).addScaledVector(c.U, Math.sin(q.t * 15 + q.w) * gira);
      const d = q.p.clone().sub(was); if (d.lengthSq() > 1e-6) Q.setFromUnitVectors(v3(0, 0, -1), d.normalize()); this.mc.setMatrixAt(i, M4.compose(q.p, Q, v3(1.7, 1.7, 1.7))); this.cintas.pon(i, q.p, cam, 2.3, 0.19); this.faros.pon(q.p, 1.15, [6, 11, 17], 1); if ((i + Math.floor(this.t * 60)) % 3 === 0) this.m.bx.P.emit({ p: q.p, n: 9, v: run.clone().multiplyScalar(0.8), vel: 0.8, spread: 0.12, color: new THREE.Color(0.55, 0.6, 0.66), alpha: 0.26, size: 0.42, life: 0.8, drag: 1.4 });
      if (q.t >= 1) { q.on = false; this.revienta(q.b, run, c, 0.42); if (q.r?.on && q.r.mode !== 2) this.pega(q.r, q.dano); }
    }); this.mc.visible = hay; this.mc.instanceMatrix.needsUpdate = true; void st;
  }
  /** Impacto: una explosión completa de cada tres; las otras, fogonazo y chispas, que con nueve cohetes a la vez es lo que se ve. El fuego se queda atrás enseguida, para no tapar la pista. */
  private revienta(p: P3, run: P3, c: Marco, k: number) { this.ie++; const va = run.clone().multiplyScalar(0.55); if (this.ie % 3 === 0) detonate(this.m.blasts, this.m.bx, p.clone(), k, va, c.U); else { this.faros.golpe(p.clone(), run, 3.4, [16, 10, 5], 0.13, 0.4); this.m.blasts.add('racimo', p.clone(), va.addScaledVector(c.U, 3), 2.6, 0.55, { drag: 0.8, soot: 0.2, heat: 1.2 }); this.m.bx.P.emit({ p, n: 190, v: run.clone().multiplyScalar(0.85), vel: 19, spread: 0.4, color: C(ORO, 0.8), size: 0.055, life: 0.6, grav: 18, drag: 0.7, stretch: 0.03 }); } this.m.suena('boom', this.pan(p, c), 10 + p.distanceTo(c.p) * 0.7); }

  // --- lanza térmica
  private lanza(dt: number, c: Marco, st: State, cerca: Blanco[], nariz: P3, run: P3, ritmo: number) {
    const n = nivel(this.e, 'lanza'), z = this.lz; if (!n) return; const al = [0, 58, 78, 95][n]!, ok = (r: Blanco) => r.on && r.mode !== 2 && r.s > st.s + 3 && r.s < st.s + al && Math.abs(r.x - st.x) < 15;
    z.calor = Math.max(0, z.calor - dt * (z.k > 0.2 ? 0 : 0.9) * ritmo); if (z.frio && z.calor < 0.05) z.frio = false; if (!z.r || !ok(z.r) || !cerca.includes(z.r)) { z.r = cerca.filter(ok).sort((a, b) => a.s - b.s)[0] ?? null; if (z.r && z.k < 0.05) z.p.copy(z.r.p); }
    const on = !!z.r && !z.frio; z.k = damp(z.k, on ? 1 : 0, on ? 16 : 11, dt); if (z.k < 0.03) return; z.p.addScaledVector(run, dt); if (z.r) z.p.lerp(z.r.p, 1 - Math.exp(-13 * dt)); if (on) { z.calor += dt / (st.turbo ? 6 : 2.4); if (z.calor >= 1) z.frio = true; }
    const dir = z.p.clone().sub(nariz).normalize(), L = z.p.distanceTo(nariz), fin = n > 2 ? nariz.clone().addScaledVector(dir, al) : z.p.clone(), w = (0.26 + n * 0.07) * z.k, tiem = 1 + Math.sin(this.t * 71) * 0.12; this.trazos.linea(nariz, fin, w * 3 * tiem, [2.2, 9.5, 15], 0.34 * z.k, { punta: 0.25 }); this.trazos.linea(nariz, fin, w * 1.15 * tiem, [9, 14, 17], 1.15 * z.k, { punta: 0.15 }); for (let i = 0; i < 2; i++) this.trazos.rayo(nariz, fin, 0.9, 0.07, AZUL, 0.8 * z.k, 0.1);
    this.faros.pon(nariz, 2, [8, 13, 17], z.k * tiem, 0.5); this.faros.pon(z.p, 3, [8, 13, 17], z.k * (1 + Math.random() * 0.4), 0.7); this.m.bx.glow(z.p, 0x7fd4ff, 380 * z.k); z.tick -= dt; if (z.tick < 0 && on) {
      z.tick = 0.09; const d = cifra(this.e, 'lanza') * 0.09; for (const r of cerca) { if (r === z.r) { this.pega(r, d); continue; } if (n < 3) continue; const q = r.p.clone().sub(nariz), a = q.dot(dir); if (a > 0 && a < al && q.addScaledVector(dir, -a).length() < 3.6) this.pega(r, d); }
      this.m.bx.P.emit({ p: z.p, n: 60, v: run.clone().addScaledVector(dir, -9).addScaledVector(c.U, 5), vel: 12, spread: 0.3, color: C(ORO), size: 0.06, life: 0.55, grav: 22, drag: 0.6, stretch: 0.035 }); if (z.r && z.r.mode === 0) scorch(z.p.clone().addScaledVector(c.U, -0.6), 1.6); this.m.usa('lanza'); if (this.esc-- < 0) { this.esc = 4; this.m.suena('zap', this.pan(z.p, c), 9 + L * 0.2); }
    }
  }

  // --- arco eléctrico
  private rayos(dt: number, c: Marco, st: State, cerca: Blanco[], nariz: P3, run: P3, ritmo: number) {
    const n = cifra(this.e, 'arco'), a = this.arco; if (!n) return; this.ta -= dt * ritmo; if (this.ta < 0) {
      const l: { r: Blanco; p: P3 }[] = []; let de = c.p, al = 62; const libre = cerca.slice(); while (l.length < n && libre.length) { let m = -1, d0 = al; libre.forEach((r, i) => { const d = r.p.distanceTo(de); if (d < d0) { d0 = d; m = i; } }); if (m < 0) break; const r = libre.splice(m, 1)[0]!; l.push({ r, p: r.p.clone() }); de = r.p; al = 34; }
      if (l.length) { this.ta = [0, 2.2, 1.9, 1.6][efecto(this.e, 'arco')]!; a.t = 0.34; a.n = l; this.m.usa('arco'); this.m.suena('zap', this.pan(l[0]!.p, c), 1); this.m.suena('thunder', 0, 130); this.m.tiembla(0.16); l.forEach((q) => { this.pega(q.r, 7 + efecto(this.e, 'arco') * 2.4); this.m.bx.P.emit({ p: q.p, n: 220, v: run.clone().multiplyScalar(0.9), vel: 17, spread: 0.5, color: C(VIOLETA, 0.8), size: 0.05, life: 0.5, grav: 8, drag: 0.8, stretch: 0.035 }); }); this.m.bx.glow(l[0]!.p, 0x8fa0ff, 900); } else this.ta = 0.2;
    }
    if (a.t <= 0) return; a.t -= dt; const k = clamp(a.t / 0.2, 0, 1) * (0.7 + Math.random() * 0.5); let de = nariz; for (const q of a.n) { if (q.r.on) q.p.copy(q.r.p); else q.p.addScaledVector(run, dt); this.trazos.rayo(de, q.p, 3.2, 0.62, VIOLETA, 0.3 * k, 0); this.trazos.rayo(de, q.p, 2.6, 0.17, BLANCO, 1.1 * k, 0); this.trazos.rayo(de, q.p, 4.4, 0.09, VIOLETA, 0.9 * k, 0.3); const lejos = q.p.clone().addScaledVector(c.R, rnd(-9, 9)).addScaledVector(c.U, rnd(-3, 9)).addScaledVector(c.F, rnd(-6, 9)); this.trazos.rayo(q.p, lejos, 2, 0.07, VIOLETA, 0.8 * k, 0.9); this.faros.pon(q.p, 2.6, [8, 9, 18], k, 0.5); de = q.p.clone(); } this.faros.pon(nariz, 1.6, [8, 9, 18], k, 0.3); void st;
  }

  // --- minas: caen por delante, a los lados, y esperan a la Cosechadora
  private siembra(dt: number, c: Marco, st: State, ritmo: number) {
    const n = nivel(this.e, 'minas'); if (!n) return; this.tm -= dt * ritmo; if (this.tm > 0) return; const d = this.m.maquina(), q = this.mi.find((z) => !z.f); if (d === null || d > 128 || !q) { this.tm = 0.5; return; }
    const s1 = st.s + st.v * 0.75 + 16, l = (this.lado = -this.lado), g = this.suelo(st, s1, st.x + l * 6, st.y); if (!g) { this.tm = 0.2; return; } this.tm = [0, 5.6, 5, 4.4][n]!; Object.assign(q, { f: 1, t: 0, s0: st.s + 1, x0: st.x + l * 1.5, y0: st.y + 0.8, s1, x1: clamp(st.x + l * rnd(5, 8), g.x0 + 1, g.x1 - 1), y1: g.y + 0.62 }); this.m.usa('minas'); this.m.suena('pasa', l * 0.5, 10); this.faros.golpe(c.p.clone().addScaledVector(c.R, l * 1.4).addScaledVector(c.U, 0.6), c.F.clone().multiplyScalar(st.v), 1.4, [3, 14, 7], 0.1);
  }
  private minas(dt: number, c: Marco, st: State, todos: Blanco[], run: P3) {
    let hay = false; const d = this.m.maquina(); this.mi.forEach((q, i) => {
      if (!q.f) { this.mm.setMatrixAt(i, CERO); return; } hay = true; q.t += dt; const u = q.f === 1 ? Math.min(1, q.t / 0.75) : 1; this.at(q.s0 + (q.s1 - q.s0) * u, q.x0 + (q.x1 - q.x0) * u, q.y0 + (q.y1 - q.y0) * u + Math.sin(u * Math.PI) * 5.5, q.p); if (q.f === 1 && u >= 1) { q.f = 2; q.t = 0; this.m.bx.P.emit({ p: q.p, n: 60, v: run.clone().multiplyScalar(0.1).addScaledVector(c.U, 3), vel: 6, spread: 0.4, color: C(VERDE, 0.7), size: 0.05, life: 0.5, grav: 16, stretch: 0.03 }); }
      Q.setFromAxisAngle(v3(0.4, 1, 0.2).normalize(), this.t * (q.f === 1 ? 13 : 1.4) + q.g); this.mm.setMatrixAt(i, M4.compose(q.p, Q, v3(1.25, 1.25, 1.25))); const pul = Math.max(0, Math.sin(this.t * 9 + q.g)); this.faros.pon(q.p, 1.5, VERDE, 0.35 + pul * 0.9, 0.35); if (q.f !== 2) return;
      const pisa = todos.find((r) => r.mode < 2 && r.p.distanceTo(q.p) < 4.6), llega = d !== null && st.s - d >= q.s1 - 3; if (!pisa && !llega) { if (st.s - q.s1 > 190) q.f = 0; return; } q.f = 0;
      if (pisa) { detonate(this.m.blasts, this.m.bx, q.p.clone(), 1.2, run.clone().multiplyScalar(0.7), c.U); this.m.suena('boom', this.pan(q.p, c), 8); for (const r of todos) if (r.p.distanceTo(q.p) < 8) this.pega(r, 22); } else { detonate(this.m.blasts, this.m.bx, q.p.clone().addScaledVector(c.U, 3), 1.9, run.clone().multiplyScalar(0.8), c.U); this.m.empuja(cifra(this.e, 'minas'), q.p); }
    }); this.mm.visible = hay; this.mm.instanceMatrix.needsUpdate = true;
  }

  // --- cañón rotativo: tarda un momento en coger vueltas, y luego dispara al compás de tu velocidad
  private canon(dt: number, c: Marco, st: State, cerca: Blanco[], run: P3, ritmo: number) {
    const n = nivel(this.e, 'canon') && cifra(this.e, 'canon'); if (!n) return; let r: Blanco | null = null; for (const q of cerca) if (q.s > st.s + 2 && q.mode !== 2 && Math.abs(q.x - st.x) < 20 && (!r || q.s < r.s)) r = q;
    this.giro = damp(this.giro, r ? 1 : 0.1, r ? 8 : 1.4, dt); if (!r || this.giro < 0.6) { this.tk = 0; return; } this.tk = Math.min(5, this.tk + dt * ritmo * n * clamp(st.v / 60, 0.6, 2.2)); // sin tope, con furia quedaban disparos pendientes para después del turbo
    for (let z = 0; this.tk >= 1 && z < 4; z++) {
      this.tk--; const b = this.ba.find((q) => !q.on); if (!b) return; this.nk++; b.on = true; b.larga = true; b.t = 0; b.a.copy(c.p).addScaledVector(c.R, -0.53 + rnd(-0.06, 0.06)).addScaledVector(c.U, 1 + rnd(-0.06, 0.06)).addScaledVector(c.F, 2.2); b.b.copy(r.p); b.d = Math.max(0.05, b.a.distanceTo(b.b) / 330); b.r = r; b.dano = 1.1;
      this.faros.golpe(b.a, run, 0.75 + Math.random() * 0.5, [9, 12, 16], 0.045); if (this.nk % 2) { this.m.suena('shot', -0.15, 4); this.m.bx.P.emit({ p: b.a.clone().addScaledVector(c.F, -1.9), n: 1, v: run.clone().multiplyScalar(0.94).addScaledVector(c.R, -5).addScaledVector(c.U, 5), vel: 1.4, spread: 0.05, color: C(ORO, 0.35), size: 0.09, life: 0.7, grav: 26, drag: 0.2 }); } if (this.nk % 7 === 0) this.m.usa('canon');
    }
  }
  /** Furia: los escapes al rojo mientras dura el turbo. */
  private arde(c: Marco, run: P3) { for (const d of [-1, 1]) { const p = c.p.clone().addScaledVector(c.R, d * 0.95).addScaledVector(c.U, 1.05).addScaledVector(c.F, -0.9); this.faros.pon(p, 0.75 + Math.random() * 0.35, [15, 3.4, 1.2], 0.6 + Math.random() * 0.4, 0.4); if (Math.random() < 0.6) this.m.bx.P.emit({ p, n: 5, v: run.clone().multiplyScalar(0.8).addScaledVector(c.U, 4).addScaledVector(c.R, d * 2), vel: 2.4, spread: 0.12, color: new THREE.Color(12, 3.2, 0.9), size: 0.06, life: 0.4, drag: 1, stretch: 0.03 }); } }

  // --- drones
  private escolta(dt: number, c: Marco, st: State, cerca: Blanco[], run: P3, vivo: boolean, ritmo: number) {
    const n = cifra(this.e, 'drones'); this.md.visible = n > 0 && !st.dead; if (!n) return; for (let i = 0; i < ND; i++) {
      const d = this.dr[i]!; if (i >= n) { this.md.setMatrixAt(i, CERO); continue; } const S = SITIOS[i]!, z = vivo ? 1 : 0.6 /* parada, se arriman: en el taller y en el resumen uno se cruzaba por delante de la cámara */, tx = S[0] * z - st.vx * 0.07, ty = S[1] * z + 0.3 * (1 - z) + Math.sin(this.t * 2.3 + i * 2) * 0.3 - clamp(st.vy, -20, 20) * 0.045, tz = S[2] + Math.sin(this.t * 1.6 + i) * 0.4; d.v.x += ((tx - d.o.x) * 46 - d.v.x * 8) * dt; d.v.y += ((ty - d.o.y) * 40 - d.v.y * 8) * dt; d.v.z += ((tz - d.o.z) * 40 - d.v.z * 8) * dt; d.o.addScaledVector(d.v, dt); d.p.copy(c.p).addScaledVector(c.R, d.o.x).addScaledVector(c.U, d.o.y).addScaledVector(c.F, d.o.z);
      if (d.r && (!d.r.on || d.r.mode === 2 || !cerca.includes(d.r))) d.r = null; if (!d.r) d.r = cerca[(i * 2 + 1) % Math.max(1, cerca.length)] ?? null; const mira = d.r ? clamp(-Math.atan2(d.r.p.clone().sub(d.p).dot(c.R), Math.max(4, d.r.p.clone().sub(d.p).dot(c.F))), -1.2, 1.2) : 0; d.giro = damp(d.giro, mira, 8, dt);
      Q.setFromRotationMatrix(M4.makeBasis(c.R, c.U, c.F.clone().negate())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, d.giro, clamp(-d.v.x * 0.05, -0.5, 0.5)))); this.md.setMatrixAt(i, M4.compose(d.p, Q, v3(1, 1, 1))); this.faros.pon(d.p.clone().addScaledVector(c.F, -0.75), 0.55, AZUL, 0.8);
      d.t -= dt * ritmo; if (vivo && d.r && d.t < 0) { d.n = (d.n + 1) % 4; d.t = d.n ? 0.075 : 0.75; const b = this.ba.find((z) => !z.on); if (b) { b.on = true; b.t = 0; b.a.copy(d.p).addScaledVector(c.F, 0.9).addScaledVector(c.U, -0.25); b.b.copy(d.r.p); b.d = Math.max(0.05, b.a.distanceTo(b.b) / 270); b.r = d.r; b.dano = 1.8; b.larga = false; this.faros.golpe(b.a, run, 0.9, [5, 11, 16], 0.05); if (!d.n) { this.m.suena('shot', this.pan(d.p, c), 5); this.m.usa('drones'); } } }
    } this.md.instanceMatrix.needsUpdate = true;
  }
  private balas(dt: number, run: P3, c: Marco) { for (const b of this.ba) { if (!b.on) continue; b.t += dt / b.d; b.a.addScaledVector(run, dt); if (b.r?.on) b.b.copy(b.r.p); else b.b.addScaledVector(run, dt); const p = b.a.clone().lerp(b.b, Math.min(1, b.t)); if (b.t >= 1) { b.on = false; if (b.r?.on && b.r.mode !== 2) { this.pega(b.r, b.dano); this.faros.golpe(p, run, 1.1, [6, 11, 16], 0.07); this.m.bx.P.emit({ p, n: 24, v: run.clone().multiplyScalar(0.85), vel: 10, spread: 0.2, color: C(AZUL, 0.8), size: 0.05, life: 0.3, drag: 0.8, stretch: 0.03 }); } continue; } const d = b.b.clone().sub(b.a).normalize(); this.trazos.linea(p, p.clone().addScaledVector(d, -Math.min(b.larga ? 13 : 6, b.a.distanceTo(p) + 0.5)), b.larga ? 0.27 : 0.19, b.larga ? CLARO : AZUL, b.larga ? 1.9 : 1.6, { punta: 0.8 }); } void c; }

  // --- aros, warp y cable
  private aros(dt: number, c: Marco) {
    let hay = false; this.ar.forEach((q, i) => { if (q.t >= q.d) { this.ma.setMatrixAt(i, CERO); this.mv.setMatrixAt(i, CERO); return; } hay = true; q.t += dt; const u = clamp(q.t / q.d, 0, 1), e = 1 - (1 - u) ** 2.4, r = Math.max(0.1, q.r * e), k = (1 - u) ** 1.3, p = q.quieto ?? c.p.clone().addScaledVector(c.U, q.frente ? 0.8 : 0.3); if (q.frente) M4.makeBasis(c.R.clone().multiplyScalar(r), c.F.clone().multiplyScalar(r), c.U.clone().multiplyScalar(-r)); else M4.makeBasis(c.R.clone().multiplyScalar(r), c.U.clone().multiplyScalar(r), c.F.clone().multiplyScalar(-r)); M4.setPosition(p); this.ma.setMatrixAt(i, M4); this.ma.setColorAt(i, COL.setRGB(q.c[0] * k, q.c[1] * k, q.c[2] * k)); if (q.frente) this.mv.setMatrixAt(i, CERO); else { this.mv.setMatrixAt(i, M4.scale(v3(0.97, 0.5, 0.97))); this.mv.setColorAt(i, COL.multiplyScalar(0.5)); } });
    this.ma.visible = this.mv.visible = hay; if (hay) for (const o of [this.ma, this.mv]) { o.instanceMatrix.needsUpdate = true; o.instanceColor!.needsUpdate = true; }
  }
  private viaje(c: Marco, st: State) {
    const j = st.viaje; if (!j) return; const p = c.p.clone().addScaledVector(c.U, 0.6); if (j.k === 'warp') { for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + Math.random() * 0.24, r = rnd(4, 12), q = p.clone().addScaledVector(c.R, Math.cos(a) * r).addScaledVector(c.U, Math.sin(a) * r * 0.8), z = rnd(-6, 26); this.trazos.linea(q.clone().addScaledVector(c.F, z + rnd(14, 46)), q.addScaledVector(c.F, z - 12), rnd(0.05, 0.16), i % 3 ? AZUL : BLANCO, rnd(0.4, 1), { cola: 0.35, punta: 0.7 }); } this.faros.pon(p, 5, [7, 12, 18], 0.9, 1); this.m.bx.glow(p, 0x9fd8ff, 900); }
    else { const u = p.clone().addScaledVector(c.U, 30).addScaledVector(c.F, 20); this.trazos.linea(p, u, 0.16, ORO, 1.3, { arco: -1.2, U: c.U }); this.trazos.linea(p, u, 0.6, ORO, 0.25); this.faros.pon(p, 1.8, ORO, 1, 0.5); if (Math.random() < 0.5) this.m.bx.P.emit({ p, n: 40, v: c.F.clone().multiplyScalar(st.v * 0.8), vel: 6, spread: 0.6, color: C(ORO, 0.7), size: 0.06, life: 0.6, grav: 14, stretch: 0.03 }); }
  }
}
void positionLocal;
