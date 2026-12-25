"""What comes out of an item box, the box itself, and things standing on the road."""
import math
from kit import *

INK, CREAM, CHROME, BRASS = '#171a2c .45 0 0 0', '#fff1d6 .35 0 .8 0', '#e9edf5 .12 1 0 0', '#d9a441 .22 .95 0 0'




def prize():
    """The item box: a toy block with question marks, wrapped in a ribbon frame. Centred on zero, 2.6 wide."""
    box(2.3, 2.3, 2.3, '#ffc53d .25 0 1 0.25', r=0.3, seg=4)
    for x in (-1, 1):
        for y in (-1, 1):
            tube([(x * 1.06, y * 1.06, -0.98), (x * 1.06, y * 1.06, 0.98)], 0.13, '#ff6b4a .3 0 1 0', steps=1, sides=12); tube([(x * 1.06, -0.98, y * 1.06), (x * 1.06, 0.98, y * 1.06)], 0.13, '#ff6b4a .3 0 1 0', steps=1, sides=12); tube([(-0.98, x * 1.06, y * 1.06), (0.98, x * 1.06, y * 1.06)], 0.13, '#ff6b4a .3 0 1 0', steps=1, sides=12)
            for z in (-1, 1): ball(0.24, CREAM, (x * 1.06, y * 1.06, z * 1.06), fine=16)
    for a in (0, 90, 180, 270):
        s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
        number('?', 1.75, '#fffaf0 .3 0 .5 .8', (s * 1.17, 0, c * 1.17), (0, a, 0), 0.08)
    return dict(finish=dict(floor=None, far=0.3))


def bubble():
    """A bottle of soap bubbles with its wand. Only for the picture on the button."""
    ball(1.0, '#bfe9ff .05 .15 1 .35', (0.5, 2.35, 0), fine=40); ball(0.34, '#ffd3ec .05 .15 1 .35', (-0.85, 3.05, 0.2)); ball(0.2, '#d5ffe9 .05 .15 1 .35', (-1.15, 2.3, 0.3))
    lathe([[0, 0], [0.72, 0], [0.78, 0.08], [0.78, 1.05], [0.6, 1.25], [0.42, 1.3], [0.42, 1.45], [0, 1.45]], '#35d6ff .2 0 1 0', (-0.15, 0, 0)); cyl(0.5, 0.3, '#ff4fa0 .3 0 .8 0', (-0.15, 1.55, 0), bevel=0.06); cyl(0.785, 0.5, CREAM, (-0.15, 0.55, 0), bevel=0.01)
    ring(0.24, 0.05, '#ff4fa0 .3 0 .8 0', (1.15, 0.95, 0.5), (90, 0, -24)); tube([(1.06, 0.72, 0.5), (0.72, -0.02, 0.5)], 0.05, '#ff4fa0 .3 0 .8 0', steps=1)
    return dict(finish=dict(far=0))


def _splat(r, seed, wobble=0.26, n=72):
    return [r * (1 + wobble * (0.55 * math.sin(3 * a + seed) + 0.3 * math.sin(5 * a + seed * 2.3) + 0.25 * math.sin(8 * a + seed * 4.1))) for a in (2 * math.pi * i / n for i in range(n))]


