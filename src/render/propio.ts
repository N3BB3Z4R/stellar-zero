// Decorado propio de cada mapa: su gran momento y lo que solo sale ahí. Un fichero por mapa, src/decorado/<id>.ts, que se descarga con su nivel; nadie más tiene que nombrarlo.
//   import type { Propio } from '../render/propio.ts';
//   const monta: Propio = (t, q) => { …t.gigante(…); return { mueve: (s, seg, cam) => {…}, tira: () => {…} }; }; export default monta;
//   export const sitio: Sitio = { cielo: 1, sin: ['vistas', 'siembra'], look: { weather: 'rain', fog: 0x…, acts: [{ at: 0 }, { at: 1, sunI: 9 }] } }; // solo si el mapa pasa en un sitio distinto del de su mundo
import type * as THREE from 'three/webgpu';
import type { Level, State } from '../sim/types.ts'; import type { Curve } from '../track/curve.ts'; import { lookOf, WORLDS, type WorldLook } from './worlds.ts';
import type { Blasts } from '../fx/blast.ts';
import type { Ctx } from '../fx/blast.ts';
import type { Taller } from './caida.ts'; import type { Golpe } from '../fx/remate.ts'; import { mangaDePrueba } from './manga.ts';
/** Lo que presta el juego: sonido (tipo, lado de -1 a 1 y metros), temblor, rugido del mando (`retumba`, de 0 a 1, en cada fotograma mientras dure), tirón de cámara, la foto del momento (`foto`, al verse lo mejor; cuenta la primera de cada vuelta), explosiones, partículas y el estado de la partida, que es lo único que va a compás. */
export interface Presta { suena(t: string, pan: number, dist: number): void; tiembla(k: number): void; retumba(k: number): void; foto(): void; empuja(k: number): void; blasts: Blasts; polvo: Ctx; estado(): State | null;
  /** lo que hace que un gran momento se sienta (sombra que te adelanta, silencio, golpe, cristal y luz): se pide una vez, al montar */ remate(g: Golpe): void }
/** `mueve` recibe el metro de la nave: lo que pase en el gran momento, en función de él, para que al reaparecer o en la repetición salga igual. */
export interface Vivo { mueve?(s: number, seg: number, cam: THREE.Vector3): void; tira?(): void }
export type Propio = (t: Taller, q: Presta) => Vivo | void;
/** Lo que el mapa cambia de su mundo para pasar en otro sitio. Todo es opcional y se decide al cargar. */
export interface Sitio {
  /** luz, niebla, tiempo, horas del día, colores y superficie de la pista: lo que no se diga, como en su mundo */ look?: Partial<WorldLook>;
  /** mundo (0 a 12) del que toma el cielo, con su foto y su sombreador */ cielo?: number;
  /** fuera lo que su mundo pone en todos sus mapas: `vistas` (lo gigante: vistas.ts, mundos/), `mega` (mega.ts: la pieza de la meta) y `siembra` (environment.ts: terreno, islas, torres), `convoy` (convoy.ts: carretera, paisaje y carrocerías; el mapa pinta los suyos, y puede ir en curva) */ sin?: ('vistas' | 'mega' | 'siembra' | 'convoy')[];
  /** modelos que usa y que su mundo no pide */ piezas?: string[];
  /** bolas por donde no puede ir decorado ajeno */ estorba?(lv: Level, cu: Curve): { p: THREE.Vector3; r: number }[];
}
let FICHEROS: Record<string, () => Promise<{ default: Propio; sitio?: Sitio }>> = {}; try { FICHEROS = import.meta.glob<{ default: Propio; sitio?: Sitio }>('../decorado/*.ts'); } catch { /* en las pruebas, sin Vite, no hay decorado */ }
let puesto: { id: string; f: Propio; sitio: Sitio } | null = null, presta: Presta | null = null;
/** Lo primero al cargar un nivel: descarga su fichero, si lo tiene, y dice qué cambia de su mundo. */
export async function traeSitio(id: string): Promise<Sitio> { const m = await FICHEROS[`../decorado/${id}.ts`]?.(); puesto = m ? { id, f: m.default, sitio: m.sitio ?? {} } : null; return puesto?.sitio ?? {}; }
export const aspecto = (world: number, k: number, si: Sitio): WorldLook => { const c = si.cielo === undefined ? null : WORLDS[si.cielo]!; return { ...lookOf(world, k), ...(c ? { hdr: c.hdr, hdrAz: c.hdrAz, skyGain: c.skyGain, envGain: c.envGain } : null), ...si.look }; };
export const fuera = (lv: Level, que: 'vistas' | 'mega' | 'siembra' | 'convoy') => puesto?.id === lv.id && !!puesto.sitio.sin?.includes(que);
export const estorbaPropio = (lv: Level, cu: Curve) => (puesto?.id === lv.id && puesto.sitio.estorba?.(lv, cu)) || [];
/** Antes de montar el entorno de un nivel. */
export function prestaPropio(q: Presta) { presta = q; }
export const montaPropio = (t: Taller): Vivo | void => {
  const v = puesto?.id === t.lv.id && presta ? puesto.f(t, presta) : undefined; if (!import.meta.env?.DEV || !presta) return v;
  const m = mangaDePrueba(t, presta); return m ? { mueve: (s, seg, cam) => { v?.mueve?.(s, seg, cam); m.mueve(s, seg, cam); }, tira: v?.tira } : v;
};
