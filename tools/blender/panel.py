"""Carcasa del panel de mando: un trozo de la nave visto de frente, en capas de luz (base, izq, der, brillo, cristal).
1) sh tools/blender/run.sh panel.py [capas] [rapido]        -> tools/shots/out/panel_*.png
2) uv run --with pillow --with numpy python tools/blender/panel.py [captura.png ...]   -> public/ui/panel_*.webp y pruebas sobre capturas
Medidas en unidades de la cabina (src/ui/cabina.ts): 2560x360 px, 1,5 px por unidad, x 0 en la columna 1280, y -20 en la fila 0."""
import math, os, random, sys
from math import cos, hypot, pi, radians, sin

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
TMP = os.path.join(ROOT, 'tools', 'shots', 'out'); UI = os.path.join(ROOT, 'public', 'ui'); TEX = os.path.join(ROOT, 'public', 'tex')
W, H, K, Y0 = 2560, 360, 1.5, -20
WIN = [(-552, 92, 176, 40), (-552, 148, 176, 34), (-352, 78, 190, 104), (162, 78, 190, 104), (376, 92, 176, 40), (376, 148, 176, 34)]
MON, TIRA, CY = (584, 24, 232, 156), (-236, 187, 472, 13), 126
ROT = [(-464, 83), (-257, 69), (257, 69), (464, 83)]
# Dónde está cada aparato: centro x, centro y, ancho, alto. Van apagados; `src/ui/cabina.ts` pinta lo encendido en estos mismos sitios.
# Fuera de |x| 566 la chapa se estira hasta el canto de la pantalla, y con ella el osciloscopio y el monitor.
APARATOS = dict(
    nixie_velocidad=[(x, 159, 21, 42) for x in (-23, 0, 23)],              # cifra de 14x26 centrada en y 160
    valvulas_carga=[(-339.5 + 23.57 * i, 152, 19, 56) for i in range(8)],  # filamento centrado en y 149, 26 de alto; la cifra, encima, de y 84 a 117
    ampollas_escudo=[(x, 112, 50, 28) for x in (-522, -464, -406)],        # tumbadas; el plasma, en los 34 del centro
    ojo_rebote=[(212, 130, 68, 68)],                                       # tapón negro central de radio 9
    nixie_cadena=[(x, 132, 32, 66) for x in (286, 323)],                   # cifra de 21x40
    vfd_tiempo=[(464, 112, 170, 34)], lcd_gravedad=[(-464, 165, 170, 28)], lcd_fantasma=[(464, 165, 170, 28)],
    matriz_progreso=[(0, 192.5, 468, 11)],                                 # puntos cada 4 unidades: 118 columnas desde x -234 y 3 filas
    osciloscopio_motor=[(-626, 136, 78, 60)], monitor=[(700, 102, 232, 156)], esfera=[(0, 126, 148, 148)])
try:
    import bpy
except ImportError:
    bpy = None


