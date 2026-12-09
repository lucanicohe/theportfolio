import numpy as np
def clip_out(nd, x0, x1, y0=-1e9, y1=1e9, zlo=-6.2, zhi=-5.8):
    """cut a rectangular hole (x0..x1, y0..y1) out of every triangle of nd that lies in the z band; attributes are interpolated"""
    arrs = [nd.pos, nd.nor, nd.uv0, nd.uv1]
    have = [len(a) == len(nd.pos) for a in arrs]
    P = np.hstack([a for a, h in zip(arrs, have) if h])
    def clip(poly, ax, ge, c):
        out = []
        for i in range(len(poly)):
            p, q = poly[i], poly[(i + 1) % len(poly)]
            pin = (p[ax] >= c) if ge else (p[ax] <= c)
            qin = (q[ax] >= c) if ge else (q[ax] <= c)
            if pin: out.append(p)
            if pin != qin:
                t = (c - p[ax]) / (q[ax] - p[ax]); out.append(p + (q - p) * t)
        return out
    regions = [[(0, False, x0)], [(0, True, x1)], [(0, True, x0), (0, False, x1), (1, False, y0)], [(0, True, x0), (0, False, x1), (1, True, y1)]]
    keep, add = [], []
    for tri in nd.idx:
        v = P[tri]
        inband = v[:, 2].min() > zlo and v[:, 2].max() < zhi
        hit = v[:, 0].max() > x0 and v[:, 0].min() < x1 and v[:, 1].max() > y0 and v[:, 1].min() < y1
        if not (inband and hit):
            keep.append(tri); continue
        for reg in regions:
            poly = list(v)
            for ax, ge, c in reg:
                poly = clip(poly, ax, ge, c) if len(poly) >= 3 else []
            for k in range(1, len(poly) - 1):
                add += [poly[0], poly[k], poly[k + 1]]
    base = len(P)
    Pn = np.vstack([P, np.array(add)]) if add else P
    idx = np.array(keep, np.int64).reshape(-1, 3)
    if add:
        idx = np.vstack([idx, np.arange(base, base + len(add)).reshape(-1, 3)])
    col = 0; res = []
    for a, h in zip(arrs, have):
        if h:
            res.append(Pn[:, col:col + a.shape[1]]); col += a.shape[1]
        else:
            res.append(a)
    nd.pos, nd.nor, nd.uv0, nd.uv1 = res
    nd.idx = idx
    nd.nor = nd.nor / np.maximum(np.linalg.norm(nd.nor, axis=1, keepdims=True), 1e-9)
