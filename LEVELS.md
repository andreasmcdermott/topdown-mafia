# Port Mercy playtest

Select **Choose level** on the title, pause or results screen. Selecting a chapter starts it immediately. Retry resets the current chapter. Returning to the title keeps it selected until the page reloads. The four encounters are independent.

## 01 · The Marlowe

[Watch the lounge doors swing open and Nell take cover during a reload](previews/Doors.mp4)

Walk into the doors or shoot them open. Shooting the wood alerts the other side. An open doorway lets nearby rooms hear gunfire, but the sound stops after one room. Guards investigate noises and search your last known position before returning to their posts. The second clip stages Nell in the lobby to show how she uses a pillar while reloading.

Clear 24 guards in 13 rooms. Start with Pearl & Onyx in the lobby. Go north to the lounge or east into the billiard hall. Try the two routes on the same difficulty to compare the pressure on ammunition and bullet time.

## 02 · River Run

![Two gunmen flank the Lark on the bridge](previews/RiverRun.jpg)

[Watch the reload and bridge crash](previews/RiverRun.mp4) · [Original staged concept](previews/RiverRunConcept.jpg)

Ride shotgun in the red Lark for a 264-metre crossing. The driver keeps pace. Six green Regents close in from either side. The ring around the gunman fills as he aims. Duck as it turns red, or shoot him first. The concrete booths at the toll plaza block shots from both sides.

- Aim with the mouse or right stick. Fire with left click or RT / R2. The pistols reload automatically after 16 shots. You have unlimited spare magazines. Duck during the 1.25-second reload.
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

Four gold-striped cars will come up from behind. Listen for the horn. When **RAM** appears, keep your speed up and steer hard into the car’s side. If you wait, the driver will try to shove you into the railing. Only rivals knocked through the rail count toward your goal.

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
