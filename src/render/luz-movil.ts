// Luz de la calidad «Móvil», pensada para gastar lo mínimo en cada punto: todo en ejes del mundo, sol con brillo barato (GGX aproximado, el de los juegos de teléfono) y ambiente de un cubo de 64 con sus mipmaps.
// Las bombillas (hasta diez en la escena, a cien operaciones cada una por punto) se suman por vértice, y solo las cuatro que más alumbran donde está la cámara.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { shared, sharedArray } from './shared.ts';
const { Fn, abs, step, cameraPosition, cubeTexture, diffuseColor, diffuseContribution, dot, exp2, equirectUV, faceDirection, float, inverseSqrt, lightShadowMatrix, materialMetalness, materialRoughness, max, metalness, min, mix, normalWorld, normalWorldGeometry, normalize, positionWorld, positionWorldDirection, roughness, smoothstep, texture, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
/** Cuánto ambiente hay ahora: lo que en las demás calidades es `scene.environmentIntensity`. */
export const uAmb = shared(1);
const TOPE = 12;
const LADO = 64, cubo = new THREE.CubeRenderTarget(LADO, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), C: V = cubeTexture(cubo.texture, vec3(0, 1, 0)); /* con dirección puesta: sin ella three prepara la suya y gasta uno de los 16 huecos entre vértice y punto */
let de: THREE.Texture | null = null, giro = 9; const uL0 = shared(new THREE.Vector4()), uL1 = shared(new THREE.Vector4()), uL2 = shared(new THREE.Vector4());
/** Luz de ambiente que recibe una cara según hacia dónde mira: la media del cielo y su lado claro (tres productos, sin leer nada). */
const difusa = (N: V): V => { const n: V = vec4(N, 1); return max(vec3(dot(uL0, n), dot(uL1, n), dot(uL2, n)), 0).mul(uAmb); };
function mide(t: THREE.Texture, c: number, s: number) {
  const { data: D, width: W, height: H } = t.image as { data: Uint16Array; width: number; height: number }, F = new Float32Array(65536), A = new Float64Array(12); for (let i = 0; i < 65536; i++) { const v = THREE.DataUtils.fromHalfFloat(i); F[i] = Number.isFinite(v) ? v : 0; } let P = 0; const co = new Float32Array(W), si = new Float32Array(W); for (let x = 0; x < W; x++) { const a = ((x + 0.5) / W - 0.5) * 2 * Math.PI, X = Math.cos(a), Z = Math.sin(a); co[x] = X * c - Z * s; si[x] = Z * c + X * s; }
  for (let y = 0; y < H; y += 2) { const la = (0.5 - (y + 0.5) / H) * Math.PI, sy = Math.sin(la), w = Math.cos(la); for (let x = (y >> 1) & 1; x < W; x += 2) { const i = (y * W + x) * 4; P += w; for (let k = 0; k < 3; k++) { const v = F[D[i + k]!]! * w; A[k * 4]! += v * co[x]! * w; A[k * 4 + 1]! += v * sy; A[k * 4 + 2]! += v * si[x]! * w; A[k * 4 + 3]! += v; } } }
  [uL0, uL1, uL2].forEach((u: V, k) => u.value.set((A[k * 4]! * 2) / P, (A[k * 4 + 1]! * 2) / P, (A[k * 4 + 2]! * 2) / P, A[k * 4 + 3]! / P));
}
/** Pasa el cielo del mundo al cubo, ya girado: así leerlo no cuesta más que la lectura. Una vez por mundo. `rot` es el mismo giro que lleva el cielo de fondo. */
export function ambiente(r: THREE.WebGPURenderer, cielo: THREE.Texture | undefined, rot: number) {
  if (!cielo || (cielo === de && rot === giro)) return; de = cielo; giro = rot; const c = Math.cos(rot), s = Math.sin(rot); mide(cielo, c, s); const d: V = positionWorldDirection, m = new THREE.NodeMaterial() as V;
  const k: V = texture(cielo, equirectUV(vec3(d.x.mul(c).add(d.z.mul(s)), d.y, d.z.mul(c).sub(d.x.mul(s))))).level(0).rgb.toVar();
  m.fragmentNode = vec4(k.mul(min(float(TOPE).div(max(max(k.r, k.g), max(k.b, 1e-3))), 1)), 1); /* el sol y las lámparas del cielo ya alumbran por su lado: a todo su brillo, en 64 puntos por cara salían como motas blancas en el metal (torres de 2-2) */ m.side = THREE.BackSide; m.blending = THREE.NoBlending;
  const q = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), m), e = new THREE.Scene(); e.add(q); new THREE.CubeCamera(1, 10, cubo).update(r as any, e); q.geometry.dispose(); m.dispose();
}
export const lee = (d: V, nivel: V): V => C.sample(d).level(nivel).rgb.mul(uAmb);

