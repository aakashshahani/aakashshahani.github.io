"""The man in black and the passengers, from Microsoft's Rocketbox avatars (MIT licence).

  python station/people.py <folder of downloaded avatars and animations> [man|0-7|f0|f1|moves]

Each person takes a movement recorded on another skeleton, keeps only the bones that move,
and is saved with small textures. The man's tracksuit is repainted as leather, denim and boots.
"""
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageFilter

import os
SRC = Path(sys.argv[1])
OUT = Path(os.environ.get('MANOUT') or Path(__file__).parent.parent / "public" / "station" / "people")
LOCKS = int(os.environ.get('LOCKS', 1300))
TMP = Path(__file__).parent / "out" / "people"
OUT.mkdir(parents=True, exist_ok=True)
TMP.mkdir(parents=True, exist_ok=True)

# avatar file, texture prefix, movement, first frame, frames
CROWD = [
    ("Business_Female_03", "f016", "f_sit_chair_idle_relaxed_01", 60, 150),
    ("Male_Adult_09", "m017", "m_sit_chair_idle_look_around", 1, 150),
    ("Female_Adult_03", "f003", "f_sit_chair_idle_waiting_01", 90, 150),
    ("Business_Male_06", "m025", "m_sit_chair_idle_neutral_01", 200, 150),
    ("Female_Adult_12", "f012", "f_sit_chair_idle_neutral_01", 120, 150),
    ("Male_Adult_17", "m022", "m_sit_chair_idle_relaxed_01", 60, 150),
    ("Female_Adult_05", "f005", "f_idle_neutral_01", 1, 150),
    ("Business_Male_01", "m005", "m_idle_neutral_02", 1, 150),
]


def picture(name):
    return Image.open(SRC / f"{name}.tga")


