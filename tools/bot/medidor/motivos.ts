// Vocabulario del mapa: escucha las llamadas al Kit mientras se construye el nivel y clasifica las rejillas por sus cambios de fila.
import { Kit } from '../../../src/levels/kit.ts';
import type { Level } from '../../../src/sim/types.ts';
export interface Motivo { s: number; k: string }
let log: Motivo[] = [], prof = 0, puesto = false;
function escucha() {
  if (puesto) return; puesto = true; const P: any = Kit.prototype;
  const pon = (n: string, f: (a: any[]) => string[]) => { const o = P[n]; if (!o) return; P[n] = function (...a: any[]) { if (!prof) for (const k of f(a)) log.push({ s: this.s, k }); prof++; try { return o.apply(this, a); } finally { prof--; } }; };
  for (const [n, k] of [['loop', 'bucle'], ['barrel', 'barril'], ['leap', 'salto largo'], ['tunnel', 'túnel'], ['crane', 'grúa'], ['press', 'prensa'], ['blade', 'pala'], ['wind', 'viento'], ['forge', 'prensa'], ['atajo', 'atajo'], ['hurdle', 'valla'], ['rocks', 'rocas'], ['boost', 'impulso y salto'], ['slalom', 'eslalon'], ['weave', 'trenza']] as const) pon(n, () => [k]);
  pon('sprint', (a) => [(a[0] ?? 88) > 105 ? 'recta turbo' : 'recta a fondo']); pon('gap', (a) => [(a[1] ?? 0) <= -8 ? 'caída grande' : 'hueco recto']);
  pon('floor', (a) => (a[3]?.motion ? ['plataforma móvil'] : [])); pon('put', (a) => (a[4]?.trigger?.type === 'arrive' ? ['aparece'] : a[4]?.motion && (a[4].role ?? 'floor') === 'floor' ? ['plataforma móvil'] : []));
  const mapa = P.map; P.map = function (rows: string[], o: any = {}) {
    if (!prof) rejilla(this.s, rows, o.row ?? 20); prof++; try { return mapa.call(this, rows, o); } finally { prof--; }
  };
}
const piso = (c: string) => (c === '.' ? -1 : c === '3' ? 3 : /[2k]/.test(c) ? 2 : /[dIRyAF1]/.test(c) ? 1 : 0);
function rejilla(s: number, rows: string[], R: number) {
  let ult: string | null = null, hueco = 0; const add = (i: number, k: string) => log.push({ s: s + i * R, k }), solo = (q: string) => [...q].map((c) => +(c !== '.')), n = (q: string) => solo(q).reduce((a, b) => a + b, 0);
  rows.forEach((r, i) => {
    if (r === ult) return; if (r === '.....') { hueco++; return; }
    if (ult !== null) { const a = solo(ult), b = solo(r), com = a.filter((x, k) => x && b[k]).length; if (hueco) add(i - hueco, `${ult}${hueco > 1 ? '»»' : '»'}${r}`); else if (!com) add(i, 'cambio sin solape'); else if (n(r) < n(ult) && !r.includes('#')) add(i, `${ult}→${r}`); }
    if (r.includes('#') && !ult?.includes('#')) add(i, 'muro'); const mx = Math.max(...[...r].map(piso)); if (mx > 0 && mx > (ult ? Math.max(...[...ult].map(piso)) : 0)) add(i, 'piso alto');
    for (const [q, k] of [[/[xy]/, 'losa que cae'], [/[aA]/, 'aparece'], [/g/, 'cristal'], [/e/, 'escarcha'], [/[fF]/, 'caucho'], [/[iI]/, 'impulso'], [/[rR]/, 'resonante'], [/b/, 'brasa'], [/m/, 'imán']] as const) if (q.test(r) && !(ult && q.test(ult))) add(i, k);
    hueco = 0; ult = r;
  });
}
/** Construye el nivel y devuelve, además, sus motivos en orden. */
export function motivos(f: () => Level): Motivo[] { escucha(); log = []; prof = 0; f(); const L = log; log = []; return L.sort((a, b) => a.s - b.s); }
