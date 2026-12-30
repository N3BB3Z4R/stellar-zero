// La torre (w6l3): «entras en un rascacielos, subes por dentro, y se cae contigo corriendo por la fachada». Guion por metros (a 80 m/s, 100 m son 1,25 s):
//    0 Claraboyas · huecos de ventana en un suelo ancho: se rodean o se saltan · azotea en valle, la torre enfrente entre rayos · 5 carriles, altura 0
//  480 El primer cristal · volar de la cresta y cambiar de lado en el aire · se revienta una fachada y se cruza una oficina por dentro · 3 y 2 carriles, −5 m
//  940 La cornisa · curva que tumba a la derecha y luego a la izquierda, con el lado de fuera que se cae · dando la vuelta a la torre · 2 carriles
// 1560 El vestíbulo · caída larga, segundo cristal, y slalom entre columnas · nave de sesenta metros de alto · 5 carriles, −60 m
// 2060 La escalera · peldaños a compás en plena curva de 360° · el hueco de la torre por dentro · 3 carriles por fuera, 2 por dentro, +120 m
// 2540 Se inclina · la misma curva con el peralte cambiado y los rellanos que ceden · todo cruje · 2-3 carriles
// 2980 Silencio · nada: verla partirse · azotea rota
// 3120 La fachada · ventanas que son huecos, cuesta arriba, y todas a la vista · la torre cae contigo · 5 carriles con agujeros
// 3580 Ventanales · la torre ya baja: se pesa menos y se vuela más; saltos en diagonal de paño en paño · 3 y 2 carriles
// 4040 La corona · salir despedido de la punta y reventar la cúpula del edificio de enfrente (el tercer cristal, el mayor)
// 4400 Lo que queda · lo más difícil: diagonales y paños que se caen en un peralte al revés
// 5100 Don Apagón · 3.700 m de duelo
// El juguete: reventar cristales, tres veces y cada una mayor. Quien falla aprende que una ventana se salta entera o no se pisa; la línea rápida, por dentro, siempre a la vista.
import { Kit } from '../kit.ts';
import type { Golpe } from '../oleadas.ts';
import type { Level } from '../../sim/types.ts';
import { caeA, FIN } from '../../track/vuelca.ts';
const D = Math.PI / 180;
const OLA = (s1: number): Golpe[] => [{ k: 'taladro', s: 1985, carril: 0 }, { k: 'barrera', s: 2205, libre: 2 }, { k: 'embestida', s: s1 + 205, lado: 1, len: 34 }];
const mapa: (() => Level) | null = () => {
  const b = new Kit({ id: 'w6l3', world: 5, index: 17, name: 'La torre', hint: 'Una ventana se salta entera o no se pisa. Y cuando la torre caiga, corre por ella.', g: 38, bpm: 110, m2: true });
  const libre: [number, number][] = [];
  b.section('Claraboyas').curve({ yaw: 3, pitch: -8 }, 100).curve({ pitch: 7 }, 340)
    .m('00000*7 0..00*2 00000*2 00..0*2 00000*2 ..... 000..*3 00000 ..... 00000*3');
  b.section('El primer cristal').curve({ yaw: 0, pitch: -13 }, 110).m('000..*3 .....*2'); b.y -= 5;
  b.curve({ pitch: -1 }, 280).m('...00*6 00000*2 0##00 00000*3 000.. ..... 00000*4');
  b.section('La cornisa').curve({ yaw: 20, pitch: -4, roll: 12 }, 120)
    .m('00000*3 000..*2 ..... 000.c 000.0*2 .0..0*3 ..... 0000.*3 00000');
  b.curve({ yaw: -20, roll: -13 }, 140).m('00000*3 .0000*2 ..... c.000 0.000*2 0..00*3 ..... .0000*3 00000*2');
  b.section('El vestíbulo').curve({ yaw: 0, pitch: -20, roll: 0 }, 110).m('...00*3 .....*2');
  b.curve({ pitch: -3 }, 380).m('000..*4 00...*3 00000*3 0...0 00000*3 0##00 00000*2 ..... 00000*3');
  b.section('La escalera').curve({ yaw: 45, pitch: 8, roll: 16 }, 130).m('00000*5');
  b.gap(20, 1.5).m('000.0*6').gap(20, 1.5).m('000.c 000.0*2 ..000*2 0000.*2');
  b.section('Se inclina').curve({ roll: -5 }, 160).m('00000*2 ..... 0000.*2 0xx00*3 ..... .0000*3 00..0*3 ..... 0000.*3 00000');
  b.curve({ yaw: 0, pitch: 0, roll: 0 }, 130).m('00000*2 ..... 00000*4');
  b.section('Silencio', true).m('00000*7');
  // la torre: de aquí a TORRE metros la pista es su fachada (src/track/vuelca.ts); la dibuja src/decorado/w6l3.ts
  const s0 = b.s, n0 = b.blocks.length; b.keys.push({ ...b.keys.at(-1)!, s: s0 - 1 }, { s: s0 + 1, yaw: 0, pitch: FIN, roll: 0 });
  b.section('La fachada').m('00000*11 0..00*2 ..... 000..*2 000.0*2 ..... ..000*2 0.000*2 00000');
  b.section('Ventanales').m('..... .000.*3 ..... 00...*4 ..... ...00*4 ..... .000.*3 00000*3 0.0.0*2');
  const s1 = b.s; for (const q of b.blocks.slice(n0)) q.propio = true; libre.push([s0 - 900, s1 + 300]);
  b.section('La corona').gap(60, -9).curve({ pitch: FIN + 3 }, 60).m('00000*7').curve({ pitch: 3 }, 260).m('0i0i0*2 00.00 ..... .000.*2 00000 ..000*2 ..... 00000');
  b.section('Lo que queda').curve({ yaw: -22, pitch: -10, roll: -12 }, 120).m('000..*3 .....*2 ...00*5 ..... .000.*3 ..... 000..*2 .xx..*2 ..... ..000*3');
  b.curve({ yaw: 14, pitch: 4, roll: 10 }, 160).m('00000*3').control(-8).m('00000*3 ..... ..00.*3 ..... .00..*3 ..... 00.00*3 00000*3');
  b.section('Don Apagón').curve({ yaw: 0, pitch: -6, roll: 0 }, 160).m('00000*2 ..... ..000*2 ..... 000..*2');
  // fase 1: el regalo y tres esquivas que acaban en núcleo, sobre un valle de azoteas con ventanas
  b.duelo({ jefe: 5 }).nucleo(170, 0).gesto(380, { k: 'zarpazo' }).nucleo(382, 0, { h: 3.6 }).gesto(760, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(690, 0).gesto(1150, { k: 'pisoton' }).nucleo(1170, 0, { tras: true });
  b.curve({ pitch: -7 }, 160).m('00000*7 ..... .0000*3').curve({ pitch: 6 }, 260).m('00000 000..*4 00000*5 0.0.0*3 ccccc').curve({ pitch: 0, yaw: 12, roll: 14 }, 180).m('.000.*4 ..... .0000*4 00000*3 000.0*2 00000 00.00*2 0000.*2 ..... ..000*4').curve({ yaw: 0, roll: 0 }, 160).m('..... 000..*3 00000*2 00.00*2 00000*4');
  // fase 2: la corona de otra torre se le viene encima dos veces, una por arriba y otra por la cornisa
  b.section('Se le cae el cielo').fase().tira(400, 1.5, { piso: 2 }).gesto(500, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(600, -2).gesto(830, { k: 'zarpazo', alta: true }).tira(1060, -2).nucleo(1120, 1);
  b.curve({ pitch: -6 }, 140).m('00000*7 ccccc').curve({ pitch: 5 }, 240).m('00000 00011*4 000.. 00022*8 000..*2 00000*2 000.0*2 00000*3 ..... .000.*3').curve({ pitch: 0, yaw: -14, roll: -15 }, 180).m('00000*2 0.0.0*3 00000*3 ccccc 0000. ..... ..000*2').curve({ yaw: 0, roll: 0 }, 160).m('..00. 0.00.*8 ..... .00..*3 ..... ...00*3');
  b.section('Remate').fase().m('00000*2 ccccc 00000').remate();
  b.section('Salida', true).m('00000*5 ccccc 00000*2').control(-60).m('0c0c0 00000*4');
  // tres oleadas, en metros del mapa: en el vestíbulo el taladro se lleva el centro y una barrera cierra la subida; al salir de la cúpula, un ariete; y con lo más difícil hecho, los dos
  b.oleada(-b.s, OLA(s1));
  for (const c of [430, 905, 1500, 2020, 2520, s0 - 60, s1 + 140]) b.control(c - b.s);
  for (const [a, z] of libre) b.claros.push([a, z]);
  const lv = b.build(); lv.controles!.sort((p, q) => p - q); lv.sinGesta = true; lv.vuelca = { s0, s1 };
  // lo que se ve es lo que se nota: en la fachada manda el ángulo de la torre cuando se pasa, no el de donde queda; al irse el suelo hacia abajo, se pesa menos
  const P = lv.perfil!; for (let i = Math.floor(s0 / 4); i <= s1 / 4; i++) { const a = caeA(lv.vuelca, i * 4), z = caeA(lv.vuelca, i * 4 + 4); P.sen[i] = Math.sin(a * D) * (a > 0 ? 0.5 : 1); P.kv[i] = ((z - a) * D) / 4; }
  return lv;
};
export default mapa;
