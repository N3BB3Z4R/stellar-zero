// Grúas (w2l2). Se cuenta así: «la grúa se lleva tu contenedor contigo encima». Astillero de noche: focos, soldaduras y nieve.
// Guion. La idea es una: los contenedores van en vaivén y se sube, se baja y se cambia de lado con ellos. El juguete: saltar cuando sube, que lanza el doble.
//  1 Turno de noche (0)      valle ancho, dos toques y un salto; al fondo, la grúa grande encendida. Cinco carriles a ras del muelle
//  2 Montacargas             un contenedor que sube y baja: se cae en él y se sale arriba (celda) o abajo (siempre hay suelo). Después dos a contrapié: se elige el que estará arriba
//  3 La grada                cresta y bajada de 50 m junto al casco en obras; peralte a la derecha cuyo borde de dentro se cae
//  4 Cargas cruzadas         contenedores que van de lado y te llevan: se entra por donde estén y se sale por donde te dejen
//  5 La pluma                subida de 400 m por dentro de la celosía de una grúa, con travesaños que se saltan; arriba, cresta, y bajada por el otro brazo sobre chapas que ceden
//  6 El gancho               respiro: la grúa grande entera en pantalla y el contenedor esperando
//  7 La grúa                 el contenedor se va contigo encima: media vuelta y cien metros de subida entre cargas colgadas y vigas
//  8 El piso alto            sobre la cubierta del barco en obras: el montacargas cede contigo encima, y se salta a los pisos de los lados antes de que llegue abajo
//  9 El brazo                la otra grúa se queda sin cables y cae a lo largo de la pista: se corre por dentro de su celosía, 400 m rectos con dos cambios de lado
// 10 El dique seco           remate: cresta, caída al dique y todo lo aprendido seguido; 200 m limpios y meta
import type { Block, Level, Motion } from '../../sim/types.ts';
import { Kit, type Meta } from '../kit.ts';
const M: Omit<Meta, 'hint'> = { id: 'w2l2', index: 4, name: 'Grúas', world: 1, g: 38, bpm: 110, m2: true };
const f = (r: string, n: number) => Array<string>(n).fill(r);
/** Medio largo del contenedor de la grúa y cuánto va por delante de la nave: con esto el decorado sabe dónde ponerlo. */
export const CAJA = { medio: 17, delante: 5 }; // corto: el canto a 22 m, para ver el vacío delante
/** El dique: la proa que baja de las grúas. Metro donde cuelga, y entre qué metros de la nave baja. */
export const PROA = { s: 0, a: 0, z: 0 };
/** La otra grúa grande: `pie`, metro donde está su bisagra; `at`, donde da el golpe la nave ya dentro; `largo`, lo que mide el brazo, que cae a lo largo de la pista. La recta de la caída la hace el trazado, sin curva ni cuesta que cambie. */
export const BRAZO = { pie: 0, at: 0, largo: 400 };

