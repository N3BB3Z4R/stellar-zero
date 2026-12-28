// La Rueda: un monociclo de siete metros que corre por el canto de la pista. Dos piezas hechas en código: el aro, que gira, y la cuna del piloto, que no.
import * as THREE from 'three/webgpu';
import type { Assets } from '../render/assets.ts';
import { pintura } from './banda.ts';
/** Radio del aro, en metros del modelo (luego lo agranda BIG). */
export const RADIO = 2.95;

export function piezasRueda(a: Assets) {
  if (a.get('raider_rueda')) return; const G = THREE, H = Math.PI / 2, P: [THREE.BufferGeometry, string][] = [], C: [THREE.BufferGeometry, string][] = [], y = RADIO;
  const toro = (r: number, t: number, n = 44, m = 8) => new G.TorusGeometry(r, t, m, n).rotateY(H), gira = (g: THREE.BufferGeometry, k: number) => g.rotateX(k), caja = (w: number, h: number, d: number, x = 0, yy = 0, z = 0) => new G.BoxGeometry(w, h, d).translate(x, yy, z);
  // aro: cubierta, llantas, tacos, púas y tres faroles que dibujan el giro
  P.push([toro(2.62, 0.3, 48, 9), 'rubber'], [toro(2.3, 0.1).translate(0.3, 0, 0), 'metal_painted'], [toro(2.3, 0.1).translate(-0.3, 0, 0), 'metal_painted']);
  for (let i = 0; i < 22; i++) { const k = (i / 22) * 6.2832; P.push([gira(caja(0.86, 0.13, 0.36, 0, 2.9), k), i % 2 ? 'rust' : 'metal_plate']); if (i % 2) for (const d of [-1, 1]) P.push([gira(new G.ConeGeometry(0.085, 0.5, 6).rotateZ(-d * 1.15).translate(d * 0.55, 2.78, 0), k), 'steel']); }
  for (let i = 0; i < 6; i++) { const k = (i / 6) * 6.2832; for (const d of [-1, 1]) P.push([gira(new G.SphereGeometry(0.15, 8, 6).translate(d * 0.36, 2.45, 0), k), i % 2 ? 'glow2' : 'glow']); P.push([gira(caja(0.62, 0.34, 0.1, 0, 2.38), k), 'brass']); }
  a.make('raider_rueda_aro', P);
  // cuna: carriles, asiento, motor en V con escapes, faros, blindaje con la pintura de la banda y cuernos
  for (const d of [-1, 1]) {
    C.push([toro(2.06, 0.075, 36, 7).translate(d * 0.42, y, 0), 'steel'], [caja(0.07, 1.5, 2.3, d * 0.56, y - 1.05, 0.1), 'metal_painted'], [caja(0.09, 0.5, 1.5, d * 0.58, y - 0.2, 0.75), 'rust'], [new G.CylinderGeometry(0.13, 0.17, 1.5, 9).rotateX(1.95).translate(d * 0.34, y - 0.62, 1.35), 'brass'], [new G.CylinderGeometry(0.11, 0.11, 0.12, 9).rotateX(1.95).translate(d * 0.34, y - 0.33, 2.03), 'glow2']);
    C.push([new G.CylinderGeometry(0.2, 0.15, 0.3, 10).rotateX(H).translate(d * 0.3, y - 0.42, -1.55), 'metal_plate'], [new G.CylinderGeometry(0.16, 0.16, 0.05, 10).rotateX(H).translate(d * 0.3, y - 0.42, -1.72), 'glow'], [new G.ConeGeometry(0.09, 1.25, 7).rotateZ(-d * 0.75).rotateX(-0.5).translate(d * 0.72, y + 0.5, -1.25), 'steel'], [new G.CylinderGeometry(0.05, 0.05, 1.7, 6).rotateX(0.9).translate(d * 0.42, y + 1.25, 0.9), 'steel']);
    for (let i = 0; i < 4; i++) C.push([new G.ConeGeometry(0.07, 0.42, 6).rotateZ(-d * H).translate(d * 0.78, y - 0.55 - i * 0.3, -0.7 + i * 0.45), 'steel']);
  }
  C.push([caja(0.8, 0.5, 1.5, 0, y - 1.65, 0.15), 'metal_plate'], [caja(0.62, 0.12, 0.7, 0, y - 1.02, 0.1), 'fabric'], [caja(0.62, 0.75, 0.12, 0, y - 0.68, 0.5), 'fabric'], [new G.CylinderGeometry(0.3, 0.3, 0.72, 10).rotateZ(H).translate(0, y - 1.05, 1), 'steel'], [caja(0.66, 0.16, 0.16, 0, y - 0.5, -1.2), 'brass'], [new G.CylinderGeometry(0.03, 0.03, 2.1, 6).translate(0.3, y + 2.6, 0.9), 'steel'], [caja(0.03, 0.62, 1.15, 0.3, y + 3.25, 1.5), 'fabric']);
  for (const d of [-1, 1]) for (let i = 0; i < 3; i++) C.push([new G.CylinderGeometry(0.12, 0.12, 0.5, 8).rotateZ(d * 0.6).translate(d * 0.24, y - 0.72, 0.75 + i * 0.27), i === 1 ? 'brass' : 'steel']);
  a.make('raider_rueda', C); pintura(a, 'raider_rueda'); pintura(a, 'raider_rueda_aro');
}
