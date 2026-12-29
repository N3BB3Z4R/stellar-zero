// Trazos de luz de cara a la cámara en una sola malla: rayos, láser, trazadoras, cable y estelas del warp. Se crea al cargar y en carrera solo cambia de números.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { abs, attribute, cameraPosition, float, length, positionWorld, pow, sin, smoothstep, time, uv, varying, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; export type RGB = readonly [number, number, number];
const N = 56, M = 14, A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();

export class Trazos {
  mesh: THREE.Mesh; private P = new Float32Array(N * M * 6); private C = new Float32Array(N * M * 8); private pt = new Float32Array(M * 3); private n = 0; private g = new THREE.BufferGeometry(); private at: THREE.BufferAttribute[] = []; cam = new THREE.Vector3();
  constructor() {
    const uvs = new Float32Array(N * M * 4), ix: number[] = []; for (let s = 0; s < N; s++) for (let i = 0; i < M; i++) { const a = (s * M + i) * 2; uvs.set([i / (M - 1), 0, i / (M - 1), 1], a * 2); if (i < M - 1) ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    for (const [k, d, z] of [['position', this.P, 3], ['aC', this.C, 4]] as const) { const q = new THREE.BufferAttribute(d, z).setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute; this.g.setAttribute(k, q); this.at.push(q); } this.g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); this.g.setIndex(ix);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; const c: V = varying(attribute('aC', 'vec4')), u: V = uv(), w: V = abs(u.y.sub(0.5)).mul(2).oneMinus().max(0), pulso: V = sin(u.x.mul(38).sub(time.mul(46))).mul(0.16).add(0.92);
    // núcleo casi blanco, funda de color y halo ancho; el de cerca se apaga para no tapar la nave
    m.colorNode = vec4(c.xyz.mul(pow(w, 1.7).mul(0.55).add(pow(w, 5).mul(1.6))).mul(pulso).add(vec3(c.x.max(c.y).max(c.z)).mul(pow(w, 14)).mul(1.5)).mul(c.w).mul(smoothstep(2.5, 6, length(positionWorld.sub(cameraPosition)))), float(1));
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'trazos'; this.g.setDrawRange(0, 6);
  }
  empieza(cam: P3) { this.n = 0; this.cam.copy(cam); }
  acaba() { this.mesh.visible = this.n > 0; if (!this.n) return; this.g.setDrawRange(0, this.n * (M - 1) * 6); for (const a of this.at) a.needsUpdate = true; }
  /** Vuelca los puntos de `pt` como cinta. `cola` apaga el principio y `punta` afina el final. */
  private cinta(w: number, c: RGB, k: number, cola: number, punta: number) {
    if (this.n >= N) return; const s = this.n++, p = this.pt; for (let j = 0; j < M; j++) {
      const a = j * 3, b = Math.min(j + 1, M - 1) * 3, d = Math.max(j - 1, 0) * 3; X.set(p[b]! - p[d]!, p[b + 1]! - p[d + 1]!, p[b + 2]! - p[d + 2]!); Y.set(this.cam.x - p[a]!, this.cam.y - p[a + 1]!, this.cam.z - p[a + 2]!); const l0 = Y.length(); Y.cross(X); const l = Y.length(), u = j / (M - 1), e = Math.max(w, l0 * 0.0022) * (1 - punta * u); if (l > 1e-6) Y.multiplyScalar(e / l); else Y.set(0, 0, 0);
      const q = (s * M + j) * 6; this.P[q] = p[a]! - Y.x; this.P[q + 1] = p[a + 1]! - Y.y; this.P[q + 2] = p[a + 2]! - Y.z; this.P[q + 3] = p[a]! + Y.x; this.P[q + 4] = p[a + 1]! + Y.y; this.P[q + 5] = p[a + 2]! + Y.z; const f = k * (cola ? Math.min(1, u / cola) : 1), z = (s * M + j) * 8; this.C[z] = this.C[z + 4] = c[0]; this.C[z + 1] = this.C[z + 5] = c[1]; this.C[z + 2] = this.C[z + 6] = c[2]; this.C[z + 3] = this.C[z + 7] = f;
    }
  }
  /** Recta de `a` a `b`; con `arco`, comba hacia `U`. */
  linea(a: P3, b: P3, w: number, c: RGB, k = 1, o: { cola?: number; punta?: number; arco?: number; U?: P3 } = {}) { for (let j = 0; j < M; j++) { const u = j / (M - 1); A.lerpVectors(a, b, u); if (o.arco && o.U) A.addScaledVector(o.U, Math.sin(u * Math.PI) * o.arco); this.pt.set([A.x, A.y, A.z], j * 3); } this.cinta(w, c, k, o.cola ?? 0, o.punta ?? 0); }
  /** Escuadra de `a` a `b` doblando en `e`: las esquinas de la mira. */
  escuadra(a: P3, e: P3, b: P3, w: number, c: RGB, k = 1) { const m = (M - 1) / 2; for (let j = 0; j < M; j++) { const u = j / m; if (u <= 1) A.lerpVectors(a, e, u); else A.lerpVectors(e, b, u - 1); this.pt.set([A.x, A.y, A.z], j * 3); } this.cinta(w, c, k, 0, 0); }
  /** Aro de radio `r` en el plano de `R` y `U`, en dos mitades. */
  aro(p: P3, R: P3, U: P3, r: number, w: number, c: RGB, k = 1) { for (let h = 0; h < 2; h++) { for (let j = 0; j < M; j++) { const g = (h + j / (M - 1)) * Math.PI; A.copy(p).addScaledVector(R, Math.cos(g) * r).addScaledVector(U, Math.sin(g) * r); this.pt.set([A.x, A.y, A.z], j * 3); } this.cinta(w, c, k, 0, 0); } }
  /** Descarga quebrada de `a` a `b`: desviaciones de varios tamaños que cambian en cada llamada. */
  rayo(a: P3, b: P3, amp: number, w: number, c: RGB, k = 1, punta = 0.35) {
    const L = a.distanceTo(b), z = Math.min(amp, L * 0.16); X.subVectors(b, a).normalize(); B.set(X.y, X.z, X.x).cross(X).normalize(); const E = Y.clone().crossVectors(X, B), f = Math.random() * 9, h = Math.random() * 9; const bx = B.x, by = B.y, bz = B.z;
    for (let j = 0; j < M; j++) { const u = j / (M - 1), e = Math.min(1, Math.min(u, 1 - u) * 5) * z, p = (Math.sin(u * 7 + f) * 0.7 + (Math.random() - 0.5) * 1.5) * e, q = (Math.cos(u * 6 + h) * 0.7 + (Math.random() - 0.5) * 1.5) * e; A.lerpVectors(a, b, u); this.pt.set([A.x + bx * p + E.x * q, A.y + by * p + E.y * q, A.z + bz * p + E.z * q], j * 3); } this.cinta(w, c, k, 0, punta);
  }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
