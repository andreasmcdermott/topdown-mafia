# Gilt & Lead

A first set of original game miniatures set in the fictional American port of Port Mercy in 1929. The title and setting are working choices. The crew share angular tailoring and exaggerated proportions, with different hat shapes, silhouettes and blocks of color for a steep camera.

[Gallery](previews/Gallery.png) · [Cast](previews/The%20Crew.jpg) · [Bruno close-up](previews/Bruno.png) · [Overhead](previews/Game%20Camera.jpg) · [Vehicles and props](previews/Motor%20Pool.jpg) · [11-second motion reel](previews/Motion.mp4)

## Play The Marlowe

The first playable level uses Three.js, Rapier 3D, WebGL 2, Web Audio and the browser Gamepad API. Play as Rook and clear 24 guards across 13 connected rooms. A single hit ends a life. Get more ammunition by picking up dropped weapons or stealing from stunned guards. The minimap shows Rook in gold, guards in red and doorways as gaps.

The 54 × 30 metre floor has 19 automatic doors. Start in the quiet lobby and head north through the lounge or east through the billiard hall. The cloakroom, office, cellar and vault each have one guard. The card room has three. The grand ballroom and supper club each have four, split between patrols and fixed posts. The minimap fades if it covers a nearby guard.

**Local development** uses Node.js 22.12+ and npm. Run `npm ci` once and `npm run dev` to start Vite. Open the loopback URL printed in the terminal. **For offline play**, run `npm run build` and open [dist/index.html](dist/index.html) directly in a desktop browser. The build embeds the art, code, fonts and license notices. Headphones or speakers are optional.

| Action | Mouse and keyboard | Standard gamepad |
| --- | --- | --- |
| Move | WASD | Left stick |
| Aim | Mouse | Right stick |
| Fire | Click or hold the left button | RT / R2 |
| Dodge / vault | Move with WASD and tap Space | Tilt the left stick and tap A / Cross |
| Slow time | Hold Shift | Hold LT / L2 |
| Throw to stun | Right click | RB / R1 |
| Pick up, swap or steal | E near a drop or stunned guard | X / Square |
| Pause or resume | Esc | Start / Options |
| Restart | Backspace | Y / Triangle |
| Menu | W and S or arrows, Enter, Esc | D-pad or left stick, A / Cross, B / Circle |

Press a pad button while the game tab is active so the browser exposes the controller. Standard mapping is assumed. If the browser blocks audio until interaction, click the page. If controls disconnect during a round the game pauses.

- Doors slide open for either side and close after everyone moves away. Tables, desks, sofas and the bar block walking. Both sides can see, shoot and throw over them. Pillars, shelving, the piano, tall planters, shipping crates, walls and closed doors block sight, shots and throws. Planters and crates can break.
- Throw your current weapon to stun the first guard it hits for 2.5 seconds of game time. The gold ring counts down until the guard recovers. A throw won't alert nearby rooms. Even empty weapons work, and the starting pistols travel together. Pick up the weapon where it lands to recover its remaining rounds, or take another drop.
- Move close while the gold ring is visible and press E or X / Square to steal the guard’s weapon. A loaded weapon on a stunned guard takes priority over your throw on the floor. Your thrown weapon stays where it landed. The guard recovers unarmed and can still attack up close.
- Only guards in the room where a shot was fired hear it. Guards can still see through open doors. Thirteen patrol fixed routes. Eleven hold posts, turning toward local sounds while armed. A question mark means investigation and an exclamation mark means visual contact.
- Dodging locks in the direction you were moving while leaving aim independent. A dodge covers up to 2.7 metres in 0.32 seconds. You evade hits for the first 0.24 seconds, then become vulnerable as you land. Dodge toward nearby low furniture to vault it and scatter loose items. Rook can stretch the jump to just under four metres if there is space to land. Tall cover and walls still stop him. The gold bar beneath Dodge fills over 0.85 seconds before you can jump again. All timings use game time.
- Bullet time slows the simulation to 27% while aiming stays responsive. There is no meter. A red line signals an imminent enemy shot.
- Rook starts with 16 rounds in Pearl & Onyx, eight per pistol. The Duet holds two shots and the Orchestra holds 40. Only guards can reload. Replacing a weapon gives exactly the rounds left in the weapon you take. Unused rounds in the old weapon are discarded. Empty drops do not replenish ammo. If there are no loaded drops, throw your empty weapon to stun a guard and steal theirs.
- Nell fires two shots before a 1.75-second reload. Bruno keeps firing in a sweeping pattern while Rook stays in sight. He reloads for 2.45 seconds after 40 rounds. A blue ring fills while a guard reloads. Stuns pause the timer. Taking a weapon before the reload finishes leaves it empty.
- The level is a single encounter with immediate retries. There is no save system or controller remapping. The vehicles are scenery. The title screen features the Regent.

