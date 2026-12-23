"""The man in black and the passengers, from Microsoft's Rocketbox avatars (MIT licence).

  python station/people.py <folder of downloaded avatars and animations> [man|0-7|moves]

Each person takes a movement recorded on another skeleton, keeps only the bones that move,
and is saved with small textures. The man's tracksuit is repainted as leather, denim and boots.
"""
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(__file__).parent.parent / "public" / "station" / "people"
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


def material(name, prefix, part, size, man):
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
        nt.links.new(tex(picture(f"{prefix}_{part}_color").convert("RGB"), "c").outputs["Color"], b.inputs["Base Color"])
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


def person(avatar, prefix, moves, size, man=False):
    stuff, arm = bring(SRC / f"{avatar}.fbx")
    mesh = next(o for o in stuff if o.type == "MESH")
    for i, slot in enumerate(mesh.data.materials):
        part = slot.name.split("_")[1].split(".")[0]
        mesh.data.materials[i] = material(f"{avatar}_{part}", prefix, part, size // 2 if part == "opacity" else size, man)
    for o in stuff:
        if o.type == "EMPTY":
            bpy.data.objects.remove(o, do_unlink=True)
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
    person("Male_Adult_10", "m024", [("walk", "m_walk_neutral_01", 1, 999), ("stroll", "m_walk_stroll_01", 1, 999), ("idle", "m_idle_neutral_01", 1, 120)], 2048, man=True)
    save("man")
else:
    i = int(what)
    av, pre, mv, first, count = CROWD[i]
    person(av, pre, [("sit" if "sit" in mv else "stand", mv, first, count)], 1024)
    save(f"p{i}")
