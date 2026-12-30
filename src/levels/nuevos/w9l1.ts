// Mar de fondo (w9l1), mapa 1 de Marejada: «el mar respira y tú saltas con él». Alta mar al amanecer que se va cargando. Oleaje en src/sim/ola.ts; lo que se ve solo aquí, en src/decorado/w9l1.ts.
// El juguete es la cresta que lanza, tres veces y cada vez más alta: 6 m en «Arriba o abajo», 24 en «La primera montaña» y la proa del petrolero.
//  1 Bocana (0)            sales entre dos espigones; un hueco con el pulso para probar            5 carriles, a ras de agua
//  2 El pulso (400)        saltar con la puerta de luz: una ola sí y otra no, y luego todas        5 carriles, ola de 2,6 m; siempre un carril firme
//  3 Arriba o abajo (1160) abajo se rueda; por la pasarela, impulso y celdas, y el mar la abre     dos pisos, ola de 6 m
//  4 Las balsas (1920)     curva tumbada sobre balsas que se hunden al pisarlas: ir hacia dentro   de 3 a 2 carriles, peralte
//  5 La primera montaña    se sube entera, se ve lo que hay detrás y se baja volando               de 5 a 3 carriles, ola de 24 m
//  6 El petrolero          rampa de popa, dos compases de cubierta que se tumba y salto por proa   14 m sobre el mar, 5 carriles con carga suelta
//  7 La estela             curva al otro lado y balsas; el mar se vacía y el barco del que acabas de saltar te pasa por encima, montado en la ola: un salto y dos cambios bajo la quilla
//  8 Se carga              su estela barre desde la derecha; montañas de 40 m con lluvia, islas en diagonal de valle a cresta  de 3 a 2 carriles
//  9 Dos dobles            dos mareas seguidas y respiro, dos veces: el carril firme baja de dos a uno  de 4 a 1 carril firme
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
/** Dónde está el barco: lo pone el trazado y lo lee el decorado. `sube`, donde empieza la rampa; `popa` y `proa`, la cubierta; `alto`, lo que levanta sobre el mar. */
export const BARCO = { sube: 0, popa: 0, proa: 0, alto: 14, cajas: [] as { s: number; x: number; ph: number }[] };

/** El gran momento: metro en que la proa te alcanza, metros que te tiene debajo y metro en que se parte. */
export const PASA = { at: 5240, dentro: 300, parte: 5870 };

