// La imagen final: curva de tono propia, ojo que se adapta, lente con gotas, escarcha y ceniza, y ondas de choque que deforman el aire.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
const { Fn, Loop, abs, atan, clamp, dot, exp, float, floor, fract, int, instancedArray, length, log, max, min, mix, pow, sin, smoothstep, step, storage, texture, time, uniform, uniformArray, uv, vec2, vec3, vec4, luminance } = TSL as any;
type V = any;

/** Curva por canal: pie oscuro y firme, tramo recto y hombro largo (familia de Uchimura). */
const curve = (x: V, one: V): V => {
  const m = 0.2, a = 1.12, c = 1.44, l = 0.36, l0 = ((1 - m) * l) / a, S0 = m + l0, S1 = m + a * l0, CP = -a / (1 - S1);
  const w0 = smoothstep(0, m, x).oneMinus(), w2 = step(S0, x), w1 = one.sub(w0).sub(w2);
  return pow(max(x, 1e-5).div(m), one.mul(c)).mul(m).mul(w0).add(x.sub(m).mul(a).add(m).mul(w1)).add(one.sub(exp(x.sub(S0).mul(CP)).mul(1 - S1)).mul(w2));
};
/** Mezcla la curva por canal (que vira y brilla como el cine) con otra que conserva el tono: el neón sigue siendo de su color aunque queme. */
export const filmic = (c: V): V => {
  const per = curve(c, vec3(1)), pk = max(max(c.r, c.g), max(c.b, 1e-4)), t = curve(vec3(pk), vec3(1)).x, keep = c.mul(t.div(pk)), hot = smoothstep(2.5, 18, pk).mul(0.75);
  return clamp(mix(per, mix(keep, vec3(t), hot), 0.55), 0, 1);
};
export const toSRGB = (c: V): V => mix(c.mul(12.92), pow(max(c, 1e-5), vec3(1 / 2.4)).mul(1.055).sub(0.055), step(vec3(0.0031308), c));

/** Ojo: mide la imagen ya calculada en la propia gráfica y ajusta la exposición con retardo. Se deslumbra deprisa y se acostumbra a lo oscuro despacio. */
export class Eye {
  private buf = new THREE.StorageBufferAttribute(new Float32Array([1, 0.2, 0, 0]), 4); private comp?: V; dt = uniform(0.016); key = uniform(0.2); lo = uniform(0.6); hi = uniform(1.7); jump = uniform(1);
  /** Factor de exposición, para leerlo en el sombreador final. */
  k!: V;
  constructor(src: THREE.Texture | null) {
    if (!src) return; // la calidad Móvil lleva el suyo en pipeline-movil.ts; de aquí solo usa los topes
    const w = storage(this.buf, 'vec4', 1), T: V = texture(src); this.k = storage(this.buf, 'vec4', 1).toReadOnly().element(0).x;
    this.comp = Fn(() => {
      const acc: V = vec2(0).toVar(); Loop({ start: int(0), end: int(240), type: 'int', condition: '<' }, ({ i }: V) => { const f = float(i), p = vec2(fract(f.mul(0.754877666)), fract(f.mul(0.569840291))), q = p.sub(vec2(0.5, 0.52)), wt = exp(dot(q, q).mul(-3.2)); const l = clamp(luminance(T.sample(p).level(0).rgb), 0.002, 6); acc.addAssign(vec2(log(l).mul(wt), wt)); });
      const L = exp(acc.x.div(acc.y)), want = clamp(this.key.div(L), this.lo, this.hi), was = w.element(0).x, sp = mix(float(1.1), float(4.5), step(want, was)); w.element(0).assign(vec4(mix(was, want, max(this.jump, exp(this.dt.mul(sp).negate()).oneMinus())), L, 0, 0));
    })().compute(1);
  }
  update(r: THREE.WebGPURenderer, dt: number) { this.dt.value = Math.min(dt, 0.1); r.compute(this.comp); this.jump.value = 0; }
}

