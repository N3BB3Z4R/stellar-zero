// Tubos de lava (w13l2). Se cuenta así: «solo ves lo que alumbran tus faros». Con g = 12, un toque vuela 90 m a 80 y un salto entero 200: a oscuras hay que saber cuál toca.
// GUION (metros aproximados; el decorado, en src/decorado/w13l2.ts, busca las secciones por su nombre):
//   La claraboya     0  una zanja a cielo abierto, con la Tierra delante; un hueco amable y, de golpe, el agujero: 34 m de caída a lo negro. Cinco carriles
//   Solo los faros 440  valle a oscuras: tres islas en diagonal; las balizas se encienden dos segundos antes. Dos carriles
//   Colmillos     1160  el techo baja a seis metros: saltos de toque, y columnas que se esquivan. Quien mantiene, se da en la cabeza
//   El tobogán    1760  peralte a derechas por la pared del tubo; por arriba se corre más y se vuela más
//   Base Selene   2350  de roca a obra: hangar de ochenta metros, pasarela que se deshace por detrás y luces que se apagan delante de ti
//   Esclusas      3010  las puertas se cierran: por un lado, por el otro y desde abajo
//   Silencio      3530  nada, tres segundos: solo los faros y el crujido
//   El hundimiento 3650 el techo del tubo se viene abajo por detrás, te alcanza y te adelanta: bloques como casas, muy despacio, y un cuchillo de sol por cada raja
//   La ese de luz 5240  fuera, en el fondo de un cráter, con la Tierra delante: peralte a izquierdas, ancho, con piedras en lo alto
//   Cinco puertas 5800  lo aprendido, a contratiempo: derecha, izquierda, salto, agachado y centro
//   Salida        7000  cuesta arriba, al sol y a la Tierra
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
  b.curve({ pitch: 6 }, 420).map([...f('00000', 3), '.....', '.....', ...f('00...', 3), '.....', '.....', '..000', '..00c', '.....'], R);
  // techo a seis metros: el salto, de toque
  b.section('Colmillos').curve({ pitch: 0, yaw: 6 }, 160);
  { const s = b.s; b.map([...f('00000', 6), '.....', ...f('00000', 4), '.....', ...f('00000', 2), '000..'], R); const L = b.s - s, q = b.put(-L + 60, L - 120, 0, 0, { y: b.y + 106.4, th: 100, role: 'roof' }); q.x0 = -24; q.x1 = 24; q.propio = true;
    b.control(-L + 90); const D = (m: number) => -L + m; columna(b, D(130), -9, 13); columna(b, D(130), 10, 5); columna(b, D(375), 5, 17); columna(b, D(375), -14, 4); columna(b, D(530), -8, 17); b.cell(D(320), 2).cell(D(460), -2); }
  // el juguete: la pared del tubo
  b.section('El tobogán').floor(40, -3, 3).crater(440, { giro: 22, W: 36, H: 19, sale: 5 }).enCrater(170, -0.5).roca(215, 0, 24, 6).enCrater(270, -0.66).roca(320, -0.4, 20, 6).enCrater(320, -0.78, 1, true).roca(110, 0.42, 20, 6).control(-430).gap(110, 2);
  // la base: hangar ancho y pasarela que cede
  b.section('Base Selene').curve({ pitch: 0, yaw: 0 }, 120).floor(130, -6, 6).control(-60);
  { const placas = (n: number, a: number, c: number, d = 0.5, l = 40) => { for (let i = 0; i < n; i++) b.put(i * l, l, a, c, { trigger: caida(d) }); b.gap(n * l); };
    b.gap(70); placas(4, -2, 0, 1.15); b.gap(70); placas(4, -1, 2, 1.15, 45); b.cell(-60, 1).gap(50); }
  b.section('Esclusas').oleada(230, [{ k: 'embestida', s: 0, lado: -1 }, { k: 'taladro', s: 150, carril: 0 }]).curve({ yaw: 5 }, 200).map([...f('00000', 8)], R).control(-270);
  compuerta(b, -180, 'der', 16); b.map(f('00000', 5), R); compuerta(b, -200, 'izq', 16); compuerta(b, -60, 'abajo');
  b.section('Silencio', true).curve({ yaw: 0, pitch: -2 }, 120).map(f('00000', 3), R);
  // el gran momento: el techo se viene abajo por detrás, alcanza a la nave y la adelanta. El suelo, firme y sencillo: lo que cae, cae alrededor (decorado).
  b.section('El hundimiento').curve({ pitch: -3 }, 160);
  b.map(f('00000', 5), R).control(-170).gap(70).floor(130, 0, 2).cell(-60, 1).gap(80).floor(150, -2, 0);                       // las balizas se apagan; el techo cruje
  { const q = b.put(-52, 7, 0, 0, { y: b.y + 5, th: 7, role: 'rock' }); q.x0 = -15; q.x1 = -6; q.propio = true; }     // la primera piedra que cayó: se rodea por el centro
  b.gap(70, -3).map([...f('00000', 5), '000..', '000..'], R).control(-250).gap(80).floor(170, 0.5, 2).cell(-80, 1, 1).gap(80, -4).floor(170, -2, -0.5); // dentro: dos saltos, cada uno a su lado
  // el salto a la luz: del último techo, al fondo del cráter
  b.gap(110, -10);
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
