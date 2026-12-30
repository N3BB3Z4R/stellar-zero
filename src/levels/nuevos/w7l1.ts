// Espiral (w7l1). Se cuenta así: «corres por los anillos de un planeta, y uno se parte y te lanza a otro». g 38: las cifras de salto son las de MANEJO.md.
// El juguete: la honda. Un arco cóncavo que te aprieta contra el suelo y te suelta por arriba. Sale tres veces: 60 m de vuelo, 150 y 350.
//   metro  sección              con los dedos                                              lo que se ve                              ancho      altura
//      0   Umbral               dos huecos, uno a cada lado                                por debajo del anillo: techo de hielo       5         llano
//    420   Placas que suenan    dejarse caer en la placa y saltar cuando devuelve          placas entre carámbanos; al final, se cruza 5 y 3+2    dos pisos
//   1020   El aro               pasar entre las palas del primero, con un hueco después    tres aros en fila, uno dentro de otro      5          valle
//   1660   El canal             elegir pared mientras todo da la vuelta                    una espiral enorme por dentro              3 + 2      sube 90 m
//   2400   La cornisa           derrapar por dentro: lo de fuera se cae                    el planeta debajo, el borde que se deshace 5 -> 2     arriba
//   3020   La honda             girar antes de la cresta y caer al otro lado, dos veces    arcos rotos en fila                        2 y 3      baja 100 m
//   4000   Silencio             un salto sencillo y mirar                                  el anillo se rompe y se cruza entre placas 5          llano
//   4320   El anillo se parte   correr cuesta arriba por lo que no se ha caído, y volar    un anillo de 400 m, a la izquierda, se abre 5 -> 2     sube y vuela
//   5220   Contra el giro       peralte cerrado con un aro que gira hacia ti y huecos      el segundo anillo, tumbado                 5 a 1      peralte
//   6120   Salida               recta                                                      el planeta detrás de la puerta             5          llano
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Grados por cada 100 m del segundo anillo. */
export const GIRO = 18;
/** Eje de los aros sobre la calzada y largo de sus palas: el decorado los dibuja con estos números. */
export const ARO = { eje: 26, r0: 9, r1: 40 };
/** Aro de lado a lado a `ds` metros del cursor. Sus palas quitan escudo, no matan. `k` lo encoge: los del final se estrechan de uno en uno. */
function aro(b: Kit, ds: number, o: { n?: number; w?: number; beats: number; phase?: number; dir?: 1 | -1; k?: number }) { const k = o.k ?? 1; b.blade(ds, 0, ARO.eje * k, { r: ARO.r1 * k, r0: ARO.r0 * k, n: o.n ?? 4, w: o.w ?? 3.2, beats: o.beats, phase: o.phase ?? 0, dir: o.dir ?? 1 }); b.blades[b.blades.length - 1]!.propio = true; }
/** Aros sin peligro: giran con las palas cortas, por encima del paso. Metro, encogido, sentido y fila de final (rojos). */
export const SUELTOS: { s: number; k: number; dir: 1 | -1; beats: number }[] = [];

