"""A new body on Lofi's skeleton: no Mixamo visit needed. The joints are moved to where they are in the new body, the skin is
weighted automatically, and every motion Lofi has is translated to the new proportions.
blender -b --factory-startup -P tools/pipeline/fit_fighter.py -- <name> [picture.png]
  reads  assets/source/<name>_meshy.glb, assets/source/lofi/mixamo/*.fbx, tools/pipeline/fits.json
  writes assets/work/<name>/raw.glb and clips.json (then: node tools/pipeline/clean_fighter.mjs)
"hair" gives every lock of hair a chain of bones Hair<lock>_0..2 (found by colour); the game moves those too.
A body with "tail" instead of legs gets a chain of bones Tail0..n there; the game moves those itself.
In fits.json "extra" names more folders of motions (assets/source/<extra>/mixamo) and "skip" the slots of Lofi's it has no use for."""
import bpy, bmesh, json, sys, time
from pathlib import Path
from mathutils import Matrix, Quaternion, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
name = argv[0]
ROOT = Path(__file__).resolve().parents[2]
fit = json.loads((ROOT / "tools/pipeline/fits.json").read_text())[name]
work = ROOT / "assets" / "work" / name
work.mkdir(parents=True, exist_ok=True)
motions = ROOT / "assets" / "source" / "lofi" / "mixamo"
PREFIX = "mixamorig:"
LOOPS = ("idle", "walkF", "walkB", "dash", "crouch", "block", "crouchBlock", "airborne")
t0 = time.time()
say = lambda *a: print(f"[fit] {time.time() - t0:5.0f}s", name, *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

# ---- the body: seams joined, thinned, standing on the floor at its real height
bpy.ops.import_scene.gltf(filepath=str(ROOT / "assets/source" / f"{name}_meshy.glb"))
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in bpy.context.scene.objects: o.select_set(o in meshes)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in [o for o in bpy.data.objects if o is not body]: bpy.data.objects.remove(o)
body.name = "body"
co = [v.co for v in body.data.vertices]
lo = Vector([min(c[i] for c in co) for i in range(3)]); hi = Vector([max(c[i] for c in co) for i in range(3)])
mid, big = (lo + hi) / 2, max(hi - lo)
px, scale = big * 1.1 / 420, fit["height"] / (hi.z - lo.z)
to = Matrix.Scale(scale, 4) @ Matrix.Translation(Vector((-mid.x, -mid.y, -lo.z)))
place = lambda p, mirror=False: to @ Vector((mid.x + (p[0] - 210) * px * (-1 if mirror else 1), mid.y + (p[2] - 210) * px, mid.z - (p[1] - 210) * px))
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=big * 1e-5)
bm.to_mesh(body.data); bm.free()
m = body.modifiers.new("slim", "DECIMATE"); m.ratio = min(1, 30000 / len(body.data.polygons)); bpy.ops.object.modifier_apply(modifier=m.name)
body.data.transform(to)
for p in body.data.polygons: p.use_smooth = True
say("body", len(body.data.polygons), "faces")

# one plain material with the painted colours (the game does its own shading)
tex = next(n for n in body.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE")
image = tex.image
if max(image.size) > 2048: image.scale(2048, 2048)
mat = bpy.data.materials.new(name); mat.use_nodes = True
nt = mat.node_tree; bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); bsdf.inputs["Roughness"].default_value = 1.0
t = nt.nodes.new("ShaderNodeTexImage"); t.image = image; nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
body.data.materials.clear(); body.data.materials.append(mat)

# ---- the skeleton, straightened to metres, then each joint moved into the new body
before = set(bpy.data.objects)
bpy.ops.import_scene.fbx(filepath=str(motions / "_character.fbx"))
new = set(bpy.data.objects) - before
rig = next(o for o in new if o.type == "ARMATURE")
for o in new - {rig}: bpy.data.objects.remove(o)
if rig.animation_data: rig.animation_data_clear()
for o in bpy.context.selected_objects: o.select_set(False)
rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for b in rig.data.bones: b.name = b.name.removeprefix(PREFIX)

