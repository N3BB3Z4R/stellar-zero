// La Huida: siete mapas seguidos (o los 21) con vidas, taller entre mapas y la Cosechadora de verdad detrás.
// Todo cuelga de aquí: el juego solo llama a estos métodos si hay partida. No lee ni escribe tiempos, medallas ni fantasmas de los mapas.
import * as THREE from 'three/webgpu';
import type { Game } from '../game.ts';
import { LEVELS } from '../levels/index.ts';
import { mulberry } from '../render/geo.ts';
import { T } from '../sim/tuning.ts';
import type { Input, SimEvent, State } from '../sim/types.ts';
import { L, levelName } from '../ui/i18n.ts';
import { saveStore } from '../ui/store.ts';
import { keyName } from '../ui/ui.ts';
import { tope } from './fisica.ts';
import { CABEN, CARGA, type Equipo, MODS, type ModId, VIDAS, abiertas, acoso, cifra, dureza, kitDe, maximo, nivel, oferta, puntosDe, ruta, tiradas } from './mods.ts';
import { Marcador, type Paso, fin, portada, taller } from './pantallas.ts';
import { Armas } from './armas.ts';
import { Piezas } from './piezas.ts';

export interface Opciones { /** la ruta de los 21 mapas */ larga?: boolean; semilla?: number; equipo?: Equipo; /** pruebas: puntos de medalla, en vez de los que haya */ puntos?: number; /** pruebas: metros a los que se da cada mapa por acabado, y tramo por el que se empieza */ hasta?: number; tramo?: number }
type P3 = THREE.Vector3; type Marco = { p: P3; F: P3; R: P3; U: P3 };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, suave = (k: number) => k * k * (3 - 2 * k);
/** Metros que hay entre el morro de la máquina (los colmillos) y su centro: con la distancia a 0 ya te está tocando. */
const MORRO = 13, LEJOS = 130;

export class Huida {
  fase: 'mapa' | 'taller' | 'fin' = 'mapa'; larga: boolean; ruta: number[]; tramo = 0; vidas: number = VIDAS; equipo: Equipo; /** Veces que aún se pueden pedir otras tres cartas. */ tiradas: number; /** Carga del warp, de 0 a 1. */ carga = 0; /** Metros a la Cosechadora. */ d = 80;
  derribos = 0; tiempo = 0; mordiscos = 0; /** La máquina se cansa: cada mordisco le quita algo de velocidad hasta el mapa siguiente, y da unos segundos de respiro. */ private cansada = 0; private aliento = 0; private aviso = false; /** El warp no se recarga con lo que derriba al salir. */ private frio = 0; private cables = 0; private arietes = 0; private rotos: readonly number[] = []; private g: Game; private o: Opciones; private r: () => number; private s0 = 0; private cartas: ModId[] = []; /** Las piezas que han abierto las medallas al salir. */ private hay: ModId[]; private m: Marcador; private listo = false; private giro = 0; private vista = 0; private mira: ModId | null = null;  private hechos = 0; private armas = new Armas(); private piezas = new Piezas(); private suelda = 0; /** ¿Ha dado una vida el último mapa? Con el tope lleno, no. */ private sumada = false; /** Falso mientras se carga: el calentamiento también simula, y nada de eso cuenta. */ private enPista = false; private montado = false; /** Veces seguidas que un mapa no ha cargado. */ private fallos = 0;
  constructor(g: Game, o: Opciones = {}) { this.g = g; this.o = o; const z = o.semilla ?? Math.floor(Math.random() * 1e9); this.r = mulberry(z); this.larga = !!o.larga; this.tiradas = tiradas(this.larga); this.ruta = ruta(this.r, this.larga); this.equipo = { ...o.equipo }; this.hay = abiertas(o.puntos ?? puntosDe(g.store.best)); this.tramo = o.tramo ?? 0; this.m = new Marcador(g.ui); g.ui.enHuida = true; }
  static portada(g: Game) { portada(g.ui, puntosDe(g.store.best), (larga) => void g.huir({ larga }), () => g.ui.showTitle()); }

