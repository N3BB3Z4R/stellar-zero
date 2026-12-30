// La tormenta que un cañonazo parte en dos (El Acorazado, w10l3): un muro de polvo cruzado delante, de lado a lado, que la granada abre en cañón recto hasta el horizonte. Las paredes ruedan hacia fuera y por la herida entra el sol.
// Todo sale del metro de la nave: `dis` es el metro del disparo, `s0` donde empieza la tormenta. La granada pasa por encima de la nave, abre la pared según avanza y devuelve una onda que viene por la cubierta.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { borbota, borbotaEn } from './dibujo-nube.ts';
import { uBolt, uFogCol, uFogSun } from './environment.ts';
import { HONGO, HUMO, Nubarron, RACIMO } from './nubarron.ts';
import type { Presta } from './propio.ts';
import type { Taller } from './caida.ts';
import { shared } from './shared.ts';
const { Discard, Fn, abs, attribute, cameraPosition, cross, dot, exp, float, floor, fract, interleavedGradientNoise, length, max, min, mix, normalize, positionGeometry, positionWorld, pow, screenCoordinate, sin, smoothstep, uv, varying, vec2, vec3 } = TSL as any;
type V = any;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const az = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
/** Cuánto le saca la granada a la nave: sale de detrás, la pasa por encima en el metro del disparo y se va. */
const ADEL: [number, number][] = [[-70, -320], [-35, -120], [0, 0], [20, 260], [45, 560], [120, 1500], [260, 3400]];
const guion = (P: [number, number][], x: number) => { if (x <= P[0]![0]) return P[0]![1]; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + ((q - p) * (x - a)) / (b - a); } return P[P.length - 1]![1]; };
const LARGO = 1300;
export interface Partida { dis: number; s0: number; /** boca del cañón: desde ahí la granada va recta */ boca: number; /** altura de la calzada en el cañón */ y: number }

