import { botonesDeSerie, type Botones } from './entrada.ts';
import { LANG0, setLang } from './i18n.ts';
import type { Lang } from './i18n.ts';
import { rev } from '../levels/rev.ts';
import { abreCadena, deAntes, VIAJE } from '../levels/viaje.ts';
import { DE_CAUDILLO, leePartida, puntosDe } from '../run/mods.ts';
import type { ModId, Partida } from '../run/mods.ts';
import { leeTrofeos, type Trofeos } from '../run/trofeos.ts';
import { type Modo, repasa } from '../run/modos.ts'; import { iniciales } from '../run/reto.ts'; import { type Dia, leeDia } from '../run/dia.ts';

export interface Settings { lang: Lang; quality: 0 | 1 | 2 | 3 | 4 | -1; scale: number; gen: 0 | 1 | 2 /*no, sí, automático*/; motionBlur: number; shake: number; fov: number; bounceRing: boolean; /** Vibración del mando. */ vibra: boolean; wideWindow: boolean; raiders: boolean; rev: number; ghost: boolean; /** Las tres con las que se firman los retos. */ iniciales?: string; colorblind: boolean; showFps: boolean; /** Entrar en cualquier mapa sin haber llegado a él. */ abreTodos: boolean; panel: 0 | 1 /*completo, compacto*/; volumes: { master: number; engine: number; music: number; fx: number }; keys: Record<'left' | 'right' | 'up' | 'down' | 'jump' | 'restart' | 'pause' | 'turbo' | 'warp', string[]>; /** Botones del mando, por su número. */ pad: Botones; /** El panel en pantallas de dedos, donde el compacto es el de serie. */ panelMovil: 0 | 1 }
export interface RunRecord { time: number; fuel: number; chain: number; shield: number; medal: 0 | 1 | 2 | 3; assisted: boolean; date: string; ghost?: number[]; /** versión del mapa en que se hizo (1 si falta) */ mapa?: number; /** el mapa se ha rehecho: solo queda la medalla */ retirada?: boolean }
/** `abiertos`: ids de los mapas a los que se ha llegado. `unlocked` es la cuenta de antes, de cuando eran 21 en fila (0..unlocked-1): se sigue escribiendo por si se vuelve a una versión anterior. `medal`: 3 oro, 2 plata, 1 bronce; el 4 de antes, el platino, se lee como oro y alas. */
/** Mejor partida de La Huida, una por ruta. Va aparte: ese modo no escribe `best` ni `unlocked`. */
export interface HuidaRecord { mapas: number; derribos: number; tiempo: number; mejoras: number; completa: boolean; fecha: string; /** mapas que tenía el viaje entero cuando se hizo */ de?: number }
export interface Store { settings: Settings; /** Marcas de Run, por mapa. */ best: Record<string, RunRecord>; /** Las de Rush y las de Three Lives (run/modos.ts). */ rush: Record<string, RunRecord>; tres: Record<string, RunRecord>; /** Mapas acabados alguna vez sin caerse. */ alas: string[]; /** El último modo elegido. */ modo: Modo; unlocked: number; abiertos: string[]; huida?: HuidaRecord; /** la completa de cuando eran 21 mapas */ huidaLarga?: HuidaRecord; /** el viaje entero */ viaje?: HuidaRecord; /** Reto del día: la mejor y los días jugados. */ dia?: Dia; /** La Huida a medias, guardada al entrar en el taller. */ partida?: Partida; /** Atajos encontrados en cada nivel, por su número. */ atajos?: Record<string, number[]>; /** Armas de los caudillos vencidos y la que cuelga de la nave. */ trofeos: Trofeos; /** Armas de caudillo que La Huida da por abiertas sin haberlas ganado. */ baraja: ModId[] }

const KEY = 'stellar-zero:store', VERSION = 1;

