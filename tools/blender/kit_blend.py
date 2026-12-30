"""collects every exported kit GLB into kit.blend (grid layout) and verifies them"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

reset()
man = json.load(open(os.path.join(ROOT, 'public', 'models', 'manifest.json')))
bad = []
x = y = rowh = 0.0
for name, meta in man.items():
    path = os.path.join(MODELS, name + '.glb')
    problems = []
    check_glb(path, problems)
    bad += ['%s: %s' % (name, p) for p in problems]
    if name == 'ship':
        continue
    bpy.ops.import_scene.gltf(filepath=path)
    new = list(bpy.context.selected_objects)
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    w, d = meta['size'][0], meta['size'][2]
    if x + w > 400:
        x, y, rowh = 0.0, y + rowh + 10, 0.0
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
        if not o.parent:
            o.location.x += x + w / 2
            o.location.y += y
        if '_lod1' in o.name:
            o.hide_set(True)
            o.hide_render = True
    x += w + 8
    rowh = max(rowh, d)
    # duplicate materials from each import are folded back onto the slot names
    for o in new:
        if o.type == 'MESH':
            for s in o.material_slots:
                base = s.material.name.split('.')[0]
                if base != s.material.name:
                    s.material = bpy.data.materials[base]
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'kit.blend'), compress=True)
print('PIECE count', len(man), 'CHECKS', 'ok' if not bad else bad)
