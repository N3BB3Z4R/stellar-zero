// La imagen de la calidad «Móvil»: la escena a un destino HDR con cuatro muestras por píxel y un único dibujo final. Lo demás (resplandor y exposición) va en imágenes diminutas de tamaño fijo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { filmic, toSRGB } from './lens.ts';
import { eligeLuces, uAmb } from './luz-movil.ts'; import { eligeVetas } from './materiales-movil.ts';
import { rearView } from './rearview.ts';
const { Fn, If, clamp, dot, exp, float, floor, fract, length, log, luminance, max, min, mix, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } = TSL as any;
type V = any;
const chico = (w: number, h: number, a = false) => new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: a ? THREE.NearestFilter : THREE.LinearFilter, magFilter: a ? THREE.NearestFilter : THREE.LinearFilter, generateMipmaps: false });
export class Corta {
  readonly rt = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  /** Parte de la altura del lienzo a la que se calcula la escena. La baja `mide` si el teléfono no llega. */ k = 1;
  private d = chico(320, 144); private b1 = chico(160, 72); private b2 = chico(160, 72); private ojo = chico(1, 1, true); private q: V[]; private rp: THREE.RenderPipeline; private r: THREE.WebGPURenderer; private uRit = uniform(1); private W = 4; private H = 4;
  constructor(r: THREE.WebGPURenderer, P: V) {
    this.r = r; const S: V = (u: V) => texture(this.rt.texture, u), D: V = (u: V) => texture(this.d.texture, u);
    const quad = (n: V, dst: THREE.RenderTarget, mezcla = false) => { const m = new THREE.NodeMaterial(); m.fragmentNode = n; m.depthTest = m.depthWrite = false; if (mezcla) { m.transparent = true; m.blending = THREE.NormalBlending; } const q = new THREE.QuadMesh(m); return { q, dst, mezcla }; };
    const gauss = (T: THREE.Texture, dx: number, dy: number, um: boolean): V => Fn(() => { const u = uv(), a: V = vec3(0).toVar(); for (const [o, w] of [[0, 0.227], [1.385, 0.316], [-1.385, 0.316], [3.231, 0.0703], [-3.231, 0.0703]] as const) a.addAssign(texture(T, u.add(vec2(dx * o, dy * o))).rgb.mul(w)); if (!um) return vec4(a, 1); const l = max(a.r, max(a.g, a.b)).toVar(); return vec4(a.mul(smoothstep(0.9, 2.2, l)).mul(min(float(1), float(9).div(max(l, 0.01)))), 1); })();
    this.q = [
      quad(Fn(() => { const u = uv(), a: V = vec3(0).toVar(); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) a.addAssign(min(S(u.add(vec2(x / 640, y / 288))).rgb, vec3(24))); return vec4(a.mul(0.25), 1); })(), this.d),
      quad(gauss(this.d.texture, 1 / 160, 0, true), this.b1), quad(gauss(this.b1.texture, 0, 1 / 72, false), this.b2),
      quad(Fn(() => { const a: V = vec2(0).toVar(); for (let i = 0; i < 24; i++) { const x = (i * 0.754877666 + 0.3) % 1, y = (i * 0.569840291 + 0.2) % 1, w = Math.exp(-3.2 * ((x - 0.5) ** 2 + (y - 0.52) ** 2)); a.addAssign(vec2(log(clamp(luminance(D(vec2(x, y)).rgb), 0.002, 6)).mul(w), w)); } const L = exp(a.x.div(a.y)); return vec4(clamp(P.eye.key.div(L), P.eye.lo, P.eye.hi), L, 0, this.uRit); })(), this.ojo, true),
    ];
    const lens = P.lens, agua = uniform(0); this.agua = agua;
    const final = Fn(() => {
      const u0 = uv(), bd: V = vec4(0).toVar(); If(agua.greaterThan(0.001), () => { bd.assign(lens.bend(u0)); }); const u = clamp(u0.sub(bd.xy), 0.001, 0.999).toVar(), c2 = u.sub(0.5), r2 = dot(c2, c2).toVar();
      let c: V = S(u).rgb.add(texture(this.b2.texture, u).rgb.mul(0.34)); c = c.mul(max(bd.z.mul(bd.w).add(1), 0)).mul(P.uExposure).mul(texture(this.ojo.texture, vec2(0.5)).r).mul(P.uGrade).mul(P.uMomento);
      const Y = luminance(c); c = c.mul(mix(P.uShadowTint, P.uHighTint, smoothstep(0.03, 0.7, Y))); c = max(vec3(0), mix(vec3(luminance(c)), c, P.uSat)).add(P.uLift).toVar(); const o: V = c;
      If(lens.frost.add(lens.ash).greaterThan(0.01), () => { o.assign(lens.dirt(u0, o)); });
      c = mix(o, P.uFlash.xyz, P.uFlash.w.mul(smoothstep(0.02, 0.3, r2).mul(0.8).add(0.2))); c = c.mul(smoothstep(float(0.95).sub(P.uTun.mul(0.4)), float(0.25).sub(P.uTun.mul(0.17)), r2.mul(1.25)).mul(P.uTun.mul(0.34).add(0.3)).add(float(0.7).sub(P.uTun.mul(0.34)))); c = mix(c, vec3(0.35, 0.02, 0), P.uDamage.mul(r2).mul(1.4)).mul(P.uFade.oneMinus());
      return vec4(clamp(rearView.over(u0, toSRGB(filmic(c))), 0, 1), 1);
    })();
    this.rp = new THREE.RenderPipeline(r); this.rp.outputColorTransform = false; this.rp.outputNode = final; this.lens = lens; this.eye = P.eye;
  }
  private agua: V; private lens: V; private eye: V;
  mide(w: number, h: number) { this.W = w; this.H = h; const x = Math.max(4, Math.round(w * this.k)), y = Math.max(4, Math.round(h * this.k)); if (x !== this.rt.width || y !== this.rt.height) this.rt.setSize(x, y); }
  render(scene: THREE.Scene, cam: THREE.Camera, dt: number) {
    const r = this.r, was = r.getRenderTarget(), L = this.lens; uAmb.value = scene.environmentIntensity; this.agua.value = L.rain.value + L.waves.reduce((a: number, w: THREE.Vector4) => a + Math.abs(w.w), 0);
    this.uRit.value = this.eye.jump.value ? 1 : 1 - Math.exp(-2.2 * Math.min(dt, 0.1)); this.eye.jump.value = 0;
    cam.updateMatrixWorld(); eligeLuces(r, scene, cam); eligeVetas(cam); r.setRenderTarget(this.rt); r.render(scene, cam); for (const { q, dst, mezcla } of this.q) { r.setRenderTarget(dst); const a = r.autoClear; r.autoClear = !mezcla; q.render(r); r.autoClear = a; } r.setRenderTarget(was); this.rp.render();
  }
  dispose() { this.rp.dispose(); for (const { q, dst } of this.q) { q.material.dispose(); dst.dispose(); } this.rt.dispose(); }
}
void floor; void fract; void sin; void length;
