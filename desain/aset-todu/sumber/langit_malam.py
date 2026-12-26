# Gabungkan render Blender suasana malam dengan langit malam Todu: bintang, bulan sabit, cahaya di balik gunung, dan kunang-kunang.
# Pakai: python langit_malam.py <hp|laptop> <render.png> <keluaran.jpg>
import sys
import numpy as np
from PIL import Image

kamera, masuk, keluar = sys.argv[1:4]
K = {  # horizon, satuan lebar gambar, bulan (x, y, jari-jari) dan puncak gunung (x, y) dalam satuan gambar
    'hp': dict(horizon=.457, lebar=553, bulan=(416, 130, 12.5), puncak=(318, 318), kunang=26),
    'laptop': dict(horizon=.44, lebar=1440, bulan=(1290, 137, 19), puncak=(1010, 330), kunang=60),
}[kamera]
f = np.asarray(Image.open(masuk).convert('RGBA'), float) / 255; H, W = f.shape[:2]; S = W / K['lebar']
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
X, Y = np.meshgrid((np.arange(W) + .5) / S, (np.arange(H) + .5) / S); hz = K['horizon'] * H / S; t = Y / hz
rng = np.random.default_rng(23); tab = rng.random((256, 256))
def derau(a, b):
    ai, bi = np.floor(a).astype(int), np.floor(b).astype(int); p, q = a - ai, b - bi; p, q = p * p * (3 - 2 * p), q * q * (3 - 2 * q); g = lambda i, j: tab[i & 255, j & 255]
    return (g(ai, bi) * (1 - p) + g(ai + 1, bi) * p) * (1 - q) + (g(ai, bi + 1) * (1 - p) + g(ai + 1, bi + 1) * p) * q
fbm = lambda a, b, n=4: sum(derau(a * 2 ** i + 13 * i, b * 2 ** i + 7 * i) / 2 ** i for i in range(n)) / 1.9

# langit: biru malam di atas, makin terang dan sedikit ungu ke cakrawala
TITIK = [(0, '#14234A'), (.22, '#1B3160'), (.48, '#2C4A7C'), (.70, '#48679A'), (.84, '#7484AC'), (.94, '#A596B4'), (1, '#C2A3B0'), (1.6, '#C2A3B0')]
langit = np.stack([np.interp(t, [p for p, _ in TITIK], [hexa(h)[c] for _, h in TITIK]) for c in range(3)], -1)
def cahaya(px, py, r, warna, kuat, pipih=1): global langit; g = np.exp(-(((X - px) / r) ** 2 + ((Y - py) * pipih / r) ** 2)); langit += g[..., None] * hexa(warna) * kuat
cahaya(*K['puncak'], 150 * K['lebar'] / 553 ** 1 if kamera == 'hp' else 330, '#C9C6EA', .24, 1.2)      # cahaya di balik gunung
gx, gy = X * .8 + Y * .6, -X * .6 + Y * .8; pita = np.exp(-((gy - (fbm(gx / 90, gx * 0 + 3) - .5) * 60 + 40) / 62) ** 2) * np.clip(1 - t, 0, 1) ** .6   # bima sakti tipis
langit += (pita * np.clip(fbm(X / 46, Y / 46) - .28, 0, 1))[..., None] * hexa('#8FA9DC') * .30
awan = np.clip((fbm(X / 120 + 4, Y / 17, 5) - .50) / .3, 0, 1) ** 1.4 * np.interp(t, [0, .45, .8, 1], [0, .06, .26, .12]); langit += (hexa('#8E9CC0') - langit) * awan[..., None]

