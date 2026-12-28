// Mundo 5: Forja estelar (g 46, 133 ppm). Prensas, palas, brasas que muerden el escudo y chapas a varios pisos.
import { Kit, type Meta } from './kit.ts';
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint'>) => new Kit({ world: 4, g: 46, bpm: 133, ...m });
export function w5l1() {
  const b = lv({ id: 'w5l1', index: 12, name: 'Prensas', hint: 'Las prensas golpean a compás: escucha el pulso y pasa por el lado abierto.' });
  b.section('Compuerta').m('00000*9 000..*4 ..... .000.*5 00000*2').curve({ yaw: -10 });
  b.section('Primera prensa').m('00000*12').press(-110, 0, 0, { beats: 6 }).m('..... .000.*5 ..... 00000*5');
  b.section('Taller').forge(2).m('00000*3 11.00*6 22.00 2k.00*4 .....  00000*5');
  b.atajo('afondo', 7, { ds: -65, xs: [6], len: 200, adel: 22 });
  b.rest('Respiro', 110, -1);
  // parrilla: lo rojo quema el escudo; el carril frío va cambiando de sitio
  b.section('Parrilla').curve({ yaw: 12, pitch: -6 }).m('00000*2 bbb00*5 00000*3 00bbb*5 00000*3 b000b*5 bb0bb*3 00000*3');
  b.section('Cadena').m('..... .000.*4 ..... 000..*5 ..... .000.*5 ..... 00000*5');
  b.leap(-16, 220);
  b.section('Turno doble').curve({ yaw: -9, pitch: 4 }).forge(3).wide(60);
  b.rest('Respiro', 90, 1);
  b.section('Cinta').m('.00..*5 .000.*3 ..00.*4 ..000*3 ...00*5 ...ii*2 ...00*2').gap(38, -2).m('00000*8');
  b.section('Pasarela alta').m('00.11*6 00.22*2 00.2k*3 ...22*2 00000*5');
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('000..*5 ..... .000.*5 ..... 00000*16');
  b.flank(['furnace', 'pipes', 'chimney', 'water_tank'], 18, 44, -14, 1.4); return b.build();
}
export function w5l2() {
  const b = lv({ id: 'w5l2', index: 13, name: 'Hélices', hint: 'Las palas barren un lado y luego el otro. No frenes: elige carril.' });
  b.section('Ventilación').m('00000*9 .0000*3 ..000*4 ..... 00000*6').curve({ yaw: 11, pitch: -5 });
  b.section('Primera pala').m('00000*14').blade(-110, 2, 3, { r: 9, beats: 12, n: 2 }).m('..... 00000*6');
  b.section('Rejillas').m('.111.*5 .222. .2k2.*4 .2.2.*2 00000*5 11.00*5 11...*3 .0000*3 00000*3');
  b.section('Par de palas').curve({ yaw: -12, pitch: -5 }).m('00000*15').blade(-190, -2, 3, { r: 9, beats: 8, n: 3 }).blade(-90, 2, 3, { r: 9, beats: 8, n: 3, dir: -1, phase: 0.2 }).m('00000*3');
  b.rest('Respiro', 110, 0);
  b.leap(-20, 230, 66);
  b.section('Conducto').m('.000.*4').tunnel(120).m('.000.*4 ..... 00000*5');
  b.section('Contrapesos').curve({ yaw: 9, pitch: 6 }).gap(17).pad(0, 80, { w: 10, motion: { axis: 'y', amp: 1, beats: 8, phase: 0, shape: 'sine' } }).gap(17).m('00000*20').crane(-110, 0, { amp: 2, beats: 12, h: 5 });
  b.atajo('islas', 10, { ds: -72, xs: [10, 10, 0], gap: 54 });
  b.section('Grasa').m('00000*2 00...*3 ff...*3 ..000*6 ...00*3 ...ff*3 000..*6 00000*2');
  b.sprint(88, 11, 11, -2);
  b.section('La gran rueda').m('00000*13').blade(-110, 0, 9, { r: 9, beats: 12, n: 3, phase: 0.17 }).m('..... 00000*7');
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('00000*3 00### 00000*6 ###00 00000*15');
  b.flank(['gear', 'furnace', 'pipes', 'chimney'], 18, 46, -10, 1.8); return b.build();
}
export function w5l3() {
  const b = lv({ id: 'w5l3', index: 14, name: 'Colada', hint: 'La pista arde y se deshace. El bucle te da velocidad: aprovéchala.' });
  b.section('Crisol').m('00000*9 ..000*4').curve({ yaw: -9, pitch: -9 }).gap(16, -2).m('.000.*5').gap(16, -2).m('00000*6');
  b.section('Prensas').forge(2, 6).wide(50);
  b.loop(450, 1);
  b.section('Escoria').curve({ yaw: 10, pitch: -5 }).m('00000*3 xxxxx*4 .xxxx*3 ..xxx*3 .xxx.*3 xxx..*3 ..... 00000*6', { delay: 0.7 });
  b.atajo('cornisa', 11, { ds: 16, xs: [11, 11, 5, 5, 0], w: 4.4, sol: 10, cae: 0.42 });
  b.section('Colada viva').m('0bbb0*5 00000*3 bb0bb*4 00000*3 11bbb*6 11.00*2 00000*3');
  b.rest('Respiro', 100, 1);
  b.section('Palas y prensas').curve({ yaw: -11, pitch: 5 }).m('00000*14').blade(-110, -2, 3, { r: 9, beats: 12, n: 2 }).forge(2).wide(40);
  b.leap(-24, 240, 70);
  b.section('Sangría').m('..... xxxx.*4 ..... .xxx.*4 ..... .xxxx*4 ..... 00000*7', { delay: 1.3 });
  b.sprint(108, 13, 14, -3);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('..000*5 ..... .000.*5 ..... 00000*16');
  b.flank(['furnace', 'gear', 'chimney', 'press_frame'], 20, 44, -14, 1.7); return b.build();
}
