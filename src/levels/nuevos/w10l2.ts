// Desenganche (w10l2): el tren se parte y tienes un segundo. Paso de montaña de noche, con luna, nieve, túnel y puente. Dos mercancías en vías paralelas; se corre por los techos, del furgón de cola a la locomotora. Lo pinta entero src/decorado/w10l2.ts, en curva y con el paisaje corriendo.
//  metro  nombre                  con los dedos                                             lo que se ve                                              ancho · altura
//     0   El furgón de cola       pasar de techo en techo, sin prisa                        los dos trenes enteros, serpenteando por delante           25 y dos filas de 7 · 0
//   680   Se suelta               chispas: un segundo para saltar al de al lado             el vagón que pisabas se queda atrás y vuelca               dos filas · 0
//  1770   Dos pisos               rampa, viga de un solo vagón y salto a los de abajo       la cuesta del puerto, el vacío a los dos lados             7 · +4,6 y vuelta a 0
//  2420   El túnel                rodar o saltar poco: el techo está a seis metros          la montaña se traga el tren; lámparas, cargas, media vía que se cae    25, luego 12 · baja 60 m
//  3330   La herradura            elegir fila en plena curva, con vehículos que se mueven   media vuelta colgada de la pared; el puente entero, enfrente          dos filas, tumbadas
//  4340   Silencio                nada: mirar                                               el puente, de lado a lado del cañón                        25
//  4590   El puente               seguir los que quedan planos; las rampas lanzan           el puente se hunde 26 m con los dos trenes, plegándose como un acordeón  dos filas · 0 a −26
//  5400   El río                  lomos de cisterna, impulso y cambio de lado, muy deprisa  el fondo del cañón, a ras de agua                          5,5 · −26
//  6140   Tres desenganches       el que pisas se suelta: izquierda, derecha, izquierda     cuesta arriba hacia la locomotora, vagones cayendo         dos filas, y arriba
//  7460   La locomotora           llegar                                                    la chimenea, el faro y el claro de luna al final           25
// Quien falla aprende: las chispas se ven antes de subir; en el vagón malo se está un segundo, no dos. La línea rápida son las cisternas y los techos lisos, que casi siempre son los que se sueltan.
import { Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';
import type { Clase, Vagon } from '../../sim/vagon.ts';

type F = -1 | 1;
/** Un vagón de la fila: clase, metros y qué hace. */
type V = [Clase, number, (Partial<Vagon> & { carga?: -1 | 0 | 1; celda?: boolean; hueco?: number })?];
const C: Clase = 'caja', P: Clase = 'plataforma', Z: Clase = 'cisterna';
/** Se queda atrás un segundo después de subirse. */
const suelta = (o: V[2] = {}): V[2] => ({ k: 'suelta', seg: 2.2, aviso: 3.2, ...o });
/** Se ha ido antes de que llegue nadie: esa fila se queda sin suelo. */
const cae = (o: V[2] = {}): V[2] => ({ k: 'suelta', seg: 5, aviso: 2.7, ...o });

/** Las dos filas desde el cursor; el último vagón de la corta se estira hasta empatar. Avanza y deja sitio para el que ocupe las dos. */
function filas(b: Kit, izq: V[], der: V[], hueco = 26, /** detrás de otras dos: el hueco ya está puesto */ sigue = false) {
  if (sigue) b.s -= hueco;
  const largo = (l: V[]) => l.reduce((a, q) => a + (q[2]?.hueco ?? hueco) + q[1], 0), T = Math.max(largo(izq), largo(der));
  for (const [f, l] of [[-1, izq], [1, der]] as [F, V[]][]) { let s = 0; const falta = T - largo(l); l.forEach(([c, n, o = {}], i) => { const { hueco: h, ...r } = o; s += h ?? hueco; const m = n + (i === l.length - 1 ? falta : 0); b.camion(s, f, c, m, r); s += m; }); }
  b.s += T + hueco;
}
/** Media vía del túnel: se rueda de una mitad a la otra. */
function media(b: Kit, ds: number, f: F, len: number, o: Partial<Vagon> = {}) { const q = b.put(ds, len, 0, 0); q.x0 = f < 0 ? -12.5 : 0; q.x1 = f < 0 ? 0 : 12.5; if (o.k) { q.vagon = b.vagones.length; b.vagones.push({ clase: 'plataforma', s0: q.s0, s1: q.s1, x0: q.x0, x1: q.x1, y: q.y0, bloques: [q.id], seg: 3.4, aviso: 1.4, dur: 1.5, d: 0, ...o }); } }

/** Vagones del puente, de 34 m: `=` plano, `.` plegado, `/` rampa. Fila izquierda y derecha. */
export const PUENTE = { s0: 0, paso: 34, dy: 26, dur: 6.5, izq: '====...===..==/.==...===', der: '======..====...====/..==' };

/** ¿El hueco `i` de la fila está detrás de una rampa? */
export const pozo = (fila: string, i: number) => { while (fila[i] === '.') i--; return fila[i] === '/'; };
/** Lo que hay que pintar: cada vagón con su sitio y, si se mueve, su número en `lv.vagones`. */
export interface Coche { clase: Clase | 'ancho'; s0: number; s1: number; x0: number; x1: number; y0: number; y1: number; vagon?: number }
export const TREN: Coche[] = [], TUNEL = { s0: 0, s1: 0 };

export default function mapa(): Level {
  TREN.length = 0;
  const b = new Kit({ id: 'w10l2', world: 9, index: 1, name: 'Desenganche', hint: 'Si saltan chispas del enganche, tienes un segundo: cambia de tren.', g: 38, bpm: 144, m2: true });
  const ancho = (n: number, control = true, up = 0) => { const q = b.put(0, n, 0, 0, { up }); q.x0 = -12.5; q.x1 = 12.5; TREN.push({ clase: 'ancho', s0: q.s0, s1: q.s1, x0: -12.5, x1: 12.5, y0: q.y0, y1: q.y1 }); if (control) b.control(24); b.s += n; b.y += up; };

  b.section('El furgón de cola').curve({ yaw: 5, pitch: -3 }, 120).curve({ pitch: 2 }, 420); ancho(200, false);
  filas(b, [[C, 130], [P, 126, { celda: true }], [Z, 120]], [[P, 150], [Z, 116], [C, 112]]);

  b.section('Se suelta').curve({ yaw: -7, pitch: 0 }, 160); ancho(150);
  filas(b, [[P, 110], [C, 140, suelta({ celda: true })], [P, 124]], [[C, 130], [P, 150, { carga: 0 }], [Z, 110]]);
  b.curve({ yaw: 6, pitch: 3 }, 200);
  filas(b, [[C, 118], [Z, 130], [C, 120]], [[Z, 120], [C, 140, suelta()], [P, 110, { celda: true }]], 26, true);

  b.section('Dos pisos').curve({ yaw: 0, pitch: 5 }, 120); ancho(90); ancho(60, false, 4.6);
  { const c = (ds: number, n: number, x: number, w = 7) => { const q = b.put(ds, n, 0, 0); q.x0 = x - w / 2; q.x1 = x + w / 2; q.lvl = 1; TREN.push({ clase: 'caja', s0: q.s0, s1: q.s1, x0: q.x0, x1: q.x1, y0: q.y0, y1: q.y0 }); }; c(24, 120, -4); c(170, 110, 4); c(306, 70, -4, 6); b.cell(214, 4 / 6); b.s += 376; }
  b.curve({ yaw: -5, pitch: -4 }, 150); b.gap(24, -4.6);
  ancho(100, false);

  b.section('El túnel').curve({ yaw: 5, pitch: -7 }, 160); b.control(-90); const t0 = b.s, y0 = b.y;
  // sin huecos que saltar: cargas a los lados y, después, media vía que se cae
  b.m('00000*2 ###00 00000*5 00### 00000*5 ##0## 00000*4 0###0 00000');
  media(b, 0, -1, 130); media(b, 0, 1, 130, { k: 'suelta', seg: 3.4, aviso: 2.6 }); media(b, 130, -1, 120); b.s += 250; media(b, -90, 1, 90);
  media(b, 0, 1, 170); media(b, 0, -1, 130, { k: 'suelta', seg: 3.4, aviso: 2.6 }); b.s += 170; media(b, -40, -1, 40);
  // la boca, a 120 m: quien llega volando desde las vigas ya ha caído. Con 100 m de grueso no es suelo: nadie corre por el tejado
  b.put(-(b.s - t0) + 120, b.s - t0 - 120, -2, 2, { y: y0 + 106.6, th: 100, role: 'roof' }).propio = true; TUNEL.s0 = t0 + 120; TUNEL.s1 = b.s; ancho(70, false);

  b.section('La herradura').curve({ yaw: 21, pitch: -1, roll: 9 }, 160); ancho(120);
  filas(b, [[P, 120], [C, 110, { k: 'acelera', d: 38 }], [C, 100, cae()], [P, 110, { celda: true }]], [[C, 90], [P, 150, { carga: 0 }], [Z, 110, suelta()], [C, 90]]);
  filas(b, [[C, 130, suelta()], [Z, 124, { celda: true }]], [[P, 130, { k: 'descuelga', d: 34, carga: 0 }], [C, 130]], 26, true);

  b.section('Silencio', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 180); ancho(250);

  b.section('El puente'); PUENTE.s0 = b.s; const { paso, dy, dur } = PUENTE;
  for (const [f, fila] of [[-1, PUENTE.izq], [1, PUENTE.der]] as [F, string][]) [...fila].forEach((c, i) => { if (c === '.') {
    // los plegados cierran su fila, salvo los que van detrás de una rampa, que caen y se vuelan
    if (!pozo(fila, i)) { const w = b.put(i * paso + 5, paso - 10, 0, 0, { y: b.y + 7, th: 7, role: 'wall', trigger: { type: 'losa', dist: i * paso + 45, dur, dy, delay: 30 } }); w.x0 = f < 0 ? -9.6 : 2.4; w.x1 = f < 0 ? -2.4 : 9.6; w.propio = true; } return; }
    const q = b.put(i * paso, paso, 0, 0, { up: c === '/' ? 4.4 : 0, trigger: { type: 'losa', dist: i * paso + 40, dur, dy, delay: 30 } }); q.x0 = f < 0 ? -10 : 2; q.x1 = f < 0 ? -2 : 10; q.propio = true; });
  b.s += PUENTE.izq.length * paso; b.y -= dy;

  b.section('El río').curve({ yaw: -13, pitch: -2, roll: -8 }, 160); ancho(160);
  filas(b, [[Z, 130, { hueco: 26 }], [Z, 120, { hueco: 150 }], [C, 100, { hueco: 26 }]], [[P, 110, { hueco: 26 }], [Z, 130, { hueco: 26, celda: true }], [P, 130, { hueco: 26 }]]);
  b.curve({ yaw: 4, roll: 0, pitch: 3 }, 200);

  b.section('Tres desenganches').curve({ yaw: 9, pitch: 5, roll: 4 }, 200); ancho(140);
  filas(b, [[C, 104, suelta()], [P, 112, { carga: 0 }], [C, 104, suelta()], [C, 100, cae()]], [[P, 116, { carga: 0 }], [C, 100, suelta()], [P, 120, { carga: 0 }], [Z, 104, { celda: true }]]);
  ancho(70);
  filas(b, [[C, 90, cae()], [Z, 110, suelta({ celda: true })], [C, 96, cae()], [C, 90]], [[P, 104, { carga: 0 }], [C, 100, cae()], [C, 104, suelta()], [C, 100, cae()]]);

  b.section('La locomotora', true).curve({ yaw: 0, pitch: 0, roll: 0 }, 200); ancho(260, false);
  // los que no se mueven son pista corriente; los demás van aparte
  const todos = b.vagones, mueven = b.vagones.map((v) => !!v.k), nuevo = new Map<number, number>(); let n = 0; mueven.forEach((k, i) => { if (k) nuevo.set(i, n++); });
  for (const q of b.blocks) if (q.vagon !== undefined) { const k = nuevo.get(q.vagon); if (k === undefined) delete q.vagon; else { q.vagon = k; q.propio = true; } } b.vagones = b.vagones.filter((_, i) => mueven[i]);
  let j = 0; for (const v of [...todos]) { const k = mueven[j++]; TREN.push({ clase: v.clase === 'barcaza' ? 'ancho' : v.clase, s0: v.s0, s1: v.s1, x0: v.x0, x1: v.x1, y0: v.y, y1: v.y, vagon: k ? nuevo.get(j - 1) : undefined }); }
  return Object.assign(b.build(), { sinGesta: true });
}
