"""A quick look at a model: size, faces, bones, and a picture from the front and the side.
blender -b --factory-startup -P tools/pipeline/peek.py -- <in.glb> <out.png>"""
import bpy, sys, math
from mathutils import Vector

src, dst = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)])
print(f"[peek] size x {hi.x-lo.x:.2f} y {hi.y-lo.y:.2f} z {hi.z-lo.z:.2f} | faces {sum(len(o.data.polygons) for o in meshes)} | bones {sum(len(o.data.bones) for o in bpy.context.scene.objects if o.type == 'ARMATURE')}")
mid, big = (lo + hi) / 2, max(hi - lo)
s = bpy.context.scene
s.render.engine = "BLENDER_WORKBENCH"; s.display.shading.light = "STUDIO"; s.display.shading.color_type = "TEXTURE"
s.render.resolution_x, s.render.resolution_y = 420, 420
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = big * 1.1; s.view_settings.view_transform = "Standard"
for name, way in (("a", Vector((0, -1, 0))), ("b", Vector((1, 0, 0))), ("c", Vector((0.7, -0.7, 0.35)))):
    cam.location = mid + way.normalized() * big * 3; cam.rotation_euler = (mid - cam.location).to_track_quat("-Z", "Y").to_euler()
    s.render.filepath = dst.replace(".png", f"_{name}.png"); bpy.ops.render.render(write_still=True)
