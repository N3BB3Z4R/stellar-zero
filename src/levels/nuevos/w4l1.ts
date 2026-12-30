// Deriva (w4l1, ?nivel=9). Se cuenta así: «saltas de asteroide en asteroide sobre un planeta con anillos, y en el aire decides en cuál caes».
// Una sola idea: poca gravedad, vuelos de dos a cuatro segundos, y en el aire mandan la flecha, el freno (cae cerca) y el gas (cae lejos). El juguete es la lanzadera: una cuesta corta que te tira al vacío, con blancos pintados abajo y una aguja de roca que se esquiva en pleno vuelo. Sale tres veces, cada vez más grande.
// Secciones (metro · nombre · dedos · qué se ve · ancho y altura):
//    0 Embarcadero      saltar y elegir lado · el planeta de los anillos entero, delante · cinco carriles, valle suave
//  500 Los blancos      primera lanzadera: cerca a la izquierda, lejos a la derecha; en medio, una aguja · vuelo de 2 s y 22 m de caída
// 1000 Escombrera       curva peraltada entre rocas: ancho por fuera, un carril con huecos por dentro; al salir, las losas ceden detrás · cinco carriles rotos
// 1740 El cráter        cresta y picado por la boca de un asteroide hueco: islas a un lado y a otro del pozo, con salto entre medias · dos carriles, 21° de cuesta y techo de roca
// 2480 La salida        segunda lanzadera, con la aguja a la izquierda: el asteroide te escupe por el otro lado · 3 s de vuelo y 30 m de caída
// 3080 Herradura        curva cerrada con el anillo encima: por fuera se cae a trozos, por dentro se derrapa
// 3500 El cable         una viga de amarre de un carril que sube: silencio; a los lados, los dos gigantes se acercan
// 3840 El choque        se cierran sobre la pista y se cruza la rendija mientras muerden, con la roca al rojo; se sale al planeta entero y el anillo de escombros adelanta · dos islas de tres carriles y un salto cada segundo y medio
// 4460 Metralla         diagonales sobre pedazos que se hunden, el camino cambia de lado cada segundo
// 5420 Cuatrocientos    silencio, y la lanzadera grande: una aguja en el aire y tres blancos a tres distancias; al caer, dos agujas más, una por cada lado, antes de la meta
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const R = 20, f = (q: string) => q.trim().split(/\s+/).flatMap((e) => { const [r, n] = e.split('*'); return Array<string>(+(n ?? 1)).fill(r!); });

