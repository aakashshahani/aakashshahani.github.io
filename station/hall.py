"""The entrance hall: a long vault, ticket gates, the map wall and two ways down to the trains."""
import sys
import time
from pathlib import Path
import math

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: F403

HERE = Path(__file__).parent
OUT = HERE / "out"
OUT.mkdir(exist_ok=True)
draft = "--draft" in sys.argv

reset()
for args in [
    ("floor", (0.42, 0.41, 0.39), 0.35), ("tile", (0.5, 0.045, 0.035), 0.3), ("steel", (0.56, 0.57, 0.58), 0.35, 1.0),
    ("ceiling", (0.74, 0.74, 0.72), 0.5), ("void", (0.02, 0.02, 0.02), 0.9), ("white", (0.78, 0.78, 0.77), 0.4),
    ("dark", (0.03, 0.03, 0.035), 0.5), ("rubber", (0.03, 0.03, 0.03), 0.7), ("tactile", (0.62, 0.42, 0.04), 0.7), ("seat", (0.7, 0.7, 0.69), 0.35), ("case", (0.62, 0.36, 0.03), 0.4), ("tia", (0.62, 0.55, 0.46), 0.9), ("cabinet", (0.62, 0.64, 0.66), 0.35), ("flap", (0.6, 0.05, 0.04), 0.4),
]:
    material(*args)
material("lamp", (0, 0, 0), emit=(1.0, 0.93, 0.83), strength=7)
material("lampCove", (0, 0, 0), emit=(1.0, 0.9, 0.76), strength=9)
material("adGlow", (0, 0, 0), emit=(1.0, 0.98, 0.95), strength=1.5)
material("mapGlow", (0, 0, 0), emit=(1.0, 0.99, 0.97), strength=1.7)

s = Scene()
P = "hall"
X, ZN, ZF = 6.5, 15.0, -9.0
s.box(P, "floor", (-X, X), (-0.1, 0), (ZF, ZN))
s.box(P, "tactile", (-0.15, 0.15), (0, 0.006), (4.4, ZN))
s.box(P, "tactile", (-2.5, 2.5), (0, 0.006), (4.1, 4.4))
# side walls
for sx in (-1, 1):
    def side(d0, d1):
        return tuple(sorted((sx * (X - d0), sx * (X - d1))))
    s.box(P, "tile", side(0, -0.2), (0.16, 2.8), (ZF, ZN))
    s.box(P, "steel", side(0.03, -0.1), (0, 0.16), (ZF, ZN), 0.004)
    s.box(P, "white", side(0.24, -0.1), (2.8, 2.86), (ZF, ZN), 0.006)
    s.box(P, "white", side(0.24, 0.215), (2.86, 2.99), (ZF, ZN), 0.004)
    s.box(P, "lampCove", side(0.14, 0.06), (2.865, 2.885), (ZF, ZN))
    for z in (-7.8, -5.4, -3.0, -0.6, 1.8, 4.2, 6.6, 9.0, 11.4, 13.8):
        s.box(P, "steel", side(0.05, -0.05), (0.16, 2.8), (z - 0.03, z + 0.03), 0.004)
    for z in (-6.6, -4.2, -1.8, 5.4, 7.8):  # advert boxes
        for zz in ((z - 0.93, z - 0.88), (z + 0.88, z + 0.93)):
            s.box(P, "steel", side(0.1, -0.05), (0.62, 2.42), zz, 0.008)
        for y in ((0.62, 0.67), (2.37, 2.42)):
            s.box(P, "steel", side(0.1, -0.05), y, (z - 0.93, z + 0.93), 0.008)
        s.box(P, "adGlow", side(0.04, -0.05), (0.67, 2.37), (z - 0.88, z + 0.88))
# vault along the hall
R = arch(-X + 0.02, 3.02, X - 0.02, 3.02, 2.75, 56)
s.band(P, "void", arch(-X - 0.1, 3.02, X + 0.1, 3.02, 2.9, 40), (ZF, ZN), 0.02, "z")
z = ZF
while z < ZN - 0.1:
    for i in range(2):
        s.band(P, "ceiling", R, (z + 0.075 + i * 1.135, z + 0.075 + i * 1.135 + 1.115), 0.03, "z")
    c = z + 2.4
    if c < ZN:
        s.band(P, "lamp", arch(-X - 0.03, 3.02, X + 0.03, 3.02, 2.8, 56), (c - 0.05, c + 0.05), 0.01, "z")
        for q in (c - 0.064, c + 0.064):
            s.band(P, "white", arch(-X + 0.05, 3.02, X - 0.05, 3.02, 2.72, 56), (q - 0.011, q + 0.011), 0.1, "z")
    z += 2.4
