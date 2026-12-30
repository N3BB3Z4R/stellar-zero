"""Lo que se añade a `jefe_base.py` sin tocarla: `piel`, `numero` y `espejo` corregidos y dos ojos más, para que no haya once caras iguales."""
from jefe_base import *

def piel(b, f, nu, nv, slots=('rust', 'metal_plate', 'metal_painted'), t=.28, junta=.05, sub=(2, 1), pinta=.3, falta=0.0, baila=.12, lado=1, rem=.5, zona=None):
    """forra la superficie f(u, v) con chapas sueltas de espesor `t`, cada una con su holgura y su altura.
    pinta = parte de ellas con pintura de tribu; falta = parte que no está; lado = -1 si la normal sale hacia dentro; zona(u, v) False = no poner"""
    r, e = b.rng, 1e-3
    def nor(u, v):
        if u > 1 - e:  # las filas alternas pasan de la costura
            u = u - 1 + 2 * e if (f(0, v) - f(1, v)).length < 1e-3 else 1 - e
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
            b.add([(px + a, py + e, .04) for a, e in ((-sx/2, -sy/2), (sx/2, -sy/2), (sx/2, sy/2), (-sx/2, sy/2))], [(0, 1, 2, 3)], slot, mat=m, recalc=False, tint=0).num = m

def espejo(fn):
    def g(b):
        fn(b)
        for p in b.parts:
            if hasattr(p, 'num'):  # los números se mudan, pero no se leen del revés
                g_ = p.num @ Matrix.Diagonal((-1, 1, 1, 1)) @ p.num.inverted()
                p.v = [Matrix.Diagonal((-1, 1, 1, 1)) @ (g_ @ Vector(q)) for q in p.v]
                continue
            p.v = [Vector((-q.x, q.y, q.z)) for q in p.v]
            p.f = [q[::-1] for q in p.f]
        b.marcas = {k.replace('_1', '_#').replace('_2', '_1').replace('_#', '_2'): (Vector((-v.x, v.y, v.z)), r) for k, (v, r) in b.marcas.items()}
    g.__name__ = 'espejo_' + fn.__name__
    return g

def rendija(b, k, c, w, h, d=F, giro=14, slot='rust'):
    """ojo entornado: una raja de fuego entre dos párpados de chapa"""
    c, sg = Vector(c), 1 if k == 1 else -1
    m = Matrix.Translation(c) @ base(d) @ Matrix.Rotation(radians(giro * sg), 4, 'Z')
    el = lambda x, y, z: [m @ Vector((cos(2 * pi * i / 16) * w / 2 * x, sin(2 * pi * i / 16) * h / 2 * y, z)) for i in range(16)]
    b.loft([el(1.05, 1.1, -.8), el(1.2, 1.5, -.2), el(1.18, 1.45, .4), el(1.0, 1.0, .35), el(.95, .9, -.2)], slot, angle=30, tint=1)
    b.loft([el(1.0, 1.0, 0), el(.6, .6, .12), el(.1, .1, .16)], 'glow2', angle=40, tint=1)
    b.lathe([(h * .42, .1), (h * .34, .26), (0, .3)], 'glow', 10, mat=m @ Matrix.Translation((-sg * w * .12, 0, 0)), tint=1)
    for s, a in ((1, h * 1.5), (-1, h * .75)):
        pol = [(-w * .62, s * h * .3), (w * .62, s * h * .3), (w * .55, s * (h * .3 + a * .7)), (w * .25, s * (h * .3 + a)), (-w * .25, s * (h * .3 + a)), (-w * .55, s * (h * .3 + a * .7))]
        chapa(b, pol[::s], m @ Vector((0, 0, .6)), d, .6, 'metal_painted', giro=giro * sg, bevel=.12, tint=1)
    b.marca('ojo_%d' % k, c + Vector(d).normalized() * .4, h * .8)

def faro(b, k, c, r, d=F, giro=12, largo=2.0, slot='steel'):
    """faro de locomotora: cañón, aro bruñido, lente de anillos y visera"""
    c, sg = Vector(c), 1 if k == 1 else -1
    m = Matrix.Translation(c) @ base(d)
    b.lathe([(r * .8, -largo), (r * 1.02, -largo * .7), (r * 1.02, 0), (r * 1.2, .05), (r * 1.2, .5), (r * 1.0, .6), (r * .94, .1)], slot, 18, mat=m, angle=30, tint=0)
    b.lathe([(r * .98, 0), (r * .7, r * .18), (0, r * .26)], 'glow2', 16, mat=m, tint=1)
    b.lathe([(r * .66, r * .16), (r * .7, r * .34), (r * .58, r * .34), (r * .54, r * .2)], 'rubber', 16, mat=m, closed=True, tint=0)
    b.lathe([(r * .4, r * .2), (r * .32, r * .36), (0, r * .42)], 'glow', 12, mat=m, tint=1)
    q, n = m @ Matrix.Rotation(radians(giro * sg), 4, 'Z'), 9
    arco = lambda R, z: [q @ Vector((cos(radians(12 + 156 * i / (n - 1))) * R, sin(radians(12 + 156 * i / (n - 1))) * R, z)) for i in range(n)]
    v = arco(r * 1.2, .1) + arco(r * 1.38, .1) + arco(r * 1.2, r * .95) + arco(r * 1.38, r * .95)
    f = []
    for i in range(n - 1):
        f += [(i, i + 1, i + 1 + 2 * n, i + 2 * n), (i + n + 1, i + n, i + 3 * n, i + 1 + 3 * n), (i + 2 * n, i + 1 + 2 * n, i + 1 + 3 * n, i + 3 * n), (i + 1, i, i + n, i + 1 + n)]
    f += [(0, 2 * n, 3 * n, n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)]
    b.add(v, f, 'metal_painted', angle=30, tint=1)
    b.marca('ojo_%d' % k, c + Vector(d).normalized() * r * .4, r * .8)
