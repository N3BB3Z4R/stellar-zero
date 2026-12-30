// Mar de fondo (w9l1), mapa 1 de Marejada: «el mar respira y tú saltas con él». Alta mar al amanecer que se va cargando. Oleaje en src/sim/ola.ts; lo que se ve solo aquí, en src/decorado/w9l1.ts.
// El juguete es la cresta que lanza, tres veces y cada vez más alta: 9 m en «Arriba o abajo», 28 en «La primera montaña» y la proa del petrolero.
//  1 Bocana (0)            sales entre dos espigones; un hueco con el pulso para probar            5 carriles, a ras de agua
//  2 El pulso (400)        saltar con la puerta de luz: una ola sí y otra no, y luego todas        5 carriles, ola de 4 m
//  3 Arriba o abajo (1160) abajo se rueda; por la pasarela, impulso y celdas, y el mar la abre     dos pisos, ola de 9 m
//  4 Las balsas (1920)     curva tumbada sobre balsas que se hunden al pisarlas: ir hacia dentro   de 3 a 2 carriles, peralte
//  5 La primera montaña    se sube entera, se ve lo que hay detrás y se baja volando               de 5 a 3 carriles, ola de 28 m
//  6 El petrolero          rampa de popa, dos compases de cubierta que se tumba y salto por proa   14 m sobre el mar, 5 carriles con carga suelta
//  7 La estela             curva al otro lado, balsas y una ola que barre desde la derecha: hay que apartarse  de 4 a 2 carriles
//  8 Se carga              montañas de 50 m con lluvia: islas en diagonal de valle a cresta        de 3 a 2 carriles
//  9 Dos dobles            dos saltos seguidos y respiro, dos veces, la segunda más estrecha       de 4 a 3 carriles
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
/** Dónde está el barco: lo pone el trazado y lo lee el decorado. `sube`, donde empieza la rampa; `popa` y `proa`, la cubierta; `alto`, lo que levanta sobre el mar. */
export const BARCO = { sube: 0, popa: 0, proa: 0, alto: 14, cajas: [] as { s: number; x: number; ph: number }[] };

