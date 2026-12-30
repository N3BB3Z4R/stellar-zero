// Carriles sueltos (w1l3): rebotas sobre medusas más grandes que un estadio y al final te espera la Reina. Una caída larga alimenta el rebote siguiente: se enseña en dos balcones y se remata de campana en campana.
// Lo que late en la simulación es lo que se ve: las campanas son suelo con `propio` (src/decorado/w1l3.ts las dibuja), las tres piezas de cada una con el mismo compás.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);

function mapa(): Level {
  const b = new Kit({ id: 'w1l3', world: 0, index: 2, name: 'Carriles sueltos', hint: 'Cuanto más alto caigas, más alto rebotas. Cae en la medusa cuando sube y te lanzará el doble.', g: 38, bpm: 110, m2: true });
  /** Campana con el centro a `ds` del cursor, de 86 m, con el techo llano en 54 por 42: late un metro arriba y abajo cada cuatro pulsos. De una pieza y larga: se llega a cualquier hora del latido, de 45 a 110 m/s. */
  const medusa = (ds: number, x: number, y: number, phase: number, amp = 1) => { const q = b.put(ds - 27, 54, 0, 0, { y: b.y + y, th: 1.2, w: 42, surf: 'resonante', motion: { axis: 'y', amp, beats: 4, phase, shape: 'sine' } }); q.x0 += x; q.x1 += x; q.propio = true; };
  /** Cría de medusa posada en la pista: se rodea. `ancho` en metros; con `vaiven`, se mece de lado a lado y siempre deja paso por los dos. */
  const cria = (ds: number, carril: number, ancho: number, vaiven = 0) => { b.put(ds, 6, carril, carril, { y: b.y + 9, th: 9, w: ancho, role: 'wall', ...(vaiven ? { motion: { axis: 'x' as const, amp: vaiven, beats: 16, phase: 0, shape: 'sine' as const } } : null) }).propio = true; };

  // la pista se deshilacha: cinco tiras que se acaban una detrás de otra. La que más dura deja junto al otro lado
  b.section('Las tiras').aviso('mantener', 150).curve({ yaw: 4, pitch: -4 }, 120).map([...f('00000', 4), ...f('i000i', 2), ...f('00000', 2)]);
  b.curve({ pitch: 9 }, 420).map([...f('00000', 2), ...f('0000.', 2), ...f('.000.', 2), '.00..', '.....', ...f('..000', 3), '00000', '.0000', '..000', '...c0', '.....', '.....', '00000', '0000.', '00000']);
  // ahora, a distinta altura: la de la izquierda baja e impulsa, la de la derecha sube un piso y vuela sobre los dos huecos
  b.section('Dos alturas').curve({ yaw: -6, pitch: -6 }, 110).map([...f('00000', 2), '000..', '00...', '.....', ...f('..000', 4)]).control(-10);
  b.curve({ yaw: -4, pitch: 7 }, 270).map([...f('00000', 2), '00...', '00.11', '00.1d', '00.11', '.....', '.0000', '.0000', '...00', '00.00', 'i0.0c', '00.00', '.....', '00000', '.0000', '00000']);

  // dos balcones de 6 m: el bote de la caída, a compás, sube al piso 2. Por el otro lado no hace falta
  b.section('Los balcones').aviso('rebote', -20).curve({ yaw: 6, pitch: -5 }, 110).map(f('00000', 5)).gap(20, -2).curve({ yaw: 3, pitch: 7 }, 520).control(100);
  for (const [ds, h] of [[78, 3.6], [98, 6], [118, 6.4]] as const) b.cell(ds, 1, h);
  b.map([...f('00000', 5), '00022', '000k2', '00.22', '.....', '00.k2', '00.II', '.....', ...f('00000', 3)]);
  b.gap(20, -6).map([...f('00000', 5), '22000', '2k0..', '22.00', '.....', '22.00', 'JJ.00', '.....', ...f('00000', 2)]);
  // cresta que se cruza volando y cambiando de lado; al caer se ven las medusas subir y bajar en la cuesta de enfrente, y de camino, la oleada
  b.section('La cresta').curve({ yaw: 0, pitch: 9 }, 100).map([...f('00000', 3), ...f('..000', 3), ...f('...00', 2), '.....', '.....']).curve({ pitch: -12 }, 110).map([...f('000..', 4), '00000']).control(-20);
  b.section('Oleada').claro(320).oleada(60, [{ k: 'taladro', s: 0, carril: 1 }, { k: 'embestida', s: 145, lado: -1 }]).map(f('00000', 2)).curve({ pitch: 7 }, 620).map([...f('00000', 5), '.....', ...f('00000', 3), ...f('000..', 3), ...f('00000', 2)]).control(-110);

  // las medusas: tres campanas, una a cada lado y cada una más abajo: por el centro no hay nada; entre dos, una losa
  b.section('Las medusas');
  [-1, 1, -1].forEach((d, i) => { medusa(57, d * 20, -2.6, (i * 0.37) % 1); if (i) b.cell(57, d * -1, 2); b.gap(110, -5); if (i < 2) b.floor(65, d < 0 ? -2 : -1, d < 0 ? 1 : 2); });
  // la madre está delante, colgada del cielo; se inclina y se va por detrás. Mientras, sus crías, posadas en la pista: por la derecha, por la izquierda, y un salto
  b.section('Viene la madre').curve({ pitch: -5, yaw: 0 }, 240).map(f('00000', 6)).control(-90).map(f('00000', 13)).claro(1000, -380); cria(-200, -1.1, 17); cria(-90, 1.1, 17); b.map(['.....', ...f('00000', 9)]);
  // dentro de ella: una celda, un salto y a correr; se sale por su boca y pasa entera por encima
  b.section('Dentro de la madre', true).map([...f('00000', 9), '.....', ...f('00000', 9)]).curve({ pitch: 0 }, 120).map(f('00000', 6));

  // el duelo más amable de los once: un gesto cada vez. Fase 1, el valle: el núcleo regalado y tres esquivas que acaban en núcleo; entre una y otra, un hueco y un cambio de lado
  b.section('La Reina').duelo({ jefe: 0, trono: { s: -40, y: 57 } }).nucleo(170, 0)
    .gesto(390, { k: 'zarpazo' }).nucleo(392, 0, { h: 3.6 })
    .gesto(760, { k: 'lluvia', carriles: [0, -1, -2], paso: 32 }).nucleo(690, 0)
    .gesto(1130, { k: 'pisoton' }).nucleo(1150, 0, { tras: true });
  b.curve({ pitch: -8 }, 180).m('00000*9').curve({ pitch: 7 }, 260).m('.000.*3 ..... 00000*9 ..000*3 ccccc').curve({ pitch: 0, yaw: -9, roll: -14 }, 180).m('..... 000..*3 0000.*5 00000*8 ..... ..000*3 ..... 0000.*2').curve({ yaw: 0, roll: 0 }, 160).m('0000. 00000*11');
  // Fase 2, las medusas contra ella: en el techo de una campana, fuera de la pista, está la primera placa; la segunda, al final de unas losas que caen
  b.section('Coral contra coral').fase().tira(400, 2.6, { piso: 0.6 }).gesto(505, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(620, -2)
    .gesto(850, { k: 'zarpazo', alta: true }).tira(1080, 2).nucleo(1140, -1); medusa(400, 32, 3, 0.1);
  b.curve({ pitch: -6 }, 140).m('00000*7 ccccc').curve({ pitch: 5 }, 240).m('..... ..000*4 ..... 000..*9 00000*2').m('00000*7 ..... .000.*3').curve({ pitch: 0, yaw: 9, roll: 14 }, 180).m('..... ..000*3 00000*5 ccccc ..... .0000*3').curve({ yaw: 0, roll: 0 }, 160).m('.00.. .xx.0*3 .00.0*6 ..... 000..*3 ..... 00000*4');
  // Fase 3: cae sobre la pista y se le corre por encima. Luego, la salida triunfal: el arco caído hace de rampa y un vuelo largo
  b.section('Por encima de la Reina').fase().m('00000*2 ccccc 00000').remate();
  b.section('El arco', true).m('00000*6').control(-10).m('00000*6').curve({ yaw: 0, pitch: 12 }, 160).map(f('00000', 7)).curve({ pitch: -10 }, 110).map([...f('.000.', 3), '.....', '.....', '.....', ...f('00000', 4)]).control(-70);
  // lo más difícil, con todo aprendido y cuesta arriba, para verlo entero: tiras cortas a un lado y a otro, una cría que se mece y, de campana, a la meta
  b.section('Las hijas').curve({ pitch: 7 }, 480).map(['00000', '.....', ...f('...00', 3), '.....', ...f('.00..', 3), '.....', ...f('...00', 3), '.....', ...f('00...', 3), '.....', ...f('00000', 6)]); cria(-60, 0, 11, 6);
  medusa(57, 0, -2.6, 0); b.cell(57, 0, 2).gap(110, -5).map(f('00000', 10)); cria(-85, -1, 13);
  b.flank(['islet_a', 'coral_fan', 'islet_b', 'glowplant_a'], 22, 48, -10);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
export default mapa as (() => Level) | null;
