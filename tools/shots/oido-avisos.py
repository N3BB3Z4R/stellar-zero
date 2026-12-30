# Lo que manda en los avisos de los ataques: cuánto sobresalen, por tercios de octava, de la cama (motor a fondo y música). Lee lo que guarda oido.ts.
# Se compara con la cama entera, sin contar los 5 dB que además se aparta.
# Uso: uv run --offline --with numpy --with scipy --with pillow python tools/shots/oido-avisos.py [canciones|avisos|clics]
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from oido import lee, lufs, total, bandas, db, SR
from scipy import signal
F = [100 * 2 ** (i / 3) for i in range(22)]
def tercios(x): f, p = signal.welch(x.mean(1), SR, nperseg=4096); return np.array([10 * np.log10(p[(f >= a / 2 ** (1 / 6)) & (f < a * 2 ** (1 / 6))].sum() + 1e-14) for a in F])
def avisos():
    for k, d in (('taladro', 2), ('embestida', 1.5), ('barrera', 1)):
        s, m, c = lee('ahora', 's_' + k)[:, :2], lee('ahora', 'm_' + k)[:, :2], lee('ahora', 'cama')[:, :2]; w = lambda x, a, b: x[int(a * SR):int(b * SR)]
        S, B, C = w(s, .5, .5 + d), w(c, 18, 18 + d), w(m, 18, 18 + d); u = tercios(S) - tercios(B); t = tercios(S); i = np.argsort(-t)[:4]
        print(f'{k:10s} LUFS solo {total(S):.1f}  cama {total(B):.1f}  junto {total(C):.1f} | ' + ' '.join(f'{F[j]:.0f}Hz {u[j]:+.1f}' for j in i), '| lado', round(float(db(np.sqrt((S[:, 1] ** 2).mean())) - db(np.sqrt((S[:, 0] ** 2).mean()))), 1), 'dB')
        G = w(s, .5 + d, 2.5 + d); print('           golpe: máx.0,4 s', round(lufs(G).max(), 1), 'pico', round(float(np.abs(G).max()), 2))
def canciones():
    for k in range(8):
        for tag in ('antes', 'ahora'):
            x = lee(tag, f'c{k}')
            if x is None: continue
            x = x[:, 4:6]; L = lufs(x, 1, 1); T = [(0, 8), (8, 24), (24, 32), (32, 56), (56, 64)]; q = 240 / [110, 110, 122, 93, 133, 110, 123, 120][k]; tr = ' '.join(f'{total(x[int(a / 2 * q * SR):int(b / 2 * q * SR)]):.1f}' for a, b in T)
            print(f'c{k} {tag} total {total(x):.1f} | entrada groove ruptura descarga remate {tr} | pico {db(np.abs(x).max()):.1f} | 1 s más flojo tras 4 s {L[4:-1].min():.1f} en {4 + L[4:-1].argmin()} | ' + ' '.join(f'{b:.1f}' for b in bandas(x)))
def clics():  # salto entre muestras por encima de lo que da la señal alrededor
    import glob
    for p in sorted(glob.glob('tools/shots/out/oido/ahora_*.f32')):
        x = np.fromfile(p, np.float32).reshape(-1, 8)[:, 0]; h = np.abs(np.diff(x, 3)); m = signal.lfilter(np.ones(480) / 480, 1, h); r = h[480:] / (np.maximum(np.maximum(m[:-480], np.roll(m, -480)[480:]), 4e-4)); i = np.argsort(-r)[:3]; print(os.path.basename(p), ' '.join(f'{(j + 480) / SR:.3f}s x{r[j]:.0f}' for j in i), 'nan' if np.isnan(x).any() else '')
if __name__ == '__main__': {'avisos': avisos, 'canciones': canciones, 'clics': clics}[sys.argv[1] if len(sys.argv) > 1 else 'avisos']()
