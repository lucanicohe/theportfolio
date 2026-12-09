#!/usr/bin/env python3
"""
museum_edit.py - edit museum.glb from Python. No Blender needed (python3 + numpy + Pillow + scipy).

WHAT IT GIVES YOU
  * load a .glb, change it, save it (textures stay external, material names stay the same, so the page keeps working)
  * cut a rectangular hole through the existing flat walls (the UVs of the pieces that are left stay correct)
  * add new geometry: boxes, quads, tapered round columns, with texture UVs and *lightmap UVs* (TEXCOORD_1)
  * pack the lightmap UVs of all new faces into the free space of the lightmap atlas automatically,
    so you never touch lightmap UVs by hand. Afterwards run  tools/bake_lights.py  to bake the light.

TYPICAL USE (see build_intro_bay.py, which is the real example):
    from museum_edit import Museum
    m = Museum('tools/museum_base.glb')            # always start from the untouched base model
    m.remove_nodes('niche')                        # delete nodes whose name contains 'niche'
    m.cut_volume('plaster_tex_2', lo, hi)          # hole through flat wall faces inside this box
    n = m.node('wain_tex_myroom_nocast_nomerge', 'wain_tex')   # new node, uses the existing material wain_tex
    n.box((x0,y0,z0), (x1,y1,z1), uvscale=0.25)    # six faces, textured and baked
    m.pack_and_save('assets/museum.glb')

NAMING RULES (same as the page and the baker):  *_nocast = does not cast shadows,  *_cast = always casts,
  *_nomerge = stays its own object in the page.  Materials called  unlit*  or  *_metal  are not baked.
  Nodes without lightmap UVs (bake=False) are lit live by the page's lights (use for glass, brass, hidden backs).
"""
import json, math, struct, re
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
LM_W, LM_H, DENSITY = 2048, 1200, 20.0          # lightmap atlas size and texels per metre used inside the building
GUTTER = 2


# ---------------------------------------------------------------- glb io
def _read_glb(path):
    b = open(path, 'rb').read()
    off, j, binchunk = 12, None, None
    while off < len(b):
        ln, tp = struct.unpack('<II', b[off:off + 8])
        d = b[off + 8: off + 8 + ln]
        if tp == 0x4E4F534A:
            j = json.loads(d)
        elif tp == 0x004E4942 and binchunk is None:
            binchunk = d
        off += 8 + ln
    return j, binchunk


def _acc(j, binchunk, i):
    a = j['accessors'][i]
    bv = j['bufferViews'][a['bufferView']]
    dt = np.dtype(CT[a['componentType']])
    n = NC[a['type']]
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride', 0) or dt.itemsize * n
    cnt = a['count']
    raw = np.frombuffer(binchunk, dtype=np.uint8, count=stride * (cnt - 1) + dt.itemsize * n, offset=start)
    arr = np.lib.stride_tricks.as_strided(raw, shape=(cnt, dt.itemsize * n), strides=(stride, 1)).copy()
    return arr.view(dt).reshape(cnt, n)


def _unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