const CTRL = [1040, 1690, 2330, 3290, 4470, 4835, 5530, 5990];
/** Agujas de roca que hay que esquivar en pleno vuelo (las dibuja el decorado, con su número de bloque) y la que cruza de lado a lado. */
export const AGUJAS: number[] = [];
const mapa: (() => Level) | null = () => {
  const b = new Kit({ world: 3, g: 24, bpm: 93, m2: true, id: 'w4l1', index: 9, name: 'Deriva', hint: 'En el aire mandas tú: frena para caer cerca, acelera para caer lejos.' }); AGUJAS.length = 0;
  const m = (q: string, o = {}) => b.map(f(q), { row: R, ...o }), caja = (ds: number, x: number, w: number, len = 9, h = 5) => { const q = b.put(ds, len, 0, 0, { y: b.y + h, th: h + 1, role: 'rock' }); q.x0 = x - w / 2; q.x1 = x + w / 2; };
  // `ds` desde el cursor; de `x - w/2` a `x + w/2` y de `y0` a `y1` metros sobre él. Con `amp`, va y viene de lado
  const aguja = (ds: number, x: number, w: number, y0: number, y1: number, amp = 0) => { const q = b.put(ds, 12, 0, 0, { y: b.y + y1, th: y1 - y0, role: 'rock' }); q.x0 = x - w / 2; q.x1 = x + w / 2; q.propio = true; if (amp) q.motion = { axis: 'x', amp, beats: 8, phase: 0.25, shape: 'sine' }; AGUJAS.push(q.id); };
  b.section('Embarcadero').curve({ yaw: 4, pitch: -6 }, 60).curve({ pitch: 5 }, 400);
  m('00000*7 .....*3 00000*3 .....*2 00...*3 0000. ..000*2 ..00c 000.0*2 00000');
  b.section('Los blancos').curve({ yaw: 0, pitch: 0 }, 100); m('00000*2 .0000*2'); b.floor(60, -1, 1, { up: 8 }); aguja(75, 0, 7, -60, 24); b.y -= 22;
  m('.....*4 00...*4 00.00*8 .....*2');
  b.section('Escombrera').curve({ yaw: 15, pitch: -9, roll: 13 }, 80).curve({ pitch: 2 }, 300);
  { const s0 = b.s; m('00000*8 00c00 000.0*2 000.c 000.. 000.0*4 00000*2'); const e = b.s; b.s = s0; caja(190, -12, 6); caja(265, -3, 6); caja(330, -12, 8); b.s = e; }
  b.curve({ yaw: -6, pitch: 4, roll: -5 }, 180); m('..... ..... xxxxx*3 ..... ..... ..xxx*4 ..... .....', { delay: 0.5 }); b.curve({ yaw: 0, pitch: -21, roll: 0 }, 210); m('00000*5');
  b.section('El cráter'); m('00000*8 00...*4 .....*2 ...00*4 ...0c .....*2 00...*5 .....*2');
  b.curve({ pitch: 12 }, 220); m('00000*2 00.00*2 00000'); m('.000.*2 .0i0.*2');
  b.section('La salida').floor(60, -1, 1, { up: 9 }); aguja(100, -8, 13, -70, 26); b.y -= 30; b.curve({ pitch: -2 }, 280);
  m('.....*8 00...*4 0....*2 00...*2 00.00*2 ...00*4 ...0c 00000*4');
  b.section('Herradura').curve({ yaw: -24, pitch: -3, roll: -12 }, 120);
  m('00000*3 0.000*3 0.0xx*2 ..0xx 0.xxx 0.0.. 0.000*2 c.000 ..0ff 0.0ff*2 00.00*2 00000*2', { delay: 0.6 }); { const e = b.s; b.s = 3080; caja(88, 0, 6); caja(245, 0, 7); b.s = e; }
  b.section('El cable').curve({ yaw: 0, pitch: 7, roll: 0 }, 140); m('.000.*2 .00.. .0c.. .00..*2 ..... ..... ..00.*5 ..... ..... 00000*2');
  // la rendija: mientras los dos gigantes se cierran, la pista pide solo un salto cada segundo y medio, y siempre se ve el siguiente
  b.section('El choque').curve({ pitch: -1, yaw: 3 }, 150); m('00000*4'); b.curve({ pitch: 6 }, 250); m('00000*3');
  m('.....*2 000..*6 .....*2 ..000*6 .....*2'); b.curve({ pitch: -3, yaw: -4 }, 240); m('00000*6');
  b.section('Metralla'); m('00000*2 00c00 00000 ..000*3 .....*2 000..'); b.curve({ yaw: -14 }, 200); m('000..*2 00...*2 00s00*2 00000*3'); b.curve({ pitch: 5, yaw: 6 }, 340);
  m('.....*2 .0000*4 .....*2 00...*4 .....*2 ..000*4 .....*2 .00..*4 .....*2 00000 ...00*2', { delay: 0.9 });
  b.section('Cuatrocientos').curve({ yaw: 0, pitch: 7 }, 180); m('00000 00.00*2 .....*2 .000.*2 .0i0.*2'); b.floor(60, -1, 1, { up: 10 }); aguja(130, -4, 10, -90, 34); b.y -= 62; b.curve({ pitch: -5 }, 380);
  m('.....*10 00...*6 000..*2 ..0..*3 ...00*3 .....*2 .00..*4 .....*2'); aguja(-75, 8.5, 15, -40, 16); aguja(24, -7, 8, -40, 16); b.section('Meta', true).curve({ pitch: 0 }, 120); m('..000*3 00000*5');
  for (const s of CTRL) b.control(s - b.s);
  // tres oleadas, en metros del mapa: en la herradura barren lo de fuera; en la metralla, media losa y una barrera, y luego el lado cómodo del pedazo al que se salta; después, silencio hasta el salto grande
  b.oleada(-b.s, [{ k: 'taladro', s: 3128, carril: 1 }, { k: 'taladro', s: 4680, carril: -2, len: 40 }, { k: 'barrera', s: 4798, libre: 2 }]);
  b.claros.push([1720, 2560], [3480, 4560], [5480, 6120]);
  const lv = b.build(); lv.sinGesta = true; return lv;
};
export default mapa;
