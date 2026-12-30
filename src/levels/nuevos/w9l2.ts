// Rompiente (w9l2): «una ola de sesenta metros se va doblando sobre tu cabeza». De noche, con temporal. La ola se ve crecer a la derecha desde la salida: a mitad de mapa, la pista se sube a ella.
// Guion. Juguete: tallar la ola (subir por su cara y dejarse caer), tres veces, cada una más alta.
//   0    El faro         ancha, a ras de agua. Se aprende el pulso: huecos que abre el mar, a compás, junto a un carril firme que nunca se hunde.
//   620  Por la borda    olas de lado: primero en ancho, solo empuja; luego con el vacío enfrente (3 carriles). Hay que ir hacia la ola o saltarla.
//   1500 Montañas negras tres montañas de 24 m: en la cresta se vuela, en el valle se cambia de lado. Desde arriba se ve la ola grande.
//   2560 El rompeolas    se sube 16 m a un dique de hormigón, estrecho y roto en diagonal; el final se suelta y baja con la nave encima.
//   3300 Resaca          el mar se retira y se calla: cinco carriles, nada que hacer salvo mirarla.
//   3560 La cara         sorpresa: el decorado es la pista. Dos tallas en peralte. Arriba, impulso y celdas a saltos; abajo, suelo y rodeo.
//   4560 El techo        la ola se cierra: tubo, tercera talla, y se va rompiendo por detrás: las losas se van. Al final escupe.
//   5300 Revolcón        rompe encima y hunde la pista: saltos lentos, el barco hundido, aros, corrientes que cambian de lado.
//   6560 Mar corto       remate: huecos a compás y olas de lado a la vez, sobre dos y tres carriles.
//   7560 Bocana          el puerto.
import type { Level, Surf } from '../../sim/types.ts';
import { Kit } from '../kit.ts';

/** Radio de la ola grande por dentro: de ella salen la altura y el peralte de la calzada, y el dibujo (src/decorado/w9l2.ts). */
export const RADIO = 42;
/** Alto de la calzada sobre su eje para ir pegada a la ola con `g` grados de peralte. */
export const altoDe = (g: number) => { const c = Math.cos((g * Math.PI) / 180); return (RADIO * (1 - c)) / c; };

