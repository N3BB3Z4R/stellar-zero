// La Boca (w11l1): te come. La máquina te adelanta por encima, se posa delante, abre la boca y la pista entra en ella; dentro, el suelo se enrolla hasta ser tubo.
// Guion (metros de verdad, 9054 en total):
//    0  Último sol · saltos amables de lado a lado · llano de sal al ocaso, el sol detrás; a mitad, su sombra y su panza te pasan por encima · cinco carriles, valle
//  760  Lo que deja caer · la pista se suelta al pisarla: no pararse · chatarra que cae, la máquina se posa delante · de tres a dos carriles, valle hondo
// 1482  El labio · cuesta que sube entre los incisivos de abajo y balcón de 7 m a la lengua · la boca entera, abierta, de frente · de cinco a dos carriles, sube 45 m
// 2004  La lengua · dos peraltes; por dentro, corto y con impulso; por fuera, la baba, que resbala · bóveda de dientes · ancha y tumbada
// 2954  Colmillos · mirar qué lado acaba de abrirse y pasar por ahí · filas de colmillos que se cierran a compás · dos lados y un colmillo quieto en medio
// 3714  TE COME · un salto fácil mientras las fauces de la que te persigue te adelantan por los lados, muerden y dejan el ocaso en una rendija; luego negro y el tubo, anillo a anillo · de 30 m a la vuelta entera
// 4252  Paredes · subir por la pared: seguir la placa que da la vuelta · placas en espiral
// 4902  La campanilla · se mece de lado a lado: pasar por donde se va · péndulo de quince metros en medio del tubo
// 5562  El trago · caída a plomo y suelo que se hunde detrás, con un gajo de menos cada poco · bajada de 20°
// 6564  De lado a lado · un rebote a compás cruza por el centro (el juguete, dos veces) · placas enfrentadas
// 7384  Dentadura · lo de los colmillos y lo de las paredes a la vez: gajos que muerden a contratiempo, y cruces que se saltan una fila · tubo entero
// 8654  El estómago · el tubo se abre a una caverna inmensa · meta
import { Kit, caida } from '../kit.ts';
import type { Block, Level } from '../../sim/types.ts';

/** Lo que lee el decorado: metros del guion, y los bloques que dibuja él. */
export const BOCA = { labio: 0, lengua: 0, colmillos: 0, come: 0, tubo: 0, campanilla: 0, trago: 0, sale: 0, dientes: [] as Block[], fijos: [] as Block[], bola: [] as Block[], muerde: [] as Block[], /** placas de El trago, y donde acaba */ gajos: [] as Block[], lado: 0 };