/** Del punto a la cámara. */
export const haciaOjo: V = (() => { const v: V = cameraPosition.sub(positionWorld); return v.mul(inverseSqrt(dot(v, v))); })(); // escrito igual que en la niebla: el compilador lo calcula una sola vez
/** Normal de la malla en el mundo. */
export const nMalla: V = Fn((b: V) => { const m = b.material; if (m.flatShading) return normalWorld; const n: V = normalWorldGeometry; return m.side === THREE.DoubleSide ? n.mul(faceDirection) : m.side === THREE.BackSide ? n.negate() : n; })();
/** La normal para cuentas por vértice. Un material facetado la saca de derivadas, que en el vértice no hay: ahí vale la vertical. */
const nVert: V = Fn((b: V) => (b.material.flatShading ? vec3(0, 1, 0) : normalWorldGeometry))();
/** La normal que le toca a un material: `mundo` es la misma que pide `normalNode`, pero sin pasarla a ejes de cámara para volver a traerla. */
export const normalDe = (m: V): V => (m.normalNode ? m.normalNode.mundo ?? normalWorld : nMalla);

const uSolD = shared(new THREE.Vector3(0, 1, 0)), LOC = 4;
const lp = Array.from({ length: LOC }, () => new THREE.Vector4(0, -9999, 0, 0)), lc = Array.from({ length: LOC }, () => new THREE.Vector4()), ld = Array.from({ length: LOC }, () => new THREE.Vector4(0, 1, 0, 1)), uL: V = sharedArray([...lp, ...lc, ...ld], 'vec4'); // sitio, color y rumbo en una sola lista: con tres, el convoy pasaba de las doce que caben por vértice
/** Lo que dan las bombillas en un vértice. */
const bombillas: V = varying(Fn(() => {
  const s: V = vec3(0).toVar(), n: V = nVert;
  for (let i = 0; i < LOC; i++) { const p: V = uL.element(i), c: V = uL.element(LOC + i), d: V = uL.element(2 * LOC + i), v: V = p.xyz.sub(positionWorld).toVar(), d2: V = max(dot(v, v), 0.1).toVar(), L: V = v.mul(inverseSqrt(d2)).toVar(), x: V = d2.mul(p.w).toVar(), k: V = x.mul(x).oneMinus().clamp();
    s.addAssign(c.rgb.mul(k.mul(k)).mul(dot(n, L).clamp()).div(d2).mul(smoothstep(d.w, d.w.add(c.w), dot(L, d.xyz)))); }
  return s;
})());
const mejor: V[] = Array(LOC + 1).fill(null), peso = new Float64Array(LOC + 1), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
/** Las cuatro bombillas que más alumbran por delante de la cámara. Cada una pesa lo que le saca a la quinta: al cambiar una por otra las dos valen cero y no se nota el salto. `ls` es lo que three acaba de encontrar en la escena: sin bombillas, las cuatro quedan apagadas. */
function elige(ls: V[], cam: THREE.Camera) {
  peso.fill(0); B.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(D); B.addScaledVector(D, 10);
  for (const l of ls) { if (!l.isPointLight && !l.isSpotLight) continue; A.setFromMatrixPosition(l.matrixWorld); const dist = l.distance || 300, d = Math.max(0, A.distanceTo(B) - 6), k = Math.max(0, 1 - (d / dist) ** 4); const w = (l.intensity * Math.max(l.color.r, l.color.g, l.color.b) * k * k) / (d * d + 4);
    let i = LOC; if (!(w > peso[i]!)) continue; for (; i > 0 && w > peso[i - 1]!; i--) { peso[i] = peso[i - 1]!; mejor[i] = mejor[i - 1]; } peso[i] = w; mejor[i] = l; }
  for (let i = 0; i < LOC; i++) { const w = peso[i]!; if (w <= 0) { lc[i]!.set(0, 0, 0, 0.1); lp[i]!.set(0, -9999, 0, 1); continue; } const l = mejor[i], dist = l.distance || 300; A.setFromMatrixPosition(l.matrixWorld);
    const g = (l.intensity / Math.PI) * (1 - peso[LOC]! / w) * (dist / 4) ** (2 - l.decay); /* caen todas con el cuadrado; las de otra caída se igualan a un cuarto de su alcance */ lp[i]!.set(A.x, A.y, A.z, 1 / (dist * dist));
    if (l.isSpotLight) { D.setFromMatrixPosition(l.target.matrixWorld); A.sub(D).normalize(); const c = Math.cos(l.angle); ld[i]!.set(A.x, A.y, A.z, c); lc[i]!.set(l.color.r * g, l.color.g * g, l.color.b * g, Math.max(0.001, Math.cos(l.angle * (1 - l.penumbra)) - c)); } else { ld[i]!.set(0, 1, 0, -3); lc[i]!.set(l.color.r * g, l.color.g * g, l.color.b * g, 0.5); } }
}
let turno: V = null, ojo: THREE.Camera;
/** Justo antes de dibujar la escena principal: la siguiente lista de luces que three saque de ella es la que cuenta. El retrovisor y los retratos no pasan por aquí y no la cambian. */
export const eligeLuces = (r: V, scene: THREE.Scene, cam: THREE.Camera) => { turno = r.lighting.getNode(scene); ojo = cam; };

