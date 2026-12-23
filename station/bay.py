"""One 6 m bay of the platform and of the train beside it. The page repeats it along x."""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: F403

HERE = Path(__file__).parent
OUT = HERE / "out"
OUT.mkdir(exist_ok=True)
draft = "--draft" in sys.argv
L = 3.0  # half a bay

reset()
WARM, COOL = (1.0, 0.93, 0.83), (0.93, 0.97, 1.0)
for args in [
    ("floor", (0.42, 0.41, 0.39), 0.35), ("guide", (0.09, 0.09, 0.1), 0.7), ("arrows", (0.05, 0.06, 0.1), 0.5), ("pole", (0.45, 0.02, 0.03), 0.4), ("tile", (0.62, 0.62, 0.6), 0.3),
    ("steel", (0.56, 0.57, 0.58), 0.35, 1.0), ("frame", (0.62, 0.63, 0.64), 0.4, 1.0), ("ceiling", (0.72, 0.72, 0.7), 0.5, 0.0),
    ("void", (0.02, 0.02, 0.02), 0.9), ("concrete", (0.16, 0.155, 0.15), 0.9), ("rail", (0.35, 0.33, 0.31), 0.4, 1.0),
    ("dark", (0.03, 0.03, 0.035), 0.5), ("white", (0.78, 0.78, 0.77), 0.4), ("body", (0.6, 0.61, 0.62), 0.35, 1.0),
    ("accent", (0.5, 0.5, 0.5), 0.35), ("inner", (0.74, 0.74, 0.72), 0.45), ("vinyl", (0.2, 0.21, 0.23), 0.6),
    ("seat", (0.6, 0.61, 0.62), 0.3, 1.0), ("handle", (0.75, 0.74, 0.7), 0.4), ("rubber", (0.03, 0.03, 0.03), 0.7),
    ("binBlue", (0.02, 0.12, 0.42), 0.4), ("binYellow", (0.6, 0.4, 0.02), 0.4), ("binBrown", (0.2, 0.09, 0.04), 0.4),
]:
    material(*args)
material("lamp", (0, 0, 0), emit=WARM, strength=9.5)
material("lampTrain", (0, 0, 0), emit=COOL, strength=7.5)
material("lampTunnel", (0, 0, 0), emit=(1.0, 0.75, 0.45), strength=12)
material("adGlow", (0, 0, 0), emit=(1.0, 0.98, 0.95), strength=1.6)
material("screenGlow", (0, 0, 0), emit=(0.8, 0.9, 1.0), strength=0.9)

s = Scene()
P = "plat"
# floor, edge and tactile strip
s.box(P, "floor", (-L, L), (-0.12, 0), (0.12, 5.2))
s.box(P, "steel", (-L, L), (-0.12, 0.004), (0.0, 0.12))
s.box(P, "guide", (-L, L), (0, 0.006), (1.2, 1.5))
s.box(P, "arrows", (-0.95, 0.95), (0, 0.003), (0.16, 0.62))
# back wall: skirting, tiles, top trim, bench (names and ad boxes are added in the browser)
s.box(P, "steel", (-L, L), (0, 0.14), (5.14, 5.2), 0.004)
s.box(P, "tile", (-L, L), (0.14, 2.72), (5.16, 5.4))
s.box(P, "steel", (-L, L), (2.72, 2.78), (5.1, 5.4), 0.004)
s.box(P, "steel", (-1.1, 1.1), (0.41, 0.45), (4.55, 4.95), 0.012, 3)
for x in (-0.85, 0, 0.85):
    s.box(P, "steel", (x - 0.025, x + 0.025), (0, 0.41), (4.62, 4.88), 0.006)
