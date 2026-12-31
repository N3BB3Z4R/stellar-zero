// La garganta (w3l2): «la estalactita más grande de la cueva se descuelga, se clava delante y se vence: por ella subes y sales volando, a la luz del día».
// Una caverna de quinientos metros con un río al fondo, setas como plazas y cristales que brillan solos. Regla del mapa: EL TECHO MANDA. Las puntas de cristal encendidas dicen lo bajo que está: donde brillan, toque corto; donde no hay techo, salto entero.
// Juguete: la seta. Se cae en su sombrero y te devuelve; pulsando en lo alto del bote, vuelas el doble. Tres veces: la que se elige, la fila que cruza el lago y la grande del final, que te saca por la claraboya.
// 1 La boca        (0-378)      valle ancho hacia la montaña abierta; dos huecos y un cambio de lado. El día se queda atrás
// 2 La gatera      (378-900)    el techo baja hasta rozar, en recta para que se vea entera: solo toques, a oscuras, entre cristales
// 3 Las setas      (900-1412)   balcón de 7 m y la caverna entera de golpe; por la izquierda calzada con huecos, por la derecha de sombrero en sombrero
// 4 La espiral     (1412-2132)  peralte a la derecha alrededor de la columna maestra: primero se esquivan pilares, después ceden las losas de fuera
// 5 El lago        (2132-3050)  a ras de agua: islas en diagonal, la fila de setas y una columna caída que se salta o se rodea
// 6 El goteo       (3050-3554)  rocas que se sueltan a compás tres segundos antes y se quedan clavadas: se ve por dónde queda paso
// 7 La geoda       (3554-4346)  peralte a la izquierda, por dentro de la piedra: en la cúpula, arriba un piso, un puente de cristal en zigzag y, bajo el cristal del techo, toque
// 8 El colmillo   (4382-5508)  la sala alta: la estalactita de doscientos metros cruje, cae de punta al río y se vence contra el muro; se sube por su costado partido, con una grieta que saltar, y se sale volando por el boquete
// 9 La claraboya   (5508-6408)  goteo y diagonal, ya a la luz; la seta grande, y fuera
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
/** Lo que necesita el decorado (src/decorado/w3l2.ts): lo rellena el propio mapa. Metros de pista. */
export const CUEVA = { bajos: [] as [number, number, number][], setas: [] as { s0: number; s1: number; x: number; y: number; w: number }[], espiral: [0, 0], lago: [0, 0], geoda: [0, 0], /** el colmillo: donde empieza la sala, donde se clava (arranca la rampa), a qué altura, dónde acaba la rampa y el muro que revienta */ cae: 0, rampa: 0, yr: 0, punta: 0, luz: 0, sale: 0, mirador: 0, pilares: [] as number[], gotas: [] as number[], tumbas: [] as number[] };
/** Alto del techo donde brillan los cristales: un toque pasa; un salto entero roza y se queda corto. */
export const BAJO = 3.15;
const GOTA = 36;
/** Metros antes en que se suelta cada roca: a fondo, tres segundos; se clava cuando aún queda la mitad. */
const SUELTA = 340;

