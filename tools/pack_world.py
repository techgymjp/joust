"""build_world.py の結果を、ゲームが読む絵と world.bin にまとめる。
使い方: python tools/pack_world.py <作業フォルダ>
雨の城には <作業フォルダ>r/land.npy を使う（CASTLE=near で build_world.py land を実行したもの）"""
import sys, json, struct, os
import numpy as np, numba as nb
from PIL import Image
W = sys.argv[1]; A = __file__.rsplit('/', 2)[0] + '/assets/'
SCALE = .5   # 絵には明るさの半分を入れる（ゲーム側で2倍に戻す）
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, 1) ** (1 / 2.4) - .055)
to8 = lambda x: (np.clip(srgb(np.clip(x, 0, 1)), 0, 1) * 255 + .5).astype('u1')
def save(a, name, q=82): Image.fromarray(a).save(A + name, quality=q, method=6); print(name, os.path.getsize(A + name) // 1024, 'KB')
ld = lambda n: np.load(f'{W}/{n}.npy')

# ---- 空：雲を光の通り道で計算 ----
def noise3(n, p, seed):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n, 1 / n); k = np.sqrt(f[:, None, None] ** 2 + f[None, :, None] ** 2 + f[None, None, :] ** 2); k[0, 0, 0] = 1
    a = np.real(np.fft.ifftn(np.fft.fftn(r.normal(size=(n,) * 3)) * k ** -p * (k > .5) * (k < n * .42))); return (a / a.std()).astype('f4')
@nb.njit(fastmath=True)
def samp(T, x, y, z):
    n = T.shape[0]; ix, iy, iz = np.floor(x), np.floor(y), np.floor(z); fx, fy, fz = x - ix, y - iy, z - iz; i, j, k = int(ix) % n, int(iy) % n, int(iz) % n; a, b, c = (i + 1) % n, (j + 1) % n, (k + 1) % n
    p = (T[i, j, k] * (1 - fx) + T[a, j, k] * fx) * (1 - fy) + (T[i, b, k] * (1 - fx) + T[a, b, k] * fx) * fy
    q = (T[i, j, c] * (1 - fx) + T[a, j, c] * fx) * (1 - fy) + (T[i, b, c] * (1 - fx) + T[a, b, c] * fx) * fy
    return p * (1 - fz) + q * fz
B0, B1 = 1100., 2300.
@nb.njit(fastmath=True)
def dens(T, D, x, y, z):
    h = (y - B0) / (B1 - B0)
    if h < 0 or h > 1: return 0.
    base = samp(T, x / 95. + 21., y / 80., z / 95. + 47.) + .35 * samp(T, x / 420. + 40, 5., z / 420.) * 1.6
    e = min(1., h / .12) * (1 - h) ** .55
    d = base * .62 - .47 + e * .55 - (1 - e) * .5
    if d <= 0: return 0.
    return max(0., d - (.22 + .16 * samp(D, x / 26., y / 26., z / 26.))) * 1.0
@nb.njit(parallel=True, fastmath=True)
def clouds(T, D, w, h, e0, e1, sx, sy, sz):
    out = np.zeros((h, w, 4), np.float32)
    for r in nb.prange(h):
        el = np.radians(e1 + (e0 - e1) * (r + .5) / h)
        if el < .02: continue
        for c in range(w):
            az = ((c + .5) / w - .5) * 2 * np.pi; dx, dy, dz = np.cos(el) * np.sin(az), np.sin(el), -np.cos(el) * np.cos(az); t0 = B0 / dy; t1 = min(B1 / dy, t0 + 7000.); n = 56; st = (t1 - t0) / n; tr = 1.; L = 0.; Amb = 0.
            t = t0 + st * ((c * 7 + r * 13) % 16) / 16.
            cosv = dx * sx + dy * sy + dz * sz; ph = .55 + .5 * max(0., cosv) ** 6
            for i in range(n):
                x, y, z = dx * t, dy * t, dz * t; d = dens(T, D, x, y, z)
                if d > 0:
                    s = 0.
                    for q in (40., 110., 240., 450.): s += dens(T, D, x + sx * q, y + sy * q, z + sz * q) * q * .75
                    li = np.exp(-s * .016) * .8 + np.exp(-s * .004) * .28; a = 1 - np.exp(-d * st * .016); L += tr * a * li * ph; Amb += tr * a * (.45 + .55 * (y - B0) / (B1 - B0)); tr *= 1 - a
                    if tr < .02: break
                t += st
            fade = min(1., max(0., (el - .05) / .13)); out[r, c, 0] = L; out[r, c, 1] = Amb; out[r, c, 2] = (1 - tr) * fade
    return out
