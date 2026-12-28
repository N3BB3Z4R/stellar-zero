// Tramos de cada nivel, para elegir dónde ocurre el gran momento. Uso: node tools/shots/secciones.ts
import { LEVELS } from '../../src/levels/index.ts'; import { Curve } from '../../src/track/curve.ts';
LEVELS.forEach((f, i) => { const lv = f(); void new Curve(lv.curve, lv.length); console.log(i, lv.world, Math.round(lv.length), lv.sections.map((q) => q.name.slice(0, 9) + ':' + Math.round(q.s)).join(' ')); });
