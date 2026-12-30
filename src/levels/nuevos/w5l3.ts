// Colada (w5l3): un volcán de metal fundido. Se cuenta así: «el metal sube detrás de ti y el bucle se funde mientras lo corres». Decorado, en src/decorado/w5l3.ts.
// La regla: lo bajo quema (se bota, no se rueda) y corre; lo alto es estrecho y no quema. El juguete: el caño, una canal en cuesta que acaba en labio y te escupe. Sale tres veces: 20, 50 y 60 m de caída.
//   m     nombre          dedos                                             se ve                                              ancho · altura
//   0     La falda        saltar a la repisa o botar por la brasa            río de metal, el humo del cráter delante           5 → 3+2 → 2+2 · a ras
//   440   El caño         peralte a la derecha, labio y elegir lado          primer canal vertiendo; el salto sobre el río      3+1 → 3 → 2|2 · baja 45 m
//   1160  El alto horno   la vuelta entera, subiendo por dentro              la garganta: el metal sube a tu lado               5 → 1+2 → 2|2 · sube
//   1660  La costra       chapas que ceden en diagonal                       el metal por los talones, la boca al cielo         3 · 150 m más arriba
//   2140  La boca         nada: respirar                                     todo lo que queda, a vista de pájaro               5 · lo más alto
//   2280  La sangría      cresta, bajada a 18°, oleada y el segundo labio    la cuchara se vuelca al pasar                      2 → 3+1 → 2 · baja 160 m
//   3170  El lago         no hay pista: las losas salen del metal al llegar  lago encendido de orilla a orilla                  3 → 2 → 1,5|2 · a ras
//   3830  El bucle        recta limpia y cambiar de lado cabeza abajo        la vuelta se funde y gotea por detrás              5 → 3 → 2|2 · 150 m de alto
//   4470  La escupida     el tercer labio y cuatro chapas en diagonal        altos hornos entre fuentes de metal                3 → 2 · baja 60 m
//   5430  Madre Escoria   el duelo en tres fases, río abajo; meta al pie del volcán hijo                                         3.780 m
import type { Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Metros que comparten el trazado y su decorado. Se rellenan al construir. */
export const COLADA = { horno: 0, hornoFin: 0, sangria: 0, lago: 0, lagoFin: 0, bucle: 0, bucleFin: 0, duelo: 0 };

function colada(): Level {
  const b = new Kit({ id: 'w5l3', world: 4, index: 2, name: 'Colada', hint: 'Lo bajo quema: bota, no ruedes. Lo alto es estrecho y a salvo.', g: 38, bpm: 133, m2: true });
  b.section('La falda').curve({ yaw: -9, pitch: -6 }, 40).curve({ pitch: 6 }, 380)
    .map([...f('00000', 6), '.....', ...f('bbb11', 3), ...f('00000', 2), '.....', '11.ib', '11.bb', '11.cb', '.....', ...f('00000', 2), ...f('..000', 2), '.0000']);
  // a la derecha y en peralte: empuja a la izquierda, donde hay sitio; el carril de dentro es corto y pide derrape
  b.section('El caño').curve({ yaw: 17, pitch: -14, roll: 12 }, 110)
    .map([...f('00000', 2), ...f('000.0', 3), '.....', ...f('00.00', 3), '000.c', '.....']).curve({ yaw: 0, pitch: 6, roll: 0 }, 140).map([...f('0000.', 2), ...f('.000.', 5)]);
  labio(b, 6, 26, 60, -4); b.map([...f('00.00', 6), '00.0c', '00.00', '.....', ...f('00000', 3)]);
  // la vuelta entera, a la izquierda y subiendo: empuja a la derecha, lejos del metal
  COLADA.horno = b.s; b.section('El alto horno').control(20).curve({ yaw: -36, pitch: 9, roll: -18 }, 140)
    .map([...f('00000', 5), '.....', ...f('0..00', 3), 'c..00', '.....', '00000', '00##0', '.....', ...f('bb.11', 2), 'bc.11', ...f('bb.11', 2), '.....', ...f('11.bb', 3), ...f('00000', 2)]);
  b.section('La costra').control(-10).map([...f('00000', 2), '.....', ...f('..xxx', 2), ...f('.xxx.', 2), ...f('xxx..', 2), '.....', ...f('000..', 2), '.xxx.', ...f('..xxx', 2), '.....', ...f('xxx.x', 2), 'xxx.c', '.....', ...f('00000', 4)], { delay: 1 });
  b.curve({ yaw: 0, pitch: 0, roll: 0 }, 140); COLADA.hornoFin = b.s; b.section('La boca', true).map(f('00000', 7));
  // la primera cresta es la amable: se gira antes de volar o se salta en lo alto
  COLADA.sangria = b.s; b.section('La sangría').control(-60).curve({ yaw: 0, pitch: -18 }, 110).map([...f('00...', 3), ...f('.....', 2), ...f('..000', 6), ...f('00000', 2)]);
  b.curve({ yaw: 9, roll: 8 }, 100).map([...f('000.0', 4), '000.c', '.....', '0000.', '00..0', '00000']).curve({ yaw: 0, pitch: 8, roll: 0 }, 150).map(['00000', '0000.', '.000.', ...f('..000', 3), ...f('..0i0', 2)]);
  labio(b, 9, 50, 90, -7, 0, 1); b.map([...f('00..0', 5), 'c0..0', '.....']);
  // la pista se acaba en la orilla: las losas suben del metal
  COLADA.lago = b.s + 80; b.section('El lago').control(70).curve({ pitch: -4 }, 60).curve({ pitch: 5 }, 420).map(f('00000', 6));
  const sube = (len: number, ...L: [number, number, ('normal' | 'impulso')?][]) => { b.s += 20; for (const [a, c, surf] of L) b.put(0, len, a, c, { surf, trigger: { type: 'arrive', dist: 430, dur: 1.1, from: [0, -15] } }); b.s += len; };
  sube(80, [-1, 1]); sube(60, [-2, -1]); b.cell(-20, -1.5); sube(60, [0, 2]); sube(60, [-2, -0.5], [1, 2, 'impulso']); sube(60, [-1, 0.5]); b.s += 20; b.map(f('00000', 5)); COLADA.lagoFin = b.s - 80;
  // recta limpia para que se vea entero; dentro, el lado bueno cambia y el metal se lo va comiendo por detrás
  b.section('El bucle', true).control(-20).curve({ yaw: 0, pitch: 0 }, 80).map(f('00000', 6)); const L = 520, l = b.keys[b.keys.length - 1]!; b.keys.push({ ...l, s: b.s });
  b.p0 += 360; b.keys.push({ s: b.s + L, yaw: 0, pitch: b.p0, roll: b.r0, drift: 46 }); COLADA.bucle = b.s; const n0 = b.blocks.length;
  b.section('Cabeza abajo').map([...f('00000', 2), ...f('000..', 3), 'c00..', '.....', ...f('00000', 2), ...f('..000', 3), '..00c', '00000', ...f('00.00', 3), '.....', ...f('00000', 3), '000##', '0i0i0', ...f('00000', 2)]); COLADA.bucleFin = COLADA.bucle + L; for (const q of b.blocks.slice(n0)) q.propio = true;
  b.section('La escupida').curve({ pitch: 7 }, 120).map([...f('00000', 2), '0000.', ...f('.000.', 3)]); labio(b, 9, 60, 100, -8); b.map([...f('00.00', 5), '00.c0', ...f('00.00', 2), ...f('00000', 3)]).control(-10);
  b.map([...f('00000', 2), '.....', ...f('xxx..', 3), '.....', ...f('..xxx', 3), '.....', ...f('xx...', 3), '.....', ...f('...xx', 2), '..xxx', '.....', ...f('00000', 4)], { delay: 1.1 });
  // el duelo, río abajo. Fase 1: aquí abre él con el pisotón (onda que se salta), luego la barra alta, que se pasa rodando por losas que salen del metal, y acaba con la lluvia
  b.curve({ pitch: 0 }, 120); COLADA.duelo = b.s; b.section('Madre Escoria').duelo({ jefe: 4 }).nucleo(170, 0)
    .gesto(400, { k: 'pisoton' }).nucleo(420, 0, { tras: true })
    .gesto(760, { k: 'zarpazo', alta: true }).nucleo(800, 1)
    .gesto(1130, { k: 'lluvia', carriles: [0, -1, -2], paso: 32 }).nucleo(1060, 0);
  b.curve({ pitch: -7 }, 160).m('00000*8').curve({ pitch: 6 }, 260).m('.000.*5 000bb*4 00000*4 ccccc').curve({ pitch: 0, yaw: 9, roll: 14 }, 180).m('.aa..*3 .aaa.*2 ..aa.*3 .0000 b0000*3 00000*5 000b.*4 .0000*3').curve({ yaw: 0, roll: 0 }, 160).m('bxxx0*2 00000*13');
  // Fase 2: el metal sube hasta el borde de la pista (decorado). La cuchara cuelga sobre la línea difícil: primero por arriba, luego por la viga
  b.section('La cuchara').fase().tira(400, 1.5, { piso: 2 }).gesto(540, { k: 'zarpazo' }).nucleo(542, -1, { h: 3.6 })
    .gesto(850, { k: 'pisoton' }).tira(1060, -2).nucleo(1200, 1);
  b.curve({ pitch: -6 }, 140).m('00000*7 ccccc').curve({ pitch: 5 }, 240).m('00011*5 000.. 00022*8 00000*2').m('00000*7 .000.*4').curve({ pitch: 0, yaw: -9, roll: -14 }, 180).m('00000*8 ccccc 0000.*4').curve({ yaw: 0, roll: 0 }, 160).m('..00. 0.xx.*3 0.00. 00000*2 000.0*3 00000*4 ..... 0.000*3 00000*5');
  b.section('La escoria cae').fase().m('00000*2 ccccc 00000').remate();
  b.oleada(COLADA.sangria - b.s, [{ k: 'taladro', s: 281, carril: 0 }, { k: 'embestida', s: 405, lado: 1 }]);
  b.section('Meta', true).m('00000*12 ccccc 00000*7');
  return Object.assign(b.build(), { sinGesta: true });
}
/** El caño: el labio sube `up` metros en 60, la pista cae `baja` y sigue `hueco` metros más allá. */
function labio(b: Kit, up: number, baja: number, hueco: number, pitch: number, a = -1, c = 1) { b.floor(60, a, c, { up }); b.y -= baja; b.curve({ pitch }, 180).gap(hueco); }
const mapa: (() => Level) | null = colada;
export default mapa;
