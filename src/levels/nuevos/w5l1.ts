// Prensas (w5l1). «Las prensas te cierran el paso, te hacen de suelo y al final te lanzan por el ventanal.»
// Una nave industrial inmensa a contraluz. La regla, una sola: la prensa que sube es puerta; la que baja, muro o suelo. Con g 46 todo mide 0,83 de lo que dice MANEJO.md: la fila es de 17 m.
//  1    0  Fichar            una prensa sola en media calzada: se mira y se elige lado · nave entera a contraluz · 5 carriles
//  2  480  Contratiempo      parejas que se turnan: siempre hay un lado abierto, y a la salida un hueco en diagonal · valle: se ven las tres juntas
//  3 1105  La maza           el juguete: un martillo te sube 7 m; si saltas mientras sube, vuelas · arriba 2 carriles, abajo 3
//  4 1550  Torre de prensas  cuesta arriba en peralte alrededor de la torre: por dentro, islas; por fuera, entero · 100 m más arriba
//  5 2210  Por encima        foso sin suelo: las prensas caen delante de ti y corres por sus lomos · 2 carriles, en zigzag
//  6 2805  Desguace          entre altos hornos, en peralte: la chapa se va detrás de ti; la segunda maza salva el foso y deja 10 m más arriba
//  7 3420  La cuchara        silencio; vuelca, el metal entra por debajo y levanta la calzada 34 m contigo encima, mientras se le caen los lados
//  8 4080  El canal          90 m de bajada por el canal de colada: tres crestas y dos peraltes, con la brasa de un lado y luego del otro
//  9 5135  Turno triple      remate: tríos y parejas a contratiempo, con un hueco entre golpe y golpe
// 10 6050  La catapulta      la maza grande: atraviesas el ventanal y sales al sol
import { Kit } from '../kit.ts';
import type { Trigger } from '../../sim/types.ts';
const R = 17, BEATS = 8;
/** Cuánto sube la calzada con el metal, y en cuánto. */
export const ALZA = 34, ALZA_DUR = 4.4;

