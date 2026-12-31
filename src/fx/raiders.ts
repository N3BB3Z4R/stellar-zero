// Saqueadores: bandas que persiguen, rodean, disparan, minan y embisten. Puro espectáculo: leen la partida, nunca la cambian.
import { marcas } from '../render/huellas.ts';
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { alza } from '../sim/crater.ts';
import { blockOffset, topAt } from '../sim/sim.ts';
import type { Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Assets } from '../render/assets.ts';
import { setSpot } from '../render/materials.ts';
import { mulberry } from '../render/geo.ts';
import { punto } from '../render/luces.ts';
import { aparta, hayHueco, paraFuera } from '../render/ventana.ts';
import type { WorldLook } from '../render/worlds.ts'; import { aligera } from '../render/ligeras.ts';
import { Trazos } from '../run/trazos.ts';
import { banco, clamp, damp, de, Meta, Moral, type P3, rapaz, rnd, suave, t3, tocan } from './banda.ts';
import { type Blasts, type Ctx, detonate } from './blast.ts';
import { Carga, type Suelo } from './carga.ts';
import { Cintas, Faros } from './faros.ts';
import { Gente, type Gesto } from './gente.ts';
import { Atacantes, enClaro } from './atacantes.ts';
import { Jefe } from './jefe.ts';
import { piezasRueda, RADIO } from './rueda.ts';
const { abs, dot, float, fract, floor, mx_noise_float, normalView, positionLocal, positionViewDirection, pow, sin, smoothstep, time, uniform, uv, vec3, vec4 } = TSL as any;
type V = any;
type Kind = 'moto' | 'buggy' | 'truck' | 'wasp' | 'hound' | 'vulture' | 'urchin' | 'rueda' | 'boss';
/** vida, medio ancho, medio largo, altura del cañón, cuántos hay en reserva, tamaño del estallido, si vuela */
const SPEC: Record<Kind, { hp: number; hw: number; hl: number; gun: number; n: number; boom: number; fly?: boolean; nozzle: [number, number] }> = {
  moto: { hp: 7, hw: 0.8, hl: 1.8, gun: 0.8, n: 2, boom: 0.7, nozzle: [0.5, 1.8] }, buggy: { hp: 16, hw: 1.3, hl: 2.5, gun: 1.8, n: 2, boom: 1, nozzle: [0.6, 2.5] }, truck: { hp: 44, hw: 1.7, hl: 4.2, gun: 2.9, n: 1, boom: 1.9, nozzle: [0.9, 4.2] },
  wasp: { hp: 9, hw: 1.3, hl: 1.7, gun: 0, n: 9, boom: 0.55, fly: true, nozzle: [0.1, 1.5] }, hound: { hp: 22, hw: 1.6, hl: 2.7, gun: 1.1, n: 3, boom: 1.25, nozzle: [1, 2.7] }, vulture: { hp: 52, hw: 4.5, hl: 3.5, gun: -0.6, n: 2, boom: 2, fly: true, nozzle: [0.4, 3] },
  urchin: { hp: 3, hw: 1.1, hl: 1.1, gun: 0, n: 5, boom: 0.6, nozzle: [0, 0] }, rueda: { hp: 40, hw: 0.75, hl: 2.9, gun: 2.6, n: 2, boom: 1.5, nozzle: [2.6, 2.3] }, boss: { hp: 230, hw: 3.7, hl: 8.5, gun: 4, n: 1, boom: 4, fly: true, nozzle: [2, 8.5] },
};
/** Librea de la banda de cada mundo. */
const TINT = [0xa8e01c, 0xff4a12, 0xff2440, 0x18c8ff, 0x58f0a0, 0xffc810, 0xff7a10, 0xffffff, 0xff8a10, 0xffa830, 0xff2a1a, 0xff6a18, 0xff3c30, 0xff4a1a];
/** Cuánto se agranda cada modelo: tienen que imponer, no parecer otro corredor. */
const BIG: Record<Kind, number> = { moto: 1.55, buggy: 1.4, truck: 1.3, wasp: 1.8, hound: 1.45, vulture: 1.4, urchin: 1.5, rueda: 1.2, boss: 1.2 };
for (const k of Object.keys(SPEC) as Kind[]) { const S = SPEC[k], b = BIG[k]; S.hw *= b; S.hl *= b; S.gun *= b; S.nozzle = [S.nozzle[0] * b, S.nozzle[1] * b]; }
type Act = 'llega' | 'flanco' | 'abre' | 'dispara' | 'embiste' | 'huye' | 'vuela' | 'salta' | 'muere';
/** mode: 0 rueda, 1 salta un hueco, 2 sale despedido dando vueltas, 3 vuela, 4 trompo sin mando, 5 barrena (volador sin mando), 6 cae al vacío. rs, rx, ry: sitio respecto a la nave (los que vuelan). */
export interface Raider { /** Metros que se le ha apartado de la caída. */ fue?: number; /** Ataque de la pista que representa (-1, va por libre), y si aún no se le puede dar. */ or: number; blindado: boolean; k: Kind; o: THREE.Group; on: boolean; s: number; x: number; y: number; v: number; vx: number; vy: number; mode: 0 | 1 | 2 | 3 | 4 | 5 | 6; hp: number; t: number; side: number; ds: number; dx: number; act: Act; at: number; shot: number; roll: number; pitch: number; spin: P3; rot: THREE.Quaternion; bounces: number; p: P3; seed: number; hot: number; land: number; i: number; n: number; rs: number; rx: number; ry: number; vs: number; stage: number; puff: number; fuse: number; near: boolean; /** Pasada de ataque en marcha y hacia dónde mira (0, como tú; pi, de frente). */ plan: '' | 'frente' | 'cruce'; face: number; rotors: THREE.Object3D[]; crew?: THREE.Object3D; body: THREE.Object3D; /** Su cinta de luz, si vuela. */ ci: number;
  /** Entrada en marcha: 7 sube desde debajo del borde, 8 salta por encima, 9 cae del cielo. */ ent: number; /** Vueltas que lleva a su rutina. */ vez: number; /** Su banda. */ bn: number; /** Segundos de pánico; -9, tranquilo. */ tp: number; /** Suerte de cada uno, de 0 a 1: por dónde huye. */ suerte: number; /** Guiñada propia (derrapes, trompos) y su velocidad. */ yaw: number; giro: number; /** Lo que le queda de tonel y lo que lleva dado. */ tonel: number; vuelta: number; /** Hasta el próximo bandazo, empujón y trasto. */ ban: number; roce: number; tira: number; carga: number; /** Lo que dura el gesto de tirar algo. */ lanza: number; /** Quien va subido, si queda sitio. */ quien: number; /** Ya ha saltado, y ya cuenta como baja. */ fuera: boolean; baja: boolean; /** Con quién se va a estampar al huir. */ cho: Raider | null; y0: number; /** Dónde quiere caer al trepar, y si ya ha gastado el segundo impulso. */ xa: number; salvado: boolean; /** Cuánto lleva tapando el camino. */ tapa: number; /** Lo hemos derribado nosotros: segundos que le quedan de descargas encima. */ mio: number; /** Cómo ha acabado, para el rótulo. */ como: Fin }
/** Cómo cae un enemigo: a tiros, contra un muro, al vacío, contra otro o embestido por la nave. */ export type Fin = '' | 'muro' | 'vacio' | 'carambola' | 'choque' | 'cola';
interface Tracer { on: boolean; a: P3; b: P3; r: Raider | null; t: number; d: number; hurt: number; suelo?: boolean }
interface Bomb { o: THREE.Mesh; on: boolean; s: number; x: number; y: number; vs: number; vx: number; vy: number; t: number }
interface Rocket { o: THREE.Mesh; on: boolean; t: number; a: P3; m: P3; r: Raider | null; b: P3 }
export interface Hooks { sound(e: { t: 'shot' | 'boom' | 'ram' | 'zap' | 'pasa' | 'bocina' | 'arpon' | 'mazazo' | 'risa' | 'muerte' | 'thunder'; pan: number; dist: number; mine?: boolean }): void; shake(k: number): void; wreck(n: number, como: Fin, r: { k: string; p: THREE.Vector3 }): void; /** `n`, en cuántos trozos va la barra; en el duelo, también la fase (4, sigue en pie y vuelta a empezar) y la trampa. */ boss(k: number | null, n?: number, fase?: number, trampa?: number): void; /** El arma del caudillo de ese mundo ya es de la nave. */ trofeo?(mundo: number): void }
/** Para lo que se queda; lo de cada fotograma sale de `t3` y `de`. */ const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LADOS = [-1, 1] as const, HUMO = new THREE.Color(0.4, 0.4, 0.42), ESTELA = new THREE.Color(0.5, 0.5, 0.52), FIRE = new THREE.Color(9, 3, 0.6), SPARK = new THREE.Color(9, 5, 1.6), SMOKE = new THREE.Color(0.05, 0.045, 0.04), GOMA = new THREE.Color(0.16, 0.15, 0.15), LLAMA = FIRE.clone().multiplyScalar(0.7), BLUE = new THREE.Color(1.2, 5, 9), BLANCO = [11, 8.4, 5.4] as const, TOBERA = [11, 3.4, 0.7] as const, PILOTO = [9, 0.5, 0.2] as const, /** Todo lo nuestro, cian y blanco; el naranja y el rojo son de ellos. */ CIAN: [number, number, number] = [2.4, 10.5, 16], HIELO: [number, number, number] = [10, 15, 18], FOGON_MALO: [number, number, number] = [15, 8, 2.6], IMPACTO: [number, number, number] = [15, 7.5, 2.4], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