# ---------------------------------------------------------------- nodes
class Node:
    def __init__(self, name, mat, pos=None, nor=None, uv0=None, uv1=None, idx=None, bake=True):
        self.name, self.mat, self.bake = name, mat, bake
        self.pos = np.zeros((0, 3)) if pos is None else np.asarray(pos, float)
        self.nor = np.zeros((0, 3)) if nor is None else np.asarray(nor, float)
        self.uv0 = np.zeros((0, 2)) if uv0 is None else np.asarray(uv0, float)
        self.uv1 = np.zeros((0, 2)) if uv1 is None else np.asarray(uv1, float)
        self.idx = np.zeros((0, 3), np.int64) if idx is None else np.asarray(idx, np.int64)
        self.islands = []        # new faces still waiting for a lightmap rectangle: dict(verts=[vertex ids], uvs=[(s,t)], w, h)
        self.museum = None

    # -- raw vertex/triangle appenders
    def _add_verts(self, pos, nor, uv0, uv1=None):
        base = len(self.pos)
        self.pos = np.vstack([self.pos, pos])
        self.nor = np.vstack([self.nor, nor])
        self.uv0 = np.vstack([self.uv0, uv0])
        self.uv1 = np.vstack([self.uv1, uv1 if uv1 is not None else np.zeros((len(pos), 2))])
        return base

    def _tri(self, a, b, c):
        self.idx = np.vstack([self.idx, [[a, b, c]]])

    # -- quad: p0->p1 runs along texture u, p0->p3 along texture v. Seen from the front the corners run counter-clockwise.
    def quad(self, p0, p1, p2, p3, uvscale=0.5, uvoff=(0, 0), uv_u=None, uv_v=None, normal=None, bake=None, flip=False):
        P = [np.asarray(p, float) for p in (p0, p1, p2, p3)]
        eu, ev = P[1] - P[0], P[3] - P[0]
        nrm = np.cross(eu, ev)
        nrm = _unit(nrm) if normal is None else _unit(normal)
        if flip:
            nrm = -nrm
        su = uvscale[0] if isinstance(uvscale, (tuple, list)) else uvscale
        sv = uvscale[1] if isinstance(uvscale, (tuple, list)) else uvscale
        lu, lv = np.linalg.norm(eu), np.linalg.norm(ev)
        uvs = [(uvoff[0], uvoff[1]), (uvoff[0] + lu * su, uvoff[1]), (uvoff[0] + lu * su, uvoff[1] + lv * sv), (uvoff[0], uvoff[1] + lv * sv)]
        if uv_u is not None:       # explicit texture extent instead of a metric scale: (u0,u1,v0,v1)
            u0, u1, v0, v1 = uv_u
            uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        base = self._add_verts(np.array(P), np.tile(nrm, (4, 1)), np.array(uvs))
        if flip:
            self._tri(base, base + 2, base + 1); self._tri(base, base + 3, base + 2)
        else:
            self._tri(base, base + 1, base + 2); self._tri(base, base + 2, base + 3)
        if self.bake if bake is None else bake:
            self.islands.append(dict(verts=[base, base + 1, base + 2, base + 3], uvs=[(0, 0), (1, 0), (1, 1), (0, 1)], w=lu, h=lv))
        return base

    # -- box, all six faces (skip some with skip={'-x','+y',...}); uvscale = textures per metre
    def box(self, lo, hi, uvscale=0.5, skip=(), per_face_scale=None):
        x0, y0, z0 = lo; x1, y1, z1 = hi
        sc = lambda k: (per_face_scale or {}).get(k, uvscale)
        F = {
            '+z': [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
            '-z': [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)],
            '+x': [(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)],
            '-x': [(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)],
            '+y': [(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)],
            '-y': [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)],
        }
        for k, c in F.items():
            if k not in skip:
                self.quad(*c, uvscale=sc(k))

    # -- tapered round shaft (36-sided like the outside columns). Circumference is one texture 'u' repeat times u_rep.
    def shaft(self, cx, cz, y0, y1, r0, r1, seg=36, u_rep=1.0, v_rep=1.0, bake=None):
        k = np.arange(seg + 1)
        ang = k / seg * 2 * math.pi
        rows = []
        for y, r in ((y0, r0), (y1, r1)):
            rows.append(np.stack([cx + r * np.cos(ang), np.full(seg + 1, y), cz + r * np.sin(ang)], 1))
        slope = (r0 - r1) / (y1 - y0)
        nrm = np.stack([np.cos(ang), np.full(seg + 1, slope), np.sin(ang)], 1)
        nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
        uv = np.stack([k / seg * u_rep, np.zeros(seg + 1)], 1)
        uvt = np.stack([k / seg * u_rep, np.full(seg + 1, v_rep)], 1)
        base = self._add_verts(np.vstack(rows), np.vstack([nrm, nrm]), np.vstack([uv, uvt]))
        for i in range(seg):
            a, b, c, d = base + i, base + i + 1, base + seg + 1 + i + 1, base + seg + 1 + i
            # outward normal is (cos,sin): triangle order chosen so the face looks outward
            self._tri(a, d, c); self._tri(a, c, b)
        if self.bake if bake is None else bake:
            circ = 2 * math.pi * (r0 + r1) / 2
            self.islands.append(dict(verts=list(range(base, base + 2 * (seg + 1))),
                                     uvs=[(i / seg, 0) for i in k] + [(i / seg, 1) for i in k], w=circ, h=y1 - y0))

    # -- short round rod along z (brass clamps, push buttons); outer wall + front cap
    def rod_z(self, cx, cy, z0, z1, r, seg=14, cap=True):
        k = np.arange(seg + 1); ang = k / seg * 2 * math.pi
        ring = lambda z: np.stack([cx + r * np.cos(ang), cy + r * np.sin(ang), np.full(seg + 1, z)], 1)
        nrm = np.stack([np.cos(ang), np.sin(ang), np.zeros(seg + 1)], 1)
        base = self._add_verts(np.vstack([ring(z0), ring(z1)]), np.vstack([nrm, nrm]), np.zeros((2 * (seg + 1), 2)))
        for i in range(seg):
            a, b, c, d = base + i, base + i + 1, base + seg + 1 + i + 1, base + seg + 1 + i
            self._tri(a, b, c); self._tri(a, c, d)
        if cap:
            cb = self._add_verts(np.vstack([[cx, cy, z1], ring(z1)]), np.tile([0, 0, 1.0], (seg + 2, 1)), np.zeros((seg + 2, 2)))
            for i in range(seg):
                self._tri(cb, cb + 1 + i, cb + 2 + i)


