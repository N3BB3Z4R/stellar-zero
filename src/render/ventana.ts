// La ventana: por dónde se lee en pantalla la pista que viene. Los enemigos que vuelan se apartan de ella, el humo y el fuego se aclaran al cruzarla
// y nada de ellos se queda entre la cámara y la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { shared, sharedArray } from './shared.ts';
const { dot, float, fract, length, max, positionView, screenSize, screenUV, smoothstep, step, vec2, bool } = TSL as any;
type V = any;
/** Metros por delante a los que se mira. */ const LEJOS = [55, 95, 145, 210, 285], PASO = 10;
/** En pantalla (−1 a 1): centro, media anchura y a qué distancia queda ese trozo de pista. */
const uVen = sharedArray(LEJOS.map(() => new THREE.Vector4(0, -9, 0.1, 1)), 'vec4'), /** La nave, igual. */ uNave = shared(new THREE.Vector4(0, -9, 0.2, 1));
/** Lo mismo en tangentes desde la cámara, para las cuentas de los que vuelan. */
const H = LEJOS.map(() => ({ x: 0, y: -9, r: 0.1, h: 0.05, z: 1 })), VI = new THREE.Matrix4(), T = new THREE.Vector3(), o = [0, 0, 0];
let n = 0, x0 = new Float32Array(0), x1 = x0, yy = x0, hu = new Uint8Array(0);

