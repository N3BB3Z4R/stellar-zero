// Dibujo y cámara del tubo de La Garganta. La pista se enrolla sola porque todo se coloca con `cu.at` (curve.ts); aquí están las placas curvas, el fuego que hay detrás, el aro donde se va a caer al cruzar y la cámara.
// Solo existe en los niveles con `tubos`. Nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { type Giro, RADIO, VUELTA, cerrado, cierre, copia, iguala, medioGiro } from '../sim/tubo.ts';
import { topAt } from '../sim/sim.ts';
import type { Block, Level, State } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { hileras, type Geo } from './geo.ts'; import { rodaja } from './ligeras.ts'; import { anclas } from './tramos.ts';
import type { Mover } from './track.ts';
import { shared } from './shared.ts'; import { MOVIL } from './movil.ts';
import { uBeat } from './materials.ts'; import { Entranas, luzPlaca, uAlba, uBrasa, uCanto, uFondo, uHorno, uNave } from './mundos/garganta.ts'; import { apagaTodo, seApaga, vano } from './apagon.ts';
const { abs, attribute, cos, float, fract, mix, mx_noise_float, positionGeometry, positionView, sin, smoothstep, uv, vec3 } = TSL as any;

const FUEGO = 50, /** la cámara no gira más deprisa que esto, en radianes por segundo, salvo en la media vuelta del cruce */ TOPE = 2.1; // la nave gira hasta 1,9 (106° por segundo), y algo más si el tubo la empuja; el muelle pone el arranque y la frenada
const uGira = shared(0); /* metros de pared que ha girado el tubo */
const uAro = shared(new THREE.Vector3(0.2, 3, 2.2));

