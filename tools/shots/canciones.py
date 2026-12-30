# Mide los WAV de canciones.ts: volumen percibido por partes, pico, bandas, silencios, clics y lo que sobresale el 1 de cada compás.
# Uso: uv run --offline --with numpy --with scipy --with pillow python tools/shots/canciones.py <carpeta> tabla|pulso|partes|foto <wav,…> [ppm]
import sys, os, numpy as np
from scipy import signal
from scipy.io import wavfile
sys.path.insert(0, os.path.dirname(__file__)); from oido import lufs, total, bandas, db, espectro, K, SR
C, modo, ns = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
BPM = dict(zip('0 1 2 3 4 5 6 7 8 9 10 11 12 13'.split(), (110, 110, 122, 93, 133, 110, 123, 120, 128, 144, 105, 116, 96, 112)))
def lee(n): return wavfile.read(f'{C}/{n}.wav')[1].astype(np.float32) / 32767
def bpm(n): return BPM[n.split('-')[0].rstrip('jmgv')]
def clics(x):  # saltos de alta frecuencia muy por encima de lo que los rodea
    d = np.abs(np.diff(x.mean(1), n=3)); w = 480; m = np.array([v.max() for v in np.array_split(d, len(d) // w)]); r = signal.medfilt(m, 31) + 1e-3; return [(round(i * w / SR, 2), round(float(m[i] / r[i]), 1)) for i in np.argsort(-m / r)[:3]]
if modo == 'tabla':
    print('pieza      LUFS máx3s |  pico   crestas | recorte | silencios >0,15 s | 20-60 60-200 200-800 800-3k 3-6k 6-16k | raros')
    for n in ns:
        x = lee(n); e = np.abs(x).max(1); m = np.array([v.max() for v in np.array_split(e, len(e) // 2400)]); q = m[10:-10] < 0.004; s = [round(i * .05 + .5, 1) for i in range(len(q) - 3) if q[i:i + 3].all()]
        print(f'{n:10s} {total(x):5.1f} {lufs(x, 3).max():5.1f} | {db(e.max()):5.1f} {db(e.max()) - db(np.sqrt((x ** 2).mean())):5.1f} | {100 * (e > .999).mean():6.3f}% | {len(s)} {s[:3]} | ' + ' '.join(f'{b:5.1f}' for b in bandas(x)) + f' | {clics(x)}')
if modo == 'partes':  # LUFS cada cuatro compases
    for n in ns:
        x = lee(n); c = 960 / bpm(n); print(f'{n:10s}', ' '.join(f'{total(x[int(i * c * SR):int((i + 1) * c * SR)]):5.1f}' for i in range(int(len(x) / SR / c))))
if modo == 'pulso':  # media por semicorchea del compás: total, graves y agudos
    for n in ns:
        x = lee(n).mean(1); sd = 15 / bpm(n)
        for nom, sos in (('todo', None), ('20-120', signal.butter(4, [20, 120], 'band', fs=SR, output='sos')), ('120-1k', signal.butter(4, [120, 1000], 'band', fs=SR, output='sos')), ('1-5k', signal.butter(4, [1000, 5000], 'band', fs=SR, output='sos')), ('5-12k', signal.butter(4, [5000, 12000], 'band', fs=SR, output='sos'))):
            y = x if sos is None else signal.sosfilt(sos, x); N = int(len(y) / SR / sd); t = np.array([(y[int((i * sd + .02) * SR):int(((i + 1) * sd + .02) * SR)] ** 2).mean() for i in range(N)])[:N // 16 * 16].reshape(-1, 16); r = 10 * np.log10(t.mean(0) + 1e-12); print(f'{n:8s} {nom:7s}', ' '.join(f'{v - r.mean():+5.1f}' for v in r), f'| el 1 gana al segundo pulso más alto por {r[0] - max(r[4], r[8], r[12]):.1f} dB')
if modo == 'foto':
    from PIL import Image, ImageDraw
    W, H = 1500, 260; im = Image.new('RGB', (W, (H + 60) * len(ns)), (10, 10, 18)); d = ImageDraw.Draw(im); y = 0
    for n in ns:
        x = lee(n); im.paste(Image.fromarray(espectro(x.mean(1), W, H)), (0, y)); s = len(x) / SR; c = 240 / bpm(n)
        for i, v in enumerate(np.abs(v).max() for v in np.array_split(x.mean(1), W)): d.line([(i, y + H + 58 - 50 * min(1, v)), (i, y + H + 58)], fill=(90, 190, 150))
        for b in range(0, int(s / c) + 1, 4): d.line([(b * c / s * W, y + H - 8), (b * c / s * W, y + H + 8)], fill=(255, 255, 255)); d.text((b * c / s * W + 3, y + H), str(b), fill=(255, 255, 255))
        d.text((8, y + 6), n, fill=(255, 255, 255)); y += H + 60
    im.save(f'{C}/foto.png'); print(f'{C}/foto.png')
