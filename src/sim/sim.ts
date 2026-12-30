import { antes, embiste, pesa, rescata, saltaEnAire, tope } from '../run/fisica.ts';
import { ataca } from './oleada.ts';
import { pelea, tramo } from './duelo.ts';
import { barre, compas, cruzaAros, empuja, enMar, hondo, ladeo, marea, tragado } from './ola.ts';
import { doblada, hoja, lanzada, pisa } from './rama.ts';
import { arrastre, cerrado, copia, lanza, rodea, vecina } from './tubo.ts';
import { convoy, donde } from './vagon.ts'; import { gravita } from './gravedad.ts'; import { firme, honda, lleva, pisa as pisaNieve } from './nieve.ts';
import { alza as pared, craterDe, lanzado as corre, mece, mio, pisa as pisaCrater, trepa, vuela } from './crater.ts';
import { T } from './tuning.ts';
import type { Blade, Block, Input, Level, Motion, SimEvent, State } from './types.ts';

export const BUCKET = 16;
const smooth = (a: number) => { a = a < 0 ? 0 : a > 1 ? 1 : a; return a * a * (3 - 2 * a); };
const move = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));

export function motionOffset(m: Motion, t: number, bpm: number): number {
  let p = (t * bpm) / 60 / m.beats + m.phase; p -= Math.floor(p);
  if (m.shape === 'sine') return Math.sin(p * Math.PI * 2) * m.amp;
  if (m.shape === 'dwell') return (p < 0.5 ? smooth((p - 0.2) / 0.3) * 2 - 1 : 1 - smooth((p - 0.7) / 0.3) * 2) * m.amp;
  if (m.shape === 'gota') return p < 0.2 || p > 0.93 ? 0 : p < 0.5 ? -m.amp * ((p - 0.2) / 0.3) ** 2 : -m.amp;
  // prensa: arriba, golpe, espera abajo, subida
  if (p < 0.5) return 0;
  if (p < 0.57) { const k = (p - 0.5) / 0.07; return -m.amp * k * k; }
  if (p < 0.72) return -m.amp;
  return -m.amp * (1 - smooth((p - 0.72) / 0.28));
}

export function markOf(st: State, id: number): number {
  for (const m of st.marks) if (m[0] === id) return m[1];
  return -1;
}
/** Lo que se hunde un bloque que flota `d` segundos después de caerle la nave encima: baja y sube en lo que dura el botecito (`dur`) y se queda meciendo. */
const hunde = (d: number, dur: number) => (d < 0 || d > 3 ? 0 : Math.min(1.2, dur * 3.2) * Math.sin((Math.PI * d) / dur) * (d < dur ? 1 : 0.3 * Math.exp((dur - d) * 3)));
const off = { x: 0, y: 0, /** metros a lo largo: solo los vehículos del convoy */ s: 0, gone: false };
/** Desplazamiento actual de un bloque. Devuelve un objeto compartido. */
export function blockOffset(lv: Level, st: State, b: Block, t = st.t): typeof off {
  off.x = 0; off.y = 0; off.s = 0; off.gone = false; if (b.vagon !== undefined) { const q = donde(lv, st, b.vagon, t); off.s = q.s; off.x = q.x; off.y = q.y; off.gone = q.gone; return off; }
  if (b.motion) { const o = motionOffset(b.motion, t, lv.bpm); if (b.motion.axis === 'x') off.x = o; else off.y = o; }
  if (b.flota && st.hund?.[0] === b.id) off.y -= hunde(t - st.hund[1], st.hund[2]);
  if (b.trigger) {
    const m = markOf(st, b.id);
    if (b.trigger.type === 'duelo') tramo(st, b, t, off, m); else if (b.trigger.type === 'collapse') {
      if (m >= 0) { const d = t - m - (b.trigger.delay ?? 0.6); if (d > 0) { off.y -= 0.5 * lv.g * d * d; if (d > 0.12) off.gone = true; } }
    } else if (b.trigger.type === 'losa') {
      if (m >= 0) { const d = t - m, k = Math.min(1, d / (b.trigger.dur ?? 4)), r = d - (b.trigger.delay ?? 9); off.y -= (b.trigger.dy ?? 20) * k * k * (3 - 2 * k); if (r > 0) { off.y -= 0.5 * lv.g * r * r; if (r > 0.12) off.gone = true; } }
    } else {
      const f = b.trigger.from ?? [0, 30]; const du = b.trigger.dur ?? 1, k = m < 0 ? 0 : (t - m) / (b.trigger.pulso ? (Math.ceil(((m + du) * lv.bpm) / 60) * 60) / lv.bpm - m : du);
      const e = k >= 1 ? 1 : k * k * (2.2 - 1.2 * k); // cae acelerando
      off.x += f[0] * (1 - e); off.y += f[1] * (1 - e);
    }
  }
  if (b.rama !== undefined) off.y += doblada(st, b.rama, t);
  if (lv.tubos) off.x += vecina(lv, st, b, off.x); // en el tubo, la copia que queda más cerca de la nave
  return off;
}

