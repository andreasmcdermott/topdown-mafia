"""Compose Blender passes into presentation plates and a 24 fps motion reel.
Run on macOS with uv run --with pillow python tools/sheets.py.
"""

from PIL import Image, ImageFont, ImageDraw, ImageFilter
from pathlib import Path
from functools import lru_cache
import math, subprocess, sys

base = Path(__file__).resolve().parents[1] / "previews"
ivory = "#ffeac6"
gold = "#efb969"
rule = "#9e7951"
light = "#b1cdd0"


def art(n):
    return Image.open(base / (n + ".png")).convert("RGBA")


def fit(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.Resampling.LANCZOS)


def stamp(page, im, x, y):
    page.paste(im, (round(x - im.width / 2), round(y - im.height / 2)), im)


@lru_cache(None)
def font(f, s, i):
    return ImageFont.truetype("/System/Library/Fonts/Supplemental/" + f + ".ttc", s, index=i)


def text(page, x, y, t, size=26, color=ivory, spacing=4, f="Futura", i=0):
    pen = ImageDraw.Draw(page)
    ft = font(f, size, i)
    lengths = [ft.getlength(c) + spacing for c in t]
    x -= (sum(lengths) - spacing) / 2
    for l, c in zip(lengths, t):
        pen.text((round(x), y), c, font=ft, fill=color, anchor="lm")
        x += l


def backdrop(w, h):
    im = Image.new("RGB", (200, 140))
    p = im.load()
    for i in range(200):
        for j in range(140):
            v = max(0, 1 - ((i - 100) / 125) ** 2 - ((j - 74) / 77) ** 2)
            glow = math.exp(-(((j - 97) / 30) ** 2))
            p[i, j] = tuple(
                round(a + b * v + c * glow) for a, b, c in [(8, 20, 17), (16, 49, 11), (25, 53, 6)]
            )
    im = im.resize((w, h), Image.Resampling.BICUBIC)
    d = ImageDraw.Draw(im)
    for x, sgn in [(23, 1), (w - 24, -1)]:
        for y, dir in [(23, 1), (h - 24, -1)]:
            for j in range(3):
                t = 95 - 21 * j
                d.line([(x, y + t * dir), (x + (t - 26) * sgn, y + 26 * dir), (x + t * sgn, y)], rule, 2)
    return im


def diamond(d, x, y, r, fill=gold):
    d.polygon([(x - r, y), (x, y - r), (x + r, y), (x, y + r)], fill)


def head(page, sup):
    w = page.width
    c = w // 2
    d = ImageDraw.Draw(page)
    text(page, c, 55, "PORT MERCY    •    1929", 23, gold, 7)
    text(page, c, 132, "GILT & LEAD", 86, ivory, 8, "Bodoni 72", 2)
    for a in [-1, 1]:
        for j in [-1, 0, 1]:
            d.line(
                (c + a * (352 + 19 * abs(j)), 127 + j * 7, c + a * (627 - 17 * abs(j)), 127 + j * 7),
                rule,
                2 if j == 0 else 1,
            )
        diamond(d, c + a * 655, 127, 9)
    text(page, c, 210, sup, 22, light, 7)


def shade(im, x, y, w, h, blur=16):
    alpha = Image.new("L", im.size)
    d = ImageDraw.Draw(alpha)
    d.ellipse((x - w / 2, y - h / 2, x + w / 2, y + h / 2), 173)
    im.paste("#020914", (0, 0, *im.size), alpha.filter(ImageFilter.GaussianBlur(blur)))


def crew():
    page = backdrop(1800, 1240)
    head(page, "THE CREW")
    for x in (365, 900, 1435):
        shade(page, x, 984, 399, 69, 24)
    stamp(page, art("Cast"), 900, 638)
    for x, n, role in [
        (365, "ROOK", "THE COLLECTOR"),
        (900, "BRUNO", "THE BOSS"),
        (1435, "NELL", "THE DRIVER"),
    ]:
        text(page, x, 1081, n, 48, ivory, 6, "Bodoni 72", 2)
        text(page, x, 1145, role, 21, gold, 4)
    page.save(base / "The Crew.jpg", quality=96, subsampling=0)
    page = backdrop(1800, 1000)
    head(page, "GAME CAMERA     /     64°")
    for x in [441, 926, 1404]:
        shade(page, x, 622, 336, 232, 43)
    stamp(page, art("Overhead"), 900, 502)
    for x, n in [(441, "ROOK"), (926, "BRUNO"), (1404, "NELL")]:
        text(page, x, 907, n, 28, gold, 6)
    page.save(base / "Game Camera.jpg", quality=96, subsampling=0)


def kit():
    page = backdrop(1800, 1560)
    head(page, "THE MOTOR POOL")
    for x, name, title in [(467, "Regent", "REGENT   /   SEDAN"), (1333, "Lark", "LARK   /   ROADSTER")]:
        shade(page, x, 666, 660, 111, 32)
        stamp(page, fit(art(name), 922), x, 508)
        text(page, x, 826, title, 24, ivory, 4)
    d = ImageDraw.Draw(page)
    for a in [-1, 1]:
        d.line((900 + 200 * a, 930, 900 + a * 759, 930), rule, 2)
        diamond(d, 900 + 184 * a, 930, 6)
    text(page, 900, 930, "THE PROPS", 24, light, 6)
    stamp(page, fit(art("Props"), 1200), 871, 1206)
    text(page, 496, 1478, "PEARL   /   ONYX", 22, gold, 3)
    text(page, 1072, 1478, "ORCHESTRA   /   DUET", 22, gold, 3)
    page.save(base / "Motor Pool.jpg", quality=96, subsampling=0)


def film():
    pipe = subprocess.Popen(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            "1280x720",
            "-r",
            "24",
            "-i",
            "-",
            "-an",
            "-vcodec",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "16",
            "-movflags",
            "+faststart",
            str(base / "Motion.mp4"),
        ],
        stdin=subprocess.PIPE,
    )
    for label, prefix, frames, repeat, hold in [
        ("IDLE", "", range(1, 73, 2), 1, 2),
        ("RUN", "side", range(74, 90), 4, 1),
        ("RUN    /    QUARTER SPEED", "side", range(74, 90), 1, 4),
        ("GAME CAMERA", "high", range(74, 90), 4, 1),
    ]:
        high = prefix == "high"
        page = backdrop(1280, 720)
        text(page, 640, 58, "GILT & LEAD", 37, ivory, 6, "Bodoni 72", 2)
        text(page, 640, 661, label, 21, gold, 5)
        for x in [320, 664, 996] if high else [297, 640, 983]:
            shade(page, x, 427 if high else 578, 224, 142 if high else 46, 24 if high else 15)
        cache = []
        for fr in frames:
            im = page.copy()
            stamp(im, art(".frames/" + prefix + str(fr).zfill(3)), 640, 331 if high else 364)
            cache.append(im.tobytes())
        for _ in range(repeat):
            for frame in cache:
                for _ in range(hold):
                    pipe.stdin.write(frame)
    pipe.stdin.close()
    assert pipe.wait() == 0


if __name__ == "__main__":
    crew()
    kit()
    if "--still" not in sys.argv:
        film()
