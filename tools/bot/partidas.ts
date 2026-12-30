// Lee el fichero que baja F8 y dice, por mapa, dónde se cae, dónde no se hace nada, cuánto se reintenta y el mejor tiempo.
// Uso: node tools/bot/partidas.ts <stellar-zero-partidas.json> [--robot <salida de tools/bot/run.ts>] [--piloto]   (--piloto: cuenta también las vueltas del piloto automático)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { TODOS } from '../../src/levels/index.ts';
import { medallas } from '../../src/levels/medallas.ts';
import { rev } from '../../src/levels/rev.ts';
import type { Level } from '../../src/sim/types.ts';
import type { Vuelta } from '../../src/run/diario.ts';

export interface Fichero { tipos: string[]; causas: string[]; vueltas: Vuelta[] }
const TRAMO = 40, moda = (a: string[]) => { const n = new Map<string, number>(); for (const x of a) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((p, q) => q[1] - p[1]).map(([k, c]) => (a.length > c ? `${k} ${c}` : k)).join(', '); };
const media = (a: number[]) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
const reloj = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
const tabla = (cab: string[], filas: string[][]) => { const w = cab.map((c, i) => Math.max(c.length, ...filas.map((f) => f[i]!.length))); const l = (f: string[]) => `  ${f.map((x, i) => x.padEnd(w[i]!)).join('  ')}`.trimEnd(); return [l(cab), ...filas.map(l)].join('\n'); };

/** Lo que dice run.ts de cada mapa: tiempo, caídas y sitios donde más muere. */
export function robot(texto: string): Map<string, string> {
  const m = new Map<string, string>(); let id = '';
  for (const l of texto.split(/\r?\n/)) {
    const a = /^(?:OK |MAL) (\S+) .*? (\d+|--) s \| segura: ([^|]+)/.exec(l); if (a) { id = a[1]!; m.set(id, `robot ${a[2]} s, ${a[3]!.trim()}`); continue; }
    const c = /^\s+muertes: (.*)/.exec(l); if (c && id) m.set(id, `${m.get(id)}\n  robot muere en: ${c[1]}`);
  }
  return m;
}

