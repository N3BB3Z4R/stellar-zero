// Hélices (w5l2): un desierto de sal con torres de refrigeración de quinientos metros. Se cuenta así: «cruzas un ventilador gigante entre pala y pala».
// La idea, una sola: el suelo son cintas. A favor (azul) corres y saltas largo; en contra (turquesa apagada) frenas y saltas corto; las cruzadas (blancas) te llevan de lado.
//    0  Salina          la primera cinta, a todo lo ancho, y su salto largo; después una en contra. Ancho, a ras de sal
//  364  Dos cintas      izquierda, a favor y hueco grande; derecha, en contra y dos pequeños. Hay que mirar el hueco y elegir. Dos tiras
//  799  Rejillas        tres pisos de rejilla sobre los respiraderos: subir uno a uno o rodear por abajo. +4 m
// 1279  Cruzadas        toda la calzada se mueve de lado y la salida está en el otro: contra la cinta, o con ella y salto en diagonal
// 1909  El tiro         se entra por una brecha de la torre: espiral cuesta abajo con el aire a favor. Por dentro, corto y roto. −110 m
// 2749  Contra el aire  la misma torre, cuesta arriba y con cintas en contra en zigzag; arriba, la lanzadera: vuelo entre el vapor
// 3554  La gran hélice  tres ventiladores, el último de más de doscientos metros: su sombra barre la calzada y con las cintas se llega antes o después de la pala
// 4184  La torre cae    otra torre se vence delante de ti: losas que ceden y su cáscara, que ahora es rampa. Balcón de 6 m
// 4755  Contracorriente cintas cruzadas con palas encima: lo aprendido, sin respiro
// 5655  Lanzadera       cinta larga, rampa y tres segundos de vuelo hasta la meta
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';

/** Metros que tiene que saber el decorado: src/decorado/w5l2.ts. */
export const HELICES = { torre: [0, 0] as [number, number], cae: 0, /** donde empieza la cáscara caída que hace de rampa */ rampa: 0, vuelos: [] as number[] };
/** Lo que llevan de lado las cintas cruzadas, en m/s. */
const LLEVA = 8;

