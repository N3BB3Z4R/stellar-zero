// El Ojo (w9l3), tercero de Marejada. Se cuenta así: «caes por el remolino hasta el fondo y sales corriendo por dentro del tubo de una ola que se cierra».
// El juguete es el escalón: al final de cada vuelta el remolino te escupe al anillo de abajo. Sale tres veces y cada vez se cae más: 6, 10 y 16 m.
//   La pared     olas de 26 m que se abren en la cresta · al cruzar el muro de nubes, viento de lado y losas que ceden
//   El silencio  ni viento ni olas; islas en diagonal cuesta arriba, hacia un borde que no deja ver qué hay detrás
//   El labio     cresta: se sale por la izquierda y se cae a la derecha · el remolino entero, visto desde arriba
//   Primera vuelta  peralte de 14° · por fuera, ancho; por dentro, un carril con derrape y celdas · escalón de 6 m
//   El pecio     se entra en un petrolero clavado en el remolino: abajo, bodega con mamparos; arriba, la cubierta · escalón de 10 m
//   Se lo traga  anillo que se deshace: primero el lado de dentro, luego el de fuera · escalón de 16 m
//   La garganta  caída a plomo de 20° con islas cortas: dos carriles, nada alrededor
//   El tubo      dentro de la ola: la pista trepa por una pared y luego por la otra, 30° a cada lado
//   Se cierra    losas que ceden y una última diagonal: lo de antes, junto y sin respiro
//   El ojo       trampolín, y afuera por el círculo de luz
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';

