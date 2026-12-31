import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { WorldLook } from '../render/worlds.ts';
const { Fn, If, Loop, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, deltaTime, exp, float, fract, hash, instanceIndex, int, length, max, min, mix, mx_noise_vec3, normalize, positionGeometry, screenUV, sin, smoothstep, storage, struct, time, uint, uniform, uniformArray, uv, varying, vec2, vec3, vec4, instancedArray, cameraPosition, positionView, step, abs, dot } = TSL as any;
type V = any;
export interface Emit { p: THREE.Vector3; v: THREE.Vector3; n: number; spread: number; vel: number; life: number; size: number; color: THREE.Color; alpha: number /*0 aditivo, 1 humo*/; grav: number; drag: number; stretch: number }
const MAXE = 80, BLOQUES = 1024;
/** Partículas en GPU: emisión por rangos, ruido turbulento, gravedad y rebote contra el plano de pista. */
export class Particles {
  N: number; mesh: THREE.Mesh; private head = 0; private geo: THREE.InstancedBufferGeometry; /** Bloques vivos, uno por fotograma y en orden: dónde empiezan, dónde acaban y hasta cuándo duran. */ private ini = new Float64Array(BLOQUES); private fin = new Float64Array(BLOQUES); private vence = new Float64Array(BLOQUES); private nb = 0; private t = 0; private lleno = -1; /** Fichas fijas: se copia lo que llega, así nadie reserva memoria ni puede pisar un vector prestado antes de que se lea. */ private q: Emit[] = Array.from({ length: MAXE }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), n: 0, spread: 0.2, vel: 2, life: 0.6, size: 0.15, color: new THREE.Color(1, 1, 1), alpha: 0, grav: 0, drag: 1, stretch: 0 })); private nq = 0; private comp: V; dtU = uniform(0.016); planeP = uniform(new THREE.Vector3()); planeN = uniform(new THREE.Vector3(0, 1, 0)); planeOn = uniform(0); up = uniform(new THREE.Vector3(0, 1, 0)); wake = uniform(new THREE.Vector4(0, 0, 0, 0)); /** Traslado de lo que ya vuela, por un fotograma (fx/traslado.ts). */ pasa = uniform(new THREE.Matrix4());
  private eA: V; private eB: V; private eC: V; private eD: V; private eN = uniform(0, 'uint'); private vals: THREE.Vector4[][];
  constructor(N: number) {
    this.N = N; const pos = instancedArray(N, 'vec4'), vel = instancedArray(N, 'vec4'), col = instancedArray(N, 'vec4'), par = instancedArray(N, 'vec4'); // pos.w edad, vel.w vida, par: tamaño, gravedad, freno, estiramiento
    const mk = () => Array.from({ length: MAXE }, () => new THREE.Vector4()); this.vals = [mk(), mk(), mk(), mk(), mk()]; const [A, B, C, D, E] = this.vals.map((v) => uniformArray(v, 'vec4')); this.eA = A; this.eB = B; this.eC = C; this.eD = D;
    this.comp = Fn(() => {
      const i = instanceIndex, P: V = pos.element(i), W: V = vel.element(i), dt = this.dtU;
      const hit = int(-1).toVar();
      Loop({ start: int(0), end: int(this.eN), type: 'int', condition: '<' }, ({ i: k }: V) => { const r: V = (E as V).element(k), a = uint(r.x), n = uint(r.y), rel = i.add(uint(N)).sub(a).mod(uint(N)); If(rel.lessThan(n), () => { hit.assign(k); }); });
      If(hit.greaterThanEqual(0), () => {
        const a: V = (A as V).element(hit), b: V = (B as V).element(hit), c: V = (C as V).element(hit), d: V = (D as V).element(hit), e: V = (E as V).element(hit), sd = i.add(uint(time.mul(7919))), h = vec3(hash(sd), hash(sd.add(17)), hash(sd.add(31))), dir = normalize(h.sub(0.5).add(1e-4)), u = hash(sd.add(47));
        P.assign(vec4(a.xyz.add(dir.mul(a.w.mul(u))).add(b.xyz.mul(dt.mul(hash(sd.add(5))))), 0)); W.assign(vec4(b.xyz.add(dir.mul(b.w.mul(u.mul(0.8).add(0.2)))), c.w.mul(hash(sd.add(71)).mul(0.7).add(0.5)))); col.element(i).assign(vec4(c.xyz, d.w)); par.element(i).assign(vec4(d.x.mul(hash(sd.add(91)).mul(0.8).add(0.6)), d.y, d.z, e.z));
      }).Else(() => { If(P.w.lessThan(W.w), () => {
        const q: V = par.element(i), v = this.pasa.mul(vec4(W.xyz, 0)).xyz.toVar(), p = this.pasa.mul(vec4(P.xyz, 1)).xyz.toVar(); v.addAssign(mx_noise_vec3(p.mul(0.35).add(time.mul(0.6))).mul(dt.mul(q.z.mul(7)))); v.subAssign(this.up.mul(q.y.mul(dt))); v.mulAssign(exp(q.z.mul(dt).negate()));
        const wd = p.sub(this.wake.xyz), wl = length(wd); v.addAssign(wd.div(max(wl, 0.5)).mul(smoothstep(6, 1, wl).mul(this.wake.w).mul(dt).mul(q.z)));
        p.addAssign(v.mul(dt)); const h = dot(p.sub(this.planeP), this.planeN); If(this.planeOn.greaterThan(0.5).and(h.lessThan(0.05)).and(h.greaterThan(-1.2)).and(q.y.greaterThan(1)), () => { p.subAssign(this.planeN.mul(h.sub(0.05))); const vn = dot(v, this.planeN); v.assign(v.sub(this.planeN.mul(vn.mul(1.45))).mul(0.72)); });
        P.assign(vec4(p, P.w.add(dt))); W.assign(vec4(v, W.w));
      }); });
    })().compute(N);
    const mat = new THREE.MeshBasicNodeMaterial(); mat.transparent = true; mat.depthWrite = false; mat.forceSinglePass = true /* siempre de cara a la cámara */; mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor; mat.blendEquation = THREE.AddEquation; mat.fog = false; mat.side = THREE.DoubleSide;
    const P: V = pos.toAttribute(), W: V = vel.toAttribute(), C1: V = col.toAttribute(), Q: V = par.toAttribute(), k = clamp(P.w.div(max(W.w, 0.001)), 0, 1), alive = step(P.w, W.w);
    mat.vertexNode = Fn(() => { const vp: V = cameraViewMatrix.mul(vec4(P.xyz, 1)), vv: V = cameraViewMatrix.mul(vec4(W.xyz, 0)).xy, sp = length(vv), d = mix(vec2(0, 1), vv.div(max(sp, 0.001)), step(0.01, Q.w)), sz = Q.x.mul(mix(k.mul(2.2).add(0.6), k.oneMinus().mul(0.9).add(0.1), step(C1.w, 0.01))).mul(alive), ln = sz.add(sp.mul(Q.w)), g = positionGeometry.xy, o = d.mul(g.y.mul(ln)).add(vec2(d.y.negate(), d.x).mul(g.x.mul(sz))); return cameraProjectionMatrix.mul(vec4(vp.xy.add(o), vp.z, 1)); })();
    const r = uv().sub(0.5).length().mul(2), vk = varying(k), vc: V = varying(C1), dz = smoothstep(2.5, 10, varying(cameraViewMatrix.mul(vec4(P.xyz, 1)).z.negate()));
    mat.fragmentNode = Fn(() => { const soft = smoothstep(1, 0, r), core = pow3(soft), smoke = soft.mul(soft).mul(sin(vk.mul(3.1416)).max(0)).mul(vc.w), add = core.mul(vk.oneMinus()); return vec4(vc.rgb.mul(mix(add, smoke, step(0.01, vc.w))).mul(dz), smoke.mul(dz)); })();
    const g = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); g.instanceCount = N; this.geo = g; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  emit(e: Partial<Emit> & { p: THREE.Vector3; n: number }) {
    if (this.nq >= MAXE || !(e.n >= 1)) return; const q = this.q[this.nq++]!; q.p.copy(e.p); if (e.v) q.v.copy(e.v); else q.v.set(0, 0, 0); if (e.color) q.color.copy(e.color); else q.color.setRGB(1, 1, 1);
    q.n = e.n; q.spread = e.spread ?? 0.2; q.vel = e.vel ?? 2; q.life = e.life ?? 0.6; q.size = e.size ?? 0.15; q.alpha = e.alpha ?? 0; q.grav = e.grav ?? 0; q.drag = e.drag ?? 1; q.stretch = e.stretch ?? 0;
  }
  update(r: THREE.WebGPURenderer, dt: number) {
    this.dtU.value = dt; this.t += dt; let T = 0, vida = 0; for (let i = 0; i < this.nq; i++) { const e = this.q[i]!; T += Math.min(this.N / 6, Math.floor(e.n)); vida = Math.max(vida, e.life); } this.sitio(T, vida * 1.2 + 0.1); const [A, B, C, D, E] = this.vals; for (let i = 0; i < this.nq; i++) { const e = this.q[i]!, n = Math.min(this.N / 6, Math.floor(e.n)); A[i].set(e.p.x, e.p.y, e.p.z, e.spread); B[i].set(e.v.x, e.v.y, e.v.z, e.vel); C[i].set(e.color.r, e.color.g, e.color.b, e.life); D[i].set(e.size, e.grav, e.drag, e.alpha); E[i].set(this.head, n, e.stretch, 0); this.head = (this.head + n) % this.N; } this.eN.value = this.nq; this.nq = 0; r.compute(this.comp); this.pasa.value.identity();
  }
  /** Dónde van las `n` de este fotograma: el primer hueco libre, para que lo vivo quede apretado al principio y solo se dibuje eso (antes, siempre las sesenta mil). Si no caben, se pisa lo más viejo, en anillo, y se dibuja todo hasta que se vacíe. */
  private sitio(n: number, dura: number) {
    const { ini, fin, vence, N, t } = this; if (this.lleno >= 0) { if (n) this.lleno = Math.max(this.lleno, t + dura); if (t < this.lleno) return; this.lleno = -1; this.nb = 0; }
    let k = 0, z = 0; for (let i = 0; i < this.nb; i++) if (vence[i]! >= t) { ini[k] = ini[i]!; fin[k] = fin[i]!; vence[k++] = vence[i]!; } this.nb = k;
    if (n) { let a = 0, j = 0; while (j < k && ini[j]! < a + n) a = fin[j++]!; if (a + n > N || k === BLOQUES) { for (let i = 0; i < k; i++) dura = Math.max(dura, vence[i]! - t); this.lleno = t + dura; this.head = k ? fin[k - 1]! % N : 0; this.geo.instanceCount = N; return; }
      for (let i = k; i > j; i--) { ini[i] = ini[i - 1]!; fin[i] = fin[i - 1]!; vence[i] = vence[i - 1]!; } ini[j] = a; fin[j] = a + n; vence[j] = t + dura; this.nb++; this.head = a; }
    for (let i = 0; i < this.nb; i++) z = fin[i]!; this.geo.instanceCount = Math.max(1, z);
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
const pow3 = (x: V) => x.mul(x).mul(x);

/** Trazos de velocidad: motas que pasan en tubo alrededor de la nave y nunca se cruzan por el centro. La velocidad pone cuántas hay y lo largas que son. */
export class Rafaga {
  mesh: THREE.Mesh; k = uniform(0); private o = uniform(new THREE.Vector3()); private f = uniform(new THREE.Vector3(0, 0, -1)); private L = uniform(1); col = uniform(new THREE.Color(1, 1, 1));
  constructor(amount: number) {
    const N = Math.floor(1500 * amount), S = 74, m = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; m.fog = false; m.side = THREE.DoubleSide;
    const i = instanceIndex, h: V = vec3(hash(i), hash(i.add(9173)), hash(i.add(20011))), rel = fract(h.mul(S).sub(cameraPosition).div(S).add(0.5)).sub(0.5).mul(S), w: V = rel.add(cameraPosition), q: V = w.sub(this.o), al = dot(q, this.f), r: V = length(q.sub(this.f.mul(al))), on = smoothstep(3.8, 7.5, r).mul(smoothstep(30, 20, r)).mul(step(hash(i.add(31)), this.k)).mul(smoothstep(S * 0.5, S * 0.34, abs(al)));
    m.vertexNode = Fn(() => { const g = positionGeometry.xy, half = this.f.mul(this.L.mul(hash(i.add(5)).mul(0.9).add(0.45)).mul(0.5)), a: V = cameraViewMatrix.mul(vec4(w.sub(half), 1)).toVar(), b: V = cameraViewMatrix.mul(vec4(w.add(half), 1)).toVar(), za = max(a.z.negate(), 0.4), zb = max(b.z.negate(), 0.4), d = b.xy.div(zb).sub(a.xy.div(za)), n = d.div(max(length(d), 1e-4)), p: V = mix(a, b, g.y.add(0.5)), an = hash(i.add(3)).mul(0.02).add(0.014).mul(step(0.4, min(a.z.negate(), b.z.negate()))).mul(step(0.001, on)); return cameraProjectionMatrix.mul(vec4(p.xy.add(vec2(n.y.negate(), n.x).mul(g.x.mul(an.mul(2)))), p.z, 1)); })();
    const u: V = uv(), e = varying(on); m.fragmentNode = vec4(this.col.mul(smoothstep(0, 0.5, u.x).mul(smoothstep(1, 0.5, u.x))).mul(smoothstep(0, 0.65, u.y).mul(smoothstep(1, 0.9, u.y))).mul(e), 0);
    const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); g.instanceCount = N; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'rafaga'; this.mesh.visible = false;
  }
  update(k: number, v: number, p: THREE.Vector3, F: THREE.Vector3) { this.k.value = k; this.mesh.visible = k > 0.01; this.o.value.copy(p); this.f.value.copy(F); this.L.value = 0.8 + v * 0.034; }
}

