// El ventilador que se suelta de la torre: dónde está y cómo está puesto en cada metro de la nave. Solo cuentas, sin gráfica: se prueba en node.
// Marco del hueco: x a la derecha, y hacia arriba desde la calzada, z hacia atrás (adelante es −z); el origen, en el centro del hueco.
// Rueda de verdad: lo que gira por el radio es lo que avanza el punto donde toca, también cuando se tumba y baila como una moneda.
import * as THREE from 'three/webgpu';
import { BAJO, FONDO, RF, SUBE } from './w5l2-medidas.ts';
export { BAJO, FONDO, RF, SUBE };
/** Metros de la nave, contados desde el borde del hueco: cruje, se suelta, toca la sal, golpea el depósito, empieza a tumbarse y se queda quieto. */
export const VEZ = { cruje: -1035, suelta: -925, toca: -800, golpe: -345, tumba: -300, quieto: -165 };
const PASO = 1, sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Altura de la sal en ese punto; y el sitio de la torre donde cuelga: centro del aro, hacia dónde mira y a cuánto por delante de la nave cae. */
export interface Suelo { sal(x: number, z: number): number; cuelga: THREE.Vector3; mira: THREE.Vector3; hueco: number; x: number; cae: number }
export class Rueda {
  P: Float32Array; Q: Float32Array; /** donde toca la sal */ C: Float32Array; /** inclinación, de 0 tumbado a 1 de pie */ B: Float32Array; private n: number; private p2 = v3(); private q2 = new THREE.Quaternion(); golpe = v3();
  constructor(k: Suelo) {
    const { cruje, suelta, toca, golpe, tumba, quieto } = VEZ, n = this.n = quieto - cruje + 1; this.P = new Float32Array(n * 3); this.Q = new Float32Array(n * 4); this.C = new Float32Array(n * 3); this.B = new Float32Array(n);
    const X: number[] = Array(n).fill(0), Z: number[] = Array(n).fill(0), TH: number[] = Array(n).fill(0), BE: number[] = Array(n).fill(Math.PI / 2), PS: number[] = Array(n).fill(0), Y: number[] = Array(n).fill(0), i0 = tumba - cruje, L = quieto - tumba;
    // de atrás adelante: el baile. Cuanto más plano, más deprisa da la vuelta el punto donde toca
    let x = 0, z = 0, th = 0, giro = 0; const be = (q: number) => (Math.PI / 2) * Math.pow(1 - Math.pow(q, 1.75), 1.05), om = (q: number) => Math.min(0.17, Math.sqrt(184 / (RF * Math.max(0.03, Math.sin(be(q))))) / 80) * sm(-0.12, 0.2, q), V = 0.95, ve = (q: number) => V * Math.pow(1 - q, 1.5);
    for (let i = 0; i < L; i++) giro += om((i + 0.5) / L); const fin = -0.95 + giro; th = fin; let ps = fin;
    for (let i = n - 1; i >= i0; i--) { const q = (i - i0) / L; X[i] = x; Z[i] = z; TH[i] = th; BE[i] = be(q); PS[i] = ps; const w = om(Math.max(0, q - 0.5 / L)), v = ve(q); x -= Math.sin(th) * v; z += Math.cos(th) * v; ps -= v / RF + w * Math.cos(be(q)); th -= w; }
    // de la torre al depósito, recto; del depósito al hueco, en curva
    const h = tumba - toca, A = v3(k.x, 0, toca * -1 - k.cae + k.hueco), G = v3(k.x, 0, k.hueco + 26), E = v3(X[i0], 0, Z[i0]), te = v3(Math.sin(TH[i0]!), 0, -Math.cos(TH[i0]!)), d = E.distanceTo(G) * 0.42, cur = new THREE.CubicBezierCurve3(G, G.clone().add(v3(0, 0, -d)), E.clone().addScaledVector(te, -d), E), l1 = A.z - G.z, l2 = cur.getLength(), T = l1 + l2; this.golpe.copy(G);
    // el aro llega girando: patina, muerde y sale disparado; el golpe le quita algo
    const gi = golpe - toca, forma = (m: number, p: number) => m < 45 ? 0.35 + (m / 45) * 0.65 : m < 150 ? 1 : m < gi ? 1 + (p - 1) * sm(150, 260, m) : p + (V - p) * sm(gi, h, m), suma = (p: number, a: number) => { let t = 0; for (let m = 0; m < a; m++) t += forma(m + 0.5, p); return t; }; let p0 = 0.5, p1 = 6; for (let i = 0; i < 40; i++) { const p = (p0 + p1) / 2; if (suma(p, h) < T) p0 = p; else p1 = p; } this.punta = p0;
    // el depósito está donde el aro llega en el metro del golpe
    let u = T; for (let i = i0 - 1; i >= toca - cruje; i--) { const m = i - (toca - cruje); u -= forma(m + 0.5, p0); if (u <= l1) { X[i] = A.x; Z[i] = A.z - u; TH[i] = 0; } else { const t = cur.getPointAt(Math.min(1, (u - l1) / l2)), g = cur.getTangentAt(Math.min(1, (u - l1) / l2)); X[i] = t.x; Z[i] = t.z; TH[i] = Math.atan2(g.x, -g.z); if (m < gi) this.golpe.copy(t); }
      PS[i] = PS[i + 1]! - Math.max(forma(m + 0.5, p0), 1.5 * (1 - sm(20, 80, m))) / RF; const g = m - gi; if (g > 0) BE[i] = Math.PI / 2 + Math.sin(g * 0.13) * 0.2 * sm(h - gi, (h - gi) * 0.5, g); else BE[i] = Math.PI / 2 + Math.sin(m * 0.07) * 0.07 * Math.exp(-m / 90); }
    // cuánto salta: al caer, dos botes; al golpear, otro
    const bote = (m: number, a: number, l: number, y: number) => { const t = (m - a) / l; return t > 0 && t < 1 ? 4 * y * t * (1 - t) : 0; };
    const u1 = v3(), r = v3(), t = v3(), N = v3(), M = new THREE.Matrix4(), qf = new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), Math.atan2(SUBE, RF * 2)), q1 = new THREE.Quaternion(), pon = (i: number, p: THREE.Vector3, q: THREE.Quaternion) => { this.P.set([p.x, p.y, p.z], i * 3); this.Q.set([q.x, q.y, q.z, q.w], i * 4); };
    const alto = BAJO + SUBE / 2 - FONDO; for (let i = toca - cruje; i < n; i++) {
      const a = TH[i]!, b = BE[i]!, m = i - (toca - cruje), q = Math.max(0, (i - i0) / L), w = sm(0.35, 0.95, q); t.set(Math.sin(a), 0, -Math.cos(a)); r.set(Math.cos(a), 0, Math.sin(a)); u1.copy(r).multiplyScalar(Math.cos(b)).addScaledVector(v3(0, 1, 0), Math.sin(b)); N.copy(r).multiplyScalar(-Math.sin(b)).addScaledVector(v3(0, 1, 0), Math.cos(b));
      const cx = X[i]! - RF * Math.cos(b) * r.x, cz = Z[i]! - RF * Math.cos(b) * r.z, sal = k.sal(cx, cz); this.C.set([cx, sal, cz], i * 3); this.B[i] = Math.sin(b); Y[i] = sal * (1 - w) + alto * w + RF * Math.sin(b) + bote(m, 0, 46, 9) + bote(m, 46, 28, 2.2) + bote(m, gi, 44, 6);
      M.makeBasis(t, u1.clone().negate(), N); q1.setFromRotationMatrix(M).multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), PS[i]!)); if (w) { const c = v3(0, 0, FONDO).applyQuaternion(q1); q1.premultiply(new THREE.Quaternion().slerp(qf, w)); void c; }
      pon(i, v3(X[i]!, Y[i]!, Z[i]!).addScaledVector(N, FONDO).addScaledVector(v3(0, 1, 0), 0), q1);
    }
    // colgado, cediendo y cayendo por el costado de la torre
    const j = toca - cruje, js = suelta - cruje, p1v = v3().fromArray(this.P, j * 3), qa = new THREE.Quaternion().fromArray(this.Q, j * 4), ma = new THREE.Matrix4(), xm = v3().crossVectors(v3(0, 1, 0), k.mira).normalize(); ma.makeBasis(xm, v3().crossVectors(k.mira, xm), k.mira); const q0 = new THREE.Quaternion().setFromRotationMatrix(ma), eje = (g: number) => new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), g), qb = qa.clone(), p = v3();
    // en la torre gira despacio; al soltarse conserva la vuelta y la cuesta le da más
    let g0 = 0; const G0: number[] = Array(j + 1).fill(0); for (let i = j; i >= 0; i--) { G0[i] = g0; g0 -= 0.012 + 0.026 * sm(js, j, i); }
    // la vuelta que mejor empalma con la que trae
    let mejor = 0, dif = -1; for (let a = 0; a < 6.3; a += 0.02) { const e = Math.abs(q0.clone().multiply(eje(a)).dot(qa)); if (e > dif) { dif = e; mejor = a; } }
    for (let i = 0; i < j; i++) { const c = Math.max(0, (i - js) / (j - js)), s = i - js, cede = s < 0 ? sm(-150, 0, s) : 1, tiembla = s < 0 ? cede * cede * 0.02 * Math.sin(s * 0.9) : 0; q1.setFromAxisAngle(xm, cede * 0.16 + tiembla).multiply(q0).multiply(eje(mejor)); qb.copy(qa); q1.slerp(qb, sm(0.08, 0.95, c)).multiply(eje(G0[i]!)); p.copy(k.cuelga).lerp(p1v, c * 0.55 + sm(0, 1, c) * 0.45); p.y = k.cuelga.y - cede * 5 + (p1v.y - k.cuelga.y + 5) * c * c * (s < 0 ? 0 : 1); if (s < 0) { p.copy(k.cuelga); p.y -= cede * 5; p.addScaledVector(k.mira, cede * 4); } else p.addScaledVector(k.mira, 4 * (1 - c)); pon(i, p, q1); this.C.set([p1v.x, k.sal(p1v.x, p1v.z), p1v.z], i * 3); this.B[i] = 1; }
  }
  punta = 0;
  /** En el metro `s` de la nave, contado desde el borde del hueco. */
  en(s: number, p: THREE.Vector3, q: THREE.Quaternion) { const u = Math.max(0, Math.min(this.n - 1.0001, (s - VEZ.cruje) / PASO)), i = Math.floor(u), f = u - i; p.fromArray(this.P, i * 3).lerp(this.p2.fromArray(this.P, i * 3 + 3), f); q.fromArray(this.Q, i * 4).slerp(this.q2.fromArray(this.Q, i * 4 + 4), f); }
  /** Dónde toca la sal en ese metro. */
  toca(s: number, p: THREE.Vector3) { const u = Math.max(0, Math.min(this.n - 1, Math.round(s - VEZ.cruje))); return p.fromArray(this.C, u * 3); }
  pie(s: number) { return this.B[Math.max(0, Math.min(this.n - 1, Math.round(s - VEZ.cruje)))]!; }
}
