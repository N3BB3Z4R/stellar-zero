// El ritmo: 85 % de serie, 100 % con «Ritmo rápido», y nada de lo que se gana cambia por ello
import { test } from 'node:test'; import assert from 'node:assert/strict';
const caja = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => caja.get(k) ?? null, setItem: (k: string, v: string) => void caja.set(k, v), removeItem: (k: string) => void caja.delete(k) };
const { aCompas, NORMAL, RAPIDO, ritmoDe, ritmoEn } = await import('../../src/run/ritmo.ts'); const { defaultSettings, loadStore, saveStore } = await import('../../src/ui/store.ts');
const { medallaDe, nueva, vigila } = await import('../../src/run/caidas.ts'); const { LEVELS, TODOS } = await import('../../src/levels/index.ts'); const { newState, step } = await import('../../src/sim/sim.ts'); const { T } = await import('../../src/sim/tuning.ts'); const { GameAudio } = await import('../../src/audio/audio.ts'); type Level = import('../../src/sim/types.ts').Level;

test('ritmo por modo: salida, carrera y caída al 85 %; con el ajuste o el robot, y fuera de la carrera, al 100 %', () => {
  assert.deepEqual([NORMAL, RAPIDO], [0.85, 1]);
  for (const m of ['intro', 'run', 'dead']) assert.deepEqual([ritmoEn(m, false), ritmoEn(m, true), ritmoEn(m, false, true)], [NORMAL, RAPIDO, RAPIDO], m);
  for (const m of ['menu', 'pause', 'done']) assert.deepEqual([ritmoEn(m, false), ritmoEn(m, true)], [RAPIDO, RAPIDO], m);
  assert.deepEqual([ritmoDe(false), ritmoDe(true), ritmoDe(false, true)], [NORMAL, RAPIDO, RAPIDO]);
});
test('guardado viejo: con `slow` puesto o quitado se entra al ritmo normal, y lo demás sigue igual', () => {
  assert.equal(defaultSettings().rapido, false);
  for (const slow of [true, false, undefined]) {
    caja.set('stellar-zero:store', JSON.stringify({ v: 1, unlocked: 3, settings: { lang: 'en', rev: 2, slow, wideWindow: true, shake: 0.3 }, best: { w1l1: { time: 71, fuel: 30, chain: 4, shield: 50, medal: 3, assisted: false, date: 'x' } } }));
    const s = loadStore(); assert.deepEqual([s.settings.rapido, s.settings.wideWindow, s.settings.shake, s.settings.lang, s.best.w1l1?.time], [false, true, 0.3, 'en', 71]); assert.ok(!('slow' in s.settings));
    s.settings.rapido = true; saveStore(s); assert.equal(loadStore().settings.rapido, true);
  }
});
test('al 85 % la vuelta es la misma, dura lo mismo en segundos de juego y da la misma medalla', () => {
  const corre = (paso: number) => { const lv = LEVELS[0]!(), st = newState(lv), i = { dir: 0, jump: false, thr: 1, turbo: false }; let acc = 0, n = 0, real = 0; while (n < 1200 && !st.dead) { real += 1 / 60; acc += paso / 60; while (acc >= T.dt && n < 1200 && !st.dead) { acc -= T.dt; n++; i.jump = n % 90 < 8; step(lv, st, i, [], 0); } } return { st, real }; };
  const a = corre(NORMAL), b = corre(RAPIDO); assert.deepEqual(a.st, b.st); assert.ok(Math.abs(b.real / a.real - NORMAL) < 0.01);
  const S = { checkpoints: true, raiders: true, wideWindow: false }, M = [60, 70, 80] as [number, number, number], de = (rapido: boolean, ancha = false) => { const c = nueva(), s = { ...defaultSettings(), ...S, rapido, wideWindow: ancha }; vigila(c, s); return medallaDe(59, M, c); };
  assert.deepEqual([de(false), de(true), de(false, true)], [4, 4, 0]);
});

