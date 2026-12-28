// Mundo 4: Cinturón de asteroides (g 24, 93 ppm). Saltos larguísimos, rocas que llegan volando y pisos altos.
import { Kit, type Meta } from './kit.ts';
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint'>) => new Kit({ world: 3, g: 24, bpm: 93, ...m });
const ROCK = { th: 4 };
export function w4l1() {
  const b = lv({ id: 'w4l1', index: 9, name: 'Deriva', hint: 'Poca gravedad: cada salto dura más. Toca el freno en el aire si te pasas.' });
  b.section('Embarcadero').m('00000*7 .000.*3 ..... 00000*5').curve({ yaw: 9, pitch: 6 });
  b.section('Rocas sueltas').m('..... .00..*4 ..... ..00.*4 ..... .000.*4 ..... 00000*4');
  b.section('Paso').m('00000*3 00### 00000*4 ###00 00000*4');
  b.rest('Respiro', 140, 1);
  b.section('Subida').curve({ yaw: -12, pitch: 12 }).m('..... .111.*4 ..... .222.*4 .2k2. ..... .111.*4 ..... 00000*5');
  b.leap(-18, 300, 50);
  b.section('Las que llegan').m('00000*2 00.aa*3 ...aa*3 .0000*2 aa.00*3 aa...*3 000..*2 00000*3', { dist: 230 });
  b.atajo('trampolin', -7, { ds: 172, xs: [-2], len: 140, w: 8 });
  b.section('Roca errante').m('00000*8').crane(-120, 0, { amp: 2, beats: 8, h: 6 }).m('..... 000..*3 .000.*2 ..000*3 00000*2');
  b.sprint(86, 6, 8, -3);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('..... .000.*3 ..... 00000*10');
  b.flank(['asteroid_a', 'asteroid_b', 'mining_rig', 'dish'], 14, 60, -6, 1.2); return b.build();
}
export function w4l2() {
  const b = lv({ id: 'w4l2', index: 10, name: 'La veta', hint: 'Algunas rocas llegan volando. Confía: siempre encajan a tiempo.' });
  b.section('Veta').m('00000*7 000..*3 ..... .000.*4 00000*2').curve({ yaw: -8, pitch: -6 });
  b.section('Rocas que llegan'); for (const d of [30, -30]) { b.put(24, 170, -1, 1, { ...ROCK, trigger: { type: 'arrive', dist: 170, dur: 1.2, from: [d, 24] } }); b.gap(194); } b.gap(24).m('00000*5');
  b.loop(560, -1);
  b.atajo('catapulta', -7, { ds: 242, xs: [-5] });
  b.section('Vagonetas').curve({ yaw: 10, pitch: 5 }).gap(26).pad(0, 150, { w: 11, motion: { axis: 'y', amp: 1.2, beats: 8, phase: 0, shape: 'sine' } }).gap(26).m('00000*5 11.00*4 11.02 11.0k*3 11.00 00000*4');
  b.rest('Respiro', 130, -1);
  b.section('Criba').m('00000*8').crane(-170, 0, { amp: 2, beats: 8, h: 6 }).crane(-60, 0, { amp: 2, beats: 8, h: 6, phase: 0.5 }).m('00000*2 00...*2 ff...*2 ..000*5 00000*2');
  b.leap(-24, 320, 56);
  b.sprint(90, 7, 9, -4);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('00000*2 ##000 00000*4 000## 00000*9');
  b.flank(['asteroid_c', 'asteroid_d', 'pipes', 'dish'], 14, 58, -4, 1.4); return b.build();
}
export function w4l3() {
  const b = lv({ id: 'w4l3', index: 11, name: 'El corazón hueco', hint: 'La pista se enrosca dentro del asteroide. Tu abajo no cambia: sigue la línea.' });
  b.section('Órbita').m('00000*7 ..... .000.*4 ..... ..000*4 00000*3').curve({ yaw: 11, pitch: -8 });
  b.barrel(460, -1);
  b.atajo('islas', 9, { ds: 6, xs: [9, 0], len: [90, 60] });
  b.section('La que se parte').m('00000*3 xxxxx*2 .xxxx*2 ..xxx*2 .xxx.*2 ..... 00000*6');
  b.section('Túnel de mina').curve({ yaw: -13, pitch: 0 }).m('.000.*3').tunnel(130).m('.000.*3 ..... 00000*5');
  b.section('Terrazas').m('00.11*4 00.22 ...2k*3 ...22 00000*4 xx.aa*3 ...aa*3 .0000*3', { dist: 230, delay: 0.8 });
  b.rest('Respiro', 130, 0);
  b.barrel(420, 1);
  b.section('Esquive').m('00000*2 ###00 00000*4 00### 00000*4 ##0## 00000*4');
  b.leap(-20, 320, 56);
  // el primer turbo obligado: se ve venir con mucho margen
  b.sprint(110, 9, 10, -4);
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('00000*10');
  b.flank(['asteroid_a', 'asteroid_c', 'mining_rig', 'asteroid_d'], 16, 56, -4, 1.6); return b.build();
}
