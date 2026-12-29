"""Esculturas colosales del mundo 3, por campos de distancia: cara partida, cara de boca abierta, mano y guardián.
Unidades: 1 = un centésimo de la cabeza (mentón en y=0, coronilla en y=100). Ejes del juego: x derecha, y arriba, z hacia quien mira.
sh tools/blender/run.sh montana.py [nombres] [norender] [baja: ensayo rápido] [solo: no graba]
Con todas las obras graba public/models/montana.bin (lo lee src/render/esculturas.ts)."""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
import kit
from mathutils import Vector, Matrix
F = np.float32
kit.SLOTS.update({'fuego': ((1.0, .30, .02), 0, .4, 5.0)})
SHOTS = os.path.join(kit.ROOT, 'tools', 'shots', 'out')
RNG = np.random.RandomState(7)


# ================================================================ figuras
class P:
    """nube de puntos: tres matrices x, y, z"""
    def __init__(s, x, y, z): s.x, s.y, s.z = x, y, z
    def abs(s): return P(np.abs(s.x), s.y, s.z)
    def mueve(s, t, rz=0.0, ry=0.0, rx=0.0, c=(0, 0, 0)):
        """coordenadas de la pieza antes de girarla y llevarla a t (inversa)"""
        x, y, z = s.x - t[0] - c[0], s.y - t[1] - c[1], s.z - t[2] - c[2]
        if rz: k, q = np.cos(-rz), np.sin(-rz); x, y = x * k - y * q, x * q + y * k
        if rx: k, q = np.cos(-rx), np.sin(-rx); y, z = y * k - z * q, y * q + z * k
        if ry: k, q = np.cos(-ry), np.sin(-ry); z, x = z * k - x * q, z * q + x * k
        return P(x + c[0], y + c[1], z + c[2])

def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * F(.25)
def smax(a, b, k): return -smin(-a, -b, k)
def ss(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def elip(p, c, r):
    x, y, z = p.x - F(c[0]), p.y - F(c[1]), p.z - F(c[2])
    a = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
    b = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
    return (a * (a - 1) / np.maximum(b, F(1e-6))).astype(F)
def caps(p, a, b, ra, rb):
    a, b = np.array(a, F), np.array(b, F); d = b - a; L = float(d @ d) or 1e-6
    x, y, z = p.x - a[0], p.y - a[1], p.z - a[2]
    t = np.clip((x * d[0] + y * d[1] + z * d[2]) / L, 0, 1)
    return (np.sqrt((x - t * d[0]) ** 2 + (y - t * d[1]) ** 2 + (z - t * d[2]) ** 2) - (ra + (rb - ra) * t)).astype(F)
def tira(p, pts, r, k=2.0):
    d = None
    for i in range(len(pts) - 1):
        q = caps(p, pts[i], pts[i + 1], r[i], r[i + 1]); d = q if d is None else smin(d, q, k)
    return d
def caja(p, c, h, rnd=1.0):
    x, y, z = np.abs(p.x - c[0]) - (h[0] - rnd), np.abs(p.y - c[1]) - (h[1] - rnd), np.abs(p.z - c[2]) - (h[2] - rnd)
    return (np.sqrt(np.maximum(x, 0) ** 2 + np.maximum(y, 0) ** 2 + np.maximum(z, 0) ** 2) + np.minimum(np.maximum(np.maximum(x, y), z), 0) - rnd).astype(F)
def linea2(x, y, pts):
    """distancia en el plano a una quebrada"""
    d = None
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy or 1e-6
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / L, 0, 1); q = np.sqrt((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2)
        d = q if d is None else np.minimum(d, q)
    return d.astype(F)
def surco(d, c, hondo): return np.maximum(d, np.minimum(-c, d + hondo))   # quita una ranura de cierta hondura

TAB = np.random.RandomState(3).rand(32, 32, 32).astype(F) * 2 - 1
def ruido(x, y, z):
    ix, iy, iz = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32), np.floor(z).astype(np.int32)
    fx, fy, fz = x - ix, y - iy, z - iz
    fx, fy, fz = (f * f * (3 - 2 * f) for f in (fx, fy, fz)); o = 0
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1):
                o = o + TAB[(ix + i) & 31, (iy + j) & 31, (iz + k) & 31] * (fx if i else 1 - fx) * (fy if j else 1 - fy) * (fz if k else 1 - fz)
    return o.astype(F)
def fbm(x, y, z, o=4):
    a, s = .5, 0
    for _ in range(o): s = s + a * ruido(x, y, z); x, y, z, a = x * 2.03 + 11.3, y * 2.03 + 3.7, z * 2.03 + 7.1, a * .5
    return s
