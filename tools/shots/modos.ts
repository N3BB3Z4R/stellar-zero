// Los tres modos: selector, meta y Three Lives con sus tres caídas. Uso: PUERTO=5191 node tools/shots/modos.ts <selector|mundos|texto|meta|vidas> [es|en] ["1600x900 412x915:t …", con :t de dedos]
import { chromium } from 'playwright-core'; import { partida } from './viaje.ts';
const [, , que = 'selector', lang = 'es', tam = '1600x900 412x915:t 915x412:t'] = process.argv, dir = `http://localhost:${process.env.PUERTO ?? 5191}/`, sal = (n: string) => `tools/shots/out/modos_${n}_${lang}.jpg`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--mute-audio'] });
await Promise.all(tam.split(' ').slice(0, 3).map(async (x) => {
  const [m, t] = x.split(':'), [w, h] = m!.split('x').map(Number), c = await b.newContext({ viewport: { width: w!, height: h! }, hasTouch: !!t, isMobile: !!t }), p = await c.newPage(); p.on('pageerror', (e) => console.log(m, 'ERR', e.message)); p.on('console', (e) => { if (e.type() === 'error') console.log(m, 'CONSOLA', e.text().slice(0, 200)); });
  const foto = async (n: string) => { await p.screenshot({ path: sal(`${que}_${n}_${w}`), type: 'jpeg', quality: 88 }); }, G = (js: string) => p.evaluate(js), hasta = (js: string, ms = 60000) => p.waitForFunction(js, undefined, { timeout: ms });
  await p.addInitScript((s) => { if (!localStorage.getItem('stellar-zero:store')) localStorage.setItem('stellar-zero:store', s); }, JSON.stringify(partida(que === 'mundos' ? 'llena' : 'media', lang)));
  if (que === 'vidas') {
    await p.goto(`${dir}?q=1&nivel=0&modo=2&auto=80`); await hasta(`window.__ec?.mode === 'run' && __ec.st.t > 1`, 90000); await foto('0');
    await G(`(() => { window.__cu = []; let a = ''; setInterval(() => { const x = __ec.mode + ' caídas ' + __ec.vd.caidas; if (x !== a) { a = x; __cu.push(x + ' en ' + Math.round(__ec.st.s) + ' m, ' + __ec.st.t.toFixed(1) + ' s'); } }, 40); })()`);
    // tras el primer control, tres caídas: las dos primeras vuelven a él y la tercera a la salida
    for (let n = 1; n <= 3; n++) { await hasta(`__ec.mode === 'run' && __ec.st.s > 700`, 60000).catch(() => 0); await G(`__ec.st.dead = 0, __ec.st.y = -30`); await hasta(`__ec.mode === 'dead'`, 9000).catch(() => console.log('no muere')); await p.waitForTimeout(250); await foto(`c${n}`); await hasta(`__ec.mode !== 'dead'`, 9000); await p.waitForTimeout(500); console.log(m, 'caída', n, await G(`JSON.stringify({ modo: __ec.modo, fase: __ec.mode, s: Math.round(__ec.st.s), t: +__ec.st.t.toFixed(1), vidas: document.querySelector('.caidas')?.getAttribute('aria-label'), oculto: document.querySelector('.caidas')?.hidden })`)); await foto(`d${n}`); }
    console.log(m, 'cuenta:', await G(`__cu.join(' | ')`));
  } else {
    await p.goto(`${dir}?q=1`); await hasta(`window.__ec?.mode === 'menu' && __ec.pipe`); await p.waitForTimeout(1200);
    if (que === 'selector') for (const [n, i, js] of [['run', 11, ''], ['rush', 5, `u.act('down'); u.act('left')`], ['cerrado', 9, `u.act('down'); u.act('right')`], ['tres', 1, `u.act('down'); u.act('right'); u.act('right')`]] as const) {
      await G(`(() => { const u = __ec.ui; u.store.modo = 0; u.current = u.levels[${i}]; u.showLevelSelect(u.levels[${i}].world); u.act('down'); u.act('up'); ${js} })()`); await p.waitForTimeout(900); await foto(n);
      console.log(m, n, await G(`JSON.stringify({ sobra: Math.round(innerHeight - document.querySelector('.v-ruta').getBoundingClientRect().bottom), aire: Math.round(document.querySelector('.v-mundo').getBoundingClientRect().top - document.querySelector('.hu-banda').getBoundingClientRect().bottom), on: document.querySelector('.ec .on')?.className, modo: __ec.store.modo, botones: [...document.querySelectorAll('.v-modo')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), e.scrollWidth > e.clientWidth + 1 ? 'CORTADO' : ''].join(' '); }), ficha: (() => { const r = document.querySelector('.ec-lv.sel').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(' '); })() })`));
    }
    if (que === 'texto') for (const q of [1, 2]) { await G(`(() => { const u = __ec.ui; u.store.modo = ${q}; u.current = u.levels[1]; u.showLevelSelect(0); u.act('down'); u.act('up'); u.act('down'); })()`); await p.waitForTimeout(700); await foto(String(q)); }
    if (que === 'mundos') for (const i of [7, 22, 25]) { await G(`(() => { const u = __ec.ui; u.store.modo = 0; u.current = u.levels[${i}]; u.showLevelSelect(u.levels[${i}].world); })()`); await p.waitForTimeout(700); await foto(String(i)); }
    if (que === 'meta') for (const [n, r] of Object.entries({ run: { modo: 0, medal: 3, chapa: { medal: 3, rush: false, tres: false, alas: true }, chapaAntes: { medal: 0, rush: false, tres: false, alas: false }, limpia: true, abre: 1, caidas: 0 }, rush: { modo: 1, medal: 0, chapa: { medal: 2, rush: true, tres: false, alas: false }, chapaAntes: { medal: 2, rush: false, tres: false, alas: false }, limpia: false, abre: 2, caidas: 2 }, tres: { modo: 2, medal: 0, chapa: { medal: 3, rush: true, tres: true, alas: true }, chapaAntes: { medal: 3, rush: true, tres: false, alas: true }, limpia: true, caidas: 0 } })) {
      await G(`__ec.ui.showResult(${JSON.stringify({ levelIndex: 1, time: 61.234, fuel: 62, chain: 5, shield: 75, medals: [60, 70, 82], record: true, assisted: false, prevBest: 64.1, ...r })})`); await p.waitForTimeout(250); await foto(`${n}_antes`); await p.waitForTimeout(1500); await foto(n);
    }
  }
}));
await b.close();
