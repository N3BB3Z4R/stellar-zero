// Lo que le pasa a la chapa: cantos pelados, polvo del mundo, calor en las toberas, forros de freno, rebote de la pista, fogonazos y heridas. Solo cuentas de sombreador: ni una textura ni una luz más.
import * as TSL from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FORRO, PETALO, PLACA } from './piezas.ts';
import { shared } from './shared.ts';
const { Fn, abs, atan, clamp, dot, float, floor, fract, length, max, mix, normalLocal, normalize, pow, sin, smoothstep, step, time, vec2, vec3, vec4 } = TSL as any;
type V = any;

/** Ruido de valor en tres dimensiones, de 0 a 1. Función de verdad: se compila una vez aunque se use diez. */
const rv: V = Fn(([p]: V) => { const i = floor(p), f = fract(p), w = f.mul(f).mul(f.mul(-2).add(3)), h = (x: number, y: number, z: number): V => { const a: V = fract(i.add(vec3(x, y, z)).mul(0.1031)).toVar(); a.addAssign(dot(a, a.zyx.add(31.32))); return fract(a.x.add(a.y).mul(a.z)); }, q = (z: number) => mix(mix(h(0, 0, z), h(1, 0, z), w.x), mix(h(0, 1, z), h(1, 1, z), w.x), w.y); return mix(q(0), q(1), w.z); }).setLayout({ name: 'ruido3', type: 'float', inputs: [{ name: 'p', type: 'vec3' }] });

/** Dónde se rompe la nave, en ejes suyos: raíz del ala izquierda, motor izquierdo y punta del ala derecha. El tercero solo con el último escudo. */
export const HERIDAS: [number, number, number, number][] = [[-0.96, 0.44, 0.98, 0.44], [-0.5, 0.6, 1.55, 0.42], [1.62, 0.5, 1.42, 0.34]];

