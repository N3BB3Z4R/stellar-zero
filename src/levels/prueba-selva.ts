// Muestra de la Selva colosal (mundo 12): la rama se dobla y te lanza. Fuera de la lista; se abre con ?nivel=39. Diseño, en tools/ref/plan/SELVA-LUNA.md; cómo se traza con ramas, en src/sim/rama.ts.
// Se cuenta así: «cada rama te lanza más arriba». Casi siempre hay un camino bajo que no castiga; arriba, impulso y celdas.
import { Kit } from './kit.ts';
export function selvaPrueba() {
  const b = new Kit({ id: 'selva', world: 11, index: 3, name: 'Selva colosal (muestra)', hint: 'La rama se hunde y te lanza: salta cuando la raya de luz pase por la nave.', g: 38, bpm: 116, m2: true, canta: 11 }), H = b.H;
  // se cae de un escalón en una rama ancha: baja, devuelve y te manda a quince metros; quien no salta sigue por el suelo. Las celdas de arriba, en el vuelo
  b.section('Primera rama').curve({ pitch: -4 }, 120).m('00000*8').gap(20, -6).rama(245, { a: -2, b: 2 }).cell(-20, 0, 14, true).curve({ pitch: 5 }, 200).gap(0, -1.2).m('00000*15').control(-110);
  // lanzado, el piso de arriba, a la izquierda y con impulso; si no, el suelo de la derecha, con un salto de más
  b.section('Piso de arriba').curve({ yaw: -9, roll: -14, pitch: 0 }, 160).gap(20, -6).rama(245, { a: -2, b: 2 });
  for (const [d, l, surf] of [[-5, 150, 'normal'], [145, 60, 'impulso'], [205, 150, 'normal']] as const) b.put(d, l, -2.8, -1.6, { y: b.y + 4 * H, th: 3, surf }).lvl = 2;
  b.cell(130, -2.1, 4 * H + 1, true).gap(0, -1.2).floor(170, 0, 2).gap(20).floor(190, 0, 2).cell(-60, 1);
  // plataformas colgadas de lianas, que se mecen a compás en un valle: se ve venir la siguiente
  b.section('Lianas').curve({ yaw: 0, roll: 0, pitch: -8 }, 120).gap(20, -3).m('00000*6').control(-30);
  for (const [i, len] of [120, 120, 130].entries()) { b.gap(20, i ? 0 : -1); if (i === 1) b.curve({ pitch: 7 }, 160); b.put(0, len, 0, 0, { w: 17, motion: { axis: 'x', amp: 5, beats: 8, phase: i * 0.5, shape: 'sine' } }); b.cell(len / 2, 0); b.s += len; }
  b.gap(20);
  // hojas que lanzan solas: tres pisos hacia la copa, cambiando de lado. Quien falla una sigue por abajo
  b.section('Escalera de hojas').m('00000*8').control(-90).hoja(-34, 1); const bajo = b.y - 6, s4 = b.s; let y = b.y; b.curve({ pitch: 2 }, 120);
  for (let i = 0; i < 3; i++) { y += 2 * H; b.put(10, 180, -2, 2, { y, th: 0.8 }).lvl = i ? 2 : 1; if (i < 2) b.hoja(156, i ? 1 : -1, { y: y + 0.4 }); b.cells.push({ id: b.cells.length, s: b.s + 90, x: i % 2 ? 6 : -6, y: y + 1, risky: true }); b.s += 190; }
  b.put(s4 - b.s, b.s - s4 - 20, -2, 2, { y: bajo }); b.y = bajo;
  // curva con peralte y ramas a un lado y a otro, cada una más arriba. Desde lo alto de las hojas se cae veinte metros
  b.section('A un lado y a otro').curve({ yaw: -11, roll: -20, pitch: 0 }, 200).gap(20).m('00000*10').control(-40).gap(20, -6).rama(260, { a: -2, b: 2 });
  b.rama(290, { a: 1.6, b: 2.6, ds: -15, sube: 3 }).rama(350, { a: -1.1, b: -0.1, ds: 240, sube: 5, impulso: 50 });
  b.cell(150, 2.1, 3 * H + 1, true).cell(430, -0.6, 5 * H + 1, true).gap(0, -1.2).floor(280, -2, 0).gap(20).floor(290, -1, 2).cell(-150, 0);
  // un árbol de quinientos metros se viene abajo con la nave encima: se corre por su tronco, que se deshace por detrás, y su última rama te tira al vacío
  b.section('El árbol que cae').curve({ yaw: 0, roll: 0, pitch: -3 }, 120).gap(20, -4).m('00000*8').control(-60).curve({ pitch: -15 }, 160);
  for (let i = 0; i < 14; i++) { b.m('xxxxx*2', { delay: 1 }); const q = ({ 3: [-1, 0], 5: [1, 2], 8: [0, 1], 10: [-2, -1], 12: [0, 0] } as Record<number, [number, number]>)[i]; if (q) b.wall(-22, 5, q[0], q[1], 5, { role: 'rock' }); } /* tocones que dejan paso, y no huecos: con el tronco debajo, un hueco parecería suelo */ b.cell(-200, 0).curve({ pitch: 0 }, 140);
  b.gap(20, -6).rama(245, { a: -2, b: 2 }).cell(-10, 0, 14, true).gap(20, -9).m('00000*14').control(-110);
  // remate: las mismas ramas, más estrechas, subiendo y sin suelo debajo hasta la mitad
  b.section('A contrapié').curve({ yaw: 10, roll: 18, pitch: 3 }, 160).gap(20, -6).rama(250, { a: -1, b: 1 });
  b.rama(290, { a: -2.6, b: -1.6, ds: -10, sube: 3 }).rama(330, { a: 0.1, b: 1.1, ds: 240, sube: 5 }).cell(150, -2.1, 3 * H + 1, true); b.gap(0, -1.2);
  for (const q of ['.xxx.*3', '..xx.*2', '..xx.*2', '..xx.*2', '.....', '.xxx.*2', 'xxx..*2', 'xxx..*2', 'xxx..*2', '.....', '.xxx.*2', '.xxx.*2', '.xxx.*2', '.xxx.*2']) b.m(q, { delay: 1 });
  b.curve({ yaw: 0, roll: 0, pitch: 0 }, 160).gap(20, -3).section('Meta', true).m('00000*8 00c00 00000*8');
  return b.build();
}
