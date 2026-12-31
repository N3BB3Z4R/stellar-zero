// En qué taller cae la primera fusión, jugando sobre el papel: puertas, soldaduras y cartas con las reglas de verdad. Uso: node tools/bot/fusiones.ts [partidas]
//   va a por ella: coge siempre la mitad que le falta · sin pensar: coge al azar
import { FUSION, FUSIONES, esFusion, funde, mitad } from '../../src/run/fusion.ts';
import { DE_CAUDILLO, type Equipo, type ModId, abiertas, candidata, cartasDe, maximo, nivel, pareja, tiradas } from '../../src/run/mods.ts';
const N = +(process.argv[2] ?? 4000), DE = FUSIONES.flatMap((f) => [...FUSION[f]]);
/** Soldaduras por mapa: una cada 25-30 s al principio y cada 40 después, con mapas de unos 80 s. */
const SUELDA = [2, 2, 2, 2, 2, 2];
for (const [nombre, quiere] of [['va a por ella', true], ['sin pensar', false]] as const) for (const puntos of [0, 63]) {
  const cae: number[] = []; for (let p = 0; p < N; p++) {
    let e: Equipo = {}, orden: ModId[] = [], fue = 9, otras = tiradas(7); const hay = abiertas(puntos, DE_CAUDILLO), r = Math.random;
    const sube = (m: ModId) => { e = { ...e, [m]: Math.min(maximo(m), nivel(e, m) + 1) }; orden = [...orden.filter((q) => q !== m), m]; }, nota = (m: ModId) => (!quiere ? r() : esFusion(m) ? 9 : mitad(e, m) ? 5 + nivel(e, m) : DE.includes(m) && hay.includes(FUSION[FUSIONES.find((f) => FUSION[f].includes(m))!].find((o) => o !== m)!) ? 2 + nivel(e, m) : r()), mejor = (l: ModId[]) => [...l].sort((a, b) => nota(b) - nota(a))[0]!;
    for (let t = 0; t < 6 && fue === 9; t++) {
      for (let k = 0; k < (t ? 1 : 2); k++) sube(mejor(pareja(e, r, !t && !k, hay))); for (let k = 0; k < SUELDA[t]!; k++) { const m = candidata(e, orden); if (m) sube(m); }
      let l = cartasDe(e, r, [], hay); if (quiere && otras && !l.some((m) => esFusion(m) || mitad(e, m))) { otras--; l = cartasDe(e, r, l, hay); } const m = mejor(l); if (esFusion(m)) { fue = t; e = funde(e, m); } else sube(m);
    } cae.push(fue);
  }
  console.log(`${nombre}, ${puntos} puntos:`, [0, 1, 2, 3, 4, 5].map((t) => `taller ${t + 1}: ${((cae.filter((q) => q <= t).length / N) * 100).toFixed(0)} %`).join(' · '));
}
