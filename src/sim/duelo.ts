// El duelo contra el caudillo, en tres fases: núcleos que le disparan, el mapa encima y, si ha perdido bastante, el remate corriendo por su lomo. Aquí está lo que hiere, lo que le pega y cuándo cae, y si le faltan golpes se vuelve a la fase 2 (bucle.ts); `src/fx` solo lo representa.
// Él ataca con tres gestos de guion fijo (zarpazo, lluvia y pisotón): cada uno avisa, golpea en el primer pulso de la música que llega después y pasa una sola vez. Lo que se le quita sale de `st.duelo`: se guarda en el punto de control y la repetición sale igual.
import { cloneState, golpe, newState, step } from './sim.ts';
import { T } from './tuning.ts';
import { barreMuros, bucle } from './bucle.ts'; import type { Arma, Ataque, AtaqueDuelo, Block, Input, Level, SimEvent, State } from './types.ts';

export const D = {
  /** el aviso salta a estos metros del golpe, o a estos segundos si se va más deprisa */ lejos: { zarpazo: 250, lluvia: 260, pisoton: 330 } as const, antes: { zarpazo: 2.6, lluvia: 2.6, pisoton: 3.3 } as const,
  /** segundos de aviso como mínimo, y lo que falta como mucho para el choque cuando golpea */ aviso: 1.5, entra: 1.15, /** pase lo que pase con el pulso, no golpea más tarde de esto */ tope: 0.35,
  /** la barra baja se salta por encima de esto; la alta deja pasar por debajo de esto otro y llega hasta arriba */ baja: 1.8, alta: 2.5, techo: 8,
  /** la bomba: medio ancho y medio largo de lo que hiere, alto (no se salta), segundos entre una y otra */ bomba: { w: 1.9, l: 3.5, h: 5, cada: 0.22 } as const,
  /** la onda del pisotón: a qué velocidad viene, alto y metros que corre */ onda: { v: 55, h: 1.8, corre: 80 } as const,
/** trozos de vida, y los que hay que quitarle para que se derrumbe */ vida: 8, cae: 5, /** segundos que se tambalea al recibir */ vendida: 1.4,
  /** lo que se perdona al coger cada cosa: a lo largo, de lado y en alto (medio cada uno) */ coge: { nucleo: [4, 3.7, 2], placa: [6, 4, 2.2], corazon: [5, 11, 12] } as const,
  /** segundos desde que se pisa la placa hasta que la trampa le cae encima */ trampa: 1.15, /** desde que se decide hasta que el tramo que toca empieza a llegar, y lo que tarda */ llega: 0.9, dura: 0.9, /** metros que vuela la nave con la onda del corazón */ vuelo: 150,
};
export const esDuelo = (a: Ataque): a is AtaqueDuelo => a.k === 'zarpazo' || a.k === 'lluvia' || a.k === 'pisoton';
export const deDuelo = (lv: Level): AtaqueDuelo[] => (lv.oleadas ?? []).filter(esDuelo);
/** Metro en que golpea: del que se cuenta el aviso. */ export const sitio = (a: AtaqueDuelo) => (a.k === 'pisoton' ? a.s1 : a.s0);
/** Metro por el que va la onda `t` segundos después del pisotón. */ export const ondaEn = (a: AtaqueDuelo, t: number) => a.s1 - D.onda.v * t;
type Q = readonly [number, number, number, boolean];

/** Ya ha quedado atrás (o la onda nos ha pasado por debajo). */
export const pasado = (a: AtaqueDuelo, q: Q, s: number, t: number) => q[2] >= 0 && (a.k === 'pisoton' ? s - T.hitHalfL > Math.max(a.s0, ondaEn(a, t - q[2])) : s - T.hitHalfL > a.s1);
function toca(a: AtaqueDuelo, st: State, prevS: number, pega: number): boolean {
  const cruza = (s0: number, s1: number) => st.s + T.hitHalfL >= s0 && prevS - T.hitHalfL <= s1, h = st.y - a.y; if (h < -3) return false;
  if (a.k === 'zarpazo') return cruza(a.s0, a.s1) && (a.alta ? h + T.hitH > D.alta && h < D.techo : h < D.baja);
  if (a.k === 'pisoton') { const w = ondaEn(a, st.t - pega); return w > a.s0 && h < D.onda.h && cruza(w, w + D.onda.v * T.dt + 0.6); }
  for (let i = 0; i < a.bombas!.length; i++) { const [s, x] = a.bombas![i]!; if (st.t >= pega + i * D.bomba.cada && h < D.bomba.h && cruza(s - D.bomba.l, s + D.bomba.l) && Math.abs(st.x - x) < D.bomba.w + T.hitHalfW) return true; }
  return false;
}
/** Un paso de un ataque del duelo que ya ha avisado. Devuelve cómo queda. */
export function asalta(lv: Level, st: State, a: AtaqueDuelo, q: Q, prevS: number, ev: SimEvent[] | null): Q {
  let pega = q[2], dado = q[3]; const p = lv.bpm / 60;
  if (pega < 0 && st.t - q[1] >= D.aviso - 1e-6) { const falta = (sitio(a) - st.s) / Math.max(1, st.v + (a.k === 'pisoton' ? D.onda.v : 0)); if (falta <= D.tope || (falta <= D.entra && Math.floor(st.t * p) > Math.floor((st.t - T.dt) * p))) { pega = st.t; ev?.push({ t: 'ataca', id: a.id }); } }
  if (pega >= 0 && !dado && toca(a, st, prevS, pega) && golpe(st, 0, ev, a.k === 'lluvia' ? T.golpe : T.golpeGordo)) { dado = true; ev?.push({ t: 'alcanza', id: a.id }); }
  return pega !== q[2] || dado !== q[3] ? [a.id, q[1], pega, dado] : q;
}

