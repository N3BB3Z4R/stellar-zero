"""Las otras ocho grandes: lanza, arco, minas, drones, canon, burbuja, ariete y quillas."""
from math import degrees
from pz_base import *
from pz_a import gondola

# ---------------------------------------------------------------- lanza: cañón de raíles
def lanza_tubo(b, L=2.6, n=5, r=.13):
    """a lo largo de +Y desde el origen: dos raíles, anillos que crecen hacia la boca y tripas. La culata va aparte"""
    for s in (1, -1):
        b.beam((s * r * .75, -.3, 0), (s * r * .75, L, 0), r * .62, 'metal_plate', h=r * 1.5)
        b.beam((s * r * 1.12, -.2, r * .5), (s * r * 1.12, L * .72, r * .5), r * .3, 'sandstone' if s > 0 else 'coral', bevel=0)
    b.beam((0, -.2, 0), (0, L - .06, 0), r * .5, 'glow', bevel=0)
    for i in range(n):
        y = .15 + (L - .3) * i / (n - 1)
        R = r * (2.3 + .2 * i)
        b.lathe([(R * .80, -.07), (R, -.055), (R, .055), (R * .80, .07)], 'metal_painted' if i % 2 else 'brass', 14, mat=M((0, y, 0), ADEL), closed=True)
        b.lathe([(R * .83, -.085), (R * .92, -.085), (R * .92, -.06), (R * .83, -.06)], 'glow', 14, mat=M((0, y, 0), ADEL), closed=True)
        for a in (0, 120, 240):
            q = radians(a + 30)
            b.beam((cos(q) * r * .7, y, sin(q) * r * .7), (cos(q) * R * .86, y, sin(q) * R * .86), .05, 'steel', bevel=0)
    cable(b, (r * 1.3, -.2, .06), (r * 2, L * .6, .12), .12, .028)
    cable(b, (-r * 1.3, -.2, .06), (-r * 2, L * .4, .12), .10, .022, 'coral')
    for s in (1, -1):
        b.add([(s * r * .7, L - .1, -r * .7), (s * r * 1.3, L - .1, -r * .7), (s * r * 1.3, L - .1, r * .7), (s * r * .7, L - .1, r * .7), (s * r * 1.5, L + .4, 0)], [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'steel')

def lanza_culata(b, R=.5, n=8):
    """radiador en estrella que se pone al rojo; mira a -Y"""
    b.lathe([(0, -.42), (.12, -.42), (.17, -.34), (.19, .1), (.24, .2), (.24, .5), (.12, .58), (0, .58)], 'metal_plate', 14, mat=M((0, 0, 0), ADEL))
    b.lathe([(0, -.47), (.10, -.47), (.13, -.40), (0, -.38)], 'glow', 12, mat=M((0, 0, 0), ADEL))
    aro(b, (0, -.36, 0), .175, .03, 'brass', ADEL, 14, 5)
    for i in range(n):
        a = 2 * pi * (i + .5) / n
        u, t = Vector((cos(a), 0, sin(a))), Vector((-sin(a), 0, cos(a)))
        RR = R * (1 if i % 2 else .82)
        y = Vector((0, 1, 0))
        q = [u * .17 + y * -.30, u * RR + y * -.42, u * RR * .98 + y * -.12, u * .22 + y * .34]
        b.add([p + t * .02 for p in q] + [p - t * .02 for p in q], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'basalt')
        b.beam(u * RR + y * -.43, u * RR + y * -.11, .045, 'steel', bevel=0)
    aro(b, (0, -.2, 0), R * .62, .02, 'steel', ADEL, 16, 4)
    b.box((.3, .34, .16), (0, .3, -.26), 'sandstone')
    b.beam((0, .3, -.3), (0, .25, -.6), .14, 'metal_plate')
    numero(b, '1', (0, .25, .245), (0, 0, 1), .16, 'coral')

def lanza():
    P = 'lanza'
    for tam, L, n, r, R, e, c in ((1, 1.9, 4, .10, .42, .9, (1.0, .15, 1.12)), (2, 2.8, 5, .13, .58, 1, (1.05, .0, 1.18)), (3, 3.7, 7, .16, .78, 1.05, (1.1, -.1, 1.26))):
        nodo(P, tam, 'b', 'embiste', 160, con(lanza_tubo, L=L, n=n, r=r), (c[0], c[1] + .4, c[2]), (2, 0, 0))
        nodo(P, tam, 'b', 'fijo', 0, con(lanza_culata, R=R, n=6 + tam * 2), c, (2, 0, 0), e)

# ---------------------------------------------------------------- arco: bobinas en cuernos
def cuerno(b, H=1.3, X=1.1):
    """cuerno de chatarra que sale hacia +X y arriba, con la bobina trepando por él"""
    p = [(0, 0, 0), (X * .42, 0, H * .12), (X * .78, 0, H * .42), (X * .95, 0, H * .74), (X, 0, H)]
    b.tube(p, [.12, .11, .085, .06, .045], 'metal_plate', 8)
    pts = [Vector(q) for q in p]
    for i in range(9):
        u = .24 + i / 8 * .68
        k = min(3, int(u * 4)); f = u * 4 - k
        c, d = pts[k].lerp(pts[k + 1], f), (pts[k + 1] - pts[k]).normalized()
        R = lerp(.24, .10, i / 8)
        b.lathe([(R + .035 * cos(j * pi / 3), .035 * sin(j * pi / 3)) for j in range(6)], 'brass' if i % 4 else 'rust', 12, mat=Matrix.Translation(c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), closed=True)
    b.lathe([(0, -.16), (.11, -.12), (.16, 0), (.11, .12), (0, .16)], 'steel', 12, mat=M((X, 0, H + .1)))
    b.lathe([(.165, -.03), (.185, 0), (.165, .03), (.15, 0)], 'glow', 12, mat=M((X, 0, H + .1)), closed=True)
    b.box((.36, .42, .14), (0, 0, -.02), 'sandstone')
    b.bolts([(x, y, .06) for x in (-.13, .13) for y in (-.16, .16)], .026)
    b.cyl(.13, .34, (-.02, -.26, .12), 'coral', segs=10)
    b.cyl(.10, .05, (-.02, -.26, .31), 'glow', segs=10)
    cable(b, (-.02, -.26, .3), (X * .5, -.05, H * .2), -.08, .026)

def rayo(b, s=0):
    """descarga de (0,0,0) a (1,0,0) con ramas"""
    r = random.Random(40 + s)
    n = 9
    p = [Vector((i / n, 0 if i in (0, n) else r.uniform(-.11, .11), 0 if i in (0, n) else r.uniform(-.11, .11))) for i in range(n + 1)]
    b.tube(p, [.018 + .012 * (i % 2) for i in range(n + 1)], 'snow', 4)
    for k in (2, 5, 7):
        q = p[k]
        e = [q, q + Vector((r.uniform(.05, .12), r.uniform(-.2, .2), r.uniform(-.2, .2)))]
        e.append(e[1] + Vector((r.uniform(.03, .10), r.uniform(-.16, .16), r.uniform(-.16, .16))))
        b.tube(e, [.014, .01, .004], 'glow', 4)

def descarga(P, tam, a, c):
    """tres dibujos de rayo entre dos puntas, que se turnan"""
    a, c = Vector(a), Vector(c)
    d = c - a
    rot = [degrees(x) for x in d.to_track_quat('X', 'Z').to_euler()]
    for s in range(3):
        nodo(P, tam, 'bm', 'rayo', s, con(rayo, s=s), a, rot, d.length)

def arco():
    P = 'arco'
    def par(tam, y0, y1, x, z, H, X, abre=14):
        """dos cuernos, uno delante y otro detrás, y la descarga entre sus puntas"""
        T = []
        for y, g in ((y0, abre), (y1, -abre)):
            nodo(P, tam, 'bm', 'fijo', 0, con(cuerno, H=H, X=X), (x, y, z), (0, 0, g))
            T.append(M((x, y, z), (0, 0, g)) @ Vector((X, 0, H + .1)))
        descarga(P, tam, *T)
        return T
    nodo(P, 1, 'bm', 'fijo', 0, con(cuerno, H=.75, X=.55), (1.5, -.1, .62))
    nodo(P, 1, 'bm', 'fijo', 0, con(cuerno, H=.35, X=.95), (1.5, -.5, .60))
    descarga(P, 1, (2.05, -.1, 1.47), (2.45, -.5, 1.05))
    # 2: el alto y el tendido, y el rayo salta de punta a punta hacia fuera
    nodo(P, 23, 'bm', 'fijo', 0, con(cuerno, H=1.35, X=.75), (1.5, .1, .66))
    nodo(P, 23, 'bm', 'fijo', 0, con(cuerno, H=.55, X=1.55), (1.5, -.4, .62))
    descarga(P, 23, (2.25, .1, 2.11), (3.05, -.4, 1.27))
    # 3: un tercero abre la corona y la descarga da dos saltos
    nodo(P, 3, 'bm', 'fijo', 0, con(cuerno, H=1.2, X=2.3), (1.5, .55, .66), (0, 0, -8))
    descarga(P, 3, (2.25, .1, 2.11), (3.78, .23, 1.96))
    descarga(P, 3, (3.78, .23, 1.96), (3.05, -.4, 1.27))

# ---------------------------------------------------------------- minas: tambor de revólver
def mina(b):
    """erizo; radio 1"""
    b.lathe([(0, -.78), (.45, -.64), (.76, -.22), (.76, .22), (.45, .64), (0, .78)], 'metal_plate', 10, mat=M((0, 0, 0), ATRAS))
    b.lathe([(.77, -.10), (.84, -.10), (.84, .10), (.77, .10)], 'sandstone', 10, mat=M((0, 0, 0), ATRAS), closed=True)
    b.lathe([(0, .80), (.30, .80), (.34, .72), (0, .70)], 'glow', 10, mat=M((0, 0, 0), ATRAS))
    for a in range(6):
        q = radians(a * 60)
        b.tube([(cos(q) * .7, -.12, sin(q) * .7), (cos(q) * 1.08, -.18, sin(q) * 1.08)], [.12, .05], 'steel', 5)

def bombo_minas(b, R=.5, n=6):
    """tambor que gira sobre Y; las minas asoman por -Y"""
    b.lathe([(R * .30, -.30), (R, -.30), (R * 1.04, -.22), (R * .9, -.12), (R * .9, .22), (R * 1.04, .30), (R, .36), (R * .3, .36)], 'metal_painted', 24, mat=M((0, 0, 0), ADEL), closed=True, angle=30)
    aro(b, (0, -.31, 0), R * .97, .035, 'steel', ADEL, 24, 5)
    aro(b, (0, .0, 0), R * .92, .04, 'sandstone', ADEL, 24, 5)
    for i in range(n):
        a = 2 * pi * i / n
        c = (cos(a) * R * .66, -.33, sin(a) * R * .66)
        b.lathe([(R * .27, -.05), (R * .33, -.05), (R * .33, .05), (R * .27, .05)], 'metal_plate', 12, mat=M(c, ADEL), closed=True)
        b.lathe([(R * .235, -.02), (R * .262, -.02), (R * .262, .02), (R * .235, .02)], 'glow', 12, mat=M((c[0], -.385, c[2]), ADEL), closed=True)
        q = a + pi / n
        b.beam((cos(q) * R * .93, -.12, sin(q) * R * .93), (cos(q) * R * .93, .24, sin(q) * R * .93), .07, 'coral' if i % 2 else 'rust', bevel=0)
    b.lathe([(0, -.48), (R * .12, -.46), (R * .2, -.36), (R * .2, -.28), (0, -.28)], 'brass', 10, mat=M((0, 0, 0), ADEL))
    numero(b, '8', (0, -.485, 0), (0, -1, 0), R * .2, 'rubber')

def soporte_minas(b, R=.5):
    """horquilla y rampa que sujetan el tambor desde el casco (hacia +Y)"""
    for s in (1, -1):
        b.beam((s * R * .5, 1.0, .1), (s * R * .4, .42, 0), .10, 'sandstone')
        b.beam((s * R * .9, .8, .3), (s * R * .4, .44, 0), .06, 'steel')
    b.cyl(R * .55, .14, (0, .42, 0), 'metal_plate', ADEL, 12)
    arc = b.arc((0, .02, 0), R * 1.15, 20, 160, 8)
    b.sweep(arc, [(-.20, -.02), (.20, -.02), (.20, .02), (-.20, .02)], 'metal_plate', up=(0, 1, 0))
    b.sweep(b.arc((0, -.2, 0), R * 1.17, 30, 150, 8), [(-.03, -.03), (.03, -.03), (.03, .03), (-.03, .03)], 'coral', up=(0, 1, 0))
    cable(b, (R * .8, .1, R * .85), (R * .4, .95, .1), .1, .03)

def minas():
    P = 'minas'
    def tambor(tam, c, R, n, rot=(0, 0, 0)):
        nodo(P, tam, 'bm', 'fijo', 0, con(soporte_minas, R=R), c, rot)
        t = nodo(P, tam, 'bm', 'tambor', 60, con(bombo_minas, R=R, n=n), c, rot)
        for i in range(n):
            a = 2 * pi * i / n
            nodo(P, tam, 'bm', 'fijo', 0, mina, (cos(a) * R * .66, -.36, sin(a) * R * .66), (0, 0, 0), R * .235, t)
    tambor(1, (1.22, -1.70, .84), .46, 6, (0, 0, 8))
    tambor(23, (1.18, -2.0, .56), .54, 6, (0, 0, 8))
    tambor(3, (2.22, -1.7, .74), .52, 6, (0, 0, 20))

# ---------------------------------------------------------------- drones: perchas
def percha(b, H=.8, X=.6):
    """brazo articulado con plataforma en la punta, a (X, 0, H)"""
    b.box((.3, .34, .12), (0, 0, 0), 'metal_plate')
    k = (X * .25, 0, H * .62)
    b.beam((0, 0, 0), k, .11, 'sandstone')
    b.beam(k, (X, 0, H - .06), .085, 'metal_painted')
    b.cyl(.09, .18, k, 'brass', ADEL, 10)
    b.rod((.06, .1, .04), (X * .6, .08, H * .76), .035, 'steel')
    m = M((X, 0, H))
    b.lathe([(.40, -.035), (.47, -.035), (.47, .03), (.40, .03)], 'metal_plate', 18, mat=m, closed=True)
    b.lathe([(.475, -.02), (.50, 0), (.475, .02), (.46, 0)], 'glow', 18, mat=m, closed=True)
    for a in range(3):
        q = radians(a * 120 + 30)
        b.beam((X, 0, H - .03), (X + cos(q) * .42, sin(q) * .42, H - .01), .05, 'sandstone' if a else 'rubber', bevel=0)
    cable(b, (-.05, -.1, .05), (X * .8, -.08, H - .08), .06, .024)

def dron(b):
    """dron de desguace: ojo atrás, cuatro brazos y antena; descansa en z=0"""
    b.lathe([(0, .02), (.13, .03), (.21, .11), (.21, .19), (.12, .28), (0, .30)], 'metal_painted', 10)
    b.lathe([(.212, .12), (.226, .15), (.212, .18), (.2, .15)], 'coral', 10, closed=True)
    b.lathe([(0, .27), (.075, .26), (.095, .2), (0, .16)], 'glow', 12, mat=M((0, 0, .15), ATRAS))
    aro(b, (0, -.2, .15), .095, .022, 'steel', ATRAS, 12, 5)
    for a in (45, 135, 225, 315):
        q = radians(a)
        c = (cos(q) * .42, sin(q) * .42, .22)
        b.beam((cos(q) * .16, sin(q) * .16, .16), c, .05, 'metal_plate')
        b.cyl(.045, .1, c, 'brass', segs=8)
        aro(b, (c[0], c[1], .27), .19, .016, 'sandstone' if a < 180 else 'steel', (0, 0, 0), 14, 4)
    b.rod((.04, .06, .28), (.06, .1, .52), .012, 'steel')
    b.box((.04, .04, .04), (.06, .1, .53), 'snow')

def aspa(b):
    for i in range(3):
        a = i * 2 * pi / 3
        u, t = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
        b.add([u * .02 + t * .02, u * .17 + t * .035, u * .17 - t * .03 + Vector((0, 0, .015)), u * .02 - t * .02], [(0, 1, 2, 3), (3, 2, 1, 0)], 'steel', recalc=False)

def radar(b):
    b.lathe([(0, .02), (.16, .05), (.30, .16), (.31, .18), (.15, .08), (0, .05)], 'metal_painted', 14, mat=M((0, 0, .2), (55, 0, 0)))
    b.rod((0, 0, 0), (0, 0, .2), .03, 'steel')
    b.rod((0, 0, .2), (0, -.2, .36), .014, 'brass')
    b.box((.05, .05, .05), (0, -.21, .37), 'glow')

def drones():
    P = 'drones'
    def pon(tam, c, H, X, e=1.0, giro=0):
        nodo(P, tam, 'om', 'fijo', 0, con(percha, H=H, X=X), c, (0, 0, giro), 1)
        q = M(c, (0, 0, giro)) @ Vector((X, 0, H + .04))
        d = nodo(P, tam, 'om', 'muelle', 100, dron, q, (0, 0, 0), e)
        for i, a in enumerate((45, 135, 225, 315)):
            w = radians(a)
            nodo(P, tam, 'om', 'plato', 900 if i % 2 else -900, aspa, (cos(w) * .42, sin(w) * .42, .29), (0, 0, 0), 1, d)
    pon(1, (1.75, .15, .55), .55, .45, .95)
    pon(23, (1.75, .15, .58), .55, .85, 1.12)
    pon(23, (1.45, -.15, .62), 1.25, .55, 1.0)
    pon(3, (1.85, .5, .58), 1.15, 1.75, 1.12)
    nodo(P, 3, 'om', 'plato', 60, radar, (1.35, .5, .75), (0, 0, 0), 1.2)

# ---------------------------------------------------------------- canon: torreta con cinta
def torreta(b, e=0):
    """giratoria; el haz de tubos y la cinta van aparte. Escudo con el cristal y bidón de munición atrás"""
    b.cyl(.30, .10, (0, 0, .02), 'metal_plate', segs=16)
    aro(b, (0, 0, .085), .28, .028, 'brass', (0, 0, 0), 18, 5)
    for s in (1, -1):
        b.beam((s * .20, 0, .06), (s * .20, .06, .46), .08, 'sandstone', h=.24)
        b.cyl(.075, .10, (s * .25, .06, .42), 'steel', (0, 90, 0), 10)
    b.box((.27, .56, .24), (0, .02, .42), 'metal_painted', bevel=.02)
    b.cyl(.13, .12, (0, .33, .42), 'metal_plate', ADEL, 12)
    b.box((.18, .10, .15), (0, -.30, .42), 'rust')
    b.lathe([(0, .02), (.055, .02), (.055, 0), (0, 0)], 'glow', 8, mat=M((0, -.35, .42), ATRAS))
    # bidón: de frente a la cámara
    for s in ((-1,) if not e else (-1, 1)):
        c = (s * .46, -.06, .44)
        b.lathe([(0, -.16), (.25, -.16), (.29, -.12), (.29, .12), (.25, .16), (0, .16)], 'coral' if s < 0 else 'metal_painted', 18, mat=M(c, ADEL))
        aro(b, (c[0], -.225, c[2]), .20, .02, 'glow', ADEL, 18, 4)
        for a in range(6):
            q = radians(a * 60)
            b.beam((c[0] + cos(q) * .05, -.225, c[2] + sin(q) * .05), (c[0] + cos(q) * .25, -.225, c[2] + sin(q) * .25), .03, 'steel', bevel=0)
    for s in (1, -1):
        v = [(s * .16, .40, .22), (s * .52, .30, .26), (s * .56, .28, .66), (s * .30, .38, .84), (s * .16, .42, .62)]
        b.add(v + [(x, y + .035, z) for x, y, z in v], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5) for i in range(5)], 'metal_painted' if s > 0 else 'metal_plate')
        numero(b, '4', (s * .40, .33, .48), (s * .25, -1, 0), .2, 'coral')
    b.beam((-.05, -.1, .56), (-.05, .2, .66), .05, 'steel')
    b.box((.12, .05, .10), (-.05, .02, .66), 'glow')

