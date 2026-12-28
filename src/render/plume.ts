// Escape de los motores: los dos chorros en un único volumen pequeño que se recorre a pasos. Núcleo casi blanco y corto, cuerpo del color del mundo que se afila, rombos de presión y bordes deshilachados.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { State } from '../sim/types.ts';
import { mulberry } from './geo.ts';
import { sceneDepth, uDepthOn } from './pipeline.ts';
import { shared, sharedArray } from './shared.ts';
const { Fn, If, Loop, abs, cameraFar, cameraNear, cameraPosition, clamp, dot, exp, float, floor, fract, int, interleavedGradientNoise, length, max, min, mix, modelWorldMatrixInverse, normalize, perspectiveDepthToViewZ, positionGeometry, positionView, pow, screenCoordinate, screenUV, select, smoothstep, sqrt, texture3D, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
const { clamp: C, damp: D } = THREE.MathUtils;

/** Ruido que se repite sin costura: lenguas grandes en rojo y hebras finas en verde. */
function lenguas(N = 32): THREE.Data3DTexture {
  const capa = (n: number, sd: number) => { const r = mulberry(sd), q = Float32Array.from({ length: n * n * n }, r), g = (i: number, j: number, k: number) => q[(i % n) + (j % n) * n + (k % n) * n * n]!, s = (x: number) => x * x * (3 - 2 * x); return (x: number, y: number, z: number) => { x *= n; y *= n; z *= n; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = s(x - i), b = s(y - j), c = s(z - k), L = (u: number, v: number, t: number) => u + (v - u) * t; return L(L(L(g(i, j, k), g(i + 1, j, k), a), L(g(i, j + 1, k), g(i + 1, j + 1, k), a), b), L(L(g(i, j, k + 1), g(i + 1, j, k + 1), a), L(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), a), b), c); }; };
  const A = capa(4, 5), B = capa(8, 7), E = capa(8, 9), F = capa(16, 13), v = [new Float32Array(N ** 3), new Float32Array(N ** 3)]; for (let k = 0, o = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const x = (i + 0.5) / N, y = (j + 0.5) / N, z = (k + 0.5) / N; v[0]![o] = A(x, y, z) * 0.62 + B(x, y, z) * 0.38; v[1]![o] = 1 - Math.abs(E(x, y, z) * 2 - 1) * 0.6 - Math.abs(F(x, y, z) * 2 - 1) * 0.4; }
  const d = new Uint8Array(N ** 3 * 2); v.forEach((a, h) => { const s = Float32Array.from(a).sort(), lo = s[Math.floor(s.length * 0.02)]!, hi = s[Math.floor(s.length * 0.98)]!; for (let o = 0; o < a.length; o++) d[o * 2 + h] = C((a[o]! - lo) / (hi - lo), 0, 1) * 255; });
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Plume {
  mesh: THREE.Mesh; /** Boca de cada tobera y hacia dónde sopla (pendiente x, y), en ejes del casco. */ boca = [new THREE.Vector3(-0.26, 0.42, 2.02), new THREE.Vector3(0.26, 0.42, 2.02)]; sopla = [new THREE.Vector2(), new THREE.Vector2()];
  /** Carga del motor, turbo, aire (0 a ras, 1 volando) y largo medio, para luz, toberas y partículas. */ carga = 0; turbo = 0; aire = 0; largo = 1; /** Llamarada de cada lado, de 0 a 1. */ pop = [0, 0]; /** Verdadero el fotograma en que un lado petardea; lo apaga quien pone las chispas. */ estalla = [false, false]; /** Avería de cada lado. */ mal = [0, 0]; /** Frenazo de verdad: palanca atrás o caucho, no el simple perder velocidad. */ frena = false; private tiron = 0; private tq = shared(0); /** Brillo del chorro este fotograma, con su parpadeo. */ luz = 0; color = new THREE.Color(); cola = new THREE.Color();
  private u = Array.from({ length: 10 }, () => new THREE.Vector4()); private lx = { x: 0.5, v: 0 }; private t = 0; private s = 0; private fr = 0; private prox = 0; private antes = { t: 0, s: 0, turbo: false }; private bend = new THREE.Vector2();
  constructor(pasos = 12) {
    const A: V = sharedArray(this.u, 'vec4'), T = lenguas(), box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), m = new THREE.MeshBasicNodeMaterial(); m.name = 'chorro'; m.transparent = true; m.depthWrite = false; m.depthTest = false; m.fog = false; m.side = THREE.BackSide; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; m.premultipliedAlpha = true;
    const E = (i: number): V => A.element(int(i)), caja: V = vec3(positionGeometry.x.mul(2.2), positionGeometry.y.mul(1.9).add(0.42), positionGeometry.z.mul(max(E(4).x, E(5).x).add(0.5)).add(1.85)); m.positionNode = caja;
    const pl: V = varying(caja), ojo: V = varying(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz);
    m.fragmentNode = Fn(() => {
      const o: V = ojo.toVar(), dir: V = normalize(pl.sub(o)).toVar(), lejos = length(pl.sub(o)), zs = perspectiveDepthToViewZ(sceneDepth.sample(screenUV).r, cameraNear, cameraFar), tope = min(lejos, mix(float(99), lejos.mul(zs.div(positionView.z)), uDepthOn)).toVar(), acc: V = vec4(0).toVar(), dz: V = select(abs(dir.z).lessThan(1e-3), float(1e-3), dir.z).toVar();
      const col = E(6).xyz, cola = E(7).xyz, kb = E(6).w, kd = E(7).w, R0 = E(8).x, lam = E(8).y, air = E(8).z, tur = E(8).w, tb = this.tq, scr = E(9).x, kc = E(9).z, Lc = E(9).w, j: V = fract(interleavedGradientNoise(screenCoordinate.xy).add(E(9).y)).toVar();
      Loop({ start: int(0), end: int(2), type: 'int', condition: '<' }, ({ i: k }: V) => {
        const P: V = A.element(k).toVar(), B: V = A.element(k.add(2)).toVar(), S: V = A.element(k.add(4)).toVar(), L: V = S.x, pop: V = S.y, mal: V = S.z;
        // solo se recorre el tramo de rayo que cruza el cilindro que envuelve al chorro
        const e: V = B.xy.add(B.zw.mul(L)), oz = o.z.sub(P.z), q0: V = o.xy.sub(P.xy).sub(e.mul(oz)).toVar(), q1: V = dir.xy.sub(e.mul(dz)).toVar(), Rm = R0.mul(air.mul(0.5).add(1.75)).add(length(B.zw).mul(L).mul(L).mul(0.26)).add(pop.mul(0.24)), a = dot(q1, q1).max(1e-6).toVar(), b = dot(q0, q1).toVar(), ds: V = b.mul(b).sub(a.mul(dot(q0, q0).sub(Rm.mul(Rm)))).toVar();
        If(ds.greaterThan(0).and(L.greaterThan(0.02)), () => {
          const h = sqrt(ds), s0 = oz.negate().div(dz), s1 = L.sub(oz).div(dz), t0 = max(max(b.add(h).negate().div(a), min(s0, s1)), 0.12).toVar(), t1 = min(min(h.sub(b).div(a), max(s0, s1)), tope).toVar();
          If(t1.greaterThan(t0), () => {
            const st = t1.sub(t0).div(pasos).toVar();
            Loop({ start: int(0), end: int(pasos), type: 'int', condition: '<', name: 'n' }, ({ n: i }: V) => {
              const t = t0.add(st.mul(float(i).add(j))), p: V = o.add(dir.mul(t)).toVar(), z: V = p.z.sub(P.z).max(0).toVar(), u: V = z.div(L).min(1).toVar(), v: V = p.xy.sub(P.xy).sub(B.xy.mul(z)).sub(B.zw.mul(z).mul(z)).toVar(), r: V = length(v).toVar();
              const n: V = texture3D(T, vec3(v.mul(1.7).add(S.w), z.mul(0.4).sub(scr))).level(0).rg.toVar(), ph = z.div(lam), ce = floor(ph), f: V = fract(ph).toVar(), w = abs(f.mul(2).sub(1)).oneMinus();
              // el gas sale con más presión que el aire: se hincha, rebota y vuelve a apretarse en cada celda
              const Rb: V = R0.mul(air.mul(0.42).mul(smoothstep(0, 0.4, z)).add(1)).mul(w.mul(0.3).add(0.84)).mul(pow(u.oneMinus().max(0), 0.62)).add(0.004).toVar(), q = r.div(Rb).add(n.r.sub(0.5).mul(tur.add(mal.mul(0.7))).mul(u.mul(1.7).add(0.22))).toVar(), cu = smoothstep(1.12, 0.45, q).toVar(), bor = cu.mul(smoothstep(0.25, 0.9, q)), cae = pow(u.oneMinus(), tb.mul(-0.6).add(1.15)).toVar();
              const wd = abs(f.sub(0.6)).div(0.36).oneMinus().max(0), ro = pow(smoothstep(1, 0.05, r.div(Rb.mul(0.72).mul(wd).add(0.003))), 1.5).mul(wd.mul(0.6).add(0.4)).mul(exp(ce.mul(-0.24))).mul(mal.mul(0.75).oneMinus()), nu = smoothstep(Lc, 0, z).mul(pow(smoothstep(R0.mul(0.92), R0.mul(0.04), r), 1.7)), boca = smoothstep(0, 0.34, z).mul(0.6).add(0.4);
              const tin: V = mix(mix(col, cola, smoothstep(0.12, 0.85, u)), vec3(1, 0.3, 0.05), mal.mul(n.r.mul(0.5).add(0.4))), cla = mix(vec3(1, 0.97, 0.93), tin, 0.22);
              const em: V = tin.mul(cu.mul(0.34).add(bor.mul(0.66))).mul(n.g.mul(1.15).add(0.32)).mul(cae).mul(boca).mul(kb).add(cla.mul(ro.mul(kd).mul(cae.mul(0.75).add(0.25)))).add(mix(vec3(1, 0.96, 0.9), col, 0.1).mul(nu.mul(kc))).toVar();
              // petardeo: bola de gasolina mal quemada en la boca
              const bq = length(vec2(r.div(0.27), z.sub(0.24).div(0.4))).add(n.r.sub(0.5).mul(1.2)), po = smoothstep(1, 0.1, bq).mul(pop); em.addAssign(mix(vec3(1, 0.24, 0.03), vec3(1, 0.72, 0.36), smoothstep(0.75, 0.15, bq)).mul(po.mul(26)));
              const hollin = mal.mul(smoothstep(0.3, 0.75, u)).mul(smoothstep(1.3, 0.5, q)).mul(5), cerca = smoothstep(0.7, 2.3, t);
              const al = exp(cu.mul(cae).mul(4.2).add(nu.mul(6)).add(po.mul(4)).add(hollin).mul(st).negate()).oneMinus().mul(cerca); acc.addAssign(vec4(em.mul(st).mul(cerca), al).mul(acc.a.oneMinus()));
            });
          });
        });
      });
      const pk = max(acc.r, max(acc.g, acc.b)); return vec4(acc.rgb.div(pk.mul(0.04).add(1)), acc.a);
    })();
    this.mesh = new THREE.Mesh(box, m); this.mesh.name = 'chorro'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  /** `az` es el tirón hacia delante en m/s² y `lado` el empuje lateral: el chorro se dobla hacia donde se queda el aire. */
  update(k: number, st: State, az: number, lado: number, live: boolean) {
    const A = this.antes, seco = st.fuel <= 0, pide = C((st.thr - st.v) / 14, 0, 1); this.tiron = D(this.tiron, az, 18, k); const frena = (this.frena = live && st.v > 34 && this.tiron < -20), suelta = live && this.tiron < -7; this.t += k;
    // encendido: tose mientras espera la salida y arranca de golpe
    const quieto = st.t < 0.03; if (live && ((A.t < 0.03 && !quieto) || st.turbo !== A.turbo || Math.abs(st.s - A.s) > 40)) { this.pop[0] = this.pop[1] = 1; this.lx.v += 9; this.estalla[0] = this.estalla[1] = true; } A.t = st.t; A.s = st.s; A.turbo = st.turbo;
    const quiere = !live ? 0 : seco ? (Math.random() < 0.06 ? 0.5 : 0.04) : quieto ? 0.16 : C(0.16 + (st.v / 110) * 0.55 + 0.34 * pide + 0.2 * C(this.tiron / 24, 0, 1) - (frena ? 0.75 : suelta ? 0.3 : 0), 0.07, 1), bo = !live || seco || frena ? 0 : st.turbo ? 1 : C((st.v - 96) / 30, 0, 0.4) + (this.tiron > 40 ? 0.4 : 0);
    this.carga = D(this.carga, quiere, quiere > this.carga ? 9 : 16, k); this.turbo = D(this.turbo, bo, bo > this.turbo ? 11 : 5, k); this.aire = D(this.aire, st.mode === 1 ? 1 : 0, 5, k);
    this.prox -= k; if (this.prox < 0) { const tos = quieto && live, mal = this.mal[0]! + this.mal[1]!; this.prox = frena ? 0.05 + Math.random() * 0.13 : tos ? 0.16 + Math.random() * 0.3 : mal > 0.1 ? 0.12 + Math.random() * 0.7 : 0.2; if (frena || tos || mal > 0.1) { const d = mal > 0.1 && !frena ? (this.mal[0]! > this.mal[1]! ? 0 : 1) : Math.random() < 0.5 ? 0 : 1; this.pop[d] = Math.max(this.pop[d]!, (tos ? 0.35 : frena ? 0.55 : 0.3) + Math.random() * 0.45); this.estalla[d] = true; } }
    const c = this.carga, b = this.turbo, L = 0.6 + c * 2.3 + b * 2.2 + this.aire * c * 0.4, l = this.lx; for (let h = 0; h < 2; h++) { l.v += (420 * (L - l.x) - 15 * l.v) * k * 0.5; l.x = Math.max(0.05, l.x + l.v * k * 0.5); } this.largo = l.x;
    // cada motor tiembla a su aire; el averiado, además, se corta
    const u = this.u, x = this.bend.x = D(this.bend.x, -C(lado * 0.00015 + st.vx * 0.0016, -0.07, 0.07), 9, k), y = this.bend.y = D(this.bend.y, C(-st.vy * 0.0012, -0.05, 0.05) + 0.004, 9, k); let suma = 0;
    for (let i = 0; i < 2; i++) { const w = this.t * (i ? 41 : 47) + i * 3, fl = 1 + (Math.sin(w) * 0.5 + Math.sin(w * 2.63 + 1) * 0.3 + (Math.random() - 0.5) * 0.8) * (0.055 + 0.1 * (1 - c)), m = this.mal[i]!, corte = m > 0.02 ? 1 - m * (0.25 + 0.6 * +(Math.sin(this.t * 23 + Math.sin(this.t * 7.3) * 4) > 0.25)) : 1, P = this.boca[i]!, s = this.sopla[i]!, e = live ? fl * corte : 0; this.pop[i]! *= Math.exp(-13 * k); if (this.pop[i]! < 0.01) this.pop[i] = 0; suma += e; u[i]!.set(P.x, P.y, P.z, 1); u[2 + i]!.set(s.x, s.y, x, y); u[4 + i]!.set(live ? l.x * (0.35 + 0.65 * Math.min(1.15, e)) : 0, live ? this.pop[i]! : 0, m, i * 0.43); }
    const br = suma * 0.5; this.luz = br * (0.25 + c * 0.75 + b * 0.8) + (this.pop[0]! + this.pop[1]!) * 0.5; u[6]!.set(this.color.r, this.color.g, this.color.b, br * (16 + c * 26 + b * 22)); { const q = b * 0.9; u[7]!.set(THREE.MathUtils.lerp(this.color.r * this.color.r, this.cola.r, q), THREE.MathUtils.lerp(this.color.g * this.color.g, this.cola.g, q), THREE.MathUtils.lerp(this.color.b * this.color.b, this.cola.b, q), br * (22 + c * c * 175 + b * 40)); }
    this.s = (this.s + (3.2 + c * 2.4 + b * 2.2) * 0.4 * k) % 1; this.fr = (this.fr + 0.618034) % 1; this.tq.value = b; u[8]!.set(0.118 + b * 0.045 + c * 0.012, 0.4 + c * 0.2 + this.aire * 0.14 - b * 0.12, this.aire, 0.75 - this.aire * 0.25); u[9]!.set(this.s, this.fr, br * (45 + c * 75 + b * 45), 0.16 + c * 0.22 + b * 0.2); this.mesh.visible = live;
  }
}
