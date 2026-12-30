// Autopista rota (w6l2): una ciudad inundada al amanecer. El agua, los rascacielos con el pie sumergido, las vías que cruzan, los trenes que se quedan atravesados, el nudo, la torre que cae cuando la autopista se hunde y todo lo que flota.
// El agua está a una altura fija del mundo: 2,55 m por debajo del techo de los autobuses. Lo que se mueve lee el mismo desplazamiento que la simulación.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Propio, Presta, Sitio } from '../render/propio.ts';
import type { Taller } from '../render/caida.ts';
import type { Block } from '../sim/types.ts';
import type { Curve } from '../track/curve.ts';
import { blockOffset, topAt } from '../sim/sim.ts';
import { LADOS, TRASTOS } from '../levels/nuevos/w6l2.ts';
import { uFogCol, uFogD, uFogSun, uSun, uZen } from '../render/environment.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { lee } from '../render/dibujo-agua.ts';
import { shipMask } from '../render/pipeline.ts';
import { shared } from '../render/shared.ts';
import { mulberry } from '../render/geo.ts';
import { bandadas } from '../render/vivos.ts';
import { TorreOla } from './w6l2-torre.ts';
const { Fn, abs, cameraPosition, dot, exp, length, max, mix, normalize, positionGeometry, positionPrevious, positionWorld, pow, reflect, smoothstep, time, vec2, vec3 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type M4 = THREE.Matrix4; type Pieza = Part & { tile?: number; panel?: number };
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z), RY = (a: number) => new THREE.Matrix4().makeRotationY(a), sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const CHISPA = new THREE.Color(16, 7, 1.4), BAJO = 2.55, uCen = shared(new THREE.Vector3());

export const sitio: Sitio = {
  cielo: 0, sin: ['vistas', 'mega', 'siembra'],
  look: {
    name: 'Ciudad inundada', vado: true, weather: 'none', sun: [0.34, 0.2, -0.92], sunCol: 0xffb27a, sunI: 13, skyGain: 0.5, envGain: 0.5, zenith: 0x2a5c9c, fog: 0x7f94b8, fogSun: 0xffb98c, fogD: 0.00062, fogH: 0.0034, fogBase: -150, wet: 0.7, exposure: 1, key: 0.18, eye: [0.7, 1.5], sat: 1.14,
    deckTint: 0x7c7e84, line: 0xffc23a, accent: 0x38e0d0, inlay: 0xffb03a, shadow: [0.88, 0.98, 1.14], light: [1.08, 1, 0.92], grade: [1.03, 0.99, 1.01],
    acts: [{ at: 0, sunI: 6, sunCol: 0xff8e68, fogSun: 0xff8a78, fog: 0x5f74a4, zenith: 0x1c3a7c, sky: 0.34 }, { at: 0.3, sunI: 9, fogSun: 0xffa07c }, { at: 0.55, fogD: 0.0008, fog: 0x7d90b4 }, { at: 0.75, sunI: 13 }, { at: 1, sunI: 16, sunCol: 0xffd09a, fogSun: 0xffd6a0, fog: 0x93aac6, zenith: 0x3a78bc, sky: 0.62 }],
  },
};

const aire = (c: V, l: V, d: V): V => mix(mix(uFogCol, uFogSun, pow(max(dot(d, uSun), 0), 4).mul(0.85)), c, exp(l.mul(uFogD).mul(-1.1)));
/** Piel del agua: refleja el cielo y el reguero del sol. */
function piel() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.fog = false;
  m.positionNode = Fn(() => { const q: V = positionGeometry.add(uCen).toVar(); positionPrevious.assign(q); return q; })();
  m.colorNode = Fn(() => {
    shipMask.assign(0.2); const w: V = positionWorld, d0: V = w.sub(cameraPosition).toVar(), l: V = length(d0).toVar(), d: V = d0.div(l).toVar(), t: V = time.mul(2.2).toVar(), p: V = vec2(w.x.add(t), w.z.sub(t.mul(0.6))).toVar(), cerca: V = smoothstep(700, 40, l).toVar();
    const a: V = lee(p, 170, 230).toVar(), b: V = lee(vec2(p.x.sub(t.mul(2.1)), p.y.add(p.x.mul(0.1))), 47, 61, 0.31).toVar(), f: V = lee(p, 13, 17, 0.6).toVar(), k = 0.34;
    const pend: V = a.xy.sub(0.5).mul(0.5).add(b.xy.sub(0.5).mul(0.6)).add(f.xy.sub(0.5).mul(cerca).mul(0.6)).mul(k).toVar(), n: V = normalize(vec3(pend.x.negate(), 1, pend.y.negate())).toVar(), r: V = reflect(d, n).toVar(), ry: V = abs(r.y).toVar(), sol: V = max(dot(r, uSun), 0).toVar();
    const cielo: V = mix(mix(uFogCol, uFogSun, pow(sol, 5).mul(0.9)).mul(0.92), uZen.mul(1.15).add(uFogCol.mul(0.18)), smoothstep(0.06, 0.7, ry)), fr: V = pow(max(dot(d, n).negate(), 0).oneMinus().clamp(0, 1), 4).mul(0.86).add(0.1);
    const alto: V = a.z.mul(0.5).add(b.z.mul(0.5)), hondo: V = mix(vec3(0.006, 0.035, 0.045), vec3(0.02, 0.12, 0.125), smoothstep(0.35, 0.7, alto));
    const c: V = mix(hondo, cielo, fr).add(uFogSun.mul(pow(sol, 90)).mul(2.2)).add(uFogSun.mul(pow(sol, 900)).mul(9)).toVar(), esp: V = smoothstep(0.74, 0.95, f.w.mul(0.45).add(b.w.mul(0.3)).add(a.z.mul(0.35))).mul(cerca).mul(0.35);
    return aire(mix(c, uFogCol.mul(0.8).add(uFogSun.mul(0.35)), esp), l, d);
  })(); return m;
}

/** Caja solo con las caras que se ven: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z. */
const caja = (w: number, h: number, d: number, p: P3, caras: number[]) => { const g = box(w, h, d, p), I = g.index!; g.setIndex(caras.flatMap((c) => [0, 1, 2, 3, 4, 5].map((k) => I.getX(c * 6 + k)))); return g; };
/** Espuma y remolinos donde el agua pega contra las fachadas: `uv.x`, de la pared (0) hacia fuera (1). */
function rompiente() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.fog = false; const u: V = (TSL as any).uv();
  const n: V = Fn(() => { const w: V = positionWorld, t: V = time.mul(1.6), p: V = vec2(w.x.add(t), w.z.sub(t.mul(0.7))); return lee(p, 19, 23).w.mul(0.45).add(lee(vec2(p.y.sub(t.mul(1.7)), p.x), 7, 9, 0.4).w.mul(0.55)); })();
  m.colorNode = Fn(() => { shipMask.assign(0.2); const d0: V = positionWorld.sub(cameraPosition).toVar(), l: V = length(d0).toVar(); return aire(uFogCol.mul(0.8).add(uFogSun.mul(0.5)).mul(n.mul(0.5).add(0.6)), l, d0.div(l)); })();
  m.opacityNode = Fn(() => { const x: V = u.x.add((TSL as any).sin(time.mul(0.9).add(positionWorld.x.mul(0.05))).mul(0.06)); return smoothstep(x.mul(0.5).add(0.08), x.mul(0.5).add(0.3), n).mul(smoothstep(1, 0.7, u.x)).mul(0.85); })(); return m;
}

