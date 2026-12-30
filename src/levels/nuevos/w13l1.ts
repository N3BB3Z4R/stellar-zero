// Mar de la Tranquilidad (w13l1): «en cada borde vuelas». El juguete es el cráter: se sube por la pared, se sale por el borde y se cae dentro del siguiente. Sale suelto, en ese, a elegir, sin fondo, recién abierto por un meteorito y, al final, cuatro seguidos sin suelo abajo.
// La Tierra queda siempre delante en los vuelos: el rumbo se va a la izquierda y vuelve a cero antes de cada borde grande.
//   0 Huella            dos saltos lentos sobre el polvo: así se vuela aquí. Al lado, la bandera, las pisadas y el módulo. Cinco carriles, llano
//   1 Cráter amable     paredes bajas; las celdas suben solas por la de fuera. Se sale rodando
//   2 Primer borde      el primer vuelo, por encima del módulo. Quien falla aprende que por el fondo se vuela poco
//   3 La ese            la curva cambia a mitad: hay que cruzar de pared a pared, con una piedra en medio
//   5 Mar de basalto    losas en diagonal que se hunden; dos carriles, salto a tiempo
//   6 Sin fondo         falta el suelo de abajo: aquí se aprende a vivir en la pared
//   7 Calma             tres segundos de silencio; cae el primero, lejos
//   8 Lluvia de meteoritos  delante no hay nada: cada golpe abre el cráter donde vas a caer. Luego caen dos juntos y en el aire se elige: ancho y manso, o estrecho, hondo y con celdas
//   8b El golpe grande  uno de ciento veinte metros, en ese, con la pared de treinta y seis
//   9 Cuatro bordes     estrechos, sin fondo, cada uno al otro lado
import { Kit, caida } from './../kit.ts';
import type { Trigger } from '../../sim/types.ts';
/** Un golpe: dónde cae (metro, lado y altura), ancho del cráter que abre y metro de la nave en que toca suelo. */
export interface Golpe { s: number; x: number; y: number; r: number; en: number; pista: boolean; /** Cuánto más grandes que lo normal son la piedra y el polvo. */ f: number }
/** Lo que el decorado necesita saber del trazado. */
export const MAR = { golpes: [] as Golpe[], modulo: 0, calma: 0, gran: 0, mar: 0, fondo: 0, bordes: 0, meta: 0 };
/** Trozos de media caña en vez del suelo entero: desde, metros, y de qué a qué lado, de -1 a 1. */
type Trozo = [ds: number, len: number, u0: number, u1: number, trigger?: Trigger];