/** Al cargar un nivel: qué ancho y qué altura tiene el suelo cada diez metros; en los huecos vale el de después, que es donde se cae. */
export function preparaVentana(lv: Level) {
  n = Math.ceil(lv.length / PASO) + 1; x0 = new Float32Array(n).fill(NaN); x1 = new Float32Array(n); yy = new Float32Array(n); hu = new Uint8Array(n);
  for (const b of lv.blocks) if (b.role === 'floor') for (let i = Math.max(0, Math.ceil(b.s0 / PASO)); i < n && i * PASO <= b.s1; i++) {
    const y = b.y0 + ((b.y1 - b.y0) * (i * PASO - b.s0)) / Math.max(0.01, b.s1 - b.s0); if (Number.isNaN(x0[i]!)) { x0[i] = b.x0; x1[i] = b.x1; yy[i] = y; } else { x0[i] = Math.min(x0[i]!, b.x0); x1[i] = Math.max(x1[i]!, b.x1); yy[i] = Math.min(yy[i]!, y); }
  }
  for (let i = n - 1, a = -15, b = 15, y = 0; i >= 0; i--) if (Number.isNaN(x0[i]!)) { hu[i] = 1; x0[i] = a; x1[i] = b; yy[i] = y; } else { a = x0[i]!; b = x1[i]!; y = yy[i]!; }
}
/** Cada fotograma, con la cámara ya puesta. `on` falso: sin ventana (menú, repetición, foto). */
export function mueveVentana(cam: THREE.PerspectiveCamera, cu: Curve, s: number, nave: THREE.Vector3, dt: number, on: boolean) {
  VI.copy(cam.matrixWorld).invert(); const P = cam.projectionMatrix.elements, px = P[0]!, py = P[5]!, k = 1 - Math.exp(-9 * dt);
  LEJOS.forEach((d, j) => {
    const h = H[j]!, u = uVen.array[j] as THREE.Vector4, i = Math.min(n - 1, Math.max(0, Math.round((s + d) / PASO))); if (!on || !n) { u.y = h.y = -9; return; }
    cu.at(s + d, (x0[i]! + x1[i]!) / 2, yy[i]! + 0.6, o); T.set(o[0]!, o[1]!, o[2]!).applyMatrix4(VI); const z = Math.max(1, -T.z), sal = h.y < -8 ? 1 : k;
    h.z = z; h.x += (T.x / z - h.x) * sal; h.y += (T.y / z - h.y) * sal; h.r += (((x1[i]! - x0[i]!) / 2 + 1.5) / z - h.r) * sal; h.h = 0.02 + 2.4 / z; u.set(h.x * px, h.y * py, h.r * px, z);
  });
  mideCalzada(cu, s, nave, on); T.copy(nave).applyMatrix4(VI); const z = Math.max(1, -T.z); uNave.value.set((T.x / z) * px, (T.y / z) * py, on ? (3.4 / z) * px : 0, z);
}
/** La calzada de aquí a cien metros, cada doce: sitio, derecha, arriba y adelante (12 números) y hasta dónde llega el suelo a cada lado. */
const NT = 10, TR = Array.from({ length: NT }, () => ({ o: new Float64Array(12), a: -7, b: 7 })); let vale = false, naveS = new THREE.Vector3();
function mideCalzada(cu: Curve, s: number, nave: THREE.Vector3, on: boolean) {
  vale = on && n > 0; if (!vale) return; naveS.copy(nave);
  for (let j = 0; j < NT; j++) { const q = TR[j]!, z = Math.max(0, s - 10 + j * 12), i = Math.min(n - 1, Math.round(z / PASO)); cu.at(z, 0, yy[i]!, q.o as unknown as number[], true); q.a = x0[i]!; q.b = x1[i]!; }
}
/** Saca de la calzada lo que vaya a arder entre la cámara y los próximos cien metros: cambia `p` (el centro queda a 14 m del eje o más) y dice si estaba dentro. Lo de la propia nave y lo que pasa muy por encima no se toca. */
export function echaFuera(p: THREE.Vector3, r: number): boolean {
  if (!vale || p.distanceToSquared(naveS) < 9) return false; let m = 1e9, k = TR[0]!; for (const q of TR) { const o = q.o, d = (p.x - o[0]!) ** 2 + (p.y - o[1]!) ** 2 + (p.z - o[2]!) ** 2; if (d < m) { m = d; k = q; } }
  const o = k.o, dx = p.x - o[0]!, dy = p.y - o[1]!, dz = p.z - o[2]!, a = dx * o[9]! + dy * o[10]! + dz * o[11]!, x = dx * o[3]! + dy * o[4]! + dz * o[5]!, y = dx * o[6]! + dy * o[7]! + dz * o[8]!; if (Math.abs(a) > 9 || y > 12 + r * 0.6 || y < -14 - r) return false;
  const l = x < 0 ? -1 : 1, tope = Math.min(22, Math.max(14, (l < 0 ? -k.a : k.b) + r * 0.55)), f = tope - Math.abs(x); if (f <= 0) return false; p.x += o[3]! * l * f; p.y += o[4]! * l * f; p.z += o[5]! * l * f; return true;
}
/** ¿Toca aterrizar? Hay un hueco en los próximos setenta metros. */
export const hayHueco = (s: number) => { if (vale) for (let i = Math.max(0, Math.floor(s / PASO)), k = 0; k < 8 && i < n; k++, i++) if (hu[i]) return true; return false; };
/** Metros, hacia la derecha `R`, que le faltan a lo que está en `p` para no estorbar la caída. */
export const paraFuera = (p: THREE.Vector3, r: number, R: THREE.Vector3) => (echaFuera(PF.copy(p), r) ? PF.sub(p).dot(R) : 0); const PF = new THREE.Vector3();
/** ¿Pisa en pantalla la pista que viene una tarjeta de radio `r` puesta en `p`? */
export function pisaVentana(p: THREE.Vector3, r: number): boolean {
  if (!vale) return false; T.copy(p).applyMatrix4(VI); const z = -T.z; if (z < 3) return true; const ax = T.x / z, ay = T.y / z, e = (r * 0.7) / z; for (const h of H) if (h.y > -8 && h.z > z && Math.abs(ay - h.y) < h.h + e && Math.abs(ax - h.x) < h.r + e) return true; return false;
}
/** Cuántos metros tiene que correrse hacia `lado` algo de medio tamaño `hw`×`hh` para no tapar la pista que viene. */
export function aparta(p: number[], hw: number, hh: number, lado: number): number {
  T.set(p[0]!, p[1]!, p[2]!).applyMatrix4(VI); const z = -T.z; if (z < 6) return 0; let m = 0; const ax = T.x / z, ay = T.y / z;
  for (const h of H) { if (h.y < -8 || h.z < z + 14 || Math.abs(ay - h.y) > h.h + hh / z) continue; m = Math.max(m, ((h.x - ax) * lado + h.r + hw / z) * z); }
  return m;
}
const ndc: V = vec2(screenUV.x.mul(2).sub(1), screenUV.y.mul(2).sub(1).negate());
/** Para humo y fuego: 0, no estorba; 1, está justo delante de la pista que viene. `vz`, la profundidad de vista (negativa). */
export const enVentana = (vz: V): V => { let k: V = float(0); LEJOS.forEach((_, j) => { const w: V = uVen.element(j), q: V = ndc.sub(w.xy).div(vec2(w.z.mul(1.15).add(0.03), w.z.mul(0.55).add(0.07))); k = max(k, smoothstep(1.7, 0.6, length(q)).mul(step(vz.negate(), w.w))); }); return k; };
/** Para los enemigos: se deshacen a menos de siete metros de la cámara y en el cono que va de ella a la nave. */
export function despejaNave(mat: THREE.MeshStandardNodeMaterial) {
  const z: V = positionView.z.negate(), q: V = ndc.sub(uNave.xy).div(vec2(uNave.z.add(0.001), uNave.z.mul(1.1).add(0.001))), cono = smoothstep(1.25, 0.7, length(q)).mul(step(z, uNave.w.add(1.5))), queda = smoothstep(3.2, 7, z).mul(cono.mul(0.92).oneMinus());
  const g: V = fract(fract(dot(screenUV.mul(screenSize).floor(), vec2(0.06711056, 0.00583715))).mul(52.9829189)); (mat as V).maskNode = queda.greaterThan(g); (mat as V).maskShadowNode = bool(true);
}