# columns clad in the station's mosaic, one per bay, with steel corners and base
for sx in (-L, L):
    lo, hi = (sx, sx + 0.4) if sx < 0 else (sx - 0.4, sx)
    e = hi if sx < 0 else lo
    s.box(P, "tile", (lo, hi), (0.16, 3.0), (2.95, 3.75), 0)
    s.box(P, "steel", (lo, hi + 0.012) if sx < 0 else (lo - 0.012, hi), (0, 0.16), (2.935, 3.765), 0.004)
    for z in (2.95, 3.75):
        s.box(P, "steel", (e - 0.02, e + 0.005) if sx < 0 else (e - 0.005, e + 0.02), (0.16, 3.0), (z - 0.012, z + 0.012), 0.005)
# ceiling: black baffles over the platform edge, then white slats with dark gaps between them
s.box(P, "void", (-L, L), (3.5, 3.55), (-0.2, 5.4))
x = -L + 0.075
while x < L:
    s.box(P, "dark", (x - 0.012, x + 0.012), (3.02, 3.2), (0.18, 0.92), 0)
    x += 0.15
s.box(P, "steel", (-L, L), (2.98, 3.06), (0.92, 0.95), 0.004)
z = 0.96
while z < 5.15:
    if 1.68 < z < 1.95 or 4.2 < z < 4.47:
        z += 0.01
        continue
    s.box(P, "ceiling", (-L, L), (3.0, 3.025), (z, min(z + 0.112, 5.2)), 0.006, 1)
    z += 0.135
for z in (1.86, 4.38):
    s.box(P, "lamp", (-L, L), (3.02, 3.035), (z - 0.07, z + 0.07))
    for q in (z - 0.1, z + 0.1):
        s.box(P, "white", (-L, L), (2.975, 3.06), (q - 0.012, q + 0.012), 0.003, 1)
for x in (-1.5, 1.5):
    s.tube(P, "white", (x, 2.95, 2.75), (x, 3.01, 2.75), 0.035)
    s.tube(P, "steel", (x, 2.915, 2.75), (x, 2.95, 2.75), 0.012)
s.tube(P, "white", (0, 2.97, 2.75), (0, 3.0, 2.75), 0.1, 24)
# recycling bins, in the three colours used across Hong Kong
for i, name in enumerate(("binBlue", "binYellow", "binBrown")):
    x = 1.52 + i * 0.36
    s.box("bins", name, (x - 0.165, x + 0.165), (0.05, 0.94), (4.74, 5.1), 0.02, 3)
    s.box("bins", "dark", (x - 0.16, x + 0.16), (0.0, 0.05), (4.75, 5.09))
    s.box("bins", "dark", (x - 0.1, x + 0.1), (0.72, 0.8), (4.73, 4.75), 0.01)
# platform screen doors: header, posts, fixed panels; the sliding leaves are separate
s.box(P, "frame", (-L, L), (2.2, 2.92), (-0.12, 0.15), 0.006)
s.box(P, "adGlow", (-L, L), (2.23, 2.86), (0.14, 0.16))
s.box(P, "dark", (-L, L), (2.92, 3.5), (-0.12, -0.08))
s.box(P, "steel", (-L, L), (2.16, 2.2), (-0.1, 0.17), 0.004)
for x in (-0.98, 0.98):
    s.box(P, "frame", (x - 0.03, x + 0.03), (0, 2.16), (-0.05, 0.06), 0.006)
for a, b in ((-L, -1.01), (1.01, L)):
    s.box(P, "frame", (a, b), (0.0, 0.16), (-0.03, 0.045), 0.005)
    s.box(P, "frame", (a, b), (2.1, 2.16), (-0.03, 0.045), 0.004)
    s.box(P, "frame", (a, b), (1.02, 1.055), (-0.012, 0.04), 0.004)
for x in (-L + 0.02, L - 0.02):
    s.box(P, "frame", (x - 0.02, x + 0.02), (0.16, 2.1), (-0.03, 0.045), 0.003)
