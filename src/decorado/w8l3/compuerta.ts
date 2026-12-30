// El momento de Riada: la presa en arco con sus dos hojas de acero que se cierran, la riada que las golpea, trepa por ellas, se vuelca hacia atrás y se junta por encima, y al otro lado, el valle seco.
// El túnel lo hace la Manga de siempre con el agua parda de aquí; la cabeza no pasa de la compuerta. Todo va por el metro de la nave.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Presta } from '../../render/propio.ts';
import type { Taller } from '../../render/caida.ts';
import { RIADA } from '../../levels/nuevos/w8l3.ts';
import { pasa } from '../../fx/remate.ts';
import { Manga } from '../../render/manga.ts';
import { trastos } from '../../render/riada.ts';
import { lee } from '../../render/dibujo-agua.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../../render/environment.ts';
import { beam, box, prep, v3, type Part } from '../../render/mega.ts';
import { shared } from '../../render/shared.ts';
import { fbm, mulberry } from '../../render/geo.ts';
const { Discard, Fn, abs, attribute, cameraPosition, cross, dot, exp, float, floor, fract, length, max, min, mix, normalize, positionPrevious, positionWorld, pow, reflect, select, sin, smoothstep, varying, vec2, vec3 } = TSL as any;
type V = any; type Pieza = Part & { tile?: number }; type Rio = { at(s: number, l: number, y?: number): THREE.Vector3; marco(s: number, l: number, y?: number): THREE.Matrix4; w(s: number): number };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Radio de la presa, media boca y alto del coronamiento sobre el agua. */
const RADIO = 330, BOCA = 27, CORONA = 72;
/** Metros río abajo de la compuerta a los que está la presa a `l` metros del eje, y lo contrario. */
const vuelta = (l: number) => RADIO - Math.sqrt(Math.max(0, RADIO * RADIO - Math.max(0, Math.abs(l) - BOCA) ** 2));
export const aLado = (ds: number) => BOCA + Math.sqrt(Math.max(0, RADIO * RADIO - Math.max(0, RADIO - ds) ** 2));
/** Reloj, cuánto ha trepado el rebote, cuánto rebosa y metros de la nave a la compuerta. */
const uT = shared(0), uSube = shared(0), uRebosa = shared(0), uFalta = shared(0);

