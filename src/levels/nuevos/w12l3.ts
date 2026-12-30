// La serpiente (w12l3): «la pista se mueve porque está viva». Templo comido por raíces, lluvia caliente. Lo que se levanta, y la cabeza, en src/decorado/w12l3.ts.
// Metro · sección · dedos · qué se ve · ancho y altura
//    0 La escalinata: huecos a contrapié en un valle · la pirámide enfrente · cinco carriles a dos · baja
//  480 Zigzag: dos tramos de escalera con peralte, escalón de 6 m en cada vuelta · el patio abajo · cuatro carriles a dos · −12 m
//  920 Los dardos: vigas que cruzan a compás y losas que ceden · dentro del templo, techo bajo · tres carriles
// 1260 Las raíces: caer, esperar y saltar cuando devuelven (el juguete, dos veces, cada vez más alto) · fuera, lluvia · arriba, impulso y celdas
// 2090 El patio: nada; tres segundos anchos · el suelo revienta en lazos por encima de la pista, sale la cabeza, ruge y se hunde
// 2410 El lomo: se sube por su espinazo; púas que dejan un lado, dos anillos sueltos a contrapié y una cresta que se salta · +60 m
// 3120 La cima: se cruza la punta de la pirámide y se salta a la vuelta siguiente del cuerpo; enfrente, otra vez la cabeza
// 3304 La rosca: media vuelta con peralte, anillo a anillo, rozando la cabeza, que te sigue con la mirada
// 3886 El latigazo: su cuerpo se dobla y te lanza (el juguete, por tercera vez) · 4391, el duelo con Compadre Machete, hasta el 7871
// 7990 La huida, y el nudo: ya sin Machete, viene a por ti; se enrosca alrededor de la pista, la boca te pasa por encima y se cierra en cuanto sales
import { Kit } from '../kit.ts'; import type { Opts } from '../builder.ts';
import type { Level } from '../../sim/types.ts';

