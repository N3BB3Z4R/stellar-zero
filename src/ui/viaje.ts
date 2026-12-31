/** Elegir nivel: el viaje de la huida. Un mundo a la vez en grande, sus tres mapas en fichas y, abajo, la ruta entera con la máquina detrás. */
import './viaje.css';
import { ATAJO, chapa, COSECHADORA, LOCK, medal, NAVE_LADO, pieza } from './art.ts';
import { merecida } from './cuenta.ts';
import type { falta } from './cuenta.ts';
import { L, levelHint, levelName } from './i18n.ts';
import { enObras, MUNDOS } from '../levels/viaje.ts';
import { DIFICULTAD } from '../levels/dificultad.ts';
import { estampa } from './estampas.ts';
import { SIGNALS } from './senales.ts';
import { trofeo } from './trofeos.ts'; import { ARMA, arsenalDe } from '../run/trofeos.ts'; import { nivel } from '../run/mods.ts';
import { chapaDe, completa, marcas as delModo, modoAbierto, MODOS, modoPara } from '../run/modos.ts';
import type { Modo } from '../run/modos.ts';
import { medio } from './entrada.ts';
import { abierto as seAbre, vigente } from './store.ts';
import type { Store } from './store.ts';
import { clock, esc, objetivo } from './ui.ts';
import type { Item, LevelInfo } from './ui.ts';

export type Dir = 'up' | 'down' | 'left' | 'right';
/** Lo que la interfaz le presta a esta pantalla. */
export interface Prestado {
  s: HTMLElement; store: Store; /** Los del viaje, en su orden: tres por mundo. */ levels: LevelInfo[]; /** Número del mapa en el que se empieza, y del que toca. */ en: number; sigue: number; /** Contenido de la banda de La Huida. */ banda: string; quieto: boolean;
  /** `paso`: ¿se elige con solo pasar el ratón por encima? */ item(e: HTMLElement, it: Item, paso?: boolean): void;
  foco(e: HTMLElement, sonido?: boolean): void; volver(): void; huida(): void; juega(i: number, modo: Modo): void; niega(e: HTMLElement): void; mira(i: number): void; tinta(w: number): void; suena(): void; /** Una medalla ha subido: hay que guardar. */ sucio(): void; /** Pone o quita de la nave el arma de ese caudillo. */ trofeo(n: number): void;
  /** Cambia entre el progreso normal y todos los mapas abiertos. Solo viene al jugar en local. */ todos?(): void;
  queda(lv: LevelInfo): ReturnType<typeof falta>; vistos(lv: LevelInfo): number;
}
export interface Mando { filas: HTMLElement[][]; mueve(a: Dir, r: number): void; pestana(d: number): void; empieza(): void }

const N = MUNDOS.length;
const dato = (t: string, v: string, cls = '') => `<div class="${cls}"><dt>${t}</dt><dd>${v}</dd></div>`;

/** De uno a cinco galones, encendidos con el color del mundo. */
const galones = (id: string) => { const n = DIFICULTAD[id]; return n ? `<span class="dif" role="img" aria-label="${L.levels.dificultad(n)}" title="${L.levels.dificultad(n)}">${[1, 2, 3, 4, 5].map(q => `<u class="${q <= n ? 'si' : ''}"></u>`).join('')}</span>` : ''; };
const largo = (lv: LevelInfo) => dato(L.levels.largo, `${Math.round(lv.length).toLocaleString(L.locale)} m`);

