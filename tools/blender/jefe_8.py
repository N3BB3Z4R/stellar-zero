"""8 · Capitán Resaca: la popa de un carguero hundido con cara de rape. Gorra de puente de mando pequeña y ladeada, nariz de boya, bigote de maromas, párpado de escotilla y un farol enorme colgando delante; detrás, el timón y las velas claras. La espalda es su cubierta."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_espalda import *

D = 5.1   # altura de la cubierta que se pisa

CASCO = tubular([(-9.2, 8.4, 4.0, 7.0, -.6), (-6, 10.0, 4.3, 8.4, -.6), (0, 10.8, 4.5, 8.9, -.6), (7, 10.0, 4.4, 8.4, -.4), (11.6, 7.6, 3.6, 6.4, 0)], 2.35)

def cuerpo(b):
    r = b.rng
    alma(b, CASCO, 24, 6, 'rubber', .1)
    # tracas largas: obra viva colorada, obra muerta negra
    piel(b, CASCO, 22, 4, ('metal_painted', 'rust', 'metal_painted'), t=.24, junta=.035, pinta=.75, falta=.04, baila=.18, sub=(1, 2), rem=.35, lado=-1, zona=lambda u, v: u > .52 and u < .98)
    piel(b, CASCO, 20, 4, ('metal_plate', 'metal_plate', 'rust', 'steel'), t=.24, junta=.035, pinta=.04, falta=.05, baila=.18, sub=(1, 2), rem=.35, lado=-1, zona=lambda u, v: u <= .52 or u >= .98)
    # el espejo de popa: la cara
    alto = [(-8.2, .2), (-8.0, 3.2), (-6.4, 4.0), (6.4, 4.0), (8.0, 3.2), (8.2, .2)]
    bajo = [(8.2, 0), (7.6, -3.0), (5.6, -6.0), (2.6, -7.7), (-2.6, -7.7), (-5.6, -6.0), (-7.6, -3.0), (-8.2, 0)]
    chapa(b, alto[::-1], (0, -8.8, -.4), F, .9, 'metal_plate', bevel=.2, tint=0)
    chapa(b, bajo[::-1], (0, -8.8, -.4), F, .8, 'metal_painted', bevel=.2, tint=.92)
    b.box((16.6, .4, .5), (0, -9.7, -.35), 'snow', bevel=.05, tint=0)      # línea de flotación
    for x in (-5.6, 0, 5.6):
        cordon(b, [(x, -9.75, 3.2), (x * 1.02, -9.75, .1)], .12)
    remaches(b, (-7.2, -9.7, 3.2), (7.2, -9.7, 3.2), 15, F, .19)
    for i in range(7):     # chorretones de óxido
        x, L = r.uniform(-7.4, 7.4), r.uniform(1.2, 2.6)
        b.add([(x - .22, -9.74, 3.1), (x + .22, -9.74, 3.1), (x + .1, -9.76, 3.1 - L), (x - .06, -9.76, 3.1 - L * .8)], [(3, 2, 1, 0)], 'rust', tint=0, recalc=False)
    # ojos: uno caído de sueño y otro asomado bajo la escotilla, con neumáticos por ojeras
    E1, E2 = Vector((4.5, -10.5, 1.1)), Vector((-4.3, -10.5, 1.4))
    ojo(b, 1, E1, 2.05, (.12, -1, .02), giro=-13, ceja=1.35, parrilla=0, slot='rust')
    ojo(b, 2, E2, 1.75, (-.1, -1, .02), giro=4, ceja=0, parrilla=0, slot='brass')
    for c, d, R in ((E1, (.12, -1, .02), 2.05), (E2, (-.1, -1, .02), 1.75)):
        m = Matrix.Translation(c) @ base(d)
        b.lathe([(R * .32, R * .2), (R * .26, R * .36), (0, R * .4)], 'rubber', 10, mat=m @ Matrix.Translation((-.25 if c is E1 else .3, -.3, 0)), tint=0)
        for k, (g, w) in enumerate(((1.32, .42), (1.72, .3))):
            b.tube([m @ Vector((cos(a) * R * g, sin(a) * R * g - .1, .35 - k * .2)) for a in [radians(200 + 140 * i / 9) for i in range(10)]], [w * interp([(0, .5), (.5, 1), (1, .5)], i / 9) for i in range(10)], 'rubber', sides=6, tint=0, angle=50)
        b.rod(c + Vector((0, 2.0, 0)), c + Vector((0, .4, 0)), R * 1.1, 'metal_plate', 10)
    m = Matrix.Translation(E2 + Vector((0, -.75, .95))) @ base((-.1, -1, .5), 6)      # la escotilla del ojo pirata
    b.lathe([(1.95, -.25), (2.05, .1), (1.7, .35), (.5, .5), (0, .5)], 'metal_painted', 14, mat=m @ Matrix.Diagonal((1, .72, 1, 1)), angle=30, tint=1)
    b.tube([m @ Vector((cos(2 * pi * i / 10) * .75, sin(2 * pi * i / 10) * .6, .75)) for i in range(10)], .13, 'brass', sides=4, closed=True)
    b.beam(m @ Vector((-.8, 0, .7)), m @ Vector((.8, 0, .7)), .16, 'brass', bevel=0)
    for p, q in (((-6.1, -10.6, 2.9), (-8.4, -9.4, 3.9)), ((-2.6, -10.6, 2.9), (1.8, -10.4, 4.0))):
        cadena(b, p, q, .1, .36, 'steel')
    # nariz de boya
    bola(b, (.1, -11.4, -.1), 1.55, 'metal_painted', 2, tint=1)
    b.lathe([(1.5, -.3), (1.64, -.22), (1.64, .22), (1.5, .3)], 'snow', 14, mat=Matrix.Translation((.1, -11.4, -.1)) @ base((.25, -.15, 1)), closed=True, tint=0)
    b.lathe([(.35, 0), (.35, .5), (.15, .6)], 'steel', 7, mat=Matrix.Translation((.1, -12.75, .35)) @ base((0, -1, .3)))
    # bocaza de rape: mandíbula de abajo salida y dientes de aguja
    B = Vector((0, -11.7, -4.0))
    boca_brasa(b, B, 11.6, 4.0, 2.2, lados=22)
    J = [Vector((sin(a) * 6.9, -10.6 - 3.0 * cos(a), -3.5 - 2.9 * cos(a) ** .8 if cos(a) > 0 else -3.5)) for a in [radians(-88 + 176 * i / 14) for i in range(15)]]
    b.tube(J, [.6 + .55 * sin(pi * i / 14) for i in range(15)], 'rust', sides=8, angle=50, tint=1)
    b.tube([p + Vector((0, -.55, .55)) for p in J[1:-1]], .3, 'coral', sides=6, tint=0)
    for i in range(12):
        t = (i + .5) / 12
        a = radians(-74 + 148 * t)
        p = Vector((sin(a) * 6.6, -10.7 - 3.0 * cos(a), -3.4 - 2.6 * max(0, cos(a)) ** .8))
        L = r.uniform(2.0, 2.9) if i % 2 else r.uniform(3.0, 3.9)
        if i == 7:
            L = 1.0
        diente(b, p, (r.uniform(-.1, .1) - sin(a) * .18, .04, 1), L, .4, 'brass' if i == 3 else 'snow', 6, .35 * (1 if i % 2 else -1))
    for i in range(9):
        x = (i - 4) * 1.2
        diente(b, (x, -12.5, -2.3 - .02 * x * x), (r.uniform(-.12, .12), -.1, -1), r.uniform(1.2, 2.2), .33, 'snow', 5, .2)
    # bigote de maromas deshilachadas
    for sg in (1, -1):
        for k in range(4):
            P_ = cr([(sg * .5, -12.5, -1.1 - k * .22), (sg * (2.4 + k * .1), -13.5 - .1 * k, -1.5 - k * .3), (sg * (5.0 + k * .35), -13.0, -1.5 - k * .55), (sg * (7.4 - k * .15), -12.2, -2.9 - k * .75)], 4)
            b.tube(P_, [.42 + .06 * sin(i * 2.2) - .012 * i for i in range(len(P_))], 'sandstone', sides=6, angle=50, tint=0)
            for j in range(3):
                e = P_[-1]
                b.tube([e, e + Vector((sg * (.3 + j * .25), -.1, -.5)), e + Vector((sg * (.1 + j * .45), 0, -1.2 - .2 * j))], [.18, .14, .05], 'sandstone', sides=3, tint=0)
        b.lathe([(.7, -.45), (.7, .45)], 'brass', 8, mat=Matrix.Translation((sg * 1.5, -13.1, -1.6)) @ base((sg, -.35, -.2)))
    # la pipa: una chimenea con ascua
    P_ = cr([(5.0, -12.6, -4.2), (7.2, -14.0, -5.6), (8.7, -14.0, -5.8), (9.2, -14.0, -4.2)], 4)
    b.tube(P_, [.3 + .02 * i for i in range(len(P_))], 'metal_plate', sides=7, tint=0)
    m = M((9.2, -14.0, -4.2))
    b.lathe([(.5, -.8), (1.05, -.4), (1.15, 1.4), (.95, 1.6), (.8, 1.4), (.8, .9), (0, .9)], 'metal_painted', 12, mat=m, angle=30, tint=1)
    b.lathe([(.8, 1.15), (.3, 1.4), (0, 1.3)], 'glow2', 9, mat=m, tint=1)
    b.lathe([(1.1, .8), (1.2, .85), (1.2, 1.1), (1.1, 1.15)], 'brass', 12, mat=m, closed=True)
    # barba de algas y percebes
    for i in range(15):
        a = radians(-80 + 160 * i / 14)
        p = Vector((sin(a) * 6.8, -10.4 - 2.6 * cos(a), -4.2 - 2.7 * max(0, cos(a))))
        L = min(r.uniform(2.6, 4.6), p.z + 11.0)
        b.tube([p, p + Vector((.3 * sin(i * 2), -.2, -L * .5)), p + Vector((.4 * sin(i * 3.1), .2, -L))], [.42, .36, .08], 'moss' if i % 3 else 'fabric', sides=4, tint=0)
    percebes(b, lambda: (lambda a: (Vector((sin(a) * 7.3, -11.0 - 3.0 * cos(a), -3.7 - 2.8 * max(0, cos(a)))), Vector((sin(a), -cos(a), -.3))))(radians(r.uniform(-80, 80))), 12, .5)
    def sitio():
        u, v = r.choice((r.uniform(.55, .7), r.uniform(.8, .97))), r.uniform(.04, .7)
        p = CASCO(u, v)
        return p, p - Vector((0, p.y, -.6))
    percebes(b, sitio, 18, .62)
    # el farol de rape: pescante que sale de la gorra
    P_ = cr([(-8.0, -6.6, 2.6), (-8.6, -8.6, 7.4), (-6.4, -10.6, 10.8), (-3.0, -12.2, 10.9), (-1.5, -12.6, 9.4)], 5)
    b.tube(P_, [.95 - .028 * i for i in range(len(P_))], 'moss', sides=8, tint=0, angle=50)
    for i in range(3, len(P_) - 2, 3):    # espinas del pescante
        d = (P_[i + 1] - P_[i - 1]).normalized()
        diente(b, P_[i], Vector((-d.z, -.2, d.x)), 1.7, .42, 'snow', 5)
        b.rod(P_[i] - d * .2, P_[i] + d * .2, 1.05 - .028 * i, 'brass', 8)
    L = P_[-1] + Vector((0, 0, -2.5))
    bola(b, L, 1.95, 'glow2', 2, tint=1)
    bola(b, L, 1.0, 'glow', 1, (1.6, 2.02, 1.6), tint=1)
    b.lathe([(1.5, 1.6), (1.9, 1.3), (.9, 2.1), (.3, 2.7)], 'brass', 12, mat=M(L), angle=30)
    b.lathe([(.9, -2.1), (1.5, -1.6), (1.5, -1.4), (.4, -1.7)], 'brass', 12, mat=M(L), angle=30)
    for i in range(6):
        a = i * pi / 3 + .3
        b.tube([L + Vector((cos(a) * k, sin(a) * k, z)) for k, z in ((1.5, 1.4), (2.12, 0), (1.4, -1.5))], .13, 'rubber', sides=4, tint=0)
    for i in range(5):    # flecos de medusa
        b.tube([L + Vector((.45 * (i - 2), 0, -1.7)), L + Vector((.7 * (i - 2), -.1, -2.8)), L + Vector((.5 * (i - 2), 0, -3.5 - .5 * (i % 2)))], [.2, .15, .04], 'snow', sides=4, tint=0)
    # cubierta, timones, huecos
    b.box((15, 12, .5), (0, 2.6, 4.1), 'sandstone', bevel=.05)
    for sg in (1, -1):
        for y in (-6, -2, 2, 6, 10):
            b.beam((sg * 8.6 - (sg * .8 if y > 8 else 0), y, 3.2), (sg * 8.8 - (sg * .8 if y > 8 else 0), y, 5.2), .18, 'steel', bevel=0)
        b.tube([(sg * 8.8, -6, 5.2), (sg * 8.9, 0, 5.15), (sg * 8.8, 6, 5.2), (sg * 8.0, 10, 5.2)], .12, 'steel', sides=4)
        hueco(b, (sg * 10.3, -4.0, -1.4), (sg, -.5, 0), 1.9)
        hueco(b, (sg * 8.6, -.6, 3.6), (sg * .7, -.3, 1), 1.6, vigas=5)
        tobera(b, 1 if sg > 0 else 2, (sg * 5.4, 1.5, -8.3), 2.0, 2.6)
        escape(b, [(sg * 7.9, 7.6, 2.8), (sg * 8.2, 8.4, 6), (sg * 9.4, 9.4, 8.2)], .7)
        numero(b, '8', (sg * 6.6, -9.72, 2.75), F, 1.2)
        cadena(b, (sg * 7.2, -9.6, .5), (sg * 9.2, -6.5, -4.5), .8, .45)
    hueco(b, (0, -9.6, -8.0), (0, -.7, -.6), 1.5, vigas=3, cables=3)
    def borda(b, sg, y, i):    # flotadores y bitas
        if i % 2:
            b.tube([Vector((sg * 7.6, y + cos(a) * .95, D + .75 + sin(a) * .95)) for a in [2 * pi * k / 12 for k in range(12)]], .3, 'snow', sides=5, closed=True, tint=0)
            for a in (.8, 2.4, 3.9, 5.5):
                b.box((.72, .5, .5), (sg * 7.6, y + cos(a) * .95, D + .75 + sin(a) * .95), 'metal_painted', bevel=0, tint=1)
        else:
            b.lathe([(.45, -.3), (.36, .5), (.62, .7), (.62, .95), (0, 1.05)], 'brass', 8, mat=M((sg * 7.8, y, D)), angle=30)
    calzada(b, D, -9.0, 12.0, ('sandstone', 'sandstone'), 'metal_painted', 'snow', costilla='metal_plate', baja=1.6, mete=-.8, adorno=borda, herida=(0, .4, 2.1))

def gorra(b):
    # la gorra: puente de mando ladeado, con visera, galón y ojos de buey
    G = Matrix.Translation((1.2, -5.2, 5.0)) @ Matrix.Rotation(radians(9), 4, 'Y') @ Matrix.Diagonal((.74, .74, .74, 1))
    el = lambda rx, ry, z, y=0, n=20: [G @ Vector((cos(2 * pi * i / n) * rx, sin(2 * pi * i / n) * ry + y, z)) for i in range(n)]
    b.loft([el(6.0, 4.4, 0), el(6.0, 4.4, 1.9)], 'metal_plate', angle=40, tint=0)
    b.loft([el(6.3, 4.7, 1.8), el(8.1, 5.9, 2.8, -.3), el(8.0, 5.8, 3.3, -.3), el(6.2, 4.4, 3.8, .1), el(2.0, 1.4, 3.95, .2)], 'snow', angle=35, tint=0)
    b.tube(el(8.15, 5.95, 3.05, -.3), .24, 'metal_painted', sides=5, closed=True, tint=1)
    b.tube(el(6.2, 4.6, 1.75), .26, 'brass', sides=5, closed=True)
    b.tube(el(6.2, 4.6, .2), .22, 'brass', sides=5, closed=True)
    for i in range(7):      # ojos de buey encendidos
        a = radians(-90 + (i - 3) * 22)
        if i == 3:
            continue
        p, d = G @ Vector((cos(a) * 6.0, sin(a) * 4.4, .98)), G.to_3x3() @ Vector((cos(a) * .8, sin(a), 0))
        b.lathe([(.55, -.1), (.55, .16), (.4, .16), (.38, .05), (0, .05)], 'brass', 10, mat=Matrix.Translation(p) @ base(d), angle=30)
        b.lathe([(.38, .07), (0, .12)], 'glow2', 8, mat=Matrix.Translation(p) @ base(d), tint=1)
    vis = [radians(200 + 140 * i / 12) for i in range(13)]      # visera
    sup = [G @ Vector((cos(a) * 6.0, sin(a) * 4.4, .35)) for a in vis] + [G @ Vector((cos(a) * 6.9, sin(a) * 7.3 - .2, -.55 + .5 * cos(a) ** 2)) for a in vis[::-1]]
    b.add(sup + [p + Vector((0, 0, -.32)) for p in sup], [tuple(range(26)), tuple(range(51, 25, -1))] + [((i + 1) % 26, i, i + 26, (i + 1) % 26 + 26) for i in range(26)], 'metal_painted', angle=40, tint=.95)
    m = G @ Matrix.Translation((0, -4.6, 1.2)) @ base(F)       # escudo: ancla de latón
    b.lathe([(1.15, -.1), (1.15, .2), (.95, .3), (0, .3)], 'metal_painted', 12, mat=m, angle=30, tint=1)
    b.rod(m @ Vector((0, .7, .4)), m @ Vector((0, -.7, .4)), .13, 'brass', 4)
    b.rod(m @ Vector((-.4, .4, .4)), m @ Vector((.4, .4, .4)), .13, 'brass', 4)
    b.tube([m @ Vector((sin(a) * .65, -cos(a) * .7 + .05, .4)) for a in [radians(-80 + 40 * i) for i in range(5)]], .14, 'brass', sides=4)

def helice(b):
    """hélice de bronce en su arbotante, con una pala mordida y un cabo enredado"""
    r = b.rng
    C = Vector((12.4, -8.2, -2.2))
    m = Matrix.Translation(C) @ base((.1, -1, .02))
    b.lathe([(1.0, -1.4), (1.25, -.6), (1.2, .4), (.8, 1.3), (.3, 1.9), (0, 2.0)], 'brass', 12, mat=m, angle=50)
    for k in range(4):
        q = m @ Matrix.Rotation(radians(90 * k + 28), 4, 'Z')
        an = []
        for t in (0, .15, .35, .55, .75, .9, .98):
            R = .8 + t * 5.1
            w = interp([(0, 1.0), (.35, 2.7), (.65, 3.6), (.88, 2.8), (.98, 1.2)], t) * (1 if k != 1 or t < .7 else .55)
            g, e, s = radians(lerp(58, 24, t)), lerp(.4, .12, t), .9 * t * t
            pts = [(-w * .5, 0), (0, -e), (w * .5, 0), (0, e)]
            an.append([q @ Vector((R * (1 if abs(x) < .1 else .985), x * cos(g) + s - .3, x * sin(g) + z)) for x, z in pts])
        b.loft(an, 'brass', angle=60, tint=0)
    b.lathe([(1.35, -2.4), (1.6, -2.2), (1.6, -1.5), (1.3, -1.3)], 'metal_painted', 12, mat=m, angle=30, tint=1)
    b.rod(C + Vector((0, 1.4, 0)), (12.0, 3.0, -1.6), .75, 'steel', 9)
    for z in (1, -1):
        b.beam((10.6, -3.6, -1.4 + z * 1.0), C + Vector((-.6, 2.2, z * .4)), 1.1, 'metal_painted' if z > 0 else 'rust', h=.6, bevel=.1, tint=1 if z > 0 else 0)
    b.tube([m @ Vector((cos(a) * (1.45 + .1 * sin(a * 3)), sin(a) * (1.45 + .1 * cos(a * 2)), -.9 + .06 * a)) for a in [i * .5 for i in range(28)]], .2, 'sandstone', sides=4, tint=0)
    b.tube(cr([m @ Vector((-1.4, -.4, -.4)), m @ Vector((-2.4, -2.8, .6)), m @ Vector((-1.8, -5.2, .3)), m @ Vector((-2.3, -7.2, .2))], 3), .18, 'sandstone', sides=4, tint=0)
    percebes(b, lambda: (m @ Vector((r.uniform(-1.2, 1.2), r.uniform(-1.2, 1.2), .4)), (r.uniform(-1, 1), -.6, r.uniform(-1, 1))), 5, .36)

def bote(b):
    """bote salvavidas de charretera, en su pescante, con dos polizones y la red con boyas"""
    r = b.rng
    C, X = Vector((12.6, -3.2, 5.7)), Vector((1, -.2, -.33)).normalized()
    Y = Vector((0, 0, 1)).cross(X).normalized()
    Z = X.cross(Y).normalized()
    m = Matrix((X, Y, Z)).transposed().to_4x4()
    m.translation = C
    an, bo = [], []
    for i in range(9):
        t = i / 8 * 2 - 1
        w, h = 1.75 * (1 - abs(t) ** 2.6) + .1, .55 * abs(t) ** 2
        x = t * 4.3
        an.append([m @ Vector((x, y * w, z)) for y, z in ((-1, .9 + h), (-1.0, .1 + h * .8), (-.62, -.95 + h), (0, -1.35 + h), (.62, -.95 + h), (1.0, .1 + h * .8), (1, .9 + h), (.8, .9 + h), (.6, -.1 + h), (-.6, -.1 + h), (-.8, .9 + h))])
        bo.append((x, w, h))
    b.loft(an, 'snow', angle=40, tint=0)
    for sg in (-1, 1):
        b.tube([m @ Vector((x, sg * w * 1.02, .85 + h)) for x, w, h in bo], .24, 'metal_painted', sides=5, tint=1)
        b.tube([m @ Vector((x, sg * w * 1.04, .15 + h * .85)) for x, w, h in bo], .14, 'coral', sides=4, tint=1)
        for i in range(1, 7):
            x, w, h = bo[i]
            x2, w2, h2 = bo[i + 1]
            b.tube([m @ Vector((x, sg * w * 1.05, .6 + h)), m @ Vector(((x + x2) / 2, sg * (w + w2) / 2 * 1.1, -.1 + h)), m @ Vector((x2, sg * w2 * 1.05, .6 + h2))], .08, 'sandstone', sides=3)
    parche(b, m @ Vector((-1.3, -1.72, .0)), -Y, 1.5, 1.0, 'rust', 8, tint=0)
    monigote(b, m @ Vector((-1.2, 0, .1)), 2.1, (.2, -1), 1.6)
    monigote(b, m @ Vector((1.4, .1, .1)), 1.9, (-.2, -1), -.4)
    b.tube([m @ Vector((2.6, .5, 1.0)), m @ Vector((3.4, -2.6, -.6))], .1, 'sandstone', sides=4)
    for x in (-2.7, 2.6):      # pescantes
        p = m @ Vector((x, 0, 1.0))
        B_ = Vector((8.0 + (x > 0) * 1.4, -.4, 4.3))
        P_ = cr([B_, B_ + Vector((0, .6, 1.8)), p + Vector((-.2, .9, 2.6)), p + Vector((0, 0, 1.7))], 3)
        b.tube(P_, [.5 - .02 * i for i in range(len(P_))], 'metal_painted', sides=6, tint=1)
        cadena(b, P_[-1], p, .02, .26)
        poleas(b, P_[-1], .5, .5, (0, 1, 0), 'brass', segs=8)
    # la red
    A = lambda u, v: m @ Vector((lerp(-3.4, 3.6, u), -1.95 - .25 * sin(v * 2.4), .35)) + Vector((.5 * (u - .5) * v, 0, -v * (2.5 + .8 * sin(u * 5))))
    for i in range(8):
        for s in (1, -1):
            P_ = [A((i / 7 + s * v * .43), v) for v in (0, .33, .66, 1) if 0 <= i / 7 + s * v * .43 <= 1]
            if len(P_) > 1:
                b.tube(P_, .085, 'sandstone', sides=3, tint=0)
    b.tube([A(i / 10, 1) for i in range(11)], .13, 'sandstone', sides=4, tint=0)
    for i in range(6):
        bola(b, A((i + .5) / 6, 1) + Vector((0, -.1, -.2)), .46 if i % 2 else .36, ('metal_painted', 'glow2', 'snow')[i % 3], 1, tint=1 if i % 3 < 2 else 0)
    b.box((2.2, 1.8, 1.1), (8.4, -.5, 4.3), 'metal_plate', bevel=.14)

def timon(b):
    """gorra, rueda de timón con una cabilla partida y las velas claras en su verga"""
    gorra(b)
    r = b.rng
    C = Vector((0, -.6, 8.9))
    p = lambda a, k, y=0: C + Vector((cos(a) * k, y, sin(a) * k))
    b.tube([p(2 * pi * i / 24, 3.5) for i in range(24)], .52, 'sandstone', sides=6, closed=True, tint=0, angle=50)
    for y in (-.45, .45):
        b.tube([p(2 * pi * i / 24, 3.5, y) for i in range(24)], .16, 'brass', sides=4, closed=True)
    b.tube([p(2 * pi * i / 16, 2.0) for i in range(16)], .2, 'metal_painted', sides=5, closed=True, tint=1)
    b.lathe([(1.0, -.7), (1.0, .4), (.6, .7), (.3, 1.0), (0, 1.0)], 'brass', 12, mat=Matrix.Translation(C) @ base(F), angle=30)
    for i in range(8):
        a = 2 * pi * i / 8 + radians(14)
        L = 4.85 if i != 1 else 4.0
        b.tube([p(a, k) for k in (.8, 1.9, 2.1, 3.0, 3.9, 4.15, 4.6, L)], [.24, .2, .32, .22, .2, .36, .3, .2], 'sandstone' if i % 3 else 'metal_painted', sides=6, angle=50, tint=1 if i % 3 == 0 else 0)
        b.bolts([p(a + .2, 3.5, -.5)], .18, F, 'brass')
    b.beam(C + Vector((0, .6, -.4)), (0, 1.4, 5.2), 1.1, 'metal_plate', bevel=.1)
    b.beam((-11.6, 1.5, 11.6), (11.6, 1.5, 13.0), .6, 'sandstone', bevel=.05)      # la verga
    for x, w, h in ((-7.6, 7.2, 7.4), (7.6, 7.2, 7.0)):    # velas claras hechas jirones, con su franja
        z = 12.2 + x * .06
        bandera(b, (x, 1.3, z), w, h, (1, 0, .06), (0, .1, -1), 'snow', 7, tint=0)
        s = -1 if x < 0 else 1
        b.add([(x + a * w * .47, 1.0 + e, z - 2.1 - q + a * w * .03) for e in (0, .12) for a, q in ((-1, 0), (1, 0), (1, 1.1), (-1, 1.1))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'metal_painted', tint=1)
        for k in (-1, 0, 1):
            b.tube([Vector((x + k * w * .4, 1.5 + cos(a) * .45, z + k * w * .024 + .1 + sin(a) * .45)) for a in [i * pi / 3 for i in range(6)]], .1, 'rubber', sides=3, closed=True)
    for sg in (1, -1):
        cable(b, (sg * 11.0, 1.5, 12.3 + sg * .6), (sg * 8.6, 2.6, 5.0), .5, .11)

def ancla(b):
    """el ancla, con percebes, un cabo al cepo y una uña doblada"""
    r = b.rng
    C = Vector((0, -12.2, -11.8))
    b.loft([[C + Vector((x * w, y * d, z)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, d in ((-4.4, .95, .75), (-2, .75, .6), (2.4, .55, .5), (3.0, .75, .7), (3.4, .6, .6))], 'metal_plate', bevel=.12, tint=0)
    P_ = [C + Vector((sin(a) * 4.7, 0, -cos(a) * 5.0 + .5)) for a in [radians(-76 + 152 * i / 14) for i in range(15)]]
    b.sweep(P_, [(-.75, -.6), (.75, -.6), (.6, .75), (-.6, .75)], 'metal_painted', up=(0, 1, 0), scale=lambda t: 1.25 - 1.3 * abs(t - .5), angle=30, tint=1)
    for sg in (1, -1):      # uñas
        e = P_[-1 if sg > 0 else 0] + Vector((sg * .1, 0, .1))
        d, s = Vector((-sg * .25, 0, 1)).normalized(), Vector((sg, 0, .25)).normalized()
        v = [e + d * 1.8 + s * .1, e - d * 1.0 + s * 1.2 + Vector((0, -.1, 0)), e - d * 1.6 - s * .3, e - d * .7 - s * 1.7]
        b.add([p + Vector((0, y * w, 0)) for y in (-1, 1) for p, w in zip(v, (.25, 1.15, 1.3, 1.0))], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'steel', bevel=.1, tint=0)
    b.lathe([(.35, -.8), (1.05, -.5), (1.05, .5), (.35, .8)], 'brass', 10, mat=Matrix.Translation(C + Vector((0, 0, -4.2))) @ base(F), angle=30)
    b.rod(C + Vector((-3.5, 0, 1.9)), C + Vector((3.5, 0, 2.3)), .42, 'rust', 8, tint=0)      # cepo
    for sg in (1, -1):
        bola(b, C + Vector((sg * 3.6, 0, 2.1 + sg * .2)), .68, 'brass', 2)
    b.tube([C + Vector((cos(a) * 1.15, 0, 4.2 + sin(a) * 1.15)) for a in [2 * pi * i / 12 for i in range(12)]], .3, 'steel', sides=6, closed=True)
    cadena(b, C + Vector((0, 0, 4.9)), C + Vector((0, 1.6, 6.2)), .02, .62, g=.34)
    b.tube(cr([C + Vector((-.7, -.7, 2.6)), C + Vector((.9, -.9, 1.7)), C + Vector((-.9, -.8, .8)), C + Vector((1.0, -.8, -.2)), C + Vector((-.6, -.9, -1.2)), C + Vector((-2.2, -.7, -2.0)), C + Vector((-2.6, -.6, -3.6))], 3), .2, 'sandstone', sides=5, tint=0)
    percebes(b, lambda: (C + Vector((r.uniform(-.6, .6), -.65, r.uniform(-3.4, 1.0))), F), 7, .42)
    percebes(b, lambda: (lambda p: (p + Vector((0, -.75, 0)), F))(r.choice(P_[3:12])), 7, .4)
    numero(b, '8', C + Vector((0, -.82, -2.6)), F, 1.1)
    b.tube([C + Vector((3.2, 0, -2.2)), C + Vector((3.4, -.2, -4.4)), C + Vector((3.2, 0, -6.0))], [.35, .3, .06], 'moss', sides=4, tint=0)

if __name__ == '__main__':
    monta(8, {'cuerpo': cuerpo, 'pieza_1': helice, 'pieza_2': espejo(helice), 'pieza_3': bote, 'pieza_4': espejo(bote), 'pieza_5': timon, 'pieza_6': ancla}, D, -9.0, 12.0, pint=(.55, .05, .01))
