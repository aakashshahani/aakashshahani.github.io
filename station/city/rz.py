"""Reads single files out of a zip on a server, without downloading the zip.

The map sheets are zips of hundreds of megabytes. This asks for the list at the end of one, then for the parts it wants.

sheets.json, next to where it is run (or named by SHEETS), says where the sheets are. It is not in the repository:
the links come from the Lands Department's download page and carry a key. Each entry looks like
  "11-SW-5A": {"Format_glTF": "https://...zip?key=...", "Format_3D_Tiles": "https://...zip?key=..."}
"""
import json
import os
import struct
import sys
import time
import urllib.request
import zlib

KIND = {'gltf': 'Format_glTF', 'tiles': 'Format_3D_Tiles'}
AGENT = {'User-Agent': 'Mozilla/5.0'}
WIDE, MANY = 0xFFFFFFFF, 0xFFFF  # "too big for this field": the number is in the zip64 part


def link(sheet, kind):
    path = os.environ.get('SHEETS', 'sheets.json')
    if not os.path.exists(path):
        sys.exit(f'{path} is missing: see the top of rz.py')
    with open(path, encoding='utf8') as f:
        return json.load(f)[sheet][KIND[kind]]


def part(url, a, b, tries=4):
    """Bytes a to b, both included."""
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={**AGENT, 'Range': f'bytes={a}-{b}'}), timeout=90) as x:
                d = x.read(b - a + 2)  # a server that ignores the range would send all of it
            if len(d) == b - a + 1:
                return d
        except OSError:
            pass
        time.sleep(2 + 3 * i)
    raise RuntimeError(f'no answer for bytes {a} to {b}')


def size(url):
    with urllib.request.urlopen(urllib.request.Request(url, method='HEAD', headers=AGENT), timeout=60) as x:
        return int(x.headers['Content-Length'])


def contents(d):
    """The zip's own list: [name, how it is packed, packed size, size, where it starts]"""
    out, p = [], 0
    while d[p:p + 4] == b'PK\x01\x02':
        how, = struct.unpack('<H', d[p + 10:p + 12])
        packed, full, n, x, c = struct.unpack('<IIHHH', d[p + 20:p + 34])
        at, = struct.unpack('<I', d[p + 42:p + 46])
        name, extra, q = d[p + 46:p + 46 + n].decode('utf8', 'replace'), d[p + 46 + n:p + 46 + n + x], 0
        while q + 4 <= len(extra):
            tag, l = struct.unpack('<HH', extra[q:q + 4])
            if tag == 1:
                wide = iter(struct.unpack(f'<{l // 8}Q', extra[q + 4:q + 4 + l // 8 * 8]))
                full, packed, at = [next(wide) if v == WIDE else v for v in (full, packed, at)]
            q += 4 + l
        out.append([name, how, packed, full, at])
        p += 46 + n + x + c
    return out


def listing(sheet, kind):
    kept = f'lists/{sheet}.{kind}.json'
    if os.path.exists(kept):
        with open(kept, encoding='utf8') as f:
            return json.load(f)
    url = link(sheet, kind)
    n = size(url)
    end = part(url, max(0, n - 66000), n - 1)
    i = end.rfind(b'PK\x05\x06')
    if i < 0:
        raise RuntimeError(f'{sheet} is not a zip')
    count, length, at = struct.unpack('<HII', end[i + 10:i + 20])
    if at == WIDE or count == MANY:
        there, = struct.unpack('<Q', end[(j := end.rfind(b'PK\x06\x07')) + 8:j + 16])
        length, at = struct.unpack('<QQ', part(url, there, there + 55)[40:56])
    out = contents(part(url, at, at + length - 1))
    os.makedirs('lists', exist_ok=True)
    with open(kept, 'w', encoding='utf8') as f:
        json.dump(out, f)
    return out


def fetch(sheet, kind, entry):
    _, how, packed, _, at = entry
    url = link(sheet, kind)
    n, x = struct.unpack('<HH', part(url, at, at + 29)[26:30])
    if not packed:
        return b''
    d = part(url, at + 30 + n + x, at + 29 + n + x + packed)
    return zlib.decompress(d, -15) if how == 8 else d
