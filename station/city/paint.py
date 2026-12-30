"""What is painted on the roads of the harbour front, clean, and how worn their asphalt is.
    python -I station/city/paint.py <public/city> <folder of fonts> <ktx program> <out.ktx2> [picture.png]
From the air the paint is a smear with the shadows of the day it was photographed in. So the lines were read off those pictures once
(they are the real ones: lanes, arrows, crossings, box junctions, in metres on our map) and are drawn here again.
Red: how far inside the paint a spot is, 0.5 at its edge, +-0.4 m. Green: 1 where it is yellow. Blue: wear of the asphalt, 0.5 is plain.
The west half lies above the east half. The same numbers are in ROAD in src/station/city/road.ts."""
import gzip, math, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
CITY, FONTS, KTX, OUT = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], Path(sys.argv[4])
X, Z, W, D, K, S = -340, -101, 720, 161, 8, 24 # metres; dots a metre in the picture and while drawing
WHITE, YELLOW = [], [] # what to draw: ('poly', points) in metres
def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def bar(a, b, w, to):
    dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1; nx, nz = -dz / l * w / 2, dx / l * w / 2; to.append([(a[0] + nx, a[1] + nz), (b[0] + nx, b[1] + nz), (b[0] - nx, b[1] - nz), (a[0] - nx, a[1] - nz)])
def line(p, w=0.15, to=WHITE):
    for a, b in zip(p, p[1:]): bar(a, b, w, to)
def dash(p, on=1.0, off=5.0, w=0.15, to=WHITE, near=None):
    """near: from so many metres before the end on, long ones"""
    n = [0]; [n.append(n[-1] + math.dist(a, b)) for a, b in zip(p, p[1:])]; L = n[-1]
    def at(s):
        for i in range(1, len(p)):
            if s <= n[i] + 1e-9: return lerp(p[i - 1], p[i], (s - n[i - 1]) / (n[i] - n[i - 1]))
        return p[-1]
    s = 0
    while s < L:
        o, f = (4.0, 2.0) if near and s > L - near else (on, off)
        bar(at(s), at(min(L, s + o)), w, to); s += o + f
def zebra(a0, a1, b0, b1, n, w=0.5):
    for i in range(n): t = (i + 0.5) / n; bar(lerp(a0, a1, t), lerp(b0, b1, t), w, YELLOW)
    # the studs either side, where one walks
    for p, q, r in ((a0, a1, b0), (b0, b1, a0)):
        L = math.dist(p, q); d = math.dist(p, r); o = ((p[0] - r[0]) / d * 0.35, (p[1] - r[1]) / d * 0.35)
        for i in range(int(L / 0.55) + 1): t = i * 0.55 / L; c = lerp(p, q, t); bar((c[0] + o[0] - 0.09, c[1] + o[1]), (c[0] + o[0] + 0.09, c[1] + o[1]), 0.18, WHITE)
def inside(p, poly):
    r = False
    for (x0, z0), (x1, z1) in zip(poly, poly[1:] + poly[:1]):
        if (z0 > p[1]) != (z1 > p[1]) and p[0] < (x1 - x0) * (p[1] - z0) / (z1 - z0) + x0: r = not r
    return r
def clip(a, b, poly):
    cuts = [0, 1]
    for p, q in zip(poly, poly[1:] + poly[:1]):
        d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0])
        if abs(d) < 1e-9: continue
        t = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d; u = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d
        if 0 < t < 1 and 0 <= u <= 1: cuts.append(t)
    cuts.sort(); return [(lerp(a, b, s), lerp(a, b, e)) for s, e in zip(cuts, cuts[1:]) if inside(lerp(a, b, (s + e) / 2), poly)]
def hatch(poly, gap, turn, w, to, rim=0.0):
    cx, cz = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly); c, s = math.cos(turn), math.sin(turn)
    for i in range(-30, 31): o = (cx - s * i * gap, cz + c * i * gap); [bar(a, b, w, to) for a, b in clip((o[0] - c * 80, o[1] - s * 80), (o[0] + c * 80, o[1] + s * 80), poly)]
    if rim: line(poly + poly[:1], rim, to)
