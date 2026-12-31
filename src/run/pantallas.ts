/** Pantallas de La Huida: portada, taller y resumen. Usan la navegación de la interfaz (teclado, ratón y mando). */
import './huida.css';
import { L } from '../ui/i18n.ts';
import { clock, type Ui } from '../ui/ui.ts';
import type { HuidaRecord } from '../ui/store.ts';
import { CALAVERA, FAUCE, VIDA, dibujo } from './dibujos.ts';
import { FUSION, esFusion, mitad } from './fusion.ts';
import { TR } from './textosReto.ts'; import type { viaDia } from './tarjeta.ts';
import { AMBITOS, CARGA, CIFRAS, DURA, ambito, dobla, type Equipo, MODS, type ModId, TIPO, TODAS, abiertas, maximo, nivel, contra, proxima, vuelo } from './mods.ts';
import { DE_CAUDILLO } from './mods.ts'; import { deQuien } from './trofeos.ts';
import { minutos, ruta } from './ruta.ts';
import { MUNDOS, parada } from '../levels/viaje.ts';
import { SIGNALS } from '../ui/senales.ts';

/** Franja del selector de niveles que lleva a La Huida. */
export const bandaHuida = (record: string) => `<span class="hu-dientes"></span><b>${L.run.title}</b><span class="l">${L.run.lema}</span><small>${record}</small>`;
const boton = (texto: string, nota = '', cls = '') => `<button class="${cls}"><span>${texto}</span>${nota ? `<small>${nota}</small>` : ''}</button>`;
/** Qué hace una mejora a cierto nivel, con las cifras del catálogo. */
export const linea = (id: ModId, k: number, tecla: string) => L.run.mods[id][1](CIFRAS[id][k] ?? 0, k, CARGA[Math.min(3, k)] ?? 0, tecla);
/** La última vez que sale la cifra: las quillas nombran antes los 85 m/s. */
const flecha = (t: string, a: number, b: number) => (a && b && a !== b ? t.replace(new RegExp(`\\b${b}\\b(?!.*\\b${b}\\b)`), `<i class="hu-num">${a} → <b>${b}</b></i>`) : t);
/** La misma línea para la carta: si ya hay algo de eso en la nave, cada cifra que cambia, con la de ahora delante. */
const cambio = (id: ModId, k: number, n: number, tecla: string) => { const t = flecha(linea(id, k + n, tecla), CIFRAS[id][k] ?? 0, CIFRAS[id][k + n] ?? 0); return id === 'warp' && k ? flecha(t, CARGA[k as 1 | 2 | 3], CARGA[Math.min(3, k + n) as 1 | 2 | 3]) : t; };
const cifraTxt = (n: number) => Math.abs(n).toLocaleString(document.documentElement.lang || 'es', { maximumFractionDigits: 1 });
/** Lo que cuesta cogerla, con la misma cuenta que usa la física. */
export function pega(e: Equipo, id: ModId, k: number, paso = 1): string { const c = contra(e, id, k, paso), C = L.run.contra; return !c ? '' : c.que === 'vuelo' ? C.vuelo(cifraTxt(c.n), c.n > 0) : c.que === 'tope' ? (id === 'salto' ? C.topeAlas : C.tope) : C[c.que](cifraTxt(c.n)); }
const vuela = (e: Equipo) => { const n = Math.round(vuelo(e) * 10) / 10; return n ? `<small class="hu-vuelo">${L.run.vuelo(cifraTxt(n), n > 0)}</small>` : ''; };
const pips = (k: number, max: number, nuevo = 0) => `<i class="hu-pips">${Array.from({ length: max }, (_, i) => `<u class="${i < k ? 'si' : i < k + nuevo ? 'va' : ''}"></u>`).join('')}</i>`;
const puestas = (e: Equipo) => TODAS.filter((m) => nivel(e, m)).map((m) => `<span class="hu-pieza ${TIPO[m]}">${dibujo(m)}<b>${L.run.mods[m][0]}</b>${pips(nivel(e, m), maximo(m))}</span>`).join('');
/** Lo puesto, por ámbitos: siempre los cuatro y en el mismo sitio, con los vacíos apagados. Solo dibujo y tamaño, que así cabe hasta la nave más cargada. */
const porAmbitos = (e: Equipo) => AMBITOS.map((a) => { const l = TODAS.filter((m) => nivel(e, m) && ambito(m) === a); return `<div class="hu-ambito ${a}${l.length ? '' : ' no'}" data-a="${a}"><small>${L.run.tipos[a]}</small><span>${l.map((m) => `<i class="${TIPO[m]}">${dibujo(m)}${pips(nivel(e, m), maximo(m))}</i>`).join('')}</span></div>`; }).join('');

