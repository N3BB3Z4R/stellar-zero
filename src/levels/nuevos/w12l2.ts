// Tronco hueco (w12l2): «bajas en espiral por dentro de un árbol». Se entra por un nudo, a seiscientos metros de altura, y cada vuelta va más deprisa hasta el río.
// La espiral gira casi siempre a la derecha: la pared del tronco queda a la izquierda, donde empuja la curva; el vacío, a la derecha.
//   1 El nudo      se corre por una rama hacia el árbol; la cresta te tira por el agujero. Cinco carriles, a cielo abierto
//   2 Estantes     setas en la pared, a un lado y a otro, cada una un piso más abajo: salto entero y cambio de lado. Tres carriles. Una seta te lanza (juguete, 1)
//   3 Carcoma      galería dentro de la pared, con techo bajo: toques, que el salto entero da en la viga
//   4 El panal     la colmena que cuelga en medio, girando al revés: la miel frena pero sostiene; por la cera seca, celdillas a saltos
//   5 Rendijas     peralte cerrado con el sol a tiras: el interior corre, el exterior aguanta. Juguete, 2
//   6 El fondo     se rompe el suelo: la madera se suelta y baja con la nave encima, y se deshace del borde al centro
//   7 El tobogán   la cascada interior: se baja por el agua a 120 m/s; delante, el tronco se raja de arriba abajo y el río revienta la pared: te alcanza y te saca por la grieta
//   8 La herida    fuera, a cien metros sobre la selva: se baja por la raíz con la cascada a los lados
//   9 Cocodrilos   a ras de agua, de lomo en lomo, y por dentro de una boca
//  10 Raíces       se levantan al llegar y se hunden al pisarlas. Lo más difícil; después, la luz del día
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
/** Metros que el decorado necesita y que salen del trazado. */
export const TRONCO = { nudo: 0, estantes: 0, carcoma: 0, panal: 0, rendijas: 0, fondo: 0, salto: 0, tobogan: 0, /** donde alcanza el río */ golpe: 0, /** la boca del agua, ya fuera */ vuelo: 0, rio: 0, raices: 0, meta: 0 };
const mapa = (): Level => {
  const b = new Kit({ id: 'w12l2', world: 11, index: 1, name: 'Tronco hueco', hint: 'La miel frena, pero sostiene. En la galería, toques cortos: el salto entero da en el techo.', g: 38, bpm: 116, m2: true, canta: 11 }), H = b.H, M = TRONCO;
  const agua = (rows: string, o: Parameters<Kit['m']>[1] = {}) => { const n = b.blocks.length; b.m(rows, o); for (const q of b.blocks.slice(n)) if (q.role === 'floor') q.propio = true; return b; };
  // 1. un valle corto con dos huecos a la vista y la boca del nudo enfrente
  b.section('El nudo').curve({ pitch: -6 }, 60).curve({ pitch: 5 }, 340).m('00000*6 ..... 000..*3 0000. .0000 ..000*3 ..00c ..... 0000.*3 00000*2'); M.nudo = b.s;
  b.curve({ pitch: -17 }, 110).m('00000*3 .....*2 .0000*2 00000*4'); b.control(-50);
  // 2. setas a un lado y a otro
  b.section('Estantes'); M.estantes = b.s; b.curve({ yaw: 22, roll: 12, pitch: -11 }, 140).curve({ pitch: -3 }, 420);
  b.gap(40, -H).m('000..*4').gap(40, -H).m('...00*3 ..c00').gap(40, -H).m('00...*2 000..*2').gap(40, -H).m('00000*2 .0000 ..000*2'); b.hoja(-40, 1); b.put(14, 150, -2, -1, { y: b.y + 2 * H, th: 1.6, w: 8 }).lvl = 2; b.cell(50, -1.5, 2 * H + 1, true);
  b.gap(40, -H).m('.0000*5').gap(40, -H).m('00000 00... 000..*2 ..... .0000*3'); b.control(-30);
  // 3. bajo techo: huecos de una fila, con la viga encima
  b.section('Carcoma'); M.carcoma = b.s; b.curve({ yaw: 26, roll: 8, pitch: -9 }, 120).curve({ pitch: -4 }, 320);
  const techo = () => { /* sin cara de arriba: por encima no se corre; la viga la pone el decorado */ b.put(-10, 48, -2, 2, { y: b.y + 103.5, th: 100, role: 'roof', w: 32 }).propio = true; return b.gap(26); };
  b.m('..000 00000'); techo().m('000..*2 00.00*2'); techo().m('..000*3 .0000'); techo().m('0000. 000..*2'); techo().m('.000c .000.*2'); techo().m('0c000');
  // 4. el panal: endereza, cruza la sala por en medio y vuelve a girar
  b.section('El panal'); M.panal = b.s; b.curve({ yaw: -10, roll: -8, pitch: -11 }, 120).curve({ pitch: -2 }, 260); b.control(-10);
  b.m('00000*2 fff.0*2 fff.. fff.0*2 ff.00*2 ..... 0.fff*2 ..fff*2 0.fff c.fff ..... f0fff*2');
  b.curve({ yaw: 24, roll: 10, pitch: 2 }, 240).m('xx.xx*2 ..... .xxx.*2 ..... xx...*2 xxfff ff0ff*2 00000*2');
  // 5. peralte: dentro, impulso y celda por un carril; fuera, ancho con huecos en diagonal
  for (const q of b.blocks) if (q.surf === 'freno') q.propio = true;
  b.section('Rendijas'); M.rendijas = b.s; b.curve({ yaw: 36, roll: 28, pitch: -16 }, 140).curve({ pitch: -5 }, 480); b.control(-20);
  b.m('00000*2 000.0*2 000.. ...00 .0000*3 0000. ..... 000..*3 000.i 000.c ..... ..000*4 ..... 00...*3 00..0 0...0 ..... .0000*2 0000. 00000*2');
  // 6. el suelo se suelta y se deshace del borde al centro
  b.section('El fondo'); M.fondo = b.s; b.curve({ yaw: 16, roll: 12, pitch: -4 }, 130).m('00000 0c000 00000'); b.control(-10); const s0 = b.s, baja = 30;
  for (let i = 0; i < 22; i++) {
    const p = (a: number, c: number, delay: number) => b.put(i * 20, 20, a, c, { trigger: { type: 'losa', dist: i * 20 + 1, dur: 4.6, dy: baja, delay } }), dura = 1.5 + i * 0.4;
    if (i === 6 || i === 7 || i === 12 || i === 13) continue; else if (i === 8 || i === 14) b.put(i * 20 - 10, 30, -2, 2, { trigger: { type: 'losa', dist: i * 20 - 9, dur: 4.6, dy: baja, delay: dura } }); else if (i === 9 || i === 15) p(-2, 2, dura); else if (i < 6) { p(-2, -2, 0.7 + i * 0.3); p(-1, 1, dura); p(2, 2, 0.7 + i * 0.3); } else if (i < 12) { p(-2, -1, 0.5 + i * 0.15); p(0.5, 2, dura); } else if (i < 17) { p(-2, -0.5, dura); p(1, 2, 0.5 + i * 0.15); } else if (i === 17) p(-2, 2, 0.35); else { p(-2, 0, 12); p(1, 2, 0.5 + i * 0.15); }
  }
  b.s = s0 + 440; b.y -= baja; b.m('00000 0c000 00000'); b.control(-45); M.salto = b.s;
  // 7. la cascada
  b.m('.000. .0c0.').curve({ yaw: 28, roll: 27, pitch: -27 }, 150); b.gap(60, -10); b.section('El tobogán'); M.tobogan = b.s;
  agua('00000*5'); b.curve({ pitch: -20 }, 360); agua('00.00*4 000..*3').gap(44); agua('..000*4 0..00*2 00..0*3').gap(44); b.curve({ yaw: 3, roll: 5, pitch: -13 }, 170); agua('000..*2 0c0.. 000..*2').gap(40);
  // la espiral se endereza hacia la pared: ahí es donde se raja. Dentro del agua, un salto y un cambio de carril
  M.golpe = b.s + 20; agua('00000*3 ..000*3').gap(36); agua('.0000*2 0000.*3 00000*2'); M.vuelo = b.s;
  // fuera: la raíz baja con la cascada, con la selva entera debajo
  b.section('La herida'); b.curve({ pitch: -21 }, 110); agua('00000*4'); b.control(-60); agua('00.00*3 00..0*2 000..*2').gap(38); b.curve({ pitch: 0 }, 170); agua('..000*3 .0000*2 0c000 00000*2').gap(40, -4);
  // 8. el río
  b.section('Cocodrilos'); M.rio = b.s; b.curve({ yaw: -7, pitch: 0 }, 160); b.m('00000*3 00c00 00000*3'); b.control(-50);
  for (const [r, g, y] of [['xxx..*4', 28, 0], ['..xxx*3', 30, 0], ['.xxx.*3', 24, H] /* este va más alto */, ['xx.xx*3', 32, -H] /* dos a la vez */] as const) { b.gap(g, y); b.m(r, { delay: 1.5 }); }
  b.gap(24).m('00000*2 00c00 00000*3'); b.control(-80);
  // 9. las raíces
  b.section('Raíces'); M.raices = b.s; b.curve({ yaw: 9, roll: 8, pitch: 2 }, 160);
  /* dos saltos de lado a lado, levantados y quietos a 460 m; luego, escalera de raíces que se hunden: siempre hay un carril en común con la anterior */ b.gap(28).m('aaa..*4', { dist: 460 }).gap(28).m('..aaa*4', { dist: 460 }).gap(30).m('aaa..*3', { dist: 460 }).gap(30).m('.xxx.*3', { delay: 1.3 }).gap(30, H).m('..xx.*3', { delay: 1.3 }).gap(32).m('...xx*3', { delay: 1.3 }).gap(32, -H).m('..xx.*3', { delay: 1.3 }).gap(32).m('.xx..*2 xxx..', { delay: 1.3 }).gap(30);
  b.section('Meta', true); M.meta = b.s; b.curve({ yaw: 0, roll: 0, pitch: 0 }, 140).m('00000*7');
  // los que atacan: uno en el peralte, otro antes de que se rompa el suelo y el último al caer al río, que empuja hacia el primer cocodrilo
  b.oleada(-b.s, [{ k: 'taladro', s: M.rendijas + 140, carril: 1, len: 40 }, { k: 'barrera', s: M.fondo + 5, libre: 2 }, { k: 'embestida', s: M.rio + 80, lado: 1 }]);
  const lv = b.build(); lv.sinGesta = true; lv.sinCarguero = true; (lv.claros ??= []).push([M.fondo + 20, M.rio]); return lv;
};
export default mapa;
