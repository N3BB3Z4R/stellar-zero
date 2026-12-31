// La nave ya no se salva y por el camino hay algo: roca, suelo, agua, una torre. Aquí se sabe cuándo lo toca. Mirar un millón de triángulos con un rayo cuesta decenas de milisegundos, así que va por partes:
// al cargar, cada malla se parte en tandas de 64 caras con su caja; al empezar a caer se apartan, a trozos, las caras que quedan cerca del vuelo; y en cada fotograma el rayo solo mira esas. En carrera no se reserva nada.
import * as THREE from 'three/webgpu';
import type { Level, Input, SimEvent, State } from '../sim/types.ts'; import { BUCKET, blockOffset, cloneState, step } from '../sim/sim.ts'; import { Salva } from '../sim/salva.ts';
import type { Curve } from '../track/curve.ts'; import type { Trozos } from '../render/trozos.ts'; import { esAgua, solido } from './topa.ts';
const TANDA = 64, CARAS = 6000, GRUPOS = 512, PUNTOS = 16;
interface Datos { a: ArrayLike<number>; w: number; o: number; k: number; ix: ArrayLike<number> | null; n: number; caja: Float32Array }
interface Malla { o: THREE.Mesh; d: Datos; /** Dónde estaba al cargar: si ya no está ahí, es una máquina en marcha. */ x: number; y: number; z: number }
export interface Golpe { /** Hacia dónde mira lo tocado. */ n: THREE.Vector3; agua: boolean; que: string }
const ESC: Record<string, number> = { Int16Array: 32767, Uint16Array: 65535, Int8Array: 127, Uint8Array: 255 };
const seVe = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

export class Tropieza {
  /** Lo último tocado, hasta la siguiente vida. */ golpe: Golpe | null = null; private g: Golpe = { n: new THREE.Vector3(), agua: false, que: '' };
  /** Para medir: caras apartadas, fotogramas que ha costado y el más caro. */ info = { caras: 0, pasos: 0, ms: 0, mallas: 0 };
  private hechas = new WeakMap<THREE.BufferGeometry, Datos>(); private L: Malla[] = []; private fase = 0; private espera = 0; private salva = new Salva();
  private T = new Float32Array(CARAS * 9); private nT = 0; private gM: (THREE.Mesh | null)[] = Array(GRUPOS).fill(null); private gI = new Int32Array(GRUPOS); private gA = new Int32Array(GRUPOS + 1); private nG = 0;
  private S = new Float64Array(PUNTOS * 6); private nS = 0; private iL = 0; private iI = 0; private iR = 0; /** Hasta qué hora llega lo apartado: en la Luna se cae mucho rato, y hay que volver a buscar. */ private hasta = 0;
  private M = new THREE.Matrix4(); private N = new THREE.Matrix4(); private V = new THREE.Vector3(); private A = new THREE.Vector3(); private B = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private R = new THREE.Vector3(); private la = new THREE.Vector3(); private lb = new THREE.Vector3(); private Q = new THREE.Vector3(); private TB = new THREE.Box3(); private LB = new THREE.Box3();
  private s0 = 0; private x0 = 0; private y0 = 0; private o = new Float64Array(12) as unknown as number[]; private ev: SimEvent[] = []; private cual = -1; private cara = 0;

