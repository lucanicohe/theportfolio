#!/usr/bin/env python3
"""room_floor_wood.py - small lobby/room geometry fixes on assets/museum.glb.

1. the three section rooms and the red room all get the hall's wooden floor (one texture
   everywhere; the red room stays dark because of its light, not a different material)
2. the intro bay ceiling is extended over the top of its back wall, so the 2 cm strip of wall
   above the ceiling (the thin bright line) is covered

Run it after the geometry scripts, then re-bake:
    python3 tools/room_floor_wood.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from museum_edit import Museum

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = Museum(os.path.join(ROOT, 'assets', 'museum.glb'))

wood = m.mat('wood_tex')
UV = {'room_floor_marble_tex': 0.32 / 0.56, 'wood_dark': 0.32 / 0.25}   # -> the hall's 0.32 repeats per metre
switched = []
for nd in m.nodes:
    name = m.j['materials'][nd.mat]['name']
    if name in UV:
        nd.mat = wood
        nd.uv0 = nd.uv0 * UV[name]
        switched.append(nd.name)

moved = 0
for nd in m.find('ceil_tex_bay'):
    hit = abs(nd.pos[:, 2] + 10.19) < 1e-3
    nd.pos[hit, 2] = -10.59
    moved += int(hit.sum())

m.save(os.path.join(ROOT, 'assets', 'museum.glb'))
print('wood floor on: %s' % ', '.join(switched) if switched else 'floors already wood')
print('ceiling extended over the wall top: %d vertices' % moved)
