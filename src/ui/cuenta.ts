/** Lo que una vuelta cuenta además del tiempo. Se mira desde la vista: ni la simulación ni el reloj lo leen. */
export class Cuenta {
  derribos = 0;
  /** Atajos completados desde la salida, por su número: repetir uno tras reaparecer no suma. */ atajos = new Set<number>();
  /** Lo más cerca que ha estado la fauce, en metros; sin valor si no ha llegado a salir. */ cerca: number | undefined = undefined;
  cero(): void { this.derribos = 0; this.atajos.clear(); this.cerca = undefined; }
  fauce(d: number): void { if (this.cerca === undefined || d < this.cerca) this.cerca = d; }
}

/** Medalla que vale un tiempo con los cortes de ahora (3 oro, 2 plata, 1 bronce), sin bajar nunca de la que ya se tiene. */
export const merecida = (time: number, cortes: readonly [number, number, number], tiene: number): 0 | 1 | 2 | 3 | 4 => Math.max(tiene, time <= cortes[0] ? 3 : time <= cortes[1] ? 2 : time <= cortes[2] ? 1 : 0) as 0 | 1 | 2 | 3 | 4;

/** Medalla siguiente a la que ya se tiene (1 bronce, 2 plata, 3 oro), su corte `c` y los segundos `d` que hay que quitarle al tiempo; nada si no queda ninguna por delante.
 *  Una marca de cuando los cortes eran otros puede bajar ya del de ahora sin tener la medalla: entonces `d` es 0 y basta una vuelta limpia por debajo de `c`. */
export function falta(time: number, cortes: readonly [number, number, number], tiene: number): { m: 1 | 2 | 3; d: number; c: number } | null {
  for (const m of [3, 2, 1] as const) { const c = cortes[3 - m]!; if (m > tiene && time <= c) return { m, d: 0, c }; }
  for (const m of [1, 2, 3] as const) { const c = cortes[3 - m]!; if (m > tiene && time > c) return { m, d: Math.ceil((time - c) * 100 - 1e-6) / 100, c }; }
  return null;
}
