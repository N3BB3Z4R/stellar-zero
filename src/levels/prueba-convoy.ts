// Muestra en gris de El Convoy (mundo 10): saltar entre vehículos en marcha y elegir fila. Fuera de la lista; se abre con ?nivel=27.
import { Kit } from './kit.ts';
export function convoyPrueba() {
  const b = new Kit({ id: 'convoy', world: 9, index: 0, name: 'El Convoy (muestra)', hint: 'Elige fila mirando dos vehículos más allá. Los paneles avisan de quién se va a mover.', g: 38, bpm: 144, m2: true, canta: 9 });
  const L = -1, R = 1;
  b.section('Subir').barcaza(220, false);
  // quietos entre sí: los techos y pasar de una fila a otra
  b.section('Dos filas');
  b.camion(26, L, 'caja', 124, { celda: true }).camion(178, L, 'plataforma', 132).camion(332, L, 'cisterna', 118).camion(474, L, 'caja', 166);
  b.camion(26, R, 'plataforma', 174).camion(226, R, 'cisterna', 114).camion(362, R, 'caja', 138, { celda: true }).camion(528, R, 'plataforma', 112);
  b.s += 668; b.barcaza();
  // la izquierda se escapa: quien duda, a la derecha
  b.section('Acelera');
  b.camion(24, L, 'caja', 126).acelera(174, L, 'cisterna', 116, 36).camion(360, L, 'caja', 160, { celda: true });
  b.camion(24, R, 'plataforma', 166).camion(212, R, 'caja', 138).camion(378, R, 'plataforma', 142);
  b.s += 548; b.barcaza();
  // la derecha se acerca y es la fácil, hasta que hay que salir de ella
  b.section('Se descuelga');
  b.camion(24, L, 'cisterna', 126).camion(176, L, 'plataforma', 134).camion(332, L, 'caja', 140, { celda: true });
  b.camion(24, R, 'caja', 116).descuelga(190, R, 'plataforma', 130, 40, { carga: 0 }).camion(345, R, 'cisterna', 135);
  b.s += 500; b.barcaza();
  b.section('Cruza');
  b.camion(24, L, 'caja', 136).camion(386, L, 'caja', 134).camion(24, R, 'plataforma', 126).cruza(178, R, 'plataforma', 182, { carga: 0 }).camion(386, R, 'cisterna', 134);
  b.s += 548; b.barcaza();
  // el de la izquierda se cae por delante: esa fila se queda sin suelo
  b.section('Desenganche');
  b.camion(24, L, 'plataforma', 146).suelta(192, L, 'caja', 138, { seg: 4.9, aviso: 2.7 }).camion(356, L, 'plataforma', 124);
  b.camion(24, R, 'cisterna', 116).camion(166, R, 'plataforma', 134).camion(322, R, 'caja', 148, { celda: true });
  b.s += 498; b.barcaza();
  // tres dudas seguidas, sin fila buena clara
  b.section('Rematar');
  b.camion(24, L, 'caja', 106).acelera(152, L, 'cisterna', 118, 36).suelta(340, L, 'plataforma', 130, { carga: 0 }).acelera(496, L, 'plataforma', 114, 34, { carga: 0, celda: true });
  b.camion(24, R, 'plataforma', 126).descuelga(200, R, 'plataforma', 120, 36, { carga: 0 }).camion(346, R, 'cisterna', 144).suelta(512, R, 'caja', 130, { seg: 4.9, aviso: 2.7 });
  b.s += 672; b.section('Meta', true).barcaza(320, false);
  return b.build();
}
