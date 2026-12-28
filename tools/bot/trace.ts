// Traza una partida del bot. Uso: node tools/bot/trace.ts <nivel> <semilla> <err ms>
import { attempt, planLevel, rng } from './plan.ts'; import { LEVELS } from '../../src/levels/index.ts';
const [id, seed, err] = [process.argv[2], +process.argv[3], +(process.argv[4] ?? 60)]; const li = LEVELS.findIndex((f) => f().id === id), lv = LEVELS[li]();
let t0 = performance.now(); const p = planLevel(lv, 60)!; console.log('plan ms', performance.now() - t0, p?.end.s); const log: string[] = []; let k = 0;
t0 = performance.now(); const st = attempt(lv, p, 60, err / 1000, rng(seed * 7919 + li), (s, i) => { if (k++ % 8 === 0 || s.dead) log.push(`${s.t.toFixed(2)} s${s.s.toFixed(0)} x${s.x.toFixed(1)} y${s.y.toFixed(1)} vx${s.vx.toFixed(0)} vy${s.vy.toFixed(0)} m${s.mode} sup${s.support.toFixed(2)} g${s.ground} sh${s.shield} in ${i.dir}${i.jump ? 'J' : ''}`); });
console.log(log.slice(-30).join('\n')); console.log('dead', st.dead, 'done', st.done, st.s, 'ms', performance.now() - t0);
