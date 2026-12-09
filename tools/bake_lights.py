#!/usr/bin/env python3
"""
Lightmap baker for the gallery. No Blender, no 3D app: just python3 + numpy + Pillow.

It reads  assets/museum.glb  (every mesh that has a second UV set, TEXCOORD_1 = lightmap UVs),
reads the lights from  tools/lights.json,  and writes
    assets/lightmaps/museum_lm.webp   (2048 x 1200, same layout as before)
    assets/lightmaps/ground_lm.webp   (1024 x 1024)
It re-bakes from scratch every time it is run, so a changed museum.glb gets fresh lighting.

How it works (same idea as a game engine, but done once, offline):
  1. every light renders a shadow (depth) map of the museum
  2. every lightmap texel is placed in 3D using the second UV set
  3. every texel asks: how much of each light reaches me?  (three.js light maths, so it matches the live look)
  4. ambient light is darkened a little in corners / under things (ambient occlusion, from 24 sky directions)

Options:  --fast   quicker, rougher shadows (about 3x faster, good for testing)
          --ao 0.4 strength of corner darkening, 0 = off (default 0.4)
          --out DIR write somewhere else (default assets/lightmaps)
"""
import argparse, json, math, os, re, struct, sys, time
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def log(*a):
    print(*a, flush=True)


# ------------------------------------------------------------------ glb loading
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def load_glb(path):
    b = open(path, 'rb').read()
    if b[:4] != b'glTF':
        raise SystemExit('assets/museum.glb is not a valid .glb file')
    off = 12
    j = None
    binchunk = None
    while off < len(b):
        ln, tp = struct.unpack('<II', b[off:off + 8])
        data = b[off + 8: off + 8 + ln]
        if tp == 0x4E4F534A:
            j = json.loads(data)
        elif tp == 0x004E4942 and binchunk is None:
            binchunk = data
        off += 8 + ln

    def acc(i):
        a = j['accessors'][i]
        bv = j['bufferViews'][a['bufferView']]
        dt = np.dtype(CT[a['componentType']])
        n = NC[a['type']]
        start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = bv.get('byteStride', 0) or dt.itemsize * n
        cnt = a['count']
        raw = np.frombuffer(binchunk, dtype=np.uint8, count=stride * (cnt - 1) + dt.itemsize * n, offset=start)
        arr = np.lib.stride_tricks.as_strided(raw, shape=(cnt, dt.itemsize * n), strides=(stride, 1)).copy()
        arr = arr.view(dt).reshape(cnt, n)
        if a.get('normalized'):
            arr = arr.astype(np.float32) / np.iinfo(dt).max
        return arr

    # node world matrices
    nodes = j['nodes']
    meshes_out = []

    def local_matrix(n):
        if 'matrix' in n:
            return np.array(n['matrix'], dtype=np.float64).reshape(4, 4).T
        m = np.eye(4)
        s = n.get('scale', [1, 1, 1])
        q = n.get('rotation', [0, 0, 0, 1])
        t = n.get('translation', [0, 0, 0])
        x, y, z, w = q
        R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                      [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                      [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        m[:3, :3] = R * np.array(s)
        m[:3, 3] = t
        return m

    def visit(i, parent):
        n = nodes[i]
        M = parent @ local_matrix(n)
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                if p.get('mode', 4) != 4:
                    continue
                at = p['attributes']
                pos = acc(at['POSITION']).astype(np.float64)
                nor = acc(at['NORMAL']).astype(np.float64) if 'NORMAL' in at else None
                uv2 = acc(at['TEXCOORD_1']).astype(np.float64) if 'TEXCOORD_1' in at else None
                idx = acc(p['indices']).reshape(-1).astype(np.int64) if 'indices' in p else np.arange(len(pos))
                pos = pos @ M[:3, :3].T + M[:3, 3]
                if nor is not None:
                    nm = np.linalg.inv(M[:3, :3]).T
                    nor = nor @ nm.T
                    nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-12)
                mat = j['materials'][p['material']]['name'] if 'material' in p and 'name' in j['materials'][p['material']] else ''
                meshes_out.append(dict(name=n.get('name', ''), material=mat, pos=pos, nor=nor, uv2=uv2, idx=idx.reshape(-1, 3)))
        for c in n.get('children', []):
            visit(c, M)

    scene = j['scenes'][j.get('scene', 0)]
    for r in scene['nodes']:
        visit(r, np.eye(4))
    return meshes_out


def parse_color(s):
    v = int(s, 16) if isinstance(s, str) else int(s)
    return np.array([(v >> 16) & 255, (v >> 8) & 255, v & 255], dtype=np.float64) / 255.0


def norm(v):
    v = np.asarray(v, dtype=np.float64)
    return v / np.linalg.norm(v)


# ------------------------------------------------------------------ rasterising texels
def rasterize_atlas(tris_uv, tris_pos, tris_nor, W, H):
    """For every texel return world position + normal (and coverage). tris_*: (N,3,k) arrays."""
    pos = np.zeros((H, W, 3), np.float32)
    nor = np.zeros((H, W, 3), np.float32)
    cov = np.zeros((H, W), bool)
    px = tris_uv[:, :, 0] * W
    py = tris_uv[:, :, 1] * H
    for t in range(len(tris_uv)):
        x0, x1, x2 = px[t]
        y0, y1, y2 = py[t]
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-12:
            continue
        minx = max(int(math.floor(min(x0, x1, x2) - 0.5)), 0)
        maxx = min(int(math.ceil(max(x0, x1, x2) - 0.5)), W - 1)
        miny = max(int(math.floor(min(y0, y1, y2) - 0.5)), 0)
        maxy = min(int(math.ceil(max(y0, y1, y2) - 0.5)), H - 1)
        if maxx < minx or maxy < miny:
            continue
        xs = np.arange(minx, maxx + 1) + 0.5
        ys = np.arange(miny, maxy + 1) + 0.5
        X, Y = np.meshgrid(xs, ys)
        a = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) / den
        b = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) / den
        c = 1 - a - b
        m = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
        if not m.any():
            continue
        sl = (slice(miny, maxy + 1), slice(minx, maxx + 1))
        P = tris_pos[t]
        N = tris_nor[t]
        p = a[..., None] * P[0] + b[..., None] * P[1] + c[..., None] * P[2]
        n = a[..., None] * N[0] + b[..., None] * N[1] + c[..., None] * N[2]
        pos[sl][m] = p[m]
        nor[sl][m] = n[m]
        cov[sl][m] = True
    ln = np.linalg.norm(nor, axis=2, keepdims=True)
    nor = nor / np.maximum(ln, 1e-9)
    return pos, nor, cov


