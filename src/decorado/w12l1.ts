// Dosel: el árbol de quinientos metros que se vuelca y hace de puente, y el agua que cruza la curva.
// Vuelca según el metro de la nave y se hunde con la losa de la simulación: al reaparecer y en la repetición sale igual.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Sitio } from '../render/propio.ts';
import { ARBOL } from '../levels/nuevos/w12l1.ts';
import { markOf } from '../sim/sim.ts';
import { fbm, mulberry } from '../render/geo.ts'; import { lee } from '../render/dibujo-agua.ts'; import { shared } from '../render/shared.ts'; import { uFogCol } from '../render/environment.ts'; import { Bolts } from '../fx/spectacle.ts';
import { Madera, pielCorteza } from '../render/selva/madera.ts'; import { pielLomo } from '../render/selva/paso.ts';
import { copa as copaQueCae } from './w12l1-copa.ts';
import { MATAS, pielHoja, Siembra, uNave, uRumbo } from '../render/selva/hojas.ts';
const { abs, attribute, cameraPosition, cross, fract, mix, normalize, positionGeometry, smoothstep, time, uv, varying, vec2, vec3 } = TSL as any; type N = any;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, HONDO = 230;
/** De mediodía verde y oro a tormenta, y un claro al final. */
export const sitio: Sitio = { look: { acts: [
  { at: 0 }, { at: 0.3, fog: 0x6f9a7a, fogSun: 0xe0b45a, sunI: 14 }, { at: 0.5, fog: 0x7a8a62, fogSun: 0xf0a850, sunI: 13 }, { at: 0.6, fog: 0x3c5450, fogSun: 0x8a8a70, sunI: 5, sky: 0.45, fogD: 0.0011 },
  { at: 0.725, fog: 0x2c4248, fogSun: 0x6a7c78, sunI: 3.6, sky: 0.34, fogD: 0.0011 }, /* cae el árbol y por su agujero entra el sol */ { at: 0.752, fog: 0x7c8c58, fogSun: 0xffbe5c, sunI: 17, fogD: 0.0007 }, { at: 0.86, fog: 0x8a9468, fogSun: 0xffb858, sunI: 16, fogD: 0.0007 }, { at: 1, fog: 0x8a8a60, fogSun: 0xffb45a, sunI: 15 } ] } };

/** Cuánto llueve, de 0 a 1. */
const uLluvia = shared(0), CAJA = vec3(64, 44, 64);
/** Lluvia que va con la cámara: rayas finas en una caja que da la vuelta sola. Un dibujo. */
function pielLluvia(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.fog = false; m.forceSinglePass = true; const i: N = attribute('iR', 'vec4'), cae: N = normalize(vec3(0.12, -1, 0).sub(uRumbo.mul(0.9)));
  const p: N = fract(i.xyz.sub(cameraPosition.add(vec3(0, time.mul(i.w.mul(16).add(46)), 0)).div(CAJA))).sub(0.5).mul(CAJA), l: N = normalize(cross(cae, p)), u: N = positionGeometry; m.positionNode = cameraPosition.add(p).add(l.mul(u.x.mul(0.05))).add(cae.mul(u.y.mul(2.6)));
  const lejos: N = varying(smoothstep(4, 11, p.length()).mul(smoothstep(32, 18, p.length()))), k: N = varying(u); m.colorNode = mix(uFogCol, vec3(0.7, 0.8, 0.85), 0.4).mul(smoothstep(0.5, 0, abs(k.x))).mul(smoothstep(0.5, 0.1, abs(k.y))).mul(lejos).mul(uLluvia).mul(0.55); return m;
}

/** Los chorros que caen en lo que frena: cortina rala, para que se vea la pista por detrás. */
function pielChorro(): THREE.Material { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; m.forceSinglePass = true; const p: N = uv(), q: N = vec2(p.x, p.y.add(time.mul(34))), h: N = attribute('aH', 'vec2'), d: N = lee(q, 5, 46).x.mul(0.6).add(lee(q, 2.1, 21).y.mul(0.5)); m.colorNode = mix(uFogCol, vec3(0.85, 0.95, 1), 0.65).mul(d.mul(0.9).add(0.5)); m.opacityNode = smoothstep(0.4, 0.8, d).mul(smoothstep(0, 0.14, h.x)).mul(smoothstep(1, 0.86, h.x)).mul(smoothstep(1, 0.8, h.y)).mul(0.62); return m; }

