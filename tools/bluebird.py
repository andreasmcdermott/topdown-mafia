"""The Bluebird's evening wear and four-beat dance steps, built by build.py."""

# Names survive in the GLB so the game can change fabrics and omit accessories.
silk = mat("Silk", "16a69e")
trim = mat("Trim", "ffbf64")
complexion = mat("Complexion", "bd7049")
waves = mat("Waves", "311e2b")
plume = mat("Plume", "fff4cc")
rose = mat("Rose", "dc385b")
felt = mat("Felt", "312e48")
ribbon = mat("Ribbon", "c54d4f")
whiskers = mat("Whiskers", "291b24")


def guest_head(H, bob):
    part("Head")
    loft([(-0.19, 0.067, 0.082, -0.067), (-0.149, 0.118, 0.113, -0.048),
          (-0.065, 0.156, 0.158, -0.012), (0.076, 0.152, 0.157),
          (0.141, 0.103, 0.103)], complexion, 16, 0.83)
    for a in (-1, 1):
        x = a * 0.067
        oval((x, -0.159, -0.032), (0.038, 0.013, 0.019), linen, 8, 4)
        oval((x, -0.172, -0.032), (0.013, 0.006, 0.018), ink, 7, 4)
        bar((x - a * 0.033, -0.174, -0.019), (x + a * 0.048, -0.166, -0.01), 0.011, 0.012, ink)
        bar((x - a * 0.042, -0.164, 0.006), (x + a * 0.038, -0.158, 0.018), 0.016, 0.016, waves)
        oval((a * 0.154, 0, -0.049), (0.032, 0.033, 0.052), complexion, 8, 4)
        bar((0, -0.166, -0.135), (a * 0.051, -0.16, -0.122),
            0.019 if bob else 0.009, 0.012, wool if bob else shadow)
    loft([(-0.094, 0.027, 0.024, -0.17), (-0.079, 0.03, 0.031, -0.175),
          (-0.027, 0.011, 0.011, -0.165)], complexion, 6)
    oval((0, 0.058, 0.033), (0.172, 0.14, 0.157), waves, 16, 7)
    loft([(0.043, 0.166, 0.17), (0.128, 0.157, 0.163),
          (0.185, 0.098, 0.104), (0.199, 0.045, 0.052)], waves)
    if bob:
        # Finger waves, crystal drops and a jewelled bandeau.
        oval((0, 0.094, -0.041), (0.191, 0.13, 0.162), waves)
        for a in (-1, 1):
            oval((a * 0.149, 0.003, -0.025), (0.061, 0.14, 0.161), waves, 12, 7, R("X", 12))
            oval((a * 0.155, -0.081, -0.09), (0.047, 0.067, 0.068), waves, 10, 5)
            tube((a * 0.174, -0.111, -0.093), (a * 0.174, -0.114, -0.176), 0.009, gold, 6)
            oval((a * 0.174, -0.114, -0.171), (0.019, 0.018, 0.032), linen, 6, 4)
        oval((-0.049, -0.122, 0.065), (0.111, 0.055, 0.053), waves, 12, 5, R("Y", -18))
        for z, h, m in [(0.041, 0.047, trim), (0.055, 0.018, silk)]:
            loft([(z, 0.208, 0.208, 0.012), (z+h, 0.205, 0.207, 0.012)], m, 24)
        for tilt, length in [(36, 0.305), (13, 0.36), (-9, 0.243)]:
            loft([(0, 0.008, 0.01), (length * 0.45, 0.047, 0.017),
                  (length * 0.77, 0.041, 0.017), (length, 0.005, 0.005)],
                 plume, 8, 1, (0.157, -0.123, 0.061), R("X", -26) @ R("Y", tilt))
        for j in range(6):
            u = j * pi / 3
            oval((0.157 + 0.054*cos(u), -0.138, 0.064 + 0.054*sin(u)),
                 (0.041, 0.033, 0.042), rose, 7, 4)
        box((0.157, -0.171, 0.064), (0.061, 0.04, 0.061), gold, 0.005, R("Y", 45))
    else:
        for a in (-1, 1):
            oval((a * 0.149, -0.017, 0.047), (0.028, 0.088, 0.086), waves, 9, 5)
            oval((a * 0.04, -0.172, -0.109), (0.048, 0.017, 0.015), whiskers, 9, 4, R("Y", a*12))
        oval((-0.029, -0.101, 0.103), (0.148, 0.087, 0.078), waves, 14, 6, R("Y", -16))
        # Silk top hat with a curled brim and a flared crown.
        tilt = R("Y", -9) @ R("X", -6)
        c = (0, 0, 0.098)
        loft([(-0.01, 0.275, 0.27), (0.008, 0.28, 0.275), (0.025, 0.267, 0.265),
              (0.018, 0.194, 0.207), (0.119, 0.187, 0.201), (0.256, 0.213, 0.222),
              (0.269, 0.204, 0.213)], felt, 24, 1, c, tilt)
        loft([(0.019, 0.2, 0.214), (0.089, 0.195, 0.21)], ribbon, 24, 1, c, tilt)
    for v in bm.verts:
        v.co.z += H
    done()


