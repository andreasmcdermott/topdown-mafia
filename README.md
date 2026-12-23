# Gilt & Lead

A first set of original game miniatures set in the fictional American port of Port Mercy in 1929. The title and setting are working choices. The crew share angular tailoring and exaggerated proportions, with different hat shapes, silhouettes and blocks of color for a steep camera.

[Gallery](previews/Gallery.png) · [Cast](previews/The%20Crew.jpg) · [Bruno close-up](previews/Bruno.png) · [Overhead](previews/Game%20Camera.jpg) · [Vehicles and props](previews/Motor%20Pool.jpg) · [11-second motion reel](previews/Motion.mp4)

## Play Gilt & Lead

[Play in your browser](https://gilt-and-lead.amcdrmtt.workers.dev/) or use the offline build below. **Start game** opens The Marlowe by default. **Choose level** jumps to any encounter from the main menu, pause menu or defeat screen. After a win, select **Next level** to continue or **Replay** to try again. [See the seven levels and controls](LEVELS.md).

| Level | Objective | Controls |
| --- | --- | --- |
| The Marlowe | Clear 24 guards from the hotel | On foot |
| River Run | Survive a bridge ambush as a passenger | Aim, fire and use bullet time as on foot. Tap Space or A / Cross to duck. Right-click or tap RB / R1 to reload both pistols early. They reload automatically when empty. |
| Freight Terminal | Clear 29 guards from Pier 7 | On foot |
| The Getaway | Ram gold-striped rivals off the bridge and beat the clock | Steer with A/D or left stick, accelerate with W or RT, brake with S or LT. |
| The Speakeasy | Raid the Bluebird and uncover the Don’s travel plans | On foot |
| The Night Express | Clear six train cars and take down the Don | On foot |
| Mercy Bank | Clear 26 guards across the bank and its gold reserve | On foot |

### Port Mercy 2.0 · City drive playtest

[City map](previews/PortMercy.jpg) · [Foundry Bridge at sunset](previews/FoundryBridge.jpg) · [Campaign roadmap](ROADMAP.md)

Explore 24 blocks across two riverbanks. Follow the minimap over Union Bridge to the station, take Foundry Bridge to the factories, or slip down a narrow alley. Traffic crosses the river, tugs pass under the bridges and a streetcar runs along the eastern tracks. Each of your first three distinct wins shifts the light from afternoon through sunset and dusk to night.

Select **City drive** on the title screen to drive the Lark around Port Mercy. Start at The Marlowe, Freight Terminal or The Speakeasy. The Bluebird has a front door, a kitchen entrance and a back alley. Clearing the club reveals the Night Express. A key in the Don’s coat leads to Mercy Bank. Your first two distinct wins also unlock the two bridge jobs. The map and progress stay in memory until you reload the page. All seven standalone chapters are still available through **Choose level**.

Drive with W/S and steer with A/D. Hold M to pause and see the map, tap Tab to change the gold route, and press E at a marked entrance. [See gamepad controls and pursuit tips](LEVELS.md#city-drive).

### The Marlowe

The first playable level uses Three.js, Rapier 3D, WebGL 2, Web Audio and the browser Gamepad API. Play as Rook and clear 24 guards across 13 connected rooms. A single hit ends a life. Get more ammunition by picking up dropped weapons or stealing from stunned guards. The minimap shows Rook in gold, guards in red and doorways as gaps.

The 54 × 30 metre floor has 19 automatic doors. Start in the quiet lobby and head north through the lounge or east through the billiard hall. The cloakroom, office, cellar and vault each have one guard. The card room has three. The grand ballroom and supper club each have four, split between patrols and fixed posts. The minimap fades if it covers a nearby guard.

**Local development** uses Node.js 22.12+ and npm. Run `npm ci` once and `npm run dev` to start Vite. Open the loopback URL printed in the terminal. **For offline play**, run `npm run build` and open [dist/index.html](dist/index.html) directly in a desktop browser. The build embeds the art, audio, code, fonts and license notices. Headphones or speakers are optional.

| Action | Mouse and keyboard | Standard gamepad |
| --- | --- | --- |
| Move | WASD | Left stick |
| Aim | Mouse | Right stick |
| Fire / swing | Click or hold the left button | RT / R2 |
| Dodge / vault | Move with WASD and tap Space | Tilt the left stick and tap A / Cross |
| Slow time | Hold Shift | Hold LT / L2 |
| Throw to stun | Right click | RB / R1 |
| Pick up, swap or steal | E near a drop or stunned guard | X / Square |
| Pause or resume | P / Esc | Start / Options |
| How to play | H | Pause, then select How to play |
| Restart immediately, even during the death slowdown | Backspace | Y / Triangle |
| Menu | W and S or arrows, Enter, Esc | D-pad or left stick, A / Cross, B / Circle |

Mouse play captures the cursor inside the game, including in windowed mode. **P** and the pause button keep the mouse captured. A separate menu cursor lets you adjust settings, retry or switch levels without moving your aim or triggering another capture notice. **Esc** releases the mouse and pauses active play. Switching windows also releases it. The browser may show its notice when you capture the mouse again. If capture is unavailable, aiming and menus still work with the native mouse.

Open **How to play** from either menu or press **H** during play. The guide pauses the game. Press **H** again to return.

Open **Settings** from the title screen or pause menu to toggle sound, fullscreen and guard callouts or adjust difficulty, music and effects. Use the mouse, arrow keys or D-pad. The title screen also has shortcuts for sound and fullscreen. Muting keeps both volume levels intact. The browser remembers your preferences when storage is available. Fullscreen follows the current browser session.

Press a pad button while the game tab is active so the browser exposes the controller. Standard mapping is assumed. If the browser blocks audio until interaction, click the page. If controls disconnect during a round the game pauses.

- Walk into double doors to swing them away from you. A bullet from either side can kick them open from a distance. The first round hits the wood. Follow-up shots can pass through the gap. The doors swing shut once the opening clears. A fallen body in the doorway keeps them open. Tables, desks, sofas and the bar block walking. Both sides can see, shoot and throw over them. Pillars, shelving, the piano, tall planters, shipping crates, walls and closed doors block sight, shots and throws. Planters and crates can break.
- Throw your current weapon to stun the first guard it hits for 2.5 seconds of game time. The gold ring counts down until the guard recovers. A throw won't alert nearby rooms. Even empty weapons work, and the starting pistols travel together. Pick up the weapon where it lands to recover its remaining rounds, or take another drop.
- Move close while the gold ring is visible and press E or X / Square to steal the guard’s weapon. Loaded guns and bats take priority over empty weapons, including when a throw lands at a guard’s feet. Among usable weapons, a steal takes priority over a floor pickup. You can still recover an empty weapon when unarmed. Your thrown weapon stays where it landed. The guard recovers unarmed and can still attack up close.
- Gunfire alerts guards in the same room and in rooms directly connected by open doors. Sound stops after one doorway. Guards investigate your shots. When a teammate fires, idle guards turn in place and watch the firing direction for 1.5 seconds after the last shot. They need to see you before they aim. If you shoot a closed door, guards on the far side investigate the impact. Guards can shoot a door open while investigating. A question mark means investigation and an exclamation mark means visual contact.
- Thirteen guards patrol and eleven hold posts until alerted. Each room has at most one pursuer, usually a bat carrier or a patrolling gunman. The others keep their roles even if the pursuer falls. Gunners step around teammates and take a steady aim before firing. While reloading they seek nearby solid cover or keep moving if exposed.
- If you retreat through a doorway, sentries watch it from inside the room. Ambushers try to get behind solid cover before peeking out. They react to the last sighting or sound and resume their patrol or post after five quiet seconds. Try drawing their attention to one entrance and using another.
- Dodging locks in the direction you were moving while leaving aim independent. A dodge covers up to 2.7 metres in 0.32 seconds. You evade hits for the first 0.24 seconds, then become vulnerable as you land. Dodge toward nearby low furniture to vault it and scatter loose items. Rook can stretch the jump to just under four metres if there is space to land. Tall cover and walls still stop him. The bar next to the double chevron fills over 0.85 seconds before you can jump again. All timings use game time.
- Bullet time slows the simulation to 27% while aiming stays responsive. The stopwatch meter holds two to four real seconds depending on difficulty and refills from empty in six seconds at normal speed. You can spend a partial charge. If it runs out, release Shift or LT / L2 before activating it again. Pausing freezes the meter. A red line signals an imminent enemy shot.
- Rook starts with 16 rounds in Pearl & Onyx, eight per pistol. The top row tracks Pearl in the right hand and the bottom row tracks Onyx in the left. The Duet shows two red shells, the revolver shows its six chambers, and the Orchestra shows 40 rounds in groups of five. On foot, only guards can reload. Replacing a weapon gives exactly the rounds left in the weapon you take. Unused rounds in the old weapon are discarded. Empty drops do not replenish ammo. If there are no loaded drops, throw your empty weapon to stun a guard and steal theirs.
- Nell fires two shots before a 1.75-second reload. Bruno keeps firing in a sweeping pattern while Rook stays in sight. He reloads for 2.45 seconds after 40 rounds. A blue ring fills while a guard reloads. Stuns pause the timer. Taking a weapon before the reload finishes leaves it empty.
- Each level allows immediate retries. There is no save system or controller remapping.

### Close quarters

[Watch a staged revolver theft, a dodge and a bat strike](previews/CloseQuarters.mp4) · [See the four ammunition displays](previews/Ammo.png)

- **Vince** wears a straw boater, tinted glasses and a blue waistcoat over rolled white sleeves. Look for him at the north end of the lounge. His revolver holds six rounds and fires quick, individually aimed bullets. When he reloads, all six cases come out together. It takes him 2.1 seconds. If you take the revolver you get the remaining rounds.
- **Slug** wears a rust flat cap, a sleeveless undershirt and red suspenders. He carries a baseball bat. He patrols the Long Bar, Grand Ballroom, Supper Club and Card Room. He runs around obstacles and commits to the red arc when he winds up. Dodge out of the arc, interrupt him with a throw, or keep a desk between you. Take his bat and use the fire button to swing. One swing can hit several guards within 1.55 metres. You can also throw and recover the bat.
- **Duet** fires seven pellets over a 12° arc. The two-shell limit is unchanged.
- **Accuracy** on pause and at the end of a run counts firearm discharges that hit at least one guard. Each shotgun blast counts once, even when it takes down several guards. Each round of automatic fire counts individually. Throws, dry fires, melee and friendly fire by guards are excluded. A dash means no shots fired. Restarting clears the stats.

Vince and Slug each have their own model and animation clips. The revolver and bat are built in Three.js in `src/arms.js`. The revolver uses a lower-pitched pistol recording with a synthesized tail.

### Difficulty

Click **Difficulty** on the title screen or in Settings to cycle through the modes. With the keyboard or gamepad, select the row and use left or right. Hard is the default. Changing difficulty while paused preserves the current charge percentage and each guard’s aiming progress.

| Mode | Bruno aims | Nell aims | Vince aims | Slug winds up | Bullet time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Easy | 1.00 s | 1.15 s | 1.05 s | 0.62 s | 4 s |
| Medium | 0.70 s | 0.82 s | 0.75 s | 0.48 s | 3 s |
| Hard | 0.40 s | 0.50 s | 0.45 s | 0.36 s | 2 s |

Aim times start once the guard is facing Rook. On River Run, gunmen aim for 0.85 s on Easy, 0.60 s on Medium and 0.35 s on Hard. One hit kills Rook on foot or when exposed in River Run. In The Getaway, enemy fire damages the car and the twentieth hit wrecks it.

### Sound and callouts

[Gunfire preview](previews/Marlowe.mp3) · [Impact sounds with No Good Layabout](previews/Impacts.mp3) · [Credits, licenses and source recordings](audio/CREDITS.txt)

The score cycles through “Hard Boiled”, “No Good Layabout” and “Bass Walker” by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The playlist starts after the first interaction and continues across retries. Choose **Next track** in Settings to skip ahead. Tracks are trimmed, level matched and compressed. Bullet time softens the jazz and slows gunfire. Each weapon cycles between three mixes of CC0 recordings. The Tommy gun uses a Carl Gustav M45 layered with a 1911.

CC0 effects distinguish breaking glass, splintering crates, ceramic planters, bullet strikes on wood and masonry, stuns, body hits and falls. Rook gets a heavier impact sound when hit.

Pistols and Orchestra eject spinning brass on every shot. The Duet ejects both shells when opened after the second shot. Casings bounce and ring on the floor, with the last 192 kept for the round. Guards may show a short speech bubble on sight. Only one bubble appears at a time, with three seconds between callouts and at most one per guard. There are no voice recordings.

### Damage and hidden interactions

[Watch the 13-second staged gameplay preview with sound](previews/HouseSpecials.mp4)

[Watch pottery, blood and brass in the lobby](previews/ParticlePhysics.mp4)

Gunfire briefly lights up nearby walls and furniture. Watch for tapered sparks and plaster chips on masonry, longer splinters on wood and a drifting puff of dust after a hit. The nearest candle flickers and lights the tabletop until it tips.

Shoot the green glass lamp on the lobby desk, the globes beside doorways or the caged work lights on freight pallets. Each fitting goes dark independently and stays broken until restart. Guards can shoot them out too. A shot passes through a tabletop lamp and can still hit a guard behind it. Lighting changes are cosmetic and leave guard vision unchanged.

Vase fragments, sparks and casings bounce off walls, closed doors and furniture. Faceted blood drops stretch along their flight paths, splash on walls and leave irregular marks on landing. A darker pool spreads beneath a fallen character. Debris can land on a desk or fall off a crate when it breaks. Open doorways let particles through.

Bullets leave holes on the [vertical faces of walls and pillar shafts](previews/BulletHoles.jpg). The overhead camera hides some marks on the far sides. The outer stones of each pillar can fly off and bounce across the floor. The central shaft keeps blocking movement, shots and sight. The most recent 420 bullet holes remain until the round resets.

All three pianos play notes across two octaves. Aim along the keyboard or try a shotgun chord. The samples come from Alexander Holm’s [Salamander Grand Piano](https://github.com/Tonejs/audio/tree/master/salamander), trimmed, faded and repitched under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

Every desk bell rings when shot. Each bell releases a shower of coins on its third hit, once per round. The coins are decorative. A shotgun volley counts as one ring.

[Watch the billiard balls bank and drop](previews/Billiards.mp4) · [Watch Rook vault the office desk and pool table](previews/Vault.mp4) · [Watch Bruno clear the bar and reload](previews/Glass.mp4) · [Watch the staged slow-motion ragdoll demo](previews/Ragdolls.mp4) · [See the desk, billiard hall and bar impacts](previews/Impacts.mp4)

When Rook or a guard falls, the active pose transfers to 11 rigid bodies. Damped joints limit head and shoulder rotation and let elbows relax into a slight bend. Blood spray follows the shot direction, with more droplets from heavy hits. The pistols give a light push. The Orchestra knocks guards farther back, the revolver sends them about twice as far as the pistols, and the Duet delivers the strongest kick. Each fall gets one capped push in the direction of impact, combined with the character’s own movement. Hats can tumble away independently. Bodies stay in the scene for the round and leave paths and pickups accessible. The retry screen appears after 1.32 seconds. Backspace can still restart immediately.

Try holding Shift and firing across the lobby desk. Papers flutter away and the candle goes out as it tips. Try sweeping a burst across the Lounge card tables to scatter the winnings, or across freight pallets to send shipping slips flying. Playing cards, bottles and billiard balls also react to nearby shots and falling bodies. A graze can tip a bottle. A direct hit or a hard landing shatters it. The bottles on shelves can break while the shelves continue to block shots. Loose objects do not block shots, movement or sight. Restarting puts everything back in place.

Both tables in the Billiard Hall have four corner pockets and two side pockets. A central hit sends a ball straight ahead. A glancing hit sends it off at an angle. Balls roll, bank off cushions and knock one another into pockets. Pocketed balls stay down until the round restarts.

### Development and verification

`src/particles.js` checks the path of each particle through 3D scenery every frame, using the same furniture heights as the ragdolls. Small particles skip collisions with each other. Each occupied grid cell shares a list of nearby obstacles for the frame. Long sweeps fall back to checking the entire scene. The renderer keeps up to 1,400 active particles, 144 smoke and dust puffs, 1,200 settled fragments and 192 casings.

The indoor maps use one 1,280 × 1,280 directional shadow map centred on the camera view. Characters, swinging doors and airborne fragments cast shadows. `src/gunlight.js` reuses two muzzle lights and one impact light across shots. Every working lamp has a pool of light. `src/lampview.js` shares three point lights among the closest fittings so they can also light moving objects. These lights, flashes and candles do not render additional shadow maps.

`src/loose.js` simulates tabletop props in the ragdoll world. Shots use an approximate height band and a small radius around each prop. Props sleep once settled. `src/billiards.js` shares the cushion and pocket layout with the renderer and handles rolling and rebounds at each physics step. `src/glass.js` handles hard contacts and scatters 15 shards per bottle. It keeps the most recent 240 pieces and releases their physics bodies once they settle. `src/propview.js` draws them with shared instanced meshes.

The original GLBs are read directly. At load time the renderer batches the skinned material groups with vertex colors. It blends idle and run, poses the arms for aiming, and substitutes the active prop. Rook’s wrists track the grips of both pistols through recoil. During play, a damped spring drives the coat hem from forward and sideways velocity in simulation time. The exported clips include their own coat animation for standalone playback. Static furniture is batched, and impact fragments and floor decals use capped instance pools.

- `src/level.js` defines rooms, collision shapes, doorways and routes. `src/doors.js` computes the hinge positions and shared collision geometry. `src/sim.js` contains the 120 Hz gameplay simulation, including pathfinding, line of sight and finite projectiles.
- `src/ragdolls.js` runs Rapier at 120 Hz of game time. Simplified colliders approximate the furniture, walls, swinging doors and floor. The hands and feet follow the lower limbs, and the coats follow the hips. Clothing and hat brims can occasionally clip. `src/hat.js` separates the hats from the existing skinned geometry in memory.
- `src/main.js` owns controls and menu flow. `src/assets.js`, `geometry.js`, `street.js`, `gameview.js`, `hotel.js`, `effects.js` and `casings.js` handle rendering. `src/audio.js` mixes recorded weapons, synthesized effects and music.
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

Each file in **models** is a separate glTF 2.0 binary with embedded materials. Rook, Nell and Bruno include carried props on their hand bones. Vince’s revolver and Slug’s bat are separate models attached in the game. The four loose props are also available for separate placement. The character clips are in place. Move the character root in your engine, starting around 3.7 m/s for the run. In Blender, character forward is –Y, vehicle forward is +X, and up is +Z. GLB exports use glTF's Y-up convention.

| GLB | Contents | Triangles |
| --- | --- | ---: |
| Rook | Collector in a sand trench coat and fedora, two contrasting pistols | 7,200 |
| Bruno | Boss in a pinstripe suit and bowler, drum-style prop | 8,380 |
| Nell | Driver in a scarlet coat and feathered cloche, short double-barrel prop | 8,460 |
| Vince | Revolver guard in a straw boater and blue waistcoat | 5,860 |
| Slug | Bat guard in a flat cap and crossed suspenders | 5,840 |
| Iris | Bluebird guest in a beaded fringe dress and jewelled headband | 7,224 |
| Leon | Bluebird guest in a dinner jacket and top hat | 4,672 |
| Regent | Green enclosed sedan with a trunk | 25,376 |
| Lark | Red two-seat roadster with a deck spare | 27,056 |
| Pearl, Onyx | Light and dark pistol variants | 856 each |
| Orchestra | Walnut and blue-steel drum silhouette | 2,256 |
| Duet | Gold-trimmed double-barrel silhouette | 1,012 |

Triangle counts include the carried weapons. Each character uses a 15-bone rig with blended weights at the knees and elbows. Rook and Nell have two extra bones, **Coat** and **CoatHem**. The waist stays attached to the belt while the lower panels bend. Idle and run clips use names such as **Nell_Idle** and **Nell_Run**. Each car has four separate wheels with hub-centered origins, ready for independent transforms. The cars have no driving physics. Materials use solid colors, metallic values and roughness. No texture files or add-ons are required to view the assets.

Iris and Leon dance the Charleston and swing in four-beat loops at 120 BPM. The Bluebird's eight guests start on different beats. The singer, pianist and bassist have their own performance clips. Each civilian's outfit and routine are set in `src/speakeasy.js`. The wardrobe in `src/performer.js` matches Blender material names to colors and hides optional accessories with `null`.

## Scope and checks

These are prototype assets. Extreme poses may still cause clothing or hands to intersect. The GLBs contain decorative props and locomotion clips. The game handles collision, aiming, hits and damage at runtime. All thirteen binaries were reimported into clean Blender scenes. The checks cover rig counts, animation changes, loop closure, coat clearance against the legs in every idle and run frame, and separate wheel meshes.

## Optional rebuild

The source is in **tools**. The files above are ready to use without running these commands. Run from this folder on a copy if you have made edits. The generator replaces the named Blender scene and GLBs. To rebuild the Bluebird cast, append `-- --iris-only --leon-only` to the export command. To rebuild just Vince or Slug, append `-- --vince-only` or `-- --slug-only` to the export command.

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
