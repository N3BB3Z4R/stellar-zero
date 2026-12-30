// La cumbre (w3l1): un templo sobre las nubes al salir el sol. Se cuenta así: «corres por encima de las columnas mientras caen».
// La idea, una sola: leer de qué lado va a caer la columna (sombra y crujido, 3 s antes). Caída, es puente.
// 1 Atrio: valle ancho, dos huecos claros. 2 Las banderas: dos crestas, girar antes de volar. 3 La primera columna: cae cruzando el vacío, a un lado, al otro, y la tercera ya cede al pisarla.
// 4 El alud: peralte largo; la nieve se lleva el lado de fuera y luego lo entierra. 5 La escalinata: zigzag subiendo por dentro de la montaña del templo. 6 El frontón: vuelo sobre las nubes.
// 7 Silencio: tres segundos anchos con la hilera entera delante. 8 El dominó: tres columnas que se vencen con la nave encima. 9 La avenida: las dos torres de la puerta caen detrás y la fila entera se viene encima (el gran momento, en src/decorado/w3l1.ts).
// 10 El borde: las dos últimas columnas, colgadas sobre el mar de nubes. 11 Cinco losas: ceden al pisarlas, en diagonal. Meta.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';

/** Columna de pie al borde del vacío que se vence hacia delante y hace de puente: metros desde el cursor, largo y carril. Para la física está ya caída; el decorado (src/decorado/w3l1.ts) la tumba por metros, 190 antes de que llegues. */
const columna = (b: Kit, ds: number, len: number, carril: number) => { b.put(ds, len, carril - 0.7, carril + 0.7, { th: 4 }).propio = true; };
/** Columna que baja con la nave encima: `dy` metros en `dur` segundos, y a los `delay` se suelta. */
const cede = (b: Kit, ds: number, len: number, carril: number, dy = 3, delay = 4.2) => { b.put(ds, len, carril - 0.7, carril + 0.7, { th: 5, trigger: { type: 'losa', dist: 60, dur: 2.2, dy, delay } }).propio = true; };

/** Cabeceo cada 100 m, en grados (B-spline): buscado con el medidor de vista para que cada peligro quede en una cara que sube y se vea 2 s antes. Manda sobre los `pitch` de abajo. */
const PERFIL = [0, -5.9, -5.8, -7.9, -10.4, -8, -11.9, -8.9, -6.7, -5.6, -3.4, 0.1, 5.7, 7.1, 8.6, 7.6, 7.6, 8.7, 8.5, 7.5, 8.1, 3.2, -1.4, -4.4, -5.2, -4.9, -5.9, -4, -4.4, -5.6, -6.1, -5, -4.8, -5.1, -5.5, -6.5, -6.9, -5.1, -4.5, -3.4, -3.1, -3.6, -4.4, -4.9, -7, -7, -6.5, -2.1, 0.2, 2.7, 5.2, 6.6, 4.3, 3.4, 5.7, 7.9, 5.6, 1.2, -3.1, -6, 0, 2.6, 0, 0];
function perfil(lv: Level) {
  const k = lv.curve, P = PERFIL, L = P.length - 1, out: Level['curve'] = [];
  for (let s = 0, i = 0; s <= L * 100; s += 20) {
    while (i < k.length - 2 && k[i + 1]!.s <= s) i++;
    const a = k[i]!, b = k[Math.min(i + 1, k.length - 1)]!; let t = b.s > a.s ? Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))) : 0; t *= t * (3 - 2 * t);
    const j = Math.floor(s / 100), u = s / 100 - j, q = (n: number) => P[Math.min(L, Math.max(0, j + n))]!;
    out.push({ ...b, s, yaw: a.yaw + (b.yaw - a.yaw) * t, roll: a.roll + (b.roll - a.roll) * t, pitch: ((1 - u) ** 3 * q(-1) + (3 * u ** 3 - 6 * u * u + 4) * q(0) + (-3 * u ** 3 + 3 * u * u + 3 * u + 1) * q(1) + u ** 3 * q(2)) / 6 });
  }
  lv.curve = out;
}

