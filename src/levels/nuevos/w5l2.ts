// Hélices (w5l2): un desierto de sal con torres de refrigeración de medio kilómetro. Se cuenta así: «el ventilador de la torre se suelta, baja rodando a tu lado como una moneda y se tumba justo en el hueco».
// La idea: el suelo son cintas y lo que sopla son ventiladores. A favor (azul) corres y saltas largo; en contra (turquesa apagada) frenas; las cruzadas (blancas) te llevan de lado; las rejillas que echan vapor te lanzan.
//   Salina          llano de sal, dos saltos y la torre de las bandas rojas al fondo
//   Dos cintas      izquierda, a favor y hueco grande; derecha, en contra y dos pequeños
//   Rejillas        el chorro del centro te sube a la rejilla alta; por los bordes se rodea
//   Cruzadas        toda la calzada se mueve de lado y la salida está en el otro
//   El tiro         por una brecha de la primera torre: espiral cuesta abajo. −110 m
//   Contra el aire  la misma torre, cuesta arriba; en la boca, el chorro te escupe por encima del salar
//   La gran hélice  dos ventiladores, el último de más de doscientos metros: su sombra barre la calzada
//   La moneda       el momento: la torre de las bandas rojas suelta su ventilador de ochenta metros; cae de canto, rueda a tu lado y acaba tumbado donde faltaba calzada
//   Contracorriente viento de costado, cintas cruzadas y losas que van y vienen: lo más difícil
//   Lanzadera       cinta larga, rampa y tres segundos de vuelo hasta la meta
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
import { BAJO, RF, SUBE } from '../../decorado/w5l2-medidas.ts';

/** Metros que tiene que saber el decorado: src/decorado/w5l2.ts. */
export const HELICES = { torre: [0, 0] as [number, number], /** el hueco donde se tumba el ventilador: su borde de acá y lo que mide */ hueco: 0, HUECO: 135, /** chorros que lanzan */ chorros: [] as { s: number; len: number; x0: number; x1: number; y: number }[], /** tramos con ventiladores al lado: de, a y hacia dónde soplan */ aire: [] as [number, number, number][] };
/** Lo que llevan de lado las cintas cruzadas, en m/s. */
const LLEVA = 8;

