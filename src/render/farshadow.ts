// Sombra de los gigantes: un mapa por nivel, hecho una sola vez al cargar desde el sol. Cubre toda la carrera, así que lo que está a un kilómetro también oscurece la pista.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from './shared.ts';
import { pasa } from '../fx/remate.ts';
import type { Curve } from '../track/curve.ts';
import type { Level } from '../sim/types.ts';
const { Fn, dot, float, fract, interleavedGradientNoise, ivec2, max, positionWorld, screenCoordinate, smoothstep, step, textureLoad, uniform, vec2, vec4, cos, sin, clamp, select } = TSL as any;
type V = any;
const W = 4096, H = 1024, LAYER = 7;
const uX = shared(new THREE.Vector4()), uY = shared(new THREE.Vector4()), uZ = shared(new THREE.Vector4()), uOn = shared(0), uTexel = shared(1.2);
const rt = new THREE.RenderTarget(W, H, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false }), T: V = textureLoad(rt.texture, ivec2(0, 0));

/** 1 donde llega el sol, 0 a la sombra de una pieza enorme, con penumbra ancha. */
export const farShadow = (): V => Fn(() => {
  const p = vec4(positionWorld, 1), q = vec2(dot(p, uX), dot(p, uY)).toVar(), z = dot(p, uZ).add(float(4).add(uTexel.mul(2))), a: V = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832), acc: V = float(0).toVar();
  for (let i = 0; i < 5; i++) { const r = Math.sqrt((i + 0.5) / 5) * 2.6, t = a.add(i * 2.4), c = q.add(vec2(cos(t), sin(t)).mul(r)); acc.addAssign(step(T.load ? T.load(ivec2(clamp(c, vec2(0), vec2(W - 1, H - 1)))).r : textureLoad(rt.texture, ivec2(clamp(c, vec2(0), vec2(W - 1, H - 1)))).r, z)); }
  const e = smoothstep(0, 24, q.x).mul(smoothstep(W, W - 24, q.x)).mul(smoothstep(0, 24, q.y)).mul(smoothstep(H, H - 24, q.y)).mul(uOn);
  return acc.div(5).oneMinus().mul(e).oneMinus().mul(pasa(positionWorld)); // y la del gran momento que te adelanta
})();
/** Lo mismo en un punto del mundo y sin grano, para calcularlo por vértice. */
export const farShadowAt = (w: V): V => { const p = vec4(w, 1), q = vec2(dot(p, uX), dot(p, uY)), z = dot(p, uZ).add(float(4).add(uTexel.mul(2))); let a: V = float(0); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) a = a.add(step(textureLoad(rt.texture, ivec2(clamp(q.add(vec2(x, y)), vec2(0), vec2(W - 1, H - 1)))).r, z)); return a.div(4).oneMinus().mul(uOn).oneMinus().mul(pasa(w)); };

const mat = new THREE.MeshBasicNodeMaterial(); mat.fog = false; mat.blending = THREE.NoBlending; mat.side = THREE.DoubleSide; mat.colorNode = vec4(dot(vec4(positionWorld, 1), uZ), 0, 0, 1);
/** Marca lo que proyecta sombra lejana. */
export const casts = (o: THREE.Object3D) => o.traverse((x) => x.layers.enable(LAYER));

export function bakeFar(r: THREE.WebGPURenderer, scene: THREE.Scene, lv: Level, cu: Curve, sun: THREE.Vector3) {
  const o = new Float64Array(12), P: THREE.Vector3[] = []; for (let s = -60; s < lv.length + 320; s += 40) { cu.at(s, 0, 0, o as any); P.push(new THREE.Vector3(o[0], o[1], o[2])); }
  const Z = sun.clone().normalize(), dir = P[P.length - 1]!.clone().sub(P[0]!), X = dir.addScaledVector(Z, -dir.dot(Z)).normalize(), Y = new THREE.Vector3().crossVectors(Z, X), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) [X, Y, Z].forEach((a, i) => { const d = p.dot(a); lo[i] = Math.min(lo[i]!, d); hi[i] = Math.max(hi[i]!, d); }); const w = hi[0]! - lo[0]! + 160, h = Math.max(hi[1]! - lo[1]! + 520, 640), cx = (lo[0]! + hi[0]!) / 2, cy = (lo[1]! + hi[1]!) / 2, cz = (lo[2]! + hi[2]!) / 2, far = hi[2]! - lo[2]! + 5200;
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, far); cam.position.set(0, 0, 0).addScaledVector(X, cx).addScaledVector(Y, cy).addScaledVector(Z, hi[2]! + 2600); cam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); cam.updateMatrixWorld(true); cam.layers.set(LAYER);
  uX.value.set(X.x, X.y, X.z, -cx + w / 2).multiplyScalar(W / w); uY.value.set(-Y.x, -Y.y, -Y.z, cy + h / 2).multiplyScalar(H / h); uZ.value.set(Z.x, Z.y, Z.z, -cz + (lv.world === 2 ? 6000 : 0)); /* el material recorta a cero lo negativo y media carrera salía a la sombra de nada; en los demás mundos no se toca */ uTexel.value = Math.max(w / W, h / H);
  const was = { bg: scene.background, bn: scene.backgroundNode, f: scene.fogNode, m: scene.overrideMaterial, t: r.getRenderTarget(), sh: r.shadowMap.enabled, cc: r.getClearColor(new THREE.Color() as any).clone(), ca: r.getClearAlpha() }, back: (() => void)[] = [];
  scene.traverse((q) => { if (!q.visible && q.layers.isEnabled(LAYER)) { q.visible = true; back.push(() => { q.visible = false; }); } });
  scene.background = null; scene.backgroundNode = null; scene.fogNode = null; scene.overrideMaterial = mat; r.shadowMap.enabled = false; r.setClearColor(new THREE.Color(-1e6, 0, 0), 1); r.setRenderTarget(rt); r.render(scene, cam);
  r.setRenderTarget(was.t); r.setClearColor(was.cc, was.ca); r.shadowMap.enabled = was.sh; scene.overrideMaterial = was.m; scene.background = was.bg; scene.backgroundNode = was.bn; scene.fogNode = was.f; for (const b of back) b(); uOn.value = 1;
}
void fract; void max; void select;
