// La nave pisando agua: dos cortinas que se abren desde la quilla y gotas gordas que caen detrás. Bajas y hacia fuera, para no tapar la calzada.
import * as THREE from 'three/webgpu';
import type { Particles } from './particles.ts';
type P3 = THREE.Vector3;
const BRUMA = new THREE.Color(0.5, 0.68, 0.68), GOTA = new THREE.Color(1.15, 1.5, 1.5);
export function salpica(P: Particles, v: number, dt: number, at: (x: number, z: number, y?: number) => P3, run: P3, U: P3, R: P3) {
  const k = Math.min(1, v / 60); if (k < 0.15) return; for (const d of [-1, 1]) {
    P.emit({ p: at(d * 1.1, -0.4), n: 1300 * dt * k, v: run.clone().multiplyScalar(0.55).addScaledVector(R, d * 13 * k).addScaledVector(U, 5.5 * k), vel: 3.4, spread: 0.6, color: BRUMA, alpha: 0.3, size: 0.6, life: 0.5, grav: 16, drag: 1.6 });
    P.emit({ p: at(d * 1.2, -0.2), n: 1700 * dt * k, v: run.clone().multiplyScalar(0.7).addScaledVector(R, d * 15 * k).addScaledVector(U, 8 * k), vel: 6, spread: 0.5, color: GOTA, size: 0.06, life: 0.6, grav: 30, drag: 0.4, stretch: 0.03 });
  }
}