export function topAt(b: Block, s: number): number {
  if (b.y0 === b.y1) return b.y0;
  const k = (s - b.s0) / (b.s1 - b.s0);
  return b.y0 + (b.y1 - b.y0) * (k < 0 ? 0 : k > 1 ? 1 : k);
}

export function newState(lv: Level): State {
  const st: State = {
    t: 0, s: 4, x: 0, y: 0, vx: 0, vy: 0, v: 0, thr: 50, fuel: T.tank, shield: T.shield, calma: 0, mode: 0, bt: 0, bdur: 0, impact: 0, resonant: false,
    airT: 0, commitT: 0, commitVx: 0, coyote: 0, jumpT: 9, jumped: false, cut: false, slip: false, tiltT: 0, tiltSide: 0, prevJump: false, pressAge: 9,
    surf: 'normal', ground: -1, chain: 0, best: 0, support: 1, grazeCd: 0, emberT: 0, lowWarned: false,
    dead: 0, turbo: false, done: false, jumps: 0, nears: 0, atajo: 0, marks: [], cells: [],
  };
  for (const b of lv.blocks) if (b.role === 'floor' && b.s0 <= 4 && b.s1 > 4 && b.x0 <= 0 && b.x1 >= 0) st.y = topAt(b, 4);
  return st;
}
export const cloneState = (s: State): State => ({ ...s });

const sup = { frac: 0, top: 0, id: -1, slope: 0, side: 0, bvx: 0, bvy: 0 };
/** Apoyo bajo la nave: fracción del ancho apoyada y altura, con tolerancias hacia arriba y abajo. */
function support(lv: Level, st: State, up: number, down: number): typeof sup {
  sup.frac = 0; sup.id = -1; sup.top = -1e9; sup.slope = 0; sup.side = 0; sup.bvx = 0; sup.bvy = 0;
  const list = lv.bIndex[Math.floor(st.s / BUCKET)]; if (!list) return sup;
  const L = st.x - T.shipHalf, R = st.x + T.shipHalf;
  let bestO = 0, cen = 0;
  for (let i = 0; i < list.length; i++) {
    const b = lv.blocks[list[i]];
    if (b.role === 'roof' && b.th > 90 || st.rotos?.includes(b.id)) continue;
    const S = b.vagon === undefined ? st.s : st.s - donde(lv, st, b.vagon).s; if (S < b.s0 - 1 || S > b.s1 + 0.3) continue;
    if (st.marea && tragado(st.marea, st.s, b)) continue;
    const dyn = b.rama !== undefined || b.motion || b.trigger || lv.tubos || b.vagon !== undefined, C = craterDe(lv, b); let ox = 0, oy = 0;
    if (dyn) { const o = blockOffset(lv, st, b); if (o.gone) continue; ox = o.x; oy = o.y; }
    const a = Math.max(L, b.x0 + ox), z = Math.min(R, b.x1 + ox), o = z - a; if (o <= 0) continue;
    const top = topAt(b, S) + oy + (C ? pared(lv, b, S, st.x) : 0), mas = C ? T.stepUp : 0;
    if (top > st.y + up + mas || top < st.y - down - (down ? mas : 0)) continue;
    if (top > sup.top + 0.3) { sup.frac = 0; sup.top = top; bestO = 0; cen = 0; }
    else if (top < sup.top - 0.3) continue;
    sup.frac += o; cen += o * ((a + z) / 2);
    if (o > bestO) {
      bestO = o; sup.id = b.id; sup.top = Math.max(sup.top, top); sup.slope = (b.y1 - b.y0) / (b.s1 - b.s0);
      if (b.motion) {
        const m0 = motionOffset(b.motion, st.t - 0.01, lv.bpm), m1 = motionOffset(b.motion, st.t, lv.bpm);
        if (b.motion.axis === 'x') { sup.bvx = (m1 - m0) * 100; sup.bvy = 0; } else { sup.bvy = (m1 - m0) * 100; sup.bvx = 0; }
      } else if (b.trigger?.type === 'losa' || b.trigger?.dy) { const y1 = oy; sup.bvx = 0; sup.bvy = (y1 - blockOffset(lv, st, b, st.t - 0.01).y) * 100; }
      else if (b.vagon !== undefined && lv.vagones![b.vagon]!.alza) { const y1 = oy; sup.bvx = 0; sup.bvy = (y1 - blockOffset(lv, st, b, st.t - 0.01).y) * 100; } // el que levanta la grúa
      else if (b.rama !== undefined) { sup.bvx = 0; sup.bvy = (oy - blockOffset(lv, st, b, st.t - 0.01).y) * 100; }
      else { sup.bvx = b.cinta ?? 0; sup.bvy = C ? trepa(C, st) : 0; }
    }
  }
  if (sup.frac > 0) { sup.side = Math.sign(st.x - cen / sup.frac); sup.frac = Math.min(1, sup.frac / (2 * T.shipHalf)); }
  return sup;
}

