// Surco de polvo: dos paredes que se abren en uve detrás de la nave, como al volar a ras de suelo en un anime. Un volumen pequeño que viaja con ella y se recorre en pocos pasos.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { uFogSun, uSun } from '../render/environment.ts';
import { mulberry } from '../render/geo.ts';
import { sceneDepth, uDepthOn } from '../render/pipeline.ts';
const { Fn, If, Loop, abs, cameraFar, cameraNear, clamp, dot, exp, float, fract, int, interleavedGradientNoise, length, max, min, mix, normalize, perspectiveDepthToViewZ, positionGeometry, positionView, pow, screenCoordinate, screenUV, sign, smoothstep, step, texture3D, uniform, varying, vec2, vec3, vec4 } = TSL as any;
type V = any;
/** De cada mundo: color, opacidad, altura y luz propia (ascuas, motas). */
const POLVO: { c: [number, number, number]; a: number; h: number; e: [number, number, number] }[] = [
  { c: [0.9, 0.7, 0.62], a: 0.62, h: 1, e: [0, 0, 0] }, { c: [0.86, 0.93, 1], a: 0.7, h: 1.12, e: [0, 0, 0] }, { c: [0.86, 0.64, 0.4], a: 0.68, h: 1.05, e: [0, 0, 0] }, { c: [0.62, 0.6, 0.62], a: 0.6, h: 1.25, e: [0, 0, 0] },
  { c: [0.34, 0.29, 0.28], a: 0.62, h: 1, e: [2.6, 0.7, 0.08] }, { c: [0.7, 0.8, 0.95], a: 0.5, h: 0.95, e: [0, 0, 0] }, { c: [0.56, 0.5, 0.86], a: 0.52, h: 1.15, e: [0.5, 0.25, 1.1] },
];
/** Metros de estela que cubre una vuelta del ruido. */
const LZ = 9;

