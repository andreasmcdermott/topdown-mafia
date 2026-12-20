// One unit = one metre. Screen down maps to world +Z.
// Room bounds drive collisions, hearing, flooring, navigation and the minimap.
export const rooms = [
  { name: 'The Lounge', x: 0, y: -3, w: 12, h: 13 },
  { name: 'Long Bar', x: 12, y: 0, w: 12, h: 10 },
  { name: 'Counting Room', x: 24, y: 0, w: 12, h: 10 },
  { name: 'Lobby', x: 0, y: 10, w: 12, h: 10 },
  { name: 'Billiard Hall', x: 12, y: 10, w: 12, h: 10 },
  { name: 'Wine Cellar', x: 24, y: 10, w: 12, h: 10 },
  { name: 'Cloakroom', x: 0, y: -10, w: 12, h: 7 },
  { name: 'Grand Ballroom', x: 12, y: -10, w: 16, h: 10 },
  { name: 'Private Office', x: 28, y: -10, w: 8, h: 10 },
  { name: 'Supper Club', x: 36, y: -10, w: 18, h: 13 },
  { name: 'East Gallery', x: 36, y: 3, w: 8, h: 17 },
  { name: 'Card Room', x: 44, y: 3, w: 10, h: 9 },
  { name: 'The Vault', x: 44, y: 12, w: 10, h: 8 },
]
const mapBounds = (rooms) => ({
  left: Math.min(...rooms.map((r) => r.x)),
  top: Math.min(...rooms.map((r) => r.y)),
  right: Math.max(...rooms.map((r) => r.x + r.w)),
  bottom: Math.max(...rooms.map((r) => r.y + r.h)),
})
export const bounds = mapBounds(rooms)
const locator =
  (rooms) =>
  ({ x, y }) =>
    rooms.findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)
export const roomAt = locator(rooms)
export const portals = [
  [12, 5, 'v'],
  [24, 4, 'v'],
  [12, 15, 'v'],
  [24, 16, 'v'],
  [6, 10, 'h'],
  [18, 10, 'h'],
  [30, 10, 'h'],
  [6, -3, 'h'],
  [12, -6.5, 'v'],
  [22, 0, 'h'],
  [28, -5, 'v'],
  [36, -5, 'v'],
  [36, 6, 'v'],
  [36, 16, 'v'],
  [40, 3, 'h'],
  [49, 3, 'h'],
  [44, 7, 'v'],
  [44, 16, 'v'],
  [49, 12, 'h'],
]
// All footprints block walking. Only cover reaching the combat plane stops a ray.
export const lowFurniture = { pallet: 0.86, desk: 1.18, bar: 1.18, sofa: 0.61, rugTable: 0.99, pool: 0.99 }
export const sceneryHeights = {
  wall: 3.2,
  door: 3.2,
  column: 1.94,
  shelf: 1.63,
  ...lowFurniture,
  locker: 1.76,
  barrel: 1.38,
  mirror: 1.69,
  crate: 1.58,
  planter: 0.76,
  piano: 1.44,
}

