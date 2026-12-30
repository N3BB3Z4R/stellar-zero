// El informe en texto, la nota final y lo que comparten texto y lámina.
import type { Level } from '../../../src/sim/types.ts';
import type { Accion, Rato } from './obliga.ts';
import type { Hueco, Muerte } from './partidas.ts';
import type { Aviso } from './vista.ts';
import type { Motivo } from './motivos.ts';

export interface Medida {
  id: string; name: string; len: number; v: number; n: number; seg: number; fallo: string[]; secciones: Level['sections'];
  tiempos: { v: number; ok: boolean; t: number; fuel: number; cel: number; esc: number; far: number }[]; celdas: number; turbo: number | null;
  muertes: { v: number; err: number; m: Muerte[] }[]; acc: { v: number; A: Accion[]; ratos: Rato[]; dur: number; rest: number; q2: number }[];
  quietas: { s: number; q: number }[]; huecos: (Hueco & { /** ver `rueda()`: 60, 80 y a fondo */ r: number[] })[]; saltos: { s: number; k: string; m: [number, number] | null }[];
  atajos: { id: number; clase: string; s: number; ok: boolean; da: number }[]; motivos: Motivo[]; avisos: { v: number; L: Aviso[] }[]; linea: number[][];
}

const num = (x: number, d = 1) => x.toFixed(d).replace('.', ','), pc = (x: number) => Math.round(x * 100) + ' %', media = (L: number[]) => { const q = [...L].sort((a, b) => a - b); return q.length ? (q[(q.length - 1) >> 1]! + q[q.length >> 1]!) / 2 : 0; };
/** Error típico de las muertes por partida: con 24 partidas, diferencias menores que el doble no dicen nada. */
const error = (M: Muerte[], n: number) => { const c = new Map<number, number>(); for (const d of M) c.set(d.k, (c.get(d.k) ?? 0) + 1); const mu = M.length / n; let s = (n - c.size) * mu * mu; for (const z of c.values()) s += (z - mu) ** 2; return Math.sqrt(s / Math.max(1, n - 1) / n); };
export interface Sitio { s: number; n: number; f: number; l: number; causa: string }
/** Muertes a menos de 50 m unas de otras son un mismo sitio. `f` y `l`: muertes por partida a fondo y a 80. */
export function sitios(m: Medida): Sitio[] {
  const L = m.muertes.flatMap((q) => q.m.map((d) => ({ ...d, v: q.v }))).sort((a, b) => a.s - b.s), out: (typeof L)[] = []; for (const d of L) { const u = out[out.length - 1]; if (u && d.s - u[0]!.s < 50) u.push(d); else out.push([d]); }
  return out.map((u) => { const c = new Map<string, number>(); for (const d of u) c.set(d.causa, (c.get(d.causa) ?? 0) + 1); const f = u.filter((d) => d.v === m.v).length; return { s: media(u.map((d) => d.s)), n: u.length, f: f / (2 * m.n), l: (u.length - f) / (2 * m.n), causa: [...c].sort((a, b) => b[1] - a[1]).map((q) => q[0]).slice(0, 2).join(' y ') }; }).sort((a, b) => b.n - a.n);
}
/** Avisos cortos, juntando los que caen en el mismo metro. */
export const ciegos = (L: Aviso[], ruta: boolean) => { const out: Aviso[] = []; for (const a of L.filter((q) => q.t < 1.95 && q.ruta === ruta).sort((p, q) => p.s - q.s || p.t - q.t)) if (!out.some((q) => q.clase === a.clase && Math.abs(q.s - a.s) < 6)) out.push(a); return out; };
export function repetidos(m: Medida): [string, number[]][] { const c = new Map<string, number[]>(); for (const q of m.motivos) { const L = c.get(q.k); if (L) L.push(q.s); else c.set(q.k, [q.s]); } return [...c].filter((q) => q[1].length > 2).sort((a, b) => b[1].length - a[1].length); }