def tubos(b, n=6, L=1.1, r=.10):
    """haz que gira sobre Y"""
    for i in range(n):
        a = 2 * pi * i / n
        c = (cos(a) * r, sin(a) * r)
        b.tube([(c[0], 0, c[1]), (c[0], L, c[1])], [.036, .032], 'steel', 6)
        b.lathe([(.03, L - .05), (.05, L - .05), (.05, L + .03), (.03, L + .03)], 'metal_plate', 6, mat=M((c[0], 0, c[1]), ADEL), closed=True)
    for y in (.04, L * .5, L * .92):
        b.cyl(r * 1.55, .06, (0, y, 0), 'metal_plate' if y < .1 else 'sandstone', ADEL, 12)
    b.cyl(.03, L * .9, (0, L * .45, 0), 'basalt', ADEL, 6)

def cinta(b, n=11):
    """cinta de proyectiles que cuelga del origen y vuelve al casco"""
    for i in range(n):
        u = i / (n - 1)
        x, z = -.42 * sin(u * pi * .55) - .05 * u, -.62 * u
        b.lathe([(0, -.13), (.034, -.13), (.034, .06), (.02, .11), (0, .15)], 'brass', 7, mat=M((x, 0, z), ADEL))
        b.box((.075, .12, .05), (x, -.03, z), 'metal_plate' if i % 3 else 'coral', (0, u * 50, 0), 0)
        if i % 3 == 0:
            b.box((.03, .02, .03), (x, -.145, z), 'glow', bevel=0)