def leather(prefix):
    """Repaint the tracksuit: black leather above, black denim below, black boots. Skin is left alone."""
    im = picture(f"{prefix}_body_color").convert("RGB")
    n = im.width
    a = np.asarray(im).astype(np.float32) / 255
    y, x = np.mgrid[0:n, 0:n] / n
    lum = a.mean(2)
    soft = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(n / 60))).astype(np.float32) / 255
    fold = np.clip((lum + 0.05) / (soft + 0.05), 0.55, 1.5)
    skin = ((y > 0.83) & ((x < 0.255) | (x > 0.755)) & (a[..., 0] > a[..., 2] * 1.25) & (a[..., 0] > 0.35))
    legs = (y < 0.425) & ((x < 0.31) | (x > 0.69))
    shoes = (y > 0.83) & ~skin & (((x > 0.21) & (x < 0.33)) | ((x > 0.62) & (x < 0.78)))
    stripe = lum > 0.42
    zips = stripe & (((np.abs(x - 0.498) < 0.012) & (y > 0.55) & (y < 0.82)) | ((np.abs(x - 0.41) < 0.018) & (y > 0.64)) | ((np.abs(x - 0.597) < 0.018) & (y > 0.64))) & (y < 0.82)
    fold = np.where(stripe, 1.0, fold)
    rng = np.random.default_rng(3)
    grain = np.asarray(Image.fromarray((rng.random((n, n)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32)
    grain = (grain - grain.mean()) / grain.std()
    weave = np.sin((x + y) * n * 1.9) * 0.5
    col = np.zeros_like(a)
    col[:] = np.array([0.115, 0.112, 0.118]) * (fold ** 1.6 * (1 + 0.05 * grain))[..., None]
    col[legs] = (np.array([0.105, 0.108, 0.12]) * (fold ** 1.2 * (1 + 0.10 * weave + 0.05 * grain))[..., None])[legs]
    col[shoes] = (np.array([0.075, 0.072, 0.07]) * np.clip(0.8 + 0.3 * (lum - soft), 0.6, 1.3)[..., None])[shoes]
    # the photo's hands are too orange under warm lamps
    grey = a.mean(2, keepdims=True)
    col[skin] = ((grey + (a - grey) * 0.62) * np.array([0.80, 0.76, 0.76]))[skin]
    col[zips] = 0.62
    rough = 0.36 + 0.05 * grain - 0.10 * (fold - 1)
    rough = np.where(legs, 0.88, rough)
    rough = np.where(shoes, 0.42, rough)
    rough = np.where(skin, 0.6, rough)
    rough = np.where(zips, 0.3, rough)
    orm = np.stack([np.ones_like(rough), np.clip(rough, 0.2, 1), np.where(zips, 1.0, 0.0)], 2)
    return Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)), Image.fromarray((orm * 255).astype(np.uint8))


# Two regulars with curly hair. The faces are the stock ones: only hair, beard, skin tone and clothes are theirs.
FRIENDS = {
    "f0": dict(avatar="Male_Adult_02", prefix="m003", skin=(0.60, 0.42, 0.32), beard=0.42, cloth=(0.12, 0.138, 0.205), crew=True, curls=(620, 0.036, 0.35)),
    "f1": dict(avatar="Male_Adult_20", prefix="m027", skin=(0.76, 0.57, 0.46), beard=0.86, cloth=(0.075, 0.077, 0.088), crew=False, curls=(640, 0.056, 0.7)),
}


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255


def scalp(prefix):
    """Where the head texture is hair, 0 to 1."""
    a = np.asarray(picture(f"{prefix}_head_color").convert("RGB")).astype(np.float32) / 255
    n = a.shape[0]
    y, x = np.mgrid[0:n, 0:n] / n
    dark = blur((a.mean(2) < 0.36).astype(np.float32), n / 170)
    brow = ((np.abs(x - 0.5) < 0.152) & (y > 0.2)) | (np.abs(x - 0.5) < 0.09) & (y > 0.13)
    return np.where((y < 0.5) & ~brow, np.clip(dark * 2 - 0.5, 0, 1), 0)


def restyle(prefix, part, look):
    """Repaint one of the regulars: skin tone, dark hair, beard, plain dark top."""
    a = np.asarray(picture(f"{prefix}_{part}_color").convert("RGB")).astype(np.float32) / 255
    n = a.shape[0]
    y, x = np.mgrid[0:n, 0:n] / n
    dx, lum = np.abs(x - 0.5), a.mean(2)
    rng = np.random.default_rng(5)
    tone = np.array(look["skin"])
    cloth = np.array(look["cloth"])
    if part == "body":
        there = (lum > 0.09).astype(np.float32)
        fold = np.clip((blur(lum, n / 400) + 0.03) / (blur(lum * there, n / 40) / np.maximum(blur(there, n / 40), 0.05) + 0.03), 0.6, 1.3)
        low = 0.835 if look["crew"] else 0.695
        top = ((dx < 0.176) & (y < 0.98)) | ((dx > 0.185) & (y > 0.43) & (y < low) & ~((dx < 0.262) & (y > 0.70)))
        skin = (a[..., 0] > a[..., 2] * 1.2) & (a[..., 0] > 0.42) & (dx > 0.24) & (y >= low - 0.01)
        knit = 1 + 0.05 * (rng.random((n, n)) - 0.5)
        out = a.copy()
        out[top] = (cloth * (fold ** 1.3 * knit)[..., None])[top]
        mid = np.median(a[skin], 0)
        out[skin] = (a / mid * tone)[skin]
        return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
    hair = scalp(prefix)[..., None]
    face = (y < 0.75) & ((y < 0.58) | (dx < 0.45)) & (lum > 0.12)
    mid = np.median(a[(dx < 0.12) & (y > 0.13) & (y < 0.2)], 0)
    out = np.where(face[..., None], np.clip(a / mid, 0, 1.5) ** np.array([1.0, 0.96, 0.94]) * tone, a)
    # brows, darker than the stock ones
    brow = np.clip((blur(lum, n / 50) - lum) * 7, 0, 1) * ((dx > 0.025) & (dx < 0.15) & (y > 0.225) & (y < 0.268))
    out *= (1 - 0.3 * brow)[..., None]
    # beard: short strokes, thick on lip and chin, thinning up the cheeks
    top = np.interp(dx, [0, 0.03, 0.07, 0.11, 0.16, 0.2, 0.23], [0.437, 0.432, 0.415, 0.408, 0.385, 0.34, 0.30])
    under = np.interp(dx, [0, 0.1, 0.17, 0.23], [0.545, 0.53, 0.47, 0.40])
    soft = lambda d, w: np.clip(d / w + 0.5, 0, 1)
    area = soft(y - top, 0.03) * soft(under - y, 0.05) * soft(0.225 - dx, 0.02)
    lip = soft(0.017 - np.abs(y - (0.374 + dx * 0.22)), 0.012) * soft(0.088 - dx, 0.02)
    mouth = ((dx / 0.068) ** 2 + ((y - 0.402) / 0.02) ** 2) < 1
    strokes = rng.random((n, n)).astype(np.float32)
    strokes = blur(np.asarray(Image.fromarray((strokes * 255).astype(np.uint8)).resize((n, n // 5)).resize((n, n))).astype(np.float32) / 255, 0.8)
    strokes = np.clip((strokes - strokes.mean()) / strokes.std() * 0.16 + 0.86, 0.5, 1)
    b = blur(np.maximum(area, lip) * ~mouth, n / 260) * look["beard"] * strokes
    out = out * (1 - b[..., None]) + np.array([0.085, 0.07, 0.065]) * b[..., None]
    out = out * (1 - hair) + (np.array([0.62, 0.58, 0.58]) * lum[..., None] * 0.62 + 0.018) * hair
    if look["crew"]: # his sweatshirt closes at the neck
        v = soft(y - 0.585 - dx * 0.02, 0.004)[..., None] * ((dx < 0.27) & (y < 0.8))[..., None]
        rib = 1 + 0.12 * np.sin(x * n * 0.35)
        out = out * (1 - v) + cloth * (rib * 0.92)[..., None] * v
    iris = (np.hypot(x - 0.263, y - 0.932) < 0.021)
    out[iris] = (lum[..., None] * np.array([0.62, 0.42, 0.3]))[iris]
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))


def curls(mesh, arm, prefix, count, length, wild):
    """Real curls over the painted hair: tapered coils that grow out of the scalp and follow the head."""
    from mathutils import Vector

    data = mesh.data
    mask = scalp(prefix)
    n = mask.shape[0]
    head = next(i for i, m in enumerate(data.materials) if "head" in m.name)
    uv = data.uv_layers.active.data
    world, back = mesh.matrix_world, mesh.matrix_world.inverted()
    spots, area = [], []
    for p in data.polygons:
        if p.material_index != head:
            continue
        u = sum((uv[i].uv for i in p.loop_indices), Vector((0, 0))) / len(p.loop_indices)
        if not (0 <= u.x < 1 and 0 <= u.y < 1) or mask[int((1 - u.y) * n), int(u.x * n)] < 0.6:
            continue
        spots.append([world @ data.vertices[i].co for i in p.vertices])
        a, b, c = spots[-1][:3]
        area.append((b - a).cross(c - a).length)
    crown = max((q for s in spots for q in s), key=lambda q: q.z)
    low = min(q.z for s in spots for q in s)
    centre = sum((sum(s, Vector()) / len(s) for s in spots), Vector()) / len(spots)
    rng = np.random.default_rng(11)
    verts, faces, uvs = [], [], []
    SEG, SIDE = 9, 3
    for k in rng.choice(len(spots), count, p=np.array(area) / sum(area)):
        a, b, c = spots[k][:3]
        r1, r2 = sorted(rng.random(2))
        p = a * r1 + b * (r2 - r1) + c * (1 - r2)
        out = (b - a).cross(c - a).normalized()
        if out.dot(p - centre) < 0:
            out = -out
        high = (p.z - low) / (crown.z - low)
        flow = (p - crown); flow = flow - out * flow.dot(out)
        flow = flow.normalized() if flow.length > 1e-4 else Vector((0, 0, 0))
        way = (out * (0.35 + 0.75 * wild * high) + flow * 0.8 + Vector(rng.normal(0, 0.45, 3))).normalized()
        long = length * (0.35 + 0.65 * high) * rng.uniform(0.7, 1.35)
        s1 = way.orthogonal().normalized(); s2 = way.cross(s1)
        coil, fat = length * rng.uniform(0.16, 0.28), 0.0042 * rng.uniform(0.75, 1.3)
        turn0, turns = rng.random() * 6.28, rng.uniform(0.9, 1.7) * 6.28
        start = len(verts)
        u0, v0 = rng.uniform(0.05, 0.13), rng.uniform(0.72, 0.86) # a patch of painted hair
        for i in range(SEG):
            t = i / (SEG - 1)
            w = turn0 + turns * t
            mid = p - out * 0.004 + way * long * t + (s1 * np.cos(w) + s2 * np.sin(w)) * coil * t + Vector((0, 0, -1)) * long * 0.35 * t * t
            r = fat * (1 - t ** 2.2 * 0.92)
            for j in range(SIDE):
                f = j / SIDE * 6.283 + w
                verts.append(back @ (mid + (s1 * np.cos(f) + s2 * np.sin(f)) * r))
                uvs.append((u0 + 0.05 * j / SIDE, v0 + 0.08 * t))
        for i in range(SEG - 1):
            for j in range(SIDE):
                q = start + i * SIDE
                faces.append((q + j, q + (j + 1) % SIDE, q + SIDE + (j + 1) % SIDE, q + SIDE + j))
    me = bpy.data.meshes.new("curls")
    me.from_pydata(verts, [], faces)
    layer = me.uv_layers.new(name=data.uv_layers.active.name)
    for l in me.loops:
        layer.data[l.index].uv = uvs[l.vertex_index]
    me.shade_smooth()
    me.materials.append(data.materials[head])
    o = bpy.data.objects.new("curls", me)
    bpy.context.collection.objects.link(o)
    o.matrix_world = world
    bone = next(b.name for b in arm.data.bones if b.name.endswith("Head"))
    o.vertex_groups.new(name=bone).add(range(len(verts)), 1.0, "REPLACE")
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True); mesh.select_set(True)
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.join()
    print("curls", count, "points", len(verts))


def groom(prefix):
    """The man's head: his own face, a little less red under warm lamps, and black hair with gel in it."""
    a = np.asarray(picture(f"{prefix}_head_color").convert("RGB")).astype(np.float32) / 255
    n = a.shape[0]
    y, x = np.mgrid[0:n, 0:n] / n
    lum = a.mean(2)
    face = np.clip((blur(lum, n / 300) - 0.10) / 0.08, 0, 1) * (y < 0.75)
    grey = a.mean(2, keepdims=True)
    skin = (grey + (a - grey) * 0.74) * np.array([1.0, 0.985, 0.97])
    out = a * (1 - face[..., None]) + skin * face[..., None]
    hair = np.clip(blur(scalp(prefix), n / 250) * 1.25, 0, 1)[..., None]
    out = out * (1 - hair) + (np.array([0.40, 0.37, 0.37]) * np.minimum(lum, 0.4)[..., None] * 0.62 + 0.012) * hair
    out[(x > 0.44) & (x < 0.56) & (y > 0.80) & (y < 0.96)] = np.array([0.040, 0.035, 0.034]) # an unused corner, for the locks to take their colour from
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))


