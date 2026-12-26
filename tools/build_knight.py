"""騎士・馬具・馬着の形を Blender (bpy) で作り、assets/knight.bin に書き出す。
座標はゲームと同じ x 前 / y 上 / z 右 で考え、Blender へは (x, -z, y) で渡す。
使い方: python tools/build_knight.py"""
import bpy, math, struct, json, random, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
ROOT = __file__.rsplit('/', 2)[0]
random.seed(3); np.random.seed(3)
B = lambda p: (p[0], -p[2], p[1])
G = lambda p: (p[0], p[2], -p[1])
V = np.array

bpy.ops.wm.read_factory_settings(use_empty=True)

class M:
    """頂点・面・UV・色をためる"""
    def __init__(s): s.v, s.f, s.uv, s.c = [], [], [], []
    def add(s, v, f, col=(1, 1, 1), uv=None):
        o = len(s.v); v = [tuple(map(float, p)) for p in v]
        s.v += v; s.f += [tuple(i + o for i in q) for q in f]; s.c += [col] * len(v)
        s.uv += [tuple(u) for u in uv] if uv is not None else [(p[0] * 3, p[1] * 3 + p[2] * 3) for p in v]
        return s

def norm(a): a = V(a, float); return a / (np.linalg.norm(a) or 1)
def frame(axis, front):
    t = norm(axis); f = norm(V(front, float) - t * np.dot(front, t)); return t, f, np.cross(t, f)

def sweep(m, rings, front=(1, 0, 0), n=20, col=(1, 1, 1), thick=.0045, roll=0, closed=True, arc=(0, 2 * math.pi), shape=None):
    """rings: (中心, 前後半径, 左右半径[, 前への張り])。板として厚みをつけ、縁を丸める"""
    P = [V(r[0], float) for r in rings]; L = len(P); vs = []; nr = n if closed else n + 1
    for i, r in enumerate(rings):
        t, f, s = frame(P[min(i + 1, L - 1)] - P[max(i - 1, 0)], front)
        for k in range(nr):
            a = arc[0] + (arc[1] - arc[0]) * k / n; c, q = math.cos(a), math.sin(a)
            bump = 1 + (r[3] * max(0, c) ** 6 if len(r) > 3 else 0)
            if shape: bump *= shape(i / (L - 1), a)
            vs.append(P[i] + f * c * r[1] * bump + s * q * r[2])
    fs = []
    for i in range(L - 1):
        for k in range(n):
            a, b = i * nr + k, i * nr + (k + 1) % nr
            fs.append((a, b, b + nr, a + nr))
    vs = np.array(vs)
    if thick:   # 縁：外側と内側をつなぐ
        ctr = np.repeat(np.array(P), nr, 0); d = vs - ctr; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        o = len(vs); inn = vs - d * thick
        rim = [(k + 1, k, o + k, o + k + 1) if k + 1 < nr else (0, k, o + k, o) for k in range(n)]
        e = (L - 1) * nr
        rim += [(e + k, e + (k + 1) % nr, o + e + (k + 1) % nr, o + e + k) for k in range(n)]
        fs += rim; fs += [(o + a, o + d_, o + c, o + b) for a, b, c, d_ in fs[:(L - 1) * n]]
        allv = np.vstack([vs, inn])
    else: allv = vs
    m.add(allv, fs, col)
    for end in ([0] if roll & 1 else []) + ([L - 1] if roll & 2 else []):
        cord(m, [vs[end * nr + k] for k in range(nr)] + ([vs[end * nr]] if closed else []), .0055, col, 6)
    return vs.reshape(L, nr, 3)

def cord(m, pts, r, col=(1, 1, 1), n=6, r1=None):
    pts = [V(p, float) for p in pts]; vs = []; L = len(pts); r1 = r if r1 is None else r1
    up = V((.13, .97, .2))
    for i, p in enumerate(pts):
        t = norm(pts[min(i + 1, L - 1)] - pts[max(i - 1, 0)]); a = norm(np.cross(t, up)); b = np.cross(t, a); rr = r + (r1 - r) * i / max(1, L - 1)
        vs += [p + (a * math.cos(k * 2 * math.pi / n) + b * math.sin(k * 2 * math.pi / n)) * rr for k in range(n)]
    fs = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(L - 1) for k in range(n)]
    m.add(vs, fs, col)

def ball(m, c, r, col=(1, 1, 1), s=(1, 1, 1), n=10, top=0.0):
    vs, fs = [], []; h = n // 2 + 1
    for i in range(h + 1):
        a = math.pi * i / h
        for k in range(n):
            b = 2 * math.pi * k / n
            vs.append((c[0] + r * s[0] * math.sin(a) * math.cos(b), c[1] + r * s[1] * math.cos(a), c[2] + r * s[2] * math.sin(a) * math.sin(b)))
    for i in range(h):
        for k in range(n): fs.append((i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k))
    m.add(vs, fs, col)
