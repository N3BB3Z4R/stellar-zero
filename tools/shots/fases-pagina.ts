// Lo que `fases.ts` y `firefox.ts` meten en la página antes de cargarla: apunta cuándo pasa cada cosa sin tocar el juego. Vale para versiones anteriores.
export function espia() {
  const W = window as any, now = () => Math.round(performance.now()), F: any[] = (W.__fa = []), P: any[] = (W.__tu = []), M: any[] = (W.__mo = []), S = (W.__cod = new Map<any, string>()), G: any[] = (W.__lar = []), H: any[] = (W.__hue = []);
  const say = (k: string) => F.push([now(), k]);
  // tuberías y módulos: cuántos, de qué y cuánto código
  const D = W.GPUDevice?.prototype; if (D) {
    const m = D.createShaderModule; D.createShaderModule = function (d: any) { const a = performance.now(), r = m.call(this, d); S.set(r, d.code); M.push([now(), d.label ?? '', d.code.length, +(performance.now() - a).toFixed(1)]); return r; };
    for (const k of ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) { const o = D[k]; D[k] = function (d: any) { const c = d.compute ?? d.fragment ?? d.vertex, e = { t: now(), k, l: d.label ?? '', n: (S.get(c?.module) ?? '').length + (d.fragment ? (S.get(d.vertex.module) ?? '').length : 0), fin: 0, v: d.vertex && S.get(d.vertex.module), f: d.fragment && S.get(d.fragment.module), c: d.compute && S.get(d.compute.module), est: d.vertex ? JSON.stringify([d.fragment?.targets ? [...d.fragment.targets] : 0, d.primitive, d.depthStencil, d.multisample, d.vertex.buffers ? [...d.vertex.buffers] : 0]) : '' }; P.push(e); const a = performance.now(), r = o.call(this, d); if (r?.then) { const z = () => { e.fin = now(); }; r.then(z, z); } else e.fin = now(); (e as any).js = +(performance.now() - a).toFixed(1); return r; }; }
  }
  // tareas largas del hilo principal y huecos entre fotogramas (lo que se nota como tirón)
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) G.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); } catch { /* Firefox no las da */ }
  let last = performance.now(); const tick = () => { const n = performance.now(); if (n - last > 50) H.push([Math.round(last), Math.round(n - last), W.__ec?.mode ?? '', document.querySelector('.ec-load') ? 'carga' : document.querySelector('.ec-title, .ec-strip') ? 'menú' : '']); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  // qué pantalla se ve
  let was = ''; const see = () => { const e = document.querySelector('.ec-load'), k = e ? 'CARGA ' + (e.querySelector('p')?.textContent ?? '') : document.querySelector('.ec-error') ? 'ERROR ' + document.querySelector('.ec-error')!.textContent : document.querySelector('.ec-title') ? 'MENÚ' : document.querySelector('.ec-strip') ? 'NIVELES' : W.__ec?.mode ? 'juego ' + W.__ec.mode : ''; if (k !== was) { was = k; say('ve: ' + k); } }; setInterval(see, 25);
  // fases del juego, envolviendo sus funciones en cuanto existe
  let g: any; Object.defineProperty(W, '__ec', { configurable: true, get: () => g, set(v) { g = v; say('juego creado');
    const wrap = (o: any, k: string, n: string) => { const f = o?.[k]; if (typeof f !== 'function') return; o[k] = function (...a: any[]) { const t = performance.now(), r = f.apply(this, a), tag = n + (k === 'loadLevel' || k === 'play' || k === 'preview' ? ' ' + a[0] : ''); say('> ' + tag); const z = () => F.push([now(), '< ' + tag, Math.round(performance.now() - t)]); if (r?.then) r.then(z, z); else z(); return r; }; };
    wrap(v, 'init', 'init'); wrap(v, 'loadLevel', 'nivel'); wrap(v, 'warm', 'compilar'); wrap(v, 'start', 'salida'); wrap(v, 'play', 'jugar'); wrap(v, 'preview', 'vista'); wrap(v, 'rebuild', 'tubería de imagen'); wrap(v.mats, 'load', 'superficies'); wrap(v.ship, 'load', 'nave'); wrap(v.assets, 'load', 'piezas'); } });
}