/** Placa curva: cubierta, canto y panza en columnas de 2 m, para que siga la pared. */
export function placaTubo(lv: Level, cu: Curve, b: Block, sink: (k: string) => Geo, trim: string) {
  const o = new Float64Array(12), n = Math.max(2, Math.ceil((b.x1 - b.x0) / 2)), m = Math.max(2, Math.ceil((b.s1 - b.s0) / 4)), W = b.x1 - b.x0, rnd = ((b.id * 0.618) % 1) * 0.98, g = sink('deck|' + b.surf), t = sink('trim|' + trim), l = sink('warn|');
  const vecino = (s: number, x: number) => lv.blocks.some((q) => q !== b && q.role === 'floor' && !q.motion && s >= q.s0 - 0.1 && s <= q.s1 + 0.1 && Math.abs(topAt(q, s) - topAt(b, s)) < 0.25 && [-VUELTA, 0, VUELTA].some((d) => (!d || cerrado(lv, s)) && x >= q.x0 + d - 0.1 && x <= q.x1 + d + 0.1));
  const V = (q: Geo, s: number, x: number, y: number, ao: number, e: number, f: number, w = 0) => { cu.at(s, x, topAt(b, s) + y, o); return q.v(o[0]!, o[1]!, o[2]!, x, s, ao, e, f, rnd, w); };
  let A: number[] = [], B: number[] = []; const lado = [[], []] as [number, boolean][][], punta = [b.s0, b.s1].map((s) => !vecino(s + (s === b.s0 ? -0.2 : 0.2), (b.x0 + b.x1) / 2));
  for (let i = 0; i <= m; i++) {
    const s = b.s0 + ((b.s1 - b.s0) * i) / m, sm = Math.min(b.s1 - 0.3, Math.max(b.s0 + 0.3, s)), L = !vecino(sm, b.x0 - 0.3), R = !vecino(sm, b.x1 + 0.3), f = Math.min(punta[0] ? s - b.s0 : 99, punta[1] ? b.s1 - s : 99), a: number[] = [], c: number[] = []; lado[0]!.push([s, L]); lado[1]!.push([s, R]);
    for (let k = 0; k <= n; k++) { const x = b.x0 + (W * k) / n; a.push(V(g, s, x, 0, hileras(W), Math.min(L ? x - b.x0 : 99, R ? b.x1 - x : 99, W / 2), f, (x - b.x0) / hileras(W))); c.push(V(t, s, x, -0.9, 0.55, 0, 99)); }
    if (i) for (let k = 0; k < n; k++) { g.quad(A[k]!, A[k + 1]!, a[k + 1]!, a[k]!); t.quad(B[k]!, c[k]!, c[k + 1]!, B[k + 1]!); } A = a; B = c;
  }
  // cantos: un bordillo bajo con su línea encendida, que es por donde se lee la placa de lejos
  for (const d of [0, 1]) { let P: number[] = [], Q: number[] = []; const x = d ? b.x1 : b.x0, z = d ? 1 : -1; lado[d]!.forEach(([s, on], i) => { const p = [[0, -0.05], [0.25, 0.32], [0.7, 0.32], [0.8, -0.9], [0, -0.9]].map(([e, y]) => V(t, s, x + z * e!, y!, 1, 0, 99, 0.6)), q = [[0.22, 0.34], [0.72, 0.34]].map(([e, y]) => V(l, s, x + z * e!, y!, 1, 0, 99)); if (i && on) { for (let k = 0; k < 4; k++) z > 0 ? t.quad(P[k]!, P[k + 1]!, p[k + 1]!, p[k]!) : t.quad(P[k]!, p[k]!, p[k + 1]!, P[k + 1]!); z > 0 ? l.quad(Q[0]!, Q[1]!, q[1]!, q[0]!) : l.quad(Q[0]!, q[0]!, q[1]!, Q[1]!); } P = p; Q = q; }); }
  // dientes de engranaje por fuera del bordillo: solo se ven, no se pisan
  for (const d of [0, 1]) { const x = (d ? b.x1 : b.x0) + (d ? 0.8 : -0.8), z = d ? 1 : -1; for (let s = b.s0 + 1.2; s < b.s1 - 2.2; s += 3.6) { if (vecino(s + 0.9, x)) continue; const q = [[0, 0.9], [1.1, 1.5]].map(([e, w]) => [[s, -0.12], [s + 0.9 * 2, -0.12], [s + 0.9 * 2, -0.9], [s, -0.9]].map(([a, y]) => V(t, a! + (e ? (a === s ? 0.25 : -0.25) : 0), x + z * e!, y!, w! * 0.6, 0, 99, 0.7))), [A0, B0] = q as [number[], number[]]; for (const [i, k] of [[0, 1], [1, 2], [3, 0]] as const) z > 0 ? t.quad(A0[i]!, A0[k]!, B0[k]!, B0[i]!) : t.quad(A0[i]!, B0[i]!, B0[k]!, A0[k]!); z > 0 ? t.quad(B0[0]!, B0[1]!, B0[2]!, B0[3]!) : t.quad(B0[0]!, B0[3]!, B0[2]!, B0[1]!); } }
  for (const e of [0, 1]) if (punta[e]) { const s = e ? b.s1 : b.s0; let p: number[] = []; for (let k = 0; k <= n; k++) { const x = b.x0 + (W * k) / n, q = [V(l, s, x, 0.02, 1, 0, 99), V(l, s, x, -0.35, 1, 0, 99), V(t, s, x, -0.35, 0.8, 0, 99, 0.5), V(t, s, x, -0.9, 0.6, 0, 99)]; if (k) for (const h of [0, 2]) e ? l === t || h ? t.quad(p[h]!, q[h]!, q[h + 1]!, p[h + 1]!) : l.quad(p[h]!, q[h]!, q[h + 1]!, p[h + 1]!) : h ? t.quad(p[h]!, p[h + 1]!, q[h + 1]!, q[h]!) : l.quad(p[h]!, p[h + 1]!, q[h + 1]!, q[h]!); p = q; } }
}

