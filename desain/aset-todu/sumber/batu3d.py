# Karakter batu Todu, gaya mainan vinil. Tiap raut dirender berlapis (badan, mata, mulut, senang) supaya bisa berkedip dan tersenyum di app.
# Pakai: blender --background --factory-startup --python batu3d.py -- <folder> <besar|malam|kecil|jalan|jalan-malam|mini|model|cahaya|cahaya-malam|utuh> [raut,raut]
# Hasilnya PNG. Diubah jadi WebP dan disalin ke app/src/aset/batu3d dengan batu3d.ps1.
# Kamera dari depan: x kanan, z atas, -y mendekat. Arah cahayanya sama dengan pemandangan.py.
import bpy, sys, math, os, json
import numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; KELUAR, KERJA = A[0], A[1]; os.makedirs(KELUAR, exist_ok=True)
SEMUA = ['longgar', 'sedang', 'padat', 'libur']; RAUT = A[2].split(',') if len(A) > 2 else SEMUA
MALAM, KECIL, MODEL = 'malam' in KERJA, KERJA == 'kecil', KERJA == 'model'   # MODEL: jaring yang lebih hemat, untuk digambar langsung di app
PX, SAMPEL = {'besar': (640, 40), 'malam': (640, 40), 'kecil': (232, 40), 'jalan': (460, 28), 'jalan-malam': (460, 28), 'mini': (220, 48), 'model': (0, 0), 'cahaya': (256, 96), 'cahaya-malam': (256, 96), 'utuh': (420, 20)}[KERJA]

def lin(h): return tuple((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))) + (1,)
# atas, tengah, bawah
WARNA = {'longgar': ('#CDF0BD', '#A6E296', '#6CC16C'), 'sedang': ('#FFE9A4', '#FFD772', '#F2AE3E'), 'padat': ('#FFCDC2', '#FFA494', '#F2715F'), 'libur': ('#D3E3FF', '#B0CAFA', '#7FA2EC')}
KREM, TANAH = ('#FFFDF6', '#FBF1E0', '#E6D3BC'), ('#E9D0AE', '#C8A880', '#8F6F4D')   # batu berwajah kecil, dan tumpukan ukuran
PIPI = {'longgar': '#FF9E96', 'sedang': '#FF9A6B', 'padat': '#F2604C', 'libur': '#D3A0E6'}
TINTA = '#17231F'

# ---------- bentuk
_tab = np.random.default_rng(3).random((64, 64, 64))
def derau(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); g = lambda a, b, c: _tab[(i[:, 0] + a) & 63, (i[:, 1] + b) & 63, (i[:, 2] + c) & 63]
    x0 = lambda b, c: g(0, b, c) * (1 - f[:, 0]) + g(1, b, c) * f[:, 0]; y0 = lambda c: x0(0, c) * (1 - f[:, 1]) + x0(1, c) * f[:, 1]
    return y0(0) * (1 - f[:, 2]) + y0(1) * f[:, 2] - .5

def objek(nama, V, F, bahan, halus=True):
    me = bpy.data.meshes.new(nama); me.from_pydata([tuple(v) for v in V], [], F)
    if halus: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(nama, me); bpy.context.collection.objects.link(o)
    if bahan: me.materials.append(bahan)
    return o

def badan(kasar=False):
    """Batu gemuk yang tidak simetris: puncaknya miring ke kiri, bahu kanannya lebih rendah, alasnya membulat."""
    nu, nv = (72, 48) if kasar else (240, 140); e = np.linspace(-math.pi / 2, math.pi / 2, nv)[:, None]; q = (np.arange(nu) / nu * 2 * math.pi)[None]; pk = lambda v, n: np.sign(v) * np.abs(v) ** n
    ce, se = pk(np.cos(e), .82), pk(np.sin(e), .88); rr = 1 + .045 * np.cos(2 * q + .7) + .035 * np.cos(3 * q + 2.1)
    x = rr * ce * pk(np.cos(q), .92); y = .80 * rr * ce * pk(np.sin(q), .92); z = .83 * se * np.ones_like(q)
    x = x * (1 - .07 * z) - .10 * z * (1 - .4 * np.abs(x)); z = z * .97 + .075 * x * np.clip(z + .5, 0, 1) - .05 * np.clip(x, 0, 2) ** 2
    z = np.where(z < -.58, -.58 + (z + .58) * .62, z)
    P = np.stack([a.ravel() for a in np.broadcast_arrays(x, y, z)], 1); P = P + P / np.linalg.norm(P, axis=1, keepdims=True) * (.075 * derau(P + 9))[:, None]
    return objek('Badan', P.tolist(), [(a * nu + b, a * nu + (b + 1) % nu, (a + 1) * nu + (b + 1) % nu, (a + 1) * nu + b) for a in range(nv - 1) for b in range(nu)], None)

