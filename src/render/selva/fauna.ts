// Fauna de la Selva: el gigante que asoma el cuello entre los árboles y sigue a la nave con la cabeza, y las mariposas azules que la acompañan un trecho.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { lee } from '../dibujo-agua.ts';
import { uFogCol, uFogSun, uSun, uZen } from '../environment.ts';
import { fbm } from '../geo.ts';
import { shared } from '../shared.ts';
const { abs, attribute, cameraPosition, cameraViewMatrix, cos, cross, dot, float, length, max, mix, modelWorldMatrix, normalize, positionGeometry, positionWorld, pow, reflect, sin, smoothstep, time, uv, varying, vec2, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Esculpe = (f: (x: number, y: number, z: number) => number, a: P3, b: P3, h: number) => THREE.BufferGeometry;
/** Cuánto vuelve la cabeza hacia la nave, en radianes. */
export const uMira = shared(0);
/** Espinazo en su marco: x se aleja de la pista, z hacia quien llega, y = 0 a la altura de la calzada. [x, y, z, radio]. */
const LOMO: [number, number, number, number][] = [[0, 23, 0, 5.2], [3, 24, -9, 5.4], [9, 19, -20, 5.8], [18, 5, -33, 7.2], [31, -19, -48, 9.6], [47, -48, -68, 14], [66, -80, -98, 25], [80, -96, -136, 34], [88, -104, -178, 30], [84, -120, -226, 15], [70, -134, -272, 7], [50, -140, -318, 2]];
const PATAS: [P3, P3, P3][] = [[v3(46, -100, -112), v3(40, -160, -104), v3(42, -240, -108)], [v3(98, -100, -118), v3(108, -160, -112), v3(106, -240, -114)], [v3(62, -110, -182), v3(56, -165, -190), v3(60, -240, -184)], [v3(112, -110, -178), v3(120, -165, -186), v3(116, -240, -180)]];
/** Lo que hay que dejar libre: puntos del animal y su radio. */
export const BULTO = LOMO.map(([x, y, z, r]) => ({ p: v3(x, y, z), r }));
const cap = (x: number, y: number, z: number, a: P3, b: P3, ra: number, rb: number) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a.x - dx * t, y - a.y - dy * t, z - a.z - dz * t) - (ra + (rb - ra) * t); }, un = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const S = LOMO.map(([x, y, z]) => v3(x, y, z)), OJO = v3(4.6, 25.2, 3.2);
function figura(x: number, y: number, z: number) {
  let d = 1e9; for (let i = 0; i < S.length - 1; i++) d = un(d, cap(x, y, z, S[i]!, S[i + 1]!, LOMO[i]![3], LOMO[i + 1]![3]), i < 5 ? 4 : 12);
  if (y < -60) for (const [a, b, c] of PATAS) d = un(d, un(cap(x, y, z, a, b, 17, 11), cap(x, y, z, b, c, 11, 12), 6), 12);
  if (z > -30 && y > 0) { // la cabeza: hocico ancho, frente abultada, cejas, ollares y una boca que se intuye
    const X = Math.abs(x); d = un(d, cap(x, y, z, v3(0, 22.4, 2), v3(0, 18.6, 15.5), 5, 3.9), 4); d = un(d, cap(X, y, z, v3(1.6, 18, 15.4), v3(1.4, 17.4, 18), 2.6, 2.2), 2.2); d = un(d, cap(x, y, z, v3(0, 27, -1), v3(0, 25.6, 5), 3, 1.6), 3); d = un(d, cap(X, y, z, v3(4, 27, 1.2), v3(3.9, 26.2, 5), 1.2, 0.9), 1.6); d = un(d, cap(x, y, z, v3(0, 16.6, 3), v3(0, 14.6, 14), 2.7, 2), 2);
    d = Math.max(d, -(Math.hypot(X - 1.7, y - 19.4, z - 19.2) - 0.75)); const boca = Math.max(Math.abs(y - (17.6 - (z - 4) * 0.135)) - 0.28, 5 - z, z - 21); d = Math.max(d, -boca); }
  if (d < 6) d += fbm(x * 0.09, y * 0.09, z * 0.09, 3) * (y > 8 ? 0.7 : 2.4); return d;
}
export function gigante(esculpe: Esculpe): THREE.BufferGeometry {
  const cabeza = esculpe((x, y, z) => figura(x, y, z), v3(-12, 4, -34), v3(28, 36, 24), 0.95), cuerpo = esculpe((x, y, z) => figura(x, y, z), v3(2, -244, -330), v3(144, 14, -30), 4.4), P: number[] = [], N: number[] = [], I: number[] = [];
  for (const [g, vale] of [[cabeza, (y: number, z: number) => z > -31 && y > 6], [cuerpo, () => true]] as const) { const p = g.attributes.position!, n = g.attributes.normal!, b = P.length / 3, ix = g.index!; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); if (vale(p.getY(a), p.getZ(a))) I.push(a + b, ix.getX(i + 1) + b, ix.getX(i + 2) + b); } g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere!.radius += 20; return g;
}
/** Piel de paquidermo con siglos de musgo encima. El cuello se mece y la cabeza gira. */
export function pielGigante(): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial(), p: V = positionGeometry, sube: V = smoothstep(-80, 24, p.y).mul(smoothstep(-90, -20, p.z)).toVar(), gc: V = smoothstep(-22, -4, p.z).mul(smoothstep(2, 14, p.y)).mul(uMira).toVar(), ca: V = cos(gc), se: V = sin(gc), c0 = vec3(4, 22, -12);
  const gira = (q: V): V => vec3(q.x.mul(ca).add(q.z.mul(se)), q.y, q.z.mul(ca).sub(q.x.mul(se))); m.positionNode = gira(p.sub(c0)).add(c0).add(vec3(sin(time.mul(0.42)).mul(5), sin(time.mul(0.63).add(1)).mul(2.6), sin(time.mul(0.35)).mul(3)).mul(sube.mul(sube)));
  const n0: V = varying(modelWorldMatrix.mul(vec4(gira((TSL as any).normalGeometry), 0)).xyz), q: V = varying(p), n: V = normalize(n0).toVar(), A: V = lee(vec2(q.z.add(q.x.mul(0.6)), q.y), 13, 13).toVar(), B: V = lee(vec2(q.z.sub(q.x.mul(0.7)), q.y.mul(1.4)), 3.7, 3.7, 0.3).toVar(), M: V = lee(vec2(q.z.add(q.y.mul(0.5)), q.x), 48, 48).toVar();
  const nn: V = normalize(n.add(vec3(A.x.sub(0.5).mul(0.55).add(B.x.sub(0.5).mul(0.6)), A.y.sub(0.5).mul(0.5), B.y.sub(0.5).mul(0.6)))).toVar(), arr: V = nn.y.mul(0.5).add(0.5), musgo: V = smoothstep(0.62, 0.9, n.y.add(M.z.sub(0.42).mul(1.5)).add(B.z.sub(0.42).mul(0.5)).add(smoothstep(10, -60, q.y).mul(0.35)).sub(smoothstep(-14, 4, q.z).mul(0.6))).toVar();
  const X: V = abs(q.x), ojo: V = length(vec3(X, q.y, q.z).sub(vec3(OJO.x, OJO.y, OJO.z))).toVar(), iris: V = smoothstep(1.35, 1.15, ojo).toVar(), pup: V = smoothstep(0.75, 0.6, ojo), boca: V = smoothstep(0.9, 0.3, abs(q.y.sub(float(17.6).sub(q.z.sub(4).mul(0.135))))).mul(smoothstep(4, 7, q.z));
  let c: V = mix(vec3(0.055, 0.05, 0.042), vec3(0.24, 0.215, 0.165), A.z.mul(0.7).add(B.z.mul(0.7)).sub(0.12)); c = mix(c, c.mul(vec3(1.5, 1.25, 1)), smoothstep(0.1, -0.7, n.y).mul(0.6)); c = mix(c, vec3(0.045, 0.075, 0.018).mul(B.w.mul(2).add(0.5)), musgo.mul(0.92)); c = c.mul(boca.mul(0.8).oneMinus()); c = mix(c, mix(vec3(0.75, 0.42, 0.06), vec3(0.004), pup), iris).toVar();
  m.colorNode = c; m.metalnessNode = float(0); m.roughnessNode = mix(mix(float(0.62), float(0.95), musgo), float(0.05), iris); m.normalNode = normalize(mix(nn, n, iris)).transformDirection(cameraViewMatrix); const v: V = normalize(positionWorld.sub(cameraPosition)), fil: V = pow(max(dot(n, v).add(1), 0).min(1), 3);
  m.emissiveNode = c.mul(uZen.mul(arr.mul(1.3).add(0.25)).add(uFogCol.mul(0.28)).add(uFogSun.mul(0.07))).add(vec3(1, 0.55, 0.08).mul(iris).mul(pup.oneMinus()).mul(0.35)).add(uFogSun.mul(fil).mul(pow(max(dot(v, uSun), 0), 2)).mul(0.3)); void reflect; return m;
}
/** Mariposas azules, cada una de tres metros: el dibujo de las alas sale de su silueta. */
export function mariposas(mat: THREE.Material): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry(), P: number[] = [], U: number[] = [], I: number[] = []; for (const d of [-1, 1]) { const b = P.length / 3; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) { P.push(d * i / 6, 0, j / 4 * 2 - 1); U.push(i / 6, j / 4); } for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const a = b + i * 5 + j; I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const C: number[] = []; for (let i = 0; i < 9; i++) C.push(Math.sin(i * 2.4) * (3 + i * 0.9), Math.cos(i * 1.7) * 3.2, (i - 4) * 4.2, 1.1 + (i % 3) * 0.4); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.instanceCount = 9;
  const m = new THREE.Mesh(g, mat); m.name = 'mariposas'; m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
