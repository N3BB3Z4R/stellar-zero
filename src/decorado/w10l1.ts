// Cola (w10l1): el Arca, un transporte del tamaño de un barco que se cruza por dentro, y la grúa pórtico que levanta el camión que se pisa y lo deja encima del convoy.
// Todo va en metros de pista, montado en recto (x a la derecha, y arriba, -z adelante): el Arca y la grúa caen en tramos rectos y llevan cada una su marco; rampas y balizas, el suyo. Los cables y los contenedores siguen a la simulación.
import * as THREE from 'three/webgpu';
import type { Propio } from '../render/propio.ts';
import { SITIOS } from '../levels/nuevos/w10l1.ts';
import { beam, box, prep, v3, type Part } from '../render/mega.ts';
import { mulberry } from '../render/geo.ts';
import { blockOffset } from '../sim/sim.ts';
import { donde } from '../sim/vagon.ts';
type Pieza = Part & { tile?: number; panel?: number };
/** Calzada; altura de las vigas de la grúa; estaciones de cables del camión que sube, en metros desde su cola; lo que baja la percha por debajo del cable. */
const SUELO = -7, VIGA = 84, PERCHAS = [40, 165, 290, 415], X = 34;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const monta: Propio = (t, q) => {
  const { lv } = t, r = mulberry(331), todo: THREE.Mesh[] = [], a12 = new Float64Array(12);
  /** De metros en recto al mundo, con la pista tal como va en `c`. */
  const marco = (c: number) => { t.env.cu.at(c, 0, 0, a12, true); const e = (i: number) => v3(a12[i]!, a12[i + 1]!, a12[i + 2]!); return new THREE.Matrix4().makeBasis(e(3), e(6), e(9).negate()).setPosition(e(0)).multiply(new THREE.Matrix4().makeTranslation(0, 0, c)); };
  const M0 = marco(0), MA = marco((SITIOS.arca + SITIOS.arcaFin) / 2), MG = marco(SITIOS.iza + 200), alReves = M0.clone().invert();
  /** Lleva las piezas añadidas desde `n`, montadas en recto, a la pista en `c`. */
  const lleva = (L: Pieza[], n: number, c: number) => { const m = alReves.clone().multiply(marco(c)); for (const p of L.slice(n)) p.g.applyMatrix4(m); };
  const pon = (L: Pieza[], sombra = true, M = MG) => { const m = t.gigante(L, M.clone(), { poda: false, sombra })!; m.userData.queda = true; todo.push(m); return m; };
  const caja = (L: Pieza[], s0: number, s1: number, x0: number, x1: number, y0: number, y1: number, slot = 'metal_painted', tint = 0x8a8f98, tile = 9, panel = 0) => { L.push({ slot, g: prep(box(x1 - x0, y1 - y0, s1 - s0, v3((x0 + x1) / 2, (y0 + y1) / 2, -(s0 + s1) / 2)), r()), tint, tile, panel }); };
  const barra = (L: Pieza[], s0: number, x0: number, y0: number, s1: number, x1: number, y1: number, w: number, slot = 'metal_painted', tint = 0xc8872a) => { L.push({ slot, g: prep(beam(v3(x0, y0, -s0), v3(x1, y1, -s1), w), r()), tint, tile: 7 }); };
  /** Rueda tumbada a lo ancho. */
  const rueda = (L: Pieza[], s: number, x: number, R: number, w: number) => { for (const [a, b, slot, tint] of [[R, w, 'rubber', 0x4a4a4e], [R * 0.55, w + 0.8, 'metal_plate', 0xc8872a]] as const) L.push({ slot, g: prep(new THREE.CylinderGeometry(a, a, b, 18).rotateZ(Math.PI / 2).translate(x, SUELO + R, -s), r()), tint, tile: 6 }); };

  // --- el Arca: casco abierto por detrás y por la proa, costillas con luz, techo con claros y el castillo encima
  { const a = SITIOS.arca, z = SITIOS.arcaFin, L: Pieza[] = [], N: Pieza[] = [], pop = a + 96, proa = z - 60, casco = 0xa8553a, oscuro = 0x5c6068;
    for (const d of [-1, 1]) {
      const m = (x0: number, x1: number) => [Math.min(d * x0, d * x1), Math.max(d * x0, d * x1)] as const;
      for (let s = pop; s < proa - 1; s += 48) { const e = Math.min(proa, s + 48); caja(L, s, e, ...m(24, 40), 2, 42, 'metal_painted', casco, 11, 12); caja(L, s, e, ...m(40, 43), 26, 29, 'metal_plate', oscuro); caja(L, s + 6, e - 6, ...m(40, 41), 10, 18, 'metal_plate', 0xd0c8b8, 8, 6); }
      caja(L, pop, proa + 60, ...m(17.5, 24), 4, 8.2, 'metal_plate', oscuro, 6); caja(L, proa, proa + 60, ...m(24, 40), 2, 17, 'metal_painted', casco, 11, 12); barra(L, proa, d * 40, 40, proa + 58, d * 39, 17, 5, 'metal_painted', casco);
      // portón: los dos brazos que lo sujetan y las mandíbulas de la popa
      barra(L, a + 6, d * 17.5, 1, pop + 4, d * 24, 38, 1.8, 'rust', 0xb0a090); caja(L, a, a + 130, ...m(15.4, 16.6), -0.4, 0.6, 'glow2'); caja(L, pop - 8, pop + 6, ...m(24, 47), -2, 50, 'metal_plate', 0xd8d0c0, 9, 10); caja(L, pop - 8.4, pop - 7.6, ...m(25, 27), 4, 44, 'fuego');
      for (let s = pop + 40; s < z; s += 38) rueda(L, s, d * 44, 11, 9); caja(L, pop + 20, z - 14, ...m(38, 47), 14, 18, 'metal_plate', oscuro, 8);
      // costillas por dentro, con su luz, y carga en los pasillos
      // el forro cambia por tercios: óxido a la entrada, azul acero en las escotillas, hueso hacia la proa
      for (let s = pop + 24; s < proa - 2; s += 28) { const u = (s - pop) / (proa - pop); caja(N, s + 2.4, Math.min(proa, s + 28), ...m(23.5, 24.1), 8.2, 40, 'concrete', u < 0.3 ? 0x9a5238 : u < 0.68 ? 0x3c6478 : 0xb8ae98, 7, 4); }
      for (let s = pop + 24; s < proa; s += 28) { caja(N, s, s + 2.4, ...m(21.6, 24.2), 8, 40, 'metal_plate', 0xb8b0a0, 6); caja(N, s + 0.6, s + 1.8, ...m(21.2, 21.7), 12, 30, s < pop + (proa - pop) * 0.3 ? 'fuego' : s < pop + (proa - pop) * 0.68 ? 'glow' : 'glow2'); barra(N, s + 1.2, d * 22, 40, s + 1.2, 0, 45, 1.8, 'metal_plate', 0xb8b0a0); if (r() < 0.75) { const h = 3 + r() * 6; caja(N, s + 6, s + 20, ...m(18.6, 23), 8.2, 8.2 + h, 'metal_painted', [0x3a7a94, 0xc89a3a, 0x9a4030, 0x5a7a50][Math.floor(r() * 4)]!, 5, 4); } }
    }
    for (let s = pop; s < proa - 20; s += 84) { caja(L, s, s + 52, -40, 40, 42, 45, 'metal_painted', s < pop + (proa - pop) * 0.3 ? casco : s < pop + (proa - pop) * 0.68 ? 0x3c7088 : 0xb8ae98, 11, 12); caja(N, s + 50, s + 51.6, -22, 22, 41, 42, 'glow'); }
    caja(L, pop - 8, pop + 6, -47, 47, 40, 58, 'metal_plate', 0xd8d0c0, 9, 10); for (let k = -5; k <= 5; k++) caja(L, pop - 8.5, pop - 7.8, k * 7.6 - 2.4, k * 7.6 + 2.4, 42, 44, k % 2 ? 'fuego' : 'glow2');
    caja(L, pop + 40, pop + 120, -30, 30, 45, 74, 'concrete', 0xb8b0a8, 9, 5); caja(L, pop + 52, pop + 104, -23, 23, 74, 96, 'concrete', 0xc8c0b8, 9, 4); caja(L, pop + 48, pop + 56, -40, 40, 90, 95, 'metal_plate', 0xd0c8c0, 8, 4); for (const x of [-14, 14]) L.push({ slot: 'metal_painted', g: prep(new THREE.CylinderGeometry(6, 7.5, 52, 14).translate(x, 100, -(pop + 160)), r()), tint: 0xc8872a, tile: 9 }); barra(L, pop + 78, 0, 96, pop + 78, 0, 132, 1.6, 'metal_plate', 0xe0e0e0);
    // cada escotilla, con postes de luz en el borde y un aro por encima
    const F = lv.blocks.filter((b) => b.role === 'floor' && b.s0 >= a + 129 && b.s1 <= z + 1); for (let s = a + 130; s < z - 60; s += 20) { const hay = (e: number) => F.some((b) => b.s0 <= e && b.s1 >= e && b.x1 - b.x0 > 12), y = F.find((b) => b.s0 <= s + 1)?.y0 ?? 9; if (!hay(s + 10) || !hay(s - 10)) for (const d of [-1, 1]) { caja(N, s - 0.5, s + 0.5, d * 16.8 - 0.5, d * 16.8 + 0.5, y - 1, y + 9, 'fuego'); caja(N, s - 0.7, s + 0.7, d * 16.8 - 3, d * 16.8 + 3, y + 9, y + 10.4, 'metal_plate', 0xd8c040); } }
    pon(L, true, MA); pon(N, false, MA);
  }

  // --- la grúa pórtico: dos vigas de celosía a lo largo, patas con ruedas cada 150 m, cabina, y la pluma por la que se corre
  const iza = SITIOS.iza, fin = SITIOS.plumaFin, am = 0xe0a030; { const L: Pieza[] = [], s0 = iza - 30, s1 = SITIOS.pluma + 40, n = Math.round((s1 - s0) / 24), paso = (s1 - s0) / n;
    for (const d of [-1, 1]) { const x = d * 17; for (const [dx, y] of [[-5, VIGA], [5, VIGA], [0, VIGA + 13]] as const) for (let i = 0; i < n; i += 4) barra(L, s0 + i * paso, x + dx, y, s0 + Math.min(n, i + 4) * paso, x + dx, y, 2.2, 'metal_painted', am);
      for (let i = 0; i < n; i++) { const a = s0 + i * paso, e = a + paso, m = a + paso / 2; for (const dx of [-5, 5]) { barra(L, a, x + dx, VIGA, m, x, VIGA + 13, 1.1, 'metal_painted', am); barra(L, m, x, VIGA + 13, e, x + dx, VIGA, 1.1, 'metal_painted', am); } if (i % 2) caja(L, a - 0.8, a + 0.8, x - 1, x + 1, VIGA - 2.4, VIGA - 0.8, 'fuego'); } }
    for (let s = s0; s <= s1 + 1; s += (s1 - s0) / 7) { for (const d of [-1, 1]) { for (const e of [-9, 9]) barra(L, s + e * 2.2, d * (X + 4), SUELO + 12, s, d * 22, VIGA + 4, 3.4, 'concrete', am); barra(L, s - 13, d * (X + 1), 24, s + 13, d * (X + 1), 24, 2, 'concrete', am); caja(L, s - 27, s + 27, d * (X + 5) - 5, d * (X + 5) + 5, SUELO + 8, SUELO + 15, 'concrete', 0x5a5e66, 7, 5); for (const e of [-20, -7, 7, 20]) rueda(L, s + e, d * (X + 5), 6.5, 7); } caja(L, s - 4, s + 4, -30, 30, VIGA + 13, VIGA + 20, 'metal_painted', am, 9, 7); for (let k = -3; k <= 3; k++) caja(L, s - 4.4, s - 3.8, k * 8 - 1.5, k * 8 + 1.5, VIGA + 15.5, VIGA + 17.5, k % 2 ? 'glow' : 'fuego'); }
    // la cabina, colgada de la viga derecha por cuatro tirantes
    caja(L, iza + 480, iza + 512, 19, 35, VIGA - 19, VIGA - 5, 'concrete', 0xd8d0c0, 6, 3); caja(L, iza + 478, iza + 514, 17, 37, VIGA - 5, VIGA - 3.4, 'metal_painted', am, 5); for (const s of [iza + 484, iza + 508]) for (const x of [20, 34]) barra(L, s, x, VIGA - 4, s, Math.min(x, 22), VIGA + 1, 1.4, 'metal_plate', 0x6a6e76);
    // la pluma: cuatro largueros alrededor de la pista, que sube por dentro
    const p0 = SITIOS.pluma - 16, H = (s: number) => 30 + ((s - SITIOS.pluma) / (fin - SITIOS.pluma)) * 9, m = Math.round((fin - p0) / 18), pp = (fin - p0) / m; for (let i = 0; i < m; i++) { const a = p0 + i * pp, e = a + pp; for (const d of [-1, 1]) { for (const dy of [-3.2, 15]) barra(L, a, d * 9, H(a) + dy, e, d * 9, H(e) + dy, 1.3, 'metal_painted', am); barra(L, a, d * 9, H(a) - 3.2, e, d * 9, H(e) + 15, 0.7, 'metal_painted', am); barra(L, a, d * 9, H(a) - 3.2, a, d * 9, H(a) + 15, 0.8, 'metal_painted', am); } barra(L, a, -9, H(a) + 15, a, 9, H(a) + 15, 0.8, 'metal_painted', am); barra(L, a, -9, H(a) - 3.2, a, 9, H(a) - 3.2, 0.8, 'metal_painted', am); for (const d of [-1, 1]) caja(L, a - 0.35, a + 0.35, d * 8.3 - 0.3, d * 8.3 + 0.3, H(a) + 1, H(a) + 9, i % 2 ? 'fuego' : 'glow2'); }
    for (const d of [-1, 1]) { barra(L, fin - 20, d * 9, H(fin - 20) + 15, SITIOS.pluma - 60, d * 17, VIGA + 13, 1.2, 'rust', 0x909090); barra(L, fin, d * 9, H(fin) + 15, fin, d * 13, H(fin) + 30, 1.4, 'metal_painted', am); caja(L, fin - 1.5, fin + 1.5, d * 13 - 1.5, d * 13 + 1.5, H(fin) + 30, H(fin) + 33, 'fuego'); }
    for (const [s, e, x] of SITIOS.cuelgan) for (const z of [s + 8, e - 8]) for (const d of [-1, 1]) barra(L, z, x + d * 5.6, 31, z, d * 17, VIGA, 0.35, 'rust', 0x707070);
    pon(L); }
  // contenedores colgados: el cuerpo que va debajo de cada losa
  const cont = SITIOS.cuelgan.map(([s, e, x], i) => { const L: Pieza[] = [], c = [0x3a7a94, 0xc8462e, 0xd0a03a, 0x5a8a5a, 0xc8462e][i]!; for (let k = 0; k < 3; k++) { const a = s + 0.4 + k * 22.6, z = a + 21.8; caja(L, a, z, x - 4.6, x + 4.6, 21.6, 28.7, 'metal_painted', c, 5, 0); for (let u = a + 1.5; u < z; u += 2.6) for (const d of [-1, 1]) caja(L, u, u + 1.1, x + d * 4.7 - 0.2, x + d * 4.7 + 0.2, 21.8, 28.5, 'metal_painted', c, 5); } for (const d of [-1, 1]) { caja(L, s, e, x + d * 5.6 - 0.35, x + d * 5.6 + 0.35, 28.6, 29.4, 'metal_plate', 0x60646c); caja(L, s, s + 0.6, x + d * 5.6 - 0.3, x + d * 5.6 + 0.3, 29.4, 33, 'fuego'); } return { m: pon(L), x, b: lv.blocks.find((b) => b.role === 'floor' && b.vagon === undefined && Math.abs(b.s0 - s) < 0.1)! }; });
  // el resto del convoy, por fuera de las patas: desde lo alto se ve entero; cada fila adelanta y se retrasa un poco
  const filas = [-1, 1].map((d) => { const L: Pieza[] = []; for (let s = iza - 60 + (d > 0 ? 40 : 0); s < fin + 500; ) { const n = 2 + Math.floor(r() * 3), x = d * 22, c = [0x3a7a94, 0xc8462e, 0xd0a03a, 0x5a8a5a, 0xb8b0a8]; for (let k = 0; k < n; k++) { const a = s + k * 15, h = r() < 0.4 ? 9.5 : 6; caja(L, a, a + 14.2, x - 3.4, x + 3.4, SUELO + 2.2, SUELO + 2.2 + h, 'metal_painted', c[Math.floor(r() * 5)]!, 5, 3); for (const e of [2, 11]) for (const o of [-1, 1]) L.push({ slot: 'rubber', g: prep(new THREE.CylinderGeometry(1.2, 1.2, 1, 10).rotateZ(Math.PI / 2).translate(x + o * 2.9, SUELO + 1.2, -(a + e)), r()), tint: 0x404044, tile: 4 }); }
    const z = s + n * 15; caja(L, z + 0.4, z + 7, x - 3, x + 3, SUELO + 1.2, SUELO + 8, 'metal_painted', am, 5, 3); caja(L, z + 7, z + 7.2, x - 2.6, x + 2.6, SUELO + 2, SUELO + 2.9, 'glow2'); caja(L, s - 0.2, s, x - 3, x + 3, SUELO + 2.4, SUELO + 3.1, 'fuego'); s = z + 22 + r() * 26; } return pon(L); });
  // balizas altas sobre la carga y las barreras: asoman por encima del camión de delante
  { const L: Pieza[] = []; for (const b of lv.blocks) if (b.role === 'wall' && b.vagon !== undefined && !lv.vagones![b.vagon]!.k) { const y = b.y0, ancho = b.x1 - b.x0, n = L.length; for (const x of ancho > 5 ? [b.x0 + 0.3, b.x1 - 0.3] : [(b.x0 + b.x1) / 2]) { caja(L, b.s0 + 0.6, b.s0 + 1, x - 0.2, x + 0.2, y, y + 6.5, 'metal_plate', 0x505458, 4); caja(L, b.s0 + 0.4, b.s0 + 1.2, x - 0.45, x + 0.45, y + 4.4, y + 6.5, 'fuego'); } lleva(L, n, b.s0); } pon(L, false, M0); }
  // perchas: un aro por el que pasa la nave, con sus garras; y sus cables, que se estiran
  const suelo = lv.blocks.find((b) => b.vagon !== undefined && Math.abs(b.s0 - iza) < 0.1)!, vg = suelo.vagon!, P: Pieza[] = [], C: Pieza[] = [];
  for (const u of PERCHAS) { const s = iza + u; for (const d of [-1, 1]) { caja(P, s - 2, s + 2, d * 9 - 1, d * 9 + 1, -2.6, 13, 'metal_painted', am, 5); caja(P, s - 3, s + 3, Math.min(d * 6.4, d * 10), Math.max(d * 6.4, d * 10), -3.4, -1.8, 'metal_plate', 0x70747c, 5); caja(P, s - 2.3, s - 1.9, d * 9 - 0.5, d * 9 + 0.5, 1, 11, 'fuego'); for (const e of [-1.4, 1.4]) caja(C, s + e - 0.25, s + e + 0.25, d * 12 - 0.25, d * 12 + 0.25, 0, 1, 'rust', 0x505458); } caja(P, s - 3, s + 3, -13, 13, 13, 17, 'metal_painted', am, 5); caja(P, s - 3.3, s - 3, -8, 8, 14.2, 15.8, 'glow2'); }
  // cuñas y flechas de los lanzacoches, para que la cuesta se vea de lejos
  { const L: Pieza[] = []; for (const k of SITIOS.rampas) { const n = L.length; for (const x of [k.x0, k.x1]) { const d = x === k.x0 ? -1 : 1; for (let i = 0; i < 8; i++) { const a = k.s0 + i * 6.25, h = k.y + (k.up * i) / 8; caja(L, a, a + 0.7, x + d * 0.7 - 0.3, x + d * 0.7 + 0.3, k.y - 1.6, h + 3.4 + i * 0.45, 'metal_painted', am, 5); caja(L, a - 0.15, a, x + d * 0.7 - 0.3, x + d * 0.7 + 0.3, h + 1.2, h + 3.2 + i * 0.45, i % 2 ? 'glow2' : 'fuego'); } barra(L, k.s0, x + d * 0.7, k.y - 0.6, k.s1, x + d * 0.7, k.y + k.up - 0.6, 0.9, 'metal_plate', 0x8a8e96); barra(L, k.s0, x + d * 0.7, k.y + 3.4, k.s1, x + d * 0.7, k.y + k.up + 6.6, 0.5, 'metal_painted', am); } for (let i = 1; i < 8; i++) barra(L, k.s0 + i * 6.25, k.x0, k.y + (k.up * i) / 8 - 1.8, k.s0 + i * 6.25, k.x1, k.y + (k.up * i) / 8 - 1.8, 0.7, 'metal_plate', 0x8a8e96); lleva(L, n, (k.s0 + k.s1) / 2); } pon(L, true, M0); }

  const perchas = pon(P), cables = pon(C, false), base = MG.clone(), T = new THREE.Matrix4(), E = new THREE.Matrix4(), capas = todo.map((m) => m.layers.mask), p = v3(), salta = v3(), chispa = new THREE.Color(10, 4.6, 1.1), rotos = cont.map(() => false); let visto = 0, agarra = false, llama = false, t0 = 0;
  const sube = (m: THREE.Mesh, y: number, ky = 1) => { m.matrix.copy(base).multiply(T.makeTranslation(0, y, 0)).multiply(E.makeScale(1, ky, 1)); m.matrixWorldNeedsUpdate = true; };
  return { mueve: (s) => {
    const ahora = q.estado()?.t ?? 0, seg = ahora - t0; t0 = ahora;
    if (visto < 3) { visto++; todo.forEach((m, i) => { m.layers.mask = capas[i]!; }); } // el convoy apaga las capas del paisaje de su mundo; esto se queda
    const st = q.estado(); if (!st) return; const alto = donde(lv, st, vg).y, baja = 46 * (1 - sm(iza - 620, iza - 60, s)), y = alto + baja; sube(perchas, y); sube(cables, y + 16, VIGA - y - 16);
    // el enganche: bocina al verla bajar, golpe y chispas en las garras al agarrar, y chispas mientras tira
    const cerca = s > iza - 640 && s < iza - 200, ya = alto > 0 && alto < 29.5; if (cerca && !llama) q.suena('bocina', 0, 60); llama = cerca; if (ya && !agarra) { q.suena('collapse', 0, 20); q.tiembla(0.55); q.empuja(4); } agarra = ya;
    if (seg > 0 && seg < 0.2 && ya) for (const u of PERCHAS) { const S = iza + u; if (S < s - 10 || S > s + 260) continue; for (const d of [-1, 1]) q.polvo.P.emit({ p: p.set(d * 8.6, y - 2.4, -S).applyMatrix4(base), n: (alto < 4 ? 900 : 160) * seg, v: salta.set(d * 9, -4, 14), vel: 9, spread: 1.2, color: chispa, size: 0.1, life: 0.7, grav: 22, drag: 0.4, stretch: 0.03 }); }
    cont.forEach((c, i) => { const f = blockOffset(lv, st, c.b).y < -0.3; if (f && !rotos[i]) { q.suena('collapse', Math.sign(c.x) * 0.5, 40); q.tiembla(0.2); } rotos[i] = f; });
    filas.forEach((m, i) => { m.matrix.copy(base).multiply(T.makeTranslation(0, 0, -34 * Math.sin(st.t * 0.42 + i * 2.2))); m.matrixWorldNeedsUpdate = true; });
    for (const c of cont) sube(c.m, blockOffset(lv, st, c.b).y);
  } };
};
export default monta;
