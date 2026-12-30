// Qué se ve venir: la cámara de carrera (copia de `present()` en src/game.ts, sin temblores ni los tirones de campo de turbo y derribos) y un rayo a cada peligro sobre la curva dibujada.
// Tapan los suelos, muros y techos del nivel, y con ellos las crestas. El decorado (arcos, edificios, humo, noche) NO se mira.
import { Curve } from '../../../src/track/curve.ts';
import { subidas } from '../../../src/track/subidas.ts';
import { blockOffset, markOf, topAt } from '../../../src/sim/sim.ts';
import { curso, O } from '../../../src/sim/oleada.ts';
import type { Block, Level, State } from '../../../src/sim/types.ts';
import { en, type Ruta } from './base.ts';
import { huecos } from './partidas.ts'; import { hitos } from '../../../src/track/hitos.ts';

type V = [number, number, number];
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), D = Math.PI / 180;
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const ease = (o: { x: number; v: number }, to: number, w: number, dt: number) => { const e = Math.exp(-w * dt), d = o.x - to, q = (o.v + w * d) * dt; o.x = to + (d + q) * e; o.v = (o.v - w * q) * e; return o.x; };

export interface Toma { t: number; st: State; sc: number; p: V; f: V; r: V; u: V; ty: number }
export const CADA = 0.1;
/** La cámara a lo largo de una ruta, a 60 Hz; se guarda una toma cada `CADA` segundos. */
export function camara(lv: Level, cu: Curve, r: Ruta): Toma[] {
  const dt = 1 / 60, out: Toma[] = [], b: number[] = Array(12).fill(0), mundo = (s: number, x: number, y: number): V => { cu.at(s, x, y, b); return [b[0]!, b[1]!, b[2]!]; };
  const techos: [number, number][] = []; for (const q of lv.blocks.filter((z) => z.role === 'roof').sort((p, q) => p.s0 - q.s0)) { const l = techos[techos.length - 1]; if (l && q.s0 - l[1] < 110) l[1] = Math.max(l[1], q.s1); else techos.push([q.s0, q.s1]); }
  const fl = lv.blocks.filter((q) => q.role === 'floor'), bordes: number[] = []; for (const z of fl) if (z.x1 > -10 && z.x0 < 10 && !fl.some((q) => q !== z && !q.motion && !q.trigger && Math.abs(q.s0 - z.s1) < 1 && Math.abs(q.y0 - z.y1) < 0.6 && q.x0 <= z.x0 + 0.5 && q.x1 >= z.x1 - 0.5)) bordes.push(z.s1); for (const z of lv.blocks) if (z.role !== 'floor' && z.role !== 'roof') bordes.push(z.s0); bordes.sort((p, q) => p - q);
  const S0 = r.st[0]!, C = { x: { x: S0.x * 0.8, v: 0 }, l: { x: S0.x * 0.84, v: 0 }, y: { x: S0.y, v: 0 }, r: { x: 0, v: 0 }, vy: { x: 0, v: 0 }, tc: { x: 0, v: 0 }, ek: { x: 0, v: 0 } }; let lastY = S0.y, fov = 68, up: V | null = null;
  for (let i = 0, n = 0; i < r.st.length; i += 2, n++) {
    const st = r.st[i]!, { s, x, y, v } = st, fast = clamp((v - 30) / 70, 0, 1.25), top = clamp((v - 85) / 40, 0, 1);
    let kt = 0; const ramp = Math.max(75, v * 1.35); for (const [a, z] of techos) { const d = s < a - 6 ? a - 6 - s : s > z + 14 ? s - z - 14 : 0, q = clamp(1 - d / ramp, 0, 1); kt = Math.max(kt, q * q * q * (q * (q * 6 - 15) + 10)); }
    const L = Math.max(70, v * 1.9); let kr = st.mode === 1 ? 1 : 0; for (const e of bordes) { if (e < s - 12) continue; if (e > s + L) break; const q = clamp((L - (e - s)) / (L * 0.55), 0, 1); kr = Math.max(kr, q * q * (3 - 2 * q)); }
    const tc = ease(C.tc, kt, 9, dt), rise = ease(C.ek, kr, 3.2, dt) * (1 - tc), sc = s - (7.3 + fast * 1.1 + rise * 1.3 - tc * 0.5);
    const cx = ease(C.x, x * 0.8, 6.5, dt), lx = ease(C.l, x * 0.84, 8, dt), rl = ease(C.r, st.vx * 0.0016, 4, dt), vy = ease(C.vy, st.vy, 11, dt), gy = st.mode === 0 ? y : y * 0.72 + lastY * 0.28; lastY += (y - lastY) * (1 - Math.exp(-5 * dt)); const cy = ease(C.y, gy, 17, dt);
    const p = mundo(sc, cx, cy + 3.35 + rise * 1.95 - tc * 1.1 - clamp(vy, -30, 10) * 0.035), mira = mundo(s + 20 + fast * 8, lx, cy - 0.75 - rise * 1.85 - tc * 0.3 + clamp(vy, -40, 6) * 0.05); cu.at(s + 2, 0, 0, b, true);
    const quiero: V = [b[6]! + b[3]! * rl, b[7]! + b[4]! * rl, b[8]! + b[5]! * rl], k = 1 - Math.exp(-14 * dt); up = up ? uni([up[0] + (quiero[0] - up[0]) * k, up[1] + (quiero[1] - up[1]) * k, up[2] + (quiero[2] - up[2]) * k]) : uni(quiero);
    fov += (clamp(68 + fast * 24 + top * 5, 50, 118) - fov) * (1 - Math.exp(-7 * dt));
    if (n % Math.round(CADA * 60) === 0) { const f = uni(sub(mira, p)), R = uni(cruz(f, up)); out.push({ t: st.t, st, sc, p, f, r: R, u: cruz(R, f), ty: Math.tan((fov / 2) * D) }); }
  }
  return out;
}

