/** El reto del día de La Huida: la fecha, en horario universal, da la semilla. Aquí solo hay cuentas; ni pantalla ni juego. */
export interface MarcaDia { fecha: string; mapas: number; derribos: number; tiempo: number; completa: boolean }
export interface Dia { /** la mejor del último día jugado */ mejor?: MarcaDia; /** días en los que se ha jugado, del más viejo al último */ dias: string[] }

const DIA = 864e5, CABEN = 400;
export const hoy = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
export const esDia = (v: unknown): v is string => typeof v === 'string' && /^20\d\d-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && hoy(Date.parse(v)) === v;
/** La misma para todo el mundo ese día, y sin parecido entre días seguidos. */
export function semillaDe(fecha: string): number { let h = 2166136261; for (const c of 'stellar-zero/' + fecha) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) % 1e9; }
/** «29 dic», en el idioma del juego. */
export const rotuloDia = (fecha: string, lang: string) => new Date(fecha + 'T00:00:00Z').toLocaleDateString(lang === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
/** Días seguidos hasta hoy; si hoy aún no se ha jugado, hasta ayer: la racha sigue viva hasta que acaba el día. */
export function racha(dias: readonly string[], fecha: string): number { const s = new Set(dias); let t = Date.parse(fecha), n = 0; if (!s.has(fecha)) t -= DIA; while (s.has(hoy(t))) { n++; t -= DIA; } return n; }

/** ¿Es `n` mejor que `a`? Acabarla vale más que no; acabadas, manda el tiempo; si no, los mapas y luego los derribos. */
export const gana = (n: Omit<MarcaDia, 'fecha'>, a?: Omit<MarcaDia, 'fecha'>) => !a || (n.completa !== a.completa ? n.completa : n.completa ? n.tiempo < a.tiempo : n.mapas !== a.mapas ? n.mapas > a.mapas : n.derribos > a.derribos);
/** Apunta una partida en el día en que empezó, acabe cuando acabe. Una de ayer cuenta para la racha pero no pisa la marca de hoy. */
export function apunta(d: Dia | undefined, n: MarcaDia): { dia: Dia; record: boolean } {
  const m = d?.mejor, vieja = !!m && m.fecha > n.fecha, record = !vieja && (m?.fecha !== n.fecha || gana(n, m));
  return { dia: { mejor: record ? n : m, dias: [...new Set([...(d?.dias ?? []), n.fecha])].sort().slice(-CABEN) }, record };
}
/** Lo guardado, si se entiende. */
export function leeDia(raw: unknown): Dia | undefined {
  const o = raw as { mejor?: Partial<MarcaDia>; dias?: unknown } | null; if (!o || typeof o !== 'object' || !Array.isArray(o.dias)) return undefined;
  const m = o.mejor, n = (v: unknown, b: number): v is number => typeof v === 'number' && v >= 0 && v <= b, dias = [...new Set(o.dias.filter(esDia))].sort().slice(-CABEN);
  return { dias, ...(m && esDia(m.fecha) && n(m.mapas, 7) && n(m.derribos, 1e5) && n(m.tiempo, 1e6) ? { mejor: { fecha: m.fecha, mapas: m.mapas, derribos: m.derribos, tiempo: m.tiempo, completa: m.completa === true } } : {}) };
}
