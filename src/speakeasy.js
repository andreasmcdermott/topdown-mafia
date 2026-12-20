import { floorPlan, rect } from './level.js'

// All three entries have a quiet landing. The east service door is a second
// way into the still room if the player misses the bookcase or runs dry.
const entrances = { front: [24, 31.5], kitchen: [4, 18], alley: [51, 33] }

// Stay on the carpet between the two pillars, then pass under the
// entrance canopy. Separate lanes keep the crowd clear of Rook's spawn.
const exit = (lane) => [[lane, 33.1], [lane, 35.35]]

function evacuate(game, dt) {
  if (!game.panic) return
  for (const c of game.civilians) {
    if (!c.alive) continue
    c.delay -= dt
    if (c.delay > 0) continue
    // Once through the front door, keep running until the roof hides the entire rig.
    if (c.leg === c.escape.length) {
      c.y += c.speed * dt
      if (c.y >= game.map.bounds.bottom + 1) c.alive = false
      continue
    }
    const [x, y] = c.escape[c.leg]
    const distance = Math.hypot(x - c.x, y - c.y)
    c.speed = c.runSpeed
    const step = Math.min(distance, c.speed * dt)
    c.yaw = Math.atan2(y - c.y, x - c.x)
    c.x += Math.cos(c.yaw) * step
    c.y += Math.sin(c.yaw) * step
    if (step === distance) c.leg++
  }
}