[Watch the billiard balls bank and drop](previews/Billiards.mp4) · [Watch Rook vault the office desk and pool table](previews/Vault.mp4) · [Watch Bruno clear the bar and reload](previews/Glass.mp4) · [Watch the staged slow-motion ragdoll demo](previews/Ragdolls.mp4) · [See the desk, billiard hall and bar impacts](previews/Impacts.mp4)

When Rook or a guard falls, the active pose transfers to 11 rigid bodies. The pistols give a light push, the Orchestra knocks characters farther back, and the Duet can lift them off their feet. Each fall gets one capped push in the direction of impact, combined with the character’s own movement. Hats can tumble away independently. Bodies stay in the scene for the round and leave paths and pickups accessible. The retry screen appears after 1.32 seconds. Backspace can still restart immediately.

Try holding Shift and firing across the lobby desk. Papers flutter away and the candle goes out as it tips. Playing cards, bottles and billiard balls also react to nearby shots and falling bodies. A graze can tip a bottle. A direct hit or a hard landing shatters it. The bottles on shelves can break while the shelves continue to block shots. Loose objects do not block shots, movement or sight. Restarting puts everything back in place.

Both tables in the Billiard Hall have four corner pockets and two side pockets. A central hit sends a ball straight ahead. A glancing hit sends it off at an angle. Balls roll, bank off cushions and knock one another into pockets. Pocketed balls stay down until the round restarts.

### Development and verification

`src/loose.js` simulates tabletop props in the ragdoll world. Shots use an approximate height band and a small radius around each prop. Props sleep once settled. `src/billiards.js` shares the cushion and pocket layout with the renderer and handles rolling and rebounds at each physics step. `src/glass.js` handles hard contacts and scatters 15 shards per bottle. It keeps the most recent 240 pieces and releases their physics bodies once they settle. `src/propview.js` draws them with shared instanced meshes.

The original GLBs are read directly. At load time the renderer batches the skinned material groups with vertex colors. It blends idle and run, poses the arms for aiming, and substitutes the active prop. Static furniture is batched, and impact fragments and floor decals use capped instance pools.

- `src/level.js` defines rooms, collision shapes, doors and routes. `src/sim.js` contains the 120 Hz gameplay simulation, including pathfinding, line of sight and finite projectiles.
- `src/ragdolls.js` runs Rapier at 120 Hz of game time. Simplified colliders approximate the furniture, walls, sliding doors and floor. The hands and feet follow the lower limbs, and the coats follow the hips. Clothing and hat brims can occasionally clip. `src/hat.js` separates the hats from the existing skinned geometry in memory.
- `src/main.js` owns controls and menu flow. `src/assets.js`, `geometry.js`, `street.js`, `gameview.js`, `hotel.js` and `effects.js` handle rendering. `src/audio.js` synthesizes the sounds.
- `npm test` runs the deterministic simulation checks, including a complete level clear. `npm run test:browser` builds the offline file and runs Playwright in installed Chrome. The gamepad test uses synthetic standard-mapped inputs. Screenshots go to `.playwright/`.
- The embedded typefaces are Bodoni Moda and Barlow Condensed under the SIL Open Font License. Three.js is MIT licensed. Rapier is distributed under Apache 2.0, with WebAssembly embedded in the offline file.

## Original Blender collection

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

These are prototype assets. Extreme poses may cause rigid clothing or hands to intersect. The GLBs contain decorative props and locomotion clips. The game handles collision, aiming, hits and damage at runtime. All nine binaries were reimported into clean Blender scenes. The checks cover rig counts, animation changes, loop closure and separate wheel meshes.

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
