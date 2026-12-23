"""The man in black and the passengers, from Microsoft's Rocketbox avatars (MIT licence).

  python station/people.py <folder of downloaded avatars and animations> [man|crowd]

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
    if man or part == "body":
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


def copy_move(arm, file, first, count, name):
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
    bpy.ops.nla.bake(frame_start=first, frame_end=end, step=2, only_selected=False, visual_keying=True, clear_constraints=True, use_current_action=False, bake_types={"POSE", "OBJECT"})
    bpy.ops.object.mode_set(mode="OBJECT")
    a = arm.animation_data.action
    a.name = name
    for c in list(arm.constraints):
        arm.constraints.remove(c)
    for o in stuff:
        bpy.data.objects.remove(o, do_unlink=True)
    print(name, "frames", first, end)
    return a


def person(avatar, prefix, moves, size, man=False):
    stuff, arm = bring(SRC / f"{avatar}.fbx")
    mesh = next(o for o in stuff if o.type == "MESH")
    for i, slot in enumerate(mesh.data.materials):
        part = slot.name.split("_")[1].split(".")[0]
        mesh.data.materials[i] = material(f"{avatar}_{part}", prefix, part, size // 2 if part == "opacity" or (part == "head" and not man) else size, man)
    for o in stuff:
        if o.type == "EMPTY":
            bpy.data.objects.remove(o, do_unlink=True)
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
        export_optimize_animation_size=True, export_yup=True, export_skins=True, export_morph=False, export_tangents=False,
    )
    print(name, (OUT / f"{name}.glb").stat().st_size // 1024, "KB")


what = sys.argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30
if what == "man":
    person("Male_Adult_10", "m024", [("walk", "m_walk_neutral_01", 1, 999), ("stroll", "m_walk_stroll_01", 1, 999), ("idle", "m_idle_neutral_01", 1, 120)], 2048, man=True)
    save("man")
else:
    i = int(what)
    av, pre, mv, first, count = CROWD[i]
    person(av, pre, [("sit" if "sit" in mv else "stand", mv, first, count)], 1024)
    save(f"p{i}")
