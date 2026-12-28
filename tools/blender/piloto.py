"""piloto.glb: quien lleva la nave. Torso, cabeza y brazo que giran por separado y dos colas de bufanda por eslabones.
blender --background --factory-startup --python piloto.py [-- norender]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
from raiders import X, plate, slab

HIP = Vector((0, .24, .70))          # asoma por la parte trasera de la carlinga
CHEST = HIP + Vector((0, .05, .25))
NECK = CHEST + Vector((0, .035, .115))
HEAD = NECK + Vector((0, .02, .135))
SH = CHEST + Vector((-.17, 0, .015))

def ring(c, rx, ry, n=16, tilt=0):
    return [c + Vector((cos(2 * pi * j / n) * rx, sin(2 * pi * j / n) * ry, sin(2 * pi * j / n) * tilt)) for j in range(n)]

def torso(b):
    d = CHEST - HIP
    b.loft([ring(HIP + d * t, rx, ry) for t, rx, ry in ((0, .15, .115), (.35, .15, .11), (.75, .195, .125), (1, .185, .115), (1.2, .12, .09), (1.36, .062, .06))], 'rubber', angle=50, tint=.8)
    # faldón de goma que sella el hueco del cristal
    b.lathe([(.235, -.04), (.245, .0), (.215, .03), (.17, .05), (.15, .03)], 'rubber', 28, mat=M((0, .27, .885), (6, 0, 0), (1, 1.15, 1)))
    b.tube([Vector((cos(a) * .235, .27 + sin(a) * .27, .893 + sin(a) * .028)) for a in [2 * pi * i / 28 for i in range(28)]], .011, 'brass', sides=6, closed=True)
    # hombreras remachadas, arnés y botella de aire a la espalda
    for sg in (1, -1):
        s = CHEST + Vector((sg * .175, 0, .02))
        b.lathe([(.015, -.055), (.075, -.02), (.086, .025), (.05, .07), (0, .078)], 'metal_painted', 18, mat=M(tuple(s), (0, sg * 28, 0)))
        b.tube([HIP + Vector((sg * .09, -.12, .06)), CHEST + Vector((sg * .10, -.118, .0)), CHEST + Vector((sg * .09, -.03, .115)), CHEST + Vector((sg * .07, .11, .03))], .016, 'fabric', sides=6)
    b.lathe([(0, -.13), (.04, -.125), (.048, -.10), (.048, .08), (.036, .11), (.014, .12), (.014, .15), (0, .15)], 'steel', 18, mat=M(tuple(CHEST + Vector((-.045, -.155, -.04)))))
    b.lathe([(0, -.11), (.03, -.105), (.036, -.08), (.036, .06), (.026, .09), (0, .1)], 'brass', 16, mat=M(tuple(CHEST + Vector((.05, -.15, -.04)))))
    b.tube([CHEST + Vector((-.045, -.155, .11)), CHEST + Vector((-.06, -.17, .19)), NECK + Vector((-.075, -.09, .08)), NECK + Vector((-.06, -.02, .06))], .012, 'rubber', sides=8)
    # la bufanda da dos vueltas al cuello
    for k, (r, z, t) in enumerate(((.092, -.012, .028), (.084, .030, .024))):
        b.tube([NECK + Vector((cos(a) * r, sin(a) * r * 1.02 - .005, z + .012 * sin(a * 2 + k) + .015 * sin(a))) for a in [2 * pi * i / 22 for i in range(22)]], [t * (1 + .16 * sin(i * 2.1 + k)) for i in range(22)], 'fabric', sides=10, closed=True)
    b.ico and b.box((.055, .05, .05), tuple(NECK + Vector((.03, -.098, .008))), 'fabric', rot=(20, 15, 10), bevel=.018)

def head(b):
    c = HEAD
    # calota, mentonera y nuca
    prof = [(.03, -.118), (.082, -.112), (.112, -.07), (.128, -.01), (.126, .045), (.104, .098), (.062, .132), (0, .146)]
    b.lathe(prof, 'metal_painted', 32, mat=M(tuple(c), (0, 0, 0), (.94, 1.12, 1)))
    b.box((.13, .09, .07), tuple(c + Vector((0, .115, -.072))), 'metal_painted', rot=(-12, 0, 0), bevel=.022, taper=(.8, .85))
    for i in range(3):
        b.box((.075, .012, .008), tuple(c + Vector((0, .163, -.088 + i * .017))), 'rubber', bevel=.002)
    # visera envolvente y su marco
    R = lambda a, z, r: c + Vector((sin(a) * r * .94, cos(a) * r * 1.12, z))
    rows = []
    for z, r in ((-.038, .133), (-.014, .144), (.018, .146), (.048, .136)):
        rows.append([R(lerp(-1.25, 1.25, i / 18), z - .010 * abs(lerp(-1, 1, i / 18)) ** 2, r) for i in range(19)])
    verts = [p for r in rows for p in r]; n = 19
    b.add(verts, [((r + 1) * n + i, (r + 1) * n + i + 1, r * n + i + 1, r * n + i) for r in range(3) for i in range(n - 1)], 'glass', recalc=False, angle=60)
    rim = rows[0] + [r[-1] for r in rows[1:-1]] + rows[3][::-1] + [r[0] for r in rows[1:-1]][::-1]
    b.tube(rim, .009, 'rubber', sides=8, closed=True)
    # cresta, orejeras, linterna y antena
    b.tube([c + Vector((0, cos(a) * .140, sin(a) * .143 - .001)) for a in [lerp(.30, 1.02, i / 12) * pi for i in range(13)]], [.010 + .012 * sin(pi * i / 12) for i in range(13)], 'metal_plate', sides=8)
    for sg in (1, -1):
        b.lathe([(.0, 0), (.046, 0), (.050, .010), (.040, .024), (.018, .028), (.016, .020), (0, .020)], 'metal_plate', 20, mat=M(tuple(c + Vector((sg * .112, -.008, -.012))), (0, sg * 90, 0)))
        b.lathe([(0, .021), (.012, .023), (0, .028)], 'glow2', 12, mat=M(tuple(c + Vector((sg * .112, -.008, -.012))), (0, sg * 90, 0)))
    b.lathe([(0, -.05), (.018, -.05), (.024, .02), (.028, .035), (.022, .036), (0, .028)], 'brass', 16, mat=M(tuple(c + Vector((.128, .055, .058))), (-90, 0, 0)))
    b.lathe([(0, .0285), (.020, .0355), (0, .037)], 'glow', 14, mat=M(tuple(c + Vector((.128, .055, .058))), (-90, 0, 0)))
    b.rod(c + Vector((-.124, -.03, .01)), c + Vector((-.150, -.10, .215)), .0045, 'steel', 6)
    b.lathe([(0, 0), (.009, .008), (0, .018)], 'glow2', 10, mat=M(tuple(c + Vector((-.150, -.10, .212)))))
    b.bolts([c + Vector((sg * .10, -.075, z)) for sg in (1, -1) for z in (-.05, .045)], .008, axis=(0, -1, .1))
    plate(b, (.085, .05, .010), c + Vector((0, -.139, .025)), (0, -1, .22), X, 'rust', 2, .006)

def arm(b):
    el = SH + Vector((-.075, .02, -.17)); hd = el + Vector((.05, .20, .05))
    b.tube([SH, SH.lerp(el, .5) + Vector((-.012, 0, 0)), el], [.052, .050, .043], 'rubber', sides=12, tint=.8)
    b.tube([el, el.lerp(hd, .5), hd], [.043, .039, .030], 'rubber', sides=12, tint=.8)
    b.tube([el.lerp(hd, .3), el.lerp(hd, .8)], [.046, .040], 'metal_painted', sides=12)
    b.box((.055, .075, .062), tuple(hd + Vector((0, .02, 0))), 'rubber', bevel=.016)
    for i in range(4):
        b.box((.013, .034, .044), tuple(hd + Vector((-.021 + i * .014, .058, -.006))), 'rubber', rot=(-30, 0, 0), bevel=.005)

LINK, NL = .15, 6
def tail(side):
    root = NECK + Vector((.035 if side > 0 else -.02, -.10, .02 if side > 0 else -.005))
    def link(i):
        def run(b):
            y0, y1, n = 0, -LINK * 1.10, 6
            w0, w1 = lerp(.050, .092, i / NL), lerp(.050, .092, (i + 1) / NL)
            V_, F = [], []
            for r in range(4):
                t = r / 3; w = lerp(w0, w1, t)
                for k in range(n + 1):
                    u = k / n * 2 - 1; tat = (-.035 if k % 2 else .02) * t if i == NL - 1 else 0
                    V_.append(root + Vector((u * w, -LINK * i + lerp(y0, y1, t) + tat, .010 * sin(u * 5 + side) + .006 * (1 - u * u))))
            for r in range(3):
                for k in range(n):
                    a = r * (n + 1) + k; F.append((a, a + n + 1, a + n + 2, a + 1))
            m = len(V_); V2 = V_ + [v + Vector((0, 0, -.007)) for v in V_]
            b.add(V2, F + [tuple(m + q for q in reversed(f)) for f in F], 'fabric', recalc=False, angle=60)
        return run
    return root, [link(i) for i in range(NL)]

def make(fn, seed):
    b = Builder(0, seed); fn(b); return b.parts

reset()
groups, piv, par = {}, {}, {}
groups['pil_body'], piv['pil_body'], par['pil_body'] = make(torso, 1), HIP, None
groups['pil_head'], piv['pil_head'], par['pil_head'] = make(head, 2), NECK + Vector((0, 0, .03)), 'pil_body'
groups['pil_arm'], piv['pil_arm'], par['pil_arm'] = make(arm, 3), SH, 'pil_body'
for nm, sd in (('A', 1), ('B', -1)):
    root, links = tail(sd)
    for i, f in enumerate(links):
        k = 'pil_tela%s_%d' % (nm, i + 1)
        groups[k], piv[k], par[k] = make(f, 4 + i), root + Vector((0, -LINK * i, 0)), ('pil_tela%s_%d' % (nm, i) if i else 'pil_body')
allp = [p for g in groups.values() for p in g]
ao = bake_ao(allp, 40, dist=.22, strength=1.1)
DZ = Vector((0, 0, .0638))
objs, k0 = {}, 0
for n, g in groups.items():
    for p in g:
        p.v = [q + DZ for q in p.v]
    objs[n] = make_object(n, g, ao[k0:k0 + len(g)], piv[n] + DZ, parent=objs.get(par[n]))
    k0 += len(g)
problems = []
path = os.path.join(MODELS, 'piloto.glb')
export_glb(path, list(objs.values()))
check_glb(path, problems)
print('PIECE piloto tris', sum(tri_count(o) for o in objs.values()), 'PROBLEMS' if problems else 'CHECKS ok', problems, flush=True)
if 'norender' not in sys.argv:
    add_vcol_preview(); setup_render(700, 24, 8)
    for tag, d in (('rear', (.35, -1, .45)), ('quarter', (.9, .8, .35))):
        render(os.path.join(PREV, 'piloto_%s.png' % tag), (0, -.05, 1.0), .62, d, 60)
