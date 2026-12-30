// La cumbre: templo sobre un mar de nubes al salir el sol. Las columnas del guion (bloques `propio`) están de pie, se vencen hacia delante según el metro de la nave y, caídas, son la pista.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Block } from '../sim/types.ts';
import { blockOffset } from '../sim/sim.ts';
import { ARQ } from '../render/arquitectura.ts';
import type { Taller } from '../render/caida.ts';
import { escultura } from '../render/esculturas.ts';
import { uFogCol, uFogSun, uSun } from '../render/environment.ts';
import { Manga } from '../render/manga.ts';
import { HONGO, HUMO, Nubarron, RACIMO } from '../render/nubarron.ts';
import { box, prep, v3 } from '../render/mega.ts';
import type { Propio, Sitio } from '../render/propio.ts';
import { shared } from '../render/shared.ts';
const { cameraPosition, dot, float, length, max, mix, mx_noise_float, normalize, positionWorld, pow, smoothstep, time, vec3 } = TSL as any;
type Pieza = Parameters<Taller['gigante']>[0][number];
const PIEDRA = 0xffe2bc, sube = (k: number) => Math.max(0, Math.min(1, k)), ALTO = 26;

export const sitio: Sitio = {
  cielo: 0, sin: ['vistas', 'siembra'], piezas: [...new Set(Object.values(ARQ.sillares!).flatMap((q: any) => q.piezas ?? q.pieza ?? []))] as string[],
  look: { arq: 'sillares', line: 0xc4f0ff, sun: [-0.62, 0.24, -0.75], sunCol: 0xffb274, sunI: 13, zenith: 0x2a5cae, fog: 0x9aa6d8, fogSun: 0xffb884, fogD: 0.00045, fogH: 0.004, fogBase: -80, weather: 'motes', acts: [{ at: 0, sunCol: 0xff9460, sunI: 9, fogSun: 0xff9a70, fog: 0x7f86c4 }, { at: 0.45 }, { at: 1, sunCol: 0xffd6a0, sunI: 16, fogSun: 0xffd0a0 }] },
};

const cilindro = (r0: number, r1: number, L: number, d: number, y: number, n = 20) => new THREE.CylinderGeometry(r0, r1, L, n, 1).rotateX(-Math.PI / 2).translate(0, y, -d - L / 2);
/** Pinta en los vértices el hueco de las estrías (oscuro) y los cantos (gastados). */
const vetea = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number) => { const p = g.attributes.position!, c = g.attributes.color!; for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.setX(i, 1 - 0.5 * k); c.setY(i, 0.85 - 0.7 * k); } return g; };
/** Fuste estriado de pie, de y = 0 a L: veinte canales, algo de panza y juntas entre tambores. */
function fuste(R: number, L: number, rnd: number, juntas = 5): THREE.BufferGeometry {
  const N = 20, S = N * 4, F = juntas * 3, g = new THREE.CylinderGeometry(1, 1, L, S, F, true).translate(0, L / 2, 0), p = g.attributes.position!, honda = (a: number) => Math.pow(Math.abs(Math.sin((a * N) / 2)), 0.7);
  for (let i = 0; i < p.count; i++) { const f = Math.floor(i / (S + 1)), k = f % 3, y = Math.min(L, Math.max(0, (Math.floor(f / 3) * L) / juntas + (k === 1 ? 0.35 : k === 2 ? L / juntas - 0.35 : 0))), a = ((i % (S + 1)) / S) * Math.PI * 2, u = y / L, q = R * (1 - 0.16 * u * u) * (k ? 1 : 0.95) * (1 - 0.085 * honda(a)); p.setXYZ(i, Math.sin(a) * q, y, Math.cos(a) * q); }
  g.computeVertexNormals(); return vetea(prep(g, rnd, false), (x, _y, z) => { const h = honda(Math.atan2(x, z)); return h * h * h * 0.7; });
}
/** Capitel de hojas con su ábaco y sus volutas, y basa de dos toros. Devuelve las piezas de una columna entera de pie. */
function columnaEntera(R: number, L: number, rnd: number, tint = 0xfff0dc): Pieza[] {
  const P: Pieza[] = [{ slot: 'concrete', g: fuste(R, L, rnd, Math.max(4, Math.round(L / 11))), tint, tile: 9 }], pon = (slot: string, g: THREE.BufferGeometry, c = tint, tile = 6, liso = true) => P.push({ slot, g: prep(g, rnd, liso), tint: c, tile });
  for (const [y, k] of [[0, 1.32], [R * 0.42, 1.16]] as const) pon('concrete', new THREE.TorusGeometry(R * k * 0.84, R * 0.27, 8, 28).rotateX(Math.PI / 2).translate(0, y - R * 0.1, 0), tint, 6, false); pon('concrete', box(R * 2.9, R * 0.5, R * 2.9, v3(0, -R * 0.6, 0)), 0xe6d2b4);
  const h = R * 2, S = 48, F = 10, g = new THREE.CylinderGeometry(1, 1, h, S, F, true).translate(0, L + h / 2, 0), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) { const f = 1 - Math.floor(i / (S + 1)) / F, a = ((i % (S + 1)) / S) * Math.PI * 2, piso = f < 0.5 ? f * 2 : f * 2 - 1, hoja = Math.abs(Math.cos(a * 4 + (f < 0.5 ? 0 : Math.PI / 2))), q = R * (0.86 + 0.34 * f * f + (0.1 + 0.26 * piso * piso) * hoja * (piso < 0.98 ? 1 : 0.4)); p.setXYZ(i, Math.sin(a) * q, L + f * h, Math.cos(a) * q); }
  g.computeVertexNormals(); P.push({ slot: 'concrete', g: vetea(prep(g, rnd, false), (x, _y, z) => Math.max(0, 1 - (Math.hypot(x, z) / R - 0.86) * 2.4)), tint, tile: 5 });
  pon('brass', new THREE.CylinderGeometry(R * 0.93, R * 0.93, R * 0.22, 28).translate(0, L, 0), 0xffd890); pon('concrete', box(R * 2.9, R * 0.42, R * 2.9, v3(0, L + h + R * 0.2, 0)), 0xffecd0);
  for (let k = 0; k < 4; k++) pon('concrete', new THREE.TorusGeometry(R * 0.3, R * 0.13, 6, 14).rotateY(Math.PI / 4).translate(R * 1.24, L + h * 0.84, R * 1.24).rotateY((k * Math.PI) / 2), tint, 4, false);
  return P;
}
/** Mármol de cantera, sin el musgo que el mundo pone en lo que mira al cielo. */
const marmol = (m: THREE.Mesh) => { const a = m.geometry.attributes.aSlot!, c = m.geometry.attributes.aMore!; for (let i = 0; i < a.count; i++) { if (a.getW(i) >= 1) continue; a.setZ(i, Math.max(0.11, a.getZ(i))); if (a.getX(i) === 5) c.setXYZ(i, c.getX(i) * 4.6, c.getY(i) * 4.2, c.getZ(i) * 3.6); } return m; };
/** Columna tumbada: nace en el origen, va hacia -z y se pisa en y = 0. Fuste a tambores, basa, capitel y una senda plana con el filo encendido. */
function tumbada(b: Block, r: () => number): Pieza[] {
  const L = b.s1 - b.s0, W = b.x1 - b.x0, R = W * 0.56, y = -R - 0.15, P: Pieza[] = [], pon = (slot: string, g: THREE.BufferGeometry, tint = 0xfff2dc, tile = 9) => P.push({ slot, g: prep(g, r()), tint, tile }), n = Math.round(L / 13);
  { const g = fuste(R, L, r(), n); g.rotateX(-Math.PI / 2).translate(0, y, 0); P.push({ slot: 'concrete', g, tint: 0xfff0dc, tile: 9 }); }
  pon('brass', cilindro(R * 1.16, R * 1.16, 2.4, 3, y - R * 0.2)); pon('brass', cilindro(R * 1.16, R * 1.16, 2.4, L - 8, y - R * 0.2));
  // la senda: losas de dos en dos, a tresbolillo, con la junta honda y algún tachón de bronce
  for (let i = 0; i < n * 3; i++) for (const d of [-1, 1]) { const a = Math.min(L - 0.6, Math.max(0.6, ((i + (d > 0 ? 0.5 : 0)) * L) / n / 3)), z = Math.min(L - 0.4, a + L / n / 3 - 0.3); if (z - a > 0.5) pon('concrete', box(W / 2 - 0.35, 3.4, z - a, v3((d * W) / 4, -1.7 - r() * 0.05, -(a + z) / 2)), [0xffe6c4, 0xf0d2a8, 0xffdcb4, 0xe6c49c][Math.floor(r() * 4)], 5); }
  pon('sand', box(W - 0.6, 3, L - 1.2, v3(0, -1.9, -L / 2)), 0x5a4636, 8); for (let i = 1; i < n; i++) pon('brass', box(W * 0.62, 0.14, 0.5, v3(0, 0.02, (-i * L) / n)), 0xffd890, 3);
  for (const d of [-1, 1]) pon('glow', box(0.35, 0.3, L - 2, v3(d * (W / 2 - 0.2), 0.02, -L / 2)));
  return P;
}

