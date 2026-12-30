// Los hitos de Coronación: lo que se queda quieto para que se note la caída (la losa), el labio y las losas del salto final, y el quitamiedos de las horquillas.
// Todo es fijo y se funde en una malla por hito; las luces son un material propio, sin luces de escena.
import type { Trozos } from './trozos.ts'; import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Level, State } from '../sim/types.ts';
import type { Taller } from './caida.ts';
import { beam, box, prep, v3, type Part } from './mega.ts';
import { shared } from './shared.ts';
import { moja } from './frente.ts';
const { attribute, cameraPosition, exp, float, fract, length, mix, positionWorld, smoothstep, step, time, uv, varying, vec3, vec4 } = TSL as any;
type V = any; type P3 = THREE.Vector3; type Pieza = Part & { tile?: number; panel?: number }; type C3 = readonly [number, number, number];
/** 0, en calma; 1, la losa está a punto de soltarse o cayendo. */
const uAlarma = shared(0); /** 1, el tramo del muro con la luz baja; 0, desde que el valle se vuelve turquesa. */ export const uTarde = shared(1);
const AMBAR: C3 = [4.2, 1.9, 0.32], ROJO: C3 = [9, 0.7, 0.25], CIAN: C3 = [0.7, 6.5, 5.6], BLANCO: C3 = [7, 7, 6.4], TIZA: C3 = [2.2, 2.2, 2.05], LABIO: C3 = [4.2, 4.2, 3.9], NEGRO: C3 = [0.006, 0.008, 0.01];

