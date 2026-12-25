"""What is inside the shops of the streets: for each of sixteen trades the back wall and one side wall, the counter, and
what stands in the window, modelled roughly, lit by the lamps of a shop and drawn flat on. shops_pack.py lays them on one sheet.
    <blender python> station/city/shops.py <out folder> [trade numbers] [--people]"""
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np

OUT = Path(sys.argv[1]).resolve(); OUT.mkdir(exist_ok=True, parents=True)
ONLY = [int(a) for a in sys.argv[2:] if a.isdigit()] or range(16)
PI = math.pi
R = random.Random(1)
u = R.uniform


def rgb(h, k=1.0):
    h = h.lstrip("#"); return tuple(k * (int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def tone(c, k): return tuple(min(1, q * k) for q in c)


class Bag:
    """All shapes of one picture: corners, faces, and for each corner its colour and how rough, metallic and bright it is."""
    def __init__(self): self.v, self.f, self.c, self.p, self.s, self.n = [], [], [], [], [], 0

    def put(self, v, f, col, rough=0.55, metal=0.0, emit=0.0, smooth=False):
        v = np.asarray(v, float).reshape(-1, 3); k = len(v); self.v.append(v); self.f += [tuple(i + self.n for i in q) for q in f]; self.s += [smooth and len(q) == 4 for q in f]
        self.c.append(np.tile((*col, 1.0), (k, 1))); self.p.append(np.tile((rough, metal, emit, 1.0), (k, 1))); self.n += k

    def box(self, x0, x1, y0, y1, z0, z1, col, *a, turn=0.0, lean=0.0):
        v = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float)
        if turn or lean:
            m = np.array([(x0 + x1) / 2, (y0 + y1) / 2, z0]); q = v - m; c, s = math.cos(turn), math.sin(turn); q = np.stack([q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c, q[:, 2]], 1); c, s = math.cos(lean), math.sin(lean); v = np.stack([q[:, 0] * c + q[:, 2] * s, q[:, 1], q[:, 2] * c - q[:, 0] * s], 1) + m
        self.put(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)], col, *a)

    def loft(self, rings, col, *a, cap=True):
        """rings: lists of the same number of points each, one after another"""
        n = len(rings[0]); f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(n)]
        if cap: f += [tuple(range(n)), tuple(range((len(rings) - 1) * n, len(rings) * n))]
        self.put([p for r in rings for p in r], f, col, *(*a, *(0.55, 0.0, 0.0)[len(a):]), smooth=n > 4)

    def turned(self, x, y, z, prof, col, *a, seg=14, flat=1.0):
        self.loft([[(x + r * math.cos(2 * PI * j / seg), y + flat * r * math.sin(2 * PI * j / seg), z + h) for j in range(seg)] for r, h in prof], col, *a)

    def ball(self, x, y, z, rx, ry, rz, col, *a, seg=10):
        self.loft([[(x + rx * math.sin(t) * math.cos(2 * PI * j / seg), y + ry * math.sin(t) * math.sin(2 * PI * j / seg), z - rz * math.cos(t)) for j in range(seg)] for t in np.linspace(0.12, PI - 0.12, 7)], col, *a)

    def tube(self, pts, r, col, *a, seg=6):
        pts = np.asarray(pts, float); rings = []
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-9; q = np.cross(d, (0, 0, 1) if abs(d[2]) < 0.9 else (0, 1, 0)); q /= np.linalg.norm(q); s = np.cross(d, q)
            rings.append([p + r * (q * math.cos(2 * PI * j / seg) + s * math.sin(2 * PI * j / seg)) for j in range(seg)])
        self.loft(rings, col, *a)

    def ring(self, x, y, z, rx, rz, r, col, *a, seg=16, tilt=0.0): self.tube([(x + rx * math.cos(t), y + tilt * rz * math.sin(t), z + rz * math.sin(t)) for t in np.linspace(0, 2 * PI, seg + 1)], r, col, *a, seg=5)

    def sheet(self, x, y, z0, z1, half, col, *a, folds=5, deep=0.02, nx=26, nz=22):
        """cloth: half(t) is half its width from the bottom (0) to the top (1)"""
        ph = u(0, 9); v = [(x + (2 * i / nx - 1) * half(j / nz), y + deep * (1.15 - 0.7 * j / nz) * math.sin(ph + (2 * i / nx - 1) * folds * PI * (1 + 0.1 * math.sin(ph + j * 0.3))) - 0.03 * (1 - (2 * i / nx - 1) ** 2), z0 + (z1 - z0) * j / nz) for j in range(nz + 1) for i in range(nx + 1)]
        self.put(v, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)], col, *(*a, *(0.55, 0.0, 0.0)[len(a):]), smooth=True)


B, G = Bag(), Bag()  # solid things, and glass
WHITE, OFF, BLACK, STEEL, GOLD = rgb("#f2f0ea"), rgb("#ded8cb"), rgb("#121214"), rgb("#b9bcc0"), rgb("#d9a441")
OAK, WALNUT, PINE, BRASS = rgb("#a57c4f"), rgb("#4a2f1e"), rgb("#c9a878"), rgb("#b08a45")
PACKS = [rgb(c) for c in ("#c9c4b6", "#e8e4d8", "#b23a2e", "#1f4e79", "#2f7d5b", "#d9a12f", "#e5e0d5", "#7a2d52", "#3f8fa8", "#d8632b", "#f0ede4", "#5a6b3a")]
CLOTH = [rgb(c) for c in ("#17181c", "#22283a", "#d9d3c6", "#8c8577", "#5b2a26", "#3c4a3f", "#b9a78a", "#efece4", "#40434b", "#7b5a44", "#30415e", "#a8a29a")]

# ------------------------------------------------------------------ goods, one facing at a time: (x, y of its front, z) and its size


def carton(x, y, z, w, h, d, c, c2=None):
    B.box(x, x + w, y, y + d, z, z + h, c, 0.5)
    c2 = c2 or R.choice(PACKS); k = R.randrange(4)
    if k == 0: B.box(x + w * 0.02, x + w * 0.98, y - 0.002, y, z + h * 0.55, z + h * 0.85, c2, 0.5)
    elif k == 1: B.box(x + w * 0.15, x + w * 0.85, y - 0.002, y, z + h * 0.35, z + h * 0.75, c2, 0.5)
    elif k == 2: B.box(x + w * 0.02, x + w * 0.35, y - 0.002, y, z + 0.004, z + h * 0.97, c2, 0.5)
    else: B.box(x + w * 0.02, x + w * 0.98, y - 0.002, y, z + 0.003, z + h * 0.3, c2, 0.5)
    for i in range(2): B.box(x + w * 0.2, x + w * u(0.5, 0.8), y - 0.004, y - 0.002, z + h * (0.62 - i * 0.12), z + h * (0.66 - i * 0.12), R.choice((WHITE, BLACK)), 0.5)


def bottle(x, y, z, r, h, c, cap=None, label=None, glassy=0.15):
    B.turned(x, y + r, z, [(r * 0.94, 0), (r, 0.01), (r, h * 0.62), (r * 0.82, h * 0.72), (r * 0.36, h * 0.82), (r * 0.34, h * 0.92)], c, glassy)
    B.turned(x, y + r, z + h * 0.9, [(r * 0.42, 0), (r * 0.42, h * 0.1)], cap or WHITE, 0.4)
    if label: B.turned(x, y + r, z + h * 0.18, [(r * 1.02, 0), (r * 1.02, h * 0.3)], label, 0.5)


def can(x, y, z, r, h, c, c2): B.turned(x, y + r, z, [(r * 0.9, 0), (r, 0.006), (r, h - 0.008), (r * 0.88, h)], c, 0.25, 0.3); B.turned(x, y + r, z + h * 0.3, [(r * 1.015, 0), (r * 1.015, h * 0.35)], c2, 0.35)


def jar(x, y, z, r, h, c, lid=None, fill=0.8):
    B.turned(x, y + r, z + 0.01, [(r * 0.9, 0), (r * 0.94, 0.02), (r * 0.94, h * fill)], c, 0.8); G.turned(x, y + r, z, [(r, 0), (r, h * 0.92), (r * 0.8, h)], WHITE, 0.05); B.turned(x, y + r, z + h, [(r * 0.86, 0), (r * 0.86, h * 0.09)], lid or rgb("#8a1f1a"), 0.35)


def packs(x0, x1, y, z, room, w, h, d, make=carton, gap=0.006, most=4):
    """a shelf of goods the way shops fill them: some facings of one thing, then the next"""
    x = x0
    while x < x1 - 0.03:
        ww, hh = u(*w), min(u(*h), room - 0.03); c, c2 = R.choice(PACKS), R.choice(PACKS); state = R.getstate()
        for _ in range(R.randint(1, most)):
            if x + ww > x1: break
            if make is carton: keep = R.getstate(); R.setstate(state); carton(x, y + u(0, 0.004), z, ww, hh, d, c, c2); R.setstate(keep); R.random()
            else: make(x + ww / 2, y, z, ww / 2, hh, c, c2)
            x += ww + gap
        x += u(0, 0.02)


def books(x0, x1, y, z, room):
    x = x0
    while x < x1 - 0.05:
        if u(0, 1) < 0.07 and x < x1 - 0.2: carton(x, y - 0.02, z, 0.15, 0.21, 0.02, R.choice(PACKS)); x += 0.17; continue # one shown from the front
        n, h0, c0 = R.randint(1, 7), u(0.17, 0.26), R.choice(PACKS + CLOTH)
        for _ in range(n):
            w = u(0.012, 0.038); h = min(h0 * u(0.94, 1.03), room - 0.025)
            if x + w > x1: break
            c = tone(c0, u(0.6, 1.2)) if u(0, 1) < 0.55 else tone(R.choice(PACKS + CLOTH), u(0.5, 1)); lean = 0.0 if u(0, 1) < 0.95 else 0.12; B.box(x, x + w, y + u(0, 0.02), y + 0.17, z, z + h, c, 0.6, lean=lean)
            B.box(x + w * 0.18, x + w * 0.82, y - 0.001, y + 0.03, z + h * 0.62, z + h * u(0.7, 0.86), R.choice((WHITE, GOLD, BLACK, OFF)), 0.5); x += w + 0.0015


