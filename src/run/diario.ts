// El diario de las partidas: qué ha pasado en cada vuelta, para saber dónde se cae y dónde no se hace nada. Solo lee la simulación.
// Se guarda en este navegador (las últimas 60 vueltas, 1 MB como mucho) y F8 lo baja en un fichero. No sale nada a internet ni lleva datos de quien juega.
// Lo lee tools/bot/partidas.ts. En carrera no se reserva memoria: solo al cerrar una vuelta.
import { rev } from '../levels/rev.ts';
import { T } from '../sim/tuning.ts'; import type { Modo } from './modos.ts'; import { ritmoDe } from './ritmo.ts';
import type { Input, Level, SimEvent, State } from '../sim/types.ts';
import { L } from '../ui/i18n.ts';

export const CLAVE = 'stellar-zero:diario', VUELTAS = 60, TOPE = 1_000_000, QUIETO = 2;
export const TIPOS = ['salto', 'rebote', 'aterrizaje', 'muerte', 'golpe', 'punto', 'quieto', 'vuelve'] as const;
/** Causas de muerte y de golpe. Las tres primeras solo matan. */
export const CAUSAS = ['hueco', 'sin combustible', 'cazado', 'muro', 'techo', 'roca', 'prensa', 'grua', 'compuerta', 'pilar', 'canto', 'aspa', 'brasa', 'labio', 'enemigo', 'otro'] as const;
const SALTO = 0, REBOTE = 1, ATERRIZA = 2, MUERTE = 3, GOLPE = 4, PUNTO = 5, PARADO = 6, VUELVE = 7;
const causa = (c: (typeof CAUSAS)[number]) => CAUSAS.indexOf(c);
const DE_ROL = { floor: 'canto', wall: 'muro', roof: 'techo', rock: 'roca', press: 'prensa', crane: 'grua', gate: 'compuerta', pillar: 'pilar' } as const;
/** Huecos por suceso: tipo, segundo, metro, lateral, velocidad, altura y dos datos según el tipo. */
const N = 2000, C = 8;

export interface Ajustes { raiders: boolean; wideWindow: boolean; modo: Modo }
export type Resultado = 'meta' | 'abandono' | 'reinicio' | 'perdida' | 'en curso';
export interface Vuelta { m: string; rev: number; fecha: string; largo: number; aj: { puntos: boolean; enemigos: boolean; /** al 85 %, que desde el 31-12-2026 es lo normal y no cuenta como ayuda */ lento: boolean; ventana: boolean; huida: boolean; robot: boolean; /** Run, Rush o Three Lives (modos.ts); las de antes no lo llevan */ modo?: Modo }; res: Resultado; t: number; s: number; perdidos: number; ev: number[][] }
type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

const r = (x: number, k = 10) => Math.round(x * k) / k;

export class Diario {
  private d = new Float32Array(N * C); private n = 0; private perdidos = 0;
  private abierta: Omit<Vuelta, 'res' | 't' | 's' | 'perdidos' | 'ev'> | null = null; private st: State | null = null;
  private lista: string[] | null = null;
  private modo = 0; private gas = 0; private suelo = 0; private lejos = 0; private muerto = false;
  private tQuieto = 0; private sQuieto = 0; private xQuieto = 0; private vQuieto = 0; private yQuieto = 0;
  private salto = -1; private tSalto = 0; private tGolpe = -1; private deGolpe = 0;
  private almacen: Almacen | null;
  constructor(almacen: Almacen | null = typeof localStorage !== 'undefined' ? localStorage : null) { this.almacen = almacen; }

  /** Con `vuelve`, se reaparece en la misma vuelta; sin él, se cierra la que hubiera y empieza otra. */
  sale(lv: Level, st: State, vuelve: boolean, S: Ajustes, huida: boolean, robot: boolean): void {
    if (!vuelve || !this.abierta) {
      this.cierra(this.muerto ? 'perdida' : 'reinicio');
      this.abierta = { m: lv.id, rev: rev(lv.id), fecha: new Date().toISOString().slice(0, 16), largo: Math.round(lv.length), aj: { puntos: true, enemigos: S.raiders, lento: ritmoDe(S.modo, robot) < 1, ventana: S.wideWindow, huida, robot, modo: S.modo } };
      this.n = this.perdidos = this.lejos = 0;
    }
    this.st = st; this.muerto = false; this.modo = st.mode; this.gas = st.thr; this.suelo = st.s; this.salto = -1; this.tGolpe = -1; this.toca(st);
    if (vuelve) this.pon(VUELVE, st, 0, 0);
  }

