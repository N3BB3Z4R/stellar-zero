// La cortina del duelo (`sim/bucle.ts`): cuando el caudillo sigue en pie, suelta una pared del tiempo de su mundo que llega de frente, la nave la atraviesa y al salir está otra vez en la fase 2.
// Es un túnel de gas en ejes de la pista: tapa el decorado, los lados y el cielo, nunca la calzada. Corre hacia atrás con un contador propio, que no sabe nada del salto: por eso no se nota. Se arma al cargar y en carrera solo cambian uniformes.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogD, uFogSun, uSkyGain, uTint, uZen, type Environment } from '../render/environment.ts';
import { D, desenlace } from '../sim/duelo.ts';
import type { Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import type { Particles } from './particles.ts';
const { Fn, Discard, If, attribute, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, float, floor, int, log2, max, mix, mod, modelWorldMatrix, positionLocal, screenSize, sin, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
/** De cada mundo: gas en sombra, gas a la luz, y lo que vuela suelto: color, si brilla (0) o es polvo (opacidad), tamaño, estirado, cuántas y cuánto pesa. */
interface Tiempo { a: number; b: number; c: [number, number, number]; op: number; r: number; e: number; n: number; g: number }
const TIEMPO: Tiempo[] = [
  { a: 0x4a4288, b: 0xe8a094, c: [0.5, 3, 2.7], op: 0, r: 0.09, e: 0.01, n: 60, g: -1 },
  { a: 0x1c3a60, b: 0xa8c8e4, c: [0.75, 0.85, 0.95], op: 0.55, r: 0.12, e: 0.012, n: 150, g: 5 },
  { a: 0x41425a, b: 0xd09a78, c: [0.5, 0.33, 0.22], op: 0.5, r: 0.12, e: 0.012, n: 110, g: 3 },
  { a: 0x34202c, b: 0xb87048, c: [0.45, 0.25, 0.16], op: 0.55, r: 0.14, e: 0.012, n: 100, g: 1 },
  { a: 0x1e141c, b: 0x7c3c26, c: [8, 2, 0.3], op: 0, r: 0.07, e: 0.012, n: 90, g: -2 },
  { a: 0x0e2a2e, b: 0x5e9a92, c: [0.45, 0.62, 0.65], op: 0.3, r: 0.035, e: 0.05, n: 170, g: 30 },
  { a: 0x1c1648, b: 0xc06a78, c: [4, 2, 5], op: 0, r: 0.06, e: 0.012, n: 60, g: 0 },
  { a: 0x625c56, b: 0xd6cec0, c: [0.6, 0.62, 0.6], op: 0.35, r: 0.04, e: 0.045, n: 150, g: 26 },
  { a: 0x1a3646, b: 0x9cbccc, c: [0.6, 0.7, 0.75], op: 0.4, r: 0.05, e: 0.045, n: 170, g: 24 },
  { a: 0x66382a, b: 0xe0a870, c: [0.6, 0.36, 0.2], op: 0.5, r: 0.11, e: 0.014, n: 130, g: 2 },
  { a: 0x260c0c, b: 0x9a381c, c: [9, 1.8, 0.2], op: 0, r: 0.08, e: 0.012, n: 100, g: -2 },
  { a: 0x525848, b: 0xbcc29c, c: [0.5, 0.55, 0.45], op: 0.35, r: 0.04, e: 0.045, n: 150, g: 26 },
  { a: 0x16161a, b: 0x84848a, c: [0.35, 0.35, 0.37], op: 0.6, r: 0.11, e: 0.01, n: 120, g: 3 },
  { a: 0x7c8ca2, b: 0xe2eaf2, c: [0.85, 0.9, 0.95], op: 0.6, r: 0.13, e: 0.012, n: 190, g: 5 },
];
/** Medio ancho por dentro, hasta dónde llega por delante y por detrás. La calzada tiene 15 a cada lado. */ const ANCHO = 16.2, LEJOS = 125, ATRAS = -44, BOLAS = 90;
const sv = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, P0 = new THREE.Vector3(), V0 = new THREE.Vector3(), CO = new THREE.Color();
/** Segundos que dura entera, y desde cuándo no queda nada. */ export const FIN = D.llega + 0.95;

/** Lo que tapa la cortina, para lo que brilla sin aire de por medio y se vería a través de ella. */ export const velo = { k: 0 };

export class Cortina {
  root = new THREE.Group(); /** Segundos desde que la suelta; -1, no la hay. */ t = -1; /** Lo que tapa el aire, de 0 a 1. */ k = 0;
  private corre = uniform(0); private cerca = uniform(200); private lejos = uniform(200); private tapa = uniform(0); private sube = uniform(0); private manta = uniform(0); private nx = uniform(0); private A = uniform(new THREE.Color()); private B = uniform(new THREE.Color()); private aire = uniform(new THREE.Color());
  private W: Tiempo; private denso: number; private piso = 0; private s = 0; private pend = 0; private a = new Float64Array(12); private M = new THREE.Matrix4(); private G: { dispose(): void }[] = []; private lv: Level; private cu: Curve; private suelo: (st: State) => number;
  /** Luces y aire del fotograma anterior, sin la cortina: al otro lado son otros, y se pasa de unos a otros poco a poco. */ private L = new Float32Array(26); private dif = new Float32Array(26); private salto = -1; private lleno = false;
  constructor(lv: Level, cu: Curve, [TL, TE, , TD]: THREE.Texture[], pocas: boolean, suelo: (st: State) => number) {
    this.lv = lv; this.cu = cu; this.suelo = suelo; const W = (this.W = TIEMPO[lv.world]!); this.denso = lv.duelo!.entrada![2] >= 110 ? 0.045 : 0.03; this.A.value.set(W.a).multiplyScalar(0.8); this.B.value.set(W.b).multiplyScalar(0.55); this.root.visible = false; this.root.name = 'cortina'; this.root.matrixAutoUpdate = false;
    const mezcla = (m: THREE.MeshBasicNodeMaterial) => { m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide; m.forceSinglePass = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; this.G.push(m); return m; };
    // --- la pared: dos capas de gas que corren a distinto paso
    const pos: number[] = [], dat: number[] = [], ix: number[] = [], Z = [ATRAS, -20, -8, 0, 8, 16, 26, 38, 52, 68, 86, 105, LEJOS], perfil = (z: number) => { const h = 21 - 14 * sv(z, 60, LEJOS), q: [number, number][] = [[-ANCHO, -60], [-ANCHO, -20], [-ANCHO, 0]]; for (let i = 0; i <= 16; i++) { const g = Math.PI * (1 - i / 16), c = Math.cos(g), s = Math.sin(g); q.push([ANCHO * Math.sign(c) * Math.abs(c) ** 0.55, h * 0.3 + h * 0.7 * Math.abs(s) ** 0.7]); } q.push([ANCHO, 0], [ANCHO, -20], [ANCHO, -60]); return q; };
    const n = perfil(0).length; for (const z of Z) { const q = perfil(0), r = perfil(z); let u = 0; q.forEach((p, i) => { if (i) u += Math.hypot(p[0] - q[i - 1]![0], p[1] - q[i - 1]![1]); pos.push(r[i]![0], r[i]![1], -z); dat.push(u, z, 0); }); } for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < n; i++) { const o = j * n + i; ix.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
    { const o = pos.length / 3; for (const [x, y] of [[-ANCHO, -60], [ANCHO, -60], [-ANCHO, 9], [ANCHO, 9]] as const) { pos.push(x, y, -LEJOS); dat.push(x + 90, LEJOS + y, 1); } ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 3)); g.setIndex(ix); this.G.push(g); const m = mezcla(new THREE.MeshBasicNodeMaterial()), d: V = varying(attribute('aD', 'vec3')), alto: V = varying(smoothstep(-14, 16, positionLocal.y));
    m.positionNode = positionLocal.add(vec3(0, smoothstep(2, 12, positionLocal.y).mul(this.sube), 0));
    m.fragmentNode = Fn(() => {
      const T = (p: V): V => texture(TD!, p), z: V = d.y, q: V = vec2(d.x, z.add(this.corre)).toVar(), w: V = T(q.mul(vec2(0.011, 0.007)).add(0.37)).toVar(), f: V = q.add(w.xy.sub(0.5).mul(3)).toVar();
      // tres tamaños de humo; el relieve sale de mirar los dos mayores un poco más arriba, que es de donde viene la luz
      const E1 = vec2(0.017, 0.0115), E2 = vec2(0.049, 0.027), q2: V = vec2(d.x, z.add(this.corre.mul(1.35))).add(w.yx.mul(2)).toVar(), g1: V = T(f.mul(E1)).z.toVar(), g1b: V = T(f.add(vec2(2.4, -1.4)).mul(E1)).z, g2: V = T(q2.mul(E2)).z.toVar(), g2b: V = T(q2.add(vec2(0.9, -0.5)).mul(E2)).z, g3: V = T(q2.mul(vec2(0.137, 0.071)).add(0.61)).z.toVar();
      const n: V = g1.mul(0.52).add(g2.mul(0.31)).add(g3.mul(0.17)).toVar(), borde = n.sub(0.5).mul(46), al: V = mix(smoothstep(-9, 9, z.sub(this.cerca).add(borde)).mul(smoothstep(-9, 9, this.lejos.sub(z).add(borde))), smoothstep(0, 0.5, this.tapa.mul(1.5).sub(n.oneMinus())), d.z).toVar();
      If(al.lessThan(0.004), () => { Discard(); });
      const rel: V = g1.sub(g1b).mul(1.1).add(g2.sub(g2b).mul(0.8)), luz: V = smoothstep(-0.25, 1.2, alto.mul(0.4).add(rel.mul(0.8)).add(n.sqrt().mul(0.55))), c: V = mix(this.A, this.B, luz.mul(0.7).add(0.2)).mul(n.sqrt().mul(0.4).add(0.72)), l: V = smoothstep(25, 112, z).mul(0.86);
      return vec4(mix(c, this.aire, l).mul(al), al);
    })();
    const pared = new THREE.Mesh(g, m); pared.frustumCulled = false; pared.renderOrder = 3; this.root.add(pared);
    // --- gas a ras de calzada en el instante del cambio: espeso detrás de la nave (ahí puede acabarse la pista) y fino delante, con las líneas a la vista
    const gs = new THREE.PlaneGeometry(ANCHO * 2, 100, 24, 40); gs.rotateX(-Math.PI / 2); gs.translate(0, 0.55, -6); this.G.push(gs); const mm = mezcla(new THREE.MeshBasicNodeMaterial());
    const lej: V = vec2(positionLocal.x.sub(this.nx), positionLocal.z.mul(0.55)).length(); mm.positionNode = positionLocal.add(vec3(0, smoothstep(2.4, 6, lej).mul(1), 0)); // hace hueco a la nave
    mm.fragmentNode = Fn(() => {
      const T = (p: V): V => texture(TD!, p), p: V = varying(positionLocal), z: V = p.z.negate(), q: V = vec2(p.x, z.add(this.corre)).toVar(), w: V = T(q.mul(vec2(0.023, 0.012)).add(0.11)).toVar(), f: V = q.add(w.xy.sub(0.5).mul(2.5)).toVar(), g1: V = T(f.mul(vec2(0.027, 0.011))).x.mul(0.6).add(T(f.mul(vec2(0.071, 0.026)).add(0.43)).y.mul(0.4)).toVar();
      const orilla: V = smoothstep(12.6, 14.4, p.x.abs()).mul(0.6).oneMinus(), pico: V = this.manta.mul(this.manta).mul(this.manta), delante: V = mix(smoothstep(0.3, 0.72, g1).mul(0.5).add(0.12), float(0.9), pico).mul(orilla).mul(smoothstep(12, 42, z).oneMinus()), al: V = mix(float(0.98), delante, smoothstep(3, 9, z)).mul(this.manta).toVar();
      return vec4(mix(this.A, this.B, smoothstep(0.1, 0.9, g1).mul(0.4).add(0.3)).mul(g1.mul(0.25).add(0.8)).mul(al), al);
    })();
    const suave = new THREE.Mesh(gs, mm); suave.frustumCulled = false; suave.renderOrder = 2.9; this.root.add(suave);
    // --- bocanadas pegadas a la pared: son las que dan bulto y pasan de largo junto a la nave
    const N = pocas ? 40 : BOLAS, a = new Float32Array(N * 4), b = new Float32Array(N * 4), L = LEJOS - ATRAS, al = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < N; i++) { const techo = i % 4 === 3, e = i % 2 ? 1 : -1, r = 4.5 + al(i, 1) * 4.5, capa = al(i, 5) < 0.55 ? 3 : 1, f = capa === 3 ? 14 + Math.floor(al(i, 6) * 22) : 9 + Math.floor(al(i, 6) * 12); a.set(techo ? [(al(i, 2) * 2 - 1) * 13, 17 + al(i, 3) * 4, ((i + al(i, 4)) / N) * L, r] : [e * (16.5 + al(i, 2) * 3.5), -3 + al(i, 3) ** 1.3 * 17, ((i + al(i, 4)) / N) * L, r], i * 4); b.set([capa, f, al(i, 7) * 6.28, al(i, 8) * 7 + 0.5], i * 4); }
    const gi = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(2, 2); gi.index = pl.index; gi.setAttribute('position', pl.attributes.position!); gi.setAttribute('uv', pl.attributes.uv!); gi.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); gi.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); gi.instanceCount = N; this.G.push(gi);
    const mb = mezcla(new THREE.MeshBasicNodeMaterial()), aA: V = attribute('aA', 'vec4'), aB: V = attribute('aB', 'vec4'), z: V = mod(aA.z.sub(this.corre), L).add(ATRAS), vp: V = cameraViewMatrix.mul(modelWorldMatrix).mul(vec4(aA.x, aA.y.add(smoothstep(2, 12, aA.y).mul(this.sube)), z.negate(), 1)), cs: V = cos(aB.z), sn: V = sin(aB.z), o: V = uv().sub(0.5).mul(2);
    mb.vertexNode = Fn(() => cameraProjectionMatrix.mul(vec4(vp.xy.add(vec2(o.x.mul(cs).sub(o.y.mul(sn)), o.x.mul(sn).add(o.y.mul(cs))).mul(aA.w)), vp.z, 1)))();
    const vq: V = varying(uv()), cel: V = varying(vec3(mod(aB.y, 8), floor(aB.y.div(8)), aB.x)), arr: V = varying(vec2(sn, cs)), vt: V = varying(vec3(smoothstep(-14, 14, z.sub(this.cerca)).mul(smoothstep(-14, 14, this.lejos.sub(z))).mul(smoothstep(LEJOS - 25, LEJOS, z).oneMinus()).mul(smoothstep(ATRAS, ATRAS + 12, z)).mul(smoothstep(3, 11, vp.z.negate())), z, aB.w)), lod: V = varying(log2(vp.z.negate().max(0.5).mul(230).div(aA.w.mul(cameraProjectionMatrix.element(1).y).mul(screenSize.y))).max(0));
    mb.fragmentNode = Fn(() => {
      const gr: V = texture(TD!, vq.mul(0.8).add(vt.z)).level(lod).toVar(), u: V = cel.xy.add(clamp(vec2(vq.x, vq.y.oneMinus()).add(gr.xy.sub(0.5).mul(0.03)), 0.004, 0.996)).div(8).toVar(), S = (t: THREE.Texture): V => texture(t, u).depth(int(cel.z.add(0.5))).level(0), e: V = S(TE!).toVar(), al: V = clamp(e.w.add(gr.z.sub(0.5).mul(e.w).mul(e.w.oneMinus()).mul(1.8)), 0, 1).mul(vt.x).mul(0.92).toVar();
      If(al.lessThan(0.004), () => { Discard(); });
      const l: V = S(TL!), s: V = l.z.mul(max(arr.y, 0)).add(l.w.mul(max(arr.y.negate(), 0))).add(l.x.mul(max(arr.x, 0))).add(l.y.mul(max(arr.x.negate(), 0))), c: V = mix(this.A.mul(gr.z.mul(0.7).add(0.6)), this.B.mul(float(1.05)), smoothstep(0.12, 1.15, s));
      return vec4(mix(c, this.aire, smoothstep(25, 112, vt.y).mul(0.8)).mul(al), al);
    })();
    const bolas = new THREE.Mesh(gi, mb); bolas.frustumCulled = false; bolas.renderOrder = 3.2; this.root.add(bolas);
  }
  /** El arco de la entrada saldría de la nada delante de la nave: no está hasta que se deja atrás. Se apunta al cargar qué piezas son; `arco`, su metro. */
  arco = -1; private piezas: { o: THREE.InstancedMesh; i: number; m: THREE.Matrix4 }[] = []; private lotes: { L: Environment['lods'][number]; i: number; m: THREE.Matrix4 }[] = []; private nada = new THREE.Matrix4(); private colgantes: { h: Environment['hangs'][number]; m: THREE.Matrix4; n: THREE.Matrix4 }[] = []; sinArco = false;
  busca(a: { s: number; p: THREE.Vector3; q: THREE.Quaternion } | undefined, raices: THREE.Object3D[], lods: Environment['lods'], hangs: Environment['hangs']) {
    const e0 = this.lv.duelo!.entrada![0]; for (const h of hangs) if (h.s > e0 - 25 && h.s < e0 + 75) this.colgantes.push({ h, m: h.m, n: h.m.clone().scale(V0.setScalar(0)) }); // y lo que cuelga cerca
    if (!a) return; this.arco = a.s; const q = a.q.clone().invert(), m = new THREE.Matrix4(), dentro = () => { P0.sub(a.p).applyQuaternion(q); return Math.abs(P0.z) < 2.2 && Math.abs(P0.x) < 15 && P0.y > -3 && P0.y < 24; }, ya = new Set<THREE.Object3D>();
    // las que cambian de detalle con la distancia se reescriben desde su lista: se quitan de ella
    for (const L of lods) { for (const o of [...L.a, ...L.b, ...L.c]) ya.add(o); L.M.forEach((x, i) => { P0.copy(L.p[i]!); if (dentro()) this.lotes.push({ L, i, m: x }); }); }
    for (const r of raices) r.traverse((o) => { const im = o as THREE.InstancedMesh; if (!im.isInstancedMesh || ya.has(im)) return; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); P0.setFromMatrixPosition(m).applyMatrix4(im.matrixWorld); if (dentro()) this.piezas.push({ o: im, i, m: m.clone() }); } });
  }
  esconde(si: boolean) { if (this.sinArco === si) return; this.sinArco = si; for (const { h, m, n } of this.colgantes) h.m = si ? n : m; for (const { L, i, m } of this.lotes) { const e = L.on[i], n = this.nada; n.copy(m).scale(V0.setScalar(0)); L.M[i] = si ? n.clone() : m; if (e !== 2) for (const o of e === 1 ? L.a : e ? L.c : L.b) { o.setMatrixAt(L.slot[i]! < 0 ? i : L.slot[i]!, L.M[i]!); o.instanceMatrix.needsUpdate = true; } }
    for (const { o, i, m } of this.piezas) { const M = m.clone(); if (si) { const e = M.elements; for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[k] = 0; } o.setMatrixAt(i, M); o.instanceMatrix.needsUpdate = true; } }
  reset() { this.esconde(false); this.t = this.salto = -1; velo.k = this.k = 0; this.lleno = false; this.root.visible = false; }
  /** La nave acaba de volver a la fase 2: la cortina sigue como si nada. */
  cruza(ds: number, dy: number) { this.esconde(true); this.s += ds; this.piso += dy; this.salto = 0; }
  /** La cámara mira la curva de delante y de detrás, que al otro lado es otra: respecto a la nave sigue donde estaba, y en un segundo pasa a su sitio. */
  private ve = [0, 1, 2].map(() => ({ antes: new THREE.Vector3(), dif: new THREE.Vector3() }));
  camara(p: THREE.Vector3, R: THREE.Vector3, U: THREE.Vector3, F: THREE.Vector3, want: THREE.Vector3, look: THREE.Vector3, up: THREE.Vector3) {
    if (this.t < 0 && this.salto < 0) return; const cr = this.salto === 0, d = this.salto < 0 ? 0 : 1 - sv(this.salto, 0, 1.1); [want, look, up].forEach((v, i) => { const { antes, dif } = this.ve[i]!; V0.copy(v); if (i < 2) V0.sub(p); V0.set(V0.dot(R), V0.dot(U), V0.dot(F)); if (cr) dif.copy(antes).sub(V0); V0.addScaledVector(dif, d); antes.copy(V0); if (!d) return; if (i < 2) v.copy(p); else v.set(0, 0, 0); v.addScaledVector(R, V0.x).addScaledVector(U, V0.y).addScaledVector(F, V0.z); }); if (d) up.normalize();
  }
  /** Tras `env.update`: tapa, apaga el sol y suma lo que falta para que la luz no dé un salto. */
  paso(dt: number, st: State, s: number, vivo: boolean, camY: number, env: Environment, scene: THREE.Scene, P: Particles) {
    const q = this.t < 0 && vivo && desenlace(st) < 0 ? st.duelo!.find((x) => x[0] === -2)! : null; if (q) { this.t = Math.max(0, st.t - q[1]); this.s = s; this.piso = this.suelo(st); this.pend = 0; } else if (this.t >= 0) { const z = desenlace(st) < 0 ? st.duelo!.find((x) => x[0] === -2)! : null; if (z) this.t = Math.min(D.llega, Math.max(this.t, st.t - z[1])); else this.t += dt; }
    if (this.sinArco && s > Math.max(this.arco, this.lv.duelo!.entrada![0] + 75) + 40) this.esconde(false); this.luces(dt, env, scene); if (this.t < 0) return; if (this.t > FIN) { this.t = -1; velo.k = this.k = 0; this.root.visible = false; return; }
    const t = this.t, X = D.llega, a = this.a, cu = this.cu; this.corre.value += Math.max(0, s - this.s); this.s = s; cu.at(s, 0, this.piso, a, true); this.M.set(a[3]!, a[6]!, -a[9]!, a[0]!, a[4]!, a[7]!, -a[10]!, a[1]!, a[5]!, a[8]!, -a[11]!, a[2]!, 0, 0, 0, 1); this.root.matrix.copy(this.M); this.root.matrixWorldNeedsUpdate = true; this.root.visible = true;
    this.tapa.value = sv(t, 0.02, 0.3) * (1 - sv(t, X + 0.06, X + 0.45)); this.cerca.value = 165 - 245 * sv(t, 0.16, 0.8); this.lejos.value = 165 - 245 * sv(t, X + 0.1, X + 0.8); this.nx.value = st.x; this.manta.value = sv(t, X - 0.42, X - 0.06) * (1 - sv(t, X + 0.12, X + 0.75)); this.sube.value = Math.max(0, camY - this.piso - 13); velo.k = this.k = sv(t, 0.08, 0.7) * (1 - sv(t, X + 0.08, X + 0.75));
    const k = this.k, W = this.W; CO.setRGB((this.A.value.r * 1.2 + this.B.value.r * 0.55) / 1.75, (this.A.value.g * 1.2 + this.B.value.g * 0.55) / 1.75, (this.A.value.b * 1.2 + this.B.value.b * 0.55) / 1.75); uFogCol.value.lerp(CO, k); uFogSun.value.multiplyScalar(1 - 0.75 * k); uFogD.value += (Math.max(uFogD.value, this.denso) - uFogD.value) * k; this.aire.value.copy(uFogCol.value); scene.environmentIntensity *= 1 - 0.6 * k; const sol = 1 - 0.985 * k; env.mood.sunI *= sol; env.sun.intensity *= sol;
    // lo que vuela suelto: quieto en el mundo, así que pasa de largo a la velocidad de la nave
    this.pend += W.n * 60 * dt * k; const n = Math.floor(this.pend / 6); if (n >= 1 && t < X + 0.5) { this.pend -= n * 6; for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1; cu.at(s + 40 + Math.random() * 75, e * (9 + Math.random() * 8), this.piso + 4 + Math.random() * 10, a, true); P.emit({ p: P0.set(a[0]!, a[1]!, a[2]!), n, v: V0.set(a[3]!, a[4]!, a[5]!).multiplyScalar(-e * 5), vel: 7, spread: 9, color: CO.setRGB(...W.c), alpha: W.op, size: W.r, life: 1.5, grav: W.g, drag: 0.5, stretch: W.e }); } }
  }
  private luces(dt: number, env: Environment, scene: THREE.Scene) {
    const m = env.mood, L = this.L, D0 = this.dif, C = [uFogCol.value, uFogSun.value, uZen.value, uTint.value, env.sun.color], V3 = [m.shadow, m.light]; let i = 0; const cr = this.salto === 0 && this.lleno, dec = this.salto < 0 ? 0 : 1 - sv(this.salto, 0, 1.3), pasa = (v: number) => { const j = i++; if (cr) D0[j] = L[j]! - v; L[j] = v; return dec ? v + D0[j]! * dec : v; };
    for (const c of C) { c.r = pasa(c.r); c.g = pasa(c.g); c.b = pasa(c.b); } for (const v of V3) { v.x = pasa(v.x); v.y = pasa(v.y); v.z = pasa(v.z); } uSkyGain.value = pasa(uSkyGain.value); scene.environmentIntensity = pasa(scene.environmentIntensity); uFogD.value = pasa(uFogD.value); m.sunI = env.sun.intensity = pasa(m.sunI); m.key = pasa(m.key); this.lleno = true; if (this.salto >= 0 && (this.salto += dt) > 1.3) this.salto = -1;
  }
  dispose() { velo.k = 0; for (const g of this.G) g.dispose(); this.root.removeFromParent(); }
}
