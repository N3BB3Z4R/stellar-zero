// La Huida: siete mapas seguidos con vidas, taller entre mapas y la Cosechadora de verdad detrás.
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
import { CARGA, type Equipo, MODS, type ModId, acoso, cifra, kitDe, maximo, nivel, oferta, ruta } from './mods.ts';
import { Marcador, fin, portada, taller } from './pantallas.ts';
import { Armas } from './armas.ts';
import { Piezas } from './piezas.ts';

export interface Opciones { semilla?: number; equipo?: Equipo; /** pruebas: metros a los que se da cada mapa por acabado, y tramo por el que se empieza */ hasta?: number; tramo?: number }
type P3 = THREE.Vector3; type Marco = { p: P3; F: P3; R: P3; U: P3 };
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, suave = (k: number) => k * k * (3 - 2 * k);
/** Metros que hay entre el morro de la máquina (los colmillos) y su centro: con la distancia a 0 ya te está tocando. */
const MORRO = 13, LEJOS = 130;

export class Huida {
  fase: 'mapa' | 'taller' | 'fin' = 'mapa'; ruta: number[]; tramo = 0; vidas = 3; equipo: Equipo; tirada = true; /** Carga del warp, de 0 a 1. */ carga = 0; /** Metros a la Cosechadora. */ d = 80;
  derribos = 0; tiempo = 0; mordiscos = 0; /** La máquina se cansa: cada mordisco le quita algo de velocidad hasta el mapa siguiente, y da unos segundos de respiro. */ private cansada = 0; private aliento = 0; private aviso = false; /** El warp no se recarga con lo que derriba al salir. */ private frio = 0; private cables = 0; private g: Game; private o: Opciones; private r: () => number; private s0 = 0; private cartas: ModId[] = []; private m: Marcador; private listo = false; private giro = 0; private vista = 0; private mira: ModId | null = null;  private hechos = 0; private armas = new Armas(); private piezas = new Piezas(); private suelda = 0; /** Falso mientras se carga: el calentamiento también simula, y nada de eso cuenta. */ private enPista = false; private montado = false; /** Veces seguidas que un mapa no ha cargado. */ private fallos = 0;
  constructor(g: Game, o: Opciones = {}) { this.g = g; this.o = o; const z = o.semilla ?? Math.floor(Math.random() * 1e9); this.r = mulberry(z); this.ruta = ruta(this.r); this.equipo = { ...o.equipo }; this.tramo = o.tramo ?? 0; this.m = new Marcador(g.ui); g.ui.enHuida = true; }
  static portada(g: Game) { portada(g.ui, g.ui.recordHuida(), () => void g.huir(), () => g.ui.showTitle()); }