/** Un mapa de la ruta: su mundo, su número y cuánto se ha recorrido, de 0 a 1. */
export interface Paso { mundo: number; i: number; k: number }
/** Mundos por fila en el resumen: hasta ocho, en una. */
const enFila = (n: number) => (n > 8 ? Math.ceil(n / 2) : Math.max(7, n));
const porMundos = (r: Paso[]) => MUNDOS.map((w) => r.filter((q) => q.mundo === w)).filter((g) => g.length), tono = (g: Paso[]) => `--m:${SIGNALS[g[0]!.mundo]}`;
const trazos = (g: Paso[]) => `<div class="hu-tramos">${g.map((q) => `<i style="--k:${q.k.toFixed(3)}"></i>`).join('')}</div>`;
/** La ruta de un vistazo: un trazo por mapa, juntos los de cada mundo. */
const tira = (r: Paso[]) => `<div class="hu-tira" aria-hidden="true">${porMundos(r).map((g) => `<span style="${tono(g)}">${trazos(g)}</span>`).join('')}</div>`;
/** Una silueta por vida; con muchas, una y el número. */
const cuantas = (n: number) => (n > 7 ? `${VIDA}<b>× ${n}</b>` : VIDA.repeat(Math.max(0, n)));

/** Cuántas piezas hay abiertas y las dos siguientes: la del próximo caudillo y la de las medallas. Con `todas`, la fila entera de dibujos por ámbitos; las cerradas, en sombra. */
function piezas(puntos: number, ganadas: readonly ModId[], todas = false): string {
  const R = L.run, hay = abiertas(puntos, ganadas), p = proxima(puntos), c = DE_CAUDILLO.find((m) => !ganadas.includes(m)), una = (m: ModId, como: string) => `<span class="${TIPO[m]}">${todas ? '' : dibujo(m)}<b>${R.mods[m][0]}</b>${como}</span>`, sig = (c ? una(c, R.caudillo(L.worlds[deQuien(c)]!)) : '') + (p ? una(p.id, R.faltan(p.faltan)) : '') || `<span>${R.todas}</span>`;
  return `<div class="hu-abre"><p><b>${R.piezas(hay.length, MODS.length)}</b>${sig}</p>${todas ? `<div aria-hidden="true">${MODS.map((m, i) => `<i class="${TIPO[m]}${hay.includes(m) ? '' : m === p?.id || m === c ? ' sig' : ' no'}${i && ambito(MODS[i - 1]!) !== ambito(m) ? ' otro' : ''}">${dibujo(m)}</i>`).join('')}</div>` : ''}</div>`;
}
/** En el resultado de un mapa suelto: las medallas o un caudillo acaban de abrir algo. */
export const avisoPiezas = (l: readonly ModId[]) => (l.length ? `<div class="hu-abierta"><small>${L.run.abierta(l.length)}</small>${l.map((m) => `<span class="${TIPO[m]}">${dibujo(m)}<b>${L.run.mods[m][0]}</b></span>`).join('')}</div>` : '');