/** Lo que le pasa al cristal de la cámara. Todo son uniformes: ningún clima recompila nada. */
export class Lens {
  rain = uniform(0); frost = uniform(0); ash = uniform(0); speed = uniform(0); asp = uniform(1.78); waves = Array.from({ length: 4 }, () => new THREE.Vector4(0.5, 0.5, 0, 0)); private uW = uniformArray(this.waves, 'vec4');
  /** Desplazamiento de la imagen por el agua y las ondas (xy), luz o sombra del borde de la gota (z) y cuánta agua hay (w). Cada gota es una lente: enseña el paisaje entero del revés, pequeño y desenfocado. */
  bend: V = (u: V) => {
    const A = vec2(this.asp, 1), p = u.sub(vec2(0.5, 0.44)).mul(A).toVar(), r = length(p).toVar(), out: V = vec4(0).toVar(), clear = smoothstep(0.24, 0.6, r), dir = p.div(max(r, 1e-3)), an = atan(p.y, p.x);
    // q: sitio dentro de la gota (1 en el borde); to: lo mismo en ejes de pantalla
    const drop = (q: V, to: V, on: V, S: number) => { const d = length(vec2(q.x, q.y.mul(q.x.mul(0.28).add(1)))), k = smoothstep(1, 0.8, d).mul(on), z = smoothstep(0.6, 1, d).mul(-0.3).add(smoothstep(0.42, 0.08, length(to.sub(vec2(-0.3, -0.42)))).mul(0.9)); out.assign(mix(out, vec4(to.mul(S), z, 1), k)); };
    // regueros: el viento los arrastra hacia fuera, más deprisa cuanto más corres
    const run = (N: number, M: number, sp: number, sd: number) => { const g = vec2(an.mul(N / 6.2832).add(sd), log(max(r, 0.02)).mul(M).sub(time.mul(this.speed.mul(sp).add(0.1)))), id = floor(g), f = fract(g).sub(0.5), h = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5)), h2 = fract(h.mul(91.7)), q = f.sub(vec2(h2.sub(0.5).mul(0.55), 0)).div(vec2(mix(float(0.055), float(0.02), this.speed), mix(float(0.09), float(0.42), this.speed.mul(h2))).mul(h2.mul(0.7).add(0.5))); drop(q, dir.mul(q.y).add(vec2(dir.y.negate(), dir.x).mul(q.x)), step(h, this.rain.mul(mix(float(0.34), float(0.2), this.speed))).mul(clear), 0.05); };
    run(31, 3.4, 2.2, 0); run(53, 5.6, 3.1, 7.3);
    // gotas posadas: nacen de golpe y se secan encogiendo
    const g = u.mul(A).mul(13), id = floor(g).add(31), f = fract(g).sub(0.5), h = fract(sin(dot(id, vec2(269.5, 183.3))).mul(43758.5)), t = fract(time.mul(0.19).add(h)), rad = fract(h.mul(13.7)).pow(3).mul(0.1).add(0.035).mul(t.oneMinus().mul(0.6).add(0.4)), q = f.sub(vec2(h, fract(h.mul(57.3))).sub(0.5).mul(0.6)).div(rad); drop(q, q, step(fract(h.mul(7.1)), this.rain.mul(0.34)).mul(clear).mul(smoothstep(1, 0.9, t)), 0.13);
    for (let i = 0; i < 4; i++) { const w: V = (this.uW as V).element(i), q = u.sub(w.xy).mul(A), l = length(q), b = l.sub(w.z).div(max(w.z.mul(0.22), 0.012)); out.addAssign(vec4(q.div(max(l, 1e-3)).mul(exp(b.mul(b).negate())).mul(w.w).div(A), 0, 0)); }
    return out;
  };
  /** Escarcha y ceniza pegadas al borde del cristal: se suman a la imagen ya expuesta. */
  dirt: V = (u: V, c: V) => {
    const q = u.sub(0.5), r2 = dot(q, q), n = fract(sin(dot(floor(u.mul(vec2(this.asp, 1)).mul(190)), vec2(12.98, 78.23))).mul(43758.5)), a = atan(q.y, q.x), fr = smoothstep(0.17, 0.5, r2.add(sin(a.mul(23)).mul(sin(a.mul(7).add(1.7))).mul(0.045)).add(n.mul(0.05))).mul(this.frost), g = u.mul(vec2(this.asp, 1)).mul(9), id = floor(g).add(17) /* sin el desplazamiento, la celda 0,0 daba siempre 0 y salía sucia */, h = fract(sin(dot(id, vec2(41.3, 289.1))).mul(43758.5)), d = length(fract(g).sub(0.5).sub(vec2(h, fract(h.mul(31))).sub(0.5).mul(0.6))), sp = smoothstep(0.3, 0.04, d).mul(step(h, this.ash.mul(0.3))).mul(smoothstep(0.08, 0.26, r2)); // hollín desenfocado, solo hacia los bordes
    return mix(mix(c, vec3(0.55, 0.68, 0.8).mul(luminance(c).add(0.12)), fr.mul(0.7)), c.mul(0.45), sp.mul(0.5));
  };
  private n = 0;
  /** Onda de choque en pantalla: centro, y fuerza. Crece y se apaga sola. */
  shock(x: number, y: number, k: number, size: number) { const i = this.n++ % 4; this.waves[i]!.set(x, y, 0.004, k); this.grow[i] = size; }
  private grow = [1, 1, 1, 1];
  update(dt: number) { this.waves.forEach((w, i) => { w.z += this.grow[i]! * dt; w.w *= Math.exp(-5.5 * dt); if (w.w < 0.0004) w.w = 0; }); }
}
export { min, abs, uv, vec4, instancedArray };
