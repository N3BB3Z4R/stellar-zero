# Cornisa de nieve del Alud: el labio que le cae encima a la Abuela Ventisca. Loma de nieve que vuela, corte de hielo azul por detrás y carámbanos debajo.
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
def cornisa(b):
    r = random.Random(14)
    for i in range(9):
        x = -19 + i * 4.75; h = 3.4 + 1.5 * math.sin(i * 1.3)
        b.rock((7.4, 9 + r.uniform(-1, 2), h * 1.5), (x, r.uniform(-.8, .8), 3 + h * .3), 'snow', sub=4, facets=5, noise_amp=.09, rot=(r.uniform(-8, 8), 0, r.uniform(-14, 14)), angle=60)
        b.rock((6.2, 6, 5.5), (x, 1.4, .2), 'ice', sub=3, facets=16, noise_amp=.05, rot=(r.uniform(-9, 9), r.uniform(-9, 9), r.uniform(-20, 20)), angle=30)
    for i in range(30):
        x = -20 + i * 1.38 + r.uniform(-.4, .4); l = r.uniform(2.2, 6.5); y = r.uniform(-3.2, 1.2)
        b.lathe([(0, -l), (l * .05, -l * .55), (l * .11, 0), (l * .06, .6)], 'ice', 7, mat=M((x, y, -1.2)), angle=50)
PIECES = {'cornisa': dict(fn=cornisa, size=(44, None, None), origin='centre', budget=22000, fit=True)}
if __name__ == '__main__':
    run_group('w14l3', PIECES)
