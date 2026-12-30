// El Acorazado (w10l3): de noche, por las cubiertas de un buque de guerra sobre ruedas que corre por la llanura. Se cuenta así: «corres por encima del cañón justo antes de que dispare».
// El juguete es LA CULATA: una placa de cubierta con un cañón debajo. Al pisarla dispara y el retroceso la levanta de golpe. Quien no hace nada sube una cubierta; quien salta CON el disparo sube dos y se salta medio tramo.
//  1  m 0     Zafarrancho     cinco carriles, un valle ancho; huecos de media calzada. Focos y sirena; el gran cañón cruza el cielo por delante
//  2  m 520   La culata       tres disparos: el primero regalado, el segundo te sube, el tercero abre la cubierta alta
//  3  m 1300  Torretas        curva peraltada; los tubos barren la cubierta: bajos, se saltan o se rodean; y el que se queda cruzado en el vacío es el puente (lo que mataba, ahora se pisa)
//  4  m 2000  Tres cubiertas  se entra en el castillo: abajo, techo y rodeo; en medio, saltos; arriba, estrecho, impulso y celdas. Se elige al pisar la culata
//  5  m 2620  La andanada     curva al otro lado; la borda revienta: la cubierta cede al pisarla y un módulo entero baja 10 m contigo encima
//  6  m 3400  Silencio        nada que hacer: apagan las luces y se ve el cañón entero
//  7  m 3640  El cañón        se sube por el cierre, se corre por el tubo mientras los anillos se encienden detrás; en la boca, la culata más grande: 290 m de vuelo
//  8  m 4550  Proa            tres culatas seguidas, cada una al otro lado
//  9  m 5520  Rey Peaje       duelo: un valle con regalo y el peralte de babor, con planchas que ceden
// 10  m 6820  Las chimeneas   segunda fase: lluvia, zarpazo alto y las dos trampas
// 11  m 8240  Remate          y meta en el 9000
import type { Block, Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';

/** Lo que el decorado (src/decorado/w10l3.ts) tiene que saber: placas que disparan, tubos que barren, tubos puente y metros de cada sitio. */
export const ACZ = { culatas: [] as { id: number; s0: number; s1: number; x0: number; x1: number; y: number; dy: number }[], tubos: [] as { id: number; lado: number }[], puentes: [] as { id: number; lado: number }[], castillo: [0, 0], andanada: [0, 0], aros: [] as { s: number; x0: number; x1: number }[], canon: { s0: 0, tubo: 0, boca: 0, y: 0, dis: 0 }, duelo: 0 };
export default function w10l3(): Level {
  const b = new Kit({ id: 'w10l3', world: 9, index: 2, name: 'El Acorazado', hint: 'Las placas con franjas disparan: salta con el retroceso y subes dos cubiertas.', g: 38, bpm: 144, m2: true });
  ACZ.culatas = []; ACZ.tubos = []; ACZ.puentes = []; ACZ.aros = [];
  /** Placa que dispara al pisarla: sube `dy` metros en `dur` segundos. Avanza y deja el cursor en la cubierta de arriba. */
  const culata = (a: number, c: number, dy: number, len = 80, dur = len < 70 ? 0.5 : 0.6, avanza = true) => {
    const q = b.put(0, len, a, c, { trigger: { type: 'losa', dist: 1, dur, dy: -dy, delay: 999 } }); ACZ.culatas.push({ id: q.id, s0: q.s0, s1: q.s1, x0: q.x0, x1: q.x1, y: q.y0, dy });
    if (avanza) { b.s += len; b.y += dy; } return q;
  };
  /** Rejilla encima (o debajo) de lo que viene, sin mover el cursor. */
  const piso = (ds: number, dy: number, r: string) => { const s = b.s, y = b.y; b.s += ds; b.y += dy; b.m(r); b.s = s; b.y = y; };
  /** Tubo de torreta que entra barriendo y se para cruzado sobre los carriles a..c, a la altura de un salto. */
  const tubo = (ds: number, a: number, c: number) => { const lado = a + c < 0 ? -1 : 1, q = b.put(ds, 3, a, c, { y: b.y + 2, th: 1.7, role: 'wall', trigger: { type: 'arrive', dist: 250, dur: 1.1, from: [lado * 34, 0] } }); q.propio = true; ACZ.tubos.push({ id: q.id, lado }); };
  /** Tubo que gira hasta quedar tendido sobre el vacío: es suelo. */
  const puente = (ds: number, len: number, k: number) => { const q = b.put(ds, len, k, k, { w: 8, trigger: { type: 'arrive', dist: 340, dur: 1.2, from: [Math.sign(k) * 30, 5] } }); q.propio = true; ACZ.puentes.push({ id: q.id, lado: Math.sign(k) }); return q as Block; };

  /** Aro del cañón: se salta. Por filas de carriles, para que alguno deje un lado libre. */
  const aro = (ds: number, a: number, c: number) => { const q = b.put(ds, 3, a, c, { y: b.y + 1.7, th: 1.7, role: 'wall' }); q.propio = true; ACZ.aros.push({ s: q.s0, x0: q.x0, x1: q.x1 }); };

  b.section('Zafarrancho').curve({ yaw: 3, pitch: -5 }, 40).curve({ pitch: 7 }, 440).m('00000*6 ..... ..000*4 ..... 00...*4 ..... ...00*3 ..... 00.c0*2 00..0 00000*2');

  b.section('La culata').curve({ yaw: -3, pitch: -9 }, 110).curve({ pitch: 5 }, 440).control(12).m('00000*4');
  culata(-2, 2, 4); b.m('00000 00.00*2 00000');
  culata(-2, 2, 6, 60); b.gap(30).m('..000*3 ..... 00...*3 00000');
  // la tercera ya pide elegir: a la izquierda, la cubierta de en medio; a la derecha y arriba, la alta
  culata(-2, 2, 7, 60); piso(90, 7, '...00*3 ...0d ...00 ..... ...00*3'); b.gap(30).m('000..*3 ..... 00...*3 ..... ..00.*2');

  b.section('Torretas').curve({ yaw: 15, pitch: -9, roll: 9 }, 120).curve({ pitch: 3 }, 520).control(10).m('00000*5');
  tubo(0, -2, 0); b.m('00000*3 ..... ..000*2'); tubo(0, 0, 2); b.m('00000*3 ..... 00..0*2');
  puente(-4, 88, -1); puente(-4, 88, 1); b.gap(80).m('00.00*2 0c.00*2'); tubo(20, -2, 1); b.m('00000*3 ..... ..000*2 ..... 00...*2 .....');

  b.section('Tres cubiertas').curve({ yaw: 0, pitch: -14, roll: 0 }, 110).curve({ pitch: 3 }, 420); ACZ.castillo = [b.s + 60, b.s + 620]; b.control(8); b.m('00000*5 000..*2');
  culata(0.5, 2, 7, 60, 0.5, false);
  piso(90, 7, '...00*3 .....*2 ...00*3 ..... ...00*3 ..... ...00*3 ..... ...00*2'); piso(170, 14, '..00.*2 ..0.. ..I.. ..d.. ..... ..00.*2 ..... ..0d.');
  b.m('000..*4 ..... .00..*3 ..... 0f0..*3 ..... ..0..*2 ..... 0s0..*3 .....*2').m('00000*3');

  const AND = b.s; b.section('La andanada').curve({ yaw: -15, pitch: -13, roll: -9 }, 120).curve({ pitch: 2 }, 520); ACZ.andanada = [b.s, b.s + 600];
  b.control(10); b.m('00000*5 ..... xx.xx*3 ..... .xxxx*3 ..... xxx..*3 ..... ..xxx*3', { delay: 0.95 });
  b.control(6); b.m('00000'); for (let i = 0; i < 8; i++) b.put(i * 20, 20, -2, 2, { trigger: { type: 'losa', dist: i * 20 + 1, dur: 1.8, dy: 10, delay: 2 + i * 0.35 } });
  b.s += 160; b.y -= 10; b.m('..... 00.00*2 ..... ..00.*2 ..... 00...*2');

  const SIL = b.s; b.section('Silencio', true).curve({ yaw: 17, pitch: 0, roll: 4 }, 100).m('00000*2 s0000 s0c00 00000*2');

  b.section('El cañón').curve({ yaw: 0, pitch: 10, roll: 0 }, 120); ACZ.canon.s0 = b.s; b.m('00000 .000.*6'); ACZ.canon.tubo = b.s; ACZ.canon.y = b.y;
  aro(60, -1, 1); aro(125, -1, 0); aro(180, 0, 1); aro(235, -1, 0); b.cell(127, 1); b.cell(182, -1);
  { const n = b.blocks.length; b.m('.000.*15'); for (const e of b.blocks.slice(n)) e.propio = true; } ACZ.canon.dis = b.s; culata(-1, 1, 10, 120, 0.6); ACZ.canon.boca = b.s;
  b.y -= 36; b.curve({ pitch: -10 }, 120); b.gap(110); piso(120, 0, '....0*2 ...0c ...00*4'); b.m('000..*8').curve({ pitch: 4 }, 260).m('.000.*2 00000*2');

  b.section('Proa').control(-30).m('000..*2');
  culata(-2, -1, 6, 60); b.gap(30).m('00...*2 ..... ..00.*2 ..... 00...*2 ..... ..00.*2'); culata(0, 1, 6, 100, 0.45); b.gap(30).m('..00.*2 ..... 00...*2 ..... .000.'); culata(-1, 1, 7, 60); piso(90, 7, '...0. ...0d ...0. ..... ...00*2'); b.gap(30).m('00...*2 ..... ..00.*2 ..... 00...*2 .....'); b.y -= 6; b.m('00000*4');

  // el duelo, entre las chimeneas: un valle con regalo, el peralte de babor con planchas que ceden y las dos trampas en alto y en la viga
  b.section('Rey Peaje').curve({ pitch: -7 }, 160); ACZ.duelo = b.s;
  b.duelo({ jefe: 9 }).nucleo(170, 0).gesto(380, { k: 'zarpazo' }).nucleo(382, 0, { h: 3.6 }).gesto(760, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(690, 0).gesto(1150, { k: 'pisoton' }).nucleo(1170, 0, { tras: true });
  // nada de avenida: ancho solo debajo de cada golpe (seis filas como mucho); entre golpe y golpe, tres carriles que cambian de lado y siempre comparten el del medio
  b.m('00000*5 .000.*3').curve({ pitch: 6 }, 260).m('.000.*2 000..*3 ..000*4 00000*6 ..000*2 ccccc').curve({ pitch: 0, yaw: 9, roll: 14 }, 180).m('.xxx.*4 .000. ..000*5 00000*6 000..*5 ..000*2').curve({ yaw: 0, roll: 0 }, 160).m('0xxx0*4 .000. 00000*6 .000.*4');
  b.section('Las chimeneas').fase().tira(400, 1.5, { piso: 2 }).gesto(500, { k: 'lluvia', carriles: [0, -1], paso: 50 }).nucleo(600, -2).gesto(830, { k: 'zarpazo', alta: true }).tira(1060, -2).nucleo(1120, 1);
  b.curve({ pitch: -6 }, 140).m('.000.*2 ..000*3 000..*2 ccccc').curve({ pitch: 5 }, 240).m('00011*5 000.. 00022*8 000..*2').m('00000*6 000..*2 ..000*3').curve({ pitch: 0, yaw: -9, roll: -14 }, 180).m('..000*2 .000.*2 00000*4 ccccc 000..*4').curve({ yaw: 0, roll: 0 }, 160).m('..00. 0.xx.*3 0.00.*6 ..000*3 000..*4 ..000*2 00000*4');
  b.section('Remate').fase().m('00000*2 ccccc 00000').remate();
  b.section('Meta', true).m('00000*4 ccccc').control(60).m('00000*8');
  // dos oleadas antes del duelo: con la borda a punto de reventar y en la calma de después de la andanada
  b.oleada(-b.s, [{ k: 'embestida', s: AND + 50, lado: 1, len: 26 }, { k: 'embestida', s: SIL + 20, lado: -1 }, { k: 'barrera', s: SIL + 119, libre: 2 }]);
  b.claros.push([ACZ.canon.s0 - 240, ACZ.canon.boca + 260]);
  const lv = b.build(); lv.sinGesta = true; return lv;
}
