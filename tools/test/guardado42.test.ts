// Un guardado entero de cuando eran 21 mapas, leído y vuelto a escribir por el juego de 42: no se pierde nada
import { test } from 'node:test'; import assert from 'node:assert/strict';
const caja = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => void caja.set(k, v), removeItem: (k: string) => void caja.delete(k) };
const { rev } = await import('../../src/levels/rev.ts'); const { loadStore, saveStore } = await import('../../src/ui/store.ts'); const { VIAJE } = await import('../../src/levels/viaje.ts');
test('guardado antiguo: tiempos, medallas, fantasmas, atajos, récords y partida a medias siguen ahí', () => {
  const ids = [1, 2, 3, 4, 5, 6, 7].flatMap((w) => [1, 2, 3].map((k) => `w${w}l${k}`)), best = Object.fromEntries(ids.map((id, i) => [id, { time: 70 + i, fuel: 30, chain: 4, shield: 50, medal: 1 + (i % 4), assisted: false, date: '2026-12-01', ghost: [1, 0, 0, 9 + i, 1, 0], mapa: rev(id) }]));
  const larga = { mapas: 21, derribos: 640, tiempo: 1932.4, mejoras: 20, completa: true, fecha: 'x' }, corta = { mapas: 7, derribos: 90, tiempo: 640, mejoras: 6, completa: true, fecha: 'y' };
  const partida = { semilla: 5, larga: true, tramo: 9, vidas: 3, equipo: { lanza: 1 }, orden: ['lanza'], hay: ['lanza', 'onda'], cartas: ['onda'], tiradas: 1, hechos: 10, derribos: 9, tiempo: 100, carga: 0, barra: [0, 12, 0], sumada: true, fecha: '' };
  caja.set('stellar-zero:store', JSON.stringify({ v: 1, unlocked: 21, settings: { lang: 'es' }, best, atajos: { w1l1: [1], w5l2: [1] }, huida: corta, huidaLarga: larga, partida }));
  let s = loadStore();
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    assert.equal(s.settings.lang, 'es'); for (const id of ids) { const a = s.best[id]!, b = best[id]!; assert.deepEqual([a.time, a.ghost], [b.time, b.ghost], id); assert.equal(a.medal, Math.min(3, b.medal), id); assert.equal(s.alas.includes(id), b.medal === 4, `${id}: el platino de antes, oro y alas`); assert.ok(s.abiertos.includes(id), id); }
    assert.deepEqual(s.atajos, { w1l1: [1], w5l2: [1] }); assert.deepEqual(s.huidaLarga, larga); assert.deepEqual(s.huida, corta); assert.equal(s.viaje, undefined); assert.equal(s.partida?.tramo, 9); assert.equal(s.partida?.ruta, undefined);
    s.viaje = undefined; saveStore(s); s = loadStore();
  }
  s.viaje = { ...larga, mapas: 22, de: 22 }; saveStore(s); s = loadStore(); assert.equal(s.viaje?.de, 22); assert.deepEqual(s.huidaLarga, larga);
  caja.clear(); assert.deepEqual(loadStore().abiertos, [VIAJE[0]!.id]);
});