goal = {}
for k in ("Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "HeadTop_End"): goal[k] = place(fit[k])
right_is_left = rig.data.bones["RightArm"].head_local.x < 0          # which side of the picture is the fighter's right
for part in ("Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase", "Toe_End"):
    if part in fit:
        goal["Right" + part] = place(fit[part], not right_is_left); goal["Left" + part] = place(fit[part], right_is_left)
ends = {"RightHand": place(fit["HandEnd"], not right_is_left), "LeftHand": place(fit["HandEnd"], right_is_left)}

bpy.ops.object.mode_set(mode="EDIT")
eb = rig.data.edit_bones
old = {b.name: (b.head.copy(), b.tail.copy(), b.matrix.copy()) for b in eb}
if "tail" in fit:
    for b in [b for b in eb if any(s in b.name for s in ("UpLeg", "Leg", "Foot", "Toe"))]: eb.remove(b)
for b in eb: b.use_connect = False
order = [b for b in eb]
spots = {}
for b in order:
    if b.name in goal: spots[b.name] = goal[b.name]
    else:
        # fingers and anything unnamed: same place relative to the hand, turned with it
        spots[b.name] = None
def child_goal(b):
    if b.name in ends: return ends[b.name]
    kids = [c for c in b.children if c.name in goal]
    prefer = {"Hips": "Spine", "Spine2": "Neck"}.get(b.name)
    for c in kids:
        if c.name == prefer or (prefer is None): return goal[c.name]
    return None
turn = {}
for b in order:
    h0, t0_, m0 = old[b.name]
    head = spots[b.name]
    if head is None:
        p = b.parent; ph0 = old[p.name][0]; q = turn[p.name]; k = (ends.get(p.name, p.tail) - p.head).length / max(1e-6, (old[p.name][1] - ph0).length) if p.name in ends else 1.0
        head = p.head + q @ (h0 - ph0) * min(1.6, k)
    aim = child_goal(b)
    d0 = (t0_ - h0).normalized()
    d1 = (aim - head).normalized() if aim is not None and (aim - head).length > 1e-4 else (turn[b.parent.name] @ d0 if b.parent else d0)
    q = d0.rotation_difference(d1); turn[b.name] = q
    length = (aim - head).length if aim is not None else max(0.03, (t0_ - h0).length)
    z = q @ (m0.to_3x3() @ Vector((0, 0, 1)))
    b.head = head; b.tail = head + d1 * max(0.02, length); b.align_roll(z)
if "tail" in fit:
    pts = [place(p) for p in fit["tail"]]
    last = eb["Hips"]
    for i, p in enumerate(pts[:-1]):
        n = eb.new(f"Tail{i}"); n.head = p; n.tail = pts[i + 1]; n.parent = last; n.align_roll(Vector((0, -1, 0))); last = n
bpy.ops.object.mode_set(mode="OBJECT")
say("skeleton", len(rig.data.bones), "bones")

# ---- skin
for o in bpy.context.selected_objects: o.select_set(False)
body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
soft = [b for b in rig.data.bones if b.name.endswith("_End") or "HandMiddle" in b.name or "HandIndex" in b.name or "HandThumb" in b.name or "HandRing" in b.name or "HandPinky" in b.name]
for b in soft: b.use_deform = False
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
bare = [v.index for v in body.data.vertices if sum(g.weight for g in v.groups) < 1e-3]
say("skin: vertices the heat did not reach", len(bare))
if bare:
    # they take the weights of the nearest vertex that has some
    from mathutils.kdtree import KDTree
    ok = [v for v in body.data.vertices if sum(g.weight for g in v.groups) >= 1e-3]
    if not ok:                                                          # the heat solver refused the whole mesh: nearest bones by distance
        segs = [(b.name, b.head_local.copy(), b.tail_local.copy()) for b in rig.data.bones if b.use_deform]
        for n, *_ in segs:
            if n not in body.vertex_groups: body.vertex_groups.new(name=n)
        for v in body.data.vertices:
            ds = []
            for n, a, b in segs:
                ab = b - a; f = max(0, min(1, (v.co - a).dot(ab) / max(1e-9, ab.length_squared))); ds.append(((v.co - (a + ab * f)).length, n))
            ds.sort(); top = ds[:4]; w = [1 / (d + 0.01) ** 5 for d, _ in top]; s = sum(w)
            for (d, n), x in zip(top, w): body.vertex_groups[n].add([v.index], x / s, "REPLACE")
        say("skin: weighted by distance")
    else:
        kd = KDTree(len(ok))
        for i, v in enumerate(ok): kd.insert(v.co, i)
        kd.balance()
        for i in bare:
            _, j, _ = kd.find(body.data.vertices[i].co)
            for g in ok[j].groups: body.vertex_groups[g.group].add([i], g.weight, "REPLACE")

# ---- hair: every lock gets its own chain. A tip is the end of a lock: the point of the hair furthest from the crown for
# some way round. The chain runs from there back up along the hair, and the skin follows it more and more toward the tip.
if "hair" in fit:
    import colorsys, heapq
    import numpy as np
    h = fit["hair"]; me = body.data; W, H = image.size; pix = np.array(image.pixels[:], dtype=np.float32).reshape(H, W, 4)
    uv = me.uv_layers.active.data; tone = {}
    for l in me.loops:
        u = uv[l.index].uv; c = pix[int((u.y % 1) * H) % H, int((u.x % 1) * W) % W]; tone.setdefault(l.vertex_index, []).append(c[:3])
    neck, crown = goal["Neck"].z, goal["HeadTop_End"]
    def is_hair(v):
        if v.co.z < neck - 0.06 or v.index not in tone: return False
        a, b, c = colorsys.rgb_to_hsv(*np.median(np.array(tone[v.index]), axis=0)); return h["hue"][0] <= a <= h["hue"][1] and b >= h["sat"]
    hairy = {v.index for v in me.vertices if is_hair(v)}
    near = {i: [] for i in hairy}
    for e in me.edges:
        a, b = e.vertices
        if a in hairy and b in hairy: d = (me.vertices[a].co - me.vertices[b].co).length; near[a].append((b, d)); near[b].append((a, d))
    def walk(starts):
        far, frm, q = {i: 0.0 for i in starts}, {}, [(0.0, i) for i in starts]
        while q:
            d, i = heapq.heappop(q)
            if d > far[i]: continue
            for j, w in near[i]:
                if d + w < far.get(j, 1e9): far[j] = d + w; frm[j] = i; heapq.heappush(q, (d + w, j))
        return far, frm
    top = min(hairy, key=lambda i: (me.vertices[i].co - crown).length)
    far, frm = walk([top])
    say("hair:", len(hairy), "corners,", len(far), "reached from the crown")
    tips = []
    for i in sorted(far, key=far.get, reverse=True):
        p = me.vertices[i].co
        if far[i] < h["below"] * h["long"] or p.z > crown.z - 0.16: continue
        if all((p - me.vertices[j].co).length > h["apart"] for j in tips) and all(far[j] <= far[i] + 1e-6 for j, _ in near[i]): tips.append(i)
    paths = []
    for i in tips:
        way = [i]
        while way[-1] in frm: way.append(frm[way[-1]])
        run, at, marks = 0.0, 0, [me.vertices[i].co.copy()]
        for a, b in zip(way, way[1:]):
            run += (me.vertices[a].co - me.vertices[b].co).length
            if run >= h["long"] / 3 * len(marks): marks.append(me.vertices[b].co.copy())
            if len(marks) == 4: break
        if len(marks) == 4: paths.append((i, marks[::-1]))
    for o in bpy.context.selected_objects: o.select_set(False)
    rig.select_set(True); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode="EDIT"); eb = rig.data.edit_bones
    for k, (_, m) in enumerate(paths):
        last = eb["Head"]
        for j in range(3): n = eb.new(f"Hair{k}_{j}"); n.head = m[j]; n.tail = m[j + 1]; n.parent = last; n.align_roll(Vector((0, -1, 0))); last = n
    bpy.ops.object.mode_set(mode="OBJECT")
    # which lock a corner belongs to: the tip it is nearest to along the hair, shared where two are about as near
    reachs = [walk([i])[0] for i, _ in paths]; share = {}
    for i in far:
        d = sorted((r.get(i, 9.0), k) for k, r in enumerate(reachs))[:2]; w = {}
        for x, k in d:
            s = np.exp(-(x - d[0][0]) / 0.018); t = max(0.0, min(3.0, (h["long"] - x) / h["long"] * 3)); t = t if x < h["long"] else 0.0   # 0 at the scalp, 3 at the tip
            ease = min(1.0, t); j = min(2, int(t)); f = t - j
            w[f"Hair{k}_{j}"] = w.get(f"Hair{k}_{j}", 0) + s * ease * (1 if j == 2 or t < 1 else 1 - f * 0.5)
            if t >= 1 and j < 2: w[f"Hair{k}_{j + 1}"] = w.get(f"Hair{k}_{j + 1}", 0) + s * f * 0.5
            w["Head"] = w.get("Head", 0) + s * (1 - ease)
        t = sum(w.values()); share[i] = {n: x / t for n, x in w.items()}
    # evened out over the neighbours, so no lock tears off the next
    for _ in range(4):
        to = {}
        for i in share:
            w = {n: x * 0.5 for n, x in share[i].items()}; ns = [j for j, _ in near[i] if j in share] or [i]
            for j in ns:
                for n, x in share[j].items(): w[n] = w.get(n, 0) + x * 0.5 / len(ns)
            to[i] = w
        share = to
    for n in ["Head"] + [f"Hair{k}_{j}" for k in range(len(paths)) for j in range(3)]:
        if n not in body.vertex_groups: body.vertex_groups.new(name=n)
    rest = [i for i in hairy if i not in share]
    for i in list(share) + rest:
        for g in list(me.vertices[i].groups): body.vertex_groups[g.group].remove([i])
        for n, x in (share.get(i) or {"Head": 1.0}).items():
            if x > 0.004: body.vertex_groups[n].add([i], x, "REPLACE")
    say("hair:", len(paths), "locks of 3 bones,", len(rest), "loose corners held by the head", [tuple(round(x, 2) for x in m[3]) for _, m in paths])