/** Dónde está la losa del nivel: de qué metro a cuál, a qué altura empieza, cuánto baja y en cuánto. */
export interface Losa { s0: number; s1: number; y: number; dy: number; dur: number; id: number }
const guardada = new WeakMap<Level, Losa | null>();
export function losaDe(lv: Level): Losa | null {
  if (lv.world !== 7) return null; let q = guardada.get(lv); if (q !== undefined) return q; const B = lv.blocks.filter((b) => b.trigger?.type === 'losa' && !b.propio && !b.trigger.maza); /* la que dibuja su mapa, como el ascensor de Azoteas, ni se ladea ni arrastra la cámara */ q = B.length ? { s0: Math.min(...B.map((b) => b.s0)), s1: Math.max(...B.map((b) => b.s1)), y: B[0]!.y0, dy: B[0]!.trigger!.dy ?? 20, dur: B[0]!.trigger!.dur ?? 4, id: B[0]!.id } : null; guardada.set(lv, q); return q;
}
/** Lo que la cámara nota de la caída. `sube`, metros que se queda atrás; `mira`, cuánto baja la vista; `gira`, cabeceo en radianes; `t`, segundos desde que se soltó (−1, aún no). */
export const vuelco = { sube: 0, mira: 0, gira: 0, t: -1, /** Cuánto se abre el objetivo en el salto final. */ abre: 0, /** En el aire del salto final: 1, imagen sin desenfoque. */ limpio: 0, /** Agua en el cristal al paso de la ola. */ moja: 0 };
let asoma = 0;
const reventones = new WeakMap<Level, number>();
/** Metro donde revienta la presa, o -1. */
export const reventonDe = (lv: Level) => { let s = reventones.get(lv); if (s === undefined) { s = lv.world === 7 ? lv.sections.find((q) => /revent/i.test(q.name))?.s ?? -1 : -1; reventones.set(lv, s); } return s; };
/** Metro del labio del salto final. */
const labios = new WeakMap<Level, number>();
const labioDe = (lv: Level) => { let s = labios.get(lv); if (s === undefined) { const a = lv.sections.find((q) => /esqu/i.test(q.name))?.s ?? 1e9; s = Math.max(-1, ...lv.blocks.filter((b) => b.role === 'floor' && b.s0 >= a && b.y1 > b.y0 + 5).map((b) => b.s1)); labios.set(lv, s); } return s; };
/** En el salto final la cámara se asoma: sube, mira abajo y se abre, y vuelve antes de tocar suelo. */
function salto(lv: Level, st: State, dt: number) { const s = labioDe(lv), y = lv.blocks.find((b) => b.role === 'floor' && b.s0 > s)?.y0 ?? 0, k = s > 0 && st.mode === 1 && st.s > s - 12 && st.s < s + 700 ? Math.max(0, Math.min(1, (st.y - y - 7) / 16)) : 0; asoma += (k - asoma) * (1 - Math.exp(-(k > asoma ? 4 : 5) * dt)); vuelco.abre = asoma; vuelco.sube += asoma * 3.4; vuelco.mira += asoma * 9; }
let alza = 0;
/** Donde la coronación se acaba y empieza la bajada, la cámara sube y se abre dos segundos: se ve todo lo que falta por bajar. */
function balcon(st: State, dt: number) { const k = st.mode === 1 && st.s > 300 && st.s < 520 ? 1 : 0; alza += (k - alza) * (1 - Math.exp(-(k ? 3 : 2.2) * dt)); vuelco.abre = Math.max(vuelco.abre, alza * 0.8); vuelco.sube += alza * 5; vuelco.mira += alza; }
export function sigueLosa(lv: Level, st: State, dt: number) {
  { const k = Math.max(0, Math.min(1, (2300 - st.s) / 600)); uTarde.value = lv.world === 7 ? k * k * (3 - 2 * k) : 0; } losa(lv, st); const s2 = reventonDe(lv); vuelco.moja = s2 > 0 ? moja(st.s - s2) : 0; if (lv.world === 7) { salto(lv, st, dt); vuelco.limpio = asoma; balcon(st, dt); } else vuelco.abre = vuelco.limpio = 0; return vuelco;
}
const varias = new WeakMap<Level, Losa[]>();
/** Todas las losas que bajan con la nave encima (seis metros o más), una por punto de suelta: un mapa puede llevar varias. */
function losasDe(lv: Level): Losa[] { let q = varias.get(lv); if (!q) { const M = new Map<number, Losa>(); for (const b of lv.blocks) { const g = b.trigger; if (g?.type !== 'losa' || (g.dy ?? 20) < 6) continue; const k = Math.round(b.s0 - (g.dist ?? 120)), a = M.get(k); if (a) a.s1 = Math.max(a.s1, b.s1); else M.set(k, { s0: b.s0, s1: b.s1, y: b.y0, dy: g.dy ?? 20, dur: g.dur ?? 4, id: b.id }); } varias.set(lv, (q = [...M.values()])); } return q; }
function losa(lv: Level, st: State) {
  let L = losaDe(lv); vuelco.sube = vuelco.mira = vuelco.gira = 0; vuelco.t = -1; if (!L) return vuelco; uAlarma.value = st.s > L.s0 - 260 && st.s < L.s1 + 40 ? 1 : 0;
  let m = -1; for (const g of losasDe(lv)) for (const q of st.marks) if (q[0] === g.id && q[1] > m) { m = q[1]; L = g; } if (m < 0) return vuelco;
  const t = st.t - m, f = (a: number) => { const k = Math.max(0, Math.min(1, a / L.dur)); return L.dy * k * k * (3 - 2 * k); }; vuelco.t = t; if (t > L.dur + 1.2) return vuelco;
  const v = (f(t + 0.01) - f(t - 0.01)) / 0.02 / 8, golpe = t > L.dur ? Math.exp(-(t - L.dur) * 5) * Math.sin((t - L.dur) * 16) : 0;
  if (L.dy < 0 && lv.world === 1) { vuelco.sube = (f(t - 0.38) - f(t)) * 0.45; vuelco.mira = -vuelco.sube * 0.5; return vuelco; } // la que sube: la cámara, por delante de la losa y nunca debajo
  vuelco.sube = (f(t) - f(t - 0.38)) * (L.dy < 0 ? 0.25 : 1) - golpe * 0.7; vuelco.mira = v * 2.4; vuelco.gira = v * (Math.sin(t * 5.1) * 0.02 + Math.sin(t * 2.3) * 0.028) + golpe * 0.02; return vuelco;
}

