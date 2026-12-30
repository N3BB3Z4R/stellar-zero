// La catapulta (w13l3): de noche y con el amanecer detrás. La línea del sol corre por el suelo, alcanza la pista y la adelanta; los anillos de la catapulta laten hacia la boca; en el disparo el suelo se cambia, fuera de cuadro, por la luna entera, que se queda atrás; en órbita, el caudillo tapa el sol.
// Todo sale del metro de la nave y del reloj: igual al reaparecer y en la repetición. La foto de la luna la hace tools/tex/luna.py.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import { CATA as C } from '../levels/nuevos/w13l3.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { mulberry } from '../render/geo.ts';
import { luna, suelo } from '../render/mundos/luna.ts';
import { shared } from '../render/shared.ts';
import { lookOf } from '../render/worlds.ts';
type V = any; type Pieza = Part & { tile?: number; panel?: number };
const { Fn, abs, attribute, cross, dot, exp, float, fract, length, max, mix, mx_noise_float, normalize, normalGeometry, positionGeometry, positionWorld, pow, sin, smoothstep, texture, uv, varying, vec2, vec3 } = TSL as any;
const TAU = Math.PI * 2, sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Valor entre claves [metro, valor], con suavizado. */
const tabla = (T: number[][], s: number) => { let i = 0; while (i < T.length - 2 && T[i + 1]![0]! <= s) i++; const a = T[i]!, b = T[i + 1]!; return a[1]! + (b[1]! - a[1]!) * sm(a[0]!, b[0]!, s); };

/** Línea del amanecer (metros sobre el eje del sol), metro de la nave, reloj, centro y radio de la luna, eclipse y golpe del disparo. */
const uFrente = shared(0), uS = shared(0), uT = shared(0), uLunaC = shared(new THREE.Vector3(0, -1, 0)), uLunaR = shared(0.9), /** hacia el centro de la pantalla, y cuánto se encoge por ahí: la perspectiva estira lo que está al borde */ uLunaE = shared(new THREE.Vector3(1, 0, 0)), uLunaK = shared(0), uSitio = shared(new THREE.Vector3(0, 1, 0)), uEcl = shared(0), uTiro = shared(0);

const fija = <Q extends THREE.Object3D>(o: Q, n: string, orden = 0): Q => { o.name = n; o.userData.queda = true; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = orden; return o; };

