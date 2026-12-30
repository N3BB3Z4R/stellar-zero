"""11 · Compadre Machete: taladora podrida por la selva. Dos focos de trabajo con cejas de musgo, parrilla que se ríe hasta las orejas, un tronco encendido por puro y la garra de troncos por mandíbula; la espalda es un camino de rollizos."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_lomo import *

D = 6.5         # a qué altura se pisa
CARA = -11.2    # plano de la cara
CASCO = tubular([(CARA + .2, 8.8, 5.4, 6.8, .4), (-7, 9.7, 5.5, 7.2, .4), (5, 9.7, 5.5, 7.2, .4), (12.8, 8.4, 5.4, 6.0, .4)], 4.2)

def sonrisa(t, s, sale=0.0):
    """la parrilla: t de oreja a oreja (-1 a 1), s de labio a labio (-1 abajo, 1 arriba)"""
    h = 2.05 * sqrt(max(0, 1 - abs(t) ** 3.2)) + .12
    return Vector((8.3 * t, CARA - .7 + .5 * t * t - sale, -4.0 + 3.5 * t * t + s * h))

def foco_malo(b, k, sg, c, R, giro, tapa):
    """foco de trabajo con párpado de chapa: `tapa`, a qué altura corta el cristal (en radios); `giro`, lo que cae hacia la nariz"""
    m = Matrix.Translation(Vector(c)) @ base((sg * .05, -1, -.06))
    b.lathe([(R * .8, -.9), (R * 1.1, -.6), (R * 1.24, .05), (R * 1.24, .5), (R * 1.02, .62), (R * .95, .1)], 'steel', 18, mat=m, angle=30, tint=0)
    b.lathe([(R * .98, 0), (R * .7, R * .16), (0, R * .24)], 'glow2', 16, mat=m, tint=1)
    b.lathe([(R * .46, R * .14), (R * .5, R * .32), (R * .38, R * .32), (R * .34, R * .2)], 'rubber', 14, mat=m, closed=True, tint=0)
    b.lathe([(R * .3, R * .2), (R * .22, R * .34), (0, R * .38)], 'glow', 10, mat=m, tint=1)
    q, a0 = m @ Matrix.Rotation(radians(giro * sg), 4, 'Z'), math.asin(tapa)
    pol = [(cos(a) * R * 1.34, sin(a) * R * 1.34) for a in [lerp(a0 * .75, pi - a0 * .75, i / 10) for i in range(11)]]
    v = [Vector((x, y, .1)) for x, y in pol] + [Vector((x * .9, lerp(y, R * tapa, .12), R * .5 + .35)) for x, y in pol]
    n = len(pol)
    b.add([q @ p for p in v], [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], 'metal_painted', bevel=.1, tint=1)
    b.tube([q @ Vector((x * R * 1.4, R * tapa * .98, R * .5 + .42)) for x in (-1, -.5, 0, .5, 1)], .2, 'rust', sides=5, tint=0)
    b.marca('ojo_%d' % k, m @ Vector((0, -R * .15, R * .4)), R * .75)
    return q

def tronco(b, p0, p1, r, slot='rust', testa='sand', lados=9):
    """rollizo con sus dos testas cortadas"""
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0).normalized()
    b.tube([p0, p0.lerp(p1, .5), p1], [r, r * b.rng.uniform(.94, 1.06), r], slot, sides=lados, angle=50, tint=0)
    for p, n in ((p0, -d), (p1, d)):
        b.lathe([(r * .86, -.02), (r * .84, .08), (r * .5, .06), (r * .46, .12), (0, .12)], testa, lados, mat=Matrix.Translation(p) @ base(n), angle=20, tint=0)

def oruga(b, sg):
    x, L, R, cy, cz = sg * 8.4, 7.6, 2.35, 1.0, -8.55
    per = 4 * L + 2 * pi * R
    n = 30
    for i in range(n):
        s = per * i / n
        if s < 2 * L: p, a = (cy - L + s, cz + R), 0
        elif s < 2 * L + pi * R:
            q = (s - 2 * L) / R; p, a = (cy + L + sin(q) * R, cz + cos(q) * R), -q
        elif s < 4 * L + pi * R: p, a = (cy + L - (s - 2 * L - pi * R), cz - R), pi
        else:
            q = (s - 4 * L - pi * R) / R; p, a = (cy - L - sin(q) * R, cz - cos(q) * R), pi - q
        m = Matrix.Translation((x, p[0], p[1])) @ Matrix.Rotation(a, 4, 'X')
        b.add([m @ Vector(q) for q in ((-1.9, -.62, -.2), (1.9, -.62, -.2), (1.9, .62, -.2), (-1.9, .62, -.2), (-1.9, -.3, .22), (1.9, -.3, .22), (1.9, .1, .22), (-1.9, .1, .22))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'steel' if i % 4 else 'rust')
    b.box((2.6, 2 * L + 1, 2 * R - .5), (x, cy, cz), 'rubber', bevel=0)
    for k in range(4):
        b.lathe([(1.5, -.2), (1.5, .25), (1.1, .3), (.5, .15), (.45, .5), (0, .5)], 'metal_painted' if k % 3 else 'steel', 10, mat=Matrix.Translation((x + sg * 1.3, cy - L + .3 + k * 4.85, cz)) @ base((sg, 0, 0)), angle=30, tint=1 if k % 3 else 0)

def cuerpo(b):
    r = b.rng
    alma(b, CASCO, 24, 6, 'rubber', .1)
    piel(b, CASCO, 18, 5, ('metal_painted', 'rust', 'metal_plate', 'metal_painted'), t=.24, pinta=.5, falta=.05, baila=.16, lado=-1, rem=.3, zona=lambda u, v: not .13 < u < .37)
    # la cara, de una pieza y pintada
    chapa(b, [(-8.4, -6.9), (8.4, -6.9), (9.7, -3.4), (10.3, .8), (9.3, 4.6), (7.2, 6.5), (-7.2, 6.5), (-9.3, 4.6), (-10.3, .8), (-9.7, -3.4)], (0, CARA + .3, 0), F, .55, 'metal_painted', bevel=.2, tint=1)
    for sg in (1, -1):
        parche(b, (sg * 8.3, CARA - .25, 2.9), F, 1.7, 2.2, 'rust', 9 * sg)
        remaches(b, (sg * 9.5, CARA - .27, .9), (sg * 8.7, CARA - .27, 4.4), 4, F, .2)
    parche(b, (-1.7, CARA - .25, 5.5), F, 2.0, 1.1, 'steel', 6)
    # ojos: focos de trabajo, uno más abierto que el otro, con cejas de musgo
    for k, sg, R, z, giro, tapa in ((1, 1, 2.05, 2.5, 25, .2), (2, -1, 2.4, 2.75, 15, .42)):
        q = foco_malo(b, k, sg, (sg * 4.5, CARA - .7, z), R, giro, tapa)
        for i in range(5):
            t = (i - 2) / 2
            mata(b, q @ Vector((t * R * 1.25, R * (1.22 - abs(t) * .32), .75)), .78, 3)
        for i in range(4):
            hoja(b, q @ Vector(((i - 1.5) * R * .6, R * 1.05, 1.3)), (sg * .25, -.2, -1), .9)
    # nariz: un tocón
    m = Matrix.Translation((0, CARA - .3, -.1)) @ base((0, -1, -.06))
    b.lathe([(1.75, -.2), (1.45, .5), (1.38, 1.5), (1.2, 1.55)], 'rust', 11, mat=m, angle=30)
    b.lathe([(1.22, 1.5), (1.2, 1.62), (.84, 1.6), (.8, 1.68), (.42, 1.66), (.38, 1.74), (0, 1.74)], 'sand', 11, mat=m, angle=20, tint=0)
    for sg in (1, -1):
        b.lathe([(.3, 1.6), (.26, 1.8), (0, 1.78)], 'rubber', 7, mat=m @ Matrix.Translation((sg * .5, -.35, 0)))
    mata(b, (.5, CARA - .9, 1.35), .8, 4)
    # la risa
    n = 18
    T = [-1 + 2 * i / n for i in range(n + 1)]
    b.loft([[sonrisa(t, s, q) for s, q in ((-1.12, -.4), (1.12, -.4), (1.12, .02), (-1.12, .02))] for t in T], 'lava', angle=40, tint=0)
    b.loft([[sonrisa(t * .97, s, q) for s, q in ((-.86, 0), (.86, 0), (.7, .16), (-.7, .16))] for t in T], 'glow2', angle=50, tint=.8)
    for a, z in ((1.1, 1), (-1.1, -1)):
        b.tube([sonrisa(t, a, .22) + Vector((0, 0, .1 * z)) for t in T], [.24 + .26 * (1 - t * t) for t in T], 'rust' if z > 0 else 'steel', sides=6, angle=50, tint=0)
    def pala(t0, t1, s0, s1, slot, pico=.0):
        tm = (t0 + t1) / 2
        w = [(t0, s0), (t1, s0), (lerp(t1, tm, pico), s1), (lerp(t0, tm, pico), s1)]
        v = [sonrisa(t, s, .1) for t, s in w] + [sonrisa(lerp(t, tm, .16), s * .96, .62 if i < 2 else .5) for i, (t, s) in enumerate(w)]
        b.add(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot, bevel=.06, tint=0)
    U = [-.93, -.76, -.56, -.34, -.115, .115, .34, .56, .76, .93]
    for i in range(9):
        if i == 6: continue                     # el que le falta
        pala(U[i] + .012, U[i + 1] - .012, 1.0, -.02 if i % 4 else -.3, 'brass' if i == 3 else 'snow', .12 if i % 4 else .62)
    for i in range(8):
        a, c = (U[i] + U[i + 1]) / 2, (U[i + 1] + U[i + 2]) / 2
        pala(a + .012, c - .012, -1.0, -.18, 'steel' if i == 2 else 'snow', .5)
    for sg in (1, -1):                          # comisuras
        b.lathe([(.7, -.2), (.62, .5), (0, .62)], 'brass', 9, mat=Matrix.Translation(sonrisa(sg * 1.0, 0)) @ base(F), angle=30)
    b.marca('boca', Vector((0, CARA - 1.2, -4.0)), 2.6)
    # el puro: un tronco encendido
    p0, p1 = Vector((4.6, CARA - .9, -3.4)), Vector((10.9, CARA - 1.6, -4.6))
    tronco(b, p0, p1, .82)
    d = (p1 - p0).normalized()
    b.lathe([(.86, -.5), (.88, .1), (.55, .38), (0, .45)], 'glow2', 9, mat=Matrix.Translation(p1) @ base(d), tint=1)
    b.lathe([(.88, -.2), (.92, .0), (.88, .2)], 'brass', 9, mat=Matrix.Translation(p0.lerp(p1, .42)) @ base(d), closed=False)
    tubo(b, [p1 + Vector((.3, 0, .6)), p1 + Vector((.9, .3, 2.0)), p1 + Vector((.3, .6, 3.4)), p1 + Vector((1.1, .9, 4.8))], (.42, .1), 'concrete', 6, 3)
    # mandíbula: la garra de troncos, dos dedos por lado
    for sg in (1, -1):
        for j, (y, k) in enumerate(((CARA - .6, 1.0), (CARA + 1.0, .86))):
            pts = [Vector((sg * x * k, y - q, z)) for x, q, z in ((7.6, 0, -6.2), (9.0, .3, -8.0), (8.2, .55, -9.9), (5.6, .7, -10.6), (3.2, .8, -9.5))]
            c = cr(pts, 3)
            b.tube(c, [lerp(.95, .12, (i / (len(c) - 1)) ** 1.5) for i in range(len(c))], 'steel' if j == 0 else 'rust', sides=5, angle=30, tint=0)
        b.cyl(1.25, 2.9, (sg * 7.5, CARA + .4, -6.2), 'metal_painted', rot=(90, 0, 0), segs=10, bevel=.12, tint=1)
        b.rod((sg * 4.4, CARA + .2, -6.6), (sg * 8.3, CARA - .1, -8.6), .28, 'brass', 6)
        oruga(b, sg)
        b.box((3.2, 5, 2.4), (sg * 6.9, -1, -6.9), 'metal_plate', bevel=.15)
        tobera(b, 1 if sg > 0 else 2, (sg * 3.2, 4.0, -7.4), 1.9, 2.6)
        # heridas
        hueco(b, (sg * 9.7, -3.4, 1.0), (sg, -.45, .1), 2.0, vigas=5, petalos=7)
        hueco(b, (sg * 9.0, 3.0, 5.9), (sg * .5, -.1, 1), 1.35, vigas=3, petalos=6, brasas=3)
        # la selva se lo come: lianas por el costado y musgo en los cantos
        liana(b, (sg * 9.4, -9.5, 5.6), (sg * 10.1, -5.4, 2.8), 1.6, .15, 4)
        liana(b, (sg * 9.6, 5.4, 5.6), (sg * 9.2, 12.4, 5.4), 3.2, .17, 7)
        for i in range(6):
            mata(b, (sg * r.uniform(8.0, 9.2), -8 + i * 4.0, 5.9), r.uniform(.6, 1.0), 3)
    hueco(b, (0, CARA - .3, 5.0), (0, -1, .1), 1.25, vigas=3, petalos=6, brasas=4)
    hueco(b, (0, CARA + .1, -8.0), (0, -1, -.35), 1.5, vigas=3, cables=3)
    b.box((8.4, 9, 2.2), (0, -5.6, -7.3), 'metal_plate', bevel=.2)
    # la espalda: camino de rollizos atados, de la frente a la cola
    y, i = CARA + .75, 0
    while y < 13.2:
        R, x0, x1 = r.uniform(.62, .7), -7.0 - r.uniform(0, .5), 7.0 + r.uniform(0, .5)
        z = D - R * .924 + r.uniform(-.05, .06)
        b.lathe([(R, x0), (R * r.uniform(.98, 1.02), 0), (R, x1)], 'sand' if i % 3 else 'rust', 8, mat=Matrix.Translation((0, y, z)) @ base((1, 0, 0)), phase=pi / 8, angle=60, tint=0)
        for sg, x in ((1, x1), (-1, x0)):
            b.lathe([(R * .82, 0), (R * .5, .05), (0, .09)], 'sand', 8, mat=Matrix.Translation((x, y, z)) @ base((sg, 0, 0)), phase=pi / 8, angle=15, tint=0)
        y += R * 1.9
        i += 1
    for sg in (1, -1):          # largueros con estacas pintadas
        tronco(b, (sg * 7.7, CARA + 1.2, D + .05), (sg * 7.7, 13.3, D + .05), .5, 'metal_painted')
        for k in range(6):
            q = Vector((sg * 7.8, -9.4 + k * 4.3, D + .3))
            diente(b, q, (sg * .35, 0, 1), 1.5, .26, 'steel' if k % 2 else 'snow', 5)
    hueco_raso(b, (0, 9.4, D), 2.5, .12)
    chapa(b, recto(13, 8.5), (0, 12.7, -.2), (0, 1, 0), .4, 'rust', bevel=.12)
    for x in (-4.2, 0, 4.2):
        b.box((2.6, .5, 5.6), (x, 13.2, -.2), 'grate' if x else 'metal_painted', bevel=.06, tint=0 if x else 1)
    numero(b, '11', (0, 13.46, .4), (0, 1, 0), 2.2)
    b.marca('lomo', (0, 1.0, D), 7.0)

def disco(b, m, R, n=18):
    """sierra circular: dientes con su gancho"""
    pol = []
    for i in range(n):
        a = 2 * pi * i / n
        for q, k in ((0, .84), (.62, 1.0), (.72, .985), (.8, .86)):
            t = a + q * 2 * pi / n
            pol.append((cos(t) * R * k, sin(t) * R * k))
    k = len(pol)
    v = [(x, y, -.16) for x, y in pol] + [(x, y, .16) for x, y in pol] + [(0, 0, -.16), (0, 0, .16)]
    b.add(v, [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)] + [(i + k, (i + 1) % k + k, 2 * k + 1) for i in range(k)] + [((i + 1) % k, i, 2 * k) for i in range(k)], 'steel', mat=m, angle=30, tint=0)
    for s in (1, -1):
        q = m @ Matrix.Translation((0, 0, .17 * s)) @ (Matrix.Identity(4) if s > 0 else Matrix.Rotation(pi, 4, 'X'))
        b.lathe([(R * .72, 0), (R * .7, .07), (R * .54, .07), (R * .52, 0)], 'metal_painted', 18, mat=q, tint=1, closed=True, angle=30)
        b.lathe([(R * .3, 0), (R * .27, .3), (R * .12, .36), (R * .1, .7), (0, .7)], 'brass', 10, mat=q, angle=30)
        b.bolts([q @ Vector((cos(a) * R * .22, sin(a) * R * .22, .3)) for a in [i * pi / 3 for i in range(6)]], .16, q.to_3x3() @ UP)

def brazo(b):
    H, C, S_ = Vector((10.4, -3.6, 1.0)), Vector((14.4, -5.6, -3.0)), Vector((13.4, -9.6, 3.4))
    b.lathe([(1.9, -.7), (2.1, -.3), (2.1, .5), (1.4, .9), (0, .95)], 'metal_painted', 12, mat=Matrix.Translation(H) @ base((1, -.4, 0)), angle=30, tint=1)
    b.beam(H, C, 1.9, 'metal_painted', h=1.5, bevel=.16, tint=1)
    b.beam(C, S_ + Vector((0, .9, 0)), 1.5, 'metal_painted', h=1.2, bevel=.14, tint=1)
    poleas(b, C, 1.55, 2.2, (.3, -1, 0), 'rust')
    b.rod(H + Vector((1.2, -.6, 1.4)), C.lerp(S_, .35) + Vector((.6, 0, .4)), .34, 'steel', 7)
    b.rod(H + Vector((1.2, -.6, 1.4)), (H + C.lerp(S_, .35)) / 2 + Vector((.9, -.3, .9)), .5, 'rust', 7)
    m = Matrix.Translation(S_) @ base((.12, -1, .05))
    disco(b, m, 4.3)
    b.box((1.8, 1.5, 1.8), S_ + Vector((0, 1.1, 0)), 'rust', bevel=.14)
    ar = [2 * pi * (.02 + .4 * i / 9) for i in range(10)]       # protector, por arriba y por fuera
    b.loft([[m @ Vector((cos(a) * R, sin(a) * R, z)) for R, z in ((4.0, -.62), (4.55, -.62), (4.55, .5), (4.4, .5), (4.4, -.42), (4.0, -.42))] for a in ar], 'metal_painted', angle=40, tint=1)
    tubo(b, [H + Vector((.4, -1, 1.6)), (15.4, -5.0, .2), (14.8, -7.2, 1.6), S_ + Vector((.5, 1.4, .6))], .2, 'rubber', 5)
    liana(b, C + Vector((-.6, -.6, -.6)), C + Vector((.5, -.4, -4.4)), 0, .16, 5, 4)
    liana(b, H + Vector((.6, -.9, -1.0)), C + Vector((0, -.9, -.4)), 1.7, .16, 5)
    mata(b, C + Vector((0, -.4, 1.2)), 1.0, 4)
    mata(b, S_.lerp(C, .4) + Vector((0, -.5, .5)), .8, 3)
    bandera(b, H.lerp(C, .4) + Vector((0, -1.0, -.7)), 1.9, 2.8, n=4, tint=0)

def chimenea(b):
    """dos escapes torcidos con lianas y un racimo de focos"""
    O = Vector((9.0, 3.0, 6.0))
    b.box((2.7, 3.4, 1.4), O + Vector((.1, 0, .2)), 'rust', bevel=.16)
    escape(b, [O + Vector((0, -.8, .4)), O + Vector((.2, -.8, 3.2)), O + Vector((1.0, -1.0, 5.2)), O + Vector((2.7, -1.6, 6.6))], .82, 'metal_painted')
    escape(b, [O + Vector((.3, .9, .4)), O + Vector((.8, .9, 2.4)), O + Vector((2.0, .7, 3.8)), O + Vector((3.7, .2, 4.4))], .6, 'rust')
    for z in (1.6, 3.0):
        b.lathe([(.84, -.2), (1.02, -.16), (1.02, .16), (.84, .2)], 'brass', 10, mat=Matrix.Translation(O + Vector((.05 + z * .04, -.8, z))), closed=True)
    b.tube([O + Vector((-1.2, -1.9, 1.6)), O + Vector((2.6, -1.9, 1.9))], .2, 'steel', sides=5)
    for x, z, R in ((-.7, 2.3, .72), (.9, 2.5, .8), (2.5, 2.6, .66)):
        foco(b, O + Vector((x, -2.2, z)), (.05, -1, -.12), R, 'metal_painted', 1)
    p = [O + Vector((cos(i * 1.15) * 1.12 + .05 * i * i * .09, -.9 + sin(i * 1.15) * 1.12, .8 + i * .37)) for i in range(12)]
    b.tube(p, .17, 'moss', sides=4, tint=0)
    for i in range(1, 12, 2):
        hoja(b, p[i], (cos(i * 1.15), sin(i * 1.15) - .4, -.6), 1.1)
    liana(b, O + Vector((2.6, -1.7, 6.2)), O + Vector((3.9, -.4, 4.2)), 1.6, .15, 5)
    liana(b, O + Vector((3.3, .1, 4.0)), O + Vector((2.6, -.3, .2)), 0, .15, 4, 3)
    mata(b, O + Vector((.6, -1.6, .9)), .9, 4)

def motosierra(b, m, L, k, pinta):
    """x a lo ancho, y hacia la punta, z hacia quien mira"""
    n0 = len(b.parts)
    b.box((1.9, 2.3, 1.7), (0, 1.0, 0), pinta, bevel=.18, tint=1 if pinta == 'metal_painted' else 0)
    b.lathe([(.62, 0), (.58, .16), (.2, .2), (.16, .3), (0, .3)], 'steel', 9, mat=Matrix.Translation((.15, 1.0, .85)), angle=30)
    b.tube([(-.95, .3, 0), (-1.6, .6, 0), (-1.55, 1.7, 0), (-.95, 2.0, 0)], .17, 'rubber', sides=4)
    w = .62
    pol = [(-w, 2.0), (w, 2.0), (w, L - .6), (w * .62, L - .12), (0, L), (-w * .62, L - .12), (-w, L - .6)]
    plancha(b, pol, -.11, .22, 'metal_plate', tint=0)
    plancha(b, [(-w * .4, 2.4), (w * .4, 2.4), (w * .4, L - 1), (-w * .4, L - 1)], .11, .05, 'brass', tint=0)
    paso = .62
    N = int((L - 2.6) / paso)
    P_ = [((sg * w, 2.4 + (i + .5) * paso), (sg, .35)) for sg in (1, -1) for i in range(N)] + [((w * .6, L - .2), (.7, .8)), ((0, L), (0, 1)), ((-w * .6, L - .2), (-.7, .8))]
    for (x, y), (dx, dy) in P_:
        c, d = Vector((x, y, 0)), Vector((dx, dy, 0)).normalized()
        e = Vector((-d.y, d.x, 0)) * .3
        b.add([c + e, c - e, c + d * .5, c + Vector((0, 0, .24)), c - Vector((0, 0, .24))], [(0, 2, 3), (2, 1, 3), (1, 0, 3), (2, 0, 4), (1, 2, 4), (0, 1, 4)], 'snow' if pinta != 'rust' else 'brass', angle=20, tint=0)
    for p in b.parts[n0:]:
        p.v = [m @ Vector(q) for q in p.v]

def corona(b):
    """siete motosierras en abanico: el penacho"""
    arco = [Vector((sin(a) * 7.2, CARA + .5, 4.9 + cos(a) * 1.9)) for a in [radians(-78 + 156 * i / 14) for i in range(15)]]
    b.tube(arco, .62, 'rust', sides=7, angle=50)
    b.tube([p + Vector((0, -.55, -.35)) for p in arco], .22, 'brass', sides=5)
    for i in range(7):
        a = radians(-69 + 23 * i)
        p = Vector((sin(a) * 6.6, CARA + .3 - .25 * (i % 2), 4.9 + cos(a) * 2.1))
        m = Matrix.Translation(p) @ base(F) @ Matrix.Rotation(-a, 4, 'Z')
        motosierra(b, m, 6.25 if i == 3 else 5.4 if i % 2 else 5.9, i, ('metal_painted', 'coral', 'rust')[(i if i < 4 else 6 - i) % 3])
    for x in (-3.2, 3.2):
        b.box((1.1, 1.3, 1.6), (x, CARA + .2, 6.1), 'metal_plate', bevel=.1)
    for x0, x1 in ((-5.4, -1.6), (1.2, 5.6)):
        liana(b, (x0, CARA - .7, 6.4), (x1, CARA - .7, 6.7), .9, .14, 5)

def machete(b):
    """quince metros, mellado, con el filo recién sacado"""
    m = Matrix.Translation((-.4, -13.1, -13.3)) @ base(F) @ Matrix.Rotation(radians(-36), 4, 'Z')
    n0 = len(b.parts)
    lomo_ = [(1.05, 3.4), (1.15, -4.4), (.5, -6.4), (-.9, -7.6)]
    filo = [(-2.25, -6.4), (-2.45, -5.0), (-2.0, -2.4), (-1.35, .4), (-1.0, 3.4)]
    plancha(b, (lomo_ + filo)[::-1], -.2, .4, 'rust', tint=0)
    R = b.rng
    corte = [Vector((x, y, 0)) for x, y in [(-.9, -7.6)] + filo]
    corte = cr(corte, 3)
    v, f = [], []
    for i, p in enumerate(corte):       # el filo, claro y con mellas
        mella = .1 if i % 5 == 3 else .62
        fuera = Vector((-1, -.35 if i < 4 else .1, 0)).normalized()
        v += [p + Vector((.55, .1, .24)), p + Vector((.55, .1, -.24)), p + fuera * mella]
    for i in range(len(corte) - 1):
        a, c = i * 3, i * 3 + 3
        f += [(a, c, c + 2, a + 2), (c + 1, a + 1, a + 2, c + 2), (c, a, a + 1, c + 1)]
    f += [(0, 1, 2), (len(v) - 1, len(v) - 2, len(v) - 3)]
    b.add(v, f, 'snow', angle=20, tint=0)
    b.add([(.9, 2.6, .21), (.95, -4.2, .21), (.45, -4.4, .21), (.4, 2.6, .21), (.9, 2.6, .27), (.95, -4.2, .27), (.45, -4.4, .27), (.4, 2.6, .27)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'metal_painted', tint=1)
    for x in (-1.15, .05):      # una cara pintada: ojos y risa
        b.lathe([(.36, .2), (.34, .28), (0, .28)], 'rubber', 8, mat=Matrix.Translation((x, -4.0, 0)))
    b.tube([(-1.5 + .33 * i, -5.05 - .42 * sin(pi * i / 6), .25) for i in range(7)], .11, 'rubber', sides=4)
    for i in range(1, 6):
        x, y = -1.5 + .33 * i, -5.05 - .42 * sin(pi * i / 6)
        b.tube([(x, y + .22, .25), (x, y - .22, .25)], .07, 'rubber', sides=3)
    b.box((3.4, .6, 1.1), (0, 3.6, 0), 'brass', bevel=.1)
    b.loft([[Vector((x * k, y, z * k)) for x, z in ((-.8, -.45), (.8, -.45), (.95, 0), (.8, .45), (-.8, .45), (-.95, 0))] for y, k in ((3.8, .9), (4.6, 1.0), (5.6, .86), (6.6, 1.0), (7.3, 1.25), (7.7, 1.0))], 'sand', angle=40, tint=0)
    for y in (4.5, 5.1, 5.7, 6.3):
        b.lathe([(1.0, -.16), (1.06, 0), (1.0, .16)], 'rubber' if y != 5.1 else 'fabric', 8, mat=Matrix.Translation((0, y, 0)) @ base((0, 1, 0)) @ Matrix.Diagonal((1, .56, 1, 1)))
    b.tube([(cos(a) * .6, 8.0 + sin(a) * .7, 0) for a in [2 * pi * i / 8 for i in range(8)]], .22, 'steel', sides=5, closed=True)
    for p in b.parts[n0:]:
        p.v = [m @ Vector(q) for q in p.v]
    cadena(b, m @ Vector((0, 8.5, 0)), (1.4, CARA - .6, -6.9), .5, .5, g=.34)
    cadena(b, m @ Vector((-.9, 4.0, 0)), (-.6, CARA - .6, -7.4), .3, .46, g=.34)
    liana(b, m @ Vector((-.4, 5.2, .5)), m @ Vector((1.2, .6, .3)), .4, .13, 5)

if __name__ == '__main__':
    caudillo_lomo(11, {'cuerpo': cuerpo, 'pieza_1': brazo, 'pieza_2': espejo(brazo), 'pieza_3': chimenea, 'pieza_4': espejo(chimenea), 'pieza_5': corona, 'pieza_6': machete, 'corazon': corazon((0, 9.4, D + 1.75), 2.0)}, D, CARA + .8, 13, pint=(.13, .30, .03))
