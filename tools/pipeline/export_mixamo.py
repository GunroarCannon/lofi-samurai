"""A Meshy T-pose model (no skeleton, no weapon) as a zip for Mixamo's auto-rigger.
blender -b --factory-startup -P tools/pipeline/export_mixamo.py -- <name> <height_m>
  reads  assets/source/<name>_meshy.glb
  writes exports/<name>_mixamo.zip (OBJ + MTL + PNG)
"""
import bpy, sys, zipfile
from pathlib import Path

args = sys.argv[sys.argv.index("--") + 1:]
name = args[0]
height = float(args[1]) if len(args) > 1 else 1.7
ROOT = Path(__file__).resolve().parents[2]
out = ROOT / "exports" / f"{name}_mixamo"
out.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / "assets" / "source" / f"{name}_meshy.glb"))
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in bpy.context.scene.objects:
    o.select_set(o in meshes)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = "body"
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# glTF splits every vertex along the texture seams. Join them again first: thinning a split mesh pulls the borders
# apart, and the finished fighter shows cracks in the skin.
import bmesh
bm = bmesh.new()
bm.from_mesh(body.data)
tall = max(v.co.z for v in bm.verts) - min(v.co.z for v in bm.verts)
n = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=tall * 1e-5)
print(f"[mixamo] seams joined: {n} -> {len(bm.verts)} vertices")
bm.to_mesh(body.data)
bm.free()

# slim: Mixamo and the browser both want a light mesh (the game builds its own optimized copy later)
faces = int(args[2]) if len(args) > 2 else 30000
before = len(body.data.polygons)
if before > faces:
    mod = body.modifiers.new("slim", "DECIMATE")
    mod.ratio = faces / before
    bpy.ops.object.modifier_apply(modifier=mod.name)
print(f"[mixamo] faces {before} -> {len(body.data.polygons)}")

# stand it on the floor, centred, at the requested height
zs = [v.co.z for v in body.data.vertices]
xs = [v.co.x for v in body.data.vertices]
ys = [v.co.y for v in body.data.vertices]
s = height / (max(zs) - min(zs))
cx, cy, z0 = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, min(zs)
for v in body.data.vertices:
    v.co.x = (v.co.x - cx) * s
    v.co.y = (v.co.y - cy) * s
    v.co.z = (v.co.z - z0) * s

tex = next(n for n in body.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
png = out / f"{name}.png"
image = tex.image
if max(image.size) > 2048:
    image.scale(2048, 2048)
image.filepath_raw = str(png)
image.file_format = "PNG"
image.save()

obj = out / f"{name}.obj"
# OBJ has no units and Mixamo reads it as centimetres
bpy.ops.wm.obj_export(filepath=str(obj), export_selected_objects=True, global_scale=100.0, export_materials=True, path_mode="STRIP")
(out / f"{name}.mtl").write_text(f"newmtl {body.data.materials[0].name}\nKd 1 1 1\nmap_Kd {png.name}\n")
archive = out.with_suffix(".zip")
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
    for f in (obj, out / f"{name}.mtl", png):
        z.write(f, f.name)
print(f"[mixamo] {archive} | {len(body.data.polygons)} faces | height {height:.2f} m | {archive.stat().st_size / 1e6:.1f} MB")