  // --- partida
  async mapa() { this.fase = 'mapa'; this.enPista = this.listo = false; this.mira = null; this.cables = cifra(this.equipo, 'cable'); this.d = 85; this.cansada = 0; this.g.mode = 'menu'; await this.g.play(this.ruta[this.tramo]!); }
  /** El mapa no se ha podido montar (casi siempre, la red). Dos intentos más y, si no, se acaba con lo hecho; sin nada hecho, al menú. */
  falla() { const g = this.g; if (this.fallos++ < 2) { setTimeout(() => { if (g.huida === this) void this.mapa(); }, 1500); return; } if (this.hechos) { this.acaba('deja'); return; } this.cierra(); g.quit(); }
  /** El nivel ya tiene enemigos y máquina: las armas se cuelgan de la escena antes de compilar los sombreadores. */
  monta() {
    this.montado = true; const g = this.g, H = g['hunter']!; H.mando = this.d + MORRO; g.scene.add(this.armas.g); this.armas.equipa(this.equipo); this.piezas.monta(g.ship.rig, g.ship.model); this.piezas.pon(this.equipo);
    this.armas.entra({ raiders: g['raiders']!, blasts: g.blasts, bx: g['bx'], lv: g.lv, cu: g.cu, tramo: this.tramo, suena: (t, pan, dist) => g.audio.event({ t, pan, dist } as any), tiembla: (k) => { g.shake += k; }, nota: (t, k) => this.m.nota(t, k), usa: (m) => this.m.usa(m), maquina: () => (H.on ? this.d + MORRO : null), empuja: (m, p) => { this.empuja(m); g.audio.event({ t: 'boom', pan: 0, dist: 20 + p.distanceTo(g.ship.root.position) * 0.4 } as any); g.shake += 0.35; } });
  }
  /** Aleja a la Cosechadora. */
  private empuja(m: number) { this.d = Math.min(LEJOS, this.d + m); this.m.nota(`+${m} ${L.run.m}`, 'maq'); }
  get total() { return this.ruta.length; }
  get rotulo() { return `${L.run.title} · ${L.run.tramo(this.tramo + 1, this.total)}`; }
  private get tecla() { return keyName(this.g.store.settings.keys.warp[0]!); }
  /** Al salir de la línea o de un control: monta las mejoras en el estado. */
  sale(st: State, control: boolean) { this.enPista = true; this.fallos = 0; this.armas.limpia(); this.armas.equipa(this.equipo); st.kit = kitDe(this.equipo); st.viaje = null; st.aire = st.kit.saltos; st.regen = 0; st.cables = this.cables; st.shield = control ? Math.max(1, Math.min(tope(st), st.shield)) : tope(st); this.s0 = st.s; this.d = Math.max(this.d, 78); this.m.equipo(this.equipo, this.vidas); }
  mando(i: Input) { const K = this.g.store.settings.keys.warp; if (K.some((c) => this.g.keys.has(c))) i.warp = true; i.warp = !!i.warp && this.carga >= 1 && nivel(this.equipo, 'warp') > 0; }
  /** Cada fotograma de carrera, después de los pasos de la simulación. */
  paso(dt: number) {
    if (!this.enPista) return; const st = this.g.st, H = this.g['hunter'], tunel = this.g.tunnel > 0.05; this.tiempo += dt; const ds = st.s - this.s0; this.s0 = st.s; if (this.o.hasta && st.s > this.o.hasta && !st.dead && !st.done) { st.done = true; this.g.buf.push({ t: 'finish' }); } if (!H) return;
    // distancia de verdad: lo que avanzas menos lo que corre ella. Cada enemigo vivo la anima; en túneles y bucles se atasca. Los últimos metros los come despacio: se la oye encima y da tiempo a pisar a fondo
    if (H.on && !st.dead && !st.done && !st.viaje) { const vivos = Math.min(5, this.g['raiders']?.blancos(st.s, -50, 70).length ?? 0), v = acoso(this.tramo, st.s / this.g.lv.length) - this.cansada + vivos * 2.5 + (H.embiste ? 8 : 0) - (tunel ? 16 : 0), come = Math.min(v * dt - ds, (4 + Math.max(0, this.d - 18) * 0.35) * dt, this.aliento > 0 ? 0 : 9); this.aliento -= dt; this.d = Math.min(LEJOS, this.d - come); if (this.d <= 0) this.muerde(st); } else if (st.viaje) this.d = Math.min(LEJOS, this.d + ds); else if (!H.on) this.d = Math.max(this.d, Math.min(70, this.d + 14 * dt)); // en bucles y barriles da un rodeo: no puede reaparecer mordiendo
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
    else if (e.t === 'near') A.roce();
    else if (e.t === 'graze' || e.t === 'ember') { if (nivel(this.equipo, 'burbuja')) A.destello(); }
    else if (e.t === 'llega') { if (e.k === 'warp') { A.portal(c, true); g.shake += 0.5; g.pipe.uFlash.value.set(0.6, 0.85, 1, 0.22); g.audio.event({ t: 'boom', pan: 0, dist: 20 } as any); } }
    if (e.t === 'warp') { A.portal(c, false); this.carga = 0; this.frio = this.tiempo + 5; this.m.usa('warp'); g.audio.event({ t: 'boost' }); g.fovK += 2.4; g.shake += 0.4; }
    else if (e.t === 'cable') { this.cables = st.cables ?? 0; this.m.usa('cable'); this.m.nota(L.run.cable, 'casco'); g.audio.event({ t: 'boost' }); g.shake += 0.5; }
    else if (e.t === 'burbuja') { this.m.usa('burbuja'); this.m.nota(L.run.burbuja, 'casco'); A.destello(); g.audio.event({ t: 'cell' }); }
    else if (e.t === 'aire') { this.m.usa('salto'); g.audio.event({ t: 'jump', q: 0.7, chain: st.chain } as any); }
  }
  /** Se acabó una vida. Devuelve true si quedan más. */
  muere() { if (!this.enPista) return; this.vidas--; this.d = Math.max(this.d, 78); this.aliento = 3; this.m.equipo(this.equipo, this.vidas); if (this.vidas > 0) this.g.ui.toast(L.run.vidas(this.vidas), 'warn'); }
  /** El juego pregunta qué hacer cuando termina la caída o el choque. */
  sigue() { if (!this.enPista) return; if (this.vidas > 0) this.g.start(); else this.acaba('pierde'); }

