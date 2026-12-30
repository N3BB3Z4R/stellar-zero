// El Corazón (w11l3): la cámara con el corazón colgado al fondo, que crece todo el duelo y se atraviesa; los recuerdos de cada mundo por la garganta en llamas; y el amanecer al salir.
// Todo en función del metro de la nave, del compás y de la vida de Doña Hambre: al reaparecer y en la repetición sale igual. Nada se crea en carrera.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Propio, Sitio } from '../render/propio.ts';
import { CORAZON } from '../levels/nuevos/w11l3.ts';
import { uFogCol, uFogSun, uSun } from '../render/environment.ts';
import { uBeat } from '../render/materials.ts';
import { uHorno } from '../render/mundos/garganta.ts';
import { fbm, mulberry } from '../render/geo.ts';
import { shared } from '../render/shared.ts';
import { vida } from '../sim/duelo.ts';
import { RADIO } from '../sim/tubo.ts';
const { abs, attribute, cameraPosition, dot, exp, float, fract, length, max, mix, mx_noise_float, normalGeometry, normalize, positionGeometry, positionWorld, pow, sin, smoothstep, step, time, uv, vec3 } = TSL as any;
type V = any; const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metro de la nave, y vida que le queda a Doña Hambre (de 0 a 8). */
const uN = shared(0), uVida = shared(8), /** cuánto se apaga la cámara para que se recorte Doña Hambre */ uDuelo = shared(0), /** cuánto aprieta el fuego en la huida */ uFuego = shared(0);

export const sitio: Sitio = {
  cielo: 0, sin: ['vistas', 'mega', 'siembra'],
  piezas: ['coral_arch', 'coral_fan', 'container', 'crane_hook', 'column', 'ruin_head', 'glowplant_a', 'hang_roots', 'asteroid_a', 'asteroid_c', 'furnace', 'gear', 'tower_a', 'billboard', 'dish', 'boulder_a', 'monolith_a', 'shard_a', 'hull_wreck', 'pipes'],
  look: { ring: '', weather: 'ash', sun: [0.97, 0.17, -0.14], sunCol: 0xff7a50, sunI: 6, skyGain: 0.6, envGain: 0.34, fog: 0x3c1010, fogSun: 0xff5a20, zenith: 0x1c060a, fogD: 0.0009,
    acts: [{ at: 0, sky: 0.08 }, { at: 0.9, sky: 0.08, sunI: 8, fog: 0x4c140e }, { at: 0.955, sky: 0.7, sunCol: 0xffc890, sunI: 13, fog: 0xc09080, fogSun: 0xffd09a, zenith: 0x3a62a8, fogD: 0.0003 }, { at: 1, sky: 0.8, sunCol: 0xffd8a8, sunI: 15, fog: 0xc8a498, fogSun: 0xffd8a8, zenith: 0x3f74bc, fogD: 0.0003 }] } as Sitio['look'],
};

const aire = (c: V, k: number): V => mix(c, vec3(0.045, 0.006, 0.014), exp(length(positionWorld.sub(cameraPosition)).mul(-k)).oneMinus().mul(0.9)), late = (): V => pow(fract(uBeat).oneMinus(), 3);

