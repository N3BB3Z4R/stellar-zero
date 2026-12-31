// Explosiones: gas simulado en Blender (tools/blender/blast.py y blast_suelo.py) guardado como secuencias con seis direcciones de luz y el calor que se ve. Aquí se iluminan con el sol, el aire y los fogonazos vecinos de cada momento.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogCol, uFogSun, uSun } from '../render/environment.ts';
import { bytes, insiste } from '../render/hilo.ts';
import { lightUp, scorch } from '../render/materials.ts';
import { sceneDepth, uDepthOn } from '../render/pipeline.ts';
import { echaFuera, enVentana, pisaVentana } from '../render/ventana.ts';
import type { Debris } from './extras.ts';
import type { Particles } from './particles.ts';
import { marcas } from '../render/huellas.ts'; import { MOVIL } from '../render/movil.ts';
const { Fn, If, Discard, abs, atan, attribute, cameraFar, cameraNear, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, dot, exp, float, floor, fract, int, length, log2, max, min, mix, mod, normalize, perspectiveDepthToViewZ, screenSize, screenUV, sin, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3;
/** Aire: bola, racimo (surtidores), vacio (sin gravedad) y humo. Suelo, con el pie en el punto dado: hongo, gasolina (llamarada baja) y llama (un fuego que prende, arde y se apaga). */
export type Kind = 'bola' | 'racimo' | 'vacio' | 'humo' | 'hongo' | 'gasolina' | 'llama';
const KINDS: Kind[] = ['bola', 'racimo', 'vacio', 'humo', 'hongo', 'gasolina', 'llama'], DEST = 7, ANILLO = 8, G = 8, F = 64, N = 120;
/** Por tipo: nace del suelo, cuánto se adelanta hacia la cámara, y a qué fotograma llega en qué parte de su vida (primero deprisa y luego despacio). */
const MODO: [number, number, number, number, number, number][] = [[0, 0.35, 14.5, 0.55, 0.9, 59.5], [0, 0.35, 14.5, 0.55, 0.9, 59.5], [0, 0.35, 14.5, 0.55, 0.9, 59.5], [0, 0.35, 26, 0.45, 0.8, 60], [1, 0.3, 26, 0.42, 0.85, 62], [1, 0.25, 26, 0.5, 0.9, 62], [1, 0.2, 34, 0.5, 1, 62], [0, 0.5, 0, 1, 1, 0], [2, 0, 0, 1, 1, 0]];
/** Por fotograma: media anchura de la ventana, centro, media altura y cuánto arde. */
type Tab = Record<Kind, [number, number, number?, number?][]> & Record<`${Kind}_v`, number>;
interface Card { on: boolean; k: number; t: number; dur: number; p: P3; v: P3; size: number; rot: number; flip: number; heat: number; dens: number; drag: number; soot: number; rise: number; d: number }

/** Carácter de las explosiones de cada mundo: humo, tinte del fuego y del humo, gravedad y qué más sale volando. */
export interface Flavor { kind: Kind[]; fire: [number, number, number]; smoke: [number, number, number]; heat: number; dens: number; rise: number; extra: 'nada' | 'nieve' | 'metal' | 'agua' | 'chispas' | 'esporas' | 'motas' }
export const FLAVORS: Flavor[] = [
  { kind: ['bola', 'racimo'], fire: [1, 0.42, 0.1], smoke: [0.42, 0.36, 0.38], heat: 1, dens: 0.85, rise: 4, extra: 'esporas' },
  { kind: ['bola', 'racimo'], fire: [1, 0.43, 0.1], smoke: [0.72, 0.78, 0.86], heat: 0.95, dens: 0.8, rise: 5, extra: 'nieve' },
  { kind: ['bola', 'racimo'], fire: [1, 0.4, 0.09], smoke: [0.4, 0.34, 0.26], heat: 1, dens: 1, rise: 4, extra: 'nada' },
  { kind: ['vacio'], fire: [0.2, 0.5, 1], smoke: [0.2, 0.2, 0.26], heat: 0.95, dens: 0.4, rise: 0, extra: 'chispas' },
  { kind: ['bola', 'racimo'], fire: [1, 0.33, 0.05], smoke: [0.12, 0.1, 0.1], heat: 1.2, dens: 1, rise: 4, extra: 'metal' },
  { kind: ['bola', 'racimo'], fire: [1, 0.4, 0.14], smoke: [0.24, 0.27, 0.34], heat: 1.05, dens: 0.9, rise: 5, extra: 'agua' },
  { kind: ['racimo', 'vacio'], fire: [1, 0.27, 0.4], smoke: [0.26, 0.2, 0.36], heat: 1.05, dens: 0.7, rise: 1, extra: 'motas' },
  { kind: ['bola', 'racimo'], fire: [1, 0.4, 0.1], smoke: [0.5, 0.48, 0.44], heat: 1, dens: 0.95, rise: 4, extra: 'agua' },
  { kind: ['bola', 'racimo'], fire: [1, 0.42, 0.12], smoke: [0.38, 0.45, 0.5], heat: 1, dens: 0.9, rise: 4.5, extra: 'agua' },
  { kind: ['bola', 'racimo'], fire: [1, 0.46, 0.12], smoke: [0.44, 0.34, 0.34], heat: 1.1, dens: 1, rise: 5, extra: 'metal' },
  { kind: ['bola', 'racimo'], fire: [1, 0.28, 0.06], smoke: [0.2, 0.14, 0.15], heat: 1.25, dens: 1, rise: 3, extra: 'metal' },
  { kind: ['bola', 'racimo'], fire: [1, 0.44, 0.1], smoke: [0.3, 0.32, 0.26], heat: 1.05, dens: 1, rise: 4.5, extra: 'motas' },
  { kind: ['vacio'], fire: [1, 0.72, 0.42], smoke: [0.42, 0.42, 0.44], heat: 0.95, dens: 0.5, rise: 0, extra: 'chispas' },
  { kind: ['bola', 'racimo'], fire: [1, 0.45, 0.12], smoke: [0.8, 0.86, 0.94], heat: 1, dens: 0.95, rise: 3.5, extra: 'nieve' },
];

export class Blasts {
  mesh: THREE.InstancedMesh; private c: Card[] = []; private A = new Float32Array(N * 4); private B = new Float32Array(N * 4); private C = new Float32Array(N * 4); private D = new Float32Array(N * 4); private attrs: THREE.InstancedBufferAttribute[] = []; private h = 0; private L: Card[] = []; fire = uniform(new THREE.Color(1, 0.4, 0.1)); smoke = uniform(new THREE.Color(0.3, 0.3, 0.3)); private tibio = uniform(new THREE.Color(3.3, 0.9, 0.13)); private vivo = uniform(new THREE.Color(10, 4.6, 1.1)); private blanco = uniform(new THREE.Color(26, 18, 8)); amb = uniform(new THREE.Color(0.3, 0.35, 0.45)); sunK = uniform(3); private up = uniform(new THREE.Vector3(0, 1, 0)); private ex = uniform(new THREE.Vector3(1, 0, 0)); private ez = uniform(new THREE.Vector3(0, 0, 1)); pull = new THREE.Vector3(); fl: Flavor = FLAVORS[0]!;
  texs: THREE.Texture[] = []; static async load(): Promise<Blasts> {
    const base = import.meta.env.BASE_URL + 'fx/', px = async (n: string, S: number) => { const b = await bytes(base + n, S); return new Uint32Array(b.buffer, b.byteOffset, b.byteLength / 4); }, tab = await insiste(async () => (await fetch(base + 'blast.json')).json()) as Tab, n = KINDS.length;
    // la opacidad viaja en el hueco del alfa del calor, y la luz de abajo en el de las otras tres: seis lecturas por punto en vez de ocho
    const l = new Uint32Array(1024 * 1024 * n), e = new Uint32Array(2048 * 2048 * n), m = new Uint32Array(512 * 512 * n);
    const una = (i: number) => Promise.all(['l', 'e', 'o', 'm'].map((s) => px(`${KINDS[i]}_${s}.webp`, s === 'l' ? 1024 : s === 'm' ? 512 : 2048))).then(([a, b, o, c]) => { const E = e.subarray(i * 4194304), L = l.subarray(i * 1048576); for (let j = 0; j < 4194304; j++) E[j] = (b![j]! & 0xffffff) | (o![j]! << 24); for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) { const j = y * 1024 + x, q = y * 4096 + x * 2; L[j] = (a![j]! & 0xffffff) | ((((o![q]! & 0xff00) + (o![q + 2049]! & 0xff00)) << 15) & 0xff000000); } m.set(c!, i * 262144); });
    for (let i = 0; i < n; i += 2) await Promise.all([una(i), i + 1 < n && una(i + 1)]); // de dos en dos: las planchas tardan más en descodificarse que un PNG
    const arr = (a: Uint32Array, S: number) => { const t = new THREE.DataArrayTexture(new Uint8Array(a.buffer), S, S, n); t.format = THREE.RGBAFormat; t.colorSpace = THREE.NoColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }, d = new THREE.DataTexture(new Uint8Array((await px('detalle.png', 256)).buffer), 256, 256); d.wrapS = d.wrapT = THREE.RepeatWrapping; d.minFilter = THREE.LinearMipmapLinearFilter; d.magFilter = THREE.LinearFilter; d.generateMipmaps = true; d.needsUpdate = true;
    return new Blasts(arr(l, 1024), arr(e, 2048), arr(m, 512), d, tab);
  }
  constructor(TL: THREE.DataArrayTexture, TE: THREE.DataArrayTexture, TM: THREE.DataArrayTexture, TD: THREE.Texture, tab: Tab) {
    this.texs = [TL, TE, TM, TD]; for (let i = 0; i < N; i++) this.c.push({ on: false, k: 0, t: 0, dur: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), size: 1, rot: 0, flip: 1, heat: 1, dens: 1, drag: 1, soot: 1, rise: 1, d: 0 });
    const g = new THREE.PlaneGeometry(2, 2) as THREE.BufferGeometry; [['aA', this.A], ['aB', this.B], ['aC', this.C], ['aD', this.D]].forEach(([n, a]) => { const q = new THREE.InstancedBufferAttribute(a as Float32Array, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n as string, q); this.attrs.push(q as THREE.InstancedBufferAttribute); });
    const liso = () => Array.from({ length: F }, () => new THREE.Vector4(0.75, 0, 0.75, 1)), T: V = uniformArray([...KINDS.flatMap((k) => tab[k].map(([w, c, h, q]) => new THREE.Vector4(w, c, h ?? w, q ?? 0.4))), ...liso(), ...liso()], 'vec4'), M: V = uniformArray(MODO.map((m, i) => new THREE.Vector4(m[0], m[1], i < DEST ? tab[`${KINDS[i]!}_v`] : 0, 0)), 'vec4');
    // a: sitio y tamaño; b: tipo, fotograma, giro, espejo; c: calor, densidad, hollín, edad; d: de dónde viene la luz de los fogonazos y cuánta
    const a: V = attribute('aA', 'vec4'), b: V = attribute('aB', 'vec4'), c: V = attribute('aC', 'vec4'), dl: V = attribute('aD', 'vec4'), mat = new THREE.MeshBasicNodeMaterial(); mat.transparent = true; mat.depthWrite = false; mat.depthTest = true; mat.fog = false; mat.side = THREE.DoubleSide; mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor; mat.blendEquation = THREE.AddEquation; // sin `premultipliedAlpha`: el color ya sale multiplicado, y three lo haría otra vez (el fogonazo, con alfa 0, no se veía nunca)
    const k: V = floor(b.x.add(0.5)), f0: V = floor(b.y), K: V = M.element(int(k)), w0: V = T.element(int(k.mul(F).add(f0))), w1: V = T.element(int(k.mul(F).add(min(f0.add(1), F - 1)))), q: V = uv(), lo = min(w0.y.sub(w0.z), w1.y.sub(w1.z)), hi = max(w0.y.add(w0.z), w1.y.add(w1.z));
    // la tarjeta se ciñe a la ventana de sus dos fotogramas: no se pinta aire. Mira a la cámara con el pie abajo, o se tumba en la pista (anillo)
    const pt: V = vec2(q.x.sub(0.5).mul(2).mul(max(w0.x, w1.x)), mix(lo, hi, q.y)), vp: V = cameraViewMatrix.mul(vec4(a.xyz, 1)), u2: V = normalize(cameraViewMatrix.mul(vec4(this.up, 0)).xy.add(vec2(0, 1e-4))), cs = cos(b.z), sn = sin(b.z), ay: V = u2.mul(cs).add(vec2(u2.y, u2.x.negate()).mul(sn.negate())), ax: V = vec2(ay.y, ay.x.negate()), of: V = pt.mul(a.w.div(0.75)), eje = (d: V): V => { const w: V = cameraViewMatrix.mul(vec4(d, 0)).xyz; return vec3(dot(w.xy, ax).mul(b.w), dot(w.xy, ay), w.z); };
    // ¿hay pista bajo el pie? Si detrás de ese punto no hay nada cerca, las llamas sueltas no salen y las demás se deshacen por abajo
    const pr: V = cameraProjectionMatrix.mul(vec4(vp.xyz, 1)), su: V = pr.xy.div(pr.w).mul(vec2(0.5, -0.5)).add(0.5), hueco = vp.z.sub(perspectiveDepthToViewZ(sceneDepth.sample(clamp(su, 0.002, 0.998)).level(0).r, cameraNear, cameraFar)).mul(uDepthOn), hay: V = max(step(hueco, vp.z.negate().mul(0.16).add(7)), step(K.x, 0.5));
    mat.vertexNode = Fn(() => { const fl: V = cameraViewMatrix.mul(vec4(this.ex.mul(of.x).add(this.ez.mul(of.y)), 0)).xyz, car = vec3(ax.mul(of.x.mul(b.w)).add(ay.mul(of.y)), min(a.w.mul(K.y), vp.z.negate().mul(0.3))); return cameraProjectionMatrix.mul(vec4(vp.xyz.add(mix(car, fl, step(1.5, K.x)).mul(max(hay, max(step(k, 5.5), step(6.5, k))))), 1)); })();
    const vk: V = varying(k), P: V = varying(pt), W0: V = varying(w0), W1: V = varying(w1), vf: V = varying(vec4(f0, fract(b.y), K.z, hay)), vc: V = varying(c), S1: V = varying(eje(uSun)), S2: V = varying(vec4(eje(dl.xyz), dl.w)), vz: V = varying(vp.z), vs: V = varying(vec3(a.w, b.z.mul(3.7).add(b.w.mul(0.31)), log2(vp.z.negate().max(1).mul(340).div(a.w.mul(cameraProjectionMatrix.element(1).y).mul(screenSize.y)))));
    mat.fragmentNode = Fn(() => {
      const res: V = vec4(0).toVar(), z: V = sceneZ(vz).toVar(), ft: V = vf.y, near = smoothstep(1.5, 9, vz.negate()), haze = exp(vz.mul(0.0006)), D = (u: V, l: V): V => texture(TD, u).level(max(l, 0)), sd: V = vec2(vs.y, vs.y.mul(1.7).add(0.3));
      If(vk.greaterThan(DEST + 0.5), () => {
        // onda de presión a ras de pista: polvo en anillo, y solo donde hay suelo debajo
        const r: V = length(P).div(0.75).toVar(), an = atan(P.y, P.x).mul(0.4775), n: V = D(vec2(an.mul(2), r.mul(0.7).sub(vc.w.mul(0.9))).add(sd), float(1)).z, n2: V = D(vec2(an.mul(5), r.mul(1.6).sub(vc.w.mul(1.4))).add(sd), float(1)).z, ban = smoothstep(0.42, 0.93, r).mul(smoothstep(1, 0.93, r)), lib = step(2, vc.z), so = max(smoothstep(5, 1.2, abs(z)), lib.mul(0.55)).mul(near).mul(haze), al: V = ban.mul(n.mul(0.9).add(n2.mul(0.6)).sub(0.2)).mul(vc.y).mul(so).clamp(0, 0.9), fil = smoothstep(0.86, 0.95, r).mul(smoothstep(1, 0.95, r)).mul(vc.x).mul(so);
        res.assign(vec4(this.smoke.mul(vc.z.sub(lib.mul(2))).mul(this.amb.add(uFogSun.mul(this.sunK).mul(0.5))).mul(al).add(this.fire.mul(vec3(7, 5, 4)).mul(fil.mul(n.add(0.2)))), al));
      }).ElseIf(vk.greaterThan(DEST - 0.5), () => {
        // fogonazo: núcleo blanco y púas desiguales; dos o tres fotogramas y fuera. Cuanto más ocupa en pantalla, más flojo: enciende el aire sin tapar la pista
        const r: V = length(P).div(0.75).toVar(), an = atan(P.y, P.x).mul(0.15916), n: V = D(vec2(an.mul(3), sd.x), float(0)).x, n2: V = D(vec2(an.mul(1), sd.y), float(0)).y, pua = smoothstep(0.42, 0.95, n.mul(0.6).add(n2.mul(0.55))), ex = exp(r.mul(r).mul(-15)).mul(1.9).add(exp(r.mul(mix(float(11), float(2.6), pua)).negate()).mul(0.75)).mul(smoothstep(1, 0.5, r)).mul(float(0.13).div(max(1, vs.x.div(vz.negate().max(1)).mul(6))));
        res.assign(vec4(mix(this.vivo, this.blanco.mul(1.2), smoothstep(0.1, 0.7, ex)).mul(ex).mul(vc.x).mul(haze), 0));
      }).Else(() => {
        const wm: V = mix(W0, W1, ft), qn: V = P.sub(vec2(0, wm.y)).div(wm.x), g1: V = D(qn.mul(0.42).add(sd), vs.z.sub(wm.x.mul(2).log2()).add(-1.2)).toVar(), g2: V = D(qn.mul(1.15).add(sd.yx), vs.z.sub(wm.x.mul(2).log2()).add(0.2)).toVar(), lay = int(vk), i1 = min(vf.x.add(1), F - 1);
        const at = (i: V, w: V, d: V): V => { const u: V = clamp(P.sub(vec2(0, w.y)).div(vec2(w.x, w.z).mul(2)).add(0.5).add(d), 0.004, 0.996); return vec2(mod(i, G), floor(i.div(G))).add(vec2(u.x, u.y.oneMinus())).div(G); }, S = (t: THREE.Texture, u: V): V => texture(t, u).depth(lay).level(0), mv = (i: V, w: V): V => S(TM, at(i, w, vec2(0))).xy.sub(0.502).mul(vf.z).div(vec2(w.x, w.z)), inb = (w: V) => { const r: V = abs(P.sub(vec2(0, w.y)).div(vec2(w.x, w.z))); return smoothstep(1, 0.93, max(r.x, r.y)); };
        // el grano deforma un poco la lectura: el borde se riza en vez de verse borroso
        const wob: V = g1.xy.sub(0.5).mul(0.03).add(g2.xy.sub(0.5).mul(0.016)), u0: V = at(vf.x, W0, wob.sub(mv(vf.x, W0).mul(ft))).toVar(), u1: V | null = MOVIL ? null : at(i1, W1, wob.add(mv(i1, W1).mul(ft.oneMinus()))).toVar() /* en Móvil, un fotograma llevado por su movimiento en vez de dos fundidos: cinco lecturas menos */, b0 = MOVIL ? inb(W0) : inb(W0).mul(ft.oneMinus()), b1 = MOVIL ? float(0) : inb(W1).mul(ft), dos = (t: THREE.Texture): V => (u1 ? S(t, u0).mul(b0).add(S(t, u1).mul(b1)) : S(t, u0).mul(b0)), e: V = dos(TE).toVar();
        const gr: V = g1.z.mul(0.55).add(g2.z.mul(0.45)).toVar(), o: V = e.w.add(gr.sub(0.5).mul(e.w).mul(e.w.oneMinus()).mul(1.7)).clamp(0, 1).toVar(), h: V = e.z.mul(vc.x).mul(gr.mul(0.85).add(0.6)).toVar(), al: V = max(o.mul(vc.y), smoothstep(0.03, 0.3, h).mul(o)).clamp(0, 1).toVar();
        If(al.lessThan(0.004), () => { Discard(); });
        const l: V = dos(TL).toVar(), seis = (d: V): V => l.x.mul(max(d.x, 0)).add(l.y.mul(max(d.x.negate(), 0))).add(l.z.mul(max(d.y, 0))).add(l.w.mul(max(d.y.negate(), 0))).add(e.x.mul(max(d.z, 0))).add(e.y.mul(max(d.z.negate(), 0)));
        // humo: sol, aire y el fogonazo más fuerte que tenga cerca, que lo enciende por su lado
        const alb: V = this.smoke.mul(vc.z).mul(gr.mul(0.7).add(0.65)), ar = mix(wm.w, float(0), smoothstep(0.1, 0.9, vc.w)), lit: V = alb.mul(uFogSun.mul(0.5).add(vec3(0.5)).mul(seis(S1)).mul(this.sunK).add(this.amb.mul(l.z.mul(0.62).add(l.x.add(l.y).mul(0.13)).add(e.x.mul(0.1))))).add(alb.add(0.04).mul(this.fire.mul(vec3(1, 0.9, 0.8))).mul(seis(S2).mul(S2.w).add(ar.mul(vc.x).mul(e.x.add(l.w)).mul(1.1))));
        // fuego: rojo apagado donde ya se ha enfriado, naranja, y blanco amarillento donde asoma lo de dentro
        const ti: V = this.fire, fc: V = mix(mix(mix(ti.mul(ti).mul(0.55).mul(smoothstep(0.02, 0.2, h)), this.tibio, smoothstep(0.13, 0.42, h)), this.vivo, smoothstep(0.4, 0.86, h)), this.blanco, smoothstep(0.8, 1.3, h)).mul(e.x.mul(0.5).add(0.62));
        // por el hueco de la pista que viene se abre enseguida: siempre se ve dónde pisar
        const pi: V = P.y.div(wm.z).mul(0.5), ab = enVentana(vz).mul(smoothstep(0.1, 0.42, vc.w)).mul(0.84).oneMinus(), fin: V = smoothstep(0, 1, clamp(z.div(max(vs.x.mul(0.35), 0.4)), 0, 1)).mul(near).mul(ab).mul(b0.add(b1)).mul(max(step(vk, 3.5), mix(smoothstep(0.02, 0.42, pi.add(gr.mul(0.2)).sub(0.1)), smoothstep(-0.01, 0.1, pi.add(gr.mul(0.07)).sub(0.035)), vf.w)));
        res.assign(vec4(mix(uFogCol.mul(al), lit.mul(al).mul(smoothstep(0.1, 0.7, h).oneMinus()).add(fc), haze).mul(fin), al.mul(fin)));
      });
      return res;
    })();
    this.mesh = new THREE.InstancedMesh(g, mat, N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'explosiones'; const I = new THREE.Matrix4(); for (let i = 0; i < N; i++) this.mesh.setMatrixAt(i, I);
  }
  world(w: number) { this.fl = FLAVORS[w]!; this.fire.value.setRGB(...this.fl.fire); this.smoke.value.setRGB(...this.fl.smoke); { const [r, g, b] = this.fl.fire, frio = b > r; this.tibio.value.setRGB(r * (frio ? 1.4 : 3), g * (frio ? 2.4 : 1.6), b * (frio ? 3 : 0.9)); this.vivo.value.setRGB(r * (frio ? 14 : 11), g * (frio ? 12 : 10), b * (frio ? 12 : 8)); if (frio) this.blanco.value.setRGB(15, 21, 27); else this.blanco.value.setRGB(26, 18, 8); } for (const c of this.c) c.on = false; for (const l of this.luz) l.k = 0; this.cola.length = this.com.length = 0; this.gran = -99; }
  /** Estallidos pendientes de una cadena. */
  private cola: { t: number; f: () => void }[] = []; luego(t: number, f: () => void) { if (this.cola.length < 60) this.cola.push({ t, f }); }
  /** Al reaparecer, repetir o salir: lo que quedaba por estallar ya no estalla (el final del Caudillo se colocaba delante de la nave recién salida). Lo que ya arde se apaga solo. */
  corta() { this.cola.length = 0; this.gran = -99; }
  /** Fogonazos recientes, que encienden el humo de alrededor. */
  private luz = Array.from({ length: 6 }, () => ({ p: new THREE.Vector3(), k: 0 })); private li = 0; destello(p: P3, k: number) { const l = this.luz[this.li++ % 6]!; l.p.copy(p); l.k = k; }
  /** Chatarra ardiendo que deja estela: sigue a un trozo de `Debris`. */
  private com: { D: Debris; P: Particles; i: number; k: number; p: P3 }[] = []; cometa(X: Ctx, p: P3, v: P3, k: number) { if (this.com.length > 13) return; const i = X.D.h; X.D.burst(p, v, 1, 0.01, k, 0.1, true); X.D.life[i] = 3.4; X.D.hot[i] = 0; this.com.push({ D: X.D, P: X.P, i, k, p: p.clone() }); }
  /** Reloj y última explosión gigante: lo que reviente a su lado justo después se suma a ella en vez de repetirla. */
  reloj = 0; P?: Particles; /** Cómo se mueve la nave, sacado del punto de pista que pisa. */ paso = new THREE.Vector3(); private piso = new THREE.Vector3(); gran = -99; granP = new THREE.Vector3(); giro = 0;
  /** Una tarjeta: `size` es el radio en metros cuando ha terminado de crecer. */
  add(kind: Kind | 'destello' | 'anillo', p: P3, v: P3, size: number, dur: number, o: { heat?: number; dens?: number; drag?: number; soot?: number; from?: number; turn?: number; rise?: number } = {}) { let c = this.c[this.h]!; for (let i = 0; i < 12 && c.on && c.t < c.dur * 0.7; i++) { this.h = (this.h + 1) % N; c = this.c[this.h]!; } this.h = (this.h + 1) % N; const grande = kind !== 'anillo' && size > 1.8; VT.copy(p); if (grande) echaFuera(VT, size); const tapa = grande && pisaVentana(VT, size); c.on = true; c.k = kind === 'destello' ? DEST : kind === 'anillo' ? ANILLO : KINDS.indexOf(kind); const suelo = MODO[c.k]![0] > 0; c.t = (o.from ?? 0) * dur; c.dur = tapa ? Math.min(dur, 0.5) : dur; c.p.copy(VT); c.v.copy(v); c.size = size; c.rot = (Math.random() - 0.5) * (o.turn ?? (suelo ? 0.12 : 0.7)); c.flip = Math.random() < 0.5 ? -1 : 1; c.heat = (o.heat ?? 1) * (tapa ? 0.55 : 1); c.dens = (o.dens ?? 1) * (tapa ? 0.5 : 1); c.drag = o.drag ?? 1.2; c.soot = o.soot ?? 1; c.rise = o.rise ?? (suelo ? 0 : 1); }
  update(dt: number, up: P3, cam: P3) {
    this.reloj += dt; for (let i = this.cola.length - 1; i >= 0; i--) { const q = this.cola[i]!; if ((q.t -= dt) <= 0) { this.cola.splice(i, 1); q.f(); } }
    this.up.value.copy(up); this.ex.value.set(0, 0, 1).cross(up); if (this.ex.value.lengthSq() < 0.1) this.ex.value.set(1, 0, 0).cross(up); this.ex.value.normalize(); this.ez.value.copy(this.ex.value).cross(up);
    const lz = this.luz; for (const l of lz) l.k = l.k < 0.03 ? 0 : l.k * Math.exp(-6.5 * dt); this.estelas(dt);
    const L = this.L, Q = this.P; L.length = 0; if (Q && dt > 0) { VT.subVectors(Q.planeP.value, this.piso); this.piso.copy(Q.planeP.value); if (Q.planeOn.value > 0.5 && VT.lengthSq() > 0.01 && VT.lengthSq() < 36) this.paso.copy(VT).divideScalar(dt); } for (const c of this.c) { if (!c.on) continue; c.t += dt; if (c.t >= c.dur) { c.on = false; continue; } c.v.multiplyScalar(Math.exp(-c.drag * dt)).addScaledVector(up, this.fl.rise * c.rise * dt).addScaledVector(this.pull, dt); c.p.addScaledVector(c.v, dt); if (MODO[c.k]![0] === 1 && Q && Q.planeOn.value > 0.5) { const N = Q.planeN.value, h = VT.subVectors(c.p, Q.planeP.value).dot(N); if (Math.abs(h) < 3) c.p.addScaledVector(N, -h * (1 - Math.exp(-5 * dt))); } c.d = c.p.distanceToSquared(cam) * (c.k === DEST ? 0.6 : 1); L.push(c); }
    L.sort(LEJOS); const { A, B, C, D } = this; for (let n = 0; n < L.length; n++) {
      const c = L[n]!, u = c.t / c.dur, m = MODO[c.k]!, i = n * 4, f = u < m[3] ? m[2] * Math.pow(u / m[3], m[4]) : m[2] + ((m[5] - m[2]) * (u - m[3])) / (1 - m[3]), e = Math.min(1, (1 - u) * (c.size < 5 ? 1.8 : 2.6));
      A[i] = c.p.x; A[i + 1] = c.p.y; A[i + 2] = c.p.z; A[i + 3] = c.k === ANILLO ? c.size * (0.12 + 0.88 * (1 - Math.pow(1 - u, 2.6))) : c.k === DEST ? c.size * (1 + u * 0.5) : c.size * 2 * (1 - 0.42 * Math.exp(-c.t * 11)); B[i] = c.k; B[i + 1] = Math.min(f, F - 1.01); B[i + 2] = c.rot; B[i + 3] = c.flip;
      C[i] = c.k === ANILLO ? c.heat * Math.max(0, 1 - u * 3.4) : c.k === DEST ? c.heat * (1 - u * u) : c.heat * this.fl.heat * (1 - 0.3 * u + 0.5 * Math.exp(-c.t * 8)); C[i + 1] = c.dens * (c.k === ANILLO ? 1 - u : this.fl.dens * e * (c.k < 3 ? 1 + 1.3 * u : 1.15)); C[i + 2] = c.soot; C[i + 3] = c.t;
      let x = 0, y = 0, z = 0, w = 0; for (const l of lz) { if (!l.k) continue; const dx = l.p.x - c.p.x, dy = l.p.y - c.p.y, dz = l.p.z - c.p.z, r2 = dx * dx + dy * dy + dz * dz, q = l.k / (1 + r2 * 0.006), s = q / Math.sqrt(r2 + 1); x += dx * s; y += dy * s; z += dz * s; w += q; } const r = Math.hypot(x, y, z) || 1; D[i] = x / r; D[i + 1] = y / r; D[i + 2] = z / r; D[i + 3] = w;
    }
    this.mesh.count = Math.max(1, L.length); if (!L.length) A[3] = 0; for (const a of this.attrs) a.needsUpdate = true;
  }
  private estelas(dt: number) { for (let j = this.com.length - 1; j >= 0; j--) { const c = this.com[j]!, p = c.D.p[c.i]!, v = c.D.v[c.i]!, l = c.D.life[c.i]!; if (l < 0.5 || p.distanceToSquared(c.p) > 40) { this.com.splice(j, 1); continue; } c.p.copy(p); const q = Math.min(1, l * 0.45); VT.copy(v).multiplyScalar(0.3); c.P.emit({ p, n: 420 * dt, v: VT.clone(), vel: 1.2, spread: 0.22 * c.k, color: TIZNE, alpha: 0.5, size: 0.75 * c.k, life: 1.5, drag: 1.6, grav: -1 }); c.P.emit({ p, n: 620 * dt * q, v: VT.clone().multiplyScalar(2), vel: 1.2, spread: 0.2 * c.k, color: LLAMA, size: 0.5 * c.k, life: 0.4, drag: 1 }); } }
}
const LEJOS = (a: Card, b: Card) => b.d - a.d, VT = new THREE.Vector3(), TIZNE = new THREE.Color(0.05, 0.045, 0.04), LLAMA = new THREE.Color(12, 4, 0.7);

