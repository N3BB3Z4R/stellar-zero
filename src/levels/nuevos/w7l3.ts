// Cero (w7l3): caes por los pedazos de todos los mundos hacia el agujero negro, y al final se come la pista por los lados.
// La regla del mapa: el borde no es de fiar. Lo que se va a tragar tiembla y se arranca muy por delante de la nave; lo que queda en medio, aguanta.
// El juguete: la caída. Sale tres veces, de 8, 22 y 46 m, y siempre deja más deprisa y con un rebote enorme.
//  1 El borde (0): valle ancho; los carriles de fuera se desprenden a la vista. Seguir el centro y dos huecos cambiando de lado. Cinco carriles que pasan a tres.
//  2 Arrecife caído (600): cresta que lanza y arrecife roto: de punta a punta, sin junta por la que colarse; primera caída, 8 m, que abre el piso alto.
//  3 La quilla (1488): el barco del revés que se veía dar vueltas a lo lejos encaja delante, y se corre por su quilla: popa partida, hielo, un contenedor que se balancea y salto desde la proa.
//  4 El portal (2616): un aro de 300 m con otro sitio dentro; se cruza cayendo 22 m. Al otro lado, pedazos de la forja a dos alturas, y se salta de un piso alto a otro.
//  5 Ciudad boca abajo (3412): los rascacielos cuelgan del cielo y dos pisan la calzada; una calle suelta va y viene, y una torre tumbada se salta.
//  6 La órbita (3940): curva de 200 grados alrededor del agujero, tumbada hacia él; el borde se va arrancando y los pedazos de luna llegan y encajan.
//  7 El Último Acreedor (4804, tres fases, 3.400 m): en ese y con luz violeta; cuesta arriba entre portales muertos, en azul; y cuesta abajo hacia el agujero, en rojo.
//  8 Silencio (8220): tres segundos limpios, con el agujero entero delante, y el último control.
//  9 El horizonte (8508): lo más difícil, entre dos paredes de gas. Se traga la pista por los dos lados, de cinco carriles a dos, y el hilo que queda serpentea.
// 10 Cero absoluto (9252): ancho y fácil, porque es el momento: la luz se dobla en un anillo, se cierra (9440-9674), negro, y tercera caída, 46 m, hacia el amanecer. Meta en 10268.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Metros que usa el decorado (src/decorado/w7l3.ts): se rellenan al construir el mapa. */
export const CERO = { quilla: 0, proa: 0, portal: 0, ciudad: 0, orbita: 0, sale: 0, silencio: 0, horizonte: 0, anillo: 0, duelo: 0, fase2: 0, fase3: 0, abre: 0, golpe: 0, negro: 0, fin: 1 };

