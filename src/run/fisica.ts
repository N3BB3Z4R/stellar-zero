// Lo que las mejoras de La Huida cambian en la física. Determinista, como el resto de la simulación. Sin `kit`, nada de esto se ejecuta.
import { BUCKET, blockOffset, cloneState, markOf, step, topAt } from '../sim/sim.ts';
import { T } from '../sim/tuning.ts'; import { desenlace } from '../sim/duelo.ts';
import type { Block, Input, Level, SimEvent, State } from '../sim/types.ts';

/** Mejoras con efecto físico. Se comparte entre copias del estado y nunca se muta. */
export interface Kit { /** saltos en el aire */ saltos: number; /** lo que gasta y empuja el turbo, 1 = de serie */ gasto: number; empuje: number; /** metros de más para coger celdas */ iman: number; /** veces que cunde el combustible */ dura: number; /** parte del agarre que se pierde al correr, 1 = de serie */ suelto: number; /** por cuánto se multiplica la nota de un rebote */ rebote: number; /** placas de más y, pasada la mitad del escudo, segundos para recuperar cada una (0 = no) */ escudo: number; regen: number; /** metros del warp */ warp: number; /** lo que dura un vuelo por el peso y las alas, 1 = de serie */ vuelo: number; /** agarre a cualquier velocidad, 1 = de serie */ agarre: number; /** con el turbo puesto, embestir no gasta arietes */ cuna?: boolean }
/** Trayecto sin choques ni gravedad: salto warp o tirón del cable. */
export interface Viaje { k: 'warp' | 'cable'; d: number; s0: number; x0: number; y0: number; s1: number; x1: number; y1: number }

const lista = (lv: Level, s: number) => lv.bIndex[Math.floor(Math.max(0, s) / BUCKET)] ?? [];
/** Franja de suelo de la que fiarse: la del que no se mueve, la del que llega al acercarte (`parte` lo deja ya en su sitio), la del que se hunde si aún no se ha pisado y, si se mece de lado, el centro que nunca deja de estar debajo. Ni ascuas ni suelo resonante: sin la energía de una caída, del resonante no se sale. */
function fijo(st: State, b: Block): readonly [number, number] | null { if (b.role !== 'floor' || b.surf === 'brasa' || b.surf === 'resonante' || (b.trigger && b.trigger.type !== 'arrive' && !(b.trigger.type === 'collapse' && markOf(st, b.id) < 0))) return null; if (!b.motion) return [b.x0, b.x1]; const a = Math.abs(b.motion.amp); return b.motion.axis === 'x' && b.x1 - b.x0 - 2 * a > 5 ? [b.x0 + a, b.x1 - a] : null; }
/** ¿Hay suelo firme y vía libre en (s, x) a la altura y? Lo que se mueve cuenta con todo su recorrido. */
function firme(lv: Level, st: State, s: number, x: number, y: number): boolean {
  let suelo = false;
  for (const id of lista(lv, s)) {
    const b = lv.blocks[id]!; if (s < b.s0 - 2.5 || s > b.s1 + 2.5) continue; const m = b.motion?.axis === 'x' ? Math.abs(b.motion.amp) : 0, my = b.motion?.axis === 'y' ? Math.abs(b.motion.amp) : 0;
    if (x + 2 < b.x0 - m || x - 2 > b.x1 + m) continue; const top = topAt(b, s), bot = Math.min(b.y0, b.y1) - b.th - my;
    const n = fijo(st, b); if (n && s >= b.s0 && s <= b.s1 && x - 1.6 >= n[0] && x + 1.6 <= n[1] && Math.abs(top - y) < 0.6) suelo = true;
    else if (top + my > y + 0.6 && bot < y + 1.8) { if (b.trigger?.type === 'collapse' && blockOffset(lv, st, b).gone) continue; return false; }
  }
  for (const id of lv.bladeIndex[Math.floor(s / BUCKET)] ?? []) { const q = lv.blades[id]!; if (Math.abs(q.s - s) < 6 && Math.hypot(q.x - x, q.y - y) < q.r1 + 2) return false; }
  return suelo;
}
/** Segundos de vía libre que se buscan al aterrizar de un tirón o de un salto warp. */
const LIBRE = 1.5;
/** Segundos que se sobrevive sin tocar nada, saliendo ahí dentro de `d` segundos: el tiempo que hay para situarse. Como mucho, `LIBRE`. */
function vive(lv: Level, st: State, a: { s: number; x: number; y: number }, d: number): number { const c = cloneState(st), i: Input = { dir: 0, jump: false, thr: 0 }; parte(lv, c, 'cable', a, d, null); c.viaje = null; c.cables = 0; c.t += d; c.s = a.s; c.x = a.x; c.y = a.y + 0.3; c.v = Math.max(st.v, 62); c.vy = -1; const t0 = c.t; while (!c.dead && !c.done && c.t - t0 < LIBRE) step(lv, c, i); return c.dead ? c.t - t0 : LIBRE; }
/** Sitio desde `s` donde se puede aparecer: suelo firme y `libre` metros sin nada delante. Gana el que menos te cambia de carril, aunque quede un poco más lejos: un carril ajeno puede no llevar a ninguna parte. */
export function salida(lv: Level, st: State, s: number, x: number, y: number, d = 0.4): { s: number; x: number; y: number } | null {
  type Sitio = { s: number; x: number; y: number; c: number }; let reserva: Sitio | null = null, mejor = -1, pruebas = 40; const malos: Sitio[] = [];
  for (const [libre, alcance] of [[46, 130], [46, 240], [30, 240], [16, 240]] as const) {
    const l: Sitio[] = [];
    for (let q = Math.max(6, s); q < Math.min(s + alcance, lv.length - 6); q += 4) for (const id of lista(lv, q)) {
      const b = lv.blocks[id]!, n = fijo(st, b); if (!n || q < b.s0 + 2 || q > b.s1) continue; const top = topAt(b, q);
      for (const px of [Math.min(n[1] - 2.4, Math.max(n[0] + 2.4, x)), (n[0] + n[1]) / 2]) {
        let ok = true, h = top; for (let k = 0; k <= libre && ok; k += 4) { if (q + k > lv.length) break; const r = pisa(lv, st, q + k, px, h); if (r === null || !firme(lv, st, q + k, px, r)) ok = false; else h = r; }
        if (ok) l.push({ s: q, x: px, y: top, c: Math.abs(px - x) + Math.abs(top - y) * 0.6 + (q - s) * 0.1 });
      }
    }
    for (const k of l.sort((a, b) => a.c - b.c)) { if (malos.some((m) => Math.abs(m.s - k.s) < 12 && Math.abs(m.x - k.x) < 3)) continue; const t = vive(lv, st, k, d); if (t >= LIBRE) return k; if (t > mejor) { mejor = t; reserva = k; } malos.push(k); if (!--pruebas) return reserva; }
  }
  return reserva;
}
/** Altura del suelo quieto en (s, x) si sigue al nivel de `y`. */
function pisa(lv: Level, st: State, s: number, x: number, y: number): number | null { let r: number | null = null; for (const id of lista(lv, s)) { const b = lv.blocks[id]!; const n = fijo(st, b); if (!n || s < b.s0 || s > b.s1 || x < n[0] || x > n[1]) continue; const h = topAt(b, s); if (Math.abs(h - y) < 1.6 && (r === null || h > r)) r = h; } return r; }

