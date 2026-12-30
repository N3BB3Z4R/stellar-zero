"""Siluetas de las mejoras en negro, a 64 px, desde la cámara de carrera, sacadas de los modelos (sin navegador).
Uso: uv run --with pillow --with numpy python tools/shots/siluetas.py salida.png [lado=64] [color] [ids…]"""
import json, struct, sys, math
import numpy as np
from PIL import Image, ImageDraw
args = sys.argv[1:]; out = args.pop(0); lado = int(args.pop(0)) if args and args[0].isdigit() else 64; color = 'color' in args; ids = [a for a in args if a != 'color'] or ['turbina', 'salto', 'onda', 'enjambre', 'lanza', 'arco', 'minas', 'drones', 'canon', 'burbuja', 'ariete', 'quillas']
def q2m(q):
    x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def lee(path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20+n]); B = d[28+n:]; R = []
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = {'SCALAR': 1, 'VEC3': 3}[a['type']]; t = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]; return np.frombuffer(B, t, a['count'] * c, o).reshape(-1, c)
    malla = {}
    def geo(k):
        if k not in malla: malla[k] = [(acc(P['attributes']['POSITION']).astype(float), acc(P['indices']).reshape(-1, 3).astype(int), J['materials'][P['material']]['name'].split('.')[0] if 'material' in P else '') for P in J['meshes'][k]['primitives']]
        return malla[k]
    def walk(i, M, nom):
        N = J['nodes'][i]; L = np.eye(4); t = N.get('name', '').split('__'); g = float(t[4].replace('n', '-')) if len(t) > 5 and t[3] in ('ala', 'pavo') else 0; G = q2m([0, math.sin(math.radians(g) / 2), 0, math.cos(math.radians(g) / 2)] if g and t[3] == 'ala' else [0, 0, math.sin(-math.radians(g) / 2), math.cos(math.radians(g) / 2)]); L[:3, :3] = G @ q2m(N.get('rotation', [0, 0, 0, 1])) * np.array(N.get('scale', [1, 1, 1])); L[:3, 3] = N.get('translation', [0, 0, 0]); W = M @ L; nm = N.get('name', '')
        if 'mesh' in N: R.extend((nm, (v @ W[:3, :3].T) + W[:3, 3], f, s) for v, f, s in geo(N['mesh']))
        for c in N.get('children', []): walk(c, W, nm)
    for r in J['scenes'][0]['nodes']: walk(r, np.eye(4), '')
    return R
nave, mej = lee('arte/models/ship.glb'), lee('arte/models/mejoras.glb')
C = {'coral': (190, 60, 40), 'metal_painted': (200, 190, 170), 'sandstone': (220, 160, 40), 'glow': (60, 220, 255), 'glow2': (120, 255, 230), 'snow': (240, 250, 255), 'rust': (130, 70, 40), 'brass': (200, 140, 70), 'rubber': (30, 30, 34), 'steel': (150, 155, 160), 'basalt': (190, 80, 40)}
def dibuja(equipo, W, H, ancho=13.0):
    K = 4; im = Image.new('RGB', (W * K, H * K), (120, 125, 140) if color else 'white'); d = ImageDraw.Draw(im); cam = np.array([0, 4.0, 8.6]); mira = np.array([0, 1.0, 0.0]); F = (mira - cam) / np.linalg.norm(mira - cam); R = np.cross(F, [0, 1, 0]); R /= np.linalg.norm(R); U = np.cross(R, F); foco = W * K / ancho * np.linalg.norm(mira - cam); T = []
    def mete(v, f, s, m):
        if m < 0: v = v * [-1, 1, 1]
        q = v - cam; z = q @ F; p = np.stack([W * K / 2 + q @ R / z * foco, H * K * .62 - q @ U / z * foco], 1); t = v[f]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * m; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; luz = .45 + .55 * np.clip(n @ np.array([.35, .8, .5]), 0, 1)
        for i, a in enumerate(f):
            if color and n[i] @ (t[i, 0] - cam) > 0: continue
            c = C.get(s, (95, 100, 112)); T.append((-z[a].mean(), [tuple(p[k]) for k in a], tuple(int(x * (1 if s.startswith('glow') else luz[i])) for x in c) if color else 0))
    for nm, v, f, s in nave: mete(v, f, s, 1)
    for nm, v, f, s in mej:
        t = nm.split('__')
        if t[0] in equipo and str(equipo[t[0]]) in t[1] and t[3] not in ('fuego', 'raspa'):
            for m in ((1, -1) if t[2].endswith('m') else (1,)): mete(v, f, s, m)
    T.sort(key=lambda q: q[0])
    for _, p, c in T: d.polygon(p, fill=c if color else 'black')
    return im.resize((W, H), Image.LANCZOS)
h = int(lado * .72); S = Image.new('RGB', ((lado + 4) * 3, (h + 4) * len(ids)), (90, 90, 90))
for j, i in enumerate(ids):
    for k in (1, 2, 3): S.paste(dibuja({i: k} if ':' not in i else {a.split(':')[0]: int(a.split(':')[1]) for a in i.split(',')}, lado, h), ((k - 1) * (lado + 4) + 2, j * (h + 4) + 2))
S.save(out)