def head_of(arm, mesh, avatar):
    """Another avatar's head on this body: the collar covers the join. The bones of the face move to where his are."""
    from mathutils import Matrix
    import bmesh

    stuff, other = bring(SRC / f"{avatar}.fbx")
    face = next(o for o in stuff if o.type == "MESH")
    for o, part, keep in ((mesh, "body", True), (face, "body", False)):
        b = bmesh.new()
        b.from_mesh(o.data)
        there = {i for i, m in enumerate(o.data.materials) if part in m.name}
        bmesh.ops.delete(b, geom=[f for f in b.faces if (f.material_index in there) != keep], context="FACES")
        b.to_mesh(o.data)
        b.free()
    top = next(b.name for b in arm.data.bones if b.name.endswith("Head"))
    at = lambda a, name: a.matrix_world @ a.data.bones[name].matrix_local
    shift = Matrix.Translation(at(arm, top).translation - at(other, top).translation)
    print("head moves", [round(v, 3) for v in shift.translation])
    goal = {b.name: arm.matrix_world.inverted() @ shift @ at(other, b.name) for b in other.data.bones[top].children_recursive}
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for b in arm.data.edit_bones:
        if b.name in goal:
            long = b.length
            b.matrix = goal[b.name]
            b.length = long
    bpy.ops.object.mode_set(mode="OBJECT")
    here = shift @ face.matrix_world
    face.parent = None
    for m in list(face.modifiers):
        face.modifiers.remove(m)
    face.matrix_world = here
    face.data.uv_layers.active.name = mesh.data.uv_layers.active.name
    bpy.ops.object.select_all(action="DESELECT")
    face.select_set(True); mesh.select_set(True)
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.join()
    bpy.ops.object.material_slot_remove_unused() # the old head and the other body
    for o in stuff:
        try:
            if o != face:
                bpy.data.objects.remove(o, do_unlink=True)
        except ReferenceError:
            pass


