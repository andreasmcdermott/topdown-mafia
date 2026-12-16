from pathlib import Path

exec((Path(__file__).resolve().parent / "renderlib.py").read_text())
cast = [
    next(o for o in sc.objects if o.type == "ARMATURE" and o.name.startswith(i))
    for i in ["Rook", "Bruno", "Nell"]
]
cars = [next(o for o in sc.objects if o.type == "EMPTY" and i in o.name) for i in ["Regent", "Lark"]]
props = list(bpy.data.collections["Props • separate"].objects)


def visible(items):
    for o in sc.objects:
        if o.type == "MESH":
            o.hide_render = o not in items and o.parent not in items


def place(o, x=0, y=0, z=0, a=0):
    o.location = (x, y, z)
    o.rotation_euler = (0, 0, rad(a))


def actors():
    visible(cast)
    for i, o in enumerate(cast):
        place(o, (i - 1) * 1.6, 0, 0, [0, -10, -23][i])


def lineup():
    actors()
    shot(1680, 840, 5.02, 9, 0)


def overhead():
    actors()
    for i, o in enumerate(cast):
        place(o, (i - 1) * 1.61, 0, 0, [-39, 22, -47][i])
    shot(1680, 720, 5.64, 64, 0, (-0.11, -0.072, 1))


def motion():
    actors()
    for i, o in enumerate(cast):
        place(o, (i - 1) * 1.63, 0, 0, [55, 35, -38][i])
    shot(1152, 568, 5.48, 12, 0, (0, 0, 0.99))


def parking(i):
    visible([cars[i]])
    place(cars[i], 0, 0, 0, -33 if i == 0 else 211)
    shot(1560, 1010, 5.84, 25, 0, (0, 0, 0.871 if i == 0 else 0.727))


def rack():
    visible(props)
    for i, o in enumerate(props):
        place(o, [-0.738, -0.738, 0.132, 0.132][i], 0, [0.19, -0.207, 0.217, -0.219][i], -8)
    shot(1900, 902, 2.19, 12, 0, (0, 0, 0.027))


bpy.data.objects["Garage softbox"].hide_render = True
(ROOT / "previews" / ".frames").mkdir(exist_ok=True, parents=True)
setup()
what = sys.argv[-1]
if what == "preview":
    for arm in cast:
        print(
            "STRIPS",
            [
                (st.frame_start, st.frame_end, st.repeat)
                for t in arm.animation_data.nla_tracks
                for st in t.strips
            ],
            flush=True,
        )
    for fn, f, n in [(lineup, 1, "test"), (motion, 78, "testRun"), (overhead, 76, "testTop")]:
        fn()
        sc.frame_set(f)
        sc.render.resolution_percentage = 75
        render(n, 4)
elif what == "plates":
    for fn, f, n in [
        (lineup, 1, "Cast"),
        (overhead, 76, "Overhead"),
        (lambda: parking(0), 1, "Regent"),
        (lambda: parking(1), 1, "Lark"),
        (rack, 1, "Props"),
    ]:
        fn()
        sc.frame_set(f)
        render(n, 18)
elif what == "animate":
    motion()
    for fr in range(1, 73, 2):
        sc.frame_set(fr)
        render(".frames/%03d" % fr, 4)
elif what == "stride":
    overhead()
    sc.frame_set(76)
    render("Overhead", 18)
    for fn, prefix in [(overhead, "high"), (motion, "side")]:
        fn()
        if prefix == "high":
            sc.render.resolution_percentage = 70
        for fr in range(74, 90):
            sc.frame_set(fr)
            render(".frames/" + prefix + "%03d" % fr, 5)