# ---- the motions
mine = {b.name: b for b in rig.data.bones}
def retarget(action, src):
    theirs = {b.name.removeprefix(PREFIX): b for b in src.data.bones}
    curves = {}
    for fc in list(action.fcurves):
        bone = fc.data_path.split('"')[1] if '"' in fc.data_path else ""
        if bone not in mine or bone.startswith(("Tail", "Hair")): action.fcurves.remove(fc); continue
        curves.setdefault(bone, {})[(fc.data_path.rsplit(".", 1)[1], fc.array_index)] = fc
    start = action.frame_range[0]
    rot3 = lambda mx: mx.to_3x3().normalized()
    for bone, b in mine.items():
        t = theirs.get(bone)
        if t is None or bone.startswith(("Tail", "Hair")): continue
        R, Rp = rot3(t.matrix_local), rot3(t.parent.matrix_local) if t.parent else Matrix.Identity(3)
        R2, Rp2 = rot3(b.matrix_local), rot3(b.parent.matrix_local) if b.parent else Matrix.Identity(3)
        world = rot3(src.matrix_world)                                  # their armature lies in its own axes
        if t.parent is None: Rp, Rp2 = Matrix.Identity(3), Matrix.Identity(3)
        have = curves.get(bone, {})
        frames = sorted({round(k.co[0], 3) for fc in have.values() for k in fc.keyframe_points}) or [start]
        rot = [have.get(("rotation_quaternion", i)) for i in range(4)]; loc = [have.get(("location", i)) for i in range(3)]
        k = b.head_local.z / max(1e-6, (src.matrix_world @ t.head_local).z) * src.matrix_world.to_scale().x if t.parent is None else 0
        C = (R2.inverted() @ (world @ R)) if t.parent is None else (R2.inverted() @ Rp2 @ Rp.inverted() @ R)
        out_q, out_l, prev = [], [], None
        for f in frames:
            q = Quaternion([fc.evaluate(f) if fc else (1.0, 0, 0, 0)[i] for i, fc in enumerate(rot)]).normalized()
            q2 = (C @ q.to_matrix()).to_quaternion()
            if prev is not None and prev.dot(q2) < 0: q2.negate()
            prev = q2; out_q.append(q2)
            out_l.append(C @ (Vector([fc.evaluate(f) if fc else 0.0 for fc in loc]) * k))
        for fc in have.values(): action.fcurves.remove(fc)
        path = f'pose.bones["{bone}"]'
        for i in range(4):
            fc = action.fcurves.new(f"{path}.rotation_quaternion", index=i, action_group=bone); fc.keyframe_points.add(len(frames)); fc.keyframe_points.foreach_set("co", [x for f, q in zip(frames, out_q) for x in (f, q[i])])
            for p in fc.keyframe_points: p.interpolation = "LINEAR"
            fc.update()
        if t.parent is None:
            for i in range(3):
                fc = action.fcurves.new(f"{path}.location", index=i, action_group=bone); fc.keyframe_points.add(len(frames)); fc.keyframe_points.foreach_set("co", [x for f, l in zip(frames, out_l) for x in (f, l[i])])
                for p in fc.keyframe_points: p.interpolation = "LINEAR"
                fc.update()

