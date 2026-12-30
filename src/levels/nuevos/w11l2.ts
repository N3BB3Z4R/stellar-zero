// Las Muelas (w11l2, ?nivel=37). Se cuenta así: «se va la luz y solo ves lo que alumbran tus disparos». Tubo entero, g 20, 105 pulsos por minuto (a 80, 46 m por pulso).
// El juguete: la rueda que se lleva el suelo de lado; sale tres veces (7 y 7 en contra, 9 m/s a favor).
// Sección (metro aprox.) · dedos · qué se ve · ancho · cota
//  1 «Labios» (0) · nada, y una muela lentísima a la que se ve venir · el suelo se enrolla, luz de taller · de 34 m a la vuelta entera · llano
//  2 «Molares» (610) · colarse a compás por el lado que se abre y saltar, cuatro veces, cada muela más ancha · muelas rojas de lado a lado · vuelta entera · sube
//  3 «El piñón» (1400) · ir en contra: la rueda te lleva y los pasos quedan a contramano · franjas ámbar que giran, dentaduras · vuelta entera · curva a derechas
//  4 «La tolva» (1990) · leer qué gajo falta y no pararse: el suelo se hunde al pisarlo · caída larga con dos curvas · gajos de 22 y 29 m · baja
//  5 «Se funde un plomo» (2770) · rodar y mirar: silencio · los focos se apagan de lejos a cerca, golpe a golpe · vuelta entera · llano
//  6 «El apagón» (3040) · seguir los bordes que se encienden un compás antes; al final, elegir · negro, disparos que corren por delante · placas de 26 a 19 m · sube y baja a ciegas
//  7 «La gran rueda» (4300) · vuelve la luz: ahora la rueda va a favor: dejarse llevar de placa en placa · ruedas dentadas de 90 m alrededor del tubo · placas de 24 m · curva a izquierdas y sube
//  8 «La molienda» (5390) · cruzar por el centro tres veces, o rodear por la pared · muros rojos · placas de 26 a 18 m · baja
//  9 «Los dientes» (7010) · saltar de lado a lado, cada vez más cerrado · placas sueltas de 22 a 18 m · baja
// 10 «Escupido» (8000) · nada: el tubo se abre y se sale lanzado
// Quien falla aprende: 2, que la muela salta en el pulso; 3, de qué lado viene el suelo; 4, a mirar dos anillos más allá; 6, a fiarse del borde; 8, que rodear siempre está. La línea rápida: impulsos y celdas por el lado estrecho y cruzar en vez de rodear.
import type { Level } from '../../sim/types.ts';
import { VUELTA } from '../../sim/tubo.ts';
import { Kit } from '../kit.ts';

/** Muro de tubo quieto en gajos, sin flechas: el paso libre es todo lo demás. */
function tapia(b: Kit, ds: number, grados: number, ancho: number) { const n = Math.round(ancho / 6); for (let i = 0; i < n; i++) b.placa(ds, 5, grados + ((i - (n - 1) / 2) * 6 * 360) / VUELTA, 6, { y: b.y + 10, th: 10, role: 'wall' }); }

