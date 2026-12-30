// El mar de Marejada: la pista sube y baja al compás. Ver tools/ref/plan/MECANICAS.md, 9.
// La física va montada en la ola: `st.y` se mide desde la pista, no desde el fondo, así que choques, celdas y bordes no cambian. Lo único que se nota es el peso:
// en la cresta el suelo se escapa hacia abajo (casi no se pesa) y en el valle empuja (se pesa el doble). La altura de verdad solo hace falta para dibujar.
// El oleaje cambia a lo largo del mapa sumando olas que se relevan: cada una es un seno del reloj, así que no hay saltos de fase. Las grandes son largas, y en ellas el golpe es la cresta.
import { T } from './tuning.ts';
import type { Block, Level, SimEvent, State } from './types.ts';

/** Tramo de mar: amplitud en metros, pulsos que dura una ola y los metros que tarda en crecer (`ent`) y en morir (`sal`; si falta, los mismos). */
export interface Ola { s0: number; s1: number; amp: number; pulsos: number; ent: number; sal?: number }
/** Tramo en que el mar se traga la pista a compás: un hueco cada `cada` olas, desde `e` segundos después del golpe hasta `h`. `piso`, solo lo que esté a esa altura o más. */
export interface Marea { s0: number; s1: number; e: number; h: number; cada: number; piso?: number }
/** Hueco abierto: de `a` a `b` metros, para el golpe del segundo `p`. */
export interface Hueco { a: number; b: number; p: number; piso?: number }
/** Tramo bajo el agua, de `s0` a `s1`. La pista empieza a hundirse en `a` y vuelve a estar a flor de agua en `z`: entre los dos, el nivel del mar es el que tiene en `a`. */
export interface Agua { s0: number; s1: number; a: number; z: number }
/** Aro de burbujas: quien lo cruza sale hacia arriba. */
export interface Aro { id: number; s: number; x: number; y: number; r: number }
/** Ola de lado: al pasar la nave por `s` se levanta una pared de agua por `lado`, avisa un compás y barre `ancho` metros de pista empujando a `fuerza` m/s. Por encima de `alto` no toca. */
export interface Barrido { id: number; s: number; lado: -1 | 1; ancho: number; fuerza: number; alto: number }
/** Cubierta de barco: se inclina de lado a lado `grados`, una vuelta cada `pulsos`. */
export interface Cubierta { s0: number; s1: number; grados: number; pulsos: number }

/** Lo que corre la ola: a esta velocidad se ve quieta. */
export const CORRE = 95;
const suave = (k: number) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
export const periodo = (lv: Level, o: Ola) => (o.pulsos * 60) / lv.bpm;
/** Desde la marejada, el salto bueno es en la cresta; en la de cuatro pulsos, cuando el suelo sube con más fuerza. */
export const grande = (o: Ola) => o.pulsos >= 8;
/** Segundos desde que empieza la vuelta de la ola hasta el golpe, el momento de saltar. */
export const golpeDe = (lv: Level, o: Ola) => (grande(o) ? periodo(lv, o) / 4 : 0);
const parte = (o: Ola, s: number) => suave((s - o.s0) / o.ent) * suave((o.s1 - s) / (o.sal ?? o.ent));
export const ampDe = (o: Ola, s: number) => o.amp * parte(o, s);
/** La ola que manda en ese metro: en un relevo, la que ya va por la mitad. */
export function olaEn(lv: Level, s: number): Ola | null { let q: Ola | null = null, m = -1; for (const o of lv.olas ?? []) if (s >= o.s0 && s < o.s1) { const k = parte(o, s); if (k > m) { m = k; q = o; } } return q; }
/** Altura de la ola en el metro `s` con la nave en `nave`. */
export function alto(lv: Level, nave: number, t: number, s: number): number {
  let y = 0; for (const o of lv.olas ?? []) { const a = ampDe(o, s); if (a) { const w = (2 * Math.PI) / periodo(lv, o); y += a * Math.sin(w * t + (w / CORRE) * (s - nave)); } } return y;
}
/** Segundos hasta el golpe más cercano: negativo, aún no ha llegado. */
export function desfase(lv: Level, o: Ola, t: number): number { const p = periodo(lv, o), k = (t - golpeDe(lv, o)) / p; return (k - Math.round(k)) * p; }