/** Fachada de un rascacielos con el pie en el agua. `h`, metros sobre el agua; `roto`, le falta la corona; `lejos`: 0 con todos los nervios, 1 con la mitad, 2 solo el bulto y las cornisas. */
function torre(r: () => number, h: number, w: number, d: number, roto: boolean, lejos = 0): Pieza[] {
  const L: Pieza[] = [], k = r(), p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 14, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel }), muro = [0xffe8cc, 0xd0e0f4, 0xffc8a0, 0xf4a088, 0xfff4e4, 0xa8e0d8][Math.floor(r() * 6)]!, vid = k > 0.45, S = vid ? 'steel' : 'concrete';
  let y = -30, W = w, D = d; const n = h > 140 ? 3 : h > 70 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const s = i === n - 1 ? h - y : (h + 30) * (0.42 + r() * 0.12), c = y + s / 2; p(caja(W, s, D, v3(0, c, 0), [0, 1, 4, 5]), S, vid ? 0xa8c8ea : muro, 12, vid ? 11 : 9);
    const paso = lejos ? 21 : 11, N = lejos > 1 ? -1 : Math.max(2, Math.round(W / paso)); for (let j = 0; j <= N; j++) for (const e of [-1, 1]) p(caja(vid ? 0.9 : 2.2, s, 1.6, v3((j / N - 0.5) * W, c, (e * D) / 2), [0, 1, e > 0 ? 4 : 5]), vid ? 'metal_plate' : 'concrete', vid ? 0xb4c0cc : muro, 9);
    const Q = lejos > 1 ? -1 : Math.max(2, Math.round(D / paso)); for (let j = 0; j <= Q; j++) for (const e of [-1, 1]) p(caja(1.6, s, vid ? 0.9 : 2.2, v3((e * W) / 2, c, (j / Q - 0.5) * D), [4, 5, e > 0 ? 0 : 1]), vid ? 'metal_plate' : 'concrete', vid ? 0xb4c0cc : muro, 9);
    for (let q = y + 24; q < y + s; q += lejos ? 48 : 24) if (q > 4) p(box(W + 2.4, 1.3, D + 2.4, v3(0, q, 0)), 'concrete', muro, 8);
    y += s; p(box(W + 4, 2.4, D + 4, v3(0, y, 0)), 'concrete', muro, 8); W *= 0.74; D *= 0.74;
  }
  // de cerca: forjados finos, ventanas encendidas de una en una, aparatos de aire, toldos y un rótulo de lado a lado
  if (!lejos) { const hb = Math.min(h - 4, (h + 30) * 0.42 - 32); for (let q = 7; q < hb; q += 4.8) p(box(w + 0.9, 0.34, d + 0.9, v3(0, q, 0)), vid ? 'metal_plate' : 'concrete', vid ? 0x8c98a4 : muro, 7); const cara = (o: number, q: number, sal: number, a: number, b: number, c: number) => (o < 2 ? box(a, b, c, v3((r() - 0.5) * (w - 6), q, (o ? 1 : -1) * (d / 2 + sal))) : box(c, b, a, v3((o - 2 ? 1 : -1) * (w / 2 + sal), q, (r() - 0.5) * (d - 6))));
    for (let i = 0; i < 26; i++) { const q = 9.4 + Math.floor(r() * Math.max(1, hb / 4.8 - 1)) * 4.8; L.push({ slot: r() < 0.7 ? 'fuego' : 'glow2', g: prep(((g) => { const I = g.index!, c = [5, 4, 1, 0][i % 4]!; return g.setIndex([0, 1, 2, 3, 4, 5].map((k) => I.getX(c * 6 + k))); })(cara(i % 4, q, 0.12, 2.6 + r() * 2, 2.2, 0.2)), r()) }); } for (let i = 0; i < 18; i++) { const q = 8.6 + Math.floor(r() * Math.max(1, hb / 4.8 - 1)) * 4.8; p(cara(i % 4, q, 1.3, 1.9, 1.5, 1.3), 'metal_plate', 0xc8ccd0, 3); } for (let i = 0; i < 6; i++) p(cara(i % 4, 9 + r() * hb * 0.8, 1.8, 6 + r() * 4, 0.3, 3.2), 'snow', COL[Math.floor(r() * 6)]!, 3);
    if (r() < 0.55 && h > 40) { const o = Math.floor(r() * 4), q = Math.min(h - 12, 30 + r() * 30), l = Math.min(w, d) * 0.6; const e = o % 2 ? 1 : -1; p(o < 2 ? box(l + 1, 7, 0.8, v3(0, q, e * (d / 2 + 2))) : box(0.8, 7, l + 1, v3(e * (w / 2 + 2), q, 0)), 'metal_plate', 0x20262c, 5); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6 - 0.5) * l, b = 2 + r() * 3; L.push({ slot: o % 3 ? 'glow2' : 'fuego', g: prep(o < 2 ? box(l / 9, b, 0.3, v3(a, q, e * (d / 2 + 2.6))) : box(0.3, b, l / 9, v3(e * (w / 2 + 2.6), q, a)), r()) }); } } }
  p(box(w + 1.6, 7, d + 1.6, v3(0, 1.4, 0)), 'moss', 0x4c5a3c, 7); // la marca de la crecida
  if (roto) { for (let i = 0; i < 7; i++) { const a = 4 + r() * 16; p(box(W * (0.14 + r() * 0.2), a, D * (0.14 + r() * 0.2), v3((r() - 0.5) * W, y + a / 2 - 2, (r() - 0.5) * D), new THREE.Euler((r() - 0.5) * 0.3, r(), (r() - 0.5) * 0.3)), 'concrete', muro, 8); } for (let i = 0; i < 5; i++) p(beam(v3((r() - 0.5) * W, y, (r() - 0.5) * D), v3((r() - 0.5) * W * 1.4, y + 10 + r() * 14, (r() - 0.5) * D * 1.4), 0.5), 'rust', 0xa88468, 5); }
  else if (r() < 0.6) { p(box(1.4, 34, 1.4, v3(0, y + 17, 0)), 'metal_plate', 0xa0a8b0, 6); L.push({ slot: 'glow2', g: prep(new THREE.IcosahedronGeometry(1.3, 0).translate(0, y + 34, 0), r()) }); }
  if (!lejos && r() < 0.5) for (let i = 0; i < 5; i++) { const x = (r() - 0.5) * w, b2 = 8 + r() * 22; p(box(3 + r() * 5, b2, 1.4, v3(x, h * 0.42 - b2 / 2, d / 2 + 1.4)), 'moss', 0x5c7040, 5); } // jardines que se descuelgan
  return L;
}

