#!/usr/bin/env python3
"""
make_textures.py - procedural, seamless, high-resolution replacements for the museum's small cartoon textures.
python3 + numpy + Pillow only.  Writes assets/textures/*.webp with the SAME file names the museum.glb already uses.
Kept untouched: frie_tex (the THE PORTFOLIO lettering), sign_label_tex*, dusk_painting_tex*, window_tex, flute_tex, room_cornice_dentils_tex.

Colours here are real sRGB colours. The page reads these maps as sRGB (30-museum.js prep()), so a wall painted (226,217,203) shows as that colour before lighting.
Every noise is made in Fourier space (1/f^beta), so every texture tiles without seams. UV layouts (planks, blocks, panels per tile) are the same as the old maps.
    python3 tools/make_textures.py            # all
    python3 tools/make_textures.py wood_tex   # one
"""
import os, sys, math
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'assets', 'textures')


def pnoise(h, w, beta=2.0, seed=0, ky=1.0, kx=1.0):
    """periodic 1/f^beta noise, unit variance. ky>1 stretches features along y (wood grain along v)."""
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * ky * h / max(h, w) * 256
    fx = np.fft.fftfreq(w)[None, :] * kx * w / max(h, w) * 256
    r = np.sqrt(fx ** 2 + fy ** 2); r[0, 0] = 1
    f *= r ** (-beta / 2); f[0, 0] = 0
    n = np.fft.ifft2(f).real
    return (n - n.mean()) / (n.std() + 1e-9)


def srgb(*c):
    return np.array(c, np.float32) / 255.0


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, img, q=86):
    img = np.clip(img, 0, 1)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGB').save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=q, method=5)
    print('  %-26s %dx%d  %d KB' % (name, img.shape[1], img.shape[0], os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024))


def grain(h, w, seed, amt=0.025):
    """fine per-pixel grain so large flat areas never look like vector paint"""
    return np.random.default_rng(seed).standard_normal((h, w)).astype(np.float32) * amt


