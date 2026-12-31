// La resolución que baja sola en «Móvil»: qué escalón toca según lo que tarda el teléfono de verdad. Solo cuentas, sin nada del motor, para poder probarlas (tools/test/baja.test.ts).
/** Parte de la altura a la que se calcula la escena, de más a menos. */
export const ESCALONES = [1, 0.85, 0.7, 0.55] as const;
/** Por encima de esto (ms) ya se pierde más de un fotograma de cada diez a 60. */ const LENTO = 18.5;
/** 45 por segundo: peor que esto se nota menos ir a 30 iguales. */ const SALTOS = 22.2;
/** Lo mínimo que se espera a 30 firmes (ms): deja 4 de margen porque el aviso de pantalla no llega clavado. */ export const PASO30 = 1000 / 30 - 4;

/** Junta intervalos y cada segundo da el típico, en ms. La mediana va sobre tandas de cuatro: con la pantalla a 60, un teléfono que no llega alterna 16 y 33, y la mediana de los sueltos diría 16. */
export class Ritmo {
  private t: number[] = []; private a = 0; private n = 0; private suma = 0;
  limpia() { this.t.length = 0; this.a = this.n = this.suma = 0; }
  /** `dt` en segundos. Devuelve 0 mientras no hay un segundo entero. */
  pon(dt: number): number {
    if (dt > 0.25) { this.limpia(); return 0; } // un parón (aviso, otra pestaña) no es lentitud
    this.a += dt; this.suma += dt; if (++this.n === 4) { this.t.push(this.a / 4); this.a = this.n = 0; }
    if (this.suma < 1 || this.t.length < 3) return 0; const o = this.t.sort((x, y) => x - y), m = o[o.length >> 1]! * 1000; this.limpia(); return m;
  }
}

/** El estado: escalón y si va a 30 firmes. Las esperas, en segundos de carrera, se doblan cada vez que un intento falla: así no oscila. */
export class Baja {
  i = 0; firme = false;
  private mal = 0; private bien = 0; private asienta = 0;
  /** Lo que tardaba antes de bajar, para saber si ha servido. */ private antes = 0;
  /** Intento en curso (subir un escalón o soltar los 30) y lo que le queda. */ private intento: '' | 'sube' | 'suelta' = ''; private queda = 0;
  private noBaja = 0; private noSube = 0; private atado = 0; private pB = 20; private pS = 20; private p30 = 30;
  /** Otro mapa: se conserva la nitidez que ya valía y se vuelve a mirar todo lo demás. */ nuevo() { const i = this.i; Object.assign(this, new Baja()); this.i = i; }
  get k(): number { return ESCALONES[this.i]!; }
  private cambia(i: number) { this.i = i; this.asienta = 1; this.mal = this.bien = 0; }
  private ata() { this.firme = true; this.atado = this.p30; this.p30 *= 2; this.mal = this.bien = 0; this.intento = ''; }
  /** Un segundo más, con su intervalo típico en ms. */
  paso(ms: number) {
    if (this.noBaja) this.noBaja--; if (this.noSube) this.noSube--;
    if (this.asienta) { this.asienta--; return; } // el segundo del cambio trae el tirón del propio cambio
    if (this.firme) { if (--this.atado <= 0) { this.firme = false; this.asienta = 1; this.intento = 'suelta'; this.queda = 4; } return; }
    if (this.antes) { const a = this.antes; this.antes = 0; if (ms > LENTO && ms > a * 0.95) { this.noBaja = this.pB; this.pB *= 2; this.cambia(this.i - 1); this.mal = 1; return; } } // no son los píxeles: se devuelve la nitidez
    if (ms <= LENTO) { this.mal = 0; if (this.intento && --this.queda <= 0) this.intento = ''; if (++this.bien >= 15 && this.i && !this.noSube && !this.intento) { this.cambia(this.i - 1); this.intento = 'sube'; this.queda = 4; } return; }
    this.bien = 0; this.mal++;
    if (this.intento === 'sube') { this.intento = ''; this.noSube = this.pS; this.pS *= 2; this.cambia(this.i + 1); return; }
    if (this.mal < 2) return; // un segundo malo suelto no dice nada, tampoco al soltar los 30
    if (this.intento === 'suelta' && ms > SALTOS) { this.ata(); return; }
    if (this.i < ESCALONES.length - 1 && !this.noBaja) { this.antes = ms; this.cambia(this.i + 1); } else if (ms > SALTOS) this.ata();
  }
}
