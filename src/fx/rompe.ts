// Decorado que se rompe: farolas, mástiles de bandera, carteles, depósitos y antenas saltan cuando revienta algo cerca, cuando un enemigo se los lleva por delante y cuando los alcanza la Cosechadora.
// Solo es vista: lee la partida y no la cambia. Los trozos viven en coordenadas de pista (s, x, y) y su x solo crece hacia fuera; si por delante aparece calzada debajo de uno, ese trozo se va.
import * as THREE from 'three/webgpu';
import { topAt } from '../sim/sim.ts';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { suelda } from '../render/assets.ts';
import type { Environment } from '../render/environment.ts';
import { slotCode } from '../render/materials.ts';
import type { Ctx } from './blast.ts';
import type { Cloth } from './extras.ts';
import type { Hunter } from './hunter.ts';
type P3 = THREE.Vector3; type Lod = Environment['lods'][number]; type Clase = 'post' | 'banner_pole' | 'billboard' | 'antenna' | 'water_tank';
interface Malo { k: string; on: boolean; s: number; x: number; y: number; v: number; mode: number }
/** Una pieza del decorado: en qué mallas está (`L` si tiene versión ligera y completa) y dónde queda en la pista. `cola` es lo que falta para que le llegue la onda. */
interface Pieza { k: Clase; L: Lod | null; ims: THREE.InstancedMesh[]; i: number; M: THREE.Matrix4; a: P3; u: P3; s: number; x: number; y: number; h: number; r: number; lado: number; rota: boolean; cola: number; f: number; /** `s` de su bandera, o -1. */ tela: number }
/** Un trozo en el aire: de la reserva (`n` 0 caña, 1 cabeza) o la propia pieza entera, que sigue en su malla (`n` -1). */
interface Trozo { on: boolean; z: Pieza | null; n: number; t: number; vida: number; s: number; x: number; y: number; vs: number; vx: number; vy: number; lado: number; r: number; q: THREE.Quaternion; w: P3; sc: number; c: P3; lam: number; m: THREE.Matrix4; ant: P3; base: number; /** Alta y pegada a la pista: vuelca hacia fuera por el pie. */ seca: boolean }
/** Alto y medio ancho de cada clase, sin escala. */
const ALTO: Record<Clase, number> = { post: 7.1, banner_pole: 12, billboard: 11.2, antenna: 30, water_tank: 12.3 }, ANCHO: Record<Clase, number> = { post: 0.6, banner_pole: 0.6, billboard: 5, antenna: 2, water_tank: 3 };
const N = 40, CORTE = 3.2, rr = (a: number, b: number) => a + Math.random() * (b - a), v3 = () => new THREE.Vector3(), NADA = new THREE.Matrix4().makeScale(0, 0, 0), Q = new THREE.Quaternion(), A = v3(), B = v3(), S = v3(), F = v3(), R = v3(), U = v3(), M = new THREE.Matrix4(), o = new Float64Array(12);
const CHISPA = new THREE.Color(10, 5, 1.4), ELEC = new THREE.Color(5, 8, 15), POLVO = new THREE.Color(0.2, 0.18, 0.16);

/** Rebanada de una pieza entre dos alturas, centrada en su medio y con las bombillas apagadas. Corta los triángulos de verdad: una caña va de abajo arriba en caras enteras. */
function rebanada(g: THREE.BufferGeometry, y0: number, y1: number): { geo: THREE.BufferGeometry; c: P3 } {
  const L = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], W = L.reduce((a, [, t]) => a + t.itemSize, 0), de: Record<string, number> = {}; { let k = 0; for (const [n, t] of L) { de[n] = k; k += t.itemSize; } } const py = de.position! + 1, ix = g.index?.array, n = ix ? ix.length : g.attributes.position!.count, V: number[][] = [];
  const vert = (i: number) => { const r: number[] = []; for (const [, t] of L) for (let k = 0; k < t.itemSize; k++) r.push(t.array[i * t.itemSize + k]!); return r; }, corta = (p: number[][], y: number, sg: number) => { const r: number[][] = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]!, da = (a[py]! - y) * sg, db = (b[py]! - y) * sg; if (da >= 0) r.push(a); if (da * db < 0) { const t = da / (da - db); r.push(a.map((v, k) => v + (b[k]! - v) * t)); } }); return r; };
  for (let i = 0; i < n; i += 3) { let p = [0, 1, 2].map((k) => vert(ix ? ix[i + k]! : i + k)); if (p.every((v) => v[py]! < y0) || p.every((v) => v[py]! > y1)) continue; p = corta(corta(p, y0, 1), y1, -1); for (let k = 1; k + 1 < p.length; k++) V.push(p[0]!, p[k]!, p[k + 1]!); }
  const mudo = slotCode('rubber'), sl = de.aSlot!, col = de.color!; for (const v of V) { if (v[sl + 3] === 1 || v[sl + 3] === 2) for (let k = 0; k < 4; k++) v[sl + k] = mudo[k]!; v[col + 3] = 1; }
  const q = new THREE.BufferGeometry(); for (const [nm, t] of L) { const a = new Float32Array(V.length * t.itemSize), k0 = de[nm]!; V.forEach((v, i) => { for (let k = 0; k < t.itemSize; k++) a[i * t.itemSize + k] = v[k0 + k]!; }); q.setAttribute(nm, new THREE.BufferAttribute(a, t.itemSize)); }
  q.computeBoundingBox(); const c = q.boundingBox!.getCenter(v3()); q.translate(-c.x, -c.y, -c.z); return { geo: suelda(q), c };
}

