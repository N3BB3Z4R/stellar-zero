// Cuánto dura cada fotograma. El navegador da la hora de la pantalla redondeada o con algo de temblor, y a cien metros por segundo un milisegundo son diez centímetros de más o de menos. Aquí cada fotograma dura lo que dura la pantalla, y lo que sobra o falta se devuelve poco a poco: a la larga, el reloj es el mismo.
export class Compas {
  /** Lo que tarda la pantalla en refrescar, en segundos. */ paso = 0; private h: number[] = []; private debe = 0; private n = 0;
  limpia() { this.debe = 0; }
  pon(real: number) {
    if (!(real > 0) || real > 0.1) { this.debe = 0; return Math.max(0, real); }
    this.h[this.n++ % 60] = real; if (this.h.length < 12) return real;
    if (!this.paso || this.n % 12 === 0) { const o = [...this.h].sort((a, b) => a - b), m = o[o.length >> 1]!, c = o.filter((x) => Math.abs(x - m) < m * 0.2); this.paso = c.reduce((a, b) => a + b, 0) / c.length; }
    const p = this.paso, k = Math.round(real / p), d = k >= 1 && k <= 4 && Math.abs(real - k * p) < 0.35 * p ? k * p : real; this.debe += real - d;
    // deuda pequeña, sin que se note; grande (la pantalla ha cambiado de ritmo), en unos fotogramas
    const t = Math.abs(this.debe) < 0.6 * p ? 0.02 * p : 0.25 * p, c = Math.max(-t, Math.min(t, this.debe * 0.1)); this.debe -= c; return d + c;
  }
}