# end wall: mosaic with the map in the middle and an opening on each side
M0, M1, W = 0.62, 3.0, 2.12
OPEN = (3.1, 5.5)
def face(x, y):
    s.box(P, "tile", x, y, (ZF - 0.25, ZF))
face((-OPEN[0], OPEN[0]), (0.16, 6.0))
for sx in (-1, 1):
    face(tuple(sorted((sx * OPEN[0], sx * OPEN[1]))), (2.5, 6.0))
    face(tuple(sorted((sx * OPEN[1], sx * 6.7))), (0.16, 6.0))
    a, b = sorted((sx * OPEN[0], sx * OPEN[1]))
    for x in ((a - 0.04, a + 0.01), (b - 0.01, b + 0.04)):
        s.box(P, "steel", x, (0, 2.54), (ZF - 0.25, ZF + 0.035), 0.006)
    s.box(P, "steel", (a, b), (2.49, 2.54), (ZF - 0.25, ZF + 0.035), 0.006)
    # the passage behind it, ending in a turn towards the platforms
    s.box(P, "floor", (a, b), (-0.1, 0), (ZF - 5, ZF))
    s.box(P, "ceiling", (a, b), (2.5, 2.55), (ZF - 5, ZF - 0.2))
    s.box(P, "white", (a - 0.1, a), (0, 2.5), (ZF - 5, ZF - 0.25))
    s.box(P, "white", (b, b + 0.1), (0, 2.5), (ZF - 5, ZF - 0.25))
    s.box(P, "tile", (a, b), (0, 2.5), (ZF - 5.1, ZF - 5))
    s.box(P, "lamp", ((a + b) / 2 - 0.06, (a + b) / 2 + 0.06), (2.49, 2.5), (ZF - 4.7, ZF - 0.5))
s.box(P, "steel", (-OPEN[0], OPEN[0]), (0, 0.16), (ZF - 0.1, ZF + 0.03), 0.004)
for x in ((-W - 0.07, -W), (W, W + 0.07)):
    s.box(P, "steel", x, (M0 - 0.07, M1 + 0.07), (ZF - 0.02, ZF + 0.12), 0.01, 3)
for y in ((M0 - 0.07, M0), (M1, M1 + 0.07)):
    s.box(P, "steel", (-W, W), y, (ZF - 0.02, ZF + 0.12), 0.006)
s.box(P, "mapGlow", (-W, W), (M0, M1), (ZF, ZF + 0.05))
# back wall, only seen in reflections
s.box(P, "tile", (-X, X), (0, 6), (ZN, ZN + 0.1))
# columns that frame the view, clad in the same mosaic
for sx in (-1, 1):
    c = (sx * 4.55, 5.35)
    s.tube(P, "tile", (c[0], 0.2, c[1]), (c[0], 5.2, c[1]), 0.36, 48, False)
    s.tube(P, "steel", (c[0], 0, c[1]), (c[0], 0.2, c[1]), 0.375, 48)
    s.tube(P, "white", (c[0], 2.86, c[1]), (c[0], 2.94, c[1]), 0.37, 48)
# two rows of moulded steel seats on a black rail, facing you
SZ = 1.2
SEAT = [(9.09, 0.42), (9.05, 0.44), (8.8, 0.44), (8.55, 0.44), (8.49, 0.455), (8.42, 0.62), (8.36, 0.83), (8.35, 0.86), (8.33, 0.85), (8.35, 0.8), (8.47, 0.41), (8.6, 0.42), (9.07, 0.405)]
for sx in (-1, 1):
    a, b = sorted((sx * 1.2, sx * 3.15))
    n = 4
    w = (b - a) / n
    for i in range(n):
        s.prism(P, "seat", [(z + SZ, y) for z, y in SEAT], (a + i * w + 0.008, a + (i + 1) * w - 0.008), True)
    s.box(P, "dark", (a + 0.05, b - 0.05), (0.3, 0.38), (8.62 + SZ, 8.74 + SZ), 0.01)
    for x in (a + 0.35, b - 0.35):
        s.box(P, "dark", (x - 0.05, x + 0.05), (0.08, 0.32), (8.62 + SZ, 8.74 + SZ), 0.01)
        s.box(P, "dark", (x - 0.06, x + 0.06), (0, 0.09), (8.4 + SZ, 9.0 + SZ), 0.015)