/** Una carrera de `seg` segundos con el reloj del equipo y el del sonido por separado: el motor de sonido de verdad, con una canción que solo apunta cuándo suena cada semicorchea. */
function suena(lv: Level, rapido: boolean | ((t: number) => boolean), seg: number, atasco = 0.3) {
  const a = GameAudio.create() as any, ctx = { currentTime: 5, outputLatency: 0.02, state: 'running' }, pasos: { n: number; t: number }[] = [], es = typeof rapido === 'function' ? rapido : () => rapido;
  Object.assign(a, { ctx, graph: { lento() {}, motor() {}, setPaused() {} }, ambience: { tick() {}, release() {} }, worldSet: true, quiet: true, mode: 'game', bpm: lv.bpm, nivel: lv, compas: aCompas(lv) });
  a.newMusic = (_: number, bpm: number) => { a.music = { song: {}, bpm, get stepSeconds() { return 15 / this.bpm; }, ponBpm(b: number) { this.bpm = b; }, step(n: number, t: number) { pasos.push({ n, t }); }, release() {} }; a.beat = -1; };
  let st = 0, acc = 0, sync = 0, tic = 0, i = 0; const juego: { t: number; st: number }[] = []; a.startMusic(0, ritmoDe(es(0)));
  // el sonido corre una diezmilésima más deprisa que la pantalla, y a los 20 s la imagen se atasca `atasco` segundos (el juego cuenta una décima como mucho)
  for (let t = 0; t < seg; ) { const real = i++ === 1200 ? atasco : 1 / 60, r = ritmoDe(es(t)), dt = Math.min(real, 0.1) * r; t += real; ctx.currentTime = 5 + t * 1.0001; acc += dt; while (acc >= T.dt) { acc -= T.dt; st += T.dt; } sync += dt; if (sync > 1) { sync = 0; a.syncMusic(st, r); } juego.push({ t: ctx.currentTime, st: st + acc }); for (; tic < t; tic += 0.025) a.tick(); }
  /** Lo que se aparta, en segundos de verdad, lo que se oye en `t` de lo que se ve. */
  const desfase = (p: { n: number; t: number }) => { const oye = p.t + ctx.outputLatency, k = juego.findIndex((q) => q.t >= oye); if (k < 1) return 0; const q = juego[k]!, w = juego[k - 1]!, ve = w.st + ((q.st - w.st) * (oye - w.t)) / (q.t - w.t); return (ve - (p.n * 15) / lv.bpm) / ritmoDe(es(seg)); };
  /** Lo mismo con las luces que laten (`uBeat`), en segundos de canción. */
  const luces = (p: { n: number; t: number }) => { const oye = p.t + ctx.outputLatency, k = juego.findIndex((q) => q.t >= oye); if (k < 1) return 0; const q = juego[k]!, w = juego[k - 1]!; return (w.st + ((q.st - w.st) * (oye - w.t)) / (q.t - w.t)) * a.latidos - (p.n * 15) / lv.bpm; };
  return { pasos, desfase, luces };
}
const deId = (id: string) => TODOS.map((f) => f()).find((l) => l.id === id)!;
test('mapa a compás: tras 60 s, lo que golpea se oye a menos de 20 ms de donde se ve, a los dos ritmos y cambiando a mitad', () => {
  for (const id of ['w9l1', 'w5l1']) { const lv = deId(id); assert.ok(aCompas(lv), id); for (const r of [false, true, (t: number) => t > 40]) {
    const { pasos, desfase } = suena(lv, r, 66), fin = pasos.filter((p) => p.t > 65); assert.ok(fin.length > 4); for (const p of fin) assert.ok(Math.abs(desfase(p)) < 0.02, `${id} ${r}: ${(desfase(p) * 1000).toFixed(1)} ms`);
  } }
});
test('los demás mapas: la canción va entera al 85 %, sin tirones, y las luces que laten van con ella', () => {
  const lv = deId('w6l1'); assert.equal(aCompas(lv), false); const { pasos, luces } = suena(lv, false, 66, 0.15), sd = 15 / lv.bpm;
  assert.ok(pasos.length > 400); pasos.forEach((p, k) => { if (k) { assert.equal(p.n, pasos[k - 1]!.n + 1); assert.ok(Math.abs(p.t - pasos[k - 1]!.t - sd) < 0.0075 /* tras un atasco se recoloca a un milésimo cada 25 ms, como siempre */, `${p.n}: ${p.t - pasos[k - 1]!.t - sd}`); } });
  for (const p of pasos.filter((q) => q.t > 65)) assert.ok(Math.abs(luces(p)) < 0.02, `${luces(p)}`);
});
