// El atlas de la nave (lo pinta tools/nave_pinta.py): dos texturas. Color y metal; normal, sombra de rincones y rugosidad. 2048 en carrera, 1024 en Móvil y 4096 solo mientras dura el modo foto.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bytes } from './hilo.ts'; import { MOVIL } from './movil.ts';
const { clamp, cross, dFdx, dFdy, dot, max, normalView, normalize, positionView, texture } = TSL as any;
type V = any; type Par = [THREE.DataTexture, THREE.DataTexture];

async function par(lado: number): Promise<Par> {
  const [c, n, m] = await Promise.all(['c', 'n', 'm'].map((k) => bytes(`${import.meta.env.BASE_URL}tex/nave${lado / 1024}_${k}.webp`, lado))) as [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray];
  for (let i = 0; i < c.length; i += 4) { c[i + 3] = m[i + 2]!; n[i + 2] = m[i]!; n[i + 3] = m[i + 1]!; }
  return [c, n].map((d, i) => { const t = new THREE.DataTexture(new Uint8Array(d.buffer as ArrayBuffer), lado, lado, THREE.RGBAFormat); t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = MOVIL ? 2 : 8; t.needsUpdate = true; return t; }) as Par;
}
export class Atlas {
  private base!: Par; private fino: Par | null = null; private quiere = false; private tc: V; private td: V;
  async load() { this.base = await par(MOVIL ? 1024 : 2048); this.tc = texture(this.base[0]); this.td = texture(this.base[1]); }
  private pon([c, d]: Par) { this.tc.value = c; this.td.value = d; }
  /** El detalle de foto se baja al abrir el modo foto y se suelta al salir. Si no llega, se queda el de carrera. */
  async foto(si: boolean) {
    this.quiere = si; if (MOVIL) return;
    if (!si) { const f = this.fino; this.fino = null; if (f) { this.pon(this.base); for (const t of f) t.dispose(); } return; }
    try { const f = await par(4096); if (!this.quiere || this.fino) { for (const t of f) t.dispose(); return; } this.fino = f; this.pon(f); } catch { /* sin detalle fino */ }
  }
  /** Lo que hay pintado en `u`: color, metal, sombra, rugosidad y la normal en espacio de vista. */
  lee(u: V, si: V): { c: V; m: V; ao: V; r: V; n: V } {
    const a: V = this.tc.sample(u).toVar(), d: V = this.td.sample(u).toVar(), t: V = d.xy.mul(2).sub(1).mul(si).toVar(), N0: V = normalize(normalView).toVar(), p0 = dFdx(positionView), p1 = dFdy(positionView), u0: V = dFdx(u).toVar(), u1: V = dFdy(u).toVar(), q1: V = cross(p1, N0).toVar(), q0: V = cross(N0, p0).toVar();
    const T: V = q1.mul(u0.x).add(q0.mul(u1.x)).toVar(), B: V = q1.mul(u0.y).add(q0.mul(u1.y)).toVar(), k = max(dot(T, T), dot(B, B)).max(1e-20).inverseSqrt(), z = clamp(dot(t, t).oneMinus(), 0.04, 1).sqrt();
    return { c: a.rgb, m: a.a, ao: d.z, r: d.w, n: normalize(T.mul(t.x).add(B.mul(t.y)).mul(k).add(N0.mul(z))) };
  }
}
