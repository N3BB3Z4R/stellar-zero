// La veta (w4l2): una colonia minera por dentro. Las rocas llegan volando y encajan a compás; la tuneladora abre camino y te subes por su cinta hasta salir por encima de la cabeza.
// g 24 y 93 ppm: la fila de la rejilla son 32 m; a fondo, un toque vuela 70 m y un salto entero, 135. Guion, en tools/ref/plan/TRAZADOS.md («Los otros 18»).
//  1 Bocamina        · bajar rodando y dos huecos francos · se entra por la boca y se ve la colonia entera · 5 carriles, cae 25 m
//  2 Las que encajan · confiar: el suelo llega volando y golpea a compás · rocas del tamaño de un edificio · de 5 a 3 carriles
//  3 La noria        · peralte: por fuera ancho y lento, por dentro el derrape y las celdas; el borde se cae · curva tumbada alrededor de la noria de cangilones
//  4 El montacargas  · la calzada SUBE contigo encima mientras se le abren huecos · un pozo de veinte pisos · 5 carriles, +20 m
//  5 La viga         · dos carriles sobre el vacío y una cresta que cruza al otro lado · lo más alto de la colonia
//  6 La perforación  · silencio y luego correr sobre las losas que la máquina va soltando · túnel recién abierto, redondo y estrecho
//  7 La tuneladora   · subir por la cinta entre rodillos con dientes y volar desde la cabeza · +70 m por dentro de la máquina, caída a la gran cueva
//  8 La veta         · peralte al otro lado, el suelo se deshace detrás · la cueva de cristal azul, la mayor
//  9 Dos a la vez    · llegan dos rocas y hay que elegir ya · lo más difícil; y Cielo abierto, un vuelo por la boca de salida a la meta
import { Kit } from '../kit.ts';
/** Las rocas que llegan: de dónde (a un lado y arriba), a qué distancia de la nave se sueltan y cuánto tardan como poco; el golpe cae siempre en un pulso. */
const CANTO = 3.4; // una roca es gorda: el canto se ve de lejos
const LLEGA = { x: 95, y: 46, dist: 600, dur: 2.1 };
const mapa = () => {
  const b = new Kit({ world: 3, g: 24, bpm: 93, m2: true, id: 'w4l2', index: 10, name: 'La veta', hint: 'Las rocas llegan volando y encajan a tiempo. Cuando lleguen dos, elige ya.' });
  const rocas = (rows: string, o: { x?: number; y?: number; dist?: number; dur?: number } = {}) => { const n = b.blocks.length, q = { ...LLEGA, ...o }; b.m(rows); for (const r of b.blocks.slice(n)) if (r.trigger?.type === 'arrive') { const c = (r.x0 + r.x1) / 2; r.trigger = { type: 'arrive', dist: q.dist, dur: q.dur, from: [(Math.abs(c) < 1 ? (r.id % 2 ? 1 : -1) : Math.sign(c)) * q.x, q.y], pulso: true }; r.x0 += 0.2; r.x1 -= 0.2; r.th = CANTO; } return b; };
  /** Cambia la curva `ds` metros más allá sin partir la fila de rocas. */
  const luego = (ds: number, c: Parameters<Kit['curve']>[0], over: number) => { b.s += ds; b.curve(c, over); b.s -= ds; };

  b.section('Bocamina').curve({ yaw: 5, pitch: -9 }, 120).curve({ pitch: 4 }, 410).m('00000*4 ..... 00000*5 ..... 00000*3').control(-60);
  for (const q of b.blocks) if (q.s0 === 352) q.s0 = 348; // la bienvenida: con un toque se cruza de 45 a 110; más estrecho, a fondo se rueda sin saltar
  b.section('Las que encajan').curve({ yaw: 0, pitch: 1 }, 200); luego(32 * 10, { pitch: 6 }, 300); rocas('00000*2 ..... aaaaa*3 ..... aaa..*3 ..... ..aaa*3 ..... 00000*2'); b.control(-50);
  b.section('La noria').curve({ yaw: 25, pitch: -3, roll: 9 }, 120).m('00000*2 00.00*2 00.0c ..... x0.00*2 x0.0c x0.00 ..... xx.00*2 xx.0c ..... 00000*2').control(-50);
  b.section('El montacargas').curve({ yaw: 0, pitch: 6, roll: 0 }, 460).m('00000'); const s0 = b.s;
  { const F = ['00000', '00000', '000..', '000..', '.....', '..000', '..000', '..000', '.....', '00000', '00000', '00.00', '00.0c', '000..'], n = b.blocks.length; b.m(F.join(' ')); for (const q of b.blocks.slice(n)) q.trigger = { type: 'losa', dist: q.s0 - s0 + 1, dur: 3, dy: -20, delay: 99 }; for (const c of b.cells) if (c.s > s0) c.y += 20; }
  b.y += 20; b.m('..c00 00000').control(-50);
  b.section('La viga').curve({ yaw: -8, pitch: 8 }, 130).m('..... .00..*3 ..... 00...').curve({ yaw: 0, pitch: -9 }, 110).m('00...*2 .....*2 ..000*4 .000.').curve({ pitch: 3 }, 160).m('..... .00..*3 ..... ..00.*3 ..... 00000');
  b.section('La perforación', true).curve({ yaw: 0, pitch: 1 }, 200).m('00000 00c00 00000*2').control(-120); { const n = b.blocks.length; b.m('..... 00000*2 ..... 000..*3 ..... ..000*3 .....'); for (const q of b.blocks.slice(n)) q.trigger = { type: 'arrive', dist: 520, dur: 1.5, from: [0, -26], pulso: true }, q.th = CANTO; } b.m('00000*2').control(-34); // suben del suelo, a gatos
  b.section('La tuneladora'); const n0 = b.blocks.length; b.curve({ pitch: 15 }, 130).m('0iii0*2 0iii0*3 00000 00000*3 0iii0*2 .000.');
  b.wall(-32 * 5.6 - 20, 8, 0, 2, 6); // un solo rodillo: con el momento encima, la cinta se lee de un vistazo
  b.curve({ pitch: -13 }, 110).m('.000.*2'); for (const q of b.blocks.slice(n0)) q.propio = true; // la cinta viaja con la máquina: la dibuja el decorado
  b.gap(160, -18).curve({ pitch: -4 }, 200).m('00000*4 ..... ..000*2').control(-190);
  b.section('La veta').curve({ yaw: -24, pitch: -4, roll: -9 }, 120).m('000.. ..... 0.000*2 c.000 ..... 0.00x*2 c.0xx 0.0xx ..... 0.xxx*2 0.xxx ..... 00000').control(-10).curve({ yaw: 0, roll: 0, pitch: -6 }, 110).m('00000*2');
  // el momento: la hermana revienta la pared a tu espalda en `GOLPE` y te lleva dentro de la cabeza de corte hasta el borde de la gran sala, donde el suelo no la aguanta
  b.section('La hermana').curve({ pitch: -1 }, 300).m('..... .000.*3 ..... 0000.*3 ..... ..000*2 00000*2 00c00 00000 ..... 00000*6').gap(64, -8).curve({ pitch: -5 }, 130).m('00000*4').control(-96);
  b.section('Dos a la vez').curve({ pitch: 7 }, 520); rocas('..... a.aaa*3 ..... .aa.a*2 ..... a.aa.*2 ..... .aa..*3 ..... .a.aa*2 ..... ..aa.*2 ..... a..aa*3 ..... 00000*2'); b.control(-50); b.cell(-32 * 21, 2).cell(-32 * 5, 2);
  b.section('Cielo abierto', true).curve({ pitch: 8 }, 100).m('.000.*3').curve({ pitch: -3 }, 110).m('.000.*3 .....*2').curve({ pitch: 0 }, 150).m('00000*5');
  // tres oleadas, en metros del mapa: antes del túnel, al caer de la tuneladora y a la puerta del remate; nunca en cresta, en la máquina ni entre rocas que llegan
  b.oleada(-b.s, [{ k: 'barrera', s: 2982, libre: -2 }, { k: 'taladro', s: 4100, carril: 0 }, { k: 'embestida', s: 4796, lado: 1 }]);
  b.claros.push([1500, 2020], [2270, 2570], [3010, 4290], [4910, 6900]);
  return b;
};
export default () => { const lv = mapa().build(); lv.sinGesta = true; return lv; };
