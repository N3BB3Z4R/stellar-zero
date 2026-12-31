// La Huida: siete mapas seguidos (o el viaje entero) con vidas, taller entre mapas y la Cosechadora de verdad detrás.
// Todo cuelga de aquí: el juego solo llama a estos métodos si hay partida. No lee ni escribe tiempos, medallas ni fantasmas de los mapas.
import * as THREE from 'three/webgpu';
import type { Game } from '../game.ts';
import { TODOS } from '../levels/index.ts';
import { mulberry } from '../render/geo.ts';
import { T } from '../sim/tuning.ts';
import { golpe } from '../sim/sim.ts';
import type { Input, SimEvent, State } from '../sim/types.ts';
import { L, levelName } from '../ui/i18n.ts';
import { saveStore } from '../ui/store.ts';
import { nombreAccion } from '../ui/ui.ts';
import { tope } from './fisica.ts';
import { DURA, dobla, CABEN, CARGA, type Equipo, MODS, type ModId, type Partida, TIPO, VIDAS, PRECIO, VALE, abiertas, acoso, candidata, cifra, dureza, kitDe, maximo, nivel, pareja, puntosDe, sube, armazon, tiradas, cartasDe, efecto, TODAS } from './mods.ts';
import { es21, ruta, rutaDeAntes } from './ruta.ts'; import { parada } from '../levels/viaje.ts';
import { Marcador, type Paso, portada, taller } from './pantallas.ts';
import { Armas } from './armas.ts';
import { Chatarra } from './chatarra.ts';
import { type Puerta, Puertas } from './puertas.ts';
import { puertasDe } from './sitios.ts';
import { Salidas } from './salidas.ts';
import { Piezas } from './piezas.ts';
import { FUSION, type FusionId, esFusion, funde } from './fusion.ts';
import { ARMA, barajaDe, botin, premio } from './trofeos.ts';
import { hoy, semillaDe } from './dia.ts'; import { cierraDia, finCon, nombreDia, viaDia } from './tarjeta.ts';

export interface Opciones { /** el viaje entero */ larga?: boolean; /** seguir una partida guardada en el taller */ sigue?: Partida; semilla?: number; /** el reto de ese día: semilla de la fecha y todas las piezas */ dia?: string; equipo?: Equipo; /** pruebas: puntos de medalla, en vez de los que haya */ puntos?: number; /** pruebas: metros a los que se da cada mapa por acabado, y tramo por el que se empieza */ hasta?: number; tramo?: number; /** pruebas: la salida que se coge, se pase por donde se pase */ salida?: 'segura' | 'dura' }
type P3 = THREE.Vector3; type Marco = { p: P3; F: P3; R: P3; U: P3 };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, suave = (k: number) => k * k * (3 - 2 * k);
/** Metros que hay entre el morro de la máquina (los colmillos) y su centro: con la distancia a 0 ya te está tocando. */
const MORRO = 13, LEJOS = 130, LUZ = { arma: [1, 0.55, 0.28], casco: [0.45, 0.85, 1], motor: [1, 0.85, 0.4], alas: [0.5, 1, 0.6], rara: [0.85, 0.6, 1], fusion: [0.8, 0.96, 1] } as const;

const rutaDe = (p: Partida) => p.ruta ?? rutaDeAntes(mulberry(p.semilla), p.larga);

