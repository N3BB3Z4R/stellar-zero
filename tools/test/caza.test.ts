// La caza en los mapas sueltos: coge a quien se duerme, avisa a tiempo y no toca a quien corre.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../../src/levels/index.ts';
import { MINIMO, brio, gana, muerde, sitio } from '../../src/run/caza.ts';
import { newState, step } from '../../src/sim/sim.ts';
import { T } from '../../src/sim/tuning.ts';
import type { State } from '../../src/sim/types.ts';
const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt), st = (thr: number, v = thr, fuel = 80) => ({ thr, v, fuel }) as State;
/** La distancia tal como la mueve hunter.ts, sin acometidas: de crucero a lo que diga `gas`. Devuelve cuándo avisa y cuándo muerde. */
const carrera = (mundo: number, gas: (t: number) => number, dura = 40, cabe = true) => {
  let d = 62, media = 60, m = 0, thr = 60, avisa = 0, dt = 1 / 60; const q = gas;
  for (let t = 0; t < dura; t += dt) { const g = q(t); thr = g < thr ? Math.max(g, thr - T.thrustDown * dt) : Math.min(g, thr + T.thrustUp * dt); media = damp(media, thr, 0.6, dt); m = gana(m, brio(st(thr)), mundo, cabe, dt); if (m > 2.5 && !avisa) avisa = t; const w = cabe ? sitio(media) - m : 85; d = Math.max(13.2, damp(d, w, m > 12 ? 1.7 : 0.75, dt)); if (muerde(d, m, thr)) return { avisa, muerde: t }; }
  return { avisa, muerde: Infinity };
};
test('a 250 km/h o más no gana ni un metro', () => { for (const v of [MINIMO, 45, 60, 110]) for (let w = 0; w < 7; w++) assert.equal(gana(0, v, w, true, 1), 0); assert.equal(Math.round(MINIMO * 6), 250); });
test('las bandas de freno del mapa no cuentan, y sin combustible sí', () => { assert.equal(brio(st(60, T.vBrake)), 60); assert.equal(brio(st(60, 20, 0)), 20); });
test('a lo más lento te coge en todos los mundos: avisa antes, y en los últimos aprieta más', () => {
  let antes = Infinity; for (let w = 0; w < 7; w++) { const r = carrera(w, () => T.vMin); assert.ok(r.muerde > 4.5 && r.muerde < 10, `mundo ${w + 1}: ${r.muerde.toFixed(1)} s`); assert.ok(r.muerde - r.avisa > 2.5, `mundo ${w + 1}: solo ${(r.muerde - r.avisa).toFixed(1)} s desde el aviso`); assert.ok(r.muerde <= antes); antes = r.muerde; if (process.env['VER']) console.log(w + 1, r.avisa.toFixed(1), r.muerde.toFixed(1)); }
});
test('quien pisa cuando avisa se escapa, y frenar dos segundos para un salto no cuesta nada', () => { for (let w = 0; w < 7; w++) { const a = carrera(w, () => T.vMin).avisa; assert.equal(carrera(w, (t) => (t < a + 1.5 ? T.vMin : 110)).muerde, Infinity, `mundo ${w + 1}`); assert.equal(carrera(w, (t) => (t % 8 < 2 ? T.vMin : 60), 120).muerde, Infinity, `mundo ${w + 1}, a tirones`); } });
test('en túneles y bucles no cabe', () => { assert.equal(carrera(6, () => T.vMin, 40, false).muerde, Infinity); assert.ok(gana(10, 30, 6, false, 0.5) < 10); });
test('quien sale y no toca el gas está a salvo en los 21 mapas', () => { for (const lv of LEVELS.map((f) => f())) { const s = newState(lv); step(lv, s, { dir: 0, jump: false, thr: 0, turbo: false }); assert.ok(brio(s) > MINIMO, lv.id); } });
