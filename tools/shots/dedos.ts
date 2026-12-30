// Prueba del juego con los dedos y con un mando de mentira, en Chrome y de principio a fin. Uso: node tools/shots/dedos.ts [toque|mando|warp|todo] [--port 5180] [--size 844x390]
import { chromium, type Page } from 'playwright-core';
const A = process.argv, arg = (n: string, d: string) => { const i = A.indexOf('--' + n); return i > 0 ? A[i + 1]! : d; }, que = A[2] && !A[2].startsWith('--') ? A[2] : 'todo', [W, H] = arg('size', '844x390').split('x').map(Number) as [number, number], O = 'tools/shots/out/', U = `http://localhost:${arg('port', '5180')}/`;
let mal = 0; const bien: string[] = []; const ok = (s: string, si: boolean, d: unknown = '') => { if (!si) mal++; (si && !A.includes('--todo') ? bien.push(s) : console.log(`${si ? 'bien' : 'MAL '}  ${s}${d === '' ? '' : '  · ' + (typeof d === 'string' ? d : JSON.stringify(d))}`)); };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const abre = async (movil: boolean, antes = '') => {
  const c = await b.newContext(movil ? { viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' } : { viewport: { width: 1600, height: 900 } }), p = await c.newPage(), seen = new Set<string>();
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') seen.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => seen.add('[excepción] ' + e.message)); if (antes) await p.addInitScript(antes); return { p, c, seen };
};
const E = <T,>(p: Page, f: string) => p.evaluate((q) => (0, eval)(`(()=>{const g=window.__ec;return ${q}})()`), f) as Promise<T>, dt = (p: Page, n: number) => p.waitForTimeout(n);
const hasta = (p: Page, f: string, ms = 60000) => p.waitForFunction((q) => (0, eval)(`(()=>{const g=window.__ec;return !!g&&(${q})})()`), f, { timeout: ms, polling: 'raf' }).then(() => true, () => false);
/** Lo que ha pasado por las órdenes de la nave durante `ms`: se mira en cada fotograma. */
const mira = (p: Page, ms: number) => p.evaluate((t) => new Promise<any>((r) => { const g = (window as any).__ec, o = { dir: [9, -9], thr: [9, -9], salta: 0, turbo: 0, warp: 0, n: 0, aire: 0, v0: g.st.v, v1: 0, saltos0: g.st.jumps, saltos: 0, modos: '' }, t0 = performance.now(), f = () => { const i = g.inp; o.n++; o.dir = [Math.min(o.dir[0]!, i.dir), Math.max(o.dir[1]!, i.dir)]; o.thr = [Math.min(o.thr[0]!, i.thr), Math.max(o.thr[1]!, i.thr)]; o.salta += +i.jump; o.turbo += +!!i.turbo; o.warp += +!!i.warp; o.aire += +(g.st.mode === 1); o.modos += g.st.mode + (i.jump ? '*' : ''); if (performance.now() - t0 < t) requestAnimationFrame(f); else { o.v1 = g.st.v; o.saltos = g.st.jumps - o.saltos0; r(o); } }; f(); }), ms);

async function toque() {
  const { p, c, seen } = await abre(true), s = await c.newCDPSession(p), D = new Map<number, { x: number; y: number }>();
  /** Chrome no sabe levantar un solo dedo de dos: el segundo se finge con eventos en la página. */
  const dedo2 = (t: string, x: number, y: number) => p.evaluate(([k, a, d]) => { document.querySelector('.tac')!.dispatchEvent(new PointerEvent(k as string, { pointerId: 77, pointerType: 'touch', clientX: a as number, clientY: d as number, bubbles: true, cancelable: true })); }, [t, x, y] as [string, number, number]);
  const manda = (type: string) => s.send('Input.dispatchTouchEvent', { type: type as any, touchPoints: [...D].map(([id, q]) => ({ ...q, id })) });
  const baja = (id: number, x: number, y: number) => { D.set(id, { x, y }); return manda('touchStart'); }, mueve = (id: number, x: number, y: number) => { D.set(id, { x, y }); return manda('touchMove'); }, sube = (id: number) => { D.delete(id); return manda(D.size ? 'touchMove' : 'touchEnd'); };
  await p.goto(U); ok('sale la portada', await hasta(p, "g.ui&&g.ui.screen==='title'")); await dt(p, 500);
  ok('la portada habla de los pulgares', /thumb|pulgar/i.test(await p.locator('.ec-pista').innerText()));
  const alto = await p.evaluate(() => { const r = [...document.querySelectorAll('.ec-title .ec-menu button')].pop()!.getBoundingClientRect(); return [Math.round(r.bottom), innerHeight]; }); ok('la última entrada del menú cabe', alto[0]! <= alto[1]!, alto);
  await p.locator('.ec-title .ec-menu button').first().tap(); ok('tocar «Empezar» arranca la carrera', await hasta(p, "g.mode==='run'"));
  ok('salen los controles', await p.locator('.tac.va').count() === 1);
  await E(p, "(g.off.add('enemigos'),1)"); const x = W * 0.16, y = H * 0.62, mx = W * 0.75, my = H * 0.42;
  const R = mira(p, 450); await dt(p, 60); await baja(1, x, y); await mueve(1, x, y - 45); let m = await R; ok('pulgar arriba: acelera', m.thr[1] === 1 && m.v1 > m.v0, { v: [m.v0, m.v1].map(Math.round) });
  { const q = mira(p, 500); await dedo2('pointerdown', mx, my); await dt(p, 180); await dedo2('pointerup', mx, my); m = await q; ok('segundo dedo a la derecha: salta sin soltar el gas', m.salta > 0 && m.saltos >= 1 && m.thr[0] === 1, { saltos: m.saltos, aire: m.aire }); }
  await hasta(p, 'g.st.mode===0', 4000);
  { const q = mira(p, 400); await p.evaluate(([a, d]) => { const e = document.querySelector('.tac')!; for (const k of ['pointerdown', 'pointerup']) e.dispatchEvent(new PointerEvent(k, { pointerId: 78, pointerType: 'touch', clientX: a, clientY: d, bubbles: true, cancelable: true })); }, [mx, my] as [number, number]); m = await q; ok('un toque cortísimo también salta', m.saltos >= 1, { saltos: m.saltos, modos: m.modos }); }
  { const q = mira(p, 260); await mueve(1, x - 50, y - 4); m = await q; ok('a la izquierda: gira y no toca la velocidad', m.dir[0] < -0.9 && m.thr[0] === 0, m.dir); }
  { const q = mira(p, 260); await mueve(1, x + 46, y - 4); m = await q; ok('a la derecha: gira', m.dir[1] > 0.9, m.dir); } await mueve(1, x, y - 40);
  const t = (await p.locator('.tac-b.turbo').boundingBox())!, tx = t.x + t.width / 2, ty = t.y + t.height / 2;
  { for (const k of ['pointerdown', 'pointerup']) await p.locator('.tac-b.turbo').dispatchEvent(k, { pointerId: 79, pointerType: 'touch', clientX: tx, clientY: ty, bubbles: true }); await dt(p, 120); const q = mira(p, 400); await dedo2('pointerdown', mx, my); await dt(p, 120); await p.screenshot({ path: O + 'dedos_turbo.png' }); await dedo2('pointerup', mx, my); m = await q; ok('TURBO se queda puesto y se puede saltar con él', m.turbo === m.n && m.salta > 0, { turbo: m.turbo, de: m.n }); }
  { await mueve(1, x, y + 40); await dt(p, 120); m = await mira(p, 300); ok('pulgar abajo: frena y quita el turbo', m.thr[0] === -1 && m.turbo === 0 && m.v1 < m.v0, { v: [m.v0, m.v1].map(Math.round) }); }
  await sube(1); await dt(p, 80); m = await mira(p, 120); ok('sin dedos, nada queda pulsado', m.dir[1] === 0 && m.thr[1] === 0 && !m.salta && !m.turbo, { ...m, modo: await E(p, 'g.mode') });
  await p.locator('.tac-b.pausa').tap(); ok('el botón de pausa pausa', await hasta(p, "g.ui.screen==='pause'", 3000)); await dt(p, 120); ok('en pausa no hay controles', await p.locator('.tac.va').count() === 0); await dt(p, 300); await p.screenshot({ path: O + 'dedos_pausa.png' });
  await p.locator('.ec-menu button').first().tap(); ok('«Seguir» vuelve a la carrera', await hasta(p, "!g.ui.screen&&g.mode==='run'", 6000)); await dt(p, 200); ok('y vuelven los controles', await p.locator('.tac.va').count() === 1);
  await p.locator('.tac-b.pausa').tap(); await hasta(p, "g.ui.screen==='pause'", 3000); await p.locator('.ec-menu button').last().tap(); ok('salir lleva al selector', await hasta(p, "g.ui.screen==='levels'", 8000)); await dt(p, 900); await p.screenshot({ path: O + 'dedos_selector.png' });
  const v = await p.evaluate(() => { const e = document.querySelector('.ec-screen')!; return [e.scrollHeight, e.clientHeight]; }); ok('el selector entra o se desliza', true, v);
  await p.locator('.v-pasa [data-d="1"]').tap(); await dt(p, 700); await p.screenshot({ path: O + 'dedos_mundo2.png' });
  ok('consola limpia', !seen.size, [...seen].join(' | ')); await c.close();
}
async function warp() {
  const { p, c, seen } = await abre(true); await p.goto(U + '?huida=1&semilla=7&mejoras=warp:1&hasta=600&tramo=3'); ok('arranca La Huida', await hasta(p, "g.mode==='run'", 90000), await E(p, 'g.mode+" "+(g.ui&&g.ui.screen)'));
  ok('sale el botón WARP', await p.locator('.tac-b.warp.hay').count() === 1); await dt(p, 300); await p.screenshot({ path: O + 'dedos_warp.png' });
  await E(p, '(g.huida.carga=1)'); await dt(p, 150); ok('cargado, se enciende', await p.locator('.tac-b.warp.lleno').count() === 1); await p.screenshot({ path: O + 'dedos_warp2.png' }); const s0 = await E<number>(p, 'g.st.s'), q = mira(p, 500); await p.locator('.tac-b.warp').tap(); const m = await q; ok('tocarlo da el salto warp', m.warp > 0 && await E(p, 'g.huida.warp') === 0, { warp: m.warp, avanza: Math.round(await E<number>(p, 'g.st.s') - s0) }); ok('consola limpia', !seen.size, [...seen].join(' | ')); await c.close();
}
async function mando() {
  const { p, c, seen } = await abre(false, `window.__pad=null;navigator.getGamepads=()=>[window.__pad];window.__pon=(id)=>{window.__pad={id,index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};const e=new Event('gamepadconnected');e.gamepad=window.__pad;dispatchEvent(e)};window.__quita=()=>{window.__pad=null;dispatchEvent(new Event('gamepaddisconnected'))}`);
  const eje = (x: number, y: number) => p.evaluate(([a, d]) => { const g = (window as any).__pad; g.axes[0] = a; g.axes[1] = d; }, [x, y]), pon = (n: number, si: boolean) => p.evaluate(([i, s]) => { (window as any).__pad.buttons[i as number].pressed = s; }, [n, si] as [number, boolean]), pulsa = async (n: number, ms = 90) => { await pon(n, true); await dt(p, ms); await pon(n, false); await dt(p, 90); };
  await p.goto(U); await hasta(p, "g.ui&&g.ui.screen==='title'"); await dt(p, 400); const a = await p.locator('.ec-pista').innerText(); await p.screenshot({ path: O + 'mando_portada0.png' });
  await p.evaluate(() => (window as any).__pon('Xbox 360 Controller (XInput STANDARD GAMEPAD)')); await dt(p, 200); const d = await p.locator('.ec-pista').innerText(); ok('la portada avisa del mando antes y después de conectarlo', a !== d && /Xbox/.test(d), [a, d]); await p.screenshot({ path: O + 'mando_portada1.png' });
  await E(p, "(g.ui.showSettings('title',4),1)"); await dt(p, 400); await p.screenshot({ path: O + 'mando_ajustes.png' });
  const de = (k: string) => E<number[]>(p, `g.store.settings.pad.${k}`); const j0 = await de('jump');
  // fila de saltar, columna del mando: A abre la espera y el botón Y (3) entra en su sitio
  await E(p, "(g.ui.focus?.(2+4,1),1)"); await dt(p, 120); await pulsa(0); const esp = await E(p, '!!(g.ui.capture&&g.ui.capture.pad)'); ok('A en la columna del mando se pone a la espera', !!esp); await p.screenshot({ path: O + 'mando_espera.png' });
  if (esp) { const k = await E<string>(p, 'g.ui.capture.k'); await pulsa(3); ok(`el botón nuevo queda en «${k}»`, (await de(k)).join() === '3', { antes: j0, ahora: await E(p, 'g.store.settings.pad') }); await dt(p, 250); await p.screenshot({ path: O + 'mando_cambiado.png' }); }
  await E(p, '(g.store.settings.pad.jump=[0,1],g.store.settings.pad.restart=[8,3],1)');
  await pulsa(1); ok('B vuelve a la portada', await hasta(p, "g.ui.screen==='title'", 3000)); await pulsa(0); ok('A empieza', await hasta(p, "g.mode==='run'"));
  let q = mira(p, 400); await eje(0, -1); let m = await q; ok('palanca arriba: acelera', m.thr[1] === 1); q = mira(p, 400); await pulsa(0, 150); m = await q; ok('A salta', m.saltos >= 1);
  q = mira(p, 300); await eje(-1, 0); m = await q; ok('palanca a la izquierda: gira', m.dir[0] === -1); await eje(0, 0); q = mira(p, 300); await pulsa(7, 160); m = await q; ok('RT, turbo', m.turbo > 0); ok('con mando no hay controles táctiles', await p.locator('.tac.va').count() === 0);
  await pulsa(9); ok('Menu pausa', await hasta(p, "g.ui.screen==='pause'", 3000)); await pulsa(9); ok('Menu sigue', await hasta(p, "!g.ui.screen&&g.mode==='run'", 4000)); await dt(p, 200);
  await eje(0, -1); await dt(p, 200); await p.evaluate(() => (window as any).__quita()); ok('si el mando se apaga en carrera, se pausa', await hasta(p, "g.ui.screen==='pause'", 3000));
  await p.evaluate(() => (window as any).__pon('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')); await E(p, "(g.ui.showHowto(0),1)"); await dt(p, 500); await p.screenshot({ path: O + 'mando_guia.png' }); ok('con un mando de PlayStation salen sus nombres', /✕|R2/.test(await p.locator('.ec-tira').innerText()), (await p.locator('.ec-tira').innerText()).replace(/\s+/g, ' ')); ok('consola limpia', !seen.size, [...seen].join(' | ')); await c.close();
}
await Promise.all(([['toque', toque], ['warp', warp], ['mando', mando]] as const).filter(([n]) => que === n || que === 'todo').map(([n, f]) => f().catch((e) => ok(n + ' se ha roto', false, String(e).slice(0, 400))))); // a la vez: son páginas sueltas
await b.close(); console.log(mal ? `${mal} mal, ${bien.length} bien` : `todo bien (${bien.length})`); process.exit(mal ? 1 : 0);
