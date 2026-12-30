// Tubos de lava (w13l2). Se cuenta así: «solo ves lo que alumbran tus faros». Con g = 12, un toque vuela 90 m a 80 y un salto entero 200: a oscuras hay que saber cuál toca.
// GUION (metros aproximados; el decorado, en src/decorado/w13l2.ts, busca las secciones por su nombre):
//   La claraboya     0  una zanja a cielo abierto, con la Tierra delante; un hueco amable y, de golpe, el agujero: 34 m de caída a lo negro. Cinco carriles
//   Solo los faros 440  valle a oscuras: tres islas en diagonal; las balizas se encienden dos segundos antes. Dos carriles
//   Colmillos     1160  el techo baja a seis metros: saltos de toque, y columnas que se esquivan. Quien mantiene, se da en la cabeza
//   El tobogán    1760  peralte a derechas por la pared del tubo; por arriba se corre más y se vuela más
//   Base Selene   2350  de roca a obra: hangar de ochenta metros, pasarela que se deshace por detrás y luces que se apagan delante de ti
//   Esclusas      2950  las puertas se cierran: por un lado, por el otro y desde abajo
//   Silencio      3470  nada, tres segundos: solo los faros y el crujido
//   El hundimiento 3590 la calzada se hunde contigo encima mientras el techo se abre y entran las columnas de sol; lo que cae del techo es la pista
//   La ese de luz 4700  peralte a izquierdas, ancho, entre columnas de luz, con una piedra en lo alto
//   Cinco puertas 5270  lo aprendido, a contratiempo: derecha, izquierda, salto, agachado y centro
//   Salida        6350  cuesta arriba, al sol y a la Tierra
import { caida, Kit } from '../kit.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r), R = { row: 40 };

/** Hoja de compuerta que se cierra cuando la nave está a 330 m: acaba con más de segundo y medio por delante, a fondo. `x0` a `x1`, lo que tapa ya cerrada; `de`, por dónde entra. La dibuja el decorado. */
function hoja(b: Kit, ds: number, x0: number, x1: number, y0: number, y1: number, de: [number, number], dist = 330) {
  const q = b.put(ds, 6, 0, 0, { y: b.y + y1, th: y1 - y0, role: 'wall', trigger: { type: 'arrive', dist, dur: 1.1, from: de } }); q.x0 = x0; q.x1 = x1; q.propio = true; return b;
}
type Clase = 'der' | 'izq' | 'abajo' | 'arriba' | 'centro';
/** Compuerta por el lado que se cierra. Los postes de fuera, siempre. */
function compuerta(b: Kit, ds: number, k: Clase, paso = 10) {
  { const q = b.put(ds, 6, 0, 0, { y: b.y + 113.6, th: 100, role: 'roof' }); q.x0 = -31; q.x1 = 31; q.propio = true; } // el muro de encima: a la puerta se entra por la puerta
  if (k === 'der') hoja(b, ds, -18 + paso, 18, 0, 13, [36, 0]); else if (k === 'izq') hoja(b, ds, -18, 18 - paso, 0, 13, [-36, 0]);
  else if (k === 'abajo') hoja(b, ds, -18, 18, 0, 3, [0, -5]); else if (k === 'arriba') hoja(b, ds, -18, 18, 3.4, 13, [0, 13]);
  else { hoja(b, ds, -18, -paso / 2, 0, 13, [-18, 0]); hoja(b, ds, paso / 2, 18, 0, 13, [18, 0]); }
  return b;
}
/** Columna de lava, del suelo al techo. */
const columna = (b: Kit, ds: number, x: number, ancho: number) => { const q = b.put(ds, 6, 0, 0, { y: b.y + 9, th: 11, role: 'rock' }); q.x0 = x - ancho / 2; q.x1 = x + ancho / 2; q.propio = true; return b; };