def rivets(m, pts, r=.0055, col=(1, .8, .42)):
    for p in pts: ball(m, p, r, col, n=5)
lerp = lambda a, b, t: V(a, float) * (1 - t) + V(b, float) * t

BRASS = (1, .74, .34); STEEL = (1, 1, 1); LEATHER = (.23, .12, .06); DARK = (.05, .05, .05)

def lames(m, a, b, ra, rb, k, front, n=18, flare=.006, squash=1, roll=0):
    """a から b へ、重なり合う板を k 枚"""
    for i in range(k):
        t0, t1 = i / k, (i + 1.18) / k
        p0, p1 = lerp(a, b, t0), lerp(a, b, min(1.04, t1)); r0, r1 = ra + (rb - ra) * t0, ra + (rb - ra) * t1
        sweep(m, [(p0, r0 * squash, r0), (lerp(p0, p1, .5), (r0 + r1) / 2 * squash + flare * .4, (r0 + r1) / 2 + flare * .4), (p1, r1 * squash + flare, r1 + flare)], front, n, roll=2 if roll else 0)

# ---------- 騎士（y は地面から） ----------
rider, cloth, armR, legs = M(), M(), M(), M()
# 胸甲：胸が張り、腰でくびれ、中央に稜線
flute = lambda t, a: 1 + .012 * max(0, math.cos(a * 9)) * max(0, math.cos(a)) * (1 - abs(2 * t - 1))
torso = [((-.005, 1.76, 0), .135, .168, .03), ((0, 1.80, 0), .128, .158, .05), ((.004, 1.87, 0), .143, .176, .07), ((.012, 1.96, 0), .166, .2, .09), ((.012, 2.05, 0), .172, .212, .07), ((.002, 2.13, 0), .15, .2, .03), ((-.006, 2.18, 0), .118, .165, 0)]
sweep(rider, torso, n=40, roll=3, shape=flute)
# 腰の草摺（重ね板）
for i in range(4):
    y = 1.79 - i * .038; r = .142 + i * .018
    sweep(rider, [((-.005, y, 0), r * .95, r * 1.2), ((-.005, y - .05, 0), r * 1.03 + .008, r * 1.28 + .008)], n=36, roll=2)
