// El Corazón (w11l3): la matas por dentro y sales por donde entraste. Es el final del juego.
// Guion (metros aproximados):
//    0  La última puerta · colocarse · el suelo se enrolla y se cierra detrás · llano que pasa a tubo
//  350  Sístole · a cada latido el suelo se encoge y se vuelve a abrir · ancho 50 → 30 → 50 → 22 → 50 → 16
//  800  Arterias · dos cintas que suben por la pared: la azul, estrecha, con impulso; la roja, ancha · subida
// 1200  Válvulas · tres puertas de dos hojas que laten: abajo se abren a compás, por el techo siempre se pasa; detrás de cada una, impulso · llano
// 1950  La caída · el tubo se tumba y el suelo se hunde al pisarlo; silencio, y al fondo se ve el corazón · bajada de 18°
// 2650  EL CORAZÓN · duelo con Doña Hambre: la pista cuelga en una cámara enorme y va derecha a él, que crece todo el duelo · valle, peraltes, losas que caen, piso alto
// 6350  A través · la pista entra en el corazón roto y sale al tubo
// 6550  LA HUIDA · 25 s por la garganta en llamas, un gesto de cada mundo cada 2 s · tubo, todo lo aprendido
// 8350  La llamarada · el tubo se tuerce, el fuego te alcanza y corres dentro: un cambio de pared y un salto
// 8900  La boca · la revientas, rampa y vuelo al amanecer; la máquina se dobla y se hunde a tus lados
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';

/** Metros que lee el decorado: dónde se abre la cámara, dónde se cierra, los trozos de la huida y la boca. */
export const CORAZON = { abre: 0, cierra: 0, boca: 0, fuego: 0, huida: [] as { k: string; s: number; l: number }[] };

