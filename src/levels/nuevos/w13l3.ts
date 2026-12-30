// La catapulta (w13l3): «una catapulta de cinco kilómetros te lanza a la órbita». El amanecer persigue: donde ya da el sol, el metal quema; a la sombra de los pilares, no. Decorado, en src/decorado/w13l3.ts.
//   m 0     Última sombra      se enseña el sol: franjas al rojo por un lado, sombra por el otro · valle ancho de noche, la catapulta encendida al fondo
//   m 360   Corre por la sombra carriles de sombra que cambian de lado, con huecos en medio · los pilares cortan el sol · 5 carriles, a ras de polvo
//   m 940   Peralte de ceniza  dos medias cañas en ese: cuanto más alto, más deprisa · paredes de 20 m, el sol pega en el borde
//   m 1730  Planchas fundidas  el suelo se cae detrás: zigzag sin pararse · en alto, sobre el foso de carga
//   m 2350  La recámara        se baja por dentro de la catapulta: prensas a compás, en escalera · techo bajo, luces de aviso
//   m 2610  La catapulta       dos raíles que se turnan y anillos que disparan · en 3170 te alcanza el amanecer y te tiene dentro 300 m · la rampa sube hasta 50°
//   m 3770  El disparo         cinco segundos en el aire: la luna entera se queda abajo
//   m 4410  Sor Eclipse        duelo en órbita, entre satélites y paneles: apaga el sol · tres fases
//   m 9150  Meta               la estación, a la luz de la Tierra
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
/** Metros que el decorado tiene que saber. */
export const CATA = { recamara: 0, railes: 0, rampa: 0, boca: 0, cae: 0, duelo: 0, /** donde te alcanza el amanecer, y cuánto te tiene dentro */ alba: 0, dentro: 300, apaga: 0, total: 0, fin: 0, anillos: [] as number[] };

