"""Six cute wind-up toy walkers that cross the race track:
mouse, robot, crab, ladybird, penguin and duck."""
import math
from kit import *

_INK = '#181b2c .42 0 0 0'
_LINE = '#141628 .78 0 0 0'
_CHROME = '#eef2f8 .12 1 0 0'
_BRASS = '#eab338 .22 .92 0 0'
_WHITE = '#f8f9fc .28 0 .6 0'
_CREAM = '#fff2d8 .32 0 .8 0'


def _key(at, rx=0, scale=1.0):
    """Big brass wind-up key on the back or top: collar, stem, hub and two bow rings."""
    ox, oy, oz = at
    s = scale
    a = math.radians(rx)
    ca, sa = math.cos(a), math.sin(a)
    pt = lambda lx, ly: (ox + lx, oy + ly * ca, oz + ly * sa)
    cyl(0.14 * s, 0.1 * s, _CHROME, pt(0, 0.02 * s), (rx, 0, 0), bevel=0.025 * s, sides=20)
    cyl(0.065 * s, 0.98 * s, _BRASS, pt(0, 0.34 * s), (rx, 0, 0), bevel=0.015 * s, sides=18)
    ball(0.11 * s, _BRASS, pt(0, 0.64 * s), (1.1, 0.95, 0.95), (rx, 0, 0), fine=18)
    for k in (1, -1):
        ring(0.24 * s, 0.068 * s, _BRASS, pt(k * 0.22 * s, 0.83 * s), (90 + rx, 0, 0), 26)


def _eye(x, y, z, r=0.14, pupil=0.075, turn=(0, 0, 0)):
    """A glossy button or cartoon eye with a bright catchlight."""
    sx, sy, sz = (0.9, 1.05, 0.72)
    ball(r, _WHITE, (x, y, z), (sx, sy, sz), turn)
    off = r * 0.46
    sign = 1 if x >= 0 else -1
    ang = math.radians(turn[1])
    sa, ca = math.sin(ang), math.cos(ang)
    ball(pupil, _INK, (x + sa * off, y, z + ca * off), (sx, sy, sz * 0.9), turn)
    lx, lz = sign * r * 0.18, off + pupil * 0.52
    ball(r * 0.24, _WHITE, (x + lx * ca + lz * sa, y + r * 0.24, z - lx * sa + lz * ca))


def mouse():
    """1. Clockwork Mouse: plump grey felt body, pink ears, whiskers and cord tail."""
    felt = '#8e939e .92 0 0 0'
    chest = '#c7cbd4 .92 0 0 0'
    pink = '#ff88aa .68 0 0 0'
    body = loft([
        [-1.45, 0.48, 0.42, 0.85, 1.18],
        [-0.9, 0.94, 0.2, 0.88, 1.62],
        [-0.2, 0.96, 0.16, 0.86, 1.72],
        [0.45, 0.78, 0.2, 0.76, 1.48],
        [0.95, 0.54, 0.28, 0.66, 1.14],
        [1.45, 0.22, 0.42, 0.6, 0.78],
    ], felt, (0.38, 0.32), (0.82, 0.65))
    k = Skin(body)
    k.line([(0, -1.3), (0, 0.8)], 'y', _LINE, 0.012)
    for ax in ('x', '-x'):
        k.line([(-1.25, 0.85), (-0.4, 0.88), (0.5, 0.78), (1.15, 0.62)], ax, _LINE, 0.012)
    ball(0.46, chest, (0, 0.48, 0.52), (1.1, 0.78, 1.2))
    ball(0.17, pink, (0, 0.62, 1.48), (1.05, 0.92, 1.1))
    cyl(0.42, 0.1, _CHROME, (0, 0.16, -0.05), sides=24)

    for s in (1, -1):
        # button eyes
        ball(0.15, _INK, (s * 0.36, 0.96, 1.0), (0.85, 1.0, 0.9))
        ball(0.048, _WHITE, (s * 0.4, 1.02, 1.1))
        # big pink-lined ears
        cyl(0.56, 0.14, felt, (s * 0.72, 1.66, 0.38), (76, s * 24, 0), bevel=0.06, sides=32)
        cyl(0.4, 0.08, pink, (s * 0.736, 1.67, 0.415), (76, s * 24, 0), bevel=0.035, sides=28)
        # three curved whiskers per side
        for i in (-1, 0, 1):
            tube([
                (s * 0.22, 0.62 + i * 0.05, 1.24),
                (s * 0.68, 0.64 + i * 0.09, 1.28),
                (s * 1.15, 0.6 + i * 0.14, 1.18),
            ], 0.014, _INK, steps=4, sides=6)
        # hind haunches and four paws standing on y = 0
        ball(0.42, felt, (s * 0.68, 0.44, -0.68), (0.85, 0.95, 1.15))
        ball(0.3, pink, (s * 0.76, 0.144, -0.48), (0.8, 0.48, 1.35))
        cyl(0.16, 0.32, felt, (s * 0.56, 0.25, 0.62), (10, 0, 0), sides=18)
        ball(0.24, pink, (s * 0.62, 0.115, 0.68), (0.82, 0.48, 1.25))

    # curled cord tail with grommet and tip
    ring(0.12, 0.035, _CHROME, (0, 0.85, -1.4), (90, 0, 0), 20)
    tube([
        (0, 0.85, -1.3),
        (0, 0.72, -1.65),
        (0.25, 0.52, -1.92),
        (0.55, 0.38, -2.02),
        (0.68, 0.48, -1.78),
        (0.48, 0.72, -1.62),
        (0.22, 0.94, -1.76),
    ], [0.055, 0.05, 0.045, 0.042, 0.038, 0.034, 0.03], chest, sides=8)
    ball(0.05, pink, (0.22, 0.94, -1.76))
    _key((0, 1.62, -0.35), rx=-16, scale=1.0)
    return dict()