/** Agua cargada de tierra: barro negro en los senos, vetas de dos ocres que se enroscan, espuma sucia que se rompe en celdas, y miel donde la atraviesan el sol o las balizas. `h`, altura de 0 a 1; `esp`, cuánta espuma; `bal`, luz de baliza. */
function parda(p0: V, h: V, esp: V, bal: V, d: V, g: V, T: V, B: V, luz: V, cerca: V): V {
  const g1: V = lee(p0, 118, 190, 0.21).toVar(), p: V = p0.add(vec2(sin(p0.y.mul(0.047)).mul(4), 0)).toVar(); // sin torcer la lectura con otra: eso pinta curvas de nivel y parece mármol
  const a: V = lee(p, 58, 150).toVar(), b: V = lee(vec2(p.x.add(p.y.mul(0.16)), p.y), 24, 52, 0.31).toVar(), f: V = lee(vec2(p.x.sub(p.y.mul(0.12)), p.y), 8.5, 17, 0.67).toVar();
  const rel: V = a.xy.sub(0.5).mul(1.5).add(b.xy.sub(0.5).mul(1.5)).add(f.xy.sub(0.5).mul(cerca).mul(0.75)).toVar(), nn: V = normalize(g.sub(B.mul(rel.x)).sub(T.mul(rel.y).mul(0.85))).toVar(), alto: V = a.z.mul(0.4).add(b.z.mul(0.36)).add(f.z.mul(0.24)).toVar(), seno: V = smoothstep(0.28, 0.72, alto).toVar();
  const veta: V = smoothstep(0.38, 0.66, lee(vec2(p.x.add(p.y.mul(0.2)), p.y), 19, 125, 0.13).z.mul(0.7).add(g1.z.mul(0.3))).toVar(), barro: V = mix(vec3(0.034, 0.022, 0.016), mix(vec3(0.15, 0.092, 0.055), vec3(0.42, 0.295, 0.185), veta), seno).toVar();
  const haz: V = pow(max(dot(d, uSun), 0), 3).toVar(), sol: V = dot(nn, uSun).mul(0.5).add(0.5).toVar();
  const cuerpo: V = barro.mul(luz.mul(0.8).add(uFogSun.mul(sol.mul(sol)).mul(0.4))).add(vec3(0.62, 0.36, 0.17).mul(uFogSun).mul(smoothstep(0.74, 1.05, h)).mul(seno.mul(seno)).mul(haz.mul(0.8).add(0.05))).add(vec3(1.5, 0.5, 0.07).mul(bal).mul(seno.mul(0.9).add(0.1)));
  const r: V = reflect(d, nn).toVar(), fr: V = pow(max(dot(d, nn).negate(), 0).oneMinus().clamp(0, 1), 4).mul(0.55).add(0.035), c1: V = mix(cuerpo, mix(vec3(0.05, 0.035, 0.025), uZen.mul(0.8).add(uFogCol.mul(0.5)), smoothstep(0, 0.7, r.y)), fr).add(uFogSun.mul(pow(max(dot(r, uSun), 0), 38)).mul(cerca.mul(0.9).add(0.2))).toVar();
  const fina: V = lee(p, 15, 23, 0.5).w.mul(0.55).add(lee(p, 5, 7.5, 0.2).w.mul(0.45).mul(cerca)).add(cerca.oneMinus().mul(0.14)).toVar(), soga: V = smoothstep(0.5, 0.7, lee(vec2(p.x.sub(p.y.mul(0.24)), p.y), 41, 230, 0.77).z).toVar(), hay: V = esp.add(smoothstep(0.52, 0.76, alto).mul(0.36)).add(soga.mul(0.6)).toVar(), hecha: V = smoothstep(float(0.96).sub(hay), float(1.3).sub(hay), fina.add(0.12)).toVar();
  const sucia: V = mix(vec3(0.34, 0.24, 0.15), vec3(1.25, 1.1, 0.9), smoothstep(0.3, 0.8, fina.mul(0.6).add(f.z.mul(0.42)))).mul(luz.mul(0.8).add(uFogSun.mul(sol).mul(0.5))).mul(b.z.mul(0.9).add(0.45)).add(vec3(1.2, 0.4, 0.06).mul(bal).mul(0.6));
  return mix(c1, sucia, hecha.mul(0.9));
}
const luzAqui = (w: V): V => uFogCol.mul(0.95).add(uFogSun.mul(0.42)).add(uZen.mul(0.35)).mul(pasa(w).mul(0.6).add(0.4));
const alAire = (c: V, l: V, d: V): V => mix(mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.8)), c, exp(l.mul(uFogD).mul(-1.1)));

/** Un coche de los de antes, para que se entienda el tamaño. */
function coche(hex: number) {
  const c = new THREE.Color(hex), L: number[] = [], K: number[] = [], pon = (g0: THREE.BufferGeometry, k: THREE.Color) => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position!; for (let i = 0; i < p.count; i++) { L.push(p.getX(i), p.getY(i), p.getZ(i)); K.push(k.r, k.g, k.b); } }, negro = new THREE.Color(0x14161a), faro = new THREE.Color(0xfff0c0);
  pon(new THREE.BoxGeometry(3.4, 1.3, 8), c); { const g = new THREE.CylinderGeometry(1.75, 2.5, 1.5, 4).rotateY(Math.PI / 4).scale(0.92, 1, 1.45).translate(0, 1.3, 0.5); pon(g, negro); pon(new THREE.BoxGeometry(2.2, 0.2, 3.4).translate(0, 2.1, 0.5), c); }
  for (const x of [-1.6, 1.6]) for (const z of [-2.6, 2.6]) pon(new THREE.CylinderGeometry(0.85, 0.85, 0.6, 12).rotateZ(Math.PI / 2).translate(x, -0.6, z), negro); for (const x of [-1.1, 1.1]) pon(new THREE.BoxGeometry(0.7, 0.4, 0.2).translate(x, 0.1, -4.05), faro);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}