def quebrada(x0, y0, x1, y1, n, amp, seed):
    r = np.random.RandomState(seed); t = np.linspace(0, 1, n + 1); d = np.array([x1 - x0, y1 - y0]); u = np.array([-d[1], d[0]]) / np.hypot(*d); e = r.uniform(-amp, amp, n + 1); e[0] = 0
    return [(x0 + d[0] * k + u[0] * q, y0 + d[1] * k + u[1] * q) for k, q in zip(t, e)]


# ================================================================ la cara
def cara(p, boca=0.0, ira=0.0):
    """boca: cuánto baja la mandíbula"""
    if boca:   # el corte de la boca se estira hacia abajo
        y = p.y; m, A = 17.2, boca; y2 = np.where(y > m, y, np.where(y > m - A, m + (y - m) * .0, y + A)); w = 5.0
        y2 = y2 + 0; p = P(p.x, (y2 + (y - y2) * 0).astype(F), p.z); Y0 = y
    a = p.abs(); th = np.arctan2(p.x, p.z + 6)
    d = smin(elip(p, (0, 60, -6), (37.5, 42, 42)), elip(p, (0, 38, 3), (34, 42, 34)), 10); d = smin(d, elip(p, (0, 15.5, 4), (28.5, 20, 29)), 10)
    d = smax(d, p.z - 36.5, 9); d = smin(d, elip(p, (0, 74, 14), (32, 19, 25)), 8)
    d = smin(d, elip(a, (21.5, 38.5, 23.5), (12.5, 8, 11)), 8); d = smin(d, elip(a, (18.5, 23, 21.5), (12.5, 13, 12.5)), 9)      # pómulo y carrillo
    d = smin(d, elip(p, (0, 4.8, 29.5), (11.5, 7.2, 8.5)), 6)                                                          # mentón
    d = smin(d, tira(a, [(3.5, 56.5 - ira * 3.2, 36.5 + ira * 1.5), (16, 60.8 - ira * .6, 36 + ira), (26, 58.5 + ira * 2, 29), (32, 52 + ira * 2, 19)], [3.4, 3.7, 3.2, 2.0], 3), 3.4)   # ceja
    d = smax(d, -elip(a, (15.6, 49.6, 39.5), (10.8, 6.4, 9.5)), 4)                                                    # cuenca
    ojo = elip(a, (15.6, 49.0, 26.8), (10.6, 7.4, 9.4)); d = smin(d, ojo, 1.4)
    ex = (a.x - 15.6) / 9.6; q = 1 - ex * ex; sube, baja = 47.7 + 2.9 * q + ex * .5, 47.7 - 1.7 * q + ex * .5
    r2 = np.maximum(np.maximum(a.y - sube, baja - a.y), (np.abs(ex) - 1) * 9.6).astype(F); frente = p.z > 18
    d = np.where(frente, d - .95 * np.exp(-(np.maximum(r2, 0) - .75) ** 2 / .9).astype(F) * (r2 > -.6), d)               # labio del párpado
    d = np.where(frente, surco(d, r2, F(2.6)), d); pliegue = linea2(a.x, a.y, [(6.2, 50.4), (10, 54.2), (16, 55.6), (22, 53.8), (26.5, 49.6)]); d = np.where(frente, surco(d, pliegue - .5, F(1.1)), d)
    n = smin(caps(p, (0, 55.5, 34.5), (0, 33.5, 45.5), 3.5, 5.6), elip(p, (0, 30.6, 45.6), (6.4, 5.4, 6.2)), 3); n = smin(n, elip(a, (7.9, 29.2, 40.8), (5.7, 4.9, 6.2)), 2.6)   # nariz
    d = smin(d, n, 3.6); d = smax(d, -elip(a, (4.4, 25.6, 44), (2.7, 2.1, 3.4)), 1)
    d = np.where(frente, surco(d, linea2(p.x, p.y, [(0, 26), (0, 22.6)]) - 1.1, F(.9)), d)
    d = np.where(frente, surco(d, linea2(a.x, a.y, [(11.5, 29.5), (17.5, 24.5), (22.5, 16)]) - .55, F(.9)), d)          # surco de la nariz a la boca
    lab = tira(a, [(0, 19.9, 42.4), (6, 20.7, 41.6), (13, 19.6, 36.8), (19, 19.6, 30.5)], [2.7, 3.2, 2.4, 1.1], 2)
    lab = smin(lab, tira(a, [(0, 14.0, 41.4), (7, 14.5, 40.2), (13.5, 16.6, 36), (18.6, 18.9, 30.5)], [3.7, 3.5, 2.4, 1.1], 2), .8); d = smin(d, lab, 2.6)
    d = smax(d, -elip(p, (0, 9.4, 43.5), (9.5, 2.2, 4)), 3.5); d = smax(d, -elip(a, (21.4, 20.2, 31.5), (2.3, 2.8, 3.2)), 2)
    if not boca: d = np.where(frente, surco(d, linea2(a.x, a.y, [(0, 17.0), (6, 17.6), (13, 17.7), (20.5, 20.0)]) - .55, F(3.2)), d)
    # orejas largas con dilatador
    o = smax(elip(a, (38.2, 48, -5), (4.4, 13.5, 9)), -elip(a, (43, 49, -4), (3.2, 9.4, 5.6)), 1.5); o = smin(o, tira(a, [(39, 38, -3), (39.4, 24, -1), (38.6, 12, 1)], [3.2, 3.6, 5.4], 3), 2.5); d = smin(d, o, 2.2)
    # tocado: banda con rosetas, hojas y gradas de templo
    cas = smin(elip(p, (0, 60, -6), (37.5, 42, 42)), elip(p, (0, 74, 14), (32, 19, 25)), 8)
    ros = np.cos(th * 17) * np.cos((p.y - 77) * .62); band = smax(cas - 3.4 - .8 * np.clip(ros * 1.6, -.4, 1), np.abs(p.y - 77) - 4.6, 1.2); d = smin(d, band, .8)
    for y in (71.4, 82.6): d = smin(d, smax(cas - 4.6, np.abs(p.y - y) - 1.2, .8), .5)
    R = lambda y0: np.sqrt((p.x / .98) ** 2 + ((p.z + 3) / 1.02) ** 2)
    rr = R(0)
    for y0, r, h in ((84, 37, 12), (96, 32.5, 11), (107, 27, 10.5), (117, 21, 10), (126.5, 14.5, 9)):
        nich = np.cos(th * round(r * .62)) ; t = smax(rr - r + 1.1 * (nich > .35) * (np.abs(p.y - y0 - h * .42) < h * .3), np.abs(p.y - y0 - h / 2) - h / 2, 1.0); t = smin(t, smax(rr - r - 1.9, np.abs(p.y - y0 - h + 1.1) - 1.1, .6), .5); d = smin(d, t, .6)
    d = smin(d, elip(p, (0, 136, -3), (8, 11, 8)), 2)
    for j in range(-5, 6):
        w = .335 * j; g = 1.7 if j == 0 else 1.0 if abs(j) % 2 == 0 else .78; c = (np.sin(w) * 42, 83, np.cos(w) * 42 - 4); q2 = p.mueve(c, ry=w); q2 = q2.mueve((0, 0, 0), rx=-.16)
        hoja = np.maximum(elip(q2, (-3.4 * g, 5 * g, 0), (7.4 * g, 13.5 * g, 2.6)), elip(q2, (3.4 * g, 5 * g, 0), (7.4 * g, 13.5 * g, 2.6))); hoja = smax(hoja, -elip(q2, (0, 4 * g, 2.6), (2.4 * g, 6.6 * g, 1.3)), .6); d = smin(d, hoja, .7)
    # cuello con collar y peana de roca
    d = smin(d, elip(p, (0, -10, -8), (24, 30, 24)), 6); r3 = np.sqrt((p.x) ** 2 + ((p.z + 8) * 1.02) ** 2)
    for y, r in ((-12, 27), (-19, 30.5), (-26, 34)): d = smin(d, smax(r3 - r - .7 * np.cos(th * 40), np.abs(p.y - y) - 2.7, 1.2), .8)
    if boca:
        cy, ry = m - boca / 2, boca / 2 + 1.6; hueco = (((np.abs(p.x) / 16.4) ** 2.8 + (np.abs(Y0 - cy) / ry) ** 2.8) ** (1 / 2.8) - 1) * 13; hueco = np.maximum(hueco, -(p.z + 75)).astype(F); d = smax(d, -hueco, 2.2)
        q0 = P(p.x, Y0, p.z)
        for x in (-10.4, -5.2, 0, 5.2, 10.4): d = smin(d, caja(q0, (x, m - 1.6 - .012 * x * x, 35.5 - .05 * x * x), (2.35, 4.4, 3.2), 1.1), .5)          # dientes de arriba, como un dintel
        for x in (-12.6, 12.6): d = smin(d, caja(q0, (x, m - boca + 3.6, 30), (2.2, 6.2, 3), 1.1), .8)
    return d

