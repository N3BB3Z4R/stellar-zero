// Catálogo de mejoras de La Huida: qué hay, a qué ámbito de la nave pertenece, qué da cada nivel y qué cartas se ofrecen en el taller.
import type { Kit } from './fisica.ts';
import { esDia } from './dia.ts'; import { parada, VIAJE } from '../levels/viaje.ts';
import { CUENTA, FUSION, FUSIONES, type FusionId, cuadra, dentro, esFusion, funde, mitad, posible } from './fusion.ts';

export type ModId = 'enjambre' | 'lanza' | 'arco' | 'minas' | 'drones' | 'onda' | 'canon' | 'burbuja' | 'cable' | 'ariete' | 'repuesto' | 'warp' | 'salto' | 'turbina' | 'iman' | 'deposito' | 'quillas' | 'muelles' | 'furia' | 'cadena' | FusionId;
export type Tipo = 'arma' | 'casco' | 'motor' | 'alas' | 'rara' | 'fusion';
export type Equipo = Partial<Record<ModId, number>>;
/** Cifras por nivel (la 0 es no tenerla). Las leen los textos, las armas y la física: así el cartel nunca miente. */
export const CIFRAS = {
  enjambre: [0, 4, 6, 9], lanza: [0, 15, 24, 36], arco: [0, 2, 4, 6], minas: [0, 15, 22, 30], drones: [0, 1, 2, 3], onda: [10, 14, 20, 28], canon: [0, 8, 12, 17],
  burbuja: [0, 25, 18, 12], cable: [0, 1, 2, 3], ariete: [0, 1, 2, 3], repuesto: [0, 2, 2, 2],
  warp: [0, 80, 110, 140], salto: [0, 1, 2, 2], turbina: [0, 35, 55, 75], iman: [0, 5, 8, 12], deposito: [0, 25, 50, 80], quillas: [0, 35, 60, 85], muelles: [0, 25, 50, 80],
  furia: [2, 4], cadena: [1, 2],
  juicio: [0, 160], tormenta: [0, 45], cometa: [0, 75],
} as const satisfies Record<ModId, readonly number[]>;
/** Derribos que pide cada carga del warp. */
export const CARGA = [0, 8, 6, 4] as const;
export const TIPO: Record<ModId, Tipo> = { enjambre: 'arma', lanza: 'arma', arco: 'arma', minas: 'arma', drones: 'arma', onda: 'arma', canon: 'arma', furia: 'rara', cadena: 'rara', burbuja: 'casco', cable: 'casco', ariete: 'casco', repuesto: 'casco', warp: 'motor', turbina: 'motor', iman: 'motor', deposito: 'motor', salto: 'alas', quillas: 'alas', muelles: 'alas', juicio: 'fusion', tormenta: 'fusion', cometa: 'fusion' };
/** Los cuatro sitios de la nave donde se monta algo, en el orden en que se enseñan siempre. Las raras cuentan como armas y una fusión, como la primera de sus dos piezas. */
export const AMBITOS = ['arma', 'casco', 'motor', 'alas'] as const; export type Ambito = typeof AMBITOS[number];
export const ambito = (m: ModId): Ambito => { const t = TIPO[m]; return t === 'rara' ? 'arma' : t === 'fusion' ? ambito(FUSION[m as FusionId][0]) : t; };
const porAmbito = (l: ModId[]) => l.sort((a, b) => AMBITOS.indexOf(ambito(a)) - AMBITOS.indexOf(ambito(b)));
/** Las que se cogen sueltas; y todas, con las fusiones, para enseñar lo que se lleva. */
export const MODS = (Object.keys(TIPO) as ModId[]).filter((m) => !esFusion(m)), TODAS: readonly ModId[] = [...FUSIONES, ...MODS];
/** Puntos de medalla (bronce 1, plata 2, oro 3; 126 en los 42 mapas) con los que cada pieza empieza a salir en el taller. Las diez que no están aquí ni en `DE_CAUDILLO` salen desde el primer día. Abrir una da variedad, no ventaja: hay más donde elegir, no más que llevarse. */
export const ABRE: Partial<Record<ModId, number>> = { muelles: 1, ariete: 3, deposito: 10, furia: 15, quillas: 21, repuesto: 28, cadena: 36 };
/** Las tres armas que no salen hasta vencer a un caudillo que las lleve, en cualquier sitio: las de los mundos 1, 4 y 6 del menú. */
export const DE_CAUDILLO: readonly ModId[] = ['drones', 'arco', 'canon'];
export const puntosDe = (best: Record<string, { medal: number }>) => Object.values(best).reduce((a, r) => a + r.medal, 0); // solo las de Run: los sellos y las alas son honor
/** Las que pueden salir. `ganadas`: las de caudillo que ya se tienen (`barajaDe`, en trofeos.ts). */
export const abiertas = (puntos: number, ganadas: readonly ModId[]): ModId[] => MODS.filter((m) => (DE_CAUDILLO.includes(m) ? ganadas.includes(m) : (ABRE[m] ?? 0) <= puntos));
/** La próxima pieza que abren las medallas y los puntos que faltan, o null si ya están todas. */
export const proxima = (puntos: number) => { const m = MODS.filter((q) => (ABRE[q] ?? 0) > puntos).sort((a, b) => ABRE[a]! - ABRE[b]!)[0]; return m ? { id: m, faltan: ABRE[m]! - puntos } : null; };
/** Las que se abren al pasar de `a` a `b` puntos. */
export const nuevas = (a: number, b: number) => MODS.filter((m) => (ABRE[m] ?? 0) > a && ABRE[m]! <= b);
/** Lo que pesa cada pieza en cada tamaño: un punto acorta el vuelo un 0,8 %. Las alas, al revés. */
export const PESO: Partial<Record<ModId, readonly number[]>> = { enjambre: [0, 1, 2, 3], lanza: [0, 1, 2, 3], minas: [0, 1, 2, 3], onda: [0, 2, 3, 4], canon: [0, 1, 2, 3], ariete: [0, 2, 3, 4], turbina: [0, 1, 2, 3], salto: [0, -2, -3, -4], quillas: [0, 1, 2, 3], /* la mitad que sus dos piezas juntas */ juicio: [0, 3], tormenta: [0, 2], cometa: [0, 3.5] };
/** Lo que el arco gasta de más y lo que la burbuja quita de agarre, en tanto por ciento. */
export const GASTA = [0, 2, 4, 6] as const, RESBALA = [0, 3, 5, 7] as const, PUNTO = 0.8, PIERDE = 7, GANA = 4;
/** Las doce que crecen a la vista. */
export const GRANDES: readonly ModId[] = ['enjambre', 'lanza', 'arco', 'minas', 'drones', 'onda', 'canon', 'burbuja', 'ariete', 'turbina', 'salto', 'quillas'];
/** Tanto por ciento que cambia el vuelo con este equipo: de -7 a +4 (con -10 el robot caía seis veces más en algún mapa). */
export const vuelo = (e: Equipo) => { let p = 0; for (const m of TODAS) p += PESO[m]?.[nivel(e, m)] ?? 0; return Math.min(GANA, Math.max(-PIERDE, 0 - p * PUNTO)); };
/** La contrapartida de coger esa pieza a ese nivel, con lo que cambia de verdad: `v`, tanto por ciento de vuelo; `tope`, que pesa pero ya no acorta más. */
export function contra(e: Equipo, id: ModId, k: number, paso = 1): { que: 'vuelo' | 'tope' | 'gasta' | 'resbala' | 'alivia'; n: number } | null {
  if (esFusion(id)) return { que: 'alivia', n: Math.round((vuelo(funde(e, id)) - vuelo(e)) * 10) / 10 };
  if (id === 'arco') return { que: 'gasta', n: GASTA[k] ?? 0 }; if (id === 'burbuja') return { que: 'resbala', n: RESBALA[k] ?? 0 }; if (!PESO[id]) return null;
  const d = Math.round((vuelo({ ...e, [id]: k }) - vuelo({ ...e, [id]: k - paso })) * 10) / 10; return d ? { que: 'vuelo', n: d } : { que: 'tope', n: 0 };
}
/** Suma de tamaños de las grandes, y el armazón que le toca: remendada, reforzada, acorazada o bestia. */
export const tamano = (e: Equipo) => GRANDES.reduce((a, m) => a + nivel(e, m), 0) + FUSIONES.filter((f) => e[f]).length * CUENTA, ARMAZONES = [0, 4, 9, 15] as const;
export const armazon = (e: Equipo) => { const t = tamano(e); return t >= 15 ? 3 : t >= 9 ? 2 : t >= 4 ? 1 : 0; };
export const maximo = (id: ModId) => CIFRAS[id].length - 1;
export const nivel = (e: Equipo, id: ModId) => e[id] ?? 0;
/** Tamaño que hace efecto: dentro de una fusión, cada mitad sigue valiendo lo que al máximo. */
export const efecto = (e: Equipo, id: ModId) => nivel(e, id) || (dentro(e, id) ? maximo(id) : 0);
export const cifra = (e: Equipo, id: ModId) => CIFRAS[id][efecto(e, id)] ?? 0;

