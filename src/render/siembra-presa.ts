// Mundo 8: lo que sostiene la calzada, cuelga de ella o avisa. Todo va cogido al borde: nada flota y nada pisa el sitio de la nave.
import * as THREE from 'three/webgpu';
import { topAt } from '../sim/sim.ts';
import type { Level } from '../sim/types.ts';
import { mulberry } from './geo.ts';
type Pon = (k: string, s: number, p: THREE.Vector3, q: THREE.Quaternion, sc: number | THREE.Vector3) => void;
/** Dónde hay pila, a qué metro y cómo de gorda: lo usa la riada para su espuma. */
export function pilas(lv: Level, en: (s: number, x: number, y: number) => THREE.Vector3) { const L: { p: THREE.Vector3; s: number; e: number }[] = []; for (const b of lv.blocks) { if (b.role !== 'floor' || b.motion || b.trigger || b.atajo || b.s1 - b.s0 < 36) continue; for (let s = b.s0 + 18; s < b.s1 - 14; s += 64) if (s > 560) L.push({ p: en(s, (b.x0 + b.x1) / 2, topAt(b, s) - 3.4), s, e: Math.min(1.25, Math.max(0.55, (b.x1 - b.x0) / 16)) }); } return L; }
export function siembraPresa(lv: Level, basis: (s: number, x: number, y: number) => { p: THREE.Vector3; q: THREE.Quaternion }, put: Pon) {
  const r = mulberry(lv.index * 71 + 9), Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), P: number[] = [], h = new THREE.Vector3();
  for (let s = 0; s < lv.length; s += 10) { const f = basis(s, 0, 0); P.push(f.p.x, f.p.y, f.p.z, s); }
  /** Metros de aire por debajo hasta otra vuelta de la pista. */
  const aire = (p: THREE.Vector3, s: number) => { let d = 1e9; for (let i = 0; i < P.length; i += 4) if (Math.abs(P[i + 3]! - s) > 60 && Math.hypot(P[i]! - p.x, P[i + 2]! - p.z) < 34 && P[i + 1]! < p.y) d = Math.min(d, p.y - P[i + 1]!); return d; };
  /** ¿Hay `d` metros sin otro suelo a ese lado, entre s y s + l? */
  const libre = (s0: number, l: number, x: number, lado: number, d: number, y: number) => { for (let s = s0; s <= s0 + l; s += 8) for (const id of lv.bIndex[Math.max(0, Math.floor(s / 16))] ?? []) { const q = lv.blocks[id]!; if (q.s0 > s + 8 || q.s1 < s - 8 || q.y0 < y - 26 || q.y0 - q.th > y + 9) continue; if (lado > 0 ? q.x1 > x + 0.5 && q.x0 < x + d : q.x0 < x - 0.5 && q.x1 > x - d) return false; } return true; };
  const giro = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2);
  for (let s = 70; s < 560; s += 90) { // en la coronación, compuertas al borde del embalse, cada una con su pasarela hasta la calzada
    const b = lv.blocks.filter((q) => q.role === 'floor' && !q.motion && q.s0 <= s && q.s1 >= s).sort((a, c) => a.x0 - c.x0)[0]; if (!b) continue; const y = topAt(b, s);
    for (const [k, x, h2] of [['pre_compuerta', -20, -4], ['pre_pasarela', -9.2, 0]] as const) { const f = basis(s, b.x0 + x, y + h2); put(k, s, f.p, f.q.multiply(giro), 1); }
  }
  let turno = 0;
  for (const b of lv.blocks) {
    if (b.role !== 'floor' || b.motion || b.trigger || b.atajo || b.s1 - b.s0 < 36) continue; const W = b.x1 - b.x0;
    for (let s = b.s0 + 18; s < b.s1 - 14; s += 64) { const y = topAt(b, s), f = basis(s, (b.x0 + b.x1) / 2, y - 3.4), a = aire(f.p, s); if (a < 30 || s < 560) continue; A.set(0, 0, 1).applyQuaternion(f.q).setY(0).normalize(); const q = new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(A.x, A.z)), e = Math.min(1.25, Math.max(0.55, W / 16)), alto = a < 600 ? (a - 12) / 60 : 4.2; put('pre_pila', s, f.p, q, h.set(e, alto, e).clone()); } // la pila llega hasta la vuelta de abajo o se pierde en la bruma
    for (let s = b.s0 + 14; s < b.s1 - 14; s += 26 + r() * 22) for (const lado of [-1, 1]) {
      const x = lado < 0 ? b.x0 : b.x1, y = topAt(b, s), k = ['pre_guarda', 'pre_tubo', 'pre_losa', 'pre_senal', 'pre_caseta', 'pre_tubo', 'pre_senal'][turno++ % 7]!; if (r() < 0.25 || !libre(s - 9, 18, x, lado, 15, y)) continue;
      const f = basis(s, x + lado * (k === 'pre_senal' ? 2.6 : 1.1), y + (k === 'pre_tubo' ? -2.6 : k === 'pre_caseta' ? -1.6 : 0)); if (k !== 'pre_senal' && lado < 0) f.q.multiply(new THREE.Quaternion().setFromAxisAngle(Y, Math.PI)); put(k, s, f.p, f.q, k === 'pre_tubo' ? 1.15 : 1);
    }
  }
}
