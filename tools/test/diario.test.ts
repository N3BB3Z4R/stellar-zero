import { test } from 'node:test'; import assert from 'node:assert/strict';
import { LEVELS } from '../../src/levels/index.ts'; import { newState, step } from '../../src/sim/sim.ts';
import type { Input, SimEvent } from '../../src/sim/types.ts';
import { CLAVE, Diario, TIPOS, TOPE, VUELTAS } from '../../src/run/diario.ts';
import { informe, robot, type Fichero } from '../bot/partidas.ts';

const S = { checkpoints: true, raiders: true, rapido: false, wideWindow: false };
const almacen = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
/** Corre `seg` segundos con la entrada que diga `que`, como game.ts: sucesos acumulados y, al morir, muerte. */
function corre(D: Diario, seg: number, que: (t: number, i: Input) => void) {
  const lv = LEVELS[0]!(), st = newState(lv), i: Input = { dir: 0, jump: false, thr: 0, turbo: false }, buf: SimEvent[] = [];
  D.sale(lv, st, false, S, false, false);
  for (let k = 0; k < seg * 120 && !st.dead && !st.done; k++) { que(st.t, i); const n = buf.length; step(lv, st, i, buf); D.paso(lv, st, i, buf, n); }
  if (st.dead) D.muerte(lv, st, false);
  return { lv, st };
}

test('apunta saltos (toque o mantenido), ratos sin tocar nada y la causa de la muerte, y el lector los cuenta', () => {
  const a = almacen(), D = new Diario(a);
  corre(D, 4.5, (t, i) => { i.thr = t < 1 ? 1 : 0; i.jump = (t > 0.5 && t < 0.55) || (t > 3.5 && t < 4.1); });
  corre(D, 60, (_t, i) => { i.thr = 0; i.jump = false; i.dir = 1; }); // de lado hasta caerse
  D.cierra('abandono');
  const f = JSON.parse(D.fichero().texto) as Fichero, de = (v: number, t: string) => f.vueltas[v]!.ev.filter((e) => e[0] === TIPOS.indexOf(t as never));
  assert.equal(f.vueltas.length, 2); assert.equal(f.vueltas[0]!.res, 'reinicio'); assert.equal(f.vueltas[1]!.res, 'perdida');
  const saltos = de(0, 'salto'); assert.ok(saltos.length >= 2, `saltos ${saltos.length}`); assert.ok(saltos.some((e) => e[6]! < 0.15)); assert.ok(saltos.some((e) => e[6]! >= 0.3));
  const q = de(0, 'quieto'); assert.ok(q.length >= 1); assert.ok(q[0]![6]! > 2); assert.ok(q[0]![7]! > q[0]![2]!);
  assert.equal(de(1, 'muerte').length, 1); assert.equal(f.causas[de(1, 'muerte')[0]![6]!], 'hueco');
  const txt = informe(f); assert.match(txt, /w1l1/); assert.match(txt, /hueco/); assert.match(txt, /Sin tocar nada/);
  assert.ok(!/@|userAgent|nombre/i.test(D.fichero().texto));
});

test('guarda como mucho 60 vueltas y 1 MB, y sigue con lo que había', () => {
  const a = almacen(), D = new Diario(a), lv = LEVELS[0]!(), st = newState(lv);
  for (let k = 0; k < VUELTAS + 5; k++) { D.sale(lv, st, false, S, false, false); st.t = 2 + k; D.punto(st, 1); D.cierra('meta'); }
  assert.equal(JSON.parse(a.m.get(CLAVE)!).length, VUELTAS); assert.equal(new Diario(a).fichero().vueltas, VUELTAS);
  for (let k = 0; k < 30; k++) { D.sale(lv, st, false, S, false, false); for (let j = 0; j < 1999; j++) D.punto(st, j); D.cierra('meta'); }
  assert.ok(a.m.get(CLAVE)!.length <= TOPE); assert.ok(JSON.parse(a.m.get(CLAVE)!).length >= 1);
});

test('lee la salida del robot', () => {
  const m = robot('OK  w1l1 Nombre largo | 2000 m 25 s | segura: 98/100, saltos 12 | 80 m/s: sí\n     muertes: 2× 400 (x +10)');
  assert.equal(m.get('w1l1'), 'robot 25 s, 98/100, saltos 12\n  robot muere en: 2× 400 (x +10)');
});
