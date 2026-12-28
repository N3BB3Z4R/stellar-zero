// Faros, fogonazos y estelas: lo que hace que a los enemigos se les vea venir. Destellos y cintas aditivas; ninguna luz de escena.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { abs, attribute, cameraProjectionMatrix, cameraViewMatrix, exp, float, length, max, min, mix, pow, smoothstep, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
const N = 96, X = new THREE.Vector3(), Y = new THREE.Vector3();

/** Destellos de cara a la cámara. De lejos no bajan de un tamaño mínimo en pantalla, así que un faro a 250 m sigue siendo un faro. */
export class Faros {
  mesh: THREE.Mesh; private A = new Float32Array(N * 4); private B = new Float32Array(N * 4); private n = 0; private at: THREE.InstancedBufferAttribute[] = []; private g = new THREE.InstancedBufferGeometry();
  private golpes = Array.from({ length: 28 }, () => ({ t: 1, d: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), z: 1, c: [1, 1, 1] as [number, number, number], raya: 0 })); private ig = 0;
  constructor() {
    const pl = new THREE.PlaneGeometry(2, 2); this.g.index = pl.index; this.g.setAttribute('position', pl.attributes.position!); this.g.setAttribute('uv', pl.attributes.uv!); for (const [k, a] of [['aA', this.A], ['aB', this.B]] as const) { const q = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.g.setAttribute(k, q); this.at.push(q); } this.g.instanceCount = N;
    const a: V = attribute('aA', 'vec4'), b: V = attribute('aB', 'vec4'), vb: V = varying(b), vp: V = cameraViewMatrix.mul(vec4(a.xyz, 1)), z = vp.z.negate(), sz = max(a.w, min(z, 260).mul(0.0125).mul(smoothstep(0, 0.02, a.w))), q: V = uv().sub(0.5).mul(2), ancho = b.w.mul(3).add(1);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false;
    // un paso hacia la cámara, para que la chapa que lleva el faro no lo tape
    const k = z.sub(min(z.mul(0.12), 1.4)).div(max(z, 0.1)); m.vertexNode = cameraProjectionMatrix.mul(vec4(vp.xy.add(q.mul(vec2(ancho, 1)).mul(sz)).mul(k), vp.z.mul(k), 1));
    const vis = varying(exp(z.mul(-0.0022)).mul(smoothstep(1.2, 5, z))), p: V = q.mul(vec2(vb.w.mul(3).add(1), 1)), r = length(p), nucleo = exp(r.mul(r).mul(-26)), halo = exp(r.mul(-4.6)).mul(0.2), raya = exp(abs(p.y).mul(-34)).mul(exp(abs(p.x).mul(-1.7))).mul(vb.w).mul(0.8), borde = smoothstep(1, 0.6, abs(q.y)).mul(smoothstep(1, 0.6, abs(q.x)));
    m.fragmentNode = vec4(mix(vb.xyz, vec3(vb.x.max(vb.y).max(vb.z)), nucleo.mul(0.75)).mul(nucleo.mul(1.6).add(halo).add(raya)).mul(borde).mul(vis), 1);
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'faros';
  }
  /** Un destello en este fotograma. `raya` estira un trazo horizontal, como en una lente. */
  pon(p: P3, z: number, c: readonly [number, number, number], k = 1, raya = 0) { if (this.n >= N) return; const i = this.n++ * 4, A = this.A, B = this.B; A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = z; B[i] = c[0] * k; B[i + 1] = c[1] * k; B[i + 2] = c[2] * k; B[i + 3] = raya; }
  /** Fogonazo que dura `d` segundos y viaja con `v`. */
  golpe(p: P3, v: P3, z: number, c: [number, number, number], d = 0.08, raya = 0) { const q = this.golpes[this.ig = (this.ig + 1) % this.golpes.length]!; q.t = 0; q.d = d; q.p.copy(p); q.v.copy(v); q.z = z; q.c = c; q.raya = raya; }
  update(dt: number) { for (const q of this.golpes) { if (q.t >= 1) continue; q.p.addScaledVector(q.v, dt); const e = 1 - q.t; this.pon(q.p, q.z * (0.6 + q.t * 0.7), q.c, e * e, q.raya); q.t += dt / q.d; } if (this.n || this.hubo) this.sube(); this.hubo = this.n > 0; this.n = 0; }
  /** Manda los destellos a la gráfica: solo si hay, o si los había y toca borrarlos. */
  private sube() { this.A.fill(0, this.n * 4); this.g.instanceCount = Math.max(1, this.n); for (const a of this.at) a.needsUpdate = true; } private hubo = false;
  limpia() { for (const q of this.golpes) q.t = 1; this.n = 0; this.hubo = false; this.sube(); }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/** Cintas de luz que dejan los que vuelan: se lee de un vistazo hacia dónde van y a qué velocidad. */