/** Metros que el decorado necesita saber: dónde se para todo, dónde empieza y acaba el cuerpo y dónde se corta. */
export const SIERPE = { dardos: 0, patio: 0, a: 0, cima: 0, rosca: 0, z: 0, /** el lomo del duelo y la huida del final */ d0: 0, d1: 0, huida: 0, /** el nudo: donde te alcanza, donde acaba el rollo y donde se cierra la boca */ nudo: 0, boca: 0, sale: 0 };
const mapa: (() => Level) | null = () => {
  const b = new Kit({ id: 'w12l3', world: 11, index: 2, name: 'La serpiente', hint: 'Cuando el suelo se levante, no frenes: está viva.', g: 38, bpm: 116, m2: true, canta: 11 }), H = b.H;
  // piel: suelo que dibuja el decorado, porque se mueve. `x`, centro en metros; `w`, ancho
  const piel = (len: number, x: number, w: number, o: Opts = {}) => { const q = b.put(0, len, 0, 0, { th: 2.4, ...o }); q.x0 = x - w / 2; q.x1 = x + w / 2; q.propio = true; b.s += len; };
  const pua = (ds: number, x: number, w: number, h = 3.3) => { const q = b.put(ds, 6, 0, 0, { y: b.y + h, th: h + 1, role: 'rock' }); q.x0 = x - w / 2; q.x1 = x + w / 2; q.propio = true; };

  b.section('La escalinata').m('00000*3').curve({ pitch: -9 }, 90).m('00000').curve({ pitch: 6 }, 380)
    .m('000..*3 ..... ..000*2 ...00 ..... 00.00*2 000.c ..... .000.*2 ..... 11000*2 110..*2 00000').control(-20);
  b.section('Zigzag').curve({ yaw: 19, roll: 15, pitch: -7 }, 110).gap(20, -6)
    .m('0000. 00#.. 000.. ..... .00.. .000. ...00*2');
  b.curve({ yaw: -19, roll: -15, pitch: -4 }, 130).gap(20, -6)
    .m('.0000*2 ..000 ..00c ..... xxx00*3 .....').curve({ yaw: 0, roll: 0, pitch: 3 }, 130).m('00000 0##00 00000').control(-20);
  // dardos: vigas de piedra que cruzan de pared a pared; siempre queda un lado
  b.section('Los dardos'); SIERPE.dardos = b.s; b.m('.000.*3'); b.crane(-20, 0, { amp: 1.2, beats: 8, h: 4, shape: 'dwell' });
  b.m('.xxx.*3 ..... .0x0.*4', { delay: 1 }); b.crane(-20, 0, { amp: 1.2, beats: 8, phase: 0.5, h: 4, shape: 'dwell' }); for (const q of b.blocks) if (q.role === 'crane') q.propio = true;
  b.m('.0.0.*2 .0.c. ..... 00000*2');
  // el juguete, uno: una raíz que cede y te sube al piso de la izquierda
  b.section('Las raíces').curve({ pitch: -4 }, 100).m('00000*2').control(-10).gap(20, -6).rama(245, { a: -2, b: 2 }).cell(-20, 0, 14, true);
  b.put(-5, 170, -2.6, -1.6, { y: b.y + 4 * H, th: 3 }).lvl = 2; b.cell(100, -2.1, 4 * H + 1, true);
  b.curve({ yaw: 10, roll: 14, pitch: 2 }, 160).gap(0, -1.2).m('00000*2 .0000*2').gap(20, -5);
  // dos: más alta, y arriba impulso
  b.rama(245, { a: -2, b: 2 }).put(-5, 260, 1.6, 2.6, { y: b.y + 4 * H, th: 3, surf: 'impulso' }).lvl = 2;
  b.curve({ yaw: 0, roll: 0, pitch: 0 }, 160).gap(0, -1.2).m('00000*2 000..*2 000..  ..... .0000*2').gap(20, -3);
  // tres segundos sin nada: que se oiga la piedra
  SIERPE.patio = b.s; b.claro(2110, -200).section('El patio', true).m('00000*16').control(-285);
  // el cuerpo: se despega del suelo por delante. Las púas dejan un lado, y el sitio cambia cada segundo y pico
  SIERPE.a = b.s; b.section('El lomo').curve({ pitch: 9, yaw: 9, roll: 10 }, 200);
  piel(170, 0, 27); pua(-115, -7, 13); pua(-30, 6, 14);
  // y la segunda vez no hay lado: dos anillos sueltos a contrapié y una cresta baja de parte a parte, que se salta
  b.s += 22; piel(64, -6.5, 16); b.s += 22; piel(64, 6.5, 16); b.s += 22; piel(100, 0, 24); pua(-38, 0, 24, 1.7);
  b.curve({ pitch: 6, yaw: -11, roll: -13 }, 180); piel(90, 3, 20); pua(-22, 8, 10); b.s += 22; piel(110, -3, 18); b.cell(-55, 1, 1); pua(-60, -8, 8); pua(-18, 2, 8);
  b.curve({ pitch: 0, yaw: 0, roll: 0 }, 130); SIERPE.cima = b.s; b.gap(24, 0);
  b.section('La cima').m('00000*2 0##00 00000 ..... 00000*3').control(-30); b.gap(24, 0); SIERPE.rosca = b.s;
  // media vuelta a la derecha alrededor de la cabeza: empuja a la izquierda. Anillos con hueco de verdad entre uno y otro
  b.section('La rosca').curve({ yaw: 28, roll: 19, pitch: 5 }, 130);
  piel(120, 0, 26); pua(-25, 7, 12); b.s += 22; piel(90, -5, 15); pua(-38, -9, 7); b.s += 22; piel(84, 5, 16); b.cell(-40, 1, 1, true); b.s += 22; piel(98, -4, 19); pua(-34, -9, 6); b.s += 22; piel(80, 4, 16); pua(-34, -1, 6);
  b.curve({ yaw: 0, roll: 0, pitch: 0 }, 130); b.gap(22, -5);
  // tres: es ella la que te lanza
  b.section('El latigazo').rama(245, { a: -2, b: 2 }); for (const q of b.blocks) if (q.rama === b.ramas.length - 1) q.propio = true;
  b.cell(-5, 0, 13, true).cell(35, 0, 13, true); SIERPE.z = b.s; b.gap(20, -8).m('00000*3 0##00 00000*2 0000.*2 ..... 00000*3');

  b.section('Compadre Machete').duelo({ jefe: 11 }).nucleo(170, 0)
    .gesto(400, { k: 'zarpazo' }).nucleo(402, 0, { h: 3.6 })
    .gesto(750, { k: 'lluvia', carriles: [0, -1, -2], paso: 32 }).nucleo(690, 0)
    .gesto(1150, { k: 'pisoton' }).nucleo(1170, 0, { tras: true });
  b.curve({ pitch: -7 }, 160).m('00000*3 0##00 00000*2 .000.*2 ..... .000.*3').curve({ pitch: 6 }, 260).m('.0000*4 00000*9 ccccc').curve({ pitch: 0, yaw: -10, roll: -15 }, 180).m('.xxx.*4 ..... 0000.*2 00#0. 0000. 00000*8 .0000*2 ..... 000..*3 0000.').curve({ yaw: 0, roll: 0 }, 160).m('0xxx0*4 00000*7 0##00 00000 ..... 00000');
  b.section('El árbol encima').fase().tira(400, -1.5, { piso: 2 }).gesto(500, { k: 'lluvia', carriles: [0, 1], paso: 50 }).nucleo(600, 1)
    .gesto(830, { k: 'zarpazo', alta: true }).tira(1060, 2).nucleo(1120, -1);
  b.curve({ pitch: -6 }, 140).m('00000*3 00##0 00000*3 ccccc').curve({ pitch: 5 }, 240).m('11000*5 ..... 22000*8 ..000*2').claro(440); /* la serpiente vuelve: cuatrocientos metros de lomo, de tres carriles */ const D0 = b.s; SIERPE.d0 = b.s;
  piel(170, 0, 18); pua(-32, -5.5, 7); b.s += 22; b.curve({ pitch: 0, yaw: 10, roll: 15 }, 180); piel(70, -4.5, 12); b.s += 22; piel(130, 3, 16); b.cell(-90, 0, 1); pua(-22, 8, 6); SIERPE.d1 = b.s; b.s = D0 + 440; b.m('.0000 ...00').curve({ yaw: 0, roll: 0 }, 160).m('.00.. .xx.0*3 .00.0*6 00000*2 ..... 000..*2 0#0.. 00.00 ..... 00000*5');
  b.section('Remate').fase().m('00000*2 ccccc 00000').remate({ normal: (k) => k.m('.000.*4 ..... 00...*4 ..... ...00*4 ..... .000.*6') });
  // la huida: la serpiente se lleva a Machete y hunde la pista por detrás; dos saltos a la vista
  SIERPE.huida = b.s; b.section('La huida').m('00000*7').control(-40).m('00000*6 ccccc ..... xxxx.*4 ..... .xxxx*4', { delay: 0.9 }).gap(20).m('00000*5');
  // el nudo: sus anillos se cierran alrededor de la pista y la cabeza llega por dentro. Recto y llano, con dos saltos a la vista; el segundo, ya en la boca
  b.section('El nudo'); SIERPE.nudo = b.s; SIERPE.boca = b.s + 230; SIERPE.sale = b.s + 320; b.m('00000*4 ..... 00000*3 000..*4 ..... 00000*4').section('Meta', true).m('00000*13');
  const lv = b.build(); lv.sinGesta = true; lv.sinCarguero = true; return lv;
};
export default mapa;