export class TormentaPartida {
  private uF = shared(-1e4); private uT = shared(0); private uCarga = shared(0); private uFl = shared(0); private uVida = shared(1); private uEje = shared(new THREE.Vector3(0, 0, -1)); private uChupa = shared(0); private uOnda = shared(0);
  private muro: THREE.Mesh; private polvo: THREE.InstancedMesh; private sol: THREE.Mesh; private bala: THREE.Group; private onda: THREE.Mesh; private nub: Nubarron; private antes = NaN; private B: THREE.Matrix4; private dir = new THREE.Vector3(); private p = new THREE.Vector3(); private O = new Float64Array(12); private M = new THREE.Matrix4(); private C: Float32Array; private vio = false;
  private t: Taller; private q: Presta; private o: Partida;
  constructor(t: Taller, q: Presta, o: Partida) {
    this.t = t; this.q = q; this.o = o; this.B = this.marco(o.boca, 0, o.y + 20); this.dir.set(0, 0, -1).transformDirection(this.B); this.uEje.value.copy(this.dir).setY(0.07).normalize();
    this.C = new Float32Array((LARGO / 10 + 1) * 6); for (let i = 0; i <= LARGO / 10; i++) { const e = this.marco(o.s0 + i * 10, 0, 0).elements, h = Math.hypot(e[0]!, e[2]!); this.C.set([e[12]!, e[13]!, e[14]!, e[0]! / h, e[2]! / h, 0], i * 6); }
    this.muro = this.pon(this.paredes(), this.materia(), 'tormenta partida'); this.sol = this.pon(new THREE.PlaneGeometry(1500, 900), this.luzFondo(), 'sol de la herida');
    { const e = this.C.length - 6; this.sol.position.set(this.C[e]!, this.C[e + 1]! + 120, this.C[e + 2]!).addScaledVector(this.dir, 500); this.sol.lookAt(this.sol.position.clone().sub(this.dir)); this.sol.updateMatrix(); this.sol.renderOrder = -1; }
    this.bala = this.granada(); this.onda = this.pon(new THREE.TorusGeometry(1, 0.09, 10, 64, Math.PI), this.materiaOnda(), 'onda de cubierta'); this.polvo = this.aspira();
    this.nub = new Nubarron(q.blasts.texs, 150); this.nub.claro.value.setRGB(0.62, 0.35, 0.2); this.nub.sombra.value.setRGB(0.15, 0.08, 0.065); this.nub.luz.value.setRGB(1.7, 0.85, 0.32); t.root.add(this.nub.mesh); this.nub.mesh.visible = false;
  }
  private marco(s: number, x: number, y: number) { const o = this.O; this.t.env.cu.at(s, x, y, o as any, true); return new THREE.Matrix4().makeBasis(new THREE.Vector3(o[3], o[4], o[5]), new THREE.Vector3(o[6], o[7], o[8]), new THREE.Vector3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); }
  private pon(g: THREE.BufferGeometry, m: THREE.Material, n: string) { const e = new THREE.Mesh(g, m); e.name = n; e.frustumCulled = false; e.matrixAutoUpdate = false; this.t.root.add(e); return e; }
  /** Dos paredes que se tocan en el eje: la cara de la tormenta, el canto redondo de la herida y el pasillo. `position` lleva metros: hacia fuera en la cara, altura y vuelo de la cresta. */
  private paredes() {
    const E = [2400, 1900, 1450, 1100, 820, 620, 470, 370, 290, 225, 170, 125, 90, 64, 44, 29, 18, 10, 4], H: [number, number][] = [[-45, 0], [-20, 0], [-4, 0], [8, 0], [20, 0], [34, 0], [50, 0], [68, 0], [88, 0], [108, 0], [130, 0], [152, 0], [172, 0], [188, 3], [200, 10], [208, 22], [212, 40], [212, 66], [206, 110], [190, 180], [160, 290]], P: number[] = [], K: number[] = [], R: number[] = [], N: number[] = [], I: number[] = [], nk = LARGO / 10, m = H.length;
    for (const lado of [-1, 1]) { const b0 = P.length / 3, F: [number, number, number][] = E.map((e) => [0, e, 38 * Math.exp(-e / 22) - 26 * sm(60, 500, e) + 420 * sm(500, 2400, e)]); for (let i = 5; i <= nk; i++) F.push([i, 0, 0]);
      F.forEach(([i, e, ds], f) => { const c = i * 6, s = i * 10 + ds, C = this.C, rx = C[c + 3]!, rz = C[c + 4]!, fx = rz, fz = -rx, k = e > 0 ? Math.min(1, e / 30) : 0; for (const [h, v] of H) { const up = sm(172, 212, h) * (v > 0 ? 1 : 0); P.push(e, h, v); K.push(C[c]! + fx * ds, C[c + 1]!, C[c + 2]! + fz * ds, this.o.s0 + s); R.push(rx * lado, rz * lado, lado, f); N.push((-rx * lado * (1 - k) - fx * k) * (1 - up), up, (-rz * lado * (1 - k) - fz * k) * (1 - up)); } if (f) for (let j = 0; j < m - 1; j++) { const a = b0 + (f - 1) * m + j, d = a + m; I.push(a, a + 1, d, d, a + 1, d + 1); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 4)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
  }
  private materia() {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const K: V = attribute('aK', 'vec4'), R: V = attribute('aR', 'vec4'), Nn: V = attribute('aN', 'vec3'), pg: V = positionGeometry, { uF, uT, uEje } = this;
    const abre: V = uF.sub(K.w); // metros que hace que pasó la granada por aquí
    m.positionNode = Fn(() => { const a: V = abre.toVar(), k: V = smoothstep(0, 60, a).toVar(), w: V = k.mul(30).add(smoothstep(150, 1500, a).mul(26)).add(smoothstep(1500, 4200, a).mul(60)), n: V = borbotaEn(vec2(K.w.sub(pg.x), pg.y.sub(uT.mul(9))), 210, 170).z.sub(0.5).toVar(), n2: V = borbotaEn(vec2(K.w.sub(pg.x).mul(1.1), pg.y.add(pg.z)), 700, 700, 5).z.toVar();
      const h: V = pg.y.mul(mix(float(1), n2.mul(1.1).add(0.58), smoothstep(20, 160, pg.y))), x: V = pg.x.add(w).add(pg.z).add(max(pg.y, 0).mul(0.42).mul(smoothstep(0, 420, a))).add(n.mul(smoothstep(0, 40, pg.x.add(w)).mul(13).add(smoothstep(60, 200, pg.y).mul(22))));
      return K.xyz.add(vec3(R.x, 0, R.y).mul(x)).add(vec3(0, 1, 0).mul(h)).add(vec3(Nn.x, 0, Nn.z).mul(n.mul(smoothstep(20, 120, pg.x)).mul(34))); })();
    const vA: V = varying(abre), vP: V = varying(pg), vS: V = varying(K.w), vN: V = varying(Nn), vR: V = varying(R);
    m.colorNode = Fn(() => { const d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), u: V = vS.sub(vP.x).add(vR.z.mul(83)).toVar(), v: V = vP.y.add(vP.z).sub(uT.mul(11)).toVar(), cerca: V = smoothstep(420, 60, l).toVar();
      const a: V = borbota(vec2(u.add(uT.mul(6)), v), 150, 150).toVar(), b: V = borbota(vec2(u.add(a.x.mul(12)).sub(uT.mul(5)), v.sub(uT.mul(4)).add(a.y.mul(9))), 54, 54, 0.31).toVar(), c: V = borbota(vec2(u.add(b.x.mul(5)), v.sub(uT.mul(9))), 17, 17, 0.67).toVar(), g: V = normalize(vN).toVar(), U: V = vec3(0, 1, 0), T: V = normalize(cross(U, g).add(vec3(0.0001, 0, 0))).toVar();
      const rel: V = a.xy.sub(0.5).mul(3).add(b.xy.sub(0.5).mul(1.35)).add(c.xy.sub(0.5).mul(cerca.mul(0.8))).mul(smoothstep(900, 200, l).mul(0.55).add(0.45)).toVar(), nn: V = normalize(g.add(T.mul(rel.x)).add(U.mul(rel.y))).toVar(), alto: V = a.z.mul(0.64).add(b.z.mul(0.27)).add(c.z.mul(0.09)).toVar(), hueco: V = mix(float(0.62), smoothstep(0.22, 0.8, alto), smoothstep(900, 200, l).mul(0.6).add(0.4)).toVar(), ab: V = smoothstep(20, 420, vA).toVar();
      // cresta y final, deshechos: nunca en línea recta
      Discard(smoothstep(290, 120, vP.z.add(alto.mul(150))).mul(mix(float(1), smoothstep(0.02, 0.45, abs(dot(vN, d))), smoothstep(0.15, 0.7, vN.y))).mul(this.uVida).mul(smoothstep(this.o.s0 + LARGO, this.o.s0 + LARGO - 260, vS.add(alto.mul(120)))).lessThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.96).add(0.02)));
      const canto: V = pow(max(dot(nn, uEje), 0), 1.6).toVar(), contra: V = pow(max(dot(d, uEje), 0), 6).toVar(), arriba: V = nn.y.mul(0.5).add(0.5).toVar(), h01: V = smoothstep(-20, 190, vP.y).toVar();
      const base: V = mix(vec3(0.05, 0.028, 0.03), vec3(0.17, 0.09, 0.07), hueco).mul(arriba.mul(0.9).add(0.35)).add(uFogSun.mul(0.16).mul(arriba).mul(h01).mul(hueco)).toVar();
      const herida: V = mix(vec3(1.1, 0.34, 0.11), vec3(2.2, 1.12, 0.45), canto).mul(canto.mul(0.9).add(0.1)).mul(hueco.mul(0.75).add(0.2)).mul(0.85).add(vec3(1.5, 0.62, 0.18).mul(contra).mul(hueco.mul(hueco).mul(0.7).add(0.12))).mul(ab);
      const carga: V = vec3(1.9, 0.52, 0.1).mul(exp(length(vec2(vP.x, vP.y.sub(18))).mul(-0.016))).mul(hueco.mul(0.8).add(0.2)).mul(this.uCarga), corte: V = vec3(7, 3, 0.8).mul(exp(abs(vA.sub(40)).mul(-0.022))).mul(smoothstep(190, 0, vP.y)).mul(hueco), fogon: V = vec3(2.4, 1.3, 0.6).mul(this.uFl).mul(hueco).mul(max(dot(nn, d.negate()), 0));
      const rayo: V = vec3(0.7, 0.9, 1.9).mul(uBolt).mul(smoothstep(0.5, 0.85, borbota(vec2(u.add(floor(this.uT.mul(1.7)).mul(371)), v), 900, 620).z)).mul(hueco.mul(0.9).add(0.15)).mul(float(1).sub(ab.mul(0.7))); // el relámpago la enciende por dentro, a trozos
      const nieb: V = mix(uFogCol, uFogSun, contra.mul(0.75)).add(vec3(0.5, 0.2, 0.05).mul(contra).mul(ab)); return mix(nieb, base.add(herida).add(carga).add(corte).add(fogon).add(rayo), exp(l.mul(-0.0015))); })();
    return m;
  }
  /** El sol que entra por la herida: disco, corona y rayos, detrás de todo. */
  private luzFondo() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; m.colorNode = Fn(() => { const p: V = uv().sub(0.5).mul(vec2(1500, 900)).toVar(), r: V = length(p).toVar(), ray: V = borbota(vec2(p.x.div(r.add(1)).mul(90).add(this.uT.mul(1.2)), p.y.div(r.add(1)).mul(90)), 100, 100).z, bord: V = smoothstep(440, 120, r); return vec3(6, 3.6, 1.5).mul(smoothstep(46, 38, r)).add(vec3(2.6, 1.15, 0.34).mul(exp(r.mul(-0.011)))).add(vec3(0.9, 0.36, 0.1).mul(ray).mul(exp(r.mul(-0.005)))).mul(bord).mul(smoothstep(this.o.s0 + 500, this.o.s0 + 1900, this.uF)).mul(this.uVida); })(); return m; }
  /** La granada, al blanco, con su estela y el cono de aire apretado. */
  private granada() {
    const G = new THREE.Group(), ad = (f: () => V) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.fog = false; m.colorNode = Fn(f)(); return m; }, cu = new THREE.MeshBasicNodeMaterial(); cu.fog = false; cu.colorNode = vec3(13, 7, 2.6);
    const L: [THREE.BufferGeometry, THREE.Material][] = [[new THREE.SphereGeometry(4.2, 20, 14).scale(1, 1, 3), cu],
      [new THREE.CylinderGeometry(4, 0.6, 300, 20, 12, true).rotateX(-Math.PI / 2).translate(0, 0, 150), ad(() => { const k: V = positionGeometry.z.div(300).toVar(), n: V = borbota(vec2(positionGeometry.z.sub(this.uT.mul(260)), uv().x.mul(40)), 60, 40).z; return mix(vec3(6, 2.6, 0.7), vec3(1.1, 0.24, 0.05), k).mul(pow(max(float(1).sub(k), 0), 1.6)).mul(n.mul(1.1).add(0.2)); })],
      [new THREE.CylinderGeometry(34, 4, 80, 40, 6, true).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 28), ad(() => { const k: V = smoothstep(-12, 68, positionGeometry.z).toVar(); return vec3(1.1, 0.8, 0.55).mul(k.mul(float(1).sub(k)).mul(1.5)).mul(borbota(vec2(uv().x.mul(120), positionGeometry.z.sub(this.uT.mul(150))), 60, 60).z); })]];
    for (const [g, m] of L) { const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.name = 'granada'; G.add(e); } G.matrixAutoUpdate = false; G.visible = false; this.t.root.add(G); return G;
  }
  /** Lo que devuelve la tormenta al abrirse: un arco de polvo apretado que viene por la cubierta y te pasa. */
  private materiaOnda() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; const n: V = borbota(vec2(uv().x.mul(260).add(this.uT.mul(20)), uv().y.mul(30)), 60, 30).z; m.colorNode = vec3(2.3, 1.35, 0.7).mul(n.mul(0.9).add(0.25)); m.opacityNode = n.mul(1.2).mul(this.uOnda); return m; }
  /** El polvo de alrededor, chupado hacia la boca antes del disparo: hebras que corren más que la nave. */
  private aspira() {
    const n = 460, g = new THREE.PlaneGeometry(1, 1), A = new Float32Array(n * 4), B = new Float32Array(n * 4), { o } = this;
    for (let i = 0; i < n; i++) { const s = o.dis - 330 + az(i, 1) * 450, an = -0.35 + az(i, 2) * (Math.PI + 0.7), r = 13 + az(i, 3) * 26, a = this.marco(s, Math.cos(an) * r, o.y + 2 + Math.sin(an) * r).elements; A.set([a[12]!, a[13]!, a[14]!, az(i, 4)], i * 4); const b = this.marco(s + 130, Math.cos(an + 0.7) * r * 0.72, o.y + 2 + Math.sin(an + 0.7) * r * 0.72).elements; B.set([b[12]!, b[13]!, b[14]!, 0.7 + az(i, 5)], i * 4); }
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; const a: V = attribute('aA', 'vec4'), b: V = attribute('aB', 'vec4'), k: V = fract(this.uT.mul(b.w).mul(1.5).add(a.w));
    m.positionNode = Fn(() => { const d: V = b.xyz.sub(a.xyz).toVar(), c: V = a.xyz.add(d.mul(k.mul(k).mul(0.6).add(k.mul(0.4)))).toVar(), e: V = normalize(d).toVar(), l: V = normalize(cross(e, c.sub(cameraPosition))); return c.add(e.mul(positionGeometry.y.mul(k.mul(26).add(9)))).add(l.mul(positionGeometry.x.mul(b.w.mul(0.55)))); })();
    const vk: V = varying(k); m.colorNode = mix(vec3(0.62, 0.34, 0.2), vec3(2.2, 0.9, 0.28), this.uCarga.mul(0.8)); m.opacityNode = smoothstep(0.5, 0.05, abs(uv().x.sub(0.5))).mul(smoothstep(0, 0.3, uv().y)).mul(smoothstep(1, 0.75, uv().y)).mul(sin(vk.mul(Math.PI))).mul(this.uChupa).mul(0.55);
    const im = new THREE.InstancedMesh(g, m, n), I = new THREE.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, I); im.name = 'polvo aspirado'; im.frustumCulled = false; this.t.root.add(im); return im;
  }
  /** Bocanadas que se despegan de las dos paredes a la altura de la nave y de la cresta, y ruedan hacia fuera. */
  private hierve(s: number, F: number, seg: number, cam: THREE.Vector3) {
    this.nub.L.forEach((p, i) => { const T = 2.4 + az(i, 3) * 2, c = seg / T + az(i, 7), n = Math.floor(c) % 997, k = c - Math.floor(c), r = (m: number) => az(i * 1.37 + m * 17.3, n), lado = i % 2 ? 1 : -1, frente = F < 0, S = frente ? this.o.s0 - 70 : Math.max(this.o.s0 + 45, s + 30) + r(1) ** 1.5 * 620, a = F - S, j = Math.max(0, Math.min(LARGO / 10, Math.floor((S - this.o.s0) / 10))) * 6, C = this.C, w = 30 * sm(0, 60, a) + 26 * sm(150, 1500, a) + 60 * sm(1500, 4200, a), h = frente ? (i % 3 ? -40 + r(2) * 170 : 200 + r(2) * 60) : i % 6 === 1 ? -62 + r(2) * 24 : i % 3 ? 2 + r(2) * 70 : 150 + r(2) * 95, R = (frente ? 62 : i % 6 === 1 ? 20 : i % 3 ? 10 : 26) * (0.8 + r(5) * 0.8) * (0.6 + 0.7 * Math.sqrt(k)), x = frente ? lado * (20 + r(1) ** 1.3 * 760) : lado * (w + R * 0.75 + h * 0.42 * sm(0, 420, a) + k * 12 + 3);
      p.x = C[j]! + C[j + 3]! * x; p.y = C[j + 1]! + h + k * 8; p.z = C[j + 2]! + C[j + 4]! * x; p.r = R; p.h = 1; p.op = 0.92 * sm(0, 0.18, k) * (1 - sm(0.6, 1, k)) * (frente ? 0.8 : sm(20, 120, a)) * (S < this.o.s0 + LARGO - 150 ? 1 : 0) * (this.uVida.value as number); p.capa = [RACIMO, HONGO, HUMO][Math.floor(r(4) * 3)]!; p.f = 14 + k * 38; p.rompe = k * k * 0.7; p.calor = frente ? 0 : 0.5 * Math.exp(-(((a - 60) / 90) ** 2)); p.gira = r(7) * 6.283 - lado * k * 1.1; p.espejo = r(9) < 0.5 ? 1 : -1; p.sem = i * 0.618 + n * 0.37; });
    this.nub.pinta(cam);
  }
  /** Cada fotograma: metro de la nave, reloj y cámara. */
  mueve(s: number, seg: number, cam: THREE.Vector3) {
    const { o, q } = this, x = s - o.dis, F = s + guion(ADEL, x), a = this.antes; this.antes = s; const vivo = s > a && s - a < 12, vida = 1 - sm(o.s0 + 620, o.s0 + 1000, s);
    this.uF.value = x < -70 ? -1e4 : F; this.uT.value = seg % 600; this.uVida.value = vida; this.uCarga.value = sm(-420, -20, x) * (1 - sm(0, 40, x)); this.uChupa.value = sm(-300, -90, x) * (1 - sm(-12, 14, x)); this.uFl.value = x < 0 ? 0 : Math.max(0, 1 - x / 45);
    const on = x > -1100 && vida > 0; this.muro.visible = on; this.sol.visible = on && x > 0; this.polvo.visible = (this.uChupa.value as number) > 0;
    const bv = x > -70 && x < 170; this.bala.visible = bv; if (bv) { const r = F - o.boca; if (r > 0) this.bala.matrix.copy(this.B).setPosition(this.p.setFromMatrixPosition(this.B).addScaledVector(this.dir, r)); else this.bala.matrix.copy(this.marco(F, 0, o.y + 20)); this.bala.matrixWorldNeedsUpdate = true; }
    // la onda que vuelve: nace en la tormenta al abrirse y te cruza en pleno vuelo
    const w = x < 25 ? 1 : x < 150 ? (150 - x) / 125 : -(x - 150) / 60, ov = x > 25 && x < 210; this.onda.visible = ov; this.uOnda.value = ov ? sm(25, 50, x) * (1 - sm(165, 210, x)) * (0.25 + 0.6 * sm(0, 0.5, w)) : 0;
    if (ov) { const W = s + (o.s0 - o.dis - 25) * w; const R = 40 + 26 * (1 - Math.max(0, w)); this.onda.matrix.copy(this.marco(W, 0, W < o.boca ? o.y - 6 : -22)).multiply(this.M.makeScale(R, R * 0.8, 30)); this.onda.matrixWorldNeedsUpdate = true; }
    if (vivo) { if (a < o.dis - 40 && s >= o.dis - 40) q.suena('ram', 0, 26); if (a < o.dis && s >= o.dis) { q.suena('boom', 0, 3); q.retumba(1); q.tiembla(1.8); } if (a < o.dis + 45 && s >= o.dis + 45) q.suena('boom', 0, 30); if (a < o.dis + 150 && s >= o.dis + 150) { q.suena('ram', 0, 5); q.tiembla(1.3); q.empuja(2.5); } }
    if (on && (x > 20 || (x > -700 && x < -70))) { this.nub.mesh.visible = true; this.hierve(s, x < -70 ? -1e4 : F, seg, cam); } else this.nub.mesh.visible = false;
  }
}
