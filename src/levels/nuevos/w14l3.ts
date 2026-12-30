// Mundo 14-3, Alud (g 38, 120 ppm). «La montaña entera viene detrás.»
// Guion, en metros (fila de rejilla, 20 m). Se lee la nieve: el surco dice por dónde se salta. El juguete: la placa que baja contigo encima, tres veces (una suelta, una fila de tres y el frente entero).
//      0  Ventisca           ancho, nieve honda en valle: se sigue a la quitanieves, y donde se corta su surco se salta
//    480  Primera placa      hielo de lado a lado; una placa de nieve baja 4 m con la nave encima y sale por la derecha
//    940  La cornisa         curva larga a la derecha, tumbada: el borde de fuera se va cayendo delante de ti y te empuja hacia él. Rápida: el surco del borde
//   1580  Los escalones      hacia arriba, piso a piso, de lado a lado
//   1860  Silencio           balcón: dos segundos quietos; muy arriba, la ladera se raja sin ruido
//   1980  La fila            tres placas seguidas, una a cada lado; cada una baja unos metros
//   2460  Los abetos         el alud adelanta por los dos lados y tumba el bosque: troncos atravesados, y dos surcos de los que uno se cayó
//   2960  Te alcanza         560 m cuesta abajo sobre placas que se hunden 12 m; a la mitad te alcanza el alud y se cierra en blanco
//   3520  El valle           se sale por la boca, en el aire: 13 m de caída y la bajada al sol
//   4140  Abuela Ventisca    duelo de tres fases: nieve honda, hielo que cede y un surco que miente
//   7780  Sale el sol        bajada limpia hasta la meta
import { Kit } from '../kit.ts';
import type { Block, Level } from '../../sim/types.ts';
/** Metros de cada cosa: los usa src/decorado/w14l3.ts, que dibuja el alud. Se rellenan al montar el mapa. */
export const ALUD = { mirador: 0, fila: 0, abetos: 0, troncos: [] as [number, number, number][], frente: 0, fin: 0, duelo: 0, sol: 0, dy: 12, dur: 4.6, golpe: 0, dentro: 300 };
/** Las placas del frente, una fila por cadena. */
const FRENTE = 'nnnnn*3 hhh..*2 .....*2 .hhhh*3 .....*2 nnnnn*3 ..nnn*3 .....*2 nnn..*4 hhhhh*2 hhh..*2'.split(' ').flatMap((q) => { const [f, n] = q.split('*'); return Array<string>(+(n ?? 1)).fill(f!); });
const mapa: (() => Level) | null = () => {
  const b = new Kit({ id: 'w14l3', world: 13, index: 2, name: 'Alud', hint: 'Si la placa baja contigo, salta a la siguiente antes de que se deshaga.', g: 38, bpm: 120, m2: true }), R = b.R, A = ALUD;
  /** Placa que baja `dy` metros con la nave encima: filas de la rejilla, todas a la vez; se deshace por detrás. El mapa sigue desde abajo. */
  const placa = (filas: string[], dy: number, dur: number) => {
    const s0 = b.s; filas.forEach((f, i) => { let k = 0; while (k < 5) { const c = f[k]!; if (c === '.') { k++; continue; } let w = 1; while (f[k + w] === c) w++; const q: Block = b.put(i * R, R, k - 2, k + w - 3, { surf: c === 'h' ? 'hielo' : 'nieve', trigger: { type: 'losa', dist: i * R + 1, dur, dy, delay: 1.3 + i * 0.36 } }); if (w < 3) { q.x0 -= 1; q.x1 += 1; } k += w; } });
    b.s = s0 + filas.length * R; b.y -= dy;
  };
  /** Abeto que cae cruzado a `d` metros de aquí: entra por su lado y tapa del borde al carril del centro. */
  const tronco = (d: number, a: number, z: number) => { A.troncos.push([b.s + d, a, z]); b.wall(d, 5, a, z, 4, { role: 'rock' }).blocks[b.blocks.length - 1]!.propio = true; }; A.troncos = [];
  /** Trozo de cornisa que se cae solo delante de la nave: se ve el hueco dos segundos antes. */
  const cae = (fila: number, n: number, a: number, z: number) => { b.put(fila * R, n * R, a, z, { surf: 'nieve', trigger: { type: 'losa', dist: 270, dur: 0.6, dy: 1.2, delay: 0.35 } }); };

  b.section('Ventisca').curve({ yaw: 3, pitch: -5 }, 80).curve({ pitch: 2 }, 380).surco([[20, 0], [110, 0], [170, -1], [300, -1], [350, 1], [430, 1], [560, 0]], { quien: 'quitanieves', va: 140 });
  b.m('nnnnn*9 .....*2 nnn..*4 ..... ..nnn*5 nnnnn*3');

  b.section('Primera placa').curve({ yaw: -5, pitch: -3 }, 110).curve({ pitch: 5 }, 330).control(-10).m('hhhhh hhh..*4 ..... ..hhh*4 .....');
  placa(['nnnnn', 'nnnnn', 'nnnnn', 'nnnnn', '..nnn', '..nnn', '..nnn'], 4, 1.5); b.m('..... hhh..*2 hhhhh*2');

  // a la derecha: empuja a la izquierda, que es lo que se cae
  b.section('La cornisa').control(-20).curve({ yaw: 19, pitch: -4, roll: 15 }, 120); tronco(36, -2, 0); cae(4, 3, -2, -2); cae(7, 3, -2, -1); cae(17, 3, -2, -1); cae(20, 3, -2, -1); cae(25, 2, 1, 2);
  b.cell(13.5 * R, 2).surco([[0, 0], [70, -0.5], [130, -0.5], [180, 0.5], [210, 0.5]], { w: 4.5 }).surco([[460, 0.5], [500, -1], [570, -1], [640, 0]], { w: 4.5, quien: 'moto', va: 170 });
  { const p = b.s; b.m('nnnnn*4 .nnnn*3 ..nnn*3 ..... hhh.h*5 ..... ..hhh*3 ..hhh*3 .....*2 nnn..*2 .....*2'); b.s = p + 29 * R; b.curve({ yaw: 0, pitch: 0, roll: 0 }, 100).m('nnnnn*3'); }

  b.section('Los escalones').control(-20).curve({ pitch: 6 }, 100).m('..hhh*3 .....'); b.y += b.H; b.m('nnn..*3 .....'); b.y += b.H; b.m('..hhh*3 .....'); b.y += b.H; b.m('nnnnn*2');
  b.section('Silencio', true); A.mirador = b.s; b.curve({ pitch: -3 }, 150).control(20).m('nnnnn*6');

  b.section('La fila').m('hhhhh .....*2'); A.fila = b.s; placa(Array<string>(5).fill('nnn..'), 4, 1.5); b.m('.....'); placa(Array<string>(5).fill('...nn'), 4, 1.5); b.curve({ pitch: 2 }, 120).m('.....'); placa(Array<string>(5).fill('nn...'), 1.5, 1.5); tronco(46, -2, 0); b.m('..... hhhhh*3');

  b.section('Los abetos').curve({ yaw: -6, pitch: 4 }, 260); A.abetos = b.s; b.control(70); tronco(190, -2, 0);
  b.surco([[90, 1], [190, -1], [250, -1.5], [350, -1.5]], { roto: true, w: 4.5 }).surco([[190, -1], [260, 1.5], [440, 1.5], [540, 0]], { w: 4.5 });
  b.m('nnnnn*12 nn.nn*4 nnn..').curve({ pitch: -9 }, 180).m('..nnn*3 ..... nnn..*3 nnnnn');

  b.section('Te alcanza').curve({ yaw: 0, pitch: -6 }, 160); A.frente = b.s; A.golpe = b.s + 260; placa(FRENTE, A.dy, A.dur); A.fin = b.s; // se sale por la boca, en el aire y hacia la derecha
  b.section('El valle').curve({ pitch: -10 }, 90).gap(3 * R, -14).surco([[90, 0], [150, -1], [260, -1], [340, 1], [470, 1], [540, 0]], { w: 5 }).m('..hhh*2 hhhhh nnnnn*4 .....*2 nnn..*5 .....').curve({ pitch: 5 }, 260).m('..nnn*5 .....*2 nnnnn*2 ccccc nnnnn*3');

  // Fase 1: nieve honda en valle; el surco que abre ella lleva a los núcleos
  A.duelo = b.s; b.section('Abuela Ventisca').duelo({ jefe: 13, trampa: 14 }).nucleo(170, 0)
    .gesto(400, { k: 'zarpazo' }).nucleo(402, 0, { h: 3.4 })
    .gesto(780, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(710, 0)
    .gesto(1160, { k: 'pisoton' }).nucleo(1180, 0, { tras: true });
  b.surco([[0, 0], [75, -1.2], [125, -1.2], [170, 0], [320, 0]], { quien: 'quitanieves', va: 190 }).surco([[540, 0], [640, 0], [715, -1], [780, -1.2], [860, -1], [960, 0]], { w: 4.5 });
  tronco(80, 1, 2); b.curve({ pitch: -1 }, 160).m('nnnnn*9').curve({ pitch: 4 }, 280).m('nnnnn*4 ..... hhhhh*2 h..hh*4 hhhhh ccccc nnnnn*4').curve({ pitch: 0, yaw: 10, roll: 14 }, 180).m('nqqqn*4 .....*2 ..nnn nnnnn*3 nnn..*2 nnnnn*3 ..... hhh..*3 .....*2').curve({ yaw: 0, roll: 0 }, 160).m('nnnnn*2 ..hhh*3 ..... nnn..*3 nnnnn*4 .....*2 nnnnn');
  // Fase 2: hielo que cede; la cornisa se le tira encima dos veces, una por arriba y otra por la viga
  b.fase().tira(400, 1.5, { piso: 2 }).gesto(510, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(610, -2)
    .gesto(850, { k: 'zarpazo', alta: true }).tira(1070, -2).nucleo(1130, 1);
  tronco(208, -2, 0); tronco(868, 0, 2);
  b.curve({ pitch: -3 }, 140).m('hhhhh*3 h..hh*4 hhhhh ccccc').curve({ pitch: 5 }, 240).m('nnnnn*2 nnnNN*4 nnn.. nnn22*9 nnnnn*2').m('hhhhh*2 hhh..*4 ..... .hhh.*3 .....').curve({ pitch: 0, yaw: -10, roll: -14 }, 180).m('nnnnn*2 ..nnn*2 nnnnn*3 ccccc nnnn.*3').curve({ yaw: 0, roll: 0 }, 160).m('..hh. h.qq.*3 h.hh.*6 nnnnn*3 ..... nnnnn ..nnn*3 ..... nnnnn*2');
  // Fase 3: dos surcos suyos, y el de la derecha miente; luego, por encima de ella
  b.fase().surco([[0, 0], [100, 1.5], [160, 1.5]], { roto: true, w: 4.5, quien: 'quitanieves', va: 170 }).surco([[20, 0], [110, -1.5], [240, -1.5], [320, 0]], { w: 4.5 });
  tronco(72, -2, 0);
  b.m('nnnnn*2 ccccc nnnnn*5 nnn..*4 .....*2 nnnnn').remate();
  A.sol = b.s; b.section('Sale el sol').curve({ pitch: -9, yaw: 4 }, 200).surco([[60, 0], [260, -1], [380, 1], [480, 0]], { w: 6 }); tronco(140, 0, 2); b.m('nnnnn*10 ccccc nnnnn .....*2 ..nnn*2 .....*2 nnn..*2').curve({ pitch: 0, yaw: 0 }, 200).section('Meta', true).control(40).m('nnnnn*10 00000*3');
  b.claros.push([A.mirador - 60, A.fin + 200]);
  const lv = b.build(); lv.sinGesta = true; return lv;
};
export default mapa;