/** Por cuánto se multiplica la nota de un rebote para que el margen del perfecto (0,85) sea un `n` % más ancho. La nota es 4k(1-k), así que el margen de serie mide √0,15. */
const ancho = (n: number) => (n ? 0.85 / (1 - 0.15 * (1 + n / 100) ** 2) : 1);
/** Lo que el equipo cambia en la física. Las armas solo pesan. */
export function kitDe(e: Equipo): Kit {
  return { saltos: cifra(e, 'salto'), gasto: 1 - cifra(e, 'turbina') / 100, empuje: 1 + efecto(e, 'turbina') * 0.25, iman: cifra(e, 'iman'), dura: (1 + cifra(e, 'deposito') / 100) / (1 + GASTA[nivel(e, 'arco')]! / 100), vuelo: 1 + vuelo(e) / 100, agarre: 1 - RESBALA[nivel(e, 'burbuja')]! / 100, suelto: 1 - cifra(e, 'quillas') / 100, rebote: ancho(cifra(e, 'muelles')), escudo: nivel(e, 'burbuja') ? 1 : 0, regen: cifra(e, 'burbuja'), warp: cifra(e, 'warp'), ...(nivel(e, 'cometa') ? { cuna: true } : {}) };
}
/** Lo que sale más una pieza por llevarla ya, o por llevar la otra mitad de una fusión. */
const gusta = (e: Equipo, m: ModId) => (mitad(e, m) ? 2.6 : nivel(e, m) ? 1.7 : 1);
/** Las cartas del taller: si hay fusión posible, una es la suya, en el centro; las demás, normales. */
export function cartasDe(e: Equipo, r: () => number, fuera: readonly ModId[] = [], hay: readonly ModId[] = MODS, n = 3, paso = 1): ModId[] { const f = posible(e), l = oferta(e, r, fuera, hay, f ? n - 1 : n, paso); if (f) l.splice(1, 0, f); return l; }
/** Tres cartas, cada una de un ámbito mientras quede dónde elegir (con cuatro, una de cada) y siempre en el mismo orden: así se elige a qué parte de la nave se le echa mano. Siempre un arma hasta tener dos, lo que ya llevas sale algo más y las raras, de una en una y menos de la mitad. `fuera`: las que se acaban de rechazar. `paso`: tamaños que sube la elegida; mientras haya bastantes, solo salen las que tienen sitio para todos. `hay`: las que ya están abiertas. */
export function oferta(e: Equipo, r: () => number, fuera: readonly ModId[] = [], hay: readonly ModId[] = MODS, n = 3, paso = 1): ModId[] {
  const caben = hay.filter((m) => nivel(e, m) < maximo(m) && !dentro(e, m)), amplias = caben.filter((m) => maximo(m) - nivel(e, m) >= Math.min(paso, maximo(m))), libres = amplias.length >= n ? amplias : caben, saca = (de: ModId[]) => { const p = de.map((m) => gusta(e, m) * (TIPO[m] === 'rara' ? 0.8 : 1) * (fuera.includes(m) ? 0.12 : 1)); let z = r() * p.reduce((a, b) => a + b, 0); for (let i = 0; i < de.length; i++) { z -= p[i]!; if (z <= 0) return de[i]!; } return de[de.length - 1]!; };
  const armas = MODS.filter((m) => TIPO[m] === 'arma' && efecto(e, m)).length, out: ModId[] = [];
  for (let k = 0; k < n; k++) { let de = libres.filter((m) => !out.includes(m) && !(TIPO[m] === 'rara' && out.some((o) => TIPO[o] === 'rara'))); const q = k === 0 && armas < 2 ? de.filter((m) => TIPO[m] === 'arma') : de.filter((m) => !out.some((o) => ambito(o) === ambito(m))); if (q.length) de = q; if (de.length) out.push(saca(de)); }
  return porAmbito(out);
}
/** Vidas al salir y las que caben. Con el tope, en la ruta completa se sigue teniendo algo que perder en el mapa 15; sin él, quien no muera llegaría al último con 23. */
export const VIDAS = 3, CABEN = 5;
/** Veces que se pueden pedir otras tres cartas en una partida: una por cada siete mapas. */
export const tiradas = (mapas: number) => Math.min(9, Math.max(1, Math.round(mapas / 7)));
/** Lo que corre la Cosechadora, en m/s. `p` es lo que se lleva de ruta, de 0 a 1: las dos rutas empiezan y acaban igual. La completa sube antes y luego más despacio: en línea recta, a 60 m/s la máquina se quedaba lejos en los mapas 5 y 10. `avance` es lo que se lleva de mapa. */
export const acoso = (p: number, avance: number, larga = false) => 52 + (larga ? p ** 0.6 : p) * 11.4 + avance * 3;
/** Cuánto aguantan los enemigos: de 1 a 2,2 en la rápida y a 3,4 en la completa, donde se llega con el triple de mejoras. */
export const dureza = (p: number, larga = false) => 1 + p * (larga ? 2.4 : 1.2);