def jam():
    """A thick puddle of strawberry jam, about 5 wide, flat on the road."""
    red = '#c2102f .08 0 1 0.06'
    n, rad = 72, _splat(2.35, 1.0)
    bm, rings = bmesh.new(), []
    for t, h in ((1.0, 0.0), (0.985, 0.09), (0.94, 0.17), (0.82, 0.22), (0.6, 0.23), (0.3, 0.22)):
        rings.append([bm.verts.new(V((math.cos(2 * math.pi * i / n) * rad[i] * t, h + 0.03 * math.sin(i * 0.7 + t * 9) * (t < 0.9), math.sin(2 * math.pi * i / n) * rad[i] * t))) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); obj(bm, red)
    for x, z, r in ((0.7, 0.5, 0.42), (-0.9, -0.3, 0.36), (0.1, -1.0, 0.3)):
        ball(r, '#a30b26 .12 0 1 0', (x, 0.2, z), (1, 0.75, 1.15), (0, x * 60, 0), 20)
        for i in range(9): ball(0.035, '#ffd37a .4 0 0 0', (x + r * 0.8 * math.sin(i * 2.4) * (i / 9) ** 0.5, 0.2 + r * 0.7 * (1 - 0.62 * i / 9), z + r * 0.9 * math.cos(i * 2.4) * (i / 9) ** 0.5), fine=6)
    for x, z, r in ((2.9, 0.9, 0.24), (-2.7, 1.5, 0.3), (1.5, -2.6, 0.2)): ball(r, red, (x, 0.02, z), (1, 0.6, 1.2), fine=14)


def marble():
    """A glass marble of radius 1.3, centred on zero."""
    ball(1.3, '#7fd8ff .04 .1 1 .12', fine=40)
    for k, c in enumerate(('#ff6b4a .15 0 1 .3', '#fff1d6 .15 0 1 .3', '#1f6feb .15 0 1 .2')):
        for s in (0, math.pi):
            rows = []
            bm = bmesh.new()
            for i in range(41):
                t = i / 40; la = (t - 0.5) * 2.7; lo = k * 0.75 + s + t * 2.6; w = 0.26 * math.sin(math.pi * t) + 0.01
                rows.append([bm.verts.new(V((1.306 * math.cos(la) * math.cos(lo + d), 1.306 * math.sin(la), 1.306 * math.cos(la) * math.sin(lo + d)))) for d in (-w, -w / 3, w / 3, w)])
            for a, b in zip(rows, rows[1:]):
                for i in range(3): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
            bm.normal_update()
            for f in bm.faces:
                if f.normal.dot(f.calc_center_median()) < 0: f.normal_flip()
            obj(bm, c)
    return dict(finish=dict(floor=None, shade=False, far=0.3))


def spring():
    """A coil spring between two plates, standing on zero, 2.6 high."""
    cyl(1.0, 0.22, '#ff4fa0 .3 0 1 0', (0, 0.12, 0), bevel=0.07); cyl(1.0, 0.22, '#ff4fa0 .3 0 1 0', (0, 2.5, 0), bevel=0.07)
    tube([(0.68 * math.cos(a), 0.22 + 2.18 * a / (2 * math.pi * 4.5), 0.68 * math.sin(a)) for a in (2 * math.pi * i / 12 for i in range(55))], 0.13, CHROME, steps=2, sides=12)
    number('^', 1.6, CREAM, (0, 2.62, 0.5), (-90, 0, 0), 0.03)
    return dict(finish=dict(far=0.3))


def fizz():
    """A shaken can of soda lying along z, its lid to the back (-z), 3 long, centred on zero."""
    lathe([[0, -1.5], [0.62, -1.5], [0.7, -1.42], [0.72, -1.32], [0.84, -1.16], [0.86, -1.08], [0.86, 1.08], [0.84, 1.16], [0.68, 1.34], [0.66, 1.42], [0.6, 1.4], [0, 1.34]], CHROME, turn=(-90, 0, 0), sides=48)
    lathe([[0.868, -1.06], [0.868, 1.06]], '#e03a2e .2 .3 1 0', turn=(-90, 0, 0), sides=64)
    for s in (0, math.pi):
        bm, rows = bmesh.new(), []
        for i in range(33):
            z = -1.0 + 2.0 * i / 32; a = s + 0.75 * math.sin(z * 2.1)
            rows.append([bm.verts.new(V((0.876 * math.cos(a + d), 0.876 * math.sin(a + d), z))) for d in (-0.3, -0.1, 0.1, 0.3)])
        for a, b in zip(rows, rows[1:]):
            for i in range(3): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
        bm.normal_update()
        for f in bm.faces:
            c = f.calc_center_median(); c.y = 0
            if f.normal.dot(c) < 0: f.normal_flip()
        obj(bm, CREAM)
    for i in range(12):
        a = i * 2.399; ball(0.05 + 0.03 * (i % 3), CREAM, (0.86 * math.cos(a), 0.86 * math.sin(a), -0.85 + (i % 5) * 0.38), fine=10)
    ring(0.16, 0.035, CHROME, (0, 0.2, -1.46), (-90, 0, 0), 20); cyl(0.18, 0.03, INK, (0, -0.22, -1.45), (90, 0, 0), sides=20)
    return dict(finish=dict(floor=None, far=0.3))


def plane():
    """A folded paper aeroplane, 3.6 long, nose to +z, centred on zero."""
    paper, back, line = '#fffaf0 .8 0 0 0', '#e8dfcf .85 0 0 0', '#5f8fd8 .8 0 0 0'
    nose, tail = (0, 0.15, 1.9), -1.7
    def sheet(points, paint, t=0.018):
        bm = bmesh.new(); f = bm.faces.new([bm.verts.new(V(p)) for p in points])
        g = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=Vector(f.normal) * 0 + (bm.normal_update() or f.normal) * t, verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); obj(bm, paint, smooth=False)
    for s in (1, -1):
        sheet([nose, (s * 0.12, 0.2, tail), (s * 1.75, 0.42, tail)], paper); sheet([(s * 0.02, 0.17, 1.6), (s * 0.14, 0.235, tail + 0.02), (s * 0.82, 0.335, tail + 0.02)], back, 0.022)
        sheet([nose, (s * 0.12, 0.2, tail), (0, -0.62, tail)], back)
        for k in (0.3, 0.55, 0.8): tube([(s * (0.12 + 1.5 * k) * 0.45, 0.24 + 0.1 * k, 0.1), (s * (0.12 + 1.5 * k), 0.26 + 0.17 * k, tail + 0.03)], 0.012, line, steps=1, sides=5)
        tube([(s * 0.06, 0.2, 1.2), (s * 0.5, 0.29, -0.6)], 0.012, '#e0526a .8 0 0 0', steps=1, sides=5)
    ball(0.07, '#e0526a .4 0 .5 0', (0, 0.15, 1.88), fine=12)
    return dict(finish=dict(floor=None, far=0.5))


