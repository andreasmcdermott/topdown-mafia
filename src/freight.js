import { floorPlan, rect } from './level.js'

// Beyond the scales, the office and warehouse routes meet twice more.
// Both the mess and the rum stacks open directly onto the timber quay.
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
    { name: 'Customs Cage', x: 50, y: 0, w: 11, h: 9 },
    { name: 'Winch House', x: 50, y: 9, w: 7, h: 15 },
    { name: 'Rum Row', x: 57, y: 9, w: 13, h: 15 },
    { name: 'Crew Mess', x: 61, y: 0, w: 9, h: 9 },
    { name: 'The Quay', x: 70, y: 0, w: 11, h: 15 },
    { name: 'Pilot House', x: 70, y: 15, w: 11, h: 9 },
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
    [50, 6, 'v'],
    [50, 18, 'v'],
    [54, 9, 'h'],
    [57, 19, 'v'],
    [61, 5, 'v'],
    [65, 9, 'h'],
    [70, 5, 'v'],
    [70, 12, 'v'],
    [70, 19, 'v'],
    [76, 15, 'h'],
  ],
  furniture() {
    const props = []
    const add = (...args) => props.push(rect(...args))
    const stack = (x, y, cargo = false) => props.push({ ...rect(x, y, 1.48, 1.48, 'crate', 3), cargo })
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

    // Samples, manifests and confiscated liquor.
    add(55.4, 0.72, 7.6, 0.89, 'shelf')
    add(54.4, 3.5, 4.6, 1.08, 'desk')
    lockers(58.6, 7.86, 3.3)
    stack(59.6, 2.05, true)
    // Machinery forms a blind corner at the top of the short southern route.
    for (const x of [51.6, 55.4]) {
      props.push({ ...rect(x, 14.35, 1.68, 1.68, 'locker'), winch: true })
      stack(x, 22.45)
    }
    stack(51.55, 10.55)
    // Crossfire between cases of rum. Two separate chains of red drums.
    const barrel = (x, y) => add(x, y, 0.94, 0.94, 'barrel', 1)
    for (const x of [59.2, 61.2, 63.2]) barrel(x, 10.98)
    for (const x of [59.25, 64.2, 67.8]) {
      stack(x, 14.1, true)
      stack(x, 15.62, true)
    }
    for (const x of [65.4, 67.4]) barrel(x, 22.65)
    add(60.6, 23.25, 5, 0.86, 'shelf')
    pallet(63.5, 18.9)
    stack(62.95, 21.1, true)
    // Off-duty longshoremen have their own pool table and bottle counter.
    add(65.5, 1.15, 6.4, 1.12, 'bar')
    add(65.45, 3.8, 3.74, 1.95, 'pool')
    // Keep the centre of the planked wharf open for the long sightline.
    for (const x of [71.45, 79.55]) {
      stack(x, 1.5)
      stack(x, 8.15, true)
      add(x, 13.48, 0.79, 0.79, 'column')
    }
    pallet(75.6, 7.5)
    stack(74, 10.35)
    add(75.8, 19.3, 4.2, 1.17, 'desk')
    add(75.5, 23.31, 6.7, 0.86, 'shelf')
    stack(79.45, 16.45)
    stack(71.55, 22.45)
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
    ['Nell', [[55.2, 2.17]], 1.94],
    [
      'Vince',
      [
        [52.2, 5.48],
        [59.25, 5.48],
      ],
    ],
    ['Bruno', [[53.55, 20.85]], -1.81],
    [
      'Slug',
      [
        [58.5, 17.4],
        [66.1, 17.4],
        [66.1, 12],
        [66.1, 17.4],
      ],
    ],
    ['Bruno', [[62.2, 12.13]], 1.87],
    [
      'Vince',
      [
        [68.38, 20.9],
        [68.38, 18.1],
        [65.95, 18.1],
        [68.38, 18.1],
      ],
    ],
    ['Nell', [[59.33, 21.5]], -0.67],
    [
      'Slug',
      [
        [63, 6.35],
        [68.15, 6.35],
        [68.15, 2.48],
        [68.15, 6.35],
      ],
    ],
    ['Bruno', [[78.1, 3.25]], 2.58],
    [
      'Vince',
      [
        [77.85, 12.6],
        [77.85, 6.1],
        [73, 6.1],
        [77.85, 6.1],
      ],
    ],
    [
      'Vince',
      [
        [73.17, 17.1],
        [77.75, 17.1],
      ],
    ],
    ['Nell', [[78.48, 21.25]], -2.52],
  ],
})