def pedestal(b):
    b.lathe([(.34, -.45), (.30, -.1), (.26, 0)], 'metal_plate', 12)
    for a in range(4):
        q = radians(a * 90 + 45)
        b.beam((cos(q) * .55, sin(q) * .55, -.45), (cos(q) * .26, sin(q) * .26, -.05), .07, 'sandstone')
    cordon(b, [(cos(a * .7) * .35, sin(a * .7) * .35, -.42) for a in range(10)])

def canon():
    P = 'canon'
    def monta(tam, c, e, doble, L, n, r, lado=-1):
        nodo(P, tam, 'b', 'fijo', 0, pedestal, c, (0, 0, 0), e)
        t = nodo(P, tam, 'b', 'torreta', 0, con(torreta, e=int(doble)), c, (0, 0, 0), e)
        for x in ((-.13, .13) if doble else (0,)):
            nodo(P, tam, 'b', 'gatling', 0, con(tubos, n=n, L=L, r=r), (x, .38, .42), (3, 0, 0), 1, t)
        nodo(P, tam, 'b', 'pende', 0, cinta, (c[0] + lado * .62 * e, c[1] - .1, c[2] + .3 * e), (0, 0, 0 if lado < 0 else 180), e)
    monta(1, (-1.0, .25, 1.0), .95, False, .95, 6, .085)
    monta(23, (-1.12, .2, 1.08), 1.3, True, 1.1, 6, .085)
    monta(3, (-2.1, -.35, .82), 1.15, True, 1.0, 5, .08)

