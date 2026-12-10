#!/usr/bin/env python3
r"""
build_intro_bay.py (v10, one room) - the intro bay of museum.glb. SAME room as the gallery: the back wall (white plaster, wainscot,
tan rail, ceiling) just steps back in the middle, with angled sides, so that part of the room is a bit deeper (see the drawing).
  python3 tools/build_intro_bay.py   reads tools/museum_base.glb, writes assets/museum.glb
  python3 tools/bake_lights.py       re-bakes light (tools/lights.json has the room lights)
Metres, y up. Gallery floor FL=1.22, gallery back wall plane z=-5.99.

  gallery back wall ----+                              +---- gallery back wall
                         \                            /          (z = -5.99)
                          \  angled side    angled   /
                           +--------+  +-----------+            (z = -10.19)  bay back wall
                                    |  |
                                    arch  -> dark red room (z -10.6 ... -16.6)
  hologram platform (octagon) stands at x=0, z=EZ, in front of the arch, half in the gallery and half in the bay.
Change the numbers in the PARAMETERS block to resize it; nothing else needs touching.
"""
import os, sys, math, copy
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import museum_edit
from museum_edit import Museum
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)

# ----------------------------------------------------------------- PARAMETERS
FL, WALL, CEIL = 1.22, -5.99, 7.2
HF   = 3.6          # bay back wall: half width (flat part)
CRUN = 3.0          # sideways run of each angled side wall  -> bay is x +-(HF+CRUN) = +-6.6 where it meets the gallery wall
D    = 4.2          # how far the bay goes back behind the gallery wall
SL = -4.0          # shift all left-side exhibits/recesses left by 4m so Goliath 9000 plaque sits cleanly on the wall
SR = 4.0           # extend right end by 4m for skeleton space
EX, EZ = 0.0, -6.8  # hologram platform centre (index.html uses the same numbers)
AR   = 1.8          # arch half width (round arch)
TH   = 0.40         # arch reveal depth (wall thickness)
RXR, RD, CR = 4.2, 6.0, 6.4   # dark red room: half width, depth, ceiling height
RUN_FL = -0.5       # the pale floor patch starts here in the gallery
# -----------------------------------------------------------------
XO = HF + CRUN
ZB = WALL - D                # bay back wall
Z0 = ZB - TH                 # far side of the arch reveal
ZR = Z0 - RD                 # red room back wall
B  = FL                    # floor level (same wood_tex level as the gallery)
m = Museum(os.path.join(HERE, 'museum_base.glb'))
museum_edit.DENSITY = 10.0

# ---- 0. extend museum left (shift x <= -12.1 by SL=-4.0, and left end x <= -58 by -2.0 more -> -66) and right (x >= 19.5 by SR=+4.0 -> +24)
_hall_uv_x = {
    'plaster_tex_2_joined': 0.125,
    'wain_tex_joined': 0.25,
    'wood_tex_joined': 1.0 / 3.0,
    'ceil_tex_joined': 0.125,
}
_hall_extend = (
    'plaster_tex_2_joined', 'wain_tex_joined', 'wood_tex_joined', 'ceil_tex_joined',
    'color_c8a870_joined', 'lime_tex_joined', 'color_e8dfc8_joined', 'window_tex_joined',
)
for nd in m.nodes:
    if len(nd.pos) == 0:
        continue
    if nd.pos[:, 0].max() <= -10.0:
        nd.pos[:, 0] += SL
    elif any(k in nd.name for k in _hall_extend):
        x = nd.pos[:, 0]
        dx = np.zeros(len(nd.pos))
        dx[x <= -12.1] += SL
        dx[x <= -58.0] += -2.0
        dx[x >= 19.5] += SR
        nd.pos[:, 0] += dx
        for k, sc in _hall_uv_x.items():
            if k in nd.name:
                # only adjust u on non-x-facing faces (walls along x, floor, ceiling) so end walls keep their z-UVs
                mask = np.abs(nd.nor[:, 0]) < 0.5
                nd.uv0[mask, 0] += dx[mask] * sc
                break

m.remove_nodes('_niche_'); m.remove_nodes('plaster_tex_3_joined_cast_nomerge'); m.remove_nodes('color_e0d8c8_joined_cast_nomerge')
for nm in ('color_262422_joined', 'sign_label_tex_joined', 'sign_label_tex_2_joined'):
    m.remove_nodes(nm)

