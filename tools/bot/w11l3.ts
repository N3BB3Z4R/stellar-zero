// El Corazón: la regla de los cambios de placa en sus dos tubos, y largos de sección. Uso: node tools/bot/w11l3.ts
import { cambios } from './cambios.ts'; import { faltasDuelo } from '../../src/sim/duelo.ts'; import mapa, { CORAZON } from '../../src/levels/nuevos/w11l3.ts';
const lv = mapa(); console.log('largo', lv.length, CORAZON.abre, CORAZON.cierra, CORAZON.boca, 'huida', ((CORAZON.boca - CORAZON.cierra) / 85).toFixed(1), 's a 85');
lv.sections.forEach((q, i) => console.log(Math.round(q.s), q.name, Math.round((lv.sections[i + 1]?.s ?? lv.length) - q.s)));
// los huecos que se saltan, aquí se tapan: la regla mira solo los cambios de lado
const tapas = []; for (let s = 0; s < lv.length; s += 4) if (!lv.blocks.some((k) => k.role === 'floor' && s >= k.s0 && s <= k.s1)) tapas.push({ ...lv.blocks[0]!, s0: s - 5, s1: s + 5, x0: -43, x1: 43 }); console.log('huecos', tapas.map((k) => k.s0 + 5).filter((s, i, A) => s - (A[i - 1] ?? 0) > 4).join(' '));
for (const t of lv.tubos!) for (const v of [60, 80, 110]) { const m = cambios({ ...lv, blocks: [...lv.blocks, ...tapas], tubos: [t] }, v); console.log(v, m.length ? m.map((q) => `${q.que} m ${q.s} desde ${q.de.join('-')}`).join('; ') : 'todo a tiempo'); }
console.log('faltas del duelo:', faltasDuelo(lv));
console.log(CORAZON.huida.map((q) => q.k + ' ' + q.s).join(' · '));