class Hitos {
  private v: Taller; private o = new Float64Array(12); private luces: { g: THREE.BufferGeometry; c: C3; f: number }[] = [];
  constructor(v: Taller) { this.v = v; }
  *monta(): Trozos { const L = losaDe(this.v.lv); if (L) yield* this.pozo(L); yield* this.salto(); yield; this.cresta(); yield; this.horquillas(); yield; this.enciende(); }
  /** Base en un punto de la pista: x a la derecha, y hacia arriba, −z hacia delante. */
  private en(s: number, x: number, y: number) { const o = this.o; this.v.env.cu.at(s, x, y, o as any, true); const U = v3(o[6], o[7], o[8]), F = v3(o[9], o[10], o[11]).normalize(), R = v3().crossVectors(F, U).normalize(); return new THREE.Matrix4().makeBasis(R, U, F.negate()).setPosition(o[0]!, o[1]!, o[2]!); }
  private p(s: number, x: number, y: number) { return v3().setFromMatrixPosition(this.en(s, x, y)); }
  private luz(g: THREE.BufferGeometry, c: C3, f = 0) { this.luces.push({ g, c, f }); }
  private sec(r: RegExp) { return this.v.lv.sections.find((q) => r.test(q.name))?.s ?? -1; }
  private funde(L: Pieza[], s: number) { const C = new THREE.Matrix4().setPosition(this.p(s, 0, 0)), I = C.clone().invert(); for (const q of L) q.g.applyMatrix4(I); this.v.gigante(L, C, { poda: false, sombra: false }); }

