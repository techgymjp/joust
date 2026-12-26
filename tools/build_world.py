"""試合場の背景を Blender (Cycles) で作る。光と影は計算済みの絵にして書き出す。
使い方: python tools/build_world.py <作業フォルダ> [land|people|ground|モジュール名 ...]
座標はゲームと同じ（x 右 / y 上 / z 手前）。太陽の向きは src/world.js の SUN と同じにする。"""
import bpy, math, random, sys, struct, json, os
import numpy as np
from mathutils import Vector
ROOT = __file__.rsplit('/', 2)[0]; OUT = sys.argv[1]; WHAT = sys.argv[2:]
SUN = Vector((.50, .62, .60)).normalized(); SUN_POWER = 4.2; SKY = 1.0
B = lambda p: (p[0], -p[2], p[1]); V = np.array; pi = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Raw' if 'Raw' in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
sc.render.threads_mode = 'FIXED'; sc.render.threads = 4; sc.cycles.max_bounces = 4

mats = {}
def mat(col, rough=.9, noise=0, scale=8, trans=0, vcol=False):
    key = (tuple(col), rough, noise, scale, trans, vcol)
    if key in mats: return mats[key]
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .15
    src = None
    if vcol: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; src = a.outputs[0]
    if noise:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = 1 - noise; r.inputs[4].default_value = 1 + noise * .6
        g = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(g.outputs['Position'], n.inputs['Vector'])
        x = nt.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], x.inputs['Scale'])
        if src: nt.links.new(src, x.inputs[0])
        else: x.inputs[0].default_value = col[:3]
        src = x.outputs[0]
    if src: nt.links.new(src, b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*col, 1)
    if trans:
        t = nt.nodes.new('ShaderNodeBsdfTranslucent'); mix = nt.nodes.new('ShaderNodeMixShader'); mix.inputs[0].default_value = trans; t.inputs[0].default_value = (*col, 1)
        if src: nt.links.new(src, t.inputs[0])
        o = nt.nodes['Material Output']; nt.links.new(b.outputs[0], mix.inputs[1]); nt.links.new(t.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], o.inputs[0])
    mats[key] = m; return m

class M:
    def __init__(s): s.v, s.f, s.c, s.mi, s.ms = [], [], [], [], []
    def add(s, v, f, col=(1, 1, 1), m=None):
        o = len(s.v); s.v += [tuple(map(float, p)) for p in v]; s.f += [tuple(i + o for i in q) for q in f]
        s.c += [tuple(c) for c in col] if isinstance(col, list) else [tuple(col)] * len(v)
    def obj(s, name, smooth=True, **k):
        me = bpy.data.meshes.new(name); me.from_pydata([B(p) for p in s.v], [], s.f); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array([(*c, 1) for c in s.c], 'f').ravel()); me.update()
        me.materials.append(mat((1, 1, 1), vcol=True, **k))
        if smooth: me.shade_smooth()
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob
    def box(s, c, d, col, jitter=0, rot=0):
        x, y, z = [q / 2 for q in d]; vs = []
        for i in range(8): p = V(((-x, x)[i & 1], (-y, y)[i >> 1 & 1], (-z, z)[i >> 2])); p = p + np.random.uniform(-jitter, jitter, 3); vs.append((c[0] + p[0] * math.cos(rot) + p[2] * math.sin(rot), c[1] + p[1], c[2] - p[0] * math.sin(rot) + p[2] * math.cos(rot)))
        s.add(vs, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], col)
    def cord(s, pts, r, col, n=8, r1=None):
        pts = [V(p, float) for p in pts]; L = len(pts); vs = []; r1 = r if r1 is None else r1
        for i, p in enumerate(pts):
            t = pts[min(i + 1, L - 1)] - pts[max(0, i - 1)]; t = t / (np.linalg.norm(t) + 1e-9); a = np.cross(t, (.13, .3, .94)); a /= np.linalg.norm(a) + 1e-9; b = np.cross(t, a); q = r + (r1 - r) * i / max(1, L - 1)
            vs += [p + (a * math.cos(k * 2 * pi / n) + b * math.sin(k * 2 * pi / n)) * q for k in range(n)]
        s.add(vs, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(L - 1) for k in range(n)] + [tuple(range(n))[::-1], tuple(range((L - 1) * n, L * n))], col)
    def lathe(s, c, prof, n, col, shape=None):
        vs, cs = [], []
        for y, r in prof:
            for k in range(n):
                a = 2 * pi * k / n; q = r * (shape(y, a) if shape else 1); vs.append((c[0] + q * math.sin(a), c[1] + y, c[2] + q * math.cos(a))); cs.append(col(y, a) if callable(col) else col)
        s.add(vs, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(prof) - 1) for k in range(n)], cs)
    def ball(s, c, r, col, sc_=(1, 1, 1), n=12):
        s.lathe(c, [(-r * sc_[1] * math.cos(pi * i / 8), max(1e-4, r * sc_[0] * math.sin(pi * i / 8))) for i in range(9)], n, col)

RED, CREAM, GOLD, TEAL, PLUM, OCHRE = (.42, .045, .03), (.62, .54, .4), (.62, .34, .05), (.035, .16, .18), (.16, .06, .17), (.5, .22, .06)
WOOD, WOODD = (.23, .14, .075), (.13, .075, .04)