  // --- meta, taller y final
  meta() {
    if (!this.enPista) return; this.enPista = false; const g = this.g; g.mode = 'done'; g.deadT = 0; this.hechos++; this.vidas++; this.m.equipo(this.equipo, this.vidas); g.audio.event({ t: 'finish' }); g.ui.toast(L.run.vida, 'good');
    g.llegada!.cierra(() => { if (g.huida !== this || g.mode !== 'done') return; if (this.tramo + 1 >= this.total) this.acaba('gana'); else this.abre(); });
  }
  /** Aparca la nave a la vista de la cámara. */
  private aparca() { const g = this.g, st = g.st; g.ui.hudVisible(false); g.mode = 'done'; st.dead = 0; st.s = 34; st.x = 0; st.vx = st.vy = 0; st.v = 0; st.mode = 0; st.viaje = null; st.turbo = false; st.tiltT = 0; st.fuel = T.tank; const b = g.lv.blocks.find((q) => q.role === 'floor' && q.s0 <= st.s && q.s1 > st.s && q.x0 <= 0 && q.x1 >= 0); st.y = b ? b.y0 : 0; Object.assign(g.prev, st); g['raiders']?.reset(st.s); g['hunter']?.reset(st.s); g.ship.root.visible = true; g.ship.rig.visible = true; g.ship.trail.reset(); g.camInit = true; this.listo = true; this.vista = 0; g.pipe.uExposure.value = g.look.exposure * 0.72; /* de cerca y al sol, el casco claro se quemaba */ g.pipe.uFade.value = 0; g.pipe.uDamage.value = 0; }
  private abre() { this.fase = 'taller'; this.aparca(); this.cartas = oferta(this.equipo, this.r); this.pintaTaller(); }
  private pintaTaller(vuelta = false) {
    const sig = LEVELS[this.ruta[this.tramo + 1]!]!();
    taller(this.g.ui, { cartas: this.cartas, equipo: this.equipo, vidas: this.vidas, hechos: this.hechos, total: this.total, siguiente: `${levelName(sig.id, sig.name)}, ${L.worlds[sig.world]}`, tirada: this.tirada, tecla: this.tecla, mira: (id) => { if (id !== this.mira) this.suelda = 0.7; this.mira = id; this.piezas.pon(this.equipo, id); }, elige: (id) => this.elige(id), otra: () => { this.tirada = false; this.cartas = oferta(this.equipo, this.r, this.cartas); this.pintaTaller(true); } }, vuelta);
  }
  private elige(id: ModId) {
    const g = this.g; this.equipo = { ...this.equipo, [id]: Math.min(maximo(id), nivel(this.equipo, id) + 1) }; this.piezas.pon(this.equipo); this.suelda = 1; this.tramo++; g.audio.event({ t: 'ram', pan: 0, dist: 6 } as any); g.shake += 0.25;
    setTimeout(() => { if (g.huida === this) void this.mapa(); }, 780);
  }
  acaba(como: 'gana' | 'pierde' | 'deja') {
    const g = this.g, S = g.store, antes = S.huida, mejoras = MODS.reduce((a, m) => a + nivel(this.equipo, m), 0), n = { mapas: this.hechos, derribos: this.derribos, tiempo: this.tiempo, mejoras, completa: como === 'gana', fecha: new Date().toISOString() };
    const mejor = !antes || (n.completa !== antes.completa ? n.completa : n.completa ? n.tiempo < antes.tiempo : n.mapas !== antes.mapas ? n.mapas > antes.mapas : n.derribos > antes.derribos); if (mejor && (n.mapas || n.derribos)) { S.huida = n; saveStore(S); }
    this.fase = 'fin'; this.aparca(); g.audio.setPaused(false); const menu = () => { this.cierra(); g.mode = 'menu'; g.audio.menuMusic(); g.ui.showTitle(); };
    fin(g.ui, { como, mapas: this.hechos, total: this.total, derribos: this.derribos, tiempo: this.tiempo, equipo: this.equipo, record: mejor && !!(n.mapas || n.derribos), antes, ruta: this.ruta.map((i, k) => { const q = LEVELS[i]!(); return { nombre: levelName(q.id, q.name), mundo: q.world, hecho: k < this.tramo || (k === this.tramo && como === 'gana') }; }), otra: () => { this.cierra(); void g.huir(); }, menu });
  }
  /** Suelta todo lo que La Huida puso en el juego. */
  cierra() { const g = this.g; this.enPista = false; this.armas.dispose(); this.piezas.dispose(); if (g['hunter']) g['hunter']!.mando = null; this.m.fuera(); if (g.pipe) g.pipe.uExposure.value = g.look.exposure; g.ui.enHuida = false; g.ui.ensayo = ''; if (g.huida === this) g.huida = null; g.cp = null; }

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
  update(dt: number, c: Marco) { if (!this.montado) return; this.armas.update(dt, c, this.g.st, this.enPista && this.g.mode === 'run', this.g.camera.position); if (this.fase === 'mapa') this.m.pinta(this.g['hunter']?.on ? this.d : null, nivel(this.equipo, 'warp') ? this.carga : 0, this.tecla, this.g.ui.mirror()); }
}