def iris_costume(H, hip):
    guest_head(H, True)
    part("Spine")
    tube((0, 0, 1.334), (0, 0, H - 0.1), 0.079, complexion)
    loft([(1.23, 0.179, 0.132), (1.354, 0.214, 0.127), (1.391, 0.188, 0.113),
          (1.436, 0.087, 0.086)], complexion)
    loft([(0.926, 0.188, 0.145), (1.113, 0.159, 0.123), (1.249, 0.209, 0.159),
          (1.318, 0.199, 0.146)], silk)
    for a in (-1, 1):
        line([(a*0.133, -0.101, 1.298), (a*0.138, -0.067, 1.421),
              (a*0.138, 0.054, 1.421), (a*0.133, 0.11, 1.295)], 0.019, trim)
        for i in range(12):
            t = i / 12
            oval((a * 0.119 * (1-t*t), -0.086 - 0.087*sin(t*pi/2), 1.437 - 0.24*t),
                 (0.014, 0.014, 0.014), linen, 7, 4)
    box((0, -0.17, 1.193), (0.052, 0.022, 0.052), gold, 0.004, R("Y", 45))
    done()
    part("Hips")
    # Dropped waist and two rows of scalloped fringe.
    loft([(hip-0.186, 0.306, 0.233), (0.85, 0.273, 0.218), (hip, 0.225, 0.165), (1.026, 0.181, 0.139)], silk)
    loft([(0.911, 0.241, 0.179), (0.972, 0.219, 0.163)], trim)
    for z, r, d in [(0.899, 0.257, 0.195), (0.788, 0.306, 0.24)]:
        for i in range(20):
            u = i*pi/10
            panel([(r*sin(u-0.154), -d*cos(u-0.154), z),
                   (r*sin(u+0.154), -d*cos(u+0.154), z),
                   ((r+0.066)*sin(u), -(d+0.059)*cos(u), z-0.128)],
                  trim if i % 2 == 0 else silk, (-0.012*sin(u), 0.012*cos(u), 0))
    done()
    return complexion, black


def weight_fringe(mesh, belt, hip):
    # Follow the nearer thigh, blending across the centre seam and into the belt.
    left = mesh.vertex_groups.new(name="Thigh.L")
    right = mesh.vertex_groups.new(name="Thigh.R")
    for v in mesh.data.vertices:
        drop = max(0, min(1, (hip - v.co.z) / 0.2))
        mix = max(0, min(1, 0.5 + v.co.x / 0.18))
        belt.add([v.index], 1 - drop, "REPLACE")
        left.add([v.index], drop * mix, "REPLACE")
        right.add([v.index], drop * (1 - mix), "REPLACE")


def leon_costume(H, hip):
    guest_head(H, False)
    part("Spine")
    tube((0, 0, 1.391), (0, 0, H - 0.113), 0.096, complexion)
    loft([(0.922, 0.262, 0.19), (1.119, 0.207, 0.145), (1.418, 0.284, 0.184),
          (1.475, 0.257, 0.162), (1.527, 0.114, 0.109)], silk, 16, 0.74)
    loft([(1.448, 0.14, 0.198, -0.018), (1.537, 0.109, 0.132)], linen, 14, 0.85)
    panel([(-0.132, -0.187, 1.506), (0.132, -0.187, 1.506), (0, -0.174, 1.142)], linen)
    for a in (-1, 1):
        panel([(a*x, y, z) for x, y, z in [(0.124, -0.194, 1.512), (0.174, -0.174, 1.423),
               (0.226, -0.151, 1.464), (0.189, -0.175, 1.367), (0, -0.182, 1.095)]], black)
        tube((0, -0.212, 1.461), (a * 0.094, -0.205, 1.461), 0.019, trim, 6, 0.046)
        bar((a * 0.106, -0.166, 1.058), (a * 0.22, -0.107, 1.082), 0.032, 0.022, black)
    box((0, -0.221, 1.461), (0.046, 0.045, 0.056), trim, 0.008)
    for i in range(3):
        oval((0, -0.19, 1.35-i*0.066), (0.012, 0.009, 0.012), ink, 7, 4)
    for i in range(5):
        t = i * 2*pi/5
        oval((0.173 + 0.032*cos(t), -0.185, 1.389 + 0.032*sin(t)), (0.027, 0.022, 0.026), rose, 7, 4)
    oval((0, -0.172, 1.074), (0.019, 0.012, 0.019), gold, 8, 4)
    done()
    part("Hips")
    loft([(hip-0.122, 0.212, 0.149), (hip+0.087, 0.207, 0.146)], ink, 16)
    done()
    return complexion, ink