def box(*poly, gap=2.6): t = math.atan2(poly[1][1] - poly[0][1], poly[1][0] - poly[0][0]); [hatch(list(poly), gap, t + k, 0.18, YELLOW) for k in (0.86, -0.86)]; line(list(poly) + [poly[0]], 0.26, YELLOW)
def arrow(x, z, dx, dz, kind='s', L=4.2):
    """straight on, to the left or right, or both"""
    l = math.hypot(dx, dz); dx, dz = dx / l, dz / l; P = lambda f, r: (x + dx * f - dz * r, z + dz * f + dx * r)
    if kind == 's': bar(P(-L / 2, 0), P(L / 2 - 1.3, 0), 0.20, WHITE); WHITE.append([P(L / 2 - 1.5, -0.42), P(L / 2, 0), P(L / 2 - 1.5, 0.42)])
    else:
        bar(P(-L / 2, 0), P(L / 2 - 1.35, 0), 0.20, WHITE)
        for r in {'l': (-1,), 'r': (1,), 'b': (-1, 1)}[kind]: line([P(L / 2 - 1.45, 0), P(L / 2 - 1.05, 0.52 * r)], 0.24); WHITE.append([P(L / 2 - 1.15, 0.22 * r), P(L / 2, 0.72 * r), P(L / 2 - 1.05, 0.98 * r)])
