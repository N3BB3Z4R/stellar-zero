// El dibujo de lo que hierve: nieve en polvo, arena, ceniza, vapor, humo y tierra. Bollos dentro de bollos, como una coliflor; se calcula una vez y se repite a varias escalas.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { texture, vec2 } = TSL as any;
type V = any;
let dibujo: THREE.DataTexture | null = null;
/** La textura sale en blanco y se rellena cuando el otro hilo acaba (medio segundo): lo que hierve aparece siempre a cientos de metros de la salida. */
function textura() {
  if (dibujo) return dibujo; const N = 512, D = new Uint8Array(N * N * 4); for (let i = 0; i < D.length; i += 4) { D[i] = D[i + 1] = 128; D[i + 2] = 170; D[i + 3] = 100; }
  const t = (dibujo = new THREE.DataTexture(D, N, N, THREE.RGBAFormat, THREE.UnsignedByteType)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  const pon = (d: Uint8Array) => { D.set(d); t.needsUpdate = true; }, aqui = () => void import('./dibujo-calculo.ts').then((m) => pon(m.dibujaNube(N)));
  try { const w = new Worker(new URL('./dibujo-obrero.ts', import.meta.url), { type: 'module' }); w.onmessage = ({ data }: MessageEvent<Uint8Array>) => { pon(data); w.terminate(); }; w.onerror = () => { w.terminate(); aqui(); }; } catch { aqui(); }
  return t;
}
/** Lee el dibujo a `x`, `y` metros por repetición, corrido `dx`. */
export const borbota = (p: V, x: number, y: number, dx = 0): V => texture(textura(), p.div(vec2(x, y)).add(vec2(dx, dx * 0.37)));
/** Lo mismo desde un vértice, para abollar la malla. */
export const borbotaEn = (p: V, x: number, y: number, nivel = 3): V => (texture(textura(), p.div(vec2(x, y))) as V).level(nivel);
