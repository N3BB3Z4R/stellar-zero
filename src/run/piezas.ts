// Las mejoras, atornilladas a la nave: se ven en el taller al pasar por la carta y luego en carrera. Una malla pequeña por mejora y un solo material.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chapa, tinta } from './armas.ts';
import { type Equipo, MODS, type ModId, nivel } from './mods.ts';
type G = THREE.BufferGeometry; const HP = Math.PI / 2, GRIS = 0x39464d, HUESO = 0xb4ab99, ROJO = 0x8e2a16, NEGRO = 0x161d21;
const caja = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), tubo = (r: number, l: number, x = 0, y = 0, z = 0, r2 = r) => new THREE.CylinderGeometry(r, r2, l, 14).rotateX(HP).translate(x, y, z), aro = (r: number, g: number, x = 0, y = 0, z = 0) => new THREE.TorusGeometry(r, g, 8, 30).translate(x, y, z), bola = (r: number, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 14, 10).translate(x, y, z), par = (f: (d: number) => G[]) => [...f(-1), ...f(1)];
/** Dónde va cada una: [x, z] sobre el casco (morro en -z) y si es doble, una a cada lado. La altura la da el propio casco. */
const SITIO: Record<ModId, { x: number; z: number; doble?: boolean; g: () => G[] }> = {
  enjambre: { x: 1.15, z: 0.9, doble: true, g: () => [tinta(caja(0.5, 0.34, 0.8, 0, 0.2), GRIS), tinta(caja(0.54, 0.05, 0.84, 0, 0.4), ROJO), ...[-0.12, 0.12].flatMap((x) => [0.12, 0.29].map((y) => tinta(tubo(0.065, 0.1, x, y, -0.4), 0x3f9fe0, 3)))] },
  lanza: { x: 0.62, z: -0.7, g: () => [tinta(tubo(0.09, 1.9, 0, 0.24, -0.5), HUESO), tinta(tubo(0.15, 0.7, 0, 0.24, 0.3), GRIS), ...[0, 0.2, 0.4].map((z) => tinta(aro(0.13, 0.03, 0, 0.24, -0.9 - z * 0.9), 0xff7a2a, 4)), tinta(bola(0.1, 0, 0.24, -1.46), 0xffa060, 8), tinta(caja(0.16, 0.22, 0.4, 0, 0.08, 0.2), NEGRO)] },
  arco: { x: 0, z: 1.5, g: () => [tinta(new THREE.CylinderGeometry(0.09, 0.2, 0.8, 12).translate(0, 0.4, 0), GRIS), ...[0.2, 0.36, 0.52, 0.68].map((y, i) => tinta(new THREE.TorusGeometry(0.24 - i * 0.03, 0.04, 8, 22).rotateX(HP).translate(0, y, 0), 0xb06a34)), tinta(bola(0.17, 0, 0.92), 0x9a8cff, 6)] },
  minas: { x: 0.62, z: 2.3, doble: true, g: () => [tinta(caja(0.4, 0.12, 0.62, 0, 0.06), NEGRO), tinta(new THREE.IcosahedronGeometry(0.24, 1).translate(0, 0.3, 0), 0x2b3a40), tinta(new THREE.TorusGeometry(0.25, 0.035, 6, 20).rotateX(HP).translate(0, 0.3, 0), 0x49ff9a, 5)] },
  drones: { x: -0.55, z: 1.7, g: () => [tinta(new THREE.CylinderGeometry(0.04, 0.06, 0.6, 8).translate(0, 0.3, 0), GRIS), tinta(new THREE.SphereGeometry(0.32, 18, 8, 0, Math.PI * 2, 0, 1).rotateX(2.3).translate(0, 0.72, 0.18), HUESO), tinta(bola(0.06, 0, 0.72, -0.1), 0x4fc8ff, 9)] },
  onda: { x: 0, z: 0.4, g: () => [tinta(new THREE.TorusGeometry(1.25, 0.07, 8, 48).rotateX(HP).translate(0, -0.72, 0), GRIS), tinta(new THREE.TorusGeometry(1.25, 0.035, 8, 48).rotateX(HP).translate(0, -0.79, 0), 0x57c4ff, 7), ...[0, 1, 2, 3].map((i) => tinta(caja(0.2, 0.16, 0.2, Math.cos(i * HP + 0.78) * 1.25, -0.7, Math.sin(i * HP + 0.78) * 1.25), ROJO))] },
  burbuja: { x: 1.9, z: 1.5, doble: true, g: () => [tinta(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 16).translate(0, 0.06, 0), GRIS), tinta(new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, HP).translate(0, 0.12, 0), 0x55dcff, 5)] },
  cable: { x: 0.5, z: 1.8, g: () => [tinta(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 16).rotateZ(HP).translate(0, 0.24, 0), 0xd0852c), ...par((d) => [tinta(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 16).rotateZ(HP).translate(d * 0.22, 0.24, 0), GRIS)]), tinta(new THREE.TorusGeometry(0.12, 0.035, 8, 16, 4.4).translate(0, 0.32, 0.38), HUESO), tinta(tubo(0.02, 0.4, 0, 0.36, 0.2), 0xffb060, 2)] },
  warp: { x: 0, z: 2.6, g: () => [tinta(aro(1.15, 0.09, 0, 0.1, 0), GRIS), tinta(aro(1.15, 0.045, 0, 0.1, -0.09), 0xffd34a, 6), ...[0, 1, 2, 3, 4, 5].map((i) => tinta(caja(0.2, 0.2, 0.28, Math.cos(i * 1.047 + 0.52) * 1.15, 0.1 + Math.sin(i * 1.047 + 0.52) * 1.15, 0), i % 2 ? HUESO : ROJO))] },
  salto: { x: 1.35, z: -0.1, doble: true, g: () => [tinta(new THREE.CylinderGeometry(0.15, 0.21, 0.3, 14).translate(0, 0.05, 0), GRIS), tinta(new THREE.TorusGeometry(0.17, 0.035, 8, 18).rotateX(HP).translate(0, 0.2, 0), 0xffd34a, 5), tinta(new THREE.ConeGeometry(0.09, 0.2, 12).translate(0, 0.26, 0), HUESO)] },
  turbina: { x: 0.85, z: 2, doble: true, g: () => [tinta(tubo(0.22, 1, 0, 0.26, 0, 0.17), HUESO), tinta(aro(0.2, 0.05, 0, 0.26, -0.5), ROJO), tinta(tubo(0.15, 0.05, 0, 0.26, 0.5), 0xffa33a, 7), tinta(caja(0.1, 0.16, 0.6, 0, 0.06), NEGRO)] },
  iman: { x: 0, z: -2.1, g: () => [tinta(new THREE.TorusGeometry(0.24, 0.08, 10, 20, Math.PI).rotateX(HP).translate(0, 0.14, 0), ROJO), ...par((d) => [tinta(tubo(0.08, 0.2, d * 0.24, 0.14, -0.1), 0xe8eef0, 1.6)])] },
};

