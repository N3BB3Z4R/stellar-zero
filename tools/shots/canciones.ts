// Rinde canciones enteras a WAV, solas o con la mezcla del juego, para medirlas con canciones.py. Levanta su servidor y lo cierra.
// Uso: [PUERTO=5236] node tools/shots/canciones.ts <carpeta> <pieza,…>   pieza: mundo[j][v][m|g][:segundos[:desde]]   (j, con el jefe; v, con vuelos largos de 3 s; m, con el motor a fondo y la mezcla entera; g, la mezcla del juego sin motor)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const [, , out = 'tools/shots/out/canciones', piezas = '0,1,2,3,4,5,6,7,8,9,10,11,12'] = process.argv, port = Number(process.env.PUERTO ?? 5236) + 60; mkdirSync(out, { recursive: true });
const srv = await createServer({ configFile: false, root: process.cwd(), cacheDir: 'tools/shots/out/.vite', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { port, strictPort: true, hmr: false },
  plugins: [{ name: 'guarda', configureServer(s) { s.middlewares.use('/__wav', (q, r) => { const p: Buffer[] = []; q.on('data', (d) => p.push(d)); q.on('end', () => { const d = Buffer.concat(p), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); writeFileSync(`${out}/${(q.url ?? '').replace(/[^\w-]/g, '')}.wav`, Buffer.concat([h, d])); r.end('ok'); }); }); } }] }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
try {
  await Promise.all(piezas.split(',').map(async (z) => {
    const p = await b.newPage(); p.on('console', (m) => { if (m.type() !== 'debug' && !/WebSocket|websocket|Vite/.test(m.text())) console.log('  [pág]', m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log('  [error]', z, e.message)); await p.route('**/oido.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>oido</title>' })); await p.goto(`http://localhost:${port}/oido.html`);
    console.log(z, await p.evaluate(async (z) => {
      const load = (u: string) => import(/* @vite-ignore */ u), [, w = '0', q = '', s = '', de = ''] = /^(\d+)([jmgv]*):?([\d.]*):?([\d.]*)$/.exec(z)!, k = +w, sec = +s || 100, d0 = +de || 0, sr = 48000, { SONGS } = await load('/src/audio/music.ts'), bpm = SONGS[k].bpm; let vivas = 0, tope = 0, total = 0;
      for (const C of [AudioBufferSourceNode, OscillatorNode]) { const g = C.prototype.start as any; C.prototype.start = function (this: AudioScheduledSourceNode, ...a: any[]) { vivas++; total++; tope = Math.max(tope, vivas); this.addEventListener('ended', () => vivas--); return g.apply(this, a); } as any; }
      let A: any, ctx: any, M: any; if (/[mg]/.test(q)) { const o = await (await load('/tools/shots/oido-escenas.ts')).monta('ahora', sec, { mundo: k, motor: q.includes('m'), musica: false }, 2); A = o.A; ctx = o.ctx; A.startMusic(d0); M = A.music; }
      else { const { bake } = await load('/src/audio/bake.ts'); await bake(sr, true); const { Music } = await load('/src/audio/music.ts'); ctx = new OfflineAudioContext(2, sec * sr, sr); M = new Music(ctx, ctx.destination); M.setSong(k, bpm); }
      const sd = 15 / bpm, n0 = Math.round(d0 / sd); let n = n0; const ship = { speed: 90, v: 105, load: 1, airborne: false, airTime: 0, fuel: 1, boost: 1, tunnel: 0, alive: true, vx: 0, vy: 0 };
      // el jefe entra a los 6 s, pierde un sexto cada 5 y muere a los 36; vuelve a los 44 y se va a los 52
      const vida = (t: number): number | null => (t < 6 ? null : t < 36 ? 1 - Math.floor((t - 6) / 5) / 6 : t < 44 ? 0 : t < 52 ? 1 : null); let antes: number | null = null;
      const paso = (t: number) => { const x = Math.min(1, ((t + d0) / 90) * 0.7 + 0.15); M.intensity = x; if (q.includes('v')) { const f = t % 14 > 9 && t % 14 < 12; M.vuelo = f; ship.airborne = f; ship.airTime = f ? (t % 14) - 9 + 0.8 : 0; } if (q.includes('j')) { const v = vida(t); if (v !== antes) { antes = v; M.capa.pon(v); } } if (A) { A.intensity = x; if (q.includes('m')) A.setShip(ship, 1 / 60); A.tick(); } else while ((n - n0) * sd < t + 0.18) { M.step(n, (n - n0) * sd + 0.02); n++; } };
      const dt = A ? 1 / 60 : 0.1; paso(0); for (let i = 1; i * dt < sec - 0.05; i++) void ctx.suspend(i * dt).then(() => { try { paso(i * dt); } catch (e) { console.log('paso', i * dt, String(e)); } ctx.resume(); });
      const t0 = performance.now(), b: AudioBuffer = await ctx.startRendering(), ms = performance.now() - t0, L = b.getChannelData(0), D = b.getChannelData(1), o = new Int16Array(L.length * 2); let pk = 0; for (let i = 0; i < L.length; i++) { pk = Math.max(pk, Math.abs(L[i]!), Math.abs(D[i]!)); o[2 * i] = Math.max(-1, Math.min(1, L[i]!)) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, D[i]!)) * 32767; }
      await fetch('/__wav/' + z.replace(/[:.]/g, '-'), { method: 'POST', body: o }); return `${SONGS[k].name}: pico ${pk.toFixed(3)}, cálculo ${(ms / sec / 10).toFixed(1)} %, fuentes/s ${(total / sec).toFixed(0)}, a la vez ${tope}, vivas al final ${vivas}`;
    }, z)); await p.close();
  }));
} finally { await b.close(); await srv.close(); }
process.exit(0);
