// Mareas (w7l2). Se cuenta así: «la música te quita el peso y te lo devuelve». Guion, en tools/ref/plan/TRAZADOS.md; la regla, en src/sim/gravedad.ts.
//   metro  nombre              qué se hace con los dedos                                         qué se ve                                               ancho · altura
//      0   Orilla              dos saltos de siempre y, en el 220, el primer vuelo en pluma      el bosque de monolitos; dos columnas de agua que sube   5 a 3 carriles
//    460   Pluma               pesa la mitad: vuelos de dos segundos que se dirigen en el aire   la primera línea; las motas y el agua, hacia arriba     islas de 3 · sube 8 m
//   1120   Plomo               pesa el doble: saltos cortos y seguidos sobre losas que ceden     el agua se desploma, las losas se van detrás            2-3 carriles · baja 5 m
//   1700   El yunque           el juguete: caer con peso, rebotar y salir volando en pluma       vuelo sobre el mar; un piso alto para quien va a compás de 5 carriles a nada
//   2160   Vuelta al coloso    peralte a la derecha; por dentro, un carril suelto con celda      se rodea un monolito de cinco torres                    3+1 carriles tumbados
//   2800   El pozo             baja en espiral con plomo; abajo, el yunque; se sube en pluma     galería dentro del monolito, el agua entre las losas    3 y 2 carriles · −100 y +15 m
//   4080   Silencio            nada: mirar                                                       al fondo, las tres columnas                             5 carriles
//   4320   Dos compases        ocho pulsos sin peso: se elige columna y se cae a plomo           el mar sube y se cierra encima                          el vacío, y tres carriles sueltos
//   5060   Contrapeso          una losa que se salta, otra de lado y otra que baja; yunque          los escombros caen al mar                               3 carriles · baja 25 m
//   5975   Bajamar             a plomo por un peralte; lo más difícil; vuelos en diagonal         el sol entre las torres                                 2 carriles
// La línea rápida: rebotar a compás en cada yunque y volar por encima de lo que la segura va saltando.
import { Kit } from '../kit.ts';
import type { Tramo } from '../../sim/gravedad.ts';
/** Los tres pesos. Salto entero a 80 / 110: normal 75 / 103 m; pluma, 160 / 220 y 7,5 m de alto; plomo, 46 / 63 y 2,2 m. */
export const NORMAL = 32, PLUMA = 15, PLOMO = 52;
/** Los dos compases: ocho pulsos. */
export const COMPASES = 8;

