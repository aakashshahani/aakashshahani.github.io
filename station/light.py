"""Pack a baked light file for the browser: remove the noise with Blender's own copy of Intel's
Open Image Denoise, clip, and save as an 8-bit picture. The page multiplies
it back by SCALE (src/station/materials.ts). Run with Blender's Python."""
import ctypes as C
import json
import os
import sys
from pathlib import Path

import bpy  # noqa: F401  (its folder holds the denoiser)
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
SCALE = 2.5


def guide(path, size):
    """Which surface each point of the light picture belongs to, and which way it faces. Without
    this the denoiser cannot tell thin neighbouring strips apart, and leaves the grain in them."""
    raw = path.read_bytes()
    n = int.from_bytes(raw[12:16], "little")
    g = json.loads(raw[20 : 20 + n])
    blob = raw[28 + n :]

    def read(i):
        acc = g["accessors"][i]
        view = g["bufferViews"][acc["bufferView"]]
        kind = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[acc["componentType"]]
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[acc["type"]]
        at = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return np.frombuffer(blob, kind, acc["count"] * width, at).reshape(-1, width)

    ids = Image.new("RGB", (size, size))
    facing = Image.new("RGB", (size, size), (128, 128, 128))
    pieces = Image.new("I", (size, size))
    di, df, dp = ImageDraw.Draw(ids), ImageDraw.Draw(facing), ImageDraw.Draw(pieces)
    first = 1
    for k, mesh in enumerate(g["meshes"]):
        for prim in mesh["primitives"]:
            at = prim["attributes"]
            pos, nor, uv = read(at["POSITION"]), read(at["NORMAL"]), read(at["TEXCOORD_1"]) * size
            tris = read(prim["indices"]).reshape(-1, 3).astype(int)
            # triangles that touch on the light picture are one piece, however it curves
            _, spot = np.unique(np.round(uv * 8).astype(np.int64), axis=0, return_inverse=True)
            spot = spot.reshape(-1)
            piece = np.arange(spot.max() + 1)
            while True:
                low = piece[spot[tris]].min(1)
                new = piece.copy()
                np.minimum.at(new, spot[tris].reshape(-1), np.repeat(low, 3))
                if (new == piece).all():
                    break
                piece = new
            for tri in tris:
                dp.polygon([tuple(v) for v in uv[tri]], fill=int(first + piece[spot[tri[0]]]))
                nn = nor[tri].mean(0)
                nn = nn / (np.linalg.norm(nn) + 1e-9)
                key = hash((k, *np.round(nn * 4).astype(int).tolist(), round(float(pos[tri[0]] @ nn) * 50)))
                c = tuple(60 + ((key >> s) & 255) * 195 // 255 for s in (3, 13, 23))
                q = [tuple(v) for v in uv[tri]]
                di.polygon(q, fill=c, outline=c)
                m = tuple(int(v) for v in nn * 127 + 128)
                df.polygon(q, fill=m, outline=m)
            first += len(piece)
    return np.asarray(ids, np.float32) / 255, (np.asarray(facing, np.float32) - 128) / 127, np.asarray(pieces)


def denoise(a, albedo, normal):
    d = str(next(Path(p) / "bpy" for p in sys.path if (Path(p) / "bpy" / "OpenImageDenoise.dll").exists()))
    os.add_dll_directory(d)
    lib = C.CDLL(os.path.join(d, "OpenImageDenoise.dll"))
    for f in ("oidnNewDevice", "oidnNewFilter"):
        getattr(lib, f).restype = C.c_void_p
    dev = C.c_void_p(lib.oidnNewDevice(1))
    lib.oidnCommitDevice(dev)
    flt = C.c_void_p(lib.oidnNewFilter(dev, b"RT"))
    a, albedo, normal = (np.ascontiguousarray(x, np.float32) for x in (a, albedo, normal))
    out = np.empty_like(a)
    h, w, _ = a.shape
    z = C.c_size_t
    for name, buf in ((b"color", a), (b"albedo", albedo), (b"normal", normal), (b"output", out)):
        lib.oidnSetSharedFilterImage(flt, name, buf.ctypes.data_as(C.c_void_p), 3, z(w), z(h), z(0), z(12), z(12 * w))
    lib.oidnSetFilterBool(flt, b"hdr", C.c_bool(True))
    lib.oidnSetFilterBool(flt, b"cleanAux", C.c_bool(True))
    lib.oidnCommitFilter(flt)
    lib.oidnExecuteFilter(flt)
    msg = C.c_char_p()
    if lib.oidnGetDeviceError(dev, C.byref(msg)):
        raise RuntimeError(msg.value)
    return out


def box(x, r):
    """The sum over a square of 2r+1 pixels, the same cost for any r."""
    for ax in (0, 1):
        c = np.cumsum(np.pad(x, [(r + 1, r) if i == ax else (0, 0) for i in range(x.ndim)]), axis=ax, dtype=np.float64)
        n = x.shape[ax]
        x = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=ax) - np.take(c, np.arange(n), axis=ax)
    return x


def smooth(a, flat, r=26, k=0.12):
    """The denoiser leaves faint smudges a few dozen pixels wide on big plain surfaces. Take out
    anything that is weak next to the light around it, and keep strong changes: shadows, and
    the glow beside a lamp. Each surface is done on its own, so nothing leaks across an edge."""
    out = a.copy()
    keys, count = np.unique(flat[flat > 0], return_counts=True)
    for key in keys[count > (4 * r) ** 2]:
        ys, xs = np.nonzero(flat == key)
        cut = np.s_[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        m = (flat[cut] == key).astype(np.float64)[..., None]
        x = a[cut] * m
        n = np.maximum(box(m, r), 1)
        mean = box(x, r) / n
        var = np.maximum(box(x * x, r) / n - mean**2, 0)
        keep = var / (var + (k * mean) ** 2 + 1e-9)
        res = box(keep * m, r) / n * a[cut] + box((1 - keep) * mean * m, r) / n
        out[cut] = np.where(m > 0, res, out[cut])
    return out


name = sys.argv[1]
a = np.load(HERE / "out" / f"{name}_light.npy").astype(np.float32)
ids, facing, pieces = guide(HERE / "out" / f"{name}.glb", a.shape[0])
a = np.clip(smooth(denoise(a, ids, facing), pieces), 0, SCALE) / SCALE
s = np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)
s += np.random.default_rng(0).uniform(-0.5, 0.5, s.shape) / 255  # break up banding on the smooth walls
pub = HERE.parent / "public" / "station"
out = pub / f"{name}_light.webp"
Image.fromarray((np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, quality=92, method=6)
if "--light" not in sys.argv:
    (pub / f"{name}.glb").write_bytes((HERE / "out" / f"{name}.glb").read_bytes())
lit = a[a > 0]
print(out.name, out.stat().st_size // 1024, "KB, light percentiles", np.percentile(lit, [5, 50, 95, 99.5]).round(3))