export function portada(ui: Ui, puntos: number, ganadas: readonly ModId[], huir: (larga: boolean) => void, atras: () => void, sigue: { dia?: string; n: number; total: number; vidas: number; ruta: Paso[]; sigue(): void } | null = null, dia: ReturnType<typeof viaDia> | null = null): void {
  const R = L.run, vias = [false, true].map((larga, i) => { const l = ruta(() => 0.5, larga); return `<button class="hu-via"><b>${R.rutas[i]![0]}</b><span>${R.rutas[i]![1](l.length, minutos(l.length))}</span>${tira(l.map((q) => ({ mundo: parada(q)!.mundo, i: q, k: 1 })))}<small>${ui.recordHuida(larga)}</small></button>`; }).join('');
  ui.ajena('huida', `<div class="hu-portada"><div class="meta"><span>${R.aparte}</span></div><h1>${R.title}</h1><p class="lema">${R.lema}</p>
    <ul class="hu-reglas">${R.reglas.map(([n, t, b]) => `<li><em>${n}</em><b>${t}</b><p>${b}</p></li>`).join('')}</ul>
    <div class="hu-gatillo"><b>${R.gatillo}</b>${R.gatillos.map(([a, b]) => `<span>${a}<i></i>${b}</span>`).join('')}</div>
    ${sigue ? `<div class="hu-vias dia con"><button class="hu-via hu-sigue"><b>${R.continuar}</b><span>${sigue.dia ? sigue.dia + ': ' : ''}${R.sigueEn(sigue.n, sigue.total, sigue.vidas)}</span>${tira(sigue.ruta)}</button>` : dia ? '<div class="hu-vias dia">' : ''}${dia ? `<button class="hu-via hu-dia"><b>${dia.titulo}</b><span>${dia.nota}</span><small>${dia.marca}</small>${dia.racha ? `<em>${dia.racha}</em>` : ''}</button>` : ''}${sigue || dia ? '</div>' : ''}${sigue ? `<p class="hu-nueva">${R.nueva2}</p>` : ''}<div class="hu-vias">${vias}</div>${piezas(puntos, ganadas, true)}<nav class="ec-menu">${boton(L.menu.back)}</nav></div>${ui.legend(L.legend.play, L.legend.back)}`, (s, item) => {
    const c = s.querySelector<HTMLElement>('.hu-sigue'), v = [...s.querySelectorAll<HTMLElement>('.hu-via:not(.hu-sigue, .hu-dia)')], h = s.querySelector<HTMLElement>('.hu-dia'), b = s.querySelector<HTMLElement>('.ec-menu button')!; v.forEach((e, i) => item(e, () => huir(i === 1))); item(b, atras); if (c && sigue) item(c, sigue.sigue); if (h && dia) item(h, dia.va); return { filas: [...(c || h ? [[c, h].filter((q) => !!q)] : []), v, [b]], atras };
  });
}

