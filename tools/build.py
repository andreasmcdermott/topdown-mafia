"""Gilt & Lead | original miniature crime-noir set, Blender 5.2."""

import bpy, bmesh, math, os, sys
from mathutils import Vector as V, Matrix, Quaternion
from functools import partial
from math import sin, cos, pi, radians as rad
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = "METRIC"
Z = V((0, 0, 1))
X = V((1, 0, 0))
Y = V((0, 1, 0))


def lin(h):
    return tuple((int(h[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def mat(name, h, metal=0, r=0.59):
    m = bpy.data.materials.new(name)
    m.diffuse_color = lin(h)
    m.metallic = metal
    m.roughness = r
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    for i, x in [("Base Color", lin(h)), ("Metallic", metal), ("Roughness", r)]:
        p.inputs[i].default_value = x
    return m


ink = mat("Carbon", "131724")
black = mat("Jet felt", "202534")
shadow = mat("Shadow", "321d25")
sole = mat("Leather soles", "191620")
boot = mat("Cordovan", "482327", 0.12, 0.32)
red = mat("Silk • vermilion", "d82b26", 0.08, 0.36)
wine = mat("Oxblood", "71182a")
wool = mat("Carmine", "b22032")
scarlet = mat("Ruby lapels", "e14038")
cream = mat("Shirting", "fff1cf")
linen = mat("Pressed linen", "fff9e8")
tan = mat("Oatmeal gabardine", "d5b37b")
sand = mat("Turned collar", "f9d69b")
belt = mat("Burnished leather", "75402a")
gold = mat("Old gold", "edac48", 0.72, 0.28)
pale = mat("Champagne", "ffe0a0", 0.53, 0.29)
silver = mat("Nickel", "c5d4db", 0.8, 0.25)
slate = mat("Blue steel", "465369", 0.7, 0.32)
gun = mat("Blued", "252b3c", 0.66, 0.32)
ebony = mat("Ebonite", "121623", 0.22, 0.32)
wood = mat("Walnut", "944325", 0.12, 0.34)
grain = mat("Burl", "512424", 0.06, 0.39)
blue = mat("Petrol worsted", "18404a")
teal = mat("Satin peak", "326271", 0.07, 0.43)
pin = mat("Chalk stripe", "65848a")
skin1 = mat("Sienna", "ca7950")
skin2 = mat("Umber", "995136")
skin3 = mat("Peach", "f2a17a")
hair = mat("Espresso", "291b24")
copper = mat("Auburn", "722130")
lightHair = mat("Chestnut", "ab4732")


def collection(n):
    global col
    col = bpy.data.collections.new(n)
    sc.collection.children.link(col)
    return col


def link(o):
    col.objects.link(o)
    return o


def start():
    global bm, materials
    bm = bmesh.new()
    materials = []


def finish(n, parent=None, center=(0, 0, 0)):
    global bm
    me = bpy.data.meshes.new(n)
    for ma in materials:
        me.materials.append(ma)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bmesh.ops.translate(bm, vec=-V(center), verts=list(bm.verts))
    bm.to_mesh(me)
    bm.free()
    me.update()
    o = link(bpy.data.objects.new(n, me))
    o.parent = parent
    o.location = center
    return o


def poly(verts, faces, ma, b=0, smooth=False):
    if ma not in materials:
        materials.append(ma)
    vs = [bm.verts.new(v) for v in verts]
    fs = [bm.faces.new([vs[i] for i in f]) for f in faces]
    if b:
        bmesh.ops.recalc_face_normals(bm, faces=fs)
        res = bmesh.ops.bevel(
            bm,
            geom=list({e for f in fs for e in f.edges}),
            offset=b,
            segments=1,
            affect="EDGES",
            clamp_overlap=True,
        )
        fs = list(
            {f for v in vs if v.is_valid for f in v.link_faces}
            | set(res["faces"])
            | {f for v in res["verts"] if v.is_valid for f in v.link_faces}
        )
    for f in fs:
        if f.is_valid:
            f.material_index = materials.index(ma)
            f.smooth = smooth


def rings(rows, m, b=0, smooth=False, cap=True):
    n = len(rows[0])
    N = len(rows) * n
    fs = [
        (i + j, i + (j + 1) % n, i + (j + 1) % n + n, i + j + n)
        for i in range(0, N - n, n)
        for j in range(n)
    ]
    if cap:
        fs.extend([tuple(reversed(range(n))), tuple(range(N - n, N))])
    poly(sum(rows, []), fs, m, b, smooth)


def panel(pts, m, d=(0, 0.012, 0), b=0):
    rings([pts, [V(p) + V(d) for p in pts]], m, b)


def box(c, size, m, b=0, rot=None):
    sx, sy, sz = size
    R = rot or Matrix.Identity(3)
    rings(
        [
            [
                V(c) + R @ V((i * sx / 2, j * sy / 2, k * sz / 2))
                for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]
            for k in (-1, 1)
        ],
        m,
        b,
    )


def R(axis, a):
    return Matrix.Rotation(rad(a), 3, axis)


def span(a, b):
    return (V(b) - V(a)).to_track_quat("Z", "Y").to_matrix()


def bar(a, b, w, h, m, be=0):
    box((V(a) + V(b)) / 2, (w, h, (V(b) - V(a)).length), m, be, span(a, b))


def tube(a, b, r, m, n=12, r2=None, s=False):
    A = V(a)
    B = V(b)
    M = span(A, B)
    rings(
        [
            [p + M @ V((u * cos(i * 2 * pi / n), u * sin(i * 2 * pi / n), 0)) for i in range(n)]
            for p, u in [(A, r), (B, r if r2 == None else r2)]
        ],
        m,
        smooth=s,
    )


def line(points, r, m, n=7):
    for a, b in zip(points, points[1:]):
        tube(a, b, r, m, n)


def oval(c, size, m, n=12, k=7, rot=None, s=False):
    M = rot or Matrix.Identity(3)
    x, y, z = size
    rings(
        [
            [
                V(c) + M @ V((x * cos(a) * cos(t), y * sin(a) * cos(t), z * sin(t)))
                for a in [i * 2 * pi / n for i in range(n)]
            ]
            for t in [-1.53 + 3.06 * j / k for j in range(k + 1)]
        ],
        m,
        smooth=s,
    )


def sp(v, e):
    return math.copysign(abs(v) ** e, v)


def loft(profiles, m, n=16, e=1, center=(0, 0, 0), rot=None, s=False):
    M = rot or Matrix.Identity(3)
    rings(
        [
            [
                V(center)
                + M
                @ V(
                    (
                        x * sp(sin(a), e) + (o[1] if len(o) > 1 else 0),
                        -y * sp(cos(a), e) + (o[0] if o else 0),
                        z,
                    )
                )
                for a in [i * 2 * pi / n for i in range(n)]
            ]
            for z, x, y, *o in profiles
        ],
        m,
        smooth=s,
    )


def tor(c, r, t, m, axis=Z, n=32, k=8):
    M = V(axis).to_track_quat("Z", "Y").to_matrix()
    rings(
        [
            [
                V(c) + M @ V(((r + t * cos(a)) * cos(b), (r + t * cos(a)) * sin(b), t * sin(a)))
                for a in [i * 2 * pi / k for i in range(k)]
            ]
            for b in [j * 2 * pi / n for j in range(n + 1)]
        ],
        m,
        cap=False,
        smooth=True,
    )


def part(n):
    global current
    current = n
    start()


def done():
    pieces.append((current, finish(current)))


# Oversized graphic silhouettes for the game camera. Static exterior props.
def prop(kind, variant=0):
    start()

    def side(points, w, m, b=0):
        panel([(x, -w / 2, z) for x, z in points], m, (0, w, 0), b)

    def stripe(points, y, w, m):
        panel([(x, y, z) for x, z in points], m, (0, w, 0))

    if kind == 0:
        side(
            [
                (-0.077, 0.085),
                (0.062, 0.085),
                (0.025, 0.025),
                (-0.022, -0.096),
                (-0.097, -0.089),
                (-0.056, 0.038),
            ],
            0.053,
            ebony,
            0.007,
        )
        box((0.084, 0, 0.089), (0.341, 0.061, 0.075), silver if variant == 0 else slate, 0.008)
        box((0.081, 0, 0.047), (0.294, 0.056, 0.026), gun, 0.004)
        box((-0.056, 0, -0.091), (0.091, 0.06, 0.021), gold, 0.004, R("Y", 5))
        box((0.224, 0, 0.132), (0.026, 0.02, 0.016), ebony, 0.002)
        for a in [-1, 1]:
            stripe(
                [(-0.04, 0.027), (0.017, 0.027), (-0.023, -0.075), (-0.08, -0.071)],
                a * 0.026,
                a * 0.006,
                cream if variant == 0 else wood,
            )
            for x, z in [(-0.026, 0.012), (-0.047, -0.054)]:
                oval((x, a * 0.034, z), (0.006, 0.003, 0.006), gold, 8, 4)
            for i in range(5):
                box((-0.068 + 0.013 * i, a * 0.031, 0.091), (0.006, 0.004, 0.048), gun, 0, R("Y", 18))
            box((0.133, a * 0.031, 0.074), (0.201, 0.003, 0.006), gold)
        tor((0.066, 0, 0.009), 0.04, 0.007, gun, Y, 14, 5)
    elif kind == 1:
        side(
            [
                (-0.5, 0.064),
                (-0.48, 0.117),
                (-0.122, 0.119),
                (-0.05, 0.077),
                (-0.136, 0.031),
                (-0.5, -0.081),
            ],
            0.092,
            wood,
            0.014,
        )
        box((-0.496, 0, 0.017), (0.023, 0.104, 0.193), ebony, 0.006, R("Y", -6))
        box((0.093, 0, 0.108), (0.464, 0.11, 0.118), slate, 0.013)
        box((0.094, 0, 0.161), (0.48, 0.12, 0.024), gun, 0.004)
        bar((0.024, 0, 0.084), (-0.052, 0, -0.092), 0.074, 0.086, wood, 0.012)
        tube((0.28, 0, 0.119), (0.81, 0, 0.119), 0.034, gun, 16)
        for i in range(9):
            tube((0.343 + i * 0.021, 0, 0.119), (0.354 + i * 0.021, 0, 0.119), 0.049, slate, 16)
        tube((0.745, 0, 0.119), (0.824, 0, 0.119), 0.048, slate, 16)
        box((0.432, 0, 0.043), (0.238, 0.103, 0.088), wood, 0.019)
        drum = V((0.211, 0, -0.046))
        half_depth = X * 0.048
        tube(drum - half_depth, drum + half_depth, 0.161, gun, 32)
        for a in [-1, 1]:
            face = drum + a * half_depth
            tor(face, 0.137, 0.006, slate, X)
            tube(face, face + X * (a * 0.007), 0.055, gold, 16)
            box((0.095, a * 0.057, 0.118), (0.405, 0.004, 0.008), gold)
            stripe([(-0.446, 0.08), (-0.189, 0.089), (-0.371, 0.055)], a * 0.046, a * 0.003, grain)
    else:
        side(
            [
                (-0.418, 0.066),
                (-0.23, 0.079),
                (-0.084, 0.041),
                (0.074, 0.066),
                (0.13, -0.009),
                (-0.094, -0.032),
                (-0.383, -0.128),
            ],
            0.083,
            wood,
            0.012,
        )
        box((-0.401, 0, -0.028), (0.03, 0.094, 0.197), grain, 0.008, R("Y", -10))
        box((0.121, 0, 0.042), (0.182, 0.115, 0.123), silver, 0.013)
        for a in [-1, 1]:
            tube((0.194, a * 0.037, 0.067), (0.826, a * 0.037, 0.067), 0.037, slate, 14)
            tube((0.783, a * 0.037, 0.067), (0.8, a * 0.037, 0.067), 0.04, gold, 14)
            oval((0.13, a * 0.058, 0.041), (0.048, 0.004, 0.037), gold)
            box((0.13, a * 0.063, 0.041), (0.036, 0.004, 0.036), gun, 0, R("Y", 45))
        box((0.355, 0, 0.006), (0.295, 0.14, 0.092), wood, 0.024)
        tor((0.055, 0, -0.044), 0.046, 0.008, gold, Y, 16, 6)
    return finish(
        ["Twin • " + ("Pearl" if not variant else "Onyx"), "Orchestra • drum", "Duet • coach"][kind]
    )


def head(k, H):
    lady = k == 2
    big = k == 1
    skin = [skin1, skin2, skin3][k]
    hue = [hair, ink, copper][k]
    width = [1, 1.17, 0.94][k]
    part("Head")
    loft(
        [
            (-0.205, 0.068, 0.079, -0.075),
            (-0.17, 0.125, 0.127, -0.033),
            (-0.076, 0.154, 0.156, -0.006),
            (-0.038, 0.166, 0.164),
            (0.065, 0.158, 0.164),
            (0.154, 0.139, 0.136),
            (0.198, 0.086, 0.09),
        ],
        skin,
        16,
        0.8,
    )
    if not lady:
        beard = mat("Five o’clock " + str(k), ["925339", "61332a"][k])
        loft(
            [
                (-0.208, 0.07, 0.081, -0.075),
                (-0.171, 0.128, 0.131, -0.033),
                (-0.115, 0.149, 0.149, -0.013),
            ],
            beard,
            16,
            0.8,
        )
    oval((0, 0.048, 0.057), (0.176, 0.158, 0.166), hue, 16)
    for a in [-1, 1]:
        oval((a * 0.16, -0.005, -0.051), (0.035, 0.026, 0.054), skin, 9, 5)
        oval((a * 0.151, -0.056, 0.012), (0.018, 0.045, 0.091), hue, 9, 5, R("X", -13))

        def patch(q, m, off=0):
            panel([(a * x, y + off, z) for x, y, z in q], m, (0, 0.011, 0))

        patch(
            [
                (0.019, -0.17, 0.004),
                (0.077, -0.164, 0.016),
                (0.128, -0.131, 0.014),
                (0.084, -0.163, -0.018),
                (0.04, -0.169, -0.018),
            ],
            ink,
        )
        patch(
            [
                (0.032, -0.174, 0.001),
                (0.102, -0.157, 0.008),
                (0.079, -0.168, -0.011),
                (0.04, -0.174, -0.01),
            ],
            cream,
        )
        oval((a * 0.063, -0.172, -0.004), (0.011, 0.005, 0.014), ink, 9, 5)
        patch(
            [
                (0.014, -0.178, 0.005),
                (0.097, -0.162, 0.031),
                (0.139, -0.122, 0.019),
                (0.108, -0.15, 0.048),
                (0.024, -0.177, 0.032 if not lady else 0.021),
            ],
            hue,
        )
        if lady:
            oval((a * 0.158, 0.059, -0.043), (0.05, 0.137, 0.184), hue, 10, 7, R("X", -12))
            oval((a * 0.155, -0.066, -0.068), (0.025, 0.029, 0.134), hair, 9, 6, R("X", -9))
            tor((a * 0.18, -0.081, -0.121), 0.032, 0.007, gold, Y, 14, 5)
            oval((a * 0.18, -0.086, -0.087), (0.014, 0.012, 0.014), pale)
        elif big:
            oval((a * 0.065, -0.186, -0.09), (0.084, 0.036, 0.036), ink, 10, 5, R("Y", a * 18))
            tube((a * 0.09, -0.18, -0.102), (a * 0.155, -0.167, -0.07), 0.024, ink, 8, 0.003)
    loft(
        [(-0.075, 0.027, 0.025, -0.176), (-0.058, 0.037, 0.035, -0.18), (0.034, 0.012, 0.015, -0.155)],
        skin,
        6,
    )
    panel(
        [
            (-0.063, -0.166, -0.108),
            (0, -0.177, -0.111),
            (0.061, -0.167, -0.098),
            (0.019, -0.175, -0.124),
            (-0.024, -0.176, -0.124),
        ],
        wine if lady else shadow,
    )
    if lady:
        oval((0, 0.108, -0.07), (0.173, 0.128, 0.177), hair)
        oval((-0.076, -0.142, 0.075), (0.097, 0.041, 0.046), copper, 12, 6, R("Y", -21))
    else:
        box((0, -0.161, -0.157), (0.048, 0.008, 0.017), hue, 0.003)
    # Tilting each hat independently keeps the profile readable at a distance.
    M = R("Y", [7, -5, -14][k]) @ R("X", [6, 2, 5][k])
    C = V((0, 0, 0.09))
    felt = [black, ink, wine][k]
    ribbon = [red, teal, scarlet][k]

    def hat(p, m):
        loft(p, m, 24, 0.96, C, M)

    b = [0.275, 0.245, 0.223][k]
    hat(
        [
            (-0.018, b * 0.97, b * 1.06),
            (-0.008, b, b * 1.09),
            (0.002, b, b * 1.09),
            (0.012, b * 0.78, b * 0.85),
        ],
        felt,
    )
    if k == 0:
        hat(
            [
                (0, 0.197, 0.222),
                (0.052, 0.192, 0.216),
                (0.154, 0.173, 0.18),
                (0.173, 0.147, 0.156),
                (0.142, 0.114, 0.13),
                (0.129, 0.04, 0.093),
            ],
            felt,
        )
    else:
        hat(
            [
                (0, 0.198, 0.218),
                (0.083, 0.193, 0.209),
                (0.141, 0.171, 0.18),
                (0.19, 0.118, 0.132),
                (0.206, 0.067, 0.071),
                (0.209, 0.018, 0.019),
            ],
            felt,
        )
    hat([(0.011, 0.201, 0.225), (0.062, 0.198, 0.222)], ribbon)
    box(C + M @ V((0.198, -0.031, 0.037)), (0.02, 0.101, 0.045), ribbon, 0.005, M)
    box(C + M @ V((0.211, -0.042, 0.037)), (0.015, 0.025, 0.048), gold, 0.003, M)
    if lady:
        for i in range(3):
            A = C + M @ V((0.196, -0.05, 0.039))
            B = C + M @ V((0.221, 0.05 + i * 0.056, 0.295 - i * 0.059))
            oval(
                (A + B) / 2, (0.019, 0.039, (B - A).length / 2), [pale, gold, cream][i], 8, 5, span(A, B)
            )
            tube(A, B, 0.003, belt, 5)
        oval(A, (0.038, 0.038, 0.04), gold, 8, 4)
    for v in bm.verts:
        v.co.x *= width
        v.co.z += H
    done()


def tails(hip, waist, depth, shell, lining, edge):
    # One closed shell. Matching diagonals on the lining keep it inside the
    # outer fabric when the hem bends. Start under the belt, clear the thighs
    # at the second row and sweep the front edges out towards the knees.
    part("Coat")
    count = 19
    materials.extend((shell, lining, edge))
    rows = []
    for drop, width, radius, back, opening in [
        (0, waist, depth, 0, 1.03),
        (0.10, waist + 0.092, depth + 0.06, 0.01, 1.16),
        (0.23, waist + 0.128, depth + 0.096, 0.043, 1.18),
        (0.39, waist + 0.157, depth + 0.115, 0.083, 1.14),
        (0.54, waist + 0.198, depth + 0.144, 0.13, 1.16),
    ]:
        row = []
        for j in range(count):
            a = opening + (2 * pi - 2 * opening) * j / (count - 1)
            z = hip + 0.088 - drop * (1 + 0.16 * (1 - cos(a)))
            row.append([
                bm.verts.new(((width - d) * sp(sin(a), 0.78),
                              back - (radius - d) * sp(cos(a), 0.78), z))
                for d in (0, 0.016)
            ])
        rows.append(row)

    def face(vertices, index):
        bm.faces.new(vertices).material_index = index

    for top, bottom in zip(rows, rows[1:]):
        for j in range(count - 1):
            for side in (0, 1):
                a, b = top[j][side], top[j + 1][side]
                c, d = bottom[j + 1][side], bottom[j][side]
                face((a, b, c), side)
                face((a, c, d), side)
        for j in (0, -1):
            face(top[j] + bottom[j][::-1], 2)
    for row in (rows[0], rows[-1]):
        for a, b in zip(row, row[1:]):
            face(a + b[::-1], 2)
    done()


def torso(k, H, W, D, hip, S):
    lady = k == 2
    big = k == 1
    m = [tan, blue, wool][k]
    edge = [sand, teal, scarlet][k]
    waist = [0.77, 0.89, 0.68][k]
    dep = D * 0.88
    part("Spine")
    tube((0, 0, H - 0.31), (0, 0, H - 0.098), 0.114, [skin1, skin2, skin3][k])
    loft(
        [
            (hip - 0.068 if big else hip + 0.066, W * 0.82 if big else W * waist, dep),
            (hip + 0.135, W * waist, dep),
            (S - 0.09, W, D),
            (S + 0.012, W, 0.92 * D),
            (S + 0.072, W * 0.55, 0.64 * D),
        ],
        m,
        16,
        0.78,
    )
    # Tailored stripe paths, collar, contrasting shirt and cravat
    if big:
        for i in range(16):
            stripe = []
            for z, w, d in [
                (hip - 0.066, W * 0.82, dep),
                (hip + 0.135, W * waist, dep),
                (S - 0.09, W, D),
                (S + 0.012, W, 0.92 * D),
            ]:
                a, b = [
                    V((w * sp(sin(t), 0.78), -d * sp(cos(t), 0.78), 0))
                    for t in (pi * i / 8, pi * (i + 1) / 8)
                ]
                center = (a + b) * 0.503 + z * Z
                across = (b - a).normalized() * 0.0024
                stripe.extend([center - across, center + across])
            poly(stripe, [(j, j + 1, j + 3, j + 2) for j in (0, 2, 4)], pin)
    panel(
        [(-0.126, -D - 0.009, S + 0.053), (0.126, -D - 0.009, S + 0.053),
         (0, -D - 0.023, S - 0.231)], cream,
    )
    tie = gold if lady else red
    panel(
        [(0, -D - 0.022, S + 0.01), (0.041, -D - 0.029, S - 0.157),
         (0, -D - 0.032, S - 0.231), (-0.041, -D - 0.029, S - 0.157)],
        tie, (0, 0.007, 0),
    )
    box((0, -D - 0.032, S + 0.007), (0.052, 0.035, 0.052), tie, 0.005, R("Y", 45))
    for a in [-1, 1]:

        def cloth(p, ma, d=0.012):
            panel([(a * x, y, z) for x, y, z in p], ma, (0, d, 0))

        cloth(
            [(0.098, 0.024, S + 0.139), (0.18, 0.059, S + 0.156),
             (0.183, -D * 0.82, S + 0.034), (0.102, -D, S + 0.015)],
            edge,
        )
        cloth(
            [(0.082, -D - 0.021, S + 0.073), (0.024, -D - 0.024, S + 0.023),
             (0.055, -D - 0.028, S - 0.048), (0.085, -D - 0.023, S + 0.016)],
            linen, 0.008,
        )
        cloth(
            [(0.12, -D - 0.022, S + 0.084), (0.23, -D * 0.83, S + 0.043),
             (0.158, -D - 0.016, S - 0.033), (0.226, -D * 0.94, S - 0.045),
             (0, -D - 0.043, S - 0.262)],
            edge,
        )
        for j in range(1 if not big else 2):
            oval(
                (a * W * 0.29, -dep - 0.006, hip + 0.172 - j * 0.076),
                (0.016, 0.011, 0.016),
                gold if not lady else pale,
                8,
                3,
            )
        if big:
            bar(
                (a * W * 0.55, -dep * 0.92, hip + 0.015),
                (a * W * 0.773, -dep * 0.66, hip + 0.076),
                0.037,
                0.015,
                edge,
                0.003,
            )
    if not big:
        loft(
            [
                (hip + 0.063, W * (waist + 0.04), dep + 0.012),
                (hip + 0.129, W * (waist + 0.027), dep + 0.011),
            ],
            belt if not lady else wine,
            16,
            0.78,
        )
        box((0, -dep - 0.019, hip + 0.094), (0.106, 0.023, 0.068), gold, 0.007)
        box((0, -dep - 0.032, hip + 0.094), (0.071, 0.006, 0.043), belt if not lady else wine)
        for a in [-1, 1]:
            box((a * W * 0.48, -dep * 0.954, hip + 0.097), (0.032, 0.03, 0.091), m, 0.004, R("Z", a * 21))
    else:
        for i in range(7):
            oval(
                (0.207 + 0.029 * cos(i * 2.4), -D * 0.967, 0.0 + S - 0.074 + 0.03 * sin(i * 2.4)),
                (0.033, 0.027, 0.03),
                red if i % 2 else wine,
                7,
                3,
            )
        oval((0.207, -D * 1.07, S - 0.074), (0.03, 0.023, 0.032), red, 8, 4)
        line(
            [
                (-0.095, -dep - 0.013, hip + 0.171),
                (-0.184, -dep, hip + 0.111),
                (-0.25, -dep * 0.934, hip + 0.13),
                (-0.299, -dep * 0.87, hip + 0.197),
            ],
            0.006,
            gold,
        )
    done()
    part("Hips")
    loft(
        [
            (hip - 0.139, W * 0.63, 0.14),
            (hip + 0.035, W * 0.72, dep * 0.976),
            (hip + 0.09, W * 0.66, dep * 0.916),
        ],
        black,
        12,
        0.83,
    )
    if not big:
        done()
        tails(hip, W * (waist + 0.032), dep + 0.008, m, wine if lady else belt, edge)


def limb(A, B, r, m, stages):
    L = (B - A).length
    loft([(L * t, r * x, r * y) for t, x, y in stages], m, 10, 0.93, A, span(A, B))


def joint(A, B, C, radius, upper, lower, first, second, fabric, cuff=None):
    # A single continuous sleeve or trouser leg. Parallel transport keeps
    # the ten sides lined up even when the elbow is bent in the rest pose.
    start()
    matrix = span(A, B)
    bend = (B - A).rotation_difference(C - B)
    rows = []
    weights = []
    for origin, axis, profiles, rot, bias in [
        (A, B - A, first, matrix, 0),
        (B, C - B, second, bend.to_matrix() @ matrix, 1),
    ]:
        for t, x, y in profiles:
            rows.append([
                origin + t * axis + rot @ V((radius * x * sp(cos(i * pi / 5), 0.93),
                                            radius * y * sp(sin(i * pi / 5), 0.93), 0))
                for i in range(10)
            ])
            weights.append(bias)
    weights[len(first) - 1] = 0.5
    rings(rows, fabric)
    if cuff is not None:
        materials.append(cuff)
        for face in list(bm.faces)[10 * (len(first) - 1):-2]:
            face.material_index = 1
    obj = finish(upper + " to " + lower)
    for name, bias in [(upper, 0), (lower, 1)]:
        group = obj.vertex_groups.new(name=name)
        for i, t in enumerate(weights):
            weight = t if bias else 1 - t
            if weight:
                group.add(list(range(10 * i, 10 * (i + 1))), weight, "REPLACE")
    pieces.append((None, obj))


def slug_costume(H, hip):
    skin = mat("Sunburn", "ce784e")
    stubble = mat("Stubble", "633833")
    tweed = mat("Brick tweed", "af4327")
    braces = mat("Red webbing", "9f2022")
    cotton = mat("Ribbed cotton", "e8dcc1")
    denim = mat("Dock trousers", "293245")
    part("Head")
    # Close crop, broken nose, square jaw and a plaster across one brow.
    loft([(-0.219, 0.108, 0.097, -0.063), (-0.163, 0.171, 0.141, -0.04),
          (-0.053, 0.181, 0.161, -0.012), (0.068, 0.179, 0.173),
          (0.163, 0.13, 0.116), (0.187, 0.062, 0.061)], skin, 14, 0.68)
    loft([(-0.224, 0.111, 0.1, -0.063), (-0.166, 0.175, 0.146, -0.04),
          (-0.106, 0.18, 0.154, -0.03)], stubble, 14, 0.68)
    oval((0, 0.052, 0.04), (0.187, 0.161, 0.144), hair, 14)
    for a in [-1, 1]:
        oval((a * 0.181, -0.008, -0.06), (0.034, 0.033, 0.057), skin)
        box((a * 0.17, -0.044, 0.006), (0.026, 0.078, 0.131), hair, 0.009)
        box((a * 0.079, -0.172, -0.025), (0.084, 0.022, 0.033), cream, 0.008, R("Y", -a * 11))
        oval((a * 0.063, -0.184, -0.026), (0.012, 0.006, 0.017), ink, 8, 4)
        box((a * 0.078, -0.176, -0.004), (0.122, 0.037, 0.035), hair, 0.007, R("Y", -a * 17))
    box((-0.103, -0.196, 0.009), (0.023, 0.009, 0.055), tan, 0.003, R("Y", 21))
    loft([(-0.101, 0.043, 0.032, -0.185), (-0.078, 0.05, 0.041, -0.192),
          (0.005, 0.018, 0.017, -0.169, 0.009)], skin, 7)
    box((0, -0.188, -0.137), (0.146, 0.012, 0.027), shadow, 0.005, R("Y", 6))
    box((0.015, -0.195, -0.134), (0.089, 0.008, 0.013), cream, 0.002, R("Y", 6))
    box((-0.039, -0.196, -0.128), (0.018, 0.008, 0.015), gold)
    # A short visor and eight seams leading up to the button on the flat cap.
    tilt = R("Y", -6) @ R("X", 5)
    crown = V((0, 0, 0.098))
    loft([(-0.021, 0.199, 0.197), (0.018, 0.207, 0.206)], grain, 16, 0.9, crown, tilt)
    oval(crown + tilt @ V((0, -0.166, 0.0)), (0.182, 0.145, 0.014), grain, 16, 5, tilt)
    rows = [(0, 0.208, 0.204, 0), (0.025, 0.242, 0.258, -0.041),
            (0.068, 0.23, 0.232, -0.017), (0.132, 0.157, 0.149, 0.028),
            (0.151, 0.041, 0.039, 0.037)]
    loft(rows, tweed, 16, 1, crown, tilt)
    for i in range(8):
        t = i * pi / 4
        line([crown + tilt @ V((x * sin(t), y - d * cos(t), z)) for z, x, d, y in rows], 0.004, grain, 5)
    oval(crown + tilt @ V((0, 0.037, 0.156)), (0.03, 0.03, 0.012), grain, 10, 4, tilt)
    for v in bm.verts:
        v.co.z += H
    done()

    part("Spine")
    tube((0, 0, H - 0.374), (0, 0, H - 0.11), 0.134, skin)
    loft([(1.0, 0.235, 0.156), (1.104, 0.241, 0.163), (1.328, 0.304, 0.199),
          (1.422, 0.306, 0.177), (1.49, 0.22, 0.134), (1.51, 0.154, 0.105)], cotton, 16, 0.79)
    # Scooped neckline with a raised binding.
    edge = [(-0.145, -0.112, 1.505), (-0.127, -0.178, 1.42), (-0.096, -0.203, 1.357),
            (0, -0.21, 1.324), (0.096, -0.203, 1.357), (0.127, -0.178, 1.42), (0.145, -0.112, 1.505)]
    poly(edge + [(0, -0.168, 1.49)], [(i, i + 1, 7) for i in range(6)], skin)
    line(edge, 0.011, linen)
    for a in [-1, 1]:
        path = [(0.145, -0.155, 1.036), (0.158, -0.169, 1.15), (0.188, -0.192, 1.33),
                (0.193, -0.17, 1.427), (0.195, -0.107, 1.49), (0.198, 0, 1.511),
                (0.192, 0.106, 1.493), (0.171, 0.176, 1.415), (0.086, 0.208, 1.328),
                (0, 0.204, 1.242),
                (-0.143, 0.16, 1.036)]
        strap = [(a * x + w, y, z) for x, y, z in path for w in (-0.034, 0.034)]
        poly(strap, [(i, i + 1, i + 3, i + 2) for i in range(0, len(strap) - 2, 2)], braces)
        for z, y in [(1.193, -0.183), (1.227, -0.187)]:
            box((a * 0.166, y, z), (0.08, 0.014, 0.012), gold, 0.003)
        box((a * 0.148, -0.162, 1.063), (0.068, 0.018, 0.081), boot, 0.007)
        oval((a * 0.148, -0.175, 1.056), (0.014, 0.006, 0.014), gold, 8, 4)
    box((0, 0.209, 1.242), (0.103, 0.018, 0.103), boot, 0.009, R("Y", 45))
    loft([(0.97, 0.25, 0.166), (1.042, 0.25, 0.168)], boot, 16, 0.79)
    box((0, -0.177, 1.006), (0.114, 0.026, 0.076), gold, 0.009)
    box((0, -0.193, 1.006), (0.08, 0.01, 0.047), boot)
    done()
    part("Hips")
    loft([(hip - 0.146, 0.231, 0.132), (hip - 0.02, 0.26, 0.172),
          (hip + 0.106, 0.242, 0.161)], denim, 14, 0.8)
    done()
    return skin, denim


def arm_bones(bones, tag, shoulder, elbow, fist):
    wrist = fist - (fist - elbow).normalized() * 0.085
    bones["Arm" + tag] = (shoulder, elbow, "Spine")
    bones["Forearm" + tag] = (elbow, wrist, "Arm" + tag)
    bones["Hand" + tag] = (wrist, fist + (fist - wrist) * 0.78, "Forearm" + tag)
    return wrist


def slug_arm(bones, tag, a, shoulder, skin):
    elbow = V((a * 0.434, -0.097, 1.108))
    fist = V((a * 0.308, -0.458, 1.121))
    wrist = arm_bones(bones, tag, shoulder, elbow, fist)
    joint(shoulder, elbow, wrist, 0.13, "Arm" + tag, "Forearm" + tag,
          [(-0.32, 0.4, 0.44), (-0.19, 0.82, 0.87), (0.08, 1, 1), (0.32, 0.87, 0.84),
           (0.51, 0.93, 0.89), (0.79, 0.71, 0.75), (1, 0.66, 0.66)],
          [(0.26, 0.84, 0.83), (0.49, 0.76, 0.76), (0.94, 0.49, 0.5)], skin)
    if a < 0:
        part("Arm" + tag)
        for t, width in [(0.36, 0.072), (0.46, 0.026)]:
            limb(shoulder, elbow, 0.13, black, [(t, 0.94, 0.9), (t + width, 0.96, 0.926)])
        done()
    part("Forearm" + tag)
    for i in range(4):
        t, r = 0.624 + i * 0.103, 0.71 - i * 0.041
        limb(elbow, wrist, 0.13, cream if i % 2 else tan,
             [(t, r, r), (t + 0.114, r - 0.035, r - 0.035)])
    done()
    part("Hand" + tag)
    tube(wrist, fist, 0.063, skin, 9)
    oval(fist, (0.078, 0.067, 0.08), skin, 9, 5)
    for j in range(4):
        box(fist + V((-a * 0.021, -0.042, 0.053 - j * 0.034)), (0.098, 0.064, 0.038), skin, 0.01)
    oval(fist + V((-a * 0.066, -0.006, 0.028)), (0.031, 0.051, 0.04), skin, 8, 5)
    done()


def vince_costume(H, hip):
    skin = mat("Honey", "d58a60")
    vest = mat("Cobalt broadcloth", "304d96")
    midnight = mat("Midnight serge", "1d2748")
    straw = mat("Panama straw", "ffe7ac")
    glass = mat("Smoked lenses", "162039", 0.35, 0.18)
    part("Head")
    # Narrow chin, slicked-back hair and silver temples.
    loft([(-0.222, 0.055, 0.069, -0.088), (-0.179, 0.112, 0.107, -0.058),
          (-0.075, 0.151, 0.139, -0.019), (0.039, 0.152, 0.154),
          (0.129, 0.126, 0.134), (0.172, 0.074, 0.075)], skin, 14, 0.75)
    oval((0, 0.063, 0.044), (0.163, 0.131, 0.151), hair, 16)
    loft([(0.008, 0.155, 0.135, 0.043), (0.054, 0.16, 0.157), (0.112, 0.165, 0.166, 0.019),
          (0.177, 0.116, 0.123, 0.021), (0.196, 0.051, 0.068)], hair)
    for a in [-1, 1]:
        oval((a * 0.157, 0, -0.058), (0.027, 0.031, 0.049), skin, 9, 5)
        box((a * 0.147, -0.036, 0.01), (0.03, 0.087, 0.132), hair, 0.01, R("X", -11))
        box((a * 0.162, -0.059, -0.003), (0.008, 0.026, 0.093), silver, 0.003, R("X", -11))
        # Gold wire frames and a sharp reflection on each lens.
        x = a * 0.071
        tube((x, -0.161, -0.031), (x, -0.18, -0.031), 0.052, glass, 16)
        tor((x, -0.18, -0.031), 0.054, 0.006, gold, Y, 16, 5)
        bar((x - 0.031, -0.182, -0.028), (x + 0.002, -0.182, 0.003), 0.009, 0.004, slate)
        line([(a * 0.119, -0.176, -0.029), (a * 0.155, -0.127, -0.023),
              (a * 0.171, 0.006, -0.019)], 0.006, gold)
        box((a * 0.071, -0.153, 0.028), (0.103, 0.023, 0.019), hair, 0.003, R("Y", -a * 12))
    tube((-0.022, -0.179, -0.019), (0.022, -0.179, -0.019), 0.007, gold)
    loft([(-0.108, 0.024, 0.022, -0.18), (-0.09, 0.032, 0.04, -0.182),
          (-0.026, 0.012, 0.013, -0.16)], skin, 6)
    box((0.006, -0.166, -0.143), (0.114, 0.009, 0.014), shadow, 0.003, R("Y", -5))

    # Low, flat straw crown with a bound brim and a folded ribbon.
    c = V((0, 0, 0.101))
    tilt = R("Y", -4) @ R("X", 3)
    loft([(-0.014, 0.265, 0.277), (-0.005, 0.278, 0.29), (0.005, 0.278, 0.29),
          (0.013, 0.264, 0.276)], straw, 28, 1, c, tilt)
    loft([(0.01, 0.184, 0.205), (0.132, 0.182, 0.201), (0.145, 0.17, 0.189)],
         straw, 24, 1, c, tilt)
    loft([(0.012, 0.188, 0.209), (0.077, 0.187, 0.208)], midnight, 24, 1, c, tilt)
    loft([(0.036, 0.189, 0.21), (0.051, 0.189, 0.21)], wool, 24, 1, c, tilt)
    for y in [-0.035, 0.035]:
        box(c + tilt @ V((-0.19, y, 0.046)), (0.022, 0.077, 0.058), midnight, 0.005, tilt)
    box(c + tilt @ V((-0.201, 0, 0.046)), (0.013, 0.031, 0.049), gold, 0.004, tilt)
    for r in (0.12, 0.155):
        tor(c + tilt @ V((0, 0, 0.145)), r, 0.003, tan, tilt @ Z, 24, 4)
    for v in bm.verts:
        v.co.z += H
    done()

    part("Spine")
    tube((0, 0, H - 0.33), (0, 0, H - 0.117), 0.088, skin)
    loft([(1.474, 0.103, 0.117), (1.526, 0.101, 0.104)], linen, 14, 0.85)
    loft([(0.976, 0.196, 0.137), (1.09, 0.183, 0.131), (1.34, 0.238, 0.158),
          (1.44, 0.245, 0.139), (1.499, 0.137, 0.106)], vest, 16, 0.8)
    panel([(-0.117, -0.149, 1.47), (0.117, -0.149, 1.47),
           (0, -0.171, 1.208)], linen)
    for a in [-1, 1]:
        panel([(a * x, y, z) for x, y, z in [(0.133, -0.146, 1.484), (0.158, -0.123, 1.396),
               (0, -0.17, 1.173), (0, -0.174, 1.216)]], midnight)
        panel([(a * 0.099, -0.16, 1.497), (a * 0.118, -0.162, 1.462),
               (a * 0.064, -0.174, 1.383), (0, -0.174, 1.441)], cream)
        tube((0, -0.197, 1.432), (a * 0.086, -0.19, 1.432), 0.016, wool, 6, 0.045)
        panel([(0, -0.144, 1.045), (a * 0.159, -0.111, 1.039),
               (a * 0.102, -0.134, 0.907), (0, -0.148, 0.982)], vest)
    box((0, -0.201, 1.432), (0.042, 0.046, 0.051), wine, 0.008)
    for i in range(4):
        oval((0, -0.153 + i * 0.004, 1.168 - i * 0.056), (0.013, 0.01, 0.013), gold, 8, 4)
    # Folded pocket square and the waistcoat's back cinch.
    panel([(0.112, -0.152, 1.327), (0.137, -0.15, 1.366), (0.154, -0.144, 1.342),
           (0.181, -0.129, 1.364), (0.191, -0.12, 1.327)], red)
    bar((0.098, -0.157, 1.325), (0.2, -0.119, 1.325), 0.014, 0.02, midnight)
    box((0, 0.133, 1.083), (0.236, 0.018, 0.035), midnight, 0.004)
    box((0, 0.146, 1.083), (0.057, 0.012, 0.045), gold, 0.004)
    done()
    part("Hips")
    loft([(hip - 0.148, 0.17, 0.12), (hip - 0.032, 0.204, 0.136),
          (hip + 0.096, 0.188, 0.126)], midnight, 14, 0.8)
    done()
    return skin, midnight


def vince_arm(bones, tag, a, shoulder, skin):
    elbow = V((a * 0.348, -0.087, 1.097))
    fist = V((a * 0.165, -0.441, 1.172))
    wrist = arm_bones(bones, tag, shoulder, elbow, fist)
    joint(shoulder, elbow, wrist, 0.099, "Arm" + tag, "Forearm" + tag,
          [(-0.29, 0.37, 0.4), (-0.18, 0.81, 0.83), (0.04, 1, 1), (0.33, 0.94, 0.94),
           (0.65, 0.81, 0.81), (0.88, 0.9, 0.9), (1, 0.76, 0.76)],
          [(0.23, 0.8, 0.79), (0.45, 0.77, 0.76), (0.98, 0.52, 0.53)], linen, skin)
    part("Arm" + tag)
    limb(shoulder, elbow, 0.099, wine, [(0.52, 0.92, 0.92), (0.666, 0.9, 0.9)])
    limb(shoulder, elbow, 0.099, red, [(0.57, 0.926, 0.926), (0.611, 0.92, 0.92)])
    done()
    part("Forearm" + tag)
    limb(elbow, wrist, 0.099, cream, [(-0.035, 0.89, 0.89), (0.115, 0.94, 0.94), (0.26, 0.9, 0.9)])
    limb(elbow, wrist, 0.099, boot, [(0.81, 0.69, 0.69), (1.042, 0.645, 0.645)])
    done()
    part("Hand" + tag)
    tube(wrist, fist, 0.05, boot, 9)
    oval(fist, (0.065, 0.063, 0.073), boot, 9, 5)
    for j in range(3):
        box(fist + V((-a * 0.019, -0.04, 0.034 - j * 0.034)), (0.089, 0.054, 0.036), boot, 0.009)
    oval(fist + V((-a * 0.054, -0.009, 0.03)), (0.031, 0.042, 0.032), boot, 8, 4)
    done()


exec((ROOT / "tools" / "bluebird.py").read_text())


def actor(k, name):
    global pieces
    collection(name)
    pieces = []
    big = k == 1
    lady = k == 2
    custom = {
        3: (slug_costume, slug_arm),
        4: (vince_costume, vince_arm),
        5: (iris_costume, partial(guest_arm, bare=True)),
        6: (leon_costume, guest_arm),
    }.get(k)
    H, W, D, hip, S = [
        (1.70, 0.279, 0.164, 0.902, 1.404),
        (1.773, 0.375, 0.222, 0.905, 1.481),
        (1.646, 0.246, 0.148, 0.913, 1.362),
        (1.718, 0.332, 0.199, 0.908, 1.438),
        (1.734, 0.264, 0.158, 0.936, 1.437),
        (1.63, 0.239, 0.154, 0.919, 1.389),
        (1.754, 0.298, 0.181, 0.929, 1.49),
    ][k]
    if custom:
        costume, make_arm = custom
        skin, trouser = costume(H, hip)
        glove = boot
    else:
        suit = [tan, blue, wool][k]
        glove = [boot, boot, ink][k]
        trouser = [black, blue, ink][k]
        head(k, H)
        torso(k, H, W, D, hip, S)
    bones = {
        "Hips": ((0, 0, hip), (0, 0, hip + 0.109), None),
        "Spine": ((0, 0, hip + 0.109), (0, 0, H - 0.159), "Hips"),
        "Head": ((0, 0, H - 0.159), (0, 0, H + 0.169), "Spine"),
    }
    if k in (0, 2):
        bones["Coat"] = ((0, 0, hip + 0.064), (0, 0, hip - 0.227), "Hips")
        bones["CoatHem"] = ((0, 0, hip - 0.227), (0, 0, hip - 0.54), "Coat")
    holds = []
    for a in [-1, 1]:
        tag = ".L" if a == 1 else ".R"
        A = V((a * W * 0.476, 0, hip - 0.037))
        B = V((a * (W * 0.555 + 0.02), a * 0.086 - 0.049, 0.489))
        C = V((a * (W * 0.75 + 0.039), a * 0.155, 0.137))
        if k in (5, 6):
            # Symmetric, bent-knee bind pose for the dancers' alternating steps.
            B = V((a * (W * 0.48 + 0.024), -0.137, 0.496))
            C = V((a * (W * 0.48 + 0.05), 0, 0.137))
        T = V((C.x + 0.05 * a, C.y - 0.221, 0.056))
        bones["Thigh" + tag] = (A, B, "Hips")
        bones["Shin" + tag] = (B, C, "Thigh" + tag)
        bones["Foot" + tag] = (C, T, "Shin" + tag)
        r = [0.126, 0.147, 0.111, 0.14, 0.115, 0.089, 0.111][k]
        joint(
            A, B, C, r, "Thigh" + tag, "Shin" + tag,
            [(-0.055, 0.66, 0.7), (0.29, 0.96, 0.98), (0.8, 0.768, 0.78),
             (0.91, 0.71, 0.72), (1, 0.735, 0.75)],
            [(0.115, 0.72, 0.73), (0.29, 0.776, 0.78), (0.74, 0.612, 0.672),
             (0.812, 0.681, 0.716), (0.922, 0.68, 0.744), (0.995, 0.801, 0.829)],
            trouser, glove if lady else None,
        )
        if lady:
            part("Shin" + tag)
            limb(B, C, r, wine, [(0.04, 0.765, 0.776), (0.159, 0.79, 0.801)])
            done()
        part("Foot" + tag)
        for zz, f, ma in [(-0.13, 1.04, sole), (-0.105, 1.0, glove)]:
            loft(
                [(zz, 0.094 * f, 0.171 * f, -0.062), (zz + 0.026, 0.096 * f, 0.174 * f, -0.062)]
                + (
                    []
                    if ma == sole
                    else [
                        (zz + 0.065, 0.088 * f, 0.158, -0.062),
                        (zz + 0.102, 0.072, 0.078),
                        (zz + 0.163, 0.058, 0.06),
                    ]
                ),
                ma,
                12,
                0.72,
                C,
                R("Z", 15 * a),
            )
        if k == 5:
            for v in bm.verts:
                v.co.x = C.x + 0.84 * (v.co.x - C.x)
                v.co.y = C.y + 0.86 * (v.co.y - C.y)
            oval(C + V((a * 0.03, -0.117, -0.032)), (0.068, 0.028, 0.022), trim, 8, 4, R("Z", 15 * a))
        if big:
            oval(C + V((a * 0.042, -0.165, -0.063)), (0.091, 0.073, 0.041), cream, 12, 6, R("Z", 15 * a))
        done()
        A = V((a * (W - 0.018), 0, S - 0.04))
        if custom:
            make_arm(bones, tag, a, A, skin)
            continue
        B = V(
            [
                (a * 0.381, -0.059 if a == 1 else -0.114, 1.115),
                (a * 0.463, -0.073, 1.113),
                (a * 0.324, -0.076, 1.06),
            ][k]
        )
        G = V([(0.515, -0.264, 0.931), (-0.507, -0.418, 1.013)][a == -1]) if not (big or lady) else None
        if big:
            G = V((0.188, -0.446, 1.161)) if a == 1 else V((-0.243, -0.363, 1.086))
        if lady:
            G = V((0.377, -0.292, 1.271)) if a == 1 else V((-0.364, -0.198, 0.829))
        F = arm_bones(bones, tag, A, B, G)
        r = [0.12, 0.139, 0.103][k]
        joint(
            A, B, F, r, "Arm" + tag, "Forearm" + tag,
            [(-0.33, 0.39, 0.39), (-0.24, 0.78, 0.78), (-0.10, 0.97, 0.97),
             (0.08, 1, 1), (0.373, 1, 1), (0.77, 0.84, 0.85), (1, 0.88, 0.89)],
            [(0.21, 0.83, 0.85), (0.36, 0.85, 0.86), (0.83, 0.68, 0.691), (0.93, 0.729, 0.73)],
            suit,
        )
        if not big:
            part("Arm" + tag)
            bar(
                (a * 0.159, -0.021, S + 0.036),
                (a * (W + 0.036), -0.017, S + 0.05),
                0.069,
                0.023,
                [sand, teal, scarlet][k],
                0.004,
            )
            oval((a * (W + 0.004), -0.021, S + 0.061), (0.016, 0.016, 0.009), gold, 8, 3)
            done()
        part("Forearm" + tag)
        limb(
            B,
            F,
            r,
            teal if big else wine if lady else belt,
            [(0.704, 0.77, 0.768), (0.854, 0.746, 0.756)],
        )
        limb(B, F, r, cream, [(0.912, 0.648, 0.655), (1.045, 0.646, 0.657)])
        done()
        part("Hand" + tag)
        tube(F, G, 0.055, glove, 9)
        if k == 0:
            aim = R("Z", -90 + a * 42) @ R("Y", 44 if a == 1 else 12)
            origin = G - aim @ V((-0.037, 0, -0.022))
            holds.append((tag, origin, aim, int(a == 1)))
            oval(origin + aim @ V((-0.059, a * 0.025, -0.023)), (0.054, 0.044, 0.059), glove, 9, 5, aim)
            for j in range(3):
                # Fingers curve under the trigger guard. The bevel leaves a
                # shallow groove between them without a gap through the grip.
                center = origin + aim @ V((-0.016 - j * 0.011, 0, -0.006 - j * 0.03))
                box(center, (0.077, 0.11, 0.034), glove, 0.011, aim)
            oval(origin + aim @ V((0.035, a * 0.023, 0.012)), (0.032, 0.023, 0.016), glove, 7, 4, aim)
            oval(origin + aim @ V((-0.04, -a * 0.044, 0.012)), (0.053, 0.026, 0.023), glove, 8, 4, aim)
        else:
            oval(G, (0.073, 0.072, 0.084), glove, 9, 5)
            for j in range(3):
                oval(G + V((-a * 0.024, -0.042, 0.045 - j * 0.038)), (0.052, 0.046, 0.022), glove, 8, 4)
            oval(G + V((-a * 0.053, -0.007, 0.037)), (0.038, 0.049, 0.038), glove, 8, 4)
        done()
        if big and a == -1:
            holds.append((tag, G, R("Z", -12) @ R("Y", -6), 0))
        if lady and a == 1:
            holds.append((tag, G, R("Z", -54) @ R("Y", -75), 0))
    arm = link(bpy.data.objects.new(name, bpy.data.armatures.new(name + " • skeleton")))
    arm.show_in_front = False
    arm.data.display_type = "OCTAHEDRAL"
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for key, (h, t, p) in bones.items():
        b = arm.data.edit_bones.new(key)
        b.head = h
        b.tail = t
        if p:
            b.parent = arm.data.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")
    # The joint meshes already carry both groups. Pin the coat to the belt.
    bpy.ops.object.select_all(action="DESELECT")
    for key, o in pieces:
        o.select_set(True)
        if key is None:
            continue
        g = o.vertex_groups.new(name=key)
        if k == 5 and key == "Hips":
            weight_fringe(o, g, hip)
        elif key == "Coat":
            belt_group = o.vertex_groups.new(name="Spine")
            hem = o.vertex_groups.new(name="CoatHem")
            for v in o.data.vertices:
                drop = hip + 0.088 - v.co.z
                pin = max(0, min(1, 1 - drop / 0.124))
                flex = max(0, min(1, (drop - 0.20) / 0.31))
                g.add([v.index], max(0, 1 - pin - flex), "REPLACE")
                belt_group.add([v.index], pin, "REPLACE")
                hem.add([v.index], flex, "REPLACE")
        else:
            g.add(list(range(len(o.data.vertices))), 1, "REPLACE")
    bpy.context.view_layer.objects.active = pieces[0][1]
    bpy.ops.object.join()
    mesh = bpy.context.object
    mesh.name = name + " • costume"
    mesh.parent = arm
    mod = mesh.modifiers.new("Articulated", "ARMATURE")
    mod.object = arm
    bpy.context.view_layer.update()
    for tag, G, M, v in holds:
        o = prop(k, v)
        o.parent = arm
        o.parent_type = "BONE"
        o.parent_bone = "Hand" + tag
        b = arm.data.bones[o.parent_bone]
        o.matrix_basis = (
            (b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()
            @ Matrix.Translation(G)
            @ M.to_4x4()
        )
    animate(arm, k)
    return arm


sc.render.fps = 24


def animate(arm, k):
    wide = k in (1, 3)
    ad = arm.animation_data_create()
    pb = arm.pose.bones
    obj = next(o for o in arm.children if o.type == "MESH" and o.vertex_groups)
    solepts = {
        t: [
            v.co.copy()
            for v in obj.data.vertices
            if v.groups[0].group == obj.vertex_groups["Foot" + t].index
        ]
        for t in [".L", ".R"]
    }

    # Foot arcs are sampled at 24 Hz and solved analytically before baking.
    def stride(tag, side, index, frame):
        paths = [
            (-0.39, 0.237, -9),
            (-0.379, 0.183, -7),
            (-0.307, 0.139, -3),
            (-0.158, 0.137, 0),
            (0, 0.137, 0),
            (0.157, 0.178, 10),
            (0.298, 0.262, 33),
            (0.397, 0.349, 53),
            (0.45, 0.443, 68),
            (0.427, 0.519, 75),
            (0.337, 0.568, 76),
            (0.202, 0.534, 64),
            (0.026, 0.476, 48),
            (-0.153, 0.398, 29),
            (-0.29, 0.336, 13),
            (-0.363, 0.287, 0),
        ]
        y, z, pitch = paths[index % 16]
        plant(tag, side, frame, side * (0.176 if wide else 0.122), y, z, pitch, -side * 9)

    def plant(tag, side, frame, x, y, z, pitch, yaw, lift=0):
        foot = R("Z", yaw) @ R("X", pitch)
        b0, b1, b2 = [pb[n + tag] for n in ("Thigh", "Shin", "Foot")]
        base = b0.head.copy()
        floor = -min((foot @ (v - b2.bone.head_local)).z for v in solepts[tag])
        goal = V((x, y, max(z, floor + lift + 0.005)))
        knee, ankle = bend_joint(base, goal, b0.length, b1.length, V((side * 0.126, -1, 0)))
        key_chain([(b0, align(b0, knee - base)), (b1, align(b1, ankle - knee)), (b2, foot)], frame)

    def reach(tag, side, frame, goal, pole=None):
        arm, forearm = [pb[n + tag] for n in ("Arm", "Forearm")]
        base = arm.head.copy()
        elbow, palm = bend_joint(base, goal, arm.length, forearm.length + 0.085, pole or V((side * 0.55, 0, -1)))
        key_chain([(arm, align(arm, elbow - base)), (forearm, align(forearm, palm - elbow))], frame)

    def bend_joint(base, goal, upper, lower, forward):
        axis = goal - base
        L = min(axis.length, upper + lower - 0.003)
        axis.normalize()
        bend = (forward - forward.dot(axis) * axis).normalized()
        proj = (L * L + upper**2 - lower**2) / (2 * L)
        joint = base + axis * proj + bend * math.sqrt(max(0, upper**2 - proj**2))
        return joint, base + axis * L

    def align(b, delta):
        return (b.bone.tail_local - b.bone.head_local).rotation_difference(delta).to_matrix()

    def key_chain(chain, frame):
        parent_bone = chain[0][0].parent
        parent = parent_bone.matrix.to_3x3() @ parent_bone.bone.matrix_local.to_3x3().inverted()
        for b, m in chain:
            rest = b.bone.matrix_local.to_3x3()
            q = (rest.inverted() @ parent.inverted() @ m @ rest).to_quaternion()
            if q.dot(b.rotation_quaternion) < 0:
                q.negate()
            b.rotation_quaternion = q
            b.keyframe_insert("rotation_quaternion", frame=frame, group=b.name)
            parent = m

    clips = [("Idle", 72), ("Run", 16)]
    if k in (5, 6):
        clips.extend([("Charleston", 48), ("Swing", 48)])
        clips.extend([("Sing", 48)] if k == 5 else [("Piano", 48), ("Bass", 48)])
    for title, N in clips:
        run = title == "Run"
        act = bpy.data.actions.new(arm.name.split()[0] + "_" + title)
        ad.action = act
        for frame in range(1, N + 2, 4 if title == "Idle" else 1):
            u = (frame - 1) * 2 * pi / N
            c = cos(u)
            s = sin(u)

            def pose(n, x=0, y=0, z=0, delta=(0, 0, 0)):
                p = pb[n]
                base = p.bone.matrix_local.to_3x3()
                q = (base.inverted() @ R("Z", z) @ R("Y", y) @ R("X", x) @ base).to_quaternion()
                if q.dot(p.rotation_quaternion) < 0:
                    q.negate()
                p.rotation_quaternion = q
                p.keyframe_insert("rotation_quaternion", frame=frame, group=n)
                if n == "Hips":
                    p.location = base.inverted() @ V(delta)
                    p.keyframe_insert("location", frame=frame, group=n)

            if title in ("Sing", "Piano", "Bass"):
                perform(pose, plant, reach, frame, title)
                continue
            if title in ("Charleston", "Swing"):
                dance(pose, plant, reach, frame, title == "Charleston", k == 5)
                continue
            pose(
                "Hips",
                0,
                0,
                5 * c if run else 0,
                (0.027 * s if run else 0.009 * s, 0, -0.046 + 0.051 * cos(2 * u) if run else 0.005 * s),
            )
            pose(
                "Spine",
                14 + 2 * sin(2 * u) if run else 1.6 * s,
                2 * s if run else 0.65 * c,
                -11 * c if run else 2 * c,
            )
            pose("Head", -9 if run else -2 * s, 0, 6 * c if run else -5 * c)
            if "Coat" in pb:
                pose("Coat", 27 + 3 * cos(2 * u) if run else 0.5 + 0.5 * c, 2 * s if run else 0)
                pose("CoatHem", 9 + 5 * sin(2 * u) if run else 0.7 * s, 3 * c if run else 0)
            for a, tag in [(-1, ".R"), (1, ".L")]:
                t = u if a == 1 else u + pi
                if run:
                    bpy.context.view_layer.update()
                    stride(tag, a, frame - 1 + (8 if a < 0 else 0), frame)
                    pose("Arm" + tag, (4 * c if wide else 28 * cos(t)) - 8, 0, 4 * c)
                    pose("Forearm" + tag, (-6 - 3 * c if wide else -21 - 5 * cos(t)))
                else:
                    pose("Arm" + tag, -1.4 * s, 0 if wide else a * 0.93 * c)
                    pose("Forearm" + tag, 1.8 * c)
        ad.action = None
        track = ad.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, 1, act)
        strip.extrapolation = "NOTHING"
        track.mute = True
    sc.frame_set(1)
    for p in pb:
        p.matrix_basis = Matrix.Identity(4)


names = ["Rook • collector", "Bruno • boss", "Nell • driver"]
cast = [actor(k, n) for k, n in enumerate(names)]
# Coachwork. Right-handed local axes, +X toward the radiator.
paint = mat("Billiard green", "105153", 0.39, 0.24)
darkpaint = mat("Black lacquer", "101e28", 0.42, 0.23)
cherry = mat("Cherry lacquer", "98192b", 0.41, 0.22)
merlot = mat("Black cherry", "461729", 0.4, 0.24)
porcelain = mat("Bone enamel", "ffdda2", 0.24, 0.27)
glass = mat("Smoke glass", "254458", 0.44, 0.17)
shine = mat("Sky reflection", "507586", 0.36, 0.21)
tyre = mat("Rubber", "141825", 0, 0.69)
leather = mat("Saddle", "a44824", 0, 0.4)
lamp = mat("Honey glass", "fff0b6", 0.24, 0.14)


def wheel(pos, road, scale=1):
    # Layered whitewalls and crossed spokes.
    center = V(pos)
    a = 1 if center.y > 0 else -1
    ax = Y * a

    def p(d):
        return center + ax * d * scale

    def disc(l, h, r, m):
        tube(p(l), p(h), r * scale, m, 32, s=True)

    def ring(l, r, t, m):
        tor(p(l), r * scale, t * scale, m, ax, 36)

    disc(-0.092, 0.092, 0.329, tyre)
    ring(0, 0.306, 0.102, tyre)
    disc(0.088, 0.1, 0.323, cream)
    ring(0.091, 0.318, 0.01, cream)
    disc(0.1, 0.113, 0.249, silver)
    disc(0.113, 0.117, 0.233, merlot if road else ink)
    ring(0.116, 0.217, 0.009, gold)
    for i in range(16):
        t = i * pi / 8
        for d in [-0.24, 0.24]:
            tube(
                p(0.144) + V((cos(t), 0, sin(t))) * 0.082 * scale,
                p(0.117) + V((cos(t + d), 0, sin(t + d))) * 0.22 * scale,
                0.007 * scale,
                pale if road else silver,
                5,
            )
    disc(0.115, 0.155, 0.105, cherry if road else paint)
    ring(0.156, 0.091, 0.011, gold)
    disc(0.154, 0.18, 0.066, silver)
    disc(0.18, 0.19, 0.034, gold)


def cabin(x0, x1, bottom, top, w, m):
    rings(
        [
            [(x0 + t, -y, z), (x1 - t, -y, z), (x1 - t, y, z), (x0 + t, y, z)]
            for z, y, t in [(bottom, w, 0), (top, w - 0.062, 0.12)]
        ],
        m,
        0.034,
    )


def car(road):
    n = "02 • Lark roadster" if road else "01 • Regent sedan"
    collection(n)
    root = link(bpy.data.objects.new(n, None))
    root.empty_display_size = 0.2
    f = 1.49 if road else 1.62
    rear = -1.39 if road else -1.58
    w = 0.818
    body = cherry if road else paint
    trim = porcelain if road else gold
    wing = merlot if road else darkpaint
    for a in [-1, 1]:
        for x in [f, rear]:
            pos = (x, a * w, 0.408)
            start()
            wheel(pos, road)
            finish(("Front" if x > 0 else "Rear") + (".L" if a > 0 else ".R"), root, pos)
    start()
    box((0.04, 0, 0.399), (f - rear + 1.065, 1.39, 0.218), ink, 0.071)
    box(((f + rear) * 0.5, 0, 0.657), (f - rear + 1.02, 1.503, 0.482), body, 0.11)
    # Long, tapered hood
    front = f + 0.385
    rings(
        [
            [
                (x, y * ww, z)
                for y, z in [
                    (-1, 0.68),
                    (1, 0.68),
                    (1, h - 0.152),
                    (0.89, h - 0.049),
                    (0.67, h),
                    (-0.67, h),
                    (-0.89, h - 0.049),
                    (-1, h - 0.152),
                ]
            ]
            for x, ww, h in [
                (0.186, 0.743, 1.143 if road else 1.236),
                (0.56, 0.706, 1.134 if road else 1.22),
                (front, 0.506, 1.071 if road else 1.154),
            ]
        ],
        body,
    )
    h = 1.071 if road else 1.154
    bar((0.233, 0, h + 0.078), (front, 0, h + 0.008), 0.037, 0.021, gold, 0.004)
    # Grille and front apron
    box((front + 0.027, 0, 0.761), (0.151, 1.006, h - 0.394), silver, 0.066)
    box((front + 0.109, 0, 0.748), (0.042, 0.892, h - 0.469), ebony, 0.018)
    for j in range(-12, 13):
        box((front + 0.139, j * 0.034, 0.746), (0.018, 0.012, h - 0.503), silver, 0.004)
    box((front + 0.15, 0, 0.747), (0.02, 0.032, h - 0.486), gold, 0.005)
    box((front + 0.171, 0, h - 0.109), (0.031, 0.112, 0.112), gold, 0.009, R("X", 45))
    box((front + 0.19, 0, h - 0.109), (0.021, 0.068, 0.068), body, 0.006, R("X", 45))
    tube((front, 0, h), (front, 0, h + 0.073), 0.043, gold, 10, 0.021)
    for a in [-1, 1]:
        panel(
            [
                (front + 0.065, 0, h + 0.066),
                (front - 0.138, 0.103 * a, h + 0.149),
                (front - 0.059, 0.032 * a, h + 0.06),
            ],
            gold,
            (0, 0.014, 0),
        )
    for a in [-1, 1]:
        # Strakes, vents, side steps
        for j in range(14):
            x = 0.674 + j * 0.055
            y = 0.706 - (x - 0.56) * 0.2 / (front - 0.56)
            box((x, a * (y + 0.003), h - 0.182), (0.026, 0.021, 0.169), wing, 0.005, R("Y", -10))
        bar((0.291, 0.742 * a, h - 0.023), (front, 0.52 * a, h - 0.11), 0.021, 0.021, trim)
        box((0.032, a * 0.857, 0.299), (2.37, 0.404, 0.109), wing, 0.037)
        box((0.026, a * 1.055, 0.316), (2.306, 0.022, 0.041), silver, 0.006)
        for r in range(4):
            box((0.042, a * (0.82 + r * 0.051), 0.359), (1.982, 0.012, 0.009), silver)
        for x, d in [(f, 1), (rear, -1)]:
            # Swept ribbon fenders, returned edge, bright molding
            profile = [
                (-0.811, 0.354),
                (-0.668, 0.412),
                (-0.537, 0.606),
                (-0.44, 0.779),
                (-0.291, 0.888),
                (-0.106, 0.952),
                (0.087, 0.966),
                (0.243, 0.938),
                (0.371, 0.885),
                (0.506, 0.778),
                (0.578, 0.681),
            ]
            rows = []
            for t, z in profile:
                rows.append(
                    [
                        (x + d * t, a * y, z + dz)
                        for y, dz in [
                            (0.628, -0.065),
                            (0.628, 0.0),
                            (0.938, 0.027),
                            (1.027, 0.006),
                            (1.066, -0.035),
                            (1.065, -0.091),
                            (0.999, -0.102),
                            (0.931, -0.052),
                        ]
                    ]
                )
            rings(rows, wing)
            line([(x + d * t, a * 1.065, z - 0.046) for t, z in profile], 0.011, trim, 6)
        # Headlamps and small running lamps
        for y, z, r in [(0.641, h - 0.141, 0.154), (0.801, h - 0.22, 0.062)]:

            def pt(t):
                return (front + t, y * a, z)

            tube(pt(-0.209), pt(-0.061), r * 0.39, wing, 20, r)
            tube(pt(-0.061), pt(0.041), r, silver, 20)
            tor(pt(0.044), r * 0.906, 0.015, gold, X, 24, 6)
            oval(pt(0.046), (0.039, r * 0.858, r * 0.858), lamp, 16, 8)
        tube((front - 0.067, a * 0.454, 0.828), (front - 0.067, a * 0.788, 0.865), 0.031, silver)
        oval((rear - 0.583, 0.747 * a, 0.722), (0.057, 0.087, 0.084), red, 14)
        for xx, d in [(front + 0.238, 1), (rear - 0.704, -1)]:
            box((xx, 0, 0.434), (0.106, 2.016, 0.121), silver, 0.041)
            box((xx + 0.056 * d, 0, 0.432), (0.014, 1.907, 0.025), wing)
            box((xx + 0.019 * d, a * 0.673, 0.459), (0.14, 0.077, 0.245), silver, 0.024)
            box((xx - 0.142 * d, a * 0.512, 0.428), (0.328, 0.072, 0.081), ink, 0.017)
    if not road:
        box((-0.877, 0, 0.892), (2.607, 1.526, 0.676), body, 0.097)
        cabin(-2.123, 0.409, 1.183, 1.865, 0.747, glass)
        box((-0.857, 0, 1.886), (2.566, 1.542, 0.174), wing, 0.084)
        box((-0.858, 0, 1.812), (2.577, 1.545, 0.026), gold, 0.012)
        box((0.332, 0, 1.817), (0.311, 1.521, 0.051), wing, 0.018, R("Y", 6))
        bar((0.407, 0, 1.207), (0.286, 0, 1.823), 0.043, 0.038, silver)
        for a in [-1, 1]:
            for xl, xh, sz in [
                (-2.08, -1.96, 0.137),
                (-1.648, -1.612, 0.055),
                (-0.684, -0.684, 0.103),
                (0.37, 0.253, 0.11),
            ]:
                bar((xl, 0.729 * a, 1.208), (xh, 0.686 * a, 1.848), sz, 0.081, body, 0.009)
            for z in [1.219, 1.763]:
                box((-0.856, a * (0.751 if z < 1.3 else 0.703), z), (2.448, 0.035, 0.032), silver, 0.006)
            for x in [-1.593, -0.631, 0.292]:
                box((x, a * 0.766, 0.834), (0.014, 0.012, 0.726), wing)
            for x in [-0.82, -0.519]:
                box((x, a * 0.799, 1.093), (0.166, 0.046, 0.03), silver, 0.009)
                oval((x, a * 0.77, 1.093), (0.041, 0.032, 0.041), gold)
            box((-0.853, a * 0.765, 1.159), (2.526, 0.021, 0.021), gold)
            for x in [-1.3, -1.234, -0.16]:
                panel(
                    [
                        (x, 0.746 * a, 1.276),
                        (x + 0.081, 0.746 * a, 1.276),
                        (x + 0.266, 0.703 * a, 1.732),
                        (x + 0.185, 0.703 * a, 1.732),
                    ],
                    shine,
                    (0, 0.006 * a, 0),
                )
        box((rear - 0.666, 0, 0.948), (0.282, 1.263, 0.746), grain, 0.061)
        for a in [-1, 1]:
            box((rear - 0.673, 0.422 * a, 0.942), (0.301, 0.064, 0.749), belt, 0.012)
            box((rear - 0.83, 0.422 * a, 1.053), (0.029, 0.074, 0.099), gold, 0.007)
    else:
        # Tapered boat tail, two leather bucket seats
        rings(
            [
                [
                    (x, y * w0, z)
                    for y, z in [
                        (-1, 0.768),
                        (1, 0.768),
                        (1, h0 - 0.103),
                        (0.775, h0),
                        (-0.775, h0),
                        (-1, h0 - 0.103),
                    ]
                ]
                for x, w0, h0 in [
                    (-2.012, 0.457, 0.868),
                    (-1.76, 0.661, 0.99),
                    (-1.03, 0.737, 1.142),
                    (-0.856, 0.737, 1.145),
                ]
            ],
            body,
        )
        box((-0.29, 0, 0.9), (1.11, 1.376, 0.095), grain, 0.04)
        box((0.149, 0, 1.006), (0.237, 1.432, 0.251), wood, 0.044)
        for a in [-1, 1]:
            box((-0.344, 0.702 * a, 0.927), (1.244, 0.118, 0.354), body, 0.044)
            box((-0.323, 0.706 * a, 1.093), (1.187, 0.124, 0.052), porcelain, 0.019)
            box((-0.768, 0.77 * a, 1.00), (0.174, 0.031, 0.037), silver, 0.011)
            box((-0.646, a * 0.32, 1.123), (0.19, 0.575, 0.543), leather, 0.074, R("Y", -12))
            for j in range(-2, 3):
                box(
                    (-0.542, 0.319 * a + j * 0.094, 1.131), (0.055, 0.09, 0.424), belt, 0.022, R("Y", -12)
                )
            box((-0.28, 0.313 * a, 0.991), (0.562, 0.557, 0.113), leather, 0.043)
            bar((-1.911, 0.591 * a, 0.864), (-0.852, 0.737 * a, 1.06), 0.025, 0.033, porcelain)
            bar((0.224, 0.69 * a, 1.096), (0.036, 0.69 * a, 1.576), 0.043, 0.036, silver, 0.007)
            oval((0.164, 0.842 * a, 1.204), (0.051, 0.081, 0.076), silver, 12)
            tube((0.157, 0.69 * a, 1.141), (0.16, 0.846 * a, 1.185), 0.014, silver)
        bar((0.224, 0, 1.1), (0.036, 0, 1.566), 1.354, 0.022, glass)
        for z, x in [(1.572, 0.036), (1.105, 0.224)]:
            box((x, 0, z), (0.05, 1.414, 0.039), silver, 0.006)
        bar((0.224, 0, 1.096), (0.036, 0, 1.576), 0.046, 0.029, silver)
        tube((0.119, 0.339, 1.046), (-0.159, 0.339, 1.219), 0.03, silver)
        tor((-0.159, 0.339, 1.219), 0.191, 0.017, wood, (1, 0, -0.622))
        for t in [0, 2.094, 4.188]:
            tube(
                (-0.159, 0.339, 1.219),
                (-0.159 + 0.099 * sin(t), 0.339 + 0.19 * cos(t), 1.219 + 0.161 * sin(t)),
                0.012,
                gold,
            )
        for j in range(3):
            box((-0.973 - j * 0.076, 0, 1.189 - j * 0.038), (0.166, 1.373, 0.09), grain, 0.038)
        tor((-1.658, 0, 1.059), 0.315, 0.091, tyre, (-0.135, 0, 1))
        tube((-1.655, 0, 1.047), (-1.669, 0, 1.14), 0.278, merlot, 32)
        tor((-1.67, 0, 1.14), 0.24, 0.015, silver, (-0.135, 0, 1))
        box((-1.667, 0, 1.161), (0.08, 0.824, 0.038), belt, 0.009)
        box((-1.676, 0, 1.186), (0.091, 0.13, 0.025), gold, 0.007)
    finish("Coachwork", root)
    return root


cars = [car(False), car(True)]
