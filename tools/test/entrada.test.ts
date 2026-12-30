// Mando y dedos: lo que se lee de un mando, cómo se llaman sus botones, la palanca táctil y el mapeo guardado
import { test } from 'node:test'; import assert from 'node:assert/strict';
const caja = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => void caja.set(k, v), removeItem: (k: string) => void caja.delete(k) };
const { apretados, botonDe, botonesDeSerie, leeMando, LARGO, marcaDe, palanca } = await import('../../src/ui/entrada.ts'); const { loadStore, saveStore } = await import('../../src/ui/store.ts');
const mando = (axes: number[], ...on: number[]) => ({ id: 'Xbox Wireless Controller', axes, buttons: Array.from({ length: 17 }, (_, n) => ({ pressed: on.includes(n) })) });
const nada = () => ({ dir: 0, thr: 0, jump: false, turbo: false, warp: false }) as any, S = botonesDeSerie();
const lee = (P: typeof S, ...g: any[]) => { const i = nada(), r = leeMando(P, i, g); return { ...i, ...r }; };
test('sin mandos, o con uno quieto, no se toca nada', () => {
  for (const g of [[], [null], [mando([0.1, -0.2])]]) assert.deepEqual(lee(S, ...g), { ...nada(), pausa: false, reinicia: false, toca: false });
});
test('cada botón de serie hace lo suyo', () => {
  assert.equal(lee(S, mando([0, 0], 14)).dir, -1); assert.equal(lee(S, mando([0, 0], 15)).dir, 1); assert.equal(lee(S, mando([0, 0], 12)).thr, 1); assert.equal(lee(S, mando([0, 0], 13)).thr, -1);
  for (const n of S.jump) assert.ok(lee(S, mando([0, 0], n)).jump); for (const n of S.turbo) assert.ok(lee(S, mando([0, 0], n)).turbo); for (const n of S.warp) assert.ok(lee(S, mando([0, 0], n)).warp);
  assert.ok(lee(S, mando([0, 0], 9)).pausa); for (const n of S.restart) assert.ok(lee(S, mando([0, 0], n)).reinicia);
  const usados = Object.values(S).flat(); assert.equal(new Set(usados).size, usados.length, 'ningún botón hace dos cosas');
});
test('la palanca del mando gira poco a poco y acelera hacia arriba', () => {
  const a = lee(S, mando([0.5, 0])).dir, b = lee(S, mando([-0.5, 0])).dir; assert.ok(a > 0.2 && a < 0.7); assert.equal(a, -b); assert.equal(lee(S, mando([1, 0])).dir, 1);
  assert.equal(lee(S, mando([0, -1])).thr, 1); assert.equal(lee(S, mando([0, 1])).thr, -1); assert.ok(lee(S, mando([0.5, 0])).toca);
});
test('un mando no borra lo que ya piden las teclas', () => { const i = { ...nada(), dir: -1, jump: true }; leeMando(S, i, [mando([0, 0])]); assert.equal(i.dir, -1); assert.ok(i.jump); });
test('con dos mandos vale cualquiera, y los huecos de la lista no estorban', () => { assert.ok(lee(S, null, mando([0, 0]), mando([0, 0], 0)).jump); assert.deepEqual(apretados([null, mando([0, 0], 3, 7)]), [3, 7]); });
test('los botones se llaman como en su mando', () => {
  assert.equal(marcaDe('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'play'); assert.equal(marcaDe('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), 'nintendo');
  assert.equal(marcaDe('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'xbox'); assert.equal(marcaDe(''), 'xbox'); assert.deepEqual(['xbox', 'play', 'nintendo'].map((m) => botonDe(0, m as any)), ['A', '✕', 'B']); assert.ok(botonDe(20, 'xbox').includes('21'));
});
test('la palanca de los dedos: girar no toca la velocidad, y acelerar pide un gesto claro', () => {
  assert.deepEqual(palanca(3, 3), { dir: 0, thr: 0 }); assert.equal(palanca(60, 0).dir, 1); assert.equal(palanca(-60, 0).dir, -1); assert.equal(palanca(LARGO, 20).thr, 0); assert.equal(palanca(0, -40).thr, 1); assert.equal(palanca(0, 40).thr, -1);
  const d = palanca(36, -36); assert.ok(d.dir > 0.6 && d.thr === 1, 'en diagonal, las dos cosas'); for (let x = 0, a = 0; x < 80; x++) { const q = palanca(x, 0).dir; assert.ok(q >= a); a = q; }
});
test('el mapeo del mando se guarda, y uno estropeado vuelve al de serie', () => {
  const s = loadStore(); s.settings.pad.jump = [5]; s.settings.pad.turbo = [0, 1]; saveStore(s); const t = loadStore(); assert.deepEqual(t.settings.pad.jump, [5]); assert.deepEqual(t.settings.pad.turbo, [0, 1]); assert.deepEqual(t.settings.pad.pause, S.pause);
  caja.set('stellar-zero:store', JSON.stringify({ v: 1, settings: { pad: { jump: 'x', turbo: [-1, 2.5, 900], warp: [2, 'a'], pause: null } } })); const m = loadStore().settings.pad; assert.deepEqual([m.jump, m.turbo, m.warp, m.pause], [S.jump, S.turbo, [2], S.pause]);
  caja.set('stellar-zero:store', JSON.stringify({ v: 1, settings: {} })); assert.deepEqual(loadStore().settings.pad, S, 'un guardado de antes de los mandos');
});
