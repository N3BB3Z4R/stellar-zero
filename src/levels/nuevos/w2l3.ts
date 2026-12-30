// Cascos varados (w2l3): «vas corriendo por dentro de un barco y el barco vuelca contigo dentro: la pared pasa a ser suelo».
// Una cueva de hielo azul con barcos enteros atrapados. Regla del mapa: DONDE ENTRA LUZ NO HAY TECHO. Bajo techo, toque corto; bajo una escotilla, salto entero.
// Juguete: entrar volando por la brecha de un casco. Tres veces: un pesquero, el transatlántico y, con todo volcado, salir por su costado.
// 1 La grieta        (0-380)     valle de cinco carriles, dos huecos anchos; hielo a los dos lados y el primer barco colgado en la salida
// 2 La brecha        (380-820)   cresta amable: se gira o se salta, y se cruza en el aire el pesquero partido
// 3 El carguero      (820-1480)  por la bodega, techo a 3,4 m: toque en lo oscuro, entero bajo la escotilla, un cambio de lado en cada mitad
// 4 La hélice        (1480-1940) peralte a la derecha alrededor de una hélice de 70 m; por fuera, placas que se rompen; por dentro, una tira para derrapar
// 5 Cubiertas        (1940-2780) tres alturas: escalera de cubiertas, balcón de 6 m, y cresta que mete por la proa del transatlántico
// 6 Sala de máquinas (2780-3120) cuesta abajo entre cilindros parados: eslalon rodando, sin huecos
// 7 El vuelco        (3120-3880) silencio, crujido, balcón de 4 m con el casco girando alrededor; se cae en la pared, y sus portalones son los huecos
// 8 El costado       (3880-4620) el costado hace de rampa: vuelo de 250 m sobre la cueva entera
// 9 Quijada de Hielo (4620-8100) duelo en tres fases sobre el lago que se rompe: un hueco de lado a lado tras cada golpe, y el primero bajo un barco quilla arriba (otra vez techo: toque corto); y la salida al aire libre
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Metros que necesita el decorado (src/decorado/w2l3.ts): los rellena el propio mapa. */
export const BARCOS = { pesquero: [0, 0], carguero: [0, 0], helice: [0, 0], liner: [0, 0], vuelco: [0, 0], cae: 0, sale: 0, duelo: 0, deshielo: [0, 0], techos: [] as [number, number][], quilla: [0, 0] };
/** Alto del techo de la bodega: un salto entero lo roza, un toque pasa. */
const BAJO = 3.4, EJE = 17, COSTADO = 21;
/** Eje del vuelco, en metros sobre la cubierta vieja, y distancia de él a la pared que será suelo. */
export const CASCO = { EJE, COSTADO, BAJO };

