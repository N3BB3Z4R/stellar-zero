# Mide lo que guarda oido.ts: volumen percibido (K, con puertas), picos, reparto por bandas, tono y espectrogramas.
# Uso: uv run --offline --with numpy --with scipy --with pillow python tools/shots/oido.py tabla|foto|tono|wav [escenas,…]
import sys, os, numpy as np
from scipy import signal
SR, D = 48000, 'tools/shots/out/oido/'
def lee(tag, n): p = f'{D}{tag}_{n}.f32'; return np.fromfile(p, np.float32).reshape(-1, 8) if os.path.exists(p) else None
db = lambda x: 20 * np.log10(np.maximum(x, 1e-9))
def K(x):  # ponderación K de la norma BS.1770 a 48 kHz
    x = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x, axis=0)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], x, axis=0)
def lufs(x, win=0.4, hop=0.1):
    y = K(x) ** 2; c = np.concatenate([[0], np.cumsum(y.sum(1))]); w, h = int(win * SR), int(hop * SR); i = np.arange(0, len(x) - w, h); p = (c[i + w] - c[i]) / w; return -0.691 + 10 * np.log10(np.maximum(p, 1e-12))
def total(x):
    m = lufs(x); a = m[m > -70]
    if not len(a): return -99.
    r = 10 * np.log10(np.mean(10 ** (a / 10))) - 10; a = a[a > r]; return 10 * np.log10(np.mean(10 ** (a / 10)))
BANDAS = [(20, 60), (60, 200), (200, 800), (800, 3000), (3000, 6000), (6000, 16000)]
def bandas(x):
    f, p = signal.welch(x.mean(1), SR, nperseg=8192); t = p.sum(); return [10 * np.log10(p[(f >= a) & (f < b)].sum() / t + 1e-9) for a, b in BANDAS]
def tabla(ns):
    print('escena        vers  LUFS  máx3s máx.4 |  pico  real | recorte>.62  >1 | música efectos | bandas (dB del total) ' + ' '.join(f'{a}-{b}' for a, b in BANDAS))
    for n in ns:
        for tag in ('antes', 'ahora'):
            x = lee(tag, n)
            if x is None: continue
            o, q = x[:, :2], np.abs(x[:, 2:4]).max(1); real = np.abs(signal.resample_poly(o, 4, 1, axis=0)).max()
            print(f'{n:13s} {tag} {total(o):5.1f} {lufs(o, 3).max():5.1f} {lufs(o).max():5.1f} | {db(np.abs(o).max()):5.1f} {db(real):5.1f} | {100 * (q > .62).mean():7.2f}% {100 * (q > 1).mean():5.2f}% | {total(x[:, 4:6]):6.1f} {total(x[:, 6:8]):6.1f} | ' + ' '.join(f'{b:5.1f}' for b in bandas(o)))
def espectro(x, w, h, lo=25, hi=16000, rango=72):
    f, t, S = signal.stft(x, SR, nperseg=4096, noverlap=4096 - 1024, padded=False); S = db(np.abs(S)); y = np.geomspace(hi, lo, h); i = np.clip(np.searchsorted(f, y), 1, len(f) - 1); a = (y - f[i - 1]) / (f[i] - f[i - 1]); I = S[i - 1] * (1 - a[:, None]) + S[i] * a[:, None]
    c = np.linspace(0, I.shape[1] - 1, w).astype(int); k = np.clip((I[:, c] + 20 + rango) / rango, 0, 1)[..., None]; pal = np.array([[4, 5, 14], [44, 16, 92], [170, 40, 100], [250, 130, 40], [255, 245, 190]], float); j = np.clip((k * 4).astype(int), 0, 3)[..., 0]; r = k * 4 - j[..., None]; return (pal[j] * (1 - r) + pal[j + 1] * r).astype(np.uint8)
def foto(ns, canal=(0, 1)):
    from PIL import Image, ImageDraw
    for n in ns:
        T = [(t, lee(t, n)) for t in ('antes', 'ahora')]; T = [(t, x) for t, x in T if x is not None]; W, H = 1500, 330; im = Image.new('RGB', (W, (H + 60) * len(T)), (10, 10, 18)); d = ImageDraw.Draw(im); y = 0
        for t, x in T:
            m = x[:, canal[0]:canal[1] + 1]; im.paste(Image.fromarray(espectro(m.mean(1), W, H)), (0, y)); sec = len(x) / SR; e = [np.abs(v).max() for v in np.array_split(m.mean(1), W)]
            for i, v in enumerate(e): d.line([(i, y + H + 58 - 56 * min(1, v)), (i, y + H + 58)], fill=(90, 190, 150))
            for s in range(int(sec) + 1): d.line([(s / sec * W, y + H - 6), (s / sec * W, y + H)], fill=(255, 255, 255)); d.text((s / sec * W + 3, y + H + 2), str(s), fill=(200, 200, 210))
            for hz in (50, 100, 500, 1000, 5000): yy = y + H * np.log(16000 / hz) / np.log(16000 / 25); d.line([(0, yy), (10, yy)], fill=(255, 255, 255)); d.text((13, yy - 6), str(hz), fill=(200, 200, 210))
            d.text((60, y + 6), f'{t}  {n}', fill=(255, 255, 255)); y += H + 60
        im.save(f'{D}{n}.png'); print(f'{D}{n}.png')
def tono(ns):  # por ventanas: tono dominante, nivel y lado (−1 izquierda, 1 derecha)
    for n in ns:
        for tag in ('antes', 'ahora'):
            x = lee(tag, n)
            if x is None: continue
            print(tag, n)
            for a, b in PASADAS.get(n, [(0, len(x) / SR)]):
                fila = []
                for t in np.arange(a, b, 0.1):
                    s = x[int(t * SR):int((t + 0.1) * SR), 6:8]; e = np.sqrt((s ** 2).mean(0) + 1e-14); X = np.abs(np.fft.rfft(s.sum(1) * np.hanning(len(s)), 32768)); f = np.fft.rfftfreq(32768, 1 / SR); r = (f > 70) & (f < 900); hps = X[r].copy()
                    for m in (2, 3): hps *= np.interp(f[r] * m, f, X) ** 0.6
                    fila.append(f'{t:.1f}s {f[r][hps.argmax()]:4.0f}Hz {db(np.hypot(*e)):4.0f}dB {(e[1] - e[0]) / (e[0] + e[1]):+.2f}')
                print('   ' + ' | '.join(fila))
PASADAS = {'pasadas': [(2.0, 3.7), (6.5, 8.8), (11.8, 13.6)]}
def wav(ns):
    from scipy.io import wavfile
    for n in ns:
        for t in ('antes', 'ahora'):
            x = lee(t, n)
            if x is not None: wavfile.write(f'{D}{n}_{t}.wav', SR, (np.clip(x[:, :2], -1, 1) * 32767).astype(np.int16))
if __name__ == '__main__':
    ns = sys.argv[2].split(',') if len(sys.argv) > 2 else ['boom', 'cadena', 'pasadas', 'velocidad', 'aterriza', 'peligro', 'peor', 'carrera']; {'tabla': tabla, 'foto': foto, 'tono': tono, 'wav': wav}[sys.argv[1]](ns)