  // --- partida
  async mapa() { this.fase = 'mapa'; this.enPista = this.listo = false; this.mira = null; this.cables = cifra(this.equipo, 'cable'); this.arietes = cifra(this.equipo, 'ariete'); this.rotos = []; this.d = 85; this.cansada = 0; this.g.mode = 'menu'; await this.g.play(this.ruta[this.tramo]!); }
  /** El mapa no se ha podido montar (casi siempre, la red). Dos intentos más y, si no, se acaba con lo hecho; sin nada hecho, al menú. */
  falla() { const g = this.g; if (this.fallos++ < 2) { setTimeout(() => { if (g.huida === this) void this.mapa(); }, 1500); return; } if (this.hechos) { this.acaba('deja'); return; } this.cierra(); g.quit(); }
  /** El nivel ya tiene enemigos y máquina: las armas se cuelgan de la escena antes de compilar los sombreadores. */
  monta() {
    this.montado = true; const g = this.g, H = g['hunter']!; g['raiders']!.dura = dureza(this.p, this.larga); if (nivel(this.equipo, 'cadena')) g['raiders']!.eco = [2, 2 * dureza(this.p, this.larga)]; H.mando = this.d + MORRO; g.scene.add(this.armas.g); this.armas.equipa(this.equipo); this.piezas.monta(g.ship.rig, g.ship.model); this.piezas.pon(this.equipo);
    this.armas.entra({ raiders: g['raiders']!, blasts: g.blasts, bx: g['bx'], lv: g.lv, cu: g.cu, suena: (t, pan, dist) => g.audio.event({ t, pan, dist } as any), tiembla: (k) => { g.shake += k; }, nota: (t, k) => this.m.nota(t, k), usa: (m) => this.m.usa(m), maquina: () => (H.on ? this.d + MORRO : null), empuja: (m, p) => { this.empuja(m); g.audio.event({ t: 'boom', pan: 0, dist: 20 + p.distanceTo(g.ship.root.position) * 0.4 } as any); g.shake += 0.35; } });
  }
  /** Aleja a la Cosechadora. */
  private empuja(m: number) { this.d = Math.min(LEJOS, this.d + m); this.m.nota(`+${m} ${L.run.m}`, 'maq'); }
  get total() { return this.ruta.length; }
  /** Lo que se lleva de ruta, de 0 en el primer mapa a 1 en el último: la presión y el aguante de los enemigos salen de aquí. */ get p() { return this.total > 1 ? this.tramo / (this.total - 1) : 0; }
  /** La ruta para las pantallas. `va` es lo recorrido del mapa en el que se está. */
  private pasos(va: number): Paso[] { return this.ruta.map((i, k) => ({ mundo: Math.floor(i / 3), i, k: k < this.tramo ? 1 : k === this.tramo ? va : 0 })); }
  get rotulo() { return `${L.run.title} · ${L.run.tramo(this.tramo + 1, this.total)}`; }
  private get tecla() { return keyName(this.g.store.settings.keys.warp[0]!); }
  /** Al salir de la línea o de un control: monta las mejoras en el estado. */
  sale(st: State, control: boolean) { this.enPista = true; this.fallos = 0; this.armas.limpia(); this.armas.equipa(this.equipo); st.kit = kitDe(this.equipo); st.viaje = null; st.aire = st.kit.saltos; st.regen = 0; st.cables = this.cables; st.arietes = this.arietes; st.rotos = this.rotos; st.shield = control ? Math.max(1, Math.min(tope(st), st.shield)) : tope(st); this.s0 = st.s; this.d = Math.max(this.d, 78); this.m.equipo(this.equipo, this.vidas); this.m.quedan('cable', this.cables); this.m.quedan('ariete', this.arietes); }
  mando(i: Input) { const K = this.g.store.settings.keys.warp; if (K.some((c) => this.g.keys.has(c))) i.warp = true; i.warp = !!i.warp && this.carga >= 1 && nivel(this.equipo, 'warp') > 0; }
  /** Cada fotograma de carrera, después de los pasos de la simulación. */
  paso(dt: number) {
    if (!this.enPista) return; const st = this.g.st, H = this.g['hunter'], tunel = this.g.tunnel > 0.05; this.tiempo += dt; const ds = st.s - this.s0; this.s0 = st.s; if (this.o.hasta && st.s > this.o.hasta && !st.dead && !st.done) { st.done = true; this.g.buf.push({ t: 'finish' }); } if (!H) return;
    // distancia de verdad: lo que avanzas menos lo que corre ella. Cada enemigo vivo la anima; en túneles y bucles se atasca. Los últimos metros los come despacio: se la oye encima y da tiempo a pisar a fondo
    if (H.on && !st.dead && !st.done && !st.viaje) { const vivos = Math.min(5, this.g['raiders']?.blancos(st.s, -50, 70).length ?? 0), v = acoso(this.p, st.s / this.g.lv.length, this.larga) - this.cansada + vivos * 2.5 + (H.embiste ? 8 : 0) - (tunel ? 16 : 0), come = Math.min(v * dt - ds, (4 + Math.max(0, this.d - 18) * 0.35) * dt, this.aliento > 0 ? 0 : 9); this.aliento -= dt; this.d = Math.min(LEJOS, this.d - come); if (this.d <= 0) this.muerde(st); } else if (st.viaje) this.d = Math.min(LEJOS, this.d + ds); else if (!H.on) this.d = Math.max(this.d, Math.min(70, this.d + 14 * dt)); // en bucles y barriles da un rodeo: no puede reaparecer mordiendo
    H.mando = this.d + MORRO; if (this.d > 40) this.aviso = false; else if (this.d < 22 && !this.aviso && H.on) { this.aviso = true; this.g.audio.event({ t: 'bocina', pan: 0, dist: 3 } as any); } if (this.d < 16 && !st.dead) this.g.pipe.uDamage.value = Math.max(this.g.pipe.uDamage.value, (1 - this.d / 16) * (0.2 + 0.14 * Math.sin(this.tiempo * 15)));
  }
  /** Te alcanza: un escudo menos y te escupe hacia delante; sin escudo, una vida. */
  private muerde(st: State) {
    const g = this.g; this.d = 70; this.mordiscos++; this.cansada += 1.6; this.aliento = 4; g.shake += 1.4; g.pipe.uDamage.value = 1; g.pipe.uFlash.value.set(1, 0.35, 0.12, 0.3); g.audio.event({ t: 'ram', pan: 0, dist: 0 } as any); g.audio.event({ t: 'bocina', pan: 0, dist: 0 } as any); g.fovK += 1.2; const p = g.ship.root.position;
    g.parts!.emit({ p, n: 900, v: v3(), vel: 26, spread: 1.6, color: new THREE.Color(10, 4, 1), size: 0.07, life: 0.9, grav: 18, drag: 0.6, stretch: 0.035 }); if (st.shield <= 0) { st.dead = 1; g.buf.push({ t: 'crash' }); return; }
    st.shield--; st.regen = 0; st.grazeCd = 1.4; if (st.mode === 0) st.v = Math.max(st.v, 90); this.armas.destello(); g.ui.toast(L.run.mordida(st.shield), 'warn');
  }
  derribo() { if (!this.enPista) return; this.derribos++; const n = nivel(this.equipo, 'warp'); if (n && this.carga < 1 && this.tiempo > this.frio) { this.carga = Math.min(1, this.carga + 1 / CARGA[n as 1 | 2 | 3]); if (this.carga >= 1) { this.m.nota(L.run.warpListo(this.tecla)); this.g.audio.event({ t: 'cell' }); } } }
  /** Lo que dice la simulación. Tu forma de volar es el gatillo: aquí es donde dispara. */
  evento(e: SimEvent, c: Marco) {
    if (!this.enPista) return; const g = this.g, st = g.st, A = this.armas;
    if (e.t === 'jump' && e.q > 0.85) { A.onda(c, cifra(this.equipo, 'onda'), 9 + nivel(this.equipo, 'onda') * 6); this.m.usa('onda'); this.m.nota(L.run.onda); }
    else if (e.t === 'land' && e.v >= 23) { A.onda(c, 12 + nivel(this.equipo, 'onda') * 5, 16 + nivel(this.equipo, 'onda') * 6, true); g.debris.burst(c.p, c.F.clone().multiplyScalar(st.v * 0.9).addScaledVector(c.U, 8), 14, 11, 0.6, 2.4, true); this.empuja(6); this.m.nota(L.run.golpe); }
    else if (e.t === 'near') A.roce(); else if (e.t === 'turbo') this.m.usa('furia');
    else if (e.t === 'graze' || e.t === 'ember') { if (nivel(this.equipo, 'burbuja')) A.destello(); }
    else if (e.t === 'llega') { if (e.k === 'warp') { A.portal(c, true); g.shake += 0.5; g.pipe.uFlash.value.set(0.6, 0.85, 1, 0.22); g.audio.event({ t: 'boom', pan: 0, dist: 20 } as any); } }
    if (e.t === 'warp') { A.portal(c, false); this.carga = 0; this.frio = this.tiempo + 5; this.m.usa('warp'); g.audio.event({ t: 'boost' }); g.fovK += 2.4; g.shake += 0.4; }
    else if (e.t === 'ariete') this.revienta(e.id, c);
    else if (e.t === 'cable') { this.cables = st.cables ?? 0; this.m.usa('cable'); this.m.quedan('cable', this.cables); this.m.nota(L.run.cable, 'casco'); g.audio.event({ t: 'boost' }); g.shake += 0.5; }
    else if (e.t === 'burbuja') { this.m.usa('burbuja'); this.m.nota(L.run.burbuja, 'casco'); A.destello(); g.audio.event({ t: 'cell' }); }
    else if (e.t === 'aire') { this.m.usa('salto'); g.audio.event({ t: 'jump', q: 0.7, chain: st.chain } as any); }
  }
  /** Un muro menos: cascotes, polvo y golpe. Si eran varias piezas pegadas, llega una vez por cada una y el estruendo suena solo con la primera. */
  private revienta(id: number, c: Marco) {
    const g = this.g, st = g.st, primera = this.arietes !== st.arietes; this.arietes = st.arietes ?? 0; this.rotos = st.rotos ?? []; g.track!.rompe(id); const F = c.F.clone().multiplyScalar(st.v), p = c.p.clone().addScaledVector(c.F, 3).addScaledVector(c.U, 1.4);
    g.debris.burst(p, F.clone().multiplyScalar(0.9).addScaledVector(c.U, 7), 18, 15, 0.9, 2.6, true); if (!primera) return; g.debris.burst(p, F.clone().multiplyScalar(1.15).addScaledVector(c.U, 10), 16, 11, 0.45, 2.2, true);
    g.parts!.emit({ p, n: 260, v: F.clone().multiplyScalar(0.55).addScaledVector(c.U, 3), vel: 9, spread: 2.2, color: new THREE.Color(0.62, 0.56, 0.5), alpha: 0.42, size: 1.1, life: 1.1, drag: 1.6 }); g.parts!.emit({ p, n: 500, v: F.clone().multiplyScalar(0.9).addScaledVector(c.U, 4), vel: 20, spread: 1.4, color: new THREE.Color(11, 6, 2.4), size: 0.06, life: 0.7, grav: 20, drag: 0.6, stretch: 0.035 });
    g['bx'].shock(p, 1.5); g.shake += 0.9; g.fovK += 0.9; g.pipe.uFlash.value.set(1, 0.92, 0.75, 0.22); g.audio.event({ t: 'ram', pan: 0, dist: 0 } as any); g.audio.event({ t: 'boom', pan: 0, dist: 12 } as any); this.m.usa('ariete'); this.m.quedan('ariete', this.arietes); this.m.nota(L.run.ariete(this.arietes), 'casco');
  }
  /** Se acabó una vida. Devuelve true si quedan más. */
  muere() { if (!this.enPista) return; this.vidas--; this.d = Math.max(this.d, 78); this.aliento = 3; this.m.equipo(this.equipo, this.vidas); if (this.vidas > 0) this.g.ui.toast(L.run.vidas(this.vidas), 'warn'); }
  /** El juego pregunta qué hacer cuando termina la caída o el choque. */
  sigue() { if (!this.enPista) return; if (this.vidas > 0) this.g.start(); else this.acaba('pierde'); }