def brasero(p): return elip(p, (0, 0, 0), (1, 1, 1))

def piedra(p, d, amp=1.0, seed=0.0, gr=1.0):
    """erosión, hiladas y desconchones; solo cerca de la superficie"""
    m = np.abs(d) < 5; x, y, z = p.x[m] * gr, p.y[m] * gr, p.z[m] * gr
    e = fbm(x * .17 + seed, y * .17, z * .17, 4) * .95 + np.abs(fbm(x * .05 + seed + 9, y * .24, z * .05, 4)) * -.8 + .2
    hil = y / 6.4 + ruido(x * .03, y * .02, z * .03) * .25; f = hil - np.floor(hil); j = np.minimum(f, 1 - f) * 6.4; e = e + .42 * np.exp(-(j / .42) ** 2)
    ang = np.arctan2(x, z + 8) * 7 + np.floor(hil) * 2.4; f = ang - np.floor(ang); j = np.minimum(f, 1 - f) * 5.2; e = e + .34 * np.exp(-(j / .4) ** 2) * (np.abs(x) > 3)
    des = fbm(x * .055 + 31 + seed, y * .055, z * .055, 3) + ruido(x * .3, y * .3, z * .3) * .03; e = e + 1.9 * ss(.25, .29, des) + 1.5 * ss(.36, .39, des)
    d = d.copy(); d[m] += (e * amp).astype(F); return d