def guest_arm(bones, tag, a, shoulder, skin, bare=False):
    elbow = shoulder + V((a*0.122, -0.035, -0.292))
    hand = elbow + V((a*0.055, -0.251, -0.242))
    wrist = arm_bones(bones, tag, shoulder, elbow, hand)
    r = 0.076 if bare else 0.108
    joint(shoulder, elbow, wrist, r, "Arm"+tag, "Forearm"+tag,
          [(-0.24, 0.43, 0.43), (-0.1, 0.92, 0.92), (0.11, 1, 1), (0.79, 0.79, 0.79), (1, 0.75, 0.75)],
          [(0.18, 0.82, 0.82), (0.43, 0.78, 0.78), (0.97, 0.59, 0.59)],
          skin if bare else silk, black if bare else None)
    part("Forearm"+tag)
    limb(elbow, wrist, r, gold if bare else linen, [(0.86, 0.69, 0.69), (1.035, 0.645, 0.645)])
    done()
    part("Hand"+tag)
    fabric = black if bare else skin
    tube(wrist, hand, r*0.54, fabric, 9)
    oval(hand, (0.046, 0.067, 0.088), fabric, 9, 5, R("X", -43))
    oval(hand + V((-a*0.043, -0.021, 0.023)), (0.026, 0.042, 0.024), fabric, 7, 4)
    done()


def dance(pose, plant, reach, frame, charleston, iris):
    # 24 fps, 120 bpm. Change the supporting foot every two beats.
    u = frame * pi / 24
    sway, bounce = sin(u), cos(4*u)
    height = 1.355 if iris else 1.45
    turn = 13*sin(2*u) if charleston else 19*cos(u)
    shift = -0.084*sway if charleston else 0.122*sway
    pose("Hips", 0, 4*sway, turn, (shift, 0, -0.066 - 0.031*bounce))
    pose("Spine", 5 + 6*cos(2*u), -11*sway, -1.54*turn)
    pose("Head", -6 + 4*bounce, 5*sway, 9*sin(u+0.3))
    bpy.context.view_layer.update()
    for side, tag in [(-1, ".R"), (1, ".L")]:
        # A lifted foot travels out on the first beat and back on the second.
        t = (frame + (24 if side < 0 else 0)) % 48
        step = min(t, 24) * pi/24
        out = sin(step)**2
        flick = sin(2*step)
        if charleston:
            # Charleston kick, then flick the heel back. Counter-swing the arms.
            x = 0.158 + 0.042*out
            y = -0.43*flick*sin(step)
            lift = 0.116*flick**2
            pitch = -25*flick + 8*flick**2
            swing = side * 1.26 * cos(u) * sin(2*u - 0.12)
            palm = (side * (0.484 + 0.082*bounce), -0.142 + 0.415*swing,
                    height - 0.442 + 0.19*swing**2 - 0.128*swing)
        else:
            # Step out, touch, close. Lift one hand while opening the other arm.
            x = 0.171 + 0.225*out
            y = -0.076*out
            lift = 0.077*flick**2
            pitch = 13*flick**2
            high = (1 + side*cos(u))/2
            palm = (side*(0.708 - 0.286*high + 0.061*sin(4*u)), -0.298 - 0.121*high,
                    height - 0.299 + 0.717*high + 0.061*bounce)
        pole = V((side*0.75, 1, -0.2)) if charleston else None
        reach(tag, side, frame, V(palm), pole)
        pose("Hand"+tag, 11*bounce, 0, side*14)
        plant(tag, side, frame, side*x, y, 0, pitch, side*(19*out - 7), lift)


def perform(pose, plant, reach, frame, role):
    # The band stays at the stage props while the guests dance.
    beat = frame * pi / 6
    sway = sin(beat/4 + 0.4)
    pose("Hips", 0, 0, 0, (0.032*sway, 0, -0.05 - 0.015*cos(beat)))
    pose("Spine", 13 if role == "Piano" else 8, -4*sway, 4*sway)
    pose("Head", 2 - 5*cos(beat), 4*sway, 8*sway)
    bpy.context.view_layer.update()
    for side, tag in [(-1, ".R"), (1, ".L")]:
        plant(tag, side, frame, side*0.19, 0, 0, 0, -side*9)
        if role == "Piano":
            palm = (side*0.246 + 0.07*sway, -0.487, 1.171 + side*0.035*sin(beat*2))
        elif role == "Bass":
            palm = (-0.105, -0.554, 1.632 + 0.09*sway) if side > 0 else (-0.082, -0.658 + 0.034*sin(beat), 1.126)
        else:
            palm = (0.044, -0.346, 1.351) if side > 0 else (-0.482, -0.352, 1.31 + 0.17*sway)
        reach(tag, side, frame, V(palm))