export const combatHeight = 1.27
export const rect = (x, y, w, h, kind = 'wall', hp = Infinity) => ({
  x,
  y,
  w,
  h,
  kind,
  hp,
  tall: !Object.hasOwn(lowFurniture, kind),
})
export const gap = 2.4
export function walls() {
  return partitions(rooms, portals, bounds)
}
function partitions(rooms, portals, bounds) {
  const all = []
  // Each room owns its north and west walls. Cut every opening along the span.
  function span(axis, fixed, start, end) {
    const v = axis === 'v'
    const cuts = portals
      .filter(([x, y, a]) => a === axis && (v ? x : y) === fixed)
      .map(([x, y]) => (v ? y : x))
      .filter((t) => t > start && t < end)
      .sort((a, b) => a - b)
    function segment(a, b) {
      const mid = (a + b) / 2
      all.push(v ? rect(fixed, mid, 0.32, b - a) : rect(mid, fixed, b - a, 0.32))
    }
    for (const t of cuts) {
      segment(start, t - gap / 2)
      start = t + gap / 2
    }
    segment(start, end)
  }
  for (const { x, y, w, h } of rooms) {
    span('h', y, x, x + w)
    span('v', x, y, y + h)
  }
  span('h', bounds.bottom, bounds.left, bounds.right)
  span('v', bounds.right, bounds.top, bounds.bottom)
  return all
}
export function furniture() {
  const all = []
  const add = (kind, x, y, w, h, hp) => {
    const prop = rect(x, y, w, h, kind, hp)
    if (kind === 'sofa') {
      const room = rooms[roomAt(prop)]
      prop.back = y < room.y + room.h / 2 ? -1 : 1
    }
    all.push(prop)
  }
  for (const x of [2.3, 9.7]) {
    add('sofa', x, 18.9, 3.3, 1.1)
    add('column', x, 13.8, 0.79, 0.79)
    add('planter', x, 11.25, 0.78, 0.78, 1)
  }
  add('desk', 4.1, 14.35, 2.6, 1.12)
  add('rugTable', 3.32, 4.3, 2.28, 1.8)
  add('rugTable', 8.26, 6.43, 2.28, 1.8)
  add('sofa', 2.55, -2, 3.7, 1.15)
  add('planter', 1, 8.9, 0.8, 0.8, 1)
  add('piano', 10.35, 1.5, 2, 1.55)
  add('bar', 17.5, 3.1, 6.6, 1.12)
  add('shelf', 17, 0.65, 6.4, 0.88)
  add('sofa', 14.1, 8.97, 2.96, 1.1)
  add('sofa', 21.97, 8.97, 2.87, 1.1)
  add('planter', 13, 1.25, 0.78, 0.78, 1)
  add('pool', 15.63, 13.36, 3.74, 1.95)
  add('pool', 19.67, 16.98, 3.74, 1.95)
  add('shelf', 15.19, 19.45, 4.35, 0.74)
  add('planter', 22.56, 11.3, 0.83, 0.83, 1)
  add('desk', 30.36, 3.82, 4, 1.43)
  add('shelf', 30.5, 0.63, 6.98, 0.9)
  add('sofa', 33.57, 8.9, 3.38, 1.11)
  add('crate', 25.35, 8.65, 1.37, 1.37, 3)
  add('planter', 35, 1.16, 0.78, 0.78, 1)
  for (const x of [26.25, 32.88])
    for (const y of [12.18, 13.47]) for (const off of [0, 1.29]) add('crate', x + off, y, 1.25, 1.25, 3)
  add('shelf', 31.5, 19.4, 6.3, 0.82)
  add('crate', 28, 17, 1.52, 1.52, 3)
  // Cloakroom, then the ballroom's central dance floor and piano.
  add('shelf', 4.2, -9.32, 6.4, 0.88)
  add('desk', 3.8, -6.35, 4.4, 1)
  add('sofa', 9.5, -4, 3, 1)
  add('planter', 10.8, -8.75, 0.8, 0.8, 1)
  for (const x of [15.6, 24.4]) {
    for (const y of [-7.45, -2.55]) add('column', x, y, 0.8, 0.8)
    add('sofa', x, -9.13, 3.5, 1)
  }
  add('piano', 20, -8.55, 2.4, 1.65)
  add('rugTable', 14.5, -4.65, 2, 1.45)
  add('rugTable', 24.5, -5, 2, 1.45)
  add('shelf', 32, -9.3, 6, 0.9)
  add('desk', 32, -6.75, 3.85, 1.2)
  add('sofa', 32, -1, 4, 1.12)
  add('planter', 35.42, -9.15, 0.8, 0.8, 1)
  // Supper club booths and a long island bar.
  add('bar', 45, -6.75, 7, 1.18)
  add('shelf', 45, -9.35, 9, 0.8)
  for (const x of [38.5, 51.5]) {
    add('sofa', x, -9, 3.6, 1.05)
    add('rugTable', x, -7.25, 2.35, 1.5)
    add('rugTable', x, -1.75, 2.35, 1.5)
    add('sofa', x, 0.1, 3.6, 1.05)
  }
  for (const x of [42, 48]) add('column', x, -3.1, 0.8, 0.8)
  add('piano', 45, 1.6, 2.4, 1.55)
  // The gallery links both ends of the east wing.
  for (const x of [38, 42]) {
    add('column', x, 10, 0.8, 0.8)
    add('column', x, 13, 0.8, 0.8)
  }
  add('sofa', 40, 19, 4.4, 1.1)
  add('planter', 37, 4, 0.8, 0.8, 1)
  add('planter', 43, 18.9, 0.8, 0.8, 1)
  for (const x of [46.3, 51.7]) {
    add('rugTable', x, 8.97, 2.16, 1.64)
    add('sofa', x, 11.18, 2.98, 0.95)
  }
  add('planter', 53, 4.2, 0.8, 0.8, 1)
  add('shelf', 49, 19.36, 8, 0.8)
  for (const x of [46.4, 51.6]) {
    add('crate', x, 14, 1.38, 1.38, 3)
    add('crate', x, 17.75, 1.38, 1.38, 3)
  }
  return all
}
// Patrols start at the first waypoint. A single point and facing angle define a fixed post.
export const guards = [
  [
    'Nell',
    [
      [3, 7.83],
      [6.11, 7.84],
      [6, 2.63],
      [1.17, 2.61],
      [1.17, 7.63],
    ],
  ],
  [
    'Bruno',
    [
      [20.1, 13.34],
      [22.49, 13.35],
      [22.93, 18.56],
      [17.86, 18.56],
      [17.27, 15.36],
      [20, 15.36],
    ],
  ],
  [
    'Slug',
    [
      [13.52, 6.79],
      [21.89, 6.79],
      [22.36, 4.66],
      [13.53, 4.7],
    ],
  ],
  ['Nell', [[19.86, 1.92]], Math.PI * 0.68],
  [
    'Bruno',
    [
      [30, 16.1],
      [34.73, 16.13],
      [34.72, 17.98],
      [29.78, 17.99],
      [29.79, 11.4],
    ],
  ],
  [
    'Vince',
    [
      [26.7, 5.8],
      [33.66, 5.81],
      [33.64, 2.18],
      [26.7, 2.19],
    ],
  ],
  ['Bruno', [[30.36, 2.15]], Math.PI * 0.66],

  // Lounge and cloakroom.
  ['Vince', [[9.25, -1.35]], Math.PI * 0.7],
  [
    'Bruno',
    [
      [2, -7.9],
      [8.9, -7.9],
      [8.9, -5.6],
      [7.1, -5.6],
      [7.1, -7.9],
    ],
  ],
  // Ballroom: two short beats and two sentries on opposite sides.
  [
    'Slug',
    [
      [17.1, -7.9],
      [17.1, -1.6],
      [19, -1.6],
      [19, -6.65],
    ],
  ],
  [
    'Bruno',
    [
      [23, -1.6],
      [23, -7.9],
      [21.85, -7.9],
      [21.85, -1.6],
    ],
  ],
  ['Nell', [[13.45, -2.5]], -0.48],
  ['Vince', [[26.55, -7.5]], 2.47],
  ['Nell', [[32, -8.18]], Math.PI / 2],
  // Supper club.
  ['Bruno', [[44, -8.15]], Math.PI / 2],
  [
    'Nell',
    [
      [52.6, -4.6],
      [49.2, -4.6],
      [49.2, 0.95],
      [49.2, -4.6],
    ],
  ],
  [
    'Slug',
    [
      [40.5, -5.2],
      [40.5, 1.1],
      [42.9, 1.1],
      [40.5, 1.1],
    ],
  ],
  ['Bruno', [[45, -0.93]], -Math.PI / 2],
  // Gallery, card room and vault.
  [
    'Nell',
    [
      [39.35, 5],
      [39.35, 17.4],
      [40.65, 17.4],
      [40.65, 5],
    ],
  ],
  ['Vince', [[42.7, 8.15]], 2.48],
  [
    'Slug',
    [
      [46.2, 4.9],
      [51.35, 4.9],
      [51.35, 6.1],
      [46.2, 6.1],
    ],
  ],
  ['Nell', [[46.4, 10.16]], -1.1],
  ['Vince', [[51.6, 10.16]], -2.1],
  [
    'Bruno',
    [
      [52.75, 15.45],
      [48.1, 15.45],
      [48.1, 17.9],
      [50.25, 17.9],
      [50.25, 15.45],
    ],
  ],
]

export const marlowe = {
  id: 'marlowe',
  name: 'The Marlowe',
  spawn: [6.55, 17.26],
  rooms,
  bounds,
  roomAt,
  walls,
  portals,
  furniture,
  guards,
}

export function floorPlan(plan) {
  const { rooms, portals } = plan
  const bounds = mapBounds(rooms)
  return { ...plan, bounds, roomAt: locator(rooms), walls: () => partitions(rooms, portals, bounds) }
}
