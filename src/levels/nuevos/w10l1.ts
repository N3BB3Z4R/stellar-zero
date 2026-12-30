// Cola (w10l1): vas saltando de camión en camión a ciento y pico, desde el último de la cola, y una grúa se lleva por los aires el que pisas.
// Guion. El convoy está quieto en metros; las alturas, sobre la plataforma baja. Ancho: cada fila, de 5,5 a 10 m; las barcazas, 25.
//   La cola       los dos primeros respiros y tres parejas quietas: saltar de techo en techo y pasar de fila                       0 a 2 m
//   Trampolín     juguete, primera vez: el lanzacoches acelera, sube y te tira por encima de un camión entero                       de 5 a 2 m
//   Acelera       verde: el de la izquierda se escapa                                                                              0 a 2 m
//   El Arca       un transporte del tamaño de un barco lleva el portón bajado: se sube por él, se cruza la bodega por entre escotillas abiertas a la carretera y se sale por la proa, 16 m más arriba
//   Los castillos techos de contenedores apilados a 14 m: rojo, se te viene encima; se baja a escalones y uno se desengancha
//   Cruza         ámbar: el camión se cambia de fila contigo encima. Y el lanzacoches, segunda vez, más largo
//   La grúa       engancha el camión que pisas y lo sube 30 m; se sigue por contenedores colgados que se sueltan al pisarlos y por la pluma. El convoy pasa por debajo: quien se cae de lo alto cae en otro camión
//   El salto      juguete, tercera vez: de la punta de la pluma a la barcaza, 40 m más abajo
//   Bajo el Arca  el gran momento: el Arca vuelve por detrás, a caballo de la pista, y pasa por encima; una barrera, un salto y una elección entre sus ruedas
//   Tres dudas    tres parejas en que se mueven los dos: sin fila buena clara
import { caida, Kit } from '../kit.ts';
import type { Level } from '../../sim/types.ts';

const L = -1, R = 1;
/** Los que se mueven a lo largo acaban de moverse 1,7 s antes de llegar a ellos: cuando hay que decidir, ya están quietos. */
const PRONTO = { seg: 4.6, aviso: 1.5, dur: 1.4 };
/** Metros que dibuja src/decorado/w10l1.ts. */
export const SITIOS = { arca: 0, arcaFin: 0, iza: 0, izaFin: 0, cuelgan: [] as [number, number, number][], pluma: 0, plumaFin: 0, /** metro en que la panza del Arca alcanza a la nave */ bajo: 0, rampas: [] as { s0: number; s1: number; x0: number; x1: number; y: number; up: number }[] };

class Cola extends Kit {
  /** Deja puesto un giro de pista a `ds` metros del cursor, sin moverlo. */
  tuerce(ds: number, a: { yaw?: number; pitch?: number; roll?: number }, en: number) { const s = this.s; this.s += ds; this.curve(a, en); this.s = s; return this; }
  /** Lanzacoches: impulso y una cuesta de 50 m al final que tira la nave. `up`, lo que sube. */
  rampa(ds: number, fila: -1 | 1, len: number, up = 5) {
    this.camion(ds, fila, 'plataforma', len, { carga: 0 }); const v = this.vagones[this.vagones.length - 1]!, B = v.bloques.map((i) => this.blocks[i]!), s = v.s0, corta = [[0, len - 104], [len - 104, len - 60], [len - 60, len - 50], [len - 50, len]];
    B.forEach((b, i) => { b.s0 = s + corta[i]![0]!; b.s1 = s + corta[i]![1]!; b.surf = i === 1 ? 'impulso' : 'normal'; }); B[3]!.y1 += up; SITIOS.rampas.push({ s0: B[3]!.s0, s1: B[3]!.s1, x0: v.x0, x1: v.x1, y: v.y, up }); return this;
  }
  /** Barrera en el último vehículo, a `d` metros de su cola: a lo ancho (se salta) o solo la mitad de un lado. */
  valla(d: number, lado: -1 | 0 | 1 = 0, h = 1.7) { const n = this.vagones.length - 1, v = this.vagones[n]!, w = this.put(0, 3, 0, 0, { y: v.y + h, th: h, role: 'wall' }), m = (v.x0 + v.x1) / 2; w.s0 = v.s0 + d; w.s1 = w.s0 + 3; w.x0 = lado > 0 ? m : v.x0; w.x1 = lado < 0 ? m : v.x1; w.vagon = n; v.bloques.push(w.id); return this; }
}

