// Muestra del Bosque blanco (mundo 14): la nieve se hunde y las huellas dicen por dónde. Fuera de la lista; se abre con ?nivel=47.
// Se cuenta así: «sigue el surco… hasta que el surco se cae». Cada fila son 20 m. Los puntos de un surco: [metros desde el cursor, carril de -2 a 2].
import { Kit } from './kit.ts';
export function nievePrueba() {
  const b = new Kit({ id: 'nieve', world: 13, index: 3, name: 'Bosque blanco (muestra)', hint: 'Sigue el surco: por él se corre más. Si se corta, salta donde se corta.', g: 38, bpm: 112, m2: true, canta: 13 });
  // 1. Un quitanieves abre camino delante, a salvo. El surco llega al borde y sigue al otro lado: aquí se salta
  b.section('Primera huella').curve({ yaw: 5, pitch: -4 }, 140).surco([[30, 0], [140, 0], [240, 1], [360, -1], [470, 0], [780, 0]], { quien: 'quitanieves', va: 46 }).m('00000*2 nnnnn*22 ..... .....').curve({ yaw: 0, pitch: 5 }, 200).m('nnnnn*13');
  // 2. El surco dice en qué carril está la isla siguiente
  b.section('Aquí se salta').control(-60).curve({ yaw: -5, pitch: 6 }, 260).surco([[-60, 0], [30, 1], [100, 1], [200, 1], [290, -1], [400, -1], [500, 0], [640, 0]], { quien: 'moto', va: 60, w: 4.5 });
  b.m('nnnnn*4 ..... ..... ..nnn*6 ..... nnn..*1 nnn..*5 ..... ..... .nnn.*5 nnnnn*4');
  // 3. Dos que se separan. El de la izquierda acaba en un agujero: por aquí se cayó. El bueno es el que sigue
  b.section('Uno se cayó').claro(420, 60).control(30).curve({ yaw: 4, pitch: -5 }, 200).surco([[0, 0], [90, 0], [200, -1.5], [300, -1.5]], { roto: true, quien: 'moto', va: 110 }).surco([[60, 0], [200, 1.5], [420, 1.5], [540, 0], [640, 0]]);
  b.m('nnnnn*15 ...nn*6 nnnnn*4').curve({ yaw: -8, pitch: 4 }, 200).surco([[-40, 0], [70, 1], [160, 1.5], [240, 1.5]], { roto: true }).surco([[-40, 0], [70, -1], [200, -2], [360, -1.5], [480, 0]]).m('nnnnn*12 nn...*4 ..... nnn..*3 nnnnn*4');
  // 4. El lago: de lado se patina, y las placas crujen y ceden por detrás
  b.section('El lago').control(20).curve({ yaw: 7, pitch: 0 }, 200).m('nnnnn*4 hhhhh*10 hhh..*4 .hhh.*3 ..hhh*4 ..... ..qqq*2 ..qqq*2 .qqq.*2 qqq..*2 ..... qqq..*2 .hhh.*3 hhhhh*4');
  // 5. Ladera peraltada: el surco del trineo va por lo alto y lleva más deprisa; por dentro, nieve honda
  b.section('La ladera').control(20).curve({ yaw: 15, pitch: -9, roll: 16 }, 200).surco([[0, 0], [160, -1.5], [620, -1.5], [720, 0], [860, 0]], { quien: 'trineo', va: 70, w: 6 }).m('nnnnn*18 nn.nn*4 nnnnn*4').curve({ yaw: -4, pitch: 7, roll: 0 }, 200).m('nnnnn*8 ..... ..... .nnn.*5 nnnnn*3');
  b.section('Respiro', true).control(20).m('nnnnn*2 nncnn nnnnn*5');
  // 6. Arriba, el surco; abajo, la honda: el que corre está donde cuesta
  b.section('Las dos alturas').curve({ yaw: 6, pitch: 5 }, 240).surco([[0, 0], [110, 1.5], [420, 1.5], [560, 0], [700, 0]], { w: 4.5 }).m('nnnnn*7 nnn.. nnnNN*5 nnn.. nnnNN*5 nn... .nnn.*4 ..... nnnnn*5');
  // 7. El momento: el trineo gigante parte el lago helado cuesta abajo y las placas se hunden detrás de ti, escalón a escalón
  b.section('Se parte').control(-40).claro(900, 0).curve({ yaw: -6, pitch: -12 }, 220).surco([[0, 0], [160, 0]], { quien: 'trineo', va: 85, w: 6 }).m('nnnnn*8').hielo(110, -1, 2, { cruje: true }).gap(26, -5).hielo(100, -2, 1, { cruje: true }).gap(28, -5).hielo(100, -1, 2, { cruje: true }).gap(30, -5).hielo(90, -2, 0, { cruje: true }).gap(30, -5).hielo(90, 0, 2, { cruje: true }).gap(30, -5).m('nnnnn*5');
  // 8. Lo más difícil: islas de dos carriles, un surco que miente y otro que no
  b.section('Hasta que se cae').control(-20).curve({ yaw: 0, pitch: 7 }, 360).surco([[-60, 0], [40, 1.5], [120, 1.5]], { roto: true, w: 4 }).surco([[-60, 0], [40, -1.5], [185, -1.5], [225, -1], [275, 1], [300, 1.5], [385, 1.5], [420, 1], [500, 0], [700, 0]], { w: 4.5 });
  b.m('nnnnn*4 nn.nn*2 nn... nn...*2 ..... .nnn.*4 ..... ...nn*3 ...nn ..... .nnn.*5 nnnnn*3');
  b.section('Meta', true).curve({ yaw: 0, pitch: 0 }, 140).surco([[-60, 0], [240, 0]]).m('nnnnn*14 00000*4');
  return b.build();
}