def robot():
    """2. 1950s Tin Robot: square head, glowing eyes, chest dials, clamp hands and big feet."""
    blue = '#2b7de9 .28 .65 .4 0'
    red = '#e83e2e .28 .65 .4 0'
    glow = '#ffe04d .15 0 .6 2.8'
    torso = loft([
        [-0.62, 0.84, 1.32, 1.95, 2.58],
        [-0.3, 0.94, 1.24, 1.95, 2.66],
        [0.3, 0.94, 1.24, 1.95, 2.66],
        [0.62, 0.84, 1.32, 1.95, 2.58],
    ], blue, (0.14, 0.14), (0.24, 0.24))
    k = Skin(torso)
    k.patch(rounded([(-0.66, 1.48), (0.66, 1.48), (0.66, 2.44), (-0.66, 2.44)], 0.08), 'z', _CHROME, 0.014, 0.08, (_INK, 0.016))
    for ax in ('x', '-x'):
        k.line([(0, 1.35), (0, 2.55)], ax, _LINE, 0.014)
    for sx in (-0.56, 0.56):
        for ry in (1.58, 2.34):
            k.patch(disc(sx, ry, 0.036, 12), 'z', _BRASS, 0.02, 0.05)

    # chest dials, power lamp and grille
    for s in (1, -1):
        ring(0.18, 0.032, _BRASS, (s * 0.36, 2.16, 0.63), (90, 0, 0), 24)
        cyl(0.17, 0.08, _CREAM, (s * 0.36, 2.16, 0.6), (90, 0, 0), bevel=0.005, sides=24)
        box(0.028, 0.13, 0.02, red, (s * 0.36, 2.18, 0.645), (0, 0, s * 35), r=0.005)
    ring(0.1, 0.024, _CHROME, (0, 2.16, 0.63), (90, 0, 0), 20)
    ball(0.09, glow, (0, 2.16, 0.62), (1, 1, 0.6))
    box(0.88, 0.24, 0.1, _INK, (0, 1.72, 0.59), r=0.02)
    for x in (-0.26, 0.0, 0.26):
        box(0.045, 0.18, 0.03, _BRASS, (x, 1.72, 0.64), r=0.008)

    # pelvis, bellows legs and big tin feet on y = 0
    box(1.42, 0.24, 0.82, _CHROME, (0, 1.22, 0), r=0.06)
    for s in (1, -1):
        cyl(0.2, 0.94, _CHROME, (s * 0.52, 0.78, -0.02), sides=20)
        for y in (0.54, 0.76, 0.98):
            ring(0.25, 0.055, blue, (s * 0.52, y, -0.02), sides=24, squash=0.8)
        cyl(0.28, 0.14, _CHROME, (s * 0.52, 0.34, -0.02), sides=24)
        box(0.68, 0.32, 1.24, red, (s * 0.52, 0.16, 0.14), r=0.06, top=(0.86, 0.88))
        box(0.64, 0.12, 0.2, _CHROME, (s * 0.52, 0.12, 0.72), r=0.04)

    # square head, glowing eyes, mouth grille, ear dials and antenna
    cyl(0.32, 0.22, _CHROME, (0, 2.72, 0), sides=24)
    box(1.22, 0.94, 1.04, blue, (0, 3.24, 0.02), r=0.1, seg=4)
    box(1.26, 0.06, 1.08, _CHROME, (0, 3.48, 0.02), r=0.02)
    box(0.68, 0.16, 0.05, _INK, (0, 2.98, 0.53), r=0.025)
    for x in (-0.2, 0.0, 0.2):
        box(0.03, 0.13, 0.03, _CHROME, (x, 2.98, 0.55), r=0.006)
    for s in (1, -1):
        ring(0.165, 0.034, _CHROME, (s * 0.3, 3.32, 0.54), (90, 0, 0), 24)
        cyl(0.15, 0.05, glow, (s * 0.3, 3.32, 0.535), (90, 0, 0), bevel=0.015, sides=24)
        cyl(0.2, 0.16, red, (s * 0.65, 3.26, 0.02), (0, 0, 90), bevel=0.03, sides=20)
        cyl(0.08, 0.12, _BRASS, (s * 0.74, 3.26, 0.02), (0, 0, 90), sides=16)
    cyl(0.16, 0.12, _CHROME, (0, 3.74, 0.02), top=0.1, sides=20)
    cyl(0.04, 0.32, _CHROME, (0, 3.92, 0.02), top=0.025, sides=14)
    ball(0.09, glow, (0, 4.1, 0.02))

    # arms and pincer clamp hands
    for s in (1, -1):
        ball(0.28, red, (s * 1.0, 2.38, 0.0))
        tube([
            (s * 1.05, 2.38, 0.0),
            (s * 1.26, 2.02, 0.1),
            (s * 1.3, 1.62, 0.36),
            (s * 1.26, 1.48, 0.66),
        ], [0.13, 0.12, 0.12, 0.11], _CHROME, sides=12)
        cyl(0.15, 0.12, red, (s * 1.26, 1.48, 0.68), (85, 0, 0), sides=18)
        tube([(s * 1.26, 1.52, 0.7), (s * 1.42, 1.58, 0.88), (s * 1.34, 1.56, 1.06)], [0.06, 0.055, 0.04], _BRASS, steps=4, sides=8)
        tube([(s * 1.26, 1.44, 0.7), (s * 1.1, 1.38, 0.88), (s * 1.18, 1.4, 1.06)], [0.06, 0.055, 0.04], _BRASS, steps=4, sides=8)

    _key((0, 2.02, -0.58), rx=-78, scale=1.05)
    return dict()


