import { floorPlan, rect } from './level.js'
import { usable } from './sim.js'

export const breadth = 7.4
export const aisle = breadth / 2
export const coaches = [
  'Baggage Car',
  'Sleeper',
  'Dining Car',
  'Railway Post',
  'Club Car',
  'Private Car',
].map((name, i) => ({ name, x: i * 17, end: i * 17 + 14, color: [0x25535a, 0x793843, 0x176057][i % 3] }))
export const windows = coaches.flatMap(({ x }) =>
  [0, breadth].flatMap((y) => Array.from({ length: 7 }, (_, i) => ({ x: x + 1 + 2 * i, y }))),
)

function furniture() {
  const props = []
  const add = (kind, x, y, w, h, hp, extra) => props.push({ ...rect(x, y, w, h, kind, hp), ...extra })
  const luggage = (x, y) => add('crate', x, y, 1.25, 1, 2, { luggage: true })
  const sofa = (x, y, w = 2.58, berth = false) =>
    add('sofa', x, y, w, 1.08, undefined, { back: y < aisle ? -1 : 1, berth })
  const plant = (x, y) => add('planter', x, y, 0.74, 0.74, 1)
  // Steamer trunks. Tall stacks screen the two loading lanes.
  for (const x of [1.4, 2.76, 6.66, 8.02, 11.81, 13.17]) for (const y of [0.93, 6.47]) luggage(x, y)
  luggage(9.76, 3.88)
  add('desk', 2.68, 5.32, 2.74, 1.08)
  // Three sleeping compartments looking onto a narrow side corridor.
  for (const x of [19.53, 24, 28.47]) {
    sofa(x, 0.85, 3.38, true)
    sofa(x, 6.54)
  }
  for (const x of [21.76, 26.24]) add('wall', x, 1.58, 0.22, 3.16)
  luggage(24, 3.04)
  // The dining booths are low enough to dive across.
  for (const x of [36.65, 41, 45.35]) {
    const y = x === 41 ? 6.55 : 0.85
    sofa(x, y, 3.09)
    add('desk', x, y + (y < aisle ? 1.31 : -1.31), 2.83, 1.16, undefined, { plates: true })
  }
  add('shelf', 41, 0.67, 4.45, 0.82)
  for (const x of [35, 47]) plant(x, 6.49)
  // A smuggled consignment of spirits among the mailbags.
  add('desk', 54.7, 1.4, 4.15, 1.24)
  add('desk', 60.65, 6.15, 4.22, 1.23)
  for (const [x, y] of [
    [53.33, 5.56],
    [56.56, 3.48],
    [58, 3.48],
    [61.24, 1.07],
    [63.35, 6.15],
  ])
    luggage(x, y)
  for (const x of [59.37, 61.47]) add('barrel', x, 2.28, 0.94, 0.94, 1)
  // Card parlour with breakable bottles and playable piano.
  add('bar', 72.48, 1.25, 6.03, 1.15)
  add('piano', 79.24, 1.37, 2, 1.55)
  for (const x of [71.24, 78.68]) {
    sofa(x, 6.55, 3.2)
    add('rugTable', x, 5, 2.44, 1.34, undefined, { poker: true })
  }
  plant(74.85, 5.94)
  // The Don's saloon.
  for (const y of [1, 6.4]) {
    sofa(88.4, y, 3.46)
    plant(97.95, y)
  }
  luggage(93.68, 1)
  luggage(88.68, 3.98)
  add('shelf', 95.99, 0.68, 2.58, 0.8)
  add('desk', 95.67, 3.7, 2.98, 1.23)
  return props
}

function hit(game, shot, target) {
  if (target.kind !== 'wall' || (target.y !== 0 && target.y !== breadth)) return
  const index = windows.findIndex((p) => p.y === target.y && Math.abs(p.x - shot.x) < 0.77)
  if (index < 0 || game.brokenWindows?.has(index)) return
  game.brokenWindows ??= new Set()
  game.brokenWindows.add(index)
  game.emit(
    'shatter',
    { x: shot.x, y: target.y === 0 ? 0.32 : breadth - 0.32 },
    {
      pane: true,
      height: 1.3,
      dir: shot.dir + Math.PI,
    },
  )
}