def hombros(p, d, seed=0.0):
    """busto con pliegues que se deshace en roca según baja"""
    a = p.abs(); b = smin(elip(p, (0, -52, -14), (62, 34, 30)), elip(a, (52, -44, -12), (24, 20, 22)), 14); b = smin(b, elip(p, (0, -60, 2), (44, 30, 24)), 12)
    m = np.abs(b) < 14; x, y, z = p.x[m], p.y[m], p.z[m]; baja = ss(-44, -82, y); pl = np.cos((np.abs(x) * .55 + y * .28) * 1.1) * .9 * (1 - baja)
    b[m] += (pl + fbm(x * .05 + seed, y * .03, z * .05, 5) * (3 + 13 * baja) + np.abs(ruido(x * .13, y * .02 + seed, z * .13)) * -6 * baja).astype(F); return smin(d, b, 4)

def grietas(p, d, L):
    n = ruido(p.x * .35, p.y * .35, p.z * .2) * .8
    for pts, w, h in L: d = np.where(p.z > -30, surco(d, linea2(p.x + n, p.y, pts) - w, F(h)), d)
    return d

def obra_cara(p):
    """la cara partida: dos mitades que se han separado; la izquierda, hundida y vencida"""
    def tajo(q):
        cx = np.interp(q.y, [-90, -30, -6, 8, 17, 24, 31, 44, 49, 58, 72, 88, 104, 122, 150], [-3, 4, 0, 3.5, -1.5, -6, -9, -6.5, -1.6, 1.8, -1.5, 5.5, .5, 6, 3]).astype(F); return q.x - cx - ruido(q.x * .02, q.y * .2, q.z * .05) * 1.5 - ruido(q.y * .55, q.z * .14, q.x * 0) * .8
    L = [(quebrada(-34, 66, -9, 34, 7, 2.4, 1), .55, 3), (quebrada(20, 96, 33, 44, 8, 3, 2), .7, 4), (quebrada(33, 44, 24, 4, 6, 2, 5), .45, 3), (quebrada(-22, 30, -12, -16, 6, 2, 8), .5, 3), (quebrada(-9, 34, -26, 22, 4, 1.6, 9), .35, 2)]
    q = p.mueve((5.5, 0, 0), rz=-.02, c=(10, -40, 0)); a = hombros(q, grietas(q, piedra(q, cara(q), 1.0, 0.0), L), 3.0); a = np.maximum(a, .4 - tajo(q))
    q = p.mueve((-6.5, -7.5, 4), rz=.05, ry=.06, c=(-20, -40, 0)); b = hombros(q, grietas(q, piedra(q, cara(q), 1.0, 5.0), L), 8.0); b = np.maximum(b, tajo(q) + .4)
    for c, r, s in (((-35, 100, 12), (17, 24, 24), 1.0), ((33, 122, 6), (15, 18, 20), 2.0), ((-30, 6, 30), (8, 9, 9), 4.0)):   # lo que se ha caído
        k = elip(p, c, r) + (ruido(p.x * .12 + s, p.y * .12, p.z * .12) * 5 + ruido(p.x * .3, p.y * .3 + s, p.z * .3) * 2).astype(F); a, b = np.maximum(a, -k), np.maximum(b, -k)
    return np.minimum(a, b)

