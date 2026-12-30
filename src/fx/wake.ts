// Estela de polvo a lo anime: bocanadas que nacen bajo las alas, se abren en uve, se rizan hacia fuera y se deshacen antes de llegar a la cámara.
// Cada una es una tarjeta con el gas simulado de las explosiones (mismas texturas, ya cargadas), que guarda seis direcciones de luz: de ahí salen los bultos, el lado al sol y el lado en sombra.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogSun, uSun } from '../render/environment.ts';
import { farShadowAt } from '../render/farshadow.ts';
import { sceneDepth, uDepthOn, uEstela } from '../render/pipeline.ts';
const { Fn, Discard, If, attribute, cameraFar, cameraNear, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, dot, float, floor, int, ivec2, log2, max, min, mix, mod, modelWorldMatrix, normalize, perspectiveDepthToViewZ, screenSize, screenUV, sin, smoothstep, step, texture, uniform, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
/** Formas de la simulación que sirven de polvo: capa en las texturas, primer y último fotograma, y alto respecto al ancho. */
const BOLA = [0, 6, 27, 1], RACIMO = [1, 6, 27, 1], VACIO = [2, 5, 24, 1], HUMO = [3, 8, 44, 1], CHORRO = [5, 10, 40, 1];
interface Polvo { c: [number, number, number]; a: number; h: number; e: [number, number, number]; /** La luz propia: 0 a manchas (brasas), 1 en puntos (destellos de nieve, gotas, estrellas). */ p: number; /** Tinte de la luz que le llega a la sombra. */ t: [number, number, number]; cuerpo: number[][]; cresta: number[][] }
/** De cada mundo: color, opacidad, altura, luz propia y con qué formas se hace. */
const POLVO: Polvo[] = [
  { c: [0.92, 0.74, 0.64], a: 0.95, h: 1, e: [0, 0, 0], p: 1, t: [1.2, 1.3, 1.7], cuerpo: [HUMO, BOLA], cresta: [RACIMO, BOLA] },
  { c: [0.78, 0.94, 1.08], a: 0.95, h: 1.1, e: [1.6, 2, 2.4], p: 1, t: [1.7, 2.1, 2.5], cuerpo: [HUMO, BOLA], cresta: [RACIMO, BOLA] },
  { c: [0.96, 0.6, 0.33], a: 0.95, h: 0.95, e: [0, 0, 0], p: 1, t: [2.2, 1.4, 0.9], cuerpo: [HUMO, RACIMO], cresta: [RACIMO, BOLA] },
  { c: [0.38, 0.35, 0.36], a: 0.9, h: 1.25, e: [1.5, 1.2, 0.8], p: 1, t: [1.2, 1.3, 1.6], cuerpo: [HUMO, VACIO], cresta: [VACIO, RACIMO] },
  { c: [0.34, 0.29, 0.28], a: 0.92, h: 1, e: [6, 1.7, 0.2], p: 0.45, t: [1.35, 1.15, 1.2], cuerpo: [HUMO, BOLA], cresta: [RACIMO, BOLA] },
  { c: [0.8, 0.92, 1.02], a: 0.72, h: 1, e: [1.6, 2.3, 2.8], p: 1, t: [1.9, 2.1, 2.4], cuerpo: [HUMO, RACIMO], cresta: [CHORRO, CHORRO] },
  { c: [0.56, 0.5, 0.86], a: 0.85, h: 1.15, e: [5, 3.6, 7], p: 1, t: [1.3, 1.25, 1.8], cuerpo: [HUMO, VACIO], cresta: [VACIO, RACIMO] },
  { c: [0.88, 0.9, 0.86], a: 0.8, h: 1.05, e: [0.6, 0.7, 0.7], p: 1, t: [1.7, 1.7, 1.6], cuerpo: [HUMO, RACIMO], cresta: [CHORRO, BOLA] },
  { c: [0.84, 0.95, 1], a: 0.78, h: 1.15, e: [0.8, 1.1, 1.2], p: 1, t: [1.7, 1.9, 2], cuerpo: [HUMO, RACIMO], cresta: [CHORRO, CHORRO] },
  { c: [0.74, 0.55, 0.5], a: 0.95, h: 1.15, e: [0, 0, 0], p: 1, t: [1.9, 1.35, 1.5], cuerpo: [HUMO, RACIMO], cresta: [RACIMO, BOLA] },
  { c: [0.32, 0.22, 0.22], a: 0.9, h: 1, e: [7, 1.3, 0.2], p: 0.45, t: [1.4, 1.05, 1.05], cuerpo: [HUMO, BOLA], cresta: [RACIMO, BOLA] },
  { c: [0.86, 0.88, 0.78], a: 0.62, h: 1, e: [0.9, 0.8, 0.4], p: 1, t: [1.6, 1.7, 1.5], cuerpo: [HUMO, RACIMO], cresta: [CHORRO, BOLA] },
  { c: [0.62, 0.62, 0.64], a: 0.95, h: 1.3, e: [0, 0, 0], p: 1, t: [1.6, 1.6, 1.65], cuerpo: [HUMO, RACIMO], cresta: [RACIMO, HUMO] },
  { c: [0.9, 0.96, 1.04], a: 0.95, h: 1.3, e: [2, 2.2, 2.4], p: 1, t: [1.8, 2, 2.4], cuerpo: [HUMO, RACIMO], cresta: [RACIMO, BOLA] },
];
/** Una bocanada, en ejes de la nave y con el suelo en y = 0: x a la derecha, z hacia atrás. `a` es la edad, de 0 a 1. */
interface Bocanada { on: boolean; a: number; T: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; r0: number; r1: number; rot: number; vr: number; flip: number; f: number[]; op: number; s: number }
const N = 64, PASO = 12, rr = (a: number, b: number) => a + Math.random() * (b - a);

export class Wake {
  mesh: THREE.Mesh; /** Fuerza de la estela: 0 parada, 1 a 100 m/s. */ k = { value: 0 }; sunK = uniform(3); amb = uniform(new THREE.Color(0.3, 0.35, 0.45)); private col = uniform(new THREE.Color(1, 1, 1)); private asc = uniform(new THREE.Color(0, 0, 0)); private acc = uniform(new THREE.Color()); private pun = uniform(1); private tin = uniform(new THREE.Color(1, 1, 1)); private mot = uniform(0); /** Sombra de lo que hay junto a la pista: la primera cascada del sol, que se conoce al dibujar el primer fotograma. */ private sm = uniform(new THREE.Matrix4()); private st: V = texture(new THREE.RenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1) }).depthTexture!) /* con destino propio: así no hereda las cuatro muestras de la escena en Móvil */; private sOn = uniform(0);
  private L: Bocanada[] = Array.from({ length: N }, () => ({ on: false, a: 0, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, r0: 0, r1: 1, rot: 0, vr: 0, flip: 1, f: HUMO, op: 1, s: 0 })); private O: Bocanada[] = []; private d = new Float32Array(N * PASO); private buf = new THREE.InstancedInterleavedBuffer(this.d, PASO, 1); private geo = new THREE.InstancedBufferGeometry();
  private P = POLVO[0]!; private golpe = 0; private cae = 0; private turno = 0; private n = 0; private suelo = 0; private pend = 0; private gap0: number | null = null; private pp = new THREE.Vector3(); private bor = new THREE.Vector2(9, 9);
  private csm: any;
  constructor([TL, TE, , TD]: THREE.Texture[], csm: any) {
    this.csm = csm; const g = this.geo, pl = new THREE.PlaneGeometry(2, 2); g.index = pl.index; g.setAttribute('position', pl.attributes.position!); g.setAttribute('uv', pl.attributes.uv!); g.instanceCount = 0; ['aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const m = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide; m.forceSinglePass = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; // en el alfa de la imagen queda cuánto polvo hay delante: el escalado y el desenfoque lo leen ahí (`uEstela`)
    // a: sitio y medio ancho; b: capa, fotograma, giro, espejo y alto; c: opacidad, cuánto se ha deshecho, edad y semilla
    const a: V = attribute('aA', 'vec4'), b: V = attribute('aB', 'vec4'), c: V = attribute('aC', 'vec4'), q: V = uv(), MV: V = cameraViewMatrix.mul(modelWorldMatrix), vp: V = MV.mul(vec4(a.xyz, 1)), u2: V = normalize(MV.mul(vec4(0, 1, 0, 0)).xy.add(vec2(0, 1e-4))), cs = cos(b.z), sn = sin(b.z), ay: V = u2.mul(cs).add(vec2(u2.y, u2.x.negate()).mul(sn)), ax: V = vec2(ay.y, ay.x.negate()), esp: V = b.w.sign(), eje = (w: V): V => vec3(dot(w.xy, ax).mul(esp), dot(w.xy, ay), w.z);
    m.vertexNode = Fn(() => { const o: V = q.sub(0.5).mul(2).mul(a.w); return cameraProjectionMatrix.mul(vec4(vp.xyz.add(vec3(ax.mul(o.x.mul(esp)).add(ay.mul(o.y.mul(b.w.abs()))), min(a.w.mul(0.35), vp.z.negate().mul(0.3)))), 1)); })();
    const tob: V = vec3(clamp(a.x, -0.6, 0.6), 0.6, 2.3).sub(a.xyz), S1: V = varying(eje(cameraViewMatrix.mul(vec4(uSun, 0)).xyz)), S2: V = varying(vec4(eje(normalize(MV.mul(vec4(tob, 0)).xyz)), this.mot.div(dot(tob, tob).mul(0.9).add(1)))), vq: V = varying(q), cel: V = varying(vec3(mod(floor(b.y), 8), floor(floor(b.y).div(8)), b.x)), vc: V = varying(c), alt: V = varying(q.y.sub(0.5).mul(2).mul(a.w).add(a.y)), vz: V = varying(vp.z), lod: V = varying(log2(vp.z.negate().max(0.5).mul(230).div(a.w.mul(cameraProjectionMatrix.element(1).y).mul(screenSize.y))));
    // cuánto sol le llega: una medida a cada lado de la tarjeta, así la sombra de un arco cruza la nube en vez de apagarla de golpe
    const pw: V = modelWorldMatrix.mul(vec4(a.xyz.add(vec3(q.x.sub(0.5).mul(1.4).mul(a.w).mul(esp).mul(cs), a.w.mul(0.3), 0)), 1)).xyz, ps: V = this.sm.mul(vec4(pw, 1)), cz: V = ps.xyz.div(ps.w), tam: V = vec2(this.st.size()); let cerca: V = float(0); for (const [x, y] of [[-5, -2], [2, -5], [5, 2], [-2, 5]] as const) cerca = cerca.add(step(cz.z.sub(0.0006), this.st.load(ivec2(clamp(vec2(cz.x, cz.y.oneMinus()).mul(tam).add(vec2(x, y)), vec2(0), tam.sub(1)))).r)); const sol: V = varying(min(mix(float(1), cerca.div(4), this.sOn), farShadowAt(pw)));
    m.fragmentNode = Fn(() => {
      const sd: V = vec2(vc.w, vc.w.mul(1.7).add(0.3)), D = (u: V, l: V): V => texture(TD!, u).level(max(l, 0)), g1: V = D(vq.mul(0.45).add(sd), lod.sub(1.2)).toVar(), g2: V = D(vq.mul(1.2).add(sd.yx), lod.add(0.2)).toVar(), gr: V = g1.z.mul(0.55).add(g2.z.mul(0.45)).toVar();
      const u: V = cel.xy.add(clamp(vec2(vq.x, vq.y.oneMinus()).add(g1.xy.sub(0.5).mul(0.03)).add(g2.xy.sub(0.5).mul(0.016)), 0.004, 0.996)).div(8).toVar(), S = (t: THREE.Texture): V => texture(t, u).depth(int(cel.z.add(0.5))).level(0), e: V = S(TE!).toVar();
      const zs = perspectiveDepthToViewZ(sceneDepth.sample(screenUV).r, cameraNear, cameraFar), aire = mix(float(9), vz.sub(zs), uDepthOn), o: V = clamp(e.w.add(gr.sub(0.5).mul(e.w).mul(e.w.oneMinus()).mul(1.7)), 0, 1).toVar(), al: V = smoothstep(vc.y, vc.y.add(0.6), o.add(gr.sub(0.5).mul(vc.y).mul(0.5))).mul(vc.x).mul(smoothstep(0, 0.16, aire)).mul(smoothstep(0.9, 2.6, vz.negate())).toVar();
      If(al.lessThan(0.004), () => { Discard(); });
      const l: V = S(TL!).toVar(), seis = (d: V): V => l.x.mul(max(d.x, 0)).add(l.y.mul(max(d.x.negate(), 0))).add(l.z.mul(max(d.y, 0))).add(l.w.mul(max(d.y.negate(), 0))).add(e.x.mul(max(d.z, 0))).add(e.y.mul(max(d.z.negate(), 0)));
      const s: V = seis(S1), luz = smoothstep(0.08, 0.95, s).mul(0.9).add(s.mul(0.12)), pie = smoothstep(-0.1, 1.15, alt).mul(0.6).add(0.4).mul(smoothstep(0, 0.6, aire).mul(0.55).add(0.45)), alb: V = this.col.mul(gr.mul(0.5).add(0.75)), aire2 = mix(vec3(dot(this.amb, vec3(0.3, 0.55, 0.15))), this.amb, 0.5).mul(this.tin).mul(l.z.mul(0.62).add(l.x.add(l.y).mul(0.13)).add(e.x.mul(0.12)));
      const lit: V = alb.mul(uFogSun.mul(0.45).add(vec3(0.55)).mul(luz).mul(this.sunK).mul(sol.mul(0.42)).add(aire2).add(uFogSun.mul(smoothstep(0.35, 1, e.y)).mul(0.22)) /* y el horizonte, a contraluz por los bordes finos */.mul(pie)).add(alb.add(0.08).mul(this.acc).mul(seis(S2)).mul(S2.w)).add(this.asc.mul(mix(smoothstep(0.66, 0.9, gr).mul(0.5), smoothstep(0.74, 0.92, g2.x.mul(g2.y)), this.pun)).mul(vc.z.oneMinus()));
      return vec4(lit.mul(al), al);
    })();
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4.5; /* tapa las cintas de luz de las alas donde las cruza */ this.mesh.name = 'surco'; this.mesh.visible = false;
  }
  world(w: number, acento: THREE.ColorRepresentation) { const P = (this.P = POLVO[w]!); this.col.value.setRGB(...P.c); this.asc.value.setRGB(...P.e); this.pun.value = P.p; this.tin.value.setRGB(...P.t); this.acc.value.set(acento); if (w === 2) this.acc.value.multiplyScalar(0.3); /* en verde, la arena parecía humo */ this.reset(); }
  reset() { this.k.value = 0; this.golpe = this.cae = this.n = this.pend = 0; this.gap0 = null; for (const b of this.L) b.on = false; this.mesh.visible = false; }
  /** Aterrizaje: la estela da un salto y sale una corona de polvo. */
  hit(k: number) { this.golpe = Math.max(this.golpe, Math.min(1, k)); this.cae = Math.max(this.cae, Math.min(1, k)); }
  /** Bordes de la pista, en metros a izquierda y derecha de la nave: más allá, el polvo se derrama. */
  edges(l: number, r: number, dt: number) { const b = this.bor; b.x = THREE.MathUtils.damp(b.x, l, 10, dt); b.y = THREE.MathUtils.damp(b.y, r, 10, dt); }
  private nace(f: number[], x: number, z: number, vx: number, vz: number, vy: number, g: number, r0: number, r1: number, T: number, op: number, a: number) {
    let b: Bocanada | undefined; for (let i = 0; i < N && !b; i++) { const q = this.L[(this.turno + i) % N]!; if (!q.on) { b = q; this.turno = (this.turno + i + 1) % N; } } if (!b) return;
    const l = x < 0 ? -1 : 1; b.on = true; b.a = a; b.T = T; b.x = x; b.y = 0; b.z = z + vz * 0.5 * a * T; b.vx = vx; b.vy = vy; b.vz = vz; b.g = g; b.r0 = r0; b.r1 = r1; b.rot = rr(-0.35, 0.35); b.vr = l * rr(0.6, 1.5); b.flip = Math.random() < 0.5 ? -1 : 1; b.f = f; b.op = op; b.s = Math.random();
  }
  /** `gap` es la altura sobre el suelo (null si no hay suelo debajo). */
  update(dt: number, p: THREE.Vector3, R: THREE.Vector3, U: THREE.Vector3, F: THREE.Vector3, v: number, _vx: number, gap: number | null, turbo: boolean, live: boolean, _cam: THREE.Vector3) {
    const S0 = this.csm?.lights?.[0]?.shadow; if (S0?.map && this.st.value !== S0.map.depthTexture) { this.st.value = S0.map.depthTexture; this.sm.value = S0.matrix; this.sOn.value = 1; }
    const roce = gap === null ? 0 : 1 - Math.min(1, Math.max(0, (gap - 0.5) / 2.6)), kv = Math.pow(Math.min(1, Math.max(0, (v - 26) / 74)), 1.25) + Math.max(0, v - 100) * 0.011, quiero = live ? roce * (kv + this.golpe * 0.75) : 0;
    this.golpe *= Math.exp(-7 * dt); const k = (this.k.value = THREE.MathUtils.damp(this.k.value, quiero, quiero > this.k.value ? 13 : 8, dt)); this.mot.value = turbo ? 2 : 0.75;
    // lo que se ha movido la nave, en sus ejes. El polvo viaja casi a su lado: se queda atrás a `flujo` m/s, y con esa misma parte se tuerce la estela al moverse a un lado
    VT.subVectors(p, this.pp); this.pp.copy(p); let dl = VT.dot(R), dv = VT.dot(U), df = VT.dot(F); if (VT.lengthSq() > 200) { dl = dv = df = 0; for (const b of this.L) b.on = false; this.gap0 = null; }
    const flujo = 5 + v * 0.1, parte = Math.min(1, flujo / Math.max(30, v)), e = flujo / 13; uEstela.value = parte;
    if (gap === null) this.suelo -= dv; else { const s = -gap; this.suelo = Math.abs(s - this.suelo) > 0.5 && this.n > 0 ? THREE.MathUtils.damp(this.suelo, s, 12, dt) : s; if (this.gap0 !== null && df > 0.05) { const q = (dv - gap + this.gap0) / df; if (Math.abs(q) < 0.6) this.pend = THREE.MathUtils.damp(this.pend, q, 10, dt); } } this.gap0 = gap;
    const P = this.P, T = 7.2 / flujo;
    if (k > 0.05 && gap !== null) {
      const m = 0.5 + 0.55 * Math.min(1.4, k), op = Math.min(1, k * 2.2); this.cola += dt * 26 * e; while (this.cola >= 1) {
        this.cola -= 1; const a = this.cola / (26 * e) / T; this.mano++; for (const l of [-1, 1]) {
          this.nace(P.cuerpo[Math.random() < 0.65 ? 0 : 1]!, l * rr(1.25, 1.6), rr(-0.35, 0.15), l * rr(3.2, 4.4) * e, flujo * rr(0.94, 1.06), 0, 0, 0.45 * m, rr(1.15, 1.5) * m, T * rr(0.92, 1.06), op * P.a, a);
          if ((this.mano + (l > 0 ? 1 : 0)) % 2) this.nace(P.cresta[Math.random() < 0.6 ? 0 : 1]!, l * rr(1.4, 1.8), rr(-0.2, 0.3), l * rr(4.4, 6) * e, flujo * rr(0.92, 1.1), rr(2.6, 3.8) * (0.75 + 0.35 * k) * e * P.h, 11 * e * e, 0.3 * m, rr(0.75, 1.05) * m, T * rr(0.85, 1), op * P.a * 0.85, a);
        }
      }
    }
    if (this.cae > 0.12 && gap !== null) { const q = this.cae, n = 5 + Math.round(5 * q); for (let i = 0; i < n; i++) { const w = -0.35 + (i / (n - 1)) * 0.7, l = i % 2 ? 1 : -1, an = w * Math.PI; this.nace(P.cresta[i % 2]!, l * rr(1, 1.5), rr(0, 0.8), l * Math.cos(an) * rr(7, 10) * q, flujo * 0.8 + Math.sin(an) * 5, rr(2, 4) * q * P.h, 12, 0.4, rr(0.9, 1.4) * (0.6 + 0.4 * q), rr(0.45, 0.62), P.a, 0); } } this.cae = 0;
    const O = this.O; O.length = 0; const cl = Math.exp(-1.8 * e * dt); for (const b of this.L) { if (!b.on) continue; b.a += dt / b.T; if (b.a >= 1) { b.on = false; continue; } b.z += b.vz * (0.5 + b.a) * dt; b.x += b.vx * dt - dl * parte; b.vx *= cl; b.y += b.vy * dt; b.vy -= b.g * dt; if (b.y < 0) { b.y = 0; b.vy = 0; } b.rot += b.vr * dt; let i = O.length; while (i > 0 && O[i - 1]!.z > b.z) { O[i] = O[i - 1]!; i--; } O[i] = b; } // de lejos a cerca de la cámara
    this.n = O.length; const d = this.d; for (let i = 0, o = 0; i < O.length; i++, o += PASO) {
      const b = O[i]!, a = b.a, r = b.r0 + (b.r1 - b.r0) * Math.pow(a, 0.7), fuera = Math.max(0, Math.abs(b.x) - (b.x < 0 ? this.bor.x : this.bor.y));
      d[o] = b.x; d[o + 1] = b.y + r * 0.42 - this.pend * b.z - fuera * 0.9; d[o + 2] = b.z; d[o + 3] = r; d[o + 4] = b.f[0]!; d[o + 5] = b.f[1]! + (b.f[2]! - b.f[1]!) * a; d[o + 6] = b.rot; d[o + 7] = b.flip * b.f[3]!;
      d[o + 8] = b.op * Math.min(1, a * 14) * Math.min(1, (1 - a) * 2.4) * Math.max(0, 1 - fuera * 0.35); d[o + 9] = Math.max(0, a - 0.35) * 0.9; d[o + 10] = a; d[o + 11] = b.s;
    }
    this.geo.instanceCount = O.length; this.mesh.visible = O.length > 0; this.buf.needsUpdate = true; this.mesh.position.copy(p).addScaledVector(U, this.suelo); this.mesh.quaternion.setFromRotationMatrix(MB.makeBasis(R, U, ATRAS.copy(F).negate()));
  }
  private cola = 0; private mano = 0;
  dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
const MB = new THREE.Matrix4(), ATRAS = new THREE.Vector3(), VT = new THREE.Vector3();
