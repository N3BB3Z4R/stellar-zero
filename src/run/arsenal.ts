// El arsenal: las armas de los caudillos vencidos, atornilladas a la nave y disparando solas en los mapas sueltos. Son las de La Huida (armas.ts, piezas.ts) en sus dos primeros tamaños: el primer caudillo de cada arma la monta y el segundo la hace crecer.
// Solo hiere a los enemigos, que no influyen en el tiempo: ni toca el estado de la carrera ni para lo que se pinta en el suelo. En Three Lives se corre sin nada.
import type * as THREE from 'three/webgpu';
import type { Game } from '../game.ts';
import type { SimEvent, State } from '../sim/types.ts';
import { L } from '../ui/i18n.ts';
import { Armas } from './armas.ts';
import { cifra, efecto, type Equipo, nivel } from './mods.ts';
import { Piezas, preparaPiezas } from './piezas.ts';
import { ARMA, arsenalDe } from './trofeos.ts';
type P3 = THREE.Vector3; type Marco = { p: P3; F: P3; R: P3; U: P3 };
/** Lo que notan los enemigos con nombre propio: caen antes, pero no se evaporan. */
const REY = 0.2;
/** Metros a los que se da por hecho que viene la Cosechadora cuando no está: las minas se siembran igual. */
const DETRAS = 70;

export class Arsenal {
  private g: Game; private armas: Armas | null = null; private piezas: Piezas | null = null; private e: Equipo = {}; /** Con las armas puestas: falso al cargar, en el menú y en Three Lives. */ private en = false;
  constructor(g: Game) { this.g = g; }
  /** Hace falta si ya se tiene alguna o si en este mapa se puede ganar. */
  private toca() { const g = this.g; return !g.huida && (g.store.trofeos.tengo.length > 0 || !!g.lv.duelo); }
  /** Al cargar un mapa, antes de montar la nave: baja las piezas (una vez). */
  async prepara(suelo: THREE.Object3D) { this.en = false; if (this.toca()) await preparaPiezas(this.g.ship, this.g.mats, this.g.look, suelo); }
  /** El nivel ya tiene enemigos: se cuelga todo antes de compilar los sombreadores. */
  monta() {
    if (!this.toca()) return; const g = this.g, A = (this.armas ??= new Armas()), P = (this.piezas ??= new Piezas()); g.scene.add(A.g); A.rey = REY; P.mapa = true; P.monta(g.ship.rig, g.ship.model); this.pon(arsenalDe(g.store.trofeos));
    A.entra({ raiders: g['raiders']!, blasts: g.blasts, bx: g['bx'], lv: g.lv, cu: g.cu, suena: (t, pan, dist) => g.audio.event({ t, pan, dist } as any), tiembla: (k) => { g.shake += k * 0.6; }, nota: () => {}, usa: () => {}, maquina: () => { const H = g['hunter']; return H?.on ? H.d : DETRAS; }, empuja: (_m, p) => { g.audio.event({ t: 'boom', pan: 0, dist: 20 + p.distanceTo(g.ship.root.position) * 0.4 } as any); } });
  }
  private pon(e: Equipo) { this.e = e; this.armas?.equipa(e); this.piezas?.pon(e); }
  /** La Huida trae las suyas: estas se sueltan, y el mapa siguiente las vuelve a montar. */
  fuera() { this.armas?.dispose(); this.piezas?.dispose(); this.armas = this.piezas = null; this.en = false; this.e = {}; }
  /** Salida o reaparición. */
  sale() { if (!this.armas) return; this.en = this.g.modo !== 2; this.armas.limpia(); this.pon(this.en ? arsenalDe(this.g.store.trofeos) : {}); this.g.ship.trofeo.pon(this.en ? this.g.store.trofeos.lleva : null); }
  /** Llega a la nave el arma de ese caudillo, ya apuntada: se suelda en marcha. Devuelve cómo se cuenta, o vacío si ya se tenía. */
  gana(n: number): string {
    const id = ARMA[n]!, e = arsenalDe(this.g.store.trofeos), k = nivel(e, id); if (!this.armas || !this.en || k <= nivel(this.e, id)) return ''; this.pon(e); this.piezas!.suelda(id); return L.arsenal[k > 1 ? 'crece' : 'monta'](L.run.mods[id][0]);
  }
  /** Lo que dice la simulación: rebote perfecto y caída larga, onda; roce, salva. Sin esa arma, nada. */
  evento(e: SimEvent, c: Marco) {
    const A = this.armas, E = this.e; if (!A || !this.en) return; const n = efecto(E, 'onda');
    if (e.t === 'jump' && e.q > 0.85 && n) A.onda(c, cifra(E, 'onda'), 9 + n * 6); else if (e.t === 'land' && e.v >= 23 && n) A.onda(c, 12 + n * 5, 16 + n * 6, true); else if (e.t === 'near' && nivel(E, 'enjambre')) A.roce();
  }
  /** Una vez por fotograma, con todo ya colocado. */
  update(dt: number, c: Marco, st: State, vivo: boolean) { const A = this.armas; if (!A || this.g.huida) return; A.g.visible = this.g.mode !== 'menu'; if (!A.g.visible) return; A.update(dt, c, st, this.en && vivo, this.g.camera.position); this.piezas!.gira(dt, A.giro, 0); }
}
