import bpy, struct, json, math
from pathlib import Path
from mathutils.bvhtree import BVHTree


def coat_clearance(arm):
    mesh = next(o for o in arm.children if o.vertex_groups)
    groups = {g.index: g.name for g in mesh.vertex_groups}

    def faces(prefix):
        ids = {v.index for v in mesh.data.vertices
               if any(g.weight > 0 and groups[g.group].startswith(prefix) for g in v.groups)}
        return [tuple(p.vertices) for p in mesh.data.polygons if ids.intersection(p.vertices)]

    fabric = faces("Coat")
    legs = faces(("Thigh", "Shin", "Foot"))
    assert fabric and legs

    def check():
        posed = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())
        points = [v.co for v in posed.data.vertices]
        coat = BVHTree.FromPolygons(points, fabric)
        assert not coat.overlap(BVHTree.FromPolygons(points, legs)), (
            mesh.name, arm.animation_data.action.name, bpy.context.scene.frame_current
        )

    return check

root = Path(__file__).resolve().parents[1]
for file in sorted((root / "models").glob("*.glb")):
    g = file.read_bytes()
    d = json.loads(g[20 : 20 + struct.unpack("<I", g[12:16])[0]])
    tris = sum(d["accessors"][p["indices"]]["count"] // 3 for m in d["meshes"] for p in m["primitives"])
    print(
        file.stem,
        tris,
        "tris",
        [
            (a["name"], len(a["channels"]), d["accessors"][a["samplers"][0]["input"]]["max"])
            for a in d.get("animations", [])
        ],
        flush=True,
    )
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(file))
    sc = bpy.context.scene
    arms = [o for o in sc.objects if o.type == "ARMATURE"]
    guest = file.stem in ["Iris", "Leon"]
    if guest or file.stem in ["Bruno", "Rook", "Nell", "Slug", "Vince"]:
        assert len(arms) == 1 and len(arms[0].pose.bones) == (17 if file.stem in ["Rook", "Nell"] else 15)
        arm = arms[0]
        clearance = coat_clearance(arm) if "CoatHem" in arm.pose.bones else None
        for t in arm.animation_data.nla_tracks:
            t.mute = True
        expected = {"Idle", "Run"}
        if guest:
            expected.update(["Swing", "Charleston"])
            expected.update(["Sing"] if file.stem == "Iris" else ["Piano", "Bass"])
        assert {a["name"] for a in d["animations"]} == {file.stem + "_" + n for n in expected}
        for act in bpy.data.actions:
            ad = arm.animation_data
            ad.action = act
            end = int(act.frame_range[1])
            poses = []
            for frame in [0, end // 2, end]:
                sc.frame_set(frame)
                poses.append([v for b in arm.pose.bones for row in b.matrix for v in row])
            diff = lambda a, b: max(abs(v - w) for v, w in zip(a, b))
            print(
                "motion",
                act.name,
                act.frame_range,
                diff(*poses[:2]),
                "seam",
                diff(poses[0], poses[2]),
                flush=True,
            )
            assert diff(*poses[:2]) > 0.005 and diff(poses[0], poses[2]) < 0.001
            if clearance:
                for frame in range(end):
                    sc.frame_set(frame)
                    clearance()
    if file.stem in ["Regent", "Lark"]:
        assert len([o for o in sc.objects if o.type == "MESH"]) == 5
print("PASS", flush=True)