TEXT = []
def words(t, x, z, dx, dz, size, deep): TEXT.append((t, x, z, math.atan2(dz, dx), size, deep)) # read by who comes along dx, dz
# ---- the road along the water, eastbound
def rows(*lines, **k): [dash(list(p), **k) for p in lines]
rows([(-172, 8.2), (-140, 2.9), (-110, -2.6), (-87, -7.2)], [(-172, 11.7), (-140, 6.4), (-110, 1.1), (-87, -4.0)], [(-172, 15.2), (-140, 9.9), (-110, 4.6), (-87, -0.8)], near=30)
rows([(-50, -11.3), (6, -16.2), (67, -21.3)], [(-50, -8.2), (6, -13.1), (67, -18.0)], [(-50, -4.9), (6, -10.0), (67, -14.9)], near=34); rows([(32, -8.7), (67, -11.8)], on=4, off=2)
rows([(140, -25.8), (176, -28.5), (205, -31.2), (217, -32.4)], [(140, -22.4), (176, -25), (205, -27.3)], [(140, -19), (176, -21.4), (205, -23.3), (217, -24.4)], near=30); rows([(222, -32.6), (250, -37), (275, -42), (298, -52)], [(118, -24), (129, -25)], [(118, -20), (129, -21)])
line([(205, -27.3), (218, -28.3)]); line([(219, -24.4), (255, -29.6)]); line([(219, -16.1), (258, -22.4)])
# and back
rows([(213, -15.6), (177, -12.2), (145, -8.8), (131.5, -7.3)], [(213, -7.4), (177, -4.5), (145, -1.4), (131.5, -0.2)], near=34); line([(213, -10.8), (177, -8.4), (145, -5.2), (131.5, -4.0)]); rows([(290, -19.3), (262, -13.3), (240, -9.3)], [(290, -15.5), (262, -10), (240, -5.9)], near=20)
rows([(78, -2.2), (0, -0.9), (-24, 0.9)], [(78, 1.1), (0, 2.4), (-26, 4.1)], [(78, 4.2), (0, 5.9), (-44, 7.8)], [(119, 1.7), (88, 0.2)]); [line([(-28, 4.2 + o), (-62, 8.2 + o)], 0.14) for o in (-0.16, 0.16)]
rows([(-100, 13.7), (-122, 14.6), (-150, 19.2), (-176, 25.4)], near=20); [line([(106, -3.5 + o), (120, -2.6 + o)]) for o in (-0.18, 0.18)]
for x, z in ((-132, -0.9), (-131, 2.6), (-103, -6.2), (-102.5, -2.8), (-103, 0.6), (-102.6, 3.7), (6.6, -17.8), (7, -14.6), (7, -11.6), (7.4, -8.4), (50, -21.4), (51, -18.2), (52, -15.1), (51, -11.9), (176, -30.2), (176.5, -26.8), (176.5, -23.2), (177, -19.7), (205, -32.9), (205, -29.4), (205, -25.2), (205, -21.6)): arrow(x, z, 1, -0.17 if x < -90 else -0.085)
for x, z in ((-16, -1.8), (8, -3), (-36, 1.6), (-37, 9.0), (147, -11), (140, -6.7), (146.5, -3.3), (147.5, 0.7), (177, -14), (177, -10.3), (177, -6.4), (177, -2.8), (204.5, -12.9), (204.5, -8.7), (204.8, -5.3), (208, -1.9), (258, -14.6), (256, -10.8), (-149, 17.3), (-149, 21), (165, 13.6)): arrow(x, z, -1, 0.17 if x < -90 else 0.085)
# ---- the wide road north
rows([(96.4, -50), (95.4, -70), (93.7, -84), (93.4, -100)]); rows([(101.8, -100), (103.2, -80), (105.8, -43.4)], [(104.9, -100), (106.8, -75), (109.4, -43.2)], on=4, off=2)
rows([(90.7, -92.8), (91.5, -76.4)], on=1, off=1); line([(88.0, -92.8), (90.7, -92.8)]); line([(89.2, -76.4), (91.5, -76.4)])
for x, z, k in ((101.9, -85, 'r'), (104.9, -85.3, 'b'), (107.6, -86, 'l'), (105.6, -74, 'b'), (104.4, -55, 'r'), (107.5, -55, 'b'), (110.3, -56, 'l')): arrow(x, z, 0.05, 1, k) # none on the way north
[words(t, 89.5 + i * 0.25, -90.4 + i * 4.2, -0.05, -1, 2.3, d) for i, (t, d) in enumerate((('BUS', 1.9), ('STOP', 1.9), ('巴士', 2.6), ('站', 2.6)))]
# ---- the western road
[line([(-208.1 + o, -90), (-201.5 + o, -57), (-192.4 + o, -9)], 0.13, YELLOW) for o in (-0.15, 0.15)]
rows([(-203.6, -88), (-202.3, -80), (-196.8, -49), (-190.3, -11)], [(-200.2, -88), (-193.5, -50), (-186.3, -12)], near=40)
for x, z in ((-194.3, -44), (-191, -45), (-193.3, -21.5), (-190.1, -21.5), (-187, -22.5)): arrow(x, z, 0.17, 1, 'l')
# ---- the road past the old police headquarters
rows([(-81, -20), (-83.6, -34), (-87.4, -50), (-92.5, -67), (-96.6, -82.6)], [(-76, -16), (-79.8, -31), (-83.8, -48), (-88.3, -66), (-92.7, -83.6)], [(-84, -82), (-76.2, -50), (-69.3, -21)], [(-78.6, -72), (-72.8, -50), (-66.9, -28)], near=36)
for x, z in ((-88.2, -71), (-91.6, -70), (-94.6, -69), (-81.9, -47.5), (-85.1, -46), (-88.5, -45)): arrow(x, z, -0.24, -1)
for x, z in ((-82.3, -65), (-79, -65), (-74.1, -35), (-71, -37)): arrow(x, z, 0.24, 1, 'l')
arrow(-77.4, -75, 0.12, 1)
# ---- the two narrow ones, and the one down to the water in the east
rows([(-9.6, -24), (-10.8, -60), (-12.6, -84)], [(-7.4, -48), (-9.8, -84)], near=28)
for x, z in ((-10.0, -70), (-13.1, -70), (-8.6, -40), (-11.9, -40)): arrow(x, z, -0.06, -1)
rows([(224.3, -100), (225.3, -80), (226.6, -55)], on=4, off=2); rows([(222.7, 9), (223.8, 32)], [(232.9, 9), (234, 32)])
for x, z in ((223.0, -87), (224.4, -66), (228.6, -90)): arrow(x, z, -0.05, -1)
for x, z in ((220.3, 11.5), (224.8, 11.5), (221.3, 20), (225.7, 20)): arrow(x, z, -0.05, -1)
for x, z in ((231.3, 14), (235.8, 15)): arrow(x, z, 0.05, 1)
line([(-226, 31), (-215, 25.6), (-205, 20), (-196.6, 16.4)]); rows([(-206, 29), (-194.6, 20)], [(-208, 34), (-194, 23.6)], near=9); [arrow(x, z, 0.75, -0.62) for x, z in ((-202, 22.6), (-200.4, 26.6))]
# ---- where one stops, where one crosses, where nobody may stand
for a, b in (((103.3, -41.6), (112.5, -42.3)), ((67.5, -24.2), (68.5, -9.2)), ((129.8, -10.8), (130.8, 4.2)), ((-85.9, -10.4), (-84.6, 1.8)), ((-72, -18.6), (-65.6, -20.1)), ((-99.2, -82.8), (-90, -85.1)), ((-191.8, -8.4), (-182.4, -10.2)), ((-197, 12.6), (-192.7, 25.6)), ((-182.5, 23), (-179, 31.6)), ((-15.8, -86), (-7.4, -86.6)), ((218.7, -36.6), (219.8, -20.4)), ((238.7, -12.8), (240.2, -3.2)), ((-76, -100), (-76, -95.4))): bar(a, b, 0.32, WHITE)
for q in (((93.6, -48.6), (100, -48.4), (94, -42.2), (100.5, -42.2), 7), ((103.6, -39.3), (112.6, -39.6), (104.3, -34.3), (113, -34.6), 9), ((69.9, -24.3), (70.6, -9.5), (77.5, -24.8), (78.2, -9.8), 15), ((79, -4.4), (79.3, 4.5), (86.8, -5), (87, 4.1), 10),
          ((130.4, -28.2), (131.1, -15.9), (138.2, -28.7), (138.8, -16.4), 13), ((120.7, -10), (121, -4.3), (127.3, -10.5), (127.6, -4.9), 6), ((121, 0), (121.4, 4.4), (127.8, -0.5), (128.2, 4.1), 5), ((218, 2.6), (225.4, 2.1), (218.3, 6), (225.7, 5.4), 8), ((228.8, 1.8), (236.2, 0.9), (229.1, 5.1), (236.5, 4.4), 8),
          ((-190.4, -7.2), (-183, -8.3), (-188.8, 6), (-180.8, 4.2), 9), ((-193.3, 12.3), (-188.9, 24.2), (-189.4, 10.6), (-184.7, 22), 13), ((-188.5, 27), (-184, 35), (-183.7, 24.7), (-180.3, 32.4), 9), ((-99.6, -88.4), (-91.7, -90.4), (-98.9, -85.6), (-91, -87.5), 8), ((-89.6, -91), (-83.3, -92.3), (-89, -88), (-82.7, -89.4), 7),
          ((-81.8, -99.8), (-81.8, -94.6), (-78.4, -99.8), (-78.3, -94.5), 6), ((-78.6, -89.8), (-75.3, -85.9), (-75.5, -91.9), (-72.4, -88), 6), ((-15.6, -91.2), (-8.3, -91.4), (-15.5, -88.6), (-8, -88.7), 8), ((-23.8, -99.8), (-23.6, -96), (-20.6, -99.8), (-20.4, -95.8), 4)): zebra(*q)