rig.animation_data_create()
clips, seen = {}, set()
files = sorted(p for p in motions.glob("*.fbx") if not p.name.startswith("_") and p.stem.partition("__")[0] not in fit.get("skip", []))
for more in fit.get("extra", []): files += sorted((ROOT / "assets" / "source" / more / "mixamo").glob("*.fbx"))
reach = {}
for path in files:
    group, _, rest = path.stem.partition("__")
    before_o, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=str(path))
    action = next(iter(set(bpy.data.actions) - before_a), None)
    if action is None: continue
    start, end = (int(round(x)) for x in action.frame_range)
    for fc in action.fcurves: fc.data_path = fc.data_path.replace(PREFIX, "")
    retarget(action, next(o for o in set(bpy.data.objects) - before_o if o.type == "ARMATURE"))
    for o in set(bpy.data.objects) - before_o: bpy.data.objects.remove(o)
    clip = f"{group}~{rest}"
    if group == "fist":
        # when each blow is furthest out: which limb, how far in front of the hips, how high (as fractions of the clip)
        rig.animation_data.action = action; rows = []
        for f in range(start, end + 1):
            bpy.context.scene.frame_set(f); hips = rig.pose.bones["Hips"].head
            rows.append(max(((hips.y - rig.pose.bones[n].head.y, n, rig.pose.bones[n].head.z) for n in ("RightHand", "LeftHand", "RightFoot", "LeftFoot") if n in rig.pose.bones), key=lambda r: r[0]))
        tops = [i for i in range(1, len(rows) - 1) if rows[i][0] >= rows[i - 1][0] and rows[i][0] > rows[i + 1][0] and rows[i][0] > 0.6 * max(r[0] for r in rows)]
        reach[clip] = [[round(i / (len(rows) - 1), 3), rows[i][1], round(rows[i][0], 2), round(rows[i][2], 2)] for i in tops]; rig.animation_data.action = None
    for label in [clip] + ([group] if group not in seen else []):
        t = rig.animation_data.nla_tracks.new(); t.name = label
        s = t.strips.new(label, 1, action); s.action_frame_start, s.action_frame_end = start, end
        clips[label] = {"frames": max(2, end - start + 1), "loop": group in LOOPS, "slot": group, "source": path.name}
    seen.add(group); action.use_fake_user = True
