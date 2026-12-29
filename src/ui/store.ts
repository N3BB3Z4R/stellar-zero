import { LANG0, setLang } from './i18n.ts';
import type { Lang } from './i18n.ts';

export interface Settings { lang: Lang; quality: 0 | 1 | 2 | 3 | -1; scale: number; gen: 0 | 1 | 2 /*no, sí, automático*/; motionBlur: number; shake: number; fov: number; bounceRing: boolean; wideWindow: boolean; slow: boolean; checkpoints: boolean; raiders: boolean; rev: number; ghost: boolean; colorblind: boolean; showFps: boolean; panel: 0 | 1 /*completo, compacto*/; volumes: { master: number; engine: number; music: number; fx: number }; keys: Record<'left' | 'right' | 'up' | 'down' | 'jump' | 'restart' | 'pause' | 'turbo' | 'warp', string[]> }
export interface RunRecord { time: number; fuel: number; chain: number; shield: number; medal: 0 | 1 | 2 | 3; assisted: boolean; date: string; ghost?: number[] }
/** `unlocked` es el número de niveles abiertos (índices 0..unlocked-1). `medal`: 3 oro, 2 plata, 1 bronce. */
/** Mejor partida de La Huida, una por ruta. Va aparte: ese modo no escribe `best` ni `unlocked`. */
export interface HuidaRecord { mapas: number; derribos: number; tiempo: number; mejoras: number; completa: boolean; fecha: string }
export interface Store { settings: Settings; best: Record<string, RunRecord>; unlocked: number; huida?: HuidaRecord; /** la ruta de los 21 mapas */ huidaLarga?: HuidaRecord; /** Atajos encontrados en cada nivel, por su número. */ atajos?: Record<string, number[]> }

const KEY = 'stellar-zero:store', VERSION = 1;

export function defaultSettings(): Settings {
  return {
    lang: LANG0, quality: -1, scale: 1, gen: 2, motionBlur: 0.35, shake: 0.7, fov: 1, bounceRing: true, wideWindow: false, slow: false,
    checkpoints: true, raiders: true, rev: 2, ghost: true, colorblind: false, showFps: false,
    panel: 0, volumes: { master: 0.8, engine: 0.8, music: 0.7, fx: 0.8 },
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
  for (const k of ['bounceRing', 'wideWindow', 'slow', 'checkpoints', 'raiders', 'ghost', 'colorblind', 'showFps'] as const) d[k] = bool(r[k], d[k]);
  const old = r.rev !== d.rev; if (old) d.checkpoints = true; // ajustes de antes de que los puntos de control vinieran activados
  d.lang = r.lang === 'es' || r.lang === 'en' ? r.lang : d.lang;
  d.quality = [-1, 0, 1, 2, 3].includes(r.quality as number) ? r.quality as Settings['quality'] : d.quality;
  d.gen = [0, 1, 2].includes(r.gen as number) ? r.gen as Settings['gen'] : d.gen; d.panel = r.panel === 1 ? 1 : 0; d.scale = num(r.scale, d.scale, 0.5, 1); d.motionBlur = old ? d.motionBlur : num(r.motionBlur, d.motionBlur, 0, 1);
  d.shake = num(r.shake, d.shake, 0, 1); d.fov = num(r.fov, d.fov, 0.8, 1.2);
  for (const k of ['master', 'engine', 'music', 'fx'] as const) d.volumes[k] = num(vol[k], d.volumes[k], 0, 1);
  for (const k of Object.keys(d.keys) as (keyof Settings['keys'])[]) {
    const a = keys[k];
    if (Array.isArray(a)) { const codes = a.filter((c): c is string => typeof c === 'string' && c.length > 0); if (codes.length) d.keys[k] = codes; }
  }
  return d;
}

function readRecord(raw: unknown): RunRecord | null {
  const r = obj(raw);
  if (typeof r.time !== 'number' || !(r.time > 0)) return null;
  const rec: RunRecord = {
    time: r.time, fuel: num(r.fuel, 0, 0, 1e4), chain: num(r.chain, 0, 0, 1e4), shield: num(r.shield, 0, 0, 100),
    medal: Math.round(num(r.medal, 0, 0, 3)) as RunRecord['medal'], assisted: bool(r.assisted, false), date: typeof r.date === 'string' ? r.date : '',
  };
  if (Array.isArray(r.ghost) && r.ghost.every(n => typeof n === 'number' && Number.isFinite(n))) rec.ghost = r.ghost as number[];
  return rec;
}

function leeHuida(raw: unknown): HuidaRecord | undefined {
  const h = obj(raw); if (typeof h.mapas !== 'number') return undefined;
  return { mapas: num(h.mapas, 0, 0, 21), derribos: num(h.derribos, 0, 0, 1e5), tiempo: num(h.tiempo, 0, 0, 1e6), mejoras: num(h.mejoras, 0, 0, 99), completa: bool(h.completa, false), fecha: typeof h.fecha === 'string' ? h.fecha : '' };
}

export function loadStore(): Store {
  let raw: Obj = {};
  try { const p = obj(JSON.parse(localStorage.getItem(KEY) ?? 'null')); if (p.v === VERSION) raw = p; } catch { /* datos corruptos o sin acceso: se parte de cero */ }
  const best: Store['best'] = {};
  for (const [id, v] of Object.entries(obj(raw.best))) { const r = readRecord(v); if (r) best[id] = r; }
  const settings = readSettings(raw.settings);
  const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
  if (forced === 'es' || forced === 'en') settings.lang = forced;
  setLang(settings.lang);
  const atajos: Record<string, number[]> = {}; for (const [id, v] of Object.entries(obj(raw.atajos))) if (Array.isArray(v)) { const n = v.filter((q): q is number => Number.isInteger(q) && q > 0 && q < 100); if (n.length) atajos[id] = [...new Set(n)]; }
  return { settings, best, unlocked: Math.floor(num(raw.unlocked, 1, 1, 999)), huida: leeHuida(raw.huida), huidaLarga: leeHuida(raw.huidaLarga), atajos };
}

export function saveStore(s: Store): void {
  const put = (best: Store['best']) => localStorage.setItem(KEY, JSON.stringify({ v: VERSION, settings: s.settings, best, unlocked: s.unlocked, huida: s.huida, huidaLarga: s.huidaLarga, atajos: s.atajos }));
  try { put(s.best); } catch {
    // sin espacio: se sacrifican los fantasmas antes que los récords
    try { put(Object.fromEntries(Object.entries(s.best).map(([k, r]) => [k, { ...r, ghost: undefined }]))); } catch { /* almacenamiento no disponible */ }
  }
}