def pano():
    w, E0, E1 = 4096, -4., 90.; h = round(w * 94 / 360 / 1.0); h = 1024
    s = np.array([.50, .62, .60]); s /= np.linalg.norm(s)
    c = clouds(noise3(96, 2.0, 4), noise3(64, 1.5, 9), w // 2, h // 2, E0, E1, *s); c = np.stack([np.asarray(Image.fromarray(c[..., i]).resize((w, h), Image.BICUBIC)) for i in range(3)], -1)
    el = np.radians(E1 + (E0 - E1) * (np.arange(h) + .5) / h)[:, None]; az = ((np.arange(w) + .5) / w - .5)[None] * 2 * np.pi; y = np.sin(el)
    cs = np.cos(el) * np.sin(az) * s[0] + y * s[1] - np.cos(el) * np.cos(az) * s[2]
    hz, zn = np.array([.98, 1.04, 1.08]), np.array([.15, .37, .84]); k = np.exp(-np.clip(y, 0, 1) * 3.6)[..., None]; sky = zn * (1 - k) + hz * k; g = np.clip(cs, 0, 1)[..., None]; sky = sky + np.array([1, .85, .6]) * (g ** 12 * .22 + g ** 300 * 1.2)
    a = np.clip(c[..., 2:3], 0, 1); cl = c[..., 0:1] * np.array([2.5, 2.38, 2.2]) + c[..., 1:2] * np.array([.62, .72, .86]); im = sky * (1 - a) + cl * (a > 0) * np.minimum(1, a / np.maximum(1e-4, c[..., 2:3]))
    haze = np.array([.74, .87, 1.0])
    # 森と丘を重ね、遠いほど空気の色を混ぜる
    ld_, ds = ld('land'), ld('dist')[..., 0] * 1000; al = ld_[..., 3:4]; rgb = ld_[..., :3] / np.maximum(al, 1e-3); ds = ds / np.maximum(ld('dist')[..., 3], 1e-3); f = (1 - np.exp(-np.maximum(0, ds - 60) / 1500))[..., None]; rgb = rgb * (1 - f) + haze * f * .8
    n = round(h * 28 / 94); L = lambda q: np.stack([np.asarray(Image.fromarray(q[..., i].astype('f4')).resize((w, n), Image.LANCZOS)) for i in range(q.shape[-1])], -1); P = L(np.concatenate([rgb * al, al], -1)); al = np.clip(P[..., 3:], 0, 1); im[h - n:] = im[h - n:] * (1 - al) + P[..., :3]
    save(to8(im * SCALE), 'sky.webp', 84)
    # 金属への映り込み用（全方位）
    ew, eh = 512, 256; full = np.zeros((eh, w, 3)); up = np.asarray(Image.fromarray(to8(im * SCALE)).resize((w, round(eh * 94 / 180)), Image.BOX)); e = np.zeros((eh, w, 3), 'u1'); e[:up.shape[0]] = up; e[up.shape[0]:] = to8(np.array([.20, .20, .085]) * SCALE); e = np.asarray(Image.fromarray(e).resize((ew, eh), Image.BOX)); e = np.roll(e, -ew // 4, 1); save(e, 'env.webp', 88)
def noise2(w, h, p, seed, sx=1, sy=1):   # 左右がつながるむら
    r = np.random.default_rng(seed); fx, fy = np.fft.fftfreq(w, 1 / w) * sx, np.fft.fftfreq(h, 1 / h) * sy; k = np.hypot(fx[None], fy[:, None]); k[0, 0] = 1; q = k ** -p; q[0, 0] = 0
    a = np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(h, w))) * q)); return a / a.std()