rig.animation_data.action = None
say(len(clips), "clips")
if reach: (work / "reach.json").write_text(json.dumps(reach, indent=1))

out = work / "raw.glb"
bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_animations=True, export_animation_mode="NLA_TRACKS", export_skins=True, export_yup=True,
                          export_image_format="JPEG", export_jpeg_quality=90, export_optimize_animation_size=True, export_apply=False, export_morph=False)
(work / "clips.json").write_text(json.dumps(clips, indent=1))
say(f"done, {out.stat().st_size / 1e6:.1f} MB")

# ---- a contact sheet: the rest pose and a few motions, to see at once whether the skin holds
if len(argv) > 1:
    sc = bpy.context.scene; sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "TEXTURE"; sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x = sc.render.resolution_y = 300
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = fit["height"] * 1.35
    c = Vector((0, 0, fit["height"] * 0.5)); cam.location = c + Vector((3, -5, 1.2)); cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    for tr in rig.animation_data.nla_tracks: tr.mute = True
    acts = {tr.name: tr.strips[0].action for tr in rig.animation_data.nla_tracks}
    for i, (clip, f) in enumerate([("", 0), ("idle", 0.2), ("walkF", 0.3), ("dash", 0.5), ("5J", 0.5), ("5JJJ", 0.45), ("K", 0.6), ("2J", 0.5), ("hitHeavy", 0.4), ("ko", 0.95)]):
        a = acts.get(clip); rig.animation_data.action = a
        if a is None: rig.data.pose_position = "REST"
        else: rig.data.pose_position = "POSE"; r = a.frame_range; sc.frame_set(int(r[0] + (r[1] - r[0]) * f))
        sc.render.filepath = argv[1].replace(".png", f"_{i}.png"); bpy.ops.render.render(write_still=True)
    say("pictures")