export default function w13l3(): Level {
  const b = new Kit({ id: 'w13l3', world: 12, index: 2, name: 'La catapulta', hint: 'Donde da el sol, el suelo quema: corre por la sombra.', g: 20, bpm: 96, m2: true, canta: 12 });
  const m = (r: string) => b.m(r, { row: 20 });
  // el sol, a salvo: hay sitio de sobra a la sombra
  b.section('Última sombra').curve({ pitch: -8 }, 100).curve({ pitch: -3 }, 260).claro(340); m('00000*3 000bb*4 .....*2 bb000*3 bb0c0 .....*2 000bb*3');
  // la sombra cambia de lado en cada hueco: se salta en diagonal
  b.section('Corre por la sombra').curve({ pitch: -2, yaw: 5, roll: 6 }, 110).curve({ pitch: 6, yaw: -3, roll: -4 }, 420);
  m('00bb.*4 .....*2 .0000*3 ..000*3 .....*2 00bb.*3 00...*3 .....*2 ..cc0 ..000*4 00000*2').control(-20);
  // dos medias cañas en ese
  b.section('Peralte de ceniza').curve({ pitch: -3 }, 120).crater(280, { giro: -14, W: 38, H: 20, sale: 6 }).enCrater(150, 0.62).enCrater(225, 0.76, 1, true).roca(175, 0, 18, 5).roca(236, -0.62, 20, 6).gap(100, -8);
  b.crater(310, { giro: 20, W: 46, H: 24, sale: 6 }).roca(205, -0.1, 28, 5).enCrater(205, -0.74, 1, true).roca(258, -0.62, 24, 6).control(-270).gap(100, -8);
  // el suelo ya no aguanta: se cae detrás
  b.section('Planchas fundidas').curve({ pitch: -8, yaw: 0 }, 110).curve({ pitch: 5 }, 380); b.floor(100, -5, 5).oleada(-37, [{ k: 'embestida', s: 0, lado: 1 }]);
  b.m('00...*2 xx... xxx..*2 .....*2 ..xxx*3 ..000*3 .....*2 xxx..*2 xxc..*2 .....*2 0000.*2 .000.*3', { row: 20, delay: 1.8 }).control(-75);
  // dentro de la catapulta, cuesta abajo y con prensas
  CATA.recamara = b.s; b.section('La recámara').curve({ pitch: -4 }, 200).curve({ pitch: -1 }, 220); m('.000.*4 .....*3 .000.*6'); /* en escalera, de derecha a izquierda: prensa, culata fija y prensa */ b.press(-175, -1, 0, { beats: 4, len: 8 }).wall(-100, 6, 1, 1, 5).press(-30, 0, 1, { beats: 4, phase: 0.5, len: 8 });
  // los raíles
  CATA.railes = b.s; b.section('La catapulta'); const s0 = b.s;
  m('0iii0*3 .0.0.*2 .0...*3 .....*2 ..00.*7 .....*2 .00..*7 .....*2 ..00.*6 .....*2 .00..*6 .....*2');
  CATA.alba = CATA.railes + 560; CATA.rampa = b.s; b.curve({ pitch: 48 }, 260); m('.iii.*11'); b.crater(60, { W: 13, H: 5, f: 5, ent: 15, sale: SALE, surf: 'impulso' }); CATA.boca = b.s;
  for (let s = s0 + 20; s < b.s; s += 100) CATA.anillos.push(s);
  // el disparo
  b.section('El disparo').claro(700).curve({ pitch: FIN }, CURVA).gap(VUELO, BAJA); CATA.cae = b.s + ANTES; b.floor(ANTES + 280, -4, 4).cell(-90, 0).curve({ pitch: 3 }, 190);
  // el duelo
  // fase 1: el sol da en la calzada y solo no quema lo que tapa ella: dos o tres carriles, que cambian de lado en cada hueco
  CATA.duelo = b.s; b.section('Sor Eclipse').duelo({ jefe: 12 }).nucleo(100, 0)
    .gesto(380, { k: 'zarpazo' }).nucleo(384, 1, { h: 4.4 })
    .gesto(740, { k: 'lluvia', carriles: [-1, 0], paso: 32 })
    .gesto(1120, { k: 'pisoton' }).nucleo(1140, 1.5, { tras: true })
    .gesto(1500, { k: 'zarpazo', alta: true }).nucleo(1570, -1.5);
  b.curve({ pitch: -3 }, 120); m('00000*6 bb000*16 .....*2'); b.curve({ pitch: 6 }, 260); m('00bbb*20 .....*2'); b.curve({ pitch: 0, yaw: 15, roll: 14 }, 260); m('b000b*17 .....*2'); b.curve({ yaw: 0, roll: 0 }, 260); m('00bbb*17 ccccc 00000*6');
  // fase 2: media sombra, y la calzada se queda en dos y tres carriles entre paneles
  CATA.apaga = b.s; b.section('Se apaga el sol').fase().tira(400, 1.5, { piso: 1 }).gesto(500, { k: 'lluvia', carriles: [1, -1], paso: 50 }).nucleo(600, -2)
    .gesto(830, { k: 'zarpazo', alta: true }).tira(1060, -2).nucleo(1120, 1).gesto(1420, { k: 'zarpazo' });
  b.curve({ pitch: -6 }, 140); m('00000*7 ccccc'); b.curve({ pitch: 5 }, 240); m('...00*3 .....*2 00000*4 ##000 00000 00011*3 000..*2 00.00*7 00...*4'); b.curve({ pitch: 0, yaw: 17, roll: 18 }, 160); m('00000 ..000*3 .000.*4 .ccc. .....*2 0000.*2'); b.curve({ yaw: 0, roll: 0 }, 160); m('..00. 0.xx.*3 0.00.*5 .....*2 000..*6 .....*2 ..000*6 00000*6');
  // fase 3: eclipse total. A oscuras, de dos en dos carriles, y luego ella
  CATA.total = b.s; b.section('Por encima de ella').fase(); m('00000*6 ccccc .....*2 .00..*5 .....*2 ..xx.*2 ..00.*3 .....*2 000..*5 .....*2 .000.*2 00000*3'); b.remate().wall(-585, 5, 0, 2, 5).wall(-480, 5, -2, 0, 5);
  // tres segundos para mirar, y dos saltos hasta la estación
  CATA.fin = b.s; b.section('Meta', true); m('00000*12 .....*2 .000.*6 .....*2 00000*8');
  // los bloques de los peraltes, con el frente de aviso de cualquier muro: como roca eran negro sobre negro y no se veían llegar
  for (const q of b.blocks) if (q.role === 'rock') q.role = 'wall';
  const lv = b.build(); lv.sinCarguero = true; return lv;
}
// el vuelo, afinado con el robot a 60, 80 y 110: cae a 490-640 m de la boca. ANTES: lo que se adelanta la recepción para quien llega a 80 sin haber cogido todo el impulso
const ANTES = 120, VUELO = 360 - ANTES, CURVA = 640, FIN = 20, BAJA = -50, SALE = 6;