def slick(mesh, arm, prefix, count):
    """Hair combed straight back with gel: locks that start at the hairline and lie along the head to the nape."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    data, world = mesh.data, mesh.matrix_world
    back = world.inverted()
    mask = scalp(prefix)
    n = mask.shape[0]
    head = next(i for i, m in enumerate(data.materials) if "head" in m.name)
    uv = data.uv_layers.active.data
    pts = [world @ v.co for v in data.vertices]
    polys = [p for p in data.polygons if p.material_index == head and max(pts[i].z for i in p.vertices) > 1.55]
    tree = BVHTree.FromPolygons(pts, [tuple(p.vertices) for p in polys])
    spots, weight, bald = [], [], set()
    for order, p in enumerate(polys):
        u = sum((uv[i].uv for i in p.loop_indices), Vector((0, 0))) / len(p.loop_indices)
        if not (0 <= u.x < 1 and 0 <= u.y < 1) or mask[int((1 - u.y) * n), int(u.x * n)] < 0.5:
            bald.add(order)
            continue
        q = [pts[i] for i in p.vertices]
        mid = sum(q, Vector()) / len(q)
        spots.append(q)
        # most of them start in front, where they show
        weight.append((q[1] - q[0]).cross(q[2] - q[0]).length * (1 + 3.5 * max(0, min(1, (-0.02 - mid.y) / 0.05))))
    print("scalp", len(spots), "from", min(min(q.y for q in s) for s in spots))
    rng = np.random.default_rng(4)
    step = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(max(0.0, min(1.0, (v - a) / (b - a))))
    verts, faces, uvs = [], [], []
    SEG, SIDE = 9, 3
    for k in rng.choice(len(spots), count, p=np.array(weight) / sum(weight)):
        a, b, c = spots[k][:3]
        r1, r2 = sorted(rng.random(2))
        p = a * r1 + b * (r2 - r1) + c * (1 - r2)
        above = step(p.z, 1.735, 1.79) * step(-p.y, -0.03, 0.05) # over the forehead it stands up a little before it lies down
        long = rng.uniform(0.075, 0.135) * (0.62 + 0.38 * step(p.z, 1.66, 1.76))
        layer = rng.uniform(0.0002, 0.0022) + 0.0008 * np.cos(p.x / 0.0085 * 6.283)
        fat = rng.uniform(0.0014, 0.0028)
        start = len(verts)
        lean = rng.normal(0, 0.05)
        rows, over = [], False
        for i in range(SEG):
            t = i / (SEG - 1)
            near, nor, on, _ = tree.find_nearest(p)
            if near is None:
                break
            out = (near - Vector((0, 0.0, 1.69))).normalized()
            nor = (out + (nor if nor.dot(out) > 0 else -nor) * 0.35).normalized() # combed over the bumps of the stock hair, not into them
            down = step(p.y, 0.0, 0.085)
            way = Vector((lean, 1.0, -1.5 * down - 0.22 * step(abs(p.x), 0.05, 0.08)))
            way = (way - nor * way.dot(nor)).normalized()
            lift = -0.0008 + (layer + 0.0021) * step(t, 0.0, 0.18) + 0.0030 * above * np.sin(min(1.0, t * 1.5) * np.pi) ** 1.0
            if t > 0.8:
                lift *= 1 - 0.9 * (t - 0.8) / 0.2
            over = over or (on in bald) # past the hair, at an ear or the neck, a lock goes under
            if over:
                lift = -0.004
            rows.append((near + nor * lift, way, nor, t))
            p = near + way * long / (SEG - 1)
        if len(rows) < SEG:
            continue
        for _ in range(3): # no kinks
            at = [r[0] for r in rows]
            rows = [rows[0]] + [((at[i - 1] + at[i] * 2 + at[i + 1]) / 4, *rows[i][1:]) for i in range(1, SEG - 1)] + [rows[-1]]
        for q, way, nor, t in rows:
            across = way.cross(nor).normalized()
            r = fat * (0.45 + 0.55 * step(t, 0, 0.25)) * (1 - 0.92 * t ** 3)
            for j in range(SIDE):
                f = j / SIDE * 6.283
                verts.append(back @ (q + across * np.cos(f) * r + nor * np.sin(f) * r * 0.42))
                uvs.append((0.47 + 0.06 * j / SIDE, 0.08 + 0.08 * t))
        for i in range(SEG - 1):
            for j in range(SIDE):
                q = start + i * SIDE
                faces.append((q + j, q + SIDE + j, q + SIDE + (j + 1) % SIDE, q + (j + 1) % SIDE))
    grow(mesh, arm, head, verts, faces, uvs)
    print("locks", count, "points", len(verts))


def grow(mesh, arm, head, verts, faces, uvs):
    """Make hair of these points and let it follow the head."""
    data = mesh.data
    me = bpy.data.meshes.new("locks")
    me.from_pydata(verts, [], faces)
    layer = me.uv_layers.new(name=data.uv_layers.active.name)
    for l in me.loops:
        layer.data[l.index].uv = uvs[l.vertex_index]
    me.shade_smooth()
    me.materials.append(data.materials[head])
    o = bpy.data.objects.new("locks", me)
    bpy.context.collection.objects.link(o)
    o.matrix_world = mesh.matrix_world
    bone = next(b.name for b in arm.data.bones if b.name.endswith("Head"))
    o.vertex_groups.new(name=bone).add(range(len(verts)), 1.0, "REPLACE")
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True); mesh.select_set(True)
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.join()


def material(name, prefix, part, size, man, look=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Metallic"].default_value = 0
    b.inputs["Roughness"].default_value = {"head": 0.55, "opacity": 0.6}.get(part, 0.8)

    def tex(im, tag, data=False):
        p = TMP / f"{name}_{tag}.png"
        im.resize((size, size), Image.LANCZOS).save(p)
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(p))
        if data:
            t.image.colorspace_settings.name = "Non-Color"
        return t

    if part == "opacity":
        t = tex(picture(f"{prefix}_opacity_color").convert("RGBA"), "c")
        nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        return m
    if man and part == "body":
        col, orm = leather(prefix)
        nt.links.new(tex(col, "c").outputs["Color"], b.inputs["Base Color"])
        s = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(tex(orm, "r", True).outputs["Color"], s.inputs["Color"])
        nt.links.new(s.outputs["Green"], b.inputs["Roughness"])
        nt.links.new(s.outputs["Blue"], b.inputs["Metallic"])
    else:
        nt.links.new(tex(groom(prefix) if man else restyle(prefix, part, look) if look else picture(f"{prefix}_{part}_color").convert("RGB"), "c").outputs["Color"], b.inputs["Base Color"])
    if part != "opacity":
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tex(picture(f"{prefix}_{part}_normal").convert("RGB"), "n", True).outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    return m


def bring(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    return new, next(o for o in new if o.type == "ARMATURE")


FACE = ("Eye", "Jaw", "Lip", "Mouth", "Tongue", "Masseter", "Caninus", "Cheek", "brow", "Nose")


def copy_move(arm, file, first, count, name, step=2):
    """Play a recording on its own skeleton and write down what ours does when it follows along."""
    stuff, src = bring(SRC / f"{file}.max.fbx")
    helper = next((o for o in stuff if o.name.startswith("MotionExtraction")), None)
    scene = bpy.context.scene
    last = int(src.animation_data.action.frame_range[1])
    if helper:
        scene.frame_set(1); p = helper.matrix_world.translation.copy()
        scene.frame_set(last); q = helper.matrix_world.translation.copy()
        secs = (last - 1) / 30
        print(name, "moves", round((q - p).length, 3), "m in", round(secs, 2), "s =", round((q - p).length / secs, 3), "m/s")
    bones = [b for b in arm.pose.bones if b.name in src.pose.bones and not any(f in b.name for f in FACE)]
    made = []
    for b in bones:
        c = b.constraints.new("COPY_ROTATION")
        c.target, c.subtarget = src, b.name
        made.append((b, c))
    ob = [arm.constraints.new("COPY_LOCATION"), arm.constraints.new("COPY_ROTATION")]
    for c in ob:
        c.target = src
    bpy.context.view_layer.objects.active = arm
    arm.animation_data_clear()
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    end = min(last, first + count)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.nla.bake(frame_start=first, frame_end=end, step=step, only_selected=False, visual_keying=True, clear_constraints=True, use_current_action=False, bake_types={"POSE", "OBJECT"})
    bpy.ops.object.mode_set(mode="OBJECT")
    a = arm.animation_data.action
    a.name = name
    for c in list(arm.constraints):
        arm.constraints.remove(c)
    for o in stuff:
        bpy.data.objects.remove(o, do_unlink=True)
    print(name, "frames", first, end)
    return a


def shadow(arm, mesh, woman):
    """How much of the room each point of the body can see, kept in its colour: under the chin, inside the
    collar, between arm and side. Measured on the body standing with its arms down, not as it was modelled."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    act = copy_move(arm, "f_idle_neutral_01" if woman else "m_idle_neutral_01", 1, 40, "stand_for_shadow")
    arm.animation_data_create()
    arm.animation_data.action = act
    data = mesh.data
    solid = [i for i, m in enumerate(data.materials) if "opacity" not in m.name]
    rng = np.random.default_rng(1)
    k = np.arange(96) + 0.5
    up, turn = np.sqrt(1 - k / 96), np.pi * (1 + 5 ** 0.5) * k  # a cosine-weighted dome
    r = np.sqrt(1 - up ** 2)
    dome = np.stack([r * np.cos(turn), r * np.sin(turn), up], 1)
    total = np.zeros(len(data.vertices))
    frames = [1, 21, 39]
    for f in frames:
        bpy.context.scene.frame_set(f)
        ev = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        world = ev.matrix_world
        pts = [world @ v.co for v in me.vertices]
        turnw = world.to_3x3().inverted().transposed()
        tree = BVHTree.FromPolygons(pts, [tuple(p.vertices) for p in me.polygons if p.material_index in solid])
        for i, v in enumerate(me.vertices):
            n = (turnw @ v.normal).normalized()
            a = n.orthogonal().normalized()
            b = n.cross(a)
            s = rng.random() * 6.283
            ca, sb = np.cos(s), np.sin(s)
            o = pts[i] + n * 0.004
            open_ = 0.0
            for x, y, z in dome:
                d = a * (x * ca - y * sb) + b * (x * sb + y * ca) + n * z
                hit = tree.ray_cast(o, Vector(d), 0.6)[3]
                open_ += 1.0 if hit is None else min(1.0, hit / 0.6) ** 1.5
            total[i] += open_ / len(dome)
        ev.to_mesh_clear()
    seen = np.clip(total / len(frames), 0, 1)
    # shared corners: smooth once over the edges, so single points do not speckle
    e = np.array([tuple(x.vertices) for x in data.edges])
    add, n = seen.copy(), np.ones(len(seen))
    np.add.at(add, e[:, 0], seen[e[:, 1]]); np.add.at(add, e[:, 1], seen[e[:, 0]])
    np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1)
    seen = add / n
    print(mesh.name, "sees", round(float(seen.min()), 2), round(float(seen.mean()), 2))
    while data.color_attributes:
        data.color_attributes.remove(data.color_attributes[0])
    c = data.color_attributes.new("shadow", "FLOAT_COLOR", "POINT")
    v = np.clip(0.16 + 0.84 * seen ** 1.15, 0, 1)
    c.data.foreach_set("color", np.stack([v, v, v, np.ones_like(v)], 1).astype(np.float32).ravel())
    data.color_attributes.active_color = c
    data.color_attributes.render_color_index = 0
    arm.animation_data_clear()
    bpy.data.actions.remove(act)
    bpy.context.scene.frame_set(1)
    for b in arm.pose.bones:
        b.matrix_basis.identity()


