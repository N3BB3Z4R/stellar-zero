// El mar que se levanta (Mareas, w7l2): la superficie entera se arranca por los dos lados de la pista, sube y se cierra de techo, quieta y enorme, con el sol a través, bancos de peces y una manta de cien metros a contraluz.
// Va por metros de la nave: `s0` es donde la pista ya va recta; todo lo demás son metros desde ahí. Son cinco dibujos: la lámina, los chorros, la luz que baila en la pista, las piedras que cuelgan (las pone el mapa) y la espuma de la caída.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Taller } from './caida.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from './environment.ts';
import { mulberry } from './geo.ts';
import { espuma, oleaje, rizoEn } from './mar.ts';
import { HUMO, Nubarron, RACIMO } from './nubarron.ts';
import type { Presta } from './propio.ts';
import { shared } from './shared.ts';
const { Discard, Fn, abs, attribute, cameraPosition, clamp, dot, exp, float, floor, length, max, mix, mod, normalize, positionGeometry, positionWorld, pow, sin, cos, smoothstep, varying, vec2, vec3 } = TSL as any;
type V = any;
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const guion = (P: [number, number][], x: number) => { if (x <= P[0]![0]) return P[0]![1]; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + ((q - p) * (x - a)) / (b - a); } return P[P.length - 1]![1]; };
/** Metros que tarda la lámina, de punta a punta, en pasar de ras de mar a techo. */
const CUESTA = 420;
/** Cuánto más alto queda el techo hacia la boca: ahí se abre como una nave de catedral y se ve entera la manta. */
export const bovedaEn = (s: number, at: number, boca: number) => 34 * ss(at + 60, boca - 90, s);
/** Red de luz de fondo de mar: senos que se tuercen unos a otros. `p`, en vueltas; de 0 a 1, casi todo oscuro y los hilos claros. */
export const redDeLuz: V = Fn(([p0, t]: V) => { const p: V = p0.mul(6.2832).sub(250).toVar(), i: V = vec2(p).toVar(), c: V = float(1).toVar(); for (const k of [1, 2, 3]) { const u: V = t.mul(1 - 3.5 / k).add(k * 1.7).toVar(); i.assign(p.add(vec2(cos(u.sub(i.x)).add(sin(u.add(i.y))), sin(u.sub(i.y)).add(cos(u.add(i.x)))))); c.addAssign(length(vec2(mod(p.x, 6.2832).sub(250).div(sin(i.x.add(u)).div(0.0052)), mod(p.y, 6.2832).sub(250).div(cos(i.y.add(u)).div(0.0052)))).reciprocal()); } return pow(abs(pow(c.sub(1).div(3).add(0.2), 1.4).oneMinus().add(0.17)), 5).clamp(0, 1); }).setLayout({ name: 'redDeLuz', type: 'float', inputs: [{ name: 'p0', type: 'vec2' }, { name: 't', type: 'float' }] });
export interface TechoOpc { /** metro cero, con la pista recta */ s0: number; /** metros desde s0 en que se cierra encima */ at: number; /** y en que se sale por la boca */ boca: number; /** alto del techo sobre la calzada */ alto: number; /** altura del mar, en el mundo */ nivel: number }

