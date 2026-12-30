"""Mundo 2, Astillero helado: se corre por el casco de un barco a medio construir (módulos de `src/render/arquitectura.ts`).
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def doble_t(ala, alto, g=.12, alma=None):
    """sección en doble T centrada: (y, a lo hondo)"""
    a, h, m = ala / 2, alto / 2, (alma or g) / 2
    return [(-a, -h), (a, -h), (a, -h + g), (m, -h + g), (m, h - g), (a, h - g), (a, h), (-a, h), (-a, h - g), (-m, h - g), (-m, -h + g), (-a, -h + g)]

def viga(b, pts, ala, altos, slot='metal_plate', g=.14, tint=.5, alma=None):
    """viga en doble T doblada en el plano x-z; `altos`, canto en cada punto"""
    P = [Vector(p) for p in pts]; n = len(P); fil = []
    for i in range(n):
        t = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); s = Vector((-t.z, 0, t.x)); a = altos[i] if isinstance(altos, (list, tuple)) else altos
        fil.append([P[i] + Vector((0, u, 0)) + s * w for u, w in doble_t(ala, a, min(g, a * .3), alma)])
    b.loft(fil, slot, angle=30, tint=tint)

def carambano(b, p, l, r):
    p = Vector(p)
    b.tube([p + Vector((0, 0, .06)), p + Vector((.02, 0, -l * .45)), p + Vector((0, .02, -l))], [r, r * .55, .012], 'ice', sides=5, angle=70, tint=.7)

def fila_hielo(b, rng, x, y0, y1, z, n, l):
    for i in range(n):
        k = rng.random()
        carambano(b, (x + rng.uniform(-.05, .05), lerp(y0, y1, (i + rng.uniform(.15, .85)) / n), z), l * (.3 + .7 * k * k), .05 + .06 * k)

def nieve(b, y0, y1, x0, x1, z, h, fase):
    """cordón de nieve pegado a la viga: gordo por el centro y comido por las puntas"""
    n = max(4, int((y1 - y0) * 1.2)); fil = []
    for i in range(n + 1):
        t = i / n; y = lerp(y0, y1, t); k = sin(pi * t) ** .45 if 0 < t < 1 else .04; m = .5 + .5 * sin(y * 1.9 + fase) * sin(y * .8 + 1)
        a = lerp(x1, x0, k * (.65 + .35 * m)); H = h * k * (.55 + .45 * m)
        fil.append([Vector(p) for p in ((a, y, z - .02), (lerp(a, x1, .22), y, z + H * .75), (lerp(a, x1, .6), y, z + H), (x1, y, z + H * .55), (x1 + .10 * k, y, z - .05), (x1, y, z - .10 * k - .03))])
    b.loft(fil, 'snow', angle=60, tint=.8)

def cable(b, p, q, cae, r=.045, slot='rubber', n=6):
    p, q = Vector(p), Vector(q)
    b.tube([p.lerp(q, i / n) - Vector((0, 0, cae * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], [r] * (n + 1), slot, sides=5, angle=70, tint=.4)

def luz(b, y0, y1, x=.13, z=.215):
    b.add([(x - .09, y0, z - .05), (x + .09, y0, z + .02), (x + .09, y1, z + .02), (x - .09, y1, z - .05), (x - .09, y0, z - .14), (x + .09, y0, z - .14), (x + .09, y1, z - .14), (x - .09, y1, z - .14)],
          [(0, 1, 2, 3), (0, 3, 7, 4), (1, 5, 6, 2), (0, 4, 5, 1), (3, 2, 6, 7)], 'glow2', angle=20, tint=.7)

# --- borde -------------------------------------------------------------------------------------
def labio(b, rota):
    rng = random.Random(21 if rota else 8)
    corte = [(0, 4.3), (7.4, L)] if rota else [(0, L)]
    # trancanil: chapa que recoge el canto de la cubierta; va entera siempre
    b.loft([[Vector(p) for p in ((-.02, y, -.08), (.03, y, .10), (.26, y, .13), (.30, y, -.80), (-.02, y, -.86))] for y in (0, 3, 6, 9, L)], 'metal_plate', angle=25, tint=.45)
    for y0, y1 in corte:
        b.loft([[Vector((x + .62, y, z)) for x, z in ((-.40, .16), (-.36, .25), (.40, .25), (.44, .16), (.06, .12), (.06, -.78), (.40, -.84), (.40, -.96), (-.36, -.96), (-.36, -.84), (-.06, -.78), (-.06, .12))] for y in (y0, (y0 + y1) / 2, y1)], 'rust' if rota else 'metal_painted', angle=25, tint=.55)
        n = max(1, round((y1 - y0) / 2))
        for i in range(n):                                      # cartelas entre alas y cubrejuntas atornillado
            y = y0 + (i + .5) * (y1 - y0) / n
            b.box((.34, .09, .86), (.84, y, -.35), 'metal_plate', bevel=0, tint=.35)
            if i % 2 == 0:
                b.box((.62, .55, .07), (.66, y, .275), 'steel', bevel=.02, tint=.6)
                b.bolts([(x, y + d, .31) for x in (.46, .86) for d in (-.17, .17)], .055)
        fila_hielo(b, rng, 1.04, y0 + .2, y1 - .2, .14, int((y1 - y0) * .8), .95)
        fila_hielo(b, rng, .98, y0 + .2, y1 - .2, -.95, int((y1 - y0) * .45), 1.2)
    if rota:
        # el ala, arrancada y doblada hacia fuera
        for s, y in ((1, 4.3), (-1, 7.4)):
            fil = []
            for i in range(5):
                t = i / 4; o = .75 * t * t; w = .40 * (1 - .55 * t)
                fil.append([Vector((.62 + o + u * w, y + s * 1.15 * t, .20 - .75 * t * t + v)) for u, v in ((-1, -.05), (-1, .05), (1, .05 - .15 * t), (1, -.05 - .15 * t))])
            b.loft(fil, 'rust', angle=25, tint=.3)
        cable(b, (.6, 4.2, -.3), (.62, 7.5, -.35), 1.1)
        cable(b, (.75, 4.2, -.5), (.7, 7.5, -.6), .55, .03)
        nieve(b, .4, 3.6, .30, 1.0, .25, .13, 1)
        nieve(b, 8.3, 11.6, .36, 1.0, .25, .13, 4)
        for y0, y1 in ((.15, 3.85), (4.15, 7.85), (8.15, 11.85)):
            luz(b, y0, y1)
    else:
        nieve(b, .3, 5.2, .34, 1.02, .25, .14, 0)
        nieve(b, 6.7, 11.5, .42, 1.02, .25, .13, 2)
        for y0, y1 in ((.15, 3.85), (4.15, 7.85), (8.15, 11.85)):
            luz(b, y0, y1)

def labio_a(b): labio(b, False)
def labio_b(b): labio(b, True)

# --- cuadernas ---------------------------------------------------------------------------------
def costilla(b, grande):
    rng = random.Random(5)
    if grande:
        pts = [(0, 0, -4.1), (2.2, 0, -3.95), (4.4, 0, -3.35), (6.4, 0, -2.35), (8.0, 0, -1.35), (9.6, 0, -.72), (11.0, 0, -.25), (12.0, 0, .12)]
        viga(b, pts, .95, [1.15, 1.1, 1.0, .9, .8, .66, .5, .34], 'metal_painted', tint=.6)
        for x, z, h in ((3.2, -3.72, .84), (5.4, -2.9, .74), (7.2, -1.85, .62)):
            for s in (-1, 1):
                b.box((.10, .40, h), (x, s * .25, z), 'metal_plate', rot=(0, -35, 0), bevel=0, tint=.4)
        b.beam((5.2, 0, -2.6), (5.6, 0, -.6), .34, 'metal_plate', tint=.4)      # puntal a la cubierta
        b.beam((2.0, 0, -3.5), (3.2, 0, -.6), .34, 'metal_plate', tint=.4)
        b.box((.8, 1.2, .16), (11.35, 0, .16), 'steel', rot=(0, -20, 0), bevel=.03, tint=.6)
        b.box((.62, .95, .16), (11.75, 0, .27), 'glow', rot=(0, -20, 0), bevel=0, tint=.8)
        fil = []
        for i in range(6):                                      # nieve sobre el ala de arriba, solo en lo que asoma
            t = i / 5; x = lerp(9.2, 11.1, t); z = lerp(-.52, .10, t); k = max(.06, sin(pi * t) ** .5)
            fil.append([Vector((x, u * .46, z + v * k)) for u, v in ((-1, -.02), (-.6, .20), (.1, .27), (.7, .17), (1, -.02))])
        b.loft(fil, 'snow', angle=60, tint=.8)
        for i in range(8):
            x = rng.uniform(8.2, 11.6); carambano(b, (x, rng.choice((-.42, .42)), interp([(8, -1.7), (9.6, -1.05), (11, -.5), (12, -.05)], x)), rng.uniform(.4, 1.5), rng.uniform(.05, .1))
    else:
        viga(b, [(0, 0, -3.6), (2.6, 0, -3.25), (5.2, 0, -2.3), (7.2, 0, -1.35), (8.8, 0, -.78), (9.6, 0, -.62)], .6, [.7, .7, .62, .55, .45, .3], 'metal_painted', tint=.35)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

# --- extremos ----------------------------------------------------------------------------------
def rotura(b):
    """la plancha, desgarrada y doblada hacia abajo; por debajo asoman los refuerzos partidos, cables y hielo"""
    rng = random.Random(12); x = -4.0
    b.box((8, .5, .55), (0, -.27, -.42), 'rust', bevel=0, tint=.4)
    while x < 3.95:
        w = min(rng.uniform(.8, 1.9), 4 - x); l = rng.uniform(.5, 1.9); q = rng.uniform(.55, 1.1); k = rng.uniform(.1, .9); fil = []
        for i in range(5):
            t = i / 4; y = -.3 + l * t; z = -.13 - q * l * t * t; g = .055; e = w * .5 * t ** 3 * .7
            a, c = x + .02 + e * k, x + w - .02 - e * (1 - k)
            fil.append([Vector((a, y, z)), Vector((c, y + .25 * t * (k - .5), z - .12 * t)), Vector((c, y + .25 * t * (k - .5), z - .12 * t - g)), Vector((a, y, z - g))])
        b.loft(fil, 'metal_plate' if rng.random() < .55 else 'rust', angle=28, tint=rng.uniform(.3, .8)); x += w
    for i in range(5):
        x = -3.3 + i * 1.65; l = rng.uniform(.5, 1.5)
        b.loft([[Vector((x + u, -.2 + l * t, -.72 + v - .35 * l * t * t)) for u, v in ((-.16, -.22), (.16, -.22), (.16, -.14), (.04, -.14), (.04, .16), (-.04, .16), (-.04, -.14), (-.16, -.14))] for t in (0, .5, 1)], 'rust', angle=30, tint=.3)
    for x, dx, l in ((-2.6, .3, 2.6), (.4, -.4, 3.4), (.7, .2, 1.8), (2.9, .3, 2.7)):
        b.tube([(x, -.2, -.6), (x + dx * .2, .7, -.75), (x + dx * .6, 1.0, -.75 - l * .4), (x + dx, .95, -.75 - l)], [.055] * 4, 'rubber', sides=5, angle=70, tint=.4)
        b.box((.12, .12, .2), (x + dx, .95, -.8 - l), 'glow', bevel=0, tint=.9)
    for i in range(16):
        carambano(b, (rng.uniform(-3.9, 3.9), rng.uniform(.0, .5), -.55), rng.uniform(.4, 1.9), rng.uniform(.05, .11))

def boca(b):
    """canto de proa de cara a quien viene (-y): regala con luz de lado a lado, obra viva clara y obra muerta de óxido, con la roda en medio"""
    b.box((8, .5, .30), (0, .10, -.17), 'steel', bevel=.04, tint=.8)
    b.box((8, .12, .24), (0, -.20, -.18), 'glow2', bevel=0, tint=1)
    b.box((8, .30, .14), (0, -.12, -.38), 'metal_plate', bevel=0, tint=.3)
    n = 8; fil = []
    for i in range(n + 1):
        x = -4 + 8 * i / n; k = abs(x) / 4; f = []
        for z, a, r in ((-.42, .55, .0), (-1.0, .62, .10), (-1.02, .55, .10), (-1.9, .5, .55), (-2.8, .25, 1.25), (-3.5, .0, 2.1)):
            f.append(Vector((x, -.05 - a * (1 - k) + r, z)))
        fil.append(f + [Vector((x, 2.3, -3.5)), Vector((x, 1.2, -.42))])
    b.loft(fil, 'metal_painted', angle=24, tint=.8, slot_fn=lambda c, nn: 'metal_painted' if c.z > -1.01 else 'rust')
    b.loft([[Vector((u, y + v, z)) for u, v in ((-.17, .1), (-.17, -.20), (.17, -.20), (.17, .1))] for y, z in ((-.55, -.36), (-.62, -1.0), (-.10, -1.9), (.85, -2.8), (1.9, -3.7))], 'steel', angle=30, tint=.6)
    for x in (-3.6, -2.4, 2.4, 3.6):                          # calas pintadas, como en una proa de verdad
        for i in range(3):
            b.box((.34, .05, .10), (x, -.05 - .58 * (1 - abs(x) / 4) - .03 + .10 * (.62 - .42 + i * .22) / .6, -.56 - i * .18), 'metal_plate', bevel=0, tint=.1)
    rng = random.Random(3)
    for i in range(14):
        x = rng.uniform(-3.9, 3.9); carambano(b, (x, -.2, -.42), rng.uniform(.25, 1.0), rng.uniform(.04, .09))
    for x in (-4, 4):
        b.box((.30, .5, 2.4), (x * .96, .25, -1.6), 'metal_plate', bevel=0, tint=.4)

# --- obstáculo ---------------------------------------------------------------------------------
def muro(b):
    """mamparo de 6 × 5 × 4,5 con compuerta estanca; la franja de aviso va en arco sobre el cerco"""
    b.box((5.96, 4.4, 4.4), (0, 2.75, 2.2), 'metal_plate', bevel=.06, max_edge=2.6, tint=.4)
    for x in (-2.78, 2.78):                                    # montantes en doble T
        b.box((.44, .5, 4.5), (x, .28, 2.25), 'rust', bevel=.03, tint=.5)
        b.box((.16, .3, 4.5), (x, -.02, 2.25), 'rust', bevel=0, tint=.35)
    b.box((6, .5, .30), (0, .3, 4.34), 'rust', bevel=.03, tint=.5)
    # cerco en arco: aquí se apoya la franja
    R, ex, N = 4.2, .72, 16
    P = lambda a, r, y: Vector((sin(a) * r * ex, y, .1 + max(0, cos(a)) * r))
    fil = []
    for i in range(N + 1):
        a = radians(-90 + 180 * i / N); fil.append([P(a, R + .06, .6), P(a, R + .06, -.27), P(a, R - 1.42, -.27), P(a, R - 1.50, .15), P(a, R - 1.50, .6)])
    b.loft(fil, 'metal_painted', angle=35, tint=.6)
    # hoja: abombada, con nervios, volante y trincas
    m, k, fil = 20, 4, []
    for j in range(k + 1):
        t = j / k; fil.append([Vector((sin(radians(-90 + 180 * i / m)) * 1.93 * t, .30 - .42 * (1 - t * t), .22 + cos(radians(-90 + 180 * i / m)) * 2.45 * t if 0 < i < m else .22)) for i in range(m + 1)])
    b.loft(fil, 'metal_painted', angle=30, tint=.15, cap=False)
    for a in (-60, -30, 0, 30, 60):
        s, c = sin(radians(a)), cos(radians(a)); b.beam((s * .7, -.10, .3 + c * .9), (s * 1.86, .14, .22 + c * 2.36), .16, 'steel', h=.2, tint=.5)
    b.tube(b.arc((0, -.36, 1.15), .52, 0, 360, 16)[:-1], .065, 'glow', sides=6, closed=True, angle=70, tint=.6)
    for a in (0, 60, 120):
        c, s = cos(radians(a)) * .5, sin(radians(a)) * .5; b.beam((-c, -.33, 1.15 - s), (c, -.33, 1.15 + s), .07, 'steel', tint=.6)
    b.cyl(.15, .5, (0, -.2, 1.15), 'steel', rot=(90, 0, 0), segs=10, tint=.5)
    for sg in (-1, 1):
        b.box((.14, .10, .9), (sg * 2.78, -.20, 1.1), 'glow2', bevel=0, tint=.7)
        for z in (.7, 1.6):
            b.box((.55, .22, .20), (sg * 1.72, -.02, z), 'steel', bevel=.03, tint=.5)
    fil = []
    for i in range(11):                                        # nieve encima
        t = i / 10; k = max(.1, sin(pi * t) ** .4); fil.append([Vector((-2.95 + 5.9 * t, y, 4.42 + h * k)) for y, h in ((.1, -.04), (.25, .16), (1.4, .30 + .08 * sin(i * 1.7)), (3.2, .24), (4.7, .08), (4.9, -.04))])
    b.loft(fil, 'snow', angle=60, tint=.8)
    rng = random.Random(6)
    for i in range(13):
        carambano(b, (rng.uniform(-2.9, 2.9), .06, 4.22), rng.uniform(.25, .8), rng.uniform(.05, .09))

# --- túnel: dentro de un casco -------------------------------------------------------------------
def pared_t(b):
    b.box((.5, 5, 5.7), (.85, 2.5, 2.85), 'metal_plate', bevel=0, max_edge=2.2, tint=.35)
    for z in (1.15, 4.35):                                     # tracas remachadas
        b.box((.22, 5, .30), (.52, 2.5, z), 'rust', bevel=.02, tint=.4)
    viga(b, [(.50, .55, -.1), (.36, .55, 1.4), (.30, .55, 3.0), (.10, .55, 4.05), (-.30, .55, 4.65), (-.95, .55, 5.05)], .62, [.6, .5, .46, .5, .5, .42], 'rust', g=.10, tint=.6)
    b.tube([(.42, 0, 4.72), (.42, 5, 4.72)], [.11, .11], 'steel', sides=6, angle=60, tint=.5)
    b.tube([(.44, 0, .55), (.44, 5, .55)], [.17, .17], 'metal_painted', sides=7, angle=60, tint=.5)
    # ojo de buey: aro gordo de latón y la luz de fuera, naranja, entrando de lleno
    C = Vector((0, 3.0, 2.75))
    for r0, r1, x0, x1, s in ((.98, .74, .62, .30, 'brass'),):
        fil = []
        for i in range(21):
            a = 2 * pi * i / 20; e = Vector((0, cos(a), sin(a)))
            fil.append([C + e * r0 + Vector((x0, 0, 0)), C + e * r0 * .97 + Vector((x1, 0, 0)), C + e * r1 + Vector((x1 + .02, 0, 0)), C + e * r1 * .96 + Vector((x0, 0, 0))])
        b.loft(fil, s, angle=35, tint=.6, cap=False)
    b.cyl(.76, .10, tuple(C + Vector((.52, 0, 0))), 'glow', rot=(0, 90, 0), segs=18, bevel=0, tint=.8)
    b.bolts([C + Vector((.29, .86 * cos(pi * i / 4 + .4), .86 * sin(pi * i / 4 + .4))) for i in range(8)], .06, (-1, 0, 0))
    b.box((.10, 3.4, .10), (.36, 2.95, .95), 'glow2', bevel=0, tint=.5)

def techo_t(b):
    b.box((6, 5, .45), (0, 2.5, .55), 'metal_plate', bevel=0, max_edge=2.2, tint=.35)
    viga(b, [(-3, .55, .20), (-1.6, .55, .34), (0, .55, .38), (1.6, .55, .34), (3, .55, .20)], .62, .42, 'rust', g=.10, tint=.6)
    for x in (-1.9, 1.9):
        b.box((.18, 5, .30), (x, 2.5, .22), 'metal_plate', bevel=0, tint=.5)
    b.tube([(-.5, 0, .2), (-.5, 5, .2)], [.12, .12], 'steel', sides=6, angle=60, tint=.5)
    b.box((1.5, .34, .10), (.6, 3.0, .24), 'glow2', bevel=0, tint=.6)
    # por fuera, la quilla del casco volcado: cuaderna que abraza y nieve
    viga(b, [(-4.1, .55, .1), (-3.4, .55, .95), (-1.8, .55, 1.5), (0, .55, 1.7), (1.8, .55, 1.5), (3.4, .55, .95), (4.1, .55, .1)], .8, .5, 'rust', tint=.5)
    for x, z, r in ((-2.4, .95, 24), (0, 1.25, 0), (2.4, .95, -24)):
        b.box((2.5, 5, .12), (x, 2.5, z), 'metal_plate', rot=(0, -r, 0), bevel=0, tint=.5)
    b.rock((3.4, 3.4, .7), (-.4, 3.0, 1.35), 'snow', sub=2, facets=6, noise_amp=.07, angle=60)

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'ast_labio_a': P(labio_a, 1300, ao=.8), 'ast_labio_b': P(labio_b, 1300, ao=.8),
    'ast_costilla_g': P(costilla_g, 620, view=(.3, -1, .5)), 'ast_costilla_p': P(costilla_p, 200, view=(.3, -1, .5)),
    'ast_rotura': P(rotura, 1200, view=(.4, 1, .5)), 'ast_boca': P(boca, 900, view=(.3, -1, -.1)), 'ast_muro': P(muro, 2600, view=(.4, -1, .3)),
    'ast_pared': P(pared_t, 1000, view=(-1, -.5, .3)), 'ast_techo': P(techo_t, 900, view=(.4, -1, .4)),
}
if __name__ == '__main__':
    run_group('pista_w2', PIECES)
