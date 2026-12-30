import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { sss } from 'three/addons/tsl/display/SSSNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { taau } from './taau.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { Eye, filmic, Lens, toSRGB } from './lens.ts';
import { rearView } from './rearview.ts';
import { farShadow } from './farshadow.ts';
import { tras } from './hielo-bloque.ts';
import type { WorldLook } from './worlds.ts';
import { MOVIL } from './movil.ts'; import { Corta } from './pipeline-movil.ts';
const { If, Fn, abs, exp, builtinAOContext, builtinIndirectDiffuseContext, builtinIndirectSpecularContext, builtinShadowContext, context, float, luminance, metalness, mix, mrt, normalView, packNormalToRGB, pass, rtt, roughness, sample, screenUV, smoothstep, uniform, unpackRGBToNormal, vec2, vec3, vec4, velocity, velocityViewZ, uv, length, max, min, dot, fract, sin, time, int, convertToTexture, Loop, interleavedGradientNoise, screenCoordinate, clamp } = TSL as any;
type V = any;
/** 1 en la nave: queda nítida mientras el mundo se desenfoca. La escribe su material. */
export const shipMask: V = (TSL as any).property('float', 'shipMask');

/** Calidades: misma jugabilidad, distinto coste. */
export const QUALITY = [
  { name: 'Baja', maxH: 1080, scale: 0.67, ssgi: false, gtao: true, ssr: false, sss: false, shadow: 1024, cascades: 2, blur: 6, particles: 0.35, dist: 700 },
  { name: 'Media', maxH: 1440, scale: 0.6, ssgi: false, gtao: true, ssr: true, sss: true, shadow: 1536, cascades: 3, blur: 8, particles: 0.6, dist: 1000 },
  { name: 'Alta', maxH: 1800, scale: 0.56, ssgi: true, gtao: false, ssr: true, sss: true, shadow: 2048, cascades: 3, blur: 13, particles: 1, dist: 1400 },
  { name: 'Ultra', maxH: 2160, scale: 0.67, ssgi: true, gtao: false, ssr: true, sss: true, shadow: 2048, cascades: 3, blur: 15, particles: 1, dist: 1800 },
  /** Para teléfonos y para WebGL2 (movil.ts). Va aparte: una pasada, sin nada temporal. */
  { name: 'Móvil', maxH: 720, scale: 1, ssgi: false, gtao: false, ssr: false, sss: false, shadow: 1024, cascades: 1, blur: 0, particles: 0.15, dist: 480 },
];
export type Quality = (typeof QUALITY)[number];
/** Profundidad de la escena opaca, para que humo y fuego se fundan con lo que tocan. La textura la pone cada `Pipeline`. */
/** En Móvil no hay profundidad que leer: un punto blanco (el fondo) en su sitio. */ const lejos1 = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
export const sceneDepth: V = (TSL as any).texture(MOVIL ? lejos1() : new THREE.DepthTexture(1, 1)); export const uDepthOn = uniform(0);
/** Qué parte de la velocidad de la pista lleva en pantalla el polvo de la estela, que viaja con la nave. Dónde hay polvo lo dice el alfa de la imagen: 1, nada (`src/fx/wake.ts`). */
export const uEstela = uniform(0.16);

