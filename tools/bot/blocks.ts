// Lista los bloques de un nivel en un rango. Uso: node tools/bot/blocks.ts <nivel> [s0] [s1]
import { LEVELS } from '../../src/levels/index.ts';
const lv = LEVELS.map((f) => f()).find((l) => l.id === process.argv[2])!, a = +(process.argv[3] ?? 0), z = +(process.argv[4] ?? 1e9);
for (const b of [...lv.blocks].sort((p, q) => p.s0 - q.s0)) if (b.s1 > a && b.s0 < z) console.log(`${b.id} ${b.role} s${b.s0.toFixed(0)}-${b.s1.toFixed(0)} x${b.x0.toFixed(1)}..${b.x1.toFixed(1)} y${b.y0.toFixed(1)}/${b.y1.toFixed(1)}${b.surf !== 'normal' ? ' ' + b.surf : ''}`);
console.log(lv.sections.map((s) => `${s.s.toFixed(0)} ${s.name}`).join(' | '));