export function viaje(p: Prestado): Mando {
  const { s, store, levels } = p, T = L.levels;
  let w = -1, k = 0, visto = -1, rueda = 0; // `w` es el puesto en el viaje; el índice de código, que es el de los nombres y colores, `MUNDOS[w]`
  const abierto = (i: number) => !!levels[i] && seAbre(store, levels[i]!.id), entra = (m: number) => [0, 1, 2].some(j => abierto(m * 3 + j)), toca = Math.max(0, levels.findIndex(l => l.index === p.sigue)), nave = Math.floor(toca / 3);
  /** El que hay que acabar para abrir ese: los que están en obras no cuentan. */ const llave = (i: number) => { let q = i - 1; while (q > 0 && enObras(levels[q]!.id)) q--; return levels[q]; };
  const nombre = (lv: LevelInfo) => esc(levelName(lv.id, lv.name));

  // cuentas de toda la ruta
  const de = { rush: 0, tres: 0, alas: 0 }; let got = 0, atajos = 0, deAtajos = 0;
  for (const lv of levels) {
    const todo = store.best[lv.id], rec = vigente(todo);
    if (rec && !rec.assisted && lv.medals) { const m = merecida(rec.time, lv.medals, rec.medal); if (m > rec.medal) { rec.medal = m; p.sucio(); } } // una marca de antes que ya baja del corte de ahora se lleva su medalla; ninguna baja
    const c = chapaDe(store, lv.id); got += c.medal; for (const q of ['rush', 'tres', 'alas'] as const) if (c[q]) de[q]++;
    atajos += p.vistos(lv); deAtajos += lv.atajos ?? 0;
  }
  const marcas = (m: number) => [0, 1, 2].map(j => { const lv = levels[m * 3 + j], c = lv ? chapaDe(store, lv.id) : null, n = c?.medal ?? 0; return `<span class="${c && completa(c) ? 'pla' : ''}${c?.rush ? ' ru' : ''}${c?.tres ? ' tr' : ''}${lv && !n && enObras(lv.id) ? ' ob' : ''}">${[1, 2, 3].map(q => `<u class="${n >= q ? 'si' : ''}"></u>`).join('')}</span>`; }).join('');

  s.innerHTML = `<header class="ec-head"><button class="ec-back">${L.menu.back}</button><h1>${L.menu.levels}</h1><span class="total"><span>${T.points(`<b>${got}</b>`, levels.length * 3)}</span>${(['rush', 'tres', 'alas'] as const).map(q => (de[q] ? `<span class="pla">${pieza(q)}<b>${de[q]}</b></span>` : '')).join('')}${deAtajos ? `<span class="ata">${ATAJO}${T.totalAtajos(`<b>${atajos}</b>`, deAtajos)}</span>` : ''}</span></header>
    <button class="hu-banda">${p.banda}</button>
    <section class="v-mundo"><div class="num"><i></i><b></b></div><div class="rot"><div class="v-pasa"><button data-d="-1" tabindex="-1" aria-label="${T.anterior}"><kbd>Q</kbd></button><span></span><button data-d="1" tabindex="-1" aria-label="${T.siguiente}"><kbd>E</kbd></button></div><h2></h2><p></p></div></section>
    <div class="v-fichas"><button class="ec-lv"></button><button class="ec-lv"></button><button class="ec-lv"></button><button class="v-tro"></button><div class="v-modos" role="group" aria-label="${L.modos.titulo}">${MODOS.map(() => '<button class="v-modo"></button>').join('')}</div></div>
    <div class="v-ruta ec-strip"><div class="paradas">${MUNDOS.map((c, m) => { const lvs = levels.slice(m * 3, m * 3 + 3), ob = lvs.every(l => enObras(l.id)); return `<button class="v-par${m <= nave ? ' hecho' : ''}${m === nave ? ' nave' : ''}${entra(m) ? '' : ' cerrado'}" style="--c:${SIGNALS[c]}" aria-label="${T.world(m + 1)}: ${L.worlds[c]}"><i class="riel"></i>${m === Math.max(0, nave - 1) ? `<svg class="v-maq${nave ? '' : ' sale'}" viewBox="-176 -162 216 198" aria-hidden="true">${COSECHADORA}</svg>` : ''}${m === nave ? `<svg class="v-nave" viewBox="-46 -17 74 24" aria-hidden="true">${NAVE_LADO}</svg>` : ''}<span class="foto">${estampa(c)}<b>${m + 1}</b>${LOCK}${ob ? '<i class="ob"></i>' : ''}</span><em>${T.cortos[c]}</em><span class="mar">${marcas(m)}</span></button>`; }).join('')}</div>${p.todos ? `<button class="v-todos" role="switch" aria-label="${L.settings.abreTodos[0]}" title="${L.settings.abreTodos[1]}"><small>${T.todos.que}</small><span class="seg">${T.todos.no}</span><span class="seg">${T.todos.si}</span></button>` : ''}
      <footer class="ec-legend"><span><kbd>Q</kbd><kbd>E</kbd><kbd class="pad">LB</kbd><kbd class="pad">RB</kbd>${T.mundo}</span><span><kbd>${L.keys.Enter}</kbd><kbd class="pad">A</kbd>${L.legend.play}</span><span><kbd>Esc</kbd><kbd class="pad">B</kbd>${L.legend.back}</span></footer></div>`;
  const q = (sel: string) => s.querySelector<HTMLElement>(sel)!, todas = (sel: string) => [...s.querySelectorAll<HTMLElement>(sel)];
  const tro = q('.v-tro') as HTMLButtonElement, atras = q('.ec-back'), banda = q('.hu-banda'), fichas = todas('.v-fichas .ec-lv'), paradas = todas('.v-par'), rotulo = q('.v-mundo'), caja = q('.v-fichas'), modos = q('.v-modos'), botones = todas('.v-modo'), todos = s.querySelector<HTMLElement>('.v-todos');

  /** El modo sobre el que está la mano, si está en esa fila. */ let mirado: Modo | null = null, recien = 0;
  const modoDe = (lv: LevelInfo) => modoPara(store, lv.id, store.modo), varios = () => { const lv = levels[w * 3 + k]; return !!lv && abierto(w * 3 + k) && modoAbierto(store, lv.id, 1); };
  /** Los tres modos del mapa elegido, colgados de su ficha. */
  function ponModos(): void {
    const i = w * 3 + k, lv = levels[i]; modos.hidden = !lv || !abierto(i); caja.style.setProperty('--k', String(k)); modos.style.order = String(k * 2 + 1); if (!lv || modos.hidden) return;
    const c = chapaDe(store, lv.id), va = modoDe(lv);
    botones.forEach((e, n) => {
      const m = n as Modo, abre = modoAbierto(store, lv.id, m), que = abre ? L.modos.que[m]! : L.modos.cierre(L.modos.nombre[m - 1]!); e.className = `v-modo${m === va ? ' cur' : ''}${abre ? '' : ' cerrado'}${(m === 1 ? c.rush : m === 2 ? c.tres : c.medal) ? ' hecho' : ''}${e.classList.contains('on') ? ' on' : ''}`;
      e.innerHTML = `${m === 0 ? medal(c.medal) : pieza(m === 1 ? 'rush' : 'tres')}<span>${L.modos.nombre[m]}</span>${abre ? '' : LOCK}`; e.title = que; e.setAttribute('aria-label', `${L.modos.nombre[m]}. ${que}`); e.setAttribute('aria-pressed', String(m === va)); e.setAttribute('aria-disabled', String(!abre));
    });
  }
  /** La mano entra en un modo: si está abierto, es el que se jugará aquí y en adelante. */
  function miraModo(m: Modo): void {
    const lv = levels[w * 3 + k]; if (!lv || mirado === m) return; mirado = m;
    if (modoAbierto(store, lv.id, m) && modoDe(lv) !== m) { store.modo = m; recien = performance.now(); p.sucio(); for (let n = 0; n < 3; n++) ficha(n); } else ficha(k); ponModos();
  }

  /** Una ficha: lo de siempre a la izquierda y, solo en la elegida, el consejo y los datos de la mejor vuelta. */
  function ficha(j: number): void {
    const i = w * 3 + j, lv = levels[i], e = fichas[j]!, abre = abierto(i), it = items[j]!; it.sound = abre ? 'ok' : 'back';
    e.classList.toggle('locked', !abre); if (!lv) return; const cinta = enObras(lv.id) ? `<span class="cinta"><b>${T.obras}</b></span>` : ''; e.classList.toggle('obras', !!cinta);
    const cab = (d: string) => `<span class="cab"><i>${w + 1}·${j + 1}</i><span class="n${levelName(lv.id, lv.name).length > 18 ? ' largo' : levelName(lv.id, lv.name).length > 14 ? ' medio' : ''}">${nombre(lv)}</span>${d}</span>${galones(lv.id)}`;
    if (!abre) { const antes = llave(i); e.innerHTML = `${cab(LOCK)}<span class="cue"><span class="cierre">${antes ? T.termina(nombre(antes)) : T.locked}</span><span class="mas"><span class="con">${esc(levelHint(lv.id, lv.hint))}</span><dl>${largo(lv)}</dl></span></span>${cinta}`; return; }
    const mo = modoDe(lv), rec = vigente(delModo(store, mo)[lv.id]), c = chapaDe(store, lv.id), f = mo ? null : p.queda(lv), na = lv.atajos ?? 0, va = p.vistos(lv), sello = mo === 1 ? 'rush' : 'tres', alas = c.alas ? ['', ''] : [pieza('alas', 'mini') + L.modos.parte.alas, L.modos.como.alas];
    const con = j === k && mirado !== null ? (modoAbierto(store, lv.id, mirado) ? L.modos.que[mirado]! : L.modos.cierre(L.modos.nombre[mirado - 1]!)) : levelHint(lv.id, lv.hint);
    const meta = mo ? (c[sello] ? (c.alas ? [pieza(sello, 'mini') + L.modos.ganado[mo]!, ''] : alas) : [pieza(sello, 'mini') + L.modos.faltan[mo]!, '']) : f ? [medal(f.m, 'mini') + T.para[f.m]!, objetivo(f)] : rec?.assisted ? [T.assisted, ''] : rec?.medal === 3 ? alas : rec || !lv.medals ? ['', ''] : [medal(1, 'mini') + T.para[1]!, clock(lv.medals[2])];
    e.innerHTML = `${cab(chapa(c))}<span class="cue"><span class="yo"><small>${mo ? `<b>${L.modos.nombre[mo]}</b> · ` : ''}${rec ? T.best : T.none}</small><span class="t">${rec ? clock(rec.time) : '—:——'}</span>
      <span class="f">${meta[0]}${meta[1] ? `<b>${meta[1]}</b>` : ''}</span>${na ? `<span class="a${va >= na ? ' si' : ''}">${ATAJO}${T.atajos}<b>${T.deAtajos(va, na)}</b></span>` : ''}</span>
      <span class="mas"><span class="con">${esc(con)}</span><dl>${largo(lv)}${rec ? dato(T.tank, String(Math.round(rec.fuel))) + dato(T.chain, `×${rec.chain}`) : ''}</dl></span></span>${cinta}`;
  }
  /** El arma del caudillo del mundo, sobre la ficha de su tercer mapa: el dibujo si es tuya (se pone y se quita) o su silueta. */
  function vitrina(): void {
    const t = store.trofeos, c = MUNDOS[w]!, mia = t.tengo.includes(c), puesta = mia && t.lleva === c; tro.hidden = !L.trofeos[c]; tro.disabled = !mia; tro.className = `v-tro${mia ? ' mia' : ''}${puesta ? ' puesta' : ''}${tro.classList.contains('on') ? ' on' : ''}`;
    const m = ARMA[c]!, arma = L.run.mods[m][0], que = mia ? L.trofeos[c] ?? '' : T.trofeo.falta(arma, nivel(arsenalDe(t), m) > 0), pie = mia ? (puesta ? T.trofeo.lleva : T.trofeo.pon) : ''; tro.innerHTML = `<span class="dib">${trofeo(c, !mia)}${mia ? '' : '<i>?</i>'}</span><span class="rotu"><b>${que}</b>${pie ? `<em>${T.trofeo.arma(arma)}</em><small>${pie}</small>` : ''}</span>`; tro.setAttribute('aria-label', pie ? `${que}. ${T.trofeo.arma(arma)}. ${pie}` : que); tro.title = que; tro.setAttribute('aria-pressed', String(puesta));
  }
  /** Marca la ficha elegida y pide ver su mapa de fondo; la partida espera a que se pare la mano. */
  function elige(j: number): void {
    const antes = k, venia = mirado !== null; k = j; mirado = null; fichas.forEach((e, n) => e.classList.toggle('sel', n === j)); if (venia) ficha(antes); ponModos();
    const i = w * 3 + j; if (levels[i] && visto !== i) { visto = i; p.mira(levels[i]!.index); }
  }
  function pon(m: number, j = k): void {
    if (m === w) return elige(j);
    const d = Math.sign(m - w), antes = w, c = MUNDOS[m]!, pasa = entra(m), falta = pasa ? null : llave(m * 3); w = m; p.tinta(c); rotulo.classList.toggle('cerrado', !pasa);
    q('.num b').textContent = String(w + 1); q('.num i').innerHTML = estampa(c); q('.v-pasa span').innerHTML = `${T.world(w + 1)} <small>/ ${N}</small>${w === nave ? `<em>${T.nuevo}</em>` : ''}`; { const h = q('.rot h2'), n = L.worlds[c]!; h.textContent = n; h.style.setProperty('--n', String(n.length)); h.style.setProperty('--p', String(Math.max(...n.split(' ').map((x) => x.length)))); } q('.rot p').innerHTML = falta ? `${LOCK}${T.seAbre(nombre(falta))}` : esc(T.frases[c]!);
    for (const b of todas('.v-pasa button')) (b as HTMLButtonElement).disabled = !paradas[w + Number(b.dataset.d)];
    paradas.forEach((e, n) => e.classList.toggle('aqui', n === w));
    for (let n = 0; n < 3; n++) ficha(n); vitrina();
    elige(j);
    if (antes >= 0 && !p.quieto) for (const [e, t] of [[rotulo, 170], [caja, 230]] as const) { for (const x of e.getAnimations()) x.cancel(); e.animate([{ opacity: 0, transform: `translateX(${d * 3}em)` }, { opacity: 1, transform: 'none' }], { duration: t, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  }
  /** Lo que se puede abrir ha cambiado: candados de la ruta, rótulo y fichas, sin moverse de sitio. */
  function candados(): void {
    const m = w, si = store.settings.abreTodos; paradas.forEach((e, n) => e.classList.toggle('cerrado', !entra(n))); if (m >= 0) { w = -1; pon(m); }
    todos?.setAttribute('aria-checked', String(si)); todos?.querySelectorAll('.seg').forEach((e, n) => e.classList.toggle('cur', si === !!n));
  }
  const conmuta = () => { p.todos!(); candados(); };
  /** Al mundo de al lado, sin soltar la fila en la que se estaba. */
  function cambia(d: number, enRuta: boolean, j = k): void { if (!paradas[w + d]) return; pon(w + d, j); p.foco(enRuta ? paradas[w]! : fichas[k]!, false); p.suena(); }

  p.item(atras, { ok: p.volver, sound: 'back' }); p.item(banda, { ok: p.huida });
  const items: Item[] = fichas.map((e, j) => ({ ok: () => (abierto(w * 3 + j) ? p.juega(levels[w * 3 + j]!.index, modoDe(levels[w * 3 + j]!)) : p.niega(e)), focus: () => elige(j) }));
  fichas.forEach((e, j) => p.item(e, items[j]!)); p.item(tro, { ok: () => { if (!tro.disabled) { p.trofeo(MUNDOS[w]!); vitrina(); } } }, false);
  fichas.forEach((e, j) => { e.style.order = String(j * 2); });
  botones.forEach((e, n) => p.item(e, { focus: () => miraModo(n as Modo), ok: () => { const lv = levels[w * 3 + k]; if (!lv) return; if (!modoAbierto(store, lv.id, n as Modo)) p.niega(e); else if (medio.de !== 'tactil' || performance.now() - recien > 120) p.juega(lv.index, n as Modo); /* con el dedo, el primer toque elige y el segundo juega */ } }));
  paradas.forEach((e, m) => p.item(e, { focus: () => pon(m), ok: () => p.foco(fichas[k]!, false) }, false));
  if (todos) { p.item(todos, { ok: conmuta }); candados(); }
  for (const b of todas('.v-pasa button')) b.addEventListener('click', () => cambia(Number(b.dataset.d), false));
  s.addEventListener('wheel', e => { const t = performance.now(), v = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(v) < 4 || t < rueda) return; rueda = t + 220; cambia(Math.sign(v), paradas[w]!.classList.contains('on')); }, { passive: true });

  return {
    filas: [[atras], [banda], fichas, botones, paradas, [tro], ...(todos ? [[todos]] : [])],
    pestana: d => cambia(d, paradas[w]!.classList.contains('on')),
    mueve(a, r) {
      const d = a === 'left' ? -1 : 1, conBanda = banda.offsetParent !== null;
      if (r === 6) { if (a === 'up') p.foco(paradas[w]!); else if (a !== 'down' && store.settings.abreTodos !== d > 0) { p.suena(); conmuta(); } return; }
      if (r === 5) { const e = a === 'down' ? fichas[2]! : a === 'left' ? fichas[1]! : a === 'up' ? (conBanda ? banda : atras) : null; if (e) p.foco(e); else cambia(1, false, 0); }
      else if (a === 'up' && r === 2 && k === 2 && !tro.hidden && !tro.disabled) p.foco(tro);
      else if (a === 'up') { const e = r === 4 && varios() ? botones[modoDe(levels[w * 3 + k]!)]! : r > 2 ? fichas[k]! : r === 2 && conBanda ? banda : r ? atras : null; if (e) p.foco(e); }
      else if (a === 'down') { const e = r === 0 && conBanda ? banda : r < 2 ? fichas[k]! : r === 2 && varios() ? botones[modoDe(levels[w * 3 + k]!)]! : r < 4 ? paradas[w]! : todos; if (e?.offsetParent) p.foco(e); }
      else if (r === 4) cambia(d, true);
      else if (r === 3) { const e = botones[botones.findIndex(b => b.classList.contains('on')) + d]; if (e) p.foco(e); }
      else if (r === 2) { const e = fichas[k + d]; if (e && !e.hidden) p.foco(e); else cambia(d, false, d > 0 ? 0 : 2); }
      else if (r === 1 ? d < 0 : d > 0 && conBanda) p.foco(r ? atras : banda);
    },
    empieza() { const i = Math.max(0, levels.findIndex(l => l.index === p.en)); pon(Math.floor(i / 3), i % 3); p.foco(fichas[k]!, false); },
  };
}