const COL = [0xd8a424, 0xb03a2c, 0x2f6f8c, 0xd8d4c8, 0x4c7a4a, 0xc86a28];
/** Autobús de `l` metros con el techo a 0: se ve lo que asoma del agua. */
function bus(r: () => number, x: number, z: number, l: number, w: number, c: number): Pieza[] {
  const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 5) => L.push({ slot, g: prep(g.translate(x, 0, z), r()), tint, tile });
  p(box(w, 0.35, l, v3(0, -0.175, 0)), 'metal_painted', c, 6); p(box(w, 1.7, l, v3(0, -2.3, 0)), 'metal_painted', c, 6); p(box(w - 0.24, 1.1, l - 0.3, v3(0, -0.9, 0)), 'steel', 0x16202c, 4);
  for (let i = 0; i <= Math.round(l / 2.4); i++) for (const e of [-1, 1]) p(box(0.12, 1.1, 0.22, v3((e * w) / 2 - e * 0.06, -0.9, (i / Math.round(l / 2.4) - 0.5) * (l - 0.3))), 'metal_painted', c); for (const e of [-1, 1]) p(box(0.16, 0.12, l, v3((e * w) / 2, 0.03, 0)), 'metal_plate', 0xd8dce0, 4);
  for (const q of [-0.3, 0.25]) p(box(w * 0.5, 0.05, 1.6, v3(0, 0.02, q * l)), 'metal_plate', 0xa8acb0, 3); L.push({ slot: 'fuego', g: prep(box(0.5, 0.22, 0.12, v3(x - w * 0.36, -1.6, z + l / 2)), r()) }, { slot: 'fuego', g: prep(box(0.5, 0.22, 0.12, v3(x + w * 0.36, -1.6, z + l / 2)), r()) }); return L;
}
function balsa(r: () => number, w: number, l: number): Pieza[] { const n = Math.max(2, Math.round(w / 3.2)), L: Pieza[] = [], a = w / n; for (let i = 0; i < n; i++) { let z = -l / 2; while (z < l / 2 - 5) { const k = Math.min(l / 2 - z, r() < 0.3 ? 9 : 13 + r() * 7), q = l / 2 - z - k < 6 ? l / 2 - z : k; L.push(...bus(r, (i + 0.5) * a - w / 2, z + q / 2, q - 0.5, a - 0.16, r() < 0.62 ? 0xffc41e : 0xffffff)); z += q; } }
  // borde encendido por los cuatro lados y espuma alrededor, a ras de agua
  for (const e of [-1, 1]) { L.push({ slot: 'glow2', g: prep(box(0.34, 0.16, l, v3(e * (w / 2 - 0.1), 0.06, 0)), r()) }); const copo = (x: number, z: number) => { const q = 0.35 + r() * r() * 1.1; L.push({ slot: 'snow', g: prep(new THREE.CylinderGeometry(q, q * 1.15, 0.12, 9).scale(1, 1, 0.8 + r() * 0.7).translate(x, 0.1 - BAJO, z), r()), tint: 0xdcecf0, tile: 3 }); }; for (let k = 0; k < l / 1.1; k++) copo(e * (w / 2 + r() * r() * 2), k * 1.1 - l / 2 + r()); for (let k = 0; k < w / 0.9; k++) copo(k * 0.9 - w / 2 + r(), e * (l / 2 + r() * r() * 2.4)); }
  for (const e of [-1, 1]) { L.push({ slot: 'glow2', g: prep(box(w, 0.5, 0.34, v3(0, -0.12, (e * l) / 2)), r()) }); for (const x of [-1, 1]) { L.push({ slot: 'metal_painted', g: prep(box(0.22, 5, 0.22, v3(x * (w / 2 + 0.2), 1.5, (e * l) / 2)), r()), tint: 0xffffff, tile: 4 }, { slot: 'glow2', g: prep(box(0.5, 1.5, 0.5, v3(x * (w / 2 + 0.2), 4.4, (e * l) / 2)), r()) }); } } return L; } // balizas: a ras de agua, son lo que se ve desde lejos