def crab():
    """3. Red Tin Beach Crab: wide carapace, two raised claws, eye stalks and six legs."""
    red = '#e62e25 .24 .55 .7 0'
    coral = '#ff5c38 .28 .45 .5 0'
    sand = '#ffb870 .35 .3 .3 0'
    shell = loft([
        [-1.08, 0.72, 0.62, 0.88, 1.12],
        [-0.5, 1.18, 0.48, 0.92, 1.48],
        [0.1, 1.24, 0.46, 0.92, 1.52],
        [0.65, 1.06, 0.52, 0.9, 1.38],
        [1.05, 0.74, 0.64, 0.86, 1.14],
    ], red, (0.35, 0.3), (0.75, 0.65))
    k = Skin(shell)
    for ax in ('x', '-x'):
        k.line([(-0.98, 0.92), (0, 0.94), (0.95, 0.88)], ax, _CHROME, 0.022)
    k.line([(-0.55, 0.35), (0, 0.15), (0.55, 0.35)], 'y', _LINE, 0.014)
    k.line([(-0.45, -0.35), (0, -0.15), (0.45, -0.35)], 'y', _LINE, 0.014)
    k.line([(-0.36, 0.92), (-0.18, 0.81), (0, 0.78), (0.18, 0.81), (0.36, 0.92)], 'z', _INK, 0.022)
    ball(0.85, sand, (0, 0.58, 0.0), (1.12, 0.25, 0.92))

    # eye stalks and big raised claws
    for s in (1, -1):
        cyl(0.11, 0.12, _CHROME, (s * 0.42, 1.28, 0.7), (18, 0, -s * 12), sides=16)
        tube([(s * 0.42, 1.18, 0.68), (s * 0.48, 1.72, 0.82), (s * 0.52, 2.02, 0.9)], [0.07, 0.06, 0.065], coral, steps=4, sides=10)
        _eye(s * 0.52, 2.12, 0.92, r=0.21, pupil=0.11)

        tube([(s * 0.92, 0.92, 0.62), (s * 1.24, 1.12, 0.96), (s * 1.26, 1.62, 1.18)], [0.14, 0.13, 0.14], coral, steps=5, sides=10)
        cyl(0.17, 0.1, _CHROME, (s * 1.26, 1.66, 1.18), (20, 0, 0), sides=18)
        ball(0.36, red, (s * 1.22, 1.98, 1.26), (0.85, 1.18, 0.95), (22, 0, s * 12))
        tube([(s * 1.24, 2.22, 1.28), (s * 1.22, 2.52, 1.44), (s * 1.0, 2.66, 1.62)], [0.16, 0.11, 0.04], red, steps=4, sides=10)
        tube([(s * 1.12, 1.96, 1.42), (s * 0.98, 2.18, 1.56), (s * 0.94, 2.42, 1.6)], [0.12, 0.085, 0.035], coral, steps=4, sides=10)

        # six legs (three per side) standing cleanly on y = 0
        for zb, zt, xk, xf in ((0.25, 0.58, 1.44, 1.54), (-0.18, -0.18, 1.5, 1.62), (-0.6, -0.96, 1.4, 1.48)):
            ball(0.12, _CHROME, (s * 0.98, 0.74, zb))
            tube([(s * 0.92, 0.72, zb), (s * xk, 0.84, (zb + zt) * 0.5), (s * xf, 0.12, zt)], [0.11, 0.095, 0.075], coral, steps=4, sides=8)
            ball(0.11, red, (s * xf, 0.11, zt), (1.0, 1.0, 1.15))

    _key((0, 1.44, -0.22), rx=-12, scale=1.05)
    return dict()


