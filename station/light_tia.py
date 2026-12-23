"""Shade Tia's photo with the light that falls on her model in the hall, and warm it to match."""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).parent.parent
photo = np.asarray(Image.open(ROOT / "station/out/tia_clean.png").convert("RGBA"), np.float32) / 255
rows, cols = photo.shape[:2]
light = np.load(ROOT / "station/out/tia_light.npy").astype(np.float32)
size = light.shape[0]
alpha = np.asarray(Image.fromarray((photo[..., 3] * 255).astype(np.uint8)).resize((size, size)), np.float32) / 255


def blur(a, r):
    for ax in (0, 1):
        pad = [(0, 0)] * a.ndim
        pad[ax] = (r + 1, r)
        c = np.cumsum(np.pad(a, pad, mode="edge").astype(np.float64), ax)
        m = a.shape[ax]
        a = (np.take(c, range(2 * r + 1, 2 * r + 1 + m), ax) - np.take(c, range(m), ax)) / (2 * r + 1)
    return a


# fur scatters light, so the shading on it is soft
good = ((light.sum(-1) > 1e-4) & (alpha > 0.3)).astype(np.float32)[..., None]
w = good
for _ in range(2):
    light, w = blur(light * good, 5), blur(w, 5)
    light = light / np.maximum(w, 0.02)
    good = np.ones_like(good)
    w = good
light = np.stack([np.asarray(Image.fromarray(light[..., i].astype(np.float32)).resize((cols, rows), Image.BICUBIC)) for i in range(3)], -1)
face = photo[..., 3] > 0.9
grey = light.mean(-1, keepdims=True)
light = grey + (light - grey) * 0.12  # the camera that took the photo already balanced its colours
rel = light / light[face].mean()
print("light on her, darkest to brightest:", np.percentile(rel[face], [2, 25, 50, 75, 98]).round(2))
lin = np.where(photo[..., :3] <= 0.04045, photo[..., :3] / 12.92, ((photo[..., :3] + 0.055) / 1.055) ** 2.4)
lin *= np.clip(rel, 0.05, 1.8) ** 0.6
s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-6) ** (1 / 2.4) - 0.055)
out = Image.fromarray((np.dstack([s, photo[..., 3:]]) * 255).clip(0, 255).astype(np.uint8), "RGBA")
p = ROOT / "public/station/tia.webp"
out.save(p, quality=90)
print(p.stat().st_size // 1024, "KB")

# her shadow on the seat: the light there with her, over the light without her
a, b = (blur(np.load(ROOT / f"station/out/shadow_{k}.npy").astype(np.float32).mean(-1), 4) for k in ("with", "without"))
r = np.clip(a / np.maximum(b, 1e-3), 0, 1)
r = np.clip((r - 0.04) / 0.92, 0, 1)
r[:64] = 1 - (1 - r[64]) * np.linspace(0, 1, 64)[:, None] ** 2  # this strip is under the seat's back
edge = np.minimum.reduce([np.arange(512), np.arange(512)[::-1]]) / 40
r = 1 - (1 - r) * np.clip(np.minimum(edge[None], edge[:, None]), 0, 1)
im = np.zeros((512, 512, 4), np.uint8)
im[..., 3] = ((1 - r ** 1.7) * 235).astype(np.uint8)
Image.fromarray(im, "RGBA").resize((384, 192)).save(ROOT / "public/station/tia_shadow.webp", quality=85)
print("shadow, deepest", round(float(r.min()), 2))
