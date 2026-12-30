"""Fetch only the letters the station uses, so three fonts cost a few tens of kilobytes."""
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).parent.parent
OUT = ROOT / "public" / "station" / "fonts"
OUT.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36"}
src = "".join(p.read_text(encoding="utf8") for p in (ROOT / "src" / "station").rglob("*.ts*"))
cjk = "".join(sorted({c for c in src if "\u3000" <= c <= "\u9fff" or "\uff00" <= c <= "\uffef"}))
latin = "".join(chr(c) for c in range(32, 127)) + "·×–’“”°→←↑↓±é−¥£€"


def get(name, family, text):
    q = "https://fonts.googleapis.com/css2?family=" + family + "&text=" + urllib.parse.quote(text)
    css = urllib.request.urlopen(urllib.request.Request(q, headers=UA), timeout=30).read().decode()
    urls = re.findall(r"url\((https://[^)]+)\)", css)
    assert len(urls) == 1, (name, len(urls))
    data = urllib.request.urlopen(urllib.request.Request(urls[0], headers=UA), timeout=30).read()
    (OUT / f"{name}.woff2").write_bytes(data)
    print(name, len(data) // 1024, "KB")


get("song", "Noto+Serif+HK:wght@700", cjk + "0123456789")
get("sans", "Source+Sans+3:wght@400..700", latin)
print(len(cjk), "Chinese characters")