const monta: Propio = (t: Taller, q) => {
  const { env, lv, look } = t, cu = env.cu, o = new Float64Array(12), sol = new THREE.Vector3(...look.sun).normalize(), A = v3(-sol.x, 0, -sol.z).normalize(), r = mulberry(46), tira: { dispose(): void }[] = [];
  /** Marco entero de la pista, con su cuesta y su peralte: x a la derecha, y arriba, -z adelante. */
  const pie = (s: number, x = 0, y = 0) => { cu.at(s, x, t.hy(s) + y, o, true); return new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); };
  const P = (L: Pieza[], g: THREE.BufferGeometry, slot: string, tint = 0xffffff, tile = 10, panel = 0) => { L.push({ slot, g: prep(g, r()), tint, tile, panel }); };

  // el suelo de la luna, solo hasta la rampa: lo de después está en órbita
  const G = new THREE.Group(); G.userData.queda = true; G.name = 'luna-de-cerca'; t.root.add(G);
  const cerca = Object.create(t, { lv: { value: { ...lv, length: C.rampa - 380 } }, root: { value: G } }) as Taller, mueveLuna = luna(cerca) as (s: number, seg: number, cam: THREE.Vector3) => void, S = suelo!;
  const cielo = G.getObjectByName('tierra')!.parent!; t.root.add(cielo); // la Tierra, el sol y las estrellas siguen ahí arriba
  { // de noche salvo donde ya ha llegado la línea; las cumbres se encienden antes
    const luz = (alto: number): V[] => { const p: V = positionWorld, d: V = uFrente.sub(dot(p.xz, vec2(A.x, A.z))).add(p.y.sub(S.y0).mul(alto)).add(mx_noise_float(p.xz.mul(0.011)).mul(34)).toVar(); return [smoothstep(-14, 26, d), exp(abs(d.sub(16)).mul(-0.022)).mul(smoothstep(-60, 0, d))]; };
    const vistos = new Set<THREE.Material>(); G.traverse((m: any) => { const a = m.material as any, ge = m.geometry; if (a?.name === 'suelo-lunar' && !ge.attributes.uv) ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ge.attributes.position.count * 2), 2)); /* sin uv, three avisa en la consola */ if (!a?.colorNode || vistos.has(a) || !['suelo-lunar', 'sierra-lunar', 'piedra-lunar'].includes(a.name)) return; vistos.add(a); const c = a.colorNode, e = a.emissiveNode, [k, f] = luz(a.name === 'sierra-lunar' ? 5 : 2.4) as [V, V]; a.colorNode = c.mul(k); a.emissiveNode = e.mul(mix(float(3.4), float(1), k)).add(vec3(1, 0.3, 0.07).mul(f).mul(a.name === 'sierra-lunar' ? 0.25 : 0.5)); });
  }
  // el velo de polvo que levanta el sol al llegar: una cortina baja que va con la línea
  const velo = fija(new THREE.Mesh(new THREE.PlaneGeometry(5200, 1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), 'velo-del-sol', 4); G.add(velo); velo.rotation.y = Math.atan2(-A.x, -A.z); velo.scale.y = 110;
  { const m = velo.material as any, u: V = uv(), x: V = u.x.mul(5200), n: V = mx_noise_float(vec2(x.mul(0.012), u.y.mul(2.2).sub(uT.mul(0.12)))).mul(0.5).add(0.6), rayo: V = pow(mx_noise_float(vec2(x.mul(0.05), uT.mul(0.1))).mul(0.5).add(0.5), 2.5); m.fog = false; m.colorNode = vec3(1, 0.42, 0.13).mul(pow(u.y.oneMinus(), 3.2)).mul(n.add(rayo.mul(1.3))).mul(0.55).mul(smoothstep(0, 0.06, u.x)).mul(smoothstep(1, 0.94, u.x)).mul(smoothstep(30, 90, abs(x.sub(2600)))); }

  // pilares que dan sombra: escudos de calor con el canto al rojo
  for (let s = 410, i = 0; s < 925; s += 46, i++) for (const d of [-1, 1]) { if ((i + (d > 0 ? 1 : 0)) % 2) continue; const M = t.marco(s, d * (30 + r() * 8)), h = 46 + r() * 46, L: Pieza[] = []; P(L, box(4, h + 30, 17, v3(0, h / 2 - 15, 0)), 'metal_painted', 0xd8d4cc, 14, 9); P(L, box(6, 3, 19, v3(0, h, 0)), 'steel'); for (const z of [-8.8, 8.8]) P(L, box(5, h + 30, 1.4, v3(0, h / 2 - 15, z)), 'steel'); P(L, beam(v3(d * 2, h * 0.7, 0), v3(d * 24, -26, 0), 3), 'steel'); P(L, box(0.5, h * 0.8, 0.7, v3(-d * 2.4, h * 0.45, 7)), 'glow2'); t.gigante(L, M, { poda: false, con: 1 + (i >> 2) }); }

  // sobre las medias cañas, grúas de pórtico: dan la medida del sitio y el sol les pega arriba
  for (let s = 1050, i = 0; s < 1710; s += 158, i++) { const M = t.marco(s), L: Pieza[] = [], w = 46, h = 62 + (i % 3) * 13; for (const d of [-1, 1]) { P(L, box(7, h + 70, 9, v3(d * w, h / 2 - 35, 0)), 'metal_painted', 0xd8d2c4, 12, 7); for (let y = 6; y < h; y += 15) P(L, beam(v3(d * w, y, 5), v3(d * (w + 13), y - 13, 5), 2), 'steel'); P(L, box(0.8, h * 0.7, 1.2, v3(d * (w - 3.8), h * 0.5, 5)), i % 2 ? 'glow' : 'glow2'); }
    P(L, box(w * 2 + 34, 9, 12, v3(0, h, 0)), 'metal_plate', 0xb9b4a8, 11, 6); for (let x = -44; x < 44; x += 11) P(L, beam(v3(x, h + 4, 5), v3(x + 11, h + 15, 5), 1.6), 'steel'); P(L, box(w * 2, 2, 2, v3(0, h + 15.5, 5)), 'steel'); P(L, box(15, 9, 17, v3((i % 2 ? 1 : -1) * 18, h - 8, 0)), 'metal_painted', 0xc8661e, 7, 4); P(L, box(9, 0.8, 0.8, v3((i % 2 ? 1 : -1) * 18, h - 11, 9)), 'glow2'); t.gigante(L, M, { poda: false, con: 140 + (i >> 1) }); }

  // ------------------------------------------------ la catapulta
  const baja = (M: THREE.Matrix4, p: THREE.Vector3) => { const w = p.clone().applyMatrix4(M); w.y = S.y(w.x, w.z) - 6; return w.applyMatrix4(M.clone().invert()); };
  const anillos: { M: THREE.Matrix4; s: number; R: number }[] = [];
  for (let s = C.railes + 20, k = 0; s <= C.boca + 2; s += 80, k++) { const fin = s > C.boca - 70, R = fin ? 44 : 27, M = pie(s, 0, fin ? 8 : 6), L: Pieza[] = [], n = 16, at = (i: number, e: number, z = 0) => v3(Math.cos((i / n) * TAU) * e, Math.sin((i / n) * TAU) * e, z); anillos.push({ M, s, R });
    for (let i = 0; i < n; i++) { P(L, beam(at(i, R + 4), at(i + 1, R + 4), 6, 9), 'metal_painted', 0xe2ddd2, 12, 8); if (i % 2 === 0) { P(L, beam(at(i, R + 1.5, -5.6), at(i, R + 11, -5.6), 5, 3), 'brass', 0xe0a860); P(L, beam(at(i, R + 1.5, 5.6), at(i, R + 11, 5.6), 5, 3), 'brass', 0xe0a860); } }
    for (const d of [-1, 1]) { const a = v3(d * (R + 5), -R * 0.25, 0), b = baja(M, v3(d * (R + 26), -30, 0)); P(L, beam(a, b, 6), 'metal_painted', 0xc8c6c0, 12, 8); P(L, beam(v3(d * R * 0.75, -R * 0.8, 0), a.clone().lerp(b, 0.7), 3), 'steel'); if (a.distanceTo(b) > 90) for (let j = 1; j < 6; j++) { const e = a.clone().lerp(b, j / 6); P(L, box(13, 2.4, 13, e), 'steel'); P(L, box(3, 1.4, 14, e.clone().add(v3(0, 2, 0))), 'glow2'); } }
    t.gigante(L, M, { poda: false, con: 20 + (k >> 2) }); }
  { // los dos raíles y sus travesaños, de la recámara a la boca
    for (let s = C.railes; s < C.boca; s += 20) { const M = pie(s + 10), L: Pieza[] = []; for (const d of [-1, 1]) { P(L, box(2.6, 4.4, 20.6, v3(d * 15.5, -1.5, 0)), 'metal_plate', 0xb8b8bc, 8, 5); P(L, box(0.5, 0.5, 20.6, v3(d * 14, 0.9, 0)), 'glow'); } P(L, box(31, 1.6, 2, v3(0, -5, 0)), 'steel'); P(L, beam(v3(-15, -4, -9), v3(15, -4, 9), 1.4), 'steel'); t.gigante(L, M, { poda: false, con: 40 + Math.floor((s - C.railes) / 260) }); }
  }
  { // luz de los anillos: una ola que corre hacia la boca y un fogonazo al pasar la nave
    const g = new THREE.TorusGeometry(1, 0.026, 6, 64), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), I = new THREE.InstancedMesh(g, m, anillos.length * 2), a = new Float32Array(anillos.length * 2); anillos.forEach((c, i) => { for (const j of [0, 1]) { I.setMatrixAt(i * 2 + j, c.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, j ? 4.6 : -4.6)).scale(v3(c.R, c.R, c.R))); a[i * 2 + j] = c.s; } }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 1));
    const s: V = varying(attribute('aS', 'float')), ola: V = pow(fract(s.sub(uT.mul(520)).div(640).negate()).oneMinus(), 5), pasa: V = exp(abs(s.sub(uS).sub(30)).mul(-0.012)); m.fog = false; m.colorNode = mix(vec3(0.16, 0.5, 1), vec3(1, 0.62, 0.22), pasa).mul(ola.mul(3.4).add(0.55).add(pasa.mul(2.4)).add(uTiro.mul(5))); t.root.add(fija(I, 'bobinas', 5)); tira.push(I);
  }
  { // la recámara: una nave enorme de costillas con la boca abierta; dentro, solo las luces de aviso
    for (let s = C.recamara + 20, k = 0; s < C.railes - 10; s += 20, k++) { const M = t.marco(s), L: Pieza[] = [], w = 27, h = 25; for (const d of [-1, 1]) { P(L, box(3.4, h + 26, 4, v3(d * w, h / 2 - 13, 0)), 'steel'); P(L, beam(v3(d * w, h - 1, 0), v3(d * 13, h + 6, 0), 3.4), 'steel'); P(L, box(1.6, h + 26, 16.4, v3(d * (w + 2.4), h / 2 - 13, -10)), 'metal_plate', k % 3 ? 0x8e9096 : 0xb08a58, 9, 6); P(L, box(0.5, 0.8, 9, v3(d * (w - 1.9), 7, -10)), k % 2 ? 'glow2' : 'glow'); } P(L, box(27, 3, 3.6, v3(0, h + 6, 0)), 'steel'); if (k % 4 !== 2) P(L, box(56, 1.8, 16.4, v3(0, h + 8.6, -10)), 'metal_plate', 0x7c7e84, 9, 6);
      if (k % 5 === 1) { for (const d of [-1, 1]) { P(L, box(34, 62, 30, v3(d * 48, 8, -8)), 'metal_painted', 0xd6d2c8, 14, 9); P(L, box(20, 30, 24, v3(d * 44, 54, -8)), 'metal_plate', 0xa8a6a0, 12, 7); P(L, box(2, 20, 2, v3(d * 60, 48, 6)), 'steel'); for (let j = 0; j < 4; j++) P(L, box(22, 1.2, 0.8, v3(d * 48, -8 + j * 12, 7.4)), j % 2 ? 'glow' : 'glow2'); } P(L, box(66, 12, 22, v3(0, h + 18, -8)), 'metal_painted', 0xc8c4ba, 14, 9); }
      t.gigante(L, M, { poda: false, con: 60 + (k >> 3) }); }
  }

  // ------------------------------------------------ la órbita
  const O = C.cae - 10; { // una viga bajo la pista, con brazos de paneles solares
    let k = 0; for (let s = O; s < lv.length + 260; s += 40, k++) { const M = pie(s + 20, 0, -11), L: Pieza[] = []; for (const [x, y] of [[-5, 4], [5, 4], [0, -4]] as const) P(L, beam(v3(x, y, 20.4), v3(x, y, -20.4), 1.3), 'steel'); for (const z of [-20, 0]) { P(L, beam(v3(-5, 4, z), v3(5, 4, z + 20), 0.8), 'steel'); P(L, beam(v3(5, 4, z), v3(0, -4, z + 20), 0.8), 'steel'); P(L, beam(v3(-5, 4, z + 20), v3(0, -4, z), 0.8), 'steel'); } if (k % 3 === 0) P(L, box(9, 7, 13, v3(0, -3, 0)), 'metal_painted', 0xe8e2d0, 7, 4);
      if (k % 8 === 5) for (const d of [-1, 1]) { const H = 46 + r() * 30, X = d * (46 + r() * 18); P(L, beam(v3(0, -2, 0), v3(X, -6, 0), 2.4), 'steel'); P(L, beam(v3(X, -8, 0), v3(X, H, 0), 2.6), 'metal_painted', 0xe8e2d0, 7, 4); for (let j = 0; j < 4; j++) for (const e of [-1, 1]) P(L, box(17, H * 0.2, 0.6, v3(X + e * 10.5, H * (0.2 + j * 0.23), 0), new THREE.Euler(0, d * 0.35, 0)), 'metal_painted', 0x24509e, 5, 3); P(L, box(3, 3, 3, v3(X, H + 2, 0)), 'glow2'); }
      if (k % 4 === 1) for (const d of [-1, 1]) { const e = -16 - r() * 8; P(L, beam(v3(0, -2, 0), v3(d * 92, e, 0), 1.8), 'steel'); for (let j = 0; j < 3; j++) { const g = box(19, 0.7, 34, v3(0, 0, 0)).rotateZ(d * 0.3).translate(d * (36 + j * 21), e * (0.45 + j * 0.24) + 3, 0); P(L, g, 'metal_painted', 0x1c3f8c, 5, 3); P(L, box(0.8, 1.2, 35, v3(d * (46.4 + j * 21), e * (0.45 + j * 0.24) + 1, 0)), 'brass', 0xffd080); } P(L, box(2, 2, 2, v3(d * 93, e, 0)), d > 0 ? 'glow' : 'glow2'); }
      t.gigante(L, M, { poda: false, con: 80 + (k >> 3) }); }
  }
  for (let i = 0; i < 9; i++) { // satélites sueltos, cerca y torcidos
    const s = C.cae + 120 + i * 370, d = i % 2 ? 1 : -1, M = pie(s, d * (70 + r() * 70), 8 + r() * 46).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r(), r() * 3, r()))), L: Pieza[] = [], e = 1 + r() * 1.3; P(L, new THREE.CylinderGeometry(5 * e, 5 * e, 17 * e, 12), 'brass', 0xf0c060, 6, 4); P(L, new THREE.ConeGeometry(7 * e, 6 * e, 14, 1, true).translate(0, 12 * e, 0), 'metal_painted', 0xf2f0ea); for (const z of [-1, 1]) { P(L, beam(v3(0, 0, 0), v3(z * 14 * e, 0, 0), 1), 'steel'); P(L, box(24 * e, 0.6, 9 * e, v3(z * 24 * e, 0, 0)), 'metal_painted', 0x1c3f8c, 5, 3); } P(L, box(1.4, 1.4, 1.4, v3(0, -9.6 * e, 0)), 'glow2'); t.gigante(L, M, { poda: false, con: 110 + (i >> 1) }); }
  { // la estación de la meta: una rueda de 300 m que se cruza por el centro
    const M = pie(lv.length + 40, 0, 6), L: Pieza[] = [], R = 150, n = 40, at = (i: number, e: number, z = 0) => v3(Math.cos((i / n) * TAU) * e, Math.sin((i / n) * TAU) * e, z); for (let i = 0; i < n; i++) { P(L, beam(at(i, R), at(i + 1, R), 20, 26), 'metal_painted', 0xe8e4da, 16, 9); P(L, beam(at(i + 0.2, R - 10.4, 6), at(i + 0.8, R - 10.4, 6), 0.8, 2), i % 3 ? 'glow2' : 'glow'); if (i % 5 === 0) { P(L, beam(at(i, 36), at(i, R - 8), 6), 'steel'); P(L, box(16, 16, 40, at(i, R + 14)), 'metal_plate', 0xa8aab0, 12, 7); } P(L, beam(at(i, 36), at(i + 1, 36), 7, 14), 'metal_plate', 0xb8b8bc, 10, 6); } t.gigante(L, M, { poda: false, con: 130 });
  }

  // ------------------------------------------------ la luna entera: una bola llevada al fondo del cielo, así que nunca tapa la pista
  const tex = new THREE.Texture(); tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8; tex.flipY = false; void fetch(`${import.meta.env.BASE_URL}fx/luna.webp`).then((x) => x.blob()).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none' })).then((i) => { tex.image = i; tex.needsUpdate = true; }); tira.push(tex);
  const bola = fija(new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })), 'luna-entera', -7); cielo.add(bola);
  { const m = bola.material as any; m.fog = false; m.positionNode = normalize(uLunaC.add(positionGeometry.sub(uLunaE.mul(dot(positionGeometry, uLunaE)).mul(uLunaK)).mul(uLunaR))).mul(8300);
    const N: V = varying(normalGeometry), Lm = v3().copy(sol).multiplyScalar(0.62).addScaledVector(v3(0, 1, 0), 0.62).addScaledVector(v3(-A.z, 0, A.x), -0.55).normalize();
    const f: V = Fn(() => {
      const n: V = normalize(N).toVar(), e1: V = vec3(0.21, 0.93, -0.3).toVar(), Y: V = normalize(e1), X: V = normalize(cross(Y, vec3(A.x, 0, A.z))), Z: V = cross(X, Y), l: V = vec3(dot(n, X), dot(n, Y), dot(n, Z)).toVar();
      const w: V = vec2(TSL.atan(l.x, l.z).div(TAU).add(0.5), TSL.asin(l.y.clamp(-1, 1)).div(Math.PI).add(0.5)), c: V = texture(tex, w).toVar(), E: V = normalize(cross(Y, n)), U: V = cross(n, E), nn: V = normalize(n.sub(E.mul(c.x.sub(0.502)).mul(2.6)).sub(U.mul(c.y.sub(0.502)).mul(2.6)));
      const L = vec3(Lm.x, Lm.y, Lm.z), g: V = dot(n, L), luz: V = max(dot(nn, L), 0).mul(smoothstep(-0.04, 0.12, g)), alb: V = pow(c.z, 2.6);
      // el rastro de la catapulta: de donde salimos, una raya de luz con su punto en la boca
      const d: V = n.sub(uSitio), a: V = dot(d, vec3(A.x, 0, A.z)), b: V = length(d.sub(vec3(A.x, 0, A.z).mul(a))), raya: V = exp(b.mul(-520)).mul(smoothstep(-0.075, -0.06, a)).mul(smoothstep(0.004, 0, a)), boca: V = exp(length(d).mul(-150)).mul(sin(uT.mul(6)).mul(0.25).add(1));
      return vec3(1, 0.97, 0.92).mul(alb).mul(luz.mul(1.15)).add(vec3(0.42, 0.62, 1).mul(alb).mul(0.014)).add(vec3(1, 0.62, 0.25).mul(raya.mul(2.4).add(boca.mul(4))));
    })(); m.colorNode = f; }

  // ------------------------------------------------ el eclipse: un disco negro que se pone delante del sol, con su corona
  const ecl = fija(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true })), 'eclipse', -6); ecl.position.copy(sol).multiplyScalar(7500); ecl.lookAt(0, 0, 0); ecl.scale.setScalar(5200); cielo.add(ecl);
  { const m = ecl.material as any, p: V = varying(positionGeometry.xy), sale: V = uEcl, c: V = p.sub(vec2(sale.oneMinus().mul(0.55), sale.oneMinus().mul(0.2))), l: V = length(c), a: V = TSL.atan(c.y, c.x), hebra: V = mx_noise_float(vec2(a.mul(5), uT.mul(0.15))).mul(0.5).add(0.6).add(pow(abs(sin(a.mul(2).add(0.5))), 6).mul(0.7)), cor: V = exp(max(l.sub(0.13), 0).mul(-15).div(hebra)).mul(smoothstep(0.125, 0.135, l)).mul(smoothstep(0.75, 1, sale)); m.fog = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    const negro: V = smoothstep(0.135, 0.13, l).mul(smoothstep(0, 0.12, sale)); m.colorNode = vec3(1, 0.86, 0.66).mul(cor.mul(2.6)).add(vec3(1, 0.5, 0.2).mul(exp(abs(l.sub(0.133)).mul(-170)).mul(2.5)).mul(smoothstep(0.75, 1, sale))).mul(smoothstep(1, 0.6, length(p))); m.opacityNode = max(negro, smoothstep(0.4, 1, sale).mul(smoothstep(1, 0.3, length(p)))); }

  // ------------------------------------------------ lo que se mueve
  const LINEA = [[0, -40], [260, 0], [360, 60], [620, 330], [940, 110], [1290, 260], [1730, 60], [2290, -10], [C.railes, 10], [C.railes + 420, 600], [C.boca, 2600]], b = C.boca, D = C.duelo, F = C.fin;
  const ALTO = [[b, -46], [b + 170, -10], [b + 420, 7], [D + 100, 5], [F, 7], [F + 600, 7]], ANG = [[b, 66], [b + 170, 40], [b + 420, 23], [D + 100, 20], [F, 12], [F + 600, 11]], AZ = [[b, 0], [b + 170, -10], [b + 420, -25], [D + 100, -26], [F, -25], [F + 600, -25]], g = Math.PI / 180, w = v3(); let antes = -1;
  const rumbo = (s: number) => { cu.at(s, 0, 0, o, true); return Math.atan2(o[9]!, -o[11]!); }; uSitio.value.set(0, 1, 0);
  return {
    mueve(s, seg, cam) {
      mueveLuna(s, seg, cam); uS.value = s; uT.value = seg % 3600; G.visible = s < b + 24; bola.visible = !G.visible;
      cu.at(s, 0, t.hy(s), o, true); const x = o[0]! * A.x + o[2]! * A.z; uFrente.value = x + tabla(LINEA, s); const k = tabla(LINEA, s); velo.position.set(o[0]! + A.x * k, S.y0 - 40, o[2]! + A.z * k); velo.visible = s < C.railes + 500;
      uTiro.value = s > b - 60 ? Math.exp(-Math.max(0, s - b) / 130) : 0;
      if (bola.visible) { const el = tabla(ALTO, s) * g, a = tabla(ANG, s) * g; const az = rumbo(s) + tabla(AZ, s) * g; uLunaC.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); uLunaR.value = Math.sin(a); cu.at(s, 0, 0, o, true); w.set(o[9]!, o[10]!, o[11]!).normalize(); const q = w.dot(uLunaC.value); uLunaK.value = 1 - Math.max(0.72, q); w.addScaledVector(uLunaC.value, -q); if (w.lengthSq() > 1e-4) uLunaE.value.copy(w.normalize()); w.copy(uLunaC.value).negate(); w.y += 0.5; uSitio.value.copy(w.normalize()); }
      uEcl.value = (0.72 * sm(C.apaga, C.apaga + 500, s) + 0.28 * sm(C.total - 60, C.total + 160, s)) * (1 - sm(F - 260, F - 40, s));
      if (antes >= 0 && s > antes && s - antes < 60) { for (const c of anillos) if (antes < c.s && s >= c.s) { q.empuja(c.R > 30 ? 0.5 : 0.1); q.suena(c.R > 30 ? 'boom' : 'zap', 0, c.R > 30 ? 6 : 26); if (c.R > 30) { q.tiembla(0.9); q.suena('launch', 0, 4); } } } antes = s;
    },
    tira() { for (const x of tira) x.dispose(); },
  };
};
export default monta;
/** De noche con el sol en la nuca; al salir a la órbita, a pleno sol; con el eclipse, casi nada. */
export const sitio: Sitio = { sin: ['vistas', 'mega'], piezas: [], get look() { const L = C.fin + 440, a = (s: number) => s / L; return { ...lookOf(12, 2), sun: [0.12, 0.13, 0.985] as [number, number, number], sunCol: 0xffd9a0, sunI: 9, envGain: 0.11, acts: [{ at: 0, sunI: 5, sunCol: 0xffb878 }, { at: a(700), sunI: 11 }, { at: a(C.recamara - 60), sunI: 12 }, { at: a(C.recamara + 60), sunI: 3 }, { at: a(C.railes), sunI: 8 }, { at: a(C.boca), sunI: 15, sunCol: 0xfff0d8 }, { at: a(C.apaga), sunI: 17, sunCol: 0xfff6ea }, { at: a(C.apaga + 500), sunI: 9, sunCol: 0xffe2b8 }, { at: a(C.total - 60), sunI: 8, sunCol: 0xffd8a8 }, { at: a(C.total + 160), sunI: 1.8, sunCol: 0x9ab4ff }, { at: a(C.fin - 260), sunI: 3, sunCol: 0xa8bcff }, { at: a(C.fin - 20), sunI: 20, sunCol: 0xfff2dc }, { at: 1, sunI: 20 }] }; } };
