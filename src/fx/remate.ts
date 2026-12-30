// Remate común de los grandes momentos: lo que hace que se sienta en el cuerpo lo que se te viene encima. Es la receta de la ola de Coronación, y todo va por metros de la nave.
// La sombra sale de detrás y te adelanta, el rumor crece, la música se ahoga y calla un instante; golpe; tiembla todo, el cristal se moja (o se escarcha, o se llena de polvo) y, al salir, la luz deslumbra.
//   q.remate({ at: 3200, dentro: 300, voz: 'nieve', cristal: 'escarcha' }); // en src/decorado/<id>.ts, al montar; uno por momento, y que no se pisen
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { shared } from '../render/shared.ts';
const { dot, sin, smoothstep, vec3 } = TSL as any;
type V = any;
export type Voz = 'agua' | 'tierra' | 'nieve' | 'fuego' | 'metal' | 'aire' | 'nada';
export interface Golpe {
  /** metro en que te alcanza */ at: number;
  /** metros antes en que empieza a anunciarse (320) */ aviso?: number;
  /** metros que te tiene dentro (260): después, la salida */ dentro?: number;
  /** metros de silencio justo antes del golpe (45); 0, ninguno */ calla?: number;
  /** metros de silencio justo antes de salir (0): para salidas que son otro golpe */ callaFin?: number;
  /** lo que se queda en el cristal, y cuánto (0,9) */ cristal?: 'agua' | 'escarcha' | 'ceniza'; cuanto?: number;
  /** cuánto sol quita la sombra que adelanta (0,85) */ sombra?: number;
  /** color de la luz por dentro, multiplica: [0,6, 0,9, 1] para agua honda, [1,3, 0,7, 0,45] para lava */ tinte?: [number, number, number];
  /** luz por dentro (0,78) y deslumbre al salir (0,6) */ dentroLuz?: number; luz?: number;
  /** temblor (1) */ sacude?: number;
  /** en qué parte de los metros de dentro se hace la foto de los resultados (0,45) */ foto?: number;
  /** de qué suena; «nada», en el vacío: solo el pulso en el casco */ voz?: Voz;
}
/** Lo que lee el juego en cada fotograma. */
export const rem = { agua: 0, escarcha: 0, ceniza: 0, expo: 1, flash: 0, tinte: new THREE.Vector3(1, 1, 1), /** rumor de 0 a 1 */ sube: 0, /** 1 en el silencio */ calla: 0, dentro: 0, voz: 'agua' as Voz, /** en este fotograma: golpe o salida, con su fuerza */ golpe: 0, sale: 0, tiembla: 0, empuja: 0, /** en este fotograma: lo mejor de verse, para la foto de los resultados */ foto: false };
/** Sombra que pasa: rumbo de la nave y su avance; cola, cabeza, borde y fuerza, en metros por delante de la nave. */
const uRumbo = shared(new THREE.Vector4(0, 0, -1, 0)), uSombra = shared(new THREE.Vector4(-1e4, -9e3, 20, 0));
/** 1 donde da el sol, menos donde pasa la sombra del gran momento. La usa la luz de todos los materiales (farshadow.ts); los que se alumbran solos pueden multiplicar por ella. */
export const pasa = (w: V): V => { const l: V = dot(w, vec3(uRumbo.z, 0, uRumbo.x.negate())), d: V = dot(w, uRumbo.xyz).sub(uRumbo.w).add(sin(l.mul(0.047)).mul(7)).add(sin(l.mul(0.0173).add(1.3)).mul(15)); return smoothstep(uSombra.x.sub(uSombra.z), uSombra.x.add(uSombra.z), d).mul(smoothstep(uSombra.y.sub(uSombra.z), uSombra.y.add(uSombra.z), d).oneMinus()).mul(uSombra.w).oneMinus(); };
const tramo = (P: [number, number][], x: number) => { if (x <= P[0]![0]) return P[0]![1]; for (let i = 1; i < P.length; i++) if (x <= P[i]![0]) { const [a, p] = P[i - 1]!, [b, q] = P[i]!; return p + ((q - p) * (x - a)) / Math.max(1e-6, b - a); } return P[P.length - 1]![1]; };
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** El momento en el metro `x`, contado desde el golpe. Solo cuentas, para poder probarlo sin gráfica. */
export function fase(g: Golpe, x: number) {
  const A = g.aviso ?? 320, D = g.dentro ?? 260, C = g.calla ?? 45, on = x > -A && x < D + 260, k = on ? 1 : 0, sube = on ? (x < 0 ? Math.pow(Math.max(0, (x + A) / A), 1.7) : x < D ? 1 - 0.3 * sm(0, D * 0.5, x) : 0.7 * (1 - sm(D, D + 200, x))) : 0, calla = C > 0 && x > -C && x < 0 || (g.callaFin && x > D - g.callaFin && x < D) ? 1 : 0, dentro = on ? sm(-6, 10, x) * (1 - sm(D - 10, D + 50, x)) : 0;
  return { on, sube: calla ? sube * 0.12 : sube, calla, dentro, ahogo: on ? (x < 0 ? sm(-A * 0.7, -C, x) : 1 - sm(0, 40, x)) : 0, cristal: on ? sm(-4, 14, x) * (1 - sm(D - 20, D + 190, x)) * (g.cuanto ?? 0.9) : 0, sale: k * sm(D - 20, D + 25, x) * (1 - sm(D + 40, D + 240, x)),
    cabeza: tramo([[-A, -170], [-Math.min(130, A * 0.45), 0], [0, 430], [D, 900]], x), cola: tramo([[0, -400], [D - 70, -150], [D, 0], [D + 170, 900]], x), penumbra: on ? sm(-Math.min(170, A * 0.6), -Math.min(60, A * 0.2), x) * (1 - sm(D - 30, D + 40, x)) : 0 };
}
let L: Golpe[] = [], antes = NaN;
export const remates = {
  /** Al cambiar de nivel. */ limpia() { L = []; antes = NaN; this.apaga(); },
  pon(g: Golpe) { L.push(g); L.sort((a, b) => a.at - b.at); },
  get lista(): readonly Golpe[] { return L; },
  apaga() { rem.agua = rem.escarcha = rem.ceniza = rem.flash = rem.sube = rem.calla = rem.dentro = rem.golpe = rem.sale = rem.tiembla = rem.empuja = 0; rem.foto = false; rem.expo = 1; rem.tinte.set(1, 1, 1); uSombra.value.w = 0; },
  /** `s`, metro de la nave; `p` y `f`, su sitio y su rumbo; `vivo`, si se está corriendo. */
  mueve(s: number, dt: number, p: THREE.Vector3, f: THREE.Vector3, vivo: boolean) {
    this.apaga(); const a = antes; antes = s; if (!vivo || !L.length) return; let g = L[0]!; for (const q of L) if (s > q.at - (q.aviso ?? 320)) g = q; const x = s - g.at, q = fase(g, x); if (!q.on) return;
    const h = Math.hypot(f.x, f.z) || 1; uRumbo.value.set(f.x / h, 0, f.z / h, (p.x * f.x + p.z * f.z) / h); uSombra.value.set(q.cola, q.cabeza, 22, g.sombra ?? 0.85);
    if (g.cristal) rem[g.cristal] = q.cristal; const den = g.dentroLuz ?? 0.78, T = g.tinte; rem.expo = (1 - (1 - den) * Math.max(q.dentro, q.penumbra * 0.55)) * (1 + (g.luz ?? 0.6) * 0.75 * q.sale); rem.flash = (g.luz ?? 0.6) * 0.3 * q.sale; if (T) rem.tinte.set(1 + (T[0] - 1) * q.dentro, 1 + (T[1] - 1) * q.dentro, 1 + (T[2] - 1) * q.dentro);
    rem.voz = g.voz ?? 'agua'; rem.sube = q.sube; rem.calla = q.calla; rem.dentro = q.dentro; const k = g.sacude ?? 1; rem.tiembla = q.calla ? 0 : (q.sube * q.sube * (x < 0 ? 0.55 : 0.35) + (x > 0 && x < 60 ? 1 - x / 60 : 0) * 1.6) * k * dt * 3.4;
    // el golpe y la salida, una vez, y solo si se llega corriendo: al reaparecer dentro no hay golpe
    if (s > a && s - a < 12) { const D = g.dentro ?? 260; if (a < g.at && s >= g.at) { rem.golpe = k; rem.empuja = 0.55 * k; rem.tiembla += 0.5 * k; } if (a < g.at + D && s >= g.at + D) { rem.sale = g.luz ?? 0.6; rem.empuja = 0.5; } const m = g.at + D * (g.foto ?? 0.45); rem.foto = a < m && s >= m; }
  },
};