def ladybird():
    """4. Red Tin Ladybird: glossy domed shell with black spots, antennae and six small feet."""
    red = '#e62626 .18 .45 .9 0'
    head_paint = '#1b1e2e .28 .4 .6 0'
    belly = '#242738 .45 .5 0 0'
    shell = loft([
        [-1.65, 0.56, 0.36, 0.58, 0.88],
        [-1.05, 1.18, 0.24, 0.56, 1.62],
        [-0.2, 1.34, 0.22, 0.54, 1.86],
        [0.62, 1.18, 0.24, 0.54, 1.64],
        [1.12, 0.82, 0.3, 0.54, 1.18],
    ], red, (0.45, 0.3), (0.9, 0.38))
    ball(0.76, head_paint, (0, 0.72, 1.08), (1.02, 0.78, 0.92))
    ball(1.1, belly, (0, 0.28, -0.15), (1.05, 0.16, 1.25))

    k = Skin(shell)
    k.line([(0, -1.58), (0, 1.08)], 'y', _CHROME, 0.025)
    for ax in ('x', '-x'):
        k.line([(-1.4, 0.46), (-0.5, 0.44), (0.5, 0.44), (0.98, 0.46)], ax, _CHROME, 0.022)
        k.patch(disc(-0.22, 1.05, 0.26, 20), ax, head_paint, 0.014, 0.08)

    for s in (1, -1):
        # black spots on the dome
        k.patch(disc(s * 0.56, 0.42, 0.26, 20), 'y', head_paint, 0.014, 0.08)
        k.patch(disc(s * 0.54, -0.82, 0.28, 20), 'y', head_paint, 0.014, 0.08)
        # bright cartoon eyes
        _eye(s * 0.34, 0.94, 1.58, r=0.19, pupil=0.105, turn=(0, s * 16, 0))
        # curved antennae with red bobbles
        tube([(s * 0.24, 1.1, 1.38), (s * 0.44, 1.54, 1.72), (s * 0.66, 1.72, 1.98)], [0.045, 0.038, 0.035], _CHROME, steps=4, sides=8)
        ball(0.11, red, (s * 0.68, 1.72, 2.02))
        # three small feet per side resting on y = 0
        for zl, xl in ((0.55, 1.24), (-0.15, 1.38), (-0.85, 1.2)):
            tube([(s * 0.86, 0.28, zl), (s * (xl - 0.08), 0.22, zl), (s * xl, 0.08, zl)], [0.09, 0.08, 0.075], _CHROME, steps=3, sides=8)
            ball(0.12, head_paint, (s * xl, 0.072, zl), (1.1, 0.6, 1.25))

    _key((0, 1.78, -0.22), rx=-10, scale=1.05)
    return dict()