export class Rompe {
  private P: Pieza[] = []; private T: Trozo[] = []; private im: THREE.InstancedMesh[] = []; private cen: P3[] = []; private lv: Level; private cu: Curve; private X: Ctx; private telas: Cloth[]; private suena: (pan: number, dist: number) => void; private luz = new THREE.Color();
  private i0 = 0; private s = 0; private v = 60; private vivos = 0; private cola = 0; private rotas = 0; private callado = 0; private giro = 0; /** Mástiles que ya no están: su tela tampoco. */ private sin = new Set<number>();
  /** Las mallas de la reserva cuelgan del decorado: se liberan con él al cambiar de nivel. */
  constructor(lv: Level, cu: Curve, env: Environment, X: Ctx, telas: Cloth[], marcas: { s: number; side: number }[], suena: (pan: number, dist: number) => void) {
    this.lv = lv; this.cu = cu; this.X = X; this.telas = telas; this.suena = suena; this.luz.set(env.look.accent).multiplyScalar(5); let mt: THREE.Material | null = null;
    for (const L of env.lods) { const k = L.a[0]?.userData.pieza as Clase, c = env.chunks.find((q) => q.g === L.g); if (!c || !(k in ALTO)) continue; if (k === 'post') mt = L.a[0]!.material as THREE.Material; const p = k === 'post' ? 32 : 4, a = Math.ceil((c.s0 + 250) / p) * p; L.M.forEach((m, i) => this.apunta(k, m, a, c.s1 - 250, p, L, [], i, 0)); }
    const ms = env.root.children.filter((q) => q.userData.pieza === 'banner_pole') as THREE.InstancedMesh[]; if (ms.length) marcas.forEach((f, i) => { const m = new THREE.Matrix4(); ms[0]!.getMatrixAt(i, m); this.apunta('banner_pole', m, f.s, f.s + 1, 9, null, ms, i, f.side); }); this.P.sort((a, b) => a.s - b.s);
    const g = env.assets.get('post')?.lod[0][0]?.geo; if (g && mt) for (const [a, b] of [[-1, CORTE], [CORTE, 99]] as const) { const { geo, c } = rebanada(g, a, b), im = new THREE.InstancedMesh(geo, mt, N); im.count = 0; im.visible = im.frustumCulled = im.castShadow = false; im.receiveShadow = true; im.name = 'trozos'; im.setMatrixAt(0, NADA); this.im.push(im); this.cen.push(c); env.root.add(im); }
    for (let i = 0; i < N; i++) this.T.push({ on: false, z: null, n: 0, t: 0, vida: 0, s: 0, x: 0, y: 0, vs: 0, vx: 0, vy: 0, lado: 1, r: 0, q: new THREE.Quaternion(), w: v3(), sc: 1, c: v3(), lam: 0, m: new THREE.Matrix4(), ant: v3(), base: 0, seca: false });
  }
  /** Marco de la pista en un punto: deja sitio, derecha, arriba y adelante en las variables de trabajo. */
  private marco(s: number, x: number, y: number) { this.cu.at(s, x, y, o, true); A.set(o[0]!, o[1]!, o[2]!); R.set(o[3]!, o[4]!, o[5]!); U.set(o[6]!, o[7]!, o[8]!); F.set(o[9]!, o[10]!, o[11]!); }
  private apunta(k: Clase, m: THREE.Matrix4, s0: number, s1: number, paso: number, L: Lod | null, ims: THREE.InstancedMesh[], i: number, lado: number) {
    const a = v3().setFromMatrixPosition(m), sc = B.setFromMatrixColumn(m, 1).length(), u = B.clone().normalize(); let s = s0, d = 1e9; for (let q = s0; q < s1; q += paso) { this.cu.at(q, 0, 0, o); const e = Math.hypot(a.x - o[0]!, a.y - o[1]!, a.z - o[2]!); if (e < d) { d = e; s = q; } }
    this.marco(s, 0, 0); A.subVectors(a, A); const x = A.dot(R); if (k === 'post') lado = -Math.sign(B.setFromMatrixColumn(m, 0).dot(R)) || 1; /* el brazo mira a la calzada */ this.P.push({ k, L, ims, i, M: m.clone(), a, u, s: s + A.dot(F), x, y: A.dot(U), h: ALTO[k] * sc, r: ANCHO[k] * sc, lado: lado || Math.sign(x) || 1, rota: false, cola: 0, f: 0, tela: k === 'banner_pole' ? s0 : -1 });
  }
  /** Escribe la matriz de una pieza en la malla en la que esté ahora, y en la lista de la que se reparten las dos versiones. */
  private pon(z: Pieza, m: THREE.Matrix4) {
    const L = z.L; if (!L) { for (const im of z.ims) { im.setMatrixAt(z.i, m); im.instanceMatrix.needsUpdate = true; } return; }
    L.M[z.i] = m; const on = L.on[z.i]; let n = 0; for (let j = 0; j < z.i; j++) if (L.on[j] === on) n++; for (const im of on ? L.a : L.b) { im.setMatrixAt(n, m); im.instanceMatrix.needsUpdate = true; }
  }
  /** Todo en pie otra vez: al empezar, al repetir y al reaparecer. */
  reset() {
    for (const t of this.T) { t.on = false; t.z = null; } for (const im of this.im) { im.count = 0; im.visible = false; } if (this.rotas || this.cola) for (const z of this.P) { z.cola = 0; if (z.rota) { z.rota = false; this.pon(z, z.M); } }
    if (this.rotas) for (const c of this.telas) { c.mesh.visible = true; c.s = -1; } this.sin.clear(); this.rotas = this.cola = this.vivos = this.i0 = 0;
  }
  /** Ha reventado algo de tamaño `k` en `p`: lo que pilla cerca salta cuando le llega la onda. */
  golpe(p: P3, k: number) {
    const P = this.P, al = 11 + 8.5 * Math.sqrt(Math.min(k, 4)); for (let i = this.i0; i < P.length && P[i]!.s < this.s + 300; i++) { const z = P[i]!; if (z.rota || z.cola > 0) continue; A.subVectors(p, z.a); const e = Math.max(0, Math.min(z.h, A.dot(z.u))), d = A.addScaledVector(z.u, -e).length() - z.r; if (d > al) continue; z.f = 1 - Math.max(0, d) / al; z.cola = 0.001 + Math.max(0, d) / 120; this.cola++; }
  }
  update(dt: number, s: number, v: number, malos: readonly Malo[], H: Hunter | undefined, vivo: boolean) {
    dt = Math.min(dt, 0.033); const P = this.P; this.s = s; this.v = v; if (this.callado > 0) this.callado -= dt; while (this.i0 > 0 && P[this.i0 - 1]!.s > s - 130) this.i0--; while (this.i0 < P.length && P[this.i0]!.s < s - 130) this.i0++;
    if (vivo) {
      // la Cosechadora se traga lo que alcanza; si está encima, lo escupe hacia delante y nos adelanta por los lados
      if (H?.on && H.d < 120) { const a = s - H.d + 8, cerca = H.embiste || H.d < 45; for (let i = this.i0; i < P.length && P[i]!.s < a; i++) if (!P[i]!.rota) this.romper(P[i]!, 2, cerca && Math.random() < 0.65 ? 1 : 0, v); }
      // enemigos que se los llevan por delante: los anchos y los que ruedan sin mando barren más
      for (const r of malos) { if (!r.on || Math.abs(r.s - s) > 150) continue; const an = r.mode > 4 || /^(rueda|truck|boss)$/.test(r.k) ? 2.6 : 1.7; for (let i = this.i0; i < P.length; i++) { const z = P[i]!; if (z.s < r.s - 4) continue; if (z.s > r.s + 4) break; if (!z.rota && Math.abs(r.x - z.x) < z.r + an && r.y > z.y - 3 && r.y < z.y + z.h + 1) this.romper(z, 1, 1, r.v); } }
    }
    if (this.cola > 0) for (let i = this.i0; i < P.length && P[i]!.s < s + 340; i++) { const z = P[i]!; if (z.cola > 0 && (z.cola -= dt) <= 0) { z.cola = 0; this.cola--; if (!z.rota) this.romper(z, 0, z.f, v); } }
    if (this.vivos) this.vuela(dt, s, v); if (this.sin.size) for (const c of this.telas) c.mesh.visible = !this.sin.has(c.s);
  }
  /** `modo`: 0 explosión, 1 choque, 2 Cosechadora. `f` es la fuerza, de 0 a 1; con 0 y a nuestra espalda desaparece sin más. */
  private romper(z: Pieza, modo: 0 | 1 | 2, f: number, vr: number) {
    z.rota = true; this.rotas++; if (modo === 2 && !f) { this.pon(z, NADA); if (z.tela >= 0) this.sin.add(z.tela); return; }
    const P = this.X.P, l = z.lado, vs = modo === 2 ? vr + rr(26, 50) : modo === 1 ? vr * rr(0.8, 1.05) : vr * rr(0.4, 0.8), vx = modo === 2 ? rr(3, 7) : 7 + 8 * f + rr(0, 4), vy = modo === 2 ? rr(9, 15) : 6 + 8 * f + rr(0, 4); this.marco(z.s, z.x, z.y);
    if (z.k === 'post' && this.im.length) { this.pon(z, NADA); this.suelta(z, 0, vs * rr(0.8, 1), vx, vy * 0.8); this.suelta(z, 1, vs, vx * 0.8, vy * 1.15); } else this.suelta(z, -1, z.k === 'banner_pole' ? vs : vs * 0.35, Math.max(vx, 9), z.k === 'banner_pole' ? vy : vy * 0.7);
    // el corte: chispazo eléctrico en las farolas, chispas de chapa en lo demás, polvo y unos cuantos hierros
    A.copy(z.a).addScaledVector(z.u, Math.min(z.h * 0.45, 4)); B.copy(F).multiplyScalar(vs * 0.9).addScaledVector(R, l * 7).addScaledVector(U, 5); const luz = z.k === 'post';
    if (modo < 2) { P.emit({ p: A, n: 210, v: B.clone(), vel: 13, spread: 0.4, color: luz ? ELEC : CHISPA, size: 0.06, life: 0.75, grav: 20, drag: 0.5, stretch: 0.03 }); P.emit({ p: A, n: 40, v: B.clone(), vel: 4, spread: 1, color: POLVO, alpha: 0.16, size: 0.7, life: 0.8, drag: 1.8 }); }
    this.X.D.burst(A, B, z.k === 'post' || z.k === 'banner_pole' ? 4 : 9, 5, 0.45, 0.4, true, false); if (this.callado <= 0) { this.callado = 0.13; this.suena(l * 0.7, modo === 2 ? 10 : Math.max(6, Math.abs(z.s - this.s) * 0.5)); }
  }
  /** Echa a volar un trozo de la reserva, o la propia pieza si `n` es -1. Usa el marco que ha dejado `romper`. */
  private suelta(z: Pieza, n: number, vs: number, vx: number, vy: number) {
    let t = this.T.find((q) => !q.on); if (!t) { t = this.T[this.giro++ % N]!; this.fin(t); } this.vivos++; const l = z.lado, g = z.k; t.on = true; t.z = n < 0 ? z : null; t.n = n; t.t = 0; t.lado = l; t.vs = vs; t.vx = vx; t.vy = vy; t.base = z.y;
    z.M.decompose(B, t.q, S); t.sc = S.x; t.c.set(0, 0, 0); if (n < 0) t.c.set(0, ALTO[g] / 2, 0); B.copy(n < 0 ? t.c : this.cen[n]!).applyMatrix4(z.M); t.ant.copy(B); B.sub(z.a); t.s = z.s + B.dot(F); t.x = z.x + B.dot(R); t.y = z.y + B.dot(U);
    t.r = n < 0 ? (g === 'banner_pole' ? 1.5 : z.r) : 0.2; t.vida = n < 0 ? 3.2 : rr(2.4, 3.2); t.lam = n === 1 ? 0.6 : 0; t.seca = g === 'antenna';
    // las piezas largas caen siempre con la punta hacia fuera: girar a lo loco barrería la pista
    if (n >= 0) t.w.copy(F).multiplyScalar(l * rr(3, 9)).addScaledVector(R, rr(-10, 10)).addScaledVector(U, rr(-6, 6)); else if (g === 'banner_pole') t.w.copy(F).multiplyScalar(l * rr(1.4, 2.3)).addScaledVector(R, rr(-2.4, 2.4)); else t.w.copy(U).multiplyScalar(g === 'billboard' ? (Math.random() < 0.5 ? -1 : 1) * rr(2.5, 5) : rr(-1, 1)).addScaledVector(F, l * rr(0.5, 1.1));
    if (t.seca) t.w.copy(F).multiplyScalar(l);
  }
  private fin(t: Trozo) { t.on = false; this.vivos--; const z = t.z; t.z = null; if (z) { this.pon(z, NADA); if (z.tela >= 0) this.sin.add(z.tela); } }
  /** ¿Hay calzada bajo este trozo, `ds` metros más adelante? */
  private encima(t: Trozo, ds: number) { const s = t.s + ds; for (const id of this.lv.bIndex[Math.max(0, Math.floor(s / 16))] ?? []) { const b = this.lv.blocks[id]!; if (b.role !== 'floor' || s < b.s0 - 2 || s > b.s1 + 2) continue; const a = (b.motion?.axis === 'x' ? b.motion.amp : 0) + t.r; if (t.x > b.x0 - a && t.x < b.x1 + a && t.y > topAt(b, s) - 2) return true; } return false; }
  private vuela(dt: number, s: number, v: number) {
    const G = this.lv.g * 0.7; CUENTA[0] = CUENTA[1] = 0; for (const t of this.T) {
      if (!t.on) continue; t.t += dt; const z = t.z;
      if (t.seca && z) { this.marco(z.s, z.x, z.y); t.m.compose(z.a, Q.setFromAxisAngle(t.w, Math.min(2.2, 0.8 * t.t * t.t)).multiply(t.q), S.setScalar(t.sc)); if (t.t > 4) this.fin(t); else this.pon(z, t.m); continue; }
      t.vy -= G * dt; t.vs -= t.vs * 0.3 * dt; t.s += t.vs * dt; t.x += t.lado * t.vx * dt; t.y += t.vy * dt; const w = t.w.length(); if (w > 0.01) t.q.premultiply(Q.setFromAxisAngle(B.copy(t.w).divideScalar(w), w * dt)).normalize();
      if ((t.t > 0.15 || t.n >= 0) && t.vida - t.t > 0.1 && (this.encima(t, 0) || this.encima(t, t.vs * 0.13) || this.encima(t, t.vs * 0.26))) t.vida = t.t + 0.1; if (t.t > t.vida || t.y < t.base - 70 || (t.s < s - 45 && t.vs < v)) { this.fin(t); continue; }
      this.marco(t.s, t.x, t.y); const sc = t.sc * Math.min(1, (t.vida - t.t) * 8);
      // la bombilla da sus últimos parpadeos antes de apagarse
      if (t.lam > 0) { t.lam -= dt; if (Math.random() < t.lam * 1.7) this.X.P.emit({ p: A, n: 2, v: F.clone().multiplyScalar(t.vs).addScaledVector(R, t.lado * t.vx).addScaledVector(U, t.vy), vel: 0, spread: 0.05, color: this.luz, size: 1.3, life: 0.05, drag: 0 }); }
      if (z) { if (z.tela >= 0) { for (const c of this.telas) if (c.s === z.tela) for (let i = 0; i < c.W * 3; i += 3) { c.p[i]! += A.x - t.ant.x; c.p[i + 1]! += A.y - t.ant.y; c.p[i + 2]! += A.z - t.ant.z; } t.ant.copy(A); } B.copy(t.c).multiplyScalar(sc).applyQuaternion(t.q); t.m.compose(A.sub(B), t.q, S.setScalar(sc)); this.pon(z, t.m); }
      else this.im[t.n]!.setMatrixAt(CUENTA[t.n]!++, M.compose(A, t.q, S.setScalar(sc))); }
    this.im.forEach((im, k) => { im.count = CUENTA[k]!; im.visible = im.count > 0; im.instanceMatrix.needsUpdate = true; });
  }
}
const CUENTA = [0, 0];
