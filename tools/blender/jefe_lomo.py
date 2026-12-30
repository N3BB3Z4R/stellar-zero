"""La espalda que se pisa cuando el caudillo se derrumba (caudillos 11 a 13): calzada de 14 m de ancho de la cabeza a la cola, corazón arrancable y comprobación.
Nodo nuevo `corazon` (malla, origen en su centro) y vacío `lomo` (centro de la calzada a la altura que se pisa; radio = semiancho). `caudillo_lomo` llama a `caudillo` y mide: nada pasa de 0,4 m en |x| < 6,5."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jefe_mas import *
import jefe_extra
from jefe_extra import faro
from mathutils.bvhtree import BVHTree

espejo, numero = jefe_extra.espejo, jefe_extra.numero   # los números no salen del revés en la pieza del otro lado
MEDIO = 6.5

def hueco_raso(b, c, r, z=0.0):
    """herida en mitad de la calzada: se ve el fuego y nada sobresale más de 0,35 m"""
    c, R = Vector(c), b.rng
    m = Matrix.Translation(c + Vector((0, 0, z)))
    b.lathe([(r, -.5), (r * 1.06, .06), (r * .9, .1), (r * .82, -.3), (0, -.32)], 'lava', 14, mat=m, angle=30, tint=0)
    b.lathe([(r * .7, -.31), (r * .4, -.16), (0, -.12)], 'glow2', 11, mat=m, tint=.8)
    for i in range(9):
        a = 2 * pi * (i + R.uniform(-.25, .25)) / 9
        w, L = r * R.uniform(.2, .32), r * R.uniform(.3, .55)
        q = m @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r * .86, 0, .08)) @ Matrix.Rotation(-R.uniform(.02, .12), 4, 'Y')
        b.add([(0, -w, 0), (L, -w * .5, 0), (L * .8, w * .4, 0), (0, w, 0), (0, -w, .12), (L, -w * .5, .1), (L * .8, w * .4, .1), (0, w, .12)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'steel' if i % 3 else 'rust', mat=q)
    for i in range(5):
        a = R.uniform(0, 2 * pi)
        s, (v, f) = r * R.uniform(.1, .17), b.ico(1)
        b.add([Vector((p.x * s * 1.4, p.y * s, p.z * s * .5)) for p in v], f, 'lava', mat=m @ Matrix.Translation((cos(a) * r * .4, sin(a) * r * .4, -.12)), tint=0)

def forma_corazon(b, s, mat, slot, k=1.0, n=22, **kw):
    """corazón macizo de cara a quien corre: x a lo ancho, z arriba"""
    P_ = [(16 * sin(t) ** 3 / 16, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2) / 16) for t in [2 * pi * i / n for i in range(n)]]
    an = [[Vector((x * s * q * k, y * s, z * s * q * k)) for x, z in P_] for y, q in ((-.52, .3), (-.44, .66), (-.2, .93), (0, 1.0), (.2, .93), (.44, .66), (.52, .3))]
    b.loft(an, slot, mat=mat, angle=60, **kw)

def corazon(c, s=2.0, jaula='steel', tubo_='rust', luz='glow2'):
    """bomba de sangre de máquina: late encendida dentro de su jaula, con las arterias cortadas"""
    def pieza(b):
        m = Matrix.Translation(Vector(c))
        forma_corazon(b, s, m, luz, tint=1.0)
        forma_corazon(b, s * .55, m @ Matrix.Translation((0, -s * .27, 0)), 'glow', tint=1.0)
        for a in (-52, 0, 52):          # flejes de la jaula
            q = m @ Matrix.Rotation(radians(a), 4, 'Y')
            b.tube([q @ Vector((0, sin(t) * s * .72, cos(t) * s * 1.13)) for t in [2 * pi * i / 16 for i in range(16)]], s * .075, jaula, sides=4, closed=True, tint=0)
        b.tube([m @ Vector((cos(t) * s * 1.2, sin(t) * s * .74, s * .05)) for t in [2 * pi * i / 18 for i in range(18)]], s * .1, 'brass', sides=5, closed=True, tint=0)
        for x, h, r in ((-.42, 1.55, .24), (.12, 1.75, .3), (.55, 1.45, .2)):
            tubo(b, [m @ Vector((x * s, 0, s * .55)), m @ Vector((x * s, 0, s * h * .8)), m @ Vector((x * s * 1.7, s * .3, s * h))], r * s, tubo_, 8, 3, 1)
        b.lathe([(s * .95, -s * 1.12), (s * .8, -s * .82), (s * .45, -s * .72)], jaula, 10, mat=m, angle=30)
    return pieza

def plancha(b, poly, z, t, slot, **kw):
    """como `chapa` pero tumbada en XY sin girar (`base(UP)` da un cuarto de vuelta)"""
    k = len(poly)
    b.add([(x, y, z) for x, y in poly] + [(x, y, z + t) for x, y in poly], [tuple(range(k - 1, -1, -1)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)], slot, **kw)

def liana(b, p0, p1, cae=1.0, r=.16, hojas=5, n=6):
    """liana con hojas gordas"""
    p0, p1, R = Vector(p0), Vector(p1), b.rng
    f = lambda t: p0.lerp(p1, t) - Vector((0, 0, cae * 4 * t * (1 - t)))
    b.tube([f(i / n) for i in range(n + 1)], r, 'moss', sides=4, tint=0)
    for i in range(hojas):
        p, a = f((i + .5 + R.uniform(-.3, .3)) / hojas), R.uniform(0, 2 * pi)
        hoja(b, p, Vector((cos(a), sin(a) - .5, -R.uniform(.5, 1.4))), R.uniform(.7, 1.2))

def hoja(b, p, d, L, slot='moss', w=.32):
    m = Matrix.Translation(Vector(p)) @ Vector(d).to_track_quat('Y', 'Z').to_matrix().to_4x4()
    b.add([Vector(q) * L for q in ((0, 0, 0), (-w, .4, .04), (0, 1, -.1), (w, .4, .04), (0, .45, .14), (0, .45, -.03))], [(0, 3, 4), (3, 2, 4), (2, 1, 4), (1, 0, 4), (3, 0, 5), (2, 3, 5), (1, 2, 5), (0, 1, 5)], slot, mat=m, angle=20, tint=0)

def mata(b, p, r, n=4, slot='moss'):
    """almohadilla de musgo a bultos"""
    p, R = Vector(p), b.rng
    for i in range(n):
        s, (v, f) = r * R.uniform(.55, 1), b.ico(1)
        o = p + Vector((R.uniform(-1, 1), R.uniform(-.3, .3), R.uniform(-.35, .35))) * r * (.9 if i else 0)
        b.add([o + Vector((q.x * s * 1.25, q.y * s, q.z * s * .7)) * R.uniform(.85, 1.1) for q in v], f, slot, angle=60, tint=0)

def mide(objs, D, y0, y1):
    """lo que sobresale de la calzada (sin las piezas arrancables): [(alto, x, y)]"""
    me = objs['cuerpo'].data
    t = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    mal, baja, n = [], 0, 0
    for i in range(int(MEDIO * 4) + 1):
        for j in range(int((y1 - y0) * 2) + 1):
            x, y = -MEDIO + i * .5, y0 + j * .5
            h = t.ray_cast(Vector((x, y, 40)), Vector((0, 0, -1)))[0]
            n += 1
            if h is None or h.z < D - .8:
                baja += 1
            elif h.z > D + .4:
                mal.append((round(h.z - D, 2), round(x, 1), round(y, 1)))
    return sorted(mal)[::-1], baja / n

def caudillo_lomo(n, piezas, D, y0, y1, **kw):
    objs = caudillo(n, piezas, **kw)
    mal, baja = mide(objs, D, y0, y1)
    print('PIECE lomo_%d' % n, 'calzada de', y0, 'a', y1, 'a', D, 'm; hundido', round(baja, 3), 'PROBLEMS sobresale %d %s' % (len(mal), mal[:8]) if mal else 'ok', flush=True)
    if 'norender' in sys.argv:
        return
    ver, out = [objs[k] for k in ('cuerpo', 'corazon', 'rotor') if k in objs], []
    bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 640
    bpy.context.scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.30, .40, .62, 1)
    for k, d, c, r in (('planta', (0, -.12, 1), (0, 0, 0), 17), ('corre', (0, -1, .42), (0, 1, D), 11), ('detras', (.75, 1, .35), (0, 0, -1), 19)):
        for o in objs.values():
            o.hide_render = o not in ver
        p = os.path.join(PREV, 'jefe_%d_%s.png' % (n, k))
        render(p, Vector(c), r, d, 50)
        out.append(p)
    sheet(out, os.path.join(PREV, 'jefe_%d_lomo.png' % n), 3)