  // --- meta, taller y final
  meta() {
    if (!this.enPista) return; this.enPista = false; const g = this.g; g.mode = 'done'; g.deadT = 0; this.hechos++; this.sumada = this.vidas < CABEN && this.tramo + 1 < this.total; if (this.sumada) { this.vidas++; g.ui.toast(L.run.vida, 'good'); } this.m.equipo(this.equipo, this.vidas); g.audio.event({ t: 'finish' });
    g.llegada!.cierra(() => { if (g.huida !== this || g.mode !== 'done') return; if (this.tramo + 1 >= this.total) this.acaba('gana'); else this.abre(); });
  }
  /** Aparca la nave a la vista de la cámara. */
  private aparca() { const g = this.g, st = g.st; g.ui.hudVisible(false); g.mode = 'done'; st.dead = 0; st.s = 34; st.x = 0; st.vx = st.vy = 0; st.v = 0; st.mode = 0; st.viaje = null; st.turbo = false; st.tiltT = 0; st.fuel = T.tank; const b = g.lv.blocks.find((q) => q.role === 'floor' && q.s0 <= st.s && q.s1 > st.s && q.x0 <= 0 && q.x1 >= 0); st.y = b ? b.y0 : 0; Object.assign(g.prev, st); g['raiders']?.reset(st.s); g['hunter']?.reset(st.s); g.ship.root.visible = true; g.ship.rig.visible = true; g.ship.trail.reset(); g.camInit = true; this.listo = true; this.vista = 0; g.pipe.uExposure.value = g.look.exposure * 0.72; /* de cerca y al sol, el casco claro se quemaba */ g.pipe.uFade.value = 0; g.pipe.uDamage.value = 0; }
  private abre() { this.fase = 'taller'; this.aparca(); this.cartas = oferta(this.equipo, this.r, [], this.hay); this.pintaTaller(); }
  private pintaTaller(vuelta = false) {
    const sig = LEVELS[this.ruta[this.tramo + 1]!]!();
    taller(this.g.ui, { cartas: this.cartas, equipo: this.equipo, vidas: this.vidas, sumada: this.sumada, hechos: this.hechos, ruta: this.pasos(1), siguiente: `${levelName(sig.id, sig.name)}, ${L.worlds[sig.world]}`, tiradas: this.tiradas, tecla: this.tecla, mira: (id) => { if (id !== this.mira) this.suelda = 0.7; this.mira = id; this.piezas.pon(this.equipo, id); }, elige: (id) => this.elige(id), otra: () => { this.tiradas--; this.cartas = oferta(this.equipo, this.r, this.cartas, this.hay); this.pintaTaller(true); } }, vuelta);
  }
  private elige(id: ModId) {
    const g = this.g; this.equipo = { ...this.equipo, [id]: Math.min(maximo(id), nivel(this.equipo, id) + 1) }; if (id === 'repuesto') this.vidas += cifra(this.equipo, id); this.piezas.pon(this.equipo); this.suelda = 1; this.tramo++; g.audio.event({ t: 'ram', pan: 0, dist: 6 } as any); g.shake += 0.25;
    setTimeout(() => { if (g.huida === this) void this.mapa(); }, 780);
  }
  acaba(como: 'gana' | 'pierde' | 'deja') {
    const g = this.g, S = g.store, va = como === 'gana' ? 1 : this.enPista ? clamp(g.st.s / g.lv.length, 0, 1) : 0, cual = this.larga ? 'huidaLarga' : 'huida', antes = S[cual], mejoras = MODS.reduce((a, m) => a + nivel(this.equipo, m), 0), n = { mapas: this.hechos, derribos: this.derribos, tiempo: this.tiempo, mejoras, completa: como === 'gana', fecha: new Date().toISOString() };
    const mejor = !antes || (n.completa !== antes.completa ? n.completa : n.completa ? n.tiempo < antes.tiempo : n.mapas !== antes.mapas ? n.mapas > antes.mapas : n.derribos > antes.derribos); if (mejor && (n.mapas || n.derribos)) { S[cual] = n; saveStore(S); } const pasos = this.pasos(va), aqui = LEVELS[this.ruta[this.tramo]!]!();
    this.fase = 'fin'; this.aparca(); g.audio.setPaused(false); const menu = () => { this.cierra(); g.mode = 'menu'; g.audio.menuMusic(); g.ui.showTitle(); };
    fin(g.ui, { como, puntos: puntosDe(S.best), larga: this.larga, mapas: this.hechos, total: this.total, derribos: this.derribos, tiempo: this.tiempo, equipo: this.equipo, record: mejor && !!(n.mapas || n.derribos), antes, ruta: pasos, nombres: this.larga ? [] : this.ruta.map((i) => { const q = LEVELS[i]!(); return levelName(q.id, q.name); }), aqui: como === 'gana' ? '' : levelName(aqui.id, aqui.name), otra: () => { this.cierra(); void g.huir({ larga: this.larga }); }, menu });
  }
  /** Suelta todo lo que La Huida puso en el juego. */
  cierra() { const g = this.g; this.enPista = false; g.track?.recompone(); if (g.st) g.st.rotos = undefined; const R = g['raiders']; if (R) { R.dura = 1; R.eco = [1, 1]; } /* el mismo mapa se puede jugar suelto después sin volver a montarse */ this.armas.dispose(); this.piezas.dispose(); if (g['hunter']) g['hunter']!.mando = null; this.m.fuera(); if (g.pipe) g.pipe.uExposure.value = g.look.exposure; g.ui.enHuida = false; g.ui.ensayo = ''; if (g.huida === this) g.huida = null; g.cp = null; }

