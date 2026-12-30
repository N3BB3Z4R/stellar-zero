// Dosel (w12l1), primer mapa de la Selva colosal: «cada rama te lanza a la siguiente». Cómo se traza con ramas, en src/sim/rama.ts; el árbol que cae, en src/decorado/w12l1.ts.
//   1 Primera rama · un escalón y una rama ancha sobre suelo seguro: se aprende a esperar a la raya de luz
//   2 Dos copas · la rama abre el piso de arriba (impulso, celdas); abajo, a la derecha, saltos cortos. Las dos líneas caen en la misma rama, y de más alto lanza más
//   3 Lianas · plataformas colgadas que se mecen en un valle
//   4 La cascada · curva tumbada y cuesta abajo; el agua frena, el hilo seco cambia de lado y lo de dentro se cae
//   5 Escalera de hojas · tres hojas hasta la copa, una viga de un carril con impulso y el salto de cabeza a otra rama
//   6 La tormenta · se hace de noche: curva al revés, madera que se parte detrás y dos lianas que tiran fuerte
//   7 El árbol que cae · quinientos metros de tronco se vuelcan delante y hacen de puente; se corre por él mientras se hunde y se estrecha hacia la copa
//   8 A contrapié · un hilo que se deshace y tres ramas seguidas, sin nada debajo, cada una al otro lado y dos pisos más arriba: hay que saltar cuando devuelven; se cae en dos carriles
import { Kit } from '../kit.ts'; import type { Level } from '../../sim/types.ts';
/** El árbol que cae: trozos de 20 m, metros que baja y segundos que tarda. */
export const ARBOL = { n: 24, dy: 42, dur: 5, /** metros antes de llegar en que toca fondo: hasta ahí la pista no se ve */ cae: 45, /** y en que empieza a vencerse */ vence: 560 };
function mapa(): Level {
  const b = new Kit({ id: 'w12l1', world: 11, index: 0, name: 'Dosel', hint: 'La rama se hunde y te lanza: salta cuando la raya de luz pase por la nave.', g: 38, bpm: 116, m2: true, canta: 11 }), H = b.H;
  b.section('Primera rama').curve({ pitch: -5 }, 120).m('00000*6 ..... 000..*3 ..... ...00*3').gap(20, -6).rama(245, { a: -2, b: 2 }).cell(-20, 0, 14, true).curve({ pitch: 5 }, 220).gap(0, -1.2).m('00000*5 ..... 00.00*4').control(-60);
  // el piso de arriba, a la izquierda; por la derecha, saltos. Las dos caen en la rama siguiente
  b.section('Dos copas').curve({ yaw: -10, roll: -16, pitch: -3 }, 160).gap(20, -6).rama(245, { a: -2, b: 2 });
  for (const [d, l, surf] of [[-5, 170, 'normal'], [165, 60, 'impulso'], [225, 120, 'normal']] as const) b.put(d, l, -2.8, -1.6, { y: b.y + 4 * H, th: 3, surf }).lvl = 2;
  b.cell(130, -2.2, 4 * H + 1, true).cell(290, -2.2, 4 * H + 1, true).gap(0, -1.2).m('..000*5 ..... ...00*4 ..... ..00.*4 ..... ..000*2').cell(-190, 1);
  b.gap(20, -5).rama(245, { a: -2, b: 2 }).cell(-20, 0, 14, true).curve({ yaw: 0, roll: 0, pitch: -9 }, 160).gap(20, -8).m('00000*6').control(-30);
  b.section('Lianas');
  for (let i = 0; i < 3; i++) { b.gap(20); if (i === 1) b.curve({ pitch: 7 }, 200); b.put(0, 100, 0, 0, { w: 14, motion: { axis: 'x', amp: 9, beats: 8, phase: i * 0.5, shape: 'sine' } }); b.cell(50, 0); b.s += 100; }
  // el agua cruza la calzada: frena, y el hilo seco cambia de lado; lo que se pisa por dentro se cae
  b.gap(20).section('La cascada').m('00000*3').control(-30).curve({ yaw: 15, roll: 24, pitch: -11 }, 140).m('00000*2 ff0ff*3 ..... 0fff.*3 ..... ..0xx*3 ..... xx0..*3 ..... ff.00*3 ..... 000..*3').curve({ yaw: 0, roll: 0, pitch: 3 }, 160).gap(20).m('00000*5').control(-40);
  // tres hojas hasta la copa, por la izquierda; el camino bajo va a la derecha, con el cielo libre
  b.section('Escalera de hojas').hoja(-34, 0); const s4 = b.s, bajo = b.y - 6; let y = b.y;
  for (let i = 0; i < 3; i++) { y += 2 * H; for (const [d, l, x0, x1] of [[10, 100, -2, 0], [110, 70, i ? -1 : -2, i ? 0 : -1]] as const) b.put(d, l, x0, x1, { y, th: 0.8 }).lvl = i ? 2 : 1; if (i < 2) b.hoja(146, i ? 0 : -2, { y: y + 0.4 }); b.cells.push({ id: b.cells.length, s: b.s + 85, x: i % 2 ? 0 : -12, y: y + 1, risky: true }); b.s += 180; }
  b.put(20, 90, 0, 0, { y, w: 8 }); b.put(110, 50, 0, 0, { y, w: 8, surf: 'impulso' }); b.s += 160; const s5 = b.s; b.s = s4; b.y = bajo; b.m('00000*5 .0000*3 ..... ..000*4 ..... ...00*4 ..... ..000*4 ..... .0000*4 .....'); b.floor(s5 - b.s, 0, 2);
  b.gap(24, -5).rama(250, { a: 0.6, b: 2 }).cell(-20, 1, 14, true).gap(20, -8).m('00000*5').control(-30);
  b.section('La tormenta').curve({ yaw: -16, roll: -24, pitch: -6 }, 160).m('xxxx.*3 ..... .xxx.*3 ..... xx...*4 ..... ..xxx*3 .....');
  for (let i = 0; i < 2; i++) { b.put(0, 100, 0, 0, { w: 13, motion: { axis: 'x', amp: 11, beats: 8, phase: i * 0.5, shape: 'sine' } }); b.s += 100; b.gap(20); }
  b.curve({ yaw: 0, roll: 0, pitch: -5 }, 120).m('00000*10').control(-115);
  // el tronco se vuelca y hace de puente: baja con la nave encima y se deshace por detrás
  b.section('El árbol que cae').gap(20, -2); const s0 = b.s, F = ['00000', '00000', '00000', '00000', '.....', '000..', '000..', '000..', '000..', '.....', '...00', '...00', '...00', '...00', '.....', '00...', '00...', '00...', '.....', '..00.', '..00.', '..00.', '.00..', '.00..'];
  F.forEach((f, i) => { const a = f.indexOf('0'); if (a < 0) return; b.put(i * 20, 20, a - 2, f.lastIndexOf('0') - 2, { trigger: { type: 'losa', dist: i * 20 + 1, dur: ARBOL.dur, dy: ARBOL.dy, ve: s0 - ARBOL.cae, delay: i > 18 ? 11 : 1.7 + i * 0.4 } }); });
  b.s = s0 + F.length * 20; b.y -= ARBOL.dy; b.gap(20, -5).rama(250, { a: -2, b: -0.6 }).cell(-20, -1, 14, true).gap(20, -8).m('00000*3').control(-30);
  b.section('A contrapié').curve({ yaw: 9, roll: 15, pitch: 3 }, 160).gap(20, -1.2).m('.xxx.*3 ..... xxx..*3 ..... ..xxx*3 00000*3', { delay: 1.6 }).control(-40).gap(20, -6).rama(250, { a: 0.6, b: 2 });
  b.rama(445, { a: -2.6, b: -1.4, ds: -150, sube: 2 }).cell(60, -2, 2 * H + 1, true); b.s += 60; b.y += 3 * H; b.cell(150, 1, 1, true).m('..000*9 ..... ..000*2 ..... .000.*3');
  b.curve({ yaw: 0, roll: 0, pitch: 0 }, 160).gap(24, -4).m('.00..*4 ..... ...00*4 ..... .00..*4').gap(20, -3).section('Meta', true).oleada(-b.s, [{ k: 'taladro', s: 2175, carril: 0 }, { k: 'taladro', s: 2775, carril: 1 }, { k: 'embestida', s: 3855, lado: 1 }]).claros.push([s0 - 600, s0 + 1190]); b.m('00000*8');
  const lv = b.build(); lv.vacio = [s0 + 230, s0 + 1540]; lv.sinGesta = lv.sinCarguero = true; for (const k of lv.blocks) if (k.rama !== undefined) k.propio = true; /* la madera clara de las que lanzan la pone src/render/rama.ts */ return lv;
}
export default mapa;