/** ¿Hay algo entre la cámara y el punto de pista (s, x, y)? Corta el rayo con la sección de la pista cada 2 m. */
function tapado(lv: Level, cu: Curve, por: Block[][], c: Toma, W: V, s: number): boolean {
  const P = c.p, dx = W[0] - P[0], dy = W[1] - P[1], dz = W[2] - P[2], i0 = Math.ceil((c.sc + 1 + cu.before) / cu.step), i1 = Math.floor((s - 0.6 + cu.before) / cu.step); let ax = 0, ay = 0, hay = false;
  for (let i = i0; i <= i1; i++) {
    const j = i * 3, fx = cu.f[j]!, fy = cu.f[j + 1]!, fz = cu.f[j + 2]!, den = dx * fx + dy * fy + dz * fz, qx = cu.p[j]! - P[0], qy = cu.p[j + 1]! - P[1], qz = cu.p[j + 2]! - P[2]; if (Math.abs(den) < 1e-6) { hay = false; continue; }
    const k = (qx * fx + qy * fy + qz * fz) / den; if (k <= 0 || k >= 1) { hay = false; continue; }
    const ex = dx * k - qx, ey = dy * k - qy, ez = dz * k - qz, x = ex * cu.r[j]! + ey * cu.r[j + 1]! + ez * cu.r[j + 2]!, y = ex * cu.u[j]! + ey * cu.u[j + 1]! + ez * cu.u[j + 2]!; if (Math.abs(x) > 45 || Math.abs(y) > 90) { hay = false; continue; }
    const S = i * cu.step - cu.before, L = por[i];
    if (L) for (const b of L) {
      let ox = 0, oy = 0; if (b.motion || b.trigger) { const o = blockOffset(lv, c.st, b); if (o.gone) continue; ox = o.x; oy = o.y; } if (x < b.x0 + ox || x > b.x1 + ox) continue;
      const arr = topAt(b, S) + oy - 0.05, aba = Math.min(b.y0, b.y1) - b.th + oy; if (y < arr && y > aba) return true;
      if (hay && S - cu.step >= b.s0 && ax > b.x0 + ox && ax < b.x1 + ox && ((ay >= arr && y <= aba) || (ay <= aba && y >= arr))) return true; // losa fina cruzada entre dos cortes
    }
    ax = x; ay = y; hay = true;
  }
  return false;
}