  /** Tras cada paso de la simulación: `ev[desde…]` son los sucesos de ese paso. */
  paso(lv: Level, st: State, inp: Input, ev: readonly SimEvent[], desde: number): void {
    if (!this.abierta) return; this.st = st; if (st.s > this.lejos) this.lejos = st.s;
    let aterriza = false;
    for (let i = desde; i < ev.length; i++) {
      const e = ev[i]!;
      if (e.t === 'land') { aterriza = true; this.pon(ATERRIZA, st, e.v, st.mode === 2 ? 1 : 0); }
      else if (e.t === 'jump') {
        if (this.modo === 2 && !aterriza) this.pon(REBOTE, st, e.q, e.chain);
        else { this.salto = this.pon(SALTO, st, 0, 0); this.tSalto = st.t; }
      }
      else if (e.t === 'ember') this.deGolpe = causa('brasa');
      else if (e.t === 'labio') this.deGolpe = causa('labio');
      else if (e.t === 'graze') {
        const c = i > desde && (ev[i - 1]!.t === 'ember' || ev[i - 1]!.t === 'labio') ? this.deGolpe : this.contra(lv, st, e.side);
        this.deGolpe = c; this.tGolpe = st.t; this.pon(GOLPE, st, c, e.n);
      }
      else if (e.t === 'alcanza') { this.deGolpe = causa('enemigo'); if (this.n && this.d[(this.n - 1) * C] === GOLPE) this.d[(this.n - 1) * C + 6] = this.deGolpe; }
    }
    // el salto se mide hasta que se suelta: toque o mantenido
    if (this.salto >= 0 && (!inp.jump || st.t - this.tSalto >= 0.4)) { this.d[this.salto * C + 6] = st.t - this.tSalto; this.salto = -1; }
    if (inp.dir !== 0 || inp.jump || inp.turbo || st.thr !== this.gas) { this.parado(st); this.toca(st); }
    this.gas = st.thr; this.modo = st.mode; if (st.mode !== 1 && !st.dead) this.suelo = st.s;
  }

  punto(st: State, n: number): void { if (this.abierta) this.pon(PUNTO, st, n, 0); }

  muerte(lv: Level, st: State, cazado: boolean): void {
    if (!this.abierta || this.muerto) return; this.st = st; this.parado(st); this.muerto = true; if (st.s > this.lejos) this.lejos = st.s;
    const c = cazado ? causa('cazado') : st.dead === 2 ? causa('hueco') : st.dead === 3 ? causa('sin combustible') : st.t - this.tGolpe < 0.05 ? this.deGolpe : this.contra(lv, st, 0);
    this.pon(MUERTE, st, c, this.suelo);
  }

  /** Cierra la vuelta y la guarda. Sin nada que contar (menos de un segundo y ningún suceso) no se guarda. */
  cierra(res: Resultado): void {
    if (!this.abierta) return;
    const v = this.vuelta(res === 'abandono' && this.muerto ? 'perdida' : res); this.abierta = null; this.muerto = false; if (v.t < 1 && !v.ev.length) return;
    const q = this.guardadas(); q.push(JSON.stringify(v)); this.recorta(q);
    for (;;) { try { this.almacen?.setItem(CLAVE, `[${q.join(',')}]`); return; } catch { if (q.length < 2) return; q.splice(0, Math.ceil(q.length / 4)); } }
  }

  /** El fichero que se baja con F8: lo guardado y la vuelta en curso. */
  fichero(): { texto: string; vueltas: number } {
    const q = [...this.guardadas()]; if (this.abierta) { const v = this.vuelta(this.muerto ? 'perdida' : 'en curso'); if (v.t >= 1 || v.ev.length) q.push(JSON.stringify(v)); }
    this.recorta(q);
    return { texto: `{"juego":"Stellar Zero","formato":1,"tipos":${JSON.stringify(TIPOS)},"causas":${JSON.stringify(CAUSAS)},"vueltas":[${q.join(',\n')}]}\n`, vueltas: q.length };
  }

