"""The shapes that the front page's bars take, each made from the data of the project it stands for.

    python scripts/shapes.py <folder of the projects> <folder with raw data> [names...]

Writes public/stage/<name>.bin.gz. In a file: u32 count, then for each bar its middle (3 x i16, 1/8192 of a unit), its
half sizes (3 x u8, half an eighth-octave step, 0 = none), its colour (3 x u8), its group (u8) and, when flagged, its
turn (4 x i8, a quaternion). Every number is stored as the difference to the bar before, all of a kind together, which packs well.
Where the data comes from is said beside each function and, for visitors, in src/stage/shapes.ts.
"""
import base64, csv, gzip, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
P, RAW = Path(sys.argv[1]), Path(sys.argv[2])
MOST = 40000
WINE, BONE, RED, ICE = (0x8E, 0x25, 0x3A), (0xF4, 0xEC, 0xE6), (0xF0, 0x51, 0x2F), (0xA9, 0xD8, 0xE2)
ROSE, DEEP = (0xD9, 0xA0, 0x98), (0x4C, 0x9F, 0xB4)
FLOOR = -0.52  # the street under the truck, in the scene's own units
rng = np.random.default_rng(7)


def mix(a, b, t):
    t = np.clip(np.asarray(t, float), 0, 1)[..., None]
    return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t


def write(name, pos, half, rgb, group=None, turn=None):
    n = len(pos)
    assert n <= MOST, (name, n)
    pos, half, rgb = np.asarray(pos, float), np.broadcast_to(np.asarray(half, float), (n, 3)), np.broadcast_to(np.asarray(rgb, float), (n, 3))
    assert abs(pos).max() < 4, (name, abs(pos).max())
    q = np.round(pos * 8192).astype(np.int16)
    s = np.where(half > 1e-5, np.clip(np.round(16 * np.log2(np.maximum(half, 1e-9)) + 208), 1, 255), 0).astype(np.uint8)
    kinds = [q[:, i].astype(np.uint16) for i in range(3)]
    out = [struct.pack('<II', n, 1 if turn is not None else 0)]
    for k in kinds:
        d = np.diff(k.astype(np.int32), prepend=0).astype(np.uint16)
        out += [(d & 255).astype(np.uint8).tobytes(), (d >> 8).astype(np.uint8).tobytes()]
    small = [*s.T, *np.clip(np.round(rgb), 0, 255).astype(np.uint8).T, np.zeros(n, np.uint8) if group is None else np.asarray(group, np.uint8)]
    if turn is not None:
        small += [*np.round(np.asarray(turn) * 127).astype(np.int8).view(np.uint8).T]
    for k in small:
        out.append(np.diff(k.astype(np.int16), prepend=0).astype(np.uint8).tobytes())
    raw = b''.join(out)
    f = ROOT / 'public/stage' / f'{name}.bin.gz'
    f.write_bytes(gzip.compress(raw, 9, mtime=0))
    print(f'{name}: {n} bars, {f.stat().st_size / 1024:.0f} KB, x {pos[:, 0].min():.2f}..{pos[:, 0].max():.2f} y {pos[:, 1].min():.2f}..{pos[:, 1].max():.2f} z {pos[:, 2].min():.2f}..{pos[:, 2].max():.2f}')


def stand(x, z, h, wx, wz=None, base=0.0):
    """Bars that stand on the ground: middles and half sizes."""
    h = np.maximum(h, 0.004)
    return np.stack([x, base + h / 2, z], 1), np.stack([np.full(len(x), wx), h / 2, np.full(len(x), wz or wx)], 1)


def turn_to(n, up=(0, 1, 0)):
    """The turn that brings `up` to each of the directions n."""
    n = n / np.linalg.norm(n, axis=1, keepdims=True)
    u = np.asarray(up, float)
    q = np.concatenate([1 + (n @ u)[:, None], np.cross(np.broadcast_to(u, n.shape), n)], 1)
    q[np.linalg.norm(q, axis=1) < 1e-6] = (0, 1, 0, 0)
    q /= np.linalg.norm(q, axis=1, keepdims=True)
    return q[:, [1, 2, 3, 0]]


def frames(t, u):
    """Turns whose x is t and whose y is close to u."""
    t = t / np.linalg.norm(t, axis=1, keepdims=True)
    u = u - (u * t).sum(1, keepdims=True) * t
    u = u / np.linalg.norm(u, axis=1, keepdims=True)
    w = np.cross(t, u)
    m = np.stack([t, u, w], 2)
    from scipy.spatial.transform import Rotation
    return Rotation.from_matrix(m).as_quat()


def note(name, **numbers):
    """What the controls on a project's page say beside its shape: src/stage/numbers.json."""
    f = ROOT / 'src/stage/numbers.json'
    d = json.loads(f.read_text()) if f.exists() else {}
    d[name] = numbers
    f.write_text(json.dumps(dict(sorted(d.items())), separators=(',', ':')).replace('},"', '},\n"') + '\n')


