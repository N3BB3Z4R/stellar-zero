"""El atlas de la nave. Parte de los GLB originales (arte/nave), les da UV y normales limpias y saca los mapas de medidas de la malla
(sitio, normal, normal con el canto redondeado, sombra de rincones, clase…) en 32 bits. La pintura la compone después tools/nave_pinta.py, sin Blender.
Uso: blender -b --factory-startup --python nave_hornea.py -- <carpeta de trabajo> uv | <carpeta> mapas <lado>
Nunca toca ship.blend ni ship_v1.py."""
import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

A = sys.argv[sys.argv.index('--') + 1:]; TMP, PASO = A[0], A[1]
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); FUENTE = os.path.join(R, 'arte', 'nave'); SALE = os.path.join(R, 'arte', 'models')
MODELOS = ['ship', 'piloto', 'placas']
CLASE = dict(metal_painted=1, metal_plate=2, steel=3, brass=4, rust=5, rubber=6, fabric=7, glow=8, glow2=8, glass=9, ice=10)
FUERA = {'glow', 'glow2', 'glass'}  # luces y cristal: los pinta el sombreador
OCULTA = 0.004
VIVO = math.radians(62)             # por debajo se alisa: un tubo de seis caras pasa por redondo
os.makedirs(TMP, exist_ok=True)
base = lambda n: n.split('.')[0]
def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mallas(): return [o for o in bpy.context.scene.objects if o.type == 'MESH']

