// Primera huella (w14l1). Se cuenta así: «sigue el surco… hasta que el surco se cae». Amanecer entre los troncos. Cada fila son 20 m.
//    0 Tras la quitanieves · cinco carriles · primer trampolín, 40 m en llano: ella salta delante y tú detrás
//  660 El carril de la isla · dos carriles, en un valle · el surco salta y dice en qué lado está lo siguiente
// 1300 El arroyo · hielo con un hueco y segundo trampolín, por encima del agua, a otra altura
// 1864 Uno miente · dos surcos: el viejo de la izquierda acaba en un agujero, el de la máquina sigue; doscientos metros después, otra vez y al otro lado
// 2304 Por el borde · un carril de surco pegado al vacío, con celda, o la honda por dentro
// 2704 El río · la quitanieves se hunde y se acaba el surco; placas de hielo que ceden por detrás
// 3340 La ladera · peralte cuesta arriba; el surco del trineo, por lo alto; la cornisa se cae detrás
// 3820 Arriba · dos segundos quietos, con el valle entero delante
// 3980 La cascada · tercer trampolín y ciento treinta metros de bajada que se raja; abajo, dos escalones
// 4660 El paso de los renos · la manada cruza por los huecos: se salta por encima de ella
// 5060 Troncos · uno bajo que se salta, otro alto que se rodea sobre hielo
// 5440 El último surco · cambia de lado en cada salto
import type { Level } from '../../sim/types.ts';
import { caida, Kit } from '../kit.ts';
function mapa(): Level {
  const b = new Kit({ id: 'w14l1', world: 13, index: 0, name: 'Primera huella', hint: 'Sigue el surco: por él se corre más. Donde se corta, se salta.', g: 38, bpm: 116, m2: true, canta: 13 });
  // el surco de la quitanieves es uno solo, de la salida al río: se apunta en metros del mapa
  const Q: [number, number][] = [], va = (...p: [number, number][]) => { for (const [d, k] of p) Q.push([b.s + d, k]); };
  const trampolin = (sube: number, hueco: number, baja: number) => b.nieve(40, -2, 2, { up: sube }).gap(hueco, baja);

  // sin bandas donde el surco dice a qué lado se salta: solo entre un corte y otro
  b.claro(350).claro(300, 760).section('Tras la quitanieves').curve({ yaw: 5, pitch: -3 }, 140); va([20, 0], [100, 0], [150, 1], [190, 1], [230, 0], [420, 0], [500, 1], [560, 1], [650, 0]);
  b.m('00000*2 nnnnn*6 ...nn*2 nnnnn'); tronco(b, -76, -2, 2, 1.7); trampolin(2.4, 60, -3).m('nnnnn*5 ..nnn*5 .....*2 ..nnn*2 nnnnn*3');

  b.section('El carril de la isla').control(-30).curve({ yaw: -5, pitch: -8 }, 180); va([90, -0.5], [170, -0.5], [240, 1.3], [310, 1.3], [380, -0.5], [440, -0.5], [530, 1.4], [600, 1.4]);
  b.m('nnnnn*3 ..... .....').curve({ yaw: 5, pitch: 7 }, 320).m('.nn..*4 .....*2 ...nn*2 ...nd ...nn').gap(32).nieve(28, -2, 1).m('nnn..*4 .....*2 nnnnn*2 n..nn*4 nnnnn*2');

  b.section('El arroyo').control(-20).curve({ yaw: 0, pitch: 4 }, 160); va([40, 0], [180, 1], [250, 1], [320, 0], [470, 0]);
  b.m('nnnnn*4 hhhhh*2 ..... hhh..*5 nnnnn*4').curve({ yaw: 7, pitch: -6 }, 130); tronco(b, -268, -2, 0, 5); tronco(b, -46, 1, 2, 5); b.nieve(44, -2, 2, { up: 5 }).gap(60, -8).m('nnn..*4 ..... ..nnn*2');

  b.section('Uno miente').control(-20).claro(420).surco([[-60, 0], [40, -1.5], [138, -1.5]], { roto: true, w: 4.5 }).surco([[232, 0.9], [285, 1.5], [338, 1.5]], { roto: true, w: 4.5 }); va([-40, 0], [40, 1.5], [215, 1.5], [285, -1.5], [405, -1.5], [440, 0]);
  b.m('nnnnn*2 nn.nn*5 ...nn*2').gap(30).nieve(30, 0, 2).m('nnnnn*2 nn.nn*3 nn... .....*2 nnnnn*2');

  b.section('Por el borde').curve({ yaw: -9, pitch: 5, roll: -8 }, 200).surco([[-20, 0], [120, -2], [300, -2], [400, 0]], { w: 4.5 }); va([40, 0.6], [90, 1.5], [280, 1.5], [390, 0], [450, 0]);
  b.m('nnnnn n.nnn*5 n..nn*2 c..nn n..nn .....*2 nn.nn*4').curve({ yaw: 5, pitch: 0, roll: 0 }, 140).m('nnnnn*4');

  b.section('El río').control(-30).claro(700);
  b.m('hhhhh*3 hh.hh*4 ..... qqq..*4 ..... ..qqq*4 ..... .qq..*3 .....*2 ...qq*3 .....*2 hhhhh*2');
  Q.push([b.s - 560, 0], [b.s - 520, 0]);

  b.section('La ladera').control(-10).curve({ yaw: 14, pitch: 9, roll: 16 }, 200).surco([[0, 0], [110, -1.5], [255, -1.5], [285, 1.2], [336, 1.2], [364, -1.5], [420, -1.5], [480, 0], [620, 0]], { quien: 'trineo', va: 180, w: 6 });
  b.m('nnnnn*4 nn..n*4 .....*2').nieve(60, -2, 0, { trigger: caida(1) }).m('.....').nieve(60, 0, 2, { trigger: caida(1) }).m('.....').nieve(60, -2, -1, { trigger: caida(1) }).m('nnnnn*3');

  b.section('Arriba', true).control(-20).claro(900, -100).curve({ yaw: 0, pitch: 0, roll: 0 }, 130).m('nnnnn*2 nncnn nnnnn*5');

  b.section('La cascada').surco([[-160, 0], [40, 0]], { w: 6 }); b.nieve(40, -2, 2, { up: 3 }).curve({ pitch: -22 }, 160).gap(60, -3);
  for (const [a, z] of [[-2, 2], [-2, 1], [-1, 2], [-2, 0], [0, 2]] as const) b.hielo(60, a, z, { cruje: true });
  b.curve({ yaw: 0, pitch: -1 }, 170).m('..... qqq..*4 ..... ..qqq*4 ..... hhhhh*3');

  b.section('El paso de los renos').control(-10).claro(420).curve({ yaw: 6, pitch: -4 }, 160).surco([[0, 0], [90, 0], [190, -1], [240, -1], [320, 1], [400, 1]], { w: 4.5 });
  b.m('nnnnn*6 ..... ..... nnn..*2 .nn..*3 ..... ..... ..nnn*2 ...nn*3');

  b.section('Troncos').control(-20).curve({ yaw: -8, pitch: 4 }, 180).surco([[-20, 1], [80, 0], [160, 0]], { w: 4.5 });
  b.m('nnnnn*3 nncnn nnnnn*4 hhhhh*7 nnnnn*4'); tronco(b, -340, -2, 2, 2.2); tronco(b, -226, 1, 2, 5); tronco(b, -140, -2, 0, 5);

  b.section('El último surco').control(-30).claro(480, -60).curve({ yaw: 5, pitch: 3 }, 160).surco([[-60, 1], [15, -1.5], [48, -1.5], [112, 0.5], [148, 0.5], [212, -1.5], [248, -1.5], [312, 0.5], [348, 0.5], [420, 0], [560, 0]], { w: 4.5, quien: 'moto', va: 170 });
  b.m('nn...*3 .....*2 ..nn.*3 .....*2').curve({ yaw: 0, pitch: 5 }, 220).m('nn... ndn.. nnn.. .....*2 .nnn. .nn.. ..nn. .....*2');
  b.section('Meta', true).m('nnnnn*7 00000*4');

  const L = b.s; b.surco(Q.sort((p, q) => p[0] - q[0]).map(([s, k]) => [s - L, k]), { roto: true, quien: 'quitanieves', va: 85 });
  // tres oleadas: al salir del surco que miente hacia el borde, al entrar en la ladera, y en el paso de los renos
  b.oleada(-L, [{ k: 'taladro', s: 2105, carril: 1 }, { k: 'embestida', s: 2345, lado: 1 }, { k: 'barrera', s: 2655, libre: -2 }, { k: 'taladro', s: 3304, carril: 0 }, { k: 'embestida', s: 3403, lado: 1 }, { k: 'embestida', s: 4683, lado: -1 }, { k: 'taladro', s: 4820, carril: -1, len: 40 }]);
  return b.build();
}
/** Tronco atravesado de carril a carril: lo dibuja el decorado, que lo hace caer. */
function tronco(b: Kit, ds: number, a: number, z: number, h: number) { b.put(ds, 4, a, z, { y: b.y + h, th: h, role: 'wall' }).propio = true; }
export default mapa;