box((88, -25.6), (111, -27.9), (115.4, -26.6), (117.1, -13.6), (87.6, -10.4)); box((-83.8, -10.5), (-53.2, -13.6), (-52, -1.3), (-82, 2.3)); box((-188.4, 8.2), (-179.4, 6.6), (-177.2, 18.6), (-182.6, 19.8)); box((-210.4, -100.9), (-203.9, -100.9), (-203.2, -90.3), (-206.6, -90))
box((21.3, 5.7), (38.8, 4.6), (39, 7.7), (21.3, 8.5), gap=1.9); box((214.9, -6.8), (227.8, -7.8), (228, -4.6), (215, -3.8), gap=2.1); box((215, -3.2), (228, -4.1), (228.4, -0.8), (215.3, -0.4), gap=2.1); box((-103.8, -100.9), (-86.6, -100.9), (-85, -94.3), (-100.6, -91.1)); box((-16.8, -100.9), (-7.9, -100.9), (-7.9, -96), (-16.5, -95.8))
hatch([(-108.4, 8.4), (-97, 11.5), (-71.4, 9.2), (-79.2, 2.4)], 2.3, -0.80, 0.85, WHITE, 0.16)

# ---- drawn piece by piece
b = np.frombuffer(gzip.decompress((CITY / 'mask.gz').read_bytes()), np.uint8).reshape(3, 1504, 4608); road = (np.cumsum(b[0].astype(np.uint32), axis=1).astype(np.uint8).astype(np.float32) - 128) / 127 * 4
road = road[int((Z + 160) * 4):int((Z + 160 + D) * 4), int((X + 560) * 4):int((X + 560 + W) * 4)]; r8 = nd.zoom(road, 2, order=1)
font = {}
def write(d, t, x, z, turn, size, deep, x0):
    px = 200; f = font.setdefault(t.isascii(), ImageFont.truetype(str(FONTS / ('oswald.ttf' if t.isascii() else 'sans.ttf')), px)); f.set_variation_by_axes([500 if t.isascii() else 700]); q = f.getbbox(t); m = Image.new('L', (q[2] - q[0], q[3] - q[1]), 0); ImageDraw.Draw(m).text((-q[0], -q[1]), t, font=f, fill=255)
    m = m.resize((int(size * S * (1 if len(t) > 1 else 0.6)), int(deep * S)), Image.LANCZOS).rotate(-math.degrees(turn) - 90, expand=True, resample=Image.BICUBIC); d.paste(255, (int((x - x0) * S - m.width / 2), int((z - Z) * S - m.height / 2)), m)
