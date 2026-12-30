// Quien abre los surcos del mapa: un quitanieves, motos de nieve y un trineo de veinte metros. Van delante de verdad, por su surco; solo se ven. Ver sim/nieve.ts.
import * as THREE from 'three/webgpu';
import { centro, type Quien, type Surco } from '../sim/nieve.ts'; import { topAt } from '../sim/sim.ts'; import type { Level } from '../sim/types.ts'; import type { Curve } from '../track/curve.ts'; import type { Particles } from '../fx/particles.ts';
import { Geo } from './geo.ts'; import type { Materials } from './materials.ts'; import type { WorldLook } from './worlds.ts';
type P3 = [number, number, number]; const M = new THREE.Matrix4(), v = new THREE.Vector3(), E = new THREE.Euler();
/** Taller de piezas sueltas: una malla por material. Hacia delante es -z. */
class Hace {
  m = new Map<string, Geo>();
  private mete(k: string, g: THREE.BufferGeometry, p: P3, r: P3, ao = 1) { let G = this.m.get(k); if (!G) this.m.set(k, (G = new Geo())); g = g.index ? g.toNonIndexed() : g; M.makeRotationFromEuler(E.set(...r)).setPosition(...p); const q = g.attributes.position!, n = g.attributes.normal!; for (let i = 0; i < q.count; i++) { v.set(q.getX(i), q.getY(i), q.getZ(i)); const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), [u, w] = a > b && a > Math.abs(n.getZ(i)) ? [v.z, v.y] : b > Math.abs(n.getZ(i)) ? [v.x, v.z] : [v.x, v.y]; v.applyMatrix4(M); G.i.push(G.v(v.x, v.y, v.z, u, w, ao, 0.3, 9, 0.4, 0.5)); } return this; }
  caja(k: string, w: number, h: number, l: number, p: P3, r: P3 = [0, 0, 0]) { return this.mete(k, new THREE.BoxGeometry(w, h, l), p, r); }
  tubo(k: string, a: number, b: number, l: number, p: P3, r: P3 = [0, 0, 0], n = 14) { return this.mete(k, new THREE.CylinderGeometry(a, b, l, n), p, r); }
  /** Pala: chapa curva, de lado a lado, con la barriga hacia atrás. */
  pala(k: string, w: number, h: number, p: P3, giro: number) { const g = new THREE.CylinderGeometry(h * 0.72, h * 0.72, w, 14, 1, true, Math.PI * 0.2, Math.PI * 0.75); g.rotateZ(Math.PI / 2); g.rotateX(-0.45); this.mete(k, g, p, [0, giro, 0]); g.scale(-0.96, 0.96, 0.96); return this.mete(k, g, p, [0, giro, 0], 0.6); }
}
const QUITA = 0xff7a18, ROJO = 0xb3261c, MADERA = 0x7a4a26;
function hace(q: Quien): Hace {
  const h = new Hace();
  if (q === 'moto') {
    h.caja('p', 0.7, 0.45, 2.2, [0, 0.75, 0.1], [0.06, 0, 0]).caja('p', 0.62, 0.5, 0.9, [0, 0.98, -0.85], [-0.45, 0, 0]).caja('goma', 0.5, 0.42, 2.3, [0, 0.3, 0.6]).caja('goma', 0.5, 0.16, 1.2, [0, 1.06, 0.7]).caja('glow', 0.42, 0.13, 0.06, [0, 0.98, -1.34]).caja('glow2', 0.36, 0.1, 0.05, [0, 0.95, 1.24]);
    for (const d of [-1, 1]) h.caja('metal', 0.18, 0.07, 1.5, [d * 0.62, 0.1, -1.05]).caja('metal', 0.18, 0.07, 0.5, [d * 0.62, 0.22, -1.95], [0.6, 0, 0]).tubo('metal', 0.04, 0.04, 0.8, [d * 0.42, 0.4, -1], [0, 0, d * 0.8]);
    return h.tubo('goma', 0.2, 0.26, 0.8, [0, 1.5, 0.35], [0.35, 0, 0]).tubo('p', 0.17, 0.19, 0.3, [0, 2, 0.15]).tubo('metal', 0.03, 0.03, 0.95, [0, 1.3, -0.45], [0, 0, Math.PI / 2]);
  }
  if (q === 'quitanieves') {
    h.caja('p', 2.6, 1.5, 6.4, [0, 1.9, 0.9]).caja('p', 2.5, 1.5, 2.1, [0, 3.2, -1]).caja('cristal', 2.3, 0.9, 0.1, [0, 3.4, -2.1], [-0.12, 0, 0]).caja('cristal', 2.56, 0.75, 1.3, [0, 3.4, -1.1]).caja('metal', 2.9, 0.35, 6.8, [0, 1.05, 0.8]).tubo('metal', 0.16, 0.2, 2.2, [1, 4, 0.7]).tubo('metal', 0.5, 0.95, 1.2, [-0.5, 3.2, 2.4]).tubo('metal', 0.34, 0.42, 1.8, [-0.9, 4.2, 2.4], [0, 0, 0.55]).pala('p', 3.3, 1.9, [-1.45, 1.2, -4.1], 0.5).pala('p', 3.3, 1.9, [1.45, 1.2, -4.1], -0.5).caja('metal', 0.25, 2.1, 0.4, [0, 1.25, -5.1]).caja('metal', 1.2, 0.3, 2, [0, 1, -3.2]);
    for (const d of [-1, 1]) { for (const z of [-1.4, 1.2, 3]) h.tubo('goma', 0.72, 0.72, 0.55, [d * 1.35, 0.75, z], [0, 0, Math.PI / 2], 18); h.caja('glow2', 0.36, 0.22, 0.36, [d * 0.95, 4.1, -1]).caja('glow', 0.4, 0.26, 0.08, [d * 0.95, 2.35, -2.36]).caja('glow2', 0.3, 0.5, 0.06, [d * 1.05, 1.9, 4.14]); }
    return h;
  }
  h.caja('madera', 4.4, 0.35, 15, [0, 2, 0]).caja('p', 4.8, 1.5, 0.25, [0, 2.8, 7.3], [0.15, 0, 0]).caja('p', 4.6, 2.6, 0.3, [0, 3, -7.2], [-0.35, 0, 0]);
  for (const d of [-1, 1]) { h.caja('metal', 0.4, 0.35, 16, [d * 1.9, 0.25, 0.4]); for (let i = 0; i < 6; i++) { const a = i * 0.36; h.caja('metal', 0.4, 0.35, 1.25, [d * 1.9, 0.25 + (1 - Math.cos(a)) * 3, -7.6 - Math.sin(a) * 3], [a, 0, 0]); } for (const z of [-6, -2, 2, 6]) h.caja('madera', 0.3, 1.9, 0.3, [d * 1.9, 1.2, z], [0, 0, d * 0.12]); h.caja('p', 0.25, 1.1, 14.4, [d * 2.3, 2.7, 0], [0, 0, -d * 0.18]).tubo('metal', 0.05, 0.05, 2.6, [d * 2.1, 4.2, 6.8]).tubo('glow2', 0.26, 0.2, 0.5, [d * 2.1, 5.5, 6.8]); }
  // la carga: troncos atados, sacos y cajas
  for (const [x, y] of [[-1.1, 2.7], [0, 2.7], [1.1, 2.7], [-0.55, 3.6], [0.55, 3.6], [0, 4.5]] as const) h.tubo('madera', 0.52, 0.55, 8.5, [x, y, -1.6], [Math.PI / 2, 0, 0], 12); for (const z of [-4, 0.6]) h.caja('metal', 3.4, 0.12, 0.2, [0, 5.05, z]).caja('metal', 0.12, 2.6, 0.2, [-1.75, 3.7, z], [0, 0, -0.5]).caja('metal', 0.12, 2.6, 0.2, [1.75, 3.7, z], [0, 0, 0.5]);
  return h.caja('madera', 1.7, 1.7, 1.7, [-0.9, 3, 4.2], [0, 0.2, 0]).caja('p', 1.5, 1.3, 1.6, [1, 2.8, 4.4], [0, -0.15, 0]).caja('madera', 1.3, 1.2, 1.3, [-0.6, 4.4, 4.1], [0, 0.6, 0]);
}
interface Va { q: Surco; g: THREE.Group; cae: number }
export class Abridores {
  root = new THREE.Group(); private L: Va[] = []; private o = new Float64Array(12); private R = new THREE.Vector3(); private U = new THREE.Vector3(); private F = new THREE.Vector3(); private p = new THREE.Vector3(); private w = new THREE.Vector3(); private e = new THREE.Vector3(); private C = new THREE.Color(0.8, 0.88, 1); private y = 0; private lv: Level; private cu: Curve;
  constructor(lv: Level, cu: Curve, look: WorldLook, mats: Materials) {
    this.lv = lv; this.cu = cu; const geo = new Map<string, THREE.Mesh[]>(), S: Record<string, [string, number]> = { metal: ['steel', 0xffffff], goma: ['rubber', 0xffffff], madera: ['fabric', MADERA], cristal: ['glass', 0xffffff], glow: ['glow', 0xffffff], glow2: ['glow2', 0xffffff] };
    for (const q of lv.surcos ?? []) { if (!q.quien) continue; let ms = geo.get(q.quien); if (!ms) { const tinte = q.quien === 'quitanieves' ? QUITA : ROJO; ms = [...hace(q.quien).m].map(([k, g]) => { const [s, t] = S[k] ?? ['metal_painted', tinte], m = new THREE.Mesh(g.build(), mats.slot(s, t, look)); m.castShadow = !k.startsWith('glow'); m.receiveShadow = true; return m; }); geo.set(q.quien, ms); } const g = new THREE.Group(); g.add(...ms.map((m) => m.clone())); g.visible = false; g.name = 'abridor'; this.root.add(g); this.L.push({ q, g, cae: 0 }); }
  }
  /** Altura de la nieve en su camino; sobre un hueco, vuela en arco de borde a borde. */
  private alto(q: Surco, s: number) { let y = -1e9, a = -1e9, ya = 0, z = 1e9, yz = 0; const x = centro(q, s).x; for (const b of this.lv.blocks) { if (b.role !== 'floor' || x < b.x0 - 1 || x > b.x1 + 1) continue; if (s >= b.s0 && s <= b.s1) y = Math.max(y, topAt(b, s)); else if (b.s1 < s && b.s1 > a) { a = b.s1; ya = b.y1; } else if (b.s0 > s && b.s0 < z) { z = b.s0; yz = b.y0; } } if (y > -1e8 || a < -1e8) return y; if (z > 1e8 || z - a > 130) return ya; const k = (s - a) / (z - a); return ya + (yz - ya) * k + 4 * (z - a) * 0.055 * k * (1 - k); }
  /** `s`, metro de la nave. Todo sale de él: igual al reaparecer y en la repetición. */
  pon(s: number, v0: number, dt: number, P: Particles | null, t: number) {
    for (const c of this.L) {
      const { q, g } = c, e = s + q.va, fin = q.s1 + (q.roto ? 34 : 60); g.visible = e > q.s0 && e < fin && q.va > 0; if (!g.visible) continue;
      // el que acaba en un agujero se hunde de morro; los demás se pierden por un lado
      const fuera = Math.max(0, e - q.s1), cc = centro(q, Math.min(e, q.s1)), x = cc.x + (q.roto ? 0 : fuera * fuera * 0.012 * (cc.x < 0 ? -1 : 1)), y = this.alto(q, Math.min(e, q.s1)) - (q.roto ? fuera * fuera * 0.022 : 0), o = this.o; this.cu.at(e, x, y, o, true); this.y = y;
      const { R, U, F, p } = this; p.set(o[0]!, o[1]!, o[2]!); R.set(o[3]!, o[4]!, o[5]!); U.set(o[6]!, o[7]!, o[8]!); F.set(o[9]!, o[10]!, o[11]!); g.position.copy(p); g.quaternion.setFromRotationMatrix(M.makeBasis(R, U, this.w.copy(F).negate())); g.rotateY(-Math.atan(cc.d)); g.rotateX(q.roto ? -fuera * 0.03 : Math.sin(t * 9 + q.id) * 0.018); g.rotateZ(Math.sin(t * 7.3 + q.id * 2) * 0.022 - cc.d * 0.5);
      if (!P || dt <= 0 || fuera > 20) continue; const k = q.quien === 'moto' ? 0.55 : q.quien === 'trineo' ? 1.25 : 1; for (const d of [-1, 1]) { this.e.copy(p).addScaledVector(R, d * q.w * 0.42).addScaledVector(U, 0.6 * k).addScaledVector(F, q.quien === 'moto' ? 0 : 4); this.w.copy(F).multiplyScalar(v0 * 0.72).addScaledVector(R, d * 11 * k).addScaledVector(U, 9 * k); P.emit({ p: this.e, v: this.w, n: 260 * k * dt, spread: 0.7, vel: 5, life: 1.5, size: 1.5 * k, color: this.C, alpha: 0.34, grav: 5, drag: 1.3 }); P.emit({ p: this.e, v: this.w, n: 240 * k * dt, spread: 0.5, vel: 7, life: 1, size: 0.16, color: this.C, alpha: 0.9, grav: 24, drag: 0.15 }); }
    }
  }
  dispose() { const s = new Set<THREE.BufferGeometry>(); this.root.traverse((o: any) => { if (o.isMesh) s.add(o.geometry); }); for (const g of s) g.dispose(); this.root.removeFromParent(); }
}