def finish(im, name, ground):
    w, h = im.shape[1], im.shape[0]; save(to8(im * SCALE), f'sky_{name}.webp', 84); ew, eh = 512, 256; e = np.zeros((eh, w, 3), 'u1'); up = np.asarray(Image.fromarray(to8(im * SCALE)).resize((w, round(eh * 94 / 180)), Image.BOX)); e[:len(up)] = up; e[len(up):] = to8(np.array(ground) * SCALE)
    save(np.roll(np.asarray(Image.fromarray(e).resize((ew, eh), Image.BOX)), -ew // 4, 1), f'env_{name}.webp', 88)
def layer(im, folder, tone, haze, reach, keep=None):   # 森や城を、空気の色に溶かして重ねる
    w, h = im.shape[1], im.shape[0]; a = np.load(f'{folder}/land.npy'); d = np.load(f'{folder}/dist.npy'); al = a[..., 3:4]; rgb = a[..., :3] / np.maximum(al, 1e-3); ds = d[..., 0] * 1000 / np.maximum(d[..., 3], 1e-3); f = (1 - np.exp(-np.maximum(0, ds - 40) / reach))[..., None]
    g = rgb.mean(-1, keepdims=True); rgb = (rgb * .45 + g * .55) * np.array(tone); rgb = rgb * (1 - f) + np.array(haze) * f
    if keep is not None: al = al * keep(np.linspace(-180, 180, al.shape[1]))[None, :, None]
    n = round(h * 28 / 94); q = np.concatenate([rgb * al, al], -1); P = np.stack([np.asarray(Image.fromarray(q[..., i].astype('f4')).resize((w, n), Image.LANCZOS)) for i in range(4)], -1); al = np.clip(P[..., 3:], 0, 1); im[h - n:] = im[h - n:] * (1 - al) + P[..., :3]
def rain():   # 雨の城
    w, h = 4096, 1024; el = np.radians(90 - 94 * (np.arange(h) + .5) / h)[:, None]; y = np.sin(el); az = ((np.arange(w) + .5) / w - .5)[None] * 2 * np.pi
    N = noise2(2048, 2048, 1.55, 3); M = noise2(2048, 2048, 1.2, 8); r = 1 / np.maximum(y + .12, .06); u, v = np.sin(az) * np.cos(el) * r, np.cos(az) * np.cos(el) * r   # 低い雲を平らな天井として見上げる
    S = lambda T, k: T[(v * k).astype(int) % 2048, (u * k).astype(int) % 2048]; c = S(N, 170) * .75 + S(M, 420) * .22; c = np.asarray(Image.fromarray(c.astype('f4')).resize((w, h))); k = np.clip(np.sin(el) * 4, 0, 1)
    v_ = .47 + .15 * c * k + .10 * (1 - k); im = v_[..., None] * np.array([.86, .97, 1.08]); layer(im, sys.argv[1] + 'r', (.52, .56, .58), (.50, .565, .62), 620); finish(im, 'rain', [.07, .08, .05])
def sea():   # 夕暮れの海辺。太陽は走路の奥、少し左
    w, h = 4096, 1024; el = np.radians(90 - 94 * (np.arange(h) + .5) / h)[:, None]; az = ((np.arange(w) + .5) / w - .5)[None] * 2 * np.pi; y = np.sin(el); a0, e0 = np.radians(-13), np.radians(7.5)
    cs = np.cos(el) * np.cos(e0) * np.cos(az - a0) + y * np.sin(e0); g = np.clip(cs, 0, 1)[..., None]; k = np.exp(-np.clip(y, 0, 1) * 4.2)[..., None]; near = (.5 + .5 * np.cos(az - a0))[..., None] ** 1.5
    sky = np.array([.20, .30, .58]) * (1 - k) + (np.array([.86, .60, .56]) * (1 - near) + np.array([1.35, .74, .36]) * near) * k; sky = sky + np.array([1, .55, .22]) * (g ** 10 * .30 + g ** 90 * .5) + np.array([1, .86, .6]) * np.clip((g - .99975) / .00008, 0, 1) * 1.4
    s = np.array([np.sin(a0) * np.cos(e0), np.sin(e0) + .1, -np.cos(a0) * np.cos(e0)]); s /= np.linalg.norm(s); c = clouds(noise3(96, 2.0, 21), noise3(64, 1.5, 5), w // 2, h // 2, -4, 90, *s); c = np.stack([np.asarray(Image.fromarray(c[..., i]).resize((w, h), Image.BICUBIC)) for i in range(3)], -1)
    al = np.clip(c[..., 2:3], 0, 1); cl = c[..., 0:1] * np.array([2.6, 1.45, .8]) + c[..., 1:2] * np.array([.50, .38, .46]); im = sky * (1 - al) + cl
    cir = np.clip(noise2(w, h, 1.7, 12, 1, .16) - .35, 0, 1.4)[..., None] * np.clip(y * 5, 0, 1)[..., None] * np.clip((.8 - y) * 3, 0, 1)[..., None]; im = im + cir * .16 * (np.array([1.5, .75, .5]) * near + np.array([.7, .5, .6]) * (1 - near))
    # 海：水平線の下。空の色を映し、太陽の下に光の道
    H = int(h * 90 / 94); n = h - H; t = np.arange(n)[:, None] / n; rip = noise2(w, n, .5, 4, .25, 3); refl = im[H - 1 - np.minimum(H - 1, (np.arange(n) * 3 + 3))]; path = np.exp(-((az - a0) / (.035 + .10 * t)) ** 2) * np.clip(.55 + .6 * rip, 0, 2)
    im[H:] = refl * (.62 - .22 * t[..., None]) * (1 + .13 * rip[..., None]) * np.array([.72, .86, 1.0]) + path[..., None] * np.array([1.5, .95, .5])
    side = lambda d: np.clip((np.abs(d) - 62) / 10, 0, 1); layer(im, sys.argv[1], (.62, .44, .38), (.86, .60, .54), 1300, side)
    # 沖の岬
    for c0, wd, hh, col in ((24, 13, 1.9, (.52, .40, .46)), (44, 16, 2.8, (.42, .32, .37))):
        d = np.degrees(az[0]) - c0; pr = hh * np.clip(1 - (d / wd) ** 2, 0, 1) ** .7 * (1 + .10 * noise2(w, 2, 1.3, int(c0))[0]); m = (np.degrees(el) < pr[None]) & (np.degrees(el) > -.03); im[m] = np.array(col)
    finish(im, 'sea', [.16, .13, .07])
def people():
    a = ld('people'); al = a[..., 3]; rgb = a[..., :3] / np.maximum(al, 1e-3)[..., None]
    from PIL import ImageFilter   # 切り抜きのふちが黒くならないよう、色を外へ広げる
    c = to8(rgb * SCALE * 1.0); base = Image.fromarray(np.dstack([c, (al > .5).astype('u1') * 255])); fill = base.copy()
    for r in (2, 4, 8): b = Image.fromarray(np.asarray(base).copy()).convert('RGBa').filter(ImageFilter.GaussianBlur(r)).convert('RGBA'); x, y = np.asarray(fill).copy(), np.asarray(b); q = (x[..., 3] < 10) & (y[..., 3] > 2); x[q] = np.concatenate([y[q][:, :3], np.full((q.sum(), 1), 255, 'u1')], 1); fill = Image.fromarray(x)
    r = np.asarray(fill)[..., :3]; Image.fromarray(np.dstack([r, (np.clip(al, 0, 1) * 255).astype('u1')])).save(A + 'people.webp', quality=84, method=6, exact=True); print('people', os.path.getsize(A + 'people.webp') // 1024)
def ground():
    for n, k in (('grass', .72), ('dirt', .74)): x = ld(n)[..., :3] * k; print(n, x.mean((0, 1))); save(to8(x * 2), n + '.webp', 80)
def mods():
    info, blob = {}, b''
    def put(a):
        nonlocal blob; blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += a.tobytes(); return o
    for n in ('tentA', 'tentB', 'tentC', 'standL', 'standR', 'barrier', 'fence', 'bannerA', 'bannerB'):
        j = json.load(open(f'{W}/{n}.json')); t = ld(n)[..., :3]; save(to8(t * SCALE), n + '.webp', 80); g = ld(n + '_g')[..., 1]; hi = np.percentile(g, 98); d = np.clip(1 - g / hi, 0, 1); print(n, 'shade', d.max(), 'p99', np.percentile(t, 99))
        if n not in ('barrier', 'fence') and 'stand' not in n: y, x = np.mgrid[0:128, 0:128] / 63.5 - 1; d *= np.clip((1 - np.hypot(x, y)) * 5, 0, 1)
        info[n] = {'n': len(j['p']) // 3, 'm': len(j['i']), 'p': put(np.array(j['p'], '<i2')), 'u': put(np.array(j['u'], '<u2')), 'i': put(np.array(j['i'], '<u2' if len(j['p']) < 196608 else '<u4')), 'g': put((d * 255).astype('u1')), 'q': j['q']}; assert len(j['p']) < 196608
    j = json.dumps(info, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(A + 'world.bin', 'wb').write(struct.pack('<I', len(j)) + j + blob); print('world.bin', len(blob) // 1024)
for f in sys.argv[2:] or ('pano', 'rain', 'sea', 'people', 'ground', 'mods'): globals()[f]()
