"""2 · El Viejo Derrumbe: busto de coloso de piedra montado en una excavadora de orugas, con casco de minero."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_extra import *
from jefe_espalda import calzada, monta

D = 10.2   # altura de la calzada de la espalda

def tambor(b, m, r, h, n=11, slot='sandstone', r2=None, **kw):
    """tambor de columna acanalado, con los cantos mellados"""
    R = b.rng
    r2 = r if r2 is None else r2
    def ring(z, k, mella=0):
        return [m @ Vector((cos(pi * i / n) * q, sin(pi * i / n) * q, z + (R.uniform(-.1, .1) * r if mella else 0))) for i in range(2 * n) for q in [lerp(r, r2, z / h) * k * (1 if i % 2 else .88) * (R.uniform(.86, 1) if mella else 1)]]
    b.loft([ring(0, .93, 1), ring(h * .08, 1), ring(h * .92, 1), ring(h, .93, 1)], slot, angle=28, tint=0, **kw)

def bloque(b, c, s, slot='sandstone', rot=(0, 0, 0), j=.12, bevel=.16, **kw):
    """sillar tosco, ninguno igual"""
    R = b.rng
    sx, sy, sz = (q / 2 for q in s)
    v = [(x * sx * R.uniform(1 - j, 1 + j), y * sy * R.uniform(1 - j, 1 + j), z * sz * R.uniform(1 - j, 1 + j)) for z in (-1, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    kw.setdefault('tint', R.uniform(0, .26))
    return b.add(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot, mat=M(c, rot), bevel=bevel, angle=25, **kw)

def cabeza_f(u, v):
    """cabezón: u alrededor (.25 = de cara), v de la barbilla a la frente"""
    T = [(0, 4.6, 8.8), (.12, 6.0, 10.6), (.35, 7.6, 10.7), (.55, 8.2, 9.6), (.72, 7.7, 9.9), (1, 7.0, 8.6)]
    w, fr = interp([(t[0], t[1]) for t in T], v), interp([(t[0], t[2]) for t in T], v)
    a = 2 * pi * u
    c, s = cos(a), sin(a)
    k = (abs(c) ** 3 + abs(s) ** 3) ** (-1 / 3)
    return Vector((c * k * w, -s * k * (fr if s > 0 else 7.0), lerp(-6.4, 7.4, v)))

def oruga(b, sg):
    """cadena de excavadora vista de frente: zapatas, ruedas y piedras atascadas"""
    r = b.rng
    x, w = sg * 8.2, 5.0
    P_ = [(-9.6, -7.0), (-8.6, -5.4), (-6.4, -4.8), (6.4, -4.8), (8.4, -5.6), (9.2, -7.4), (8.0, -9.8), (5.6, -10.8), (-5.8, -10.8), (-8.2, -9.6)]
    b.loft([[Vector((x + e * w * .36, y * .93, -7.8 + (z + 7.8) * .86)) for y, z in P_] for e in (-1, 1)], 'rubber', tint=0)
    pts = []
    for i in range(10):
        p, q = P_[i], P_[(i + 1) % 10]
        L = sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2)
        n = max(1, round(L / 1.45))
        pts += [((lerp(p[0], q[0], (j + .5) / n), lerp(p[1], q[1], (j + .5) / n)), (q[0] - p[0], q[1] - p[1]), L / n) for j in range(n)]
    for (y, z), (dy, dz), L in pts:
        a = math.atan2(dz, dy)
        b.box((w + r.uniform(-.2, .1), L * .9, .42), (x, y, z), 'metal_plate' if r.random() < .6 else 'rust', rot=(math.degrees(a), 0, r.uniform(-2, 2)), bevel=.07, tint=0)
        n = Vector((0, dz, -dy)).normalized()
        if n.y < -.2 or n.y > .6:
            b.box((w * .94, .22, .5), Vector((x, y, z)) + n * (.35 if n.dot(Vector((0, y, z + 7.8))) > 0 else -.35), 'steel', rot=(math.degrees(a), 0, 0), bevel=0, tint=0)
    for y in (-6.2, -2, 2.2, 6.2):
        b.cyl(1.5, .6, (x + sg * w * .38, y, -7.8), 'rust', rot=(0, 90, 0), segs=12, bevel=.08, tint=1)
        b.cyl(.6, .9, (x + sg * w * .4, y, -7.8), 'brass', rot=(0, 90, 0), segs=6, bevel=0)
    b.box((w + .6, 9.5, .5), (x, .6, -4.2), 'metal_painted', rot=(0, sg * 4, 0), bevel=.12, tint=1)

def cuerpo(b):
    r = b.rng
    for sg in (1, -1):
        oruga(b, sg)
    # chasis de excavadora
    b.box((12.0, 12.0, 4.2), (0, 1.2, -7.2), 'metal_plate', bevel=.4)
    b.cyl(6.6, 1.2, (0, .5, -4.9), 'rust', segs=20, bevel=.15, tint=1)
    b.cyl(6.0, 1.8, (0, .5, -4.9), 'steel', segs=20, bevel=0)
    b.box((14.6, 8.6, 6.0), (0, 5.6, -1.2), 'metal_painted', bevel=.4, taper=(.92, .9), tint=1)
    for i in range(5):
        b.box((1.0, .3, 3.2), ((i - 2) * 1.7, 10.0, -1.0), 'grate', rot=(-6, 0, 0), bevel=0)
    # la cabeza: piedra maciza y sillares sueltos por encima
    N, K = 24, (0, .06, .2, .36, .5, .62, .76, .9, 1)
    b.loft([[cabeza_f(i / N, v) * (1 + .02 * noise.noise(cabeza_f(i / N, v) * .7)) + Vector((0, 0, .15 * noise.noise(Vector((i * .9, v * 9, 3))))) for i in range(N)] for v in K], 'sandstone', angle=24, tint=.1)
    def losa(u0, u1, v0, v1, slot, t=.45, **kw):
        q = [cabeza_f(lerp(u0, u1, a), lerp(v0, v1, c)) for a, c in ((.03, .04), (.97, 0), (1, .5), (.95, .97), (.06, 1), (0, .5))]
        c = sum(q, Vector()) / 6
        n = (q[1] - q[0]).cross(q[4] - q[0]).normalized()
        n = n if n.dot(c - Vector((0, 0, c.z))) > 0 else -n
        q = [p + Vector((r.uniform(-.1, .1), 0, r.uniform(-.12, .12))) for p in q]
        P_ = [p - n * .3 for p in q] + [p + n * t * r.uniform(.8, 1.2) for p in q]
        b.add(P_, [(5, 4, 3, 2, 1, 0), (6, 7, 8, 9, 10, 11)] + [(i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6) for i in range(6)], slot, bevel=.14, angle=25, **kw)
    for u0, u1, v0, v1, s in ((.02, .11, .5, .74, 'sandstone'), (.39, .48, .5, .72, 'rock'), (.0, .09, .2, .46, 'rock'), (.41, .5, .22, .47, 'sandstone'), (.15, .22, .0, .1, 'sandstone'), (.27, .36, .0, .11, 'rock'), (.03, .1, .78, .98, 'sandstone'), (.4, .47, .76, .98, 'sandstone')):
        losa(u0, u1, v0, v1, s)
    # pómulos y nariz rota, a hachazos
    for sg in (1, -1):
        bloque(b, (sg * 5.3, -10.3, -.5), (3.6, 1.9, 1.9), rot=(8, sg * -22, sg * 14), bevel=.35, tint=.05)
        bloque(b, (sg * 6.1, -9.2, -3.7), (2.5, 2.6, 3.4), 'sandstone', rot=(0, sg * 14, sg * 22), bevel=.35, tint=.2)
        # oreja: engranaje
        b.lathe([(1.9, -.4), (2.1, -.2), (2.1, .3), (1.2, .5), (1.1, .1), (0, .1)], 'rust', 10, mat=Matrix.Translation((sg * 8.4, -.6, 1.2)) @ base((sg, 0, 0)), angle=30, tint=1)
    b.loft([[Vector((x * w, -9.6 - y * d, z)) for x, y in ((-1, 0), (-.55, 1), (.55, 1), (1, 0))] for z, w, d in ((-.9, 1.9, 3.4), (.2, 1.75, 3.7), (2.0, 1.1, 2.4), (4.4, .9, 1.2))], 'sandstone', bevel=.25, angle=25, tint=.05)
    b.box((2.7, 2.2, .7), (.3, -12.2, 1.1), 'steel', rot=(24, 9, 0), bevel=.1, tint=0)   # tirita de chapa
    for x in (-.6, 1.2):
        b.bolts([(x, -13.4, 1.3)], .2, (0, -1, .5), 'brass')
    # boca con dentadura de sillares
    boca_brasa(b, (0, -12.3, -3.7), 8.4, 3.4, 1.7)
    for i in range(7):
        x = (i - 3) * 1.12
        bloque(b, (x, -12.5, -2.6 - .22 * (abs(i - 3) == 3)), (.98, .8, r.uniform(1.0, 1.5)), 'concrete' if i % 3 else 'brass', rot=(0, r.uniform(-7, 7), 0), bevel=.1, tint=0)
        if i not in (2, 5):
            bloque(b, (x + .2, -12.5, -4.9 + .2 * (abs(i - 3) == 3)), (.95, .8, r.uniform(.8, 1.4)), 'concrete', rot=(0, r.uniform(-8, 8), 0), bevel=.1, tint=0)
    # barba de escombro y varillas
    for i in range(9):
        a = (i - 4) / 4
        bloque(b, (a * 5.4, -10.6 + abs(a) * 1.4, -7.1 + abs(a) * 1.5), (1.5, 1.6, 2.6 - abs(a) * .8), ('sandstone', 'rock', 'concrete')[i % 3], rot=(r.uniform(-8, 8), a * 24 + r.uniform(-8, 8), 0), bevel=.2)
        tubo(b, [(a * 5.2, -11.2 + abs(a) * 1.4, -7.8), (a * 5.6, -11.6, -9.0), (a * 5.2 + r.uniform(-.7, .7), -12.2, -10.0)], .09, 'rust', 4)
    # grietas con la forja por dentro
    for P_ in ([(-7.4, -7.9, 2.6), (-6.6, -9.6, 1.0), (-7.2, -9.0, -.8), (-6.4, -10.1, -2.4)], [(3.0, -9.9, 6.6), (3.6, -10.2, 5.2), (2.7, -10.2, 4.2)], [(7.9, -5.2, 5.2), (8.5, -5.2, 3.4), (8.4, -5.8, 2.0)]):
        b.tube([Vector(p) for p in P_], [.1, .3, .26, .06][:len(P_)], 'glow2', sides=4, tint=.4)
    # casco de minero con foco
    H = Vector((0, -.6, 6.7))
    b.lathe([(9.0, -.5), (9.2, -.1), (7.6, .4), (7.3, 2.2), (6.0, 4.1), (3.4, 5.5), (0, 6.0)], 'metal_painted', 20, mat=M(H, scale=(1, 1.06, 1)), angle=40, tint=1)
    b.tube([H + Vector((0, 8.1 * cos(t) * -1, .6 + 5.7 * sin(t))) for t in [radians(12 + i * 26) for i in range(7)]], .55, 'rust', sides=5, tint=0)
    for sg in (1, -1):
        b.tube([H + Vector((sg * 3.6, 7.2 * cos(t) * -1, .4 + 4.9 * sin(t))) for t in [radians(15 + i * 25) for i in range(7)]], .32, 'steel', sides=5, tint=0)
        parche(b, H + Vector((sg * 6.3, -4.6, 2.2)), (sg * .75, -.55, .5), 2.3, 1.8, 'steel', 14 * sg)
    b.cyl(2.7, 1.7, H + Vector((0, -7.6, 3.5)), 'metal_plate', rot=(82, 0, 0), segs=14, bevel=.1)
    b.lathe([(2.2, 0), (3.0, .8), (3.1, 1.3), (2.6, 1.3), (2.5, .8)], 'brass', 18, mat=Matrix.Translation(H + Vector((0, -8.4, 3.5))) @ base((0, -1, -.12)), angle=30)
    L_ = Matrix.Translation(H + Vector((0, -8.4, 3.5))) @ base((0, -1, -.12))   # su único ojo: el foco del casco
    b.lathe([(2.55, .85), (1.5, 1.3), (0, 1.45)], 'glow2', 18, mat=L_, tint=1)
    b.lathe([(1.0, 1.3), (.85, 1.6), (0, 1.7)], 'glow', 12, mat=L_, tint=1)
    for x in (-.9, .9):
        b.beam(L_ @ Vector((x, -2.5, 1.5)), L_ @ Vector((x, 2.5, 1.5)), .22, 'steel', bevel=0)
    for k, x in ((1, .4), (2, -.4)):
        b.marca('ojo_%d' % k, L_ @ Vector((x, 0, 1.6)), 1.9)
    tubo(b, [H + Vector((1.4, -7.6, 3.6)), H + Vector((4.2, -5.0, 4.6)), H + Vector((6.6, .6, 3.2)), H + Vector((6.4, 5, .4))], .2, 'rubber', 5)
    # cuencas ciegas: párpados de piedra cerrados
    for sg in (1, -1):
        b.cyl(2.35, 1.2, (sg * 4.0, -9.7, 2.6), 'rock', rot=(90, 0, 0), segs=12, bevel=.15, tint=0)
        q = Matrix.Translation((sg * 4.0, -10.2, 2.6)) @ base((sg * .12, -1, -.06))
        b.lathe([(1.95, -.2), (1.7, .5), (1.0, 1.0), (0, 1.15)], 'sandstone', 12, mat=q, angle=30, tint=0)
        b.tube([q @ Vector((x, -.25 - .45 * (1 - (x / 1.9) ** 2), .25 + .95 * (1 - (x / 1.9) ** 2))) for x in (-1.85, -1.1, 0, 1.1, 1.85)], .2, 'rubber', sides=4, tint=0)
        bloque(b, (sg * 4.0, -11.0, 4.6), (4.4, 1.7, 1.2), 'rock', rot=(0, sg * 15, 0), bevel=.2, tint=0)   # el ceño que queda cuando pierde la cornisa
        tobera(b, 1 if sg > 0 else 2, (sg * 3.2, 7.2, -8.8), 1.9, 2.0)
        hueco(b, (sg * 8.7, -1.0, -1.6), (sg, -.35, .1), 2.4, vigas=5)
        hueco(b, (sg * 7.8, 5.2, 2.4), (sg * .8, -.2, .8), 1.8, vigas=5)
        hueco(b, (sg * 4.9, -8.7, 7.2), (sg * .2, -.8, .6), 1.3, vigas=4, petalos=5, cables=2)
        escape(b, [(sg * 6.0, 8, .5), (sg * 7.6, 9.8, 2.5), (sg * 7.4, 10.4, 6.8)], .75)
        for i in range(3):
            p = Vector(cabeza_f(.25 + sg * r.uniform(.1, .22), r.uniform(.05, .95)))
            v, f = b.ico(1)
            b.add([p + Vector((q.x * .9, q.y * .5, q.z * .6)) for q in v], f, 'moss', tint=0, angle=60)
    hueco(b, (0, -11.0, -8.0), (0, -1, -.35), 1.5, vigas=4)
    b.rod((0, -6, -7.6), (0, -10.8, -7.9), 1.1, 'metal_plate', 10)
    for sg in (1, -1):
        monigote(b, (sg * 6.4, -6.4, -3.9), 2.2, brazo=1.5)
    def ruinas(b, sg, y, i):    # basas y tambores de columna a los lados
        h = (1.5, .7, 1.1)[i % 3]
        b.box((1.5, 1.5, .4), (sg * 8.0, y, D - .3), 'sandstone', bevel=0, tint=0)
        b.lathe([(.62, -.1), (.55, h), (0, h + .1)], 'sandstone', 9, mat=M((sg * 8.0, y, D)), angle=30, tint=0)
    calzada(b, D, -7.4, 12.0, ('sandstone', 'concrete'), 'metal_painted', costilla='rust', baja=3.4, mete=.4, adorno=ruinas, herida=(0, -3.4, 1.8))


def hombro(b):
    """hombro: tres tambores de columna ensartados en un eje, con zuncho de hierro y pinchos"""
    r = b.rng
    O = Vector((9.6, -1.6, -1.2))
    m = Matrix.Translation(O) @ base((1, -.1, .1))
    b.rod(m @ Vector((0, 0, -.8)), m @ Vector((0, 0, 8.4)), 1.0, 'steel', 10)
    z = .1
    for i, (R, h) in enumerate(((3.7, 2.3), (4.3, 2.5), (3.4, 2.0))):
        q = m @ Matrix.Translation((r.uniform(-.25, .25), r.uniform(-.25, .25), z)) @ Matrix.Rotation(r.uniform(0, 1), 4, 'Z') @ Matrix.Rotation(r.uniform(-.06, .06), 4, 'X')
        tambor(b, q, R, h, 12)
        z += h + .12
    b.lathe([(4.35, 3.2), (4.62, 3.3), (4.62, 4.1), (4.35, 4.2)], 'rust', 18, mat=m, closed=True, angle=30, tint=1)
    for i in range(8):
        a = i * pi / 4 + .3
        d = m.to_3x3() @ Vector((cos(a), sin(a), 0))
        diente(b, m @ Vector((cos(a) * 4.5, sin(a) * 4.5, 3.7)), d, 1.7, .5, 'steel', 5)
    b.lathe([(1.9, 6.9), (1.9, 7.5), (1.2, 8.0), (0, 8.1)], 'brass', 8, mat=m, angle=30)
    numero(b, '2', O + Vector((1.5, -3.9, .4)), (0, -1, 0), 2.0)
    cadena(b, m @ Vector((-2.5, 3.4, 1)), m @ Vector((-2.5, 3.2, 6)), 1.8, .5)
    for i in range(4):
        bloque(b, m @ Vector((3.6 * cos(i * 1.7), 3.6 * sin(i * 1.7), r.uniform(1, 6.4))), (1.2, 1.0, 1.1), 'rock', rot=(r.uniform(0, 90),) * 3, bevel=.12)
    bandera(b, O + Vector((4.6, -3.6, -2.2)), 2.6, 3.8, (1, .1, 0), n=5, tint=0)

def codo(b):
    """brazo de estatua doblado: el codo asoma por encima del hombro con el andamio de quien lo repara"""
    r = b.rng
    A, C_, D = Vector((9.4, 5.4, 2.6)), Vector((14.2, 1.6, 10.6)), Vector((12.4, -7.6, 6.8))
    def brazo(p, q, w0, w1):
        p, q = Vector(p), Vector(q)
        b.tube([p.lerp(q, t) + Vector((r.uniform(-.15, .15),) * 3) for t in (0, .3, .65, 1)], [w0, lerp(w0, w1, .2) * 1.08, lerp(w0, w1, .7), w1], 'sandstone', sides=8, angle=26, tint=.1)
    brazo(A, C_, 2.2, 1.7)
    brazo(C_, D, 1.9, 1.25)
    v, f = b.ico(2)
    b.add([C_ + q * 2.25 * r.uniform(.92, 1.06) for q in v], f, 'sandstone', angle=22, tint=0)
    # venda de chapa en el codo, y puño cerrado
    b.lathe([(2.1, -.5), (2.35, -.4), (2.35, .4), (2.1, .5)], 'rust', 12, mat=Matrix.Translation(A.lerp(C_, .55)) @ base(C_ - A), closed=True, angle=30, tint=1)
    bloque(b, D + Vector((-.1, -1.2, -.2)), (2.9, 2.5, 2.7), rot=(18, 0, 8), bevel=.4, tint=0)
    for i in range(4):
        bloque(b, D + Vector((-1.15 + i * .75, -2.6, .1)), (.7, 1.0, 2.0), rot=(12, 0, 8), bevel=.18, tint=.2)
    bloque(b, D + Vector((-1.6, -1.9, .4)), (.8, 1.9, .9), rot=(0, 0, -14), bevel=.18, tint=0)
    # andamio
    c = C_ + Vector((.2, -.6, -1.4))
    for x in (-2.6, 2.6):
        for y in (-2.4, 2.4):
            b.rod(c + Vector((x, y, -3.4)), c + Vector((x + r.uniform(-.2, .2), y, 4.0)), .14, 'steel', 5)
        b.rod(c + Vector((x, -2.4, -3)), c + Vector((x, 2.4, 1.2)), .11, 'brass', 4)
    for z, t in ((-1.6, 1), (1.4, 0)):
        for y in (-2.6, 2.6):
            b.rod(c + Vector((-3.1, y, z)), c + Vector((3.1, y, z + r.uniform(-.2, .2))), .13, 'steel', 5)
        b.box((6.0, 1.4, .22), c + Vector((0, -2.6, z + .2)), 'metal_painted' if t else 'rust', rot=(0, r.uniform(-3, 3), 0), bevel=0, tint=1)
    b.rod(c + Vector((-2.6, -2.5, -3)), c + Vector((2.6, -2.5, 1.2)), .11, 'brass', 4)
    monigote(b, c + Vector((-1.0, -2.7, 1.7)), 2.1, brazo=1.6)
    b.box((1.0, .5, .7), c + Vector((1.9, -2.9, 2.2)), 'glow2', bevel=0, tint=.6)
    bandera(b, c + Vector((0, -3.4, -1.5)), 3.2, 2.6, (1, 0, 0), n=5, tint=0)

def cornisa(b):
    """la cornisa del templo hace de cejas; encima, una fila de columnas partidas hace de corona"""
    r = b.rng
    for sg in (1, -1):
        a = 17   # hacia dentro y abajo: enfado
        q = Matrix.Translation((sg * 4.7, -11.2, 6.2)) @ Matrix.Rotation(radians(sg * -9), 4, 'Z') @ Matrix.Rotation(radians(-a * sg), 4, 'Y')
        for (w, d, h), z, s, t in (((10.0, 3.0, .8), -.5, 'sandstone', 0), ((10.6, 3.8, .55), .5, 'sandstone', .2), ((11.2, 4.6, .8), 1.2, 'sandstone', 0)):
            b.box((w, d, h), (0, 0, 0), s, bevel=.14, tint=t)
            p = b.parts[-1]
            p.v = [q @ (Vector(v) + Vector((0, 0, z))) for v in p.v]
        for i in range(8):   # dentículos
            if (sg > 0 and i == 5) or (sg < 0 and i == 1):
                continue
            p = q @ Vector(((i - 3.5) * 1.22, -1.75, .1))
            bloque(b, p, (.72, .8, .85), 'concrete', rot=(0, a * sg, 0), bevel=.08, tint=0)
        chapa(b, recto(3.4, 1.7), q @ Vector((sg * 1.6, -2.3, 1.1)), q.to_3x3() @ F, .25, 'rust', giro=-a * sg, bevel=.07, tint=1)   # grapa
        for i, (x, h, R) in enumerate(((2.3, 1.0, .9), (5.0, 3.5, 1.15), (8.3, 2.7, 1.1))):   # columnas partidas
            z0 = 7.6 + (x - 4.7) * math.tan(radians(a))
            m = M((sg * x, -10.4 + x * .2, z0), (r.uniform(-4, 4), sg * r.uniform(2, 8), 0))
            b.lathe([(R * 1.45, -.2), (R * 1.45, .1), (R * 1.2, .35), (R, .5)], 'sandstone', 12, mat=m, angle=30, tint=0)
            hh = min(h, 13.3 - z0)
            tambor(b, m @ Matrix.Translation((0, 0, .4)), R, hh, 8, r2=R * .92)
            if i == 1:
                b.lathe([(R * 1.02, hh * .4), (R * 1.14, hh * .42), (R * 1.14, hh * .6), (R * 1.02, hh * .62)], 'rust', 12, mat=m, closed=True, tint=1)
            else:
                b.box((.5, .5, .5), m @ Vector((0, 0, hh + .5)), 'glow2', bevel=0, tint=.7)
                tubo(b, [m @ Vector((.3, 0, hh)), m @ Vector((.5, 0, hh + .7)), m @ Vector((1.1, 0, hh + 1.0))], .09, 'rust', 4)
        bloque(b, q @ Vector((sg * 5.3, -.5, 2.3)), (1.6, 1.6, 1.5), 'sandstone', rot=(0, 30, 20), bevel=.2)
    bloque(b, (0, -12.3, 5.2), (2.6, 2.6, 2.6), 'sandstone', rot=(0, 45, 0), bevel=.3, tint=0)   # la clave partida
    b.bolts([(0, -13.7, 5.2)], .5, F, 'brass')

def maza(b):
    """un pilar arrancado, agarrado por un puño de piedra; el capitel es la cabeza de la maza"""
    r = b.rng
    m = Matrix.Translation((0, -12.4, -5.6)) @ Matrix.Rotation(pi, 4, 'X') @ Matrix.Rotation(radians(5), 4, 'Y')
    tambor(b, m @ Matrix.Translation((0, 0, -.4)), 1.35, 3.6, 9)
    tambor(b, m @ Matrix.Translation((.1, 0, 3.3)) @ Matrix.Rotation(.3, 4, 'Z'), 1.45, 2.8, 9, r2=1.6)
    b.lathe([(1.65, 5.9), (2.1, 6.3), (3.0, 6.9), (3.3, 7.3)], 'sandstone', 14, mat=m, angle=30, tint=0)
    b.box((7.4, 6.0, 2.6), (0, 0, 0), 'sandstone', bevel=.35, tint=0)
    p = b.parts[-1]; p.v = [m @ (Vector(v) + Vector((0, 0, 8.4))) for v in p.v]
    b.box((7.9, 6.5, .8), (0, 0, 0), 'rust', bevel=.12, tint=1)
    p = b.parts[-1]; p.v = [m @ (Vector(v) + Vector((0, 0, 8.4))) for v in p.v]
    for sg in (1, -1):   # volutas
        for y in (-2.7, 2.7):
            b.lathe([(1.35, -.45), (1.35, .45), (1.0, .55), (.95, .3), (.5, .3), (.45, .6), (0, .65)], 'sandstone', 12, mat=m @ Matrix.Translation((sg * 3.2, y, 6.9)) @ base((0, 1 if y > 0 else -1, 0)), angle=30, tint=.1)
        for z in (7.8, 9.0):
            diente(b, m @ Vector((sg * 3.7, 0, z)), m.to_3x3() @ Vector((sg, 0, .1)), 1.6, .5, 'steel', 5)
    for x, y in ((-2.4, -1.6), (0, -1.9), (2.4, -1.6), (-2.4, 1.6), (0, 1.9), (2.4, 1.6), (-1.1, 0), (1.3, 0)):
        diente(b, m @ Vector((x, y, 9.6)), m.to_3x3() @ Vector((x * .08, y * .08, 1)), 1.5, .62, 'steel', 5)
    for x in (-2.4, 0, 2.4):
        b.bolts([m @ Vector((x, 3.25, 8.4))], .36, m.to_3x3() @ Vector((0, 1, 0)), 'brass')
    # el puño que la agarra
    for i in range(4):
        bloque(b, m @ Vector((.2, 1.75, .3 + i * .82)), (3.3, 1.2, .76), 'sandstone', rot=(0, r.uniform(-4, 4) - 5, 0), bevel=.2, tint=(i % 2) * .2)
    bloque(b, m @ Vector((-1.9, .2, 1.4)), (1.2, 3.2, 3.2), 'sandstone', rot=(0, -5, 0), bevel=.3, tint=0)
    bloque(b, m @ Vector((1.8, .7, 1.0)), (1.1, 2.4, 1.2), 'sandstone', rot=(0, 20, 0), bevel=.25, tint=.2)
    bloque(b, m @ Vector((0, -1.9, 1.2)), (3.4, 1.8, 3.2), 'sandstone', bevel=.35, tint=.1)
    b.lathe([(1.7, 4.3), (1.95, 4.4), (1.95, 5.1), (1.7, 5.2)], 'rust', 12, mat=m, closed=True, angle=30, tint=1)
    cadena(b, m @ Vector((-1.4, 1.0, 4.6)), m @ Vector((1.6, 1.0, 5.4)), -.2, .4)
    cadena(b, m @ Vector((1.7, .9, 4.8)), m @ Vector((3.4, 2.2, 7.4)), .3, .4)

if __name__ == '__main__':
    monta(2, {'cuerpo': cuerpo, 'pieza_1': hombro, 'pieza_2': espejo(hombro), 'pieza_3': codo, 'pieza_4': espejo(codo), 'pieza_5': cornisa, 'pieza_6': maza}, D, -7.4, 12.0, pint=(.65, .28, .02))