# ---------------------------------------------------------------- the museum
class Museum:
    def __init__(self, path):
        j, b = _read_glb(path)
        self.j = j
        self.nodes = []
        self.mat_index = {m['name']: i for i, m in enumerate(j['materials'])}
        for n in j['nodes']:
            m = j['meshes'][n['mesh']]
            p = m['primitives'][0]
            at = p['attributes']
            nd = Node(n.get('name', ''), p['material'],
                      _acc(j, b, at['POSITION']).astype(float),
                      _acc(j, b, at['NORMAL']).astype(float) if 'NORMAL' in at else np.zeros((len(_acc(j, b, at['POSITION'])), 3)),
                      _acc(j, b, at['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in at else np.zeros((len(_acc(j, b, at['POSITION'])), 2)),
                      _acc(j, b, at['TEXCOORD_1']).astype(float) if 'TEXCOORD_1' in at else None,
                      _acc(j, b, p['indices']).reshape(-1, 3).astype(np.int64))
            nd.bake = 'TEXCOORD_1' in at
            nd.museum = self
            self.nodes.append(nd)

    # ---- materials
    def mat(self, name):
        return self.mat_index[name]

    def add_material(self, name, color, rough=0.8, metal=0.0, alpha=None, unlit=False, emissive=None):
        c = list(color) + ([1.0] if len(color) == 3 else [])
        if alpha is not None:
            c[3] = alpha
        m = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': c, 'metallicFactor': metal, 'roughnessFactor': rough}}
        if alpha is not None:
            m['alphaMode'] = 'BLEND'; m['doubleSided'] = True
        if unlit:
            m['extensions'] = {'KHR_materials_unlit': {}}
        if emissive:
            m['emissiveFactor'] = list(emissive)
        self.j['materials'].append(m)
        self.mat_index[name] = len(self.j['materials']) - 1
        return self.mat_index[name]

    # ---- nodes
    def node(self, name, material, bake=True):
        """create (or fetch) a new node called `name` that uses the existing/new material `material`"""
        for n in self.nodes:
            if n.name == name:
                return n
        nd = Node(name, self.mat(material) if isinstance(material, str) else material, bake=bake)
        nd.museum = self
        self.nodes.append(nd)
        return nd

    def find(self, text):
        return [n for n in self.nodes if text in n.name]

    def remove_nodes(self, text):
        self.nodes = [n for n in self.nodes if text not in n.name]

    def shift_nodes(self, text, d):
        for n in self.find(text):
            n.pos = n.pos + np.asarray(d, float)

    # ---- rectangle faces of existing (axis aligned) geometry
    @staticmethod
    def _rect_faces(nd):
        """group the triangles of nd into axis-aligned rectangles. returns list of (axis, coord, (a0,a1,b0,b1), [tri ids])"""
        groups = {}
        for t, tri in enumerate(nd.idx):
            P = nd.pos[tri]
            for ax in range(3):
                if np.ptp(P[:, ax]) < 1e-5:
                    o = [k for k in range(3) if k != ax]
                    key = (ax, round(float(P[0, ax]), 4), round(float(P[:, o[0]].min()), 4), round(float(P[:, o[0]].max()), 4),
                           round(float(P[:, o[1]].min()), 4), round(float(P[:, o[1]].max()), 4))
                    groups.setdefault(key, []).append(t)
                    break
        out = []
        for k, ts in groups.items():
            if len(ts) == 2 and k[3] - k[2] > 1e-4 and k[5] - k[4] > 1e-4:
                out.append((k[0], k[1], (k[2], k[3], k[4], k[5]), ts))
        return out

    def cut_volume(self, name_text, lo, hi, eps=1e-4):
        """Make a hole through every flat rectangle of the nodes whose name contains name_text:
        a face whose plane lies inside the box lo..hi loses the part of it that is inside the box.
        UVs (texture AND lightmap) of the pieces that remain are cut from the original mapping, so nothing needs re-baking by hand."""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        for nd in self.find(name_text):
            drop, newfaces = [], []
            for ax, c, (a0, a1, b0, b1), ts in self._rect_faces(nd):
                if not (lo[ax] - eps < c < hi[ax] + eps):
                    continue
                o = [k for k in range(3) if k != ax]
                H = (max(a0, lo[o[0]]), min(a1, hi[o[0]]), max(b0, lo[o[1]]), min(b1, hi[o[1]]))
                if H[0] >= H[1] - 1e-6 or H[2] >= H[3] - 1e-6:
                    continue
                tri = nd.idx[ts[0]]
                P = nd.pos[tri]
                # affine map: world (o0,o1) -> uv0 / uv1
                A = np.array([[P[k, o[0]], P[k, o[1]], 1.0] for k in range(3)])
                cu0 = np.linalg.solve(A, nd.uv0[tri]) if abs(np.linalg.det(A)) > 1e-12 else None
                cu1 = np.linalg.solve(A, nd.uv1[tri]) if len(nd.uv1) == len(nd.pos) and nd.bake and abs(np.linalg.det(A)) > 1e-12 else None
                if cu0 is None:
                    continue
                nrm = nd.nor[tri].mean(0); nrm = nrm / np.linalg.norm(nrm)
                pieces = _subtract((a0, a1, b0, b1), H)
                drop += ts
                for pc in pieces:
                    newfaces.append((ax, c, pc, o, cu0, cu1, nrm))
            if not drop:
                continue
            keep = np.ones(len(nd.idx), bool); keep[drop] = False
            nd.idx = nd.idx[keep]
            for ax, c, (u0, u1, v0, v1), o, cu0, cu1, nrm in newfaces:
                corners = []
                for (a, b) in ((u0, v0), (u1, v0), (u1, v1), (u0, v1)):
                    p = np.zeros(3); p[ax] = c; p[o[0]] = a; p[o[1]] = b
                    corners.append(p)
                corners = np.array(corners)
                uv0 = np.array([np.array([p[o[0]], p[o[1]], 1.0]) @ cu0 for p in corners])
                uv1 = np.array([np.array([p[o[0]], p[o[1]], 1.0]) @ cu1 for p in corners]) if cu1 is not None else None
                base = nd._add_verts(corners, np.tile(nrm, (4, 1)), uv0, uv1)
                t1, t2 = (base, base + 1, base + 2), (base, base + 2, base + 3)
                for t in (t1, t2):
                    g = np.cross(nd.pos[t[1]] - nd.pos[t[0]], nd.pos[t[2]] - nd.pos[t[0]])
                    nd._tri(*(t if g @ nrm > 0 else (t[0], t[2], t[1])))

    # ---- lightmap packing
    def _coverage(self):
        cov = np.zeros((LM_H, LM_W), bool)
        for nd in self.nodes:
            mat = self.j['materials'][nd.mat]['name']
            if not nd.bake or len(nd.uv1) != len(nd.pos) or len(nd.idx) == 0:
                continue
            if mat.endswith('_metal') or mat.startswith('unlit') or re.match(r'^(grass|pavement)_tex', mat):
                continue
            uv = nd.uv1[nd.idx]
            px, py = uv[:, :, 0] * LM_W, uv[:, :, 1] * LM_H
            for t in range(len(uv)):
                x0, x1 = max(int(math.floor(px[t].min())), 0), min(int(math.ceil(px[t].max())), LM_W - 1)
                y0, y1 = max(int(math.floor(py[t].min())), 0), min(int(math.ceil(py[t].max())), LM_H - 1)
                if x1 < x0 or y1 < y0:
                    continue
                if (x1 - x0) > 400 or (y1 - y0) > 400:
                    cov[y0:y1 + 1, x0:x1 + 1] = True      # huge triangles: be safe, reserve the bounding box
                    continue
                X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
                (ax, ay), (bx, by), (cx, cy) = [(px[t][k], py[t][k]) for k in range(3)]
                den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if abs(den) < 1e-9:
                    continue
                a = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / den
                b = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / den
                c = 1 - a - b
                cov[y0:y1 + 1, x0:x1 + 1] |= (a >= -.02) & (b >= -.02) & (c >= -.02)
        from scipy.ndimage import binary_dilation
        return binary_dilation(cov, iterations=GUTTER)

    def pack_lightmaps(self):
        isl = [(nd, i) for nd in self.nodes for i in nd.islands]
        if not isl:
            return
        occ = self._coverage()
        free0 = 1 - occ.mean()
        rects = []
        for nd, i in isl:
            w = max(int(math.ceil(i['w'] * DENSITY)), 2); h = max(int(math.ceil(i['h'] * DENSITY)), 2)
            rects.append([nd, i, w, h])
        rects.sort(key=lambda r: -(r[2] * r[3]))
        for r in rects:
            nd, i, w, h = r
            ww, hh = w + GUTTER, h + GUTTER
            ii = np.zeros((LM_H + 1, LM_W + 1), np.int32)
            ii[1:, 1:] = occ.astype(np.int32).cumsum(0).cumsum(1)
            S = ii[hh:, ww:] - ii[:-hh, ww:] - ii[hh:, :-ww] + ii[:-hh, :-ww]
            ok = np.argwhere(S == 0)
            if len(ok) == 0:
                raise SystemExit('lightmap atlas is full: not enough free texels for %s (%dx%d)' % (nd.name, w, h))
            y, x = ok[0]
            occ[y:y + hh, x:x + ww] = True
            for vid, (s, t) in zip(i['verts'], i['uvs']):
                nd.uv1[vid] = ((x + GUTTER / 2 + s * w) / LM_W, (y + GUTTER / 2 + t * h) / LM_H)
            i['placed'] = True
        print('lightmap packing: %d islands placed, atlas free space %.1f%% -> %.1f%%' % (len(rects), free0 * 100, (1 - occ.mean()) * 100))
        for nd in self.nodes:
            nd.islands = []

    # ---- write
    def save(self, path):
        for nd in self.nodes:       # nodes that should be baked but whose uv1 array is shorter (never happens normally)
            if nd.bake and len(nd.uv1) != len(nd.pos):
                nd.uv1 = np.zeros((len(nd.pos), 2))
        j = {k: self.j[k] for k in self.j if k not in ('nodes', 'meshes', 'accessors', 'bufferViews', 'buffers', 'scenes', 'scene')}
        accessors, views, meshes, nodes = [], [], [], []
        blob = bytearray()

        def put(arr, ctype, typ, target, minmax=False):
            while len(blob) % 4:
                blob.append(0)
            a = np.ascontiguousarray(arr)
            views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes, 'target': target})
            blob.extend(a.tobytes())
            ac = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a), 'type': typ}
            if minmax:
                ac['min'] = [float(x) for x in a.min(0)]; ac['max'] = [float(x) for x in a.max(0)]
            accessors.append(ac)
            return len(accessors) - 1

        for nd in self.nodes:
            if len(nd.idx) == 0:
                continue
            used = np.unique(nd.idx.reshape(-1))
            remap = -np.ones(len(nd.pos), np.int64); remap[used] = np.arange(len(used))
            idx = remap[nd.idx].reshape(-1).astype(np.uint32)
            at = {'POSITION': put(nd.pos[used].astype(np.float32), 5126, 'VEC3', 34962, True),
                  'NORMAL': put(nd.nor[used].astype(np.float32), 5126, 'VEC3', 34962),
                  'TEXCOORD_0': put(nd.uv0[used].astype(np.float32), 5126, 'VEC2', 34962)}
            if nd.bake:
                at['TEXCOORD_1'] = put(nd.uv1[used].astype(np.float32), 5126, 'VEC2', 34962)
            ia = put(idx, 5125, 'SCALAR', 34963)
            meshes.append({'primitives': [{'attributes': at, 'indices': ia, 'material': nd.mat, 'mode': 4}]})
            nodes.append({'name': nd.name, 'mesh': len(meshes) - 1})
        while len(blob) % 4:
            blob.append(0)
        j.update({'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}], 'meshes': meshes, 'nodes': nodes,
                  'scenes': [{'name': 'AuxScene', 'nodes': list(range(len(nodes)))}], 'scene': 0})
        j['asset'] = dict(j.get('asset', {}), generator='museum, edited with tools/museum_edit.py (lightmap UVs in TEXCOORD_1)')
        js = json.dumps(j, separators=(',', ':')).encode()
        js += b' ' * ((4 - len(js) % 4) % 4)
        total = 12 + 8 + len(js) + 8 + len(blob)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(blob), 0x004E4942)); f.write(bytes(blob))
        print('wrote %s: %d nodes, %d materials, %.0f KB' % (path, len(nodes), len(j['materials']), total / 1024))

    def pack_and_save(self, path):
        self.pack_lightmaps()
        self.save(path)


def _subtract(R, H):
    """rectangle R=(u0,u1,v0,v1) minus rectangle H (inside R) -> up to 4 rectangles"""
    u0, u1, v0, v1 = R; h0, h1, g0, g1 = H
    out = []
    if h0 - u0 > 1e-6: out.append((u0, h0, v0, v1))
    if u1 - h1 > 1e-6: out.append((h1, u1, v0, v1))
    if g0 - v0 > 1e-6: out.append((h0, h1, v0, g0))
    if v1 - g1 > 1e-6: out.append((h0, h1, g1, v1))
    return out


def rect_with_holes(R, holes):
    """rectangle (u0,u1,v0,v1) minus several holes -> list of rectangles (used to build walls with niches)"""
    pieces = [R]
    for H in holes:
        nxt = []
        for p in pieces:
            c = (max(p[0], H[0]), min(p[1], H[1]), max(p[2], H[2]), min(p[3], H[3]))
            if c[0] >= c[1] - 1e-9 or c[2] >= c[3] - 1e-9:
                nxt.append(p)
            else:
                nxt += _subtract(p, c)
        pieces = nxt
    return pieces
