// La cuenta de bucles de `zonas`, con el caso que sufrió el dueño: una barrera a 35 m de la puerta y la reaparición de antes, que te soltaba con el mismo carril y la misma velocidad.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Kit } from '../../src/levels/kit.ts'; import { cloneState } from '../../src/sim/sim.ts'; import { planLevel } from '../bot/plan.ts'; import { repite } from '../bot/medidor/base.ts'; import { bucles, type Muerte } from '../bot/medidor/partidas.ts';
import type { Level, State } from '../../src/sim/types.ts';
const nivel = (barrera: boolean) => { const f = (n: number) => Array<string>(n).fill('00000'), lv = new Kit({ id: 'bucle', world: 0, index: 0, name: '', hint: '', g: 38, bpm: 120 }).map([...f(32), barrera ? '####0' : '00000', ...f(27)]).build(); lv.controles = [605]; return lv; };
const antes = (_: Level, cp: State, t = cp.t) => { const c = cloneState(cp); c.t = t; return c; };
const cuenta = (lv: Level, sale?: typeof antes) => { const p = planLevel(lv, 80, 260)!; assert.ok(p?.end.done); const M: Muerte[] = Array.from({ length: 10 }, (_, k) => ({ s: 900, x: 0, causa: 'caída' as Muerte['causa'], k })); return bucles(lv, p, repite(lv, p, 80), 80, 0.1, M, 3, sale); };
test('barrera a 35 m de la puerta y reaparición de antes: hay bucle, y dice el metro de la barrera; siempre el mismo carril', () => { const b = cuenta(nivel(true), antes); assert.deepEqual([...new Set(b.map((m) => m.k % 5))], [2]); for (const m of b) assert.ok(m.s > 600 && m.s < 665, `m ${m.s}`); });
test('con la reaparición de ahora, la misma barrera no da bucles', () => assert.equal(cuenta(nivel(true)).length, 0));
test('sin barrera no hay bucles', () => assert.equal(cuenta(nivel(false), antes).length, 0));