export function compuerta(t: Taller, c: Rio, q: Presta) {
  const G = RIADA.presa, AT = RIADA.golpe, M0 = c.marco(G, 0), r = mulberry(4711), tira: THREE.Mesh[] = [];
  const malla = (g: THREE.BufferGeometry, m: THREE.Material, n: string, orden = 0) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2)); const k = new THREE.Mesh(g, m); k.name = n; k.frustumCulled = false; k.castShadow = k.receiveShadow = false; k.matrixAutoUpdate = false; k.renderOrder = orden; k.matrix.copy(M0); k.matrixWorldNeedsUpdate = true; t.root.add(k); tira.push(k); return k; };

  // --- la presa: dos alas de hormigón que se curvan río abajo, con contrafuertes, camino de ronda y aliviaderos
  const L: Pieza[] = [], p = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 12) => L.push({ slot, g: prep(g, r()), tint, tile }), VANO = 26;
  const pie = (d: number, k: number) => { const a = 0.095 + k * (VANO / RADIO); return { x: d * (BOCA + RADIO * Math.sin(a)), z: -RADIO * (1 - Math.cos(a)), a: -d * a }; };
  for (const d of [-1, 1]) {
    p('concrete', box(30, 210, 40, v3(d * (BOCA + 15), 1, -20)), 0xb4a892); p('concrete', box(36, 6, 48, v3(d * (BOCA + 15), 98, -20)), 0x8e8474); for (const [y, w] of [[30, 34], [62, 33]] as const) p('concrete', box(w, 3, 44, v3(d * (BOCA + 15), y, -20)), 0x988c78);
    p('metal_painted', box(26, 13, 30, v3(d * (BOCA + 15), 108, -20)), 0x3a5a60, 6); for (let k = -1; k <= 1; k++) p('basalt', box(5, 5, 0.6, v3(d * (BOCA + 15) + k * 8, 108, -4.7)), 0xffd890);
    for (let k = 0; k < 6; k++) p('metal_painted', box(1.6, 8, 3, v3(d * (BOCA + 0.6), 6 + k * 16, 1.6)), 0xf0a818, 5); p('steel', box(3, 92, 9, v3(d * (BOCA + 32), 28, 3)), 0x5a6066, 6);
    for (let k = 0; k < 13; k++) { const u = pie(d, k), e = new THREE.Euler(0, u.a, 0), w = (dx: number, y: number, dz: number) => v3(u.x + Math.cos(u.a) * dx + Math.sin(u.a) * dz, y, u.z - Math.sin(u.a) * dx + Math.cos(u.a) * dz); // z negativa, río abajo
      p('concrete', box(VANO + 2, CORONA + 104, 22, w(0, (CORONA - 104) / 2, -11), e), 0xb0a48c); p('concrete', box(4.4, CORONA + 104 + 9, 34, w(-VANO / 2, (CORONA - 95) / 2, -17), e), 0x9a8e78); p('concrete', box(VANO + 2, 2.4, 6, w(0, CORONA + 9.5, -10), e), 0x9a8e7a);
      for (const dz of [-7.2, -12.8]) p('steel', box(VANO, 1.6, 0.35, w(0, CORONA + 12.2, dz), e), 0xc89030, 4); for (const y of [16, 44]) p('rust', box(VANO, 1, 1.4, w(0, y, -22.4), e), 0x8a5238, 5); if (k % 3 === 1) { p('steel', box(0.8, 13, 0.8, w(0, CORONA + 17, -10), e), 0x3a3e44, 3); }
      // manchas de verdín y cal bajo cada aliviadero
      p('rock', box(7 + r() * 9, 40 + r() * 26, 0.5, w((r() - 0.5) * 9, CORONA - 26, -22.3), e), 0x5a5a44, 9); }
  }
  p('concrete', box(BOCA * 2 + 4, 12, 30, v3(0, 78, -20)), 0xa89c88); for (let k = -4; k <= 4; k++) p('metal_painted', box(3.4, 5, 1, v3(k * 5.8, 78, -4.6)), k % 2 ? 0x16181a : 0xf0a818, 5); for (const x of [-BOCA + 4, 0, BOCA - 4]) p('steel', box(2, 24, 2, v3(x, 94, -20)), 0x44484c, 4); p('metal_painted', box(BOCA * 2 + 34, 4, 9, v3(0, 118, -20)), 0xc87820, 6);
  t.gigante(L, M0, { poda: false });

  // --- las dos hojas: sesenta metros de acero remachado que corren por su carril
  const hoja = (d: number) => { const H: Pieza[] = [], k = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 6) => H.push({ slot, g: prep(g, r()), tint, tile }); k('metal_plate', box(44, 92, 3.2, v3(d * 22, 22, 0)), 0x7e868c); for (let y = -16; y < 68; y += 9) k('rust', box(44, 1.7, 5.6, v3(d * 22, y, 0)), 0x9a5a38, 4); for (let x = 4; x < 44; x += 10) k('steel', box(1.5, 92, 5, v3(d * x, 22, 0)), 0x596066, 5);
    k('steel', box(2.4, 92, 7, v3(d * 1.2, 22, 0)), 0xd8dce0, 5); for (let y = -4, i = 0; y < 66; y += 5, i++) k('metal_painted', box(2.6, 5, 7.3, v3(d * 1.2, y, 0)), i % 2 ? 0x15171a : 0xf2aa18, 4); for (let i = 0; i < 9; i++) for (const x of [9, 19, 29, 39]) k('steel', new THREE.CylinderGeometry(0.5, 0.5, 0.6, 7).rotateX(Math.PI / 2).translate(d * x, -11.5 + i * 9, 1.8), 0xb0b4b8, 3);
    const m = t.gigante(H, M0.clone(), { poda: false, sombra: false })!; m.frustumCulled = false; m.castShadow = true; m.name = 'hoja de la compuerta'; return m; };
  const hojas = [hoja(-1), hoja(1)], T4 = new THREE.Matrix4();

  // --- balizas naranjas: giran, y su luz atraviesa el agua (la cuenta de `bal` de abajo)
  { const P: number[] = [], S: number[] = [], una = (x: number, y: number, z: number, f: number, R = 1.7) => { const g = new THREE.IcosahedronGeometry(R, 1), a = g.attributes.position!; for (let i = 0; i < a.count; i++) { P.push(a.getX(i) + x, a.getY(i) + y, a.getZ(i) + z); S.push(f); } };
    for (const d of [-1, 1]) { for (let k = 0; k < 5; k++) una(d * (BOCA + 1), 14 + k * 16, 5, k * 0.5 + (d > 0 ? 3 : 0), 1.5); una(d * (BOCA + 15), 117, -4, d, 3); for (let k = 1; k < 13; k += 3) { const u = pie(d, k); una(u.x, CORONA + 25, u.z - 10, k, 1.9); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aFase', new THREE.Float32BufferAttribute(S, 1)); const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; m.colorNode = vec3(11, 3.6, 0.35).mul(pow(sin(uT.mul(7).add(varying(attribute('aFase', 'float')))).mul(0.5).add(0.5), 3).mul(0.9).add(0.1)); malla(g, m, 'balizas'); }

  // --- el agua que choca: sube por el acero y el hormigón, se vuelca hacia la nave y se junta por encima de la boca
  { const NX = 96, NV = 34, Q: number[] = [], I: number[] = []; for (let i = 0; i <= NX; i++) { const e = (i / NX) * 2 - 1, l = Math.sign(e) * (Math.abs(e) * 46 + Math.abs(e) ** 2.4 * 150); for (let k = 0; k <= NV; k++) { Q.push(l, k / NV, vuelta(l)); if (i && k) { const w = (i - 1) * (NV + 1) + k - 1, z = w + NV + 1; I.push(w, z, w + 1, z, z + 1, w + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); const q3: V = attribute('position', 'vec3');
    const sitio = (l: V, v: V, ds: V): V => {
      const al: V = abs(l), fuera: V = smoothstep(14, 25, al).toVar(), base: V = mix(float(31).sub(al.mul(al).mul(0.028)), float(-9), fuera), lento: V = sin(l.mul(0.071).add(1.3)).mul(0.13).add(sin(l.mul(0.17)).mul(0.07)), k: V = uSube.sub(smoothstep(20, 170, al).mul(0.32)).add(lento.mul(uSube)).clamp(0, 1.25).toVar();
      const cima: V = mix(float(66), float(34), smoothstep(30, 175, al)).mul(k).add(sin(l.mul(0.21).add(uT.mul(3.1))).mul(2.2).add(sin(l.mul(0.47).sub(uT.mul(4.3))).mul(1.1)).mul(k)).toVar(), sube: V = smoothstep(0, 0.55, v), cae: V = smoothstep(0.42, 1, v).toVar();
      const y: V = mix(base, max(cima, base), sube).add(sin(min(cae.mul(1.25), 1).mul(3.1416)).mul(11).mul(k)).sub(cae.mul(cae).mul(cae).mul(30).mul(k)), fuerza: V = smoothstep(0.35, 1, k), z: V = float(5).add(v.mul(6)).add(cae.mul(mix(float(52), float(26), smoothstep(20, 150, al))).mul(fuerza)).add(sin(l.mul(0.33).add(v.mul(9)).sub(uT.mul(5))).mul(1.3).mul(v)); return vec3(l, y, z.sub(ds));
    };
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false; const P0: V = Fn(() => sitio(q3.x, q3.y, q3.z))(), Tl: V = varying(Fn(() => sitio(q3.x.add(1), q3.y, q3.z).sub(sitio(q3.x.sub(1), q3.y, q3.z)))()), Tv: V = varying(Fn(() => sitio(q3.x, q3.y.add(0.02), q3.z).sub(sitio(q3.x, q3.y.sub(0.02), q3.z)))());
    m.positionNode = Fn(() => { const x: V = P0.toVar(); positionPrevious.assign(x); return x; })(); const gira = (x: V): V => (TSL as any).modelWorldMatrix.mul((TSL as any).vec4(x, 0)).xyz;
    m.colorNode = Fn(() => {
      const o: V = varying(q3), w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), T: V = normalize(gira(Tl)).toVar(), B: V = normalize(gira(Tv).add(vec3(0, 1e-4, 0))).toVar(), g0: V = normalize(cross(T, B)).toVar(), nn: V = select(dot(g0, d).greaterThan(0), g0.negate(), g0).toVar(), cerca: V = smoothstep(420, 30, l).toVar();
      const v: V = o.y, p2: V = vec2(o.x, v.mul(105).sub(uT.mul(46))).toVar(), roto: V = lee(p2, 27, 34, 0.4).w.mul(0.6).add(lee(p2, 9, 13, 0.1).w.mul(0.4)).toVar(); Discard(roto.lessThan(smoothstep(0.8, 1, v).mul(0.95)).or(uSube.lessThan(0.02)));
      const bal: V = pow(sin(uT.mul(7).add(floor(o.x.div(20)).mul(1.7))).mul(0.5).add(0.5), 3).mul(smoothstep(34, 8, abs(abs(o.x).sub(BOCA)))).mul(0.8);
      return alAire(parda(p2, smoothstep(0.1, 0.75, v), smoothstep(0.62, 1, v).mul(0.85).add(smoothstep(0.16, 0, v).mul(0.8)).add(0.12), bal, d, nn, B, T, luzAqui(w), cerca), l, d);
    })(); malla(g, m, 'rebote'); }

  // --- lo que rebosa: por los aliviaderos cae al otro lado en cortinas rotas
  { const Q: number[] = [], I: number[] = [], P: number[] = [], NV = 22, NU = 5; for (const d of [-1, 1]) for (let k = 0; k < 13; k++) { const u = pie(d, k), b0 = P.length / 3, f = r(); for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const v = j / NV, dx = (i / NU - 0.5) * (VANO - 5) * (1 + v * 0.25), sal = -21 - 26 * Math.sqrt(v) - Math.sin(i * 2.1 + k) * 2 * v, y = CORONA + 3 - v * v * 112; P.push(u.x + Math.cos(u.a) * dx + Math.sin(u.a) * sal, y, u.z - Math.sin(u.a) * dx + Math.cos(u.a) * sal); Q.push(dx + k * 40 + f * 90, v, k, d); if (i && j) { const w = b0 + (i - 1) * (NV + 1) + j - 1, z = w + NV + 1; I.push(w, z, w + 1, z, z + 1, w + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCae', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false;
    m.colorNode = Fn(() => {
      const o: V = varying(attribute('aCae', 'vec4')), w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), v: V = o.y, y2: V = v.mul(v).mul(56).add(v.mul(56)).sub(uT.mul(52)), a: V = lee(vec2(o.x, y2), 6.5, 62, 0.3).toVar(), b: V = lee(vec2(o.x, y2), 2.6, 25, 0.7).toVar(), hilo: V = a.z.mul(0.6).add(b.w.mul(0.4)).toVar(), llega: V = uRebosa.mul(1.6).sub(o.z.mul(0.045)).toVar();
      Discard(hilo.lessThan(v.mul(0.42).add(0.14)).or(v.greaterThan(llega.sub(a.w.mul(0.2))))); const nn: V = normalize(vec3(a.x.sub(0.5), 0.4, a.y.sub(0.5)).sub(d.mul(0.6))), contra: V = pow(max(dot(d, uSun), 0), 2).mul(0.8).add(0.3), canto: V = smoothstep(0.42, 0.78, hilo.sub(v.mul(0.2))).toVar();
      return alAire(mix(vec3(0.1, 0.06, 0.034), mix(vec3(0.42, 0.28, 0.16), vec3(1.05, 0.88, 0.66), v.mul(0.8)), canto).mul(luzAqui(w).add(uFogSun.mul(contra))).add(uFogSun.mul(pow(max(dot(reflect(d, nn), uSun), 0), 24)).mul(0.5)), l, d);
    })(); malla(g, m, 'aliviaderos'); }

  // --- el valle seco: el cauce de siempre sin agua, con cantos, barro cuarteado y charcos
  { const P: number[] = [], I: number[] = [], fin = t.lv.length + 850, NX = 28, n = Math.round((fin - G - 6) / 14); for (let i = 0; i <= n; i++) { const s = G + 6 + (i / n) * (fin - G - 6), W = Math.min(c.w(s) - 20, aLado(s - G) + 6); for (let k = 0; k <= NX; k++) { const e = (k / NX) * 2 - 1, l = e * W, a = c.at(s, l, -13 + fbm(s * 0.013, l * 0.017, 5, 3) * 7 + fbm(s * 0.07, l * 0.08, 9, 2) * 1.6 + 16 * Math.abs(e) ** 5 - 7 * Math.exp(-((l / 26) ** 2))); P.push(a.x, a.y, a.z); if (i && k) { const w = (i - 1) * (NX + 1) + k - 1, z = w + NX + 1; I.push(w, w + 1, z, z, w + 1, z + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); const S: Pieza[] = [{ slot: 'rock', g: prep(g, 0.4, false), tint: 0xb09468, tile: 22 }];
    for (let i = 0; i < 190; i++) { const s = G + 30 + r() * (fin - G - 40), l = (r() < 0.5 ? -1 : 1) * (24 + r() * (Math.min(c.w(s), aLado(s - G)) - 40)), z = 1.5 + r() ** 3 * 9; if (Math.abs(l) < 22) continue; const h = new THREE.IcosahedronGeometry(z, 1), a = h.attributes.position!; for (let k = 0; k < a.count; k++) { const e = 0.8 + 0.4 * fbm(a.getX(k) * 0.4 + i, a.getZ(k) * 0.4, 3, 2); a.setXYZ(k, a.getX(k) * e * 1.2, a.getY(k) * e * 0.75, a.getZ(k) * e); } const o = c.at(s, l, -13); S.push({ slot: 'rock', g: prep(h.rotateY(r() * 6).translate(o.x, o.y, o.z), r()), tint: r() < 0.5 ? 0x9a8a70 : 0x7e6e56, tile: 7 }); }
    for (let i = 0; i < 7; i++) { const s = G + 150 + i * 120 + r() * 50, d = i % 2 ? 1 : -1, a = c.at(s, d * (50 + r() * 60), -12), b = v3(a.x + (r() - 0.5) * 40, a.y + 5, a.z - 24 - r() * 20); S.push({ slot: 'rust', g: prep(beam(a, b, 1.8), r()), tint: 0x7a6248, tile: 4 }); }
    t.gigante(S, new THREE.Matrix4(), { poda: false }); }

  // --- la Manga, con esta agua: la cabeza llega a la compuerta y ahí se queda, empujando
  const T = trastos(mulberry(99)), carga: THREE.BufferGeometry[] = [], junta = (G0: THREE.BufferGeometry[], e: number) => { const X: number[] = [], K: number[] = []; for (const g of G0) { const a = g.attributes.position!, k = g.attributes.color!; for (let i = 0; i < a.count; i++) { X.push(a.getX(i) * e, a.getY(i) * e, a.getZ(i) * e); K.push(k.getX(i), k.getY(i), k.getZ(i)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g; };
  for (let i = 0; i < 46; i++) { const k = i % 4; carga.push(k === 1 ? coche([0xc8402c, 0xe0c060, 0x3a7a98, 0xd8d4c8][i % 3]!) : k === 0 ? junta(T(i % 3), 0.42) : k === 2 ? junta(T(i % 8 < 4 ? 3 : 5), 0.62) : junta(T(i % 8 < 4 ? 4 : 6), 0.62)); }
  const D = G - AT, m = new Manga(t, q, { at: AT, materia: 'agua', forma: 'tubo', dentro: D, alto: 15, hueco: 22, trastos: carga, claro: [1.05, 0.86, 0.62], sombra: [0.05, 0.03, 0.017], luz: [0.85, 0.42, 0.13], guion: [[-330, -240], [-225, -70], [-130, 45], [-60, 115], [0, 185], [30, D - 30], [D, 0], [D + 290, -290]], remate: { aviso: 330, cristal: 'agua', cuanto: 1, tinte: [1.05, 0.96, 0.86], dentroLuz: 0.74, luz: 0.85, sacude: 1.25, foto: 0.5 } });
  (m as any).agua = function (this: any, o: V, k: V, S: V, d: V, g: V, Tt: V, B: V, luz: V, cerca: V): V { const p: V = vec2(o.w.sub(this.uT.mul(11)).add(o.y.mul(37)), S.sub(this.uF.mul(0.6)).sub(this.uT.mul(18))).toVar(), foco: V = fract(S.div(54).add(o.y.mul(0.25))).sub(0.5).abs().mul(2).toVar(), turno: V = sin(this.uT.mul(7).add(floor(S.div(54).add(o.y.mul(0.25))).mul(2.4))).mul(0.5).add(0.5), bal: V = smoothstep(0.62, 0, foco).mul(smoothstep(0.35, 0.95, k.x)).mul(turno.mul(turno).mul(0.8).add(0.08)); return parda(p, k.x, max(k.z.mul(0.62), smoothstep(80, 6, o.x)).add(0.1), bal, d, g, Tt, B, luz, cerca); };

  // --- partículas y golpes
  const P = q.polvo.P, BARRO = new THREE.Color(0.46, 0.32, 0.2), CREMA = new THREE.Color(0.9, 0.74, 0.54), CHISPA = new THREE.Color(6, 3, 0.8), a = v3(), v = v3(), n = v3().setFromMatrixColumn(M0, 2); let antes = -1e9, ult = 0;
  return {
    /** Media rendija en ese metro. */
    mueve(s: number, seg: number, cam: THREE.Vector3) {
      const x = s - AT, falta = G - s, dt = Math.max(0, Math.min(0.05, seg - ult || 0)); ult = seg; m.mueve(s, seg, cam); const cerca = falta < 1500; for (const k of tira) k.visible = cerca; for (const h of hojas) h.visible = cerca; if (!cerca) { antes = s; return; } const pasaPor = (y: number) => s - antes < 40 && antes < y && s >= y;
      uT.value = seg % 500; uFalta.value = falta; const sube = sm(18, 120, x); uSube.value = sube * (1 + 0.16 * Math.exp(-(((x - 135) / 34) ** 2))); uRebosa.value = sm(110, D + 40, x);
      // arrancan despacio, se atascan con el golpe del agua y al final caen una contra otra
      const u = sm(640, 330, falta) * 6 + sm(300, 25, falta) * 7 + Math.sin(seg * 38) * 0.12 * (falta > -30 && falta < 640 ? 1 : 0), cierra = Math.max(0, Math.min(1, (-falta - 8) / 60)), media = (BOCA - 0.5 - u) * (1 - cierra * cierra); hojas.forEach((h, i) => { h.matrix.copy(M0).multiply(T4.makeTranslation((i ? 1 : -1) * media, 0, 1)); h.matrixWorldNeedsUpdate = true; });
      if (pasaPor(AT - 370)) { q.suena('bramido', 0, 60); q.suena('crujido', 0, 80); q.tiembla(0.5); } if (pasaPor(AT + 42)) { q.suena('boom', 0, 25); q.suena('crash', 0, 40); q.tiembla(1.6); q.empuja(3); } if (pasaPor(G - 60)) q.suena('crujido', 0.2, 20);
      if (pasaPor(G + 68)) { q.suena('boom', 0, 12); q.suena('crash', 0, 20); q.tiembla(2.4); q.empuja(6); q.polvo.shock(a.set(0, 14, -8).applyMatrix4(M0), 2.6); }
      if (dt) {
        if (falta > 0 && falta < 640) for (const d of [-1, 1]) { a.set(d * (BOCA + 3), 66 * ((seg * 5.3 + (d > 0 ? 0.5 : 0)) % 1), 5).applyMatrix4(M0); P.emit({ p: a, n: 240 * dt, v: v3(-d * 9, 3, 0), vel: 9, spread: 1, color: CHISPA, size: 0.3, life: 0.8, grav: 26, drag: 0.4, stretch: 0.05 }); }
        if (x > 20 && falta > -20) for (const d of [-1, 1]) { const l = d * (20 + 90 * ((seg * 3.7 + d * 0.3) % 1)); a.set(l, 40 + 26 * sube, 14 - vuelta(l)).applyMatrix4(M0); v.copy(n).multiplyScalar(22); v.y = 16; P.emit({ p: a, n: 260 * dt, v, vel: 13, spread: 5, color: CREMA, alpha: 0.32, size: 5, life: 1.5, grav: 17, drag: 0.6 }); P.emit({ p: a, n: 200 * dt, v, vel: 20, spread: 5, color: CREMA, size: 0.4, life: 1.3, grav: 24, drag: 0.3, stretch: 0.03 }); }
        // lo que se cuela detrás de la nave hasta que el acero lo corta
        if (falta < 8 && falta > -66) { const k = 1 - cierra; for (let i = 0; i < 2; i++) { a.set((r() - 0.5) * media * 2, 3 + r() * 40, -8).applyMatrix4(M0); v.copy(n).multiplyScalar(-(60 + r() * 50)); v.y = 8; P.emit({ p: a, n: 260 * dt * k, v, vel: 14, spread: 4, color: BARRO, alpha: 0.42, size: 3.4, life: 1.1, grav: 20, drag: 0.7 }); } }
      } antes = s;
    },
    casa: (s: number) => s > G - 60,
  };
}