export function bladeAngle(b: Blade, t: number, bpm: number): number {
  return ((t * bpm) / 60 / b.beats + b.phase) * Math.PI * 2 * b.dir;
}
export function bladeHit(b: Blade, st: State, bpm: number): boolean {
  const a0 = bladeAngle(b, st.t, bpm);
  for (let k = 0; k < b.n; k++) {
    const a = a0 + (k * Math.PI * 2) / b.n, c = Math.cos(a), s = Math.sin(a);
    for (let i = -1; i <= 1; i++) for (let j = 0; j <= 1; j++) {
      const px = st.x + i * T.hitHalfW - b.x, py = st.y + j * T.hitH - b.y;
      const al = px * c + py * s, pe = -px * s + py * c;
      if (al > b.r0 && al < b.r1 && Math.abs(pe) < b.w) return true;
    }
  }
  return false;
}

function doJump(st: State, q: number, slopeV: number, ev: SimEvent[] | null, m2 = false) {
  const gain = st.resonant ? T.chainGainResonant : T.chainGain;
  st.chain = q > 0.5 ? st.chain + 1 : 0; if (st.chain > st.best) st.best = st.chain;
  st.vy = (T.jumpV + gain * st.impact * q) * (honda(st) ? T.nieveSalta : 1) + Math.max(0, slopeV);
  st.mode = 1; st.airT = 0; st.commitT = 0; st.jumpT = 0; st.jumped = true; st.cut = true; st.coyote = 0; st.tiltT = 0; st.pressAge = 9; st.jumps++;
  st.ground = -1; st.impact = 0; st.resonant = false;
  if (m2 && q > T.m2Q) st.v = Math.max(st.v, Math.min(T.vTurbo, st.v + (st.chain >= 3 ? T.m2Racha : T.m2Rebote))); // el rebote a compás empuja
  ev?.push({ t: 'jump', q, chain: st.chain });
}

/** Salto en el mar: la nota la pone lo cerca que cae del pulso. A tiempo, soltar no lo corta: lleva la ola. */
function saltaOla(lv: Level, st: State, vy: number, ev: SimEvent[] | null) { const q = compas(lv, st); st.impact = 0; doJump(st, q, vy, ev, true); if (q > 0.5) st.cut = false; }

/** Salto en una rama: si es cuando devuelve, suma su subida entera y soltar no lo corta. A destiempo, un salto normal. */
function saltaRama(lv: Level, st: State, slopeV: number, ev: SimEvent[] | null) { const z = lanzada(lv, st); st.impact = 0; doJump(st, z.q, slopeV + z.v * z.q, ev, true); if (z.q > 0.5) st.cut = false; if (z.q > 0) ev?.push({ t: 'lanza', id: z.id, q: z.q, v: st.vy }); }
/** Una hoja lanza siempre, se salte o no. */
function rebota(st: State, v: number, id: number, ev: SimEvent[] | null) { st.vy = v; st.mode = 1; st.airT = 0; st.commitT = 0; st.commitVx = st.vx; st.jumpT = 9; st.jumped = true; st.cut = false; st.coyote = 0; st.tiltT = 0; st.pressAge = 9; st.ground = -1; st.impact = 0; ev?.push({ t: 'hoja', id }); }

