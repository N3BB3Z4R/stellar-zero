// El corazón hueco (mundo 4, tercero). Se cuenta así: «corres por dentro de un planetoide con un bosque hasta el techo, el camino da la vuelta contigo y la corteza se abre».
// Sitio: una esfera hueca de más de un kilómetro de radio, con un sol pequeño en el centro (src/decorado/w4l3.ts). La pista la rodea por dentro. El juguete es la vuelta: el suelo gira y las islas cambian de lado.
//  metro  sección              dedos                                              se ve                                             ancho · altura
//      0  El claro             toque, y toque con flecha                          el bosque que sube por las paredes, el sol        5 carriles · llano
//    400  La primera vuelta    cambiar de lado saltando mientras todo gira        el techo de árboles pasa por debajo               3 · una vuelta en 475 m
//    950  Las copas            caer 6 m a una rama que se hunde y te lanza        a ras de las copas                                5 · baja 7 m
//   1375  Las capas            peralte a la derecha; por dentro, corto y con hueco la corteza por dentro, anillo tras anillo de luz   5 a 2 · baja
//   2125  La raíz              dos vueltas seguidas con pisos                     una raíz gigante enroscada en la pista            3 y 2 · dos vueltas en 900 m
//   3200  El río que sube      buscar el hilo seco cuesta arriba                  el agua trepa por la pared hacia el sol           1 de 5 · sube
//   3725  Silencio             nada: mirar                                        la corteza se agrieta entera, delante             5 · llano
//   3850  La gran vuelta       lo aprendido, por dentro de la corteza             un túnel de bosque que una ola arranca (m 4460)   3 y 2 · una vuelta en 800 m
//   4750  Fuera                rampa y vuelo; respiro                             la pista cuelga sola y el planeta llena el cielo  3 · cae 45 m
//   5325  Tragalunas           duelo, hasta el m 8730                             trozos de corteza con bosque, a la deriva
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';