export function informe(f: Fichero, bot = new Map<string, string>(), conPiloto = false): string {
  const T = (n: string) => f.tipos.indexOf(n), salida: string[] = [], niveles = new Map<string, Level>(TODOS.map((q) => { const l = q(); return [l.id, l]; }));
  const mapas = new Map<string, Vuelta[]>(); for (const v of f.vueltas) if (conPiloto || !v.aj.robot) { const k = `${v.m}@${v.rev}`; mapas.set(k, [...(mapas.get(k) ?? []), v]); }
  if (!mapas.size) return 'Sin vueltas que contar.' + (f.vueltas.length ? ' Solo hay vueltas del piloto automático: --piloto para verlas.' : '');
  for (const [k, V] of [...mapas].sort()) {
    const v0 = V[0]!, lv = niveles.get(v0.m), viejo = v0.rev !== rev(v0.m), de = (tipo: string) => V.flatMap((v) => v.ev.filter((e) => e[0] === T(tipo)).map((e) => ({ v, e })));
    const n = (r: string) => V.filter((v) => v.res === r).length, metas = V.filter((v) => v.res === 'meta' && !v.aj.lento && !v.aj.ventana), mejor = metas.length ? Math.min(...metas.map((v) => v.t)) : 0;
    const M = lv && medallas(lv), ayudas = V.filter((v) => v.aj.lento || v.aj.ventana).length, sinEne = V.filter((v) => !v.aj.enemigos).length;
    salida.push(`\n== ${k.replace('@', ' v')}${lv ? ` «${lv.name}» ${Math.round(lv.length)} m` : ''}${viejo ? ' (versión ya rehecha)' : ''} ==`);
    salida.push(`  vueltas ${V.length}: meta ${n('meta')}, reinicio ${n('reinicio')}, sin vidas ${n('perdida')}, abandono ${n('abandono')}${n('en curso') ? `, en curso ${n('en curso')}` : ''}; lo más lejos ${Math.max(...V.map((v) => v.s))} m${ayudas ? `; con ayudas ${ayudas}` : ''}${sinEne ? `; sin enemigos ${sinEne}` : ''}`);
    salida.push(`  mejor tiempo ${mejor ? reloj(mejor) : '—'}${M && !viejo ? ` (oro ${reloj(M[0])}, plata ${reloj(M[1])}, bronce ${reloj(M[2])})` : ''}`);
    salida.push(`  ${bot.get(v0.m) ?? 'robot: sin medir (node tools/bot/run.ts > robot.txt y --robot robot.txt)'}`);

    // caídas, por el tramo en que se muere
    const C = new Map<number, number[][]>(); for (const { e } of de('muerte')) { const s = Math.floor(e[2]! / TRAMO); C.set(s, [...(C.get(s) ?? []), e]); }
    if (C.size) salida.push('  Caídas\n' + tabla(['tramo m', 'veces', 'causa', 'm/s', 'dejó el suelo en'], [...C].sort((a, b) => a[0] - b[0]).map(([s, E]) => [`${s * TRAMO}-${(s + 1) * TRAMO}`, String(E.length), moda(E.map((e) => f.causas[e[6]!] ?? '?')), String(media(E.map((e) => e[4]!))), `${media(E.map((e) => e[7]!))} m`])));
    else salida.push('  Caídas: ninguna');

    const G = new Map<number, number[][]>(); for (const { e } of de('golpe')) { const s = Math.floor(e[2]! / TRAMO); G.set(s, [...(G.get(s) ?? []), e]); }
    if (G.size) salida.push('  Golpes (los sitios que más)\n' + tabla(['tramo m', 'veces', 'de qué', 'm/s'], [...G].sort((a, b) => b[1].length - a[1].length || a[0] - b[0]).slice(0, 8).map(([s, E]) => [`${s * TRAMO}-${(s + 1) * TRAMO}`, String(E.length), moda(E.map((e) => f.causas[e[6]!] ?? '?')), String(media(E.map((e) => e[4]!)))])));

    // sin hacer nada: se juntan los ratos que caen en el mismo sitio
    const Q = de('quieto').map(({ v, e }) => ({ v, a: e[2]!, b: e[7]!, d: e[6]! })).sort((x, y) => x.a - y.a), J: (typeof Q)[] = []; let fin = -1;
    for (const q of Q) { if (q.a > fin) J.push([]); J[J.length - 1]!.push(q); fin = Math.max(fin, q.b); }
    if (J.length) salida.push('  Sin tocar nada más de 2 s\n' + tabla(['metros', 'veces', 'vueltas', 's medios', 's máx'], J.map((g) => [`${Math.round(media(g.map((q) => q.a)))}-${media(g.map((q) => q.b))}`, String(g.length), `${new Set(g.map((q) => q.v)).size}/${V.length}`, (g.reduce((s, q) => s + q.d, 0) / g.length).toFixed(1), Math.max(...g.map((q) => q.d)).toFixed(1)])));

    const salto = de('salto'), rebote = de('rebote');
    if (salto.length + rebote.length) salida.push(`  saltos ${salto.length} (toque ${salto.filter((x) => x.e[6]! < 0.15).length}, mantenido ${salto.filter((x) => x.e[6]! >= 0.15).length}); rebotes pulsados ${rebote.length}${rebote.length ? `, nota media ${(rebote.reduce((s, x) => s + x.e[6]!, 0) / rebote.length).toFixed(2)}, buenos (>0,85) ${rebote.filter((x) => x.e[6]! > 0.85).length}` : ''}`);
  }
  return salida.join('\n').trimStart();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2), r = a.indexOf('--robot'), fich = a.find((x, i) => !x.startsWith('--') && i !== r + (r < 0 ? 0 : 1));
  if (!fich) { console.error('Uso: node tools/bot/partidas.ts <stellar-zero-partidas.json> [--robot salida.txt] [--piloto]'); process.exit(1); }
  console.log(informe(JSON.parse(readFileSync(fich, 'utf8')) as Fichero, r >= 0 ? robot(readFileSync(a[r + 1]!, 'utf8')) : undefined, a.includes('--piloto')));
}
