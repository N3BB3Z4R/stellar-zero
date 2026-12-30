import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { hielo, normalHielo, type Hielo } from './hielo.ts';
import { uFogCol, uFogSun, uSun } from './environment.ts';
import { cielo } from './materials.ts';
const { abs, cameraProjectionMatrix, cameraWorldMatrix, clamp, dot, exp, float, max, mix, normalGeometry, normalView, normalWorld, normalize, positionGeometry, positionView, positionViewDirection, positionWorld, pow, refract, screenUV, sin, smoothstep, step, vec2, vec3, vec4 } = TSL as any;
type V = any;

/** A qué lienzo se mira: el de la imagen, que pone `Pipeline`. En las demás pasadas (normales, sombras, retrovisor) no se copia nada. */
export const tras: { destino: THREE.RenderTarget | null } = { destino: null };
const foto = new THREE.FramebufferTexture(1, 1); foto.type = THREE.HalfFloatType; foto.minFilter = foto.magFilter = THREE.LinearFilter; foto.generateMipmaps = false;
const UNA = {}, tam = new THREE.Vector2();
/** Lo que ya hay pintado detrás. Una sola copia por fotograma para todos los bloques: por eso no se usa `viewportSharedTexture`, que copia una vez por cada nodo y también en la pasada de normales. */
class Detras extends (THREE as any).TextureNode {
  static get type() { return 'DetrasNode'; }
  constructor(v = foto, u: V = null, l: V = null, b: V = null) { super(v, u, l, b); (this as any).updateBeforeType = 'render'; }
  updateReference() { return UNA; }
  updateBefore(f: any) {
    const r = f.renderer; if (r._precompilationState) return false; const d = r.getRenderTarget(); if (tras.destino ? d !== tras.destino : d && (d.textures.length > 1 || d.texture.type !== THREE.HalfFloatType)) return false;
    if (d) tam.set(d.width, d.height); else r.getDrawingBufferSize(tam); const i = foto.image as any; if (i.width !== tam.x || i.height !== tam.y) { i.width = tam.x; i.height = tam.y; foto.needsUpdate = true; } r.copyFramebufferToTexture(foto); return true;
  }
}
let detras: V = null;

/** Hielo macizo que deja ver lo de detrás: carámbanos, témpanos, paredes de cueva. `grosor`, metros de hielo; `alta`, refracción de la imagen (Media en adelante); si no, sale del cielo. Quien lo use pone `mesh.renderOrder = 900`, para que lo de detrás ya esté pintado. */
export function bloqueHielo(o: { grosor?: number; alta?: boolean; escala?: number; nieve?: number; hielo?: Partial<Hielo> } = {}): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(); m.name = 'hielo macizo'; const g: V = positionGeometry, n: V = abs(normalGeometry).toVar(), ex = step(n.y, n.x).mul(step(n.z, n.x)), ey = step(n.x, n.y).mul(step(n.z, n.y)).mul(ex.oneMinus()), G = o.grosor ?? 2, k = o.escala ?? 3;
  const u: V = mix(mix(g.xy, g.xz, ey), g.zy, ex).mul(k).toVar(), I = hielo({ u, polvo: 0, hondo: G * k, escarcha: 0.5, rayas: 0.1, burbujas: 0.45, pasos: 5, ...o.hielo }), ondas = vec2(sin(u.x.mul(1.9).add(sin(u.y.mul(1.3)))), sin(u.y.mul(2.6).add(sin(u.x.mul(0.9)).mul(2)))).mul(0.13 * Math.min(1, G)), nor: V = normalHielo(I.nxy.add(ondas), u).toVar();
  const ab: V = vec3(0.9, 0.28, 0.12), ve: V = positionViewDirection, nv: V = max(dot(nor, ve), 0).toVar(), borde: V = pow(nv.oneMinus(), 3).toVar(), rumbo = (i: number): V => refract(ve.negate(), nor, float(1 / i));
  let fondo: V;
  if (o.alta ?? true) { // el rayo entra, cruza el grosor y se mira en qué punto de la imagen sale; cada color se dobla un poco distinto
    detras ??= new Detras(foto, screenUV); const sale = (i: number): V => { const q: V = cameraProjectionMatrix.mul(vec4(positionView.add(rumbo(i).mul(G * 0.8)), 1)); return clamp(q.xy.div(max(q.w, 0.01)).mul(vec2(0.5, -0.5)).add(0.5), 0.002, 0.998); };
    fondo = vec3(detras.sample(sale(1.28)).r, detras.sample(sale(1.31)).g, detras.sample(sale(1.35)).b).clamp(0, 12);
  } else { const d: V = normalize(cameraWorldMatrix.mul(vec4(rumbo(1.31), 0)).xyz).toVar(); fondo = cielo(d).mul(smoothstep(-0.5, 0.15, d.y).mul(0.75).add(0.2)); }
  // el corazón lechoso: aire atrapado en vetas inclinadas, más cerca del pie
  const p: V = g.mul(1.7 / Math.max(0.3, G * 0.5)).toVar(), veta: V = sin(p.y.mul(2.1).add(p.x.mul(0.9)).add(sin(p.z.mul(1.7).add(p.y)).mul(1.1)).add(sin(p.x.mul(3.1).sub(p.y.mul(1.3))).mul(0.5))).mul(0.5).add(0.5), leche: V = smoothstep(0.45, 1, veta).mul(0.55).mul(Math.min(1, G)).mul(nv.mul(0.6).add(0.4)).toVar();
  const nieve: V = smoothstep(0.55, 0.8, normalWorld.y.add(I.claro.mul(0.3))).mul(o.nieve ?? 1).toVar(), libre: V = nieve.oneMinus();
  const contra: V = pow(max(dot(normalize(positionWorld.sub(TSL.cameraPosition as any)), uSun), 0), 5).mul(0.9).add(0.12); // el sol por detrás lo enciende de azul
  m.colorNode = mix(mix(I.col.mul(mix(float(1), float(0.4), I.pasa)), vec3(0.5, 0.68, 0.76), leche.mul(0.7)), vec3(0.86, 0.91, 0.97), nieve); m.roughnessNode = clamp(mix(I.rough.mul(0.8).add(0.04), float(0.8), nieve), 0.05, 1); m.metalnessNode = float(0); m.normalNode = nor;
  m.emissiveNode = fondo.mul(exp(ab.mul(-G * 0.5))).mul(I.pasa).mul(leche.oneMinus()).mul(borde.mul(0.8).oneMinus()).mul(0.85).add(uFogSun.mul(contra).add(uFogCol.mul(0.25)).mul(exp(ab.mul(-G * 0.6))).mul(I.em.add(0.02).add(leche.mul(0.3)))).mul(libre).add(cielo(normalize(cameraWorldMatrix.mul(vec4(ve.negate().add(nor.mul(nv.mul(2))), 0)).xyz)).mul(borde).mul(0.55).mul(libre));
  return m;
}
