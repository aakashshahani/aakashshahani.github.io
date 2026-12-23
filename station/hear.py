"""Does a speech recogniser hear the right words in the finished clips? python station/hear.py"""
import glob
import re
import sys
from pathlib import Path

sys.argv = [sys.argv[0], "-", "-", "-"]
src = (Path(__file__).parent / "voices.py").read_text(encoding="utf8")
ns = {}
exec(src[src.index("STOPS ="):src.index("def another")], ns)
from canto_tts import quality as q
from faster_whisper import WhisperModel

m = WhisperModel(q._resolve_cantonese_small(), device="cpu", compute_type="int8", cpu_threads=6)
clean = lambda s: re.sub(r"[^\w]", "", s)


def far(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]


for name, want in [(f"{k}.yue", v[0]) for k, v in ns["LINES"].items()] + [(f"say-{k}", v[0]) for k, v in ns["TALK"].items()]:
    seg, _ = m.transcribe(str(Path(__file__).parent.parent / "public/station/voice" / f"{name}.mp3"), language="zh", beam_size=5)
    got = "".join(s.text for s in seg)
    print(f"{far(clean(want), clean(got))}/{len(clean(want))}  {name:22} {want}  ->  {got}", flush=True)
