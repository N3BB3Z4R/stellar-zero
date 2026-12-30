// Texturas y cielos se descomprimen en otros hilos: en el principal, cada una paraba el menú hasta 100 ms.
import * as THREE from 'three/webgpu';
interface Vuelta { id: number; data: any; width: number; height: number; e?: string }
/** Repite lo que falle un par de veces antes de darlo por perdido: un corte de red de un segundo no puede dejar sin nivel. */
export const insiste = async <T>(f: () => Promise<T>): Promise<T> => { for (let k = 0; ; k++) try { return await f(); } catch (e) { if (k > 1) throw e; await new Promise((r) => setTimeout(r, 400 + 800 * k)); } };
const H: Worker[] = [], P = new Map<number, [(v: Vuelta) => void, (e: Error) => void]>(); let id = 0, fin = 0;
const pide = (url: string, n = 0, gira = false) => insiste(() => manda(url, n, gira));
function manda(url: string, n: number, gira: boolean) {
  clearTimeout(fin); if (!H.length) for (let i = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)); i--; ) { const w = new Worker(new URL('./hilo-obrero.ts', import.meta.url), { type: 'module' }); H.push(w); w.onmessage = ({ data }: MessageEvent<Vuelta>) => { const p = P.get(data.id); if (!p) return; P.delete(data.id); if (data.e) p[1](new Error(data.e)); else p[0](data); if (!P.size) { clearTimeout(fin); fin = window.setTimeout(() => { for (const x of H.splice(0)) x.terminate(); }, 5000); } }; w.onerror = (e) => { if (!H.includes(w)) return; /* un hilo roto no contesta nunca más: fuera todos, y el siguiente encargo los crea de nuevo */ for (const x of H.splice(0)) x.terminate(); const Q = [...P.values()]; P.clear(); for (const p of Q) p[1](new Error(e.message || 'hilo de carga')); }; }
  return new Promise<Vuelta>((ok, no) => { P.set(++id, [ok, no]); H[id % H.length]!.postMessage({ id, url: new URL(url, location.href).href, n, gira }); });
}
/** Los bytes RGBA de una imagen cuadrada de n×n, del revés si `gira`. */
export const bytes = async (url: string, n: number, gira = false): Promise<Uint8ClampedArray> => (await pide(url, n, gira)).data;
/** Lo mismo que daba HDRLoader, desde un .cielo empaquetado. */
export async function cielo(url: string) { const { data, width, height } = await pide(url), t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = true; t.needsUpdate = true; return t; }