# -------------------------------------------------------------- acabado (python normal, con pillow)
def acabado(capturas):
    import numpy as np
    from PIL import Image, ImageChops, ImageDraw, ImageFilter
    os.makedirs(UI, exist_ok=True); capas = {}
    for n in ('base', 'izq', 'der', 'brillo', 'cristal'):
        p = os.path.join(TMP, f'panel_{n}.png')
        if not os.path.exists(p):
            continue
        a = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
        if n != 'base':  # la luz va en el alfa: sobre negro se ve igual y se apila sin modos de mezcla
            c = a[..., :3] * a[..., 3:]; i = c.max(-1, keepdims=True); a = np.concatenate([np.where(i > .004, c / np.maximum(i, 1e-4), 1), i], -1)
        im = Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA').resize((W, H), Image.LANCZOS)
        if n == 'base':  # sombra suave sobre la pista, ya cocida: así sobra el filter de CSS. El hueco del monitor se queda limpio
            so = ImageChops.offset(im.getchannel('A'), 0, -5); so.paste(0, (0, H - 5, W, H)); so = so.filter(ImageFilter.GaussianBlur(11)).point(lambda v: round(v * .6)); x, y, w, h = MON; ImageDraw.Draw(so).rounded_rectangle([(W / 2 + (x - 4) * K), (y - 4 - Y0) * K, W / 2 + (x + w + 4) * K, (y + h + 4 - Y0) * K], 20, fill=0); f = Image.new('RGBA', im.size, (0, 0, 0, 0)); f.putalpha(so); im = Image.alpha_composite(f, im)
        capas[n] = im
        for q in (94, 90, 86, 80, 74, 66, 56):
            out = os.path.join(UI, f'panel_{n}.webp'); im.save(out, quality=q, alpha_quality=min(q, 80), method=6)
            if os.path.getsize(out) < 590_000:
                break
        print(n, im.size, 'calidad', q, os.path.getsize(out) // 1024, 'KB', 'media', [round(float(v), 3) for v in a.reshape(-1, 4).mean(0)])
    mezclas = {'izq': (1, 0), 'der': (0, 1), 'frente': (.45, .45), 'sombra': (.1, .1)}
    for k, f in enumerate(capturas):
        f, _, modo = f.partition('='); li, ld = mezclas.get(modo or 'frente', (.45, .45)); bg = Image.open(f).convert('RGBA'); s = 1440 / bg.height; h = bg.height * .23; u = (h - 20) / 200 * s; z = u / K; top = (bg.height + 14 - h) * s + Y0 * u; bg = bg.resize((round(bg.width * s), 1440), Image.LANCZOS)
        for n, o in (('base', 1), ('izq', li), ('der', ld), ('brillo', 1), ('cristal', 1)):
            if n not in capas:
                continue
            c = capas[n].resize((round(W * z), round(H * z)), Image.LANCZOS)
            if o < 1:
                c.putalpha(c.getchannel('A').point(lambda v, o=o: round(v * o)))
            capa = Image.new('RGBA', bg.size); capa.paste(c, (round(bg.width / 2 - c.width / 2), round(top))); bg = Image.alpha_composite(bg, capa)
        o = os.path.join(TMP, f'panel_prueba_{k}.jpg'); bg.convert('RGB').save(o, quality=92); print(o)


if not bpy:
    acabado(sys.argv[1:]); sys.exit()

# -------------------------------------------------------------- escena
from mathutils import Vector, noise
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RAP = 'rapido' in ARGS; TODAS = ['base', 'izq', 'der', 'brillo', 'cristal']; CAPAS = [a for a in TODAS if a in ARGS] or TODAS
S = .01; rnd = random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
HUESO, ROJO, NEGRO, AMAR = (.7, .65, .555), (.62, .05, .012), (.025, .026, .03), (.75, .42, .03)  # los mismos de Ship.livery


class Nudos:
    """Atajos para escribir materiales como si fueran cuentas."""
    def __init__(s, nm):
        s.m = bpy.data.materials.new(nm); s.m.use_nodes = True; s.t = s.m.node_tree; s.b = s.t.nodes['Principled BSDF']
        g = s.n('NewGeometry'); s.N = g.outputs['Normal']; s.q = s.v('SCALE', g.outputs['Position'], k=100.); x = s.n('SeparateXYZ'); s.put(x.inputs[0], s.q); s.X, s.Y = x.outputs[0], s('MULTIPLY', x.outputs[1], -1.)
    def n(s, t, **kw):
        o = s.t.nodes.new('ShaderNode' + t)
        for k, v in kw.items():
            setattr(o, k, v)
        return o
    def put(s, i, v):
        if isinstance(v, bpy.types.NodeSocket):
            s.t.links.new(v, i)
        elif isinstance(v, tuple) and i.type == 'RGBA':
            i.default_value = (*v[:3], 1)
        else:
            i.default_value = v
    def __call__(s, op, *a):
        o = s.n('Math', operation=op)
        for i, v in zip(o.inputs, a):
            s.put(i, v)
        return o.outputs[0]
    def add(s, *a):
        r = a[0]
        for v in a[1:]:
            r = s('ADD', r, v)
        return r
    def mul(s, *a):
        r = a[0]
        for v in a[1:]:
            r = s('MULTIPLY', r, v)
        return r
    def v(s, op, a, b=None, k=None):
        o = s.n('VectorMath', operation=op); s.put(o.inputs[0], a)
        if b is not None:
            s.put(o.inputs[1], b)
        if k is not None:
            s.put(o.inputs['Scale'], k)
        return o.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH') else o.outputs[0]
    def ss(s, a, b, x):
        o = s.n('MapRange', interpolation_type='SMOOTHSTEP')
        inv = a > b
        for i, v in zip(o.inputs, (x, b if inv else a, a if inv else b, 1. if inv else 0., 0. if inv else 1.)):
            s.put(i, v)
        return o.outputs[0]
    def mix(s, a, b, f):
        o = s.n('Mix', data_type='RGBA'); I = [i for i in o.inputs if i.enabled]; s.put(I[0], f); s.put(I[1], a); s.put(I[2], b); return [i for i in o.outputs if i.enabled][0]
    def fmix(s, a, b, f):
        return s('ADD', s('MULTIPLY', a, s('SUBTRACT', 1., f)), s('MULTIPLY', b, f))
    def ruido(s, esc, det=3., rug=.5, vec=None):
        o = s.n('TexNoise'); s.put(o.inputs['Vector'], vec or s.q); s.put(o.inputs['Scale'], esc); s.put(o.inputs['Detail'], float(det)); s.put(o.inputs['Roughness'], rug); return o.outputs[0]
    def tira(s, ang, a, b, det=2.):
        """Ruido muy estirado: rayones y churretes. `a` a lo largo, `b` a lo ancho."""
        r = s.n('VectorRotate', rotation_type='Z_AXIS'); s.put(r.inputs['Vector'], s.q); s.put(r.inputs['Angle'], radians(ang)); return s.ruido(1., det, .5, s.v('MULTIPLY', r.outputs[0], (a, b, a)))
    def img(s, f, esc, dato=False):
        o = s.n('TexImage', projection='BOX', projection_blend=.25); o.image = bpy.data.images.load(os.path.join(TEX, f), check_existing=True)
        if dato:
            o.image.colorspace_settings.name = 'Non-Color'
        s.put(o.inputs[0], s.v('SCALE', s.q, k=esc)); return o.outputs[0]
    def canal(s, c, i):
        o = s.n('SeparateColor'); s.put(o.inputs[0], c); return o.outputs[i]
    def canto(s, r):
        """1 en las aristas vivas, 0 en lo llano."""
        o = s.n('Bevel', samples=4); s.put(o.inputs['Radius'], r * S); return s('SUBTRACT', 1., s.v('DOT_PRODUCT', o.outputs[0], s.N))
    def hueco(s, d):
        o = s.n('AmbientOcclusion', samples=4); s.put(o.inputs['Distance'], d * S); return o.outputs['AO']
    def relieve(s, h, bombeo=1.):
        """Relieve en unidades, y la chapa un poco abombada: arriba mira al cielo y abajo al suelo."""
        o = s.n('Bump'); s.put(o.inputs['Distance'], S); s.put(o.inputs['Height'], h); s.put(o.inputs['Strength'], 1.)
        al = s.n('ObjectInfo').outputs['Random']; c = s.n('CombineXYZ'); s.put(c.inputs[0], s.mul(s('SUBTRACT', al, .5), .16)); s.put(c.inputs[1], s.mul(s('SUBTRACT', 118., s.Y), .0042 * bombeo)); return s.v('NORMALIZE', s.v('ADD', o.outputs[0], c.outputs[0]))
    def fin(s, col, rug, met, nor=None):
        s.put(s.b.inputs['Base Color'], col); s.put(s.b.inputs['Roughness'], rug); s.put(s.b.inputs['Metallic'], met)
        if nor:
            s.put(s.b.inputs['Normal'], nor)
        return s.m


def sucio(n, c, r, m, g1, g2, fuerza=1.):
    """Roña en los rincones, churretes hacia abajo, aceite y hollín hacia las esquinas: el mismo reparto que en la nave."""
    chur = n.mul(n.ss(.53, .7, n.tira(0, .13, .006)), n.ss(.38, .58, g1), .78 * fuerza); c = n.mix(c, n.mix((.10, .045, .02), (.05, .04, .032), n.ss(.42, .6, g2)), chur)
    ro = n.mul(n.ss(.93, .42, n.add(n.hueco(13), n.mul(n('SUBTRACT', g2, .5), .7))), .88 * fuerza); c = n.mix(c, (.02, .015, .011), ro); r = n.fmix(r, .82, ro); m = n.mul(m, n('SUBTRACT', 1., ro))
    ho = n.mul(n.ss(.36, .95, n.add(n.mul(n.ss(600., 860., n('ABSOLUTE', n.X)), .74), n.mul(n.ss(160., 214., n.Y), .66), n.mul(n('SUBTRACT', g1, .5), 1.5))), .8 * fuerza); c = n.mix(c, (.009, .008, .008), ho); r = n.fmix(r, .8, ho)
    ac = n.mul(n.ss(.62, .68, n.ruido(.03, 4, .6, n.v('ADD', n.q, (900., 90., 0.)))), .75 * fuerza); c = n.mix(c, (.013, .01, .009), ac); return c, n.fmix(r, .2, ac), m


def pintura(nm, col=HUESO, franjas=(), peligro=None, cero=None, gasto=0., tiros=()):
    """Pintura de la nave: capa gruesa que salta por los cantos, con óxido en el borde del desconchón y acero en medio."""
    n = Nudos(nm); g1, g2, fino = n.ruido(.014, 3), n.ruido(.075, 8, .62), n.ruido(.6, 3); lum = n.canal(n.img('metal_painted_c.jpg', 1 / 330), 1)
    c = n.mix((0., 0., 0.), col, 1.)
    for a, b, inc, k in franjas:
        t = n.add(n.X, n.mul(n.Y, inc)); c = n.mix(c, k, n.mul(n.ss(a - .5, a + .5, t), n.ss(b + .5, b - .5, t)))
    if cero:
        x, y, rx, ry, g = cero; o = n('SQRT', n.add(n('POWER', n.mul(n('SUBTRACT', n.X, x), 1 / rx), 2.), n('POWER', n.mul(n('SUBTRACT', n.Y, y), 1 / ry), 2.))); c = n.mix(c, NEGRO, n.mul(n.ss(1.02, .99, o), n.ss(g - .02, g + .02, o)))
    if peligro:
        f = n('FRACT', n.mul(n.add(n.X, n.Y), 1 / peligro)); c = n.mix(c, n.mix(AMAR, NEGRO, n.mul(n.ss(.0, .03, f), n.ss(.52, .49, f))), 1.)
    c = n.mix(c, n.mix((0., 0., 0.), c, n.mul(n.add(n.mul(g1, .7), n.mul(lum, .6)), 1.0)), .85)
    d = n.add(n.mul(g1, .4), n.mul(g2, .6), n.mul(n.ss(.008, .16, n.canto(3.2)), .27), gasto); hoyo = 0.
    for x, y, r in tiros:  # balazos: agujero negro, labio de metal hundido y pintura saltada alrededor
        l = n.add(n.v('LENGTH', n.v('MULTIPLY', n.v('SUBTRACT', n.q, (x, -y, 0.)), (1., 1., 0.))), n.mul(n('SUBTRACT', g2, .5), r * 3.4)); d = n.add(d, n.mul(n.ss(r * 3.1, r * 1.5, l), .3)); hoyo = n.add(hoyo, n.ss(r * 1.9, r * .5, l))
    salta, pelado = n.ss(.583, .592, d), n.ss(.612, .632, d)
    ray = n('MAXIMUM', n.mul(n.ss(.7, .73, n.tira(24, .012, .75)), n.ss(.45, .6, g1)), n.mul(n.ss(.71, .74, n.tira(-61, .02, .9)), n.ss(.42, .55, n.ruido(.02, 2)))); ray = n.mul(ray, .8)
    ox = n.mix(n.mix((.24, .075, .022), (.07, .028, .016), n.ss(.4, .62, fino)), n.img('rust_c.jpg', 1 / 150), .5); ac = n.mix((0., 0., 0.), n.img('steel_c.jpg', 1 / 200), 1.); her = n.ss(.5, .56, n.ruido(.05, 5, .6, n.v('ADD', n.q, (50., 700., 3.))))
    met = n.mul(pelado, n('SUBTRACT', 1., n.mul(her, .9))); c = n.mix(c, ox, salta); c = n.mix(c, ac, met); c = n.mix(c, (.42, .4, .37), n.mul(ray, n('SUBTRACT', 1., salta)))
    r = n.fmix(n.add(.3, n.mul(g2, .22)), .85, salta); r = n.fmix(r, .36, met); c, r, m = sucio(n, c, r, met, g1, g2)
    if tiros:
        k = n.ss(.62, .8, hoyo); c = n.mix(c, (.004, .004, .004), k); m = n.mul(m, n('SUBTRACT', 1., k))
    h = n.add(n.mul(hoyo, -3.2), n.mul(n('SUBTRACT', 1., salta), .7), n.mul(n.ruido(.021, 2), 7.), n.mul(fino, .35, salta), n.mul(ray, -.25), n.mul(g2, .5)); return n.fin(c, r, m, n.relieve(h))


def metal(nm, tinte=(1., 1., 1.), tex='steel', met=1., rug=.42, gasto=0., brillo=.8):
    """Hierro visto: oscuro en lo llano, pulido en los cantos y con óxido a ronchas."""
    n = Nudos(nm); g1, g2 = n.ruido(.022, 3), n.ruido(.12, 7, .62); c = n.v('MULTIPLY', n.img(f'{tex}_c.jpg', 1 / 210), tinte); e = n.mul(n.ss(.015, .17, n.canto(1.7)), n.ss(.3, .55, g2)); ox = n.mul(n.ss(.55, .61, n.add(n.mul(g1, .5), n.mul(g2, .5), gasto)), n('SUBTRACT', 1., n.mul(e, .7)))
    c = n.mix(c, (.55, .54, .52), n.mul(e, brillo)); c = n.mix(c, n.img('rust_c.jpg', 1 / 130), n.mul(ox, .9)); r = n.fmix(n.fmix(n.add(rug - .1, n.mul(g2, .25)), .28, e), .86, ox); m = n.mul(n.fmix(met, 1., e), n('SUBTRACT', 1., n.mul(ox, .95)))
    c, r, m = sucio(n, c, r, m, g1, g2, .8); return n.fin(c, r, m, n.relieve(n.add(n.mul(g1, 3.), n.mul(g2, .5), n.mul(ox, .4)), .6))


def liso(nm, col, rug, met=0.):
    n = Nudos(nm); g = n.ruido(.2, 5, .6); return n.fin(n.mix(n.mix((0., 0., 0.), col, .7), col, n.ss(.35, .65, g)), n.add(rug, n.mul(n('SUBTRACT', g, .5), .3)), met, n.relieve(n.mul(g, .3), .5))


M = dict(
    hueso=pintura('hueso', franjas=[(-372, -338, .62, ROJO), (-332, -327, .62, NEGRO), (-592 + 60, -578 + 60, .62, ROJO)], tiros=[(-554, 80, 2.5), (-376, 196, 2.8), (-180, 70, 2.4)]), hueso2=pintura('hueso2', franjas=[(420, 454, -.62 + 1.24, ROJO), (460, 465, .62, NEGRO)], gasto=.004, tiros=[(393, 74, 2.8), (540, 72, 2.4), (556, 142, 2.6)]),
    esquina=pintura('esquina', franjas=[(-706, -676, .62, ROJO), (-670, -665, .62, NEGRO)], cero=(-714, 134, 21, 33, .56), gasto=.004, tiros=[(-688, 176, 3.4), (-699, 88, 2.8)]), rojo=pintura('rojo', ROJO, gasto=.008, tiros=[(-134, 176, 2.8), (128, 100, 2.6), (134, 112, 2.2)]), peligro=pintura('peligro', peligro=34., gasto=.012), viga=pintura('viga', NEGRO, gasto=.01),
    acero=metal('acero'), hierro=metal('hierro', (.55, .75, 1.), 'metal_plate', .8, .5), pulido=metal('pulido', (1.15, 1.15, 1.15), rug=.32, gasto=-.05), oxido=metal('oxido', (.8, .8, .8), 'rust', 0., .8, .05, .5), parche=metal('parche', (.95, .95, .95), rug=.45, gasto=.035), laton=metal('laton', (1., 1., 1.), 'brass', 1., .35, -.04),
    goma=liso('goma', (.02, .02, .022), .62), cable=liso('cable', (.3, .02, .008), .5), cable2=liso('cable2', (.5, .27, .02), .5), baquelita=liso('baquelita', (.03, .017, .011), .38), anodo=metal('anodo', (.34, .35, .38), rug=.55, gasto=-.12, brillo=.4), alambre=liso('alambre', (.42, .4, .36), .45, .5), mica=liso('mica', (.4, .36, .28), .5), espejo=liso('espejo', (.62, .62, .66), .14, 1.), esmalte=liso('esmalte', (.012, .013, .015), .4), fondo=liso('fondo', (.0035, .005, .006), .6), negro=liso('negro', (.012, .012, .013), .75))


M['fondo'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .06

# -------------------------------------------------------------- piezas
def rr(x, y, w, h, r, n=6):
    r = min(r, w / 2, h / 2); return [(cx + cos(a + k / n * pi / 2) * r, cy + sin(a + k / n * pi / 2) * r) for cx, cy, a in ((x + w - r, y + h - r, 0), (x + r, y + h - r, pi / 2), (x + r, y + r, pi), (x + w - r, y + r, pi * 1.5)) for k in range(n + 1)]
def circ(x, y, r, n=96, a0=0., a1=2 * pi):
    return [(x + cos(a0 + (a1 - a0) * k / n) * r, y + sin(a0 + (a1 - a0) * k / n) * r) for k in range(n + (abs(a1 - a0) < 6.28))]
def romo(P, r=5., n=4):
    """Quita el pico a las esquinas de un polígono."""
    out = []
    for i, b in enumerate(P):
        a, c = P[i - 1], P[(i + 1) % len(P)]; la, lc = hypot(a[0] - b[0], a[1] - b[1]), hypot(c[0] - b[0], c[1] - b[1]); k = min(r, la * .45, lc * .45); p, q = [(b[j] + (a[j] - b[j]) / la * k) for j in (0, 1)], [(b[j] + (c[j] - b[j]) / lc * k) for j in (0, 1)]
        for t in range(n + 1):
            t /= n; out.append(tuple((1 - t) ** 2 * p[j] + 2 * t * (1 - t) * b[j] + t * t * q[j] for j in (0, 1)))
    return out
def pon(nm, dat, mat):
    o = bpy.data.objects.new(nm, dat); sc.collection.objects.link(o); dat.materials.append(M[mat] if isinstance(mat, str) else mat); return o
def chapa(P, z, g, mat, bis=1.2, agujeros=(), seg=3):
    """Plancha recortada: contorno, huecos, altura a la que se apoya y grosor, con el canto matado."""
    cu = bpy.data.curves.new('chapa', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; bis = min(bis, g * .49); cu.extrude = (g / 2 - bis) * S; cu.bevel_depth = bis * S; cu.bevel_resolution = seg; cu.offset = -bis * S
    for Q in (P, *agujeros):
        s = cu.splines.new('POLY'); s.points.add(len(Q) - 1); s.use_cyclic_u = True
        for p, (x, y) in zip(s.points, Q):
            p.co = (x * S, -y * S, 0, 1)
    o = pon('chapa', cu, mat); o.location.z = (z + g / 2) * S; return o
def tubo(P, r, mat, suave=True):
    """Tubo o manguera por puntos (x, y, z)."""
    cu = bpy.data.curves.new('tubo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * S; cu.bevel_resolution = 6; cu.use_fill_caps = True
    if suave:
        s = cu.splines.new('BEZIER'); s.bezier_points.add(len(P) - 1)
        for p, (x, y, z) in zip(s.bezier_points, P):
            p.co = (x * S, -y * S, z * S); p.handle_left_type = p.handle_right_type = 'AUTO'
        s.resolution_u = 14
    else:
        s = cu.splines.new('POLY'); s.points.add(len(P) - 1)
        for p, (x, y, z) in zip(s.points, P):
            p.co = (x * S, -y * S, z * S, 1)
    return pon('tubo', cu, mat)
def malla(nm, V, F, mat, liso_=True):
    me = bpy.data.meshes.new(nm); me.from_pydata([(x * S, -y * S, z * S) for x, y, z in V], [], [f[::-1] for f in F]); me.polygons.foreach_set('use_smooth', [liso_] * len(F)); me.update(); return pon(nm, me, mat)
BOL = {}
def bola(x, y, z, r, mat='acero', al=.62, rx=1., giro=0.):
    """Media esfera: remaches y cordones de soldadura. Se juntan en una malla por material."""
    V, F = BOL.setdefault(mat, ([], [])); b = len(V); A, B = 12, 4
    for j in range(B):
        t = j / B * pi / 2
        for i in range(A):
            a = i / A * 2 * pi; u, w = cos(a) * cos(t) * r * rx, sin(a) * cos(t) * r; V.append((x + u * cos(giro) - w * sin(giro), y + u * sin(giro) + w * cos(giro), z + sin(t) * r * al))
    V.append((x, y, z + r * al))
    for j in range(B):
        for i in range(A):
            i2 = (i + 1) % A; F.append((b + j * A + i, b + j * A + i2, b + (j + 1) * A + i2, b + (j + 1) * A + i) if j < B - 1 else (b + j * A + i, b + j * A + i2, b + B * A))
def remaches(x0, y0, x1, y1, z, paso=19., r=2.1, mat='acero'):
    L = hypot(x1 - x0, y1 - y0); n = max(1, round(L / paso))
    for i in range(n + 1):
        if rnd.random() > .06:  # alguno se ha perdido por el camino
            bola(x0 + (x1 - x0) * i / n + rnd.uniform(-.4, .4), y0 + (y1 - y0) * i / n + rnd.uniform(-.4, .4), z, r * rnd.uniform(.9, 1.08), mat)
def soldadura(P, z, r=2.1):
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        L = hypot(x1 - x0, y1 - y0); n = int(L / (r * .72)); g = math.atan2(y1 - y0, x1 - x0)
        for i in range(n + 1):
            bola(x0 + (x1 - x0) * i / n + rnd.uniform(-.35, .35), y0 + (y1 - y0) * i / n + rnd.uniform(-.35, .35), z - .4, r * rnd.uniform(.85, 1.2), 'acero', .42, .8, g)
def perno(x, y, z, r=5.):
    chapa(circ(x, y, r * 1.45, 28), z, 1.6, 'hierro', .5); a = rnd.uniform(0, 1); chapa([(x + cos(a + k * pi / 3) * r, y + sin(a + k * pi / 3) * r) for k in range(6)], z + 1.6, 3.6, 'acero', .9); bola(x, y, z + 5.2, r * .42)
def brida(x, y, z, r, ang, mat='hierro'):
    c, s = cos(ang), sin(ang); L, a = r * 1.5, 3.6; chapa([(x + u * c - v * s, y + u * s + v * c) for u, v in ((-a, -L), (a, -L), (a, L), (-a, L))], z + r * .55, r * .75, mat, 1.1)
    for k in (-1, 1):
        bola(x - k * L * .8 * s, y + k * L * .8 * c, z + r * 1.3, 1.5)


# bastidor oscuro de detrás: asoma por las juntas
HU = [rr(*w, 5) for w in WIN]; HM = rr(*MON, 13)
chapa(romo([(-900, 32), (-752, 32), (-712, 52), (-572, 55), (-556, 62), (571, 62), (571, 184), (826, 184), (826, 36), (900, 36), (900, 260), (-900, 260)], 8), -10, 9, 'negro', 1, HU)
# planchas pintadas, cada una de su padre y de su madre
chapa(romo([(-900, 30), (-748, 30), (-706, 50), (-571, 53), (-571, 260), (-900, 260)], 7), 0, 9, 'esquina', 1.5)
chapa(romo([(-567, 58), (-363, 60), (-363, 260), (-567, 260)], 6), .8, 8, 'hueso', 1.4, HU[:2])
chapa(romo([(-359, 56), (-152, 56), (-146, 64), (-146, 260), (-359, 260)], 6), -.4, 9, 'hueso', 1.5, HU[2:3])
AR = circ(0, CY, 86, 40, radians(230.1), radians(129.9))
chapa(romo([(-143, 60), *AR, (-55, 260), (-143, 260)], 5), 1.4, 9, 'rojo', 1.5)
chapa(romo([(143, 60), *((-x, y) for x, y in AR), (55, 260), (143, 260)], 5), 1., 9, 'rojo', 1.5)
chapa(romo([(359, 56), (152, 56), (146, 64), (146, 260), (359, 260)], 6), .2, 9, 'hueso2', 1.5, HU[3:4])
chapa(romo([(567, 60), (363, 58), (363, 260), (567, 260)], 6), .6, 8, 'hueso2', 1.4, HU[4:])
chapa(romo([(571, 182), (824, 182), (824, 34), (900, 34), (900, 260), (571, 260)], 7), 0, 8, 'peligro', 1.4)
# esquina izquierda: tapa de peligro, parche soldado, rejilla y mangueras
chapa(romo([(-900, 60), (-772, 60), (-804, 260), (-900, 260)], 6), 9, 5, 'peligro', 1.3); remaches(-781, 72, -799, 196, 14, 20, 2.3); remaches(-848, 70, -790, 70, 14, 19, 2.3)
for k, (m, r) in enumerate((('goma', 5.2), ('goma', 4.2), ('cable', 2.4))):
    tubo([(-900, 74 + k * 11, 22 - k), (-812, 80 + k * 9, 24 - k), (-742, 62 + k * 9.5, 20 - k), (-660, 64 + k * 6.5, 17), (-590, 60 + k * 4, 16), (-556, 74 + k * 3, 2)], r, m)
brida(-770, 82, 20, 13, 2.7, 'laton'); brida(-690, 72, 16, 12, 1.6 + pi / 2 - 1.6, 'laton')
# marcos y fondos de las ventanas
for (x, y, w, h), o in zip(WIN, HU):
    chapa(rr(x - 4.6, y - 4.6, w + 9.2, h + 9.2, 8), 7, 8, 'hierro', 2.2, [o]); chapa(rr(x - 6, y - 6, w + 12, h + 12, 6), -14, 3, 'fondo', .5); chapa(rr(x - 1.5, y - 1.5, w + 3, h + 3, 5), -2, 9.6, 'goma', .8, [rr(x + 1.2, y + 1.2, w - 2.4, h - 2.4, 4.4)])
for x, y in ROT:
    chapa(rr(x - 47, y - 5.8, 94, 11.2, 2.5), 9, 2.6, 'esmalte', .7); bola(x - 42.5, y - .2, 11.6, 1.5, 'laton'); bola(x + 42.5, y - .2, 11.6, 1.5, 'laton')
for x in (-464, 464):
    chapa(rr(x - 47, 135.4, 94, 9.2, 2.5), 13.6, 2.6, 'esmalte', .7); bola(x - 42.5, 140, 16.2, 1.4, 'laton'); bola(x + 42.5, 140, 16.2, 1.4, 'laton')
# remaches en los bordes de cada plancha y pernos gordos
for a, b in ((-563, -367), (367, 563)):
    remaches(a + 3, 66, b - 3, 66, 8.8, 19); remaches(a + 2, 198, b - 2, 198, 8.8, 19)
for s in (-1, 1):
    remaches(s * 355, 66, s * 312, 66, 8.8, 14); remaches(s * 200, 66, s * 157, 66, 8.8, 14); remaches(s * 151, 78, s * 151, 176, 8.8, 19); remaches(s * 139, 72, s * 139, 176, 10.4, 19); perno(s * 118, 82, 10.4, 5.4); remaches(s * 358, 84, s * 358, 192, 8.8, 27)
    soldadura([(s * 361, 62), (s * 361, 204)], 8.4, 2.) if s < 0 else soldadura([(145, 66), (145, 180)], 9, 2.)
remaches(-563, 78, -563, 192, 8.8, 23); remaches(-575, 66, -575, 192, 9, 23)
# barra antivuelco que remata el borde de arriba
for s in (-1, 1):
    P = [(s * 58, 66, 8), (s * 90, 59, 11), (s * 120, 57.5, 12), (s * 352, 56.5, 12), (s * 372, 60, 12), (s * 556, 60, 12)] + ([(-586, 53, 12), (-702, 49, 12), (-744, 30, 13), (-900, 26, 13)] if s < 0 else [(574, 56, 10), (579, 55, 8)]); tubo(P, 5.2, 'acero', False)
    for x in (150, 250, 366, 470):
        brida(s * x, 57 if x < 360 else 60, 12, 6, 0, 'hierro' if x != 250 else 'laton')
for x, y in ((-640, 51), (-790, 29), (-846, 27.4)):
    brida(x, y, 12, 6, 0)
for x0, x1, m in ((-330, -286, 'cable'), (198, 226, 'cable'), (-690, -664, 'cable2')):  # cinta enrollada
    y = 56.7 if abs(x0) < 400 else 50; tubo([(x0, y, 12), (x1, y, 12)], 5.9, m, False)
# esfera: caja, aro pulido, visera y cara
chapa(circ(0, CY, 88), 6, 16, 'viga', 2.6, [circ(0, CY, 75)]); chapa(circ(0, CY, 84), 20, 12, 'pulido', 3.6, [circ(0, CY, 74)], 5); chapa(circ(0, CY, 80), .5, 2, 'fondo', .5); chapa(circ(0, CY, 76.4), 0, 24, 'negro', 1, [circ(0, CY, 73.6)])
chapa(circ(0, CY, 91, 64, radians(204), radians(336)) + circ(0, CY, 83, 64, radians(336), radians(204)), 18, 24, 'rojo', 2.4)
for k in range(9):
    a = radians(211 + k * 14.75); bola(cos(a) * 87, CY + sin(a) * 87, 42, 1.9)
for k in range(8):
    a = radians(-14 + k * 29.7); (abs(k - 3.5) > 1.6) and bola(cos(a) * 79, CY + sin(a) * 79, 31.4, 2.)
# cables que salen de la esfera hacia abajo
for s in (-1, 1):
    for k, (m, r) in enumerate((('goma', 3.6), ('cable', 2.2), ('goma', 2.8), ('cable2', 1.9))):
        tubo([(s * (74 + k * 2), 92 + k * 5, 8), (s * (97 + k * 5.6), 104 + k * 2, 17), (s * (99 + k * 5.4), 140, 16), (s * (95 + k * 7), 172, 17), (s * (104 + k * 8), 215, 15)], r, m)
    brida(s * 107, 122, 14, 13, pi / 2, 'acero'); brida(s * 107, 156, 14, 13, pi / 2, 'acero')
# viga de abajo con la tira de progreso
x, y, w, h = TIRA; HT = rr(x, y, w, h, 4)
chapa(romo([(-292, 183), (-246, 182.6), (246, 182.6), (292, 183), (300, 260), (-300, 260)], 4), 24, 10, 'viga', 1.6, [HT]); chapa(rr(x - 3.4, y - 3.4, w + 6.8, h + 6.8, 6), 31, 6, 'acero', 1.7, [HT]); chapa(rr(x - 2, y - 2, w + 4, h + 4, 3), 32.3, 1, 'fondo', .3)
for s in (-1, 1):
    chapa(romo([(s * 246, 184), (s * 290, 184), (s * 297, 260), (s * 246, 260)], 3), 33.4, 2.4, 'peligro', .7); perno(s * 268, 195, 35.6, 4.6)
# monitor trasero: caja gorda atornillada, junta de goma y aletas
chapa(rr(MON[0] - 14, MON[1] - 14, MON[2] + 28, MON[3] + 28, 13), 6, 30, 'hierro', 4.2, [HM], 5); chapa(rr(MON[0] - 5.5, MON[1] - 5.5, MON[2] + 11, MON[3] + 11, 16), 32, 6.5, 'goma', 2., [HM], 4); chapa(rr(MON[0] - 11.6, MON[1] - 11.6, MON[2] + 23.2, 5.6, 2), 35, 2, 'peligro', .6)
chapa(rr(700 - 52, 182.6, 104, 9.8, 2.5), 35.6, 2.4, 'esmalte', .7); bola(652, 187.5, 38, 1.4, 'laton'); bola(748, 187.5, 38, 1.4, 'laton')
for x in (577.4, 822.6):
    for y in (17.6, 60, 143, 186.6):
        perno(x, y, 35, 3.3) if y in (17.6, 186.6) else bola(x, y, 36, 2.2)
for k in range(12):
    chapa(rr(831, 32 + k * 13.4, 60, 6.6, 2), 7, 14, 'hierro', 1.6)
tubo([(640, 20, 18), (628, 2, 20), (598, 6, 20), (574, 40, 18), (560, 62, 14), (548, 74, 2)], 3.8, 'goma'); tubo([(660, 20, 18), (640, -5, 22), (594, -3, 22), (566, 36, 18), (548, 60, 14), (540, 74, 2)], 2.4, 'cable')

# -------------------------------------------------------------- aparatos apagados
def trama(nm, base, punto, paso, lleno, giro=False, alfa=False, orig=(0., 0.)):
    """Rejilla o puntos: `lleno` es la parte del paso que ocupa el punto; con `alfa`, los huecos se ven a través."""
    n = Nudos(nm); u, v = n('SUBTRACT', n.X, orig[0]), n('SUBTRACT', n.Y, orig[1])
    if giro:
        u, v = n.mul(n.add(u, v), .7071), n.mul(n('SUBTRACT', u, v), .7071)
    f = [n('ABSOLUTE', n('SUBTRACT', n('FRACT', n.add(n.mul(k, 1 / paso), .5)), .5)) for k in (u, v)]; d = n('MAXIMUM', *f); k = n.ss(lleno / 2 + .04, lleno / 2 - .04, d); n.fin(n.mix(base, punto, k), .5, 0.)
    if alfa:
        n.put(n.b.inputs['Alpha'], n('SUBTRACT', 1., k)); n.put(n.b.inputs['Metallic'], .7)
    return n.m
def ampolla():
    """Vidrio fino: solo el reflejo, más fuerte de canto, y una pizca de humo."""
    n = Nudos('ampolla'); t = n.t; tr = n.n('BsdfTransparent'); n.put(tr.inputs['Color'], (.94, .96, .96)); gl = n.n('BsdfGlossy'); n.put(gl.inputs['Roughness'], .05); lw = n.n('LayerWeight'); n.put(lw.inputs['Blend'], .32); a = n.n('MixShader'); n.put(a.inputs[0], n('MINIMUM', n.add(n.mul(n('POWER', lw.outputs['Facing'], 2.6), .26), .006), 1.)); t.links.new(tr.outputs[0], a.inputs[1]); t.links.new(gl.outputs[0], a.inputs[2]); t.links.new(a.outputs[0], t.nodes['Material Output'].inputs[0]); return n.m
M.update(ampolla=ampolla(), malla=trama('malla', (.2, .19, .17), (0., 0., 0.), 3.1, .83, True, True), rejilla=trama('rejilla', (.05, .075, .07), (0., 0., 0.), 2.4, .72, True, True), matriz=trama('matriz', (.0035, .0045, .004), (.017, .024, .018), 4., .66, orig=(-234., 192.5)),
    reticula=trama('reticula', (.03, .075, .04), (.004, .016, .008), 7.8, .9, orig=(-626. + 3.9, 136. + 3.9)), lcd=liso('lcd', (.034, .028, .009), .55), ojo=liso('ojo', (.009, .026, .015), .45))
APAR, VIDRIOS = [], []
def gira(P, x, y, z, mat, eje='y', n=28):
    """Pieza torneada: perfil [(alto, radio)...] alrededor de un eje tumbado sobre la chapa."""
    import bmesh
    V = [((x + cos(a) * r, y + h, z + sin(a) * r) if eje == 'y' else (x + h, y + cos(a) * r, z + sin(a) * r)) for h, r in P for a in (i / n * 2 * pi for i in range(n))]; F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(P) - 1) for i in range(n)]
    o = malla('torno', V, F, mat); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
def bombilla(x, y, w, h, base=8., z=0.):
    """Ampolla de pie con su pezón arriba y su casquillo de baquelita abajo."""
    r, t = w / 2, -h / 2; P = [(t, .3), (t + .8, 1.2), (t + 2.2, 1.9), (t + 3., r * .42), (t + 3.8, r * .66), (t + 5.4, r * .87), (t + 8., r * .985), (t + 10., r), (h / 2 - base - .5, r), (h / 2 - base + .6, r * .93)]; VIDRIOS.append((P, x, y, z, 'y')); gira(P, x, y, z, 'ampolla'); b = h / 2
    gira([(b - base, .1), (b - base, r * .9), (b - base + 1, r * 1.03), (b - 1.2, r * 1.03), (b, r * .9), (b, .1)], x, y, z, 'baquelita'); gira([(b - base + 1.8, r * 1.06), (b - base + 3.2, r * 1.06)], x, y, z, 'laton')
def numero(x, y, w, h, z, cuales):
    a, b = w / 2, h / 2; T = {0: [(cos(k / 20 * 2 * pi) * a, sin(k / 20 * 2 * pi) * b) for k in range(21)], 8: [(sin(k / 24 * 2 * pi * 2) * a * .85, -cos(k / 24 * 2 * pi) * b) for k in range(25)], 7: [(-a, -b), (a, -b), (-a * .3, b)], 4: [(a * .5, b), (a * .5, -b), (-a, b * .35), (a, b * .35)], 3: [(-a * .8, -b), (a * .8, -b), (-a * .1, -b * .15), (a * .8, b * .3), (a * .2, b), (-a * .8, b * .8)], 2: [(-a, -b * .6), (0, -b), (a, -b * .5), (-a, b), (a, b)]}
    for i, c in enumerate(cuales):
        tubo([(x + u, y + v, z - i * 1.3) for u, v in T[c]], .42, 'alambre', False)
def nixie(x, y, w, h, cw, ch, cy):
    r = w / 2; bombilla(x, y, w, h, h * .13, 1.); numero(x, cy, cw, ch, 1., (8, 0, 3, 7, 4, 2)); chapa(rr(x - r * .84, cy - ch * .6, r * 1.68, ch * 1.2, r * .5), r * .52, .3, 'malla', .05); chapa(rr(x - r * .88, cy - ch * .62, r * 1.76, ch * 1.24, r * .5), -8.4, .6, 'fondo', .1)
    for s in (-1, 1):
        tubo([(x + s * r * .86, cy - ch * .6, r * .4), (x + s * r * .86, y + h * .4, r * .4)], .55, 'alambre', False)
antes = set(sc.collection.objects)
for x, y, w, h in APARATOS['nixie_velocidad']:
    nixie(x, y, w, h, 14, 26, 160)
for x, y, w, h in APARATOS['nixie_cadena']:
    nixie(x, y, w, h, 21, 40, 133)
for i, (x, y, w, h) in enumerate(APARATOS['valvulas_carga']):
    bombilla(x, y, w, h, 9.); r = w / 2; gira([(-24.8, 2.), (-24., r * .5), (-22.4, r * .82), (-20., r * .93), (-16.6 + rnd.uniform(-1, 1), r * .95)], x, y, 0, 'espejo')  # el espejo del vacío, en la cúpula
    for q in (-15.6, 11.4):
        gira([(q, .1), (q, r * .84), (q + 1., r * .84), (q + 1., .1)], x, y, 0, 'mica')
    for s in (-1, 1):
        chapa(rr(x + (1.7 if s > 0 else -6.2), 137.6, 4.5, 24.6, 1), -3.4, 5, 'anodo', .7); tubo([(x + s * 7.2, 136, 1.4), (x + s * 7.2, 164, 1.4)], .4, 'alambre', False)
        for q in range(4):
            chapa([(x + s * 2.4, 141 + q * 5.6), (x + s * 5.6, 141 + q * 5.6), (x + s * 5.6, 142.4 + q * 5.6), (x + s * 2.4, 142.4 + q * 5.6)], 1.4, .8, 'anodo', .3)
    tubo([(x - .9, 162, 0), (x - .9, 138, 0), (x + .9, 138, 0), (x + .9, 162, 0)], .3, 'alambre', False)
for x, y, w, h in APARATOS['ampollas_escudo']:
    r = 13.; P = [(-20.5, 5.), (-19.6, 8.4), (-17.6, 11.2), (-14.6, 12.7), (-11., r), (11., r), (14.6, 12.7), (17.6, 11.2), (19.6, 8.4), (20.5, 5.)]; VIDRIOS.append((P, x, y, 0., 'x')); gira(P, x, y, 0, 'ampolla', 'x'); chapa(rr(x - 20, y - 14.5, 40, 29, 3), -11, 2, 'negro', .5)
    for s in (-1, 1):
        gira([(s * 16.6, .1), (s * 16.6, 8.2), (s * 17.6, 9.2), (s * 23.6, 9.2), (s * 25., 7.8), (s * 25., .1)], x, y, 0, 'laton', 'x'); gira([(s * 18.4, 9.8), (s * 19.8, 9.8)], x, y, 0, 'hierro', 'x'); tubo([(x + s * 17, y, 0), (x + s * 11, y, 0)], 1.1, 'acero', False); gira([(s * 11 - 2.4, .1), (s * 11 - 1.7, 1.7), (s * 11, 2.4), (s * 11 + 1.7, 1.7), (s * 11 + 2.4, .1)], x, y, 0, 'acero', 'x')
x, y, w, h = APARATOS['ojo_rebote'][0]; r = w / 2
chapa(circ(x, y, r + 7), -9, 20, 'pulido', 3., [circ(x, y, r + .4)], 5); chapa(circ(x, y, r + 1), -9, 1.5, 'ojo', .2); chapa(circ(x, y, 9.4, 40), -7, 6, 'baquelita', 2.); VIDRIOS.append((None, x, y, r, 'ojo'))
for k in range(12):
    a = k / 12 * 2 * pi + .26; tubo([(x + cos(a) * 10, y + sin(a) * 10, -7.2), (x + cos(a) * 33, y + sin(a) * 33, -7.2)], .22, 'anodo', False)
for k in range(4):
    a = pi / 4 + k * pi / 2; bola(x + cos(a) * (r + 3.7), y + sin(a) * (r + 3.7), 10.6, 1.7)
x, y, w, h = APARATOS['vfd_tiempo'][0]; chapa(rr(x - w / 2, y - h / 2, w, h, 3), -9, .5, 'rejilla', .1)
for k in (-1, 0, 1):
    tubo([(x - 82, y + k * 9.5, -4), (x + 82, y + k * 9.5, -4)], .24, 'alambre', False)
for s in (-1, 1):
    chapa(rr(x + s * 84 - 2.4, y - 15, 4.8, 30, 1), -8, 5, 'anodo', .8)
chapa(circ(x + 76, y - 11, 4.6, 24), -7, .5, 'espejo', .1)
for q in ('lcd_gravedad', 'lcd_fantasma'):
    x, y, w, h = APARATOS[q][0]; chapa(rr(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2, 2), -6, 1, 'lcd', .2); chapa(rr(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 3), -5.4, 2.4, 'negro', .5, [rr(x - w / 2 + 1.6, y - h / 2 + 1.4, w - 3.2, h - 2.8, 1.5)])
x, y, w, h = TIRA; chapa(rr(x - 1, y - 1, w + 2, h + 2, 3), 33.4, .5, 'matriz', .1)
# osciloscopio del motor, con sus mandos y sus interruptores
x, y, w, h = APARATOS['osciloscopio_motor'][0]; HO = rr(x - w / 2, y - h / 2, w, h, 11, 10); chapa(HO, 9.4, .8, 'reticula', .1); chapa(rr(x - w / 2 - 10, y - h / 2 - 11, w + 20, h + 22, 7), 9, 12, 'hierro', 2.4, [HO]); chapa(rr(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 14, 10), 18, 7, 'goma', 2.2, [HO], 4)
for a in (-1, 1):
    for b in (-1, 1):
        perno(x + a * (w / 2 + 5.6), y + b * (h / 2 + 6.6), 20.6, 2.5)
for k, q in enumerate((-664, -646, -628)):
    chapa(circ(q, 190, 7, 32), 9, 1.4, 'hierro', .4); chapa([(q + cos(i / 36 * 2 * pi) * (5.7 + .35 * (i % 3 == 0)), 190 + sin(i / 36 * 2 * pi) * (5.7 + .35 * (i % 3 == 0))) for i in range(36)], 10, 7.5, 'baquelita', 1.1); a = (-2.3, -.6, -1.5)[k]; tubo([(q + cos(a) * 1.5, 190 + sin(a) * 1.5, 17.4), (q + cos(a) * 4.8, 190 + sin(a) * 4.8, 17.2)], .55, 'mica', False)
def palanca(x, y, z, arriba):
    chapa(circ(x, y, 4.4, 6), z, 2, 'acero', .6); d = -8 if arriba else 7; tubo([(x, y, z + 1), (x, y + d * .55, z + 9), (x, y + d, z + 13)], 1.5, 'pulido', False); bola(x, y + d, z + 12.6, 2.3, 'pulido', 1.)
for q, ar in ((-606, 1), (-592, 0)):
    palanca(q, 190, 9, ar)
chapa(rr(-758, 180, 60, 19, 3), 9, 2.2, 'esmalte', .6)
for k, ar in enumerate((1, 1, 0, 1)):
    palanca(-749 + k * 14, 190, 11, ar)
tubo([(-676, 150, 14), (-690, 152, 18), (-697, 166, 18), (-690, 182, 17), (-694, 215, 15)], 2.2, 'cable2'); tubo([(-676, 158, 14), (-685, 160, 17), (-690, 172, 17), (-684, 190, 16), (-687, 215, 15)], 1.8, 'goma')
APAR = [o for o in sc.collection.objects if o not in antes]
for m, (V, F) in BOL.items():
    malla('bolas_' + m, V, F, m)

# -------------------------------------------------------------- vidrios
def vidrio(nm='vidrio', limpio=False):
    n = Nudos(nm); t = n.t; out = t.nodes['Material Output']; tr = n.n('BsdfTransparent'); gl = n.n('BsdfGlossy'); n.put(gl.inputs['Roughness'], .06); n.put(gl.inputs['Color'], (1., 1., 1.)); b = n.n('Bump'); n.put(b.inputs['Distance'], S); n.put(b.inputs['Height'], n.mul(n.ruido(.012, 2), 2.)); n.put(gl.inputs['Normal'], b.outputs[0])
    ray = n('MAXIMUM', n('MAXIMUM', n.mul(n.ss(.71, .75, n.tira(38, .01, .7)), n.ss(.42, .6, n.ruido(.022, 2))), n.mul(n.ss(.73, .77, n.tira(-22, .014, .8)), .8)), n.mul(n.ss(.72, .75, n.tira(71, .02, 1.1)), .6)); pol = n.mul(n.ss(.72, .3, n.hueco(16)), n.ss(.3, .7, n.ruido(.12, 6, .7)), .5); mo = n.mul(n.ss(.7, .76, n.ruido(.5, 2)), .25)
    g = n.n('SeparateXYZ'); n.put(g.inputs[0], n.n('TexCoord').outputs['Generated']); d = n.add(g.outputs[0], n.mul(g.outputs[1], -.32)); fra = n.mul(n.add(n.mul(n.ss(-.02, -.01, d), n.ss(.17, .16, d)), n.mul(n.ss(.2, .205, d), n.ss(.235, .23, d))), n.ss(-.1, 1., g.outputs[1]), .02)
    em = n.n('Emission'); n.put(em.inputs['Color'], (.92, .96, 1.)); n.put(em.inputs['Strength'], n.add(n.mul(*(lambda d: (n.ss(.49, .52, d), n.ss(.61, .58, d)))(n.v('DOT_PRODUCT', n.N, (-.72, .69, 0.))), .2), n.mul(*(lambda d: (n.ss(.55, .58, d), n.ss(.65, .62, d)))(n.v('DOT_PRODUCT', n.N, (.72, -.69, 0.))), .07)) if limpio else n.add(n.mul(ray, .3), n.mul(pol, .26), n.mul(mo, .4), fra)); fr = n.n('Fresnel'); n.put(fr.inputs['IOR'], 1.7); a = n.n('MixShader'); n.put(a.inputs[0], n('MINIMUM', n.add(n.mul(fr.outputs[0], .5 if limpio else 1.3), .0 if limpio else .02), 1.)); t.links.new(tr.outputs[0], a.inputs[1]); t.links.new(gl.outputs[0], a.inputs[2]); s = n.n('AddShader'); t.links.new(a.outputs[0], s.inputs[0]); t.links.new(em.outputs[0], s.inputs[1]); t.links.new(s.outputs[0], out.inputs[0]); return n.m
def cupula(P, z, alto, mat, n=22):
    """Vidrio abombado sobre cualquier contorno."""
    cx, cy = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P); V = [(cx, cy, z + alto)]; F = []; L = len(P)
    for j in range(1, n + 1):
        k = j / n; V += [(cx + (x - cx) * k, cy + (y - cy) * k, z + alto * (1 - k ** 2.6)) for x, y in P]
    for i in range(L):
        i2 = (i + 1) % L; F.append((0, 1 + i, 1 + i2)); F += [(1 + (j - 1) * L + i, 1 + j * L + i, 1 + j * L + i2, 1 + (j - 1) * L + i2) for j in range(1, n)]
    return malla('vidrio', V, F, mat)
CHAPA = list(sc.collection.objects); VI, VL = vidrio(), vidrio('vidrio2', True)
VID = [cupula(rr(x, y, w, h, 5, 10), 4, 5, VI) for x, y, w, h in WIN] + [cupula(circ(0, CY, 74), 14, 22, VI), cupula(rr(*TIRA, 4, 8), 30, 2.5, VI), cupula(rr(*MON, 13, 14), 26, 16, VI)]
VID += [cupula(circ(x, y, z), -2, 11, VL) if eje == 'ojo' else gira(P, x, y, z, VL, eje) for P, x, y, z, eje in VIDRIOS]
x, y, w, h = APARATOS['osciloscopio_motor'][0]; VID.append(cupula(rr(x - w / 2, y - h / 2, w, h, 11, 10), 12, 9, VI))

# -------------------------------------------------------------- cámara, luces y capas
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = W / K * S; co = bpy.data.objects.new('cam', cam); co.location = (0, -(Y0 + H / K / 2) * S, 20); sc.collection.objects.link(co); sc.camera = co
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; tc = t.nodes.new('ShaderNodeTexCoord'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sx.inputs[0]); mr = t.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'
for i, v in enumerate((None, -.35, .9, .8, 8.5)):
    v is None or setattr(mr.inputs[i], 'default_value', v)
t.links.new(sx.outputs[1], mr.inputs[0]); t.links.new(mr.outputs[0], bg.inputs['Strength'])
def foco(nm, x, y, z, e, r):
    l = bpy.data.lights.new(nm, 'POINT'); l.energy = e; l.shadow_soft_size = r; o = bpy.data.objects.new(nm, l); o.location = (x, y, z); sc.collection.objects.link(o); return o
LUZ = {'izq': foco('izq', -45, 9, 15.5, 285000, .4), 'der': foco('der', 45, 9, 15.5, 285000, .4)}
NAR, VER, CIAN, AMB, FOS = (1., .30, .045), (.12, 1., .32), (.1, 1., .72), (1., .5, .06), (.1, 1., .3)
METAL = bpy.data.collections.new('metal'); BRI = []
for o in CHAPA:
    o in APAR or METAL.objects.link(o)
def lumbre(x, y, col, e, z=27., r=5.):
    o = foco('lumbre', x * S, -y * S, z * S, e, r * S); o.data.color = col; o.light_linking.receiver_collection = METAL; BRI.append(o)
for q, col, e in (('nixie_velocidad', NAR, 4.6), ('valvulas_carga', NAR, 2.1), ('nixie_cadena', NAR, 2.8), ('ampollas_escudo', VER, 2.), ('ojo_rebote', VER, 3.6), ('osciloscopio_motor', FOS, 4.4)):
    for x, y, *_ in APARATOS[q]:
        lumbre(x, 149 if q == 'valvulas_carga' else y, col, e)
for q, col, e in (('vfd_tiempo', CIAN, 1.3), ('lcd_gravedad', AMB, .8), ('lcd_fantasma', AMB, .8)):
    for d in (-60, -20, 20, 60):
        lumbre(APARATOS[q][0][0] + d, APARATOS[q][0][1], col, e, 24.)
def panel_luz(x, y, z, sxx, syy, e, ang):
    m = bpy.data.materials.new('caja'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = e
    me = bpy.data.meshes.new('caja'); me.from_pydata([(cos(k * pi / 24) * sxx, sin(k * pi / 24) * syy, 0) for k in range(48)], [], [tuple(range(48))]); me.materials.append(m); o = bpy.data.objects.new('caja', me); o.location = (x, y, z); o.rotation_euler = (Vector((0, -1, 0)) - Vector((x, y, z))).to_track_quat('Z', 'Y').to_euler(); o.rotation_euler.rotate_axis('Z', radians(ang)); o.visible_camera = False; sc.collection.objects.link(o); return o
CAJAS = [panel_luz(-4, 24, 17, 21, 5.2, 2.6, 0), panel_luz(0, -22, 14, 15, 1.6, .5, 0)]

sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; ok = False
for tipo in ('OPTIX', 'CUDA'):
    try:
        pr.compute_device_type = tipo; pr.get_devices()
        for d in pr.devices:
            d.use = d.type == tipo; ok = ok or d.use
        if ok:
            break
    except Exception as e:
        print('PIECE sin', tipo, e)
c = sc.cycles; c.device = 'GPU' if ok else 'CPU'; c.samples = 24 if RAP else 80; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transparent_max_bounces = 8; c.sample_clamp_indirect = 4.
try:
    c.denoising_use_gpu = True
except Exception:
    pass
r = sc.render; r.resolution_x, r.resolution_y = W, H; r.resolution_percentage = 100 if RAP else 200; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.use_persistent_data = True; sc.view_settings.view_transform = 'Standard'; r.threads_mode = 'FIXED'; r.threads = 8
os.makedirs(TMP, exist_ok=True); import time
for capa in CAPAS:
    t0 = time.time(); cr = capa == 'cristal'
    for o in CHAPA:
        o.hide_render = cr
    for o in VID + CAJAS:
        o.hide_render = not cr
    for k, o in LUZ.items():
        o.hide_render = k != capa
    for o in BRI:
        o.hide_render = capa != 'brillo'
    if capa == 'base':
        t.links.new(mr.outputs[0], bg.inputs['Strength'])
    else:
        for l in list(bg.inputs['Strength'].links):
            t.links.remove(l)
        bg.inputs['Strength'].default_value = 0
        for q in ('fondo', 'reticula', 'matriz', 'lcd', 'rejilla', 'ojo'):  # tras las cifras, ni una luz
            b = M[q].node_tree.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = 0
            for l in list(b.inputs['Base Color'].links):
                M[q].node_tree.links.remove(l)
            b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    r.filepath = os.path.join(TMP, f'panel_{capa}.png'); bpy.ops.render.render(write_still=True); print('PIECE capa', capa, c.device, round(time.time() - t0, 1), 's')
