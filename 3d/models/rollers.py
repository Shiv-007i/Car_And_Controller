"""Six round things that roll across a toy race track, each of radius 2.0 centred on (0, 0, 0)."""
import math
from kit import *

_R = 2.0
_PATCH_R = 2.012


def _outward(bm):
    """Ensure every face in bm points away from the origin."""
    bm.normal_update()
    for f in bm.faces:
        if f.normal.dot(f.calc_center_median()) < 0:
            f.normal_flip()
    return bm


def _sph(r, lat, lon):
    """Game (x, y, z) coordinates on a sphere of radius r."""
    c = math.cos(lat)
    return (r * c * math.cos(lon), r * math.sin(lat), r * c * math.sin(lon))


def _patch(r, lat0, lat1, lon0, lon1, paint, n_lat=12, n_lon=48, closed_lon=False):
    """Build a thin raised spherical patch from a latitude/longitude grid."""
    bm = bmesh.new()
    rings = []
    cols = n_lon if closed_lon else n_lon + 1
    for i in range(n_lat + 1):
        lat = lat0 + (lat1 - lat0) * i / n_lat
        if abs(math.cos(lat)) < 1e-5:
            rings.append([bm.verts.new(V((0, math.copysign(r, lat), 0)))])
        else:
            rings.append([
                bm.verts.new(V(_sph(r, lat, lon0 + (lon1 - lon0) * j / n_lon)))
                for j in range(cols)
            ])
    for a, b in zip(rings, rings[1:]):
        for j in range(n_lon):
            jn = (j + 1) % n_lon if closed_lon else j + 1
            verts = list(dict.fromkeys((a[j % len(a)], a[jn % len(a)], b[jn % len(b)], b[j % len(b)])))
            if len(verts) > 2:
                bm.faces.new(verts)
    return obj(_outward(bm), paint)


def _star_patch(r, lat0, lon0, size_rad, paint, points=5, inner=0.42, tilt=0.0, rings=3, sub=2, dip_fn=None):
    """Build a curved star-shaped patch on the sphere centred at (lat0, lon0)."""
    c = Vector(_sph(1.0, lat0, lon0))
    if abs(c.y) < 0.99:
        e1 = Vector((0, 1, 0)).cross(c).normalized()
        e2 = c.cross(e1).normalized()
    else:
        e1 = Vector((1, 0, 0))
        e2 = c.cross(e1).normalized()
    outer_t = math.tan(size_rad)
    inner_t = math.tan(size_rad * inner)
    poly = []
    for k in range(2 * points):
        ang = tilt + k * math.pi / points
        rad = outer_t if k % 2 == 0 else inner_t
        poly.append((rad * math.cos(ang), rad * math.sin(ang)))
    perim = []
    for k in range(2 * points):
        ax, ay = poly[k]
        bx, by = poly[(k + 1) % (2 * points)]
        for s in range(sub):
            t = s / sub
            perim.append((ax + (bx - ax) * t, ay + (by - ay) * t))

    def _pt(u):
        rad = r + (dip_fn(u) if dip_fn else 0.0)
        return V(tuple(u * rad))

    bm = bmesh.new()
    center_v = bm.verts.new(_pt(c))
    ring_verts = []
    for m in range(1, rings + 1):
        s = m / rings
        rv = []
        for px, py in perim:
            u = (c + (px * s) * e1 + (py * s) * e2).normalized()
            rv.append(bm.verts.new(_pt(u)))
        ring_verts.append(rv)
    n_p = len(perim)
    r0 = ring_verts[0]
    for i in range(n_p):
        bm.faces.new((center_v, r0[i], r0[(i + 1) % n_p]))
    for ra, rb in zip(ring_verts, ring_verts[1:]):
        for i in range(n_p):
            inext = (i + 1) % n_p
            bm.faces.new((ra[i], ra[inext], rb[inext], rb[i]))
    return obj(_outward(bm), paint)


def _circle_tube(r_sphere, lat, r_tube, paint, n=64, sides=10):
    """Build a closed tubular ring following a latitude circle on a sphere."""
    pts = [_sph(r_sphere, lat, 2 * math.pi * i / n) for i in range(n)]
    return tube(pts, r_tube, paint, closed=True, sides=sides, steps=0)


