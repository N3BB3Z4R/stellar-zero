// La nave pisando agua: dos cortinas que se abren desde la quilla y gotas gordas que caen detrás. Bajas y hacia fuera, para no tapar la calzada.
import * as THREE from 'three/webgpu';
import type { Particles } from './particles.ts';
type P3 = THREE.Vector3;
const BRUMA = new THREE.Color(0.5, 0.68, 0.68), GOTA = new THREE.Color(1.15, 1.5, 1.5);
/** Cae al agua de golpe: una columna que sube, la corona que se abre y la bruma que se queda. */
export function chapuzon(P: Particles, p: P3, U: P3, run: P3) {
  const v = run.clone().multiplyScalar(0.12);
  P.emit({ p: p.clone(), n: 900, v: v.clone().addScaledVector(U, 24), vel: 7, spread: 1.4, color: GOTA, size: 0.12, life: 1.3, grav: 30, drag: 0.35, stretch: 0.03 });
  P.emit({ p: p.clone(), n: 1100, v: v.clone().addScaledVector(U, 10), vel: 15, spread: 2.2, color: GOTA, size: 0.08, life: 1, grav: 28, drag: 0.5, stretch: 0.03 });
  P.emit({ p: p.clone().addScaledVector(U, 1), n: 260, v: v.clone().addScaledVector(U, 9), vel: 6, spread: 2.4, color: BRUMA, alpha: 0.35, size: 1.8, life: 1.2, grav: 7, drag: 1.4 });
}
export function salpica(P: Particles, v: number, dt: number, at: (x: number, z: number, y?: number) => P3, run: P3, U: P3, R: P3) {
  const k = Math.min(1, v / 60); if (k < 0.15) return; for (const d of [-1, 1]) {
    P.emit({ p: at(d * 1.1, -0.4), n: 1300 * dt * k, v: run.clone().multiplyScalar(0.55).addScaledVector(R, d * 13 * k).addScaledVector(U, 5.5 * k), vel: 3.4, spread: 0.6, color: BRUMA, alpha: 0.3, size: 0.6, life: 0.5, grav: 16, drag: 1.6 });
    P.emit({ p: at(d * 1.2, -0.2), n: 1700 * dt * k, v: run.clone().multiplyScalar(0.7).addScaledVector(R, d * 15 * k).addScaledVector(U, 8 * k), vel: 6, spread: 0.5, color: GOTA, size: 0.06, life: 0.6, grav: 30, drag: 0.4, stretch: 0.03 });
  }
}
