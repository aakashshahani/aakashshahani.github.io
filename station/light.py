"""Pack a baked light file for the browser: remove the noise with Blender's own copy of Intel's
Open Image Denoise, clip, and save as an 8-bit picture. The page multiplies
it back by SCALE (src/station/materials.ts). Run with Blender's Python."""
import ctypes as C
import os
import sys
from pathlib import Path

import bpy  # noqa: F401  (its folder holds the denoiser)
import numpy as np
from PIL import Image

HERE = Path(__file__).parent
SCALE = 2.5


def denoise(a):
    d = str(next(Path(p) / "bpy" for p in sys.path if (Path(p) / "bpy" / "OpenImageDenoise.dll").exists()))
    os.add_dll_directory(d)
    lib = C.CDLL(os.path.join(d, "OpenImageDenoise.dll"))
    for f in ("oidnNewDevice", "oidnNewFilter"):
        getattr(lib, f).restype = C.c_void_p
    dev = C.c_void_p(lib.oidnNewDevice(1))
    lib.oidnCommitDevice(dev)
    flt = C.c_void_p(lib.oidnNewFilter(dev, b"RT"))
    a = np.ascontiguousarray(a, np.float32)
    out = np.empty_like(a)
    h, w, _ = a.shape
    z = C.c_size_t
    for name, buf in ((b"color", a), (b"output", out)):
        lib.oidnSetSharedFilterImage(flt, name, buf.ctypes.data_as(C.c_void_p), 3, z(w), z(h), z(0), z(12), z(12 * w))
    lib.oidnSetFilterBool(flt, b"hdr", C.c_bool(True))
    lib.oidnCommitFilter(flt)
    lib.oidnExecuteFilter(flt)
    msg = C.c_char_p()
    if lib.oidnGetDeviceError(dev, C.byref(msg)):
        raise RuntimeError(msg.value)
    return out


name = sys.argv[1]
a = np.load(HERE / "out" / f"{name}_light.npy").astype(np.float32)
a = np.clip(denoise(a), 0, SCALE) / SCALE
s = np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)
s += np.random.default_rng(0).uniform(-0.5, 0.5, s.shape) / 255  # break up banding on the smooth walls
pub = HERE.parent / "public" / "station"
out = pub / f"{name}_light.webp"
Image.fromarray((np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, quality=92, method=6)
(pub / f"{name}.glb").write_bytes((HERE / "out" / f"{name}.glb").read_bytes())
lit = a[a > 0]
print(out.name, out.stat().st_size // 1024, "KB, light percentiles", np.percentile(lit, [5, 50, 95, 99.5]).round(3))
