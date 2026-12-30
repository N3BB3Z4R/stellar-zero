"""Mundo 14, Bosque blanco: una pista de nieve apelmazada sobre troncos (módulos de `src/render/arquitectura.ts`).
x hacia fuera (o a la derecha), y hacia delante, z arriba; z = 0 es la cara que se pisa. Nada sube de 0,4 m junto a la calzada."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

L = 12.0
CORTEZA, CORTE = 'rust', 'sandstone'

def tronco(b, p, q, r, r2=None, sides=9, n=3, seed=0, corte=True, comba=.0, tint=.25):
    """tronco con comba y nudos; las testas, de madera clara, asoman un dedo"""
    p, q = Vector(p), Vector(q); r2 = r if r2 is None else r2; rng = random.Random(seed); pts, rad = [], []
    for i in range(n + 1):
        t = i / n; pts.append(p.lerp(q, t) + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * r * .10 * (0 < i < n) + Vector((0, 0, comba * sin(pi * t))))
        rad.append(lerp(r, r2, t) * (1 + rng.uniform(-.06, .06) * (0 < i < n)))
    b.tube(pts, rad, CORTEZA, sides=sides, angle=50, tint=tint)
    if corte:
        d = (q - p).normalized()
        for c, s, k in ((p, -1, r), (q, 1, r2)):
            b.tube([c - d * s * .03, c + d * s * .025], [k * .88] * 2, CORTE, sides=sides, angle=30, tint=.75)

def carambano(b, p, l, r):
    p = Vector(p)
    b.tube([p + Vector((0, 0, .06)), p + Vector((.02, 0, -l * .45)), p + Vector((0, .02, -l))], [r, r * .55, .012], 'ice', sides=5, angle=70, tint=.7)

def cordon(b, y0, y1, x0, x1, z, h, fase, n=None):
    """nieve cuajada encima de algo que corre en y: gorda por el centro, comida por las puntas, con el labio vencido hacia fuera"""
    n = n or max(4, int((y1 - y0) * 1.1)); fil = []
    for i in range(n + 1):
        y = lerp(y0, y1, i / n); k = max(.05, sin(pi * i / n)) ** .45; m = .5 + .5 * sin(y * 1.9 + fase) * sin(y * .8 + 1); H = h * k * (.6 + .4 * m)
        fil.append([Vector(q) for q in ((x0, y, z - .05), (lerp(x0, x1, .18), y, z + H * .7), (lerp(x0, x1, .55), y, z + H), (x1, y, z + H * .5), (x1 + .16 * k * m, y, z - .10), (x1 - .04, y, z - .16 - .14 * k * m))])
    b.loft(fil, 'snow', angle=60, tint=.85)

def rama(b, p, q, a, h, cae=.3, nieve=True):
    """rama de abeto con cuerpo: cuña de agujas que se vence y el almohadón de nieve encima"""
    p, q = Vector(p), Vector(q); d = (q - p); lado = Vector((-d.y, d.x, 0)).normalized() if abs(d.x) + abs(d.y) > .01 else Vector((0, 1, 0))
    for slot, k, sube, g, t0, tint in ((('moss', 1, 0, 1, 0, .2), ('snow', .82, .5, .75, .06, .85)) if nieve else (('moss', 1, 0, 1, 0, .2),)):
        fil = []
        for i in range(5):
            t = lerp(t0, .97 if slot == 'snow' else 1, i / 4); w = a * k * (.35 + 1.1 * t) * (1 - t ** 3 * .85); H = h * g * (.7 + .3 * sin(pi * t)) * (1 - t ** 4 * .8); c = p + d * t + Vector((0, 0, -cae * t * t + h * sube))
            fil.append([c + lado * w * u + Vector((0, 0, H * v)) for u, v in ((-1, -.55 if slot == 'moss' else -.25), (-.55, .35), (0, .55), (.55, .35), (1, -.55 if slot == 'moss' else -.25), (0, -.25 if slot == 'moss' else -.1))])
        b.loft(fil, slot, angle=45, tint=tint)

def luz(b, y0, y1, x=.13, z=.215):
    b.add([(x - .09, y0, z - .05), (x + .09, y0, z + .02), (x + .09, y1, z + .02), (x - .09, y1, z - .05), (x - .09, y0, z - .14), (x + .09, y0, z - .14), (x + .09, y1, z - .14), (x - .09, y1, z - .14)],
          [(0, 1, 2, 3), (0, 3, 7, 4), (1, 5, 6, 2), (0, 4, 5, 1), (3, 2, 6, 7)], 'glow2', angle=20, tint=.7)

# --- borde -------------------------------------------------------------------------------------
def labio(b, rota):
    rng = random.Random(31 if rota else 4)
    # bordillo de nieve pisada con hielo en el canto: va entero siempre
    b.loft([[Vector(q) for q in ((-.02, y, -.08), (.03, y, .10), (.28, y, .13), (.34, y, -.5), (.20, y, -.95), (-.02, y, -.98))] for y in (0, 3, 6, 9, L)], 'snow', angle=40, tint=.6)
    if rota:
        tronco(b, (.68, .06, -.06), (.70, 4.5, -.06), .29, .27, seed=1)
        tronco(b, (.70, 7.3, -.07), (.68, 11.94, -.06), .27, .29, seed=2)
        for y, s in ((4.5, 1), (7.3, -1)):                     # astillas de la rotura
            for i in range(5):
                a = i * 1.26; c = Vector((.70 + cos(a) * .15, y - s * .05, -.06 + sin(a) * .15)); b.tube([c, c + Vector((cos(a) * .05, s * rng.uniform(.3, .75), sin(a) * .05))], [.10, .012], CORTE, sides=4, angle=30, tint=.6)
        tronco(b, (.95, 4.2, -.5), (1.6, 6.9, -1.7), .24, .20, seed=3)     # el trozo que falta, colgando
        cordon(b, .5, 4.2, .42, .98, .17, .20, 1); cordon(b, 7.7, 11.6, .42, .98, .17, .20, 4)
    else:
        tronco(b, (.68, .06, -.06), (.68, 6.0, -.06), .29, .26, seed=5)
        tronco(b, (.68, 6.06, -.06), (.68, 11.94, -.06), .27, .29, seed=6)
        cordon(b, .3, 5.6, .42, 1.0, .17, .21, 0); cordon(b, 6.5, 11.7, .42, 1.0, .17, .20, 2)
    tronco(b, (.86, .04, -.62), (.82, 11.96, -.62), .27, .27, seed=7, sides=8, tint=.15)
    for y in ((1.4, 10.4) if rota else (3.1, 9.0)):             # estacas que sujetan los troncos
        tronco(b, (1.10, y, -1.7), (1.04, y, .24), .11, .10, seed=int(y), sides=7, n=2)
        b.tube([(1.04, y, .23), (1.04, y, .33), (1.04, y, .38)], [.14, .12, .03], 'snow', sides=7, angle=60, tint=.9)
        b.tube([(.36, y + .16, .12), (.66, y + .16, .27), (.99, y + .16, .02), (1.13, y + .16, -.5), (.98, y + .16, -.88)], [.035] * 5, 'fabric', sides=5, angle=70, tint=.4)
    for i in range(13 if rota else 11):
        y = rng.uniform(.3, L - .3)
        if rota and 4.3 < y < 7.4: continue
        k = rng.random(); carambano(b, (1.0 + rng.uniform(-.05, .05), y, -.76), .3 + 1.0 * k * k, .05 + .05 * k)
    for y0, y1 in ((.15, 3.85), (4.15, 7.85), (8.15, 11.85)):
        luz(b, y0, y1)

def labio_a(b): labio(b, False)
def labio_b(b): labio(b, True)

# --- costillas ---------------------------------------------------------------------------------
def costilla_g(b):
    """jabalcón de dos troncos con tornapunta, como un puente de leñadores"""
    rng = random.Random(9)
    tronco(b, (0, 0, -3.9), (11.7, 0, -.35), .46, .30, sides=9, n=5, seed=11, comba=-.35)
    tronco(b, (.2, 0, -1.1), (11.2, 0, -.72), .30, .26, sides=8, n=4, seed=12)
    for x, z, x2 in ((3.0, -3.1, 4.4), (6.0, -2.35, 7.2)):
        tronco(b, (x, .1, z), (x2, .1, -.8), .20, .18, sides=7, n=2, seed=int(x), corte=False)
    tronco(b, (11.35, -.62, .02), (11.35, .62, .02), .22, .22, sides=8, n=2, seed=14)
    b.box((.62, .95, .14), (11.75, 0, .25), 'glow', rot=(0, -20, 0), bevel=0, tint=.8)
    fil = []
    for i in range(7):
        t = i / 6; x = lerp(8.4, 11.1, t); z = lerp(-.52, -.44, t); k = max(.06, sin(pi * t) ** .5)
        fil.append([Vector((x, u * .30, z + v * k)) for u, v in ((-1, -.08), (-.7, .14), (0, .26), (.7, .14), (1, -.08))])
    b.loft(fil, 'snow', angle=60, tint=.85)
    for i in range(9):
        x = rng.uniform(7.8, 11.5); carambano(b, (x, rng.uniform(-.1, .1), lerp(-1.9, -.65, (x - 7.8) / 3.7)), rng.uniform(.4, 1.5), rng.uniform(.05, .10))

def costilla_p(b):
    tronco(b, (0, 0, -3.3), (9.5, 0, -.62), .30, .20, sides=7, n=3, seed=21, comba=-.3)

# --- extremos ----------------------------------------------------------------------------------
def rotura(b):
    """la costra partida: placas de hielo vencidas, la nieve pisada en corte y los troncos de debajo asomando astillados"""
    rng = random.Random(17); x = -4.0
    b.box((8, .5, .5), (0, -.27, -.40), 'snow', bevel=0, tint=.5)
    while x < 3.95:
        w = min(rng.uniform(.7, 1.7), 4 - x); l = rng.uniform(.4, 1.6); q = rng.uniform(.25, .75); g = rng.uniform(.16, .30); k = rng.uniform(.15, .85); r = rng.uniform(-.12, .12)
        a, c = x + .03, x + w - .03
        top = [(a, -.3, -.10), (c, -.3, -.10), (c - .1 * w, l * .55, -.12 - q * .35 + r), (lerp(a, c, k), l, -.14 - q), (a + .12 * w, l * .5, -.12 - q * .3 - r)]
        n = len(top); b.add([Vector(p) for p in top] + [Vector(p) - Vector((0, .05, g)) for p in top], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], 'ice', angle=20, tint=rng.uniform(.5, .95)); x += w
    for i in range(7):
        x = -3.45 + i * 1.15; l = rng.uniform(.3, 1.7); r = rng.uniform(.24, .33); tronco(b, (x, -.6, -.95), (x + rng.uniform(-.1, .1), l, -1.0 - .1 * l), r, r * .95, sides=8, n=2, seed=i + 40)
        for j in range(3):
            a = j * 2.1 + i; c = Vector((x + cos(a) * r * .5, l - .05, -1.0 - .1 * l + sin(a) * r * .5)); b.tube([c, c + Vector((0, rng.uniform(.2, .6), 0))], [r * .3, .012], CORTE, sides=4, angle=30, tint=.6)
    for i in range(18):
        carambano(b, (rng.uniform(-3.9, 3.9), rng.uniform(.0, .5), -.55), rng.uniform(.5, 2.0), rng.uniform(.05, .12))

def boca(b):
    """frente de cara a quien viene (-y): cornisa blanca con la línea de luz de lado a lado y debajo las testas de los troncos, claras y en fila"""
    rng = random.Random(23); n = 10; fil = []
    for i in range(n + 1):
        x = -4 + 8 * i / n; o = .10 * sin(x * 2.1) + .06 * sin(x * 5)
        fil.append([Vector(q) for q in ((x, .5, -.02), (x, -.12, -.02), (x, -.28 - o * .5, -.10), (x, -.26, -.34), (x, .5, -.40))])
    b.loft(fil, 'snow', angle=50, tint=.95)
    b.box((8, .12, .22), (0, -.36, -.20), 'glow2', bevel=0, tint=1)
    b.box((8, 1.2, 2.6), (0, .95, -1.75), 'rock', bevel=0, tint=.1)
    for f, (z, r, m) in enumerate(((-.82, .42, 9), (-1.62, .40, 9), (-2.40, .38, 8))):
        for i in range(m):
            x = -4 + (i + .5) * 8 / m; y = -.16 + f * .16 + rng.uniform(-.08, .08); q = r * rng.uniform(.9, 1.03); b.tube([(x, y, z), (x, 1.0, z)], [q, q], CORTEZA, sides=9, angle=50, tint=.2, cap=False); b.tube([(x, y + .05, z), (x, y - .02, z)], [q * .97, q * .84], CORTE, sides=9, angle=30, tint=rng.uniform(.55, .9))
    for i in range(12):
        carambano(b, (rng.uniform(-3.9, 3.9), -.30, -.36), rng.uniform(.2, .7), rng.uniform(.04, .08))

# --- obstáculo ---------------------------------------------------------------------------------
def muro(b):
    """pila de troncos de 6 × 5 × 4,5 con las testas de cara; un arco de nieve apelmazada lleva la franja de aviso"""
    b.box((5.9, 4.3, 4.1), (0, 2.75, 2.05), CORTEZA, bevel=0, max_edge=2.6, tint=.1)
    rng = random.Random(41); z = .42; f = 0
    while z < 3.9:
        m = 7 if f % 2 == 0 else 6; w = 5.96 / 7
        for i in range(m):
            x = (i - (m - 1) / 2) * w; r = .43 * rng.uniform(.90, 1.0); y = rng.uniform(-.06, .22)
            b.tube([(x, y, z), (x, y + .9, z)], [r, r], CORTEZA, sides=10, angle=45, tint=.22, cap=False)
            b.tube([(x, y + .06, z), (x, y - .02, z)], [r * .97, r * .84], CORTE, sides=10, angle=30, tint=rng.uniform(.55, .9))
            b.tube([(x, y - .015, z), (x, y - .035, z)], [r * .30] * 2, CORTEZA, sides=7, angle=30, tint=.5)
        z += .74; f += 1
    for sg in (-1, 1):                                         # costados: troncos de punta a punta
        for i in range(5):
            b.tube([(sg * 2.72, .3, .45 + i * .87), (sg * 2.72, 4.95, .45 + i * .87)], [.28] * 2, CORTEZA, sides=7, angle=50, tint=.25)
    R, ex, N = 4.2, .72, 16
    P = lambda a, r, y: Vector((sin(a) * r * ex, y, .1 + max(0, cos(a)) * r))
    fil = []
    for i in range(N + 1):
        a = radians(-90 + 180 * i / N); fil.append([P(a, R + .06, .6), P(a, R + .06, -.27), P(a, R - 1.42, -.27), P(a, R - 1.54, .0), P(a, R - 1.50, .6)])
    b.loft(fil, 'snow', angle=40, tint=.7)
    for sg in (-1, 1):
        b.box((.14, .10, .9), (sg * 2.86, -.30, 1.1), 'glow2', bevel=0, tint=.7)
    fil = []
    for i in range(13):                                        # la nevada de encima, a montones
        t = i / 12; k = max(.1, sin(pi * t) ** .35); m = .06 * sin(i * 1.7); fil.append([Vector((-2.98 + 5.96 * t, y, 4.14 + h * k)) for y, h in ((.02, -.42), (-.12, -.16 + m), (.25, .24 + m), (1.6, .40 + m), (3.4, .36 - m), (4.8, .10), (4.98, -.4))])
    b.loft(fil, 'snow', angle=60, tint=.9)
    for i in range(12):
        carambano(b, (rng.uniform(-2.8, 2.8), -.10, 4.14), rng.uniform(.25, .8), rng.uniform(.05, .09))

# --- túnel: ramas vencidas por la nieve ----------------------------------------------------------
def pared_t(b):
    rng = random.Random(51); fil = []
    for i in range(6):                                         # talud de nieve al pie y masa oscura de ramas detrás
        y = i; o = .10 * sin(2 * pi * i / 5 + 1); fil.append([Vector(q) for q in ((.12, y, -.1), (.30 + o * .5, y, .55), (.52 + o, y, 1.15), (.95, y, 1.55), (1.15, y, -.1))])
    b.loft(fil, 'snow', angle=60, tint=.8)
    b.box((.35, 5, 4.6), (1.0, 2.5, 3.4), CORTEZA, bevel=0, max_edge=2.2, tint=.02)
    for y, r in ((.6, .26), (3.1, .21)):
        tronco(b, (.74, y, 0), (.52, y + .1, 5.6), r, r * .8, sides=9, n=4, seed=int(y) + 60, corte=False)
    for i, z in enumerate((1.7, 2.35, 3.0, 3.65, 4.3, 4.95)):
        for j in range(2):
            y = (i % 2) * 1.2 + j * 2.5 + .5; rama(b, (.86, y, z + .25), (.30 - .12 * (z > 4), y + rng.uniform(.5, 1.1), z), .95, .40, .34)
    b.box((.10, 4.4, .10), (.20, 2.5, .72), 'glow2', bevel=0, tint=.5)
    b.tube([(.50, 1.9, 3.6), (.26, 1.9, 3.5), (.26, 1.9, 3.2)], [.03] * 3, CORTEZA, sides=5, angle=60, tint=.3)
    b.box((.22, .22, .32), (.26, 1.9, 3.02), 'glow', bevel=0, tint=.8); b.box((.30, .30, .06), (.26, 1.9, 3.21), CORTEZA, bevel=0, tint=.3)

def techo_t(b):
    rng = random.Random(61)
    b.box((6, 4.9, .35), (0, 2.5, .74), CORTEZA, bevel=0, max_edge=2.2, tint=.02)
    tronco(b, (-3.1, .6, .30), (3.1, .7, .30), .20, .17, sides=8, n=4, seed=62, corte=False, comba=.12)
    tronco(b, (3.1, 3.1, .34), (-3.1, 3.0, .34), .17, .14, sides=8, n=4, seed=63, corte=False, comba=.10)
    for i in range(10):
        x = -2.7 + (i % 5) * 1.35; y = .3 + (i // 5) * 2.5 + rng.uniform(0, .5); s = 1 if x < 0 else -1
        rama(b, (x, y, .56), (x + s * .5, y + rng.uniform(.8, 1.5), .34), .5, .20, .06, nieve=i % 2 == 0)
    for i in range(7):
        carambano(b, (rng.uniform(-2.8, 2.8), rng.uniform(.3, 4.7), .34), rng.uniform(.12, .28), .05)
    fil = []
    for i in range(6):                                         # por fuera, el lomo de nieve que lo carga todo
        y = i; o = .12 * sin(2 * pi * i / 5); fil.append([Vector(q) for q in ((-3.9, y, .1), (-3.7, y, .75 + o), (-2.2, y, 1.35 - o), (0, y, 1.65 + o), (2.2, y, 1.35 + o), (3.7, y, .75 - o), (3.9, y, .1), (3.1, y, .1), (3.0, y, .86), (-3.0, y, .86), (-3.1, y, .1))])
    b.loft(fil, 'snow', angle=60, tint=.9)
    for s in (-1, 1):
        for y in (.8, 3.2):
            rama(b, (s * 3.2, y, .75), (s * 4.5, y + .5, .05), .7, .28, .3)

NO = (None, None, None)
def P(fn, budget, **k): return dict(fn=fn, size=NO, budget=budget, ao_dist=k.pop('ao', 1.2), **k)
PIECES = {
    'bos_labio_a': P(labio_a, 1300, ao=.8), 'bos_labio_b': P(labio_b, 1300, ao=.8),
    'bos_costilla_g': P(costilla_g, 620, view=(.3, -1, .5)), 'bos_costilla_p': P(costilla_p, 200, view=(.3, -1, .5)),
    'bos_rotura': P(rotura, 1300, view=(.4, 1, .5)), 'bos_boca': P(boca, 1400, view=(.3, -1, -.1)), 'bos_muro': P(muro, 3000, view=(.4, -1, .3)),
    'bos_pared': P(pared_t, 1500, view=(-1, -.5, .3)), 'bos_techo': P(techo_t, 1500, view=(.4, -1, -.4)),
}
if __name__ == '__main__':
    run_group('pista_w14', PIECES)