# bintang: kebanyakan kecil dan redup, makin jarang mendekati cakrawala
n = int(250 * W * hz * S / (S * S) / (553 * 426)); bx, by = rng.uniform(0, W / S, n), rng.random(n) ** 1.25 * hz * .93; terang = rng.random(n) ** 4 * .78 + .16; warna = np.array([hexa(h) for h in ('#FFFFFF', '#D6E4FF', '#FFEFD2')])[rng.choice(3, n, p=[.55, .30, .15])]
def titik(cv, px, py, r, w):
    R = max(2, int(np.ceil(r * S * 3.2))); cx, cy = px * S, py * S; x0, x1, y0, y1 = max(0, int(cx) - R), min(W, int(cx) + R + 1), max(0, int(cy) - R), min(H, int(cy) + R + 1)
    if x0 >= x1 or y0 >= y1: return
    a, b = np.meshgrid(np.arange(x0, x1) + .5 - cx, np.arange(y0, y1) + .5 - cy); cv[y0:y1, x0:x1] += np.exp(-(a * a + b * b) / (r * S) ** 2)[..., None] * w
for a, b, c, w in zip(bx, by, terang, warna): pudar = np.clip((1 - b / hz) * 2.4, .15, 1); titik(langit, a, b, .42 + .55 * c, w * c * pudar * 1.05); (c > .72) and titik(langit, a, b, 3.4, w * .11 * pudar)
# bulan sabit
mx, my, mr = K['bulan']; cahaya(mx, my, mr * 5.2, '#C9D8F5', .17); cahaya(mx, my, mr * 2, '#F4EBD2', .20)
halus = lambda d: np.clip(.5 - d * S, 0, 1); muka = halus(np.hypot(X - mx, Y - my) - mr); gelap = halus(np.hypot(X - mx + mr * .50, Y - my + mr * .30) - mr * .90); sabit = muka * (1 - gelap)
langit = langit * (1 - .04 * muka[..., None]); langit = langit * (1 - sabit[..., None]) + hexa('#FFF4D8') * sabit[..., None]

# tanah: dingin dan gelap, tetapi batunya tetap terlihat sebagai jalan
a = f[..., 3:]; tanah = f[..., :3]; abu = (tanah @ [.2126, .7152, .0722])[..., None]; tanah = abu + (tanah - abu) * .92; lembut = np.interp((Y - hz) / (H / S - hz), [-.1, 0, .25, .6, 1], [.60, .46, .22, .12, .10])[..., None]; tanah = tanah.clip(0, 1) ** .66; tanah = tanah * np.array([.86, .98, 1.10]) * .92 + .035; tanah += (hexa('#6C82A6') - tanah) * lembut   # bayangan diangkat, kabut biru tipis di kejauhan
gn = np.exp(-(((X - K['puncak'][0]) / 260) ** 2 + ((Y - hz * .86) / 70) ** 2))[..., None]; tanah = np.where(Y[..., None] < hz * .985, tanah + (hexa('#8C93B8') - tanah) * .22 * gn, tanah)
gambar = tanah * a + langit * (1 - a)
turun = np.clip((Y - hz) / (H / S - hz), 0, 1); gambar *= (1 - .10 * turun)[..., None]
# kunang-kunang: hangat, makin ke bawah makin besar
kn = np.zeros_like(gambar); m = K['kunang']; ky = hz + 16 + (H / S - hz - 40) * rng.random(m) ** 1.35; kx = rng.uniform(.04, .96, m) * W / S
for px, py in zip(kx, ky): d = np.clip((py - hz) / (H / S - hz), .05, 1); k = rng.uniform(.55, 1); titik(kn, px, py, 11 + 22 * d, hexa('#FFC861') * .20 * k); titik(kn, px, py, 3 + 4.2 * d, hexa('#FFD884') * .50 * k); titik(kn, px, py, .9 + 1.5 * d, hexa('#FFF6D6') * k)
gambar = 1 - (1 - gambar.clip(0, 1)) * (1 - kn.clip(0, 1)); gambar += rng.normal(0, .0045, (H, W, 1))
Image.fromarray((gambar.clip(0, 1) * 255 + .5).astype('uint8')).save(keluar, quality=94, subsampling=0)
lin = np.where(gambar <= .04045, gambar.clip(0) / 12.92, ((gambar.clip(0) + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]; print('kontras putih:', ', '.join(f'{int(q * 100)}% {1.05 / (np.percentile(lin[int(q * H)], 90) + .05):.1f}:1' for q in (.05, .16, .26, .36, .44, .55, .7, .85)))
