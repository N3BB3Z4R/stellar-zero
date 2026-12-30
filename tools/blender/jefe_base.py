"""Base común de los once caudillos. Cada receta `jefe_<n>.py` dibuja y llama a `caudillo(n, PIEZAS, ...)`.
Espacio: metros; X, derecha del modelo (izquierda de quien lo mira es -X); -Y, DE CARA a quien viene (glTF +Z); Z arriba; origen en el centro.
PIEZAS = {'cuerpo': fn, 'pieza_1': fn, ... 'pieza_6': fn}; cada fn(b) dibuja EN SU SITIO, con las coordenadas del conjunto: el centro de giro se saca de la caja de cada pieza.
  `espejo(fn)` da la pieza del otro lado. 1 va en +X y 2 en -X; 3 en +X y 4 en -X.
Marcas (vacíos que lee src/fx/jefe_modelo.ts): ojo_1, ojo_2 (con el radio en la escala), boca, tobera_1, tobera_2.
Color por pieza de malla (`tint`): por debajo de .3 queda la chapa sin pintar; 1, pintura de la tribu a brochazos. Usa `**P` para pintar.
Uso: sh tools/blender/run.sh jefe_0.py [norender] [rapido] -> arte/models/jefe_0.glb y previews/jefe_0.png"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
from pz_base import base, SEG

SLOTS['lava'] = ((.05, .03, .03), 0, .6, 0)
SLOTS['grate'] = ((.16, .16, .17), .8, .5, 0)
SLOTS['sand'] = ((.5, .38, .24), 0, .9, 0)
P = dict(tint=1.0)      # pintado de tribu
F = Vector((0, -1, 0))  # de cara
UP = Vector((0, 0, 1))

class Jefe(Builder):
    """El kit a escala de 36 m: sin bisel en lo pequeño, menos lados en lo fino y la pintura a mano."""
    def __init__(self, seed=1):
        super().__init__(0, seed)
        self.marcas, self.cuenta = {}, {}  # cuenta: triángulos por ayudante, para saber dónde recortar
    def add(self, verts, faces, slot='metal_plate', mat=None, bevel=0.0, tint=None, **kw):
        if bevel > 0 and max(max(v[i] for v in verts) - min(v[i] for v in verts) for i in range(3)) < 1.0:
            bevel = 0
        if tint is None:
            tint = self.rng.uniform(0, .26)
        p = super().add(verts, faces, slot, mat=mat, bevel=bevel, tint=tint, inset=min(.3, bevel * 2) if bevel else 0, **kw)
        if not bevel:  # sin bisel no hay canto que gastar: el desgaste se comería la cara entera
            p.wear = [w * .4 for w in p.wear]
        f = sys._getframe(1)
        while f.f_code.co_name in ('add', 'tube', 'loft', 'lathe', 'box', 'beam', 'cyl', 'rod', 'bolts', 'prism', 'truss', 'sweep'):
            f = f.f_back
        self.cuenta[f.f_code.co_name] = self.cuenta.get(f.f_code.co_name, 0) + len(p.f)
        return p
    def tube(self, pts, radius, slot='metal_plate', sides=8, closed=False, cap=True, **kw):
        rm = max(radius) if isinstance(radius, (list, tuple)) else radius
        return super().tube(pts, radius, slot, sides=3 if rm < .07 else min(sides, 4) if rm < .13 else min(sides, 6) if rm < .3 else sides, closed=closed, cap=cap, **kw)
    def bolts(self, centers, r, axis=(0, 0, 1), slot='steel'):
        q = Vector(axis).to_track_quat('Z', 'Y')
        for c in centers:
            p = Vector(c)
            self.add([p + q @ Vector((cos(i * pi / 2) * r, sin(i * pi / 2) * r, -.03)) for i in range(4)] + [p + q @ Vector((0, 0, r * .8))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], slot, recalc=False)
    def marca(self, n, p, r=1.0):
        self.marcas[n] = (Vector(p), r)

# ------------------------------------------------------------ formas
def cr(P_, n=4):
    """curva suave por los puntos"""
    P_ = [Vector(p) for p in P_]
    if len(P_) < 3:
        return P_
    out = []
    for i in range(len(P_) - 1):
        p0, p1, p2, p3 = P_[max(0, i - 1)], P_[i], P_[i + 1], P_[min(len(P_) - 1, i + 2)]
        for j in range(n):
            t = j / n
            out.append((p1 * 2 + (p2 - p0) * t + (p0 * 2 - p1 * 5 + p2 * 4 - p3) * t * t + (p1 * 3 - p0 - p2 * 3 + p3) * t ** 3) * .5)
    return out + [P_[-1]]

def tubo(b, pts, r, slot='steel', sides=8, n=3, bridas=0, **kw):
    """tubería curva; r puede ser (r0, r1); bridas = collares"""
    o = cr(pts, n)
    R = [lerp(r[0], r[1], i / (len(o) - 1)) for i in range(len(o))] if isinstance(r, tuple) else r
    b.tube(o, R, slot, sides=sides, **kw)
    for i in range(1, bridas + 1):
        k = max(1, min(len(o) - 2, round(i * (len(o) - 1) / (bridas + 1))))
        d = (o[k + 1] - o[k - 1]).normalized()
        q = R[k] if isinstance(R, list) else R
        b.rod(o[k] - d * q * .35, o[k] + d * q * .35, q * 1.3, 'brass' if i % 2 else 'rust', sides)

def cable(b, p0, p1, cae=1.0, r=.09, slot='rubber', n=6, **kw):
    p0, p1 = Vector(p0), Vector(p1)
    b.tube([p0.lerp(p1, i / n) - Vector((0, 0, cae * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, slot, sides=4, **kw)

def cadena(b, p0, p1, cae=1.0, r=.42, slot='steel', g=.3):
    """eslabones de verdad, alternos"""
    p0, p1 = Vector(p0), Vector(p1)
    n = max(2, round(((p1 - p0).length + cae * 1.5) / (r * 2)))
    f = lambda t: p0.lerp(p1, t) - Vector((0, 0, cae * 4 * t * (1 - t)))
    for i in range(n):
        a, c = f(i / n), f((i + 1) / n)
        d = (c - a).normalized()
        s = d.cross(Vector((.3, .2, 1)) if abs(d.z) < .9 else Vector((1, .2, 0))).normalized()
        if i % 2:
            s = d.cross(s)
        m, L = (a + c) / 2, (c - a).length * .72
        b.tube([m + d * x * L + s * y * r * .62 for x, y in ((-1, 0), (-.55, 1), (.55, 1), (1, 0), (.55, -1), (-.55, -1))], r * g, slot, sides=3, closed=True)

def chapa(b, poly, c, n, t=.3, slot='rust', giro=0, bevel=.07, **kw):
    """chapa gruesa de contorno `poly` [(x, y)] apoyada en `c` con normal `n`"""
    k = len(poly)
    v = [(x, y, 0) for x, y in poly] + [(x, y, t) for x, y in poly]
    return b.add(v, [tuple(range(k - 1, -1, -1)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)], slot, mat=Matrix.Translation(Vector(c)) @ base(n, giro), bevel=bevel, **kw)

def recto(w, h, r=None, cor=.18):
    """rectángulo con las esquinas cortadas, para `chapa`"""
    c = min(w, h) * cor
    return [(-w/2 + c, -h/2), (w/2 - c, -h/2), (w/2, -h/2 + c), (w/2, h/2 - c), (w/2 - c, h/2), (-w/2 + c, h/2), (-w/2, h/2 - c), (-w/2, -h/2 + c)]

def rota(b, poly, k=.5, n=3, lados=None):
    """el mismo contorno con los bordes desgarrados a mordiscos"""
    out, r = [], b.rng
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        out.append(p)
        if lados is not None and i not in lados:
            continue
        dx, dy = q[0] - p[0], q[1] - p[1]
        L = max(1e-6, sqrt(dx * dx + dy * dy))
        for j in range(1, n + 1):
            t = (j + r.uniform(-.3, .3)) / (n + 1)
            h = k * (r.uniform(.5, 1) if j % 2 else r.uniform(-.3, .1))
            out.append((p[0] + dx * t - dy / L * h, p[1] + dy * t + dx / L * h))
    return out

def remaches(b, p0, p1, n, nor, r=.12, slot='steel'):
    p0, p1 = Vector(p0), Vector(p1)
    b.bolts([p0.lerp(p1, i / max(1, n - 1)) for i in range(n)], r, nor, slot)

def parche(b, c, n, w, h, slot='rust', giro=0, t=.22, **kw):
    """remiendo torcido con sus cuatro remaches"""
    r = b.rng
    pol = [(-w/2, -h/2), (w/2 - r.random() * w * .2, -h/2), (w/2, -h/2 + h * .25), (w/2, h/2), (-w/2 + r.random() * w * .25, h/2), (-w/2, h/2 - h * .2)]
    chapa(b, pol, c, n, t, slot, giro, bevel=.05, **kw)
    m = Matrix.Translation(Vector(c)) @ base(n, giro)
    b.bolts([m @ Vector((x * .78, y * .76, t)) for x, y in ((-w/2, -h/2), (w/2, -h/2 * .6), (w/2, h/2), (-w/2, h/2 * .6))], min(w, h) * .07, n)

def cordon(b, pts, r=.12, slot='rust'):
    """soldadura a grumos"""
    pts = [Vector(p) for p in pts]
    o = []
    for a, c in zip(pts, pts[1:]):
        k = max(2, int((c - a).length / .45))
        o += [a.lerp(c, i / k) for i in range(k)]
    o.append(pts[-1])
    Builder.tube(b, o, [r * (1.4 if i % 2 else .75) for i in range(len(o))], slot, sides=4)

def piel(b, f, nu, nv, slots=('rust', 'metal_plate', 'metal_painted'), t=.28, junta=.05, sub=(2, 1), pinta=.3, falta=0.0, baila=.12, lado=1, rem=.5, zona=None):
    """forra la superficie f(u, v) con chapas sueltas de espesor `t`, cada una con su holgura y su altura.
    pinta = parte de ellas con pintura de tribu; falta = parte que no está; lado = -1 si la normal sale hacia dentro; zona(u, v) False = no poner"""
    r, e = b.rng, 1e-3
    def nor(u, v):
        d = (f(min(1, u + e), v) - f(max(0, u - e), v)).cross(f(u, min(1, v + e)) - f(u, max(0, v - e)))
        return d.normalized() * lado if d.length > 1e-12 else UP
    for j in range(nv):
        des = (.5 if j % 2 else 0) / nu
        for i in range(nu):
            if r.random() < falta:
                continue
            u0, u1, v0, v1 = i / nu + des + junta / nu, (i + 1) / nu + des - junta / nu, (j + junta) / nv, (j + 1 - junta) / nv
            um, vm = (u0 + u1) / 2, (v0 + v1) / 2
            if zona and not zona(um % 1, vm):
                continue
            g, gi = r.uniform(0, baila) + t, r.uniform(-.06, .06) / nv
            A, B_ = sub
            top, bot = [], []
            for y in range(B_ + 1):
                for x in range(A + 1):
                    u, v = lerp(u0, u1, x / A), lerp(v0, v1, y / B_) + gi * (x / A - .5)
                    v = max(0, min(1, v))
                    p, n = f(u, v), nor(u, v)
                    top.append(p + n * g)
                    bot.append(p - n * .05)
            W, N = A + 1, len(top)
            fc = [(y * W + x, y * W + x + 1, (y + 1) * W + x + 1, (y + 1) * W + x) for y in range(B_) for x in range(A)]
            borde = [(x, x + 1) for x in range(A)] + [(y * W + A, (y + 1) * W + A) for y in range(B_)] + [(B_ * W + x + 1, B_ * W + x) for x in range(A)][::-1] + [((y + 1) * W, y * W) for y in range(B_)][::-1]
            fc2 = [q if lado > 0 else q[::-1] for q in fc] + [((q[0] + N, q[1] + N, q[1], q[0]) if lado > 0 else (q[0], q[1], q[1] + N, q[0] + N)) for q in borde]
            pt = r.random() < pinta
            b.add(top + bot, fc2, r.choice(slots), recalc=False, tint=r.uniform(.8, 1) if pt else None, angle=30)
            if r.random() < rem:
                c0, c1 = f(lerp(u0, u1, .12), lerp(v0, v1, .5)), f(lerp(u0, u1, .88), lerp(v0, v1, .5))
                for c, u in ((c0, lerp(u0, u1, .12)), (c1, lerp(u0, u1, .88))):
                    n = nor(u, vm)
                    b.bolts([c + n * g], .13, n)

def tubular(tabla, e=2.6, cz=0.0):
    """superficie de casco: tabla [(y, semiancho, alto por arriba, alto por abajo, centro z)]; devuelve f(u, v), u alrededor (0 a la derecha, .25 arriba), v a lo largo"""
    y0, y1 = tabla[0][0], tabla[-1][0]
    T = [[(q[0], q[k]) for q in tabla] for k in range(1, 5)]
    def f(u, v):
        y = lerp(y0, y1, v)
        a = 2 * pi * u
        c, s = cos(a), sin(a)
        k = (abs(c) ** e + abs(s) ** e) ** (-1 / e)
        return Vector((c * k * interp(T[0], y), y, s * k * (interp(T[1], y) if s > 0 else interp(T[2], y)) + interp(T[3], y) + cz))
    return f

def alma(b, f, nu=24, nv=8, slot='rubber', mete=.15, **kw):
    """el casco por dentro, macizo y oscuro, para que las juntas no se vean huecas"""
    R = []
    for j in range(nv + 1):
        ring = [f(i / nu, j / nv) for i in range(nu)]
        c = sum(ring, Vector()) / nu
        R.append([p - (p - c).normalized() * mete for p in ring])
    return b.loft(R, slot, **kw)

# ------------------------------------------------------------ caras y cosas de la tribu
def ojo(b, k, c, r, d=F, ceja=1.0, giro=18, parrilla=3, slot='rust', luz='glow2'):
    """faro que mira: carcasa, cristal encendido, rejilla y párpado de chapa que le da mala leche. k = 1 (x > 0) o 2"""
    c, sg = Vector(c), 1 if k == 1 else -1
    m = Matrix.Translation(c) @ base(d)
    b.lathe([(r * .7, -r * .9), (r * 1.12, -r * .5), (r * 1.25, r * .1), (r * 1.12, r * .3), (r, r * .26), (r * .96, -r * .05)], slot, 18, mat=m, bevel=0, angle=30, tint=1.0)
    b.lathe([(r * 1.0, -r * .2), (r * .92, r * .04), (r * .55, r * .2), (0, r * .26)], luz, 16, mat=m, tint=1.0)
    b.lathe([(r * .34, r * .16), (r * .3, r * .3), (0, r * .32)], 'glow', 10, mat=m, tint=1.0)
    for i in range(parrilla):
        x = (i - (parrilla - 1) / 2) * r * 1.9 / (parrilla + .4)
        h = sqrt(max(.05, 1 - (x / r) ** 2)) * r * 1.02
        b.beam(m @ Vector((x, -h, r * .3)), m @ Vector((x, h, r * .3)), r * .1, 'steel', bevel=0)
    b.bolts([m @ Vector((cos(a) * r * 1.13, sin(a) * r * 1.13, r * .24)) for a in [i * pi / 4 for i in range(8)]], r * .09, d)
    if ceja:
        q = m @ Matrix.Rotation(radians(giro * sg), 4, 'Z')
        n = 7
        pol = [(-r * 1.55, r * .28), (r * 1.55, r * .28), (r * 1.62, r * .95), (r * .9, r * 1.4), (-r * .9, r * 1.4), (-r * 1.62, r * .95)]
        v = [(x, y, r * .15) for x, y in pol] + [(x * .97, y - r * .12 * ceja, r * .72) for x, y in pol]
        b.add(v, [tuple(range(5, -1, -1)), tuple(range(6, 12))] + [(i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6) for i in range(6)], 'metal_painted', mat=q, bevel=r * .06, tint=1.0)
        b.bolts([q @ Vector((x * r, r * .62, r * .72)) for x in (-1.2, -.4, .4, 1.2)], r * .1, d)
    b.marca('ojo_%d' % k, c + Vector(d).normalized() * r * .35, r * .8)

def diente(b, p, d, L, r, slot='steel', lados=5, curva=0.0):
    """pincho o diente: d, hacia dónde apunta"""
    p, d = Vector(p), Vector(d).normalized()
    s = d.cross(F) if abs(d.dot(F)) < .9 else d.cross(UP)
    Builder.tube(b, [p - d * L * .15, p + d * L * .45 + s * curva * .4, p + d * L + s * curva], [r, r * .72, r * .06], slot, sides=lados, angle=25)

def hueco(b, c, n, r, vigas=4, cables=3, brasas=5, petalos=7, hondo=.7, slot='rust'):
    """la herida que queda al arrancar una pieza: pozo negro, chapa abierta en pétalos, vigas partidas, cables sueltos y brasas"""
    c, n, R = Vector(c), Vector(n).normalized(), b.rng
    m = Matrix.Translation(c) @ base(n)
    b.lathe([(r * .9, -r * hondo * 1.25), (r * 1.12, -r * .2), (r * 1.08, r * .12), (r * .84, r * .14), (r * .6, -r * hondo), (0, -r * hondo * 1.05)], 'lava', 10, mat=m, angle=30, tint=0)
    for i in range(petalos):
        a = 2 * pi * (i + R.uniform(-.2, .2)) / petalos
        w, L, ab = r * R.uniform(.28, .42), r * R.uniform(.35, .75), R.uniform(.25, .9)
        q = m @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r * .9, 0, r * .08)) @ Matrix.Rotation(-ab, 4, 'Y')
        b.add([(0, -w, 0), (L * .55, -w * .8, 0), (L, w * R.uniform(-.5, .5), 0), (L * .6, w * .7, 0), (0, w, 0), (0, -w, .16), (L * .55, -w * .8, .16), (L, w * .1, .13), (L * .6, w * .7, .16), (0, w, .16)],
              [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(k, (k + 1) % 5, (k + 1) % 5 + 5, k + 5) for k in range(5)], slot, mat=q, tint=R.choice((0, 1)))
    for i in range(vigas):
        a, k = R.uniform(0, 2 * pi), R.uniform(.1, .6) * r
        p = m @ Vector((cos(a) * k, sin(a) * k, -r * hondo * .8))
        q = m @ Vector((cos(a) * k * 1.6, sin(a) * k * 1.6, r * R.uniform(.35, .95)))
        b.beam(p, q, r * .15, 'steel' if i % 2 else 'metal_plate', h=r * .1, bevel=0)
        b.add([q + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))) * r * .1 for _ in range(4)], [(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)], 'glow2', tint=1.0)
    for i in range(cables):
        a, k = R.uniform(0, 2 * pi), R.uniform(.2, .65) * r
        p = m @ Vector((cos(a) * k, sin(a) * k, -r * .3))
        q = m @ Vector((cos(a) * k * 1.7, sin(a) * k * 1.7, r * R.uniform(.5, .9)))
        s = q + Vector((R.uniform(-.3, .3), R.uniform(-.2, 0), -R.uniform(.5, 1.2))) * r
        b.tube(cr([p, q, s], 2), max(.07, r * .045), 'rubber' if i % 3 else 'rust', sides=3)
        b.box((r * .1,) * 3, s, 'glow2', bevel=0, tint=1.0)
    for i in range(brasas):
        a, k = R.uniform(0, 2 * pi), R.uniform(0, .62) * r
        s = r * R.uniform(.1, .24)
        v, f = b.ico(1)
        b.add([Vector((p.x * s, p.y * s, p.z * s * .6)) for p in v], f, 'glow2' if i % 3 else 'glow', mat=m @ Matrix.Translation((cos(a) * k, sin(a) * k, -r * hondo * (.92 if k < r * .45 else .6))), tint=R.random())

def boca_brasa(b, c, w, h, hondo=2.0, d=F, lados=20, e=2.4):
    """boca de lobo: marco, garganta y lecho de brasas; los dientes los pone cada uno. Tiene que sobresalir `hondo` de lo macizo que haya detrás, o se tapa"""
    m = Matrix.Translation(Vector(c)) @ base(d)
    def ring(k, z):
        o = []
        for i in range(lados):
            a = 2 * pi * i / lados
            q = (abs(cos(a)) ** e + abs(sin(a)) ** e) ** (-1 / e)
            o.append(m @ Vector((cos(a) * q * w / 2 * k, sin(a) * q * h / 2 * k, z)))
        return o
    b.loft([ring(1.0, -hondo - .3), ring(1.18, -.6), ring(1.2, .35), ring(1.06, .55), ring(1.0, .1), ring(.9, -hondo * .6), ring(.7, -hondo)], 'rust', angle=30, tint=1.0)
    b.loft([ring(.9, -hondo * .8), ring(.6, -hondo * .7), ring(.2, -hondo * .66)], 'glow2', angle=30, tint=.1)
    R = b.rng
    for i in range(20):   # escoria por encima: la brasa se ve entre los terrones
        x, y = R.uniform(-.42, .42) * w, R.uniform(-.42, .3 if i % 2 else 0) * h
        if (abs(x) / w * 2) ** 2 + (abs(y) / h * 2) ** 2 > .8:
            continue
        s, (v, f) = h * R.uniform(.1, .2), b.ico(1)
        b.add([Vector((p.x * s * 1.5, p.y * s, p.z * s * .7)) * R.uniform(.8, 1.1) for p in v], f, 'lava', mat=m @ Matrix.Translation((x, y, -hondo * .66)), tint=0, angle=20)
    b.marca('boca', Vector(c) + Vector(d) * .8, min(w, h) / 2)
    return m

def bandera(b, p, w, h, d=(1, 0, 0), cae=(0, 0, -1), slot='fabric', n=6, **kw):
    """trapo rasgado que cuelga de p a lo largo de d"""
    p, d, z = Vector(p), Vector(d).normalized(), Vector(cae).normalized()
    s, r = d.cross(z).normalized(), b.rng
    v = []
    for lado in (0, .1):
        rr = random.Random(int(p.x * 71 + p.z * 13 + w * 7))
        for j in range(4):
            for i in range(n + 1):
                L = h * j / 3 * (rr.uniform(.55, 1.1) if j == 3 else 1)
                v.append(p + d * (i / n - .5) * w * (1 - .06 * j) + z * L + s * (sin(i * 2.1 + j * .8) * .12 * h * j / 3 * .6 + lado))
    W, N = n + 1, 4 * (n + 1)
    f = [(j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i) for j in range(3) for i in range(n)]
    e = [(i, i + 1) for i in range(n)] + [(j * W + n, (j + 1) * W + n) for j in range(3)] + [(3 * W + i + 1, 3 * W + i) for i in range(n - 1, -1, -1)] + [((j + 1) * W, j * W) for j in range(2, -1, -1)]
    b.add(v, f + [tuple(N + k for k in q[::-1]) for q in f] + [(q[1], q[0], q[0] + N, q[1] + N) for q in e], slot, angle=50, **kw)

def numero(b, txt, c, n, alto, slot='snow', giro=0):
    """número a plantilla, con los puentes del cartón"""
    m = Matrix.Translation(Vector(c)) @ base(n, giro)
    w, g, h = alto * .5, alto * .17, alto / 2
    x0 = -(len(txt) - 1) * w * .72
    for i, ch in enumerate(txt):
        x = x0 + i * w * 1.44
        S = {'a': (x, h, 1), 'g': (x, 0, 1), 'd': (x, -h, 1), 'f': (x - w/2, h/2, 0), 'b': (x + w/2, h/2, 0), 'e': (x - w/2, -h/2, 0), 'c': (x + w/2, -h/2, 0)}
        for s in SEG[ch]:
            px, py, ho = S[s]
            sx, sy = (w * .72, g) if ho else (g, h * .74)
            b.add([(px + a, py + e, .04) for a, e in ((-sx/2, -sy/2), (sx/2, -sy/2), (sx/2, sy/2), (-sx/2, sy/2))], [(0, 1, 2, 3)], slot, mat=m, recalc=False, tint=0)

def monigote(b, p, s=1.9, mira=F, brazo=1):
    """saqueador de bulto: da la escala. p = los pies"""
    p, m = Vector(p), None
    q = Matrix.Translation(p) @ Matrix.Rotation(math.atan2(mira[0], -mira[1]), 4, 'Z') @ Matrix.Diagonal((s, s, s, 1))
    b.add([(-.16, -.1, 0), (.16, -.1, 0), (.16, .12, 0), (-.16, .12, 0), (-.26, -.13, .8), (.26, -.13, .8), (.22, .16, .8), (-.22, .16, .8)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'fabric', mat=q, tint=1.0)
    b.lathe([(.08, .76), (.15, .86), (.14, .98), (0, 1.06)], 'metal_plate', 6, mat=q)
    b.box((.2 * s, .06 * s, .05 * s), q @ Vector((0, -.14, .93)), 'glow2', bevel=0, tint=1.0)
    for sg in (1, -1):
        a = brazo if sg > 0 else -.6
        b.tube([q @ Vector((sg * .24, 0, .74)), q @ Vector((sg * .4, -.12, .74 + a * .12)), q @ Vector((sg * .42, -.16, .74 + a * .4))], .06 * s, 'rubber', sides=4)

def tobera(b, k, p, r, L=2.2, d=(0, .25, -1)):
    """motor que lo mantiene en el aire; las llamas salen de la marca"""
    m = Matrix.Translation(Vector(p)) @ base(d)
    b.lathe([(r * .5, -L * .5), (r * .72, -L * .2), (r * .62, 0), (r, L * .5), (r * .9, L * .5), (r * .55, .1)], 'metal_plate', 12, mat=m, angle=30)
    b.lathe([(r * .8, L * .34), (0, L * .3)], 'glow2', 12, mat=m, tint=1.0)
    for z in (-.1, .22):
        b.lathe([(r * (.78 + z * .5), L * z - .12), (r * (.95 + z * .4), L * z), (r * (.78 + z * .5), L * z + .12)], 'brass', 12, mat=m, closed=True)
    b.marca('tobera_%d' % k, m @ Vector((0, 0, L * .5)), r)

def escape(b, pts, r, slot='rust', brida=1):
    """tubo de escape con la boca cortada y ascua dentro"""
    o = cr(pts, 4)
    b.tube(o, r, slot, sides=9)
    d = (o[-1] - o[-2]).normalized()
    m = Matrix.Translation(o[-1]) @ base(d)
    b.lathe([(r * .95, -.4), (r * 1.25, -.2), (r * 1.25, .35), (r * .95, .35), (r * .85, -.1), (0, -.15)], 'steel', 10, mat=m, angle=30)
    b.lathe([(r * .8, .02), (0, .1)], 'glow2', 8, mat=m, tint=.5)

def rama(b, p, d, L, r, n=3, slot='coral', luz=None, abre=.6, **kw):
    """coral que se ramifica: d, hacia dónde crece; luz, ranura para las puntas"""
    p, d, R = Vector(p), Vector(d).normalized(), b.rng
    g = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))) * .18
    m = p + d * L * .5 + g * L * .35
    q = p + (d + g).normalized() * L
    b.tube([p, m, q], [r, r * .8, r * (.55 if n else .3)], slot, sides=5 if r > .45 else 4, **kw)
    if not n:
        if luz:
            v, f = b.ico(1)
            b.add([q + x * r * 1.1 for x in v], f, luz, tint=1.0)
        return
    for i in range(2 if R.random() < .7 else 3):
        e = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1)))
        rama(b, q if i else m.lerp(q, .5), (d + e * abre).normalized(), L * R.uniform(.6, .82), r * .58, n - 1, slot, luz, abre, **kw)

def percebes(b, f, n, r=.5, slot='sandstone', nor=None):
    """racimo de conos: f() da (punto, normal)"""
    for _ in range(n):
        p, d = f()
        s = r * b.rng.uniform(.5, 1.2)
        m = Matrix.Translation(Vector(p)) @ base(Vector(d) + Vector((b.rng.uniform(-.25, .25),) * 3))
        b.lathe([(s, -.1), (s * .45, s * .95), (0, s * .5)], slot, 6, mat=m, angle=30)

# ------------------------------------------------------------ montaje
def espejo(fn):
    def g(b):
        fn(b)
        for p in b.parts:
            p.v = [Vector((-q.x, q.y, q.z)) for q in p.v]
            p.f = [q[::-1] for q in p.f]
        b.marcas = {k.replace('_1', '_#').replace('_2', '_1').replace('_#', '_2'): (Vector((-v.x, v.y, v.z)), r) for k, (v, r) in b.marcas.items()}
    g.__name__ = 'espejo_' + fn.__name__
    return g

def _por_material(objs):
    """una malla por material, colgada de un vacío con el nombre de la pieza: el exportador de Blender 5.2 solo da el color de vértice
    al primer material de cada malla (los demás salen a 1: todo gastado y sin sombra)"""
    sal = []
    for k, o in objs.items():
        o.name = k + '_todo'
        nodo = bpy.data.objects.new(k, None)
        nodo.location = o.location
        bpy.context.scene.collection.objects.link(nodo)
        sal.append(nodo)
        for i, m in enumerate(list(o.data.materials)):
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != i], context='FACES')
            for f in bm.faces:
                f.material_index = 0
            if len(bm.faces):
                me = o.data.copy()
                bm.to_mesh(me)
                me.materials.clear()
                me.materials.append(m)
                me.name = k + '_' + m.name
                h = bpy.data.objects.new(me.name, me)
                h.parent = nodo
                bpy.context.scene.collection.objects.link(h)
                sal.append(h)
            bm.free()
    return sal

def _tinta(pint):
    """vista previa con los colores del juego: pintura donde el tinte es alto, mugre por oclusión"""
    for m in bpy.data.materials:
        if m.name not in SLOTS:
            continue
        nt, (rgb, met, rough, emit) = m.node_tree, SLOTS[m.name]
        s = nt.nodes['Principled BSDF']
        if emit:
            c = (1, .06, .02, 1) if m.name == 'glow' else (1, .3, .04, 1)
            s.inputs['Base Color'].default_value = s.inputs['Emission Color'].default_value = c
            s.inputs['Emission Strength'].default_value = 5
            continue
        N, K = nt.nodes.new, nt.links.new
        at, sep = N('ShaderNodeAttribute'), N('ShaderNodeSeparateColor')
        at.attribute_name = 'Col'
        K(at.outputs['Color'], sep.inputs['Color'])
        no, tc = N('ShaderNodeTexNoise'), N('ShaderNodeTexCoord')
        no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = .9, 6
        K(tc.outputs['Object'], no.inputs['Vector'])
        def op(o, a, c):
            n = N('ShaderNodeMath'); n.operation = o
            for i, x in enumerate((a, c)):
                if isinstance(x, (int, float)): n.inputs[i].default_value = x
                else: K(x, n.inputs[i])
            return n.outputs[0]
        coat = op('MULTIPLY', op('GREATER_THAN', op('ADD', op('MULTIPLY', sep.outputs['Blue'], .75), op('MULTIPLY', no.outputs['Fac'], -.55)), .4), .9)
        mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'
        K(coat, mx.inputs['Factor']); mx.inputs[6].default_value = (*[c * 1.1 for c in rgb], 1); mx.inputs[7].default_value = (*pint, 1)
        k = op('MULTIPLY', op('ADD', .12, op('MULTIPLY', sep.outputs['Red'], .88)), op('ADD', .6, op('MULTIPLY', no.outputs['Fac'], .8)))
        k = op('MULTIPLY', k, op('ADD', 1.0, op('MULTIPLY', sep.outputs['Green'], .5)))
        vm = N('ShaderNodeVectorMath'); vm.operation = 'SCALE'
        K(mx.outputs[2], vm.inputs[0]); K(k, vm.inputs['Scale']); K(vm.outputs[0], s.inputs['Base Color'])

def lamina(n, objs, pint, rapido=False):
    """de frente, de tres cuartos, de lado, sin piezas, arma y silueta"""
    _tinta(pint)
    setup_render(640, 8 if rapido else 20, 8)
    sc = bpy.context.scene
    bg = sc.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.30, .40, .62, 1)
    for nm, rot in (('sun', (58, 0, 38)), ('fill', (70, 0, -140))):
        bpy.data.objects[nm].rotation_euler = [radians(a) for a in rot]
    pz = [o for k, o in objs.items() if k != 'cuerpo']
    C, out = Vector((0, 0, -1.5)), []
    def foto(k, d, r=19.5, ver=None, c=C, lens=65):
        for o in objs.values():
            o.hide_render = ver is not None and o not in ver
        p = os.path.join(PREV, 'jefe_%d_%s.png' % (n, k))
        render(p, c, r, d, lens)
        out.append(p)
    foto('frente', (.0, -1, -.06))
    foto('tres', (.62, -1, .1))
    foto('sin', (.18, -1, -.02), ver=[objs['cuerpo']])
    if not rapido:
        foto('lado', (1, -.12, .05))
        a = objs['pieza_6']
        foto('arma', (.4, -1, .1), r=max(a.dimensions) * .62, ver=[a], c=a.location)
        negro = bpy.data.materials.new('negro'); negro.use_nodes = True
        s = negro.node_tree.nodes['Principled BSDF']
        s.inputs['Base Color'].default_value = (0, 0, 0, 1); s.inputs['Specular IOR Level'].default_value = 0
        bpy.context.view_layer.material_override = negro
        bg.inputs['Color'].default_value = (.8, .8, .8, 1)
        sc.render.resolution_x = sc.render.resolution_y = 64
        foto('negro', (.0, -1, -.06))
        im = bpy.data.images.load(out[-1]); im.scale(640, 640); im.save(); bpy.data.images.remove(im)
        bpy.context.view_layer.material_override = None
    sheet(out, os.path.join(PREV, 'jefe_%d.png' % n), 3)

def caudillo(n, piezas, pint=(.6, .09, .03), tope=35000, ao=4.5):
    """monta, comprueba, exporta arte/models/jefe_<n>.glb y saca la lámina. pint = pintura de su tribu (lineal), solo para la lámina: la del juego va en src/fx/jefe_modelo.ts"""
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    reset()
    B, prob, marcas = {}, [], {}
    for i, (k, fn) in enumerate(piezas.items()):
        # la pareja en espejo sale de la misma semilla: es la misma pieza
        B[k] = b = Jefe(n * 100 + (i if k in ('cuerpo', 'pieza_5', 'pieza_6') else 10 + (i - 1) // 2))
        fn(b)
        if k == 'cuerpo' or k == 'pieza_6':
            marcas.update(b.marcas)
        check_parts(b.parts, prob, k)
    objs, tot = {}, {}
    for k, b in B.items():
        lo, hi = bounds(b.parts)
        piv = (0, 0, 0) if k == 'cuerpo' else (lo + hi) / 2
        objs[k] = o = make_object(k, b.parts, bake_ao(b.parts, 24, ao, 1.05, None if k == 'cuerpo' else B['cuerpo'].parts), piv)
        o.data.name = k
        tot[k] = tri_count(o)
    s = sum(tot.values())
    if s > tope:
        prob.append('%d triángulos: pasa de %d %s' % (s, tope, sorted(B['cuerpo'].cuenta.items(), key=lambda q: -q[1])[:9]))
    A = [bounds(b.parts) for b in B.values()]
    lo = Vector([min(a[0][i] for a in A) for i in range(3)]); hi = Vector([max(a[1][i] for a in A) for i in range(3)])
    d = hi - lo
    if d.x > 36.5 or d.y > 27.5 or hi.z > 13.85 or bounds(B['cuerpo'].parts)[0].z < -11.3:
        prob.append('medidas: %s de %s a %s' % (tuple(round(x, 1) for x in d), tuple(round(x, 1) for x in lo), tuple(round(x, 1) for x in hi)))
    for m in ('ojo_1', 'ojo_2', 'boca', 'tobera_1', 'tobera_2'):
        if m not in marcas:
            prob.append('falta la marca ' + m)
    vac = []
    for k, (p, r) in marcas.items():
        e = bpy.data.objects.new(k, None)
        bpy.context.scene.collection.objects.link(e)
        e.location, e.scale = p, (r, r, r)
        vac.append(e)
    path = os.path.join(MODELS, 'jefe_%d.glb' % n)
    hijos = _por_material(objs)
    export_glb(path, hijos + vac)
    check_glb(path, prob)
    for h in hijos:
        bpy.data.objects.remove(h)
    print('PIECE jefe_%d' % n, s, tot, 'medidas', tuple(round(x, 1) for x in d), 'KB', os.path.getsize(path) >> 10, 'PROBLEMS' if prob else 'ok', prob, flush=True)
    if 'norender' not in args:
        lamina(n, objs, pint, 'rapido' in args)
    return objs
