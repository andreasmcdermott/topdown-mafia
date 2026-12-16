import bpy, math, sys, os
from mathutils import Vector as V
from pathlib import Path
from math import radians as rad, sin, cos

ROOT = Path(__file__).resolve().parents[1]
sc = bpy.context.scene


def setup():
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 12
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.world = bpy.data.worlds.new("Blue hour")
    sc.world.color = (0.38, 0.46, 0.6)


def aim(o, at):
    o.rotation_euler = (V(at) - o.location).to_track_quat("-Z", "Y").to_euler()


def light(n, xyz, power, size, col):
    l = bpy.data.lights.new(n, "AREA")
    l.energy = power
    l.shape = "DISK"
    l.size = size
    l.color = col
    o = bpy.data.objects.new(n, l)
    sc.collection.objects.link(o)
    o.location = xyz
    aim(o, (0, 0, 1))


def studio():
    setup()
    ca = bpy.data.cameras.new("Portrait lens")
    ca.type = "ORTHO"
    cam = bpy.data.objects.new("Gallery", ca)
    sc.collection.objects.link(cam)
    sc.camera = cam
    light("Amber key", (-3, -4, 6), 690, 4, (1, 0.784, 0.56))
    light("Window", (4, -3, 4), 480, 3, (0.57, 0.78, 1))
    light("Edge | gold", (1, 3, 4), 980, 3, (1, 0.625, 0.32))
    light("Edge | ice", (-4, 2, 3), 510, 2, (0.42, 0.75, 1))


def shot(w, h, width, elev=10, azi=15, at=(0, 0, 1)):
    cam = sc.camera
    cam.data.ortho_scale = width * max(1, h / w)
    a = rad(azi)
    t = rad(elev)
    cam.location = V(at) + V((sin(a) * cos(t), -cos(a) * cos(t), sin(t))) * 14
    aim(cam, at)
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.resolution_percentage = 100


def render(n, samples=10):
    sc.cycles.samples = samples
    sc.render.filepath = str(ROOT / "previews" / (n + ".png"))
    bpy.ops.render.render(write_still=True)