def globe():
    """Land from the site's map of the Earth, heights from NASA's Black Marble (city light at night), both public domain."""
    n = MOST
    i = np.arange(n) + 0.5
    y = 1 - 2 * i / n
    lng = (i * np.pi * (3 - np.sqrt(5))) % (2 * np.pi) - np.pi
    lat = np.arcsin(y)
    r = np.cos(lat)
    d = np.stack([r * np.sin(lng), y, r * np.cos(lng)], 1)
    land = np.asarray(Image.open(ROOT / 'scripts/source/land.webp').convert('L').resize((1024, 512), Image.BOX), float) / 255
    night = np.asarray(Image.open(ROOT / 'scripts/source/earth-night.jpg').convert('RGB').resize((1024, 512), Image.BOX), float) / 255
    warm = np.clip(night[..., 0] - 0.06 - np.maximum(0, night[..., 2] - night[..., 0]), 0, 1)
    a, b = np.clip((0.5 - lat / np.pi) * 512, 0, 511).astype(int), np.clip((lng / 2 / np.pi + 0.5) * 1024, 0, 1023).astype(int)
    on, light = land[a, b] > 0.19, warm[a, b]
    light = np.clip(light / 0.75, 0, 1) * on
    h = np.where(on, 0.03 + 0.16 * light ** 0.9, 0.008)
    w = np.sqrt(4 * np.pi / n) * 0.43
    rgb = np.where(on[:, None], mix(BONE, RED, np.clip(light * 2.6 - 0.25, 0, 1)), WINE)
    order = np.argsort(np.round(lat, 1) * 100 + lng)
    pos, half = d * (0.94 + h / 2)[:, None], np.stack([np.full(n, w), h / 2, np.full(n, w)], 1)
    pos[:, 1] += 1.0
    write('globe', pos[order], half[order], rgb[order], on[order], turn_to(d)[order])


def tickforge():
    """AMD's order book on Nasdaq, January 30, 2019, as tickforge rebuilt it from the ITCH file (itch_replay --export)."""
    b = gzip.decompress((RAW / 'AMD.tfr.gz').read_bytes())
    _, ver, win, step, frames_, prints = struct.unpack('<6I', b[:24])
    size = 16 + win + 160
    f = np.frombuffer(b, np.uint8, frames_ * size, 40).reshape(frames_, size)
    head = f[:, :16].copy().view('<u4')
    bid, ask, lo = head[:, 1] / 1e4, head[:, 2] / 1e4, head[:, 3].copy().view('<i4')
    print('tickforge: step', step, 'ms, prices', bid[bid > 0].min(), ask.max())
    a, nt, rows = 20, 230, 70
    mid = np.round((bid[a:a + nt] + ask[a:a + nt]) / 2 * 100)
    low = int(np.median(mid)) - rows // 2
    lots = np.zeros((nt, rows))
    for t in range(nt):
        k = low + np.arange(rows) - lo[a + t]
        ok = (k >= 0) & (k < win)
        lots[t, ok] = 2 ** (f[a + t, 16 + k[ok]] / 24.0) - 1
    price = low + np.arange(rows)
    T, R = np.meshgrid(np.arange(nt), np.arange(rows), indexing='ij')
    buy = price[R] / 100 <= bid[a:a + nt][T] + 0.001
    h = 0.36 * np.clip(lots / np.quantile(lots[lots > 0], 0.985), 0, 1.3) ** 0.7
    w = 2.9 / nt
    x, z = (T + 0.5) * w - 1.45, (rows / 2 - R - 0.5) * 0.026
    c = np.where(buy[..., None], mix(DEEP, (0xE8, 0xF7, 0xFA), h * 1.7), mix((0xB8, 0x2C, 0x2A), (0xFF, 0xC2, 0xA0), h * 1.7))
    keep = lots.ravel() > 0
    pos, half = stand(x.ravel()[keep], z.ravel()[keep], h.ravel()[keep], w * 0.46, 0.026 * 0.44)
    write('tickforge', pos, half, c.reshape(-1, 3)[keep], T.ravel()[keep])  # group: which half second
    note('tickforge', start=int(struct.unpack('<Q', b[32:40])[0] / 1e6) + a * step, step=step, bid=[round(float(v), 2) for v in bid[a:a + nt]], ask=[round(float(v), 2) for v in ask[a:a + nt]])
    print('  from', (struct.unpack('<Q', b[32:40])[0] / 1e9 + a * step / 1000) / 3600, 'h for', nt * step / 60000, 'min; prices', low / 100, (low + rows) / 100)