  /** El resto de la calzada, que no cae: arcenes rotos, pilas pintadas cada tres metros y vigas con luz a lo largo. Desde la nave, todo eso sube. */
  private *pozo(Z: Losa): Trozos {
    const L: Pieza[] = [], r = () => this.v.R(), put = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 7) => L.push({ slot, g: prep(g, r()), tint, tile }), a = Z.s0 - 30, z = Z.s1 + 24;
    for (const d of [-1, 1]) {
      for (let s = a; s < z; s += 10) { yield; // arcén: se ha partido por dentro y enseña los hierros
        const x = 19.2 + r() * 1.3, w = 26 - x, M = this.en(s + 5, 0, Z.y), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); put('concrete', q(box(w, 1.9, 10.2, v3(d * (x + w / 2), -1, 0))), 0xa89c88); if (r() < 0.75) put('concrete', q(box(0.7, 0.8 + r() * 0.6, 9.4, v3(d * 25.6, 0.3, 0))), 0x958a78, 5);
        for (let i = 0; i < 3; i++) { const e = v3(d * x, -0.6 - r(), -4 + r() * 8); put('rust', q(beam(e, e.clone().add(v3(-d * (0.4 + r() * 0.7), -0.6 - r() * 1.8, r() - 0.5)), 0.13)), 0x9a6040); }
      }
      // el pozo: muro de hormigón por tongadas de seis metros, con contrafuertes y huecos por donde se ve el valle. Desde la nave, todo él sube
      const N = Math.floor((z - a) / 12); for (let i = 0; i < N; i++) { yield; const s = a + i * 12, abre = i % 9 > 6; for (let h = 1.5, k = 0; h < 66; h += 6, k++) { if (abre && h < 34) continue; const roto = h < 3 ? r() * 2.5 : 0; put('concrete', box(k % 2 ? 1.8 : 2.4, 5.7 - roto, 12.1, v3(0, 0, 0)).applyMatrix4(this.en(s + 6, d * 25.4, Z.y - h - 2.85 - roto / 2)), k % 2 ? 0x776e60 : 0xb8ac98, 8); }
        if (i % 3 === 0 && !abre) put('concrete', box(2.6, 64, 2.2, v3(0, -34, 0)).applyMatrix4(this.en(s + 1, d * 24, Z.y)), 0x988c7a, 8); }
      for (let s = a; s < z; s += 20) this.luz(beam(this.p(s + 1.5, d * 23.6, Z.y - Z.dy), this.p(s + 18.5, d * 23.6, Z.y - Z.dy), 0.3), CIAN, 0.2); // la única raya: a esa altura para
      for (let s = a + 16, i = 0; s < z; s += 54, i++) { // regla de embalse, cada dos metros una marca, y su foco: se cuentan los metros que caes
        const M = this.en(s, d * 22.7, Z.y), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); for (let h = 1; h < 34; h += 2) put('metal_painted', q(box(0.3, h % 4 === 1 ? 1 : 0.5, h % 4 === 1 ? 3 : 1.6, v3(0, -h, 0))), h % 8 < 4 ? 0xeae4d6 : 0xb8402c, 4);
        put('steel', q(beam(v3(d * 1.4, 0, 0), v3(d * 1.4, 11, 0), 0.4)), 0x7a7f80); put('steel', q(beam(v3(d * 1.4, 11, 0), v3(-d * 3, 11.6, 0), 0.3)), 0x7a7f80); this.luz(q(box(1.8, 0.25, 0.9, v3(-d * 3, 11.35, 0))), BLANCO); this.luz(q(box(1, 1, 1, v3(d * 1.4, 12, 0))), ROJO, 1);
      }
    }
    for (let s = a; s < z; s += 20) this.luz(box(50, 1.5, 20.4, v3(0, 0, 0)).applyMatrix4(this.en(s + 10, 0, Z.y - Z.dy - 16)), NEGRO); // el fondo del pozo, negro: es lo que asoma por las juntas
    for (let s = Z.s0 + 20, i = 0; s < Z.s1 - 20; s += 84, i++) { // pórticos de los que colgaba: se quedan arriba con los cables cortados
      const M = this.en(s, 0, Z.y), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); for (const d of [-1, 1]) this.celosia(L, M.clone().multiply(new THREE.Matrix4().makeTranslation(d * 23.2, 0, 0)), 2.2, 0, 19); put('rust', q(box(49, 1.8, 1.8, v3(0, 20, 0))), 0x8a5c40, 5); for (let k = 0; k < 6; k++) this.luz(q(box(3.4, 0.35, 0.3, v3(-15 + k * 6, 20, 1.3))), k % 2 ? ROJO : AMBAR, 1);
      for (const x of [-14, -8, 8, 14]) { const l = 2.5 + r() * 3.5; put('steel', q(beam(v3(x, 19, 0), v3(x + (r() - 0.5) * 2, 19 - l, (r() - 0.5) * 3), 0.24)), 0x8a8f90); }
    }
    // la grieta: cruza la calzada en el metro donde se suelta, y se ve desde lejos
    for (let k = 0, x = -16, dz = 0; x < 16; k++) { const w = 1.6 + r() * 1.8, n = (r() - 0.5) * 3; this.luz(beam(this.p(Z.s0 - 1.5 + dz, x, Z.y + 0.06), this.p(Z.s0 - 1.5 + n, Math.min(16, x + w), Z.y + 0.06), 0.5, 0.06), ROJO, 1); x += w; dz = n; }
    // la terraza donde para: dos torres de luz que se ven desde arriba
    for (const d of [-1, 1]) { const M = this.en(Z.s1 + 14, d * 21, Z.y - Z.dy), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); put('concrete', q(box(6, 60, 6, v3(0, -4, 0))), 0xb0a694, 8); put('metal_painted', q(box(7, 4, 7, v3(0, 27, 0))), 0x3f8f88, 5); for (const e of [-3.1, 3.1]) this.luz(q(box(0.5, 24, 0.5, v3(e, 13, 3.1))), CIAN); }
    for (const x of [-12, -6, 0, 6, 12]) this.luz(beam(this.p(Z.s1 + 3, x - 2.4, Z.y - Z.dy + 0.07), this.p(Z.s1 + 3, x + 2.4, Z.y - Z.dy + 0.07), 0.9, 0.08), CIAN);
    this.funde(L, (Z.s0 + Z.s1) / 2);
  }

  /** El salto final: postes blancos que crecen hasta el labio y, abajo, las dos losas entre las que se elige, recuadradas de luz y con su columna. */
  private *salto(): Trozos {
    const lv = this.v.lv, a = this.sec(/esqu/i); if (a < 0) return; const B = lv.blocks.filter((b) => b.role === 'floor' && b.s0 >= a), labio = B.filter((b) => b.y1 > b.y0 + 5).sort((p, q) => q.s1 - p.s1)[0]; if (!labio) return; const L: Pieza[] = [], r = () => this.v.R(), put = (slot: string, g: THREE.BufferGeometry, tint: number, tile = 6) => L.push({ slot, g: prep(g, r()), tint, tile });
    const y = (s: number) => labio.y0 + (labio.y1 - labio.y0) * Math.max(0, Math.min(1, (s - labio.s0) / (labio.s1 - labio.s0)));
    for (let i = 0; i <= 7; i++) { yield; const s = labio.s1 - 140 + i * 20, h = 5 + i * 1.7; for (const d of [-1, 1]) { const x = s < labio.s0 ? (d < 0 ? -18.5 : 18.5) : d < 0 ? labio.x0 - 2.4 : 18.5, M = this.en(s, x + d * 0.6, y(s)); this.celosia(L, M, 1.7, -7, h); this.luz(box(1.2, 0.5, 1.2, v3(0, h + 0.3, 0)).applyMatrix4(M), TIZA); if (i > 4) this.luz(box(0.25, h - 1, 0.25, v3(-d * 1.05, h / 2, 1.05)).applyMatrix4(M), TIZA); } }
    // los últimos 60 m: galones blancos cada vez más juntos y el labio, blanco de lado a lado
    { const c = (labio.x0 + labio.x1) / 2, w = (labio.x1 - labio.x0) / 2 - 0.9, pinta = (s: number, x: number, s1: number, x1: number, g: number, k: C3) => this.luz(beam(this.p(s, x, y(s) + 0.09), this.p(s1, x1, y(s1) + 0.09), g, 0.08), k); for (let k = 0, s = labio.s1 - 5; k < 6; k++, s -= 6.5 + k * 1.3) for (const e of [-1, 1]) pinta(s - 5, c + e * w, s, c, 1.15, TIZA); for (const x of [labio.x0 + 0.35, labio.x1 - 0.35]) pinta(labio.s0 + 1, x, labio.s1 - 1, x, 0.5, TIZA); }
    // pilas de un puente que no se acabó, a los dos lados del vuelo: suben a tu paso mientras caes, y se ve cuánto queda hasta el agua
    const fondo = B.find((b) => b.s0 > labio.s1)?.y0 ?? labio.y1 - 50; for (let i = 0; i < 7; i++) for (const d of [-1, 1]) { yield; const s = labio.s1 + 26 + i * 40, H = labio.y1 - 3 - i * 2.5 - r() * 4, M = this.en(s, d * 31, H), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); this.celosia(L, M, 5, fondo - H - 56, 0); put('concrete', q(box(9, 9, 9, v3(0, fondo - H - 50, 0))), 0xb0a694, 9); put('rust', q(box(7, 1, 7, v3(0, 0.4, 0))), 0x8a6248, 5); for (const e of [-1.6, 1.6]) put('rust', q(beam(v3(e, 0, 0), v3(e - d * (2 + r() * 3), 1 + r() * 2, -7 - r() * 5), 0.7)), 0x9a6040); this.luz(q(box(0.9, 0.9, 0.9, v3(0, 1.6, 0))), ROJO); for (const h of [0, 12]) this.luz(box(0.3, 0.5, 5.6, v3(-d * 2.9, fondo - H + h, 0)).applyMatrix4(M), CIAN); }
    this.luz(beam(this.p(labio.s1 - 0.8, labio.x0, y(labio.s1) + 0.08), this.p(labio.s1 - 0.8, labio.x1, y(labio.s1) + 0.08), 1.8, 0.14), LABIO);
    const abajo = B.filter((b) => b.s0 > labio.s1 && b.x1 - b.x0 < 18), izq = abajo.filter((b) => b.x0 < -4 && b.s0 < labio.s1 + 520), der = abajo.filter((b) => b.x0 > 0), W: P3[] = [];
    for (const G of [izq, der]) { yield; if (!G.length) continue; const s0 = Math.min(...G.map((b) => b.s0)), s1 = Math.max(...G.map((b) => b.s1)), x0 = G[0]!.x0, x1 = G[0]!.x1, h = G[0]!.y0 + 0.1, c = G === izq ? CIAN : AMBAR; for (let s = s0; s < s1; s += 20) for (const x of [x0 - 0.8, x1 + 0.8]) this.luz(beam(this.p(s, x, h), this.p(Math.min(s1, s + 18), x, h), 1.1, 0.5), c); for (let k = 0; k < 4; k++) this.luz(beam(this.p(s0 + 1 + k * 9, x0, h), this.p(s0 + 1 + k * 9, x1, h), k ? 0.8 : 2.2, 0.1), c); if (G === izq) for (let s = s0 + 48; s < s1 - 6; s += 20) this.luz(beam(this.p(s, x0 + 1, h), this.p(s, x1 - 1, h), 0.45, 0.08), c); for (let s = s0 + 4; s < Math.min(s1, s0 + 210); s += 34) for (const e of [x0 - 1.6, x1 + 1.6]) { const M = this.en(s, e, h); put('rust', beam(v3(0, -6, 0), v3(0, 9, 0), 0.55).applyMatrix4(M), 0x9a7050); this.luz(box(0.4, 6.5, 0.4, v3(0, 5.4, 0.35)).applyMatrix4(M), c); } W.push(this.p(s0 + 14, x0 - 5, h - 4), this.p(s0 + 14, x1 + 5, h - 4)); }
    yield; this.funde(L, labio.s1); if (W.length) this.columnas(W);
  }
  /** Torre de celosía oxidada, como la de los arcos: cuatro patas, aspas y marcos. `w`, lado; de `a` a `b` en vertical. */
  private celosia(L: Pieza[], M: THREE.Matrix4, w: number, a: number, b: number) {
    const k = w / 2, g = Math.max(0.16, w * 0.1), put = (p: P3, q: P3, r: number, c: number) => L.push({ slot: 'rust', g: prep(beam(p, q, r).applyMatrix4(M), this.v.R()), tint: c, tile: 5 }), E = [[-k, -k], [k, -k], [k, k], [-k, k]] as const, n = Math.max(1, Math.round((b - a) / (w * 1.35))), h = (b - a) / n;
    E.forEach(([x, z], i) => { put(v3(x, a, z), v3(x, b, z), g * 1.5, 0x9a6a48); const [X, Z] = E[(i + 1) % 4]!; for (let j = 0; j < n; j++) { const y = a + j * h; put(v3(x, y + h, z), v3(X, y + h, Z), g, 0x8a5c40); put(j % 2 ? v3(x, y, z) : v3(X, y, Z), j % 2 ? v3(X, y + h, Z) : v3(x, y + h, z), g * 0.8, 0xa87852); } });
  }
  /** La primera cresta: flechas y raya de luz donde se acaba el suelo, y la isla de caída recuadrada y con dos columnas a su izquierda, fuera del vuelo. */
  private cresta() {
    const F = this.v.lv.blocks.filter((b) => b.role === 'floor'), a = F.filter((b) => b.s1 > 860 && b.s1 <= 910 && b.x1 - b.x0 < 20).sort((p, q) => q.s1 - p.s1)[0], I = a && F.filter((b) => b.s0 > a.s1 && b.s0 < a.s1 + 180 && b.x1 <= 0); if (this.v.lv.world !== 7 || !a || !I?.length) return;
    const ya = a.y1 + 0.08, c = (a.x0 + a.x1) / 2; this.luz(beam(this.p(a.s1 - 0.8, a.x0, ya), this.p(a.s1 - 0.8, a.x1, ya), 1.1, 0.1), CIAN);
    for (let k = 0; k < 3; k++) for (const e of [-1, 1]) this.luz(beam(this.p(a.s1 - 8 - k * 9, c + e * 4.5, ya), this.p(a.s1 - 4.5 - k * 9, c, ya), 0.7, 0.08), CIAN);
    const s0 = Math.min(...I.map((b) => b.s0)), s1 = Math.max(...I.map((b) => b.s1)), x0 = Math.min(...I.map((b) => b.x0)), x1 = Math.max(...I.map((b) => b.x1)), h = I[0]!.y0 + 0.1;
    for (let s = s0; s < s1; s += 20) for (const x of [x0 - 0.8, x1 + 0.8]) this.luz(beam(this.p(s, x, h), this.p(Math.min(s1, s + 18), x, h), 0.8, 0.4), CIAN); for (let k = 0; k < 4; k++) this.luz(beam(this.p(s0 + 1 + k * 9, x0, h), this.p(s0 + 1 + k * 9, x1, h), k ? 0.7 : 1.8, 0.1), CIAN);
    this.columnas([this.p(s0 + 8, x0 - 5, h - 4), this.p(s1 - 8, x0 - 5, h - 4)]);
  }
  private columnas(W: P3[]) {
    const g0 = new THREE.CylinderGeometry(1.5, 2.6, 190, 14, 1, true).translate(0, 95, 0).toNonIndexed(), P: number[] = [], U: number[] = [], K: number[] = [], n = g0.attributes.position!.count; W.forEach((w, i) => { for (let k = 0; k < n; k++) { P.push(g0.attributes.position!.getX(k) + w.x, g0.attributes.position!.getY(k) + w.y, g0.attributes.position!.getZ(k) + w.z); U.push(g0.attributes.uv!.getX(k), g0.attributes.uv!.getY(k)); K.push(i < 2 ? 0 : 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g0.dispose();
    const m = this.mat('columna', () => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); m.fog = false; const h: V = uv().y, l: V = length(positionWorld.sub(cameraPosition)); m.colorNode = vec4(mix(vec3(0.25, 1.5, 1.35), vec3(1.7, 0.85, 0.2), varying(attribute('aK', 'float'))).mul(h.oneMinus().mul(h.oneMinus())).mul(smoothstep(20, 90, l)), 1); return m; }); const o = new THREE.Mesh(g, m); o.name = 'columnas'; o.renderOrder = 3; o.matrixAutoUpdate = false; g.computeBoundingSphere(); this.v.root.add(o);
  }

  /** Quitamiedos por fuera de las horquillas, seguido y con galones: se lee de un vistazo que la calzada gira. */
  private horquillas() {
    const N = this.v.lv.sections; for (let i = 0; i < N.length - 1; i++) { if (!/horquilla/i.test(N[i]!.name)) continue; const a = N[i]!.s + 20, z = N[i + 1]!.s - 20, d = /1/.test(N[i]!.name) ? -1 : 1, L: Pieza[] = [], put = (slot: string, g: THREE.BufferGeometry, tint: number) => L.push({ slot, g: prep(g, this.v.R()), tint, tile: 5 });
      for (let s = a, k = 0; s < z; s += 10, k++) { const M = this.en(s + 5, 0, this.v.hy(s + 5)), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M), x = d * 18.9; put('metal_painted', q(box(0.5, 1.1, 10.8, v3(x, 1.5, 0))), k % 2 ? 0xeae4d6 : 0xd23a22); put('concrete', q(box(1.2, 5, 1.2, v3(x + d * 0.6, -1.4, 0))), 0xb0a694); this.luz(q(box(0.2, 0.25, 9.4, v3(x - d * 0.2, 2.25, 0))), AMBAR);
        if (k % 3 === 1) { put('steel', q(box(0.3, 4.6, 7.4, v3(x + d * 0.5, 4.9, 0))), 0x23282b); for (const e of [-1.9, 1.3]) { const c = v3(x + d * 0.3, 4.9, e); this.luz(q(beam(c.clone().add(v3(0, 1.8, 1.4)), c.clone().add(v3(0, 0, -0.5)), 0.34, 0.6)), AMBAR); this.luz(q(beam(c.clone().add(v3(0, -1.8, 1.4)), c.clone().add(v3(0, 0, -0.5)), 0.34, 0.6)), AMBAR); } } }
      // valla baja por dentro, que deja ver el vacío
      for (let s = a, k = 0; s < z; s += 10, k++) { const M = this.en(s + 5, -d * 18.6, this.v.hy(s + 5)), q = (g: THREE.BufferGeometry) => g.applyMatrix4(M); for (const h of [0.7, 1.5]) put('steel', q(box(0.16, 0.16, 9.8, v3(0, h, 0))), 0x9aa0a0); put('steel', q(box(0.3, 2.6, 0.3, v3(0, 0.4, 0))), 0x9aa0a0); if (k % 2 === 0) this.luz(q(box(0.4, 0.4, 0.4, v3(0, 1.9, 0))), ROJO); }
      this.funde(L, (a + z) / 2); }
  }

  private mat<T extends THREE.Material>(k: string, f: () => T): T { const c = (this.v.env as any).mats.cache as Map<string, THREE.Material>, key = 'hito|' + k; let m = c.get(key) as T | undefined; if (!m) { m = f(); m.name = key; c.set(key, m); } return m; }
  /** Todas las luces en una malla. `aF`: 0, fija; entre medias, sube con la alarma; 1, parpadea con ella. */
  private enciende() {
    const P: number[] = [], C: number[] = []; for (const { g, c, f } of this.luces) { const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position!; for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); C.push(c[0], c[1], c[2], f); } g.dispose(); if (q !== g) q.dispose(); } this.luces.length = 0; if (!P.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(C, 4)); g.computeBoundingSphere();
    const m = this.mat('luz', () => { const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; const a: V = varying(attribute('aL', 'vec4')), l: V = length(positionWorld.sub(cameraPosition)), late: V = step(0.45, fract(time.mul(3.2))).mul(2).add(0.25), k: V = mix(mix(float(1), float(1.5), uAlarma), mix(float(0.7), late, uAlarma), step(0.9, a.w)); m.colorNode = vec4(a.xyz.mul(k).mul(exp(l.mul(-0.0011)).mul(0.9).add(0.1)), 1); return m; }), o = new THREE.Mesh(g, m); o.name = 'luces de hitos'; o.matrixAutoUpdate = false; o.frustumCulled = false; this.v.root.add(o);
  }
}
/** Levanta los hitos del nivel. */
export function hitosPresa(v: Taller): Trozos { return new Hitos(v).monta(); }

