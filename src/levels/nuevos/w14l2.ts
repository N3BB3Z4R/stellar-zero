// Lago negro: en el hielo se empieza antes y se suelta antes; la nieve agarra. Se cuenta así: «algo se mueve debajo del hielo».
// El sitio: un lago helado de noche, bajo la aurora, con el bosque en la orilla. Debajo va un submarino de cuatrocientos metros: primero es una sombra, luego un golpe, luego silencio.
//  metro  sección              con los dedos                                            se ve                                             ancho · altura
//      0  La orilla            surco y dos saltos, en nieve                              abetos, hogueras, el lago abajo                   5 a 3 · baja al lago
//    500  Hielo negro          el primer patinazo: cambiar de lado y soltar a tiempo     la sombra con ojos de buey que te adelanta        5 a 3 · valle, a ras
//   1120  Se levanta           EL JUGUETE (1): placas de 20 m: caes estrecho y enfrente   placas que se alzan de canto                      2-3 · saltos de 3 m
//   1730  La grieta            leer la raya blanca: por donde pasa, falta suelo          un golpe, y la raja que corre delante             5 a 2 · llano y peralte
//   2390  La isla              surco en alto, peralte, nieve honda por dentro            cabañas y abetos en medio del lago                5 a 2 · sube 14 m, tumbado
//   2890  Las de cincuenta     EL JUGUETE (2): placas de 50 m y vuelo de un segundo      medio lago de pie                                 2-3 · saltos de 8 m
//   3540  Silencio             nada: el hielo se comba                                   lo que hay debajo sube, con las luces encendidas  5 · la joroba
//   3760  La panza             cambios cortos a ciegas, en el hielo que se raja        EL MOMENTO: te pasa por encima y cae delante      5 a 2 · llano
//   4280  La placa grande      EL JUGUETE (3): ochenta metros cuesta arriba y al aire    te lanza sobre su lomo                            5 · sube 26 m
//   4360  El lomo              torre por un lado, escotillas por el otro, y la proa      ojos de buey, agua negra                          4 · la proa sube 11 m
//   4810  El lago roto         placas que se balancean                                   témpanos y agua negra                             2-3 · a ras de agua
//   5450  Torpedos             línea de luz por debajo y, segundo y medio después, el agujero                                              5 a 2 · peralte
//   5970  Hogueras             EL JUGUETE (4): tres placas seguidas, derecha, izquierda y derecha                       el submarino rompe el hielo al lado; la orilla     2-3, luego 5
import { Kit } from '../kit.ts';
import type { Level, Trigger } from '../../sim/types.ts';
/** Lo que se abre delante: se decide a `dist` metros y cede al segundo y medio, a más de dos segundos de la nave. */
export const ABRE = { dist: 400, delay: 1.5 };
const abre: Trigger = { type: 'losa', dy: 0, dur: 0.1, ...ABRE };
/** Submarino: metros del lomo, de la torre y de la proa, contados desde su popa. */
export const SUB = { len: 430, alto: 8, torre: [292, 326] as const, proa: 70, sube: 11 };
export const ESCOTILLAS = [[205, -2, 0]] as const;

