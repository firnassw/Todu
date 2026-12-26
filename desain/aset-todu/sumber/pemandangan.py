# Pemandangan Todu: padang pagi dengan batu pijakan menuju gunung.
# Pakai: blender --background --factory-startup --python pemandangan.py -- <hp|laptop> <lebar> <sampel> <keluaran.png> [eevee|cycles] [pagi|malam]
# Langit dibuat terpisah (langit.py) supaya warnanya bisa diatur sebagai alas teks putih.
import bpy, sys, math
import numpy as np

kamera, LEBAR, SAMPEL, KELUAR = sys.argv[sys.argv.index('--') + 1:][:4]
LEBAR, SAMPEL = int(LEBAR), int(SAMPEL); MESIN = (sys.argv[sys.argv.index('--') + 1:] + ['eevee'])[4] if len(sys.argv[sys.argv.index('--') + 1:]) > 4 else 'eevee'
MALAM = 'malam' in sys.argv
KAM = {  # rasio t/l, sudut pandang vertikal, tinggi horizon (0 atas, 1 bawah), jumlah rumpun
    'hp': dict(rasio=932 / 553, fov=50, horizon=.457, rumpun=70000, bunga=5200),
    'laptop': dict(rasio=10 / 16, fov=36, horizon=.44, rumpun=120000, bunga=9000),
}[kamera]
rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- derau dan bentuk tanah
_tab = np.random.default_rng(3).random((256, 256))
def derau(x, y):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); t = lambda a, b: _tab[a & 255, b & 255]
    return (t(xi, yi) * (1 - fx) + t(xi + 1, yi) * fx) * (1 - fy) + (t(xi, yi + 1) * (1 - fx) + t(xi + 1, yi + 1) * fx) * fy