function mapa(): Level {
  const b = new Kit({ ...M, hint: 'Salta cuando el contenedor sube: te lanza el doble de alto.' });
  /** Contenedor que se mueve a compás: `a` a `c` carriles, `y` desde el cursor. */
  const caja = (ds: number, len: number, a: number, c: number, y: number, m: Partial<Motion>) => b.put(ds, len, a, c, { y: b.y + y, th: 1.2, motion: { axis: 'y', amp: 2.4, beats: 8, phase: 0, shape: 'sine', ...m } });
  /** Lo que cuelga en el camino de la grúa: lo dibuja el decorado. */
  const cuelga = (ds: number, len: number, a: number, c: number, y: number, h: number): Block => { const q = b.put(ds, len, a, c, { y: b.y + y + h, th: h, role: 'wall' }); q.propio = true; return q; };

  /** Avanza el cursor hasta detrás de lo ya puesto con `caja`, `trae` o `cae`. */
  const pasa = (ds: number, dy = 0) => { b.s += ds; b.y += dy; return b; };
  /** Contenedor que la grúa trae por el aire y posa delante: ya está quieto un segundo largo antes de llegar. */
  const trae = (ds: number, len: number, a: number, c: number, lado: number) => b.put(ds, len, a, c, { y: b.y - 1.5, trigger: { type: 'arrive', dist: 480, dur: 1.5, from: [lado * 34, 22] } });
  /** Celda en metros desde el cursor. */
  const celda = (ds: number, x: number, y: number, risky = true) => { b.cells.push({ id: b.cells.length, s: b.s + ds, x, y: b.y + y + 1, risky }); };
  /** Piso de arriba al otro lado de un contenedor: se llega si se salta cuando sube. */
  const alto = (ds: number, len: number, a: number, c: number, y: number) => { b.put(ds, len, a, c, { y: b.y + y, th: 0.9 }).lvl = 1; };

  b.section('Turno de noche').curve({ pitch: -8, yaw: 3 }, 60).curve({ pitch: 7, yaw: -4 }, 440)
    .map([...f('00000', 8), '.....', ...f('000..', 3), '.....', ...f('..000', 4), '.....', ...f('00...', 2), '0c...', '.....', ...f('..000', 2), '..000']);
  b.control(-24);

  // el juguete, uno: ancho y de dos metros y medio
  b.section('Montacargas').curve({ pitch: -3, yaw: 0 }, 140).curve({ pitch: 7 }, 440).map(['00000']);
  caja(28, 102, -2, 0, -4.3, { amp: 2 }); alto(166, 90, -1, 0, 0); celda(210, -3, 0);
  pasa(134, -8.4).map([...f('00000', 6), '.....']); b.wall(-62, 8, -2, 0, 4.2);
  // dos pilas quietas, cada una por su lado, y una viga baja de lado a lado
  b.map(f('00000', 6)); b.wall(-62, 8, 0, 2, 4.2); celda(-58, -9, 0, false);
  b.map([...f('00000', 4), ...f('000..', 3)]); b.wall(-108, 3, -2, 2, 1.2); celda(-107, 0, 2, false);

  // cresta amable: losa de salida y de caída no comparten carril. Luego, peralte a la derecha: lo ancho por fuera; por dentro se cae a trozos
  b.section('La grada').curve({ pitch: -8, yaw: 2 }, 120).curve({ pitch: -3 }, 280).map(f('000..', 6)); pasa(28, 0.8).map([...f('.0000', 2), ...f('..000', 2), '..00c', '..000', '.....', ...f('000..', 3)]);
  b.curve({ yaw: 21, pitch: -6, roll: 16 }, 130).map([...f('00000', 3), ...f('000xx', 3), '.....', ...f('00.xx', 3), '.....', '.00.x', '.00.x', '.00.c', '.....', ...f('00...', 3), ...f('00000', 2)]);
  b.control(-24);

  // de lado: se entra por donde esté y se sale por donde deje; en medio no hay nada
  b.section('Cargas cruzadas').curve({ yaw: -5, roll: 0, pitch: -6 }, 140).curve({ pitch: 7 }, 520).map(f('00000', 7)); b.oleada(-105, [{ k: 'taladro', s: 0, carril: 0 }]);
  const lado = (ds: number, y: number, phase: number) => caja(ds, 100, -1, 1, y, { axis: 'x', amp: 7, shape: 'dwell', phase });
  lado(24, 0, 0); pasa(148).map([...f('00.00', 3), '0c.00']);
  trae(22, 100, -2, -0.3, -1); trae(142, 100, 0.3, 2, 1); celda(190, 9, -1.5); pasa(262, -1.5).map([...f('.000.', 2), ...f('00000', 3)]);

  // por dentro de la celosía de una grúa, cuesta arriba; en lo alto se cambia al otro brazo
  b.section('La pluma').curve({ pitch: 13, yaw: 0 }, 130).map([...f('00000', 2), ...f('.000.', 4), '.....', ...f('.00..', 4), '.....', ...f('..00.', 3), '..0c.', '.....', ...f('.00..', 3), '.000.']);
  b.wall(-345, 6, -1, -0.2, 4);
  b.curve({ pitch: -12 }, 170).curve({ pitch: -3, yaw: 6 }, 270).map([...f('.00..', 5), '.....', ...f('...00', 5), '...0c', '...00', '.....', ...f('xxx..', 3), '.....', ...f('..xxx', 3), '.....', ...f('00000', 2)]);

  b.section('El gancho', true).curve({ pitch: 0, yaw: -20, roll: -12 }, 90).map([...f('00000', 5)]).curve({ yaw: 0, roll: 0 }, 90).map([...f('00000', 2), ...f('.000.', 3)]);
  b.control(-60);

  // la grúa: el suelo es continuo y no se ve; el contenedor va con la nave (src/decorado/w2l2.ts)
  b.section('La grúa'); const L = 880; b.put(0, L, -1, 1, { th: 1.2 }).propio = true;
  // barandilla: con sus cables, hasta seis metros: arrimarse cuesta escudo, no la vida
  for (const d of [-1, 1]) { const q = b.put(44, L - 84, 0, 0, { y: b.y + 6, th: 6.3, role: 'wall' }); q.x0 = d < 0 ? -10 : 9; q.x1 = d < 0 ? -9 : 10; q.propio = true; }
  { const k = b.keys[b.keys.length - 1]!, s = b.s; b.keys.push({ ...k, s: s + 50 }, { s: s + 130, yaw: 0, pitch: 11, roll: 0 }, { s: s + 340, yaw: 0, pitch: 11, roll: 0 }, { s: s + 430, yaw: -20, pitch: 8, roll: -14 }, { s: s + 490, yaw: -10, pitch: 7, roll: 0 }, { s: s + 570, yaw: 36, pitch: 6, roll: 20 }, { s: s + 740, yaw: 36, pitch: 4, roll: 20 }, { s: s + 860, yaw: 0, pitch: 0, roll: 0 }); }
  cuelga(190, 10, -1, -1, 0.4, 9); cuelga(300, 10, 1, 1, 0.4, 9); cuelga(410, 3, -1, 1, 0, 1.2); cuelga(530, 10, -1, -1, 0.4, 9); cuelga(530, 10, 1, 1, 0.4, 9); cuelga(655, 10, -1, 0, 0.4, 9); cuelga(805, 3, 0, 1, 0, 1.2);
  celda(340, -6, 0, false); celda(535, 0, 0, false); pasa(L);

  // el juguete, dos: el montacargas cede en cuanto se pisa y baja ocho metros contigo; saltando a tiempo se cogen los pisos de los lados. Abajo, peralte a la izquierda
  b.section('El piso alto').curve({ pitch: -7, yaw: 0 }, 160).curve({ pitch: 5 }, 330).map([...f('00000', 4)]); b.control(-40);
  b.put(18, 134, -1, 1, { trigger: { type: 'losa', dist: 4, dur: 1.7, dy: 8.4, delay: 6 } }); for (const d of [-1, 1]) { alto(130, 100, d < 0 ? -2.3 : 1.6, d < 0 ? -1.6 : 2.3, -2); celda(185, d * 12, -2); }
  pasa(156, -8.6).map([...f('00000', 7)]); b.control(-125); b.oleada(-65, [{ k: 'embestida', s: 0, lado: -1 }]); b.curve({ yaw: -20, roll: -15, pitch: -4 }, 130).map(['.....', ...f('00.00', 3), '.....', ...f('0..00', 3), '.....', ...f('.000.', 3), '.....', ...f('..000', 3), ...f('00000', 2)]);

  // el gran momento: todo recto; lo que se ve venir es la grúa. Dentro, dos cambios de lado con un salto cada uno
  b.section('El brazo').curve({ yaw: 0, roll: 0, pitch: -3 }, 90); BRAZO.pie = b.s + 100; BRAZO.at = b.s + 230;
  b.map([...f('00000', 6), ...f('.0000', 6), ...f('.00..', 4), '.....', ...f('...00', 4), '...0c', '.....', ...f('.000.', 4), ...f('00000', 3)]);

  // remate: caída al dique y lo aprendido, seguido
  PROA.s = b.s + 760; PROA.a = b.s + 130; PROA.z = b.s + 560; b.section('El dique seco').curve({ pitch: -20, yaw: 0, roll: 0 }, 110).curve({ pitch: -2 }, 300).map(f('...00', 3)); pasa(34).map([...f('00...', 7), '0c...', ...f('00000', 3)]); b.control(-30); b.oleada(-100, [{ k: 'taladro', s: 0, carril: -1 }]);
  caja(28, 102, -1, 1, -4.6, { amp: 3.6, phase: 0.5 }); alto(170, 80, -1, 1, 0); celda(210, 0, 0);
  pasa(134, -11.4).curve({ pitch: 6 }, 420).map(f('00000', 9)); b.crane(-125, 0, { amp: 1.4, beats: 8, h: 5, len: 8 });
  lado(24, 0, 0); pasa(148).map([...f('00.00', 2), '.....', ...f('00...', 3), '.....', ...f('..00.', 3), '.....', ...f('00...', 3), '.....', ...f('...00', 3), '.....', ...f('.00..', 3), '.....', ...f('..000', 3), '.....']);
  b.section('Meta', true).curve({ pitch: 0, yaw: 0 }, 120).map(f('00000', 10));
  for (const [a, z] of [['La pluma', 'El gancho'], ['El gancho', 'El piso alto'], ['El dique seco', 'Meta']]) { const s = (n: string) => b.sections.find((q) => q.name === n)!.s; b.claros.push([s(a!) - (a === 'La pluma' ? -20 : 40), s(z!) + 60]); } // justo antes de la pluma va la puerta de mejora
  b.claros.push([BRAZO.pie - 200, BRAZO.pie + BRAZO.largo + 60]); // dentro del brazo no hay más arcos que los suyos
  b.claros.push([1090, 1110], [1510, 1530]); // un grupo de aros de cada dos
  const lv = b.build(); lv.sinGesta = true; return lv;
}
export default mapa;