  private recorta(q: string[]) { let n = 1; for (const x of q) n += x.length + 1; while (q.length && (q.length > VUELTAS || n > TOPE)) n -= q.shift()!.length + 1; }
  private guardadas(): string[] {
    if (!this.lista) { try { const a = JSON.parse(this.almacen?.getItem(CLAVE) ?? '[]'); this.lista = (a as Vuelta[]).map((v) => JSON.stringify(v)); } catch { this.lista = []; } }
    return this.lista;
  }
  private vuelta(res: Resultado): Vuelta {
    const ev: number[][] = [];
    for (let i = 0; i < this.n; i++) { const k = i * C, d = this.d; ev.push([d[k]!, r(d[k + 1]!, 100), r(d[k + 2]!), r(d[k + 3]!), r(d[k + 4]!), r(d[k + 5]!), r(d[k + 6]!, 100), r(d[k + 7]!)]); }
    return { ...this.abierta!, res, t: r(this.st?.t ?? 0, 1000), s: Math.round(this.lejos), perdidos: this.perdidos, ev };
  }
  private pon(tipo: number, st: State, a: number, b: number): number {
    if (this.n >= N) { this.perdidos++; return -1; }
    const k = this.n * C, d = this.d; d[k] = tipo; d[k + 1] = st.t; d[k + 2] = st.s; d[k + 3] = st.x; d[k + 4] = st.v; d[k + 5] = st.y; d[k + 6] = a; d[k + 7] = b;
    return this.n++;
  }
  private toca(st: State) { this.tQuieto = st.t; this.sQuieto = st.s; this.xQuieto = st.x; this.vQuieto = st.v; this.yQuieto = st.y; }
  /** Si llevaba más de `QUIETO` segundos sin tocar nada, se apunta donde empezó: cuánto duró y hasta qué metro. */
  private parado(st: State) {
    const dura = st.t - this.tQuieto; if (dura <= QUIETO) return;
    const i = this.pon(PARADO, st, dura, st.s); if (i < 0) return; const k = i * C, d = this.d; d[k + 1] = this.tQuieto; d[k + 2] = this.sQuieto; d[k + 3] = this.xQuieto; d[k + 4] = this.vQuieto; d[k + 5] = this.yQuieto; this.tQuieto = st.t;
  }
  /** Contra qué se ha dado: un aspa o el sólido que no es suelo que tenga al lado; si solo hay suelo, su canto. */
  private contra(lv: Level, st: State, side: number): number {
    const q = Math.floor(st.s / 16), aspas = lv.bladeIndex[q];
    if (aspas) for (let i = 0; i < aspas.length; i++) { const b = lv.blades[aspas[i]!]!; if (Math.abs(st.s - b.s) < T.hitHalfL + 1 && Math.hypot(st.x - b.x, st.y - b.y) < b.r1 + 2) return causa('aspa'); }
    const idx = lv.bIndex[q]; let suelo = false;
    if (idx) for (let i = 0; i < idx.length; i++) {
      const b = lv.blocks[idx[i]!]!; if (st.s + T.hitHalfL + 1 < b.s0 || st.s - T.hitHalfL - 1 > b.s1 || st.x + 3 < b.x0 || st.x - 3 > b.x1) continue;
      if (b.role !== 'floor') return causa(DE_ROL[b.role]); suelo = true;
    }
    return causa(suelo && (side || st.dead) ? 'canto' : 'otro');
  }
}

export const diario = new Diario();

// F8, en cualquier pantalla: baja el fichero y lo dice. Al cerrar la pestaña, la vuelta a medias también se guarda.
if (typeof document !== 'undefined') {
  let aviso: HTMLDivElement | null = null, quitar = 0;
  addEventListener('keydown', (e) => {
    if (e.code !== 'F8') return; e.preventDefault(); if (e.repeat) return;
    const { texto, vueltas } = diario.fichero(), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' })); a.download = 'stellar-zero-partidas.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    aviso ??= Object.assign(document.createElement('div'), { id: 'diario-aviso' });
    aviso.style.cssText = 'position:fixed;left:50%;top:15%;transform:translateX(-50%);z-index:999;padding:10px 18px;background:#0b0f18;border:1px solid #5fe3c0;color:#e8fff7;font:600 15px system-ui,sans-serif;pointer-events:none';
    aviso.textContent = L.diario.guardado(vueltas); document.body.append(aviso); clearTimeout(quitar); quitar = window.setTimeout(() => aviso!.remove(), 2600);
  });
  addEventListener('pagehide', () => diario.cierra('abandono'));
}
