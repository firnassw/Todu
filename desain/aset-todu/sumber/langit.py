# Gabungkan render Blender (latar tembus) dengan langit pagi Todu.
# Pakai: python langit.py <hp|laptop> <render.png> <keluaran.jpg> [referensi|putih|tinta]
# referensi: warna langit disamakan dengan video referensi (diukur di layar berisi, kiri dan kanan berbeda).
# putih: paling terang yang masih lolos 3:1 untuk teks putih besar. tinta: langit pastel untuk teks gelap.
import sys
import numpy as np
from PIL import Image

kamera, masuk, keluar = sys.argv[1:4]; teks = sys.argv[4] if len(sys.argv) > 4 else 'referensi'
HORIZON = {'hp': .457, 'laptop': .44}[kamera]
f = np.asarray(Image.open(masuk).convert('RGBA'), float) / 255
H, W = f.shape[:2]
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
# posisi 0 = puncak, 1 = horizon
KANAN = [(0, '#AFCBE0'), (.13, '#B4CEE0'), (.29, '#C0D1DD'), (.47, '#C7D3D8'), (.66, '#CFD3D5'), (.80, '#D5D5D0'), (.92, '#E0CDBD'), (1, '#E6C6AD'), (1.6, '#E6C6AD')]   # sisi kanan langit referensi
TITIK = {'referensi': [(0, '#CAD4DF'), (.13, '#CCD5DF'), (.29, '#D1D7DB'), (.47, '#D7D8DB'), (.66, '#DADAD7'), (.80, '#DBD9D4'), (.92, '#E4D8CA'), (1, '#EAD3BF'), (1.6, '#EAD3BF')],
         'putih': [(0, '#6794B6'), (.30, '#6E96B3'), (.54, '#7393A9'), (.66, '#95ACB9'), (.80, '#CFD0CB'), (.92, '#F4DEC9'), (1, '#FDDDBC'), (1.6, '#FDDDBC')],
         'tinta': [(0, '#A9CBE4'), (.35, '#C6DBE8'), (.65, '#E4E6E2'), (.85, '#F8E4D2'), (1, '#FFDDBD'), (1.6, '#FFDDBD')]}[teks]
y = (np.arange(H) + .5) / H / HORIZON
kolom = np.stack([np.interp(y, [p for p, _ in TITIK], [hexa(h)[c] for _, h in TITIK]) for c in range(3)], 1)
langit = np.repeat(kolom[:, None], W, 1)
if teks == 'referensi':
    kn = np.stack([np.interp(y, [p for p, _ in KANAN], [hexa(h)[c] for _, h in KANAN]) for c in range(3)], 1); gx = ((np.arange(W) + .5) / W)[None, :, None]; langit = langit * (1 - gx) + kn[:, None] * gx
# sisi kanan sedikit lebih hangat, tempat matahari
x = (np.arange(W) + .5) / W
hangat = np.clip((x - .35) / .65, 0, 1)[None] * np.exp(-((y - .98) / .22) ** 2)[:, None]
hg = .12 if teks == 'referensi' else .35; langit = langit * (1 - hg * hangat[..., None]) + hexa('#FFD9AE') * hg * hangat[..., None]

rng = np.random.default_rng(11); tab = rng.random((256, 256))
def derau(a, b):
    ai, bi = np.floor(a).astype(int), np.floor(b).astype(int); p, q = a - ai, b - bi; p, q = p * p * (3 - 2 * p), q * q * (3 - 2 * q); t = lambda i, j: tab[i & 255, j & 255]
    return (t(ai, bi) * (1 - p) + t(ai + 1, bi) * p) * (1 - q) + (t(ai, bi + 1) * (1 - p) + t(ai + 1, bi + 1) * p) * q
r = W / H; X, Y = np.meshgrid(x * r, y * HORIZON)
geser = derau(X * 3 + 5, Y * 9); awan = sum(derau(X * 2.6 * 2 ** i + geser * .8 + 13 * i, (Y - .10 * X) * 15 * 2 ** i + 7 * i) / 2 ** i for i in range(5)) / 1.94
awan = np.clip((awan - .50) / .28, 0, 1) ** 1.3
kuat = np.interp(Y / HORIZON, [0, .3, .56, .85, 1], [.02, .02, .03, .40, .20] if teks == 'putih' else [.12, .16, .18, .20, .10] if teks == 'referensi' else [.30, .35, .35, .35, .15])   # tipis di area teks
langit += (np.interp(Y / HORIZON, [0, .7, 1], [0, .5, 1])[..., None] * (hexa('#FFE3CC') - hexa('#DDE7EE')) + hexa('#DDE7EE') - langit) * (awan * kuat)[..., None]

a = f[..., 3:]; tanah = f[..., :3]
# suasana pagi: bayangan diangkat, terang dihangatkan, warna dilembutkan
abu = (tanah @ [.2126, .7152, .0722])[..., None]; tanah = abu + (tanah - abu) * 1.12; tanah = .10 + .90 * tanah ** .66; tanah = tanah * (1 - .10 * abu) + hexa('#FFE2BE') * .10 * abu
lum = (tanah @ [.2126, .7152, .0722])[..., None]; tanah = tanah * (1 - .30 * np.clip(lum - .62, 0, None) / np.maximum(lum, .01))   # batu dan bunga tidak menyilaukan di belakang teks
if teks == 'referensi': tanah = tanah ** 1.12 * np.array([1.05, 1.0, .97]) * .90 + hexa('#9A8F7C') * .10   # lapisan abu hangat seperti di referensi
gambar = tanah * a + langit * (1 - a)
gambar += rng.normal(0, .0035, gambar.shape[:2] + (1,))
Image.fromarray((gambar.clip(0, 1) * 255 + .5).astype('uint8')).save(keluar, quality=94, subsampling=0)
lin = np.where(langit <= .04045, langit / 12.92, ((langit + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]
print('kontras putih di langit:', ', '.join(f'{int(t * 100)}% {1.05 / (np.percentile(lin[int(t * HORIZON * H)], 98) + .05):.1f}:1' for t in (.02, .15, .29, .45, .54)))
