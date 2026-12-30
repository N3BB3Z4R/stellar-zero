"""mejoras.glb: las piezas de La Huida, en tres tamaños. sh tools/blender/run.sh pz_mejoras.py [solo a|b|c…] [ver] ; después, node tools/empaqueta.mjs"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pz_base import *
reset()
import pz_a
R = [pz_a.turbina, pz_a.salto, pz_a.onda, pz_a.enjambre]
for m in ('pz_b', 'pz_c', 'pz_d'):
    if os.path.exists(os.path.join(HERE, m + '.py')):
        R += __import__(m).TODAS
for f in R:
    f()
tris = sum(sum(len(p.vertices) - 2 for p in m.polygons) for m in MALLAS.values())
path = os.path.join(MODELS, 'mejoras.glb')
problemas = []
export_glb(path, NODOS)
check_glb(path, problemas)
print('SHIP mallas', len(MALLAS), 'nodos', len(NODOS), 'triangulos', tris, os.path.getsize(path) >> 10, 'KB', 'PROBLEMS' if problemas else 'CHECKS ok', problemas, flush=True)