export default function espiral(): Level {
  SUELTOS.length = 0; const suelto = (ds: number, k: number, dir: 1 | -1, beats: number) => SUELTOS.push({ s: b.s + ds, k, dir, beats });
  const b = new Kit({ id: 'w7l1', world: 6, index: 18, name: 'Espiral', hint: 'Los aros giran: pasa por donde la pala ya ha pasado.', g: 38, bpm: 123, m2: true });
  b.section('Umbral').curve({ yaw: 5, pitch: -8 }, 60).curve({ pitch: -7 }, 240).map([...f('00000', 7), '.....', ...f('000..', 4), '.....', ...f('..000', 5), ...f('00000', 2), '00000']);
  // la placa verde devuelve casi todo lo que caes: dos seguidas suben un piso. A la derecha, el camino bajo
  b.section('Placas que suenan').curve({ yaw: -4, pitch: 0 }, 140).curve({ pitch: 7 }, 420)
    .map([...f('00000', 4), '.....', ...f('00rr.', 6), '.....', ...f('00000', 3), '.....', ...f('rr.00', 3), '...00', ...f('11.00', 2), '1d...', ...f('11.00', 3), '...00', ...f('00000', 3)]);
  b.section('El aro').curve({ yaw: 4, pitch: -11 }, 130).curve({ pitch: 9 }, 440);
  aro(b, 200, { beats: 48 }); suelto(405, 1, 1, 44); suelto(580, 1, 1, 38);
  b.map([...f('00000', 15), '.....', ...f('0000.', 3), ...f('00000', 2), '.....', ...f('.0000', 2), ...f('00000', 2), '.....', ...f('00000', 5)]);
  // el canal: la pista da una vuelta entera mientras sube. Dos tiras y los huecos a destiempo
  b.section('El canal').curve({ yaw: 0, pitch: 9, roll: 0 }, 120).map(f('00000', 4)); { const l = b.keys[b.keys.length - 1]!; b.r0 += 360; b.keys.push({ ...l, s: b.s + 80 }, { s: b.s + 660, yaw: 0, pitch: 9, roll: b.r0 }); }
  b.map([...f('00000', 2), ...f('00.00', 2), '.....', ...f('...00', 2), ...f('00.00', 4), '00.##', '00.00', '.....', '0c.00', ...f('...00', 2), ...f('00.00', 3), ...f('00...', 2), '.....', ...f('00000', 2), '.....', ...f('00000', 7)]);
  // arriba del todo, curva cerrada a la izquierda: empuja hacia fuera, y lo de fuera se cae al pisarlo
  b.section('La cornisa').curve({ yaw: 0, pitch: -5 }, 160).map(f('00000', 6)).curve({ yaw: -22, pitch: -7, roll: 10 }, 120).curve({ pitch: 5 }, 330)
    .map([...f('00000', 3), ...f('000xx', 5), '000..', '.....', ...f('00xxx', 4), '0c...', '00...', '.....', ...f('..0ee', 3), '.....', ...f('00eee', 2), ...f('00000', 2)], { delay: 0.45 });
  // la honda: cresta, caer al otro lado, y otra vez
  b.section('La honda').curve({ yaw: 0, pitch: 5, roll: 0 }, 140).map([...f('00000', 4), '.0000', '.....', ...f('000..', 3), '00...']);
  b.curve({ yaw: 3, pitch: -16 }, 110).curve({ pitch: 1 }, 290).map([...f('00...', 3), ...f('.....', 2), ...f('...00', 6), '.....', ...f('00000', 3), '0000c', ...f('00000', 3)]);
  b.curve({ yaw: -3, pitch: -18 }, 110).curve({ pitch: 2 }, 300).map([...f('...00', 3), ...f('.....', 2), ...f('00...', 7), ...f('00.00', 1), ...f('00000', 1), '00...', 'c0...', ...f('00000', 4)]);
  b.section('Silencio', true).curve({ yaw: -14, pitch: -4, roll: -5 }, 160).map([...f('00000', 3), ...f('s0000', 4), '0000c', '.0000', '.....', ...f('0000.', 3), ...f('00000', 3)]);
  // el anillo grande: un arco que sube 80 m. Los trozos se sueltan por delante, dos segundos antes de llegar; lo que queda es el camino
  b.section('El anillo se parte').curve({ yaw: -13, pitch: 2 }, 180).curve({ yaw: 0, pitch: 16, roll: 0 }, 380).map([...f('00000', 2), '0000.', '000..', '000..']);
  const cae = (r: string, delay: number) => { for (const q of r.matchAll(/v+/g)) b.put(0, 20, q.index - 2, q.index + q[0].length - 3, { trigger: { type: 'losa', dist: 250, dur: 1, dy: 0, delay } }); b.map([r.replaceAll('v', '.')]); };
  for (const [i, r] of ['0000v', '000vv', '000vv', '00vvv', 'vvvvv', 'v0000', 'vv000', 'vvv00', 'vvvvv', 'vvvvv', '000vv', '00vvv', '0cvvv', 'vvvvv', 'vvv00', 'vvv00', 'vvvvv', 'v0000'].entries()) cae(r, 0.1 + (i % 3) * 0.2);
  b.map(f('.0000', 3)).floor(60, 0.5, 1.5, { up: 9 }); b.cell(-25, 1, 2);
  // tres segundos de vuelo hasta el otro anillo
  b.y -= 46; b.curve({ pitch: -9 }, 200).gap(100).map([...f('00...', 4), ...f('00.00', 2), '##.00', '00.00', '00.00', 'c0.00', '.....']).section('Contra el giro').curve({ yaw: GIRO, pitch: -2, roll: 14 }, 160);
  b.map([...f('00000', 4)]); const g0 = b.s;
  b.map([...f('00000', 5), '.....', ...f('0000.', 4), '.....', '.....', '..000', '..000', '..00c', '.....', ...f('00...', 2), '.....', ...f('00000', 5), '.....', '.....', ...f('00...', 3), '.....', ...f('..00.', 2), '.....', '00...', '0c...', '.....', '.....', ...f('00000', 4)]);
  b.s = g0; aro(b, 70, { beats: 34, phase: 0.12, dir: -1 }); suelto(155, 0.92, -1, 32); suelto(465, 0.84, -1, 30); suelto(785, 0.76, -1, 40); b.press(145, -2, 0, { beats: 4 }); b.s = g0 + 41 * 20;
  b.section('Salida', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 140).map(f('00000', 11));
  const en = (n: string) => b.sections.find((q) => q.name === n)!.s, H = en('La honda'), S = en('Silencio'), A = en('El anillo se parte'), G = g0;
  for (const s of [370, 1000, en('El canal') + 10, en('La cornisa') - 80, H + 10, H + 460, A + 10, G - 60, G + 385]) b.control(s - b.s);
  b.claros.push([S + 60, G - 60]);
  // cuatro ataques: un ariete a la salida del canal y una barrera al entrar en la cornisa; en el fondo de la honda, otro ariete por la derecha y un taladro por la izquierda
  b.oleada(-b.s, [{ k: 'embestida', s: en('La cornisa') - 70, lado: 1 }, { k: 'barrera', s: en('La cornisa') + 85, libre: 2 }, { k: 'embestida', s: H + 460, lado: 1 }, { k: 'taladro', s: S - 70, carril: -1 }]);
  b.sections.sort((p, q) => p.s - q.s);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