export class Cintas {
  mesh: THREE.Mesh; private P: Float32Array; private K: Float32Array; private pt: Float32Array; private on: Uint8Array; private acc = 0; private g = new THREE.BufferGeometry(); private n: number; private m: number;
  constructor(n: number, color: THREE.ColorRepresentation, m = 22) {
    this.n = n; this.m = m; this.pt = new Float32Array(n * m * 3); this.on = new Uint8Array(n); this.P = new Float32Array(n * m * 6); this.K = new Float32Array(n * m * 6); const uvs = new Float32Array(n * m * 4), ix: number[] = [];
    for (let s = 0; s < n; s++) for (let i = 0; i < m; i++) { const a = (s * m + i) * 2; uvs.set([i / (m - 1), 0, i / (m - 1), 1], a * 2); if (i < m - 1) ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('aK', new THREE.BufferAttribute(this.K, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); this.g.setIndex(ix);
    const mt = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); mt.fog = false; const u: V = uv(), c = new THREE.Color(color), w = abs(u.y.sub(0.5)).mul(2), dw: V = w.oneMinus().max(0), dx: V = u.x.oneMinus().max(0) /* al interpolar podían quedar en −1e-7, y pow de eso no es un número */, vk: V = varying(attribute('aK', 'vec3'));
    mt.colorNode = vec4(mix(vec3(c.r, c.g, c.b).mul(1.7), vec3(4.5, 2.6, 1.5), pow(dw, 5).mul(pow(dx, 3))).mul(pow(dw, 1.6)).mul(pow(dx, 1.5)).mul(vk.x), float(1)); this.mesh = new THREE.Mesh(this.g, mt); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.name = 'estelas';
  }
  limpia() { this.on.fill(0); this.K.fill(0); this.sucio = true; this.flush(); }
  /** Avanza el reloj de las cintas: el rastro flota y se queda algo atrás. */
  arrastra(v: P3, dt: number) { const p = this.pt; for (let i = 0; i < p.length; i += 3) { p[i]! += v.x * dt; p[i + 1]! += v.y * dt; p[i + 2]! += v.z * dt; } this.acc += dt; this.nuevo = this.acc > 0.014; if (this.nuevo) this.acc = 0; }
  private nuevo = false; /** Hay algo que mandar a la gráfica. */ private sucio = false;
  /** Cabeza de la cinta `i` en `h`; `k` es su brillo y `w` su media anchura. */
  pon(i: number, h: P3, cam: P3, k: number, w: number) {
    const m = this.m, o = i * m * 3, p = this.pt; if (!this.on[i]) { this.on[i] = 1; for (let a = o; a < o + m * 3; a += 3) { p[a] = h.x; p[a + 1] = h.y; p[a + 2] = h.z; } } if (this.nuevo) p.copyWithin(o + 3, o, o + (m - 1) * 3); p[o] = h.x; p[o + 1] = h.y; p[o + 2] = h.z; this.sucio = true;
    for (let j = 0; j < m; j++) { const a = o + j * 3, b = o + Math.min(j + 1, m - 1) * 3, c = o + Math.max(j - 1, 0) * 3; X.set(p[b]! - p[c]!, p[b + 1]! - p[c + 1]!, p[b + 2]! - p[c + 2]!); Y.set(cam.x - p[a]!, cam.y - p[a + 1]!, cam.z - p[a + 2]!); const d = Y.length(); Y.cross(X); const l = Y.length(); if (l > 1e-5) Y.multiplyScalar((Math.max(w, d * 0.0016) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.12 + (j / m) * 0.9)))) / l); else Y.set(0, 0, 0); const q = (i * m + j) * 6; this.P[q] = p[a]! - Y.x; this.P[q + 1] = p[a + 1]! - Y.y; this.P[q + 2] = p[a + 2]! - Y.z; this.P[q + 3] = p[a]! + Y.x; this.P[q + 4] = p[a + 1]! + Y.y; this.P[q + 5] = p[a + 2]! + Y.z; const f = k * Math.min(1, Math.max(0, (d - 2.5) / 6)); this.K[q] = this.K[q + 3] = f; }
  }
  quita(i: number) { if (!this.on[i]) return; this.on[i] = 0; this.sucio = true; this.K.fill(0, i * this.m * 6, (i + 1) * this.m * 6); }
  flush() { if (!this.sucio) return; this.sucio = false; (this.g.attributes.position as THREE.BufferAttribute).needsUpdate = true; (this.g.attributes.aK as THREE.BufferAttribute).needsUpdate = true; }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