def lights(sky=1, sun=SUN_POWER, uniform=None):
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = next((n for n in nt.nodes if n.type == 'BACKGROUND'), None)
    if uniform: bg.inputs[0].default_value = (*uniform, 1); bg.inputs[1].default_value = 1
    else:   # 上は青く、地平線は明るい空
        g = nt.nodes.new('ShaderNodeNewGeometry'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB'); tc = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(tc.outputs['Generated'], s.inputs[0]); nt.links.new(s.outputs[2], r.inputs[0]); e = r.color_ramp.elements; e[0].color = (.72, .80, .86, 1); e[1].color = (.24, .42, .78, 1); e[1].position = .7; nt.links.new(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = sky
    if sun:
        l = bpy.data.lights.new('s', 'SUN'); l.energy = sun; l.color = (1, .93, .80); l.angle = .012; o = bpy.data.objects.new('s', l); o.rotation_euler = Vector(B(-SUN)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def camera(kind, **k):
    c = bpy.data.cameras.new('c'); c.type = kind; o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; c.clip_end = 6000; c.clip_start = .01
    for a, b in k.items(): setattr(c, a, b)
    return o
def render(name, w, h, spp, transparent=False):
    r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; sc.cycles.samples = spp; r.film_transparent = transparent; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.filepath = f'{OUT}/{name}.exr'
    bpy.ops.render.render(write_still=True); im = bpy.data.images.load(r.filepath, check_existing=False); a = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(a); np.save(f'{OUT}/{name}.npy', a.reshape(h, w, 4)[::-1].astype('f4'))

# ---------- 木・森・丘・城 ----------
def tree(seed, conifer=False):
    random.seed(seed); np.random.seed(seed); m = M(); H = random.uniform(9, 14); leaves = []
    def branch(p, d, L, r, depth):
        pts = [p]
        for i in range(4): d = d + np.random.uniform(-.22, .22, 3) + V((0, .1, 0)); d /= np.linalg.norm(d); pts.append(pts[-1] + d * L / 4)
        m.cord(pts, r, (.13, .10, .07), 6, r * .55)
        if depth >= 2: leaves.extend(pts[2:])
        if depth < 4:
            for i in range(random.choice((3, 4)) if depth else 7):
                q = pts[random.choice((2, 3, 4)) if depth else random.choice((2, 3, 3, 4, 4))]; a = random.random() * 6.28; e = d * .55 + V((math.cos(a), random.uniform(-.05, .5), math.sin(a))) * .95; branch(q, e / np.linalg.norm(e), L * random.uniform(.55, .74), r * .5, depth + 1)
    branch(V((0, 0, 0.)), V((0, 1, 0.)), H * .48, H * .028, 0); L = np.array(leaves); n = 26000
    idx = np.random.randint(0, len(L), n); P = L[idx] + np.random.normal(0, .3, (n, 3)); s = .13; vs = []; cs = []
    N = np.random.normal(0, 1, (n, 3)); N[:, 1] += .8; N /= np.linalg.norm(N, axis=1, keepdims=True); T = np.cross(N, np.random.normal(0, 1, (n, 3))); T /= np.linalg.norm(T, axis=1, keepdims=True); U = np.cross(N, T)
    q = np.stack([P - T * s, P + U * s * .55, P + T * s, P - U * s * .55], 1).reshape(-1, 3); base = V([(.085, .15, .03), (.11, .16, .035), (.06, .125, .035), (.13, .15, .03)][seed % 4])
    lf = M(); lf.v = [tuple(x) for x in q]; lf.f = [(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3) for i in range(n)]; t = np.random.uniform(.65, 1.35, n); lf.c = [tuple(base * k) for k in np.repeat(t, 4)]
    a, b = m.obj(f't{seed}'), lf.obj(f'l{seed}', trans=.35); me = (a.data, b.data)
    for o in (a, b): sc.collection.objects.unlink(o)   # 形だけ使う（原点に残すとカメラを隠す）
    return me
NEAR = os.environ.get('CASTLE') == 'near'   # 雨の城：城を間近に置いた版（別の作業フォルダへ書き出す）
def land():
    clear(); lights(); g = M(); R = [0, 30, 60, 100, 150, 220, 320, 480, 700, 1000, 1500, 2300, 3400]; n = 160
    def height(x, z):
        r = math.hypot(x, z); a = math.atan2(x, z); f = max(0, (r - 230) / 1500)
        return f * 260 * (.35 + .3 * math.sin(a * 3 + 1) + .22 * math.sin(a * 7 + r * .002) + .12 * math.sin(a * 13 + 2)) - .02 if r > 230 else -.02
    vs, cs = [], []
    for r in R:
        for k in range(n):
            a = 2 * pi * k / n; x, z = r * math.sin(a), r * math.cos(a); vs.append((x, height(x, z), z)); p = .5 + .5 * math.sin(a * 23 + r * .013) * math.sin(r * .01 + a * 9); cs.append((.12 + .10 * p, .17 + .05 * p, .045 + .01 * p) if r > 200 else (.10, .16, .04))
    g.add(vs, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(R) - 1) for k in range(n)], cs); g.obj('g', noise=.35, scale=.02)
    T = [tree(s) for s in range(6)]; random.seed(5)
    def put(x, z, s):
        if NEAR and z < 0 and -.35 < x / -z < .6 and -z < 420: return
        if z < 0 and -.02 < x / -z < .25 and -z < 640: s = s * .55 if -z > 250 else 0   # 城が見えるように空ける
        if not s: return
        t = random.choice(T); rot = random.random() * 6.28
        for me in t: o = bpy.data.objects.new('i', me); o.location = B((x, height(x, z) - .2, z)); o.rotation_euler = (0, 0, rot); o.scale = (s, s, s * random.uniform(.9, 1.2)); sc.collection.objects.link(o)
    for i in range(620):   # 森のふち。走路の正面は少し開けて、奥の丘と城を見せる
        a = random.random() * 2 * pi; gap = min(abs(math.sin(a - .0)), 1); r = random.uniform(95, 150) if gap > .32 else random.uniform(190, 330)
        if math.sin(a * 5 + 1) + .6 * math.sin(a * 11) < -.75: continue
        put(r * math.sin(a), r * math.cos(a), random.uniform(.8, 1.35))
    for i in range(900):
        a = random.random() * 2 * pi; r = random.uniform(300, 1600)
        if math.sin(a * 9 + r * .006) + math.sin(r * .017) > .35: put(r * math.sin(a), r * math.cos(a), random.uniform(1, 1.6))
    # 城
    c = M(); x0, z0 = (26, -215) if NEAR else (46, -430); y0 = height(x0, z0) + 9; hill = M(); hill.lathe((x0, y0, z0 - 8), [(-34, 210), (-20, 150), (-8, 105), (-1, 80), (2, 62), (3, .1)], 48, (.13, .18, .05), lambda y, a: 1 + .08 * math.sin(a * 3 + 1) + .05 * math.sin(a * 7)); hill.obj('hill', noise=.35, scale=.02); st = (.42, .37, .30)
    def tower(x, z, r, h, roof):
        c.lathe((x0 + x, y0, z0 + z), [(0, r * 1.1), (h, r), (h + .1, r * 1.18), (h + 4, r * 1.18)], 20, st)
        for k in range(10): a = k * 2 * pi / 10; c.box((x0 + x + math.sin(a) * r * 1.1, y0 + h + 4.8, z0 + z + math.cos(a) * r * 1.1), (2.2, 2, 2.2), st, rot=a)
        if roof: c.lathe((x0 + x, y0 + h + 4, z0 + z), [(0, r * 1.05), (r * 2.2, .05)], 20, (.10, .13, .17))
        for y in (h * .5, h * .8): c.box((x0 + x, y0 + y, z0 + z + r * 1.03), (1, 3, .6), (.02, .02, .02))
    for t in ((-42, 0, 8, 34, 0), (42, 4, 8, 32, 0), (-18, -30, 9, 52, 1), (22, -36, 7, 44, 1), (0, 8, 7, 28, 0), (12, 8, 7, 28, 0)): tower(*t)
    for a, b in (((-42, 0), (0, 8)), ((12, 8), (42, 4))):
        w = math.hypot(b[0] - a[0], b[1] - a[1]); ro = -math.atan2(b[1] - a[1], b[0] - a[0]); mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; c.box((x0 + mx, y0 + 11, z0 + mz), (w, 24, 5), st, rot=ro)
        for k in range(int(w // 4)): t = (k + .5) / (w // 4); c.box((x0 + a[0] + (b[0] - a[0]) * t, y0 + 24, z0 + a[1] + (b[1] - a[1]) * t), (2, 3, 5), st, rot=ro)
    c.box((x0 + 2, y0 + 20, z0 - 24), (34, 44, 22), st); c.obj('castle', smooth=False, noise=.25, scale=.15)
    # 遠くの空気のかすみは後の合成で距離から付ける
    vl = bpy.context.view_layer; vl.use_pass_z = True
    o = camera('PANO', panorama_type='EQUIRECTANGULAR', latitude_min=math.radians(-4), latitude_max=math.radians(24), longitude_min=-pi, longitude_max=pi)
    o.location = B((.7, 2.1, 0)); o.rotation_euler = (pi / 2, 0, 0)   # 絵の中央＝走路の奥（-z）
    W = int(os.environ.get('PANO_W', 4096)); print('lat', o.data.latitude_min, o.data.latitude_max) if hasattr(o.data, 'latitude_min') else None; render('land', W, round(W * 28 / 360), 48, True)
    # 距離だけの絵
    for m in bpy.data.materials:
        nt = m.node_tree; cd = nt.nodes.new('ShaderNodeCameraData'); e = nt.nodes.new('ShaderNodeEmission'); d = nt.nodes.new('ShaderNodeMath'); d.operation = 'MULTIPLY'; d.inputs[1].default_value = .001; nt.links.new(cd.outputs['View Distance'], d.inputs[0]); nt.links.new(d.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
    sc.cycles.use_denoising = False; render('dist', W, round(W * 28 / 360), 8, True); sc.cycles.use_denoising = True

# ---------- 観客 ----------
SKIN = [(.50, .29, .19), (.58, .36, .25), (.42, .23, .14), (.30, .16, .095)]; HAIR = [(.06, .035, .02), (.16, .08, .035), (.35, .22, .09), (.4, .38, .35)]
DYE = [(.33, .05, .035), (.10, .16, .27), (.36, .24, .07), (.12, .19, .09), (.40, .34, .25), (.24, .13, .075), (.20, .08, .16), (.42, .19, .08), (.16, .15, .14)]
def person(i):
    random.seed(i * 31 + 4); np.random.seed(i); m = M(); lady = i % 2 == 1; h = random.uniform(.94, 1.03); skin, hair = random.choice(SKIN), random.choice(HAIR); a_, b_ = random.sample(DYE, 2); ph = random.random() * 6
    fold = lambda k, amt, y0, y1: (lambda y, a: 1 + amt * max(0, min(1, (y1 - y) / (y1 - y0))) * math.sin(a * k + ph + 1.3 * math.sin(a * 2 + ph)))
    if lady:
        m.lathe((0, 0, 0), [(0, .33), (.03, .335), (.3, .28), (.6, .22), (.85, .175), (1.0, .14), (1.06, .132), (1.15, .142), (1.28, .155), (1.38, .145), (1.44, .10), (1.48, .062)], 44, a_, fold(11, .13, 0, 1.0))
        m.lathe((0, 0, 0), [(1.0, .150), (1.04, .150)], 32, b_); m.lathe((0, 0, 0), [(.01, .345), (.07, .335)], 44, b_, fold(11, .13, 0, 1.0))
    else:
        for s in (-1, 1): m.cord([(s * .09, 0.05, 0), (s * .095, .45, .01), (s * .08, .85, 0)], .055, b_, 14, .085); m.ball((s * .10, .045, .06), .06, (.08, .045, .025), (1, .8, 1)); m.cord([(s * .1, .05, -.02), (s * .1, .05, .13)], .045, (.08, .045, .025), 10, .03)
        m.lathe((0, 0, 0), [(.56, .235), (.6, .235), (.8, .2), (.97, .165), (1.02, .165), (1.12, .18), (1.3, .19), (1.4, .165), (1.45, .11), (1.49, .065)], 44, a_, fold(9, .10, .55, .98))
        m.lathe((0, 0, 0), [(.96, .176), (1.0, .178)], 32, (.09, .045, .02))
    # 腕
    mode = i % 4
    for s in (-1, 1):
        sh = V((s * .185, 1.385, 0)); up = mode == 0 or (mode == 2 and s > 0)
        el, ha = (V((s * .34, 1.42, .1)), V((s * .30, 1.72, .14))) if up else (V((s * .25, 1.12, .05)), V((s * .06, 1.13, .21))) if mode != 3 else (V((s * .24, 1.1, .02)), V((s * .23, .84, .09)))
        m.cord([sh - (s * .03, -.01, 0), sh, (sh + el) / 2, el], .074, a_, 14, .058); m.ball(el, .058, a_); m.cord([el, (el + ha) / 2, el + (ha - el) * .86], .056, a_, 14, .044); m.ball(ha, .042, skin, (.85, 1.25, .8)); d = (ha - el) / np.linalg.norm(ha - el)
        for q in range(4): m.cord([ha + V((s * (-.02 + q * .014), 0, .0)), ha + V((s * (-.026 + q * .018), 0, 0)) + d * .075], .0095, skin, 6)
    m.cord([(0, 1.44, 0), (0, 1.56, .012)], .052, skin, 14)
    # 頭と顔
    hy = 1.655; hd = M(); hd.lathe((0, hy, .012), [(-.128, .012), (-.12, .038), (-.09, .062), (-.045, .078), (0, .083), (.05, .083), (.09, .068), (.115, .04), (.125, .002)], 28, skin, lambda y, a: 1 + .16 * math.cos(a) ** 2 + (.02 if y < -.04 else 0) * math.cos(a)); m.add(hd.v, hd.f, hd.c)
    m.cord([(0, hy + .02, .104), (0, hy - .02, .122), (0, hy - .03, .108)], .012, skin, 8, .016)
    for s in (-1, 1): m.ball((s * .033, hy + .016, .089), .0125, (.03, .02, .015), (1.2, .7, .5), 8); m.cord([(s * .015, hy + .036, .1), (s * .05, hy + .038, .087)], .0055, hair, 5); m.ball((s * .088, hy - .005, .005), .02, skin, (.5, 1.2, .9), 8)
    m.cord([(-.024, hy - .062, .096), (0, hy - .064, .101), (.024, hy - .062, .096)], .0065, (.30, .10, .08), 6)
    k = i % 6
    if k in (0, 3):   # 頭巾
        m.lathe((0, hy - .235, -.005), [(0, .19), (.05, .165), (.1, .115), (.14, .1)], 30, b_, fold(8, .06, 0, .1))
        vs = [];
        for u in np.linspace(.42, 2 * pi - .42, 22):
            for t in np.linspace(0, 1, 9): y = -.13 + .285 * t; r = .108 * math.sqrt(max(0, 1 - max(0, (y - .02) / .137) ** 2)); vs.append((math.sin(u) * r, hy + y, math.cos(u) * r * 1.16 - .005))
        m.add(vs, [(a * 9 + b, a * 9 + b + 1, a * 9 + b + 10, a * 9 + b + 9) for a in range(21) for b in range(8)], b_)
    elif k in (1, 5):  # 白い布をかぶった女性
        vs = [];
        for u in np.linspace(.5, 2 * pi - .5, 26):
            for t in np.linspace(0, 1, 12): y = .14 - .42 * t; w = .1 + .055 * t * t + .008 * math.sin(u * 9 + t * 4) * t; r = w * math.sqrt(max(0, min(1, (.142 - y) / .07))); vs.append((math.sin(u) * r, hy + y, math.cos(u) * r * 1.15 - .008))
        m.add(vs, [(a * 12 + b, a * 12 + b + 1, a * 12 + b + 13, a * 12 + b + 12) for a in range(25) for b in range(11)], (.62, .57, .48))
    else:   # 髪と帽子
        vs = []
        for u in np.linspace(.75, 2 * pi - .75, 20):
            for t in np.linspace(0, 1, 8): y = .135 - (.23 if lady or k == 4 else .19) * t; r = .098 * math.sqrt(max(0, min(1, (.137 - y) / .08))); vs.append((math.sin(u) * r, hy + y, math.cos(u) * r * 1.15 - .004))
        m.add(vs, [(a * 8 + b, a * 8 + b + 1, a * 8 + b + 9, a * 8 + b + 8) for a in range(19) for b in range(7)], hair)
        if k == 2: m.lathe((0, hy + .06, 0), [(0, .155), (.012, .16), (.02, .1), (.08, .092), (.1, .05), (.105, .001)], 26, (.42, .30, .12) if i % 4 else b_)
        else: m.lathe((0, hy + .055, .0), [(0, .104), (.03, .118), (.07, .11), (.09, .06), (.092, .001)], 26, b_, lambda y, a: 1 + .08 * math.sin(a))
    ob = m.obj(f'p{i}', noise=.22, scale=60); ob.scale = (1, 1, h); return ob
def people():
    N = 12; clear(); lights(); objs = []; cw = .84
    for j, rot in enumerate((0, .95, -.95)):
        for i in range(N):
            o = person(i); o.location = (i * cw, 0, -j * 2.1); o.rotation_euler = (0, 0, rot)   # Blender: +z 上、顔は -y
    f = M(); 
    o = camera('ORTHO', ortho_scale=N * cw); o.location = ((N - 1) * cw / 2, -20, .98 - 2.1); o.rotation_euler = (pi / 2, 0, 0)
    render('people', 1536, round(1536 * 6.3 / (N * cw)), 96, True)

# ---------- 地面の絵（つなぎ目なし） ----------
def ground():
    clear(); lights(uniform=(1, 1, 1), sun=1.2); random.seed(1); np.random.seed(1); S = 3.0
    vs, fs, cs = [], [], []; n = 60000
    P = np.random.uniform(0, S, (n, 2)); H = np.random.uniform(.05, .13, n) * (1 + .4 * np.sin(P[:, 0] * 2 * pi / S * 2) * np.sin(P[:, 1] * 2 * pi / S * 2)); A = np.random.uniform(0, 6.28, n); Ln = np.random.uniform(.03, .1, n)
    pal = V([(.10, .17, .035), (.13, .19, .04), (.075, .135, .03), (.20, .21, .07), (.27, .24, .10)])
    k = np.random.choice(5, n, p=[.36, .28, .22, .1, .04]); C = pal[k] * np.random.uniform(.8, 1.2, (n, 1)); x = M()
    for i in range(n):
        d = V((math.cos(A[i]), math.sin(A[i]))); e = V((-d[1], d[0])) * .0042; b, q = P[i], P[i] + d * Ln[i]; mid = P[i] + d * Ln[i] * .4
        for ox in ((0, S) if b[0] < .15 else (0, -S) if b[0] > S - .15 else (0,)):
            for oz in ((0, S) if b[1] < .15 else (0, -S) if b[1] > S - .15 else (0,)):
                o = len(vs); vs += [(b[0] - e[0] + ox, 0, b[1] - e[1] + oz), (b[0] + e[0] + ox, 0, b[1] + e[1] + oz), (mid[0] + e[0] * .8 + ox, H[i] * .7, mid[1] + e[1] * .8 + oz), (mid[0] - e[0] * .8 + ox, H[i] * .7, mid[1] - e[1] * .8 + oz), (q[0] + ox, H[i], q[1] + oz)]
                fs += [(o, o + 1, o + 2, o + 3), (o + 3, o + 2, o + 4)]; cs += [tuple(C[i] * .55)] * 2 + [tuple(C[i])] * 2 + [tuple(C[i] * 1.25)]
    x.add(vs, fs, cs); x.obj('grass', trans=.25); b = M(); b.add([(-1, 0, -1), (S + 1, 0, -1), (S + 1, 0, S + 1), (-1, 0, S + 1)], [(0, 3, 2, 1)], (.06, .05, .025)); b.obj('soil')
    o = camera('ORTHO', ortho_scale=S); o.location = B((S / 2, 3, S / 2)); render('grass', 1024, 1024, 64)
    # 走路：踏み荒らされた土とひづめの跡
    clear(); lights(uniform=(.75, .75, .75), sun=0); l = bpy.data.lights.new('s', 'SUN'); l.energy = 1.5; l.angle = .05; q = bpy.data.objects.new('s', l); q.rotation_euler = Vector(B(-SUN)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
    N = 760; g = np.arange(N) / N * S; X, Z = np.meshgrid(g, g); H = np.zeros((N, N)); rng = np.random.default_rng(2)
    f = np.fft.fftfreq(N, 1 / N); F = np.hypot(*np.meshgrid(f, f)); F[0, 0] = 1
    noise = lambda p, lo, hi: (lambda a: a / a.std())(np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * F ** -p * (F > lo) * (F < hi))))
    H += noise(1.6, 1, 60) * .012 + noise(1.0, 40, 300) * .0035; clod = noise(1.2, 14, 70); H += np.clip(clod - 1.2, 0, 2) * .012
    for i in range(110):
        cx, cz = rng.uniform(0, S, 2); a = rng.normal(0, .3) + (pi if i % 2 else 0); r = .062; dx = (X - cx + S / 2) % S - S / 2; dz = (Z - cz + S / 2) % S - S / 2; u, w = dx * math.cos(a) + dz * math.sin(a), -dx * math.sin(a) + dz * math.cos(a); d = np.hypot(u, w * .88); d = np.where((w > .02) & (w < r) & (abs(u) < .022), r, d)
        H += np.where(d < r, -.028 * np.clip((r - d) / .018, 0, 1), .014 * np.exp(-((d - r) / .016) ** 2) * (d < r + .06))
    t = np.clip((H - H.mean()) / .04, -1, 1)[..., None]; tone = noise(1.8, 1, 30)[..., None] * .06; col = V((.36, .25, .155)) * (1 + .22 * t + tone); m = M(); W = N + 1; ii = np.arange(W) % N
    HH, CC = H[np.ix_(ii, ii)], col[np.ix_(ii, ii)]; xx = np.arange(W) / N * S; m.v = [(xx[c], HH[r, c], xx[r]) for r in range(W) for c in range(W)]; m.c = [tuple(q) for q in np.clip(CC, 0, 1).reshape(-1, 3)]; m.f = [(r * W + c, (r + 1) * W + c, (r + 1) * W + c + 1, r * W + c + 1) for r in range(N) for c in range(N)]
    m.obj('dirt', noise=.25, scale=90); o = camera('ORTHO', ortho_scale=S); o.location = B((S / 2, 3, S / 2)); render('dirt', 1024, 1024, 48)

# ---------- 天幕・観客席・柵など（1つずつ光を焼き込む） ----------
def tent(c1, c2, R, h, square=False):
    m = M(); n = 96; wf = lambda y, a: 1 + .035 * math.sin(a * 16 + .6 * math.sin(a * 5)) * (1 - .55 * y / h) + .012 * math.sin(a * 37)
    stripe = lambda y, a: c1 if int(a / (2 * pi) * 16) % 2 else c2
    m.lathe((0, 0, 0), [(h * i / 8, R * (1.06 - .06 * i / 8)) for i in range(9)], n, stripe, wf)
    roof = [(h - .02 + (R * 1.25) * t ** 1.0, R * 1.1 * (1 - t) ** (1.18) + .02) for t in np.linspace(0, 1, 16)]
    m.lathe((0, 0, 0), roof, n, lambda y, a: c2 if int(a / (2 * pi) * 16) % 2 else c1, lambda y, a: 1 + .022 * math.sin(a * 16 + 1) * (1 - (y - h) / (R * 1.25)))
    # 波形のたれ
    vs, cs = [], []; N = 192
    for j in range(4):
        for k in range(N): a = 2 * pi * k / N; dr = .34 * (.62 + .38 * abs(math.sin(a * 16))) * j / 3; r = R * 1.105 + .02 * j / 3 * math.sin(a * 41); vs.append((r * math.sin(a), h - dr, r * math.cos(a))); cs.append(GOLD if j == 3 else (c1 if int(a / (2 * pi) * 32) % 2 else c2))
    m.add(vs, [(j * N + k, (j + 1) * N + k, (j + 1) * N + (k + 1) % N, j * N + (k + 1) % N) for j in range(3) for k in range(N)], cs)
    t = h + R * 1.25; m.cord([(0, t - .1, 0), (0, t + .9, 0)], .035, WOOD); m.ball((0, t + .1, 0), .1, GOLD); vs = [(.02 + 1.0 * u, t + .85 - .32 * v + .05 * math.sin(u * 6) - .1 * u, .10 * math.sin(u * 5)) for u in np.linspace(0, 1, 9) for v in np.linspace(u * .45, 1 - u * .45, 3)]; m.add(vs, [(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3) for i in range(8) for k in range(2)], c1)
    # 入口のすき間
    m.box((0, h * .4, R * 1.05), (.5, h * .78, .1), (.03, .022, .015))
    for k in range(14): a = 2 * pi * (k + .5) / 14; m.cord([(R * 1.1 * math.sin(a), h, R * 1.1 * math.cos(a)), (R * 1.95 * math.sin(a), 0, R * 1.95 * math.cos(a))], .012, (.45, .38, .25), 4); m.cord([(R * 1.98 * math.sin(a), 0, R * 1.98 * math.cos(a)), (R * 1.93 * math.sin(a), .25, R * 1.93 * math.cos(a))], .025, WOODD, 5)
    return m, R * 2.1
def stand(side):   # 8m 分の観客席。side=+1 は右側（走路は -x の向き）
    m = M(); random.seed(8); np.random.seed(8); s = side; L = 8
    for r in range(3):
        for k in range(3): m.box((s * (.18 + r * 1.1 + k * .34), .48 + r * .5, 0), (.32, .05, L), tuple(V(WOOD) * random.uniform(.8, 1.25)), .004)
        for k in range(16): m.box((s * (r * 1.1 + .02), .24 + r * .5, -L / 2 + (k + .5) * L / 16), (.04, .46 if r == 0 else .5, L / 16 - .015), tuple(V(WOOD) * random.uniform(.6, 1.2)), .004)
    for z in (-3.9, 0, 3.9):
        for x, y in ((.1, 3.7), (3.35, 4.3)): m.box((s * x, y / 2, z), (.14, y, .14), WOODD, .008)
    m.box((s * .1, 3.7, 0), (.13, .16, L), WOODD); m.box((s * 3.35, 4.3, 0), (.13, .16, L), WOODD)
    # しま模様の日よけ布（少したるむ）
    nx, nz = 14, 64; vs, cs = [], []
    for i in range(nx + 1):
        for k in range(nz + 1): u, w = i / nx, k / nz; vs.append((s * (-.35 + 3.9 * u), 3.76 + .62 * u - .17 * math.sin(pi * u) * (1 + .3 * math.sin(w * 2 * pi * 2)), -L / 2 + L * w)); cs.append(RED if int(w * 8 - .001) % 2 else CREAM)
    m.add(vs, [(i * (nz + 1) + k, i * (nz + 1) + k + 1, (i + 1) * (nz + 1) + k + 1, (i + 1) * (nz + 1) + k) for i in range(nx) for k in range(nz)], cs)
    vs, cs = [], []; nz = 128
    for j in range(4):
        for k in range(nz + 1): w = k / nz; vs.append((s * (-.35 - .02 * j * math.sin(w * 60)), 3.76 - j / 3 * .42 * (.6 + .4 * abs(math.sin(w * pi * 16))), -L / 2 + L * w)); cs.append(GOLD if j == 3 else (RED if int(w * 8 - .001) % 2 else CREAM))
    m.add(vs, [(j * (nz + 1) + k, j * (nz + 1) + k + 1, (j + 1) * (nz + 1) + k + 1, (j + 1) * (nz + 1) + k) for j in range(3) for k in range(nz)], cs)
    # 手すりに掛けた布
    m.box((s * -.12, 1.25, 0), (.09, .09, L), WOODD, .004)
    for q, c in enumerate((TEAL, OCHRE)):
        z0 = -2 + q * 4; vs = [(s * (-.18 - .025 * math.sin(w * 26) * v), 1.3 - .95 * v * (1 if v < .9 else .93 + .07 * abs(math.cos(w * 13))), z0 - 1.25 + 2.5 * w) for v in np.linspace(0, 1, 8) for w in np.linspace(0, 1, 30)]; m.add(vs, [(i * 30 + k, i * 30 + k + 1, (i + 1) * 30 + k + 1, (i + 1) * 30 + k) for i in range(7) for k in range(29)], [GOLD if (i // 30) in (0, 7) else (CREAM if 9 < i % 30 < 20 else c) for i in range(240)])
    return m, 5
def barrier():   # 4m 分の仕切り。色を塗った板
    m = M(); random.seed(2); np.random.seed(2)
    for k in range(20):
        z = -2 + (k + .5) * .2; c = V(RED if k < 10 else CREAM)
        for s in (-1, 1): m.box((s * .03, .56 + random.uniform(-.01, .01), z), (.035, 1.06, .192), tuple(c * random.uniform(.72, 1.15)), .003)
    m.box((0, 1.13, 0), (.17, .085, 4.0), tuple(V(WOOD) * 1.1), .003); m.box((0, .88, 0), (.115, .09, 4.0), GOLD, .002); m.box((0, .2, 0), (.115, .1, 4.0), WOOD, .002); m.box((0, .59, -1.93), (.19, 1.18, .14), WOODD, .008)
    return m, 1.4
def fence():
    m = M(); random.seed(5); np.random.seed(5)
    for y in (.5, .95): m.cord([(0 + random.uniform(-.02, .02), y + random.uniform(-.025, .025), z) for z in np.linspace(-1.75, 1.75, 8)], .048, tuple(V(WOOD) * 1.2), 9, .04)
    m.cord([(0, 0, -1.5), (.015, .6, -1.5), (0, 1.18, -1.49)], .075, WOOD, 10, .065); return m, 1.2
def banner(c1, c2):
    m = M(); m.cord([(0, 0, 0), (0, 6.2, 0)], .055, (.4, .33, .22), 10, .035); m.ball((0, 6.27, 0), .09, GOLD); m.cord([(0, 5.95, -.05), (0, 5.95, .95)], .025, WOODD)
    nv, nu = 26, 14; vs = [(.10 * math.sin(v * 7 + u * 2) * v + .03 * math.sin(u * 9) * (.3 + v), 5.93 - 2.7 * v * (1 - .16 * (1 - abs(2 * u - 1)) * (v > .96)), .02 + .9 * u + .05 * math.sin(v * 5)) for v in np.linspace(0, 1, nv) for u in np.linspace(0, 1, nu)]
    m.add(vs, [(i * nu + k, i * nu + k + 1, (i + 1) * nu + k + 1, (i + 1) * nu + k) for i in range(nv - 1) for k in range(nu - 1)], [c2 if abs((i % nu) / (nu - 1) - .5) < .2 or i // nu in (0, nv - 1) else c1 for i in range(nv * nu)]); return m, 1.3
MODS = {'tentA': (lambda: tent(RED, CREAM, 2.3, 2.5), 1024), 'tentB': (lambda: tent(TEAL, CREAM, 1.9, 2.3), 1024), 'tentC': (lambda: tent(OCHRE, CREAM, 2.7, 2.7), 1024),
        'standL': (lambda: stand(-1), 1024), 'standR': (lambda: stand(1), 1024), 'barrier': (barrier, 1024), 'fence': (fence, 512), 'bannerA': (lambda: banner(PLUM, CREAM), 512), 'bannerB': (lambda: banner(TEAL, CREAM), 512)}
def bake(name):
    clear(); lights(); fn, size = MODS[name]; m, reach = fn(); ob = m.obj(name, noise=.3, scale=7 if 'tent' in name or 'banner' in name else 13, trans=.18 if 'tent' in name or 'banner' in name or 'stand' in name else 0, smooth=not name in ('barrier', 'standL', 'standR'))
    if 'stand' in name or name == 'barrier': ob.data.set_sharp_from_angle(angle=.6) if hasattr(ob.data, 'set_sharp_from_angle') else None
    copies = []
    if name in ('barrier', 'fence') or 'stand' in name:   # 隣も置いて、つなぎ目の影を自然に
        for s in (-1, 1): c = bpy.data.objects.new('n', ob.data); c.location = B((0, 0, s * {'barrier': 4, 'fence': 3}.get(name, 8))); sc.collection.objects.link(c)
    g = M(); G_ = 24; q = reach; g.add([(x, 0, z) for z in np.linspace(-q, q, 2) for x in np.linspace(-q, q, 2)] if name not in ('barrier', 'fence') and 'stand' not in name else [(x, 0, z) for z in (-{'barrier': 2, 'fence': 1.5}.get(name, 4), {'barrier': 2, 'fence': 1.5}.get(name, 4)) for x in (-q, q)], [(0, 2, 3, 1)], (.5, .5, .5)); go = g.obj('ground', smooth=False)
    sc.cycles.samples = 40; sc.render.bake.margin = 6
    def do(o, sz, smart):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        if smart: bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.003)
        bpy.ops.object.mode_set(mode='OBJECT')
        if not smart:
            uv = o.data.uv_layers.new(name='u')
            for p in o.data.polygons:
                for li in p.loop_indices: v = o.data.loops[li].vertex_index; uv.data[li].uv = (v % 2, v // 2)
        im = bpy.data.images.new('b', sz, sz, float_buffer=True, alpha=False)
        for mt in o.data.materials: t = mt.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; mt.node_tree.nodes.active = t
        # 同じ材質を共有する物があるので、焼く物だけの材質にする
        bpy.ops.object.bake(type='COMBINED'); a = np.empty(sz * sz * 4, 'f'); im.pixels.foreach_get(a)
        for mt in o.data.materials: nt = mt.node_tree; nt.nodes.remove(nt.nodes.active)
        return a.reshape(sz, sz, 4)[::-1]
    ob.data.materials[0] = ob.data.materials[0].copy(); go.data.materials[0] = go.data.materials[0].copy()
    np.save(f'{OUT}/{name}.npy', do(ob, size, True).astype('f4')); np.save(f'{OUT}/{name}_g.npy', do(go, 128, False).astype('f4'))
    # 光を焼き終えてから面を減らす（絵の割り当ては保たれる）
    goal = 1900 if 'tent' in name else 2600 if 'stand' in name else {'fence': 220, 'barrier': 640}.get(name, 700); now = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    ob.modifiers.new('t', 'TRIANGULATE'); dm = ob.modifiers.new('d', 'DECIMATE'); dm.ratio = min(1, goal / now); ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me = ob.data; me.calc_loop_triangles(); uvl = me.uv_layers.active.data; seen, P, U, I = {}, [], [], []
    for t in me.loop_triangles:
        for li in t.loops:
            v = me.loops[li].vertex_index; u = tuple(round(x * 4095) for x in uvl[li].uv); k = (v, u)
            if k not in seen: seen[k] = len(P); co = me.vertices[v].co; P.append((co[0], co[2], -co[1])); U.append(u)
            I.append(seen[k])
    json.dump({'p': np.round(np.array(P) * 1000).astype(int).ravel().tolist(), 'u': np.array(U).ravel().tolist(), 'i': I, 'q': [reach, {'barrier': 2, 'fence': 1.5}.get(name, 4 if 'stand' in name else reach)]}, open(f'{OUT}/{name}.json', 'w')); print(name, len(P), len(I) // 3)
for w in WHAT or ['land', 'people', 'ground', *MODS]: {'land': land, 'people': people, 'ground': ground}.get(w, lambda: bake(w))(); print('done', w)