export default function mapa(): Level {
  const b = new Kit({ id: 'w11l1', world: 10, index: 0, name: 'La Boca', hint: 'Dentro, las paredes también son suelo: sube por ellas.', g: 20, bpm: 105, m2: true, canta: 10 });
  const B = BOCA; B.dientes = []; B.fijos = []; B.bola = []; B.muerde = []; B.gajos = [];
  /** Un colmillo de arriba: tapa de x0 a x1 cuando muerde. */
  const colmillo = (ds: number, x0: number, x1: number, phase: number) => { const q = b.put(ds, 9, 0, 0, { y: b.y + 24, th: 14, role: 'press', motion: { axis: 'y', amp: 9.8, beats: 8, phase, shape: 'press' } }); q.x0 = x0; q.x1 = x1; q.propio = true; B.dientes.push(q); };
  /** Uno de abajo, quieto. */
  const fijo = (ds: number, x0: number, x1: number, h = 12) => { const q = b.put(ds, 9, 0, 0, { y: b.y + h, th: h, role: 'wall' }); q.x0 = x0; q.x1 = x1; q.propio = true; B.fijos.push(q); };
  /** Fila de dientes del tubo: seis gajos que salen de la pared, tres y tres a contratiempo. `falta`, los que no están. */
  const fila = (ds: number, gira: number, phase = 0, falta: number[] = []) => { for (let i = 0; i < 6; i++) { if (falta.includes(i)) continue; for (const e of [-1, 1]) { const q = b.placa(ds, 7, gira + i * 60 + e * 14, 7, { y: b.y - 1.2, th: 9, role: 'wall', motion: { axis: 'y', amp: -10, beats: 8, phase: phase + (i % 2 ? 0.5 : 0), shape: 'press' } }).blocks.at(-1)!; q.propio = true; B.muerde.push(q); } } };

  b.y = 7; // el balcón baja siete metros, y el suelo del tubo tiene que quedar a cero: su centro se mide desde ahí
  b.section('Último sol').curve({ pitch: -5 }, 60).curve({ pitch: 5, yaw: 2 }, 620)
    .m('00000*3 ..... ..... 000..*3 ..... ...00*3 ..... ..... 00000 0c000 ..... ..... .000.*2');
  // losas que se sueltan al pisarlas, y caídas cortas: aquí sobra el salto entero
  b.section('Lo que deja caer').curve({ pitch: -8, yaw: -3 }, 200).control(20).curve({ pitch: 4, yaw: 3 }, 480)
    .m('.000.*2 xx...*3 ...xx*3 ..cxx ..... .xx..*2 ..... ...00*3 00000*3');
  // la cuesta entra entre los incisivos de abajo; arriba, un balcón de siete metros
  B.labio = b.s; b.section('El labio').control(10).curve({ pitch: 11, yaw: 0 }, 200)
    .m('00000*2 00.00*2 ..... ..... 00.00 00.c0 .000.*3').curve({ pitch: -5 }, 200).m('.000.');
  b.gap(66, -7); B.lengua = b.s;
  b.section('La lengua').m('00000*3').control(-80).curve({ yaw: 15, roll: 14, pitch: -3 }, 160).m('00000 000ee*2 0000. ..... ..... 000ee*2 0.0i0 ..... 00000');
  b.curve({ yaw: -16, roll: -15, pitch: -6 }, 200).m('00000 ee000*2 ..... ..... ee0.. ee... 0i0..').curve({ yaw: 0, roll: 0, pitch: 3 }, 160).m('..... 00000*2');
  // los que huyen contigo, dentro de la boca: barren siempre el lado de la baba, que es el largo
  for (const q of b.blocks) if (q.surf === 'escarcha') delete q.trigger; // `map` toma la baba por una losa que llega volando: su clave también acaba en «a»
  b.oleada(B.lengua - b.s, [{ k: 'embestida', s: 170, lado: 1 }, { k: 'taladro', s: 365, carril: -1 }, { k: 'embestida', s: 580, lado: -1 }]);
  // el lado que acaba de abrirse sigue abierto dos segundos
  B.colmillos = b.s; b.section('Colmillos').control(-20).curve({ pitch: 0 }, 300); const c0 = b.s; b.m('00000*6 ..... 00000*8 ..... 00000*4'); b.s = c0;
  colmillo(150, -16, -4, 0); colmillo(150, 4, 16, 0.5);
  colmillo(320, -16, -3, 0.5); colmillo(320, 3, 16, 0); fijo(320, -3, 3);
  colmillo(490, -16, -6, 0); colmillo(490, -6, 6, 0.5); colmillo(490, 6, 16, 0);
  colmillo(650, -16, -3, 0); colmillo(650, 3, 16, 0.5); fijo(650, -3, 3);
  b.s = c0 + 760;
  B.come = b.s; b.section('Te come', true).m('00000*3 ..... .000. 00000').curve({ pitch: -9 }, 200).tubo(0, 300); /* sin control: el de Paredes está al salir, y el de Colmillos, antes de que se anuncie */ B.tubo = b.s;
  for (const [l, w] of [[70, 34], [40, 44], [40, 58], [50, 74], [110, 0]] as const) b.anillo(l, w || undefined);

  b.section('Paredes').curve({ yaw: 16, pitch: -3 }, 200).control(-10);
  b.placa(0, 280, 0, 34).flecha(262, 0, 90, 220).placa(40, 450, 90, 26).flecha(430, 90, 180).placa(210, 440, 180, 24).celda(180, 90).celda(400, 180);
  b.placa(400, 260, 245, 24).flecha(600, 180, 245); b.s += 650;
  B.campanilla = b.s; b.section('La campanilla').control(40).curve({ yaw: -6, pitch: 3 }, 200).anillo(130).placa(0, 260, 0, 46).placa(0, 260, 180, 24).placa(260, 270, 180, 36).placa(260, 270, 0, 26); b.s -= 130;
  for (const [m, g, p] of [[190, 0, 0], [375, 180, 0.5], [375, 0, 0], [525, 0, 0.5]] as const) { const n0 = b.blocks.length; b.muela(m, g, { ancho: 24, amp: g ? 60 : 75, beats: 8, phase: p, h: 11, len: 9 }); for (const q of b.blocks.slice(n0)) { q.motion!.shape = 'sine'; q.propio = true; B.bola.push(q); } }
  b.celda(285, 0).celda(450, 180); b.s += 660;

  // la caída: vueltas enteras que se hunden y, entre medias, dos hélices dobles: siempre hay dos placas, una enfrente de otra
  B.trago = b.s; b.section('El trago').control(-60).curve({ pitch: -20, yaw: 14 }, 200); b.derrumbe(90, 3, -1, 0).derrumbe(70, 3, 0, 90);
  const gajo = (g: number, l = 92, w = 30) => { for (const e of [0, 180]) B.gajos.push(b.placa(0, l, g + e, w, { trigger: caida(1.3) }).blocks.at(-1)!); b.s += l; }, /** flechas en las dos placas que se dejan, hasta el borde */ ve = (de: number, a: number, l = 86) => { for (const e of [0, 180]) b.flecha(-2, de + e, a + e, l); };
  ve(60, 0, 140); gajo(0, 92, 42); ve(0, 50); gajo(50); ve(50, 100); gajo(100); b.derrumbe(70, 3, -1, 0).curve({ yaw: -14 }, 200); ve(130, 80, 66); gajo(80, 92, 42); ve(80, 30); gajo(30); ve(30, -20); gajo(-20); b.derrumbe(70, 3, -1, 0);
  b.curve({ pitch: 2, yaw: 0 }, 240).anillo(150).celda(-60, 0);

  B.lado = b.s; b.section('De lado a lado').aviso('rebote').control(-40).placa(0, 420, 0, 32).placa(0, 100, 0, 50).placa(180, 300, 180, 28).placa(420, 230, 0, 13).celda(430, 180).placa(480, 60, 180, 28, { surf: 'impulso' }).placa(540, 200, 180, 28).anillo(0);
  b.placa(640, 150, 0, 34).placa(740, 0.1, 0, 1); b.blocks.pop(); b.s += 720; b.anillo(100);
  b.section('Dentadura').control(-20).curve({ yaw: 12, pitch: -5 }, 200); const d0 = b.s; b.anillo(420).placa(0, 230, 0, 30).placa(-20, 260, 180, 30).placa(150, 200, 90, 24); b.s += 230; b.curve({ yaw: -14, pitch: 4 }, 200).anillo(490); const d1 = b.s; b.s = d0;
  fila(130, 0); fila(260, 30, 0.5); fila(390, 0); fila(722, 30, 0.5); fila(866, 0); fila(993, 30, 0); fila(1108, 0, 0.5); b.celda(245, 0).celda(560, 180, 1, true).celda(796, 90); b.s = d1;
  b.control(-10).curve({ yaw: 0, pitch: 0 }, 160).anillo(130); b.tubos[0]!.s1 = b.s + 260; B.sale = b.s;
  b.section('El estómago', true).anillo(100).anillo(50, 70).anillo(40, 50).anillo(40, 36).wide(190);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