# ------------------------------------------------------------------ shadow maps
def raster_depth(zbuf, sx, sy, d, mode):
    """Rasterise one triangle into zbuf. sx,sy = screen coords (pixels), d = values to interpolate.
    mode 'max' keeps the largest d (ortho maps), 'min' keeps the smallest (spot maps)."""
    R = zbuf.shape[0]
    den = (sy[1] - sy[2]) * (sx[0] - sx[2]) + (sx[2] - sx[1]) * (sy[0] - sy[2])
    if abs(den) < 1e-12:
        return
    minx = max(int(math.floor(min(sx) - 0.5)), 0)
    maxx = min(int(math.ceil(max(sx) - 0.5)), R - 1)
    miny = max(int(math.floor(min(sy) - 0.5)), 0)
    maxy = min(int(math.ceil(max(sy) - 0.5)), R - 1)
    if maxx < minx or maxy < miny:
        return
    xs = np.arange(minx, maxx + 1) + 0.5
    ys = np.arange(miny, maxy + 1) + 0.5
    X, Y = np.meshgrid(xs, ys)
    a = ((sy[1] - sy[2]) * (X - sx[2]) + (sx[2] - sx[1]) * (Y - sy[2])) / den
    b = ((sy[2] - sy[0]) * (X - sx[2]) + (sx[0] - sx[2]) * (Y - sy[2])) / den
    c = 1 - a - b
    m = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
    if not m.any():
        return
    sl = (slice(miny, maxy + 1), slice(minx, maxx + 1))
    if mode == 'persp':       # d = 1/z at the vertices, interpolated linearly in screen space
        inv = a * d[0] + b * d[1] + c * d[2]
        val = 1.0 / np.maximum(inv, 1e-9)
        cur = zbuf[sl]
        cur[m] = np.minimum(cur[m], val[m])
    else:
        val = a * d[0] + b * d[1] + c * d[2]
        cur = zbuf[sl]
        cur[m] = np.maximum(cur[m], val[m])