def person(avatar, prefix, moves, size, man=False, look=None, head=None):
    stuff, arm = bring(SRC / f"{avatar}.fbx")
    mesh = next(o for o in stuff if o.type == "MESH")
    if head:
        head_of(arm, mesh, head)
    for i, slot in enumerate(mesh.data.materials):
        part = slot.name.split("_")[1].split(".")[0]
        mesh.data.materials[i] = material(f"{avatar}_{part}", slot.name.split("_")[0], part, size // 2 if part == "opacity" else size, man, look)
    for o in stuff:
        if o.type == "EMPTY":
            bpy.data.objects.remove(o, do_unlink=True)
    if look:
        curls(mesh, arm, prefix, *look["curls"])
    if man and LOCKS:
        slick(mesh, arm, "m025", LOCKS)
    shadow(arm, mesh, avatar.split("_")[0] == "Female" or "Female" in avatar)
    acts = []
    for name, file, first, count in moves:
        acts.append(copy_move(arm, file, first, count, name))
        acts[-1].use_fake_user = True
        arm.animation_data.action = None
    arm.animation_data_clear()
    arm.animation_data_create()
    for a in acts:
        t = arm.animation_data.nla_tracks.new()
        t.name = a.name
        t.strips.new(a.name, 1, a)
    arm.name = avatar
    mesh.name = f"{avatar}_mesh"
    return arm


def save(name):
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / f"{name}.glb"), export_format="GLB", export_image_format="WEBP", export_image_quality=82,
        export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_frame_step=2,
        export_optimize_animation_size=True, export_yup=True, export_skins=True, export_morph=False, export_tangents=False, export_vertex_color="ACTIVE",
    )
    print(name, (OUT / f"{name}.glb").stat().st_size // 1024, "KB")


# One set of movements that every body shares. Loops that travel keep their bob and sway, but the
# distance they cover is taken out: the page moves people itself, at the pace of the recording.
MOVES = [ # name, file, first frame, frames, every nth frame, does it travel
    ("slow", "m_walk_neutral_01", 1, 999, 1, True), ("walk", "m_walk_neutral_02", 1, 999, 1, True), ("run", "m_run_slow_02", 1, 999, 1, True),
    ("fwalk", "f_walk_neutral_02", 1, 999, 1, True), ("fslow", "f_walk_cool_01", 1, 999, 1, True),
    ("idle", "m_idle_breathe_01", 1, 240, 3, False), ("look", "m_idle_look_around_01", 1, 240, 3, False),
    ("talk", "m_gestic_talk_neutral_01", 1, 300, 3, False), ("listen", "m_gestic_listen_neutral_01", 1, 240, 3, False), ("excited", "m_gestic_talk_excited_01", 1, 300, 3, False),
    ("wave", "m_wave_01", 1, 240, 3, False), ("text", "m_cell_phone_textmessage", 1, 300, 3, False), ("call", "m_cell_phone_talk_01", 1, 300, 3, False),
    ("sit", "m_sit_chair_breathe_01", 1, 240, 3, False), ("sit2", "m_sit_chair_idle_neutral_02", 1, 300, 3, False), ("yawn", "m_sit_chair_idle_yawn", 1, 300, 3, False),
    ("scratch", "m_sit_chair_idle_scratch_head", 1, 300, 3, False), ("fidget", "m_sit_chair_idle_nervous_01", 1, 300, 3, False), ("think", "m_sit_chair_gestic_thoughtful", 1, 300, 3, False),
    ("fidle", "f_idle_breathe_01", 1, 240, 3, False), ("ftalk", "f_gestic_talk_neutral_01", 1, 300, 3, False), ("flaugh", "f_gestic_laugh_low", 1, 300, 3, False), ("flisten", "f_gestic_listen_neutral_01", 1, 240, 3, False),
    ("ftext", "f_cell_phone_textmessage", 1, 300, 3, False), ("fsit", "f_sit_chair_breathe_01", 1, 240, 3, False), ("fhair", "f_sit_chair_idle_touch_hair", 1, 300, 3, False),
    ("flook", "f_sit_chair_idle_look_around", 1, 300, 3, False), ("fthink", "f_sit_chair_gestic_thoughtful", 1, 300, 3, False),
]


def curves(a):
    """The curves of an action, in old and new Blender."""
    if hasattr(a, "fcurves"):
        return list(a.fcurves)
    return [c for l in a.layers for s in l.strips for b in s.channelbags for c in b.fcurves]


def moves():
    stuff, arm = bring(SRC / "Male_Adult_10.fbx")
    for o in stuff:
        if o is not arm:
            bpy.data.objects.remove(o, do_unlink=True)
    acts = []
    for name, file, first, count, step, travels in MOVES:
        a = copy_move(arm, file, first, count, name, step)
        if travels:
            for c in curves(a):
                if c.data_path == "location" and c.array_index < 2:
                    k = c.keyframe_points
                    x0, x1, y0, y1 = k[0].co.x, k[-1].co.x, k[0].co.y, k[-1].co.y
                    print("travel", name, c.array_index, round(y1 - y0, 4), "m in", round((x1 - x0) / 30, 4), "s")
                    for q in k:
                        q.co.y -= y0 + (y1 - y0) * (q.co.x - x0) / (x1 - x0)
                    c.update()
        a.use_fake_user = True
        acts.append(a)
        arm.animation_data.action = None
    arm.animation_data_clear()
    arm.animation_data_create()
    for a in acts:
        t = arm.animation_data.nla_tracks.new()
        t.name = a.name
        t.strips.new(a.name, 1, a)
    arm.name = "body"
    bpy.ops.export_scene.gltf(filepath=str(TMP / "moves.glb"), export_format="GLB", export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True, export_yup=True, export_skins=True)
    print("moves", (TMP / "moves.glb").stat().st_size // 1024, "KB")


what = sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30
if what == "moves":
    moves()
elif what == "man":
    person("Male_Adult_10", "m024", [("walk", "m_walk_neutral_01", 1, 999), ("stroll", "m_walk_stroll_01", 1, 999), ("idle", "m_idle_neutral_01", 1, 120)], 2048, man=True, head="Business_Male_06")
    save("man")
elif what in FRIENDS:
    f = FRIENDS[what]
    person(f["avatar"], f["prefix"], [("stand", "m_idle_neutral_02", 1, 150)], 1024, look=f)
    save(what)
else:
    i = int(what)
    av, pre, mv, first, count = CROWD[i]
    # the man has the face that came with this shirt
    person(av, pre, [("sit" if "sit" in mv else "stand", mv, first, count)], 1024, head="Business_Male_03" if av == "Business_Male_06" else None)
    save(f"p{i}")
