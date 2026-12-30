"""Base de las mejoras de La Huida: nodos con nombre que dice qué son, y ayudantes de chatarra.
Nombre de cada nodo: pieza__tamaños__ancla__gesto__k__n. Lo lee src/run/piezas.ts. Espacio de la nave en reposo: x derecha, y adelante, z arriba.
  tamaños: en cuáles se ve (123, 23, 3…) · ancla: b casco, w ala, o punta del ala; con m, repetida en espejo · gesto: cómo se mueve · k: cuánto (n = negativo)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

class Lite(Builder):
    """El kit, más barato: menos lados y sin bisel en lo pequeño."""
    def add(self, verts, faces, slot='metal_painted', mat=None, bevel=0.0, **kw):
        if bevel > 0 and max(max(v[i] for v in verts) - min(v[i] for v in verts) for i in range(3)) < .2:
            bevel = 0
        return super().add(verts, faces, slot, mat=mat, bevel=bevel, **kw)
    def tube(self, pts, radius, slot='metal_plate', sides=8, closed=False, cap=True, **kw):
        rm = max(radius) if isinstance(radius, (list, tuple)) else radius
        return super().tube(pts, radius, slot, sides=3 if rm < .012 else 4 if rm < .022 else min(sides, 6) if rm < .06 else sides, closed=closed, cap=cap, **kw)
    def bolts(self, centers, r, axis=(0, 0, 1), slot='steel'):
        q = Vector(axis).to_track_quat('Z', 'Y')
        for c in centers:
            p = Vector(c)
            self.add([p + q @ Vector((cos(i * pi / 2) * r, sin(i * pi / 2) * r, -.004)) for i in range(4)] + [p + q @ Vector((0, 0, r * .8))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], slot, recalc=False)

# giros de una pieza torneada (eje Z) para que mire adelante (+Y) o atrás (-Y)
ADEL, ATRAS = (-90, 0, 0), (90, 0, 0)

def base(n, giro=0):
    q = Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return q @ Matrix.Rotation(radians(giro), 4, 'Z')

def parche(b, c, n, w, h, slot='rust', giro=0, t=.018):
    """chapa remachada y soldada encima, algo torcida"""
    m = Matrix.Translation(Vector(c)) @ base(n, giro)
    r = b.rng
    p = [(-w/2, -h/2), (w/2 - r.random() * w * .2, -h/2), (w/2, -h/2 + h * .25), (w/2, h/2), (-w/2 + r.random() * w * .25, h/2), (-w/2, h/2 - h * .2)]
    b.add([(x, y, -.02) for x, y in p] + [(x * .96, y * .96, t) for x, y in p], [tuple(range(5, -1, -1)), tuple(range(6, 12))] + [(i, (i+1) % 6, (i+1) % 6 + 6, i + 6) for i in range(6)], slot, mat=m)
    b.bolts([m @ Vector((x * .78, y * .76, t)) for x, y in ((-w/2, -h/2), (w/2, -h/2 * .6), (w/2, h/2), (-w/2, h/2 * .6))], min(w, h) * .055, m.to_3x3() @ Vector((0, 0, 1)))

def cordon(b, pts, r=.016):
    """cordón de soldadura: grumos"""
    pts = [Vector(p) for p in pts]
    out = []
    for a, c in zip(pts, pts[1:]):
        k = max(2, int((c - a).length / .06))
        out += [a.lerp(c, i / k) for i in range(k)]
    out.append(pts[-1])
    b.tube(out, [r * (1.35 if i % 2 else .8) for i in range(len(out))], 'rust', sides=4)

SEG = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', 'A': 'abcefg', 'H': 'bcefg'}
def numero(b, txt, c, n, alto, slot='coral', giro=0):
    """números a plantilla, con los puentes del cartón"""
    m = Matrix.Translation(Vector(c)) @ base(n, giro)
    w, g, h = alto * .5, alto * .15, alto / 2
    x0 = -(len(txt) - 1) * w * .72
    for i, ch in enumerate(txt):
        x = x0 + i * w * 1.44
        S = {'a': (x, h, 1), 'g': (x, 0, 1), 'd': (x, -h, 1), 'f': (x - w/2, h/2, 0), 'b': (x + w/2, h/2, 0), 'e': (x - w/2, -h/2, 0), 'c': (x + w/2, -h/2, 0)}
        for s in SEG[ch]:
            px, py, ho = S[s]
            sx, sy = (w * .72, g) if ho else (g, h * .74)
            q = [(-sx/2, -sy/2), (sx/2, -sy/2), (sx/2, sy/2), (-sx/2, sy/2)]
            b.add([(px + a, py + e, .004) for a, e in q], [(0, 1, 2, 3)], slot, mat=m, recalc=False)

def cable(b, p0, p1, cae=.12, r=.02, slot='rubber', n=6):
    p0, p1 = Vector(p0), Vector(p1)
    b.tube([p0.lerp(p1, i / n) - Vector((0, 0, cae * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, slot)

def aro(b, c, R, r, slot, rot=(0, 0, 0), segs=24, sides=6):
    """rosca fina, torneada"""
    b.lathe([(R + r * cos(2 * pi * i / sides), r * sin(2 * pi * i / sides)) for i in range(sides)], slot, segs, mat=M(c, rot), closed=True)

def franjas(b, p0, p1, w, n=5, h=None):
    """barra a franjas negras y amarillas"""
    p0, p1 = Vector(p0), Vector(p1)
    for i in range(n):
        b.beam(p0.lerp(p1, i / n), p0.lerp(p1, (i + 1) / n), w, 'sandstone' if i % 2 else 'rubber', h=h, bevel=0)

MALLAS, NODOS = {}, []
def nodo(pieza, tam, ancla, gesto, k, fn, pos=(0, 0, 0), rot=(0, 0, 0), esc=1.0, padre=None, ao=.4):
    """fn(b) dibuja alrededor del origen, que es la bisagra. La misma fn se guarda una sola vez aunque salga en muchos nodos."""
    clave = (fn.__name__, getattr(fn, 'v', None))
    if clave not in MALLAS:
        b = Lite(0, sum(ord(c) * (i + 3) for i, c in enumerate(str(clave))) % 9999)
        fn(b)
        o = make_object('m_%d' % len(MALLAS), b.parts, bake_ao(b.parts, 28, dist=ao, strength=1.1))
        MALLAS[clave] = o.data
        problemas = []
        check_parts(b.parts, problemas, str(clave))
        print('PIECE', clave, tri_count(o), 'PROBLEMS' if problemas else '', [str(p)[:160] for p in problemas], flush=True)
        bpy.data.objects.remove(o)
    n = '%s__%s__%s__%s__%s__%d' % (pieza, tam, ancla, gesto, str(int(round(k))).replace('-', 'n'), len(NODOS))
    o = bpy.data.objects.new(n, MALLAS[clave])
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = pos, [radians(a) for a in rot], (esc,) * 3 if isinstance(esc, (int, float)) else esc
    if padre:
        o.parent = padre
    NODOS.append(o)
    return o

def con(fn, **kw):
    """la misma receta con otros valores: otra malla"""
    f = lambda b: fn(b, **kw)
    f.__name__, f.v = fn.__name__, str(sorted(kw.items()))
    return f