/** Gravedad 30: la del mundo es 24, pero con tan poca un toque ya cruza cuatro filas y no hay nada que medir. Fila de 25 m. */
const mapa: (() => Level) | null = () => {
  const b = new Kit({ id: 'w4l3', world: 3, index: 11, name: 'El corazón hueco', hint: 'En la vuelta, no mires el cielo: mira de qué lado sigue el suelo.', g: 30, bpm: 93, m2: true });
  /** El juguete: la pista gira `n` vueltas en lo que mida la rejilla. Antes, 75 m para enderezarla. */
  const vuelta = (n: number, dir: 1 | -1, rows: string) => {
    b.curve({ yaw: 0, pitch: 0, roll: 0 }, 75).m('00000*3'); const l = b.keys[b.keys.length - 1]!, s0 = b.s; b.keys.push({ ...l, s: s0 });
    b.m(rows); b.r0 += 360 * n * dir; b.keys.push({ ...l, s: b.s, roll: b.r0 }); b.m('00000*2'); return s0;
  };

  b.section('El claro').curve({ yaw: 6, pitch: -5 }, 60).curve({ pitch: 5 }, 460)
    .m('00000*6 ..... 0000.*2 ..... ..000*2 ..c00 ..... 00000*2').control(-30);
  // una fila de hueco y la isla siguiente al otro lado: la columna del medio queda libre
  b.section('La primera vuelta'); vuelta(1, 1, '000..*3 ..... ...00*4 ..... 00...*4 ..... ..000*2 ..c00');
  // se cae de un balcón a una rama que se hunde y te lanza por encima del bosque
  b.section('Las copas').curve({ yaw: 9, pitch: -8 }, 90).curve({ pitch: 7 }, 480).control(-20); b.s += 25; b.y -= 6; b.rama(250, { a: -2, b: 2 }); b.y -= 1.2; b.m('0000c 0000. ..... 00000*3', { row: 25 });
  // a la derecha: empuja a la izquierda, que es lo ancho; por dentro, el carril suelto. Las losas de fuera, una vez, se van
  b.section('Las capas').control(-20).curve({ yaw: 20, pitch: -8, roll: 9 }, 130)
    .m('00000*2 000.0*6 000.c ..... 0000.*3 ..... 000.0*3 xx0.c xx00. ..... 00.00*3 ..... ..000*2 00000').curve({ yaw: 6, pitch: 0, roll: 0 }, 140).m('00000*3').control(-20);
  b.section('La raíz'); vuelta(2, -1, '00...*3 ..... ...00*3 ..... ..... .000.*2 .0.11*2 .0.1d ..... 00...*3 ..... .000.*3 ..... ..... ..000*2 ..00c ..... 00...*3 ..... ..... ..000*2 ..... 00...*2');
  // el agua frena, pero sostiene: es la línea segura, así que ahí no pega ninguna oleada
  b.section('El río que sube').control(-20).claro(560).curve({ yaw: 9, pitch: 11 }, 130)
    .m('00000*3 fff0f*3 fffcf ..... f0fff*3 fcfff ..... 0.fff*2 c.fff ..... ff000*2 00000*2');
  b.section('Silencio', true).curve({ yaw: 3, pitch: -3 }, 170).m('00000*5').control(-30);
  b.section('La gran vuelta'); vuelta(1, 1, '00...*3 ..... ..000*3 ..... ..... 000..*3 ..... ..00.*2 ..... ..... x00..*3 ..... ..000*2 ..c00 ..... ..... .000.*3 ..... 00000');
  b.section('Fuera', true).curve({ pitch: 9 }, 150).m('00000 .000.*2 .0i0.*2').floor(50, 0, 0, { w: 12, up: 6 }); b.cell(-25, 0, 2);
  b.y -= 45; b.curve({ pitch: -8 }, 180); b.s += 100; b.m('.000.*4 .0000*3').curve({ pitch: 0 }, 120).m('00000*5');
  // duelo, 1. Núcleos: valle entre trozos de corteza, con losas que ceden y un peralte
  b.section('Tragalunas').duelo({ jefe: 3, trono: { s: 240, y: 45 } }).nucleo(170, 0)
    .gesto(400, { k: 'zarpazo' }).nucleo(402, 0, { h: 3.6 })
    .gesto(790, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(720, 0)
    .gesto(1190, { k: 'pisoton' }).nucleo(1212, 0, { tras: true });
  b.curve({ yaw: 0, pitch: -7 }, 150).m('00000*7').curve({ pitch: 6 }, 260).m('.000.*2 ..... ..... 0000.*3 00000*6 ccccc').curve({ yaw: -9, roll: -14 }, 180).m('.000.*3 ..... .0000*3 00000*9 ..... ..... 00000').curve({ yaw: 0, roll: 0, pitch: 0 }, 160).m('00000*11');
  // 2. El mapa contra él: la luna se le cae encima, dos veces; la primera por arriba
  b.section('La luna encima').fase().tira(420, 1.5, { piso: 2 }).gesto(560, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(660, -2)
    .gesto(890, { k: 'zarpazo', alta: true }).tira(1100, -2).nucleo(1165, 1);
  b.curve({ pitch: -6 }, 140).m('00000*6 ccccc').curve({ pitch: 0 }, 240).m('00000*3 000.. 00022*2 ...22 00022*5 ..... 00000'); b.hoja(-303, 1.5);
  // la vuelta del mapa, ahora con él delante: la luna que tira pasa de estar encima a estar debajo, y se sale a tiempo de verla caer
  { const l = b.keys[b.keys.length - 1]!, s0 = b.s + 25; b.keys.push({ ...l, s: s0 }); b.m('00000*2 000..*5 ..... ...00*2 .0000 ..... .000.*4 .ccc. .000. .....'); b.r0 += 360; b.keys.push({ ...l, s: s0 + 500, roll: b.r0 }); }
  b.curve({ yaw: 9 }, 180).m('..00. 0.00.*4 ..... ..00. ..... 000..*2 00000*4');
  // 3. Se corre por encima de él
  b.section('Remate').fase().m('00000*2 ccccc 00000'); b.wall(130, 7, -2, 0, 5, { role: 'rock' }); b.remate({ normal: (q) => { q.m('00000*4 ..... .000.*5 ..... 00000*4').floor(45, 0, 0, { w: 30 }); } });
  b.section('Meta', true).m('00000*2 ccccc').control(-60).m('00000*2 .000.*3 00000*3');
  return b.build();
};
export default mapa;
