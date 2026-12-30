// Muestra de La Garganta (mundo 11): correr por dentro de un tubo. Fuera de la lista; se abre con ?nivel=26.
// Cada tramo, menos de 10 s y una acción distinta. Ningún cambio obligado pide más del 60 % del tiempo que hay desde que se ve: `node tools/bot/cambios.ts`.
import { Kit } from './kit.ts';
/** La luz de cada mapa del mundo se prueba con &luz=0, 1 o 2. */
const LUZ = +(new URLSearchParams((globalThis as any).location?.search ?? '').get('luz') ?? 2) % 3 || 0;
export function tuboPrueba() {
  const b = new Kit({ id: 'tubo', world: 10, index: LUZ, name: 'La Garganta (muestra)', hint: 'Dentro del tubo todo es suelo. Un rebote a compás te cruza al otro lado.', g: 20, bpm: 105, m2: true });
  b.section('Boca').wide(100).tubo(0, 200);
  for (const [l, w] of [[30, 34], [30, 42], [30, 54], [30, 68], [80, 0]] as const) b.anillo(l, w || undefined);
  b.anillo(60).celda(-30, 0);
  // tres placas que dan casi la vuelta por la derecha, con el tubo en curva
  b.section('Subir').curve({ yaw: 16 }, 200).placa(0, 300, 0, 38).flecha(280, 0, 90, 230);
  b.placa(30, 480, 90, 28).flecha(490, 90, 180).placa(250, 480, 180, 28).flecha(710, 180, 270).placa(470, 330, 270, 28).celda(150, 90).celda(400, 180).celda(620, 270); b.s += 800;
  b.control(60).curve({ yaw: 0, pitch: -6 }, 160).anillo(260).muela(-90, 0, { beats: 8 }).celda(-20, 0);
  // los dos lados llevan al techo: por la izquierda, ancho y sin prisa; por la derecha, estrecho y con impulso
  b.section('Elegir').curve({ yaw: -14, pitch: -4 }, 200).placa(0, 260, 0, 30).flecha(250, -35, -70, 190).flecha(250, 35, 70, 190);
  for (const [i, a] of [70, 125].entries()) { b.placa(20 + i * 200, 420, -a, 26); b.placa(40 + i * 200, 380, a, 18, { surf: i ? 'impulso' : 'normal' }); }
  b.placa(400, 260, 180, 28).celda(330, 125, 1, true); b.s += 640;
  b.control(60).anillo(110);
  // el tubo cae y se retuerce, y el suelo se hunde detrás: cada tres vueltas falta un gajo
  b.section('La caída').curve({ pitch: -17, yaw: 18 }, 180);
  for (const [f, g] of [[-1, 0], [-1, 60], [0, 0], [-1, 60], [-1, 0], [1, 60], [-1, 0], [-1, 60], [2, 0], [-1, 60]] as const) { if (b.s - b.sections[b.sections.length - 1]!.s === 350) b.curve({ pitch: -12, yaw: -18 }, 200); if (f >= 0) b.flecha(-8, g + f * 120, g + f * 120 + 60, 180); b.derrumbe(70, 3, f, g); }
  b.control(60).curve({ pitch: 0, yaw: 0 }, 220).anillo(130).celda(-40, 0);
  // cruzar, aún con salida: quien no acierta sigue por abajo, estrecho; arriba, impulso y celda
  b.section('Cruzar').aviso('rebote').placa(0, 400, 0, 34).placa(170, 270, 180, 28).placa(440, 60, 180, 28, { surf: 'impulso' }).placa(500, 120, 180, 28).placa(400, 220, 0, 14).celda(420, 180).celda(130, 0); b.s += 600;
  // el tubo entero gira y se lleva la nave: los muros están quietos y los pasos quedan siempre a contramano; a la mitad, gira al revés
  b.section('El tambor').control(60).curve({ yaw: 10, pitch: 5 }, 200).gira(60, 370, 7).gira(430, 310, -7).anillo(740);
  for (const [m, g] of [[210, 90], [390, 50], [650, 100]] as const) for (const z of [0, 180]) for (let i = -2; i < 2; i++) b.placa(m - 740, 5, g + z + ((i + 0.5) * 6 * 360) / 88, 6, { y: b.y + 10, th: 10, role: 'wall' });
  b.celda(-420, -40).celda(-150, 10);
  b.control(60).curve({ yaw: 0, pitch: 0 }, 160).anillo(120);
  // dos muros: se cruza de un rebote, con impulso y celda al otro lado, o se rodea por la espiral de placas que sube por la pared, más larga
  b.section('Rematar').placa(0, 170, 0, 36).placa(170, 350, 0, 22).placa(210, 830, 180, 22).muro(450, 0, 60).placa(170, 430, 80, 26).placa(380, 330, 135, 24).celda(560, 180, 1, true).celda(120, 0);
  b.muro(960, 180, 240).placa(690, 430, 260, 26).placa(900, 420, 315, 24).placa(730, 60, 0, 22, { surf: 'impulso' }).placa(790, 530, 0, 22).celda(1060, 0, 1, true); b.s += 1240;
  b.control(60).curve({ yaw: 12, pitch: 6 }, 160).anillo(320).muela(-220, 0, { beats: 8 }).muela(-60, 0, { beats: 8, phase: 0.5 }).celda(-140, 90).celda(-140, -90);
  b.curve({ yaw: 0, pitch: 0 }, 160); b.tubos[0]!.s1 = b.s + 200;
  b.section('Meta', true).anillo(110).anillo(40, 68).anillo(40, 50).anillo(40, 36).wide(160);
  return b.build();
}
