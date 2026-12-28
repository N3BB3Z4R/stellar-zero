"""Raider gangs: flyers, hound, urchin, war rig, gunner and debris. Nose +Y here -> glTF -Z.
blender --background --factory-startup --python bandas.py [-- names] [norender]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
from raiders import (UP, X, Y, mat_at, slab, led, rivet, plate, cone, pipe, disc, repulsor, person, engine, gun)

MARK = {}

def mark(name, p):
    MARK[name] = Vector(p)

# ------------------------------------------------------------ helpers
def ring8(y, w, z0, z1, x=0.0, c=.35):
    """octagonal hull section: half width w, bottom z0, top z1"""
    h = z1 - z0
    return [Vector((x + u, y, v)) for u, v in ((-w * (1 - c), z0), (w * (1 - c), z0), (w, z0 + h * c), (w, z1 - h * c),
                                               (w * (1 - c), z1), (-w * (1 - c), z1), (-w, z1 - h * c), (-w, z0 + h * c))]

def along(p, d):
    """matrix with +Z along d at p"""
    return Matrix.Translation(Vector(p)) @ Vector(d).normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()

def ribbon(b, pts, widths, side=(1, 0, 0), th=.014, slot='fabric'):
    """cloth strip with thickness"""
    P = [Vector(p) for p in pts]
    s = Vector(side).normalized()
    rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        n = t.cross(s).normalized() * th / 2
        w = s * widths[i] / 2
        rings.append([p - w - n, p + w - n, p + w + n, p - w + n])
    b.loft(rings, slot, angle=50)

def rag(b, p, d, length, w, side=(1, 0, 0), droop=.18, n=5, phase=0.0, slot='fabric'):
    """tattered streamer from p going along d"""
    p, d, s = Vector(p), Vector(d).normalized(), Vector(side).normalized()
    nrm = d.cross(s).normalized()
    pts = [p + d * length * i / n + nrm * sin(i * 1.7 + phase) * length * .05 * (i > 0) + Vector((0, 0, -droop * (i / n) ** 2)) for i in range(n + 1)]
    pts = [q + s * (w * .18 * sin(i * 2.6 + phase) if i else 0) for i, q in enumerate(pts)]
    ws = [w * (1 - .55 * i / n) * (1.0 if i % 2 == 0 else .72) for i in range(n + 1)]
    ws[-1] = w * .12
    ribbon(b, pts, ws, s, .014, slot)

def chain(b, p0, p1, sag=0.0, L=.22, r=.022, slot='steel'):
    p0, p1 = Vector(p0), Vector(p1)
    fine = [p0.lerp(p1, i / 60) + Vector((0, 0, -sag * 4 * (i / 60) * (1 - i / 60))) for i in range(61)]
    acc = [0.0]
    for i in range(60):
        acc.append(acc[-1] + (fine[i + 1] - fine[i]).length)
    n = max(1, int(math.ceil(acc[-1] / (L * .68))))
    def at(d):
        d = max(0, min(acc[-1], d))
        for i in range(60):
            if acc[i + 1] >= d:
                return fine[i].lerp(fine[i + 1], (d - acc[i]) / max(1e-6, acc[i + 1] - acc[i]))
        return fine[-1]
    for k in range(n):
        a, c = at(acc[-1] * k / n), at(acc[-1] * (k + 1) / n)
        t = (c - a).normalized()
        u = t.orthogonal().normalized()
        if k % 2:
            u = t.cross(u)
        m = (a + c) / 2
        hl = acc[-1] / n * .72
        b.tube([m + t * cos(j * pi / 3) * hl + u * sin(j * pi / 3) * L * .26 for j in range(6)], r, slot, sides=4, closed=True)

def horn(b, pts, r, slot='steel', sides=8, collar='brass'):
    pts = [Vector(p) for p in pts]
    n = len(pts)
    b.tube(pts, [r * (1 - i / (n - 1)) + .006 * (i / (n - 1)) for i in range(n)], slot, sides=sides)
    if collar:
        d = (pts[1] - pts[0]).normalized()
        b.rod(pts[0] - d * r * .4, pts[0] + d * r * .7, r * 1.22, collar, sides)

def skull(b, p, s, d=(0, 1, 0), eyes=None, jaw=True, slot='metal_painted', segs=12):
    """scrap/bone skull facing d, about .5*s tall"""
    d = Vector(d).normalized()
    x = d.cross(UP).normalized()
    z = x.cross(d)
    R = Matrix((x, d, z)).transposed().to_4x4()
    m = Matrix.Translation(Vector(p)) @ R @ Matrix.Diagonal((s, s, s, 1))
    b.lathe([(0, -.14), (.15, -.12), (.23, .0), (.22, .12), (.13, .21), (0, .24)], slot, segs, mat=m, angle=40)
    b.box((.26 * s, .14 * s, .18 * s), tuple(m @ Vector((0, .12, -.12))), slot, rot=tuple(math.degrees(a) for a in R.to_euler()), taper=(1.3, 1.1), bevel=.025 * s)
    for sg in (1, -1):
        c = m @ Vector((sg * .10, .19, .03))
        b.lathe([(.075 * s, -.05 * s), (.068 * s, .035 * s), (.04 * s, .05 * s)], 'rubber', 8, mat=along(c, d))
        if eyes:
            b.lathe([(.042 * s, 0), (.03 * s, .022 * s), (0, .03 * s)], eyes, 8, mat=along(c + d * .046 * s, d))
    if jaw:
        for i in range(5):
            cone_ = m @ Vector(((i - 2) * .05, .175, -.19))
            b.rod(cone_, cone_ - z * .085 * s, .022 * s, 'steel', 4, r2=.003)
        b.box((.25 * s, .09 * s, .07 * s), tuple(m @ Vector((0, .13, -.33))), slot, rot=tuple(math.degrees(a) for a in R.to_euler()), bevel=.015 * s)
        for sg in (1, -1):
            b.rod(m @ Vector((sg * .12, .10, -.12)), m @ Vector((sg * .12, .12, -.32)), .022 * s, 'steel', 6)

def head_of(hip, lean, s):
    h = Vector(hip)
    chest = h + Vector((0, .42 * lean, .50 - .12 * lean)) * s
    return chest + Vector((0, .16 * lean + .03, .29)) * s

def neck(b, hip, lean, s):
    h = Vector(hip)
    b.rod(h + Vector((0, .42 * lean, .50 - .12 * lean)) * s, head_of(hip, lean, s), .065 * s, 'rubber', 8)

def goggles(b, h, s):
    for sg in (1, -1):
        c = h + Vector((sg * .066, .168, .028)) * s
        b.tube([c + Vector((cos(a) * .048, 0, sin(a) * .048)) * s for a in [j * pi / 5 for j in range(10)]], .014 * s, 'brass', sides=5, closed=True)
        b.lathe([(.048 * s, -.02 * s), (.04 * s, .006 * s), (0, .014 * s)], 'glass', 10, mat=along(c, Y))
    b.tube([h + Vector((sin(a) * .162, cos(a) * .17, .03)) * s for a in [-pi * .8, -pi * .5, -pi * .22, 0, pi * .22, pi * .5, pi * .8]], .012 * s, 'rubber', sides=5)

def scarf(b, h, s, length, rise=.0, n=6):
    b.tube([h + Vector((cos(a) * .115, sin(a) * .11 - .01, -.15)) * s for a in [j * pi / 6 for j in range(12)]], .042 * s, 'fabric', sides=7, closed=True)
    for k, sg in enumerate((1, -1)):
        rag(b, h + Vector((sg * .06, -.09, -.15)) * s, (sg * .22, -1, rise - .1 * k), length * (1 - .25 * k) * s, .14 * s, (1, 0, sg * .5), .1 * s, n, k * 2.1)

# ------------------------------------------------------------ wasp
def wasp(b):
    # thorax fuselage and head
    b.loft([ring8(-.62, .15, -.08, .20), ring8(-.20, .24, -.20, .26), ring8(.45, .19, -.16, .24), ring8(.85, .12, -.10, .18),
            ring8(1.02, .15, -.14, .22), ring8(1.20, .08, -.08, .12)], 'metal_plate', angle=30)
    plate(b, (.55, .26, .035), (0, .40, .236), (0, .08, 1), Y, 'rust', 3, .012)
    for sg in (1, -1):
        p = Vector((sg * .135, 1.09, .10))
        d = Vector((sg * .5, 1, .12)).normalized()
        m = along(p, d)
        b.lathe([(.07, -.10), (.125, -.01), (.125, .06), (.10, .065), (.092, .04)], 'rust', 16, mat=m)
        b.lathe([(.092, .04), (.066, .085), (0, .10)], 'glow2', 14, mat=m)
        b.tube([m @ Vector((-.10, 0, .075)), m @ Vector((0, 0, .112)), m @ Vector((.10, 0, .075))], .009, 'rubber', sides=5)
        horn(b, [(sg * .07, .98, .18), (sg * .22, 1.10, .42), (sg * .40, 1.02, .55), (sg * .55, .82, .58)], .022, 'steel', 6)
    # stinger lance / gun
    b.rod((0, 1.05, -.06), (0, 1.52, -.08), .048, 'steel', 10)
    b.rod((0, 1.46, -.08), (0, 1.82, -.09), .028, 'steel', 8)
    cone(b, (0, 1.80, -.09), Y, .045, .26)
    for y in (1.20, 1.31, 1.42):
        b.rod((0, y, -.066), (0, y + .06, -.066), .082, 'brass', 10)
    for sg in (1, -1):
        horn(b, [(sg * .02, 1.68, -.088), (sg * .10, 1.60, -.088), (sg * .14, 1.46, -.088)], .022, 'steel', 6, None)
        pipe(b, [(sg * .12, .55, -.12), (sg * .16, .95, -.20), (sg * .05, 1.22, -.08)], .022, 'rubber')
    b.box((.16, .42, .14), (0, .88, -.15), 'rust', bevel=.02)
    b.box((.20, .24, .20), (0, .46, -.20), 'metal_painted', bevel=.035)
    mark('gun_tip', (0, 2.06, -.09))
    # abdomen turbine: oversized, striped, with exposed ring
    T = (0, -.98, .0)
    tm = along(T, -Y)
    b.lathe([(.20, -.46), (.33, -.34), (.35, -.20)], 'metal_plate', 24, mat=tm)
    b.lathe([(.35, -.20), (.385, -.18), (.39, -.04), (.355, -.02)], 'brass', 24, mat=tm)
    b.lathe([(.355, -.02), (.345, .03), (.34, .12)], 'rubber', 24, mat=tm)
    b.lathe([(.34, .12), (.375, .14), (.36, .27), (.325, .29)], 'brass', 24, mat=tm)
    b.lathe([(.325, .29), (.30, .34), (.29, .46), (.235, .46), (.215, .34)], 'rust', 24, mat=tm)
    b.lathe([(.215, .34), (.14, .37), (0, .38)], 'glow', 20, mat=tm)
    b.lathe([(.07, .36), (.05, .52), (0, .62)], 'steel', 10, mat=tm)
    # exposed ring with blades
    b.lathe([(.42, .50), (.50, .50), (.515, .58), (.42, .60)], 'steel', 28, mat=tm, closed=True)
    b.lathe([(.405, .535), (.425, .535), (.425, .565), (.405, .565)], 'glow', 28, mat=tm, closed=True)
    for k in range(8):
        a = k * pi / 4 + pi / 8
        u = Vector((cos(a), 0, sin(a)))
        b.beam(Vector(T) + u * .26 + Vector((0, -.34, 0)), Vector(T) + u * .45 + Vector((0, -.55, 0)), .05, 'metal_plate', h=.025, bevel=0)
    mark('nozzle', (0, -1.55, 0))
    b.lathe([(.20, -.46), (.235, -.50), (.17, -.56)], 'rubber', 20, mat=tm)
    pipe(b, [(.26, -.62, .24), (.30, -.95, .34), (.20, -1.38, .28)], .04, 'steel', clamps=2)
    pipe(b, [(-.28, -.62, -.18), (-.36, -1.0, -.20), (-.20, -1.40, -.20)], .048, 'rust', clamps=2)
    # tail fin
    b.prism([(-1.55, .28), (-1.95, .80), (-1.70, .78), (-1.20, .34)], .03, 'rust', mat=Matrix.Rotation(pi / 2, 4, 'Z'))
    b.rod((0, -1.56, .25), (0, -1.35, .33), .03, 'steel', 6)
    rag(b, (0, -1.86, .76), (0, -1, -.05), .14, .12, (0, 0, 1), .05)
    # swept stub wings and repulsor pods
    for sg in (1, -1):
        def wing(x, y, z, c, t):
            return [Vector((sg * x, y + c * u, z + t * v)) for u, v in ((.5, 0), (.2, .5), (-.35, .4), (-.5, 0), (-.35, -.4), (.2, -.5))]
        b.loft([wing(.14, .08, .04, .56, .11), wing(.62, -.22, .12, .40, .075), wing(1.05, -.50, .17, .28, .06)], 'rust' if sg > 0 else 'metal_painted', angle=30)
        b.rod((sg * .20, .34, .02), (sg * 1.06, -.38, .17), .034, 'steel', 8)
        b.rod((sg * .20, -.55, -.08), (sg * .85, -.44, .11), .028, 'brass', 8)
        plate(b, (.26, .18, .025), (sg * .55, -.18, .165), (-sg * .1, 0, 1), (sg * .8, -.5, 0), 'metal_plate', 2, .01)
        P = Vector((sg * 1.11, -.53, .14))
        pm = Matrix.Translation(P)
        b.lathe([(0, .25), (.09, .21), (.17, .09), (.19, .0), (.17, -.07), (.135, -.10)], 'metal_plate', 16, mat=pm)
        b.lathe([(.19, -.02), (.205, .0), (.205, .05), (.18, .07)], 'brass', 16, mat=pm)
        b.lathe([(.135, -.095), (.09, -.135), (0, -.15)], 'glow', 16, mat=pm)
        cone(b, P + Vector((sg * .15, -.03, .02)), (sg, -.45, .15), .03, .22)
        led(b, P + Vector((0, .165, .07)), (0, 1, .4), X, .05, .03, 'glow2')
        rag(b, P + Vector((0, -.14, .0)), (sg * .08, -1, -.02), .30, .09, (1, 0, 0), .06, 4, sg)
        mark('pod_%s' % ('r' if sg > 0 else 'l'), P + Vector((0, 0, -.14)))
        # folded insect legs (skids)
        pipe(b, [(sg * .16, .55, -.10), (sg * .46, .74, -.02), (sg * .50, .55, -.42), (sg * .46, .22, -.50)], .026, 'steel', smooth=False)
        pipe(b, [(sg * .18, -.35, -.12), (sg * .50, -.42, -.02), (sg * .56, -.78, -.40), (sg * .52, -1.10, -.50)], .030, 'steel', smooth=False)
    # pilot lying forward
    hip, lean, s = (0, -.50, .34), 1.75, .84
    person(b, hip, lean=lean, s=s, cape=False, hands=[(-.22, .72, .34), (.22, .72, .34)], legs=False)
    for sg in (1, -1):
        knee = Vector((sg * .30, -.72, .22))
        foot = Vector((sg * .34, -1.18, .36))
        b.tube([Vector(hip) + Vector((sg * .09, .03, 0)), knee, foot], [.09, .07, .055], 'fabric', sides=8)
        b.box((.11, .18, .13), tuple(foot + Vector((0, -.05, .0))), 'rubber', bevel=.02)
        b.rod(foot, (sg * .24, -1.14, .18), .028, 'steel', 6)
        b.rod((sg * .08, .73, .12), (sg * .27, .72, .34), .026, 'steel', 6)
        b.rod((sg * .16, .72, .34), (sg * .34, .70, .34), .034, 'rubber', 8)
    b.box((.26, .42, .10), (0, -.42, .26), 'rubber', bevel=.04)
    h = head_of(hip, lean, s)
    goggles(b, h, s)
    neck(b, hip, lean, s)
    scarf(b, h, s, .95, .12)

# ------------------------------------------------------------ vulture
VFAN = (3.22, .05, .34)

def vulture(b):
    # hunched hull
    b.loft([ring8(-1.75, .28, .05, .62), ring8(-1.15, .66, -.25, 1.18), ring8(-.55, .78, -.42, 1.05), ring8(-.35, .76, -.45, .42),
            ring8(.85, .72, -.45, .38), ring8(1.20, .60, -.38, .60), ring8(1.75, .34, -.26, .46), ring8(2.05, .20, -.16, .30)], 'metal_plate', angle=28)
    # humped armour back
    for i, (y, z, w, sl) in enumerate(((-.62, 1.15, 1.05, 'rust'), (-1.02, 1.26, 1.20, 'metal_painted'), (-1.45, 1.02, .92, 'rust'))):
        plate(b, (w, .52, .06), (0, y, z), (0, (.35, -.05, -.55)[i], 1), X, sl, 4, .024)
    for i in range(4):
        y = -.55 - i * .30
        cone(b, (0, y, (1.20, 1.30, 1.22, .98)[i]), (0, -.45, 1), .05, .38)
    for sg in (1, -1):
        plate(b, (1.0, .55, .05), (sg * .77, -.95, .48), (sg, 0, .35), Y, 'rust' if sg > 0 else 'metal_painted', 4, .022)
        plate(b, (.95, .40, .05), (sg * .74, .40, .0), (sg, 0, .1), Y, 'metal_painted' if sg > 0 else 'rust', 4, .022)
        for y in (.05, .45, .85):
            led(b, (sg * .775, y, .02), (sg, 0, .1), Y, .14, .04, 'glow2' if y == .45 else 'glow')
        # cockpit rim
        pipe(b, [(sg * .66, -.45, .72), (sg * .71, .10, .37), (sg * .68, .80, .35), (sg * .45, 1.25, .54)], .05, 'steel', clamps=2)
    plate(b, (.66, .34, .04), (0, 1.22, .63), (0, .75, .65), X, 'rust', 3, .016)
    for x in (-.2, 0, .2):
        b.rod((x, 1.28, .52), (x, 1.12, .82), .014, 'steel', 6)
    # neck and vulture skull head
    pipe(b, [(0, 1.95, .12), (0, 2.45, .28), (0, 2.80, .12), (0, 2.98, -.05)], .14, 'rust', 10)
    for k in range(4):
        q = ((0, 2.20, .23), (0, 2.45, .28), (0, 2.66, .22), (0, 2.82, .11))[k]
        b.lathe([(.14, -.035), (.20, -.02), (.20, .02), (.14, .035)], 'metal_plate', 10, mat=along(q, ((0, 1, .25), (0, 1, 0), (0, 1, -.5), (0, .7, -.7))[k]))
    skull(b, (0, 3.02, -.04), 1.15, (0, 1, -.18), 'glow2', jaw=False, segs=14)
    horn(b, [(0, 3.20, .0), (0, 3.50, -.04), (0, 3.66, -.22), (0, 3.62, -.46)], .13, 'steel', 8, None)
    horn(b, [(0, 3.10, -.22), (0, 3.34, -.34), (0, 3.45, -.33)], .07, 'brass', 6, None)
    for sg in (1, -1):
        horn(b, [(sg * .18, 2.98, .12), (sg * .48, 2.88, .36), (sg * .66, 2.98, .60), (sg * .62, 3.18, .76)], .07, 'metal_painted')
    # outriggers and fan ducts
    fx, fy, fz = VFAN
    for sg in (1, -1):
        c = Vector((sg * fx, fy, fz))
        m = Matrix.Translation(c)
        b.lathe([(1.08, -.22), (1.16, -.30), (1.30, -.14), (1.31, .12), (1.20, .26), (1.09, .22), (1.07, .0)], 'metal_painted' if sg < 0 else 'rust', 30, mat=m, closed=True, angle=35)
        b.lathe([(1.30, -.05), (1.345, -.03), (1.345, .05), (1.30, .07)], 'metal_plate', 30, mat=m, closed=True)
        for k in range(10):
            a = k * pi / 5 + .2
            u = Vector((cos(a), sin(a), 0))
            slab(b, c + u * 1.305 + Vector((0, 0, .0)), u, (-u.y, u.x, 0), (.34, .24, .045), ('rust', 'metal_plate', 'steel')[k % 3])
            if k % 2 == 0:
                led(b, c + u * 1.20 + Vector((0, 0, .25)), (u.x * .25, u.y * .25, 1), (-u.y, u.x, 0), .16, .045, 'glow' if k % 4 else 'glow2')
        # stator below the rotor plane, with motor
        for k in range(3):
            a = k * 2 * pi / 3 + pi / 2
            b.beam(c + Vector((0, 0, -.20)), c + Vector((cos(a) * 1.12, sin(a) * 1.12, -.20)), .09, 'steel', h=.06)
        b.lathe([(0, -.52), (.14, -.46), (.22, -.30), (.22, -.14), (.10, -.11), (0, -.11)], 'metal_plate', 16, mat=m)
        b.lathe([(.12, -.50), (.08, -.55), (0, -.56)], 'glow', 12, mat=m)
        b.truss((sg * .60, -.55, .30), (sg * (fx - 1.18), -.20, .30), .34, 'rust', chord=.07, bays=3)
        b.beam((sg * .60, .60, -.05), (sg * (fx - 1.14), .38, .20), .14, 'metal_plate')
        pipe(b, [(sg * .7, -1.0, .75), (sg * 1.4, -.65, .72), (sg * 2.05, -.25, .45)], .045, 'rubber', clamps=3)
        for y in (-.62, .52):
            cone(b, c + Vector((sg * sqrt(1.31 ** 2 - y * y), y, 0)), (sg, y * .5, .1), .06, .34 if y < 0 else .28)
        chain(b, c + Vector((sg * .55, -1.19, -.12)), c + Vector((-sg * .40, -1.24, -.14)), .42, .17, .016)
        skull(b, c + Vector((sg * .10, -1.34, -.56)), .62, (0, -1, 0), None, segs=10)
        rag(b, c + Vector((sg * .55, -1.20, -.12)), (sg * .1, -1, -.2), 1.1, .30, (1, 0, 0), .35, 6, sg * 1.3)
        mark('duct_%s' % ('r' if sg > 0 else 'l'), c)
    # pilot
    hip = (0, -.10, .34)
    person(b, hip, lean=.85, s=.95, cape=False, hands=[(-.26, .80, .72), (.26, .80, .72)], legs=False)
    h = head_of(hip, .85, .95)
    goggles(b, h, .95)
    neck(b, hip, .85, .95)
    scarf(b, h, .95, 1.4, .18)
    for sg in (1, -1):
        b.rod((sg * .26, .86, .36), (sg * .26, .78, .76), .032, 'steel', 8)
        b.tube([(sg * .12, -.05, .38), (sg * .28, .40, .50), (sg * .28, .72, .36)], [.10, .08, .06], 'fabric', sides=8)
    b.box((.46, .16, .58), (0, -.36, .58), 'rubber', rot=(10, 0, 0), bevel=.05)
    # belly searchlight
    S = Vector((0, 1.45, -.72))
    d = Vector((0, 1, -.42)).normalized()
    m = along(S, d)
    b.lathe([(0, -.34), (.18, -.30), (.34, -.08), (.37, .16), (.32, .19), (.29, .12)], 'metal_plate', 24, mat=m)
    b.lathe([(.35, .08), (.405, .10), (.405, .17), (.36, .20)], 'brass', 24, mat=m, closed=True)
    b.lathe([(.29, .11), (.18, .18), (0, .21)], 'glow', 20, mat=m)
    for k in (-.14, .14):
        b.tube([m @ Vector((k, -.30, .19)), m @ Vector((k, 0, .25)), m @ Vector((k, .30, .19))], .016, 'steel', sides=5)
    for sg in (1, -1):
        pipe(b, [S + Vector((sg * .37, 0, 0)), S + Vector((sg * .44, 0, .24)), Vector((sg * .26, 1.38, -.24))], .04, 'steel', smooth=False)
        b.rod(S + Vector((sg * .33, 0, 0)), S + Vector((sg * .46, 0, 0)), .07, 'rust', 8)
    mark('searchlight', S + d * .21)
    # mine rack
    b.beam((0, -1.55, -.60), (0, .75, -.66), .16, 'rust')
    for y in (-1.15, -.45, .45):
        b.rod((0, y, -.30 if y > -1 else -.10), (0, y, -.66), .06, 'steel', 8)
    for i, y in enumerate((-1.45, -.82, -.19, .50)):
        x = .10 if i % 2 else -.10
        c = Vector((x * 1.6, y, -1.14))
        b.rod((0, y, -.64), c + Vector((0, 0, .24)), .025, 'steel', 6)
        b.lathe([(0, -.26), (.15, -.22), (.25, -.06), (.255, .06), (.15, .22), (.07, .25), (0, .26)], 'metal_painted' if i % 2 else 'rust', 14, mat=Matrix.Translation(c), angle=45)
        b.lathe([(.26, -.035), (.28, -.02), (.28, .02), (.26, .035)], 'metal_plate', 14, mat=Matrix.Translation(c))
        for k in range(6):
            a = k * pi / 3 + i
            cone(b, c + Vector((cos(a) * .255, sin(a) * .255, 0)), (cos(a), sin(a), 0), .028, .10)
        cone(b, c + Vector((0, 0, -.24)), (0, 0, -1), .03, .10)
        led(b, c + Vector((.185 if x > 0 else -.185, 0, .165)), (1 if x > 0 else -1, 0, 1), Y, .06, .045, 'glow2')
    mark('mine_rack', (0, -.47, -1.14))
    # tail: boom, V fins, rags, trophies
    b.truss((0, -1.55, .35), (0, -2.95, .52), .30, 'metal_plate', chord=.075, bays=3)
    pipe(b, [(0, -1.45, .75), (0, -2.3, .82), (0, -3.0, .58)], .06, 'rust', clamps=2)
    for sg in (1, -1):
        def fin(x, y, z, c, t):
            return [Vector((sg * x, y + c * u, z + t * v)) for u, v in ((.5, 0), (.1, .5), (-.5, 0), (.1, -.5))]
        b.loft([fin(.08, -2.80, .50, .72, .09), fin(1.05, -3.18, 1.32, .38, .05)], 'rust' if sg < 0 else 'metal_painted', angle=30)
        b.rod((sg * .85, -3.18, 1.16), (sg * .12, -2.45, .46), .025, 'steel', 6)
        rag(b, (sg * 1.0, -3.33, 1.29), (sg * .1, -1, -.15), .9, .24, (0, 0, 1), .25, 5, sg)
        rag(b, (sg * .50, -3.10, .84), (0, -1, -.12), .7, .20, (1, 0, 0), .2, 5, sg * 2)
    rag(b, (0, -2.98, .45), (0, -1, -.25), 1.0, .34, (1, 0, 0), .4, 6, .6)
    skull(b, (0, -3.05, .60), .75, (0, -1, 0), 'glow2', jaw=False, segs=10)
    for sg in (1, -1):
        horn(b, [(sg * .12, -3.05, .66), (sg * .38, -3.16, .72), (sg * .52, -3.36, .88)], .05, 'metal_painted')
    # exhausts behind the hump
    for sg in (1, -1):
        pipe(b, [(sg * .45, -1.15, .30), (sg * .62, -1.65, .45), (sg * .60, -2.05, .62)], .13, 'steel' if sg > 0 else 'rust', 12, clamps=2)
        e = Vector((sg * .60, -2.02, .61))
        b.lathe([(.12, 0), (.16, .03), (.15, .16), (.11, .16)], 'metal_plate', 14, mat=along(e, (0, -1, .4)), closed=True)
        b.lathe([(.11, .14), (.07, .12), (0, .11)], 'glow2', 12, mat=along(e, (0, -1, .4)))

def vulture_rotor(b):
    b.lathe([(0, -.13), (.15, -.11), (.19, -.02), (.19, .05), (.11, .08)], 'metal_plate', 12, angle=35)
    b.lathe([(.11, .075), (.085, .17), (0, .24)], 'brass', 10)
    n = 5
    for k in range(n):
        a = k * 2 * pi / n
        R = Matrix.Rotation(a, 4, 'Z')
        def sec(r, c, pitch, sweep):
            ca, sa = cos(radians(pitch)), sin(radians(pitch))
            return [R @ Vector((r, sweep + c * u * ca - v * sa, c * u * sa + v * ca)) for u, v in ((.5, 0), (.15, .022), (-.5, .004), (-.15, -.014))]
        b.loft([sec(.16, .17, 30, 0), sec(.45, .34, 24, .02), sec(.80, .36, 17, -.01), sec(.99, .24, 14, -.07)], 'steel' if k else 'rust', angle=35)
        b.beam(R @ Vector((.12, 0, 0)), R @ Vector((.34, .01, .0)), .09, 'rust', h=.06, bevel=0)

# ------------------------------------------------------------ hound
def hound(b):
    for sg in (1, -1):
        repulsor(b, sg * 1.20, 1.15, .66, 1.20, .02, .34)
        repulsor(b, sg * 1.20, -1.60, .76, 1.45, .0, .40, 'metal_plate')
        for y in (1.15, -1.60):
            b.beam((sg * .6, y, .46), (sg * 1.1, y, .32), .18, 'steel')
            b.rod((sg * .6, y - .3, .68), (sg * 1.12, y, .36), .05, 'brass', 8)
        # fender armour over pods
        plate(b, (1.25, .62, .06), (sg * 1.22, -1.55, .39), (sg * .28, 0, 1), Y, 'rust' if sg > 0 else 'metal_painted', 4, .022)
        plate(b, (.95, .50, .055), (sg * 1.20, 1.10, .34), (sg * .28, .12, 1), Y, 'metal_painted' if sg > 0 else 'rust', 4, .022)
    # low wide hull
    b.loft([ring8(-1.45, .66, .30, .78), ring8(-.55, .95, .26, .86), ring8(.65, .98, .26, .84), ring8(1.45, .86, .34, .90), ring8(1.85, .70, .46, .92)], 'metal_plate', angle=28)
    b.beam((0, -2.55, .50), (0, -1.3, .52), .40, 'rust', h=.16)
    # sloped hood
    plate(b, (1.35, .80, .07), (0, 1.38, .92), (0, .20, 1), X, 'rust', 6, .026)
    plate(b, (.72, .50, .05), (.14, 1.25, .99), (0, .2, 1), (1, .15, 0), 'metal_painted', 3)
    for i in range(4):
        cone(b, (-.52 + i * .06, 1.05 + i * .2, 1.03 - i * .03), (-.15, -.2, 1), .045, .24)
    # ---- ram jaw
    def bar(z, yc, ys, w, r, sl):
        pts = [(-w, ys, z), (-w * .82, yc - .22, z), (-w * .42, yc, z), (w * .42, yc, z), (w * .82, yc - .22, z), (w, ys, z)]
        pipe(b, pts, r, sl, 10, smooth=False)
        return [Vector(p) for p in pts]
    up_ = bar(1.02, 2.62, 1.55, 1.06, .12, 'rust')
    lo_ = bar(.24, 2.82, 1.55, 1.06, .13, 'metal_plate')
    def along_bar(pts, t):
        a = 1 + t * 3.0  # skip side cheeks
        i = min(int(a), 3)
        return pts[i].lerp(pts[i + 1], a - i)
    for i in range(9):
        t = i / 8
        big = 1.45 if i in (1, 7) else 1.0
        q = along_bar(up_, t * .96 + .02)
        b.rod(q + Vector((0, .02, -.03)), q + Vector((0, .10, -.40 * big)), .078 * big, 'steel', 6, r2=.004)
    for i in range(8):
        t = (i + .5) / 8
        big = 1.45 if i in (1, 6) else 1.0
        q = along_bar(lo_, t)
        b.rod(q + Vector((0, .02, .03)), q + Vector((0, .08, .40 * big)), .078 * big, 'steel', 6, r2=.004)
    # jaw plates
    b.loft([[Vector((x, y, z)) for x, y, z in ((-1.02, 1.62, .26), (-.45, 2.78, .20), (.45, 2.78, .20), (1.02, 1.62, .26))] +
            [Vector((x, y, z)) for x, y, z in ((1.02, 1.62, .34), (.45, 2.70, .30), (-.45, 2.70, .30), (-1.02, 1.62, .34))],
            [Vector((x, y, z)) for x, y, z in ((-.7, 1.50, .38), (-.3, 2.20, .36), (.3, 2.20, .36), (.7, 1.50, .38))] +
            [Vector((x, y, z)) for x, y, z in ((.7, 1.50, .46), (.3, 2.15, .44), (-.3, 2.15, .44), (-.7, 1.50, .46))]], 'rust', angle=30)
    plate(b, (1.25, .70, .06), (0, 2.22, 1.07), (0, .12, 1), X, 'metal_plate', 5, .026)
    b.rod((0, 2.0, .55), (0, 1.75, .55), .30, 'rubber', 14)
    led(b, (0, 2.0, .60), (0, 1, 0), X, .46, .07, 'glow')
    for sg in (1, -1):
        # hinge
        p = Vector((sg * 1.06, 1.55, .63))
        disc(b, p - X * sg * .12, (sg, 0, 0), .30, .26, 'metal_plate', 18)
        disc(b, p + X * sg * .13, (sg, 0, 0), .14, .08, 'brass', 10)
        for z in (.24, 1.02):
            b.beam(p, (sg * 1.06, 1.62, z), .16, 'steel')
        b.rod((sg * .86, 1.30, .86), (sg * .98, 2.10, .34), .05, 'brass', 8)
        # eyes
        e = Vector((sg * .50, 1.92, 1.08))
        m = along(e, (sg * .15, 1, .05))
        b.lathe([(.09, -.16), (.165, -.04), (.17, .07), (.135, .07)], 'rust', 16, mat=m)
        b.lathe([(.135, .065), (.09, .10), (0, .12)], 'glow2', 14, mat=m)
        b.box((.46, .22, .09), (e.x, e.y + .04, e.z + .19), 'metal_painted', rot=(-8, sg * 16, 0), bevel=.02)
        horn(b, [(sg * .82, 1.85, 1.04), (sg * 1.20, 2.00, 1.20), (sg * 1.36, 2.35, 1.32), (sg * 1.30, 2.70, 1.42)], .10, 'steel')
        # side blades
        for k, (y0, x1, z) in enumerate(((.65, 1.66, .74), (-.45, 1.60, .66))):
            poly = [(0, .28), (.30, .14), (.62, -.18), (.74, -.72), (.45, -.34), (0, -.20)]
            v = [Vector((sg * (.90 + u), y0 + w, z + u * .10 + dz)) for dz in (-.018, .018) for u, w in poly]
            n = len(poly)
            f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
            b.add(v, f, 'steel', bevel=.008)
            b.beam((sg * .80, y0 + .05, z), (sg * 1.14, y0 + .05, z + .03), .14, 'rust', h=.09)
            disc(b, (sg * 1.02, y0 + .05, z - .02), (0, 0, 1), .08, .10, 'brass', 8)
        plate(b, (1.55, .46, .06), (sg * .99, .08, .60), (sg, 0, .25), Y, 'rust' if sg < 0 else 'metal_plate', 6, .024)
        for i in range(5):
            led(b, (sg * .955, -.55 + i * .30, .835), (sg * .5, 0, 1), Y, .12, .035, 'glow2' if i == 2 else 'glow')
    # ---- driver cage
    hip = (0, -.55, .86)
    person(b, hip, lean=.55, s=.88, cape=False, hands=[(-.22, .08, 1.30), (.22, .08, 1.30)], legs=False, helm='rust')
    goggles(b, head_of(hip, .55, .88), .88)
    neck(b, hip, .55, .88)
    scarf(b, head_of(hip, .55, .88), .88, 1.0, .1, 5)
    b.tube([(cos(a) * .17, .10 + sin(a) * .03, 1.30 + sin(a) * .15) for a in [j * pi / 6 for j in range(12)]], .022, 'rubber', sides=5, closed=True)
    b.rod((0, .12, .82), (0, .10, 1.30), .03, 'steel', 6)
    b.box((.50, .14, .62), (0, -.74, 1.10), 'fabric', rot=(10, 0, 0), bevel=.05)
    for x in (-.62, -.21, .21, .62):
        o = abs(x) > .4
        pipe(b, [(x, -1.0, .80), (x, -.90, 1.56 if o else 1.66), (x * .95, -.10, 1.66 if o else 1.78), (x, .52, 1.34 if o else 1.42), (x * 1.05, .82, .86)], .045, 'steel', 8, smooth=False)
    for y, z in ((-.90, 1.58), (-.10, 1.69), (.52, 1.36)):
        pipe(b, [(-.64, y, z - .03), (-.21, y, z + .09), (.21, y, z + .09), (.64, y, z - .03)], .045, 'rust', 8, smooth=False)
    plate(b, (.80, .55, .05), (-.06, -.55, 1.73), (0, -.1, 1), (1, .1, 0), 'rust', 4, .022)
    for x in (-.28, .28):
        led(b, (x, .56, 1.47), (0, 1, .25), X, .12, .07, 'glow2')
    mark('gunner_roof', (0, -.55, 1.78))
    # ---- exposed engine behind
    engine(b, (0, -1.80, .84), 1.20, 4, stacks=False)
    for sg in (1, -1):
        q = Vector((sg * .096, -1.80, .948))
        dv = Vector((sg * .62, 0, .78)).normalized()
        b.rod(q + dv * .31, q + dv * .41, .03, 'steel', 6)
    for x in (-.11, .11):
        b.tube([(x, -1.66, 1.10), (x, -1.64, 1.34), (x, -1.52, 1.45)], [.085, .09, .115], 'brass', sides=12)
        b.rod((x, -1.53, 1.44), (x, -1.48, 1.485), .09, 'rubber', 10)
    b.box((.40, .46, .14), (0, -1.76, 1.12), 'metal_plate', bevel=.03)
    for sg in (1, -1):
        e = Vector((sg * .60, -2.62, 1.02))
        pipe(b, [(sg * .42, -1.50, .80), (sg * .66, -1.95, .80), (sg * .62, -2.35, .96), e], .12, 'rust' if sg > 0 else 'steel', 12, clamps=2)
        m = along(e, (-sg * .05, -1, .2))
        b.lathe([(.11, -.06), (.17, .0), (.19, .17), (.14, .17)], 'metal_plate', 16, mat=m, closed=True)
        b.lathe([(.14, .15), (.09, .11), (0, .10)], 'glow', 14, mat=m)
        mark('nozzle_%s' % ('r' if sg > 0 else 'l'), m @ Vector((0, 0, .17)))
        pipe(b, [(sg * .62, -1.30, .76), (sg * .70, -2.0, .56), (sg * .28, -2.48, .52)], .05, 'steel', smooth=False)
    b.box((1.45, .14, .18), (0, -2.52, .52), 'metal_plate', bevel=.03)
    for x in (-.55, -.40, .40, .55):
        led(b, (x, -2.59, .52), (0, -1, 0), X, .10, .09, 'glow2')
    pipe(b, [(.62, -.91, 1.46), (.72, -1.35, 2.0), (.74, -1.55, 2.25)], .02, 'steel')
    rag(b, (.74, -1.54, 2.23), (0, -1, -.05), .8, .28, (0, 0, 1), .1)
    mark('jaw', (0, 2.82, .62))

# ------------------------------------------------------------ urchin
def urchin(b):
    ax = lambda x: along((x, 0, 0), X)
    rad = lambda a: Vector((0, cos(a), sin(a)))
    # glowing core with cage bands
    b.lathe([(0, -.40), (.22, -.35), (.36, -.20), (.42, 0), (.36, .20), (.22, .35), (0, .40)], 'glow2', 18, mat=ax(0), angle=60)
    for x in (-.20, .20):
        b.lathe([(.35, -.035), (.425, -.03), (.425, .03), (.35, .035)], 'metal_plate', 18, mat=ax(x), closed=True)
    # axle and hubs
    b.rod((-.78, 0, 0), (.78, 0, 0), .11, 'steel', 10)
    for sg in (1, -1):
        m = along((sg * .60, 0, 0), (sg, 0, 0))
        b.lathe([(.12, -.04), (.30, 0), (.32, .12), (.20, .20), (0, .21)], 'rust', 14, mat=m)
        cone(b, (sg * .80, 0, 0), (sg, 0, 0), .10, .24, 'steel', 'brass')
        # armoured rim
        b.lathe([(.72, -.07), (.90, -.08), (.92, .06), (.74, .08)], 'metal_plate', 28, mat=ax(sg * .46), closed=True, angle=35)
        for k in range(6):
            a = k * pi / 3 + (0 if sg > 0 else pi / 6)
            b.beam(Vector((sg * .62, 0, 0)) + rad(a) * .22, Vector((sg * .48, 0, 0)) + rad(a) * .78, .095, 'steel', h=.06, bevel=0)
    # tread plates with gaps
    n = 9
    for k in range(n):
        a = 2 * pi * k / n
        da = pi / n * .66
        def sec(x, r0, r1, sk):
            return [Vector((x, cos(a + sk - da) * r0, sin(a + sk - da) * r0)), Vector((x, cos(a + sk + da) * r0, sin(a + sk + da) * r0)),
                    Vector((x, cos(a + sk + da * .85) * r1, sin(a + sk + da * .85) * r1)), Vector((x, cos(a + sk - da * .85) * r1, sin(a + sk - da * .85) * r1))]
        b.loft([sec(-.54, .82, .92, -.07), sec(0, .86, .99, .07), sec(.54, .82, .92, -.07)], ('rust', 'metal_painted', 'rust')[k % 3], angle=30)
        u = rad(a + .07)
        cone(b, u * .96, u, .085, .24)
        for sg in (1, -1):
            a2 = a + pi / n
            d = Vector((sg * .75, cos(a2), sin(a2))).normalized()
            p = Vector((sg * .50, cos(a2) * .82, sin(a2) * .82))
            L = 1.19 - math.hypot(p.y, p.z)
            cone(b, p, d, .07, L / max(.1, math.hypot(d.y, d.z)))
        for x in (-.38, .38):
            rivet(b, (x, cos(a) * .945, sin(a) * .945), rad(a), .035)

# ------------------------------------------------------------ boss
def boss(b):
    for sg in (1, -1):
        for i, (y, l) in enumerate(((4.6, 2.5), (.4, 2.9), (-4.9, 3.1))):
            repulsor(b, sg * 2.65, y, 1.9, l, .0, 1.05, 'rust' if (i + (sg > 0)) % 2 else 'metal_plate')
            b.beam((sg * 1.5, y, 1.5), (sg * 2.5, y, .95), .55, 'steel')
            b.rod((sg * 1.5, y - .8, 2.0), (sg * 2.45, y, 1.0), .16, 'brass', 10)
        b.beam((sg * 1.45, -7.3, 1.7), (sg * 1.45, 6.0, 1.7), .50, 'metal_plate', h=.75)
        pipe(b, [(sg * 1.9, -6.8, 1.5), (sg * 2.1, -2.0, 1.3), (sg * 1.95, 4.6, 1.6)], .17, 'rust', 10, clamps=5)
    # main hull
    b.loft([ring8(-7.2, 1.9, 1.35, 3.0), ring8(-5.8, 2.5, 1.20, 3.3), ring8(2.6, 2.5, 1.20, 3.3), ring8(4.6, 2.25, 1.35, 3.7), ring8(6.0, 1.5, 1.6, 3.6)], 'metal_plate', angle=28)
    # side armour
    for sg in (1, -1):
        for i, y in enumerate((-5.6, -3.5, -1.4, .7, 2.8)):
            sl = ('rust', 'metal_painted', 'rust', 'metal_plate', 'rust')[(i + (sg < 0) * 2) % 5]
            plate(b, (2.0, 1.5, .13), (sg * 2.48, y, 2.35 + .12 * (i % 2)), (sg, 0, .12), (0, 1, .05 * (-1) ** i), sl, 4, .055)
            cone(b, (sg * 2.58, y - .5, 1.9), (sg, -.1, -.15), .16, .75)
            cone(b, (sg * 2.57, y + .5, 2.6), (sg, .1, .1), .13, .55)
        for i in range(12):
            led(b, (sg * 2.565, -5.5 + i * .72, 2.85), (sg, 0, .12), Y, .30, .09, 'glow2' if i % 4 == 0 else 'glow')
    # front deck clutter and trophy poles
    plate(b, (1.7, 1.5, .10), (-.35, 3.2, 3.62), (0, .12, 1), (1, .1, 0), 'rust', 5, .05)
    plate(b, (1.2, 1.0, .08), (.75, 4.3, 3.66), (0, .12, 1), (1, -.18, 0), 'metal_painted', 3, .045)
    b.lathe([(.55, 0), (.55, .18), (.40, .30), (0, .34)], 'rust', 16, mat=M((-.55, 4.2, 3.55)))
    b.tube([Vector((-.55 + cos(a) * .28, 4.2 + sin(a) * .28, 3.95)) for a in [j * pi / 6 for j in range(12)]], .04, 'steel', sides=5, closed=True)
    b.rod((-.55, 4.2, 3.82), (-.55, 4.2, 3.96), .05, 'steel', 6)
    for sg in (1, -1):
        b.rod((-.55, 4.2, 3.95), (-.55 + sg * .28, 4.2, 3.95), .03, 'steel', 5)
        pipe(b, [(sg * 1.5, 5.2, 3.3), (sg * 1.75, 3.6, 4.0), (sg * 1.75, 1.9, 4.1)], .10, 'steel', 8, clamps=3)
        for i, (y, h) in enumerate(((2.6, 1.5), (3.9, 1.1), (5.1, .8))):
            x = sg * (1.85 - i * .15)
            b.rod((x, y, 3.0), (x, y, 3.3 + h), .06, 'rust', 6)
            skull(b, (x, y, 3.42 + h), .8 - i * .08, (0, 1, -.1), None, jaw=False, segs=8)
            cone(b, (x, y, 3.5 + h), UP, .05, .4)

    # ---- layered prow: stacked V blades
    def vee(z0, z1, tip, back, w, sl, thick=.34):
        def sec(z, dy):
            return [Vector((x, y + dy, z)) for x, y in ((-w, back), (-w * .55, tip - (tip - back) * .42), (0, tip),
                                                        (w * .55, tip - (tip - back) * .42), (w, back), (w - thick, back - .05),
                                                        (0, tip - thick * 2.0), (-w + thick, back - .05))]
        b.loft([sec(z0, -.35), sec(z1, .0)], sl, angle=30)
    vee(.55, 1.55, 8.55, 4.7, 3.55, 'rust', .7)
    vee(1.62, 2.45, 8.05, 4.5, 3.25, 'metal_plate', .6)
    vee(2.52, 3.30, 7.35, 4.3, 2.90, 'rust', .55)
    for z, tip, back, w in ((1.45, 8.55, 4.7, 3.55), (2.36, 8.05, 4.5, 3.25), (3.2, 7.35, 4.3, 2.90)):
        for sg in (1, -1):
            a, c = Vector((0, tip, z)), Vector((sg * w * .55, tip - (tip - back) * .42, z))
            e = Vector((sg * w, back, z))
            for p, q in ((a, c), (c, e)):
                for t in (.2, .5, .8):
                    r = p.lerp(q, t)
                    cone(b, r - Vector((0, .1, 0)), (sg * .6, 1, .12), .12, .62)
                    rivet(b, p.lerp(q, t + .13) + Vector((sg * .01, -.35 * .3 / (z - (.55 if z < 2 else 1.62 if z < 3 else 2.52)) , -.3)), (sg * .6, 1, -.3), .09)
    # ram spike
    b.rod((0, 7.6, 1.05), (0, 8.9, .95), .34, 'metal_plate', 12)
    cone(b, (0, 8.8, .95), Y, .30, 1.1)
    # ---- skull grille
    K = Vector((0, 6.55, 4.35))
    m = Matrix.Translation(K)
    b.loft([ring8(5.6, 1.15, 3.2, 5.15), ring8(6.5, 1.45, 3.35, 5.55, c=.42), ring8(6.95, 1.35, 3.95, 5.35, c=.42), ring8(7.12, .95, 4.15, 5.05, c=.42)], 'metal_painted', angle=28)
    for sg in (1, -1):
        e = Vector((sg * .60, 7.05, 4.55))
        d = Vector((sg * .18, 1, -.06)).normalized()
        b.lathe([(.46, -.25), (.44, .09), (.34, .12), (.30, .03)], 'rubber', 16, mat=along(e, d))
        b.lathe([(.29, .02), (.19, .12), (0, .16)], 'glow2', 14, mat=along(e, d))
        b.box((1.15, .42, .28), (sg * .66, 7.08, 5.04), 'rust', rot=(0, sg * 17, sg * -8), bevel=.07)
        horn(b, [(sg * 1.25, 6.2, 4.95), (sg * 2.35, 6.0, 5.35), (sg * 3.25, 6.25, 6.05), (sg * 3.55, 6.9, 6.9), (sg * 3.35, 7.7, 7.5)], .40, 'steel', 10)
        for t in (.0,):
            b.lathe([(.36, -.12), (.44, -.07), (.44, .07), (.36, .12)], 'rust', 14, mat=along((sg * 2.35, 6.0, 5.35), (sg * 1, 0, .55)))
        b.beam((sg * 1.05, 6.3, 3.9), (sg * 1.6, 5.5, 3.2), .34, 'rust')
    b.prism([(-.22, 3.75), (0, 4.28), (.22, 3.75)], .3, 'rubber', mat=M((0, 7.04, 0)))
    b.box((2.2, .55, .35), (0, 6.78, 3.66), 'metal_painted', bevel=.09)
    b.box((2.0, .80, .34), (0, 6.60, 2.62), 'metal_painted', bevel=.09)
    b.box((1.9, .20, .9), (0, 6.55, 3.12), 'rubber', bevel=.03)
    led(b, (0, 6.66, 3.12), (0, 1, 0), X, 1.5, .10, 'glow2')
    for i in range(8):
        x = -.91 + i * .26
        L = .55 if i in (1, 6) else .38
        b.rod((x, 6.95, 3.55), (x, 7.02, 3.55 - L), .11, 'steel', 6, r2=.012)
        b.rod((x, 6.93, 2.72), (x, 7.00, 2.72 + L), .11, 'steel', 6, r2=.012)
    for sg in (1, -1):
        b.beam((sg * 1.02, 6.6, 2.62), (sg * 1.12, 6.55, 3.75), .24, 'metal_painted')
        chain(b, (sg * 1.3, 6.5, 4.0), (sg * 2.75, 5.1, 3.15), .65, .34, .045)
    # ---- keep / throne deck
    b.loft([ring8(-4.2, 2.0, 3.2, 4.45, c=.22), ring8(1.2, 2.0, 3.2, 4.45, c=.22), ring8(2.4, 1.3, 3.2, 4.0, c=.22)], 'metal_plate', angle=28)
    for sg in (1, -1):
        for y in (-3.4, -1.9, -.4, 1.0):
            plate(b, (1.3, .85, .08), (sg * 2.0, y, 3.82), (sg, 0, .05), Y, 'rust' if y in (-3.4, -.4) else 'metal_painted', 3, .04)
            led(b, (sg * 2.085, y, 4.02), (sg, 0, 0), Y, .55, .12, 'glow2')
    # throne
    b.box((2.4, 2.0, .40), (0, -1.9, 4.60), 'rust', bevel=.08)
    b.box((1.7, 1.45, .55), (0, -2.0, 5.02), 'metal_plate', taper=(.9, .9), bevel=.08)
    for i in range(3):
        b.box((1.5 - i * .1, .34, .18), (0, -.72 - i * .0 + (2 - i) * .30 - .2, 4.52 + i * .17), 'steel', bevel=.03)
    b.prism([(-1.05, 4.6), (-1.35, 7.0), (-.75, 7.55), (-.38, 8.25), (0, 7.75), (.38, 8.25), (.75, 7.55), (1.35, 7.0), (1.05, 4.6)], .30, 'rust', mat=M((0, -2.80, 0)), bevel=.06)
    b.prism([(-.66, 5.2), (-.82, 6.9), (0, 7.35), (.82, 6.9), (.66, 5.2)], .20, 'fabric', mat=M((0, -2.62, 0)), bevel=.04)
    for k in range(9):
        a = pi * (.04 + .92 * k / 8)
        p = Vector((cos(a) * 1.22, -2.86, 6.75 + sin(a) * 1.1))
        horn(b, [p, p + Vector((cos(a) * .62, -.05, sin(a) * .62)), p + Vector((cos(a) * 1.20, .02, sin(a) * 1.05))], .14, 'steel', 7)
    skull(b, (0, -2.62, 7.72), 1.5, (0, 1, -.1), 'glow', segs=12)
    for sg in (1, -1):
        b.box((.36, 1.35, .30), (sg * 1.02, -1.90, 5.62), 'brass', bevel=.07)
        b.beam((sg * 1.02, -1.3, 4.7), (sg * 1.02, -1.3, 5.6), .26, 'steel')
        skull(b, (sg * 1.02, -1.12, 5.72), .85, (0, 1, 0), None, segs=10)
    # warlord
    hip = (0, -2.05, 5.42)
    neck(b, hip, .22, 1.75)
    neck(b, (0, -7.4, 3.75), .3, 1.3)
    person(b, hip, lean=.22, s=1.75, cape=False, hands=[(-1.0, -1.42, 5.86), (1.0, -1.42, 5.86)], legs=True, helm='rust')
    h = head_of(hip, .22, 1.75)
    b.prism([(-.30, .24), (-.34, -.06), (-.14, -.40), (.14, -.40), (.34, -.06), (.30, .24), (0, .34)], .10, 'metal_painted', mat=Matrix.Translation(h + Vector((0, .32, 0))), bevel=.025)
    for sg in (1, -1):
        slab(b, h + Vector((sg * .13, .37, .04)), (0, 1, 0), (1, 0, sg * .35), (.16, .07, .03), 'glow2')
        horn(b, [h + Vector((sg * .22, .1, .16)), h + Vector((sg * .62, .08, .32)), h + Vector((sg * .80, .14, .72)), h + Vector((sg * .68, .2, 1.05))], .12, 'brass', 8, None)
        sh = Vector(hip) + Vector((sg * .50, -.02, .90))
        for k in range(3):
            cone(b, sh + Vector((sg * .1 * k, 0, .12 - .05 * k)), (sg * (.4 + .4 * k), -.1, 1), .08, .42)
    for i in range(3):
        b.box((.09, .06, .10), tuple(h + Vector((-.14 + i * .14, .36, -.22))), 'rubber', bevel=0)
    rag(b, h + Vector((0, -.25, -.25)), (.05, -.15, -1), 1.3, .9, (1, 0, 0), .1, 5)
    staff = Vector((1.02, -1.40, 5.86))
    b.rod(staff + Vector((0, 0, -1.25)), staff + Vector((0, .05, 1.9)), .075, 'steel', 8)
    b.lathe([(0, -.22), (.17, -.06), (.17, .06), (0, .28)], 'glow2', 8, mat=Matrix.Translation(staff + Vector((0, .06, 2.05))))
    for sg in (1, -1):
        horn(b, [staff + Vector((0, .05, 1.82)), staff + Vector((sg * .34, .05, 2.0)), staff + Vector((sg * .22, .05, 2.45))], .07, 'brass', 6, None)
    mark('throne', (0, -2.0, 5.4))
    mark('warlord_head', h)
    # ---- exhaust stack banks
    for sg in (1, -1):
        for i, (x, y, top, r) in enumerate(((1.75, -3.2, 7.4, .33), (2.15, -4.1, 8.6, .38), (1.55, -4.9, 7.9, .30), (2.45, -5.1, 6.6, .28))):
            pipe(b, [(sg * 1.1, y + .7, 2.9), (sg * x, y, 3.7), (sg * x, y - .05, 5.0), (sg * (x + .25), y - .35, top)], r, 'rust' if i % 2 else 'steel', 14, smooth=False)
            top_ = Vector((sg * (x + .25), y - .35, top))
            d = (top_ - Vector((sg * x, y - .05, 5.0))).normalized()
            for k in (.05, .55):
                b.lathe([(r * .95, -.11), (r * 1.3, -.09), (r * 1.3, .09), (r * .95, .11)], 'metal_plate', 14, mat=along(top_ - d * k, d), closed=True)
            b.lathe([(r * .95, 0), (r * .5, .04), (0, .05)], 'glow2' if i % 2 else 'rubber', 12, mat=along(top_ + d * .03, d))
            mark('stack%d_%s' % (i, 'r' if sg > 0 else 'l'), top_ + d * .1)
        b.beam((sg * 1.80, -3.3, 5.5), (sg * 2.3, -5.3, 5.3), .16, 'steel')
        b.beam((sg * 1.1, -4.3, 3.2), (sg * 2.1, -4.3, 5.4), .22, 'rust')
    # ---- harpoon cannons on sponsons
    for sg in (1, -1):
        x = sg * 3.05
        b.box((1.35, 2.1, .36), (x, .9, 3.30), 'rust', bevel=.08)
        b.beam((sg * 2.0, .3, 2.2), (x, .5, 3.15), .34, 'steel')
        b.beam((sg * 2.0, 1.7, 2.2), (x, 1.5, 3.15), .34, 'steel')
        gun(b, (x, .75, 3.48), 2.3, harpoon=True)
        plate(b, (1.15, .85, .09), (x + sg * .60, .75, 4.05), (sg, 0, .1), Y, 'metal_painted', 3, .04)
        chain(b, (x, -.1, 3.2), (sg * 2.55, -2.6, 3.0), .55, .34, .045)
        mark('harpoon_%s' % ('r' if sg > 0 else 'l'), (x, .75 + 1.82 * 2.3, 3.48 + .38 * 2.3))
    # ---- banners
    for sg in (1, -1):
        for y, ztop, w, x in ((-6.3, 8.9, 1.3, 2.0), (1.15, 7.3, .95, 1.75)):
            px = sg * x
            pipe(b, [(px, y, 3.0), (px, y - .05, ztop)], .10, 'steel', 8, smooth=False)
            cone(b, (px, y - .05, ztop - .05), UP, .11, .55)
            zb = ztop - .25
            b.rod((px - w / 2 - .1, y + .06, zb), (px + w / 2 + .1, y + .06, zb), .06, 'rust', 8)
            n = 6
            pts = [Vector((px, y + .08 - .10 * i - .05 * sin(i * 1.9), zb - i * .42)) for i in range(n + 1)]
            ws = [w, w * .96, w * .92, w * .97, w * .86, w * .9, w * .55]
            ribbon(b, pts, ws, (1, 0, 0), .05)
            skull(b, (px, y + .12, zb - 1.0), 1.0, (0, 1, -.15), None, jaw=False, segs=8)
    # ---- rear: speakers, drums, drummer
    b.box((4.4, 1.6, .30), (0, -7.35, 2.85), 'metal_plate', bevel=.07)
    for sg in (1, -1):
        pipe(b, [(sg * 1.9, -6.2, 3.0), (sg * 2.0, -6.4, 6.0), (sg * .9, -5.4, 6.4)], .13, 'steel', 8, smooth=False)
        for z, x, sc in ((4.55, 2.45, 1.0), (5.6, 2.2, .78)):
            mm = mat_at((sg * x, -6.55, z), (sg * .55, -.8, 0), X)
            b.lathe([(.14, -.30), (.20, .0), (.40 * sc, .28), (.70 * sc, .52), (.64 * sc, .55), (.34 * sc, .36), (.10, .16)], 'metal_painted' if z < 5 else 'rust', 16, mat=mm, angle=45)
            b.lathe([(.14, .17), (.08, .28), (0, .30)], 'rubber', 8, mat=mm)
            b.rod((sg * (x - .45), -6.38, z), mm @ Vector((0, 0, -.2)), .09, 'steel', 8)
        p = Vector((sg * 1.35, -7.55, 2.98))
        b.lathe([(.55, 0), (.68, .24), (.68, .72), (.58, .92)], 'rust', 18, mat=Matrix.Translation(p))
        b.lathe([(.58, .90), (.52, .96), (0, .98)], 'fabric', 18, mat=Matrix.Translation(p))
        for z in (.24, .72):
            b.tube([p + Vector((cos(a) * .70, sin(a) * .70, z)) for a in [j * pi / 8 for j in range(16)]], .045, 'brass', sides=5, closed=True)
        chain(b, (sg * 2.1, -8.0, 2.85), (sg * .2, -8.15, 2.85), .8, .34, .045)
        for k in range(3):
            led(b, (sg * (.5 + k * .42), -8.14, 2.85), (0, -1, 0), X, .28, .16, 'glow2')
    bh = Vector((0, -7.4, 3.75))
    bc = bh + Vector((0, .42 * .3, .50 - .12 * .3)) * 1.3
    b.rod(bc - Vector((0, .05, .13)), bc + Vector((0, -.27, -.05)), .06, 'rubber', 6)
    person(b, (0, -7.4, 3.75), lean=.3, s=1.3, cape=True, hands=[(-.95, -7.5, 4.25), (.95, -7.5, 4.25)], legs=True)
    # deck ladder, clutter
    for i in range(6):
        b.rod((-.45, -5.95 + i * .05, 3.2 + i * .25), (.45, -5.95 + i * .05, 3.2 + i * .25), .045, 'steel', 6)
    for sg in (1, -1):
        b.beam((sg * .46, -5.98, 3.0), (sg * .46, -5.62, 4.6), .11, 'rust')
    b.box((1.5, 1.2, .9), (.5, -5.0, 3.65), 'rust', rot=(0, 0, 8), bevel=.09)
    b.box((1.1, 1.0, .7), (-.9, -4.8, 3.55), 'metal_painted', rot=(0, 0, -12), bevel=.09)
    mark('gunner_deck_front', (0, 1.6, 4.4))
    mark('gunner_hull_l', (-1.6, 4.0, 3.65))
    mark('gunner_hull_r', (1.6, 4.0, 3.65))

# ------------------------------------------------------------ gunner
def gunner(b):
    # swivel under the waist
    b.lathe([(.30, -.34), (.33, -.30), (.28, -.26), (.10, -.25)], 'metal_plate', 16)
    b.lathe([(.09, -.27), (.08, -.08), (.13, -.05)], 'steel', 10)
    b.lathe([(.13, -.06), (.20, -.04), (.21, .06), (.17, .08)], 'rust', 14)
    hip, lean, s = (0, 0, .03), .22, 1.06
    hl = Vector((-.34, .42, .27))
    hr = Vector((.54, .08, 1.12))
    person(b, hip, lean=lean, s=s, cape=False, hands=[hl, hr], legs=False, helm='rust')
    # rail held by the other hand
    pipe(b, [(-.46, .26, -.24), (-.46, .42, .27), (-.20, .46, .27), (.20, .46, .27), (.30, .30, -.22)], .028, 'steel', 8, smooth=False)
    b.rod((-.30, .20, -.28), (-.46, .27, -.20), .03, 'steel', 6)
    b.rod((.20, .16, -.28), (.31, .30, -.20), .03, 'steel', 6)
    # flare club
    d = Vector((.14, .06, 1)).normalized()
    b.rod(hr - d * .16, hr + d * .34, .032, 'rust', 8)
    b.lathe([(.03, 0), (.075, .05), (.07, .17), (.045, .19)], 'metal_plate', 10, mat=along(hr + d * .32, d))
    b.lathe([(.046, .18), (.055, .25), (0, .36)], 'glow2', 8, mat=along(hr + d * .32, d))
    for k in range(5):
        a = k * 2 * pi / 5
        q = along(hr + d * .32, d)
        cone(b, q @ Vector((cos(a) * .065, sin(a) * .065, .11)), q.to_3x3() @ Vector((cos(a), sin(a), .35)), .022, .10)
    h = head_of(hip, lean, s)
    goggles(b, h, s)
    neck(b, hip, lean, s)
    scarf(b, h, s, 1.05, .1, 6)
    led(b, (.0, .20, .40), (0, 1, .2), X, .05, .03, 'glow')

# ------------------------------------------------------------ debris
def scrap_plate(b):
    nx, ny = 6, 4
    rng = random.Random(3)
    P = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u, v = i / nx - .5, j / ny - .5
            x, y = u * 1.3, v * .85
            if i in (0, nx):
                x += rng.uniform(-.13, .09)
            if j in (0, ny):
                y += rng.uniform(-.11, .11)
            z = .55 * max(0, u - .08) - .22 * max(0, -u - .2) + .07 * sin(u * 9) * v + .10 * v * v
            row.append(Vector((x, y, z)))
        P.append(row)
    n = (nx + 1) * (ny + 1)
    verts = [p for r in P for p in r] + [p + Vector((0, 0, .045)) for r in P for p in r]
    faces = []
    for j in range(ny):
        for i in range(nx):
            if (i, j) in ((5, 3), (2, 0)):
                continue
            a = j * (nx + 1) + i
            q = (a, a + 1, a + nx + 2, a + nx + 1)
            faces.append(q[::-1])
            faces.append(tuple(k + n for k in q))
    edges = {}
    for f in faces:
        if f[0] >= n:
            for k in range(4):
                a, c = f[k], f[(k + 1) % 4]
                edges[(a, c)] = 1
    for a, c in list(edges):
        if (c, a) not in edges:
            faces.append((c, a, a - n, c - n))
    b.add(verts, faces, 'rust', recalc=False, angle=25)
    b.tube([P[1][i] + Vector((0, 0, .05)) for i in range(0, 6)], .028, 'metal_plate', sides=4)
    for i, j in ((1, 3), (3, 3), (5, 1), (1, 0), (4, 1)):
        p = P[j][i].lerp(P[j + 1 if j < ny else j - 1][i], .25) + Vector((0, 0, .046))
        rivet(b, p, UP, .035)

def scrap_pipe(b):
    path = [Vector(p) for p in ((-.62, -.05, -.14), (-.35, .0, -.14), (-.10, .08, -.05), (.05, .02, .16), (.20, -.14, .18), (.40, -.10, .02), (.55, .08, -.02))]
    n, s = len(path), 8
    rings, inner = [], []
    nrm = Vector((0, 0, 1))
    tans = [(path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized() for i in range(n)]
    nrm = (nrm - tans[0] * nrm.dot(tans[0])).normalized()
    for i in range(n):
        if i:
            nrm = tans[i - 1].rotation_difference(tans[i]) @ nrm
        bi = tans[i].cross(nrm)
        for store, r in ((rings, .13), (inner, .10)):
            ring = []
            for j in range(s):
                a = 2 * pi * j / s
                off = tans[i] * ((.09, -.03, .12, -.01, .06, -.05, .10, .0)[j] if i == n - 1 else 0)
                ring.append(path[i] + (nrm * cos(a) + bi * sin(a)) * r + off)
            store.append(ring)
    b.loft(rings + inner[::-1], 'rust', loop=True, angle=35)
    for k, r in ((0, .175), (2, .148)):
        t = tans[k]
        b.rod(path[k] - t * .032, path[k] + t * .032, r, 'metal_plate', 8)
    pipe(b, [path[1] + Vector((0, .15, 0)), path[2] + Vector((-.05, .20, .02)), path[3] + Vector((-.02, .24, .02))], .028, 'steel', 5, smooth=False)
    b.rod(path[1], path[1] + Vector((0, .16, 0)), .025, 'steel', 4)

def scrap_turbine(b):
    prof = [(.50, -.11), (.62, -.09), (.63, .09), (.52, .12), (.48, .02)]
    angs = [radians(a) for a in (-20, 5, 30, 55, 80, 105, 130, 155, 180, 205, 228)]
    rings = []
    for k, a in enumerate(angs):
        ring = []
        for j, (r, z) in enumerate(prof):
            aa = a + (((.0, .22, .06, .17, -.03)[j]) if k == len(angs) - 1 else ((-.02, -.16, .05, -.11, .0)[j] if k == 0 else 0))
            rr = r * (1 + (.09 if k >= 9 else 0))
            ring.append(Vector((cos(aa) * rr, sin(aa) * rr, z + (.10 if k >= 9 else 0))))
        rings.append(ring)
    b.loft(rings, 'metal_plate', angle=30)
    for i, a in enumerate((10, 48, 86, 124, 162)):
        a = radians(a)
        u = Vector((cos(a), sin(a), 0))
        t = Vector((-u.y, u.x, 0))
        L = (.36, .28, .40, .17, .33)[i]
        v = [u * r + t * (w + tw) + Vector((0, 0, z)) for r, w, z, tw in
             ((.51, -.08, -.05, 0), (.51, .08, .05, 0), (.51 - L, .09, .07, .02), (.51 - L * .8, -.05, -.05, .02))]
        v2 = [p + Vector((0, 0, .028)) for p in v]
        b.add(v + v2, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'steel', bevel=0)
    for a in (20, 100, 180):
        a = radians(a)
        u = Vector((cos(a), sin(a), 0))
        slab(b, u * .600, u, (-u.y, u.x, 0), (.16, .22, .05), 'rust')

def scrap_strut(b):
    O = Vector((-.32, -.28, -.25))
    ends = (O + Vector((1.05, .0, .04)), O + Vector((.03, .85, .0)), O + Vector((-.02, .02, .78)))
    for i, e in enumerate(ends):
        b.beam(O, e, .12, ('metal_plate', 'rust', 'metal_plate')[i], bevel=.018)
        d = (e - O).normalized()
        u = d.orthogonal().normalized()
        for k, sg in enumerate((1, -1)):
            p = e - d * .01 + u * sg * .032
            b.rod(p, p + d * (.11 + .07 * k) + u * sg * .03, .036, 'steel', 4, r2=.004)
    for i, j in ((0, 1), (1, 2), (2, 0)):
        a, c = O.lerp(ends[i], .62), O.lerp(ends[j], .62)
        b.rod(a, c, .032, 'steel', 6)
    for i, j in ((0, 1), (0, 2)):
        a, c = O.lerp(ends[i], .32), O.lerp(ends[j], .32)
        v = [O, a, c]
        nr = (a - O).cross(c - O).normalized() * .018
        b.add([p - nr for p in v] + [p + nr for p in v], [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], 'rust', bevel=0)
    pipe(b, [O.lerp(ends[2], .9), O + Vector((.35, .10, .55)), O.lerp(ends[0], .72)], .024, 'rubber', 4, smooth=False)

# ------------------------------------------------------------ placement and checks
def centroid(parts):
    tot, acc = 0.0, Vector()
    for p in parts:
        o = sum(p.v, Vector()) / len(p.v)
        vol, c = 0.0, Vector()
        for f in p.f:
            a, b_, d = (p.v[i] - o for i in f)
            v = a.dot(b_.cross(d)) / 6
            vol += v
            c += (a + b_ + d) * (v / 4)
        if vol > 1e-9:
            tot += vol
            acc += o * vol + c
    return acc / tot

def floating(parts, eps=.015):
    """groups of parts not touching the biggest one"""
    n = len(parts)
    trees = [BVHTree.FromPolygons(p.v, p.f) for p in parts]
    boxes = [bounds([p]) for p in parts]
    root = list(range(n))
    def find(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i
    for i in range(n):
        for j in range(i + 1, n):
            if find(i) == find(j):
                continue
            (a0, a1), (c0, c1) = boxes[i], boxes[j]
            if any(a0[k] > c1[k] + eps or c0[k] > a1[k] + eps for k in range(3)):
                continue
            touch = bool(trees[i].overlap(trees[j]))
            if not touch:
                for s, t in ((i, j), (j, i)):
                    if any((h := trees[t].find_nearest(v, eps))[0] is not None for v in parts[s].v):
                        touch = True
                        break
            if not touch:  # fully inside (ray parity)
                for s, t in ((i, j), (j, i)):
                    o, hits = parts[s].v[0].copy(), 0
                    d = Vector((.5773, .5771, .5776))
                    while hits < 40:
                        h = trees[t].ray_cast(o, d)
                        if h[0] is None:
                            break
                        hits += 1
                        o = h[0] + d * 1e-4
                    if hits % 2:
                        touch = True
                        break
            if touch:
                root[find(i)] = find(j)
    groups = {}
    for i in range(n):
        groups.setdefault(find(i), []).append(i)
    big = max(groups.values(), key=lambda g: sum(len(parts[i].f) for i in g))
    out = []
    for g in groups.values():
        if g is not big:
            lo, hi = bounds([parts[i] for i in g])
            out.append((parts[g[0]].s[0], len(g), tuple(round(x, 2) for x in (lo + hi) / 2)))
    return out

def gl(v):
    return (round(v.x, 2), round(v.z, 2), round(-v.y, 2))

def placed(name, fn, mode, k):
    def run(b):
        MARK.clear()
        fn(b)
        lo, hi = bounds(b.parts)
        c = (lo + hi) / 2
        if mode == 'ground':
            off = Vector((c.x, c.y, lo.z))
        elif mode == 'centre':
            off = c
        elif mode == 'com':
            off = centroid(b.parts)
            off.x = 0
        else:
            off = Vector()
        if b.hi:
            f = floating(b.parts)
            print('PIECE-INFO', name, 'floating groups', len(f), f[:40], 'raw tris', sum(len(p.f) for p in b.parts), flush=True)
        S = Vector(k)
        for p in b.parts:
            p.v = [(q - off) * S for q in p.v]
        if b.hi:
            print('PIECE-INFO', name, 'marks', {n: gl((v - off) * S) for n, v in MARK.items()}, flush=True)
    return run

def P(name, fn, mode, budget, size=(None, None, None), k=(1, 1, 1)):
    return dict(fn=placed(name, fn, mode, k), size=size, budget=budget)

PIECES = {n: P(n, *a) for n, a in {
    'raider_wasp': (wasp, 'com', 9000, (2.6, None, 3.4), (.89, .89, .89)),
    'raider_vulture': (vulture, 'centre', 15000, (9.0, None, 7.0), (.93, .93, .93)),
    'raider_vulture_rotor': (vulture_rotor, None, 800, (None, None, None), (.93, .93, .93)),
    'raider_hound': (hound, 'ground', 15000, (3.2, None, 5.4), (.95, .95, .95)),
    'raider_urchin': (urchin, 'centre', 5000, (None, 2.4, 2.4)),
    'raider_boss': (boss, 'ground', 42000, (7.5, 9.0, 17.0), (.915, .915, .955)),
    'raider_gunner': (gunner, None, 2200),
    'scrap_plate': (scrap_plate, 'centre', 350),
    'scrap_pipe': (scrap_pipe, 'centre', 350),
    'scrap_turbine': (scrap_turbine, 'centre', 350),
    'scrap_strut': (scrap_strut, 'centre', 350),
}.items()}

def slivers(o):
    return sum(1 for p in o.data.polygons if p.area < 1e-8)

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = [a for a in args if a in PIECES] or list(PIECES)
    reset()
    objs = {n: build_piece(n, **PIECES[n]) for n in names}
    for n, o in objs.items():
        print('PIECE-INFO', n, 'zero-area', slivers(o), slivers(bpy.data.objects[n + '_lod1']),
              'kB', os.path.getsize(os.path.join(MODELS, n + '.glb')) // 1024, flush=True)
    write_manifest()
    if 'norender' not in args:
        add_vcol_preview()
        setup_render(800, 12, 8)
        for o in bpy.context.scene.collection.all_objects:
            if o.type == 'MESH':
                o.hide_render = True
        for n, o in objs.items():
            o.hide_render = False
            pts = [v.co for v in o.data.vertices]
            lo = Vector([min(p[i] for p in pts) for i in range(3)])
            hi = Vector([max(p[i] for p in pts) for i in range(3)])
            views = [('quarter', (.85, .7, .45)), ('rear', (-.45, -1, .6))]
            if n == 'raider_boss':
                views.append(('front', (.12, 1, .06)))
            if n.startswith('scrap') or n in ('raider_vulture_rotor', 'raider_urchin'):
                views = views[:1]
            for tag, d in views:
                render(os.path.join(PREV, '%s_%s.png' % (n, tag)), (lo + hi) / 2, (hi - lo).length / 2 * .82, d)
            o.hide_render = True
