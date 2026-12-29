/** Todos los valores de física del juego viven aquí. El panel de ajuste (tecla F2) los edita en vivo. */
export const T = {
  dt: 1 / 120,
  // salto y rebote
  jumpV: 15, bounceE: 0.42, bounceEResonant: 0.84, chainGain: 0.35, chainGainResonant: 0.5,
  minBounceFall: 4, earlyBuffer: 0.03, cutTime: 0.15, cutFactor: 0.6, coyote: 0.06,
  // lateral: el mando responde seco (0,055 s) y el peso lo pone el casco al inclinarse (ship.ts). Con 240/230 el bot ya fallaba 1 nivel, con 210/200 cinco y con 150/88 ocho
  latV: 15, latAccel: 270, latRelease: 270, latAir: 270, commitTime: 0.12, airCorrection: 0.1, frostAccel: 26, frostRelease: 7,
  // borde
  shipHalf: 2, supportHold: 0.5, tiltTime: 0.15,
  // velocidad
  vMin: 30, vCruise: 60, vMax: 110, vSoft: 80, vBoost: 100, vTurbo: 135, thrustUp: 24, thrustTop: 14, loose: 0.018, looseMin: 0.22, thrustDown: 34, follow: 40, /** lo que tira al reaparecer */ sale: 14, boostAccel: 70, boostDecay: 12, vBrake: 32, brakeDecel: 62,
  // por encima de vSoft la nave se vuelve nerviosa: cada m/s de más quita agarre lateral (loose) hasta looseMin
  // combustible y escudo
  turboDrain: 5, turboAccel: 45, bigAir: 1.5, bigLandFuel: 3,
  tank: 100, drain: 1, drainFast: 0.15, cellFuel: 25, nearFuel: 1, emptyTime: 4, shield: 3, emberEvery: 0.7, grazeCooldown: 0.6,
  // choque: un 15 % menor que la nave visible
  hitHalfW: 1.7, hitHalfL: 2.1, hitH: 1.0, stepUp: 0.6, crashV: 25, cornerForgive: 0.7,
};
export type Tuning = typeof T;
export const SURFACES = ['normal', 'impulso', 'escarcha', 'iman', 'resonante', 'brasa', 'cristal', 'freno'] as const;