export type Clase = 'hueco' | 'estrechamiento' | 'muro' | 'piso' | 'móvil' | 'aparece' | 'ataque';
/** `col`: columnas de puntos [s, x, y], de cerca a lejos o de abajo arriba; se mira cuánto ángulo abarca lo que se ve de cada una. */
export interface Peligro { clase: Clase; s: number; x0: number; x1: number; col: V[][]; b?: Block; /** ataque de una oleada: no se ve hasta que avisa */ a?: number }
const tira = (a: V, b: V, n = 5): V[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n]);
const anchos = (x0: number, x1: number) => (x1 - x0 < 5 ? [(x0 + x1) / 2] : [x0 + (x1 - x0) * 0.15, (x0 + x1) / 2, x1 - (x1 - x0) * 0.15]);
export function peligros(lv: Level): Peligro[] {
  const out: Peligro[] = [], suelo = lv.blocks.filter((b) => b.role === 'floor' && !b.atajo), H = huecos(lv), Z = hitos(lv);
  // carriles que se acaban: por dónde sigue el suelo a esa misma x
  const bordes = new Map<number, { x: number; y: number; n: number; yn: number }[]>();
  for (const x of [-12, -6, 0, 6, 12]) {
    const L = suelo.filter((b) => b.x0 < x && b.x1 > x).sort((a, b) => a.s0 - b.s0); let fin = -1, y = 0;
    for (let i = 0; i <= L.length; i++) { const b = L[i]; if (fin > 0 && (!b || b.s0 > fin + 1) && fin < lv.length - 5) { const k = Math.round(fin), z = b && b.s0 < fin + 90 ? b : null; if (!bordes.has(k)) bordes.set(k, []); bordes.get(k)!.push({ x, y, n: z ? z.s0 : fin + 90, yn: z ? z.y0 : y }); } if (b && b.s1 > fin) { fin = b.s1; y = b.y1; } }
  }
  for (const [s, L] of bordes) {
    const h = H.some((q) => Math.abs(q.s - s) < 1.5), g: (typeof L)[] = []; for (const q of L) { const u = g[g.length - 1]; if (u && q.x - u[u.length - 1]!.x < 7) u.push(q); else g.push([q]); }
    // unos carriles que se acaban poco antes de un hueco con postes: los postes ya enmarcan por dónde se sigue
    for (const u of g) out.push({ clase: h ? 'hueco' : 'estrechamiento', s, x0: u[0]!.x - 3, x1: u[u.length - 1]!.x + 3, col: [...(h ? [] : Z.filter((z) => z.s > s && z.s < s + 110 && (z.x1 < u[0]!.x + 1.5 || z.x0 > u[u.length - 1]!.x - 1.5)).flatMap((z) => [z.x0 - 1.5, z.x1 + 1.5].map((x) => tira([z.s, x, z.y], [z.s, x, z.y + z.alto])))), ...u.map((q) => tira([s, q.x, q.y + 0.1], [q.n, q.x, q.yn + 0.1])), ...(h ? Z.filter((z) => Math.abs(z.hueco - s) < 1.5).flatMap((z) => [z.x0 - 1.5, z.x1 + 1.5].map((x) => tira([z.s, x, z.y], [z.s, x, z.y + z.alto]))) : [])] });
  }
  for (const { b, dh } of subidas(lv).values()) if (!b.trigger && !b.motion) out.push({ clase: 'piso', s: b.s0, x0: b.x0, x1: b.x1, col: anchos(b.x0, b.x1).map((x) => tira([b.s0, x, b.y0 - dh + 0.1], [b.s0, x, b.y0])) });
  for (const b of lv.blocks) {
    if (b.atajo || b.role === 'roof') continue; const clase: Clase | null = b.trigger?.type === 'arrive' ? 'aparece' : b.motion ? 'móvil' : b.role !== 'floor' ? 'muro' : null; if (!clase) continue;
    // las paredes de un túnel empiezan bajo el suelo: solo cuenta lo que asoma
    const base = Math.max(b.y0 - b.th, b.role === 'floor' ? -1e9 : Math.min(b.y0 - 0.5, suelo.reduce((m, q) => (q.s0 <= b.s0 + 1 && q.s1 >= b.s0 - 1 && topAt(q, b.s0) < b.y0 && q.x0 < b.x1 && q.x1 > b.x0 ? Math.max(m, topAt(q, b.s0)) : m), -1e9)));
    // de una plataforma que se mueve se ve la cara de arriba; de lo demás, la de enfrente
    out.push({ clase, s: b.s0, x0: b.x0, x1: b.x1, b, col: anchos(b.x0, b.x1).flatMap((x) => [tira([b.s0, x, base + 0.1], [b.s0, x, b.y0]), ...(b.role === 'floor' && b.motion ? [tira([b.s0, x, b.y0 + 0.1], [b.s1, x, b.y1 + 0.1], 8)] : [])]) });
  }
  for (const b of lv.blades) out.push({ clase: 'móvil', s: b.s, x0: b.x - b.r1, x1: b.x + b.r1, col: [tira([b.s, b.x, Math.max(b.y - b.r1, 0.1)], [b.s, b.x, b.y + b.r1])] });
  for (const a of lv.oleadas ?? []) out.push({ clase: 'ataque', s: a.s0, x0: a.x0, x1: a.x1, a: a.id, col: anchos(a.x0, a.x1).map((x) => (a.k === 'taladro' ? tira([a.s0, x, a.y + 0.1], [a.s1, x, a.y + 0.1]) : tira([a.s0 - O.franja, x, a.y + 0.1], [a.s0, x, a.y + 0.1]))) });
  return out.sort((a, b) => a.s - b.s);
}

