// Mundo 7: Horizonte (g 32, 123 ppm). Placas que suenan, cristal, mareas y todo lo aprendido a la vez.
import { Kit, type Meta } from './kit.ts';
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint'>) => new Kit({ world: 6, g: 32, bpm: 123, ...m });
export function w7l1() {
  const b = lv({ id: 'w7l1', index: 18, name: 'Espiral', hint: 'La pista se enrosca con el planeta. No mires al horizonte: mira la línea.' });
  b.section('Umbral').m('00000*8 .0000*3 ..000*3 ..... 00000*5').curve({ yaw: 12, pitch: 5, roll: -18 });
  // resonante: devuelve casi todo lo que caes; dos seguidas suben dos pisos
  b.atajo('trampolin', 9, { ds: 338, xs: [7], len: 100, w: 5.6 });
  b.section('Placas que suenan').m('00000*2 ..... .rrr.*4 .222.*4 .2k2.*2 ..... 00000*4 rr.00*4 22.00*3 k2... 00000*3');
  b.loop(520, 1);
  b.section('Cinta').curve({ yaw: -14, pitch: -6, roll: 20 }).m('.00..*4 .000.*2 ..00.*3 ..000*2 ...00*4 ..000*2 ..00.*3 ..... 00000*5');
  b.rest('Respiro', 120, 1);
  b.atajo('placas', -9, { ds: 2, xs: [-8, -8], adel: 30, sube: 9.5 }); // a la izquierda: por la derecha empujaba a la ruta normal hacia el cristal
  b.section('Cristal').m('00000*3 ggggg*4 .ggg.*3 ..... 00000*4 gg.00*4 gg...*2 0000.*3 00000*2', { delay: 1.5 });
  b.leap(-20, 270, 60);
  b.barrel(420, -1);
  b.sprint(104, 10, 11, -4);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0, roll: 0 }).m('..000*4 ..... .000.*4 ..... 00000*13');
  b.flank(['monolith_a', 'monolith_b', 'shard_a', 'shard_b'], 16, 50, -14, 1.5); return b.build();
}
export function w7l2() {
  const b = lv({ id: 'w7l2', index: 19, name: 'Mareas', hint: 'Todo sube y baja a compás. Rebota cuando la plataforma suba y llegarás más lejos.' });
  b.section('Orilla').m('00000*8 000..*4 ..... 000..*3 00000*2').curve({ yaw: -10, pitch: 4 });
  b.atajo('islas', 9, { ds: 208, xs: [6, -6], w: 8, motion: { axis: 'x', amp: 2.5, beats: 12, phase: 0, shape: 'sine' } });
  b.section('Marea').gap(22).pad(0, 100, { w: 11, motion: { axis: 'y', amp: 1.2, beats: 8, phase: 0, shape: 'sine' } }).gap(22).m('00000*6').gap(22).pad(0, 100, { w: 12, motion: { axis: 'x', amp: 2.5, beats: 12, phase: 0, shape: 'sine' } }).gap(22).m('00000*6');
  b.barrel(420, 1);
  b.section('Corriente').curve({ yaw: 13, pitch: -7, roll: -15 }).wind(20, 300, 3).m('00000*4 ..... .0000*4 ..... 00000*5');
  b.section('Rompientes').m('00.11*4 ...11*2 ...22 r..2k*3 rr...*3 .000.*3 11.aa*4 ...aa*3 .0000*2 00000*2', { dist: 210 });
  b.rest('Respiro', 120, -1);
  b.section('Esclusas').m('00000*11').crane(-170, 0, { amp: 2, beats: 12, h: 5 }).crane(-70, 0, { amp: 2, beats: 12, h: 5, phase: 0.5 }).m('00000*3');
  b.leap(-26, 280, 64);
  b.barrel(400, -1);
  b.section('Espuma').curve({ yaw: -8, pitch: 5 }).m('..... .xxx.*4 ..... xxxx.*4 ..... .xxx.*4 ..... 00000*6', { delay: 1 });
  b.sprint(112, 11, 12, -4);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0, roll: 0 }).m('00000*3 ##000 00000*14');
  b.flank(['shard_a', 'propeller_ring', 'monolith_a', 'shard_b'], 16, 52, -10, 1.6); return b.build();
}
export function w7l3() {
  const b = lv({ id: 'w7l3', index: 20, name: 'Cero', hint: 'Todo lo aprendido, sin respiro y a la vez. Buen viaje.' });
  b.section('Despegue').m('00000*8 .000.*2').curve({ yaw: 10, pitch: -8, roll: -12 }).gap(22, -2).m('.000.*4 ..... 00000*5');
  b.section('Prensas').m('00000*10').press(-170, -1, 0, { beats: 6 }).press(-80, 0, 1, { beats: 6, phase: 0.5 }).m('00000*2');
  b.loop(520, -1);
  b.atajo('cornisa', -10, { ds: 2, xs: [-9, -9, -3, 3, 9, 9], w: 4.3, len: 38, sol: 9, cae: 0.35 });
  b.section('Desplome').m('00000*3 xxxxx*2 .xxxx*2 ..xxx*3 .xxx.*2 ..... 00.11*5 00.2k*3 00...*2 00000*3', { delay: 0.8 });
  b.section('Palas').curve({ yaw: -12, pitch: 6, roll: 16 }).m('00000*10').blade(-120, 2, 3, { r: 9, beats: 12, n: 2 }).m('00000*2');
  b.sprint(96, 9, 9, -3);
  b.barrel(400, 1);
  b.rest('Respiro', 110, 0);
  b.atajo('placas', -9, { ds: 2, xs: [-8, -5], len: [60, 110], adel: 32, sube: 9.5 });
  b.section('Cristal y hielo').m('00000*3 ggggg*4 ..... eee..*5 .eee.*2 ..eee*3 ..... 00000*6', { delay: 1.5 });
  b.leap(-30, 290, 68);
  b.loop(520, 1);
  b.section('Últimas losas').curve({ yaw: 6, pitch: -14 }); for (let i = 0; i < 4; i++) b.gap(22, -3).m(['.xxx.*4', 'xxxx.*4', '.xxx.*4', '.xxxx*4'][i]!, { delay: 1 }); b.gap(22, -3).m('00000*7');
  b.sprint(116, 12, 13, -5);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0, roll: 0 }).barrel(420, -1).wide(280);
  b.flank(['monolith_b', 'ring_segment', 'shard_a', 'shard_b'], 14, 58, -16, 1.6); return b.build();
}