function cumbre(): Level {
  const b = new Kit({ world: 2, g: 42, bpm: 122, m2: true, id: 'w3l1', index: 6, name: 'La cumbre', hint: 'Mira la sombra: dice de qué lado cae la columna. Caída, es tu puente.' });
  b.section('Atrio').curve({ yaw: 4, pitch: -8 }, 100).curve({ pitch: 8 }, 400).m('00000*8 ..... 000..*2 000.0*3 ..... ..000*4 ..... 00000*3 000..*3 0c...');
  b.section('Las banderas').curve({ yaw: 3, pitch: -11 }, 100).curve({ pitch: 4 }, 330).m('00...*3 ..... ..000*3 ...00*2 ..... .000.*3 .0...*2 00000 0c...*2 ..... 0000.*2').control(-20);
  b.curve({ yaw: -4, pitch: -12 }, 100).curve({ yaw: 0, pitch: 6 }, 330).m('..000*4 ...00*2 ..... 000..*3 00...*2 ..... .000. ..00c 00.00*2 00000*2');
  // 1ª, a la izquierda y con todo el tiempo; 2ª, al otro lado; 3ª, ya cede: es el ensayo del dominó
  b.section('La primera columna').curve({ pitch: -4 }, 90).curve({ pitch: 8 }, 560);
  b.m('00000*4'); columna(b, -6, 104, -1); b.gap(90).m('00000*3 ..000*2'); columna(b, -6, 104, 1); b.gap(90).m('00000*2 0000. 0c...'); cede(b, -6, 104, -1.5, 2); b.s += 90; b.m('00000*3').control(-30);
  // a la derecha: empuja a la izquierda, que es lo que se va cayendo; luego cambia de lado, y lo de fuera ya no cae: está enterrado
  b.section('El alud').curve({ yaw: 24, pitch: 0, roll: 10 }, 110).curve({ pitch: 8 }, 330).m('00000 xx000*3 xx0.0*2 xx0.c xx0.0 ..... xx000*3 xx.00*2 xx.0c x..00 ..... 00000*3').curve({ yaw: -20, pitch: 9, roll: -8 }, 250).m('000nn*3 00.nn*2 ..... c00nn 000nn ..0nn*3 ..... 00..n*2 00... 00000*2').control(-26);
  // por dentro de la montaña: cada tramo, más arriba y al otro lado
  b.section('La escalinata').curve({ yaw: 10, pitch: 10, roll: 0 }, 140).m('00000*3');
  b.curve({ yaw: -12, pitch: 11 }, 90).m('..... ..000*2 0..00*2 c..00 00000*3');
  b.curve({ yaw: 12, pitch: 11 }, 90).m('111..*2 .11..*2 .d1.. 11111*2'); b.y += b.H;
  b.curve({ yaw: -12, pitch: 11 }, 90).m('..... 0000.*2 ...0c ...00*3 00000*2');
  b.curve({ yaw: 12, pitch: 11 }, 90).m('..... 00...*3 ..... 0000.*2 00000*2');
  b.section('El frontón').curve({ yaw: 0, pitch: 9 }, 100).m('.0000*2 .000.*3 .00..*3').curve({ pitch: -8 }, 110).curve({ pitch: 2 }, 300).m('.....'); b.s += 2; b.m('0000.*3 000..*2 00...*2 ..... ..000*2 00000*3');
  b.section('Silencio', true).m('00000*3').control().m('00000*2 s000i*2 s000c 00000*6');
  // tres columnas; cada una se vence con la nave encima y deja a la misma altura y al otro lado la que viene. La vaguada enseña siempre la siguiente
  b.section('El dominó').curve({ pitch: -9 }, 90).curve({ pitch: 9 }, 330);
  b.s += 22; b.y += 1; cede(b, 0, 110, -0.8); b.s += 132; b.y -= 1.5; cede(b, 0, 110, 0.8, 2.5); b.cell(60, 0.8, 1); b.s += 132; b.y -= 1.5; cede(b, 0, 118, -0.8, 2.5); b.s += 138;
  // el gran momento: 430 m anchos y casi rectos; la pista pide un salto, un cambio de carril y otro salto
  b.section('La avenida').curve({ yaw: 16, pitch: 5 }, 200).m('00000*9 ..... 0000.*4 000..*3 0000.*2 ..... 00000*4').curve({ yaw: 14, pitch: -4 }, 130).m('.0000*2 ..000*2 ..... 000..*3 0000. 00000*3').control(-46);
  b.section('El borde').curve({ yaw: 6 }, 110).curve({ pitch: 9 }, 250); // casi recta al final: ahí cabe la puerta de La Huida
  cede(b, 0, 106, 1.3, 3); b.s += 128; b.y -= 1; cede(b, 0, 117, -1.4, 3); b.cell(60, -1.4, 1); b.s += 138; b.y -= 0.8; b.m('00000*4');
  b.section('Cinco losas').curve({ yaw: 5, pitch: -6 }, 90).curve({ pitch: 11 }, 440).m('00000 0000.*2 ..... xxx..*3 ..... .xxx.*3 ..... ..xxx*4 ..... ...xx*3 ..... .xx..*4 ..... 00000*4', { delay: 1.7 });
  b.section('Meta', true).curve({ yaw: 0, pitch: 0 }, 120).m('00000*14');
  // dos oleadas: en el respiro del alud y al caer del frontón (tras el dominó ya no caben: son los últimos 10 s)
  const en = (n: string) => b.sections.find((q) => q.name === n)!.s - b.s;
  b.oleada(en('La escalinata') - 40, [{ k: 'embestida', s: 0, lado: 1 }]).oleada(en('Silencio') - 40, [{ k: 'taladro', s: 0, carril: 1 }]);
  b.claros.push([750, 1340]); b.claro(1150, en('Silencio')); b.flank(['banner_pole'], 88, 34, -8, 1.7); const lv = b.build(); lv.sinGesta = true; perfil(lv); return lv;
}
const mapa: (() => Level) | null = cumbre;
export default mapa;
