/** Pantallas de los retos: el panel al abrir un enlace, las iniciales de recreativa, el veredicto en la meta y copiar el enlace. */
import './reto.css';
import type { Game } from '../game.ts';
import { TODOS } from '../levels/index.ts'; import { numeroDe, parada } from '../levels/viaje.ts'; import { abierto } from '../ui/store.ts';
import { L, levelName } from '../ui/i18n.ts';
import { saveStore, vigente } from '../ui/store.ts';
import type { Store } from '../ui/store.ts';
import { clock, type Ui } from '../ui/ui.ts';
import { LETRAS, type Reto, cifraReto, enlace, leeReto, textoDe } from './reto.ts';
import { Rival } from './rival.ts';
import { TR } from './textosReto.ts';

const boton = (t: string, n = '') => `<button><span>${t}</span>${n ? `<small>${n}</small>` : ''}</button>`;
const fichas = (q: string) => `<span class="rt-ini">${[...q].map((c) => `<i>${c}</i>`).join('')}</span>`;
const limpia = () => history.replaceState(null, '', location.pathname + location.search);

/** Si la página se ha abierto con un reto, lo lee y pone el panel sobre la portada. Uno roto se queda en un aviso. */
export async function abreReto(g: Game): Promise<void> {
  const t = textoDe(location.hash); if (t === null) return; const r = await leeReto(t, (i) => TODOS[i]!().length);
  if (typeof r === 'string') { limpia(); const a = document.createElement('p'); a.className = 'rt-aviso'; a.setAttribute('role', 'alert'); a.textContent = TR()[r]; document.querySelector('.ec-title')?.appendChild(a); setTimeout(() => a.remove(), 7000); return; }
  panel(g, r);
}
/** Otro enlace pegado en la misma pestaña: como si se abriera de nuevas. */
export const vigilaEnlace = () => addEventListener('hashchange', () => { if (textoDe(location.hash) !== null) location.reload(); });

function panel(g: Game, r: Reto): void {
  const T = TR(), lv = TODOS[r.nivel]!(), donde = parada(r.nivel)!, mia = vigente(g.store.best[lv.id]), no = () => { limpia(); g.ui.showTitle(); }; g.preview(r.nivel);
  g.ui.ajena('reto', `<div class="rt-panel"><h1>${fichas(r.quien)}<span>${T.teReta('').trim()}</span></h1><div class="rt-mapa"><small>${L.worlds[donde.mundo]}, ${numeroDe(donde.mundo)}·${donde.k + 1}</small><b>${levelName(lv.id, lv.name)}</b></div>
    <dl><div class="suya"><dt>${T.suya}</dt><dd>${clock(r.tiempo)}</dd>${r.ayudas ? `<small>${T.ayudas}</small>` : ''}</div><div><dt>${T.tuya}</dt><dd>${mia ? clock(mia.time) : '<em>' + T.sinMarca + '</em>'}</dd></div></dl>
    <p>${T.corre}${!abierto(g.store, lv.id) ? `<br>${T.cerrado}` : ''}</p><nav class="ec-menu row">${boton(T.acepta)}${boton(T.luego)}</nav></div>${g.ui.legend(L.legend.choose, T.luego)}`, (s, item) => {
    const [a, b] = [...s.querySelectorAll<HTMLElement>('.ec-menu button')] as [HTMLElement, HTMLElement];
    item(a, () => { limpia(); g.rival?.fuera(); g.rival = new Rival(g, r); void g.play(r.nivel); }); item(b, no); return { filas: [[a, b]], atras: no };
  });
}

