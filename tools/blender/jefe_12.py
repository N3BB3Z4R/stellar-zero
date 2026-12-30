"""12 · Sor Eclipse: módulo lunar con hábito. Visor negro donde se refleja la Tierra, ojos entornados al cielo y una sonrisa que no debería estar ahí; toca de paneles solares, manos de tren de aterrizaje que rezan y un eclipse por halo. Su velo, de la frente a la cola, es la espalda que se pisa."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_lomo import *

D = 6.2
VC, VR = Vector((0, -10.5, .7)), Vector((4.9, 3.5, 4.5))     # el visor: centro y semiejes
CABEZA = tubular([(-11.4, 5.7, 4.9, 5.5, .6), (-10.9, 6.6, 5.2, 6.1, .6), (-8, 7.4, 5.4, 6.6, .55), (-3, 7.4, 5.4, 6.8, .5)], 2.7)

def vis(x, z, sale=0.0):
    """punto del cristal, visto de cara, en (x, z) desde el centro del visor"""
    k = sqrt(max(.02, 1 - (x / VR.x) ** 2 - (z / VR.z) ** 2))
    p = Vector((x, -VR.y * k, z))
    n = Vector((x / VR.x ** 2, -k / VR.y, z / VR.z ** 2)).normalized()
    return VC + p + n * sale

def pegado(b, pol, s0, s1, slot, **kw):
    """calcomanía con espesor sobre el cristal, de contorno convexo"""
    c = (sum(x for x, _ in pol) / len(pol), sum(z for _, z in pol) / len(pol))
    n = len(pol)
    M_ = [((x + c[0]) / 2, (z + c[1]) / 2) for x, z in pol]
    v = [vis(x, z, s0) for x, z in pol] + [vis(x, z, s1) for x, z in pol] + [vis(x, z, s1) for x, z in M_] + [vis(*c, s1), vis(*c, s0)]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, j + n, i + n), (i + n, j + n, j + 2 * n, i + 2 * n), (i + 2 * n, j + 2 * n, 3 * n), (j, i, 3 * n + 1)]
    return b.add(v, f, slot, angle=50, **kw)

def habito(u, v, r=None):
    """campana de lámina dorada: u alrededor, v de arriba (0) abajo (1)"""
    a = 2 * pi * u
    c, s = cos(a), sin(a)
    e = lerp(4.6, 2.5, v)
    k = (abs(c) ** e + abs(s) ** e) ** (-1 / e)
    sx, sy = lerp(7.9, 13.4, v ** 1.35), lerp(10.6, 11.0, v)
    pl = 1 + (.012 + .075 * v) * cos(a * 17)
    y = s * k * sy * pl + 1.35
    if y < -10.9: y = lerp(y, -10.9, .75)
    return Vector((c * k * sx * pl, y, lerp(D - .55, -10.4, v)))

def cuerpo(b):
    r = b.rng
    # hábito: lámina dorada arrugada, a facetas
    nu, nv = 68, 9
    R = []
    for j in range(nv + 1):
        fila = []
        for i in range(nu):
            p = habito(i / nu, j / nv)
            k = .32 if 0 < j < nv else 0
            fila.append(p + Vector((r.uniform(-k, k), r.uniform(-k, k) * .7, r.uniform(-k, k) - (.55 * r.random() if j == nv else 0))))
        R.append(fila)
    b.loft(R, 'brass', angle=8, tint=.95)
    for v0, w in ((.36, .3), (.72, .36)):       # cintas negras que la atan
        b.tube([habito(i / 34, v0) * 1.012 for i in range(34)], w, 'rubber', sides=4, closed=True, tint=0)
    for i in range(20):         # remiendos de cinta de aluminio
        u, v = r.random(), r.uniform(.12, .92)
        p = habito(u, v)
        n = (habito(u + .01, v) - habito(u - .01, v)).cross(habito(u, min(1, v + .02)) - habito(u, v - .02)).normalized()
        n = n if n.dot(p - Vector((0, 1, p.z))) > 0 else -n
        if abs(p.x) > 4:
            chapa(b, recto(r.uniform(1.2, 2.2), r.uniform(.8, 1.4)), p + n * .1, n, .14, 'snow' if i % 3 else 'steel', giro=r.uniform(0, 90), bevel=0, tint=0)
    # escapulario negro con ribete blanco, de la barbilla al bajo
    for x0, x1, s, y in ((-3.3, 3.3, 'snow', 0), (-2.8, 2.8, 'rubber', -.2)):
        b.loft([[Vector((x, -11.35 + y - q, z)) for x, q in ((x0 * k, 0), (x1 * k, 0), (x1 * k, .3), (x0 * k, .3))] for z, k in ((-3.0, .9), (-6.5, 1.0), (-10.6 - .2 * (y == 0), 1.18))], s, angle=30, tint=0)
    # cabeza: la toca blanca
    alma(b, CABEZA, 26, 5, 'snow', 0, tint=0)
    for v in (.42, .8):
        b.tube([CABEZA(i / 26, v) * 1.004 for i in range(26)], .16, 'steel', sides=4, closed=True, tint=0)
    # babero: tres volantes de paneles blancos
    for k, (R0, z, y) in enumerate(((8.6, -3.6, -11.0), (7.3, -3.2, -11.35), (6.0, -2.8, -11.7))):
        N = 13
        for i in range(N):
            a0, a1 = [pi + pi * (i + q) / N for q in (.04, .96)]
            q = lambda a, R_, dy: Vector((cos(a) * R_, y + dy + .5 * abs(cos(a)) ** 2 * 2, z + sin(a) * R_ * .62))
            p = [q(a0, R0 * .55, 0), q(a1, R0 * .55, 0), q(a1, R0, -.35), q(a0, R0, -.35)]
            b.add(p + [x + Vector((0, -.22, .05)) for x in p], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'snow' if (i + k) % 7 else 'steel', tint=0)
    # visor
    aro = [Vector((cos(a) * VR.x * 1.02, -11.35 - .2 * abs(sin(a)), VC.z + sin(a) * VR.z * 1.02)) for a in [2 * pi * i / 26 for i in range(26)]]
    b.tube(aro, .72, 'snow', sides=7, closed=True, angle=50, tint=0)
    b.tube([Vector((p.x * .965, p.y - .5, VC.z + (p.z - VC.z) * .965)) for p in aro], .26, 'brass', sides=6, closed=True, tint=1)
    n1, n2 = 22, 7
    v = [vis(0, 0)]
    for j in range(1, n2 + 1):
        q = sin(pi / 2 * j / n2 * .97)
        v += [vis(cos(2 * pi * i / n1) * VR.x * q, sin(2 * pi * i / n1) * VR.z * q) for i in range(n1)]
    f = [(0, 1 + i, 1 + (i + 1) % n1) for i in range(n1)] + [(1 + j * n1 + i, 1 + (j + 1) * n1 + i, 1 + (j + 1) * n1 + (i + 1) % n1, 1 + j * n1 + (i + 1) % n1) for j in range(n2 - 1) for i in range(n1)] + [tuple(1 + (n2 - 1) * n1 + i for i in range(n1))]
    b.add(v, f, 'rubber', angle=60, tint=0)
    # la Tierra reflejada, arriba a un lado
    tx, tz, tr = .75, 2.95, 1.12
    pegado(b, [(tx + cos(a) * tr, tz + sin(a) * tr * .92) for a in [2 * pi * i / 16 for i in range(16)]], -.05, .05, 'ice', tint=0)
    for pol, s in (([(-.55, .1), (-.2, -.1), (.05, .2), (-.1, .62), (-.5, .55)], 'moss'), ([(.1, -.62), (.45, -.45), (.5, .0), (.2, .12)], 'moss'), ([(-.75, -.35), (.1, -.42), (.3, -.28), (-.5, -.16)], 'snow'), ([(.0, .7), (.6, .35), (.66, .5), (.25, .85)], 'snow')):
        pegado(b, [(tx + x * tr, tz + z * tr * .92) for x, z in pol], 0, .1, s, tint=0)
    pegado(b, [(-3.5, 1.9), (-3.1, 2.0), (-1.95, 3.35), (-2.35, 3.4)], -.03, .04, 'steel', tint=0)      # brillo del cristal
    # ojos entornados, mirando al cielo: media luna de fuego bajo un párpado de oro
    for k, sg in ((1, 1), (2, -1)):
        g = lambda x, z: (sg * (2.15 + x * cos(.24) + z * sin(.24)), .3 - x * sin(.24) + z * cos(.24))
        pegado(b, [g(-1.4, 0)] + [g(cos(a) * 1.4, sin(a) * 1.15) for a in [pi + pi * i / 9 for i in range(1, 9)]] + [g(1.4, 0)], .02, .14, 'glow2', tint=1)
        pegado(b, [g(cos(a) * .46 - .12, sin(a) * .46 - .42) for a in [2 * pi * i / 9 for i in range(9)]], .14, .24, 'glow', tint=1)
        pegado(b, [g(-1.72, -.1), g(1.72, -.1), g(1.45, .62), g(.6, 1.0), g(-.6, 1.0), g(-1.45, .62)], .04, .42, 'brass', tint=1)
        for i in range(4):      # pestañas de antena
            x = -1.2 + i * .85
            q = vis(*g(x, -.02), .4)
            b.tube([q, q + Vector((sg * (x * .25 + .1), -.5, -.1)), q + Vector((sg * (x * .5 + .25), -.75, .22))], .06, 'steel', sides=3)
        # lágrima de soldadura
        b.tube([vis(*g(.9, -1.0), .06), vis(sg * 3.2, -1.0, .06), vis(sg * 3.15, -1.8, .06)], [.09, .13, .2], 'glow2', sides=4, tint=.4)
    # sonrisa: fina, larguísima y llena de agujas
    N = 16
    su = lambda t: (3.75 * t, -2.55 + 1.75 * abs(t) ** 2.1 + .55 * (1 - t * t) ** .7)
    ba = lambda t: (3.75 * t, -2.55 + 1.75 * abs(t) ** 2.1 - .62 * (1 - t * t) ** .7)
    T = [-1 + 2 * i / N for i in range(N + 1)]
    b.loft([[vis(*ba(t), -.05), vis(*su(t), -.05), vis(*su(t), .1), vis(*ba(t), .1)] for t in [x * .985 for x in T]], 'glow2', angle=60, tint=.8)
    for i in range(N - 1):
        t0, t1 = T[i] + .06, T[i + 1] + .06
        tm = (t0 + t1) / 2
        for A, B_ in ((su, ba), (ba, su)):
            if A is ba and i % 2: continue
            p, q, h = A(t0 * .98), A(t1 * .98), B_(tm * .98)
            m_ = A(tm * .98)
            h = (h[0], lerp(m_[1], h[1], .74 if A is su else .5))
            b.add([vis(*p, .08), vis(*q, .08), vis(*h, .16), vis(*m_, .4)], [(0, 2, 1), (0, 1, 3), (1, 2, 3), (2, 0, 3)], 'snow', angle=20, tint=0)
    for fn in (su, ba):
        b.tube([vis(*fn(t), .1) for t in T], .11, 'brass', sides=4, tint=1)
    b.marca('boca', vis(0, -2.4, .5), 1.7)
    for k, sg in ((1, 1), (2, -1)):
        b.marca('ojo_%d' % k, vis(sg * 2.15, .25, .4), 1.05)
    # rosario de tanques con un satélite por medalla
    for i in range(15):
        a = pi + pi * i / 14
        p = Vector((cos(a) * 6.6, -12.35 + 1.0 * cos(a) ** 2, -4.6 + sin(a) * 3.6))
        bola(b, p, .5 if i % 4 else .72, 'brass' if i % 4 else 'steel', 1, tint=1 if i % 4 else 0)
    b.box((1.0, .8, 1.3), (0, -12.6, -9.2), 'steel', bevel=.08)
    for sg in (1, -1):
        b.box((1.5, .12, .9), (sg * 1.45, -12.6, -9.2), 'rubber', bevel=0)
        # heridas: hombros y sienes
        hueco(b, (sg * 9.6, -5.4, -1.2), (sg, -.6, .05), 2.0, vigas=5, petalos=7)
        hueco(b, (sg * 7.5, -6.6, 2.6), (sg, -.35, .25), 1.5, vigas=4, petalos=6, brasas=4)
        tobera(b, 1 if sg > 0 else 2, (sg * 5.2, 3.0, -10.0), 2.2, 2.4)
        # velas a los lados del velo
        for i in range(6):
            q = Vector((sg * (7.9 + .25 * (i % 2)), -4.4 + i * 3.3, D - .5))
            h = 1.5 + .8 * ((i * 7) % 3) / 2
            b.lathe([(.62, 0), (.72, .35), (.42, .4), (.4, h), (.3, h + .1), (0, h + .06)], 'snow', 8, mat=Matrix.Translation(q), angle=30, tint=0)
            b.lathe([(.05, 0), (.2, .3), (.13, .6), (0, 1.0)], 'glow2', 6, mat=Matrix.Translation(q + Vector((0, 0, h + .1))), tint=1)
    hueco(b, (0, -11.9, -8.6), (0, -1, -.2), 1.4, vigas=3, cables=3, brasas=4)
    # el velo: paneles solares negros con marco blanco, alfombra roja y flecos de oro
    y0, y1 = -8.6, 13.2
    b.box((14.6, y1 - y0, .5), (0, (y0 + y1) / 2, D - .42), 'snow', bevel=0, tint=0)
    b.loft([[Vector((x, y, z)) for x in (-6.4, 6.4) for z in ((D - .75, D - .15 - q) if x < 0 else (D - .15 - q, D - .75))] for y, q in ((-11.2, .35), (-9.8, .08), (y0, 0))], 'snow', angle=50, tint=0)
    ny, nx = 11, 3
    dy = (y1 - y0) / ny
    for j in range(ny):
        for sg in (1, -1):
            for i in range(nx):
                x = sg * (2.55 + i * 1.72)
                g = r.uniform(-.02, .05)
                b.box((1.56, dy - .2, .16), (x, y0 + dy * (j + .5), D - .1 + g), 'rubber' if r.random() > .07 else 'steel', bevel=0, tint=0)
    b.box((3.0, y1 - y0 + .4, .16), (0, (y0 + y1) / 2 + .2, D - .06), 'fabric', bevel=0, tint=0)
    for sg in (1, -1):
        b.box((.22, y1 - y0 + .4, .2), (sg * 1.56, (y0 + y1) / 2 + .2, D - .04), 'brass', bevel=0, tint=1)
        b.beam((sg * 7.35, y0, D - .1), (sg * 7.35, y1, D - .1), .34, 'brass', bevel=0, tint=1)
    for i in range(6):          # rombos de oro en la alfombra: marcan el paso
        y = -6.6 + i * 2.5 + (1.6 if i > 1 else -1.2 if i < 1 else 0) * 0
        if abs(y + 3.6) > 2.4:
            b.add([(0, y - .9, D + .03), (.75, y, D + .03), (0, y + .9, D + .03), (-.75, y, D + .03), (0, y - .9, D + .07), (.75, y, D + .07), (0, y + .9, D + .07), (-.75, y, D + .07)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'brass', tint=1)
    hueco_raso(b, (0, -3.6, D), 1.9, .1)
    hueco_raso(b, (0, 9.4, D), 2.4, .1)
    for i in range(7):          # la cola del velo, colgando por detrás
        x = (i - 3) * 2.05
        chapa(b, recto(1.9, 7.0 - abs(i - 3) * .7, cor=.12), (x, 13.05, D - 4.0 + abs(i - 3) * .35), (0, 1, .04), .22, 'fabric' if i == 3 else 'snow' if i % 2 else 'rubber', bevel=0, tint=0)
    b.marca('lomo', (0, 2.0, D), 7.0)

def ala(u, v):
    """ala de la toca: u, de la sien a la punta; v, del borde de abajo al de arriba"""
    ab = [(0, Vector((6.7, -10.4, -2.4))), (.3, Vector((10.2, -10.6, -1.0))), (.65, Vector((14.4, -9.0, 3.2))), (1, Vector((17.0, -7.4, 9.0)))]
    ar = [(0, Vector((6.9, -8.8, 6.6))), (.3, Vector((9.6, -8.8, 8.2))), (.65, Vector((13.4, -7.8, 10.6))), (1, Vector((17.2, -7.0, 13.4)))]
    f = lambda T: Vector([interp([(t, p[k]) for t, p in T], u) for k in range(3)])
    p = f(ab).lerp(f(ar), v)
    p.y += -1.3 * sin(pi * v) * (1 - u * .6)
    return p

def toca(b):
    """media toca: un ala de paneles solares, almidonada"""
    nor = lambda u, v: (ala(min(1, u + .01), v) - ala(max(0, u - .01), v)).cross(ala(u, min(1, v + .01)) - ala(u, max(0, v - .01))).normalized()
    S_ = 1 if nor(.5, .5).y < 0 else -1
    nu, nv = 6, 4
    def panel(u0, u1, v0, v1, g0, g1, slot, sub=2, **kw):
        W = sub + 1
        top, bot = [], []
        for j in range(W):
            for i in range(W):
                u, v = lerp(u0, u1, i / sub), lerp(v0, v1, j / sub)
                p, n = ala(u, v), nor(u, v) * S_
                top.append(p + n * g1); bot.append(p + n * g0)
        N = W * W
        fc = [(j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i) for j in range(sub) for i in range(sub)]
        bd = [(i, i + 1) for i in range(sub)] + [(j * W + sub, (j + 1) * W + sub) for j in range(sub)] + [(sub * W + i + 1, sub * W + i) for i in range(sub)] + [((j + 1) * W, j * W) for j in range(sub)]
        b.add(top + bot, fc + [tuple(N + k for k in q[::-1]) for q in fc] + [(q[1], q[0], q[0] + N, q[1] + N) for q in bd], slot, angle=40, **kw)
    panel(0, 1, 0, 1, -.2, .1, 'snow', 8, tint=0)
    for i in range(nu):
        for j in range(nv):
            u0, u1, v0, v1 = (i + .06) / nu, (i + .94) / nu, (j + .07) / nv, (j + .93) / nv
            negro = 0 < j < nv - 1 and i > 0
            if negro:
                for h in (0, 1):
                    panel(u0, u1, lerp(v0, v1, h * .52), lerp(v0, v1, h * .52 + .48), .08, .22, 'rubber', 1, tint=0)
            else:
                panel(u0, u1, v0, v1, .08, .3, 'snow', 1, tint=0)
    for v in (0, 1):
        b.tube([ala(i / 10, v) for i in range(11)], .3, 'steel' if v else 'brass', sides=6, tint=0 if v else 1)
    b.tube([ala(1, i / 4) for i in range(5)], .26, 'brass', sides=5, tint=1)
    for u in (.33, .67):        # costillas por detrás
        b.tube([ala(u, i / 5) - nor(u, i / 5) * S_ * .4 for i in range(6)], .24, 'metal_plate', sides=5)
    b.rod((7.0, -6.8, 2.6), ala(.33, .5) - nor(.33, .5) * S_ * .4, .55, 'metal_plate', 8)
    b.lathe([(1.5, -.4), (1.7, 0), (1.2, .6), (0, .7)], 'brass', 10, mat=Matrix.Translation((7.3, -7.6, 2.6)) @ base((.5, -1, .1)), angle=30, tint=1)
    p = ala(1, 1)
    b.rod(p, p + Vector((0, 0, .3)), .12, 'steel', 4)
    bola(b, ala(1, .5) + Vector((.1, -.3, 0)), .42, 'glow', 1, tint=1)
    parche(b, ala(.2, .12) + nor(.2, .12) * S_ * .3, nor(.2, .12) * S_, 1.3, .9, 'brass', 20)

def pata(b):
    """tren de aterrizaje doblado: codo afuera y la palma contra la otra"""
    H, C, W = Vector((10.0, -5.8, -1.2)), Vector((15.6, -7.6, -7.4)), Vector((1.75, -12.4, -7.0))
    b.lathe([(1.9, -.8), (2.1, -.3), (2.1, .3), (1.3, .9), (0, 1.0)], 'steel', 11, mat=Matrix.Translation(H) @ base((1, -.5, 0)), angle=30, tint=0)
    def tramo(p0, p1, r0, r1, slot='brass', n=6):      # manga de lámina arrugada
        d = p1 - p0
        q = d.to_track_quat('Z', 'Y')
        R = b.rng
        b.loft([[p0 + d * (i / n) + q @ Vector((cos(a), sin(a), 0)) * lerp(r0, r1, i / n) * R.uniform(.86, 1.14) for a in [2 * pi * k / 9 for k in range(9)]] for i in range(n + 1)], slot, angle=8, tint=1)
    tramo(H, C, 1.35, 1.1)
    tramo(C, C.lerp(W, .62), 1.25, 1.5)
    b.lathe([(1.4, -.35), (1.75, 0), (1.4, .35)], 'snow', 11, mat=Matrix.Translation(C.lerp(W, .62)) @ base(W - C), tint=0)      # puño blanco
    b.rod(C.lerp(W, .6), W, .55, 'steel', 8)
    poleas(b, C, 1.5, 2.0, (.2, -1, .2), 'steel')
    b.rod(H + Vector((.8, -1.0, -1.8)), C.lerp(W, .4) + Vector((0, 0, .9)), .28, 'steel', 6)
    b.rod(H + Vector((1.6, 1.0, .4)), C + Vector((0, 1.2, .6)), .28, 'steel', 6)
    # la mano: plato de aterrizaje de canto y dedos juntos hacia arriba
    m = Matrix.Translation(W + Vector((-.35, -.1, 0))) @ base((-1, 0, 0))
    b.lathe([(.5, -1.0), (1.0, -.5), (1.75, -.05), (1.8, .35), (0, .4)], 'brass', 13, mat=m, angle=30, tint=1)
    for i in range(4):
        y = -13.3 + i * .68
        L = (2.6, 3.3, 3.5, 2.9)[i]
        p = Vector((1.35, y, -6.5))
        q1, q2 = p + Vector((-.15, 0, L * .55)), p + Vector((-.85, .1, L))
        b.tube([p, q1, q2], [.42, .38, .12], 'snow', sides=6, angle=40, tint=0)
        b.lathe([(.4, -.12), (.47, 0), (.4, .12)], 'brass', 7, mat=Matrix.Translation(q1) @ base(UP), tint=1)
    b.tube([(1.5, -13.2, -7.4), (1.7, -13.55, -6.4), (1.1, -13.6, -5.4)], [.42, .38, .12], 'snow', sides=6, tint=0)    # pulgar
    cadena(b, W + Vector((.4, -.6, -1.5)), C.lerp(W, .55) + Vector((0, -.6, -1.4)), 1.0, .4)
    bandera(b, C.lerp(W, .3) + Vector((0, .2, -1.1)), 3.6, 3.6, (1, -.36, .1), slot='snow', n=5, tint=0)

def halo(b):
    """eclipse total: disco negro con la corona ardiendo por detrás"""
    C, R0 = Vector((0, -3.6, 8.6)), 3.45
    m = Matrix.Translation(C) @ base(F)
    b.lathe([(R0 * .9, -.7), (R0, -.4), (R0, .25), (R0 * .93, .5), (R0 * .5, .72), (0, .8)], 'rubber', 30, mat=m, angle=40, tint=0)
    b.lathe([(R0 * .9, -.55), (R0 * 1.16, -.35), (R0 * 1.16, -.1), (R0 * .96, .3)], 'glow2', 30, mat=m, closed=True, tint=1)
    b.lathe([(R0 * .98, .16), (R0 * 1.05, .22), (R0 * 1.03, .36), (R0 * .97, .32)], 'glow', 30, mat=m, closed=True, tint=1)
    n = 24
    for i in range(n):          # llamaradas
        a = 2 * pi * i / n
        if sin(a) < -.74: continue
        L = (1.65, .7, 1.15, .7)[i % 4]
        w = .42 if i % 4 == 0 else .3
        t = Matrix.Rotation(a, 4, 'Z')
        g = .16 * (1 if i % 2 else -1)
        v = [(R0 * 1.1, -w, -.3), (R0 * 1.1, w, -.3), (R0 * 1.1, w, 0), (R0 * 1.1, -w, 0), (R0 * 1.1 + L * .55, g + w * .5, -.2), (R0 * 1.1 + L * .55, g - w * .5, -.2), (R0 * 1.1 + L, -g, -.15)]
        b.add([Vector(p) for p in v], [(0, 1, 2, 3), (0, 5, 4, 1), (3, 2, 4, 5), (1, 4, 2), (0, 3, 5), (4, 5, 6)], 'glow2' if i % 4 else 'glow', mat=m @ t, angle=30, tint=.9)
    b.lathe([(R0 * 1.36, -.62), (R0 * 1.42, -.62), (R0 * 1.42, -.42), (R0 * 1.36, -.42)], 'brass', 32, mat=m, closed=True, tint=1, angle=30)
    for i in range(8):
        a = pi * i / 4
        b.rod(m @ Vector((cos(a) * R0 * .8, sin(a) * R0 * .8, -.55)), m @ Vector((cos(a) * R0 * 1.4, sin(a) * R0 * 1.4, -.55)), .13, 'brass', 5)
    b.lathe([(1.7, 0), (1.5, .5), (.7, .9), (.6, 1.7)], 'brass', 10, mat=Matrix.Translation((0, -3.2, D + .1)), angle=30, tint=1)
    for sg in (1, -1):
        b.rod((sg * 1.3, -2.0, D + .2), C + Vector((sg * 2.2, .8, .4)), .24, 'steel', 6)

def incensario(b):
    """cápsula por tapa, tobera por peana y brasas dentro"""
    C = Vector((0, -10.6, -15.0))
    m = Matrix.Translation(C)
    b.lathe([(2.1, -4.0), (2.3, -3.8), (1.2, -2.9), (1.0, -2.5), (2.2, -1.9), (3.15, -.8), (3.3, .1), (3.1, .5), (2.9, .5), (2.9, -.4), (0, -1.4)], 'brass', 18, mat=m, angle=30, tint=1)
    b.lathe([(2.75, -.3), (2.55, 1.5), (1.3, 3.2), (0, 3.5)], 'glow2', 14, mat=m, tint=.7)
    n = 8
    for i in range(n):          # calado de la tapa: ventanas de cápsula
        a = 2 * pi * (i + .5) / n
        g = lambda R_, z, da: Vector((cos(a + da) * R_, sin(a + da) * R_, z))
        for P_, w in (([(3.12, .3), (2.85, 1.6), (1.55, 3.3), (.75, 4.0)], .26),):
            b.tube([m @ g(R_, z, 0) for R_, z in P_], w, 'brass', sides=5, tint=1)
        if i % 2 == 0:
            q = m @ g(2.95, 1.3, pi / n)
            diente(b, q, g(1, .25, pi / n), 1.5, .42, 'steel', 5)
    for R_, z, w in ((3.2, .45, .3), (2.42, 2.1, .24), (1.0, 3.75, .36)):
        b.lathe([(R_ - w, z - w * .7), (R_ + w * .4, z - w * .5), (R_ + w * .4, z + w * .5), (R_ - w, z + w * .7)], 'steel' if z < 1 else 'brass', 16, mat=m, closed=True, tint=0 if z < 1 else 1)
    b.lathe([(.9, 3.9), (.55, 4.4), (.6, 4.7), (.15, 5.2), (0, 5.2)], 'steel', 9, mat=m, angle=30)
    # una cara que canta
    for x in (-.95, .95):
        b.lathe([(.42, 0), (.3, .12), (0, .14)], 'glow', 8, mat=m @ Matrix.Translation((x, -3.0, -.35)) @ base((x * .3, -1, -.15)), tint=1)
    b.lathe([(.62, 0), (.5, .14), (0, .1)], 'glow2', 10, mat=m @ Matrix.Translation((0, -2.72, -1.35)) @ base((0, -1, -.5)), tint=1)
    b.lathe([(.6, 0), (.78, .1), (.6, .2)], 'steel', 10, mat=m @ Matrix.Translation((0, -2.72, -1.35)) @ base((0, -1, -.5)), closed=True)
    A = C + Vector((0, 0, 6.3))
    b.tube([A + Vector((cos(a) * .75, 0, sin(a) * .75)) for a in [2 * pi * i / 10 for i in range(10)]], .22, 'brass', sides=5, closed=True, tint=1)
    for a in (-pi / 2, pi / 6, 5 * pi / 6):
        cadena(b, C + Vector((cos(a) * 3.2, sin(a) * 3.2, .5)), A + Vector((cos(a) * .4, sin(a) * .4, -.6)), .1, .4)
    cadena(b, A + Vector((0, 0, .7)), (0, -11.9, -7.6), .1, .5)

if __name__ == '__main__':
    caudillo_lomo(12, {'cuerpo': cuerpo, 'pieza_1': pata, 'pieza_2': espejo(pata), 'pieza_3': toca, 'pieza_4': espejo(toca), 'pieza_5': halo, 'pieza_6': incensario, 'corazon': corazon((0, 9.4, D + 1.75), 2.0, 'brass', 'steel')}, D, -10.5, 13, pint=(.85, .48, .06))
