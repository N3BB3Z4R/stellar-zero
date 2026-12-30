// Colada (w5l3): un volcán de metal fundido. Se cuenta así: «el metal sube detrás de ti y el bucle se funde mientras lo corres». Decorado, en src/decorado/w5l3.ts.
// La regla: lo bajo quema (se bota, no se rueda) y corre; lo alto es estrecho y no quema. El juguete: el caño, una canal en cuesta que acaba en labio y te escupe. Sale tres veces: 7, 50 y 60 m de caída.
//   m     nombre          dedos                                             se ve                                              ancho · altura
//   0     La falda        botar por la brasa o ir por lo estrecho            río de metal, el humo del cráter delante           5 → 3|2 → 2+2 · a ras
//   440   El caño         dos cortinas en cuesta, el hueco del fondo, labio y elegir el lado que no revienta     3+1 → 3 → 2|2 · baja 45 m
//   1200  El alto horno   la vuelta entera, subiendo por dentro              la garganta: el metal sube a tu lado               5 → 2|2 · sube
//   1700  La costra       chapas que ceden en diagonal                       el metal por los talones, la boca al cielo         3 · 150 m más arriba
//   2180  La boca         nada: respirar                                     todo lo que queda, a vista de pájaro               5 · lo más alto
//   2320  La sangría      cresta y bajada a 18°                              el cráter revienta detrás y la ladera se abre en grietas
//   2760  La ola          un salto y al centro, con la lava cerrada encima; se sale por el segundo labio, sobre el lago         baja 160 m
//   3310  El lago         losas que salen del metal, losas que flotan en él y una isla con géiseres                              3 → 5 · a ras
//   4130  El bucle        recta limpia y cambiar de lado cabeza abajo        la vuelta se funde y gotea por detrás              5 → 3 → 2|2 · 150 m de alto
//   4750  La escupida     el tercer labio, chapas en diagonal, el chorro de la cuchara que barre y la lengua                    3 → 5 · baja 60 m
//   5770  Madre Escoria   el duelo en tres fases, río abajo; meta al pie del volcán hijo                                         3.780 m
import type { Level, Motion } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Metros que comparten el trazado y su decorado. Se rellenan al construir. */
export const COLADA = { horno: 0, hornoFin: 0, sangria: 0, lago: 0, lagoFin: 0, bucle: 0, bucleFin: 0, duelo: 0, /** la ola te alcanza y te suelta */ ola: 0, olaFin: 0, cuchara: 0 };

