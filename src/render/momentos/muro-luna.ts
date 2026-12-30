// El muro de polvo de Mar de la Tranquilidad: una montaña pasa por encima y cae a la espalda, sin un ruido. Fogonazo, sombras que giran, y el regolito sube en parábolas perfectas, te adelanta por los lados, se cruza por encima y se posa de golpe.
// Aquí no hay aire: cada grano sale del suelo en un metro de la nave (`hb`) y su sitio es una parábola exacta de lo que ha pasado desde entonces. Todo va por metros de la nave (`uH`, contados desde el golpe) y lo mueve la gráfica.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta } from '../propio.ts';
import type { Taller } from '../caida.ts';
import { suelo } from '../mundos/luna.ts';
import { mulberry } from '../geo.ts';
import { shared } from '../shared.ts';
type V = any;
const { Fn, abs, attribute, cameraPosition, cameraProjectionMatrix, dot, exp, float, floor, fract, length, max, min, mix, modelViewMatrix, mx_noise_float, normalize, positionGeometry, pow, sin, smoothstep, step, varying, vec2, vec3, vec4 } = TSL as any;
const VEL = 95, /** metro en que cae */ CAE = -420, /** metro en que deja de subir polvo, y en que se posa todo */ FIN = 235, POSA = 262, /** metros que te tiene dentro */ DENTRO = 295, BOCA = 335;
const uH = shared(-1e4);
/** Metro de la nave y cuánto le saca la cabeza del muro: por dentro y en los abanicos de fuera, que van delante y se ven antes. */
const LEAD: [number, number][] = [[-420, -330], [-320, -130], [-220, 60], [-130, 200], [-40, 300], [60, 290], [200, 260]], LEAD2: [number, number][] = [[-420, -240], [-345, 90], [-240, 260], [-100, 430], [60, 640], [200, 760]];
const lee = (T: [number, number][], h: number) => { if (h <= T[0]![0]) return T[0]![1]; for (let i = 1; i < T.length; i++) if (h <= T[i]![0]) { const [a, p] = T[i - 1]!, [b, q] = T[i]!; return p + ((q - p) * (h - a)) / (b - a); } return T[T.length - 1]![1]; };
/** Metro de la nave en que el muro llega al metro `d`. */
const nace = (T: [number, number][], d: number) => { for (let h = -420; h < 400; h += 2) if (h + lee(T, h) >= d) return h; return 400; };
/** Una capa: de dónde sale (metros del eje), cuánto cruza, cuánto sube sobre el suelo, segundos de vuelo y opacidad. */
interface Capa { lado: -1 | 1; x0: number; va: number; alto: number; T: number; op: number; fuera: boolean; d0: number; d1: number; sem: number }
const CAPAS: Capa[] = []; for (const lado of [-1, 1] as const) CAPAS.push(
  { lado, x0: 30, va: -60, alto: 48, T: 2.1, op: 0.62, fuera: false, d0: -330, d1: BOCA, sem: 1 }, { lado, x0: 34, va: -68, alto: 57, T: 2.3, op: 0.85, fuera: false, d0: -330, d1: BOCA - 15, sem: 2 }, { lado, x0: 39, va: -76, alto: 68, T: 2.4, op: 1, fuera: false, d0: -330, d1: BOCA - 40, sem: 3 },
  { lado, x0: 42, va: 120, alto: 150, T: 3.4, op: 0.8, fuera: true, d0: -330, d1: 900, sem: 4 }, { lado, x0: 60, va: 230, alto: 235, T: 4.4, op: 0.85, fuera: true, d0: -330, d1: 960, sem: 5 });
/** Dedos del abanico: unos rayos suben más que otros. */
const rayo = (d: number, c: Capa) => c.fuera ? 0.74 + 0.2 * Math.sin(d * 0.041 + c.sem * 2 + c.lado) + 0.13 * Math.sin(d * 0.117 + c.sem) + 0.07 * Math.sin(d * 0.31) : 1 + 0.05 * Math.sin(d * 0.07 + c.sem * 3) + 0.03 * Math.sin(d * 0.23);

