import { chromium } from 'playwright-core'; const [, , url = `http://localhost:${process.env.PUERTO ?? 5180}/?q=2&nivel=0&auto=60`, sec = '25'] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), t = Date.now(); let n = 0;
const say = (m: string) => { if (n++ < 12) console.log(((Date.now() - t) / 1000).toFixed(1), m.slice(0, 260)); };
p.on('console', (m) => { if (m.type() !== 'debug') say(m.type() + ' ' + m.text()); }); p.on('pageerror', (e) => say('ERR ' + e.stack)); p.on('framenavigated', (f) => say('nav ' + f.url()));
await p.goto(url); const ok = await p.waitForFunction(() => (window as any).__ready && (window as any).__ec.st.t > 0.05, undefined, { timeout: +sec * 1000 }).then(() => 1, () => 0); say(ok ? 'lista' : 'NO CARGA'); await b.close();