/** Un paso fijo de 1/120 s. Determinista: mismo estado y entrada, mismo resultado. */
export function step(lv: Level, st: State, inp: Input, ev: SimEvent[] | null = null, assist = 0): void {
  if (st.dead || st.done) return;
  const dt = T.dt, C = lv.crateres ? mio(lv, st) : null, v0 = st.v, K = st.kit, P = lv.perfil, tb = !!lv.tubos && cerrado(lv, st.s), ip = P ? Math.min(P.kv.length - 1, Math.max(0, Math.round(st.s / 4))) : 0;
  const hd = lv.aguas ? hondo(lv, st.s) : 0, gl = lv.gravedad ? gravita(lv, st, ev) : lv.g, G = hd ? gl + (T.aguaG - gl) * hd : gl; // bajo el agua se pesa poco
  const g = P && !tb ? G + Math.max(-60,Math.min(20, st.v * st.v * P.kv[ip]!)) * (1 - hd * (1 - T.aguaCuesta)) : G; // en una cresta, a fondo, pesa menos que nada
  st.t += dt; repone(st, ev); if (K && antes(lv, st, inp, ev)) return;
  const pressed = inp.jump && !st.prevJump, released = !inp.jump && st.prevJump; st.prevJump = inp.jump;
  st.pressAge = pressed ? 0 : st.pressAge + dt;
  if (st.grazeCd > 0) st.grazeCd -= dt; if (st.sale) st.sale = Math.max(0, st.sale - dt);

  // --- derrape: freno y flecha en el suelo; se carga girando hacia dentro de la curva y al soltarlo empuja
  const der = !!P && st.mode === 0 && inp.thr < 0 && inp.dir !== 0 && st.v > T.m2DerV; if (P && (der || st.der)) derrapa(st, inp, der, P.ky[ip]!, ev);
  // --- velocidad y combustible: se gasta por tiempo, no por distancia
  if (!der) st.thr = Math.min(T.vMax, Math.max(T.vMin, st.thr + inp.thr * (inp.thr < 0 ? T.thrustDown : st.thr < T.vSoft ? T.thrustUp : T.thrustTop) * dt));
  const gas = lv.surcos ? st.thr * firme(st) : st.thr;
  if (st.fuel > 0) {
    const u = Math.min(st.v, st.thr), over = P ? (u > T.vSoft ? (u / T.vSoft) ** T.m2Gasto : 1) : 1 + T.drainFast * Math.max(0, (st.v - T.vCruise) / (T.vSoft - T.vCruise)); // en el manejo nuevo gasta el motor, no la cuesta
    st.fuel = Math.max(0, st.fuel - lv.drain * T.drain * over * dt / (K ? K.dura : 1));
    if (st.fuel < 18 && !st.lowWarned) { st.lowWarned = true; ev?.push({ t: 'lowfuel' }); }
    if (st.fuel === 0) ev?.push({ t: 'empty' });
    const tb = !!inp.turbo && st.fuel > 0; if (tb && !st.turbo) ev?.push({ t: 'turbo' }); st.turbo = tb;
    if (tb) st.fuel = Math.max(0, st.fuel - lv.drain * T.turboDrain * (K ? K.gasto : 1) * dt / (K ? K.dura : 1));
    if (tb && !(st.surf === 'impulso' && st.mode !== 1)) st.v = move(st.v, T.vTurbo, T.turboAccel * (K ? K.empuje : 1) * dt);
    else if (st.mode !== 1 && st.surf === 'impulso' && st.ground >= 0) st.v = move(st.v, Math.max(P ? T.m2Boost : T.vBoost, st.v), T.boostAccel * dt);
    else if (st.mode !== 1 && st.surf === 'freno' && st.ground >= 0 && st.v > T.vBrake) st.v = move(st.v, T.vBrake, T.brakeDecel * dt);
    else if (P) st.v = move(st.v, gas, (st.v > gas ? (der ? T.m2DerCae : inp.thr >= 0 ? T.m2Cae + T.m2Viento * (st.v - gas) ** 2 : T.thrustDown) : st.sale ? T.sale : T.follow * Math.max(0.05, 1 - (st.v / T.m2Motor) ** 2)) * dt);
    else st.v = move(st.v, st.thr, (st.v > st.thr ? (st.v > T.vSoft && inp.thr >= 0 ? T.boostDecay : T.thrustDown) : st.sale ? T.sale : T.follow) * dt);
  } else {
    st.turbo = false; st.v -= (T.vMax / T.emptyTime) * dt;
    if (st.v < 3) { st.v = 0; st.dead = 3; return; }
  }

  if (C && st.fuel > 0) corre(st, C, inp, v0);
  if (P && st.v > 0) { if (der && st.v > st.thr - 12) st.v -= T.m2DerCae * dt; st.v = Math.max(st.fuel > 0 ? 20 : 0, st.v - P.sen[ip]! * lv.g * T.m2Cuesta * dt); }

  // --- rumbo: se fija al tocar o despegar; luego, solo un 10 % de corrección
  const want = inp.dir * (tb ? T.tuboLat : 1) * (C ? T.craterLat : P ? Math.max(T.m2LatMin, T.latV - Math.max(0, st.v - T.vSoft - 5) * T.m2LatPierde) * (der ? 1.25 : 1) : T.latV), suelto = C ? 1 : Math.max(T.looseMin, 1 - Math.max(0, st.v - T.vSoft - 5) * T.loose), grip = K ? (K.suelto < 1 ? 1 - (1 - suelto) * K.suelto : suelto) * K.agarre : suelto, lanzado = tb && st.vx * want >= T.latV * Math.abs(want) && Math.abs(want) > Math.abs(st.vx), latG = lanzado ? T.tuboLatSube : (want ? T.latAccel : T.latRelease) * grip * (st.surf === 'hielo' ? (want ? T.hieloEmpuja : T.hieloSuelta) : 1), latA = lanzado ? T.tuboLatSube : T.latAir * grip;
  if (st.mode === 0) {
    const frost = st.surf === 'escarcha';
    st.vx = move(st.vx, want, (frost ? (inp.dir ? T.frostAccel : T.frostRelease) : latG) * dt);
    st.commitVx = st.vx;
  } else {
    st.commitT += dt;
    if (st.commitT <= T.commitTime) {
      const frost = st.mode === 2 && st.surf === 'escarcha';
      st.commitVx = move(st.commitVx, want, (frost ? (inp.dir ? T.frostAccel : T.frostRelease) : latA) * dt); st.vx = st.commitVx;
    } else { const k = hd ? Math.max(hd, Math.min(1, Math.max(0, (st.airT - T.m2Vuelo) / 0.4))) : P ? Math.min(1, Math.max(0, (st.airT - T.m2Vuelo) / 0.4)) : 0; st.vx = move(st.vx, st.commitVx * (1 - k) + want * (P ? (tb ? T.tuboAire : T.m2Aire) + (1 - (tb ? T.tuboAire : T.m2Aire)) * k : T.airCorrection), (hd ? T.aguaLat : P ? T.m2AireA : 30) * dt); }
  }
  let wx = 0;
  if (st.mode === 1) for (const w of lv.winds) if (st.s > w.s0 && st.s < w.s1) wx = w.vx;
  if (C) wx += mece(st, C, P ? P.ky[ip]! : 0);
  else if (P && !tb) { const c = P.ky[ip]!; wx -= Math.sign(c) * Math.min(T.m2CurvaMax, T.m2Curva * st.v * st.v * Math.abs(c)) * (der ? 0.25 : 1); } // la curva echa hacia fuera
  if (tb && lv.giros && st.mode !== 1) wx += arrastre(lv, st.s); // el tubo gira y se lleva lo que lo pisa

  if (lv.cubiertas && st.mode !== 1) wx += Math.sin(ladeo(lv, st.s, st.t)) * T.cubiertaTira;
  if (lv.surcos && st.mode !== 1) wx += lleva(lv, st, inp.dir);
  if (lv.barridos) wx += barre(lv, st, st.s - st.v * dt, ev);
  const prevS = st.s, prevY = st.y;
  st.s += st.v * dt; st.x += (st.vx + wx) * dt;

  if (lv.vagones) convoy(lv, st, dt, ev);
  // --- disparadores de llegada
  const idx = lv.bIndex[Math.floor(st.s / BUCKET)];

  if (lv.oleadas) { ataca(lv, st, prevS, ev); if (st.dead) return; }
  // --- vertical
  const ola = lv.olas ? empuja(lv, st) : null, mar = !!ola && enMar(lv, st.s), gv = ola ? g + ola.peso : g, cae = ola ? ola.cae : 0; if (ola && ola.cuesta) st.v = Math.max(20, st.v - ola.cuesta * lv.g * T.olaCuesta * dt); if (lv.mareas) marea(lv, st, ev); // el salto nunca sale a menos de `jumpV` vista desde fuera, aunque el suelo baje
  if (st.mode === 0) {
    const sp = support(lv, st, T.stepUp, 0.5);
    if (sp.frac > 0 && !(C && sp.slope * st.v + sp.bvy < st.vy - T.craterVuela)) { // la cresta entre dos cráteres lanza: no se le pega
      const slopeV = sp.slope * st.v + sp.bvy; st.y = sp.top; st.vy = slopeV; st.x += sp.bvx * dt; st.support = sp.frac;
      setGround(lv, st, sp.id, ev); const rm = lv.ramas ? lv.blocks[sp.id]!.rama : undefined; if (rm !== undefined) pisa(lv, st, rm, 0, ev); if (lv.surcos) pisaNieve(lv, st);
      if (sp.frac < T.supportHold) {
        if (st.tiltT === 0) ev?.push({ t: 'tilt', side: sp.side });
        st.tiltT += dt; st.tiltSide = sp.side;
      } else { st.tiltT = 0; st.tiltSide = 0; }
      const hj = hoja(lv, sp.id); if (hj) rebota(st, hj, sp.id, ev);
      else if (pressed) mar ? saltaOla(lv, st, slopeV + cae, ev) : rm !== undefined ? saltaRama(lv, st, sp.slope * st.v, ev) : doJump(st, 0, slopeV, ev);
      else if (g < 0) { st.mode = 1; st.airT = 0; st.commitT = 0; st.commitVx = st.vx; st.coyote = T.m2Coyote; st.jumped = false; st.ground = -1; st.jumpT = 9; st.tiltT = 0; st.cut = false; ev?.push({ t: 'cresta' }); }
      else if (st.tiltT > T.tiltTime) { st.mode = 1; st.airT = 0; st.commitT = 9; st.coyote = 0; st.jumped = false; st.commitVx = st.vx = sp.side * Math.max(5, Math.abs(st.vx)); st.slip = true; st.ground = -1; st.chain = 0; }
    } else { if (C && st.vy > 4) ev?.push({ t: 'borde', v: st.v }); st.mode = 1; st.airT = 0; st.commitT = 9; st.coyote = P ? T.m2Coyote : T.coyote; st.jumped = false; st.ground = -1; st.jumpT = 9; st.tiltT = 0; }
  } else {
    const vy0 = st.vy; st.vy -= ((K && st.mode === 1 ? pesa(K, g) : g) + (gv - g)) * dt; st.y += (vy0 + st.vy) * 0.5 * dt; st.airT += dt; st.jumpT += dt;
    if (st.mode === 2) {
      st.bt += dt;
      if (pressed) { const k = Math.min(1, st.bt / st.bdur); let q = 4 * k * (1 - k); if (assist) q = Math.min(1, q * 1.5); if (K && K.rebote > 1) q = Math.min(1, q * K.rebote); doJump(st, q, 0, ev, !!P); if (tb) lanza(lv, st, q, ev); }
      else if (st.bt > st.bdur + 0.02) { st.mode = 1; st.coyote = 0; st.jumped = true; st.chain = 0; }
    } else {
      if (st.coyote > 0) { if (pressed) { st.vy = 0; mar ? saltaOla(lv, st, cae, ev) : lv.ramas && lanzada(lv, st).id >= 0 ? saltaRama(lv, st, 0, ev) : doJump(st, 0, 0, ev); } st.coyote -= dt; }
      else if (K && pressed) saltaEnAire(st, st.vy < 0 && support(lv, st, 0, -st.vy * 0.13).frac > 0, ev);
      if (P) { if (released && st.cut && st.vy > 0) { st.vy *= T.m2Corta; st.cut = false; } } // el salto se mide: soltar en cualquier momento de la subida lo corta
      else if (released && st.cut && st.jumpT < T.cutTime && st.vy > 0) st.vy *= T.cutFactor;
    }
    if (st.vy < T.stepUp / dt) {
      const alza = P ? T.m2Labio : T.stepUp, sp = support(lv, st, alza + Math.max(0, -st.vy) * dt, 0);
      if (sp.frac > (st.slip ? T.supportHold : 0) && sp.id >= 0) {
        const slopeV = sp.slope * st.v + sp.bvy, fall = slopeV - st.vy;
        if (fall > 0 && (prevY >= sp.top - alza - Math.abs(slopeV) * dt - 0.02)) {
          if (P && lv.blocks[sp.id]!.surf !== 'nieve' && prevY < sp.top - T.m2Limpio - Math.abs(slopeV) * dt) { st.v *= T.m2LabioV; st.chain = 0; ev?.push({ t: 'labio', id: sp.id }); st.slip = false; golpe(st, 0, ev); if (st.dead) return; } // se queda corta por un palmo: sube rozando
          const wasBounce = st.mode === 2;
          st.y = sp.top; st.support = sp.frac; st.slip = false; st.tiltT = 0; st.commitT = 0; st.commitVx = st.vx;
          setGround(lv, st, sp.id, ev); if (lv.surcos) pisaNieve(lv, st);
          if (!wasBounce && st.airT > T.bigAir && sp.frac > 0.95) { st.fuel = Math.min(T.tank, st.fuel + T.bigLandFuel); ev?.push({ t: 'bigland', air: st.airT }); }
          if (!wasBounce) ev?.push({ t: 'land', v: fall, surf: st.surf, id: sp.id });
          if (P && !wasBounce && P.sen[ip]! < -0.07) st.v = Math.max(st.v, Math.min(T.vTurbo, st.v + Math.min(T.m2BajaMax, -fall * P.sen[ip]! * T.m2Baja))); // caer en bajada lanza
          const res = st.surf === 'resonante', rm = lv.ramas ? lv.blocks[sp.id]!.rama : undefined, hj = hoja(lv, sp.id); if (rm !== undefined) pisa(lv, st, rm, fall, ev);
          if (!mar && !hj && rm === undefined && !wasBounce && fall > T.minBounceFall && st.surf !== 'iman' && st.surf !== 'freno' && !honda(st)) {
            const e = res ? T.bounceEResonant : lv.blocks[sp.id]!.crater !== undefined ? T.craterBote : T.bounceE;
            st.mode = 2; st.bt = 0; st.impact = fall; st.resonant = res; st.vy = e * fall + Math.max(0, slopeV); st.bdur = (2 * e * fall) / (P ? Math.max(g, G * 0.5) : g); if (lv.blocks[sp.id]!.flota) { st.impact *= 1.5; st.hund = [sp.id, st.t, st.bdur]; }
          } else { st.mode = 0; st.vy = slopeV; st.impact = 0; if (wasBounce) st.chain = 0; }
          // mantener pulsado, o pulsar hasta 30 ms antes: salto normal sin premio
          if (hj) rebota(st, hj, sp.id, ev);
          else if (rm !== undefined) { if (st.pressAge <= T.m2Antes) saltaRama(lv, st, slopeV, ev); } // en una rama mantener no salta: hay que esperar a que devuelva
          else if (mar) { if (st.pressAge <= T.m2Antes) saltaOla(lv, st, slopeV + cae, ev); } // en el mar mantener no salta: hay que dar con el pulso
          else if (inp.jump || st.pressAge <= (P ? T.m2Antes : T.earlyBuffer)) { doJump(st, 0, slopeV, ev); st.cut = false; } // soltar tras un salto mantenido no lo recorta
        }
      }
    }
  }

  if (lv.crateres) vuela(lv, st);
  if (lv.tubos) rodea(lv, st, ev); if (lv.aros) cruzaAros(lv, st, prevS, ev);
  // --- choques con sólidos
  if (idx) {
    for (let i = 0; i < idx.length; i++) {
      const b = lv.blocks[idx[i]];
      if ((b.trigger?.type === 'arrive' || b.trigger?.type === 'losa') && st.s > b.s0 - (b.trigger.dist ?? 120) && markOf(st, b.id) < 0) { st.marks = [...st.marks, [b.id, st.t]]; ev?.push({ t: 'arrive', id: b.id }); }
      const vs = b.vagon === undefined ? 0 : donde(lv, st, b.vagon).s, S = st.s - vs, pS = b.vagon === undefined ? prevS : prevS - donde(lv, st, b.vagon, st.t - dt).s; // en metros del propio vehículo
      if (S + T.hitHalfL < b.s0 || pS - T.hitHalfL > b.s1 || st.rotos?.includes(b.id)) continue; if (st.marea && tragado(st.marea, st.s, b)) continue;
      let ox = 0, oy = 0;
      if (b.motion || b.trigger || b.rama !== undefined || lv.tubos || b.vagon !== undefined) { const o = blockOffset(lv, st, b); if (o.gone) continue; ox = o.x; oy = o.y; }
      if (b.crater !== undefined && b.role === 'floor') oy += pared(lv, b, S, st.x);
      const top = topAt(b, S) + oy, bot = Math.min(b.y0, b.y1) - b.th + oy, x0 = b.x0 + ox, x1 = b.x1 + ox;
      const vert = st.y + (P && st.mode === 1 ? T.m2Labio : T.stepUp) < top && st.y + T.hitH > bot;
      const pen = Math.min(st.x + T.hitHalfW - x0, x1 - (st.x - T.hitHalfW));
      if (vert && pen > 0) {
        const roofPen = st.y + T.hitH - bot;
        if (roofPen < 0.45 && st.y >= prevY - 0.02) { st.y -= roofPen; if (st.vy > 0) st.vy = 0; golpe(st, 0, ev); if (st.dead) return; continue; }
        const fresh = pS + T.hitHalfL <= b.s0 + 0.01 || (b.motion?.shape === 'press');
        if ((fresh && pen > T.cornerForgive) || pen > 1.5) { if (st.v > T.crashV) { if (K && embiste(lv, st, b, ev)) continue; st.dead = 1; ev?.push({ t: 'crash' }); return; } st.v = 0; st.s = Math.min(st.s, b.s0 + vs - T.hitHalfL); continue; }
        const side = st.x < (x0 + x1) / 2 ? 1 : -1; st.x -= side * pen;
        if (st.vx * side > 0) { st.vx = 0; st.commitVx = 0; }
        golpe(st, side, ev); if (st.dead) return;
      } else if (vert && pen > -1 && pen <= 0 && pS - T.hitHalfL <= b.s1 && S - T.hitHalfL > b.s1 && b.role !== 'floor') near(st, st.x < x0 ? 1 : -1, ev);
    }
  }
  // --- aspas
  const bl = lv.bladeIndex[Math.floor(st.s / BUCKET)];
  if (bl) for (let i = 0; i < bl.length; i++) {
    const b = lv.blades[bl[i]];
    if (Math.abs(st.s - b.s) < T.hitHalfL + 0.4 && !st.rotos?.includes(-1 - b.id) && st.grazeCd <= 0 && bladeHit(b, st, lv.bpm)) { if (K && embiste(lv, st, null, ev, b.id)) continue; golpe(st, Math.sign(b.x - st.x), ev); if (st.dead) return; }
    if (prevS <= b.s + 3 && st.s > b.s + 3 && Math.hypot(st.x - b.x, st.y - b.y) < b.r1 && st.grazeCd < T.grazeCooldown - 0.2) near(st, 0, ev);
  }
  // --- celdas
  const cl = lv.cellIndex[Math.floor(st.s / BUCKET)];
  if (cl) for (let i = 0; i < cl.length; i++) {
    const c = lv.cells[cl[i]];
    if (Math.abs(st.s - c.s) < 3 && Math.abs(st.x - c.x - (tb ? copia(lv, st.s, st.x, c.x) : 0)) < 2.8 + (K ? K.iman : 0) && Math.abs(st.y + 0.6 - c.y) < 2 + (K ? K.iman * 0.6 : 0) && !st.cells.includes(c.id)) {
      st.cells = [...st.cells, c.id]; st.fuel = Math.min(T.tank, st.fuel + T.cellFuel);
      if (st.fuel > 25) st.lowWarned = false; ev?.push({ t: 'cell', id: c.id });
    }
  }
  if (lv.duelo) pelea(lv, st, prevS, ev);
  // --- brasa y franja azul
  if (st.mode !== 1 && st.surf === 'escudo' && st.ground >= 0) sube(st, T.franja * dt, tope(st), ev);
  if (st.mode === 0 && st.surf === 'brasa') { st.emberT += dt; if (st.emberT > T.emberEvery && st.grazeCd <= 0) { st.emberT = 0; ev?.push({ t: 'ember' }); golpe(st, 0, ev); if (st.dead) return; } }
  else if (st.mode === 1) st.emberT = Math.max(0, st.emberT - dt);

  if (C && st.mode === 1 && st.s > C.s0 && st.s < C.s1 && Math.abs(st.x - C.cx) > C.W + 1 && st.y < C.y + 4 && support(lv, st, 0, 60).frac === 0) { if (K && rescata(lv, st, ev)) return; st.dead = 2; ev?.push({ t: 'fall' }); return; } // por fuera de la pared no hay nada: no se espera a llegar al fondo
  if (st.y < lv.killY[Math.min(lv.killY.length - 1, Math.floor(st.s / BUCKET))]) { if (K && rescata(lv, st, ev)) return; st.dead = 2; ev?.push({ t: 'fall' }); return; }
  if (st.s >= lv.length) { st.done = true; ev?.push({ t: 'finish' }); }
}

