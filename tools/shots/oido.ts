// Oír sin oídos: toca escenas fijas de sonido fuera de tiempo real y las guarda para medirlas con oido.py. Levanta su propio servidor y lo cierra.
// Uso: node tools/shots/oido.ts <antes|ahora> [escenas,…]   (en el 5298; «antes» lee tools/shots/out/audio-antes)
import { createWriteStream, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const [tag = 'ahora', which = ''] = process.argv.slice(2), port = Number(process.env.PUERTO_OIDO ?? 5298), out = 'tools/shots/out/oido'; mkdirSync(out, { recursive: true });
const srv = await createServer({ configFile: false, root: process.cwd(), cacheDir: 'tools/shots/out/.vite', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { port, strictPort: true, hmr: false },
  plugins: [{ name: 'guarda', configureServer(s) { s.middlewares.use('/__guarda', (q, r) => { const [n, sigue] = (q.url ?? '').slice(1).split('?'), f = createWriteStream(`${out}/${n!.replace(/[^\w]/g, '')}.f32`, { flags: sigue ? 'a' : 'w' }); q.pipe(f); f.on('finish', () => r.end('ok')); }); } }] }); await srv.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--js-flags=--expose-gc'] });
try {
  const p = await b.newPage(); p.on('console', (m) => { if (m.type() !== 'debug' && !/WebSocket|websocket|Vite/.test(m.text())) console.log('  [pág]', m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log('  [error]', e.message));
  await p.route('**/oido.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>oido</title>' })); await p.goto(`http://localhost:${port}/oido.html`);
  const names: string[] = await p.evaluate(async () => Object.keys((await import('/tools/shots/oido-escenas.ts' as any)).ESCENAS));
  for (const n of which ? which.split(',') : names) { const r = await p.evaluate(async ([t, k]) => (await import('/tools/shots/oido-escenas.ts' as any)).toca(t, k), [tag, n] as const); console.log(tag, n, JSON.stringify(r)); }
} finally { await b.close(); await srv.close(); }
process.exit(0);