/** Los bloques que se mueven a lo ancho giran alrededor del eje en vez de ir en recta. */
export function gira(lv: Level, cu: Curve, m: Mover, fx: number, fy: number) {
  const s = (m.b.s0 + m.b.s1) / 2, a = fx / RADIO; if (!cerrado(lv, s)) { m.obj.position.copy(m.base).addScaledVector(m.R, fx).addScaledVector(m.U, fy); return; }
  cu.at(s, 0, RADIO, O); C.set(O[0]!, O[1]!, O[2]!); m.obj.quaternion.setFromAxisAngle(E.crossVectors(m.R, m.U), a); m.obj.position.copy(C).sub(C.applyQuaternion(m.obj.quaternion));
  if (fy) { cu.at(s, (m.b.x0 + m.b.x1) / 2 + fx, 0, O); m.obj.position.x += O[6]! * fy; m.obj.position.y += O[7]! * fy; m.obj.position.z += O[8]! * fy; } // lo que se hunde cae hacia el fuego, no hacia abajo
}
const O = new Float64Array(12), C = new THREE.Vector3(), E = new THREE.Vector3();
/** Antes de interpolar: el paso anterior, en las mismas cuentas que el de ahora. */
export function empalma(a: State, b: State) { const n = (b.cruces ?? 0) - (a.cruces ?? 0); if (n < 0 || n > 4) return; iguala(a, b, n); a.cruces = b.cruces; }

