// Carriles sueltos (w1l3): rebotas sobre medusas más grandes que un estadio y al final te espera la Reina. Una caída larga alimenta el rebote siguiente: se enseña en dos balcones y se remata de campana en campana.
// Lo que late en la simulación es lo que se ve: las campanas son suelo con `propio` (src/decorado/w1l3.ts las dibuja), las tres piezas de cada una con el mismo compás.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);

function mapa(): Level {
  const b = new Kit({ id: 'w1l3', world: 0, index: 2, name: 'Carriles sueltos', hint: 'Cuanto más alto caigas, más alto rebotas. Cae en la medusa cuando sube y te lanzará el doble.', g: 38, bpm: 110, m2: true });
  /** Campana con el centro a `ds` del cursor, de 60 m, con el techo llano en 48: late metro y medio arriba y abajo cada cuatro pulsos. Con 2,5, llegando a 60-75 m/s había horas en que no se alcanzaba o no lanzaba lo bastante, y tras una caída la hora no se elige. */
  const medusa = (ds: number, x: number, y: number, phase: number, amp = 1.5) => { for (const [a, z, w] of [[-24, -15, 28], [-15, 15, 44], [15, 24, 28]] as const) { const q = b.put(ds + a, z - a, 0, 0, { y: b.y + y, th: 1.2, w, surf: 'resonante', motion: { axis: 'y', amp, beats: 4, phase, shape: 'sine' } }); q.x0 += x; q.x1 += x; q.propio = true; } };

  // la pista se deshilacha: cinco tiras que se acaban una detrás de otra. La que más dura deja junto al otro lado
  b.section('Las tiras').aviso('mantener', 150).curve({ yaw: 4, pitch: -4 }, 120).map([...f('00000', 4), ...f('i000i', 2), ...f('00000', 2)]);
  b.curve({ pitch: 9 }, 420).map([...f('00000', 2), ...f('0000.', 2), ...f('.000.', 2), '.00..', '.....', ...f('..000', 3), '00000', '.0000', '..000', '...c0', '.....', '.....', '00000', '0000.', '00000']);
  // ahora, a distinta altura: la de la izquierda baja e impulsa, la de la derecha sube un piso y vuela sobre los dos huecos
  b.section('Dos alturas').curve({ yaw: -6, pitch: -6 }, 110).map([...f('00000', 2), '000..', '00...', '.....', ...f('..000', 4)]).control(-10);
  b.curve({ yaw: -4, pitch: 7 }, 380).map([...f('00000', 2), '00...', '00.11', '00.1d', '00.11', '.....', '.0000', '.0000', '...00', '00.00', 'i0.0c', '00.00', '.....', '00000', '.0000', '00000']);

  // dos balcones de 6 m: el bote de la caída, a compás, sube al piso 2. Por el otro lado no hace falta
  b.section('Los balcones').aviso('rebote', -20).curve({ yaw: 6, pitch: -5 }, 110).map(f('00000', 5)).gap(20, -6).curve({ yaw: 3, pitch: 7 }, 520).control(100);
  for (const [ds, h] of [[78, 3.6], [98, 6], [118, 6.4]] as const) b.cell(ds, 1, h);
  b.map([...f('00000', 5), '00022', '000k2', '00.22', '.....', '00.k2', '00.II', '.....', ...f('00000', 3)]);
  b.gap(20, -6).map([...f('00000', 5), '22000', '2k0..', '22.00', '.....', '22.00', 'JJ.00', '.....', ...f('00000', 2)]);
  // cresta que se cruza volando; al caer se ven las medusas subir y bajar en el fondo del valle, y de camino, la oleada
  b.section('La cresta').curve({ yaw: 0, pitch: 9 }, 100).map([...f('00000', 3), ...f('..000', 2)]).curve({ pitch: -12 }, 110).map([...f('..000', 3), '.....', '.....', ...f('000..', 5), '00000']).control(-20);
  b.section('Oleada').claro(1750).oleada(190, [{ k: 'taladro', s: 0, carril: 1 }, { k: 'embestida', s: 130, lado: -1 }]).map([...f('00000', 2), '.....', ...f('00000', 11), '.....', ...f('00000', 5)]).control(-50);

  // las medusas: cinco campanas, una a cada lado y cada una más abajo: por el centro no hay nada; entre dos, una losa, una vez a cada lado. De campana en campana solo se llega a compás y cuando suben
  b.section('Las medusas').curve({ pitch: 7 }, 1090);
  [-1, 1, -1, 1, -1].forEach((d, i) => { const h = i === 2 || i === 4 ? 56 : 46;
    medusa(h + 24, d * -23, -2.6, (i * 0.37) % 1); if (i) b.cell(h + 24, d * -2, 2);
    b.gap(h + 48 + 34, -6); if (i === 2) { b.floor(56, 1, 2).floor(160, -2, 2).control(-70); } else b.floor(56, d < 0 ? -2 : i ? 1 : 0, d < 0 ? (i ? -1 : 0) : 2);
  });
  // bajo la madre: una medusa de 260 m; se entra por su cortina de tentáculos y se sale por el otro lado, más abajo. El arrecife se apaga
  b.section('Bajo la madre', true).gap(20).curve({ pitch: -5, yaw: 0 }, 200).control(112).map([...f('00000', 7), '00c00', ...f('00000', 8)]).curve({ pitch: 0 }, 180);

  // el duelo más amable de los once: un gesto cada vez y con aire entre medias. Fase 1, el valle: el núcleo regalado y tres esquivas que acaban en núcleo
  b.section('La Reina').duelo({ jefe: 0, trono: { s: -40, y: 57 } }).nucleo(170, 0)
    .gesto(390, { k: 'zarpazo' }).nucleo(392, 0, { h: 3.6 })
    .gesto(760, { k: 'lluvia', carriles: [0, -1, -2], paso: 32 }).nucleo(690, 0)
    .gesto(1130, { k: 'pisoton' }).nucleo(1150, 0, { tras: true });
  b.curve({ pitch: -8 }, 180).m('00000*9').curve({ pitch: 7 }, 260).m('.000.*4 .0000*4 00000*8 ccccc').curve({ pitch: 0, yaw: -9, roll: -14 }, 180).m('.xxx.*4 0000.*5 00000*8 .0000*4 0000.*3').curve({ yaw: 0, roll: 0 }, 160).m('0xxx0*4 00000*8');
  // Fase 2, las medusas contra ella: en el techo de una campana, fuera de la pista, está la primera placa; la segunda, al final de unas losas que caen
  b.section('Coral contra coral').fase().tira(400, 2.6, { piso: 0.6 }).gesto(505, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(620, -2)
    .gesto(850, { k: 'zarpazo', alta: true }).tira(1080, 2).nucleo(1140, -1); medusa(400, 32, 3, 0.1, 1);
  b.curve({ pitch: -6 }, 140).m('00000*7 ccccc').curve({ pitch: 5 }, 240).m('00000*9 000..*6 00000*2').m('00000*7 .000.*4').curve({ pitch: 0, yaw: 9, roll: 14 }, 180).m('..... ..000*3 00000*5 ccccc .0000*4').curve({ yaw: 0, roll: 0 }, 160).m('.00.. .xx.0*3 .00.0*6 ..... 000..*3 ..... 00000*4');
  // Fase 3: cae sobre la pista y se le corre por encima. Luego, la salida triunfal: el arco caído hace de rampa; un vuelo largo y la meta
  b.section('Por encima de la Reina').fase().m('00000*2 ccccc 00000').remate();
  b.section('El arco', true).m('00000*6').control(-10).m('00000*6').curve({ yaw: 0, pitch: 12 }, 160).map(f('00000', 7)).curve({ pitch: -10 }, 110).map([...f('.000.', 3), '.....', '.....', '.....', ...f('00000', 7)]).curve({ pitch: 0 }, 160);
  // y la despedida: una última campana delante de la meta, con toda la pista para verla venir
  medusa(70, 0, -2.6, 0); b.cell(70, 0, 2).gap(128, -6).map(f('00000', 7));
  b.flank(['islet_a', 'coral_fan', 'islet_b', 'glowplant_a'], 22, 48, -10);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
export default mapa as (() => Level) | null;
