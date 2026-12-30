// Muestra de Marejada (mundo 9): de la calma al temporal y por debajo del agua. Fuera de la lista; se abre con ?nivel=24. Es el ensayo de los tres mapas del mundo.
import { Kit } from './kit.ts';
import type { Surf } from '../sim/types.ts';
export function olasPrueba() {
  const b = new Kit({ id: 'olas', world: 8, index: 3, name: 'Marejada (muestra)', hint: 'En la cresta vuelas, en el valle aguantas. Puerta roja: detrás no hay pista.', g: 38, bpm: 128, m2: true, canta: 8 });
  /** Losas de `L` metros que se lleva el mar `t` segundos después de pisarlas. */
  const losas = (F: [number, number][], L = 40, t = 0.8) => { for (const [a, c] of F) { b.put(0, L, a, c, { trigger: { type: 'collapse', delay: t } }); b.s += L; } };
  const tira = (ds: number, len: number, a: number, c: number, y: number, surf: Surf = 'normal', th = 1.2) => b.put(ds, len, a, c, { y, surf, th });

  b.section('Calma').m('00000*7');
  // calma, marejada, dos montañas y media de temporal; muere donde la pista se hunde
  b.oleaje([{ amp: 4, pulsos: 4, len: 720, paso: 240 }, { amp: 9, pulsos: 8, len: 880, paso: 320 }, { amp: 28, pulsos: 12, len: 2700 }], 300);
  b.m('00000*7 ..... 000..*4 ..000*3').marea(400, { e: 0.28, h: 1.25 }).m('00000*8 .000.*6 000..*3 ..000*3').control(-20);

  // abajo se zigzaguea entre charcos; arriba, impulso y celdas, y el mar abriendo huecos. Luego, para todos
  b.section('Marejada'); const H = 3 * b.H; b.y += H; b.marea(500, { piso: 0, e: 0.3, h: 1.4, ds: 60 });
  for (const [ds, len, s] of [[60, 160, 'normal'], [220, 60, 'impulso'], [280, 280, 'normal']] as const) tira(ds, len, 1, 2, b.y, s, 1.2 + H);
  for (const ds of [250, 500]) b.cell(ds, 1.5, 1, true); b.y -= H;
  b.put(0, 60, 0.5, 2, { up: H }); b.m('00000*3 000..*2 00...*3 .00..*3').gap(30).m('.0...*2 0c0..*2 00...*3').gap(30).m('.0...*2 .00..*3 000..*3 00000*2').marea(280, { e: 0.3, h: 1.4, ds: -40 }).m('00000*4 000..*5 .000.*4');

  // se sube entera, se ve desde arriba lo que viene y se baja. En el valle un salto dura menos de medio segundo: los huecos son cortos y se cambian de lado rodando
  b.section('La primera montaña').m('00000*3').control(-30).m('.00..*3 ..00.*3 ...00*3 ..... ...00*2 ..00.*2 .00..*2 .0...*3 0i0i0*2 00000*2 0...0*4 ..... 00000*2 ..00.*2 ...00*3 ..... ..00.*2 .00..*2 c00..*1 00000*2');

  b.section('Temporal').marea(720, { e: 0.35, h: 2.05 }).m('00000*3 000..*7 .000.*4 ..000*6 0000c .000.*5 000..*7 00000*4').control(-60);
  // la pared entra por la derecha: hay que ir hacia ella o saltarla
  b.barrido(-20, 1, { ancho: 20 }).wind(0, 800, -5).m('00000*3 ..000*13 .0000*2');
  losas([[-1, 1], [-1, 0], [-1, 0], [-2, -1], [-2, -1], [-1, 0], [0, 1], [1, 2], [1, 2], [0, 1], [-1, 0]], 36, 0.6);

  b.section('Se cierra').m('00000*2').control(-20).m('.000.*3 ..... ..00.*2'); losas([[0, 1], [-1, -1], [-1, 0], [1, 1]], 40, 0.5);
  b.sumerge(1420, 54); b.m('.000.*8');
  // bajo el agua se elige altura: la de abajo cruza el pecio por dentro; los aros suben al casco, que lleva impulso
  b.section('Bajo el agua').m('.000.*5 .00..*3'); b.wind(30, 330, 6);
  b.gap(110).m('..0..*3 .00..*3'); b.aro(-14, -0.5, 2.5).aro(60, 0, 11);
  b.gap(100); const y = b.y;
  tira(60, 260, -1, 1, y + 13, 'normal', 1); tira(320, 60, -1, 1, y + 13, 'impulso', 1); for (const d of [140, 220, 300]) b.cell(d, 0, 14, true);
  b.put(0, 300, -1.5, 1.5); for (const d of [-1, 1]) b.put(60, 200, d * 1.8, d * 1.8, { y: y + 8, th: 9, role: 'wall', w: 1.2 }); b.put(60, 200, -1.7, 1.7, { y: y + 9, th: 1.4, role: 'roof' });
  b.wall(105, 5, -1.5, 0.1, 5).wall(160, 5, -0.1, 1.5, 5).wall(215, 5, -1.5, 0.1, 5); b.cell(132, 0.9, 1); b.s += 300;
  // techo de hielo: el salto se corta
  b.wind(20, 260, -6); b.gap(90).control(40).m('.000.*3'); b.put(20, 220, -2, 2, { y: y + 9, th: 2.5, role: 'roof' });
  b.m('.00..*2 ..... ..... ...0.*3 ..... ..... .000.*3');

  const z = b.aguas[0]!.z; b.floor(Math.max(40, z - 60 - b.s), -1, 1); b.floor(60, -1, 1, { surf: 'impulso' });
  b.section('Afuera').floor(70, -1, 1, { up: 16, surf: 'impulso' }); b.cell(60, 0, 14).cell(110, 0, 15); b.y = 0; b.gap(170);
  b.section('Cubierta').cubierta(860, 11, 8).oleaje([{ amp: 6, pulsos: 8, len: 820, paso: 480 }, { amp: 48, pulsos: 16, len: 1440 }], 260);
  b.m('.000.*5 0000c 00000*4').control(-60);
  // contenedores que resbalan con la inclinación
  const caja = (ds: number, x: number, ph: number) => b.put(ds, 12, x, x, { y: b.y + 3.2, th: 3.2, role: 'crane', w: 6, motion: { axis: 'x', amp: 7, beats: 8, phase: ph, shape: 'sine' } });
  caja(50, -1, 0.75); caja(110, 1, 0.75); caja(215, 0, 0.75); caja(265, -1, 0.75); caja(265, 1, 0.75); caja(400, 0, 0.75); caja(460, -1, 0.75); b.m('00000*7').gap(30).m('00000*7').gap(30).m('000..*3 ..000*3 00000*2');

  b.section('La última').m('00000*3 ..00.*3 .00..*2 00000*2').control(-60).marea(940, { e: 0.4, h: 2.2, ds: 230 }).m('00000*4 00...*8 .000.*8 c000. ...00*8 .000.*6 00000*20');
  b.section('Meta', true).m('00000*14');
  return b.build();
}