export class Casco {
  /** Carga del motor, turbo y llamarada de cada lado. */ fuego = shared(new THREE.Vector4());
  /** Apertura del iris en metros, luz de freno, daño (0 a 2) y polvo acumulado (0 a 1). */ vida = shared(new THREE.Vector4());
  /** Fogonazo de cada cañón y reloj. */ tiro = shared(new THREE.Vector4());
  /** Brillo de cada placa de escudo. */ placas = shared(new THREE.Vector4(1, 1, 1, 1));
  /** Luz que sube de la pista a la panza. */ rebote = shared(new THREE.Color(0, 0, 0)); polvo = shared(new THREE.Color(0.4, 0.35, 0.3));
  /** Recibe la piel ya pintada y devuelve color, rugosidad, metal y luz propia. `mo` son las marcas del vértice; `cls`, su clase. */
  viste(q: { b: V; mo: V; cls: V; /** Cantos que se pelan (solo lo que no está en el atlas). */ pela: V; ao: V; flat: V; gls: V; pil: V; motor: V; soak: V }, L: { c: V; r: V; m: V }): { c: V; r: V; m: V; e: V } {
    const { b, mo, cls, pela, ao, gls, pil } = q, casa: V = pil.oneMinus().mul(q.flat.oneMinus()).toVar(), F: V = this.fuego, W: V = this.vida, N: V = normalize(normalLocal).toVar(), is = (k: number): V => step(abs(cls.sub(k)), 0.25), forro: V = is(FORRO).mul(casa).toVar(), peta: V = is(PETALO).mul(casa).toVar(), n1: V = rv(b.mul(vec3(5.3, 5.3, 3.1))).toVar(), n2: V = rv(b.mul(vec3(31, 31, 17))).toVar(); let c: V = L.c, r: V = L.r, m: V = L.m, e: V = vec3(0);
    // placas de escudo: el acero viene del atlas; aquí, las tiras de luz y el destello del golpe
    const pl: V = is(PLACA).mul(casa).toVar(), esm: V = pl.mul(step(mo.y, 0.5)).toVar(), tl: V = pl.sub(esm).toVar(), en = (k: number): V => step(abs(mo.x.sub(k)), 0.25), pk: V = dot(this.placas, vec4(en(0), en(1), en(2), en(3))).toVar();
    c = mix(c, vec3(0.01, 0.015, 0.05), tl); m = mix(m, float(0.1), tl); e = e.add(vec3(0.2, 0.34, 2.4).mul(tl.mul(pk).mul(1.13)).add(vec3(0.05, 0.09, 0.8).mul(esm.mul(max(pk.sub(1), 0)).mul(0.5))));
    // cantos pelados hasta el metal: el roce entra por el filo y salta a trozos
    const pel: V = smoothstep(0.6, 0.98, pela).mul(smoothstep(0.36, 0.58, n2.mul(0.55).add(n1.mul(0.45)))).mul(casa).mul(0.85).toVar(); c = mix(c, vec3(0.56, 0.54, 0.51), pel); r = mix(r, float(0.34), pel); m = mix(m, float(0.9), pel);
    // polvo del mundo: se posa en lo que mira arriba y en los rincones, y el viento lo peina hacia atrás; la lluvia se lo lleva
    const pol: V = smoothstep(0.42, 0.78, n1.mul(0.5).add(rv(b.mul(vec3(22, 22, 3.4))).mul(0.42)).add(ao.oneMinus().mul(0.5)).add(b.z.mul(0.05))).mul(clamp(N.y.mul(0.8).add(0.3), 0, 1)).mul(W.w).mul(casa).mul(q.soak.oneMinus()).mul(0.34).toVar(); c = mix(c, this.polvo, pol); r = mix(r, float(0.93), pol); m = m.mul(pol.oneMinus());
    // forro de las planchas: rojo de aviso con costillas y una tira de freno en el borde
    const cos = smoothstep(0.14, 0.05, abs(fract(mo.x.mul(4)).sub(0.5))), tira = smoothstep(0.7, 0.74, mo.y).mul(smoothstep(0.95, 0.91, mo.y)), dio = smoothstep(0.46, 0.34, abs(fract(mo.x.mul(7)).sub(0.5))); c = mix(c, mix(vec3(0.42, 0.026, 0.01).mul(n1.mul(0.6).add(0.6)), vec3(0.09, 0.085, 0.08), max(cos.mul(0.8), smoothstep(0.62, 0.75, n2))), forro); r = mix(r, float(0.55), forro); m = mix(m, float(0.2), forro); e = e.add(vec3(1, 0.05, 0.012).mul(tira.mul(dio).mul(W.y.mul(9).add(0.15)).add(W.y.mul(0.5))).mul(forro));
    // pétalos: acero revenido (paja, un filo violeta, azul acero y gris) que se pone al rojo por la punta y por dentro
    const p: V = mo.x, den: V = mo.y, rp: V = p.add(n1.sub(0.5).mul(0.3)), cal: V = F.x.mul(0.62).add(F.y.mul(0.5)).add(F.z.add(F.w).mul(0.22)).mul(pow(p, 1.4)).mul(den.mul(0.62).add(0.38)).mul(mo.z.mul(0.35).add(0.8)).toVar(), rev = mix(vec3(0.2, 0.19, 0.185), mix(mix(vec3(0.26, 0.19, 0.1), vec3(0.13, 0.16, 0.2), smoothstep(0.42, 0.6, rp)), vec3(0.17, 0.11, 0.19), smoothstep(0.07, 0.02, abs(rp.sub(0.5))).mul(0.7)), smoothstep(0.08, 0.4, p)).mul(n2.mul(0.5).add(0.7));
    c = mix(c, mix(rev, vec3(0.02), smoothstep(0.55, 1, p).mul(0.55)), peta); r = mix(r, float(0.38).add(n2.mul(0.22)), peta); m = mix(m, float(0.9), peta); e = e.add(vec3(1, 0.13, 0.015).mul(cal.mul(cal).mul(2.6)).add(vec3(1, 0.55, 0.2).mul(pow(cal, 4).mul(3))).add(q.motor.mul(den).mul(F.x.add(F.y)).mul(0.55)).mul(peta));
    // garganta de la tobera: alumbra desde dentro
    const rn = length(vec2(abs(b.x).sub(0.26), b.y.sub(0.424))), gar = smoothstep(0.165, 0.13, rn).mul(smoothstep(1.76, 1.82, b.z)).mul(smoothstep(2.12, 2.05, b.z)).mul(peta.oneMinus()).mul(pil.oneMinus()); e = e.add(mix(q.motor, vec3(1, 0.93, 0.85), 0.45).mul(gar).mul(F.x.mul(2.4).add(F.y.mul(2.6)).add(0.12)));
    // rebote de la pista en la panza y en los bajos, con el color de lo que se pisa
    const baja = clamp(N.y.mul(-0.62).add(0.38), 0, 1); e = e.add(c.mul(this.rebote).mul(baja.mul(baja)).mul(ao.mul(0.7).add(0.3)));
    // fogonazo: cada disparo alumbra el morro y el lomo un instante
    const luz = (x: number, k: V) => { const v = vec3(x, 0.86, -0.62).sub(b), d2 = dot(v, v).add(0.03); return k.mul(max(dot(N, normalize(v)), 0).mul(0.8).add(0.2)).div(d2).mul(0.42); }, dis: V = luz(-0.41, (this.tiro as V).x).add(luz(0.41, (this.tiro as V).y)); e = e.add(c.add(0.03).mul(vec3(1, 0.6, 0.24)).mul(dis));
    // heridas: chapa quemada con ascuas en el borde, y la cúpula rajada
    let qm: V = float(0), as: V = float(0); HERIDAS.forEach(([x, y, z, R], i) => { const k = smoothstep(i < 1 ? 0.2 : 1.1, i < 1 ? 0.9 : 1.9, W.z), d: V = length(b.sub(vec3(x, y, z)).mul(vec3(1, 1.2, 0.8))).div(R).add(n1.sub(0.5).mul(0.9)).add(n2.sub(0.5).mul(0.35)); qm = max(qm, smoothstep(1, 0.45, d).mul(k)); as = max(as, smoothstep(0.045, 0.004, abs(d.sub(0.5))).mul(smoothstep(0.35, 0.7, n2)).mul(k)); }); const q2: V = qm.mul(casa).toVar();
    c = mix(c, vec3(0.012, 0.011, 0.01), q2.mul(0.9)); r = mix(r, float(0.9), q2); m = m.mul(q2.oneMinus()); e = e.mul(q2.mul(0.5).oneMinus()).add(vec3(1, 0.2, 0.02).mul(as.mul(casa)).mul(sin(time.mul(5).add(n1.mul(30))).mul(0.4).add(0.6)).mul(2.6));
    const g = b.xz.sub(vec2(0.07, -0.86)), gr = length(g), an = atan(g.y, g.x), ray = (f: number, o: number, l: number): V => smoothstep(0.011, 0.003, abs(sin(an.mul(f).add(o).add(rv(vec3(gr.mul(16), o, 1)).mul(0.9)))).mul(gr).div(f)).mul(smoothstep(l, l * 0.5, gr)), raja = max(max(ray(3.5, 0.4, 0.5), ray(5.5, 2.1, 0.24)), smoothstep(0.006, 0.002, abs(gr.sub(rv(vec3(an.mul(3), 4, 2)).mul(0.05)).sub(0.07)))).mul(gls).mul(smoothstep(0.7, 1, W.z)); c = mix(c, vec3(0.8, 0.86, 0.9), raja.mul(0.8)); r = mix(r, float(0.7), raja); m = m.mul(raja.oneMinus()); e = e.add(vec3(0.5, 0.6, 0.7).mul(raja).mul(0.35));
    return { c, r, m, e };
  }
}