def penguin():
    """5. Tin Penguin: glossy dark coat, white belly, orange feet and beak, and a small scarf."""
    coat = '#1e2438 .22 .55 .7 0'
    orange = '#ff761a .28 .2 .7 0'
    scarf = '#e62e3d .75 0 0 0'
    body = loft([
        [-0.98, 0.48, 0.45, 1.15, 1.82],
        [-0.55, 0.95, 0.22, 1.15, 2.24],
        [0.0, 1.04, 0.18, 1.15, 2.38],
        [0.55, 0.95, 0.22, 1.15, 2.24],
        [0.95, 0.54, 0.38, 1.15, 1.85],
    ], coat, (0.35, 0.35), (0.78, 0.68))
    head = ball(0.76, coat, (0, 2.78, 0.04), (1.04, 0.96, 1.0))
    ball(0.32, coat, (0, 0.52, -0.95), (0.85, 0.65, 1.35))

    k = Skin(body, head)
    k.patch(rounded([(-0.68, 0.36), (0.68, 0.36), (0.58, 2.02), (-0.58, 2.02)], 0.26), 'z', _CREAM, 0.014, 0.09, (_LINE, 0.012))
    k.patch(rounded([(-0.52, 2.52), (0.52, 2.52), (0.48, 3.14), (0, 2.98), (-0.48, 3.14)], 0.12), 'z', _CREAM, 0.014, 0.08)
    for ax in ('x', '-x'):
        k.line([(0, 0.4), (0, 2.1)], ax, _CHROME, 0.015)

    # orange beak and eyes
    lathe([[0, 0], [0.22, 0.02], [0.16, 0.24], [0.05, 0.46], [0, 0.48]], orange, (0, 2.74, 0.72), (96, 0, 0), sides=24)
    lathe([[0, 0], [0.16, 0.02], [0.1, 0.22], [0, 0.34]], orange, (0, 2.66, 0.72), (108, 0, 0), sides=20)
    for s in (1, -1):
        _eye(s * 0.28, 2.96, 0.71, r=0.135, pupil=0.078, turn=(0, s * 14, 0))
        ball(0.11, '#ff9a76 .65 0 0 0', (s * 0.42, 2.74, 0.65), (1.0, 0.75, 0.6))

    # small red scarf with cream trim
    ring(0.68, 0.15, scarf, (0, 2.28, 0.02), (4, 0, 0), 28, 1.05)
    ring(0.76, 0.045, _CREAM, (0, 2.28, 0.02), (4, 0, 0), 28)
    tube([(-0.32, 2.24, 0.66), (-0.38, 1.92, 0.88), (-0.42, 1.56, 0.98)], [0.13, 0.14, 0.15], scarf, steps=4, sides=10)
    box(0.24, 0.06, 0.22, _CREAM, (-0.42, 1.66, 0.96), (-18, 0, 0), r=0.02)

    # outstretched tin flippers and webbed orange feet on y = 0
    for s in (1, -1):
        ball(0.18, _CHROME, (s * 0.82, 1.95, 0.0))
        slab(rounded([(0.0, -0.18), (s * 0.64, -0.12), (s * 0.76, 0.02), (s * 0.58, 0.2), (0.0, 0.18)], 0.09), 0.16, coat, (s * 0.76, 1.85, 0.02), (0, -s * 10, -s * 32), bevel=0.045, seg=3)
        cyl(0.2, 0.3, orange, (s * 0.44, 0.24, 0.08), sides=20)
        slab(rounded([(-0.18, -0.35), (0.18, -0.35), (0.34, 0.38), (0.14, 0.48), (0, 0.42), (-0.14, 0.48), (-0.34, 0.38)], 0.07), 0.18, orange, (s * 0.48, 0.09, 0.34), (90, s * 14, 0), bevel=0.04)

    _key((0, 1.72, -0.78), rx=-66, scale=1.05)
    return dict()