# ------------------------------------------------------------------ wood floor: 16 planks across (~19 cm each), boards run along v. natural oak: quieter colour, fine fibres, pores, bevelled joints
def wood_tex():
    H, W, N = 1536, 3072, 16
    pw = W // N
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    fibre = pnoise(H, W, 1.7, 11, ky=26.0)           # long thin fibres
    fibre2 = pnoise(H, W, 1.2, 14, ky=46.0)          # finer streaks + pores
    warp = pnoise(H, W, 4.2, 13, ky=1.2)             # smooth, so the growth rings bend gently instead of wobbling
    drift = pnoise(H, W, 3.6, 15, ky=2.0)
    sheen = pnoise(H, W, 4.6, 17, ky=3.0)            # very soft long-wave brightness, like light sliding over a lacquered board
    rng = np.random.default_rng(5)
    pal = [srgb(176, 133, 90), srgb(168, 126, 85), srgb(184, 142, 98), srgb(160, 120, 82), srgb(172, 130, 89)]
    base = np.zeros((H, W, 3), np.float32)
    joint = np.zeros((H, W), np.float32)             # 1 on an end joint
    jh = np.zeros((H, W), np.float32)                # signed height of the bevel (for the light/dark side of a joint)
    for i in range(N):
        x0 = i * pw
        sl = slice(x0, x0 + pw)
        js = sorted(int(v) for v in rng.integers(120, H - 120, size=2))
        while js[1] - js[0] < 260:
            js = sorted(int(v) for v in rng.integers(120, H - 120, size=2))
        seg = (yy[:, sl] > js[0]).astype(np.int32) + (yy[:, sl] > js[1]).astype(np.int32)   # 3 board pieces per column
        cols = [pal[rng.integers(len(pal))] * rng.uniform(.95, 1.05) for _ in range(3)]
        col = np.where(seg[..., None] == 0, cols[0], np.where(seg[..., None] == 1, cols[1], cols[2]))
        xl = (xx[:, sl] - x0) / pw
        ph = rng.uniform(0, 1, 3)[seg]
        rings = 0.5 + 0.5 * np.sin(2 * math.pi * (xl * rng.uniform(2.4, 4.2) + 0.2 * warp[:, sl] + ph))
        cathedral = 0.5 + 0.5 * np.sin(2 * math.pi * (xl * 1.1 + 0.45 * warp[:, sl] + 0.35 * drift[:, sl] + ph * .5))
        g = 0.050 * fibre[:, sl] + 0.036 * fibre2[:, sl] + 0.050 * (rings - .5) + 0.040 * (cathedral - .5) + 0.018 * drift[:, sl] + 0.020 * sheen[:, sl]
        t = col * (1 + g[..., None] * 1.5)
        pores = np.clip(fibre2[:, sl] - 1.5, 0, 3) * 0.09 + np.clip(fibre[:, sl] - 1.9, 0, 3) * 0.05
        t *= (1 - pores[..., None])
        base[:, sl] = t
        for jy in js:
            d = yy[:, sl] - jy
            joint[:, sl] = np.maximum(joint[:, sl], 1 - smooth(0.8, 2.6, np.abs(d)))
            jh[:, sl] += np.where(d > 0, 1, -1) * (1 - smooth(1.5, 7.0, np.abs(d)))
        d = np.minimum(yy[:, sl], H - yy[:, sl])    # the joint at the tile wrap
        joint[:, sl] = np.maximum(joint[:, sl], 1 - smooth(0.8, 2.6, d))
    gx = np.abs(((xx % pw) - pw / 2) / (pw / 2))     # 0 centre, 1 edge
    gap = smooth(0.980, 1.0, gx)                     # thin dark seam between boards
    ao = smooth(0.90, 0.985, gx) * (1 - gap) * 0.10  # the seam's shoulders sit a little in shadow
    side = np.where(((xx % pw) < pw / 2), 1.0, -1.0) # light from one side: left shoulder catches it, right one doesn't
    hi = smooth(0.94, 0.98, gx) * (1 - gap) * 0.035 * (side > 0)
    base = base * (1 - 0.78 * gap[..., None]) * (1 - ao[..., None]) + hi[..., None]
    base = base * (1 - 0.70 * joint[..., None]) * (1 + 0.020 * jh[..., None])
    img = base + grain(H, W, 3, 0.005)[..., None]
    target = srgb(172, 131, 90)                      # keep the average close to the old floor: the baked lighting was tuned for it
    img *= (target / img.mean((0, 1)))
    save('wood_tex', img, 86)


# ------------------------------------------------------------------ wainscot: same honey wood as the floor but a touch lighter, raised panels
def wain_tex():
    H, W, N = 512, 1024, 8
    pw = W // N
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    streak = pnoise(H, W, 2.2, 21, ky=10.0)
    fine = pnoise(H, W, 1.2, 22, ky=12.0)
    base = srgb(176, 132, 88)
    rng = np.random.default_rng(7)
    img = np.zeros((H, W, 3), np.float32)
    for i in range(N):
        sl = slice(i * pw, (i + 1) * pw)
        img[:, sl] = base * rng.uniform(.93, 1.07)
    g = 0.11 * streak + 0.04 * fine
    img = img * (1 + g[..., None] * 1.4)
    xl = (xx % pw) / pw
    edge = np.minimum(xl, 1 - xl)
    groove = 1 - smooth(0.0, 0.025, edge)
    inset = smooth(0.12, 0.15, edge) * smooth(0.06, 0.09, yy / H) * smooth(0.06, 0.09, 1 - yy / H)
    inner = smooth(0.15, 0.20, edge) * smooth(0.09, 0.14, yy / H) * smooth(0.09, 0.14, 1 - yy / H)
    ring = inset * (1 - inner)                         # the bevel ring around the panel
    lightdir = np.where(xl < .5, 1.0, -1.0)            # left bevel catches light, right bevel is in shade
    shade = 1 + ring * lightdir * 0.24 + (inner - 0.5) * 0.04
    img = img * shade[..., None] * (1 - 0.65 * groove[..., None])
    img += grain(H, W, 4, 0.006)[..., None]
    save('wain_tex', img, 86)


