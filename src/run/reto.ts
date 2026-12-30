/** Retos por enlace: una vuelta entera (mapa, tiempo, iniciales y fantasma) hecha texto, y al revés. Sin servidor: todo va detrás de la almohadilla, que el navegador no envía a nadie.
 *  Lo que llega es de fuera: nada se da por bueno sin mirar longitud, números y rangos. */
import { rev } from '../levels/rev.ts'; import { parada } from '../levels/viaje.ts';

export interface Reto { /** número fijo del mapa, el de ?nivel= */ nivel: number; /** segundos */ tiempo: number; /** tres letras o cifras */ quien: string; /** corrida con ayudas */ ayudas: boolean; /** `[s, x, y]` cada 0,1 s */ ghost: number[] }
export type Fallo = 'roto' | 'viejo';
export const VERSION = 1, /** Caracteres que se aceptan, y bytes ya descomprimidos: quien mande más quiere otra cosa. */ LARGO = 24000, BYTES = 80000;
const PASO = 0.1, HZ = 10, MAX = 600 * HZ;
export const idDe = (nivel: number) => parada(nivel)?.id ?? '';
/** Las iniciales, como en una recreativa: tres, de la A a la Z y del 0 al 9. */
export const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const iniciales = (v: unknown): string | undefined => (typeof v === 'string' && /^[A-Z0-9]{3}$/.test(v) ? v : undefined);

const b64 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deB64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** Pasa los bytes por un compresor o descompresor y corta en cuanto salen más de `tope`. */
async function pasa(b: Uint8Array, por: { readable: ReadableStream; writable: WritableStream }, tope: number): Promise<Uint8Array> {
  const w = por.writable.getWriter(), r = por.readable.getReader() as ReadableStreamDefaultReader<Uint8Array>, l: Uint8Array[] = []; let n = 0; void w.write(b).catch(() => 0); void w.close().catch(() => 0);
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > tope) { void r.cancel().catch(() => 0); throw new Error('demasiado largo'); } l.push(value); }
  const o = new Uint8Array(n); let k = 0; for (const q of l) { o.set(q, k); k += q.length; } return o;
}

/** De la vuelta al texto. Cada eje va por su lado y como cambio del cambio, en décimas: en recto y en el aire salen casi todo ceros y se comprime a menos de byte y medio por punto. */
export async function cifraReto(q: Reto): Promise<string> {
  const n = Math.min(MAX, Math.floor(q.ghost.length / 3)), o: number[] = [], var_ = (v: number) => { while (v > 127) { o.push((v & 127) | 128); v = Math.floor(v / 128); } o.push(v); };
  o.push(VERSION, q.nivel, rev(idDe(q.nivel)), q.ayudas ? 1 : 0); for (const c of q.quien) o.push(c.charCodeAt(0)); var_(Math.round(q.tiempo * 1000)); var_(n);
  for (let e = 0; e < 3; e++) { let a = 0, d = 0; for (let i = 0; i < n; i++) { const v = Math.round(q.ghost[i * 3 + e]! / PASO), z = v - a, c = z - d; var_(c < 0 ? -c * 2 - 1 : c * 2); a = v; d = z; } }
  return b64(await pasa(Uint8Array.from(o), new CompressionStream('deflate'), Infinity));
}

/** Del texto a la vuelta, o por qué no. `largo` da los metros de cada mapa: el fantasma tiene que caber en él y llegar a la meta. */
export async function leeReto(t: unknown, largo: (nivel: number) => number): Promise<Reto | Fallo> {
  if (typeof t !== 'string' || t.length < 12 || t.length > LARGO || !/^[\w-]+$/.test(t)) return 'roto';
  try {
    const b = await pasa(deB64(t), new DecompressionStream('deflate'), BYTES); let k = 0;
    const byte = () => { const v = b[k++]; if (v === undefined) throw new Error('corto'); return v; }, var_ = () => { let v = 0, m = 1; for (let i = 0; i < 4; i++) { const c = byte(); v += (c & 127) * m; if (c < 128) return v; m *= 128; } throw new Error('número'); };
    if (byte() !== VERSION) return 'viejo'; const nivel = byte(), r = byte(), ay = byte(); if (!parada(nivel) || ay > 1) return 'roto'; if (r !== rev(idDe(nivel))) return 'viejo';
    const quien = iniciales(String.fromCharCode(byte(), byte(), byte())), tiempo = var_() / 1000, n = var_(), L = largo(nivel); if (!quien || !(tiempo > L / 150) || tiempo > 3600 || n < 20 || n > MAX || Math.abs(Math.min(MAX, tiempo * HZ) - n) > 15) return 'roto';
    const ghost = new Array<number>(n * 3), TOPE = [[-20, L + 200], [-400, 400], [-1500, 1500]] as const;
    for (let e = 0; e < 3; e++) { let a = 0, d = 0; for (let i = 0; i < n; i++) { const z = var_(); d += z % 2 ? -(z + 1) / 2 : z / 2; a += d; const v = Math.round(a * PASO * 100) / 100; if (v < TOPE[e]![0] || v > TOPE[e]![1]) return 'roto'; ghost[i * 3 + e] = v; } }
    if (k !== b.length || (n < MAX && ghost[(n - 1) * 3]! < L - 60)) return 'roto'; return { nivel, tiempo, quien, ayudas: ay === 1, ghost };
  } catch { return 'roto'; }
}

/** El enlace: la página, sin lo que hubiera en `?` ni detrás de `#`. */
export const enlace = (texto: string, donde: { origin: string; pathname: string } = location) => `${donde.origin}${donde.pathname}#reto=${texto}`;
export const textoDe = (hash: string) => /^#reto=(.*)$/s.exec(hash)?.[1] ?? null;