const r = { peso: 0, sube: 0, cae: 0, cuesta: 0 };
/** Lo que la ola suma a la gravedad bajo la nave, a qué velocidad sube el suelo, lo que se le perdona al salto porque el suelo baja (solo en las cortas) y la cuesta de las grandes. Objeto compartido. */
export function empuja(lv: Level, st: State): typeof r {
  r.peso = r.sube = r.cae = r.cuesta = 0;
  for (const o of lv.olas ?? []) {
    if (st.s < o.s0 || st.s >= o.s1) continue; const w = (2 * Math.PI) / periodo(lv, o), a = ampDe(o, st.s), A = ampDe(o, st.s - 1), Z = ampDe(o, st.s + 1), S = Math.sin(w * st.t), C = Math.cos(w * st.t), a1 = ((Z - A) / 2) * st.v, a2 = (Z - 2 * a + A) * st.v * st.v;
    r.peso += -a * w * w * S + 2 * a1 * w * C + a2 * S; r.sube += a * w * C + a1 * S; if (grande(o)) r.cuesta += ((a * w) / CORRE) * C; else r.cae += Math.max(0, -a * w * C);
  }
  return r;
}
/** Nota del salto por lo cerca que cae del golpe: 1 clavado, 0,5 a unos 0,2 s (0,4 en las grandes). El centro bueno va un pelo tarde, como el oído. */
export function compas(lv: Level, st: State): number { const o = olaEn(lv, st.s); return !o || ampDe(o, st.s) < 1 ? 0 : Math.max(0, 1 - Math.abs(desfase(lv, o, st.t) - T.olaCentro) / (grande(o) ? T.olaNotaG : T.olaNota)); }
/** ¿Hay mar bajo la nave? Entonces la caída no rebota: el bote lo pone la ola. */
export const enMar = (lv: Level, s: number) => { const o = olaEn(lv, s); return !!o && ampDe(o, s) >= 1; };

export const tragado = (h: ReadonlyArray<Hueco>, s: number, b: Block): boolean => { for (const q of h) if (!b.seco && s > q.a + 0.3 && s < q.b - 1 && (q.piso === undefined || b.y0 >= q.piso)) return true; return false; };
/**
 * Abre los huecos de las próximas olas donde la nave va a estar. Un hueco quieto en un metro fijo no vale: a según qué velocidad se llega en mal momento y no hay salto que lo pase.
 * Hasta `olaFija` segundos antes del golpe el borde se va ajustando a la velocidad; luego se queda donde está.
 */
export function marea(lv: Level, st: State, ev: SimEvent[] | null): void {
  const n = Math.round(st.t / T.dt); if (n % 8) return;
  let l: Hueco[] | null = null; const era = st.marea ?? [], v = Math.max(40, st.v);
  for (const o of lv.olas ?? []) {
    if (st.s >= o.s1 || st.s + 1300 < o.s0) continue; const P = periodo(lv, o), g = golpeDe(lv, o), k0 = Math.ceil((st.t + T.olaFija - g) / P);
    for (let k = k0; k < k0 + T.olaVista; k++) {
      const p = k * P + g, s = st.s + v * (p - st.t); const i = era.findIndex((q) => Math.abs(q.p - p) < 0.01), suya = olaEn(lv, s) === o; if (i < 0 && !suya) continue; let sigue = false;
      for (const m of lv.mareas!) {
        const a = s + v * m.e, b = s + v * m.h; if (i < 0 ? k % m.cada || a < m.s0 || b > m.s1 : era[i]!.piso !== m.piso || a < m.s0 - 60 || a > m.s1) continue;
        l ??= [...era]; const h: Hueco = { a, b, p, piso: m.piso }; if (i < 0) { l.push(h); ev?.push({ t: 'marea', s: a }); } else { sigue = suya; l[l.indexOf(era[i]!)] = h; } break;
      }
      if (i >= 0 && !sigue) l = (l ?? [...era]).filter((q) => Math.abs(q.p - p) > 0.01); // al frenar se ha salido de su tramo: se cierra antes de llegar
    }
  }
  if (era.some((q) => q.b < st.s - 60)) l = (l ?? [...era]).filter((q) => q.b >= st.s - 60);
  if (l) st.marea = l;
}