export class Huida {
  fase: 'mapa' | 'taller' | 'fin' = 'mapa'; larga: boolean; ruta: number[]; tramo = 0; vidas: number = VIDAS; equipo: Equipo; /** Veces que aún se pueden pedir otras tres cartas. */ tiradas: number; /** Carga del warp, de 0 a 1. */ carga = 0; /** Metros a la Cosechadora. */ d = 80;
  derribos = 0; tiempo = 0; mordiscos = 0; /** La máquina se cansa: cada mordisco le quita algo de velocidad hasta el mapa siguiente, y da unos segundos de respiro. */ private cansada = 0; private aliento = 0; private aviso = false; /** El warp no se recarga con lo que derriba al salir. */ private frio = 0; private cables = 0; private arietes = 0; private rotos: readonly number[] = []; private g: Game; private o: Opciones; private s0 = 0; private cartas: ModId[] = []; /** Las piezas que han abierto las medallas al salir. */ private hay: ModId[]; private m: Marcador; private listo = false; private giro = 0; private vista = 0; private mira: ModId | null = null;  private hechos = 0; private armas = new Armas(); private piezas = new Piezas(); private suelda = 0; /** ¿Ha dado una vida el último mapa? Con el tope lleno, no. */ private sumada = false; /** Falso mientras se carga: el calentamiento también simula, y nada de eso cuenta. */ private enPista = false; private montado = false; /** Veces seguidas que un mapa no ha cargado. */ private fallos = 0;
  /** Piezas por orden de cogida: la barra suelda la más pequeña y, a igualdad, la última. */ orden: ModId[] = []; /** Chatarra que hay, la que pide la próxima soldadura y segundos que se lleva juntando. */ barra: [number, number, number] = [0, PRECIO, 0]; private chat = new Chatarra(); private puertas = new Puertas(); private salidas = new Salidas(); /** La ruta en la que se va: se elige en la meta y vale para el taller y el mapa que vienen. */ dura = false; duras = 0; private avisaDura = false; /** Escudo de propina para la salida del mapa siguiente. */ private propina = 0; /** Lo mismo, por un caudillo vencido con las cinco vidas: el ganado en este mapa y el que ya toca. */ private porCobrar = 0; private regalo = 0; /** Mapa cuyo caudillo ya ha pagado: repetir el duelo tras una caída no paga dos veces. */ private pagado = -1; private semilla: number; private lentoT = 9; private lentoS = 0; private racha = 0; private rachaT = 0; private kitNuevo = false; private marco: Marco | null = null; private chispa = 0; private soldando: ModId | null = null; private w = v3(); /** Pruebas: segundo de la partida, pieza y precio de cada soldadura. */ soldaduras: [number, string, number][] = [];
  /** Día del reto, si lo es: el de cuando empezó. */ readonly dia?: string;
  constructor(g: Game, o: Opciones = {}) { this.g = g; this.o = o; const z = (this.semilla = o.sigue?.semilla ?? o.semilla ?? (o.dia ? semillaDe(o.dia) : undefined) ?? Math.floor(Math.random() * 1e9)); const r = mulberry(z); this.larga = o.sigue ? o.sigue.larga : !!o.larga; this.ruta = o.sigue ? rutaDe(o.sigue) : ruta(r, this.larga); this.tiradas = tiradas(this.ruta.length); this.equipo = { ...o.equipo }; this.orden = TODAS.filter((m) => nivel(this.equipo, m)); this.dia = o.sigue ? o.sigue.dia : o.dia; this.hay = this.dia ? [...MODS] : abiertas(o.puntos ?? puntosDe(g.store.best), barajaDe(g.store.trofeos, g.store.baraja)); this.tramo = o.tramo ?? 0; const s = (this.sigo = o.sigue ?? null); if (s) { this.tramo = s.tramo; this.vidas = s.vidas; this.equipo = { ...s.equipo }; this.orden = [...s.orden]; this.hay = [...s.hay]; this.tiradas = s.tiradas; this.hechos = s.hechos; this.derribos = s.derribos; this.tiempo = s.tiempo; this.carga = s.carga; this.barra = [...s.barra]; this.sumada = s.sumada; this.dura = !!s.dura; this.duras = s.duras ?? 0; this.regalo = s.regalo ?? 0; } this.m = new Marcador(g.ui); g.ui.enHuida = true; }
  static portada(g: Game) { portada(g.ui, puntosDe(g.store.best), barajaDe(g.store.trofeos, g.store.baraja), (larga) => void g.huir({ larga }), () => g.ui.showTitle(), Huida.guardada(g), viaDia(g)); }
  private static guardada(g: Game) { const p = g.store.partida; if (!p) return null; const l = rutaDe(p); return { dia: p.dia && nombreDia(p.dia), n: p.tramo + 1, total: l.length, vidas: p.vidas, ruta: l.map((i, k) => ({ mundo: parada(i)!.mundo, i, k: k <= p.tramo ? 1 : 0 })), sigue: () => void g.huir({ sigue: p }) }; }
  /** Partida que se retoma: se monta el mapa ya superado y se abre su taller, tal como estaba. */ private sigo: Partida | null = null;
  private get mia() { const p = this.g.store.partida; return p?.semilla === this.semilla ? p : undefined; }
  /** Guarda la partida al entrar en el taller: es el único sitio desde el que se sigue. */
  private guarda() { const S = this.g.store; S.partida = { semilla: this.semilla, larga: this.larga, ruta: [...this.ruta], tramo: this.tramo, vidas: this.vidas, equipo: { ...this.equipo }, orden: [...this.orden], hay: [...this.hay], cartas: [...this.cartas], tiradas: this.tiradas, hechos: this.hechos, derribos: this.derribos, tiempo: this.tiempo, carga: this.carga, barra: [...this.barra], sumada: this.sumada, dura: this.dura, duras: this.duras, ...(this.regalo ? { regalo: this.regalo } : {}), dia: this.dia, fecha: new Date().toISOString() }; saveStore(S); }
  /** Las cartas salen de la semilla, del tramo y de las veces que se han pedido otras: salir y volver no las cambia. */
  private reparte(fuera: ModId[]) { return cartasDe(this.equipo, mulberry((this.semilla ^ Math.imul(this.tramo + 1, 0x5bd1e995) ^ Math.imul(this.tiradas + 1, 0x27d4eb2f)) >>> 1), fuera, this.hay, this.dura ? DURA.cartas : 3, this.dura ? DURA.sube : 1); }
  /** Cuánto aguantan los enemigos de este mapa. */ private get aguante() { return dureza(this.p, this.larga) + (this.dura ? DURA.aguante : 0); }

