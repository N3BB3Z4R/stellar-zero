// El Convoy: la pista son vehículos en marcha. Ver tools/ref/plan/MECANICAS.md, 10.
// El convoy está quieto en metros (corre el paisaje, src/render/convoy.ts) y cada vehículo es un grupo de bloques que se mueve entero. Echa a andar cuando a la nave le faltan `seg` segundos
// para llegar, no a tantos metros: así avisa con el mismo tiempo a 60 que a 110. Desde ahí solo cuenta el reloj de la simulación. La marca va en `st.marks` con el número de su primer bloque: al reaparecer, `vuelta()` quita las de delante y todo está en su sitio.
import type { Level, SimEvent, State } from './types.ts';

export type Manera = 'acelera' | 'descuelga' | 'cruza' | 'suelta';
export type Clase = 'caja' | 'plataforma' | 'cisterna' | 'barcaza';
export interface Vagon {
  clase: Clase; s0: number; s1: number; x0: number; x1: number; y: number; bloques: number[];
  /** qué hace; sin esto va quieto */ k?: Manera;
  /** segundos antes de llegar a él en que empieza a avisar, lo que dura el aviso y lo que tarda en moverse */ seg: number; aviso: number; dur: number;
  /** metros que se mueve: a lo largo, o a lo ancho si cruza */ d: number; /** con `acelera`: metros que lo sube una grúa */ alza?: number;
}
/** Al soltarse: lo que frena (m/s²), cuándo empieza a volcar y cuándo deja de sostener. */
export const SUELTA = { frena: 26, vuelca: 0.9, cae: 1.7 };
const suave = (k: number) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
const r = { s: 0, x: 0, y: 0, /** radianes; solo dibujo */ giro: 0, gone: false };
/** Dónde está el vehículo `d` segundos después de empezar a avisar. Objeto compartido. */
export function mueve(v: Vagon, d: number): typeof r {
  r.s = r.x = r.y = r.giro = 0; r.gone = false; if (!v.k || d <= v.aviso) return r; const q = d - v.aviso;
  if (v.k === 'acelera') { r.s = v.d * suave(q / v.dur); if (v.alza) r.y = v.alza * suave(q / v.dur); } else if (v.k === 'descuelga') r.s = -v.d * suave(q / v.dur); else if (v.k === 'cruza') r.x = v.d * suave(q / v.dur);
  else { const w = Math.max(0, q - SUELTA.vuelca), h = Math.min(q, 3); r.s = -0.5 * SUELTA.frena * h * h; r.y = -9 * w * w; r.giro = Math.min(1.7, 1.1 * w * w) * (v.x0 + v.x1 < 0 ? 1 : -1); r.gone = q > SUELTA.cae; }
  return r;
}
/** Segundos desde que avisa, o -1 si aún no. */
export function desde(lv: Level, st: State, i: number, t = st.t): number { const v = lv.vagones![i]!, id = v.bloques[0]!; for (const m of st.marks) if (m[0] === id) return t - m[1]; return -1; }
export const donde = (lv: Level, st: State, i: number, t = st.t): typeof r => { const v = lv.vagones![i]!; return mueve(v, v.k ? desde(lv, st, i, t) : -1); };
/** Lo más que se aparta de su sitio hacia atrás y hacia delante, para las casillas de búsqueda. */
export const alcance = (v: Vagon): [number, number] => (v.k === 'acelera' ? [0, v.d] : v.k === 'descuelga' ? [v.d, 0] : v.k === 'suelta' ? [0.5 * SUELTA.frena * SUELTA.cae ** 2, 0] : [0, 0]);
/** Una vez por paso: pone en marcha los que tocan y lleva consigo a la nave que rueda encima. */
export function convoy(lv: Level, st: State, dt: number, ev: SimEvent[] | null): void {
  const L = lv.vagones!, v = Math.max(45, st.v);
  for (let i = 0; i < L.length; i++) { const q = L[i]!; if (!q.k || q.s0 - st.s > q.seg * v || q.s1 < st.s || desde(lv, st, i) >= 0) continue; st.marks = [...st.marks, [q.bloques[0]!, st.t]]; ev?.push({ t: 'vagon', id: i }); }
  const i = st.mode !== 1 && st.ground >= 0 ? lv.blocks[st.ground]!.vagon : undefined; if (i === undefined || !L[i]!.k) return;
  let o = donde(lv, st, i, st.t - dt); const s = o.s, x = o.x; o = donde(lv, st, i); st.s += o.s - s; st.x += o.x - x;
}
