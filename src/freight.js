import { floorPlan, rect } from './level.js'

// The two routes share the receiving bay and converge at the scales.
// The cross door lets a player flank the loading crew from the lockers.
export const freight = floorPlan({
  id: 'freight',
  name: 'Freight Terminal',
  spawn: [4.6, 13],
  rooms: [
    { name: 'Receiving', x: 0, y: 0, w: 9, h: 24 },
    { name: 'Loading Floor', x: 9, y: 0, w: 23, h: 15 },
    { name: 'Lockers', x: 9, y: 15, w: 12, h: 9 },
    { name: 'Time Office', x: 21, y: 15, w: 11, h: 9 },
    { name: 'The Scales', x: 32, y: 0, w: 8, h: 24 },
    { name: 'Dispatch', x: 40, y: 0, w: 10, h: 11 },
    { name: 'Bonded Stores', x: 40, y: 11, w: 10, h: 13 },
  ],
  portals: [
    [9, 7, 'v'],
    [9, 19, 'v'],
    [21, 21, 'v'],
    [26, 15, 'h'],
    [32, 7, 'v'],
    [32, 18, 'v'],
    [40, 6, 'v'],
    [40, 19, 'v'],
    [46, 11, 'h'],
  ],
  furniture() {
    const props = []
    const add = (...args) => props.push(rect(...args))
    const stack = (x, y) => add(x, y, 1.48, 1.48, 'crate', 3)
    const pallet = (x, y) => add(x, y, 2.6, 1.25, 'pallet')
    const lockers = (x, y, w) => add(x, y, w, 0.86, 'locker')
    for (const x of [1.3, 7.7]) {
      for (const y of [3, 4.52, 10, 16, 21, 22.52]) stack(x, y)
    }
    pallet(4.6, 8.5)
    pallet(4.6, 17.2)
    for (const x of [13, 20.5, 28]) {
      for (const y of [3, 12]) add(x, y, 0.79, 0.79, 'column')
      pallet(x, x === 20.5 ? 5.2 : 9.3)
      stack(x + 1.2, 1.25)
      stack(x - 1.2, 13.75)
    }
    for (const x of [16.7, 24.3]) {
      stack(x, 7)
      stack(x, 8.5)
      pallet(x, 3.2)
    }
    lockers(15, 15.75, 10)
    lockers(13.5, 18.1, 5)
    lockers(16.5, 20.8, 4.5)
    lockers(15, 23.25, 10)
    lockers(23.2, 15.75, 3)
    lockers(30, 15.75, 2.5)
    add(26.6, 19, 4.3, 1.1, 'desk')
    add(26, 23.25, 5, 0.83, 'shelf')
    for (const x of [33.4, 38.6]) {
      for (const y of [2, 9.3, 14.7, 22]) stack(x, y)
    }
    pallet(36, 12)
    add(45, 3.85, 5.5, 1.14, 'desk')
    add(45, 0.7, 7, 0.84, 'shelf')
    add(42.5, 8.9, 3.2, 1.1, 'desk')
    for (const x of [42, 48]) {
      for (const y of [12.5, 14, 21, 22.5]) stack(x, y)
    }
    pallet(44.5, 16.3)
    stack(46, 20)
    return props
  },
  guards: [
    [
      'Vince',
      [
        [12, 6],
        [15, 6],
        [15, 4.5],
        [12, 4.5],
      ],
    ],
    ['Bruno', [[21, 9]], 3.32],
    [
      'Nell',
      [
        [30, 3],
        [30, 11],
        [26, 11],
        [30, 11],
      ],
    ],
    [
      'Slug',
      [
        [18.6, 2],
        [18.6, 11],
        [22.5, 11],
        [18.6, 11],
      ],
    ],
    ['Vince', [[25.4, 13.55]], -1.9],
    [
      'Slug',
      [
        [10.5, 19.5],
        [17.5, 19.5],
        [17.5, 17],
        [17.5, 19.5],
      ],
    ],
    [
      'Slug',
      [
        [12, 22],
        [19.8, 22],
        [19.8, 17],
        [19.8, 22],
      ],
    ],
    ['Nell', [[28, 17.5]], 2.57],
    [
      'Vince',
      [
        [22.6, 21.7],
        [30, 21.7],
      ],
    ],
    [
      'Bruno',
      [
        [36, 3],
        [36, 10],
        [34.85, 10],
        [34.85, 3],
      ],
    ],
    [
      'Slug',
      [
        [36, 16],
        [36, 22],
      ],
    ],
    ['Vince', [[38.7, 16]], 2.6],
    ['Bruno', [[45, 2.25]], 2.18],
    [
      'Nell',
      [
        [42, 6.8],
        [48, 6.8],
        [48, 9],
        [48, 6.8],
      ],
    ],
    [
      'Slug',
      [
        [48.5, 16],
        [48.5, 19],
        [43, 19],
        [48.5, 19],
      ],
    ],
    ['Vince', [[43.8, 21.8]], -2.1],
    ['Bruno', [[44, 13]], 1.99],
  ],
})
