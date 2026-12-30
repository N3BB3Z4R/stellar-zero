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
  turboDrain: 5, turboAccel: 45, /** por debajo de esta velocidad el turbo no prende: primero se acelera. Se mira al leer los mandos (game.ts), no en la física */ turboDesde: 20, bigAir: 1.5, bigLandFuel: 3,
  tank: 100, drain: 1, drainFast: 0.15, cellFuel: 25, nearFuel: 1, emptyTime: 4, shield: 100, emberEvery: 0.7, grazeCooldown: 1, /** lo que quita un golpe normal y uno gordo; una placa es un cuarto */ golpe: 25, golpeGordo: 50, placa: 25, /** segundos sin daño hasta empezar a recuperarse, cada cuánto vuelve una placa, lo que tarda en subir y hasta dónde llega solo */ calma: 6, placaCada: 3, placaSube: 1, solo: 50, /** lo que da por segundo la franja azul */ franja: 50,
  // choque: un 15 % menor que la nave visible
  // manejo nuevo (Level.perfil): lo que se ve en la pista, cuestas, crestas y curvas, se nota. Ver tools/ref/plan/MANEJO.md
  m2Limpio: 0.15, m2Labio: 0.9, m2LabioV: 0.8, m2Coyote: 0.1, m2Antes: 0.1, m2Corta: 0.45, m2Aire: 0.35, m2AireA: 60, /** a partir de este rato en el aire, y en 0,4 s, la flecha vuelve a mandar del todo: en un vuelo largo se elige dónde caer */ m2Vuelo: 0.9,
  m2Cae: 5, /** el aire frena lo que sobra sobre el gas, cada vez más: en una cuesta de 20° a fondo no se pasa de unos 135 */ m2Viento: 0.015, m2Motor: 125, m2Cuesta: 1, m2Baja: 2, m2BajaMax: 10, m2Curva: 0.2, m2CurvaMax: 9, m2LatPierde: 0.14, m2LatMin: 7.5,
  m2Boost: 130, m2Gasto: 3.75, m2Q: 0.85, m2Rebote: 5, m2Racha: 8, m2DerV: 55, m2DerCae: 6, m2DerCurva: 0.0017,
  // el mar de Marejada (ola.ts): centro bueno del salto tras el pulso, segundos que bajan la nota a cero, cuánto antes del pulso se clava el borde del hueco y cuántas olas se ven venir
  olaCentro: 0.03, olaNota: 0.44, /** la nota en las grandes, donde el golpe es la cresta */ olaNotaG: 0.8, /** parte de la cuesta de las grandes que se nota en la velocidad */ olaCuesta: 0.4, olaFija: 0.35, olaVista: 2,
  // bajo el agua: gravedad, metros que dura el paso, lo que se notan las cuestas, aceleración de lado en vuelo e impulso de un aro
  aguaG: 14, aguaPaso: 50, aguaCuesta: 0.35, aguaLat: 150, aroV: 17,
  // ola de lado: metro en que empieza la pista y segundos que empuja; y m/s que tira una cubierta por cada unidad de seno
  barreBorde: 17, barreDura: 1.1, cubiertaTira: 38,
  // el tubo (tubo.ts): velocidad con que se pasa por el centro al cruzar, nota del rebote que lo consigue, metros que les faltan a los demás saltos para llegar a él y parte del vuelo, al salir y al posarse, en que la imagen aún no gira
  tuboCentro: 11, tuboNota: 0.75, tuboFalta: 3.9, tuboGira: 0.05,
  // de lado dentro del tubo: por cuánto se multiplica la velocidad, con cuánta calma se pasa de `latV` (un toque corto sigue siendo fino; mantener acelera) y cuánto manda la flecha en el aire
  tuboLat: 1.75, tuboLatSube: 70, tuboAire: 0.6,
  // la rama que se dobla (rama.ts): segundos que tarda en hundirse y volver, metros que baja rodando y como mucho, metros más por cada m/s de caída; margen de la nota entera a cada lado del final y segundos, antes y después, en que baja a cero; lo que lanza una hoja
  ramaDura: 1.2, ramaPoco: 3.5, ramaMucho: 7, ramaCaida: 0.2, ramaClava: 0.12, ramaAntes: 0.36, ramaTarde: 0.32, ramaHoja: 22,
  // el cráter (crater.ts): velocidad que pide la pared abajo y en el borde, con cuánta fuerza y cuánto se pierde sin ella; mando de lado; peso hacia el fondo, empuje de la curva y roce del vaivén; bote al caer dentro
  craterV0: 76, craterV1: 140, craterA: 44, craterCae: 5, craterLat: 23, craterPeso: 30, craterCurva: 0.5, craterRoza: 1.5, craterAire: 0.35, craterBote: 0.16, craterVuela: 11, craterBoca: 12, /** segundos que sube como mucho quien sale de un cráter, y lo que tarda en perder lo que lleve de más */ craterSale: 1.27, craterSuelta: 0.1,
  // nieve (nieve.ts): lo que multiplican al gas la honda, el surco y el hielo; lo que sale el salto en la honda (un 15 % menos de alto); el muelle del surco, su tope en m/s y la parte que se suelta con la flecha; y el agarre de lado en el hielo, al empujar y al soltar
  nieveV: 0.88, surcoV: 1.1, hieloV: 1.08, nieveSalta: 0.922, surcoMuelle: 3, surcoTira: 5, surcoSuelta: 0.75, hieloEmpuja: 0.5, hieloSuelta: 1 / 3,
  hitHalfW: 1.7, hitHalfL: 2.1, hitH: 1.0, stepUp: 0.6, crashV: 25, cornerForgive: 0.7,
};
export type Tuning = typeof T;
export const SURFACES = ['normal', 'impulso', 'escarcha', 'iman', 'resonante', 'brasa', 'cristal', 'freno', 'escudo', 'nieve', 'hielo'] as const;
