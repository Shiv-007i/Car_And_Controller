"""Our modelling kit for Blender. Models are written in the game's own axes: x to the left of the car, y up, z forward.

python side:   blender -b --factory-startup -P 3d/kit.py -- <script> <name> <out folder> [picture]
A script defines functions, one for each model. It builds with the helpers below and may return facts for the game (lamps, pipes...).
Paint is a string, "#RRGGBB rough metal coat glow", which travels to the game as the name of the material.
"""
import bpy, bmesh, json, math, os, runpy, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

V = lambda p: Vector((p[0], -p[2], p[1]))   # game to Blender
G = lambda v: (v.x, v.z, -v.y)              # and back
parts = []


def mat(paint):
    paint = paint if ' ' in paint else paint + ' .6 0 0 0'
    m = bpy.data.materials.get(paint)
    if not m:
        m = bpy.data.materials.new(paint)
        c, rough, metal, coat, glow = paint.split()
        rgb = [((int(c[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)]
        m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (*rgb, 1)
        b.inputs['Roughness'].default_value = float(rough)
        b.inputs['Metallic'].default_value = float(metal)
        b.inputs['Coat Weight'].default_value = float(coat)
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = float(glow)
        m.diffuse_color = (*rgb, 1)
    return m


def obj(bm, paint, keep=True, smooth=True):
    """Finish a bmesh into a part. Coordinates are already Blender's."""
    me = bpy.data.meshes.new('part')
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('part', me)
    bpy.context.collection.objects.link(o)
    me.materials.append(mat(paint))
    if smooth: me.shade_smooth()
    if keep: parts.append(o)
    return o


def place(bm, at=(0, 0, 0), turn=(0, 0, 0)):
    """turn: degrees round the game's x, y and z."""
    r = Matrix.Rotation(math.radians(turn[1]), 4, 'Z') @ Matrix.Rotation(math.radians(turn[0]), 4, 'X') @ Matrix.Rotation(-math.radians(turn[2]), 4, 'Y')
    bmesh.ops.transform(bm, matrix=Matrix.Translation(V(at)) @ r, verts=bm.verts)
    return bm


def box(w, h, d, paint, at=(0, 0, 0), turn=(0, 0, 0), r=0.04, seg=3, top=(1, 1)):
    """A box with round edges. top: how much of the width and depth is left at the top."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = (top[0], top[1]) if v.co.z > 0 else (1, 1)
        v.co = Vector((v.co.x * w * k[0], v.co.y * d * k[1], v.co.z * h))
    r = min(r, w / 2.05, h / 2.05, d / 2.05)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=0.5, affect='EDGES')
    return obj(place(bm, at, turn), paint)


def lathe(profile, paint, at=(0, 0, 0), turn=(0, 0, 0), sides=32):
    """Spin [radius, height] points round the y axis."""
    bm = bmesh.new()
    rings = []
    for r, h in profile:
        rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), h)) for a in (2 * math.pi * i / sides for i in range(sides))] if r > 1e-5 else [bm.verts.new((0, 0, h))])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            f = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            f = list(dict.fromkeys(f))
            if len(f) > 2: bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(place(bm, at, turn), paint)


def cyl(r, h, paint, at=(0, 0, 0), turn=(0, 0, 0), top=None, bevel=0.02, sides=32):
    """Standing on its middle."""
    t = r if top is None else top
    b = min(bevel, r * 0.45, h * 0.45, max(t, 0.001) * 0.45)
    c = b * 0.3
    return lathe([[0, -h / 2], [r - b, -h / 2], [r - c, -h / 2 + c], [r, -h / 2 + b], [t, h / 2 - b], [t - c, h / 2 - c], [t - b, h / 2], [0, h / 2]], paint, at, turn, sides)


def ball(r, paint, at=(0, 0, 0), scale=(1, 1, 1), turn=(0, 0, 0), fine=24):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=fine, v_segments=fine // 2, radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[2], v.co.z * scale[1]))
    return obj(place(bm, at, turn), paint)


def smooth_path(pts, steps, closed=False):
    """Catmull-Rom through points of any size."""
    n, out = len(pts), []
    last = n if closed else n - 1
    for i in range(last):
        p = [pts[(i + k) % n] if closed else pts[min(n - 1, max(0, i + k))] for k in (-1, 0, 1, 2)]
        for j in range(steps):
            t = j / steps
            out.append([0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(*p)])
    if not closed: out.append(list(pts[-1]))
    return out


def tube(points, r, paint, closed=False, sides=8, steps=6, ends=True):
    """A round wire through points. r: one number, or one for each point."""
    rs = r if isinstance(r, (list, tuple)) else [r] * len(points)
    path = smooth_path([[*p, q] for p, q in zip(points, rs)], steps, closed) if steps else [[*p, q] for p, q in zip(points, rs)]
    at = [V(p) for p in path]
    bm = bmesh.new()
    n, rings, side = len(at), [], None
    for i, p in enumerate(at):
        t = ((at[(i + 1) % n] - at[i - 1]) if closed else (at[min(n - 1, i + 1)] - at[max(0, i - 1)])).normalized()
        side = (t.orthogonal() if side is None else side - t * side.dot(t)).normalized()
        up = t.cross(side)
        rings.append([bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * path[i][3]) for a in (2 * math.pi * k / sides for k in range(sides))])
    for i in range(n if closed else n - 1):
        for k in range(sides): bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[(i + 1) % n][(k + 1) % sides], rings[(i + 1) % n][k]))
    if not closed and ends: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(bm, paint)


def ring(r, thick, paint, at=(0, 0, 0), turn=(0, 0, 0), sides=32, squash=1):
    """A ring lying flat."""
    return lathe([[r + thick * math.cos(a), thick * squash * math.sin(a)] for a in (2 * math.pi * i / 12 for i in range(13))], paint, at, turn, sides)


def slab(outline, depth, paint, at=(0, 0, 0), turn=(0, 0, 0), bevel=0.03, seg=2):
    """Push a flat [x, y] outline out along z, half of it either way."""
    bm = bmesh.new()
    a = [bm.verts.new((x, depth / 2, y)) for x, y in outline]
    f = bm.faces.new(a)
    got = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, -depth, 0), verts=[v for v in got['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        rim = [e for e in bm.edges if any(len(f.verts) > 4 or len(outline) <= 4 for f in e.link_faces) and abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-6]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    return obj(place(bm, at, turn), paint)


def rounded(points, r, seg=5):
    """Round the corners of a flat outline."""
    out, n = [], len(points)
    for i, p in enumerate(points):
        a, b = Vector(points[i - 1]), Vector(points[(i + 1) % n])
        p = Vector(p)
        u, w = (a - p), (b - p)
        q = min(r, u.length * 0.45, w.length * 0.45)
        s, e = p + u.normalized() * q, p + w.normalized() * q
        for k in range(seg + 1):
            t = k / seg
            out.append(tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t))
    return out


def loft(stations, paint, ends=(0.35, 0.35), square=(0.55, 0.5), steps=64, around=40, bulge=None, keep=True, sharp=2.4):
    """A smooth body along z. stations: [z, half width, floor, belt, roof]: the widest place is at the height of the belt.
    ends: over how much length the tail and the nose are rounded off. square: 1 is an ellipse, towards 0 a box, for above and below the belt.
    bulge(z, y, x): moves a point of the side outwards."""
    st = sorted(stations)
    z0, z1 = st[0][0], st[-1][0]
    fine = smooth_path(st, 24)
    def at(z):
        for a, b in zip(fine, fine[1:]):
            if a[0] <= z <= b[0] + 1e-9:
                t = (z - a[0]) / max(1e-9, b[0] - a[0])
                return [p + (q - p) * t for p, q in zip(a, b)]
        return fine[-1] if z > z1 else fine[0]
    # closer together at the ends, where the shape bends most
    zs = [z0 + (z1 - z0) * (0.5 - 0.5 * math.cos(math.pi * (i / steps))) * 0.6 + (z1 - z0) * (i / steps) * 0.4 for i in range(steps + 1)]
    bm, rings = bmesh.new(), []
    for z in zs:
        _, w, lo, mid, hi = at(z)
        k = 1.0
        for d, r in ((z - z0, ends[0]), (z1 - z, ends[1])):
            if d < r: k = min(k, max(0.02, (1 - (1 - d / r) ** sharp)) ** (1 / sharp))
        cy = mid
        w, lo, hi = w * (0.25 + 0.75 * k) if k < 1 else w, cy + (lo - cy) * k, cy + (hi - cy) * k
        if k <= 0.13: w *= 0.7
        ring_ = []
        for i in range(around):
            a = 2 * math.pi * i / around
            c, s = math.cos(a), math.sin(a)
            e = square[0] if s >= 0 else square[1]
            x = math.copysign(abs(c) ** e, c) * w
            y = cy + math.copysign(abs(s) ** e, s) * ((hi - cy) if s >= 0 else (cy - lo))
            if bulge: x += math.copysign(bulge(z, y, abs(x)), x) if abs(x) > w * 0.3 else 0
            ring_.append(bm.verts.new(V((x, y, z))))
        rings.append(ring_)
    for a, b in zip(rings, rings[1:]):
        for i in range(around): bm.faces.new((a[i], a[(i + 1) % around], b[(i + 1) % around], b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(bm, paint, keep)


def outwards(o):
    """A closed body whose faces all look out, or cutting does the opposite of what it should."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free()


def cut(target, cutter):
    """Take one shape out of another. The cutter's paint colours the inside."""
    outwards(target); outwards(cutter)
    for m in cutter.data.materials:
        if m.name not in target.data.materials: target.data.materials.append(m)
    mod = target.modifiers.new('cut', 'BOOLEAN')
    mod.operation, mod.object, mod.solver = 'DIFFERENCE', cutter, 'EXACT'
    if hasattr(mod, 'material_mode'): mod.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    outwards(target)
    if cutter in parts: parts.remove(cutter)
    bpy.data.objects.remove(cutter)


class Skin:
    """The outside of some parts, to lay windows, stripes and lines on. Make it before cutting holes.
    holes: (z, y, radius) of round openings in the sides, where nothing is laid."""
    def __init__(self, *objects, holes=()):
        self.holes = holes
        bm = bmesh.new()
        for o in objects: bm.from_mesh(o.data)
        self.tree = BVHTree.FromBMesh(bm)
        bm.free()

    def hit(self, a, b, axis, lift, whole=False):
        """axis 'x' or '-x': seen from that side, a is z and b is y. 'y': from above, a is x, b is z. 'z', '-z': from the front or back, a is x, b is y."""
        if not whole and axis in ('x', '-x') and any(math.hypot(a - z, b - y) < r for z, y, r in self.holes): return None
        far, way = {'x': ((9, b, a), (-1, 0, 0)), '-x': ((-9, b, a), (1, 0, 0)), 'y': ((a, 9, b), (0, -1, 0)), 'z': ((a, b, 9), (0, 0, -1)), '-z': ((a, b, -9), (0, 0, 1))}[axis]
        p, n, _, _ = self.tree.ray_cast(V(far), V(way))
        if p is None: return None
        if n.dot(V(way)) > 0: n = -n
        return p + n * lift

    def patch(self, outline, axis, paint, lift=0.012, grain=0.09, rim=None):
        """Paint or glass lying on the skin. outline: flat points as for hit(). rim: (paint, radius) of a wire round it."""
        n = len(outline)
        fine = []
        for i in range(n):
            a, b = Vector(outline[i]), Vector(outline[(i + 1) % n])
            k = max(1, int((b - a).length / grain))
            fine += [a + (b - a) * (j / k) for j in range(k)]
        xs, ys = [p.x for p in fine], [p.y for p in fine]
        inner, x = [], min(xs) + grain / 2
        def inside(p):
            c = False
            for i in range(len(fine)):
                a, b = fine[i], fine[i - 1]
                if (a.y > p.y) != (b.y > p.y) and p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x: c = not c
            return c and min((p - q).length for q in fine) > grain * 0.45
        while x < max(xs):
            y = min(ys) + grain / 2
            while y < max(ys):
                if inside(Vector((x, y))): inner.append(Vector((x, y)))
                y += grain
            x += grain
        pts, _, faces, *_ = delaunay_2d_cdt(fine + inner, [(i, (i + 1) % len(fine)) for i in range(len(fine))], [], 1, 1e-5)
        bm = bmesh.new()
        vs = [self.hit(p.x, p.y, axis, lift) for p in pts]
        made = [bm.verts.new(v) if v else None for v in vs]
        for f in faces:
            if all(made[i] for i in f): bm.faces.new([made[i] for i in f])
        out = V({'x': (1, 0, 0), '-x': (-1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1), '-z': (0, 0, -1)}[axis])
        bm.normal_update()
        for f in bm.faces:
            if f.normal.dot(out) < 0: f.normal_flip()
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        o = obj(bm, paint)
        if rim: self.line(fine, axis, *rim, closed=True)
        return o

    def line(self, points, axis, paint, r=0.012, closed=False, fine=0.07, lift=0.0, whole=False):
        """A groove, a trim strip or a wire following the skin."""
        n, dense = len(points), []
        for i in range(n if closed else n - 1):
            a, b = Vector(points[i]), Vector(points[(i + 1) % n])
            k = max(1, int((b - a).length / fine))
            dense += [a + (b - a) * (j / k) for j in range(k)]
        if not closed: dense.append(Vector(points[-1]))
        runs = [[]]
        for h in (self.hit(p.x, p.y, axis, lift, whole) for p in dense):
            if h: runs[-1].append(G(h))
            elif runs[-1]: runs.append([])
        for run in runs:
            if len(run) > 2: tube(run, r, paint, closed=closed and len(run) == len(dense), sides=6, steps=0)


def disc(cx, cy, r, n=28): return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def number(text, size, paint, at, turn, depth=0.02):
    """Real letters, as a thin plate."""
    cu = bpy.data.curves.new('n', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = str(text), size, depth / 2, 'CENTER', 'CENTER'
    font = 'C:/Windows/Fonts/ariblk.ttf'
    if os.path.exists(font): cu.font = bpy.data.fonts.load(font, check_existing=True)
    cu.resolution_u = 4
    o = bpy.data.objects.new('n', cu)
    bpy.context.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(me)
    # letters lie flat, facing up: stand them up to face forward (+z in the game), reading from the front
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.radians(90), 4, 'X'), verts=bm.verts)
    return obj(place(bm, at, turn), paint, smooth=False)


def mirror(fn):
    """Do something for both sides."""
    for s in (1, -1): fn(s)


# ---------- from here on: finishing ----------

def finish(name, out, facts, picture, shade=True, reach=1.4, floor=0.0, far=0.2):
    bpy.context.view_layer.update()
    for o in list(bpy.data.objects): o.select_set(False)
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    if shade:
        a = o.data.color_attributes.new('shade', 'BYTE_COLOR', 'CORNER')
        o.data.color_attributes.active_color = a
        ground = None
        if floor is not None:
            bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, floor)); ground = bpy.context.object
            ground.select_set(False); o.select_set(True); bpy.context.view_layer.objects.active = o
        sc.cycles.samples = 10 if picture else 48 # a quick look does not need fine shade
        sc.world = sc.world or bpy.data.worlds.new('w')
        sc.world.light_settings.distance = reach
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        if ground: bpy.data.objects.remove(ground)
    os.makedirs(out, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    def save(file):
        bpy.ops.export_scene.gltf(filepath=os.path.join(out, file), use_selection=True, export_yup=True, export_texcoords=False, export_vertex_color='ACTIVE' if shade else 'NONE', export_all_vertex_colors=False, export_materials='EXPORT', export_animations=False)
    save(name + '.glb')
    with open(os.path.join(out, name + '.facts.json'), 'w') as f: json.dump(facts or {}, f)
    print('TRIANGLES', name, len(o.data.polygons))
    if picture: photo(o, os.path.join(out, name + '.png'), icon=picture == 'icon')
    if far: # a light version for weak computers and cars in the distance
        for q in bpy.context.selected_objects: q.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o
        mod = o.modifiers.new('less', 'DECIMATE'); mod.ratio = far
        bpy.ops.object.modifier_apply(modifier=mod.name)
        save(name + '.far.glb')


def photo(o, file, size=(720, 500), icon=False):
    """icon: a small square picture without a background."""
    sc = bpy.context.scene
    if icon: size, sc.render.film_transparent = (256, 256), True
    lo = Vector([min((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for i in range(3)])
    hi = Vector([max((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for i in range(3)])
    mid, r = (lo + hi) / 2, (hi - lo).length / 2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 70
    d = Vector((0.75, -1.0, 0.5)).normalized() * r * (4.0 if icon else 4.3)
    cam.location = mid + d; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    for way, power, size_, tint in (((1, -0.6, 1.6), 900, 1.2, (1, .93, .84)), ((-1.4, -1, .7), 340, 2.0, (.75, .82, 1)), ((-0.3, 1.5, 1.2), 600, 1.0, (1, .85, .75))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = power * r * r / 9; l.size = size_ * r; l.color = tint
        q = bpy.data.objects.new('l', l); sc.collection.objects.link(q); p = Vector(way).normalized() * r * 3; q.location = mid + p; q.rotation_euler = (-p).to_track_quat('-Z', 'Y').to_euler()
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (0.42, 0.40, 0.52, 1)
    if not icon: bpy.ops.mesh.primitive_plane_add(size=r * 40, location=(mid.x, mid.y, lo.z)); bpy.context.object.data.materials.append(mat('#8a7d92 .8 0 0 0'))
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.cycles.samples, sc.cycles.use_denoising = 10, True
    sc.view_settings.view_transform = 'Standard'
    sc.render.filepath = file
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    script, name, out, *more = sys.argv[sys.argv.index('--') + 1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sys.modules['kit'] = sys.modules['__main__']
    world = runpy.run_path(script)
    options = {}
    facts = world[name]()
    if facts and 'finish' in facts: options = facts.pop('finish')
    finish(name, out, facts, more[0] if more else '', **options)
