"""Mundo 4, Cinturón de asteroides: vía de mina en gravedad baja (módulos de `src/render/arquitectura.ts`).
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0

def tubo(b, pts, r, slot='metal_painted', sides=8, tint=.5):
    b.tube([Vector(p) for p in pts], r if isinstance(r, list) else [r] * len(pts), slot, sides=sides, angle=60, tint=tint)

def nudo(b, p, r, slot='steel', tint=.5):
    v, f = b.ico(1); b.add([q * r for q in v], f, slot, mat=M(tuple(p)), angle=40, tint=tint)

def polvo(b, pts, ancho, alto, tint=.6):
    """polvo gris posado: cordón bajo que se afina en las puntas"""
    n = len(pts); fil = []
    for i, p in enumerate(pts):
        k = max(.05, sin(pi * i / (n - 1)) ** .5); p = Vector(p)
        fil.append([p + Vector((u * ancho * k, 0, v * alto * k)) for u, v in ((-1, -.1), (-.5, .7), (.1, 1), (.6, .6), (1, -.1))])
    b.loft(fil, 'rock', angle=70, tint=tint)

def luz(b, y0, y1, x=.14, z=.17):
    b.add([(x - .10, y0, z - .06), (x + .10, y0, z + .02), (x + .10, y1, z + .02), (x - .10, y1, z - .06), (x - .10, y0, z - .16), (x + .10, y0, z - .16), (x + .10, y1, z - .16), (x - .10, y1, z - .16)],
          [(0, 1, 2, 3), (0, 3, 7, 4), (1, 5, 6, 2), (0, 4, 5, 1), (3, 2, 6, 7)], 'glow2', angle=20, tint=.7)

# --- borde: tubo con abrazaderas y balizas ---------------------------------------------------------
def labio(b, rota):
    rng = random.Random(41 if rota else 24)
    b.loft([[Vector(p) for p in ((-.02, y, -.08), (.03, y, .08), (.34, y, .10), (.36, y, -.36), (-.02, y, -.42))] for y in (0, 4, 8, L)], 'metal_plate', angle=25, tint=.4)
    for y0, y1 in ((.12, 3.88), (4.12, 7.88), (8.12, 11.88)):
        luz(b, y0, y1)
    X, Z, R = .66, .13, .22
    if rota:                                                    # un golpe se llevó medio tubo: extremos abiertos y latiguillos
        tubo(b, [(X, 0, Z), (X, 3.2, Z), (X + .10, 4.1, Z - .03), (X + .42, 4.9, Z - .22)], [R, R, R, R * .9], tint=.55)
        tubo(b, [(X + .30, 7.0, Z - .30), (X + .06, 7.7, Z - .05), (X, 8.5, Z), (X, L, Z)], [R * .85, R, R, R], tint=.55)
        for k, (cae, r, s) in enumerate(((.9, .05, 'rubber'), (.5, .035, 'brass'), (1.3, .04, 'rubber'))):
            p, q = Vector((X + .40, 4.85, Z - .2)), Vector((X + .28, 7.05, Z - .3)); tubo(b, [p.lerp(q, i / 6) - Vector((-.06 * k, 0, cae * 4 * (i / 6) * (1 - i / 6))) for i in range(7)], r, s, 5, .4)
    else:
        tubo(b, [(X, 0, Z), (X, 6, Z), (X, L, Z)], R, tint=.6)
    tubo(b, [(.95, 0, -1.05), (.95, 6, -1.05), (.95, L, -1.05)], .13, 'steel', 6, .4)
    for i in range(6):                                          # celosía entre el tubo y el larguero de abajo
        y = i * 2.0
        if rota and i in (2, 3) and rng.random() < .5: continue
        b.beam((X, y, Z - .1), (.95, y + 1, -1.05), .09, 'steel', tint=.45); b.beam((.95, y + 1, -1.05), (X, y + 2, Z - .1), .09, 'steel', tint=.45)
    for y in ((1, 3, 9, 11) if rota else (1, 3, 5, 7, 9, 11)):   # abrazaderas gordas, con su cierre
        fil = [[Vector((X + cos(a) * r, y + d, Z + sin(a) * r)) for r, d in ((R + .005, -.17), (R + .055, -.17), (R + .055, .17), (R + .005, .17))] for a in [2 * pi * k / 12 for k in range(12)]]
        b.loft(fil, 'rust' if y in (3, 9) else 'steel', loop=True, angle=35, tint=.4)
        b.box((.34, .22, .16), (.34, y, .06), 'steel', bevel=.02, tint=.4); b.box((.14, .24, .16), (X + R + .10, y, Z), 'rust', bevel=.02, tint=.5)
    for y in ((2, 10) if rota else (6,)):                        # baliza
        b.box((.44, .56, .30), (X + .40, y, -.02), 'metal_painted', bevel=.04, tint=.3); b.cyl(.13, .22, (X + .42, y, .22), 'glow', segs=8, r2=.09, bevel=0, tint=.8)
        b.box((.48, .10, .06), (X + .40, y - .2, .15), 'rust', bevel=0, tint=.4)
    polvo(b, [(.42, lerp(.6, 3.4, i / 5), .08) for i in range(6)], .16, .10); polvo(b, [(.43, lerp(8.4, 11.2, i / 5), .08) for i in range(6)], .15, .09)

def labio_a(b): labio(b, False)
def labio_b(b): labio(b, True)

# --- celosía de debajo -----------------------------------------------------------------------------
def costilla(b, grande):
    """cercha triangular con sus tramos de larguero: puestas en fila forman una viga continua"""
    s, t = 'metal_painted', 'steel'; X = (0, 2.7, 5.4, 8.0); Z = (-4.2, -3.6, -2.5, -1.1)
    for i in range(3):
        tubo(b, [(X[i], 0, Z[i]), (X[i + 1], 0, Z[i + 1])], .17, s, 6, .6)
        b.beam((X[i], 0, Z[i]), (X[i + 1] * .97, 0, -.6), .13, t, tint=.4)
        b.beam((X[i + 1], 0, Z[i + 1]), (X[i + 1], 0, -.6), .13, t, tint=.4)
    for x, z in ((0, Z[0]), (5.4, Z[2])):                       # largueros
        tubo(b, [(x, -3.5, z), (x, 3.5, z)], .15, s, 6, .5)
    for sg in (-1, 1):                                          # diagonales y tensores
        b.beam((0, 0, Z[0]), (5.4, sg * 3, Z[2]), .10, t, tint=.4)
        if grande: b.beam((5.4, 0, Z[2]), (7.8, sg * 3, -.7), .09, t, tint=.4)
    if grande:
        for x, z in zip(X[:3], Z[:3]): nudo(b, (x, 0, z), .34, tint=.5)
        tubo(b, [(8.0, 0, -1.1), (9.6, 0, -.75), (11.2, 0, -.30)], [.17, .15, .11], s, 6, .6)
        b.beam((8.2, 0, -.35), (11.1, 0, -.28), .12, t, tint=.4); b.beam((9.6, 0, -.75), (9.6, 0, -.33), .10, t, tint=.4)
        tubo(b, [(11.1, 0, -.3), (5.4, 0, -2.5)], .04, 'rubber', 4, .4)
        b.box((.7, .9, .30), (11.3, 0, -.22), 'rust', bevel=.04, tint=.5); b.cyl(.20, .26, (11.35, 0, .04), 'glow', segs=8, r2=.14, bevel=0, tint=.9)
        b.box((1.9, 2.3, .9), (3.9, .2, -1.35), 'metal_painted', bevel=.08, tint=.25); b.box((1.4, .10, .28), (3.9, -1.0, -1.35), 'glow2', bevel=0, tint=.5)
        polvo(b, [(10.0 + .22 * i, 0, -.20 + .008 * i) for i in range(5)], .1, .12)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

# --- extremos ----------------------------------------------------------------------------------
def rotura(b):
    """la vía, arrancada: largueros retorcidos, paneles sueltos por un tornillo y un cable con chispa"""
    rng = random.Random(23)
    b.box((8, .45, .5), (0, -.25, -.40), 'metal_plate', bevel=0, tint=.35)
    for x, dx, l, dz in ((-3.5, -.5, 2.2, -.9), (-1.4, .7, 3.2, -1.9), (.9, -.3, 2.4, -.5), (3.3, .5, 2.9, -1.5)):   # vigas en celosía, dobladas
        ejes = [[Vector((x + u + dx * t * t + .22 * sin(t * 4 + u * 9) * t, -.2 + l * t, -.36 + w + dz * t * t)) for t in (0, .3, .6, .85, 1)] for u, w in ((-.24, 0), (.24, 0), (0, -.45))]
        for e in ejes: tubo(b, e, [.085, .085, .08, .07, .05], 'metal_painted', 5, .55)
        for i in range(4):
            for p, q in ((0, 1), (1, 2), (2, 0)): b.beam(ejes[p][i], ejes[q][i + 1], .055, 'steel', tint=.4)
    x = -4.0
    while x < 3.95:                                             # paneles atornillados: unos siguen, otros cuelgan
        w = min(rng.uniform(.9, 1.6), 4 - x)
        if 4 - x - w < .5: w = 4 - x
        l = rng.uniform(.25, 1.0); c = rng.uniform(4, 34)
        b.box((w - .06, l + .4, .07), (x + w / 2, -.2 + l / 2 * cos(radians(c)), -.17 - l / 2 * sin(radians(c))), 'metal_plate' if rng.random() < .6 else 'rust', rot=(-c, rng.uniform(-5, 5), rng.uniform(-7, 7)), bevel=.015, tint=rng.uniform(.3, .8)); x += w
    b.box((1.3, 1.0, .07), (-2.6, 2.3, -.7), 'metal_plate', rot=(24, 35, 30), bevel=.015, tint=.6); b.box((.8, .7, .07), (2.0, 2.9, -.25), 'rust', rot=(-30, -20, 50), bevel=.015, tint=.6)
    for x, dx, l in ((-2.5, .4, 1.9), (0, -.5, 2.7), (2.2, .3, 2.0)):
        tubo(b, [(x, -.1, -.6), (x + dx * .3, .8, -.8), (x + dx, 1.5, -.6 - l * .5), (x + dx * 1.6, 1.4, -.6 - l)], .05, 'rubber', 5, .4); b.box((.13, .13, .2), (x + dx * 1.6, 1.4, -.7 - l), 'glow', bevel=0, tint=.9)

def boca(b):
    """testero de la vía de cara a quien viene (-y): tubo con luz corrida, dos focos y la cercha a la vista"""
    b.box((8, .5, .20), (0, .12, -.14), 'metal_painted', bevel=.03, tint=.95)
    b.box((8, .12, .24), (0, -.16, -.20), 'glow2', bevel=0, tint=1)
    b.box((8, .4, .22), (0, .06, -.45), 'metal_plate', bevel=0, tint=.2)
    tubo(b, [(-4, -.10, -.72), (0, -.10, -.72), (4, -.10, -.72)], .19, tint=.85); tubo(b, [(-4, .9, -2.7), (0, .9, -2.7), (4, .9, -2.7)], .16, tint=.6)
    for i in range(4):
        x = -4 + 2 * i
        b.beam((x, -.08, -.75), (x + 1, .9, -2.7), .15, 'steel', tint=.55); b.beam((x + 1, .9, -2.7), (x + 2, -.08, -.75), .15, 'steel', tint=.55)
    for x in (-3, -1, 1, 3):
        nudo(b, (x, .9, -2.7), .27); tubo(b, [(x, .9, -2.7), (x, 2.6, -1.0)], .10, 'steel', 5, .4)
        fil = [[Vector((x + d, -.10 + cos(a) * r, -.72 + sin(a) * r)) for r, d in ((.195, -.16), (.25, -.16), (.25, .16), (.195, .16))] for a in [2 * pi * k / 10 for k in range(10)]]
        b.loft(fil, 'rust', loop=True, angle=35, tint=.4)
    for x in (-2, 2):                                          # focos colgados del testero
        b.box((1.0, .5, .66), (x, -.12, -1.28), 'metal_painted', bevel=.06, tint=.35); b.box((.74, .08, .40), (x, -.38, -1.28), 'glow', bevel=0, tint=.9)
    for k in range(4):
        b.box((.5, .05, .20), (-3.25 + k * 2.17, -.155, -.45), 'rust', bevel=0, tint=.6)

# --- obstáculo: cabeza de tuneladora -----------------------------------------------------------------
def muro(b):
    b.box((5.96, 3.6, 4.3), (0, 3.15, 2.15), 'metal_plate', bevel=.10, max_edge=2.6, tint=.35)
    R, ex, N = 4.2, .72, 18
    P = lambda a, r, y: Vector((sin(a) * r * ex, y, .1 + max(0, cos(a)) * r))
    fil = []                                                   # escudo: el arco en que va la franja
    for i in range(N + 1):
        a = radians(-90 + 180 * i / N); fil.append([P(a, R + .10, 1.5), P(a, R + .10, -.24), P(a, R - 1.42, -.27), P(a, R - 1.52, .5), P(a, R - 1.52, 1.5)])
    b.loft(fil, 'metal_plate', angle=35, tint=.55)
    for i in range(9):                                         # dientes del escudo, en el canto de fuera
        a = radians(-80 + 20 * i); p = P(a, R + .02, -.1); b.box((.34, .5, .30), tuple(p), 'steel', rot=(0, math.degrees(math.atan2(p.x, p.z)), 0), bevel=.04, tint=.5)
    C = Vector((0, 0, 1.52)); r1 = 1.44
    b.lathe([(r1, -.35), (r1, .12), (r1 * .8, .34), (r1 * .4, .52), (0, .58)], 'basalt', 22, mat=M(tuple(C + Vector((0, .25, 0))), (90, 0, 0)), angle=30, tint=.3)
    for k in range(6):                                         # brazos con rodillos cortadores, torcidos en hélice
        a = radians(60 * k + 12); d = Vector((cos(a), 0, sin(a))); e = Vector((-sin(a), 0, cos(a)))
        b.beam(C + d * .25 + Vector((0, -.30, 0)), C + d * 1.40 + e * .22 + Vector((0, -.02, 0)), .36, 'rust', h=.30, bevel=.03, tint=.55)
        for q in (.55, .95, 1.33):
            c = C + d * q + e * .16 * q + Vector((0, -.42 + .20 * q, 0)); ax = tuple(d)
            m = Matrix.Translation(c) @ Vector(ax).to_track_quat('Z', 'Y').to_matrix().to_4x4(); b.lathe([(.10, -.09), (.21, -.02), (.21, .02), (.10, .09)], 'steel', 9, mat=m, angle=30, tint=.8)
    b.lathe([(.42, -.1), (.40, .18), (.24, .30), (0, .34)], 'steel', 14, mat=M(tuple(C + Vector((0, -.28, 0))), (90, 0, 0)), angle=30, tint=.6)
    b.lathe([(.17, 0), (.15, .08), (0, .10)], 'glow', 10, mat=M(tuple(C + Vector((0, -.60, 0))), (90, 0, 0)), angle=60, tint=.9)
    for sg in (-1, 1):
        b.box((.5, .5, 1.5), (sg * 2.70, .30, 3.55), 'rust', bevel=.05, tint=.45); b.box((.26, .08, .42), (sg * 2.72, .02, 3.75), 'glow', bevel=0, tint=.8)
        tubo(b, [(sg * 2.75, .5, 4.2), (sg * 2.75, 2.0, 4.45), (sg * 2.75, 4.7, 4.4)], .17, 'steel', 7, .5)
        b.rock((1.0, 1.1, .8), (sg * 2.45, -.02, .25), 'rock', sub=1, facets=7, angle=30); b.rock((.6, .7, .5), (sg * 1.75, -.25, .15), 'rock', sub=1, facets=7, angle=30)
    b.box((2.4, 2.6, .5), (0, 3.2, 4.42), 'metal_painted', bevel=.06, tint=.4)
    polvo(b, [(0, .9 + .6 * i, 4.3) for i in range(6)], 2.2, .16)

# --- túnel presurizado -----------------------------------------------------------------------------
def pared_t(b):
    n = 8; Z = (-.05, .9, 1.9, 3.0, 4.0, 4.6, 5.0, 5.7); base = (.35, .30, .28, .28, .22, .02, -.45, -.45); fil = []
    for i in range(n + 1):                                     # el fuelle, hinchado entre aro y aro
        t = i / n; y = .8 + 4.2 * t; k = .34 * (1 - sin(pi * t) ** .5)
        fil.append([Vector((x + k, y, z)) for x, z in zip(base, Z)] + [Vector((1.2, y, 5.7)), Vector((1.2, y, -.05))])
    b.loft(fil, 'metal_painted', angle=40, tint=.75)
    aro = [(.42, .4, -.05), (.22, .4, .9), (.16, .4, 2.0), (.16, .4, 3.0), (.08, .4, 4.0), (-.16, .4, 4.6), (-.85, .4, 5.0)]
    b.sweep(aro, [(-.40, -.22), (.40, -.22), (.40, .12), (.24, .24), (-.24, .24), (-.40, .12)], 'steel', angle=30, tint=.5)
    b.box((.8, .8, 5.7), (.85, .4, 2.85), 'metal_plate', bevel=0, tint=.3)
    for z in (1.4, 2.5, 3.6):
        b.box((.20, .30, .42), (-.04 if z > 3 else .0, .4, z), 'rust', bevel=.03, tint=.5)
    for y in (1.85, 3.95):                                     # costuras
        b.tube([(x + .34 * (1 - sin(pi * (y - .8) / 4.2) ** .5) - .015, y, z) for x, z in zip(base[1:6], Z[1:6])], [.045] * 5, 'rubber', sides=5, angle=70, tint=.4)
    C = Vector((.17, 2.9, 2.75)); m = 20; se = lambda a, r: Vector((0, (abs(cos(a)) ** .6) * (1 if cos(a) > 0 else -1) * .82 * r, (abs(sin(a)) ** .6) * (1 if sin(a) > 0 else -1) * .58 * r))
    b.loft([[C + se(2 * pi * i / m, r) + Vector((x, 0, 0)) for r, x in ((1.28, .12), (1.24, -.12), (1.02, -.10), (1.0, .12))] for i in range(m)], 'steel', loop=True, angle=35, tint=.6)
    b.add([C + se(-2 * pi * i / m, 1.02) for i in range(m)], [tuple(range(m))], 'glow', angle=20, tint=.75, recalc=False)
    b.box((.10, 3.6, .12), (.24, 2.9, .75), 'glow2', bevel=0, tint=.5)

def techo_t(b):
    n = 8; X = [-3 + 6 * i / 8 for i in range(9)]; fil = []
    for i in range(n + 1):
        t = i / n; y = .8 + 4.2 * t; k = .30 * (1 - sin(pi * t) ** .5)
        fil.append([Vector((x, y, .12 + k + .10 * (1 - (x / 3) ** 2))) for x in X] + [Vector((3, y, .95)), Vector((-3, y, .95))])
    b.loft(fil, 'metal_painted', angle=40, tint=.75)
    b.sweep([(-3, .4, .16), (-1.5, .4, .24), (0, .4, .27), (1.5, .4, .24), (3, .4, .16)], [(-.40, -.2), (.40, -.2), (.40, .12), (.24, .22), (-.24, .22), (-.40, .12)], 'steel', angle=30, tint=.5)
    for x in (-1.6, 1.6): b.box((.16, 2.2, .08), (x, 2.9, .17), 'glow2', bevel=0, tint=.6)
    # por fuera: el fuelle hinchado y los aros, que se ven al llegar
    m = 12; fil = []
    for i in range(7):
        t = i / 6; y = .8 + 4.2 * t; k = 1 - .16 * (1 - sin(pi * t) ** .5)
        fil.append([Vector((-4.1 * cos(pi * j / m) * k, y, .5 + 1.25 * sin(pi * j / m) * k)) for j in range(m + 1)])
    b.loft(fil, 'metal_painted', angle=45, tint=.6)
    b.box((7.0, .2, 1.1), (0, .75, .85), 'metal_plate', bevel=0, tint=.3)
    b.sweep([(-4.35 * cos(pi * j / m), .4, .3 + 1.7 * sin(pi * j / m)) for j in range(m + 1)], [(-.42, -.2), (.42, -.2), (.42, .2), (-.42, .2)], 'rust', angle=30, tint=.5)
    b.cyl(.16, .3, (0, .4, 2.25), 'glow', segs=8, r2=.1, bevel=0, tint=.9)

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'min_labio_a': P(labio_a, 1500, ao=.6), 'min_labio_b': P(labio_b, 1500, ao=.6),
    'min_costilla_g': P(costilla_g, 760, view=(.3, -1, .3)), 'min_costilla_p': P(costilla_p, 460, view=(.3, -1, .3)),
    'min_rotura': P(rotura, 2400, view=(.4, 1, .5)), 'min_boca': P(boca, 1300, view=(.3, -1, .1)), 'min_muro': P(muro, 3600, view=(.4, -1, .3)),
    'min_pared': P(pared_t, 1100, view=(-1, -.5, .3)), 'min_techo': P(techo_t, 1100, view=(.4, -1, .4)),
}
if __name__ == '__main__':
    run_group('pista_w4', PIECES)
