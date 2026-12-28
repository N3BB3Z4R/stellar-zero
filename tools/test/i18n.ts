/** node tools/test/i18n.ts: lista los niveles sin nombre o pista en inglés. */
import { LEVELS } from '../../src/levels/index.ts';
import { EN_LEVELS } from '../../src/ui/i18n.ts';

const built = LEVELS.map(f => f());
const missing = built.filter(l => !EN_LEVELS[l.id]);
const orphan = Object.keys(EN_LEVELS).filter(id => !built.some(l => l.id === id));
for (const l of missing) console.log(`sin traducir: ${l.id} | ${l.name} | ${l.hint}`);
if (orphan.length) console.log(`traducciones sin nivel: ${orphan.join(', ')}`);
console.log(`${built.length - missing.length}/${built.length} niveles traducidos (de 21 previstos)`);
process.exitCode = missing.length || orphan.length ? 1 : 0;
