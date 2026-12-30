// Azoteas (w6l1). Se cuenta así: «de tejado en tejado, de noche, y es el viento el que te cruza la calle».
// La regla, una sola: en el suelo agarras; en el aire la ráfaga te lleva un carril por salto. A favor, salto largo; en contra, toque.
//    0 Azotea            llano, cinco carriles: dos calles que se saltan a salvo
//  400 Primera ráfaga    juguete, 1.ª vez: el tejado de enfrente está a un lado y el viento te pone encima
//  880 El letrero        horquilla con peralte alrededor de un reloj de neón: ancha por fuera, carril de derrape por dentro
// 1360 Tejados           balcón de 6 m y pisos: abajo, seguro; arriba, de rebote en rebote
// 1880 Cornisas          cresta con ráfaga, juguete, 2.ª vez: se cruza la calle entera
// 2260 La pasarela       puente colgante cuyas losas ceden detrás de ti; al salir, un ariete barre la derecha
// 2640 La obra           vigas de uno a tres carriles por dentro de un rascacielos en los huesos; después, silencio
// 3220 El ascensor       520 m de plataforma de cristal que sube 70 m contigo, con cajas que esquivar; arriba cae el rayo
// 3940 Aparcamiento      rampa en curva cuesta abajo entre pilares; dos taladros a contrapié y la segunda vuelta se hunde
// 4700 La avenida        juguete, 3.ª vez: cresta, el doble de calle y dos ráfagas, una de cada lado
// 5240 Azotea inclinada  lo más difícil: cubierta vencida, islas en diagonal y el viento hacia el borde
import { Kit } from '../kit.ts';
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Lo que sube el ascensor, cuánto mide y en cuánto lo sube: a 130 m/s llega arriba justo antes que la nave. */
export const ASC = { alto: 70, largo: 520, dur: 3.9 };