# ---- 1. take the old gallery wall out where the bay is (x -XO..XO), the same wall is rebuilt below stepping back
exec(open(os.path.join(HERE, 'clip_helper.py')).read())
for nm in ('plaster_tex_2_joined', 'wain_tex_joined', 'lime_tex_joined'):
    m.cut_volume(nm, (-XO, FL - .05, -8.5), (XO, CEIL, -5.9))
    clip_out(m.find(nm)[0], -XO, XO, FL - .05, CEIL + .01, zlo=-8.6, zhi=-5.8)
for nd in m.find('color_c8a870_joined'):
    clip_out(nd, -XO, XO, zlo=-6.1, zhi=-5.8)

m.add_material('bay_marble', (0.93, 0.92, 0.89), rough=0.22)
m.add_material('room_floor', (0.80, 0.79, 0.82), rough=0.35)
m.add_material('room_red', (0.15, 0.018, 0.025), rough=0.9)
m.add_material('pic_cream', (0.86, 0.82, 0.72), rough=0.9)
m.add_material('plat_grey', (0.64, 0.61, 0.56), rough=0.6)
_w = copy.deepcopy(m.j['materials'][m.mat('wood_tex')]); _w['name'] = 'wood_dark'; _w['pbrMetallicRoughness']['baseColorFactor'] = [0.30, 0.22, 0.20, 1.0]; _w['pbrMetallicRoughness']['roughnessFactor'] = 0.32
m.j['materials'].append(_w); m.mat_index['wood_dark'] = len(m.j['materials']) - 1

def Q(nd, pts, n, uvscale=.5):
    """quad with the wanted normal n; keeps the point order (u = p0->p1, v = p0->p3) so tuple uv scales stay right"""
    P = [np.asarray(p, float) for p in pts]; n = np.asarray(n, float); n = n / np.linalg.norm(n)
    if np.dot(np.cross(P[1] - P[0], P[3] - P[0]), n) < 0:
        nd.quad(*P, uvscale=uvscale, normal=-n, flip=True)
    else:
        nd.quad(*P, uvscale=uvscale, normal=n)

# same materials and uv density as the gallery wall / ceiling
PL_UV, WA_UV, CE_UV = (0.125, 0.25), (0.25, 0.25), (0.125, 1.5 / 11.0)
CEIL_Y = 7.18
plaster = m.node('plaster_tex_2_bay_nocast_nomerge', 'plaster_tex_2')
wain    = m.node('wain_tex_bay_nocast_nomerge', 'wain_tex')
rail    = m.node('color_c8a870_bay_cast_nomerge', 'color_c8a870')
ceil    = m.node('ceil_tex_bay_nocast_nomerge', 'ceil_tex')
floor   = m.node('wood_tex_bay_nocast_nomerge', 'wood_tex')
inlay   = m.node('bay_marble_inlay_nocast_nomerge', 'bay_marble')

def wall_seg(A, Bp, y0, y1, node, uv, u_off=0.0):
    """one vertical wall strip between plan points A,Bp (x,z), facing into the bay"""
    dx, dz = Bp[0] - A[0], Bp[1] - A[1]; n = (-dz, 0, dx)
    Q(node, [(A[0], y0, A[1]), (Bp[0], y0, Bp[1]), (Bp[0], y1, Bp[1]), (A[0], y1, A[1])], n, uv)
    # set continuous world-space v and u_off-aligned u on the just-added quad
    node.uv0[-4:, 0] += u_off
    node.uv0[-4:, 1] = np.array([y0 - 1.2, y0 - 1.2, y1 - 1.2, y1 - 1.2]) * uv[1]
def wall_full(A, Bp, u_pl=0.0, u_wa=0.0):
    """wainscot + rail + plaster, exactly like the gallery wall"""
    wall_seg(A, Bp, FL, 2.10, wain, WA_UV, u_wa)
    dx, dz = Bp[0] - A[0], Bp[1] - A[1]; L = math.hypot(dx, dz); nx, nz = -dz / L * .012, dx / L * .012
    Q(rail, [(A[0] + nx, 2.06, A[1] + nz), (Bp[0] + nx, 2.06, Bp[1] + nz), (Bp[0] + nx, 2.14, Bp[1] + nz), (A[0] + nx, 2.14, A[1] + nz)], (-dz, 0, dx))
    wall_seg(A, Bp, 2.10, CEIL, plaster, PL_UV, u_pl)

