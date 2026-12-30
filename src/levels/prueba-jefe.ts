// Muestra del duelo contra el caudillo: ocho segundos para coger velocidad, las tres fases y ocho de salida. Fuera de la lista; se abre con ?nivel=25 (y &jefe=0 a 10 para ver a otro).
import { Kit } from './kit.ts';
export function jefePrueba(jefe = 0) {
  const b = new Kit({ id: 'jefe', world: 0, index: 2, name: 'Duelo', hint: 'Coge los núcleos: cada uno es un disparo.', g: 38, bpm: 110, m2: true });
  b.section('Salida').m('00000*14 ccccc 00000*7 .000.*4 00000*8');
  // Fase 1, 1.300 m: el regalo y tres esquivas que acaban en núcleo
  b.section('Núcleos').duelo({ jefe }).nucleo(170, 0)
    .gesto(380, { k: 'zarpazo' }).nucleo(382, 0, { h: 3.6 })
    .gesto(760, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(690, 0)
    .gesto(1150, { k: 'pisoton' }).nucleo(1170, 0, { tras: true });
  b.curve({ pitch: -7 }, 160).m('00000*8').curve({ pitch: 6 }, 260).m('.000.*5 0000.*4 00000*8 ccccc').curve({ pitch: 0, yaw: 9, roll: 14 }, 180).m('.xxx.*4 .0000*5 00000*8 0000.*4 .0000*3').curve({ yaw: 0, roll: 0 }, 160).m('0xxx0*4 00000*11');
  // Fase 2, 1.300 m: dos trampas, la primera por arriba y la segunda por la viga
  b.section('El mapa contra él').fase().tira(400, 1.5, { piso: 2 }).gesto(500, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(600, -2)
    .gesto(830, { k: 'zarpazo', alta: true }).tira(1060, -2).nucleo(1190, 1);
  b.curve({ pitch: -6 }, 140).m('00000*7 ccccc').curve({ pitch: 5 }, 240).m('00011*5 000.. 00022*8 000..*2').m('00000*7 .000.*4').curve({ pitch: 0, yaw: -9, roll: -14 }, 180).m('00000*8 ccccc 0000.*4').curve({ yaw: 0, roll: 0 }, 160).m('..00. 0.xx.*3 0.00.*6 00000*13');
  // Fase 3: el remate
  b.section('Remate').fase().m('00000*2 ccccc 00000').remate();
  b.section('Salida').m('00000*12 ccccc 00000*4 .000.*3 00000*3').section('Meta', true).control(60).m('00000*4 ccccc 00000*20 ccccc 00000*16');
  return b.build();
}