const mapa = () => {
  const b = new Kit({ world: 6, g: NORMAL, bpm: 123, m2: true, id: 'w7l2', index: 19, name: 'Mareas', hint: 'Agua que sube: pesas la mitad, salta lejos. Agua que cae: pesas el doble, salta corto.' }), Z: Tramo[] = [];
  const m = (r: string, o = {}) => b.m(r, { row: 20, ...o }), pesa = (g: number, ds = 0) => Z.push({ s: b.s + ds, g });

  b.section('Orilla').curve({ yaw: 5, pitch: -7 }, 60).curve({ pitch: 7 }, 360);
  m('00000*4 ..... 000..*3 ..... 00000*2'); pesa(PLUMA); m('00000*3 .....*3 00000*6'); // de isla ancha a isla ancha, sin nada más que mirar: aquí se aprende lo que dice el agua

  // en pluma, la pista casi recta de perfil: un valle a fondo devuelve el peso
  b.section('Pluma').curve({ yaw: -6, pitch: 5 }, 260);
  m('00000*3 .....*4 ..000*7 .....*3'); b.y += 4; m('000..*5 ..c.. ..... ..... .....'); b.y += 4; m('..000*3'); b.curve({ pitch: 1, yaw: 8 }, 200); m('..000 00000*3'); b.control(-110);

  // las cuestas empiezan antes que la sección: lo peligroso, siempre pasada la cresta
  b.section('Plomo'); pesa(PLOMO, -20); m('00000*5 000.. ..... ..000*3 .....');
  b.y -= 5; b.curve({ pitch: 4 }, 200); m('.0000*3 xx.xx*2 xx.00 ..... 00.xx*2 00.00 ..... .000.*2 0c... ..... ..000*2 00000', { delay: 0.7 });

  // el juguete: caer con peso y que el rebote te pille ya en pluma. A compás se llega al piso alto
  b.section('El yunque').curve({ pitch: 0, yaw: 0 }, 160); m('00000*3'); b.control(-50); b.y -= 6; m('..... 00000*6'); pesa(PLUMA, -60);
  m('.....*4 000..*2 00.33*6 00.00'); b.cell(-50, 1.5, 9.2, true);

  b.section('Vuelta al coloso').curve({ yaw: 20, pitch: 3, roll: 18 }, 160); pesa(NORMAL); const sV = b.s;
  m('00000*3 000.0*4 000.c ..... 00.00*4 ..... 00..0'); pesa(PLOMO); m('000.0 00000 ..... 00.c0*2 ..... ..000*3');
  b.curve({ yaw: 0, roll: 0, pitch: -6 }, 140); m('00000*8'); b.control(-120);

  b.section('El pozo').curve({ yaw: -24, pitch: -9, roll: -16 }, 220); const sP = b.s; m('00000*6 ..... 000..*3 ..... ..000*3 ..... 0.000*4 ..... 000.0*3 ..... ..00.*2');
  b.curve({ yaw: -8, pitch: 8, roll: 0 }, 200); m('00000*7'); b.control(-50); b.y -= 7; m('..... 00000*6'); pesa(PLUMA, -60);
  m('.....*3'); b.y += 4; m('000..*3 000.3*8 .....*4'); b.cell(-160, 2, 9.2, true); b.y += 4; m('..000*4 00000*2'); b.control(-60);

  b.section('Silencio', true).curve({ pitch: 0, yaw: 0 }, 140); pesa(NORMAL); m('00000*12');

  // de 80 a 110 se cae entre 370 y 565 m después de la línea: tres columnas para elegir flotando
  b.section('Dos compases'); const sF = b.s; Z.push({ s: b.s, g: PLOMO, flota: COMPASES, y: b.y + 15 });
  m('00000*4'); b.gap(140); m('r.0.0*7 r.c.i r.0.i*10'); b.curve({ pitch: -2, yaw: 8 }, 170); m('00.00*3 00000*5');

  // losas que se hunden con el peso: cada una te deja un piso más abajo
  b.section('Contrapeso');
  // la primera se salta, a la segunda se pasa de lado (van a la par 45 m) y la tercera cruza toda la calle: nunca dos veces lo mismo
  const losa = (len: number, a: number, c: number) => b.put(0, len, a, c, { trigger: { type: 'losa', dist: 1, dur: 1.4, dy: 5, delay: 3.4 } });
  losa(120, -2, 0); b.s += 75; b.y -= 5; losa(130, 1, 2); b.s += 130; b.y -= 5; b.gap(20); losa(110, -2, 1); b.s += 110; b.y -= 5.5;
  b.curve({ pitch: 3, yaw: 0 }, 200); m('00000*4'); b.control(-40); b.y -= 10; m('..... 00000*4'); pesa(PLUMA, -60);
  m('.....*4 000..*2 00..0*3 0..00*3 .....*4'); b.cell(-130, 2, 6, true); m('..000*4');

  b.section('Bajamar').curve({ pitch: 1, yaw: -17, roll: -15 }, 160); pesa(PLOMO); m('..000*3 00000 00...*2 ..... ..0xx*3 ..... 00...*2 ..... ..00.*2 ..... 00...*2 ..... ..00.*2', { delay: 0.6 });
  b.curve({ yaw: 0, roll: 0, pitch: 0 }, 160); m('00000*4'); b.control(-60); pesa(PLUMA, -50); m('.....*4 ...00*3 .....*4 .00..*4 00000');
  b.section('Meta', true); pesa(NORMAL); m('00000*7');
  // tres oleadas, en metros del mapa: por dentro de la vuelta, en el fondo del pozo y pasada la salida del mar, que la caída se mira sin nadie delante
  b.oleada(-b.s, [{ k: 'embestida', s: sV + 85, lado: 1 }, { k: 'taladro', s: sV + 200, carril: -2, len: 40 }, { k: 'barrera', s: sP + 570, libre: 2 }, { k: 'barrera', s: sF + 690, libre: -2 }]);
  b.claros.push([sF - 160, sF + 610]);
  const lv = b.build(); lv.gravedad = Z; lv.sinGesta = true; return lv;
};
export default mapa;
