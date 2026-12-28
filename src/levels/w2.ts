// Mundo 2: Astillero helado (g 38, 110 ppm). Escarcha que patina, pisos de chapa, grúas que cruzan y cascos por dentro.
import { Kit, type Meta } from './kit.ts';
const M = { world: 1, g: 38, bpm: 110 };
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint'>) => new Kit({ ...M, ...m });
const ICE = { surf: 'escarcha' as const };

export function w2l1() {
  const b = lv({ id: 'w2l1', index: 3, name: 'Escarcha', hint: 'En la escarcha la nave sigue derivando aunque sueltes la flecha: corrige antes.' });
  b.section('Dique').m('00000*8 000..*4 00000*2 ..000*4 00000*2').curve({ yaw: 8 });
  b.section('Primer hielo').m('eeeee*6 .eee.*4 ..... .eee.*4 .ece. 00000*3');
  // la chapa seca agarra, la helada no: el piso alto va seco y se cae sobre hielo
  b.section('Escalones').curve({ yaw: -10, pitch: -4 }).m('00000*3 01110*5 eeeee*4 11.00*5 11.d. 00000*3');
  b.rest('Respiro', 110, 1);
  b.section('Cuadernas').curve({ yaw: 12 }).m('000..*4 .000.*2 ..000*4 ..... ..000*4 .000.*2 000..*4 00000*2');
  b.section('Cubierta helada').m('eeeee*3 ee.11*5 ee.22 ee.2k*4 ee... eeeee*4 11.ee*5 ..... 00000*5');
  b.rest('Respiro', 90, 0);
  b.section('Puertas').curve({ yaw: -8, pitch: -6 }).m('00000*4 ###00 00000*5 00### 00000*5');
  // el caucho agarra donde el hielo no deja: frena, cruza corto y vuelve a acelerar
  b.atajo('cornisa', -12, { ds: -20, xs: [-11, -11, -5, -5, -11, -11], w: 5.6, sol: 12, cae: 0.45 });
  b.section('Peldaño de caucho').m('00000*3 ...00*2 ...ff*3 000..*5 00...*2 iii..*3 000..*2').gap(40, -2).m('00000*8');
  // pieza de firma: la grada, una rampa de losas de hielo que baja entre los cascos varados
  b.section('La grada').curve({ pitch: -16 }, 200).m('.000.*2'); for (let i = 0; i < 4; i++) b.gap(20, -3).m(['.eee.*4', '..eee*4', '.eee.*4', 'eee..*4'][i]!);
  b.gap(24, -6).m('00000*8');
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('.000.*2 ..... .000.*5 eeeee*8 ..... 00000*11');
  b.arch('hull_rib', 180 - b.s, 2); b.arch('hull_rib', 240 - b.s, 2); b.arch('hull_rib', 300 - b.s, 2);
  for (let i = 0; i < 4; i++) b.side('hull_wreck', -900 + i * 190, i % 2 ? 48 : -48, -18, 1.6, i * 40);
  b.flank(['scaffold', 'container', 'crane_tower', 'water_tank'], 16, 40, -10);
  return b.build();
}
export function w2l2() {
  const b = lv({ id: 'w2l2', index: 4, name: 'Grúas', hint: 'Las cargas de las grúas van a compás: pasa por el lado que dejan libre.' });
  b.section('Muelle').m('00000*8 .0000*3 ..000*3 00000*3').curve({ yaw: -9 });
  b.section('Primera grúa').m('00000*11').crane(-110, 0, { amp: 2, beats: 12, h: 5 }).m('.000.*2 ..... .000.*4');
  // con las cargas abajo, el piso alto es el atajo de quien rebota
  b.section('Turnos').m('00000*12').crane(-150, 0, { amp: 2, beats: 12, h: 5 }).crane(-60, 0, { amp: 2, beats: 12, h: 5, phase: 0.5 }).m('..... 00000*3');
  b.section('Contenedores').m('01100*4 02200 02k00*4 0..00 00000*3 00.11*5 ...11*3 00000*3');
  b.rest('Respiro', 100, -1);
  b.section('Cargas en alto').curve({ yaw: 11, pitch: -5 }).m('.000.*2 ..... .000.*4 ..... 00000*11').crane(-120, 0, { amp: 1.5, beats: 9, h: 3, y: 4.8 }).cell(-120, 0, 1);
  b.atajo('islas', -12, { ds: -12, xs: [-10, 2], w: 8, gap: 58 });
  b.section('Andamios').m('0000.*3 .000.*2 ..000*3 ..... .000.*3 000..*3 00...*2 ff...*3 ..000*5 00000*2');
  b.section('Hielo bajo la pluma').m('eeeee*12').crane(-120, 0, { amp: 2, beats: 14, h: 5 }).m('..... .eee.*4 ..... 00000*5');
  b.rest('Respiro', 100, 0);
  // pieza de firma: tres grúas en cascada mientras la pista cruza el dique seco
  b.section('El dique seco').curve({ yaw: -12, pitch: -8 });
  b.m('00000*17').crane(-250, 0, { amp: 2, beats: 8, h: 5 }).crane(-160, 0, { amp: 2, beats: 8, h: 5, phase: 0.33 }).crane(-70, 0, { amp: 2, beats: 8, h: 5, phase: 0.66 });
  b.gap(20, -2).m('.000.*4').gap(20, -2).m('00000*6');
  b.section('Pasarelas').m('11.00*4 11.22 11.2k*3 11...*2 ..000*4 00000*3');
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).m('.ii..*3 .00..*2').gap(44, -2).m('00000*7 ##000 00000*10');
  for (const ds of [-700, -610, -520]) b.side('crane_tower', ds, ds % 180 ? 34 : -34, -14, 1.8);
  b.flank(['crane_tower', 'container', 'scaffold', 'hull_wreck', 'antenna'], 20, 42, -12);
  return b.build();
}
export function w2l3() {
  const b = lv({ id: 'w2l3', index: 5, name: 'Cascos varados', hint: 'Dentro de un casco no hay sitio para saltar: entra recto y bajo.' });
  b.section('Rada').m('00000*8 00.00*3 ...00*3 00000*2').curve({ yaw: 10 });
  b.section('Primer casco').m('..... .000.*4').tunnel(90, 0).m('.000.*4 ..... 00000*5');
  b.section('Hielo y acero').m('eeeee*5 e.eee*3 ..eee*3 ..... .eee.*4 .000.*3').tunnel(110, 0).m('.000.*3 ..... 00000*5');
  b.rest('Respiro', 110, 1);
  b.section('Cargas').curve({ yaw: -12, pitch: -6 }).m('00000*11').crane(-110, 0, { amp: 2, beats: 10, h: 5 }).m('000..*4 ..... .000.*3 ..000*4 00000*2');
  b.atajo('catapulta', 6, { ds: 232 });
  b.section('Cubiertas').m('.111.*5 .222. .2k2.*3 .2.2.*1 00000*5 xx.00*4 xx...*2 .000.*3 ..... .000.*4');
  // primer aviso serio: aquí el gas a fondo no es opcional
  b.sprint(84, 9, 9);
  // pieza de firma: la ballena de hierro, un casco de 230 m en penumbra
  b.section('La ballena de hierro').curve({ yaw: 6, pitch: -3 }).m('.000.*6');
  const inicio = b.s; b.tunnel(230, 0); b.cell(-100, 0, 1, true); b.m('.000.*4 ..... 00000*5');
  b.rest('Respiro', 90, -1);
  b.section('Salida del dique').curve({ yaw: -8, pitch: -10 }).m('00000*4 00### 00000*5 ##000 00000*4').gap(20, -3).m('000..*4').gap(20, -3).m('.000.*4').gap(22, -4).m('..000*5');
  b.section('Final', true).curve({ yaw: 0, pitch: 0 }).m('.000.*3').tunnel(70, 0).m('.000.*3 00000*11');
  for (let i = 0; i < 7; i++) b.scene('hull_rib', inicio - b.s + i * 36, 0, -5, 1.8);
  b.arch('hull_rib', 200 - b.s, 2);
  b.flank(['hull_wreck', 'container', 'engine_bell', 'pipes', 'scaffold'], 18, 44, -12);
  return b.build();
}