class OrthoMap:
    """Depth map seen from direction `d` (pointing toward the light / sky). Stores the highest occluder along d."""

    def __init__(self, d, tris, bounds_pts, R):
        self.d = norm(d)
        up = np.array([0, 1, 0.0]) if abs(self.d[1]) < 0.95 else np.array([1, 0, 0.0])
        self.r = norm(np.cross(up, self.d))
        self.u = np.cross(self.d, self.r)
        bp = np.stack([bounds_pts @ self.r, bounds_pts @ self.u], 1)
        self.min = bp.min(0) - 0.5
        self.max = bp.max(0) + 0.5
        self.R = R
        self.scale = R / max(self.max[0] - self.min[0], self.max[1] - self.min[1])
        self.z = np.full((R, R), -1e9, np.float32)
        flat = tris.reshape(-1, 3)
        X = ((flat @ self.r) - self.min[0]) * self.scale
        Y = ((flat @ self.u) - self.min[1]) * self.scale
        Z = flat @ self.d
        X = X.reshape(-1, 3); Y = Y.reshape(-1, 3); Z = Z.reshape(-1, 3)
        for t in range(len(X)):
            raster_depth(self.z, X[t], Y[t], Z[t], 'max')
        self.texel = 1.0 / self.scale

    def sample(self, p, offset, bias, maxdist=None, pcf=1):
        """Fraction of light that is blocked at points p (N,3). 0 = lit, 1 = shadowed."""
        x = ((p @ self.r) - self.min[0]) * self.scale
        y = ((p @ self.u) - self.min[1]) * self.scale
        s = p @ self.d
        acc = np.zeros(len(p), np.float32)
        cnt = 0
        for oy in range(-pcf, pcf + 1):
            for ox in range(-pcf, pcf + 1):
                xi = np.clip((x + ox).astype(np.int64), 0, self.R - 1)
                yi = np.clip((y + oy).astype(np.int64), 0, self.R - 1)
                diff = self.z[yi, xi] - s
                occ = diff > bias
                if maxdist is not None:
                    occ &= diff < maxdist
                acc += occ
                cnt += 1
        return acc / cnt


