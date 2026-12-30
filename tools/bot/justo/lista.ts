// De justo.json a la lista que se lee: los mapas de peor a mejor y una línea por tramo que falle, con lo que lo arreglaría.
// Uso: node tools/bot/justo/lista.ts <justo.json> <JUSTO.md>
import { readFileSync, writeFileSync } from 'node:fs';
interface Motivo { que: string; n: number; m: number; falta: number }
interface Fila { m0: number; m1: number; piezas: string; reloj: boolean; ciclo: number; nunca: number; veces: number; casos: number; mal: number; malPieza: number; nuncaPieza: number; porHora: number[]; peorV: number; sinCamino: number; otraV: number; control: { llegan: number; caen: number }; motivos: Motivo[]; aviso: number | null; avisoV: number; avisos: { pieza: string; m: number; t: number; v: number; d: number; falta: number; de: number }[] }
interface Mapa { id: string; name: string; largo: number; tramos: Fila[]; sinSalida: number[] }
/** % que pierde este piloto en calzada con saltos y sin nada que se mueva: 1.660 casos de siete mapas (justo.ts --firme), con 14 nunca y 122 a veces. En los eslálones, hasta el 20. `MAL`: desde dónde se apunta. */
const RUIDO = 5, MAL = 12;
const [de, a] = process.argv.slice(2), J = JSON.parse(readFileSync(de!, 'utf8')) as { mapas: Mapa[] };
const caeControl = (t: Fila) => (t.control.llegan ? (100 * t.control.caen) / t.control.llegan : 0);
/** De 0 a 100 y pico: lo que no pasa nunca pesa el triple que lo que se pierde a veces, y la pieza más que la calzada de al lado. */
const peso = (t: Fila) => (300 * t.nuncaPieza) / Math.max(1, t.casos) + (60 * (t.nunca - t.nuncaPieza)) / Math.max(1, t.casos) + Math.max(0, t.mal - MAL) * (t.malPieza * 2 >= t.mal ? 1 : 0.4) + Math.max(0, caeControl(t) - 2 * MAL) * 0.3;
const tarde = (t: Fila) => t.avisos.filter((q) => q.t < 2 && (q.d > 1.5 || q.falta * 2 > q.de)).sort((p, q) => p.t - q.t)[0];
const falla = (t: Fila) => t.nunca > 1 || t.nuncaPieza > 0 || t.mal > MAL || (t.control.caen > 2 && caeControl(t) > 2 * MAL) || !!tarde(t);
const nota = (m: Mapa) => m.tramos.reduce((s, t) => s + (falla(t) ? peso(t) : 0), 0);
function arreglo(t: Fila): string {
  const out: string[] = [], firme = (q: Motivo) => q.que.includes('calzada firme') && !q.que.startsWith('no hay suelo'), M = t.motivos.filter((q) => !firme(q)), suma = (p: string) => M.filter((q) => q.que.startsWith(p)).reduce((s, q) => s + q.n, 0), largo = suma('corto') + suma('se pasa'), falta = Math.max(0, ...M.filter((q) => q.que.startsWith('corto') || q.que.startsWith('se pasa')).slice(0, 2).map((q) => q.falta));
  if (t.nunca || t.mal > MAL || t.control.caen > 2) {
    if (suma('no hay suelo') > 1) out.push(t.piezas.includes('marea') ? 'un carril firme que no se hunda, o bajar la marea antes' : 'un carril firme al lado, o que la pieza espere a la nave');
    if (largo > 1) out.push(`${suma('se pasa') > suma('corto') ? 'pieza más larga o acercar el suelo que sigue' : 'pieza más larga o acercarla'}${falta >= 4 ? ` (${Math.min(40, Math.ceil(falta / 5) * 5)} m)` : ''}`); if (suma('de lado') > 1) out.push(/va de lado|inclina|gira/.test(t.piezas) ? 'menos recorrido de lado, o pieza más ancha' : 'pieza más ancha'); if (suma('muro') > 1) out.push(M.some((q) => /canto/.test(q.que)) ? 'menos recorrido o más despacio: se da contra el canto' : 'abrir más el paso o más despacio'); if (suma('aspa') > 1) out.push('más hueco entre golpes');
    if (M.reduce((s, q) => s + q.n, 0) * 2 < t.motivos.reduce((s, q) => s + q.n, 0)) out.push('falla más la calzada de al lado que la pieza: recepción más larga o más ancha');
    const h = [...t.porHora].sort((p, q) => q - p); if (t.reloj && h.length > 8 && h[0]! >= 45 && h[h.length - 1]! <= 10 && h[3]! - h[h.length - 4]! >= 25) out.push('otra fase, o atarla a la llegada: depende de la hora');
  }
  if (tarde(t)) out.push('enseñarla antes, o que esté quieta al decidir'); return out.join('; ') || 'mirarlo a mano';
}
const linea = (t: Fila) => { const q = tarde(t), M = t.motivos.slice(0, 2).map((m) => `${m.que}${m.falta > 0 ? `, le faltan ${m.falta} m` : ''} (${m.n})`).join(' · '); return `- **${t.m0}-${t.m1}** · ${t.piezas} · nunca ${t.nunca}${t.nunca ? ` (por la pieza ${t.nuncaPieza}; a otra velocidad pasan ${t.otraV})` : ''}, a veces ${t.veces} de ${t.casos} · pierde ${t.mal} % (${t.malPieza} en la pieza)${t.peorV ? `, peor a ${t.peorV}` : ''} · desde el control ${t.control.caen}/${t.control.llegan}${q ? ` · **se ve ${q.t} s antes** (${q.pieza} del ${q.m}, a ${q.v}, se mueve ${q.d} m)` : t.aviso !== null ? ` · aviso ${t.aviso} s` : ''}${M ? ` · ${M}` : ''} → ${arreglo(t)}`; };
const L = [...J.mapas].sort((p, q) => nota(q) - nota(p)), F = L.flatMap((m) => m.tramos.filter(falla).map((t) => ({ m, t }))).sort((p, q) => peso(q.t) - peso(p.t));
writeFileSync(a!, `# Lo que falla en los sitios que se mueven

${J.mapas.length} mapas, de peor a mejor. Detalle en \`justo.json\`. Lo hace \`node tools/bot/justo.ts <mapas> --json …\` y luego \`tools/bot/justo/lista.ts\`.

Cada tramo con algo que se mueve, se hunde o ataca se cruza a 45, 60, 80 y 105 m/s, saliendo en 16 momentos del ciclo (4 si nada va con el reloj), tres intentos cada vez, con un piloto que decide 200 ms tarde y pulsa a ±60 ms. «Nunca»: ha caído las tres. «A veces»: una o dos.

**Cómo leerlo.** En calzada con saltos y sin nada que se mueva, este piloto pierde de por sí un ${RUIDO} % de los intentos y falla siempre en 14 de 1.660 casos; hasta el ${MAL} % no se apunta. Un «nunca» suelto que pasa a otra velocidad puede ser mala suerte; dos o más en la pieza, no. El arreglo lo propone una regla a partir de la causa: es una pista, no una medida.

## Los 20 peores tramos
${F.slice(0, 20).map(({ m, t }, i) => `${i + 1}. ${m.id} «${m.name}» ${t.m0}-${t.m1}: nunca ${t.nunca} de ${t.casos}, pierde ${t.mal} % · ${arreglo(t)}`).join('\n')}

## Los mapas
| Mapa | Puntos (más, peor) | Tramos que fallan | Nunca | A veces | Casos |
|---|---|---|---|---|---|
${L.map((m) => { const s = (f: (t: Fila) => number) => m.tramos.reduce((x, t) => x + f(t), 0); return `| ${m.id} «${m.name}» | ${Math.round(nota(m))} | ${m.tramos.filter(falla).length} de ${m.tramos.length} | ${s((t) => t.nunca)} | ${s((t) => t.veces)} | ${s((t) => t.casos)} |`; }).join('\n')}

## Tramo a tramo
${L.map((m) => { const T = m.tramos.filter(falla).sort((p, q) => peso(q) - peso(p)); return `### ${m.id} «${m.name}»\n${T.length ? T.map(linea).join('\n') : m.tramos.length ? 'Limpio.' : 'No tiene nada que se mueva.'}${m.sinSalida.length ? `\nSin medir desde 3 s antes (no hay calzada firme donde salir): m ${m.sinSalida.join(', ')}.` : ''}`; }).join('\n\n')}
`);
console.log(`${L.length} mapas, ${F.length} tramos que fallan`);