/** Clima alrededor de la cámara: caja que se repite, sin coste de simulación. */
export function weather(kind: WorldLook['weather'], amount: number): { mesh: THREE.Mesh; vel: V; dens: V } | null {
  if (kind === 'none') return null;
  const P = { snow: [12000, 60, 0.055, 5, 0.016], spores: [1400, 70, 0.05, 0.5, 0.002], dust: [2600, 60, 0.035, 0.6, 0.012], ash: [5000, 60, 0.06, 1.4, 0.01], rain: [22000, 46, 0.017, 36, 0.042], motes: [1800, 80, 0.05, 0.3, 0.004] }[kind] as number[], N = Math.floor(P[0] * amount), S = P[1];
  const mat = new THREE.MeshBasicNodeMaterial(); mat.transparent = true; mat.depthWrite = false; mat.blending = THREE.AdditiveBlending; mat.fog = false; mat.side = THREE.DoubleSide; const vel = uniform(new THREE.Vector3()), dens = uniform(1), ph = uniform(new THREE.Vector3()); // vel: relativo a la cámara para el estirado
  const i = instanceIndex, h: V = vec3(hash(i), hash(i.add(9973)), hash(i.add(19937))), fall = float(P[3]).mul(hash(i.add(7)).mul(0.5).add(0.75)), sway = vec3(sin(time.mul(0.9).add(h.x.mul(40))), 0, cos(time.mul(0.7).add(h.z.mul(40)))).mul(kind === 'rain' ? 0 : 1.2);
  const w: V = h.mul(S).add(vec3(ph.x, ph.y.sub(time.mul(fall)), ph.z)).add(sway), rel = fract(w.sub(cameraPosition).div(S).add(0.5)).sub(0.5).mul(S);
  mat.vertexNode = Fn(() => { const vp: V = cameraViewMatrix.mul(vec4(rel.add(cameraPosition), 1)), vv: V = cameraViewMatrix.mul(vec4(vel.add(vec3(0, fall.negate(), 0)), 0)).xy, sp = length(vv), d = vv.div(max(sp, 0.01)), g = positionGeometry.xy, sz = float(P[2]).mul(hash(i.add(3)).mul(0.8).add(0.6)).mul(step(hash(i.add(11)), dens)), o = d.mul(g.y.mul(sz.add(min(sp.mul(P[4]), 2.2)))).add(vec2(d.y.negate(), d.x).mul(g.x.mul(sz))); return cameraProjectionMatrix.mul(vec4(vp.xy.add(o), vp.z, 1)); })();
  const r = uv().sub(0.5).length().mul(2), f = varying(smoothstep(S * 0.5, S * 0.3, length(rel)).mul(smoothstep(1.5, 6, length(rel)))), c = { snow: [0.8, 0.9, 1], spores: [1.6, 1.1, 0.7], dust: [0.7, 0.5, 0.3], ash: [2.6, 0.7, 0.15], rain: [0.8, 0.95, 1.25], motes: [0.8, 1.6, 1.4] }[kind] as number[];
  const tw = kind === 'ash' ? varying(step(0.55, hash(i.add(23))).mul(sin(time.mul(6).add(h.x.mul(60))).mul(0.4).add(0.6))) : float(1); mat.fragmentNode = vec4(vec3(c[0], c[1], c[2]).mul(smoothstep(1, 0.1, r)).mul(f).mul(tw), 0);
  const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); g.instanceCount = N; const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; return { mesh, vel, dens };
}
