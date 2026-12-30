// Madera de la Selva: troncos con contrafuertes, ramas y lianas en una sola malla por tramo, con una corteza que se calcula en el sombreador (surcos a lo largo, musgo arriba, agua que escurre).
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { fbm } from '../geo.ts';
import { lee } from '../dibujo-agua.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../environment.ts';
import type { Materials } from '../materials.ts';
const { attribute, cameraPosition, cameraViewMatrix, cross, dot, float, length, max, mix, normalize, normalWorldGeometry, positionWorld, pow, output, smoothstep, vec4, uv, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
/** Malla de madera: uv en metros (alrededor, a lo largo) y, por vértice, sombra de contacto y musgo. */
export class Madera {
  P: number[] = []; U: number[] = []; K: number[] = []; D: number[] = []; I: number[] = []; seed = 1;
  /** Tubo a lo largo de `pts`; `r(t)` radio; `forma(a, t)` lo deforma. Devuelve la curva. */
  tubo(pts: P3[], r: (t: number) => number, seg: number, rad: number, o: { forma?: (a: number, t: number) => number; musgo?: number; tapa?: boolean; ao?: (t: number, a: number) => number } = {}) {
    const c = new THREE.CatmullRomCurve3(pts), L = c.getLength(), f = c.computeFrenetFrames(seg, false), b = this.P.length / 3, p = v3(), sd = (this.seed += 7.3), r0 = r(0.3);
    let N = v3(), T0 = f.tangents[0]!; { N.crossVectors(T0, Math.abs(T0.y) > 0.8 ? v3(1, 0, 0) : v3(0, 1, 0)).normalize(); }
    for (let i = 0; i <= seg; i++) { const t = i / seg, T = f.tangents[i]!; N.addScaledVector(T, -N.dot(T)).normalize(); const B = v3().crossVectors(T, N), R = r(t); c.getPointAt(t, p);
      for (let j = 0; j <= rad; j++) { const a = (j % rad) / rad * TAU, ca = Math.cos(a), sa = Math.sin(a), bulto = 1 + 0.2 * fbm(ca * 1.2 + sd, sa * 1.2, t * L / Math.max(4, r0 * 5), 3) * 1.5, q = R * bulto * (o.forma ? o.forma(a, t) : 1); this.P.push(p.x + (N.x * ca + B.x * sa) * q, p.y + (N.y * ca + B.y * sa) * q, p.z + (N.z * ca + B.z * sa) * q); this.U.push(j / rad * TAU * r0, t * L); this.K.push(o.ao ? o.ao(t, a) : 1, o.musgo ?? 0.5); this.D.push(T.x, T.y, T.z); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = b + i * (rad + 1) + j, d = a + rad + 1; this.I.push(a, a + 1, d, d, a + 1, d + 1); } return c;
  }
  /** Tronco: contrafuertes en el pie, costillas que suben y se pierden, y un poco de barriga. `y0` es el suelo. */
  tronco(x: number, z: number, y0: number, H: number, R: number, o: { inclina?: P3; na?: number; nh?: number; raices?: number } = {}) {
    const inc = o.inclina ?? v3(), n = o.raices ?? 7, s = this.seed + x * 0.013, pts = [0, 0.2, 0.45, 0.7, 1].map((t) => v3(x + inc.x * t * t + fbm(s, t * 2, 1, 2) * R * 0.9, y0 + H * t, z + inc.z * t * t + fbm(t * 2, s, 4, 2) * R * 0.9)), pie = (t: number) => Math.exp(-t * H / (R * 2.1));
    return this.tubo(pts, (t) => R * (1 - t * 0.42) * (1 + pie(t) * 0.7), o.nh ?? 30, o.na ?? 40, { musgo: 0.75, forma: (a, t) => { const k = Math.pow(Math.abs(Math.cos(a * n / 2 + s + fbm(t * 3, s, 2, 2) * 1.6)), 2.2), g = Math.abs(Math.sin(a * n * 1.5 + s * 3 + t * 2)); return 1 + pie(t) * 1.9 * (k - 0.25) + 0.13 * (k - 0.4) * (1 - t * 0.6) + 0.05 * g; }, ao: (t, a) => { const k = Math.pow(Math.abs(Math.cos(a * n / 2 + s + fbm(t * 3, s, 2, 2) * 1.6)), 2.2); return (0.4 + 0.6 * Math.min(1, t * H / (R * 5))) * (0.42 + 0.58 * Math.min(1, k * 1.5)); } });
  }
  /** Cuelga de a a b con su comba. */
  liana(a: P3, b: P3, comba: number, r = 0.4, seg = 14) { return this.tubo([0, 0.25, 0.5, 0.75, 1].map((t) => a.clone().lerp(b, t).add(v3(0, -4 * comba * t * (1 - t), 0))), () => r, seg, 6, { musgo: 0.8 }); }
  get vacia() { return !this.I.length; }
  geo() { const g = new THREE.BufferGeometry(), n = this.P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('aMad', new THREE.Float32BufferAttribute(this.K, 2)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(this.D, 3)); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); g.computeVertexNormals();
    { const N = g.attributes.normal!, P = g.attributes.position!, m = new Map<string, number[]>(); for (let i = 0; i < n; i++) { const k = `${P.getX(i).toFixed(2)},${P.getY(i).toFixed(2)},${P.getZ(i).toFixed(2)}`; (m.get(k) ?? m.set(k, []).get(k)!).push(i); } for (const l of m.values()) if (l.length > 1) { let x = 0, y = 0, z = 0; for (const i of l) { x += N.getX(i); y += N.getY(i); z += N.getZ(i); } const q = Math.hypot(x, y, z) || 1; for (const i of l) N.setXYZ(i, x / q, y / q, z / q); } } // la costura del tubo no se ve
    g.computeBoundingSphere(); return g; }
}
/** Corteza mojada: surcos hondos a lo largo de la fibra, placas, líquenes, musgo donde se posa la humedad. */
export function pielCorteza(mats: Materials): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial(), w: V = positionWorld, q: V = uv(), at: V = attribute('aMad', 'vec2'), dir: V = normalize(attribute('aDir', 'vec3')).toVar(), n0: V = normalize(normalWorldGeometry).toVar(), l: V = length(w.sub(cameraPosition)).toVar(), cerca: V = smoothstep(260, 40, l).toVar(), lu = (c: V): V => dot(c, vec3(0.35, 0.5, 0.15));
  const G: V = lee(vec2(q.x, q.y.mul(0.13)), 31, 31).toVar(), p: V = vec2(q.x.add(G.z.sub(0.42).mul(5)), q.y.mul(0.15).add(G.w.sub(0.42).mul(2))), A: V = lee(p, 11, 11, 0.3).toVar(), B: V = lee(p, 3.4, 3.4, 0.7).toVar(), M: V = lee(w.xz.add(vec2(w.y.mul(0.7), w.y.mul(-0.4))), 46, 46).toVar();
  const roc: V = mats.tri('rock', { tile: 9 }), mus: V = mats.tri('moss', { tile: 6 });
  const E: V = lee(p, 58, 58, 0.15).toVar(), lejos: V = smoothstep(120, 700, l).toVar(), alto: V = mix(A.z.mul(0.62).add(B.z.mul(0.38)), E.z, lejos.mul(0.75)).toVar(), surco: V = smoothstep(0.24, 0.52, alto).toVar(), tan: V = normalize(cross(dir, n0)).toVar(), g: V = A.xy.sub(0.5).mul(1.1).add(B.xy.sub(0.5).mul(0.9).mul(cerca)).add(E.xy.sub(0.5).mul(1.4).mul(lejos)).toVar(), nn: V = normalize(n0.sub(tan.mul(g.x.mul(1.5))).sub(dir.mul(g.y.mul(0.3)))).toVar();
  const seco: V = mix(vec3(0.034, 0.022, 0.014), vec3(0.27, 0.19, 0.125), surco).mul(lu(roc.col).mul(1.7).add(0.45)).mul(M.w.mul(0.7).add(0.7)), chorro: V = smoothstep(0.5, 0.66, lee(vec2(q.x, q.y.mul(0.03)), 17, 17, 0.5).z).toVar();
  const verde: V = smoothstep(0.36, 0.62, M.z.mul(0.75).add(n0.y.mul(0.3)).add(at.y.mul(0.32)).add(surco.oneMinus().mul(0.12)).sub(0.12)).toVar(), hoja: V = mix(vec3(0.035, 0.062, 0.012), vec3(0.15, 0.185, 0.03), smoothstep(0.25, 0.6, B.w.mul(0.5).add(A.w.mul(0.5)))).mul(lu(mus.col).mul(2.6).add(0.4)), liq: V = smoothstep(0.62, 0.7, B.w.mul(0.45).add(M.w.mul(0.6))).mul(verde.oneMinus());
  let c: V = mix(seco.mul(chorro.mul(0.45).oneMinus()), vec3(0.3, 0.32, 0.24), liq.mul(0.45)); c = mix(c, hoja, verde.mul(0.92)).mul(at.x.mul(0.85).add(0.15)).toVar(); m.colorNode = c; m.metalnessNode = float(0); m.roughnessNode = mix(mix(float(0.86), float(0.36), chorro), float(0.95), verde); m.aoNode = at.x;
  m.normalNode = normalize(nn.transformDirection(cameraViewMatrix));
  const v: V = normalize(w.sub(cameraPosition)), arr: V = nn.y.mul(0.5).add(0.5), fil: V = pow(max(dot(n0, v).add(1), 0).min(1), 3), con: V = pow(max(dot(v, uSun), 0), 3);
  m.emissiveNode = c.mul(uZen.mul(arr.mul(1.1).add(0.2)).add(uFogCol.mul(0.2)).add(uFogSun.mul(max(dot(nn, uSun), 0).mul(0.2).add(0.05)))).mul(at.x).add(uFogSun.mul(fil).mul(con).mul(0.35)).add(uFogCol.mul(fil).mul(0.07));
  // aire propio, más ligero que el de la escena: el árbol madre tiene que verse de madera a un kilómetro
  m.fog = false; m.outputNode = vec4(mix(output.rgb, mix(uFogCol, uFogSun, pow(max(dot(v, uSun), 0), 5).mul(0.7)), l.mul(l).div(l.add(110)).mul(uFogD.mul(0.72).add(0.00016)).negate().exp().oneMinus()), output.a); return m;
}
