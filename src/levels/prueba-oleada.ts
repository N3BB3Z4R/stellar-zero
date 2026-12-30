// Banco de pruebas de las oleadas: tres, una por clase de ataque y la última con dos juntos. Fuera de la lista; se abre con ?nivel=23.
import { Kit } from './kit.ts';
export function oleadaPrueba() {
  const b = new Kit({ id: 'oleada', world: 7, index: 2, name: 'Banco de oleadas', hint: 'La línea naranja del suelo dice por dónde van a atacar.', g: 38, bpm: 120, m2: true });
  b.section('Salida').m('00000*28 00c00 00000*21 .000.*4 00000*10 00c00 00000*17');
  b.section('Taladros').curve({ yaw: 5 }, 160).oleada(180, [{ k: 'taladro', s: 0, carril: 0 }, { k: 'taladro', s: 190, carril: -1 }, { k: 'taladro', s: 440, carril: 1 }]).m('00000*5 0c0c0 00000*26');
  b.section('Embestidas').curve({ yaw: -5 }, 160).oleada(260, [{ k: 'embestida', s: 0, lado: 1 }, { k: 'embestida', s: 400, lado: -1 }]).m('00000*5 0c0c0 00000*18 00c00 00000*21');
  b.section('Barreras').curve({ yaw: 3 }, 160).oleada(260, [{ k: 'barrera', s: 0, libre: 2 }, { k: 'taladro', s: 160, carril: 0 }, { k: 'barrera', s: 400, libre: -2 }]).m('00000*5 0c0c0 00000*18 00c00 00000*21');
  b.section('Meta', true).curve({ yaw: 0 }, 120).m('00000*4 0c0c0 00000*20 00c00 00000*20');
  return b.build();
}
