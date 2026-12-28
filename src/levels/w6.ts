// Mundo 6: Ciudad en la tormenta (g 38, 110 ppm). Azoteas a varios pisos, viento, raíles magnéticos y rectas de turbo.
import { Kit, type Meta } from './kit.ts';
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint'>) => new Kit({ world: 5, g: 38, bpm: 110, ...m });
export function w6l1() {
  const b = lv({ id: 'w6l1', index: 15, name: 'Azoteas', hint: 'El viento te empuja en el aire: corrige un poco en contra antes de aterrizar.' });
  b.section('Azotea').m('00000*8 000..*4 ..... 000..*4 00000*2').curve({ yaw: 9 });
  b.section('Ráfaga').wind(60, 260, 3).m('00000*5 ..... .0000*5 ..... 00000*6');
  b.section('Tejados').curve({ yaw: -12, pitch: -5 }).m('11.00*5 11.22*3 ...2k*3 0..22 000..*4 .000.*2 00.11*5 ...11*3 00000*3');
  b.barrel(390, 1);
  b.section('Rótulos').m('00000*3 ###00 00000*5 00### 00000*4');
  b.rest('Respiro', 110, -1);
  b.section('Raíl magnético').curve({ yaw: 10, pitch: 5 }).m('00.mm*5 ...mm*3 ..... .mmm.*4 ..... mm...*5 mm.00*2 00000*3');
  b.leap(-20, 230, 68);
  b.atajo('islas', 9, { ds: 2, xs: [6, -6], gap: 70 });
  b.section('Viento cruzado').wind(20, 280, -3).m('00000*4 ..... .000.*5 ..... 00000*4 0000.*3 .000.*3');
  b.sprint(90, 10, 11, -3);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('000..*4 .000.*2 ..000*4 ..... 00000*14');
  b.flank(['billboard', 'antenna', 'water_tank', 'truss_bridge'], 18, 42, -10, 1.3); return b.build();
}
export function w6l2() {
  const b = lv({ id: 'w6l2', index: 16, name: 'Autopista rota', hint: 'Los puentes ceden detrás de ti. Turbo en las rectas, freno antes del túnel.' });
  b.section('Rampa').m('00000*9 00.00*4 ..... 00000*5').curve({ yaw: -11, pitch: 4 });
  b.atajo('cornisa', 11, { ds: 4, xs: [10, 10, 3, 3], w: 5, sol: 12, cae: 0.45 });
  b.section('Puente que cede').m('00000*2 xxxxx*3 .xxxx*3 ..xxx*3 .xxx.*3 ..... 00000*6', { delay: 0.7 });
  b.sprint(110, 12, 13, -4);
  b.section('Subterráneo').curve({ yaw: 12, pitch: -6 }).m('.fff.*2 .000.*3').tunnel(150).m('.000.*4 ..... 00000*5');
  b.loop(470, -1);
  b.rest('Respiro', 100, 0);
  b.atajo('afondo', 8, { ds: 150, xs: [6], len: 130, adel: 29 });
  b.section('Grúa de obra').m('00000*12').crane(-120, 0, { amp: 2, beats: 12, h: 5 }).m('..... .xxx.*4 ..... .xxx.*4 ..... 00000*5', { delay: 1.3 });
  // dos calzadas a distinta altura que se turnan: una se acaba cuando aparece la otra
  b.section('Doble nivel').curve({ yaw: -9, pitch: 0 }).m('11.00*6 11...*3 11.aa*4 ...aa*4 AA.00*5 AA...*4 00000*4', { dist: 190 });
  b.section('Peaje').m('0#0#0 00000*6 ##0## 00000*6 #000# 00000*3');
  b.leap(-22, 240, 70);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('00...*4 ii...*3 00...*2').gap(48, -2).m('00000*16');
  b.flank(['truss_bridge', 'street_lamp', 'billboard', 'container'], 20, 40, -8, 1.3); return b.build();
}
export function w6l3() {
  const b = lv({ id: 'w6l3', index: 17, name: 'La torre', hint: 'La torre se desploma y su fachada se vuelve pista. Sigue cayendo con ella.' });
  b.section('Helipuerto').m('00000*8 ..000*4 ..... ..000*4 00000*2').curve({ yaw: 8, pitch: -4 });
  b.section('Tramos que caen'); for (const d of [28, -28]) { b.put(18, 130, -1, 1, { trigger: { type: 'arrive', dist: 150, dur: 1.1, from: [d, 30] } }); b.gap(148); } b.gap(18).m('00000*6');
  b.atajo('trampolin', 12, { ds: 382, xs: [9], len: 96, w: 7 });
  b.section('Imanes').curve({ yaw: -10, pitch: -4 }).m('..... mmm..*5 ..... .mmm.*5 ..... ..mmm*5 ..... 00000*4 01110*5 0.2.0 0.k.0*3 00000*4');
  b.barrel(400, -1);
  b.rest('Respiro', 100, 1);
  b.atajo('cornisa', 11, { ds: 6, xs: [9, 9, 3, 3, 9], w: 4.4, sol: 11, cae: 0.43 });
  b.section('Fachada').curve({ yaw: 5, pitch: -26 }, 220).m('00000*8 ###00 00000*7 00### 00000*6').gap(20, -5).m('00000*6'); for (let i = 0; i < 3; i++) b.gap(18, -4).m(['.xxx.*4', 'xxx..*4', '.xxx.*4'][i]!); b.gap(20, -5).m('00000*8');
  b.leap(-26, 250, 72);
  b.section('Entre edificios').curve({ yaw: -12, pitch: 0 }).wind(0, 260, 3).m('000..*5 ..... .000.*3 ..000*4 ..... 00000*6');
  b.sprint(114, 13, 14, -4);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).barrel(380, 1).wide(230);
  b.flank(['tower_b', 'billboard', 'antenna', 'tower_c'], 14, 62, -60, 0.9); return b.build();
}