def _ribbon(r, curve_fn, half_w_fn, paint, n_s=72, n_w=4):
    """Build a tapered curved ribbon patch lying on a sphere of radius r."""
    bm = bmesh.new()
    rings = []
    for i in range(n_s + 1):
        s = i / n_s
        p = curve_fn(s).normalized()
        hw = half_w_fn(s)
        if hw < 1e-5:
            rings.append([bm.verts.new(V(tuple(p * r)))])
        else:
            s0, s1 = max(0.0, s - 0.002), min(1.0, s + 0.002)
            t = curve_fn(s1).normalized() - curve_fn(s0).normalized()
            t = (t - p * t.dot(p)).normalized()
            b = p.cross(t).normalized()
            rings.append([
                bm.verts.new(V(tuple((p * math.cos(w) + b * math.sin(w)) * r)))
                for w in (-hw + 2 * hw * k / n_w for k in range(n_w + 1))
            ])
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) > 1:
            for k in range(n_w):
                bm.faces.new((a[0], b[k], b[k + 1]))
        elif len(b) == 1 and len(a) > 1:
            for k in range(n_w):
                bm.faces.new((a[k], a[k + 1], b[0]))
        elif len(a) > 1 and len(b) > 1:
            for k in range(n_w):
                bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    return obj(_outward(bm), paint)


def _leaf(paint, at, yaw_deg, length=0.72, width=0.34):
    """Build a small cupped 3D leaf arching out from its base."""
    nu, nv = 12, 4
    bm = bmesh.new()
    v_start = bm.verts.new(V((0.0, 0.0, 0.0)))
    top_rings, bot_rings = {}, {}
    for i in range(1, nu):
        u = i / nu
        x = length * u
        hw = width * 0.5 * math.sin(math.pi * (u ** 0.72))
        y_arc = 0.14 * math.sin(math.pi * u) - 0.06 * u
        tr, br = [], []
        for k in range(nv + 1):
            v = -1.0 + 2.0 * k / nv
            z = hw * v
            y_cup = 0.04 * (v * v) * math.sin(math.pi * u)
            thick = 0.016 * (1.0 - v * v) * math.sin(math.pi * u)
            if k == 0 or k == nv:
                ev = bm.verts.new(V((x, y_arc + y_cup, z)))
                tr.append(ev)
                br.append(ev)
            else:
                tr.append(bm.verts.new(V((x, y_arc + y_cup + thick, z))))
                br.append(bm.verts.new(V((x, y_arc + y_cup - thick, z))))
        top_rings[i] = tr
        bot_rings[i] = br
    v_end = bm.verts.new(V((length, -0.06, 0.0)))

    for k in range(nv):
        bm.faces.new((v_start, top_rings[1][k], top_rings[1][k + 1]))
        bm.faces.new((v_start, bot_rings[1][k + 1], bot_rings[1][k]))
    for i in range(1, nu - 1):
        for k in range(nv):
            bm.faces.new((top_rings[i][k], top_rings[i + 1][k], top_rings[i + 1][k + 1], top_rings[i][k + 1]))
            bm.faces.new((bot_rings[i][k], bot_rings[i][k + 1], bot_rings[i + 1][k + 1], bot_rings[i + 1][k]))
    for k in range(nv):
        bm.faces.new((top_rings[nu - 1][k], v_end, top_rings[nu - 1][k + 1]))
        bm.faces.new((bot_rings[nu - 1][k], bot_rings[nu - 1][k + 1], v_end))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(place(bm, at, (0, yaw_deg, 0)), paint)


def _wedge_cutter(a0, a1, paint):
    """Build a closed vertical wedge prism spanning longitudes a0..a1."""
    amid = 0.5 * (a0 + a1)
    pts_xz = [
        (0.0, 0.0),
        (3.8 * math.cos(a0), 3.8 * math.sin(a0)),
        (3.8 * math.cos(amid), 3.8 * math.sin(amid)),
        (3.8 * math.cos(a1), 3.8 * math.sin(a1)),
    ]
    bm = bmesh.new()
    bot = [bm.verts.new(V((x, -2.5, z))) for x, z in pts_xz]
    top = [bm.verts.new(V((x, 2.5, z))) for x, z in pts_xz]
    bm.faces.new(bot[::-1])
    bm.faces.new(top)
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(bm, paint, smooth=False)


