# Gilt & Lead

A first set of original game miniatures set in the fictional American port of Port Mercy in 1929. The title and setting are working choices. The crew share angular tailoring and exaggerated proportions, with different hat shapes, silhouettes and blocks of color for a steep camera.

[Gallery](previews/Gallery.png) · [Cast](previews/The%20Crew.jpg) · [Bruno close-up](previews/Bruno.png) · [Overhead](previews/Game%20Camera.jpg) · [Vehicles and props](previews/Motor%20Pool.jpg) · [11-second motion reel](previews/Motion.mp4)

## Open the scene

Open **Gilt and Lead.blend** in Blender 5.2 and press Space to play. The scene uses meters and 24 fps. The camera shows the whole set. Use the Outliner to isolate a collection and toggle viewport overlays through the viewport overlay button. Choose an armature and switch to Pose Mode to edit it. The two animation strips are in the NLA Editor. Mute the strips before posing manually.

| Timeline | Action |
| --- | --- |
| 1–72 | Idle, one 3-second loop. Frame 73 repeats the start. |
| 74–137 | Run, four 16-frame loops. Each cycle takes two thirds of a second. |

The showcase cuts between clips. The reel shows idle, run, a quarter-speed replay and the orthographic camera at 64° above horizontal.

## Import the models

Each file in **models** is a separate glTF 2.0 binary with embedded materials. Each character includes the carried props on hand bones. The four loose props are also available for separate placement. The character clips are in place. Move the character root in your engine, starting around 3.7 m/s for the run. In Blender, character forward is –Y, vehicle forward is +X, and up is +Z. GLB exports use glTF's Y-up convention.

| GLB | Contents | Triangles |
| --- | --- | ---: |
| Rook | Collector in a sand trench coat and fedora, two contrasting pistols | 9,104 |
| Bruno | Boss in a pinstripe suit and bowler, drum-style prop | 10,652 |
| Nell | Driver in a scarlet coat and feathered cloche, short double-barrel prop | 10,416 |
| Regent | Green enclosed sedan with a trunk | 25,376 |
| Lark | Red two-seat roadster with a deck spare | 27,056 |
| Pearl, Onyx | Light and dark pistol variants | 856 each |
| Orchestra | Walnut and blue-steel drum silhouette | 2,256 |
| Duet | Gold-trimmed double-barrel silhouette | 1,012 |

Each character has a 15-bone articulated rig with rigid vertex weights. Rook and Nell have an additional coat bone. The two clips use names such as **Nell_Idle** and **Nell_Run**. Each car has four separate wheels with hub-centered origins, ready for independent transforms. The cars have no driving physics. Materials use solid colors, metallic values and roughness. No texture files or add-ons are required to view the assets.

## Scope and checks

These are prototype assets. Extreme poses may cause rigid clothing or hands to intersect. The weapon props are decorative exterior shapes. There are no combat actions, damage states, collisions, LODs or gameplay systems in this pass. All nine binaries were reimported into clean Blender scenes. The checks cover rig counts, animation changes, loop closure and separate wheel meshes. A target engine has not been selected or tested.

## Optional rebuild

The source is in **tools**. The files above are ready to use without running these commands. Run from this folder on a copy if you have made edits. The generator replaces the named Blender scene and GLBs.

```sh
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/export.py
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/check.py
```

To rebuild the optional presentation media on macOS, use Blender, ffmpeg, uv and the system fonts Futura and Bodoni 72.

```sh
"$BLENDER" -b "Gilt and Lead.blend" --python-exit-code 1 --python-expr 'import bpy; bpy.ops.render.render(write_still=True)'
for pass in plates animate stride; do
    "$BLENDER" -b "Gilt and Lead.blend" --python-exit-code 1 -P tools/proofs.py -- "$pass"
done
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/detail.py
uv run --with pillow python tools/sheets.py
```