def obra_boca(p):
    A = 27.0; L = [(quebrada(-34, 66, -9, 34, 7, 2.4, 11), .5, 3), (quebrada(12, 104, 30, 52, 8, 3, 12), .7, 4), (quebrada(30, 52, 22, 24, 5, 2, 15), .45, 3)]
    d = grietas(p, piedra(p, cara(p, A, 1.0), 1.0, 12.0), L); b = hombros(P(p.x, p.y + 26, p.z), d, 14.0)
    k = elip(p, (34, 112, 8), (18, 26, 24)) + (ruido(p.x * .12 + 4, p.y * .12, p.z * .12) * 5 + ruido(p.x * .3, p.y * .3, p.z * .3) * 2).astype(F); b = np.maximum(b, -k)
    tun = np.where(p.z < 26, (((np.abs(p.x) / 15.4) ** 2.8 + (np.abs(p.y - 3.4) / 14.4) ** 2.8) ** (1 / 2.8) - 1) * 13, 9); return smax(b, -tun.astype(F), 1.2)

def dedo(p, base, dirs, L, r):
    a = np.array(base, float); d = None
    for i, (u, l) in enumerate(zip(dirs, L)):
        u = np.array(u, float); u /= np.linalg.norm(u); b = a + u * l; q = caps(p, a, b, r * (1 - .1 * i), r * (.93 - .1 * i)); d = q if d is None else smin(d, q, 1.6)
        d = smin(d, elip(p, b, (r * (1.0 - .1 * i),) * 3), 1.2) if i < 2 else d; a = b
    return d

def obra_mano(p):
    """mano abierta que sale del abismo con la palma hacia arriba y los dedos a medio cerrar; la muñeca baja hasta perderse"""
    pal = caja(p, (0, 0, 0), (21, 6.5, 22), 6); pal = smin(pal, elip(p, (0, 3.2, 10), (22, 5, 10)), 5); pal = smax(pal, -elip(p, (1, 15, -2), (15, 12, 16)), 6); pal = smin(pal, elip(p, (-19, 4, 8), (9.5, 7, 12)), 6)
    d = pal
    for x, l, r, ab in ((-14.5, 1.0, 5.2, -.10), (-4.8, 1.1, 5.5, -.02), (5.0, 1.04, 5.3, .06), (14.2, .84, 4.6, .16)):
        d = smin(d, dedo(p, (x, 1.5, -19), [(ab, .42, -1), (ab * .8, 1.0, -.55), (ab * .4, 1, .12)], [17 * l, 13 * l, 11 * l], r), 3)
    d = smin(d, dedo(p, (-19, 3, 8), [(-1, .35, -.35), (-.55, .9, -.55), (-.1, 1, -.35)], [14, 12, 10], 6), 5)
    d = smin(d, tira(p, [(0, -3, 20), (1, -22, 30), (3, -80, 36), (4, -150, 38)], [14, 14.5, 19, 24], 6), 8)
    for y, r in ((-30, 17.2), (-37, 18), (-44, 18.6)): d = smin(d, smax(np.sqrt((p.x - 1.6) ** 2 + (p.z - 32) ** 2) - r - .5 * np.cos(np.arctan2(p.x - 1.6, p.z - 32) * 26), np.abs(p.y - y) - 2.4, 1), .8)
    d = piedra(p, d, .8, 21.0, 1.25); L = [(quebrada(-16, -19, 6, 18, 6, 2, 31), .5, 3), (quebrada(6, 18, 14, -10, 4, 2, 32), .4, 2)]
    n = ruido(p.x * .35, p.y * .35, p.z * .2) * .8
    for pts, w, h in L: d = surco(d, linea2(p.x + n, p.z, pts) - w, F(h))
    k = elip(p, (15.5, 28, -34), (9, 9, 9)) + (ruido(p.x * .2, p.y * .2, p.z * .2) * 3).astype(F); return np.maximum(d, -k)   # al meñique le falta la punta