const monta: Propio = (t, q) => {
  const { lv } = t, cu = t.env.cu, r = mulberry(1138), en = (a: number, b: number) => a + r() * (b - a), o = new Float64Array(12), H = CORAZON.huida, propias: { dispose(): void }[] = [], tramos: { m: THREE.Object3D; a: number; b: number }[] = [];
  /** Marco de la pista en `s`: posición a `x`, `y` de la calzada sin enrollar, y sus ejes. */
  const eje = (s: number, y = RADIO) => { cu.at(s, 0, y, o as any, true); return { p: v3(o[0], o[1], o[2]), R: v3(o[3], o[4], o[5]), U: v3(o[6], o[7], o[8]), F: v3(o[9], o[10], o[11]) }; };
  const piel = (n: string, f: (m: THREE.MeshBasicNodeMaterial) => void) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = n; m.fog = false; f(m); propias.push(m); return m; };
  const pon = (g: THREE.BufferGeometry, m: THREE.Material, n: string, a = -1e9, b = 1e9) => { propias.push(g); const k = new THREE.Mesh(g, m); k.name = n; k.matrixAutoUpdate = false; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; t.root.add(k); tramos.push({ m: k, a, b }); return k; };
  /** Superficie barrida a lo largo de la pista: `f(u, a)` da el radio. En `uv`, ángulo de 0 a 1 y metro. */
  const barre = (a: number, b: number, NS: number, NA: number, f: (s: number, an: number) => number, y = RADIO) => { const p: number[] = [], w: number[] = [], ix: number[] = []; for (let i = 0; i <= NS; i++) { const s = a + ((b - a) * i) / NS, e = eje(s, y); for (let j = 0; j <= NA; j++) { const an = (j / NA) * TAU, k = f(s, an), c = e.p.clone().addScaledVector(e.R, Math.cos(an) * k).addScaledVector(e.U, Math.sin(an) * k); p.push(c.x, c.y, c.z); w.push(j / NA, s); if (i && j) { const z = i * (NA + 1) + j; ix.push(z - NA - 2, z - NA - 1, z, z - NA - 2, z, z - 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };

  // --- la cámara: costillas gigantes, carne oscura y venas por las que corre el latido hacia el corazón
  const A = lv.tubos![0]!.s1 - 210, Z = CORAZON.cierra + 200, zc = CORAZON.cierra + 30, sc = CORAZON.cierra - 170;
  const ancho = (s: number) => 46 + 270 * sm(A, A + 420, s) * sm(zc, zc - 90, s) + 130 * sm(sc - 900, sc - 200, s) * sm(zc, zc - 90, s);
  const carne = piel('carne', (m) => { const w = uv(), P: V = positionWorld.mul(0.017), n1: V = mx_noise_float(P), n2: V = mx_noise_float(P.mul(3.3).add(n1)), vena: V = smoothstep(0.13, 0, abs(n1.add(n2.mul(0.35)))), cost: V = smoothstep(0.32, 0.5, abs(fract(w.y.div(150)).sub(0.5))), corre: V = pow(fract(uBeat.mul(0.5).sub(w.y.div(700))), 6);
    m.colorNode = aire(mix(vec3(0.05, 0.012, 0.012), vec3(0.2, 0.15, 0.115), cost).mul(n2.mul(0.6).add(0.9)).add(vec3(1.1, 0.13, 0.03).mul(vena.mul(vena)).mul(cost.oneMinus()).mul(corre.mul(2.2).add(0.16))).mul(mix(vec3(1), vec3(0.36, 0.24, 0.3), uDuelo)), 0.0016); });
  pon(barre(A, Z, 210, 56, (s, an) => { const k = ancho(s), c = Math.abs(((s / 150) % 1) - 0.5) * 2; return k * (1 - 0.13 * sm(0.68, 0.95, c) * sm(60, 150, k)) + fbm(Math.cos(an) * 2.2, Math.sin(an) * 2.2, s * 0.006, 4) * k * 0.2; }), carne, 'cámara', A - 1500, Z + 60);
  // el mar de sangre encendida, muy abajo: dice a qué altura se corre
  // --- el corazón: ocho lóbulos con aurículas; se encoge a compás y se abre delante de la nave
  const C = eje(sc, 30), Rc = 235;
  { const g = new THREE.SphereGeometry(1, 128, 88), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), lob = 1 + 0.2 * Math.max(0, y) * Math.cos(Math.atan2(z, x) * 3 + 0.6) + fbm(x * 1.7 + 4, y * 1.7, z * 1.7, 4) * 0.3, surco = 1 - 0.16 * Math.exp(-(((x * 0.8 + y * 0.35 - 0.05) / 0.09) ** 2)), k = lob * surco, v = v3().addScaledVector(C.R, x * k * Rc * (1 - 0.22 * Math.max(0, -y))).addScaledVector(C.U, y * k * Rc * 1.22).addScaledVector(C.F, z * k * Rc * 0.62); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
    const m = piel('corazón', (m) => { const b: V = late(), G: V = positionGeometry, n1: V = mx_noise_float(G.mul(0.021)), n2: V = mx_noise_float(G.mul(0.07).add(n1)), vena: V = smoothstep(0.11, 0, abs(n1.add(n2.mul(0.3)))), mira: V = normalize(cameraPosition.sub(positionWorld)), canto: V = pow(abs(dot(normalize(normalGeometry), mira)).oneMinus(), 2.2), herida: V = float(1).sub(uVida.div(8)), grieta: V = smoothstep(herida.mul(0.16).add(0.001), 0, abs(n2)).mul(smoothstep(0, 0.2, herida));
      m.positionNode = G.mul(b.mul(0.055).add(1)); const eR = vec3(...C.R.toArray()), eU = vec3(...C.U.toArray()), alto = RADIO - 30, d: V = length(vec3(dot(G, eR), dot(G, eU).sub(alto), 0)), radio: V = smoothstep(sc - 620, sc - 330, uN).mul(34), borde: V = smoothstep(radio.add(26), radio, d).mul(step(1, radio));
      m.colorNode = aire(vec3(0.62, 0.05, 0.035).mul(n2.mul(0.7).add(0.85)).mul(b.mul(0.7).add(0.8)).add(vec3(2.4, 0.42, 0.1).mul(vena).mul(b.mul(2).add(0.5))).add(vec3(2.4, 0.6, 0.2).mul(canto).mul(b.mul(0.8).add(0.35))).add(vec3(4, 1.8, 0.7).mul(grieta)).add(vec3(5, 1.7, 0.4).mul(borde)) , 0.00011);
      m.opacityNode = step(radio, d); m.alphaTest = 0.5; });
    const k = pon(g, m, 'corazón', A - 1500, Z + 60); k.matrix.setPosition(C.p); }
  // --- las arterias: ocho, una por trozo de vida; el latido corre por ellas y, cortadas, se apagan y se descuelgan
  { const L: THREE.BufferGeometry[] = [], AR = [35, 62, 88, 118, 146, 8, 172, 202]; AR.forEach((gr, n) => { const P: THREE.Vector3[] = []; for (let i = 0; i <= 26; i++) { const s = A + 330 + ((sc - A - 330) * i) / 26, e = eje(s), u = i / 26, a = ((gr + Math.sin(u * 7 + n) * 6) * Math.PI) / 180, k = (ancho(s) * 0.93 - 14) * (1 - u ** 5) + 150 * u ** 5; P.push(e.p.addScaledVector(e.R, Math.cos(a) * k).addScaledVector(e.U, Math.sin(a) * k)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 150, 9 + (n % 3) * 3, 9, false), N = g.attributes.position!.count; g.setAttribute('aN', new THREE.Float32BufferAttribute(new Float32Array(N).fill(n), 1)); L.push(g); });
    const g = mergeGeometries(L)!; for (const k of L) k.dispose();
    pon(g, piel('arteria', (m) => { const n: V = attribute('aN', 'float'), viva: V = smoothstep(n.sub(0.1), n.add(0.9), uVida), u: V = uv().x, pul: V = pow(fract(uBeat.mul(0.5).sub(u.mul(4)).add(n.mul(0.13))), 5), z: V = mx_noise_float(positionWorld.mul(0.05)), luz: V = normalGeometry.y.mul(0.35).add(0.65);
      m.positionNode = positionGeometry.sub(vec3(0, 1, 0).mul(viva.oneMinus().mul(sin(u.mul(3.14159)).mul(55)))); m.colorNode = aire(mix(vec3(0.05, 0.035, 0.035), vec3(0.34, 0.03, 0.025), viva).mul(z.mul(0.5).add(0.9)).mul(luz).add(vec3(2.6, 0.42, 0.1).mul(pul).mul(viva)), 0.0011); }), 'arterias', A - 1500, Z + 60); }

  // --- la huida: el fuego adelanta por la pared, y un recuerdo de cada mundo con su aro de color
  const h0 = CORAZON.cierra + 100, h1 = lv.tubos![1]!.s1;
  pon(barre(h0, h1 - 190, 220, 40, () => RADIO + 9), (() => { const m = piel('llamas', (m) => { const w = uv(), an: V = w.x.mul(TAU), z: V = w.y.mul(0.02).sub(time.mul(3.4)), n: V = mx_noise_float(vec3(TSL.cos(an).mul(2.6), TSL.sin(an).mul(2.6), z)), n2: V = mx_noise_float(vec3(TSL.cos(an).mul(7), TSL.sin(an).mul(7), z.mul(2.3))), f: V = smoothstep(0.05, 0.75, n.add(n2.mul(0.45)).add(0.12)), cerca: V = smoothstep(20, 90, w.y.sub(uN)); const d: V = w.y.sub(uN), orla: V = smoothstep(-6, 14, d).mul(smoothstep(190, 40, d)).mul(uFuego); m.colorNode = mix(vec3(0.9, 0.1, 0.01), vec3(2.2, 0.85, 0.18), f).mul(uFuego.mul(1.6).add(0.7)); m.opacityNode = f.mul(0.85).mul(cerca.mul(uFuego.mul(0.5).add(0.5))).add(f.mul(0.8).add(0.3).mul(orla).mul(1.3)); }); m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; return m; })(), 'llamas', h0 - 500, h1);
  const COL: Record<string, number> = { arrecife: 0xff4a90, astillero: 0x60b0ff, montana: 0xffd890, selva: 0x38ff40, asteroides: 0xc0a080, forja: 0xff6a18, ciudad: 0xff30b0, luna: 0xb8c4d8, horizonte: 0x9050ff, descenso: 0xa060ff, marejada: 0x2080ff, convoy: 0xffa030 };
  const PIE: Record<string, [string, number][]> = { arrecife: [['coral_arch', 30], ['coral_fan', 19]], astillero: [['container', 14], ['crane_hook', 13]], montana: [['column', 22], ['ruin_head', 14]], selva: [['hang_roots', 15], ['glowplant_a', 13]], asteroides: [['asteroid_a', 14], ['asteroid_c', 11]], forja: [['gear', 16], ['furnace', 14]], ciudad: [['tower_a', 24], ['billboard', 14]], luna: [['dish', 14], ['boulder_a', 11]], horizonte: [['monolith_a', 20], ['shard_a', 15]], descenso: [['pipes', 14], ['column', 20]], marejada: [['hull_wreck', 24], ['coral_fan', 11]], convoy: [['container', 16], ['container', 13]] };
  const suelo = t.surface(), aros: THREE.BufferGeometry[] = [], caja = new THREE.Box3(), M = new THREE.Matrix4(), QQ = new THREE.Quaternion();
  const pieza = (n: string, largo: number, m: THREE.Matrix4): THREE.BufferGeometry[] => { const p = t.env.assets.get(n) as any; if (!p) return []; const L = p.lod[1].filter((l: any) => l.slot === 'kit').map(({ geo }: any) => { const g: THREE.BufferGeometry = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aSlot'].includes(k)) g.deleteAttribute(k); const c = g.attributes.position!.count, B = new Float32Array(c * 4); for (let i = 0; i < c; i++) B.set([1, 1, 1, 0], i * 4); g.setAttribute('aMore', new THREE.BufferAttribute(B, 4)); return g; }) as THREE.BufferGeometry[]; caja.makeEmpty(); for (const g of L) { g.computeBoundingBox(); caja.union(g.boundingBox!); } const d = caja.getSize(v3()), c = caja.getCenter(v3()), k = largo / Math.max(d.x, d.y, d.z); for (const g of L) g.translate(-c.x, -c.y, -c.z).scale(k, k, k).applyMatrix4(m); return L; };
  // los recuerdos llevan el material de siempre y, además, la luz de su mundo: dentro no llega el sol
  const vivo: any = suelo.clone(); for (const k of Object.keys(suelo)) if (k.endsWith('Node')) vivo[k] = (suelo as any)[k]; vivo.name = 'recuerdo'; vivo.emissiveNode = (vivo.colorNode ? vec3(vivo.colorNode) : vec3(0.4)).add(0.05).mul(attribute('aC', 'vec3')).mul(1.6).add(attribute('aC', 'vec3').mul(0.45)).mul(late().mul(0.7).add(1)); propias.push(vivo);
  for (const { k, s, l } of H) {
    const L: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) { const [n, e] = PIE[k]![i % 2]!, z = s + (l * (i + 0.6)) / 6, f = eje(z), a = ((28 + ((i * 5) % 6) * 25 + en(-7, 7)) * Math.PI) / 180, R = RADIO + 2 + e * 0.45; f.p.addScaledVector(f.R, Math.cos(a) * R).addScaledVector(f.U, Math.abs(Math.sin(a)) * R); QQ.setFromEuler(new THREE.Euler(en(-3, 3), en(-3, 3), en(-3, 3))); L.push(...pieza(n, e * 1.7, M.compose(f.p, QQ, v3(1, 1, 1)).clone())); }
    if (L.length) { const g = mergeGeometries(L); if (g) { const w = new THREE.Color(COL[k]!), n = g.attributes.position!.count, B = new Float32Array(n * 3); for (let i = 0; i < n; i++) B.set([w.r, w.g, w.b], i * 3); g.setAttribute('aC', new THREE.BufferAttribute(B, 3)); const m = pon(g, vivo, 'recuerdo ' + k, s - 700, s + l + 60); m.receiveShadow = true; } for (const x of L) x.dispose(); }
    const f = eje(s), c = new THREE.Color(COL[k]!), g = new THREE.TorusGeometry(RADIO + 1.7, 0.42, 6, 56).applyMatrix4(M.makeBasis(f.R, f.U, f.F.clone().negate()).setPosition(f.p)), N = g.attributes.position!.count, B = new Float32Array(N * 3); for (let i = 0; i < N; i++) B.set([c.r, c.g, c.b], i * 3); g.setAttribute('aC', new THREE.BufferAttribute(B, 3)); aros.push(g); }
  { const g = mergeGeometries(aros)!; for (const k of aros) k.dispose(); pon(g, piel('aros', (m) => { m.colorNode = attribute('aC', 'vec3').mul(late().mul(3).add(2.4)); }), 'aros', h0 - 600, h1 + 40); }

  // --- lo que se viene abajo: placas de la pared contraria a la ruta, que se sueltan un segundo antes de llegar y caen hacia fuera
  { const LIBRE: Record<string, [number, number]> = { arrecife: [205, 45], montana: [212, 45], selva: [215, 45], forja: [150, 45], luna: [180, 70], descenso: [205, 45], marejada: [195, 60], convoy: [92, 18] }, L: THREE.BufferGeometry[] = [];
    for (const { k, s, l } of H) for (let i = 0; i < 6; i++) { const z = s + (l * (i + 0.5)) / 6, f = eje(z), [c, w] = LIBRE[k]!, a = ((c + (((i * 5) % 6) / 2.5 - 1) * w) * Math.PI) / 180, D = f.R.clone().multiplyScalar(Math.sin(a)).addScaledVector(f.U, -Math.cos(a)), T = v3().crossVectors(D, f.F), g = new THREE.BoxGeometry(en(9, 15), 0.9, en(17, 25)), P = g.attributes.position!, N = P.count, E = new Float32Array(N * 3), S = new Float32Array(N * 2); for (let j = 0; j < N; j++) { E.set([D.x, D.y, D.z], j * 3); S.set([z, P.getZ(j)], j * 2); } g.setAttribute('aD', new THREE.BufferAttribute(E, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 2)); L.push(g.applyMatrix4(M.makeBasis(T, D, f.F.clone().negate()).setPosition(f.p.clone().addScaledVector(D, RADIO + 1)))); }
    const g = mergeGeometries(L)!; for (const k of L) k.dispose(); pon(g, piel('sueltas', (m) => { const S: V = attribute('aS', 'vec2'), k: V = max(uN.add(85).sub(S.x).div(60), 0), w: V = uv(), canto: V = smoothstep(0.38, 0.5, max(abs(w.x.sub(0.5)), abs(w.y.sub(0.5)))); m.positionNode = positionGeometry.add(attribute('aD', 'vec3').mul(k.mul(k).mul(26).add(S.y.mul(k).mul(0.9)))); m.colorNode = aire(vec3(0.035, 0.026, 0.028).add(vec3(3.2, 0.7, 0.12).mul(canto).mul(smoothstep(0, 0.25, k).mul(0.9).add(0.1))), 0.0016); }), 'sueltas', h0 - 500, h1 + 40); }

  // --- la boca por fuera y el mar de nubes: por primera vez, aire
  const B0 = CORAZON.boca, sal = eje(B0).p, fin = eje(lv.length, 0), nub = piel('nubes', (m) => { const P: V = positionWorld.mul(0.0035), n: V = mx_noise_float(vec3(P.x, P.z, time.mul(0.02))).add(mx_noise_float(vec3(P.x.mul(3.1), P.z.mul(3.1), time.mul(0.04))).mul(0.45)), d: V = positionWorld.sub(cameraPosition), l: V = length(d), s: V = max(dot(normalize(d), uSun), 0), base: V = mix(vec3(0.3, 0.26, 0.42), vec3(1.25, 0.82, 0.62), smoothstep(-0.5, 0.7, n)); m.colorNode = mix(base, mix(uFogCol, uFogSun, pow(s, 4)), exp(l.mul(-0.0004)).oneMinus().mul(0.95)).add(uFogSun.mul(pow(s, 24)).mul(0.6)).add(vec3(1.5, 0.75, 0.35).mul(smoothstep(130, 0, abs(length(positionWorld.xz.sub(TSL.vec2(sal.x, sal.z))).sub(uN.sub(B0 + 60).mul(5))))).mul(step(B0 + 60, uN)).mul(smoothstep(B0 + 760, B0 + 200, uN))); });
  { const g = new THREE.PlaneGeometry(9000, 9000, 1, 1).rotateX(-Math.PI / 2).translate(fin.p.x + 3700, fin.p.y - 95, fin.p.z); pon(g, nub, 'nubes', B0 - 900, 1e9); }
  { const L: THREE.BufferGeometry[] = [], f = eje(B0 + 6, RADIO); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, g = new THREE.ConeGeometry(5.5, 30, 5).rotateX(Math.PI / 2 + 0.25).translate(0, 50, 12).applyMatrix4(new THREE.Matrix4().makeRotationZ(a)); L.push(g.toNonIndexed()); g.dispose(); } L.push(new THREE.TorusGeometry(58, 11, 8, 44).toNonIndexed()); const g = mergeGeometries(L)!; for (const k of L) k.dispose(); g.applyMatrix4(M.makeBasis(f.R, f.U, f.F.clone().negate()).setPosition(f.p)); g.computeVertexNormals(); pon(g, piel('boca', (m) => { m.colorNode = vec3(0.05, 0.03, 0.03).add(uFogSun.mul(max(dot(normalize(normalGeometry), uSun), 0)).mul(0.7)); }), 'boca', B0 - 700, B0 + 200); }

  let puesto = false, v = 8, antes = 0; const dentro = new Set(tramos.map((k) => k.m));
  return {
    mueve: (s, seg) => {
      void seg; if (!puesto) { puesto = true; for (const m of dentro) m.layers.mask = 1; } // el tubo apaga todo lo de fuera al montarse; esto se tiene que ver
      uN.value = s; uDuelo.value = lv.duelo ? sm(lv.duelo.s0 - 260, lv.duelo.s0 - 60, s) * sm(sc - 200, sc - 420, s) : 0; uFuego.value = s < h0 ? 0 : (0.3 + 0.7 * sm(h0, h1 - 400, s)) * sm(h1 - 60, h1 - 260, s); uHorno.value = 1.5 - 1.25 * uDuelo.value - 0.75 * sm(h0 - 60, h0 + 80, s); const st = q.estado(); if (st && lv.duelo) { const k = s < lv.duelo.s0 ? 8 : vida(lv, st); v += (k - v) * 0.08; uVida.value = v; }
      const pasa = (m: number) => antes < m && s >= m && s - antes < 40, estalla = (m: number, a: number, k: number, tipo: 'bola' | 'gasolina' | 'hongo') => { const e = eje(m), p = e.p.addScaledVector(e.R, Math.cos(a) * 19).addScaledVector(e.U, Math.sin(a) * 19); q.blasts.add(tipo, p, e.F.multiplyScalar(26), k, 1.5); return p; };
      if (pasa(A + 60)) q.suena('bramido', 0, 60);
      if (pasa(sc - 330)) { q.suena('bramido', 0, 20); q.tiembla(0.6); }
      if (pasa(sc - 60)) { q.suena('boom', 0, 10); q.tiembla(1.4); q.empuja(5); for (const a of [0.5, 1.6, 2.7]) q.polvo.shock(estalla(sc + 90, a, 24, 'bola'), 2); }
      if (pasa(CORAZON.cierra + 10)) { q.suena('crujido', 0, 20); q.tiembla(0.7); }
      H.forEach((h, i) => { if (pasa(h.s - 60)) { const d = i % 2 ? 1 : -1; estalla(h.s + 95, Math.PI / 2 - d * 0.9, 12, i % 3 ? 'gasolina' : 'bola'); q.suena(i % 3 ? 'crujido' : 'boom', d * 0.6, 60); q.tiembla(0.35); } });
      if (pasa(B0 + 30)) { q.suena('boom', 0, 25); q.empuja(6); q.tiembla(1.2); } antes = s;
      for (const k of tramos) k.m.visible = s > k.a && s < k.b;
    },
    tira: () => { for (const g of propias) g.dispose(); uHorno.value = 1.5; },
  };
};
export default monta;
void step;