function colada(): Level {
  const b = new Kit({ id: 'w5l3', world: 4, index: 2, name: 'Colada', hint: 'Lo bajo quema: bota, no ruedes. Lo alto es estrecho y a salvo.', g: 38, bpm: 133, m2: true });
  b.section('La falda').curve({ yaw: -9, pitch: -6 }, 40).curve({ pitch: 6 }, 380)
    .map([...f('00000', 6), '.....', ...f('bbb00', 3), ...f('00000', 6), '00..0', '00.c0', ...f('00000', 4)]); geiser(b, -52, -2, -1, 0); geiser(b, -52, 1, 2, 0.5);
  // cuesta abajo no se ven los huecos: aquí corta lo que se ve de lejos, dos cortinas que caen del canal. El hueco, ya en el fondo
  b.section('El caño').curve({ yaw: 17, pitch: -14, roll: 12 }, 110).map(f('00000', 11)); cortina(b, -110, -2, 0); cortina(b, -5, 0, 2);
  b.curve({ yaw: 0, pitch: 6, roll: 0 }, 140).map([...f('0000.', 3), '.....', ...f('.000.', 3)]);
  b.floor(60, -1, 1, { up: 5 }); b.curve({ pitch: -4 }, 180); b.s += 50; b.y -= 7; b.map([...f('00.00', 9), '00.0c', '.....', ...f('00000', 3)]); geiser(b, -120, -2, -1, 0.25); geiser(b, -120, 1, 2, 0.75);
  // la vuelta entera, a la izquierda y subiendo: empuja a la derecha, lejos del metal
  COLADA.horno = b.s; b.section('El alto horno').control(20).curve({ yaw: -36, pitch: 9, roll: -18 }, 140)
    .map([...f('00000', 5), '.....', ...f('00.00', 3), 'c0.00', '.....', '00000', '00##0', ...f('00000', 2), '.....', ...f('bb.00', 3), 'bc.00', '.....', ...f('00000', 4)]);
  b.section('La costra').control(-10).map([...f('00000', 2), '.....', ...f('..xxx', 2), ...f('.xxx.', 2), ...f('xxx..', 2), '.....', ...f('000..', 2), '.000.', ...f('..000', 2), '.....', ...f('000.0', 2), '000.c', '.....', ...f('00000', 4)], { delay: 1 });
  b.curve({ yaw: 0, pitch: 0, roll: 0 }, 140); COLADA.hornoFin = b.s; b.control(-60).section('La boca', true).map(f('00000', 7));
  // la primera cresta es la amable: se gira antes de volar o se salta en lo alto. Sin control hasta el lago: la ola viene detrás
  COLADA.sangria = b.s; b.section('La sangría').curve({ yaw: 0, pitch: -18 }, 110).map([...f('00...', 3), ...f('.....', 2), ...f('..000', 6), ...f('00000', 2)]); geiser(b, -50, 0, 1, 0.25);
  b.curve({ yaw: 9, roll: 8 }, 100).map([...f('0000.', 4), '0000c', '.....', '0000.', '00..0', '00000']).curve({ yaw: 0, pitch: 8, roll: 0 }, 150);
  // dentro de la ola: un salto y meterse al centro. El labio de la pista es el de la ola
  b.section('La ola'); COLADA.ola = b.s + 40; b.map([...f('00000', 5), '.....', ...f('00000', 3), ...f('0000.', 2), ...f('.000.', 2)]); labio(b, 9, 50, 90, -7, 0, 1); COLADA.olaFin = b.s - 90; b.section('La orilla', true).map(f('00000', 7));
  // la pista se acaba en la orilla: dos losas suben del metal, dos flotan en él y la isla respira fuego
  COLADA.lago = b.s + 80; b.section('El lago').control(70).curve({ pitch: -4 }, 60).curve({ pitch: 5 }, 420).map([...f('00000', 2), '.....', ...f('..000', 3)]);
  const losa = (len: number, a: number, c: number, o: Parameters<Kit['put']>[4] = {}) => { b.s += 20; b.put(0, len, a, c, o); b.s += len; }, sube: Parameters<Kit['put']>[4] = { trigger: { type: 'arrive', dist: 640, dur: 1.1, from: [0, -15] }, th: 2.6 }, flota = (phase: number) => ({ motion: { axis: 'y', amp: 1.3, beats: 8, phase, shape: 'sine' } }) as const;
  losa(80, -1, 1, sube); losa(70, -2, 0); b.cell(-20, -1.5); losa(80, 0, 2, flota(0)); losa(80, -2, 0, flota(0.5)); losa(100, -2, 2); geiser(b, -40, -2, 0, 0.5); geiser(b, -40, 1, 2, 0); losa(60, -2, -0.5); b.put(-60, 60, 1, 2, { surf: 'impulso' }); b.map([...f('00000', 3), '.....', ...f('.0...', 2)]); COLADA.lagoFin = b.s - 80;
  // recta limpia para que se vea entero; dentro, el lado bueno cambia y el metal se lo va comiendo por detrás
  b.section('El bucle', true).control(-20).curve({ yaw: 0, pitch: 0 }, 80).map(f('00000', 6)); const L = 520, l = b.keys[b.keys.length - 1]!; b.keys.push({ ...l, s: b.s });
  b.p0 += 360; b.keys.push({ s: b.s + L, yaw: 0, pitch: b.p0, roll: b.r0, drift: 46 }); COLADA.bucle = b.s; const n0 = b.blocks.length;
  b.section('Cabeza abajo').map([...f('00000', 2), ...f('000..', 3), 'c00..', '.....', ...f('00000', 2), ...f('..000', 3), '..00c', '00000', ...f('00.00', 3), ...f('00000', 4), '00000', '0i0i0', ...f('00000', 2)]); COLADA.bucleFin = COLADA.bucle + L; for (const q of b.blocks.slice(n0)) q.propio = true;
  b.section('La escupida').curve({ pitch: 7 }, 120).map([...f('00000', 2), '0000.', ...f('.000.', 3)]); labio(b, 9, 60, 100, -8); b.map([...f('00.00', 8), '00.c0', ...f('00000', 2)]); geiser(b, -90, -2, -1, 0.75); geiser(b, -90, 1, 2, 0.25); b.control(-10);
  // la cuchara barre la pista de lado a lado con el chorro: se pasa por donde acaba de irse, y detrás viene una lengua que se salta
  b.map([...f('00000', 2), '.....', ...f('0..00', 3), '.....', ...f('.0...', 3), '.....', ...f('00000', 15)]); barre(b, -150); COLADA.cuchara = b.s - 150; lengua(b, -14);
  // el duelo, río abajo. Fase 1: aquí abre él con el pisotón (onda que se salta), luego la barra alta, que se pasa rodando por losas en zigzag sobre el metal, y acaba con la lluvia
  b.curve({ pitch: 0 }, 120); COLADA.duelo = b.s; b.section('Madre Escoria').duelo({ jefe: 4 }).nucleo(170, 0)
    .gesto(400, { k: 'pisoton' }).nucleo(420, 0, { tras: true })
    .gesto(760, { k: 'zarpazo', alta: true }).nucleo(800, 1)
    .gesto(1130, { k: 'lluvia', carriles: [0, -1, -2], paso: 32 }).nucleo(1060, 0);
  b.curve({ pitch: -7 }, 160).m('00000*8').curve({ pitch: 6 }, 260).m('.000.*5 0000.*4 00000*4 ccccc').curve({ pitch: 0, yaw: 9, roll: 14 }, 180).m('.00..*3 .000.*2 ..00.*3 .0000*2 ..... .0...*2 00000*4 000..*4 ..000*3').curve({ yaw: 0, roll: 0 }, 160).m('.xxx0*2 00000 ..... .000.*3 00000*8');
  // Fase 2: el metal sube hasta el borde de la pista (decorado). La cuchara cuelga sobre la línea difícil: primero por arriba, luego por la viga
  b.section('La cuchara').fase().tira(400, 1.5, { piso: 2 }).gesto(540, { k: 'zarpazo' }).nucleo(542, -1, { h: 3.6 })
    .gesto(850, { k: 'pisoton' }).tira(1060, -2).nucleo(1200, 1);
  b.curve({ pitch: -6 }, 140).m('00000*4 ..... .000.*2 ccccc').curve({ pitch: 5 }, 240).m('00011*5 000.. 00022*8 00000*2').m('00000*7 .000.*4').curve({ pitch: 0, yaw: -9, roll: -14 }, 180).m('00000*2 ..... .0...*3 00000*2 ccccc 0000.*4').curve({ yaw: 0, roll: 0 }, 160).m('..00. 0.00.*4 00000*2 000..*2 ..... ..00.*4 ..... 00...*1 .0...*2 00000 ..... ...0.*2 00000');
  b.section('La escoria cae').fase().m('00000*2 ccccc 00000').remate();
  b.oleada(COLADA.sangria - b.s, [{ k: 'taladro', s: 281, carril: 0 }, { k: 'embestida', s: 925, lado: 1 }]);
  b.section('Meta', true).m('00000*12 ccccc 00000*7');
  for (const q of b.blocks) if (q.trigger?.type === 'arrive') q.th = 2.6; // canto grueso: se ven salir desde lejos
  return Object.assign(b.build(), { sinGesta: true });
}
/** El caño: el labio sube `up` metros en 60, la pista cae `baja` y sigue `hueco` metros más allá. */
function labio(b: Kit, up: number, baja: number, hueco: number, pitch: number, a = -1, c = 1) { b.floor(60, a, c, { up }); b.curve({ pitch }, 180).gap(hueco, -baja); }
// Lo que hace la lava con la pista. Son muros para la simulación y los dibuja el decorado, que los reconoce por cómo se mueven.
const lava = (b: Kit, ds: number, len: number, a: number, c: number, y: number, h: number, motion?: Motion) => { b.put(ds, len, a, c, { y: b.y + y, th: h, role: 'wall', motion }).propio = true; };
/** Géiser: revienta a compás por la rejilla de esos carriles, aguanta medio segundo y se hunde. */
const geiser = (b: Kit, ds: number, a: number, c: number, phase: number) => lava(b, ds, 8, a, c, -1, 9, { axis: 'y', amp: -9.5, beats: 8, phase, shape: 'press' });
/** Cortina: cae siempre, desde un canal que pasa por encima, y cierra esos carriles. */
const cortina = (b: Kit, ds: number, a: number, c: number) => lava(b, ds, 5, a, c, 16, 16);
/** Lengua: cruza la pista de lado a lado, a casi dos metros del suelo, para verla de lejos. Se salta. */
const lengua = (b: Kit, ds: number) => lava(b, ds, 5, -2, 2, 1.9, 1.9);
/** El chorro de la cuchara, dos carriles de ancho, que va de lado a lado. */
const barre = (b: Kit, ds: number) => lava(b, ds, 5, -0.5, 0.5, 16, 16, { axis: 'x', amp: 9, beats: 16, phase: 0, shape: 'sine' });
const mapa: (() => Level) | null = colada;
export default mapa;
