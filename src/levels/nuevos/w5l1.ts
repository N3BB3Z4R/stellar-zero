// Prensas (w5l1). «Las prensas te cierran el paso, te hacen de suelo y al final te lanzan por el ventanal.»
// Una nave industrial inmensa a contraluz. La regla, una sola: la prensa que sube es puerta; la que baja, muro o suelo. Con g 46 todo mide 0,83 de lo que dice MANEJO.md: la fila es de 17 m.
//  1    0  Fichar            una prensa sola en media calzada: se mira y se elige lado · nave entera a contraluz · 5 carriles
//  2  459  Contratiempo      parejas que se turnan: siempre hay un lado abierto, y a la salida un hueco en diagonal · valle: se ven las tres juntas
//  3 1173  La maza           el juguete: un martillo te sube 7 m; si saltas mientras sube, vuelas · arriba 2 carriles, abajo 3
//  4 1564  Torre de prensas  cuesta arriba en peralte alrededor de la torre: por dentro, islas; por fuera, entero · 100 m más arriba
//  5 2210  Por encima        foso sin suelo: las prensas caen delante de ti y corres por sus lomos · 2 carriles, en zigzag
//  6 2805  Desguace          entre altos hornos, en peralte: la chapa se va detrás de ti; la segunda maza salva el foso y deja 10 m más arriba
//  7 3417  La cuchara        silencio; vuelca, el metal entra por debajo y levanta la calzada 34 m contigo encima, mientras se le caen los lados
//  8 4063  Bajo el metal     la fila de cucharas vuelca: túnel de metal con dos saltos sencillos, y a la salida la prensa de cien metros
//  9 4437  El canal          bajada por el canal de colada: dos peraltes y un lingote que cruza, con la brasa de un lado y luego del otro
// 10 5559  Turno triple      remate: tríos y parejas a contratiempo, con un hueco entre golpe y golpe
// 11 6630  La catapulta      la maza grande: atraviesas el ventanal y sales al sol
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
  const lomo = (fila: number, filas: number, a: number, c: number) => { b.put(fila * R, filas * R, a, c, { th: 5, trigger: { type: 'arrive', dist: 520, dur: 1.4, from: [0, 26] } }); };

  /** Lingote al rojo colgado de la grúa: cruza de lado a lado a compás. */
  const lingote = (ds: number, fase: number) => b.crane(ds, 0, { amp: 1.3, beats: BEATS, phase: fase, h: 3.4, len: 7 });

  // Regla de vista: todo lo que mata va en cuenco (la pista sube por delante y lo enseña); las crestas, solo donde no hay nada en 220 m. Detrás de cada prensa, chapas de impulso y caucho, y el hueco siguiente a más de 200 m
  b.section('Fichar').curve({ yaw: 3, pitch: -9 }, 40).curve({ pitch: -4 }, 420);
  b.m('00000*14'); prensa(-95, 0.5, 2, 0); b.m('00000 00ii0*2 00000 ..... 000..*4 ..... .0000*3');

  b.section('Contratiempo').curve({ yaw: -12, pitch: 3 }, 720);
  b.m('00000*6'); par(-34); b.m('00000*2 ii0ff*2 00000*2 0ff0i*2 00000*2 ..... 000..*2 .000.*2 ..000*2 00000*5'); par(-34, 0.25); b.m('00000 ff0ii*2 00000*2 i00ff*2 ..... ..000*3 .0000 00000*2');

  // la primera maza, a la derecha y con todo el tiempo del mundo; por la izquierda se sigue abajo
  b.section('La maza').curve({ yaw: 0, pitch: 6 }, 330);
  b.m('00000*3').aviso('maza', -40); maza(1, 2, 7.6); b.m('000..*6 00... .....');
  for (const [f, n, a, c] of [[0, 5, 1, 2], [6, 3, 1, 2]] as const) b.put(f * R, n * R, a, c, { y: b.y + 7.6, th: 3 }).lvl = 2; b.cell(3.5 * R, 1.5, 8.6, true);
  b.m('00...*2 .00..*2 ..... .00..*3 00000*4');

  // cuesta arriba alrededor de la torre. Empuja hacia fuera, a la izquierda, donde el suelo no falta; por dentro, islas, celda e impulso
  b.section('Torre de prensas').curve({ yaw: 18, pitch: 9, roll: 10 }, 150).curve({ pitch: 2 }, 330); const tT = b.s;
  b.m('00000*4 000.0*3 000.. 000.0*3 ..... 0000.*4'); prensa(-30, -2, -1, 0); b.m('000.0*2 00..c 00..0*2 00... ..... 00000*3 000.i*2 00000').curve({ yaw: 0, pitch: -1, roll: 0 }, 120).curve({ yaw: -6, pitch: 11 }, 620).m('0ii00*2 00000*2 00ii0*2 00000*3');

  // arriba: la cresta queda atrás, y las prensas caen a tiempo de hacer de suelo: están quietas dos segundos antes de llegar
  b.section('Por encima').claro(30 * R); const tP = b.s;
  b.m('00000*4'); { const F: [number, number, number, number][] = [[1, 5, -1, 1], [7, 3, 0, 2], [11, 3, -2, 0], [15, 3, 0, 2], [15, 3, -2, -1.5], [19, 3, -2, 0], [23, 2, -1, 1]]; for (const q of F) lomo(...q); b.cell(16.5 * R, -1.75, 1); b.s += 26 * R; } b.m('00000*5');

  // todo lo que se pisa se va al horno; al final, la segunda maza salva el foso
  b.section('Desguace').curve({ yaw: -13, pitch: 10, roll: -7 }, 450);
  b.m('00xxx*3 xxxxx*2 ..... xxx..*3 ..... ..xxx*4 .xxx. ..... xxx..*2 00000*4', { delay: 0.75 }); maza(-1, 1, 10, 1.25); b.s += 6 * R; b.y += 10; b.m('..... 00000*7'); // a 45, en cuesta, no se vuelan dos filas

  // silencio, y la cuchara. La calzada sube entera; los lados se sueltan de atrás hacia delante
  b.section('La cuchara', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 130).claro(62 * R); const tC = b.s; b.m('00000*11'); b.cell(-5 * R, 0); const s0 = b.s; // sin esta celda, a fondo se llega seco a El canal
  for (let i = 0; i < 24; i++) {
    const pieza = (a: number, c: number, delay: number) => b.put(i * R, R, a, c, { trigger: { type: 'losa', dist: i * R + 1, dur: ALZA_DUR, dy: -ALZA, delay } }), dura = 2.1 + i * 0.36;
    if (i === 7 || i === 8) pieza(-1.5, 0.5, 9); else if (i === 15) pieza(-0.5, 2, 9);
    else if (i < 7) { pieza(-2, -2, 0.9 + i * 0.25); pieza(-1, 1, dura); pieza(2, 2, 0.9 + i * 0.25); }
    else if (i < 15) { pieza(-2, 0, dura); pieza(1, 2, 0.6 + (i - 7) * 0.12); }
    else { pieza(0, 2, 9); pieza(-2, -1, 1.7 + (i - 15) * 0.14); }
  }
  b.s = s0 + 24 * R; b.y += ALZA; b.m('00000*3'); b.cell(-2 * R, 0);

  // arriba, la fila de cucharas vuelca sobre el tejadillo: un túnel de metal con dos saltos sencillos, y la prensa grande a la salida
  b.section('Bajo el metal').curve({ pitch: 5 }, 220); b.m('00000*6 ..... 00000*4 0000.*2 ..... 00000*4').curve({ pitch: -11 }, 110).m('00000*4');

  // el canal: se baja lo ganado. Dos crestas y dos curvas tumbadas; la colada va por un lado y muerde el escudo
  b.section('El canal').curve({ yaw: 0, pitch: -3 }, 220); const tK = b.s;
  b.m('00000*7 000..*3 ..... ..000*4 0.000*2 00000 ..... 000bb*3 000bb'); b.cell(tK + 262 - b.s, 1.5); // en el lado que deja el taladro
  b.curve({ yaw: 22, pitch: -5, roll: 10 }, 110); b.m('000bb*3 00000*2 ..... 0000b*3 00.0c 00.00 ..... 0000b*2'); const tK2 = b.s;
  b.curve({ yaw: -22, pitch: -5, roll: -10 }, 130); b.m('00000*7'); lingote(-54, 0); b.m('b0000*3 ..... b0000*2 c.000 0..00 ..... 00000*2');
  b.curve({ yaw: 0, pitch: -4, roll: 0 }, 160); b.m('00000*2 ..00.*3 ..... 00..0*3 00000*2');

  // remate: lo mismo que al principio, sin descanso y con huecos entre golpe y golpe
  b.section('Turno triple').curve({ yaw: 16, pitch: 3 }, 420); const tT3 = b.s; b.cell(R, 2); // por donde deja salir la barrera
  b.m('00000*5'); trio(-34); b.m('00000 ii0ff*2 00000*2 0ff0i*2 00000*2 .0000*2 ..... 00...*2 00000*7'); par(-34, 0.25);
  b.curve({ yaw: 0, pitch: 9 }, 520); b.m('00000 0ff0i*2 00c00*2 i0ff0*2 00000 ..... ..000*3 ..... 00000*4'); trio(-34, 0.5, -1);
  b.m('00000 ff0ii*2 00000*2 0ii0f*2 00000*2 0000.*2 ..... ...00*3 ..... .000.*2 00000*2');

  b.section('La catapulta', true).curve({ yaw: 0, pitch: 10 }, 90); b.m('.000.*2'); maza(-1, 1, 15, 1.25); b.s += 6 * R; b.y += 11;
  b.curve({ pitch: -6 }, 120).gap(2 * R).curve({ pitch: 0 }, 330); b.m('00000*4 ..... ..00.*3 ..... 00000*13');

  for (const s of [560, 1140, tT + 60, tP - 20, tP + 580, tC + 100, tK + 100, tK2 + 40, tT3, tT3 + 600]) b.control(s - b.s);
  b.oleada(-b.s, [{ k: 'embestida', s: tT + 460, lado: 1 }, { k: 'taladro', s: tK + 230, carril: 0 }, { k: 'embestida', s: tK2 + 40, lado: -1 }, { k: 'barrera', s: tT3 - 34, libre: 2 }]);
  for (const q of b.blocks) if (q.surf === 'brasa') delete q.trigger; // la rejilla toma «brasa» por tramo que aparece
  const lv = b.build(); lv.sinGesta = true; return lv;
}