export default function w5l2(): Level {
  const b = new Kit({ id: 'w5l2', world: 4, index: 13, name: 'Hélices', hint: 'Cinta azul: corres y saltas largo. Cinta turquesa: frenas y saltas corto. Mira el hueco antes de elegir.', g: 46, bpm: 133, m2: true }), R = 15;
  HELICES.chorros.length = HELICES.aire.length = 0;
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

  /** Rejilla que echa vapor: lanza a `v` m/s a quien la pise. */
  const chorro = (ds: number, len: number, a: number, c: number, v: number) => { const q = b.put(ds, len, a, c, { y: b.y + 0.4, th: 0.8 }); q.hoja = v; q.propio = true; HELICES.chorros.push({ s: q.s0, len, x0: q.x0, x1: q.x1, y: q.y0 }); };
  const aire = (len: number, v: number) => { b.wind(0, len, v); HELICES.aire.push([b.s, b.s + len, v]); };

  b.section('Salina').curve({ yaw: 3, pitch: -7 }, 90).curve({ pitch: -2 }, 320);
  F('00000*8 .....*2 .000.*4 00000*3 .....*2 000..*4 00000*2');

  b.section('Dos cintas').curve({ yaw: -5, pitch: 0 }, 110).curve({ pitch: 4 }, 330);
  b.control(30); F('00000*5 ii.00*4 ...ff .....*2 00.00*2 00.0c 00.00*2 .....*2 ...00*4 0..00*2 00000*2');

  b.section('Rejillas').curve({ yaw: 6 }, 110).curve({ pitch: 5 }, 360);
  b.control(30); F('00000*8'); chorro(-32, 30, -0.4, 0.4, 22); F('0...0*2 0.2.0*4 0.k.0 0.2.0*2 00000*6 .....*2 0c000 00000*2');

  b.section('Cruzadas').curve({ yaw: 0, pitch: 3.5 }, 130).curve({ pitch: -4 }, 430);
  b.control(45); F('00000*7 >>>>>*6 00...*3 .....*2 00.00*4 <<<<<*5 ...00*3 .....*2 ..000*2 .>>>.*3 00000*4');

  // dentro de la torre: gira a la derecha y empuja a la izquierda, que es lo ancho
  b.section('El tiro').curve({ yaw: 33, pitch: -5.5, roll: 14 }, 140).curve({ pitch: -9 }, 320); HELICES.torre[0] = b.s;
  b.control(45); F('00000*8 000.0*4 000..*3 .....*2 00000*3 .00.0*4 .00.c 00000*2 .....*2 000..*4'); b.oleada(22, [{ k: 'embestida', s: 0, lado: 1, len: 34 }]); F('00000*5 0.000*3 ..000*3 .....*2 .000.*4 00000*3');

  b.section('Contra el aire').curve({ yaw: 8, pitch: 11, roll: 4 }, 150);
  b.control(25); F('00000*4 fff00*5 00fff*4 0c000 00000 .....*2 0.000*3 00000*4'); HELICES.torre[1] = b.s;
  b.curve({ yaw: 0, pitch: 9, roll: 0 }, 60); chorro(-34, 34, -2, 2, 44);
  b.y -= 24; b.curve({ pitch: -5 }, 100).gap(90, -2); F('00.00*13 00000*2 00...*3 00000*2');

  b.section('Vapor', true).curve({ pitch: 0 }, 160); b.oleada(62, [{ k: 'barrera', s: 0, libre: -2 }]); b.control(80); F('00000*2 s000s*3 00000*3');

  // dos ventiladores: el primero enseña a contar palas; el segundo mide más de doscientos metros
  b.section('La gran hélice').curve({ pitch: 2 }, 200);
  F('00000*4 0.0.0*4 00000*3'); pala(-20, 0, 17, 27, 4, 1.8, 16, 0.1, -1);
  b.oleada(62, [{ k: 'taladro', s: 0, carril: 0, len: 40 }]); b.claro(330); F('.....*2 00000*7 ...00*3 00000*6 00c00'); pala(-34, 0, 76, 106, 4, 6, 16, 0.2);

  // el momento. Desde que se suelta (925 m antes del hueco) hasta que se tumba, la calzada pide poco y se ve siempre
  b.section('La moneda').curve({ yaw: 0, pitch: 1.3 }, 150).curve({ pitch: 0 }, 420);
  b.control(40); b.claro(1130, 40); F('00000*8 xx...*5 00000*3 .....*2 ..000*4 00000*3');
  F('00000*5 .....*2 .000.*5 00000*2'); // baja rodando a la derecha
  F('00000*9 .....*2 00000*19'); HELICES.hueco = b.s; F('.....*9 00000*4');
  // el ventilador tumbado, apoyado en el muñón de la calzada rota: la punta de allá queda más alta y el travesaño ensancha el centro. Las cuentas, en src/decorado/w5l2-rueda.ts
  const c = HELICES.hueco + HELICES.HUECO / 2, y0 = b.y + BAJO + SUBE / 2, pisa = (d0: number, d1: number, w: number) => { const q = b.put(c + d0 - b.s, d1 - d0, -2, 2, { y: b.y, th: 1.8 }); q.x0 = -w; q.x1 = w; q.y0 = y0 + (d0 * SUBE) / (RF * 2); q.y1 = y0 + (d1 * SUBE) / (RF * 2); q.propio = true; };
  pisa(-38.5, -34, 13); pisa(-34, -9.3, 9.3); pisa(-9.3, 9.3, 33); pisa(9.3, 34, 9.3); pisa(34, 38.5, 13);

  b.section('Contracorriente').curve({ yaw: 5, pitch: 0 }, 140).curve({ pitch: 6 }, 560);
  b.control(40); F('00000*6 <<<<<*6 ....0*3'); aire(300, 5); F('.....*2 .00..*4 00000*2 .....*2 0....*3 000..*3 .....*2');
  for (const d of [-1, 1]) { b.floor(75, 0, 0, { w: 13, motion: { axis: 'x', amp: 4.6 * d, beats: 16, phase: 0, shape: 'sine' } }); b.s += 28; }
  F('00000*3 <<0>>*6 ..0..*3 .....*2 .0...*3 ...0.*3 .....*2 0000c 00000*2');

  b.section('Lanzadera').curve({ yaw: 0, pitch: 10 }, 130); b.control(30); F('00000*6 0iii0*4'); b.floor(50, -1, 1, { up: 9 }); b.cell(40, 0, 7);
  b.y -= 50; b.curve({ pitch: -8 }, 170).gap(130); F('00.00*9 00000*2 00...*3 .....*2 ..000*3 00000*2');
  b.section('Meta', true).curve({ pitch: 0 }, 120); F('00000*11');

  const lv = b.build(); lv.sinGesta = true; return lv;
}