function marDeFondo(): Level {
  const b = new Kit({ id: 'w9l1', world: 8, index: 0, name: 'Mar de fondo', hint: 'Salta cuando la puerta de luz te alcance: la ola te sube el doble. Puerta roja: detrás no hay pista.', g: 38, bpm: 128, m2: true, canta: 8 });
  /** Balsas de `L` metros que se hunden `t` segundos después de pisarlas. */
  const balsas = (F: [number, number][], L = 40, t = 0.8) => { for (const [a, c] of F) { b.put(0, L, a, c, { trigger: { type: 'collapse', delay: t } }); b.s += L; } };

  b.section('Bocana').m('00000*8').oleaje([{ amp: 4, pulsos: 4, len: 860, paso: 240 }, { amp: 9, pulsos: 8, len: 720, paso: 260 }, { amp: 6, pulsos: 8, len: 620, paso: 320 }, { amp: 28, pulsos: 12, len: 1120, paso: 420 }, { amp: 20, pulsos: 16, len: 1240, paso: 420 }, { amp: 7, pulsos: 8, len: 600, paso: 420 }, { amp: 50, pulsos: 16, len: 960, paso: 420 }, /* hasta pasada la última marea: sin ola debajo, su hueco no se salta */ { amp: 4, pulsos: 4, len: 1140 }], 240);
  b.m('00000*3 0000.*2 ..... .0000*2 00000*3');

  // una sí y otra no, para cogerle el aire; después todas, y la calzada se va de lado entre golpe y golpe
  b.section('El pulso').marea(340, { e: 0.28, h: 1.25 }).m('00000*17').control(-30).marea(380, { e: 0.28, h: 1.25, ds: 30 }).m('000..*5 .000.*4 ..000*5 .000.*4 00000*2');

  // por abajo se culebrea; por arriba, recto y deprisa, pero el mar abre la pasarela en cada cresta
  b.section('Arriba o abajo').m('00000*3'); const H = 3 * b.H; b.y += H; b.marea(420, { piso: 0, e: 0.3, h: 1.25, ds: 60 });
  for (const [ds, len, i] of [[60, 140, 0], [200, 60, 1], [260, 240, 0]] as const) b.put(ds, len, 1, 2, { y: b.y, surf: i ? 'impulso' : 'normal', th: 1.2 + H });
  for (const ds of [230, 450]) b.cell(ds, 1.5, 1, true);
  b.y -= H; b.put(0, 60, 0.5, 2, { up: H }); b.m('00000*3 000..*3 00...*3 ..... .00..*3 .c0..*2 ..0..*2 .00.. 00...*3 ..... ..000*4 .000.*2 00000*4').control(-60);

  // a la derecha: empuja a la izquierda, y lo seguro está por dentro
  b.section('Las balsas').curve({ yaw: 20, roll: 14 }, 140).m('00000*3'); balsas([[-1, 2], [0, 2], [1, 2], [0, 1], [-1, 0], [-2, -1], [-2, 0], [-1, 1], [1, 2], [1, 2], [0, 2]]);
  b.curve({ yaw: 0, roll: 0 }, 140).m('00000*5').control(-50);

  // subida en eses, boyas en lo alto y bajada con dos huecos en diagonal
  b.section('La primera montaña').m('00000*2 000..*2 00...*3 000.. .000. ..000 ...00*3 ..000 00000*4 0#0#0 00000*3 .000.*2 0i0i0*2 ..000*2 ..... 00...*4').control(-30).m('000..*2 .000. ..000 ...00*3 ..... .00..*3 00... 0c0..*2 .000.*2 00000*5');

  // silencio: 260 m limpios para verlo subir por la izquierda
  b.section('El petrolero').control(-20).m('00000*11'); BARCO.sube = b.s; BARCO.cajas = []; const n0 = b.blocks.length;
  b.floor(120, -1, 1, { up: BARCO.alto }); BARCO.popa = b.s; b.cubierta(620, 9, 16);
  const caja = (ds: number, x: number, ph: number) => { b.put(ds, 12, x, x, { y: b.y + 3.2, th: 3.2, role: 'crane', w: 6, motion: { axis: 'x', amp: 7, beats: 16, phase: ph, shape: 'sine' } }); BARCO.cajas.push({ s: b.s + ds, x, ph }); };
  caja(230, 1, 0.75); caja(372, -1, 0.75); caja(528, 1, 0.75);
  // escotillas abiertas a un lado y a otro; al final, la proa
  b.m('00000*8 ..000*3 00000*2 000..*3 00000 00#00 00000*2 ...00*3 0c000 00...*2 00000*2 .0i0.*3'); BARCO.proa = b.s;
  for (let i = n0; i < b.blocks.length; i++) b.blocks[i]!.propio = true;
  b.gap(62, -BARCO.alto).m('00000*13').control(-20);

  b.section('La estela').curve({ yaw: -20, roll: -14 }, 140).m('00000*2'); balsas([[-2, 1], [-2, 0], [-1, 0], [0, 1], [1, 2], [0, 1]]);
  b.curve({ yaw: 0, roll: 0 }, 140).m('00000*3').control(-20).barrido(20, 1, { ancho: 18 }).m('00000*7 0000.*2 000..*6');

  // islas en diagonal de valle a cresta; después el mar se abre dos veces enteras
  b.section('Se carga').m('00000').control(-10).m('00...*4 ..... ..00.*3 ...00*3 ..... .00..*3 .000.*3 00...*3 ..... ..c0.*3 ..000 ...00*3 .....*2 .00..*3 ..000*2 .000. 00...*2 00000*3');

  b.section('Dos dobles').m('00000*4').control(-40);
  for (const [i, r] of ['.0000*5 .000.*8 000..*5', '000..*6 .000.*6 ..000*6'].entries()) { b.marea(370, { e: 0.28, h: 1.25 }).m(r).m(i ? '00000*3' : '00000 00c00 00000*2'); if (!i) b.control(-20); }
  b.section('Meta', true).m('00000*13');
  // un ariete al salir de las balsas, un taladro al caer del petrolero y otro ariete antes de los dobles
  b.oleada(-b.s, [{ k: 'embestida', s: 2360, lado: 1 }, { k: 'taladro', s: 4680, carril: -1 }, { k: 'embestida', s: 6244, lado: -1 }]);
  return b.build();
}
const mapa: (() => Level) | null = marDeFondo;
export default mapa;
