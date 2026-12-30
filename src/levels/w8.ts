// Mundo 8: El Descenso (g 38, 120 ppm). Cuesta abajo la velocidad sobra: se gasta eligiendo dónde se cae. Guion en tools/ref/plan/MAPA22.md
import { Kit, type Meta } from './kit.ts';
const M = { world: 7, g: 38, bpm: 120, m2: true };
const lv = (m: Pick<Meta, 'id' | 'index' | 'name' | 'hint'>) => new Kit({ ...M, ...m });
const f = (r: string, n: number) => Array<string>(n).fill(r);

/** Coronación: de lo alto de la presa al valle, con una losa que se suelta contigo encima y el agua detrás. El agua frena, pero sostiene: es la línea segura de medio mapa. */
export function w8l1() {
  // en la primera cresta, la losa y el salto solo manda el guion
  const b = lv({ id: 'w8l1', index: 0, name: 'Coronación', hint: 'Freno y flecha en plena curva: derrapas, y al soltar sales lanzado.' });
  // lo alto de la presa: un cuenco suave, con las compuertas a la vista y el borde al fondo
  b.section('Coronación').curve({ yaw: 4, pitch: -3 }, 40).curve({ pitch: 6 }, 360)
    .map([...f('00000', 7), '.....', ...f('..000', 4), '.....', ...f('000..', 6), '00...']);
  // tres crestas en bajada. O giras antes de volar y caes en la tira de enfrente, o saltas en lo alto, sigues por tu lado y te llevas la celda. Los carriles de salida y de caída nunca se tocan: quedarse quieto no vale
  b.section('La rampa').curve({ yaw: 3, pitch: -15 }, 110).curve({ pitch: -2 }, 330).map([...f('00...', 3), ...f('.....', 2), ...f('..000', 6), ...f('00000', 3), '00...', 'c0...', ...f('00000', 2), ...f('..000', 4)]);
  b.curve({ yaw: -4, pitch: -19 }, 110).curve({ yaw: 0, pitch: -2 }, 330).map([...f('...00', 3), ...f('.....', 2), ...f('00...', 7), ...f('00000', 2), '...00', '...0c', '00.00', ...f('00000', 3), '.000.', '.00..']);
  b.curve({ yaw: 0, pitch: -19 }, 110).curve({ yaw: 6, pitch: -5 }, 290).map([...f('.00..', 3), ...f('...00', 2), ...f('0..00', 7), 'c..00', ...f('0..00', 2), ...f('.00..', 2), ...f('00000', 3)]);
  // `yaw` son grados por cada 100 m. A la derecha (unos 180°): empuja a la izquierda, donde es ancha; por dentro, un carril suelto que pide derrape
  b.section('Horquilla 1').curve({ yaw: 28, pitch: -4, roll: 8 }, 120)
    .map([...f('00000', 3), ...f('000.0', 3), '000.c', '000.0', '.....', '.....', ...f('0000.', 2), ...f('000.0', 3), '000..', '...00', ...f('.0.00', 2), '.0.0c', '.0...', '.....', ...f('00000', 2)])
    .curve({ pitch: -11 }, 160).map([...f('00..0', 3), '00..i', '00...', '.....', '00000']);
  // un solo valle de 900 m: se ve entero desde arriba. El agua cruza la calzada y frena: se salta o se pasa por el hilo seco
  b.section('Aliviaderos').curve({ yaw: -2, pitch: -15, roll: 0 }, 120).curve({ pitch: 6 }, 800)
    .map([...f('00000', 2), ...f('fff0f', 2), ...f('00000', 2), '.....', '.....', ...f('00000', 2), 'f0fff', 'fcfff', 'f0fff', '00000', '.....', ...f('ff0ff', 3), '.....', ...f('00000', 2)]);
  // dos tiras con los huecos a destiempo; a mitad de camino la de la derecha sube un piso
  b.section('Desfase').curve({ yaw: -8 }, 200).map(['00000', ...f('00.00', 2), ...f('...00', 2), ...f('00.00', 2), ...f('00...', 2), ...f('00.00', 2), ...f('00.11', 1), '00.1d', ...f('...11', 2), '00.11', ...f('00...', 2), '00.11', '...1d', '...11', ...f('00.11', 2), ...f('00000', 2)]);
  // a la izquierda (unos 114°) y con el peralte al revés: empuja más, ahora hacia la derecha
  b.section('Horquilla 2').curve({ yaw: -19, pitch: -4, roll: 3 }, 120)
    .map([...f('00000', 3), ...f('0.000', 3), 'c.000', '0.000', '.....', '.....', ...f('0.000', 6)]).curve({ pitch: 0 }, 160).map(['i.000', '0.000', '.....', ...f('0.000', 3), 'c.000', '0.000', '.....', '.....', ...f('00000', 3)]);
  // la calzada se suelta: baja 24 m en cuatro segundos y medio y se deshace por detrás y a trozos por delante. Primero cae el lado derecho; al otro lado del segundo hueco, el izquierdo
  b.section('La losa').curve({ yaw: 0, pitch: -3, roll: 0 }, 120).map(f('00000', 2)); const s0 = b.s;
  for (let i = 0; i < 22; i++) {
    const pieza = (a: number, c: number, delay: number) => b.put(i * 20, 20, a, c, { trigger: { type: 'losa', dist: i * 20 + 1, dur: 4.5, dy: 24, delay } }), dura = 1.4 + i * 0.4;
    if (i === 5 || i === 6) pieza(-1.5, 1.5, 0.5); else if (i === 15) pieza(-1.5, 1.5, 1.5);
    else if (i < 5) { pieza(-2, -2, 0.8 + i * 0.3); pieza(-1, 1, dura); pieza(2, 2, 0.8 + i * 0.3); }
    else if (i < 15) { pieza(-2, -0.5, dura); pieza(0.5, 2, 0.5 + (i - 7) * 0.12); }
    else { pieza(0.5, 2, 9); pieza(-2, -0.5, 1.6 + (i - 16) * 0.12); }
  }
  b.s = s0 + 440; b.y -= 24; b.map(f('00000', 3));
  // a la izquierda, la franja que rellena el escudo; a la derecha, impulso y celda
  b.section('Respiro', true).curve({ yaw: 12, pitch: -4 }).map([...f('00000', 2), ...f('s0000', 3), 's000i', 's000i', 's000c', ...f('00000', 2), ...f('00.00', 2)]);
  // la presa revienta detrás. Por un lado el agua: frena, pero no se acaba nunca. Por el otro, islas a compás: caes de la cresta y vas de rebote en rebote
  b.section('El reventón').curve({ pitch: -21, yaw: 8 }, 110).curve({ pitch: -5 }, 590)
    .map([...f('00000', 3), ...f('.....', 2), ...f('ff.00', 10), ...f('ff...', 2), ...f('ff.00', 3), 'ff.0c', ...f('ff...', 2), ...f('ff.00', 4), ...f('ff...', 2), ...f('ff000', 2), ...f('00000', 4)]);
  // el agua cambia de lado: por lo seco, impulso y un hueco que solo se pasa con él
  b.curve({ pitch: -21, yaw: -6 }, 110).curve({ pitch: -9 }, 470)
    .map([...f('...00', 3), ...f('.....', 2), ...f('000ff', 8), ...f('0i.ff', 3), ...f('...ff', 3), ...f('00.ff', 2), 'c0.ff', '00.ff', ...f('000ff', 2), ...f('00000', 3), '000..']);
  // lo más difícil: sin agua que sostenga, cuatro islas en diagonal, de derecha a izquierda
  b.curve({ pitch: -22, yaw: 3 }, 110).curve({ pitch: -4 }, 530)
    .map([...f('000..', 3), '.....', ...f('...00', 11), ...f('.....', 2), ...f('..00.', 3), ...f('.....', 2), ...f('.00..', 3), ...f('.....', 2), ...f('00...', 3), ...f('.....', 2)]);
  // rampa de esquí: tres segundos de vuelo. Abajo, dos losas: la de la izquierda, larga y cercana; la de la derecha, solo para quien llega lanzado y salta en el labio
  b.section('Salto de esquí').curve({ yaw: 0, pitch: 9 }, 160).map([...f('00000', 2), ...f('.0000', 3), ...f('..000', 2), ...f('...i0', 2)]).floor(60, 0.5, 1.5, { up: 9 }); b.cell(-30, 1, 2);
  b.y -= 50; b.curve({ pitch: -8 }, 200).gap(100).map(f('00...', 10)).curve({ pitch: 5 }, 240).map(['00...', '0c...', ...f('00...', 3), ...f('00.00', 6), ...f('...00', 2), ...f('00.00', 2), ...f('00...', 2), ...f('00000', 2)]);
  b.section('Meta', true).curve({ pitch: 0 }, 120).map(f('00000', 11));
  for (const s of [830, 1720, 2330, 3250, 3820, 4440, 5260, 5830, 6515, 7110]) b.control(s - b.s);
  // tres oleadas, en metros del mapa: un ariete barre el interior de la primera horquilla; en el valle, el taladro se lleva el hilo seco y una barrera cierra el paso; en el reventón, tres taladros contra la línea del agua
  b.oleada(-b.s, [{ k: 'embestida', s: 1915, lado: 1 }, { k: 'taladro', s: 2490, carril: -1 }, { k: 'barrera', s: 3225, libre: 2 }, { k: 'taladro', s: 4790, carril: -1 }, { k: 'taladro', s: 4950, carril: -2 }, { k: 'taladro', s: 5560, carril: 2 }]);
  b.claros.push([600, 1010], [3590, 4310], [6440, 7060]);
  return b.build();
}