export default function w6l1() {
  const b = new Kit({ id: 'w6l1', world: 5, index: 15, name: 'Azoteas', hint: 'En el aire te lleva el viento: salto largo si va a tu favor, toque si va en contra.', g: 38, bpm: 110, m2: true });
  b.section('Azotea').curve({ yaw: 4, pitch: -5 }, 60).curve({ pitch: 7 }, 360)
    .map([...f('00000', 8), '.....', ...f('000..', 4), '.....', ...f('..000', 3), ...f('00000', 3)]).control(-40);

  b.section('Primera ráfaga').curve({ yaw: -3, pitch: -9 }, 120).curve({ pitch: 8 }, 360);
  b.wind(100, 100, 8).wind(260, 100, -8);
  b.map([...f('00000', 4), ...f('000..', 2), ...f('.....', 2), ...f('..000', 6), '.....', ...f('00...', 2), ...f('000..', 3), '0c0..', ...f('00000', 3)]).control(-40);

  b.section('El letrero').curve({ yaw: 26, pitch: 5, roll: 9 }, 120)
    .map([...f('00000', 4), ...f('000.0', 3), '000.c', '000.0', '.....', '.....', ...f('0000.', 3), ...f('00..0', 3), '00..i', '00...', '.....', '.....', ...f('00000', 3)]).control(-40);

  b.section('Tejados').curve({ yaw: -6, pitch: -8, roll: 0 }, 120).curve({ pitch: 8 }, 380).gap(20, -6)
    .map([...f('00000', 6), ...f('.....', 1), ...f('00.11', 3), '00.1d', '.....', ...f('..011', 3), '.....', ...f('000.2', 2), '000.k', '000..', '.....', ...f('00000', 4)]).control(-50);

  b.section('Cornisas').curve({ yaw: 0, pitch: -17 }, 110).curve({ pitch: 0 }, 330); b.wind(110, 140, 8);
  b.map([...f('00...', 3), ...f('.....', 2), ...f('...00', 6), '...0c', ...f('00.00', 3), ...f('00...', 2), '.....', '.....']);
  b.section('La pasarela').map([...f('xxx..', 3), ...f('.xxx.', 3), '.....', ...f('..xxx', 3), ...f('...xx', 2), '.....', ...f('.xxx.', 3), ...f('00000', 3)], { delay: 1 }).control(-40);

  b.section('La obra').curve({ yaw: 8, pitch: -3 }, 100).curve({ yaw: 0, pitch: 11 }, 300)
    .map([...f('00000', 3), ...f('.00..', 3), '.....', '.000.', '..00.', ...f('0.00.', 2), 'c....', '0....', '.....', ...f('.000.', 3), '.....', ...f('...00', 3), '.....', ...f('.000.', 2)]).curve({ pitch: 0 }, 160); b.section('Último piso', true).map(f('00000', 5)).control(-40);

  b.section('El ascensor').curve({ yaw: 0, pitch: 0, roll: 0 }, 20); b.claros.push([b.s - 170, b.s + ASC.largo + 80]); const L = ASC.largo, sube = (ds: number, len: number, a: number, c: number, muro = 0) => { const q = b.put(ds, len, a, c, { ...(muro ? { y: b.y + muro, th: muro, role: 'wall' as const } : { th: 1.6 }), trigger: { type: 'losa', dist: ds + 1, dur: ASC.dur, dy: -ASC.alto, delay: 1e6 } }); q.propio = true; };
  sube(0, L, -2, 2); sube(190, 9, -2, -0.5, 4.5); sube(315, 9, 0.5, 2, 4.5); sube(455, 9, -2, -0.5, 4.5); b.s += L; b.y += ASC.alto;
  b.section('Azotea cien').map([...f('00000', 5), '.....', ...f('00000', 4)]).control(-50);

  b.section('Aparcamiento').curve({ yaw: 24, pitch: -6, roll: 10 }, 120)
    .map([...f('00000', 4), '.....', ...f('0.0.0', 2), '0.0.c', '0.0.0', '.....', ...f('00.00', 4), '.....', ...f('0000.', 3), ...f('000.0', 3), '000.i', '.....']).curve({ yaw: 20, pitch: -8 }, 60)
    .map([...f('xxx..', 3), ...f('xx.xx', 3), '.....', ...f('.xxx.', 3), '.....', ...f('00000', 4)], { delay: 1.1 }).control(-50);

  b.section('La avenida').curve({ yaw: 0, pitch: -20, roll: 0 }, 110).curve({ pitch: -2 }, 420); b.wind(40, 200, -9).wind(330, 120, 9);
  b.map([...f('...00', 3), ...f('.....', 3), ...f('00...', 7), 'c0...', ...f('000..', 2), ...f('.....', 2), ...f('...00', 5), '..000', ...f('00000', 3)]).control(-40);

  b.section('Azotea inclinada').curve({ yaw: -10, pitch: -1, roll: 12 }, 120).curve({ pitch: 8 }, 480); b.wind(120, 460, 8); b.claros.push([b.s + 200, b.s + 480]); // lo más difícil, sin nadie delante
  b.map([...f('00000', 6), ...f('.00..', 3), '.....', ...f('00...', 3), '.....', '.....', ...f('.00..', 2), '.c0..', '.....', ...f('00..0', 3), '.....', '.....', ...f('.00..', 3), '.....', ...f('000..', 3), '.....', ...f('00000', 2)]);

  b.section('Meta', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 120).map(f('00000', 12));
  // tres oleadas, en metros del mapa: un ariete barre la derecha antes de las vigas; en el aparcamiento, dos taladros a contrapié; en la avenida, otro contra el lado bueno
  b.oleada(-b.s, [{ k: 'embestida', s: 2620, lado: 1 }, { k: 'taladro', s: 4161, carril: 2, len: 38 }, { k: 'taladro', s: 4265, carril: -2, len: 40 }, { k: 'taladro', s: 4940, carril: -2, len: 38 }]);
  const lv = b.build(); lv.sinGesta = true; return lv; // su imagen es el ascensor
}