def duck():
    """6. Bath Duck on Wheels: glossy yellow duck with orange bill on four small red wheels."""
    yellow = '#ffd21f .22 0 .9 0'
    orange = '#ff6b1a .24 0 .8 0'
    red = '#e62e25 .24 .2 .8 0'

    # four small red wheels and steel axles standing on y = 0
    box(0.86, 0.18, 2.05, red, (0, 0.45, 0), r=0.04)
    for z in (0.88, -0.88):
        cyl(0.085, 2.32, _CHROME, (0, 0.42, z), (0, 0, 90), sides=16)
        for s in (1, -1):
            lathe([[0.12, -0.13], [0.34, -0.14], [0.42, -0.07], [0.42, 0.07], [0.34, 0.14], [0.12, 0.13]], red, (s * 1.1, 0.42, z), (0, 0, 90), sides=28)
            cyl(0.24, 0.22, _CHROME, (s * 1.1, 0.42, z), (0, 0, 90), sides=20)
            cyl(0.09, 0.28, _BRASS, (s * 1.1, 0.42, z), (0, 0, 90), bevel=0.02, sides=6)

    # plump yellow duck body with upturned tail
    body = loft([
        [-1.68, 0.22, 1.32, 1.56, 1.82],
        [-1.25, 0.72, 0.78, 1.24, 1.72],
        [-0.55, 1.06, 0.46, 1.12, 1.84],
        [0.25, 1.12, 0.44, 1.12, 1.88],
        [0.95, 0.96, 0.54, 1.18, 1.86],
        [1.38, 0.54, 0.88, 1.34, 1.72],
    ], yellow, (0.24, 0.36), (0.82, 0.75))
    wings = [ball(0.68, yellow, (s * 0.96, 1.26, -0.18), (0.34, 0.68, 1.18), (-14, -s * 10, s * 8)) for s in (1, -1)]
    k = Skin(body, *wings)
    for ax in ('x', '-x'):
        k.line([(-0.68, 1.32), (-0.3, 1.06), (0.18, 1.12), (0.32, 1.36)], ax, orange, 0.022)

    # neck, round head, tuft, collar, orange bill and glossy eyes
    cyl(0.52, 0.7, yellow, (0, 1.98, 0.62), (8, 0, 0), top=0.46, bevel=0.14, sides=28)
    ring(0.51, 0.065, red, (0, 1.94, 0.62), (8, 0, 0), 26)
    ball(0.08, _BRASS, (0, 1.88, 1.14))
    ball(0.72, yellow, (0, 2.48, 0.68), (1.02, 0.96, 1.04))
    tube([(0, 3.1, 0.66), (0, 3.28, 0.56), (0, 3.32, 0.42)], [0.1, 0.08, 0.04], yellow, steps=3, sides=8)
    ball(0.42, orange, (0, 2.4, 1.32), (1.12, 0.44, 1.24), (6, 0, 0))
    ball(0.36, orange, (0, 2.28, 1.26), (1.02, 0.32, 1.12), (-10, 0, 0))
    for s in (1, -1):
        ball(0.032, _INK, (s * 0.14, 2.56, 1.48))
        _eye(s * 0.38, 2.66, 1.24, r=0.175, pupil=0.1, turn=(0, s * 20, 0))

    _key((0, 1.76, -0.55), rx=-28, scale=1.02)
    return dict()