export interface Ctx { P: Particles; D: Debris; shock(p: P3, k: number): void; glow(p: P3, c: number, i: number): void; /** Petardazo de una cadena: sonido y temblor cortos. */ pop?(p: P3, k: number): void }
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b), rr = (a: number, b: number) => a + Math.random() * (b - a), vec = () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2), BLANCO = C(24, 17, 9), CHISPA = C(12, 5.4, 1.5), ASCUA = C(9, 2.6, 0.35), GRUMO = C(17, 6.5, 1.1);
/** Punto de la pista bajo una explosión, si la hay cerca: usa el plano del suelo de la nave, que de lejos se desvía un poco. */
const pie = (X: Ctx, p: P3, U: P3): P3 | null => { if (X.P.planeOn.value < 0.5) return null; const h = p.clone().sub(X.P.planeP.value).dot(X.P.planeN.value); return h > 4.5 || h < -5 ? null : p.clone().addScaledVector(U, -Math.min(2.2, Math.max(0.6, h + 0.3))); };
/** Lo que vende el golpe: fogonazo de dos o tres fotogramas, luz en la pista y en el humo vecino, chispas finas y goterones que rebotan. */
function golpe(B: Blasts, X: Ctx, p: P3, k: number, c: P3, r: number, U: P3, air: boolean) {
  B.P = X.P; B.add('destello', p, c, r * 2.5, 0.055, { heat: 1.3, turn: 6 }); B.destello(p, 5 * Math.sqrt(k)); const g = air ? 0 : 22;
  X.P.emit({ p, n: 420 * k, v: c, vel: 32 + k * 7, spread: 0.6, color: CHISPA, size: 0.055, life: 0.9, grav: g, drag: 0.8, stretch: 0.03 }); X.P.emit({ p, n: 70 * k, v: c.clone().addScaledVector(U, 7), vel: 20 + k * 3, spread: 0.6, color: GRUMO, size: 0.13, life: 1.9, grav: air ? 0 : 27, drag: 0.12, stretch: 0.022 });
}
/** Una cadena de petardazos: cada uno con su sitio, su tamaño, su fogonazo y su sonido. */
function petardo(B: Blasts, X: Ctx, t: number, q: P3, z: number, c: P3, U: P3, kind: Kind, k: number, air: boolean) {
  B.luego(t, () => { const a = q.addScaledVector(c, t * 0.93); B.add(kind, a, c.clone().addScaledVector(U, 3), z, rr(0.95, 1.35), { drag: 0.7, soot: 0.26, heat: rr(0.95, 1.2) }); B.add('destello', a, c, z * 1.6, 0.05, { turn: 6 }); B.destello(a, 2.6); X.P.emit({ p: a, n: 160, v: c, vel: 24, spread: 0.4, color: CHISPA, size: 0.055, life: 0.8, grav: air ? 0 : 20, drag: 0.8, stretch: 0.03 }); X.pop?.(a, k); });
}
/** Fuego que corre por la pista detrás de los restos: prende tramo a tramo. */
function reguero(B: Blasts, X: Ctx, g: P3, c: P3, n: number, z: number, U: P3) {
  const lado = c.clone().cross(U).normalize(); for (let i = 0; i < n; i++) { const t = 0.1 + i * 0.065, q = g.clone().addScaledVector(c, t * (1 - t * 0.22)).addScaledVector(lado, Math.sin(i * 1.7) * z * 0.35 + rr(-0.3, 0.3)); B.luego(t, () => { B.add('llama', q, new THREE.Vector3(), z * rr(0.75, 1.2) * (1 - i / (n * 2.2)), rr(1.7, 2.5), { soot: 0.2, heat: rr(0.9, 1.15), drag: 9 }); X.P.emit({ p: q, n: 24, v: U.clone().multiplyScalar(4), vel: 3, spread: 0.7, color: ASCUA, size: 0.07, life: 1.6, drag: 0.8, grav: -2 }); if (i % 3 === 0) lightUp(q, 5, B.fl.fire); }); }
}
/** Onda de presión a ras de pista: el anillo dibujado en el suelo y el polvo que levanta y empuja delante. */
function onda(B: Blasts, X: Ctx, g: P3, c: P3, r: number, k: number, U: P3) {
  B.add('anillo', g.clone().addScaledVector(U, 0.7), c.clone().multiplyScalar(0.92), r, 0.5, { heat: 1.1, dens: 1.25, soot: 1.5, drag: 0.5 }); const F = c.lengthSq() > 1 ? c.clone().normalize() : new THREE.Vector3(1, 0, 0).cross(U).normalize(), l = F.clone().cross(U).normalize(), [a, b, d] = B.fl.smoke, col = C(a, b, d).multiplyScalar(0.75).addScalar(0.12), n = 18;
  for (let i = 0; i < n; i++) { const w = ((i + Math.random()) / n) * Math.PI * 2, q = F.clone().multiplyScalar(Math.cos(w)).addScaledVector(l, Math.sin(w)); X.P.emit({ p: g.clone().addScaledVector(q, r * 0.14).addScaledVector(U, 0.5), n: 26 + 12 * k, v: c.clone().multiplyScalar(0.95).addScaledVector(q, 25 + 7 * k).addScaledVector(U, 1), vel: 4.5, spread: 1.5, color: col, alpha: 0.2, size: 0.7 + 0.12 * k, life: 0.8, drag: 2.3 }); }
}
/** Lo que cada mundo añade a la fiesta. */
function clima(X: Ctx, f: Flavor, p: P3, k: number, c: P3, U: P3) {
  const e = f.extra; if (e === 'nieve') X.P.emit({ p, n: 420 * k, v: c.clone().multiplyScalar(0.85).addScaledVector(U, 7), vel: 15, spread: 1.6, color: C(0.7, 0.8, 0.95), alpha: 0.2, size: 0.4, life: 1.6, grav: 9, drag: 1.4 }); else if (e === 'metal') X.P.emit({ p, n: 300 * k, v: c.clone().addScaledVector(U, 9), vel: 13, spread: 0.8, color: C(16, 6, 1), size: 0.17, life: 1.5, grav: 26, drag: 0.4, stretch: 0.02 }); else if (e === 'agua') X.P.emit({ p, n: 520 * k, v: c.clone().multiplyScalar(0.85).addScaledVector(U, 8), vel: 13, spread: 1.8, color: C(0.4, 0.48, 0.6), alpha: 0.12, size: 0.13, life: 1.1, grav: 22, drag: 0.8, stretch: 0.02 }); else if (e === 'chispas') X.P.emit({ p, n: 420 * k, v: c, vel: 26, spread: 0.4, color: C(3, 6, 12), size: 0.05, life: 1.3, drag: 0.1, stretch: 0.03 }); else if (e === 'esporas') X.P.emit({ p, n: 90 * k, v: c.clone().addScaledVector(U, 3), vel: 9, spread: 2, color: C(1, 4.4, 3.8), size: 0.11, life: 2.2, drag: 1.4 }); else if (e === 'motas') X.P.emit({ p, n: 220 * k, v: c.clone().addScaledVector(U, 6), vel: 12, spread: 1.4, color: C(5, 1.6, 4.6), size: 0.08, life: 2, drag: 0.9, grav: -4 });
}
/** Brasas que se quedan flotando un rato donde reventó. */
const brasas = (X: Ctx, p: P3, k: number, r: number, c: P3, U: P3) => X.P.emit({ p, n: 90 * k, v: c.clone().multiplyScalar(0.45).addScaledVector(U, 4), vel: 6, spread: r * 0.45, color: ASCUA, size: 0.075, life: 3.2, drag: 0.9, grav: -1.2 });