for side, a, b in (("psdL", -0.95, -0.004), ("psdR", 0.004, 0.95)):
    s.box(side, "frame", (a, a + 0.05), (0.03, 2.15), (-0.075, -0.04), 0.004)
    s.box(side, "frame", (b - 0.05, b), (0.03, 2.15), (-0.075, -0.04), 0.004)
    s.box(side, "frame", (a, b), (0.03, 0.16), (-0.075, -0.04), 0.004)
    s.box(side, "frame", (a, b), (2.06, 2.15), (-0.075, -0.04), 0.004)
    s.box(side, "rubber", (b - 0.004, b + 0.003) if side == "psdL" else (a - 0.003, a + 0.004), (0.03, 2.15), (-0.07, -0.045))
# track and tunnel
s.box(P, "concrete", (-L, L), (-1.3, -1.15), (-3.9, 0.0))
s.box(P, "concrete", (-L, L), (-1.15, 3.5), (-4.1, -3.75))
s.box(P, "concrete", (-L, L), (-1.15, -0.12), (0.0, 0.2))
for z in (-0.85, -2.3):
    s.box(P, "rail", (-L, L), (-1.15, -1.0), (z - 0.035, z + 0.035), 0.008)
for i, y in enumerate((0.5, 0.62, 0.74, 1.9, 2.02)):
    s.tube(P, "rubber", (-L, y, -3.7), (L, y, -3.7), 0.028 if i < 3 else 0.02, 8, False)
s.box(P, "lampTunnel", (-0.3, 0.3), (2.45, 2.5), (-3.75, -3.7))

# ---- the train ----
T = "train"
Zo, Zi, Zf = -0.2, -0.26, -2.95  # outer skin, inner skin, far wall
D = 0.72  # half the doorway
# near side: panels around the doorway and windows
for sx in (-1, 1):
    a, b = sorted((sx * D, sx * L))
    wa, wb = sorted((sx * 1.18, sx * 2.82))
    s.box(T, "body", (a, b), (-0.05, 0.86), (Zi, Zo), 0)
    s.box(T, "body", (a, b), (1.86, 2.36), (Zi, Zo), 0)
    for q in (sorted((sx * D, sx * 1.18)), sorted((sx * 2.82, sx * L))):
        s.box(T, "body", tuple(q), (0.86, 1.86), (Zi, Zo), 0)
    s.box(T, "accent", (a, b), (0.5, 0.72), (Zo - 0.004, Zo + 0.004))
    for y in ((0.84, 0.87), (1.85, 1.88)):
        s.box(T, "rubber", (wa, wb), y, (Zi - 0.01, Zo + 0.006), 0.003)
    for x in ((wa, wa + 0.03), (wb - 0.03, wb)):
        s.box(T, "rubber", x, (0.86, 1.86), (Zi - 0.01, Zo + 0.006), 0.003)
    # inside faces of the same wall
    s.box(T, "inner", (a, b), (0.0, 0.84), (Zi - 0.04, Zi), 0)
    s.box(T, "inner", (a, b), (1.88, 2.3), (Zi - 0.04, Zi), 0)
s.box(T, "body", (-D, D), (1.98, 2.36), (Zi, Zo), 0)
s.box(T, "inner", (-D, D), (1.98, 2.3), (Zi - 0.04, Zi), 0)
s.box(T, "body", (-L, L), (-0.9, -0.05), (-2.95, Zo - 0.02), 0)
# roof
s.prism(T, "body", [(Zo, 2.36), (Zo - 0.12, 2.55), (Zo - 0.45, 2.68), (-1.6, 2.72), (-2.6, 2.68), (-2.95, 2.5), (-2.95, 2.36)], (-L, L), True)
# floor, threshold, ceiling with two light bands
s.box(T, "vinyl", (-L, L), (-0.05, 0.0), (Zf, Zi - 0.02))
s.box(T, "steel", (-D, D), (-0.02, 0.006), (Zi - 0.12, Zo + 0.05), 0.003)
s.box(T, "inner", (-L, L), (2.3, 2.36), (Zf, Zi), 0)
for z in (-0.85, -2.35):
    s.box(T, "lampTrain", (-L, L), (2.285, 2.3), (z - 0.09, z + 0.09))
    for q in (z - 0.11, z + 0.11):
        s.box(T, "steel", (-L, L), (2.27, 2.3), (q - 0.01, q + 0.01), 0.003, 1)
