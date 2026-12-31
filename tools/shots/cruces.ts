// De lo que saca atraviesa.ts, lo que tapa de verdad y NO choca: se cruza sin que pase nada.
// node tools/shots/cruces.ts <carpeta con los .txt> [densidad=0.4]
// «sin física»: ningún bloque que choque (ni aspa) ocupa ese metro y ese ancho. Lo que se mueve se da por bueno si su sitio de reposo queda a menos de 14 m.
import { readdirSync, readFileSync } from 'node:fs';
import { TODOS } from '../../src/levels/index.ts';
const [dir, dd] = process.argv.slice(2), D = +(dd ?? 0.4);
for (const f of readdirSync(dir!).filter((q) => /^\d+(_\d+)*\.txt$/.test(q))) {
  let lv: ReturnType<(typeof TODOS)[number]> | null = null, n = '';
  for (const l of readFileSync(`${dir}/${f}`, 'utf8').split('\n')) {
    const h = /^== (\d+) (\S+)/.exec(l); if (h) { lv = TODOS[+h[1]!]!(); n = `${h[1]} ${h[2]}`; console.log('== ' + n); continue; }
    const m = /^\s*(.+?): \d+× máx \d+ · (.*)/.exec(l); if (!m || !lv) continue;
    const o: string[] = [];
    for (const a of m[2]!.matchAll(/(\d+)-(\d+)\((\d+)m² x(-?\d+):(-?\d+) y(-?\d+):(-?\d+)\)/g)) {
      const [s0, s1, k, x0, x1, y0, y1] = a.slice(1).map(Number) as [number, number, number, number, number, number, number], d = k / ((x1 - x0 + 1) * (y1 - y0 + 1));
      if (y1 - y0 < 2 || x0 >= 9 || x1 <= -9 || y0 >= 6 || k < 10 || d < D) continue;
      const b = lv.blocks.filter((q) => { const j = q.motion || q.trigger ? 14 : 2; return q.role !== 'floor' && q.s1 + 4 > s0 && q.s0 - 4 < s1 && q.x1 + j > x0 && q.x0 - j < x1; }), w = lv.blades.some((q) => Math.abs(q.s - (s0 + s1) / 2) < 8 + (s1 - s0) / 2);
      if (!b.length && !w) o.push(`${s0}-${s1}(${k}m² d${d.toFixed(1)} x${x0}:${x1} y${y0}:${y1})`);
    }
    if (o.length) console.log('   ' + m[1]!.slice(0, 50) + ' · ' + o.join(' '));
  }
}