export default function mapa(): Level {
  const b = new Kit({ id: 'w11l3', world: 10, index: 38, name: 'El Corazón', hint: 'Mátala por dentro y sal por donde entraste.', g: 20, bpm: 105, m2: true });
  const H = (CORAZON.huida = [] as { k: string; s: number; l: number }[]);

  b.section('La última puerta').wide(100).tubo(0, 200);
  for (const [l, w] of [[30, 34], [30, 42], [30, 40], [90, 30]] as const) b.anillo(l, w || undefined);
  b.anillo(70, 26).celda(-30, 0);

  /** Cinta que da saltos de lado: una placa de `w` m cada `paso` m, en esos ángulos, y cada una dura `ov` más para poder cambiarse. Con `cae`, se hunde al pisarla. */
  const cinta = (A: number[], w: number, paso: number, ov: number, cae = 0) => { A.forEach((g, i) => { b.placa(i ? -30 : 0, paso + ov + (i ? 30 : 0), g, w, cae ? { trigger: { type: 'collapse', delay: cae } } : {}); const n = A[i + 1]; if (n !== undefined) b.flecha(paso + ov - 15, g, n, 130); b.s += paso; }); };

  b.section('Sístole').curve({ yaw: -10, pitch: -4 }, 160);
  b.anillo(50, 16); cinta([0, 62, 0], 11, 105, 30); b.anillo(60, 46).muela(-25, 0, { beats: 8, ancho: 18, amp: 45 }); cinta([0, -52], 10, 100, 26); b.celda(-60, -52);

  b.section('Arterias').control(-60).curve({ yaw: 16, pitch: 4 }, 200).gap(30);
  b.placa(0, 200, -20, 40).flecha(185, 0, 62, 180).flecha(185, 0, -70, 180);
  b.placa(20, 300, 62, 15).flecha(305, 62, 122, 130).placa(200, 220, 122, 16);
  b.placa(20, 170, -70, 12).placa(105, 215, -130, 11, { surf: 'impulso' }).placa(255, 165, 180, 13).celda(230, -130, 1, true).celda(375, 122); b.s += 410;

  // dos hojas que se juntan abajo y se separan a compás; por el techo queda siempre un paso de 16 m. La tercera, del revés: cierra el techo y el paso está abajo
  b.section('Válvulas').control(-60).curve({ yaw: -12, pitch: -3 }, 200).anillo(110);
  for (const p of [0, 0.5, 2]) { const alta = p === 2; if (alta) b.flecha(-30, 180, 0, 130); for (const [g, f] of alta ? ([[110, 0], [-110, 0.5]] as const) : ([[-70, 0], [70, 0.5]] as const)) b.muela(-10, g, { beats: 4, phase: (p + f) % 1, ancho: 24, amp: 28 }); b.anillo(40, undefined, { surf: 'impulso' }).anillo(p === 0.5 ? 130 : 50); }
  b.celda(-150, 0, 1, true);

  b.section('La caída').control(-30).curve({ pitch: -18, yaw: 18 }, 180);
  b.derrumbe(70, 3, 0, 60); { const s0 = b.s, E = [0, 40, 80, 120, 160]; cinta(E.map((g) => g + 180), 11, 98, 28, 1.3); b.s = s0; cinta(E, 11, 98, 28, 1.3); } b.s += 45; b.curve({ pitch: 0, yaw: 0 }, 200).anillo(130).celda(-60, -30);

  // silencio: la boca de la cámara, y el corazón delante
  b.section('La aurícula', true).control(30).anillo(60); b.tubos[0]!.s1 = b.s + 200; b.anillo(40).anillo(40, 68).anillo(40, 50).anillo(40, 36).wide(60);
  CORAZON.abre = b.s;
  duelo(b); CORAZON.cierra = b.s; const acerca: [number, number] = [CORAZON.abre + 1300, CORAZON.abre + 2740];

  // ---- la huida: un gesto de cada mundo, y casi nada más; el fuego viene detrás ----
  const pon = (k: string, l: number, f: () => void) => { H.push({ k, s: b.s, l }); f(); };
  b.section('¡Fuera!').tubo(0, 200);
  for (const [l, w] of [[40, 34], [40, 42], [50, 46], [40, 46]] as const) b.anillo(l, w, l === 40 && w === 46 ? { surf: 'impulso' } : {});
  b.control(-30);
  pon('arrecife', 190, () => { b.curve({ yaw: 14 }, 140); cinta([0, 60], 11, 95, 30); b.celda(-60, 60); });
  b.section('Todo arde').curve({ yaw: -14, pitch: 8 }, 160);
  pon('montana', 200, () => { b.placa(0, 70, 0, 30, { surf: 'impulso' }).placa(70, 140, 0, 30).flecha(0, 60, 0, 100).placa(-30, 260, 66, 28).muro(192, 0, 70, { ancho: 30 }).celda(150, 70); b.s += 200; });
  pon('selva', 170, () => { b.placa(0, 90, 70, 11).placa(40, 160, 14, 10); b.s += 170; });
  b.control(-10);
  b.section('Se viene abajo').curve({ yaw: 16, pitch: -10 }, 160);
  pon('forja', 200, () => { b.placa(-70, 70, 0, 24, { surf: 'impulso' }); cinta([0, -62], 11, 100, 28, 1.2); });
  pon('luna', 200, () => { b.flecha(30, -62, 0, 110).placa(-60, 130, 0, 18).placa(108, 32, 0, 16).placa(140, 63, 0, 16, { surf: 'impulso' }); b.s += 200; });
  b.control(-10);
  b.section('Lo aprendido').curve({ yaw: -12, pitch: 10 }, 160);
  pon('descenso', 200, () => { cinta([0, 60], 11, 100, 28, 1.2); });
  pon('marejada', 170, () => { b.control(20).curve({ pitch: -8 }, 80); b.flecha(40, 60, 20, 90).placa(-40, 115, 25, 40); b.placa(108, 70, 0, 26); b.s += 80; b.curve({ pitch: 9, yaw: 0 }, 90); b.s += 90; });
  pon('convoy', 230, () => { b.placa(0, 240, 0, 18).placa(-70, 330, -58, 20).muro(225, 0, -65, { ancho: 30 }).placa(60, 160, 180, 22, { surf: 'impulso' }).celda(140, 180, 1, true); b.s += 230; });

  // la llamarada: el tubo gira y se tuerce, el fuego te alcanza y corres dentro. Un cambio de pared y un salto, y se ven siempre
  b.section('La llamarada').curve({ yaw: 18, pitch: 3 }, 120).gira(0, 240, 8).anillo(50);
  b.placa(0, 160, 0, 20).flecha(125, 0, 64, 125).placa(90, 160, 64, 18); b.s += 250; CORAZON.fuego = b.s - 50; b.curve({ yaw: -12, pitch: 7 }, 140).gap(30);
  // la boca: el tubo se abre y al otro lado amanece
  b.section('La boca').anillo(50); b.tubos[1]!.s1 = b.s + 200; b.anillo(40).anillo(40, 68).anillo(40, 50).anillo(40, 38).wide(50); CORAZON.boca = b.s;
  b.curve({ pitch: 9 }, 60).floor(70, -1, 1, { surf: 'impulso' }).curve({ pitch: -7 }, 90).gap(150, -8);
  b.section('Amanece', true).floor(120, -2, 2).curve({ pitch: 0 }, 110).floor(230, -2, 2);
  const lv = b.build(); lv.duelo!.acerca = acerca; return lv;
}