def obra_guardia(p):
    """guardián de pie, con túnica de pliegues, brazos cruzados sobre una maza y tocado; cien unidades de alto"""
    a = p.abs(); th = np.arctan2(p.x, p.z)
    fal = np.sqrt((p.x / 1.28) ** 2 + p.z ** 2); r = np.interp(p.y, [0, 6, 30, 50, 56], [13.5, 12.6, 10.8, 9.4, 9]).astype(F); d = smax(fal - r - .55 * np.cos(th * 26), np.abs(p.y - 27) - 27, 1.4)
    d = smin(d, caja(a, (5.4, 2, 6), (4.2, 2.6, 9), 1.6), 1)                                                          # pies
    d = smin(d, elip(p, (0, 60, -.5), (12.4, 14, 8.6)), 4); d = smin(d, elip(p, (0, 69, .5), (17, 7.6, 8.6)), 4); d = smin(d, elip(a, (17.6, 69.5, 0), (5.6, 5.4, 5.8)), 2.4)
    d = smin(d, elip(p, (0, 73, 0), (11.5, 6.5, 7.6)), 4); d = smin(d, caps(p, (0, 72, -.4), (0, 82, -.4), 5.6, 4.8), 2.5); d = smin(d, elip(a, (6.4, 65.6, 5.2), (6.6, 4.6, 2.9)), 2.6)
    d = smin(d, tira(a, [(19, 68, 0), (19.6, 55, 2), (6, 52.5, 11.5)], [4.2, 3.7, 3.2], 2), 1.6); d = smin(d, elip(a, (4.4, 52.6, 12), (4.4, 3.2, 3)), 1)
    d = smin(d, tira(p, [(0, 54, 12.6), (0, 8, 13.6)], [1.8, 1.8], 1), .6); d = smin(d, elip(p, (0, 8, 13.8), (4.4, 6, 4.4)), 1); d = smin(d, elip(p, (0, 55.5, 12.6), (3, 2.4, 3)), .6)   # maza
    d = smin(d, smax(fal - 10.6, np.abs(p.y - 53.5) - 1.7, .7), .6)
    for y, r in ((76.4, 7.4), (74.2, 9.4), (71.8, 11.6)): d = smin(d, smax(np.sqrt(p.x ** 2 * .8 + (p.z + .3) ** 2) - r - .25 * np.cos(th * 22), np.abs(p.y - y) - 1.05, .5), .5)
    d = smin(d, caja(p, (0, 34, 11.2), (3.4, 18, 1.3), .6), .6)
    c = P(p.x * 4.9, (p.y - 77.5) * 4.9, p.z * 4.9 - 4); return smin(d, cara(c) / 4.9, .9)

# ================================================================ qué es de oro (centros de cada cara, en el espacio de la pieza)
def gasta(x, y, z, k): return ruido(x * k, y * k, z * k) + .5 * ruido(x * k * 2.7 + 5, y * k * 2.7, z * k * 2.7) < .28
def oro_cabeza(x, y, z, dy=0.0):
    r = np.sqrt((x / 38) ** 2 + ((z + 5) / 43) ** 2); y = np.asarray(y); c = np.sqrt(x ** 2 + (z + 8) ** 2)
    return (((y > 70) & (y < 84) & (r > 1.0)) | ((y - dy > -29.5) & (y - dy < -8.6) & (c > 26) & (c < 40)) | ((np.abs(x) > 34.5) & (y > 5) & (y < 18.5))) & gasta(x, y, z, .11)
ORO = {
    'cara': lambda x, y, z: np.where(x > 1, oro_cabeza(x - 5.5, y, z), oro_cabeza(x + 6.5, y + 7.5, z - 4)),
    'boca': lambda x, y, z: oro_cabeza(x, np.where(y < 17.2, np.minimum(17.2, y + 27), y), z),
    'mano': lambda x, y, z: (y > -47) & (y < -27.5) & gasta(x, y, z, .16),
    'guardia': lambda x, y, z: (oro_cabeza(x * 4.9, (y - 77.5) * 4.9, z * 4.9 - 4) & (y > 78)) | ((y > 70.6) & (y < 77.6) & (np.abs(x) < 13)) | ((np.abs(y - 53.5) < 1.8)) | ((np.abs(x) < 4.6) & (z > 11.6) & (y < 58)),
}
# ================================================================ de campo a malla
def red(D, lo, h):
    C = [(i, j, k) for k in (0, 1) for j in (0, 1) for i in (0, 1)]; nx, ny, nz = D.shape; S = D < 0
    cu = lambda A, q: A[q[0]:nx - 1 + q[0], q[1]:ny - 1 + q[1], q[2]:nz - 1 + q[2]]
    n = sum(cu(S, q).astype(np.int8) for q in C); act = (n > 0) & (n < 8); id_ = np.full(act.shape, -1, np.int32); N = int(act.sum()); id_[act] = np.arange(N)
    v = [cu(D, q)[act] for q in C]; acc, cnt = np.zeros((N, 3), F), np.zeros(N, F)
    for u, w in ((0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)):
        m = (v[u] < 0) != (v[w] < 0); t = v[u][m] / (v[u][m] - v[w][m]); a, b = np.array(C[u], F), np.array(C[w], F); acc[m] += a + t[:, None] * (b - a); cnt[m] += 1
    pts = np.array(lo, F) + h * (np.argwhere(act).astype(F) + acc / cnt[:, None]); Q = []
    s = S[1:-1, 1:-1, 1:-1]
    for ax, of in ((0, ((0, -1, -1), (0, 0, -1), (0, 0, 0), (0, -1, 0))), (1, ((-1, 0, -1), (-1, 0, 0), (0, 0, 0), (0, 0, -1))), (2, ((-1, -1, 0), (0, -1, 0), (0, 0, 0), (-1, 0, 0)))):
        e = [0, 0, 0]; e[ax] = 1; t = S[1 + e[0]:nx - 1 + e[0], 1 + e[1]:ny - 1 + e[1], 1 + e[2]:nz - 1 + e[2]]; m = s != t; I = np.argwhere(m) + 1
        ok = (I < np.array([nx - 1, ny - 1, nz - 1])).all(1); I = I[ok]; d = s[m][ok]
        q = np.stack([id_[I[:, 0] + o[0], I[:, 1] + o[1], I[:, 2] + o[2]] for o in of], 1); q[~d] = q[~d][:, ::-1]; Q.append(q[(q >= 0).all(1)])
    return pts, np.concatenate(Q)