function mapa(): Level {
  const b = new Kit({ world: 1, g: 38, bpm: 110, m2: true, id: 'w2l3', index: 5, name: 'Cascos varados', hint: 'Bajo techo, toque corto. Donde entra luz no hay techo: salto entero.' }), W = BARCOS; W.techos = [];
  const techo = (s0: number, s1: number, y: number) => { const q = b.put(s0 - b.s, s1 - s0, -2.2, 2.2, { y: y + 100, th: 100, role: 'roof' }); q.propio = true; };
  /** Techo bajo de `s0` a `s1`: baja en 60 m desde donde un salto no llega, para que el canto roce y no mate. */
  const bajo = (s0: number, s1: number, y: number) => { for (let i = 0; i < 12; i++) techo(s0 + i * 5, s0 + i * 5 + 5, y + BAJO + 1.2 * (1 - i / 12)); techo(s0 + 60, s1, y + BAJO); return [s0, s1] as [number, number]; };
  /** Obstáculo de máquina: lo dibuja el decorado. */
  const maquina = (ds: number, len: number, a: number, z: number, h: number) => { b.put(ds, len, a, z, { y: b.y + h, th: h, role: 'wall' }).propio = true; };

  // hielo limpio donde el suelo es la cueva o el lago; nieve en crestas y a la salida; chapa dentro de los barcos
  b.firme = 'hielo'; b.section('La grieta').curve({ yaw: 5, pitch: -4 }, 40).curve({ pitch: 6 }, 360).aviso('toque', 90)
    .map([...f('00000', 7), '.....', ...f('000..', 4), '.....', ...f('..000', 3), ...f('00000', 2), '..000']);
  // la primera cresta, la más amable: a un lado cae lejos, al otro se salta
  b.firme = undefined; b.section('La brecha').curve({ yaw: -3, pitch: -14 }, 110).curve({ pitch: -7 }, 330); W.pesquero = [b.s + 52, b.s + 118];
  b.map([...f('..000', 3), ...f('.....', 2), ...f('000..', 6), ...f('00000', 2), '...00', '...0c', '...00', '.....', ...f('00000', 5)]).control(-70);

  // la bodega: un valle suave, que es lo que deja ver los huecos desde la entrada
  b.section('El carguero').curve({ yaw: 0, pitch: -8 }, 60).curve({ pitch: 6 }, 560); { const s = b.s, y = b.y, R = 20; W.carguero = [s + 10, s + 590];
    b.map([...f('00000', 5), '.....', ...f('00000', 4), '.....', '.....', ...f('00000', 4), '000..', '000..', '.....', ...f('..000', 4), '.....', ...f('000..', 3), '0c0..', '.....', '.....', ...f('00000', 3)]);
    W.techos.push(bajo(s + 1 * R, s + 8.4 * R, y), bajo(s + 15.4 * R, s + 24.6 * R, y)); }

  // a la derecha: empuja a la izquierda, donde está lo ancho y lo que se rompe
  b.firme = 'hielo'; b.section('La hélice').curve({ yaw: 24, pitch: 1, roll: 9 }, 120).control(0).puerta(46); W.helice = [b.s + 40, b.s + 460];
  b.map([...f('00000', 4), ...f('000.0', 3), '000.c', '.....', ...f('00000', 2), ...f('.00.0', 2), '.00.i', '.....', ...f('00000', 2), '000.0', '000.c', '.....', ...f('00000', 3)]);

  b.firme = undefined; b.section('Cubiertas').curve({ yaw: 0, pitch: 7, roll: 0 }, 140)
    .map([...f('00000', 3), ...f('00.11', 4), '.....', ...f('11.00', 2), '1d.00', ...f('11.00', 2), '.....', ...f('00000', 3)]).control(-34);
  b.gap(24, -8).curve({ pitch: 4 }, 120).map([...f('00000', 4), '.....', ...f('00000', 8)]); /* las plumas del barco siguen con su carga colgada, y barre media cubierta */ b.crane(-150, 1.1, { amp: 0.9, beats: 8, h: 4, shape: 'dwell' }).crane(-60, -1.1, { amp: 0.9, beats: 8, phase: 0.5, h: 4, shape: 'dwell' }).cell(-105, 0);
  // la segunda brecha: la cresta mete en el transatlántico por la proa
  b.section('Por la proa').curve({ pitch: -17 }, 110); W.liner = [b.s + 66, 0];
  b.map([...f('..000', 3), ...f('.....', 2), ...f('000..', 7)]).curve({ pitch: -13 }, 120);

  b.section('Sala de máquinas'); { const s = b.s; b.map(f('00000', 17)); const at = (m: number, a: number, z: number, h = 14) => maquina(s + m - b.s, 7, a, z, h);
    b.control(s + 24 - b.s); at(100, -2, -1); at(195, 1, 2); at(195, -2, -2); at(290, 0, 0); }
  // silencio: 160 m limpios y rectos, con la nave del barco entera delante
  b.section('El vuelco', true).curve({ pitch: 0 }, 130).control(30).map([...f('00000', 9)]); W.cae = b.s;
  b.y -= COSTADO - EJE; /* 4 m y 54: a 62 se llega saltando, y a 110 rodando no */ b.map(['.....'], { row: 54 }).curve({ pitch: 8 }, 380); const v0 = b.s, i0 = b.blocks.length;
  b.map([...f('00000', 7), '0.0.0', '0.0.0', ...f('00000', 2), '.....', ...f('00.00', 2), '00...', '00...', '.....', ...f('...00', 3), '.....', ...f('0.0.0', 2), ...f('00000', 2)]); W.vuelco = [v0, b.s]; for (const q of b.blocks.slice(i0)) q.propio = true;

  // el costado: tres segundos de vuelo hacia la cueva
  b.section('El costado').curve({ pitch: 10 }, 140).map([...f('00000', 3), ...f('0000.', 2), ...f('000..', 2), 'ii...']).floor(60, -1.5, -0.5, { up: 9 }).cell(-30, -1, 2); W.sale = b.s; W.liner[1] = b.s;
  b.curve({ pitch: -9 }, 200).gap(100, -46).map([...f('.0000', 4), ...f('..000', 3)]).control(-40).curve({ pitch: 4 }, 260)
    .map([...f('.00..', 4), '.....', ...f('..00.', 3), '..0c.', '.....', ...f('00...', 3), ...f('00000', 4)]);

  // el duelo, sobre el lago helado. Fase 1: el regalo y tres esquivas que acaban en núcleo. El lago se rompe detrás de cada golpe: se cambia de lado al saltar, y a mitad de peralte hay que hacerlo por debajo de un barco quilla arriba
  b.firme = 'hielo'; b.section('Quijada de Hielo'); W.duelo = b.s; b.duelo({ jefe: 1 }).nucleo(170, 0)
    .gesto(390, { k: 'lluvia', carriles: [0, -1, -2], paso: 32 }).nucleo(320, 0)
    .gesto(770, { k: 'zarpazo' }).nucleo(772, 0, { h: 3.6 })
    .gesto(1160, { k: 'pisoton' }).nucleo(1180, 0, { tras: true });
  W.quilla = bajo(b.s + 862, b.s + 1000, b.y); b.curve({ pitch: -7 }, 160).m('00000*4 ..... 00000*3').curve({ pitch: 6 }, 260).m('.000.*5 .0000*4 00000*8 ccccc').curve({ pitch: 0, yaw: -10, roll: -14 }, 180).m('.xxx.*4 ..... ..000*4 00000*8 000..*3 ..... ..00.*3').curve({ yaw: 0, roll: 0 }, 160).m('.000.*4 00000*7 ..... 000..*3');
  // Fase 2: las dos placas que le tiran encima el barco colgado: una por arriba, otra por la viga de la izquierda
  b.firme = undefined; b.section('Bajo el casco colgado').fase().tira(400, -1.5, { piso: 2 }).gesto(500, { k: 'zarpazo', alta: true }).nucleo(600, 2)
    .gesto(790, { k: 'lluvia', carriles: [0, 1], paso: 50 }).tira(1070, 2).nucleo(1130, -1);
  b.curve({ pitch: -6 }, 140).m('00000*4 ..... 0000.*3').curve({ pitch: 5 }, 240).m('11000*5 ..000 22000*8 ..000*2').m('00000*7 .000.*4').curve({ pitch: 0, yaw: 10, roll: 14 }, 180).m('00000*8 ccccc .0000*4').curve({ yaw: 0, roll: 0 }, 160).m('.00.. .xx.0*3 .00.0*6 00000*3 ..... 00.00*2 ..... .0000*3 ..... 00000*2');
  b.firme = 'hielo'; b.section('El remate').fase().m('00000*2 ccccc 00000').remate();
  // fuera: la boca de la cueva, un último salto y el amanecer
  b.firme = undefined; b.section('Aliento', true).m('00000*8').control(-90);
  // lo más difícil, y ya sin él: el lago se parte del todo y solo quedan témpanos, con la boca de la cueva soplando de lado
  b.firme = 'hielo'; b.section('El deshielo').curve({ pitch: -7 }, 100).curve({ pitch: 7 }, 420); W.deshielo = [b.s, 0];
  b.map([...f('00000', 3), '.....', ...f('.00..', 3), '.....', ...f('...00', 3), '.....', '.....', ...f('.00..', 4), '.....', ...f('00...', 2), '0c...', '.....', ...f('.00..', 3), ...f('00000', 3)]); W.deshielo[1] = b.s;
  b.firme = undefined; b.section('La salida').control(-30).curve({ pitch: -9 }, 110).m('000..*3 .....*2 ..000*5').curve({ pitch: 0 }, 160).m('00000*13');

  // antes del segundo 15 nada; la hélice y las cubiertas
  b.oleada(-b.s, [{ k: 'taladro', s: W.helice[1] + 60, carril: 2 }]);
  b.claros.push([W.pesquero[0]! - 160, W.carguero[1]! + 60], [W.liner[0]! - 200, W.duelo]);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
export default mapa as (() => Level) | null;
