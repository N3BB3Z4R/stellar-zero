"""La espalda por la que se corre cuando el caudillo se derrumba (0 a 10): calzada de 14 m de ancho, corazón arrancable, comprobación y lámina corta.
Mismo contrato que los caudillos 11 y 12: nodo `corazon` (malla, origen en su centro) y vacío `lomo` (centro de la calzada, a la altura que se pisa; radio = semiancho).
Uso en una receta: al final de `cuerpo`, `calzada(b, D, y0, y1, ...)`; y al montar, `monta(n, PIEZAS, D, y0, y1, pint=...)`."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jefe_base
from jefe_mas import *
from mathutils.bvhtree import BVHTree
MEDIO = 6.5

def rasa(b, D, y0, y1, medio=6.9):
    """quita lo que estorba en la franja que se pisa: lo que está entero dentro se va y lo que asoma se corta a ras, por debajo de la calzada"""
    den = lambda p: abs(p.x) < medio and y0 < p.y < y1 and p.z > D - .12
    fuera = []
    for p in b.parts:
        d = [den(Vector(q)) for q in p.v]
        if all(d):
            fuera.append(p)
        elif any(d):
            p.v = [Vector((q[0], q[1], D - .16 - .004 * (i % 7))) if k else q for i, (q, k) in enumerate(zip(p.v, d))]
    b.parts = [p for p in b.parts if p not in fuera]

def calzada(b, D, y0, y1, piso=('concrete', 'steel'), faja='snow', borde='metal_painted', costilla='steel', n=7, baja=3.5, adorno=None, mete=1.6, herida=None):
    """losas en tres filas, flechas hacia el corazón, bordillo pintado con luces y costillas que bajan al cuerpo. adorno(b, lado, y, i): lo propio de cada uno, de |x| = 7,2 hacia fuera. herida = (x, y, r): el hueco de la corona, a ras"""
    rasa(b, D, y0, y1)
    r, L, ym = b.rng, (y1 - y0) / n, (y0 + y1) / 2
    b.box((13.7, y1 - y0, .5), (0, ym, D - .6), 'metal_plate', bevel=.12, tint=0)
    for i in range(n):
        y = y0 + L * (i + .5)
        for j, x in enumerate((-4.5, 0, 4.5)):
            h = 0 if j == 1 else -r.uniform(0, .07)
            b.box((4.3, L - .3, .4), (x, y, D - .2 + h), piso[(i + j) % len(piso)] if j != 1 else piso[0], bevel=.08, tint=0)
        for w, k in ((3.3, 0),) if not herida or abs(y - herida[1]) > herida[2] + L * .5 else ():   # flecha
            for sg in (1, -1):
                q = [(0, .95), (0, -.15), (sg * w, -1.25), (sg * w, -.15)]
                q = q if sg > 0 else q[::-1]
                b.add([(x, y + v * L / 3.1, D + .07) for x, v in q], [(0, 1, 2, 3)], faja, recalc=False, tint=1 if faja == 'metal_painted' else 0)
        for sg in (1, -1):
            b.box((.62, L - .16, .8), (sg * 6.98, y, D), borde, bevel=0, tint=1 if borde == 'metal_painted' else 0)
            b.box((.36, L * .4, .2), (sg * 6.98, y, D + .48), 'glow2', bevel=0, tint=1)
            b.beam((sg * 6.7, y, D - .5), (sg * (6.7 - mete), y, D - .5 - baja), .8, costilla, h=.6, bevel=0, tint=0)
            if adorno:
                adorno(b, sg, y, i)
    if herida:
        hueco_raso(b, (herida[0], herida[1], D), herida[2])
    b.marca('lomo', (0, ym, D), 7.0)

def hueco_raso(b, c, r):
    """herida en mitad de la calzada: se ve el fuego y nada sobresale más de 0,35 m"""
    m, R = Matrix.Translation(Vector(c)), b.rng
    b.lathe([(r * 1.1, .02), (r * 1.06, .12), (r * .86, .14), (r * .8, .05), (0, .04)], 'lava', 14, mat=m, angle=30, tint=0)
    b.lathe([(r * .66, .05), (r * .4, .13), (0, .16)], 'glow2', 11, mat=m, tint=.8)
    for i in range(9):
        a = 2 * pi * (i + R.uniform(-.25, .25)) / 9
        w, L = r * R.uniform(.2, .32), r * R.uniform(.3, .55)
        q = m @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((r * .86, 0, .1)) @ Matrix.Rotation(-R.uniform(.02, .1), 4, 'Y')
        b.add([(0, -w, 0), (L, -w * .5, 0), (L * .8, w * .4, 0), (0, w, 0), (0, -w, .1), (L, -w * .5, .08), (L * .8, w * .4, .08), (0, w, .1)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'steel' if i % 3 else 'rust', mat=q)

def forma_corazon(b, s, mat, slot, k=1.0, n=18, **kw):
    """corazón macizo de cara a quien corre: x a lo ancho, z arriba"""
    P_ = [(sin(t) ** 3, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2) / 16) for t in [2 * pi * i / n for i in range(n)]]
    b.loft([[Vector((x * s * q * k, y * s, z * s * q * k)) for x, z in P_] for y, q in ((-.52, .3), (-.44, .66), (-.2, .93), (0, 1.0), (.2, .93), (.44, .66), (.52, .3))], slot, mat=mat, angle=60, **kw)

def corazon(c, s=2.0, jaula='steel', tubo_='rust', luz='glow2'):
    """bomba de sangre de máquina: encendida dentro de su jaula, con las arterias cortadas"""
    def pieza(b):
        m = Matrix.Translation(Vector(c))
        forma_corazon(b, s, m, luz, tint=1.0)
        forma_corazon(b, s * .55, m @ Matrix.Translation((0, -s * .27, 0)), 'glow', tint=1.0)
        for a in (-52, 0, 52):
            q = m @ Matrix.Rotation(radians(a), 4, 'Y')
            b.tube([q @ Vector((0, sin(t) * s * .72, cos(t) * s * 1.13)) for t in [2 * pi * i / 14 for i in range(14)]], s * .075, jaula, sides=4, closed=True, tint=0)
        b.tube([m @ Vector((cos(t) * s * 1.2, sin(t) * s * .74, s * .05)) for t in [2 * pi * i / 16 for i in range(16)]], s * .1, 'brass', sides=5, closed=True, tint=0)
        for x, h, r in ((-.42, 1.55, .24), (.12, 1.75, .3), (.55, 1.45, .2)):
            tubo(b, [m @ Vector((x * s, 0, s * .55)), m @ Vector((x * s, 0, s * h * .8)), m @ Vector((x * s * 1.7, s * .3, s * h))], r * s, tubo_, 6, 2, 1)
        b.lathe([(s * .95, -s * 1.12), (s * .8, -s * .82), (s * .45, -s * .72)], jaula, 10, mat=m, angle=30)
    return pieza

def mide(objs, D, y0, y1):
    """lo que sobresale de la calzada sin las piezas: [(alto, x, y)], y qué parte está hundida"""
    me = objs['cuerpo'].data
    t = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons])
    mal, baja, n = [], 0, 0
    for i in range(int(MEDIO * 4) + 1):
        for j in range(int((y1 - y0) * 2) + 1):
            x, y = -MEDIO + i * .5, y0 + j * .5
            h = t.ray_cast(Vector((x, y, 40)), Vector((0, 0, -1)))[0]
            n += 1
            if h is None or h.z < D - .8: baja += 1
            elif h.z > D + .4: mal.append((round(h.z - D, 2), round(x, 1), round(y, 1)))
    return sorted(mal)[::-1], baja / n

def lamina(n, objs, pint, rapido=False):
    """frente a 60 m, tres cuartos, sin piezas, silueta de 64, espalda desde arriba y corriendo por ella"""
    jefe_base._tinta(pint)
    setup_render(560, 8 if rapido else 14, 8)
    sc, vl = bpy.context.scene, bpy.context.view_layer
    bg = sc.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.30, .40, .62, 1)
    for nm, rot in (('sun', (58, 0, 38)), ('fill', (70, 0, -140))):
        bpy.data.objects[nm].rotation_euler = [radians(a) for a in rot]
    solo, out = [objs['cuerpo'], objs['corazon']], []
    def foto(k, d, r=19.5, ver=None, c=(0, 0, -1.5), lens=65):
        for o in objs.values():
            o.hide_render = ver is not None and o not in ver
        p = os.path.join(PREV, 'jefe_%d_%s.png' % (n, k))
        render(p, Vector(c), r, d, lens)
        out.append(p)
    foto('frente', (0, -1, -.06))
    foto('tres', (.62, -1, .1))
    foto('sin', (.18, -1, -.02), ver=solo)
    foto('planta', (0, -.12, 1), r=17, ver=solo, c=(0, 0, 0), lens=50)
    foto('corre', (0, -1, .42), r=11, ver=solo, c=(0, 1, n_D[0]), lens=50)
    negro = bpy.data.materials.new('negro'); negro.use_nodes = True
    s = negro.node_tree.nodes['Principled BSDF']
    s.inputs['Base Color'].default_value = (0, 0, 0, 1); s.inputs['Specular IOR Level'].default_value = 0
    vl.material_override = negro
    bg.inputs['Color'].default_value = (.8, .8, .8, 1)
    sc.render.resolution_x = sc.render.resolution_y = 64
    foto('negro', (0, -1, -.06))
    im = bpy.data.images.load(out[-1]); im.scale(560, 560); im.save(); bpy.data.images.remove(im)
    vl.material_override = None
    sheet(out, os.path.join(PREV, 'jefe_%d.png' % n), 3)
    for p in out:
        os.remove(p)

n_D = [8.0]
def monta(n, piezas, D, y0, y1, yc=None, s=None, **kw):
    """`caudillo` con su corazón y su espalda medida"""
    n_D[0], s = D, s or min(1.8, (13.75 - D) / 2.78)    # que no asome por encima de la corona
    jefe_base.lamina = lamina
    piezas = {**piezas, 'corazon': corazon((0, y1 - 2.6 if yc is None else yc, D + s * 1.02), s)}
    objs = caudillo(n, piezas, **kw)
    mal, baja = mide(objs, D, y0, y1)
    print('PIECE lomo_%d' % n, 'calzada de', y0, 'a', y1, 'a', D, 'm; hundido', round(baja, 3), 'PROBLEMS sobresale %d %s' % (len(mal), mal[:8]) if mal else 'ok', flush=True)