export function defaultSettings(): Settings {
  return {
    lang: LANG0, quality: -1, scale: 1, gen: 2, motionBlur: 0.35, shake: 0.7, fov: 1, bounceRing: true, wideWindow: false,
    raiders: true, rev: 2, ghost: true, colorblind: false, showFps: false, vibra: true, abreTodos: false,
    panel: 0, panelMovil: 1, pad: botonesDeSerie(), volumes: { master: 0.8, engine: 0.8, music: 0.7, fx: 0.8 },
    keys: {
      left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
      jump: ['Space'], turbo: ['ShiftLeft', 'ShiftRight'], warp: ['KeyE', 'KeyF'], restart: ['KeyR'], pause: ['Escape', 'KeyP'],
    },
  };
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {});
const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

function readSettings(raw: unknown): Settings {
  const r = obj(raw), d = defaultSettings(), vol = obj(r.volumes), keys = obj(r.keys);
  for (const k of ['bounceRing', 'vibra', 'wideWindow', 'raiders', 'ghost', 'colorblind', 'showFps', 'abreTodos'] as const) d[k] = bool(r[k], d[k]);
  const old = r.rev !== d.rev;
  const ini = iniciales(r.iniciales); if (ini) d.iniciales = ini;
  d.lang = r.lang === 'es' || r.lang === 'en' ? r.lang : d.lang;
  d.quality = [-1, 0, 1, 2, 3, 4].includes(r.quality as number) ? r.quality as Settings['quality'] : d.quality;
  d.gen = [0, 1, 2].includes(r.gen as number) ? r.gen as Settings['gen'] : d.gen; d.panel = r.panel === 1 ? 1 : 0; d.panelMovil = r.panelMovil === 0 ? 0 : 1; d.scale = num(r.scale, d.scale, 0.5, 1); d.motionBlur = old ? d.motionBlur : num(r.motionBlur, d.motionBlur, 0, 1);
  d.shake = num(r.shake, d.shake, 0, 1); d.fov = num(r.fov, d.fov, 0.8, 1.2);
  for (const k of ['master', 'engine', 'music', 'fx'] as const) d.volumes[k] = num(vol[k], d.volumes[k], 0, 1);
  for (const k of Object.keys(d.keys) as (keyof Settings['keys'])[]) {
    const a = keys[k];
    if (Array.isArray(a)) { const codes = a.filter((c): c is string => typeof c === 'string' && c.length > 0); if (codes.length) d.keys[k] = codes; }
    const b = obj(r.pad)[k]; if (Array.isArray(b)) { const n = b.filter((c): c is number => Number.isInteger(c) && c >= 0 && c < 64); if (n.length) d.pad[k] = n; }
  }
  return d;
}

function readRecord(id: string, raw: unknown): RunRecord | null {
  const r = obj(raw);
  if (typeof r.time !== 'number' || !(r.time > 0)) return null;
  const rec: RunRecord = {
    time: r.time, fuel: num(r.fuel, 0, 0, 1e4), chain: num(r.chain, 0, 0, 1e4), shield: num(r.shield, 0, 0, 100),
    medal: Math.min(3, Math.round(num(r.medal, 0, 0, 4))) as RunRecord['medal'], assisted: bool(r.assisted, false), date: typeof r.date === 'string' ? r.date : '',
  };
  if (Array.isArray(r.ghost) && r.ghost.every(n => typeof n === 'number' && Number.isFinite(n))) rec.ghost = r.ghost as number[];
  const m = num(r.mapa, 1, 1, 999); if (m > 1) rec.mapa = m; if (m !== rev(id)) { rec.retirada = true; delete rec.ghost; }
  return rec;
}

function leeHuida(raw: unknown): HuidaRecord | undefined {
  const h = obj(raw); if (typeof h.mapas !== 'number') return undefined;
  return { mapas: num(h.mapas, 0, 0, VIAJE.length), derribos: num(h.derribos, 0, 0, 1e5), tiempo: num(h.tiempo, 0, 0, 1e6), mejoras: num(h.mejoras, 0, 0, 99), completa: bool(h.completa, false), fecha: typeof h.fecha === 'string' ? h.fecha : '', ...(typeof h.de === 'number' ? { de: num(h.de, 21, 1, VIAJE.length) } : {}) };
}

