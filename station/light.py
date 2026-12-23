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
    di, df = ImageDraw.Draw(ids), ImageDraw.Draw(facing)
    for k, mesh in enumerate(g["meshes"]):
        for prim in mesh["primitives"]:
            at = prim["attributes"]
            pos, nor, uv = read(at["POSITION"]), read(at["NORMAL"]), read(at["TEXCOORD_1"]) * size
            for tri in read(prim["indices"]).reshape(-1, 3):
                nn = nor[tri].mean(0)
                nn = nn / (np.linalg.norm(nn) + 1e-9)
                key = hash((k, *np.round(nn * 4).astype(int).tolist(), round(float(pos[tri[0]] @ nn) * 50)))
                c = tuple(60 + ((key >> s) & 255) * 195 // 255 for s in (3, 13, 23))
                q = [tuple(v) for v in uv[tri]]
                di.polygon(q, fill=c, outline=c)
                m = tuple(int(v) for v in nn * 127 + 128)
                df.polygon(q, fill=m, outline=m)
    return np.asarray(ids, np.float32) / 255, (np.asarray(facing, np.float32) - 128) / 127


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


name = sys.argv[1]
a = np.load(HERE / "out" / f"{name}_light.npy").astype(np.float32)
a = np.clip(denoise(a, *guide(HERE / "out" / f"{name}.glb", a.shape[0])), 0, SCALE) / SCALE
s = np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)
s += np.random.default_rng(0).uniform(-0.5, 0.5, s.shape) / 255  # break up banding on the smooth walls
pub = HERE.parent / "public" / "station"
out = pub / f"{name}_light.webp"
Image.fromarray((np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, quality=92, method=6)
(pub / f"{name}.glb").write_bytes((HERE / "out" / f"{name}.glb").read_bytes())
lit = a[a > 0]
print(out.name, out.stat().st_size // 1024, "KB, light percentiles", np.percentile(lit, [5, 50, 95, 99.5]).round(3))