class SpotMap:
    def __init__(self, pos, target, half_fov, tris, R, far):
        self.pos = np.asarray(pos, np.float64)
        self.a = norm(np.asarray(target) - self.pos)
        up = np.array([0, 1, 0.0]) if abs(self.a[1]) < 0.95 else np.array([1, 0, 0.0])
        self.r = norm(np.cross(self.a, up))
        self.u = np.cross(self.r, self.a)
        self.t = math.tan(half_fov)
        self.R = R
        self.z = np.full((R, R), 1e9, np.float32)
        near = 0.05
        flat = tris.reshape(-1, 3) - self.pos
        vx = flat @ self.r; vy = flat @ self.u; vz = flat @ self.a
        V = np.stack([vx, vy, vz], 1).reshape(-1, 3, 3)
        # cull: all behind, or all farther than the light reaches
        dist = np.linalg.norm(V, axis=2)
        keep = ~((V[:, :, 2] < near).all(1) | (dist > far + 1.5).all(1))
        V = V[keep]
        for tri in V:
            polys = [tri]
            if (tri[:, 2] < near).any():
                polys = self._clip(tri, near)
            for q in polys:
                inv = 1.0 / q[:, 2]
                sx = (q[:, 0] * inv / self.t * 0.5 + 0.5) * R
                sy = (q[:, 1] * inv / self.t * 0.5 + 0.5) * R
                raster_depth(self.z, sx, sy, inv, 'persp')

    @staticmethod
    def _clip(tri, near):
        out = []
        for i in range(3):
            a, b = tri[i], tri[(i + 1) % 3]
            ina, inb = a[2] >= near, b[2] >= near
            if ina:
                out.append(a)
            if ina != inb:
                k = (near - a[2]) / (b[2] - a[2])
                out.append(a + (b - a) * k)
        if len(out) < 3:
            return []
        return [np.array([out[0], out[i], out[i + 1]]) for i in range(1, len(out) - 1)]

    def project(self, p):
        v = p - self.pos
        x = v @ self.r; y = v @ self.u; z = v @ self.a
        zz = np.maximum(z, 1e-6)
        sx = (x / zz / self.t * 0.5 + 0.5) * self.R
        sy = (y / zz / self.t * 0.5 + 0.5) * self.R
        return sx, sy, z

    def shadow(self, p, bias, pcf=1):
        sx, sy, z = self.project(p)
        acc = np.zeros(len(p), np.float32)
        cnt = 0
        # bias grows with distance (a texel covers more world space further away)
        b = bias * (1 + z * 0.15)
        for oy in range(-pcf, pcf + 1):
            for ox in range(-pcf, pcf + 1):
                xi = np.clip((sx + ox).astype(np.int64), 0, self.R - 1)
                yi = np.clip((sy + oy).astype(np.int64), 0, self.R - 1)
                acc += (z - b) > self.z[yi, xi]
                cnt += 1
        return acc / cnt


# ------------------------------------------------------------------ lighting maths (three.js r128, legacy lights)
def dist_atten(d, cutoff, decay):
    if cutoff > 0 and decay > 0:
        return np.power(np.clip(1.0 - d / cutoff, 0, 1), decay)
    return np.ones_like(d)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def srgb_encode(lin):
    lin = np.clip(lin, 0, 1)
    return np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055)