  // --- imagen
  /** ¿Manda la cámara del taller? */
  get escaparate() { return this.fase !== 'mapa' && this.listo; }
  camara(cam: THREE.PerspectiveCamera, { p, F, R, U }: Marco, dt: number) {
    this.g.ship.uFill.value.multiplyScalar(0.35); // el relleno está pensado para verla por detrás y en sombra: aquí le quita el volumen
    this.vista += dt; const z = this.mira ? this.piezas.sitio(this.mira) : null; if (z && this.fase === 'taller') { const q = Math.atan2(z.x + 0.001, -z.z) + (Math.abs(z.x) < 0.3 ? 0.75 : 0.25) - 0.7 + Math.sin(this.vista * 0.5) * 0.18, e = Math.atan2(Math.sin(q - this.giro), Math.cos(q - this.giro)); this.giro += e * (1 - Math.exp(-2.4 * dt)); if (this.suelda > 0) { this.suelda -= dt; const w = this.g.ship.rig.localToWorld(z.clone()), P = this.g.parts!; if (Math.random() < 0.75) { P.emit({ p: w, n: 26, v: U.clone().multiplyScalar(2.4), vel: 4.6, spread: 0.12, color: new THREE.Color(11, 6, 2), size: 0.03, life: 0.7, grav: 9, drag: 0.6, stretch: 0.03 }); this.g['bx'].glow(w, 0x9fd0ff, 6 + 10 * Math.random()); /* a metro y medio de la chapa: con más, media nave en blanco */ } } } else this.giro += dt * 0.24; const k = suave(clamp(this.vista / 1.6, 0, 1)), a = this.giro + 0.7, r = 8.6 + (1 - k) * 9, h = 2.5 + Math.sin(this.giro * 0.7) * 0.7 + (1 - k) * 5;
    cam.position.copy(p).addScaledVector(F, Math.cos(a) * r).addScaledVector(R, Math.sin(a) * r).addScaledVector(U, h); cam.up.copy(U); const tan = Math.tan((46 * Math.PI) / 360), baja = this.fase === 'taller' ? 0.42 : 0, lado = this.fase === 'fin' ? 0.42 : 0, der = v3().subVectors(p, cam.position).normalize().cross(U).normalize();
    cam.lookAt(p.clone().addScaledVector(U, 0.7 - baja * tan * r).addScaledVector(der, -lado * tan * r * cam.aspect)); if (Math.abs(cam.fov - 46) > 0.01) { cam.fov = 46; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
  }
  /** Una vez por fotograma, con todo ya colocado. */
  update(dt: number, c: Marco) { if (!this.montado) return; this.armas.update(dt, c, this.g.st, this.enPista && this.g.mode === 'run', this.g.camera.position); this.piezas.gira(dt, this.armas.giro); if (this.fase === 'mapa') this.m.pinta(this.g['hunter']?.on ? this.d : null, nivel(this.equipo, 'warp') ? this.carga : 0, this.tecla, this.g.ui.mirror()); }
}
