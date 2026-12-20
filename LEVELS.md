# Port Mercy playtest

Select **Choose level** from the main menu, pause menu or defeat screen to start any chapter immediately. After a win, **Next level** starts the next chapter in order and **Replay** restarts the one you just finished. After The Getaway, you can return to the main menu or replay the drive. Returning to the title keeps the current chapter selected until the page reloads.

## City drive

Choose **City drive** on the main menu. The hotel is straight ahead. For a different start, select Freight Terminal and turn right at the first intersection. Any marked job will accept you, regardless of which one the gold arrows point to.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Accelerate | W | RT / R2 |
| Brake, then reverse | S | LT / L2 |
| Steer | A / D | Left stick |
| Handbrake | Space | A / Cross |
| Hold to pause and read the map | M | View / Share |
| Cycle destinations | Tab | RB / R1 |
| Enter or replay a job | E | X / Square |
| Recover at the last stop | Backspace | Y / Triangle |

You can drive over curbs and cut corners on the sidewalk. The red dot marks a rival patrolling the west side. Outrun the striped car, shove it into a wall, or drive straight to your next job. There is no time limit on the city streets.

Choose **Return to city** after a win, from pause or after a defeat. Your first win reveals River Run. Clearing any other job reveals The Getaway. Checkmarks show jobs already cleared. Retries are immediate, and you can keep driving after all four wins. Reloading the page resets this playtest.

## 01 · The Marlowe

[Watch the lounge doors swing open and Nell take cover during a reload](previews/Doors.mp4)

Walk into the doors or shoot them open. Shooting the wood alerts the other side. An open doorway lets nearby rooms hear gunfire, but the sound stops after one room. Guards investigate noises and search your last known position before returning to their posts. The second clip stages Nell in the lobby to show how she uses a pillar while reloading.

Clear 24 guards in 13 rooms. Start with Pearl & Onyx in the lobby. Go north to the lounge or east into the billiard hall. Try the two routes on the same difficulty to compare the pressure on ammunition and bullet time.

## 02 · River Run

![Two gunmen flank the Lark on the bridge](previews/RiverRun.jpg)

[Watch the reload and bridge crash](previews/RiverRun.mp4) · [Original staged concept](previews/RiverRunConcept.jpg)

Ride shotgun in the red Lark for a 264-metre crossing. Your driver pulls right to pass a tan sedan and later swings left to pass another. The sedans and toll booths can briefly shield you, but they also block your shots.

Six green Regents close in from either side. Vince fires a single revolver shot. Bruno fires three rounds from a Tommy gun, marked by three gold ticks above the aiming ring. Duck as the ring turns red to avoid the entire burst, or shoot him first. Both gunmen take 0.85 s to aim on Easy, 0.60 s on Medium and 0.35 s on Hard.

- Aim with the mouse or right stick. Fire with left click or RT / R2.
- Right-click or tap RB / R1 to reload both pistols early. They reload automatically when empty. You have unlimited spare magazines and can duck during the 1.25-second reload.
- Tap Space or A / Cross to duck for half a second. The double chevron shows recovery. You cannot fire until you come back up.
- Hold Shift or LT / L2 for bullet time. The crossing lasts 24 seconds at normal speed.
- Survive to win. The results count gunmen down, elapsed time and accuracy. Shooting the gunman sends his sedan through the railing. Hitting the car alone damages its panels, glass and lights.

## 03 · Freight Terminal

![A firefight on the loading floor](previews/FreightTerminal.jpg)

Clear 17 guards across seven rooms at Pier 7. From Receiving, head northeast onto the loading floor for long sight lines, or southeast through the lockers for close quarters. The door from the time office to the loading floor lets you flank the crew. Both routes reach the scales, with exits to dispatch and the bonded stores.

The strapped parcels are low enough to shoot and vault over. Tall wooden crates break under fire. Metal lockers block shots. The hotel controls, weapon drops, visibility and door and hearing rules apply here.

## 04 · The Getaway

![A gold-striped pursuer alongside the Lark on the bridge](previews/Getaway.jpg)

[Watch a sideswipe and a traffic collision](previews/Getaway.mp4)

Race the Lark around the bends of the 540-metre bridge. The clock starts when you accelerate. Dodge eight roadblocks and five green civilian cars. Crashes cost speed.

Four gold-striped cars will come up from behind. Listen for the horn. When **RAM** appears, keep your speed up and steer hard into the car’s side. A red bar fills under the warning before the gunner opens fire. You have 1.25 s on Easy, 1 s on Medium and 0.80 s on Hard. Ram early to cut off the Tommy gun before the driver tries to shove you into the railing. Only rivals knocked through the rail count toward your goal.

Watch the car meter below the timer. The twentieth bullet hit wrecks the Lark. Damage carries between encounters and resets on retry.

| Action | Keyboard | Standard controller |
| --- | --- | --- |
| Accelerate | W | RT / R2 |
| Steer | A / D | Left stick |
| Brake | S | LT / L2 |

Cross the finish line before time runs out and meet the takedown goal for your difficulty.

| Difficulty | Time | Rivals to knock off the bridge |
| --- | --- | --- |
| Easy | 35 s | 1 of 4 |
| Medium | 33 s | 2 of 4 |
| Hard | 31 s | 3 of 4 |

## Layout and encounter data

- `src/level.js` contains The Marlowe and the shared floor plan helpers. `src/freight.js` defines the terminal rooms, portals, furniture, spawn and patrols. Each run gets fresh breakable objects.
- `src/road.js` defines the bridge lengths, gunmen, booths, bends, traffic, rival approaches and roadblock positions. The bridge scrolls past the Lark. Forward travel is along X and lateral motion is along Y. The two modes use different cameras and share the vehicle and bridge meshes in `src/bridge.js`.
- `tests/levels.test.js` plays all three new encounters to completion with simulated controls. `tests/levels.spec.js` covers the selector, input, help, retries and switching between modes in Chrome.
