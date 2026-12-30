// Lo que la marea se ha tragado, encendido bajo el agua, y el carril firme, balizado: siempre se ve por dónde se pisa. Una sola malla por mapa, hecha al cargar; se mueve con la ola en el sombreador (src/render/ola.ts).
//   losa hundida: contorno y trama en rojo coral a flor de agua; el labio de salida del hueco, donde se cae, en cian
//   mástiles de luz a los dos lados de donde se cae y de cada cambio de carril: asoman por encima de la cresta que lo tapa
//   carril firme: filo de luz blanca, balizas cada 10 m y espuma al pie mientras lo de al lado está hundido
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { topAt } from '../sim/sim.ts';
import type { Block, Level } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { uBeat } from './materials.ts';
import { mastil, pasos } from './asoma.ts';
type V = any;
const { Fn, abs, attribute, exp, float, fract, max, min, mix, modelWorldMatrix, positionGeometry, sin, smoothstep, step, varying, vec3, vec4 } = TSL as any;
/** Lo que baja la losa dibujada: justo por encima del agua, que va 2,6 m por debajo de la pista. */ const FLOR = 2.25;

export function hundido(lv: Level, cu: Curve, O: { ola: (s: V) => V; hunde: (s: V, y: V) => V; metro: (p: V) => V; uS: V; uH: V[] }): THREE.Mesh | null {
  const P: number[] = [], A: number[] = [], I: number[] = [], o = new Float64Array(12);
  // aA: metros al borde izquierdo y al derecho, metro de pista y qué es: 0 losa, 1 filo, 2 baliza, 3 espuma, 4 mástil (alto de 0 a 1 y hacia dentro)
  const v = (s: number, x: number, y: number, a: number, b: number, k: number) => { cu.at(s, x, y, o, false, false); P.push(o[0]!, o[1]!, o[2]!); A.push(a, b, s, k); return P.length / 3 - 1; };
  const cinta = (s0: number, s1: number, x0: number, x1: number, y: (s: number) => number, k: number) => { const n = Math.max(1, Math.ceil((s1 - s0) / 4)); let p = -1; for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n, a = v(s, x0, y(s), 0, x1 - x0, k); v(s, x1, y(s), x1 - x0, 0, k); if (p >= 0) I.push(p, a, p + 1, p + 1, a, a + 1); p = a; } };
  const secos = lv.blocks.filter((b) => b.seco), junto = (b: Block, s: number, x: number) => secos.some((q) => q !== b && s >= q.s0 && s <= q.s1 && x > q.x0 && x < q.x1 && Math.abs(topAt(q, s) - topAt(b, s)) < 0.3);
  for (const m of lv.mareas ?? []) for (const b of lv.blocks) if (b.role === 'floor' && !b.seco && !b.motion && !b.trigger && b.s1 > m.s0 - 60 && b.s0 < m.s1 && (m.piso === undefined || b.y0 >= m.piso)) cinta(Math.max(b.s0, m.s0 - 60), Math.min(b.s1, m.s1), b.x0, b.x1, (s) => topAt(b, s), 0);
  for (const b of secos) for (const l of [-1, 1]) {
    const x = l < 0 ? b.x0 : b.x1; for (let s = b.s0; s < b.s1 - 1; s += 10) {
      const e = Math.min(b.s1, s + 10), y = (q: number) => topAt(b, q); if (junto(b, (s + e) / 2, x + l * 0.6)) continue;
      cinta(s, e, Math.min(x, x - l * 0.34), Math.max(x, x - l * 0.34), (q) => y(q) + 0.07, 1); cinta(s, e, Math.min(x, x + l * 2.6), Math.max(x, x + l * 2.6), y, 3);
      const c = s + 5, z = x - l * 0.17, h = y(c); for (const [dx, ds] of [[0.11, 0], [0, 0.11]] as const) { const q = v(c - ds, z - dx, h, 0, 0, 2); v(c + ds, z + dx, h, 0, 0, 2); v(c - ds, z - dx, h + 1.5, 1, 0, 2); v(c + ds, z + dx, h + 1.5, 1, 0, 2); I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
  }
  for (const d of pasos(lv)) for (const l of [-1, 1]) { // el mástil y, arriba, el banderín de luz que apunta hacia dentro
    const x = l < 0 ? d.x0 - 0.5 : d.x1 + 0.5, H = mastil(lv, d.a), c = d.a + 3, pon = (p: [number, number, number, number][]) => { const q = p.map(([dx, ds, h, a]) => v(c + ds, x + dx, d.y + h, a, 0, 4)); I.push(q[0]!, q[1]!, q[2]!); if (q.length > 3) I.push(q[2]!, q[1]!, q[3]!); };
    for (const [dx, ds] of [[0.2, 0], [0, 0.2]] as const) pon([[-dx, -ds, 0, 0], [dx, ds, 0, 0], [-dx, -ds, H, 0.8], [dx, ds, H, 0.8]]);
    pon([[0, 0, H, 1], [0, 0, H - 2.6, 1], [-l * 2.6, 0, H - 1.3, 1]]);
  }
  if (!I.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'hundido'; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.blending = THREE.AdditiveBlending; m.fog = false;
  const aA: V = attribute('aA', 'vec4'), W = modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz, sv = O.metro(W), es = (q: V, k: number): V => step(abs(q.sub(k)), 0.25);
  m.positionNode = Fn(() => { const p = positionGeometry.toVar(), s = O.metro(modelWorldMatrix.mul(vec4(p, 1)).xyz).toVar(), h = min(O.hunde(s, p.y), FLOR); return p.add(vec3(0, O.ola(s).x.sub(h.mul(es(aA.w, 0))).sub(es(aA.w, 3).mul(FLOR - 0.05)), 0)); })();
  const a: V = varying(aA), s: V = varying(sv), y: V = varying(positionGeometry.y);
  m.colorNode = Fn(() => {
    const lejos = s.sub(O.uS.x).max(0).toVar(), ancho = lejos.mul(0.0022).add(0.3).toVar(), late = exp(fract(uBeat).mul(-4)).mul(0.5).add(0.75).toVar();
    // dentro del hueco, cuánto falta para cada labio
    const abre = float(0).toVar(), labio = float(0).toVar(), corte = float(0).toVar();
    for (const u of O.uH) { const k = step(u.w, y).mul(u.z).mul(step(u.x, s)).mul(step(s, u.y)); abre.assign(max(abre, k)); labio.assign(max(labio, k.mul(smoothstep(u.y.sub(22), u.y.sub(4), s)))); corte.assign(max(corte, k.mul(smoothstep(ancho.mul(4).add(1), 0, min(s.sub(u.x), u.y.sub(s)))))); }
    const riza = sin(a.z.mul(0.9).add(uBeat.mul(2.2))).mul(0.18).toVar(), x = a.x.add(riza).toVar(), canto = smoothstep(ancho.mul(1.5), ancho.mul(0.5), min(a.x, a.y).add(riza.mul(0.5)));
    const raya = (q: V, paso: number): V => smoothstep(ancho.div(paso).mul(0.8), 0, abs(fract(q.div(paso)).sub(0.5))), trama = max(raya(x, 3), raya(a.z, 5)).mul(smoothstep(260, 60, lejos)).mul(0.3).add(0.07);
    const losa = mix(vec3(2.3, 0.3, 0.17), vec3(0.15, 1.7, 2.1), labio).mul(max(max(canto, corte), trama)).mul(late).mul(abre);
    const filo = vec3(1.25, 1.3, 1.35).mul(abre.mul(late).mul(0.8).add(0.55)), baliza = vec3(1.5, 1.6, 1.7).mul(a.x.pow(3).mul(2).add(0.12)), palo = vec3(1.5, 1.6, 1.7).mul(a.x.mul(a.x).mul(1.1).add(0.18)).mul(late).mul(smoothstep(12, 45, lejos)), espuma = vec3(0.6, 0.72, 0.76).mul(abre).mul(smoothstep(1, 0, a.x.min(a.y).mul(0.5).add(sin(a.z.mul(2.1).add(sin(a.z.mul(0.7)).mul(2)).add(uBeat.mul(3))).mul(0.25)).add(0.1)));
    return losa.mul(es(a.w, 0)).add(filo.mul(es(a.w, 1))).add(baliza.mul(es(a.w, 2))).add(espuma.mul(es(a.w, 3))).add(palo.mul(es(a.w, 4)));
  })();
  const q = new THREE.Mesh(g, m); q.name = 'hundido'; q.frustumCulled = false; q.matrixAutoUpdate = false; q.castShadow = false; q.renderOrder = 3; return q;
}