# ---------- the six rollers ----------

def toyball():
    """1. Toyball: rubber ball, blue with a wide yellow band between two thin white lines and red star shapes."""
    blue = '#18b7b0 .48 0 .25 0'
    yellow = '#fff1d6 .45 0 .25 0'
    white = '#7a3ff2 .45 0 .25 0'
    red = '#ff6b4a .42 0 .3 0'

    ball(_R, blue, fine=56)
    _patch(_PATCH_R, -0.38, 0.38, 0.0, 2 * math.pi, yellow, n_lat=12, n_lon=64, closed_lon=True)
    _circle_tube(2.008, 0.38, 0.022, white, n=64, sides=10)
    _circle_tube(2.008, -0.38, 0.022, white, n=64, sides=10)

    for i in range(6):
        _star_patch(2.018, 0.0, 2 * math.pi * i / 6, 0.23, red, tilt=math.pi / 2, rings=3, sub=2)
    _star_patch(_PATCH_R, math.pi / 2, 0.0, 0.36, red, rings=4, sub=2)
    _star_patch(_PATCH_R, -math.pi / 2, 0.0, 0.36, red, rings=4, sub=2)
    return dict(finish=dict(floor=None))


def beachball():
    """2. Beachball: six coloured panels and white caps with a valve."""
    white = '#f8f7f2 .18 0 .8 0'
    valve_paint = '#eceae2 .25 0 .6 0'
    panels = (
        '#ee332a .18 0 .85 0',
        '#ff851b .18 0 .85 0',
        '#ffd61a .18 0 .85 0',
        '#2bc44d .18 0 .85 0',
        '#1d76f2 .18 0 .85 0',
        '#a63ae8 .18 0 .85 0',
    )

    ball(_R, white, fine=56)
    for i, paint in enumerate(panels):
        lon0 = i * math.pi / 3 + 0.008
        lon1 = (i + 1) * math.pi / 3 - 0.008
        _patch(_PATCH_R, -1.06, 1.06, lon0, lon1, paint, n_lat=28, n_lon=10, closed_lon=False)
    _patch(_PATCH_R, 1.068, math.pi / 2, 0.0, 2 * math.pi, white, n_lat=8, n_lon=60, closed_lon=True)
    _patch(_PATCH_R, -math.pi / 2, -1.068, 0.0, 2 * math.pi, white, n_lat=8, n_lon=60, closed_lon=True)

    tilt_deg, yaw_deg = 16.0, 52.0
    u = Vector(_sph(1.0, math.pi / 2 - math.radians(tilt_deg), math.radians(yaw_deg)))
    turn = (0, -yaw_deg, -tilt_deg)
    cyl(0.13, 0.028, white, tuple(u * 2.012), turn, bevel=0.01, sides=24)
    cyl(0.075, 0.07, valve_paint, tuple(u * 2.045), turn, bevel=0.012, sides=20)
    cyl(0.082, 0.024, valve_paint, tuple(u * 2.08), turn, bevel=0.008, sides=20)
    tab_off = Vector((0.055 * math.cos(math.radians(yaw_deg)), 0, 0.055 * math.sin(math.radians(yaw_deg))))
    box(0.09, 0.02, 0.04, valve_paint, tuple(u * 2.082 + tab_off), turn, r=0.008, seg=2)
    return dict(finish=dict(floor=None))


