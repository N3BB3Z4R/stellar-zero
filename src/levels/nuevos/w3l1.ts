// La cumbre (w3l1): un templo sobre las nubes al salir el sol. Se cuenta así: «corres por encima de las columnas mientras caen».
// La idea, una sola: leer de qué lado va a caer la columna (sombra y crujido, 2 s antes). Caída, es puente.
// 1 Atrio: valle ancho, dos huecos claros. 2 Las banderas: dos crestas, girar antes de volar. 3 La primera columna: cae cruzando el vacío, a un lado y luego al otro.
// 4 El alud: peralte largo; la nieve se lleva el lado de fuera. 5 La escalinata: zigzag subiendo por dentro de la montaña del templo, piso a piso. 6 El frontón: vuelo sobre las nubes.
// 7 Silencio: tres segundos anchos con la hilera entera delante. 8 El dominó: cada columna baja contigo encima y la siguiente queda más abajo y al otro lado. 9 Cinco losas: ceden al pisarlas, en diagonal. Meta.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';

/** Columna de pie al borde del vacío que se vence hacia delante y hace de puente: metros desde el cursor, largo y carril. La dibuja src/decorado/w3l1.ts. */
const columna = (b: Kit, ds: number, len: number, carril: number) => { b.put(ds, len, carril - 0.5, carril + 0.5, { th: 4, trigger: { type: 'arrive', dist: 235, dur: 1.5, from: [0, 34] } }).propio = true; };

function cumbre(): Level {
  const b = new Kit({ world: 2, g: 42, bpm: 122, m2: true, id: 'w3l1', index: 6, name: 'La cumbre', hint: 'Mira la sombra: dice de qué lado cae la columna. Caída, es tu puente.' });
  b.section('Atrio').curve({ yaw: 4, pitch: -8 }, 100).curve({ pitch: 8 }, 400).m('00000*8 ..... 000..*2 000.0*3 ..... ..000*4 ..... 00000*3 000..*3 0c...');
  b.section('Las banderas').curve({ yaw: 3, pitch: -13 }, 100).curve({ pitch: -2 }, 290).m('00...*3 .....*2 ..000*6 00000*3 00... c0... 00000*2 ..000*4');
  b.curve({ yaw: -4, pitch: -18 }, 100).curve({ yaw: 0, pitch: -2 }, 290).m('...00*3 .....*2 00...*7 00000*2 ...00 ...0c 00.00 00000*5');
  // 1ª, a la izquierda y con todo el tiempo; 2ª y 3ª, al otro lado y más seguidas
  b.section('La primera columna').curve({ pitch: -9 }, 100).curve({ pitch: 7 }, 560);
  b.m('00000*7'); columna(b, -6, 104, -1); b.gap(90).m('00000*5'); columna(b, -6, 104, 1); b.gap(90).m('00000*3 ..000 ..00c'); columna(b, -6, 104, -1.5); b.gap(90).m('00000*5');
  // a la derecha: empuja a la izquierda, que es lo que se va cayendo
  b.section('El alud').curve({ yaw: 24, pitch: -9, roll: 10 }, 110).m('00000*3 xx000*3 xx0.0*2 xx0.c xx0.0 ..... xx000*3 xx.00*2 xx.0c x..00 ..... 00000*4').curve({ yaw: -20, pitch: 5, roll: -8 }, 250).m('000xx*3 0.0xx*2 c.0xx 0.0xx ..... 000xx*3 00... ..... 00000*4');
  // por dentro de la montaña: cada tramo, un piso más arriba y al otro lado
  b.section('La escalinata').curve({ yaw: 10, pitch: 10, roll: 0 }, 140).m('00000*4');
  for (let i = 0; i < 4; i++) { b.curve({ yaw: i % 2 ? 12 : -12, pitch: 11 }, 90); b.gap(18, 1.2).m(i % 2 ? '000..*2 00..0*2 00..c 00000*2' : '..000*2 0..00*2 c..00 00000*2'); }
  b.section('El frontón').curve({ yaw: 0, pitch: 9 }, 100).m('00000*3 .000.*2 ..000*2 ..00.*2').curve({ pitch: -18 }, 110).m('.....*3 00...*9 00.00*2 00000*3').curve({ pitch: -3 }, 200);
  b.section('Silencio', true).m('00000*5 s000i*2 s000c 00000*6');
  // siete columnas; cada una se vence con la nave encima y deja más abajo y al otro lado la que viene
  b.section('El dominó').curve({ pitch: -7 }, 120);
  const cae = (n: number, k: number) => { for (let i = k; i < k + n; i++) { const d = i % 2 ? 1 : -1, c = d * 1.5; b.put(0, 108, c - 0.5, c + 0.5, { th: 5, trigger: { type: 'losa', dist: 60, dur: 2.2, dy: 5, delay: 3.4 } }).propio = true; if (i % 2) b.cell(60, c, 1 - 2.5); b.s += 108; b.y -= 5; b.gap(i < 4 ? 22 : 28); } };
  // a mitad, una plaza colgada para coger aire y elegir; las tres últimas, con más hueco
  cae(4, 0); b.m('0.000*2 00000*4 ..000 ..00c'); b.gap(20); cae(3, 4); b.m('00000*9');
  b.section('Cinco losas').curve({ yaw: 5, pitch: -12 }, 100).curve({ pitch: 6 }, 420).m('00000*2 ..... xx...*3 ..... ..xx.*3 ..... xx...*3 ..... ...xx*3 .....*2 .xx..*3 ..... 00000*4', { delay: 0.6 });
  b.section('Meta', true).curve({ yaw: 0, pitch: 0 }, 120).m('00000*14');
  // dos oleadas: en el respiro del alud y al caer del frontón (tras el dominó ya no caben: son los últimos 10 s)
  const en = (n: string) => b.sections.find((q) => q.name === n)!.s - b.s;
  b.oleada(en('La escalinata') - 40, [{ k: 'embestida', s: 0, lado: 1 }]).oleada(en('Silencio') - 40, [{ k: 'taladro', s: 0, carril: 1 }]);
  b.claros.push([750, 1340]); b.claro(1150, en('Silencio')); b.flank(['banner_pole'], 88, 34, -8, 1.7); const lv = b.build(); lv.sinGesta = true; return lv;
}
const mapa: (() => Level) | null = cumbre;
export default mapa;
