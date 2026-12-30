// Deriva (w4l1, ?nivel=9). Se cuenta así: «saltas de asteroide en asteroide sobre un planeta con anillos, y en el aire decides en cuál caes».
// Una sola idea: poca gravedad, vuelos de dos a cuatro segundos, y en el aire mandan la flecha, el freno (cae cerca) y el gas (cae lejos). El juguete es la lanzadera: una cuesta corta que te tira al vacío, con blancos pintados abajo. Sale tres veces, cada vez más grande.
// Secciones (metro · nombre · dedos · qué se ve · ancho y altura):
//    0 Embarcadero      saltar y elegir lado · el planeta de los anillos entero, delante · cinco carriles, valle suave
//  500 Los blancos      primera lanzadera: cerca a la izquierda, lejos a la derecha; en medio, la red que solo frena · vuelo de 2 s y 14 m de caída
// 1000 Escombrera       curva peraltada entre rocas: ancho por fuera, un carril con huecos por dentro; al salir, las losas ceden detrás · cinco carriles rotos
// 1740 El cráter        cresta y picado por la boca de un asteroide hueco: islas a los lados del pozo · dos carriles, 25° de cuesta y techo de roca
// 2480 La salida        segunda lanzadera, sin red: el asteroide te escupe por el otro lado · 3 s de vuelo y 40 m de caída
// 3080 Herradura        curva cerrada con el anillo encima: por fuera se cae a trozos, por dentro se derrapa
// 3500 El cable         una viga de amarre de un carril que sube: silencio; a los lados, los dos gigantes se acercan
// 3840 El choque        se estampan delante, saltan los pedazos y encajan bajo la nave: lo que era paisaje es la pista · de cinco carriles a dos, entre dos paredes de roca
// 4460 Metralla         diagonales sobre pedazos que se hunden, el camino cambia de lado cada segundo
// 5420 Cuatrocientos    silencio, y la lanzadera grande: tres blancos a tres distancias
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
const R = 20, f = (q: string) => q.trim().split(/\s+/).flatMap((e) => { const [r, n] = e.split('*'); return Array<string>(+(n ?? 1)).fill(r!); });

const CTRL = [1040, 1690, 2345, 3090, 3890, 4450, 4835, 5460, 6260];
const mapa: (() => Level) | null = () => {
  const b = new Kit({ world: 3, g: 24, bpm: 93, m2: true, id: 'w4l1', index: 9, name: 'Deriva', hint: 'En el aire mandas tú: frena para caer cerca, acelera para caer lejos.' });
  const m = (q: string, o = {}) => b.map(f(q), { row: R, ...o }), caja = (ds: number, x: number, w: number, len = 9, h = 5) => { const q = b.put(ds, len, 0, 0, { y: b.y + h, th: h + 1, role: 'rock' }); q.x0 = x - w / 2; q.x1 = x + w / 2; };
  b.section('Embarcadero').curve({ yaw: 4, pitch: -6 }, 60).curve({ pitch: 5 }, 400);
  m('00000*7 .....*3 00000*4 .....*2 00...*3 00.00*2 00.0c 00000*3');
  b.section('Los blancos').curve({ yaw: 0, pitch: 0 }, 100); m('00000*2 .0000*2'); b.floor(60, -1, 1, { up: 8 }); b.y -= 22;
  m('.....*4 00f..*5 00f00*3 0.f00*2 ..f0c 00000*3');
  b.section('Escombrera').curve({ yaw: 15, pitch: -9, roll: 13 }, 80).curve({ pitch: 2 }, 300);
  { const s0 = b.s; m('00000*6 000.0*3 000.. 000.0*2 000.c 000.. 000.0*3 00000*2'); const e = b.s; b.s = s0; caja(190, -12, 6); caja(265, -3, 6); caja(330, -12, 8); b.s = e; }
  b.curve({ yaw: -6, pitch: 4, roll: -5 }, 180); m('..... ..... xxxxx*3 ..... ..... ..xxx*4 ..... ..... 00000*5', { delay: 0.5 });
  b.section('El cráter').curve({ yaw: 0, pitch: -24, roll: 0 }, 120); m('000..*1 00...*4 .....*2 ..000*3 ...00*3 00.00 00.0c');
  m('..... ..... 00...*4 ..... ..... ...00*3'); b.curve({ pitch: 12 }, 220); m('..... ..... 00000*5 .000.*2 .0i0.*2');
  b.section('La salida').floor(60, -1, 1, { up: 9 }); b.y -= 30; b.curve({ pitch: -2 }, 280);
  m('.....*8 00...*8 00.00*2 ...00*4 ...0c 00000*4');
  b.section('Herradura').curve({ yaw: -24, pitch: -3, roll: -12 }, 120);
  m('00000*3 0.000*3 0.0xx*2 ..0xx 0.xxx 0.0.. 0.000*2 c.000 ..0ff 0.0ff*2 0.000*2 00000*2', { delay: 0.6 });
  b.section('El cable').curve({ yaw: 0, pitch: 7, roll: 0 }, 140); m('.000.*2 .00..*4 ..... ..... ..00.*5 ..... ..... 00000*2');
  b.section('El choque').curve({ pitch: -6, yaw: 3 }, 80); m('00000*4'); b.curve({ pitch: 6 }, 380); m('00000*3');
  m('..... ..... 0aa00*4 ..... ..... aa...*4 ..... ..... ...aa*4 ..... ..... 00000*4', { dist: 330 });
  b.section('Metralla').curve({ pitch: -15, yaw: -4 }, 120); m('...00*3 .....*2 000..*1'); b.curve({ yaw: -14 }, 200); m('00...*5 00.00*2 00s00*3 00000*3'); b.curve({ pitch: 5, yaw: 6 }, 340);
  m('..... ..... ..00.*3 ..... ..... ..... 00...*3 ..... ..... ..... ..000*4 ..... ..... ..... .00..*3 ..... ..... 00000*3');
  b.section('Cuatrocientos').curve({ yaw: 0, pitch: 7 }, 180); m('00000*5 .000.*2 .0i0.*2'); b.floor(60, -1, 1, { up: 10 }); b.y -= 62; b.curve({ pitch: -5 }, 380);
  m('.....*10 00...*6 000..*2 ..0..*3 ...00*5 0..00*3 00000*2'); b.section('Meta', true).curve({ pitch: 0 }, 120); m('00000*9');
  for (const s of CTRL) b.control(s - b.s);
  // tres oleadas, en metros del mapa: en la herradura barren lo de fuera; en la metralla, media losa y una barrera, y luego el lado cómodo del pedazo al que se salta; después, silencio hasta el salto grande
  b.oleada(-b.s, [{ k: 'taladro', s: 3128, carril: 1 }, { k: 'embestida', s: 3302, lado: 1 }, { k: 'taladro', s: 4680, carril: -2, len: 40 }, { k: 'barrera', s: 4798, libre: 2 }, { k: 'taladro', s: 5140, carril: 0, len: 40 }]);
  b.claros.push([1720, 2560], [3480, 4440], [5480, 6120]);
  const lv = b.build(); lv.sinGesta = true; return lv;
};
export default mapa;