# ---------------------------------------------------------------- burbuja: aro emisor
def gajo(b, R=1.4, a=18):
    """teja del aro, centrada en el ángulo 0 (eje +X), radio R: marco, panal de luz y bobina detrás; mira a -Y"""
    def arc(r, y, k=4):
        return [Vector((cos(radians(lerp(-a, a, i / k))) * r, y, sin(radians(lerp(-a, a, i / k))) * r)) for i in range(k + 1)]
    h = .22
    for r0, r1, y0, y1, s in ((R - h, R + h, 0, .09, 'metal_plate'), (R - h * .72, R + h * .72, -.03, .01, 'rubber')):
        q = a
        A, C = arc(r0, y0), arc(r1, y0 - (.10 if r1 > R else 0))
        A2, C2 = arc(r0, y1), arc(r1, y1 - .10)
        b.loft([[A[i], C[i], C2[i], A2[i]] for i in range(5)], s)
    for i in range(3):
        for j in (-1, 1):
            w = radians((i - 1) * a * .58)
            r = R + j * h * .36
            c = Vector((cos(w) * r, -.06 - (.03 if j > 0 else 0), sin(w) * r))
            b.lathe([(0, .012), (.066, .012), (.066, -.01), (0, -.01)], 'glow', 6, mat=Matrix.Translation(c) @ base((.2, -1, 0)), phase=w)
    for r, s in ((R + h, 'metal_painted'), (R - h, 'sandstone')):
        b.tube([p + Vector((0, -.05 if r > R else .03, 0)) for p in arc(r, 0)], .045, s, 6)
    for s in (1, -1):
        w = radians(s * a)
        b.beam((cos(w) * (R - h), .02, sin(w) * (R - h)), (cos(w) * (R + h), -.07, sin(w) * (R + h)), .07, 'steel')
    b.cyl(.10, .2, (R, .16, 0), 'brass', ADEL, 10)
    b.rod((R - h, .1, 0), (R - h - .24, .16, 0), .04, 'steel')

