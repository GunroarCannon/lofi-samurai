"""Full-quality Meshy GLB -> game-ready mesh. Run by assets.mjs inside Blender:
  blender -b --factory-startup -P prep_asset.py -- <in.glb> <out.glb> <weapon|prop> <triangles> [grip 0..1] [preview.png] [grip|head: where the widest part is]
Weapons leave with the grip at the origin, the blade up (+Y in glTF), the cutting edge toward -X and 1 m from grip to tip.
Props leave standing on the ground, centred."""
import math
import sys

import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
src, dst, kind, budget = args[0], args[1], args[2], int(args[3])
grip = float(args[4]) if len(args) > 4 else 0.2
preview = args[5] if len(args) > 5 else ""
wide_end = args[6] if len(args) > 6 else "grip"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in meshes:
    world = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = world
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o is not ob:
        bpy.data.objects.remove(o)


def bounds():
    vs = [v.co for v in ob.data.vertices]
    return (Vector(min(v[i] for v in vs) for i in range(3)), Vector(max(v[i] for v in vs) for i in range(3)))


if kind == "weapon":
    lo, hi = bounds()
    axis = max(range(3), key=lambda i: hi[i] - lo[i])
    if axis == 1:
        ob.data.transform(Matrix.Rotation(-math.pi / 2, 4, "Z"))
    elif axis == 2:
        ob.data.transform(Matrix.Rotation(math.pi / 2, 4, "Y"))
    lo, hi = bounds()
    length = hi.x - lo.x
    # a guard or pommel sits nearer the handle end; a hammer's head or a harpoon's barb at the other
    slices = [[] for _ in range(40)]
    for v in ob.data.vertices:
        slices[min(39, int((v.co.x - lo.x) / length * 40))].append(v.co)
    wide = max(range(40), key=lambda i: (max(c.z for c in slices[i]) - min(c.z for c in slices[i])) if slices[i] else 0)
    if (wide >= 20) == (wide_end == "grip"):
        ob.data.transform(Matrix.Rotation(math.pi, 4, "Z"))
        lo, hi = bounds()
    at = lo.x + length * grip
    near = [v.co for v in ob.data.vertices if abs(v.co.x - at) < length * 0.03]
    cy = (max(c.y for c in near) + min(c.y for c in near)) / 2
    cz = (max(c.z for c in near) + min(c.z for c in near)) / 2
    ob.data.transform(Matrix.Translation((-at, -cy, -cz)))
    # lying along +X with the edge down -> standing on +Z with the edge toward -X
    ob.data.transform(Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Rotation(-math.pi / 2, 4, "Y"))
    ob.data.transform(Matrix.Scale(1 / (length * (1 - grip)), 4))
    print(f"[prep] widest slice {wide}/40")
else:
    lo, hi = bounds()
    ob.data.transform(Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))

# a hat comes closed underneath: take the lid out, so a head fits in and the straw shows from below
if wide_end == "hollow":
    import bmesh
    lo, hi = bounds()
    top, wide_r = hi.z - lo.z, (hi.x - lo.x) / 2
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lid = [f for f in bm.faces if f.normal.z < -0.5 and f.calc_center_median().z - lo.z < top * 0.12
           and min(min(v.co.xy.length for v in f.verts), f.calc_center_median().xy.length) < wide_r * 0.9]
    bmesh.ops.delete(bm, geom=lid, context="FACES")
    bm.to_mesh(ob.data)
    bm.free()
    print(f"[prep] lid: {len(lid)} faces taken out")

ob.data.calc_loop_triangles()
before = len(ob.data.loop_triangles)
if before > budget:
    mod = ob.modifiers.new("budget", "DECIMATE")
    mod.ratio = budget / before
    bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.data.calc_loop_triangles()
lo, hi = bounds()
print(f"[prep] triangles {before} -> {len(ob.data.loop_triangles)}, bounds {tuple(round(c, 3) for c in lo)} {tuple(round(c, 3) for c in hi)}")
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", export_animations=False, export_yup=True)

if preview:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.render.resolution_x = scene.render.resolution_y = 512
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(hi - lo) * 1.1
    mid = (lo + hi) / 2
    cam.location = mid + Vector((0, -10, 0))
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.render.filepath = preview
    bpy.ops.render.render(write_still=True)
