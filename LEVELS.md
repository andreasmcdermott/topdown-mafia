# Port Mercy playtest

Select **Choose level** on the title, pause or results screen. Selecting a chapter starts it immediately. Retry resets the current chapter. Returning to the title keeps it selected until the page reloads. The four encounters are independent.

## 01 · The Marlowe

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

The strapped parcels are low enough to shoot and vault over. Tall wooden crates break under fire. Metal lockers block shots. The hotel controls, weapon drops, visibility and room-local hearing rules apply here.

## 04 · The Getaway

![The first roadblock ahead of the Lark](previews/Getaway.jpg)

Drive the Lark back across the bridge and cover 540 metres before time runs out. The clock starts on acceleration. There are 11 roadblocks and five moving cars. Cars merge ahead of each barricade. A collision cuts speed and briefly interrupts acceleration. Check time and crashes at the end of the run.

| Action | Keyboard | Standard controller |
| --- | --- | --- |
| Accelerate | W | RT / R2 |
| Steer | A / D | Left stick |
| Brake | S | LT / L2 |

Easy gives you 35 seconds, Medium 33 and Hard 31. Try to clear the bridge without a crash.

## Layout and encounter data

- `src/level.js` contains The Marlowe and the shared floor plan helpers. `src/freight.js` defines the terminal rooms, portals, furniture, spawn and patrols. Each run gets fresh breakable objects.
- `src/road.js` defines the bridge lengths, gunmen, booths, traffic and roadblock positions. The bridge scrolls past the Lark. Forward travel is along X and lateral motion is along Y. The two modes use different cameras and share the vehicle and bridge meshes in `src/bridge.js`.
- `tests/levels.test.js` plays all three new encounters to completion with simulated controls. `tests/levels.spec.js` covers the selector, input, help, retries and switching between modes in Chrome.