# a cabin suitcase standing beside the bag
cx, cz = -2.16, 10.52
s.box(P, "case", (cx - 0.22, cx + 0.22), (0.07, 0.78), (cz - 0.12, cz + 0.12), 0.05, 5)
s.box(P, "dark", (cx - 0.222, cx + 0.222), (0.12, 0.73), (cz - 0.006, cz + 0.006), 0.004)
for y in (0.25, 0.6):
    s.box(P, "steel", (cx - 0.05, cx + 0.05), (y - 0.012, y + 0.012), (cz + 0.118, cz + 0.126), 0.004)
for x in (cx - 0.17, cx + 0.17):
    for z in (cz - 0.08, cz + 0.08):
        s.ring(P, "rubber", (x, 0.036, z), 0.022, 0.013, "x", 16)
        s.box(P, "dark", (x - 0.014, x + 0.014), (0.03, 0.08), (z - 0.012, z + 0.012))
for x in (cx - 0.1, cx + 0.1):
    s.tube(P, "steel", (x, 0.78, cz - 0.08), (x, 1.04, cz - 0.08), 0.008, 10)
s.box(P, "dark", (cx - 0.12, cx + 0.12), (1.03, 1.065), (cz - 0.097, cz - 0.063), 0.012)

# Tia, from a photo, in relief (station/tia.py). Every point of the photo is pushed along the line
# of sight from where the visitor stands, so from there she looks exactly as photographed, and her
# front paws and back feet are placed where those lines meet the seat.
import numpy as np  # noqa: E402

rel = np.load(OUT / "tia_relief.npz")
depth, alpha = rel["depth"].astype(float), rel["alpha"].astype(float)
ROWS, COLS = depth.shape
EYE = np.array([0.0, 1.6, 13.4])
PAW, FOOT = (622, 541), (300, 407)  # photo pixels that touch the seat
SEAT_Y, M = 0.441, 0.00113  # height of the seat, metres per pixel at her paws
paw = np.array([-1.32, SEAT_Y, 10.2])
look = paw - EYE
dist = np.linalg.norm(look)
right = np.cross(look, (0, 1, 0))
right /= np.linalg.norm(right)
over = np.cross(right, look / dist)


def ray(c, r):
    return look + right * (c - PAW[0]) * M - over * (r - PAW[1]) * M


foot = ray(*FOOT)
t_foot = (SEAT_Y - EYE[1]) / foot[1]
d_paw, d_foot = depth[PAW[1] - 6, PAW[0]], depth[FOOT[1] - 6, FOOT[0]]


def point(c, r):
    way = ray(c, r)
    t = 1 + (t_foot - 1) * (d_paw - depth[r, c]) / (d_paw - d_foot)
    q = EYE + way * t
    lowest = (SEAT_Y + 0.002 - EYE[1]) / way[1]  # never through the seat, or through its back
    t = min(t, lowest, (9.735 - EYE[2]) / way[2])
    return tuple(EYE + way * t)


print("back foot at", np.round(EYE + foot * t_foot, 3), "nose at", np.round(point(580, 266), 3), "tail at", np.round(point(150, 300), 3), flush=True)
STEP = 7
rs, cs = list(range(0, ROWS, STEP)), list(range(0, COLS, STEP))
near = np.zeros((len(rs), len(cs)), bool)
for i, r in enumerate(rs):
    for j, c in enumerate(cs):
        m = 40 if c < 290 and r < 360 else 9  # room for the tail to wag
        near[i, j] = alpha[max(0, r - m) : r + m, max(0, c - m) : c + m].max() > 0.03
s.sheet("tia", "tia", [[point(c, r) for c in cs] for r in rs], [[(c / COLS, 1 - r / ROWS) for c in cs] for r in rs], lambda i, j: near[i : i + 2, j : j + 2].any())
solid = np.zeros_like(near)
for i, r in enumerate(rs):
    for j, c in enumerate(cs):
        solid[i, j] = alpha[r, c] > 0.5
# the part that really is dog casts the shadow; the margin around it is left out of the light
s.sheet("tiaShade", "tia", [[point(c, r) for c in cs] for r in rs], [[(0, 0) for c in cs] for r in rs], lambda i, j: solid[i : i + 2, j : j + 2].all())
# the photo only shows her front, so her shadow gets the rest of her: belly, chest and head
for a, b, r in (((-1.86, 0.535, 9.8), (-1.45, 0.545, 9.99), 0.082), ((-1.45, 0.545, 9.99), (-1.4, 0.56, 10.05), 0.075), ((-1.42, 0.7, 10.05), (-1.38, 0.76, 10.1), 0.06)):
    s.tube("tiaShadeBody", "tia", a, b, r, 20)
