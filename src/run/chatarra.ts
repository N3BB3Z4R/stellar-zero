// La chatarra de los derribos: trozos que saltan de cada enemigo y vuelan solos a la nave. Una malla por copias y unas cintas, creadas al cargar; en carrera solo cambian números que ya existen.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Cintas } from '../fx/faros.ts';
import type { Particles } from '../fx/particles.ts';
import { chapa, tinta } from './armas.ts';
type P3 = THREE.Vector3; type Marco = { p: P3; F: P3; R: P3; U: P3 };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 64, NC = 24;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = v3(), CERO = new THREE.Matrix4().makeScale(0, 0, 0), META = v3(), RUN = v3(), H = v3();
interface Trozo { on: boolean; t: number; d: number; a: P3; v: P3; p: P3; w: P3; k: number; vale: number }
/** Chapa doblada con un tubo, tornillos y el corte aún caliente en cian: lo que vuela hacia ti es tuyo. */
function pieza() {
  const c = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
  return mergeGeometries([tinta(c(0.9, 0.07, 0.6, 0, 0, 0), 0x8d877a), tinta(c(0.9, 0.07, 0.42, 0, 0.13, -0.45, 0.7), 0x6f7a80), tinta(c(0.5, 0.05, 0.3, -0.12, 0.06, 0.08), 0xb4ab99), tinta(new THREE.CylinderGeometry(0.07, 0.07, 0.95, 7).rotateZ(1.2).translate(0.1, 0.13, 0.12), 0x39464d), tinta(c(0.92, 0.09, 0.06, 0, 0, 0.31), 0x58d8ff, 5), tinta(c(0.05, 0.09, 0.5, 0.46, 0, 0.04), 0x58d8ff, 3.5)])!;
}
export class Chatarra {
  g = new THREE.Group(); private m: THREE.InstancedMesh; private cintas = new Cintas(NC, new THREE.Color(0.3, 0.75, 1.3), 10); private l: Trozo[] = []; private quedaCinta = 0; private i = 0;
  /** Una sola orden de chispas, que se reutiliza. */ private ch = { p: v3(), n: 26, v: v3(), vel: 5, spread: 0.3, color: new THREE.Color(2.2, 7, 10), size: 0.045, life: 0.35, drag: 1.2, stretch: 0.03 };
  constructor() {
    this.m = new THREE.InstancedMesh(pieza(), chapa(1.6), N); this.m.frustumCulled = false; this.m.castShadow = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.g.name = 'chatarra'; this.g.add(this.m, this.cintas.mesh);
    for (let i = 0; i < N; i++) { this.m.setMatrixAt(i, CERO); this.l.push({ on: false, t: 0, d: 1, a: v3(), v: v3(), p: v3(), w: v3(), k: 1, vale: 0 }); }
  }
  /** Derribo en `p`: `vale` puntos repartidos en trozos. Sin sitio para más, los que haya valen lo suyo y lo de los que faltan. */
  suelta(p: P3, c: Marco, vale: number) {
    const n = Math.min(12, 3 + vale); let ult: Trozo | null = null, dado = 0; for (let k = 0; k < n; k++) {
      let q: Trozo | null = null; for (let z = 0; z < N && !q; z++) { this.i = (this.i + 1) % N; if (!this.l[this.i]!.on) q = this.l[this.i]!; } if (!q) break;
      const toca = Math.floor((vale * (k + 1)) / n) - dado; dado += toca; q.on = true; q.t = -k * 0.035; q.d = 0.75 + Math.random() * 0.45; q.vale = toca; q.k = 0.55 + Math.random() * 0.75; q.a.copy(p); q.p.copy(p); q.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
      q.v.copy(c.R).multiplyScalar(Math.random() * 26 - 13).addScaledVector(c.U, 5 + Math.random() * 13).addScaledVector(c.F, Math.random() * 12 - 3); ult = q;
    }
    if (ult) ult.vale += vale - dado; return ult !== null;
  }
  /** Lo que venía de camino se cobra igual: morir no lo tira. */
  limpia(): number { let s = 0; for (const q of this.l) if (q.on) { s += q.vale; q.on = false; } this.cintas.limpia(); for (let i = 0; i < N; i++) this.m.setMatrixAt(i, CERO); this.m.instanceMatrix.needsUpdate = true; this.m.visible = false; this.cintas.mesh.visible = false; return s; }
  /** Avanza los trozos y llama a `llega` por cada uno que alcanza la nave. */
  update(dt: number, c: Marco, v: number, cam: P3, P: Particles | undefined, llega: (vale: number) => void) {
    dt = Math.min(dt, 0.033); let hay = false; RUN.copy(c.F).multiplyScalar(v); META.copy(c.p).addScaledVector(c.U, 0.8); this.cintas.arrastra(H.copy(RUN).multiplyScalar(0.8), dt);
    for (let i = 0; i < N; i++) {
      const q = this.l[i]!; if (!q.on) { this.m.setMatrixAt(i, CERO); if (i < NC) this.cintas.quita(i); continue; } hay = true; q.t += dt; q.a.addScaledVector(RUN, dt); if (q.t < 0) { this.m.setMatrixAt(i, CERO); continue; }
      q.a.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - 1.6 * dt); const u = Math.min(1, q.t / q.d), e = u * u * u; q.p.lerpVectors(q.a, META, e);
      if (u >= 1) { q.on = false; this.m.setMatrixAt(i, CERO); if (i < NC) this.cintas.quita(i); if (P) { this.ch.p.copy(META); this.ch.v.copy(RUN).multiplyScalar(0.93); P.emit(this.ch); } llega(q.vale); continue; }
      Q.setFromEuler(E.set(q.w.x * q.t, q.w.y * q.t, q.w.z * q.t)); const k = q.k * (1.5 - e); this.m.setMatrixAt(i, M.compose(q.p, Q, S.set(k, k, k))); if (i < NC) this.cintas.pon(i, q.p, cam, 1.2 + e * 1.6, 0.1);
    }
    if (hay) this.quedaCinta = 0.4; else this.quedaCinta -= dt; this.m.visible = hay; this.cintas.mesh.visible = this.quedaCinta > 0; if (hay) this.m.instanceMatrix.needsUpdate = true; if (this.quedaCinta > 0) this.cintas.flush();
  }
  dispose() { this.g.removeFromParent(); this.m.geometry.dispose(); (this.m.material as THREE.Material).dispose(); this.m.dispose(); this.cintas.dispose(); }
}