def arco_base(b, R=1.2, a0=-25, a1=60):
    """costilla que sujeta los gajos"""
    b.tube(b.arc((0, .18, 0), R - .24, a0, a1, 8), .06, 'metal_plate', 8)
    b.tube(b.arc((0, .26, 0), R - .28, a0, a1, 8), .028, 'coral', 6)
    for a in (a0 + 8, (a0 + a1) / 2):
        q = radians(a)
        b.beam((cos(q) * (R - .24), .18, sin(q) * (R - .24)), (cos(q) * .5, .3, sin(q) * (R - .24) * .4), .06, 'sandstone')

def burbuja():
    P = 'burbuja'
    c = (0, -.55, .55)
    for tam, R, n, a0, a1 in ((1, 1.35, 2, 2, 34), (23, 1.75, 3, -4, 46), (3, 2.35, 5, -8, 58)):
        nodo(P, tam, 'bm', 'fijo', 0, con(arco_base, R=R, a0=a0 - 14, a1=a1 + 8), c)
        paso = (a1 - a0) / (n - 1)
        for i in range(n):
            nodo(P, tam, 'bm', 'gajo', i * 3 + (2 if tam == 3 else 0), con(gajo, R=R, a=round(paso * .43, 1)), c, (0, -(a0 + paso * i), 0))