function mapa() {
  const b = new Kit({ id: 'w13l1', world: 12, index: 0, name: 'Mar de la Tranquilidad', hint: 'Sube por la pared y sal por el borde: cuanto más alto, más lejos vuelas.', g: 12, bpm: 96, m2: true });
  /** Cambia el suelo del último cráter (su tramo llano, no la rampa) por trozos. */
  const parte = (L: Trozo[]) => {
    const n = b.crateres.length - 1, q = b.crateres[n]!, i = b.blocks.findIndex((k) => k.crater === n), m = b.blocks[i]!, s = b.s, y = b.y; b.s = 0;
    const nuevos = L.map(([ds, len, u0, u1, trigger]) => { const k = b.put(q.s0 + ds, len, 0, 0, { y: m.y0, trigger: trigger ?? m.trigger }); k.x0 = q.cx + u0 * q.W; k.x1 = q.cx + u1 * q.W; k.crater = n; return k; });
    b.blocks.splice(b.blocks.indexOf(nuevos[0]!), nuevos.length); b.blocks.splice(i, 1, ...nuevos); b.blocks.forEach((k, j) => { k.id = j; }); b.s = s; b.y = y;
  };
  const DIST = 440, cae = (dist = DIST): Trigger => ({ type: 'arrive', dist, dur: 0.55, from: [0, -70] });
  MAR.golpes = []; const golpe = (r: number, dist = DIST, f = 1, k = 0.4) => { const q = b.crateres[b.crateres.length - 1]!; MAR.golpes.push({ s: q.s0 + (q.s1 - q.s0) * k, x: q.cx, y: q.y, r, en: q.s0 - dist, pista: true, f }); };
  const lejano = (en: number, ds: number, x: number, r: number) => MAR.golpes.push({ s: en + ds, x, y: b.y, r, en, pista: false, f: 1 });

  b.section('Huella').floor(150, -2, 2).gap(60).floor(110, -1, 2).cell(-50, 1);
  b.section('Cráter amable').crater(380, { giro: -16, W: 42, H: 15, f: 10, sal: 110 }).enCrater(140, 0.42).enCrater(200, 0.58).enCrater(260, 0.68).roca(175, 0, 16, 4).roca(270, 0.12, 18, 4); b.floor(100, -7, 7).control(-80);
  b.section('Primer borde').crater(350, { giro: 21, W: 38, H: 18 }).enCrater(190, -0.62).enCrater(270, -0.72).roca(165, 0, 18, 5).roca(255, -0.2, 16, 5).gap(130, -4); MAR.modulo = b.s - 60;
  // cruzar de una pared a la otra: la piedra cierra el fondo justo donde cambia la curva
  { const L = 490, s = b.s; b.section('La ese').curve({ yaw: 21 }, 90); b.s = s + 210; b.curve({ yaw: -22 }, 90); b.s = s + L - 80; b.curve({ yaw: 0 }, 80); b.s = s; b.crater(L, { W: 44, H: 20 }).enCrater(200, -0.66).roca(150, 0.15, 12, 4).roca(310, -0.75, 8, 3).roca(385, 0.05, 16, 5).enCrater(390, 0.72).control(-L + 90).gap(140, -5); }
  // losas en diagonal: se cae a un lado y se sale por el otro
  MAR.mar = b.s; b.section('Mar de basalto').curve({ yaw: -13 }, 120).floor(300, -13, 13).control(-200).gap(90).floor(170, -2.5, 2.9, { trigger: caida(2.2) }).cell(-60, 1.6).gap(100).floor(210, -2.9, -0.4, { trigger: caida(2.2) }).cell(-70, -1.6, 1, true).gap(50, -2).curve({ yaw: 0 }, 60);
  MAR.fondo = b.s; b.section('Sin fondo').crater(400, { giro: 20, W: 40, H: 20 }).enCrater(190, -0.6).enCrater(280, -0.68).roca(235, -0.92, 9, 4); parte([[0, 175, -1, 1], [175, 90, -1, -0.22], [175, 90, 0.22, 1], [265, 90, -1, -0.26], [265, 90, 0.34, 1]]); b.gap(130, -4);
  MAR.calma = b.s; b.section('Calma', true).floor(360, -11, 11).control(-120); lejano(MAR.calma - 60, 520, -210, 40);
  // el camino no existe hasta que cae
  b.gap(100, -4).section('Lluvia de meteoritos').crater(360, { cx: -20, giro: -14, W: 32, H: 16, trigger: cae(330) }).enCrater(230, 0.55).roca(280, 0, 14, 4); golpe(32, 330); b.gap(110, -4);
  b.crater(400, { cx: -46, giro: 14, W: 44, H: 16, sale: 4, avanza: false, trigger: cae() }).enCrater(210, -0.5).roca(290, -0.1, 14, 5); golpe(44); b.crater(400, { cx: 33, W: 31, H: 24, f: 4, ent: 160, sale: 4, trigger: cae() }).enCrater(200, -0.66, 1, true).enCrater(290, -0.74, 1, true).roca(250, 0, 12, 5); golpe(31); b.gap(130, 6).floor(260, -13, 13).control(-90); lejano(b.s - 700, 560, 190, 46); lejano(b.s - 500, 620, -240, 52);
  { const L = 650; b.section('El golpe grande').curve({ pitch: -2 }, 160).gap(90, -3); const s = b.s; MAR.gran = s; b.curve({ yaw: -19 }, 110); b.s = s + 290; b.curve({ yaw: 24 }, 110); b.s = s + L - 90; b.curve({ yaw: 0, pitch: 0 }, 90); b.s = s; b.crater(L, { W: 62, H: 36, f: 10, ent: 220, sale: 6, trigger: cae(390) }).enCrater(250, 0.6).enCrater(330, 0.7, 1, true).roca(370, 0, 26, 9).roca(490, 0.1, 22, 7).enCrater(500, -0.66).enCrater(570, -0.74, 1, true); golpe(62, 390, 1.9, 0.22); b.gap(170, -6); }
  // Ojo con `ent`: si se cae en la pared mientras aún se levanta, la cuesta lanza la nave hacia arriba. Con 24 m en 100 se volaba kilómetro y medio, por encima del golpe grande.
  // cuatro bordes: sin suelo abajo. Se cae en la pared de fuera o no se cae en ningún sitio
  MAR.bordes = b.s; b.section('Cuatro bordes');
  // cada uno está corrido hacia el lado por el que se sale del anterior: se cae ya en la pared buena y no hay que cruzar el hueco
  const borde = (len: number, giro: number, cx: number, W: number, H: number, hueco: number, ulti = false) => { b.crater(len, { giro, cx, W, H, sale: ulti ? 7 : 4, ent: 120 }); parte([[0, hueco, -1, 1], [hueco, len - 45 - hueco, -1, -0.27], [hueco, len - 45 - hueco, 0.27, 1]]); };
  borde(480, -13, 0, 44, 21, 330); b.enCrater(300, 0.6).control(-390).gap(90, 4);
  borde(320, 23, 44, 40, 20, 130); b.enCrater(180, -0.62).roca(215, -0.42, 9, 4).gap(90, 4);
  borde(320, -20, 0, 38, 20, 120); b.roca(215, 0.75, 9, 4).gap(90, 4);
  borde(340, 23, 42, 37, 20, 120, true); b.enCrater(240, -0.6, 1, true).roca(205, -0.45, 9, 4).gap(150, 0);
  MAR.meta = b.s; b.section('Meta', true).floor(320, -10, 10);
  // tres ataques, lejos del golpe grande: el suelo de la mar, y dos barridos al que va por el fondo y no por la pared
  b.oleada(-b.s, [{ k: 'taladro', s: MAR.mar + 150, carril: 0 }, { k: 'embestida', s: MAR.fondo + 135, lado: 1 }, { k: 'embestida', s: MAR.bordes + 235, lado: -1 }]);
  const lv = b.build(); lv.sinCarguero = true; return lv; // el carguero rojo tapaba el golpe grande y la Tierra
}
export default mapa;
