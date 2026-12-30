// Cero (w7l3): caes por los pedazos de todos los mundos hacia el agujero negro, y al final se come la pista por los lados.
// La regla del mapa: el borde no es de fiar. Lo que se va a tragar tiembla y se arranca muy por delante de la nave; lo que queda en medio, aguanta.
// El juguete: la caída. Sale tres veces, de 8, 22 y 46 m, y siempre deja más deprisa y con un rebote enorme.
//  1 El borde (0): valle ancho; los carriles de fuera se desprenden a la vista. Seguir el centro y dos huecos cambiando de lado. Cinco carriles que pasan a tres.
//  2 Arrecife caído (600): cresta que lanza y arrecife roto en diagonal; primera caída, 8 m, que abre el piso alto.
//  3 La quilla (1464): el barco del revés que se veía dar vueltas a lo lejos encaja delante, y se corre por su quilla: subida, hielo, planchas arrancadas a un lado y a otro, y salto desde la proa. Tres y dos carriles.
//  4 El portal (2496): un aro de 300 m con otro sitio dentro; se cruza cayendo 22 m. Al otro lado, pedazos de la forja a dos alturas.
//  5 Ciudad boca abajo (3268): los rascacielos cuelgan del cielo y pisan la calzada a compás; se pasa por el lado abierto.
//  6 La órbita (3772): curva de 200 grados alrededor del agujero, tumbada hacia él; el borde de fuera se va arrancando y por dentro hay islas a derrape.
//  7 El Último Acreedor (4660, tres fases, 3.400 m): en ese y con luz violeta; cuesta arriba entre portales muertos, en azul; y cuesta abajo hacia el agujero, en rojo.
//  8 Silencio (8076): tres segundos limpios, con el agujero entero delante.
//  9 El horizonte (8364): lo más difícil, al final. Se traga la pista por los dos lados, de cinco carriles a dos, y el hilo que queda serpentea. Remata la tercera caída, 46 m, por dentro del anillo de luz.
// 10 Cero (9556): la salida.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Metros que usa el decorado (src/decorado/w7l3.ts): se rellenan al construir el mapa. */
export const CERO = { quilla: 0, proa: 0, portal: 0, ciudad: 0, orbita: 0, sale: 0, silencio: 0, horizonte: 0, anillo: 0, duelo: 0, fase2: 0, fase3: 0, fin: 1 };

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
  m(['00000', ...f('t000t', 4), '.....', '00000', ...f('00ttt', 3), '.....', ...f('..000', 2), '..00c', '.....', ...f('000..', 2), '.....', ...f('..000', 2), '00000']);

  b.section('Arrecife caído').control(24).curve({ yaw: -4, pitch: 9 }, 100).map([...f('00000', 4), '000..', '00...'], { row: R }).curve({ yaw: 0, pitch: -11 }, 110);
  m([...f('00...', 2), ...f('.....', 2), ...f('..000', 5), '00000']).curve({ yaw: 5, pitch: 7 }, 380);
  m(['.0000', '00.00', '0000.', ...f('00000', 2)]);
  // primera caída: el bote sube al piso 2; por la derecha se rueda
  b.gap(R, -8).curve({ yaw: 0, pitch: 4 }, 200); for (const [ds, h] of [[96, 5], [120, 7]] as const) b.cell(ds, -1, h);
  m([...f('00000', 5), '22000', '2k000', '22.00', '.....', '22.00', 'JJ.00', '.....', ...f('00000', 2)]);

  b.section('La quilla').curve({ yaw: 8, pitch: 10, roll: 6 }, 120); CERO.quilla = b.s + 60;
  m([...f('00000', 3), ...f('.000.', 2), '.....', '.000.']).control(-162).curve({ yaw: 12, pitch: 0, roll: 12 }, 120);
  m([...f('00...', 2), 'c0...', '.....', ...f('..00.', 3), '.....', '00...', '00...']).curve({ yaw: -10, pitch: 1, roll: -10 }, 120);
  m(['.....', ...f('.eee.', 3), '...ee', '...0c', '.....', '.00..', '.00..', '.000.']).curve({ yaw: 0, pitch: 7, roll: 0 }, 80).map(['.000.', '.00..'], { row: R }); CERO.proa = b.s + 40;
  b.curve({ pitch: -13 }, 110).map([...f('.00..', 2), ...f('.....', 2), ...f('...00', 4), '.....', ...f('00..0', 2), ...f('00000', 3)], { row: R }).control(-20);

  // segunda caída, por dentro del aro
  b.section('El portal').curve({ pitch: -6 }, 120).map(['00000', '.000.', '00...', '0i...'], { row: R }); CERO.portal = b.s + 40;
  b.gap(76, -22).curve({ pitch: -9 }, 60).map(f('00000', 5), { row: R }).curve({ yaw: -6, pitch: 8 }, 460);
  m([...f('00.11', 3), '...1d', '00.11', '00...', '00.11', '.....', '11.00', '1d.00', '11...', '...00', '11.0c', 'I1.00', '.....', ...f('00000', 5)]).control(-10);

  b.section('Ciudad boca abajo').curve({ yaw: -9, pitch: -2 }, 80).curve({ pitch: 7 }, 420); CERO.ciudad = b.s;
  { const s0 = b.s; m([...f('00000', 9), '.....', ...f('00000', 2), '00...', '00...', '.....', '...00', ...f('00000', 5)]); const L = b.s - s0;
    for (const [d, a, c, ph] of [[96, -2, -0.5, 0], [150, 0.5, 2, 0.5], [200, -2, 0, 0.25], [400, -2, 0, 0.5], [462, 0.5, 2, 0]] as const) { b.press(d - L, a, c, { beats: 8, phase: ph, len: 12 }); b.blocks[b.blocks.length - 1]!.propio = true; } }

  // a la derecha: empuja a la izquierda, que es lo que se va comiendo; el peralte ayuda
  b.section('La órbita').curve({ yaw: 25, pitch: -5, roll: 16 }, 140); CERO.orbita = b.s;
  m([...f('00000', 3), ...f('t0000', 3), 't000c', '.....', ...f('t00.0', 3), '.00.c', '.....', '...00', '...00', '..000', '.....', ...f('00...', 2), '00..i', '00..0', '.....', ...f('t0000', 2)]).control(-8);
  b.curve({ yaw: 29, pitch: -9, roll: 22 }, 120);
  m(['t0000', '.t0.0', '.00.0', '.00.c', '.....', '...00', '...00', '.....', '.00..', '.00..', '.....', ...f('00000', 2)]); CERO.sale = b.s;

  // el duelo, camino del agujero, y cada fase en un sitio: 1, la órbita, en ese entre dos curvas; 2, el cementerio de portales, cuesta arriba y al revés; 3, el embudo, cuesta abajo
  // Fase 1: barra, pisotón y lluvia, y entre golpe y golpe la calzada se cierra
  CERO.duelo = b.s; b.section('El Último Acreedor').duelo({ jefe: 6 }).nucleo(170, 0)
    .gesto(400, { k: 'zarpazo' }).nucleo(402, 0, { h: 3.6 })
    .gesto(775, { k: 'pisoton' }).nucleo(795, 0, { tras: true })
    .gesto(1140, { k: 'lluvia', carriles: [-2, -1, 0], paso: 32 }).nucleo(1075, 1);
  b.curve({ yaw: 0, pitch: -7 }, 160); m(f('00000', 8)); b.curve({ pitch: 5, yaw: 12, roll: 14 }, 200);
  m([...f('t000t', 4), ...f('00000', 8)]); b.curve({ pitch: 1, yaw: -13, roll: -14 }, 240);
  m(['000tt', '00ttt', '.....', '...00', ...f('..000', 2), ...f('00000', 9)]); b.curve({ pitch: 5, yaw: 12, roll: 12 }, 240);
  m(['c000c', '.....', ...f('..000', 2), '.....', '000tt', ...f('00000', 9), ...f('t000t', 3), ...f('00000', 3)]);
  // fase 2: la caída de siempre, y el bote sube a la primera placa; la segunda está en el hilo que queda por fuera
  b.section('Se cobra').fase(); CERO.fase2 = b.s; b.curve({ pitch: -6, yaw: -9, roll: -12 }, 140); m([...f('00000', 7)]); b.gap(R, -8).curve({ pitch: 11 }, 260);
  b.tira(180, -1.5, { piso: 2 }).gesto(400, { k: 'lluvia', carriles: [0, -1], paso: 45 }).nucleo(500, 2).gesto(740, { k: 'zarpazo', alta: true }).tira(1000, 2).nucleo(1080, -1);
  m([...f('00000', 5), ...f('22000', 4), '.2000', ...f('00000', 10), '.....', 'ccccc']); b.curve({ pitch: 6, yaw: 12, roll: 14 }, 180);
  m([...f('00000', 4), 't000t', 't000t', ...f('00000', 8), '.....', ...f('000.0', 3), '00..0', ...f('000.0', 2), ...f('00000', 3)]);
  b.section('Remate').fase(); CERO.fase3 = b.s; b.curve({ yaw: 0, pitch: -5, roll: 0 }, 160).map(['00000', '00000', 'ccccc', '00000'], { row: R }).remate();
  // tras él nada empuja ya: se cae la calzada de recibo, el agujero entero delante y, a los tres segundos, lo más difícil del mapa
  b.section('Silencio', true).curve({ yaw: 0, pitch: -3, roll: 0 }, 140); CERO.silencio = b.s; b.map([...f('00000', 6), ...f('s000s', 2), ...f('00000', 4)], { row: R }).control(-90);

  // el hilo que queda salta de un lado a otro: en cada hueco, la losa de salida y la de caída no comparten carril
  b.section('El horizonte').curve({ yaw: 0, pitch: -10 }, 120); CERO.horizonte = b.s;
  m([...f('00000', 2), ...f('t000t', 4)], 250).curve({ pitch: 6 }, 640);
  m(['tt000', 'ttt00', 'tt000', '.....', 't00tt', 't00tt', '00ttt', '.....', 'ttt00', 'ttt0c', 'ttt00', '.....', 't00tt', 't00tt', '00ttt', '.....', 'tt00t', 'tt00t', 'tt00t', '.....', '.....', '00ttt', '00ttt', '000tt', '.....'], 250);
  b.curve({ yaw: 0, pitch: 9 }, 120).map([...f('.000.', 2), ...f('.00..', 2)], { row: R }).floor(60, -1, 0, { up: 8 }); CERO.anillo = b.s + 90;
  b.y -= 46; b.curve({ pitch: -9 }, 200).gap(100).map(f('00000', 8), { row: R }).curve({ pitch: 6 }, 260); b.section('Cero', true); b.map([...f('00000', 2), ...f('.000.', 3), ...f('00000', 7)], { row: R });

  // dos oleadas, en metros del mapa: a la entrada de la ciudad y al empezar la órbita, por dentro, que es por donde se quiere ir
  b.oleada(-b.s, [{ k: 'taladro', s: CERO.ciudad - 85, carril: 0 }, { k: 'taladro', s: CERO.orbita + 70, carril: 1 }]);
  const lv = b.build(); lv.sinGesta = true; CERO.fin = lv.length; return lv;
}
export default mapa as (() => Level) | null;