function setGround(lv: Level, st: State, id: number, ev: SimEvent[] | null) {
  const b = lv.blocks[id];
  if (st.ground !== id) {
    if (b.surf === 'impulso' && st.surf !== 'impulso') ev?.push({ t: 'boost' }); if (b.surf === 'freno' && st.surf !== 'freno') ev?.push({ t: 'brake' });
    st.ground = id; st.surf = b.surf; if (lv.crateres) pisaCrater(st, b, ev); if (b.atajo || st.atajo > 0) ruta(lv, st, b, ev);
    if (b.trigger?.type === 'duelo' && b.trigger.dy && markOf(st, id) < 0) st.marks = [...st.marks, [id, st.t]];
    if (b.trigger?.type === 'collapse' && b.trigger.ataque === undefined && markOf(st, id) < 0) { st.marks = [...st.marks, [id, st.t]]; ev?.push(b.surf === 'cristal' ? { t: 'shatter', id } : { t: 'collapse', id }); }
  }
}
/** Por qué ruta se va. Solo avisa. */
function ruta(lv: Level, st: State, b: Block, ev: SimEvent[] | null) {
  if (!b.atajo) { st.atajo = 0; return; } const a = lv.atajos[b.atajo - 1]; if (b.s1 <= a.k + 0.1) return;
  if (Math.abs(st.atajo) !== a.id) { st.atajo = a.id; ev?.push({ t: 'atajo', id: a.id, fin: false }); }
  if (st.atajo > 0 && b.id === a.fin) { st.atajo = -a.id; ev?.push({ t: 'atajo', id: a.id, fin: true }); }
}
/** Derrape: tres cargas (0,5, 1 y 1,6 s) que al soltar dan 6, 11 o 16 m/s. */
function derrapa(st: State, inp: Input, der: boolean, curva: number, ev: SimEvent[] | null) {
  if (der) { if (st.der === undefined || st.derL !== inp.dir) { st.der = 0; st.derL = inp.dir; ev?.push({ t: 'derrape', side: inp.dir }); } if (Math.abs(curva) > T.m2DerCurva && Math.sign(curva) === inp.dir) st.der += T.dt; return; }
  const c = st.der ?? 0, n = c >= 1.6 ? 3 : c >= 1 ? 2 : c >= 0.5 ? 1 : 0; st.der = undefined; st.derL = undefined; if (n) { st.v = Math.max(st.v, Math.min(T.vTurbo, st.v + n * 5 + 1)); ev?.push({ t: 'empuje', n }); }
}
/** La única puerta del daño: quita `n` puntos de escudo, por el lado `side` (-1 izquierda, 1 derecha, 0 de frente o por debajo). Con el escudo a cero, mata. Devuelve si ha llegado a dar. */
export function golpe(st: State, side: number, ev: SimEvent[] | null, n = T.golpe): boolean {
  if (st.grazeCd > 0 || st.slip || st.dead) return false;
  st.grazeCd = T.grazeCooldown; st.calma = -Math.round(T.calma / T.dt); ev?.push({ t: 'graze', side, n });
  if (st.shield <= 0) { st.dead = 1; ev?.push({ t: 'crash' }); } else st.shield = Math.max(0, st.shield - n);
  return true;
}
/** Suma escudo hasta `max`. En veinticuatroavos, para que una placa entera sea 25 justos. */
function sube(st: State, n: number, max: number, ev: SimEvent[] | null) {
  if (st.shield >= max) return; const antes = Math.floor(st.shield / T.placa); st.shield = Math.min(max, Math.round((st.shield + n) * 24) / 24);
  const van = Math.floor(st.shield / T.placa); if (van > antes) ev?.push({ t: 'placa', n: van });
}
/** El escudo vuelve solo tras un rato sin daño: placa a placa y hasta la mitad; con la mejora de La Huida, más despacio y hasta el tope. */
function repone(st: State, ev: SimEvent[] | null) {
  const lento = st.kit?.regen ?? 0, max = lento ? tope(st) : T.solo; if (st.calma >= 0 && st.shield >= max) { st.calma = 0; return; }
  if (++st.calma <= 0) return; if (st.calma <= Math.round(T.placaSube / T.dt)) sube(st, (T.placa * T.dt) / T.placaSube, st.shield < T.solo ? T.solo : max, ev);
  if (st.calma >= Math.round((st.shield < T.solo ? T.placaCada : lento || T.placaCada) / T.dt)) st.calma = 0;
}
function near(st: State, side: number, ev: SimEvent[] | null) {
  st.nears++; st.fuel = Math.min(T.tank, st.fuel + T.nearFuel); ev?.push({ t: 'near', side });
}