export default (): Level => {
  const b = new Cola({ id: 'w10l1', world: 9, index: 0, name: 'Cola', hint: 'Mira dos camiones más allá: verde se va, rojo viene, ámbar cambia de fila.', g: 38, bpm: 144, m2: true, canta: 9 }); SITIOS.cuelgan = []; SITIOS.rampas = [];
  b.section('La cola').barcaza(230, false);
  b.camion(18, L, 'plataforma', 150, { carga: 0 }).camion(192, L, 'caja', 140, { celda: true });
  b.camion(18, R, 'plataforma', 170).camion(212, R, 'cisterna', 124);
  b.s += 354; b.barcaza(150);

  b.section('Trampolín'); b.tuerce(20, { yaw: 14, roll: 10 }, 200).tuerce(320, { yaw: 0, roll: 0 }, 200); // a derechas, ladeada
  b.rampa(20, L, 180).camion(318, L, 'caja', 190).valla(152);
  b.camion(20, R, 'caja', 140).camion(184, R, 'plataforma', 150).camion(358, R, 'cisterna', 150);
  b.s += 530; b.barcaza(150);

  b.section('Acelera');
  b.camion(22, L, 'caja', 120).acelera(168, L, 'cisterna', 122, 30, PRONTO).camion(352, L, 'caja', 170, { celda: true }).valla(118);
  b.camion(22, R, 'plataforma', 160).camion(206, R, 'caja', 136).camion(368, R, 'plataforma', 154);
  b.s += 542; b.barcaza(150);

  // el Arca: el portón es una cuesta de cinco carriles, dentro hay escotillas y carga, y otra cuesta saca a la proa
  b.section('El Arca'); b.gap(16); SITIOS.arca = b.s; b.floor(130, -2, 2, { up: 9 });
  b.m('00000*2 00.00*4 00...*2 ..... ...00*4 ..... 00...*3 0#... 00..0 ....0*2 .0000 00000');
  b.floor(110, -2, 2, { up: 7 }).floor(60, -2, 2); SITIOS.arcaFin = b.s; b.control(-52);

  b.section('Los castillos'); b.y = 14.5; b.tuerce(170, { yaw: -16, roll: -12 }, 200).tuerce(500, { yaw: 0, roll: 0 }, 200); // a izquierdas
  b.camion(28, L, 'caja', 116).camion(168, L, 'plataforma', 130).camion(322, L, 'caja', 140, { celda: true });
  b.camion(28, R, 'plataforma', 108).descuelga(188, R, 'plataforma', 140, 24, { carga: 0, ...PRONTO }).camion(343, R, 'cisterna', 125);
  b.s += 488; b.y = 6.5;
  b.camion(0, L, 'caja', 150).valla(104);
  b.camion(0, R, 'plataforma', 150, { celda: true });
  b.s += 172; b.y = 0; b.barcaza(190);

  b.section('Cruza'); b.tuerce(20, { pitch: -6 }, 200).tuerce(290, { pitch: 5 }, 200).tuerce(560, { pitch: 0 }, 160); // una vaguada: se ve la fila entera por debajo
  b.camion(22, L, 'caja', 136).camion(384, L, 'plataforma', 120);
  b.camion(22, R, 'plataforma', 126).cruza(176, R, 'plataforma', 182, { carga: 0 }).rampa(384, R, 176, 6);
  b.camion(526, L, 'caja', 130).camion(690, L, 'plataforma', 130).camion(690, R, 'caja', 170, { celda: true }).valla(120);
  b.s += 880; b.barcaza(170);

  // la grúa: el camión que se pisa sube 30 m en tres segundos; debajo sigue el convoy, en dos filas anchas
  b.section('La grúa'); b.gap(16); SITIOS.iza = b.s; const n = b.vagones.length, LARGO = 470, ALTO = 30; b.camion(0, R, 'plataforma', LARGO, { carga: 0 });
  { const v = b.vagones[n]!, c = [[0, 110], [110, 154], [154, 456], [456, 470]]; v.x0 = -7; v.x1 = 7; v.k = 'acelera'; v.d = 0; v.alza = ALTO; v.seg = 0.4; v.aviso = 0.8; v.dur = 2.9; v.bloques.forEach((i, k) => { const q = b.blocks[i]!; q.x0 = -7; q.x1 = 7; q.s0 = v.s0 + c[k]![0]!; q.s1 = v.s0 + c[k]![1]!; q.surf = k === 1 ? 'escudo' : 'normal'; }); 
    for (const [ds, lado] of [[190, -1], [262, 1], [334, -1], [400, 1]] as const) { const w = b.wall(ds, 9, 0, 0, 3).blocks.at(-1)!; w.x0 = lado < 0 ? -7 : 0.4; w.x1 = lado < 0 ? -0.4 : 7; w.vagon = n; v.bloques.push(w.id); } }
  b.s += LARGO; SITIOS.izaFin = b.s; const bajo = b.s;
  b.y = ALTO; for (const [i, k] of [-1.1, 0.9, -1.1, 0.9, 0].entries()) { b.gap(24); SITIOS.cuelgan.push([b.s, b.s + 68, k * 6]); b.floor(68, k, k, { w: 10, ...(i ? { trigger: caida(1.1) } : null) }); if (i === 1 || i === 3) b.cell(-24, k, 1, true); }
  b.gap(20); SITIOS.pluma = b.s; b.floor(110, 0, 0, { w: 9, up: 5 }).gap(20).floor(80, 0, 0, { w: 9, up: 4 }); SITIOS.plumaFin = b.s;
  { const s = b.s, y = b.y; b.s = bajo; b.y = 0; b.camion(40, L, 'plataforma', 215, { carga: 0 }).valla(190).camion(280, L, 'plataforma', 215, { carga: 0 }).valla(176, -1, 3.4).camion(520, L, 'plataforma', 172, { carga: 0 }).valla(130); b.camion(20, R, 'plataforma', 215, { carga: 0 }).valla(170, 1, 3.4).camion(260, R, 'plataforma', 215, { carga: 0 }).valla(120).camion(500, R, 'plataforma', 192, { carga: 0 }).valla(150, -1, 3.4); b.s = s; b.y = y; }
  b.section('El salto').gap(24); b.y = 0; b.barcaza(360, false); b.control(-160);

  // el Arca, por detrás y por encima: lo dibuja y lo mueve el decorado; la pista solo pide un salto, otro y un lado
  b.section('Bajo el Arca'); b.camion(22, L, 'caja', 160).camion(22, R, 'plataforma', 160, { carga: 0 }); b.s += 204;
  SITIOS.bajo = b.s + 236; b.barcaza(336, false).valla(150); b.gap(26); b.barcaza(250, false).valla(130, 1, 3.4);

  b.section('Tres dudas');
  b.camion(24, L, 'caja', 118).valla(76).acelera(156, L, 'cisterna', 130, 24, PRONTO).valla(98).suelta(344, L, 'plataforma', 130, { carga: 0, celda: true }).valla(80).camion(500, L, 'cisterna', 112).valla(58);
  b.camion(24, R, 'plataforma', 130).descuelga(198, R, 'plataforma', 126, 24, { carga: 0, ...PRONTO }).camion(330, R, 'cisterna', 146).valla(104).camion(500, R, 'caja', 112).valla(62);
  b.s += 636; b.section('Meta', true).barcaza(330, false);
  const lv = b.build(); lv.sinGesta = true; lv.libres = [[SITIOS.arca + 60, SITIOS.arcaFin + 70], [SITIOS.iza - 60, SITIOS.bajo + 460]]; return lv;
};