  /** Al cargar el nivel, a trozos. `fuera`: ramas que no cuentan (la nave, la calzada, los enemigos). */
  *prepara(raiz: THREE.Object3D, fuera: Set<unknown>): Trozos {
    this.suelta(); const L: THREE.Mesh[] = [], junta = (o: THREE.Object3D) => { if (fuera.has(o)) return; if ((o as THREE.Mesh).isMesh && solido(o as THREE.Mesh, true)) L.push(o as THREE.Mesh); for (const c of o.children) junta(c); }; junta(raiz);
    for (const o of L) { const g = o.geometry; let d = this.hechas.get(g); if (!d) { const p: any = g.attributes.position; if (!p?.count) continue; const i = !!p.isInterleavedBufferAttribute, a = i ? p.data.array : p.array; if (!a?.length) continue;
      const w = i ? p.data.stride : p.itemSize, of = i ? p.offset : 0, k = p.normalized ? 1 / (ESC[a.constructor.name] ?? 1) : 1, ix = g.index?.array ?? null, n = Math.floor((ix ? ix.length : p.count) / 3), nr = Math.ceil(n / TANDA), C = new Float32Array(nr * 6);
      for (let r = 0; r < nr; r++) { let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9; for (let j = r * TANDA * 3, z = Math.min(n, (r + 1) * TANDA) * 3; j < z; j++) { const q = (ix ? ix[j]! : j) * w + of, x = a[q] * k, y = a[q + 1] * k, h = a[q + 2] * k; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (h < az) az = h; if (h > bz) bz = h; } C[r * 6] = ax; C[r * 6 + 1] = ay; C[r * 6 + 2] = az; C[r * 6 + 3] = bx; C[r * 6 + 4] = by; C[r * 6 + 5] = bz; if (r % 128 === 127) yield; }
      this.hechas.set(g, (d = { a, w, o: of, k, ix, n, caja: C })); yield; } { const e = o.matrixWorld.elements; this.L.push({ o, d, x: e[12]!, y: e[13]!, z: e[14]! }); } if (!g.boundingSphere) g.computeBoundingSphere(); }
    this.info.mallas = this.L.length;
  }
  /** Se va a montar otro mapa: que no retenga las mallas del de antes. */ suelta() { this.L = []; this.nT = this.nG = 0; this.gM.fill(null); this.reset(); }
  reset() { this.fase = 0; this.golpe = null; this.salva.olvida(); }
  /** Una vez por fotograma, después de la física. `muere`: con lo que se está pulsando, no hay donde caer. `agua`: alto del mar respecto a la pista, si lo hay. Si acaba de tocar, deja la nave en ese punto y lo dice. */
  mira(lv: Level, cu: Curve, st: State, inp: Input, muere: boolean, ayuda: number, agua: number | null): Golpe | null {
    this.golpe = null;
    if (st.mode !== 1 || st.dead || st.done || st.cables || st.viaje || st.vy >= 0 || !muere) { this.fase = 0; this.salva.olvida(); return null; }
    const t0 = performance.now(), I = this.info;
    if (this.fase === 2 && st.t > this.hasta) this.fase = 0;
    if (this.fase === 0) { this.camino(lv, cu, st, inp, ayuda); this.fase = 1; I.pasos = 0; I.ms = 0; this.espera = 0; this.s0 = st.s; this.x0 = st.x; this.y0 = st.y; this.punto(cu, st, this.A); I.ms = performance.now() - t0; return null; }
    const S = this.salva; if (S.sabe && !S.perdida) { if (++this.espera > 2) { this.espera = 0; S.olvida(); } } else S.mira(lv, st, ayuda);
    if (this.fase === 1) { I.pasos++; if (this.aparta(t0)) { this.fase = 2; I.caras = this.nT; } I.ms = Math.max(I.ms, performance.now() - t0); if (this.fase === 1 && agua === null) return null; }
    const B = this.punto(cu, st, this.B); let k = 2, mar = false;
    if (st.vy < -5) { if (this.fase === 2) k = this.rayo(lv, st); if (agua !== null && st.y < agua) { const m = this.y0 > agua ? (this.y0 - agua) / Math.max(1e-3, this.y0 - st.y) : 0; if (m < k) { k = m; mar = true; } } }
    if (k > 1.001 || (S.sabe && !S.perdida)) { if (this.fase === 2) { this.A.copy(B); this.s0 = st.s; this.x0 = st.x; this.y0 = st.y; } I.ms = Math.max(I.ms, performance.now() - t0); return null; }
    I.ms = Math.max(I.ms, performance.now() - t0); if (!S.perdida) return null; /* aún no se sabe: se guarda el punto de antes y se vuelve a mirar */
    k = Math.min(1, Math.max(0, k)); st.s = this.s0 + (st.s - this.s0) * k; st.x = this.x0 + (st.x - this.x0) * k; st.y = this.y0 + (st.y - this.y0) * k;
    const g = this.g; if (mar) { g.n.set(0, 1, 0); g.agua = true; g.que = 'mar'; } else { const m = this.gM[this.cual]!; this.normal(m); g.agua = esAgua(m); g.que = `${m.name}/${([m.material].flat()[0] as THREE.Material).name}`; }
    this.fase = 0; S.olvida(); return (this.golpe = g);
  }
  private punto(cu: Curve, st: State, v: THREE.Vector3) { const o = this.o; cu.at(st.s, st.x, st.y, o, true); this.R.set(o[3]!, o[4]!, o[5]!); return v.set(o[0]! + o[6]! * 0.3, o[1]! + o[7]! * 0.3, o[2]! + o[8]! * 0.3); }
  /** Cajas a lo largo de lo que queda de vuelo, más anchas cuanto más lejos: lo que se puede mover de lado. */
  private camino(lv: Level, cu: Curve, st: State, inp: Input, ayuda: number) {
    const c = cloneState(st), S = this.S, P = this.V, U = this.Q; let n = 0; this.TB.makeEmpty(); this.punto(cu, c, U);
    for (; n < PUNTOS && !c.dead && !c.done; n++) { for (let i = 0; i < 12; i++) step(lv, c, inp, this.ev, ayuda); this.ev.length = 0; this.punto(cu, c, P); const l = 3 + n * 1.6, h = 2.5 + n * 0.5, j = n * 6; S[j] = Math.min(P.x, U.x) - l; S[j + 1] = Math.min(P.y, U.y) - h; S[j + 2] = Math.min(P.z, U.z) - l; S[j + 3] = Math.max(P.x, U.x) + l; S[j + 4] = Math.max(P.y, U.y) + h; S[j + 5] = Math.max(P.z, U.z) + l; this.TB.expandByPoint(this.la.set(S[j]!, S[j + 1]!, S[j + 2]!)); this.TB.expandByPoint(this.la.set(S[j + 3]!, S[j + 4]!, S[j + 5]!)); U.copy(P); }
    this.hasta = c.dead ? 1e9 : c.t - 0.2; this.nS = n; this.nT = this.nG = this.iL = this.iI = this.iR = 0;
  }
  private matriz(o: THREE.Mesh, i: number) { const im = o as THREE.InstancedMesh; if (!im.isInstancedMesh) return this.M.copy(o.matrixWorld); return this.M.fromArray(im.instanceMatrix.array as unknown as number[], i * 16).premultiply(o.matrixWorld); }
  /** Un trozo de la búsqueda: medio milisegundo o poco más. `true` cuando ha acabado. */
  private aparta(t0: number): boolean {
    const S = this.S, nS = this.nS, T = this.T, M = this.M, LB = this.LB; let u = 0, mira = 3000;
    for (; this.iL < this.L.length; this.iL++, this.iI = this.iR = 0) {
      const { o, d, x: mx, y: my, z: mz } = this.L[this.iL]!, mw = o.matrixWorld.elements, h = Math.abs(mw[12]! - mx) + Math.abs(mw[13]! - my) + Math.abs(mw[14]! - mz) > 0.5 ? 12 : 0 /* holgura para lo que anda */, im = o as THREE.InstancedMesh, N = im.isInstancedMesh ? im.count : 1; u += 10; if (!o.layers.mask || !seVe(o)) continue;
      for (; this.iI < N; this.iI++, this.iR = 0) {
        u += 12; if (this.nG >= GRUPOS) return true; const e = this.matriz(o, this.iI).elements, s = o.geometry.boundingSphere!, f = Math.sqrt(Math.max(e[0]! ** 2 + e[1]! ** 2 + e[2]! ** 2, e[4]! ** 2 + e[5]! ** 2 + e[6]! ** 2, e[8]! ** 2 + e[9]! ** 2 + e[10]! ** 2)), r = s.radius * f; if (!(f > 1e-5)) continue;
        this.V.copy(s.center).applyMatrix4(M); if (this.TB.distanceToPoint(this.V) > r + h) { if (u > mira) { mira = u + 3000; if (u > 90000 || performance.now() - t0 > 0.6) { this.iI++; this.iR = 0; return false; } } continue; }
        LB.copy(this.TB).expandByScalar(h).applyMatrix4(this.N.copy(M).invert()); const C = d.caja, nr = C.length / 6, ini = this.nT, a = d.a, ix = d.ix, k = d.k, l0 = LB.min, l1 = LB.max;
        for (; this.iR < nr; this.iR++) {
          const c = this.iR * 6; u++; if (C[c]! > l1.x || C[c + 3]! < l0.x || C[c + 1]! > l1.y || C[c + 4]! < l0.y || C[c + 2]! > l1.z || C[c + 5]! < l0.z) continue;
          for (let q = this.iR * TANDA, z = Math.min(d.n, q + TANDA); q < z; q++) {
            u += 6; if (this.nT >= CARAS) { this.cierra(o, ini); return true; } const w = this.nT * 9; let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9;
            for (let v = 0; v < 3; v++) { const p = (ix ? ix[q * 3 + v]! : q * 3 + v) * d.w + d.o, X = a[p]! * k, Y = a[p + 1]! * k, Z = a[p + 2]! * k, x = e[0]! * X + e[4]! * Y + e[8]! * Z + e[12]!, y = e[1]! * X + e[5]! * Y + e[9]! * Z + e[13]!, q3 = e[2]! * X + e[6]! * Y + e[10]! * Z + e[14]!; T[w + v * 3] = X; T[w + v * 3 + 1] = Y; T[w + v * 3 + 2] = Z; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (q3 < az) az = q3; if (q3 > bz) bz = q3; }
            for (let j = 0; j < nS * 6; j += 6) if (ax <= S[j + 3]! + h && bx >= S[j]! - h && ay <= S[j + 4]! + h && by >= S[j + 1]! - h && az <= S[j + 5]! + h && bz >= S[j + 2]! - h) { this.nT++; break; }
          }
          if (u > mira) { mira = u + 3000; if (u > 90000 || performance.now() - t0 > 0.6) { this.cierra(o, ini); this.iR++; return false; } }
        }
        this.cierra(o, ini);
      }
    }
    return true;
  }
  private cierra(o: THREE.Mesh, ini: number) { if (this.nT === ini) return; this.gM[this.nG] = o; this.gI[this.nG] = this.iI; this.gA[this.nG++] = ini; this.gA[this.nG] = this.nT; }
  /** Del punto de antes al de ahora y un poco más, por el centro y por las dos puntas. Devuelve la parte del camino en que toca, o 2. */
  private rayo(lv: Level, st: State): number {
    const T = this.T, D = this.Q.copy(this.B).sub(this.A), l = D.length(); if (l < 1e-3 || l > 60) return 2; const largo = 1 + 1.6 / l; let mejor = 1e9; this.cual = -1;
    for (let g = 0; g < this.nG; g++) {
      this.N.copy(this.matriz(this.gM[g]!, this.gI[g]!)); if (!(Math.abs(this.N.determinant()) > 1e-18)) continue; /* se ha roto mientras caíamos: encogida a cero no tiene inversa, y la nave acababa en NaN */ this.N.invert();
      for (let ala = -1; ala <= 1; ala++) {
        const a = this.a.copy(this.A).addScaledVector(this.R, ala * 1.3).applyMatrix4(this.N), b = this.b.copy(this.B).addScaledVector(this.R, ala * 1.3).applyMatrix4(this.N), dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        for (let i = this.gA[g]! * 9, z = this.gA[g + 1]! * 9; i < z; i += 9) {
          const px = T[i]!, py = T[i + 1]!, pz = T[i + 2]!, ex = T[i + 3]! - px, ey = T[i + 4]! - py, ez = T[i + 5]! - pz, fx = T[i + 6]! - px, fy = T[i + 7]! - py, fz = T[i + 8]! - pz, hx = dy * fz - dz * fy, hy = dz * fx - dx * fz, hz = dx * fy - dy * fx, det = ex * hx + ey * hy + ez * hz; if (det === 0) continue;
          const v = 1 / det, sx = a.x - px, sy = a.y - py, sz = a.z - pz, m = (sx * hx + sy * hy + sz * hz) * v; if (m < 0 || m > 1) continue; const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, n = (dx * qx + dy * qy + dz * qz) * v; if (n < 0 || m + n > 1) continue;
          const t = (fx * qx + fy * qy + fz * qz) * v; if (!(t >= 0 && t <= largo && t < mejor) || this.calzada(lv, st, Math.min(1, t), g, i)) continue; mejor = t; this.cual = g; this.cara = i;
        }
      }
    }
    return mejor > largo ? 2 : Math.min(1, mejor);
  }
  /** El canto y los bajos de la calzada no cuentan: al salirse por el borde siempre se rozan. Un suelo tumbado más abajo (hielo, agua) sí. */
  private calzada(lv: Level, st: State, k: number, g: number, cara: number): boolean {
    const s = this.s0 + (st.s - this.s0) * k, x = this.x0 + (st.x - this.x0) * k, y = this.y0 + (st.y - this.y0) * k, I = lv.bIndex[Math.floor(Math.max(0, s) / BUCKET)]; if (!I) return false;
    for (let i = 0; i < I.length; i++) { const b = lv.blocks[I[i]!]!; if (b.role !== 'floor') continue; const f = blockOffset(lv, st, b), h = b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / (b.s1 - b.s0) + f.y; if (s > b.s0 + f.s - 3 && s < b.s1 + f.s + 3 && x > b.x0 + f.x - 2.5 && x < b.x1 + f.x + 2.5 && y < h + 1.5 && y > h - 3.5) { if (y > h - 1) return true; const c = this.cual, d = this.cara; this.cual = g; this.cara = cara; this.normal(this.gM[g]!); const tumbado = this.g.n.y > 0.8; this.cual = c; this.cara = d; return !tumbado; } } return false;
  }
  private normal(o: THREE.Mesh) { const T = this.T, i = this.cara, n = this.g.n; this.la.set(T[i + 3]! - T[i]!, T[i + 4]! - T[i + 1]!, T[i + 5]! - T[i + 2]!); this.lb.set(T[i + 6]! - T[i]!, T[i + 7]! - T[i + 1]!, T[i + 8]! - T[i + 2]!); n.crossVectors(this.la, this.lb).transformDirection(this.matriz(o, this.gI[this.cual]!)); if (n.dot(this.Q) > 0) n.negate(); }
}