const south = Math.PI / 2
const north = -south
export const speakeasy = floorPlan({
  id: 'speakeasy',
  name: 'The Speakeasy',
  entrances,
  spawn: entrances.front,
  rooms: [
    { name: 'The Bluebird', x: 13, y: 22, w: 22, h: 14 },
    { name: 'Supper Room', x: 0, y: 22, w: 13, h: 14 },
    { name: 'Kitchen', x: 0, y: 11, w: 13, h: 11 },
    { name: 'Bottle Store', x: 0, y: 0, w: 13, h: 11 },
    { name: 'Dance Floor', x: 13, y: 8, w: 22, h: 14 },
    { name: 'Upper Gallery', x: 13, y: 0, w: 22, h: 8 },
    { name: 'Distillery', x: 35, y: 0, w: 13, h: 10 },
    { name: 'High Rollers', x: 35, y: 10, w: 13, h: 12 },
    { name: 'Billiards', x: 35, y: 22, w: 13, h: 14 },
    { name: 'Service Court', x: 48, y: 0, w: 6, h: 25 },
    { name: 'Back Alley', x: 48, y: 25, w: 6, h: 11 },
  ],
  portals: [
    [13, 29.5, 'v'],
    [17.5, 22, 'h'],
    [30.5, 22, 'h'],
    [35, 29.5, 'v'],
    [6.5, 22, 'h'],
    [13, 17, 'v'],
    [4, 11, 'h'],
    [13, 4, 'v'],
    [18, 8, 'h'],
    [30, 8, 'h'],
    [35, 15.5, 'v'],
    [41.5, 10, 'h'],
    [41.5, 22, 'h'],
    [48, 29.5, 'v'],
    [51, 25, 'h'],
    [48, 18, 'v'],
    [48, 5, 'v'],
  ],
  tick: evacuate,
  civilians: [
    {
      model: 'Iris',
      routine: 'Sing',
      outfit: 'ruby',
      role: 'singer',
      x: 24,
      y: 25.8,
      yaw: south,
      escape: [[25, 27], ...exit(24.75)],
    },
    {
      model: 'Leon',
      routine: 'Piano',
      outfit: 'ivory',
      role: 'pianist',
      x: 21,
      y: 25.7,
      yaw: north,
      escape: [[21, 27], [23, 29], ...exit(23.2)],
    },
    {
      model: 'Leon',
      routine: 'Bass',
      outfit: 'indigo',
      role: 'bassist',
      x: 27.25,
      y: 25.25,
      yaw: 2,
      escape: [[28, 27.6], [26.4, 29.5], ...exit(25.75)],
    },
    {
      model: 'Leon',
      routine: 'Charleston',
      outfit: 'honey',
      role: 'guest',
      x: 20.3,
      y: 29.4,
      yaw: -0.85,
      escape: [[22, 31], ...exit(22.4)],
    },
    {
      model: 'Iris',
      routine: 'Swing',
      outfit: 'jade',
      offset: 0.5,
      role: 'guest',
      x: 27.8,
      y: 29.7,
      yaw: -2.4,
      escape: [[25.9, 32], ...exit(25.6)],
    },
    {
      model: 'Iris',
      routine: 'Charleston',
      outfit: 'orchid',
      offset: 1,
      role: 'guest',
      x: 16.6,
      y: 28.9,
      yaw: -0.35,
      escape: [[19.4, 30], ...exit(22.25)],
    },
    {
      model: 'Leon',
      routine: 'Swing',
      outfit: 'lagoon',
      role: 'guest',
      x: 31.1,
      y: 28.6,
      yaw: -2.8,
      delay: 0.42,
      escape: [[28.5, 30.6], ...exit(25.65)],
    },
    {
      model: 'Iris',
      routine: 'Swing',
      outfit: 'peach',
      offset: 1.5,
      role: 'guest',
      x: 6.8,
      y: 27,
      yaw: 2.3,
      escape: [[11.8, 26.9], [11.8, 29.5], [14.7, 29.5], [19, 30], ...exit(22.5)],
    },
    {
      model: 'Leon',
      routine: 'Charleston',
      outfit: 'claret',
      offset: 0.5,
      role: 'guest',
      x: 8.5,
      y: 30,
      yaw: 0.7,
      escape: [[8, 30.6], [11.8, 30.6], [11.8, 29.5], [14.7, 29.5], [19, 30], ...exit(23.1)],
    },
    {
      model: 'Leon',
      routine: 'Swing',
      outfit: 'silver',
      offset: 1,
      role: 'guest',
      x: 22.2,
      y: 15.8,
      yaw: 0.3,
      escape: [[18, 16], [18, 20.6], [17.5, 21], [17.5, 24.9], [15.4, 24.9], [15.35, 29.2], [20, 30], ...exit(22.45)],
    },
    {
      model: 'Iris',
      routine: 'Charleston',
      outfit: 'sapphire',
      role: 'guest',
      x: 23.5,
      y: 16.2,
      yaw: -2.9,
      escape: [[27, 16], [30.5, 17], [30.5, 23.8], [28, 24.4], [28, 28.8], ...exit(25.45)],
    },
  ],
  furniture() {
    const props = []
    const add = (kind, x, y, w, h, hp) => {
      const r = rect(x, y, w, h, kind, hp)
      props.push(r)
      return r
    }
    const pillar = (x, y) => add('column', x, y, 0.79, 0.79)
    const plant = (x, y) => add('planter', x, y, 0.78, 0.78, 1)
    const booth = (x, y, back, width = 3.6) => (add('sofa', x, y, width, 1.06).back = back)
    const rack = (x, y, w) => add('shelf', x, y, w, 0.8)
    const mirror = (x, y, vertical = false) =>
      add('mirror', x, y, vertical ? 0.16 : 2.7, vertical ? 2.7 : 0.16, 1)
    // The high crown projects about 0.6 m above its centre on the aiming
    // plane. Accept shots across the visible spokes as well as the chain.
    const lamp = (x, y) => {
      const light = add('chandelier', x, y, 1.36, 1.36, 1)
      light.target = { x, y: y - 0.42, w: light.w, h: 1.65 }
    }
    const booze = (x, y) => add('barrel', x, y, 0.94, 0.94, 1)
    const dishes = (x, y, w = 2.8) => (add('desk', x, y, w, 1.45).plates = true)
    const cards = (x, y) => (add('rugTable', x, y, 2.83, 1.93).poker = true)
    const caseOfGin = (x, y) => add('crate', x, y, 1.43, 1.43, 2)

    // The house trio, twin stairways and candlelit booths.
    add('piano', 21, 24.35, 2, 1.45)
    for (const x of [15, 33]) {
      pillar(x, 24)
      plant(x, 31.6)
      mirror(x, 35.65)
    }
    for (const x of [17.7, 30.3]) {
      booth(x, 34.9, 1, 4.2)
      dishes(x, 33.35)
      booth(x, 26, -1, 3.1)
      dishes(x, 27.5, 2.55)
    }
    for (const x of [20.8, 27.2]) pillar(x, 34.1)
    for (const x of [20, 28]) lamp(x, 31.6)

    // The legitimate restaurant and the long service counters in its kitchen.
    for (const x of [3.2, 9.8]) {
      booth(x, 23.1, -1)
      booth(x, 34.9, 1)
      for (const y of [24.75, 28.9, 33.15]) dishes(x, y)
    }
    mirror(0.33, 26.7, true)
    mirror(0.33, 31.1, true)
    lamp(6.5, 29.5)
    rack(8.9, 11.72, 6.15)
    dishes(6.45, 14.7, 7.6)
    dishes(8.45, 19, 5)
    add('desk', 2, 20.68, 2.6, 1.06)
    add('locker', 1.03, 15.37, 1.27, 4.8).range = true
    plant(12, 12.85)

    // Liquor smuggling route along the north wall.
    rack(6.5, 0.72, 11.5)
    for (const x of [1.2, 2.7, 6.6, 8.1]) caseOfGin(x, 5.3)
    for (const x of [1.25, 11.75]) caseOfGin(x, 9.68)
    booze(7, 8.8)
    booze(9.15, 8.8)
    booze(10.35, 7.05)
    rack(24, 0.72, 17.5)
    add('bar', 24, 3.65, 8.1, 1.12)
    for (const x of [14.7, 33.3]) plant(x, 1.48)
    for (const x of [15, 33]) pillar(x, 6.1)
    mirror(34.69, 3.8, true)

    // Dance floor, a pair of rails, two well-stocked open bars and the wings.
    for (const x of [15.35, 32.65]) {
      booth(x, 9.12, -1, 3.3)
      booth(x, 20.88, 1, 3.3)
      dishes(x, 10.7, 2.45)
      dishes(x, 19.26, 2.45)
    }
    for (const x of [19.8, 28.2]) {
      pillar(x, 12.5)
      pillar(x, 17.5)
      lamp(x, 15)
    }
    rack(24, 8.71, 7.53)
    add('bar', 24, 10.9, 6.67, 1.1)
    add('bar', 24, 19.55, 6.67, 1.1)
    rack(24, 21.29, 7.53)
    mirror(13.34, 13.6, true)
    mirror(34.66, 13, true)

    // The middle shelf masks a real door to the stills. Keep the side racks intact.
    for (const x of [38, 45]) rack(x, 10.72, 4.4)
    add('shelf', 41.5, 10.72, 2.96, 0.8, 1).secret = true
    for (const x of [38.2, 44.8]) {
      cards(x, 13.2)
      cards(x, 18.85)
      plant(x, 21)
      lamp(x, 16.1)
    }
    mirror(47.67, 13, true)
    for (const x of [37.2, 45.8]) {
      add('shelf', x, 0.73, 3.18, 0.8)
      caseOfGin(x, 8.6)
    }
    for (const x of [37.4, 40.85, 44.3]) add('locker', x, 4, 1.47, 1.47).still = true
    add('locker', 43.87, 9, 1.63, 1.22).safe = true
    booze(38, 6.25)
    booze(40.08, 6.25)
    booze(42.15, 6.25)
    booze(44.18, 6.25)
    rack(41.5, 0.73, 4.82)

    // Billiards and alley entrances offer a quieter approach to the tables.
    for (const x of [38.3, 44.7]) {
      add('pool', x, 26, 3.74, 1.95)
      lamp(x, 29)
    }
    add('bar', 41.5, 32.4, 7.3, 1.12)
    rack(41.5, 35.3, 10.8)
    for (const x of [36.2, 46.8]) {
      plant(x, 23.2)
      pillar(x, 31.6)
    }
    mirror(47.65, 26, true)
    for (const y of [1.25, 2.75, 11.9, 13.4, 22.9, 26.43, 33, 34.5]) caseOfGin(52.63, y)
    for (const y of [1.25, 9.5, 20.8, 34.5]) caseOfGin(49.32, y)
    booze(49.38, 13.47)
    booze(49.38, 15.46)
    return props
  },
  guards: [
    [
      'Vince',
      [
        [2.1, 26.73],
        [10.86, 26.73],
      ],
    ],
    ['Nell', [[10.92, 30.99]], 3.57],
    [
      'Slug',
      [
        [2.16, 31.12],
        [6.36, 31.12],
        [6.36, 27.31],
        [6.36, 31.12],
      ],
    ],
    ['Bruno', [[5, 2.82]], 1.68],
    [
      'Vince',
      [
        [10.85, 2.96],
        [10.85, 5.32],
        [4.68, 5.32],
        [10.85, 5.32],
      ],
    ],
    [
      'Slug',
      [
        [2, 7.36],
        [6, 7.36],
      ],
    ],
    [
      'Nell',
      [
        [15.6, 3.25],
        [18.67, 3.25],
        [18.67, 5.55],
        [18.67, 3.25],
      ],
    ],
    ['Bruno', [[24, 2.18]], south],
    [
      'Vince',
      [
        [31.75, 5.78],
        [20.8, 5.78],
      ],
    ],
    [
      'Slug',
      [
        [17.82, 11.62],
        [17.82, 19],
      ],
    ],
    ['Nell', [[24.9, 12.7]], 2.3],
    ['Bruno', [[31, 16.5]], 3.25],
    [
      'Vince',
      [
        [22.4, 17.6],
        [26, 17.6],
      ],
    ],
    [
      'Slug',
      [
        [31.44, 12.73],
        [28.85, 14.6],
        [31.55, 17],
        [28.85, 14.6],
      ],
    ],
    [
      'Vince',
      [
        [39.33, 2.44],
        [45.87, 2.44],
      ],
    ],
    ['Bruno', [[46.6, 6.35]], 3.21],
    ['Nell', [[36.2, 5.95]], 0],
    [
      'Slug',
      [
        [41.5, 8.15],
        [38.9, 8.15],
      ],
    ],
    ['Bruno', [[41.5, 14.25]], south],
    [
      'Vince',
      [
        [39, 16.1],
        [43.8, 16.1],
      ],
    ],
    ['Nell', [[46.54, 20.62]], 3.61],
    [
      'Slug',
      [
        [43, 12.28],
        [42.84, 20.44],
      ],
    ],
    [
      'Nell',
      [
        [37.1, 28.12],
        [44.78, 28.12],
      ],
    ],
    ['Vince', [[41.5, 24.19]], south],
    ['Bruno', [[45, 33.93]], -2.4],
    [
      'Slug',
      [
        [37.5, 30.8],
        [44.66, 30.8],
      ],
    ],
    [
      'Vince',
      [
        [52.58, 6.1],
        [52.58, 10.25],
      ],
    ],
    ['Bruno', [[50.66, 12.73]], south],
    [
      'Slug',
      [
        [51.66, 21.42],
        [51.66, 16.3],
      ],
    ],
  ],
})