/** Tres ruletas de letras. Arriba y abajo cambian, izquierda y derecha mueven, y con teclado también vale escribirlas. */
export function firma(ui: Ui, store: Store, lista: () => void, atras: () => void): void {
  const T = TR(), N = LETRAS.length, v = [...(store.settings.iniciales ?? 'AAA')].map((c) => LETRAS.indexOf(c)); let k = 0;
  ui.ajena('firma', `<div class="rt-panel rt-firma"><h1><span>${T.firma}</span></h1><div class="rt-ruletas">${v.map(() => '<button><u data-d="-1">▲</u><small></small><b></b><small></small><u data-d="1">▼</u></button>').join('')}</div><p>${T.firmaNota}</p><nav class="ec-menu row">${boton(T.firmaLista)}</nav></div>${ui.legend(L.legend.choose, L.legend.back, '<kbd>↑</kbd><kbd>↓</kbd> <kbd>A-Z</kbd> <kbd>0-9</kbd>')}`, (s, item) => {
    const R = [...s.querySelectorAll<HTMLElement>('.rt-ruletas button')], ok = s.querySelector<HTMLElement>('.ec-menu button')!, F = [...R, ok];
    const pinta = (i: number) => { const e = R[i]!, z = [-1, 0, 1].map((d) => LETRAS[(v[i]! + d + N) % N]!), [a, c] = e.querySelectorAll('small'); a!.textContent = z[0]!; e.querySelector('b')!.textContent = z[1]!; c!.textContent = z[2]!; };
    const a = (i: number) => { k = Math.max(0, Math.min(3, i)); F[k]!.dispatchEvent(new PointerEvent('pointermove')); }, gira = (i: number, d: number) => { v[i] = (v[i]! + d + N) % N; pinta(i); ui['cb'].sound('move'); };
    R.forEach((e, i) => { pinta(i); item(e, () => a(i + 1), () => { k = i; }); e.addEventListener('wheel', (w) => { w.preventDefault(); gira(i, w.deltaY > 0 ? 1 : -1); }, { passive: false }); e.querySelectorAll<HTMLElement>('u').forEach((u) => u.addEventListener('click', (q) => { q.stopPropagation(); a(i); gira(i, +u.dataset.d!); })); });
    item(ok, () => { store.settings.iniciales = v.map((q) => LETRAS[q]).join(''); saveStore(store); lista(); }, () => { k = 3; });
    return { filas: [F], atras, mueve: (d) => { if (d === 'left' || d === 'right') a(k + (d === 'left' ? -1 : 1)); else if (k < 3) gira(k, d === 'up' ? -1 : 1); }, tecla: (c) => { if (c === 'Backspace') { if (k) a(k - 1); else atras(); return true; } const m = /^(?:Key|Digit|Numpad)([A-Z0-9])$/.exec(c); if (!m) return false; if (k < 3) { v[k] = LETRAS.indexOf(m[1]!); pinta(k); a(k + 1); } return true; } };
  });
}

/** Copia un texto o, si el navegador no deja, lo enseña ya seleccionado en `caja`. */
export async function copia(texto: string, caja: HTMLElement, bien: string): Promise<void> {
  const T = TR(); try { await navigator.clipboard.writeText(texto); caja.textContent = bien; } catch { caja.textContent = T.aMano; const i = document.createElement('input'); i.readOnly = true; i.value = texto; i.setAttribute('aria-label', T.aMano); caja.appendChild(i); i.focus(); i.select(); }
}

export interface FichaReto { /** el veredicto, ya en HTML */ html: string; boton: [string, string, () => void] | null }
/** Lo que un reto añade a los resultados: quién gana, si se corría contra alguien, y mandar esta vuelta. */
export function ficha(g: Game, tiempo: number, ayudas: boolean, marca: boolean, otra: () => void): FichaReto {
  const T = TR(), r = g.rival?.ghost ? g.rival.r : null, d = r ? Math.round(tiempo * 100) - Math.round(r.tiempo * 100) : 0, s = (Math.abs(d) / 100).toFixed(2).replace('.', L.decimal), vuelta: Omit<Reto, 'quien'> = { nivel: g.levelIndex, tiempo, ayudas, ghost: g.rec.slice() };
  const manda = async () => { const c = document.querySelector<HTMLElement>('.rt-copia'), quien = g.store.settings.iniciales; if (!c || !quien) return; try { await copia(enlace(await cifraReto({ ...vuelta, quien })), c, T.copiado); } catch (e) { console.warn(e); c.textContent = T.falla; } };
  const va = () => { if (g.store.settings.iniciales) void manda(); else firma(g.ui, g.store, () => { otra(); void manda(); }, otra); };
  return { html: r ? `<div class="rt-fin ${d < 0 ? 'si' : d ? 'no' : ''}"><b>${d ? (d < 0 ? T.ganas : T.faltan)(s) : T.empate}</b><small>${T.contra(r.quien, clock(r.tiempo))}</small></div>` : '', boton: (r || marca) && parada(g.levelIndex) ? [r ? T.devolver : T.retar, '', va] : null };
}