def field(polys, texts, x0, w):
    im = Image.new('L', (w * S, D * S), 0); d = ImageDraw.Draw(im)
    for p in polys:
        if max(q[0] for q in p) > x0 and min(q[0] for q in p) < x0 + w: d.polygon([((q[0] - x0) * S, (q[1] - Z) * S) for q in p], fill=255)
    for t in texts:
        if x0 - 3 < t[1] < x0 + w + 3: write(im, *t, x0)
    m = np.asarray(im) > 127; o = nd.distance_transform_edt(m) - nd.distance_transform_edt(~m); o = nd.uniform_filter(o.astype(np.float32), 3); h = S // K; return o[h // 2::h, h // 2::h] / S
white = np.full((D * K, W * K), -9, np.float32); yellow = white.copy(); M = 4
for x0 in range(X, X + W, 60):
    a, z = max(X, x0 - M), min(X + W, x0 + 60 + M); cut = slice((x0 - a) * K, (x0 - a + 60) * K); at = slice((x0 - X) * K, (x0 - X + 60) * K)
    white[:, at] = field(WHITE, TEXT, a, z - a)[:, cut]; yellow[:, at] = field(YELLOW, [], a, z - a)[:, cut]
# the yellow line along the kerb, but not across a crossing or a junction's mouth, and not where the road is only a lay-by
xs, zs = np.meshgrid(X + (np.arange(W * K) + 0.5) / K, Z + (np.arange(D * K) + 0.5) / K)
calm = (nd.minimum_filter(white, 9) < -0.39) & (nd.minimum_filter(yellow, 9) < -0.39); smooth = nd.gaussian_filter(r8, 5); side = 0.055 - np.minimum(np.abs(smooth - 0.36), np.where((zs < -30) & (xs > 85) & (xs < 115) | (zs > -40) & (np.abs(xs) < 230), np.abs(smooth - 0.60), 9))
keep = np.ones_like(side, bool)
for x0, z0, x1, z1 in ((64, 7, 100, 60), (140, 0, 205, 30), (205, 0, 245, 60), (-340, 20, -200, 60), (-55, 11, 45, 60), (92, -50, 114, -33), (68, -26, 90, 6), (118, -31, 141, 6), (-200, 5, -176, 37), (-101, -93, -70, -84), (-17, -93, -6, -87), (20, -50, 64, -23), (256, -34, 330, -10)): keep &= ~((xs > x0) & (xs < x1) & (zs > z0) & (zs < z1))
keep[:14] = False; yellow = np.maximum(yellow, np.where(keep, side, -9)); white[r8 < 0.04] = -9; yellow[r8 < 0.04] = -9

# ---- the asphalt: which way each piece of road runs, streaks along it, patches where it was dug up, seams of tar, oil where cars wait
R = np.random.default_rng(5); ROADS = [[(-340, 45), (-200, 21), (-110, 1), (-50, -4), (0, -8), (68, -8), (120, -11), (176, -15), (230, -20), (300, -36), (380, -60)], [(-212, -101), (-198, -50), (-184, 8)], [(-97, -101), (-81, -50), (-70, -10)], [(-11, -101), (-7, -20)], [(97, -101), (103, -25)], [(223, -101), (227, -38)], [(228, 0), (229, 60)]]
best = np.full(xs.shape, 1e9, np.float32); along = np.zeros_like(best); across = np.zeros_like(best); way = np.zeros_like(best)
for n, p in enumerate(ROADS):
    s = 300.0 * n
    for a, c in zip(p, p[1:]):
        L = math.dist(a, c); ux, uz = (c[0] - a[0]) / L, (c[1] - a[1]) / L; f = (xs - a[0]) * ux + (zs - a[1]) * uz; q = np.clip(f, 0, L); e = np.hypot(xs - a[0] - ux * q, zs - a[1] - uz * q) + (2 if n == 0 else 0); m = e < best; best[m] = e[m]; along[m] = (s + f)[m]; across[m] = (-(xs - a[0]) * uz + (zs - a[1]) * ux)[m]; way[m] = math.atan2(uz, ux); s += L