export function muroLuna(t: Taller, q: Presta, at: number) {
  const cu = (t.env as any).cu, o = new Float64Array(12), r = mulberry(1969), sol = new THREE.Vector3(...t.look.sun).normalize(), S0 = vec3(sol.x, sol.y, sol.z), D0 = -560, D1 = 980, mallas: THREE.Mesh[] = [];
  const pone = (g: THREE.BufferGeometry, m: THREE.Material, n: string, orden: number, a: number, b: number) => { m.name = n; (m as any).fog = false; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); const k = new THREE.Mesh(g, m); k.name = n; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; k.renderOrder = orden; t.root.add(k); t.vis.push({ m: k, s0: at + a + 985, s1: at + b }); mallas.push(k); return k; };
  const pto = (d: number, x: number, y = 0) => { cu.at(at + d, x, y, o, true); return new THREE.Vector3(o[0], o[1], o[2]); }, piso = (p: THREE.Vector3) => (suelo ? suelo.y(p.x, p.z) : p.y - 14);
  const der = (d: number) => { cu.at(at + d, 0, 0, o, true); return new THREE.Vector3(o[3], 0, o[5]).normalize(); };
  const inst = (g: THREE.InstancedBufferGeometry, n: string, a: number[], k: number) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k));
  // de noche a claro: base honda y negra, cuerpo gris y el canto encendido por el sol raso
  const pinta = (luz: V, canto: V): V => mix(vec3(0.012, 0.013, 0.016), vec3(0.5, 0.485, 0.46), luz).add(vec3(1.9, 1.72, 1.45).mul(canto));
  /** Parábola: `p` pie en el mundo, `R` lado por el que va, `K` = cuánto cruza, alto y segundos. */
  const vuela = (p: V, R: V, K: V, a: V): V => { const f: V = max(uH.sub(POSA), 0).div(VEL).toVar(), y: V = K.y.mul(4).mul(a).mul(a.oneMinus()).sub(f.mul(f).mul(38)); return vec3(p.x.add(R.x.mul(K.x).mul(a)), p.y.add(max(y, 0)), p.z.add(R.z.mul(K.x).mul(a))); };

  // 1. las cortinas; la última de dentro es maciza y escribe fondo: cierra el cielo y deja que el emborronado de la velocidad las trate a todas igual
  for (const macizo of [true, false]) { const P: number[] = [], B: number[] = [], R: number[] = [], K: number[] = [], E: number[] = [], I: number[] = [], M = 36;
    for (const c of CAPAS) { if ((c.sem === 3) !== macizo) continue; const n = Math.round((c.d1 - c.d0) / 7), b = P.length / 3; for (let i = 0; i <= n; i++) { const d = c.d0 + ((c.d1 - c.d0) * i) / n, p = pto(d, c.lado * c.x0), y = piso(p) - 1.5, R0 = der(d).multiplyScalar(c.lado), hb = nace(c.fuera ? LEAD2 : LEAD, d), k = rayo(d, c), borde = Math.min(1, i / 6, (n - i) / (c.fuera ? 14 : 5)); for (let j = 0; j <= M; j++) { P.push(0.5 - 0.5 * Math.cos((j / M) * Math.PI), d, 0); B.push(p.x, y, p.z, hb); R.push(R0.x, 0, R0.z); K.push(c.va, c.alto * k, c.T, c.op * borde); E.push(c.sem + (c.lado + 1) * 5, c.fuera ? 1 : 0); if (i && j) { const a = b + i * (M + 1) + j, e = a - M - 1; I.push(e - 1, e, a, e - 1, a, a - 1); } } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); g.setIndex(I);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: !macizo, depthWrite: macizo, side: THREE.DoubleSide, forceSinglePass: true }), b: V = attribute('aB', 'vec4'), R1: V = attribute('aR', 'vec3'), k: V = attribute('aK', 'vec4'), e: V = attribute('aE', 'vec2');
    m.positionNode = Fn(() => vuela(b.xyz, R1, k, positionGeometry.x))();
    const f = Fn(() => {
      const a: V = varying(positionGeometry.x), d: V = varying(positionGeometry.y), kk: V = varying(k), ee: V = varying(e), hb: V = varying(b.w), sale: V = uH.sub(a.mul(kk.z).mul(VEL)).toVar(), z: V = ee.x.mul(7.3).toVar();
      // cada grano se queda en su parábola: el dibujo va pegado al metro en que salió, así que corre por el arco de verdad
      const n1: V = mx_noise_float(vec2(d.mul(0.085).add(z), sale.mul(0.011))).toVar(), n2: V = mx_noise_float(vec2(d.mul(0.42).add(z), sale.mul(0.026).add(z))).toVar(), n3: V = mx_noise_float(vec2(d.mul(1.9).add(z), sale.mul(0.07))).toVar(), grano: V = mx_noise_float(vec2(d.mul(5.3).add(z), sale.mul(1.15))).toVar(), hilo: V = n1.mul(0.62).add(n2.mul(0.3)).add(n3.mul(0.22)).add(grano.mul(0.26)).toVar();
      const cab: V = sale.sub(hb).toVar(), viva: V = smoothstep(0, 26, cab.add(n2.mul(34)).add(n3.mul(14))).mul(step(0, cab)).mul(smoothstep(0, 30, float(FIN).sub(sale).add(n2.mul(30)))).toVar();
      const alto: V = a.mul(a.oneMinus()).mul(4).toVar(), pie: V = smoothstep(0.35, 0, alto).toVar(), cresta: V = smoothstep(46, 4, cab).toVar(), boca: V = smoothstep(BOCA - 170, BOCA, d).mul(ee.y.oneMinus()).toVar();
      const dens: V = smoothstep(-0.42, 0.34, hilo.add(pie.mul(0.6)).add(ee.y.oneMinus().mul(0.16))).toVar(), posa: V = smoothstep(POSA + 150, POSA + 60, uH);
      const luz: V = smoothstep(-0.3, 0.55, hilo.add(alto.mul(0.3)).sub(0.12)).mul(mix(float(0.34), float(0.95), ee.y)).add(boca.mul(0.4)).clamp(0, 1), canto: V = smoothstep(0.34, 0.7, hilo).mul(0.34).add(smoothstep(0.42, 0.7, grano).mul(smoothstep(-0.1, 0.3, n1)).mul(0.5)).add(cresta.mul(smoothstep(0, 0.4, hilo)).mul(0.7)).mul(mix(float(0.55), float(1), ee.y).add(boca));
      return macizo ? vec4(pinta(luz.mul(0.5), canto.mul(0.45)), viva.mul(kk.w).mul(posa).add(grano.mul(0.35))) : vec4(pinta(luz, canto), dens.mul(viva).mul(kk.w).mul(posa).clamp(0, 1));
    })().toVar(); m.colorNode = f.xyz; m.opacityNode = f.w; if (macizo) m.alphaTest = 0.45; pone(g, m, macizo ? 'muro_fondo' : 'muro_cortinas', macizo ? 0 : 5, -440, 440); }

  // 2. los granos: chispas que giran al sol, en las mismas parábolas
  { const N = 15000, B: number[] = [], R: number[] = [], K: number[] = [], Q: number[] = []; for (let i = 0; i < N; i++) { const c = CAPAS[i % 10 < 7 ? Math.floor(r() * 2) * 5 + Math.floor(r() * 2) : Math.floor(r() * 10)]!, d = c.d0 + (c.d1 - c.d0) * r(), x = c.lado * (c.x0 - 7 * r() + (c.fuera ? 20 * r() : 0)), p = pto(d, x), R0 = der(d).multiplyScalar(c.lado); B.push(p.x, piso(p), p.z, nace(c.fuera ? LEAD2 : LEAD, d) + 6 * r()); R.push(R0.x, r(), R0.z); K.push(c.va * (0.9 + 0.2 * r()) + (c.fuera ? 0 : 14 * c.lado * 0), c.alto * rayo(d, c) * (0.9 + 0.3 * r()), c.T, (c.fuera ? 0.3 : 0.05) + (c.fuera ? 0.45 : 0.13) * r() ** 3); Q.push(r()); }
    const g = new THREE.InstancedBufferGeometry(), b0 = new THREE.PlaneGeometry(2, 2); g.index = b0.index; g.setAttribute('position', b0.attributes.position!); inst(g, 'aB', B, 4); inst(g, 'aR', R, 3); inst(g, 'aK', K, 4); inst(g, 'aQ', Q, 1); g.instanceCount = N;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), b: V = attribute('aB', 'vec4'), R1: V = attribute('aR', 'vec3'), k: V = attribute('aK', 'vec4'), fa: V = attribute('aQ', 'float'), edad: V = uH.sub(b.w).div(k.z.mul(VEL)), a: V = fract(edad.add(fa));
    m.vertexNode = Fn(() => { const aa: V = a.toVar(), sale: V = uH.sub(aa.mul(k.z).mul(VEL)), hay: V = step(b.w, sale).mul(step(sale, FIN)).mul(step(uH, POSA + 130)), c: V = modelViewMatrix.mul(vec4(vuela(b.xyz, R1, k, aa), 1)).toVar(), z: V = k.w.mul(hay).mul(smoothstep(3, 14, c.z.negate())).add(c.z.negate().mul(0.0007).mul(hay)); return cameraProjectionMatrix.mul(vec4(c.xy.add(positionGeometry.xy.mul(z)), c.zw)); })();
    const u: V = varying(positionGeometry.xy), br: V = varying(pow(sin(a.mul(R1.y.mul(60).add(20)).add(fa.mul(40))).mul(0.5).add(0.5), 5)); m.colorNode = vec3(0.42, 0.41, 0.39).add(vec3(5.2, 4.7, 4).mul(br)); m.opacityNode = smoothstep(1, 0.35, length(u)).mul(0.92); pone(g, m, 'muro_granos', 6, -440, 440); }

  // 3. las piedras: las quietas del suelo, que saltan con el temblor, y las que cruzan despacio muy cerca
  const mojones: [number, number, number][] = [];
  {
    const B: number[] = [], R: number[] = [], K: number[] = [], Q: number[] = [], una = (d: number, x: number, hb: number, va: number, alto: number, T: number, e: number) => { const p = pto(d, x), R0 = der(d).multiplyScalar(Math.sign(x)); B.push(p.x, piso(p) + e * 0.2, p.z, hb); R.push(R0.x, r(), R0.z); K.push(va, alto, T, e); Q.push(r()); };
    for (let i = 0; i < 18; i++) { const l = i % 2 ? 1 : -1, d = -330 + i * 34 + r() * 14, x = l * (30 + 95 * r()), e = 6 + 10 * r(); mojones.push([x, d, e]); una(d, x, 1e5, 0, 0, 1, e); }
    for (let i = 0; i < 420; i++) { const l = r() < 0.5 ? 1 : -1, d = -330 + 640 * r(), x = l * (15 + 70 * r() ** 1.5); una(d, x, -215 + 24 * r() + Math.max(0, d + 120) * 0.05, (r() - 0.5) * 9, 2 + 13 * r(), 1.5 + 2 * r(), 0.3 + 1.3 * r() ** 3); }
    for (let i = 0; i < 150; i++) { const l = r() < 0.5 ? 1 : -1, d = -90 + 430 * r(), cruza = r() < 0.3, x = l * (cruza ? 34 : 24 + 26 * r()); una(d, x, nace(LEAD, d) + 20 * r(), cruza ? -68 : (r() - 0.35) * 16, cruza ? 58 + 22 * r() : 30 + 44 * r(), 3 + 1.4 * r(), 0.7 + 3.4 * r() ** 2.4); }
    const m = new THREE.MeshBasicNodeMaterial(), b: V = attribute('aB', 'vec4'), R1: V = attribute('aR', 'vec3'), k: V = attribute('aK', 'vec4'), fa: V = attribute('aQ', 'float'), a: V = uH.sub(b.w).div(k.z.mul(VEL)).clamp(0, 1);
    const gira = (w: V): V => { const g1: V = a.mul(R1.y.mul(5).add(1.5)).add(fa.mul(6.28)), g2: V = a.mul(3), c = TSL.cos(g1) as V, s = sin(g1), x = w.x.mul(c).add(w.z.mul(s)), z = w.z.mul(c).sub(w.x.mul(s)), c2 = TSL.cos(g2) as V, s2 = sin(g2); return vec3(x, w.y.mul(c2).sub(z.mul(s2)), w.y.mul(s2).add(z.mul(c2))); };
    m.positionNode = Fn(() => vuela(b.xyz, R1, k, a).add(gira(positionGeometry).mul(k.w)))();
    const N: V = varying(gira(attribute('normal', 'vec3'))), pg: V = varying(positionGeometry), n: V = mx_noise_float(pg.mul(3.1)).add(mx_noise_float(pg.mul(8)).mul(0.5)), l: V = smoothstep(0, 0.5, dot(normalize(N), S0).add(n.mul(0.12))); m.colorNode = vec3(0.5, 0.485, 0.46).mul(n.mul(0.35).add(0.8)).mul(l.mul(1.5).add(0.025)); 
    // las grandes, enteras; las menudas, con la cuarta parte de caras
    for (const det of [2, 1]) { const b0 = new THREE.IcosahedronGeometry(1, det), p0 = b0.attributes.position!, v = new THREE.Vector3(); for (let i = 0; i < p0.count; i++) { v.fromBufferAttribute(p0, i); const n = Math.sin(v.x * 3.7 + v.y * 2.1) * 0.16 + Math.sin(v.z * 5.3 - v.x * 3.1) * 0.12 + Math.sin(v.y * 8.1 + v.z * 6.7) * 0.06; v.multiplyScalar(1 + n); p0.setXYZ(i, v.x * 1.2, v.y * 0.85, v.z); } b0.computeVertexNormals();
      const V0 = Q.map((_, i) => i).filter((i) => (K[i * 4 + 3]! > 3) === (det === 2)), de = (L: number[], k: number) => V0.flatMap((i) => L.slice(i * k, i * k + k)), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', p0); g.setAttribute('normal', b0.attributes.normal!); inst(g, 'aB', de(B, 4), 4); inst(g, 'aR', de(R, 3), 3); inst(g, 'aK', de(K, 4), 4); inst(g, 'aQ', de(Q, 1), 1); g.instanceCount = V0.length; pone(g, m, 'muro_piedras', 0, -760, 520); } }

  // 4. la montaña que cae: pasa por encima de la nave, de delante atrás, dando la vuelta despacio
  { const bola = (e: number, det: number, x: number, y: number, z: number, sem: number) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position!, v = new THREE.Vector3(), H: [THREE.Vector3, number][] = []; const rr = mulberry(sem); for (let i = 0; i < 16; i++) H.push([new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize(), 0.12 + 0.34 * rr() ** 2]); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let n = Math.sin(v.x * 2.3 + sem) * 0.19 + Math.sin(v.y * 3.7 + v.z * 2) * 0.14 + Math.sin(v.z * 7.1 + v.x * 5) * 0.03 + Math.sin(v.y * 15 + v.x * 11) * 0.012; for (const [c, R] of H) { const u = v.distanceTo(c) / R; if (u < 1.35) n += u < 1 ? (u * u - 1) * R * 0.42 : (1.35 - u) * R * 0.3; } v.multiplyScalar((1 + n) * e); p.setXYZ(i, v.x * 1.4 + x, v.y * 0.85 + y, v.z + z); } g.computeVertexNormals(); return g; };
    const L = [bola(135, 6, 0, 0, 0, 7)]; for (let i = 0; i < 16; i++) L.push(bola(3 + 13 * r() ** 2, 2, (r() - 0.5) * 460, (r() - 0.5) * 260, -180 - 520 * r(), 20 + i)); let n = 0; for (const g of L) n += g.attributes.position!.count; const P = new Float32Array(n * 3), N0 = new Float32Array(n * 3); let k0 = 0; for (const g of L) { P.set(g.attributes.position!.array as Float32Array, k0); N0.set(g.attributes.normal!.array as Float32Array, k0); k0 += g.attributes.position!.array.length; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N0, 3)); const O = pto(CAE, 0), X = der(CAE); cu.at(at + CAE, 0, 0, o, true); const Z = new THREE.Vector3(o[9], 0, o[11]).normalize(), m = new THREE.MeshBasicNodeMaterial(), k: V = uH.add(1010).div(1010 + CAE).clamp(0, 1), g1: V = k.mul(1.5);
    const gira = (w: V): V => { const c = TSL.cos(g1) as V, s = sin(g1), y = w.y.mul(c).sub(w.z.mul(s)), z = w.y.mul(s).add(w.z.mul(c)); return vec3(X.x, X.y, X.z).mul(w.x).add(vec3(0, 1, 0).mul(y)).sub(vec3(Z.x, Z.y, Z.z).mul(z)); };
    m.positionNode = Fn(() => { const kk: V = k.toVar(), d: V = mix(float(3500), float(-1700), kk).sub(CAE), x: V = mix(float(-1250), float(330), kk), y: V = kk.oneMinus().mul(kk.oneMinus()).mul(820).add(265).sub(smoothstep(0.82, 1, kk).mul(330)); return vec3(O.x, O.y, O.z).add(vec3(X.x, 0, X.z).mul(x)).add(vec3(Z.x, 0, Z.z).mul(d)).add(vec3(0, 1, 0).mul(y)).add(gira(positionGeometry).mul(step(0.001, kk)).mul(step(kk, 0.999))); })();
    const N: V = varying(gira(attribute('normal', 'vec3'))), pg: V = varying(positionGeometry), n1: V = mx_noise_float(pg.mul(0.07)).add(mx_noise_float(pg.mul(0.26)).mul(0.6)).toVar(), l: V = pow(dot(normalize(N), S0).add(n1.mul(0.22)).clamp(0, 1), 1.6); m.colorNode = vec3(0.3, 0.27, 0.24).mul(n1.mul(0.8).add(0.75).max(0.2)).mul(l.mul(0.85).add(0.012)); pone(g, m, 'muro_montana', 0, -1010, CAE + 5); }

  // 5. el fogonazo en el suelo: todo blanco, y detrás de cada piedra una sombra negra que gira y se encoge según sube la bola de fuego
  { const P: number[] = [], U: number[] = [], I: number[] = [], NX = 56, ND = 74, y0 = pto(-300, 0).y; void y0; for (let i = 0; i <= ND; i++) for (let j = 0; j <= NX; j++) { const d = D0 + 40 + ((i / ND) ** 1.3) * 1150, u = (j / NX) * 2 - 1, x = Math.sign(u) * Math.abs(u) ** 1.6 * 420, p = pto(d, x); P.push(p.x, piso(p) + 0.5, p.z); U.push(x, d, 0); if (i && j) { const a = i * (NX + 1) + j, b = a - NX - 1; I.push(b - 1, b, a, b - 1, a, a - 1); } }
    // y en la calzada, la de la propia nave
    for (const b of t.lv.blocks) if (b.role === 'floor' && b.s1 > at - 560 && b.s0 < at + 380 && b.crater === undefined) { const n = Math.ceil((b.s1 - b.s0) / 20), f = P.length / 3; for (let i = 0; i <= n; i++) for (const [j, x] of [b.x0, b.x1].entries()) { const s = b.s0 + ((b.s1 - b.s0) * i) / n, y = b.y0 + ((b.y1 - b.y0) * (s - b.s0)) / (b.s1 - b.s0), p = pto(s - at, x, y + 0.12); P.push(p.x, p.y, p.z); U.push(x, s - at, 1); if (i && j) { const a = f + i * 2 + 1; I.push(a - 3, a - 2, a, a - 3, a, a - 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    m.colorNode = Fn(() => { const u: V = varying(attribute('aU', 'vec3')), p: V = u.xy.toVar(), k: V = uH.sub(CAE).toVar(), kk: V = k.div(230).clamp(0, 1).toVar(), L: V = vec2(mix(float(-900), float(900), kk), float(CAE - 1300)).toVar(), hy: V = kk.mul(330).add(70).toVar(), som: V = float(1).toVar();
      const sombra = (c: V, R: V, alto: V): V => { const w: V = p.sub(c).toVar(), v: V = c.sub(L).toVar(), D: V = length(v).toVar(), n: V = v.div(D).toVar(), al: V = dot(w, n).toVar(), pe: V = abs(w.x.mul(n.y).sub(w.y.mul(n.x))), largo: V = alto.mul(D).div(hy).toVar(); return smoothstep(R.mul(0.8), R.mul(1.05), pe.add(al.div(largo).mul(R).mul(0.35))).max(step(al, 0)).max(smoothstep(largo.mul(0.85), largo, al)); };
      for (const [x, d, e] of mojones) som.mulAssign(sombra(vec2(x, d), float(e * 1.05), float(e * 0.9)));
      const nave: V = sombra(vec2(uX, uH), float(2.6), float(7)); som.mulAssign(mix(float(1), nave, u.z));
      const gr: V = mx_noise_float(p.mul(0.09)).mul(0.5).add(mx_noise_float(p.mul(0.4)).mul(0.35)), f: V = smoothstep(0, 7, k).mul(exp(k.max(0).mul(-0.0125))).mul(step(k, 260)); return vec3(1.5, 1.44, 1.34).mul(f).mul(som).mul(mix(gr.add(0.85), gr.mul(0.3).add(0.32), u.z)).mul(smoothstep(420, 250, abs(p.x))).mul(smoothstep(610, 380, p.y)); })();
    pone(g, m, 'muro_fogonazo', 2, CAE - 5, CAE + 262); }

  // 6. al posarse: una falda baja de polvo que sale de los dos lados, abre y cae
  { const P: number[] = [], B: number[] = [], R: number[] = [], I: number[] = []; for (const l of [-1, 1]) for (const [x, va, sm] of [[30, 34, 1], [58, 60, 2], [120, 80, 3]] as const) { const n = 130, b = P.length / 3; for (let i = 0; i <= n; i++) { const d = 60 + (i / n) * 900, p = pto(d, l * x), R0 = der(d).multiplyScalar(l); for (let j = 0; j <= 10; j++) { P.push(j / 10, d, sm * 9 + l); B.push(p.x, piso(p) - 0.5, p.z, POSA + 62 + sm * 9 + Math.sin(d * 0.05) * 8); R.push(R0.x * va, 9 + 5 * sm, R0.z * va); if (i && j) { const a = b + i * 11 + j, e = a - 11; I.push(e - 1, e, a, e - 1, a, a - 1); } } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 3)); g.setIndex(I); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), b: V = attribute('aB', 'vec4'), R1: V = attribute('aR', 'vec3'), T: V = uH.sub(b.w).div(VEL * 2.1).clamp(0, 1);
    m.positionNode = Fn(() => { const a: V = positionGeometry.x, tt: V = T.toVar(), y: V = R1.y.mul(4).mul(tt).mul(tt.oneMinus()).mul(a.mul(a.oneMinus()).mul(2.4).add(a.mul(0.6))); return vec3(b.x.add(R1.x.mul(a).mul(tt.mul(0.8).add(0.2))), b.y.add(y), b.z.add(R1.z.mul(a).mul(tt.mul(0.8).add(0.2)))); })();
    const u: V = varying(positionGeometry), n: V = mx_noise_float(vec2(u.y.mul(0.12).add(u.z), u.x.mul(1.4))).mul(0.6).add(mx_noise_float(vec2(u.y.mul(0.6), u.x.mul(3).add(u.z))).mul(0.4)).toVar(), tv: V = varying(T); m.colorNode = pinta(smoothstep(-0.35, 0.5, n.add(u.x.mul(0.2))), smoothstep(0.25, 0.6, n).mul(0.35)); m.opacityNode = smoothstep(-0.4, 0.35, n).mul(smoothstep(0, 0.2, u.x)).mul(smoothstep(1, 0.7, u.x)).mul(smoothstep(0, 0.06, tv)).mul(smoothstep(1, 0.6, tv)).mul(0.8); pone(g, m, 'muro_falda', 5, 300, 640); }

  // 7. el blanco de un instante, a pantalla entera
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }); m.vertexNode = vec4(positionGeometry.xy, float(0.5), float(1)); const k: V = uH.sub(CAE); m.colorNode = vec3(1, 0.98, 0.94).mul(smoothstep(0, 5, k)).mul(exp(k.max(0).mul(-0.045))).mul(0.5); pone(g, m, 'muro_blanco', 20, CAE - 5, CAE + 130); }

  q.remate({ at, dentro: DENTRO, aviso: 330, voz: 'nada', cristal: 'ceniza', cuanto: 0.55, tinte: [0.9, 0.95, 1.06], dentroLuz: 0.62, sombra: 0.9, luz: 0.75, foto: 0.35 });
  let tierra: THREE.Object3D | null = null, tam = 0, antes = NaN;
  return (s: number) => {
    const h = s - at; uH.value = h; uX.value = q.estado()?.x ?? 0; if (!tierra) { let c: THREE.Object3D = t.root; while (c.parent) c = c.parent; tierra = c.getObjectByName('tierra') ?? null; tam = tierra?.scale.x ?? 1; }
    // la Tierra crece mientras no se ve: al caer el muro está ahí, enorme
    if (tierra) { const k = Math.max(0, Math.min(1, (h - 20) / 180)); tierra.scale.setScalar(tam * (1 + 0.55 * k * k * (3 - 2 * k))); }
    const d = h - antes; antes = h; if (!(d > 0 && d < 30)) return; const pasa = (m: number) => h >= m && h - d < m;
    // el suelo, dos segundos después del destello; y luego, cada vez más cerca
    if (pasa(-222)) { q.tiembla(1.5); q.empuja(0.5); } if (h > -222 && h < -60) q.retumba(0.35 + 0.4 * Math.max(0, (h + 222) / 160)); if (h > 0 && h < 230) q.retumba(0.25); if (pasa(POSA + 66)) { q.tiembla(1.1); q.empuja(0.35); }
  };
}
const uX = shared(0);
void cameraPosition; void floor; void min;
