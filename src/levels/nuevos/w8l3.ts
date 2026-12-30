// Riada (w8l3): la presa ya ha reventado y se corre sobre lo que arrastra el agua. Todo flota: cabecea, se hunde al caer encima y devuelve el golpe a quien rebota a compás. Guion, en tools/ref/plan/TRAZADOS.md.
import type { Block, Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';

/** Metros en que empieza cada cosa que el decorado tiene que saber: `src/decorado/w8l3.ts`. */
export const RIADA = { torre: 0, largo: 180, sube: 24, remolino: 0, duelo: 0, cierra: 0, tajos: [] as number[], puentes: [] as number[] };

/** Lo que se toca flota junto: cada isla suelta es un trasto con su propio vaivén. Las grandes, lentas y poco; las pequeñas, más. */
function flota(T: Block[], amp = 0.55) {
  const L = T.filter((b) => !b.trigger);
  const g = L.map((_, i) => i), raiz = (i: number): number => (g[i] === i ? i : (g[i] = raiz(g[i]!)));
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const a = L[i]!, b = L[j]!; if (a.s0 <= b.s1 + 1 && b.s0 <= a.s1 + 1 && a.x0 < b.x1 + 1.6 && b.x0 < a.x1 + 1.6) g[raiz(i)] = raiz(j); }
  const m2 = new Map<number, number>(); L.forEach((b, i) => m2.set(raiz(i), (m2.get(raiz(i)) ?? 0) + (b.s1 - b.s0) * (b.x1 - b.x0)));
  L.forEach((b, i) => { const r = raiz(i), A = m2.get(r)!, s = L[r]!.s0 * 0.0137 + L[r]!.x0 * 0.041; b.flota = true; b.motion = { axis: 'y', amp: A > 1600 ? amp * 0.6 : amp, beats: A > 1600 ? 8 : 6, phase: s - Math.floor(s), shape: 'sine' }; });
}