def skittle():
    """A wooden bowling pin, 4.4 high, standing on zero."""
    lathe([[0, 0], [0.42, 0], [0.5, 0.06], [0.62, 0.5], [0.82, 1.2], [0.84, 1.6], [0.72, 2.2], [0.48, 2.8], [0.36, 3.1], [0.38, 3.4], [0.5, 3.75], [0.51, 4.0], [0.4, 4.27], [0.2, 4.4], [0, 4.43]], '#fff3dc .25 0 1 0', sides=28)
    lathe([[0.365, 2.98], [0.385, 2.99], [0.372, 3.18], [0.35, 3.2]], '#e03a2e .3 0 1 0', sides=28); lathe([[0.44, 2.72], [0.52, 2.7], [0.445, 2.88], [0.4, 2.9]], '#e03a2e .3 0 1 0', sides=28)
    lathe([[0.45, 0.02], [0.55, 0.05], [0.62, 0.3], [0.5, 0.3]], '#1f6feb .3 0 1 0', sides=28)
    return dict(finish=dict(far=0.35))


def mallet():
    """A swinging toy hammer: hangs from zero, 9.4 down to the middle of the head, which lies along x."""
    tube([(0, 0.3, 0), (0, -8.4, 0)], 0.3, '#c98a4b .5 0 .5 0', steps=1, sides=20)
    for y in (-1.2, -2.0, -2.8): cyl(0.33, 0.3, '#fff1d6 .4 0 .6 0', (0, y, 0), bevel=0.05, sides=24)
    cyl(1.75, 4.2, '#e03a2e .22 0 1 0', (0, -9.4, 0), (0, 0, 90), bevel=0.3, sides=48)
    for s in (1, -1):
        cyl(1.9, 0.7, '#ffc53d .25 0 1 0', (s * 1.95, -9.4, 0), (0, 0, 90), bevel=0.26, sides=48); cyl(1.35, 0.1, '#fff1d6 .3 0 1 0', (s * 2.32, -9.4, 0), (0, 0, 90), bevel=0.04, sides=40)
        pts = [((1.05 if i % 2 == 0 else 0.45) * math.sin(math.pi * i / 5), (1.05 if i % 2 == 0 else 0.45) * math.cos(math.pi * i / 5)) for i in range(10)]
        slab(pts, 0.06, '#ff6b4a .3 0 1 0', (s * 2.38, -9.4, 0), (0, 90, 0), bevel=0.01)
    cyl(0.62, 0.9, BRASS, (0, 0, 0), (90, 0, 0), bevel=0.12); cyl(0.55, 0.5, BRASS, (0, -7.8, 0), bevel=0.1)
    return dict(finish=dict(floor=None, reach=2.5, far=0.25))


def stand():
    """One leg of the frame the hammer hangs in, standing on zero, 13 high, for the left side of the road (+x)."""
    for z in (-1.7, 1.7): tube([(0, 0.3, z), (-0.25, 7, z * 0.55), (-0.5, 13, 0)], 0.34, '#1f6feb .3 0 1 0', steps=5, sides=16); cyl(0.85, 0.5, INK, (0, 0.25, z), bevel=0.15)
    for y, w in ((3.2, 1.35), (7.0, 0.93)): tube([(-0.12 * y / 3.2, y, -w), (-0.12 * y / 3.2, y, w)], 0.2, CREAM, steps=1, sides=12)
    ball(0.75, '#ffc53d .25 0 1 0', (-0.5, 13.2, 0))
    for i in range(6): ball(0.13, '#fff3cf .2 0 1 3', (0.02 - i * 0.045, 1.6 + i * 1.9, 1.7 * (1 - i * 0.16) + 0.3), fine=10)
    return dict(finish=dict(reach=2, far=0.35))
