"""El arma de cada caudillo (pieza_6 de jefe_<n>.glb) reducida a trofeo: 1.500 triángulos y 2 m, colgada del origen. Sale trofeos.glb con trofeo_0 … trofeo_12.
El caudillo que aún no tenga modelo se salta sin más: al llegar el suyo, volver a lanzarla (`run.sh trofeos.py`, y `norender` para no pintar la lámina)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from math import radians
import bpy
from mathutils import Matrix, Vector
from glb_color import a_16_bits
from kit import MODELS, check_glb, decimate_to, export_glb, material, reset, tri_count

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TOPE, LADO, HASTA = 1500, 2.0, 14
# giro en grados (x, y, z) para que cuelgue de donde se agarra, si no lo hace ya; +Z arriba. Los once primeros ya cuelgan
GIRO = {}
# ejes que se exageran al reducir: a este tamaño lo fino desaparece
GORDO = {}

def piezas_de(n):
    path = os.path.join(MODELS, 'jefe_%d.glb' % n)
    if not os.path.exists(path):
        return None
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    bpy.context.view_layer.update()
    suyas = []
    for o in nuevos:
        q = o
        while q and not q.name.startswith('pieza_6'):
            q = q.parent
        if q and o.type == 'MESH':
            suyas.append(o)
    for o in suyas:
        m = o.matrix_world.copy()
        o.parent = None
        o.data.transform(m)
        o.matrix_world = Matrix.Identity(4)
    for o in nuevos:
        if o not in suyas:
            bpy.data.objects.remove(o)
    return suyas

def color(me):
    """sombra, desgaste y tono, por vértice y con el nombre que espera el exportador del kit"""
    a = me.color_attributes[0]
    n = len(me.vertices)
    suma, veces = [[0.0] * 4 for _ in range(n)], [0] * n
    de = [l.vertex_index for l in me.loops] if a.domain == 'CORNER' else range(n)
    for i, v in enumerate(de):
        for k in range(4):
            suma[v][k] += a.data[i].color[k]
        veces[v] += 1
    for q in list(me.color_attributes):
        me.color_attributes.remove(q)
    c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', [(s / max(1, m) if k < 3 else 1.0) for q, m in zip(suma, veces) for k, s in enumerate(q)])
    me.color_attributes.active_color_index = 0
    me.color_attributes.render_color_index = 0

def hace(n):
    l = piezas_de(n)
    if not l:
        print('PIECE trofeo_%d sin modelo todavía' % n, flush=True)
        return None
    for o in bpy.data.objects:
        o.select_set(False)
    for o in l:
        # el mismo nombre de superficie que el juego, sin el .001 del importador
        for s in o.material_slots:
            s.material = material(s.material.name.split('.')[0])
        o.select_set(True)
    bpy.context.view_layer.objects.active = l[0]
    if len(l) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = 'trofeo_%d' % n
    o.data.name = o.name
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    color(o.data)
    crudo = tri_count(o)
    decimate_to(o, TOPE)
    g = GIRO.get(n, (0, 0, 0))
    o.data.transform(Matrix.Rotation(radians(g[2]), 4, 'Z') @ Matrix.Rotation(radians(g[1]), 4, 'Y') @ Matrix.Rotation(radians(g[0]), 4, 'X') @ Matrix.Diagonal((*GORDO.get(n, (1, 1, 1)), 1)))
    V = [v.co for v in o.data.vertices]
    lo = Vector([min(v[i] for v in V) for i in range(3)]); hi = Vector([max(v[i] for v in V) for i in range(3)])
    k = LADO / max(hi - lo)
    # el origen es la argolla: el punto más alto, en el centro
    o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z))))
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=radians(38))
    m = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); m.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    d = (hi - lo) * k
    print('PIECE trofeo_%d' % n, crudo, '->', tri_count(o), 'medidas', tuple(round(x, 2) for x in d), flush=True)
    return o

reset()
objs = [o for o in map(hace, range(HASTA)) if o]
path = os.path.join(MODELS, 'trofeos.glb')
problemas = []
export_glb(path, objs)
a_16_bits(path)
check_glb(path, problemas)
problemas = [p for p in problemas if p != 'bad slot lava']  # lo usan los caudillos; el juego lo tiene
print('SHIP trofeos', len(objs), os.path.getsize(path) >> 10, 'KB', 'PROBLEMS' if problemas else 'CHECKS ok', problemas, flush=True)

if 'norender' not in args:
    from kit import PREV, add_vcol_preview, render, setup_render
    setup_render(1500)
    bpy.context.scene.render.resolution_y = 700
    for i, o in enumerate(objs):
        o.location = ((i % 7) * 2.4, 0, -(i // 7) * 2.6)
    add_vcol_preview()
    render(os.path.join(PREV, 'trofeos.png'), Vector((7.2, 0, -2.3)), 8.6, (.25, -1, .3))
