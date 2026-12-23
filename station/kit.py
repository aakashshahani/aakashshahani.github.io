"""Modelling helpers for the station. Everything is written in the browser's axes
(x along the track, y up, z towards the viewer) and converted to Blender's here."""
import math
import sys

import bpy  # first: bmesh and mathutils only exist once it is loaded
import bmesh
from mathutils import Matrix, Vector

LIGHTS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    LIGHTS.clear()


def v(x, y, z):
    return Vector((x, -z, y))


def material(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


class Scene:
    """Collects geometry per (group, material); each pair becomes one mesh."""

    def __init__(self):
        self.parts = {}
        self.raws = []

    def bm(self, group, mat):
        return self.parts.setdefault((group, mat), bmesh.new())

    def _merge(self, group, mat, src):
        me = bpy.data.meshes.new("tmp")
        src.to_mesh(me)
        src.free()
        self.bm(group, mat).from_mesh(me)
        bpy.data.meshes.remove(me)

    def box(self, group, mat, x, y, z, bevel=0.0, seg=2):
        """x, y, z are (low, high) pairs."""
        b = bmesh.new()
        bmesh.ops.create_cube(b, size=1)
        c = v(sum(x) / 2, sum(y) / 2, sum(z) / 2)
        s = Vector((x[1] - x[0], z[1] - z[0], y[1] - y[0]))
        bmesh.ops.transform(b, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*s, 1)), verts=b.verts)
        if bevel:
            bevel = min(bevel, min(s) * 0.45)
            bmesh.ops.bevel(b, geom=b.edges[:], offset=bevel, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
        self._merge(group, mat, b)

    def tube(self, group, mat, a, b_, r, seg=14, caps=True):
        a, b_ = v(*a), v(*b_)
        d = b_ - a
        b = bmesh.new()
        bmesh.ops.create_cone(b, cap_ends=caps, segments=seg, radius1=r, radius2=r, depth=d.length)
        q = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        bmesh.ops.transform(b, matrix=Matrix.Translation((a + b_) / 2) @ q, verts=b.verts)
        for f in b.faces:
            f.smooth = len(f.verts) == 4
        self._merge(group, mat, b)

    def ring(self, group, mat, c, major, minor, axis="x", seg=22, side=8):
        """A torus around the given axis: strap handles, wheel guards."""
        b = bmesh.new()
        rows = []
        for i in range(seg):
            t = 2 * math.pi * i / seg
            row = []
            for j in range(side):
                p = 2 * math.pi * j / side
                r = major + minor * math.cos(p)
                q = (r * math.cos(t), r * math.sin(t), minor * math.sin(p))
                if axis == "x":
                    q = (q[2], q[1], q[0])
                row.append(b.verts.new(v(c[0] + q[0], c[1] + q[1], c[2] + q[2])))
            rows.append(row)
        for i in range(seg):
            for j in range(side):
                f = b.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % side], rows[i][(j + 1) % side]))
                f.smooth = True
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        self._merge(group, mat, b)

    def prism(self, group, mat, outline, x, smooth=False):
        """Extrude a (z, y) outline along x: curved roofs, seats, kerbs."""
        b = bmesh.new()
        lo = [b.verts.new(v(x[0], p[1], p[0])) for p in outline]
        hi = [b.verts.new(v(x[1], p[1], p[0])) for p in outline]
        n = len(outline)
        for i in range(n):
            f = b.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
            f.smooth = smooth
        b.faces.new(lo)
        b.faces.new(hi[::-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        self._merge(group, mat, b)

    def band(self, group, mat, inner, x, thick=0.03, axis="x"):
        """A curved sheet: `inner` is a list of (across, y) points, swept along x (or along z)."""
        b = bmesh.new()
        n = len(inner)
        cx, cy = sum(p[0] for p in inner) / n, min(p[1] for p in inner)
        outer = []
        for a, y in inner:
            d = math.hypot(a - cx, y - cy) or 1
            outer.append((a + (a - cx) / d * thick, y + (y - cy) / d * thick))
        at = (lambda s, a, y: v(s, y, a)) if axis == "x" else (lambda s, a, y: v(a, y, s))
        grid = [[b.verts.new(at(s, *p)) for p in side] for s in x for side in (inner, outer)]
        in0, out0, in1, out1 = grid
        for i in range(n - 1):
            for quad, smooth in (((in0[i], in0[i + 1], in1[i + 1], in1[i]), True), ((out0[i], out0[i + 1], out1[i + 1], out1[i]), True), ((in0[i], in0[i + 1], out0[i + 1], out0[i]), False), ((in1[i], in1[i + 1], out1[i + 1], out1[i]), False)):
                b.faces.new(quad).smooth = smooth
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        for e in b.edges:
            e.smooth = all(f.smooth for f in e.link_faces) and len(e.link_faces) == 2
        self._merge(group, mat, b)

    def sheet(self, group, mat, grid, uv, keep=None):
        """A grid of points with its own texture coordinates: cloth, or a relief."""
        self.raws.append((group, mat, grid, uv, keep))

    def _sheets(self):
        for group, mat, grid, uv, keep in self.raws:
            b = bmesh.new()
            lay = b.loops.layers.uv.new("UVMap")
            vs = [[b.verts.new(v(*p)) for p in row] for row in grid]
            for i in range(len(grid) - 1):
                for j in range(len(grid[0]) - 1):
                    if keep and not keep(i, j):
                        continue
                    q = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
                    f = b.faces.new([vs[a][c] for a, c in q])
                    f.smooth = True
                    for loop, (a, c) in zip(f.loops, q):
                        loop[lay].uv = uv[a][c]
            bmesh.ops.delete(b, geom=[x for x in b.verts if not x.link_faces], context="VERTS")
            me = bpy.data.meshes.new(f"{group}__{mat}")
            b.to_mesh(me)
            b.free()
            me.materials.append(bpy.data.materials[mat])
            ob = bpy.data.objects.new(f"{group}__{mat}", me)
            bpy.context.scene.collection.objects.link(ob)
            yield ob

    def build(self):
        out = list(self._sheets())
        for (group, mat), b in self.parts.items():
            me = bpy.data.meshes.new(f"{group}__{mat}")
            b.to_mesh(me)
            b.free()
            me.materials.append(bpy.data.materials[mat])
            ob = bpy.data.objects.new(f"{group}__{mat}", me)
            bpy.context.scene.collection.objects.link(ob)
            world_uv(me)
            out.append(ob)
        return out


def world_uv(me):
    """UV 0 in metres, from the axis each face looks along, so tiles keep their real size."""
    uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)


def lightmap_uv(objs, margin=0.003):
    for o in objs:
        o.data.uv_layers.new(name="Lightmap")
        o.data.uv_layers.active_index = 1
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=margin, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")


def cycles(samples, threads=10, bounces=6):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    if "--gpu" in sys.argv:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        print("rendering on", [d.name for d in prefs.devices if d.use], flush=True)
        s.cycles.device = "GPU"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = False
    s.cycles.max_bounces = bounces
    s.cycles.diffuse_bounces = bounces
    s.cycles.sample_clamp_indirect = 4
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.render.threads_mode = "FIXED"
    s.render.threads = threads
    if s.world is None:
        s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    bg = s.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0, 0, 0, 1)


