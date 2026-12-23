"""Cut Tia out of a photo. The photo itself stays on this computer; only the cut-out is published."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove

src = Image.open(sys.argv[1]).convert("RGB").crop((0, 396, 945, 1648))
model = sys.argv[2] if len(sys.argv) > 2 else "isnet-general-use"
cut = remove(src, session=new_session(model), alpha_matting=True, alpha_matting_foreground_threshold=235, alpha_matting_background_threshold=15, alpha_matting_erode_size=12)
out = Path(sys.argv[3])
bg = Image.new("RGB", cut.size, (150, 40, 34))
bg.paste(cut, (0, 0), cut)
cut.save(out / "tia_cut.png")
bg.save(out / "tia_check.png")
print(cut.size, np.asarray(cut)[..., 3].mean() / 255)
