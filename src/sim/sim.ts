import { antes, embiste, rescata, saltaEnAire, tope } from '../run/fisica.ts';
import { T } from './tuning.ts';
import type { Blade, Block, Input, Level, Motion, SimEvent, State } from './types.ts';

export const BUCKET = 16;
const smooth = (a: number) => { a = a < 0 ? 0 : a > 1 ? 1 : a; return a * a * (3 - 2 * a); };
const move = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));

export function motionOffset(m: Motion, t: number, bpm: number): number {
  let p = (t * bpm) / 60 / m.beats + m.phase; p -= Math.floor(p);
  if (m.shape === 'sine') return Math.sin(p * Math.PI * 2) * m.amp;
  if (m.shape === 'dwell') return (p < 0.5 ? smooth((p - 0.2) / 0.3) * 2 - 1 : 1 - smooth((p - 0.7) / 0.3) * 2) * m.amp;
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
const off = { x: 0, y: 0, gone: false };
/** Desplazamiento actual de un bloque. Devuelve un objeto compartido. */
export function blockOffset(lv: Level, st: State, b: Block, t = st.t): typeof off {
  off.x = 0; off.y = 0; off.gone = false;
  if (b.motion) { const o = motionOffset(b.motion, t, lv.bpm); if (b.motion.axis === 'x') off.x = o; else off.y = o; }
  if (b.trigger) {
    const m = markOf(st, b.id);
    if (b.trigger.type === 'collapse') {
      if (m >= 0) { const d = t - m - (b.trigger.delay ?? 0.6); if (d > 0) { off.y -= 0.5 * lv.g * d * d; if (d > 0.12) off.gone = true; } }
    } else {
      const f = b.trigger.from ?? [0, 30]; const k = m < 0 ? 0 : (t - m) / (b.trigger.dur ?? 1);
      const e = k >= 1 ? 1 : k * k * (2.2 - 1.2 * k); // cae acelerando
      off.x += f[0] * (1 - e); off.y += f[1] * (1 - e);
    }
  }
  return off;
}

export function topAt(b: Block, s: number): number {
  if (b.y0 === b.y1) return b.y0;
  const k = (s - b.s0) / (b.s1 - b.s0);
  return b.y0 + (b.y1 - b.y0) * (k < 0 ? 0 : k > 1 ? 1 : k);
}

export function newState(lv: Level): State {
  const st: State = {
    t: 0, s: 4, x: 0, y: 0, vx: 0, vy: 0, v: 0, thr: 50, fuel: T.tank, shield: T.shield, mode: 0, bt: 0, bdur: 0, impact: 0, resonant: false,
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
    if (st.s < b.s0 - 1 || st.s > b.s1 + 0.3) continue;
    const dyn = b.motion || b.trigger; let ox = 0, oy = 0;
    if (dyn) { const o = blockOffset(lv, st, b); if (o.gone) continue; ox = o.x; oy = o.y; }
    const a = Math.max(L, b.x0 + ox), z = Math.min(R, b.x1 + ox), o = z - a; if (o <= 0) continue;
    const top = topAt(b, st.s) + oy;
    if (top > st.y + up || top < st.y - down) continue;
    if (top > sup.top + 0.3) { sup.frac = 0; sup.top = top; bestO = 0; cen = 0; }
    else if (top < sup.top - 0.3) continue;
    sup.frac += o; cen += o * ((a + z) / 2);
    if (o > bestO) {
      bestO = o; sup.id = b.id; sup.top = Math.max(sup.top, top); sup.slope = (b.y1 - b.y0) / (b.s1 - b.s0);
      if (b.motion) {
        const m0 = motionOffset(b.motion, st.t - 0.01, lv.bpm), m1 = motionOffset(b.motion, st.t, lv.bpm);
        if (b.motion.axis === 'x') { sup.bvx = (m1 - m0) * 100; sup.bvy = 0; } else { sup.bvy = (m1 - m0) * 100; sup.bvx = 0; }
      } else { sup.bvx = 0; sup.bvy = 0; }
    }
  }
  if (sup.frac > 0) { sup.side = Math.sign(st.x - cen / sup.frac); sup.frac = Math.min(1, sup.frac / (2 * T.shipHalf)); }
  return sup;
}

export function bladeAngle(b: Blade, t: number, bpm: number): number {
  return ((t * bpm) / 60 / b.beats + b.phase) * Math.PI * 2 * b.dir;
}
function bladeHit(b: Blade, st: State, bpm: number): boolean {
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

function doJump(st: State, q: number, slopeV: number, ev: SimEvent[] | null) {
  const gain = st.resonant ? T.chainGainResonant : T.chainGain;
  st.chain = q > 0.5 ? st.chain + 1 : 0; if (st.chain > st.best) st.best = st.chain;
  st.vy = T.jumpV + gain * st.impact * q + Math.max(0, slopeV);
  st.mode = 1; st.airT = 0; st.commitT = 0; st.jumpT = 0; st.jumped = true; st.cut = true; st.coyote = 0; st.tiltT = 0; st.pressAge = 9; st.jumps++;
  st.ground = -1; st.impact = 0; st.resonant = false;
  ev?.push({ t: 'jump', q, chain: st.chain });
}

/** Un paso fijo de 1/120 s. Determinista: mismo estado y entrada, mismo resultado. */
export function step(lv: Level, st: State, inp: Input, ev: SimEvent[] | null = null, assist = 0): void {
  if (st.dead || st.done) return;
  const dt = T.dt, g = lv.g, K = st.kit;
  st.t += dt; if (K && antes(lv, st, inp, ev)) return;
  const pressed = inp.jump && !st.prevJump, released = !inp.jump && st.prevJump; st.prevJump = inp.jump;
  st.pressAge = pressed ? 0 : st.pressAge + dt;
  if (st.grazeCd > 0) st.grazeCd -= dt; if (st.sale) st.sale = Math.max(0, st.sale - dt);

  // --- velocidad y combustible: se gasta por tiempo, no por distancia
  st.thr = Math.min(T.vMax, Math.max(T.vMin, st.thr + inp.thr * (inp.thr < 0 ? T.thrustDown : st.thr < T.vSoft ? T.thrustUp : T.thrustTop) * dt));
  if (st.fuel > 0) {
    const over = Math.max(0, (st.v - T.vCruise) / (T.vSoft - T.vCruise));
    st.fuel = Math.max(0, st.fuel - lv.drain * T.drain * (1 + T.drainFast * over) * dt / (K ? K.dura : 1));
    if (st.fuel < 18 && !st.lowWarned) { st.lowWarned = true; ev?.push({ t: 'lowfuel' }); }
    if (st.fuel === 0) ev?.push({ t: 'empty' });
    const tb = !!inp.turbo && st.fuel > 0; if (tb && !st.turbo) ev?.push({ t: 'turbo' }); st.turbo = tb;
    if (tb) st.fuel = Math.max(0, st.fuel - lv.drain * T.turboDrain * (K ? K.gasto : 1) * dt / (K ? K.dura : 1));
    if (tb && !(st.surf === 'impulso' && st.mode !== 1)) st.v = move(st.v, T.vTurbo, T.turboAccel * (K ? K.empuje : 1) * dt);
    else if (st.mode !== 1 && st.surf === 'impulso' && st.ground >= 0) st.v = move(st.v, Math.max(T.vBoost, st.v), T.boostAccel * dt);
    else if (st.mode !== 1 && st.surf === 'freno' && st.ground >= 0 && st.v > T.vBrake) st.v = move(st.v, T.vBrake, T.brakeDecel * dt);
    else st.v = move(st.v, st.thr, (st.v > st.thr ? (st.v > T.vSoft && inp.thr >= 0 ? T.boostDecay : T.thrustDown) : st.sale ? T.sale : T.follow) * dt);
  } else {
    st.turbo = false; st.v -= (T.vMax / T.emptyTime) * dt;
    if (st.v < 3) { st.v = 0; st.dead = 3; return; }
  }

  // --- rumbo: se fija al tocar o despegar; luego, solo un 10 % de corrección
  const want = inp.dir * T.latV, suelto = Math.max(T.looseMin, 1 - Math.max(0, st.v - T.vSoft - 5) * T.loose), grip = K && K.suelto < 1 ? 1 - (1 - suelto) * K.suelto : suelto, latG = (want ? T.latAccel : T.latRelease) * grip, latA = T.latAir * grip;
  if (st.mode === 0) {
    const frost = st.surf === 'escarcha';
    st.vx = move(st.vx, want, (frost ? (inp.dir ? T.frostAccel : T.frostRelease) : latG) * dt);
    st.commitVx = st.vx;
  } else {
    st.commitT += dt;
    if (st.commitT <= T.commitTime) {
      const frost = st.mode === 2 && st.surf === 'escarcha';
      st.commitVx = move(st.commitVx, want, (frost ? (inp.dir ? T.frostAccel : T.frostRelease) : latA) * dt); st.vx = st.commitVx;
    } else st.vx = move(st.vx, st.commitVx + want * T.airCorrection, 30 * dt);
  }
  let wx = 0;
  if (st.mode === 1) for (const w of lv.winds) if (st.s > w.s0 && st.s < w.s1) wx = w.vx;

  const prevS = st.s, prevY = st.y;
  st.s += st.v * dt; st.x += (st.vx + wx) * dt;

  // --- disparadores de llegada
  const idx = lv.bIndex[Math.floor(st.s / BUCKET)];

  // --- vertical
  if (st.mode === 0) {
    const sp = support(lv, st, T.stepUp, 0.5);
    if (sp.frac > 0) {
      const slopeV = sp.slope * st.v + sp.bvy; st.y = sp.top; st.vy = slopeV; st.x += sp.bvx * dt; st.support = sp.frac;
      setGround(lv, st, sp.id, ev);
      if (sp.frac < T.supportHold) {
        if (st.tiltT === 0) ev?.push({ t: 'tilt', side: sp.side });
        st.tiltT += dt; st.tiltSide = sp.side;
      } else { st.tiltT = 0; st.tiltSide = 0; }
      if (pressed) doJump(st, 0, slopeV, ev);
      else if (st.tiltT > T.tiltTime) { st.mode = 1; st.airT = 0; st.commitT = 9; st.coyote = 0; st.jumped = false; st.commitVx = st.vx = sp.side * Math.max(5, Math.abs(st.vx)); st.slip = true; st.ground = -1; st.chain = 0; }
    } else { st.mode = 1; st.airT = 0; st.commitT = 9; st.coyote = T.coyote; st.jumped = false; st.ground = -1; st.jumpT = 9; st.tiltT = 0; }
  } else {
    const vy0 = st.vy; st.vy -= g * dt; st.y += (vy0 + st.vy) * 0.5 * dt; st.airT += dt; st.jumpT += dt;
    if (st.mode === 2) {
      st.bt += dt;
      if (pressed) { const k = Math.min(1, st.bt / st.bdur); let q = 4 * k * (1 - k); if (assist) q = Math.min(1, q * 1.5); if (K && K.rebote > 1) q = Math.min(1, q * K.rebote); doJump(st, q, 0, ev); }
      else if (st.bt > st.bdur + 0.02) { st.mode = 1; st.coyote = 0; st.jumped = true; st.chain = 0; }
    } else {
      if (st.coyote > 0) { if (pressed) { st.vy = 0; doJump(st, 0, 0, ev); } st.coyote -= dt; }
      else if (K && pressed) saltaEnAire(st, st.vy < 0 && support(lv, st, 0, -st.vy * 0.13).frac > 0, ev);
      if (released && st.cut && st.jumpT < T.cutTime && st.vy > 0) st.vy *= T.cutFactor;
    }
    if (st.vy < T.stepUp / dt) {
      const sp = support(lv, st, T.stepUp + Math.max(0, -st.vy) * dt, 0);
      if (sp.frac > (st.slip ? T.supportHold : 0) && sp.id >= 0) {
        const slopeV = sp.slope * st.v + sp.bvy, fall = slopeV - st.vy;
        if (fall > 0 && (prevY >= sp.top - T.stepUp - Math.abs(slopeV) * dt - 0.02)) {
          const wasBounce = st.mode === 2;
          st.y = sp.top; st.support = sp.frac; st.slip = false; st.tiltT = 0; st.commitT = 0; st.commitVx = st.vx;
          setGround(lv, st, sp.id, ev);
          if (!wasBounce && st.airT > T.bigAir && sp.frac > 0.95) { st.fuel = Math.min(T.tank, st.fuel + T.bigLandFuel); ev?.push({ t: 'bigland', air: st.airT }); }
          if (!wasBounce) ev?.push({ t: 'land', v: fall, surf: st.surf, id: sp.id });
          const res = st.surf === 'resonante';
          if (!wasBounce && fall > T.minBounceFall && st.surf !== 'iman' && st.surf !== 'freno') {
            const e = res ? T.bounceEResonant : T.bounceE;
            st.mode = 2; st.bt = 0; st.impact = fall; st.resonant = res; st.vy = e * fall + Math.max(0, slopeV); st.bdur = (2 * e * fall) / g;
          } else { st.mode = 0; st.vy = slopeV; st.impact = 0; if (wasBounce) st.chain = 0; }
          // mantener pulsado, o pulsar hasta 30 ms antes: salto normal sin premio
          if (inp.jump || st.pressAge <= T.earlyBuffer) { doJump(st, 0, slopeV, ev); st.cut = false; } // soltar tras un salto mantenido no lo recorta
        }
      }
    }
  }

  // --- choques con sólidos
  if (idx) {
    for (let i = 0; i < idx.length; i++) {
      const b = lv.blocks[idx[i]];
      if (b.trigger?.type === 'arrive' && st.s > b.s0 - (b.trigger.dist ?? 120) && markOf(st, b.id) < 0) { st.marks = [...st.marks, [b.id, st.t]]; ev?.push({ t: 'arrive', id: b.id }); }
      if (st.s + T.hitHalfL < b.s0 || prevS - T.hitHalfL > b.s1 || st.rotos?.includes(b.id)) continue;
      let ox = 0, oy = 0;
      if (b.motion || b.trigger) { const o = blockOffset(lv, st, b); if (o.gone) continue; ox = o.x; oy = o.y; }
      const top = topAt(b, st.s) + oy, bot = Math.min(b.y0, b.y1) - b.th + oy, x0 = b.x0 + ox, x1 = b.x1 + ox;
      const vert = st.y + T.stepUp < top && st.y + T.hitH > bot;
      const pen = Math.min(st.x + T.hitHalfW - x0, x1 - (st.x - T.hitHalfW));
      if (vert && pen > 0) {
        const roofPen = st.y + T.hitH - bot;
        if (roofPen < 0.45 && st.y >= prevY - 0.02) { st.y -= roofPen; if (st.vy > 0) st.vy = 0; hurt(st, 0, ev); continue; }
        const fresh = prevS + T.hitHalfL <= b.s0 + 0.01 || (b.motion?.shape === 'press');
        if ((fresh && pen > T.cornerForgive) || pen > 1.5) { if (st.v > T.crashV) { if (K && embiste(lv, st, b, ev)) continue; st.dead = 1; ev?.push({ t: 'crash' }); return; } st.v = 0; st.s = Math.min(st.s, b.s0 - T.hitHalfL); continue; }
        const side = st.x < (x0 + x1) / 2 ? 1 : -1; st.x -= side * pen;
        if (st.vx * side > 0) { st.vx = 0; st.commitVx = 0; }
        hurt(st, side, ev); if (st.dead) return;
      } else if (vert && pen > -1 && pen <= 0 && prevS - T.hitHalfL <= b.s1 && st.s - T.hitHalfL > b.s1 && b.role !== 'floor') near(st, st.x < x0 ? 1 : -1, ev);
    }
  }
  // --- aspas
  const bl = lv.bladeIndex[Math.floor(st.s / BUCKET)];
  if (bl) for (let i = 0; i < bl.length; i++) {
    const b = lv.blades[bl[i]];
    if (Math.abs(st.s - b.s) < T.hitHalfL + 0.4 && !st.rotos?.includes(-1 - b.id) && bladeHit(b, st, lv.bpm)) { if (K && embiste(lv, st, null, ev, b.id)) continue; st.dead = 1; ev?.push({ t: 'crash' }); return; }
    if (prevS <= b.s + 3 && st.s > b.s + 3 && Math.hypot(st.x - b.x, st.y - b.y) < b.r1) near(st, 0, ev);
  }
  // --- celdas
  const cl = lv.cellIndex[Math.floor(st.s / BUCKET)];
  if (cl) for (let i = 0; i < cl.length; i++) {
    const c = lv.cells[cl[i]];
    if (Math.abs(st.s - c.s) < 3 && Math.abs(st.x - c.x) < 2.8 + (K ? K.iman : 0) && Math.abs(st.y + 0.6 - c.y) < 2 + (K ? K.iman * 0.6 : 0) && !st.cells.includes(c.id)) {
      st.cells = [...st.cells, c.id]; st.fuel = Math.min(T.tank, st.fuel + T.cellFuel); st.shield = Math.min(tope(st), st.shield + 1);
      if (st.fuel > 25) st.lowWarned = false; ev?.push({ t: 'cell', id: c.id });
    }
  }
  // --- brasa
  if (st.mode === 0 && st.surf === 'brasa') { st.emberT += dt; if (st.emberT > T.emberEvery) { st.emberT = 0; st.grazeCd = 0; ev?.push({ t: 'ember' }); hurt(st, 0, ev); if (st.dead) return; } }
  else if (st.mode === 1) st.emberT = Math.max(0, st.emberT - dt);

  if (st.y < lv.killY[Math.min(lv.killY.length - 1, Math.floor(st.s / BUCKET))]) { if (K && rescata(lv, st, ev)) return; st.dead = 2; ev?.push({ t: 'fall' }); return; }
  if (st.s >= lv.length) { st.done = true; ev?.push({ t: 'finish' }); }
}

function setGround(lv: Level, st: State, id: number, ev: SimEvent[] | null) {
  const b = lv.blocks[id];
  if (st.ground !== id) {
    if (b.surf === 'impulso' && st.surf !== 'impulso') ev?.push({ t: 'boost' }); if (b.surf === 'freno' && st.surf !== 'freno') ev?.push({ t: 'brake' });
    st.ground = id; st.surf = b.surf; if (b.atajo || st.atajo > 0) ruta(lv, st, b, ev);
    if (b.trigger?.type === 'collapse' && markOf(st, id) < 0) { st.marks = [...st.marks, [id, st.t]]; ev?.push(b.surf === 'cristal' ? { t: 'shatter', id } : { t: 'collapse', id }); }
  }
}
/** Por qué ruta se va. Solo avisa. */
function ruta(lv: Level, st: State, b: Block, ev: SimEvent[] | null) {
  if (!b.atajo) { st.atajo = 0; return; } const a = lv.atajos[b.atajo - 1]; if (b.s1 <= a.k + 0.1) return;
  if (Math.abs(st.atajo) !== a.id) { st.atajo = a.id; ev?.push({ t: 'atajo', id: a.id, fin: false }); }
  if (st.atajo > 0 && b.id === a.fin) { st.atajo = -a.id; ev?.push({ t: 'atajo', id: a.id, fin: true }); }
}
function hurt(st: State, side: number, ev: SimEvent[] | null) {
  if (st.grazeCd > 0 || st.slip) return;
  st.grazeCd = T.grazeCooldown; st.shield--; if (st.kit) st.regen = 0; ev?.push({ t: 'graze', side });
  if (st.shield < 0) { st.shield = 0; st.dead = 1; ev?.push({ t: 'crash' }); }
}
function near(st: State, side: number, ev: SimEvent[] | null) {
  st.nears++; st.fuel = Math.min(T.tank, st.fuel + T.nearFuel); ev?.push({ t: 'near', side });
}
