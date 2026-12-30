// Banco de pruebas del escudo: brasas que lo gastan, muros que rozar y franjas azules que lo llenan. Fuera de la lista; se abre con ?nivel=22.
import { Kit } from './kit.ts';
export function escudoPrueba() {
  const b = new Kit({ id: 'escudo', world: 0, index: 1, name: 'Banco del escudo', hint: 'La franja azul rellena el escudo mientras la pisas.', g: 38, bpm: 120 }), f = (r: string, n: number) => Array<string>(n).fill(r);
  b.section('Salida').map(f('00000', 14));
  b.section('Brasas').map(f('0bbb0', 9)).map(f('00000', 6));
  b.section('Franja azul').curve({ yaw: 8 }, 160).map([...f('00000', 6), ...f('000ss', 5), ...f('00000', 8)]);
  b.section('Muros').curve({ yaw: 0 }, 160).map(['00000', '#0000', ...f('00000', 3), '0000#', ...f('00000', 3), '00#00', ...f('00000', 6)]);
  b.section('Franja alta').map([...f('0000.', 3), ...f('000.S', 6), ...f('00000', 12)]);
  return b.build();
}