def highwater():
    """Hurricane Idalia (2023) in Tampa Bay: the highest water in each cell of the scored run, from highwater's repository."""
    z = np.fromfile(P / 'highwater/data/out/web/bay.bin', np.float32).reshape(4, 672, 438)[0]
    top = np.frombuffer(base64.b64decode(json.loads((P / 'highwater/validate/out/hindcast_gpu_idalia-2023_bay.json').read_text())['etaMax']), np.float32).reshape(672, 438)
    k = 3
    z, top = z[: 672 // k * k, : 438 // k * k], top[: 672 // k * k, : 438 // k * k]
    cell = lambda a: a.reshape(a.shape[0] // k, k, a.shape[1] // k, k).mean((1, 3))
    wet = cell((top - z > 0.05).astype(float)) > 0.5
    flood = cell(((top - z > 0.05) & (z > 0.3)).astype(float)) > 0.4
    level = np.nan_to_num(np.nanmean(np.where(top - z > 0.05, top, np.nan).reshape(224, k, 146, k), axis=(1, 3)))
    ground = cell(z)
    print('highwater: highest water', np.nanmax(level[wet]), 'median', np.median(level[wet]))
    ny, nx = wet.shape
    J, I = np.mgrid[0:ny, 0:nx]
    s = 2.55 / ny
    x, zz = (I - nx / 2 + 0.5) * s, (ny / 2 - J - 0.5) * s
    lo, hi = np.quantile(level[wet], 0.02), np.quantile(level[wet], 0.998)
    t = np.clip((level - lo) / (hi - lo), 0, 1)
    h = np.where(wet, 0.05 + 0.34 * t, 0.1 + 0.012 * np.clip(ground, 0, 30))
    c = np.where(wet[..., None], mix((0x2F, 0x7E, 0x96), (0xE4, 0xF6, 0xF9), t), mix(BONE, ROSE, np.clip(ground / 30, 0, 1)))
    c = np.where((flood & wet)[..., None], RED, c)
    pos, half = stand(x.ravel(), zz.ravel(), h.ravel(), s * 0.46)
    write('highwater', pos, half, c.reshape(-1, 3), (wet * 1 + (flood & wet)).ravel())  # group: 0 land, 1 sea, 2 land under water
    note('highwater', top=round(float(np.nanmax(level[wet])), 2), half=round(float(np.median(level[wet])), 2))


def splatforge():
    """The Truck scene as splatforge trained it (scene.sfg.gz of the live site): its own splats, their size, turn and colour."""
    b = gzip.decompress((RAW / 'truck.sfg.gz').read_bytes())
    _, n, chunks, deg, k = struct.unpack('<5I', b[4:24])
    cb = k * 45 * 2
    at = 24 + cb + -cb % 4
    c = np.frombuffer(b, np.uint8, chunks * (72 + 256 * 20), at).reshape(chunks, -1)
    r = c[:, :72].copy().view('<f4').astype(np.float32).reshape(chunks, 1, 6, 3)
    w = c[:, 72:].copy().view('<u4').reshape(chunks, 256, 5)
    three = lambda i, sh, m: np.stack([w[..., i] >> s & m for s in sh], -1).astype(np.float32) / m
    p = np.stack([w[..., 1] & 65535, w[..., 1] >> 16, w[..., 2] & 65535], -1).astype(np.float32) / 65535
    pos = (r[:, :, 0] + p * (r[:, :, 1] - r[:, :, 0])).reshape(-1, 3)
    half = np.exp(r[:, :, 2] + three(3, (0, 8, 16), 255) * (r[:, :, 3] - r[:, :, 2])).reshape(-1, 3)
    rgb = (r[:, :, 4] + three(4, (0, 8, 16), 255) * (r[:, :, 5] - r[:, :, 4])).reshape(-1, 3)
    solid = (w[..., 3] >> 24).reshape(-1) / 255
    word = w[..., 0].reshape(-1)
    cam = json.loads((RAW / 'truck.json').read_text())
    R, t = np.array([c['R'] for c in cam['cameras']]).reshape(-1, 3, 3), np.array([c['t'] for c in cam['cameras']])
    eye, look = -np.einsum('nji,nj->ni', R, t), R[:, 2]
    # the point that the photographer walked round
    A = np.eye(3)[None] - look[:, :, None] * look[:, None, :]
    hub = np.linalg.solve(A.sum(0), np.einsum('nij,nj->i', A, eye))
    up = np.array(cam['up']); up /= np.linalg.norm(up)
    x = np.cross(up, [0, 0, 1.0]); x /= np.linalg.norm(x)
    F = np.stack([x, up, np.cross(x, up)])
    # the street falls a little along the truck, and the truck stands a little askew to the hub
    def about(axis, a):
        i, j = [(1, 2), (2, 0), (0, 1)][axis]
        m = np.eye(3); m[i, i] = m[j, j] = np.cos(a); m[i, j], m[j, i] = -np.sin(a), np.sin(a)
        return m
    F = about(1, -0.063) @ about(2, 0.0587) @ F
    q = (pos - hub) @ F.T
    box = (q[:, 0] > -2.5) & (q[:, 0] < 2.95) & (q[:, 2] > -0.98) & (q[:, 2] < 1.32) & (q[:, 1] > FLOOR + 0.03) & (q[:, 1] < FLOOR + 2.02)
    keep = np.nonzero(box & (solid > 0.35) & (half.max(1) < 0.2))[0]
    # nothing that hangs in the air by itself
    from scipy.spatial import cKDTree
    near = cKDTree(q[keep]).query(q[keep], 60)[0][:, -1]
    keep = keep[near < 0.11 + 3 * half[keep].max(1)]
    # the ones that cover most, but fine ones too: of every small cube the largest few
    h = np.sort(half[keep], 1)
    cover = h[:, 2] * h[:, 1] * solid[keep]
    cube = (np.floor(q[keep] / 0.05).astype(int) + 200) @ [1, 400, 160000]
    order = np.argsort(-cover)
    rank = np.empty(len(keep), int)
    o2 = order[np.argsort(cube[order], kind='stable')]
    first = np.concatenate([[True], np.diff(cube[o2]) != 0])
    rank[o2] = np.arange(len(o2)) - np.maximum.accumulate(np.where(first, np.arange(len(o2)), 0))
    keep = keep[np.lexsort((-cover, rank))[:MOST]]
    size = np.sort(half[keep], 1)[:, 1:].prod(1)
    big_first = np.argsort(np.argsort(-size))
    word = word[keep]
    # the format keeps the three smallest parts of (w, x, y, z)
    v = (np.stack([word >> 20 & 1023, word >> 10 & 1023, word & 1023], 1) / 1023 - 0.5) * np.sqrt(2)
    quat, big = np.zeros((len(keep), 4)), (word >> 30).astype(int)
    for i in range(4):
        m = big == i
        cols = [c for c in range(4) if c != i]
        quat[np.ix_(m, cols)] = v[m]
        quat[m, i] = np.sqrt(np.clip(1 - (v[m] ** 2).sum(1), 0, 1))
    from scipy.spatial.transform import Rotation as Rot
    turn = (Rot.from_matrix(F) * Rot.from_quat(quat[:, [1, 2, 3, 0]])).as_quat()
    k = 1.36 / 2.8
    p = (q[keep] - [0.16, FLOOR, 0.17]) * k
    print('splatforge:', int(box.sum()), 'splats in the truck,', len(keep), 'taken')
    col = np.clip(rgb[keep], 0, 1)
    col = 255 * np.clip((col - 0.02) * 1.12, 0, 1)
    s_ = np.clip(half[keep] * 1.6 * k, 0.0022, 0.075)
    o = np.lexsort((np.round(p[:, 1], 1), np.round(p[:, 0], 1)))
    write('splatforge', p[o], s_[o], col[o], (big_first * 100 // len(keep))[o], turn[o])  # group: the largest first, in hundredths


def scholarlens():
    """A ScholarLens library: 12 papers, the 110 claims found in them and the pairs of claims that were judged. No text of it is used."""
    import sqlite3
    c = sqlite3.connect(f'file:{(P / "scholarlens/scholarlens/scholarlens.db").as_posix()}?mode=ro', uri=True)
    papers = [r[0] for r in c.execute('select id from papers')]
    claims = {}
    for i, p in c.execute('select id, paper_id from claims'):
        claims.setdefault(p, []).append(i)
    rel = c.execute('select claim_lo, claim_hi, relationship from relationships').fetchall()
    papers.sort(key=lambda p: -len(claims.get(p, [])))
    print('scholarlens:', len(papers), 'papers,', sum(map(len, claims.values())), 'claims', [len(claims.get(p, [])) for p in papers])
    pos, half, rgb, turn, where, grp = [], [], [], [], {}, []
    W, H = 0.46, 0.66
    for k, p in enumerate(papers):
        a = 2 * np.pi * k / len(papers)
        mid, out, side = np.array([np.sin(a) * 1.12, 0.0, np.cos(a) * 1.12]), np.array([np.sin(a), 0, np.cos(a)]), np.array([np.cos(a), 0, -np.sin(a)])
        q = [0, np.sin(a / 2), 0, np.cos(a / 2)]
        nx, ny = 30, 42
        i, j = np.meshgrid(np.arange(nx), np.arange(ny), indexing='ij')
        u, v = (i.ravel() + 0.5) / nx - 0.5, (j.ravel() + 0.5) / ny
        pos.append(mid + np.outer(u * W, side) + np.outer(0.12 + v * H, (0, 1, 0)))
        half.append(np.tile([W / nx * 0.47, H / ny * 0.47, 0.006], (nx * ny, 1)))
        rgb.append(np.tile(BONE, (nx * ny, 1)))
        turn.append(np.tile(q, (nx * ny, 1)))
        mine = claims.get(p, [])
        for m, cl in enumerate(mine):
            y = 0.12 + H * (0.93 - 0.86 * (m + 0.5) / max(len(mine), 1))
            c0 = mid - out * 0.012 + np.array([0, y, 0])
            where[cl] = c0
            u = (np.arange(12) + 0.5) / 12 - 0.5
            pos.append(c0 + np.outer(u * W * 0.78, side))
            half.append(np.tile([W * 0.78 / 24 * 0.98, 0.0075, 0.012], (12, 1)))
            rgb.append(np.tile(WINE, (12, 1)))
            turn.append(np.tile(q, (12, 1)))
    grp.append(np.zeros(sum(map(len, pos))))
    left = MOST - sum(map(len, pos))
    kind = {'contradiction': (RED, 420, 0.0135), 'support': (ICE, 260, 0.0062), 'nuance': (ROSE, 150, 0.0034)}
    for lo, hi, r in rel:
        if r not in kind or lo not in where or hi not in where:
            continue
        col, n, w = kind[r]
        a, b = where[lo], where[hi]
        t = (np.arange(n) + 0.5) / n
        m = (a + b) / 2 * 0.35 + np.array([0, 0.62 + 0.25 * np.linalg.norm(a - b) / 2, 0])
        line = np.outer((1 - t) ** 2, a) + np.outer(2 * t * (1 - t), m) + np.outer(t ** 2, b)
        tan = np.gradient(line, axis=0)
        step = np.linalg.norm(tan, axis=1)
        pos.append(line), half.append(np.stack([step * 0.42, np.full(n, w), np.full(n, w)], 1)), rgb.append(np.tile(col, (n, 1))), turn.append(frames(tan, np.tile([0.0, 1, 0], (n, 1)) + 1e-3))
        left -= n
        grp.append(np.full(n, 1 + list(kind).index(r)))  # group: 0 paper, 1 contradiction, 2 support, 3 nuance
    from collections import Counter
    print('  ', Counter(r for *_, r in rel), 'left', left)
    write('scholarlens', np.concatenate(pos), np.concatenate(half), np.concatenate(rgb), np.concatenate(grp), np.concatenate(turn))
    note('scholarlens', papers=len(papers), claims=sum(map(len, claims.values())), **Counter(r for *_, r in rel))


def proteinbind():
    """Human PNPO (UniProt Q9NVS9), a protein of the test set. Shape: PDB entry 1NRG (public domain), both halves of the pair.
    Red: how sure ProteinBind is that a small molecule attaches there (site/data/proteins.json). Blue: the molecules in the crystal."""
    from scipy.interpolate import CubicSpline
    d = next(p for p in json.loads((P / 'protein-binding-esm-lora/site/data/proteins.json').read_text())['proteins'] if p['id'] == 'Q9NVS9')
    prob = np.array(d['probs'])
    ca, o, het = {}, {}, []
    for l in open(RAW / '1nrg.pdb'):
        if l[:6] in ('ATOM  ', 'HETATM') and l[16] in ' A':
            xyz = np.array([float(l[30:38]), float(l[38:46]), float(l[46:54])])
            if l[:6] == 'HETATM':
                if l[17:20] in ('FMN', 'PLP'): het.append(xyz)
            elif l[12:16].strip() == 'CA': ca[int(l[22:26])] = xyz
            elif l[12:16].strip() == 'O': o[int(l[22:26])] = xyz
    het = np.array(het)
    runs, run = [], []
    for i in sorted(ca):
        if run and i != run[-1] + 1: runs.append(run); run = []
        run.append(i)
    runs.append(run)
    two = lambda v: v * [1, -1, -1] + [0, 0, 39.55133]
    everything = np.array(list(ca.values()))
    mid = np.concatenate([everything, two(everything)]).mean(0)
    _, _, ax = np.linalg.svd(np.concatenate([everything, two(everything)]) - mid, full_matrices=False)
    ax[2] = np.cross(ax[0], ax[1])
    size = 1.18 / abs((np.concatenate([everything, two(everything)]) - mid) @ ax[0]).max()
    pos, half, rgb, turn, grp = [], [], [], [], []
    per, across = 13, 6
    for copy in (lambda v: v, two):
        for r in runs:
            if len(r) < 4: continue
            p = np.array([ca[i] for i in r])
            up = []
            for i in r:
                v = o.get(i, ca[i] + [0, 0, 1]) - ca[i]
                if up and np.dot(v, up[-1]) < 0: v = -v
                up.append(v / np.linalg.norm(v))
            up = np.array(up)
            up = (np.roll(up, 1, 0) + 2 * up + np.roll(up, -1, 0)) / 4
            p = np.concatenate([p[:1], (p[:-2] + 2 * p[1:-1] + p[2:]) / 4, p[-1:]]) * 0.55 + p * 0.45
            t = np.arange(len(r))
            s = np.arange(0, len(r) - 1, 1 / per)
            c, uu = CubicSpline(t, p)(s), CubicSpline(t, up)(s)
            c, dirs = copy(c), uu if copy(np.zeros(3))[2] == 0 else uu * [1, -1, -1]
            c, dirs = (c - mid) @ ax.T * size, dirs @ ax.T
            tan = np.gradient(c, axis=0)
            step = np.linalg.norm(tan, axis=1)
            side = dirs - (dirs * tan).sum(1, keepdims=True) * tan / step[:, None] ** 2
            side /= np.linalg.norm(side, axis=1, keepdims=True)
            pr = np.interp(s, t, prob[np.array(r) - 1])
            hot = np.clip((pr - 0.2) / 0.5, 0, 1)
            for k in range(across):
                u = (k + 0.5) / across - 0.5
                wide = 1.5 * size
                pos.append(c + side * (u * wide * 2)[None] if np.ndim(u) else c + side * u * wide * 2)
                half.append(np.stack([step * 0.46, np.full(len(s), wide / across * 0.92), 0.0085 + 0.006 * hot], 1))
                rgb.append(mix(mix(BONE, ROSE, 0.25), RED, hot))
                turn.append(frames(tan, side)), grp.append(np.round(pr * 100))  # group: how sure the model is, in %; 200 is the molecule
        a = (copy(het) - mid) @ ax.T * size
        fib = 34
        i = np.arange(fib) + 0.5
        ball = np.stack([np.sqrt(1 - (1 - 2 * i / fib) ** 2) * np.cos(i * 2.39996), 1 - 2 * i / fib, np.sqrt(1 - (1 - 2 * i / fib) ** 2) * np.sin(i * 2.39996)], 1)
        for x in a:
            pos.append(x + ball * 0.036), half.append(np.tile([0.0105, 0.004, 0.0105], (fib, 1))), rgb.append(np.tile(ICE, (fib, 1))), turn.append(turn_to(ball)), grp.append(np.full(fib, 200))
    pos = np.concatenate(pos)
    pos[:, 1] += 0.98
    note('proteinbind', probs=[round(float(v), 3) for v in prob], real=d['labels'], threshold=0.3547)
    print('proteinbind: residues seen', len(ca), 'likely sites', int((prob >= 0.3547).sum()))
    write('proteinbind', pos, np.concatenate(half), np.concatenate(rgb), np.concatenate(grp), np.concatenate(turn))


def jobhunt():
    """The run of December 7, 2026 in jobhunt's README: 4,770 postings, 97 kept by the filters, 54 left after the check for red flags."""
    n, nx = 4770, 90
    i = np.arange(n)
    gx, gz = i % nx, i // nx
    pick = rng.permutation(n)
    state = np.zeros(n, int)
    state[pick[:54]], state[pick[54:97]] = 2, 1
    sx, sz = 2.7 / nx, 2.0 / 53
    x, z = (gx + 0.5) * sx - 1.35, (gz + 0.5) * sz - 1.0
    pos, half, rgb, turn, grp = [], [], [], [], []
    lean = np.array([np.sin(-0.16), 0, 0, np.cos(-0.16)])
    for k, m in ((0, 6), (1, 20), (2, 30)):
        who = np.nonzero(state == k)[0]
        rows = {0: 2, 1: 5, 2: 5}[k]
        cols = m // rows
        w, h, lift = {0: (0.0125, 0.062, 0), 1: (0.02, 0.12, 0.10), 2: (0.036, 0.2, 0.30)}[k]
        for a in range(cols):
            for b in range(rows):
                u, v = ((a + 0.5) / cols - 0.5) * 2 * w, (b + 0.5) / rows * h
                pos.append(np.stack([x[who] + u, np.full(len(who), lift + 0.004 + v * np.cos(0.32)), z[who] - v * np.sin(0.32)], 1))
                half.append(np.tile([w / cols * 0.97, h / rows / 2 * 0.97, 0.0028], (len(who), 1)))
                rgb.append(np.tile({0: BONE, 1: ICE, 2: RED}[k], (len(who), 1)) * (0.9 + 0.1 * rng.random(len(who)))[:, None])
                turn.append(np.tile(lean, (len(who), 1))), grp.append(np.full(len(who), k))
    write('jobhunt', np.concatenate(pos), np.concatenate(half), np.concatenate(rgb), np.concatenate(grp), np.concatenate(turn))


def pokersim():
    """The chance of winning of each of the 169 starting hands against one random hand, from PokerSim's own equity tool."""
    f = RAW / 'hands.json'
    if not f.exists():
        import importlib.util, random
        sys.path.insert(0, str(RAW / 'py'))  # pip install --target <raw>/py treys
        spec = importlib.util.spec_from_file_location('equity', P / 'poker/pokersim/tools/equity.py')
        tool = importlib.util.module_from_spec(spec); spec.loader.exec_module(tool)
        monte_carlo_equity = tool.monte_carlo_equity
        R, r = 'AKQJT98765432', random.Random(1)
        f.write_text(json.dumps([[monte_carlo_equity((R[min(a, b)] + 's', R[max(a, b)] + ('s' if b > a else 'h')), (), 1, 6000, r) for b in range(13)] for a in range(13)]))
    e = np.array(json.loads(f.read_text()))
    print('pokersim: best', e.max(), 'worst', e.min(), 'AA', e[0, 0])
    pos, half, rgb, grp, win = [], [], [], [], []
    s, chip = 0.19, 0.0135
    for a in range(13):
        for b in range(13):
            n = int(round((e[a, b] - 0.28) / 0.57 * 54)) + 2
            c = RED if a == b else BONE if b > a else ROSE
            for k in range(n):
                y = (k + 0.5) * chip * 1.16
                band = k % 6 == 5
                # a chip is four bars, crossed, so that its edge is round enough
                for i in range(4):
                    ang = i * np.pi / 4 + (a * 5 + b * 3 + k) * 0.31
                    pos.append([(b - 6) * s, y, (a - 6) * s]), half.append([0.076, chip / 2, 0.0315]), rgb.append(np.array(c) * (0.62 if band else 1)), grp.append(ang), win.append(int(e[a, b] * 100))  # group: its chance in %
    ang = np.array(grp)
    note('pokersim', win=[int(v * 100) for v in e.ravel()])
    write('pokersim', pos, half, rgb, win, np.stack([ang * 0, np.sin(ang / 2), ang * 0, np.cos(ang / 2)], 1))


def urbanflow():
    """Yellow cab pickups by zone in January 2024, from UrbanFlow's gold tables (public/demos/urbanflow). Height: pickups in the zone per area."""
    t = json.loads((ROOT / 'public/demos/urbanflow/zones.topo.json').read_text())
    trips = {z['zone_id']: z['trips'] for z in json.loads((ROOT / 'public/demos/urbanflow/zones.json').read_text())}
    sx, sy = t['transform']['scale']; tx, ty = t['transform']['translate']
    arcs = [np.cumsum(np.array(a, float), 0) * [sx, sy] + [tx, ty] for a in t['arcs']]
    box, W = (-74.055, 40.565, -73.745, 40.885), 1500
    kx = np.cos(np.radians(40.72)); H = int(W * (box[3] - box[1]) / ((box[2] - box[0]) * kx))
    im = Image.new('I', (W, H), 0); dr = ImageDraw.Draw(im)
    ring = lambda ids: np.concatenate([arcs[i] if i >= 0 else arcs[~i][::-1] for i in ids])
    px = lambda r: [tuple(p) for p in np.stack([(r[:, 0] - box[0]) / (box[2] - box[0]) * W, (box[3] - r[:, 1]) / (box[3] - box[1]) * H], 1)]
    for g in t['objects']['taxi_zones']['geometries']:
        for poly in ([g['arcs']] if g['type'] == 'Polygon' else g['arcs']):
            dr.polygon(px(ring(poly[0])), fill=g['properties']['id'])
    z = np.asarray(im)
    area = np.bincount(z.ravel(), minlength=300).astype(float)
    k = 7
    z = z[k // 2::k, k // 2::k]
    J, I = np.nonzero(z)
    ids = z[J, I]
    dens = np.array([trips.get(int(i), 0) / max(area[i], 1) for i in ids])
    top = np.quantile(dens, 0.985)
    h = 0.018 + 0.72 * np.clip(dens / top, 0, 1.1) ** 0.62
    s = 2.75 / z.shape[0]
    pos, half = stand((I - z.shape[1] / 2) * s, (J - z.shape[0] / 2) * s, h, s * 0.45)
    # group: the zone, by its place in a list that the page reads with zone_hours.json
    zones = sorted(set(ids.tolist()), key=lambda i: -trips.get(i, 0))
    place = {i: min(k, 255) for k, i in enumerate(zones)}
    note('urbanflow', zones=zones[:256], area=[int(area[i]) for i in zones[:256]], foot=0.018, tall=0.72)
    write('urbanflow', pos, half, mix(mix(ROSE, BONE, np.clip(dens / top * 6, 0, 1)), RED, np.clip(dens / top * 1.25 - 0.12, 0, 1)), [place[int(i)] for i in ids])


def tradepulse():
    """One-minute bitcoin candles made from Coinbase trades that were recorded on December 4, 2026, 08:33 to 10:59 UTC."""
    c = json.loads((RAW / 'btc.json').read_text())
    first = 96
    v = np.array(list(c.values()))[first:]
    n = len(v)
    lo, hi = v[:, 2].min(), v[:, 1].max()
    Y = lambda p: 0.12 + (p - lo) / (hi - lo) * 1.5
    print('tradepulse:', n, 'candles,', list(c)[first], lo, hi, 'trades', int(v[:, 5].sum()))
    w = 2.9 / n
    pos, half, rgb, grp = [], [], [], []
    for i, (o, h, l, cl, vol, _) in enumerate(v):
        x = (i + 0.5) * w - 1.45
        up = cl >= o
        col = ICE if up else RED
        a, b = Y(min(o, cl)), Y(max(o, cl)); b = max(b, a + 0.012)
        m = max(1, int(np.ceil((b - a) / 0.012)))
        for u in range(3):
            for d in range(3):
                for k in range(m):
                    pos.append([x + (u - 1) * w * 0.27, a + (k + 0.5) * (b - a) / m, (d - 1) * w * 0.27]), half.append([w * 0.13, (b - a) / m * 0.47, w * 0.13]), rgb.append(col), grp.append(i)
        a, b = Y(l), Y(h); m = max(1, int((b - a) / 0.02))
        for k in range(m):
            pos.append([x, a + (k + 0.5) * (b - a) / m, 0]), half.append([0.0032, (b - a) / m * 0.5, 0.0032]), rgb.append(BONE), grp.append(i)
        q = vol / v[:, 4].max() * 0.62; m = max(1, int(q / 0.014))
        for u in range(3):
            for d in range(2):
                for k in range(m):
                    pos.append([x + (u - 1) * w * 0.3, (k + 0.5) * q / m, -0.42 + d * w * 0.3]), half.append([w * 0.14, q / m * 0.47, w * 0.14]), rgb.append(ROSE), grp.append(i)
    note('tradepulse', start=list(c)[first], close=[round(float(x), 2) for x in v[:, 3]])
    write('tradepulse', pos, half, rgb, grp)


def fraudguard():
    """FraudGuard on its 88,581 validation payments, 3,042 of them fraud: the table of caught and wrongly stopped payments for
    every threshold (public/demos/fraudguard/results.json). Each threshold is a slice; its bars are payments."""
    d = json.loads((ROOT / 'public/demos/fraudguard/results.json').read_text())['validation']['table']
    th, tp, fp = map(np.array, (d['thresholds'], d['tp'], d['fp']))
    k = 60
    i = np.unique(np.round(np.linspace(0, len(th) - 1, k)).astype(int))
    bad, good = tp[i] / d['positives'], fp[i] / (d['n'] - d['positives'])
    print('fraudguard: first', th[i][0], bad[0], good[0], 'last', th[i][-1], bad[-1], good[-1])
    pos, half, rgb, grp = [], [], [], []
    w = 2.8 / len(i)
    for s, (a, b) in enumerate(zip(bad, good)):
        x = (s + 0.5) * w - 1.4
        for z0, share, col, n in ((-0.42, 1.0, WINE, 0), (-0.1, a, RED, 1), (0.34, b, ICE, 2)):
            m = int(np.ceil(share * 50))
            for u in range(3):
                for dd in range(4 if n else 1):
                    for q in range(m):
                        pos.append([x + (u - 1) * w * 0.3, (q + 0.5) * share * 1.35 / m, z0 + dd * 0.05]), half.append([w * 0.14, share * 1.35 / m * 0.44, 0.0225]), rgb.append(col), grp.append(s)
    note('fraudguard', at=[round(float(x), 3) for x in th[i]], caught=[round(float(x), 4) for x in bad], stopped=[round(float(x), 4) for x in good])
    write('fraudguard', pos, half, rgb, grp)


def newsrec():
    """The 644 articles of NewsRec's demo, placed by how close their learned vectors are (t-SNE of public/demos/newsrec/vectors.bin), one height and tone per section."""
    from sklearn.manifold import TSNE
    c = json.loads((ROOT / 'public/demos/newsrec/catalog.json').read_text())
    v = np.fromfile(ROOT / 'public/demos/newsrec/vectors.bin', np.float32).reshape(len(c['ids']), -1)
    p = TSNE(3, metric='cosine', perplexity=28, random_state=3, init='pca').fit_transform(v)
    p = p - p.mean(0); p /= np.quantile(np.linalg.norm(p, axis=1), 0.98)
    names = [k for k, _ in sorted(((k, c['categories'].count(k)) for k in set(c['categories'])), key=lambda t: -t[1])]
    print('newsrec:', len(p), [(k, c['categories'].count(k)) for k in names])
    tone = [BONE, RED, ICE, ROSE, DEEP, WINE]
    pos, half, rgb, grp = [], [], [], []
    for q, k in zip(p, c['categories']):
        g = min(names.index(k), 5)
        # a small page: a heading, a picture and lines of text
        for y in range(10):
            for x in range(6):
                pos.append([q[0] * 1.15 + (x - 2.5) * 0.0145, 1.0 + q[1] * 0.92 + (4.5 - y) * 0.0125, q[2] * 1.1]), half.append([0.0068, 0.0058 if y != 2 else 0.002, 0.004]), rgb.append(np.array(tone[g]) * (0.72 if 3 <= y <= 5 and x < 3 else 1)), grp.append(names.index(k))
    note('newsrec', sections=[[k, c['categories'].count(k)] for k in names])
    write('newsrec', pos, half, rgb, grp)


def reviews():
    """project-audit's first pass as its README states it: 12 repositories, read through eight lenses, 9 of them finished."""
    pos, half, rgb, grp = [], [], [], []
    for r in range(12):
        cx, cz = (r % 4 - 1.5) * 0.68, (r // 4 - 1) * 0.68
        done = r < 9
        for l in range(8):
            m = 20 if done else 20
            for i in range(m):
                for j in range(m):
                    edge = i in (0, m - 1) or j in (0, m - 1)
                    if not done and not edge: continue
                    if done and l < 7 and not edge: continue
                    s = 0.46 / m
                    pos.append([cx + (i - m / 2 + 0.5) * s, 0.05 + l * 0.115, cz + (j - m / 2 + 0.5) * s]), half.append([s * 0.46, 0.034 if done else 0.004, s * 0.46]), rgb.append((RED if l == 7 else BONE if l % 2 else ROSE) if done else ICE), grp.append(l if done else 8)  # group: the lens; 8 is a repository not finished
    write('agent-review-skills', pos, half, rgb, grp)


def hongkong():
    """Tsim Sha Tsui: roof heights of the government's 3D map as the city at /hk uses them (public/city/tall.gz)."""
    b = np.frombuffer(gzip.decompress((ROOT / 'public/city/tall.gz').read_bytes()), np.uint8).reshape(2, 1152, 1536).astype(np.uint16)
    h = np.cumsum(b[0] | (b[1] << 8), axis=1, dtype=np.uint16) / 50.0
    print('hongkong: highest roof', h.max())
    x0, x1, z0, z1 = 0, 1155, 470, 1130
    h = h[z0:z1, x0:x1]
    k = 5
    q = h[: h.shape[0] // k * k, : h.shape[1] // k * k].reshape(h.shape[0] // k, k, h.shape[1] // k, k)
    H = np.quantile(q, 0.7, axis=(1, 3))
    J, I = np.mgrid[0:H.shape[0], 0:H.shape[1]]
    v, x = H.ravel(), I.ravel()
    s = 2.7 / H.shape[1]
    # the map ends to the north and says nothing of what is there: only what lies south of the last quay is harbour
    dry = H > 1.8
    sea = (~dry & (J > np.where(dry.any(0), dry.argmax(0), np.nonzero(dry)[0].max() * 0.62))).ravel()
    keep = sea | dry.ravel()
    v, x, z, sea = v[keep], x[keep], J.ravel()[keep], sea[keep]
    pos, half = stand((x - H.shape[1] / 2) * s, (z - H.shape[0] / 2) * s, np.where(sea, 0.012, 0.03 + v / k * s), s * 0.47)
    write('hongkong', pos, half, np.where(sea[:, None], (0x3C, 0x8C, 0xA3), np.where((v > 9)[:, None], mix(BONE, RED, np.clip((v - 60) / 90, 0, 1)), ROSE)), np.where(sea, 255, np.minimum(v // 2, 254)))  # group: the roof's height in 2 m; 255 is the sea


if __name__ == '__main__':
    every = [globe, tickforge, highwater, splatforge, scholarlens, proteinbind, jobhunt, pokersim, urbanflow, tradepulse, fraudguard, newsrec, reviews, hongkong]
    for f in every:
        if len(sys.argv) < 4 or f.__name__ in sys.argv[3:]:
            f()
