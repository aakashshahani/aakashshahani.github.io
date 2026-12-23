"""Surface textures, drawn from numbers: mosaic tile, terrazzo floor, brushed steel, concrete,
vinyl, tactile paving. Each repeats without a seam."""
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).parent.parent / "public" / "station" / "tex"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)


def noise(n, scale, octaves=4):
    """Repeating smooth noise, 0..1."""
    f = np.fft.fftfreq(n) * n
    r = np.hypot(*np.meshgrid(f, f))
    out = np.zeros((n, n))
    for o in range(octaves):
        k = scale * 2**o
        s = np.fft.fft2(rng.normal(size=(n, n))) * np.exp(-((r - k) ** 2) / (2 * (k * 0.45) ** 2))
        x = np.real(np.fft.ifft2(s))
        out += x / x.std() / 2**o
    out -= out.min()
    return out / out.max()


def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    v = np.dstack([-dx, dy, np.ones_like(h)])
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    return v * 0.5 + 0.5


def save(a, name, q=88):
    a = (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(a if a.ndim == 3 else np.repeat(a[..., None], 3, 2)).save(OUT / f"{name}.webp", quality=q, method=6)


def grid(n, cells, gap, soft):
    """Distance into each cell (0 at the joint, 1 on the face) and each pixel's cell."""
    c = (np.arange(n) + 0.5) * cells / n
    i, f = np.floor(c).astype(int), c % 1
    d = np.minimum(f, 1 - f)
    dx, dy = np.meshgrid(d, d)
    e = np.clip((np.minimum(dx, dy) - gap) / soft, 0, 1)
    ix, iy = np.meshgrid(i, i)
    return e * e * (3 - 2 * e), ix, iy, np.meshgrid(f - 0.5, f - 0.5)


# 1. mosaic: 20 x 20 tiles of 30 mm, so the picture covers 0.6 m
n, cells = 1024, 20
face, ix, iy, (fx, fy) = grid(n, cells, 0.035, 0.05)
tone = rng.normal(0.9, 0.045, (cells, cells))
tone[rng.random((cells, cells)) < 0.08] -= 0.12
hue = rng.normal(0, 0.018, (cells, cells, 3))
a = (tone[iy, ix][..., None] + hue[iy, ix]) * (0.97 + 0.05 * noise(n, 40)[..., None])
grout = np.array([0.6, 0.59, 0.57]) * (0.85 + 0.25 * noise(n, 60)[..., None])
save(a * face[..., None] + grout * (1 - face[..., None]), "tile_c")
tx, ty = rng.normal(0, 0.055, (2, cells, cells))  # no hand-laid tile sits perfectly flat
h = face * 2.2 + (tx[iy, ix] * fx + ty[iy, ix] * fy) * 6 * face
save(normal(h, 1.0), "tile_n", 92)
rough = rng.normal(0.17, 0.05, (cells, cells))[iy, ix]
save(rough * face + 0.85 * (1 - face), "tile_r")

# 2. terrazzo slabs of 0.6 m with a thin joint; the picture covers 1.2 m
n = 1024
face, ix, iy, _ = grid(n, 2, 0.0022, 0.0025)
base = 0.6 + 0.05 * noise(n, 6) + np.array([[0, 0.022], [0.03, -0.014]])[iy, ix]
col = np.repeat(base[..., None], 3, 2) * np.array([1.0, 0.985, 0.955])
yy, xx = np.mgrid[0:n, 0:n]
for tint, count, lo, hi in (([0.33, 0.32, 0.31], 2600, 1.2, 4.2), ([0.92, 0.9, 0.86], 2600, 1.2, 4.6), ([0.62, 0.5, 0.4], 900, 1.2, 3.6), ([0.14, 0.14, 0.15], 900, 1.0, 2.6)):
    for cx, cy, r, sq, th in zip(rng.integers(0, n, count), rng.integers(0, n, count), rng.uniform(lo, hi, count), rng.uniform(0.45, 1, count), rng.uniform(0, 3.14, count), strict=True):
        k = int(r) + 2
        ys, xs = np.mgrid[-k : k + 1, -k : k + 1]
        u, w = xs * np.cos(th) + ys * np.sin(th), -xs * np.sin(th) + ys * np.cos(th)
        m = np.clip(r - np.hypot(u, w / sq) + 0.5, 0, 1)[..., None] * 0.85
        yi, xi = (cy + ys) % n, (cx + xs) % n
        col[yi, xi] = col[yi, xi] * (1 - m) + np.array(tint) * m
save(col * (0.35 + 0.65 * face[..., None]), "floor_c")
wear = noise(n, 3, 5)
save(np.clip(0.14 + 0.2 * wear + 0.45 * (1 - face), 0, 1), "floor_r")

# 3. brushed steel, 0.5 m: long fine scratches, a few handled patches
n = 512
s = rng.normal(size=(n, n))
F = np.fft.fft2(s)
fy_, fx_ = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n, indexing="ij")
br = np.real(np.fft.ifft2(F * np.exp(-((fx_ / 5) ** 2)) * np.exp(-((fy_ / 190) ** 2))))
br /= br.std()
save(np.clip(0.3 + 0.05 * br + 0.12 * (noise(n, 3) - 0.5), 0, 1), "steel_r")
save(normal(br * 0.05, 1.0), "steel_n", 92)

# 4. concrete, 2 m, with water stains
c = 0.55 + 0.35 * (noise(n, 4, 6) - 0.5) + 0.12 * (noise(n, 60, 2) - 0.5)
streak = np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(n, n))) * np.exp(-((fx_ / 40) ** 2) - (fy_ / 3) ** 2)))
save(np.dstack([c - 0.05 * streak / streak.std()] * 3) * [1, 0.98, 0.94], "concrete_c")

# 5. flecked train floor, 0.6 m
v = np.full((n, n, 3), 0.42) + 0.03 * noise(n, 8)[..., None]
for tint, p in (([0.75, 0.76, 0.78], 0.02), ([0.15, 0.16, 0.2], 0.025), ([0.45, 0.55, 0.7], 0.008)):
    m = np.real(np.fft.ifft2(np.fft.fft2((rng.random((n, n)) < p / 6).astype(float)) * np.exp(-np.hypot(fx_, fy_) ** 2 / 2 / 110**2)))
    m = np.clip(m / m.max() * 2.4 - 0.5, 0, 1)[..., None]
    v = v * (1 - m) + np.array(tint) * m
save(v, "vinyl_c")

# 6. tactile strip: 5 x 5 domes to a 0.3 m tile
n = 512
g = (np.arange(n) + 0.5) * 5 / n % 1 - 0.5
X, Y = np.meshgrid(g, g)
d = np.clip(1 - np.hypot(X, Y) / 0.26, 0, 1)
dome = 1 - (1 - np.clip(d * 1.7, 0, 1)) ** 2
edge, *_ = grid(n, 1, 0.004, 0.006)
save(normal(dome * 7 + edge * 3, 1.0), "tactile_n", 92)
save(np.clip(0.75 + 0.2 * dome - 0.25 * noise(n, 5) * (1 - dome), 0, 1) * (0.5 + 0.5 * edge), "tactile_c")
print({p.name: p.stat().st_size // 1024 for p in OUT.iterdir()})
