// Gente de las bandas: muñecos articulados que amenazan con el puño, miran atrás, saltan en el último momento y, alguno, en paracaídas.
import * as THREE from 'three/webgpu';
import type { Assets } from '../render/assets.ts';
import type { WorldLook } from '../render/worlds.ts';
import { paraFuera } from '../render/ventana.ts';
import type { Particles } from './particles.ts';
import { clamp, de, type P3, pintura, rnd, t3, tocan } from './banda.ts';

export type Gesto = 'puño' | 'agarra' | 'atras' | 'brazos' | 'lanza' | 'cuelga';
interface Alma { on: boolean; /** Va por su cuenta: ha saltado o lo han tirado. */ suelto: boolean; para: number; p: P3; q: THREE.Quaternion; v: P3; w: P3; t: number; z: number; g: Gesto; gt: number; f: number; arde: boolean }
const N = 16, PARAS = 5, FUEGO = new THREE.Color(9, 3, 0.6), M = new THREE.Matrix4(), W = new THREE.Matrix4(), A = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), UNO = new THREE.Vector3(1, 1, 1);
/** Raíces de brazos y piernas, desde la cadera. */
const RAIZ: readonly (readonly [number, number])[] = [[-0.3, 0.56], [0.3, 0.56], [-0.13, 0], [0.13, 0]], L = 0.42;

/** Cuerpo, hueso y paracaídas hechos en código con las superficies del kit. */
function piezas(a: Assets) {
  if (a.get('banda_cuerpo')) return; const G = THREE, box = (w: number, h: number, d: number, x: number, y: number, z: number) => new G.BoxGeometry(w, h, d).translate(x, y, z), cono = (r: number, h: number, x: number, y: number, z: number, rz: number) => new G.ConeGeometry(r, h, 6).rotateZ(rz).translate(x, y, z);
  a.make('banda_cuerpo', [
    [new G.LatheGeometry([[0.01, -0.12], [0.2, -0.1], [0.19, 0.08], [0.25, 0.42], [0.2, 0.6], [0.08, 0.68], [0.01, 0.68]].map(([x, y]) => new G.Vector2(x, y)), 10).scale(1.15, 1, 0.78), 'fabric'], [new G.CylinderGeometry(0.235, 0.235, 0.09, 10).scale(1.12, 1, 0.8).translate(0, 0.05, 0), 'brass'],
    [box(0.3, 0.36, 0.17, 0, 0.36, 0.25), 'rust'], [new G.CylinderGeometry(0.05, 0.05, 0.4, 8).translate(0.11, 0.42, 0.37), 'steel'], [new G.SphereGeometry(0.19, 12, 9).scale(0.95, 1.12, 1.05).translate(0, 0.86, 0), 'metal_painted'], [box(0.06, 0.12, 0.42, 0, 1.06, 0.02), 'steel'],
    [new G.SphereGeometry(0.075, 8, 6).translate(-0.08, 0.88, -0.16), 'glow2'], [new G.SphereGeometry(0.075, 8, 6).translate(0.08, 0.88, -0.16), 'glow2'], [new G.SphereGeometry(0.15, 9, 7).translate(-0.31, 0.58, 0), 'metal_plate'], [new G.SphereGeometry(0.15, 9, 7).translate(0.31, 0.58, 0), 'metal_plate'], [cono(0.05, 0.3, -0.44, 0.72, 0, 0.7), 'steel'], [cono(0.05, 0.3, 0.44, 0.72, 0, -0.7), 'steel'],
  ]);
  a.make('banda_hueso', [[new G.LatheGeometry([[0.01, 0.03], [0.085, 0], [0.095, -0.14], [0.07, -0.3], [0.11, -0.38], [0.1, -0.47], [0.01, -0.49]].map(([x, y]) => new G.Vector2(x, y)), 8), 'fabric'], [new G.CylinderGeometry(0.1, 0.09, 0.05, 8).translate(0, -0.29, 0), 'brass']]);
  const g: [THREE.BufferGeometry, string][] = [], n = 10; for (let i = 0; i < n; i++) { g.push([new G.SphereGeometry(1.75, 3, 6, (i / n) * 6.2832, 6.2832 / n, 0, 1.25).translate(0, 1.55, 0), i % 2 ? 'metal_painted' : 'rubber'], [new G.SphereGeometry(1.72, 3, 6, Math.PI - ((i + 1) / n) * 6.2832, 6.2832 / n, 0, 1.25).scale(-1, 1, 1).translate(0, 1.55, 0), i % 2 ? 'metal_painted' : 'rubber']); /* y su cara de dentro, que se ve desde abajo */ if (i % 2) { const t = (i / n) * 6.2832, x = -Math.cos(t) * 1.6, z = Math.sin(t) * 1.6; g.push([new G.CylinderGeometry(0.014, 0.014, 1, 4).applyMatrix4(new G.Matrix4().compose(new G.Vector3(x / 2, 1.35, z / 2), new G.Quaternion().setFromUnitVectors(new G.Vector3(0, 1, 0), new G.Vector3(x, 1.5, z).normalize()), new G.Vector3(1, Math.hypot(x, 1.5, z), 1))), 'rubber']); } } a.make('banda_para', g); pintura(a, 'banda_cuerpo'); pintura(a, 'banda_hueso', false); pintura(a, 'banda_para');
}

