// Sin mejoras, la simulación mueve la nave exactamente igual que antes de que existiera La Huida. Los de la pista de laboratorio son del 29-12-2026, con la física de antes del escudo de 0 a 100 (rama m2) y sin contar el propio escudo; los de los cinco mapas, del 30-12-2026, con el trazado definitivo y la misma física. Ver huella.ts.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { NIVELES, huellaBot, huellaLoca, huellaNivel, laboratorio } from './huella.ts';
/** nivel: [su trazado, bot a 60, bot a 80, mandos a lo loco] */
const ANTES: Record<string, [number, number, number, number]> = {
  w1l1: [2785672375, 2993318570, 3902406959, 2095011431],
  w2l2: [2160091329, 1992468000, 1549121640, 393423627],
  w4l3: [2826639935, 657695921, 3342860281, 3536776874],
  w6l2: [1626241120, 2614853132, 3267397645, 1817848320],
  w7l3: [3506989815, 512230639, 1407840315, 4272196335],
  huella: [2490993499, 429377971, 1138408104, 1567843708]
};
const igual = (id: string, lv: ReturnType<typeof laboratorio>, semilla: number) => { const a = ANTES[id]!; assert.equal(huellaBot(lv, 60), a[1], id + ': bot a 60'); assert.equal(huellaBot(lv, 80), a[2], id + ': bot a 80'); assert.equal(huellaLoca(lv, semilla), a[3], id + ': mandos a lo loco'); };
test('huella: la pista de laboratorio, idéntica', () => { const l = laboratorio(); assert.equal(huellaNivel(l), ANTES.huella![0], 'el constructor de niveles ha cambiado'); igual('huella', l, 5); });
for (const i of NIVELES) { const lv = LEVELS[i]!(), otro = huellaNivel(lv) !== ANTES[lv.id]?.[0]; test('huella: ' + lv.id + ', idéntico', { skip: otro ? 'el trazado de ' + lv.id + ' ha cambiado: regenerar con node tools/test/huella.ts' : false }, () => igual(lv.id, lv, 77 + i)); }
