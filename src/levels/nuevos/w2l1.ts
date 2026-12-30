// Escarcha: en el hielo se gira medio segundo antes. Se cuenta así: «un rompehielos parte la pista, te sube por el hielo que levanta y lo cruzas por dentro».
// El sitio: mar helado al amanecer, con el oleaje congelado a media ola; por debajo nada una ballena. Todo lo que no es hielo (mate, seco) agarra; el hielo brilla y resbala.
//  metro  sección            con los dedos                                            se ve                                         ancho · altura
//      0  Primera luz        dos huecos y un cambio de lado, en seco                  el sol en el horizonte, la sombra que adelanta   5 · a ras
//    400  Espejo             primer hielo, y dos placas rotas que hacen de rampa       la ballena justo debajo                          5 y 3 · valle
//   1000  Ola helada         EL JUGUETE (1): la cresta lanza, se cae al otro lado      una ola congelada con su labio                   2-3 · cresta de 15 m
//   1400  La bahía           peralte a la derecha; por dentro, hielo e impulso         el témpano gigante, que se rodea                 5 · tumbado
//   2000  Témpanos           losas que se hunden al pisarlas, en diagonal              agua negra entre placas                          2 · se hunde detrás
//   2500  Ola grande         EL JUGUETE (2) y una viga de un carril                    la segunda ola, el doble                         1-2 · cresta de 25 m
//   3000  Silencio           nada: se mira                                            el rompehielos viene de frente                   5 · llano
//   3300  La placa           la pista se parte y sube contigo encima                  la proa, encima                                  5 a 3 · sube 18 m
//   3600  Por la brecha      cuesta de hielo hasta el casco, y la bodega por dentro    máquinas, cuadernas, vapor                       3-5 · un barco de alto
//   4150  Por la popa        EL JUGUETE (3): tres segundos de vuelo                    la estela negra, abajo                           2 · cae 50 m
//   4650  La estela          islas a la izquierda y témpanos a la deriva               agua abierta y hielo roto                        2-3 · tumbado
//   5150  El último hielo    todo a la vez: hielo en bajada, cresta y diagonal         la ballena salta por encima                      5 a 2 · cresta
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r), deriva = (amp: number, beats: number, phase = 0) => ({ axis: 'x' as const, amp, beats, phase, shape: 'sine' as const });
/** Lo que sube la placa y en cuánto. */
export const PLACA = { dy: 18, dur: 2.2, len: 300 };