export class Gente {
  g = new THREE.Group(); private al: Alma[] = []; private cu?: THREE.InstancedMesh; private hu?: THREE.InstancedMesh; private pa?: THREE.InstancedMesh; private nh = 0;
  constructor(a: Assets, look: WorldLook, tint: number) {
    piezas(a); const im = (k: string, n: number) => { const p = a.get(k); if (!p) return undefined; const q = new THREE.InstancedMesh(p.lod[0]![0]!.geo, a.mats.slot('kit', tint, look, { key: 'raider' }), n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.castShadow = false; q.receiveShadow = true; q.visible = false; for (let i = 0; i < n; i++) q.setMatrixAt(i, M.makeScale(0, 0, 0)); this.g.add(q); return q; };
    this.cu = im('banda_cuerpo', N); this.hu = im('banda_hueso', N * 8); this.pa = im('banda_para', PARAS);
    for (let i = 0; i < N; i++) this.al.push({ on: false, suelto: false, para: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0, z: 1.6, g: 'agarra', gt: 0, f: 0, arde: false });
  }
  limpia() { for (const a of this.al) a.on = false; this.pinta(); }
  dispose() { this.cu?.dispose(); this.hu?.dispose(); this.pa?.dispose(); }

  /** Sube a alguien a un vehículo. −1 si no queda nadie. */
  sube(z = 1.6) { const i = this.al.findIndex((a) => !a.on); if (i < 0) return -1; const a = this.al[i]!; a.on = true; a.suelto = false; a.para = 0; a.z = z; a.t = 0; a.gt = 0; a.f = Math.random() * 9; a.arde = false; a.g = 'agarra'; return i; }
  baja(i: number) { const a = this.al[i]; if (a && !a.suelto) a.on = false; }
  /** Sitio y gesto del que va montado, en cada fotograma. */
  lleva(i: number, p: P3, q: THREE.Quaternion, g: Gesto) { const a = this.al[i]; if (!a?.on || a.suelto) return; a.p.copy(p); a.q.copy(q); if (a.g !== g) { a.g = g; a.gt = 0; } }
  /** Salta (o sale disparado) con velocidad `v`. `para` abre paracaídas; sin plaza `i`, aparece uno nuevo. */
  salta(i: number, p: P3, v: P3, q: THREE.Quaternion, para = false, arde = false) {
    let a = this.al[i]; if (!a?.on || a.suelto) { const j = this.sube(); if (j < 0) return; a = this.al[j]!; a.p.copy(p); a.q.copy(q); } a.suelto = true; a.t = 0; a.gt = 0; a.v.copy(v); a.w.set(rnd(-5, 5), rnd(-3, 3), rnd(-7, 7)); a.para = para && this.al.filter((o) => o.on && o.para).length < PARAS ? 1 : 0; a.arde = arde && !a.para; a.g = 'brazos';
  }
  update(dt: number, run: P3, F: P3, R: P3, U: P3, G: number, P: Particles) {
    let nada = true; for (const a of this.al) {
      if (!a.on) continue; nada = false; a.t += dt; a.gt += dt; if (!a.suelto) continue;
      if (a.para && a.t > 0.42) { // cuelga del paracaídas, meciéndose, y se va quedando atrás
        a.g = 'cuelga'; const k = 1 - Math.exp(-3.2 * dt); a.v.lerp(t3().copy(run).multiplyScalar(0.8).addScaledVector(U, -2.2).addScaledVector(R, Math.sin(a.f) * 5), k); Q.setFromRotationMatrix(M.makeBasis(R, U, t3().copy(F).negate())).multiply(A_Q.setFromEuler(E.set(Math.sin(a.t * 2.6 + a.f) * 0.22, a.f, Math.cos(a.t * 2.1 + a.f) * 0.26))); a.q.slerp(Q, k * 1.6 > 1 ? 1 : k * 1.6);
      } else { a.v.addScaledVector(U, -G * 0.6 * dt); const w = a.w.length(); if (w > 0.01) a.q.premultiply(Q.setFromAxisAngle(t3().copy(a.w).divideScalar(w), w * dt)); }
      a.p.addScaledVector(a.v, dt); { const w = paraFuera(a.p, 1, R); if (w) a.p.addScaledVector(R, w * (1 - Math.exp(-6 * dt))); } /* nadie cuelga delante de la pista */ const n = a.arde ? tocan(240, dt) : 0; if (n) P.emit({ p: a.p, n, v: de(a.v).multiplyScalar(0.85), vel: 1.2, spread: 0.4, color: FUEGO, size: 0.24, life: 0.3, drag: 1 }); if (a.t > (a.para ? 5 : 2.7)) a.on = false;
    } if (!nada || this.cu?.visible) this.pinta();
  }

  /** Un brazo o una pierna: hombro (o cadera) y codo (o rodilla). */
  private hueso(k: number, rx: number, rz: number, dobla: number) {
    const [x, y] = RAIZ[k]!, im = this.hu!; A.makeRotationFromEuler(E.set(rx, 0, rz)).setPosition(x, y, 0); if (k > 1) A.scale(GORDO); im.setMatrixAt(this.nh++, M.multiplyMatrices(W, A)); const c = t3(0, -L * (k > 1 ? 1 : 0.92), 0).applyMatrix4(A); A.makeRotationFromEuler(E.set(rx + dobla, 0, rz)).setPosition(c.x, c.y, c.z); if (k > 1) A.scale(GORDO); im.setMatrixAt(this.nh++, M.multiplyMatrices(W, A));
  }
  private pinta() {
    const cu = this.cu, hu = this.hu, pa = this.pa; if (!cu || !hu || !pa) return; let n = 0, np = 0; this.nh = 0;
    for (const a of this.al) {
      if (!a.on) continue; const t = a.t + a.f, g = a.g, s = Math.sin; W.compose(a.p, a.q, t3().copy(UNO).multiplyScalar(a.z)); if (g === 'atras') W.multiply(A.makeRotationY(Math.PI * clamp(a.gt * 5, 0, 1))); cu.setMatrixAt(n++, W);
      if (g === 'puño') { this.hueso(0, 1.1, -0.25, 0.5); this.hueso(1, 2.45 + s(t * 15) * 0.3, 0.25, 0.75 + s(t * 15 + 1) * 0.5); }
      else if (g === 'lanza') { const k = clamp(a.gt / 0.34, 0, 1), r = 3.6 - 3 * k * k; this.hueso(0, r, -0.2, 0.2); this.hueso(1, r, 0.2, 0.2); }
      else if (g === 'brazos') { this.hueso(0, 2.8 + s(t * 19) * 0.5, -0.45 + s(t * 11) * 0.2, 0.35 + s(t * 17) * 0.3); this.hueso(1, 2.8 + s(t * 19 + 2) * 0.5, 0.45 + s(t * 13) * 0.2, 0.35 + s(t * 17 + 2) * 0.3); }
      else if (g === 'cuelga') { this.hueso(0, 2.95, -0.35, 0.1); this.hueso(1, 2.95, 0.35, 0.1); }
      else if (g === 'atras') { this.hueso(0, 0.9, -0.3, 0.6); this.hueso(1, 1.6 + s(t * 9) * 0.12, 0.1, 0.05); }
      else { this.hueso(0, 1.05 + s(t * 6) * 0.08, -0.2, 0.55); this.hueso(1, 1.05 + s(t * 6 + 1) * 0.08, 0.2, 0.55); }
      if (a.suelto && !(a.para && a.t > 0.42)) { this.hueso(2, s(t * 14) * 1.1, -0.15, -0.8 - s(t * 14) * 0.5); this.hueso(3, s(t * 14 + 3.1) * 1.1, 0.15, -0.8 - s(t * 14 + 3.1) * 0.5); } else if (g === 'cuelga') { this.hueso(2, 0.25 + s(t * 5) * 0.35, -0.1, -0.5); this.hueso(3, 0.25 + s(t * 5 + 2) * 0.35, 0.1, -0.5); } else { this.hueso(2, 0.35, -0.22, -0.5); this.hueso(3, 0.35, 0.22, -0.5); }
      if (a.para && a.t > 0.42 && np < PARAS) { const k = clamp((a.t - 0.42) / 0.35, 0.05, 1); pa.setMatrixAt(np++, M.multiplyMatrices(W, A.makeScale(k * (1.12 - 0.12 * k), 0.4 + 0.6 * k, k * (1.12 - 0.12 * k)))); }
    }
    cu.count = Math.max(1, n); hu.count = Math.max(1, this.nh); pa.count = Math.max(1, np); cu.visible = hu.visible = n > 0; pa.visible = np > 0; if (n) { cu.instanceMatrix.needsUpdate = true; hu.instanceMatrix.needsUpdate = true; } if (np) pa.instanceMatrix.needsUpdate = true;
  }
}
const A_Q = new THREE.Quaternion(), GORDO = new THREE.Vector3(1.25, 1.05, 1.25);