/** Las armas de caudillo que se dan por abiertas en La Huida. Quien ya la había jugado cuando salían sin ganarlas las conserva; el cañón pedía entonces un punto de medalla. */
export const leeBaraja = (raw: Obj, puntos: number): ModId[] => (Array.isArray(raw.baraja) ? DE_CAUDILLO.filter((m) => (raw.baraja as unknown[]).includes(m)) : raw.huida || raw.huidaLarga || raw.viaje || raw.dia || raw.partida ? DE_CAUDILLO.filter((m) => m !== 'canon' || puntos > 0) : []);

/** La marca que vale para el mapa de ahora. */
export const vigente = (r: RunRecord | undefined) => (r?.retirada ? undefined : r);
/** ¿Se puede entrar en ese mapa? */
export const abierto = (s: Store, id: string) => s.settings.abreTodos || s.abiertos.includes(id);
export function loadStore(): Store {
  let raw: Obj = {};
  try { const p = obj(JSON.parse(localStorage.getItem(KEY) ?? 'null')); if (p.v === VERSION) raw = p; } catch { /* datos corruptos o sin acceso: se parte de cero */ }
  const lee = (v: unknown) => { const o: Store['best'] = {}; for (const [id, q] of Object.entries(obj(v))) { const r = readRecord(id, q); if (r) o[id] = r; } return o; };
  const best = lee(raw.best), alas = new Set(Array.isArray(raw.alas) ? raw.alas.filter((q): q is string => typeof q === 'string') : []);
  for (const [id, v] of Object.entries(obj(raw.best))) if (best[id] && obj(v).medal === 4) alas.add(id); // los platinos ganados antes
  const settings = readSettings(raw.settings);
  const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
  if (forced === 'es' || forced === 'en') settings.lang = forced;
  setLang(settings.lang);
  const atajos: Record<string, number[]> = {}; for (const [id, v] of Object.entries(obj(raw.atajos))) if (Array.isArray(v)) { const n = v.filter((q): q is number => Number.isInteger(q) && q > 0 && q < 100); if (n.length) atajos[id] = [...new Set(n)]; }
  const unlocked = Math.floor(num(raw.unlocked, 1, 1, 999)), ya = Array.isArray(raw.abiertos) ? raw.abiertos.filter((q): q is string => typeof q === 'string') : null;
  const abiertos = abreCadena([...(ya ?? []), ...deAntes(unlocked, ya ? [] : Object.keys(best))]); // con la lista ya escrita, los récords no abren nada: puede haber uno de un reto en un mapa cerrado
  const rush = lee(raw.rush), tres = lee(raw.tres); repasa({ best, rush, tres, alas: [] });
  return { settings, best, rush, tres, alas: [...alas], modo: raw.modo === 1 || raw.modo === 2 ? raw.modo : 0, unlocked, abiertos, huida: leeHuida(raw.huida), huidaLarga: leeHuida(raw.huidaLarga), viaje: leeHuida(raw.viaje), dia: leeDia(raw.dia), partida: leePartida(raw.partida), atajos, trofeos: leeTrofeos(raw.trofeos), baraja: leeBaraja(raw, puntosDe(best)) };
}

/** Al ensayar un tramo suelto (`?nivel=1&en=4200`, solo en local) no se guardan tiempos, medallas ni desbloqueos; los ajustes, sí. */
export const ensayo = { on: false };
export function saveStore(s: Store): void {
  if (ensayo.on) { const g = loadStore(); g.settings = s.settings; s = g; }
  const put = (de: (m: Store['best']) => Store['best']) => localStorage.setItem(KEY, JSON.stringify({ v: VERSION, settings: s.settings, best: de(s.best), rush: de(s.rush), tres: de(s.tres), alas: s.alas, modo: s.modo, unlocked: s.unlocked, abiertos: s.abiertos, huida: s.huida, huidaLarga: s.huidaLarga, viaje: s.viaje, dia: s.dia, partida: s.partida, atajos: s.atajos, trofeos: s.trofeos, baraja: s.baraja }));
  try { put((m) => m); } catch {
    // sin espacio: se sacrifican los fantasmas antes que los récords
    try { put((m) => Object.fromEntries(Object.entries(m).map(([k, r]) => [k, { ...r, ghost: undefined }]))); } catch { /* almacenamiento no disponible */ }
  }
}