# ---------------------------------------------------------------- ariete
def asta(b, e=1.0):
    """cuerno de toro soldado a trozos: arranca en el origen hacia +X y se dobla adelante y arriba"""
    p = [(0, 0, 0), (.45 * e, .10 * e, -.02), (.86 * e, .42 * e, .06), (1.02 * e, .92 * e, .26 * e), (.92 * e, 1.42 * e, .62 * e)]
    r = [.20 * e, .185 * e, .15 * e, .10 * e, .02]
    b.tube(p, r, 'metal_painted', 10)
    for i, s in ((1, 'steel'), (2, 'coral'), (3, 'steel')):
        d = (Vector(p[i + 1]) - Vector(p[i - 1])).normalized()
        m = Matrix.Translation(Vector(p[i])) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(r[i] * .9, -.07), (r[i] * 1.18, -.06), (r[i] * 1.12, .06), (r[i] * .9, .07)], s, 12, mat=m, closed=True)
        b.lathe([(r[i] * 1.1, .07), (r[i] * 1.16, .085), (r[i] * 1.0, .1), (r[i] * .9, .08)], 'glow', 12, mat=m, closed=True)
    b.cyl(.26 * e, .22, (-.02, 0, 0), 'metal_plate', (0, 90, 0), 12)
    b.bolts([(.1, cos(a) * .21 * e, sin(a) * .21 * e) for a in (0, 1.26, 2.5, 3.8, 5.0)], .03, (1, 0, 0))

