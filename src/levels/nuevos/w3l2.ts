// La garganta (w3l2): «se te hunde la cueva encima y sales volando por el agujero, a la luz del día».
// Una caverna de quinientos metros con un río al fondo, setas como plazas y cristales que brillan solos. Regla del mapa: EL TECHO MANDA. Las puntas de cristal encendidas dicen lo bajo que está: donde brillan, toque corto; donde no hay techo, salto entero.
// Juguete: la seta. Se cae en su sombrero y te devuelve; pulsando en lo alto del bote, vuelas el doble. Tres veces: la que se elige, la fila que cruza el lago y la grande del final, que te saca por la claraboya.
// 1 La boca        (0-378)      valle ancho hacia la montaña abierta; dos huecos y un cambio de lado. El día se queda atrás
// 2 La gatera      (378-900)    el techo baja hasta rozar: solo toques, a oscuras, entre cristales
// 3 Las setas      (900-1448)   balcón de 7 m y la caverna entera de golpe; por la izquierda calzada con huecos, por la derecha de sombrero en sombrero
// 4 La espiral     (1448-2222)  peralte a la derecha, 230 grados alrededor de la columna maestra: primero se esquivan pilares, después ceden las losas de fuera
// 5 El lago        (2222-3212)  a ras de agua: islas en diagonal, cresta y la fila de setas
// 6 El goteo       (3212-3752)  rocas que caen a compás, un lado y luego el otro: se cruza por donde acaba de romperse
// 7 La geoda       (3752-4454)  peralte a la izquierda, cuesta arriba por dentro de la piedra: bajo el cristal, toque; en las cúpulas, arriba un piso
// 8 El hundimiento (4454-5192)  silencio, crujido, y el techo entero se viene abajo delante: entra el día y se corre por las losas que caen
// 9 La claraboya   (5192-6092)  goteo, techo y diagonal, ya a la luz; la seta grande, y fuera
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
/** Lo que necesita el decorado (src/decorado/w3l2.ts): lo rellena el propio mapa. Metros de pista. */
export const CUEVA = { bajos: [] as [number, number, number][], setas: [] as { s0: number; s1: number; x: number; y: number; w: number }[], espiral: [0, 0], lago: [0, 0], geoda: [0, 0], cae: 0, sale: 0, mirador: 0, pilares: [] as number[], gotas: [] as number[], losas: [] as number[] };
/** Alto del techo donde brillan los cristales: un toque pasa; un salto entero roza y se queda corto. */
export const BAJO = 3.15;
const GOTA = 36;