/** La cámara del corazón: 3.700 m. La pista serpentea pero siempre vuelve a mirarlo. Filas de 20 m, como en los demás duelos. */
function duelo(b: Kit) {
  const m = (r: string) => b.m(r, { row: 20 });
  // fase 1: valle hacia él, válvulas que se caen y peralte
  b.section('Doña Hambre').duelo({ jefe: 10 }).nucleo(170, 0)
    .gesto(400, { k: 'zarpazo' }).nucleo(402, 0, { h: 4.4 })
    .gesto(780, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(710, 0)
    .gesto(1160, { k: 'pisoton' }).nucleo(1180, 0, { tras: true });
  b.curve({ pitch: -7 }, 160); m('00000*5 0000.*4'); b.curve({ pitch: 6 }, 260); m('.000.*4 ..... ..... 0000.*3 00000*4 .0000*4 .000.*3 ccccc'); b.curve({ pitch: 0, yaw: 8, roll: 14 }, 160); m('.xxx.*4 .0000*6 ..... .....'); b.curve({ yaw: -8, roll: -14 }, 200); m('0000.*5 .0000*3'); b.curve({ yaw: 0, roll: 0 }, 160); m('0xxx0*4 0000.*3 00000*8');
  // fase 2: por encima de la arteria (piso alto) y peralte contrario
  b.section('Las arterias, contra ella').fase().tira(400, 1.5, { piso: 2 }).gesto(560, { k: 'lluvia', carriles: [0, -1], paso: 40 }).nucleo(600, -2)
    .gesto(850, { k: 'zarpazo', alta: true }).tira(1080, -2).nucleo(1140, 1);
  b.curve({ pitch: -6 }, 140); m('00000*6 .000.*2'); b.curve({ pitch: 5 }, 240); m('00011*6 00022*8 00000*6 0000.*3 ..... ..... .000.*4'); b.curve({ pitch: 0, yaw: -8, roll: -14 }, 160); m('00000*3 .0000*4 ccccc'); b.curve({ yaw: 8, roll: 14 }, 200); m('0000.*4 00000*4'); b.curve({ yaw: 0, roll: 0 }, 160); m('..00. 0.xx.*3 0.00.*6 00000*9');
  // fase 3: por encima de ella, y adentro
  b.section('El remate').fase(); m('00000*2 ccccc 00000'); b.remate().section('A través', true); m('00000*9 .000.*3'); b.curve({ pitch: 4 }, 120).wide(60);
}