export default function w5l2(): Level {
  const b = new Kit({ id: 'w5l2', world: 4, index: 13, name: 'Hélices', hint: 'Cinta azul: corres y saltas largo. Cinta turquesa: frenas y saltas corto. Mira el hueco antes de elegir.', g: 46, bpm: 133, m2: true }), R = 15;
  HELICES.vuelos.length = 0;
  /** Rejilla con cintas cruzadas: `>` lleva a la derecha y `<` a la izquierda. */
  const F = (r: string) => {
    const filas = r.trim().split(/\s+/).flatMap((q) => { const [a, n] = q.split('*'); return Array<string>(+(n ?? 1)).fill(a!); }), s0 = b.s, n0 = b.blocks.length;
    b.m(r.replace(/[<>]/g, '.'), { row: R }); const suelo = b.blocks.slice(n0), ds = s0 - b.s;
    for (let i = 0; i < filas.length;) {
      const q = filas[i]!; let L = 1; while (filas[i + L] === q) L++;
      for (const m of q.matchAll(/>+|<+/g)) {
        const k = m.index!, w = m[0].length, c = b.put(ds + i * R, L * R, k - 2, k + w - 3); c.cinta = m[0][0] === '>' ? LLEVA : -LLEVA;
        for (const o of suelo) if (o.s0 < c.s1 && o.s1 > c.s0 && o.x0 < c.x1 && o.x1 > c.x0) { if (o.x0 < c.x0) o.x1 = c.x0; else o.x0 = c.x1; }
      }
      i += L;
    }
    return b;
  };
  const pala = (ds: number, x: number, y: number, r: number, n: number, w: number, beats: number, phase: number, dir: 1 | -1 = 1) => { b.blade(ds, x, y, { r, r0: Math.max(1.5, r * 0.12), n, w, beats, phase, dir }); b.blades[b.blades.length - 1]!.propio = true; };

  b.section('Salina').curve({ yaw: 3, pitch: -7 }, 90).curve({ pitch: 5 }, 320);
  F('00000*7 iiiii*3'); b.gap(34); F('00000*4 0fff0*2 .....*2 00000*4');

  b.section('Dos cintas').curve({ yaw: -5, pitch: -10 }, 110).curve({ pitch: 8 }, 330);
  b.control(30); F('00000*3 ii.00*3 ...ff .....*2 00.00*3 00.ii*3 ff... .....*2 00.00*2 00.0c ii.00*2 ...ff ..... 00.00*2 00000*2');

  b.section('Rejillas').curve({ yaw: 6, pitch: -9 }, 110).curve({ pitch: 7 }, 360);
  b.control(30); F('00000*3 01110*3 01220*2 0.2k2*3 0.2.2*2 0...0 00000*4 11.00*4 1d.00 11...*2 .....*2 ..000*3 00000*2');

  b.section('Cruzadas').curve({ yaw: 0, pitch: -7 }, 130).curve({ pitch: 7 }, 430);
  b.control(45); F('00000*6 >>>>>*4 00...*3 .....*2 00.00*3 <<<<<*4 ...00*3 .....*2 .0000*2 .>>>.*3 .....*2 ...00*3 0..00*2 00000*3');

  // dentro de la torre: gira a la derecha y empuja a la izquierda, que es lo ancho; por dentro, islas con cinta a favor
  b.section('El tiro').curve({ yaw: 33, pitch: -10, roll: 14 }, 140); HELICES.torre[0] = b.s;
  b.control(45); F('00000*6 000.i*3 000..*2 000.0*3 00000*2 ii.00*2 .....*2 000.0*4 .00.0*2 .00..*2 .00.c 000.0*2 ii000*2 .....*2'); b.oleada(22, [{ k: 'embestida', s: 0, lado: 1, len: 34 }]); F('00000*4 000.i*3 000..*2 .....*2 .00.0*3 0i000*2 .....*2 00000*3');

  b.section('Contra el aire').curve({ yaw: 8, pitch: 11, roll: 4 }, 150);
  b.control(25); F('00000*4 fff00*4 00000 00fff*4 0c000 .....*2 0ff00*3 00000*2'); HELICES.torre[1] = b.s;
  b.curve({ yaw: 0, pitch: 9, roll: 0 }, 60); F('.iii.*3'); b.floor(40, -1, 1, { up: 6 }); HELICES.vuelos.push(b.s);
  b.y -= 26; b.curve({ pitch: -7 }, 180).gap(120); F('00.00*5 00...*2 .....*2 ..000*3');

  b.section('Vapor', true).curve({ pitch: 0 }, 180); b.oleada(62, [{ k: 'barrera', s: 0, libre: -2 }]); b.control(100); F('00000 s000s*3 00000*3');

  // tres ventiladores, cada uno mayor que el anterior. La cinta azul adelanta la llegada y la turquesa la atrasa: así se elige pala
  b.section('La gran hélice').curve({ pitch: 2 }, 200);
  F('ii.ff*3 00000*3'); pala(-24, 0, 9, 16, 3, 1.2, 12, 0);
  F('00000*2 ff.ii*2 ...ii .....*2 00000*5'); pala(-34, 0, 17, 27, 4, 1.8, 16, 0.1, -1);
  b.oleada(62, [{ k: 'taladro', s: 0, carril: 0, len: 40 }]); b.claro(330); F('.....*2 00000*7 ii.ff*3 00000*6 00c00'); pala(-34, 0, 76, 106, 4, 6, 16, 0.2);
  F('..... 00000*4');

  b.section('La torre cae').curve({ yaw: -6, pitch: -8 }, 130).curve({ pitch: 8 }, 370); HELICES.cae = b.s;
  b.control(35); F('00000*4 .....*2 xx.xx*3 xx...*3 ..... ...xx*4 .....*2 xxx..*3 00000*2');
  HELICES.rampa = b.s; for (let i = 0; i < 4; i++) { const q = b.put(i * 34, 34, -1, 1, { y: b.y + i * 2.4, up: 2.4, }); q.propio = true; q.x0 = i === 3 ? -1 : -10; q.x1 = i === 1 ? 1 : 10; }
  b.s += 136; b.y += 9.6; b.gap(R, -6); F('00000*4');

  b.section('Contracorriente').curve({ yaw: 5, pitch: -6 }, 130).curve({ pitch: 7 }, 560);
  b.control(45); F('00000*5 <<<<<*5 ...00*3'); pala(-90, 0, 10, 14, 2, 1, 8, 0);
  F('.....*2 .00..*3 >>>>>*5 00...*3'); pala(-90, 0, 10, 14, 2, 1, 8, 0.25, -1);
  F('.....*2 .000.*2 ii.ff*3 ...ff .....*2 00.00*2 >>>>>*4 ...00*3'); pala(-85, 0, 10, 14, 3, 1, 12, 0);
  F('.....*2 .00..*2 00.ii*3 00... .....*2 ..000*2 00000*3');

  b.section('Lanzadera').curve({ yaw: 0, pitch: 10 }, 130); b.control(30); F('00000*6 0iii0*4'); b.floor(50, -1, 1, { up: 9 }); HELICES.vuelos.push(b.s); b.cell(40, 0, 7);
  b.y -= 50; b.curve({ pitch: -8 }, 170).gap(130); F('00.00*8 00000 00.ii*3 00... .....*2 00000*3');
  b.section('Meta', true).curve({ pitch: 0 }, 120); F('00000*11');

  const lv = b.build(); lv.sinGesta = true; return lv;
}