def pala(b, W=.95, H=.62, n=4):
    """hoja de quitanieves a un lado del morro: del origen hacia +X, echada atrás, con dientes"""
    R = []
    for i in range(5):
        u = i / 4
        x, y = W * u, -.42 * W * u
        R.append([Vector((x, y + dy, z)) for dy, z in ((.10, -H * .5), (.0, -H * .18), (.0, H * .2), (.14, H * (.5 + .12 * u)), (.09, H * (.5 + .12 * u)), (-.06, H * .2), (-.06, -H * .18), (.04, -H * .5))])
    b.loft(R, 'sandstone', angle=30)
    for i in range(n):
        u = (i + .5) / n
        x, y = W * u, -.42 * W * u
        b.add([(x - .10, y + .06, -H * .5), (x + .10, y - .03, -H * .5), (x + .10, y - .03, -H * .3), (x - .10, y + .06, -H * .3), (x + .04, y + .36, -H * .55)], [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'steel')
        b.beam((x, y - .06, -H * .3), (x, y - .05, H * .42), .06, 'rubber' if i % 2 else 'metal_plate', bevel=0)
    b.beam((0, .02, H * .55), (W, -.40 * W + .02, H * .67), .05, 'glow', bevel=0)
    b.beam((W * .3, -.2, 0), (.05, -1.0, .1), .10, 'metal_plate')
    b.beam((W * .75, -.4 * W, 0), (.12, -1.05, .1), .08, 'steel')
    parche(b, (W * .55, -.31 * W, H * .1), (.35, -1, 0), .3, .22, 'rust', 6)

def ariete():
    P = 'ariete'
    nodo(P, 1, 'bm', 'embiste', 100, con(asta, e=.85), (.62, 1.35, .62))
    nodo(P, 23, 'bm', 'embiste', 100, con(asta, e=1.25), (.70, 1.15, .66))
    nodo(P, 23, 'bm', 'embiste', 60, pala, (.45, 2.35, .42), (0, 0, 0), 1)
    nodo(P, 3, 'bm', 'embiste', 100, con(asta, e=1.75), (.95, .35, .74), (0, -14, 0))
    nodo(P, 3, 'bm', 'embiste', 60, con(pala, W=1.35, H=.8, n=5), (.75, 2.15, .55), (0, 0, 0), 1)

# ---------------------------------------------------------------- quillas
def cuchilla(b, L=1.3, c=.9):
    """hoja a lo largo de +X, bisagra en el origen; el filo es luz"""
    def hoja(x0, x1, e, slot, d=0):
        def lado(x): return .42 * c - .10 * x / L, -.58 * c - .34 * x / L
        a, q = lado(x0), lado(x1)
        k = lerp(1, .28, x1 / L)
        m = lerp(1, .28, x0 / L)
        v = [(x0, a[0] * m, 0), (x1, q[0] * k, 0), (x1, q[1] * lerp(1, .85, x1 / L), 0), (x0, a[1] * lerp(1, .85, x0 / L), 0)]
        b.add([(x, y, z + e) for x, y, z in v] + [(x, y, z - e) for x, y, z in v], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], slot)
    hoja(0, L * .36, .045, 'metal_painted')
    hoja(L * .38, L * .72, .035, 'coral')
    hoja(L * .74, L, .025, 'steel')
    b.beam((.0, .43 * c, 0), (L, .33 * c * .28, 0), .05, 'steel', bevel=0)
    b.beam((L * .02, -.60 * c, 0), (L, -.80 * c, 0), .05, 'glow', bevel=0)
    b.beam((L, -.80 * c, 0), (L, .10 * c, 0), .045, 'snow', bevel=0)
    b.cyl(.13, .5 * c, (0, 0, 0), 'metal_plate', ADEL, 10)
    b.rod((-.05, .1, .22), (L * .4, .05, .05), .035, 'steel')
    b.rod((-.05, .1, .22), (L * .2, .08, .14), .055, 'brass')
    numero(b, '9', (L * .20, -.1, .05), (0, 0, 1), .26, 'rubber', 90)
    b.bolts([(L * .37, y, .04) for y in (.15, -.1, -.35)], .026)

def raspa(b):
    """haz de chispas que se queda atrás (-Y)"""
    r = random.Random(5)
    for i in range(11):
        p = Vector((r.uniform(-.08, .08), -r.uniform(0, .5), r.uniform(0, .05)))
        d = Vector((r.uniform(-.35, .35), -r.uniform(.5, 1.3), r.uniform(.05, .55)))
        b.tube([p, p + d * .6, p + d + Vector((0, 0, -.06))], [.012, .012, .003], 'snow' if i % 3 else 'glow', 3)

def quillas():
    P = 'quillas'
    def pon(tam, c, incl, L, k, cu):
        q = nodo(P, tam, 'bm', 'quilla', k, con(cuchilla, L=L, c=cu), c, (0, incl, 0))
        nodo(P, tam, 'bm', 'raspa', 0, raspa, (L, -.3, 0), (0, -incl, 0), 1, q)
    pon(1, (1.66, -.35, .56), 20, 1.1, 60, .9)
    pon(23, (1.72, -.35, .60), 18, 2.0, 60, 1.3)
    pon(3, (1.35, -1.35, .95), -26, 2.0, 45, 1.05)

TODAS = [lanza, arco, minas, drones, canon, burbuja, ariete, quillas]
