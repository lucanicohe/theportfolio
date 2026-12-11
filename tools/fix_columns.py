#!/usr/bin/env python3
"""fix_columns.py - rebuild the hall column shafts as clean tapered cylinders.

Some of the six columns were stored as two overlapping cylinders with different radii,
so one surface pokes through the other (the white strip on the shaft). The others are
single clean shafts (y 1.44..5.29, radius 0.316 -> 0.277, 56 segments, uv 0..1).

This removes every shaft triangle near the six column axes and builds six identical clean
shafts, so it is idempotent (running it twice gives the same result).

Run it after the geometry scripts, then re-bake:
    python3 tools/fix_columns.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from museum_edit import Museum
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AXES = [(-54.65, -6.75), (-49.48, -6.75), (-38.65, -6.75), (-33.46, -6.75), (-22.58, -6.75), (-17.46, -6.75)]

m = Museum(os.path.join(ROOT, 'assets', 'museum.glb'))
nd = m.find('column_shaft_tex')[0]
keep = []
for t in nd.idx:
    c = nd.pos[t].mean(0)
    if any(abs(c[0] - ax) < 1.3 and abs(c[2] - az) < 1.3 for ax, az in AXES):
        continue
    keep.append(t)
nd.idx = np.array(keep, np.int64).reshape(-1, 3)
for ax, az in AXES:
    nd.shaft(ax, az, 1.44, 5.29, 0.316, 0.277, seg=56, u_rep=1.0, v_rep=1.0)

# the base and capital moldings have the same double-shell problem: rebuild them as clean rings
dec = m.find('color_aaa292')[0]
keep = []
for t in dec.idx:
    c = dec.pos[t].mean(0)
    if any(abs(c[0] - ax) < 1.0 and abs(c[2] - az) < 1.0 for ax, az in AXES):
        continue
    keep.append(t)
dec.idx = np.array(keep, np.int64).reshape(-1, 3)
BASE = [(1.10, 1.18, .47, .47), (1.18, 1.30, .44, .40), (1.30, 1.44, .40, .316)]
CAP = [(5.29, 5.40, .277, .30), (5.40, 5.52, .30, .45), (5.52, 5.65, .45, .56)]
for ax, az in AXES:
    for y0, y1, r0, r1 in BASE + CAP:
        dec.shaft(ax, az, y0, y1, r0, r1, seg=56, u_rep=1.0, v_rep=1.0)

m.pack_and_save(os.path.join(ROOT, 'assets', 'museum.glb'))
print('six clean shafts, %d triangles, %d vertices in column_shaft_tex' % (len(nd.idx), len(nd.pos)))
