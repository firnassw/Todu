# Delapan ikon Todu, dua untuk tiap gaya. Kamera lurus dari depan: x kanan, z atas, -y mendekat. Bidang terlihat -1..1.
# Pakai: blender --background --factory-startup --python logo3d.py -- <folder> <piksel> <sampel> <nama,nama,...>
import bpy, bmesh, sys, math, os
from mathutils import Vector
KELUAR, PX, SAMPEL, NAMA = sys.argv[sys.argv.index('--') + 1:][:4]; PX, SAMPEL = int(PX), int(SAMPEL)

def lin(h):
    h = h.lstrip('#'); return tuple(((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))) + (1,)

def bersih():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    for d in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights): [d.remove(x) for x in list(d)]

def mat(warna, kasar=.42, lapis=.25, sss=.12, arah='z', pancar=0):
    """warna: satu heks atau daftar (posisi, heks) dari bawah ke atas (arah z) atau sepanjang garis (arah u)"""
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; N, S = t.nodes.new, t.links.new; t.nodes.clear()
    p, o = N('ShaderNodeBsdfPrincipled'), N('ShaderNodeOutputMaterial'); S(p.outputs[0], o.inputs['Surface'])
    p.inputs['Roughness'].default_value = kasar; p.inputs['Coat Weight'].default_value = lapis; p.inputs['Coat Roughness'].default_value = .18; p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Scale'].default_value = .12
    if isinstance(warna, str): p.inputs['Base Color'].default_value = lin(warna); c = None
    else:
        co, sp, r = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeValToRGB'); S(co.outputs['UV' if arah == 'u' else 'Generated'], sp.inputs[0]); S(sp.outputs['X' if arah == 'u' else 'Z' if arah == 'z' else 'Y'], r.inputs[0])
        r.color_ramp.interpolation = 'EASE'; el = r.color_ramp.elements
        for i, (a, h) in enumerate(warna):
            e = el[i] if i < 2 else el.new(a); e.position = a; e.color = lin(h)
        S(r.outputs[0], p.inputs['Base Color']); c = r.outputs[0]
    if pancar:
        p.inputs['Emission Strength'].default_value = pancar
        if c: S(c, p.inputs['Emission Color'])
        else: p.inputs['Emission Color'].default_value = lin(warna)
    return m

def jadikan(nama, me, m, halus=True):
    o = bpy.data.objects.new(nama, me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    if halus and hasattr(me, 'polygons'): me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o

N_ = 2.45
def batu(x, z, rx, rz, m, y=0, ry=None, miring=0, n=N_, condong=.05):
    """batu halus: superelipsoid yang sedikit tidak simetris"""
    ry = ry or min(rx, rz) * .8; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=6, radius=1); s, c = math.sin(miring), math.cos(miring)
    for v in b.verts:
        p = v.co; k = (abs(p.x) ** n + abs(p.y) ** n + abs(p.z) ** n) ** (-1 / n); px, py, pz = p.x * k, p.y * k, p.z * k
        px += condong * pz * (1 - px * px); pz *= 1 - .06 * px * (1 if pz > 0 else -.6); px, py, pz = px * rx, py * ry, pz * rz; v.co = (px * c - pz * s, py, px * s + pz * c)
    me = bpy.data.meshes.new('batu'); b.to_mesh(me); b.free(); o = jadikan('batu', me, m); o.location = (x, y, z); return o

def muka_y(x, z, bx, bz, rx, rz, ry, y=0, n=2.45):
    k = 1 - abs((x - bx) / rx) ** n - abs((z - bz) / rz) ** n; return y - ry * max(k, 0) ** (1 / n)

def tabung(titik, r, m, tutup=True, halus=True, ujung=None):
    """garis lengkung tebal berujung bulat; titik = (x, y, z)"""
    cu = bpy.data.curves.new('garis', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 14; cu.resolution_u = 32; cu.use_fill_caps = True
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(titik) - 1)
    for p, q in zip(s.bezier_points, titik): p.co = q[:3]; p.handle_left_type = p.handle_right_type = 'AUTO' if halus else 'VECTOR'
    o = jadikan('garis', cu, m)
    if tutup:
        for q, me_ in zip((titik[0], titik[-1]), ujung or (m, m)): bpy.ops.mesh.primitive_uv_sphere_add(radius=r * .999, location=q[:3], segments=48, ring_count=24); e = bpy.context.object; e.data.materials.append(me_); bpy.ops.object.shade_smooth()
    return o