# ------------------------------------------------------------------ plaster walls (warm off-white, soft trowel mottling, fine tooth)
def plaster_tex():
    H = W = 1024
    base = srgb(228, 220, 207)
    cloud = pnoise(H, W, 3.2, 31)
    mid = pnoise(H, W, 2.2, 32, ky=2.5)
    fine = pnoise(H, W, 0.8, 33)
    t = 0.020 * cloud + 0.011 * mid + 0.010 * fine
    img = base * (1 + t[..., None]) + grain(H, W, 5, 0.007)[..., None]
    img[..., 2] *= (1 - 0.007 * cloud)            # faint warm/cool drift
    save('plaster_tex', img, 84)


# ------------------------------------------------------------------ ceiling: smooth painted board, 2x2 panels with soft joints
def ceil_tex():
    H = W = 512
    base = srgb(234, 229, 221)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    cloud = pnoise(H, W, 3.0, 41); fine = pnoise(H, W, 0.9, 42)
    img = base * (1 + (0.014 * cloud + 0.010 * fine)[..., None])
    px = (xx % (W / 2)) / (W / 2); py = (yy % (H / 2)) / (H / 2)
    e = np.minimum(np.minimum(px, 1 - px), np.minimum(py, 1 - py))
    joint = 1 - smooth(0.0, 0.008, e)
    soft = 1 - smooth(0.0, 0.04, e)
    img = img * (1 - 0.16 * joint[..., None] - 0.03 * soft[..., None])
    save('ceil_tex', img, 84)


# ------------------------------------------------------------------ marble (veined, polished)
def marble(H, W, seed, base, vein, scale=1.0, strength=1.0):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = xx / W, yy / H
    cloud = pnoise(H, W, 2.8, seed)
    warp = pnoise(H, W, 4.4, seed + 1)
    warp2 = pnoise(H, W, 3.8, seed + 2)
    k = max(1, int(round(3 * scale)))
    ph = (k * (0.8 * u + 0.6 * v) + 0.42 * warp + 0.16 * warp2)
    s1 = np.abs(((ph % 1.0) - 0.5))
    d1 = 0.5 - s1
    v1 = np.exp(-(d1 / 0.012) ** 2) * 0.85 + np.exp(-(d1 / 0.06) ** 2) * 0.18
    ph2 = (2 * k * (0.5 * u - 0.9 * v) + 0.8 * warp2 + 0.25 * warp)
    d2 = 0.5 - np.abs(((ph2 % 1.0) - 0.5))
    v2 = np.exp(-(d2 / 0.007) ** 2) * 0.5 + np.exp(-(d2 / 0.04) ** 2) * 0.10
    mist = np.clip(0.55 + 0.4 * cloud, 0, 1)
    img = np.broadcast_to(base, (H, W, 3)).copy() * (1 + 0.03 * cloud[..., None])
    img = mix(img, np.broadcast_to(vein, (H, W, 3)), np.clip((v1 + v2) * strength, 0, 1) * (0.35 + 0.65 * mist))
    img += grain(H, W, seed + 3, 0.003)[..., None]
    return img


def room_floor_marble_tex():
    save('room_floor_marble_tex', marble(1024, 1024, 51, srgb(232, 230, 223), srgb(150, 147, 142), 1.0, 0.8), 86)


def column_shaft_tex():
    H, W = 1024, 256
    img = marble(H, W, 61, srgb(228, 222, 212), srgb(168, 160, 150), 1.0, 0.45)   # stays the white limestone the columns always were, now with a fine vein
    streak = pnoise(H, W, 2.2, 66, ky=6.0)
    img *= (1 + 0.022 * streak[..., None])
    save('column_shaft_tex', img, 86)


