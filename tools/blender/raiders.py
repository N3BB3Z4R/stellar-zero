"""Scrap raider vehicles (no wheels, repulsor plates). Nose +Y here -> glTF -Z, origin centred on the ground.
blender --background --factory-startup --python raiders.py [-- names] [norender]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *

UP = Vector((0, 0, 1))
X = Vector((1, 0, 0))
Y = Vector((0, 1, 0))

# ------------------------------------------------------------ helpers
def mat_at(p, n, t):
    """X along t, Z along n"""
    z = Vector(n).normalized()
    x = Vector(t) - z * Vector(t).dot(z)
    x.normalize()
    return Matrix.Translation(Vector(p)) @ Matrix((x, z.cross(x), z)).transposed().to_4x4()

def slab(b, p, n, t, size, slot, lift=0.0, **kw):
    l, w, h = size
    return b.add([(x * l / 2, y * w / 2, lift + z * h) for z in (0, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                 [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot, mat=mat_at(p, n, t), **kw)

def led(b, p, n, t, l=.08, w=.05, slot='glow2', frame='rubber'):
    slab(b, p, n, t, (l + .03, w + .03, .025), frame)
    slab(b, p, n, t, (l, w, .015), slot, lift=.02)

def rivet(b, p, n, r=.018, slot='steel'):
    if not b.hi:
        return
    p = Vector(p)
    q = Vector(n).to_track_quat('Z', 'Y')
    v = [p + q @ Vector((cos(i * pi / 2) * r, sin(i * pi / 2) * r, -.003)) for i in range(4)] + [p + q @ Vector((0, 0, r * .8))]
    b.add(v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], slot, recalc=False)

def plate(b, size, p, n, t, slot, riv=3, r=.018):
    """riveted scrap sheet: size (along t, across, thickness), lying on the plane of normal n"""
    l, w, h = size
    slab(b, p, n, t, size, slot, bevel=min(h * .3, .012))
    if riv:
        m = mat_at(p, n, t)
        ix, iy = l / 2 - r * 2.2, w / 2 - r * 2.2
        for i in range(riv):
            k = lerp(-1, 1, i / max(1, riv - 1))
            for q in ((ix * k, iy, h), (ix * k, -iy, h)):
                rivet(b, m @ Vector(q), n, r, 'steel' if slot != 'steel' else 'metal_plate')

def cone(b, p, d, r, h, slot='steel', collar='rust'):
    p, d = Vector(p), Vector(d).normalized()
    b.rod(p - d * .03, p + d * r * .8, r * 1.35, collar, 8)
    b.rod(p + d * r * .6, p + d * h, r, slot, 8, r2=.003)

def pipe(b, pts, r, slot='steel', sides=8, smooth=True, clamps=0):
    P = [Vector(p) for p in pts]
    if smooth and len(P) > 2:
        out = []
        n = 4 if b.hi else 2
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
            for j in range(n):
                t = j / n
                out.append((p1 * 2 + (p2 - p0) * t + (p0 * 2 - p1 * 5 + p2 * 4 - p3) * t * t + (p1 * 3 - p0 - p2 * 3 + p3) * t ** 3) * .5)
        out.append(P[-1])
    else:
        out = P
    b.tube(out, r, slot, sides=sides)
    for i in range(1, clamps + 1):
        k = max(1, min(len(out) - 2, int(i * (len(out) - 1) / (clamps + 1))))
        d = (out[k + 1] - out[k - 1]).normalized()
        b.rod(out[k] - d * r * .6, out[k] + d * r * .6, r * 1.35, 'brass', 8)

def disc(b, p, d, r, h, slot, segs=16, bevel=0.0):
    b.rod(Vector(p), Vector(p) + Vector(d).normalized() * h, r, slot, segs)

def repulsor(b, x, y, w, l, z=.0, h=.30, slot='rust'):
    """levitation pod: armoured cap, dark skirt, glowing plate underneath"""
    oct_ = lambda sx, sy, zz: [Vector((x + u * sx, y + v * sy, zz)) for u, v in
                               ((1, .55), (.6, 1), (-.6, 1), (-1, .55), (-1, -.55), (-.6, -1), (.6, -1), (1, -.55))]
    b.loft([oct_(w / 2 * .78, l / 2 * .80, z + h * .28), oct_(w / 2, l / 2, z + h * .45), oct_(w / 2 * .97, l / 2 * .97, z + h * .70),
            oct_(w / 2 * .60, l / 2 * .70, z + h)], slot, angle=30)
    b.loft([oct_(w / 2 * .90, l / 2 * .90, z + h * .34), oct_(w / 2 * 1.04, l / 2 * 1.04, z + h * .42), oct_(w / 2 * 1.04, l / 2 * 1.04, z + h * .50)], 'rubber', angle=30)
    b.loft([oct_(w / 2 * .70, l / 2 * .72, z + h * .10), oct_(w / 2 * .80, l / 2 * .82, z + h * .30)], 'metal_plate', angle=30)
    b.loft([oct_(w / 2 * .54, l / 2 * .58, z), oct_(w / 2 * .62, l / 2 * .66, z + h * .12)], 'glow', angle=30)
    for sg in (1, -1):
        for i in range(3):
            yy = y + (i - 1) * l * .17
            slab(b, (x + sg * w * .49, yy, z + h * .57), (sg, 0, .55), Y, (l * .11, h * .20, .03), 'glow' if i == 1 else 'metal_plate')
        for i in range(4):
            rivet(b, (x + sg * w * .28, y + (i - 1.5) * l * .17, z + h * (1.0 - .02)), UP)
    led(b, (x, y - l * .42, z + h * .84), (0, -.6, 1), X, w * .24, .035, 'glow2')

def person(b, hip, lean=.5, s=1.0, cape=True, hands=None, legs=True, helm='metal_plate'):
    """raider: hunched torso, helmet with visor, stiff cape; hands = two targets"""
    h = Vector(hip)
    chest = h + Vector((0, .42 * lean, .50 - .12 * lean)) * s
    head = chest + Vector((0, .16 * lean + .03, .29)) * s
    d = (chest - h).normalized()
    rings = []
    for t, (rx, ry) in ((0, (.17, .12)), (.3, (.15, .11)), (.72, (.25, .15)), (1.0, (.22, .13)), (1.12, (.09, .08))):
        p = h + (chest - h) * t
        a = Vector((1, 0, 0))
        c = d.cross(a).normalized()
        rings.append([p + a * cos(j * pi / 5) * rx * s + c * sin(j * pi / 5) * ry * s for j in range(10)])
    b.loft(rings, 'fabric', angle=40)
    plate(b, (.30 * s, .26 * s, .04), chest - d * .10 * s + Vector((0, -.15, .05)) * s, (0, -1, .55), X, 'rust', 2, .012)
    for sg in (1, -1):
        sh = chest + Vector((sg * .26, 0, .02)) * s
        b.lathe([(.02, -.09), (.11, -.02), (.12, .04), (.06, .11), (0, .12)], 'metal_plate', 12, mat=M(tuple(sh), (0, sg * 25, 0), (s, s, s)))
        cone(b, sh + Vector((sg * .07, -.02, .08)) * s, (sg * .6, -.2, 1), .022 * s, .15 * s)
        hd = Vector(hands[0 if sg < 0 else 1]) if hands else sh + Vector((sg * .1, .40, -.28)) * s
        elbow = sh.lerp(hd, .5) + Vector((sg * .12, -.06, -.07)) * s
        b.tube([sh, elbow, hd], [.075 * s, .060 * s, .045 * s], 'fabric', sides=8)
        b.tube([elbow.lerp(hd, .25), elbow.lerp(hd, .8)], .064 * s, 'rubber', sides=8)
        b.box((.09 * s, .11 * s, .08 * s), tuple(hd), 'rubber', bevel=.015)
        if legs:
            knee = h + Vector((sg * .26, .40, -.02)) * s
            foot = knee + Vector((sg * .03, -.02, -.45)) * s
            b.tube([h + Vector((sg * .10, 0, 0)) * s, knee, foot], [.11 * s, .085 * s, .065 * s], 'fabric', sides=8)
            b.box((.13 * s, .25 * s, .11 * s), tuple(foot + Vector((0, .05, -.03)) * s), 'rubber', bevel=.02)
            plate(b, (.14 * s, .11 * s, .035), knee + Vector((0, .07, .02)) * s, (0, 1, .5), X, 'steel', 0)
    b.lathe([(.02, -.13), (.11, -.11), (.155, -.02), (.15, .07), (.10, .14), (0, .165)], helm, 16, mat=M(tuple(head), (0, 0, 0), (s, s * 1.05, s)))
    slab(b, head + Vector((0, .145, .0)) * s, (0, 1, .1), X, (.20 * s, .06 * s, .02), 'rubber')
    for sg in (1, -1):
        slab(b, head + Vector((sg * .055, .162, .002)) * s, (0, 1, .1), X, (.055 * s, .024 * s, .012), 'glow2')
        b.rod(head + Vector((sg * .06, .12, -.08)) * s, head + Vector((sg * .10, .03, -.13)) * s, .032 * s, 'rubber', 8)
    b.tube([head + Vector((0, cos(a) * .165, sin(a) * .175)) * s for a in (pi * .25, pi * .4, pi * .55, pi * .7, pi * .85)], .022 * s, 'rust', sides=6)
    if cape:
        top = chest + Vector((0, -.16, .08)) * s
        rows = [(0, .24, 0), (.28, .32, -.10), (.62, .40, -.16), (.95, .46, -.14)]
        verts, faces = [], []
        n = 6
        for y, w, z in rows:
            for i in range(n + 1):
                u = i / n * 2 - 1
                fold = .045 * (1 if i % 2 else -1)
                tatter = (.10 if i % 2 else -.03) if y > .9 else 0
                verts.append(top + Vector((u * w, -(y + tatter), z + fold + .06 * u * u)) * s)
        for r in range(len(rows) - 1):
            for i in range(n):
                a = r * (n + 1) + i
                faces.append((a, a + 1, a + n + 2, a + n + 1))
        m = len(verts)
        verts += [v + Vector((0, 0, -.022)) for v in verts]
        faces += [tuple(m + i for i in reversed(f)) for f in faces]
        edge = list(range(n + 1)) + [r * (n + 1) + n for r in range(1, len(rows))] + \
               [(len(rows) - 1) * (n + 1) + i for i in range(n - 1, -1, -1)] + [r * (n + 1) for r in range(len(rows) - 2, 0, -1)]
        for i, a in enumerate(edge):
            c = edge[(i + 1) % len(edge)]
            faces.append((c, a, a + m, c + m))
        b.add(verts, [tuple(reversed(f)) for f in faces], 'fabric', recalc=False, angle=50)

def engine(b, p, s=1.0, n=4, stacks=True):
    """open V engine, crank along Y, p = crankcase centre"""
    p = Vector(p)
    L = .17 * n * s
    b.box((.34 * s, L + .08 * s, .26 * s), tuple(p), 'metal_plate', bevel=.04 * s)
    b.box((.26 * s, L * .9, .10 * s), tuple(p + Vector((0, 0, -.17 * s))), 'rust', bevel=.02, taper=(1.3, 1.1))
    for sg in (1, -1):
        d = Vector((sg * .62, 0, .78)).normalized()
        for i in range(n):
            y = (i - (n - 1) / 2) * .17 * s
            c = p + Vector((sg * .08 * s, y, .09 * s))
            b.rod(c, c + d * .24 * s, .058 * s, 'steel', 10)
            for k in range(4 if b.hi else 2):
                q = c + d * (.06 + k * .045) * s
                b.rod(q, q + d * .014 * s, .090 * s, 'metal_plate', 10)
            b.box((.13 * s, .14 * s, .07 * s), tuple(c + d * .27 * s), 'rust', rot=(0, sg * 38, 0), bevel=.015)
            e = c + d * .16 * s + Vector((sg * .06 * s, 0, -.03 * s))
            pipe(b, [e, e + Vector((sg * .14, -.03, -.05)) * s, e + Vector((sg * .15, -.16, -.17)) * s], .032 * s, 'rust')
        h = c = p + Vector((sg * .08 * s, 0, .09 * s)) + d * .34 * s
        b.rod(h + Vector((0, -L / 2, 0)), h + Vector((0, L / 2, 0)), .022 * s, 'brass', 8)
        pipe(b, [p + Vector((sg * .30, L / (2 * s) - .1, -.10)) * s, p + Vector((sg * .33, -L / (2 * s), -.12)) * s,
                 p + Vector((sg * .33, -L / (2 * s) - .28, -.04)) * s], .058 * s, 'rust', clamps=2)
    b.box((.14 * s, L * .8, .08 * s), tuple(p + Vector((0, 0, .21 * s))), 'steel', bevel=.02)
    if stacks:
        for i in range(n):
            y = (i - (n - 1) / 2) * .17 * s
            q = p + Vector((0, y, .24 * s))
            b.lathe([(.035, 0), (.038, .11), (.062, .17), (.05, .17), (.03, .12)], 'brass' if i % 2 else 'steel', 14, mat=M(tuple(q), (0, 0, 0), (s, s, s)))
    f = p + Vector((0, L / 2 + .07 * s, 0))
    for off, r in (((0, 0, -.02), .11), ((.13, 0, .13), .065), ((-.14, 0, .10), .055)):
        q = f + Vector(off) * s
        b.rod(q - Y * .03 * s, q + Y * .03 * s, r * s, 'steel', 14)
        b.rod(q, q + Y * .06 * s, r * .35 * s, 'brass', 8)
    b.tube([f + Vector(v) * s + Y * .0 for v in ((0, 0, -.14), (.19, 0, .11), (.13, 0, .20), (-.16, 0, .16), (-.12, 0, -.05))], .014 * s, 'rubber', sides=5, closed=True)
    for sg in (1, -1):
        pipe(b, [p + Vector((sg * .10, -L / (2 * s), .16)) * s, p + Vector((sg * .28, -L / (2 * s) - .10, .30)) * s,
                 p + Vector((sg * .20, -L / (2 * s) - .18, .02)) * s], .018 * s, 'rubber')

def gun(b, p, s=1.0, harpoon=False):
    """pintle gun, p = mount foot, firing +Y"""
    p = Vector(p)
    z = p + Vector((0, 0, .38 * s))
    b.rod(p, z, .05 * s, 'steel', 10)
    b.lathe([(.15, 0), (.13, .05), (.07, .07)], 'metal_plate', 16, mat=M(tuple(p), (0, 0, 0), (s, s, s)))
    b.box((.17 * s, .46 * s, .14 * s), tuple(z), 'metal_plate', bevel=.02)
    plate(b, (.52 * s, .34 * s, .03), z + Vector((0, .20, .06)) * s, (0, 1, -.12), X, 'rust', 3, .014)
    if harpoon:
        b.rod(z + Y * .2 * s, z + Y * 1.15 * s, .045 * s, 'rust', 10)
        b.rod(z + Y * 1.0 * s, z + Y * 1.55 * s, .020 * s, 'steel', 8)
        cone(b, z + Y * 1.52 * s, Y, .06 * s, .30 * s)
        for sg in (1, -1):
            b.beam(z + Vector((0, 1.62, 0)) * s, z + Vector((sg * .13, 1.44, 0)) * s, .022 * s, 'steel')
            pipe(b, [z + Vector((0, .15, .03)) * s, z + Vector((sg * .42, .42, .02)) * s, z + Vector((sg * .05, 1.02, .02)) * s], .010 * s, 'rubber')
    else:
        for x in (-.045, .045):
            b.rod(z + Vector((x, .2, .01)) * s, z + Vector((x, 1.15, .01)) * s, .027 * s, 'steel', 8)
            b.rod(z + Vector((x, 1.06, .01)) * s, z + Vector((x, 1.18, .01)) * s, .042 * s, 'metal_plate', 8)
        b.box((.16 * s, .22 * s, .18 * s), tuple(z + Vector((.17, -.04, -.03)) * s), 'rust', bevel=.02)
        pipe(b, [z + Vector((.17, -.02, .07)) * s, z + Vector((.15, .02, .17)) * s, z + Vector((.06, .02, .09)) * s], .024 * s, 'brass')
    for sg in (1, -1):
        b.tube([z + Vector((sg * .07, -.22, 0)) * s, z + Vector((sg * .12, -.40, -.02)) * s, z + Vector((sg * .12, -.42, -.14)) * s], .022 * s, 'rubber', sides=6)
    led(b, z + Vector((0, -.232, .02)) * s, (0, -1, 0), X, .07 * s, .035 * s)

# ------------------------------------------------------------ moto
def moto(b):
    repulsor(b, 0, 1.22, .66, .98, .02, .34)
    repulsor(b, 0, -1.08, .86, 1.18, .0, .38, 'metal_plate')
    # frame
    for sg in (1, -1):
        x = sg * .19
        pipe(b, [(x, -1.15, .36), (sg * .26, -.55, .42), (sg * .24, .35, .44), (sg * .15, .78, 1.04)], .048, 'rust')
        pipe(b, [(x, -1.55, .86), (sg * .22, -.75, .90), (sg * .18, -.05, 1.00), (sg * .13, .78, 1.08)], .042, 'steel')
        pipe(b, [(x, -1.15, .34), (sg * .24, -1.00, .60), (x, -.75, .88)], .035, 'steel')
        # fork
        b.rod((sg * .17, 1.20, .33), (sg * .15, .74, 1.20), .050, 'steel', 10)
        b.rod((sg * .165, 1.08, .52), (sg * .155, .90, .90), .072, 'metal_plate', 10)
        b.tube([(sg * (.19 + .0), 1.10, .50 + i * .0) for i in range(2)], .02, 'brass', sides=6)
        pipe(b, [(sg * .14, .72, 1.19), (sg * .34, .68, 1.22), (sg * .52, .55, 1.18)], .028, 'steel')
        b.rod((sg * .42, .62, 1.20), (sg * .56, .52, 1.17), .042, 'rubber', 8)
    for y, z in ((-1.5, .87), (-.6, .90), (.55, 1.06), (-.2, .43)):
        b.rod((-.22, y, z), (.22, y, z), .032, 'rust', 8)
    engine(b, (0, .12, .66), 1.0, 2, stacks=False)
    # tank and seat
    b.lathe([(0, -.36), (.13, -.32), (.19, -.14), (.18, .14), (.11, .32), (0, .36)], 'rust', 18, mat=M((0, .30, 1.16), (-97, 0, 0), (1.15, .85, 1)))
    for y in (.16, .46):
        b.tube([(cos(a) * .228, y, 1.16 + sin(a) * .17) for a in [pi * j / 10 for j in range(11)]], .018, 'rubber', sides=6)
    b.lathe([(.05, 0), (.05, .035), (.065, .04), (0, .075)], 'brass', 12, mat=M((0, .28, 1.31)))
    b.box((.34, .72, .13), (0, -.50, 1.00), 'rubber', bevel=.05, rot=(-3, 0, 0))
    # front fairing with horns, headlight and spikes
    plate(b, (.46, .40, .05), (0, 1.00, 1.08), (0, 1, .55), X, 'rust', 4)
    plate(b, (.26, .24, .05), (.05, 1.03, .83), (0, 1, -.15), (1, 0, .18), 'metal_plate', 3)
    m = mat_at((0, 1.10, 1.02), (0, 1, .08), X)
    b.lathe([(.06, -.14), (.12, -.04), (.13, .06), (.11, .06), (.10, .03)], 'steel', 18, mat=m)
    b.lathe([(.10, .028), (.07, .05), (0, .058)], 'glow', 16, mat=m)
    for k in (-.05, .05):
        b.tube([m @ Vector((k, -.11, .075)), m @ Vector((k, 0, .095)), m @ Vector((k, .11, .075))], .008, 'rubber', sides=5)
    for sg in (1, -1):
        b.tube([(sg * .17, 1.00, 1.18), (sg * .40, 1.10, 1.28), (sg * .53, 1.34, 1.34), (sg * .52, 1.58, 1.45), (sg * .45, 1.72, 1.58)],
               [.065, .055, .040, .024, .004], 'steel', sides=10)
        b.rod((sg * .17, 1.00, 1.18), (sg * .29, 1.05, 1.23), .078, 'brass', 10)
        cone(b, (sg * .26, 1.45, .28), (sg * .2, 1, 0), .04, .30)
        led(b, (sg * .19, 1.135, 1.19), (0, 1, .55), X, .06, .035, 'glow2')
    # exhaust pipes, asymmetric
    for x, z, sl in ((.34, .58, 'steel'), (.40, .76, 'rust'), (-.36, .66, 'rust')):
        pipe(b, [(x * .6, .30, z + .10), (x, .05, z - .04), (x * 1.05, -.70, z), (x * 1.12, -1.45, z + .16), (x * 1.15, -1.78, z + .26)], .058, sl, 10, clamps=2)
        e = Vector((x * 1.15, -1.78, z + .26))
        disc(b, e + Vector((0, .05, -.014)), (0, -1, .28), .080, .14, 'metal_plate', 12)
        disc(b, e + Vector((0, -.09, .025)), (0, -1, .28), .05, .012, 'rubber', 10)
    # rear: fender, tail lamps, luggage, mast
    plate(b, (.52, .60, .045), (0, -1.33, .98), (0, -.28, 1), X, 'rust', 4)
    plate(b, (.30, .26, .04), (.07, -1.40, 1.04), (0, -.28, 1), (1, .2, 0), 'metal_plate', 2)
    b.box((.34, .08, .14), (0, -1.66, .93), 'metal_plate', bevel=.02)
    for i, x in enumerate((-.11, 0, .11)):
        led(b, (x, -1.70, .93), (0, -1, 0), X, .065, .065, 'glow2')
    b.box((.20, .48, .34), (-.36, -.98, .92), 'fabric', bevel=.07)
    for y in (-1.12, -.86):
        b.box((.23, .045, .37), (-.36, y, .92), 'rubber', bevel=.008)
    b.box((.17, .34, .40), (.35, -1.02, .93), 'metal_painted', bevel=.04)
    for sg in (1, -1):
        b.beam((.445, -1.02 - sg * .12, .80), (.445, -1.02 + sg * .12, 1.06), .025, 'rust')
    b.tube([(-.22, -.92, 1.17), (-.36, -.96, 1.18), (-.48, -.98, 1.14)], .09, 'fabric', sides=10)
    pipe(b, [(.20, -1.45, .95), (.22, -1.56, 1.55), (.23, -1.72, 1.95)], .016, 'steel')
    led(b, (.23, -1.72, 1.96), UP, X, .03, .03, 'glow2')
    b.add([(.23, -1.62, 1.72), (.23, -2.00, 1.66), (.23, -1.86, 1.58), (.23, -2.02, 1.50), (.23, -1.60, 1.48),
           (.245, -1.62, 1.72), (.245, -2.00, 1.66), (.245, -1.86, 1.58), (.245, -2.02, 1.50), (.245, -1.60, 1.48)],
          [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], 'fabric')
    for sg in (1, -1):
        pipe(b, [(sg * .10, .70, 1.12), (sg * .29, .35, .90), (sg * .14, .10, .82)], .016, 'rubber')
        for i in range(5):
            led(b, (sg * .27, -.62 + i * .17, .44), (sg, 0, .25), Y, .07, .03, 'glow')
    person(b, (0, -.52, 1.12), lean=.95, hands=[(-.48, .57, 1.19), (.48, .57, 1.19)], legs=True)

# ------------------------------------------------------------ buggy
def buggy(b):
    for sg in (1, -1):
        repulsor(b, sg * .98, 1.62, .66, 1.12, .0, .42)
        repulsor(b, sg * 1.02, -1.55, .74, 1.30, .0, .46, 'metal_plate')
        for y in (1.62, -1.55):
            b.beam((sg * .55, y, .50), (sg * .95, y, .36), .17, 'steel')
            b.rod((sg * .55, y - .25, .75), (sg * .92, y, .42), .05, 'brass', 10)
            pipe(b, [(sg * .55, y + .25, .58), (sg * .78, y + .30, .66), (sg * .92, y + .15, .42)], .028, 'rubber')
    # chassis tub
    def sec(y, w, z0, z1):
        return [Vector((x, y, z)) for x, z in ((-w * .7, z0), (w * .7, z0), (w, z0 + (z1 - z0) * .45), (w * .92, z1), (-w * .92, z1), (-w, z0 + (z1 - z0) * .45))]
    b.loft([sec(-.95, .72, .42, .78), sec(.55, .76, .42, .80), sec(1.3, .62, .46, .96), sec(2.05, .42, .50, .86), sec(2.45, .24, .52, .70)], 'metal_plate', angle=30)
    b.beam((0, -2.25, .52), (0, -.9, .55), .34, 'rust', h=.14)
    for sg in (1, -1):
        pipe(b, [(sg * .45, -.9, .60), (sg * .50, -1.6, .62), (sg * .42, -2.28, .62)], .055, 'steel')
        # side armour with spikes
        plate(b, (.95, .46, .06), (sg * .84, -.38, .74), (sg, 0, .28), Y, 'rust', 5, .024)
        plate(b, (.72, .40, .06), (sg * .83, .52, .76), (sg, 0, .28), (0, 1, .08 * sg), 'metal_plate' if sg > 0 else 'rust', 4, .024)
        plate(b, (.34, .26, .05), (sg * .89, .08 + .10 * sg, .78), (sg, 0, .3), (0, 1, .25), 'steel', 3)
        for y in (-.70, -.34, .02, .38, .72):
            cone(b, (sg * .90, y, .66), (sg, 0, -.05), .042, .27)
        for i in range(6):
            led(b, (sg * .815, -.72 + i * .28, .975), (sg * .55, 0, 1), Y, .11, .03, 'glow2' if i % 3 == 0 else 'glow')
    # nose armour and ram
    plate(b, (.82, .60, .06), (0, 1.72, .96), (0, .2, 1), X, 'rust', 6, .024)
    plate(b, (.50, .42, .05), (-.10, 1.55, 1.035), (0, .12, 1), (1, .25, 0), 'metal_painted', 3)
    for i in range(5):
        slab(b, (.20, 1.68 + i * .085, 1.015 - i * .016), (0, .2, 1), X, (.30, .032, .025), 'rubber')
    pipe(b, [(-.95, 2.02, .52), (-.55, 2.40, .56), (0, 2.52, .58), (.55, 2.40, .56), (.95, 2.02, .52)], .07, 'steel', 10)
    for x, y in ((-.72, 2.24), (-.36, 2.44), (0, 2.50), (.36, 2.44), (.72, 2.24)):
        cone(b, (x, y, .57), (x * .5, 1, 0), .052, .34)
        b.beam((x, y, .56), (x * .45, y - .55, .66), .055, 'rust')
    for sg in (1, -1):
        p = Vector((sg * .40, 2.02, .98))
        m = mat_at(p, (0, 1, .05), X)
        b.lathe([(.07, -.18), (.14, -.05), (.15, .05), (.125, .05), (.115, .02)], 'metal_plate', 18, mat=m)
        b.lathe([(.115, .018), (.08, .045), (0, .055)], 'glow', 16, mat=m)
        for k in (-.055, 0, .055):
            b.tube([m @ Vector((k, -.13, .065)), m @ Vector((k, 0, .085)), m @ Vector((k, .13, .065))], .009, 'steel', sides=5)
        b.beam((sg * .40, 1.95, .75), p + Vector((0, -.08, -.10)), .07, 'rust')
    # roll cage
    for sg in (1, -1):
        x = sg * .72
        pipe(b, [(x, -.92, .76), (x * .97, -.82, 1.72), (x * .90, -.45, 1.95), (x * .90, .42, 1.90), (x * .95, .95, 1.45), (x * .80, 1.28, .94)], .055, 'steel', 10, smooth=False)
        pipe(b, [(x * .97, -.82, 1.72), (sg * .50, -1.80, .66)], .045, 'rust')
        pipe(b, [(x * .92, -.45, 1.92), (x, .15, .80)], .040, 'steel')
        for i in range(5):
            led(b, (x * .90, -.34 + i * .17, 1.99 - i * .012), UP, Y, .09, .045, 'glow2' if i % 2 == 0 else 'glow')
    for y, z in ((-.82, 1.72), (-.45, 1.95), (.42, 1.90), (.95, 1.45)):
        b.rod((-.68, y, z), (.68, y, z), .048, 'steel', 10)
    pipe(b, [(-.68, -.82, 1.72), (.68, -.82, .9)], .032, 'rust')
    pipe(b, [(.68, -.82, 1.72), (-.68, -.82, .9)], .032, 'rust')
    plate(b, (.66, .60, .05), (-.33, .02, 1.975), (0, -.03, 1), (1, .08, 0), 'rust', 4, .022)
    plate(b, (.72, .34, .045), (.20, .58, 1.905), (0, .12, 1), X, 'metal_plate', 4)
    plate(b, (.50, .30, .03), (.02, 1.02, 1.42), (0, .80, .60), X, 'rust', 3)
    for i in range(7):
        b.rod((-.45 + i * .15, .96, 1.47), (-.45 + i * .15, 1.22, 1.08), .016, 'steel', 6)
    # crew
    person(b, (-.30, .28, .92), lean=.55, s=.92, cape=False, hands=[(-.48, .76, 1.22), (-.14, .76, 1.22)], legs=False)
    b.tube([(-.31 + cos(a) * .17, .78 + sin(a) * .04, 1.22 + sin(a) * .15) for a in [j * pi / 8 for j in range(16)]], .022, 'rubber', sides=6, closed=True)
    b.box((.46, .14, .62), (-.30, -.02, 1.14), 'fabric', rot=(8, 0, 0), bevel=.05)
    person(b, (.12, -.50, 1.55), lean=.45, s=.98, cape=True, hands=[(.0, -.12, 2.34), (.24, -.12, 2.34)], legs=True, helm='rust')
    gun(b, (.12, .22, 1.93), 1.0, harpoon=True)
    b.rod((-.68, .22, 1.92), (.68, .22, 1.92), .045, 'rust', 8)
    # exposed V8 behind
    engine(b, (0, -1.62, .92), 1.35, 4, stacks=False)
    b.box((.34, .62, .14), (0, -1.62, 1.29), 'metal_plate', bevel=.04)
    for x, y in ((-.10, -1.50), (.10, -1.76)):
        b.tube([(x, y, 1.32), (x, y + .02, 1.52), (x, y + .12, 1.63)], [.085, .095, .11], 'brass' if x < 0 else 'rust', sides=14)
        b.rod((x, y + .11, 1.62), (x, y + .15, 1.655), .088, 'rubber', 12)
    for sg in (1, -1):
        pipe(b, [(sg * .50, -1.45, .80), (sg * .66, -1.95, .95), (sg * .60, -2.30, 1.30), (sg * .62, -2.42, 1.55)], .085, 'rust' if sg > 0 else 'steel', 12, clamps=2)
        disc(b, (sg * .62, -2.42, 1.53), (0, -.35, 1), .11, .11, 'metal_plate', 14)
        disc(b, (sg * .62, -2.456, 1.635), (0, -.35, 1), .07, .014, 'rubber', 12)
    # tail: light bar, fuel drum, spare plate
    b.box((1.04, .09, .17), (0, -2.33, .64), 'metal_plate', bevel=.025)
    for x in (-.42, -.30, -.18, .18, .30, .42):
        led(b, (x, -2.38, .64), (0, -1, 0), X, .075, .075, 'glow2')
    for x in (-.04, .04):
        led(b, (x, -2.38, .64), (0, -1, 0), X, .045, .10, 'glow')
    b.lathe([(0, -.28), (.19, -.27), (.21, -.20), (.19, -.18), (.19, .18), (.21, .20), (.19, .27), (0, .28)], 'rust', 20, mat=M((-.72, -.98, 1.12), (0, 0, 0)), angle=35)
    for z in (1.02, 1.24):
        b.tube([(-.72 + cos(a) * .205, -.98 + sin(a) * .205, z) for a in [j * pi / 9 for j in range(18)]], .016, 'rubber', sides=5, closed=True)
    b.box((.22, .40, .46), (.72, -1.00, 1.05), 'metal_painted', bevel=.05)
    pipe(b, [(-.72, -.98, 1.42), (-.52, -1.20, 1.50), (-.20, -1.35, 1.20)], .03, 'rubber', clamps=2)
    pipe(b, [(.70, -.82, 1.72), (.76, -1.00, 2.35), (.80, -1.25, 2.75)], .018, 'steel')
    led(b, (.80, -1.25, 2.76), UP, X, .04, .04, 'glow2')

# ------------------------------------------------------------ truck
def truck(b):
    for sg in (1, -1):
        for y, l in ((2.55, 1.35), (-.55, 1.30), (-2.75, 1.60)):
            repulsor(b, sg * 1.22, y, .92, l, .0, .58, 'rust' if (y > 0) == (sg > 0) else 'metal_plate')
            b.beam((sg * .7, y, .80), (sg * 1.18, y, .52), .26, 'steel')
            b.rod((sg * .7, y - .35, 1.05), (sg * 1.15, y, .55), .08, 'brass', 10)
        b.beam((sg * .62, -3.95, .88), (sg * .62, 3.3, .88), .22, 'metal_plate', h=.34)
        pipe(b, [(sg * .80, -3.6, .80), (sg * .88, -1.0, .72), (sg * .84, 1.9, .84)], .07, 'rust', clamps=4)
        pipe(b, [(sg * .74, -3.4, .96), (sg * .82, -1.2, .92), (sg * .76, 1.8, 1.02)], .045, 'rubber', clamps=5)
    for y in (-3.6, -2.0, -.4, 1.2, 2.8):
        b.beam((-.62, y, .88), (.62, y, .88), .18, 'rust')
    # armoured cab
    def sec(y, w, z1, z0=1.02):
        return [Vector((x, y, z)) for x, z in ((-w * .9, z0), (w * .9, z0), (w, z0 + .5), (w * .86, z1), (-w * .86, z1), (-w, z0 + .5))]
    b.loft([sec(1.55, 1.40, 2.85), sec(2.60, 1.40, 2.85), sec(3.05, 1.34, 2.55), sec(3.20, 1.30, 1.95), sec(3.62, 1.12, 1.80)], 'metal_plate', angle=25)
    for i, x in enumerate((-.66, 0, .66)):
        slab(b, (x, 3.085, 2.35), (0, 1, .30), X, (.54, .24, .05), 'rubber')
        slab(b, (x, 3.09, 2.35), (0, 1, .30), X, (.44, .09, .065), 'glow2' if i != 1 else 'glow')
        for k in (-.18, -.06, .06, .18):
            b.rod((x + k, 3.11, 2.22), (x + k, 3.02, 2.50), .016, 'steel', 6)
    plate(b, (1.55, 1.0, .07), (-.30, 2.05, 2.85), UP, (1, .04, 0), 'rust', 7, .03)
    plate(b, (.90, .75, .07), (.78, 2.20, 2.85), UP, (1, -.10, 0), 'steel', 4, .03)
    plate(b, (1.6, .42, .07), (.1, 2.68, 2.80), (0, .35, 1), X, 'rust', 6, .03)
    for sg in (1, -1):
        plate(b, (1.25, .72, .08), (sg * 1.36, 2.12, 2.12), (sg, 0, .10), Y, 'rust' if sg < 0 else 'metal_painted', 6, .03)
        plate(b, (.55, .45, .06), (sg * 1.43, 2.50 - sg * .3, 1.70), (sg, 0, 0), (0, 1, .15), 'metal_plate', 3, .025)
        slab(b, (sg * 1.425, 2.30, 2.30), (sg, 0, .1), Y, (.55, .16, .05), 'rubber')
        slab(b, (sg * 1.43, 2.30, 2.30), (sg, 0, .1), Y, (.45, .07, .065), 'glow2')
        for i in range(8):
            led(b, (sg * 1.19, 1.66 + i * .17, 2.89), (sg * .25, 0, 1), Y, .10, .055, 'glow2' if i % 3 == 0 else 'glow')
        for y in (1.75, 2.25, 2.75):
            cone(b, (sg * 1.38, y, 1.55), (sg, 0, .1), .07, .34)
        p = Vector((sg * .86, 3.55, 1.86))
        m = mat_at(p, (0, 1, .05), X)
        b.lathe([(.09, -.22), (.20, -.06), (.21, .07), (.17, .07), (.16, .03)], 'rust', 18, mat=m)
        b.lathe([(.16, .025), (.11, .065), (0, .08)], 'glow', 16, mat=m)
        for k in (-.08, 0, .08):
            b.tube([m @ Vector((k, -.18, .09)), m @ Vector((k, 0, .12)), m @ Vector((k, .18, .09))], .014, 'steel', sides=5)
        # exhaust stacks
        x = sg * 1.10
        pipe(b, [(sg * .8, 1.75, 1.15), (x, 1.46, 1.45), (x, 1.44, 2.6), (x, 1.40, 3.55)], .13, 'rust' if sg > 0 else 'steel', 14, clamps=3)
        for z in (3.28, 3.52):
            disc(b, (x, 1.405, z), UP, .165, .07, 'metal_plate', 14)
        disc(b, (x, 1.40, 3.585), UP, .10, .02, 'rubber', 12)
        pipe(b, [(x, 1.46, 2.95), (sg * .7, 1.62, 2.75)], .045, 'steel')
    # snow plough with spikes
    def blade(x, t):
        a = abs(x) / 1.70
        y = 4.12 - .62 * a ** 1.4 + .20 * sin(pi * t * .9) * -1 + .12 * t
        return Vector((x, y, .28 + t * (1.30 - .22 * a)))
    xs = [-1.70 + 3.4 * i / 10 for i in range(11)]
    for i in range(10):
        verts, faces = [], []
        n = 5
        for x in (xs[i] + .008, xs[i + 1] - .008):
            for k in range(n + 1):
                verts.append(blade(x, k / n))
            for k in range(n + 1):
                verts.append(blade(x, k / n) - Y * .09)
        m = 2 * (n + 1)
        ring = list(range(n + 1)) + list(range(2 * n + 1, n, -1))
        for j in range(len(ring)):
            a, c = ring[j], ring[(j + 1) % len(ring)]
            faces.append((a, c, c + m, a + m))
        faces += [tuple(ring[::-1]), tuple(m + k for k in ring)]
        b.add(verts, faces, ('rust', 'metal_plate', 'rust', 'steel', 'rust')[i % 5], angle=35)
        xc = (xs[i] + xs[i + 1]) / 2
        for t in (.16, .86):
            rivet(b, blade(xc, t) + Y * .004, Y, .04)
        cone(b, blade(xc, .08), (xc * .25, 1, -.08), .07, .30)
        if i % 2 == 0:
            cone(b, blade(xc, 1.0) - Y * .04, (xc * .2, .5, 1), .065, .42)
    b.tube([blade(x, .52) + Y * .03 for x in xs], .055, 'steel', sides=8)
    for x in (-1.0, -.4, .4, 1.0):
        b.beam(blade(x, .35) - Y * .1, (x * .55, 3.25, 1.05), .16, 'metal_plate')
        b.rod(blade(x, .75) - Y * .1, (x * .6, 3.45, 1.55), .06, 'brass', 10)
    # tanker
    R, ZC = 1.06, 2.10
    prof = [(0, -2.32), (.55, -2.28), (.90, -2.16), (R, -1.90), (R, 1.90), (.90, 2.16), (.55, 2.28), (0, 2.32)]
    tm = M((0, -.95, ZC), (-90, 0, 0))
    b.lathe(prof, 'metal_painted', 40, mat=tm, angle=35)
    for y in (-2.55, -1.60, -.65, .30, 1.0):
        b.lathe([(R + .005, -.07), (R + .055, -.05), (R + .055, .05), (R + .005, .07)], 'rust', 40, mat=M((0, y, ZC), (-90, 0, 0)))
        for k in range(9):
            a = pi * (.08 + .84 * k / 8)
            rivet(b, (cos(a) * (R + .055), y, ZC + sin(a) * (R + .055)), (cos(a), 0, sin(a)), .03)
    for y in (-2.55, -.65, 1.0):
        for sg in (1, -1):
            b.beam((sg * .60, y, .95), (sg * .82, y, 1.45), .22, 'metal_plate', h=.14)
    def on_tank(y, a, sy, sa, slot, lift=.02, riv=3):
        n = Vector((cos(a), 0, sin(a)))
        verts, faces = [], []
        m = 5
        for rr in (R + lift, R + lift + .035):
            for j in range(m + 1):
                aa = a - sa / 2 + sa * j / m
                for yy in (y - sy / 2, y + sy / 2):
                    verts.append(Vector((cos(aa) * rr, yy, ZC + sin(aa) * rr)))
        o = 2 * (m + 1)
        for j in range(m):
            k = j * 2
            faces.append((k, k + 1, k + 3, k + 2))
            faces.append((o + k, o + k + 2, o + k + 3, o + k + 1))
            faces.append((k, k + 2, o + k + 2, o + k))
            faces.append((k + 1, o + k + 1, o + k + 3, k + 3))
        faces += [(0, o, o + 1, 1), (2 * m, 2 * m + 1, o + 2 * m + 1, o + 2 * m)]
        b.add(verts, faces, slot, angle=30)
        for j in range(riv):
            aa = a + sa * .42 * lerp(-1, 1, j / (riv - 1))
            for yy in (y - sy * .42, y + sy * .42):
                rivet(b, (cos(aa) * (R + lift + .035), yy, ZC + sin(aa) * (R + lift + .035)), (cos(aa), 0, sin(aa)), .028)
    on_tank(-2.05, pi * .72, .80, .75, 'rust')
    on_tank(-1.10, pi * .20, .72, .90, 'rust')
    on_tank(-.20, pi * .80, .68, .55, 'steel')
    on_tank(.62, pi * .30, .55, .65, 'metal_plate')
    on_tank(-1.95, pi * .28, .50, .45, 'brass')
    on_tank(.68, pi * .70, .50, .50, 'rust', .03, 2)
    # walkway on top: grating, rails, hatches
    zt = ZC + R
    b.box((.78, 3.9, .05), (0, -1.0, zt + .06), 'rubber', bevel=0)
    for i in range(26):
        b.box((.80, .055, .035), (0, -2.9 + i * .152, zt + .10), 'steel', bevel=0)
    for sg in (1, -1):
        pipe(b, [(sg * .44, -2.95, zt + .10), (sg * .44, .95, zt + .10)], .045, 'metal_plate', smooth=False)
        pipe(b, [(sg * .56, -2.95, zt + .48), (sg * .56, .95, zt + .48)], .035, 'rust', smooth=False)
        for i in range(6):
            y = -2.95 + i * .78
            b.rod((sg * .50, y, zt - .10), (sg * .56, y, zt + .48), .030, 'steel', 8)
        for i in range(12):
            led(b, (sg * .42, -2.75 + i * .33, zt + .16), UP, Y, .09, .055, 'glow2' if i % 4 == 0 else 'glow')
        pipe(b, [(sg * .9, 1.0, ZC + .55), (sg * 1.18, .2, ZC + .1), (sg * 1.14, -1.5, ZC - .45), (sg * .95, -3.0, 1.35)], .075, 'rubber', 10, clamps=4)
    for y in (-2.05, -.30):
        b.lathe([(.34, 0), (.34, .10), (.28, .14), (.28, .18), (.12, .24), (0, .25)], 'brass' if y < -1 else 'rust', 24, mat=M((0, y, zt + .08)))
        b.tube([(cos(a) * .17, y + sin(a) * .17, zt + .38) for a in [j * pi / 8 for j in range(16)]], .024, 'steel', sides=6, closed=True)
        for k in range(4):
            a = k * pi / 2
            b.rod((0, y, zt + .30), (cos(a) * .17, y + sin(a) * .17, zt + .38), .018, 'steel', 6)
    # cargo lashed on the walkway
    b.tube([(-.05, .25, zt + .30), (0, .45, zt + .34), (.02, .75, zt + .30)], [.16, .22, .17], 'fabric', sides=14)
    for y in (.35, .66):
        b.tube([(cos(a) * .235, y, zt + .33 + sin(a) * .235) for a in [pi * (-.15 + 1.3 * j / 10) for j in range(11)]], .022, 'rubber', sides=6)
    b.box((.44, .52, .36), (.06, -1.15, zt + .30), 'rust', rot=(0, 0, 9), bevel=.04)
    for y in (-1.30, -1.00):
        b.box((.48, .05, .39), (.06, y, zt + .30), 'metal_plate', rot=(0, 0, 9), bevel=0)
    # cannon on the cab roof
    b.lathe([(.56, 0), (.52, .18), (.38, .24)], 'metal_plate', 28, mat=M((0, 2.15, 2.92)), bevel=.02)
    b.box((.74, .84, .42), (0, 2.10, 3.36), 'rust', taper=(.75, .8), bevel=.05)
    plate(b, (.52, .48, .05), (0, 2.05, 3.57), UP, X, 'metal_plate', 4, .022)
    b.rod((0, 2.45, 3.34), (0, 3.60, 3.34), .14, 'steel', 16)
    b.rod((0, 3.50, 3.34), (0, 4.20, 3.34), .095, 'steel', 14)
    for y in (2.55, 2.95, 3.35):
        b.rod((0, y, 3.34), (0, y + .09, 3.34), .175, 'metal_plate', 16)
    b.rod((0, 4.02, 3.34), (0, 4.24, 3.34), .14, 'rust', 14)
    b.lathe([(.06, 0), (.085, .02), (0, .025)], 'rubber', 12, mat=M((0, 4.24, 3.34), (-90, 0, 0)))
    for x in (-.16, .16):
        led(b, (x, 1.67, 3.36), (0, -1, 0), X, .09, .09, 'glow2')
    # rear platform: war drums, drummer, speakers, mast
    b.box((2.5, .80, .14), (0, -3.72, 1.22), 'metal_plate', bevel=.03)
    for i in range(14):
        b.box((.05, .74, .03), (-1.15 + i * .177, -3.72, 1.30), 'steel', bevel=0)
    for x, r in ((-.78, .40), (.82, .32)):
        p = Vector((x, -3.62, 1.30))
        b.lathe([(r * .82, 0), (r, .14), (r, .40), (r * .86, .52)], 'rust', 22, mat=M(tuple(p)))
        b.lathe([(r * .86, .50), (r * .80, .55), (0, .56)], 'fabric', 22, mat=M(tuple(p)))
        for z in (.13, .42):
            b.tube([p + Vector((cos(a) * (r + .012), sin(a) * (r + .012), z)) for a in [j * pi / 10 for j in range(20)]], .028, 'brass', sides=6, closed=True)
        for k in range(8):
            a = k * pi / 4
            b.rod(p + Vector((cos(a) * (r + .02), sin(a) * (r + .02), .13)), p + Vector((cos(a + .4) * (r + .02), sin(a + .4) * (r + .02), .42)), .012, 'steel', 6)
    person(b, (0, -3.60, 1.82), lean=.35, s=1.15, cape=True, hands=[(-.62, -3.62, 2.12), (.62, -3.62, 2.02)], legs=True, helm='rust')
    for sg in (1, -1):
        b.rod((sg * .62, -3.62, 2.12), (sg * .80, -3.62, 1.98), .03, 'steel', 8)
        pipe(b, [(sg * 1.20, -3.34, 1.28), (sg * 1.20, -3.34, 3.35), (sg * .55, -3.20, 3.75)], .075, 'steel', 10, smooth=False)
        for z, x, sc in ((2.55, 1.30, 1.0), (3.12, 1.22, .82)):
            m = mat_at((sg * x, -3.46, z), (sg * .25, -1, -.05), X)
            b.lathe([(.07, -.14), (.10, .02), (.19 * sc, .14), (.33 * sc, .26), (.30 * sc, .27), (.16 * sc, .18), (.05, .08)],
                    'metal_painted' if z < 3 else 'rust', 20, mat=m, closed=False, angle=45)
            b.lathe([(.07, .09), (.04, .14), (0, .15)], 'rubber', 10, mat=m)
        for i in range(3):
            led(b, (sg * 1.20, -3.425, 1.55 + i * .22), (0, -1, 0), X, .09, .11, 'glow2')
    b.rod((-.55, -3.20, 3.75), (.55, -3.20, 3.75), .06, 'steel', 8)
    pipe(b, [(.35, -3.20, 3.72), (.36, -3.22, 4.55)], .05, 'rust')
    for z, w in ((4.15, .42), (4.40, .28)):
        b.rod((.36 - w, -3.22, z), (.36 + w, -3.22, z), .022, 'steel', 6)
        for sg in (1, -1):
            led(b, (.36 + sg * w, -3.23, z), (0, -1, 0), X, .06, .06, 'glow2' if z > 4.2 else 'glow')
    b.add([(.37, -3.25, 4.10), (.37, -4.02, 4.02), (.37, -3.72, 3.86), (.37, -4.08, 3.68), (.37, -3.25, 3.66),
           (.40, -3.25, 4.10), (.40, -4.02, 4.02), (.40, -3.72, 3.86), (.40, -4.08, 3.68), (.40, -3.25, 3.66)],
          [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], 'fabric')
    # tail: bumper, spikes, lamp clusters, ladder
    b.box((2.9, .16, .34), (0, -4.10, .92), 'rust', bevel=.04)
    for x in (-1.32, -.95, .95, 1.32):
        cone(b, (x, -4.18, .92), (0, -1, 0), .07, .07)
    for sg in (1, -1):
        for i in range(3):
            for k in range(2):
                led(b, (sg * (.30 + i * .17), -4.19, .85 + k * .15), (0, -1, 0), X, .10, .09, 'glow2')
        b.box((.55, .09, .42), (sg * 1.40, -3.55, .80), 'rubber', rot=(-12, 0, 0), bevel=.02)
    for x in (-.24, .24):
        b.rod((x - .0, -3.36, 1.35), (x, -3.02, ZC + R + .5), .035, 'steel', 8)
    for i in range(8):
        k = i / 7
        b.rod((-.24, lerp(-3.34, -3.05, k), lerp(1.55, ZC + R + .3, k)), (.24, lerp(-3.34, -3.05, k), lerp(1.55, ZC + R + .3, k)), .024, 'rust', 6)
    # side skirts
    for sg in (1, -1):
        for y, l, sl in ((1.05, 1.25, 'rust'), (-1.65, 1.0, 'metal_plate')):
            plate(b, (l, .52, .07), (sg * 1.48, y, 1.08), (sg, 0, .18), Y, sl, 5, .03)
            for i in range(3):
                cone(b, (sg * 1.52, y + (i - 1) * l * .3, .95), (sg, 0, -.1), .06, .22)

def sized(fn, k, kx=1.0):
    """uniform scale about the ground centre, to hit the specified length"""
    def run(b):
        fn(b)
        lo, hi = bounds(b.parts)
        off = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
        for p in b.parts:
            p.v = [Vector(((q.x - off.x) * k * kx, (q.y - off.y) * k, (q.z - off.z) * k)) for q in p.v]
    return run

PIECES = {
    'raider_moto': dict(fn=sized(moto, 3.6 / 3.765), size=(None, None, 3.6), budget=9000),
    'raider_buggy': dict(fn=sized(buggy, 5.0 / 5.398), size=(None, None, 5.0), budget=15000),
    'raider_truck': dict(fn=sized(truck, 8.5 / 9.182, 1.056), size=(3.4, None, 8.5), budget=24000),
}

_decimate = kit.decimate_to
def decimate_lod(ob, target):
    _decimate(ob, int(target * 4 / 3) if ob.name.endswith('_lod1') else target)   # lod1 = a third
kit.decimate_to = decimate_lod

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    names = [a for a in args if a in PIECES] or list(PIECES)
    reset()
    objs = {n: build_piece(n, **PIECES[n]) for n in names}
    write_manifest()
    if 'norender' not in args:
        add_vcol_preview()
        setup_render(800, 16, 10)
        for o in bpy.context.scene.collection.all_objects:
            if o.type == 'MESH':
                o.hide_render = True
        for n, o in objs.items():
            o.hide_render = False
            pts = [v.co for v in o.data.vertices]
            lo = Vector([min(p[i] for p in pts) for i in range(3)])
            hi = Vector([max(p[i] for p in pts) for i in range(3)])
            for tag, d in (('rear', (.22, -1, .62)), ('quarter', (.85, .7, .5))):
                render(os.path.join(PREV, '%s_%s.png' % (n, tag)), (lo + hi) / 2, (hi - lo).length / 2 * .82, d)
            o.hide_render = True
