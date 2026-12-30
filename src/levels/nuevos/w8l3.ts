// Riada (w8l3): la presa ya ha reventado y se corre sobre lo que arrastra el agua. Todo flota: cabecea, se hunde al caer encima y devuelve el golpe a quien rebota a compás. Guion, en tools/ref/plan/TRAZADOS.md.
import type { Block, Level } from '../../sim/types.ts';
import { Kit } from '../kit.ts';

/** Metros en que empieza cada cosa que el decorado tiene que saber: `src/decorado/w8l3.ts`. `golpe`, donde la riada se cierra encima; `presa`, la compuerta. */
export const RIADA = { torre: 0, largo: 180, sube: 6, /** a cuántos metros empieza a caer */ cae: 500, remolino: 0, duelo: 0, golpe: 0, presa: 0, cierra: 0, tajos: [] as number[], puentes: [] as number[] };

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

  /** Una isla que flota: hueco, largo y de qué carril a qué carril. El hueco normal, 28 m, se salta hasta a 45 m/s. */
  const isla = (hueco: number, len: number, a0: number, a1: number, o: { w?: number; dy?: number; amp?: number; /** la casa sigue en pie: no flota */ firme?: boolean } = {}) => { const n = b.blocks.length; b.s += hueco; b.y += o.dy ?? 0; b.floor(len, a0, a1, o.w ? { w: o.w } : {}); if (!o.firme) flota(b.blocks.slice(n), o.amp ?? 0.3); return b; };

  // a salvo: barcazas anchas como plazas que cabecean; cada valle enseña lo que viene en la cara de enfrente
  b.section('Barcazas').curve({ yaw: 3, pitch: -7 }, 90).curve({ pitch: 0 }, 400).m('00000*5').aviso('rebote', 40);
  isla(28, 110, -2, 0); isla(28, 120, 1, 2);
  // tejados: islas de dos carriles, con peralte; la última está un piso más arriba y hay que subirse a ella
  RIADA.puentes = [b.s + 250]; b.section('Tejados').curve({ yaw: -8, pitch: 0.3, roll: 14 }, 150).curve({ yaw: 0, pitch: 0.3, roll: 0 }, 120);
  isla(28, 120, -1, 0, { firme: true }); isla(28, 110, 1, 2, { dy: 1.5 });
  // el campanario tumbado: una viga de un carril, y de ella a la plaza
  RIADA.puentes.push(b.s + 330); b.section('El campanario').curve({ yaw: 6, pitch: 0.4, roll: -9 }, 160).curve({ yaw: 0, pitch: 0.4, roll: 0 }, 240);
  isla(28, 120, 0, 0, { w: 9, dy: -0.6 }); isla(28, 100, 1, 2, { dy: 0.6 }); b.s += 28; b.m('000..*5').control(-85);
  // el remolino: la curva y la corriente empujan a la izquierda, hacia el ojo; las islas dan la vuelta con él
  b.section('El remolino').curve({ yaw: 9, pitch: -1, roll: 8 }, 150).curve({ pitch: -1, roll: 18 }, 160).curve({ pitch: 1, roll: 18 }, 240).curve({ yaw: 4, roll: 0 }, 130); RIADA.remolino = b.s + 330; b.wind(40, 500, -3.5);
  for (const [k, x, fase] of [[0, 2, 0], [1, 0, 0.5], [2, 2, 0.12]] as const) { b.s += 27; const q = b.put(0, 118, x - 1, x, { w: 15 }); q.motion = { axis: 'x', amp: 2.6, beats: 10, phase: fase, shape: 'sine' }; if (k) b.cell(50, x - 0.5); b.s += 118; }
  b.s += 28; b.m('.0000*3 00000*2').control(-85);
  // el puente del tren: los vagones flotan y el tablero se hunde detrás de la nave
  RIADA.puentes.push(b.s + 330); b.section('El puente').curve({ yaw: -4, pitch: -0.4, roll: 7 }, 170).curve({ yaw: -3, pitch: 0, roll: 0 }, 280).m('00000*5');
  isla(28, 120, -2, -1); isla(28, 120, 0, 1, { dy: 0.7 }); b.s += 28; b.m('.xx..*3 ...00*3').control(-60);
  // la torre: cae atravesada delante de ti, la riada la dobla y se sube por su celosía
  b.section('La torre').curve({ yaw: 0, pitch: 0 }, 170).curve({ pitch: 1 }, 170).curve({ pitch: 8 }, 200).curve({ pitch: 0 }, 220); b.oleada(10, [{ k: 'taladro', s: 0, carril: 0 }]).m('00000*4 000..'); b.s += 28; RIADA.torre = b.s;
  // dos trozos de celosía que caen a la vez que la torre: el primero por la izquierda, el segundo por la derecha, y hay que cruzar
  for (let i = 0; i < 2; i++) { const L = RIADA.largo / 2, q = b.put(i * L, L, -1, 1, { y: b.y + 1.8 + (i * RIADA.sube) / 2, up: RIADA.sube / 2, trigger: { type: 'arrive', dist: RIADA.cae + i * L, dur: 1.5, from: [-(24 + i * 60), -14 - i * 4] } }); q.x0 = i ? -3 : -9; q.x1 = i ? 9 : 3; q.th = 6; }
  b.cell(150, 0, RIADA.sube * 0.83 + 1); b.s += RIADA.largo;
  // desde lo alto se ve entera la barcaza en la que se cae: larga, y toda a la izquierda
  { const n = b.blocks.length; b.s += 44; b.y += 1.8; const q = b.put(0, 170, -2, -1); q.x1 = 0; flota(b.blocks.slice(n), 0.25); b.s += 170; }
  isla(28, 110, 1, 2); b.s += 28; b.oleada(20, [{ k: 'embestida', s: 0, lado: -1 }]).m('00000*5');

  // el duelo con La Viuda, en su pueblo. Fase 1: el regalo y tres esquivas que acaban en núcleo; la guillotina parte la calzada en dos
  const tajo = (r: string) => { RIADA.tajos.push(b.s); b.m(r); }; RIADA.tajos = []; RIADA.duelo = b.s;
  b.section('La Viuda').duelo({ jefe: 7 }).nucleo(170, 0)
    .gesto(380, { k: 'zarpazo' }).nucleo(382, 0, { h: 3.6 })
    .gesto(760, { k: 'lluvia', carriles: [0, 1, 2], paso: 32 }).nucleo(690, 0)
    .gesto(1150, { k: 'pisoton' }).nucleo(1170, 0, { tras: true });
  // baja por un barranco: cada curva, hacia un lado y con su peralte, y cada cuesta se allana antes de lo que hay que saltar, que así se ve venir
  b.curve({ pitch: 0.1, yaw: -8, roll: 6 }, 140).m('00000*8').curve({ pitch: 0.2 }, 200).m('.000.*5 0000.*4').curve({ pitch: 0.4, yaw: 0, roll: 0 }, 200).m('00000*7 ccccc'); tajo('00.00*4'); b.m('00000 .....*2 .0000*2').curve({ pitch: 0.5, yaw: 8, roll: -6 }, 200).m('00000*8 0000.*4').curve({ pitch: 0.6, yaw: 0, roll: 0 }, 260).m('.0000*3 0...0*4 00000*5 ..000*3 00000*3');
  // fase 2: dos compuertas que se le echan encima, la primera desde los tejados altos de la izquierda y la segunda desde el borde derecho; la corriente se lleva las losas de un lado
  b.section('La compuerta').fase().tira(400, -1.5, { piso: 2 }).gesto(500, { k: 'lluvia', carriles: [0, 1], paso: 50 }).nucleo(600, 2)
    .gesto(830, { k: 'zarpazo', alta: true }).tira(1060, 2).nucleo(1120, -1);
  b.curve({ pitch: 0.7, yaw: 8, roll: -6 }, 140).m('00000*7 ccccc').curve({ pitch: 0.8 }, 260).m('11.00*6 .....*2 22.00*5 22000*2 00000*8').curve({ pitch: 0.8, yaw: -12, roll: 12 }, 160); tajo('00.00*4'); b.curve({ pitch: 0.9 }, 200).m('00000*8 ccccc .....*2').curve({ pitch: 1, yaw: 0, roll: 0 }, 200).m('00000*2 .00.0 .xx.0*3 .00.0*6').m('00000*2 .....*2').m('000..*3 00000*2 .....*2 0000.*2');
  // fase 3: se corre por encima de ella
  b.section('Por su lomo').fase().m('00000*2 ccccc 00000').remate();
  // la riada alcanza: lo último y lo más duro, entre lo que arrastra; y la compuerta, delante, ya se está cerrando
  b.section('La rendija', true).curve({ pitch: -1 }, 100).curve({ pitch: 2.5 }, 390).curve({ pitch: 1 }, 100); const M = b.s; b.m('00000*3');
  // tres tejados que siguen en pie, algo más bajos y de unos treinta y cinco metros de largo: a fondo, el salto entero se pasa de largo si se da tarde; detrás de cada uno, una casa más alta y a un lado
  for (const [t0, t1, c0, c1, l] of [[-1, 0, 0, 1, 34], [0, 1, -1, 0, 36], [-1, 0, 0, 1, 36]] as const) { isla(28, l, t0, t1, { dy: -0.4, firme: true }); isla(29, 97 - l, c0, c1, { dy: 0.9, amp: 0.2 }); } b.s += 28; RIADA.golpe = M + 640; RIADA.presa = RIADA.golpe + 270;
  // dentro del arco: calzada firme de tres carriles y un solo salto; la rendija; y, detrás, lo más duro: lo que queda en pie del aliviadero, de un carril en un carril, hasta el valle seco
  b.floor(RIADA.golpe + 120 - b.s, -1, 1); b.s += 28; b.floor(RIADA.presa + 40 - b.s, -1, 1).curve({ pitch: -3 }, 110).curve({ pitch: -1 }, 220); RIADA.cierra = RIADA.presa - 150;
  b.floor(60, -1, 1); b.s += 33; b.floor(87, 1, 2); b.s += 30; b.floor(84, 0, 0); b.s += 34; b.floor(50, 1, 1, { w: 9 }); b.s += 28; b.floor(56, -1, 0).m('00000*4');
  return b.build();
}
