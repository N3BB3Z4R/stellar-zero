// Los trofeos: guardar y leer, guardados de antes y lo que dan en La Huida.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { ARMA, TROFEOS, alterna, arsenalDe, barajaDe, botin, deQuien, gana, leeTrofeos, premio } from '../../src/run/trofeos.ts';
import { CABEN, DE_CAUDILLO, DURA, MODS, TIPO, leePartida, maximo, type Equipo } from '../../src/run/mods.ts';
import { MUNDOS } from '../../src/levels/viaje.ts';
import { L, setLang } from '../../src/ui/i18n.ts';
const caja = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => void caja.set(k, v) };
const { leeBaraja, loadStore, saveStore } = await import('../../src/ui/store.ts'), K = 'stellar-zero:store';

test('se gana, se lleva, y sigue tras guardar y leer', () => {
  caja.clear(); const s = loadStore(); assert.deepEqual(s.trofeos, { tengo: [], lleva: null });
  assert.ok(gana(s.trofeos, 3)); assert.ok(gana(s.trofeos, 0)); assert.ok(gana(s.trofeos, 3)); saveStore(s); assert.deepEqual(loadStore().trofeos, { tengo: [3, 0], lleva: 3 });
  assert.ok(alterna(s.trofeos, 3)); saveStore(s); assert.deepEqual(loadStore().trofeos, { tengo: [3, 0], lleva: null }); assert.ok(alterna(s.trofeos, 0)); assert.equal(s.trofeos.lleva, 0); assert.ok(!alterna(s.trofeos, 7)); assert.ok(!gana(s.trofeos, TROFEOS)); assert.equal(s.trofeos.lleva, 0);
});
test('un guardado de antes vale, y uno con basura no rompe nada', () => {
  caja.set(K, JSON.stringify({ v: 1, settings: { lang: 'es' }, best: { w1l1: { time: 50, medal: 3, fuel: 1, chain: 2, shield: 100, assisted: false, date: '' } }, unlocked: 5 }));
  const s = loadStore(); assert.equal(s.unlocked, 5); assert.equal(s.best.w1l1!.medal, 3); assert.deepEqual(s.trofeos, { tengo: [], lleva: null });
  for (const q of [null, 3, 'x', { tengo: 'no' }, { tengo: [-1, 99, 1.5, '2'], lleva: 2 }]) assert.deepEqual(leeTrofeos(q), { tengo: [], lleva: null }); assert.deepEqual(leeTrofeos({ tengo: [2, 2, 12], lleva: 5 }), { tengo: [2, 12], lleva: null });
});
test('La Huida: una vida hasta cinco; con las cinco, escudo para el siguiente', () => {
  assert.deepEqual(botin(1), { vidas: 2, regalo: 0 }); assert.deepEqual(botin(CABEN - 1), { vidas: CABEN, regalo: 0 }); assert.deepEqual(botin(CABEN), { vidas: CABEN, regalo: DURA.escudo }); assert.deepEqual(botin(CABEN + 2), { vidas: CABEN + 2, regalo: DURA.escudo });
});
test('La Huida: crece el arma de su mundo y, si no cabe, la siguiente', () => {
  assert.equal(ARMA.length, TROFEOS); const armas = MODS.filter((m) => TIPO[m] === 'arma');
  for (let n = 0; n < TROFEOS; n++) { assert.equal(TIPO[ARMA[n]!], 'arma'); assert.equal(premio({}, n, MODS), ARMA[n]); const e: Equipo = { [ARMA[n]!]: maximo(ARMA[n]!) }, m = premio(e, n, MODS)!; assert.notEqual(m, ARMA[n]); assert.equal(TIPO[m], 'arma'); }
  const todo = Object.fromEntries(armas.map((m) => [m, maximo(m)])) as Equipo; assert.equal(premio(todo, 0, MODS), null);
  assert.ok(!['lanza', 'canon'].includes(premio({ juicio: 1 }, 3, MODS)!)); assert.notEqual(premio({}, 4, MODS.filter((m) => m !== 'canon')), 'canon');
});
test('el arsenal de los mapas: dos caudillos por arma, y los siete primeros del viaje dan las siete', () => {
  const armas = MODS.filter((m) => TIPO[m] === 'arma').sort(); assert.equal(armas.length, 7); for (const m of armas) assert.equal(ARMA.filter((a) => a === m).length, 2, m);
  assert.deepEqual(MUNDOS.slice(0, 7).map((c) => ARMA[c]!).sort(), armas); assert.equal(new Set(MUNDOS).size, TROFEOS);
  assert.deepEqual(arsenalDe({ tengo: [], lleva: null }), {}); const t = { tengo: [] as number[], lleva: null as number | null }; gana(t, ARMA.indexOf('minas')); assert.deepEqual(arsenalDe(t), { minas: 1 }); gana(t, ARMA.lastIndexOf('minas')); assert.deepEqual(arsenalDe(t), { minas: 2 });
  alterna(t, t.lleva!); assert.deepEqual(arsenalDe(t), { minas: 2 }); for (let n = 0; n < TROFEOS; n++) gana(t, n); assert.ok(armas.every((m) => arsenalDe(t)[m] === 2 && maximo(m) >= 2));
});
test('el escudo de propina viaja en la partida y las de antes siguen valiendo', () => {
  const p = { semilla: 5, larga: true, tramo: 2, vidas: 5, equipo: { lanza: 1 }, orden: ['lanza'], hay: ['lanza', 'arco', 'minas'], cartas: ['lanza', 'arco', 'minas'], tiradas: 1, hechos: 3, derribos: 4, tiempo: 100, carga: 0, barra: [0, 12, 0], sumada: false, fecha: '' };
  assert.ok(leePartida(p)); assert.equal(leePartida(p)!.regalo, undefined); assert.equal(leePartida(JSON.parse(JSON.stringify({ ...p, regalo: 25 })))!.regalo, 25); assert.equal(leePartida({ ...p, regalo: 'x' })!.regalo, undefined);
});
test('cada trofeo tiene nombre en los dos idiomas', () => { for (const l of ['es', 'en'] as const) { setLang(l); assert.equal(L.trofeos.length, TROFEOS); assert.equal(new Set(L.trofeos).size, TROFEOS); assert.ok(L.trofeo(L.trofeos[0]!).length < 48); } });
test('las armas de caudillo entran en la baraja al vencer a cualquiera de los suyos, y quien ya jugaba a La Huida no las pierde', () => {
  const v = (...tengo: number[]) => ({ tengo, lleva: null }); assert.deepEqual(barajaDe(v(), []), []); assert.deepEqual(barajaDe(v(1, 2, 3), []), []); assert.deepEqual(barajaDe(v(12), []), ['drones']); assert.deepEqual(barajaDe(v(0, 4), ['arco']), ['drones', 'arco', 'canon']);
  assert.deepEqual(DE_CAUDILLO.map((m) => MUNDOS.indexOf(deQuien(m)) + 1), [1, 4, 6]); // en qué mundos del menú se ganan
  assert.deepEqual(leeBaraja({}, 9), []); assert.deepEqual(leeBaraja({ huida: {} }, 0), ['drones', 'arco']); assert.deepEqual(leeBaraja({ dia: {} }, 1), ['drones', 'arco', 'canon']); assert.deepEqual(leeBaraja({ huida: {}, baraja: [] }, 9), []); assert.deepEqual(leeBaraja({ baraja: ['canon', 'x', 3] }, 0), ['canon']);
});