export default function w8l3(): Level {
  const b = new Kit({ id: 'w8l3', world: 7, index: 2, name: 'Riada', hint: 'Todo flota: se hunde al caer y, si rebotas a compás, te devuelve el golpe.', g: 38, bpm: 120, m2: true });
  /** Rejilla de cosas que flotan. */ const F = (r: string, amp?: number) => { const n = b.blocks.length; b.m(r); flota(b.blocks.slice(n), amp); return b; };

  // a salvo: barcazas anchas como plazas que cabecean, cada una un poco más corta
  b.section('Barcazas').curve({ yaw: 3, pitch: -13 }, 80).curve({ pitch: -1 }, 300).m('00000*4').aviso('rebote', 40);
  F('00000*3 .....*2', 0.4); b.y -= 0.8; F('000..*4 .....*2', 0.4); b.y -= 0.8; F('..000*4', 0.4);
  // tejados: islas de dos carriles, peralte y, al fondo, el viaducto del tren
  RIADA.puentes = [b.s + 250]; b.section('Tejados').curve({ yaw: -8, pitch: -17, roll: 20 }, 110).curve({ yaw: 0, pitch: -3, roll: 0 }, 260);
  F('.....*2 000..*4 .....*2 .00..*3 .....*2 ..000*3', 0.7);
  // el campanario tumbado: una viga de un carril, y de ella a los tejados altos
  RIADA.puentes.push(b.s + 330); b.section('El campanario').curve({ yaw: 6, pitch: -13, roll: -14 }, 90).curve({ yaw: 0, pitch: -2, roll: 0 }, 380);
  F('.....*2 ..0..*6 .....*2 ..000*3 .....*2 .00.2*3 .00.k .....*2', 0.7); b.m('00000*5').control(-95);
  // el remolino: la curva y la corriente empujan a la izquierda, hacia el ojo; las islas dan la vuelta con él
  b.section('El remolino').curve({ yaw: 9, pitch: -15 }, 110).curve({ pitch: -5, roll: 22 }, 180).curve({ pitch: -4, roll: 22 }, 260).curve({ yaw: 4, roll: 0 }, 150); RIADA.remolino = b.s + 400; b.wind(60, 560, -3.5);
  b.m('..000*3'); F('.....*2 00000*4'); b.gap(30);
  for (const [k, x, fase] of [[0, 1, 0], [1, 0, 0.5], [2, 1, 0.12]] as const) { const q = b.put(0, 95, x - 1, x + 0, { w: 16 }); q.motion = { axis: 'x', amp: 3.5, beats: 8, phase: fase, shape: 'sine' }; if (k) b.cell(40, x - 0.5); b.s += 120; b.y -= 1; }
  F('.0000*4'); b.m('00000*6').control(-85);
  // el puente del tren, con la primera oleada: los vagones flotan, el tablero se hunde detrás de la nave. Del vagón que se cruza por dentro se sale con la torre empezando a caer
  RIADA.puentes.push(b.s + 330); b.section('El puente').curve({ yaw: -7, pitch: -17, roll: 16 }, 130).curve({ yaw: -3, pitch: -3, roll: 0 }, 330).oleada(-30, [{ k: 'taladro', s: 0, carril: 0 }, { k: 'embestida', s: 130, lado: 1 }]).m('00000*8');
  F('.....*2 00...*4 .....*2 00.00*3', 0.6); b.m('.000.*4 ..0..').control(-20); b.tunnel(80, 0); b.m('..x..*2 .xxx.*3 .xxxx*3 00000*4');
  // la torre: cae atravesada, la riada la dobla y se sube por su celosía
  b.section('La torre').curve({ yaw: 0, pitch: -14 }, 110).curve({ pitch: -3 }, 420); b.m('00000*7 .000.*3'); RIADA.torre = b.s;
  // cuatro tramos de celosía que caen a la vez que la torre; les falta media anchura por turnos: hay que ir cambiando de lado
  for (let i = 0; i < 4; i++) { const q = b.put(i * 45, 45, -1, 1, { y: b.y + (i * RIADA.sube) / 4, up: RIADA.sube / 4, trigger: { type: 'arrive', dist: 340 + i * 45, dur: 1.5, from: [-(24 + i * 30), -14 - i * 2] } }); q.x0 = i === 1 || i === 3 ? 0 : -9; q.x1 = i === 2 ? 2 : 9; }
  b.cell(150, 0, RIADA.sube * 0.83 + 1); b.s += RIADA.largo; b.gap(100, -6);
  F('00...*8 .....*2', 0.6); b.m('...xx*3'); F('.....*2 0.00.*3', 0.6); b.oleada(35, [{ k: 'taladro', s: 0, carril: 0 }]).m('00000*6');

  // el duelo con La Viuda, en su pueblo. Fase 1: el regalo y tres esquivas que acaban en núcleo; la guillotina parte la calzada en dos
  const tajo = (r: string) => { RIADA.tajos.push(b.s); b.m(r); }; RIADA.tajos = []; RIADA.duelo = b.s;
  b.section('La Viuda').duelo({ jefe: 7 }).nucleo(170, 0)
    .gesto(380, { k: 'zarpazo' }).nucleo(382, 0, { h: 3.6 })
    .gesto(760, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(690, 0)
    .gesto(1150, { k: 'pisoton' }).nucleo(1170, 0, { tras: true });
  // baja por un barranco: cada curva, hacia un lado y con su peralte, y cada cuesta se allana antes de lo que hay que saltar, que así se ve venir
  b.curve({ pitch: -14, yaw: -10, roll: 12 }, 160).m('00000*8').curve({ pitch: -7 }, 160).m('.000.*5 0000.*4').curve({ pitch: -3, yaw: 0, roll: 0 }, 160).m('00000*7 ccccc'); tajo('00.00*4'); b.m('00000 .....*2 .0000*2').curve({ pitch: -12, yaw: 12, roll: -13 }, 180).m('00000*8 0000.*4').curve({ pitch: -3, yaw: 0, roll: 0 }, 180).m('.0000*3 0xxx0*4 00000*5 xx000*3 00000*3');
  // fase 2: dos compuertas que se le echan encima, la primera desde los tejados altos de la izquierda y la segunda desde el borde derecho; la corriente se lleva las losas de un lado
  b.section('La compuerta').fase().tira(400, -1.5, { piso: 2 }).gesto(500, { k: 'lluvia', carriles: [0, 1], paso: 50 }).nucleo(600, 2)
    .gesto(830, { k: 'zarpazo', alta: true }).tira(1060, 2).nucleo(1120, -1);
  b.curve({ pitch: -15, yaw: 13, roll: -12 }, 160).m('00000*7 ccccc').curve({ pitch: -4 }, 180).m('11.00*6 .....*2 22.00*5').curve({ pitch: -12, yaw: -13, roll: 13 }, 180).m('22000*2 00000*8'); tajo('00.00*4'); b.curve({ pitch: -3 }, 180).m('00000*8 ccccc .....*2').curve({ pitch: -9, yaw: 0, roll: 0 }, 180).m('00000*2 .00.0 .xx.0*3 .00.0*6').m('00000*2 .....*2').curve({ pitch: 0 }, 120).m('000xx*3 00000*6');
  // fase 3: se corre por encima de ella
  b.section('Por su lomo').fase().m('00000*2 ccccc 00000').remate();
  // la compuerta cierra y el agua se queda atrás
  b.section('Meta', true).curve({ pitch: -5 }, 200); RIADA.cierra = b.s + 150; b.m('00000*12 ccccc 00000*10');
  return b.build();
}