  // --- partida
  async mapa() { this.fase = 'mapa'; this.enPista = this.listo = false; this.mira = null; this.cables = cifra(this.equipo, 'cable'); this.arietes = cifra(this.equipo, 'ariete'); this.rotos = []; this.avisaDura = this.dura; this.d = 85; this.cansada = 0; this.g.mode = 'menu'; await this.g.play(this.ruta[this.tramo]!); const s = this.sigo; if (s && this.g.huida === this && this.g.mode !== 'menu') { this.sigo = null; this.enPista = false; this.g.audio.setPaused(false); this.abre(s.cartas); } }
  /** El mapa no se ha podido montar (casi siempre, la red). Dos intentos más y, si no, se acaba con lo hecho; sin nada hecho, al menú. */
  falla() { const g = this.g; if (this.fallos++ < 2) { setTimeout(() => { if (g.huida === this) void this.mapa(); }, 1500); return; } if (this.hechos) { this.acaba('deja'); return; } this.cierra(); g.quit(); }
  /** El nivel ya tiene enemigos y máquina: las armas se cuelgan de la escena antes de compilar los sombreadores. */
  monta() {
    this.montado = true; const g = this.g, H = g['hunter']!; g['raiders']!.dura = this.aguante; g['raiders']!.densidad(this.dura ? DURA.ataques : 1); if (nivel(this.equipo, 'cadena')) g['raiders']!.eco = [2, 2 * this.aguante]; H.mando = this.d + MORRO; g.scene.add(this.armas.g, this.chat.g, this.puertas.g, this.salidas.g); this.ponPuertas(); if (this.tramo + 1 < this.total) this.salidas.monta(g.lv, g.cu); else this.salidas.quita(); this.m.dura(this.dura); this.armas.equipa(this.equipo); this.piezas.monta(g.ship.rig, g.ship.model); this.piezas.pon(this.equipo);
    this.armas.entra({ raiders: g['raiders']!, blasts: g.blasts, bx: g['bx'], lv: g.lv, cu: g.cu, suena: (t, pan, dist) => g.audio.event({ t, pan, dist } as any), tiembla: (k) => { g.shake += k; }, nota: (t, k) => this.m.nota(t, k), usa: (m) => this.m.usa(m), maquina: () => (H.on ? this.d + MORRO : null), empuja: (m, p) => { this.empuja(m); g.audio.event({ t: 'boom', pan: 0, dist: 20 + p.distanceTo(g.ship.root.position) * 0.4 } as any); g.shake += 0.35; } });
  }
  /** Las puertas del mapa. Lo que ofrecen sale de la semilla y del tramo, con lo que se lleva al entrar: no depende de cómo se juegue. */
  private ponPuertas() {
    this.lentoS = 0; this.lentoT = 9; const g = this.g, r = mulberry(((this.semilla ^ Math.imul(this.tramo + 1, 0x9e3779b1)) >>> 0) % 2 ** 31), l: Puerta[] = []; let e = this.equipo; for (const q of puertasDe(g.lv, g.cu, g.env!.arches.map((a) => a.s), r(), this.tramo === 0)) { const ids = pareja(e, r, q.armas, this.hay); if (ids.length < 2) continue; l.push({ ...q, ids: ids as [ModId, ModId], tomada: false }); for (const m of ids) e = { ...e, [m]: Math.max(1, nivel(e, m)) }; } this.puertas.monta(l, g.cu); g['raiders']?.vedar(l.map((q) => [q.s - 250, q.s + 12]));
  }
  /** Cuánto corre el tiempo en este fotograma, de 0,35 a 1: un segundo de verdad en cada puerta. Se frena todo a la vez, reloj incluido: no regala ni quita nada. */
  freno(dt: number): number {
    const g = this.g, st = g.st; if (g.mode !== 'run' || !this.enPista) { if (this.lentoT < 1) { this.lentoT = 9; g.audio.lento(0); } return 1; } const q = this.puertas.proxima(st.s); if (q && q.s !== this.lentoS && !st.dead && q.s - st.s < st.v * 0.2) { this.lentoS = q.s; this.lentoT = 0; } if (this.lentoT >= 1) return 1;
    this.lentoT += dt; const t = this.lentoT, k = t >= 1 ? 0 : Math.min(suave(clamp(t / 0.14, 0, 1)), suave(clamp((1 - t) / 0.3, 0, 1))); g.audio.lento(k); if (t >= 1) g.audio.syncMusic(st.t); return 1 - 0.65 * k;
  }
  /** Al cruzar una puerta: lo del lado por el que se pasa, puesto al momento. */
  private cruza(st: State) {
    const c = this.puertas.cruza(st.s, st.x); if (!c) return; const g = this.g, sube = nivel(this.equipo, c.id) < maximo(c.id); if (sube) this.monto(c.id); else { st.shield = Math.min(tope(st), st.shield + 25); this.armas.destello(); } this.cogidas.push([Math.round(this.tiempo), c.id]);
    this.m.nota(sube ? L.run.puerta(L.run.mods[c.id][0]) : L.run.reparada, TIPO[c.id]); g.audio.event({ t: 'suelda' }); g.fovK += 0.7; g.shake += 0.15; g.pipe.uFlash.value.set(...LUZ[TIPO[c.id]], 0.16);
  }
  /** Pruebas: segundo y pieza de cada puerta. */ cogidas: [number, string][] = [];
  /** Aleja a la Cosechadora. */
  private empuja(m: number) { this.d = Math.min(LEJOS, this.d + m); this.m.nota(`+${m} ${L.run.m}`, 'maq'); }
  get total() { return this.ruta.length; }
  /** Lo que se lleva de ruta, de 0 en el primer mapa a 1 en el último: la presión y el aguante de los enemigos salen de aquí. */ get p() { return this.total > 1 ? this.tramo / (this.total - 1) : 0; }
  /** La ruta para las pantallas. `va` es lo recorrido del mapa en el que se está. */
  private pasos(va: number): Paso[] { return this.ruta.map((i, k) => ({ mundo: parada(i)!.mundo, i, k: k < this.tramo ? 1 : k === this.tramo ? va : 0 })); }
  get rotulo() { return `${this.dia ? nombreDia(this.dia) : L.run.title} · ${L.run.tramo(this.tramo + 1, this.total)}`; }
  private get tecla() { return nombreAccion(this.g.store.settings, 'warp'); }
  /** Carga del salto warp, de 0 a 1; -1 si no se lleva la pieza. */
  get warp(): number { return nivel(this.equipo, 'warp') ? this.carga : -1; }
  /** Al salir de la línea o de un control: monta las mejoras en el estado. */
  sale(st: State, control: boolean) { this.enPista = true; this.kitNuevo = false; this.barra[0] += this.chat.limpia(); this.fallos = 0; this.armas.limpia(); this.armas.equipa(this.equipo); st.kit = kitDe(this.equipo); st.viaje = null; st.aire = st.kit.saltos; st.calma = 0; st.cables = this.cables; st.arietes = this.arietes; st.rotos = this.rotos; st.shield = control ? Math.max(T.solo, Math.min(tope(st), st.shield)) : tope(st); this.s0 = st.s; this.d = Math.max(this.d, 78); this.m.equipo(this.equipo, this.vidas); this.m.quedan('cable', this.cables); this.m.quedan('ariete', this.arietes); if (!control && this.propina) { st.shield += this.propina; this.propina = 0; } if (!control && !this.sigo && this.regalo) { st.shield += this.regalo; this.regalo = 0; } if (this.avisaDura) { this.avisaDura = false; this.g.ui.toast(L.run.rutaDura, 'warn'); } }
  mando(i: Input) { const K = this.g.store.settings.keys.warp; if (K.some((c) => this.g.keys.has(c))) i.warp = true; i.warp = !!i.warp && this.carga >= 1 && nivel(this.equipo, 'warp') > 0; }
  /** Cada fotograma de carrera, después de los pasos de la simulación. */
  paso(dt: number) {
    if (!this.enPista) return; const st = this.g.st, H = this.g['hunter'], tunel = this.g.tunnel > 0.05; this.tiempo += dt; if (!st.dead && !st.done) { this.cruza(st); this.barra[2] += dt; if (this.barra[0] >= this.barra[1]) this.sueldaPieza(); } if (this.kitNuevo && st.mode !== 1) { this.kitNuevo = false; st.kit = kitDe(this.equipo); /* nunca en pleno salto: el arco ya empezado no cambia */ } const ds = st.s - this.s0; this.s0 = st.s; if (this.o.hasta && st.s > this.o.hasta && !st.dead && !st.done) { st.done = true; this.g.buf.push({ t: 'finish' }); } if (!H) return;
    // distancia de verdad: lo que avanzas menos lo que corre ella. Cada enemigo vivo la anima; en túneles y bucles se atasca. Los últimos metros los come despacio: se la oye encima y da tiempo a pisar a fondo
    if (H.on && !st.dead && !st.done && !st.viaje) { const vivos = Math.min(5, this.g['raiders']?.blancos(st.s, -50, 70).length ?? 0), v = acoso(this.p, st.s / this.g.lv.length, this.larga) + (this.dura ? DURA.acoso : 0) - this.cansada + vivos * 2.5 + (H.embiste ? 8 : 0) - (tunel ? 16 : 0), come = Math.min(v * dt - ds, (4 + Math.max(0, this.d - 18) * 0.35) * dt, this.aliento > 0 ? 0 : 9); this.aliento -= dt; this.d = Math.min(LEJOS, this.d - come); if (this.d <= 0) this.muerde(st); } else if (st.viaje) this.d = Math.min(LEJOS, this.d + ds); else if (!H.on) this.d = Math.max(this.d, Math.min(70, this.d + 14 * dt)); // en bucles y barriles da un rodeo: no puede reaparecer mordiendo
    H.mando = this.d + MORRO; if (this.d > 40) this.aviso = false; else if (this.d < 22 && !this.aviso && H.on) { this.aviso = true; this.g.audio.event({ t: 'bocina', pan: 0, dist: 3 } as any); } if (this.d < 16 && !st.dead) this.g.pipe.uDamage.value = Math.max(this.g.pipe.uDamage.value, (1 - this.d / 16) * (0.2 + 0.14 * Math.sin(this.tiempo * 15)));
  }
  /** Te alcanza: una placa menos y te escupe hacia delante; sin escudo, una vida. */
  private muerde(st: State) {
    const g = this.g; this.d = 70; this.mordiscos++; this.cansada += 1.6; this.aliento = 4; g.shake += 1.4; g.pipe.uDamage.value = 1; g.pipe.uFlash.value.set(1, 0.35, 0.12, 0.3); g.audio.event({ t: 'ram', pan: 0, dist: 0 } as any); g.audio.event({ t: 'bocina', pan: 0, dist: 0 } as any); g.fovK += 1.2; const p = g.ship.root.position;
    g.parts!.emit({ p, n: 900, v: v3(), vel: 26, spread: 1.6, color: new THREE.Color(10, 4, 1), size: 0.07, life: 0.9, grav: 18, drag: 0.6, stretch: 0.035 }); st.grazeCd = 0; st.slip = false; golpe(st, 0, g.buf); if (st.dead) return;
    st.grazeCd = 1.4; if (st.mode === 0) st.v = Math.max(st.v, 90); this.armas.destello(); g.ui.toast(L.run.mordida(st.shield), 'warn');
  }
  /** Llega chatarra a la nave. */
  private cobra(vale: number) { this.barra[0] += vale; this.racha = this.tiempo - this.rachaT > 0.9 ? 0 : this.racha + 1; if (this.tiempo - this.rachaT > 0.045) this.g.audio.event({ t: 'trozo', n: this.racha }); this.rachaT = this.tiempo; this.m.brilla('llega'); }
  /** La barra está llena: una de las piezas que llevas crece un tamaño, sin parar. Sin ninguna que pueda crecer todavía, espera llena; con todo al máximo, repara. */
  private sueldaPieza() {
    const g = this.g, st = g.st, B = this.barra, id = candidata(this.equipo, this.orden, this.puertas.ofrece()); if (!id && !(this.orden.length && this.orden.every((m) => m === 'repuesto' || nivel(this.equipo, m) >= maximo(m)))) return; this.soldaduras.push([Math.round(this.tiempo), id ?? 'escudo', B[1]]);
    B[0] -= B[1]; B[1] = sube(B[1], B[2], this.tiempo); B[2] = 0; if (id) this.monto(id); else { st.shield = Math.min(tope(st), st.shield + 25); this.armas.destello(); }
    this.m.nota(id ? L.run.soldada(L.run.mods[id][0], nivel(this.equipo, id)) : L.run.reparada, 'suelda'); this.m.brilla('suelda'); g.audio.event({ t: 'suelda' }); g.shake += 0.12;
  }
  /** Una pieza más, o la misma más grande, con la nave en marcha. */
  private monto(id: ModId) {
    const g = this.g, st = g.st, antes = armazon(this.equipo), P = this.piezas as { suelda?(id: ModId): void; armazon?(n: number): void }; this.equipo = { ...this.equipo, [id]: Math.min(maximo(id), nivel(this.equipo, id) + 1) }; if (!this.orden.includes(id)) this.orden.push(id);
    if (id === 'cable') { this.cables++; st.cables = (st.cables ?? 0) + 1; } if (id === 'ariete') { this.arietes++; st.arietes = (st.arietes ?? 0) + 1; } if (id === 'cadena') g['raiders']!.eco = [2, 2 * this.aguante];
    this.kitNuevo = true; this.armas.equipa(this.equipo); this.piezas.pon(this.equipo); P.suelda?.(id); const n = armazon(this.equipo); if (n !== antes) { P.armazon?.(n); g.ui.toast(L.run.armazones[n]!, 'good'); } this.m.equipo(this.equipo, this.vidas); this.m.quedan('cable', this.cables); this.m.quedan('ariete', this.arietes); this.m.usa(id); this.chispa = 0.8; this.soldando = id;
  }
  /** Caudillo vencido: una vida (o escudo para el mapa siguiente) y un tamaño más del arma que le toca, soldado en marcha. */
  trofeo(n: number) {
    if (!this.enPista || this.pagado === this.tramo) return; this.pagado = this.tramo; if (!this.hay.includes(ARMA[n]!)) this.hay.push(ARMA[n]!); /* recién ganada: ya puede salir también en esta partida */ const g = this.g, b = botin(this.vidas), id = premio(this.equipo, n, this.hay); this.vidas = b.vidas; this.porCobrar = b.regalo;
    if (id) this.monto(id); else { g.st.shield = Math.min(tope(g.st), g.st.shield + 25); this.armas.destello(); this.m.equipo(this.equipo, this.vidas); } this.m.nota(L.run.despojo(!b.regalo, id && L.run.mods[id][0], id ? nivel(this.equipo, id) : 0), 'suelda');
  }
  derribo(r?: { k: string; p: P3 }) { if (!this.enPista) return; this.derribos++; if (r && this.marco) { const vale = VALE[r.k] ?? 2; if (!this.chat.suelta(r.p, this.marco, vale)) this.cobra(vale); } const n = nivel(this.equipo, 'warp'); if (n && this.carga < 1 && this.tiempo > this.frio) { this.carga = Math.min(1, this.carga + 1 / CARGA[n as 1 | 2 | 3]); if (this.carga >= 1) { this.m.nota(L.run.warpListo(this.tecla)); this.g.audio.event({ t: 'cell' }); } } }
  /** Lo que dice la simulación. Tu forma de volar es el gatillo: aquí es donde dispara. */
  evento(e: SimEvent, c: Marco) {
    if (!this.enPista) return; const g = this.g, st = g.st, A = this.armas;
    if (e.t === 'jump' && e.q > 0.85) { A.onda(c, cifra(this.equipo, 'onda'), 9 + efecto(this.equipo, 'onda') * 6); A.fusion.descarga(c, st, A.mundo); this.m.usa('onda'); this.m.nota(L.run.onda); }
    else if (e.t === 'land' && e.v >= 23) { A.onda(c, 12 + efecto(this.equipo, 'onda') * 5, 16 + efecto(this.equipo, 'onda') * 6, true); g.debris.burst(c.p, c.F.clone().multiplyScalar(st.v * 0.9).addScaledVector(c.U, 8), 14, 11, 0.6, 2.4, true); this.empuja(6); this.m.nota(L.run.golpe); }
    else if (e.t === 'near') A.roce(); else if (e.t === 'turbo') this.m.usa('furia');
    else if (e.t === 'graze' || e.t === 'ember') { if (nivel(this.equipo, 'burbuja')) A.destello(); }
    else if (e.t === 'llega') { if (e.k === 'warp') { A.portal(c, true); g.shake += 0.5; g.pipe.uFlash.value.set(0.6, 0.85, 1, 0.22); g.audio.event({ t: 'boom', pan: 0, dist: 20 } as any); } }
    if (e.t === 'warp') { A.portal(c, false); this.carga = 0; this.frio = this.tiempo + 5; this.m.usa('warp'); g.audio.event({ t: 'boost' }); g.fovK += 2.4; g.shake += 0.4; }
    else if (e.t === 'ariete') this.revienta(e.id, c);
    else if (e.t === 'cable') { this.cables = st.cables ?? 0; this.m.usa('cable'); this.m.quedan('cable', this.cables); this.m.nota(L.run.cable, 'casco'); g.audio.event({ t: 'boost' }); g.shake += 0.5; }
    else if (e.t === 'placa' && e.n > 4) { this.m.usa('burbuja'); this.m.nota(L.run.burbuja, 'casco'); A.destello(); g.audio.event({ t: 'cell' }); }
    else if (e.t === 'aire') { this.m.usa('salto'); g.audio.event({ t: 'jump', q: 0.7, chain: st.chain } as any); }
  }
  /** Un muro menos: cascotes, polvo y golpe. Si eran varias piezas pegadas, llega una vez por cada una y el estruendo suena solo con la primera. */
  private revienta(id: number, c: Marco) {
    const g = this.g, st = g.st, primera = this.rotos !== st.rotos, gratis = this.arietes === st.arietes; this.arietes = st.arietes ?? 0; this.rotos = st.rotos ?? []; g.track!.rompe(id); const F = c.F.clone().multiplyScalar(st.v), p = c.p.clone().addScaledVector(c.F, 3).addScaledVector(c.U, 1.4);
    g.debris.burst(p, F.clone().multiplyScalar(0.9).addScaledVector(c.U, 7), 18, 15, 0.9, 2.6, true); if (!primera) return; g.debris.burst(p, F.clone().multiplyScalar(1.15).addScaledVector(c.U, 10), 16, 11, 0.45, 2.2, true);
    g.parts!.emit({ p, n: 260, v: F.clone().multiplyScalar(0.55).addScaledVector(c.U, 3), vel: 9, spread: 2.2, color: new THREE.Color(0.62, 0.56, 0.5), alpha: 0.42, size: 1.1, life: 1.1, drag: 1.6 }); g.parts!.emit({ p, n: 500, v: F.clone().multiplyScalar(0.9).addScaledVector(c.U, 4), vel: 20, spread: 1.4, color: new THREE.Color(11, 6, 2.4), size: 0.06, life: 0.7, grav: 20, drag: 0.6, stretch: 0.035 });
    g['bx'].shock(p, 1.5); g.shake += 0.9; g.fovK += 0.9; g.pipe.uFlash.value.set(1, 0.92, 0.75, 0.22); g.audio.event({ t: 'ram', pan: 0, dist: 0 } as any); g.audio.event({ t: 'boom', pan: 0, dist: 12 } as any); this.m.usa('ariete'); this.m.quedan('ariete', this.arietes); this.m.nota(gratis ? L.run.mods.cometa[0] : L.run.ariete(this.arietes), gratis ? 'fusion' : 'casco');
  }
  /** Se acabó una vida. Devuelve true si quedan más. */
  muere() { if (!this.enPista) return; this.vidas--; const p = this.mia; if (p && this.vidas > 0) { p.vidas = Math.max(1, p.vidas - 1); p.tiempo = Math.max(p.tiempo, this.tiempo); saveStore(this.g.store); } /* salir y volver no devuelve vidas ni tiempo */ this.d = Math.max(this.d, 78); this.aliento = 3; this.m.equipo(this.equipo, this.vidas); if (this.vidas > 0) this.g.ui.toast(L.run.vidas(this.vidas), 'warn'); }
  /** El juego pregunta qué hacer cuando termina la caída o el choque. */
  sigue() { if (!this.enPista) return; if (this.vidas > 0) this.g.start(false, true); else this.acaba('pierde'); }