/** Coche parado de 1,7 m de alto; el origen, en la calzada. */
function coche(r: () => number, c = COL[Math.floor(r() * COL.length)]!): Pieza[] {
  const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number) => L.push({ slot, g: prep(g, r()), tint, tile: 4 }); p(box(2.5, 0.72, 5, v3(0, 0.74, 0)), 'metal_painted', c); p(box(2.1, 0.62, 2.6, v3(0, 1.38, 0.2)), 'steel', 0x141c26); p(box(2.16, 0.12, 2.3, v3(0, 1.68, 0.2)), 'metal_painted', c); p(box(2.56, 0.2, 5.1, v3(0, 0.46, 0)), 'metal_plate', 0x585c60);
  for (const x of [-1.12, 1.12]) for (const z of [-1.55, 1.6]) p(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 10).rotateZ(Math.PI / 2).translate(x, 0.42, z), 'basalt', 0x303034); for (const x of [-0.86, 0.86]) L.push({ slot: 'fuego', g: prep(box(0.55, 0.2, 0.1, v3(x, 0.86, 2.54)), r()) }); return L;
}
/** Lona a rayas tensada sobre arcos, con el techo a 0 y su camión debajo. */
function lona(r: () => number, w: number, l: number, carpa: boolean): Pieza[] {
  const L: Pieza[] = [], N = Math.round(l / (carpa ? 5 : 3.2)), p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 3) => L.push({ slot, g: prep(g, r()), tint, tile }), H = carpa ? 7 : 2.6;
  for (let i = 0; i < N; i++) { const z = ((i + 0.5) / N - 0.5) * l, c = i % 2 ? 0xffffff : 0xff3a08, k = l / N; p(box(w, 0.22, k, v3(0, -0.11, z)), 'snow', c); for (const e of [-1, 1]) p(box(0.2, H, k, v3((e * w) / 2, -H / 2, z)), 'snow', c); }
  for (const e of [-1, 1]) { p(box(w, H, 0.2, v3(0, -H / 2, (e * l) / 2)), 'snow', 0xffa020); p(box(0.4, 0.3, l, v3((e * w) / 2, 0.02, 0)), 'metal_plate', 0xe0e0e0); L.push({ slot: 'glow2', g: prep(box(0.16, 0.16, l, v3(e * (w / 2 + 0.22), -0.3, 0)), r()) }, { slot: 'glow2', g: prep(box(w, 0.16, 0.16, v3(0, -0.3, e * (l / 2 + 0.2))), r()) }); }
  if (carpa) { for (const x of [-1, 1]) for (let z = -l / 2; z <= l / 2 + 1; z += l / 4) { p(box(0.9, 26, 0.9, v3(x * (w / 2 + 2), -4, z)), 'metal_painted', 0xd8d4c8, 5); L.push({ slot: 'glow', g: prep(new THREE.IcosahedronGeometry(0.9, 0).translate(x * (w / 2 + 2), 9.6, z), r()) }); } p(box(w + 14, 5, l + 14, v3(0, -H - 2.5, 0)), 'rust', 0xa08878, 9); }
  else { p(box(w + 0.3, 0.9, l + 0.6, v3(0, -H - 0.4, 0)), 'metal_plate', 0x6c7076, 5); p(box(w * 0.8, 2.6, 4, v3(0, -H + 0.7, -l / 2 - 2.6)), 'metal_painted', 0x2f6f8c, 5); p(box(w * 0.74, 1, 0.2, v3(0, -H + 1.2, -l / 2 - 4.6)), 'steel', 0x141c26); }
  return L;
}
/** Tren de `n` vagones a lo largo de x, con la cabina en x = 0 y el resto hacia `lado`. El origen, en el carril. */
function tren(r: () => number, lado: number, n: number, bajo: boolean, ancho: number): Pieza[] {
  const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 5) => L.push({ slot, g: prep(g, r()), tint, tile }), W = 5;
  for (let i = 0; i < n; i++) { const x0 = i * 23.4, xc = lado * (x0 + 11.4) ; p(box(22.8, 0.7, W * 0.8, v3(xc, 0.65, 0)), 'metal_plate', 0x4c5056); for (const e of [-8, 8]) for (const z of [-1.5, 1.5]) p(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 10).rotateX(Math.PI / 2).translate(xc + e, 0.5, z), 'basalt', 0x303034);
    if (bajo) { p(box(22.6, 0.6, W, v3(xc, 1.35, 0)), 'metal_painted', 0xd8a424); for (const z of [-1, 1]) L.push({ slot: 'fuego', g: prep(box(22.4, 0.18, 0.12, v3(xc, 1.35, (z * W) / 2 + z * 0.05)), r()) }); if (Math.abs(xc) > ancho / 2 + 14) for (const e of [-6, 2]) p(box(6, 2.4, 3.6, v3(xc + e, 2.85, 0)), 'metal_painted', COL[(i + 2) % 6]!); for (const e of [-9, -3, 3, 9]) for (const z of [-1, 1]) L.push({ slot: 'fuego', g: prep(box(1.7, 0.5, 0.16, v3(xc + e, 0.9, (z * W) / 2 + z * 0.06)), r()) }); }
    else { p(box(22.8, 1.7, W, v3(xc, 1.85, 0)), 'metal_painted', 0xc83a2a); p(box(22.6, 1.3, W - 0.2, v3(xc, 3.3, 0)), 'steel', 0x18222e, 4); p(box(22.8, 1.05, W, v3(xc, 4.47, 0)), 'metal_painted', 0xe8e0d0); p(box(22.2, 0.3, W * 0.7, v3(xc, 5.05, 0)), 'metal_plate', 0xa8a49c); for (const e of [-7, 0, 7]) p(box(4.4, 0.6, 2.4, v3(xc + e, 5.3, 0)), 'metal_plate', 0x787c80, 3); p(box(0.9, 4, W * 0.72, v3(xc + lado * 11.7, 2.7, 0)), 'basalt', 0x202224); for (const z of [-1, 1]) { p(box(22.8, 0.34, 0.1, v3(xc, 2.2, z * (W / 2 + 0.03))), 'metal_painted', 0xffc23a); for (const e of [-6.7, 6.7]) { p(box(2.7, 3.1, 0.12, v3(xc + e, 2.7, z * (W / 2 + 0.05))), 'metal_painted', 0xd8d4cc); for (const j of [-0.66, 0.66]) p(box(0.95, 1.5, 0.06, v3(xc + e + j, 3.2, z * (W / 2 + 0.13))), 'steel', 0x18222e, 2); } for (let j = 0; j < 7; j++) p(box(1.8, 0.7, 0.5, v3(xc - 9.4 + j * 3.1, 0.8, z * (W / 2 - 0.4))), 'metal_plate', 0x34383c, 2); } for (const z of [-1, 1]) for (let k = -4; k <= 4; k++) { p(box(0.4, 1.3, 0.2, v3(xc + k * 2.7, 3.3, (z * W) / 2 - z * 0.04)), 'metal_painted', 0xe8e0d0); if (k < 4) L.push({ slot: 'fuego', g: prep(box(1.5, 0.5, 0.06, v3(xc + k * 2.7 + 1.35, 3.5, (z * W) / 2 - z * 0.06)), r()) }); } }
  }
  if (!bajo) { p(box(1.6, 2.6, W - 0.6, v3(-lado * 0.3, 1.9, 0)), 'metal_painted', 0xffc23a); for (const z of [-1.5, 1.5]) L.push({ slot: 'fuego', g: prep(new THREE.SphereGeometry(0.55, 8, 6).translate(-lado * 1.1, 2.3, z), r()) }); p(box(3, 0.5, 0.5, v3(lado * 8, 5.6, 0)), 'metal_plate', 0x808488); }
  return L;
}

