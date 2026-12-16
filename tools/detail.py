from pathlib import Path

exec((Path(__file__).resolve().parent / "renderlib.py").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(ROOT / "models" / "Bruno.glb"))
arm = next(o for o in sc.objects if o.type == "ARMATURE")
for t in arm.animation_data.nla_tracks:
    t.mute = True
arm.animation_data.action = next(
    a for a in bpy.data.actions if a.name.startswith("Bruno_Idle")
)
sc.frame_set(0)
studio()
sc.render.film_transparent = False
sc.world.color = (0.024, 0.053, 0.075)
shot(1056, 896, 1.87, 7, 2, (-0.04, -0.24, 1.402))
render("Bruno", 20)