/** Cuándo se cogió un arma; -1, aún no. */
export const cogida = (st: State, id: number) => { if (st.duelo) for (const q of st.duelo) if (q[0] === id) return q[1]; return -1; };
/** El golpe del que salía la ha apagado: ya no se puede coger. */
export const apagada = (st: State, a: Arma) => { if (a.tras === undefined || !st.oleadas) return false; for (const q of st.oleadas) if (q[0] === a.tras) return q[3]; return false; };
/** 0, sigue la pelea; 1, ha caído y toca rematarlo; -1, le faltan golpes: la cortina ha salido y se vuelve a la fase 2. */
export const desenlace = (st: State): -1 | 0 | 1 => { if (st.duelo) for (const q of st.duelo) if (q[0] < 0) return q[0] === -1 ? 1 : -1; return 0; };
/** Trozos de vida que se le han quitado sin contar el corazón. */
export const quitados = (lv: Level, st: State) => { let n = st.dano ?? 0; if (st.duelo) for (const q of st.duelo) if (q[0] >= 0) n += lv.duelo!.armas[q[0]]!.quita; return n; };
/** Vida que le queda, en trozos: el último solo se va con el corazón. */
export const vida = (lv: Level, st: State) => { if (st.duelo) for (const q of st.duelo) if (q[0] >= 0 && lv.duelo!.armas[q[0]]!.k === 'corazon') return 0; return Math.max(1, D.vida - quitados(lv, st)); };
/** En qué fase va la nave: 0, aún no ha empezado; de 1 a 3; 4, ha pasado. */
export const fase = (lv: Level, s: number) => { const d = lv.duelo!; if (s > d.s1) return 4; let n = 0; for (const f of d.fases) if (s >= f) n++; return n; };

/** Un paso de lo nuestro contra él, con la nave ya movida. */
export function pelea(lv: Level, st: State, prevS: number, ev: SimEvent[] | null) {
  const d = lv.duelo!; if (st.s < d.s0 || prevS > d.s1) return;
  for (const a of d.armas) {
    if (st.s < a.s - 6 || prevS > a.s + 6) continue; const [l, w, h] = D.coge[a.k]; if (st.s < a.s - l || prevS > a.s + l || Math.abs(st.x - a.x) > w || Math.abs(st.y + 0.6 - a.y) > h || cogida(st, a.id) >= 0 || apagada(st, a) || (a.k === 'corazon' && desenlace(st) < 1)) continue;
    st.duelo = [...(st.duelo ?? []), [a.id, st.t]]; ev?.push({ t: 'arma', id: a.id });
    if (a.k === 'corazon') { const t = D.vuelo / Math.max(40, st.v); st.vy = (lv.g * t) / 2 - (st.y - d.remate[2]) / t; st.mode = 1; st.airT = 0; st.commitT = 0; st.coyote = 0; st.jumped = true; st.cut = false; st.ground = -1; st.tiltT = 0; st.slip = false; }
  }
  if (desenlace(st) < 0) { if (st.t - st.duelo!.find((q) => q[0] === -2)![1] >= D.llega - 1e-6) bucle(lv, st, ev); return; }
  if (st.s >= d.decide && !desenlace(st)) { const cae = quitados(lv, st) >= D.cae; st.duelo = [...(st.duelo ?? []), [cae ? -1 : -2, st.t]]; ev?.push({ t: 'desenlace', cae }); if (!cae) barreMuros(lv, st); }
}
/** Dónde está un tramo que depende del desenlace: el cuerpo cae del cielo, y si no le toca no existe. */
export function tramo(st: State, b: Block, t: number, o: { y: number; gone: boolean }, pisado: number) {
  const g = b.trigger!; let q: readonly [number, number] | undefined; if (st.duelo) for (const z of st.duelo) if (z[0] === -1) q = z;
  if (!q) { o.y = -400; o.gone = true; return; }
  const k = Math.min(1, Math.max(0, (t - q[1] - D.llega) / D.dura)); if (k < 1) { o.y += 55 * (1 - k * k); o.gone = true; }
  if (g.dy && pisado >= 0) { const h = Math.min(1, (t - pisado) / (g.dur ?? 0.9)); o.y -= g.dy * h * h * (3 - 2 * h); }
}