// --- chatarra y soldadura en marcha
/** Lo que vale la chatarra de cada enemigo. */
export const VALE: Record<string, number> = { urchin: 1, moto: 2, wasp: 2, hound: 2, buggy: 3, rueda: 3, vulture: 4, truck: 4, boss: 12 };
/** Primer precio de la barra y segundos que se buscan entre soldaduras: en los dos primeros minutos y después. */
export const PRECIO = 12, RITMO = [25, 40] as const;
/** Precio de la barra siguiente. Siempre sube; sube más cuanto antes se haya llenado la anterior, así ir muy armado no la convierte en una lluvia de mejoras. */
export const sube = (precio: number, tardo: number, t: number) => Math.ceil(precio * Math.min(1.9, Math.max(1.06, RITMO[t < 120 ? 0 : 1] / Math.max(1, tardo))));
/** La que se suelda: la de menos tamaño y, a igualdad, la última que se cogió (`orden`, de vieja a nueva). El casco de repuesto no: daría vidas sin elegirlo. `fuera`, las que se están ofreciendo en una puerta y quedarían ya al máximo. */
export function candidata(e: Equipo, orden: readonly ModId[], fuera: readonly ModId[] = []): ModId | null {
  let r: ModId | null = null, n = 99; for (let i = orden.length - 1; i >= 0; i--) { const m = orden[i]!, k = nivel(e, m); if (!k || m === 'repuesto' || k >= maximo(m) || (fuera.includes(m) && k + 1 >= maximo(m))) continue; if (k < n) { n = k; r = m; } } return r;
}
/** Lo que se ofrece en una puerta: dos, de ámbitos distintos; `armas`, las dos armas. Ninguna es de las que se gastan al cogerlas. */
export function pareja(e: Equipo, r: () => number, armas = false, hay: readonly ModId[] = MODS): ModId[] {
  const libres = hay.filter((m) => m !== 'repuesto' && nivel(e, m) < maximo(m) && !dentro(e, m) && (!armas || TIPO[m] === 'arma')), out: ModId[] = [];
  for (let k = 0; k < 2; k++) { let de = libres.filter((m) => !out.includes(m)); if (k && !armas) { const q = de.filter((m) => ambito(m) !== ambito(out[0]!)); if (q.length) de = q; } if (!de.length) break; const p = de.map((m) => gusta(e, m) * (TIPO[m] === 'rara' ? 0.45 : 1)); let z = r() * p.reduce((a, b) => a + b, 0), i = 0; while (i < de.length - 1 && (z -= p[i]!) > 0) i++; out.push(de[i]!); }
  return out;
}
/** La salida dura: cartas del taller siguiente, tamaños que sube la elegida y escudo de propina si solo le queda uno; y lo que cuesta el mapa siguiente: aguante de más, ataques y m/s de la Cosechadora. */
export const DURA = { cartas: 4, sube: 2, escudo: 25, aguante: 0.25, ataques: 4 / 3, acoso: 1 } as const;
/** Tamaños que sube una carta: la de repuesto no se dobla, que serían cuatro vidas de golpe. */
export const dobla = (e: Equipo, id: ModId, dura: boolean) => (dura && id !== 'repuesto' ? Math.min(DURA.sube, maximo(id) - nivel(e, id)) : 1);
/** Todo lo que hace falta para seguir otro día una partida, tal como estaba al entrar en el taller. */
export interface Partida { semilla: number; larga: boolean; /** números de los mapas; no la llevan las de cuando eran 21 */ ruta?: number[]; /** el mapa que se acaba de superar */ tramo: number; vidas: number; equipo: Equipo; orden: ModId[]; hay: ModId[]; cartas: ModId[]; tiradas: number; hechos: number; derribos: number; tiempo: number; carga: number; barra: [number, number, number]; sumada: boolean; fecha: string; /** se ha cogido la salida dura: el taller y el mapa que vienen lo son */ dura?: boolean; /** duras cogidas en toda la partida */ duras?: number; /** escudo de propina por vencer a un caudillo con las cinco vidas */ regalo?: number; /** es el reto de ese día */ dia?: string }
/** Lee una partida guardada. Ante cualquier cosa rara, no hay partida: mejor ninguna que una rota. */
export function leePartida(q: any): Partida | undefined {
  const n = (v: unknown, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b, ids = (l: unknown): l is ModId[] => Array.isArray(l) && l.every((m) => m in TIPO);
  const l: number[] | null = q?.ruta === undefined ? null : Array.isArray(q.ruta) && q.ruta.length > 1 && q.ruta.length <= VIAJE.length && q.ruta.every((v: unknown) => typeof v === 'number' && !!parada(v)) ? [...q.ruta] : []; if (l && !l.length) return undefined; const mapas = l?.length ?? (q?.larga ? 21 : 7);
  if (!q || typeof q !== 'object' || typeof q.larga !== 'boolean' || !n(q.semilla, 0, 2 ** 32) || !n(q.tramo, 0, mapas - 2) || !n(q.vidas, 1, 99) || !n(q.tiradas, 0, 9) || !n(q.hechos, 0, mapas) || !n(q.derribos, 0, 1e6) || !n(q.tiempo, 0, 1e6) || !n(q.carga, 0, 1) || !Array.isArray(q.barra) || q.barra.length !== 3 || !q.barra.every((v: unknown) => n(v, 0, 1e9)) || q.barra[1] < 1) return undefined;
  if (!ids(q.orden) || !ids(q.hay) || !ids(q.cartas) || !q.cartas.length || !q.equipo || typeof q.equipo !== 'object' || !ids(Object.keys(q.equipo)) || !Object.entries(q.equipo).every(([m, k]) => Number.isInteger(k) && n(k, 0, maximo(m as ModId))) || !cuadra(q.equipo) || q.cartas.some((m: ModId) => esFusion(m) && !FUSION[m].every((o) => nivel(q.equipo, o) >= maximo(o)))) return undefined;
  return { semilla: q.semilla, larga: q.larga, ...(l ? { ruta: l } : {}), tramo: Math.floor(q.tramo), vidas: Math.floor(q.vidas), equipo: { ...q.equipo }, orden: [...q.orden], hay: [...q.hay], cartas: q.cartas.slice(0, q.dura ? DURA.cartas : 3), ...(q.dura ? { dura: true } : {}), ...(esDia(q.dia) && !q.larga ? { dia: q.dia } : {}), ...(n(q.duras, 1, mapas) ? { duras: Math.floor(q.duras) } : {}), ...(n(q.regalo, 1, 100) ? { regalo: q.regalo } : {}), tiradas: Math.floor(q.tiradas), hechos: q.hechos, derribos: q.derribos, tiempo: q.tiempo, carga: q.carga, barra: [q.barra[0], q.barra[1], q.barra[2]], sumada: !!q.sumada, fecha: String(q.fecha ?? '') };
}