export interface DatosTaller { cartas: ModId[]; equipo: Equipo; vidas: number; /** el último mapa ha dado una vida */ sumada: boolean; hechos: number; ruta: Paso[]; siguiente: string; /** se viene por la salida dura: cuatro cartas y la elegida cuenta doble */ dura: boolean; tiradas: number; tecla: string; mira(id: ModId | null): void; elige(id: ModId): void; otra(): void }
/** Arriba de la carta: el dibujo de la pieza o, en una fusión, los dos de los que sale con una flecha hacia el nuevo. */
const arte = (id: ModId) => (esFusion(id) ? `<span class="hu-arte hu-funde">${FUSION[id].map((m) => dibujo(m)).join('')}<svg class="hu-va" viewBox="0 0 30 40" aria-hidden="true"><path d="M4 6 22 20 4 34"/></svg>${dibujo(id)}</span>` : `<span class="hu-arte">${dibujo(id)}</span>`);
/** Si ya llevas la otra mitad de una fusión: qué falta para tenerla. */
const plan = (e: Equipo, id: ModId) => { const m = mitad(e, id); return m ? `<i class="hu-plan">${L.run.plan(L.run.mods[m.con][0], L.run.mods[m.da][0])}</i>` : ''; };
export function taller(ui: Ui, d: DatosTaller, vuelta = false): void {
  const R = L.run, cartas = d.cartas.map((id, i) => { const k = nivel(d.equipo, id), n = dobla(d.equipo, id, d.dura), extra = d.dura && n < DURA.sube; return `<button class="hu-carta ${TIPO[id]}${d.dura ? ' doble' : ''}" style="--i:${i}"><span class="hu-marco"></span>${n > 1 ? '<span class="hu-x2">×2</span>' : ''}${arte(id)}<span class="hu-tipo">${R.tipos[TIPO[id]]}<kbd>${i + 1}</kbd></span><b>${R.mods[id][0]}</b><span class="hu-linea">${cambio(id, k, n, d.tecla)}<em>${pega(d.equipo, id, k + n, n)}</em>${extra ? `<strong>${R.propina(DURA.escudo)}</strong>` : ''}${plan(d.equipo, id)}</span><span class="hu-pie">${pips(k, maximo(id), n)}<small>${esFusion(id) ? '' : k || n > 1 ? R.nivel(k + n) : R.nueva}</small></span></button>`; }).join('');
  ui.ajena('taller', `<div class="hu-taller${vuelta ? ' otra' : ''}${d.dura ? ' dura' : ''}"><header>${tira(d.ruta)}<div class="meta"><span>${R.superado(d.hechos)}</span>${d.dura ? '' : `<span class="hu-mas">${d.sumada ? R.vida : R.vidasLlenas}</span>`}<span>${R.siguiente}: ${d.siguiente}</span></div><h1>${R.elige}</h1>${d.dura ? `<p class="hu-botin">${CALAVERA}<span>${R.botin}</span></p>` : ''}</header>
    <aside><small>${R.equipo}</small><div class="hu-vidas">${cuantas(d.vidas)}</div><div class="hu-ambitos">${porAmbitos(d.equipo)}</div>${vuela(d.equipo)}</aside>
    <div class="hu-cartas">${cartas}</div><nav class="ec-menu row">${boton(d.dura ? R.otra4 : R.otra, R.quedan(d.tiradas), d.tiradas ? '' : 'no')}</nav></div>${ui.legend(L.legend.choose, '', d.cartas.map((_, i) => `<kbd>${i + 1}</kbd>`).join(''))}`, (s, item) => {
    const c = [...s.querySelectorAll<HTMLElement>('.hu-carta')], o = s.querySelector<HTMLElement>('.ec-menu button')!; let ya = false;
    const mira = (id: ModId | null) => { d.mira(id); for (const e of s.querySelectorAll<HTMLElement>('.hu-ambito')) e.classList.toggle('va', !!id && e.dataset.a === ambito(id)); };
    const coge = (i: number) => { if (ya || !d.cartas[i]) return; ya = true; c.forEach((e, k) => e.classList.add(k === i ? 'cogida' : 'fuera')); d.elige(d.cartas[i]!); };
    c.forEach((e, i) => item(e, () => coge(i), () => mira(d.cartas[i]!))); item(o, () => { if (d.tiradas && !ya) { ya = true; d.otra(); } }, () => mira(null));
    return { filas: [c, [o]], en: [0, Math.min(1, c.length - 1)], espera: 650, tecla: (k) => { const n = /^(?:Digit|Numpad)([1-4])$/.exec(k); if (!n) return false; if (performance.now() - t0 > 650) { c[+n[1]! - 1]?.dispatchEvent(new PointerEvent('pointermove')); coge(+n[1]! - 1); } return true; } };
  }); const t0 = performance.now();
}