const monta: Propio = (t, q) => {
  const G = new THREE.Matrix4(), { lv, env } = t, r = () => t.R(), cu = env.cu, o = new Float64Array(12), sec = (n: string) => lv.sections.find((e) => e.name === n)!.s;
  const base = (b: Block) => { cu.at(b.s0, (b.x0 + b.x1) / 2, b.y0, o as any, true); return new THREE.Matrix4().makeBasis(v3(o[3], o[4], o[5]), v3(o[6], o[7], o[8]), v3(-o[9]!, -o[10]!, -o[11]!)).setPosition(o[0]!, o[1]!, o[2]!); };

  // --- las columnas que se pisan, dobladas con la curva para que lo que se ve sea lo que se pisa
  const cols = lv.blocks.filter((b) => b.propio).map((b) => {
    const M = base(b), I = M.clone().invert(), P = tumbada(b, r), p = v3(), c = (b.x0 + b.x1) / 2;
    for (const k of P) { const a = k.g.attributes.position!; for (let i = 0; i < a.count; i++) { cu.at(b.s0 - a.getZ(i), c + a.getX(i), b.y0 + a.getY(i), o as any, true); p.set(o[0]!, o[1]!, o[2]!).applyMatrix4(I); a.setXYZ(i, p.x, p.y, p.z); } }
    const m = marmol(t.gigante(P, M, { poda: false, sombra: false, ya: true })!); m.castShadow = true; m.frustumCulled = false;
    return { b, m, M, u: v3().setFromMatrixColumn(M, 1), f: v3().setFromMatrixColumn(M, 2).negate(), cae: b.s0 - 190, desde: b.s0 - 430, fue: false, cruje: false };
  });

  // --- mar de nubes: un solo plano que va con la cámara; el dibujo está clavado al mundo
  const uY = shared(0), mar = new THREE.MeshBasicNodeMaterial(); mar.fog = false;
  { const w: any = positionWorld, l: any = length(w.xz.sub(cameraPosition.xz)).toVar(), g: any = vec3(w.x.mul(0.0032), time.mul(0.012), w.z.mul(0.0032)).toVar(), a: any = mx_noise_float(g).toVar(), b: any = mx_noise_float(g.mul(3.1).add(7)).toVar(), h: any = a.add(b.mul(0.45)).mul(0.5).add(0.5).toVar(), cerca: any = smoothstep(float(2600), float(250), l).toVar(), fino: any = mx_noise_float(g.mul(vec3(9, 2, 9)).add(b.mul(1.6))).mul(cerca).toVar(), lado: any = mx_noise_float(g.add(vec3(uSun.x.mul(0.16), 0, uSun.z.mul(0.16)))).sub(a).mul(-2.6).add(0.5).add(fino.mul(0.55)).add(b.mul(0.35)).toVar();
    const v: any = normalize(w.sub(cameraPosition)).toVar(), s: any = pow(max(dot(v, uSun), 0), 5), c: any = mix(vec3(0.13, 0.17, 0.4), vec3(1.05, 0.8, 0.64), smoothstep(float(0.2), float(0.85), h.mul(0.45).add(lado.mul(0.65)).sub(0.05))).mul(0.8).toVar();
    mar.colorNode = mix(c.add(uFogSun.mul(s).mul(0.6)).add(vec3(0.34, 0.2, 0.12).mul(smoothstep(float(0.62), float(1.05), h.add(fino.mul(0.3)).add(b.mul(0.2))))), mix(uFogCol, uFogSun, s.mul(0.8)), smoothstep(float(900), float(5200), l)); }
  const gm = new THREE.CircleGeometry(9000, 48).rotateX(-Math.PI / 2), nubes = new THREE.Mesh(gm, mar); nubes.name = 'mar de nubes'; nubes.frustumCulled = false; nubes.matrixAutoUpdate = false; t.root.add(nubes);
  const cota: number[] = []; { const Y: number[] = []; for (let s = 0; s <= lv.length + 600; s += 50) Y.push(t.marco(s).elements[13]!); for (let i = 0; i < Y.length; i++) { let m = 1e9; for (let j = Math.max(0, i - 9); j < Math.min(Y.length, i + 10); j++) m = Math.min(m, Y[j]!); cota.push(m - 82); } for (let k = 0; k < 4; k++) for (let i = 1; i < cota.length - 1; i++) cota[i] = (cota[i - 1]! + cota[i]! + cota[i + 1]!) / 3; }

  /** Banco de bruma apoyado en las nubes: su borde de abajo, ya transparente, es el que las toca. */
  const niebla = (s: number, x: number, w: number, h: number, op: number) => { const p = v3().setFromMatrixPosition(t.marco(s, x, 0)); p.y = cota[Math.max(0, Math.min(cota.length - 1, Math.round(s / 50)))]! + h * 0.5; t.bruma(p, w, h, op, [1, 0.88, 0.82]); };
  // cada columna está de pie sobre un pilar que baja hasta perderse
  for (const c of cols) { const R = (c.b.x1 - c.b.x0) * 0.56, L: Pieza[] = [{ slot: 'sandstone', g: prep(new THREE.CylinderGeometry(R * 1.25, R * 1.7, 260, 12).translate(0, -132 - R * 2.1, -R), 0.4), tint: 0xe8cca0, tile: 12 }, { slot: 'brass', g: prep(new THREE.CylinderGeometry(R * 1.5, R * 1.3, 3, 12).translate(0, -R * 2.1 - 1.5, -R), 0.6), tint: 0xffd890, tile: 6 }]; t.gigante(L, t.marco(c.b.s0, (c.b.x0 + c.b.x1) / 2, 0), { con: 60, poda: false }); }

  // --- una columna de adorno por hueco, al otro lado del puente: se parte y cae hacia fuera delante de la nave
  const rotas = cols.filter((c) => !c.b.trigger).map((c) => {
    const s = (c.b.s0 + c.b.s1) / 2, d = c.b.x0 < 0 ? 1 : -1, B = t.marco(s, d * 30, -5), T = (y: number, h: number, a = 5, slot = 'sandstone', tint = 0xfff2dc): Pieza => ({ slot, g: prep(new THREE.CylinderGeometry(a * 0.97, a, h, 20).translate(0, y + h / 2, 0), r()), tint, tile: 9 });
    t.gigante([T(-240, 236, 7.5, 'sandstone', 0xe8cca0), T(-4, 4, 7, 'brass', 0xffd890), T(0, 6.4), T(6.6, 5)], B, { con: 60, poda: false });
    const trozos = ([[0, 4], [4, 7], [7, 9]] as const).map(([a, z]) => { const P: Pieza[] = []; for (let i = a; i < z; i++) P.push({ slot: 'concrete', g: fuste(5 - i * 0.09, 4.3, r(), 1).translate(0, (i - a) * 4.6, 0), tint: i % 3 ? 0xfff0dc : 0xe6d2b4, tile: 7 }, T((i - a) * 4.6 + 0.1, 4.1, 4.3, 'sandstone', 0xb89a78)); if (z === 9) P.push(T(9.2, 2.4, 6.4, 'brass', 0xffd890), T(11.6, 3, 7.4)); const m = t.gigante(P, B, { poda: false, sombra: false })!; m.frustumCulled = false; return { m, y: a * 4.6 }; });
    return { s, d, B, trozos, k: 0 };
  });

  // --- la montaña del templo: nave de columnas que se sube por dentro, y el frontón al salir
  const e0 = sec('La escalinata'), e1 = sec('El frontón');
  for (let s = e0 + 40, i = 0; s < e1 + 60; s += 48, i++) {
    const L: Pieza[] = [], talla: Pieza[] = [], pon = (slot: string, g: THREE.BufferGeometry, tint = PIEDRA, tile = 10) => L.push({ slot, g: prep(g, r()), tint, tile });
    for (const d of [-1, 1]) { for (const k of columnaEntera(4.7, ALTO - 9.5, r())) talla.push({ ...k, g: k.g.translate(d * 29, -2, 0) }); pon('concrete', new THREE.CylinderGeometry(3.7, 4, ALTO - 2, 10).translate(d * 29, ALTO / 2 - 1, 0)); pon('sandstone', box(15, 90, 15, v3(d * 29, -50, 0)), 0xe8cca0, 11); pon('brass', box(15.6, 0.7, 15.6, v3(d * 29, -5.6, 0)), 0xffd890, 5); pon('sandstone', new THREE.CylinderGeometry(8, 10, ALTO + 150, 14).translate(d * 62, ALTO / 2 - 45, 0), 0xd8bc94); pon('brass', new THREE.CylinderGeometry(1.5, 0.6, 1.2, 12).translate(d * 21.4, 1.4, 5), 0xffd890, 3); for (let e = 0; e < 5; e++) pon('fuego', new THREE.ConeGeometry(0.36, 1.4 + r() * 1.8, 5).translate(d * 21.4 + (r() - 0.5) * 1.3, 2.8, 5 + (r() - 0.5) * 1.5), 0xffffff); }
    pon('sandstone', box(150, 7, 13, v3(0, ALTO + 5.5, 0)), 0xe8cca0); pon('concrete', box(158, 3, 17, v3(0, ALTO + 10.5, 0)), 0xe6d2b4); pon('brass', box(44, 0.6, 13.6, v3(0, ALTO + 2.4, 0)), 0xffd890, 5); for (let k = 0; k < 9; k++) pon('concrete', box(2, 5, 1, v3(-24 + k * 6, ALTO + 5.6, 7)), 0xffecd0, 4);
    { const n = Math.round((e1 - e0) / 48), k = Math.min(i, n - i); for (let j = 0; j < k; j++) pon('sandstone', box(150 - j * 16, 11, 47, v3(0, ALTO + 17 + j * 11, 0)), j % 2 ? 0xe8d0a8 : PIEDRA, 14); } // por fuera, una pirámide de terrazas
    for (const d of [-1, 1]) { const x = d * 23.7; pon('sand', box(0.3, 11, 5, v3(x, 10, 0)), 0xe02c1c, 6); pon('sand', new THREE.CylinderGeometry(2.5, 2.5, 0.3, 3).rotateZ(Math.PI / 2).scale(1, 1, 1.15).translate(x, 4.2, 0), 0xe02c1c, 6); pon('brass', box(0.6, 0.6, 6, v3(x, 15.7, 0)), 0xffd890, 3); pon('brass', new THREE.CylinderGeometry(1.4, 1.4, 0.35, 16).rotateZ(Math.PI / 2).translate(x - d * 0.2, 11, 0), 0xffc860, 3); }
    marmol(t.gigante(L, t.marco(s), { ya: true })!); marmol(t.gigante(talla, t.marco(s), { ya: true, sombra: false })!);
  }
  { const L: Pieza[] = [], f = new THREE.Shape([new THREE.Vector2(-95, 0), new THREE.Vector2(95, 0), new THREE.Vector2(0, 46)]); L.push({ slot: 'sandstone', g: prep(new THREE.ExtrudeGeometry(f, { depth: 22, bevelEnabled: false }).translate(0, ALTO + 12, -11), 0.4), tint: PIEDRA, tile: 14 }, { slot: 'brass', g: prep(new THREE.CylinderGeometry(13, 13, 3, 28).rotateX(Math.PI / 2).translate(0, ALTO + 29, 12), 0.6), tint: 0xffd890, tile: 6 }); for (const s of [e0 + 30, e1 + 70]) t.gigante(L.map((p) => ({ ...p, g: p.g.clone() })), t.marco(s), {}); }

  // --- guardianes de piedra que salen de las nubes, y la cara que se ve desde la salida
  const estatua = (n: string, s: number, x: number, y: number, e: number, giro: number, peana = 0) => { const m = new THREE.Mesh(escultura(n, { tile: 5.5, tinte: 0xfff0dc, ...(peana ? { peana } : null) }), t.surface()); m.matrixAutoUpdate = false; m.matrix.copy(t.marco(s, x, y, 0, giro)).scale(v3(e, e, e)); m.receiveShadow = true; m.userData.lejos = true; t.root.add(m); };
  const d0 = sec('El dominó'), A0 = sec('La avenida'); estatua('guardia', 620, -190, -60, 2.6, 0.7, 90); estatua('mano', sec('El alud') + 380, -230, -70, 3, 0.4); estatua('guardia', d0 + 360, 268, -70, 3.4, -0.8, 160); estatua('cara', lv.length + 420, 0, -60, 4.2, 0);
  // --- el alud: cortinas de nieve por fuera de la curva
  const a0 = sec('El alud'); for (let i = 0; i < 9; i++) { const d = i < 5 ? -1 : 1; t.cascada(t.marco(a0 + 60 + i * 80), d * 58, 70, 0, 70, 190, { giro: -d * Math.PI / 2, sal: 26, col: [1, 0.96, 0.95] }); niebla(a0 + 60 + i * 80, d * 70, 240, 90, 0.7); }

  // --- la salida, por una garganta: seis agujas altas que se abren al vacío
  for (const [s, x, R, h] of [[20, -58, 24, 74], [70, 62, 26, 96], [135, -66, 25, 118], [190, 70, 22, 60], [255, -82, 24, 84], [330, 92, 26, 110]] as const) { const M0 = t.marco(s, x, h, 0, r() * 6); t.gigante(t.pilar(R, 300 + h).filter((k) => k.slot !== 'moss'), M0, { con: 28 }); niebla(s, x * 1.2, 200, 80, 0.6); }

  // --- riscos que asoman de las nubes, con su templete, sus cipreses y su bandera: los planos medio y lejano
  for (let s = 60, i = 0; s < lv.length + 500; s += 105, i++) {
    const d = i % 2 ? 1 : -1, lejos = i % 3 === 0, R = lejos ? t.entre(45, 85) : t.entre(16, 30), dist = lejos ? t.entre(300, 620) : t.entre(85, 150), y = lejos ? t.entre(-20, 120) : t.entre(-34, 22), M0 = t.marco(s, d * dist, y, 0, r() * 6), L: Pieza[] = t.pilar(R, 220 + Math.max(0, y)).filter((k) => k.slot !== 'moss'), e = lejos ? 2.6 : 1.1, pon = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 7) => L.push({ slot, g: prep(g.scale(e, e, e), r()), tint, tile });
    if (t.lejosDe(v3().setFromMatrixPosition(M0)) < R + (s > A0 - 120 && s < A0 + 640 ? 120 : 34) || (d < 0 && s > A0 - 260 && s < A0 + 660)) continue; for (const k of L) if (k.slot === 'sandstone' && k.tile) k.tile = Math.min(k.tile, lejos ? 9 : 5);
    for (const [x, z] of [[-5, -7], [5, -7], [-5, 0], [5, 0], [-5, 7], [5, 7]] as const) pon('concrete', new THREE.CylinderGeometry(0.9, 1.1, 11, 8).translate(x, 5, z), 0xfff2dc); pon('concrete', box(15, 1.4, 19, v3(0, 11, 0)), 0xe6d2b4); pon('sandstone', new THREE.ConeGeometry(11.5, 5, 4).rotateY(Math.PI / 4).translate(0, 14.2, 0), 0xc0684a); pon('fuego', box(3, 5, 3, v3(0, 3, 0)), 0xffffff);
    pon('steel', box(0.4, 26, 0.4, v3(8, 12, 0)), 0xb0a090); for (let k = 0; k < 4; k++) pon('sand', box(2.7, 4.6 - k * 0.5, 0.2, v3(9.5 + k * 2.6, 22 + Math.sin(k * 1.3) * 0.5, 0)).rotateY((k % 2 ? 1 : -1) * 0.05), i % 4 ? 0xe02c1c : 0xffb428, 4);
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + r() * 0.7, h = t.entre(7, 15), q = t.entre(10, 13.5); pon('moss', new THREE.SphereGeometry(1, 7, 5).scale(h * 0.13, h * 0.55, h * 0.13).translate(Math.cos(a) * q, h * 0.42, Math.sin(a) * q), 0x4c6034, 4); if (!lejos) for (let j = 0; j < 2; j++) { const w = t.entre(0.9, 2), b = a + r(), u = t.entre(9, 14); pon('moss', new THREE.IcosahedronGeometry(w, 1).scale(1.3, 0.7, 1.3).translate(Math.cos(b) * u, 0.2, Math.sin(b) * u), 0x7a8c48, 4); } }
    t.gigante(L, M0, { con: 30 + Math.floor(s / 700) }); niebla(s, d * dist, lejos ? 620 : 300, lejos ? 130 : 70, 0.55);
  }

  // --- LA AVENIDA: un dominó de nueve columnas gigantes sobre un viaducto, por fuera de la curva. Caen de izquierda a derecha, cada una más cerca, y la última acaba junto al puente. Todo por metros de la nave.
  const NG = 9, LG = 124, RG = 8, EG = 1.75, PASO = 75, YB = 14, gira = new THREE.Matrix4(), QUIETA = v3(0, 3, 0);
  const molde = (P: Pieza[]) => { const m = marmol(t.gigante(P, new THREE.Matrix4(), { poda: false, sombra: false, ya: true })!); m.removeFromParent(); return m; };
  const tanda = (m: THREE.Mesh, n: number, sombra: boolean, nombre: string) => { const o = new THREE.InstancedMesh(m.geometry, m.material, n); o.name = nombre; o.castShadow = sombra; o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.root.add(o); return o; };
  const colosos = tanda(molde(columnaEntera(RG, LG, 0.61, 0xffe6c8)), NG, false, 'el dominó');
  // la sombra la da un cilindro liso escondido dentro: la talla entera, en tres cascadas, eran cientos de miles de triángulos
  const alma = (o: THREE.InstancedMesh, R: number, L: number) => { const a = tanda(molde([{ slot: 'concrete', g: prep(new THREE.CylinderGeometry(R * 0.8, R * 0.86, L + R * 2, 12).translate(0, L / 2 + R, 0), 0.5), tint: 0x807060, tile: 9 }]), o.count, true, o.name + ' (sombra)'); a.instanceMatrix = o.instanceMatrix; return a; }, almaG = alma(colosos, RG, LG);
  // el sitio de cada una, contado hacia atrás desde la última: adelante y a la derecha de la pista en A0 + 560
  const F0 = t.marco(A0 + 560), fe = F0.elements, ade = v3(-fe[8]!, 0, -fe[10]!).normalize(), der = v3(-ade.z, 0, ade.x), punto = (f: number, l: number, y = 0) => v3(fe[12]!, fe[13]! + y, fe[14]!).addScaledVector(ade, f).addScaledVector(der, l), SUELO = -16;
  const via: { f: number; l: number; a: number }[] = [{ f: -60, l: -88, a: 0 }]; for (const g of [5, 12, 20, 26, 30, 32, 34, 36]) { const a = (g * Math.PI) / 180, u = via[0]!; via.unshift({ f: u.f - PASO * Math.cos(a), l: u.l - PASO * Math.sin(a), a }); }
  const mira = (f: number, l: number, a: number, y: number) => { const z = v3().addScaledVector(ade, -Math.cos(a)).addScaledVector(der, -Math.sin(a)), x = v3(0, 1, 0).cross(z); return new THREE.Matrix4().makeBasis(x, v3(0, 1, 0), z).setPosition(punto(f, l, y)); };
  /** Cada coloso: su base (mira hacia el siguiente), el metro en que empieza a vencerse y dónde se queda: apoyado en el que ha tirado. */
  const domino = via.map((u, j) => ({ B: mira(u.f, u.l, u.a, SUELO + RG * EG * 0.85).scale(v3(EG, EG, EG)), va: A0 - 550 + j * 85, fin: j < NG - 1 ? 1.21 : 1.49 }));
  { // el viaducto que las lleva: pilares, arcos, tablero con friso, y dos vanos más para que la última caiga encima
    const T = [...via, { f: 15, l: -88, a: 0 }, { f: 90, l: -88, a: 0 }];
    T.forEach((u, j) => { const L: Pieza[] = [], pon = (slot: string, g: THREE.BufferGeometry, tint = PIEDRA, tile = 6) => L.push({ slot, g: prep(g, r()), tint, tile });
      pon('concrete', box(36, 230, 36, v3(0, -121, 0)), 0xe6cca4, 7); pon('concrete', box(46, 4, 46, v3(0, -2, 0)), 0xfff0dc, 6); pon('brass', box(42, 1.2, 42, v3(0, -5, 0)), 0xffd890, 5); pon('concrete', box(44, 5, 44, v3(0, -44, 0)), 0xffecd0, 6);
      for (const d of [-1, 1]) for (const e of [-1, 0, 1]) { pon('concrete', box(3.4, 36, 2.4, v3(e * 11, -24, d * 18.4)), 0xfff0dc, 5); pon('concrete', box(2.4, 36, 3.4, v3(d * 18.4, -24, e * 11)), 0xfff0dc, 5); }
      if (j < T.length - 1) { pon('concrete', box(22, 9, PASO - 26, v3(0, -5.5, -PASO / 2)), 0xe8d0a8, 6); pon('concrete', box(25, 1.6, PASO - 28, v3(0, -1.4, -PASO / 2)), 0xffecd0, 5); for (const d of [-1, 1]) { for (const y of [3, 6.4]) pon('concrete', new THREE.TorusGeometry(23 - y, 1.9, 6, 20, Math.PI).rotateY(Math.PI / 2).translate(d * (9.6 + y * 0.2), -31, -PASO / 2), y > 4 ? 0xd0b08a : 0xfff0dc, 5); for (let k = 0; k < 9; k++) pon('concrete', box(1.6, 3.4, 2.6, v3(d * 11.6, -5, -17 - k * 5.1)), 0xe0bc8c, 4); } }
      const p0 = mira(u.f, u.l, u.a, SUELO); marmol(t.gigante(L, p0, { ya: true, poda: false })!); const n = punto(u.f, u.l), k = cota[Math.round((A0 + 300) / 50)]!; n.y = k + 45; t.bruma(n, 260, 110, 0.6, [1, 0.88, 0.82]); });
  }
  { // los muros que la sostienen: sillares, pilastras, hornacinas con fuego, friso y cornisa; y una repisa a la altura de la pista, por donde ruedan los tambores
    for (let k = 0; k < 9; k++) { const L: Pieza[] = [], s = A0 + 24 + k * 48, pon = (slot: string, g: THREE.BufferGeometry, tint = PIEDRA, tile = 8) => L.push({ slot, g: prep(g, r()), tint, tile });
      for (const d of [-1, 1]) { const n0 = L.length;
        pon('sandstone', box(18, 200, 47.6, v3(d * 37, YB - 102, 0)), 0xe8cca0, 5.5); pon('sandstone', box(21, 2, 48, v3(d * 36.6, YB - 1, 0)), 0xfff0dc, 7); pon('sandstone', box(20, 1.2, 48, v3(d * 36.8, YB - 3.4, 0)), 0xd8bc94, 7); pon('brass', box(19, 0.5, 48, v3(d * 36.9, YB - 2.4, 0)), 0xffd890, 5);
        pon('sandstone', box(8, 5, 47.8, v3(d * 25, -4, 0)), 0xd8bc94, 6); pon('sandstone', box(8.6, 0.7, 48, v3(d * 24.8, -1.2, 0)), 0xffecd0, 5); for (let c = 0; c < 6; c++) pon('sandstone', box(2.4, 5, 2, v3(d * 24.4, -8, -20 + c * 8)), 0xc8a87c, 5);
        for (let c = 0; c < 4; c++) { const z = -18 + c * 12; pon('sandstone', box(1.6, 13, 2.6, v3(d * 27.6, YB - 10, z - 6)), 0xfff0dc, 5); pon('sandstone', box(2.2, 1.2, 3.4, v3(d * 27.5, YB - 4.4, z - 6)), 0xffecd0, 4); pon('sandstone', box(2.2, 1.4, 3.4, v3(d * 27.5, -0.2, z - 6)), 0xe6d2b4, 4);
          if (c % 2) { pon('basalt', box(0.6, 7, 4.4, v3(d * 28, 4, z)), 0x4a3a30, 4); pon('sandstone', new THREE.TorusGeometry(2.4, 0.5, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(d * 27.7, 7.4, z), 0xfff0dc, 4); pon('brass', new THREE.CylinderGeometry(1.5, 0.7, 1.3, 12).translate(d * 26.4, 1.6, z), 0xffd890, 3); for (let e = 0; e < 5; e++) pon('fuego', new THREE.ConeGeometry(0.34, 1.1 + r() * 1.5, 5).rotateX((r() - 0.5) * 0.5).translate(d * 26.4 + (r() - 0.5) * 1.3, 2.8 + r() * 0.3, z + (r() - 0.5) * 1.5), 0xffffff); }
          else { pon('sand', box(0.25, 9, 5, v3(d * 27.6, 5, z)), 0xe02c1c, 6); pon('brass', box(0.6, 0.6, 6, v3(d * 27.4, 9.7, z)), 0xffd890, 3); { const X = d * 27.35; pon('brass', new THREE.TorusGeometry(1.05, 0.24, 6, 18).rotateY(Math.PI / 2).translate(X, 5.6, z), 0xffc860, 3); pon('brass', new THREE.SphereGeometry(0.62, 10, 6).scale(0.5, 1, 1).translate(X, 5.6, z), 0xffc860, 3); for (let k = 0; k < 10; k++) pon('brass', new THREE.ConeGeometry(0.2, 0.9, 4).translate(0, 1.75, 0).rotateX((k * Math.PI) / 5).translate(X, 5.6, z), 0xffc860, 3); } } }
        if (d < 0) for (const q of L.slice(n0)) q.g.translate(0, -13, 0); // por la izquierda, un pretil: es por donde se ve el dominó
      }
      marmol(t.gigante(L, t.marco(s), { ya: true })!); }
  }
  for (let i = 0; i < 9; i++) t.haz(v3().setFromMatrixPosition(t.marco(A0 + 90 + i * 40, (i % 2 ? 1 : -1) * 21, 0)), 7, 0.5);
  // palomas que huyen de las torres antes de que se note nada
  const NP = 46, ala = new THREE.BufferGeometry(); ala.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1.1, -2.1, 0.9, 0.3, 0, 0, 0.8, 0, 0, -1.1, 0, 0, 0.8, 2.1, 0.9, 0.3], 3)); ala.computeVertexNormals();
  const pluma = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); pluma.colorNode = mix(uFogCol, vec3(0.95, 0.86, 0.8), float(0.75).toVar()); const palomas = new THREE.InstancedMesh(ala, pluma, NP); palomas.name = 'palomas'; palomas.frustumCulled = false; palomas.instanceMatrix.setUsage(THREE.DynamicDrawUsage); t.root.add(palomas);
  const puerta = [-1, 1].map((d) => t.marco(A0 + 60 + d * 60, 35, YB + 0.3)), vuelo = Array.from({ length: NP }, (_, i) => ({ d: i % 2 ? 1 : -1, x: r() * 16 - 8, y: r() * 1.2, z: r() * 16 - 8, vx: 18 + r() * 34, vy: 8 + r() * 22, vz: 20 - r() * 60, f: r() * 6, t0: r() * 60 }));
  // la polvareda de cada golpe: siete nubes a lo largo de la columna, que revientan, suben y se quedan
  const p = v3(), NB = 7, golpes = new Nubarron(q.blasts.texs, NG * NB, false), azar = Array.from({ length: NG * NB }, () => [r(), r(), r(), r()] as const); golpes.claro.value.setRGB(1.12, 0.8, 0.5); golpes.sombra.value.setRGB(0.36, 0.23, 0.15); golpes.luz.value.setRGB(1.4, 0.75, 0.3); golpes.brasa.value = 0; t.root.add(golpes.mesh);
  const estalla = (s: number, cam: THREE.Vector3) => {
    const on = s > A0 - 460 && s < A0 + 760; if (!on) { golpes.mesh.visible = false; return; }
    golpes.L.forEach((b, i) => { const j = Math.floor(i / NB), n = i % NB, c = domino[j]!, z = azar[i]!, k = Math.max(0, Math.min(1, (s - c.va - (n ? 172 : 105) - n * 3) / 430)), e = 1 - Math.pow(1 - k, 3); p.set((z[0] - 0.5) * (j > 5 ? 8 : 30) * (0.4 + e), 3 + e * (16 + z[1] * 20), -8 - n * 19).applyMatrix4(c.B); b.x = p.x; b.y = p.y; b.z = p.z;
      b.r = (9 + e * (24 + z[2] * 15)) * (j > 5 ? 0.72 : 1); // las de cerca, sin llegar a la pista
      b.op = k > 0 && k < 1 ? 0.95 * sube(k / 0.03) * (1 - sube((k - 0.5) / 0.5)) : 0; b.h = 1; b.capa = [RACIMO, HONGO, HUMO][n % 3]!; b.f = 12 + k * 40; b.rompe = k * k * 0.7; b.calor = 0; b.gira = z[3] * 6.28 + k * 0.6; b.espejo = z[0] < 0.5 ? 1 : -1; b.sem = i * 0.618; });
    golpes.pinta(cam);
  };
  // el polvo de toda esa piedra: te alcanza por detrás y por los lados con la última columna en el aire, apaga el sol y se abre antes del puente
  const polvareda = new Manga(t, q, { at: A0 + 225, materia: 'arena', forma: 'tubo', dentro: 235, hueco: 31, alto: 19, fondo: 34, claro: [1.12, 0.74, 0.4], sombra: [0.3, 0.17, 0.09], luz: [1.5, 0.75, 0.26], remate: { voz: 'tierra', cristal: 'ceniza', cuanto: 0.9, tinte: [1.2, 0.82, 0.52], dentroLuz: 0.58, sombra: 0.95, luz: 0.75, sacude: 1.3, foto: 0.3 } });

  const TIERRA = new THREE.Color(1.1, 0.86, 0.62), POLVO = new THREE.Color(0.86, 0.64, 0.44), NIEVE = new THREE.Color(1.5, 1.42, 1.4), a1 = a0 + 300, a2 = sec('La escalinata'), nieve = v3(), vn = v3();
  const M = new THREE.Matrix4(), eje = v3(); let sPre = -1;
  const avenida = (s: number) => {
    const ve = s > A0 - 1600 && s < A0 + 1300, salto = Math.abs(s - sPre) > 40 || s < sPre, pasa = (m: number) => !salto && sPre < m && s >= m; colosos.visible = almaG.visible = ve; palomas.visible = s > A0 - 900 && s < A0 + 40;
    if (ve) {
      // cada una tarda 190 m en caer (1,7 s a fondo) y suelta a la siguiente cuando la toca; rebota un poco y se queda apoyada
      for (let j = 0; j < NG; j++) { const c = domino[j]!, k = sube((s - c.va) / 190), u = Math.max(0, s - c.va - 190) / 60, g = c.fin * Math.pow(k, 2.5) - 0.06 * Math.abs(Math.sin(u * 2.4)) * Math.exp(-u * 1.2); gira.makeRotationX(-g); G.multiplyMatrices(c.B, gira); colosos.setMatrixAt(j, G);
        const lejos = Math.max(20, 330 - j * 36), echa = (y: number, n: number, size: number, vel: number, life: number, alpha: number, grav = 3) => { p.set(0, y, 0).applyMatrix4(G); q.polvo.P.emit({ p, v: QUIETA, n, size, color: POLVO, vel, spread: size * 0.9, life, grav, alpha }); };
        if (pasa(c.va + 40)) { q.suena('crujido', -0.4 + j * 0.05, lejos); echa(4, 10, 16, 16, 2.6, 0.34); }
        if (pasa(c.va + 126)) { q.suena('ram', -0.4 + j * 0.05, lejos); q.tiembla(0.15 + j * 0.06); echa(112, 14, 17, 18, 2.4, 0.36); echa(112, 26, 1.6, 26, 2, 0.9, 22); }
        if (pasa(c.va + 188)) { q.suena('collapse', -0.4 + j * 0.05, lejos); q.tiembla(0.3 + j * 0.09); for (let i = 1; i < 6; i++) { echa(i * 25, 9, 24, 22, 3.8, 0.42, 0.5); echa(i * 25, 10, 1.8, 30, 2, 0.9, 24); } } }
      colosos.instanceMatrix.needsUpdate = true;
    }
    if (palomas.visible) { for (let i = 0; i < NP; i++) { const c = vuelo[i]!, u = Math.max(0, s - A0 + 420 - c.t0) / 90, y = Math.abs(Math.sin(s * 0.16 + c.f)); M.copy(puerta[c.d > 0 ? 1 : 0]!); p.set(c.x + Math.abs(c.vx) * u, c.y + c.vy * u, c.z + c.vz * u).applyMatrix4(M); G.makeRotationY(c.f).scale(eje.set(1, u > 0 ? 1.6 * y - 0.5 : 0.1, 1)); G.setPosition(p); palomas.setMatrixAt(i, G); } palomas.instanceMatrix.needsUpdate = true; }
    sPre = s;
  };
  return {
    mueve(s, seg, cam) {
      const i = Math.max(0, Math.min(cota.length - 1.01, s / 50)), k = Math.floor(i), y = cota[k]! + (cota[k + 1]! - cota[k]!) * (i - k); uY.value = y; nubes.matrix.makeTranslation(cam.x, y, cam.z); nubes.matrixWorldNeedsUpdate = true;
      const st = q.estado(); polvareda.mueve(s, seg, cam); avenida(s); estalla(s, cam);
      // el alud va con la nave por el lado de fuera: polvo de nieve que se despeña sobre los carriles que ceden
      if (s > a0 && s < a2 - 60) { const d = s < a1 ? -1 : 1; for (const e of [30, 75, 130]) { cu.at(s + e, d * (17 + Math.random() * 12), t.hy(s + e) + 9, o as any, true); nieve.set(o[0]!, o[1]!, o[2]!); vn.set(-d * o[3]! * 6, -9, -d * o[5]! * 6); q.polvo.P.emit({ p: nieve, v: vn, n: 420 * Math.min(0.05, seg), size: 0.9, color: NIEVE, vel: 7, spread: 9, life: 1.3, grav: 14, alpha: 0.5 }); } }
      // empieza a 130 m y termina a 10 m: a 80 m/s, segundo y medio
      for (const c of rotas) {
        const ve = s > c.s - 1500 && s < c.s + 200, a = sube((s - c.s + 130) / 120), giro = a * a * 1.75, suelta = Math.max(0, (s - c.s + 62) / 60);
        for (let j = 0; j < 3; j++) { const q3 = c.trozos[j]!; q3.m.visible = ve; if (!ve) continue; G.makeRotationZ(-c.d * (giro + suelta * j * 0.22)); p.set(c.d * (Math.sin(giro) * q3.y + suelta * (2 + j * 5)), 11.8 + Math.cos(giro) * q3.y - suelta * suelta * (9 + j * 3), 0); G.setPosition(p); q3.m.matrix.multiplyMatrices(c.B, G); q3.m.matrixWorldNeedsUpdate = true; }
        if (ve && a > c.k && a - c.k < 0.3) { const pasa = (x: number) => c.k <= x && a > x; if (pasa(0)) q.suena('crujido', c.d * 0.6, 60); if (pasa(0.12) || pasa(0.55)) { p.set(0, a < 0.5 ? 12 : 8, 0).applyMatrix4(c.B); q.polvo.P.emit({ p, v: QUIETA, n: 90, size: 1.3, color: TIERRA, vel: 12, spread: 7, life: 1.5, grav: 6, alpha: 0.6 }); } if (pasa(0.8)) { q.suena('ram', c.d * 0.7, 30); q.suena('collapse', c.d * 0.7, 30); q.tiembla(0.5); p.set(c.d * 26, 10, 0).applyMatrix4(c.B); q.polvo.P.emit({ p, v: QUIETA, n: 110, size: 1.4, color: TIERRA, vel: 13, spread: 10, life: 1.6, grav: 6, alpha: 0.6 }); } }
        c.k = a;
      }
      for (const c of cols) {
        c.m.visible = s > c.b.s0 - 1500 && s < c.b.s1 + 260; if (!c.m.visible) continue;
        // de pie, cruje y se vence cada vez más deprisa; termina 190 m antes: el puente se ve entero dos segundos antes de pisarlo
        const a = sube((s - c.desde) / (c.cae - c.desde)), g = (1 - Math.pow(a, 2.3)) * 1.5; G.makeRotationX(g); M.copy(c.M).multiply(G); let baja = 0; if (st && a >= 1) { const f = blockOffset(lv, st, c.b); if (c.b.trigger) baja = Math.max(-400, f.y); }
        p.setFromMatrixPosition(M).addScaledVector(c.u, baja); M.setPosition(p); c.m.matrix.copy(M); c.m.matrixWorldNeedsUpdate = true;
        if (a >= 1 && !c.fue && s < c.b.s1) { q.suena('ram', c.b.x0 < 0 ? -0.5 : 0.5, 30); q.suena('collapse', 0, 40); q.tiembla(0.8); for (let k = 1; k < 6; k++) { p.setFromMatrixPosition(c.M).addScaledVector(c.f, k * 20); q.polvo.P.emit({ p, v: QUIETA, n: 60, size: 1, color: TIERRA, vel: 11, spread: 8, life: 1.6, grav: 6, alpha: 0.6 }); } q.polvo.D.burst(p, QUIETA, 14, 10, 0.8, 1, false); }
        if (a > 0 && !c.cruje && a < 0.5) q.suena('crujido', c.b.x0 < 0 ? -0.5 : 0.5, 20); c.cruje = a > 0; c.fue = a >= 1;
      }
    },
    tira() { gm.dispose(); mar.dispose(); ala.dispose(); pluma.dispose(); for (const m of [colosos, palomas, almaG]) m.dispose(); golpes.mesh.geometry.dispose(); (golpes.mesh.material as THREE.Material).dispose(); },
  };
};
export default monta;