const mapa = (): Level => {
  const b = new Kit({ id: 'w9l3', world: 8, index: 2, name: 'El Ojo', hint: 'Al final de cada vuelta, déjate caer: el escalón te lanza al anillo de abajo.', g: 38, bpm: 128, m2: true });
  /** Losas de 20 m que ceden `t` segundos después de pisarlas. */
  const cede = (filas: string, t: number, gana = 0) => { let i = 0; for (const q of filas.trim().split(/\s+/)) { const [r, n] = q.split('*'); for (let k = 0; k < +(n ?? 1); k++, i++) { let a = 0; while (a < 5) { if (r![a] === '.') { a++; continue; } let c = a; while (r![c + 1] !== undefined && r![c + 1] !== '.') c++; b.put(0, 20, a - 2, c - 2, { trigger: { type: 'collapse', delay: t + i * gana } }); a = c + 1; } b.s += 20; } } };

  b.section('La pared').m('00000*3');
  b.mar({ amp: 26, pulsos: 12, ent: 240 }, 660);
  b.marea(360, { e: 0.35, h: 1.6, ds: 170 }).m('00000*8 .000.*4 0c000 ..000*4 00000*6').control(-50);
  b.wind(20, 170, -6); cede('00000*2 0000.*2 .000.*2', 0.9); cede('..000*4', 0.8); b.m('00000');

  b.section('El silencio').curve({ pitch: 8 }, 160).m('00000 ..... .000.*3 ..... 00...*3 ..... ..00.*3 ..... ...0c*2 00000*3').control(-30).m('000..*3');

  b.section('El labio').curve({ pitch: -14 }, 110).m('000..*3 .....*2').curve({ pitch: -7, yaw: 10, roll: 8 }, 240).m('..000*6 ..00c 00000*3');

  b.oleada(0, [{ k: 'taladro', s: 484, carril: 0, len: 40 }]);
  b.section('Primera vuelta').curve({ yaw: 18, roll: 14, pitch: -7 }, 160).m('00000*2').control(-20)
    .m('0000.*2 000.0*3 000.c 000.0 ..... 0000.*3 000.0*3 ..... 000.0*2 000.c 00.0. ..... 000..*2 0000.*3 00000 000i.*2').gap(30, -6);

  b.section('El pecio').curve({ yaw: 20, roll: 14, pitch: -6 }, 140).m('00000*6').control(-50);
  { const L = 280, y = b.y, up = 3 * b.H;
    b.put(0, 60, 1, 2, { up }); b.put(60, L - 60, 1, 2, { y: y + up, th: 1.4 }); b.put(0, L, -2, 0);
    b.wall(100, 5, -2, -1, 5).wall(175, 5, -0.9, 0, 5).wall(245, 5, -2, -1, 5); b.cell(175, -1.6, 1).cell(130, 1.5, up + 1, true).cell(230, 1.5, up + 1, true); b.s += L; }
  b.m('00000*2 000i.*2').gap(45, -10);

  b.section('Se lo traga').curve({ yaw: 26, roll: 18, pitch: -8 }, 140).m('00000*6').control(-50);
  cede('0000.*2 000..*3 00...*2', 0.9); b.gap(20); cede('.000.*2 ..000*2 ...00*2', 0.8); b.gap(20); cede('..000 .000.*2 000..*2', 0.7);
  b.m('00000*2').curve({ yaw: 0, roll: 0, pitch: -12 }, 200).m('.0i0.*2').gap(70, -16);

  b.section('La garganta').curve({ pitch: -20 }, 110).m('00000*6').control(-50).m('.000. ..... 00...*3 ..... .00..*3 ..... ..00.*3 .....').curve({ pitch: 0 }, 240).m('...00*2 ..00c .000. 00000*4');

  b.section('El tubo').curve({ yaw: 9, roll: -30 }, 160).control(-30).m('00000 000..*2 00...*3 ..... 00..0*3 ..... 0...0*3 00.00*2').curve({ yaw: -9, roll: 30 }, 220)
    .m('.000.*2 ..... ..000*3 ...00*3 ..... 0..00*3 ..... ...0c*2').curve({ yaw: 0, roll: 0 }, 180).m('..000 00000*4');

  b.section('Se cierra').control(-40); cede('00000 .000.*3', 0.8); b.gap(20); cede('000..*3', 0.7); b.gap(20); cede('..00.*3 .000.', 0.65); b.m('00000*3');

  b.section('El ojo').curve({ pitch: 9 }, 100).control(-20).m('00000 .000.*3 .iii.*2').floor(60, -1, 1, { up: 9 }); b.y -= 40; b.gap(120).curve({ pitch: 0 }, 160).m('00000*6');

  // el duelo, en mar largo al sol del ojo. Fase 1, olas de 9 m y tres esquivas que acaban en núcleo
  b.section('Capitán Resaca').duelo({ jefe: 8 }).nucleo(150, 0)
    .gesto(300, { k: 'zarpazo' }).nucleo(302, 0, { h: 3.6 }).gesto(650, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(580, 0).gesto(1000, { k: 'pisoton' }).nucleo(1020, 0, { tras: true });
  b.oleaje([{ amp: 6, pulsos: 8, len: 1150, paso: 300 }, { amp: 10, pulsos: 12, len: 1250 }], 260);
  b.m('00000*9 .000.*4 00000*6 ..... .000.*4').curve({ yaw: 9, roll: 14 }, 180).m('00000*12 ..... .0000*4 ..... 0000.*4').curve({ yaw: 0, roll: 0 }, 160).m('00000*12');
  // fase 2: balsas sueltas que suben y bajan 14 m; el barco colgado de la ola se le echa encima desde la balsa estrecha, una vez a cada lado
  b.section('La ola contra él').fase().tira(420, 2).gesto(520, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(610, -2).gesto(860, { k: 'zarpazo', alta: true }).tira(1040, -2).nucleo(1150, 1);
  b.m('00000*8 .000.*3 ..... 00...*3 ..... 00..0*8').curve({ yaw: -9, roll: -14 }, 180).m('00000*8 ..... 000..*3 ..... ..000*3 00000*6 ..... 0..00*8').curve({ yaw: 0, roll: 0 }, 160).m('.000.*4 00000*6');
  // fase 3: la mar abre la calzada por medio y entra de lado: o se está ya a la izquierda, o se salta
  b.section('Remate').fase().barrido(20, 1, { ancho: 18 }).m('00000*5 00.00*8 00000*4').remate(); b.m('00000*13');
  b.section('Meta', true).m('00000*7');
  const lv = b.build(); lv.sinGesta = true; return lv;
};
export default mapa;