export function pielMariposa(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), c: V = attribute('iC', 'vec4'), p: V = positionGeometry, f: V = c.x.mul(3).add(c.z), al: V = sin(time.mul(8.5).add(f)).mul(0.85).add(0.35), L: V = abs(p.x), vuela: V = vec3(sin(time.mul(1.3).add(f)).mul(1.6), sin(time.mul(2.1).add(f.mul(2))).mul(1.3).sub(cos(time.mul(8.5).add(f)).mul(0.3)), cos(time.mul(0.9).add(f)).mul(2.5));
  m.positionNode = vec3(p.x.mul(cos(al)), L.mul(sin(al)), p.z.mul(0.9)).mul(c.w).add(c.xyz).add(vuela);
  const u: V = uv(), z: V = u.y.mul(2).sub(1).toVar(), del: V = u.x.sub(0.98).add(max(z.add(0.55), 0).mul(0.75)).add(max(z.add(0.92), 0).oneMinus().max(0).mul(0)), tra: V = length(vec2(u.x.sub(0.3).div(0.5), z.sub(0.42).div(0.58))).sub(1).mul(0.5), al2: V = length(vec2(u.x.sub(0.5).mul(0.8).add(z.add(0.42).mul(0.6)).div(0.56), z.add(0.42).mul(0.8).sub(u.x.sub(0.5).mul(0.6)).div(0.42))).sub(1).mul(0.42), bor: V = max(al2.min(tra), del.mul(0.5)).toVar(); m.alphaTestNode = float(0.5); m.opacityNode = smoothstep(0.02, -0.02, bor);
  const w: V = normalize(positionWorld.sub(cameraPosition)), ng: V = normalize(cross((TSL as any).dFdx(positionWorld), (TSL as any).dFdy(positionWorld))), br: V = pow(max(dot(reflect(w, ng), uSun), 0), 3), fil: V = smoothstep(-0.2, -0.06, bor), nerv: V = smoothstep(0.1, 0.02, abs(sin(TSL.atan(z as any, u.x.add(0.05) as any).mul(9) as any) as any)).mul(0.3); m.colorNode = mix(mix(vec3(0.1, 0.3, 0.5), vec3(0.014, 0.075, 0.27), smoothstep(-0.36, -0.1, bor)).mul(br.mul(2.2).add(0.75)).add(vec3(0.05, 0.3, 0.9).mul(br)).mul(float(1).sub(nerv)), vec3(0.012, 0.01, 0.014), fil).mul(uFogSun.mul(0.6).add(0.6)); return m;
}