function mapa() {
  const b = new Kit({ id: 'w13l2', world: 12, index: 1, name: 'Tubos de lava', hint: 'Toca para un salto corto; mantén para volar. A oscuras, sigue las balizas.', g: 12, bpm: 96, m2: true, canta: 12 });
  // a la luz: el hueco que enseña el salto, y el borde
  b.section('La claraboya').curve({ pitch: -5 }, 40).curve({ pitch: 3 }, 380).map([...f('00000', 3), '.....', '.....', '..000', '..000', '00000'], R);
  b.curve({ pitch: -7 }, 120).gap(120, -34);
  // a oscuras: tres islas en diagonal, y una celda por el camino corto
  b.section('Solo los faros').curve({ pitch: 0, yaw: -5 }, 260).map([...f('00000', 5)], R).control(-70);
  b.curve({ pitch: 6 }, 420).map([...f('..000', 2), '.....', '.....', ...f('00...', 3), '.....', '.....', '...00', '...0c', '...00', '.....'], R);
  // techo a seis metros: el salto, de toque
  b.section('Colmillos').curve({ pitch: 0, yaw: 6 }, 160);
  { const s = b.s; b.map([...f('00000', 6), '.....', ...f('00000', 4), '.....', ...f('00000', 2), '000..'], R); const L = b.s - s, q = b.put(-L + 60, L - 120, 0, 0, { y: b.y + 106.4, th: 100, role: 'roof' }); q.x0 = -24; q.x1 = 24; q.propio = true;
    b.control(-L + 90); const D = (m: number) => -L + m; columna(b, D(130), -9, 13); columna(b, D(130), 10, 5); columna(b, D(375), 5, 17); columna(b, D(375), -14, 4); columna(b, D(530), -8, 17); b.cell(D(320), 2).cell(D(460), -2); }
  // el juguete: la pared del tubo
  b.section('El tobogán').floor(40, -3, 3).crater(440, { giro: 22, W: 36, H: 19, sale: 5 }).enCrater(170, -0.5).roca(215, 0, 24, 6).enCrater(270, -0.66).roca(320, -0.4, 20, 6).enCrater(320, -0.78, 1, true).roca(110, 0.42, 20, 6).control(-430).gap(110, 2);
  // la base: hangar ancho y pasarela que cede
  b.section('Base Selene').curve({ pitch: 0, yaw: 0 }, 120).floor(130, -6, 6).control(-60);
  { const placas = (n: number, a: number, c: number, d = 0.5) => { for (let i = 0; i < n; i++) b.put(i * 40, 40, a, c, { trigger: caida(d) }); b.gap(n * 40); };
    b.gap(70); placas(3, -2, -0.5); b.gap(80); placas(3, 0.5, 2); b.cell(-60, 1).gap(80); }
  b.section('Esclusas').oleada(70, [{ k: 'taladro', s: 0, carril: 0 }, { k: 'embestida', s: 140, lado: -1 }]).curve({ yaw: 5 }, 200).map([...f('00000', 8)], R).control(-270);
  compuerta(b, -190, 'der', 13); compuerta(b, -40, 'izq', 13); b.map(f('00000', 5), R); compuerta(b, -60, 'abajo');
  b.section('Silencio', true).curve({ yaw: 0, pitch: -2 }, 120).map(f('00000', 3), R).control(-60);
  // el gran momento: baja 30 m en cinco segundos; por detrás se deshace, por delante se parte
  b.section('El hundimiento'); { const s0 = b.s, N = 22;
    for (let i = 0; i < N; i++) {
      const pieza = (a: number, c: number, delay: number) => b.put(i * 20, 20, a, c, { trigger: { type: 'losa', dist: i * 20 + 1, dur: 5, dy: 30, delay } }), dura = 1.6 + i * 0.42;
      if (i > 6 && i < 11) continue; if (i > 3 && i < 7) pieza(0, 2, dura); else if (i < 4) { pieza(-2, -2, 1 + i * 0.3); pieza(-1, 1, dura); pieza(2, 2, 1 + i * 0.3); } else if (i < 15) pieza(-2, 0, dura); else if (i < 19) pieza(0, 2, dura); else pieza(-2, 2, 11);
    }
    b.s = s0 + N * 20; b.y -= 30; }
  // lo que cae del techo se clava delante y es la pista
  for (const [i, k] of [1.5, -1.5, 1.5].entries()) { b.gap(i ? 70 : 80).floor(i === 2 ? 130 : 120, k - 0.5, k + 0.5, { th: 9, trigger: { type: 'arrive', dist: 520, dur: 2, from: [k * 6, 130] } }).cell(-70, k, 1); }
  b.gap(80, -4);
  b.section('La ese de luz').crater(450, { giro: -23, W: 46, H: 25, ent: 140, sale: 5 }).roca(190, 0, 28, 6).enCrater(235, 0.6).enCrater(320, 0.76, 1, true).roca(265, -0.4, 22, 6).roca(330, 0.36, 24, 6).control(-400).gap(110, 2);
  // el remate: todo lo aprendido y sin sitio para pensárselo
  b.section('Cinco puertas').curve({ pitch: 0, yaw: 0 }, 120).floor(200, -6, 6).control(-170).oleada(20, [{ k: 'embestida', s: 0, lado: 1 }]).map([...f('00000', 3), '.....', '.....', ...f('00000', 4)], R);
  compuerta(b, -270, 'der', 9); compuerta(b, -50, 'izq', 9); b.map([...f('00000', 4)], R); compuerta(b, -40, 'abajo'); b.map(f('00000', 6), R); compuerta(b, -140, 'arriba');
  b.map(['.....', '.....', ...f('00000', 4)], R); compuerta(b, -30, 'centro', 8);
  b.section('Salida', true).curve({ pitch: 7 }, 160).map(f('00000', 3), R).control(-90); b.curve({ pitch: 0 }, 140).map(f('00000', 3), R);
  for (const q of b.blocks) if (q.role === 'rock') q.propio = true;
  const lv = b.build(); lv.sinCarguero = true; return lv; // bajo tierra no pasan cargueros
}
export default mapa;