function mapa(): Level {
  const b = new Kit({ id: 'w7l3', world: 6, index: 2, name: 'Cero', hint: 'El borde no es de fiar: lo que tiembla se lo traga el agujero. Lo que queda en medio, aguanta.', g: 32, bpm: 123, m2: true }), R = b.R;
  /** Filas, y al lado lo que se tragará: `t` en una rejilla paralela. La losa se suelta `lejos` metros antes de que llegue la nave y tarda poco más de un segundo en irse. */
  const m = (rows: string[], lejos = 260) => {
    // cada hueco que se come es un solo bloque, por ancho y por largo: con uno por losa la simulación arrastraba noventa marcas
    const corre = (i: number, k: number) => { let w = 0; if (rows[i]?.[k] === 't' && rows[i]![k - 1] !== 't') while (rows[i]![k + w] === 't') w++; return w; };
    rows.forEach((_, i) => { for (let k = 0; k < 5; k++) { const w = corre(i, k); if (!w || corre(i - 1, k) === w) continue; let n = 1; while (corre(i + n, k) === w) n++; const q = b.put(i * R, n * R, k - 2, k + w - 3, { trigger: { type: 'losa', dist: lejos, dur: 1.3, dy: 14, delay: 1.1 } }); q.propio = true; } });
    return b.map(rows.map((r) => r.replace(/t/g, '.')), { row: R });
  };

  b.section('El borde').curve({ yaw: 4, pitch: -4 }, 120).map(f('00000', 4), { row: R }).curve({ pitch: 7 }, 400);
  m(['00000', ...f('t00tt', 4), '.....', '00000', ...f('00ttt', 3), '.....', ...f('..000', 2), '..00c', '.....', ...f('000..', 2), '.....', ...f('..000', 2), '00000']);

  b.section('Arrecife caído').control(24).curve({ yaw: -4, pitch: 9 }, 100).map([...f('00000', 4), '000..', '00...'], { row: R }).curve({ yaw: 0, pitch: -5 }, 110);
  m([...f('00...', 2), ...f('.....', 2), ...f('..000', 4), '.....', ...f('0...0', 2)]).curve({ yaw: 5, pitch: 7 }, 380);
  m(['00..0', '.0...', '.0...', '.....', '00000']);
  // primera caída: el bote sube al piso 2; por la derecha se rueda
  b.gap(R, -8).curve({ yaw: 0, pitch: 4 }, 200); for (const [ds, h] of [[96, 5], [120, 7]] as const) b.cell(ds, -1, h);
  m([...f('00000', 4), '22000', '22000', '2k000', '22.00', '.....', '22000', '22.00', 'JJ.00', '.....', '00000']);

  b.section('La quilla').curve({ yaw: 8, pitch: 10, roll: 6 }, 120); CERO.quilla = b.s + 60;
  m([...f('00000', 3), ...f('00.00', 2), '.....', '.000.']).control(-162).curve({ yaw: 12, pitch: 0, roll: 12 }, 120);
  m([...f('00...', 2), 'c0...', '.....', ...f('..00.', 3), '.....', '00...', '00...']).curve({ yaw: -10, pitch: 1, roll: -10 }, 120);
  m(['.....', ...f('.eee.', 3), '...ee', '...0c', '.....', ...f('.0...', 2), ...f('.000.', 3), '.....', '.000.']).crane(-84, 0, { amp: 1, beats: 8, h: 4.4, len: 12 }).curve({ yaw: 0, pitch: 7, roll: 0 }, 80).map(['.000.', '.00..'], { row: R }); CERO.proa = b.s + 40;
  b.curve({ pitch: -8 }, 110).map([...f('.00..', 2), ...f('.....', 2), '...00', '....0', ...f('...00', 2), '.....', ...f('00..0', 2), ...f('00000', 3)], { row: R }).control(-20);

  // segunda caída, por dentro del aro
  b.section('El portal').curve({ pitch: -6 }, 120).map(['00000', '0000.', '00...', '0i...'], { row: R }); CERO.portal = b.s + 40;
  b.gap(76, -22).curve({ pitch: -9 }, 60).map(f('00000', 5), { row: R }).curve({ yaw: -6, pitch: 8 }, 460);
  m([...f('00.11', 3), '...1d', '00.11', '00.1.', '00.11', '.....', '11.00', '1d.00', '11...', '.....', '...11', '...1d', '...I1', '.....', ...f('00000', 5)]).control(-10);

  b.section('Ciudad boca abajo').curve({ yaw: -9, pitch: 6 }, 80).curve({ pitch: 7 }, 420); CERO.ciudad = b.s;
  { const s0 = b.s; m([...f('00000', 7), ...f('.....', 4), ...f('00000', 2), '00...', '000..', '.....', '..000', ...f('00000', 5)]); const L = b.s - s0;
    for (const [d, a, c, ph] of [[60, -2, -0.5, 0], [100, 0.5, 2, 0.5]] as const) { b.press(d - L, a, c, { beats: 8, phase: ph, len: 12 }); b.blocks[b.blocks.length - 1]!.propio = true; }
    // la calle suelta: tres carriles que van y vienen uno; quien va por el centro siempre cae encima. Y una torre tumbada de lado a lado, que se salta
    b.put(7 * R + 14 - L, 4 * R - 32, -1, 1, { motion: { axis: 'x', amp: 9, beats: 12, phase: 0, shape: 'sine' } }); b.wall(-3 * R, 6, -2, 2, 2.2); }

  // a la derecha: empuja a la izquierda, que es lo que se va comiendo; el peralte ayuda
  b.section('La órbita').curve({ yaw: 25, pitch: 2, roll: 16 }, 140); CERO.orbita = b.s;
  m([...f('00000', 3), ...f('t0000', 3), 't000c', '.....', ...f('t00.0', 3), '.00.c', '.....', '...00', '...00', '..000', '.....', ...f('00...', 2), '000..', '000.0', '.....', ...f('00000', 2)]).control(-8);
  b.curve({ yaw: 29, pitch: -4, roll: 22 }, 120);
  // pedazos de luna que llegan volando y encajan: puestos muy por delante de la nave
  b.map(['00000', '00.00', '00..c', '.....', 'aaa..', 'aaa..', '.....', '..aaa', '..aaa', '.....', ...f('00000', 2)], { row: R, dist: 420 }); CERO.sale = b.s;
  // la escarcha está puesta desde el principio; los pedazos de luna, gordos: se ven venir
  for (const q of b.blocks) if (q.trigger?.type === 'arrive') { if (q.surf === 'escarcha') delete q.trigger; else q.th = 5; }

  // el duelo, camino del agujero, y cada fase en un sitio: 1, la órbita, en ese entre dos curvas; 2, el cementerio de portales, cuesta arriba y al revés; 3, el embudo, cuesta abajo
  // Fase 1: barra, pisotón y lluvia, y entre golpe y golpe la calzada se cierra
  CERO.duelo = b.s; b.section('El Último Acreedor').duelo({ jefe: 6 }).nucleo(170, 0)
    .gesto(400, { k: 'zarpazo' }).nucleo(402, 0, { h: 3.6 })
    .gesto(775, { k: 'pisoton' }).nucleo(795, 0, { tras: true })
    .gesto(1140, { k: 'lluvia', carriles: [-2, -1, 0], paso: 32 }).nucleo(1075, 1);
  b.curve({ yaw: 0, pitch: -7 }, 160); m(f('00000', 8)); b.curve({ pitch: 5, yaw: 12, roll: 14 }, 200);
  m([...f('t000t', 4), ...f('00000', 8)]); b.curve({ pitch: 1, yaw: -13, roll: -14 }, 240);
  m(['000tt', '00ttt', '.....', '...00', ...f('..000', 2), ...f('00000', 9)]); b.curve({ pitch: 5, yaw: 12, roll: 12 }, 240);
  m(['c000c', '.....', ...f('..000', 2), '.....', '000tt', ...f('00000', 9), ...f('t000t', 3), '00000', '.....', '00000']);
  // fase 2: la caída de siempre, y el bote sube a la primera placa; la segunda está en el hilo que queda por fuera
  b.section('Se cobra').fase(); CERO.fase2 = b.s; b.curve({ pitch: 3, yaw: -9, roll: -12 }, 140); m([...f('00000', 3), ...f('.0.0.', 2), ...f('00000', 2)]); b.gap(R, -8).curve({ pitch: 11 }, 260);
  b.tira(180, -1.5, { piso: 2 }).gesto(400, { k: 'lluvia', carriles: [0, -1], paso: 45 }).nucleo(500, 2).gesto(740, { k: 'zarpazo', alta: true }).tira(1000, 2).nucleo(1080, -1);
  m([...f('00000', 3), ...f('0..00', 2), ...f('22000', 4), '.2000', ...f('00000', 10), '.....', 'ccccc']); b.curve({ pitch: 6, yaw: 12, roll: 14 }, 180);
  m([...f('00000', 4), 't000t', 't000t', ...f('00000', 3), '.....', ...f('00000', 4), '.....', ...f('000.0', 3), '00..0', '.....', '000.0', '0...0', ...f('00000', 2)]);
  b.section('Remate').fase(); CERO.fase3 = b.s; b.curve({ yaw: 0, pitch: -5, roll: 0 }, 160).map(['00000', '00000', 'ccccc', '00000'], { row: R }).remate();
  // tras él nada empuja ya: se cae la calzada de recibo, el agujero entero delante y, a los tres segundos, lo más difícil del mapa
  b.section('Silencio', true).curve({ yaw: 0, pitch: -3, roll: 0 }, 140); CERO.silencio = b.s; b.map([...f('00000', 6), ...f('s000s', 2), ...f('00000', 4)], { row: R }).control(-90);

  // el hilo que queda salta de un lado a otro: en cada hueco, la losa de salida y la de caída no comparten carril
  b.section('El horizonte').curve({ yaw: 0, pitch: -7 }, 120); CERO.horizonte = b.s;
  m([...f('00000', 2), ...f('t00tt', 4)], 250).curve({ pitch: 6 }, 640);
  m(['tt000', 'ttt00', 'tt000', '.....', 't00tt', 't00tt', '00ttt', '.....', 'ttt00', 'ttt0c', 'ttt00', '.....', 't00tt', 't00tt', '00ttt', '.....', 'tt00t', 'tt00t', 'tt00t', '.....', '.....', '00ttt', '00ttt', '000tt', '.....'], 250);
  // el momento: lo ancho y lo fácil, dos saltos que se ven siempre, mientras el anillo se cierra. El borde queda en negro y se cae sola la nave hacia la luz
  b.section('Cero absoluto').curve({ yaw: 0, pitch: 3 }, 200); CERO.abre = b.s; b.map([...f('00000', 5), '.....', ...f('00000', 5), '.....', ...f('0000.', 2), ...f('00000', 5)], { row: R }); CERO.golpe = b.s - 268; CERO.negro = b.s - 34; CERO.anillo = b.s + 24;
  b.y -= 46; b.curve({ pitch: -9 }, 200).gap(100).map([...f('00000', 7), '.....', ...f('00000', 3)], { row: R }).curve({ pitch: 6 }, 260); b.section('Cero', true); b.map(f('00000', 9), { row: R });

  // dos oleadas, en metros del mapa: a la entrada de la ciudad y al empezar la órbita, por dentro, que es por donde se quiere ir
  b.oleada(-b.s, [{ k: 'taladro', s: CERO.ciudad - 85, carril: 0 }, { k: 'taladro', s: CERO.orbita + 90, carril: 1 }]);
  const lv = b.build(); lv.sinGesta = true; CERO.fin = lv.length; return lv;
}
export default mapa as (() => Level) | null;