const mapa: (() => Level) | null = () => {
  const b = new Kit({ id: 'w11l2', world: 10, index: 1, name: 'Las Muelas', hint: 'Cuando se vaya la luz, fíate del borde: se enciende un compás antes.', g: 20, bpm: 105, m2: true, canta: 10 });
  // 1
  b.section('Labios').wide(60).tubo(0, 200);
  for (const [l, w] of [[30, 34], [30, 42], [30, 54], [30, 68], [80, 0]] as const) b.anillo(l, w || undefined);
  b.curve({ pitch: 5 }, 200).anillo(110).muela(-60, 0, { beats: 8, ancho: 36 }).celda(-85, 0).gap(34).anillo(60);
  // 2: muela y salto, cuatro veces; cada muela, más ancha y del lado contrario
  b.section('Molares').control(-50).curve({ yaw: -12, pitch: 8 }, 200);
  for (const [i, w] of [42, 48, 48, 54].entries()) { b.anillo(i === 3 ? 180 : 150).muela(i === 3 ? -90 : -60, (i % 2) * 90, { beats: i === 2 ? 4 : 8, ancho: i === 2 ? 30 : w, amp: i === 2 ? 60 : 90, phase: (i >> 1) * 0.5 }); b.celda(i === 1 ? -100 : i === 3 ? -200 : -50, i === 1 ? 40 : i === 2 ? -90 : 90, 1, i === 0 || i === 2); if (i < 3) b.gap(46 + i * 6); }
  // 3: dos muros enfrentados y quietos en cada paso; el suelo tira hacia ellos
  b.section('El piñón').control(40).curve({ yaw: 18, pitch: 3 }, 200).gira(120, 200, 7).gira(330, 250, -7).anillo(590);
  for (const [m, g] of [[155, 66], [270, 48], [380, 80], [490, 45]] as const) for (const z of [0, 180]) tapia(b, m - 590, g + z, m < 200 ? 24 : 30);
  b.celda(-270, 140);
  // 4: anillos en gajos que se hunden; donde falta uno, la flecha dice hacia dónde
  b.section('La tolva').control(40).curve({ yaw: 0, pitch: -6 }, 150).anillo(100).curve({ pitch: -11, yaw: 12 }, 260);
  for (const [k, [n, f, g]] of ([[3, 0, 0], [3, 0, 60], [4, 0, 0], [4, 2, 45], [3, 2, 0], [4, 1, 0], [4, 3, 45], [3, 2, 60]] as const).entries()) {
    if (k === 4) b.curve({ pitch: -9, yaw: -12 }, 260);
    b.flecha(-8, g + (f * 360) / n, g + (f * 360) / n + 60, 150).derrumbe(72, n, f, g, 1.9); if (k % 3 === 2) b.gap(50);
  }
  // 5
  b.section('Se funde un plomo', true).curve({ yaw: 0, pitch: 0 }, 180).anillo(270); b.controles.push(b.s - 225);
  // 6: las placas suben por un lado, saltan a oscuras, vuelven por el otro y acaban en el techo
  b.section('El apagón').curve({ pitch: 7 }, 260); b.claro(1420);
  b.placa(0, 215, 0, 26).placa(0, 330, 185, 26).placa(40, 335, 58, 26).placa(230, 240, 125, 23).placa(370, 200, 65, 23);
  b.placa(624, 254, 80, 25); b.controles.push(b.s + 404); // el último antes de que se cierren: 250 m antes del primer aviso
  // aquí se elige: por la izquierda, ancho; por la derecha, estrecho, con impulso
  b.placa(730, 260, 5, 22).placa(880, 260, -58, 24).placa(1030, 200, -120, 23);
  b.placa(740, 200, 125, 19).placa(860, 370, 180, 19, { surf: 'impulso' }).celda(1000, 180, 1, true).celda(300, 125);
  b.s += 600; b.curve({ pitch: -8 }, 260); b.s += 630 + 38;
  // 7: vuelve la luz al caer; la rueda gira a favor
  b.section('La gran rueda').placa(0, 262, -150, 50); b.s += 200; b.curve({ yaw: -18, pitch: 6 }, 200).gira(40, 620, 9); b.controles.push(b.s - 160);
  for (let i = 0; i < 4; i++) { const a = i ? 70 : 0; b.placa(i * 140 - a, 262 + a, i * 62, 24).placa(i * 140 - a, 262 + a, i * 62 + 180, 24); };
  b.celda(350, 130); b.s += 640;
  // 8: tres muros que se cruzan por el centro o se rodean, y los dientes: saltos de lado cada vez más cerrados
  b.control(50).curve({ yaw: 0, pitch: -5 }, 200).anillo(245).flecha(0, 180, 360).flecha(0, -180, 0);
  b.section('La molienda').aviso('rebote').placa(0, 176, 90, 34).placa(0, 110, -90, 34); const P = 510;
  for (let i = 0; i < 3; i++) { const B = i * P, a = i * 180, d = i % 2 ? -1 : 1, w = 22 - i * 2;
    b.placa(i ? B - 300 : 0, i ? 830 : 530, a, i ? 20 : 30).muro(B + 450, a, a + d * 60).placa(B + 170, i < 2 ? 430 : 400, a + d * 80, w + 2).placa(B + 380, i < 2 ? 340 : 220, a + d * 135, w); if (i !== 1) b.celda(B + 565, a + 180, 1, true); }
  b.placa(3 * P - 300, 390, 180, 26); b.s += 3 * P; b.controles.push(b.s - 70); b.s += 90;
  b.section('Los dientes').placa(58, 84, 100, 20).flecha(140, 100, 165, 66); for (const [g, l, w] of [[225, 88, 22], [165, 74, 21], [225, 68, 20], [285, 68, 20], [225, 68, 20], [165, 74, 20]] as const) { b.gap(48).placa(0, l, g, w); b.s += l; } { const q = [225, 165, 225, 285, 225, 165], l = [88, 74, 68, 68, 68, 74]; let s = 0; for (let i = 5; i >= 0; i--) { if (i < 5) b.flecha(s - 2, q[i]!, q[i + 1]!, l[i]! - 8); s -= l[i]! + 48; } } b.gap(50);
  // 9
  b.curve({ pitch: 6 }, 200).anillo(180); b.tubos[0]!.s1 = b.s + 200;
  b.section('Escupido', true).curve({ pitch: 0 }, 200).anillo(110).anillo(40, 68).anillo(40, 50).anillo(40, 36).wide(170);
  return b.build();
};
export default mapa;
