// Lo ya calculado, en disco: el plan de un mapa que no ha cambiado, con el mismo código, no se busca dos veces. Lo comparten el medidor, `zonas` y todas las copias.
// Va en la carpeta temporal del sistema (`stellar-planes`): borrarla solo cuesta volver a calcular. Con NOGUARDA=1 no se lee ni se escribe.
import { createHash } from 'node:crypto'; import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
import type { Level } from '../../src/sim/types.ts'; import { planLevel, type Path } from './plan.ts';

const DIR = join(tmpdir(), 'stellar-planes'), RAIZ = fileURLToPath(new URL('../../', import.meta.url));
let codigo = ''; /** Todo lo que decide una partida: la simulación, el robot y lo que cuenta las caídas. Sin los saltos de línea, que cambian de una copia a otra. */
const delCodigo = () => (codigo ||= ['src/sim', 'src/run', 'tools/bot', 'tools/bot/medidor', 'src/render'].flatMap((d) => readdirSync(join(RAIZ, d)).filter((f) => f.endsWith('.ts') && (d !== 'src/render' || f === 'street.ts') && (d !== 'tools/bot' || f === 'plan.ts' || f === 'zonas.ts') && (d !== 'tools/bot/medidor' || f === 'base.ts' || f === 'partidas.ts')).sort().map((f) => f + readFileSync(join(RAIZ, d, f), 'utf8').replaceAll('\r', ''))).reduce((h, t) => h.update(t), createHash('sha1')).digest('hex'));
const mapas = new WeakMap<Level, string>(), delMapa = (lv: Level) => { let q = mapas.get(lv); if (!q) mapas.set(lv, (q = createHash('sha1').update(JSON.stringify(lv)).digest('hex'))); return q; };

/** Lo que devuelve `haz`, o lo guardado si ya se hizo con este mapa, este código y esta `clave`. Tiene que poder ir y volver de JSON. */
export function guarda<R>(lv: Level, clave: string, haz: () => R): R {
  if (process.env.NOGUARDA) return haz(); const f = join(DIR, createHash('sha1').update(delCodigo() + delMapa(lv) + clave).digest('hex') + '.json');
  try { return JSON.parse(readFileSync(f, 'utf8')) as R; } catch { /* aún no está */ }
  const r = haz(); try { mkdirSync(DIR, { recursive: true }); const t = `${f}.${process.pid}-${Math.random().toString(36).slice(2)}`; writeFileSync(t, JSON.stringify(r)); renameSync(t, f); } catch { /* otro lo ha escrito a la vez */ } return r;
}
/** `planLevel` guardado: el plan, o hasta dónde llega si no hay. */
export function planGuardado(lv: Level, v: number, ancho: number): { p: Path | null; far: number } {
  const g = guarda(lv, `plan ${v} ${ancho}`, () => { let far = 0; const p = planLevel(lv, v, ancho, (s) => (far = s)); return { far, p: p && { ...p, dir: [...p.dir], jump: [...p.jump], xs: [...p.xs], ys: [...p.ys], ss: [...p.ss] } }; }), q = g.p;
  return { far: g.far, p: q && { n: q.n, end: q.end, dir: Int8Array.from(q.dir), jump: Uint8Array.from(q.jump), xs: Float32Array.from(q.xs), ys: Float32Array.from(q.ys), ss: Float32Array.from(q.ss) } };
}