export class TechoMar {
  /** dónde va la cabeza, cuánto ha caído al salir (0 a 1), reloj */
  readonly uCabeza = shared(-1e4); readonly uCae = shared(0); private uT = shared(0); private uLuz = shared(0);
  /** piedras que cuelgan: 0 en el fondo, 1 en su sitio */ readonly uCuelga = shared(0);
  private geos: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = []; private vis: THREE.Object3D[] = []; private nub: Nubarron; private manta!: THREE.Mesh; private peces!: THREE.Mesh; private M: THREE.Matrix4; private antes = NaN; private t: Taller; private q: Presta; private o: TechoOpc;
  constructor(t: Taller, q: Presta, o: TechoOpc) {
    this.t = t; this.q = q; this.o = o;
    this.M = t.marco(o.s0).clone(); const yN = o.nivel - this.M.elements[13]!, r = mulberry(4471);
    this.pon(this.lamina(), this.agua(yN), 'mar levantado', 1); this.pon(this.columnas(r), this.chorro(yN), 'chorros que suben', 2.5); this.pon(this.suelo(), this.baila(), 'luz de agua en la pista', 2, true);
    this.pon(new THREE.PlaneGeometry(300, 190).translate(0, 34, -(o.boca + 170)), this.claridad(), 'claridad de la boca', 2.05);
    this.manta = this.pon(this.bicho(), this.silueta(false), 'manta', 2.2, true); this.peces = this.pon(this.banco(r), this.silueta(true), 'banco de peces', 2.1, true);
    this.nub = new Nubarron(q.blasts.texs, 84); this.nub.claro.value.setRGB(0.8, 0.92, 0.95); this.nub.sombra.value.setRGB(0.3, 0.5, 0.58); this.nub.luz.value.setRGB(0.5, 0.7, 0.66); t.root.add(this.nub.mesh);
    this.nub.L.forEach((p, i) => { p.capa = [RACIMO, HUMO][i % 2]!; p.gira = r() * 6.28; p.espejo = r() < 0.5 ? -1 : 1; p.sem = r() * 9; });
  }
  private pon(g: THREE.BufferGeometry, m: THREE.Material, n: string, orden: number, mundo = false) { const e = new THREE.Mesh(g, m); e.name = n; e.frustumCulled = false; e.matrixAutoUpdate = false; if (!mundo) e.matrix.copy(this.M); e.castShadow = e.receiveShadow = false; e.userData.lejos = true; e.renderOrder = orden; this.geos.push(g); this.mats.push(m); this.vis.push(e); this.t.root.add(e); return e; }
  /** Malla en metros (a lo ancho, a lo largo): tupida junto a la pista, floja a los lados. */
  private lamina() {
    const X: number[] = []; for (const l of [-1, 1]) for (let i = 0; i <= 30; i++) { const k = i / 30; X.push(l * (0.01 + k * 70 + k ** 3 * 470)); } X.sort((a, b) => a - b);
    const S: number[] = []; for (let s = -260; s <= this.o.boca + 420; s += 7) S.push(s); const p: number[] = [], I: number[] = []; for (const s of S) for (const x of X) p.push(x, 0, -s);
    const n = X.length; for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n - 1; i++) { if (i === 30) continue; const a = j * n + i; I.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); } // las dos hojas no comparten el canto del centro
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); return g;
  }
  /** Cuánto ha subido el agua en el metro `s`. */
  private sube(s: V): V { return clamp(this.uCabeza.sub(s).div(CUESTA), 0, 1); }
  private agua(yN: number) {
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), { boca, alto } = this.o; m.name = 'mar levantado'; m.fog = false; const G: V = positionGeometry, e: V = abs(G.x), s: V = G.z.negate(), lado: V = G.x.sign();
    // el canto se queda atrás y cuelga: primero se abre alrededor de la pista, luego pasa por encima y se junta
    const k: V = this.sube(s), kk: V = clamp(k.mul(2).sub(exp(e.div(-90))), 0, 1).toVar(), a: V = smoothstep(0, 0.64, kk).toVar(), abre: V = exp(e.div(-46)).mul(48).mul(smoothstep(0, 0.06, kk)).mul(smoothstep(1, 0.5, kk));
    const w: V = smoothstep(boca, boca + 45, s).mul(64), fin: V = mix(float(1), smoothstep(w, w.add(50), e), smoothstep(boca + 10, boca + 45, s)), cola: V = smoothstep(boca + 400, boca + 230, s);
    const mece: V = oleaje(vec2(G.x, s).mul(1.35), this.uT.mul(0.55)).toVar(), cima: V = float(alto).add(smoothstep(this.o.at + 60, boca - 90, s).mul(34)).add(exp(e.mul(e).div(-9000)).mul(9)).add(mece.x.mul(11)).add(mece.y.mul(4.5)), cae: V = this.uCae.mul(this.uCae).oneMinus();
    const falda: V = smoothstep(500, 210, e), roto: V = smoothstep(boca - 6, boca + 70, s).mul(sin(s.div(13).add(e.mul(0.05))).mul(0.13).add(sin(s.div(31).add(lado.mul(2)).add(e.mul(0.03))).mul(0.17)).add(sin(s.div(5.3)).mul(0.03)).add(0.3)).oneMinus(), f: V = a.mul(fin).mul(cola).mul(falda).mul(cae).mul(roto), y: V = mix(float(yN + 0.6), cima, f);
    m.positionNode = vec3(G.x.add(lado.mul(abre)), y, G.z);
    const L: V = varying(vec3(G.x.add(lado.mul(abre)), s, y)), Q: V = varying(vec4_(kk, f, e, a)), T = this.uT;
    m.colorNode = Fn(() => {
      const P: V = L.xy.toVar(), borde: V = rizoEn(vec2(P.y, P.x), 40).z.toVar(); Discard(Q.x.lessThan(0.012)); Discard(P.y.add(borde.mul(26)).greaterThan(boca + 13).and(abs(P.x).lessThan(borde.mul(9).add(47))));
      const v: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(v).toVar(), d: V = v.div(l).toVar(), cerca: V = exp(l.mul(-0.006)).toVar();
      // lo que hay dentro se lee más hondo que la superficie, con el rizo torciendo la mirada
      const r1: V = rizoEn(P, 58, vec2(T.mul(1.6), T.mul(-2.3))).toVar(), r2: V = rizoEn(vec2(P.y, P.x), 19, vec2(T.mul(-1.9), T.mul(1.2))).toVar(), rz: V = r1.xy.mul(0.5).add(r2.xy.mul(0.34)).toVar(), pared: V = smoothstep(0.97, 0.7, Q.y).toVar(), hondo: V = d.y.max(0.09).reciprocal().min(5);
      const ejeS: V = vec3(-this.M.elements[8]!, -this.M.elements[9]!, -this.M.elements[10]!), ejeX: V = vec3(this.M.elements[0]!, this.M.elements[1]!, this.M.elements[2]!), en: V = vec2(dot(d, ejeX), dot(d, ejeS)).mul(hondo), H: V = P.add(en.mul(9)).add(rz.mul(1.1)).toVar();
      // la red de luz, en dos tamaños
      const red: V = redDeLuz(H.div(vec2(64, 78)), T.mul(0.75)).mul(0.75).add(redDeLuz(H.add(17).div(vec2(150, 190)), T.mul(0.5)).mul(0.6)).toVar();
      const foco: V = normalize(ejeS.add(ejeX.mul(0.2)).add(vec3(0, 0.4, 0))), alSol: V = max(dot(normalize(d.add(ejeX.mul(rz.x.mul(0.03))).add(vec3(0, 1, 0).mul(rz.y.mul(0.02)))), foco), 0).toVar(), sol: V = pow(alSol, 90).mul(2.4).add(pow(alSol, 14).mul(0.75)).add(pow(alSol, 3).mul(0.12)).toVar(); // el sol, torcido por el agua: siempre delante y arriba, hacia la boca
      const bulto: V = rizoEn(H, 260, vec2(T.mul(3), 0)).z.mul(0.62).add(r1.z.mul(0.28)).add(r2.z.mul(0.1)).toVar(), haces: V = smoothstep(0.42, 0.68, rizoEn(vec2(P.y.add(abs(P.x).mul(0.35)).add(T.mul(3)), sin(T.mul(0.1)).mul(6)), 330).z.toVar()).toVar(), baja: V = smoothstep(yN * 0.75, alto, L.z).toVar(), pasa: V = smoothstep(0.36, 0.7, bulto).mul(0.85).add(0.1).mul(baja.mul(baja).mul(0.85).add(0.15)).add(haces.mul(pared).mul(0.35).mul(baja));
      const luz: V = uFogSun.mul(0.5).add(uFogCol.mul(0.5)).add(0.12).toVar(), agua: V = mix(vec3(0.002, 0.03, 0.05), vec3(0.015, 0.3, 0.34), pasa).toVar();
      agua.assign(agua.add(vec3(0.2, 0.95, 0.82).mul(red.mul(pared.mul(-0.8).add(1)).mul(sol.mul(0.8).add(0.5)))).add(vec3(0.4, 1.05, 0.86).mul(sol).mul(pasa.mul(0.75).add(0.06))));
      // por debajo es un espejo roto: a ras de vista, el cielo que entra por la boca
      const n: V = normalize(ejeX.mul(rz.x.mul(0.16)).add(ejeS.mul(rz.y.mul(0.16))).sub(vec3(0, 1, 0))), nv: V = abs(dot(n, d)), fr: V = pow(nv.oneMinus(), 5).mul(0.55), ref: V = mix(uZen.mul(0.5), uFogSun, pow(alSol, 3)); const brillo: V = pow(max(dot(d.sub(n.mul(dot(n, d).mul(2))), uSun), 0), 60).mul(1.6);
      // paredes y cantos: agua que chorrea, con sus vetas; el canto, espuma
      const ch: V = espuma(vec2(P.y.add(P.x.mul(0.3)), L.z.sub(T.mul(-13))), smoothstep(0.08, 0.6, pared).mul(0.22).add(0.04), cerca, 5).toVar(), canto: V = smoothstep(16, 0, Q.z).mul(smoothstep(1, 0.86, Q.x)).add(smoothstep(0.05, 0.012, Q.x).mul(0.7)).add(smoothstep(0.03, 0, Q.y).mul(0.5)).add(smoothstep(9, 0, Q.z).mul(0.3)).add(smoothstep(boca - 22, boca + 6, P.y).mul(smoothstep(80, 40, abs(P.x))).mul(0.8)).toVar(), es: V = espuma(vec2(P.x.mul(1.6), P.y).add(rz.mul(2)).add(vec2(L.z.mul(0.7), 0)), clamp(canto, 0, 1).mul(0.4).add(0.05), cerca).toVar();
      const blanca: V = max(ch.x.mul(pared).mul(0.4), es.x.mul(0.8)).mul(smoothstep(0.3, 0.62, r2.z.mul(0.6).add(r1.z.mul(0.4))).mul(0.75).add(0.25)).toVar(), leche: V = max(ch.y.mul(pared), es.y).mul(0.2);
      const c: V = agua.mul(luz).mul(1.5).add(vec3(0.1, 0.4, 0.4).mul(leche).mul(luz)).add(ref.mul(fr)).add(uFogSun.mul(brillo)).toVar(); c.assign(mix(c, mix(vec3(0.42, 0.66, 0.68), vec3(1, 1.02, 0.98), sol.add(0.2).min(1)).mul(uFogSun.mul(0.5).add(uFogCol.mul(0.7))), blanca));
      return mix(c, mix(vec3(0.05, 0.3, 0.34), vec3(0.55, 1, 0.86), pow(alSol, 8)).mul(luz), exp(l.mul(uFogD).mul(-1.5)).oneMinus());
    })(); return m;
  }
  /** Chorros de mar a techo: los finos, pegados a la pista; los gordos, lejos. */
  private columnas(r: () => number) {
    const p: number[] = [], c: number[] = [], I: number[] = [], N = 9, R = 16; for (let j = 0; j < 46; j++) { const l = j % 2 ? 1 : -1, lejos = r() ** 1.7, x = l * (25 + lejos * 120), s = -110 + (j / 46) * (this.o.boca + 40) + r() * 14, w = 0.7 + r() * 0.9 + lejos * 5, sem = r(), b = p.length / 3; for (let h = 0; h <= R; h++) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; p.push(Math.cos(a), h / R, Math.sin(a)); c.push(x, s, w, sem); if (h < R && i < N) { const k = b + h * (N + 1) + i; I.push(k, k + 1, k + N + 2, k, k + N + 2, k + N + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(I); return g;
  }
  private chorro(yN: number) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'chorros que suben'; m.fog = false; m.forceSinglePass = true; const G: V = positionGeometry, C: V = attribute('aC', 'vec4'), T = this.uT, alto = this.o.alto, h: V = G.y;
    // salen antes que la superficie, cada uno a su hora; al caer el techo se rompen
    const k: V = clamp(this.uCabeza.add(170).sub(C.y).sub(C.w.mul(70)).div(210), 0, 1), sale: V = k.mul(k).mul(k.mul(-2).add(3)), H: V = float(alto + 6 - yN).mul(sale).mul(this.uCae.oneMinus()), y: V = h.mul(H).add(yN), gordo: V = pow(h.sub(0.5).mul(2).abs(), 5).mul(2.6).add(1).mul(sin(h.mul(21).sub(T.mul(4)).add(C.w.mul(40))).mul(0.16).add(1)), dobla: V = sin(h.mul(3.4).add(C.w.mul(30)).add(T.mul(0.5))).mul(C.z.mul(0.9));
    m.positionNode = vec3(C.x.add(G.x.mul(C.z).mul(gordo)).add(dobla), y, C.y.negate().add(G.z.mul(C.z).mul(gordo)).add(dobla.mul(0.6)));
    const A: V = varying(vec4_(TSL.atan(G.z as any, G.x as any), y, C.z, C.w)), K: V = varying(vec3(h, sale, G.x)), n: V = normalize(varying(vec3(G.x, 0, G.z)));
    const v: V = positionWorld.sub(cameraPosition), l: V = length(v), es: V = espuma(vec2(A.x.abs().mul(A.z).mul(1.4).add(A.w.mul(90)), A.y.sub(T.mul(30))), float(0.3), exp(l.mul(-0.01)), 7), eM: V = vec3(this.M.elements[0]!, 0, this.M.elements[2]!), eZ: V = vec3(this.M.elements[8]!, 0, this.M.elements[10]!), nw: V = normalize(eM.mul(n.x).add(eZ.mul(n.z))), canto: V = pow(abs(dot(nw, normalize(v))).oneMinus(), 1.5), al: V = pow(max(dot(normalize(v), uSun), 0), 4);
    m.colorNode = mix(mix(vec3(0.05, 0.36, 0.4), vec3(0.75, 0.95, 0.94), es.x).mul(uFogSun.mul(al.mul(1.3).add(0.45)).add(uFogCol.mul(0.6))).add(vec3(0.3, 0.8, 0.75).mul(canto.mul(0.35))), uFogCol, exp(l.mul(uFogD).mul(-1)).oneMinus());
    m.opacityNode = es.x.mul(0.62).add(canto.mul(0.34)).add(0.08).mul(smoothstep(0, 0.04, K.y)).mul(smoothstep(1.0, 0.9, K.x.mul(smoothstep(0.98, 0.9, K.y)).add(es.z.mul(0.25)))).mul(smoothstep(4, 14, l)).min(0.92); return m;
  }
  /** La manta, en unidades de medio ancho: x a lo ancho, z hacia atrás. aE: cuánto falta para el borde, y lo que bate cada punto. */
  private bicho() {
    const p: number[] = [], e: number[] = [], I: number[] = [], NX = 32, NY = 10; for (let i = 0; i <= NX; i++) { const x = (i / NX) * 2 - 1, a = Math.abs(x), de = 0.42 - 0.62 * a * a - 0.02 * a + 0.05 * Math.exp(-(((a - 0.13) / 0.05) ** 2)) * 2.4 - 0.05 * Math.exp(-((a / 0.07) ** 2)), at = -0.46 + 0.62 * a ** 0.75 - 0.36 * a * a; for (let j = 0; j <= NY; j++) { const v = j / NY, y = at + (Math.max(at, de) - at) * v, b = Math.sin(Math.PI * v); p.push(x, -0.11 * b * (1 - a) ** 1.6, -y); e.push(Math.min(1, b * 1.6) * Math.min(1, (1 - a) * 5), a); if (i && j) { const k = i * (NY + 1) + j; I.push(k, k - 1, k - NY - 2, k, k - NY - 2, k - NY - 1); } } }
    for (let j = 0; j <= 16; j++) { const v = j / 16, w = 0.026 * (1 - v) + 0.004, k = p.length / 3; p.push(-w, 0, 0.42 + v * 1.25, w, 0, 0.42 + v * 1.25); e.push(1 - v, -v, 1 - v, -v); if (j) I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 2)); g.setIndex(I); return g;
  }
  /** Ciento cuarenta peces en tres corros, de tres a siete metros. aF: sitio y tamaño; aH: hora. */
  private banco(r: () => number) {
    const n = 140, g = new THREE.InstancedBufferGeometry(), F: number[] = [], H: number[] = []; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0.13, 0, -0.18, -0.13, 0, -0.18, 0.1, 0, 0.14, -0.1, 0, 0.14, 0.015, 0, 0.36, -0.015, 0, 0.36, 0.17, 0, 0.56, -0.17, 0, 0.56], 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(new Array(18).fill(1), 2)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6, 6, 5, 7, 6, 8, 5]);
    for (let i = 0; i < n; i++) { const [cx, cz, R] = [[-46, 90, 26], [40, 150, 32], [-14, 215, 24]][i % 3]!, a = r() * 6.283, q = Math.sqrt(r()) * R!; F.push(cx! + Math.cos(a) * q * 0.7, -1.5 - r() * 3.5, -cz! - Math.sin(a) * q * 1.5, 3 + r() ** 2 * 4.5); H.push(r()); } g.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(F), 4)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(H), 1)); g.instanceCount = n; return g;
  }
  /** Lo que nada en el techo se ve solo a contraluz: oscuro, comido por el agua en los bordes y con algún hilo de luz por el lomo. */
  private silueta(pez: boolean) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = pez ? 'peces a contraluz' : 'manta a contraluz'; m.fog = false; m.forceSinglePass = true; const G: V = positionGeometry, T = this.uT, E: V = attribute('aE', 'vec2');
    if (pez) { const F: V = attribute('aF', 'vec4'), h: V = attribute('aH', 'float'), cul: V = sin(G.z.mul(5).sub(T.mul(h.mul(3).add(8))).add(h.mul(40))).mul(G.z.add(0.5)).mul(0.11), va: V = vec3(sin(T.mul(0.5).add(h.mul(6))).mul(3), 0, sin(T.mul(0.37).add(h.mul(17))).mul(8)); m.positionNode = vec3(G.x.add(cul), G.z.mul(-0.18), G.z).mul(F.w).add(F.xyz).add(va); }
    else { const a: V = E.y.max(0), cola: V = E.y.negate().max(0), b: V = sin(T.mul(1.9).sub(a.mul(1.5))).mul(0.26).add(0.04); m.positionNode = vec3(G.x.mul(b.abs().mul(-0.16).add(1)).add(sin(cola.mul(4).sub(T.mul(1.3))).mul(cola).mul(0.1)), G.y.add(b.mul(a.mul(a))).add(sin(cola.mul(3).sub(T.mul(1.6))).mul(cola).mul(0.08)), G.z); }
    const e: V = varying(E.x), l: V = length(positionWorld.sub(cameraPosition)), red: V = pez ? float(0) : redDeLuz(positionWorld.xz.div(38), T.mul(0.8)); m.colorNode = mix(vec3(0.003, 0.03, 0.042).add(vec3(0.05, 0.3, 0.27).mul(red.mul(0.4))), vec3(0.03, 0.22, 0.24), exp(l.mul(-0.0022)).oneMinus()); m.opacityNode = smoothstep(0, pez ? 0.1 : 0.5, e).mul(pez ? 0.75 : 0.9).mul(this.uCuelga).mul(smoothstep(14, 40, l)).mul(smoothstep(this.o.boca - 8, this.o.boca - 60, positionWorld.sub(vec3(this.M.elements[12]!, this.M.elements[13]!, this.M.elements[14]!)).dot(vec3(-this.M.elements[8]!, -this.M.elements[9]!, -this.M.elements[10]!)))); return m;
  }
  /** La claridad que entra por la boca: es lo más claro de allí abajo, y se apaga al llegar para no velar la salida. */
  private claridad() {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.name = 'claridad de la boca'; m.fog = false; const c: V = length(positionGeometry.xy.sub(vec2(0, 6)).div(vec2(150, 118)));
    m.colorNode = mix(vec3(0.35, 0.85, 0.8), uFogSun, exp(c.mul(-3))).mul(exp(c.mul(c).mul(-5)).mul(0.75).add(exp(c.mul(-9)).mul(0.6))).mul(smoothstep(1, 0.5, c)); m.opacityNode = this.uCuelga.mul(this.uLuz); return m;
  }
  /** Tiras pegadas a lo que se pisa. */
  private suelo() {
    const p: number[] = [], I: number[] = [], { s0, boca } = this.o, v = new THREE.Vector3(); for (const b of this.t.lv.blocks) { if (b.role !== 'floor' || b.trigger || b.motion || b.s1 < s0 - 30 || b.s0 > s0 + boca + 10) continue; const n = Math.max(1, Math.round((b.s1 - b.s0) / 10)); for (let i = 0; i <= n; i++) { const s = b.s0 + ((b.s1 - b.s0) * i) / n, y = b.y0 + ((b.y1 - b.y0) * i) / n + 0.16, k = p.length / 3; for (const x of [b.x0, b.x1]) { v.setFromMatrixPosition(this.t.marco(s, x, y)); p.push(v.x, v.y, v.z); } if (i) I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); return g;
  }
  private baila() {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.name = 'luz de agua'; m.fog = false; const T = this.uT, W: V = positionWorld.xz, E = this.M.elements, s: V = positionWorld.sub(vec3(E[12]!, E[13]!, E[14]!)).dot(vec3(-E[8]!, -E[9]!, -E[10]!)), red: V = redDeLuz(W.div(26), T.mul(0.9));
    m.colorNode = vec3(0.32, 1, 0.88).mul(red.mul(2.6).add(0.04)).mul(uFogSun.mul(0.5).add(0.3)); m.opacityNode = smoothstep(0.7, 0.95, this.sube(s)).mul(smoothstep(this.o.boca + 5, this.o.boca - 30, s)).mul(this.uCae.oneMinus()); return m;
  }
  /** Cuánto de levantado está encima de la nave, y `x`, sus metros desde s0. */
  mueve(s: number, seg: number, cam: THREE.Vector3) {
    const { s0, at, boca } = this.o, x = s - s0, on = x > at - 420 && x < boca + 620; for (const v of this.vis) v.visible = on; if (!on) { this.nub.mesh.visible = false; this.uCuelga.value = 0; this.uCabeza.value = -1e4; this.antes = x; return; }
    this.uT.value = seg % 2000; this.uCabeza.value = x + guion([[-420, -300], [-330, -40], [-230, 120], [-120, 265], [0, 425], [130, 640], [boca - at, 1100]], x - at); this.uCuelga.value = ss(at - 190, at - 10, x);
    const c = Math.max(0, Math.min(1, (x - boca + 4) / 150)); this.uCae.value = c; if (c > 0) this.uCuelga.value = 1 - ss(0, 1, c);
    this.uLuz.value = ss(at - 60, at + 60, x) * (1 - ss(boca - 90, boca + 20, x));
    // la manta entra por la izquierda, cruza la luz del sol por delante de ti y se va hacia la boca; va hocico abajo para que se le vea el vientre. Los peces la acompañan
    const d = Math.max(0, Math.min(1.1, (x - at + 70) / (boca - at + 20))), sm = x + 118 + 46 * d, R = 50, ce = (e: number) => this.o.alto + 8 + bovedaEn(e, at, boca); this.manta.matrix.copy(this.M).multiply(mA.makeTranslation(-62 + 104 * d, ce(sm) - 15 + 46 * ss(boca - 250, boca - 120, x), -Math.min(sm, boca - 62))).multiply(mA.makeRotationFromEuler(eu.set(-0.36, -0.55 + 0.45 * d, 0.22 - 0.3 * d))).multiply(mA.makeScale(R, R, R));
    this.peces.matrix.copy(this.M).multiply(mA.makeTranslation(0, ce(x + 120) - 7, -(x - 10 + 60 * d)));
    this.manta.visible = this.peces.visible = x < boca - 40; this.manta.matrixWorldNeedsUpdate = this.peces.matrixWorldNeedsUpdate = true;
    // lo que cae levanta la espuma: revienta a los dos lados, sube más que el techo y se deshace
    const g = x - boca + 6, M = this.M, yN = this.o.nivel, techo = M.elements[13]! + this.o.alto; if (g > 0) this.nub.L.forEach((p, i) => { const l = i % 2 ? 1 : -1, a = ((i * 0.618) % 1), b = ((i * 0.381 + 0.2) % 1), ds = boca - 10 + a * 560, k = (g - a * 60 - b * 40) / 330; if (k <= 0 || k >= 1) { p.op = 0; return; } const ex = l * (84 + b * 135 + k * 16), H = (techo - yN) * (1.45 + 1.1 * ((i * 0.271) % 1)), y = yN + H * (1 - (1 - Math.min(1, k * 1.9)) ** 2) * (1 - 0.35 * Math.max(0, k - 0.55)) * (0.35 + 0.65 * ((i * 0.733) % 1)); const v = new_.set(ex, y - M.elements[13]!, -ds).applyMatrix4(M); p.x = v.x; p.y = v.y; p.z = v.z; p.r = 26 + 50 * Math.sqrt(k) * (0.7 + 0.6 * b); p.h = 1.25; p.f = 6 + k * 44; p.op = 0.85 * ss(0, 0.06, k) * (1 - ss(0.55, 1, k)); p.rompe = 0.5 * k; }); else for (const p of this.nub.L) p.op = 0; this.nub.pinta(cam);
    if (this.antes < boca + 60 && x >= boca + 60 && x - this.antes < 12) { this.q.suena('boom', -0.7, 25); this.q.suena('boom', 0.7, 35); this.q.suena('ram', 0, 15); this.q.tiembla(2.4); this.q.empuja(6); }
    if (this.antes < at - 235 && x >= at - 235 && x - this.antes < 12) { this.q.suena('bramido', -0.5, 60); this.q.tiembla(0.5); } this.antes = x;
  }
  tira() { this.nub.mesh.geometry.dispose(); (this.nub.mesh.material as THREE.Material).dispose(); for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); }
}
const new_ = new THREE.Vector3(), mA = new THREE.Matrix4(), eu = new THREE.Euler(), vec4_ = (a: V, b: V, c: V, d: V): V => (TSL as any).vec4(a, b, c, d);