function tick(game) {
  const p = game.player
  if (!p.alive || !p.gun || !usable(p) || p.vault || game.throws.length) return
  // Don't strand a guard behind a cut or sever their route back to their post.
  for (let i = coaches.length - 1; i > 0; i--) {
    const x = coaches[i].x - 1.5
    if (x <= (game.trainCut || 0)) return
    if (p.x < x + 1.85 || game.enemies.some((e) => e.alive && (e.x < x + 0.7 || e.path[0].x < x))) continue
    game.trainCut = x
    game.uncoupledAt = game.time
    game.drops = game.drops.filter((d) => d.x > x)
    game.solid.push(rect(x, aisle, 0.18, 3.2))
    game.dirtyGraph = true
    game.emit('uncouple', { x, y: aisle })
    return
  }
}

const plan = floorPlan({
  id: 'express',
  name: 'The Night Express',
  spawn: [2.6, aisle],
  rooms: [
    { name: 'Brake Van', x: 0, y: 0, w: 5.2, h: breadth },
    ...coaches.map(({ name, x }, i) => ({
      name,
      x: i ? x : 5.2,
      y: 0,
      w: i === 0 ? 11.8 : i === coaches.length - 1 ? 6.75 : 17,
      h: breadth,
    })),
    { name: 'The Don’s Office', x: 91.75, y: 0, w: 7.25, h: breadth },
  ],
  // An offset door shields the Don from a burst through the previous car.
  portals: [...[5.2, ...coaches.slice(1).map((c) => c.x)].map((x) => [x, aisle, 'v']), [91.75, 5.45, 'v']],
  furniture,
  guards: [
    [
      'Slug',
      [
        [7.48, 2.2],
        [7.48, 5.2],
      ],
    ],
    ['Vince', [[12.27, 2.57]], 2.94],
    ['Vince', [[20.5, 2.2]], 2.7],
    [
      'Slug',
      [
        [23.5, 5.24],
        [28.68, 5.24],
      ],
    ],
    ['Nell', [[28.28, 2.42]], 2.88],
    [
      'Slug',
      [
        [36.35, 5.29],
        [39.05, 5.29],
        [39.05, 3.43],
        [39.05, 5.29],
      ],
    ],
    ['Bruno', [[41.62, 2.4]], 3.05],
    [
      'Vince',
      [
        [44.96, 4.78],
        [46.61, 4.78],
      ],
    ],
    ['Nell', [[46.07, 6.19]], 3.43],
    ['Nell', [[54.65, 4.9]], 3.36],
    [
      'Slug',
      [
        [57.2, 5.32],
        [55.12, 5.32],
      ],
    ],
    ['Bruno', [[62.88, 2.84]], 3.04],
    ['Vince', [[70.7, 2.63]], 2.72],
    [
      'Nell',
      [
        [74.2, 4.83],
        [76.7, 4.83],
      ],
    ],
    [
      'Slug',
      [
        [77.24, 1.07],
        [77.24, 3.42],
      ],
    ],
    ['Bruno', [[80.76, 4.63]], 3.27],
    ['Nell', [[90.85, 2.02]], 2.71],
    [
      'Vince',
      [
        [90.55, 5.37],
        [87.59, 5.37],
      ],
    ],
    ['Bruno', [[97.89, 3.7]], Math.PI],
  ],
  hit,
  tick,
})

// Cut away the sides over each coupling, leaving a narrow open-air gangway.
export const express = {
  ...plan,
  walls() {
    const walls = plan.walls().filter((w) => w.w < w.h)
    const frame = (...args) => walls.push({ ...rect(...args), frame: true })
    for (const c of coaches)
      for (const side of [-1, 1]) {
        frame(c.x + 7, side === -1 ? 0 : breadth, 14, 0.32)
        if (c !== coaches.at(-1)) {
          frame(c.end, aisle + side * 2.57, 0.26, 2.26)
          frame(c.end + 1.5, aisle + side * 1.53, 3, 0.15)
        }
      }
    return walls
  },
}