/** Ruido de nube con bultos redondos (distancia al punto más cercano, tres tamaños), que se repite sin costura. */
function bultos(N = 48): THREE.Data3DTexture {
  const d = new Uint8Array(N * N * N), v = new Float32Array(N * N * N), capa = (n: number, seed: number) => { const r = mulberry(seed), p = Float32Array.from({ length: n * n * n * 3 }, r); return (x: number, y: number, z: number) => { x *= n; y *= n; z *= n; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const o = (((i + a + n) % n) + ((j + b + n) % n) * n + ((k + c + n) % n) * n * n) * 3, X = i + a + p[o]! - x, Y = j + b + p[o + 1]! - y, Z = k + c + p[o + 2]! - z, q = X * X + Y * Y + Z * Z; if (q < m) m = q; } return Math.max(0, 1 - Math.sqrt(m)); }; };
  const A = capa(4, 11), B = capa(8, 23), C = capa(16, 37); for (let k = 0, o = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / N, y = (j + 0.5) / N, z = (k + 0.5) / N; v[o++] = A(x, y, z) * 0.62 + B(x, y, z) * 0.27 + C(x, y, z) * 0.11; } const s = Float32Array.from(v).sort(), a = s[Math.floor(s.length * 0.02)]!, b = s[Math.floor(s.length * 0.98)]!; for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, ((v[i]! - a) / (b - a)) * 255));
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Wake {
  mesh: THREE.Mesh; private k = uniform(0); private cam = uniform(new THREE.Vector3()); private sol = uniform(new THREE.Vector3(0, 1, 0)); private S = uniform(0); private fr = uniform(0); private bend = uniform(0); private col = uniform(new THREE.Color(1, 1, 1)); private alfa = uniform(0.6); private alto = uniform(1); private asc = uniform(new THREE.Vector3()); private acc = uniform(new THREE.Color()); private mot = uniform(0); /** Metros de la nave a cada borde de la pista: más allá, el polvo se derrama. */ private bor = uniform(new THREE.Vector2(9, 9)); sunK = uniform(3); amb = uniform(new THREE.Color(0.3, 0.35, 0.45)); private golpe = 0; private q = new THREE.Quaternion(); private vx = 0; private v = new THREE.Vector3();
  constructor(pasos = 18) {
    const T = bultos(), box = new THREE.BoxGeometry(24, 7.6, 14).translate(0, 1.5, 4.6), m = new THREE.MeshBasicNodeMaterial(); m.transparent = true; m.depthWrite = false; m.depthTest = false; m.fog = false; m.side = THREE.BackSide; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; m.premultipliedAlpha = true;
    const pl: V = varying(positionGeometry), lo = vec3(-12, -2.3, -2.4), hi = vec3(12, this.k.min(1.25).mul(this.alto).mul(3.25).add(0.05), 11.6);
    /** Densidad y bulto (0 en las grietas, 1 en las crestas) en ejes de la nave: x a la derecha, y arriba, z hacia atrás. La pared se abre con la distancia y se riza hacia fuera por arriba. */
    const dens = (p: V): V => {
      const d = p.z.add(1.1).max(0.001), q = d.div(8), h = pow(q.min(0.8), 0.6).mul(3.1).add(0.5).mul(this.k.min(1.25)).mul(this.alto).max(0.05), w = q.mul(1.35).add(0.5), fuera = max(abs(p.x).sub(mix(this.bor.x, this.bor.y, step(0, p.x))), 0), y0 = p.y.add(fuera.mul(0.42)), y = y0.max(0), u = y.div(h), x = p.x.add(this.bend.mul(d)), xc = pow(q, 0.72).mul(4.7).add(1.15).add(u.mul(u).mul(q.mul(1.7).add(0.3))), l = abs(x).sub(xc).div(w);
      const n: V = texture3D(T, vec3(l.mul(0.24).add(sign(x).mul(0.31)), y.mul(0.17).sub(l.mul(0.07)), p.z.sub(this.S).div(LZ))).level(0).r, base = min(float(1).sub(l.mul(l)), float(1).sub(u.mul(u)));
      return vec2(smoothstep(0, 0.24, base.sub(n.oneMinus().mul(0.95))).mul(smoothstep(0, 0.9, d)).mul(smoothstep(11.5, 8, p.z)).mul(smoothstep(12, 9.5, abs(p.x))).mul(smoothstep(-0.5, 0.1, y0)), n);
    };
    m.fragmentNode = Fn(() => {
      const o: V = this.cam, dir: V = normalize(pl.sub(o)).toVar(), lejos = length(pl.sub(o)), inv = vec3(1).div(dir), a = lo.sub(o).mul(inv), b = hi.sub(o).mul(inv), e: V = min(a, b), f: V = max(a, b), t0 = max(max(e.x, e.y), max(e.z, 0.35)).toVar(), zs = perspectiveDepthToViewZ(sceneDepth.sample(screenUV).r, cameraNear, cameraFar), t1 = min(min(lejos, min(min(f.x, f.y), f.z)) /* salida de la caja: el cielo no paga pasos */, mix(float(99), lejos.mul(zs.div(positionView.z)), uDepthOn)).toVar(), acc: V = vec4(0).toVar();
      If(t1.greaterThan(t0).and(this.k.greaterThan(0.01)), () => {
        const L = t1.sub(t0), st = L.div(pasos), j: V = fract(interleavedGradientNoise(screenCoordinate.xy).add(this.fr)).sub(0.5).mul(0.75).add(0.5), sigma = st.mul(3.4);
        Loop({ start: int(0), end: int(pasos), type: 'int', condition: '<' }, ({ i }: V) => {
          const t = t0.add(st.mul(float(i).add(j))), p: V = o.add(dir.mul(t)).toVar(), dn: V = dens(p).toVar(), d: V = dn.x;
          If(d.greaterThan(0.01).and(acc.a.lessThan(0.96)), () => {
            const s = dens(p.add(this.sol.mul(0.6))).x, grieta = smoothstep(0.15, 0.75, dn.y), luz = mix(float(1), float(0.1), s).mul(grieta.mul(0.6).add(0.4)), cel = smoothstep(0.22, 0.5, luz).mul(0.6).add(luz.mul(0.55)), alt = clamp(p.y.div(2.4), 0, 1), tob = p.sub(vec3(clamp(p.x, -0.6, 0.6), 0.55, 2.4)), mo = this.mot.div(dot(tob, tob).mul(1.6).add(0.5));
            const c = this.col.mul(uFogSun.mul(0.45).add(vec3(0.55)).mul(cel).mul(this.sunK).mul(0.8).add(this.amb.mul(alt.mul(0.6).add(0.4)).mul(grieta.mul(0.5).add(0.6)))).add(this.col.add(0.12).mul(this.acc).mul(mo)).add(vec3(this.asc).mul(smoothstep(0.55, 0.95, d)).mul(alt.oneMinus()).mul(0.6));
            const al = exp(d.mul(sigma).negate()).oneMinus().mul(smoothstep(0.7, 3.2, t)); acc.addAssign(vec4(c.mul(al), al).mul(acc.a.oneMinus()));
          });
        });
      });
      return acc.mul(this.alfa);
    })();
    this.mesh = new THREE.Mesh(box, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.name = 'surco'; this.mesh.visible = false;
  }
  world(w: number, acento: THREE.ColorRepresentation) { const P = POLVO[w]!; this.col.value.setRGB(...P.c); this.alfa.value = P.a; this.alto.value = P.h; this.asc.value.set(...P.e); this.acc.value.set(acento); this.reset(); }
  reset() { this.k.value = 0; this.golpe = 0; this.vx = 0; }
  /** Aterrizaje: las paredes dan un salto. */
  hit(k: number) { this.golpe = Math.max(this.golpe, Math.min(1, k)); }
  /** Bordes de la pista, en metros a izquierda y derecha de la nave. */
  edges(l: number, r: number, dt: number) { const b = this.bor.value as THREE.Vector2; b.x = THREE.MathUtils.damp(b.x, l, 10, dt); b.y = THREE.MathUtils.damp(b.y, r, 10, dt); }
  /** `gap` es la altura sobre el suelo (null si no hay suelo debajo). */
  update(dt: number, p: THREE.Vector3, R: THREE.Vector3, U: THREE.Vector3, F: THREE.Vector3, v: number, vx: number, gap: number | null, turbo: boolean, live: boolean, cam: THREE.Vector3) {
    const roce = gap === null ? 0 : 1 - Math.min(1, Math.max(0, (gap - 0.5) / 2.6)), kv = Math.pow(Math.min(1, Math.max(0, (v - 26) / 74)), 1.25) + Math.max(0, v - 100) * 0.011, quiero = live ? roce * (kv + this.golpe * 0.75) : 0;
    this.golpe *= Math.exp(-7 * dt); this.k.value = THREE.MathUtils.damp(this.k.value, quiero, quiero > this.k.value ? 13 : 8, dt); this.mesh.visible = this.k.value > 0.012; this.S.value = (this.S.value + (5 + v * 0.1) * dt) % LZ; this.fr.value = (this.fr.value + 0.618034) % 1; this.vx = THREE.MathUtils.damp(this.vx, vx, 9, dt); this.bend.value = this.vx / Math.max(30, v); this.mot.value = turbo ? 5 : 1.6;
    this.mesh.position.copy(p).addScaledVector(U, -(gap ?? 0)); this.mesh.quaternion.setFromRotationMatrix(MB.makeBasis(R, U, ATRAS.copy(F).negate())); this.q.copy(this.mesh.quaternion).invert(); this.cam.value.copy(cam).sub(this.mesh.position).applyQuaternion(this.q); this.sol.value.copy(uSun.value as THREE.Vector3).applyQuaternion(this.q);
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
const MB = new THREE.Matrix4(), ATRAS = new THREE.Vector3();