export class Pipeline {
  rp!: THREE.RenderPipeline; q: Quality; /** Calidad Móvil: lo suyo va entero en pipeline-movil.ts. */ corta?: Corta; private sc!: THREE.Scene; private ca!: THREE.PerspectiveCamera;
  private passes: V[] = []; private scale = 0; uBlur = uniform(1); uExposure = uniform(1); uSat = uniform(1); uGrade = uniform(new THREE.Vector3(1, 1, 1)); /** Luz y color de los grandes momentos (fx/remate.ts). */ uMomento = uniform(new THREE.Vector3(1, 1, 1)); uLift = uniform(0); uFlash = uniform(new THREE.Vector4(1, 1, 1, 0)); uDamage = uniform(0); uSpeedFx = uniform(0); /** Visión túnel: 0 hasta 82 m/s, 1 a fondo con turbo. */ uTun = uniform(0); uFade = uniform(0); uHud = uniform(1); lens = new Lens(); eye!: Eye; uShadowTint = uniform(new THREE.Vector3(1, 1, 1)); uHighTint = uniform(new THREE.Vector3(1, 1, 1));
  uSunUv = uniform(new THREE.Vector3(0.5, 0.5, 0)); uShaft = uniform(new THREE.Color(1, 0.7, 0.4)); parts: Record<string, any> = {}; private sv = new THREE.Vector3();
  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, sun: THREE.DirectionalLight, q: Quality, off: Set<string> = new Set()) {
    this.q = q; this.rr = renderer; if (MOVIL) { uDepthOn.value = 0; this.eye = new Eye(null); this.corta = new Corta(renderer, this); this.sc = scene; this.ca = camera; tras.destino = this.corta.rt; return; }
    this.rp = new THREE.RenderPipeline(renderer);
    const pre = pass(scene, camera, { type: THREE.UnsignedByteType }); pre.transparent = false; pre.setResolutionScale(q.scale);
    pre.setMRT(mrt({ output: vec4(packNormalToRGB(normalView), 1), mr: vec4(metalness, roughness, shipMask, 1), velocity: vec3(velocity.xy, velocityViewZ) }));
    pre.getTexture('velocity').type = THREE.HalfFloatType;
    sceneDepth.value = pre.renderTarget.depthTexture; uDepthOn.value = 1; const depth = pre.getTextureNode('depth'), nrmT = pre.getTextureNode(), mr = pre.getTextureNode('mr'), vel = pre.getTextureNode('velocity'); this.vt = vel;
    const nrm: V = sample((u: V) => unpackRGBToNormal(nrmT.sample(u).rgb));
    const beauty = pass(scene, camera); beauty.setResolutionScale(q.scale); tras.destino = beauty.renderTarget; const col = beauty.getTextureNode('output');
    let ctx: V = null; const add = (f: (n: V) => V) => { ctx = f(ctx); };
    const useGI = q.ssgi && !off.has('ssgi'), useSSR = q.ssr && !off.has('ssr');
    const prev: V = useGI || useSSR ? rtt(clamp(reprojectedBeauty(beauty, pre), 0, 24)) : null;
    if (useGI) {
      const gi = ssgi(prev, depth, nrm, camera); gi.sliceCount.value = 1; gi.stepCount.value = 7; gi.giIntensity.value = 5; gi.radius.value = 9; gi.thickness.value = 1.2; gi.aoIntensity.value = 1.5; (gi as any).resolutionScale = 0.4; this.parts.gi = gi;
      const g: V = gi.getGINode().sample(screenUV).rgb, a: V = gi.getAONode().sample(screenUV).r;
      add((n) => builtinIndirectDiffuseContext(vec4(min(g.mul(Math.PI), vec3(6)), a.oneMinus()), n));
    } else if (!off.has('ao')) { const g = ao(depth, nrm, camera); g.radius.value = 1.6; (g as any).resolutionScale = 0.5; this.parts.ao = g; add((n) => builtinAOContext(g.getTextureNode().sample(screenUV).r, n)); }
    if (q.sss && !off.has('sss')) { const s = sss(depth, camera, sun); s.maxDistance.value = 0.7; s.thickness.value = 0.08; s.quality.value = 0.45; (s as any).useTemporalFiltering = true; this.parts.sss = s; add((n) => builtinShadowContext((s as V).getTextureNode().sample(screenUV).r.mul(farShadow()), sun, n)); } else add((n) => builtinShadowContext(farShadow(), sun, n));
    if (useSSR) { const r = ssr(prev, depth, nrm, { camera, stochastic: false, metalnessNode: null, roughnessNode: mr.g, reflectNonMetals: true } as any); r.maxDistance.value = 45; r.thickness.value = 0.6; r.quality.value = 0.35; r.maxLuminance.value = 8; (r as any).resolutionScale = 0.6; this.parts.ssr = r; const rv: V = r.getTextureNode().sample(screenUV), k = smoothstep(0.5, 0.18, mr.sample(screenUV).g); add((n) => builtinIndirectSpecularContext(rv.mul(k), n)); }
    if (ctx) beauty.contextNode = ctx;
    const aa: V = taau(col, depth, vel, camera, mr, uEstela); this.parts.aa = aa;
     this.parts.pre = pre; this.passes = [pre, beauty]; let img: V = convertToTexture(aa); this.eye = new Eye(beauty.renderTarget.texture); const view = this.lens;
    // desenfoque de movimiento por píxel, con longitud limitada y muestreo entramado
    if (!off.has('blur')) {
      const src = img, n = q.blur, blurred = Fn(() => {
        const u = uv(), px: V = vec2(1).div(vec2(src.size())), base: V = src.sample(u), polvo: V = clamp(base.a.oneMinus(), 0, 1).toVar(), mk = (p: V) => mr.sample(p).b, e = vec2(1).div(vec2(mr.size())), near: V = smoothstep(0, 0.5, mk(u).mul(2).add(mk(u.add(e))).add(mk(u.sub(e))).add(mk(u.add(e.mul(vec2(1, -1))))).add(mk(u.add(e.mul(vec2(-1, 1))))).add(mk(u.add(vec2(e.x.mul(1.6), 0)))).add(mk(u.sub(vec2(e.x.mul(1.6), 0)))).add(mk(u.add(vec2(0, e.y.mul(1.6))))).add(mk(u.sub(vec2(0, e.y.mul(1.6))))).div(10));
        const v0: V = vel.sample(u).xy.mul(vec2(0.5, -0.5)).mul(this.uBlur).mul(mix(float(1), uEstela, polvo)), len = length(v0), c0 = u.sub(vec2(0.5, 0.46)), v = v0.mul(min(float(1), float(0.016).add(this.uTun.mul(0.011)).div(max(len, 1e-5)))).add(c0.mul(smoothstep(0.17, 0.62, length(c0.mul(vec2(1, 0.8))))).mul(this.uTun.mul(0.062)).mul(polvo.mul(0.7).oneMinus())).toVar(), pxs = length(v.div(px)), j: V = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).mul(0.6), acc: V = vec4(base.rgb.mul(0.5), 0.5).toVar();
        Loop({ start: int(0), end: int(n), type: 'int', condition: '<' }, ({ i }: V) => { const t = float(i).add(j).add(0.5).div(n).sub(0.5), p = u.add(v.mul(t)), vz: V = vel.sample(p).xy, s: V = src.sample(p).toVar(); const w = smoothstep(0, 0.35, length(vz).div(max(len.div(max(this.uBlur, 0.01)).mul(2), 1e-5))).add(0.05).mul(mk(p).oneMinus().max(0.001)).mul(abs(s.a.sub(base.a)).oneMinus().max(0.02)) /* polvo con polvo y pista con pista: ninguno mancha al otro */; acc.addAssign(vec4(s.rgb.mul(w), w)); });
        // solo se desenfoca lo que de verdad corre por la pantalla: bajo unos píxeles de recorrido y en la silueta de la nave manda la imagen nítida
        // con tope: un fogonazo de cien veces el blanco llenaba media pantalla de resplandor
        const r: V = mix(base.rgb, acc.rgb.div(acc.a), smoothstep(3, 14, pxs).mul(near.oneMinus())).toVar(); return vec4(r.mul(min(float(1), float(14).div(max(r.r.max(r.g).max(r.b), 1e-3)))), 1);
      })();
      img = convertToTexture(blurred); this.parts.blur = img;
    }
    const bl: V = off.has('bloom') ? vec3(0) : bloom(img, 0.2, 0.5, 1.25); this.parts.bloom = bl;
    // rayos de sol: el cielo cercano al sol se arrastra radialmente a un cuarto de resolución
    const shafts: V = off.has('shafts') ? vec3(0) : rtt(Fn(() => { const u = uv(), d = this.uSunUv.xy.sub(u), j: V = interleavedGradientNoise(screenCoordinate.xy), a: V = float(0).toVar(); Loop({ start: int(0), end: int(18), type: 'int', condition: '<' }, ({ i }: V) => { const t = float(i).add(j).div(18), p = u.add(d.mul(t.mul(0.92))), z = depth.sample(clamp(p, 0.002, 0.998)).r; a.addAssign(smoothstep(0.99985, 1, z).mul(t.mul(0.6).oneMinus())); }); const asp = d.mul(vec2(1.7, 1)); return vec4(vec3(a.div(18).mul(exp(length(asp).mul(-2.1)))), 1); })(), 480, 270, { type: THREE.HalfFloatType } as any); this.parts.shafts = shafts;
    const final = Fn(() => {
      const u0 = uv(), bd = view.bend(u0).toVar(), u = clamp(u0.sub(bd.xy), 0.001, 0.999).toVar(), c2 = u.sub(0.5), r2 = dot(c2, c2), ca = c2.mul(r2).mul(this.uSpeedFx.mul(0.004).add(this.uDamage.mul(0.05)));
      const b = img.sample(u).rgb, rr = img.sample(u.add(ca)).r, bb = img.sample(u.sub(ca)).b;
      const wet: V = vec3(rr, b.g, bb).toVar(); If(bd.w.greaterThan(0.02), () => { const s = bd.w.mul(0.011), a: V = vec3(0).toVar(); for (const [x, y] of [[1, 0.3], [-0.3, 1], [-1, -0.3], [0.3, -1], [0.45, -0.4], [-0.45, 0.4]] as const) a.addAssign(img.sample(clamp(u.add(vec2(s.mul(x), s.mul(y * 1.6))), 0.001, 0.999)).rgb); wet.assign(a.div(6)); });
      let c: V = wet.add(bl.rgb ?? bl).add(this.uShaft.mul((shafts.sample ? shafts.sample(u).r : float(0)).mul(this.uSunUv.z))); c = c.mul(max(bd.z.mul(bd.w).add(1), 0));
      c = c.mul(this.uExposure).mul(this.eye.k).mul(this.uGrade).mul(this.uMomento); const Y = luminance(c); c = c.mul(mix(this.uShadowTint, this.uHighTint, smoothstep(0.03, 0.7, Y))); c = max(vec3(0), mix(vec3(luminance(c)), c, this.uSat)).add(this.uLift);
      c = view.dirt(u0, c); c = mix(c, this.uFlash.xyz, this.uFlash.w.mul(smoothstep(0.02, 0.3, r2).mul(0.8).add(0.2))); /* el fogonazo, por los bordes: el centro es por donde sigue la pista */ c = c.mul(smoothstep(float(0.95).sub(this.uTun.mul(0.4)), float(0.25).sub(this.uTun.mul(0.17)), r2.mul(1.25)).mul(this.uTun.mul(0.34).add(0.3)).add(float(0.7).sub(this.uTun.mul(0.34)))); c = mix(c, vec3(0.35, 0.02, 0), this.uDamage.mul(r2).mul(1.4)); return vec4(c.mul(this.uFade.oneMinus()), 1);
    })();
    // el afilado va al final, con la imagen ya en pantalla: recupera el detalle que se come el reescalado temporal
    const tone: V = vec4(toSRGB(filmic(final.rgb)), 1), sharp: V = off.has('afilar') ? null : sharpen(convertToTexture(tone), 0.08, false); if (sharp) this.parts.sharp = sharp; const out: V = sharp ?? tone, grain = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(97)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(0.014);
    this.rp.outputColorTransform = false;
    // three rehace el sombreador de cada efecto siempre que un material nuevo lo pide (setup() marca needsUpdate): medio segundo de tirón. Con una vez basta
    for (const n of [prev, ...Object.values(this.parts)]) if (n?.setup && n !== pre) { const o = n.setup; let r: unknown, done = false; n.setup = function (this: V, b: unknown) { if (!done) { r = o.call(this, b); done = true; return r; } if (!n.isRTTNode) return r; const qm = this._quadMesh; this._quadMesh = null; const v = o.call(this, b); this._quadMesh = qm; return v; }; } // las RTT sí deben prepararse en cada sombreador que las lee, sin rehacer el suyo
    this.rp.outputNode = vec4(clamp(rearView.over(uv(), out.rgb).add(grain), 0, 1), 1);
    const see = new URLSearchParams(location.search).get('ver'); if (see) this.rp.outputNode = see === 'mask' ? vec4(vec3(mr.sample(uv()).b), 1) : see === 'polvo' ? vec4(vec3((aa.getTextureNode() as V).sample(uv()).a.oneMinus()), 1) : vec4(abs(vel.sample(uv()).xy).mul(4), 0, 1);
  }
  look(w: WorldLook) { this.eye.jump.value = 1; this.uExposure.value = w.exposure; rearView.abre.value = w.name === 'La Garganta' ? 0 : 1; this.uSat.value = w.sat; this.uGrade.value.set(...w.grade); this.uLift.value = w.lift; this.uShaft.value.set(w.fogSun).multiplyScalar(w.name.startsWith('Ciudad') ? 0.35 : w.name.startsWith('Cintur') ? 0.5 : w.name.startsWith('Horiz') ? 0.6 : w.name.startsWith('Forja') ? 0.7 : 0.6); }
  sunAt(d: THREE.Vector3, cam: THREE.PerspectiveCamera) { const f = this.sv.set(0, 0, -1).transformDirection(cam.matrixWorld).dot(d); this.sv.copy(cam.position).addScaledVector(d, 1000).project(cam); this.uSunUv.value.set(this.sv.x * 0.5 + 0.5, 0.5 - this.sv.y * 0.5, Math.max(0, Math.min(1, f * 1.6 - 0.2))); }
  /** Con pantallas pequeñas sobra gráfica: se calcula a una fracción mayor para que 1080p no se vea pastoso. */
  fit(outH: number) { if (this.corta) { const z = this.rr.getDrawingBufferSize(new THREE.Vector2()); this.corta.mide(z.x, z.y); return; } const s = Math.min(0.88, Math.max(this.q.scale, this.q.scale * this.q.maxH / outH)); if (Math.abs(s - this.scale) > 0.01) { this.scale = s; for (const p of this.passes) p.setResolutionScale(s); } }
  /** Con generación de fotogramas la imagen final se guarda en `shot`; el fotograma intermedio la adelanta medio paso con los vectores de movimiento. */
  gen = false; private shot?: THREE.RenderTarget; private warp?: THREE.RenderPipeline; private uStep = uniform(0); private vt: V; private pt?: V; private rr: THREE.WebGPURenderer;
  render(dt = 0.016) {
    this.lens.update(dt); if (this.corta) { this.corta.render(this.sc, this.ca, dt); return; } this.draw(); this.eye.update(this.rr, dt);
  }
  private draw() {
    if (!this.gen) { this.rp.render(); return; }
    const r = this.rr, z = r.getDrawingBufferSize(new THREE.Vector2()); if (!this.shot) this.shot = new THREE.RenderTarget(z.x, z.y, { depthBuffer: false, type: THREE.UnsignedByteType }); this.shot.setSize(z.x, z.y);
    const was = r.getRenderTarget(); r.setRenderTarget(this.shot); this.rp.render(); r.setRenderTarget(was); this.show(0);
  }
  between() { this.show(0.5); }
  private show(k: number) {
    if (!this.shot) return; if (!this.warp) { const w = (this.warp = new THREE.RenderPipeline(this.rr)), T: V = (TSL as any).texture(this.shot.texture), P: V = (this.pt = (TSL as any).texture(this.parts.aa.getTextureNode().value)), v = (u: V) => this.vt.sample(u).xy.mul(vec2(0.5, -0.5)).mul(mix(float(1), uEstela, clamp(P.sample(u).a.oneMinus(), 0, 1))) /* el polvo de la estela va con la nave */; w.outputColorTransform = false; w.outputNode = Fn(() => { const u: V = uv(), a = v(u).mul(this.uStep), b = v(clamp(u.sub(a), 0, 1)).mul(this.uStep); return vec4(T.sample(clamp(u.sub(b), 0.0005, 0.9995)).rgb, 1); })(); }
    this.pt!.value = this.parts.aa.getTextureNode().value; this.uStep.value = k; this.warp.render();
  }
  dispose() { if (this.corta) { this.corta.dispose(); return; } this.rp.dispose(); this.warp?.dispose(); this.shot?.dispose(); for (const k in this.parts) this.parts[k]?.dispose?.(); }
}