function mapa(): Level {
  const b = new Kit({ world: 2, g: 42, bpm: 122, m2: true, id: 'w3l2', index: 7, name: 'La garganta', hint: 'Bajo los cristales, toque corto. Donde no hay techo, salto entero.' }), W = CUEVA, R = b.R;
  W.bajos = []; W.setas = []; W.pilares = []; W.gotas = []; W.losas = [];
  /** Techo de `s0` a `s1`: baja en 90 m desde donde no llega ni el mejor rebote, y al final se levanta de golpe. De cien metros de grueso: por encima no se corre. */
  const bajo = (s0: number, s1: number, y: number) => { const pon = (a: number, z: number, h: number) => { b.put(a - b.s, z - a, -2.4, 2.4, { y: y + h + 100, th: 100, role: 'roof' }).propio = true; }; for (let i = 0; i < 18; i++) pon(s0 + i * 5, s0 + i * 5 + 5, BAJO + 3.6 * (1 - i / 18) ** 1.4); pon(s0 + 90, s1, BAJO); W.bajos.push([s0, s1, y]); };
  /** Seta: sombrero de `len` metros con el centro en el carril `x`. */
  const seta = (ds: number, len: number, x: number, w: number, dy = 0) => { const q = b.put(ds, len, x, x, { w, y: b.y + dy, surf: 'resonante' }); q.propio = true; W.setas.push({ s0: q.s0, s1: q.s1, x: x * 6, y: q.y0, w }); };
  /** Columna de piedra que atraviesa la calzada. */
  const pilar = (ds: number, a: number, z = a) => { const q = b.put(ds, 6, a, z, { y: b.y + 30, th: 30, role: 'pillar' }); q.propio = true; W.pilares.push(q.id); };
  /** Fila de rocas que gotean: los carriles de `A` y los de `B` se turnan cada dos pulsos. */
  const gotea = (ds: number, A: [number, number], B: [number, number], fase = 0) => { for (const [[a, z], f] of [[A, fase], [B, fase + 0.5]] as const) { const q = b.put(ds, 7, a, z, { y: b.y + 6 + GOTA, th: 6, role: 'press', motion: { axis: 'y', amp: GOTA, beats: 4, phase: f, shape: 'gota' } }); q.propio = true; W.gotas.push(q.id); } };

  b.section('La boca').curve({ yaw: 4, pitch: -5 }, 40).curve({ pitch: 6 }, 340).aviso('toque', 70)
    .m('00000*7 ..... 000..*4 ..... ..000*4 00000*4');

  // el techo baja: huecos de una fila, que con un toque sobran y con un salto entero acaban en golpe
  b.section('La gatera').curve({ yaw: -5, pitch: -8 }, 110).curve({ pitch: 7 }, 420).control(-30); { const s = b.s; bajo(s + 2 * R, s + 24 * R, b.y + 0.5); // la isla sube medio metro: a fondo no se pasa rodando
    b.m('00000*4').gap(R, 0.5).m('00000*3 ..... 000..*4 ..... ..000*4 ..... .000.*3 ..... 00.00*3 00000*3'); }

  // sale al vacío: siete metros más abajo, la caverna entera. Ciento cincuenta metros para mirarla
  b.section('Las setas').gap(26, -7.5).curve({ yaw: 3, pitch: -7 }, 130); W.mirador = b.s;
  b.m('00000*9').control(-60).curve({ pitch: 7 }, 420); { const at = (k: number) => k * R;
    seta(at(1), 32, 1.5, 11); seta(at(4) + 6, 34, 1.5, 11, 0.4); seta(at(7) + 14, 36, 1.5, 11, 0.8); b.cell(at(5) + 14, 1.5, 4.5, true).cell(at(8) + 26, 1.5, 5, true);
    b.m('00... ..... 00...*3 ..... 00...*3 ..... 00...*2 000..*2 00000*6'); }

  // a la derecha: empuja hacia fuera, a la izquierda. Primero columnas que se rodean; por dentro, el hilo del derrape
  b.section('La espiral').curve({ yaw: 27, pitch: -9, roll: 11 }, 140).control(20); W.espiral = [b.s, 0]; { pilar(8 * R, -2, -1); pilar(13 * R, 0, 1); pilar(18 * R, -2, 0); pilar(18 * R, 2); 
    b.m('00000*13 00000*8 .....').m('xxx00*4 xxx0c .....  xx000*4 ..... xxxx0*4 xxx0i ..... 00000*4', { delay: 0.6 }); } W.espiral[1] = b.s;

  // a ras de agua, en un valle largo que lo enseña todo
  b.section('El lago').curve({ yaw: -9, pitch: -8, roll: -6 }, 160).control(20); W.lago = [b.s, 0]; b.m('00000*6').curve({ pitch: 5 }, 420)
    .m('..... ..000*3 ..... 000..*3 0.000 00.00 000.0 0000. 00000*3 ..... ...00*3 ..00c ..000*2 00000*3');
  b.curve({ pitch: -3 }, 100).curve({ pitch: 9 }, 400).control(-20); { seta(6 * R + 8, 38, -1, 16); seta(9 * R + 12, 40, 1, 16, 0.3); seta(12 * R + 16, 42, -1, 16, 0.6);
    b.m('00000*5 .000. .....*10 00000*8'); b.cell(-15.5 * R, 0, 4.4, true); } W.lago[1] = b.s;

  b.section('El goteo').curve({ yaw: 5, pitch: 0, roll: 0 }, 140).curve({ pitch: 9 }, 420).control(-40); { gotea(6 * R, [-2, -0.5], [0.5, 2]); gotea(11 * R, [-2, 0], [1, 2]); gotea(16 * R, [-2, -1], [0, 2]); gotea(22 * R, [-2, -0.5], [0.5, 2]); gotea(26 * R, [-2, -0.5], [0.5, 2], 0.25);
    b.m('00000*8 ..... 00000*10 ..... 00000*4 0000c 00000*5'); }

  // cuesta arriba y a la izquierda. Primero, bajo el cristal, toques; después se abre la cúpula y por la derecha se suben dos pisos
  b.section('La geoda').curve({ yaw: -20, pitch: -3, roll: -9 }, 130).curve({ pitch: 9 }, 520).control(-20); W.geoda = [b.s, 0]; { const s = b.s, y = b.y; bajo(s + 2 * R, s + 11.5 * R, y);
    b.m('00000*7 ..... 0.000*3 ..... 00.00*3 00.11*2 00.11 ..... 11.00*2 1d.00 11.00 ..... 00000*3 00.11*3 ..... 00.22 00.2k 00.22 ..... 00000*4'); } W.geoda[1] = b.s;

  // dos segundos y medio de nada, y el techo
  b.section('El hundimiento', true).curve({ yaw: 0, pitch: -10, roll: 0 }, 130).control(40).m('00000*12'); W.cae = b.s;
  b.curve({ pitch: 8 }, 540); { const s = b.s, y = b.y, losa = (ds: number, len: number, a: number, z: number, dy: number, delay = 9, y0 = y) => { const q = b.put(ds, len, a, z, { y: y0, trigger: { type: 'losa', dist: 60, dur: 2.2, dy, delay } }); W.losas.push(q.id); };
    b.m('00000*3 .....'); losa(0, 5 * R, -2, -0.5, 5); losa(0, 5 * R, 0.5, 2, 5, 1.3); /* las siguientes esperan algo más bajas: la de antes ya ha caído cuando se salta */ losa(6 * R, 5 * R, 0.5, 2, 3.8, 9, y - 1.2); losa(6 * R, 5 * R, -2, -0.5, 3.8, 1.3, y - 1.2); losa(12 * R, 5 * R, -1, 1, 3.8, 2, y - 1.2); void s; b.s += 17 * R; b.y = y - 5; b.m('..... 00000*7'); }

  // lo más difícil, ya a la luz: las tres reglas seguidas
  b.section('La claraboya').curve({ yaw: -6, pitch: 0 }, 140).curve({ pitch: 9 }, 440).control(-50); { seta(5 * R + 18, 36, 0, 20, 0.4); gotea(11.5 * R, [-2, -0.5], [0.5, 2], 0.25); gotea(16 * R, [-2, -0.5], [0.5, 2]);
    b.m('00000*5 .....*4 00000*2 00.00*4 ..... 00000*3 ..... 00...*3 ..... .00..*3 ..... ..00.*3 ..... ...00*3 ..... 00000*2'); }
  b.curve({ pitch: 9 }, 120).control(-30); { b.m('00000*3 .000.*2'); seta(1.4 * R, 62, 0, 24); W.sale = b.s; b.gap(7 * R, -3).curve({ pitch: 0, yaw: 0 }, 200); }
  b.section('Fuera', true).m('00000*15');

  const clar = b.sections.find((x) => x.name === 'La claraboya')!.s; b.oleada(-b.s, [{ k: 'taladro', s: W.espiral[1]! - 32, carril: -2 }, { k: 'embestida', s: W.lago[0]! + 518, lado: -1 }, { k: 'taladro', s: clar - 72, carril: 0 }]); b.claros.push([W.mirador - 40, W.mirador + 200], [W.cae - 230, W.sale + 160]);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
export default mapa as (() => Level) | null;