export interface DatosFin { /** fecha del reto del día, si lo es */ dia?: string; /** abre la tarjeta para compartir */ tarjeta?(): void; como: 'gana' | 'pierde' | 'deja'; larga: boolean; /** de medalla, en los mapas */ puntos: number; /** armas de caudillo abiertas */ ganadas: readonly ModId[]; mapas: number; duras: number; total: number; derribos: number; tiempo: number; equipo: Equipo; record: boolean; /** se puede seguir desde el último taller */ guardada: boolean; antes?: HuidaRecord; ruta: Paso[]; /** los de la ruta rápida; en la completa se rotula por mundos */ nombres: string[]; /** mapa en el que se acabó, si no se llegó al final */ aqui: string; otra(): void; menu(): void }
export function fin(ui: Ui, d: DatosFin): void {
  const R = L.run, F = R.fin, fue = d.aqui ? d.ruta.findIndex((q) => q.k < 1) : -1, dato = (t: string, v: string) => `<div class="stat"><dt>${t}</dt><dd>${v}</dd></div>`;
  ui.ajena('fin', `<div class="hu-fin ${d.como}"><div class="meta"><span>${d.dia ? TR().dia : `${R.title}: ${R.rutas[d.larga ? 1 : 0]![0].toLowerCase()}`}</span>${d.record ? `<b class="hu-rec">${F.record}</b>` : d.antes ? `<span>${ui.recordHuida(d.larga)}</span>` : ''}</div><h1 class="ec-huge">${F[d.como]}</h1>${d.guardada ? `<p class="hu-guardada">${R.guardada}</p>` : ''}
    <ol class="hu-ruta" style="--n:${enFila(porMundos(d.ruta).length)}">${porMundos(d.ruta).map((g, j) => { const cae = fue >= 0 && g.includes(d.ruta[fue]!); return `<li class="${g[0]!.k ? 'si' : ''}" style="${tono(g)}">${trazos(g)}<span${cae && !d.larga ? ' class="aqui"' : ''}>${d.larga ? L.worlds[g[0]!.mundo] : d.nombres[j]}</span>${cae && d.larga ? `<span class="aqui">${d.aqui}</span>` : ''}</li>`; }).join('')}</ol>
    <dl class="stats">${dato(F.mapas, `${d.mapas}<sub>/${d.total}</sub>`)}${dato(F.derribos, String(d.derribos))}${dato(F.duras, String(d.duras))}${dato(F.tiempo, clock(d.tiempo))}</dl>
    <div class="hu-puestas ancho">${puestas(d.equipo) || `<em>${R.nada}</em>`}</div>${proxima(d.puntos) || d.ganadas.length < DE_CAUDILLO.length ? piezas(d.puntos, d.ganadas) : ''}<nav class="ec-menu row">${boton(F.otra)}${boton(F.menu)}${d.tarjeta ? boton(TR().tarjeta) : ''}</nav></div>${ui.legend(L.legend.choose, F.menu)}`, (s, item) => {
    const [a, b, t] = [...s.querySelectorAll<HTMLElement>('.ec-menu button')] as [HTMLElement, HTMLElement, HTMLElement?]; item(a, d.otra); item(b, d.menu); if (t) item(t, d.tarjeta!); return { filas: [t ? [a, b, t] : [a, b]], atras: d.menu, espera: 700 };
  });
}

