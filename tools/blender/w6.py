"""World 6, Ciudad."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from shared import ring, lamp
from w5 import ladder, railing, flange

SIDES = ((0, -1), (1, 0), (0, 1), (-1, 0))

def pane(b, c, n, w, h, slot):
    """flat window quad facing n"""
    n = Vector(n).normalized()
    t = Vector((-n.y, n.x, 0)) * w / 2
    u = Vector((0, 0, h / 2))
    c = Vector(c)
    b.add([c - t - u, c + t - u, c + t + u, c - t + u], [(0, 1, 2, 3)], slot, recalc=False, tint=b.rng.random())

def facade(b, W, z0, z1, floor, bays, slot, style, lit=.3):
    """windows, pilasters and ledges around a square tier of width W"""
    nf = max(1, int((z1 - z0 - 2.0) / floor))
    bw = (W - 2.4) / bays
    for sx, sy in SIDES:
        n = Vector((sx, sy, 0))
        t = Vector((-sy, sx, 0))
        face = n * (W / 2 + .06)
        for k in range(nf):
            z = z0 + 1.4 + floor * (k + .5)
            for i in range(bays):
                u = (i + .5) * bw - (W - 2.4) / 2
                on = b.rng.random() < lit
                if style == 0:
                    pane(b, face + t * u + Vector((0, 0, z)), n, bw * .55, floor * .66, 'glow' if on else 'glass')
                elif style == 1:
                    for s in (-.22, .22):
                        pane(b, face + t * (u + s * bw) + Vector((0, 0, z)), n, bw * .3, floor * .6, 'glow' if on else 'glass')
                else:
                    pane(b, face + t * u + Vector((0, 0, z)), n, bw * .86, floor * .48, 'glow' if on else 'glass')
        if style != 2:
            for i in range(bays + 1):
                u = i * bw - (W - 2.4) / 2
                H = z1 - z0 + (1.6 if i % 2 == 0 else 0)
                p = n * (W / 2 + .3) + t * u + Vector((0, 0, z0 + H / 2))
                b.box((.62 if sy else .7, .7 if sy else .62, H), tuple(p), slot, bevel=.14 if i % 2 == 0 else .08, max_edge=7)
                if i % 2 == 0 and b.hi:
                    b.box((.3, .3, 1.6), tuple(p + Vector((0, 0, H / 2 + .5))), 'brass', taper=(.2, .2), bevel=0)
        else:
            for k in range(0, nf, 2):
                p = n * (W / 2 + .35) + Vector((0, 0, z0 + 1.4 + floor * k))
                b.box((W - .6 if sy else .7, .7 if sy else W - .6, .38), tuple(p), 'metal_plate', bevel=.09, max_edge=6)

def tier(b, W, z0, z1, floor=4.0, bays=6, slot='concrete', style=0, lit=.3, band='metal_plate'):
    b.box((W, W, z1 - z0), (0, 0, (z0 + z1) / 2), slot, bevel=.5, max_edge=6.0)
    facade(b, W, z0, z1, floor, bays, slot, style, lit)
    b.box((W + 1.5, W + 1.5, .8), (0, 0, z1 + .2), band, bevel=.2, max_edge=6)
    b.box((W + .9, W + .9, .5), (0, 0, z0 + .7), 'brass' if style == 0 else 'metal_painted', bevel=.12, max_edge=6)
    if b.hi:
        for sx, sy in SIDES:
            t = Vector((-sy, sx, 0))
            for i in range(7):
                p = Vector((sx, sy, 0)) * (W / 2 + .5) + t * ((i - 3) * W / 7.4) + Vector((0, 0, z1 - .7))
                b.box((.55, .55, 1.0), tuple(p), band, taper=(1.25, 1.25), bevel=0)

def riser(b, p0, z0, z1, r, slot):
    x, y = p0
    b.tube([(x, y, z0), (x, y, (z0 + z1) / 2), (x, y, z1)], r, slot, sides=8, max_edge=8)
    z = z0 + 5
    while z < z1 - 2:
        b.cyl(r * 1.4, .4, (x, y, z), 'metal_plate', segs=8, bevel=0)
        z += 14

def rooftank(b, x, y, z, r, h):
    for i in range(4):
        a = i * pi / 2 + pi / 4
        b.beam((x + cos(a) * r * .8, y + sin(a) * r * .8, z), (x + cos(a) * r * .8, y + sin(a) * r * .8, z + 1.6), .18, 'metal_plate', bevel=0)
    b.lathe([(r, 1.5), (r, 1.5 + h), (r * 1.08, 1.6 + h), (0, 2.4 + h + r * .4)], 'rust', 16, mat=M((x, y, z)), bevel=.05)

def base_block(b, W, h):
    b.box((W, W, 1.2), (0, 0, .6), 'concrete', bevel=.3, max_edge=6)
    b.box((W - 1.6, W - 1.6, h - 1.2), (0, 0, 1.2 + (h - 1.2) / 2), 'metal_plate', bevel=.6, max_edge=6)
    for sx, sy in SIDES:
        t = Vector((-sy, sx, 0))
        n = Vector((sx, sy, 0))
        for i in range(-2, 3):
            p = n * (W / 2 - .5) + t * i * (W / 5.6)
            b.box((1.1, 1.1, h - .8), tuple(p + Vector((0, 0, h / 2))), 'concrete', bevel=.25, taper=(.8, .8), max_edge=6)
            if i < 2:
                pane(b, n * (W / 2 - .74) + t * (i + .5) * (W / 5.6) + Vector((0, 0, h * .48)), n, W / 9, h * .6, 'glow2' if (i + sx) % 3 == 0 else 'glow')

def tower_a(b):
    """art deco stepped"""
    base_block(b, 24, 12)
    tier(b, 21.5, 12, 68, bays=6, slot='sandstone', style=0)
    tier(b, 17, 68, 108, bays=5, slot='sandstone', style=0, lit=.34)
    tier(b, 13, 108, 134, bays=4, slot='sandstone', style=0, lit=.4)
    tier(b, 8.5, 134, 148, bays=3, slot='metal_painted', style=1, lit=.6, band='brass')
    b.lathe([(4.6, 148.5), (3.6, 152), (3.9, 152.5), (2.2, 157), (2.5, 157.5), (1.0, 163), (.3, 170), (0, 172)], 'brass', 8, bevel=.15, max_edge=4)
    ring(b, (0, 0, 152.6), 4.1, .2, 'glow', segs=24, sides=6)
    b.lathe([(0, -.6), (.6, 0), (0, .9)], 'glow2', 8, mat=M((0, 0, 172)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            riser(b, (sx * 10.95, sy * 10.95), 12, 69, .42, 'rust')
            b.box((2.6, 2.6, 7), (sx * 8.8, sy * 8.8, 71), 'sandstone', bevel=.3, taper=(.5, .5), max_edge=4)
            b.box((2.0, 2.0, 6), (sx * 6.9, sy * 6.9, 111), 'metal_painted', bevel=.3, taper=(.4, .4), max_edge=4)
    rooftank(b, 9.3, 0, 68.6, 1.4, 3)

def tower_b(b):
    """industrial: banded floors with exposed core, pipes and ducts"""
    base_block(b, 24, 10)
    tier(b, 22, 10, 46, floor=4.5, bays=4, slot='concrete', style=2, lit=.28)
    b.box((15, 15, 8), (0, 0, 50), 'metal_plate', bevel=.6, max_edge=4)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.beam((sx * 9.8, sy * 9.8, 46), (sx * 9.8, sy * 9.8, 54), 1.0, 'rust')
            b.beam((sx * 9.8, sy * 9.8, 46), (sx * 7.4, sy * 7.4, 54), .5, 'metal_plate')
    tier(b, 21, 54, 106, floor=4.3, bays=4, slot='concrete', style=2, lit=.3)
    tier(b, 18, 106, 146, floor=4.3, bays=5, slot='metal_painted', style=2, lit=.36)
    tier(b, 12, 146, 156, floor=4, bays=4, slot='rust', style=1, lit=.2)
    for x, y, r, slot, z0, z1 in ((-11.8, -5, .75, 'rust', 10, 108), (-11.8, -3, .45, 'brass', 10, 92), (11.8, 4, .9, 'metal_painted', 10, 130), (3, 11.8, .6, 'rust', 10, 146), (5, 11.8, .35, 'steel', 30, 146), (-6, -11.8, .5, 'metal_painted', 10, 56)):
        riser(b, (x, y), z0, z1, r, slot)
    for z, x in ((30, -6), (72, 5), (90, -4), (124, 3)):
        W = 22 if z < 50 else (21 if z < 106 else 18)
        b.box((4, 2.4, 3), (x, -W / 2 - 1.2, z), 'metal_painted', bevel=.35, max_edge=3)
        b.cyl(.9, .5, (x - .8, -W / 2 - 2.4, z), 'rubber', rot=(90, 0, 0), segs=14)
        b.cyl(.9, .5, (x + 1.1, -W / 2 - 2.4, z), 'rubber', rot=(90, 0, 0), segs=14)
    rooftank(b, -3, -3, 156.6, 2.4, 5)
    rooftank(b, 3, 2, 156.6, 1.6, 3.6)
    b.truss((2.5, -3, 157), (2.5, -3, 172), 1.4, 'metal_plate', chord=.2, bays=7)
    b.lathe([(0, -.5), (.5, 0), (0, .7)], 'glow2', 8, mat=M((2.5, -3, 172.5)))
    for sx, sy in SIDES:
        b.box((.4 if sx else 12, 12 if sx else .4, .9), (sx * 9.3, sy * 9.3, 146.9), 'glow', bevel=.1, max_edge=4)

def tower_c(b):
    """twin shafts with bridges and crown"""
    base_block(b, 24, 14)
    tier(b, 22, 14, 34, floor=4.6, bays=6, slot='sandstone', style=1, lit=.4)
    for sx, top in ((-1, 124), (1, 108)):
        start = len(b.parts)
        tier(b, 9.6, 34.5, top, floor=4.2, bays=3, slot='concrete', style=0, lit=.34)
        tier(b, 7, top, top + 14, floor=3.8, bays=2, slot='metal_painted', style=1, lit=.55, band='brass')
        b.lathe([(4.6, top + 14.5), (4.2, top + 17), (3.0, top + 19.5), (1.0, top + 21), (.25, top + 24), (0, top + 30)], 'brass', 16, bevel=.1, max_edge=4)
        b.lathe([(0, -.5), (.5, 0), (0, .8)], 'glow2', 8, mat=M((0, 0, top + 30)))
        for p in b.parts[start:]:
            p.v = [q + Vector((sx * 6.0, 0, 0)) for q in p.v]
    for z in (52, 76, 98):
        b.box((2.8, 4.4, 3.2), (0, 0, z), 'metal_plate', bevel=.4, max_edge=2.5)
        for y in (-2.25, 2.25):
            pane(b, (0, y, z + .3), (0, y, 0), 2.2, 1.6, 'glow')
        for y in (-2.6, 2.6):
            b.tube([(-2, y, z - 4), (0, y, z - 1.6), (2, y, z - 4)], .3, 'brass', sides=8)
    for y in (-11.3, 11.3):
        for x in (-7, 0, 7):
            riser(b, (x, y), 14, 34, .5, 'metal_painted')
    rooftank(b, 0, -7.5, 34.6, 2.0, 4)
    rooftank(b, 0, 7.5, 34.6, 1.5, 3)

def antenna(b):
    b.box((6, 6, .8), (0, 0, .4), 'concrete', bevel=.2, max_edge=1.2)
    for i in range(4):
        a = i * pi / 2 + pi / 4
        b.beam((cos(a) * 3.0, sin(a) * 3.0, .7), (cos(a) * .85, sin(a) * .85, 16), .26, 'metal_painted', max_edge=2)
    def corner(i, z):
        a = i * pi / 2 + pi / 4
        r = lerp(3.0, .85, (z - .7) / 15.3)
        return Vector((cos(a) * r, sin(a) * r, z))
    zs = [.8, 3.6, 6.2, 8.6, 10.8, 12.8, 14.5, 16]
    for k in range(len(zs) - 1):
        for i in range(4):
            b.beam(corner(i, zs[k]), corner((i + 1) % 4, zs[k]), .12, 'steel', bevel=0)
            b.beam(corner(i, zs[k]), corner((i + 1) % 4, zs[k + 1]), .1, 'metal_plate', bevel=0)
            b.beam(corner((i + 1) % 4, zs[k]), corner(i, zs[k + 1]), .1, 'metal_plate', bevel=0)
    b.truss((0, 0, 16), (0, 0, 25), .9, 'rust', chord=.14, bays=8)
    b.lathe([(.3, 25), (.22, 27), (.09, 27.2), (.06, 29.4), (0, 29.6)], 'metal_painted', 12)
    for z, w in ((27.6, 1.6), (28.5, 1.2)):
        for rz in (0, 90):
            b.box((w, .07, .07), (0, 0, z), 'steel', rot=(0, 0, rz), bevel=.01)
    b.lathe([(0, -.2), (.22, .05), (0, .4)], 'glow2', 10, mat=M((0, 0, 29.6)))
    for z, r in ((16, 1.9), (25, 1.2)):
        b.lathe([(0, z), (r, z), (r, z + .15), (0, z + .15)], 'metal_plate', 16)
        railing(b, [(cos(i * pi / 6) * r * .95, sin(i * pi / 6) * r * .95, z + .15) for i in range(12)], .9, True)
    for z, a, r in ((19, 0, 1.3), (21.5, 2.4, .95), (17.8, 4.0, .8), (13, 1.2, 1.1)):
        d = Vector((cos(a), sin(a), 0))
        off = d * (1.5 if z < 16 else .75)
        mat = Matrix.Translation(off + Vector((0, 0, z))) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        b.lathe([(0, 0), (r * .6, .06), (r, .32), (r * .95, .4), (r * .55, .18), (0, .12)], 'metal_painted', 28, mat=mat, angle=50)
        b.rod(off + Vector((0, 0, z)), off + d * .85 + Vector((0, 0, z)), .05, 'steel', 6)
        b.lathe([(0, .82), (.1, .9), (0, 1.0)], 'brass', 8, mat=mat)
    for i in range(6):
        a = i * pi / 3
        b.box((.4, .16, 1.8), (cos(a) * .9, sin(a) * .9, 23.6), 'concrete', rot=(0, 0, math.degrees(a) + 90), bevel=.07)
    ladder(b, 0, -.6, 16, 25, .45)
    for z in (6.2, 12.8):
        for i in range(4):
            b.lathe([(0, -.12), (.12, 0), (0, .18)], 'glow', 8, mat=M(tuple(corner(i, z) * 1.0)))
    b.box((1.8, 1.4, 1.6), (0, 0, 1.6), 'metal_painted', bevel=.2, max_edge=.8)
    b.box((.5, .06, .9), (.3, -.72, 1.5), 'glow', bevel=.02)

def billboard(b):
    for x in (-3.6, 3.6):
        b.box((1.2, 1.4, .4), (x, .2, .2), 'concrete', bevel=.1)
        b.truss((x, .35, .4), (x, .35, 4.0), .55, 'metal_plate', chord=.11, bays=5, up=(0, 1, 0))
        b.beam((x, 1.6, .2), (x, .5, 3.6), .2, 'rust')
    zc = 7.2
    b.box((12.0, .45, 7.0), (0, .25, zc), 'metal_plate', bevel=.12, max_edge=1.2)
    for z in (zc - 3.35, zc + 3.35):
        b.box((12.0, .4, .3), (0, -.1, z), 'metal_painted', bevel=.09, max_edge=1.0)
    for x in (-5.85, 5.85):
        b.box((.3, .4, 6.4), (x, -.1, zc), 'metal_painted', bevel=.09, max_edge=1.0)
    for i in range(3):
        b.box((3.66, .1, 6.2), ((i - 1) * 3.74, -.04, zc), 'glow', bevel=.03, max_edge=1.5)
    b.bolts([(x, -.32, z) for x in (-5.85, -3, 0, 3, 5.85) for z in (zc - 3.35, zc + 3.35)], .08, (0, -1, 0))
    for x in (-4, 0, 4):
        b.tube([(x, -.1, zc + 3.5), (x, -.9, zc + 4.0), (x, -1.2, zc + 3.75)], .06, 'steel', sides=6)
        b.lathe([(.08, .05), (.3, -.25), (.22, -.22), (0, -.2)], 'metal_painted', 12, mat=M((x, -1.2, zc + 3.75), (-30, 0, 0)))
        b.lathe([(0, -.3), (.18, -.22), (0, -.18)], 'glow2', 10, mat=M((x, -1.22, zc + 3.74), (-30, 0, 0)))
    b.box((11.4, 1.0, .12), (0, -.55, zc - 3.65), 'rust', bevel=.03, max_edge=1.2)
    railing(b, [(x, -1.0, zc - 3.6) for x in (-5.6, -3.7, -1.85, 0, 1.85, 3.7, 5.6)], .9)
    ladder(b, -4.4, .05, .4, zc - 3.6, .5)
    for x in (-3.6, 3.6):
        b.beam((x, .35, 4.0), (x, .4, zc + 2), .3, 'metal_plate')
    b.beam((-3.6, .5, .6), (3.6, .5, 3.6), .1, 'steel')
    b.beam((3.6, .5, .6), (-3.6, .5, 3.6), .1, 'steel')

def truss_bridge(b):
    """18 wide (X), 24 long (Y), origin at deck centre"""
    for i in range(6):
        y = -10 + i * 4
        b.box((15.6, 3.94, .35), (0, y, -.18), 'asphalt', bevel=.04, max_edge=1.4)
        b.box((.2, 1.8, .06), (0, y, .02), 'glow', bevel=.015)
        b.box((17.6, .4, .8), (0, y - 2, -.75), 'metal_plate', bevel=.07, max_edge=1.4)
    b.box((17.6, .4, .8), (0, 11.8, -.75), 'metal_plate', bevel=.07, max_edge=1.4)
    for x in (-5, 0, 5):
        b.box((.35, 24, .55), (x, 0, -.65), 'rust', bevel=.06, max_edge=1.6)
    for sx in (-1, 1):
        x = sx * 8.5
        b.box((.55, 24, .7), (x, 0, -.25), 'metal_painted', bevel=.1, max_edge=1.2)
        b.box((.4, 24, .3), (sx * 7.85, 0, .2), 'metal_plate', bevel=.07, max_edge=1.2)
        b.box((.08, 23.6, .1), (sx * 7.62, 0, .24), 'glow2', bevel=.02, max_edge=2)
        top = [(x, -12, .2), (x, -8, 4.2), (x, -4, 5.2), (x, 0, 5.6), (x, 4, 5.2), (x, 8, 4.2), (x, 12, .2)]
        for i in range(6):
            b.beam(top[i], top[i + 1], .5, 'metal_painted', max_edge=1.5)
        for i in range(1, 6):
            y = top[i][1]
            b.beam((x, y, 0), top[i], .32, 'metal_plate', max_edge=1.5)
            if i < 5:
                a, c = (top[i], (x, top[i + 1][1], 0)) if y < 0 else ((x, y, 0), top[i + 1])
                b.beam(a, c, .26, 'steel', max_edge=1.5)
        for i in range(1, 6):
            for dz in (0, 1):
                p = Vector(top[i]) if dz else Vector((x, top[i][1], -.05))
                b.box((.62, .9, .9), tuple(p), 'metal_plate', bevel=.12)
                b.bolts([p + Vector((sx * .33, j * .28, k * .28)) for j in (-1, 1) for k in (-1, 1)], .09, (sx, 0, 0))
        for i in (2, 4):
            lamp(b, (sx * 8.0, top[i][1], top[i][2] - .2), 1.0)
        for i in range(7):
            b.beam((sx * 7.85, -12 + i * 4, .2), (sx * 7.85, -12 + i * 4, 1.1), .12, 'metal_plate', bevel=0)
        b.tube([(sx * 7.85, y, 1.1) for y in (-12, -6, 0, 6, 12)], .08, 'steel', sides=6, max_edge=2)
        for y in (-12, 12):
            b.box((1.0, 1.0, 1.1), (x, y, -.4), 'concrete', bevel=.2)
    for y, z in ((-4, 5.2), (0, 5.6), (4, 5.2)):
        b.beam((-8.5, y, z), (8.5, y, z), .3, 'metal_plate', max_edge=1.5)
    for y0, y1, z0, z1 in ((-4, 0, 5.2, 5.6), (0, 4, 5.6, 5.2)):
        b.beam((-8.5, y0, z0), (8.5, y1, z1), .16, 'steel', max_edge=2)
        b.beam((8.5, y0, z0), (-8.5, y1, z1), .16, 'steel', max_edge=2)

def street_lamp(b):
    b.lathe([(.42, 0), (.42, .15), (.26, .3), (.2, .9), (.13, 1.1)], 'metal_plate', 8, bevel=.03)
    b.bolts([(cos(i * pi / 2 + .4) * .32, sin(i * pi / 2 + .4) * .32, .2) for i in range(4)], .045)
    b.lathe([(.12, 1.0), (.085, 4), (.065, 6.8)], 'metal_painted', 12, max_edge=.8)
    for z in (1.15, 2.6, 6.2):
        b.lathe([(.13, -.06), (.16, 0), (.13, .06)], 'brass', 16, mat=M((0, 0, z)))
    for sg in (1, -1):
        pts = [(0, 0, 6.6), (sg * .25, 0, 7.3), (sg * .8, 0, 7.65), (sg * 1.35, 0, 7.5), (sg * 1.5, 0, 7.25)]
        b.tube(pts, [.06, .055, .05, .045, .04], 'metal_painted', sides=8)
        b.tube([(0, 0, 5.9), (sg * .4, 0, 6.55), (sg * .55, 0, 7.05), (sg * .3, 0, 7.0), (sg * .35, 0, 6.75)], .028, 'brass', sides=6)
        lamp(b, (sg * 1.5, 0, 7.3), .72)
    b.lathe([(.07, 6.8), (.14, 7.0), (.06, 7.2), (.02, 7.9), (0, 8.0)], 'brass', 12)
    b.box((.3, .22, .55), (0, -.16, 1.75), 'metal_painted', bevel=.04)
    b.box((.14, .02, .1), (0, -.28, 1.85), 'glow', bevel=.006)

def water_tank(b):
    for i in range(4):
        a = i * pi / 2 + pi / 4
        d = Vector((cos(a), sin(a), 0))
        b.box((.9, .9, .4), tuple(d * 3.4 + Vector((0, 0, .2))), 'concrete', bevel=.08)
        b.beam(d * 3.4 + Vector((0, 0, .3)), d * 2.7 + Vector((0, 0, 5.2)), .3, 'metal_plate', max_edge=1.2)
    for i in range(4):
        a0, a1 = i * pi / 2 + pi / 4, (i + 1) * pi / 2 + pi / 4
        def c(a, z):
            r = lerp(3.4, 2.7, (z - .3) / 4.9)
            return (cos(a) * r, sin(a) * r, z)
        for z0, z1 in ((.6, 2.8), (2.8, 5.0)):
            b.beam(c(a0, z0), c(a1, z1), .09, 'steel', bevel=0)
            b.beam(c(a1, z0), c(a0, z1), .09, 'steel', bevel=0)
            b.beam(c(a0, z1), c(a1, z1), .13, 'metal_plate', bevel=0)
    b.lathe([(0, 4.4), (1.6, 4.7), (3.1, 5.2), (3.1, 5.4)], 'metal_plate', 32, bevel=.06, max_edge=1.0)
    n = 32
    for i in range(n):
        a0, a1 = i * 2 * pi / n + .006, (i + 1) * 2 * pi / n - .006
        r = 3.0 + (i % 2) * .025
        b.loft([[Vector((cos(a) * rr, sin(a) * rr, z)) for a, rr in ((a0, r), (a1, r), (a1, r - .14), (a0, r - .14))] for z in (5.4, 7.4, 9.6)],
               'rust' if i % 7 == 3 else 'metal_painted', angle=30)
    for z in (5.7, 6.9, 8.2, 9.3):
        ring(b, (0, 0, z), 3.08, .065, 'metal_plate', segs=40, sides=6)
    b.lathe([(3.25, 9.5), (3.2, 9.75), (1.6, 10.9), (.4, 11.5), (.4, 11.75), (0, 11.8)], 'metal_plate', 16, bevel=.05, max_edge=1.0)
    b.lathe([(0, -.2), (.2, .05), (0, .4)], 'glow2', 8, mat=M((0, 0, 11.9)))
    ladder(b, 0, -3.35, .2, 10.0, .55)
    b.tube([(0, 0, 4.5), (0, 0, 2.0), (.8, 0, 1.2), (.8, 0, 0)], .3, 'rust', sides=12, max_edge=1.0)
    flange(b, (0, 0, 3.0), .3, (0, 0, 1))
    b.box((.8, .12, .4), (1.0, -2.97, 7.0), 'glow', rot=(0, 0, 19), bevel=.03)

PIECES = {
    'tower_a': dict(fn=tower_a, size=(24, None, 24), budget=25000, view=(.6, -1, .2)),
    'tower_b': dict(fn=tower_b, size=(24, None, 24), budget=25000, view=(.6, -1, .2)),
    'tower_c': dict(fn=tower_c, size=(24, None, 24), budget=25000, view=(.45, -1, .2)),
    'antenna': dict(fn=antenna, size=(None, 30, None), budget=12000),
    'billboard': dict(fn=billboard, size=(12, None, None), budget=12000, view=(.45, -1, .2)),
    'truss_bridge': dict(fn=truss_bridge, size=(18, None, 24), budget=25000, view=(.8, -1, .55)),
    'street_lamp': dict(fn=street_lamp, size=(None, 8, None), budget=12000),
    'water_tank': dict(fn=water_tank, size=(None, 12, None), budget=12000),
}
if __name__ == '__main__':
    run_group('w6', PIECES)