  // --- meta, taller y final
  meta() {
    if (!this.enPista) return; this.enPista = false; this.regalo += this.porCobrar; this.porCobrar = 0; this.barra[0] += this.chat.limpia(); const g = this.g; g.mode = 'done'; g.deadT = 0; this.hechos++; const sale = this.tramo + 1 < this.total; if (sale) { const por = this.salidas.cruza(g.st.x); this.dura = (this.o.salida ?? por) === 'dura'; }
    /* La segura paga con una vida; la dura, con la carta doble: cuántas vidas quedan es lo que decide por dónde salir. */ this.sumada = sale && !this.dura && this.vidas < CABEN; if (this.sumada) { this.vidas++; g.ui.toast(L.run.vida, 'good'); } this.m.equipo(this.equipo, this.vidas); g.audio.event({ t: 'finish' });
    if (sale) { if (this.dura) { this.duras++; this.m.nota(L.run.cogeDura, 'dura'); g.shake += 0.5; g.fovK += 0.8; g.pipe.uFlash.value.set(1, 0.3, 0.1, 0.2); g.audio.event({ t: 'bocina', pan: 0.3, dist: 6 } as any); } else { this.m.nota(L.run.cogeSegura, 'casco'); g.audio.event({ t: 'cell' }); } }
    g.llegada!.cierra(() => { if (g.huida !== this || g.mode !== 'done') return; if (this.tramo + 1 >= this.total) this.acaba('gana'); else this.abre(); });
  }
  /** Aparca la nave a la vista de la cámara. */
  private aparca() { const g = this.g, st = g.st; g.ui.hudVisible(false); g.mode = 'done'; st.dead = 0; st.s = 34; st.x = 0; st.vx = st.vy = 0; st.v = 0; st.mode = 0; st.viaje = null; st.turbo = false; st.tiltT = 0; st.fuel = T.tank; const b = g.lv.blocks.find((q) => q.role === 'floor' && q.s0 <= st.s && q.s1 > st.s && q.x0 <= 0 && q.x1 >= 0); st.y = b ? b.y0 : 0; Object.assign(g.prev, st); g['raiders']?.reset(st.s); g['hunter']?.reset(st.s); g.ship.root.visible = true; g.ship.rig.visible = true; g.ship.trail.reset(); g.camInit = true; this.listo = true; this.vista = 0; g.pipe.uExposure.value = g.look.exposure * 0.72; /* de cerca y al sol, el casco claro se quemaba */ g.pipe.uFade.value = 0; g.pipe.uDamage.value = 0; }
  private abre(cartas?: ModId[]) { this.fase = 'taller'; this.aparca(); this.cartas = cartas ?? this.reparte([]); if (!cartas) this.guarda(); this.pintaTaller(); }
  private pintaTaller(vuelta = false) {
    const sig = TODOS[this.ruta[this.tramo + 1]!]!();
    taller(this.g.ui, { cartas: this.cartas, equipo: this.equipo, vidas: this.vidas, sumada: this.sumada, hechos: this.hechos, ruta: this.pasos(1), siguiente: `${levelName(sig.id, sig.name)}, ${L.worlds[parada(this.ruta[this.tramo + 1]!)!.mundo]}`, dura: this.dura, tiradas: this.tiradas, tecla: this.tecla, mira: (id) => { if (id !== this.mira) this.suelda = 0.7; this.mira = id; const k = id ? dobla(this.equipo, id, this.dura) : 1; this.piezas.pon(k > 1 ? { ...this.equipo, [id!]: nivel(this.equipo, id!) + k - 1 } : this.equipo, id); /* con la carta doble se enseña ya el tamaño al que va */ }, elige: (id) => this.elige(id), otra: () => { this.tiradas--; this.cartas = this.reparte(this.cartas); this.guarda(); this.pintaTaller(true); } }, vuelta);
  }
  /** Las dos piezas se sueltan, giran por encima y se funden: un segundo y medio, y al mapa siguiente. Si la pestaña se duerme, el reloj sigue solo. */
  private fundir(id: FusionId) {
    const g = this.g, de = this.equipo; this.propina = this.dura ? DURA.escudo : 0; this.equipo = funde(de, id); this.orden = [...this.orden.filter((m) => !FUSION[id].includes(m)), id]; this.tramo++; this.mira = id; let ya = false; const sigue = () => { if (ya) return; ya = true; if (g.huida === this) void this.mapa(); }; g.audio.event({ t: 'suelda' }); g.audio.event({ t: 'boost' });
    this.piezas.funde(id, de, this.equipo, (q, p) => { if (g.huida !== this) return; if (q === 'fin') return sigue(); if (q === 'luz') { g.pipe.uFlash.value.set(0.85, 0.97, 1, 0.75); g.audio.event({ t: 'cell' }); g['bx'].glow(p, 0xcff4ff, 40); g.parts!.emit({ p, n: 700, v: v3(), vel: 9, spread: 0.3, color: new THREE.Color(6, 10, 13), size: 0.04, life: 0.8, grav: 6, drag: 1.2, stretch: 0.03 }); return; }
      g.ship.sv -= 4.2; g.shake += 0.7; g.audio.event({ t: 'ram', pan: 0, dist: 3 } as any); g.audio.event({ t: 'boom', pan: 0, dist: 14 } as any); g.parts!.emit({ p, n: 260, v: v3(0, 2, 0), vel: 7, spread: 0.6, color: new THREE.Color(11, 7, 3), size: 0.035, life: 0.7, grav: 12, drag: 0.6, stretch: 0.03 }); g.ui.toast(L.run.fundida(L.run.mods[id][0]), 'good'); }); setTimeout(sigue, 2600);
  }
  private elige(id: ModId) {
    if (esFusion(id)) return this.fundir(id); const g = this.g, k = dobla(this.equipo, id, this.dura), antes = armazon(this.equipo); this.propina = this.dura && k < DURA.sube ? DURA.escudo : 0; this.equipo = { ...this.equipo, [id]: Math.min(maximo(id), nivel(this.equipo, id) + k) }; this.orden = [...this.orden.filter((m) => m !== id), id]; if (id === 'repuesto') this.vidas += cifra(this.equipo, id); this.piezas.pon(this.equipo); this.suelda = k > 1 ? 2 : 1; this.tramo++; g.audio.event({ t: 'ram', pan: 0, dist: 6 } as any); g.shake += 0.25; if (k > 1) { g.audio.event({ t: 'suelda' }); g.audio.event({ t: 'boom', pan: 0, dist: 14 } as any); g.shake += 0.6; g.pipe.uFlash.value.set(1, 0.6, 0.25, 0.3); const n = armazon(this.equipo); if (n !== antes) g.ui.toast(L.run.armazones[n]!, 'good'); }
    setTimeout(() => { if (g.huida === this) void this.mapa(); }, k > 1 ? 1500 : 780);
  }
  acaba(como: 'gana' | 'pierde' | 'deja') {
    const g = this.g, S = g.store, va = como === 'gana' ? 1 : this.enPista ? clamp(g.st.s / g.lv.length, 0, 1) : 0, cual = !this.larga ? 'huida' : es21(this.ruta) ? 'huidaLarga' : 'viaje', antes0 = S[cual], mejoras = MODS.reduce((a, m) => a + efecto(this.equipo, m), 0), n = { mapas: this.hechos, derribos: this.derribos, tiempo: this.tiempo, mejoras, completa: como === 'gana', fecha: new Date().toISOString(), ...(cual === 'viaje' ? { de: this.total } : {}) };
    const p = this.mia; if (p && como !== 'deja') { S.partida = undefined; saveStore(S); } else if (p && this.enPista) { p.tiempo = Math.max(p.tiempo, this.tiempo); saveStore(S); } const D = this.dia ? cierraDia(g, { fecha: this.dia, mapas: n.mapas, derribos: n.derribos, tiempo: n.tiempo, completa: n.completa }) : null, antes = D ? undefined : antes0; /* el reto del día lleva su propia cuenta: con todas las piezas abiertas, no compite con las otras rutas */ const mejor = D ? D.record : !antes || (cual === 'viaje' && antes.de !== this.total ? n.completa || n.mapas >= antes.mapas /* el viaje ha crecido: los tiempos ya no se comparan */ : n.completa !== antes.completa ? n.completa : n.completa ? n.tiempo < antes.tiempo : n.mapas !== antes.mapas ? n.mapas > antes.mapas : n.derribos > antes.derribos); if (!D && mejor && (n.mapas || n.derribos)) { S[cual] = n; saveStore(S); } const pasos = this.pasos(va), aqui = TODOS[this.ruta[this.tramo]!]!();
    this.fase = 'fin'; this.aparca(); g.audio.setPaused(false); const menu = () => { this.cierra(); g.mode = 'menu'; g.audio.menuMusic(); g.ui.showTitle(); };
    finCon(g, { dia: this.dia, como, puntos: puntosDe(S.best), ganadas: barajaDe(S.trofeos, S.baraja), larga: this.larga, mapas: this.hechos, duras: this.duras, total: this.total, derribos: this.derribos, tiempo: this.tiempo, equipo: this.equipo, record: mejor && !!(n.mapas || n.derribos), guardada: como === 'deja' && !!p, antes, ruta: pasos, nombres: this.larga ? [] : this.ruta.map((i) => { const q = TODOS[i]!(); return levelName(q.id, q.name); }), aqui: como === 'gana' ? '' : levelName(aqui.id, aqui.name), otra: () => { this.cierra(); void g.huir(this.dia && this.dia === hoy() ? { dia: this.dia } : { larga: this.larga }); }, menu });
  }
  /** Suelta todo lo que La Huida puso en el juego. */
  cierra() { const g = this.g; this.enPista = false; g.track?.recompone(); if (g.st) g.st.rotos = undefined; const R = g['raiders']; if (R) { R.dura = 1; R.eco = [1, 1]; if (this.dura) R.densidad(1); } /* el mismo mapa se puede jugar suelto después sin volver a montarse */ this.armas.dispose(); this.chat.dispose(); this.puertas.dispose(); this.salidas.dispose(); g.audio.lento(0); this.piezas.dispose(); if (g['hunter']) g['hunter']!.mando = null; this.m.fuera(); if (g.pipe) g.pipe.uExposure.value = g.look.exposure; g.ui.enHuida = false; g.ui.ensayo = ''; if (g.huida === this) g.huida = null; g.cp = null; if (g.store.trofeos.tengo.length) g['montado'] = g['listo'] = -1; /* las armas de los mapas sueltos se sueltan al entrar aquí: hay que volver a montarlas */ }

