// Mundo 1: Arrecife de nubes (g 38, 110 ppm). Carriles que se acaban, pisos a los que se sube saltando y el primer rebote.
// Rejilla de cinco carriles: ver Kit.map(). Cada fila son 20 m, un tercio de segundo a 60 m/s.
import { Kit, type Meta } from './kit.ts';
const M = { world: 0, g: 38, bpm: 110 };
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint' | 'm2'>) => new Kit({ ...M, ...m });
/** Repite una fila. */
const f = (r: string, n: number) => Array<string>(n).fill(r);

/** Primer rebote, con el manejo nuevo: hueco, salto que se mide, rebote que abre el piso alto, cresta que lanza y carrera sobre el lomo del leviatán. Guion en tools/ref/plan/MAPA1.md */
export function w1l1() {
  const b = lv({ id: 'w1l1', index: 0, name: 'Primer rebote', hint: 'Toque, salto corto; mantener, salto largo. Pulsa otra vez en lo alto del botecito y volarás más.', m2: true });
  // el mapa va por valles largos: desde el borde de cada uno se ve la frase entera colgada enfrente. Entre valle y valle, una cresta o un balcón
  b.section('Despegue').aviso('toque').curve({ yaw: 4, pitch: -3 }, 140).map([...f('00000', 4), ...f('i000i', 2), ...f('00000', 4)]);
  // un hueco recto, otro en escalera (a cada carril le toca en su momento) y uno el doble de largo antes de la primera cresta
  b.section('El primer hueco').control(400).aviso('mantener', 190).curve({ pitch: 9 }, 440).map([...f('00000', 4), '.....', '00000', ...f('.000.', 4), '.0000', '0.000', '00.00', '000.0', '0000.', ...f('00000', 2), '.....', '.....', ...f('00000', 2), ...f('..000', 2)]);
  b.curve({ yaw: -7, pitch: -9 }, 110).map([...f('..000', 3), '.....', '.....', ...f('000..', 5)]); for (const [ds, c] of [[-260, -2], [-150, 2], [-40, -2]] as const) b.cell(ds, c); // tres celdas en zigzag: enseñan el cambio de lado antes de pedirlo
  // izquierda, losas largas; derecha, islas cortas con celdas: a fondo, un toque basta y el salto entero se pasa
  // la última fila de dos islas impulsa: quien la pisa y mide el salto siguiente va por delante. Nada cruza por delante mientras se elige lado
  b.section('Mide el salto').claro(610, -160).aviso('rebote', 330).curve({ pitch: 8 }, 400).map([...f('00000', 3), ...f('00.00', 2), '00...', '00.00', '...0c', '00.ii', '00...', '00.00', '00.c0', '...ii', '00...', '00.00', '00.0c', '00.00']).curve({ yaw: 9, pitch: -3 }, 80).map(['.....', '00.00', '00000']);
  // terrazas: caer de alto da un rebote grande. La primera lo enseña con un arco de celdas; la segunda y la tercera abren el piso 2. Por la izquierda se pasa sin rebotar
  b.section('El rebote').map(f('00000', 2)).gap(20, -6).curve({ pitch: 7 }, 620).control(34);
  for (const [ds, h] of [[78, 3.6], [98, 6], [118, 6.4]] as const) b.cell(ds, 1, h);
  b.map([...f('..000', 4), ...f('00000', 3), '.....', ...f('.0000', 3)]).gap(20, -6).control(254).map([...f('00000', 5), '00022', '000k2', '...22', '.002k', '.00JJ', '.....', ...f('00000', 4), '000..', '0..22', '0..k2', '...22', '00.JJ', '00.II', '00.II', '.....']);
  // cresta: a fondo la nave despega sola y vuela el hueco; el suelo sigue a un lado: hay que girar antes
  b.section('La cresta').curve({ yaw: 0, pitch: 9 }, 100).map([...f('00000', 3), ...f('000..', 3)]).curve({ pitch: -13 }, 110).map([...f('000..', 3), '.....', '.....', ...f('..000', 7), '.....', '.000.', '00000']);
  b.section('Respiro', true).claro(420, -140).control(60).curve({ yaw: 6, pitch: -6 }).map([...f('00000', 3), '00c00', ...f('00000', 2)]);
  // la calzada se cierra a un lado y a otro mientras la curva empuja hacia fuera
  b.section('Tijera').curve({ yaw: 16, pitch: 0 }, 160).map(['00000', ...f('..000', 3), '...00', '...0c', '.....', '..000', '.000.', ...f('000..', 2), '00...', 'c0...', '.....', ...f('000..', 4), '#00..', '00000', '.....']).curve({ yaw: -16, pitch: 5 }, 160);
  b.map(['00000', '..000', '..000', '..0##', ...f('..000', 2), '.....', ...f('..000', 2), '.000.', '.....', '.000.', '000..', '000..']).curve({ yaw: 0, pitch: 7 }, 60).map(f('00000', 3)).control(-30);
  // el lomo: una vértebra cada 160 m. A fondo se vuela de cresta en cresta, y la placa siguiente está al otro lado
  b.section('El lomo'); b.lomo = [b.s, b.s];
  // se cae en placas de tres carriles, pero la cresta solo tiene dos, por fuera: hay que abrirse para saltar y volver
  const V = [['00000', '000..', '..000'], ['..000', '...00', '000..'], ['000..', '00...', '..000'], ['..000', '...00', '000..'], ['000..', '00...', '..000'], ['..000', '...00', '00...'], ['00...', '00...', '..000'], ['..000', '...00', '000..']];
  for (let i = 0; i < 8; i++) {
    const [sube, cima, cae] = V[i]!; b.curve({ pitch: 7, yaw: [4, 8, 4, -4, -8, -6, 2, 6][i] }, 60).map([sube!, sube!, cima!]);
    // las tres últimas aprietan: una fila menos de cima y el doble de hueco. Tras la cuarta se guarda la partida
    const con = cima!.replace(/0(?=[^0]*$)/, i % 3 === 1 ? 'c' : '0'); b.curve({ pitch: -8 }, 60).map(i < 5 ? [cima!, con, '.....', cae!, cae!] : [con, '.....', '.....', cae!, cae!]); if (i === 3) b.control(-14);
  }
  // la cola: islas cada vez más estrechas que se mecen a compás, en un valle para verlas venir desde arriba
  b.section('La cola').curve({ yaw: 0, pitch: 8 }, 460); const lado = (amp: number, phase: number) => ({ axis: 'x' as const, amp, beats: 8, phase, shape: 'sine' as const });
  b.map([...f('000..', 4), '.000.']).control(-52).gap(40).floor(64, -1, 0, { motion: lado(2.5, 0.1) }).gap(30).floor(68, 0, 0, { w: 12, motion: lado(4.5, 0.35) }).gap(40).floor(68, 0, 0, { w: 11, motion: lado(5, 0.6) }); b.cell(-30, 0); b.gap(30).floor(90, 0, 0, { w: 13 }).control(-12);
  // la punta de la cola: el animal acaba al pie de la última cresta y levanta las dos aletas; se sube por el medio y se vuela a la meta, que está a un lado, sin nadie delante
  b.section('Salto final').claro(400, -30).gap(36).curve({ pitch: 11 }, 60).map(['.000.', ...f('00...', 3)]).curve({ pitch: -16 }, 90).map([...f('00...', 3), ...f('.....', 3), ...f('..000', 4), ...f('00000', 2)]); b.lomo![1] = b.s - 355; b.curve({ yaw: 0, pitch: 0 }, 160).map(f('00000', 6));
  for (const ds of [-900, -700]) b.arch('coral_arch', ds, 2.4);
  b.flank(['islet_a', 'coral_fan', 'islet_b', 'glowplant_a'], 24, 46, -10);
  return b.build();
}
/** El de antes, fuera de la lista: solo para comparar. */
export function w1l1_antes() {
  const b = lv({ id: 'w1l1', index: 0, name: 'Primer rebote', hint: 'Al caer, la nave da un botecito. Pulsa salto en lo alto del botecito y volarás más.' });
  // la calzada se va quedando sin carriles: primero a la izquierda, luego a la derecha
  b.section('Despegue').map([...f('00000', 8), ...f('000..', 4), ...f('00000', 2), ...f('..000', 4), ...f('00000', 2), ...f('.000.', 3)]).curve({ yaw: 6 });
  b.map(['.....', ...f('.000.', 4), '.....', ...f('.0c0.', 1), ...f('.000.', 4)]);
  // primer piso: se sube de un salto y se cae al salir; la caída da el rebote
  b.atajo('trampolin', -11, { ds: 24, xs: [-10], w: 12 });
  b.section('Escalones').map([...f('00000', 3), ...f('01110', 5), ...f('00000', 4), ...f('11.00', 5), ...f('11.0.', 2), ...f('00000', 3)]); b.curve({ yaw: -8, pitch: -4 });
  b.section('Elige camino').map([...f('0.0.0', 4), '0.c.0', ...f('0.0..', 3), ...f('000..', 3), ...f('0000.', 2), ...f('00000', 2), ...f('...00', 4), '...0c', ...f('.0000', 3)]);
  b.rest('Respiro', 100);
  // tres pisos: abajo se pasa siempre; arriba hay celdas para quien encadena rebotes
  b.section('El rebote').map([...f('00000', 2), ...f('00.11', 4), ...f('00.22', 1), ...f('00.2k', 4), ...f('00...', 1), ...f('00000', 4), ...f('11.00', 4), ...f('22.00', 1), ...f('k2.00', 4), ...f('...00', 1), ...f('00000', 3)]);
  b.section('Tijera').curve({ yaw: 9, pitch: -2 }).map([...f('.0000', 3), ...f('..000', 3), ...f('.000.', 3), ...f('000..', 3), ...f('00...', 2), '.....', ...f('000..', 4), ...f('00000', 2)]);
  b.rest('Respiro', 100, 0);
  b.section('Cascada').curve({ yaw: -6, pitch: -9 }).map(f('.000.', 2));
  for (let i = 0; i < 4; i++) b.gap(20, -1.6).map(f(['.000.', '000..', '.000.', '..000'][i], 4));
  b.gap(20, -5).map(f('00000', 6));
  b.section('Salida', true).curve({ yaw: 0, pitch: 0 }).map([...f('.000.', 2), '.....', ...f('.000.', 5), '.....', ...f('00000', 3)]).tunnel(70, 0).map(f('00000', 13));
  for (const ds of [-900, -700, -500]) b.arch('coral_arch', ds, 2.4);
  b.flank(['islet_a', 'coral_fan', 'islet_b', 'glowplant_a'], 16, 46, -10);
  return b.build();
}
export function w1l2() {
  const b = lv({ id: 'w1l2', index: 1, name: 'La diagonal', hint: 'Al tocar suelo manda la flecha: mantenla y sigues de lado, suéltala y sales recto.' });
  b.section('Salida').map([...f('00000', 7), ...f('.000.', 3)]).curve({ yaw: -10 });
  // carriles sueltos que se acaban a distinta distancia
  b.section('Un lado y otro').map([...f('00.00', 4), ...f('00...', 2), ...f('000..', 4), '.....', ...f('.000.', 4), ...f('..000', 3), ...f('...00', 3), '.....', ...f('..000', 4), ...f('00000', 2)]);
  b.section('Pisos cruzados').map([...f('00011', 5), ...f('0..11', 2), ...f('0.d11', 1), ...f('..111', 3), ...f('00000', 4), ...f('11000', 4), ...f('11..0', 2), ...f('111..', 3), ...f('.0000', 4)]);
  b.rest('Respiro', 100, -1);
  // muros: hay que leer el hueco a tiempo
  b.section('Muros').curve({ yaw: 12, pitch: -5 }).map([...f('00000', 4), '###00', ...f('00000', 5), '00###', ...f('00000', 5), '##0##', ...f('00000', 4)]);
  b.section('Zigzag').curve({ yaw: -10, pitch: -8 }).map([...f('.00..', 4), ...f('.000.', 2), ...f('..000', 2), ...f('...00', 3), '.....', ...f('..000', 4), ...f('.000.', 2), ...f('00...', 4), '0c...', ...f('0000.', 3)]);
  b.rest('Respiro', 90);
  // carriles que aparecen al acercarse mientras el tuyo se acaba
  b.section('El que aparece').map([...f('00000', 2), ...f('00.aa', 4), ...f('...aa', 4), ...f('.0000', 3), ...f('aa.00', 4), ...f('aa...', 4), ...f('0000.', 3), '.....', ...f('.000.', 4)], { dist: 200 });
  // caucho pegajoso: frena y se come el rebote; desde ahí un salto corto cruza dos carriles
  b.section('Peldaño de caucho').map([...f('00000', 3), ...f('00...', 2), ...f('ff...', 3), ...f('..000', 5), ...f('...00', 2), ...f('...ff', 3), ...f('.11..', 5), ...f('00000', 4)]);
  b.section('Escalera').map([...f('00000', 2), ...f('.111.', 4), ...f('.222.', 3), '.2k2.', ...f('.....', 1), ...f('00000', 6), '00#00', ...f('00000', 4)]);
  b.section('Final', true).curve({ yaw: 0, pitch: 0 }).map([...f('.000.', 4), '.....', ...f('00000', 11)]);
  for (let i = 0; i < 8; i++) { b.side('organ_tubes', -900 + i * 70, i % 2 ? 30 : -30, -6, 1.4); }
  b.flank(['islet_a', 'coral_fan', 'islet_b', 'coral_arch'], 14, 52, -14);
  return b.build();
}
export function w1l3() {
  const b = lv({ id: 'w1l3', index: 2, name: 'Carriles sueltos', hint: 'Una caída larga alimenta el siguiente rebote. Úsala.' });
  b.section('Salida').map([...f('00000', 6), ...f('0.0.0', 3)]).curve({ yaw: 12, pitch: -6 });
  // tres carriles a la vez y solo uno sigue: mirar lejos
  b.section('Solo sigue uno').map([...f('0.0.0', 3), ...f('..0.0', 3), ...f('..0..', 2), '.....', ...f('.000.', 3), ...f('00.00', 3), ...f('00...', 3), '.....', ...f('000..', 3), ...f('.000.', 3)]);
  b.rest('Respiro', 90, 1);
  // triple caída al mar de nubes
  b.section('Caída y rebote').curve({ yaw: -14, pitch: -14 });
  b.gap(24, -9).map([...f('00000', 5), ...f('.0000', 2), ...f('..000', 2)]).gap(24, -8).map([...f('.0000', 3), ...f('00000', 2), ...f('000..', 3)]).gap(24, -9).map(f('00000', 7));
  b.section('Azoteas').map([...f('.111.', 4), ...f('.222.', 1), ...f('.2k2.', 1), ...f('.222.', 2), ...f('00.11', 4), ...f('00..1', 1), ...f('000..', 3), ...f('00000', 2), ...f('11.11', 4), ...f('1...2', 3), ...f('1...k', 1), ...f('11.22', 1), ...f('00000', 4)]);
  b.section('Medusas'); for (let i = 0; i < 3; i++) b.gap(20).floor(74, 0, 0, { w: 11, motion: { axis: 'x', amp: 2.2, beats: 14, phase: i * 0.25, shape: 'sine' } });
  b.gap(20).map(f('.000.', 5)); b.rest('Respiro', 100, -1); b.curve({ yaw: 8, pitch: -3 });
  b.section('Impulso').map([...f('0.i.0', 3), ...f('0.0.0', 1), ...f('.....', 2), ...f('00000', 6), ...f('ii.00', 3), ...f('00.00', 1), ...f('.....', 2), ...f('00000', 6)]);
  b.atajo('catapulta', 10, { ds: -114, w: 8, adel: 42 });
  b.section('Caucho y piso').map([...f('.000.', 2), ...f('.fff.', 2), ...f('.111.', 4), ...f('.1...', 1), ...f('...00', 4), ...f('..000', 2), ...f('00000', 3)]);
  b.section('Se caen').curve({ yaw: 16, pitch: -7 }).map([...f('xx.00', 4), ...f('xx...', 2), ...f('.000.', 3), '.....', ...f('.0xx.', 4), ...f('.00..', 3), ...f('00000', 3), '0###0', ...f('00000', 4)]);
  b.rest('Respiro', 100);
  b.section('Final').map([...f('.000.', 4), '.....', ...f('000..', 4), '.....', ...f('..000', 4), '.....', ...f('.000.', 4)]).curve({ yaw: 0, pitch: 0 }).gap(24, -4).map(f('00000', 14));
  b.arch('ruin_arch', -1310, 2.4); b.arch('coral_arch', -1200, 2.4);
  b.flank(['islet_b', 'glowplant_b', 'islet_a', 'coral_fan', 'boulder_a'], 18, 46, -14);
  return b.build();
}