def bake(objs, name, size, samples, path):
    """Diffuse light only (no surface colour), direct and bounced, into one shared texture."""
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True, is_data=True)
    for m in {s.material for o in objs for s in o.material_slots}:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        n.select = True
        m.node_tree.nodes.active = n
    # a metal has no diffuse light to bake: treat it as grey paint while baking its own light
    saved = {}
    for m in bpy.data.materials:
        b = m.node_tree.nodes.get("Principled BSDF") if m.use_nodes else None
        if b and b.inputs["Metallic"].default_value > 0:
            saved[m.name] = b.inputs["Metallic"].default_value
            b.inputs["Metallic"].default_value = 0
    cycles(samples)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        o.data.uv_layers.active_index = 1
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6, use_clear=True)
    for k, val in saved.items():
        bpy.data.materials[k].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = val
    import numpy as np

    a = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    np.save(path, a.reshape(size, size, 4)[::-1, :, :3].astype(np.float16))


def arch(a0, y0, a1, y1, rise, n=40, start=0.0, end=1.0, power=1.0):
    """Points of a half ellipse from (a0, y0) to (a1, y1)."""
    pts = []
    for i in range(n + 1):
        u = start + (end - start) * i / n
        t = math.pi * (1 - u)
        base = y0 + (y1 - y0) * (math.cos(t) + 1) / 2
        pts.append(((a0 + a1) / 2 + (a1 - a0) / 2 * math.cos(t), base + rise * math.sin(t) ** power))
    return pts


def export(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        o.data.uv_layers.active_index = 0
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_materials="NONE", export_yup=True, export_normals=True, export_texcoords=True, export_animations=False)
