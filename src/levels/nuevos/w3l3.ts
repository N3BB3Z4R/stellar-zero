// Mundo 3-3, El valle encendido (g 42, 122 ppm). «Entras por el hombro de un gigante de piedra, su brazo baja contigo encima y te deja en la palma de la mano.»
// Guion, en metros (fila de rejilla, 18 m). Lo de siempre aquí: cada losa se va detrás de ti. El juguete: la losa que baja contigo encima, tres veces (8, 16 y 20 m).
//      0  La orilla            ancho, 5 carriles, valle suave: las losas agrietadas se rozan sin castigo; dos saltos cortos. Se ve el coloso con el brazo en alto
//    414  La cadena            dos carriles que cambian de lado, cada losa se hunde 1,2 s después de pisarla: flecha antes de botar. Rápida: por la isla de en medio, con celda
//    918  Primera losa         8 m de bajada con la nave encima, y sale al peralte
//   1116  El peralte           curva larga a la derecha, tumbada; el borde de fuera se va cayendo delante de ti y te empuja hacia él. Por dentro, islas con celda
//   1728  Los escalones        hacia arriba, piso a piso y de lado a lado: la única subida a saltos. Arriba, balcón y la segunda losa, 16 m
//   2304  La cuesta del hombro ancha y empinada, dos filas de piedras; el coloso llena la pantalla y su brazo empieza a bajar
//   2700  El horno             dentro del pecho: dos segundos sin nada, costillas, el fuego a un lado y, por la boca de salida, el brazo que encaja
//   2880  El brazo             756 m de brazo que se hunden 20 m contigo encima mientras se deshace. El gran momento: los dedos se ven desde lejos, el pulgar cruza por encima, la mano se cierra y se sale por la rendija entre dos dedos
//   3636  El Viejo Derrumbe    duelo de tres fases: valle, calzada que se cae a trozos y peralte al revés
import { Kit } from '../kit.ts';
import type { Block, Level } from '../../sim/types.ts';
/** El brazo: metros por trozo, cuánto baja y en cuántos segundos. Lo dibuja src/decorado/w3l3.ts con estos mismos bloques. */
export const BRAZO = { R: 18, dy: 20, dur: 5.2 };
/** Trozos del brazo, de hombro a dedos: una fila por cadena, como en la rejilla. Desde MANO, la palma: un salto sobre la grieta y tres carriles entre el índice y el corazón. */
const FILAS = ['00000', '00000', '00000', '000..', '000..', '000..', '.....', '..000', '..000', '..000', '00000', '00000', '00000', '00000', '00000', '00000', '00...', '00...', '00...', '.....', '.0000', '.0000', '.0000', '.....', '00000', '00000', '00000', '00000', '.....', '00000', '00000', '00000', '00000', '.000.', '.000.', '.000.', '.000.', '.000.', '.000.', '.000.', '.000.', '.000.'];
/** Fila en que empieza la palma y fila de los nudillos, por donde se escapa. */
export const MANO = { palma: 24, nudillo: 37, fin: FILAS.length };
const mapa: (() => Level) | null = () => {
  const b = new Kit({ id: 'w3l3', world: 2, index: 8, name: 'El valle encendido', hint: 'Cada losa se va detrás de ti. Y si baja contigo encima, salta al final.', g: 42, bpm: 122, m2: true }), R = b.R;
  /** Losa que baja `dy` metros con la nave encima; el resto del mapa sigue desde abajo. */
  const baja = (n: number, dy: number, dur: number, f: (i: number) => [number, number][]) => { const s0 = b.s; for (let i = 0; i < n; i++) for (const [a, z] of f(i)) b.put(i * R, R, a, z, { trigger: { type: 'losa', dist: i * R + 1, dur, dy, delay: 1 + i * 0.36 } }); b.s = s0 + n * R; b.y -= dy; };
  /** Calzada que se cae sola delante de la nave cuando está a `dist` metros: se ve el hueco dos segundos antes. */
  const cae = (ds: number, len: number, a: number, z: number, dist = 270) => { b.put(ds, len, a, z, { trigger: { type: 'losa', dist, dur: 0.6, dy: 1.2, delay: 0.35 } }); };

  b.section('La orilla').curve({ yaw: 3, pitch: -4 }, 60).curve({ pitch: 6 }, 400).m('00000*4 0xxx0*4 00000*2 ..... 000..*3 ..... ..000*3 ..... 00000*3 0000.');

  b.section('La cadena').curve({ yaw: -5, pitch: -7 }, 70).curve({ pitch: 6 }, 400).control(-10)
    .m('00000*2 000..*2 xxx..*4 ..... ..xxx*4 ..... xxx..*4 xxc.. ..... ..xxx*5 ..... 00000*2', { delay: 2 });

  b.section('Primera losa').curve({ yaw: 0, pitch: 7 }, 80).m('00000'); baja(7, 8, 1.5, (i) => (i < 2 ? [[-2, 2]] : i < 4 ? [[-2, -1]] : i < 5 ? [[-2, 2]] : [[1, 2]])); b.m('..... .0000*2');

  // a la derecha: empuja a la izquierda, que es lo que se cae
  b.section('El peralte').control(-30).curve({ yaw: 21, pitch: -4, roll: 15 }, 140); const p0 = b.s;
  b.m('00000*4 .0000*3 ..000*3 ..... 000.0*3 000.c 000.0 ..... ..000*3 ..000*3 ..... 000..*4 ..... 00000*2'); b.s = p0;
  cae(4 * R, 3 * R, -2, -2); cae(7 * R, 3 * R, -2, -1); cae(17 * R, 3 * R, -2, -1); cae(20 * R, 3 * R, -2, -1); cae(24 * R, 4 * R, 1, 2);
  b.s = p0 + 31 * R; b.curve({ yaw: 0, pitch: 0, roll: 0 }, 120).m('00000*3');

  // cada escalón, un piso; de lado a lado
  b.section('Los escalones').control(-30).curve({ pitch: 4 }, 100).m('0000.*2 .....'); b.y += b.H; b.m('.0000*4 .....'); b.y += b.H; b.m('0000.*3 0c00. .....'); b.y += b.H; b.m('..000*4 .....'); b.y += b.H; b.curve({ pitch: 8 }, 90).m('00000');
  b.section('Segunda losa'); baja(8, 16, 2.1, (i) => (i < 2 ? [[-2, 2]] : i < 5 ? [[-2, -1], [1, 2]] : [[-2, 0]])); b.m('..... ..000*2 00000*2');

  const cuesta = b.s; b.section('La cuesta del hombro').control(-20).curve({ yaw: 0, pitch: 13 }, 160).m('00000*4 000## 00000*3 ##000 00000*2 ..... 0000.*3 ..... ..000*3').curve({ pitch: 1 }, 170).m('00000 0ccc0 00000');

  b.section('El horno', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 40).m('00000*10').control(-36);

  b.section('El brazo'); const s0 = b.s; FILAS.forEach((f, i) => { let k = 0; while (k < 5) { if (f[k] === '.') { k++; continue; } let w = 1; while (f[k + w] === '0') w++; const q: Block = b.put(i * R, R, k - 2, k + w - 3, { trigger: { type: 'losa', dist: i * R + 1, dur: BRAZO.dur, dy: BRAZO.dy, delay: 1.5 + i * 0.42 } }); q.propio = true; if (w === 1) { q.x0 -= 1; q.x1 += 1; } k += w; } });
  b.cell(17.5 * R, -2, 1 - BRAZO.dy * 0.8); b.s = s0 + FILAS.length * R; b.y -= BRAZO.dy + 13;
  b.section('El Viejo Derrumbe').curve({ pitch: -6 }, 160).m('..... ..... 00000*6 ..... .000.*4 ccccc 00000*6');

  // Fase 1: empieza por lo gordo, el pisotón en el fondo del valle; la barra, en el peralte; y la lluvia, en la plaza de después de la viga
  b.duelo({ jefe: 2 }).nucleo(170, 0)
    .gesto(400, { k: 'pisoton' }).nucleo(420, 0, { tras: true })
    .gesto(780, { k: 'zarpazo' }).nucleo(782, 0, { h: 3.4 })
    .gesto(1160, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(1090, -1);
  b.curve({ pitch: -6 }, 160).m('00000*9').curve({ pitch: 6 }, 280).m('00000*4 ..... 00000*7 ccccc 00000*4').curve({ pitch: 0, yaw: 10, roll: 14 }, 180).m('00.00*4 ..... ..000*4 ..... 00000*12 ..... 00...*4 .....').curve({ yaw: 0, roll: 0 }, 160).m('00000*3 ..... .000.*4 00000*4').curve({ pitch: -6 }, 140).m('00000*6');
  // Fase 2: dos saltos seguidos y la barra alta; la viga de la izquierda, otro pisotón, la azotea y una última losa que baja 12 m contigo y con él
  b.fase().gesto(440, { k: 'zarpazo', alta: true }).tira(570, -2)
    .gesto(830, { k: 'pisoton' }).nucleo(850, 1, { tras: true }).tira(1050, 1.5, { piso: 2 });
  b.m('00000*3').curve({ pitch: 5 }, 200).m('00000*4 ccccc ..... .00..*3 ..... ...00*3 ..... 00000*10').m('0.00.*6 .....').curve({ pitch: 0, yaw: -10, roll: -14 }, 180).m('00000*8 ccccc 00000*5 .....').curve({ yaw: 0, roll: 0 }, 160).m('00000 00011*3 000.. 00022*6 .....');
  baja(8, 12, 1.9, (i) => (i < 4 ? [[-2, 2]] : [[-2, 0]])); b.nucleo(3 * R, 1).m('..... 0000.*2 ..... ...00*3 ..... 00000*5');
  // Fase 3: el remate por su lomo
  b.fase().m('00000*2 ccccc 00000*2').remate({ normal: (k) => { k.m('00000*4 ..... 0000.*3 ..... ..000*3 ..... 000..*3 ..... .000.*3').floor(2 * R + 6, 0, 0, { w: 30 }); } });
  b.section('Salida').control(60).m('00000*9 ccccc ..... .00..*3 ..... ...00*3 ..... 000..*3 .....').section('Meta', true).m('00000*9');
  // antes del duelo, una pareja en la cuesta: la embestida al pisarla y el taladro arriba, en lo llano
  b.oleada(cuesta - b.s, [{ k: 'embestida', s: 44, lado: 1 }, { k: 'taladro', s: 364, carril: 1 }]);
  b.claros.push([468, 1030], [1900, 3990]); // La cadena, sin bandas: ahí la explosión tapaba la isla de caída
  const lv = b.build(); lv.sinGesta = true; return lv;
};
export default mapa;
