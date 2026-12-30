"""Mundo 13, Superficie lunar: calzada de base lunar (módulos de `src/render/arquitectura.ts`), montada como un módulo de alunizaje: chapa blanca, manta térmica dorada arrugada y patas con zapata.
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from pista_w4 import tubo, nudo, polvo, pared_t, techo_t

L = 12.0
ORO = 'brass'

def manta(b, filas, amp=.05, seed=1, tint=.5):
    """manta térmica: chapa finísima, arrugada; `filas` son secciones [punto…]"""
    fil = []
    for i, F in enumerate(filas):
        fil.append([Vector(p) + Vector((noise.noise(Vector((i * 1.7 + seed, j * 1.3, 0))), .6 * noise.noise(Vector((i * 1.1, j * 1.9 + seed, 4))), noise.noise(Vector((i * 1.5, j * 1.1, seed + 8))))) * (amp if 0 < i < len(filas) - 1 else 0) for j, p in enumerate(F)])
    b.loft(fil, ORO, cap=False, angle=12, tint=tint)

# --- borde: canto blanco con la luz metida en un surco, y rollo de manta dorada por fuera ----------------
def labio(b, rota):
    b.loft([[Vector(p) for p in ((-.02, y, -.10), (.02, y, .10), (.26, y, .13), (.46, y, .04), (.50, y, -.30), (-.02, y, -.46))] for y in (0, 4, 8, L)], 'metal_painted', angle=25, tint=.95)
    for y0, y1 in ((.15, 3.85), (4.15, 7.85), (8.15, 11.85)):
        b.box((.10, y1 - y0, .13), (.485, (y0 + y1) / 2, -.09), 'glow2', rot=(0, 6, 0), bevel=0, tint=.8)
        b.box((.12, y1 - y0 - .3, .05), (.17, (y0 + y1) / 2, .125), 'glow2', bevel=0, tint=.6)
    n = 9 if b.hi else 5
    sec = lambda y, k: [(.44 + .30 * k * sin(a) + .02, y, -.60 + .34 * k * cos(a)) for a in [pi * q / 6 for q in range(-1, 8)]]
    if rota:                                                    # la manta, rasgada: se abre y cuelga
        manta(b, [sec(4.6 * i / n, 1 + .08 * sin(i * 2.1)) for i in range(n + 1)], .06, 3); manta(b, [sec(7.4 + 4.6 * i / n, 1 + .08 * sin(i * 1.7)) for i in range(n + 1)], .06, 5)
        manta(b, [[(.72, 4.6 + .7 * i, -.5), (.86 + .1 * sin(i), 4.7 + .7 * i, -.9), (.80, 4.6 + .7 * i, -1.35 - .25 * sin(i * 1.9))] for i in range(5)], .12, 9, .7)
        for i in range(3): tubo(b, [(.55, 4.6 + i * .2, -.6), (.7, 5.6, -.9 - .1 * i), (.62, 7.2, -.62)], .035, 'rubber', 5, .3)
    else: manta(b, [sec(L * i / (2 * n), 1 + .07 * sin(i * 2.3)) for i in range(2 * n + 1)], .05, 1)
    tubo(b, [(.98, 0, -1.25), (.98, 6, -1.25), (.98, L, -1.25)], .12, 'steel', 6, .6)
    for i in range(4):                                          # tirantes hasta el larguero
        y = 1.5 + 3 * i; b.beam((.45, y - 1.2, -.42), (.98, y, -1.25), .08, 'steel', tint=.5); b.beam((.98, y, -1.25), (.45, y + 1.2, -.42), .08, 'steel', tint=.5)
    for y in (0.0, 4, 8, L):                                    # bridas entre chapa y chapa
        if 0 < y < L: b.box((.60, .16, .50), (.24, y, -.18), 'metal_plate', bevel=.02, tint=.4)
    for y in ((2, 10) if rota else (6,)):                       # chorros de maniobra, en racimo, como los del módulo
        b.box((.42, .50, .34), (.70, y, -.12), 'metal_painted', bevel=.05, tint=.8)
        for d in ((1, 0, 0), (0, 1, 0), (0, -1, 0)):
            p = Vector((.72, y, -.12)) + Vector(d) * .24; b.lathe([(.05, 0), (.07, .06), (.13, .22), (.10, .20)], 'metal_plate', 8, mat=Matrix.Translation(p) @ Vector(d).to_track_quat('Z', 'Y').to_matrix().to_4x4(), angle=40, tint=.3)
    polvo(b, [(.34, lerp(.8, 3.2, i / 5), .10) for i in range(6)], .13, .07); polvo(b, [(.34, lerp(8.8, 11.0, i / 5), .10) for i in range(6)], .12, .06)

def labio_a(b): labio(b, False)
def labio_b(b): labio(b, True)

# --- panza: cajón blanco colgado y depósitos envueltos en oro ----------------------------------------------
def costilla(b, grande):
    X, Z = (0, 3.0, 5.8, 8.0), (-3.4, -3.1, -2.1, -.95)
    for i in range(3):
        tubo(b, [(X[i], 0, Z[i]), (X[i + 1], 0, Z[i + 1])], .16, 'metal_painted', 6, .9); b.beam((X[i], 0, Z[i]), (X[i + 1] * .97, 0, -.6), .11, 'steel', tint=.5); b.beam((X[i + 1], 0, Z[i + 1]), (X[i + 1], 0, -.6), .11, 'steel', tint=.5)
    for x, z in ((0, Z[0]), (5.8, Z[2])): tubo(b, [(x, -4, z), (x, 4, z)], .13, 'steel', 6, .5)
    for sg in (-1, 1): b.beam((0, 0, Z[0]), (5.8, sg * 3.4, Z[2]), .09, 'steel', tint=.4)
    if grande:
        v, f = b.ico(2 if b.hi else 1); b.add([Vector((q.x * 1.15, q.y * 1.5, q.z * 1.0)) * (1 + .05 * noise.noise(q * 4)) for q in v], f, ORO, mat=M((2.6, 0, -1.75)), angle=14, tint=.5)
        b.box((1.5, 2.4, .9), (5.0, .2, -1.25), 'metal_painted', bevel=.08, tint=.9); b.box((1.1, .08, .22), (5.0, -1.02, -1.2), 'glow2', bevel=0, tint=.5)
        nudo(b, (8.0, 0, -.95), .24, tint=.6)

def costilla_g(b): costilla(b, True)
def costilla_p(b): costilla(b, False)

# --- extremos ------------------------------------------------------------------------------------------------
def rotura(b):
    rng = random.Random(13); b.box((8, .45, .5), (0, -.25, -.40), 'metal_plate', bevel=0, tint=.35); x = -4.0
    while x < 3.95:                                             # chapas blancas despegadas
        w = min(rng.uniform(1.0, 1.9), 4 - x); w = 4 - x if 4 - x - w < .5 else w; l = rng.uniform(.3, 1.3); c = rng.uniform(5, 38)
        b.box((w - .07, l + .4, .08), (x + w / 2, -.2 + l / 2 * cos(radians(c)), -.17 - l / 2 * sin(radians(c))), 'metal_painted' if rng.random() < .7 else 'metal_plate', rot=(-c, rng.uniform(-5, 5), rng.uniform(-7, 7)), bevel=.015, tint=rng.uniform(.6, 1)); x += w
    for x0, w, l in ((-3.4, 1.7, 1.9), (-.7, 1.5, 2.6), (2.1, 1.8, 1.7)):   # jirones de manta
        manta(b, [[(x0 + w * j / 4, .1 + l * .75 * t + .15 * sin(j * 2 + x0), -.45 - l * .8 * t * t) for j in range(5)] for t in [i / 6 for i in range(7)]], .16, x0, .6)
    for x, dx, l in ((-2.5, .4, 2.0), (.4, -.5, 2.6), (2.9, .3, 1.8)):
        tubo(b, [(x, -.1, -.5), (x + dx * .3, 1.0, -.7), (x + dx, 1.9, -.6 - l * .5), (x + dx * 1.6, 1.9, -.6 - l)], .055, 'rubber', 5, .4); b.box((.14, .14, .2), (x + dx * 1.6, 1.9, -.7 - l), 'glow', bevel=0, tint=.9)
    for x in (-2.0, 1.4): tubo(b, [(x, -.1, -.75), (x + .2, 1.2, -.9), (x + .5, 2.5, -1.5)], .10, 'steel', 6, .5)

def boca(b):
    """testero de cara a quien viene (-y): canto blanco, línea de luz corrida y vientre de oro"""
    b.box((8, .5, .22), (0, .12, -.13), 'metal_painted', bevel=.03, tint=1); b.box((8, .12, .24), (0, -.16, -.20), 'glow2', bevel=0, tint=1); b.box((8, .4, .26), (0, .06, -.46), 'metal_plate', bevel=0, tint=.2)
    n = 16 if b.hi else 8; manta(b, [[(-4 + 8 * i / n, y, z) for y, z in ((-.12, -.60), (-.22, -1.0), (-.05, -1.5), (.5, -2.0), (1.3, -2.3))] for i in range(n + 1)], .11, 2)
    for x in (-4, 0, 4): b.beam((x * .985, -.20, -.55), (x * .985, 1.4, -2.45), .16, 'steel', tint=.6)
    for x in (-2, 2): b.box((1.1, .4, .60), (x, -.30, -1.10), 'metal_painted', bevel=.07, tint=.95); b.box((.80, .08, .36), (x, -.52, -1.10), 'glow', bevel=0, tint=.9)

# --- obstáculo: esclusa atravesada -----------------------------------------------------------------------------
def muro(b):
    b.box((5.96, 3.6, 4.3), (0, 3.15, 2.15), 'metal_painted', bevel=.14, max_edge=2.6, tint=.8)
    R, ex, N = 4.2, .72, 18; P = lambda a, r, y: Vector((sin(a) * r * ex, y, .1 + max(0, cos(a)) * r)); fil = []
    for i in range(N + 1): a = radians(-90 + 180 * i / N); fil.append([P(a, R + .10, 1.5), P(a, R + .10, -.24), P(a, R - 1.42, -.27), P(a, R - 1.52, .5), P(a, R - 1.52, 1.5)])
    b.loft(fil, 'metal_plate', angle=35, tint=.6)
    C = Vector((0, .35, 1.50)); b.lathe([(1.46, -.3), (1.46, .10), (1.36, .22), (1.18, .22), (1.10, .10), (.62, .30), (0, .36)], 'metal_painted', 26, mat=M(tuple(C), (90, 0, 0)), angle=30, tint=.7)
    for k in range(8): a = pi / 4 * k; b.beam(C + Vector((cos(a) * .4, -.42, sin(a) * .4)), C + Vector((cos(a) * 1.22, -.28, sin(a) * 1.22)), .11, 'steel', tint=.6)
    b.lathe([(.44, -.05), (.52, 0), (.44, .06), (.38, 0)], 'rust', 18, mat=M(tuple(C + Vector((0, -.60, 0))), (90, 0, 0)), closed=True, angle=40, tint=.7); b.lathe([(.18, 0), (.15, .08), (0, .10)], 'glow', 10, mat=M(tuple(C + Vector((0, -.50, 0))), (90, 0, 0)), angle=60, tint=.9)
    for sg in (-1, 1):
        n = 6; manta(b, [[(sg * 2.98, 1.4 + 3.4 * i / n, z) for z in (.1, 1.2, 2.4, 3.5)] if sg < 0 else [(sg * 2.98, 1.4 + 3.4 * i / n, z) for z in (3.5, 2.4, 1.2, .1)] for i in range(n + 1)], .10, sg * 5)
        v, f = b.ico(2 if b.hi else 1); b.add([q * .62 for q in v], f, ORO, mat=M((sg * 2.35, 1.2, 4.35)), angle=14, tint=.5); tubo(b, [(sg * 2.75, .5, 4.0), (sg * 2.75, 2.0, 4.5), (sg * 2.75, 4.7, 4.45)], .12, 'steel', 7, .5)
        b.rock((1.1, 1.1, .8), (sg * 2.5, -.02, .2), 'rock', sub=1, facets=7, angle=30)
    polvo(b, [(0, .9 + .6 * i, 4.32) for i in range(6)], 2.0, .16)

# --- pata: del borde al suelo, 8,5 m (se estira lo que haga falta) --------------------------------------------
def pata(b):
    """x hacia fuera; la cabeza en z = 0 y la zapata en z = -8,5"""
    P = Vector((2.6, 0, -8.1)); tubo(b, [(0, 0, 0), (1.1, 0, -3.4)], .30, 'metal_painted', 8, .9); n = 5
    fil = [[Vector((1.1 + 1.0 * t, 0, -3.4 - 3.1 * t)) + Vector((cos(a), sin(a), .3 * -cos(a))) * (.34 + .03 * noise.noise(Vector((t * 9, a, 1)))) for a in [2 * pi * q / 9 for q in range(9)]] for t in [i / n for i in range(n + 1)]]
    b.loft(fil, ORO, angle=14, tint=.5); tubo(b, [(2.0, 0, -6.4), tuple(P)], .17, 'steel', 7, .6)
    for sg in (-1, 1): tubo(b, [(-.2, sg * 2.4, -.2), (1.3, sg * .9, -4.2), (2.05, 0, -6.5)], [.12, .15, .10], ORO, 6, .5)
    b.lathe([(0, -.42), (.75, -.42), (1.15, -.18), (1.22, .02), (1.10, .02), (.55, -.12), (0, -.05)], ORO, 16, mat=M(tuple(P)), angle=25, tint=.6)
    polvo(b, [(P.x + 1.25 * cos(a), 1.25 * sin(a), -8.55) for a in [pi * q / 7 for q in range(8)]], .5, .28); polvo(b, [(P.x - 1.25 * cos(a), -1.25 * sin(a), -8.55) for a in [pi * q / 7 for q in range(8)]], .5, .24)

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'lun_labio_a': P(labio_a, 1500, ao=.6), 'lun_labio_b': P(labio_b, 1700, ao=.6), 'lun_costilla_g': P(costilla_g, 800, view=(.3, -1, .3)), 'lun_costilla_p': P(costilla_p, 460, view=(.3, -1, .3)),
    'lun_rotura': P(rotura, 2200, view=(.4, 1, .5)), 'lun_boca': P(boca, 1300, view=(.3, -1, .1)), 'lun_muro': P(muro, 3600, view=(.4, -1, .3)), 'lun_pared': P(pared_t, 1100, view=(-1, -.5, .3)), 'lun_techo': P(techo_t, 1100, view=(.4, -1, .4)), 'lun_pata': P(pata, 700, view=(.7, -1, .2)),
}
if __name__ == '__main__':
    run_group('pista_w13', PIECES)
