"""Mejoras que cambian la silueta: turbina, salto, onda y enjambre."""
from pz_base import *

# ---------------------------------------------------------------- turbina
def gondola(b):
    """motor colgado: boca a +Y, chorro a -Y; radio .42, largo 2.3"""
    b.lathe([(.33, 1.06), (.40, 1.12), (.46, 1.04), (.47, .82), (.43, .60), (.36, .58), (.34, .8)], 'coral', 20, mat=M((0, 0, 0), ADEL), closed=True, angle=50)
    b.lathe([(.475, .84), (.485, .80), (.475, .76), (.46, .80)], 'steel', 20, mat=M((0, 0, 0), ADEL), closed=True)
    b.lathe([(.30, .62), (.30, -.72)], 'metal_plate', 14, mat=M((0, 0, 0), ADEL))
    # capó roto: seis lamas con huecos por donde se ven las tripas
    for i in range(6):
        if i == 1:
            continue
        a0, a1 = radians(i * 60 + 6), radians(i * 60 + 54)
        an = [lerp(a0, a1, j / 4) for j in range(5)]
        y1 = -.30 if i == 4 else -.52
        R = [[Vector((cos(a) * r, y, sin(a) * r)) for a in an] + [Vector((cos(a) * (r - .035), y, sin(a) * (r - .035))) for a in reversed(an)] for y, r in ((.60, .43), (.2, .455), (-.15, .44), (y1, .40))]
        b.loft(R, 'coral' if i == 4 else 'metal_painted', angle=30)
        m = (a0 + a1) / 2
        b.bolts([(cos(a) * .452, y, sin(a) * .452) for a in (a0 + .1, a1 - .1) for y in (.48, -.1)], .02, (cos(m), 0, sin(m)))
    for y in (.32, -.02, -.34):
        aro(b, (0, y, 0), .315, .028, 'brass' if y == -.02 else 'steel', ADEL, 14, 5)
    for a, r, s in ((60, .03, 'brass'), (78, .04, 'rubber'), (98, .026, 'steel'), (120, .036, 'rust')):
        q = radians(a - 30)
        b.tube([(cos(q) * .33, .58, sin(q) * .33), (cos(q) * .385, .4, sin(q) * .385), (cos(q + .12) * .385, -.2, sin(q + .12) * .385), (cos(q) * .34, -.5, sin(q) * .34)], r, s, sides=6)
    # tobera de pétalos
    b.lathe([(.39, -.5), (.42, -.56), (.42, -.68), (.37, -.74)], 'steel', 18, mat=M((0, 0, 0), ADEL), closed=False)
    for i in range(9):
        a = i * 2 * pi / 9
        t, n = Vector((-sin(a), 0, cos(a))), Vector((cos(a), 0, sin(a)))
        lar = 1.22 if i not in (2, 6) else 1.10
        b.add([n * .40 + t * .13 + Vector((0, -.70, 0)), n * .40 - t * .13 + Vector((0, -.70, 0)), n * .30 - t * .075 + Vector((0, -lar, 0)), n * .30 + t * .075 + Vector((0, -lar, 0)),
               n * .35 + t * .12 + Vector((0, -.70, 0)), n * .35 - t * .12 + Vector((0, -.70, 0)), n * .275 - t * .06 + Vector((0, -lar, 0)), n * .275 + t * .06 + Vector((0, -lar, 0))],
              [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'metal_plate' if i % 3 else 'rust')
        b.rod(n * .42 + Vector((0, -.62, 0)), n * .345 + Vector((0, -.98, 0)), .018, 'steel')
    b.lathe([(0, -.80), (.31, -.82), (.33, -.76), (0, -.74)], 'glow2', 14, mat=M((0, 0, 0), ADEL))
    parche(b, (.12, .1, .445), (.25, 0, 1), .34, .3, 'rust', 12)
    numero(b, '07', (-.24, .2, .395), (-.52, 0, .85), .24, 'rubber', 0)
    cordon(b, [(.17, .58, .41), (.2, .2, .425), (.16, -.2, .42)])

def helice(b):
    b.lathe([(0, .16), (.05, .13), (.11, .02), (.12, -.05), (0, -.06)], 'metal_painted', 10, mat=M((0, 0, 0), ADEL))
    for i in range(9):
        a = i * 2 * pi / 9
        n, t = Vector((cos(a), 0, sin(a))), Vector((-sin(a), 0, cos(a)))
        y = Vector((0, 1, 0))
        v = [n * .09 + t * .03 + y * .03, n * .09 - t * .03 - y * .03, n * .35 - t * .085 - y * .02, n * .35 + t * .05 + y * .06]
        b.add(v + [q - y * .012 for q in v], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'steel')
    aro(b, (0, 0, 0), .345, .014, 'glow', ADEL, 18, 4)

def brazo(b, x1=1.7, z1=.1, grande=False):
    """del ala a la góndola: dos largueros, puntal, manguera y cartela soldada. El origen es el arranque"""
    w = .15 if grande else .11
    for y0, y1 in ((.34, .22), (-.34, -.2)):
        b.beam((0, y0, 0), (x1, y1, z1), w, 'metal_painted' if y0 > 0 else 'sandstone', h=w * .75)
        b.beam((-.12, y0, -.02), (.22, y0 * .96, .04), w * 1.7, 'metal_plate')
        b.bolts([(.0, y0 + d, w * .66) for d in (-.05, .05)] + [(.14, y0 + d, w * .72) for d in (-.05, .05)], .022)
    n = 4 if grande else 3
    for i in range(n):
        a, c = (i + .15) / n, (i + .95) / n
        s = 1 if i % 2 else -1
        b.beam((x1 * a, s * .30, z1 * a), (x1 * c, -s * .24, z1 * c), .045, 'steel', bevel=0)
    b.rod((.15, 0, .26), (x1 * .62, 0, z1 * .62 + .06), .055, 'steel', 8)
    b.rod((.05, 0, .28), (x1 * .36, 0, .2 + z1 * .36), .08, 'brass', 8)
    cable(b, (.0, .2, .1), (x1 * .95, .3, z1 + .18), .14, .03)
    cable(b, (.0, .1, .1), (x1 * .95, .12, z1 + .2), .1, .022, 'coral')
    franjas(b, (x1 * .55, .48, z1 * .55), (x1 * .98, .40, z1), .05, 5, .07)
    b.box((.05, .5, .05), (x1 * .5, 0, z1 * .5 + .085), 'glow')
    cordon(b, [(-.1, .44, .04), (.2, .43, .08)])

def aleta(b):
    """deriva torcida sobre la góndola"""
    b.add([(-.03, .55, 0), (.03, .55, 0), (.03, -.6, 0), (-.03, -.6, 0), (-.015, -.25, .62), (.015, -.25, .62), (.015, -.85, .70), (-.015, -.85, .70)],
          [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'metal_painted', bevel=.01, max_edge=.4)
    b.beam((0, -.72, .1), (0, -.90, .66), .035, 'glow', bevel=0)
    for s in (1, -1):
        numero(b, '7', (s * .034, -.28, .3), (s, 0, .03), .3, 'coral', 90 * s)
    b.beam((-.05, .5, .02), (-.05, -.6, .02), .06, 'steel')

def turbina():
    P = 'turbina'
    # 1: una góndola chica pegada a cada ala
    nodo(P, 1, 'wm', 'fijo', 0, con(brazo, x1=1.25, z1=.02), (1.05, -.75, .52))
    nodo(P, 1, 'wm', 'fijo', 0, gondola, (2.42, -.85, .60), (0, 0, 3), .82)
    nodo(P, 1, 'wm', 'giro', 100, helice, (2.40, -.10, .60), (0, 0, 3), .82)
    nodo(P, 1, 'wm', 'fuego', 100, chispa, (2.40, -1.55, .60), (0, 0, 3), .82)
    # 2: más fuera, más gorda y con deriva
    nodo(P, 23, 'wm', 'fijo', 0, con(brazo, x1=1.7, z1=.04, grande=True), (1.05, -.75, .52))
    nodo(P, 23, 'wm', 'fijo', 0, gondola, (2.88, -.85, .66), (0, 0, 3), 1.08)
    nodo(P, 23, 'wm', 'giro', 110, helice, (2.84, .14, .66), (0, 0, 3), 1.08)
    nodo(P, 23, 'wm', 'fuego', 130, chispa, (2.84, -1.78, .66), (0, 0, 3), 1.08)
    nodo(P, 23, 'wm', 'fijo', 0, aleta, (3.0, -1.0, 1.12), (0, 16, 3), .95)
    # 3: otra más colgada de la punta
    nodo(P, 3, 'wm', 'fijo', 0, con(brazo, x1=1.0, z1=.18), (3.28, -.85, .80), (0, 0, 0), .95)
    nodo(P, 3, 'wm', 'fijo', 0, gondola, (4.50, -1.05, 1.02), (0, 0, 5), .84)
    nodo(P, 3, 'wm', 'giro', -120, helice, (4.43, -.28, 1.02), (0, 0, 5), .84)
    nodo(P, 3, 'wm', 'fuego', 150, chispa, (4.43, -1.77, 1.02), (0, 0, 5), .84)
    nodo(P, 3, 'wm', 'fijo', 0, aleta, (4.62, -1.15, 1.36), (0, 28, 5), .72)

def chispa(b):
    """marca de dónde sale el chorro: el juego pone ahí la llama y esto no se dibuja"""
    b.add([(-.01, 0, 0), (.01, 0, 0), (0, 0, .01)], [(0, 1, 2)], 'glow2', recalc=False)

# ---------------------------------------------------------------- salto: alas plegables
def paño(b, L=1.55, c0=.95, c1=.8, punta=False):
    """un tramo de ala a lo largo de +X, bisagra en el origen: larguero, costillas, chapas y borde de luz"""
    def le(x): return .16 + .02 * x
    def te(x): return .16 - lerp(c0, c1, x / L)
    b.tube([(0, .1, 0), (L, .13, 0)], [.06, .05], 'steel', 8)
    b.tube([(0, .1, .02), (L * .5, .1, .06), (L, .13, .02)], .018, 'coral')
    n = 4
    for i in range(n + 1):
        x = L * (i + .1) / (n + .2)
        b.beam((x, le(x) - .04, .0), (x, te(x) + .03, -.015), .035, 'metal_plate', h=.06, bevel=0)
    for i in range(n):
        x0, x1 = L * i / n + .03, L * (i + 1) / n - .02
        slot = ('metal_painted', 'coral', 'metal_painted', 'metal_plate')[(i + int(c0 * 10)) % 4]
        t0, t1 = te(x0) + .05 + (.10 if i == 2 else 0), te(x1) + .05
        v = [(x0, le(x0) - .1, .03), (x1, le(x1) - .1, .03), (x1, t1, .012), (x0, t0, .012)]
        b.add([(x, y, z + .012) for x, y, z in v] + [(x, y, z - .02) for x, y, z in v], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot)
        b.bolts([(x0 + .05, le(x0) - .16, .044), (x1 - .05, le(x1) - .16, .044)], .018)
    b.beam((.06, te(.06) + .02, 0), (L - .04, te(L) + .02, 0), .035, 'glow', bevel=0)
    b.cyl(.10, .16, (0, .1, 0), 'brass', segs=10)
    b.cyl(.045, .22, (0, .1, 0), 'steel', segs=6)
    if punta:
        b.add([(L, .2, -.03), (L, .2, .03), (L + .42, -.55, .0), (L, te(L), .03), (L, te(L), -.03)], [(0, 1, 2), (1, 3, 2), (3, 4, 2), (4, 0, 2), (0, 4, 3, 1)], 'coral')
        b.box((.05, .3, .07), (L + .10, -.10, .0), 'snow', (0, 0, 30))
    else:
        numero(b, '3', (L * .62, -.28, .05), (0, 0, 1), .3, 'rubber')

def cadera(b):
    """torreta de la bisagra, con pistón"""
    b.box((.34, .46, .16), (0, 0, -.34), 'metal_plate')
    b.lathe([(.17, -.3), (.13, -.1), (.13, .02)], 'sandstone', 10)
    b.rod((.02, -.3, -.3), (.10, -.12, .0), .035, 'steel')
    b.rod((-.02, -.42, -.36), (.03, -.27, -.2), .055, 'brass', 8)
    b.box((.08, .08, .05), (0, .16, -.22), 'glow')
    b.bolts([(x, y, -.26) for x in (-.13, .13) for y in (-.18, .18)], .025)
    cable(b, (-.12, .1, -.3), (-.02, .12, 0), -.05, .02)

def salto():
    P = 'salto'
    nodo(P, 123, 'bm', 'fijo', 0, cadera, (.98, -.15, 1.16))
    # plegadas hacia atrás; al saltar giran sobre la bisagra y cada tramo saca al siguiente
    a = nodo(P, 1, 'bm', 'ala', 82, con(paño, L=2.0, punta=True), (.98, -.15, 1.20), (0, -7, -80), .92)
    a = nodo(P, 23, 'bm', 'ala', 82, con(paño, L=1.55), (.98, -.15, 1.20), (0, -7, -80))
    c = nodo(P, 2, 'bm', 'ala', -168, con(paño, L=1.45, c0=.78, c1=.5, punta=True), (1.55, 0, .085), (0, 0, 168), 1, a)
    c = nodo(P, 3, 'bm', 'ala', -168, con(paño, L=1.45, c0=.78, c1=.68), (1.55, 0, .085), (0, 0, 168), 1, a)
    nodo(P, 3, 'bm', 'ala', 166, con(paño, L=1.1, c0=.66, c1=.36, punta=True), (1.45, 0, .085), (0, 0, -166), 1, c)

# ---------------------------------------------------------------- onda: muro de altavoces
def cono(b):
    """altavoz que mira atrás (-Y), radio 1; el origen, en su marco"""
    b.lathe([(.86, .02), (.92, .09), (.84, .10), (.76, .03)], 'rubber', 18, mat=M((0, 0, 0), ATRAS), closed=True)
    b.lathe([(.78, .05), (.30, -.28), (.24, -.28), (.70, -.02)], 'metal_painted', 18, mat=M((0, 0, 0), ATRAS), closed=True, angle=60)
    b.lathe([(.34, -.27), (.28, -.10), (.14, -.02), (0, 0)], 'brass', 12, mat=M((0, 0, 0), ATRAS))

def cajon(b, cols=2, filas=1, u=.52, rejas=True):
    """mueble de chatarra con huecos de altavoz: origen en el centro de la cara que suena, que mira a -Y"""
    W, H = cols * u + .06, filas * u + .06
    b.box((W, .30, H), (0, .19, 0), 'metal_plate', bevel=.03)
    for s in (1, -1):
        b.box((.05, .38, H + .05), (s * (W / 2 + .015), .16, 0), 'coral' if s > 0 else 'metal_painted')
        b.beam((-W / 2 - .03, -.02, s * H / 2), (W / 2 + .03, -.02, s * H / 2), .055, 'steel')
        b.bolts([(s * (W / 2 - .04), -.05, z * (H / 2 - .03)) for z in (1, -1)], .026, (0, -1, 0))
    for i in range(cols):
        for j in range(filas):
            x, z = (i - (cols - 1) / 2) * u, (j - (filas - 1) / 2) * u
            b.lathe([(u * .46, .03), (u * .49, .07), (u * .44, .075), (u * .42, .02)], 'steel', 18, mat=M((x, 0, z), ATRAS), closed=True)
            b.lathe([(u * .435, .055), (u * .425, .075), (u * .405, .06), (u * .415, .045)], 'glow', 18, mat=M((x, 0, z), ATRAS), closed=True)
            b.bolts([(x + cos(a) * u * .47, -.06, z + sin(a) * u * .47) for a in (.78, 2.36, 3.93, 5.5)], .018, (0, -1, 0))
            if rejas and (i + j) % 3 == 1:
                for k in (-.24, 0, .24):
                    b.rod((x - u * .42 * sqrt(1 - k * k * 4), -.10, z + k * u), (x + u * .42 * sqrt(1 - k * k * 4), -.10, z + k * u), .014, 'steel')
    b.greebles((-W / 2 + .05, .05, H / 2 + .03), (W - .1, 0, 0), (0, .25, 0), 4 * cols, .09)
    parche(b, (W * .28, .19, H / 2 + .03), (0, 0, 1), .22, .16, 'rust', 8)

def bocina(b):
    """bocina de feria: la boca mira a -Y"""
    b.lathe([(.05, -.55), (.06, -.3), (.10, -.12), (.20, 0), (.30, .06), (.31, .09), (.27, .08), (.17, .02), (.08, -.1), (.04, -.28)], 'sandstone', 16, mat=M((0, 0, 0), ATRAS), closed=True, angle=50)
    aro(b, (0, -.085, 0), .30, .018, 'steel', ATRAS, 16, 5)
    b.cyl(.11, .2, (0, .58, 0), 'metal_plate', ATRAS, 10)
    b.lathe([(0, -.24), (.07, -.24), (.07, -.2), (0, -.2)], 'glow', 8, mat=M((0, 0, 0), ATRAS))

def mastil(b):
    """palo de la bocina pequeña, del mueble a la boca"""
    b.beam((0, .2, 0), (.24, .3, .76), .08, 'sandstone')
    cable(b, (-.08, .12, .02), (.2, .24, .7), .06, .022)

def patas(b, w=.9):
    for s in (1, -1):
        b.beam((s * w * .6, .25, -.62), (s * w * .8, .24, -.2), .07, 'sandstone')
        b.beam((s * w * .5, .75, -.42), (s * w * .8, .28, .1), .05, 'steel')
        cable(b, (s * w * .3, .7, -.4), (s * w * .4, .33, .05), .06, .025)

def onda():
    P = 'onda'
    inc = 20                                    # se recuestan para mirar a la cámara
    def fila(tam, xs, c, u, rot=(0, 0, 0), k=100):
        """conos de una caja, en su cara"""
        m = M(c, rot)
        for i, (x, z) in enumerate(xs):
            nodo(P, tam, 'b', 'bombo', k + i % 2 * 40, cono, tuple(m @ Vector((x, 0, z))), rot, u * .46)
    # 1: dos conos medianos sobre la popa
    nodo(P, 1, 'b', 'fijo', 0, con(cajon, cols=2, u=.5), (0, -1.42, .98), (-inc, 0, 0))
    fila(1, [(-.25, 0), (.25, 0)], (0, -1.42, .98), .5, (-inc, 0, 0))
    nodo(P, 1, 'b', 'fijo', 0, con(patas, w=.55), (0, -1.42, .98))
    nodo(P, 1, 'bm', 'fijo', 0, bocina, (.74, -1.3, 1.98), (-inc, 0, 24), .95)
    nodo(P, 1, 'bm', 'fijo', 0, mastil, (.5, -1.3, 1.2))
    # 2: cuatro en fila y bocinas en las esquinas
    nodo(P, 23, 'b', 'fijo', 0, con(cajon, cols=4, u=.54), (0, -1.45, .98), (-inc, 0, 0))
    fila(23, [((i - 1.5) * .54, 0) for i in range(4)], (0, -1.45, .98), .54, (-inc, 0, 0))
    nodo(P, 23, 'b', 'fijo', 0, patas, (0, -1.45, .98))
    nodo(P, 2, 'bm', 'fijo', 0, bocina, (1.55, -1.45, 1.22), (-inc, 0, 32), 1.4)
    # 3: torres a los lados que abren el muro en abanico
    for s in (1, -1):
        c, r = (s * 1.62, -1.32, 1.18), (-12, 0, s * 26)
        nodo(P, 3, 'b', 'fijo', 0, con(cajon, cols=1, filas=2, u=.72), c, r)
        fila(3, [(0, -.36), (0, .36)], c, .72, r, 130)
        nodo(P, 3, 'b', 'fijo', 0, bocina, (s * 1.44, -1.2, 2.12), (-14, 0, s * 14), .92)
        nodo(P, 3, 'b', 'fijo', 0, bocina, (s * 1.98, -1.05, 2.02), (-14, 0, s * 38), .8)

# ---------------------------------------------------------------- enjambre: abanico de tubos
def pluma(b, n=2):
    """una varilla del abanico a lo largo de +Z con tubos de lado; bocas a +Y, culatas con luz a -Y"""
    L = .34 + n * .36
    b.beam((0, 0, 0), (0, 0, L), .07, 'steel', h=.10)
    b.beam((0, .13, .12), (0, .13, L), .035, 'rust', bevel=0)
    for i in range(n):
        z, r = .44 + i * .36, .125 + i * .012
        b.lathe([(r * .8, -.40), (r, -.38), (r, .42), (r * .82, .44), (r * .78, .3), (r * .78, -.3)], 'metal_painted' if i % 2 == 0 else 'coral', 8, mat=M((0, 0, z), ADEL), closed=True, angle=50)
        for y in (-.27, .28):
            aro(b, (0, y, z), r + .012, .02, 'metal_plate', ADEL, 8, 4)
        b.lathe([(0, .52), (.05, .42), (r * .74, .26), (r * .74, -.28), (0, -.30)], 'snow' if False else 'steel', 8, mat=M((0, 0, z), ADEL))
        b.lathe([(0, .53), (.052, .425), (0, .42)], 'glow', 8, mat=M((0, 0, z), ADEL))
        b.lathe([(r * .74, -.385), (r * .70, -.345), (r * .42, -.345), (r * .40, -.385)], 'glow', 8, mat=M((0, 0, z), ADEL), closed=True)
        b.lathe([(0, -.36), (r * .38, -.36), (r * .34, -.44), (0, -.46)], 'metal_plate', 6, mat=M((0, 0, z), ADEL))
    numero(b, str(n), (0, -.055, .2), (0, -1, 0), .12, 'coral', 0)

def hombro(b, r=.24):
    b.lathe([(r * 1.25, -.30), (r * 1.1, .0), (r, .1)], 'metal_plate', 12)
    b.lathe([(r, -.34), (r * 1.05, -.28), (r * 1.05, .28), (r, .34), (0, .34), (0, -.34)], 'sandstone', 14, mat=M((0, 0, .1), ADEL), closed=True, angle=40)
    b.lathe([(r * .6, .345), (r * .62, .37), (r * .4, .37), (r * .4, .345)], 'glow', 12, mat=M((0, 0, .1), ATRAS), closed=True)
    b.bolts([(cos(a) * r * .82, -.345, .1 + sin(a) * r * .82) for a in (0, 1.05, 2.1, 3.15, 4.2, 5.25)], .022, (0, -1, 0))
    cable(b, (-r * .8, -.2, -.2), (-r * .5, -.3, .1), -.06, .025)
    cable(b, (-r * .8, .2, -.2), (-r * .5, .1, .2), -.06, .025, 'coral')

def enjambre():
    P = 'enjambre'
    for tam, n, tubos, a0, a1, esc, c in ((1, 3, 1, 14, 72, 1.0, (.95, .55, .88)), (2, 5, 2, 8, 80, 1.0, (.98, .55, .92)), (3, 7, 3, 4, 86, 1.05, (1.0, .55, .96))):
        nodo(P, tam, 'bm', 'fijo', 0, con(hombro, r=.18 + tam * .03), c)
        for i in range(n):
            a = lerp(a0, a1, i / (n - 1))           # sobre la horizontal
            nodo(P, tam, 'bm', 'pavo', -(a - a0) if i else 0, con(pluma, n=tubos), (c[0], c[1] + (.08 if i % 2 else -.05), c[2] + .1), (0, 90 - a0, 0), esc)
