"""fusiones.glb: las tres piezas dobles de La Huida (Juicio, Tormenta y Cometa). sh tools/blender/run.sh fusiones.py ; después, node tools/empaqueta.mjs
Mismos nombres de nodo que pz_mejoras.py. La boca del raíl, las puntas de los cuernos y las toberas van donde dicen BOCA, CUERNO y GONDOLA en src/run/armasFusion.ts."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pz_base import *
from pz_a import chispa
reset()

def torno(b, perfil, slot, c=(0, 0, 0), rot=ADEL, segs=12, **kw):
    b.lathe(perfil, slot, segs, mat=M(c, rot), **kw)

# ---------------------------------------------------------------- Juicio: un raíl largo a estribor
def carriles(b, L=4.5):
    """dos vigas a lo largo de +Y desde el origen, con la rendija de luz en medio"""
    for s in (1, -1):
        b.beam((s * .20, -.1, 0), (s * .20, L, 0), .15, 'metal_painted' if s > 0 else 'metal_plate', h=.26, bevel=.02)
        b.beam((s * .20, .1, .16), (s * .20, L - .5, .16), .24, 'steel', h=.05, bevel=0)
        b.beam((s * .20, .1, -.16), (s * .20, L - .5, -.16), .24, 'rust', h=.05, bevel=0)
        b.beam((s * .10, 0, 0), (s * .10, L + .05, 0), .035, 'snow', h=.10, bevel=0)
        # punta de cada carril, afilada hacia fuera
        b.add([(s * .10, L, -.14), (s * .30, L, -.14), (s * .30, L, .14), (s * .10, L, .14), (s * .30, L + .42, .0), (s * .24, L + .42, .0)], [(0, 1, 2, 3), (0, 1, 4, 5), (1, 2, 4), (2, 3, 5, 4), (3, 0, 5)], 'coral')
    for y in (.5, 1.3, 2.1, 2.9, 3.7):
        b.box((.56, .10, .07), (0, y, -.2), 'metal_plate', bevel=0)
    parche(b, (.285, 1.7, 0), (1, 0, 0), .5, .2, 'rust', 4)
    franjas(b, (.2, 3.2, .20), (.2, 3.95, .20), .13, 6, .02)
    cable(b, (-.3, -.1, .1), (-.32, 1.9, .05), .16, .035)
    cable(b, (.32, -.1, -.05), (.34, 2.7, -.1), .14, .028, 'coral')

def anillo(b, R=.42):
    """bobina abierta por abajo, con mordazas; la cara de atrás es la que se enciende"""
    A = [radians(a) for a in range(-50, 231, 40)]
    def gajos(r0, r1, y0, y1, slot):
        b.loft([[Vector((cos(a) * r0, y0, sin(a) * r0)), Vector((cos(a) * r1, y0, sin(a) * r1)), Vector((cos(a) * r1, y1, sin(a) * r1)), Vector((cos(a) * r0, y1, sin(a) * r0))] for a in A], slot)
    gajos(R * .82, R, -.07, .08, 'brass')
    gajos(R * .86, R * 1.05, -.11, -.07, 'glow')
    for a in (-50, 90, 230):
        q = radians(a)
        b.beam((cos(q) * R * .74, 0, sin(q) * R * .74), (cos(q) * R * 1.12, 0, sin(q) * R * 1.12), .13, 'steel', h=.20, bevel=0)
    for s in (1, -1):
        b.beam((s * .24, 0, .05), (s * R * .85, 0, .08), .07, 'metal_plate', bevel=0)

def recamara(b):
    """culata: bloque, tres condensadores, aletas de refrigeración y dos escapes de vapor; mira a -Y"""
    b.box((.62, 1.0, .52), (0, 0, 0), 'metal_painted', bevel=0)
    b.box((.70, .16, .60), (0, .42, 0), 'steel', bevel=0)
    b.box((.70, .12, .60), (0, -.40, 0), 'metal_plate', bevel=0)
    for i in range(3):
        x = (i - 1) * .22
        torno(b, [(0, -.42), (.10, -.40), (.10, .30), (0, .30)], 'coral' if i == 1 else 'brass', (x, -.1, .34), segs=7)
        torno(b, [(0, -.45), (.06, -.43), (0, -.40)], 'glow', (x, -.1, .34), segs=6)
    # discos de refrigeración que menguan hacia atrás, y el ojo de la culata hundido en un collar
    for i in range(3):
        R = .43 - i * .045
        torno(b, [(.2, -.60 - i * .12), (R, -.585 - i * .12), (R, -.545 - i * .12), (.2, -.53 - i * .12)], 'metal_painted' if i % 2 else 'steel', (0, 0, -.02), segs=10)
    torno(b, [(.19, -.5), (.19, -1.0), (.27, -1.02), (.24, -1.12), (.13, -1.03)], 'rust', (0, 0, -.02), segs=8)
    torno(b, [(0, -1.05), (.135, -1.03), (0, -1.0)], 'glow', (0, 0, -.02), segs=9)
    for i in range(3):
        q = radians(90 + i * 120)
        b.beam((cos(q) * .40, -.5, sin(q) * .40 - .02), (cos(q) * .25, -1.06, sin(q) * .25 - .02), .06, 'sandstone', bevel=0)
    for s in (1, -1):
        b.tube([(s * .30, .2, -.05), (s * .52, .1, .0), (s * .60, -.15, .1), (s * .66, -.42, .22)], [.085, .085, .09, .115], 'rust', 6)
        torno(b, [(.115, -.02), (.14, -.02), (.14, .04), (.115, .04)], 'steel', (s * .66, -.42, .22), segs=8, closed=True)
    numero(b, '7', (.316, .02, 0), (1, 0, 0), .32, 'coral', 90)
    parche(b, (-.31, .05, .02), (-1, 0, 0), .36, .3, 'rust', 10)
    cordon(b, [(.32, .33, -.22), (.32, .33, .24), (-.32, .33, .24)])

def cuna_rail(b):
    """dos sillas soldadas a la espina y el contrapeso de babor: batería y mangueras"""
    for y in (-.75, .75):
        b.beam((-.42, y, -.32), (.05, y, -.1), .15, 'sandstone', h=.2)
        b.beam((.35, y, -.42), (.1, y, -.12), .10, 'steel')
        b.box((.5, .22, .10), (0, y, -.18), 'metal_plate', bevel=0)
        b.bolts([(x, y + .0, -.13) for x in (-.18, .18)], .035)
    b.box((.46, .8, .3), (-1.42, -.35, -.22), 'sandstone', bevel=0)
    for i in range(3):
        b.cyl(.085, .16, (-1.42, -.6 + i * .25, .0), 'metal_plate', segs=8)
        b.cyl(.06, .03, (-1.42, -.6 + i * .25, .09), 'glow', segs=8)
    for i in range(3):
        b.tube([(-1.24, -.6 + i * .25, .0), (-.95, -.6 + i * .22, .16 + i * .03), (-.55, -.75 + i * .2, .10), (-.2, -.8 + i * .2, .05)], .034, ('rubber', 'coral', 'rubber')[i], 6)

def juicio():
    P = 'juicio'
    c = (.72, -1.75, 1.10)
    nodo(P, 1, 'b', 'fijo', 0, cuna_rail, (.72, -1.0, 1.10))
    r = nodo(P, 1, 'b', 'retro', 300, con(carriles, L=3.95), (.72, -1.25, 1.12))
    nodo(P, 1, 'b', 'retro', 120, recamara, c)
    for i in range(6):
        nodo(P, 1, 'b', 'anillo', i, con(anillo, R=round(.36 + .022 * i, 3)), (0, .42 + i * .60, 0), padre=r)

# ---------------------------------------------------------------- Tormenta: cuernos y rejilla
def cuerno(b, H=1.03, X=1.2, g=1.0, n=5, bote=True):
    """cuerno que crece hacia +X y arriba, con la bobina trepando; la bola queda en (X, 0, H + .1)"""
    p = [Vector(q) for q in ((0, 0, 0), (X * .45, 0, H * .06), (X * .82, 0, H * .32), (X * 1.02, 0, H * .68), (X, 0, H))]
    b.tube(p, [.16 * g, .15 * g, .115 * g, .08 * g, .05 * g], 'metal_painted', 6)
    for i in range(n):
        u = .16 + i / (n - 1) * .74
        k = min(3, int(u * 4)); f = u * 4 - k
        c, d = p[k].lerp(p[k + 1], f), (p[k + 1] - p[k]).normalized()
        R = lerp(.27, .12, i / (n - 1)) * g
        b.lathe([(R + .05 * cos(j * pi * 2 / 3), .05 * sin(j * pi * 2 / 3)) for j in range(3)], 'glow' if i % 3 == 1 else 'brass', 7, mat=Matrix.Translation(c) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(), closed=True)
    b.lathe([(0, -.19), (.17, -.08), (.17, .08), (0, .19)], 'brass', 8, mat=M((X, 0, H + .1)))
    b.lathe([(.175, -.03), (.205, 0), (.175, .03)], 'glow', 8, mat=M((X, 0, H + .1)), closed=True)
    b.box((.40, .46, .18), (0, 0, -.02), 'sandstone', bevel=0)
    if not bote:
        return
    b.cyl(.13, .36, (-.02, -.30, .14), 'coral', segs=6, bevel=0)
    b.cyl(.10, .05, (-.02, -.30, .34), 'glow', segs=6, bevel=0)
    cable(b, (-.02, -.3, .33), (X * .55, -.06, H * .16), -.1, .03, n=4)

def bafle(b):
    """altavoz barato que mira atrás (-Y), radio 1"""
    torno(b, [(.86, .02), (.94, .10), (.76, .03)], 'rubber', rot=ATRAS, segs=10, closed=True)
    torno(b, [(.26, -.28), (.80, .05)], 'metal_painted', rot=ATRAS, segs=10)
    torno(b, [(.32, -.27), (.16, -.02), (0, .02)], 'glow', rot=ATRAS, segs=6)

def rejilla(b, W=2.5, H=.58):
    """mueble bajo a popa, con su malla y las barras de cobre donde caen los rayos; mira a -Y"""
    b.box((W, .34, H), (0, .21, 0), 'metal_plate', bevel=0)
    for s in (1, -1):
        b.box((.09, .46, H + .12), (s * (W / 2 + .03), .16, 0), 'coral' if s > 0 else 'sandstone', bevel=0)
        b.beam((-W / 2, -.03, s * H / 2), (W / 2, -.03, s * H / 2), .075, 'steel', bevel=0)
        torno(b, [(0, -.2), (.08, -.14), (.10, 0), (.08, .14), (0, .2)], 'steel', (s * (W / 2 + .03), .16, H / 2 + .22), (0, 0, 0), 6)
        b.cyl(.05, .16, (s * (W / 2 + .03), .16, H / 2 + .09), 'brass', segs=6)
    for i in range(7):
        x = (i - 3) * W / 7.2
        b.beam((x, -.10, -H / 2), (x, -.10, H / 2), .026, 'steel', bevel=0)
    for z in (-.13, .13):
        b.beam((-W / 2, -.12, z), (W / 2, -.12, z), .026, 'steel', bevel=0)
    b.beam((-W / 2 + .1, .22, H / 2 + .07), (W / 2 - .1, .22, H / 2 + .07), .07, 'brass', bevel=0)
    b.beam((-W / 2 + .1, .02, H / 2 + .055), (W / 2 - .1, .02, H / 2 + .055), .03, 'glow', bevel=0)
    parche(b, (.55, .2, H / 2 + .0), (0, 0, 1), .34, .2, 'rust', 9)
    for s in (1, -1):
        b.beam((s * .5, .9, -.32), (s * .7, .36, .02), .08, 'sandstone', bevel=0)
        cable(b, (s * .3, .95, -.25), (s * .35, .38, .1), .08, .03)

def chispazo(b, s=0):
    """descarga de (0,0,0) a (1,0,0), con una rama"""
    r = random.Random(70 + s)
    p = [Vector((i / 6, 0 if i in (0, 6) else r.uniform(-.12, .12), 0 if i in (0, 6) else r.uniform(-.12, .12))) for i in range(7)]
    b.tube(p, [.018 + .012 * (i % 2) for i in range(7)], 'snow', 4)
    q = p[2 + s]
    b.tube([q, q + Vector((.1, r.uniform(-.2, .2), r.uniform(-.2, .2)))], [.014, .004], 'glow', 4)

def descarga(P, a, c):
    a, c = Vector(a), Vector(c)
    d = c - a
    for s in range(3):
        nodo(P, 1, 'bm', 'rayo', s, con(chispazo, s=s), a, [x * 180 / pi for x in d.to_track_quat('X', 'Z').to_euler()], d.length)

def tormenta():
    P = 'tormenta'
    # el grande acaba en CUERNO; el segundo, más bajo y adelantado, cierra la corona por fuera
    nodo(P, 1, 'bm', 'fijo', 0, cuerno, (1.5, -.4, .62))
    nodo(P, 1, 'bm', 'fijo', 0, con(cuerno, H=.42, X=1.9, g=.82, n=5, bote=False), (1.45, .35, .60), (0, 0, 6))
    descarga(P, (2.7, -.4, 1.75), (3.34, .55, 1.12))
    c, i = (0, -1.62, .86), -16
    nodo(P, 1, 'b', 'fijo', 0, rejilla, c, (i, 0, 0))
    m = M(c, (i, 0, 0))
    for k in range(4):
        nodo(P, 1, 'b', 'bombo', 100 + k % 2 * 40, bafle, tuple(m @ Vector(((k - 1.5) * .60, .0, 0))), (i, 0, 0), .27)

# ---------------------------------------------------------------- Cometa: cuña y góndolas
def media_cuna(b, L=2.7):
    """media proa acorazada, cerrada: bisagra en el origen, filo a lo largo de +Y que se cierra hacia -X. Tres planchas escalonadas con la luz entre ellas"""
    def corte(y, e=0.0):
        u = max(0, y / L)
        x = lerp(.12, -.86, u ** 1.25) + e
        h0, h1 = lerp(-.38, -.10, u), lerp(.52, .06, u)
        return x, h0, h1
    for k, (y0, y1, s, e) in enumerate(((-.15, .95, 'metal_painted', .10), (.85, 1.85, 'coral', .05), (1.75, L, 'steel', .0))):
        R = []
        for i in range(3):
            y = lerp(y0, y1, i / 2)
            x, h0, h1 = corte(y, e)
            R.append([Vector((x - .10, y, h0)), Vector((x + .05, y, h0 + .06)), Vector((x + .07, y, lerp(h0, h1, .55))), Vector((x - .16, y, h1)), Vector((x - .24, y, h1 - .03)), Vector((x - .05, y, lerp(h0, h1, .5)))])
        b.loft(R, s, angle=30)
        if k:
            x, h0, h1 = corte(y0 + .02, e)
            b.beam((x + .08, y0 - .01, h0 + .06), (x + .08, y0 - .01, lerp(h0, h1, .56)), .05, 'glow', bevel=0)
            b.beam((x + .08, y0 - .01, lerp(h0, h1, .56)), (x - .16, y0 - .01, h1 + .02), .05, 'glow', bevel=0)
        b.bolts([(corte(y, e)[0] + .065, y, z) for y in (y0 + .16, y1 - .16) for z in (-.08, .06)], .03, (1, .3, 0))
    # filo blanco y dientes de abajo
    b.tube([(corte(y)[0] + .07, y, lerp(corte(y)[1], corte(y)[2], .55)) for y in (1.8, 2.2, 2.5, L + .05)], [.02, .03, .03, .012], 'snow', 4)
    for i in range(4):
        y = .35 + i * .52
        x, h0, _ = corte(y, .05)
        b.add([(x - .1, y - .13, h0 + .05), (x + .06, y - .13, h0 + .07), (x + .06, y + .13, h0 + .07), (x - .1, y + .13, h0 + .05), (x - .04, y + .3, h0 - .12)], [(0, 1, 2, 3), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'steel')
    b.cyl(.13, .85, (0, 0, .05), 'metal_plate', segs=8, bevel=0)
    b.cyl(.08, .95, (0, 0, .05), 'brass', segs=6, bevel=0)
    b.rod((-.12, -.5, .1), (-.02, .7, .1), .045, 'steel')
    b.rod((-.14, -.75, .1), (-.09, -.1, .1), .075, 'sandstone')
    parche(b, (.27, .45, -.02), (1, .3, .05), .42, .3, 'rust', 8)
    numero(b, '1', (.235, .75, .02), (1, .28, 0), .3, 'rubber', 90)
    cordon(b, [(.2, .93, -.24), (.2, .93, .08), (.0, .93, .32)])

def helice(b):
    torno(b, [(0, .18), (.09, .05), (.11, -.05), (0, -.06)], 'metal_painted', segs=6)
    for i in range(7):
        q = i * 2 * pi / 7
        n, t = Vector((cos(q), 0, sin(q))), Vector((-sin(q), 0, cos(q)))
        v = [n * .08 + t * .03, n * .08 - t * .03, n * .35 - t * .09, n * .35 + t * .06 + Vector((0, .07, 0))]
        b.add(v + [p - Vector((0, .014, 0)) for p in v], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'steel')

def motor(b):
    """góndola larga pegada al casco: boca a +Y, chorro a -Y; radio .46, largo 2.9; la tobera acaba en y = -1.45"""
    torno(b, [(.34, 1.24), (.42, 1.42), (.49, 1.2), (.45, .78), (.36, .8)], 'coral', segs=12, closed=True, angle=50)
    torno(b, [(.30, .8), (.30, -.7)], 'metal_plate', segs=10)
    for i in range(5):
        a0, a1 = radians(i * 72 + 5), radians(i * 72 + 67)
        an = [lerp(a0, a1, j / 2) for j in range(3)]
        y1 = -.35 if i == 3 else -.72
        b.loft([[Vector((cos(a) * r, y, sin(a) * r)) for a in an] + [Vector((cos(a) * (r - .035), y, sin(a) * (r - .035))) for a in reversed(an)] for y, r in ((.78, .455), (.1, .48), (y1, .42))], ('metal_painted', 'sandstone')[i == 2], angle=30)
    aro(b, (0, .3, 0), .49, .035, 'steel', ADEL, 12, 3)
    aro(b, (0, -.52, 0), .44, .035, 'glow', ADEL, 12, 3)
    torno(b, [(.40, -.64), (.46, -.88), (.37, -1.45), (.32, -1.45), (.38, -.9)], 'steel', segs=12, closed=True)
    torno(b, [(0, -1.0), (.33, -1.02), (.36, -.95), (0, -.92)], 'glow2', segs=10)
    for i in range(6):
        q = i * pi / 3
        b.beam((cos(q) * .46, -.7, sin(q) * .46), (cos(q) * .395, -1.38, sin(q) * .395), .07, 'rust' if i % 3 == 0 else 'metal_plate', bevel=0)
    # deriva y brazos al casco (hacia -X)
    b.add([(.02, .3, .44), (.02, -.95, .42), (.26, -1.45, 1.0), (.24, -.95, 1.04), (-.03, .3, .44), (-.03, -.95, .42), (.22, -1.45, 1.0), (.20, -.95, 1.04)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'metal_painted')
    b.beam((.24, -1.47, 1.0), (.0, -.97, .42), .045, 'snow', bevel=0)
    for y in (.5, -.45):
        b.beam((-.3, y, 0), (-1.0, y + .1, .05), .20, 'sandstone', h=.14, bevel=0)
        b.beam((-.3, y, .24), (-.95, y + .05, .2), .07, 'steel', bevel=0)
    b.box((.62, .7, .07), (-.62, .05, .11), 'metal_plate', bevel=0)
    franjas(b, (-.62, -.28, .155), (-.62, .38, .155), .3, 5, .02)
    cable(b, (-.25, .2, .38), (-.95, .3, .22), .05, .035, n=4)
    parche(b, (.42, .1, .23), (.88, 0, .48), .34, .3, 'rust', 12)

def cometa():
    P = 'cometa'
    # abierta en reposo, 24 grados a cada lado; al meter turbo se cierra en punta
    nodo(P, 1, 'bm', 'cuna', 24, media_cuna, (.92, 1.35, .52), (0, 0, -24))
    nodo(P, 1, 'bm', 'fijo', 0, motor, (1.75, -1.25, .62))
    nodo(P, 1, 'bm', 'giro', 130, helice, (1.75, -.15, .62), (0, 0, 0), 1.0)
    nodo(P, 1, 'bm', 'fuego', 190, chispa, (1.75, -2.55, .62), (0, 0, 0), 1.0)

for f in (juicio, tormenta, cometa):
    antes = len(NODOS)
    f()
    print('PIECE', f.__name__, 'puestos', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) * (2 if o.name.split('__')[2].endswith('m') else 1) for o in NODOS[antes:]), flush=True)
path = os.path.join(MODELS, 'fusiones.glb')
problemas = []
export_glb(path, NODOS)
check_glb(path, problemas)
print('SHIP mallas', len(MALLAS), 'nodos', len(NODOS), os.path.getsize(path) >> 10, 'KB', 'PROBLEMS' if problemas else 'CHECKS ok', problemas, flush=True)