def shoe(x, y, z, c, way=1, L=0.27, heel=0.0, sole=None):
    """side on, the toe at the end `way` points to"""
    prof = [(0.0, 0.055, 0.085), (0.10, 0.075, 0.105), (0.25, 0.07, 0.11), (0.42, 0.075, 0.095), (0.6, 0.088, 0.066), (0.8, 0.092, 0.050), (0.93, 0.075, 0.040), (1.0, 0.03, 0.022)]; rings = []
    for t, w, h in prof: lift = heel * max(0, 1 - t / 0.62) ** 1.0; rings.append([(x + way * (t - 0.5) * L, y + w / 2 * math.cos(a), z + 0.018 + lift + h * max(0.0, math.sin(a)) ** 0.7) for a in np.linspace(0, PI, 9)] + [(x + way * (t - 0.5) * L, y - w / 2, z + 0.015 + lift)])
    B.loft(rings, c, 0.35); s = sole or R.choice((WHITE, BLACK, rgb("#7a5230")))
    if heel: B.box(x - way * L * 0.47 - 0.006, x - way * L * 0.47 + 0.006, y - 0.006, y + 0.006, z, z + heel + 0.02, c, 0.35)
    else: B.loft([[(x + way * (t - 0.5) * L * 1.02, y + w * 0.54 * q, z + h) for q, h in ((1, 0), (1, 0.022), (-1, 0.022), (-1, 0))] for t, w, _ in prof], s, 0.6)
    if not heel and u(0, 1) < 0.6: B.box(x - 0.02, x + 0.05, y - 0.045, y - 0.040, z + 0.045, z + 0.055, s, 0.5)