/** Explosión completa por capas. `k` va de 0,4 (un obús) a 4 (caudillo); `v` es la velocidad que hereda. El tamaño y el sitio deciden la receta, y nunca salen dos seguidas iguales. */
export function detonate(B: Blasts, X: Ctx, p: P3, k: number, v: P3, U: P3) { marcas.crater(p, k);
  const r = 8.4 * Math.pow(k, 0.6), q0 = p.clone(), fuera = echaFuera(q0, r); if (fuera) p = q0; /* fuera de la calzada que viene: revienta al lado, igual de grande */ const f = B.fl, c = v.clone().multiplyScalar(0.82), air = f.kind[0] === 'vacio', g = air || fuera ? null : pie(X, p, U), n = ++B.giro, pick = (): Kind => (Math.random() < 0.78 ? f.kind[(n + 1) % f.kind.length]! : f.kind[n % f.kind.length]!);
  if (k < 3.6 && B.reloj - B.gran < 1.5 && p.distanceTo(B.granP) < 60) { petardo(B, X, rr(0.05, 0.9), p.clone(), r * 0.8, c, U, pick(), k, air); return; } // ya hay una gigante en marcha: se suma a ella
  if (k >= 3.6) { gigante(B, X, p, k, c.multiplyScalar(1.16), r, U, g, air); return; } // viaja casi a nuestro paso: hay que poder verla
  golpe(B, X, p, k, c, r, U, air); let m = Math.min(4, 1 + Math.round(k * 1.2));
  if (k >= 1.6 && !air) {
    // camión, buitre: hongo de combustible con falda de gasolina
    B.add('hongo', g ?? p.clone().addScaledVector(U, -r * 0.4), c, r * rr(0.84, 0.96), rr(2.8, 3.3), { soot: 0.2, drag: 0.6, heat: 1.12 }); if (g) { B.add('gasolina', g, c.clone().multiplyScalar(0.95), r * 0.44, rr(1.5, 1.9), { soot: 0.13, drag: 0.8 }); reguero(B, X, g, c, 6, r * 0.13, U); } else B.add(pick(), p, c, r * 0.7, 1.5, { soot: 0.2, drag: 0.6 }); for (let i = 0; i < 3; i++) B.cometa(X, p, c.clone().addScaledVector(U, rr(13, 22)).addScaledVector(vec(), 11), rr(0.8, 1.2));
  } else if (g && k >= 0.65) {
    // coche o golpe contra el suelo: llamarada que se extiende, o bola con la llamarada debajo
    const baja = n % 3 !== 0; B.add('gasolina', g, c, r * (baja ? rr(0.46, 0.54) : 0.38), rr(1.6, 2.05), { soot: 0.13, drag: 0.5, heat: 1.15 }); B.add(pick(), p.clone().addScaledVector(U, r * 0.2), c.clone().addScaledVector(U, baja ? 3 : 5), r * (baja ? 0.8 : 1), rr(1.4, 1.7), { soot: 0.2, drag: 0.5, heat: 1.1 }); if (!baja && k > 1) B.add(pick(), p.clone().addScaledVector(vec(), r * 0.4).addScaledVector(U, r * 0.4), c.clone().addScaledVector(U, 6), r * 0.6, rr(1.2, 1.5), { from: 0.03, soot: 0.2, drag: 0.55 }); reguero(B, X, g, c, 3 + Math.round(k * 2.4), r * 0.15, U); if (k > 0.9) B.cometa(X, p, c.clone().addScaledVector(U, rr(11, 18)).addScaledVector(vec(), 9), rr(0.6, 0.9));
  } else {
    B.add(pick(), p, c, r, rr(1.3, 1.6) * Math.pow(k, 0.2), { drag: 0.5, soot: 0.22, heat: 1.05 }); if (k > 0.8) B.add(pick(), p.clone().addScaledVector(vec(), r * 0.35), c.clone().addScaledVector(vec(), 3), r * rr(0.6, 0.8), rr(1.2, 1.6), { from: 0.03, drag: 0.6, soot: 0.22 }); if (!air && k > 0.5) B.add('humo', p.clone().addScaledVector(U, r * 0.35), c.clone().multiplyScalar(0.7).addScaledVector(U, 3), r * 1.1, 2.6, { heat: 0.4, dens: 0.9, drag: 1, from: 0.02, soot: 0.22 }); if (k < 0.8) m--;
  }
  // la cadena cambia de dibujo: racimo alrededor, reguero hacia delante o escalera hacia arriba
  const dib = n % 3, F = c.lengthSq() > 1 ? c.clone().normalize() : vec().normalize(); let t = 0; for (let i = 0; i < m; i++) { t += rr(0.07, 0.17); const q = p.clone().addScaledVector(vec(), r * (dib ? 0.35 : 0.75)); if (dib === 1) q.addScaledVector(F, (i + 1) * r * 0.42); else q.addScaledVector(U, r * (dib === 2 ? 0.3 + i * 0.34 : rr(0, 0.35))); petardo(B, X, t, q, r * rr(0.28, 0.5), c, U, pick(), k, air); }
  if (g && k > 0.8) onda(B, X, g, c, r * 1.9, k, U);
  brasas(X, p, k, r, c, U); clima(X, f, p, k, c, U);
  X.D.burst(p, c.clone().addScaledVector(U, 7), Math.round(10 + 9 * k), 13 + k * 2, 0.6 + 0.16 * k, 0.8 + k * 0.4, true); X.shock(p, k); X.glow(p, new THREE.Color(...f.fire).lerp(C(1, 0.8, 0.5), 0.12).getHex(), 620 * Math.sqrt(k)); lightUp(p, 23 * Math.sqrt(k), f.fire); if (!air) scorch(g ?? p, r * 0.5);
}
/** Muerte del Caudillo, por fases: fogonazo y anillo; estallidos encadenados de punta a punta del casco; hongo; y lluvia de chatarra ardiendo. */
function gigante(B: Blasts, X: Ctx, p: P3, k: number, c: P3, r: number, U: P3, g: P3 | null, air: boolean) {
  p = p.clone(); /* se usa hasta 0,7 s después, y suele llegar de la rueda de vectores prestados: para entonces ya es otro punto */ const f = B.fl, F = c.lengthSq() > 1 ? c.clone().normalize() : new THREE.Vector3(0, 0, -1), lado = F.clone().cross(U).normalize(), otro = f.kind[f.kind.length - 1]!, hex = new THREE.Color(...f.fire).lerp(C(1, 0.8, 0.5), 0.2).getHex(); B.gran = B.reloj; B.granP.copy(p);
  golpe(B, X, p, k, c, r * 1.25, U, air); B.add('anillo', p, c, r * 3, 0.7, { heat: 1.4, dens: 1, soot: 3.4, drag: 0.3 }); X.shock(p, 2.4); X.glow(p, hex, 1500); lightUp(p, 60, f.fire); B.add(f.kind[0]!, p, c, r * 0.8, 1.5, { soot: 0.2, drag: 0.5, heat: 1.15 });
  const T = 0.62; for (let i = 0; i < 8; i++) { const u = i / 7, t = 0.07 + u * T; petardo(B, X, t, p.clone().addScaledVector(F, (u - 0.5) * 20).addScaledVector(lado, (i % 2 ? 1 : -1) * rr(1, 4)).addScaledVector(U, rr(-1, 4)), r * rr(0.34, 0.52), c, U, i % 2 ? otro : f.kind[0]!, k, air); if (i % 3 === 1) B.luego(t, () => lightUp(p.clone().addScaledVector(c, t * 0.93), 34, f.fire)); }
  B.luego(T + 0.12, () => {
    const t = T + 0.12, q = p.clone().addScaledVector(c, t * 0.9), w = c.clone().multiplyScalar(0.98); let s = g ? g.clone().addScaledVector(c, t * 0.9) : null;
    // la pista ha podido girar o caer desde que murió: el final se coloca por delante y a un lado de donde estamos ahora, para verlo entero
    if (!air && X.P.planeOn.value > 0.5 && B.paso.lengthSq() > 400) { const o = X.P.planeP.value, N = X.P.planeN.value, a = B.paso.clone().normalize(), l = a.clone().cross(N).normalize(), d = q.clone().sub(o), x = d.dot(l); q.copy(o).addScaledVector(a, Math.min(66, Math.max(50, d.dot(a)))).addScaledVector(l, (x < 0 ? -1 : 1) * Math.min(19, Math.max(12, Math.abs(x)))).addScaledVector(N, 4); F.copy(a); U = N.clone(); w.copy(B.paso).multiplyScalar(0.95); s = null; } golpe(B, X, q, k, w, r * 1.5, U, air); X.shock(q, 2.6); X.glow(q, hex, 2200); lightUp(q, 80, f.fire); X.pop?.(q, k * 2.5);
    if (air) { B.add('vacio', q, w, r * 1.5, 2.6, { drag: 0.5, heat: 1.2, soot: 0.3 }); B.add('racimo', q, w, r * 0.9, 1.6, { drag: 0.5, heat: 1.2, soot: 0.3 }); } else { B.add('hongo', s ?? q.clone().addScaledVector(U, -r * 0.35), w, r * 0.95, 3.8, { soot: 0.17, drag: 0.36, heat: 1.12 }); if (s) { B.add('gasolina', s, w, r * 0.5, 2.1, { soot: 0.12, drag: 0.4 }); reguero(B, X, s, w, 9, r * 0.1, U); scorch(s, r * 0.6); } else B.add('racimo', q.clone().addScaledVector(F, 8), w, r * 0.6, 1.7, { soot: 0.2, drag: 0.4 }); }
    if (s) onda(B, X, s, w, r * 2.2, k, U); else B.add('anillo', q, w, r * 2.4, 0.6, { heat: 1.2, dens: 0.9, soot: 3.4, drag: 0.4 }); for (let i = 0; i < 11; i++) B.cometa(X, q, w.clone().addScaledVector(U, rr(14, 32)).addScaledVector(lado, rr(-16, 16)).addScaledVector(F, rr(-6, 14)), rr(0.8, 1.7)); brasas(X, q, k * 1.6, r, w, U); clima(X, f, q, k, w, U); X.D.burst(q, w.clone().addScaledVector(U, 9), 34, 20, 1.2, 2.4, true);
  });
  X.D.burst(p, c.clone().addScaledVector(U, 7), 26, 18, 1, 2, true); clima(X, f, p, k * 0.6, c, U);
}
/** Metros que hay entre la tarjeta y lo que tiene detrás: con cero, se funde. */
const sceneZ = (vz: V): V => { const d = sceneDepth.sample(screenUV).r, z = perspectiveDepthToViewZ(d, cameraNear, cameraFar); return mix(float(9), vz.sub(z), uDepthOn); };
