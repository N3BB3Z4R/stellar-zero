// El movimiento que se ve: la física manda, y esto quita los cortes en seco al dibujarla. Nada de aquí vuelve a la física. Todo es exacto a cualquier ritmo de fotogramas.
export interface M { x: number; v: number }
const C = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** Muelle sin rebote hacia `to`. */
export const muelle = (o: M, to: number, w: number, dt: number) => { const e = Math.exp(-w * dt), d = o.x - to, q = (o.v + w * d) * dt; o.x = to + (d + q) * e; o.v = (o.v - w * q) * e; return o.x; };
/** El mismo muelle tras algo que se mueve a `u`: arranca y para con suavidad y, ya en marcha, va detrás solo `2(1-a)u/w`. Con a ≤ 0,5 no se pasa al parar. `to` es el sitio al acabar el fotograma. */
export const sigue = (o: M, to: number, u: number, w: number, a: number, dt: number) => { const l = (2 * (1 - a) * u) / w, z = { x: o.x - (to - u * dt - l), v: o.v - u }; muelle(z, 0, w, dt); o.x = to - l + z.x; o.v = u + z.v; return o.x; };
/** Muelle con peso: `z` 1 no rebota, 0,7 se pasa un poco. A pasos cortos para que dé igual el ritmo. */
export const pesa = (o: M, to: number, w: number, z: number, dt: number) => { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { o.v += (w * w * (to - o.x) - 2 * z * w * o.v) * h; o.x += o.v * h; } return o.x; };
/** Tope blando: cerca de cero no toca nada y nunca pasa de `m`. */
export const blando = (x: number, m: number) => m * Math.tanh(x / m);

/** Amortiguación vertical. La física para la caída en un paso; el casco la reparte: poco antes de tocar se apoya en su propio colchón y se asienta después, sin golpe ni rebote. */
export class Colchon {
  /** Metros que se dibuja por encima (o por debajo) de donde está. */ o: M = { x: 0, v: 0 }; /** Pendiente por la que rueda, en metros por metro. */ cuesta: M = { x: 0, v: 0 };
  private y = 0; private s = 0; private vy = 0; private hay = 0;
  limpia() { this.o.x = this.o.v = this.cuesta.x = this.cuesta.v = 0; this.hay = 0; }
  /** Le cambian el sitio sin que se mueva (la vuelta del caudillo): sigue como iba. */ pasa(ds: number, dy: number) { this.s += ds; this.y += dy; }
  /** `falta`: segundos hasta tocar suelo, o 0 si no se sabe. */
  pon(s: number, y: number, suelo: boolean, falta: number, dt: number) {
    if (dt < 1e-4) return this.o.x; const vy = (y - this.y) / dt, ds = s - this.s, corte = vy - this.vy; this.y = y; this.s = s; this.vy = vy; if (Math.abs(vy) > 90 || ds < -1 || ds > 40) { this.limpia(); return 0; } if (this.hay < 2) { this.hay++; return this.o.x; }
    muelle(this.cuesta, suelo && ds > 0.02 ? C((vy * dt) / ds, -0.35, 0.35) : 0, 11, dt);
    // lo que cambia de golpe y no es la gravedad: al caer se absorbe entero; al subir, la mitad, para que el salto siga siendo inmediato
    const c = corte - C(corte, -1.4, 1.4); this.o.v -= c * (c > 0 && vy > 2 ? 0.5 : 1);
    if (falta > 0 && falta < 0.12 && vy < -3) { const v = Math.min(12, -vy * 0.5) * (1 - falta / 0.12); this.o.v = Math.max(this.o.v, v); this.o.x += this.o.v * dt; } else muelle(this.o, 0, 15, dt);
    this.o.x = C(this.o.x, -0.6, 0.9); return this.o.x;
  }
}