export class Piezas {
  g = new THREE.Group(); private m = new Map<ModId, THREE.Mesh>(); private mt = chapa(0.12); private hecho = false;
  /** Se atornillan una vez, con la nave ya cargada: un rayo desde arriba busca dónde está el casco. */
  monta(rig: THREE.Object3D, modelo: THREE.Object3D) {
    if (!this.hecho) { this.hecho = true; const rc = new THREE.Raycaster(), inv = new THREE.Matrix4(); rig.updateMatrixWorld(true); inv.copy(rig.matrixWorld).invert(); const alto = (x: number, z: number) => { const o = new THREE.Vector3(x, 6, z).applyMatrix4(rig.matrixWorld), d = new THREE.Vector3(0, -1, 0).transformDirection(rig.matrixWorld); rc.set(o, d); const h = rc.intersectObject(modelo, true)[0]; return h ? h.point.clone().applyMatrix4(inv).y : 0.3; };
      for (const id of MODS) { const S = SITIO[id], y = id === 'onda' || id === 'warp' ? 0.35 : Math.min(1.1, alto(S.x, S.z)) - 0.03, e = id === 'arco' ? 0.62 : id === 'onda' || id === 'warp' ? 1 : 0.8, a = S.g().map((q) => q.scale(e, e, e).translate(S.x, 0, S.z)), b = S.doble ? S.g().map((q) => q.scale(e, e, e).translate(-S.x, 0, S.z)) : [], y2 = S.doble ? Math.min(1.1, alto(-S.x, S.z)) - 0.03 : y; a.forEach((q) => q.translate(0, y, 0)); b.forEach((q) => q.translate(0, y2, 0)); const o = new THREE.Mesh(mergeGeometries([...a, ...b])!, this.mt); o.name = 'pieza'; o.castShadow = false; o.visible = false; o.userData.p = new THREE.Vector3(S.x, y + 0.25, S.z); this.g.add(o); this.m.set(id, o); } }
    rig.add(this.g);
  }
  /** Lo que se lleva puesto y, en el taller, la pieza de la carta que se mira. */
  pon(e: Equipo, mira: ModId | null = null) { for (const [id, o] of this.m) o.visible = nivel(e, id) > 0 || id === mira; }
  sitio(id: ModId): THREE.Vector3 { return this.m.get(id)!.userData.p; }
  dispose() { this.g.removeFromParent(); for (const o of this.m.values()) o.geometry.dispose(); this.mt.dispose(); }
}