export default function w5l1() {
  const b = new Kit({ id: 'w5l1', world: 4, index: 12, g: 46, bpm: 133, m2: true, name: 'Prensas', hint: 'La prensa que sube es puerta; la que baja, suelo. En la maza, salta mientras sube.' });
  /** Prensa de x = a a c (carriles), a `ds` metros del cursor. */
  const prensa = (ds: number, a: number, c: number, fase: number) => b.press(ds, a, c, { beats: BEATS, phase: fase, len: 9 });
  const par = (ds: number, fase = 0) => { prensa(ds, -2, -0.5, fase); prensa(ds, 0.5, 2, fase + 0.5); };
  const trio = (ds: number, fase = 0, d = 1) => [[-2, -1.35], [-0.65, 0.65], [1.35, 2]].forEach(([a, c], i) => prensa(ds, a!, c!, fase + (d * i) / 3 + 1));
  /** El martillo que sube al pisarlo: seis filas, de los carriles a a c. No avanza. */
  const maza = (a: number, c: number, dy: number, dur = 1) => { b.put(0, 6 * R, a, c, { th: 3.4, trigger: { type: 'losa', maza: true, dist: 0, dur, dy: -dy, delay: 99 } as Trigger }); };
  /** Prensa que cae delante de la nave y se queda de suelo. No avanza. */
  const lomo = (fila: number, filas: number, a: number, c: number) => { b.put(fila * R, filas * R, a, c, { th: 5, trigger: { type: 'arrive', dist: 300, dur: 1.4, from: [0, 26] } }); };

  b.section('Fichar').curve({ yaw: 3, pitch: -4 }, 40).curve({ pitch: 7 }, 420);
  b.m('00000*14'); prensa(-95, 0.5, 2, 0); b.m('..... 000..*4 ..... .0000*5').curve({ yaw: -5, pitch: -9 }, 100).curve({ pitch: 9 }, 520).m('00000*3');

  b.section('Contratiempo');
  b.m('00000*9'); par(-50); b.m('..... 000.. 00..0 0..00 ..000 00000*5'); par(-42, 0.25); b.m('..... ..... 00.00*2 00000*5'); par(-42, 0.5); b.m('..... ..000*4 .0000 00000*3');

  // la primera maza, a la derecha y con todo el tiempo del mundo; por la izquierda se sigue abajo
  b.section('La maza').curve({ yaw: 0, pitch: -4 }, 80).curve({ pitch: 4 }, 330);
  b.m('00000*3').aviso('maza', -40); maza(1, 2, 7.6); b.m('000..*6 00... .....');
  for (const [f, n, a, c] of [[0, 5, 1, 2], [6, 3, 1, 2]] as const) b.put(f * R, n * R, a, c, { y: b.y + 7.6, th: 3 }).lvl = 2; b.cell(3.5 * R, 1.5, 8.6, true);
  b.m('00...*2 .00..*2 ..... .00..*2 00... 00000*7');

  // cuesta arriba alrededor de la torre. Empuja hacia fuera, a la izquierda, donde el suelo no falta; por dentro, islas, celda e impulso
  b.section('Torre de prensas').curve({ yaw: 18, pitch: 12, roll: 10 }, 150);
  b.m('00000*7 000.0*3 000.. 000.0*3 ..... 0000.*4'); prensa(-30, -2, -1, 0); b.m('000.0*2 00..c 00..0*2 00... ..... 00000*4 000.i*2 000..*2').curve({ yaw: 0, pitch: -7, roll: 0 }, 130).curve({ yaw: -6, pitch: 3 }, 460).m('...00*3 00000*2');

  // arriba: la cresta suelta la nave sobre el foso, y las prensas caen a tiempo de hacer de suelo
  b.section('Por encima').claro(30 * R);
  b.m('00000*4'); { const F: [number, number, number, number][] = [[1, 5, -1, 1], [7, 3, 0, 2], [11, 3, -2, 0], [15, 3, 0, 1], [15, 3, -2, -1.5], [19, 3, -2, -1], [23, 2, -1, 1]]; for (const q of F) lomo(...q); b.cell(16.5 * R, -1.75, 1); b.s += 26 * R; } b.m('00000*5');

  // todo lo que se pisa se va al horno; al final, la segunda maza salva el foso
  b.section('Desguace').curve({ yaw: -13, pitch: -8, roll: -7 }, 120).curve({ pitch: 5 }, 330);
  b.m('00xxx*3 xxxxx*2 ..... xxx..*3 ..... ..xxx*4 .xxx. ..... xxx..*2 00000*4', { delay: 0.75 }); maza(-1, 1, 10, 1.25); b.s += 6 * R; b.y += 10; b.m('..... ..... 00000*6');

  // silencio, y la cuchara. La calzada sube entera; los lados se sueltan de atrás hacia delante
  b.section('La cuchara', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 130).claro(39 * R); b.m('00000*11'); const s0 = b.s;
  for (let i = 0; i < 24; i++) {
    const pieza = (a: number, c: number, delay: number) => b.put(i * R, R, a, c, { trigger: { type: 'losa', dist: i * R + 1, dur: ALZA_DUR, dy: -ALZA, delay } }), dura = 2.1 + i * 0.36;
    if (i === 7 || i === 8) pieza(-1.5, 0.5, 9); else if (i === 15) pieza(-0.5, 2, 9); else if (i === 20) pieza(2, 2, 9);
    else if (i < 7) { pieza(-2, -2, 0.9 + i * 0.25); pieza(-1, 1, dura); pieza(2, 2, 0.9 + i * 0.25); }
    else if (i < 15) { pieza(-2, 0, dura); pieza(1, 2, 0.6 + (i - 7) * 0.12); }
    else { pieza(0, 2, 9); pieza(-2, -1, 1.7 + (i - 15) * 0.14); }
  }
  b.s = s0 + 24 * R; b.y += ALZA; b.m('00000*4');

  // el canal: se baja lo ganado. Dos crestas y dos curvas tumbadas; la colada va por un lado y muerde el escudo
  b.section('El canal').curve({ yaw: 0, pitch: -17 }, 92).curve({ pitch: -5 }, 270);
  b.m('00...*3 .....*2 ..000*3 0.000*3 00000*2 ..... 000bb*3 000bb');
  b.curve({ yaw: 22, pitch: -9, roll: 10 }, 110); b.m('000bb*3 0000. 00000 ..... 0000b*3 00.0c 00.00 ..... 0000b*2');
  b.curve({ yaw: -22, pitch: -11, roll: -10 }, 130); b.m('00000*4 b0000*3 ..... b0000*2 c.000 0..00 ..... 00000*3');
  b.curve({ yaw: 0, pitch: -19, roll: 0 }, 92).curve({ pitch: 0 }, 260); b.m('..00.*3 .....*2 00..0*5').curve({ yaw: 4, pitch: -8 }, 110).curve({ pitch: 9 }, 610).m('00000*4');

  // remate: lo mismo que al principio, sin descanso y con huecos entre golpe y golpe
  b.section('Turno triple');
  b.m('00000*7'); trio(-45); b.m('..... 00.00 0..00 0.000 00000*3'); par(-34, 0.25); b.m('..... 000..*2 00000*4'); trio(-38, 0.5, -1); b.m('..... ..00c ..000 0.000 00000*3'); par(-34, 0.75); b.m('..... ..... 00000*6'); trio(-40, 0.2);
  b.curve({ yaw: -4, pitch: -8 }, 90).curve({ pitch: 6 }, 300); b.m('..... 00.00 0...0 00..0 000.0 00000*3'); par(-34, 0.1); b.m('..... 000.. ..... ..00. .0000 00000*5');

  b.section('La catapulta', true).curve({ yaw: 0, pitch: 2 }, 90); b.m('.000.*2'); maza(-1, 1, 15, 1.25); b.s += 6 * R; b.y += 11;
  b.curve({ pitch: -10 }, 120).gap(2 * R).curve({ pitch: 0 }, 330); b.m('00000*4 000.. 000.0*2 ..... 0.000 ..000*2 00000*13');

  for (const s of [560, 1140, 1610, 2190, 2790, 3520, 4060, 4660, 5135, 5735]) b.control(s - b.s);
  b.oleada(-b.s, [{ k: 'embestida', s: 2010, lado: 1 }, { k: 'barrera', s: 2200, libre: 2 }, { k: 'taladro', s: 4350, carril: 0 }, { k: 'embestida', s: 4672, lado: -1 }, { k: 'barrera', s: 5100, libre: 2 }]);
  for (const q of b.blocks) if (q.surf === 'brasa') delete q.trigger; // la rejilla toma «brasa» por tramo que aparece
  const lv = b.build(); lv.sinGesta = true; return lv;
}
