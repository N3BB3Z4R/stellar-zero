// Turns the game's ship state into what the engine should be doing: revs, throttle, fuel health.
import type { AudioEvent, ShipAudio } from './audio.ts';
import type { ShipParams } from './worklet.ts';
import { clamp } from './util.ts';

export const IDLE = 900, REDLINE = 3400;

export class Drive {
  private rpm = IDLE;
  private load = 0;
  private air = 0;
  private dip = 0;
  private blip = 0;
  private speed = 0;
  private steer = 0;

  note(e: AudioEvent): void {
    if (e.t === 'land') { this.dip = clamp(e.v / 25, 0.15, 1); this.blip = 0; }
    else if (e.t === 'jump' && e.q > 0.3) this.blip = e.q;
  }

  update(s: ShipAudio, dt: number): ShipParams {
    dt = clamp(dt, 0, 0.1);
    const k = (tau: number): number => 1 - Math.exp(-dt / tau);
    const speed = clamp(s.speed, 0, 100);
    this.speed += (speed - this.speed) * k(0.06);
    this.air += ((s.airborne ? clamp(s.airTime / 0.25, 0, 1) : 0) - this.air) * k(0.08);
    this.dip *= Math.exp(-dt / 0.16);
    this.blip *= Math.exp(-dt / 0.13);
    let target = IDLE + (REDLINE - IDLE) * Math.pow(this.speed / 100, 0.85) + 160 * clamp(s.boost, 0, 1);
    target *= 1 + 0.24 * this.air;
    target += 380 * this.blip;
    target *= 1 - 0.3 * this.dip;
    this.rpm += (target - this.rpm) * k(s.airborne ? 0.12 : 0.07);
    const load = clamp(s.load + 0.35 * s.boost + 0.6 * this.blip - 0.5 * this.air * (1 - s.load) - 0.4 * this.dip, 0, 1);
    this.load += (load - this.load) * k(0.05);
    this.steer += (clamp((s.vx || 0) / 15, -1, 1) - this.steer) * k(0.12);
    return {
      rpm: this.rpm, load: this.load, health: s.alive ? clamp(s.fuel, 0, 1) : 0, speed: this.speed,
      boost: clamp(s.boost, 0, 1), air: this.air, alive: s.alive, steer: this.steer, choke: clamp(this.dip, 0, 1),
    };
  }
}