def orange():
    """3. Orange: an orange with dimples hinted by a slightly rough skin, a green star shaped stem and a small leaf."""
    peel = '#f57c14 .64 0 .28 0'
    calyx_green = '#3a8c2f .55 0 .15 0'
    stem_green = '#4b7a2c .65 0 0 0'
    leaf_green = '#47a832 .45 0 .25 0'

    # Fibonacci dimple centres avoiding the top navel
    golden = math.pi * (3.0 - math.sqrt(5.0))
    dimples = []
    n_pts = 110
    for i in range(n_pts):
        yg = 1.0 - 2.0 * (i + 0.5) / n_pts
        rg = math.sqrt(max(0.0, 1.0 - yg * yg))
        ang = golden * i
        q = Vector((rg * math.cos(ang), yg, rg * math.sin(ang)))
        if yg < 0.94:
            dimples.append(q)

    def _dip(u_game):
        top_d = math.acos(max(-1.0, min(1.0, u_game.y)))
        d_val = -0.055 * (1.0 - (top_d / 0.35) ** 2) ** 2 if top_d < 0.35 else 0.0
        for q in dimples:
            dot = u_game.dot(q)
            if dot > 0.990:
                ang_d = math.acos(min(1.0, dot))
                d_val -= 0.018 * (1.0 - (ang_d / 0.1415) ** 2) ** 2
        return d_val

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=_R)
    for v in bm.verts:
        u_bl = v.co.normalized()
        u_game = Vector((u_bl.x, u_bl.z, -u_bl.y))
        v.co = u_bl * (_R + _dip(u_game))
    obj(_outward(bm), peel)

    _star_patch(_PATCH_R, math.pi / 2, 0.0, 0.26, calyx_green, points=5, inner=0.38, tilt=0.2, rings=3, sub=2, dip_fn=_dip)
    cyl(0.085, 0.06, calyx_green, (0, 1.955, 0), bevel=0.02, sides=16)
    tube([(0, 1.96, 0), (0.01, 2.08, 0.01), (0.035, 2.20, 0.02)], [0.072, 0.054, 0.044], stem_green, sides=10, steps=4)
    _leaf(leaf_green, (0.02, 2.02, 0.015), -45.0, length=0.72, width=0.34)
    return dict(finish=dict(floor=None))


def bauble():
    """4. Bauble: glossy red christmas bauble with gold stripes, small gold stars round the middle and a gold cap with a ring."""
    red = '#cc1422 .08 .15 1 0'
    gold = '#ebbd3f .18 .92 .3 0'

    ball(_R, red, fine=56)
    for lat0, lat1 in ((-0.34, -0.28), (0.28, 0.34), (-0.46, -0.42), (0.42, 0.46), (-0.92, -0.86), (0.86, 0.92)):
        _patch(_PATCH_R, lat0, lat1, 0.0, 2 * math.pi, gold, n_lat=3, n_lon=64, closed_lon=True)

    for i in range(10):
        _star_patch(_PATCH_R, 0.0, 2 * math.pi * i / 10, 0.11, gold, tilt=math.pi / 2, rings=2, sub=1)

    cap_profile = [
        [0, 1.90], [0.49, 1.94], [0.48, 2.00], [0.42, 2.06],
        [0.42, 2.13], [0.36, 2.18], [0.22, 2.22], [0.09, 2.24], [0, 2.24],
    ]
    lathe(cap_profile, gold, sides=36)
    for i in range(12):
        a = 2 * math.pi * i / 12
        cyl(0.032, 0.11, gold, (0.425 * math.cos(a), 2.075, 0.425 * math.sin(a)), bevel=0.014, sides=10)
    cyl(0.055, 0.07, gold, (0, 2.24, 0), bevel=0.015, sides=16)
    ring(0.125, 0.024, gold, (0, 2.35, 0), (90, 0, 0), sides=28)
    return dict(finish=dict(floor=None))


def marbleball():
    """5. Marbleball: dark blue glassy marble with swirling white, cyan and orange ribbons lying on the surface."""
    deep_blue = '#0d1e4d .05 .05 1 0'
    ribbons = (
        ('#f6f8ff .06 .05 1 0', 0.145),
        ('#1fd6f5 .06 .05 1 0', 0.13),
        ('#ff781f .06 .05 1 0', 0.125),
        ('#f6f8ff .06 .05 1 0', 0.145),
        ('#1fd6f5 .06 .05 1 0', 0.13),
        ('#ff781f .06 .05 1 0', 0.125),
    )

    ball(_R, deep_blue, fine=56)
    rot = Matrix.Rotation(math.radians(28), 3, 'X') @ Matrix.Rotation(math.radians(22), 3, 'Z')
    for k, (paint, hw_max) in enumerate(ribbons):
        lon0 = k * (2 * math.pi / len(ribbons))

        def _curve(s, offset=lon0):
            lat = -1.32 + 2.64 * s
            lon = offset + 2.8 * s + 0.45 * math.sin(2 * math.pi * s)
            return rot @ Vector(_sph(1.0, lat, lon))

        def _hw(s, w=hw_max):
            return w * (math.sin(math.pi * s) ** 0.75)

        _ribbon(_PATCH_R, _curve, _hw, paint, n_s=72, n_w=4)
    return dict(finish=dict(floor=None))