export class Tubos {
  private dentro: Entranas;
  root = new THREE.Group(); /** giro de la cámara en el último fotograma, en grados por segundo, sin contar y contando el cruce */ mide = { v: 0, cruce: 0 };
  private lv: Level; private cu: Curve; private fuego: THREE.Mesh; private aro: THREE.Mesh; private sombra: THREE.Mesh; private A = 0; private va = 0; private fue = 0; private Y = 0; private vy = 0; private ux = 0; private listo = false; private o = new Float64Array(12); private U = new THREE.Vector3(); private antes = new THREE.Vector3();
  constructor(lv: Level, cu: Curve, pista: THREE.Object3D, fuera: (THREE.Object3D | null | undefined)[]) {
    this.lv = lv; this.cu = cu;
    // como en el mar: por capas y sin tocar las luces. Y sin sombra propia: con el techo cerrado el interior quedaría negro
    for (const g of fuera) g?.traverse((o: any) => { if (o.isLight || o.userData.dentro) return; this.ajeno.push([o, o.layers.mask, o.userData.capas]); }); this.asoma(0);
    pista.traverse((o: any) => { if (!o.isMesh) return; o.castShadow = o.userData.sh = false; o.material = this.copia(o.material); });
    this.dentro = new Entranas(lv, cu); this.root.add(this.dentro.root, (this.fuego = this.garganta(cu)), (this.aro = this.anillo()), (this.sombra = this.mancha())); if (lv.flechas) this.root.add(this.flechas()); if (seApaga(lv.id)) { apagaTodo(pista); apagaTodo(this.root); }
  }
  private ajeno: [THREE.Object3D, number, unknown][] = []; private ve = true;
  /** El paisaje de fuera: se ve antes de que el tubo se cierre y cerca de donde se abre, si hay más de 400 m de aire libre; dentro, no. Lo que lleve `userData.dentro` se ve siempre. */
  private asoma(s: number) { const q = this.lv.tubos!, a = q[0]!, z = q[q.length - 1]!, ve = q.every((t) => s < t.s0 + t.ent + 30 || s > t.s1 - t.ent - 260) && (a.s0 > 400 || s > a.s1) && (s < z.s1 - z.ent - 260 || this.lv.length - z.s1 > 100 || a.s0 > 400); this.abre(ve); }
  private abre(ve: boolean) { if (ve === this.ve) return; this.ve = ve; for (const [o, m, c] of this.ajeno) { o.layers.mask = ve ? m : 0; if (c) o.userData.capas = ve ? c : 0; if (MOVIL) o.userData.fuera = !ve; /* para juntas.ts: quien está en una malla juntada ya lleva la máscara a cero */ } }
  /** Para preparar el mapa: si lo de fuera se llega a ver en algún metro, lo enseña ya y devuelve cómo dejarlo como estaba. Sin esto se compilaba al salir del tubo, junto a la meta, con un parón de casi tres segundos. */
  todo(): () => void { const antes = this.ve; for (let s = 0; !this.ve && s < this.lv.length; s += 20) this.asoma(s); return () => this.abre(antes); }
  private copias = new Map<THREE.Material, THREE.Material>();
  /** Copia de los materiales de la pista con luz propia y pareja (el reflejo del sol y del cielo, que aquí no hay, casi fuera): dentro no llega el sol, y la placa tiene que leerse igual abajo que en el techo. Con rayas cada 12 m, que son la velocidad. */
  private copia(m: any): THREE.Material {
    let c: any = this.copias.get(m); if (c) return c; c = m.clone(); for (const k of Object.keys(m)) if (k.endsWith('Node')) c[k] = m[k]; this.copias.set(m, c); const n = String(m.name), a = m.emissiveNode ? vec3(m.emissiveNode) : vec3(0); if (/aviso/.test(n) && m.colorNode) { const q = smoothstep(0.35, 0.08, vec3(m.colorNode).y).mul(smoothstep(0.1, 0.4, vec3(m.colorNode).x)); c.colorNode = mix(vec3(0.012, 0.01, 0.01), vec3(0.75, 0.03, 0.015), q); c.emissiveNode = vec3(1.7, 0.07, 0.03).mul(q); return c; } /* los muros, en rojo y negro y con luz propia: se ven desde lejos */ if (/glow/.test(n)) { c.emissiveNode = a.mul(smoothstep(6, 110, positionView.length()).mul(0.8).add(0.2)).mul(uCanto); return c; } /* el canto encendido, de cerca, quemaba media pantalla */
    const s = uv().y, giros = this.lv.giros, raya = smoothstep(0.35, 0.15, abs(fract(s.div(12)).sub(0.5).mul(12))); c.emissiveNode = a.mul(/deck/.test(n) && !/impulso|freno|escudo|resonante|brasa/.test(n) ? 0.22 : 1).add(/deck/.test(n) || m.userData.cubierta ? luzPlaca(s).mul(raya.mul(0.7).add(1)).mul(this.chapa(m, uv().x, s)).add(this.rejas(uv().x, s)).add(giros ? this.vueltas(s, uv().x, giros) : 0) : luzPlaca(s).mul(0.35)); return c;
  }
  /** Lo que devuelve la chapa: su propio dibujo, y cada plancha de 7 × 12 m un poco distinta y más oscura en las juntas. Con luz pareja parecía plástico. */
  private chapa(m: any, x: any, s: any) { const px = x.div(7.2), ps = s.div(12), h = fract(sin(px.floor().mul(12.99).add(ps.floor().mul(78.23))).mul(4375.5)), junta = smoothstep(0, 0.55, abs(fract(px).sub(0.5)).oneMinus().sub(0.5).mul(7.2)).mul(smoothstep(0, 0.7, abs(fract(ps).sub(0.5)).oneMinus().sub(0.5).mul(12))); return (m.colorNode ? vec3(m.colorNode).mul(3.4).clamp(0.25, 1.9) : vec3(1)).mul(h.mul(0.75).add(0.55)).mul(junta.mul(0.7).add(0.3)); }
  /** Respiraderos por los que se ve el horno, en una plancha de cada cinco, y un aro de referencia cada 96 m. */
  private rejas(x: any, s: any) {
    const px = x.div(7.2), ps = s.div(12), h = fract(sin(px.floor().mul(41.3).add(ps.floor().mul(17.77))).mul(9134.7)), a = abs(fract(px).sub(0.5)).mul(7.2), b = abs(fract(ps).sub(0.5)).mul(12), lama = smoothstep(0.32, 0.18, abs(fract(s.div(1.1)).sub(0.5))), lejos = smoothstep(230, 70, s.sub(uNave));
    return mix(uBrasa.mul(vec3(0.5, 0.2, 0.3)), uBrasa.mul(vec3(1.8, 2.4, 2.4)), smoothstep(1.7, 0, a)).mul(smoothstep(1.9, 1.7, a)).mul(smoothstep(3.4, 3.2, b)).mul(lama).mul((TSL as any).step(0.8, h)).mul(uHorno).mul(lejos).add(uFondo.mul(1.2).mul(smoothstep(0.8, 0.5, abs(fract(s.div(96)).sub(0.5)).mul(96))));
  }
  /** Donde el tubo gira: franjas anchas de luz ámbar que se van con el suelo, para que se vea hacia dónde se lleva la nave. */
  private vueltas(s: any, x: any, giros: Giro[]) { let k: any = float(0); for (const q of giros) k = k.add(smoothstep(q.s0, q.s0 + 80, s).mul(smoothstep(q.s1, q.s1 - 80, s))); return vec3(0.075, 0.03, 0.006).mul(smoothstep(0.32, 0.26, abs(fract(x.sub(uGira).div(VUELTA / 8).add(s.mul(0.004))).sub(0.5)).mul(2))).mul(k); }
  private garganta(cu: Curve): THREE.Mesh {
    const p: number[] = [], w: number[] = [], ix: number[] = [], N = 48, o = this.o, q = this.lv.tubos!, s0 = q[0]!.s0 - 180, s1 = q[q.length - 1]!.s1 + 700, M = Math.ceil((s1 - s0) / 10);
    for (let i = 0; i <= M; i++) for (let k = 0; k <= N; k++) { const s = s0 + ((s1 - s0) * i) / M, x = (k / N - 0.5) * VUELTA; this.cu.at(s, x, -FUEGO - vano(this.lv, s), o); p.push(o[0]!, o[1]!, o[2]!); w.push((x / VUELTA) * Math.PI * 2, s); if (i && k && (q.length < 2 || q.some((t) => s > t.s0 - 170 && s < t.s1 + 10))) { /* con varios tubos, entre uno y otro se ve lo de fuera */ const a = i * (N + 1) + k; ix.push(a - N - 2, a - N - 1, a, a - N - 2, a, a - 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(ix);
    // el horno: costra negra con ríos de metal, que late a compás y se aclara a lo lejos. Siempre por debajo de las placas en luz, o no se lee por dónde se pisa
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'garganta'; m.fog = false; const a = uv(), r = vec3(cos(a.x).mul(6), sin(a.x).mul(6), a.y.mul(0.05)), n1 = mx_noise_float(r.add(vec3(0, 0, uBeat.mul(0.03)))), n2 = mx_noise_float(r.mul(3.1).add(n1)), lago = smoothstep(-0.25, 0.45, mx_noise_float(r.mul(0.32).add(9))), v = smoothstep(lago.mul(0.2).add(0.035), 0, abs(n1.add(n2.mul(0.55)))).mul(lago.mul(0.85).add(0.15)), d = positionView.length(), k = smoothstep(80, 700, d), late = fract(uBeat).oneMinus();
    m.colorNode = mix(vec3(0.035, 0.008, 0.005), uBrasa.mul(1.05), v.mul(v)).mul(n2.mul(0.6).add(0.75)).mul(uHorno).mul(late.mul(0.25).add(0.85)).add(uFondo.mul(k.mul(0.5))).add(vec3(1, 0.66, 0.36).mul(smoothstep(uAlba.x, uAlba.y, a.y)).mul(0.35));
    const f = new THREE.Mesh(g, m); f.matrixAutoUpdate = false; f.frustumCulled = false; f.castShadow = false; f.name = 'garganta'; f.updateMatrixWorld(true); rodaja(f, anclas(cu, s0, s1)); return f;
  }
  /** Dónde se va a caer al cruzar: dos anillos y un punto, que laten a compás. Verde azulado si hay placa, rojo si no. */
  private anillo(): THREE.Mesh {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.name = 'cae'; const d = positionGeometry.xy.length(), k = fract(uBeat).oneMinus();
    m.colorNode = uAro.mul(k.mul(0.7).add(0.7)); m.opacityNode = smoothstep(0.35, 0.1, abs(d.sub(3.6))).add(smoothstep(0.25, 0.05, abs(d.sub(k.mul(2.6).add(0.6)))).mul(0.6)).add(smoothstep(0.5, 0.3, d)).min(1);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), m); o.frustumCulled = false; o.castShadow = false; o.name = 'cae'; o.scale.y = 4; /* se ve muy a ras: estirado a lo largo, parece redondo */ o.position.y = -9000; return o;
  }
  private mancha(): THREE.Mesh {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'mancha'; m.colorNode = vec3(0, 0, 0); m.opacityNode = smoothstep(1, 0.35, positionGeometry.xy.div(vec3(2.1, 2.6, 1).xy).length()).mul(float(0.7));
    const o = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.6), m); o.frustumCulled = false; o.castShadow = false; o.name = 'mancha'; o.position.y = -9000; return o;
  }
  /** Flechas de luz que corren por el suelo hacia el lado bueno, todas en una malla. En `uv`, su turno y cuánto queda para el cambio. */
  private flechas(): THREE.Mesh {
    const p: number[] = [], w: number[] = [], ix: number[] = [], o = this.o, pon = (s: number, x: number, h: number, t: number, k: number) => { this.cu.at(s, x, h + 0.14, o); p.push(o[0]!, o[1]!, o[2]!); w.push(t, k); return p.length / 3 - 1; };
    for (const f of this.lv.flechas!) { const d = Math.sign(f.x1 - f.x0), L = f.s1 - f.s0; for (let s = f.s0; s < f.s1; s += 22) for (let j = 0; j < 4; j++) { const x = f.x0 + d * (j * 3.4 - 4.5), h = this.suelo(s, x + d), a = this.suelo(s + 5, x), b = this.suelo(s - 5, x); if (h === null || a === null || b === null) continue; const k = (s - f.s0) / L;
      for (const z of [-1, 1]) { const n = [[0, 2.2], [0, 0.9], [z * 5, -1.1], [z * 5, 0.2]].map(([e, q]) => pon(s + e!, x + d * q!, h, j * 0.22, k)); ix.push(n[0]!, n[1]!, n[2]!, n[0]!, n[2]!, n[3]!); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(ix);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.name = 'flechas'; const q = fract(uBeat.sub(uv().x)), luz = smoothstep(0.55, 0, q); m.colorNode = mix(vec3(0.05, 0.4, 0.5), vec3(1.6, 5, 5.6), luz).mul(uv().y.mul(0.7).add(0.6)); m.opacityNode = luz.mul(0.6).add(0.4);
    const f = new THREE.Mesh(g, m); f.frustumCulled = false; f.castShadow = false; f.name = 'flechas'; return f;
  }
  /** Lo más alto que hay bajo (s, x) en la pared, o nada. */
  private suelo(s: number, x: number): number | null { let h: number | null = null; for (const id of this.lv.bIndex[Math.floor(Math.max(0, s) / 16)] ?? []) { const b = this.lv.blocks[id]!; if (b.role !== 'floor' || s < b.s0 || s > b.s1) continue; const c = copia(this.lv, s, x, (b.x0 + b.x1) / 2); if (x > b.x0 + c - 0.5 && x < b.x1 + c + 0.5) h = Math.max(h ?? -99, topAt(b, s)); } return h; }
  private pega(m: THREE.Mesh, s: number, x: number, y: number) { const q = this.o; this.cu.at(s, x, y, q, true); m.position.set(q[0]!, q[1]!, q[2]!); m.quaternion.setFromRotationMatrix(M4.makeBasis(X.set(q[3]!, q[4]!, q[5]!), Y.set(q[9]!, q[10]!, q[11]!), Z.set(q[6]!, q[7]!, q[8]!))); }
  /** Al principio del fotograma, con la nave ya interpolada: gira su marco si está cruzando y coloca sombra y aro. Devuelve lo que ha saltado `x`. */
  pon(s: number, x: number, y: number, st: State, R: THREE.Vector3, U: THREE.Vector3): number {
    this.d = this.salto(x); this.dentro.pon(s, st.t); this.asoma(s); const g = this.lv.giros; if (g) uGira.value = (g.find((q) => s < q.s1) ?? g[g.length - 1]!).v * st.t % VUELTA; this.coloca(s, x, y, st, R, U); return this.d;
  }
  private coloca(s: number, x: number, y: number, st: State, R: THREE.Vector3, U: THREE.Vector3) {
    const g = this.lv.g, ok = cerrado(this.lv, s), a = ok && st.mode === 1 ? medioGiro(y, st.vy, g) : 0; if (a) { const c = Math.cos(a), n = Math.sin(a); X.copy(R); R.multiplyScalar(c).addScaledVector(U, n); U.multiplyScalar(c).addScaledVector(X, -n); }
    const h = this.suelo(s, x); if (h !== null && h < y + 0.7 && !st.dead) this.pega(this.sombra, s, x, h + 0.05); else this.sombra.position.y = -9000;
    this.aro.position.y = -9000; const e = y + (st.vy * st.vy) / (2 * g); if (!ok || st.mode !== 1 || st.dead || e <= RADIO) return;
    let T = 0, xc = x; if (st.vy > 0) { const c = Math.sqrt(Math.max(0, st.vy * st.vy - 2 * g * (RADIO - y))); T = (st.vy - c) / g + (Math.sqrt(c * c + 2 * g * RADIO) - c) / g; xc += VUELTA / 2; } else T = (st.vy + Math.sqrt(st.vy * st.vy + 2 * g * y)) / g;
    const sc = s + st.v * T; xc += st.vx * T; const f = this.suelo(sc, xc); if (f === null) uAro.value.set(7, 0.5, 0.2); else uAro.value.set(0.4, 6, 4.4); this.pega(this.aro, sc, xc, (f ?? 0) + 0.12);
  }
  private d = 0; /** Lo que ha saltado `x` por dar la vuelta o por cruzar desde el último fotograma. */
  salto(x: number) { const d = Math.round((x - this.ux) / (VUELTA / 2)) * (VUELTA / 2); this.ux = x; return d; }
  /** Cámara del tubo: abajo es la pared de la nave. El giro va con muelle y topado; el del cruce depende solo de la altura y va con el de la nave. Se mezcla con la de siempre según lo cerrado que esté. */
  camara(dt: number, s: number, x: number, y: number, st: State, corte: boolean, dist: number, mira: number, want: THREE.Vector3, look: THREE.Vector3, up: THREE.Vector3) {
    const k = cierre(this.lv, s), R = RADIO, d = corte || !this.listo ? 0 : this.d; if (corte || !this.listo) { this.A = this.ux = x; this.va = 0; this.Y = y; this.vy = 0; this.listo = true; }
    // tras cruzar, la misma cámara medida desde la otra pared
    if (d) { this.A += d; if (Math.round(d / (VUELTA / 2)) % 2) { this.Y = 2 * R - this.Y; this.vy = -this.vy; } }
    if (dt > 0) { const w = 17, z = 16, m = TOPE * R * 0.995, n = Math.ceil(dt * 59), h = dt / n; /* en trozos: de una vez, con un fotograma de más de 49 ms el muelle se dispara hasta el infinito y deja la pantalla en negro */ for (let i = 0; i < n; i++) { this.va = Math.max(-m, Math.min(m, this.va + (w * w * (x - this.A) - 2 * w * this.va) * h)); this.A += this.va * h; this.vy += (z * z * (y - this.Y) - 2 * z * this.vy) * h; this.Y += this.vy * h; } }
    const a = cerrado(this.lv, s) && st.mode === 1 ? medioGiro(y, st.vy, this.lv.g) : 0, o = this.o; this.cu.at(s - dist, this.A, this.Y, o, true); X.set(o[3]!, o[4]!, o[5]!); this.U.set(o[6]!, o[7]!, o[8]!).multiplyScalar(Math.cos(a)).addScaledVector(X, -Math.sin(a)); const W = P.set(o[0]!, o[1]!, o[2]!).addScaledVector(this.U, 3.5);
    this.cu.at(s + mira, this.A, this.Y, o); Q.set(o[0]!, o[1]!, o[2]!).addScaledVector(this.U, 1.6);
    want.lerp(W, k); look.lerp(Q, k); up.lerp(this.U, k).normalize(); if (dt > 0) { const v = corte ? 0 : (this.antes.angleTo(up) * 180) / Math.PI / dt; const c = a || this.fue; this.mide.v = c ? 0 : v; this.mide.cruce = c ? v : 0; } this.fue = a; this.antes.copy(up);
  }
  dispose() { this.dentro.dispose(); this.cu.tubo = undefined; this.root.removeFromParent(); this.root.traverse((o: any) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } }); for (const c of this.copias.values()) c.dispose(); }
}
const M4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(); void attribute;