# ---------- bahan
def pohon(nama): m = bpy.data.materials.new(nama); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); return m, t.nodes.new, t.links.new
def ramp(N, S, fac, titik):
    r = N('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'EASE'; el = r.color_ramp.elements
    while len(el) < len(titik): el.new(.5)
    for e, (p, h) in zip(el, titik): e.position = p; e.color = lin(h) if isinstance(h, str) else (h, h, h, 1)
    S(fac, r.inputs[0]); return r.outputs[0]
def vinil(warna, pipi=(), rona='#FFFFFF', skala=.62):
    m, N, S = pohon('Vinil'); p, out = N('ShaderNodeBsdfPrincipled'), N('ShaderNodeOutputMaterial'); S(p.outputs[0], out.inputs['Surface']); I = p.inputs
    co = N('ShaderNodeTexCoord').outputs['Object']; sp = N('ShaderNodeSeparateXYZ'); S(co, sp.inputs[0]); t = N('ShaderNodeMath'); t.operation = 'MULTIPLY_ADD'; S(sp.outputs[2], t.inputs[0]); t.inputs[1].default_value = skala; t.inputs[2].default_value = .5
    atas, tengah, bawah = warna; w = ramp(N, S, t.outputs[0], [(.02, bawah), (.45, tengah), (.95, atas)])
    for c in pipi:   # rona pipi, memudar dari tengahnya
        v = N('ShaderNodeVectorMath'); v.operation = 'DISTANCE'; S(co, v.inputs[0]); v.inputs[1].default_value = c; x = N('ShaderNodeMix'); x.data_type = 'RGBA'; S(ramp(N, S, v.outputs['Value'], [(0, .68), (.25, 0.0)]), x.inputs[0]); S(w, x.inputs[6]); x.inputs[7].default_value = lin(rona); w = x.outputs[2]
    S(w, I['Base Color']); I['Roughness'].default_value = .30; I['Coat Weight'].default_value = 1; I['Coat Roughness'].default_value = .07; I['Subsurface Weight'].default_value = .22; I['Subsurface Radius'].default_value = (1, .6, .4); I['Subsurface Scale'].default_value = .16
    return m
def polos(warna, kasar=.3, lapis=0.0, tembus=0.0, pancar=0.0):
    m, N, S = pohon('Polos'); p, out = N('ShaderNodeBsdfPrincipled'), N('ShaderNodeOutputMaterial'); S(p.outputs[0], out.inputs['Surface']); I = p.inputs; I['Base Color'].default_value = lin(warna); I['Roughness'].default_value = kasar; I['Coat Weight'].default_value = lapis; I['Coat Roughness'].default_value = .04; I['Transmission Weight'].default_value = tembus
    if pancar: I['Emission Color'].default_value = lin(warna); I['Emission Strength'].default_value = pancar
    return m

# ---------- raut, ditempel mengikuti lengkung badannya
def tempel(b, x, z): ok, p, n, _ = b.ray_cast(Vector((x, -4, z)), Vector((0, 1, 0))); assert ok, (x, z); return p, n
def bola(p, n, r, bahan, angkat=0.0):
    halus = (48, 24) if not MODEL else (24, 14) if max(r) > .1 else (10, 6); bpy.ops.mesh.primitive_uv_sphere_add(segments=halus[0], ring_count=halus[1], radius=1); o = bpy.context.object; o.rotation_euler = n.to_track_quat('-Y', 'Z').to_euler(); o.location = p + n * angkat; o.scale = r; bpy.ops.object.shade_smooth(); o.data.materials.append(bahan); return o
def garis(b, titik, tebal, bahan):
    c = bpy.data.curves.new('Garis', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = tebal; c.bevel_resolution = 2 if MODEL else 8; s = c.splines.new('BEZIER'); s.bezier_points.add(len(titik) - 1); s.resolution_u = (1 if len(titik) > 20 else 3) if MODEL else 16
    for bp, (x, z) in zip(s.bezier_points, titik): p, n = tempel(b, x, z); bp.co = p - n * tebal * .45; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('Garis', c); bpy.context.collection.objects.link(o); c.materials.append(bahan); u = [o]
    for x, z in (titik[0], titik[-1]): p, n = tempel(b, x, z); u.append(bola(p, n, (tebal,) * 3, bahan, -tebal * .45))
    return u
lengkung = lambda x, z, lebar, naik, n=9: [(x + lebar * (2 * k / (n - 1) - 1), z + naik * (1 - (2 * k / (n - 1) - 1) ** 2)) for k in range(n)]
MX, MZ = (-.40, .38), .10
# Bagian gambar yang berisi raut (kiri, kanan, bawah, atas), supaya tidak merender bidang kosong.
AREA = {'mata': (.18, .80, .30, .62), 'mulut': (.16, .92, .22, .74), 'senang': (.18, .80, .20, .58)}
G = 1.55 if KECIL else 1.0   # di versi kecil garisnya dipertebal supaya tetap terbaca

def lapis_mata(b, raut):
    if raut == 'libur': return []
    tinta, putih = polos(TINTA, .10, 1), polos('#FFFFFF', .3, pancar=1.6); k = (1.42 if KECIL else 1.06) * (.92 if raut == 'padat' else 1); z = MZ - (.05 if raut == 'padat' else 0) + (.02 if KECIL else 0); u = []
    for x in MX:
        p, n = tempel(b, x, z); u.append(bola(p, n, (.128 * k, .055, .172 * k), tinta))
        for dx, dz, r in ((.040, .064, .038), (-.038, -.062, .018))[:1 if KECIL else 2]: q, m = tempel(b, x + dx * k, z + dz * k); u.append(bola(q, m, (r * k, .012, r * k * 1.15), putih, .050 if r > .03 else .046))
    return u
def lapis_mulut(b, raut):
    tinta = polos(TINTA, .10, 1); u = []
    if raut == 'libur':
        for x in MX: u += garis(b, lengkung(x, MZ + .02, .16, -.09), .027 * G, tinta)
        return u + garis(b, lengkung(-.01, -.20, .09, -.06), .023 * G, tinta)
    if raut == 'longgar': return garis(b, lengkung(-.01, -.15 if KECIL else -.135, .20, -.13), .027 * G, tinta)
    if raut == 'sedang': return garis(b, [(-.14, -.225), (-.01, -.22), (.13, -.21)], .026 * G, tinta)
    n = 7 if KECIL else 9; u += garis(b, [(-.24 + .44 * k / (n - 1), (-.30 if KECIL else -.265) + (.045 if KECIL else .038) * math.cos(math.pi * k / 1.5)) for k in range(n)], .024 * G, tinta)
    naik = .07 if KECIL else 0; u += garis(b, [(-.57, .235 + naik), (-.42, .315 + naik), (-.27, .33 + naik)], .023 * G, tinta) + garis(b, [(.25, .33 + naik), (.40, .315 + naik), (.55, .235 + naik)], .023 * G, tinta)
    k = 1.35 if KECIL else 1; q, m = tempel(b, .66, .42); o = bola(q, m, (.075 * k, .055 * k, .095 * k), polos('#7FC4F5', .06, 1, .30), .05); u.append(o)
    for v in o.data.vertices:   # titik keringat: puncaknya meruncing
        if v.co.z > 0: s = 1 - v.co.z ** 1.3 * .95; v.co.x *= s; v.co.y *= s; v.co.z *= 1.75
    return u
def lapis_senang(b, raut):
    """Mata melengkung dan mulut terbuka lebar."""
    tinta = polos(TINTA, .10, 1); u = []
    for x in MX: u += garis(b, lengkung(x, MZ - .03, .155, .125), .032 * G, tinta)
    lebar, tinggi, z0, cx = .215, .235, -.115, -.01; n = 40; tepi = [(cx - lebar, z0), *[(cx + lebar * (2 * k / 12 - 1), z0 - .018 * (1 - (2 * k / 12 - 1) ** 2)) for k in range(1, 12)], (cx + lebar, z0), *[(cx + lebar * math.cos(math.pi * k / n), z0 - tinggi * math.sin(math.pi * k / n) ** .85) for k in range(1, n)]]
    def isi(nama, titik, bahan, angkat):
        pus = (sum(x for x, _ in titik) / len(titik), sum(z for _, z in titik) / len(titik)); V, F, cincin = [], [], 8
        for r in range(cincin + 1):
            for x, z in titik: s = r / cincin; p, m = tempel(b, pus[0] + (x - pus[0]) * s, pus[1] + (z - pus[1]) * s); V.append(p + m * angkat)
        t = len(titik)
        for r in range(cincin): F += [(r * t + a, r * t + (a + 1) % t, (r + 1) * t + (a + 1) % t, (r + 1) * t + a) for a in range(t)]
        return objek(nama, V, F, bahan)
    u.append(isi('Mulut', tepi, polos('#5B1F26', .25, .6), .006)); lidah = [(cx + .125 * math.cos(6.283 * k / 32), max(z0 - tinggi * .985 * max(0, 1 - ((.125 * math.cos(6.283 * k / 32)) / lebar) ** 2) ** .42, z0 - .185 + .085 * math.sin(6.283 * k / 32))) for k in range(32)]
    u.append(isi('Lidah', lidah, polos('#FF8F8F', .25, .8), .014)); return u + garis(b, tepi + [tepi[0]], .017 * G, tinta)

def tunas(b, raut):
    """Dua daun kecil di puncak. Terkulai saat batunya cemas."""
    puncak = max((v.co for v in b.data.vertices), key=lambda c: c.z - abs(c.x - .06) * .6 - abs(c.y) * .6); daun = polos('#6CBF58', .36, .7); k = 1.28 if KECIL else 1; dasar = Vector((puncak.x, puncak.y, puncak.z - .02)); ujung = dasar + Vector((.02, -.02, .13))
    c = bpy.data.curves.new('Tangkai', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .020 * k; c.bevel_resolution = 2 if MODEL else 6; s = c.splines.new('BEZIER'); s.bezier_points.add(1); u = []
    for bp, q in zip(s.bezier_points, (dasar, ujung)): bp.co = q; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('Tangkai', c); bpy.context.collection.objects.link(o); c.materials.append(daun); layu = {'padat': .80, 'libur': .30, 'sedang': .12}.get(raut, 0)
    for arah, besar in ((Vector((.80, -.14, .58 - layu)), 1.0 * k), (Vector((-.78, -.16, .46 - layu)), .78 * k)):
        arah = arah.normalized(); nn = 12 if MODEL else 22; V, F = [], []; samping = arah.cross(Vector((0, -1, .35))).normalized(); atas = samping.cross(arah).normalized()
        for i in range(nn + 1):
            t = i / nn; w = .115 * besar * math.sin(math.pi * t ** .80) ** .85 if 0 < t < 1 else 0; pus = ujung + arah * (.36 * besar * t) + Vector((0, 0, .05 * math.sin(math.pi * t) - .05 * t * t))
            for j in range(9): g = j / 4 - 1; V.append(pus + samping * (w * g) + atas * (.030 * abs(g) ** 1.5 * besar))
        for i in range(nn): F += [(i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j) for j in range(8)]
        o = objek('Daun', V, F, daun); so = o.modifiers.new('Tebal', 'SOLIDIFY'); so.thickness = .022; so.offset = 0
        if not MODEL: o.modifiers.new('Halus', 'SUBSURF').render_levels = 2

# ---------- cahaya, kamera, render
def cahaya():
    def lampu(jenis, kuat, warna): d = bpy.data.lights.new('L', jenis); d.energy = kuat; d.color = warna; o = bpy.data.objects.new('L', d); bpy.context.collection.objects.link(o); return d, o
    def matahari(arah, kuat, warna, sudut): d, o = lampu('SUN', kuat, warna); d.angle = math.radians(sudut); o.rotation_euler = Vector(arah).to_track_quat('-Z', 'Y').to_euler()
    def bidang(p, ukuran, kuat, warna): d, o = lampu('AREA', kuat, warna); d.shape = 'DISK'; d.size = ukuran; o.location = p; o.rotation_euler = (-Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    if MALAM: matahari((-.60, .42, -.66), 1.9, (.66, .80, 1), 8); bidang((-3.2, -3.4, 2.4), 3, 70, (.50, .64, 1)); bidang((2.4, 2.6, 2.6), 2, 110, (.66, .82, 1)); langit, kuat = '#6A88C4', .74
    else: matahari((-.78, .34, -.56), 2.7, (1, .88, .72), 12); bidang((-3.4, -3.2, 2.0), 4, 38, (.80, .90, 1)); bidang((2.4, 3.0, 2.6), 2, 120, (1, .84, .66)); langit, kuat = '#CFDFEC', .80
    w = bpy.data.worlds.new('L'); bpy.context.scene.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = lin(langit); bg.inputs[1].default_value = kuat
    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, -.72)); o = bpy.context.object; o.data.materials.append(polos('#4C6B45' if MALAM else '#ABB795', .95)); o.visible_camera = False   # pantulan dari rumput

def siapkan(lebar, tinggi, naik, jauh=6.4, z=.10, lensa=85):
    sc = bpy.context.scene; cd = bpy.data.cameras.new('K'); co = bpy.data.objects.new('K', cd); sc.collection.objects.link(co); sc.camera = co; cd.lens = lensa; cd.sensor_width = 36; a = math.radians(naik); co.location = (0, -jauh * math.cos(a), jauh * math.sin(a) + z); co.rotation_euler = (math.radians(90) - a, 0, 0)
    rd = sc.render; rd.engine = 'CYCLES'; rd.resolution_x, rd.resolution_y = lebar, tinggi; rd.film_transparent = True; rd.image_settings.file_format = 'PNG'; rd.image_settings.color_mode = 'RGBA'; rd.threads_mode = 'FIXED'; rd.threads = 6
    cy = sc.cycles; cy.device = 'CPU'; cy.samples = SAMPEL; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.max_bounces = 6; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; sc.view_settings.view_transform = 'Standard'
def simpan(nama): bpy.context.scene.render.filepath = os.path.join(KELUAR, nama + '.png'); bpy.ops.render.render(write_still=True); print('SELESAI', nama, flush=True)
def baru(): bpy.ops.wm.read_factory_settings(use_empty=True)

def karakter(raut):
    baru(); b = badan(); bpy.context.view_layer.update(); b.data.materials.append(vinil(WARNA[raut], [tuple(tempel(b, x, -.10)[0]) for x in (-.62, .60)], PIPI[raut])); tunas(b, raut)
    lapis = {'mata': lapis_mata(b, raut), 'mulut': lapis_mulut(b, raut), 'senang': [] if raut == 'libur' else lapis_senang(b, raut)}; cahaya(); siapkan(PX, PX, 9)
    awal = {'malam': 'malam-', 'kecil': 'kecil-'}.get(KERJA, ''); hias = [o for o in bpy.data.objects if o.name.startswith(('Daun', 'Tangkai'))]
    def tampil(nama):
        for k, isi in lapis.items():
            for o in isi: o.hide_render = k not in nama
    if KERJA == 'utuh': tampil(['mata', 'mulut']); simpan(f'utuh-{raut}'); tampil(['senang']); return simpan(f'utuh-{raut}-senang') if raut != 'libur' else None
    tampil([]); simpan(f'{awal}{raut}-badan'); b.is_holdout = True   # lapisan raut: badannya tetap memantulkan cahaya, tetapi tidak ikut tergambar
    for o in hias: o.hide_render = True
    for k, isi in lapis.items():
        if not isi: continue
        rd = bpy.context.scene.render; rd.use_border = True; rd.use_crop_to_border = False; rd.border_min_x, rd.border_max_x, rd.border_min_y, rd.border_max_y = AREA[k]; tampil([k]); simpan(f'{awal}{raut}-{k}')

def batu_jalan():
    """Batu pipih di jalan laptop: hijau bercentang, hijau polos, dan oranye. Bingkainya pas di tepi batu, 200 x 56."""
    for nama, warna, centang in (('hijau', 'longgar', True), ('hijau-polos', 'longgar', False), ('oranye', 'padat', False)):
        baru(); nu, nv = 200, 60; V = []
        for a in range(nv):
            e = -math.pi / 2 + math.pi * a / (nv - 1)
            for k in range(nu): q = 6.283 * k / nu; r = 1 + .050 * math.cos(2 * q + .5) + .045 * math.cos(3 * q + 1.2) + .018 * math.cos(5 * q); c = max(0, math.cos(e)) ** .62; V.append((r * c * math.cos(q), .66 * r * c * math.sin(q), .150 * math.copysign(abs(math.sin(e)) ** .85, math.sin(e))))
        o = objek('Jalan', V, [(a * nu + k, a * nu + (k + 1) % nu, (a + 1) * nu + (k + 1) % nu, (a + 1) * nu + k) for a in range(nv - 1) for k in range(nu)], vinil(WARNA[warna], skala=2.6))
        if centang:
            # Di sisi depan, karena bagian atasnya tertutup batu berikutnya. Titiknya mengikuti lengkung batunya.
            bpy.context.view_layer.update(); tinta = polos(TINTA, .10, 1); sudut = [(-.150, -.300), (-.040, -.455), (.165, -.150)]; c = bpy.data.curves.new('Centang', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .034; c.bevel_resolution = 6; s = c.splines.new('POLY')
            jejak = [(x0 + (x1 - x0) * k / 10, y0 + (y1 - y0) * k / 10) for (x0, y0), (x1, y1) in zip(sudut, sudut[1:]) for k in range(10)] + [sudut[-1]]; s.points.add(len(jejak) - 1)
            atas = lambda x, y: o.ray_cast(Vector((x, y, 2)), Vector((0, 0, -1)))[1]
            for p, (x, y) in zip(s.points, jejak): p.co = (*atas(x, y), 1)
            k = bpy.data.objects.new('Centang', c); bpy.context.collection.objects.link(k); c.materials.append(tinta)
            for x, y in sudut: bola(atas(x, y), Vector((0, 0, 1)), (.034,) * 3, tinta)
        cahaya(); bpy.data.objects['Plane'].location.z = -.155; siapkan(PX, round(PX * .42), 20, jauh=9.6, z=0, lensa=140); simpan(f"{'malam-' if MALAM else ''}jalan-{nama}")

def mini():
    """Ikon kecil: batu polos, centang, tanda seru, wajah kecil, cekungan kosong, dan tumpukan ukuran. Semuanya dari badan yang sama, jadi tepinya sama."""
    def mulai(warna, pipi=False):
        baru(); b = badan(); b.scale = (1, 1, 1.13); bpy.context.view_layer.update(); b.data.transform(b.matrix_world); b.scale = (1, 1, 1); bpy.context.view_layer.update()
        if warna: b.data.materials.append(vinil(warna, [tuple(tempel(b, x, -.16)[0]) for x in (-.60, .58)] if pipi else (), '#FFA79C', skala=.55))
        return b
    def selesai(nama): cahaya(); bpy.data.objects['Plane'].location.z = -.82; siapkan(PX, PX, 9, lensa=100, z=.06); simpan(nama)
    tinta = lambda: polos(TINTA, .10, 1); centang = lambda b: garis(b, [(-.37, .04), (-.29, -.045), (-.20, -.14), (-.11, -.24), (.02, -.08), (.15, .08), (.28, .24), (.38, .36)], .088, tinta())
    for nama, w in (('hijau', WARNA['longgar']), ('kuning', WARNA['sedang']), ('oranye', WARNA['padat']), ('biru', WARNA['libur'])): mulai(w); selesai(f'mini-{nama}')
    b = mulai(WARNA['longgar']); centang(b); selesai('mini-beres')
    b = mulai(WARNA['longgar']); centang(b); b.is_holdout = True; selesai('mini-tanda')
    b = mulai(WARNA['padat']); t = tinta(); garis(b, [(-.02, .40), (-.02, .20), (-.02, -.02)], .090, t); bola(*tempel(b, -.02, -.33), (.105, .08, .105), t); selesai('mini-telat')
    b = mulai(KREM, True); t = tinta(); [bola(*tempel(b, x, .10), (.165, .06, .225), t) for x in (-.37, .35)]; garis(b, lengkung(-.01, -.20, .22, -.15), .055, t); selesai('mini-kini')
    # Cekungan kosong: bibirnya putih, dasarnya gelap dan agak tembus, supaya terlihat di kartu putih maupun kaca.
    b = mulai(None); V = np.array([v.co[:] for v in b.data.vertices]); pus = np.array([0, .02]); sudut = np.arctan2(V[:, 2] - pus[1], V[:, 0]); jauh = np.hypot(V[:, 0], V[:, 2] - pus[1]); nu = 160; tepi = np.array([max(jauh[np.abs((sudut - a + np.pi) % (2 * np.pi) - np.pi) < .05]) for a in np.linspace(-np.pi, np.pi, nu, endpoint=False)]); bpy.data.objects.remove(b)
    bibir = [(.885 + .115 * math.cos(a), -.17 * math.sin(a)) for a in np.linspace(-.9, math.pi * .98, 22)]; dasar = [(.765, .02), (.70, .07), (.45, .10), (.2, .11), (.001, .11)]
    def putar(profil): return [(f * tepi[k] * math.cos(a), y, pus[1] + f * tepi[k] * math.sin(a)) for f, y in profil for k, a in enumerate(np.linspace(-np.pi, np.pi, nu, endpoint=False))], [(i * nu + k, (i + 1) * nu + k, (i + 1) * nu + (k + 1) % nu, i * nu + (k + 1) % nu) for i in range(len(profil) - 1) for k in range(nu)]
    # Di kaca: bibir putih, dasar gelap yang agak tembus. Di kartu terang: bibir hijau abu yang jelas, dasar pucat.
    for nama, tepi_, dasar_, pekat in (('kosong', ('#FFFFFF', '#F4F7F2', '#D5DED6'), '#73877D', .62), ('kosong-terang', ('#B4C4BA', '#8DA297', '#6B8177'), '#E9EFEA', 1)):
        baru(); objek('Bibir', *putar(bibir), vinil(tepi_, skala=.55)); d = polos(dasar_, .45); next(n for n in d.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'].default_value = pekat; objek('Dasar', *putar([bibir[-1], *dasar]), d); selesai(f'mini-{nama}')
    for n, susun in enumerate(([(.98, .50, 0, 0)], [(1.0, .46, 0, 0), (.72, .38, .06, .9)], [(1.0, .40, 0, 0), (.76, .34, -.07, .9), (.52, .28, .05, 2.2)]), 1):
        baru(); z = 0; m = vinil(TANAH, skala=.62)
        tinggi_ = sum(t for _, t, _, _ in susun) * .92
        for a, t, x, putar_ in susun: o = badan(); o.data.materials.append(m); o.scale = (a, a * .8, t / 1.42); o.rotation_euler.z = putar_; o.location = (x, 0, z + t / 2 - tinggi_ / 2 - .02); z += t * .90
        cahaya(); bpy.data.objects['Plane'].location.z = -tinggi_ / 2 - .08; siapkan(PX, PX, 14, lensa=100, z=.0); simpan(f'tumpuk-{n}')

def tandai():
    """Tombol centang besar di Hari ini, bundar penuh seukuran bingkainya: alas putih, alas hijau, centang, dan percikannya."""
    lapis = {'putih': None, 'hijau': None, 'centang': [[(-.347, -.049), (-.111, -.271), (.347, .271)]], 'percik': [[(.222, .558), (.239, .681)], [(.417, .486), (.494, .597)], [(.556, .356), (.683, .417)]]}
    for nama, jejak in lapis.items():
        baru(); profil = [(math.sin(a), -.20 * math.cos(a) ** .42) for a in np.linspace(0, math.pi / 2, 60)] + [(1, .02), (.98, .08)]; nu = 160
        V = [(r * math.cos(6.283185 * k / nu), y, r * math.sin(6.283185 * k / nu)) for r, y in profil for k in range(nu)]
        o = objek('Tombol', V, [(i * nu + k, i * nu + (k + 1) % nu, (i + 1) * nu + (k + 1) % nu, (i + 1) * nu + k) for i in range(len(profil) - 1) for k in range(nu)], vinil(('#FFFFFF', '#FBFBF8', '#E4E8E3') if nama != 'hijau' else WARNA['longgar'], skala=.5)); bpy.context.view_layer.update()
        if jejak:
            m = polos(TINTA, .10, 1) if nama == 'centang' else polos('#FFC04A', .25, .8)
            for g in jejak:
                halus = [(x0 + (x1 - x0) * k / 8, z0 + (z1 - z0) * k / 8) for (x0, z0), (x1, z1) in zip(g, g[1:]) for k in range(8)] + [g[-1]]; garis(o, halus, .060 if nama == 'centang' else .040, m)
            o.is_holdout = True
        cahaya(); bpy.data.objects['Plane'].location.z = -1.1; siapkan(PX, PX, 0, z=0); cd = bpy.context.scene.camera.data; cd.type = 'ORTHO'; cd.ortho_scale = 2.03; simpan(f'tandai-{nama}')

def model():
    """Jaring badan dan raut untuk digambar langsung di app: model.bin (titik lalu urutan segitiga) dan model.json (isi tiap bagian)."""
    titik, segitiga, isi = [], [], {'raut': {}}
    def ambil(o, **lain):
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); W = o.matrix_world; N = W.to_3x3().inverted().transposed(); awal = len(titik); mulai = len(segitiga)
        titik.extend((tuple(W @ v.co), tuple((N @ v.normal).normalized())) for v in me.vertices); segitiga.extend(awal + k for t in me.loop_triangles for k in t.vertices)
        b = {'awal': mulai, 'jumlah': len(segitiga) - mulai, **lain}; e.to_mesh_clear(); return b
    def bahan(o):
        p = next(n for n in o.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs; w = [round(c, 4) for c in p['Base Color'].default_value[:3]]
        return {'warna': w, 'jenis': 'pancar' if p['Emission Strength'].default_value > 0 else 'tinta' if p['Roughness'].default_value < .15 and max(w) < .1 else 'polos'}
    for r in SEMUA:
        baru(); b = badan(); bpy.context.view_layer.update(); b.data.materials.append(polos('#FFFFFF')); isi['pipi'] = [[round(c, 4) for c in tempel(b, x, -.10)[0]] for x in (-.62, .60)]
        tunas(b, r); m = lapis_mata(b, r); lapis = {'mata': m, 'mulut': lapis_mulut(b, r), 'senang': [] if r == 'libur' else lapis_senang(b, r) if r == 'longgar' else None, 'tunas': [o for o in bpy.data.objects if o.name.startswith(('Daun', 'Tangkai'))]}; bpy.context.view_layer.update()
        if r == 'longgar': k = badan(True); bpy.context.view_layer.update(); isi['badan'] = ambil(k)
        d = {'warna': [[round(c, 4) for c in lin(h)[:3]] for h in WARNA[r]], 'pipi': [round(c, 4) for c in lin(PIPI[r])[:3]]}
        for n, daftar in lapis.items():
            if daftar is None: d[n] = isi['raut']['longgar'][n]; continue   # raut senangnya sama untuk semua
            d[n] = []
            for i, o in enumerate(daftar):
                lain = bahan(o)
                if n == 'mata': induk = m[i // 3 * 3]; lain |= {'pusat': [round(c, 4) for c in induk.location], 'atas': [round(c, 4) for c in induk.matrix_world.to_3x3() @ Vector((0, 0, 1)) / induk.scale.z]}   # poros kedipan matanya
                d[n].append(ambil(o, **lain))
        isi['raut'][r] = d
    P = np.zeros(len(titik), dtype=[('p', '<i2', 4), ('n', 'i1', 4)]); P['p'][:, :3] = np.round(np.array([t[0] for t in titik]) / 4 * 32767); P['n'][:, :3] = np.round(np.array([t[1] for t in titik]) * 127); assert len(titik) < 65536
    isi['titik'] = len(titik); isi['segitiga'] = len(segitiga); open(os.path.join(KELUAR, 'model.bin'), 'wb').write(P.tobytes() + np.array(segitiga, '<u2').tobytes()); open(os.path.join(KELUAR, 'model.json'), 'w').write(json.dumps(isi, separators=(',', ':'))); print('SELESAI model', len(titik), 'titik', len(segitiga) // 3, 'segitiga', flush=True)

def peta_cahaya():
    """Bola di cahaya yang sama, dilihat lurus. App memakainya untuk mengetahui terang tiap arah permukaan: vinil polos, kilau vinil, dan kilau tinta."""
    for nama in ('dasar', 'kilau', 'tinta'):
        baru(); bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=.80, location=(0, 0, .10)); o = bpy.context.object; bpy.ops.object.shade_smooth(); m = polos('#BCBCBC' if nama == 'dasar' else '#000000', {'dasar': 1, 'kilau': .30, 'tinta': .10}[nama], 0 if nama == 'dasar' else 1); I = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs
        if nama == 'dasar': I['Specular IOR Level'].default_value = 0; I['Subsurface Weight'].default_value = .22; I['Subsurface Radius'].default_value = (1, .6, .4); I['Subsurface Scale'].default_value = .16
        if nama == 'kilau': I['Coat Roughness'].default_value = .07
        o.data.materials.append(m); cahaya(); siapkan(PX, PX, 9); cd = bpy.context.scene.camera.data; cd.type = 'ORTHO'; cd.ortho_scale = 1.60; simpan(f"cahaya-{'malam-' if MALAM else ''}{nama}")

if KERJA == 'model': model()
elif KERJA.startswith('cahaya'): peta_cahaya()
elif KERJA == 'mini': mini(); PX = 252; tandai()
elif KERJA.startswith('jalan'): batu_jalan()
else:
    for r in RAUT: karakter(r)
