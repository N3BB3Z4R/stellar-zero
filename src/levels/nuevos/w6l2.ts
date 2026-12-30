// Autopista rota (w6l2). Se cuenta así: «la autopista se hunde contigo encima y sigues saltando sobre los coches». Una ciudad inundada, al amanecer.
// Idea: trenes que llegan con campana y barrera y se quedan atravesados; hay que leer por qué lado dejan sitio. Juguete: las lonas de los camiones, que devuelven la caída (tres, cada vez más alto).
//   0     Hora punta        esquivar o saltar coches parados · cinco carriles, valle · a 115 m del agua
//   560   Paso a nivel      leer el tren: por la derecha, por la izquierda, y el de vagones bajos se salta · vías que cruzan
//   1240  El viaducto       peralte a la derecha, los carriles de fuera caen delante · balcón de 6 m sobre un camión con lona
//   1840  El nudo           primera vuelta: por fuera ancho, por dentro derrape · hélice alrededor de los pilares
//   2560  La vuelta que cae segunda vuelta: el borde de fuera se va cayendo por delante, el camino cambia de lado
//   3260  La torre          recta de 780 m: se vence una torre a la derecha, cae al agua y su ola rompe por encima · GRAN MOMENTO
//   3940  Se hunde          se sale de la ola a 360 m de calzada que bajan 24 m hasta el agua y se parten
//   4300  Sobre los coches  autobuses que se hunden al pisarlos; por la derecha, dos lonas en cadena · a ras de agua
//   4400  La avenida        calle inundada: el agua frena, el carril seco cambia de lado · entre rascacielos
//   4800  El aparcamiento   cuesta arriba por dentro de un edificio, pilares a los lados · se sale 45 m más alto
//   5250  Tres trenes       el remate: derecha, dos a la vez y vagones bajos, con huecos entre medias
//   5950  La carpa          caída de 14 m sobre una lona enorme y vuelo hasta la meta, de cara al sol
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Lo que dibuja el decorado, por bloque: coche, bus, balsa (autobuses juntos), lona, carpa, tren, bajo (vagones planos) y pilar. */
export type Trasto = 'coche' | 'bus' | 'balsa' | 'lona' | 'carpa' | 'tren' | 'bajo' | 'pilar';
export const TRASTOS = new Map<number, Trasto>();
/** De qué lado viene cada tren. */
export const LADOS = new Map<number, number>();