function mapa(): Level {
  const b = new Kit({ id: 'w9l2', world: 8, index: 1, name: 'Rompiente', hint: 'Si la ola viene de lado, ve hacia ella o sáltala. Puerta roja: detrás no hay pista.', g: 38, bpm: 128, m2: true });
  const tira = (ds: number, len: number, a: number, c: number, y = b.y, surf: Surf = 'normal') => b.put(ds, len, a, c, { y, surf });
  /** Losas de 40 m que se lleva el mar `t` segundos después de pisarlas. */
  const losas = (F: [number, number][], t = 0.8, L = 40) => { for (const [a, c] of F) { b.put(0, L, a, c, { trigger: { type: 'collapse', delay: t } }); b.s += L; } };

  b.section('El faro').curve({ yaw: 3 }, 200).m('00000*3 ..000 ...00 ..... ..000');
  b.oleaje([{ amp: 2.6, pulsos: 4, len: 1060, paso: 280 }, { amp: 24, pulsos: 12, len: 1240 }], 240);
  // `w`, el carril firme: la marea no se lo traga nunca, y va cambiando de lado
  b.m('.000. 000.. 00...*2 ..... 000.. .00.. ..00. ...00*2 ..000 00000').marea(260, { e: 0.28, h: 1.25 }).m('ww000*3 ww00c 0ww00 00ww0 000ww*2 00ww0 0ww00 ww00i ww000');

  b.section('Por la borda').curve({ yaw: -4 }, 200).m('wwwww*2').control(-30);
  b.barrido(-20, 1, { ancho: 16, fuerza: 8 }).m('00000 .0000 ...00*2 ..000*2 ...00*2 ..000 .000c 0000. 00000');
  b.barrido(-20, 1, { ancho: 20 }).m('00000 00...*2 000.. ..000*3 ...00*3 ..000*2 00000');
  b.barrido(-20, -1, { ancho: 20 }).m('00000 ...00*2 ..000 000..*3 00...*3 000..*3'); losas([[-2, 0], [-1, 1], [0, 2], [0, 2]]);

  b.section('Montañas negras').curve({ yaw: 3 }, 200).m('00000*3').control(-40);
  b.m('0000. 000.. 00...*2 .00.. ..00. ...00*2 ..0c0 .000. 000.. 00... 0c0.. 00000').marea(440, { e: 0.35, h: 1.6 }).m('ww000*2 ww00i 0ww00 00w00*2 00ww0 000w0 000ww i000w*2 000ww 00cw0 00ww0 0cw00 0ww00 ww000 w000i*2 ww000 0ww00 00ww0 00000');

  // el dique: quieto, alto y estrecho
  b.section('El rompeolas').curve({ yaw: 0 }, 160).m('00000*4').control(-50); const R0 = b.s, M0 = R0;
  // se elige lado en la rampa, que se ve de frente; arriba, 240 m sin sorpresas detrás de la cresta
  b.floor(70, -1, 1, { up: 8.6 }).floor(60, -2, -1, { up: 7.4 }).m('00...*7 .00.. ..00. ...00*3 ..... ...0c ...00*3');
  { const s0 = b.s; for (let i = 0; i < 13; i++) { if (i === 7) continue; const [a, c] = i < 3 ? [0, 2] : i < 4 ? [-1, 1] : i < 7 ? [-2, -1] : i < 9 ? [-2, 0] : [-1, 2]; b.put(i * 20, 20, a!, c!, { trigger: { type: 'losa', dist: i * 20 + 1, dur: 3, dy: 16, delay: 9 } }); } /* baja entero, como una balsa: entre losa y losa no hay escalón que adivinar */ b.s = s0 + 260; b.y -= 16; }
  const R1 = b.s;

  b.section('Resaca', true).curve({ yaw: 0, roll: 0 }, 40).m('00000*5 0c0c0 00000*4').control(-120);

  // la ola gira a la izquierda y se corre por su cara, tumbado: arriba, lo rápido; abajo, lo seguro
  const talla = (g: number, over: number, yaw = -5) => { b.curve({ yaw, roll: -g }, over); };
  /** Suelo que sigue a la ola mientras el peralte pasa de `a` a `z` grados en `len` metros, en trozos de 20. */
  const sube = (a: number, z: number, len: number, filas: string) => { const F = filas.trim().split(/\s+/).flatMap((q) => { const [r, n] = q.split('*'); return Array<string>(+(n ?? 1)).fill(r!); }), n = Math.round(len / 20); if (F.length !== n) throw new Error(`w9l2: ${F.length} filas para ${n}`);
    const h = (i: number) => { let t = i / n; t = t * t * (3 - 2 * t); return altoDe(a + (z - a) * t); }, y = b.y; F.forEach((r, i) => { const y0 = y + h(i) - h(0), y1 = y + h(i + 1) - h(0); for (let k = 0; k < 5; k++) { if (r[k] === '.' || (k && r[k - 1] === r[k])) continue; let w = 1; while (r[k + w] === r[k]) w++; const q = b.put(i * 20, 20, k - 2, k + w - 3, { y: y0, up: y1 - y0, surf: r[k] === 'i' ? 'impulso' : r[k] === 'f' ? 'freno' : 'normal' }); if (k && r[k - 1] !== '.') q.x0 -= 0; else q.x0 -= 1; if (r[k + w] === undefined || r[k + w] === '.') q.x1 += 1; } }); b.s += n * 20; b.y = y + h(n) - h(0); };
  const C0 = b.s; b.section('La cara'); talla(36, 200); sube(0, 36, 200, '00000*3 000..*2 00...*2 000.. 00000*2');
  b.wind(0, 900, -4).m('000.0*3 000.i 00000 ..... 00.00*3 00.0c .....');
  const V0 = b.s + 90; talla(10, 180); sube(36, 10, 180, '00000*2 iiiii 00000*4 ..000 ...00'); b.control(-60);
  talla(46, 220); sube(10, 46, 220, '..000 .000. 00...*3 000.. .000. ..000 ...00*2 ..000');
  b.m('00.00*4 00.ii ..... 00.0c 00...*2 ..... 0000.');

  const T0 = b.s; b.section('El techo'); talla(24, 160, -3); sube(46, 24, 160, '00000 .0000 ..000 ...00*2 ..000 .0000 .000.'); b.control(-60);
  losas([[-1, 1], [-2, 0]], 1); losas([[-2, -1]], 1, 20); losas([[-1, 2]], 0.9);
  talla(52, 200, -3); sube(24, 52, 200, '00000*2 000.. 00... 000.. 00.00*5'); losas([[-2, 0], [-2, 0]], 0.9); losas([[-2, 1]], 0.9, 20); losas([[-1, 2], [0, 2]], 0.9);
  talla(0, 200, 0); sube(52, 0, 200, '.0000*2 .000.*2 .iii. ..... .000. .00.. .000.*2'); const T1 = b.s;
  b.y = 0; b.floor(60, -1, 1, { surf: 'impulso' }).floor(60, -1, 1, { up: 9 }).cell(40, 0, 6); b.y = 0; b.gap(120);

  b.section('Revolcón').m('00000*3 000.. 00...*2 .00..').control(-90); b.sumerge(1040, 48); b.m('..00. ...00*2 ..000 .000. .00.. 00...*2');
  b.wind(20, 260, 6); b.m('.00.. ..00. ...00*2 ..00. .00.. .000.*2 000..*3'); b.aro(-14, -1, 2.5).aro(60, 0, 11);
  b.gap(100); const y = b.y; tira(50, 180, -1, 1, y + 13); tira(230, 60, -1, 1, y + 13, 'impulso'); for (const d of [130, 220]) b.cell(d, 0, 14, true);
  b.put(0, 250, -1.5, 1.5); for (const d of [-1, 1]) b.put(60, 160, d * 1.8, d * 1.8, { y: y + 9.5, th: 10.5, role: 'wall', w: 1.2 }); b.put(60, 160, -1.2, 1.2, { y: y + 11.7, th: 2.4, role: 'roof' }); // llega hasta la cubierta de arriba: no se corre por el hueco, y deja sitio a la cámara cuando se salta dentro
  b.wall(120, 5, 0.2, 1.5, 5).wall(185, 5, -1.5, -0.2, 5); b.s += 250;
  b.gap(90).control(40).m('00000 .000. .00.. ..00.'); { const z = b.aguas[0]!.z; b.gap(80).floor(Math.max(40, z - 60 - b.s), -1, 1); } b.floor(60, -1, 0, { surf: 'impulso' });
  b.floor(70, 0, 1, { up: 14, surf: 'impulso' }); b.cell(60, 0, 12); b.y = 0; b.gap(160);

  const K0 = b.s; b.section('Mar corto').curve({ yaw: 4, roll: 0 }, 200); b.oleaje([{ amp: 3, pulsos: 4, len: 850 }], 220); b.m('00000*4 ..000 ...00*2 ..... ..000').control(-150);
  b.marea(250, { e: 0.28, h: 1.25 }).m('.w000 .w00i .ww00 ..w00 ..ww0 ...ww ...ww ..... ...ww ....w ..cww ..ww0 ..w00');
  b.barrido(-60, 1, { ancho: 20 }).m('.000. 00...*2 000.. ..000*3 ...00 ..... ..000*2 .000.');
  b.barrido(-60, -1, { ancho: 20 }).m('...00*2 ..000 000..*3 00...*3 ..... 000.. .000. .0000'); // sin marea: con la pared encima, a 60 no había por dónde pasar
  b.section('Bocana', true).curve({ yaw: 0 }, 160).m('00000*13');

  // tres oleadas: antes del dique, en el valle entre las dos tallas (uno solo: dos rojos sobre el turquesa no se leían) y en la calma de antes del remate
  b.oleada(-b.s, [{ k: 'embestida', s: M0 - 50, lado: -1 }, { k: 'embestida', s: V0, lado: -1 }, { k: 'barrera', s: K0 + 70, libre: 2 }]);
  b.scenes.length = 0; b.claros.push([R0 - 100, b.s]); const lv = b.build(); lv.sinGesta = true; Object.assign(hitos, { R0, R1, C0, T0, T1 }); return lv;
}
/** Metros que necesita el decorado: dique, comienzo de la cara, del techo y salida. Los pone el último `mapa()`. */
export const hitos = { R0: 0, R1: 0, C0: 0, T0: 0, T1: 0 };
export default mapa as (() => Level) | null;