const monta: Propio = (t: Taller, q: Presta) => {
  const { lv, env } = t, cu = (env as any).cu as Curve, r = mulberry(6162), o = new Float64Array(12), sec = (n: string) => lv.sections.find((x) => x.name === n)!.s, coches = sec('Sobre los coches'), hunde = sec('Se hunde'), nudo = sec('El nudo'), obra = sec('El aparcamiento'), tres = sec('Tres trenes');
  const flotan = lv.blocks.filter((b) => TRASTOS.get(b.id) === 'balsa'), ref = flotan[2]!, AGUA = cu.at((ref.s0 + ref.s1) / 2, 0, ref.y0, o)[1]! - BAJO;
  /** Marco pegado a la pista: x a la derecha, y hacia arriba, -z adelante. */
  const marca = (s: number, x: number, y: number) => { cu.at(s, x, y, o, true); return new THREE.Matrix4().set(o[3]!, o[6]!, -o[9]!, o[0]!, o[4]!, o[7]!, -o[10]!, o[1]!, o[5]!, o[8]!, -o[11]!, o[2]!, 0, 0, 0, 1); };
  const suelto = (L: Pieza[], M: M4, n: string, sombra = true) => { const m = t.gigante(L, M, { poda: false, sombra: false })!; m.name = n; m.castShadow = sombra; m.frustumCulled = false; return m; };
  const junta = (L: Pieza[], M: M4, s: number) => { for (const e of L) e.g.applyMatrix4(M); t.trozo(s).push(...L); };
  const mallas: THREE.Mesh[] = [], pon = (g: THREE.BufferGeometry, m: THREE.Material, n: string) => { const e = new THREE.Mesh(g, m); e.name = n; e.frustumCulled = false; e.matrixAutoUpdate = false; e.castShadow = e.receiveShadow = false; t.root.add(e); mallas.push(e); return e; };

  // --- el agua, en anillos que se van abriendo
  { const P: number[] = [], I: number[] = [], N = 48, R = [0, 60, 160, 400, 1000, 2600, 6000]; R.forEach((q2, j) => { for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; P.push(Math.cos(a) * q2, 0, Math.sin(a) * q2); if (j && i) { const b = j * (N + 1) + i, c = b - N - 1; I.push(b, c, b - 1, c, c - 1, b - 1); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); pon(g, piel(), 'inundada'); }

  // --- el gran momento, en su fichero: la torre que cae al agua, la ola que levanta, la manga que te envuelve y las cascadas de la salida
  const TO = new TorreOla(t, q, { at: sec('La torre') + 500, hunde, coches, agua: AGUA, suelto, bus, coche });
  // el crucero encallado junto a la calle inundada: lo dejó ahí la crecida
  const Mc = marca(sec('La avenida') + 330, 0, 0), MC = (() => { const F = v3(-Mc.elements[8]!, 0, -Mc.elements[10]!).normalize(), D = v3().crossVectors(F, v3(0, 1, 0)); return new THREE.Matrix4().makeBasis(D, v3(0, 1, 0), F.clone().negate()).setPosition(v3(Mc.elements[12]!, AGUA, Mc.elements[14]!).addScaledVector(D, -74)); })(), MCI = MC.clone().invert();
  { const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 9, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel }), casco = new THREE.Shape(); casco.moveTo(-17, 120).lineTo(17, 120).lineTo(17, -70).quadraticCurveTo(15, -112, 0, -142).quadraticCurveTo(-15, -112, -17, -70).lineTo(-17, 120);
    const capa = (k: number, y: number, h: number, slot: string, tint: number) => p(new THREE.ExtrudeGeometry(casco, { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(Math.PI / 2).scale(k, 1, k).translate(0, y + h, 0), slot, tint); capa(0.94, -14, 16, 'rust', 0xb06a50); capa(0.98, 2, 5, 'metal_painted', 0x284a78); capa(1, 7, 13, 'metal_painted', 0xffffff); capa(1.02, 20, 1.2, 'metal_painted', 0xff6a30);
    for (let i = 0; i < 7; i++) { const l = 196 - i * 16, w = 31 - i * 1.6, y = 21 + i * 4.4; p(box(w, 3.3, l, v3(0, y + 1.6, 14)), 'steel', 0x3a5068, 6, 6); p(box(w + 2.4, 1.1, l + 3, v3(0, y + 3.8, 14)), 'metal_painted', 0xffffff); for (let z = -l / 2; z <= l / 2; z += 7) for (const e of [-1, 1]) p(box(0.7, 3.4, 1.6, v3((e * w) / 2, y + 1.6, z + 14)), 'metal_painted', 0xffffff); }
    for (const z of [16, 52]) { p(new THREE.CylinderGeometry(5, 7, 24, 14).scale(0.8, 1, 1.3).translate(0, 62, z), 'metal_painted', 0xff5a24); p(new THREE.CylinderGeometry(5.3, 5.3, 5, 14).scale(0.8, 1, 1.3).translate(0, 74, z), 'metal_painted', 0x202428); } p(box(0.9, 30, 0.9, v3(0, 66, -40)), 'metal_painted', 0xffffff); for (let z = -60; z < 100; z += 20) for (const e of [-1, 1]) p(box(3, 2.6, 9, v3(e * 18.4, 17.5, z)), 'metal_painted', 0xff7a30, 4);
    t.gigante(L, MC.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.05, 0.05, 0.16))), { con: 32 }); }
  // --- la noria, en el ojo del nudo: medio hundida y girando con el viento
  const ojo = v3(); { let n = 0; for (let s = nudo + 140; s < nudo + 140 + 667; s += 23) { cu.at(s, 0, 0, o); ojo.x += o[0]!; ojo.z += o[2]!; n++; } ojo.multiplyScalar(1 / n); } cu.at(nudo - 300, 0, 0, o); const RN = 64, An = Math.atan2(o[0]! - ojo.x, o[2]! - ojo.z), Mn = T(ojo.x, AGUA + 56, ojo.z).multiply(RY(An));
  const noria = (() => { const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 5) => L.push({ slot, g: prep(g, r()), tint, tile }); for (const z of [-4, 4]) { p(new THREE.TorusGeometry(RN, 0.9, 6, 56).translate(0, 0, z), 'metal_painted', 0xf0ece0); p(new THREE.TorusGeometry(RN * 0.8, 0.5, 5, 56).translate(0, 0, z), 'metal_painted', 0xf0ece0); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, b = a + Math.PI / 28; p(beam(v3(Math.cos(a) * 5, Math.sin(a) * 5, z), v3(Math.cos(a) * RN, Math.sin(a) * RN, z), 0.42), 'metal_painted', 0xf0ece0); p(beam(v3(Math.cos(a) * RN * 0.8, Math.sin(a) * RN * 0.8, z), v3(Math.cos(b) * RN, Math.sin(b) * RN, z), 0.36), 'metal_painted', 0xc83a2a); } }
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, x = Math.cos(a) * RN, y = Math.sin(a) * RN; p(box(5.4, 5.6, 5.4, v3(Math.cos(a) * (RN + 4), Math.sin(a) * (RN + 4), 0), new THREE.Euler(0, 0, a)), 'metal_painted', COL[i % 6]!); L.push({ slot: 'fuego', g: prep(box(5.6, 1.6, 5.6, v3(Math.cos(a) * (RN + 4), Math.sin(a) * (RN + 4), 0), new THREE.Euler(0, 0, a)), r()) }); p(beam(v3(x, y, -4), v3(x, y, 4), 0.7), 'metal_plate', 0xa0a4a8); L.push({ slot: i % 2 ? 'glow' : 'glow2', g: prep(new THREE.IcosahedronGeometry(0.9, 0).translate(x, y, 5), r()) }); } p(new THREE.CylinderGeometry(5, 5, 13, 16).rotateX(Math.PI / 2), 'metal_painted', 0xc83a2a); return suelto(L, Mn, 'noria', false); })();
  { const L: Pieza[] = []; for (const z of [-9, 9]) for (const e of [-1, 1]) L.push({ slot: 'metal_painted', g: prep(beam(v3(0, 0, z), v3(e * 34, -80, z * 2), 3), r()), tint: 0xe8e4d8, tile: 7 }); L.push({ slot: 'metal_plate', g: prep(new THREE.CylinderGeometry(2.4, 2.4, 22, 12).rotateX(Math.PI / 2), r()), tint: 0x909498 }); t.gigante(L, Mn, { con: 31, poda: false }); }

  // --- el puente partido: cruza por encima del arranque, con el vano del centro caído y el sol por el hueco
  const Mp = marca(sec('Paso a nivel') + 262, 0, 0), MP = (() => { const F = v3(-Mp.elements[8]!, 0, -Mp.elements[10]!).normalize(), D = v3().crossVectors(F, v3(0, 1, 0)); return new THREE.Matrix4().makeBasis(D, v3(0, 1, 0), F.clone().negate()).setPosition(Mp.elements[12]!, Mp.elements[13]!, Mp.elements[14]!).multiply(RY(0.3)); })(), MPI = MP.clone().invert();
  { const L: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 8, panel = 0) => L.push({ slot, g: prep(g, r()), tint, tile, panel }), hon = MP.elements[13]! - AGUA + 20, ROJO = 0xd8543a, Y = 40; for (const e of [-1, 1]) {
      for (const z of [-9, 9]) { p(box(6, hon + 130, 5, v3(e * 96, (130 - hon) / 2, z)), 'metal_painted', ROJO, 8, 7); for (let i = 1; i < 10; i++) { const x = 96 - i * 7.4, X2 = 96 + i * 17; p(beam(v3(e * 95, 128 - i * 3, z), v3(e * x, Y - (96 - x) * 0.09, z), 0.5), 'metal_plate', 0xd8d4c8); p(beam(v3(e * 97, 128 - i * 3, z), v3(e * X2, Y, z), 0.5), 'metal_plate', 0xd8d4c8); } }
      for (const y of [8, 70, 122]) p(box(5, 5, 18, v3(e * 96, y, 0)), 'metal_painted', ROJO, 8); p(box(170, 3, 20, v3(e * 181, Y, 0)), 'concrete', 0xb4aca0, 8, 7); p(box(72, 3, 20, v3(e * 60.5, Y - 3.2, 0), new THREE.Euler(0, 0, e * 0.09)), 'concrete', 0xb4aca0, 8, 7);
      for (const z of [-10, 10]) { p(box(170, 1.6, 0.6, v3(e * 181, Y + 2.2, z)), 'metal_painted', ROJO); p(box(72, 1.6, 0.6, v3(e * 60.5, Y - 1, z), new THREE.Euler(0, 0, e * 0.09)), 'metal_painted', ROJO); }
      for (let i = 0; i < 9; i++) { const z = (i / 8 - 0.5) * 18; p(beam(v3(e * 26, Y - 6.4, z), v3(e * (15 + r() * 8), Y - 8 - r() * 9, z + (r() - 0.5) * 4), 0.35), 'rust', 0xa88468, 5); } p(box(5, 24, 5, v3(e * 262, -hon / 2 + 10, 0)), 'concrete', 0xb4aca0); }
    t.gigante(L, MP, { con: 33 }); }

  // --- la ciudad: manzanas en cuadrícula, con calles de agua entre medias
  const eje: P3[] = []; for (let s = -100; s < lv.length + 1100; s += 24) { cu.at(s, 0, 0, o); eje.push(v3(o[0], o[1], o[2])); } const v0 = eje[9]!, vis = v3(ojo.x - v0.x, 0, ojo.z - v0.z), vl = vis.length(), X = eje.map((p) => p.x), Z = eje.map((p) => p.z), cerca = (x: number, z: number) => { let d = 1e9, y = 0; for (const p of eje) { const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; y = p.y; } } return [d, y] as const; };
  const EP: number[] = [], EU: number[] = [], EI: number[] = [], e4 = v3(); /* la espuma de los pies */
  const G = 96; for (let x = Math.min(...X) - 720; x < Math.max(...X) + 720; x += G) for (let z = Math.min(...Z) - 900; z < Math.max(...Z) + 500; z += G) {
    const px = x + (r() - 0.5) * 22, pz = z + (r() - 0.5) * 22, [d, y] = cerca(px, pz); const dn = Math.hypot(px - ojo.x, pz - ojo.z), pt = v3(px, AGUA, pz).applyMatrix4(TO.I), pc = v3(px, AGUA, pz).applyMatrix4(MCI), pp = v3(px, AGUA, pz).applyMatrix4(MPI), av = ((px - v0.x) * vis.x + (pz - v0.z) * vis.z) / vl, claro = av > 0 && av < vl && Math.abs((px - v0.x) * vis.z - (pz - v0.z) * vis.x) / vl < 95; // la línea por la que se ve la noria desde el arranque
    if (dn < 112 || (Math.abs(pp.x) < 285 && Math.abs(pp.z) < 52) || TO.despeja(pt.x, -pt.z) || (pc.x > -48 && pc.x < 48 && pc.z > -170 && pc.z < 150) || d < 58 || d > 900 || (d > 480 && r() < 0.3)) continue;
    const w = Math.min(62, 30 + r() * 34, (d - 34) * 1.2), D = Math.min(62, 30 + r() * 34, (d - 34) * 1.2), alto = claro ? 30 : Math.max(26, d < 130 ? (y - AGUA) * (0.45 + r() * 0.6) + 20 + r() * 70 : 60 + r() * r() * 300 + (d > 300 ? 60 : 0)), M = T(px, AGUA, pz).multiply(RY((r() - 0.5) * 0.24)); if (r() < 0.09) M.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)));
    if (d < 330) { const b = EP.length / 3, a = 6 + r() * 5; for (const [k, u] of [[0.7, 0], [a, 1]] as const) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { e4.set(i * (w / 2 + k), 0, j * (D / 2 + k)).applyMatrix4(M); EP.push(e4.x, AGUA + 0.3, e4.z); EU.push(u, 0); } for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; EI.push(b + i, b + j, b + 4 + i, b + j, b + 4 + j, b + 4 + i); } }
    t.gigante(torre(r, alto, w, D, r() < 0.4, d < 135 ? 0 : d < 310 ? 1 : 2), M, { con: 100 + Math.floor((z - Math.min(...Z) + 900) / 440) * 20 + Math.floor((x - Math.min(...X) + 720) / 440) });
  }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(EP, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(EU, 2)); g.setIndex(EI); g.computeVertexNormals(); pon(g, rompiente(), 'espuma al pie de las fachadas').renderOrder = 1; }


  // --- pilares de la autopista hasta el agua
  for (let s = 30; s < lv.length + 60; s += 52) { if (s > hunde - 20 && s < coches + 500) continue; const M = t.marco(s), y = M.elements[13]!, h = y - AGUA; if (h < 7) continue; const L: Pieza[] = [{ slot: 'concrete', g: prep(box(7, h + 14, 5, v3(0, -h / 2 - 12.5, 0)), r()), tint: 0xb4aca0, tile: 9, panel: 8 }, { slot: 'concrete', g: prep(box(25, 3, 6, v3(0, -5.6, 0)), r()), tint: 0xa8a298, tile: 8 }, { slot: 'moss', g: prep(box(7.8, 6, 5.8, v3(0, -h + 1, 0)), r()), tint: 0x4c5a3c, tile: 6 }]; for (const e of L) e.g.applyMatrix4(M); if (!L.some((e) => t.pisa(e.g, 1))) t.trozo(s).push(...L); }

  // --- vías que cruzan, con su viaducto, y los trenes
  interface Tren { m: THREE.Mesh; b: Block; M: M4; brazo: THREE.Mesh | null; B: M4; giro: number; luz: THREE.Mesh[] } const trenes: Tren[] = [];
  for (const b of lv.blocks) { const k = TRASTOS.get(b.id); if (k !== 'tren' && k !== 'bajo') continue; const s = (b.s0 + b.s1) / 2, y = b.y0 - b.th, M = marca(s, 0, y), L: Pieza[] = [], lado = LADOS.get(b.id)!, H = cu.at(s, 0, y, o)[1]! - AGUA; const p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 6) => L.push({ slot, g: prep(g, r()), tint, tile });
    for (const z of [-0.9, 0.9]) p(box(440, 0.14, 0.24, v3(0, 0.05, z)), 'steel', 0xf0f0f0); for (const e of [-1, 1]) { p(box(200, 2.4, 9, v3(e * 118, -1.3, 0)), 'concrete', 0xa09a90, 8); p(box(200, 1, 0.5, v3(e * 118, 0.3, 4.4)), 'metal_plate', 0x788088); for (let x = 34; x < 220; x += 44) { p(box(4, H + 24, 6, v3(e * x, -H / 2 - 14, 0)), 'concrete', 0xa09a90, 8); p(box(0.6, 11, 0.6, v3(e * x, 5, 4)), 'metal_plate', 0x606870); p(box(0.5, 0.5, 5, v3(e * x, 10, 2)), 'metal_plate', 0x606870); } p(box(200, 0.16, 0.16, v3(e * 118, 8.6, 0)), 'metal_plate', 0x303438); }
    junta(L, M, s);
    const x0 = lado < 0 ? b.x1 : b.x0, m = suelto(tren(r, lado, 8, k === 'bajo', 40), M.clone().multiply(T(k === 'bajo' ? -lado * 26 : x0, 0, 0)), 'tren');
    // barrera del lado que se cierra, 40 m antes: dos focos que parpadean y un brazo que baja
    const B = marca(b.s0 - 34, lado * 16.4, y), Q: Pieza[] = [{ slot: 'metal_painted', g: prep(box(0.8, 6, 0.8, v3(0, 3, 0)), 0.3), tint: 0xffc23a }, { slot: 'metal_plate', g: prep(box(3.4, 1.8, 0.5, v3(0, 6.6, 0)), 0.4), tint: 0x202428 }]; for (const a of [-0.8, 0.8]) { Q.push({ slot: 'metal_painted', g: prep(box(3.8, 0.7, 0.24, v3(0, 9, 0), new THREE.Euler(0, 0, a)), 0.2), tint: 0xf0f0f0 }); } junta(Q, B, b.s0 - 34);
    const luz = [-0.85, 0.85].map((x) => suelto([{ slot: 'fuego', g: prep(new THREE.CylinderGeometry(0.72, 0.72, 0.3, 14).rotateX(Math.PI / 2).translate(x, 6.6, 0.4), 0.5) }], B, 'foco', false)), W = k === 'bajo' ? 32 : b.x1 - b.x0 - 12, br: Pieza[] = []; for (let i = 0; i < W / 2; i++) br.push({ slot: i % 2 ? 'metal_painted' : 'fuego', g: prep(box(2, 0.4, 0.3, v3(-lado * (1.5 + i * 2), 0, 0)), 0.4), tint: 0xffffff });
    const B2 = B.clone().multiply(T(0, 1.15, 0)), brazo = suelto(br, B2, 'brazo', false); trenes.push({ m, b, M: m.matrix.clone(), brazo, B: B2, giro: -lado, luz });
  }

  // --- lo que se pisa y se esquiva: coches, balsas, lonas y pilares
  const flota: { m: THREE.Mesh; b: Block; M: M4; f: number; luz?: THREE.Mesh }[] = [], fijo: Record<string, true> = { lona: true, carpa: true, balsa: true };
  for (const b of lv.blocks) { const k = TRASTOS.get(b.id); if (!k) continue; const s = (b.s0 + b.s1) / 2, x = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, l = b.s1 - b.s0;
    if (k === 'coche') junta(coche(r), marca(s, x, b.y0 - b.th).multiply(RY((r() - 0.5) * 0.3)), s);
    else if (k === 'pilar') junta([{ slot: 'concrete', g: prep(box(w, 22, l, v3(0, 7, 0)), r()), tint: 0xb4aca0, tile: 8 }, { slot: 'metal_painted', g: prep(box(w + 0.3, 1.4, l + 0.3, v3(0, 1.8, 0)), r()), tint: 0xffc23a }, { slot: 'fuego', g: prep(box(w + 0.4, 0.3, l + 0.4, v3(0, 3, 0)), r()) }], marca(s, x, b.y0 - b.th), s);
    else if (fijo[k]) { const M = marca(s, x, b.y0), m = suelto(k === 'balsa' ? balsa(r, w, l) : lona(r, w, l, k === 'carpa'), M, k); const luz = k !== 'balsa' ? undefined : suelto([-1, 1].flatMap((e) => [0, 1].map((j) => ({ slot: 'fuego', g: prep(box(1.5, 0.7, 0.5, v3(e * (w / 2 - 1.1), 0.42, l / 2 - 0.5 - j * (l - 1))), 0.5) }))), M, 'emergencia', false); flota.push({ m, b, M, f: r() * 6, luz }); }
  }
  // coches y autobuses a la deriva, lejos de la ruta, para que el campo de techos no tenga borde
  for (let i = 0; i < 90; i++) { const s = coches - 60 + r() * 560, d = (r() < 0.5 ? -1 : 1) * (24 + r() * r() * 150); cu.at(s, d, 0, o); junta(r() < 0.6 ? bus(r, 0, 0, 9 + r() * 6, 3, COL[Math.floor(r() * 6)]!) : coche(r), T(o[0]!, AGUA + (r() < 0.6 ? 0.9 : 0.2), o[2]!).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 0.35, r() * 6, (r() - 0.5) * 0.3))), s); }

  // --- el aparcamiento: plantas horizontales a los lados y techo que sube con la rampa
  { const fin = tres - 6, Y0 = t.marco(obra + 100).elements[13]!, L: [Pieza[], M4, number][] = []; for (let s = obra + 100, i = 0; s < fin; s += 13, i++) { const M = t.marco(s), y = M.elements[13]!, Q: Pieza[] = [], p = (g: THREE.BufferGeometry, slot: string, tint: number, tile = 8, panel = 0) => Q.push({ slot, g: prep(g, r()), tint, tile, panel }); for (const e of [-1, 1]) { for (let h = -3; h < 9; h++) { const v = Y0 + h * 7 - y; if (v < -26 || v > 26) continue; p(box(26, 0.9, 13.4, v3(e * 32, v, 0)), 'concrete', 0xc0b8ac); if (i % 2) { p(box(1.8, 7, 1.8, v3(e * 21, v + 3.5, 0)), 'concrete', 0xd0c8bc); p(box(2, 1.3, 2, v3(e * 21, v + 1.2, 0)), 'metal_painted', 0xffc23a); } else if (r() < 0.6) Q.push(...coche(r).map((c) => ({ ...c, g: c.g.applyMatrix4(T(e * (24 + r() * 3), v + 0.5, 0).multiply(RY(e * 1.5))) }))); if (i % 3 === 0) Q.push({ slot: 'fuego', g: prep(box(5, 0.16, 0.4, v3(e * 26, v - 0.6, 0)), r()) }); } } if (i % 3 !== 2) p(box(92, 1.4, 13.4, v3(0, 19, 0)), 'concrete', 0xa8a094); p(box(3, 2.4, 3, v3(-20, 17.4, 0)), 'concrete', 0xc0b8ac); if (i % 4 === 0) p(box(40, 1.6, 1.4, v3(0, 17.6, 0)), 'concrete', 0xc0b8ac); L.push([Q, M, s]); } for (const [Q, M, s] of L) junta(Q, M, s); }

  bandadas(t, [[260, -70, 20, 50], [1300, 90, 10, 60], [hunde - 60, 60, 20, 60], [coches + 300, -90, 40, 70], [tres + 300, 70, 10, 60], [lv.length - 100, 0, 40, 80]]);
  for (let s = 200; s < lv.length + 700; s += 330) for (const d of [-1, 1]) { if (s > sec('La torre') + 100 && s < sec('La torre') + 1500) continue; /* un banco de bruma cortaba la ola en línea recta */ const p = v3().setFromMatrixPosition(t.marco(s, d * t.entre(120, 380))); p.y = AGUA + 14; t.bruma(p, 620, 60, 0.42); }

  // --- cada fotograma
  let antes = 0, tac = 0, pisado = -1, ts = 0; const off = new THREE.Matrix4(), ag = v3(), BLANCO = new THREE.Color(0.6, 0.58, 0.58), pasa = (s: number, m: number) => s - antes < 60 && antes < m && s >= m;
  const chorro = (p: P3, n: number, v: number, z: number, vida = 1.4) => q.polvo.P.emit({ p, n, v: v3(0, v, 0), vel: v * 0.5, spread: 1, color: BLANCO, alpha: 0.55, size: z, life: vida, grav: 24, drag: 0.7 });
  // el armazón de la calzada: solo el tramo en el que vas y el siguiente llevan la malla completa y dan sombra; las otras vueltas del nudo, la ligera
  let pares: { m: THREE.Mesh; l: THREE.Mesh; s: number }[] | null = null; const empareja = () => { const H: THREE.Mesh[] = [], X = new Map<unknown, THREE.Mesh>(); let R0: THREE.Object3D = t.root; while (R0.parent) R0 = R0.parent; R0.traverse((q2: any) => { /* drones, mástiles y armazón de las losas sueltas: la sombra ya la da la losa */ if (q2.isMesh && (/^(drone|banner_pole)$/.test(q2.userData.pieza ?? '') || (q2.matrixAutoUpdate !== false && String(q2.material.name).startsWith('kit|12896982')))) q2.castShadow = q2.userData.sh = false; if (q2.isMesh && q2.userData.par && q2.userData.sh !== undefined) H.push(q2); }); const L: NonNullable<typeof pares> = []; for (const m of H) { const k = m.geometry.attributes.position, z = X.get(k); if (!z) { X.set(k, m); continue; } const [a, b] = m.userData.par > 0 ? [m, z] : [z, m]; ag.fromBufferAttribute(k as THREE.BufferAttribute, 0); let me = 0, md = 1e9; for (let u = 0; u < lv.length + 100; u += 10) { cu.at(u, 0, t.hy(Math.min(u, lv.length)), o); const e = Math.hypot(o[0]! - ag.x, (o[1]! - ag.y) * 2, o[2]! - ag.z); if (e < md) { md = e; me = u; } } L.push({ m: a, l: b, s: Math.floor(me / 220) * 220 }); } return L; };
  return { mueve: (s, seg, cam) => {
    if (!pares) { const L = empareja(); if (L.length) pares = L; } else for (const e of pares) { const cerca2 = s > e.s - 170 && s < e.s + 300, b = e.m.geometry.boundingSphere!, junto = b.center.distanceTo(cam) - b.radius < 90; e.m.userData.sh = e.l.userData.sh = cerca2; e.m.userData.par = cerca2 || !junto ? 1 : -1; e.l.userData.par = -e.m.userData.par; }
    uCen.value.set(cam.x, AGUA, cam.z); const st = q.estado(), dt = Math.min(0.05, Math.max(0, seg - ts)); ts = seg;
    for (const e of trenes) { const d = e.b.s0 - s; e.m.visible = d < 900 && d > -60; e.m.castShadow = d < 320; const v = d < 900 && d > -60; e.brazo!.visible = v; const on = d < 460, par = Math.floor(seg * 3) % 2; e.luz.forEach((z, i) => { z.visible = v && on && i === par; }); if (!v) continue;
      const x = st ? blockOffset(lv, st, e.b).x : 0; e.m.matrix.copy(e.M).multiply(off.makeTranslation(x, 0, 0)); e.m.matrixWorldNeedsUpdate = true; const k = Math.max(1 - sm(440, 330, d), sm(66, 40, d)); /* y sube otra vez cuando llega la nave: bajada pasaba pegada a la cámara */  e.brazo!.matrix.copy(e.B).multiply(off.makeRotationZ(e.giro * k * 1.35)); e.brazo!.matrixWorldNeedsUpdate = true;
      const l = LADOS.get(e.b.id)!; if (on && d > 0 && seg - tac > 0.33) { tac = seg; q.suena('campana', l * 0.7, Math.max(6, d * 0.12)); } if (e.b.trigger && pasa(s, e.b.s0 - 300)) q.suena('bocina', l * 0.8, 24); if (e.b.trigger && pasa(s, e.b.s0 - 90)) { q.suena('ram', l * 0.5, 14); q.tiembla(0.35); }
      if (dt && Math.abs(x) > 1 && Math.abs(x) < 120) { ag.set(0, 0.5, 2.4).applyMatrix4(e.m.matrix); q.polvo.P.emit({ p: ag, n: 420 * dt, v: v3(0, 5, 0), vel: 12, spread: 1, color: CHISPA, size: 0.16, life: 0.7, grav: 24, drag: 0.5, stretch: 0.03 }); } }
    for (const e of flota) { const d = e.b.s0 - s, v = d < 850 && d > -160; e.m.visible = v; e.m.castShadow = d < 260; if (e.luz) e.luz.visible = d < 150 && d > 0 && seg * 2.6 % 1 < 0.55; if (!v) continue; const w = Math.sin(seg * 1.1 + e.f); let y = w * 0.1, a = w * 0.008; if (st && e.b.trigger) { const m = st.marks.find((z) => z[0] === e.b.id); if (m) { const u = Math.max(0, st.t - m[1]); y -= u < 1.1 ? u * 0.18 : 0.2 + (u - 1.1) * 5 + (u - 1.1) ** 2 * 3; a += sm(0.8, 3, u) * 0.4; } } e.m.matrix.copy(e.M).multiply(off.makeRotationX(a)).multiply(T(0, y, 0)); e.m.matrixWorldNeedsUpdate = true; if (e.luz) { e.luz.matrix.copy(e.m.matrix); e.luz.matrixWorldNeedsUpdate = true; } }
    if (st && st.ground !== pisado) { pisado = st.ground; const k = TRASTOS.get(pisado); if (k === 'balsa') { q.suena('escarcha', 0, 6); for (const x of [-1, 1]) { const b = lv.blocks[pisado]!; cu.at(s + 6, x < 0 ? b.x0 - 1 : b.x1 + 1, b.y0 - 1, o); chorro(ag.set(o[0]!, o[1]!, o[2]!), 120, 11, 1.3, 0.9); } } else if (k === 'lona' || k === 'carpa') { q.suena('resonante', 0, 3); q.empuja(3); } }
    noria.visible = s > nudo - 1900 && s < coches + 900; noria.matrix.copy(Mn).multiply(off.makeRotationZ(seg * 0.07)); noria.matrixWorldNeedsUpdate = true;
    TO.mueve(s, seg, cam, dt);
    antes = s;
  }, tira: () => { TO.tira(); for (const m of mallas) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } } };
};
export default monta;
