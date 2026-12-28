// Mundo 3: La Montaña Caída (g 42, 122 ppm). Todo baja, las losas ceden y las terrazas de piedra dan pisos.
import { Kit, type Meta } from './kit.ts';
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint'>) => new Kit({ world: 2, g: 42, bpm: 122, ...m });
export function w3l1() {
  const b = lv({ id: 'w3l1', index: 6, name: 'La cumbre', hint: 'Las losas agrietadas ceden al pisarlas: no te quedes.' });
  b.section('Cumbre').m('00000*9 .0000*4 ..000*4 00000*3').curve({ yaw: 10, pitch: -6 });
  b.section('Cornisa').m('.00..*5 .000.*3 ..00.*3 ..000*3 ...00*4 ..000*3 00000*3');
  b.section('Losas sueltas').curve({ yaw: -12, pitch: -10 }).m('.000.*2 ..... .xxx.*4 ..... xxx..*4 ..... .xxx.*4 ..... 00000*6');
  b.atajo('cornisa', 11, { ds: -74, xs: [10, 10, 5, 5, 11, 11], w: 5, sol: 11, cae: 0.42 });
  b.rest('Respiro', 110, 1);
  b.section('Terrazas').m('00000*3 11.00*6 22.00 2k.00*4 ...00*2 00000*4 00.11*6 00.22*2 00.2k*3 00...*2 00000*3');
  b.section('Puerta de piedra').m('00000*4 00### 00000*6 ###00 00000*5');
  b.leap(-18, 230);
  b.section('Escalera').curve({ yaw: 8, pitch: -14 }); for (let i = 0; i < 4; i++) b.gap(18, -3).m(['.000.*5', 'xxx00*5', '.000.*5', '00xxx*5'][i]!); b.gap(20, -4).m('00000*8');
  b.rest('Respiro', 100, -1);
  b.section('Desplome').curve({ yaw: -8, pitch: -8 }).m('00000*3 xxxxx*3 .xxxx*3 ..xxx*3 .xxx.*3 xxx..*3 ..... 00000*7', { delay: 0.7 });
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('..000*5 ..... .000.*3 000..*5 ..... 00000*15');
  b.flank(['cliff_a', 'boulder_a', 'ruin_arch', 'column'], 16, 46, -14, 1.5); return b.build();
}
export function w3l2() {
  const b = lv({ id: 'w3l2', index: 7, name: 'La garganta', hint: 'Dentro de la cueva el techo es bajo: rebote corto, suelta pronto el salto.' });
  b.section('Boca').m('00000*9 .000.*3 ..... .000.*5').curve({ yaw: 12, pitch: -5 }).tunnel(110).m('.000.*4');
  b.atajo('afondo', 10, { ds: 112, xs: [8], len: 105, adel: 21 });
  b.section('Ruinas').m('..... 00000*3 0#0#0 00000*5 ##0## 00000*4 .111.*5 .1d1. .....  00000*5');
  b.loop(470, 1);
  b.section('Cueva').curve({ yaw: -14, pitch: -7 }).m('.000.*4').tunnel(130).m('.000.*4 ..... 000..*5 .000.*2 ..000*4 00000*2');
  b.rest('Respiro', 100, 0);
  // puente roto: los tablones del centro ceden, los lados están a otra altura
  b.section('Puente roto').m('00000*3 11x00*5 11...*3 00x11*5 ...11*3 00000*3 ..... .xxx.*4 ..... 00000*6');
  b.sprint(86, 10, 10);
  b.section('Zigzag').curve({ yaw: 10, pitch: -9 }).m('000..*5 .000.*2 ..000*4 ..... ..000*5 .000.*2 000..*4 00000*3');
  b.leap(-14, 220);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('00000*3 00### 00000*7 ###00 00000*14');
  b.flank(['cliff_b', 'ruin_head', 'column_broken', 'glowplant_a'], 18, 44, -12, 1.4); return b.build();
}
export function w3l3() {
  const b = lv({ id: 'w3l3', index: 8, name: 'El valle encendido', hint: 'Caída en cadena: cada losa se va detrás de ti. Elige el rumbo antes de rebotar.' });
  b.section('Descenso').m('00000*8 000..*4').curve({ yaw: -9, pitch: -12 }).gap(18, -3).m('000..*5').gap(18, -3).m('.0000*3 ..000*3');
  b.section('Cadena'); for (let i = 0; i < 4; i++) b.gap(18, -2).m(['..xxx*4', '.xxx.*4', 'xxx..*4', '.xxx.*4'][i]!); b.gap(18).m('00000*7');
  b.barrel(380, 1);
  b.section('Jardín en alto').curve({ yaw: 13, pitch: -6 }).m('00000*3 01110*5 02220 02k20*4 0.2.0*2 00000*4 .aaa.*5 ..aaa*4 ..000*3 00000*3', { dist: 190 });
  b.leap(-22, 240, 70);
  b.rest('Respiro', 100, 1);
  b.section('Rocas').m('00000*3 ###00 00000*6 00### 00000*6 #00## 00000*5');
  b.atajo('catapulta', 10, { ds: -43, xs: [10, 0], len: [107, 48], gap: 50 });
  b.section('Barro').m('00...*4 ff...*3 ..000*6 ...00*3 ...ff*3 000..*6 00000*2');
  b.section('La gran caída').curve({ yaw: -6, pitch: -18 }, 180); for (let i = 0; i < 5; i++) b.gap(19, -4).m(['.000.*5', '.xxx.*5', '..000*5', '.xxx.*5', '000..*5'][i]!, { delay: 1 }); b.gap(20, -5).m('00000*9');
  b.sprint(90, 10, 9, -3);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('00000*2 ##000 00000*3').leap(-10, 260).wide(120);
  b.flank(['glowplant_a', 'glowplant_b', 'cliff_c', 'ruin_arch'], 20, 40, -12, 1.8); return b.build();
}
