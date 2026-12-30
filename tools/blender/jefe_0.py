"""0 · La Reina Coral: barcaza comida por el arrecife, medio cangrejo medio trono. El coral es blanco y rosa y lleva la luz por dentro: se recorta contra el cielo."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_espalda import *

D = 4.1   # altura de la calzada

CASCO = tubular([(-10.5, 6.2, 2.0, 2.6, -2.6), (-9, 9.2, 3.6, 3.7, -2.5), (-5, 11.4, 5.0, 4.6, -2.4), (1, 11.8, 5.4, 4.8, -2.4), (7, 9.8, 4.8, 4.2, -2.2), (11.5, 6.0, 3.2, 2.8, -2.0)], 2.3)

def pata(b, sg, y, k):
    """pata de cangrejo hecha de brazo de grúa"""
    a, c, d = Vector((sg * 9.5, y, -4.2)), Vector((sg * (13.6 + k), y - 1.2, -1.2 - k * .8)), Vector((sg * (15.2 + k * .6), y - 2.2, -10.6))
    for p, q, w0, w1 in ((a, c, 1.15, .95), (c, d, 1.0, .16)):
        m = p.lerp(q, .45) + (Vector((sg * .5, 0, .5)) if p is a else Vector((sg * .9, 0, 0)))
        b.tube([p, m, q], [w0, w0 * .95, w1], 'coral', sides=6, angle=25, tint=.95)
        n = Vector((0, -1, .12))
        chapa(b, rota(b, recto((q - p).length * .52, w0 * 1.5), .16, 2), p.lerp(q, .42) + n * w0 * .82 + (Vector((sg * .5, 0, .35)) if p is a else Vector((sg * .55, 0, 0))), n, .22, 'rust' if p is a else 'metal_painted', giro=math.degrees(math.atan2(q.z - p.z, q.x - p.x)), bevel=0, tint=0 if (p is a) == (k > 0) else 1)
    b.cyl(1.15, 1.7, c, 'metal_plate', rot=(90, 0, 0), segs=9, bevel=0)
    b.cyl(.55, 2.1, c, 'brass', rot=(90, 0, 0), segs=6, bevel=0)
    tubo(b, [a + Vector((0, -.9, .7)), a.lerp(c, .5) + Vector((0, -1.1, 1.1)), c + Vector((0, -1, .3))], .17, 'steel', 6)

def cuerpo(b):
    r = b.rng
    alma(b, CASCO, 22, 7, 'metal_plate', .1)
    cara = lambda u, v: not (.0 < v < .12)
    piel(b, CASCO, 17, 6, ('rust', 'rust', 'metal_plate', 'metal_painted'), t=.3, pinta=.5, falta=.05, baila=.22, sub=(1, 1), rem=.2, lado=-1)
    # proa: mascarón de chapa con la cara
    pol = [(-8.6, -2.6), (-6.4, -5.4), (-2.6, -6.6), (2.6, -6.6), (6.4, -5.4), (8.6, -2.6), (8.9, .6), (7.2, 3.2), (3.0, 4.2), (-3.0, 4.2), (-7.2, 3.2), (-8.9, .6)]
    chapa(b, pol, (0, -9.7, -1.6), F, 1.0, 'metal_plate', bevel=.3)
    # la cara es de retales: frente, mejillas y barbilla, cada una de su chatarra
    chapa(b, rota(b, [(-7.0, .4), (7.0, .4), (6.6, 2.9), (2.8, 3.8), (-2.8, 3.8), (-6.6, 2.9)], .3, 3, (0,)), (0, -10.6, -1.6), F, .55, 'metal_plate', bevel=.12, tint=0)
    for sg in (1, -1):
        pm = [(4.3, .9), (8.0, .9), (7.9, -2.3), (6.0, -4.6), (4.9, -4.9)]
        pm = pm if sg > 0 else [(-x, z) for x, z in pm[::-1]]
        chapa(b, rota(b, pm, .22, 2), (0, -10.55, -1.6), F, .5, 'rust', bevel=.12, tint=1 if sg > 0 else 0)
    chapa(b, [(-4.9, -4.9), (-2.4, -6.1), (2.4, -6.1), (4.9, -4.9), (4.6, -4.6), (-4.6, -4.6)], (0, -10.5, -1.6), F, .5, 'steel', bevel=.12, tint=0)
    for x in (-5.6, -1.2, 1.2, 5.6):
        cordon(b, [(x, -11.05, -1.0), (x * 1.04, -11.1, .2), (x, -11.1, 1.0)], .13)
    for i in range(12):
        p, q = pol[i], pol[(i + 1) % 12]
        remaches(b, (p[0] * .95, -10.72, p[1] * .95 - 1.6), (q[0] * .95, -10.72, q[1] * .95 - 1.6), 4, F, .2)
    boca_brasa(b, (0, -12.7, -4.9), 8.6, 3.9, 1.7)
    for i in range(9):   # dientes de abajo y de arriba, torcidos
        x = (i - 4) * .98
        h = sqrt(max(.1, 1 - (x / 4.9) ** 2)) * 1.75
        diente(b, (x + r.uniform(-.1, .1), -12.9, -4.9 + h + .1), (r.uniform(-.1, .1), -.12, -1), r.uniform(1.3, 1.9), .42, 'steel' if i % 3 else 'brass', 5)
        if i % 2 == 0:
            diente(b, (x + .3, -12.9, -4.9 - h - .1), (r.uniform(-.1, .1), -.15, 1), r.uniform(1.1, 1.6), .46, 'sandstone', 5)
    for sg in (1, -1):   # palpos de cangrejo a los lados de la boca
        for k, (x, z, L) in enumerate(((5.3, -3.6, 3.4), (4.6, -2.7, 2.6))):
            tubo(b, [(sg * x, -11.4, z), (sg * (x + 1.1), -13.2 - k * .2, z - L * .5), (sg * (x - 1.0 - k), -13.9 - k * .2, z - L)], (.62 - k * .12, .12), 'coral', 6, tint=1)
        ojo(b, 1 if sg > 0 else 2, (sg * 4.5, -11.9, .2), 2.05, (sg * .16, -1, -.06), giro=17)
        b.rod((sg * 4.5, -9, .2), (sg * 4.5, -11, .2), 1.9, 'metal_plate', 12)
        tubo(b, [(sg * 6.6, -10.6, -.2), (sg * 8.6, -11.4, -1.8), (sg * 8.2, -10.6, -4.6), (sg * 6.2, -9.6, -7.0)], .32, 'brass', 7, bridas=2)
        numero(b, '0' if sg > 0 else '0', (sg * 7.0, -11.14, -3.2), F, 1.5) if sg > 0 else parche(b, (-6.9, -11.1, -3.4), F, 1.9, 1.5, 'steel', 12)
    # nariz de proa: cuchilla vertical
    b.loft([[Vector((x * w, y, z)) for x, y in ((-1, -10.6), (1, -10.6), (.25, -12.6 - d), (-.25, -12.6 - d))] for z, w, d in ((-2.4, .8, -.4), (-.4, .75, .25), (2.4, .55, -.1), (3.6, .3, -1.2))], 'metal_painted', bevel=.12, tint=1)
    for sg in (1, -1):
        for i, y in enumerate((-6.4, -2.2, 2.4)):
            pata(b, sg, y, (0, .8, .3)[i])
        tobera(b, 1 if sg > 0 else 2, (sg * 5.6, 1.5, -7.6), 2.1, 2.6)
        # huecos de las piezas 1-4
        hueco(b, (sg * 10.6, -4.6, .6), (sg * .8, -.55, .35), 2.1)
        hueco(b, (sg * 8.4, -1.0, 2.0), (sg * .7, -.35, 1), 1.7, vigas=5)
        escape(b, [(sg * 7.0, 7.6, .5), (sg * 8.8, 9.4, 1.5), (sg * 9.6, 10.4, 4.6)], .6)
        cadena(b, (sg * 8.4, -9.0, -1.0), (sg * 3.6, -9.9, -8.0), 1.6, .52)
    # hueco del arma: brazo hidráulico partido bajo la barbilla
    hueco(b, (0, -9.6, -7.6), (0, -.7, -.7), 1.5, vigas=3, cables=4)
    b.rod((0, -7.6, -6.4), (0, -10.4, -8.4), .8, 'metal_plate', 10)
    def sitio():
        u, v = r.choice((r.uniform(.0, .16), r.uniform(.34, .5), r.uniform(.6, .9))), r.uniform(.03, .5)
        p = CASCO(u, v)
        return p, p - Vector((0, p.y + 1, -2.4))
    percebes(b, sitio, 8, .7)
    # media frente ya es arrecife: le crece por la sien izquierda y le tapa la ceja
    for x, z, L in ((-7.4, 1.6, 2.3), (-6.2, 2.6, 2.0), (-8.2, .1, 1.9), (-4.6, 3.0, 1.5), (-8.0, -1.6, 1.4)):
        rama(b, (x, -10.6, z), (x * .1, -.75, .55 + z * .12), L, .5, 2, 'snow', 'glow2' if L > 1.6 else None, .75, tint=0)
        b.lathe([(1.15, -.3), (.95, .25), (.5, .5), (0, .55)], 'metal_painted', 7, mat=Matrix.Translation((x, -10.7, z)) @ base(F), angle=60, tint=1)
    for sg in (1, -1):   # percebes en la frente
        percebes(b, lambda: (Vector((sg * r.uniform(5.4, 7.6), -11.0, r.uniform(-.9, 1.6) - (1.6 if r.random() < .5 else 0))), F), 7, .42)
    for sg in (1, -1):
        bandera(b, (sg * 7.4, -9.6, -7.0), 2.8, 3.4, (1, .1 * sg, 0), n=5, tint=0)
    def arrecife(b, sg, y, i):    # el arrecife que se la come: seto de coral encendido a los dos lados
        if i % 2:
            rama(b, (sg * 7.7, y, D - .9), (sg * .5, 0, 1), 1.9, .45, 1, 'snow', 'glow2', .65, tint=0)
        else:
            rama(b, (sg * 7.7, y, D - .9), (sg * .8, 0, 1), 1.5, .42, 1, 'metal_painted', 'glow2', .7, tint=1)
            bola(b, (sg * 8.0, y + 1.3, D - .2), .62, 'snow', 1, tint=0)
    calzada(b, D, -9.4, 12.2, ('sandstone', 'snow'), 'metal_painted', costilla='brass', baja=2.4, mete=-.4, adorno=arrecife, herida=(0, 2.6, 2.2))

def abanico(b):
    """gorgonia: nervios que se abren desde la muñeca, unidos por venas, con su marco de chapa atornillado"""
    r = b.rng
    O = Vector((10.2, -5.0, .3))
    A = lambda t, k: O + Vector((cos(t) * k * 7.6, -2.6 * sin(k * 1.5) - .9 * k * cos(t * 2), sin(t) * k * 9.6))
    T = [radians(-66 + i * 18.5) for i in range(8)]
    lim = [r.uniform(.8, 1.0) for _ in T]
    for t, L in zip(T, lim):
        P_ = [A(t + .05 * sin(k * 9 + t * 5), k * L) for k in (.06, .28, .5, .72, .9, 1)]
        b.tube(P_, [.72, .6, .5, .4, .32, .2], 'snow', sides=6, tint=0)
        for sg in (-1, 1):   # horquillas
            for k in (.62,):
                p, q = A(t, k * L), A(t + sg * .13, min(1.05, k + .17) * L)
                b.tube([p, p.lerp(q, .5) + Vector((0, -.15, 0)), q], [.3, .26, .16], 'snow', sides=4, tint=0)
        v, f = b.ico(1)
        b.add([A(t, L) + x * .72 for x in v], f, 'glow2', tint=1)
    for k in (.46, .6, .73, .87):   # venas
        for i in range(7):
            if k > min(lim[i], lim[i + 1]) - .04 or (k > .4 and r.random() < .12):
                continue
            q = [A(lerp(T[i], T[i + 1], x), k + .03 * sin(x * 3.14) + r.uniform(-.015, .015)) for x in (0, .5, 1)]
            b.tube(q, [.24, .19, .24], 'glow2' if k in (.46, .73) else 'metal_painted', sides=4, tint=1)
    for i in range(7):   # membrana comida entre nervios, abajo
        a, c = T[i], T[i + 1]
        k1 = r.uniform(.5, .74)
        q = [A(a, .1), A(c, .1), A(c, k1), A((a + c) / 2, k1 - .12), A(a, k1 + .02)]
        n = Vector((0, .14, 0))
        b.add(q + [p + n for p in q], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [((j + 1) % 5, j, j + 5, (j + 1) % 5 + 5) for j in range(5)], 'metal_painted', tint=1)
    # la muñeca: brida de chatarra pintada
    m = Matrix.Translation(O) @ base((.85, -.45, .2))
    b.lathe([(1.5, -.9), (1.9, -.5), (1.9, .2), (1.3, .7), (1.0, 1.2), (.4, 1.3)], 'rust', 12, mat=m, bevel=.08, angle=30, tint=1)
    b.bolts([m @ Vector((cos(i * pi / 4) * 1.6, sin(i * pi / 4) * 1.6, .5)) for i in range(8)], .2, (.85, -.45, .2))
    # puntal que lo aguanta por delante
    tubo(b, [O + Vector((.6, -.6, -.8)), A(-.5, .4) + Vector((0, -.5, 0)), A(-.2, .72) + Vector((0, -.4, 0)), A(.35, .84) + Vector((0, -.3, 0))], .24, 'brass', 6, bridas=3)
    cadena(b, A(T[1], .55), A(T[3], .8), 1.6, .4)
    bandera(b, A(T[2], .7) + Vector((0, -.3, 0)), 2.6, 3.0, n=5, tint=0)

def organo(b):
    """pulmón: haz de tubos de órgano que se abre, con fuelle y bocas que asoman ascua"""
    r = b.rng
    O, d = Vector((6.4, .6, 3.0)), Vector((.62, .1, 1)).normalized()
    s = Vector((0, 1, 0)).cross(d).normalized()
    H = [4.6, 6.6, 8.0, 7.2, 5.6, 3.9]
    for fila in (0, 1):
        for i, h in enumerate(H if not fila else H[1:5]):
            h *= .78 if fila else 1
            x = (i - 2.5) * 1.02 + (1 if fila else 0)
            dd = (d + s * x * .075).normalized()
            p = O + s * x + Vector((0, 1.0 - fila * 1.35, 0))
            R = .56 - .03 * abs(i - 2)
            m = Matrix.Translation(p) @ base(dd)
            b.lathe([(R * .45, 0), (R * .55, .7), (R, 1.3), (R, h), (R * 1.18, h + .05), (R * 1.18, h + .32), (R * .82, h + .32), (R * .8, h - .5), (0, h - .6)], ('brass', 'steel', 'brass', 'rust')[(i + fila) % 4], 8, mat=m, angle=30, tint=(1 if (i + fila) % 4 == 3 else None))
            b.lathe([(R * .72, h - .3), (0, h - .2)], 'glow2', 8, mat=m, tint=.6)
            a = m @ Vector((0, -R * .98, 1.9))   # labio del tubo
            b.add([a + m.to_3x3() @ Vector(q) for q in ((-R * .5, -.02, 0), (R * .5, -.02, 0), (0, -.02, 1.0), (-R * .5, -.16, 0), (R * .5, -.16, 0), (0, -.05, 1.0))], [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], 'rubber')
    m = Matrix.Translation(O) @ base(d)
    for z, w in ((-.4, 1.25), (0, 1), (.4, 1.25), (.8, 1.02), (1.2, 1.2)):   # fuelle
        b.box((5.0 * w, 2.9 * w, .42), m @ Vector((0, 0, z)), 'fabric' if w < 1.1 else 'rust', rot=(0, math.degrees(math.atan2(d.x, d.z)), 0), bevel=.1, tint=None if w < 1.1 else 1)
    for z, w in ((3.0, 3.3), (4.6, 2.7)):   # abrazaderas
        c = O + d * z + Vector((0, .1, 0))
        P_ = [c + s * x * w + Vector((0, y, 0)) for x, y in ((-1, -1.2), (1, -1.2), (1, 1.5), (-1, 1.5))]
        b.tube(P_, .2, 'metal_plate', sides=4, closed=True)
    rama(b, O + d * 2.2 + Vector((0, -1.6, 0)) + s * 1.6, (.5, -.6, 1), 1.9, .4, 2, 'snow', 'glow2', tint=0)

def trono(b):
    """donde se sienta la que manda; se va con la corona"""
    # trono: respaldo de cuadernas con cojín raído, y la que manda sentada
    for sg in (1, -1):
        b.box((1.1, 1.5, 6.8), (sg * 3.0, 1.0, 4.6), 'metal_plate', rot=(-6, sg * 5, 0), bevel=.14, taper=(.7, .7))
        b.lathe([(.5, 0), (.75, .3), (.3, .7), (.5, 1.1), (0, 1.5)], 'brass', 10, mat=M((sg * 3.3, .65, 7.8)))
        b.box((.9, 4.2, .8), (sg * 2.7, -1.4, 3.7), 'rust', bevel=.12, tint=1)
        diente(b, (sg * 2.7, -3.3, 3.8), (0, -1, .25), 1.4, .42, 'brass')
    chapa(b, [(-2.5, 0), (2.5, 0), (2.7, 3.6), (1.6, 5.0), (0, 5.7), (-1.6, 5.0), (-2.7, 3.6)], (0, .7, 2.6), (0, -1, .1), .5, 'fabric', bevel=.18, tint=0)
    for i in range(5):
        for j in range(3):
            b.bolts([(-1.6 + j * 1.6, .12 + i * .08, 3.6 + i * .95)], .16, F, 'brass')
    b.box((4.4, 3.4, .8), (0, -1.0, 3.0), 'fabric', bevel=.2, tint=0)
    monigote(b, (0, -.6, 3.2), 3.6, brazo=1.6)
    for a in range(5):   # la coronita
        diente(b, (.42 * cos(a * 1.256), -.6 + .42 * sin(a * 1.256), 6.85), (0, 0, 1), .75, .16, 'brass', 4)

def corona(b):
    """arco de coral a modo de halo: dos troncos que se juntan, con anémonas de luz en las puntas"""
    trono(b)
    r = b.rng
    pt = lambda a, k=1.0: Vector((cos(a) * 7.2 * k, 4.4 + .5 * sin(a * 3), 4.6 + sin(a) * 6.55 * k))
    N = 22
    AA = [radians(-14 + 208 * i / N) for i in range(N + 1)]
    b.tube([pt(a) for a in AA], [.6 + .5 * sin(pi * i / N) + .13 * sin(i * 2.3) + .1 for i in range(N + 1)], 'snow', sides=8, tint=0)
    b.tube([pt(a, .86) + Vector((0, -.6 * sin(i * .9), 0)) for i, a in enumerate(AA)], [.34 + .1 * sin(i * 1.7) for i in range(N + 1)], 'metal_painted', sides=6, tint=1)
    for i in range(9):   # puas: la corona se lee desde lejos
        a = radians(6 + 21 * i)
        L = (1.2, 1.7, 1.3, 1.5, 1.9)[min(i, 8 - i)]
        p, d = pt(a), Vector((cos(a), 0, sin(a)))
        q = p + d * L
        b.tube([p, p.lerp(q, .5) + Vector((.2 * sin(i * 3), 0, 0)), q], [.66, .5, .34], 'snow', sides=6, tint=0)
        for k in range(3):   # anémona
            e = Vector((cos(k * 2.1), sin(k * 2.1), 0))
            m = Matrix.Translation(q) @ base(d)
            b.tube([q, m @ (e * .42 + Vector((0, 0, .26))), m @ (e * .5 + Vector((0, 0, .7)))], [.2, .16, .08], 'metal_painted', sides=4, tint=1)
        v, f = b.ico(1)
        b.add([q + d * .3 + x * .66 for x in v], f, 'glow2', tint=1)
        if i % 2 == 0: rama(b, pt(a + .16), d + Vector((0, -.5, 0)), .9, .28, 1, 'metal_painted', None,   .8, tint=1)
    for a in (28, 90, 152):   # grapas de chatarra: la llevan cosida
        p = pt(radians(a))
        d = Vector((cos(radians(a)), 0, sin(radians(a))))
        b.box((1.5, 2.3, 2.1), p, 'rust', rot=(0, 90 - a, 0), bevel=.14, tint=1)
        b.bolts([p + Vector((0, -1.15, 0)) + d * k * .6 for k in (-1, 1)], .24, F, 'brass')
    for sg in (1, -1):
        cable(b, pt(radians(90 - sg * 62), .8), pt(radians(90 - sg * 5), .84), 1.1, .1)
        b.beam((sg * 6.7, 4.4, 3.2), (sg * 3.0, 4.6, 2.4), .8, 'metal_plate', bevel=.08)

def pinza(b):
    """la prensa: dos quijadas de cangrejo con platos dentados, cerradas por un pistón"""
    r, C_ = b.rng, Vector((0, -11.6, -11.0))
    for sg in (1, -1):
        ext = [(.3, 3.0), (2.2, 3.4), (4.0, 2.2), (4.9, .0), (4.6, -2.4), (3.2, -4.4), (1.1, -5.6)]
        inn = [(1.5, -3.6), (2.3, -2.0), (2.2, -.2), (1.4, 1.0), (.3, 1.4)]
        pol = [(x * sg * (1 if sg > 0 else .94), z * (1 if sg > 0 else .96)) for x, z in ext + inn]
        m = Matrix.Translation(C_)
        b.prism(pol, 2.5, 'coral', mat=m, bevel=.3, tint=.9)
        b.prism([(x * .86 + sg * .32, z * .86) for x, z in pol[:9]], 3.0, 'rust', mat=m, bevel=.12, tint=1)
        parche(b, C_ + Vector((sg * 3.3, -1.5, .6)), F, 1.7, 2.2, 'steel', 14 * sg, tint=0)
        chapa(b, [(-.35, -1.5), (.35, -1.2), (.35, 1.3), (-.35, 1.5)], C_ + Vector((sg * 2.9, -1.5, -2.9)), F, .2, 'metal_plate', giro=-28 * sg, bevel=.05, tint=0)
        for x, z in ((2.0, 2.7), (3.6, 1.6), (4.1, -.3), (3.9, -2.2), (2.7, -3.7)):
            b.bolts([C_ + Vector((sg * x, -1.5, z))], .27, F, 'brass')
        for i in range(5):   # dientes de prensa por dentro
            t = i / 4
            p = C_ + Vector((sg * interp([(0, 1.35), (.5, 2.25), (1, 1.5)], t), 0, lerp(.6, -3.6, t)))
            diente(b, p, (-sg, 0, -.15), 1.0, .5, 'steel', 4)
        b.cyl(.95, 3.6, C_ + Vector((sg * 1.1, 0, 2.3)), 'metal_plate', rot=(90, 0, 0), segs=10, bevel=.1)
        b.cyl(.45, 4.1, C_ + Vector((sg * 1.1, 0, 2.3)), 'brass', rot=(90, 0, 0), segs=6)
        percebes(b, lambda: (C_ + Vector((sg * r.uniform(3.2, 4.4), -1.3, r.uniform(-1.8, 1.6))), F), 5, .36)
        tubo(b, [C_ + Vector((sg * .5, -.9, 4.4)), C_ + Vector((sg * 2.6, -1.3, 3.9)), C_ + Vector((sg * 3.0, -1.5, 2.0))], .16, 'rubber', 5)
    b.box((3.0, 2.6, 1.6), C_ + Vector((0, .0, 3.6)), 'metal_painted', bevel=.18, tint=1)
    b.rod(C_ + Vector((0, .3, 3.8)), C_ + Vector((0, 1.4, 5.0)), .62, 'steel', 10)
    b.lathe([(1.0, 0), (1.0, .5), (.5, .7)], 'brass', 10, mat=M(C_ + Vector((0, 0, 4.2))))
    b.rod(C_ + Vector((0, 0, 3)), C_ + Vector((0, 0, .2)), .5, 'steel', 8)   # el pistón que aplasta
    b.box((1.9, 2.2, .7), C_ + Vector((0, 0, -.1)), 'steel', bevel=.1)
    numero(b, '1', C_ + Vector((0, -1.34, 3.6)), F, 1.0)

if __name__ == '__main__':
    monta(0, {'cuerpo': cuerpo, 'pieza_1': abanico, 'pieza_2': espejo(abanico), 'pieza_3': organo, 'pieza_4': espejo(organo), 'pieza_5': corona, 'pieza_6': pinza}, D, -9.4, 12.2, pint=(1.0, .07, .13))
