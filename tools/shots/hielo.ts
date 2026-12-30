// Láminas del banco del hielo. Uso: node tools/shots/hielo.ts <etiqueta> "<consulta1>" "<consulta2>" …   (PUERTO, el de `npx vite --port`)
import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs';
const [, , tag, ...qs] = process.argv, out = 'tools/shots/out'; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), seen = new Set<string>();
p.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'debug') seen.add(m.text().slice(0, 700)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message));
let i = 0; for (const q of qs) { await p.goto(`http://localhost:${process.env.PUERTO ?? 5301}/hielo-lab.html?${q}`); await p.waitForFunction(() => (window as any).__ready, null, { timeout: 40000 }).catch(() => seen.add('no arrancó ' + q)); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/h_${tag}_${i++}.jpg`, type: 'jpeg', quality: 90 }); }
for (const t of [...seen].slice(0, 8)) console.log(t); await b.close();
