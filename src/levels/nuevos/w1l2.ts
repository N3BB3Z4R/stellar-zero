// La diagonal: el rumbo se decide al despegar. Losas que siempre siguen al otro lado, una flor que se abre a compás y una caracola que se baja por dentro. Guion, en tools/ref/plan/TRAZADOS.md.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);

/** Abanicos de coral: metro del mapa, lado de donde nacen y fase. Tapan de la orilla al centro y se recogen, un ciclo cada dos compases. Los dibuja src/decorado/w1l2.ts. */
export const ABANICO = { beats: 8, amp: 7.5, ancho: 16, alto: 9, grueso: 3 };

export function w1l2(): Level {
  const b = new Kit({ world: 0, g: 38, bpm: 110, m2: true, id: 'w1l2', index: 1, name: 'La diagonal', hint: 'El rumbo se decide al despegar: salta con la flecha pulsada y caerás en la losa del otro lado.' });
  /** Abanico en la fila que está a `ds` metros del cursor; no avanza. */
  const abanico = (ds: number, lado: -1 | 1, phase: number) => { const A = ABANICO, q = b.put(ds, A.grueso, 0, 0, { y: b.y + A.alto, th: A.alto, role: 'wall', motion: { axis: 'x', amp: A.amp, beats: A.beats, phase, shape: 'dwell' } }); q.x0 = lado > 0 ? 8.5 : -8.5 - A.ancho; q.x1 = q.x0 + A.ancho; q.propio = true; };

  b.section('Despegue').curve({ yaw: 3, pitch: -4 }, 140).map([...f('00000', 6), 'i000i', ...f('00000', 3)]);
  // tres pares, cada losa al otro lado de la anterior: el primero se toca, el segundo deja una columna en medio, el tercero dobla el hueco
  b.section('Un lado y otro').claro(100, 600).control(30).aviso('mantener', 20).curve({ yaw: 0, pitch: 9 }, 560)
    .map([...f('00000', 2), ...f('00...', 3), '.....', ...f('..000', 4), '...00', '.....', ...f('000..', 4), '0c0..', '000..', '.....', '.....', ...f('...00', 4), '...0c', ...f('.0000', 2), '00000', '000..']);
  // la primera cresta, la más amable: tres carriles a cada lado
  b.curve({ yaw: 5, pitch: -9 }, 110).map([...f('000..', 3), '.....', '.....', ...f('..000', 3), ...f('00000', 2)]);
  // la flor: abanicos sobre media pista. Por dentro, franja azul y celda; por fuera siempre se pasa, con un salto de más
  b.section('La flor').curve({ yaw: -2, pitch: 0 }, 220).curve({ yaw: -3, pitch: 8 }, 720).map(f('00000', 3)).control(-40);
  for (let i = 0; i < 3; i++) {
    const d = i % 2 ? -1 : 1, g = (r: string) => (d > 0 ? r : [...r].reverse().join(''));
    abanico(9, d as 1 | -1, [0, 0.5, 0.25][i]!);
    b.map(['00000', ['00.00', '00000', '00000'][i]!, i % 2 ? '00.00' : '00.ss', '0..0c', '..000', '.....', '00000', '00000', '00000'].map(g));
    if (i === 2) b.control(-50);
  }
  // un carril bajo un techo de hojas y, al salir, losas que caen detrás de la nave
  b.section('La viga').control(20); { const r = b.put(60, 80, -1, 1, { y: b.y + 8, th: 1, role: 'roof' }); r.x0 = -9; r.x1 = 9; r.propio = true; // lo dibuja src/decorado/w1l2.ts; encima, un tope que no se ve: por arriba del techo no se corre
    const q = b.put(60, 80, -1, 1, { y: b.y + 107, th: 100, role: 'roof' }); q.x0 = -9; q.x1 = 9; q.propio = true; }
  b.map(['00000', '00000', '.000.', ...f('..0..', 3), '..c..', '.000.', '00000', '00000', ...f('00...x', 2), '.....', ...f('...00x', 2), '00000']);
  b.section('Contra la vista');
  // la curva pide seguir por la derecha y la losa de caída está a la izquierda; en la segunda, al revés; y sobre el peralte, la diagonal: la calzada misma cruza de lado a lado
  b.curve({ yaw: 0, pitch: -13 }, 110).curve({ yaw: 10, pitch: 2, roll: 14 }, 180).curve({ yaw: 0, pitch: 6, roll: 0 }, 100).map([...f('...00', 3), '.....', '.....', ...f('00...', 7), ...f('00000', 2), '..000', '...0c', ...f('00000', 4)]).control(-70);
  b.curve({ yaw: 0, pitch: -8 }, 110).curve({ yaw: -10, pitch: 2, roll: -12 }, 280).map([...f('00...', 3), '.....', '.....', ...f('...00', 3), '..000', '.000.', '000..', '00...', ...f('00000', 2), '0c..0', '00..0', '00000', ...f('00000', 3)]);
  // la caracola se ve entera desde aquí
  b.section('Respiro', true).control(40).claro(1920, 20).curve({ yaw: 0, pitch: -4, roll: 0 }, 160)
    .oleada(-20, [{ k: 'taladro', s: 0, carril: 0 }, { k: 'embestida', s: 140, lado: 1 }]).map([...f('00000', 8), '00000', '0c000', ...f('00000', 8)]);
  // por dentro (derecha), islas con celdas; por fuera, suelo casi entero. La curva se cierra de cámara en cámara
  b.section('Cueva de nácar').oleada(100, [{ k: 'barrera', s: 0, libre: 2 }]);
  b.curve({ yaw: 12, pitch: -7, roll: 10 }, 200)
    .map([...f('00000', 9), ...f('0.000', 2), '00.0c', '00...', '.....', ...f('00.00', 2), '00...', '000.0', '..000', '..000']).gap(20, -6);
  b.curve({ yaw: 18, pitch: -9, roll: 18 }, 200).control(20)
    .map([...f('00000', 3), '00..0', '00...', '00.00', '00.0c', '00...', '.....', '0.000', '0.000', '0....', '000.0', '..000', '..000', '.....', ...f('000..', 2), '00.00', '00.0c', '000..']).gap(20, -8);
  b.curve({ yaw: 24, pitch: -9, roll: 25 }, 200).control(20)
    .map([...f('00000', 3), '00..0', '00.0c', '00.00', '.....', '.0.00', '00.00', '00...', '00000', '.0000', '..000', '.....', '00...', '00.00', '00..c', '00...', '.....', '00000', '00000', ...f('...00', 3), '00000']);
  // el golpe de agua te alcanza aquí: a la izquierda, a la derecha y fuera
  b.section('La punta').curve({ yaw: 0, pitch: 9, roll: 0 }, 180).map(['00000', '00...', '00000', '00000', '00000', ...f('..000', 2), '...00', ...f('...i0', 2)]).floor(60, 0.5, 1.5, { up: 9 }); b.cell(-30, 1, 2);
  b.y -= 40; b.curve({ pitch: -8 }, 200).gap(100).map(f('00...', 9)).curve({ yaw: 3, pitch: 9 }, 900).control(40).map(['.....', '0c000', '00000', ...f('0.000', 2), ...f('00000', 3), '000..', '00...', '.....', '..000', ...f('00000', 5)]).oleada(-220, [{ k: 'taladro', s: 0, carril: 1 }]);
  // la puerta de coral: dos abanicos a contratiempo, siempre hay un lado abierto
  abanico(-66, 1, 0); abanico(-66, -1, 0);
  // diagonales que suben de piso y cruzan por arriba de lado a lado; por abajo, tres saltos
  b.section('La escalera')
    .map(['00000', ...f('.00..', 3), '000..', ...f('00011', 3), '00001', '.....', '..000x', ...f('22000', 3), '20000', '.....', '000.2', ...f('00.22', 4), '.....', '.....', 'k2.00', ...f('22.00', 4), '.....', ...f('00000', 3), '...00', '.....', ...f('000..', 2)]);
  b.section('Meta', true).curve({ pitch: 0 }, 140).map(f('00000', 12));
  b.flank(['islet_a', 'coral_fan', 'islet_b', 'glowplant_a'], 20, 46, -10);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
export default w1l2;