function marDeFondo(): Level {
  const b = new Kit({ id: 'w9l1', world: 8, index: 0, name: 'Mar de fondo', hint: 'Salta cuando la puerta de luz te alcance: la ola te sube el doble. Puerta roja: detrás no hay pista.', g: 38, bpm: 128, m2: true, canta: 8 });
  /** Balsas de `L` metros que se hunden `t` segundos después de pisarlas. */
  const balsas = (F: [number, number][], L = 40, t = 0.8) => { for (const [a, c] of F) { b.put(0, L, a, c, { trigger: { type: 'collapse', delay: t } }); b.s += L; } };

  b.section('Bocana').m('00000*6 000.. 00...').oleaje([{ amp: 2.6, pulsos: 4, len: 860, paso: 240 }, { amp: 6, pulsos: 8, len: 720, paso: 260 }, { amp: 5, pulsos: 8, len: 620, paso: 320 }, { amp: 24, pulsos: 12, len: 1120, paso: 420 }, { amp: 20, pulsos: 16, len: 1240, paso: 420 }, { amp: 7, pulsos: 8, len: 400, paso: 220 }, /* el valle de la ola: el mar se vacía antes del barco */ { amp: 0.8, pulsos: 8, len: 530, paso: 420 }, { amp: 40, pulsos: 16, len: 800, paso: 420 }, /* hasta pasada la última marea: sin ola debajo, su hueco no se salta */ { amp: 2.6, pulsos: 4, len: 1140 }], 240);
  b.m('00...*2 000.. .0000 0000. ..... .0000 ..000 ...00 ..000 .0000');

  // siempre hay un carril firme (`w`) que la marea no se traga: dos carriles al principio, uno después, y cambia de lado. Lo que se hunde es la recta, con el impulso y las celdas: eso se gana saltando con el pulso
  b.section('El pulso').marea(340, { e: 0.28, h: 1.25 }).m('ww000*3 ww00c 0ww00*2 00ww0*2 000ww c00ww 00ww0*2 0ww0. 0ww0i wwwww*3').control(-30).marea(380, { e: 0.28, h: 1.25, ds: 30 }).m('wwww0 ww00.*2 ww0c. 0ww0.*2 .0ww0*2 ..0ww*3 ..0pw .0ww0*2 0ww0.*2 ww00. ww00c 0ww00 00ww0');

  // por abajo se culebrea; por arriba, recto y deprisa, pero el mar abre la pasarela en cada cresta
  b.section('Arriba o abajo').m('00w00 00000*2'); const H = 3 * b.H; b.y += H; b.marea(420, { piso: 0, e: 0.3, h: 1.25, ds: 60 });
  for (const [ds, len, x0, x1, i] of [[60, 70, 1, 2, 0], [130, 70, 2, 2, 0], [200, 60, 1, 2, 1], [260, 80, 1, 1, 0], [340, 50, 1, 2, 0], [390, 70, 2, 2, 0], [460, 40, 1, 1, 0]] as const) b.put(ds, len, x0, x1, { y: b.y, surf: i ? 'impulso' : 'normal', th: 1.2 + H });
  for (const [ds, x] of [[165, 2], [300, 1], [425, 2]] as const) b.cell(ds, x, 1, true);
  b.y -= H; b.put(0, 60, 0.5, 2, { up: H }); b.m('00000 000..*2 0....*2 00... .00..*3 ..... 00... .00..*2 .c0..*2 ..0..*2 .00.. 00...*3 ..... ..000 ...00*2 ..00. ..... .00.. 00...*2 000.. 00000').control(-20);

  // a la derecha: empuja a la izquierda, y lo seguro está por dentro
  b.section('Las balsas').curve({ yaw: 20, roll: 14 }, 140).m('00000*3'); balsas([[-1, 2], [0, 2], [1, 2], [0, 1], [-1, 0], [-2, -1], [-2, 0], [-1, 1], [1, 2], [1, 2], [0, 2]]);
  b.curve({ yaw: 0, roll: 0 }, 140).m('00000 00... 000.. 00000*2').control(-50);

  // subida en eses, boyas en lo alto y bajada con dos huecos en diagonal
  b.section('La primera montaña').m('00000*2 0000.*2 00...*3 000.. .00.. ..00. ...00*3 ..000 .000. .00..*2 000.. 0#0#0 00000 .0000 ...00 .000.*2 0i0i0*2 ..000*2 ..... 00...*4').control(-30).m('000..*2 .000. ..00. ...00*3 ..... .00..*3 00... 0c...*2 .00..*2 ..00. ...00*2 ..00. .000.');

  // silencio: 260 m limpios para verlo subir por la izquierda
  b.section('El petrolero').control(-20).m('.00.. 00...*2 .000. ..000 ...00*2 ..00. .000.*2 00000'); BARCO.sube = b.s; BARCO.cajas = []; const n0 = b.blocks.length;
  b.floor(120, -1, 1, { up: BARCO.alto }); BARCO.popa = b.s; b.cubierta(620, 9, 16);
  const caja = (ds: number, x: number, ph: number, amp = 7) => { b.put(ds, 12, x, x, { y: b.y + 3.2, th: 3.2, role: 'crane', w: 6, motion: { axis: 'x', amp, beats: 16, phase: ph, shape: 'sine' } }); BARCO.cajas.push({ s: b.s + ds, x, ph }); };
  caja(230, 2, 0.75, 3); caja(372, -1, 0.75); caja(528, 1, 0.75);
  // escotillas abiertas a un lado y a otro, y una de banda a banda; al final, la proa
  b.m('00000*2 00...*3 000.. .000. ..00. ...00*2 ..000 00000 .0000 .00..*3 0000. 00#00 00000 ..... ...00*3 0c000 00...*2 000.. .0000 .0i0.*3'); BARCO.proa = b.s;
  for (let i = n0; i < b.blocks.length; i++) b.blocks[i]!.propio = true;
  b.gap(62, -BARCO.alto).m('00000*4').control(-30);

  b.section('La estela').curve({ yaw: -20, roll: -14 }, 140).m('0000.*2'); balsas([[-2, 1], [-2, 0], [-1, 0], [0, 1], [1, 2], [0, 1]]);
  b.curve({ yaw: 0, roll: 0 }, 140).m('.00.. 000.. 0000. 00000');
  // el mar se vacía, las paredes de la ola adelantan por los dos lados y la proa pasa por encima; debajo, un salto y tres cambios anchos
  b.m('..000*2 ...00*2 .000. 000..*2 00...*2 ..... 000.. 0000. 00000*2'); PASA.at = b.s;
  b.m('0000. .000.*2 .00..*2 000.. ..... .000.*2 ..00.*2 .000. 00000*3'); PASA.dentro = b.s - PASA.at; PASA.parte = b.s + 330;

  // islas en diagonal de valle a cresta; después el mar se abre dos veces enteras
  b.section('Se carga').m('00000*2').control(0).barrido(20, 1, { ancho: 18 }).m('00000*4 0000.*2 00...*3 000.. .00..*2 ..00. ...00*3 ..... ..000*2 .000. .00..*2 00... .00..*2 ..... .0000 ..c0.*2 .0000 ...00*3 ..00. .00..*2 ..000*2 .000. 00... 000.. .0000 ..000*2');

  const dobles = b.s; b.section('Dos dobles').m('..000 .0000 00000*2').control(-40);
  for (const [i, r] of ['0ww00 .0ww0 ..0ww*2 c.0ww .0ww. .ww0. ww0..*2 ww0i. .ww.. ..ww. ..0ww ..ww0 ..w0c .ww0. ww0..*2', 'w00..*2 ww0i. .w00.*2 .ww0. ..w0c*2 ..ww0 ...w0 ..... ...w0 ..0ww ..00w ..0ww ..ww0*2 ..w0i'].entries()) { b.marea(370, { e: 0.28, h: 1.25 }).m(r).m(i ? '..w00 .0000 00000' : 'ww000 00c00 00000*2'); if (!i) b.control(-20); }
  b.section('Meta', true).m('00000*13');
  // un ariete al salir de las balsas y otro antes de los dobles
  b.oleada(-b.s, [{ k: 'embestida', s: 2360, lado: 1 }, { k: 'embestida', s: dobles - 38, lado: -1 }]);
  return b.build();
}
const mapa: (() => Level) | null = marDeFondo;
export default mapa;