# ---- 2. the wall that steps back: angled side, flat back wall with the arch, angled side
L0, L1, R1, R0 = (-XO, WALL), (-HF, ZB), (HF, ZB), (XO, WALL)
ang_len = math.hypot(CRUN, D)
wall_full(L0, L1, -XO * PL_UV[0], -XO * WA_UV[0])
wall_full(R1, R0, HF * PL_UV[0], HF * WA_UV[0])
wall_full((-HF, ZB), (-AR, ZB), -HF * PL_UV[0], -HF * WA_UV[0])
wall_full((AR, ZB), (HF, ZB), AR * PL_UV[0], AR * WA_UV[0])          # piers each side of the arch
ys, N = FL + 3.4, 16
ax = [-AR + 2 * AR * i / N for i in range(N + 1)]; ay = [ys + math.sqrt(max(AR * AR - x * x, 0)) for x in ax]
for i in range(N):                                                       # wall above the arch
    Q(plaster, [(ax[i], ay[i], ZB), (ax[i + 1], ay[i + 1], ZB), (ax[i + 1], CEIL, ZB), (ax[i], CEIL, ZB)], (0, 0, 1), PL_UV)
    plaster.uv0[-4:, 0] = np.array([ax[i], ax[i + 1], ax[i + 1], ax[i]]) * PL_UV[0]
    plaster.uv0[-4:, 1] = np.array([ay[i] - 1.2, ay[i + 1] - 1.2, CEIL - 1.2, CEIL - 1.2]) * PL_UV[1]
    mx, my = (ax[i] + ax[i + 1]) / 2, (ay[i] + ay[i + 1]) / 2           # arch soffit
    Q(plaster, [(ax[i], ay[i], ZB), (ax[i + 1], ay[i + 1], ZB), (ax[i + 1], ay[i + 1], Z0), (ax[i], ay[i], Z0)], (-mx, ys - my, 0), PL_UV)
for sx in (-1, 1):                                                       # arch reveals
    Q(plaster, [(sx * AR, FL, ZB), (sx * AR, ys, ZB), (sx * AR, ys, Z0), (sx * AR, FL, Z0)], (-sx, 0, 0), PL_UV)
    plaster.uv0[-4:, 1] = np.array([FL - 1.2, ys - 1.2, ys - 1.2, FL - 1.2]) * PL_UV[1]
# ceiling: the gallery ceiling carries on over the bay (split into center rect + side triangles for undistorted UVs)
def add_tri(nd, p0, p1, p2, nrm, uv_fn):
    P0, P1, P2, N = np.asarray(p0, float), np.asarray(p1, float), np.asarray(p2, float), np.asarray(nrm, float)
    if np.dot(np.cross(P1 - P0, P2 - P0), N) < 0:
        P1, P2 = P2, P1
    b = nd._add_verts(np.array([P0, P1, P2], float), np.tile(N, (3, 1)), np.array([uv_fn(P0), uv_fn(P1), uv_fn(P2)], float))
    nd._tri(b, b + 1, b + 2)
    xs = [P0[0], P1[0], P2[0]]; zs = [P0[2], P1[2], P2[2]]
    w = max(xs) - min(xs); h = max(zs) - min(zs)
    u0, v0 = min(xs), min(zs)
    uvs = [((p[0] - u0) / max(w, 1e-4), (p[2] - v0) / max(h, 1e-4)) for p in (P0, P1, P2)]
    nd.islands.append(dict(verts=[b, b + 1, b + 2], uvs=uvs, w=w, h=h))
ceil_uv = lambda p: (p[0] * CE_UV[0], (p[2] + 6.0) * CE_UV[1])
Q(ceil, [(-HF, CEIL_Y, -6.0), (HF, CEIL_Y, -6.0), (HF, CEIL_Y, ZB), (-HF, CEIL_Y, ZB)], (0, -1, 0), CE_UV)
ceil.uv0[-4:] = np.array([ceil_uv(p) for p in [(-HF, CEIL_Y, -6.0), (HF, CEIL_Y, -6.0), (HF, CEIL_Y, ZB), (-HF, CEIL_Y, ZB)]])
add_tri(ceil, (-XO, CEIL_Y, -6.0), (-HF, CEIL_Y, -6.0), (-HF, CEIL_Y, ZB), (0, -1, 0), ceil_uv)
add_tri(ceil, (HF, CEIL_Y, -6.0), (XO, CEIL_Y, -6.0), (HF, CEIL_Y, ZB), (0, -1, 0), ceil_uv)