def muestra(D, lo, h, p):
    q = (p - np.array(lo, F)) / h; q = np.clip(q, 0, np.array(D.shape) - 1.001); i = np.floor(q).astype(np.int32); f = q - i; o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + D[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return o

def esculpe(nombre, f, lo, hi, h, tri, slot='sandstone', rnd=.5):
    h *= 1.7 if 'baja' in sys.argv else 1; t0 = time.time(); ax = [np.arange(lo[i], hi[i] + h, h, dtype=F) for i in range(3)]; p = P(*np.meshgrid(*ax, indexing='ij')); D = f(p).astype(F); D[0], D[-1], D[:, 0], D[:, -1], D[:, :, 0], D[:, :, -1] = (np.maximum(q, F(h)) for q in (D[0], D[-1], D[:, 0], D[:, -1], D[:, :, 0], D[:, :, -1])); del p
    v, q = red(D, lo, h); me = bpy.data.meshes.new(nombre); w = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); me.vertices.add(len(w)); me.vertices.foreach_set('co', w.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4)); me.update(calc_edges=True); me.validate()
    ob = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    # fuera las migas sueltas
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); vis = np.zeros(len(bm.verts), bool); fuera = []
    for s in bm.verts:
        if vis[s.index]: continue
        isla, pila = [], [s]; vis[s.index] = True
        while pila:
            x = pila.pop(); isla.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if not vis[y.index]: vis[y.index] = True; pila.append(y)
        if len(isla) < len(bm.verts) * .03: fuera += isla
    if fuera: bmesh.ops.delete(bm, geom=fuera, context='VERTS')
    bm.to_mesh(me); bm.free(); n = sum(len(k.vertices) - 2 for k in me.polygons)
    if n > tri: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tri / n; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier=m.name)
    me = ob.data; me.shade_smooth(); me.update(); N = len(me.vertices); co, no = np.zeros(N * 3, F), np.zeros(N * 3, F); me.vertices.foreach_get('co', co); me.vertex_normals.foreach_get('vector', no); co, no = co.reshape(-1, 3), no.reshape(-1, 3); g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); x, nn = g(co), g(no)
    oc, tot = np.zeros(N, F), 0
    for e, k in ((1.2, 1.0), (3, .9), (6.5, .8), (13, .65)): oc += k * np.clip(1 - muestra(D, lo, h, x + nn * e) / e, 0, 1.4); tot += k
    ao = np.clip(1.06 - 1.25 * oc / tot, .1, 1); den = muestra(D, lo, h, x - nn * 1.6); fue = muestra(D, lo, h, x + nn * 1.6); canto = np.clip((fue + den) * .5 + .5 + (fue - 1.6) * .0, 0, 1); canto = np.clip(.45 + (fue + den) * 1.1, 0, 1)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.stack([ao, canto, np.full(N, rnd, F), np.ones(N, F)], 1).ravel()); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
    me.materials.append(kit.material(slot)); print('PIECE', nombre, 'celdas', D.size, 'tri', sum(len(k.vertices) - 2 for k in me.polygons), 'vert', N, 's %.0f' % (time.time() - t0)); return ob

