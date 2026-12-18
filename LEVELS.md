# After the Marlowe

The Marlowe is playable. The following levels are design proposals.

## 2 · River Run

![Staged chase concept with the Lark roadster and Regent sedan](previews/RiverRunConcept.jpg)

Rook rides shotgun in the red Lark. A green Regent pulls alongside on the bridge out of Port Mercy. Survive the crossing and get to the freight terminal. Aim and fire as in the hotel. Tap dodge to duck below the door line for a moment. You cannot fire while ducking. Use bullet time to line up a shot as the other car overtakes.

| Segment | What changes | What the player learns |
| --- | --- | --- |
| Hotel exit | A single revolver gunman leans out of the Regent. Its driver keeps pace. | Watch the warning line and duck. |
| Bridge | The sedan accelerates past the Lark. A second car approaches from behind. | Lead a moving target or duck until a better shot opens up. |
| Toll gates | The lanes split around concrete booths. Cars briefly lose sight of each other. | Use the breaks in fire to recharge bullet time before the final sprint. |

Start with 16 pistol rounds and a short crossing. A player who runs dry should still be able to survive by ducking. Keep the one-hit rule for exposed people. Let hits to the car throw sparks and break glass. Score time, accuracy and surviving gunmen separately so a clean escape can succeed without a perfect kill count.

**First playtest.** Try one car, one shooter and a straight road lasting 20 seconds. Can players see the gunman over the roof, predict a shot and dodge it at normal speed? Try both mouse and controller before adding traffic.

## 3 · Freight terminal

Return to foot combat. Give the player two routes from the car to the harbor office. The loading floor has long sight lines and low crates to vault. A parallel locker corridor has tight corners and bat patrols. Both paths meet at the dispatch window. Use this space to try a wider sawed-off shotgun once the standard Duet feels right.

## Later driving test

Put Rook behind the wheel on a second pass across the bridge. Steer with A/D or the left stick, accelerate with W or RT and brake with S or LT. Make the first objective escaping a roadblock. Test steering, visibility and collision recovery before asking the player to shoot while driving.

## Engine changes to plan

- Move the hotel’s room list, guard routes, scenery, spawn points and completion rule into a level definition. Keep a shared run summary and restart the current level on retry.
- Give the chase its own road and camera controller. Keep the Lark near the center of the screen, move traffic relative to it and maintain a stable aiming plane. A fired bullet should inherit the shooter's velocity at release.
- Load the Lark alongside the Regent for the chase. Both GLBs have separate wheels with hub pivots. Add seated poses, window positions, ducking, and separate hit shapes for the occupants and bodywork.
- Reuse the gunfire, bullet-time meter, input mappings, particle effects and results screen. Reset projectiles, effects, physics and pickup state between levels.