/** Lo que La Huida añade al marcador: poco, siempre en el mismo sitio y creado de una vez. */
export class Marcador {
  root: HTMLElement; private c: Record<string, string> = {}; private e: Record<'vidas' | 'mods' | 'warp' | 'barra' | 'tecla' | 'maq' | 'metros' | 'nota' | 'chat' | 'chatB' | 'prox' | 'dura', HTMLElement>;
  constructor(ui: Ui) {
    const r = (this.root = document.createElement('div')); r.className = 'hu-marca'; r.innerHTML = `<div class="hu-izq"><div class="hu-vidas"></div><div class="hu-ruta-dura" hidden>${CALAVERA}<b>${L.run.rutaDura}</b></div><div class="hu-mods"></div><div class="hu-warp"><small>${L.run.warp}</small><i><b></b></i><kbd></kbd></div><div class="hu-chat"><span></span><div><small>${L.run.chatarra}</small><i><b></b></i></div></div></div><div class="hu-maq">${FAUCE}<b></b><small>${L.run.m}</small></div><div class="hu-nota"></div>`; ui.marco.appendChild(r);
    const q = (s: string) => r.querySelector<HTMLElement>(s)!; this.e = { vidas: q('.hu-vidas'), mods: q('.hu-mods'), warp: q('.hu-warp'), barra: q('.hu-warp b'), tecla: q('.hu-warp kbd'), maq: q('.hu-maq'), metros: q('.hu-maq b'), nota: q('.hu-nota'), chat: q('.hu-chat'), chatB: q('.hu-chat b'), prox: q('.hu-chat span'), dura: q('.hu-ruta-dura') };
    ui.ensayo = `<div class="hu-marca"><div class="hu-vidas">${VIDA}</div><div class="hu-warp lleno"><small>A</small><i><b></b></i><kbd>E</kbd></div><div class="hu-chat llega"><span class="arma">${dibujo('arco')}</span><div><small>A</small><i><b></b></i></div></div><div class="hu-chat suelda"><span class="casco">${dibujo('burbuja')}</span><div><small>A</small><i><b></b></i></div></div><div class="hu-maq cerca">${FAUCE}<b>1</b></div><div class="hu-maq encima">${FAUCE}<b>1</b></div><div class="hu-nota va"><b>A</b></div><div class="hu-nota va dura"><b>A</b></div><div class="hu-ruta-dura">${CALAVERA}<b>A</b></div></div>`;
  }
  private pon(k: string, v: string, f: () => void) { if (this.c[k] !== v) { this.c[k] = v; f(); } }
  equipo(e: Equipo, vidas: number) { this.pon('v', String(vidas), () => { this.e.vidas.innerHTML = cuantas(vidas); }); this.pon('m', JSON.stringify(e), () => { this.e.mods.innerHTML = TODAS.filter((m) => nivel(e, m)).map((m) => `<span class="${TIPO[m]}" data-m="${m}"${esFusion(m) ? ` data-de="${FUSION[m].join(' ')}"` : ''}>${dibujo(m)}${pips(nivel(e, m), maximo(m))}</span>`).join(''); this.e.warp.hidden = !nivel(e, 'warp'); }); }
  /** La calavera se queda todo el mapa que se juega por la ruta dura. */
  dura(si: boolean) { this.e.dura.hidden = !si; }
  /** `d` en metros; `sitio` es el hueco del monitor trasero, para pegar la cifra a su marco. */
  pinta(d: number | null, carga: number, tecla: string, sitio: { x: number; y: number; w: number; h: number } | null) {
    this.pon('t', tecla, () => { this.e.tecla.textContent = tecla; }); this.pon('w', carga.toFixed(2), () => { this.e.barra.style.transform = `scaleX(${Math.min(1, carga)})`; this.e.warp.classList.toggle('lleno', carga >= 1); });
    this.pon('d', d === null ? '—' : String(Math.max(0, Math.round(d))), () => { this.e.metros.textContent = this.c.d!; this.e.maq.className = 'hu-maq' + (d === null ? ' lejos' : d < 22 ? ' encima' : d < 48 ? ' cerca' : ''); });
    this.pon('s', sitio ? `${Math.round(sitio.x)},${Math.round(sitio.y)},${Math.round(sitio.w)}` : '', () => { if (sitio) { this.e.maq.style.left = `${Math.round(sitio.x + sitio.w / 2)}px`; this.e.maq.style.top = `${Math.round(sitio.y)}px`; } });
  }
  /** La barra de chatarra, de 0 a 1, y la pieza que se va a soldar con ella. */
  chatarra(k: number, id: ModId | null) {
    this.pon('c', k.toFixed(2), () => { this.e.chatB.style.transform = `scaleX(${Math.min(1, k)})`; });
    this.pon('p', id ?? '', () => { this.e.prox.className = id ? TIPO[id] : ''; this.e.prox.innerHTML = id ? dibujo(id) : ''; });
  }
  /** Destello de la barra: `llega`, un trozo; `suelda`, la pieza puesta. */
  brilla(cual: 'llega' | 'suelda') { const c = this.e.chat; if (cual === 'llega' && c.classList.contains('suelda') && !this.finSuelda()) return; c.className = 'hu-chat'; void c.offsetWidth; c.className = 'hu-chat ' + cual; if (cual === 'suelda') this.tS = performance.now(); }
  private tS = 0; private finSuelda() { return performance.now() - this.tS > 800; }
  /** Rótulo corto de lo que acaba de disparar tu forma de volar. */
  nota(texto: string, tipo = '') { const n = this.e.nota; n.className = 'hu-nota'; void n.offsetWidth; n.innerHTML = `<b>${texto}</b>`; n.className = 'hu-nota va ' + tipo; }
  /** Las que se gastan (cable, ariete) se apagan al quedarse a cero, hasta el mapa siguiente. */
  quedan(m: ModId, n: number) { this.e.mods.querySelector(`[data-m="${m}"]`)?.classList.toggle('seca', n <= 0); }
  usa(m: ModId) { const e = this.e.mods.querySelector(`[data-m="${m}"], [data-de~="${m}"]`); if (e) { e.classList.remove('usa'); void (e as HTMLElement).offsetWidth; e.classList.add('usa'); } }
  fuera() { this.root.remove(); }
}
