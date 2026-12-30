"""placas.glb: las cuatro placas de blindaje del escudo, chatarra soldada sobre la nave (ship.py). Van aparte para poder saltar.
blender --background --factory-startup --python placas.py [-- norender]
Nodos: placa<i>a y placa<i>b (las dos mitades: se parte por la costura), marco<i> (contorno de luz de cuando vuelve) y herrajes (lo que queda en la nave).
i: 0 delante izquierda, 1 delante derecha, 2 detrás izquierda, 3 detrás derecha.
Colores de aviso para el juego (src/render/placas.ts los cambia por la suya): ice = esmalte añil, glow = tira de luz, glow2 = contorno."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

DZ = .064   # ship.py sube la nave esto para que apoye en cero
rng = random.Random(31)

def mirror(parts):
    return [Part([Vector((-p.x, p.y, p.z)) for p in q.v], [tuple(reversed(f)) for f in q.f], list(q.s), list(q.wear), list(q.sharp), q.tint) for q in parts]

class Placa:
    """Cuatro esquinas (delante dentro, delante fuera, detrás fuera, detrás dentro), con panza, abolladuras y costura quebrada."""
    def __init__(self, q, panza, seed, abolla):
        self.q, self.panza, self.sd, self.ab = [Vector(p) + Vector((0, 0, DZ)) for p in q], panza, seed, abolla
        r = random.Random(seed)
        self.sierra = [.5 + r.uniform(-.075, .075) for _ in range(8)]
        self.chaflan = r.uniform(.14, .26)

    def p(self, u, v, off=0.):
        q = self.q
        a = q[0].lerp(q[1], u).lerp(q[3].lerp(q[2], u), v)
        a.z += self.panza * (1 - (2 * u - 1) ** 2) * (1 - .5 * (2 * v - 1) ** 2)
        a.z += .016 * noise.noise(Vector((u * 3.1 + self.sd, v * 3.7, 2)))
        for du, dv, r, h in self.ab:
            a.z -= h * math.exp(-((u - du) ** 2 + (v - dv) ** 2) / r ** 2)
        return a + self.n * off

    @property
    def n(self):
        q = self.q
        n = (q[1] - q[3]).cross(q[0] - q[2]).normalized()
        return n if n.z > 0 else -n

    def fuera(self, v):
        """Canto de fuera: la esquina de delante va cortada a soplete."""
        return 1 - max(0, self.chaflan - v) * 1.15

    def corte(self, v):
        k = max(0, min(6.999, v * 7))
        i = int(k)
        return lerp(self.sierra[i], self.sierra[i + 1], k - i)

    def chapa(self, b, u0, u1, v0, v1, off, th, slot, nu=6, nv=7, bisel=.012):
        """Plancha cerrada por las dos caras. u0 y u1 pueden ser funciones de v."""
        f0, f1 = (u0 if callable(u0) else lambda v: u0), (u1 if callable(u1) else lambda v: u1)
        V_, F = [], []
        def rej(o, enc):
            base = len(V_)
            for j in range(nv + 1):
                v = lerp(v0 + enc, v1 - enc, j / nv)
                for i in range(nu + 1):
                    V_.append(self.p(lerp(f0(v) + enc, f1(v) - enc, i / nu), v, o))
            return base
        def borde(base):
            w = nu + 1
            return [base + i for i in range(w)] + [base + j * w + nu for j in range(1, nv + 1)] + [base + nv * w + i for i in range(nu - 1, -1, -1)] + [base + j * w for j in range(nv - 1, 0, -1)]
        T, B = rej(off + th, bisel), rej(off, 0)
        for base, up in ((T, True), (B, False)):
            for j in range(nv):
                for i in range(nu):
                    a = base + j * (nu + 1) + i
                    c = (a, a + nu + 1, a + nu + 2, a + 1)
                    F.append(c if up else tuple(reversed(c)))
        t, l = borde(T), borde(B)
        for i in range(len(t)):
            k = (i + 1) % len(t)
            F.append((t[i], t[k], l[k], l[i]))
        b.add(V_, F, slot, angle=35)

    def cordon(self, b, pts, r, slot='steel', off=.03, sides=5, closed=False, tem=.0):
        b.tube([self.p(u + rng.uniform(-tem, tem), v + rng.uniform(-tem, tem), off) for u, v in pts], r, slot, sides=sides, closed=closed)

    def remache(self, b, u, v, off, r=.014):
        b.bolts([self.p(u, v, off)], r, self.n, 'steel')

def linea(a, c, n):
    return [(lerp(a[0], c[0], i / n), lerp(a[1], c[1], i / n)) for i in range(n + 1)]

def mitad(P, b, lado, detras):
    """lado 0: la de dentro; 1: la de fuera, que lleva la tira de luz grande."""
    c = P.corte
    u0, u1 = ((lambda v: .0), (lambda v: c(v) - .006)) if lado == 0 else ((lambda v: c(v) + .006), P.fuera)
    P.chapa(b, u0, u1, 0, 1, 0, .034, 'ice' if lado else 'metal_painted')
    # refuerzos por debajo
    x = .24 if lado == 0 else .78
    P.cordon(b, linea((x, .06), (x, .94), 6), .022, 'rust', off=-.012, sides=4)
    # parches torcidos, con remaches: cada placa los suyos
    R = random.Random(P.sd * 7 + lado)
    for v0, v1 in ((.12, .46), (.54, .84)) if lado == 0 else ((.3, .64),):
        if R.random() < .2:
            continue
        a, z = (.05, .37) if lado == 0 else (.62, .87)
        u0, u1, w0, w1, tor = a + R.uniform(0, .08), z - R.uniform(0, .08), v0 + R.uniform(0, .08), v1 - R.uniform(0, .08), R.uniform(-.05, .05)
        P.chapa(b, lambda v: u0 + tor * v, lambda v: u1 + tor * v, w0, w1, .033, .016, R.choice(('rust', 'metal_plate', 'steel', 'rust')), 3, 3, .02)
        for u, v in ((u0 + .035, w0 + .04), (u1 - .035, w0 + .04), (u1 - .035, w1 - .04), (u0 + .035, w1 - .04)):
            P.remache(b, u + tor * v, v, .05)
    # la costura: cordón de soldadura gordo y a pulso
    P.cordon(b, [(c(i / 12) + (-.012 if lado == 0 else .012), .02 + .96 * i / 12) for i in range(13)], .011, 'steel', off=.034, sides=4, tem=.006)
    # tira de luz: en el canto de atrás de las dos mitades y por el costado de fuera
    a, z = (.05, c(.95) - .04) if lado == 0 else (c(.95) + .04, .95)
    P.chapa(b, a - .015, z + .015, .885, .985, .030, .018, 'rubber', 4, 1, .01)
    P.chapa(b, a + .005, z - .005, .905, .965, .046, .012, 'glow', 4, 1, .006)
    # canto trasero: la luz también se ve desde atrás, a ras
    b.beam(P.p(a, 1.006, .012), P.p(z, 1.006, .012), .014, 'glow', h=.03)
    if lado:
        P.chapa(b, .905, .985, .28, .86, .030, .014, 'rubber', 1, 6, .01)
        P.chapa(b, .925, .965, .30, .84, .042, .010, 'glow', 1, 6, .006)

def marco(P, b):
    per = linea((0, 0), (1, 0), 5) + linea((1, 0), (1, 1), 6)[1:] + linea((1, 1), (0, 1), 5)[1:] + linea((0, 1), (0, 0), 6)[1:-1]
    per = [(min(u, P.fuera(v)), v) for u, v in per]
    P.cordon(b, per, .016, 'glow2', off=.017, sides=4, closed=True)
    P.cordon(b, [(P.corte(i / 8), i / 8) for i in range(9)], .009, 'glow2', off=.017, sides=4)

def herraje(P, b, anclas):
    """Brazos soldados a la nave con su taco: es lo que queda cuando la placa salta."""
    for (u, v), a in anclas:
        t = P.p(u, v, -.03)
        a = Vector(a) + Vector((0, 0, DZ))
        b.rod(a, t, .020, 'steel', segs=6)
        b.rod(a, a.lerp(t, .3), .036, 'rust', segs=6)
        b.box((.10, .10, .022), t, 'metal_plate', bevel=0)
        b.bolts([t + Vector((s * .03, s * .03, .012)) for s in (-1, 1)], .012, (0, 0, 1), 'steel')

# placas de la derecha (x > 0); las de la izquierda, en espejo con otra costura
def delante(seed):
    return Placa([(.40, 1.94, .57), (.82, 1.68, .50), (1.40, .50, .43), (.74, .62, .54)], .05, seed, [(.3, .3, .12, .03), (.75, .75, .1, .024)])
def detras(seed):
    return Placa([(.70, -.92, .53), (1.32, -.98, .47), (1.52, -1.92, .44), (.78, -2.02, .50)], .055, seed, [(.6, .3, .13, .032), (.25, .7, .1, .022)])

reset()
grupos = {}
centros = {}
fierros = []
for i, (fab, seed, izq) in enumerate(((delante, 3, True), (delante, 8, False), (detras, 15, True), (detras, 22, False))):
    P = fab(seed)
    m = mirror if izq else (lambda x: x)
    c = P.p(.5, .5)
    centros[i] = Vector((-c.x if izq else c.x, c.y, c.z))
    for k, s in enumerate('ab'):
        b = Builder(0, seed + k)
        mitad(P, b, k, i > 1)
        grupos['placa%d%s' % (i, s)] = m(b.parts)
    b = Builder(0, seed)
    marco(P, b)
    grupos['marco%d' % i] = m(b.parts)
    b = Builder(0, seed)
    herraje(P, b, (((.2, .25), (.36, 1.45, .30)), ((.3, .8), (.62, .85, .36)), ((.72, .82), (1.05, .42, .36))) if i < 2 else
            (((.2, .15), (.70, -.98, .36)), ((.72, .15), (1.24, -1.02, .37)), ((.12, .7), (.52, -1.55, .36))))
    fierros += m(b.parts)
grupos['herrajes'] = fierros

objs = []
for n, ps in grupos.items():
    ao = bake_ao(ps, 24, dist=.3, strength=.9)
    piv = Vector((0, 0, 0)) if n == 'herrajes' else centros[int(n[5])]
    objs.append(make_object(n, ps, ao, piv))
print('PLACAS tris', sum(tri_count(o) for o in objs), {o.name: tri_count(o) for o in objs}, flush=True)
path = os.path.join(MODELS, 'placas.glb')
export_glb(path, objs)
problems = []
check_glb(path, problems)
print('PROBLEMS' if problems else 'CHECKS ok', problems, flush=True)

if 'norender' not in sys.argv:
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'ship.glb'))
    setup_render(900, 16, 8)
    for nm, d in (('atras', (.12, -1, .55)), ('alto', (0.001, -.05, 1))):
        render(os.path.join(os.environ.get('SALIDA', PREV), 'placas_%s.png' % nm), Vector((0, 0, .4)), 2.7, d)
