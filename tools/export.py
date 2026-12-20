from pathlib import Path

folder = Path(__file__).resolve().parent
for f in ("build.py", "renderlib.py"):
    exec((folder / f).read_text())
collection("Props • separate")
props = [prop(0), prop(0, 1), prop(1), prop(2)]
out = ROOT / "models"
out.mkdir(exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0


def export(root, name):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = root
    for o in [root] + list(root.children_recursive):
        o.select_set(True)
    rig = root.type == "ARMATURE"
    if rig:
        for track in root.animation_data.nla_tracks:
            track.mute = False
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=str(out / (name + ".glb")),
        export_format="GLB",
        use_selection=True,
        export_animations=rig,
        export_animation_mode="NLA_TRACKS",
        export_force_sampling=True,
        export_rest_position_armature=True,
        export_current_frame=False,
        export_anim_slide_to_zero=True,
        export_optimize_animation_size=False,
    )
    if rig:
        for track in root.animation_data.nla_tracks:
            track.mute = True
        for p in root.pose.bones:
            p.matrix_basis = Matrix.Identity(4)


# Game-only characters stay outside the original studio lineup.
extras = [
    (3, "Slug", "bruiser"), (4, "Vince", "cardsharp"),
    (5, "Iris", "flapper"), (6, "Leon", "club regular"),
]
selected = [item for item in extras if f"--{item[1].lower()}-only" in sys.argv]
for index, name, role in selected or extras:
    extra = actor(index, name + " • " + role)
    export(extra, name)
    extra.users_collection[0].hide_render = True
    extra.users_collection[0].hide_viewport = True
if selected:
    sys.exit(0)

for root, name in zip(
    cast + cars + props, "Rook Bruno Nell Regent Lark Pearl Onyx Orchestra Duet".split()
):
    export(root, name)
studio()
# Resting lineup with two looping clips on the NLA timeline
for i, arm in enumerate(cast):
    arm.location.x = [-1.94, 0, 1.94][i]
    arm.rotation_euler.z = rad([4, -11, -25][i])
    for j, track in enumerate(arm.animation_data.nla_tracks):
        strip = track.strips[0]
        if j:
            strip.frame_start = 74
            strip.frame_end = 90
            strip.repeat = 4
        track.mute = False
for i, o in enumerate(cars):
    o.location = ((-2.757 + i * 5.514), 4.78, 0.465)
    o.rotation_euler.z = rad(-26 if i == 0 else 206)
for i, o in enumerate(props):
    o.location = ([-2.269, -1.678, -0.259, 1.567][i], -1.405, [0.137, 0.137, 0.279, 0.172][i])
    o.rotation_euler.x = rad(-90)
collection("Studio • plinths")
floor = mat("Sound stage", "12232e", 0.15, 0.52)
stone = mat("Midnight enamel", "203747", 0.27, 0.41)
brass = mat("Inlaid brass", "be8242", 0.56, 0.37)
start()
box((0, 0, -0.065), (64, 64, 0.12), floor)
for i in range(3):
    y = 1.464 + 0.157 * i
    box((0, y + 9, 0.078 + i * 0.155), (22, 18, 0.155), stone, 0.027)
    box((0, y - 0.003, 0.105 + i * 0.155), (14.8, 0.01, 0.016), brass)
for a in [-1, 1]:
    for j in [0, 1, 2]:
        x = a * (3.9 + j * 0.139)
        bar((x, 0.10, 0), (x, -7, 0), 0.021, 0.009, brass)
        bar((x, 0.10, 0), (x + a * 1.37, 1.47, 0), 0.021, 0.009, brass)
for x in [-1.94, 0, 1.94]:
    for radius in [0.78, 0.82]:
        tor((x, 0, 0.001), radius, 0.006, brass, Z, 64, 5)
box((0, -1.42, 0.044), (4.94, 0.79, 0.099), stone, 0.039)
box((0, -1.42, 0.056), (4.95, 0.8, 0.018), brass, 0.008)
for x in [-1.869, -0.116, 1.745]:
    box((x, -1.42, 0.106), (1.461, 0.645, 0.023), ink, 0.008)
finish("Marquee")
light("Garage softbox", (-3.56, 5.5, 7), 1150, 5, (1, 0.806, 0.624))
sc.frame_start = 1
sc.frame_end = 137
sc.frame_set(1)
for n, fr in [("IDLE   /   3s", 1), ("RUN   /   4 loops", 74)]:
    sc.timeline_markers.new(n, frame=fr)
shot(1920, 1080, 12.04, 29, 0, (0, 2.18, 1.03))
sc.render.film_transparent = False
sc.cycles.samples = 32
sc.render.filepath = "//previews/Gallery.png"
sc.world.color = (0.17, 0.224, 0.286)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = cast[0]
for sp in bpy.context.screen.areas:
    if sp.type == "VIEW_3D":
        space = sp.spaces.active
        space.overlay.show_overlays = False
        space.shading.color_type = "MATERIAL"
        space.shading.light = "STUDIO"
        space.shading.studio_light = "paint.sl"
        space.shading.show_cavity = True
        space.shading.cavity_type = "WORLD"
        space.region_3d.view_perspective = "CAMERA"
        space.region_3d.view_camera_zoom = 10
sc["Notes"] = "Play frames 1–72 for idle, 74–137 for run. Toggle overlays for armatures. Metric units."
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "Gilt and Lead.blend"), compress=True)
