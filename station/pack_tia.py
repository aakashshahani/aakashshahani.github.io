"""Clean the cut-out's edge: soft pixels take the colour of nearby fur, not of the old background."""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).parent.parent
a = np.asarray(Image.open(ROOT / "station/out/tia_cut.png").convert("RGBA")).astype(np.float32)
alpha = np.clip((a[..., 3] / 255 - 0.12) / 0.8, 0, 1)
rgb = a[..., :3]
solid = (alpha > 0.93).astype(np.float32)


def blur(x, r):
    for axis in (0, 1):
        pad = [(0, 0), (0, 0)]
        pad[axis] = (r + 1, r)
        c = np.cumsum(np.pad(x, pad, mode="edge").astype(np.float64), axis)
        n = x.shape[axis]
        x = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis) - np.take(c, range(n), axis)) / (2 * r + 1)
    return x


fill = np.zeros_like(rgb)
have = np.zeros(alpha.shape, bool)
for r in (4, 10, 24, 60):
    w = blur(solid, r)
    c = np.stack([blur(rgb[..., i] * solid, r) for i in range(3)], -1) / np.maximum(w, 1e-4)[..., None]
    use = ~have & (w > 0.02)
    fill[use] = c[use]
    have |= use
k = np.clip((alpha - 0.55) / 0.4, 0, 1)[..., None]
out = np.dstack([rgb * k + fill * (1 - k), alpha * 255]).clip(0, 255).astype(np.uint8)
p = ROOT / "public/station/tia.webp"
Image.fromarray(out, "RGBA").save(p, quality=88)
print(p.stat().st_size // 1024, "KB")