function parte(lv: Level, st: State, k: Viaje['k'], a: { s: number; x: number; y: number }, d: number, ev: SimEvent[] | null) {
  st.viaje = { k, d, s0: st.s, x0: st.x, y0: st.y, s1: a.s, x1: a.x, y1: a.y + 0.3 }; st.viajeT = 0; st.mode = 1; st.vy = 0; st.vx = st.commitVx = 0; st.airT = 0; st.turbo = false; st.ground = -1; st.tiltT = 0; st.slip = false; st.coyote = 0;
  // las plataformas que llegan al acercarte ya están en su sitio cuando sales
  const m: (readonly [number, number])[] = []; for (const b of lv.blocks) if (b.trigger?.type === 'arrive' && b.s0 - (b.trigger.dist ?? 120) < a.s + 30 && b.s1 > st.s - 260 && !(markOf(st, b.id) >= 0 && markOf(st, b.id) <= st.t - (b.trigger.dur ?? 1))) m.push([b.id, Math.max(0, st.t - (b.trigger.dur ?? 1))]); if (m.length) st.marks = [...st.marks.filter((q) => !m.some((k) => k[0] === q[0])), ...m];
  ev?.push({ t: k, s: a.s });
}
/** Con el caudillo por decidir, un salto warp no pasa de largo: el remate aún no existe y detrás no hay nada. */
const antesDelRemate = (lv: Level, st: State, a: { s: number; x: number; y: number }) => { const d = lv.duelo; return d && !desenlace(st) && st.s < d.decide && a.s > d.decide + 60 ? { s: d.decide + 60, x: Math.max(-12, Math.min(12, st.x)), y: d.remate[2] } : a; };
/** Antes de cada paso. Devuelve true si la nave va de viaje y el paso normal no toca. */
export function antes(lv: Level, st: State, inp: Input, ev: SimEvent[] | null): boolean {
  const K = st.kit!, dt = T.dt; if (st.mode !== 1) st.aire = K.saltos;
  if (!st.viaje && inp.warp && K.warp && !(lv.duelo && desenlace(st) < 0)) { const a = antesDelRemate(lv, st, salida(lv, st, st.s + K.warp, st.x, st.y) ?? { s: Math.min(lv.length - 1, st.s + K.warp), x: st.x, y: st.y }); parte(lv, st, 'warp', a, Math.min(0.6, Math.max(0.24, (a.s - st.s) / 380)), ev); }
  const j = st.viaje; if (!j) return false; st.prevJump = inp.jump; st.pressAge = 9; st.viajeT = (st.viajeT ?? 0) + dt; const k = Math.min(1, st.viajeT / j.d), e = j.k === 'warp' ? k : k * k * (3 - 2 * k), h = j.k === 'cable' ? Math.sin(Math.PI * k) * 7 : 0;
  st.s = j.s0 + (j.s1 - j.s0) * e; st.x = j.x0 + (j.x1 - j.x0) * e; st.y = j.y0 + (j.y1 - j.y0) * (j.k === 'cable' ? 1 - (1 - e) * (1 - e) : e) + h;
  if (k >= 1) { st.viaje = null; st.y = j.y1; st.v = j.k === 'warp' ? Math.max(st.v, 62) : 62; st.thr = Math.max(st.thr, 60); st.vy = -1; st.mode = 1; st.commitT = 0; st.commitVx = 0; st.grazeCd = 0.8; ev?.push({ t: 'llega', k: j.k }); if (st.s >= lv.length) { st.done = true; ev?.push({ t: 'finish' }); } }
  return true;
}
/** Gravedad de la nave en el aire. El peso divide la gravedad del perfil entera, no la suma de fuera: así el salto llano dura justo `vuelo` veces lo de siempre, se cae con la misma fuerza (el rebote no cambia) y una cresta que lanza sigue lanzando, un poco menos. */
export const pesa = (K: Kit, g: number) => (g > 0 ? g / K.vuelo : g * K.vuelo);
/** Segundo salto: en el aire, salvo que el suelo esté a punto de llegar (ahí la pulsación es para el rebote). */
export function saltaEnAire(st: State, cerca: boolean, ev: SimEvent[] | null): boolean {
  if (!st.aire || cerca) return false; st.aire--; st.vy = Math.max(st.vy, 0) * 0.25 + T.jumpV * 0.96; st.commitT = 0; st.jumpT = 0; st.jumped = true; st.cut = true; st.slip = false; st.pressAge = 9; st.jumps++; ev?.push({ t: 'aire' }); return true;
}
/** Se ha caído: si queda cable, vuelve a la pista. */
export function rescata(lv: Level, st: State, ev: SimEvent[] | null): boolean { if (!st.cables) return false; const a = salida(lv, st, st.s + 14, st.x, st.y + 14, 0.85) ?? salida(lv, st, st.s - 90, st.x, st.y + 14, 0.85) ?? salida(lv, st, st.s - 220, st.x, st.y + 14, 0.85); if (!a) return false; st.cables--; parte(lv, st, 'cable', a, 0.85, ev); return true; }
/** Lo que hay en los 21 mapas de frente. Si se añade otra clase, `rompe()` de track.ts tiene que saber quitarla de la vista. */
const SE_ROMPE = new Set<Block['role']>(['wall', 'crane', 'press']);
/** Choque de frente con un ariete de sobra: revienta lo que hay delante de la nave, aunque sean varias piezas pegadas, y se sigue. Suelos y techos aguantan: sin ellos no habría por dónde ir. */
export function embiste(lv: Level, st: State, b: Block | null, ev: SimEvent[] | null, aspa = -1): boolean {
  const gratis = !!st.kit?.cuna && st.turbo; if ((!gratis && !st.arietes) || (b && !SE_ROMPE.has(b.role))) return false; if (!gratis) st.arietes!--; st.grazeCd = Math.max(st.grazeCd, 0.6); const n = [b ? b.id : -1 - aspa], w = T.hitHalfW + 1.2;
  if (b) for (const q of lv.blocks) { if (q === b || !SE_ROMPE.has(q.role) || q.s0 > b.s1 + 1.5 || q.s1 < b.s0 - 1.5 || st.rotos?.includes(q.id)) continue; const o = blockOffset(lv, st, q); if (q.x0 + o.x < st.x + w && q.x1 + o.x > st.x - w) n.push(q.id); }
  st.rotos = [...(st.rotos ?? []), ...n]; for (const id of n) ev?.push({ t: 'ariete', id }); return true;
}
/** Escudo máximo. */
export const tope = (st: State) => T.shield + (st.kit?.escudo ?? 0) * T.placa;
export type { Block };
