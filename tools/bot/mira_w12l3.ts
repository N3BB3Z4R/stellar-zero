// Repaso rápido de La serpiente sin robot: faltas del duelo, secciones, y por dónde anda la curva.
import mapa, { SIERPE } from '../../src/levels/nuevos/w12l3.ts'; import { Curve } from '../../src/track/curve.ts'; import { faltas } from '../../src/sim/oleada.ts'; import { faltasDuelo } from '../../src/sim/duelo.ts';
const lv = mapa!(), cu = new Curve(lv.curve, lv.length), o = new Float64Array(12);
console.log(lv.length, SIERPE, faltas(lv), faltasDuelo(lv)); console.log(lv.sections.map((q) => Math.round(q.s) + ' ' + q.name).join(' · ')); console.log('controles', lv.controles!.map(Math.round).join(' '));
for (let s = 0; s < lv.length; s += 200) { const b = lv.blocks.find((q) => q.role === 'floor' && q.s1 > s)!; cu.at(s, 0, b.y0, o, true); console.log(s, ...[0, 1, 2].map((i) => Math.round(o[i]!)), 'rumbo', Math.round((Math.atan2(o[9]!, -o[11]!) * 180) / Math.PI), 'y', b.y0); }