function mapa(): Level {
  const b = new Kit({ world: 2, g: 42, bpm: 122, m2: true, id: 'w3l2', index: 7, name: 'La garganta', hint: 'Bajo los cristales, toque corto. Donde no hay techo, salto entero.' }), W = CUEVA, R = b.R;
  W.bajos = []; W.setas = []; W.pilares = []; W.gotas = []; W.tumbas = [];
  /** Techo de `s0` a `s1`: baja en 90 m desde donde no llega ni el mejor rebote, y al final se levanta de golpe. De cien metros de grueso: por encima no se corre. */
  const bajo = (s0: number, s1: number, y: number) => { const pon = (a: number, z: number, h: number) => { b.put(a - b.s, z - a, -2.4, 2.4, { y: y + h + 100, th: 100, role: 'roof' }).propio = true; }; for (let i = 0; i < 18; i++) pon(s0 + i * 5, s0 + i * 5 + 5, BAJO + 3.6 * (1 - i / 18) ** 1.4); pon(s0 + 90, s1, BAJO); W.bajos.push([s0, s1, y]); };
  /** Seta: sombrero de `len` metros con el centro en el carril `x`. */
  const seta = (ds: number, len: number, x: number, w: number, dy = 0) => { const q = b.put(ds, len, x, x, { w, y: b.y + dy, surf: 'resonante' }); q.propio = true; W.setas.push({ s0: q.s0, s1: q.s1, x: x * 6, y: q.y0, w }); };
  /** Columna de piedra que atraviesa la calzada. */
  const pilar = (ds: number, a: number, z = a) => { const q = b.put(ds, 6, a, z, { y: b.y + 30, th: 30, role: 'pillar' }); q.propio = true; W.pilares.push(q.id); };
  /** Columna caída de través: se salta, o se rodea por donde no llega. */
  const tumba = (ds: number, a: number, z: number) => { const q = b.put(ds, 3.4, a, z, { y: b.y + 2.2, th: 2.2, role: 'wall' }); q.propio = true; W.tumbas.push(q.id); };
  /** Rocas que se sueltan del arco al acercarse la nave, a compás, y se quedan clavadas: tapan los carriles de cada par y no se mueven más. Cada una, más alta (`h`) que la de delante: asoma por encima. */
  const gotea = (ds: number, h: number, ...L: [number, number][]) => { for (const [a, z] of L) { const q = b.put(ds, 7, a, z, { y: b.y + h, th: h, role: 'press' }); q.trigger = { type: 'arrive', dist: SUELTA, dur: 0.95, pulso: true, from: [0, GOTA] }; q.propio = true; W.gotas.push(q.id); } };

  b.section('La boca').curve({ yaw: 4, pitch: -5 }, 40).curve({ pitch: 3 }, 340).aviso('toque', 70)
    .m('00000*7 ..... 000..*4 ..... ..000*4 00000*4');

  // el techo baja: huecos de una fila, que con un toque sobran y con un salto entero acaban en golpe
  b.section('La gatera').curve({ yaw: -5, pitch: 1 }, 130).control(-30); { const s = b.s; bajo(s + 2 * R, s + 24 * R, b.y + 0.5); // la isla sube medio metro: a fondo no se pasa rodando. Todo recto: bajo un techo bajo, en curva no se ve nada
    b.m('00000*4'); b.y += 0.5; b.m('..... 0.000*3 ..... 000..*4 ..... ...00*4 ..... .000.*3 ..... 00.00*3 00000*3'); }

  // sale al vacío: siete metros más abajo, la caverna entera. Ciento cincuenta metros para mirarla
  b.section('Las setas').gap(26, -7.5).curve({ yaw: 3, pitch: -7 }, 110); W.mirador = b.s;
  b.m('00000*5').curve({ pitch: 8 }, 460).m('00000*6').control(-60); { const at = (k: number) => k * R;
    seta(at(1), 32, 1.5, 11); seta(at(4) + 6, 34, 1.5, 11, 0.4); seta(at(7) + 14, 36, 1.5, 11, 0.8); b.cell(at(5) + 14, 1.5, 4.5, true).cell(at(8) + 26, 1.5, 5, true);
    b.m('..... 00...*4 ..... 00...*4 ..... 000..*3 00000*4').cell(-2 * R, 0, 1); }

  // a la derecha: empuja hacia fuera, a la izquierda. Primero columnas que se rodean; por dentro, el hilo del derrape
  b.section('La espiral').curve({ yaw: 27, pitch: -9, roll: 11 }, 140).curve({ pitch: 2 }, 420).control(-50); W.espiral = [b.s, 0]; { pilar(6 * R, -2, -1); pilar(10.5 * R, 0, 1); pilar(15 * R, -2, 0); pilar(15 * R, 2);
    b.m('00000*18 .....').m('xxx00*4 xxx0c ..... xx000*4 ..... xxx00*4 xxx0i ..... 00000*4', { delay: 1.6 }); } W.espiral[1] = b.s;

  // a ras de agua, en un valle largo que lo enseña todo
  b.section('El lago').curve({ yaw: -9, pitch: -5, roll: -6 }, 160).control(20); W.lago = [b.s, 0]; b.m('00000*6').curve({ pitch: 5 }, 420)
    .m('..... ..000*3 ..... 000..*3 0.000 00.00 000.0 0000. 00000*3 ..... ...00*3 ..00c ..000*2 00000*3');
  b.curve({ pitch: 2 }, 100).curve({ pitch: 9 }, 400).control(-20); { seta(3 * R + 18, 36, -1.25, 13); seta(6 * R + 20, 38, 1.25, 13, 0.3); seta(9 * R + 22, 38, -1.25, 13, 0.6);
    b.m('00000*2 .000. .....*10 00000*7'); b.cell(-14.5 * R, 0, 4.4, true); tumba(-2.5 * R, -2, 1); } W.lago[1] = b.s;

  b.section('El goteo').curve({ yaw: 0, pitch: 3, roll: 0 }, 140).curve({ pitch: 9 }, 380).control(-20); { gotea(5.5 * R, 6, [-2, -1]); gotea(12 * R, 9, [0, 1]); gotea(17.5 * R, 13, [-2, -1]); gotea(23 * R, 18, [-1, 1]); b.cell(16 * R, 0, 1);
    b.m('00000*8 ..... 0000.*2 00000*17'); }

  // a la izquierda. Primero la calzada de la izquierda se acaba y hay que haber subido un piso por la derecha; al bajar, el puente; y al final el cristal roza y solo valen toques (nada alto detrás: bajo el techo no se vería)
  b.section('La geoda').curve({ yaw: -13, pitch: 2, roll: -7 }, 130).curve({ pitch: 2 }, 420).control(-20); W.geoda = [b.s, 0]; { const s = b.s, y = b.y; bajo(s + 28.5 * R, s + 37.5 * R, y);
    b.m('00000*7 ..... 00.00*2 00.11*2 ...11*2 ...1d ..... 000..*2 .....'); /* puente de cristal */ b.m('.ggg.*3 ..... ggg..*3 ..... ..ggg*3 ..... 0.000*3 ..... 00.00*3 00000*6'); } W.geoda[1] = b.s;

  // la sala: se sale del techo bajo y ahí está, colgado del techo, el colmillo. La calzada se acaba ante él y ante un muro; cruje, cae al río de punta y se vence hasta apoyarse en la pared, que revienta. Su costado partido es la rampa
  // todo está ya en su sitio para la simulación; el dibujo llega a él dos segundos antes (src/decorado/w3l2.ts)
  b.section('El colmillo', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 130).control(20); W.cae = b.s;
  b.m('00000*8 ..... 00000*5 ..... 000..*4 ..... ..000*4 ..... 00000*5 ..... 00000*9'); b.cell(-7 * R, 0, 1).cell(-20 * R, -1, 1).cell(-15 * R, 1, 1); b.gap(28, -1.5); W.rampa = b.s; W.yr = b.y;
  { const n = b.blocks.length; b.curve({ pitch: 30 }, 80).m('.000.*4 ..... 00000*6'); b.cell(-9 * R, 0, 1).cell(-6.5 * R, 0, 4.4, true).cell(-3 * R, 0, 1); for (const q of b.blocks.slice(n)) q.propio = true; W.punta = b.s; W.luz = W.rampa + 165; }
  // y del canto, por el boquete, fuera: el vuelo más largo del mapa, cuesta abajo
  b.curve({ pitch: 0 }, 130).gap(3 * R, -12).cell(-1.5 * R, 0, 8).m('00000*7');

  // lo más difícil, ya a la luz: las tres reglas seguidas
  b.section('La claraboya').curve({ yaw: -6, pitch: 0 }, 140).curve({ pitch: 9 }, 440).control(-50); { seta(5 * R + 18, 36, 0, 14, 0.4); gotea(13 * R, 7, [-2, -1]); gotea(17.5 * R, 11, [1, 2]); gotea(29.5 * R, 18, [1, 1]);
    b.m('00000*5 .....*4 00000*2 00.00*4 ..... 00000*3 ..... 00...*3 ..... .00..*3 ..... ..00.*3 ..... ...00*3 ..... 00000*2'); }
  b.curve({ pitch: 9 }, 120).control(-30); { b.m('00000*3 .000.*2'); seta(R, 74, 0, 24); W.sale = b.s; b.gap(7 * R, -3).curve({ pitch: 0, yaw: 0 }, 200); }
  b.section('Fuera', true).m('00000*15');

  const clar = b.sections.find((x) => x.name === 'La claraboya')!.s; b.oleada(-b.s, [{ k: 'taladro', s: W.espiral[1]! - 32, carril: -2 }, { k: 'embestida', s: W.lago[0]! + 518, lado: -1 }, { k: 'taladro', s: clar - 72, carril: 0 }]); b.claros.push([W.mirador - 40, W.mirador + 200], [W.cae - 100, W.sale + 160]);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
export default mapa as (() => Level) | null;