s.box(T, "steel", (-L, L), (2.28, 2.3), (-1.72, -1.48), 0.004)
# far wall with the big display
W, Y0, Y1 = 1.24, 0.72, 2.12
s.box(T, "inner", (-L, L), (0.0, 2.3), (Zf - 0.06, Zf), 0)
for x in ((-W - 0.05, -W), (W, W + 0.05)):
    s.box(T, "dark", x, (Y0 - 0.05, Y1 + 0.05), (Zf, Zf + 0.05), 0.012, 3)
for y in ((Y0 - 0.05, Y0), (Y1, Y1 + 0.05)):
    s.box(T, "dark", (-W, W), y, (Zf, Zf + 0.05), 0.0)
s.box(T, "screenGlow", (-W, W), (Y0, Y1), (Zf, Zf + 0.02))
# route strip above it
s.box(T, "white", (-W - 0.05, W + 0.05), (2.175, 2.295), (Zf, Zf + 0.035), 0.008)
# seams in the lining, a grab rail and a heater grille below the screen
for x in (-1.36, 1.36):
    s.box(T, "steel", (x - 0.008, x + 0.008), (0.0, 2.3), (Zf, Zf + 0.008), 0.002, 1)
s.box(T, "steel", (-1.36, 1.36), (0.0, 0.1), (Zf, Zf + 0.02), 0.004)
for i in range(3):
    s.box(T, "dark", (-1.1, 1.1), (0.17 + i * 0.045, 0.19 + i * 0.045), (Zf, Zf + 0.006))
# seats: a moulded bench, both sides
def bench(x0, x1, back, front):
    d = 1 if front > back else -1
    o = [(back, 0.4), (back + d * 0.06, 0.41), (back + d * 0.2, 0.395), (back + d * 0.42, 0.43), (back + d * 0.47, 0.415), (back + d * 0.47, 0.39), (back, 0.36)]
    s.prism(T, "seat", o, (x0, x1), True)
    s.prism(T, "seat", [(back, 0.44), (back + d * 0.035, 0.46), (back + d * 0.05, 0.8), (back, 0.82)], (x0, x1), True)
    n = max(1, round((x1 - x0) / 0.46))
    for i in range(1, n):
        x = x0 + (x1 - x0) * i / n
        s.box(T, "steel", (x - 0.006, x + 0.006), (0.41, 0.45), tuple(sorted((back + d * 0.05, back + d * 0.44))), 0.003, 1)
    s.box(T, "inner", (x0, x1), (0.0, 0.36), tuple(sorted((back, back + d * 0.12))), 0)
for sx in (-1, 1):
    a, b = sorted((sx * 1.4, sx * (L - 0.05)))
    bench(a, b, Zf, Zf + 1)
    a, b = sorted((sx * 0.92, sx * (L - 0.05)))
    bench(a, b, Zi - 0.04, Zi - 1)
    # draught screen and poles
    s.tube(T, "pole", (sx * 0.86, 0, -0.82), (sx * 0.86, 2.3, -0.82), 0.017)
    s.tube(T, "steel", (sx * 0.86, 1.62, -0.32), (sx * 0.86, 1.62, -0.82), 0.014)
    s.tube(T, "steel", (sx * 0.86, 0.5, -0.32), (sx * 0.86, 0.5, -0.82), 0.014)
    s.tube(T, "pole", (sx * 2.2, 0, -1.6), (sx * 2.2, 2.28, -1.6), 0.017)
