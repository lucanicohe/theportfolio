#!/usr/bin/env python3
"""build_red_room.py - extends the red room behind the three hall rooms and opens them into it.

What it does to assets/museum.glb:
  * the three back rooms lose their exhibition wall paintings and get a big opening in the back wall
  * one long red room (same materials as the red room behind the intro) is built behind them
  * the west wall of the intro red room gets a doorway into it

It edits the CURRENT assets/museum.glb (which already contains the intro bay from build_intro_bay.py)
and keeps everything else. Afterwards: python3 tools/bake_lights.py (or Bake_Lights.command).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import museum_edit
from museum_edit import Museum
museum_edit.DENSITY = 12   # the new red room is dim and soft: 12 texels/m packs into the free atlas space

ROOMS = [(-57.85, -46.26), (-41.85, -30.26), (-25.85, -14.26)]   # dance, golem, statue
X0, X1 = -57.85, -4.20    # long red room west/east (east = west wall of the intro red room)
Z0, Z1 = -16.59, -12.00   # back / front
Y0, Y1 = 1.22, 6.00       # floor / ceiling
CHUNK = 5.9              # lightmap islands stay small enough to pack
RED_UV, WOOD_UV = .5, .25

m = Museum(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'museum.glb'))

# ---- empty the three rooms -------------------------------------------------
m.remove_nodes('dusk_painting_tex')        # the five paintings on the back wall
m.remove_nodes('color_d4a84a_metal')        # their frames
m.remove_nodes('wood_dark_frame')           # the painting in the red room
m.remove_nodes('pic_cream_frame')
for a, b in ROOMS:                         # one big opening per room: 1 m frame left/right, floor to ceiling
    for nm in ('room_wall_back_tex', 'room_dado_tex', 'room_cornice_dentils_tex', 'color_d2ccbc'):
        m.cut_volume(nm, [a + 1.0, 1.20, -12.20], [b - 1.0, 6.00, -11.70])

# ---- the long red room -----------------------------------------------------
red = m.node('red_room_long_nocast_nomerge', 'room_red')
wood = m.node('red_room_long_floor_nocast_nomerge', 'wood_dark')

def wall_z(n, z, a, b, y0, y1, uv, face_pos):
    """vertical wall at z, from x=a..b, split into chunks. face_pos=True -> seen from +z"""
    x = a
    while x < b - 1e-6:
        x2 = min(b, x + CHUNK)
        if face_pos:
            n.quad((x, y0, z), (x2, y0, z), (x2, y1, z), (x, y1, z), uvscale=uv)
        else:
            n.quad((x, y0, z), (x, y1, z), (x2, y1, z), (x2, y0, z), uvscale=uv)
        x = x2

def wall_x(n, x, a, b, y0, y1, uv, face_pos):
    """vertical wall at x, from z=a..b. face_pos=True -> seen from +x"""
    z = a
    while z < b - 1e-6:
        z2 = min(b, z + CHUNK)
        if face_pos:
            n.quad((x, y0, z2), (x, y0, z), (x, y1, z), (x, y1, z2), uvscale=uv)
        else:
            n.quad((x, y0, z), (x, y0, z2), (x, y1, z2), (x, y1, z), uvscale=uv)
        z = z2

def floor_h(n, y, xa, xb, za, zb, uv):
    """horizontal plane at y facing up, chunked along x"""
    x = xa
    while x < xb - 1e-6:
        x2 = min(xb, x + CHUNK)
        n.quad((x, y, zb), (x2, y, zb), (x2, y, za), (x, y, za), uvscale=uv)
        x = x2

def ceil_h(n, y, xa, xb, za, zb, uv):
    """horizontal plane at y facing down, chunked along x"""
    x = xa
    while x < xb - 1e-6:
        x2 = min(xb, x + CHUNK)
        n.quad((x, y, za), (x2, y, za), (x2, y, zb), (x, y, zb), uvscale=uv)
        x = x2

wall_z(red, Z0, X0, X1, Y0, Y1, RED_UV, True)        # back wall, faces the room
wall_x(red, X0, Z0, Z1, Y0, Y1, RED_UV, True)        # west end wall, faces the room
floor_h(wood, Y0, X0, X1, Z0, Z1, WOOD_UV)           # floor
# ceiling exactly at wall height (no slit), but never coplanar with the rooms' ceiling slab (it covers z -12.10..-12)
ceil_h(red, Y1, X0, -14.26, Z0, -12.10, RED_UV)
ceil_h(red, Y1, -14.26, X1, Z0, Z1, RED_UV)
# front wall at z = Z1, everywhere except the three openings, faces the red room (-z)
for a, b in [(-57.85, -56.85), (-47.26, -40.85), (-31.26, -24.85), (-15.26, X1)]:
    wall_z(red, Z1, a, b, Y0, Y1, RED_UV, False)

# ---- doorway from the intro red room into the extension --------------------
m.cut_volume('room_red_red', [-4.3, 1.30, -15.90], [-4.1, 4.20, -12.70])

m.pack_and_save(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'museum.glb'))