def fbm(x, y, n=4): return sum(derau(x * 2 ** i + 17 * i, y * 2 ** i - 9 * i) / 2 ** i for i in range(n)) / 1.9
def halus(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def jalan(y): return (.25 + .06 * y) * np.sin(.19 * y + 2.6)
def tinggi(x, y):
    d = np.abs(x - jalan(np.clip(y, 0, 60)))
    z = .034 * np.clip(y - 6, 0, 46) + 1.1 * halus(3, 14, x) * (fbm(x / 13 + 4, y / 15) + .1) + .9 * halus(2, 15, -x) * fbm(x / 11, y / 13 + 8)
    z += .22 * (fbm(x / 4, y / 4) - .5) * halus(.6, 2.5, d)
    z += halus(50, 120, y) * (7 * fbm(x / 34 + 2, y / 48, 3) - 2.2) + halus(130, 300, y) * 16 * fbm(x / 80 + 9, y / 70, 3)
    return z

# ---------- bahan, dengan kabut pagi menurut jarak
def warna(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return (*np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4), 1)
KABUT = warna('#33486B' if MALAM else '#D9C4B4')
def bahan(nama, bangun, awal=18, panjang=330, batas=.90):
    m = bpy.data.materials.new(nama); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, S = t.nodes.new, t.links.new
    shader = bangun(t, N, S); cam = N('ShaderNodeCameraData')
    def hitung(op, a, b=None):
        n = N('ShaderNodeMath'); n.operation = op; (S(a, n.inputs[0]) if hasattr(a, 'node') else setattr(n.inputs[0], 'default_value', a))
        if b is not None: (S(b, n.inputs[1]) if hasattr(b, 'node') else setattr(n.inputs[1], 'default_value', b))
        return n.outputs[0]
    f = hitung('MULTIPLY', hitung('MAXIMUM', hitung('SUBTRACT', cam.outputs['View Distance'], awal), 0.0), -1 / panjang)
    f = hitung('MULTIPLY', hitung('SUBTRACT', 1.0, hitung('EXPONENT', f)), batas)
    e = N('ShaderNodeEmission'); e.inputs['Color'].default_value = KABUT; mix = N('ShaderNodeMixShader'); S(f, mix.inputs[0]); S(shader, mix.inputs[1]); S(e.outputs[0], mix.inputs[2])
    out = N('ShaderNodeOutputMaterial'); S(mix.outputs[0], out.inputs['Surface']); return m
def rampa(N, fac, S, titik):
    titik = titik if len(titik) > 1 else [(0, titik[0][1]), (1, titik[0][1])]; r = N('ShaderNodeValToRGB'); el = r.color_ramp.elements
    while len(el) < len(titik): el.new(.5)
    for e, (p, h) in zip(el, titik): e.position = p; e.color = warna(h)
    S(fac, r.inputs[0]); return r.outputs[0]
def acak(N): return N('ShaderNodeObjectInfo').outputs['Random']
def b_rumput(t, N, S):
    a = N('ShaderNodeAttribute'); a.attribute_name = 't'; dasar = rampa(N, a.outputs['Fac'], S, [(0, '#2C4A30'), (.45, '#6E9048'), (1, '#D3D184')]); lain = rampa(N, a.outputs['Fac'], S, [(0, '#26483A'), (.5, '#4C7E55'), (1, '#A4C486')])
    geo = N('ShaderNodeNewGeometry'); ns = N('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = .16; S(geo.outputs['Position'], ns.inputs['Vector'])
    mm = N('ShaderNodeMath'); mm.operation = 'MULTIPLY_ADD'; S(acak(N), mm.inputs[0]); mm.inputs[1].default_value = .45; S(rampa(N, ns.outputs[0], S, [(.38, '#000000'), (.62, '#BBBBBB')]), mm.inputs[2])
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; S(mm.outputs[0], mx.inputs['Factor']); S(dasar, mx.inputs[6]); S(lain, mx.inputs[7])
    nb = N('ShaderNodeTexNoise'); nb.inputs['Scale'].default_value = .055; nb.inputs['Detail'].default_value = 1; S(geo.outputs['Position'], nb.inputs['Vector'])  # petak terang dan teduh
    ml = N('ShaderNodeMix'); ml.data_type = 'RGBA'; ml.blend_type = 'MULTIPLY'; ml.inputs['Factor'].default_value = 1; S(mx.outputs[2], ml.inputs[6]); S(rampa(N, nb.outputs[0], S, [(.43, '#7C9A8E'), (.56, '#FFF6DC')]), ml.inputs[7])
    d, tr, ms = N('ShaderNodeBsdfDiffuse'), N('ShaderNodeBsdfTranslucent'), N('ShaderNodeMixShader'); S(ml.outputs[2], d.inputs[0]); S(ml.outputs[2], tr.inputs[0]); ms.inputs[0].default_value = .42; S(d.outputs[0], ms.inputs[1]); S(tr.outputs[0], ms.inputs[2]); return ms.outputs[0]
def b_polos(hexs, tembus=0.0):
    def f(t, N, S):
        w = rampa(N, acak(N), S, [(i / max(1, len(hexs) - 1), h) for i, h in enumerate(hexs)]); d = N('ShaderNodeBsdfDiffuse'); S(w, d.inputs[0])
        if not tembus: return d.outputs[0]
        tr, ms = N('ShaderNodeBsdfTranslucent'), N('ShaderNodeMixShader'); S(w, tr.inputs[0]); ms.inputs[0].default_value = tembus; S(d.outputs[0], ms.inputs[1]); S(tr.outputs[0], ms.inputs[2]); return ms.outputs[0]
    return f
def b_batu(t, N, S):
    co = N('ShaderNodeTexCoord'); n1, n2 = N('ShaderNodeTexNoise'), N('ShaderNodeTexNoise')
    for n, s, dt in ((n1, 3.2, 6), (n2, 26, 8)): n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = dt; S(co.outputs['Object'], n.inputs['Vector'])
    w = rampa(N, n1.outputs[0], S, [(.3, '#A8978A'), (.52, '#D3BFAE'), (.72, '#E6D6C4')]); p = N('ShaderNodeBsdfPrincipled'); S(w, p.inputs['Base Color']); p.inputs['Roughness'].default_value = .82
    b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = .16; b.inputs['Distance'].default_value = .03; S(n2.outputs[0], b.inputs['Height']); S(b.outputs[0], p.inputs['Normal']); return p.outputs[0]
M = {'rumput': bahan('Rumput', b_rumput), 'tanah': bahan('Tanah', b_polos(['#4C6B45'])), 'batu': bahan('Batu', b_batu), 'tangkai': bahan('Tangkai', b_polos(['#4E6F3B'], .3)),
     'kenikir': bahan('Kenikir', b_polos(['#FFB21F', '#FFC52E', '#FFD75A'], .25)), 'putih': bahan('Putih', b_polos(['#F4F1EA', '#FFFFFF'], .35)), 'kosmos': bahan('Kosmos', b_polos(['#F08FA8', '#F7B5C2'], .35)), 'putik': bahan('Putik', b_polos(['#C9731F']))}

# ---------- bentuk dasar
def jaring(nama, v, f, mat, attr=None, halus_=False):
    me = bpy.data.meshes.new(nama); me.from_pydata([tuple(p) for p in v], [], f); [me.materials.append(M[m]) for m in ([mat] if isinstance(mat, str) else mat)]
    if attr is not None: me.attributes.new('t', 'FLOAT', 'POINT').data.foreach_set('value', np.asarray(attr, 'f'))
    if halus_: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return bpy.data.objects.new(nama, me)
def koleksi(nama, objs):
    c = bpy.data.collections.new(nama)
    for i, o in enumerate(objs): o.name = f'{nama}{i:02d}'; c.objects.link(o)
    return c
def rumpun(i):
    r = np.random.default_rng(100 + i); V, F, T = [], [], []
    for _ in range(24):
        a, jauh = r.uniform(0, 6.283), .13 * np.sqrt(r.random()); px, py = jauh * np.cos(a), jauh * np.sin(a); h, w = r.uniform(.15, .36), r.uniform(.0035, .0062); ar, leng = r.uniform(0, 6.283), r.uniform(.12, .55) * h; dx, dy = np.cos(ar), np.sin(ar); n0 = len(V)
        for k in range(5):
            s = k / 4; lw = w * (1 - s ** 1.6); cx, cy, cz = px + dx * leng * s * s, py + dy * leng * s * s, h * (s - .12 * s * s)
            if k < 4: V += [(cx - dy * lw, cy + dx * lw, cz), (cx + dy * lw, cy - dx * lw, cz)]; T += [s, s]
            else: V.append((cx, cy, cz)); T.append(1)
        F += [(n0 + 2 * k, n0 + 2 * k + 1, n0 + 2 * k + 3, n0 + 2 * k + 2) for k in range(3)] + [(n0 + 6, n0 + 7, n0 + 8)]
    return jaring('r', V, F, 'rumput', T)
def bunga(i, jenis, kelopak, R):
    r = np.random.default_rng(300 + i); h = r.uniform(.24, .4); V, F, mi = [], [], []
    for k in range(4): s = k / 3; V += [(-.0022, 0, h * s), (.0022, 0, h * s), (0, .0022, h * s)]
    for k in range(3): F += [(3 * k + a, 3 * k + (a + 1) % 3, 3 * k + 3 + (a + 1) % 3, 3 * k + 3 + a) for a in range(3)]; mi += [0] * 3
    for p in range(kelopak):
        a = 6.283 * p / kelopak; n0 = len(V)
        for s, lw, zz in ((.15, .16, 0), (.55, .52, .10), (.88, .50, .06), (1.0, .22, .02)):
            for sg in (-1, 1): q = a + sg * lw * 3.1 / kelopak; V.append((R * s * np.cos(q), R * s * np.sin(q), h + R * zz))
        F += [(n0 + 2 * k, n0 + 2 * k + 1, n0 + 2 * k + 3, n0 + 2 * k + 2) for k in range(3)]; mi += [1] * 3
    n0 = len(V); V += [(R * .26 * np.cos(6.283 * k / 8), R * .26 * np.sin(6.283 * k / 8), h + R * .1) for k in range(8)] + [(0, 0, h + R * .26)]; F += [(n0 + k, n0 + (k + 1) % 8, n0 + 8) for k in range(8)]; mi += [2] * 8
    o = jaring('b', V, F, ['tangkai', jenis, 'putik']); o.data.polygons.foreach_set('material_index', mi); return o
def batu(i):
    r = np.random.default_rng(500 + i); nu, nv = 48, 24; V, F = [], []; ph = r.uniform(0, 6.283, 4); am = r.uniform(.02, .07, 4)
    for a in range(nv + 1):
        e = -math.pi / 2 + math.pi * a / nv
        for b in range(nu):
            q = 6.283 * b / nu; rr = 1 + sum(am[k] * np.cos((k + 2) * q + ph[k]) for k in range(4)); ce, se = np.cos(e), np.sin(e); ce, se = np.sign(ce) * abs(ce) ** .55, np.sign(se) * abs(se) ** .8
            V.append((rr * ce * np.cos(q), rr * ce * np.sin(q), se + .05 * np.cos(2 * q + ph[0]) * ce))
    F = [(a * nu + b, a * nu + (b + 1) % nu, (a + 1) * nu + (b + 1) % nu, (a + 1) * nu + b) for a in range(nv) for b in range(nu)]; return jaring('s', V, F, 'batu', halus_=True)
C = {'rumput': koleksi('rumput', [rumpun(i) for i in range(8)]), 'batu': koleksi('batu', [batu(i) for i in range(7)]),
     'bunga': koleksi('bunga', [bunga(0, 'kenikir', 8, .036), bunga(1, 'kenikir', 8, .042), bunga(2, 'putih', 11, .026), bunga(3, 'putih', 11, .022), bunga(4, 'kosmos', 8, .038)])}

# ---------- sebaran lewat geometry nodes
def sebar(nama, P, rot, skala, idx):
    me = bpy.data.meshes.new(nama); me.from_pydata(P.tolist(), [], [])
    for n, t, d in (('rot', 'FLOAT_VECTOR', rot), ('skl', 'FLOAT_VECTOR', skala), ('idx', 'INT', idx)): me.attributes.new(n, t, 'POINT').data.foreach_set('vector' if t == 'FLOAT_VECTOR' else 'value', np.asarray(d, 'f' if t != 'INT' else 'i').ravel())
    o = bpy.data.objects.new(nama, me); sc.collection.objects.link(o); g = bpy.data.node_groups.new('GN' + nama, 'GeometryNodeTree')
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, S = g.nodes.new, g.links.new
    gi, go, ci, ip = N('NodeGroupInput'), N('NodeGroupOutput'), N('GeometryNodeCollectionInfo'), N('GeometryNodeInstanceOnPoints')
    ci.inputs['Collection'].default_value = C[nama]; ci.inputs['Separate Children'].default_value = True; ci.inputs['Reset Children'].default_value = True
    def attr(n, t): a = N('GeometryNodeInputNamedAttribute'); a.data_type = t; a.inputs['Name'].default_value = n; return a.outputs['Attribute']
    S(gi.outputs[0], ip.inputs['Points']); S(ci.outputs[0], ip.inputs['Instance']); ip.inputs['Pick Instance'].default_value = True
    S(attr('idx', 'INT'), ip.inputs['Instance Index']); S(attr('rot', 'FLOAT_VECTOR'), ip.inputs['Rotation']); S(attr('skl', 'FLOAT_VECTOR'), ip.inputs['Scale']); S(ip.outputs[0], go.inputs[0])
    o.modifiers.new('Sebar', 'NODES').node_group = g

# batu pijakan: jarak antarbatu mengikuti ukurannya
BT = []; y = 2.6; k = 0
while y < 54:
    rx, ry = rng.uniform(.44, .62), rng.uniform(.29, .38); x = float(jalan(np.array(y))) + rng.uniform(-.1, .1); BT.append((x, y, rx, ry)); y += (ry * 2 + rng.uniform(.10, .22)) * (1 + y / 160); k += 1
BT = np.array(BT); arah = np.arctan2(jalan(BT[:, 1] + .2) - jalan(BT[:, 1] - .2), .4)
sebar('batu', np.c_[BT[:, 0], BT[:, 1], tinggi(BT[:, 0], BT[:, 1]) + .035], np.c_[rng.uniform(-.03, .03, len(BT)), rng.uniform(-.03, .03, len(BT)), -arah + rng.uniform(-.2, .2, len(BT))], np.c_[BT[:, 2], BT[:, 3], np.full(len(BT), .105)], np.arange(len(BT)) % 7)
def jarak_batu(x, y):
    d = np.full(len(x), 9.0)
    for bx, by, rx, ry in BT: m = np.abs(y - by) < 1.6; d[m] = np.minimum(d[m], (np.sqrt(((x[m] - bx) / rx) ** 2 + ((y[m] - by) / ry) ** 2) - 1) * ry)
    return d
lebar_pandang = math.tan(math.radians(KAM['fov'] / 2)) / KAM['rasio']
def titik(n, y0, y1): y = y0 * (y1 / y0) ** rng.random(n); return rng.uniform(-1, 1, n) * (y * lebar_pandang * 1.12 + .8), y
x, y = titik(KAM['rumpun'], 1.5, 120); d = jarak_batu(x, y); ok = d > .03; x, y, d = x[ok], y[ok], d[ok]; n = len(x)
s = (1 + y / 45) * rng.uniform(.75, 1.25, n) * (.38 + .62 * halus(.04, .7, d)) * (.75 + .55 * fbm(x / 3, y / 3))
sebar('rumput', np.c_[x, y, tinggi(x, y) - .01], np.c_[rng.normal(0, .08, n), rng.normal(0, .08, n), rng.uniform(0, 6.283, n)], np.c_[s * 1.1, s * 1.1, s], rng.integers(0, 8, n))
x, y = titik(KAM['bunga'] * 5, 3.6, 70); gugus = fbm(x / 2.6 + 30, y / 3.4 + 12, 3); ok = (jarak_batu(x, y) > .22) & (gugus + .10 * rng.random(len(x)) > .60); x, y, gugus = x[ok][:KAM['bunga']], y[ok][:KAM['bunga']], gugus[ok][:KAM['bunga']]; n = len(x)
jenis = np.where(fbm(x / 5 + 60, y / 6, 2) > .47, rng.choice([0, 1, 4], n, p=[.45, .35, .20]), rng.choice([2, 3, 4, 0], n, p=[.32, .26, .16, .26])); s = (.72 + y / 34) * rng.uniform(.8, 1.2, n)
sebar('bunga', np.c_[x, y, tinggi(x, y)], np.c_[rng.uniform(.15, .75, n), rng.normal(0, .22, n), rng.normal(0, .6, n)], np.c_[s, s, s], jenis)

# tanah dan gunung
gy = np.r_[np.linspace(-3, 60, 240), np.linspace(60.5, 420, 170)]; gu = np.linspace(-1, 1, 260); GX = gu[None] * (6 + gy[:, None].clip(0) * 1.15); GY = np.repeat(gy[:, None], 260, 1); Z = tinggi(GX.ravel(), GY.ravel()); nr, nc = GX.shape
sc.collection.objects.link(jaring('Tanah', np.c_[GX.ravel(), GY.ravel(), Z], [(a * nc + b, a * nc + b + 1, (a + 1) * nc + b + 1, (a + 1) * nc + b) for a in range(nr - 1) for b in range(nc - 1)], 'tanah', halus_=True))
KABUT = warna('#3A5068' if MALAM else '#B4B99C'); M['tanah_jauh'] = bahan('Tanah jauh', b_polos(['#5F7F4C']), 30, 300, .80); bpy.data.objects['Tanah'].data.materials[0] = M['tanah_jauh']
def b_gunung(t, N, S): d = N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = warna('#5E7F86'); return d.outputs[0]
GX0 = {'hp': 70, 'laptop': 330}[kamera]; KABUT = warna('#46628C' if MALAM else '#9FB2C0'); M['gunung'] = bahan('Gunung', b_gunung, 0, 900, .82)
qx, qy = np.meshgrid(np.linspace(-1, 1, 300), np.linspace(-1, 1, 200)); r = np.hypot(qx * 1.05, qy); a = np.arctan2(qy, qx); alur = np.abs(np.sin(a * 11 + 3 * fbm(qx * 3 + 5, qy * 3)) ) ; h = np.exp(-r * 3.1) * 1.18 - np.exp(-1 * 3.1) * 1.18; h = np.minimum(h, .92 + .03 * np.sin(a * 3)) - .10 * alur * halus(.03, .3, r) * np.exp(-r * 2.2) + .05 * (fbm(qx * 6, qy * 6) - .5) * halus(.05, .3, r)
sc.collection.objects.link(jaring('Gunung', np.c_[(qx * 560 + GX0).ravel(), (qy * 420 + 1500).ravel(), (h * 215 + 4).ravel()], [(i * 300 + j, i * 300 + j + 1, (i + 1) * 300 + j + 1, (i + 1) * 300 + j) for i in range(199) for j in range(299)], 'gunung', halus_=True))

# ---------- cahaya, kamera, render
sun = bpy.data.lights.new('Matahari', 'SUN'); sun.energy = 6.2; sun.angle = math.radians(5); sun.color = (1, .80, .60); so = bpy.data.objects.new('Matahari', sun); sc.collection.objects.link(so)
from mathutils import Vector
so.rotation_euler = Vector((-.86, .12, -.40)).to_track_quat('-Z', 'Y').to_euler()   # dari kanan belakang gunung, rendah
if MALAM: sun.energy = 2.1; sun.angle = math.radians(2.5); sun.color = (.60, .76, 1); so.rotation_euler = Vector((-.52, -.30, -.62)).to_track_quat('-Z', 'Y').to_euler()   # bulan, dari kanan atas di belakang gunung
w = bpy.data.worlds.new('Langit'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = warna('#3E63A0' if MALAM else '#A9C4DA'); bg.inputs[1].default_value = .62 if MALAM else 1.25
cd = bpy.data.cameras.new('Kamera'); co = bpy.data.objects.new('Kamera', cd); sc.collection.objects.link(co); sc.camera = co
cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(KAM['fov']); cd.clip_end = 3000; co.location = (0, 0, float(tinggi(np.array([0.]), np.array([0.]))[0]) + 2.25); co.rotation_euler = (math.radians(90) - math.atan((.5 - KAM['horizon']) * 2 * math.tan(math.radians(KAM['fov'] / 2))), 0, 0)
rd = sc.render; rd.engine = 'CYCLES' if MESIN == 'cycles' else 'BLENDER_EEVEE'; rd.resolution_x = LEBAR; rd.resolution_y = round(LEBAR * KAM['rasio']); rd.film_transparent = True; rd.image_settings.file_format = 'PNG'; rd.image_settings.color_mode = 'RGBA'; rd.image_settings.color_depth = '16'; rd.threads_mode = 'FIXED'; rd.threads = 6; rd.filepath = KELUAR
ev = sc.eevee; ev.taa_render_samples = SAMPEL
for k_, v_ in (('use_shadows', True), ('use_raytracing', True), ('shadow_ray_count', 2), ('shadow_step_count', 6)):
    if hasattr(ev, k_): setattr(ev, k_, v_)
cy = sc.cycles; cy.device = 'CPU'; cy.samples = SAMPEL; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.max_bounces = 5; cy.diffuse_bounces = 3; cy.transmission_bounces = 3; cy.caustics_reflective = cy.caustics_refractive = False
try: cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: print('DENOISE', e)
sc.view_settings.view_transform = 'Standard'
print('SIAP batu', len(BT), 'bunga', n, flush=True); bpy.ops.render.render(write_still=True); print('SELESAI', KELUAR)
