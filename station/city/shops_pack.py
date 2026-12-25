"""The pictures of shops.py on one sheet, as the wall shader reads them (SHEET in src/station/city/shops.ts):
    python station/city/shops_pack.py <folder of pictures> <ktx program>    -> public/city/shops.ktx2"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

RAW, HERE = Path(sys.argv[1]), Path(__file__).resolve().parents[2]
SHEET = np.zeros((4096, 4096, 4), np.uint8)
PLACES = {"room": (1024, 440, 0, 4, 16), "window": (512, 540, 1760, 8, 16), "mid": (682, 288, 2840, 6, 16), "body": (128, 392, 3704, 32, 32)}
# darker shops, where only the cases are lit
DIM = {3: 0.45, 9: 0.5, 10: 0.7, 7: 0.85, 6: 0.85, 12: 0.9}


def spread(c, a):
    """colour runs on beyond the edge of a thing, or its edge gets a dark rim when the picture is made smaller"""
    c, a = c * a, a.copy(); out, have = c.copy(), a.copy()
    for k in (1, 2, 4, 8, 16, 32):
        for ax in (0, 1): c = (np.roll(c, k, ax) + c * 2 + np.roll(c, -k, ax)) / 4; a = (np.roll(a, k, ax) + a * 2 + np.roll(a, -k, ax)) / 4
        out, have = np.where(have > 0.02, out, c), np.where(have > 0.02, have, a)
    return out / np.maximum(have, 1e-4)


for name, (w, h, top, across, n) in PLACES.items():
    for i in range(n):
        f = RAW / f"{name}{i}.npy"
        if not f.exists(): print("missing", f.name); continue
        p = np.load(f).astype(np.float32); a = np.clip(p[..., 3:], 0, 1); c = np.maximum(p[..., :3], 0) / np.maximum(a, 0.02)
        if name == "body": g = 1.2
        else: l = c.mean(-1)[a[..., 0] > 0.9]; g = (0.30 if name == "room" else 0.22) * DIM.get(i, 1) / np.percentile(l, 72)
        c = c * g; c = np.where(c < 0.55, c, 0.55 + 0.45 * (1 - np.exp(-(c - 0.55) / 0.45)))
        if name != "room": c = spread(c, a)
        else: a = np.ones_like(a)
        c = np.where(c < 0.0031308, 12.92 * c, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055); x, y = i % across * w, top + i // across * h
        SHEET[y:y + h, x:x + w] = np.clip(np.concatenate([c, a], -1) * 255 + 0.5, 0, 255).astype(np.uint8)
Image.fromarray(SHEET).save(RAW / "sheet.png"); out = HERE / "public/city/shops.ktx2"
subprocess.run([sys.argv[2], "create", "--format", "R8G8B8A8_SRGB", "--assign-tf", "srgb", "--assign-primaries", "bt709", "--encode", "basis-lz", "--clevel", "2", "--qlevel", "128", "--threads", "4", "--generate-mipmap", str(RAW / "sheet.png"), str(out)], check=True)
print(out, out.stat().st_size // 1024, "KB")