export class LuzMovil extends (THREE as any).LightingModel {
  private N: V; private E: V; private nv: V; private bri: V;
  start(b: V) { this.N = normalDe(b.material).toVar(); this.E = haciaOjo.toVar(); this.nv = dot(this.N, this.E).toVar(); this.bri = b.material.brillo ?? 0; super.start(b); }
  /** Solo llega el sol: su color ya trae la sombra. */
  direct({ lightColor, reflectedLight: R }: V) {
    const nl: V = dot(this.N, uSolD).clamp().toVar(), h: V = uSolD.add(this.E).toVar(), h2: V = max(dot(h, h), 1e-4).toVar(), nh: V = dot(this.N, h), a2: V = max(roughness.mul(roughness), 0.004).toVar(), a4: V = a2.mul(a2).toVar(), d: V = nh.mul(nh).div(h2).mul(a4.sub(1)).add(1.00001).toVar(), e: V = lightColor.mul(nl.mul(1 / Math.PI)).toVar();
    // l·h sale de la longitud del vector medio sin normalizar: |l+e| = 2·(l·h)
    R.directDiffuse.addAssign(e.mul(diffuseContribution)); R.directSpecular.addAssign(e.mul(mix(vec3(0.04), diffuseColor.rgb, metalness)).mul(min(a4.div(d.mul(d).mul(max(h2.mul(0.25), 0.1)).mul(a2.mul(4).add(2))), 60)));
  }
  indirect(b: V) {
    const { ambientOcclusion: ao, reflectedLight: R } = b.context, N: V = this.N, nv: V = this.nv, r4: V = roughness.mul(vec4(-1, -0.0275, -0.572, 0.022)).add(vec4(1, 0.0425, 1.04, -0.04)).toVar(), k: V = min(r4.x.mul(r4.x), exp2(nv.clamp().mul(-9.28))).mul(r4.x).add(r4.y), ab: V = vec2(-1.04, 1.04).mul(k).add(r4.zw), f0: V = mix(vec3(0.04), diffuseColor.rgb, metalness);
    R.indirectDiffuse.addAssign(difusa(N).mul(ao).add(bombillas).mul(diffuseContribution)); R.indirectSpecular.addAssign(lee(N.mul(nv.mul(2)).sub(this.E), roughness.mul(5)).mul(f0.mul(ab.x).add(ab.y.add(this.bri))).mul(ao));
  }
}
/** Sombra del sol con una lectura: la gráfica ya mezcla los cuatro puntos vecinos, y dónde cae se calcula por vértice, que sale igual y no cuesta en cada punto. */
export class SombraMovil extends (CSMShadowNode as any) {
  _setupFade() {
    const n = this._shadowNodes[0], lz = this.lights[0], fin = this.maxFar; let mapa: V = null;
    n.setupShadowFilter = (_: V, { depthTexture }: V) => { mapa = depthTexture; const c: V = varying(vec4(lightShadowMatrix(lz).mul(vec4(positionWorld.add(nVert.mul(0.09)), 1)).xyz, smoothstep(fin, fin * 0.72, positionWorld.sub(cameraPosition).length()))), d: V = abs(c.xy.sub(0.5)); return max(texture(mapa, vec2(c.x, c.y.oneMinus())).compare(c.z.sub(0.0005)), step(0.499, max(d.x, d.y))).oneMinus().mul(c.w).oneMinus(); };
    return n;
  }
}
/** Todos los materiales con luz pasan por aquí: ninguno pide el ambiente de three, que se calcula en gráfica, ni una luz que no sea el sol. */
export function ponLuz() {
  const M = THREE.MeshStandardNodeMaterial.prototype as any; M.setupLightingModel = () => new LuzMovil(); M.setupEnvironment = () => null;
  M.setupVariants = function () { const m: V = this.metalnessNode ? float(this.metalnessNode) : materialMetalness; metalness.assign(m); roughness.assign((this.roughnessNode ? float(this.roughnessNode) : materialRoughness).clamp(0.05, 1)); diffuseContribution.assign(diffuseColor.rgb.mul(m.oneMinus())); };
  const L = (THREE as any).LightsNode.prototype, pon = L.setLights, sinB = new WeakMap<V[], V[]>(), hechas = new WeakSet<V[]>(); /* three usa siempre la misma lista por escena y cámara: la nuestra, sin bombillas, también se repite */ L.setLights = function (l: V[]) {
    if (hechas.has(l)) return pon.call(this, l); /* al acabar, three devuelve la que había */ let q = sinB.get(l); if (!q) { sinB.set(l, q = []); hechas.add(q); } q.length = 0;
    for (const x of l) if (!x.isPointLight && !x.isSpotLight) { q.push(x); if (x.isDirectionalLight && x.target) uSolD.value.setFromMatrixPosition(x.matrixWorld).sub(A.setFromMatrixPosition(x.target.matrixWorld)).normalize(); } if (this === turno) { turno = null; elige(l, ojo); } return pon.call(this, q);
  };
}
