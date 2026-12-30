// Muestra de la Superficie lunar (mundo 13): los cráteres son peraltes. Fuera de la lista; se abre con ?nivel=40. Diseño, en tools/ref/plan/SELVA-LUNA.md; la regla, en sim/crater.ts.
// Se cuenta así: «cuanto más alto subes por la pared, más lejos vuelas».
import { Kit, caida } from './kit.ts';
export function lunaPrueba() {
  const b = new Kit({ id: 'luna', world: 12, index: 3, name: 'Superficie lunar (muestra)', hint: 'Cuanto más alto por la pared, más deprisa. Por encima del borde, el vacío.', g: 12, bpm: 96, m2: true, canta: 12 });
  // se enseña a salvo: paredes bajas, fondo ancho, y las celdas suben solas por la pared
  b.section('Huellas').curve({ pitch: -3 }, 160).floor(200, -2, 2).curve({ pitch: 0 }, 120);
  b.section('Cráter amable').crater(470, { giro: 17, W: 42, H: 15, f: 10, sal: 120 }).enCrater(180, -0.45).enCrater(260, -0.62).enCrater(330, -0.7);
  b.floor(120, -7, 7).control(-90);
  // el primer vuelo: se cae en un cráter mucho más ancho que el salto
  b.section('Primer borde').crater(440, { giro: -20, W: 36, H: 17 }).enCrater(280, 0.68).gap(120, -8);
  b.section('La ese').crater(520, { giro: 21, W: 46, H: 20 }).enCrater(390, -0.72).control(-430).gap(140, -11);
  // en el aire se elige: ancha y mansa a la izquierda; estrecha, honda y con celda a la derecha
  b.section('Dos bocas').crater(540, { cx: -46, W: 46, H: 15, avanza: false }).enCrater(260, -0.6); b.crater(540, { cx: 32, W: 32, H: 25, f: 4, sale: 9 }).enCrater(300, 0.75, 1, true).enCrater(200, 0).gap(150, -13);
  b.section('Mar de polvo', true).floor(400, -15, 15).control(-90);
  // cúpulas de cristal: aguantan lo justo
  b.section('Cúpulas'); for (const [i, k] of [-1, 1].entries()) b.gap(90).floor(230, k - 1.5, k + 1.5, { surf: 'cristal', trigger: caida(2.8) }).cell(-90, k, 1, i === 1);
  b.gap(90, -4);
  // la cresta: dos cráteres pegados; la piedra cierra uno y se pasa al otro por encima del filo
  b.section('La cresta').crater(620, { cx: -30, W: 30, H: 12, f: 5, avanza: false }).roca(290, 0, 30, 6); b.crater(620, { cx: 30, W: 30, H: 12, f: 5 }).roca(490, 0, 30, 6).enCrater(290, 0).control(-585).gap(130, -10);
  // caen del cielo y se clavan delante
  b.section('Lluvia de piedra').floor(370, -10, 10).control(-120); for (const [i, k] of [-1.5, 1.5].entries()) b.gap(90).floor(230, k - 1.5, k + 1.5, { trigger: { type: 'arrive', dist: 380, dur: 1.6, from: [i % 2 ? 60 : -60, 110] } });
  b.gap(90, -5);
  // el gran momento: una pared de treinta y seis metros y un vuelo de cinco segundos
  b.section('El gran cráter').curve({ pitch: -5 }, 200).control(12).crater(780, { giro: 23, W: 62, H: 36, f: 10, ent: 180, sale: 11 }).enCrater(380, -0.55).enCrater(560, -0.7, 1, true).enCrater(680, -0.76, 1, true).curve({ pitch: 0 }, 150).gap(190, -34);
  // remate: tres bordes seguidos, cada vez más estrechos
  b.section('Tres bordes').crater(520, { giro: -20, W: 56, H: 22, sale: 5 }).control(-430).gap(110, -8).crater(440, { giro: 25, W: 36, H: 20, sale: 5 }).roca(230, -0.66, 11, 6).gap(110, -8).crater(490, { giro: -26, W: 30, H: 19, sale: 5 }).roca(215, 0.66, 11, 6).roca(310, 0.1, 8, 6).roca(400, 0.7, 11, 6).gap(110, -8);
  b.section('Meta', true).floor(400, -8, 8);
  return b.build();
}
