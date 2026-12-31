// Modelos empaquetados (.glbz: GLB con meshopt, en gzip; los hace tools/empaqueta.mjs).
import * as THREE from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function glb(nombre: string): Promise<GLTF> {
  const r = await fetch(`${import.meta.env.BASE_URL}models/${nombre}.glbz`); if (!r.ok) throw new Error(`${r.status} ${nombre}.glbz`);
  const g = await L.parseAsync(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), '');
  // las normales llegan en enteros: aquí vuelven a ser Float32 sueltas, como espera todo lo de después
  g.scene.traverse((o: any) => { const n = o.geometry?.attributes.normal; if (!n || n.array instanceof Float32Array) return; const f = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i), k = 1 / (Math.hypot(x, y, z) || 1); f[i * 3] = x * k; f[i * 3 + 1] = y * k; f[i * 3 + 2] = z * k; } o.geometry.setAttribute('normal', new THREE.BufferAttribute(f, 3)); });
  // y el color, que viaja en 8 bits, a los 16 de siempre
  g.scene.traverse((o: any) => { const c = o.geometry?.attributes.color; if (!c || !(c.array instanceof Uint8Array)) return; const f = new Uint16Array(c.count * 4), t = c.array as Uint8Array, p = c.isInterleavedBufferAttribute ? c.data.stride : c.itemSize, d = c.isInterleavedBufferAttribute ? c.offset : 0; for (let i = 0; i < c.count; i++) for (let k = 0; k < 4; k++) f[i * 4 + k] = t[i * p + d + k]! * 257; o.geometry.setAttribute('color', new THREE.BufferAttribute(f, 4, true)); });
  // las coordenadas del atlas, de 16 bits a sueltas
  g.scene.traverse((o: any) => { const u = o.geometry?.attributes.uv; if (!u || u.array instanceof Float32Array) return; const f = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) { f[i * 2] = u.getX(i); f[i * 2 + 1] = u.getY(i); } o.geometry.setAttribute('uv', new THREE.BufferAttribute(f, 2)); });
  return g;
}
