// La caza en los mapas sueltos: la Cosechadora alcanza a quien suelta el gas y se queda por debajo del ritmo mínimo. Por encima solo asusta, así que no toca el tiempo de nadie que corra. En La Huida manda huida.ts.
import type { State } from '../sim/types.ts';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Ritmo mínimo en m/s: 250 en el panel. El crucero son 360 y lo más despacio que va la nave, 180. */
export const MINIMO = 250 / 6;
/** La boca va 13 m por delante del centro de la máquina; con los dientes a `TOCA` del centro ya te tiene. */
export const MORRO = 13, TOCA = 13.8, TOPE = 22;
/** Su sitio según tu velocidad media: de 26 m, con la boca rozándote, a 147. De ahí no pasa si no estás por debajo del mínimo. */
export const sitio = (media: number) => (media < 60 ? 26 + clamp((media - 40) / 20, 0, 1) * 36 : 62 + clamp((media - 60) / 28, 0, 1) * 85);
/** Cuenta el gas que tú llevas, no lo que te frenan las bandas del mapa; sin combustible, la velocidad que te queda. */
export const brio = (st: State) => (st.fuel > 0 ? Math.max(st.thr, st.v) : st.v);
/** Metros que gana hacia ti: despacio, y más deprisa en cada mundo. Al volver a correr los pierde mucho antes de lo que los ganó; en túneles y bucles no cabe. */
export const gana = (m: number, r: number, mundo: number, cabe: boolean, dt: number) => clamp(m + (!cabe ? -12 : r < MINIMO ? (MINIMO - r) * (0.18 + mundo * 0.018) : -3 - (r - MINIMO) * 0.6) * dt, 0, TOPE);
/** Te coge si la tienes encima y sigues sin pisar: quien acelera a tiempo se escapa, aunque sea por los pelos. */
export const muerde = (d: number, m: number, r: number) => r < MINIMO && m > 12 && d < TOCA;