  // --- imagen
  /** ¿Manda la cámara del taller? */
  get escaparate() { return this.fase !== 'mapa' && this.listo; }
  camara(cam: THREE.PerspectiveCamera, { p, F, R, U }: Marco, dt: number) {
    this.g.ship.uFill.value.multiplyScalar(0.35); // el relleno está pensado para verla por detrás y en sombra: aquí le quita el volumen
    this.vista += dt; const z = this.mira ? this.piezas.sitio(this.mira) : null; if (z && this.fase === 'taller') { const q = Math.atan2(z.x + 0.001, -z.z) + (Math.abs(z.x) < 0.3 ? 0.75 : 0.25) - 0.7 + Math.sin(this.vista * 0.5) * 0.18, e = Math.atan2(Math.sin(q - this.giro), Math.cos(q - this.giro)); this.giro += e * (1 - Math.exp(-2.4 * dt)); if (this.suelda > 0) { this.suelda -= dt; const w = this.g.ship.rig.localToWorld(z.clone()), P = this.g.parts!; if (Math.random() < 0.75) { P.emit({ p: w, n: 26, v: U.clone().multiplyScalar(2.4), vel: 4.6, spread: 0.12, color: new THREE.Color(11, 6, 2), size: 0.03, life: 0.7, grav: 9, drag: 0.6, stretch: 0.03 }); this.g['bx'].glow(w, 0x9fd0ff, 6 + 10 * Math.random()); /* a metro y medio de la chapa: con más, media nave en blanco */ } } } else this.giro += dt * 0.24; const k = suave(clamp(this.vista / 1.6, 0, 1)), a = this.giro + 0.7, r = 8.6 + (1 - k) * 9, h = 2.5 + Math.sin(this.giro * 0.7) * 0.7 + (1 - k) * 5;
    cam.position.copy(p).addScaledVector(F, Math.cos(a) * r).addScaledVector(R, Math.sin(a) * r).addScaledVector(U, h); cam.up.copy(U); const tan = Math.tan((46 * Math.PI) / 360), baja = this.fase === 'taller' ? 0.42 : 0, lado = this.fase === 'fin' ? 0.42 : 0, der = v3().subVectors(p, cam.position).normalize().cross(U).normalize();
    cam.lookAt(p.clone().addScaledVector(U, 0.7 - baja * tan * r).addScaledVector(der, -lado * tan * r * cam.aspect)); if (Math.abs(cam.fov - 46) > 0.01) { cam.fov = 46; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
  }
  private llega = (vale: number) => { if (this.enPista) this.cobra(vale); else this.barra[0] += vale; }; private ch = { p: this.w, n: 34, v: v3(), vel: 6, spread: 0.15, color: new THREE.Color(11, 6, 2), size: 0.035, life: 0.5, grav: 9, drag: 0.6, stretch: 0.03 };
  /** Una vez por fotograma, con todo ya colocado. */
  update(dt: number, c: Marco) { if (!this.montado) return; const g = this.g; this.marco = c; this.chat.update(dt, c, g.mode === 'run' ? g.st.v : 0, g.camera.position, g.parts ?? undefined, this.llega);
    if (this.chispa > 0 && this.soldando) { this.chispa -= dt; if (Math.random() < 0.7) { const z = this.piezas.sitio(this.soldando); if (z) { g.ship.rig.localToWorld(this.w.copy(z)); this.ch.v.copy(c.F).multiplyScalar(g.st.v * 0.96).addScaledVector(c.U, 3); g.parts!.emit(this.ch); } } }
    this.m.chatarra(this.barra[0] / this.barra[1], candidata(this.equipo, this.orden, this.puertas.ofrece())); this.puertas.update(g.st.s, 1.5 / Math.max(0.2, g.pipe.uExposure.value)); this.salidas.update(dt, g.st.s, 1.5 / Math.max(0.2, g.pipe.uExposure.value), this.fase !== 'mapa' || (g.mode === 'done' && (g.llegada?.['t'] ?? 0) > 0.3)); this.armas.update(dt, c, this.g.st, this.enPista && this.g.mode === 'run', this.g.camera.position); this.piezas.gira(dt, this.armas.giro, this.armas.fusion.carga); if (this.fase === 'mapa') this.m.pinta(this.g['hunter']?.on ? this.d : null, nivel(this.equipo, 'warp') ? this.carga : 0, this.tecla, this.g.ui.mirror()); }
}