def uv():
    limpia(); de = {}
    for m in MODELOS:
        antes = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(FUENTE, m + '.glb')); de[m] = [o for o in bpy.data.objects if o not in antes]
    O = mallas(); tri0 = sum(len(o.data.polygons) for o in O)
    piezas = {m: {o.name for o in L} for m, L in de.items()}
    for o in O:
        me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(9) < VIVO and base(me.materials[e.link_faces[0].material_index].name) == base(me.materials[e.link_faces[1].material_index].name)
        for f in bm.faces: f.smooth = True
        bm.to_mesh(me); bm.free()
        if me.has_custom_normals: 
            with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]): bpy.ops.mesh.customdata_custom_splitnormals_clear()
        for n in [u.name for u in me.uv_layers]: me.uv_layers.remove(me.uv_layers[n])
        me.uv_layers.new(name='UVMap'); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 80
    tri1 = sum(len(o.data.polygons) for o in O); print('SHIP triángulos', tri0, tri1)
    # cuánto se ve cada cara: lo tapado se lleva pocos puntos
    dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []
    for o in O:
        if o.name in piezas['placas']: continue
        k = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[k + i for i in p.vertices] for p in o.data.polygons]
    T = BVHTree.FromPolygons(V, F); D = []
    for i in range(20): z = 0.15 + 0.85 * (i + .5) / 20; a = i * 2.39996; r = math.sqrt(1 - z * z); D.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
    for o in O:
        me = o.data; M = o.matrix_world; N3 = M.to_3x3(); at = me.attributes.new('visto', 'FLOAT', 'FACE'); L = []
        for p in me.polygons:
            n = (N3 @ p.normal).normalized(); q = Vector((0, 0, 1)).rotation_difference(n); c = M @ p.center; E = [M @ me.vertices[i].co for i in p.vertices]; m = max((e - c).length for e in E); S = [c] + ([c.lerp(e, .8) for e in E] if m > .02 else []) + ([c.lerp((E[i] + E[i - 1]) / 2, .8) for i in range(len(E))] + [c.lerp(e, .4) for e in E] if m > .12 else [])
            v = sorted(sum(T.ray_cast(x + n * 0.004, q @ d, 2.5)[0] is None for d in D) / len(D) for x in S); L.append(v[-1] * .6 + sum(v) / len(v) * .4)
        at.data.foreach_set('value', L)
    # un solo despliegue para todas a la vez
    for o in O:
        o.select_set(True); me = o.data; fu = [base(m.name) in FUERA for m in me.materials]
    bpy.context.view_layer.objects.active = O[0]; bpy.context.scene.tool_settings.use_uv_select_sync = False
    def elige(f):
        for o in O:
            fu = [base(m.name) in FUERA for m in o.data.materials]; a = o.data.attributes['visto'].data
            for p in o.data.polygons: p.select = not fu[p.material_index] and f(a[p.index].value)
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    for f in (lambda v: v <= OCULTA, lambda v: v > OCULTA):
        elige(f); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(float(os.environ.get('ANG', 66))), island_margin=0, area_weight=0.6, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    elige(lambda v: True); bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    nis = 0
    for o in O:
        me = o.data; me.attributes.new('isla', 'FLOAT', 'FACE'); me.attributes.new('eje', 'FLOAT', 'FACE'); fu = [base(m.name) in FUERA for m in me.materials]; cl = [base(m.name) for m in me.materials]; bm = bmesh.new(); bm.from_mesh(me); l = bm.loops.layers.uv.active; vi = bm.faces.layers.float['visto']; bm.faces.ensure_lookup_table(); hecho = set()
        vI = [0.0] * len(me.polygons); vE = [0.0] * len(me.polygons); MW = o.matrix_world.to_3x3(); piloto = o.name in piezas['piloto']; placa = o.name in piezas['placas']
        for f0 in bm.faces:
            if f0.index in hecho or fu[f0.material_index]: continue
            pila, G = [f0], []; hecho.add(f0.index)
            while pila:
                f = pila.pop(); G.append(f)
                for a in f.loops:
                    for b in a.edge.link_loops:
                        g = b.face
                        if g.index in hecho or g is f or fu[g.material_index] or (g[vi] <= OCULTA) != (f0[vi] <= OCULTA): continue
                        if (a[l].uv - b.link_loop_next[l].uv).length < 1e-6 and (a.link_loop_next[l].uv - b[l].uv).length < 1e-6: hecho.add(g.index); pila.append(g)
            ar = sum(f.calc_area() for f in G) + 1e-12; ve = sum(f[vi] * f.calc_area() for f in G) / ar; n = MW @ sum((f.normal * f.calc_area() for f in G), Vector()); n = n.normalized() if n.length > 1e-9 else Vector((0, 0, 1)); nis += 1
            k = 0.07 if ve <= OCULTA else 0.45 + 0.55 * min(1, ve * 2)
            if n.z < -0.45: k *= 0.55
            if cl[G[0].material_index] == 'rubber': k *= 0.7
            if piloto: k *= 1.5
            if placa: k = 0.7
            c = sum((q[l].uv for f in G for q in f.loops), Vector((0, 0))) / sum(len(f.loops) for f in G); e = max(range(3), key=lambda i: abs(n[i]))
            for f in G:
                vI[f.index] = float(nis); vE[f.index] = float({0: 0, 2: 1, 1: 2}[e]) # ejes del juego: x, y (arriba), z
                for q in f.loops: q[l].uv = c + (q[l].uv - c) * k
        bm.to_mesh(me); bm.free(); me.attributes['isla'].data.foreach_set('value', vI); me.attributes['eje'].data.foreach_set('value', vE)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method=os.environ.get('ROT', 'ANY'), scale=True, margin_method=os.environ.get('MM', 'FRACTION'), margin=2.4 / 4096, shape_method=os.environ.get('FORMA', 'CONCAVE')); bpy.ops.object.mode_set(mode='OBJECT')
    ocup = 0
    for o in O:
        me = o.data; me.calc_loop_triangles(); u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); fu = [base(m.name) in FUERA for m in me.materials]
        for p in me.polygons:
            if fu[p.material_index]: u[list(p.loop_indices)] = (0.0005, 0.0005)
        me.uv_layers[0].data.foreach_set('uv', u.ravel()); t = np.array([list(q.loops) for q in me.loop_triangles]); a, b = u[t[:, 1]] - u[t[:, 0]], u[t[:, 2]] - u[t[:, 0]]; ocup += abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2
    print('SHIP islas', nis, 'lleno', round(float(ocup), 3))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TMP, 'nave_uv.blend'))
    for m in MODELOS:
        for o in bpy.data.objects: o.select_set(o.name in piezas[m])
        bpy.ops.export_scene.gltf(filepath=os.path.join(SALE, m + '.glb'), export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_animations=False, export_skins=False, export_morph=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_tangents=False, export_attributes=False)
        print('SHIP', m, os.path.getsize(os.path.join(SALE, m + '.glb')) // 1024, 'KB')

def mapas(lado):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(TMP, 'nave_uv.blend')); O = mallas(); dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene; partes = []
    # una sola malla con todo ya en su sitio, y en cada esquina lo que haga falta
    J = []
    for i, o in enumerate(O):
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); q = bpy.data.objects.new('h%d' % i, me); sc.collection.objects.link(q); partes.append(o.name); n = len(me.loops)
        me.calc_loop_triangles(); u = np.empty(n * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        T, B = np.zeros((n, 3), np.float32), np.zeros((n, 3), np.float32); L = np.array([list(t.loops) for t in me.loop_triangles]); W = np.array([list(t.vertices) for t in me.loop_triangles]); e1, e2 = co[W[:, 1]] - co[W[:, 0]], co[W[:, 2]] - co[W[:, 0]]; d1, d2 = u[L[:, 1]] - u[L[:, 0]], u[L[:, 2]] - u[L[:, 0]]; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; det = np.where(abs(det) < 1e-14, 1e-14, det)[:, None]
        t, b = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det, (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det
        for k in range(3): T[L[:, k]] = t; B[L[:, k]] = b
        for nom, a in (('tx', T), ('bx', B)): me.attributes.new(nom, 'FLOAT_VECTOR', 'CORNER').data.foreach_set('vector', np.clip(a, -1e3, 1e3).ravel())
        cl = [CLASE.get(base(m.name), 2) for m in me.materials]; mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
        me.attributes.new('clase', 'FLOAT', 'FACE').data.foreach_set('value', np.array(cl, np.float32)[mi]); me.attributes.new('parte', 'FLOAT', 'FACE').data.foreach_set('value', np.full(len(mi), i, np.float32)); J.append(q)
    for o in O: bpy.data.objects.remove(o)
    json.dump(partes, open(os.path.join(TMP, 'partes.json'), 'w'))
    mt = bpy.data.materials.new('mide'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(em.outputs[0], out.inputs[0]); img = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = img
    # luces y cristal no tapan ni se hornean
    for q in J: q.data.materials.clear(); q.data.materials.append(mt); q.data.polygons.foreach_set('material_index', np.zeros(len(q.data.polygons), np.int32))
    for o in bpy.data.objects: o.select_set(o in J)
    bpy.context.view_layer.objects.active = J[0]; bpy.ops.object.join(); X = bpy.context.view_layer.objects.active
    sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 0
    P = bpy.context.preferences.addons['cycles'].preferences; hay = ''
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try: P.compute_device_type = t; P.get_devices()
        except Exception: continue
        if any(d.type == t for d in P.devices):
            for d in P.devices: d.use = d.type == t
            sc.cycles.device = 'GPU'; hay = t; break
    print('SHIP con', hay or 'procesador')
    N = nt.nodes.new
    def attr(n): a = N('ShaderNodeAttribute'); a.attribute_name = n; return a
    geo = N('ShaderNodeNewGeometry')
    def bis(r, m=16): b = N('ShaderNodeBevel'); b.samples = m; b.inputs['Radius'].default_value = r; return b.outputs[0]
    def ao(d, dentro=False): a = N('ShaderNodeAmbientOcclusion'); a.samples = 16; a.inside = dentro; a.inputs['Distance'].default_value = d; return a.outputs['AO']
    def junta(*s): c = N('ShaderNodeCombineXYZ'); [nt.links.new(x, c.inputs[i]) for i, x in enumerate(s)]; return c.outputs[0]
    def punto(r): d = N('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; nt.links.new(bis(r), d.inputs[0]); nt.links.new(geo.outputs['Normal'], d.inputs[1]); return d.outputs['Value']
    Q = dict(P=(geo.outputs['Position'], 1), N=(geo.outputs['Normal'], 1), T=(attr('tx').outputs['Vector'], 1), B=(attr('bx').outputs['Vector'], 1), I=(junta(attr('clase').outputs['Fac'], attr('isla').outputs['Fac'], attr('eje').outputs['Fac']), 1), H=(junta(attr('parte').outputs['Fac'], attr('visto').outputs['Fac']), 1),
             R=(bis(0.0085), 48), O=(junta(ao(0.09), ao(0.7), ao(0.014, True)), 24), C=(junta(punto(0.013), ao(0.022), ao(0.03, True)), 24))
    for k in (A[3].split(',') if len(A) > 3 else Q):
        s, m = Q[k]; im = bpy.data.images.new(k, lado, lado, alpha=True, float_buffer=True, is_data=True); im.generated_color = (0, 0, 0, 0); img.image = im; nt.links.new(s, em.inputs[0]); sc.cycles.samples = m
        bpy.ops.object.bake(type='EMIT', margin=0, use_clear=True); a = np.empty(lado * lado * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(lado, lado, 4)[::-1]; np.save(os.path.join(TMP, f'{k}_{lado}.npy'), a[..., :4] if k == 'P' else a[..., :3]); bpy.data.images.remove(im); print('SHIP mapa', k, float(a[..., 3].mean()), flush=True)

uv() if PASO == 'uv' else mapas(int(A[2]))