export default function w2l1(): Level {
  const b = new Kit({ world: 1, g: 38, bpm: 110, m2: true, id: 'w2l1', index: 3, name: 'Escarcha', hint: 'En el hielo se gira medio segundo antes: suelta la flecha pronto y corrige con la contraria.' });
  b.section('Primera luz').curve({ yaw: 3, pitch: -6 }, 60).curve({ pitch: 6 }, 340).map([...f('00000', 6), '.....', ...f('000..', 4), '.....', ...f('..000', 4), '...00', ...f('00000', 3)]);
  // el hielo se estrena a todo lo ancho; luego pide irse a un lado antes de que se acabe. La orilla seca es la línea segura
  b.section('Espejo').curve({ yaw: -4, pitch: 1 }, 160).curve({ pitch: 7 }, 440)
    .map([...f('00000', 3), ...f('eeeee', 4), ...f('eee.0', 3), '.....', ...f('..000', 3), ...f('00000', 2), ...f('0.eee', 3), '0.eec', '0.eee', '.....']);
  // dos placas rotas que asoman inclinadas: cada una es una rampa que deja en la siguiente, al otro lado; el hueco, sin caída, para que ni a fondo se pase rodando
  b.floor(34, -2, 0, { up: 1 }).gap(36).floor(50, 0, 2, { up: 2 }).gap(0, -4).map([...f('..000', 2), ...f('00000', 2)]);
  b.section('Ola helada').curve({ yaw: 0, pitch: -10 }, 110).curve({ pitch: 5 }, 310).map([...f('000..', 3), ...f('.....', 2), ...f('...00', 6), ...f('00000', 3), '..000', '.....', '00...', '0c...', ...f('00000', 3)]);
  // a la derecha, unos 150°: por dentro, hielo con impulso; por fuera, seco y con dos huecos
  b.section('La bahía').curve({ yaw: 26, pitch: 3, roll: 14 }, 120)
    .map([...f('00000', 3), ...f('000.e', 3), '000.c', '000.e', '.....', ...f('000.e', 2), ...f('000.i', 2), ...f('000..', 2), '.....', ...f('0000.', 3), ...f('00...', 5), '.....', ...f('00000', 3)])
    .curve({ yaw: 2, pitch: 0, roll: 0 }, 130).map(f('00000', 3));
  b.put(-225, 80, 1.5, 1.5, { w: 12, motion: deriva(3, 12) }); b.cell(-185, 1.5); // un témpano suelto a la derecha: quien se sube, coge la celda
  // placas sueltas: se hunden al pisarlas, siempre la siguiente al otro lado
  b.section('Témpanos').curve({ pitch: 7 }, 420).map(['xxx..', 'xxx..', '.....', ...f('..xxx', 3), '.....', ...f('xx...', 3), '.....', '..xx.', '..xx.', '..xc.', '.....', ...f('...xx', 3), '.....', ...f('00...', 3), ...f('00000', 2)]);
  b.section('Ola grande').curve({ yaw: -3, pitch: -13 }, 110).curve({ pitch: 10 }, 370).map([...f('...00', 3), ...f('.....', 2), ...f('00...', 6), ...f('ee...', 2), 'eee..', '..e..', ...f('..0..', 3), '..c..', '..0..', '.....', ...f('00000', 3)]);
  b.section('Silencio', true).curve({ yaw: 0, pitch: 0 }, 160).map(f('00000', 13));
  // la placa: sube con lo que lleve encima y se deshace por detrás
  b.section('La placa'); const s0 = b.s;
  for (let i = 0; i < 15; i++) { const pieza = (a: number, c: number, delay: number) => b.put(i * 20, 20, a, c, { trigger: { type: 'losa', dist: i * 20 + 1, dur: PLACA.dur, dy: -PLACA.dy, delay } }), d = 1.6 + i * 0.4;
    if (i < 5) pieza(-2, 2, d); else if (i === 5) continue; else if (i < 9) pieza(0, 2, d); else if (i === 9) continue; else pieza(-2, 0, d + 1); }
  b.put(-20, 340, -30, -30, { y: b.y - 20 }).propio = true; // nadie la ve: baja la altura a la que se da la caída por perdida, que con la placa subiendo quedaba por encima del suelo
  b.s = s0 + PLACA.len; b.y += PLACA.dy;
  // el hielo que levanta la proa: placas que saltan del mar cuando embiste, y por ellas se entra al casco
  b.section('Por la brecha').curve({ pitch: 11 }, 80); const placa = (ds: number, len: number, a: number, c: number, surf: 'escarcha' | 'normal' = 'escarcha') => b.put(ds, len, a, c, { surf, trigger: { type: 'arrive', dist: 460, dur: 0.8, from: [0, -26] } });
  placa(20, 40, -2, 0, 'normal'); placa(60, 60, -2, 2); placa(120, 60, 0, 2); b.s += 130; b.curve({ pitch: 0 }, 110); b.s += 50; // la cuesta afloja antes de la boca: desde ella se ve la bodega
  b.map(f('00000', 2));
  b.section('La bodega').map([...f('00000', 4), ...f('00.11', 2), '00.1d', '.....', ...f('00...', 3), '.....', ...f('..000', 4), '.....', ...f('000..', 2)]);
  b.press(-110, 1, 2, { beats: 4 }); b.press(-30, -2, -1, { beats: 4, phase: 0.5 }); // los pistones de la máquina: el carril de en medio, siempre libre
  { const k = b.blocks.find((q) => q.role === 'press')!; k.th -= 2.8; k.y0 -= 2.8; k.y1 -= 2.8; } // el primero, fino: grueso, al subir tapaba el carril y el cartel
  b.section('Por la popa').curve({ pitch: 9 }, 140).map([...f('00000', 2), ...f('0000.', 2), ...f('000..', 1), ...f('0i...', 2)]).floor(60, -1.5, -0.5, { up: 9 }); b.cell(-30, -1, 2);
  b.y -= 66; b.curve({ pitch: -8 }, 200).gap(100).map(f('...00', 10)).curve({ yaw: -20, pitch: 3, roll: -12 }, 200);
  b.section('La estela').map(['...00', '...c0', ...f('00000', 3), '.....', ...f('.00..', 3), '.....', ...f('...00', 4), '.....']);
  // dos témpanos a la deriva en el agua que abrió el barco: van y vienen, y el medio de cada uno siempre está
  b.put(0, 45, -1, -1, { w: 16, motion: deriva(4, 12) }); b.put(62, 38, -1, -1, { w: 16, motion: deriva(4, 12, 0.5) }); b.s += 100; b.cell(-20, -1); b.map(['.....', ...f('..00.', 3), ...f('00000', 2)]);
  b.section('El último hielo').curve({ yaw: 0, pitch: 5, roll: 0 }, 140).map(f('00000', 5))
    .curve({ pitch: -7 }, 130).curve({ pitch: 3 }, 440).map([...f('000..', 3), ...f('.....', 2), ...f('.eeee', 8), '.....', ...f('eee..', 3), '.....', ...f('...ee', 3), '.....', ...f('.ee..', 3), '.....', ...f('..000', 2)]);
  b.cell(-450, 0); // la que salva a quien llega justo
  b.section('Meta', true).curve({ pitch: 0 }, 120).map(f('00000', 11));
  for (const s of [410, 1470, 2060, 3060, 3800, 4640, 5290]) b.control(s - b.s);
  // tres oleadas: tras la primera ola, el carril de fuera y el hielo de la bahía; en la estela, una barrera
  b.oleada(-b.s, [{ k: 'taladro', s: 1820, carril: 2 }, { k: 'embestida', s: 1990, lado: 1 }, { k: 'barrera', s: 4775, libre: 2 }]);
  b.claros.push([3130, 4720], [5300, 6080]);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