for z in (-1.05, -2.3):
    s.tube(T, "pole", (-L, 2.05, z), (L, 2.05, z), 0.015, 12, False)
    for x in (-2.6, -1.9, 1.9, 2.6):
        s.tube(T, "steel", (x, 2.05, z), (x, 2.29, z), 0.01, 8)
    for x in (-2.75, -2.42, -2.08, -1.72, -1.4, 1.4, 1.72, 2.08, 2.42, 2.75) + ((-1.1, 1.1) if z < -2 else ()):
        s.box(T, "rubber", (x - 0.013, x + 0.013), (1.86, 2.07), (z - 0.004, z + 0.004), 0)
        s.ring(T, "handle", (x, 1.79, z), 0.062, 0.0105)
# sliding train doors
for side, a, b in (("tdL", -D, -0.004), ("tdR", 0.004, D)):
    zz = (Zi - 0.0, Zo + 0.012)
    s.box(side, "body", (a, b), (0.0, 0.78), zz, 0.004)
    s.box(side, "body", (a, b), (1.82, 1.98), zz, 0.004)
    s.box(side, "body", (a, a + 0.11), (0.78, 1.82), zz, 0)
    s.box(side, "body", (b - 0.11, b), (0.78, 1.82), zz, 0)
    s.box(side, "accent", (a, b), (0.5, 0.72), (Zo + 0.012, Zo + 0.018))
    e = b if side == "tdL" else a
    s.box(side, "rubber", (e - 0.012, e + 0.004) if side == "tdL" else (e - 0.004, e + 0.012), (0.0, 1.98), (zz[0] - 0.004, zz[1] + 0.004))

# the driver's end: a separate piece, put on the front of the train
C = "cab"
s.box(C, "body", (-1.25, 0), (-0.05, 2.36), (-2.95, Zo), 0.16, 5)
s.box(C, "body", (-1.1, 0), (2.2, 2.68), (-2.8, -0.35), 0.16, 5)
s.box(C, "dark", (-1.275, -1.0), (0.98, 2.3), (-2.78, -0.37), 0.1, 5)
s.box(C, "accent", (-1.268, -0.9), (0.42, 0.86), (-2.86, -0.29), 0.07, 4)
s.box(C, "dark", (-1.2, 0), (-0.9, -0.05), (-2.8, -0.35), 0.05)
for z in (-2.55, -0.6):
    s.tube(C, "lampTrain", (-1.285, 0.64, z), (-1.2, 0.64, z), 0.085, 24)
    s.ring(C, "steel", (-1.275, 0.64, z), 0.1, 0.014, "x", 28)
s.box(C, "screenGlow", (-1.28, -1.2), (2.06, 2.24), (-1.95, -1.2))

objs = s.build()
print("meshes", len(objs), "faces", sum(len(o.data.polygons) for o in objs), flush=True)
export_list = objs[:]
baked = [o for o in objs if not o.name.endswith(("lamp", "lampTrain", "lampTunnel", "adGlow", "screenGlow"))]
lightmap_uv(baked)
for o in objs:
    if o not in baked:
        o.data.uv_layers.new(name="Lightmap")
export(objs, str(OUT / "platform.glb"))
# doors stand open while the light is computed
for o in objs:
    g = o.name.split("__")[0]
    o.location.x = {"psdL": -0.93, "psdR": 0.93, "tdL": -0.7, "tdR": 0.7, "cab": -15}.get(g, 0)
# neighbouring bays light this one but are not baked themselves
for k in (-2, -1, 1, 2):
    for o in objs:
        if o.name.startswith("cab"):
            continue
        c = o.copy()
        c.location.x += k * 2 * L
        bpy.context.scene.collection.objects.link(c)
t = time.time()
size, samples = (1024, 24) if draft else (2048, 1400 if "--gpu" in sys.argv else 96)
bake(baked, "platform", size, samples, OUT / "platform_light.npy")
print(f"baked {size}px at {samples} samples in {time.time() - t:.0f} s", flush=True)