export class Raiders {
  /** Lo que dispara la nave: trazadoras, mira, golpe final y ondas (`trazos`) y la cinta de cada cohete (`estelas`). */ private trazos = new Trazos(); private estelas = new Cintas(4, new THREE.Color(0.3, 0.85, 1.7), 20); private mira = { r: null as Raider | null, k: 0, t: 0, z: 1, p: v3(), hot: 0 }; private remate = { r: null as Raider | null, t: 0, c: 0, b: v3() }; private ondas = Array.from({ length: 5 }, () => ({ t: 1, z: 1, p: v3() }));
  g = new THREE.Group(); wrecks = 0; /** Dónde está la cámara. */ cam = v3(); private faros = new Faros(); private cintas: Cintas; /** Los que atacan la pista con el guion de la simulación. */ guion: Atacantes | null = null; private nc = 0; private all: Raider[] = []; private tr: Tracer[] = []; private tim: THREE.InstancedMesh; private bombs: Bomb[] = []; private gente: Gente; private carga: Carga; private moral = new Moral(); private bn = 0; private ult = -9; private reloj = 0; private az: () => number = Math.random; /** Las pruebas pueden forzar una entrada (0 a 1). */ entrada: number | null = null; private act: Raider[] = []; private lista: Raider[] = []; private rockets: Rocket[] = []; private flash = punto(0xffa050, 0, 60, 1.7); private shell: THREE.Mesh; private uHit = uniform(0); private uDir = uniform(v3(1, 0, 0)); private beam: THREE.Mesh;
  /** Qué banda sale, en qué metro y por qué lado. Sale del propio nivel: igual en cada intento, para que los tiempos sean justos y se pueda aprender. */ private cartel: { s: number; c: string; sd: number; z: number }[] = []; private ic = 0; private a = new Float64Array(12); private gunT = 0; private gunN = 0; /** Disparos hechos por la nave: cada vez que sube, un cañón retrocede. */ get tiros() { return this.gunN; } private rockT = 2; private aim: Raider | null = null; private ship = v3(); private run = v3(); private U = v3(0, 1, 0); private R = v3(1, 0, 0); private F = v3(0, 0, -1); private gy = 0; private cx = 0; private bossDone = false; private sn = 0; private lv: Level; private cu: Curve; private X: Ctx; private B: Blasts; private h: Hooks; private jefe: boolean;
  constructor(lv: Level, cu: Curve, look: WorldLook, assets: Assets, X: Ctx, B: Blasts, h: Hooks, jefe: boolean) {
    this.lv = lv; this.cu = cu; this.X = X; this.B = B; this.h = h; this.jefe = jefe; const tint = TINT[lv.world] ?? 0xffffff; piezasRueda(assets);
    for (const k of Object.keys(SPEC) as Kind[]) { if (k === 'boss' && !jefe) continue; for (let i = 0; i < SPEC[k].n + (lv.oleadas && k === 'truck' ? 1 : 0); i++) {
      const body = assets.mesh('raider_' + k, look, tint, 'raider'); if (!body) continue; body.scale.setScalar(BIG[k]); const o = new THREE.Group(); o.add(body); o.visible = false; const rotors: THREE.Object3D[] = []; let crew: THREE.Object3D | undefined;
      if (k === 'vulture') for (const [x, y, z] of DUCTS) { const r = assets.mesh('raider_vulture_rotor', look, tint, 'raider'); if (r) { r.position.set(x, y, z); body.add(r); rotors.push(r); } } else if (k === 'rueda') { const r = assets.mesh('raider_rueda_aro', look, tint, 'raider'); if (r) { r.position.set(0, RADIO, 0); body.add(r); rotors.push(r); } }
      const seat = CREW[k]; if (seat) { const c = assets.mesh('raider_gunner', look, tint, 'raider'); if (c) { c.position.set(...seat); body.add(c); crew = c; } }
      o.traverse((q) => { q.frustumCulled = false; if ((q as THREE.Mesh).isMesh) aligera(q as THREE.Mesh, 0.03, { fuera: true, lejos: 70 }); }); this.g.add(o); this.all.push({ or: -1, blindado: false, k, o, body, on: false, s: 0, x: 0, y: 0, v: 0, vx: 0, vy: 0, mode: 0, hp: 1, t: 0, side: 1, ds: 0, dx: 0, act: 'llega', at: 0, shot: 0, roll: 0, pitch: 0, spin: v3(), rot: new THREE.Quaternion(), bounces: 0, p: v3(), seed: Math.random() * 99, hot: 0, land: 0, i: 0, n: 1, rs: 0, rx: 0, ry: 0, vs: 0, stage: 0, puff: 0, fuse: -1, near: false, plan: '', face: 0, rotors, crew, ci: SPEC[k].fly ? this.nc++ : -1, ent: 0, vez: 0, bn: 0, tp: -9, suerte: 0, yaw: 0, giro: 0, tonel: 0, vuelta: 0, ban: 0, roce: 0, tira: 0, carga: 0, lanza: 0, quien: -1, fuera: false, baja: false, cho: null, y0: 0, xa: 0, salvado: false, tapa: 0, mio: 0, como: '' });
    } } this.cintas = new Cintas(Math.max(1, this.nc), tint); this.g.add(this.cintas.mesh, this.faros.mesh, this.trazos.mesh, this.estelas.mesh);
    this.gente = new Gente(assets, look, tint); this.carga = new Carga(assets, look, tint); this.g.add(this.gente.g, this.carga.g);
    const tm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); tm.fog = false; this.tim = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1), tm, 64); this.tim.frustumCulled = false; this.tim.renderOrder = 5; this.g.add(this.tim); for (let i = 0; i < 64; i++) { this.tr.push({ on: false, a: v3(), b: v3(), r: null, t: 0, d: 1, hurt: 0 }); this.tim.setMatrixAt(i, M.makeScale(0, 0, 0)); this.tim.setColorAt(i, FIRE); }
    const mat = new THREE.MeshStandardNodeMaterial(); mat.colorNode = vec3(0.03, 0.025, 0.02); mat.roughnessNode = float(0.5); mat.metalnessNode = float(0.8); mat.emissiveNode = vec3(1, 0.12, 0.02).mul(smoothstep(0.75, 0.9, abs(positionLocal.y.mul(3)).oneMinus())).mul(step2(sin(time.mul(28)))).mul(9);
    const mio = new THREE.MeshStandardNodeMaterial(); mio.colorNode = vec3(0.78, 0.83, 0.86); mio.roughnessNode = float(0.42); mio.metalnessNode = float(0.5); mio.emissiveNode = vec3(0.16, 0.75, 1.25).mul(smoothstep(0.1, 0.34, positionLocal.z).mul(9).add(0.35));
    const mesh = (g: THREE.BufferGeometry, m = mat) => { const o = new THREE.Mesh(g, m); o.visible = false; o.castShadow = true; o.frustumCulled = false; this.g.add(o); return o; };
    for (let i = 0; i < 6; i++) this.bombs.push({ o: mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 12)), on: false, s: 0, x: 0, y: 0, vs: 0, vx: 0, vy: 0, t: 0 }); for (let i = 0; i < 4; i++) this.rockets.push({ o: mesh(new THREE.CylinderGeometry(0.05, 0.2, 1.7, 10).rotateX(-Math.PI / 2), mio), on: false, t: 0, a: v3(), m: v3(), r: null, b: v3() });
    // foco del buitre: cono de luz que se ve en el aire; el charco de la pista lo pinta su propio sombreador
    const bm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); bm.fog = false; bm.colorNode = vec4(vec3(0.8, 0.92, 1).mul(pow(abs(dot(normalView, positionViewDirection)), 1.8)).mul(pow(uv().y.max(0), 1.6)).mul(mx_noise_float(positionLocal.mul(vec3(4, 0.4, 4)).add(vec3(0, time.mul(0.6), 0))).mul(0.4).add(0.8)).mul(0.9), 1); this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1, 1, 28, 1, true).translate(0, -0.5, 0), bm); this.beam.visible = false; this.beam.frustumCulled = false; this.beam.renderOrder = 4; this.g.add(this.beam);
    // burbuja: solo se ve donde rebota un disparo
    const sm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); sm.fog = false; const n: V = positionLocal.normalize(), c: V = dot(n, this.uDir), t1: V = TSL.normalize(TSL.cross(this.uDir, vec3(0.31, 0.9, 0.3))), t2: V = TSL.cross(this.uDir, t1), q: V = TSL.vec2(dot(n, t1), dot(n, t2)).mul(8), s = TSL.vec2(1, 1.7320508), h1: V = fract(q.div(s)).sub(0.5).mul(s), h2: V = fract(q.sub(s.mul(0.5)).div(s)).sub(0.5).mul(s), hc: V = abs(TSL.select(dot(h1, h1).lessThan(dot(h2, h2)), h1, h2)), net = smoothstep(0.4, 0.49, dot(hc, s.mul(0.5)).max(hc.x)), ang = TSL.acos(c.clamp(-1, 1)), wave = smoothstep(0.42, 0, abs(ang.sub(this.uHit.oneMinus().max(0).mul(1.9)))), near = smoothstep(1.7, 0.1, ang); sm.colorNode = vec4(vec3(0.2, 0.75, 1).mul(near.mul(wave).mul(net.mul(1.5).add(0.1)).add(pow(near, 6).mul(0.5)).add(pow(abs(dot(normalView, positionViewDirection)).oneMinus().max(0), 4).mul(near).mul(0.35))).mul(this.uHit).mul(mx_noise_float(positionLocal.mul(3).add(time.mul(3))).mul(0.3).add(1)), 1);
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), sm); this.shell.scale.set(3.1, 1.5, 3.2); this.shell.renderOrder = 4; this.shell.frustumCulled = false; this.g.add(this.shell, this.flash); this.flash.position.set(0, -500, 0); if (lv.oleadas) this.g.add((this.guion = new Atacantes(this, lv, cu)).g); this.densidad(1); if (lv.duelo) { this.jefe = false; this.guion!.jefe = new Jefe(this, lv, cu, look, assets, tint); this.g.add(this.guion!.jefe.g); this.vedar([[lv.duelo.s0 - 250, lv.duelo.s1 + 400]]); }
  }
  /** Todo apagado y en su sitio: para volver a empezar y para salir al menú. */
  reset(s = 0) { this.mudo = true; this.guion?.reset(); this.trazos.empieza(this.cam); this.trazos.acaba(); this.estelas.limpia(); this.mira.r = this.remate.r = null; this.mira.k = this.remate.t = 0; for (const q of this.ondas) q.t = 1; this.B.corta(); this.faros.limpia(); this.cintas.limpia(); this.ic = this.cartel.findIndex((q) => q.s > s + 60); if (this.ic < 0) this.ic = this.cartel.length; this.gente.limpia(); this.carga.limpia(); for (const r of this.all) { r.on = false; r.o.visible = false; r.quien = -1; r.cho = null; } for (const b of [...this.bombs, ...this.rockets]) { b.on = false; b.o.visible = false; } for (let i = 0; i < this.tr.length; i++) { this.tr[i]!.on = false; this.tr[i]!.r = null; this.tim.setMatrixAt(i, M.makeScale(0, 0, 0)); } this.tim.instanceMatrix.needsUpdate = true; this.shell.visible = false; this.act.length = this.lista.length = 0; this.aim = null; this.flash.intensity = 0; this.uHit.value = 0; this.beam.visible = false; this.bossDone = false; setSpot(0, null); this.h.boss(null); }
  dispose() { this.guion?.dispose(); this.faros.dispose(); this.cintas.dispose(); this.estelas.dispose(); this.trazos.dispose(); this.gente.dispose(); this.carga.dispose(); this.g.removeFromParent(); this.tim.dispose(); setSpot(0, null); }
  /** Aguante de los enemigos: en los mapas sueltos, siempre 1; La Huida lo sube según avanza la ruta. */ dura = 1; /** Alcance y daño de los que revientan sobre los de al lado (reacción en cadena). */ eco: readonly [number, number] = [1, 1];
  private hayJefe() { for (const r of this.all) if (r.on && r.k === 'boss') return true; return false; }
  /** Sigue en condiciones de pelear: ni se está matando ni ha perdido el mando. */
  private vivo(r: Raider) { return r.on && (r.mode < 2 || r.mode === 3) && r.act !== 'muere'; }
  /** Los que siguen en pie. La lista se reutiliza: no guardarla de un fotograma a otro. */
  vivos(): Raider[] { const L = this.lista; L.length = 0; for (const r of this.all) if (this.vivo(r)) L.push(r); return L; }
  /** Daño que llega de fuera (las armas de la nave). */
  golpea(r: Raider, dano: number, st: State) { if (this.vivo(r) && !r.blindado) this.hurt(r, dano, st); }
  /** Tramos de La Huida donde hay que elegir puerta: ni un enemigo delante, y las explosiones, pequeñas. */ private veda: [number, number][] = []; private callado = false;
  vedar(l: [number, number][]) { this.veda = l; this.cartel = this.cartel.filter((c) => !l.some(([a, z]) => c.s > a - 330 && c.s < z)); }
  /** Sale un ataque: los de adorno se retiran, para que se lea solo. */
  despeja() { for (const r of this.all) { if (!r.on || r.or >= 0 || r.k === 'boss' || r.plan || !this.vivo(r)) continue; if (r.mode === 3) r.t = Math.max(r.t, r.k === 'wasp' ? 15.01 : 18.01); else if (r.act !== 'huye') { r.act = 'huye'; r.at = 2; } } }
  /** El coletazo del lomo: a los que van entre dos metros, los de lejos revientan y los que van junto a la nave salen por los aires hacia fuera, sin tapar la pista. */
  arrasa(s0: number, s1: number, st: State) { let k = 0; for (const r of this.all) if (this.vivo(r) && r.k !== 'boss' && !r.blindado && r.s > s0 && r.s < s1) { r.como = 'cola'; if (r.s < st.s + 25 || k++ % 2) this.knock(r, Math.sign(r.x - this.cx) || r.side, rnd(26, 40), st), (r.vy = rnd(16, 28)); else this.wreck(r); } }
  /** Los que la Cosechadora puede triturar: van sueltos por detrás de la nave. */
  behind(s: number, d: number) { for (const r of this.all) if (r.on && r.t > 2 && r.k !== 'boss' && r.s < s - d) this.wreck(r); }

  private at(s: number, x: number, y: number, o: P3) { this.cu.at(s, x, y, this.a, true); return o.set(this.a[0]!, this.a[1]!, this.a[2]!); }
  /** Suelo bajo un punto. */
  private suelos: Suelo[] = Array.from({ length: 24 }, () => ({ y: 0, x0: 0, x1: 0 })); private is = 0; private ahora!: State;
  private ground(st: State, s: number, x: number, y: number, w = 0): Suelo | null { let b0: Level['blocks'][number] | null = null, by = 0, bx = 0; for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const b = this.lv.blocks[id]!; if (b.role !== 'floor' || s < b.s0 || s > b.s1) continue; const f = blockOffset(this.lv, st, b); if (f.gone || x < b.x0 + f.x - w || x > b.x1 + f.x + w) continue; const h = topAt(b, s) + f.y + (b.crater === undefined ? 0 : alza(this.lv, b, s, x)); if (h > y + 3 || h < y - 30) continue; if (!b0 || Math.abs(h - y) < Math.abs(by - y)) { b0 = b; by = h; bx = f.x; } } if (!b0) return null; const g = this.suelos[(this.is = (this.is + 1) % 24)]!; g.y = by; g.x0 = b0.x0 + bx; g.x1 = b0.x1 + bx; return g; }
  private pisa = (s: number, x: number, y: number) => this.ground(this.ahora, s, x, y, 0.1); private viva = false; private dado = (p: P3) => { if (this.viva) this.zap(p); };
  private solid(st: State, s: number, x: number, y: number, r: number) { for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const b = this.lv.blocks[id]!; if (s < b.s0 - 1 || s > b.s1 + 1) continue; const f = blockOffset(this.lv, st, b); if (f.gone) continue; const top = topAt(b, s) + f.y; if (x > b.x0 + f.x - r && x < b.x1 + f.x + r && y + 0.9 < top && y + 1.5 > Math.min(b.y0, b.y1) - b.th + f.y) return true; } return false; }
  private nearest(st: State, s: number, x: number, y: number) { for (const d of [0, 3, -3, 6, -6, 9, -9, 13, -13, 18, -18]) { const g = this.ground(st, s, x + d, y); if (g) return g; } return null; }
  /** Borde de la pista a un lado, con lo que viene por delante, para que el Caudillo viaje siempre por fuera. */
  private edge(s: number, side: number) { let e = 0; for (let q = s - 12; q < s + 60; q += 12) for (const id of this.lv.bIndex[Math.floor(Math.max(0, q) / 16)] ?? []) { const b = this.lv.blocks[id]!; const m = b.motion?.axis === 'x' ? b.motion.amp : 0; e = Math.max(e, side > 0 ? b.x1 + m : -b.x0 + m); } return side * e; }

  private free(k: Kind) { return this.all.find((q) => !q.on && q.k === k); }
  private put(k: Kind, st: State, s: number, x: number, side: number, i = 0, n = 1): Raider | null {
    const r = this.free(k); if (!r) return null; if (this.reloj - this.ult > 0.3) this.bn = this.moral.nueva(); this.ult = this.reloj; this.moral.alta(this.bn); const S = SPEC[k]; Object.assign(r, { on: true, or: -1, blindado: false, hp: S.hp * this.dura, t: 0, side, i, n, act: S.fly ? 'vuela' : 'llega', at: rnd(1.4, 2.2), ds: rnd(7, 14) + (k === 'truck' ? 7 : 0), dx: rnd(6.5, 9.5), roll: 0, pitch: 0, bounces: 0, hot: 0, stage: 0, puff: 0, fuse: -1, near: false, plan: '', face: 0, vx: 0, vy: 0, vs: 0, seed: Math.random() * 99, v: st.v + 25, mode: S.fly ? 3 : 0, ent: 0, vez: 0, bn: this.bn, tp: -9, suerte: this.az(), yaw: 0, giro: 0, tonel: 0, vuelta: 0, ban: rnd(0.2, 0.7), roce: rnd(0.3, 0.9), tira: rnd(1.4, 2), carga: k === 'truck' ? 9 : k === 'buggy' || k === 'vulture' ? 3 : k === 'boss' || k === 'urchin' ? 0 : 1, lanza: 0, quien: -1, fuera: false, baja: false, cho: null, salvado: false, tapa: 0, mio: 0, como: '' }); r.rot.identity(); /* se enseña en draw(), ya en su sitio */ if (SITIO[k]) r.quien = this.gente.sube();
    if (k === 'boss') { r.rs = 4; r.rx = this.edge(s, side) + side * 13 - this.cx; r.ry = -40; r.vy = 13; } // emerge del vacío, a tu altura
    else if (S.fly) { r.rs = -24 - i * 5; r.rx = side * (6 + i * 2); r.ry = 11 + i; if (k === 'vulture') { r.ry = 19; r.rs = -30; r.tonel = side * 6.283; } }
    else { r.s = s - 16 - i * 4; r.x = x + side * 9; const g = this.nearest(st, r.s, r.x, st.y); r.y = g ? g.y : st.y; if (g) r.x = clamp(r.x, g.x0 + 1.5, g.x1 - 1.5); if (Math.abs(r.x - x) < S.hw + 2.8) r.ds = -15; if (k === 'rueda') { r.ds = 13 + i * 6; this.trepa(r, st, s, side); } else if (k !== 'urchin' && this.open(s)) this.entry(r, st, s, x, side); } return r;
  }
  /** El mar, el convoy y los cráteres: no hay por dónde rodar, así que solo salen los que vuelan, y más separados. */
  private get aire() { const lv = this.lv; return !!(lv.olas || lv.vagones || lv.crateres); }
  /** Hay un techo encima o a menos de `d` metros. */
  private bajoTecho(s: number, d: number) { for (let q = s; q <= s + d + 219; q += 220) if (!this.open(q)) return true; return false; }
  /** Lo más bajo que se puede volar ahí: la pared del cráter sube a los lados. */
  private tope(s: number, x: number) { let h = -1e9; for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const b = this.lv.blocks[id]!; if (b.crater !== undefined && s >= b.s0 && s <= b.s1) h = Math.max(h, topAt(b, s) + alza(this.lv, b, s, x)); } return h + 5; }
  /** Cielo abierto en los próximos metros: ni techo ni túnel. */
  private open(s: number) { for (let q = s - 30; q < s + 190; q += 14) for (const id of this.lv.bIndex[Math.floor(Math.max(0, q) / 16)] ?? []) if (this.lv.blocks[id]!.role === 'roof') return false; return true; }
  /** Entradas con presencia: caídos del cielo delante de ti, desde debajo del borde, por encima de tu cabeza o adelantándote como balas. */
  private entry(r: Raider, st: State, s: number, x: number, side: number) {
    const z = this.entrada ?? this.az(), big = r.k === 'truck', to = this.nearest(st, s + 45 + st.v * 1.45, x + side * 8, st.y);
    if (z < (big ? 0.5 : 0.18)) { if (!to) return; r.s = s + rnd(34, 46); r.x = clamp(x + side * rnd(7, 9), to.x0 + 1.8, to.x1 - 1.8); r.y = st.y + 58; r.vy = -10; r.v = st.v + 4; r.mode = 1; r.ent = 9; r.at = 2.6; r.ds = rnd(16, 26); this.h.sound({ t: 'pasa', pan: side * 0.6, dist: 14 }); }
    else if (z >= (big ? 0.5 : 0.45) && z < (big ? 2 : 0.76)) { if (!big) { r.s = s - 17; r.x = x - side * 4.5; r.y = st.y + 3.4; r.vy = Math.sqrt(2 * this.lv.g * 6.4); r.vx = side * 8.5; r.v = st.v + 34; r.mode = 1; r.ent = 8; r.at = 2.2; r.ds = rnd(11, 19); r.tonel = -side * 6.283; this.h.sound({ t: 'pasa', pan: 0, dist: 2 }); this.h.shake(0.12); } else this.trepa(r, st, s, side); }
    else if (z < 0.45) this.trepa(r, st, s, side);
    else if (Math.abs(r.x - x) < SPEC[r.k].hw + 2.8) this.trepa(r, st, s, side); // sin sitio para adelantarte
    else { r.v = st.v + 62; r.s = s - 26; r.ds = rnd(14, 20); r.pitch = 0.4; this.h.sound({ t: 'pasa', pan: side, dist: 3 }); }
  }
  /** Sale disparado del vacío, pegado al canto, y cae sobre la pista. */
  private trepa(r: Raider, st: State, s: number, side: number) {
    const G = this.lv.g, H = 17, sube = 3.8, T = Math.sqrt((2 * (H + sube)) / G) + Math.sqrt((2 * sube) / G), g = this.nearest(st, s + 16 + st.v * T, side * 14, st.y); if (!g) return; r.s = s + 13 + r.i * 5; r.x = side * (Math.max(Math.abs(this.edge(s + 20, side)), Math.abs(side > 0 ? g.x1 : g.x0)) + 2.4 + SPEC[r.k].hw); r.y = g.y - H; r.y0 = g.y; r.xa = side > 0 ? Math.max(g.x1 - 2.6, g.x0 + 1) : Math.min(g.x0 + 2.6, g.x1 - 1); r.vy = Math.sqrt(2 * G * (H + sube)); r.vx = 0; r.v = st.v + 5; r.mode = 1; r.ent = 7; r.at = T + 0.8; r.ds = Math.max(13, r.ds); r.side = side; this.h.sound({ t: 'pasa', pan: side * 0.9, dist: 5 });
  }
  /** Golpe de llegada: chispas, polvo y un temblor que se nota en la cabina. */
  private slam(r: Raider, s: number) { const near = clamp(1 - Math.abs(r.s - s) / 70, 0, 1), big = r.k === 'truck' ? 1.8 : 1, v = de(this.run).multiplyScalar(0.82); r.ent = 0; for (const d of [-1, 1]) this.X.P.emit({ p: de(r.p).addScaledVector(this.R, d * SPEC[r.k].hw), n: 260 * big, v: de(v).addScaledVector(this.U, 6).addScaledVector(this.R, d * 7), vel: 13, spread: 0.7, color: SPARK, size: 0.07, life: 0.8, grav: 24, drag: 0.5, stretch: 0.035 }); this.X.D.burst(r.p, v.addScaledVector(this.U, 7), Math.round(5 * big), 8, 0.45, 0.4, true); this.glow(r.p, 0xffb060, 420 * big); this.h.sound({ t: 'ram', pan: this.pan(r.p), dist: 6 }); this.h.shake(0.3 * near * big); }
  /** Reparte las bandas por la pista: nunca dos veces seguidas lo mismo, cada mundo suelta más, y el Caudillo sale solo. `k` junta o separa. */
  /** El cartel de siempre de este mapa, con las bandas más juntas si `k` pasa de 1 (la ruta dura de La Huida). */
  densidad(k: number) { this.programa([...this.lv.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7), k); }
  programa(seed: number, k = 1) {
    const lv = this.lv, w = lv.world, r = mulberry(seed), L = lv.length, aire = this.aire; this.cartel = []; if (lv.id === 'selva' || lv.tubos || (aire && !/^w\d/.test(lv.id))) { this.ic = 0; return; } // el tubo y las muestras, sin enemigos
    let s = 240, last = '';
    while (s < L - 330) {
      const p = s / L, libre = this.open(s) && this.open(s + 110), jefe = this.jefe && s > L * 0.6 - 120 && s < L * 0.6 + 640, bag: [string, number][] = ((aire ? [['enjambre', 3], ['buitre', 2.4], ['frente', libre && !lv.olas && !lv.crateres?.some((q) => s > q.s0 - 560 && s < q.s1) ? 2 : 0]] : [['frente', libre ? 3.4 : 0], ['cruce', libre && (w > 0 || p > 0.25) ? 2.4 : 0], ['patrulla', 2.4], ['enjambre', 2.4], ['pinza', w > 0 || p > 0.45 ? 2.4 : 0], ['chatarra', w > 0 ? 1.6 : 0.6], ['erizos', w > 1 || p > 0.6 ? 2 : 0], ['buitre', w > 0 ? 2 : p > 0.3 ? 1.4 : 0], ['rueda', w > 0 || p > 0.35 ? 1.9 : 0]]) as [string, number][]).filter(([n, q]) => n !== last && q > 0);
      let z = r() * bag.reduce((a, b) => a + b[1], 0), c = bag[0]![0]; for (const [n, q] of bag) { z -= q; if (z <= 0) { c = n; break; } } const sd = r() < 0.5 ? -1 : 1, q = r(); if (!jefe && !Atacantes.ocupado(lv, s) && !(aire && this.bajoTecho(s, 700))) { this.cartel.push({ s, c, sd, z: q }); last = c; } s += ((aire ? 450 : Math.max(110, 335 - 24 * (w + p))) /* en el mundo 14 y con más de 7.850 m, sin este mínimo se quedaba en cero y no acababa nunca */ * (0.8 + r() * 0.4)) / k;
    } this.ic = 0;
  }
  /** Coloca en escena una banda por su nombre. */
  monta(c: string, st: State, s: number, x: number, sd = Math.random() < 0.5 ? -1 : 1, z = Math.random()) {
    const w = this.lv.world, fija = this.entrada, son = this.h; this.az = mulberry(Math.floor(z * 1e6) + 17); this.bn = this.moral.nueva(); this.ult = this.reloj; const e = this.az();
    if (c === 'frente' || c === 'cruce') { const n = c === 'frente' ? 3 + (w > 1 ? 1 : 0) + (w > 4 ? 1 : 0) : 4 + (w > 2 ? 1 : 0); for (let i = 0; i < n; i++) { const d = c === 'cruce' && i % 2 ? -sd : sd, r = this.put('wasp', st, s, x, d, i, n); if (!r) continue; r.plan = c; if (c === 'frente') { r.rs = 235 + i * 17; r.rx = (i - (n - 1) / 2) * 9; r.ry = 17; r.face = Math.PI; } else { r.rs = 30 + i * 7; r.rx = d * (66 + i * 9); r.ry = 4.5 + i * 1.3; r.face = (d * Math.PI) / 2; } } son.sound({ t: 'bocina', pan: c === 'cruce' ? sd * 0.8 : 0, dist: 22 }); return; }
    if (c === 'enjambre') { // suben desde debajo de los dos bordes y se cruzan, o te pasan en tonel por encima
      const n = Math.min(7, 4 + Math.floor(z * 1.6 + w * 0.4)), abajo = (fija ?? e) < 0.6 && !this.lv.vagones && !this.lv.crateres; /* por debajo del convoy y de los cráteres hay suelo */ for (let i = 0; i < n; i++) { const r = this.put('wasp', st, s, x, sd, i, n), d = i % 2 ? -1 : 1; if (!r) continue; if (abajo) { r.ent = 7; r.dx = d; r.rs = 34 + i * 2; r.vs = 4; r.rx = this.edge(s + 34, d) + d * (4 + i * 0.7) - this.cx; r.ry = -12 - i * 2.6; r.vy = 20; } else { r.rs = -20 - i * 6; r.rx = d * (1.2 + i * 0.6); r.ry = 7.6 + (i % 3) * 1.5; r.vs = 44; r.tonel = d * 6.283; } }
      for (const d of [-1, 1]) son.sound({ t: 'pasa', pan: d * 0.9, dist: 4 });
    }
    else if (c === 'pinza') { this.entrada ??= e < 0.5 ? 0.9 : e < 0.78 ? 0.3 : 0.6; const a = this.put('hound', st, s, x, -1, 0, 2), b = this.put('hound', st, s, x, 1, 1, 2); if (a && b) b.at = a.at = Math.max(a.at, b.at); son.sound({ t: 'bocina', pan: 0, dist: 18 }); }
    else if (c === 'chatarra') { this.put('truck', st, s, x, sd); if (w > 2) this.put('moto', st, s, x, -sd); son.sound({ t: 'bocina', pan: sd * 0.6, dist: 12 }); }
    else if (c === 'erizos') { const n = 3 + Math.floor(z * 2.9); for (let i = 0; i < n; i++) { const r = this.put('urchin', st, s, x, i % 2 ? 1 : -1, i, n); if (r) { r.ds = 5 + i * 3.4; r.dx = rnd(3.5, 8); r.at = 1.9 + i * 0.55; } } }
    else if (c === 'buitre') { this.put('vulture', st, s, x, sd); if (w > 3) for (let i = 0; i < 2; i++) this.put('wasp', st, s, x, -sd, i, 2); }
    else if (c === 'rueda') { const n = w > 2 ? 2 : 1; for (let i = 0; i < n; i++) this.put('rueda', st, s, x, i ? -sd : sd, i, n); son.sound({ t: 'bocina', pan: sd * 0.7, dist: 14 }); }
    else { this.entrada ??= e; this.put(z < 0.5 ? 'moto' : 'buggy', st, s, x, sd); if (w > 0 || s > this.lv.length * 0.5) this.put('moto', st, s, x, -sd); if (w > 3) this.put('buggy', st, s, x, sd, 1); }
    this.entrada = fija;
  }

  /** La nave va pegada a la pista: entonces la mitad de los disparos enemigos revienta contra el suelo. */ private pegada = false; /** Toca aterrizar (en el aire o con un hueco cerca), y metro de la nave. */ private cae = false; private sy = 0; private polvo = new THREE.Color();
  private suelo(p: P3) {
    const v = de(this.run).multiplyScalar(0.35), s = this.B.fl.smoke; this.polvo.setRGB(s[0], s[1], s[2]).multiplyScalar(0.55); this.faros.golpe(de(p).addScaledVector(this.U, 0.25), v, 1.7, IMPACTO, 0.09, 0.35);
    this.X.P.emit({ p, n: 54, v: de(v).addScaledVector(this.U, 8), vel: 11, spread: 0.15, color: SPARK, size: 0.05, life: 0.55, grav: 26, drag: 0.5, stretch: 0.055 }); this.X.P.emit({ p, n: 12, v: de(v).addScaledVector(this.U, 7), vel: 5, spread: 0.2, color: FIRE, size: 0.11, life: 0.9, grav: 26, drag: 0.4, stretch: 0.02 });
    this.X.P.emit({ p, n: 11, v: de(this.run).multiplyScalar(0.6).addScaledVector(this.U, 4), vel: 2.6, spread: 0.5, color: this.polvo, alpha: 0.34, size: 0.85, life: 0.75, drag: 2.4 }); if (Math.random() < 0.45) this.X.D.burst(p, v.addScaledVector(this.U, 7), 2, 5, 0.3, 0.2, false); this.h.shake(0.035);
  }
  /** Un punto del modelo, en el mundo. */
  private en(r: Raider, x: number, y: number, z: number) { return t3(x, y, z).applyQuaternion(r.o.quaternion).add(r.p); }
  /** Faros si te miran, toberas y pilotos rojos si te dan la espalda, y estela si vuelan. */
  private luces(r: Raider) {
    const S = SPEC[r.k], F = this.faros, q = r.o.quaternion, ver = t3(0, 0, -1).applyQuaternion(q).dot(t3().subVectors(this.cam, r.p).normalize()), f = Math.max(0, ver) ** 1.4, b = Math.max(0, -ver), fl = 0.85 + 0.15 * Math.sin(r.t * 53 + r.seed);
    if (r.k === 'urchin') { const k = Math.max(0, Math.sin(r.t * (r.act === 'salta' ? 42 : 15))); F.pon(de(r.p).addScaledVector(this.U, 0.5), 1.3, PILOTO, k * 1.3, 0.3); return; }
    const ru = r.k === 'rueda', an = ru ? 0.36 : S.hw * (S.fly ? 0.3 : 0.62), al = S.fly ? 0 : ru ? 3 : S.gun * 0.45, g = r.k === 'boss' ? 2.6 : r.k === 'truck' || r.k === 'vulture' ? 1.35 : 1; if (f > 0.02) for (const d of LADOS) F.pon(this.en(r, d * an, al, ru ? -2.2 : -S.hl * 0.85), 1.35 * g, BLANCO, f * 1.5, 0.5);
    if (S.fly) { F.pon(this.en(r, 0, S.nozzle[0], S.nozzle[1] * 0.95), 1 * g, TOBERA, (0.12 + b * 0.8) * fl); this.cintas.pon(r.ci, this.en(r, 0, S.nozzle[0], S.nozzle[1]), this.cam, r.plan ? 1.5 : r.k === 'boss' ? 1.1 : 0.75, 0.055 * g * BIG[r.k]); }
    else { if (ru) { const a = r.rotors[0]?.rotation.x ?? 0; for (let i = 0; i < 3; i++) { const k = a + i * 2.0944; F.pon(this.en(r, 0, RADIO * BIG.rueda + Math.cos(k) * 2.95, Math.sin(k) * 2.95), 0.85, i ? PILOTO : TOBERA, 0.75); } } for (const d of LADOS) F.pon(this.en(r, d * an, al, ru ? 2.5 : S.hl * 0.95), 0.72 * g, PILOTO, b); }
  }
  private fire(from: P3, to: P3, r: Raider | null, mine: boolean, abajo = false) { const i = this.tr.findIndex((q) => !q.on); if (i < 0) return; const t = this.tr[i]!; t.on = true; t.a.copy(from); t.b.copy(to); t.r = r; t.t = 0; t.d = Math.max(0.05, from.distanceTo(to) / 230); t.hurt = mine ? 1 : 0; t.suelo = abajo || (!mine && this.pegada && Math.random() < 0.5); if (t.suelo && !abajo) t.b.copy(this.ship).addScaledVector(this.U, -0.5).addScaledVector(this.R, rnd(-4.5, 4.5)).addScaledVector(this.F, rnd(1, 13)); this.tim.setColorAt(i, mine ? BLUE : FIRE); this.tim.instanceColor!.needsUpdate = true; if (mine) { this.X.P.emit({ p: from, n: 16, v: de(this.run).addScaledVector(this.F, 16), vel: 7, spread: 0.1, color: BLUE, size: 0.12, life: 0.11, drag: 1, stretch: 0.03 }); this.faros.golpe(from, this.run, 1.35, CIAN, 0.075, 0.45); } else { this.X.P.emit({ p: from, n: 8, v: this.run, vel: 9, spread: 0.12, color: SPARK, size: 0.1, life: 0.09, drag: 1, stretch: 0.02 }); this.faros.golpe(from, this.run, 1.5, FOGON_MALO, 0.055, 0.25); } this.glow(from, mine ? 0x60c8ff : 0xffa040, mine ? 42 : 60); }
  glow(p: P3, c: number, i: number) { if (i < this.flash.intensity * 0.6) return; this.flash.position.copy(p).addScaledVector(this.U, i > 200 ? 3 : 1.6); this.flash.color.set(c); this.flash.intensity = i; }
  /** Tripulación por los aires: unos pataleando en llamas, otros en paracaídas; de vez en cuando alguien te pasa por encima de la cámara. */
  private salta(r: Raider, n: number, para = 0.3) {
    if (r.fuera) return; r.fuera = true; for (let i = 0; i < n; i++) { const cam = Math.random() < 0.3, pr = Math.random() < para; this.gente.salta(i ? -1 : r.quien, de(r.p).addScaledVector(this.U, 1.2), t3().copy(this.F).multiplyScalar(cam && !pr ? r.v - rnd(20, 30) : r.v * rnd(0.92, 1.04)).addScaledVector(this.U, cam ? rnd(11, 14) : rnd(14, 21)).addScaledVector(this.R, cam ? rnd(-2, 2) : rnd(-9, 9) + r.vx * 0.3), r.o.quaternion, pr, Math.random() < 0.6); } r.quien = -1;
  }
  /** Petardazo de una cadena. Los que queden pendientes al salir al menú ya no suenan. */
  private mudo = false; pop(p: P3, k: number) { if (this.mudo) return; const d = p.distanceTo(this.ship); this.h.sound({ t: 'boom', pan: this.pan(p), dist: 14 + d * 1.6 }); this.h.shake(clamp(0.1 * k * (1 - d / 60), 0, 0.12)); }
  private pan(p: P3) { return clamp(de(p).sub(this.ship).dot(this.R) / 14, -1, 1); }
  boom(p: P3, k: number, v = this.run) { if (this.lv.world === 7 || this.callado) { const q = de(p).sub(this.ship), a = q.dot(this.F); if (a > 0 && a < 160 && Math.abs(q.dot(this.R)) < 9 && q.dot(this.U) < 12) k *= 0.35; } /* delante y sobre la calzada, pequeña: hay que ver dónde se pisa */ detonate(this.B, this.X, p, k, v, this.U); const d = p.distanceTo(this.ship); this.h.sound({ t: 'boom', pan: this.pan(p), dist: d / Math.sqrt(k) }); this.h.shake(clamp(0.5 * k * (1 - d / (50 + k * 25)), 0, 0.3 + k * 0.2)); this.respingo(p, k); }
  /** Todo estallido cercano da un respingo a los que sigan vivos: el banco se abre de golpe, los de tierra pegan un bote. */
  private respingo(p: P3, k: number) {
    const L = 9 + 5 * k; for (const q of this.all) { if (!this.vivo(q) || q.k === 'boss' || q.or >= 0) continue; const d = q.p.distanceTo(p); if (d > L || d < 0.05) continue; const f = (1 - d / L) * Math.min(1.6, 0.6 + k * 0.5), v = de(q.p).sub(p).divideScalar(d), l = v.dot(this.R);
      if (q.mode === 3) { q.vx += l * f * 24; q.vy += (v.dot(this.U) + 0.4) * f * 16; q.vs += v.dot(this.F) * f * 16; q.roll -= Math.sign(l) * f * 0.8; } else { q.vx += l * f * 15; q.yaw += (Math.random() - 0.5) * f * 1.6; if (q.mode === 0 && f > 0.4 && q.k !== 'truck') { q.mode = 1; q.vy = 3 + f * 5; } } }
  }
  private quita(r: Raider): false { r.on = false; r.o.visible = false; this.gente.baja(r.quien); r.quien = -1; return false; }
  /** Una baja más en su banda; si es la mitad, a los que quedan les entra el pánico. */
  private cuenta(r: Raider) { if (r.baja) return; r.baja = true; if (this.moral.baja(r.bn)) this.panico(r.bn); }
  /** Cunde el pánico: rompen la formación y cada uno se salva como puede. De los que vuelan, algunos huyen hacia el mismo hueco. */
  panico(bn: number) {
    if (!this.moral.rompe(bn)) return; let a: Raider | null = null, n = 0; for (const r of this.all) { if (!this.vivo(r) || r.bn !== bn || r.or >= 0 || r.k === 'boss' || r.k === 'urchin') continue; r.tp = -0.04 - n++ * 0.12; r.plan = ''; r.cho = null; if (r.mode !== 3) continue; r.side = n % 2 ? 1 : -1; if (a) { r.cho = a; a.cho = r; a = null; } else a = r; }
  }
  /** El instante del susto: bote, volantazo y vista atrás. */
  private susto(r: Raider) { r.tira = 0.35; r.ent = 0; if (r.mode === 3) { r.ds = r.rs; r.dx = r.rx; r.vy += 9; return; } r.yaw += (Math.random() < 0.5 ? -1 : 1) * 0.6; if (r.mode === 0) { r.mode = 1; r.vy = r.k === 'truck' ? 4 : rnd(5.5, 8); } this.X.P.emit({ p: r.p, n: 120, v: de(this.run).multiplyScalar(0.8), vel: 9, spread: 1.2, color: SPARK, size: 0.05, life: 0.5, grav: 22, drag: 0.6, stretch: 0.03 }); }
  /** Revienta y arrastra a los que tenga cerca, con un instante de diferencia. */
  private wreck(r: Raider) { const S = SPEC[r.k]; r.on = false; r.o.visible = false; r.fuse = -1; this.cuenta(r); this.boom(de(r.p).addScaledVector(this.U, S.fly ? 0 : 0.8), S.boom * (this.eco[0] > 1 ? 1.4 : 1), t3().copy(this.F).multiplyScalar(r.v)); this.wrecks++; this.h.wreck(this.wrecks, r.como, r); if (r.k !== 'urchin') this.salta(r, r.k === 'boss' ? 5 : r.k === 'truck' || r.k === 'vulture' ? 2 : 1); this.gente.baja(r.quien); r.quien = -1; if (this.aim === r) this.aim = null; if (r.k === 'boss') { this.bossDone = true; this.h.boss(null); } for (const q of this.all) if (this.vivo(q) && q.k !== 'boss' && !q.blindado && q.fuse < 0 && q.p.distanceTo(r.p) < (4 + S.boom * 3) * this.eco[0]) { q.hp -= 9 * S.boom * this.eco[1]; if (q.hp <= 0) q.fuse = rnd(0.08, 0.3); } }
  private knock(r: Raider, side: number, push: number, st: State) { this.cuenta(r); r.mode = 2; r.t = 0; r.vx = side * push + st.vx * 0.6; r.vy = rnd(6, 11); r.v = st.v * rnd(0.86, 1.14); r.spin.set(rnd(-4, 4), rnd(-3, 3), -side * rnd(5, 9)); r.bounces = 0; if (r.k === 'rueda') this.centra(r); }
  /** La rueda gira sobre su punto de apoyo mientras corre, y sobre su centro cuando va por los aires. */
  private centra(r: Raider) { const h = RADIO * BIG.rueda; r.y += h * Math.cos(r.roll); r.x -= h * Math.sin(r.roll); }
  /** Un compañero a tiro para llevárselo por delante. */
  private victima(r: Raider) { let b: Raider | null = null, m = 17; for (const q of this.all) { if (q === r || !this.vivo(q) || q.k === 'boss' || q.blindado) continue; const d = Math.abs(q.s - r.s) + Math.abs(q.x - r.x) * 0.6 + Math.abs(q.y - r.y); if (d < m) { m = d; b = q; } } return b; }
  /** Se acabó: unos revientan en el sitio y otros pierden el mando y se despiden a lo grande. */
  private tumba(r: Raider, st: State, pronto = 0.28) {
    if (r.k === 'boss') return; if (r.k === 'urchin' || Math.random() < pronto) { this.wreck(r); return; } const G = this.lv.g, q = Math.random() < 0.6 ? this.victima(r) : null, T = 0.5, d = r.mio > 0 ? Math.sign(r.x - this.cx) || r.side : Math.sign(this.cx - r.x) || -r.side; /* al que tumbamos nosotros, el golpe lo echa hacia fuera */ this.cuenta(r); this.glow(r.p, 0xff8a30, 900); this.h.sound({ t: 'ram', pan: this.pan(r.p), dist: 9 }); r.stage = 2; r.tonel = r.vuelta = 0; r.fuse = -1;
    if (r.mode === 3) { r.mode = 5; r.t = 0; r.v = st.v + (q ? clamp((q.s - r.s) / T, -20, 30) : rnd(5, 13)); r.vx = q ? clamp((q.x - r.x) / T, -32, 32) : d * rnd(13, 21); r.vy = q ? clamp((q.y - r.y) / T + 0.27 * G * T, -12, 20) : rnd(4, 9); r.giro = (Math.random() < 0.5 ? -1 : 1) * rnd(8, 12); }
    else if (r.mode === 1 || (r.k !== 'rueda' && Math.random() < (r.k === 'moto' ? 0.55 : 0.2))) this.knock(r, r.side, rnd(9, 16), st);
    else { r.mode = 4; r.t = 0; r.v = st.v + (q ? clamp((q.s - r.s) / T, -14, 26) : rnd(8, 14)); r.vx = q ? clamp((q.x - r.x) / T, -26, 26) : d * rnd(14, 22); r.giro = (Math.sign(r.vx) || 1) * (r.k === 'rueda' ? 4 : rnd(8, 12)); }
  }
  /** Se sale por el borde: cae despacio y ardiendo, para que dé tiempo a verlo, y revienta abajo. */
  private despena(r: Raider) { const d = Math.sign(r.vx) || r.side; if (r.k === 'rueda') this.centra(r); this.cuenta(r); r.como = 'vacio'; r.mode = 6; r.t = 0; r.y0 = r.y; r.vy = Math.max(r.vy, rnd(3, 6)); r.v = Math.max(r.v, this.run.length() + rnd(6, 12)); r.vx = d * clamp(Math.abs(r.vx), 7, 15); r.spin.set(rnd(-1.5, -0.6), r.giro * 0.25, -d * rnd(1.1, 2.2)); }
  /** Bandazo de quien va tocado: `k` es la fuerza. */
  private bandazo(r: Raider, k: number) { const d = Math.random() < 0.5 ? -1 : 1; r.vx += d * 9 * k; r.roll -= d * 0.45 * k; if (r.mode === 3) r.vy += rnd(-6, 4) * k; else r.yaw -= d * 0.45 * k; }
  /** Fuego y humo de un herido; `k`, de 0 (humea) a 1 (antorcha). */
  private arde(r: Raider, dt: number, k: number) {
    const S = SPEC[r.k], P = this.X.P, b = r.k === 'boss' ? 2.6 : r.k === 'vulture' || r.k === 'truck' || r.k === 'rueda' ? 1.55 : 1, m = t3(0, S.fly ? 0.15 : r.k === 'rueda' && r.mode < 5 && r.mode !== 2 ? 3.6 : S.gun * 0.6, S.hl * 0.3).applyQuaternion(r.o.quaternion).add(r.p); let n = 0;
    if (k > 0.4) { if ((n = tocan(330 * b * k, dt))) P.emit({ p: m, n, v: t3().copy(this.run).multiplyScalar(0.86).addScaledVector(this.U, 5), vel: 2.4, spread: 0.36 * b, color: FIRE, size: 0.4 * b, life: 0.42, drag: 1.1 }); if ((n = tocan(90 * k, dt))) P.emit({ p: m, n, v: t3().copy(this.run).multiplyScalar(0.8).addScaledVector(this.U, 4), vel: 7, spread: 0.3, color: SPARK, size: 0.05, life: 0.9, grav: 16, drag: 0.6, stretch: 0.03 }); this.faros.pon(m, 2 * b, TOBERA, k * (0.55 + 0.2 * Math.sin(r.t * 41 + r.seed))); }
    r.puff -= dt; if (r.puff < 0) { r.puff = (k > 0.4 ? 0.1 : 0.19) * (this.humos > 3 ? 2 : 1); this.B.add('humo', m, t3().copy(this.run).multiplyScalar(0.72).addScaledVector(this.U, 2.6), (1 + k * 0.5) * b, 1, { heat: k > 0.4 ? 0.95 : 0.12, dens: 0.8, drag: 1.3, from: k > 0.4 ? 0.03 : 0.2, turn: 6 }); }
  }
  private humos = 0; private sx0 = 0;
  private chispazo(a: Raider, b: Raider, n: number) { const c = de(a.p).lerp(b.p, 0.5).addScaledVector(this.U, 0.5); this.X.P.emit({ p: c, n, v: de(this.run).multiplyScalar(0.84), vel: 14, spread: 0.4, color: SPARK, size: 0.06, life: 0.6, grav: 22, drag: 0.5, stretch: 0.035 }); this.faros.golpe(c, this.run, 2.4, [13, 8, 3], 0.09, 0.3); this.h.sound({ t: 'ram', pan: this.pan(c), dist: 12 }); return c; }
  /** Un vehículo sin mando se lleva por delante a otro. */
  private arrolla(r: Raider, st: State): boolean {
    if (r.t < 0.12 || r.mode === 6) return false; const S = SPEC[r.k]; for (const q of this.all) { if (q === r || !this.vivo(q) || q.k === 'boss' || q.blindado) continue; const Z = SPEC[q.k]; if (Math.abs(q.s - r.s) > (S.hl + Z.hl) * 0.8 || Math.abs(q.x - r.x) > S.hw + Z.hw + 0.4 || Math.abs(q.y - r.y) > 2.8) continue; this.X.D.burst(this.chispazo(r, q, 420), de(this.run).multiplyScalar(0.85).addScaledVector(this.U, 6), 7, 10, 0.7, 0.6, true); q.side = Math.sign(q.x - r.x) || q.side; r.como = q.como = 'carambola'; q.mio = r.mio; this.wreck(r); if (this.vivo(q)) this.tumba(q, st, 0.2); return true; } return false;
  }
  /** Los de tierra se rozan y se apartan a empujones; en pleno pánico, alguno sale mal parado. */
  private roces(st: State) {
    const L = this.act; for (let i = 0; i < L.length; i++) { const a = L[i]!; if (!a.on || a.mode > 1 || a.k === 'urchin') continue; for (let j = i + 1; j < L.length; j++) {
      const b = L[j]!; if (!b.on || b.mode > 1 || b.k === 'urchin') continue; const A = SPEC[a.k], Z = SPEC[b.k], dx = b.x - a.x; if (Math.abs(dx) > A.hw + Z.hw + 0.25 || Math.abs(b.s - a.s) > (A.hl + Z.hl) * 0.85 || Math.abs(b.y - a.y) > 2.2) continue; const d = Math.sign(dx) || 1, T = Math.max(a.tp, b.tp); if (Math.min(a.roce, b.roce) > 0.45) continue;
      const f = T > 0 ? 17 : 10; a.vx = -d * f * (a.k === 'truck' ? 0.4 : 1); b.vx = d * f * (b.k === 'truck' ? 0.4 : 1); a.yaw += d * 0.3; b.yaw -= d * 0.3; a.roll += d * 0.22; b.roll -= d * 0.22; a.roce = b.roce = rnd(0.7, 1.2); this.chispazo(a, b, 240); if (T > 0.5 && Math.random() < 0.45) this.tumba(Math.random() < 0.5 ? a : b, st, 0.15);
    } }
  }
  /** `mano`: lo hemos hecho con el cañón o el cohete de serie, así que el remate sale de la nave. */
  private hurt(r: Raider, k: number, st: State, mano = false) {
    r.hot = 1; if (this.mira.r === r) this.mira.hot = 1; r.hp -= k; const S = SPEC[r.k], f = r.hp / (S.hp * this.dura), g = f < 0.36 ? 2 : f < 0.7 ? 1 : 0, gordo = r.k === 'boss' || r.k === 'truck' || r.k === 'vulture';
    if (g > r.stage && r.hp > 0) { r.stage = g; const at = de(r.p).addScaledVector(this.U, 1); this.X.D.burst(at, de(this.run).multiplyScalar(0.84).addScaledVector(this.U, 7), 5 + (gordo ? 7 : 0) + (r.k === 'boss' ? 8 : 0), 9, 0.75, 0.8, true); if (gordo) this.boom(at.addScaledVector(this.R, rnd(-1, 1) * S.hw).addScaledVector(this.F, rnd(-0.5, 0.5) * S.hl), r.k === 'boss' ? 1.1 : 0.6); if (r.k !== 'boss') { this.bandazo(r, 1.3); if (g === 2 && r.n === 1 && r.k !== 'urchin' && r.suerte < 0.6) this.panico(r.bn); } }
    if (r.k === 'boss') { this.h.boss(Math.max(0, r.hp / (S.hp * this.dura))); if (r.hp <= 0 && r.act !== 'muere') { r.act = 'muere'; r.at = 2.3; r.shot = 0; } return; }
    if (r.hp <= 0) { if (r.k !== 'urchin') this.nuestro(r, mano); this.tumba(r, st); }
  }
  /** Ha caído por nosotros: rayo grueso desde la boca que toque, onda cian en el sitio y descargas encima mientras sale despedido. Se tiene que entender de un vistazo quién lo ha empujado. */
  private nuestro(r: Raider, mano: boolean) {
    r.mio = 1.5; const p = this.centro(r, t3()); this.onda(p, 3.4 + SPEC[r.k].boom * 2.6); this.faros.golpe(p, this.run, 2.8, CIAN, 0.11, 0.7); this.X.P.emit({ p, n: 260, v: de(this.run).multiplyScalar(0.94), vel: 19, spread: 0.4, color: BLUE, size: 0.07, life: 0.5, grav: 6, drag: 0.8, stretch: 0.04 });
    if (mano) { this.remate.r = r; this.remate.t = 0.24; this.remate.c = this.gunN; this.remate.b.copy(p); this.h.sound({ t: 'zap', pan: this.pan(p), dist: 3 }); }
  }
  private centro(r: Raider, o: P3) { return o.copy(r.p).addScaledVector(this.U, SPEC[r.k].fly ? 0 : r.k === 'rueda' ? 2.6 : SPEC[r.k].gun * 0.55); }
  private onda(p: P3, z: number) { const q = this.ondas.reduce((a, b) => (b.t > a.t ? b : a)); q.t = 0; q.z = z; q.p.copy(p); }
  /** La mira se cierra sobre el blanco: se sabe a quién disparamos antes de que caiga. */
  private apunta(dt: number, live: boolean) {
    const z = this.mira, r = live && this.aim && this.vivo(this.aim) ? this.aim : null; if (r && r !== z.r) { z.t = 0; z.r = r; } z.t += dt; z.hot = Math.max(0, z.hot - dt * 7); z.k = damp(z.k, r ? 1 : 0, r ? 16 : 10, dt); if (r) this.centro(r, z.p); else z.p.addScaledVector(this.run, dt); if (z.k < 0.03 || !z.r) return;
    const S = SPEC[z.r.k], L = z.p.distanceTo(this.cam), e = 1 - suave(z.t, 0, 0.24), h = Math.max(Math.min(S.hw, 4) * 1.1 + 0.5, L * 0.024) * (1 + 2.4 * e * e - 0.16 * z.hot), g = e * 1.1, c = Math.cos(g), s = Math.sin(g), w = Math.max(0.11, L * 0.0052), P = (x: number, y: number) => t3().copy(z.p).addScaledVector(this.R, (x * c - y * s) * h).addScaledVector(this.U, (x * s + y * c) * h);
    for (const x of LADOS) for (const y of LADOS) this.trazos.escuadra(P(x * 0.45, y), P(x, y), P(x, y * 0.45), w, z.hot > 0.4 ? HIELO : CIAN, z.k * (1.5 + z.hot));
  }
  /** Rayo del golpe final, ondas y descargas de los que hemos tumbado. */
  private remata(act: Raider[], guns: P3[], dt: number) {
    const z = this.remate, g = guns[z.c % guns.length]; if (z.t > 0 && g) { z.t -= dt; if (z.r?.on) this.centro(z.r, z.b); else z.b.addScaledVector(this.run, dt); const k = Math.max(0, z.t / 0.24), t = 1 + Math.random() * 0.25; this.trazos.linea(g, z.b, 0.62 * k * t, CIAN, 0.7 * k); this.trazos.linea(g, z.b, 0.2 * k * t, HIELO, 1.9 * k); this.trazos.rayo(g, z.b, 1.3, 0.09, CIAN, k, 0.1); this.faros.pon(g, 1.9, CIAN, k, 0.6); this.faros.pon(z.b, 2.1, CIAN, k, 0.6); }
    for (const q of this.ondas) { if (q.t >= 1) continue; q.t += dt / 0.36; q.p.addScaledVector(this.run, dt * 0.97); const u = Math.min(1, q.t), r = q.z * (0.25 + 0.75 * (1 - (1 - u) ** 2.6)), d = t3().copy(q.p).sub(this.ship), a = d.dot(this.F), mia = q.z < 25 && d.lengthSq() < 200, k = (1 - u) ** 1.4 * (q.z < 25 && a > -12 && a < 95 && Math.abs(d.dot(this.R)) < 14 + r ? 0.4 : 1); /* encima de la nave, solo el aro tumbado y pequeño; delante, flojo: se tiene que ver la pista */ if (!mia) this.trazos.aro(q.p, this.R, this.U, r, 0.13 + 0.1 * (1 - u), CIAN, 1.5 * k); this.trazos.aro(q.p, this.R, this.F, mia ? Math.min(r, 6.5) : r * 1.15, 0.08, HIELO, 0.8 * k); }
    for (const r of act) if (r.mio > 0) { r.mio -= dt; if (!r.on) continue; const k = Math.min(1, r.mio) * (0.6 + Math.random() * 0.6), S = SPEC[r.k], c = this.centro(r, t3()); for (let i = 0; i < 2; i++) this.trazos.rayo(t3().copy(c).addScaledVector(this.R, rnd(-1, 1) * S.hw * 1.3).addScaledVector(this.U, rnd(-0.6, 1.1)), t3().copy(c).addScaledVector(this.R, rnd(-1, 1) * S.hw * 1.3).addScaledVector(this.U, rnd(-0.6, 1.6)).addScaledVector(this.F, rnd(-1, 1) * S.hl), 1.5, 0.08, CIAN, 1.2 * k, 0.2); this.faros.pon(c, 1.4 + S.boom * 0.6, CIAN, 0.32 * k); }
  }

  update(dt: number, st: State, s: number, x: number, y: number, p: P3, F: P3, R: P3, U: P3, guns: P3[], live: boolean, on: boolean) {
    dt = Math.min(dt, 0.033); this.reloj += dt; this.trazos.empieza(this.cam); this.ahora = st; this.viva = live; if (live) this.mudo = false; this.ship.copy(p); this.F.copy(F); this.R.copy(R); this.U.copy(U); this.run.copy(F).multiplyScalar(st.v); this.pegada = st.mode === 0; this.cae = live && (!this.pegada || hayHueco(s)); this.sy = s; this.gy = st.mode === 0 ? damp(this.gy, y, 6, dt) : Math.max(this.gy, y - 9); if (Math.abs(this.gy - y) > 40) this.gy = y; this.cx = damp(this.cx, x, 2.2, dt); this.sx0 = x; const lv = this.lv, act = this.act, P = this.X.P;
    this.callado = this.veda.some(([a, z]) => s > a - 90 && s < z); if (this.callado || ((lv.world === 7 || lv.world === 11 || this.aire) && enClaro(lv, s, 260)) || (this.aire && this.bajoTecho(s, 200))) { for (const r of this.all) if (r.on && r.or < 0) r.plan = ''; this.despeja(); }
    // --- director: lee el cartel de la pista
    if (live && on && s < lv.length - 300) {
      if (this.jefe && !this.bossDone && s > lv.length * 0.6 && s < lv.length - 900 && !this.hayJefe()) { const b = this.put('boss', st, s, x, Math.random() < 0.5 ? -1 : 1); if (b) { this.h.boss(1); this.h.sound({ t: 'bocina', pan: b.side * 0.7, dist: 0 }); } else this.bossDone = true; }
      for (let q = this.cartel[this.ic]; q && s >= q.s; q = this.cartel[++this.ic]) this.monta(q.c, st, s, x, q.sd, q.z);
    }
    if (this.guion) this.guion.update(st, s, dt, guns, live); act.length = 0; this.humos = 0; for (const r of this.all) if (r.on) { act.push(r); if (r.stage) this.humos++; } // después del director: los recién montados se mueven ya
    this.cintas.arrastra(t3().copy(this.run).multiplyScalar(0.62), dt); this.roces(st); let spot: Raider | null = null, jefe: Raider | null = null;
    for (const r of act) {
      if (!r.on) continue; const S = SPEC[r.k]; r.t += dt; r.roce -= dt; if (r.fuse >= 0) { r.fuse -= dt; if (r.fuse < 0) { if (r.mode < 2 || r.mode === 3) this.tumba(r, st, 0.6); else this.wreck(r); if (!r.on) continue; } }
      if (r.tp > -5) { const a = r.tp; r.tp += dt; if (a < 0 && r.tp >= 0 && this.vivo(r)) this.susto(r); } if (r.tonel) { const d = Math.sign(r.tonel) * Math.min(Math.abs(r.tonel), 8.5 * dt); r.tonel -= d; r.vuelta = r.tonel ? r.vuelta + d : 0; }
      if (r.or >= 0 && r.mode === 3) { /* ya lo ha colocado el guion */ } else if (r.mode === 3) { if (!this.flyer(r, st, s, x, y, dt, live)) continue; if (r.k === 'vulture' && r.act !== 'huye') spot = r; }
      else if (r.mode < 2) { if (!this.rider(r, st, s, x, y, p, dt, live)) continue; }
      else if (!this.perdido(r, st, s, dt)) continue;
      this.draw(r, dt); if (r.k === 'boss') jefe = r; const cabal = r.mode < 2 || r.mode === 3; if (cabal) this.luces(r); let n = 0;
      if (cabal && r.k !== 'urchin' && (n = tocan(r.k === 'boss' ? 900 : r.tp > 0 ? 620 : 380, dt))) P.emit({ p: de(r.p).addScaledVector(F, -S.nozzle[1] * Math.cos(r.face)).addScaledVector(R, S.nozzle[1] * Math.sin(r.face)).addScaledVector(U, S.nozzle[0]), n, v: t3().copy(F).multiplyScalar(st.v * 0.82), vel: 2, spread: 0.2, color: LLAMA, size: r.k === 'boss' ? 0.3 : r.tp > 0 ? 0.24 : 0.15, life: 0.24, drag: 1, stretch: 0.015 });
      // tocados: humo primero, llamas después, y ya no van derechos
      if (cabal && r.stage) { this.arde(r, dt, r.stage > 1 ? 0.75 : 0); if (r.k !== 'boss') { r.ban -= dt; if (r.ban < 0) { r.ban = rnd(0.45, 1.3) / r.stage; this.bandazo(r, 0.35 + 0.3 * r.stage); if (r.stage > 1) this.X.D.burst(r.p, de(this.run).multiplyScalar(0.85).addScaledVector(U, 5), 1, 6, 0.6, 0.5, true); } } }
      if (r.quien >= 0) this.pasajero(r, dt);
      // el que te roza silba; y si le pasas a toda máquina, se le quitan las ganas
      const d = r.p.distanceTo(p); if (d < 6.5 + S.hw * 0.5 && !r.near) { r.near = true; this.h.sound({ t: 'pasa', pan: this.pan(r.p), dist: d }); this.h.shake(0.06); } else if (d > 12) r.near = false; if (d < 9 && st.v > 110 && live && r.t > 2.5 && this.vivo(r)) this.panico(r.bn);
    }
    this.gente.update(dt, this.run, F, R, U, lv.g, P); this.carga.update(dt, this.cu, this.pisa, st, this.run, U, lv.g, P, this.dado);
    for (const r of this.all) if (r.ci >= 0 && (!r.on || r.mode !== 3)) this.cintas.quita(r.ci); this.cintas.flush(); this.lightcone(spot, s, x, dt); this.guns(act, st, s, guns, live, dt); this.shots(st, dt); this.lobbed(st, y, p, live, dt); this.apunta(dt, live && on); this.remata(act, guns, dt); this.trazos.acaba();
    // el Caudillo arde por las chimeneas y se alumbra con su propio fuego
    if (jefe) { const q = jefe.o.quaternion, base = t3().copy(this.run).multiplyScalar(0.93); for (let i = 0; i < 3; i++) { const [a, b, c] = STACKS[(this.sn = (this.sn + 1) % 8)]!, m = t3(a, b, c).applyQuaternion(q).add(jefe.p); P.emit({ p: m, n: 700 * dt, v: de(base).addScaledVector(U, 9), vel: 1.6, spread: 0.12, color: LLAMA, size: 0.34, life: 0.3, drag: 1.2 }); if (i === 0) P.emit({ p: m, n: 200 * dt, v: de(base).multiplyScalar(0.9).addScaledVector(U, 7), vel: 1.5, spread: 0.2, color: SMOKE, alpha: 0.35, size: 0.8, life: 1.1, drag: 1.3 }); } if (this.flash.intensity < 300) { this.flash.position.copy(jefe.p).addScaledVector(U, 9.5).addScaledVector(F, 1).addScaledVector(R, -jefe.side * 4); this.flash.color.set(0xff8436); this.flash.intensity = 240 + Math.sin(jefe.t * 31) * 40 + Math.sin(jefe.t * 13.7) * 40; } }
    this.faros.update(dt); this.flash.intensity *= Math.exp(-9 * dt); if (this.flash.intensity < 1) this.flash.intensity = 0; this.uHit.value = Math.max(0, this.uHit.value - dt * 3.4); this.shell.visible = this.uHit.value > 0.01 && live; this.shell.position.copy(p).addScaledVector(U, 0.7); this.shell.quaternion.setFromRotationMatrix(M.makeBasis(R, U, t3().copy(F).negate()));
  }

  /** Pasadas de ataque: de frente, rozándote con un tonel y girando para perseguirte; o cruzando la pista de lado a lado con una hilera de impactos. */
  private pasada(r: Raider, st: State, s: number, x: number, dt: number, live: boolean): boolean {
    const j = r.i - (r.n - 1) / 2, S = SPEC[r.k]; let tiro = false; r.hot = Math.max(0, r.hot - dt * 5);
    if (r.plan === 'frente') {
      const antes = r.rs, sd = j === 0 ? r.side : Math.sign(j), k = clamp(r.rs / 200, 0, 1); r.rs -= (62 + st.v * 0.5) * dt;
      r.rx = damp(r.rx, x - this.cx + sd * ((this.lv.world === 7 ? 11.5 /* por los lados: el eje es para la pista */ : 3.7) + Math.abs(j) * 1.7) + j * 7 * k + Math.sin(r.t * 3 + r.seed) * 1.6 * k, 5, dt); r.ry = damp(r.ry, 2.7 + (r.i % 2) * 1.7 + 11 * k * k, 6, dt);
      r.roll = r.rs < 58 && r.rs > -12 ? sd * 6.283 * clamp((58 - r.rs) / 70, 0, 1) : 0; r.pitch = -0.1 * k; tiro = r.rs > 26 && r.rs < 175;
      if (antes > 0 && r.rs <= 0 && live) { this.h.sound({ t: 'pasa', pan: sd * 0.9, dist: 1 }); this.h.shake(0.14); }
      if (r.rs < -34) { r.plan = ''; r.t = 2.4; r.vs = -34; r.vx = sd * 12; r.vy = 7; r.roll = 0; }
    } else {
      r.rx -= r.side * (46 + r.i * 2) * dt; r.ry = damp(r.ry, 3.6 + r.i * 0.9 + (Math.abs(r.rx) / 66) ** 2 * 9, 5, dt); r.roll = damp(r.roll, r.side * 0.35 * Math.sin(r.t * 4 + r.i), 6, dt); r.pitch = 0; const c = r.rx * r.side; tiro = c < 26 && c > -16;
      if (c < -52) { if (r.i % 3 === 2) return this.quita(r); r.plan = ''; r.t = 2.4; r.side *= -1; r.vs = 0; r.vx = 0; r.vy = 0; }
    }
    r.s = s + r.rs; r.x = this.cx + r.rx; r.y = this.gy + r.ry; r.v = st.v;
    if (tiro && live) { r.shot -= dt; if (r.shot < 0) { r.shot = 0.12; const dir = t3().copy(this.F).multiplyScalar(Math.cos(r.face)).addScaledVector(this.R, -Math.sin(r.face)), m = de(r.p).addScaledVector(dir, S.hl * 0.8), to = r.plan === 'cruce' ? de(r.p).addScaledVector(dir, 5).addScaledVector(this.U, -r.ry) : de(this.ship).addScaledVector(this.F, Math.max(0, r.rs * 0.16)).addScaledVector(this.R, rnd(-3, 3)); this.fire(m, to, null, false, r.plan === 'cruce' && Math.abs(r.rx + this.cx) < 13); this.h.sound({ t: 'shot', pan: this.pan(m), dist: Math.abs(r.rs) * 0.6 }); } }
    return true;
  }

  /** Los que vuelan: cada familia tiene su coreografía alrededor de la nave, siempre por encima del sitio donde vas a caer. */
  private flyer(r: Raider, st: State, s: number, x: number, y: number, dt: number, live: boolean): boolean {
    if (r.tp >= 0) return this.desbandada(r, st, s, dt); if (r.plan) return this.pasada(r, st, s, x, dt, live); r.face = damp(r.face, 0, 5, dt);
    const air = st.mode === 1 ? 1 : 0, t = r.t, S = SPEC[r.k]; let ws = 20, wx = 0, wy = 7, w = 2.6, shoot = false;
    if (r.k === 'wasp') {
      if (t > 15) { r.act = 'huye'; const j = r.i - (r.n - 1) / 2; ws = 110; wx = r.side * 46 + j * 6; wy = 44; w = 1.5; if (t > 17.6) return this.quita(r); } // se van juntas, como vinieron
      else if (r.ent === 7) { const e = r.dx; ws = r.ry < 1.5 ? 32 : 15 + r.i; wx = r.ry < 1.5 ? r.rx : -e * (5 + r.i); wy = 10.5 + (r.i % 3) * 1.4; w = 2.9; if (t > 1.35 + r.i * 0.06) { r.ent = 0; r.tonel = -e * 6.283; } } // salen del vacío por los dos bordes y se cruzan
      else { banco(t, r.i, r.n, r.side, air); ws = Meta.s; wx = Meta.x; wy = Meta.y; w = Meta.w; shoot = Meta.tiro; }
    } else if (r.k === 'vulture') {
      rapaz(t, r.seed, r.side, air); ws = Meta.s; wx = Meta.x; wy = Meta.y; w = Meta.w; shoot = Meta.tiro; if (Meta.pica && !r.vez) { r.vez = 1; this.h.sound({ t: 'pasa', pan: Math.sign(wx) * 0.8, dist: 2 }); this.lob(r, st, s, x); } else if (!Meta.pica) r.vez = 0; if (t > 18) { r.act = 'huye'; ws = 130; wy = 60; w = 0.9; if (t > 21) return this.quita(r); }
    } else { // caudillo: viaja por fuera de la pista, a tu altura, soltando de todo
      const e = this.edge(s + r.rs, r.side); ws = r.t < 3 ? 6 : 24 + Math.sin(t * 0.45) * 11; wx = e + r.side * (6.4 + Math.sin(t * 0.8) * 0.8) - this.cx; wy = 0.8 + Math.sin(t * 0.9) * 0.5; w = 1.25; shoot = Math.sin(t * 1.1) > 0.35; r.at -= dt;
      if (r.act !== 'muere' && r.at < 0 && !Atacantes.cerca(this.lv, s)) { r.at = r.stage ? 1.5 : 2.3; if (Math.random() < 0.55) this.lob(r, st, s, x); else { const u = this.put('urchin', st, s, x, -r.side, 0, 1); if (u) { u.s = s + r.rs - 4; u.x = clamp(this.cx + r.rx - r.side * 6, -9, 9); const g = this.nearest(st, u.s, u.x, st.y); if (g) { u.x = clamp(u.x, g.x0 + 1, g.x1 - 1); u.y = g.y + 3; u.mode = 1; u.vy = 5; } u.at = 1; } } }
      if (r.act !== 'muere' && s > this.lv.length - 640) { r.hp = 0; r.act = 'muere'; r.at = 2.3; r.shot = 0; }
      if (r.act === 'muere') { ws = 34; shoot = false; r.shot -= dt; r.roll = damp(r.roll, -r.side * 0.5, 1.2, dt); if (r.shot < 0) { r.shot = 0.2; this.boom(de(r.p).addScaledVector(this.F, rnd(-7, 7)).addScaledVector(this.U, rnd(0, 5)).addScaledVector(this.R, rnd(-3, 3)), rnd(0.6, 1.1)); } wy = 0.8 - (2.3 - r.at) * 1.6; if (r.at < 0) { const c = r.p.clone(); this.wreck(r); for (let i = 0; i < 3; i++) this.boom(c.clone().addScaledVector(this.F, (i - 1) * 6).addScaledVector(this.U, 2), 1.8); this.h.shake(1); return false; } }
    }
    this.muelle(r, ws, wx, wy, w, s, st, dt); if (r.k === 'vulture') r.pitch = damp(r.pitch, clamp(r.vy * 0.045 - 0.05, -0.95, 0.6), 7, dt);
    if (live && r.k !== 'boss' && Math.abs(r.rs) < S.hl + 1.4 && Math.abs(r.x - x) < S.hw + 1.2 && Math.abs(r.y - y) < 1.7) this.ram(r, st, x, 1);
    if (shoot && live) { r.shot -= dt; if (r.shot < 0) { r.shot = r.k === 'boss' ? 0.11 : r.k === 'wasp' ? 0.2 : 0.12; const m = de(r.p).addScaledVector(this.U, S.gun).addScaledVector(this.F, S.hl * 0.7), to = de(this.ship).addScaledVector(this.U, rnd(-0.4, 1.3)).addScaledVector(this.R, rnd(-2.4, 2.4)); this.fire(m, to, null, false); this.h.sound({ t: 'shot', pan: this.pan(m), dist: Math.abs(r.rs) }); } }
    return true;
  }
  /** Metros que tiene que abrirse para no taparte la isla que viene; elige el lado donde ya está. */
  private ventana(r: Raider, ws: number, wx: number, wy: number, s: number) {
    const S = SPEC[r.k], a = aparta(this.cu.at(s + ws, this.cx + wx, this.gy + wy, this.a) as unknown as number[], S.hw, S.hw * 0.7, 1); if (!a) return 0;
    const b = aparta(this.a as unknown as number[], S.hw, S.hw * 0.7, -1); return Math.min(a, b) > 40 ? 0 : a < b + (r.rx > wx ? 5 : -5) ? a : -b;
  }
  /** Muelle hacia un sitio respecto a la nave, con la inclinación que sale de ir de un lado a otro. */
  private muelle(r: Raider, ws: number, wx: number, wy: number, w: number, s: number, st: State, dt: number) {
    if (r.k !== 'boss' && ws > 4 && wy > 0) wy = Math.max(wy, 6.4 * (1 - suave(Math.abs(wx + this.cx - this.sx0), 3, 6.5))); if (this.lv.world === 7 && ws > 4 && wy > 0) wy = Math.max(wy, 13.5 * (1 - suave(Math.abs(wx + this.cx - this.sx0), 12, 18))); if (r.k !== 'boss' && ws > 6) wx += this.ventana(r, ws, wx, wy, s); const q = 1.72 * w, k = w * w; r.vs += (k * (ws - r.rs) - q * r.vs) * dt; r.vx += (k * (wx - r.rx) - q * r.vx) * dt; r.vy += (k * (wy - r.ry) - q * r.vy) * dt; r.rs += r.vs * dt; r.rx += r.vx * dt; r.ry += r.vy * dt; r.s = s + r.rs; r.x = this.cx + r.rx; r.y = this.gy + r.ry; r.v = st.v; r.hot = Math.max(0, r.hot - dt * 5);
    if (this.lv.crateres && r.k !== 'boss') { const f = this.tope(r.s, r.x); if (r.y < f) { r.ry += f - r.y; r.y = f; r.vy = Math.max(0, r.vy); } }
    if (r.k !== 'boss' && r.ry < 5.5 && this.estorba(r, r.rx + this.cx - this.sx0, r.rs, dt)) r.vy += 75 * dt; if (r.act !== 'muere') r.roll = damp(r.roll, clamp(-r.vx * (r.k === 'wasp' ? 0.075 : r.k === 'boss' ? 0.012 : 0.05), -1.15, 1.15), 7, dt); r.pitch = damp(r.pitch, clamp(r.vy * 0.03 - r.vs * 0.008, -0.45, 0.45), 6, dt);
  }
  /** Pánico en el aire: se abren, se giran a mirarte y salen de estampida; unos hacia arriba, otros por debajo del borde, y alguno contra el de al lado. */
  private desbandada(r: Raider, st: State, s: number, dt: number): boolean {
    const T = r.tp, d = r.side, q = r.cho; let ws = r.ds + 7, wx = r.dx + d * 6, wy = 8.5 + (r.i % 3) * 1.7, w = 4.6, cara = Math.PI;
    if (T > 0.5) { cara = 0; if (r.vez !== 9) { r.vez = 9; r.tonel = -d * 6.283; }
      if (q && T < 1.7 && this.vivo(q)) { ws = 25; wx = 0; wy = 10; w = 4.4; if (Math.abs(q.rs - r.rs) < 4 && Math.abs(q.rx - r.rx) < 3.4 && Math.abs(q.ry - r.ry) < 3) { this.chispazo(r, q, 320); r.cho = q.cho = null; this.tumba(q, st, 0.5); this.tumba(r, st, 0.1); return r.on; } }
      else { const e = T - 0.5; w = 2.5; if (r.suerte < 0.5) { ws = 26 + e * 52; wx = d * (11 + e * 24) + Math.sin(T * 8 + r.seed) * 7; wy = 9 + e * 19; } else { ws = 18 + e * 34; wx = d * (22 + e * 9); wy = Math.abs(r.x) > Math.abs(this.edge(r.s, d)) + 1.5 ? -30 : 7.5; } }
      if ((r.tira -= dt) < 0 && r.carga > 0) { r.carga--; r.tira = 0.3; this.carga.suelta(Math.floor(Math.random() * 3), r.s - 1, r.x, r.y - 0.6, st.v * 0.82, d * rnd(2, 6), 2); }
    }
    r.face = damp(r.face, cara, 9, dt); this.muelle(r, ws, wx, wy, w, s, st, dt); return T < 3.6 || this.quita(r);
  }

  /** Sin mando: tumbos, trompo cruzando la pista, barrena o caída en llamas. Devuelve si sigue en escena. */
  private perdido(r: Raider, st: State, s: number, dt: number): boolean {
    const S = SPEC[r.k], G = this.lv.g, P = this.X.P, U = this.U, ru = r.k === 'rueda'; let n = 0; this.arde(r, dt, 1); if (this.estorba(r, r.x - this.sx0, r.s - s, dt)) r.vx += (Math.sign(r.x - this.sx0) || r.side) * 110 * dt; if (!r.fuera && r.k !== 'urchin' && r.t > (r.mode === 6 ? 0.1 : 0.4)) this.salta(r, 1, 0.65); // salta en el último momento
    if (r.mode === 4) {
      const g = this.ground(st, r.s, r.x, r.y, 0.3), d = Math.sign(r.vx) || 1; if (ru) { r.giro += Math.sign(r.giro) * 10 * dt; r.roll = Math.sign(r.giro) * Math.min(1.44, 0.14 + r.t * r.t * 0.62); r.pitch = 0; } else { r.giro *= Math.exp(-0.4 * dt); r.roll = -d * (0.08 + 0.2 * Math.abs(Math.sin(r.yaw))); r.pitch = 0.07 * Math.sin(r.yaw * 2); } // la rueda se tumba como una moneda
      r.yaw += r.giro * dt; r.v -= (ru ? 7 : 13) * dt; r.vx *= Math.exp(-0.25 * dt); r.s += r.v * dt; r.x += r.vx * dt; if (!g) this.despena(r); else r.y = damp(r.y, g.y, 24, dt);
      if ((n = tocan(520, dt))) P.emit({ p: de(r.p).addScaledVector(this.R, d * S.hw).addScaledVector(U, -0.2), n, v: t3().copy(this.run).multiplyScalar(0.72).addScaledVector(this.R, r.vx * 0.7).addScaledVector(U, 4), vel: 9, spread: 0.7, color: SPARK, size: 0.055, life: 0.6, grav: 24, drag: 0.5, stretch: 0.035 }); if ((n = tocan(60, dt))) P.emit({ p: r.p, n, v: t3().copy(this.run).multiplyScalar(0.66).addScaledVector(U, 1.5), vel: 3, spread: 1.2, color: GOMA, alpha: 0.3, size: 1.3, life: 0.8, drag: 1.8 });
      const muro = r.t > 0.2 && this.solid(st, r.s, r.x, r.y, 0.5); if (r.t > (ru ? 1.7 : 2) || muro || r.s < s - 12) { if (muro) r.como = 'muro'; this.wreck(r); return false; }
    } else if (r.mode === 5) {
      const ro = Math.min(2, r.t * 2.6), a = r.giro * r.t; r.vy -= G * 0.54 * dt; r.s += r.v * dt; r.x += (r.vx + ro * r.giro * Math.cos(a)) * dt; r.y += (r.vy - ro * Math.abs(r.giro) * Math.sin(a)) * dt; r.roll += r.giro * dt; r.pitch = damp(r.pitch, clamp(r.vy * 0.035, -1.1, 0.5), 5, dt); r.yaw = -r.vx * 0.02; r.face = damp(r.face, 0, 6, dt);
      const g = r.vy < 0 ? this.ground(st, r.s, r.x, r.y + 1, 0.3) : null; if (g && r.y < g.y + 0.8) { if (Math.random() < 0.5) { this.wreck(r); return false; } r.y = g.y + 0.9; r.mode = 2; r.t = 0; r.bounces = 1; r.vy = rnd(7, 11); r.v = Math.max(r.v, st.v + 3); r.spin.set(-rnd(5, 9), rnd(-3, 3), -Math.sign(r.vx) * rnd(3, 7)); this.golpetazo(r); } else { const muro = r.t > 0.3 && this.solid(st, r.s, r.x, r.y, 0.4), hondo = r.y < this.gy - 22; if (hondo || r.t > 3.4 || muro) { if (muro) r.como = 'muro'; else if (hondo && r.como !== 'cola') r.como = 'vacio'; this.wreck(r); return false; } }
    } else {
      const cae = r.mode === 6; r.vy -= G * (cae ? 0.6 : 1) * dt; r.s += r.v * dt; r.x += r.vx * dt; r.y += r.vy * dt; const w = r.spin.length(); if (w > 0.01) r.rot.premultiply(Q.setFromAxisAngle(de(r.spin).divideScalar(w), w * dt)); const g = r.vy < 0 && (!cae || r.t > 0.5) ? this.ground(st, r.s, r.x, r.y + 1, 0.3) : null;
      if (cae) { if ((g && r.y < g.y + 0.5) || r.y < r.y0 - 21 || r.t > 3) { this.wreck(r); return false; } }
      else { if (g && r.y < g.y + 0.3) { if (r.bounces++ > (r.k === 'truck' ? 2 : 1)) { this.wreck(r); return false; } r.y = g.y + 0.3; r.vy *= -0.5; r.v *= 0.9; r.spin.multiplyScalar(1.15); this.golpetazo(r); } const muro = r.t > 0.25 && this.solid(st, r.s, r.x, r.y, 0.6), hondo = r.y < this.gy - 24; if (muro || hondo || r.t > 3.5 || r.s < s - 60) { if (muro) r.como = 'muro'; else if (hondo && r.como !== 'cola') r.como = 'vacio'; this.wreck(r); return false; } }
    }
    return !this.arrolla(r, st);
  }
  /** Choque contra la pista de algo que da tumbos. */
  private golpetazo(r: Raider) { this.X.P.emit({ p: r.p, n: 300, v: t3().copy(this.run).multiplyScalar(0.7), vel: 14, spread: 1, color: SPARK, size: 0.055, life: 0.7, grav: 22, drag: 0.5, stretch: 0.035 }); this.X.D.burst(r.p, t3().copy(this.run).multiplyScalar(0.7).addScaledVector(this.U, 5), 3, 8, 0.6, 0.6, true); this.h.sound({ t: 'ram', pan: this.pan(r.p), dist: r.p.distanceTo(this.ship) }); }

  /** Los que ruedan: flanquean, disparan, embisten y saltan los huecos. */
  private rider(r: Raider, st: State, s: number, x: number, y: number, p: P3, dt: number, live: boolean): boolean {
    const S = SPEC[r.k], ds = r.s - s, dx = r.x - x, ur = r.k === 'urchin', ho = r.k === 'hound', ru = r.k === 'rueda', pan = r.tp >= 0; r.at -= dt;
    if (!pan && r.at < 0 && r.ds < 0 && r.t < 13 && this.angosto(st, s + 22, x, y, S.hw)) r.at = 0.6; // sigue sin haber sitio: espera detrás
    if (!pan && r.at < 0) {
      if (r.act === 'huye') return this.quita(r); const z = Math.random();
      if (ur) { if (r.act === 'llega') { r.act = 'salta'; r.at = 2.4; r.mode = 1; r.vy = rnd(9, 12); this.X.P.emit({ p: r.p, n: 80, v: de(this.run).multiplyScalar(0.8), vel: 9, spread: 1, color: SPARK, size: 0.05, life: 0.4, grav: 22, drag: 0.6, stretch: 0.03 }); } else if (r.act === 'salta') { this.wreck(r); return false; } }
      else if (ho) { r.act = r.t > 13 ? 'huye' : r.act === 'flanco' ? 'abre' : r.act === 'abre' ? 'embiste' : 'flanco'; r.at = r.act === 'embiste' ? 1.25 : r.act === 'abre' ? 0.7 : r.act === 'huye' ? 2 : 2.6; if (r.act === 'flanco') r.vez++; r.ds = rnd(1, 4); if (r.act === 'embiste') this.h.sound({ t: 'pasa', pan: this.pan(r.p), dist: 6 }); }
      else if (ru) { r.act = r.t > 14 ? 'huye' : 'flanco'; r.at = r.act === 'huye' ? 2 : rnd(2.4, 3.6); if (r.act === 'flanco') { r.ds = rnd(11, 22); if (!this.angosto(st, r.s, x, r.y, S.hw, -r.side)) r.side *= -1; this.h.sound({ t: 'pasa', pan: this.pan(r.p), dist: 9 }); } }
      else { r.act = r.t > 13 ? 'huye' : r.act === 'flanco' ? (z < 0.42 ? 'dispara' : z < 0.8 || r.k === 'truck' ? 'embiste' : 'flanco') : 'flanco'; r.at = r.act === 'dispara' ? 1.5 : r.act === 'embiste' ? 2.4 : r.act === 'huye' ? 2 : rnd(0.7, 1.6); if (r.act === 'flanco') { r.ds = rnd(6, 15) + (r.k === 'truck' ? 7 : 0); r.dx = rnd(6.5, 9.5); if (Math.random() < 0.6) this.lob(r, st, s, x); } }
    }
    const hunt = !pan && (r.act === 'embiste' || r.act === 'salta'); let ax = 0, giro = 0;
    if (pan) { ax = this.despavorido(r, st, s, x, dt); if (!r.on) return false; }
    else {
      let ws = hunt ? 1.5 : r.act === 'huye' ? -40 : r.ds, wx = hunt ? x : x + r.side * r.dx, brio = ho ? 24 : 17;
      if (ho && !hunt && r.act !== 'huye') { // en pareja: hombro con hombro, a empujones; luego se abren y cierran la pinza
        const q = this.pareja(r); if (r.act === 'abre') { ws = 3; wx = x + r.side * 9.5; } else if (q && r.act === 'flanco') { const l = (r.vez + r.bn) % 2 ? 1 : -1; ws = 9.5 + 3 * Math.sin(r.t * 2.1 + (r.side > 0 ? 0 : 2)); wx = x + l * (7.4 + (r.side === l ? 4.6 : 0)); brio = 28; if (r.roce < 0.1 && Math.abs(q.s - r.s) < 5.5) { r.vx += Math.sign(q.x - r.x) * 15; r.roce = rnd(0.35, 0.6); } } else { ws = r.act === 'llega' ? 16 : 11; wx = x + r.side * 7.6; }
      } else if (ru && r.act !== 'huye') { const g = this.ground(st, r.s, r.x, r.y, 1); ws = r.ds + Math.sin(r.t * 0.9 + r.seed) * 4; wx = g ? (r.side > 0 ? g.x1 - 0.45 : g.x0 + 0.45) : r.x; brio = 22; } // corre por el canto y cruza de un lado al otro
      else if (r.k === 'moto') { wx += Math.sin(r.t * 3.4 + r.seed) * 2.9; brio = 21; } else if (r.k === 'buggy' && !hunt) { const z = Math.sin(r.t * 1.7 + r.seed); wx += z * 2.2; giro = Math.cos(r.t * 1.7 + r.seed) * 0.55; }
      if (r.ds < 0 && !hunt && r.act !== 'huye') ws = r.ds; r.v = damp(r.v, clamp(st.v + (ws - ds) * (hunt ? 2.6 : 1.8), st.v * 0.45, st.v + (r.t < 1.2 ? 62 : 38)), 5, dt); ax = clamp((wx - r.x) * (hunt && ho ? 4.6 : 3.2), -brio, brio); if (!hunt && this.solid(st, r.s + 24, r.x, r.y, S.hw + 0.8)) ax = (r.x > x ? 1 : -1) * 15;
      if (r.k === 'truck' && ds > 7 && (r.tira -= dt) < 0 && r.carga > 0 && r.mode === 0) { r.tira = rnd(0.75, 1.3); this.arroja(r, st, x); }
    }
    const estorba = this.estorba(r, dx, ds, dt); if (estorba && !(pan && r.tp > 1.5)) ax = (Math.sign(dx) || r.side) * 30; if (estorba && r.mode === 0 && ds < 60 && (r.tapa > 0.26 || this.angosto(st, r.s, x, r.y, S.hw, Math.sign(dx) || r.side))) this.brinco(r, st, s, x); r.yaw = damp(r.yaw, giro, pan ? 1.5 : 5, dt); // nadie se queda delante de donde vas a pisar
    if (r.mode === 0) {
      const g = this.ground(st, r.s, r.x, r.y, 0.6), al = pan && r.tp > 1.5 && r.suerte < 0.42; if (!g) { if (al) { this.salta(r, 1, 0.65); this.despena(r); return true; } this.leap(r, st); } else { r.y = damp(r.y, g.y, 26, dt); r.vy = 0; const nx = r.x + r.vx * 0.09 + ax * dt, m = ru ? 0.25 : estorba ? 0.3 : 1.3; if (!hunt && !al && (nx < g.x0 + m || nx > g.x1 - m) && !this.ground(st, r.s, nx + Math.sign(ax) * 1.6, r.y)) { if (!pan) r.vx = damp(r.vx, 0, 24, dt); ax = pan ? -ax * 0.8 : 0; } } r.vx = damp(r.vx, ax, 7, dt); const n = ru || Math.abs(r.yaw) > 0.4 ? tocan(ru ? 260 : 150, dt) : 0;
      if (n) this.X.P.emit({ p: de(r.p).addScaledVector(this.U, ru ? 0.1 : -0.3), n, v: t3().copy(this.run).multiplyScalar(0.7).addScaledVector(this.U, 3), vel: 5, spread: 0.4, color: SPARK, size: 0.05, life: 0.45, grav: 22, drag: 0.6, stretch: 0.03 });
    } else {
      const sube = r.ent === 7; if (r.ent) { const n = tocan(420, dt); if (n) this.X.P.emit({ p: r.p, n, v: t3().copy(this.run).multiplyScalar(0.7).addScaledVector(this.U, sube ? -9 : 0), vel: 2.4, spread: 0.6, color: r.ent === 8 ? SPARK : FIRE, size: r.ent === 8 ? 0.07 : 0.2, life: 0.55, drag: 1.4, stretch: 0.012 }); }
      if (sube) r.vx = r.y > r.y0 + 0.5 ? clamp((r.xa - r.x) / Math.max(0.08, (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * this.lv.g * (r.y - r.y0)))) / this.lv.g), -16, 16) : 0; else if (ur && r.act === 'salta') r.vx = damp(r.vx, ax, 4, dt); else if (ur) r.vx = estorba ? damp(r.vx, clamp(ax, -22, 22), 9, dt) : damp(r.vx, clamp(ax, -7, 7), 3, dt); else if (estorba && r.ent !== 8 && this.ground(st, r.s + r.v * 0.25, r.x + Math.sign(ax) * 3, r.y)) r.vx = damp(r.vx, ax, 5, dt); r.vy -= this.lv.g * (ur ? 0.6 : 1) * dt; r.y += r.vy * dt; const g = this.ground(st, r.s, r.x, r.y - 0.5, 0.8);
      if (!g && r.vy < 0 && r.y < y - 1.2 && !pan && !ur && !r.salvado) { r.salvado = true; this.leap(r, st); this.X.P.emit({ p: r.p, n: 160, v: de(this.run).multiplyScalar(0.8).addScaledVector(this.U, -9), vel: 4, spread: 0.6, color: FIRE, size: 0.2, life: 0.5, drag: 1.4 }); }
      if (g && r.vy < 0 && r.y <= g.y) { r.y = g.y; if (ur && r.act === 'salta') { this.wreck(r); return false; } r.mode = 0; r.land = -r.vy; if (r.ent) this.slam(r, s); if (ur) { r.mode = 1; r.vy = 6 + 5 * ((r.seed * 7.3 + r.vez++ * 0.37) % 1); } this.X.P.emit({ p: r.p, n: ur ? 60 : 90, v: de(this.run).multiplyScalar(0.85), vel: 9, spread: ur ? 0.5 : 1.4, color: SPARK, size: 0.05, life: 0.5, grav: 24, drag: 0.5, stretch: 0.03 }); } if (r.y < y - 45) { this.wreck(r); return false; }
    }
    r.s += r.v * dt; r.x += r.vx * dt; if (pan && this.solid(st, r.s, r.x, r.y, 0.3)) { this.wreck(r); return false; }
    if (live && Math.abs(ds) < S.hl + 2 && Math.abs(dx) < S.hw + 1.9 && Math.abs(r.y - y) < 1.9) { if (ur) { this.zap(r.p); this.wreck(r); return false; } this.ram(r, st, x, 1); return true; }
    // si la pinza se cierra y ya no estás, se estampan entre ellos
    if (ho && r.act === 'embiste') { const q = this.pareja(r); if (q && q.mode < 2 && Math.abs(q.s - r.s) < 4.5 && Math.abs(q.x - r.x) < 3.1 && Math.abs(q.y - r.y) < 2) { this.chispazo(r, q, 420); this.wreck(r); if (this.vivo(q)) this.tumba(q, st, 0.3); return false; } }
    if (r.act === 'dispara' && live && !pan && r.at < 1.1) { r.shot -= dt; if (r.shot < 0 && Math.abs(ds) < 45) { r.shot = r.k === 'moto' ? 0.13 : 0.09; const m = this.at(r.s, r.x, r.y + S.gun, t3()), to = de(p).addScaledVector(this.U, rnd(0, 1.1)).addScaledVector(this.R, rnd(-1.5, 1.5)); this.fire(m, to, null, false); this.h.sound({ t: 'shot', pan: this.pan(m), dist: Math.abs(ds) }); } }
    const alza = r.k === 'moto' && (hunt || r.t < 1.6) ? 0.45 : 0; r.roll = damp(r.roll, -r.vx * (r.k === 'moto' ? 0.05 : ru ? 0.03 : 0.035) - (ru ? r.side * 0.07 : 0), 7, dt); r.pitch = damp(r.pitch, (r.mode ? r.vy * 0.016 : -r.land * 0.004) + alza, 8, dt); r.land = Math.max(0, r.land - dt * 60); r.hot = Math.max(0, r.hot - dt * 5); return true;
  }
  /** Lleva un instante tapando el camino: que se aparte. Con la nave en el aire se aparta en el acto y deja más hueco, que ahí se está mirando dónde caer. */
  private estorba(r: Raider, dx: number, ds: number, dt: number) { r.tapa = Math.abs(dx) < SPEC[r.k].hw + (this.pegada ? 1.4 : 3) && ds > (this.pegada ? 4 : 0) && ds < 60 ? r.tapa + dt : Math.max(0, r.tapa - dt * 2); return r.tapa > (this.pegada ? 0.12 : 0.02); }
  /** En esa franja no caben él y la nave uno al lado del otro; con `d`, solo mira ese lado. */
  private angosto(st: State, s: number, x: number, y: number, hw: number, d = 0) { const g = this.ground(st, s, x, y, 0.6), a = hw * 2 + 1.6; return !!g && (d < 0 || g.x1 - x < a) && (d > 0 || x - g.x0 < a); }
  /** Por qué lado de la nave cabe: el suyo si hay sitio; si no, el otro. */
  private lado(r: Raider, st: State, x: number) { const d = Math.sign(r.x - x) || r.side, w = SPEC[r.k].hw; return this.angosto(st, r.s, x, r.y, w, d) && !this.angosto(st, r.s, x, r.y, w, -d) ? -d : d; }
  /** Tapa el camino y no hay sitio a los lados: salta a la franja vecina o te pasa por encima y se queda detrás. */
  private brinco(r: Raider, st: State, s: number, x: number) {
    const G = this.lv.g, ds = r.s - s, H = 5.6 + Math.max(0, ds - 13) * 0.16, T = 2 * Math.sqrt((2 * H) / G), hw = SPEC[r.k].hw; r.mode = 1; r.ent = 8; r.vy = Math.sqrt(2 * G * H); r.vx = 0; r.tapa = 0; r.salvado = false; let d = r.side * 9, o: Suelo | null = null;
    for (let i = 0; i < 4 && !o; i++) { d = r.side * (i % 2 ? -1 : 1) * (i < 2 ? 9 : 14); o = this.ground(st, r.s + st.v * T, x + d, r.y, 0.4); if (o && Math.abs(clamp(x + d, o.x0 + 1.4, o.x1 - 1.4) - x) < hw + 2) o = null; }
    if (o) { r.side = Math.sign(d); r.vx = clamp((clamp(x + d, o.x0 + 1.4, o.x1 - 1.4) - r.x) / T, -24, 24); } else { r.ds = -15; r.at = Math.max(r.at, 1.6); if (r.act === 'embiste') r.act = 'flanco'; }
    if (r.k !== 'truck') r.tonel = -r.side * 6.283; this.h.sound({ t: 'pasa', pan: this.pan(r.p), dist: 4 });
  }
  /** El otro mastín de la pareja, si sigue en pie. */
  private pareja(r: Raider) { for (const q of this.all) if (q !== r && q.k === r.k && q.bn === r.bn && this.vivo(q)) return q; return null; }
  /** Un trasto por la borda, siempre hacia fuera de tu línea. */
  private arroja(r: Raider, st: State, x: number) { const S = SPEC[r.k], d = Math.sign(r.x - x) || r.side; r.carga--; r.lanza = 0.45; this.carga.suelta(Math.floor(Math.random() * 3), r.s - S.hl * 0.8, r.x + rnd(-0.8, 0.8), r.y + S.gun * 0.8 + 0.6, st.v * rnd(0.52, 0.7), d * rnd(1, 7), rnd(5, 11)); }
  /** Pánico en tierra: volantazos, trastos por el suelo y cada uno escapa como puede. Devuelve el empujón lateral. */
  private despavorido(r: Raider, st: State, s: number, x: number, dt: number): number {
    const T = r.tp, fin = T > 1.5, c = r.suerte, ds = r.s - s; let ax = Math.sin(T * (5 + (r.seed % 1.6)) + r.seed) * (18 + 6 * Math.min(1, T)), v = st.v + 9 + T * 9;
    if (fin && c < 0.42) { ax = (Math.sign(r.x) || r.side) * 36; v = st.v + 13; } // al vacío por su propio pie
    else if (fin && c < 0.72) { v = st.v * 0.5; const l = this.lado(r, st, x); ax = clamp((x + l * 8.5 - r.x) * 5, -28, 28); } // frena en seco y se queda para la Cosechadora
    else if (fin) { v = st.v + 50; ax = ax * 0.6 + clamp((x + this.lado(r, st, x) * 9 - r.x) * 4, -22, 22); } // sale disparado, siempre por un lado
    r.v = damp(r.v, v, 3, dt); r.yaw = damp(r.yaw, clamp(-ax * 0.03, -0.8, 0.8), 7, dt); if (r.carga > 0 && (r.tira -= dt) < 0 && T > 0.3) { r.tira = 0.24; this.arroja(r, st, x); }
    if ((fin && (ds > 190 || ds < -34)) || T > 7) this.quita(r); return ax;
  }
  private ram(r: Raider, st: State, x: number, k: number) { const sd = Math.sign(r.x - x) || r.side; r.como = 'choque'; r.mio = 1.2; this.onda(de(this.ship).lerp(r.p, 0.5).addScaledVector(this.U, 0.6), 4.5); this.knock(r, sd, r.k === 'truck' ? 15 : rnd(18, 28) * k, st); const c = de(this.ship).lerp(r.p, 0.5).addScaledVector(this.U, 0.6); this.X.P.emit({ p: c, n: 520, v: de(this.run).multiplyScalar(0.8), vel: 17, spread: 0.6, color: SPARK, size: 0.06, life: 0.7, grav: 22, drag: 0.5, stretch: 0.035 }); this.X.D.burst(c, de(this.run).multiplyScalar(0.85).addScaledVector(this.U, 5), 5, 9, 0.6, 0.5, true); this.zap(r.p); this.glow(c, 0xffc070, 700); this.h.sound({ t: 'ram', pan: this.pan(r.p), dist: 2 }); this.h.shake(0.4); }

  private draw(r: Raider, dt: number) {
    const ur = r.k === 'urchin', ru = r.k === 'rueda', m = r.mode, trote = r.k === 'hound' && m === 0 ? r.t * 10 + r.seed : 0; this.at(r.s, r.x, r.y + (m === 3 || m === 5 ? 0 : ur ? 1.05 : ru ? 0 : m === 4 ? 0.3 : m < 2 ? 0.45 + Math.sin(r.t * 7 + r.seed) * 0.07 + (trote ? Math.abs(Math.sin(trote)) * 0.3 : 0) : 0.6), r.p); const A = this.a; { const w = (m === 2 || m === 3 || m === 5) && r.or < 0 && r.k !== 'boss' && this.cae && r.s > this.sy + 3 ? paraFuera(r.p, SPEC[r.k].hw, this.R) : 0; r.fue = r.t < 0.05 ? w : damp(r.fue ?? 0, w, w ? 6 : 2.5, dt); if (Math.abs(r.fue) > 0.02) r.p.addScaledVector(this.R, r.fue); } /* con un salto por delante, los que vuelan dejan libre la caída */ r.o.position.copy(r.p); r.o.visible = true; r.o.quaternion.setFromRotationMatrix(M.makeBasis(t3(A[3], A[4], A[5]), t3(A[6], A[7], A[8]), t3(-A[9]!, -A[10]!, -A[11]!)));
    if (ru) r.body.position.y = m === 2 || m === 6 ? -RADIO * BIG.rueda : 0; if (m === 2 || m === 6) r.o.quaternion.multiply(r.rot); else r.o.quaternion.multiply(r.rot.setFromEuler(E.set(r.pitch + Math.sin(r.t * 31 + r.seed) * 0.006 + (trote ? Math.cos(trote) * 0.09 : 0), r.face - r.vx * (m === 3 ? 0.02 : m === 4 ? 0 : 0.014) + r.yaw, r.roll + r.vuelta + Math.sin(r.t * 23) * 0.008 + (r.k === 'truck' ? Math.sin(r.t * 2.3 + r.seed) * 0.055 : 0) + r.hot * 0.03 * Math.sin(r.t * 90), ru ? 'YXZ' : 'XYZ')));
    if (ur) r.body.rotation.x -= (r.v / 1.1) * dt * 0.35; for (const q of r.rotors) if (ru) q.rotation.x -= (r.v / RADIO) * dt * 0.34; else q.rotation.y += dt * (m === 5 ? 9 : 38); if (r.crew) { const e = Math.sin(r.t * 5 + r.seed), w = Math.sin(r.t * 0.8 + r.seed); if (r.tp >= 0) r.crew.rotation.set(-0.25 + e * 0.2, Math.PI + e * 0.5, e * 0.3); else r.crew.rotation.set(-0.12 + e * 0.13, w * 1.1 + r.side * 1.2, e * 0.16); }
  }
  /** Quien va subido: te amenaza con el puño, tira trastos, mira atrás cuando tiene miedo y levanta los brazos cuando todo está perdido. */
  private pasajero(r: Raider, dt: number) {
    const a = SITIO[r.k]!; Q.copy(r.o.quaternion); let g: Gesto = 'agarra'; r.lanza = Math.max(0, r.lanza - dt); if (r.k === 'vulture') g = 'cuelga'; else if (r.mode > 3) g = 'brazos'; else if (r.tp >= 0) g = r.tp < 0.9 ? 'atras' : 'brazos'; else if (r.lanza > 0) g = 'lanza'; else if (Math.sin(r.t * 1.1 + r.seed) > -0.35) g = 'puño';
    if (r.k === 'truck' && g !== 'atras') Q.multiply(ATRAS); this.gente.lleva(r.quien, t3(a[0], a[1], a[2]).applyQuaternion(r.o.quaternion).add(r.p), Q, g);
  }
  /** Foco del buitre: te persigue con retraso y pinta un charco de luz en la pista. */
  private sx = 0; private lightcone(r: Raider | null, s: number, x: number, dt: number) {
    if (!r) { this.beam.visible = false; setSpot(0, null); return; } this.sx = damp(this.sx, x + Math.sin(r.t * 1.7) * 3.4, 2.6, dt); const to = this.at(s + 9 + Math.sin(r.t * 1.1) * 6, this.sx, this.gy, t3()), from = de(r.p).addScaledVector(this.U, -1), d = de(from).sub(to), L = d.length(); this.beam.visible = true; this.beam.position.copy(from); this.beam.quaternion.setFromUnitVectors(t3(0, 1, 0), d.divideScalar(L)); this.beam.scale.set(3.3, L, 3.3); setSpot(0, to, 3.4, Math.min(1, r.t / 2) * 5);
  }
  // --- autodisparo: ráfagas al que esté más a tiro, con margen para que se luzcan antes, y cohetes que buscan
  private atiro(r: Raider, s: number) { if (r.or >= 0) return !r.blindado && this.vivo(r) && r.s > s - 3 && r.s < s + 70; return this.vivo(r) && r.act !== 'huye' && r.tp < -5 && !r.ent && r.t > (GRACIA[r.k] ?? 2.8) + (r.k === 'wasp' ? r.i * 0.7 : 0) && r.s > s - 3 && r.s < s + 70; }
  private guns(act: Raider[], st: State, s: number, guns: P3[], live: boolean, dt: number) {
    if (live) {
      if (!this.aim || !this.atiro(this.aim, s) || Math.random() < dt * 0.35) { let m = 1e9; this.aim = null; for (const r of act) { const d = Math.abs(r.s - s) - (r.k === 'urchin' ? 8 : 0); if (d < m && this.atiro(r, s)) { m = d; this.aim = r; } } }
      this.gunT -= dt; if (this.aim && this.gunT < 0) { this.gunN++; this.gunT = this.gunN % 7 === 0 ? 0.42 : 0.085; const g = guns[this.gunN % guns.length]; if (g) { this.fire(g, de(this.aim.p).addScaledVector(this.U, SPEC[this.aim.k].fly ? rnd(-0.3, 0.3) : 0.8), this.aim, true); this.h.sound({ t: 'shot', pan: 0, dist: 3, mine: true }); } }
      this.rockT -= dt; if (this.rockT < 0) { const c = act.filter((r) => this.atiro(r, s) && r.k !== 'urchin' && r.s > s + 6); if (!c.length) this.rockT = 0.3; else { this.rockT = 1.7; const r = c[Math.floor(Math.random() * c.length)]!; for (const i of [0, 1]) { const q = this.rockets.find((z) => !z.on), g = guns[i]; if (!q || !g) continue; this.faros.golpe(g, this.run, 1.8, CIAN, 0.12, 0.6); q.on = true; q.o.visible = true; q.t = -i * 0.12; q.r = r; q.a.copy(g); q.b.copy(r.p); q.m.copy(g).addScaledVector(this.U, rnd(5, 9)).addScaledVector(this.R, (i ? 1 : -1) * rnd(4, 8)).addScaledVector(this.F, 9); this.X.P.emit({ p: g, n: 60, v: this.run, vel: 6, spread: 0.2, color: HUMO, alpha: 0.3, size: 0.5, life: 0.5, drag: 2 }); } } }
    }
    this.estelas.arrastra(t3().copy(this.run).multiplyScalar(0.86), dt); for (let i = 0; i < this.rockets.length; i++) { const q = this.rockets[i]!; if (!q.on) { this.estelas.quita(i); continue; } q.t += dt / 0.85; q.a.addScaledVector(this.run, dt); q.m.addScaledVector(this.run, dt); if (q.r?.on) q.b.copy(q.r.p); else q.b.addScaledVector(this.run, dt); const k = clamp(q.t, 0, 1), e = k * k * (1.6 - 0.6 * k), was = de(q.o.position).addScaledVector(this.run, dt), n = 1 - e; q.o.position.copy(q.a).multiplyScalar(n * n).addScaledVector(q.m, 2 * n * e).addScaledVector(q.b, e * e); const d = de(q.o.position).sub(was); if (d.lengthSq() > 1e-5) q.o.quaternion.setFromUnitVectors(t3(0, 0, -1), d.normalize()); if (q.t > 0) { this.estelas.pon(i, q.o.position, this.cam, 2.6, 0.2); this.faros.pon(q.o.position, 0.8, CIAN, 0.9, 0.15); this.X.P.emit({ p: q.o.position, n: 260 * dt, v: de(this.run).multiplyScalar(0.86), vel: 0.6, spread: 0.08, color: ESTELA, alpha: 0.3, size: 0.5, life: 0.8, drag: 1.4 }); this.X.P.emit({ p: q.o.position, n: 200 * dt, v: de(this.run).multiplyScalar(0.94), vel: 1, spread: 0.05, color: BLUE, size: 0.2, life: 0.12, drag: 1 }); } if (q.t >= 1) { q.on = false; q.o.visible = false; this.boom(de(q.b), 0.38); this.onda(q.b, 4.2); if (q.r && this.vivo(q.r)) this.hurt(q.r, 8, st, true); } } this.estelas.flush();
  }
  /** Trazadoras: viajan con la carrera para que se lean a cualquier velocidad. */
  private shots(st: State, dt: number) {
    let hay = false; for (let i = 0; i < this.tr.length; i++) { const t = this.tr[i]!; if (!t.on) continue; hay = true; t.t += dt; t.a.addScaledVector(this.run, dt); if (t.r?.on) t.b.copy(t.r.p).addScaledVector(this.U, SPEC[t.r.k].fly ? 0 : 0.8); else t.b.addScaledVector(this.run, dt); const k = t.t / t.d; if (k >= 1) { t.on = false; M.makeScale(0, 0, 0); this.tim.setMatrixAt(i, M); if (t.r) { if (t.r.on) { this.X.P.emit({ p: t.b, n: 46, v: de(this.run).multiplyScalar(0.84), vel: 13, spread: 0.3, color: BLUE, size: 0.06, life: 0.35, grav: 14, drag: 0.6, stretch: 0.035 }); this.faros.golpe(t.b, this.run, 1.9, HIELO, 0.08, 0.3); if (this.vivo(t.r)) this.hurt(t.r, t.hurt, st, true); } } else if (t.suelo) { this.suelo(t.b); marcas.tiro(t.b); } else if (t.b.distanceToSquared(this.ship) < 64) this.zap(t.a); continue; }
      const d = de(t.b).sub(t.a), L = d.length(), c = de(t.a).addScaledVector(d, k), len = Math.min(5, L * 0.45), an = 3; if (t.hurt) { this.tim.setMatrixAt(i, M.makeScale(0, 0, 0)); this.trazos.linea(t3().copy(c).addScaledVector(d, -Math.min(17, L * k) / (L || 1)), c, 0.27, CIAN, 1.7, { cola: 0.6 }); this.faros.pon(c, 0.7, HIELO, 0.8); continue; } Q.setFromUnitVectors(t3(0, 0, 1), d.divideScalar(L || 1)); this.tim.setMatrixAt(i, M.compose(c, Q, t3(an, an, len))); } if (hay) this.tim.instanceMatrix.needsUpdate = true;
  }
  private lobbed(st: State, y: number, p: P3, live: boolean, dt: number) { const G = this.lv.g; for (const b of this.bombs) { if (!b.on) continue; b.t += dt; b.vy -= G * 0.7 * dt; b.s += b.vs * dt; b.x += b.vx * dt; b.y += b.vy * dt; const g = this.ground(st, b.s, b.x, b.y + 0.6, 0.2); this.at(b.s, b.x, b.y, b.o.position); b.o.rotation.set(b.t * 9, b.t * 4, 0); this.X.P.emit({ p: b.o.position, n: 160 * dt, v: de(this.run).multiplyScalar(0.7), vel: 1, spread: 0.1, color: FIRE, size: 0.22, life: 0.3, drag: 1 }); if ((g && b.vy < 0 && b.y < g.y + 0.3) || b.y < y - 25) { b.on = false; b.o.visible = false; this.boom(de(b.o.position), 0.85); if (live && b.o.position.distanceTo(p) < 15) this.zap(b.o.position); } } }
  /** El disparo o la metralla se deshace contra la burbuja: destello y zumbido, nada más. */
  private zap(from: P3) { const d = de(from).sub(this.ship); this.uDir.value.set(d.dot(this.R) / 3.1, d.dot(this.U) / 1.5 + 0.3, -d.dot(this.F) / 3.2).normalize(); this.uHit.value = 1; this.h.sound({ t: 'zap', pan: this.pan(from), dist: 1 }); }
  /** Salto del vehículo: la parábola justa para caer en el siguiente suelo; si no lo hay, al vacío. */
  private leap(r: Raider, st: State) { r.mode = 1; let g: Suelo | null = null, d = 6; for (; d < 110 && !g; d += 4) g = this.nearest(st, r.s + d, r.x, r.y); if (!g) { r.vy = 3; return; } const T = (d + 5) / Math.max(25, r.v), G = this.lv.g * (r.k === 'urchin' ? 0.6 : 1); r.vy = clamp((g.y + 0.2 - r.y + 0.5 * G * T * T) / T, 2, 26); let tx = clamp(r.x, g.x0 + 1.6, g.x1 - 1.6); const a = SPEC[r.k].hw + 1.8, n = this.sx0; if (Math.abs(tx - n) < a) for (const e of tx < n ? [-1, 1] : [1, -1]) { const q = clamp(n + e * (a + 0.6), g.x0 + 1.6, g.x1 - 1.6); if (Math.abs(q - n) >= a) { tx = q; break; } } r.vx = clamp((tx - r.x) / T, -22, 22); }
  /** Bomba: cae por delante y a un lado, donde se ve estallar sin tapar el camino. */
  private lob(r: Raider, st: State, s: number, x: number) { const b = this.bombs.find((q) => !q.on); if (!b || r.mode === 2 || r.mode > 3) return; const T = 0.95, G = this.lv.g * 0.7, ts = s + st.v * T + rnd(12, 26), tx = x - r.side * rnd(2, 8); b.on = true; b.o.visible = true; b.t = 0; b.s = r.s; b.x = r.x; b.y = r.y + (r.mode === 3 ? 0 : 1.6); b.vs = (ts - r.s) / T; b.vx = (tx - r.x) / T; b.vy = (st.y - b.y + 0.5 * G * T * T) / T; }
  // --- para las armas de La Huida (src/run): a quién se puede dar entre `de` y `a` metros, y darle
  blancos(s: number, de = -6, a = 90): Raider[] { return this.all.filter((r) => r.on && r.mode !== 2 && r.act !== 'muere' && !r.blindado && r.fuse < 0 && r.s > s + de && r.s < s + a); }
}
/** Segundos de lucimiento antes de que la nave les abra fuego. */ const GRACIA: Partial<Record<Kind, number>> = { boss: 3.5, wasp: 4.4, hound: 3.8, vulture: 4.5, rueda: 4.2, truck: 3.4 };
/** Dónde se sube el que hace gestos: metros reales desde el origen del vehículo. */
const SITIO: Partial<Record<Kind, readonly [number, number, number]>> = { truck: [0, 5.15, 1.1], rueda: [0, 2.62, 0.1], vulture: [1.15, -3.5, 0.6] }, ATRAS = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
/** Bocas de las chimeneas del Caudillo. */
const STACKS = [[1.84, 7.16, 3.76], [2.2, 8.31, 4.58], [1.65, 7.64, 5.31], [2.48, 6.4, 5.5], [-1.84, 7.16, 3.76], [-2.2, 8.31, 4.58], [-1.65, 7.64, 5.31], [-2.48, 6.4, 5.5]] as const;
const step2 = (a: V) => smoothstep(-0.1, 0.1, a);
/** Centros de las turbinas del buitre y asientos del artillero, en ejes del modelo. */
const DUCTS: [number, number, number][] = [[-2.99, 0.24, -0.28], [2.99, 0.24, -0.28]], CREW: Partial<Record<Kind, [number, number, number]>> = { hound: [0, 1.69, 0.58], boss: [0, 4.2, -0.96] };