def room_wall_back_tex():
    H, W = 1024, 512
    base = srgb(162, 184, 170)
    cloud = pnoise(H, W, 3.0, 71); roll = pnoise(H, W, 2.0, 72, ky=5.0); fine = pnoise(H, W, 0.8, 73)
    img = base * (1 + (0.026 * cloud + 0.014 * roll + 0.008 * fine)[..., None]) + grain(H, W, 74, 0.005)[..., None]
    save('room_wall_back_tex', img, 84)


# ------------------------------------------------------------------ stone: running-bond blocks with a fine joint and a soft chamfer
def blocks(H, W, rows, cols, seed, base, var=0.05, mortar=(0.62, 0.006), mortar_col=None):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rh = H / rows; bw = W / cols
    row = np.floor(yy / rh).astype(int)
    off = (row % 2) * 0.5 * bw
    xs = (xx + off) % W
    colix = np.floor(xs / bw).astype(int)
    tone = rng.normal(0, var, (rows, cols)).astype(np.float32)
    tone2 = rng.normal(0, 1, (rows, cols)).astype(np.float32)
    t = tone[row % rows, colix % cols]
    tint = tone2[row % rows, colix % cols]
    cloud = pnoise(H, W, 2.8, seed + 1); fine = pnoise(H, W, 1.0, seed + 2); pit = pnoise(H, W, 0.4, seed + 3)
    img = base * (1 + t[..., None] + 0.022 * cloud[..., None] + 0.014 * fine[..., None])
    img[..., 0] *= 1 + 0.010 * tint; img[..., 2] *= 1 - 0.012 * tint
    img *= (1 - np.clip(pit - 1.9, 0, 2)[..., None] * 0.07)
    fy = (yy % rh) / rh; fx = (xs % bw) / bw
    e = np.minimum(np.minimum(fx * bw, (1 - fx) * bw), np.minimum(fy * rh, (1 - fy) * rh))   # pixels to nearest edge
    mw = H * mortar[1]
    m = 1 - smooth(mw * 0.5, mw * 1.3, e)
    bev = smooth(mw * 1.3, mw * 5.0, e)
    mcol = base * mortar[0] if mortar_col is None else mortar_col
    img = mix(img * (0.95 + 0.05 * bev[..., None]), np.broadcast_to(mcol, img.shape) * (1 + 0.03 * fine[..., None]), m * 0.95)
    img += grain(H, W, seed + 4, 0.006)[..., None]
    return img


def lime_tex():
    save('lime_tex', blocks(1024, 1024, 8, 4, 81, srgb(232, 226, 210), 0.028, (0.74, 0.0055)), 84)


def hall_wall_side_tex():
    save('hall_wall_side_tex', blocks(512, 512, 5, 2, 91, srgb(190, 182, 164), 0.04, (0.72, 0.006)), 84)


def pavement_tex():
    H = W = 1024
    img = blocks(H, W, 2, 2, 101, srgb(214, 208, 196), 0.025, (0.8, 0.005))
    cl = pnoise(H, W, 2.6, 109)
    img *= (1 + 0.028 * cl[..., None])
    save('pavement_tex', img, 84)


def grass_tex():
    H = W = 512
    blades = pnoise(H, W, 0.9, 112, ky=2.2)
    patch = pnoise(H, W, 2.6, 113)
    mid = pnoise(H, W, 1.6, 115)
    dark, light = srgb(76, 116, 54), srgb(128, 168, 80)
    t = np.clip(0.5 + 0.2 * patch + 0.1 * mid + 0.12 * blades, 0, 1)
    img = mix(np.broadcast_to(dark, (H, W, 3)).copy(), np.broadcast_to(light, (H, W, 3)).copy(), t)
    img += grain(H, W, 114, 0.010)[..., None]
    save('grass_tex', img, 82)


ALL = [wood_tex, wain_tex, plaster_tex, ceil_tex, room_floor_marble_tex, column_shaft_tex, room_wall_back_tex, lime_tex, hall_wall_side_tex, pavement_tex, grass_tex]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    want = set(sys.argv[1:])
    for fn in ALL:
        if not want or fn.__name__ in want:
            fn()