PIEZAS = []
def saca(ob, trozo=''):
    """apunta la malla en PIEZAS separando piedra y oro"""
    me = ob.data; N, n = len(me.vertices), len(me.polygons); co = np.zeros(N * 3, F); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); x = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1); ix = np.zeros(n * 3, np.int32); me.polygons.foreach_get('vertices', ix) if False else me.loops.foreach_get('vertex_index', ix); ix = ix.reshape(-1, 3)
    c = np.zeros(N * 4, F); me.color_attributes['Col'].data.foreach_get('color', c); c = c.reshape(-1, 4); g = ORO.get(ob.name); m = x[ix].mean(1); o = g(m[:, 0], m[:, 1], m[:, 2]) if g else np.zeros(n, bool)
    me.materials.append(kit.material('brass')); me.polygons.foreach_set('material_index', o.astype(np.int32)); me.update()
    for suf, q in ((trozo, ix[~o]), ('oro', ix[o])):
        if len(q): u, inv = np.unique(q, return_inverse=True); PIEZAS.append((ob.name.split('_')[0], suf, x[u], c[u][:, :2], inv.reshape(-1, 3)))
def graba(ruta):
    import json, struct
    cab, dat, off = [], b'', 0
    for nom, suf, x, c, ix in PIEZAS:
        lo, hi = x.min(0), x.max(0); e = np.maximum(hi - lo, 1e-6); q = np.round((x - lo) / e * 65535).astype('<u2'); k = np.round(c * 255).astype('u1'); i = ix.astype('<u2' if len(x) < 65536 else '<u4'); b = q.tobytes(); b += b'\0' * (-len(b) % 4); b2 = k.tobytes(); b2 += b'\0' * (-len(b2) % 4); b3 = i.tobytes(); b3 += b'\0' * (-len(b3) % 4)
        cab.append(dict(n=nom, t=suf, v=len(x), i=ix.size, w=i.dtype.itemsize, lo=[round(float(a), 4) for a in lo], e=[round(float(a), 4) for a in e], o=off)); dat += b + b2 + b3; off += len(b) + len(b2) + len(b3)
    h = json.dumps(cab, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(ruta, 'wb').write(struct.pack('<I', len(h)) + h + dat); print('PIECE', ruta, len(h) + len(dat) + 4, 'bytes', [(q['n'], q['t'], q['i'] // 3) for q in cab])

def ojos(p):
    a = p.abs(); return elip(a, (15.6, 48.6, 26.2), (9.2, 5.6, 7.9))
OBRAS = {
    'cara': lambda: [esculpe('cara', obra_cara, (-88, -88, -48), (84, 150, 58), .62, 64000)],
    'boca': lambda: [esculpe('boca', obra_boca, (-82, -112, -52), (82, 150, 58), .66, 54000), esculpe('boca_ojos', ojos, (-28, 40, 14), (28, 57, 37), .8, 700, 'glow')],
    'mano': lambda: [esculpe('mano', obra_mano, (-46, -140, -62), (34, 52, 66), .62, 22000)],
    'guardia': lambda: [esculpe('guardia', obra_guardia, (-28, -2, -14), (28, 108, 20), .3, 20000), esculpe('guardia_ojos', lambda p: ojos(P(p.x * 4.9, (p.y - 77.5) * 4.9, p.z * 4.9 - 4)) / 4.9, (-6, 85, 3), (6, 90, 9), .16, 400, 'glow')],
}

def mira(nombre, obs):
    kit.setup_render(900, 20, 10); kit.add_vcol_preview(); sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = 900, 900
    P_ = [v for o in obs for v in (o.matrix_world @ Vector(c) for c in o.bound_box)]; lo = Vector([min(v[i] for v in P_) for i in range(3)]); hi = Vector([max(v[i] for v in P_) for i in range(3)]); c, r = (lo + hi) / 2, (hi - lo).length / 2
    for k, d in (('frente', (.12, -1, -.05)), ('lado', (-.75, -.7, -.12))): kit.render(os.path.join(SHOTS, 'mon_%s_%s.png' % (nombre, k)), c, r, d)

if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; ns = [n for n in A if n in OBRAS] or list(OBRAS); os.makedirs(SHOTS, exist_ok=True)
    for n in ns:
        kit.reset(); obs = OBRAS[n]()
        for o in obs: saca(o, o.name.split('_')[1] if '_' in o.name else '')
        if 'norender' not in A: mira(n, obs)
    if 'solo' not in A: graba(os.path.join(kit.ROOT, 'public', 'models', 'montana.bin'))
