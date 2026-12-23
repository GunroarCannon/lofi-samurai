"""A fighter on Mixamo's skeleton with every downloaded motion as a clip.
blender -b --factory-startup -P tools/pipeline/pack_fighter.py -- <name>
  reads  assets/source/<name>/mixamo/*.fbx (_character.fbx is the skinned body) and exports/<name>_mixamo/<name>.png
  writes assets/work/<name>/raw.glb and assets/work/<name>/clips.json

Bones lose their "mixamorig:" prefix (Hips, RightHand, ...). Clip names are "<slot>~<motion>", and the first motion
of each slot is also exported under the bare slot name ("5J"), so the game can ask for a slot.
"""
import bpy, json, sys
from pathlib import Path
from mathutils import Matrix, Quaternion

argv = sys.argv[sys.argv.index("--") + 1:]
name = argv[0]
ROOT = Path(__file__).resolve().parents[2]
work = ROOT / "assets" / "work" / name
work.mkdir(parents=True, exist_ok=True)
motions = ROOT / "assets" / "source" / name / "mixamo"
PREFIX = "mixamorig:"
LOOPS = ("idle", "walkF", "walkB", "dash", "crouch", "block", "crouchBlock", "airborne")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(motions / "_character.fbx"))
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH")
body.name = "body"

# the colour map we sent to Mixamo, on a plain material (the game draws its own toon shading)
png = ROOT / "exports" / f"{name}_mixamo" / f"{name}.png"
mat = bpy.data.materials.new(name)
mat.use_nodes = True
nt = mat.node_tree
for n in list(nt.nodes):
    if n.type != "OUTPUT_MATERIAL":
        nt.nodes.remove(n)
bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
bsdf.inputs["Roughness"].default_value = 1.0
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(str(png))
nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
nt.links.new(bsdf.outputs["BSDF"], nt.nodes["Material Output"].inputs["Surface"])
body.data.materials.clear()
body.data.materials.append(mat)

for b in rig.data.bones:
    if b.name.startswith(PREFIX):
        b.name = b.name[len(PREFIX):]
for g in body.vertex_groups:
    if g.name.startswith(PREFIX):
        g.name = g.name[len(PREFIX):]

# Mixamo's character file and its motion files do not share a rest pose. Re-express each motion's keys against
# the character's own rest so every bone ends up where the motion puts it.
# M = M_parent (Rp^-1 R) B; keeping M with rest R' gives B' = (R'^-1 Rp') (Rp^-1 R) B.
mine = {b.name: b for b in rig.data.bones}

def retarget(action, src):
    theirs = {(b.name[len(PREFIX):] if b.name.startswith(PREFIX) else b.name): b for b in src.data.bones}
    curves = {}
    for fc in action.fcurves:
        if '"' not in fc.data_path:
            continue
        bone, prop = fc.data_path.split('"')[1], fc.data_path.rsplit(".", 1)[1]
        curves.setdefault(bone, {})[(prop, fc.array_index)] = fc
    start = action.frame_range[0]
    for bone, b in mine.items():
        t = theirs.get(bone)
        if t is None:
            continue
        R, Rp = t.matrix_local, (t.parent.matrix_local if t.parent else Matrix())
        R2, Rp2 = b.matrix_local, (b.parent.matrix_local if b.parent else Matrix())
        C = R2.inverted() @ Rp2 @ Rp.inverted() @ R
        # a motion borrowed from a taller or shorter body: scale the hips' travel to this one
        k = (b.head_local.length / t.head_local.length) if (b.parent is None and t.head_local.length > 1e-6) else 1.0
        have = curves.get(bone, {})
        frames = sorted({round(k.co[0], 3) for fc in have.values() for k in fc.keyframe_points}) or [start]
        rot = [have.get(("rotation_quaternion", i)) for i in range(4)]
        loc = [have.get(("location", i)) for i in range(3)]
        out_q, out_l, prev = [], [], None
        for f in frames:
            q = Quaternion([fc.evaluate(f) if fc else (1.0, 0, 0, 0)[i] for i, fc in enumerate(rot)]).normalized()
            l = [(fc.evaluate(f) if fc else 0.0) * k for fc in loc]
            B = C @ Matrix.Translation(l) @ q.to_matrix().to_4x4()
            q2 = B.to_quaternion()
            if prev is not None and prev.dot(q2) < 0:
                q2.negate()
            prev = q2
            out_q.append(q2); out_l.append(B.to_translation())
        path = f'pose.bones["{bone}"]'
        for i in range(4):
            fc = rot[i] or action.fcurves.new(f"{path}.rotation_quaternion", index=i, action_group=bone)
            fc.keyframe_points.clear()
            fc.keyframe_points.add(len(frames))
            fc.keyframe_points.foreach_set("co", [v for f, q in zip(frames, out_q) for v in (f, q[i])])
        for i in range(3):
            fc = loc[i] or action.fcurves.new(f"{path}.location", index=i, action_group=bone)
            fc.keyframe_points.clear()
            fc.keyframe_points.add(len(frames))
            fc.keyframe_points.foreach_set("co", [v for f, l in zip(frames, out_l) for v in (f, l[i])])
        for fc in [*rot, *loc]:
            if fc:
                for k in fc.keyframe_points:
                    k.interpolation = "LINEAR"
                fc.update()

rig.animation_data_create()
clips, seen = {}, set()
for path in sorted(p for p in motions.glob("*.fbx") if not p.name.startswith("_")):
    group, _, rest = path.stem.partition("__")
    before_o, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=str(path))
    action = next(iter(set(bpy.data.actions) - before_a), None)
    if action is None:
        continue
    start, end = (int(round(x)) for x in action.frame_range)
    for fc in action.fcurves:
        fc.data_path = fc.data_path.replace(PREFIX, "")
    retarget(action, next(o for o in set(bpy.data.objects) - before_o if o.type == "ARMATURE"))
    for o in set(bpy.data.objects) - before_o:
        bpy.data.objects.remove(o)
    clip = f"{group}~{rest}"
    for label in [clip] + ([group] if group not in seen else []):
        t = rig.animation_data.nla_tracks.new()
        t.name = label
        s = t.strips.new(label, 1, action)
        s.action_frame_start, s.action_frame_end = start, end
        clips[label] = {"frames": max(2, end - start + 1), "loop": group in LOOPS, "slot": group, "source": path.name}
    seen.add(group)
    action.use_fake_user = True
rig.animation_data.action = None

out = work / "raw.glb"
bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_animations=True, export_animation_mode="NLA_TRACKS",
                          export_skins=True, export_yup=True, export_image_format="JPEG", export_jpeg_quality=90,
                          export_optimize_animation_size=True, export_apply=False, export_morph=False)
(work / "clips.json").write_text(json.dumps(clips, indent=1))
print(f"[pack] {name}: {len(clips)} clips, {len(body.data.polygons)} faces, {out.stat().st_size / 1e6:.1f} MB", flush=True)