def cheese():
    """6. Cheese: a round red waxed cheese ball with one wedge cut out showing yellow cheese with holes."""
    wax = '#cf1f24 .32 0 .65 0'
    curd = '#f7c93e .55 0 .15 0'
    hole_paint = '#eab62a .58 0 .12 0'

    body = ball(_R, wax, fine=56)
    a0, a1 = math.radians(15), math.radians(90)
    cut(body, _wedge_cutter(a0, a1, curd))

    faces = [
        (
            Vector((math.cos(a0), 0.0, math.sin(a0))),
            Vector((math.sin(a0), 0.0, -math.cos(a0))),
            ((0.62, 0.85, 0.22), (1.22, 0.62, 0.26), (0.68, 0.05, 0.25), (1.36, -0.08, 0.20), (0.85, -0.78, 0.24), (1.35, -0.72, 0.16)),
        ),
        (
            Vector((math.cos(a1), 0.0, math.sin(a1))),
            Vector((-math.sin(a1), 0.0, math.cos(a1))),
            ((0.58, 1.05, 0.20), (1.25, 0.75, 0.24), (0.92, 0.22, 0.27), (0.55, -0.45, 0.21), (1.28, -0.42, 0.24), (0.82, -1.08, 0.19)),
        ),
    ]
    for u_dir, n_in, spots in faces:
        for d, hy, r_h in spots:
            pos = u_dir * d + Vector((0.0, hy, 0.0)) - n_in * 0.03
            cut(body, ball(r_h, hole_paint, tuple(pos), fine=20))
    return dict(finish=dict(floor=None))


def temari():
    """A Japanese ball wound with silk: a star of threads in red, white and gold on deep blue."""
    ball(2.0, '#24346e .55 0 .3 0', fine=48)
    def at(la, lo, r=2.02): return (r * math.cos(la) * math.cos(lo), r * math.sin(la), r * math.cos(la) * math.sin(lo))
    for k, (paint, half) in enumerate((('#e0a93a .4 .3 .4 0', 0.0), ('#d8321f .5 0 .4 0', 0.09), ('#fff1dc .5 0 .4 0', 0.17), ('#ff9fb6 .5 0 .4 0', 0.25))):
        for pole in (1, -1):
            for off in ((half, -half) if half else (0,)):
                pts = []
                for i in range(97): # a flower of eight petals round each pole
                    lo = 2 * math.pi * i / 96; la = pole * (0.98 - 0.36 * (0.5 + 0.5 * math.cos(8 * lo + (0 if pole > 0 else math.pi))) - off * 0.9)
                    pts.append(at(la, lo))
                tube(pts[:-1], 0.05, paint, True, sides=6, steps=0)
    for la, paint in ((0, '#d8321f .5 0 .4 0'), (0.07, '#fff1dc .5 0 .4 0'), (-0.07, '#fff1dc .5 0 .4 0'), (0.14, '#e0a93a .4 .3 .4 0'), (-0.14, '#e0a93a .4 .3 .4 0')):
        tube([at(la, 2 * math.pi * i / 72) for i in range(72)], 0.06, paint, True, sides=6, steps=0)
    for i in range(8):
        lo = 2 * math.pi * i / 8; tube([at(-1.5 + 3.0 * j / 24, lo) for j in range(25)], 0.028, '#e0a93a .4 .3 .4 0', sides=5, steps=0)
    for p in (1, -1): cyl(0.2, 0.1, '#d8321f .5 0 .4 0', (0, p * 2.02, 0), bevel=0.04, sides=20)
    return dict(finish=dict(floor=None))
