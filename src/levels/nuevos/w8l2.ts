// Horquillas (w8l2): la ladera entera se desliza y tú bajas en trineo encima. Derrape. Guion, en tools/ref/plan/TRAZADOS.md.
import { Kit } from '../kit.ts';
/** Tiras de lado a lado, escritas por separado: «00*6 ..*2» en cada una. La que se queda corta repite su última fila. */
const cose = (...T: string[]) => { const L = T.map((t) => t.trim().split(/\s+/).flatMap((q) => { const [r, n] = q.split('*'); return Array<string>(+(n ?? 1)).fill(r!); })), n = Math.max(...L.map((l) => l.length)); for (const l of L) while (l.length < n) l.push(l.at(-1)!); return L[0]!.map((_, i) => L.map((l) => l[i]).join('')); };
/** Metros que resbala la terraza y cuánto gira al hacerlo. */
export const RESBALA = 300, VIRA = -34;
/** La escalera que hacen los bancos al caer (src/render/bancos.ts): metro en que empieza cada uno, lo que mide, sus carriles y el lado del que viene. El último, la rueda de la excavadora. */
export const PELDANOS = [{ s: 6076, l: 46, a: 0, b: 2, d: 1 }, { s: 6138, l: 46, a: -2, b: 0, d: -1 }, { s: 6200, l: 46, a: 0, b: 2, d: 1 }, { s: 6260, l: 80, a: -1, b: 1, d: -1 }], BAJA = 5, SUBE = 1.5;
const mapa = () => {
  const b = new Kit({ world: 7, g: 38, bpm: 120, m2: true, id: 'w8l2', index: 1, name: 'Horquillas', hint: 'Freno y flecha hacia dentro de la curva. Suelta: el empujón salva el hueco.' });
  // la pluma de la grúa, tendida de monte a monte: enfrente, toda la ladera con la carretera en zigzag
  b.section('La pluma').curve({ yaw: -10, pitch: -12, roll: -3 }, 60).curve({ yaw: -10, pitch: -9 }, 240).curve({ yaw: 0, pitch: -2, roll: 0 }, 120).m('00000*2 000..*6 ..... ..000*5 ..... 00000*2 ..... .000.*3');
  // curva abierta: se ensaya a lo ancho; el hueco de la derecha es de quien trae el empujón, por la izquierda se rodea
  b.section('Primera curva').curve({ yaw: 26, pitch: -5, roll: 7 }, 120).map(cose('00*12 00*5 ..*1 00*6', '0*8 .*11 0*5', '00*12 ..*4 .c .0 00*6')).curve({ yaw: 0, roll: 0 }, 120).m('00000*2 ..... ..000*3 00000');
  // las tres horquillas: por fuera, ancho y lento; por dentro, el derrape, las celdas y el hueco que pide el empujón
  b.section('Horquilla 1').curve({ yaw: 28, pitch: -10, roll: 15 }, 120).map(cose('00*8 ..*1 00*8 ..*1 00*6 ..*1 00*7', '0*4 .*21 0*7', '00*4 .0*2 .c .0*2 ..*1 .0*4 .c .0*2 ..*4 .i .0*3 00*7'));
  b.curve({ yaw: 0, roll: 0, pitch: -4 }, 120).m('00000*5');
  b.section('El tajo').curve({ pitch: -21 }, 110).curve({ pitch: -5 }, 270).m('000..*4 ..... ...00*7 00000*4 ..... 000.. 00000');
  b.section('Horquilla 2').curve({ yaw: -28, pitch: -10, roll: -18 }, 120).map(cose('00*4 0.*2 c. 0.*2 ..*1 0.*3 c. ..*1 0.*2 ..*4 0. 0.*3 00*5', '0*4 .*21 0*5', '00*5 ..*1 00*5 .0*2 ..*1 .0*2 00*3 ..*1 00*9'));
  // el túnel de obra: se entra cayendo, se sale subiendo y a la salida hay un balcón
  b.curve({ yaw: 0, roll: 0, pitch: -6 }, 120).m('00000*2 ..... ..000*3');
  b.section('Túnel de obra').curve({ pitch: -15 }, 110).curve({ pitch: 1 }, 330).m('...00*3 .....*2 00...*6 00000*2 ..... 000..*3 ..... ...00*3 00c00 00000*2').gap(20, -6);
  b.curve({ pitch: -5 }, 200).m('00000*4 000..*2 ..... .0000*2');
  // la más tumbada, y otra regla: no hay dentro ni fuera, se cruza la pared de lado a lado mientras cae detrás lo pisado
  b.section('La pared').curve({ yaw: 28, pitch: -10, roll: 24 }, 120).map(cose('00000*4 ..... xxx..*2 xcx.. xxx.. ..xxx*4 ..... ..xxx*2 ..xcx ...xx*2 ..... xxx..*3 xx...*2 ..... 000..*3 00000*3'), { delay: 1.5 });
  b.curve({ yaw: 0, roll: 0, pitch: -4 }, 120).m('00000*2 ..... 000.0*2 00000');
  // la grúa caída: se baja por la pluma, de un solo carril, y se vuela al andamio
  b.section('La grúa caída').curve({ pitch: -6 }, 160).curve({ pitch: -7 }, 440).m('00000*3 ..... ..0..*3 ..... 000.0*3 000.0').m('000.0 ...00*2 .....*2 000..*3 ..... ..000*3 00000*2 ..... 00000*4');
  // un derrape por dentro del andamio, y el piso alto para quien rebote
  b.section('Andamios').curve({ yaw: -30, roll: -14, pitch: -9 }, 140).map(cose('00*6 c0 ..*1 0.*4 c. ..*4 0. 0.*2 00*4', '0*4 .*16 0*4', '00*5 ..*1 00*4 0.*3 00*2 ..*1 00*3 ..*1 00*4'));
  b.section('Respiro', true).curve({ yaw: 0, roll: 0, pitch: -11 }, 120).m('00000*2 s0000*3 s000c 00000*4');
  // la terraza se suelta entera: en la simulación no se mueve nada, porque nave y suelo van juntos; lo que resbala es la clave `salto` de la curva
  b.section('El trineo'); const s0 = b.s, n0 = b.blocks.length, k0 = b.keys.at(-1)!;
  b.keys.push({ ...k0, s: s0, salto: RESBALA, vira: VIRA, terraza: 440 });
  // desde la mitad se ve caer lo que viene: de aquí al final, sitio de sobra para mirar
  for (const r of ['00000*3', '00...*5', '..... ..000*4', '..... .000.*3', '00000*2', '00000*3']) b.m(r);
  for (const q of b.blocks.slice(0, n0)) if (q.s1 === s0) q.s1 -= 0.1; // los dos lados del corte no comparten borde
  for (const q of b.blocks.slice(n0)) if (q.s0 === s0) q.s0 += 0.1;
  for (const q of b.blocks.slice(n0)) q.trigger = { type: 'losa', dist: q.s0 - s0 + 1, dur: 4.5, dy: 8, delay: 3 + (q.s0 - s0) / 45 };
  b.y -= 8;
  // los bancos de la mina, caídos en escalera: de un piso al siguiente se baja sin saltar, de lado a lado, y el último es la rueda, atravesada. Se dibujan aparte
  b.section('La escalera'); const y0 = b.y, e0 = b.s;
  PELDANOS.forEach((p, i) => { b.put(p.s - e0, p.l, p.a, p.b, { y: y0 - BAJA * (i + 1), up: i < 3 ? SUBE : 0 }).propio = true; });
  b.gap(280); b.y = y0 - BAJA * 4 - 1;
  // remate: tres horquillas sin respiro, cada una más cerrada. En la primera, las piedras del derrumbe están en la calzada; en la segunda se cae el borde; en la tercera ya solo queda medio
  b.section('La última bajada').curve({ yaw: 20, roll: 12, pitch: -9 }, 120).map(cose('00*9 ..*1 00*9 ..*1 00*8', '0*4 .*20 0*4', '00*4 .0*3 .c 00*2 .0 ..*1 .0*2 ..*1 .0*2 .c ..*4 .0*3 00*3'));
  for (const [f, k] of [[7, -2], [12, -1], [24, -2]]) b.wall((f! - 28) * 20, 7, k!, k!, 5, { role: 'rock' });
  b.section('La machacadora').curve({ yaw: -26, roll: -16 }, 160).map(cose('00*5 0.*3 c. ..*1 00*4 ..*1 0.*2 00 c0 ..*4 0. 0.*4 00*4', '0*5 .*23 0*4', '00*5 xx*4 ..*1 xx*4 ..*1 xx*4 ..*1 00*4 .0*4 00*4'), { delay: 1.3 });
  b.section('El borde').curve({ yaw: 32, roll: 18 }, 160).map(cose('00*5 0.*3 ..*1 .0*3 ..*1 0.*5 ..*1 00 .0*2 00*3', '0*5 .*17 0*3', '00*5 .0*2 .c ..*1 .0*3 ..*1 .0*2 .c ..*4 .i .0 00*3'));
  b.curve({ yaw: 0, roll: 0, pitch: -6 }, 120).m('00000*2 ..... 00000*3').curve({ pitch: -23 }, 110).curve({ pitch: -4 }, 180).m('000..*3 .....*3 ..000*4 00000*4');
  b.section('Meta', true).curve({ pitch: 0 }, 120).m('00000*8');
  for (const s of [1040, 1690, 2195, 2690, 3440, 4100, 4870, 5440, 6282, 6865, 7480, 8060]) b.control(s - b.s);
  // oleadas, en metros del mapa: antes de la segunda horquilla, entre andamios y en las eses del final; nunca en cresta ni sobre la terraza
  b.oleada(-b.s, [{ k: 'embestida', s: 2140, lado: 1 }, { k: 'taladro', s: 5010, carril: -1 }, { k: 'taladro', s: 6390, carril: 0 }, { k: 'embestida', s: 6960, lado: 1 }]);
  b.claros.push([1740, 2020], [2780, 3080], [4340, 4820], [5540, 6340], [8060, 8580]);
  b.aviso('derrape', 470 - b.s);
  return b;
};
export default () => mapa().build();