// ---------- bajo el agua
/** De 0 a 1, cuánto de hundida va la nave: el paso de aire a agua dura `T.aguaPaso` metros. */
export function hondo(lv: Level, s: number): number { for (const q of lv.aguas ?? []) if (s > q.s0 && s < q.s1) return Math.min(1, (s - q.s0) / T.aguaPaso, (q.s1 - s) / T.aguaPaso); return 0; }
/** Cruzar un aro de burbujas lanza hacia arriba, desde el suelo o en el aire. */
export function cruzaAros(lv: Level, st: State, prevS: number, ev: SimEvent[] | null): void {
  for (const a of lv.aros!) if (prevS < a.s && st.s >= a.s && Math.hypot(st.x - a.x, st.y + 0.5 - a.y) < a.r) { st.vy = Math.max(st.vy, T.aroV); st.mode = 1; st.ground = -1; st.airT = 0; st.commitT = 9; st.coyote = 0; st.jumped = true; st.cut = false; st.impact = 0; st.tiltT = 0; ev?.push({ t: 'aro', id: a.id }); }
}

// ---------- ola de lado
/** Lo que dura el aviso: un compás. */
export const avisoDe = (lv: Level) => 240 / lv.bpm;
const f = { x: 0, k: 0 };
/** Por dónde va el frente de la pared a los `d` segundos de levantarse (`x`, en metros de pista) y con cuánta fuerza empuja (`k`, de 0 a 1). Fuera de su tiempo, `k` es -1. Objeto compartido. */
export function frente(lv: Level, b: Barrido, d: number): typeof f {
  const A = avisoDe(lv), e = d - A; f.k = -1; f.x = b.lado * 90; if (d < 0 || e > T.barreDura + 0.7) return f;
  if (e < 0) { f.k = 0; f.x = b.lado * (T.barreBorde + 60 * (1 - d / A)); return f; }
  const va = suave(e / 0.4), vuelve = suave((e - T.barreDura) / 0.7); f.x = b.lado * (T.barreBorde - b.ancho * va + (b.ancho + 40) * vuelve); f.k = e < T.barreDura ? Math.min(1, e / 0.1) : 0; return f;
}
/** Levanta las paredes que toquen y devuelve a qué velocidad empuja de lado la que tenga la nave dentro. */
export function barre(lv: Level, st: State, prevS: number, ev: SimEvent[] | null): number {
  let w = 0; for (const b of lv.barridos!) {
    if (prevS < b.s && st.s >= b.s) { st.barre = [...(st.barre ?? []).filter((q) => st.t - q[1] < 6), [b.id, st.t]]; ev?.push({ t: 'barre', id: b.id }); }
    for (const q of st.barre ?? []) if (q[0] === b.id) { const e = frente(lv, b, st.t - q[1]); if (e.k > 0 && st.y < b.alto && (st.x - e.x) * b.lado > -T.shipHalf) w -= b.lado * b.fuerza * e.k; }
  } return w;
}

// ---------- cubierta de barco
/** Radianes que está inclinada la pista en `s`: positivo, cae hacia la derecha. */
export function ladeo(lv: Level, s: number, t: number): number { for (const c of lv.cubiertas ?? []) if (s > c.s0 && s < c.s1) return ((c.grados * Math.PI) / 180) * suave((s - c.s0) / 60) * suave((c.s1 - s) / 60) * Math.sin((2 * Math.PI * t * lv.bpm) / 60 / c.pulsos); return 0; }
