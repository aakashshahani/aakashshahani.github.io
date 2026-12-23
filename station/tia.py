"""Tia, from a photo: cut her out, and work out how far each part of her was from the camera. The
photo stays on this computer; only the finished cut-out is published.

    python station/tia.py <photo> <depth-anything-v2-small.onnx>
"""
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image
from rembg import new_session, remove

OUT = Path(__file__).parent / "out"
photo = Image.open(sys.argv[1]).convert("RGB")
k = photo.width / 923
crop = photo.crop([int(v * k) for v in (120, 900, 760, 1420)])
w, h = crop.size
cut = OUT / "tia_cut.png"
if not cut.exists():
    remove(crop, session=new_session("birefnet-general-lite")).save(cut)
a = np.asarray(Image.open(cut), np.float32) / 255
alpha = np.clip((a[..., 3] - 0.08) / 0.86, 0, 1)

# distance, from a small open model, with the floor still in the picture
s = 518
x = (np.asarray(crop.resize((s, s), Image.BICUBIC), np.float32) / 255 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
net = ort.InferenceSession(sys.argv[2], providers=["CPUExecutionProvider"])
d = net.run(None, {net.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze().astype(np.float32)
d = np.asarray(Image.fromarray(d).resize((w, h), Image.BICUBIC))


def blur(z, r):
    z = z.astype(np.float64)
    for ax in (0, 1):
        pad = [(0, 0)] * z.ndim
        pad[ax] = (r + 1, r)
        c = np.cumsum(np.pad(z, pad, mode="edge"), ax)
        n = z.shape[ax]
        z = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, range(n), ax)) / (2 * r + 1)
    return z


def spread(z, inside):
    """Carry the values inside the outline outwards, so its soft edge has something to stand on."""
    z = z if z.ndim == 3 else z[..., None]
    m = inside.astype(np.float64)[..., None]
    out, have = z * m, m.copy()
    for r in (2, 4, 8, 16, 32, 64):
        c, n = blur(z * m, r), blur(m, r)
        use = (have < 0.5) & (n > 0.01)
        out = np.where(use, c / np.maximum(n, 1e-6), out)
        have = np.where(use, 1, have)
    return out


depth = blur(spread(d, alpha > 0.85)[..., 0], 3)
rgb = np.where(alpha[..., None] > 0.9, a[..., :3], spread(a[..., :3], alpha > 0.9))
Image.fromarray((np.dstack([rgb, alpha]) * 255).clip(0, 255).astype(np.uint8), "RGBA").save(OUT / "tia_clean.png")
np.savez_compressed(OUT / "tia_relief.npz", depth=depth.astype(np.float32), alpha=alpha.astype(np.float32))
for name, (px, py) in {"front paw": (620, 530), "back foot": (300, 395), "tail": (180, 300), "nose": (580, 266), "back": (370, 230), "brow": (575, 200)}.items():
    print(name, round(float(depth[py, px]), 3))
z = (depth - depth[alpha > 0.5].min()) / np.ptp(depth[alpha > 0.5])
Image.fromarray((np.clip(z, 0, 1) * alpha * 255).astype(np.uint8)).save(OUT / "tia_depth.png")