rivets(rider, [(.012 + .178 * math.cos(a), 2.045, .216 * math.sin(a)) for a in (.9, 1.2, -.9, -1.2)])
cord(rider, [(-.005 + .15 * math.cos(a), 1.79, .185 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 33)], .011, LEATHER)
rider.add([(.158, 1.80, .02), (.158, 1.775, .02), (.158, 1.775, -.02), (.158, 1.80, -.02)], [(0, 1, 2, 3)], BRASS)
# のど輪と、蛙口の兜（試合専用の形）
sweep(rider, [((-.004, 2.15, 0), .125, .15), ((0, 2.19, 0), .105, .115), ((.005, 2.24, 0), .098, .1)], n=30, roll=1)
helm = [((.012, 2.2, 0), .128, .118, .1), ((.018, 2.26, 0), .133, .12, .22), ((.022, 2.33, 0), .137, .121, .34), ((.02, 2.385, 0), .138, .12, .42), ((.018, 2.405, 0), .137, .119, .44)]
sweep(rider, helm, n=40, roll=3)
skull = [((.0, 2.375, 0), .134, .116, .06), ((-.002, 2.425, 0), .134, .115, .1), ((-.01, 2.475, 0), .122, .102, .08), ((-.02, 2.51, 0), .092, .076, .05), ((-.028, 2.53, 0), .05, .04, 0), ((-.03, 2.535, 0), .004, .004, 0)]
sweep(rider, skull, n=40, roll=1)
sweep(rider, [((-.0, 2.36, 0), .118, .1), ((-.0, 2.43, 0), .118, .1)], n=24, col=(.01, .01, .01), thick=0)  # 目のすき間の奥の暗がり
cord(rider, [(-.0 + .13 * math.cos(a) - .012, 2.41 + .125 * math.sin(a), 0) for a in np.linspace(.35, math.pi - .1, 18)], .006)  # 頭頂の稜
rivets(rider, [(.02 + .14 * math.cos(a) * (1.32 if abs(a) < .3 else 1), 2.235, .124 * math.sin(a)) for a in np.linspace(-2.6, 2.6, 13)])
for i in range(12): ball(rider, (.166 - .0 * i, 2.27 + (i % 4) * .018, .042 + (i // 4) * .013), .0042, DARK, n=5)

def pauldron(m, s):
    c = V((-.004, 2.135, s * .222))
    for i in range(5):   # 肩の重ね板
        a0, a1 = -.55 + i * .36, -.55 + (i + 1.25) * .36
        ring = []
        for a in np.linspace(a0, a1, 4):
            r = .112 + .010 * math.sin((a + .5) * 1.4)
            ring.append((c + V((0, math.cos(a) * r - .03, s * math.sin(a) * r)), a))
        vs = []; nn = 16
        for p, a in ring:
            for k in range(nn + 1):
                b = -1.45 + 2.9 * k / nn; w = .122 + .015 * math.sin(max(0, a + .4))
                drop = (1 - math.cos(b)) * .075
                vs.append(p + V((math.sin(b) * w, -drop * math.cos(a), -s * drop * math.sin(a))))
        fs = [((i_ * (nn + 1) + k), (i_ * (nn + 1) + k + 1), ((i_ + 1) * (nn + 1) + k + 1), ((i_ + 1) * (nn + 1) + k))[::-s] for i_ in range(3) for k in range(nn)]
        o = len(vs); vv = np.array(vs); m.add(vv, fs); cord(m, vv[-(nn + 1):], .0048)
        rivets(m, [vv[(nn + 1) + 1], vv[(nn + 1) + nn - 1]])
for s in (1, -1): pauldron(rider, s)

def arm(m, m2, sh, el, ha, front):
    sh, el, ha = map(V, (sh, el, ha))
    lames(m, lerp(sh, el, .28), lerp(sh, el, .86), .066, .056, 3, front)
    # ひじ当て：とがった碗と、横の羽
    d = norm(norm(sh - el) + norm(ha - el)); ax = norm(ha - sh)
    for r, off in ((.066, 0), (.058, .012)): sweep(m2, [(el - ax * .058, r * .82, r * .82), (el - ax * .02, r * 1.12, r), (el + ax * .02, r * 1.12, r), (el + ax * .058, r * .82, r * .82)], -d, 20, roll=3)
    ball(m2, el - d * .066, .022, s=(1, 1, 1), n=10)
    out = norm(np.cross(ax, d)); out = out if abs(out[2]) < .01 or out[2] * sh[2] > 0 else -out
    sweep(m2, [(el + out * .05, .03, .035), (el + out * .062, .05, .058), (el + out * .066, .052, .062)], ax, 16, roll=2)
    # 前腕と、籠手の筒
    sweep(m2, [(lerp(el, ha, .13), .05, .05), (lerp(el, ha, .4), .054, .052), (lerp(el, ha, .72), .042, .042)], front, 20, roll=3)
    sweep(m2, [(lerp(el, ha, .52), .066, .062), (lerp(el, ha, .72), .05, .048), (lerp(el, ha, .88), .043, .04)], front, 22, roll=1)
    rivets(m2, [lerp(el, ha, .56) + V((0, .06, .0)), lerp(el, ha, .8) + V((0, .047, 0))])
    rivets(m, [lerp(sh, el, .5) + V((.064, 0, 0))])

def gauntlet(m, ha, axis, back, r=.036):
    """握った手。axis＝握る棒の向き、back＝手の甲の向き"""
    ha = V(ha, float); ax = norm(axis); bk = norm(V(back, float) - ax * np.dot(back, ax)); sd = np.cross(ax, bk)
    for j in range(4):       # 4本の指が棒に巻きつく
        c = ha + ax * (.036 - j * .025); pts = []
        for a in np.linspace(-.3, 4.3, 11): pts.append(c + (bk * math.cos(a) + sd * math.sin(a)) * (r + .011))
        cord(m, pts, .0125, (.92, .92, .92), 8, .010)
        for q in (2, 4, 7): ball(m, pts[q] + (pts[q] - c) * .1, .0135, n=8)
    pts = [ha + ax * .055 + (bk * math.cos(a) + sd * math.sin(a)) * (r + .012) for a in np.linspace(.2, -2.2, 8)]; cord(m, pts, .014, (.92, .92, .92), 8, .011)
    for i in range(3):       # 手の甲の重ね板
        vs = []
        for u in np.linspace(-.35 - i * .3, .12 - i * .3, 3):
            for w in np.linspace(-.054, .054, 7): vs.append(ha + ax * w + (bk * math.cos(u) + sd * math.sin(u)) * (r + .027 + i * .004 - (abs(w) / .054) ** 3 * .01))
        fs = [(a * 7 + k, a * 7 + k + 1, a * 7 + k + 8, a * 7 + k + 7) for a in range(2) for k in range(6)]; m.add(vs, fs + [f[::-1] for f in fs])
        cord(m, vs[:7], .0035)

HR, HL = V((.25, 1.97, .2)), V((.36, 1.72, -.13))
yaw = .375; lance = V((math.cos(yaw), 0, -math.sin(yaw)))
arm(rider, armR, (0, 2.12, .245), (-.15, 1.985, .4), (.225, 1.965, .268), (0, 1, 0))
gauntlet(armR, HR, lance, (-.55, .3, .8))
arm(rider, rider, (0, 2.12, -.245), (.03, 1.86, -.31), (.345, 1.72, -.165), (0, 1, 0))
gauntlet(rider, HL, (0, .5, .85), (.2, .8, -.5), .012)
# 上着（紋の色）：胸甲の下から腰に広がる布のひだ
def skirt(m, y0, y1, r0, r1, n=60, folds=11):
    vs, uv, fs = [], [], []; R = 9
    for i in range(R):
        t = i / (R - 1)
        for k in range(n + 1):
            a = 2 * math.pi * k / n; w = math.sin(a * folds + math.sin(a * 3) * 1.2) * .5 + .5
            r = r0 + (r1 - r0) * t ** .8 + w * .045 * t; e = 1 + .35 * abs(math.sin(a)) * t
            vs.append((r * math.cos(a) - .01, y0 + (y1 - y0) * t + .02 * t * w, r * 1.12 * e * math.sin(a))); uv.append((k / n * 6, t))
    for i in range(R - 1):
        for k in range(n): q = i * (n + 1) + k; fs.append((q, q + 1, q + n + 2, q + n + 1))
    m.add(vs, fs, uv=uv)
skirt(cloth, 1.72, 1.52, .16, .235)

# 脚
for s in (1, -1):
    hip, kn, an = V((.03, 1.6, s * .17)), V((.33, 1.33, s * .385)), V((.2, .9, s * .42))
    lames(legs, lerp(hip, kn, .1), lerp(hip, kn, .9), .1, .078, 3, (0, 1, 0), 24)
    ax = norm(an - hip); fw = norm((1, .4, 0))
    sweep(legs, [(kn - ax * .07, .07, .072), (kn - ax * .025, .094, .08), (kn + ax * .02, .096, .08), (kn + ax * .07, .066, .066)], fw, 24, roll=3)
    ball(legs, kn + fw * .083, .026, n=10)
    sweep(legs, [(kn + V((0, -.02, s * .078)), .05, .05), (kn + V((-.01, -.02, s * .098)), .078, .07), (kn + V((-.012, -.02, s * .102)), .08, .072)], fw, 18, roll=2)
    sweep(legs, [(lerp(kn, an, .13), .062, .062), (lerp(kn, an, .3) + V((-.012, 0, 0)), .072, .066), (lerp(kn, an, .6), .055, .052), (lerp(kn, an, .95), .043, .043)], fw, 24, roll=3)
    for i in range(6):   # 足の重ね板
        c = an + V((.0 + i * .038, -.07 - i * .004, 0)); r = .047 - i * .0035
        sweep(legs, [(c, r * .95, r), (c + V((.05, -.005, 0)), r * .9 + .003, r + .003)], (0, 1, 0), 16, roll=2)
    ball(legs, an + V((.215, -.09, 0)), .028, s=(1.3, .7, .9))
    # 拍車・あぶみ・革
    cord(legs, [an + V((-.03, -.05, .04)), an + V((-.1, -.045, 0)), an + V((-.03, -.05, -.04))], .006, BRASS)
    cord(legs, [an + V((.1 + .0, -.125 + .0, 0)) + V((0, .11 + .075 * math.sin(a) if math.sin(a) > 0 else .02, .066 * math.cos(a))) for a in np.linspace(0, 2 * math.pi, 24)], .0075, (.8, .72, .6))
    cord(legs, [an + V((.1, .06, 0)), (.12, 1.35, s * .36), (.05, 1.55, s * .25)], .013, LEATHER, 6)

# 鞍：高い前輪と後輪
saddle, cantle = M(), M()
def bow(m, x, r, h, lean, col):
    vs = []; n = 24; R = 5
    for i in range(R):
        t = i / (R - 1)
        for side in (0, 1):
            for k in range(n + 1):
                a = math.pi * k / n; q = .72 + .28 * t
                vs.append((x + lean * t * math.sin(a) + (side - .5) * .05 * (1 - .4 * t), 1.5 + math.sin(a) * h * q, math.cos(a) * r * q * 1.02))
    N = n + 1; idx = lambda i, s, k: (i * 2 + s) * N + k; fs = []
    for i in range(R - 1):
        for k in range(n): fs += [(idx(i, 0, k), idx(i, 0, k + 1), idx(i + 1, 0, k + 1), idx(i + 1, 0, k)), (idx(i, 1, k), idx(i + 1, 1, k), idx(i + 1, 1, k + 1), idx(i, 1, k + 1))]
    fs += [(idx(R - 1, 0, k), idx(R - 1, 0, k + 1), idx(R - 1, 1, k + 1), idx(R - 1, 1, k)) for k in range(n)]
    m.add(vs, fs, col); e = (R - 1)
    cord(m, [(V(vs[idx(e, 0, k)]) + V(vs[idx(e, 1, k)])) / 2 for k in range(n + 1)], .017, LEATHER, 8)
    rivets(m, [V(vs[idx(e, 0, k)]) + V((-.004, -.028, 0)) for k in range(2, n - 1, 2)], .006)
    rivets(m, [V(vs[idx(e, 1, k)]) + V((.004, -.028, 0)) for k in range(2, n - 1, 2)], .006)
bow(saddle, .27, .25, .235, .05, (.42, .2, .1)); bow(cantle, -.25, .29, .36, -.08, (.42, .2, .1))
vs, fs = [], []
for i in range(13):
    x = -.27 + .54 * i / 12
    for k in range(17):
        a = math.pi * k / 16; dip = .05 * (1 - (x / .27) ** 2)
        vs.append((x, 1.545 + math.sin(a) * (.165 - dip), math.cos(a) * (.23 + .05 * (1 - (x / .27) ** 2))))
for i in range(12):
    for k in range(16): q = i * 17 + k; fs.append((q, q + 17, q + 18, q + 1))
saddle.add(vs, fs, (.36, .17, .085))

# ---------- 馬 ----------
d = open(ROOT + '/assets/horse.bin', 'rb').read(); n, mi = struct.unpack_from('<II', d)
hp = np.frombuffer(d, '<i2', n * 3, 8).reshape(-1, 3) / 1e4; o = 8 + n * 6
hi = np.frombuffer(d, '<u2', mi, o).reshape(-1, 3); o += mi * 2 + n * 3 + n
hsi = np.frombuffer(d, 'u1', n * 4, o).reshape(-1, 4); hsw = np.frombuffer(d, 'u1', n * 4, o + n * 4).reshape(-1, 4)

def obj(name, v, f):
    me = bpy.data.meshes.new(name); me.from_pydata([B(p) for p in v], [], [tuple(map(int, q)) for q in f]); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

# 馬着：背の線を留め、すそを広く取った布を馬の体に落として、本物のひだを作る
crest = [(-.99, 1.33), (-.93, 1.5), (-.8, 1.585), (-.55, 1.625), (-.3, 1.61), (0, 1.60), (.25, 1.625), (.42, 1.69), (.56, 1.79), (.70, 1.915), (.83, 2.03), (.9, 2.075)]
cx = [c[0] for c in crest]
def drape(name, x0, x1, NX, NS, hem, front):
    vs, uv, pins = [], [], []
    for i in range(NX + 1):
        u = i / NX; x = x0 + (x1 - x0) * u; y = np.interp(x, cx, [c[1] for c in crest]) + .026
        lean = max(0, (x - .3)) * 1.0      # 首の所は、布が前下がりに落ちる
        for j in range(-NS, NS + 1):
            t = abs(j) / NS; s = np.sign(j); top = y; bot = hem(u, i); L = top - bot
            w = .36 * min(1, (t * L) / .42) ** .55 * (1 - .52 * min(1, lean * 1.5)) + .13 * t * (1 + .25 * lean)
            fold = math.sin(x * 34 + s * .8 + math.sin(x * 11)) * .05 * t
            vs.append((x + lean * t * .36 - .03 * t * (u < .1), top - L * t, s * w + s * max(0, fold)))
            uv.append((x * 2.2, (t * L * s) * 2.2))
            if abs(j) <= 1: pins.append(len(vs) - 1)
    W = 2 * NS + 1; fs = [(i * W + j, i * W + j + 1, (i + 1) * W + j + 1, (i + 1) * W + j) for i in range(NX) for j in range(2 * NS)]
    ob = obj(name, vs, fs); g = ob.vertex_groups.new(name='pin'); g.add(pins, 1, 'REPLACE')
    c = ob.modifiers.new('c', 'CLOTH'); st = c.settings; st.quality = 7; st.mass = .35; st.vertex_group_mass = 'pin'; st.tension_stiffness = st.compression_stiffness = 25; st.shear_stiffness = 8; st.bending_stiffness = .35; st.air_damping = 1.5
    c.collision_settings.collision_quality = 3; c.collision_settings.distance_min = .012; c.collision_settings.use_self_collision = False
    c.point_cache.frame_end = 70
    return ob, fs, uv
hobj = obj('horse', hp, hi); co = hobj.modifiers.new('k', 'COLLISION'); hobj.collision.thickness_outer = .012
# 走る脚で突き破らないよう、脚の振れる範囲もふくらませて当てる
for x, z, w in ((-.62, .2, .2), (.55, .19, .17)):
    for s in (1, -1):
        m = M(); ball(m, (x, .95, s * z), 1, s=(w, .42, .15), n=16); lo = obj('leg', m.v, m.f); lo.modifiers.new('k', 'COLLISION')
dag = lambda i: .045 * abs(math.sin(i * math.pi / 4))
back, bf, buv = drape('back', -.99, -.24, 44, 26, lambda u, i: .62 + dag(i) + .35 * max(0, .12 - u) / .12, 0)
fore, ff, fuv = drape('fore', .26, .85, 40, 26, lambda u, i: .64 + dag(i) + 1.0 * u ** 1.6, 1)
sc = bpy.context.scene; sc.frame_end = 70
for fr in range(1, 71): sc.frame_set(fr)
dg = bpy.context.evaluated_depsgraph_get()
cap = M(); tree = KDTree(n)
for ob, f, uv in ((back, bf, buv), (fore, ff, fuv)):
    me = ob.evaluated_get(dg).data; cap.add([G(v.co) for v in me.vertices], f, uv=uv)
cv = np.array(cap.v); print('cloth', cv.min(0), cv.max(0), np.isnan(cv).any())

# 面当て・手綱（頭の骨につく）
head = M()
nose, poll = V((1.215, 1.6, 0)), V((1.0, 1.99, 0)); ax = nose - poll; fw = norm((.83, .55, 0))
rings = []
for t, a, b in ((-.02, .05, .058), (.1, .085, .092), (.3, .098, .1), (.5, .088, .085), (.75, .072, .066), (.95, .066, .058)):
    rings.append((poll + ax * t - fw * .005, a, b, .12))
sweep(head, rings, fw, 22, closed=False, arc=(-1.45, 1.45), roll=3)
for s in (1, -1):
    c = V((1.052, 1.878, s * .098)); cord(head, [c + V((.034 * math.cos(a), .03 * math.sin(a), 0)) for a in np.linspace(0, 2 * math.pi, 15)], .006, BRASS); ball(head, c - V((0, 0, s * .012)), .023, (.012, .008, .006), n=12)
    cord(head, [(.95, 2.0, s * .105), (1.06, 1.8, s * .112), (1.19, 1.58, s * .083)], .0095, LEATHER)
    cord(head, [V((1.2, 1.545, s * .083)) + V((.026 * math.cos(a), .026 * math.sin(a), 0)) for a in np.linspace(0, 2 * math.pi, 13)], .005, BRASS)
ball(head, poll + ax * .28 + fw * .108, .03, BRASS, n=12)
cord(head, [poll + ax * .28 + fw * .12, poll + ax * .2 + fw * .24], .011, BRASS, 8, .002)
cord(head, [V((1.17, 1.66, 0)) + fw * (.075 * math.cos(a)) + V((0, 0, .082 * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 20)], .009, LEATHER)

# たてがみ・前髪・尾：細い毛束
hair = {k: M() for k in ('mane1', 'mane2', 'tail')}
def strand(m, p, d0, d1, L, w, side):
    pts, vs = [V(p, float)], []; K = 6; tone = .55 + random.random() * .6
    for i in range(K): pts.append(pts[-1] + norm(lerp(d0, d1, (i / K) ** .6)) * L / K)
    for i, q in enumerate(pts): ww = w * (1 - (i / K) ** 2.2) + .0008; vs += [q - V(side) * ww, q + V(side) * ww]
    m.add(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(K)], (tone,) * 3)
for i in range(230):
    t = random.random(); x = .43 + t * .53; y = 1.655 + t * .415; z = random.uniform(-.012, .022)
    strand(hair['mane1' if t < .55 else 'mane2'], (x, y - .012, z), (-.35 + random.uniform(-.3, .2), .8, .55 + random.random() * .3), (random.uniform(-.35, .1), -1, .22 + random.random() * .16), random.uniform(.16, .3), random.uniform(.006, .013), (.85, .5, 0))
for i in range(40): strand(hair['mane2'], (.97 + random.random() * .03, 2.05, random.uniform(-.03, .03)), (.7, .7, random.uniform(-.4, .4)), (.35, -1, random.uniform(-.2, .2)), random.uniform(.12, .2), .008, (0, 0, 1))
for i in range(210):
    a = random.random() * 6.28; r = random.random() * .035
    strand(hair['tail'], (-.9 + r * math.cos(a), 1.41 - random.random() * .06, r * math.sin(a)), (-.8, .15, random.uniform(-.3, .3)), (random.uniform(-.35, .02), -1, random.uniform(-.17, .17)), random.uniform(.55, .95), random.uniform(.007, .015), (random.uniform(-.5, .5), 0, 1))
# 兜の羽根飾り：羽枝を1本ずつ
plume = M()
for k in range(9):
    a = (k - 4) * .13; bend = random.uniform(.8, 1.15); p = V((-.035, 2.53, .0 + a * .03)); dr = norm((-.25, 1, a)); pts = [p]
    for i in range(12): dr = norm(dr + V((-.13, -.055 * i / 3, a * .04)) * bend); pts.append(pts[-1] + dr * .034)
    tone = .75 + .3 * random.random()
    for i in range(1, 13):
        for q in range(3):
            c = lerp(pts[i - 1], pts[i], q / 3)
            for s in (1, -1):
                L = .045 * math.sin(math.pi * min(1, (i + 1.5) / 14)) + .012; t_ = pts[i] - pts[i - 1]; e = c + V((random.uniform(-.01, .01), -.012, s * L)) + t_ * .8
                plume.add([c, c + t_ * .33, e], [(0, 1, 2)], (tone,) * 3, uv=[(k, 0)] * 3)

# ---------- 陰（周りにふさがれた所ほど暗い）と書き出し ----------
def thin(m, ratio):   # 見た目を保って面を減らす
    ob = obj('d', m.v, m.f); at = ob.data.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array([(*c, 1) for c in m.c], 'f').ravel())
    ob.modifiers.new('t', 'TRIANGULATE'); ob.modifiers.new('s', 'DECIMATE').ratio = ratio; e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    r = M(); r.v = [G(v.co) for v in e.vertices]; r.f = [tuple(p.vertices) for p in e.polygons]; a = np.empty(len(r.v) * 4, 'f'); e.color_attributes['c'].data.foreach_get('color', a); r.c = [tuple(x[:3]) for x in a.reshape(-1, 4)]; r.uv = [(0, 0)] * len(r.v); return r
rider, armR, legs = thin(rider, .5), thin(armR, .7), thin(legs, .5)
parts = {'rider': rider, 'cloth': cloth, 'plume': plume, 'armR': armR, 'legs': legs, 'saddle': saddle, 'cantle': cantle, 'cap': cap, 'head': head, **hair}
allv, allf = list(map(tuple, hp)), [tuple(map(int, f)) for f in hi]
for k, m in parts.items():
    if k in ('mane1', 'mane2', 'tail', 'plume'): continue
    o = len(allv); allv += m.v; allf += [tuple(i + o for i in f) for f in m.f]
bvh = BVHTree.FromPolygons([Vector(p) for p in allv], allf)
bareV, bareF = list(map(tuple, hp)), [tuple(map(int, f)) for f in hi]
for k in ('saddle', 'cantle'): o = len(bareV); bareV += parts[k].v; bareF += [tuple(i + o for i in f) for f in parts[k].f]
bare = BVHTree.FromPolygons([Vector(p) for p in bareV], bareF)   # 鞍は、自分の視点では騎士を描かないので、騎士の陰を入れない
dirs = [];
for i in range(40): z = 1 - 2 * (i + .5) / 40; r = math.sqrt(1 - z * z); dirs.append(Vector((r * math.cos(i * 2.39996), z, r * math.sin(i * 2.39996))))
def ao(v, nr, reach, bvh=bvh):
    out = np.ones(len(v))
    for i, (p, q) in enumerate(zip(v, nr)):
        q = Vector(q); p = Vector(p) + q * .004; t = w = 0
        for dd in dirs:
            c = q.dot(dd)
            if c < .1: continue
            sky = c * (.55 + .45 * dd.y); w += c; h = bvh.ray_cast(p, dd, reach)
            t += sky if h[0] is None else sky * .35 * min(1, h[3] / reach)
        out[i] = t / w if w else 1
    return out
def normals(v, f):
    v = np.array(v, float); nr = np.zeros_like(v)
    for q in f:
        a = v[list(q)]; c = np.cross(a[1] - a[0], a[2] - a[0]) + (np.cross(a[2] - a[0], a[3] - a[0]) if len(q) == 4 else 0); nr[list(q)] += c
    l = np.linalg.norm(nr, axis=1, keepdims=True); return nr / np.where(l < 1e-12, 1, l)
for i, p in enumerate(hp): tree.insert(p, i)
tree.balance()
head_json, blob = {}, b''
def put(a):
    global blob
    blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += a.tobytes(); return o
# 馬の体の陰も入れておく
tri = [tuple(map(int, f)) for f in hi]; hn = normals(hp, tri); head_json['horseAO'] = {'c': put(np.clip(ao(hp, hn, .5) * 255, 0, 255).astype('u1')), 'n': n}
for k, m in parts.items():
    v = np.array(m.v); nr = normals(m.v, m.f)
    if k in ('mane1', 'mane2', 'tail', 'plume'):
        a = np.ones(len(v)) * .9; pass
        if k != 'plume': nr = nr * .25 + V((0, .75, .45)); nr /= np.linalg.norm(nr, axis=1, keepdims=True)
    else: a = ao(m.v, nr, .35, bare if k in ('saddle', 'cantle') else bvh)
    c = np.array(m.c) * a[:, None]; idx = []
    for f in m.f: idx += [f[0], f[1], f[2]] + ([f[0], f[2], f[3]] if len(f) == 4 else [])
    e = {'n': len(v), 'm': len(idx), 'p': put(np.round(v * 1e4).astype('<i2')), 'nr': put(np.round(nr * 127).astype('i1')), 'c': put(np.clip(np.sqrt(c) * 255, 0, 255).astype('u1')), 'i': put(np.array(idx, '<u2'))}
    if k in ('cap', 'cloth'): e['uv'] = put(np.array(m.uv, '<f4'))
    if k == 'cap':   # 布は、近くの馬の体と同じ骨で動かす（脚の骨は使わない）
        si, sw = np.zeros((len(v), 4), 'u1'), np.zeros((len(v), 4), 'u1')
        for i, p in enumerate(v):
            w = {}
            q = Vector((p[0], max(p[1], 1.25) if p[0] < .62 else p[1] + max(0, 1.5 - p[1]) * .35, p[2]))
            for _, j, dist in tree.find_n(q, 10):
                for b, ww in zip(hsi[j], hsw[j]): b = int(b) if b in (1, 2, 3) else 1; w[b] = w.get(b, 0) + float(ww) / (dist + .03)
            it = sorted(w.items(), key=lambda x: -x[1])[:4]; tot = sum(x[1] for x in it)
            for q_, (b, ww) in enumerate(it): si[i, q_] = b; sw[i, q_] = round(ww / tot * 255)
            sw[i, 0] = 255 - sw[i, 1:].sum()
        # 布の上で重みをならす
        E = np.array([(f[a], f[(a + 1) % 4]) for f in m.f for a in range(4)]); full = np.zeros((len(v), 4)); 
        for q_ in range(4): np.add.at(full, (np.arange(len(v)), si[:, q_]), sw[:, q_] / 255.)
        for _ in range(8):
            ac = full.copy(); cn = np.ones(len(v)); np.add.at(ac, E[:, 0], full[E[:, 1]]); np.add.at(cn, E[:, 0], 1); np.add.at(ac, E[:, 1], full[E[:, 0]]); np.add.at(cn, E[:, 1], 1); full = ac / cn[:, None]
        si[:] = (0, 1, 2, 3); sw = np.round(full * 255).astype(int); sw[:, 1] += 255 - sw.sum(1); e['si'] = put(si); e['sw'] = put(sw.astype('u1'))
    head_json[k] = e; print(k, len(v), len(idx) // 3)
j = json.dumps(head_json, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4)
open(ROOT + '/assets/knight.bin', 'wb').write(struct.pack('<I', len(j)) + j + blob); print('bytes', len(blob))
if '--preview' in sys.argv:
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    cols = {'rider': 1, 'armR': 1, 'legs': 1, 'head': 1}
    for k, m in {**parts, 'horse': None}.items():
        ob = obj('p' + k, m.v, m.f) if m else obj('p' + k, hp, hi)
        mt = bpy.data.materials.new(k); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .3 if k in cols else .8; b.inputs['Metallic'].default_value = 1 if k in cols else 0; b.inputs['Base Color'].default_value = (.7, .72, .75, 1) if k in cols else {'cap': (.6, .1, .05, 1), 'horse': (.12, .05, .02, 1), 'cloth': (.6, .1, .05, 1), 'plume': (.8, .7, .6, 1)}.get(k, (.05, .03, .02, 1)); ob.data.materials.append(mt)
        for p in ob.data.polygons: p.use_smooth = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; s = nt.nodes.new('ShaderNodeTexSky'); s.sun_elevation = .7; s.sun_rotation = 2.2; bg = nt.nodes['Background'] if 'Background' in nt.nodes else nt.nodes.new('ShaderNodeBackground'); nt.links.new(s.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .13
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.render.resolution_x = 760; sc.render.resolution_y = 760; cam.data.lens = 50
    for i, (p, t) in enumerate((((3.4, 2.1, -4.2), (0, 1.45, 0)), ((.1, 2.4, 5.2), (0, 1.45, 0)), ((-.75, 2.13, -.06), (3, 1.75, -.3)))):
        if i == 2:
            cam.data.lens = 24
            for k in ('prider', 'plegs', 'pcantle', 'pcloth', 'pplume'): bpy.data.objects[k].hide_render = True
        cam.location = B(p); cam.rotation_euler = (Vector(B(t)) - Vector(B(p))).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = sys.argv[-1] + f'/kn{i}.png'; bpy.ops.render.render(write_still=True)
