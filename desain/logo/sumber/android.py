# Potong render 108dp menjadi berkas ikon Android. python android.py <render 108dp> <ikon 1024> <folder android>
import sys, os, math
from PIL import Image, ImageDraw, ImageFilter
R, IKON, OUT = sys.argv[1:4]; RES = os.path.join(OUT, 'res'); SKALA = 3.41  # lebar bidang kamera untuk 108dp
full = Image.open(R).convert('RGB'); P = full.width; K = 4

def garis_batu(rx, rz, n=2.5, putar=0, k=360):  # sama dengan jendela3d.py
    h = []
    for i in range(k):
        a = 2 * math.pi * i / k; c, s = math.cos(a), math.sin(a); x = math.copysign(abs(c) ** (2 / n), c); z = math.copysign(abs(s) ** (2 / n), s); x += .07 * z * (1 - x * x); z *= 1 - .06 * x
        x, z = x * rx, z * rz; h.append((x * math.cos(putar) - z * math.sin(putar), x * math.sin(putar) + z * math.cos(putar)))
    return h
tepi = garis_batu(.915 + .006, .915 * .94 + .006, putar=-.08); jari = max(math.hypot(x, z) for x, z in tepi) / SKALA * 108
print(f'jari-jari bingkai luar {jari:.1f}dp dari batas aman 33dp'); assert jari <= 33
m = Image.new('L', (P * K, P * K), 0); ImageDraw.Draw(m).polygon([((x / SKALA + .5) * P * K, (.5 - z / SKALA) * P * K) for x, z in tepi], fill=255); m = m.resize((P, P), Image.LANCZOS)
depan = full.convert('RGBA'); depan.putalpha(m)
def rata(x, y, d=24): b = full.crop((x - d, y - d, x + d, y + d)).resize((1, 1), Image.BOX).getpixel((0, 0)); return b
e = int(P * .2); warna = [rata(e, e), rata(P - e, P - e)]; heks = ['#%02X%02X%02X' % w for w in warna]; print('latar', heks)

def simpan(im, *p): f = os.path.join(RES, *p); os.makedirs(os.path.dirname(f), exist_ok=True); im.save(f, optimize=True)
def tulis(s, *p): f = os.path.join(RES, *p); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w', encoding='utf-8', newline='\n').write(s)
# versi lama: seluruh bingkai yang terlihat (72dp di tengah), bentuk bulat dan kotak membulat
def topeng(px, radius): t = Image.new('L', (px * 8, px * 8), 0); ImageDraw.Draw(t).rounded_rectangle((0, 0, px * 8 - 1, px * 8 - 1), radius * px * 8, fill=255); return t.resize((px, px), Image.LANCZOS)
c = P // 6; tengah = full.crop((c, c, P - c, P - c)); ikon = Image.open(IKON).convert('RGB')
for nama, d in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    simpan(depan.resize((int(108 * d),) * 2, Image.LANCZOS), 'mipmap-' + nama, 'ic_launcher_foreground.png'); px = int(48 * d)
    for n, s, r in (('ic_launcher', ikon, .225), ('ic_launcher_round', tengah, .5)): q = s.resize((px, px), Image.LANCZOS).convert('RGBA'); q.putalpha(topeng(px, r)); simpan(q, 'mipmap-' + nama, n + '.png')
XML = '<?xml version="1.0" encoding="utf-8"?>\n'
for n in ('ic_launcher', 'ic_launcher_round'): tulis(XML + '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@drawable/ic_launcher_background" />\n    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />\n</adaptive-icon>\n', 'mipmap-anydpi-v26', n + '.xml')
tulis(XML + f'<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n    <gradient android:angle="315" android:startColor="{heks[0]}" android:endColor="{heks[1]}" />\n</shape>\n', 'drawable', 'ic_launcher_background.xml')
ikon.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'play-store-512.png'), optimize=True); depan.save(os.path.join(OUT, 'depan-108dp.png'), optimize=True); print('berkas gambar siap')