def noise(u, v, seed):
    t = np.random.default_rng(seed).random((256, 256)).astype(np.float32); i, j = np.floor(u).astype(int), np.floor(v).astype(int); f, g = u - i, v - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); T = lambda a, b_: t[a & 255, b_ & 255]
    return (T(i, j) * (1 - f) + T(i + 1, j) * f) * (1 - g) + (T(i, j + 1) * (1 - f) + T(i + 1, j + 1) * f) * g
wear = 0.5 + 0.10 * (noise(along / 17, across / 0.55, 1) - 0.5) + 0.08 * (noise(along / 5, across / 1.7, 2) - 0.5) + 0.08 * (noise(xs / 9, zs / 9, 3) - 0.5)
lane = across / 3.3; wear -= 0.07 * np.exp(-((lane - np.floor(lane) - 0.5) / 0.13) ** 2) * (0.35 + noise(along / 11, np.floor(lane), 4)) # oil down the middle of each lane
for _ in range(170): # dug up and closed again: a rectangle, its edge sealed with tar
    i, j = R.integers(0, D * K), R.integers(0, W * K)
    if r8[i, j] < 0.3: continue
    s0, a0 = along[i, j], across[i, j]; l, w = (R.uniform(1, 3.5), R.uniform(0.8, 1.6)) if R.random() < 0.6 else (R.uniform(8, 26), R.uniform(0.7, 1.3)); y0, y1, x0, x1 = max(0, i - 240), i + 240, max(0, j - 240), j + 240; A, C = np.abs(along[y0:y1, x0:x1] - s0) - l / 2, np.abs(across[y0:y1, x0:x1] - a0) - w / 2; e = np.maximum(A, C); t = R.choice([-0.17, -0.12, 0.09, 0.13]); q = wear[y0:y1, x0:x1]
    q += np.clip(-e / 0.06, 0, 1) * t; q -= 0.20 * np.exp(-(e / 0.055) ** 2)
for _ in range(60): # cracks filled with tar
    i, j = R.integers(0, D * K), R.integers(0, W * K)
    if r8[i, j] < 0.6: continue
    p, t = [zs[i, j] , xs[i, j]], R.random() * 6.28; q = Image.new('L', (W * K, D * K), 0) if False else None
    for _ in range(R.integers(20, 70)):
        t += R.normal(0, 0.35); p[0] += math.sin(t) * 0.12; p[1] += math.cos(t) * 0.12; a, c = int((p[0] - Z) * K), int((p[1] - X) * K)
        if 1 < a < D * K - 2 and 1 < c < W * K - 2: wear[a, c] -= 0.16; wear[a + 1, c] -= 0.05; wear[a, c + 1] -= 0.05
for q in ((67.5, -24.2, 68.5, -9.2, -1, 0), (129.8, -10.8, 130.8, 4.2, 1, 0), (-85.9, -10.4, -84.6, 1.8, -1, 0), (103.3, -41.6, 112.5, -42.3, 0, -1), (-191.8, -8.4, -182.4, -10.2, 0, -1), (218.7, -36.6, 219.8, -20.4, -1, 0)): # where they wait for green it drips
    for _ in range(150): t, l = R.random(), R.exponential(5) + 0.5; x, z = q[0] + (q[2] - q[0]) * t + q[4] * l, q[1] + (q[3] - q[1]) * t + q[5] * l; r = R.uniform(0.05, 0.16); i, j = int((z - Z) * K), int((x - X) * K); y, h = slice(max(0, i - 5), i + 6), slice(max(0, j - 5), j + 6); wear[y, h] -= 0.10 * np.exp(-(np.hypot(xs[y, h] - x, zs[y, h] - z) / r) ** 2)
wear[r8 < -0.4] = 0.5; both = np.maximum(white, yellow); which = nd.gaussian_filter((yellow > white).astype(np.float32), 0.7)
o = np.stack([np.clip(both / 0.5 + 0.5, 0, 1), which, np.clip(wear, 0, 1)], -1); H = W * K // 2; o = np.concatenate([o[:, :H], o[:, H:]]); im = Image.fromarray((o * 255 + 0.5).astype(np.uint8)); png = sys.argv[5] if len(sys.argv) > 5 else str(OUT.with_suffix('.png')); im.save(png); print(im.size)
subprocess.run([KTX, 'create', '--format', 'R8G8B8_UNORM', '--assign-tf', 'linear', '--assign-primaries', 'bt709', '--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', '0.3', '--zstd', '20', '--threads', '4', '--generate-mipmap', png, str(OUT)], check=True); print(OUT.stat().st_size // 1024, 'KB')