def cat():
    """A lucky cat on wheels of gold: white, one paw up, red collar with a bell."""
    white, red, gold, ink, pink = '#fff6ea .3 0 1 0', '#d8321f .35 0 .8 0', '#e0a93a .22 .95 0 0', '#1b1a22 .4 0 .3 0', '#ff9fa6 .5 0 .2 0'
    body = loft([[-1.35, 0.95, 0.35, 1.2, 2.1], [-0.5, 1.25, 0.3, 1.2, 2.5], [0.5, 1.15, 0.3, 1.15, 2.4], [1.15, 0.8, 0.4, 1.1, 1.9]], white, (0.9, 0.9), (0.9, 0.7), steps=36, around=32)
    ball(1.22, white, (0, 3.05, 0.35), (1.08, 0.92, 0.95), fine=32)
    for s in (1, -1):
        lathe([[0, 0], [0.46, 0.02], [0.3, 0.42], [0.06, 0.82], [0, 0.84]], white, (s * 0.72, 3.78, 0.3), (0, 0, -s * 16), 20); lathe([[0, 0], [0.26, 0.02], [0.16, 0.3], [0, 0.56]], red, (s * 0.72, 3.84, 0.46), (6, 0, -s * 16), 16)
        tube([(s * 0.26, 3.12, 1.44), (s * 0.45, 3.28, 1.4), (s * 0.64, 3.12, 1.32)], 0.05, ink, steps=4)
        for k in (-1, 0, 1): tube([(s * 0.62, 2.84 + k * 0.1, 1.32), (s * 1.42, 2.88 + k * 0.24, 1.12)], 0.022, ink, steps=1, sides=5)
        ball(0.2, pink, (s * 0.74, 2.8, 1.22), (1, 0.6, 0.35), fine=14)
        ball(0.42, white, (s * 0.62, 0.32, 1.1), (0.95, 0.75, 1.3), fine=18)
        cyl(0.42, 0.24, gold, (s * 1.12, 0.42, -0.75), (0, 0, 90), bevel=0.07); cyl(0.42, 0.24, gold, (s * 1.12, 0.42, 0.72), (0, 0, 90), bevel=0.07)
    ball(0.11, pink, (0, 2.94, 1.5), (1.2, 0.8, 0.8), fine=12); tube([(-0.2, 2.74, 1.44), (-0.09, 2.68, 1.47), (0, 2.76, 1.48), (0.09, 2.68, 1.47), (0.2, 2.74, 1.44)], 0.03, ink, steps=3)
    ring(0.98, 0.13, red, (0, 2.2, 0.2), (8, 0, 0), 36, 0.8); ball(0.26, gold, (0, 1.98, 1.2), fine=18); tube([(-0.16, 1.9, 1.42), (0.16, 1.9, 1.42)], 0.03, ink, steps=1)
    tube([(-0.95, 2.0, 0.55), (-1.35, 2.5, 0.75), (-1.28, 3.25, 0.95)], [0.32, 0.3, 0.3], white, sides=14); ball(0.42, white, (-1.26, 3.5, 1.02), (0.95, 1.0, 0.85), fine=18)
    tube([(0.9, 1.7, 0.7), (1.05, 1.2, 1.1), (0.55, 1.0, 1.4)], [0.3, 0.28, 0.26], white, sides=14)
    slab([(0.52 * math.cos(a), 0.72 * math.sin(a)) for a in (2 * math.pi * i / 28 for i in range(28))], 0.1, gold, (0.1, 1.15, 1.45), (-12, 0, 0), 0.04); number('8', 0.62, red, (0.1, 1.15, 1.52), (-12, 0, 0), 0.04)
    for x, z, r in ((0.5, -0.75, 0.42), (-0.55, -0.3, 0.34)): ball(r, '#e08a3a .35 0 .8 0', (x, 2.02 if x > 0 else 2.16, z), (1.1, 0.75, 1.2), fine=16)
    tube([(0, 0.9, -1.25), (0, 1.1, -1.85), (0, 1.8, -2.05), (0, 2.3, -1.8)], [0.24, 0.23, 0.22, 0.16], white, sides=12)
    cyl(0.1, 0.6, gold, (0, 2.62, -0.62), (-25, 0, 0)); ring(0.3, 0.09, gold, (0.32, 3.0, -0.95), (65, 0, 0), 24); ring(0.3, 0.09, gold, (-0.32, 3.0, -0.95), (65, 0, 0), 24)
    return dict()