# ---- 3. continuous wood floor in the bay (matching museum_base.glb wood_tex) and inlay rings
fl_uv = lambda p: (p[0] / 3.0, (5.0 - p[2]) * (3.5 / 11.0))
Q(floor, [(-HF, B, WALL), (HF, B, WALL), (HF, B, ZB), (-HF, B, ZB)], (0, 1, 0), .25)
floor.uv0[-4:] = np.array([fl_uv(p) for p in [(-HF, B, WALL), (HF, B, WALL), (HF, B, ZB), (-HF, B, ZB)]])
add_tri(floor, (-XO, B, WALL), (-HF, B, ZB), (-HF, B, WALL), (0, 1, 0), fl_uv)
add_tri(floor, (HF, B, WALL), (HF, B, ZB), (XO, B, WALL), (0, 1, 0), fl_uv)
Q(inlay, [(-AR, B + .001, ZB), (AR, B + .001, ZB), (AR, B + .001, Z0), (-AR, B + .001, Z0)], (0, 1, 0))
def oct_pts(a):
    R = a / math.cos(math.pi / 8)
    return [(EX + R * math.cos(math.pi / 8 + k * math.pi / 4), EZ + R * math.sin(math.pi / 8 + k * math.pi / 4)) for k in range(8)]
def oct_ring(nd, y, a0, a1):
    P0, P1 = oct_pts(a0), oct_pts(a1)
    for k in range(8):
        k2 = (k + 1) % 8
        Q(nd, [(P0[k][0], y, P0[k][1]), (P0[k2][0], y, P0[k2][1]), (P1[k2][0], y, P1[k2][1]), (P1[k][0], y, P1[k][1])], (0, 1, 0))
def oct_side(nd, a, y0, y1):
    P = oct_pts(a)
    for k in range(8):
        k2 = (k + 1) % 8
        Q(nd, [(P[k][0], y0, P[k][1]), (P[k2][0], y0, P[k2][1]), (P[k2][0], y1, P[k2][1]), (P[k][0], y1, P[k][1])],
          ((P[k][0] + P[k2][0]) / 2 - EX, 0, (P[k][1] + P[k2][1]) / 2 - EZ))
plat = m.node('plat_grey_platform_cast_nomerge', 'plat_grey'); top = m.node('bay_marble_platform_cast_nomerge', 'bay_marble')
oct_side(plat, 1.50, B, B + .24); oct_ring(plat, B + .24, 1.12, 1.50)
oct_side(top, 1.12, B + .24, B + .29); oct_ring(top, B + .29, .48, 1.12)
ped = m.node('bay_marble_pedestal_cast_nomerge', 'bay_marble')
ped.box((EX - .48, B + .29, EZ - .48), (EX + .48, B + .47, EZ + .48), uvscale=.5, skip={'-y'})

# ---- 4. dark red room beyond the arch
red = m.node('room_red_red_nocast_nomerge', 'room_red'); wd = m.node('wood_dark_red_nocast_nomerge', 'wood_dark')
Q(wd, [(-RXR, B, Z0), (RXR, B, Z0), (RXR, B, ZR), (-RXR, B, ZR)], (0, 1, 0), uvscale=.25)
Q(red, [(-RXR, CR, Z0), (RXR, CR, Z0), (RXR, CR, ZR), (-RXR, CR, ZR)], (0, -1, 0))
Q(red, [(-RXR, B, ZR), (RXR, B, ZR), (RXR, CR, ZR), (-RXR, CR, ZR)], (0, 0, 1))
for sx in (-1, 1):
    Q(red, [(sx * RXR, B, Z0), (sx * RXR, B, ZR), (sx * RXR, CR, ZR), (sx * RXR, CR, Z0)], (-sx, 0, 0))
# front wall of the red room, left and right of the arch (faces into the red room)
for sx in (-1, 1):
    Q(red, [(sx * AR, B, Z0), (sx * RXR, B, Z0), (sx * RXR, CR, Z0), (sx * AR, CR, Z0)], (0, 0, -1))
fr = m.node('wood_dark_frame_cast_nomerge', 'wood_dark'); pc = m.node('pic_cream_frame_nocast_nomerge', 'pic_cream')
fr.box((-1.55, FL + 2.15, ZR), (-.45, FL + 3.0, ZR + .06), uvscale=.5, skip={'-z'})
pc.box((-1.47, FL + 2.23, ZR + .06), (-.53, FL + 2.92, ZR + .065), uvscale=.5, skip={'-z', '-x', '+x', '-y', '+y'})

out = os.path.join(ROOT, 'assets', 'museum.glb')
if len(sys.argv) > 1: out = sys.argv[1]
os.makedirs(os.path.dirname(out), exist_ok=True)
m.pack_and_save(out)
print('built', out, '| bay z %.2f .. %.2f, platform z %.2f, red room z %.2f .. %.2f' % (WALL, ZB, EZ, Z0, ZR))