export interface Aviso { clase: Clase; s: number; x: number; /** si la nave, al llegar, va por ahí: mismo carril (±3 m) y misma altura */ ruta: boolean; /** segundos que lleva a la vista al llegar */ t: number; /** por qué no antes */ por: 'pequeño' | 'tapado' | 'fuera de cuadro' | 'solo el borde' | '' }
/** En el último segundo y medio la nave ha pasado por su carril y a su altura: sin hacer nada, le habría tocado. */
function porAhi(r: Ruta, g: Peligro): boolean {
  const i1 = en(r, g.s - 3), y = g.col[0]![0]![2]; for (let i = Math.max(0, i1 - 180); i <= i1; i += 12) { const q = r.st[i]!; if (q.x > g.x0 - 3 && q.x < g.x1 + 3 && (g.clase === 'ataque' || g.clase === 'móvil' || g.clase === 'aparece' || (q.mode === 1 ? q.y > y - 1.5 : Math.abs(q.y - y) < 1.5))) return true; } return false;
}
const TOPE = 6, MIN = 0.5 * D;
/** Segundos a la vista antes de llegar a cada peligro de `lista`. Un parpadeo de 0,4 s o menos no corta la cuenta. */
export function avisos(lv: Level, cu: Curve, r: Ruta, tomas: Toma[], lista: Peligro[]): Aviso[] {
  const por: Block[][] = []; for (const b of lv.blocks) for (let i = Math.ceil((b.s0 + cu.before) / cu.step); i <= Math.floor((b.s1 + cu.before) / cu.step); i++) (por[i] ??= []).push(b);
  const m: number[] = [0, 0, 0], out: Aviso[] = [], t0 = tomas[0]!.t < 0.1 ? 0 : tomas[0]!.t; /* rutas que no empiezan en la salida: justo.ts */
  for (const g of lista) {
    const tA = r.st[en(r, g.s - 3)]!.t; if (tA - t0 < (t0 ? 0.3 : TOPE * 0.5)) continue; // la salida no da tiempo a nada
    const mira = (c: Toma): 0 | 1 | 2 | 3 | 4 => { // 0 se ve; 1 pequeño; 2 tapado; 3 fuera de cuadro; 4 el suelo que sigue, más bajo, queda pegado a la vista detrás del borde y el vacío no se ve
      if (g.a !== undefined && !((curso(c.st, g.a)?.[1] ?? -1) >= 0)) return 2; let ox = 0, oy = 0, os = 0; if (g.b?.vagon !== undefined || g.b?.rama !== undefined) { const o = blockOffset(lv, c.st, g.b); ox = o.x; oy = o.y; os = o.s; } else if (g.b?.motion || g.b?.trigger) { if (g.b.trigger?.type === 'arrive' && markOf(c.st, g.b.id) < 0) return 2; const o = blockOffset(lv, c.st, g.b); ox = o.x; oy = o.y; }
      let peor: 1 | 2 | 3 | 4 = 3; const libre = (q: { W: V; s: number }) => !tapado(lv, cu, por, c, q.W, q.s);
      for (const col of g.col) {
        const pts = col.map(([s, x, y]) => { cu.at(s + os, x + ox, y + oy, m); const W: V = [m[0]!, m[1]!, m[2]!], d = sub(W, c.p), z = dot(d, c.f); return { W, d: uni(d), s, ok: z > 0.5 && Math.abs(dot(d, c.u) / z) < c.ty * 0.97 && Math.abs(dot(d, c.r) / z) < c.ty * 1.78 * 0.97 }; });
        const ang = (a: number, b: number) => Math.acos(Math.min(1, dot(pts[a]!.d, pts[b]!.d))), tramo = (f: (i: number) => boolean) => { let best = 0, a = -1; for (let i = 0; i < pts.length; i++) { if (!f(i)) { a = -1; continue; } if (a < 0) a = i; if (i > a) best = Math.max(best, ang(a, i)); } return best; };
        if (tramo(() => true) < MIN) { if (peor === 3) peor = 1; continue; } if (tramo((i) => pts[i]!.ok) < MIN) continue;
        if (tramo((i) => pts[i]!.ok && libre(pts[i]!)) >= MIN) return 0; if (peor !== 4) peor = (g.clase === 'hueco' || g.clase === 'estrechamiento') && libre(pts[0]!) ? 4 : 2;
      }
      return peor;
    };
    let i = Math.min(tomas.length - 1, Math.floor((tA - t0) / CADA)), desde = -1, ciego = 0, por2: Aviso['por'] = ''; const N = ['', 'pequeño', 'tapado', 'fuera de cuadro', 'solo el borde'] as const;
    for (; i >= 0 && tomas[i]!.t > tA - TOPE; i--) { const k = mira(tomas[i]!); if (!k) { desde = tomas[i]!.t; ciego = 0; por2 = ''; } else { if (!ciego++) por2 = N[k]; if (desde >= 0 && ciego * CADA > 0.4) break; } }
    out.push({ clase: g.clase, s: g.s, x: (g.x0 + g.x1) / 2, t: desde < 0 ? 0 : Math.max(0, tA - desde), por: por2, ruta: porAhi(r, g) });
  }
  return out;
}
