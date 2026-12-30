// Monitor trasero de la cabina: una segunda cámara a baja resolución y pocas imágenes por segundo, vista en un tubo viejo.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { filmic, toSRGB } from './lens.ts';
const { abs, clamp, dot, exp, Fn, float, floor, fract, If, log, max, mix, sin, smoothstep, step, texture, time, uniform, vec2, vec3 } = TSL as any; type V = any;
export const rearView = {
  rt: new THREE.RenderTarget(416, 320, { type: THREE.HalfFloatType, depthBuffer: true }), dirty: false,
  /** Sitio en la pantalla (izquierda, arriba, derecha, abajo, de 0 a 1), señal (0 apagado, 1 bien) y color del fósforo. */
  rect: uniform(new THREE.Vector4(2, 2, 3, 3)), k: uniform(0), /** 0: el mapa va a oscuras a propósito y el tubo no se abre. */ abre: uniform(1), tint: uniform(new THREE.Color(1, 0.8, 0.6)),
  draw(r: THREE.WebGPURenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) { const was = r.getRenderTarget(); r.setRenderTarget(rearView.rt); r.render(scene, cam); r.setRenderTarget(was); rearView.dirty = false; },
  /** Mezcla el tubo con la imagen final, ya en color de pantalla. */
  over: (u: V, c: V): V => Fn(() => {
    const R: V = rearView.rect, q = u.sub(R.xy).div(R.zw.sub(R.xy)).toVar(), out: V = vec3(c).toVar();
    If(q.x.greaterThan(0).and(q.x.lessThan(1)).and(q.y.greaterThan(0)).and(q.y.lessThan(1)), () => {
      const p = q.sub(0.5), b = p.mul(dot(p, p).mul(0.22).add(1)).add(0.5), n = fract(sin(dot(floor(q.mul(vec2(208, 160))).add(floor(time.mul(24))), vec2(12.98, 78.23))).mul(43758.5)), bad = float(1).sub(rearView.k), jit = step(0.985, fract(sin(floor(q.y.mul(40)).add(floor(time.mul(17))).mul(91.7)).mul(4375.5))).mul(0.03).add(bad.mul(n.sub(0.5)).mul(0.25)), uvw = vec2(b.x.oneMinus().add(jit), b.y); // espejo, como un retrovisor
      const s: V = texture(rearView.rt.texture, uvw).rgb, sr = texture(rearView.rt.texture, uvw.add(vec2(0.004, 0))).r, med = (() => { let a: V = float(0); for (let i = 0; i < 12; i++) a = a.add(log(dot(texture(rearView.rt.texture, vec2(0.14 + 0.24 * (i % 4), 0.2 + 0.28 * Math.floor(i / 4))).level(0).rgb, vec3(0.3, 0.55, 0.15)).max(0.004))); return exp(a.div(12)); })(), gana = mix(float(1), clamp(float(0.16).div(med), 1, 4.5), rearView.abre) /* se abre donde hay poca luz; media geométrica de doce puntos, que un faro no la mueve */, raw: V = filmic(vec3(sr, s.g, s.b).mul(1.7).mul(gana)), col = mix(raw.mul(raw).mul(1.5), raw, 0.35), y = dot(col, vec3(0.3, 0.55, 0.15)), tone = mix(vec3(y).mul(rearView.tint).mul(1.25), col, 0.55), scan = sin(q.y.mul(160 * 3.1416)).mul(0.13).add(0.9), roll = smoothstep(0.08, 0, abs(fract(q.y.add(time.mul(0.13))).sub(0.5))).mul(0.09), vig = smoothstep(0.78, 0.3, max(abs(p.x), abs(p.y)).add(dot(p, p).mul(0.5)));
      out.assign(toSRGB(tone).mul(scan).add(roll).add(n.sub(0.5).mul(bad.mul(0.7).add(0.07))).mul(vig).mul(rearView.k.mul(0.8).add(0.2)).add(0.012));
    }); return out;
  })(),
};