# a patch of seat under her, only used to compute her shadow
s.sheet("patch", "tia", [[(x, SEAT_Y + 0.001, z) for x in (-2.35, -1.05)] for z in (9.7, 10.24)], [[(u, w) for u in (0, 1)] for w in (1, 0)])

# ticket gates: six cabinets, five lanes
for i in range(6):
    x = (i - 2.5) * 0.88
    s.box(P, "steel", (x - 0.13, x + 0.13), (0.985, 1.004), (2.15, 3.15), 0.004)
    s.prism(P, "cabinet", [(3.42, 0.03), (3.42, 0.86), (3.36, 0.94), (3.1, 1.0), (2.2, 1.0), (1.94, 0.94), (1.88, 0.86), (1.88, 0.03)], (x - 0.125, x + 0.125))
    s.box(P, "dark", (x - 0.13, x + 0.13), (0, 0.05), (1.87, 3.43), 0.004)
    s.box(P, "dark", (x - 0.128, x + 0.128), (0.5, 0.62), (1.95, 3.35), 0.002)
    s.box(P, "rubber", (x - 0.1, x + 0.1), (0.99, 1.006), (2.35, 2.95), 0.004)
    s.prism(P, "dark", [(3.3, 0.96), (3.28, 1.03), (3.02, 1.05), (3.0, 0.99)], (x - 0.09, x + 0.09))
for i in range(5):
    x = (i - 2) * 0.88
    s.box(f"flapL{i}", "flap", (x - 0.31, x - 0.012), (0.34, 0.94), (2.62, 2.65), 0.012, 3)
    s.box(f"flapR{i}", "flap", (x + 0.012, x + 0.31), (0.34, 0.94), (2.62, 2.65), 0.012, 3)
# railings from the gates to the walls
for sx in (-1, 1):
    s.tube(P, "steel", (sx * 2.33, 1.06, 2.65), (sx * 6.5, 1.06, 2.65), 0.024)
    s.tube(P, "steel", (sx * 2.33, 0.1, 2.65), (sx * 6.5, 0.1, 2.65), 0.016)
    for x in (2.4, 3.42, 4.44, 5.46, 6.44):
        s.box(P, "steel", (sx * x - 0.02, sx * x + 0.02), (0, 1.05), (2.63, 2.67), 0.004)
# the hanging sign over the gates
s.box(P, "dark", (-3.3, 3.3), (2.52, 3.06), (2.5, 2.72), 0.012)
s.box(P, "steel", (-3.32, 3.32), (3.06, 3.08), (2.49, 2.73), 0.004)
for x in (-2.8, 0, 2.8):
    s.tube(P, "steel", (x, 3.08, 2.61), (x, 5.9, 2.61), 0.014, 10)

objs = s.build()
print("meshes", len(objs), "faces", sum(len(o.data.polygons) for o in objs), flush=True)
baked = [o for o in objs if not o.name.endswith(("lamp", "lampCove", "adGlow", "mapGlow", "tia"))]
lightmap_uv(baked, 0.002)
for o in objs:
    if o not in baked:
        o.data.uv_layers.new(name="Lightmap")
export([o for o in objs if not o.name.startswith(("tiaShade", "patch"))], str(OUT / "hall.glb"))
tia = next(o for o in objs if o.name.startswith("tia__"))
next(o for o in objs if o.name.startswith("patch")).hide_render = True
shade = [o for o in objs if o.name.startswith("tiaShade")]
for o in [tia, *shade]:
    o.hide_render = True  # her shadow is computed on its own, below, in finer detail
t = time.time()
size, samples = (1024, 24) if draft else (3072, 1100 if "--gpu" in sys.argv else 90)
bake(baked, "hall", size, samples, OUT / "hall_light.npy")
print(f"baked {size}px at {samples} samples in {time.time() - t:.0f} s", flush=True)

# Tia's own light, laid out like her photo, so station/light_tia.py can shade the photo with it
for o in shade:
    o.hide_render = False
patch = next(o for o in objs if o.name.startswith("patch"))
patch.hide_render = False
patch.data.uv_layers[1].data.foreach_set("uv", [n for d in patch.data.uv_layers[0].data for n in d.uv])
bake([patch], "with", 512, 24 if draft else 200, OUT / "shadow_with.npy")
for o in shade:
    o.hide_render = True
bake([patch], "without", 512, 24 if draft else 200, OUT / "shadow_without.npy")
patch.hide_render = True
tia.hide_render = False
flat = tia.data.uv_layers[1].data
for i, d in enumerate(tia.data.uv_layers[0].data):
    flat[i].uv = d.uv
bake([tia], "tia", 512, 24 if draft else 256, OUT / "tia_light.npy")
