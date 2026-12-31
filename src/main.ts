import { Game } from './game.ts';
import { recetas } from './render/recetas.ts';
import './render/vistas.ts';
import { L } from './ui/i18n.ts';
import { TODOS } from './levels/index.ts';
import { deDireccion, VIAJE } from './levels/viaje.ts';
import { GL } from './render/movil.ts'; import { ensayo, loadStore, saveStore } from './ui/store.ts'; import { esLocal } from './ui/local.ts'; import type { Modo } from './run/modos.ts';
import { Tuner } from './ui/tuner.ts';
import { aPantalla } from './ui/tactil.ts';
import { Ui } from './ui/ui.ts';
import { Huida } from './run/huida.ts';
import { abreReto, vigilaEnlace } from './run/pantallasReto.ts';

const store = loadStore(), P = new URLSearchParams(location.search), canvas = document.getElementById('c') as HTMLCanvasElement, game = new Game(canvas, store);
const infos = VIAJE.map(({ n: index, mundo: world }) => { const l = TODOS[index]!(); let m: [number, number, number] | undefined; return { index, world, id: l.id, name: l.name, hint: l.hint, length: l.length, sections: l.sections.map((s) => s.s), atajos: l.atajos.length, get medals() { return (m ??= game.medals.call({ lv: l } as Game)); } /* solo al pintar un nivel con récord: calcularlos todos al arrancar costaría */ }; });
const ui = new Ui(document.getElementById('ui')!, store, infos, {
  photo: () => game.photoMode(), huida: () => { aPantalla(); void Huida.portada(game); }, play: (i, m) => { aPantalla(); game.rival?.fuera(); void game.play(i, m); }, resume: () => { aPantalla(); game.resume(); }, restart: () => { aPantalla(); ui.hideAll(); game.cp = null; game.start(true); }, quit: () => game.quit(), settings: (s) => { store.settings = s; saveStore(store); game.applySettings(); }, preview: (i) => game.preview(i), trofeo: () => game.ship.trofeo.pon(store.trofeos.lleva), sound: (k) => game.audio.event({ t: 'ui', k }), firstGesture: () => void game.audio.resume().then(() => { game.audio.setVolumes(store.settings.volumes); if (game.mode === 'menu') game.audio.menuMusic(); }),
});
const tuner = new Tuner(); addEventListener('keydown', (e) => { if (e.code === 'F2') { e.preventDefault(); tuner.toggle(); } });
(window as any).__ec = game; (window as any).__recetas = recetas; if (P.has('gpu')) void import('three/webgpu').then((m: any) => ((window as any).__GPUTimer = m.GPUTimer));
(async () => {
  try {
    if (GL && !P.has('gl')) throw new Error('sin-webgpu'); /* WebGL2 no se mantiene: `?gl` queda solo para pruebas */ if (P.has('q')) store.settings.quality = +P.get('q')! as any; for (const o of (P.get('off') ?? '').split(',')) game.off.add(o);
    const nivel = deDireccion(P.get('nivel')), i0 = P.has('nivel') ? nivel : ui.sigue(), listo = game.init(ui, i0); if (!P.has('nivel')) { ui.showTitle(); vigilaEnlace(); void abreReto(game); } await listo; // el menú sale ya y el nivel que toca se va montando por detrás
    if (P.has('nivel')) { // modo de revisión: ?nivel=5&auto=60 juega solo; también por id, ?nivel=w12l1
      if (P.has('auto')) { const { pilot } = await import('../tools/bot/pilot.ts'); game.pilot = pilot(TODOS[nivel]!(), +(P.get('auto') || 60)); if (P.has('desde')) { const lv = TODOS[nivel]!(), S = +P.get('desde')!, d = S < 0 ? lv.length + S : S; let y = 0; game.pilot = (st) => { if (st.s < d) st.s = d; const f = lv.blocks.find((b) => b.role === 'floor' && b.s0 <= st.s && b.s1 > st.s && (b.x0 + b.x1) / 2 < 12 && b.x1 > 0); if (f) y += (f.y0 - y) * 0.05; if (st.t < 0.1 && f) y = f.y0; st.y = y + 2.2; st.x = 0; st.vy = 0; st.vx = 0; st.mode = 1; st.dead = 0; }; } } /* desde: vuelo de revisión sin chocar */ if (location.hash.startsWith('#reto=')) await abreReto(game); /* con un reto detrás, el piloto corre contra él */ else await game.play(nivel, /* ?modo=1 o 2, solo en local */ esLocal(location.hostname) ? (Math.min(2, Math.max(0, Math.floor(+(P.get('modo') ?? 0)) || 0)) as Modo) : 0); if (P.has('en') && esLocal(location.hostname)) { ensayo.on = true; game.ensaya(+P.get('en')!); }
    } else if (P.has('huida')) { // La Huida sola: ?huida=1&semilla=7&auto=60, y para probar &hasta=600 (metros por mapa), &tramo=3 y &mejoras=arco:2,warp:1; &larga=1 es el viaje entero y &medallas=36 finge esos puntos
      if (P.has('auto')) { const { pilotoVivo } = await import('../tools/bot/pilotoVivo.ts'); game.pilot = pilotoVivo(() => game.lv, +(P.get('auto') || 60)); }
      const n = (k: string) => (P.has(k) ? +P.get(k)! : undefined); await game.huir({ dia: P.get('dia') ?? undefined, larga: P.has('larga'), semilla: n('semilla'), hasta: n('hasta'), tramo: n('tramo'), puntos: n('medallas'), equipo: Object.fromEntries((P.get('mejoras') ?? '').split(',').filter(Boolean).map((q) => { const [a, b] = q.split(':'); return [a, +(b ?? 1)]; })) });
    }
    (window as any).__ready = true;
  } catch (e: any) { console.error(e); if (String(e?.message).includes('sin-webgpu')) ui.showError(L.error.webgpuTitle, L.error.webgpuBody); else ui.showError(L.error.startTitle, String(e?.message ?? e)); }
})();
