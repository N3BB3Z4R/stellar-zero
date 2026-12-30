// La muestra de la luna (?nivel=40) va con la primera hora de su mundo, la mañana de sombras largas: por su número le tocaría la segunda, a oscuras.
import type { Propio, Sitio } from '../render/propio.ts';
import { lookOf } from '../render/worlds.ts';
const monta: Propio = () => {};
export default monta;
export const sitio: Sitio = { look: lookOf(12, 0) };