const CARRILES = [0, -6, 6, -12, 12];
/** ¿Se sale limpio de un gesto a `v` m/s desde la x dada? Busca a fondo entre girar, seguir y saltar cada 0,1 s. `null`, ahí no hay suelo desde el que salir. */
export function salida(lv: Level, n: number, v: number, x: number): boolean | null {
  const L = deDuelo(lv).filter((a) => a.asalto === n), i0 = Math.min(...L.map((a) => sitio(a) - Math.max(D.lejos[a.k], v * D.antes[a.k]))) - 10, fin = Math.max(...L.map((a) => a.s1)) + 40, b = lv.blocks.find((q) => q.role === 'floor' && !q.trigger && q.s0 <= i0 && q.s1 > i0 + 25 && q.x0 <= x - 2 && q.x1 >= x + 2); if (!b) return null;
  const st0 = newState(lv), ids = new Set(L.map((a) => a.id)); Object.assign(st0, { s: i0, x, y: b.y0 + ((b.y1 - b.y0) * (i0 - b.s0)) / (b.s1 - b.s0), v, thr: v, oleadas: lv.oleadas!.filter((a) => !ids.has(a.id)).map((a) => [a.id, -1, -1, false]) });
  const pila: [State, Input['dir'], boolean][] = [[st0, 0, false]], vistos = new Set<string>(), inp: Input = { dir: 0, jump: false, thr: 0 }; let nodos = 0;
  while (pila.length && nodos++ < 60000) {
    const [p, dir, salta] = pila.pop()!, st = nodos === 1 ? p : cloneState(p); inp.dir = dir; inp.jump = salta;
    if (nodos > 1) for (let i = 0; i < 12 && !st.dead; i++) { st.fuel = 80; st.thr = v; step(lv, st, inp); }
    if (st.dead || st.shield < p.shield) continue; if (st.s >= fin) return true;
    const k = `${Math.round(st.s / 4)},${Math.round(st.x)},${Math.round(st.y * 2)},${st.mode},${Math.round(st.vy / 2)},${st.prevJump ? 1 : 0}`; if (vistos.has(k)) continue; vistos.add(k);
    for (const j of [true, false]) for (const q of [-1, 1, 0] as const) pila.push([st, q, j]);
  } return false;
}
/** Faltas del duelo contra sus reglas, en palabras; vacío, todo bien. */
export function faltasDuelo(lv: Level): string[] {
  const L = deDuelo(lv), d = lv.duelo, out: string[] = [], di = (a: AtaqueDuelo, q: string) => out.push(`${lv.id}, ${a.k} del m ${Math.round(sitio(a))}: ${q}`); if (!d) return out; if (!L.length) return [`${lv.id}: duelo sin gestos`];
  const da = (n: number) => d.armas.filter((a) => a.k !== 'corazon' && a.s >= d.fases[n]! && a.s < (d.fases[n + 1] ?? 1e9)).reduce((q, a) => q + a.quita, 0); if (d.fases.length !== 3) out.push(`${lv.id}: el duelo tiene ${d.fases.length} fases y no 3`); if (da(0) + da(1) < D.vida - 1) out.push(`${lv.id}: entre todas las armas solo se le quitan ${da(0) + da(1)} trozos`);
  if (d.armas[0]!.s > Math.min(...L.map((a) => a.s0))) out.push(`${lv.id}: el primer núcleo, después del primer golpe`);
  for (const a of L) { if (sitio(a) - D.lejos[a.k] < 9 * 80) di(a, 'avisa antes de coger velocidad'); if (a.s1 > d.decide - 40) di(a, 'cae encima del desenlace'); }
  for (let i = 2; i < L.length; i++) if (sitio(L[i]!) - D.antes[L[i]!.k] * T.vMax < L[i - 2]!.s0) di(L[i]!, 'sería el tercero a la vez');
  for (let n = 0; n < d.n; n++) for (const v of [60, 80, 110]) for (const x of CARRILES) if (salida(lv, n, v, x) === false) out.push(`${lv.id}, gesto ${n + 1}: sin salida a ${v} m/s desde x ${x}`);
  return out;
}
