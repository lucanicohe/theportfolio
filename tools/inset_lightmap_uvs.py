#!/usr/bin/env python3
"""inset_lightmap_uvs.py - shrink every lightmap UV island by half a texel.

The lightmap atlas packs islands a few texels apart. Bilinear sampling at an island's
edge pulls in the neighbouring island's light, which shows as a thin bright/dark line
along big flat walls. Insetting the UVs (all vertices of one island by the same factor,
so the mapping stays continuous) keeps every sample inside its own island.

Run it after the geometry scripts and before baking:
    python3 tools/inset_lightmap_uvs.py
    python3 tools/bake_lights.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from museum_edit import Museum, LM_W, LM_H
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = Museum(os.path.join(ROOT, 'assets', 'museum.glb'))

changed = 0
for nd in m.nodes:
    if not nd.bake or len(nd.uv1) != len(nd.pos) or len(nd.idx) == 0:
        continue
    n = len(nd.pos)
    parent = np.arange(n)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for t in nd.idx:
        ra, rb, rc = find(t[0]), find(t[1]), find(t[2])
        for r in (rb, rc):
            if r != ra:
                parent[r] = ra
    comps = {}
    for v in np.unique(nd.idx):
        comps.setdefault(find(v), []).append(int(v))
    for vs in comps.values():
        uv = nd.uv1[vs]
        lo, hi = uv.min(0), uv.max(0)
        size = (hi - lo) * [LM_W, LM_H]                    # island size in texels
        s = np.maximum(1 - 2 / np.maximum(size, 3), .5)    # a full texel in from each edge
        c = (lo + hi) / 2
        nd.uv1[vs] = c + (uv - c) * s
        changed += 1

m.save(os.path.join(ROOT, 'assets', 'museum.glb'))
print('inset %d lightmap islands by a full texel' % changed)
