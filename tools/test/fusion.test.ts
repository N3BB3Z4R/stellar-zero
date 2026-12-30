// Las fusiones de La Huida: cuándo se ofrecen, qué quitan y qué dejan, lo que pesan y cómo se guardan.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../../src/levels/index.ts';
import { embiste } from '../../src/run/fisica.ts';
import { FUSION, FUSIONES, dentro, esFusion, funde, mitad, posible } from '../../src/run/fusion.ts';
import { DURA, MODS, PESO, TODAS, armazon, candidata, cartasDe, cifra, contra, dobla, type Equipo, type ModId, kitDe, leePartida, maximo, nivel, oferta, pareja, tamano, vuelo } from '../../src/run/mods.ts';
import { newState } from '../../src/sim/sim.ts';
const dado = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const par = (f: (typeof FUSIONES)[number], k = 3): Equipo => Object.fromEntries(FUSION[f].map((m) => [m, k]));

test('se ofrece solo con las dos al tamaño 3, siempre, una por taller y en el centro', () => {
  for (const f of FUSIONES) {
    const [a, b] = FUSION[f]; assert.equal(posible({}), null); assert.equal(posible({ [a]: 3, [b]: 2 }), null); assert.equal(posible(par(f)), f); assert.equal(posible(funde(par(f), f)), null);
    for (let k = 0; k < 200; k++) for (const n of [3, DURA.cartas]) { const l = cartasDe(par(f), dado(k), [], MODS, n, n > 3 ? DURA.sube : 1); assert.equal(l.length, n); assert.equal(new Set(l).size, n); assert.deepEqual(l.filter(esFusion), [f]); assert.equal(l[1], f); }
  }
  assert.equal(cartasDe({ ...par('juicio'), ...par('cometa') }, dado(1)).filter(esFusion).length, 1);
  for (let k = 0; k < 200; k++) { assert.ok(!oferta({}, dado(k)).some(esFusion)); assert.deepEqual(cartasDe({ lanza: 2 }, dado(k)), oferta({ lanza: 2 }, dado(k))); }
  assert.equal(MODS.length, 20); assert.equal(TODAS.length, 23); assert.equal(dobla(par('juicio'), 'juicio', true), 1);
});
test('se lleva las dos de origen, que no vuelven a salir, y deja lo demás', () => {
  for (const f of FUSIONES) {
    const e = funde({ ...par(f), iman: 2 }, f), [a, b] = FUSION[f]; assert.deepEqual(e, { iman: 2, [f]: 1 }); assert.equal(dentro(e, a), f); assert.equal(mitad(e, a), null);
    for (let k = 0; k < 400; k++) for (const l of [cartasDe(e, dado(k)), pareja(e, dado(k)), pareja(e, dado(k), true)]) assert.ok(!l.includes(a) && !l.includes(b) && !l.includes(f));
    assert.equal(candidata(e, ['iman', f]), 'iman'); assert.equal(candidata({ [f]: 1 }, [f]), null);
  }
});
test('la carta avisa de la otra mitad', () => { assert.deepEqual(mitad({ lanza: 1 }, 'canon'), { con: 'lanza', da: 'juicio' }); assert.equal(mitad({ canon: 1 }, 'canon'), null); assert.equal(mitad({ lanza: 1 }, 'onda'), null); });
test('el armazón no baja y pesa la mitad que las dos juntas', () => {
  for (const f of FUSIONES) { const e = { ...par(f), salto: 1, minas: 2 }, d = funde(e, f), p = (m: ModId) => PESO[m]?.[maximo(m)] ?? 0; assert.equal(tamano(d), tamano(e)); assert.equal(armazon(d), armazon(e)); assert.equal(PESO[f]![1], (p(FUSION[f][0]) + p(FUSION[f][1])) / 2); assert.ok(vuelo(funde(par(f), f)) > vuelo(par(f))); const c = contra(par(f), f, 1)!; assert.equal(c.que, 'alivia'); assert.ok(c.n > 0); }
});
test('conserva lo bueno de sus mitades', () => {
  const t = funde(par('tormenta'), 'tormenta'), c = funde(par('cometa'), 'cometa'); assert.equal(cifra(t, 'arco'), 6); assert.equal(cifra(t, 'onda'), 28); assert.equal(kitDe(t).dura, 1); assert.ok(kitDe(par('tormenta')).dura < 1);
  assert.equal(cifra(c, 'ariete'), 3); assert.equal(kitDe(c).gasto, kitDe(par('cometa')).gasto); assert.equal(kitDe(c).empuje, kitDe(par('cometa')).empuje); assert.equal(nivel(c, 'turbina'), 0);
});
test('cometa: con turbo no gasta arietes, sin turbo sí, y el suelo aguanta', () => {
  const lv = LEVELS.map((q) => q()).find((l) => l.blocks.some((b) => b.role === 'wall'))!, muro = lv.blocks.find((b) => b.role === 'wall')!, suelo = lv.blocks.find((b) => b.role === 'floor')!, st = newState(lv); st.kit = kitDe(funde(par('cometa'), 'cometa')); st.arietes = 0; st.turbo = true;
  assert.ok(embiste(lv, st, muro, null)); assert.equal(st.arietes, 0); assert.ok(st.rotos!.includes(muro.id)); assert.ok(!embiste(lv, st, suelo, null)); st.turbo = false; assert.ok(!embiste(lv, st, muro, null)); st.arietes = 2; assert.ok(embiste(lv, st, muro, null)); assert.equal(st.arietes, 1);
  st.kit = kitDe(par('cometa')); st.turbo = true; assert.ok(embiste(lv, st, muro, null)); assert.equal(st.arietes, 0); // las dos sueltas gastan siempre
});
test('se guarda y se lee; un guardado viejo sigue valiendo y uno imposible, no', () => {
  const base = { semilla: 5, larga: false, tramo: 3, vidas: 3, equipo: { lanza: 3, canon: 3, iman: 1 } as Equipo, orden: ['lanza', 'canon', 'iman'], hay: MODS, cartas: ['onda', 'juicio', 'salto'], tiradas: 1, hechos: 4, derribos: 9, tiempo: 300, carga: 0, barra: [0, 12, 0], sumada: false, fecha: '' }, ida = (q: unknown) => leePartida(JSON.parse(JSON.stringify(q)));
  assert.deepEqual(ida(base)?.cartas, base.cartas); assert.deepEqual(ida({ ...base, equipo: { juicio: 1, iman: 1 }, orden: ['iman', 'juicio'], cartas: ['onda', 'salto', 'arco'] })?.equipo, { juicio: 1, iman: 1 }); assert.ok(ida({ ...base, cartas: ['onda', 'arco', 'salto'] }));
  assert.equal(ida({ ...base, equipo: { juicio: 1, lanza: 1 }, cartas: ['onda'] }), undefined); assert.equal(ida({ ...base, equipo: { lanza: 2, canon: 3 } }), undefined); assert.equal(ida({ ...base, equipo: { juicio: 2 }, cartas: ['onda'] }), undefined);
});