export default function w14l2(): Level {
  const b = new Kit({ id: 'w14l2', world: 13, index: 1, name: 'Lago negro', hint: 'En el hielo, empieza antes a cambiar de lado y suelta antes la flecha. La nieve agarra.', g: 38, bpm: 116, m2: true, canta: 13 });
  /** Placa rota que sube `up` m y lanza; la dibuja el decorado, que la levanta cuando te acercas. Avanza y deja la altura como estaba. */
  const placa = (len: number, a: number, c: number, up: number) => { b.put(0, len, a, c, { surf: 'hielo', up, th: 2 }).propio = true; b.s += len; };
  /** Trozo de hielo que cede delante de ti. No avanza. */
  const cede = (ds: number, len: number, a: number, c = a) => { b.put(ds, len, a, c, { surf: 'hielo', trigger: { ...abre } }); };

  b.section('La orilla').curve({ yaw: 4, pitch: -7 }, 90).surco([[30, 0], [150, 0], [190, -1.2], [270, -1.2], [340, 1], [430, 0], [520, 0]], { quien: 'moto', va: 150, w: 5 }).m('00000*2 nnnnn*5 ..... ..... nnn..*4').curve({ pitch: 5 }, 260).m('..... ..... ..nnn*2 ...nn*2 .nnn. nn...*2 .nnn. nnnnn*2');
  // a todo lo ancho, para notar el patinazo; luego hay que irse, soltar y caer en la nieve
  b.section('Hielo negro').control(-50).claro(620).curve({ yaw: -5, pitch: -3 }, 160).m('hhhhh ...hh*2 hhhhh*3 hh...*3 .nnn.*3').curve({ pitch: 7 }, 320).m('..hhh*2 ...hh*3 ..nnn*2 ..... hhh..*2 hh...*2 nn...*2 ..... .hhhc .hhh. nnnnn*2');
  b.section('Se levanta').control(-30).curve({ yaw: 3, pitch: -5 }, 120).m('hhhhh*2'); placa(20, -2, 0, 3); b.m('.....*2 ...nn*3 ...hh*2'); placa(20, 1, 2, 3);
  b.curve({ pitch: 7 }, 260).m('.....*2 nc... nn...*2 hh...'); placa(20, -2, -1, 3.4); b.gap(44).m('..hhh*2 ...hh*2'); placa(20, 1, 2, 3.4); b.gap(44).m('nnn..*2 nn...');
  // la placa lanza unos 95 m a fondo y 50 a 80: la caída va estrecha y al otro lado en todo ese trozo
  // la grieta cruza de lado a lado y se lleva lo que toca: donde cede no hay otro suelo debajo
  b.section('La grieta').control(-30).claro(500).curve({ yaw: 5, pitch: -4 }, 140).m('hhhhh*3 hh...*3 hhhhh*3 ...hh*3 hhhhh*3 hh...*3'); cede(-300, 60, 0, 2); cede(-180, 60, -2, 0); cede(-60, 60, 0, 2);
  b.curve({ yaw: 13, pitch: 5, roll: 13 }, 180).m('nnnnn*3 hhh..*3 hh...*3 .hhh. ...hh*3 nnnnn*2'); cede(-240, 60, 1, 2); cede(-180, 60, 0, 2); cede(-100, 60, -2, 0);
  b.section('La isla').control(-20).curve({ yaw: -14, pitch: 8, roll: -15 }, 160).surco([[0, 0], [120, 1.5], [330, 1.5], [440, 0], [520, 0]], { quien: 'trineo', va: 170, w: 5.5 }).m('nnnnn*6 nn.nn*3 ..... .....').curve({ yaw: -4, pitch: -11, roll: 0 }, 170).m('..nnn*3 ..... cnn.. nnn..*2 .....*2 ..nnn*3 nnnnn*2');
  b.section('Las de cincuenta').control(-40).claro(650).curve({ yaw: 0, pitch: -2 }, 120).m('hhhhh*2'); placa(50, -2, 0, 8); b.curve({ pitch: 6 }, 260).m('.....*3 ...nn*3 ...hh*2'); placa(50, 1, 2, 8); b.m('.....*3 nn...*3 hh...*2'); placa(50, -2, -1, 9); b.m('.....*3 ...nn*3 ..nnn');
  b.section('Silencio', true).claro(900).curve({ yaw: 0, pitch: 0 }, 60).m('nnnnn*2 nnn..*2').curve({ pitch: 2 }, 70).m('hh...*2 .hch. .hhh.').curve({ pitch: 0 }, 60).m('..hhc ..hhh*2');
  // el submarino salta por encima: dentro, un hueco y un cambio de lado, siempre a la vista; fuera, el golpe levanta el hielo
  b.section('La panza').m('hhhh.*2 .hh..*3 .....*2 ..hh.*3 ...hh*2 hhhhh*2 hh...*2').control(0).m('hhhhh*2 ..hhh*3 hhh..*2 hhhhh*3');
  b.section('La placa grande').claro(620); placa(80, -2, 2, 26);
  b.section('El lomo').gap(20, SUB.alto); const pop = b.s, lomo = (ds: number, len: number, a: number, c: number, up = 0) => { b.put(ds, len, a, c, { up, th: 6 }).propio = true; };
  lomo(0, 340, -2, 2); b.put(SUB.torre[0], SUB.torre[1] - SUB.torre[0], -0.5, 1.5, { y: b.y + 17, th: 17, role: 'wall' }).propio = true;
  lomo(340, 20, -2, 2); for (const [ds, a, c] of ESCOTILLAS) b.put(ds, 7, a, c, { y: b.y + 2.4, th: 2.4, role: 'wall' }).propio = true; b.s = pop + 360; lomo(0, 70, -1, 1, SUB.sube); b.cell(-100, 2); b.cell(64, 0, 12);
  b.s = pop + SUB.len; b.y -= SUB.alto;
  // el lago ya roto: todo flota
  b.section('El lago roto').curve({ yaw: 4, pitch: -4 }, 200).gap(80).m('nncnn nnnnn*2 ...nn nnnnn*2 nn...*2').control(-50); const flota = (len: number, a: number, c: number, fase: number) => { b.put(0, len, a, c, { surf: 'hielo', motion: { axis: 'y', amp: 0.45, beats: 8, phase: fase, shape: 'sine' } }); b.s += len; };
  b.curve({ pitch: 7 }, 320); b.put(0, 50, -2, 0, { surf: 'hielo' }); b.s += 50; b.gap(20); flota(60, 0, 2, 0.4); b.gap(22); b.put(0, 50, -2, 0, { surf: 'hielo' }); b.s += 50; b.gap(22); b.put(0, 72, 0, 1, { surf: 'hielo' }); b.s += 72; b.cell(-30, 0); b.gap(24).m('nnc..*1 nnn.. nnnnn*2');
  b.section('Torpedos').control(-20).curve({ yaw: -15, pitch: -5, roll: -14 }, 180).m('...hh*2 hhhhh hh.hh*3 hhhhh hhh..*3 hhhhh*2 ..hhh*2 .hhhh'); cede(-240, 60, 0); cede(-160, 60, 1, 2); cede(-60, 40, -2, -1);
  b.curve({ yaw: 0, pitch: 7, roll: 0 }, 220).m('nnnnn*2 hh...*2 .hhh.*2 ...hh*3 nnnnn*2'); cede(-180, 40, 0, 2); cede(-100, 60, -2, 0);
  // el submarino vuelve a por ti: tres placas de lado a lado hasta la orilla
  b.section('Hogueras').control(-20).claro(640).curve({ yaw: 5, pitch: -6 }, 160).m('nnnnn ..hhh*2'); placa(50, 1, 2, 8); b.curve({ pitch: 7 }, 260).m('.....*3 nnn..*3 hhh..*2'); placa(50, -2, -1, 8); b.m('.....*3 ...nn*3 ...hh*2'); placa(50, 1, 2, 9); b.gap(64).m('nnnnn*2');
  b.section('Meta', true).curve({ yaw: 0, pitch: 0 }, 120).surco([[-30, 0], [200, 0]]).m('nnnnn*8 00000*4');
  // tres golpes sueltos, en nieve y a lo ancho; nunca sobre las placas, el silencio ni el lomo
  b.oleada(-b.s, [{ k: 'taladro', s: 2430, carril: -1 }, { k: 'barrera', s: 5026, libre: -2 }, { k: 'embestida', s: 5652, lado: -1, len: 30 }]);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
