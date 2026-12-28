// Sin mejoras, la simulación da exactamente lo mismo que antes de que existiera La Huida. Números sacados el 28-12-2026, antes de tocar la física.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { NIVELES, huellaBot, huellaLoca, huellaNivel, laboratorio } from './huella.ts';
/** nivel: [su trazado, bot a 60, bot a 80, mandos a lo loco] */
const ANTES: Record<string, [number, number, number, number]> = {
  w1l1: [2369064953, 827980560, 1224584931, 1362500190],
  w2l2: [2182046726, 2588007425, 3991368896, 1311732993],
  w4l3: [289581204, 2321249534, 4113569863, 2393716688],
  w6l2: [16449915, 2187811689, 2002183650, 4137293716],
  w7l3: [2710124984, 1406736606, 3437510709, 152158091],
  huella: [2490993499, 1233074514, 94571677, 3082586963]
};
const igual = (id: string, lv: ReturnType<typeof laboratorio>, semilla: number) => { const a = ANTES[id]!; assert.equal(huellaBot(lv, 60), a[1], id + ': bot a 60'); assert.equal(huellaBot(lv, 80), a[2], id + ': bot a 80'); assert.equal(huellaLoca(lv, semilla), a[3], id + ': mandos a lo loco'); };
test('huella: la pista de laboratorio, idéntica', () => { const l = laboratorio(); assert.equal(huellaNivel(l), ANTES.huella![0], 'el constructor de niveles ha cambiado'); igual('huella', l, 5); });
for (const i of NIVELES) { const lv = LEVELS[i]!(), otro = huellaNivel(lv) !== ANTES[lv.id]?.[0]; test('huella: ' + lv.id + ', idéntico', { skip: otro ? 'el trazado de ' + lv.id + ' ha cambiado: regenerar con node tools/test/huella.ts' : false }, () => igual(lv.id, lv, 77 + i)); }
