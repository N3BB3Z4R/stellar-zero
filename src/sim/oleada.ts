// Oleadas: los enemigos atacan la pista con un guion fijo del mapa. Aquí está todo lo que hiere o la rompe; `src/fx` solo lo representa.
// Cada ataque avisa al acercarse la nave, golpea después y pasa una sola vez. El aviso se mide en metros y en segundos: a cualquier velocidad da tiempo a leerlo.
import { asalta, D, esDuelo, faltasDuelo, pasado, sitio } from './duelo.ts';
import { golpe } from './sim.ts';
import { T } from './tuning.ts';
import type { Ataque, AtaqueOleada, Level, SimEvent, State } from './types.ts';

export const O = {
  /** el aviso salta a esta distancia, o a estos segundos si se va más deprisa */ lejos: 250, antes: 2.2,
  /** segundos de aviso como mínimo; en el taladro, hasta que se suelta el suelo */ aviso: { taladro: 2, embestida: 1.5, barrera: 1 } as const, /** el taladro marca el suelo en rojo este último rato */ perfora: 1,
  /** la embestida entra cuando a la nave le faltan estos segundos */ entra: 0.45, /** alto de lo que hiere, en metros */ alto: { embestida: 3.4, barrera: 1.5 } as const,
  /** metros de suelo pintado antes de la embestida y de la barrera */ franja: 30,
  /** segundos que el atacante queda vendido */ vendido: 1.2, /** segundos sin ataques al reaparecer */ paz: 3,
};
/** Cómo va un ataque: número, cuándo empezó el aviso, cuándo golpeó (-1, aún no) y si nos ha dado. Con el aviso en -1 está anulado: ni sale ni hiere. */
export type Curso = readonly [number, number, number, boolean];
export const curso = (st: State, id: number): Curso | undefined => { const L = st.oleadas; if (L) for (const q of L) if (q[0] === id) return q; return undefined; };

let deQuien: readonly Ataque[] | undefined, tramos: { cerca: Ataque[]; antes: number }[] = [];
/** Los ataques que pueden hacer algo aquí: de 400 m por detrás a 900 por delante. Si alguno de los que ya se han pasado no está apuntado (se reaparece a mitad de mapa), todos. */
function aTiro(L: Ataque[], st: State): Ataque[] {
  if (deQuien !== L) { deQuien = L; tramos = []; } if (st.v > 250) return L; const i = Math.floor(st.s / 64); let q = tramos[i];
  if (!q) q = tramos[i] = { cerca: L.filter((a) => a.s0 - 900 < i * 64 + 64 && a.s1 + 400 > i * 64), antes: L.filter((a) => a.s1 + 400 <= i * 64).length };
  return (st.oleadas?.length ?? 0) < q.antes ? L : q.cerca;
}
/** Un paso de los ataques, con la nave ya movida. */
export function ataca(lv: Level, st: State, prevS: number, ev: SimEvent[] | null) {
  if (st.paz) st.paz = Math.max(0, st.paz - T.dt); if (st.mansos) return;
  for (const a of aTiro(lv.oleadas!, st)) {
    const q = curso(st, a.id), du = esDuelo(a), falta = (du ? sitio(a) : a.s0) - st.s;
    if (!q) {
      if (falta > (du ? Math.max(D.lejos[a.k], st.v * D.antes[a.k]) : Math.max(O.lejos, st.v * O.antes))) continue; const nulo = !!st.paz || falta < 0;
      st.oleadas = [...(st.oleadas ?? []), [a.id, nulo ? -1 : st.t, -1, false]]; if (nulo) continue; if (a.bloques) st.marks = [...st.marks, ...a.bloques.map((b) => [b, st.t] as const)]; ev?.push({ t: 'aviso', id: a.id }); continue;
    }
    if (q[1] < 0) continue; if (du) { const n = asalta(lv, st, a, q, prevS, ev); if (n !== q) st.oleadas = st.oleadas!.map((p) => (p === q ? n : p)); if (st.dead) return; continue; } let pega = q[2], dado = q[3];
    if (pega < 0 && st.t - q[1] >= O.aviso[a.k] - 1e-6 && (a.k !== 'embestida' || falta <= st.v * O.entra)) { pega = st.t; ev?.push({ t: 'ataca', id: a.id }); }
    if (pega >= 0 && !dado && a.k !== 'taladro' && st.s + T.hitHalfL >= a.s0 && prevS - T.hitHalfL <= a.s1 && st.x + T.hitHalfW > a.x0 && st.x - T.hitHalfW < a.x1 && st.y > a.y - 3 && st.y < a.y + O.alto[a.k]) {
      if (golpe(st, a.k === 'embestida' ? a.lado : 0, ev, a.k === 'embestida' ? T.golpeGordo : T.golpe)) { dado = true; ev?.push({ t: 'alcanza', id: a.id }); if (st.dead) return; }
    }
    if (pega !== q[2] || dado !== q[3]) st.oleadas = st.oleadas!.map((p) => (p === q ? [a.id, q[1], pega, dado] : p));
  }
}
/** Al reaparecer: lo que ya había empezado no se repite ni sigue (del duelo se recuerda lo ya pasado: las piezas arrancadas), y nada ataca durante unos segundos. */
export function calma(lv: Level, st: State) { if (!lv.oleadas) return; st.oleadas = st.oleadas?.map((q) => { const a = lv.oleadas![q[0]]!; return esDuelo(a) && q[1] >= 0 && pasado(a, q, st.s, st.t) ? q : [q[0], -1, -1, false]; }); st.paz = O.paz; }

/** Faltas de un mapa contra las reglas de las oleadas, en palabras; vacío, todo bien. */
export function faltas(lv: Level): string[] {
  const L = (lv.oleadas ?? []).filter((a): a is AtaqueOleada => !esDuelo(a)), out: string[] = [], di = (a: AtaqueOleada, q: string) => out.push(`${lv.id}, ${a.k} del m ${Math.round(a.s0)}: ${q}`), V = T.vMax;
  L.forEach((a, i) => {
    if (a.s0 - O.lejos < 14 * V) di(a, 'avisa en los primeros 15 s'); if (a.s1 > lv.length - 10 * V) di(a, 'cae en los últimos 10 s'); // hasta coger velocidad se pierde un segundo largo
    const b = L[i + 1], c = L[i + 2]; if (b && b.s0 - a.s0 < 0.6 * 165) di(b, 'avisa a menos de 0,6 s del anterior'); if (c && c.s0 - a.s1 < O.antes * 165) di(c, 'sería el tercero a la vez');
    // un carril limpio: suelo quieto y seguido, de 6 m, desde antes del golpe hasta después
    const limpio = [-12, -6, 0, 6, 12].some((x) => { for (let s = a.s0 - 20; s <= a.s1 + 20; s += 2) { if (!lv.blocks.some((q) => q.role === 'floor' && !q.trigger && !q.motion && !q.atajo && s >= q.s0 - 0.01 && s <= q.s1 + 0.01 && q.x0 <= x - 2.9 && q.x1 >= x + 2.9)) return false; if (lv.blocks.some((q) => q.role !== 'floor' && q.role !== 'roof' && s >= q.s0 && s <= q.s1 && q.x0 < x + 2.9 && q.x1 > x - 2.9)) return false; if (L.some((q) => s >= q.s0 && s <= q.s1 && q.x0 < x + 2.9 && q.x1 > x - 2.9)) return false; } return true; });
    if (!limpio) di(a, 'no deja un carril limpio');
  });
  return [...out, ...faltasDuelo(lv)];
}