const monta: Propio = (t, q) => {
  const { lv, env, root } = t, cu = (env as any).cu, mats = (env as any).mats, r = mulberry(4117), en = (a: number, b: number) => a + r() * (b - a), o = new Float64Array(12);
  const Q = (s: number, x: number, y: number) => { cu.at(s, x, y, o, true); return v3(o[0], o[1], o[2]); }, cache = mats.cache as Map<string, THREE.Material>;
  const mat = (k: string, f: () => THREE.Material) => { let m = cache.get('selva|' + k); if (!m) { m = f(); m.name = 'selva|' + k; cache.set('selva|' + k, m); } return m; }, corteza = mat('corteza', () => pielCorteza(mats)), hoja = mat('hoja', pielHoja);
  const L = lv.blocks.filter((b) => b.trigger?.type === 'losa'), id = L[0]!.id, s0 = L[0]!.s0, y = L[0]!.y0, V = (z: number, x: number, h: number) => Q(s0 + z, x, y + h);
  const pon = (g: THREE.BufferGeometry, m: THREE.Material, n: string) => { const k = new THREE.Mesh(g, m); k.name = n; k.matrixAutoUpdate = false; k.receiveShadow = true; k.castShadow = false; k.frustumCulled = false; root.add(k); return k; };

  // el tronco, tumbado ya en su sitio: un trozo por cada tramo de pista
  const T: { a: number; z: number; x: number; R: number }[] = []; for (const b of L) { const x = (b.x0 + b.x1) / 2, u = T[T.length - 1], a = b.s0 - s0; if (u && u.x === x && Math.abs(u.z - a) < 1) u.z = a + 20; else T.push({ a, z: a + 20, x, R: (b.x1 - b.x0) / 2 + 1 }); }
  const tronco = new Madera(), hojas = new Siembra(), pie = v3().copy(V(0, 0, -20)); tronco.seed = 11;
  const eje = (k: (typeof T)[0]) => -1.4 - k.R * 1.22;
  // la corteza: un solo tronco redondo de punta a punta, plano solo donde se pisa. Lo que falta de pista es un mordisco en la madera, hondo y oscuro, con el canto astillado y una raya de luz
  const lomo = new THREE.BufferGeometry(), fin = L[L.length - 1]!.s1 - s0, nz = Math.round(fin / 20), pisa = (i: number, c: number) => L.some((b) => b.s0 - s0 < i * 20 + 10 && b.s1 - s0 > i * 20 + 10 && b.x0 < c * 6 + 1 && b.x1 > c * 6 - 1), raya: number[] = [];
  { const e = (z: number) => 1 - 0.3 * Math.max(0, (z - 370) / 110), hw = (z: number) => 15.2 * e(z), lp: number[] = [], lu: number[] = [], lo: number[] = [], ll: number[] = [], li: number[] = [], lado = v3().subVectors(V(0, 1, 0), V(0, 0, 0)).normalize(), dir = v3().subVectors(V(1, 0, 0), V(0, 0, 0)).normalize();
    const punto = (z: number, x: number, h: number, osc: number) => { const p = V(z, x, h); lp.push(p.x, p.y, p.z); lu.push(x + h * 0.7, z); lo.push(osc); ll.push(lado.x, lado.y, lado.z); return lp.length / 3 - 1; }, cara = (q: [number, number, number, number][]) => { const n = q.map((w) => punto(...w)); li.push(n[0]!, n[1]!, n[2]!, n[0]!, n[2]!, n[3]!); };
    // hombros y panza: de un hombro al otro por debajo, con costillas que corren a lo largo
    { const m = tronco, b = m.P.length / 3, nf = 120, S = [[0, 0], [2.4, -0.3], [4.8, -1.2], [7, -2.8], [8.8, -5.4], [9.8, -9], [9.6, -14], [7, -20], [1, -27], [-7, -32]] as const, C = [...S.map(([x, h]) => [1, x, h] as const), ...[...S].reverse().map(([x, h]) => [-1, x, h] as const)], no = C.length - 1;
      for (let i = 0; i <= nf; i++) { const z = -8 + ((fin + 10) * i) / nf, k = e(z), pie = Math.exp(-Math.max(0, z + 8) / 26); C.forEach(([d, x, h], j) => { const s = Math.min(1, Math.min(j, no - j) / 3), cos = 0.5 + 0.5 * Math.cos(j * 2.1 + fbm(z / 30, d, 1, 2) * 5), R = (0.9 * cos + 2 * fbm(j * 0.7, z / 20, 4, 2) + pie * 7 * cos) * s, p = V(z, d * (hw(z) + (x + R) * k), (h + R * 0.45) * k - 0.02); m.P.push(p.x, p.y, p.z); m.U.push(j * 3.1, z); m.K.push(0.5 + 0.5 * cos, 0.6); m.D.push(dir.x, dir.y, dir.z); }); if (i) for (let j = 0; j < no; j++) { const a = b + (i - 1) * (no + 1) + j, d = a + no + 1; m.I.push(a, a + 1, d, d, a + 1, d + 1); } } }
    // por arriba, celda a celda: pista o mordisco
    for (let i = 0; i < nz; i++) for (let c = -2; c <= 2; c++) { const z0 = i * 20, z1 = z0 + 20, X = (z: number, d: number) => Math.max(-hw(z), Math.min(hw(z), Math.abs(c * 6 + d * 3) > 14 ? Math.sign(c * 6 + d * 3) * 99 : c * 6 + d * 3)), si = pisa(i, c);
      if (si) { for (let a = 0; a < 4; a++) for (let b2 = 0; b2 < 2; b2++) { const za = z0 + a * 5, zb = za + 5, xa = (z: number) => X(z, b2 ? 0 : -1), xb = (z: number) => X(z, b2 ? 1 : 0); cara([[za, xa(za), 0, 1], [za, xb(za), 0, 1], [zb, xb(zb), 0, 1], [zb, xa(zb), 0, 1]]); } }
      else { const H = -11; cara([[z0, X(z0, -1), H, 0.05], [z0, X(z0, 1), H, 0.05], [z1, X(z1, 1), H, 0.05], [z1, X(z1, -1), H, 0.05]]);
        // las cuatro paredes, si al otro lado hay madera; el canto, con astillas que asoman hacia el hueco
        const pared = (za: number, xa: number, zb: number, xb: number, nz2: number, nx: number, luz: boolean) => { const N = 5; for (let k = 0; k < N; k++) { const u = k / N, w = (k + 1) / N, za2 = za + (zb - za) * u, zb2 = za + (zb - za) * w, xa2 = xa + (xb - xa) * u, xb2 = xa + (xb - xa) * w; cara([[za2, xa2, 0, 1.15], [zb2, xb2, 0, 1.15], [zb2, xb2, H, 0.05], [za2, xa2, H, 0.05]]); const zm = (za2 + zb2) / 2, xm = (xa2 + xb2) / 2, l = en(0.8, 2.6), a = punto(za2, xa2, -0.05, 1.5), b3 = punto(zb2, xb2, -0.05, 1.5), q2 = punto(zm + nz2 * l, xm + nx * l, -0.5 - l * 0.35, 1.3), d2 = punto(zm, xm, -2.6, 0.5); li.push(a, b3, q2, a, q2, d2, q2, b3, d2); }
          if (luz) { const g = 0.42; for (const [z, x] of [[za, xa], [zb, xb], [zb - nz2 * g, xb - nx * g], [za, xa], [zb - nz2 * g, xb - nx * g], [za - nz2 * g, xa - nx * g]] as const) { const p = V(z, x, 0.06); raya.push(p.x, p.y, p.z); } } };
        const izq = c > -2 && !pisa(i, c - 1), der = c < 2 && !pisa(i, c + 1), ant = i > 0 && !pisa(i - 1, c), sig = i < nz - 1 && !pisa(i + 1, c); // ¿sigue el mordisco por ahí?
        if (!izq) pared(z0, X(z0, -1), z1, X(z1, -1), 0, 1, c > -2); if (!der) pared(z0, X(z0, 1), z1, X(z1, 1), 0, -1, c < 2); if (!ant) pared(z0, X(z0, -1), z0, X(z0, 1), 1, 0, true); if (!sig) pared(z1, X(z1, -1), z1, X(z1, 1), -1, 0, true); } }
    lomo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lomo.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2)); lomo.setAttribute('aOsc', new THREE.Float32BufferAttribute(lo, 1)); lomo.setAttribute('aLado', new THREE.Float32BufferAttribute(ll, 3)); lomo.setIndex(li); lomo.computeVertexNormals();
    // las raíces: salen de los dos lados del arranque y se abren hacia atrás, por fuera de lo que se pisa
    for (const d of [-1, 1]) for (let i = 0; i < 7; i++) { const l = en(22, 40), al = [26, 17, 8, -2, -12, -22, -30][i]! + en(-3, 3); tronco.tubo([V(34 - i * 3, d * (16 + i * 0.3), -5 - i * 2.4), V(12, d * 21, -4 - i * 2 + al * 0.12), V(-4, d * (23 + l * 0.45), al * 0.55 - 3), V(-14 - en(0, 14), d * (24 + l), al)], (u) => 4.4 * (1 - u * 0.86), 12, 9, { musgo: 0.5 }); } }
  // la copa, que cae más allá, a un lado y por debajo de donde se salta (a fondo se llega antes de que se hunda), y ramas a los lados, por fuera de lo que se pisa
  const F = T[T.length - 1]!, copa = (c: THREE.Vector3, R: number, n: number, esc: number) => { for (let i = 0; i < n; i++) { const a = i * 2.399, u = 1 - ((i + 0.5) / n) * 1.5, w = Math.sqrt(Math.max(0, 1 - u * u)) * R, k = en(0.7, 1.2); hojas.pon(v3(c.x + Math.cos(a) * w, c.y + u * R * 0.6, c.z + Math.sin(a) * w), esc * en(0.7, 1.25), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), r() * TAU), [k, k * 1.05, k * 0.8], 1); } };
  tronco.tubo([V(F.z - 6, F.x, eje(F) - 1), V(F.z + 34, F.x + 9, -22), V(F.z + 74, F.x + 42, -58), V(F.z + 120, F.x + 58, -86)], (u) => F.R * 0.9 * (1 - u * 0.8), 14, 14, { musgo: 0.7 }); copa(V(F.z + 70, 52, -64), 30, 14, 13); for (const [d, z, h] of [[-1, 395, 30], [1, 420, 38], [-1, 446, 44], [1, 462, 26]] as const) { const q = [V(z, d * 11, -8), V(z + 14, d * 19, 2), V(z + 34, d * 30, h * 0.55), V(z + 52, d * 44, h)]; tronco.tubo(q, (u) => 3.8 * (1 - u * 0.72), 10, 10, { musgo: 0.7 }); copa(q[3]!, 15, 9, 9); copa(q[2]!.clone().add(v3(0, 5, 0)), 8, 4, 6); } copa(V(F.z + 120, 68, -92), 36, 14, 15);
  for (let i = 0; i < 15; i++) { const z = 70 + i * 28 + en(-6, 6), d = i % 2 ? 1 : -1, l = d < 0 && z > 90 ? en(8, 14) /* ahí cae el otro */ : en(26, 52), h = -8, p = [V(z, d * 16, -12), V(z + 8, d * (26 + l * 0.35), -9), V(z + 18, d * (24 + l), h + en(4, 16))]; tronco.tubo(p, (u) => 4.2 * (1 - u * 0.75), 8, 9, { musgo: 0.8 }); copa(p[2]!, en(11, 17), 8, en(7, 10)); if (l > 38) copa(p[1]!.clone().lerp(p[2]!, 0.55), 8, 5, 6); }
  const G = [pon(tronco.geo(), corteza, 'árbol que cae'), pon(hojas.malla(MATAS.copa!(), hoja).geometry, hoja, 'copa que cae'), pon(lomo, mat('lomo', () => { const m = pielLomo(); m.side = THREE.DoubleSide; return m; }), 'lomo del árbol'), (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(raya, 3)); const m = pon(g, mat('borde', () => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.colorNode = vec3(1.5, 1.45, 1.05); return m; }), 'cantos'); m.receiveShadow = false; return m; })()];
  // el tocón que se queda
  { const m = new Madera(), H = HONDO - 26; m.seed = 5; m.tronco(pie.x, pie.z, pie.y - 14 - H, H, 27, { na: 44, nh: 30, raices: 9 }); for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, c = pie.clone().add(v3(Math.cos(a) * 13, -20, Math.sin(a) * 13)); m.tubo([c, c.clone().add(v3(0, 6, 0)), c.clone().add(v3(Math.cos(a) * 1.5, en(9, 17), Math.sin(a) * 1.5))], (u) => 2.4 * (1 - u * 0.95), 4, 6, { musgo: 0 }); } const k = pon(m.geo(), corteza, 'tocón'); t.vis.push({ m: k, s0: s0 - 1500, s1: s0 + 200 }); }
  for (const m of G) t.vis.push({ m, s0: s0 - 1500, s1: s0 + 760 });

  // el agua que cruza la curva: cae justo sobre lo que frena, y lo seco se ve de lejos
  { const P2: number[] = [], U2: number[] = [], H2: number[] = [], I2: number[] = [], ALTO = 62; let s1 = 0, s2 = 0;
    for (const b of lv.blocks) if (b.surf === 'freno') { const x = (b.x0 + b.x1) / 2, w = b.x1 - b.x0; s1 ||= b.s0; s2 = b.s1; for (let z = b.s0 + 8; z < b.s1; z += 18) { const n = P2.length / 3, f = r() * 90; for (let j = 0; j <= 6; j++) for (const u of [-0.5, 0, 0.5]) { const h = 1 - j / 6, p = Q(z - 9 * h * h, x + u * w * (1 + 0.1 * (1 - h)), b.y0 + ALTO * h); P2.push(p.x, p.y, p.z); U2.push(u * w + f, ALTO * h + f); H2.push(u + 0.5, h); } for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) { const a = n + j * 3 + i; I2.push(a, a + 1, a + 3, a + 3, a + 1, a + 4); } t.bruma(Q(z, x, b.y0 + 1), w * 1.5, 8, 0.3); } }
    if (I2.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H2, 2)); g.setIndex(I2); const k = pon(g, mat('chorro', pielChorro), 'chorros'); k.receiveShadow = false; k.renderOrder = 4; t.vis.push({ m: k, s0: s1 - 200, s1: s2 }); } }

  // la tormenta: lluvia y rayos entre los árboles, desde que la curva se tumba al revés hasta la última rama
  const st0 = lv.sections.find((w) => /tormenta/.test(w.name))!.s, st1 = s0 + 500, lluvia = (() => { const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as any) as THREE.InstancedBufferGeometry, n = 1100; g.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => r()), 4)); g.instanceCount = n; return pon(g, mat('lluvia', pielLluvia), 'lluvia'); })(); lluvia.renderOrder = 5; lluvia.receiveShadow = false;
  let ya = 0; const rayo = new Bolts(), RAYOS = [st0 + 40, s0 - ARBOL.vence + 20, s0 - 240, s0 + 70, s0 + 268]; root.add(rayo.mesh); let luz = 0;

  // cómo vuelca: de pie, se queja, y se viene cada vez más deprisa
  const D = v3().subVectors(V(0, 1, 0), V(0, 0, 0)).setY(0).normalize(), A = new THREE.Matrix4(), B = new THREE.Matrix4().makeTranslation(-pie.x, -pie.y, -pie.z), C = new THREE.Matrix4(), a0 = s0 - ARBOL.vence, a1 = s0 - ARBOL.cae, polvo = new THREE.Color(0.42, 0.36, 0.24); let antes = -1;
  const rama = lv.blocks.find((b) => b.rama !== undefined && b.s0 > s0 + 400)!, otro = copaQueCae(t, q, { s: rama.s0, y: rama.y0, Q, mat, corteza, hoja });
  return { mueve: (s, seg, cam) => { otro.mueve!(s, seg, cam);
    const ll = Math.max(0, Math.min(1, (s - st0 + 160) / 220, (st1 - s) / 200)); uLluvia.value = ll; luz = luz < 0.02 ? 0 : luz * Math.exp(Math.min(0, ya - seg) * 5); if (antes >= 0 && s > antes && s - antes < 40) for (const z of RAYOS) if (antes < z && s >= z) { luz = 1; q.suena('thunder', 0, 260); } ya = seg; rayo.update(luz, uNave.value, uRumbo.value, cam);
    const k = Math.max(0, Math.min(1, (s - a0) / (a1 - a0))), g = (1 - Math.pow(k, 2.7)) * 1.5, st = q.estado(), m = st ? markOf(st, id) : -1, d = m >= 0 ? Math.min(1, (st!.t - m) / ARBOL.dur) : 0, baja = ARBOL.dy * d * d * (3 - 2 * d);
    A.makeRotationAxis(D, g).multiply(B); C.makeTranslation(pie.x, pie.y - baja, pie.z).multiply(A); for (const x of G) { x.matrix.copy(C); x.matrixWorldNeedsUpdate = true; }
    if (antes >= 0 && s > antes && s - antes < 40) { const pasa = (z: number) => antes < z && s >= z; if (pasa(a0 + 60) || pasa(a0 + 240)) { q.suena('crujido', 0, 160); q.tiembla(0.25); }
      if (pasa(a1)) { q.suena('collapse', 0, 25); q.suena('boom', 0, 90); q.tiembla(2.2); q.empuja(5); for (let i = 0; i < 9; i++) q.polvo.P.emit({ p: V(i * 50, i % 2 ? 19 : -19, -4), n: 160, v: v3(0, 9, 0), vel: 16, spread: 11, color: polvo, alpha: 0.16, size: 5, life: 2.2, drag: 0.9 } as any); } }
    antes = s;
  } };
};
export default monta;