def dilate(img, cov, iters):
    """Spread colour outward into empty texels so bilinear filtering / mipmaps never pull in black."""
    img = img.copy()
    cov = cov.copy()
    for _ in range(iters):
        if cov.all():
            break
        acc = np.zeros_like(img)
        cnt = np.zeros(cov.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            sh_c = np.roll(cov, (dy, dx), (0, 1))
            sh_i = np.roll(img, (dy, dx), (0, 1))
            acc += sh_i * sh_c[..., None]
            cnt += sh_c
        fill = (~cov) & (cnt > 0)
        img[fill] = acc[fill] / cnt[fill][:, None]
        cov = cov | fill
    return img, cov


def bake_group(name, W, H, tris, cfg, occluders, scene_pts, args, shadow_cache):
    t0 = time.time()
    log(f'\n== {name}: {W}x{H}, {len(tris["uv"])} triangles')
    pos, nor, cov = rasterize_atlas(tris['uv'], tris['pos'], tris['nor'], W, H)
    log(f'   texels placed in 3D: {cov.sum():,} ({time.time() - t0:.1f}s)')
    idx = np.nonzero(cov.reshape(-1))[0]
    P = pos.reshape(-1, 3)[idx].astype(np.float64)
    N = nor.reshape(-1, 3)[idx].astype(np.float64)
    E = np.zeros((len(idx), 3))                       # linear irradiance factor (what three.js multiplies the albedo with)

    amb = parse_color(cfg['ambient']['color']) * cfg['ambient']['intensity'] * cfg.get('ambient_boost', 1.0)

    # ---- ambient, darkened in corners (local ambient occlusion only: things within `reach` metres)
    ao_dirs = shadow_cache['ao']
    if args.ao > 0 and ao_dirs:
        wsum = np.zeros(len(P)); occ = np.zeros(len(P))
        for om, d in ao_dirs:
            w = np.maximum(N @ d, 0)
            sel = w > 0.05
            if not sel.any():
                continue
            pp = P[sel] + N[sel] * 0.03
            o = om.sample(pp, offset=0, bias=0.04 + om.texel * 1.5, maxdist=args.reach, pcf=1)
            occ[sel] += w[sel] * o
            wsum[sel] += w[sel]
        ao = np.where(wsum > 0, occ / np.maximum(wsum, 1e-9), 0)
        amb_f = 1.0 - args.ao * np.clip(ao, 0, 1)
    else:
        amb_f = np.ones(len(P))
    # ---- ambient zones: darken (or brighten) the bounced light inside a box, e.g. the lit hallway behind the hologram, so that its lamps read.
    # lights.json  "ambient_zones": [{"min":[x,y,z], "max":[x,y,z], "scale":0.5, "soft":[0,0,1.5]}]   soft = metres of fade at the box faces per axis (0 = none)
    zone = np.ones(len(P))
    for zc in cfg.get('ambient_zones', []):
        lo = np.array(zc['min'], float); hi = np.array(zc['max'], float); soft = np.array(zc.get('soft', [0, 0, 0]), float)
        inside = np.all((P >= lo - 0.06) & (P <= hi + 0.06), axis=1)
        w = np.ones(len(P))
        for axx in range(3):
            if soft[axx] > 0:
                w *= smoothstep(0.0, soft[axx], np.minimum(P[:, axx] - lo[axx], hi[axx] - P[:, axx]))
        zone *= np.where(inside, 1 + (zc['scale'] - 1) * w, 1.0)
    E += amb[None, :] * (amb_f * zone)[:, None]
    log(f'   ambient zones: {int((zone < 0.999).sum()):,} texels darkened, min factor {zone.min():.2f}')

    # ---- directional lights
    for dl in cfg['directional']:
        d = norm(dl['position'])
        ndl = np.maximum(N @ d, 0)
        sel = ndl > 0.001
        val = np.zeros(len(P))
        if dl.get('shadow', False) and shadow_cache.get('sun') is not None and sel.any():
            om = shadow_cache['sun'][dl['name']]
            pp = P[sel] + N[sel] * (0.04 + om.texel * 1.5)
            blocked = om.sample(pp, 0, 0.03 + om.texel * 1.5, None, pcf=1)
            val[sel] = ndl[sel] * (1 - blocked)
        else:
            val[sel] = ndl[sel]
        E += parse_color(dl['color'])[None, :] * dl['intensity'] * (val * zone)[:, None]   # zone also tames the unshadowed fill light inside enclosed areas

    # ---- spot lights
    sp = cfg['spots']
    for k, s in enumerate(cfg['spots']['list']):
        # every spot can override the shared values (color, intensity, distance, angle_deg, penumbra, decay): used for the hologram doorway and the cool plaque light, baked only
        col = parse_color(s.get('color', sp['color'])) * s.get('intensity', sp['intensity'])
        dst = s.get('distance', sp['distance']); dec = s.get('decay', sp['decay'])
        ang_d = s.get('angle_deg', sp['angle_deg']); pn = s.get('penumbra', sp['penumbra'])
        cone = math.cos(math.radians(ang_d))
        pen = math.cos(math.radians(ang_d) * (1 - pn))
        lp = np.array(s['pos'], float)
        axis = norm(np.array(s['target'], float) - lp)
        v = lp[None, :] - P
        dist = np.linalg.norm(v, axis=1)
        L = v / np.maximum(dist[:, None], 1e-9)
        ndl = np.einsum('ij,ij->i', N, L)
        ang = np.einsum('ij,j->i', -L, axis)
        att = dist_atten(dist, dst, dec) * smoothstep(cone, pen, ang) * np.maximum(ndl, 0)
        if not str(s.get('name', '')).startswith(('hall_', 'hologram_', 'platform_')):
            att = att * zone          # gallery lamps spilling in through the doorway are tamed inside the ambient zones (hallway lamps are named hall_*)
        sel = att > 1e-4
        if not sel.any():
            continue
        if args.shadows and shadow_cache['spots'][k] is not None:
            m = shadow_cache['spots'][k]
            pp = P[sel] + N[sel] * 0.04
            blocked = m.shadow(pp, bias=0.05, pcf=1)
            att[sel] *= (1 - blocked)
        E[sel] += col[None, :] * att[sel][:, None]

    # ---- point lights (no shadows, like the live ones)
    pl = cfg['points']
    pcol = parse_color(pl['color']) * pl['intensity']
    for lp in pl['list']:
        ov = lp if isinstance(lp, dict) else {}
        pos = ov['pos'] if ov else lp
        pc = parse_color(ov.get('color', pl['color'])) * ov.get('intensity', pl['intensity'])
        v = np.array(pos, float)[None, :] - P
        dist = np.linalg.norm(v, axis=1)
        ndl = np.maximum(np.einsum('ij,ij->i', N, v / np.maximum(dist[:, None], 1e-9)), 0)
        att = dist_atten(dist, ov.get('distance', pl['distance']), ov.get('decay', pl['decay'])) * ndl
        E += pc[None, :] * att[:, None]

    # ---- encode: lightmap value = irradiance / lightmap_scale, sRGB (that is how the page decodes it)
    out = np.zeros((H * W, 3), np.float32)
    out[idx] = E / cfg['lightmap_scale']
    out = out.reshape(H, W, 3)
    enc = srgb_encode(out).astype(np.float32)
    enc, cov2 = dilate(enc, cov, 6)
    enc[~cov2] = np.array([0.5, 0.5, 0.5])            # unused atlas space: neutral grey
    log(f'   baked {name} in {time.time() - t0:.1f}s; brightest texel {E.max() / cfg["lightmap_scale"]:.2f} (1.00 = clipped)')
    return enc


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--glb', default=os.path.join(ROOT, 'assets', 'museum.glb'))
    ap.add_argument('--lights', default=os.path.join(HERE, 'lights.json'))
    ap.add_argument('--out', default=os.path.join(ROOT, 'assets', 'lightmaps'))
    ap.add_argument('--fast', action='store_true')
    ap.add_argument('--ao', type=float, default=0.4)
    ap.add_argument('--reach', type=float, default=1.8, help='metres: how far away something can be and still darken a corner')
    ap.add_argument('--no-shadows', dest='shadows', action='store_false')
    ap.add_argument('--museum-size', default='2048x1200')
    ap.add_argument('--ground-size', default='1024x1024')
    ap.add_argument('--quality', type=int, default=92)
    ap.add_argument('--png', action='store_true', help='also write PNG copies (for looking at them)')
    args = ap.parse_args()

    T0 = time.time()
    cfg = json.load(open(args.lights))
    log('Reading', os.path.relpath(args.glb, ROOT))
    meshes = load_glb(args.glb)

    # ---- sort the triangles: who gets baked, who casts shadows
    ignore = set(cfg.get('ignore_meshes', []))
    groups = {'museum': dict(uv=[], pos=[], nor=[]), 'ground': dict(uv=[], pos=[], nor=[])}
    occ = []
    for m in meshes:
        if m['name'] in ignore:
            continue
        P = m['pos']
        tri_pos = P[m['idx']]
        size = P.max(0) - P.min(0)
        casts = ('_nocast' not in m['name']) and (size.min() > 0.002 or '_cast' in m['name'])
        if casts:
            occ.append(tri_pos)
        if m['uv2'] is not None and not m['material'].endswith('_metal') and not m['material'].startswith('unlit'):
            g = groups['ground' if re.match(r'^(grass|pavement)_tex', m['material']) else 'museum']
            nor = m['nor'] if m['nor'] is not None else np.zeros_like(P)
            g['uv'].append(m['uv2'][m['idx']]); g['pos'].append(tri_pos); g['nor'].append(nor[m['idx']])
    for g in groups.values():
        for k in g:
            g[k] = np.concatenate(g[k]) if g[k] else np.zeros((0, 3, 3))
    occ = np.concatenate(occ) if occ else np.zeros((0, 3, 3))
    n_uv = sum(len(g['uv']) for g in groups.values())
    if n_uv == 0:
        raise SystemExit('museum.glb has no second UV set (TEXCOORD_1), so there is nothing to bake onto.')
    log(f'{len(meshes)} meshes, {len(occ):,} shadow-casting triangles, {n_uv:,} triangles to bake')

    # scene bounds (for the ortho shadow maps). The huge ground plane would make maps useless, so use baked-mesh bounds, clipped.
    allp = np.concatenate([occ.reshape(-1, 3)] + [g['pos'].reshape(-1, 3) for g in groups.values()])
    lo = np.maximum(allp.min(0), [-90, -2, -40]); hi = np.minimum(allp.max(0), [60, 30, 80])
    corners = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])

    # ---- shadow maps
    cache = {'spots': [], 'ao': [], 'sun': None}
    res_sun = 2048 if args.fast else 4096
    res_ao = 1024 if args.fast else 2048
    res_spot = 512 if args.fast else 1024
    occ_c = np.clip(occ, [-120, -5, -60], [80, 40, 100])   # the 480 m ground plane is not a shadow caster anyway

    t = time.time()
    # occluders that are enormous (ground-size) are skipped for sun/ao maps: they only matter locally
    log('\nShadow maps...')
    cache['sun'] = {}
    for dl in cfg['directional']:
        if dl.get('shadow', False):
            cache['sun'][dl['name']] = OrthoMap(dl['position'], occ_c, corners, res_sun)
    log(f'   sun: {time.time() - t:.1f}s')

    t = time.time()
    n_ao = 0 if args.ao <= 0 else (12 if args.fast else 24)
    ga = math.pi * (3 - math.sqrt(5))
    for i in range(n_ao):
        y = 1 - 2 * (i + 0.5) / n_ao
        r = math.sqrt(max(0, 1 - y * y)); th = ga * i
        d = np.array([math.cos(th) * r, y, math.sin(th) * r])
        cache['ao'].append((OrthoMap(d, occ_c, corners, res_ao), d))
    log(f'   corner shading ({n_ao} directions): {time.time() - t:.1f}s')

    t = time.time()
    sp = cfg['spots']
    for s in sp['list']:
        half = math.radians(s.get('angle_deg', sp['angle_deg'])) * 1.05
        cache['spots'].append(SpotMap(s['pos'], s['target'], half, occ, res_spot, s.get('distance', sp['distance'])) if args.shadows else None)
    log(f'   {len(sp["list"])} spot lights: {time.time() - t:.1f}s')

    # ---- bake
    os.makedirs(args.out, exist_ok=True)
    sizes = {'museum': tuple(map(int, args.museum_size.split('x'))), 'ground': tuple(map(int, args.ground_size.split('x')))}
    names = {'museum': 'museum_lm', 'ground': 'ground_lm'}
    for key in ('museum', 'ground'):
        g = groups[key]
        if len(g['uv']) == 0:
            log(f'\n== {key}: nothing to bake, skipped')
            continue
        W, H = sizes[key]
        enc = bake_group(key, W, H, g, cfg, occ, allp, args, cache)
        img = Image.fromarray((enc * 255 + 0.5).astype(np.uint8), 'RGB')
        path = os.path.join(args.out, names[key] + '.webp')
        if os.path.exists(path) and not os.path.exists(path + '.previous'):
            os.replace(path, path + '.previous')           # keep one backup of the file that was there before the very first bake
        img.save(path, 'WEBP', quality=args.quality, method=4)
        if args.png:
            img.save(os.path.join(args.out, names[key] + '.png'))
        log(f'   wrote {os.path.relpath(path, ROOT)} ({os.path.getsize(path) // 1024} KB)')
    log(f'\nDONE in {time.time() - T0:.0f}s. Reload the gallery (Cmd+Shift+R).')


if __name__ == '__main__':
    main()
