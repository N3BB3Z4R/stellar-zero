// Hasta dónde llega el robot en Desenganche y por qué fila va. node tools/bot/w10l2.ts [v] [haz]
import { writeFileSync } from 'node:fs'; import mapa from '../../src/levels/nuevos/w10l2.ts'; import { planLevel } from './plan.ts';
const V = (process.argv[2] ?? '80').split(',').map(Number), B = +(process.argv[3] ?? 160), lv = mapa();
console.log(Math.round(lv.length), 'm ·', lv.sections.map((s) => `${s.name} ${Math.round(s.s)}`).join(' · '));
for (const v of V) { let far = 0; const t = Date.now(), p = planLevel(lv, v, B, (s) => (far = s)); console.log(v, 'm/s:', p?.end.done ? `acaba en ${p.end.t.toFixed(1)} s, ${p.end.jumps} saltos` : `no pasa del ${Math.round(far)}`, ((Date.now() - t) / 1000).toFixed(0) + ' s'); if (p?.end.done) writeFileSync(`tools/shots/out/plan_w10l2_${v}.json`, JSON.stringify({ TI: p.end.t / p.n, n: p.n, ss: [...p.ss.slice(0, p.n)], xs: [...p.xs.slice(0, p.n)], ys: [...p.ys.slice(0, p.n)] })); }
