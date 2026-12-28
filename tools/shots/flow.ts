// Recorrido con teclado: menú → nivel → pausa → muerte → reintento. Uso: node tools/shots/flow.ts [puerto]
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const log: Record<string, number> = {}; p.on('console', (m) => { if (m.type() !== 'log' && m.type() !== 'debug') { const k = `[${m.type()}] ${m.text().slice(0, 170)}`; log[k] = (log[k] ?? 0) + 1; } }); p.on('pageerror', (e) => { log['EXC ' + e.message.slice(0, 200)] = 1; });
await p.goto(`http://localhost:${process.argv[2] ?? process.env.PUERTO ?? 5180}/?q=2`); await p.waitForFunction(() => (window as any).__ready, undefined, { timeout: 40000 });
let n = 0; const st = () => p.evaluate(() => { const g = (window as any).__ec; return { mode: g.mode, s: Math.round(g.st?.s ?? -1), dead: g.st?.dead, fuel: g.st?.fuel, ctx: g.audio?.ctx?.state }; });
const snap = async (t: string) => { await p.screenshot({ path: `tools/shots/out/flow${n++}.jpg`, quality: 85, type: 'jpeg' }); console.log(t, JSON.stringify(await st())); };
const key = async (k: string, ms = 60, wait = 900) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); await p.waitForTimeout(wait); };
await p.waitForTimeout(1500); await snap('menú'); await key('Enter', 60, 1200); await snap('Enter 1'); await key('Enter', 60, 4500); await snap('Enter 2');
await p.keyboard.down('ArrowUp'); await p.waitForTimeout(2500); await snap('acelerando'); await p.keyboard.up('ArrowUp'); await key('Escape', 60, 700); await snap('pausa'); await key('Escape', 60, 1500);
await p.keyboard.down('ArrowUp'); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(2600); await snap('hacia el vacío'); await p.keyboard.up('ArrowLeft'); await p.keyboard.up('ArrowUp'); await p.waitForTimeout(2500); await snap('tras morir');
for (const [k, v] of Object.entries(log).slice(0, 9)) console.log(v + '×', k); await b.close();
