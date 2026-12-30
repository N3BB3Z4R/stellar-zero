// Bocanadas gigantes para la manga (manga.ts): lo que hierve por delante, por la cresta y por el labio de una avalancha, una tormenta de polvo o un frente de fuego. Son tarjetas con el gas simulado de las explosiones
// (Blasts.texs, ya cargadas), que guarda seis direcciones de luz y el calor: de ahí salen los bultos, el lado al sol, el lado en sombra y las llamas. Quien las usa dice cada fotograma dónde está cada una; aquí se ordenan y se pintan.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { pasa } from '../fx/remate.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { sceneDepth, uDepthOn } from './pipeline.ts';
import { enVentana } from './ventana.ts';
import { shared } from './shared.ts';
const { Discard, Fn, If, attribute, cameraFar, cameraNear, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, dot, exp, float, floor, fract, int, log2, max, min, mix, mod, normalize, perspectiveDepthToViewZ, pow, screenSize, screenUV, sin, smoothstep, texture, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
/** Capas del gas: bola, racimo, sin peso, humo, hongo, gasolina ardiendo y llama. */
export const BOLA = 0, RACIMO = 1, SUELTO = 2, HUMO = 3, HONGO = 4, GASOLINA = 5, LLAMA = 6;
export interface Bocanada { x: number; y: number; z: number; /** medio ancho en metros */ r: number; /** alto respecto al ancho */ h: number; capa: number; /** 0 a 63 */ f: number; gira: number; espejo: number; op: number; /** 0 entera, 1 deshecha */ rompe: number; /** cuánto arde */ calor: number; sem: number; d: number }
const PASO = 12;
export class Nubarron {
  mesh: THREE.Mesh; L: Bocanada[]; private O: Bocanada[]; private d: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private geo = new THREE.InstancedBufferGeometry(); private n: number;
  claro = shared(new THREE.Color(1, 1, 1)); sombra = shared(new THREE.Color(0.5, 0.6, 0.8)); luz = shared(new THREE.Color(1, 1, 1)); /** lo que la alumbra por debajo, si arde */ brasa = shared(0);
  constructor([TL, TE, , TD]: THREE.Texture[], n: number, dura = false) {
    this.n = n; this.L = Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, z: 0, r: 1, h: 1, capa: 0, f: 0, gira: 0, espejo: 1, op: 0, rompe: 0, calor: 0, sem: i * 0.618, d: 0 })); this.O = [...this.L]; this.d = new Float32Array(n * PASO); this.buf = new THREE.InstancedInterleavedBuffer(this.d, PASO, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = this.geo, pl = new THREE.PlaneGeometry(2, 2); g.index = pl.index; g.setAttribute('position', pl.attributes.position!); g.setAttribute('uv', pl.attributes.uv!); g.instanceCount = 0; ['aA', 'aB', 'aC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const m = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.fog = false; m.side = THREE.DoubleSide; m.forceSinglePass = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; // el alfa de la imagen dice cuánta nube hay delante: lo leen el escalado y el desenfoque
    // a: sitio y medio ancho; b: capa, fotograma, giro y alto con el signo del espejo; c: opacidad, rotura, calor y semilla
    const a: V = attribute('aA', 'vec4'), b: V = attribute('aB', 'vec4'), c: V = attribute('aC', 'vec4'), q: V = uv(), vp: V = cameraViewMatrix.mul(vec4(a.xyz, 1)), u2: V = normalize(cameraViewMatrix.mul(vec4(vec3(0, 1, 0), 0)).xy.add(vec2(0, 1e-4))), cs: V = cos(b.z), sn: V = sin(b.z), ay: V = u2.mul(cs).add(vec2(u2.y, u2.x.negate()).mul(sn)), ax: V = vec2(ay.y, ay.x.negate()), esp: V = b.w.sign();
    m.vertexNode = Fn(() => { const o: V = q.sub(0.5).mul(2).mul(a.w); return cameraProjectionMatrix.mul(vec4(vp.xyz.add(vec3(ax.mul(o.x.mul(esp)).add(ay.mul(o.y.mul(b.w.abs()))), min(a.w.mul(0.35), vp.z.negate().mul(0.3)))), 1)); })();
    const sv: V = cameraViewMatrix.mul(vec4(uSun, 0)).xyz, S1: V = varying(vec3(dot(sv.xy, ax).mul(esp), dot(sv.xy, ay), sv.z)), vq: V = varying(q), cel: V = varying(vec4(mod(floor(b.y), 8), floor(floor(b.y).div(8)), b.x, fract(b.y))), cel2: V = varying(vec2(mod(floor(b.y).add(1), 8), floor(floor(b.y).add(1).div(8)))), vc: V = varying(c), vz: V = varying(vp.z), vr: V = varying(a.w), sol: V = varying(pasa(a.xyz)), haz: V = varying(pow(max(dot(normalize(vp.xyz), sv), 0), 4)), lod: V = varying(log2(vp.z.negate().max(0.5).mul(230).div(a.w.mul(cameraProjectionMatrix.element(1).y).mul(screenSize.y))));
    m.fragmentNode = Fn(() => {
      const sd: V = vec2(vc.w, vc.w.mul(1.7).add(0.3)), D = (u: V, l: V): V => texture(TD!, u).level(max(l, 0)), g1: V = D(vq.mul(0.7).add(sd), lod.sub(0.6)).toVar(), g2: V = D(vq.mul(2.1).add(sd.yx), lod.add(1)).toVar(), gr: V = g1.z.mul(0.55).add(g2.z.mul(0.45)).toVar();
      const den: V = clamp(vec2(vq.x, vq.y.oneMinus()).add(g1.xy.sub(0.5).mul(0.045)).add(g2.xy.sub(0.5).mul(0.022)), 0.004, 0.996).toVar(), u: V = cel.xy.add(den).div(8).toVar(), w: V = floor(cel2.add(0.5)).add(den).div(8).toVar(), T = (t: THREE.Texture): V => mix(texture(t, u).depth(int(cel.z.add(0.5))).level(0), texture(t, w).depth(int(cel.z.add(0.5))).level(0), cel.w), e: V = T(TE!).toVar();
      const zs: V = perspectiveDepthToViewZ(sceneDepth.sample(screenUV).r, cameraNear, cameraFar), aire: V = mix(float(99), vz.sub(zs), uDepthOn), o: V = clamp(e.w.add(gr.sub(0.5).mul(e.w).mul(e.w.oneMinus()).mul(1.9)), 0, 1).toVar();
      const al: V = smoothstep(vc.y, vc.y.add(0.6), o.add(gr.sub(0.5).mul(vc.y).mul(0.6))).mul(vc.x).mul(smoothstep(0, vr.mul(0.4).add(0.3), aire)).mul(smoothstep(4, 17, vz.negate())).mul(enVentana(vz).mul(0.85).oneMinus()).toVar(), h: V = e.z.mul(vc.z).mul(gr.mul(0.85).add(0.6)).toVar(); If(max(al, h.mul(al)).lessThan(0.004), () => { Discard(); });
      const l: V = T(TL!).toVar(), s: V = l.x.mul(max(S1.x, 0)).add(l.y.mul(max(S1.x.negate(), 0))).add(l.z.mul(max(S1.y, 0))).add(l.w.mul(max(S1.y.negate(), 0))).add(e.x.mul(max(S1.z, 0))).add(e.y.mul(max(S1.z.negate(), 0))).toVar();
      const luz: V = uFogCol.mul(0.95).add(uFogSun.mul(0.42)).add(uZen.mul(0.35)).mul(sol.mul(0.6).add(0.4)), solc: V = uFogSun.mul(dura ? 1.5 : 1.1).add(0.14).mul(sol.mul(0.75).add(0.25)).toVar(), alb: V = gr.mul(0.5).add(0.75), am: V = l.z.mul(0.62).add(l.x.add(l.y).mul(0.13)).add(e.x.mul(0.12));
      const nube: V = this.claro.mul(alb).mul(solc).mul(smoothstep(0.06, 0.95, s).mul(0.95).add(s.mul(0.12))).add(this.sombra.mul(alb).mul(luz).mul(am.mul(dura ? 1.4 : 2.3).add(dura ? 0 : 0.12))).add(this.luz.mul(solc).mul(smoothstep(0.3, 1, e.y)).mul(haz).mul(dura ? 0.1 : 0.9)).add(this.luz.mul(l.w.mul(l.w)).mul(this.brasa));
      // fuego: rojo apagado donde se enfría, naranja, y blanco amarillento por dentro
      const fue: V = mix(mix(this.luz.mul(0.34).mul(smoothstep(0.02, 0.2, h)), this.luz.mul(1.25), smoothstep(0.16, 0.5, h)), vec3(10, 5, 1.3), smoothstep(0.5, 1.15, h)).mul(e.x.mul(0.7).add(0.45)), aire2: V = exp(vz.mul(uFogD).mul(1.1));
      return vec4(mix(uFogCol, nube, aire2).mul(al).mul(smoothstep(0.1, 0.7, h).oneMinus()).add(fue.mul(al).mul(exp(vz.mul(uFogD).mul(0.5)))), al);
    })();
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3.2; this.mesh.name = 'nubarrón'; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  /** Ordena de lejos a cerca y manda a la gráfica las que se ven. */
  pinta(cam: THREE.Vector3) {
    for (const p of this.L) p.d = p.op > 0.004 ? (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2 : -1; this.O.sort((a, b) => b.d - a.d); let k = 0; for (const p of this.O) { if (p.d < 0) break; this.d.set([p.x, p.y, p.z, p.r, p.capa, Math.max(0, Math.min(62.9, p.f)), p.gira, p.h * p.espejo, p.op, p.rompe, p.calor, p.sem], k++ * PASO); } this.geo.instanceCount = k; this.buf.needsUpdate = true; this.mesh.visible = k > 0;
  }
}
