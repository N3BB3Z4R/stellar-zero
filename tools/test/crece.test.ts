// La nave que crece: contrapartidas, chatarra, soldaduras, puertas y partida guardada. node --test tools/test/crece.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVELS } from '../../src/levels/index.ts';
import { mulberry } from '../../src/render/geo.ts';
import { pesa } from '../../src/run/fisica.ts';
import { type Equipo, MODS, type ModId, PRECIO, TIPO, VALE, armazon, candidata, contra, kitDe, leePartida, maximo, pareja, sube, vuelo } from '../../src/run/mods.ts';
import { cabe, puertasDe } from '../../src/run/sitios.ts';
import { Curve } from '../../src/track/curve.ts';
import { gates } from '../../src/render/street.ts';

test('el peso tiene tope por los dos lados y la gravedad lo sigue', () => {
  const todo = Object.fromEntries(MODS.map((m) => [m, maximo(m)])) as Equipo, armas = Object.fromEntries(MODS.filter((m) => TIPO[m] === 'arma').map((m) => [m, 3])) as Equipo;
  assert.ok(vuelo({}) === 0); assert.equal(vuelo(armas), -7); assert.ok(vuelo({ salto: 3 }) > 0 && vuelo({ salto: 3 }) <= 4); assert.ok(vuelo(todo) >= -7);
  const K = kitDe(armas); assert.ok(Math.abs(K.vuelo - 0.93) < 1e-9); assert.ok(pesa(K, 30) > 30); assert.ok(pesa(K, -30) > -30, 'con la gravedad vuelta del revés, también cae antes');
});
test('lo que dice la carta es lo que cambia la física', () => {
  for (const base of [{}, { onda: 3, canon: 3 }, { salto: 3 }, { enjambre: 3, lanza: 3, minas: 3, onda: 3 }] as Equipo[]) for (const m of MODS) { const k = (base[m] ?? 0) + 1; if (k > maximo(m)) continue; const c = contra(base, m, k), a = kitDe(base), b = kitDe({ ...base, [m]: k }); if (c?.que === 'vuelo') assert.ok(Math.abs((b.vuelo - a.vuelo) * 100 - c.n) < 0.06, `${m} ${k}`); else assert.ok(Math.abs(b.vuelo - a.vuelo) < 1e-9, `${m} ${k}`); }
});
test('la barra siempre sube de precio, y más si se llena deprisa', () => { let p = PRECIO; for (const t of [5, 20, 60, 300]) { const q = sube(p, t, 200); assert.ok(q > p); p = q; } assert.ok(sube(30, 5, 200) > sube(30, 30, 200)); assert.ok(Object.values(VALE).every((v) => v > 0)); });
test('se suelda la más pequeña y, a igualdad, la última', () => {
  const o: ModId[] = ['arco', 'onda', 'canon']; assert.equal(candidata({ arco: 1, onda: 1, canon: 1 }, o), 'canon'); assert.equal(candidata({ arco: 1, onda: 2, canon: 2 }, o), 'arco'); assert.equal(candidata({}, []), null); assert.equal(candidata({ arco: 3 }, ['arco']), null);
  assert.equal(candidata({ repuesto: 1 }, ['repuesto']), null); assert.equal(candidata({ arco: 2, onda: 2 }, ['arco', 'onda'], ['onda']), 'arco', 'no deja al máximo lo que ofrece la puerta'); assert.equal(armazon({}), 0); assert.equal(armazon({ arco: 3, onda: 3, canon: 3, lanza: 3, minas: 3 }), 3);
});
test('las puertas ofrecen dos cosas distintas, nunca al máximo, y la semilla manda', () => {
  for (let z = 1; z < 300; z++) { const e: Equipo = { arco: 3, warp: 1 }, a = pareja(e, mulberry(z)), b = pareja(e, mulberry(z)), w = pareja(e, mulberry(z), true); assert.deepEqual(a, b); assert.equal(new Set(a).size, 2); assert.ok(!a.includes('arco') && !a.includes('repuesto')); assert.notEqual(TIPO[a[0]!], TIPO[a[1]!]); assert.ok(w.length === 2 && w.every((m) => TIPO[m] === 'arma')); }
});
test('cada puerta tiene sitio limpio', () => {
  let con = 0; LEVELS.slice(0, 21).forEach((f, i) => { const lv = f(), cu = new Curve(lv.curve, lv.length), arcos = gates(lv).map((g) => g.s), l = puertasDe(lv, cu, arcos, 0.5, i < 3); if (l.length) con++; if (process.env.VER) console.log(lv.id, Math.round(lv.length), l.map((q) => `${q.s}${q.armas ? ' (armas)' : ''} x ${q.x0}..${q.x1}`).join(' · ') || 'sin sitio'); for (const q of l) { assert.ok(cabe(lv, cu, arcos, q.s, [45, 28], 3)); assert.ok(q.s > 200 && q.s < lv.length - 140); assert.ok(q.x1 - q.x0 >= (q.armas ? 18 : 24) && Math.abs(q.y) < 200); } }); assert.ok(con === 21, `solo ${con} mapas con puerta`);
});
test('una partida guardada se lee igual, y una rota no se lee', () => {
  const q = { semilla: 7, larga: false, tramo: 2, vidas: 3, equipo: { arco: 2, warp: 1 }, orden: ['arco', 'warp'], hay: ['arco', 'warp', 'onda'], cartas: ['onda'], tiradas: 1, hechos: 3, derribos: 40, tiempo: 210.5, carga: 0.4, barra: [3, 20, 12], sumada: true, fecha: '2026-12-29' };
  assert.deepEqual(leePartida(JSON.parse(JSON.stringify(q))), q); for (const mal of [null, 3, {}, { ...q, tramo: 6 }, { ...q, vidas: 0 }, { ...q, equipo: { arco: 9 } }, { ...q, cartas: ['nada'] }, { ...q, barra: [1, 0, 0] }, { ...q, cartas: [] }]) assert.equal(leePartida(mal), undefined);
});