const gratis = (r: number) => r > 0.5;
export function texto(m: Medida): string {
  const o: string[] = [], sec = (s: number) => { let n = '(inicio)'; for (const q of m.secciones) if (q.s <= s + 1) n = q.name; return `m ${Math.round(s)} «${n}»`; }, lista = (L: string[], n: number) => L.slice(0, n).join(' · ') + (L.length > n ? ` · y ${L.length - n} más` : ''), fondo = m.tiempos.find((q) => q.v === m.v), nv = (v: number) => (v === m.v ? 'a fondo' : 'a ' + v);
  o.push(`== ${m.id} «${m.name}» · ${Math.round(m.len)} m · a fondo = ${m.v} m/s · medido en ${num(m.seg, 0)} s`); for (const q of m.fallo) o.push('!! ' + q);
  o.push('1 Duración      ' + m.tiempos.filter((q) => q.ok).map((q) => `${nv(q.v)} ${num(q.t)} s (sobra ${Math.round(q.fuel)} de combustible, ${q.cel}/${m.celdas} celdas)`).join(' · '));
  for (const v of [...new Set(m.muertes.map((q) => q.v))]) o.push((v === m.v ? '2 Caídas        ' : '                ') + nv(v) + ': ' + m.muertes.filter((q) => q.v === v).sort((a, b) => a.err - b.err).map((q) => `±${Math.round(q.err * 1000)} ms ${num(q.m.length / m.n, 2)} (±${num(error(q.m, m.n), 2)}) por partida, ${pc(1 - new Set(q.m.map((d) => d.k)).size / m.n)} limpias`).join(' · '));
  const S = sitios(m); o.push('  mata en       ' + (S.length ? '' : 'ningún sitio')); for (const q of S.slice(0, 6)) o[o.length - 1] += `${q === S[0] ? '' : '\n                '}${sec(q.s)}: ${q.causa}, ${pc(q.f)} a fondo y ${pc(q.l)} a 80`;
  const A = m.acc.find((q) => q.v === m.v), B = m.acc.find((q) => q.v !== m.v), cada = (q: typeof A) => (q ? q.dur / Math.max(1, q.A.length) : 0);
  if (A) { o.push(`3 Decisiones    una obligada cada ${num(cada(A))} s a fondo${B ? ` y cada ${num(cada(B))} s a 80` : ''} (${A.A.length} en total) · manos quietas 2 s sin morir: ${pc(A.q2)} del recorrido · respiros a propósito: ${num(A.rest)} s, aparte`);
    o.push('  ratos muertos ' + [...A.ratos].sort((a, b) => b.dur - a.dur).slice(0, 5).map((q) => `${num(q.dur)} s, m ${Math.round(q.s0)}-${Math.round(q.s1)} ${sec(q.s0).replace(/^m \d+ /, '')}`).join(' · ')); } else o.push('3 Decisiones    sin plan perezoso: el bot no acaba el mapa');
  const H = m.huecos; o.push(`4 Huecos        ${H.length} · balcones: ${H.filter((h) => h.r[2]! < 0).length} · gratis (más de medio ancho pasa sin tocar nada): ${[60, 80, m.v].map((v, i) => `${H.filter((h) => gratis(h.r[i]!)).length} a ${v}`).join(', ')} · volados a fondo si se elige bien el carril: ${H.filter((h) => h.r[2]! > 0 && !gratis(h.r[2]!)).length}${H.some((h) => gratis(h.r[2]!)) ? ` · gratis a fondo (m:largo): ${lista(H.filter((h) => gratis(h.r[2]!)).map((h) => `${Math.round(h.s)}:${Math.round(h.len)}`), 14)}` : ''}`);
  const J = m.saltos.filter((q) => q.m).map((q) => ({ ...q, w: q.m![0] + q.m![1] })).sort((a, b) => a.w - b.w), cast = castigos(m);
  o.push(`5 Margen        ${J.length ? `salto más justo ${J[0]!.w} ms en ${sec(J[0]!.s)}; mediana ${Math.round(media(J.map((q) => q.w)))} ms de ${J.length} saltos obligados · exigentes (menos de 250 ms para pulsar): ${pc(J.filter((q) => q.w < 250).length / J.length)}` : !m.saltos.length && A?.A.some((a) => a.k === 'S' || a.k === 'R') ? 'saltos sin medir (--tanteo)' : 'ningún salto obligado a fondo'} · rebotes a compás obligados: ${A?.A.filter((a) => a.k === 'R').length ?? 0} · ir a fondo ${cast.length ? `se castiga en ${lista(cast.map((s) => 'm ' + s), 5)}` : 'no se castiga en ningún sitio'}`);
  const seg80 = m.tiempos.find((q) => q.v === 80), ah = m.atajos.filter((a) => a.ok && a.da > 0.05).reduce((a, q) => a + q.da, 0);
  if (fondo?.ok) o.push(`6 Líneas        perfecta a fondo ${num(fondo.t - ah)} s${m.turbo ? ` (turbo siempre: ${num(m.turbo)} s)` : ' (con turbo siempre no hay camino)'} · segura a 80 ${num(seg80?.t ?? 0)} s · ${m.atajos.length ? 'atajos a fondo: ' + m.atajos.map((a) => `m ${Math.round(a.s)} ${a.clase} ${a.ok ? (Math.abs(a.da) < 0.05 ? 'no ahorra' : (a.da > 0 ? 'ahorra ' : 'pierde ') + num(Math.abs(a.da), 2) + ' s') : 'el bot no lo hace'}`).join(', ') : 'sin atajos'}`);
  const M = repetidos(m); o.push(`7 Motivos       ${M.length ? 'más de dos veces: ' + M.map(([k, L]) => `${k} ×${L.length} (${L.slice(0, 5).map(Math.round).join(', ')}${L.length > 5 ? '…' : ''})`).join(' · ') : 'ninguno sale más de dos veces'}`);
  for (const q of m.avisos) { const c = ciegos(q.L, true), d = ciegos(q.L, false), E = q.L.filter((a) => a.ruta).map((a) => a.t); o.push(`${q.v === m.v ? '8 Visibilidad   ' : '                '}${nv(q.v)}: ${c.length} de ${E.length} peligros en la línea del bot se ven con menos de 2 s (mediana ${num(media(E))} s); fuera de su línea, ${d.length} de ${q.L.length - E.length}`); if (c.length) o.push('  no se ve      ' + lista([...c].sort((a, b) => a.t - b.t).map((a) => `m ${Math.round(a.s)} ${a.clase} ${num(a.t)} s${a.por ? ` (${a.por})` : ''}`), 9)); }
  o.push('9 Nota          ' + nota(m).map((q) => `${q.ok ? 'CUMPLE' : 'NO    '} ${q.que}: ${q.dato}`).join('\n                ')); return o.join('\n');
}
/** Tramos de 100 m donde ir a fondo mata al menos al 10 % y el doble que a 80. */
export function castigos(m: Medida): number[] { const c = new Map<number, [number, number]>(); for (const q of m.muertes) for (const d of q.m) { const k = Math.floor(d.s / 100) * 100, z = c.get(k) ?? [0, 0]; z[q.v === m.v ? 0 : 1]++; c.set(k, z); } return [...c].filter(([, [a, b]]) => a >= 0.1 * 2 * m.n && a >= 2 * b).map((q) => q[0]).sort((a, b) => a - b); }
export function nota(m: Medida): { que: string; ok: boolean; dato: string }[] {
  const A = m.acc.find((q) => q.v === m.v), cada = A ? A.dur / Math.max(1, A.A.length) : 99, H = m.huecos.filter((h) => gratis(h.r[2]!)).length, C = m.avisos.map((q) => ciegos(q.L, true).length), R = repetidos(m);
  // el pico: los 300 m con más muertes a fondo y a 80
  const D = m.muertes.flatMap((q) => q.m.map((d) => d.s)); let pico = 0, max = 0; for (const s of D) { const k = D.filter((z) => z >= s && z < s + 300).length; if (k > max) { max = k; pico = s; } }
  return [
    { que: 'una decisión cada 2 s', ok: cada <= 2, dato: A ? `cada ${num(cada)} s` : 'sin medir' }, { que: 'menos de un tercio sin peligro', ok: !!A && A.q2 < 1 / 3, dato: A ? pc(A.q2) : 'sin medir' },
    { que: 'ningún hueco gratis', ok: !H, dato: `${H} de ${m.huecos.length} a fondo` }, { que: 'todo se ve 2 s antes', ok: C.length > 0 && !C.some(Boolean), dato: C.length ? `${C[0]} a fondo${C.length > 1 ? `, ${C[1]} a 80` : ''}` : 'sin medir' },
    { que: 'lo más difícil, al final', ok: max > 2 && pico >= (m.len * 2) / 3, dato: max > 2 ? `el pico cae en el m ${Math.round(pico)} (${pc(pico / m.len)} del mapa)` : 'no hay pico: casi nadie muere' }, { que: 'motivos, dos veces como mucho', ok: !R.length, dato: R.length ? `${R.length} se pasan, sobre todo ${R[0]![0]} ×${R[0]![1].length}` : 'bien' },
  ];
}