def bagged(x, y, z, w, h, c, strap=None):
    d = w * 0.4; B.loft([[(x + sx * w / 2 * k, y + d / 2 + sy * d / 2 * k2, z + h * t) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for t, k, k2 in ((0, 0.96, 1), (0.08, 1, 1), (0.75, 0.94, 0.7), (1, 0.86, 0.3))], c, 0.35)
    B.tube([(x + w * 0.24 * math.cos(t), y + d / 2, z + h * 0.95 + h * 0.5 * math.sin(t)) for t in np.linspace(0, PI, 10)], 0.006, strap or tone(c, 0.6), 0.4); B.box(x - 0.012, x + 0.012, y - 0.004, y + 0.01, z + h * 0.6, z + h * 0.68, GOLD, 0.25, 1.0)


def specs(x, y, z, c, w=0.062):
    for e in (-1, 1): B.ring(x + e * w * 0.58, y, z, w * 0.44, w * 0.36, 0.0035, c, 0.3)
    B.tube([(x - w * 0.16, y, z + 0.006), (x, y - 0.002, z + 0.011), (x + w * 0.16, y, z + 0.006)], 0.003, c, 0.3)
    for e in (-1, 1): B.tube([(x + e * w * 1.02, y, z + 0.008), (x + e * w * 1.04, y + 0.11, z + 0.004)], 0.003, c, 0.3)


def bust(x, y, z, h, c, chain=GOLD):
    prof = [(0.30, 0.0), (0.42, 0.10), (0.46, 0.35), (0.40, 0.55), (0.17, 0.72), (0.15, 1.0)]; B.turned(x, y, z, [(r * h, t * h) for r, t in prof], c, 0.9, seg=18, flat=0.45)
    for k, big in ((0.30, 0.016), (0.42, 0.011)):
        for t in np.linspace(PI * 1.08, PI * 1.92, 15): B.ball(x + k * h * 0.86 * math.cos(t), y - 0.45 * 0.42 * h, z + h * 0.72 + k * h * 1.25 * math.sin(t), big * h * 2, 0.006, big * h * 2, chain, 0.18, 1.0, seg=6)
    B.ball(x, y - 0.2 * h, z + h * 0.72 - 0.42 * h * 1.35, 0.045 * h, 0.01, 0.055 * h, chain, 0.12, 1.0, seg=8)


def watch(x, y, z, c, strap, r=0.02):
    B.turned(x, y + 0.03, z, [(0.034, 0), (0.036, 0.06)], rgb("#d8d2c4"), 0.9); B.box(x - r * 0.62, x + r * 0.62, y - 0.012, y - 0.004, z - 0.012, z + 0.085, strap, 0.5)
    v = [[(x + q * r * math.cos(a), y - 0.012 - d, z + 0.036 + q * r * math.sin(a)) for a in np.linspace(0, 2 * PI, 15)[:-1]] for q, d in ((1, 0), (1, 0.008), (0.8, 0.010))]; B.loft(v, c, 0.2, 1.0); B.loft([[(p[0], p[1] - 0.001, p[2]) for p in v[2]], [((p[0] + x) / 2, p[1] - 0.001, (p[2] + z + 0.036) / 2) for p in v[2]]], R.choice((WHITE, BLACK, rgb("#1c3557"))), 0.3)


def loaf(x, y, z, k, c): B.ball(x, y, z + 0.035 * k, 0.062 * k, 0.05 * k, 0.040 * k, c, 0.55)


def flower(x, y, z, c, r=0.03):
    for i in range(6): a = i * PI / 3 + u(0, 1); B.ball(x + r * 0.62 * math.cos(a), y - 0.004, z + r * 0.62 * math.sin(a), r * 0.56, r * 0.4, r * 0.5, tone(c, u(0.75, 1.15)), 0.8, seg=6)
    B.ball(x, y - r * 0.35, z, r * 0.42, r * 0.3, r * 0.42, tone(c, 0.72), 0.8, seg=6)


def bunch(x, y, z, h, c, n=16, wide=0.13, pot=None):
    pot = pot or R.choice((rgb("#3a3f42"), rgb("#8d9698"), rgb("#2c4a3c"))); B.turned(x, y, z, [(0.075, 0), (0.105, 0.26)], pot, 0.4, 0.4)
    for _ in range(n):
        a, k = u(0, 2 * PI), math.sqrt(u(0, 1)) * wide; X, Y, Z = x + k * math.cos(a), y + k * 0.7 * math.sin(a), z + h - 0.5 * k + u(-0.05, 0.05); B.tube([(x + 0.3 * (X - x), y + 0.3 * (Y - y), z + 0.22), (X, Y, Z)], 0.0035, rgb("#3f5d2c"), 0.7, seg=4); flower(X, Y - 0.01, Z, c, u(0.026, 0.042))
    for _ in range(n // 2 + 3): a = u(0, 2 * PI); k = u(0.4, 1.1) * wide; B.ball(x + k * math.cos(a), y + k * 0.6 * math.sin(a), z + h * u(0.55, 0.85), 0.045, 0.012, u(0.05, 0.09), rgb(R.choice(("#3c5a2a", "#55752f", "#2c4726"))), 0.6, seg=6)


def hung(x, y, top, long_, c, w=0.045):
    """a garment on a rail, seen from the side: shoulders, then the cloth falling"""
    k = u(0, 9); rings = []
    for t in np.linspace(0, 1, 9): ww = w * (0.35 + 0.65 * min(1, t * 7)) * (1 + 0.18 * math.sin(k + t * 9)); off = 0.006 * math.sin(k * 2 + t * 6); d = 0.05 + 0.16 * min(1, t * 6); rings.append([(x + off + ww / 2 * math.cos(a), y + d * math.sin(a), top - long_ * t) for a in np.linspace(0, 2 * PI, 11)[:-1]])
    B.loft(rings, c, 0.85); B.tube([(x, y, top), (x, y, top + 0.05)], 0.003, STEEL, 0.3, 1.0, seg=4)


def worn(x, y, top, kind, c):
    """a garment shown from the front"""
    if kind == "dress": B.sheet(x, y, top - 1.12, top, lambda t: 0.30 - 0.18 * min(1, t / 0.62) if t < 0.62 else 0.12 + 0.08 * min(1, (t - 0.62) / 0.28) - 0.07 * max(0, t - 0.9) / 0.1, c, 0.8, folds=4)
    else:
        long_ = 0.98 if kind == "coat" else 0.66; B.sheet(x, y, top - long_, top, lambda t: 0.235 - 0.02 * t - 0.13 * max(0, t - 0.86) / 0.14, c, 0.85, folds=2, deep=0.010)
        for e in (-1, 1): B.tube([(x + e * 0.19, y, top - 0.06), (x + e * 0.27, y - 0.01, top - 0.28), (x + e * 0.285, y - 0.02, top - (0.62 if kind != "shirt" else 0.30))], 0.052, tone(c, 0.92), 0.85, seg=9)
        if kind == "coat": B.box(x - 0.004, x + 0.004, y - 0.047, y - 0.03, top - long_, top - 0.1, tone(c, 0.4), 0.9); [B.box(x + e * 0.04 - 0.03, x + e * 0.04 + 0.03, y - 0.05, y - 0.03, top - 0.34, top - 0.04, tone(c, 1.3), 0.85, lean=e * 0.16) for e in (-1, 1)]


def form(x, y, z, c, skirt=None, h=1.0):
    """a dressmaker's figure on a foot, dressed"""
    B.turned(x, y, z, [(0.15, 0), (0.15, 0.015), (0.02, 0.03), (0.016, 0.82)], STEEL, 0.25, 1.0); q = z + 0.72
    torso = [(0.150, 0.0), (0.165, 0.08), (0.125, 0.26), (0.150, 0.42), (0.165, 0.52), (0.155, 0.62), (0.07, 0.70), (0.045, 0.74), (0.043, 0.82)]
    B.turned(x, y, q, [(r * h, t * h) for r, t in torso], OFF, 0.8, seg=20, flat=0.62)
    B.turned(x, y, q, [(r * h * 1.06, t * h) for r, t in torso[:-3]] + [(0.09, 0.69 * h)], c, 0.85, seg=20, flat=0.66)
    if skirt:
        rings = [[(x + r * (1 + 0.07 * math.sin(9 * a + t * 3)) * math.cos(a), y + 0.7 * r * (1 + 0.07 * math.sin(9 * a + t * 3)) * math.sin(a), q + zz) for a in np.linspace(0, 2 * PI, 49)[:-1]] for t, (r, zz) in enumerate(((0.32, -0.50), (0.27, -0.25), (0.20, 0.05), (0.135, 0.27)))]; B.loft(rings, skirt, 0.85)
    else:
        for e in (-1, 1): B.turned(x + e * 0.19 * h, y, q + 0.02, [(0.045, 0), (0.055, 0.3), (0.060, 0.55), (0.03, 0.62)], tone(c, 0.9), 0.85)


def plant(x, y, z, h):
    B.turned(x, y, z, [(0.13, 0), (0.17, 0.32)], rgb("#e4e0d6"), 0.5)
    for _ in range(26): a = u(0, 2 * PI); t = u(0.35, 1); B.tube([(x, y, z + 0.3), (x + 0.12 * math.cos(a), y + 0.1 * math.sin(a), z + 0.3 + (h - 0.3) * t * 0.7), (x + 0.32 * math.cos(a) * t, y + 0.2 * math.sin(a), z + 0.3 + (h - 0.3) * t)], 0.013, rgb(R.choice(("#2f5a2c", "#3f6d33", "#254a26"))), 0.5, seg=4)

# ------------------------------------------------------------------ fittings


def shelves(x0, x1, zs, top, depth, fill, c=WHITE, back=None, led=0.0, tags=None, sides=True):
    """a case along the wall: zs are the boards; fill(x0, x1, y, z, room) sets the goods on each"""
    B.box(x0, x1, -0.02, 0, zs[0] - 0.02, top, back or tone(c, 0.85), 0.7)
    if sides:
        for x in (x0, x1 - 0.025): B.box(x, x + 0.025, -depth, 0, 0, top, c, 0.5)
    for z, up in zip(zs, [*zs[1:], top]):
        B.box(x0, x1, -depth, 0, z - 0.022, z, c, 0.5)
        if led: B.box(x0 + 0.04, x1 - 0.04, -depth + 0.02, -depth + 0.035, up - 0.034, up - 0.024, rgb("#fff0d8"), 0.5, 0, led)
        fill(x0 + 0.035, x1 - 0.035, -depth + 0.03, z, up - z - 0.03)
        if tags:
            x = x0 + 0.08
            while x < x1 - 0.1: B.box(x, x + 0.05, -depth - 0.004, -depth, z - 0.026, z + 0.004, R.choice(tags), 0.6); x += u(0.11, 0.3)
    B.box(x0, x1, -depth, 0, top - 0.02, top + 0.02, c, 0.5)
    if zs[0] > 0.05 and sides: B.box(x0, x1, -depth + 0.03, 0, 0, zs[0] - 0.02, tone(c, 0.6), 0.6)


def panel(x0, x1, z0, z1, c, k=4.0, rim=BLACK, y=-0.05): B.box(x0 - 0.02, x1 + 0.02, y, 0, z0 - 0.02, z1 + 0.02, rim, 0.4); B.box(x0, x1, y - 0.004, y, z0, z1, c, 0.5, 0, k)


def dish(x, z, r, y=-0.058, k=1.1):
    """a photograph of a meal on a lit board"""
    def d(q, c, e=0.0, s=1.0, up=0.004): B.put([(x + e + q * math.cos(a), y - up, z + q * s * math.sin(a)) for a in np.linspace(0, 2 * PI, 25)[:-1]], [tuple(range(24))], c, 0.6, 0, k)
    d(r, rgb("#efe9dc")); d(r * 0.8, rgb("#cfc6b4"), up=0.006); d(r * 0.74, rgb(R.choice(("#7a3a14", "#c8842a", "#a5441c", "#d8b25a", "#5e6e28"))), up=0.008); [d(r * u(0.08, 0.16), rgb(R.choice(("#d9a03a", "#8a3a16", "#e8d9a8", "#5c7a2c"))), r * u(-0.4, 0.4), u(0.6, 1), 0.009 + 0.0005 * i) for i in range(6)]; d(r * 0.3, rgb(R.choice(("#e9c25a", "#4f7a2a", "#b8301c", "#f0e6cc"))), r * 0.2, 0.8, 0.014)


def menu(x0, x1, z0, z1, ground, ink):
    panel(x0, x1, z0, z1, ground, 2.2); w = x1 - x0; h = z1 - z0; dish(x0 + h * 0.36, z0 + h * 0.62, h * 0.27, k=2.0)
    for i in range(5): z = z0 + h * (0.86 - i * 0.165); B.box(x0 + h * 0.78, x0 + h * 0.78 + (w - h * 0.95) * u(0.5, 0.8), -0.058, -0.05, z - h * 0.035, z + h * 0.035, ink, 0.5, 0, 0.6); B.box(x1 - w * 0.12, x1 - w * 0.03, -0.058, -0.05, z - h * 0.035, z + h * 0.035, ink, 0.5, 0, 0.6)
    B.box(x0 + h * 0.1, x0 + h * 0.62, -0.058, -0.05, z0 + h * 0.12, z0 + h * 0.2, ink, 0.5, 0, 0.6)


def wall(x0, x1, c, low=None, at=1.1, tiles=None):
    B.box(x0, x1, 0, 0.1, 0, 3.2, c, 0.7)
    if low: B.box(x0, x1, -0.012, 0, 0, at, low, 0.5); B.box(x0, x1, -0.03, 0, at, at + 0.03, tone(low, 0.8), 0.5)
    if tiles:
        w, h, z0, z1 = tiles
        for j in range(int((z1 - z0) / h)):
            for i in range(int((x1 - x0) / w) + 1): x = x0 + (i - 0.5 * (j % 2)) * w; a, b = max(x, x0) + 0.002, min(x + w, x1) - 0.002; b > a and B.box(a, b, -0.008, 0, z0 + j * h + 0.002, z0 + (j + 1) * h - 0.002, tone(c, u(0.9, 1.06)), 0.16)


def counter(x0, x1, h, d, c, top, y=-0.3, foot=True):
    B.box(x0, x1, y - d, y, 0.08 if foot else 0, h - 0.04, c, 0.5); B.box(x0 - 0.03, x1 + 0.03, y - d - 0.03, y + 0.02, h - 0.04, h, top, 0.25)
    if foot: B.box(x0 + 0.03, x1 - 0.03, y - d + 0.05, y, 0, 0.08, BLACK, 0.6)


def case(x0, x1, z0, z1, d, inside, rim=BRASS, y=-0.3, low=WALNUT, lamp=9.0, rows=1):
    """a glass case on a plinth with a lamp along its top edge; inside(x0, x1, y, z) for each row"""
    B.box(x0, x1, y - d, y, 0, z0, low, 0.4); B.box(x0 + 0.03, x1 - 0.03, y - d - 0.002, y - d, 0.12, z0 - 0.08, tone(low, 1.35), 0.4); B.box(x0, x1, y - 0.02, y, z0, z1, rgb("#e6dfd0"), 0.7)
    for r in range(rows): z = z0 + 0.012 + r * (z1 - z0) / rows; B.box(x0, x1, y - d * (1 if r == 0 else 0.7), y, z - 0.012, z, rgb("#efe8da"), 0.6); inside(x0 + 0.04, x1 - 0.04, y - d * (0.72 if r == 0 else 0.5), z)
    B.box(x0 + 0.01, x1 - 0.01, y - d + 0.012, y - d + 0.026, z1 - 0.022, z1 - 0.010, rgb("#fff2dc"), 0.5, 0, lamp)
    for x in (x0, x1 - 0.012): B.box(x, x + 0.012, y - d, y - d + 0.012, z0, z1, rim, 0.2, 1.0)
    B.box(x0, x1, y - d, y, z1 - 0.008, z1 + 0.012, rim, 0.2, 1.0); G.box(x0, x1, y - d - 0.004, y - d, z0, z1, WHITE, 0.03)


def till(x, y, z): B.box(x - 0.15, x + 0.15, y, y + 0.03, z + 0.12, z + 0.34, BLACK, 0.3, turn=0.2); B.box(x - 0.02, x + 0.02, y + 0.03, y + 0.06, z, z + 0.2, BLACK, 0.4); B.box(x - 0.09, x + 0.09, y - 0.02, y + 0.12, z, z + 0.015, BLACK, 0.4)


def chair(x, y, c, seat=0.45, back=0.85):
    for e in (-0.18, 0.18):
        for f in (-0.18, 0.18): B.box(x + e - 0.012, x + e + 0.012, y + f - 0.012, y + f + 0.012, 0, seat if f < 0 else back, c, 0.4)
    B.box(x - 0.2, x + 0.2, y - 0.2, y + 0.2, seat, seat + 0.04, c, 0.4); B.box(x - 0.2, x + 0.2, y + 0.17, y + 0.2, back - 0.26, back, c, 0.4)


def frame_(x0, x1, z0, z1, c, inner, y=-0.03, rough=0.5, metal=0.0): B.box(x0, x1, y, 0, z0, z1, c, 0.4); B.box(x0 + 0.035, x1 - 0.035, y - 0.003, y, z0 + 0.035, z1 - 0.035, inner, rough, metal)


def mirror(x0, x1, z0, z1): frame_(x0, x1, z0, z1, BLACK, rgb("#c9d2d4"), rough=0.12, metal=1.0)

# ------------------------------------------------------------------ the trades: room(back from 0 to 3.6, side from 3.6 to 7.1), mid, window


def medicine(a, b, y, z, room): packs(a, b, y, z, room, (0.05, 0.12), (0.08, 0.2), 0.2)
def snacks(a, b, y, z, room): packs(a, b, y, z, room, (0.10, 0.2), (0.14, 0.28), 0.12)
def drinks(a, b, y, z, room): packs(a, b, y, z, room, (0.066, 0.075), (0.2, 0.26), 0, lambda x, y, z, r, h, c, c2: bottle(x, y, z, r, h, tone(c, 0.9), c2, WHITE), most=5)
def cans(a, b, y, z, room): packs(a, b, y, z, room, (0.066, 0.07), (0.12, 0.17), 0, can, most=5)
def creams(a, b, y, z, room):
    pale = [rgb(c) for c in ("#f3e9e4", "#e7c9c8", "#c98f8a", "#f7f4ee", "#2a2a2e", "#cfb27a", "#b9d0cc", "#8d3d52")]; x = a
    while x < b - 0.06:
        c, k, r, h = R.choice(pale), R.randrange(3), u(0.018, 0.034), min(u(0.08, 0.2), room - 0.03); lid = R.choice((GOLD, BLACK, WHITE, STEEL))
        for _ in range(R.randint(2, 5)):
            if x + 2 * r > b: break
            if k == 0: bottle(x + r, y, z, r, h, c, lid, None, 0.25)
            elif k == 1: B.turned(x + r, y + r, z, [(r, 0), (r, 0.035)], c, 0.25); B.turned(x + r, y + r, z + 0.035, [(r * 1.03, 0), (r * 1.03, 0.022)], lid, 0.2, 0.6)
            else: B.box(x, x + 2 * r, y, y + 2 * r, z, z + h, c, 0.35); B.box(x + r * 0.4, x + r * 1.6, y - 0.002, y, z + h * 0.45, z + h * 0.6, lid, 0.3, 0.6)
            x += 2 * r + 0.012
        x += u(0.01, 0.05)


def footwear(heels):
    def fill(a, b, y, z, room):
        x = a + 0.17
        while x < b - 0.14: c = R.choice([*CLOTH, rgb("#7a4a28"), rgb("#b88a5a"), rgb("#e8e4dc"), rgb("#8c1f22")]); way = 1; shoe(x, y + 0.07, z, c, way, 0.27 if not heels else 0.24, 0.07 if heels and u(0, 1) < 0.6 else 0.0); u(0, 1) < 0.5 and shoe(x + 0.05, y + 0.17, z, c, way, 0.27, 0.0); x += u(0.34, 0.42)
    return fill


def rail(x0, x1, y, top, long_, step=0.042, some=None):
    B.tube([(x0, y, top + 0.05), (x1, y, top + 0.05)], 0.013, STEEL, 0.25, 1.0); x = x0 + 0.05
    while x < x1 - 0.04:
        c, L = R.choice(some or CLOTH), long_ * u(0.8, 1.0)
        for _ in range(R.randint(2, 6)):
            if x > x1 - 0.04: break
            hung(x, y, top, L * u(0.97, 1.03), tone(c, u(0.8, 1.15)), u(0.045, 0.07)); x += u(0.75, 1.15) * step
        x += u(0, 0.06)


def folded(a, b, y, z, room):
    x = a + 0.02
    while x < b - 0.3:
        c = R.choice(CLOTH); h = z
        for _ in range(R.randint(3, 7)):
            t = u(0.026, 0.036)
            if h + t > z + room: break
            B.box(x + u(-0.004, 0.004), x + 0.29, y + u(0, 0.006), y + 0.3, h, h + t - 0.004, tone(c, u(0.85, 1.1)), 0.9); h += t
        x += 0.33


def breads(a, b, y, z, room):
    x = a + 0.05
    while x < b - 0.2:
        c, k = rgb(R.choice(("#b9702c", "#d09a4e", "#8a4a1c", "#e0b878", "#c9843a"))), u(0.8, 1.2); w = R.choice((0.3, 0.4)); B.box(x, min(x + w, b), y, y + 0.32, z, z + 0.012, rgb("#8f959a"), 0.3, 0.8)
        for i in range(int(w / (0.135 * k))):
            for j in range(2): loaf(x + 0.07 * k + i * 0.135 * k, y + 0.06 + j * 0.13, z + 0.012, k, tone(c, u(0.8, 1.15)))
        B.box(x + 0.05, x + 0.14, y - 0.012, y - 0.008, z - 0.01, z + 0.045, WHITE, 0.6); x += w + 0.02


def jars(a, b, y, z, room):
    x = a + 0.08
    while x < b - 0.08: r, c = u(0.065, 0.085), rgb(R.choice(("#a5672c", "#d9b27a", "#6b3a1c", "#c8a060", "#8c5a30", "#e2cfa4", "#4a2c18"))); jar(x, y, z, r, min(u(0.2, 0.3), room - 0.05), c); B.box(x - 0.04, x + 0.04, y - 0.006, y - 0.002, z + 0.06, z + 0.13, R.choice((rgb("#c81e1e"), WHITE, rgb("#f0c22c"))), 0.6); x += 2 * r + u(0.01, 0.03)


def frames(a, b, y, z, room):
    x = a + 0.1
    while x < b - 0.06: specs(x, y + 0.05, z + 0.055, R.choice((BLACK, rgb("#5a3418"), GOLD, STEEL, rgb("#7a1f24"), rgb("#27405e")))); B.box(x - 0.03, x + 0.03, y + 0.03, y + 0.09, z, z + 0.02, rgb("#d9d6cf"), 0.4); x += u(0.17, 0.2)


def jewels(a, b, y, z):
    x = a + 0.12
    while x < b - 0.08:
        if u(0, 1) < 0.6: bust(x, y + 0.08, z, 0.2, R.choice((rgb("#1c1a22"), rgb("#e9e0d0"), rgb("#6b1420")))); x += u(0.2, 0.26)
        else:
            B.box(x - 0.08, x + 0.1, y, y + 0.14, z, z + 0.03, rgb("#241a20"), 0.9)
            for i in range(5): [B.ring(x - 0.06 + i * 0.035, y - 0.004 + 0.03 * j, z + 0.034 + 0.012 * j, 0.010, 0.010, 0.0028, GOLD, 0.15, 1.0, seg=8) for j in range(3)]
            x += u(0.22, 0.28)


def watches(a, b, y, z):
    x = a + 0.05
    while x < b - 0.04: watch(x, y + 0.04, z + 0.01, R.choice((GOLD, STEEL, STEEL, rgb("#c98a68"))), R.choice((BLACK, rgb("#5a3018"), rgb("#8e9297"), rgb("#1f2c44")))); x += u(0.10, 0.125)


def niches(x0, x1, zs, w, h, c, inside, glow=5.0):
    n = int((x1 - x0) / w)
    for z in zs:
        for i in range(n): a = x0 + (x1 - x0) * i / n + 0.03; b = x0 + (x1 - x0) * (i + 1) / n - 0.03; B.box(a - 0.03, b + 0.03, -0.3, -0.02, z - 0.03, z, c, 0.4); B.box(a - 0.03, b + 0.03, -0.3, -0.02, z + h, z + h + 0.03, c, 0.4); [B.box(q, q + 0.03, -0.3, -0.02, z, z + h, c, 0.4) for q in (a - 0.03, b)]; B.box(a, b, -0.03, -0.02, z, z + h, rgb("#e8dfcd"), 0.8); B.box(a, b, -0.06, -0.045, z + h - 0.012, z + h - 0.002, rgb("#fff0d8"), 0.5, 0, glow * 3); inside(a, b, -0.24, z)


def seats(x0, x1, c, n):
    """benches back to back along the wall with a table between them"""
    w = (x1 - x0) / n
    for i in range(n): x = x0 + i * w; B.box(x, x + 0.10, -0.62, -0.02, 0, 1.12, c, 0.45); B.box(x + 0.10, x + 0.42, -0.6, -0.02, 0.40, 0.48, tone(c, 0.85), 0.5); B.box(x + w - 0.36, x + w, -0.6, -0.02, 0.40, 0.48, tone(c, 0.85), 0.5); m = x + (0.42 + w - 0.36) / 2; B.box(m - 0.27, m + 0.27, -0.6, -0.02, 0.73, 0.76, rgb("#d9d2c0"), 0.25); B.box(m - 0.03, m + 0.03, -0.34, -0.28, 0, 0.73, STEEL, 0.3, 1.0); B.turned(m - 0.1, -0.3, 0.76, [(0.03, 0), (0.035, 0.09)], WHITE, 0.3); B.turned(m + 0.12, -0.2, 0.76, [(0.025, 0), (0.02, 0.14)], rgb("#8c1d14"), 0.3); B.box(m - 0.02, m + 0.1, -0.12, -0.08, 0.76, 0.95, rgb("#c9b48a"), 0.5)


def board(x0, x1, z0, z1, rows):
    """the rates: small square lamps"""
    panel(x0, x1, z0, z1, rgb("#07090c"), 0.0); h = (z1 - z0) / rows; SEG = {0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcfgd"}
    for r in range(rows):
        z = z1 - (r + 0.5) * h; B.box(x0 + 0.03, x0 + 0.03 + h * 0.95, -0.058, -0.05, z - h * 0.3, z + h * 0.3, R.choice(PACKS), 0.5, 0, 0.8); B.box(x0 + 0.03 + h * 0.3, x0 + 0.03 + h * 0.6, -0.06, -0.05, z - h * 0.3, z + h * 0.3, R.choice(PACKS), 0.5, 0, 0.8)
        for col, c in ((0.38, rgb("#ff4422")), (0.70, rgb("#ffb020"))):
            for i in range(5):
                p_ = min(h * 0.46, (x1 - x0) * 0.054); x = x0 + (x1 - x0) * col + i * p_; w, t = p_ * 0.65, h * 0.32
                if i == 2: B.box(x + w * 0.3, x + w * 0.6, -0.058, -0.05, z - t, z - t + h * 0.08, c, 0.5, 0, 5); continue
                for s in SEG[R.randrange(10)]: a = {"a": (0, 1, 1, 1), "g": (0, 0, 1, 0), "d": (0, -1, 1, -1), "f": (0, 0, 0, 1), "b": (1, 0, 1, 1), "e": (0, -1, 0, 0), "c": (1, -1, 1, 0)}[s]; k = h * 0.035; B.box(x + a[0] * w - k, x + a[2] * w + k, -0.058, -0.05, z + a[1] * t - k, z + a[3] * t + k, c, 0.5, 0, 5)


def salon(x, c):
    """a place to have your hair done: mirror with lamps, ledge, chair"""
    mirror(x - 0.38, x + 0.38, 0.95, 2.05); [B.box(x + e * 0.42 - 0.018, x + e * 0.42 + 0.018, -0.05, -0.01, 1.0, 2.0, rgb("#fff1dd"), 0.5, 0, 7) for e in (-1, 1)]; B.box(x - 0.45, x + 0.45, -0.26, 0, 0.84, 0.88, c, 0.4); creams(x - 0.42, x - 0.1, -0.2, 0.88, 0.25); B.box(x - 0.24, x + 0.24, -0.95, -0.5, 0.46, 0.58, BLACK, 0.35); B.box(x - 0.23, x + 0.23, -0.98, -0.9, 0.55, 1.05, BLACK, 0.35)
    [B.box(x + e * 0.28 - 0.03, x + e * 0.28 + 0.03, -0.95, -0.55, 0.66, 0.71, BLACK, 0.35) for e in (-1, 1)]; B.turned(x, -0.72, 0, [(0.25, 0), (0.25, 0.03), (0.04, 0.05), (0.04, 0.46)], STEEL, 0.2, 1.0)


def hero(x, z, h, k, y=-0.075, words_=True):
    """a photograph of one bottle, as large as a person"""
    c = [rgb(q) for q in ("#8d2238", "#c98f3a", "#3c6f78", "#b0485e", "#40334f", "#c77a4a")][k % 6]
    B.turned(x, y, z, [(h * 0.17, 0), (h * 0.18, h * 0.03), (h * 0.18, h * 0.58), (h * 0.07, h * 0.66)], c, 0.12, 0.0, 0.35, flat=0.1); B.turned(x, y, z + h * 0.66, [(h * 0.075, 0), (h * 0.075, h * 0.28)], GOLD, 0.2, 0.6, 0.3, flat=0.1); B.box(x - h * 0.10, x + h * 0.10, y - 0.03, y - 0.02, z + h * 0.22, z + h * 0.40, WHITE, 0.5, 0, 0.7)
    if words_: B.box(x + h * 0.45, x + h * 1.3, y + 0.018, y + 0.022, z + h * 0.50, z + h * 0.56, BLACK, 0.5); B.box(x + h * 0.45, x + h * 1.0, y + 0.018, y + 0.022, z + h * 0.36, z + h * 0.39, BLACK, 0.5)


def deco(x0, x1, z0, z1, c): frame_(x0, x1, z0, z1, BLACK, c); [B.box(x0 + 0.05 + (x1 - x0 - 0.1) * a, x0 + 0.05 + (x1 - x0 - 0.1) * b, -0.036, -0.03, z0 + 0.05 + (z1 - z0 - 0.1) * p, z0 + 0.05 + (z1 - z0 - 0.1) * q, tone(R.choice(PACKS), 0.8), 0.6) for a, b, p, q in ((0.05, 0.55, 0.1, 0.5), (0.4, 0.95, 0.35, 0.9), (0.15, 0.4, 0.6, 0.85))]


S0, S1, S2 = 0.0, 3.6, 7.1
FIVE = [0.12, 0.52, 0.92, 1.30, 1.68]


def room(k):
    zs = [0.12, 0.48, 0.82, 1.14, 1.46, 1.78, 2.08]
    if k == 0:
        wall(S0, S2, OFF); shelves(0.05, 3.55, [1.0, 1.32, 1.62, 1.92, 2.2], 2.5, 0.32, medicine, WHITE, led=6, tags=[WHITE]); panel(0.05, 3.55, 2.58, 2.92, rgb("#e9f4ec"), 1.6, rgb("#0a6a38"))
        for i in range(12): [B.box(0.06 + i * 0.29, 0.06 + i * 0.29 + 0.28, -0.42, -0.02, 0.08 + j * 0.22, 0.08 + j * 0.22 + 0.21, WALNUT, 0.4) or B.ring(0.2 + i * 0.29, -0.43, 0.18 + j * 0.22, 0.02, 0.012, 0.003, BRASS, 0.3, 1.0, seg=8) for j in range(4)]
        for a in (3.65, 4.8, 5.95): shelves(a, a + 1.12, zs[:6], 2.12, 0.36, medicine, WHITE, led=4, tags=[WHITE, rgb("#ffd92e")])
        B.box(1.2, 1.7, -0.07, -0.056, 2.62, 2.88, rgb("#0a7a3c"), 0.5, 0, 1.5)
    elif k == 1:
        wall(S0, S2, WHITE); B.box(S0, S2, -0.1, 0, 2.35, 2.6, rgb("#0c5b46"), 0.4); B.box(S0, S2, -0.105, -0.1, 2.44, 2.5, rgb("#f0a020"), 0.4)
        for i in range(4):
            a = 0.05 + i * 0.88; shelves(a, a + 0.86, [0.3, 0.68, 1.05, 1.42, 1.78], 2.2, 0.5, R.choice((drinks, drinks, cans)), rgb("#cfd6d8"), rgb("#e8f0f2"), led=11); G.box(a + 0.02, a + 0.84, -0.56, -0.555, 0.25, 2.2, WHITE, 0.03); B.box(a - 0.005, a + 0.025, -0.58, -0.5, 0.1, 2.25, STEEL, 0.3, 0.9); B.box(a + 0.76, a + 0.785, -0.61, -0.585, 0.9, 1.5, STEEL, 0.25, 1.0)
        for a in (3.65, 4.8, 5.95): shelves(a, a + 1.12, [0.15, 0.55, 0.92, 1.28, 1.64], 2.0, 0.42, snacks, rgb("#dfe2e2"), tags=[rgb("#ffd92e"), WHITE, rgb("#e03020")])
    elif k == 2:
        wall(S0, S2, rgb("#e9e6df")); niches(0.2, 3.4, [0.95, 1.22, 1.49, 1.76, 2.03], 1.06, 0.22, WHITE, lambda a, b, y, z: frames(a, b, y, z, 0.2), 4)
        B.box(0.2, 3.4, -0.32, 0, 0.0, 0.88, OAK, 0.4); deco(0.4, 1.2, 2.36, 2.86, rgb("#c9d4dc")); niches(3.8, 5.5, [0.95, 1.22, 1.49, 1.76, 2.03], 0.85, 0.22, WHITE, lambda a, b, y, z: frames(a, b, y, z, 0.2), 4); B.box(3.8, 5.5, -0.32, 0, 0, 0.88, OAK, 0.4); mirror(5.7, 6.2, 0.6, 2.1); deco(6.4, 6.95, 1.2, 2.0, rgb("#a9b8c4"))
    elif k in (3, 9):
        dark = rgb("#3a1016") if k == 3 else rgb("#14202e"); inn = (lambda a, b, y, z: jewels(a, b, y, z)) if k == 3 else (lambda a, b, y, z: watches(a, b, y, z)); wall(S0, S2, rgb("#8f7a5a") if k == 3 else rgb("#6d7178"), low=dark, at=0.86); dark = tone(dark, 0.6)
        for a, b in ((0.25, 1.6), (2.0, 3.35), (3.85, 5.2), (5.55, 6.9)): B.box(a - 0.08, b + 0.08, -0.05, 0, 0.9, 2.55, dark, 0.35); niches(a, b, [1.02, 1.38, 1.74, 2.10], (b - a) / (2 if k == 3 else 1) - 0.001, 0.29, WALNUT if k == 3 else rgb("#2b3138"), inn, 7)
        B.box(1.68, 1.92, -0.04, 0, 0.9, 2.5, tone(BRASS, 0.5), 0.45, 1.0); B.box(S0, S2, -0.06, 0, 2.64, 2.70, BRASS, 0.3, 1.0)
    elif k == 4:
        wall(S0, S2, rgb("#dfe6da"), tiles=(0.15, 0.15, 1.05, 2.0)); B.box(S0, S2, -0.02, 0, 0, 1.05, rgb("#2f6a55"), 0.4)
        for i in range(4): menu(0.08 + i * 0.88, 0.9 + i * 0.88, 2.1, 2.78, rgb("#fff3da") if i % 2 else rgb("#b01c18"), rgb("#7a1410") if i % 2 else rgb("#ffe9b0"))
        shelves(0.1, 1.9, [1.35, 1.68], 1.98, 0.28, cans, STEEL, led=0); B.box(2.05, 3.5, -0.4, 0, 0.9, 0.94, STEEL, 0.3, 1.0); B.box(2.1, 2.7, -0.38, -0.02, 0.94, 1.45, STEEL, 0.25, 1.0); B.turned(3.0, -0.2, 0.94, [(0.13, 0), (0.13, 0.42), (0.05, 0.48)], STEEL, 0.2, 1.0); B.turned(3.32, -0.2, 0.94, [(0.12, 0), (0.12, 0.36), (0.05, 0.4)], STEEL, 0.2, 1.0)
        seats(3.62, 7.08, rgb("#7c2018"), 2); [frame_(a, a + 0.55, 1.45, 2.0, WALNUT, rgb("#efe7d2")) or dish(a + 0.275, 1.74, 0.17, -0.036, 0.0) for a in (4.0, 4.9, 5.8)]
    elif k == 5:
        wall(S0, S2, rgb("#e6d6ba"), tiles=(0.2, 0.1, 0.0, 1.0)); shelves(0.1, 2.3, [0.8, 1.18, 1.56, 1.94], 2.3, 0.42, breads, PINE, WALNUT, led=8); menu(2.45, 3.5, 1.75, 2.5, rgb("#3a2718"), rgb("#f6dfae")); B.box(2.45, 3.5, -0.5, 0, 0, 1.55, STEEL, 0.25, 0.9); [B.box(2.52, 3.43, -0.506, -0.5, 0.25 + j * 0.44, 0.6 + j * 0.44, rgb("#ff9a3c"), 0.2, 0, 0.7) for j in range(3)]
        shelves(3.7, 5.3, [0.5, 0.9, 1.28, 1.66], 2.05, 0.42, breads, PINE, WALNUT, led=8); shelves(5.4, 7.0, [0.5, 0.9, 1.28, 1.66], 2.05, 0.42, breads, PINE, WALNUT, led=8); B.box(3.7, 7.0, -0.03, 0, 2.25, 2.7, rgb("#5a3518"), 0.6)
    elif k == 6:
        wall(S0, S2, rgb("#d8cdb6")); [shelves(a, a + 0.86, [0.1, 0.42, 0.74, 1.05, 1.36, 1.67, 1.98, 2.28], 2.6, 0.26, books, tone(OAK, 0.7), led=3.5) for a in (0.06, 0.94, 1.82, 2.70, 3.65, 4.51, 5.37, 6.23)]
    elif k == 7:
        wall(S0, S2, rgb("#cfc8bc")); B.box(0.1, 3.5, -0.03, 0, 0.2, 2.5, rgb("#6b5644"), 0.6); rail(0.2, 1.35, -0.28, 1.95, 1.1); rail(2.25, 3.4, -0.28, 1.95, 0.8); worn(1.8, -0.18, 2.02, "coat", CLOTH[1]); shelves(0.15, 3.45, [2.12], 2.5, 0.36, folded, tone(OAK, 0.8), led=8, sides=False)
        rail(3.75, 5.0, -0.28, 1.95, 1.2); rail(3.75, 5.0, -0.28, 0.92, 0.72); worn(5.4, -0.12, 2.0, "dress", CLOTH[4]); mirror(5.8, 6.35, 0.25, 2.15); worn(6.72, -0.12, 1.95, "shirt", CLOTH[7]); B.box(3.7, 7.0, -0.36, 0, 2.2, 2.235, OAK, 0.4); [bagged(x, -0.3, 2.235, 0.3, 0.24, R.choice(CLOTH)) for x in (4.0, 4.6, 5.2, 6.1, 6.7)]
    elif k == 8:
        wall(S0, S2, rgb("#e2dbcf")); [shelves(a, a + 1.68, [0.4, 0.78, 1.14, 1.50, 1.86], 2.25, 0.32, footwear(h), rgb("#efe9df"), rgb("#c9b99e"), led=8) for a, h in ((0.08, False), (1.84, True), (3.7, False), (5.4, True))]; B.box(S0, S2, -0.02, 0, 2.5, 2.52, BRASS, 0.3, 1.0)
    elif k == 10:
        wall(3.6, S2, rgb("#5b4332")); B.box(3.6, S2, -0.012, 0, 1.0, 2.0, rgb("#a8937a"), 0.5); wall(S0, 3.6, rgb("#e8e2d4"), tiles=(0.15, 0.075, 1.0, 1.98)); B.box(S0, 3.6, -0.012, 0, 1.98, 3.2, rgb("#5b4332"), 0.7); [menu(0.1 + i * 1.16, 1.18 + i * 1.16, 2.1, 2.72, rgb("#1f1712"), rgb("#f4dcb0")) for i in range(3)]
        B.box(0.0, 3.6, -0.5, 0, 0, 0.95, WALNUT, 0.4); B.box(0.0, 3.6, -0.52, 0, 0.95, 0.99, rgb("#d9d4c8"), 0.2); B.box(0.5, 1.3, -0.45, -0.05, 0.99, 1.42, STEEL, 0.18, 1.0); [B.turned(0.65 + 0.25 * i, -0.47, 1.1, [(0.03, 0), (0.035, 0.05)], BLACK, 0.3) for i in range(3)]; [B.turned(0.56 + 0.075 * i, -0.25, 1.42, [(0.028, 0), (0.036, 0.07)], WHITE, 0.3) for i in range(10)]; B.turned(1.6, -0.25, 0.99, [(0.08, 0), (0.08, 0.3), (0.12, 0.34), (0.12, 0.5)], BLACK, 0.3); shelves(1.95, 3.5, [1.32, 1.66], 1.97, 0.25, jars, OAK, sides=False)
        seats(3.62, 7.08, rgb("#6a4a30"), 2); [deco(a, a + w, 1.35, 1.35 + h, rgb("#c9b594")) for a, w, h in ((3.9, 0.5, 0.65), (4.55, 0.4, 0.5), (5.4, 0.7, 0.5), (6.3, 0.45, 0.62))]; [B.ball(x, -0.5, 2.25, 0.09, 0.09, 0.09, rgb("#ffd9a0"), 0.5, 0, 14) or B.tube([(x, -0.5, 2.33), (x, -0.5, 3.05)], 0.004, BLACK, 0.5) for x in (4.2, 5.3, 6.4)]
    elif k == 11:
        wall(S0, S2, rgb("#efdcd9"))
        for i, a in enumerate((0.06, 1.24, 2.42, 3.7, 4.85, 6.0)): shelves(a, a + 1.08, [0.75, 1.02, 1.28, 1.54, 1.80], 2.06, 0.26, creams, WHITE, rgb("#f6e9e6"), led=10); panel(a + 0.04, a + 1.04, 2.14, 2.62, rgb(("#e8a9ae", "#f3e6df", "#caa6bd", "#f0cdbd", "#dfe4e2", "#d98f9a")[i]), 1.3, WHITE); hero(a + 0.22, 2.17, 0.38, i)
        B.box(S0, S2, -0.3, 0, 0, 0.72, WHITE, 0.3)
    elif k == 12: wall(S0, S2, rgb("#cdc7bf")); [salon(x, OAK) for x in (0.65, 1.8, 2.95, 4.3, 5.4, 6.5)]; B.box(S0, S2, -0.05, 0, 2.3, 2.34, rgb("#ffe2ea"), 0.5, 0, 4); shelves(1.0, 2.6, [2.42], 2.75, 0.2, creams, WHITE, sides=False)
    elif k == 13: wall(S0, S2, rgb("#dbe0e6"), low=rgb("#0c3a70"), at=1.0); board(0.35, 2.0, 1.2, 2.75, 9); board(2.15, 3.35, 1.55, 2.75, 7); board(3.9, 5.2, 1.3, 2.6, 8); deco(5.6, 6.7, 1.2, 2.2, rgb("#9fb8cf")); B.box(0.0, 7.1, -0.05, 0, 2.86, 2.9, rgb("#ffe04a"), 0.5, 0, 1.4)
    elif k == 14:
        wall(S0, S2, rgb("#93a08c")); BL = [rgb(c) for c in ("#d8475c", "#f0b7c3", "#f4f0e6", "#e8b32e", "#b06ac0", "#e8743a", "#c71f35", "#f3d9e6")]
        for z, h in ((0.0, 0.7), (0.62, 0.62), (1.2, 0.6)): B.box(0.1, 7.0, -0.62 + z * 0.3, 0, z - 0.03, z, tone(OAK, 0.6), 0.6) if z else None; [bunch(0.28 + i * 0.30 + 0.1 * (z > 0), -0.42 + z * 0.2, z, h, R.choice(BL)) for i in range(22)]
        shelves(0.2, 3.4, [2.0], 2.5, 0.26, lambda a, b, y, z, r: [plant(x, y + 0.1, z - 0.02, 0.5) for x in np.arange(a + 0.2, b, 0.5)], OAK, sides=False)
    elif k == 15:
        wall(S0, S2, rgb("#d9c39a")); [shelves(a, a + 1.12, [0.75, 1.10, 1.45, 1.80], 2.15, 0.34, jars, rgb("#a8432c"), rgb("#7a2a1a"), led=7) for a in (0.06, 1.22, 2.38, 3.7, 4.85, 6.0)]
        for i in range(14): x = 0.3 + i * 0.5; B.turned(x, -0.45, 0, [(0.16, 0), (0.21, 0.12), (0.20, 0.42), (0.215, 0.5)], rgb("#c9b48c"), 0.95); B.turned(x, -0.45, 0.46, [(0.19, 0), (0.05, 0.09)], rgb(R.choice(("#b98a4a", "#7a4a24", "#e0c890", "#c8642c"))), 0.95); B.box(x - 0.07, x + 0.07, -0.68, -0.675, 0.42, 0.58, rgb("#e03020"), 0.6)
        [B.tube([(0.25 + i * 0.22, -0.3, 2.9), (0.25 + i * 0.22, -0.3, 2.62)], 0.004, BLACK) or B.ball(0.25 + i * 0.22, -0.3, 2.48, 0.05, 0.03, 0.15, rgb("#c98a3c"), 0.6) for i in range(30)]


def mid(k):
    """3.2 m of what stands in the middle of the room, up to 1.35 m high"""
    y = 0.0
    if k in (0, 15):
        case(0.35, 2.85, 0.45, 0.98, 0.5, lambda a, b, y, z: (packs if k == 0 else lambda a, b, y, z, *_: jars(a, b, y, z, 0.24))(a, b, y, z, 0.22, (0.05, 0.12), (0.08, 0.16), 0.1), STEEL, rows=2, low=WHITE if k == 0 else rgb("#8a2a1c")); till(2.3, -0.7, 0.99); jar(0.7, -0.7, 0.99, 0.07, 0.2, rgb("#a5672c")); carton(1.1, -0.7, 0.99, 0.22, 0.16, 0.12, WHITE, rgb("#c81e1e"))
    elif k in (1, 11):
        fill = snacks if k == 1 else creams; zs = [0.12, 0.45, 0.78] if k == 1 else [0.45, 0.72, 0.98]; [shelves(a, a + 0.96, zs, 1.08 if k == 1 else 1.22, 0.4, fill, rgb("#dfe2e2") if k == 1 else WHITE, led=0 if k == 1 else 7, tags=[rgb("#ffd92e"), WHITE] if k == 1 else None) for a in (0.12, 1.10, 2.08)]
        if k == 1: snacks(0.15, 3.0, -0.35, 1.10, 0.24)
    elif k == 2: counter(0.4, 2.8, 0.78, 0.6, OAK, WHITE); [B.ring(x, -0.6, 1.02, 0.13, 0.16, 0.008, BLACK, 0.3) or B.tube([(x, -0.6, 0.86), (x, -0.6, 0.78)], 0.008, BLACK, 0.3) for x in (0.9, 2.2)]; frames(1.2, 1.9, -0.8, 0.78, 0.2)
    elif k in (3, 9): inn = jewels if k == 3 else watches; [case(a, a + 1.42, 0.62, 1.0, 0.55, inn, low=WALNUT if k == 3 else rgb("#20242a"), lamp=12, rim=BRASS if k == 3 else STEEL) for a in (0.12, 1.66)]; [bust(x, -0.55, 1.01, 0.28, rgb("#1c1a22")) for x in (0.7, 2.5)] if k == 3 else [B.turned(x, -0.55, 1.01, [(0.09, 0), (0.09, 0.02), (0.02, 0.04), (0.02, 0.16)], STEEL, 0.2, 1.0) or watch(x, -0.6, 1.17, GOLD, BLACK, 0.032) for x in (0.7, 2.5)]
    elif k in (4, 10):
        for x in (0.75, 2.4): B.turned(x, -0.5, 0, [(0.2, 0), (0.2, 0.02), (0.03, 0.05), (0.03, 0.72)], BLACK, 0.4); B.turned(x, -0.5, 0.72, [(0.36, 0), (0.36, 0.03)], rgb("#e6dfcd") if k == 4 else OAK, 0.25, seg=28); [chair(x + e, -0.45, rgb("#7c2018") if k == 4 else WALNUT) for e in (-0.5, 0.5)]; B.turned(x - 0.1, -0.6, 0.75, [(0.035, 0), (0.045, 0.08)], WHITE, 0.3); B.turned(x + 0.12, -0.5, 0.75, [(0.09, 0), (0.12, 0.02)], WHITE, 0.3); B.box(x + 0.0, x + 0.09, -0.4, -0.36, 0.75, 0.95, rgb("#b8231a") if k == 4 else rgb("#2a1c14"), 0.5)
    elif k == 5: case(0.2, 3.0, 0.5, 1.2, 0.6, lambda a, b, y, z: breads(a, b, y, z, 0.3), STEEL, low=PINE, rows=2, lamp=12); till(2.7, -0.7, 1.21)
    elif k == 6:
        B.box(0.3, 2.9, -1.0, -0.2, 0.72, 0.78, OAK, 0.4); [B.box(x, x + 0.07, -0.95, -0.88, 0, 0.72, OAK, 0.4) for x in (0.35, 2.78)]
        for i in range(12):
            z = 0.78
            for _ in range(R.randint(2, 9)): t = u(0.015, 0.035); B.box(0.36 + i * 0.21 + u(-0.006, 0.006), 0.36 + i * 0.21 + 0.17, -0.92, -0.7, z, z + t, R.choice(PACKS), 0.6); z += t
            if i % 3 == 0: carton(0.37 + i * 0.21, -0.88, z, 0.15, 0.21, 0.02, R.choice(PACKS))
    elif k == 7: B.box(0.5, 2.7, -1.0, -0.2, 0.70, 0.76, OAK, 0.4); B.box(0.6, 2.6, -0.9, -0.3, 0.0, 0.7, rgb("#d9d2c6"), 0.6); folded(0.55, 2.0, -0.95, 0.76, 0.24); bagged(2.35, -0.85, 0.76, 0.3, 0.24, CLOTH[4])
    elif k == 8: B.box(0.4, 2.8, -0.9, -0.35, 0.12, 0.44, rgb("#b7a58c"), 0.85); B.box(0.4, 2.8, -0.9, -0.35, 0.05, 0.13, WALNUT, 0.4); shoe(0.8, -0.85, 0.44, rgb("#7a4a28")); shoe(1.05, -0.7, 0.44, rgb("#7a4a28")); carton(1.9, -0.8, 0.44, 0.34, 0.13, 0.2, rgb("#d9632b"), WHITE); carton(1.92, -0.8, 0.57, 0.33, 0.12, 0.2, WHITE, rgb("#1f4e79"))
    elif k == 12: counter(0.6, 2.4, 1.05, 0.5, rgb("#e8ded6"), OAK); till(2.0, -0.6, 1.05); creams(0.7, 1.4, -0.6, 1.05, 0.2); B.box(0.6, 2.4, -0.81, -0.8, 0.2, 0.24, rgb("#ffd9e4"), 0.5, 0, 6)
    elif k == 13: counter(0.0, 3.2, 1.02, 0.5, rgb("#0c3a70"), STEEL); [B.box(x, x + 0.03, -0.72, -0.7, 1.02, 1.35, STEEL, 0.3, 1.0) for x in (0.0, 1.05, 2.12, 3.17)]; G.box(0, 3.2, -0.72, -0.715, 1.02, 1.35, WHITE, 0.03); [till(x, -0.5, 1.02) for x in (0.7, 2.6)]; B.box(0.0, 3.2, -0.81, -0.8, 0.5, 0.62, rgb("#ffe04a"), 0.5, 0, 0.8)
    elif k == 14: counter(0.9, 2.5, 0.92, 0.6, tone(OAK, 0.8), WHITE); [bunch(x, -0.6, 0.0, h, c) for x, h, c in ((0.35, 0.95, rgb("#d8475c")), (0.68, 0.8, rgb("#f4f0e6")), (2.75, 0.9, rgb("#e8b32e")), (3.02, 0.72, rgb("#b06ac0")))]; bunch(1.4, -0.6, 0.92, 0.40, rgb("#f0b7c3"), 10, 0.1); B.turned(2.1, -0.7, 0.92, [(0.05, 0), (0.05, 0.3)], rgb("#c9a878"), 0.7)


def window(k):
    """1.9 m of what stands behind the glass, up to 2 m high"""
    low = lambda h, c: B.box(0.02, 1.88, -0.5, -0.02, 0, h, c, 0.5)
    if k in (0, 15):
        low(0.42, WHITE if k == 0 else rgb("#8a2a1c")); x = 0.1
        while x < 1.6:
            z, c, c2, w = 0.42, R.choice(PACKS), R.choice(PACKS), u(0.2, 0.32)
            if k == 0 or u(0, 1) < 0.4:
                for j in range(R.randint(2, 5)): st = R.getstate(); carton(x + 0.01 * (j % 2), -0.42, z, w, 0.13, 0.2, c, c2); R.setstate(st); z += 0.132
            else: jar(x + 0.12, -0.42, z, 0.115, 0.36, rgb(R.choice(("#a5672c", "#d9b27a", "#6b3a1c")))); B.box(x + 0.05, x + 0.19, -0.43, -0.425, z + 0.1, z + 0.22, rgb("#c81e1e"), 0.6); w = 0.24
            x += w + u(0.02, 0.06)
    elif k == 1: low(0.75, rgb("#0c5b46")); [B.box(a, a + 0.55, -0.46, -0.05, 0.75, 0.80, STEEL, 0.3, 1.0) for a in (0.1, 0.72, 1.3)]; snacks(0.08, 1.8, -0.42, 0.80, 0.26); [bottle(0.15 + 0.08 * i, -0.2, 1.08, 0.033, 0.22, R.choice(PACKS), WHITE, WHITE) for i in range(20)]
    elif k == 2:
        low(0.55, WHITE)
        for x, h in ((0.3, 0.35), (0.72, 0.6), (1.15, 0.28), (1.58, 0.5)): B.box(x - 0.16, x + 0.16, -0.42, -0.12, 0.55, 0.55 + h, OAK, 0.4); specs(x, -0.38, 0.55 + h + 0.06, R.choice((BLACK, GOLD, rgb("#7a1f24"))), 0.115)
    elif k in (3, 9):
        c = rgb("#4a1018") if k == 3 else rgb("#1a2430"); low(0.7, c); B.box(0.02, 1.88, -0.06, -0.02, 0.7, 1.55, tone(c, 0.7), 0.9); B.box(0.04, 1.86, -0.48, -0.46, 1.53, 1.55, rgb("#fff0d4"), 0.5, 0, 12); B.box(0.02, 1.88, -0.5, -0.02, 1.55, 1.62, BRASS, 0.3, 1.0)
        if k == 3: [bust(x, -0.25, 0.7 + s, h, q) for x, s, h, q in ((0.3, 0.0, 0.38, rgb("#ece4d6")), (0.75, 0.12, 0.42, rgb("#1c1a22")), (1.2, 0.0, 0.36, rgb("#ece4d6")), (1.6, 0.08, 0.40, rgb("#1c1a22")))]; [B.box(x - 0.1, x + 0.1, -0.35, -0.12, 0.7, 0.7 + s, rgb("#2a0c12"), 0.8) for x, s in ((0.75, 0.12), (1.6, 0.08))]
        else: [B.box(x - 0.09, x + 0.09, -0.4, -0.15, 0.7, 0.7 + s, rgb("#c9c4ba"), 0.6) or watch(x, -0.34, 0.7 + s, m, t, 0.034) for x, s, m, t in ((0.25, 0.12, STEEL, BLACK), (0.55, 0.28, GOLD, rgb("#5a3018")), (0.85, 0.18, STEEL, rgb("#8e9297")), (1.15, 0.36, GOLD, BLACK), (1.42, 0.15, STEEL, rgb("#1f2c44")), (1.68, 0.26, rgb("#c98a68"), rgb("#5a3018")))]
    elif k in (4, 10):
        low(0.82, rgb("#2f6a55") if k == 4 else WALNUT); B.box(0.0, 1.9, -0.52, 0, 0.82, 0.86, OAK if k == 10 else rgb("#d9d2c0"), 0.3)
        if k == 4: # roast geese and pork hang over the block
            B.tube([(0.1, -0.25, 1.82), (1.8, -0.25, 1.82)], 0.012, STEEL, 0.2, 1.0); B.box(0.1, 1.8, -0.34, -0.3, 1.9, 1.94, rgb("#ffd9a0"), 0.5, 0, 12)
            for i in range(6): x = 0.25 + i * 0.28; B.tube([(x, -0.25, 1.82), (x, -0.25, 1.68)], 0.005, STEEL, 0.3, 1.0); c = rgb(R.choice(("#8a3410", "#a5461a", "#7a2408"))); B.ball(x, -0.25, 1.42, 0.085, 0.07, 0.17, c, 0.2, seg=14); B.tube([(x, -0.25, 1.56), (x + 0.02, -0.25, 1.68)], 0.022, c, 0.2); [B.tube([(x + e * 0.05, -0.27, 1.32), (x + e * 0.07, -0.27, 1.2)], 0.018, c, 0.2) for e in (-1, 1)]
            [B.box(x, x + 0.38, -0.42, -0.12, 0.86, 0.90, STEEL, 0.2, 1.0) or [loaf(x + 0.08 + 0.1 * j, -0.3, 0.90, 0.8, rgb("#9a3a16")) for j in range(3)] for x in (0.2, 0.75, 1.3)]
        else: [plant(x, -0.25, 0.86, 0.62) for x in (0.25, 1.65)]; [jar(x, -0.35, 0.86, 0.075, 0.26, rgb("#3a2012")) for x in (0.6, 0.8, 1.0)]; [B.turned(1.25, -0.3, 0.86 + j * 0.055, [(0.03, 0), (0.042, 0.05)], WHITE, 0.3) for j in range(5)]; B.ball(0.95, -0.3, 1.78, 0.1, 0.1, 0.09, rgb("#ffd9a0"), 0.5, 0, 10); B.tube([(0.95, -0.3, 1.86), (0.95, -0.3, 2.0)], 0.005, BLACK)
    elif k == 5: shelves(0.03, 1.87, [0.55, 0.98, 1.36], 1.75, 0.45, breads, PINE, rgb("#d9c29a"), led=9); low(0.5, PINE)
    elif k == 6:
        low(0.5, OAK)
        for x in (0.15, 0.5, 0.85, 1.2, 1.55): h = u(0.0, 0.3); B.box(x - 0.02, x + 0.24, -0.4, -0.12, 0.5, 0.5 + h, tone(OAK, 0.8), 0.5); carton(x, -0.36, 0.5 + h, 0.19, 0.27, 0.025, R.choice(PACKS)); u(0, 1) < 0.6 and carton(x + 0.03, -0.44, 0.5, 0.17, 0.04, 0.2, R.choice(PACKS))
        B.box(0.1, 1.8, -0.03, -0.02, 1.45, 1.9, rgb("#eadfc6"), 0.7); B.box(0.25, 1.4, -0.035, -0.03, 1.66, 1.74, rgb("#8c2a1e"), 0.7); B.box(0.25, 1.1, -0.035, -0.03, 1.54, 1.58, BLACK, 0.7)
    elif k == 7: low(0.12, WHITE); form(0.45, -0.25, 0.12, CLOTH[2], CLOTH[1]); form(1.0, -0.22, 0.12, CLOTH[0]); form(1.5, -0.27, 0.12, CLOTH[4], CLOTH[4]); bagged(1.22, -0.45, 0.12, 0.26, 0.22, CLOTH[9])
    elif k == 8:
        low(0.35, rgb("#efe9df"))
        for x, h, c, hl in ((0.25, 0.10, rgb("#7a4a28"), 0), (0.62, 0.45, rgb("#8c1f22"), 0.08), (1.0, 0.22, BLACK, 0), (1.36, 0.6, WHITE, 0), (1.68, 0.3, rgb("#c9a878"), 0.08)): B.box(x - 0.16, x + 0.16, -0.42, -0.1, 0.35, 0.35 + h, WHITE, 0.4); shoe(x, -0.32, 0.35 + h, c, 1, 0.28, hl); shoe(x + 0.04, -0.2, 0.35 + h, c, 1, 0.28, hl)
    elif k == 11:
        low(0.6, WHITE); [B.box(x - 0.14, x + 0.14, -0.4, -0.12, 0.6, 0.6 + h, rgb("#f1d3d2"), 0.4) for x, h in ((0.25, 0.2), (0.62, 0.42), (1.0, 0.12), (1.36, 0.34), (1.7, 0.18))]
        for x, h in ((0.25, 0.2), (0.62, 0.42), (1.0, 0.12), (1.36, 0.34), (1.7, 0.18)): r = u(0.05, 0.065); B.box(x - r, x + r, -0.36, -0.28, 0.6 + h, 0.6 + h + 0.14, rgb(R.choice(("#e7b7a8", "#d8a24a", "#cfe0e0", "#e6a0b4"))), 0.12); B.box(x - 0.022, x + 0.022, -0.34, -0.30, 0.74 + h, 0.80 + h, GOLD, 0.15, 1.0)
        panel(0.55, 1.35, 1.35, 1.95, rgb("#f3dfe0"), 1.0, WHITE, y=-0.03); hero(0.80, 1.40, 0.46, 1, -0.05, False); hero(1.12, 1.40, 0.36, 2, -0.05, False)
    elif k == 12: plant(0.3, -0.25, 0.0, 1.25); low(0.05, OAK); B.box(0.65, 1.8, -0.4, -0.1, 0.42, 0.5, BLACK, 0.4); B.box(0.65, 1.8, -0.14, -0.08, 0.5, 0.95, BLACK, 0.4); [B.box(x, x + 0.03, -0.4, -0.1, 0.05, 0.42, STEEL, 0.2, 1.0) for x in (0.7, 1.72)]; deco(0.75, 1.25, 1.2, 1.85, rgb("#d9b8b0"))
    elif k == 13: panel(0.1, 1.8, 0.9, 1.9, rgb("#07090c"), 0.0); board(0.12, 1.78, 0.92, 1.88, 6); B.box(0.0, 1.9, -0.08, -0.02, 0, 0.8, rgb("#0c3a70"), 0.5)
    elif k == 14: BL = [rgb(c) for c in ("#d8475c", "#f0b7c3", "#f4f0e6", "#e8b32e", "#b06ac0", "#c71f35")]; B.box(0.05, 1.85, -0.28, -0.02, 0.38, 0.42, OAK, 0.6); [bunch(0.2 + i * 0.3, -0.15, 0.42, u(0.6, 0.85), BL[i % 6], 18) for i in range(6)]; [bunch(0.15 + i * 0.32, -0.42, 0, u(0.45, 0.6), BL[(i + 2) % 6], 14) for i in range(6)]

# ------------------------------------------------------------------ drawing them


def material(glass):
    m = bpy.data.materials.new("glass" if glass else "all"); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; p = N["Principled BSDF"]
    if glass:
        N.remove(p); out = N["Material Output"]; mix, a, b, f = N.new("ShaderNodeMixShader"), N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeBsdfGlossy"), N.new("ShaderNodeFresnel"); b.inputs["Roughness"].default_value = 0.08; f.inputs[0].default_value = 1.35; L.new(f.outputs[0], mix.inputs[0]); L.new(a.outputs[0], mix.inputs[1]); L.new(b.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], out.inputs[0]); return m
    c, q, s = N.new("ShaderNodeAttribute"), N.new("ShaderNodeAttribute"), N.new("ShaderNodeSeparateColor"); c.attribute_name, q.attribute_name = "col", "par"; L.new(q.outputs[0], s.inputs[0]); L.new(c.outputs[0], p.inputs["Base Color"]); L.new(c.outputs[0], p.inputs["Emission Color"])
    L.new(s.outputs[0], p.inputs["Roughness"]); L.new(s.outputs[1], p.inputs["Metallic"]); L.new(s.outputs[2], p.inputs["Emission Strength"]); return m


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = 64; s.cycles.use_denoising = True; s.cycles.max_bounces = 5; s.cycles.sample_clamp_indirect = 3; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.threads_mode = "FIXED"; s.render.threads = 6; s.render.film_transparent = True; s.view_settings.view_transform = "Raw"; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_mode = "RGBA"; s.render.image_settings.color_depth = "16"
    s.world = bpy.data.worlds.new("w"); s.world.use_nodes = True; s.world.node_tree.nodes["Background"].inputs[0].default_value = (1.0, 0.95, 0.88, 1); s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.2; return s


def lamp(x, y, z, w, d, power, c=(1, 0.93, 0.82), aim=(0, 0, 0)): l = bpy.data.lights.new("l", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y, l.energy, l.color = w, d, power, c; o = bpy.data.objects.new("l", l); o.location = (x, y, z); o.rotation_euler = aim; bpy.context.scene.collection.objects.link(o)


def shoot(name, w, h, px, py):
    s = bpy.context.scene
    for b, glass in ((B, False), (G, True)):
        if not b.n: continue
        me = bpy.data.meshes.new("m"); me.from_pydata(np.concatenate(b.v).tolist(), [], b.f)
        for n, d in (("col", b.c), ("par", b.p)): me.attributes.new(n, "FLOAT_COLOR", "POINT").data.foreach_set("color", np.concatenate(d).astype(np.float32).ravel())
        me.polygons.foreach_set('use_smooth', b.s); me.materials.append(material(glass)); o = bpy.data.objects.new("m", me); s.collection.objects.link(o)
        if glass: o.visible_shadow = False
    cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = w if px * h <= py * w * 1.0001 else w; cam.sensor_fit = "HORIZONTAL"; cam.clip_end = 20; o = bpy.data.objects.new("c", cam); o.location = (w / 2, -8, h / 2); o.rotation_euler = (PI / 2, 0, 0); s.collection.objects.link(o); s.camera = o
    s.render.resolution_x, s.render.resolution_y = px, py; s.render.filepath = str(OUT / f"{name}.exr"); bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(s.render.filepath); a = np.empty(px * py * 4, np.float32); i.pixels.foreach_get(a); np.save(OUT / f"{name}.npy", a.reshape(py, px, 4)[::-1].astype(np.float16))


if __name__ == "__main__" and "--people" not in sys.argv:
    for k in ONLY:
        for part, w, h, px, py in (("room", 7.1, 3.05, 1024, 440), ("mid", 3.2, 1.35, 682, 288), ("window", 1.9, 2.0, 512, 540)):
            B.__init__(); G.__init__(); R.seed(k * 10 + len(part)); fresh(); {"room": room, "mid": mid, "window": window}[part](k)
            B.box(-1, w + 1, -4, 0.1, -0.05, 0, rgb("#8d8579"), 0.4)  # the floor gives some light back
            lamp(w / 2, -1.1, 3.04, w, 0.35, 34 * w); lamp(w / 2, -2.6, 2.9, w, 0.8, 16 * w, aim=(0.75, 0, 0)); shoot(f"{part}{k}", w, h, px, py)
        print("done", k, flush=True)

# ------------------------------------------------------------------ and the people in there: the site's own strangers, standing as they do in the street

FOLK = Path(__file__).resolve().parents[2] / "public/station/people"
WHO = [("p1", "text", 40, 12, "idle", 10, -6), ("p0", "ftalk", 60, -15, "fidle", 8, 8), ("p3", "talk", 90, 10, "listen", 60, 0), ("p2", "ftext", 90, 5, "flisten", 90, -8),
       ("p4", "fidle", 20, 165, "look", 60, 20), ("p5", "look", 60, 200, "idle", 30, -20), ("f0", "text", 80, 130, "look", 80, 25), ("p6", "fidle", 40, 230, "flisten", 60, -15), ("p7", "text", 70, 150, "listen", 90, 12), ("f1", "listen", 40, 215, "idle", 40, -22), ("p0", "fidle", 60, 160, "look", 40, 15), ("p1", "look", 60, 195, "talk", 60, -18), ("p2", "flisten", 60, 120, "fidle", 40, 28), ("p3", "text", 80, 205, "idle", 20, -25), ("p5", "text", 120, 145, "look", 90, 10), ("p4", "listen", 90, 210, "look", 40, -12)]


def rests(f):
    """each node's turn in its file, all the way from the top"""
    import json
    import struct
    from mathutils import Quaternion
    b = (FOLK / f"{f}.glb").read_bytes(); j = json.loads(b[20:20 + struct.unpack("<I", b[12:16])[0]]); own, up = {}, {}
    for i, n in enumerate(j["nodes"]): q = n.get("rotation", [0, 0, 0, 1]); own[i] = Quaternion((q[3], *q[:3])); up.update({c: i for c in n.get("children", [])})
    def whole(i): return (whole(up[i]) @ own[i]) if i in up else own[i]
    return {n["name"]: whole(i) for i, n in enumerate(j["nodes"])}


def people():
    from mathutils import Matrix, Quaternion
    if True:
        for i, (f, *two) in enumerate(WHO):
            if i not in ONLY: continue
            for v in (0, 1):
                clip, at, yaw = two[3 * v:3 * v + 3]; s = fresh(); bpy.ops.import_scene.gltf(filepath=str(FOLK / "moves.glb")); e = [o for o in bpy.data.objects]
                act = bpy.data.actions[clip]; s.frame_set(int(at))
                for o in e:
                    if not o.animation_data: continue
                    for t in o.animation_data.nla_tracks: t.mute = True
                    slot = next((q for q in act.slots if q.identifier[2:] == o.name), None)
                    if slot: o.animation_data.action = act; o.animation_data.action_slot = slot
                s.frame_set(int(at)); bpy.context.view_layer.update(); B_ = Quaternion((1, 0, 0), PI / 2); now = {o.name: B_.inverted() @ o.matrix_world.to_quaternion() @ B_ for o in e}
                for o in e: bpy.data.objects.remove(o)
                bpy.ops.import_scene.gltf(filepath=str(FOLK / f"{f}.glb"), guess_original_bind_pose=False); arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); rest = rests(f)
                if arm.animation_data: arm.animation_data_clear()
                for o in list(bpy.data.objects):
                    if o.name.startswith("Icosphere"): bpy.data.objects.remove(o)
                top = rest[arm.name.split(".")[0]].inverted() if arm.name.split(".")[0] in rest else Quaternion(); base = next(b.name for b in arm.data.bones if not b.parent); lead = base if base in now else None
                for b in arm.data.bones: # parents come first in this list
                    p = arm.pose.bones[b.name]
                    if b.name not in now or b.name not in rest: continue
                    turn = B_ @ (top @ now[b.name]) @ (top @ rest[b.name]).inverted() @ B_.inverted(); want = turn @ b.matrix_local.to_quaternion(); have = (p.parent.matrix.to_quaternion() @ b.parent.matrix_local.to_quaternion().inverted() if p.parent else Quaternion()) @ b.matrix_local.to_quaternion()
                    p.rotation_mode = "QUATERNION"; p.location = (0, 0, 0); p.scale = (1, 1, 1); p.rotation_quaternion = have.inverted() @ want; bpy.context.view_layer.update()
                m = next(o for o in bpy.data.objects if o.type == "MESH"); d = m.evaluated_get(bpy.context.evaluated_depsgraph_get()); c = np.array([d.matrix_world @ q.co for q in d.data.vertices]); print(f, clip, "tall", np.ptp(c[:, 2]).round(2), "wide", np.ptp(c[:, 0]).round(2), np.ptp(c[:, 1]).round(2), flush=True)
                mid_ = (c.min(0) + c.max(0)) / 2; arm.matrix_world = Matrix.Translation((0.32, 0, 0)) @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Translation((-mid_[0], -mid_[1], -c[:, 2].min() + 0.01)) @ arm.matrix_world
                B.__init__(); G.__init__(); lamp(0.3, -1.0, 2.9, 1.5, 0.6, 60); lamp(0.3, 1.2, 2.9, 1.5, 0.6, 50, aim=(-0.4, 0, 0)); lamp(0.3, -3, 1.6, 2, 2, 22, aim=(PI / 2, 0, 0)); shoot(f"body{2 * i + v}", 0.64, 1.96, 128, 392)


if __name__ == "__main__" and "--people" in sys.argv: people()