def gembung(objs, voksel=.022, ulang=14):
    """satukan beberapa bentuk menjadi satu badan yang menggembung halus"""
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = objs[0]
    for o in objs: o.select_set(True)
    bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.object
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voksel; r.use_smooth_shade = True; s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = ulang; return o

def bidang(y, m, u=1.7):
    me = bpy.data.meshes.new('latar'); me.from_pydata([(-u, y, -u), (u, y, -u), (u, y, u), (-u, y, u)], [], [(0, 1, 2, 3)]); return jadikan('latar', me, m, False)

def latar(*w, y=.95, pancar=.35): return bidang(y, mat([(.2, w[0]), (.8, w[-1])] if len(w) < 3 else [(.2, w[0]), (.8, w[2]), (.5, w[1])], .9, 0, 0, pancar=pancar))

def potong(garis, y, tebal, m, tepi=.008):
    """lembar datar dari garis tertutup; garis kedua dan seterusnya menjadi lubang"""
    cu = bpy.data.curves.new('lembar', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = tebal / 2; cu.bevel_depth = tepi; cu.bevel_resolution = 3
    for g in garis:
        s = cu.splines.new('POLY'); s.points.add(len(g) - 1); s.use_cyclic_u = True
        for p, (a, b) in zip(s.points, g): p.co = (a, b, 0, 1)
    o = jadikan('lembar', cu, m); o.rotation_euler.x = math.pi / 2; o.location.y = y; return o

def garis_batu(cx, cz, rx, rz, n=2.5, putar=0, k=160):
    h = []
    for i in range(k):
        a = 2 * math.pi * i / k; c, s = math.cos(a), math.sin(a); x = math.copysign(abs(c) ** (2 / n), c); z = math.copysign(abs(s) ** (2 / n), s); x += .07 * z * (1 - x * x); z *= 1 - .06 * x
        x, z = x * rx, z * rz; h.append((cx + x * math.cos(putar) - z * math.sin(putar), cz + x * math.sin(putar) + z * math.cos(putar)))
    return h

def lampu(kunci=430, isi=120, atas=130, hangat='#FFF1DC', dingin='#DCE9FF', arah=(-3.2, -5, 4.2)):
    for lok, e, u, w in ((arah, kunci, 2.6, hangat), ((4.5, -4.5, .3), isi, 5, dingin), ((.4, -.6, 4.5), atas, 3.5, hangat)):
        L = bpy.data.lights.new('l', 'AREA'); L.energy = e; L.size = u; L.color = lin(w)[:3]; o = bpy.data.objects.new('l', L); bpy.context.collection.objects.link(o); o.location = lok; o.rotation_euler = (Vector((0, 0, 0)) - Vector(lok)).to_track_quat('-Z', 'Y').to_euler()

TINTA = '#17231F'
def mata(x, z, b, rx=.1, rz=.145):
    y = muka_y(x, z, *b); batu(x, z, rx, rz, mat(TINTA, .16, 1, 0), y=y + .012, ry=.05, n=2.1, condong=0); batu(x - rx * .3, z + rz * .42, rx * .3, rx * .32, mat('#FFFFFF', .3, 0, 0, pancar=.9), y=y - .045, ry=.02, n=2, condong=0)
def senyum(cx, cz, w, d, b, r=.026): tabung([(cx + w * t, muka_y(cx + w * t, cz + d * t * t, *b) - .002, cz + d * t * t) for t in (-1, -.5, 0, .5, 1)], r, mat(TINTA, .3, .5, 0))
def pejam(cx, cz, w, d, b, r=.024): senyum(cx, cz, w, d, b, r)
def pipi(x, z, b, w='#FF9F8F'): batu(x, z, .115, .075, mat(w, .7, 0, .2), y=muka_y(x, z, *b) - .004, ry=.045, n=2, condong=0)
# ---------- 1. karakter
def karakter_dekat():
    b = (.02, -.36, 1.13, 1.1, .8, 0, 2.2); latar('#FFE3B8', '#FFC59B', '#7DB9E8'); batu(b[0], b[1], b[2], b[3], mat([(.1, '#5FB46D'), (1, '#CFF2BE')]), ry=b[4], n=b[6]); mata(-.33, .06, b, .125, .18); mata(.37, .06, b, .125, .18); senyum(.02, -.31, .19, .12, b, .036); pipi(-.62, -.22, b); pipi(.66, -.22, b); lampu()
def karakter_seimbang():
    b = (0, -.36, .74, .47, .5, 0); latar('#12332B', '#1F5445'); batu(*b[:4], mat([(0, '#F3C98B'), (1, '#FFF1D2')]), ry=b[4]); batu(.05, .28, .44, .21, mat([(0, '#EE7F68'), (1, '#FFB9A0')]), ry=.32, miring=.05); batu(-.03, .62, .25, .15, mat([(0, '#7CC98A'), (1, '#D2F3C6')]), ry=.2, miring=-.06)
    pejam(-.25, -.33, .085, .06, b); pejam(.27, -.33, .085, .06, b); senyum(.01, -.53, .1, .055, b); pipi(-.42, -.48, b); pipi(.44, -.48, b); lampu()

# ---------- 2. satu benda, bervolume lembut
def benda_centang():
    b = (0, 0, .8, .74, .34, .16); latar('#FFC56B', '#FFEFC0'); batu(*b[:4], mat([(0, '#2C9A6A'), (1, '#8FE0A8')], .34, .4), y=b[5], ry=b[4]); m = mat([(0, '#EAF3EC'), (1, '#FFFFFF')], .32, .4, .05); gembung([tabung([(-.36, -.2, .03), (-.09, -.22, -.25), (.38, -.2, .29)], .145, m, halus=False)] + [x for x in bpy.context.scene.objects if x.name.startswith('Sphere')], .016, 18); lampu()
def benda_langkah():
    latar('#3F6FCB', '#8FB6EE', pancar=.2)
    for x, z, rx, rz, a, c, y in ((-.3, -.47, .6, .27, '#E8694F', '#FFB79C', -.3), (.02, -.0, .53, .245, '#F2B347', '#FFEDB5', 0), (.31, .43, .45, .215, '#4FB583', '#C6F3C4', .3)): batu(x, z, rx, rz, mat([(0, a), (1, c)], .4, .3), y=y, ry=.42, n=2.25, miring=.05)
    lampu(arah=(-3.4, -4.2, 5))
# ---------- 3. pemandangan mini
def gunung3d(cx, cz, w, t, m, y):
    pr = [(1, 0), (.86, .05), (.66, .2), (.5, .4), (.36, .64), (.25, .85), (.19, .95), (.12, .99), (0, 1)]; k = 96; v = [(cx + w * r * math.cos(2 * math.pi * i / k) * (1 + .035 * math.sin(9 * 2 * math.pi * i / k) * (1 - h)), y + w * .5 * r * math.sin(2 * math.pi * i / k), cz + t * h) for r, h in pr for i in range(k)]
    f = [(a * k + i, a * k + (i + 1) % k, (a + 1) * k + (i + 1) % k, (a + 1) * k + i) for a in range(len(pr) - 1) for i in range(k)]; me = bpy.data.meshes.new('g'); me.from_pydata(v, [], f); o = jadikan('gunung', me, m); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2
def alam_fajar():
    latar('#FFC58A', '#FFD9B0', '#5FAEE6', y=1.6, pancar=.6); batu(.0, .3, .5, .5, mat([(0, '#FF9A55'), (1, '#FFE27A')], .6, 0, 0, pancar=.75), y=1.2, ry=.1, n=2, condong=0); gunung3d(0, -.3, 1.02, .82, mat([(0, '#2F6F7E'), (1, '#9CC9CF')], .7, .05), .75)
    h = (0, -1.12, 1.75, .98, .75, .1); batu(*h[:4], mat([(.3, '#2F7D4B'), (1, '#A8DB7F')], .7, .05), y=h[5], ry=h[4], condong=0)
    for x, z, rx, rz in ((.1, -.24, .085, .035), (-.08, -.36, .13, .05), (.12, -.54, .2, .075), (-.1, -.8, .3, .11)): batu(x, z, rx, rz, mat([(0, '#E8C9A6'), (1, '#FFF6E6')], .5), y=muka_y(x, z, *h) - .01, ry=.05)
    lampu(360, 110, 170, '#FFE6C2')
def alam_jendela():
    latar('#FF9F6E', '#FFE1A8', y=.62, pancar=.65); batu(.0, .2, .2, .2, mat('#FFF6C9', .6, 0, 0, pancar=1.1), y=.55, ry=.02, n=2, condong=0)
    potong([[(-1, -.36), (-.5, -.3), (-.3, -.17), (-.17, -.02), (-.09, .07), (.09, .07), (.17, -.02), (.3, -.17), (.5, -.3), (1, -.36), (1, -1), (-1, -1)]], .47, .04, mat([(0, '#2B7484'), (1, '#4B9CA6')], .8, 0, 0, arah='y')); potong([[(-1, -.3), (-.3, -.24), (.1, -.27), (.5, -.34), (1, -.3), (1, -1), (-1, -1)]], .4, .04, mat('#7CC47F', .8, 0, 0, pancar=.08)); L = 1.5; kotak = [(-L, -L), (L, -L), (L, L), (-L, L)]
    for i, (rx, rz, a, w, dx, dz) in enumerate(((.55, .5, .1, '#FFD98A', .01, -.01), (.67, .62, -.12, '#8FD08A', -.01, .0), (.79, .735, .1, '#3FA077', .01, .01), (.905, .85, -.08, '#17594B', 0, 0))): potong([kotak, garis_batu(dx, dz, rx, rz, putar=a)], .3 - i * .13, .05, mat(w, .75, 0, 0))
    lampu(520, 80, 90, arah=(-3.4, -3.6, 4.6))
# ---------- 4. huruf khas
def huruf_t():
    latar('#FF8E6B', '#FFD79A'); m = mat([(0, '#0F4A3A'), (1, '#3FA077')], .3, .5); r = .2; a = tabung([(-.16, 0, .64), (-.17, 0, .2), (-.16, 0, -.2), (.0, 0, -.52), (.3, 0, -.56), (.5, 0, -.34)], r, m); c = tabung([(-.42, -.02, .16), (-.14, -.03, .21), (.16, -.03, .27), (.47, -.02, .25)], r * .92, m); gembung([a, c] + [x for x in bpy.context.scene.objects if x.name.startswith('Sphere')], .02, 14); lampu()
def huruf_d():
    latar('#0F3A30', '#22624F'); w = ('#FFD25E', '#FF8E6B', '#BFF0C2'); m = mat([(.05, w[0]), (.5, w[1]), (.95, w[2])], .32, .4, arah='u'); tabung([(.4, .28, .7), (.4, .26, .3), (.38, .2, -.12), (.24, .1, -.46), (-.08, 0, -.58), (-.4, -.06, -.42), (-.5, -.1, -.1), (-.34, -.14, .19), (-.02, -.18, .29), (.27, -.2, .11), (.4, -.2, -.22), (.46, -.18, -.6)], .17, m, ujung=(mat(w[0], .32, .4), mat(w[2], .32, .4))); lampu()
# Jendela batu, versi matang. besar = seberapa besar bukaan paling dalam, batu3 = tiga batu pijakan di padang
CINCIN = ('#FFD98A', '#8FD08A', '#3FA077', '#17594B')
def lereng(x): a = abs(x); return .072 - .012 * min(a / .07, 1) ** 3 - (.47 * (1 - math.exp(-(a - .07) * 3.9)) if a > .07 else 0)
def halus_(p, k=5): return [(p[i][0], sum(p[j][1] for j in range(max(0, i - k), min(len(p), i + k + 1))) / (min(len(p), i + k + 1) - max(0, i - k))) for i in range(len(p))]
def jendela(dalam=.55, luar=.905, isi=1.0, batu3=False, lapis=4):
    latar('#FF9F6E', '#FFE1A8', y=.62, pancar=.65); s = isi; batu(0, .2 * s, .2 * s, .2 * s, mat('#FFF6C9', .6, 0, 0, pancar=1.1), y=.55, ry=.02, n=2, condong=0)
    X = [-1.2 + i * .012 for i in range(201)]; g = halus_([(x, lereng(x)) for x in X], 2); p = [(x, -.285 + .028 * math.sin(2.4 * x + 2.1) - .03 * x) for x in X]
    potong([[(x * s, z * s) for x, z in g] + [(1.4, -1.4), (-1.4, -1.4)]], .47, .04, mat([(0, '#2B7484'), (1, '#4B9CA6')], .8, 0, 0, arah='y')); potong([[(x * s, z * s) for x, z in p] + [(1.4, -1.4), (-1.4, -1.4)]], .4, .04, mat('#7CC47F', .8, 0, 0, pancar=.08))
    if batu3:
        for x, z, rx, rz in ((.05, -.33, .055, .02), (-.05, -.4, .085, .031), (.06, -.5, .13, .045)): potong([garis_batu(x * s, z * s, rx * s, rz * s, n=2.3)], .34, .03, mat('#FFF8EA', .7, 0, 0))
    L = 2.6; kotak = [(-L, -L), (L, -L), (L, L), (-L, L)]; warna = CINCIN if lapis == 4 else (CINCIN[0], CINCIN[3]) if lapis == 2 else CINCIN[:1] + CINCIN[2:]
    for i in range(lapis):
        k = i / (lapis - 1); rx = dalam + (luar - dalam) * k; potong([kotak, garis_batu((.01, -.01, .01, 0)[i], (-.01, 0, .01, 0)[i], rx, rx * (.91 + .03 * k), putar=(.1, -.12, .1, -.08)[i])], .3 - i * .13 * (3 / (lapis - 1)) ** .5, .05, mat(warna[i], .8, 0, 0, pancar=.05))
    lampu(540, 85, 85, arah=(-3.5, -3.6, 4.5))
def jendela_lebar(): jendela(.64, .915, 1.2)
def jendela_batu(): jendela(.64, .915, 1.2, True)
def jendela_android(): jendela(.64, .915, 1.2)  # sama persis, kameranya saja yang mundur: 108dp dengan bingkai di dalam batas aman 66dp
LEBAR = dict(jendela_android=3.41)
def jendela_kecil(): jendela(.72, .925, 1.42, False, 2)
ADEGAN = dict(jendela=jendela, jendela_lebar=jendela_lebar, jendela_batu=jendela_batu, jendela_kecil=jendela_kecil, jendela_android=jendela_android, karakter_dekat=karakter_dekat, karakter_seimbang=karakter_seimbang, benda_centang=benda_centang, benda_langkah=benda_langkah, alam_fajar=alam_fajar, alam_jendela=alam_jendela, huruf_t=huruf_t, huruf_d=huruf_d)
sc = bpy.context.scene; os.makedirs(KELUAR, exist_ok=True)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = lin('#E9F0F6'); bg.inputs[1].default_value = .55
rd = sc.render; rd.engine = 'BLENDER_EEVEE'; rd.resolution_x = rd.resolution_y = PX; rd.image_settings.file_format = 'PNG'; rd.threads_mode = 'FIXED'; rd.threads = 6; sc.eevee.taa_render_samples = SAMPEL; sc.view_settings.view_transform = 'Standard'
for k_, v_ in (('use_shadows', True), ('use_raytracing', True), ('shadow_ray_count', 2), ('shadow_step_count', 6)):
    try: setattr(sc.eevee, k_, v_)
    except Exception as e: print('lewati', k_, e)
for n in (ADEGAN if NAMA == 'semua' else NAMA.split(',')):
    bersih(); ADEGAN[n](); k = bpy.data.cameras.new('k'); k.type = 'ORTHO'; k.ortho_scale = LEBAR.get(n, 2); o = bpy.data.objects.new('k', k); bpy.context.collection.objects.link(o); o.location = (0, -10, 0); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o; rd.filepath = os.path.join(KELUAR, n + '.png'); bpy.ops.render.render(write_still=True); print('JADI', n)