function autopista(): Level {
  TRASTOS.clear(); LADOS.clear(); const b = new Kit({ world: 5, g: 38, bpm: 110, m2: true, id: 'w6l2', index: 16, name: 'Autopista rota', hint: 'Oye la campana: mira por qué lado llega el tren y sal por el otro.' });
  const mio = (q: { id: number; propio?: boolean }, k: Trasto) => { q.propio = true; TRASTOS.set(q.id, k); return q; };
  /** Coche parado: se salta o se rodea. */
  const coche = (ds: number, c: number) => mio(b.put(ds, 5, c, c, { y: b.y + 1.7, th: 1.7, role: 'wall', w: 3.4 }), 'coche');
  /** El tren llega desde `lado`, tapa de `a` a `c` y ahí se queda. Los bajos ya están parados, cruzados de lado a lado, y se saltan. */
  const tren = (ds: number, lado: -1 | 1, a: number, c: number, bajo = false) => { const h = bajo ? 1.7 : 5, q = b.put(ds, 5, a, c, { y: b.y + h, th: h, role: 'wall', ...(bajo ? null : { trigger: { type: 'arrive' as const, dist: 290, dur: 1.9, from: [lado * 170, 0] as [number, number] } }) }); LADOS.set(q.id, lado); if (lado < 0) q.x0 -= 12; else q.x1 += 12; return mio(q, bajo ? 'bajo' : 'tren'); };
  /** Trozo que se cae solo cuando la nave está a `dist` metros. */
  const cae = (ds: number, len: number, a: number, c: number, dist: number) => b.put(ds, len, a, c, { trigger: { type: 'losa', dist, dur: 1.6, dy: 14, delay: 0.7 } });
  /** Algo que flota: se hunde al rato de pisarlo. */
  const flota = (ds: number, len: number, x: number, w: number, k: Trasto, y = 0, delay = 1.1) => { const q = b.put(ds, len, 0, 0, { y: b.y + y, th: 2, surf: k === 'lona' || k === 'carpa' ? 'resonante' : 'normal', ...(delay ? { trigger: { type: 'collapse' as const, delay } } : null) }); q.x0 = x - w / 2; q.x1 = x + w / 2; return mio(q, k); };

  b.section('Hora punta').curve({ yaw: 3, pitch: -5 }, 60).curve({ pitch: 6 }, 460);
  coche(100, -1); coche(112, 1); coche(176, -2); coche(188, 0); coche(200, 1); coche(360, 0); coche(460, -1); coche(470, 2);
  b.map([...f('00000', 6), '.....', ...f('00000', 5), '.....', ...f('..000', 4), '.....', ...f('000..', 3), '00c..', ...f('00000', 3)]);

  b.section('Paso a nivel').curve({ yaw: -5, pitch: -7 }, 110).curve({ pitch: 6 }, 520);
  tren(150, -1, -2, 0); tren(370, 1, 0, 2); tren(570, -1, -2, 2, true);
  b.map([...f('00000', 9), '.....', ...f('..000', 3), '..00c', '.....', ...f('00000', 6), '.....', ...f('00...', 4), '.....', ...f('00000', 6)]);

  b.section('El viaducto').curve({ yaw: 20, pitch: -6, roll: 12 }, 130);
  cae(60, 80, -2, 0, 270); cae(180, 80, 0, 2, 290);
  b.map([...f('00000', 3), ...f('...00', 3), '...0c', ...f('00000', 2), ...f('00...', 4), '00000', '.0000', '.....']);
  // balcón: seis metros de caída; en el centro, el camión con su lona. Quien lo pisa vuela por encima del hueco siguiente hasta el piso alto
  b.curve({ yaw: 0, pitch: -3, roll: 0 }, 130); b.gap(0, -6); flota(20, 46, 3, 8, 'lona', 0, 0);
  { const q = b.s; for (const [x0, x1] of [[-15, -3], [9, 15]] as const) { const p = b.put(0, 80, 0); p.x0 = x0; p.x1 = x1; } const p = b.put(0, 20, 0), r = b.put(66, 14, 0); p.x0 = r.x0 = -3; p.x1 = r.x1 = 9; b.s = q + 80; }
  b.map([...f('00000', 2), '.....', '000..', ...f('000.2', 2), '000.k', ...f('000.2', 2), '00000', '00000']);

  b.section('El nudo').curve({ yaw: 54, pitch: -3.4, roll: 22 }, 140)
    .map([...f('00000', 5), ...f('000.0', 3), '000.c', '.....', ...f('0000.', 4), '.....', ...f('000.0', 2), '000..', '...00', '.0.00', '.0.0c', '.0...', '.....', ...f('00000', 2), ...f('00..0', 2), '00..i', '00...', '.....', ...f('00000', 3)]);
  b.section('La vuelta que cae');
  for (const [d, l, a, c, k] of [[60, 80, -2, -1, 260], [180, 80, 1, 2, 270], [300, 60, -2, 0, 280], [400, 80, 0, 2, 300]] as const) cae(d, l, a, c, k);
  b.map([...f('00000', 3), ...f('..000', 4), '00000', '.....', ...f('000..', 4), ...f('00000', 2), ...f('...00', 2), '...0c', '00000', '.....', ...f('.00..', 4), ...f('00000', 2), '.....', ...f('00000', 2)]);

  // el gran momento: una torre cae al agua a la derecha y su ola rompe por encima de la calzada (a los 500 m de recta, 240 dentro)
  b.section('La torre').curve({ yaw: 0, pitch: 0, roll: 0 }, 150);
  b.map([...f('00000', 8), ...f('000..', 4), ...f('00000', 3), '.....', ...f('00000', 11), ...f('..000', 3), '00000', '.....', ...f('00000', 2), '00c00', ...f('00000', 4)]);
  // y la salida: la recta entera se suelta, con el agua cayendo por los dos bordes
  b.section('Se hunde'); const s0 = b.s;
  for (let i = 0; i < 18; i++) {
    const pieza = (a: number, c: number, delay: number, dur = 4.6) => b.put(i * 20, 20, a, c, { trigger: { type: 'losa', dist: i * 20 + 1, dur, dy: 24, delay } }), dura = 1.7 + i * 0.52;
    if (i === 5 || i === 11) continue; if (i < 5) { pieza(-2, -2, 0.9 + i * 0.3); pieza(-1, 1, dura); pieza(2, 2, 0.9 + i * 0.3); } else if (i < 11) { pieza(-2, i < 8 ? -1 : -0.5, 0.05 + (i - 6) * 0.04, 2); /* el lado malo se va antes de que llegues: se decide de lejos */ pieza(i < 8 ? 0 : 0.5, 2, dura); /* las dos primeras tras el salto, más anchas: se cae en ellas y luego se afina */ } else { pieza(-2, 0, 9); pieza(1, 2, 0.4 + (i - 12) * 0.04, 2.2); }
  }
  b.s = s0 + 360; b.y -= 24;

  b.section('Sobre los coches'); const c0 = b.s;
  // a la izquierda y al centro, balsas de autobuses; a la derecha, tres lonas en cadena con celdas en lo alto
  for (const [d, l, x, w, k] of [[22, 78, -3, 20, 'balsa'], [122, 68, 2, 18, 'balsa'], [212, 66, -4, 16, 'balsa'], [300, 64, 4, 14, 'balsa'], [388, 76, -2, 16, 'balsa'], [74, 26, 13, 7, 'lona'], [216, 30, 11, 7, 'lona']] as const) flota(d, l, x, w, k);
  b.cell(150, 1.8, 7, true).cell(300, 1.8, 7, true); b.s = c0 + 486;

  b.section('La avenida').curve({ yaw: -9 }, 160).map([...f('00000', 5), ...f('f00ff', 4), '.....', ...f('ff00f', 3), 'ff0cf', '.....', ...f('00fff', 3), '.....', ...f('00000', 3)]);

  b.section('El aparcamiento').curve({ yaw: 6, pitch: 9 }, 160);
  for (const [d, a, c] of [[110, -2, -1], [205, 1, 2], [326, -2, 0]] as const) mio(b.put(d, 4, a, c, { y: b.y + 5, th: 5, role: 'wall' }), 'pilar');
  b.map([...f('00000', 7), '.....', ...f('00000', 8), '000c0', ...f('00000', 3)]);

  b.section('Tres trenes').curve({ yaw: 0, pitch: -9 }, 150).curve({ pitch: 5 }, 560);
  tren(290, 1, 0, 2); tren(430, -1, -2, 0); tren(452, 1, 2, 2); tren(590, 1, -2, 2, true);
  b.map([...f('00000', 10), '.....', ...f('00...', 3), ...f('000..', 2), ...f('00...', 2), '.....', ...f('..000', 3), ...f('...00', 2), '.....', ...f('...00', 2), '..000', ...f('00000', 3), '.....', ...f('00000', 3)]);

  b.section('La carpa', true).curve({ pitch: -2 }, 130).map(f('00000', 3)); b.gap(24, -14); flota(0, 90, 0, 30, 'carpa', 0, 0); b.s += 90; b.gap(56, -4).map(f('00000', 10));

  // en orden, que el número sale en pantalla; el de «La torre», tres segundos antes de que se mueva
  for (const q of b.sections.slice(1)) if (!/Sobre/.test(q.name)) b.control(q.s + (q.name === 'La torre' ? -300 : 20) - b.s);
  // tres oleadas: en el nudo, en la calle inundada y dentro del aparcamiento; delante de los trenes y de la torre que cae, nada que tape
  const en = (n: string) => b.sections.find((q) => q.name === n)!.s, N = en('El nudo'), A = en('La avenida'), P = en('El aparcamiento');
  b.oleada(-b.s, [{ k: 'taladro', s: N + 105, carril: 0 }, { k: 'embestida', s: N + 630, lado: 1 }, { k: 'taladro', s: A + 110, carril: -1 }, { k: 'barrera', s: A + 415, libre: 2 }, { k: 'embestida', s: P + 270, lado: -1 }]);
  b.claros.push([en('Paso a nivel') + 60, en('Paso a nivel') + 600], [en('La torre') - 160, A - 60], [en('Tres trenes') + 80, b.s]);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
const mapa: (() => Level) | null = autopista;
export default mapa;
