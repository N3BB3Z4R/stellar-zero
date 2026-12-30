// Lo que un ataque pinta en la pista: la zona mala en naranja desde que salta el aviso, en rojo al golpear, con una cortina de luz baja para verla de lejos.
// Una sola malla por mapa, hecha al cargar; cada ataque se enciende por su número en una tabla.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { topAt } from '../sim/sim.ts';
import { O } from '../sim/oleada.ts';
import { D as DU, esDuelo } from '../sim/duelo.ts';
/** Metros de guía delante de la zona: el carril malo se ve desde donde va la nave. */ const GUIA = 250;
import type { AtaqueOleada as Ataque, Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { sharedArray } from './shared.ts';
const { abs, attribute, cameraPosition, float, fract, int, max, min, mix, positionView, smoothstep, step, vec3, vec4, varying, positionLocal } = TSL as any;
type V = any; const N = 32;
/** Por ataque: cuánto se ve, cuánto tira a rojo, segundos desde el aviso y cuánto ha crecido la marca (0 a 1). */
const uA = sharedArray(Array.from({ length: N }, () => new THREE.Vector4()), 'vec4');
let mat: THREE.MeshBasicNodeMaterial | undefined;
function pintura() {
  if (mat) return mat; const m = (mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.fog = false; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -4;
  // zona: metros a lo largo, metros a lo ancho, largo y ancho; dato: número, clase, sentido y altura de la cortina (0, suelo)
  const z: V = attribute('zona', 'vec4'), d: V = attribute('dato', 'vec4'), e: V = varying(uA.element(int(d.x.add(0.5)))), h = d.w, L: V = positionView.z.negate();
  const lejos = smoothstep(60, 180, L), encima = smoothstep(75, 18, L) /* de cerca se ve el asfalto: solo brillan canto y flechas */, canto = min(min(z.x, z.z.sub(z.x)), min(z.y, z.w.sub(z.y))), g = max(0.45, L.mul(0.006)), borde = smoothstep(g, g.mul(0.6), canto);
  const flechas = z.x.add(abs(z.y.sub(z.w.mul(0.5))).mul(-0.9)).div(7).add(e.z.mul(1.6)) /* la punta y la carrera, hacia quien viene: lo contrario que las de impulso */, franjas = z.y.mul(d.z).add(z.x.mul(0.35)).div(5).add(e.z.mul(1.4)), u: V = abs(fract(mix(flechas, franjas, d.y.min(1))).sub(0.5)).mul(2), redondo = step(3.5, d.y), pasa = step(2.5, d.y).sub(redondo), salta = step(1.5, d.y).sub(step(2.5, d.y)), raya = mix(smoothstep(mix(0.42, 0.66, encima), mix(0.58, 0.74, encima), u), smoothstep(0.62, 0.72, abs(fract(z.x.div(10).sub(e.z.mul(0.8))).sub(0.5)).mul(2)), salta);
  // clase 3: por debajo se pasa, solo galones hacia delante; clase 4: el círculo de una bomba, con un aro que se cierra
  const rr = z.xy.div(z.zw).sub(0.5).mul(2).length(), aro = (r: V, w: number): V => smoothstep(w, w * 0.6, abs(rr.sub(r))), circulo = max(aro(float(0.88), 0.12), aro(fract(e.z.mul(1.3)).oneMinus().mul(0.85), 0.07)).add(smoothstep(0.9, 0.86, rr).mul(0.45)).min(1), galon = smoothstep(0.78, 0.88, abs(fract(z.x.add(abs(z.y.sub(z.w.mul(0.5))).mul(0.9)).div(13).sub(e.z.mul(1.6))).sub(0.5)).mul(2)).mul(smoothstep(8, 7.4, abs(z.y.sub(z.w.mul(0.5))))).mul(0.32);
  const canta = borde.mul(encima.mul(0.3).oneMinus()), suelo = mix(mix(max(canta, raya.mul(mix(0.5, mix(0.62, 0.3, salta), encima)).add(mix(0.38, 0.07, encima))), max(canta, galon), pasa), circulo, redondo).mul(0.85), guia = max(smoothstep(g.mul(1.1), g.mul(0.7), min(z.y, z.w.sub(z.y))).mul(salta.oneMinus()), raya.mul(max(salta, smoothstep(1.9, 1.5, abs(z.y.sub(z.w.mul(0.5)))))).mul(0.8)).mul(smoothstep(-0.1, 0.5, z.x.div(z.z))).mul(0.85), cortina = h.oneMinus().max(0).pow(1.3).mul(mix(0.5, 0.95, lejos)).mul(salta.mul(e.y).oneMinus()), late = e.z.mul(9).sin().mul(0.14).add(0.86);
  m.colorNode = vec4(mix(vec3(7.5, 1.75, 0.04), vec3(8, 0.35, 0.08), e.y.mul(pasa.oneMinus())).add(vec3(1.5, 4.5, 3).mul(pasa)).mul(late).mul(encima.mul(mix(0.66, 0.78, salta)).oneMinus()).mul(lejos.mul(h.greaterThan(0).select(1.2, 0)).add(1)).mul(borde.mul(0.7).add(0.7)), mix(TSL.select(h.lessThan(-0.5), guia, suelo), cortina, smoothstep(0, 0.001, h)).mul(e.x).mul(smoothstep(e.w, e.w.sub(0.03), z.x.div(z.z)))); // la cortina es alta de lejos, para verla a más de 200 m, y baja al llegar
  m.positionNode = positionLocal.add(attribute('sube', 'vec3').mul(h.max(0)).mul(mix(1.8, 11, smoothstep(45, 170, positionLocal.distance(cameraPosition))))); return m;
}
/** Suelo bajo un punto del mapa, sin contar lo que se mueve. */
const alto = (lv: Level, s: number, x: number, y: number) => { let m = 1e9, r = y; for (const b of lv.blocks) if (b.role === 'floor' && s >= b.s0 - 0.6 && s <= b.s1 + 0.6 && x >= b.x0 - 1.2 && x <= b.x1 + 1.2) { const h = topAt(b, Math.min(b.s1, Math.max(b.s0, s))); if (Math.abs(h - y) < m) { m = Math.abs(h - y); r = h; } } return r; };

export class Avisos {
  mesh: THREE.Mesh; private hay = false;
  constructor(lv: Level, cu: Curve) {
    const P: number[] = [], Z: number[] = [], D: number[] = [], C: number[] = [], I: number[] = [], o = new Float64Array(12);
    const tira = (a: Ataque, s0: number, W: number, La: number, pts: [number, number, number][][], cl?: number) => { const n0 = P.length / 3, c = pts[0]!.length; for (const f of pts) for (const [s, x, h] of f) { cu.at(s, x, alto(lv, s, x, a.y) + 0.07, o, true); C.push(o[6]!, o[7]!, o[8]!); P.push(o[0]!, o[1]!, o[2]!); Z.push(s - s0, x - a.x0, La, W); D.push(a.id % N, cl ?? (a.k === 'taladro' ? 0 : a.k === 'embestida' ? 1 : 2), a.lado, h); } for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < c - 1; j++) { const q = n0 + i * c + j; I.push(q, q + 1, q + c, q + 1, q + c + 1, q + c); } };
    const banda = (a: Ataque, s0: number, s1: number, x0: number, x1: number, cl: number, guia: boolean) => { const La = s1 - s0, nf = Math.max(1, Math.ceil(La / 6)), nc = Math.max(1, Math.round((x1 - x0) / 6)), S = Array.from({ length: nf + 1 }, (_, i) => s0 + (La * i) / nf), Xs = Array.from({ length: nc + 1 }, (_, i) => x0 + ((x1 - x0) * i) / nc), Q = { ...a, x0 }; tira(Q, s0, x1 - x0, La, S.map((s) => Xs.map((x) => [s, x, guia ? -1 : 0])), cl); if (guia || cl === 3) return; for (const x of [x0 + 0.05, x1 - 0.05]) tira(Q, s0, x1 - x0, La, S.map((s) => [[s, x, 0.002], [s, x, 1]]), cl); tira(Q, s0, x1 - x0, La, Xs.map((x) => [[s0 + 0.05, x, 0.002], [s0 + 0.05, x, 1]]), cl); };
    for (const a of lv.oleadas ?? []) {
      if (esDuelo(a)) { const f = a as unknown as Ataque; // la barra baja y la onda, rayas de saltar; la alta, galones de seguir; cada bomba, su círculo y el carril que la lleva
        if (a.k === 'zarpazo') { if (a.alta) banda(f, a.s0 - 60, a.s1 + 30, -15, 15, 3, false); else { banda(f, a.s0 - 210, a.s0 - 8, -15, 15, 2, true); banda(f, a.s0 - 8, a.s1 + 1, -15, 15, 2, false); } }
        else if (a.k === 'pisoton') { banda(f, a.s0 - 70, a.s1 - 7, -15, 15, 2, true); banda(f, a.s1 - 7, a.s1 + 7, -7, 7, 4, false); }
        else for (const [s, x] of a.bombas!) { banda(f, s - 220, s - 5, x - 3, x + 3, 0, true); banda(f, s - DU.bomba.l - 1.5, s + DU.bomba.l + 1.5, x - 3, x + 3, 4, false); } continue; }
      for (let c = 0; c < 5; c++) { const xa = c * 6 - 15; if (xa < a.x0 - 1.1 || xa + 6 > a.x1 + 1.1) continue; const s1 = a.k === 'taladro' ? a.s0 : a.s0 - O.franja, s0 = s1 - GUIA, n = 50; // una guía por carril malo, solo donde hay suelo
        for (let i = 0; i < n; i++) { const p = s0 + (GUIA * i) / n, q = p + GUIA / n; if (lv.blocks.some((b) => b.role === 'floor' && !b.motion && p >= b.s0 - 0.1 && q <= b.s1 + 0.1 && xa >= b.x0 - 1 && xa + 6 <= b.x1 + 1)) tira({ ...a, x0: xa, k: a.k === 'barrera' ? a.k : 'taladro' }, s0, 6, GUIA, [p, q].map((s) => [xa, xa + 3, xa + 6].map((x) => [s, x, -1]))); } }
      const x0 = Math.max(a.x0, -15), x1 = Math.min(a.x1, 15), s0 = a.k === 'taladro' ? a.s0 : a.s0 - O.franja, s1 = a.s1, La = s1 - s0, nf = Math.ceil(La / 4), nc = Math.max(1, Math.round((x1 - x0) / 6)), Q = { ...a, x0 };
      const S = Array.from({ length: nf + 1 }, (_, i) => s0 + (La * i) / nf), X = Array.from({ length: nc + 1 }, (_, i) => x0 + ((x1 - x0) * i) / nc);
      tira(Q, s0, x1 - x0, La, S.map((s) => X.map((x) => [s, x, 0])));
      for (const x of [x0 + 0.05, x1 - 0.05]) tira(Q, s0, x1 - x0, La, S.map((s) => [[s, x, 0.002], [s, x, 1]])); // cortina a los lados
      tira(Q, s0, x1 - x0, La, X.map((x) => [[s0 + 0.05, x, 0.002], [s0 + 0.05, x, 1]]));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('zona', new THREE.Float32BufferAttribute(Z, 4)); g.setAttribute('dato', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('sube', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    this.mesh = new THREE.Mesh(g, pintura()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.limpia();
  }
  /** Al empezar cada fotograma: todo apagado; `pon` enciende. */
  empieza() { this.hay = false; for (const v of uA.array as THREE.Vector4[]) v.x = 0; }
  pon(id: number, k: number, rojo: number, t: number, crece: number) { (uA.array[id % N] as THREE.Vector4).set(k, rojo, t, crece * 1.04); this.hay ||= k > 0; }
  acaba() { this.mesh.visible = this.hay; }
  limpia() { this.empieza(); this.acaba(); }
  dispose() { this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
}
