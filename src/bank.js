import { floorPlan, rect } from './level.js'

// The public doors lead straight into crossfire. Either staff wing loops
// back into the hall on the other side of the teller screens.
export const bank = floorPlan({
  id: 'bank',
  name: 'Mercy Bank',
  spawn: [23, 33.5],
  rooms: [
    { name: 'Vestibule', x: 13, y: 26, w: 20, h: 10 },
    { name: 'Banking Hall', x: 13, y: 10, w: 20, h: 16 },
    { name: 'Gold Reserve', x: 13, y: 0, w: 20, h: 10 },
    { name: 'Mail Room', x: 0, y: 25, w: 13, h: 11 },
    { name: 'Records', x: 0, y: 15, w: 13, h: 10 },
    { name: 'Counting Room', x: 0, y: 0, w: 13, h: 15 },
    { name: 'Private Clients', x: 33, y: 25, w: 13, h: 11 },
    { name: 'Directors’ Room', x: 33, y: 15, w: 13, h: 10 },
    { name: 'Safe Deposit', x: 33, y: 0, w: 13, h: 15 },
  ],
  portals: [
    [23, 26, 'h'], [23, 10, 'h', 'vault'],
    [13, 31, 'v'], [4, 25, 'h'], [9, 15, 'h'], [13, 12.7, 'v'], [13, 20, 'v'],
    [33, 31, 'v'], [42, 25, 'h'], [37, 15, 'h'], [33, 12.7, 'v'], [33, 20, 'v'],
  ],
  furniture() {
    const props = []
    const add = (kind, x, y, w, h, hp, extra) => props.push({ ...rect(x, y, w, h, kind, hp), ...extra })
    const plant = (x, y) => add('planter', x, y, 0.8, 0.8, 1)
    const seat = (x, y, back) => add('sofa', x, y, 3.8, 1.1, undefined, { back })
    const cases = (x, y, w) => add('locker', x, y, w, 0.96)
    const cart = (x, y, gold = false) => add('bar', x, y, 2.5, 1.12, undefined, { cart: true, gold })
    const crate = (x, y) => add('crate', x, y, 1.4, 1.4, 2)
    for (const x of [17, 29]) {
      seat(x, 35, 1)
      plant(x, 27.15)
      add('column', x, 29.2, 0.8, 0.8)
      add('column', x, 22.5, 0.8, 0.8)
      add('column', x, 14.4, 0.8, 0.8)
      add('chandelier', x, 20, 1.24, 1.24, 1, { target: { x, y: 19.58, w: 1.24, h: 1.65 } })
      cases(x, 0.82, 6.5)
      cart(x, 6, true)
    }
    for (const x of [14.2, 31.8]) plant(x, 34.7)
    for (const x of [18.5, 27.5]) {
      // Each pane breaks independently. The counter remains low cover.
      add('bar', x, 17, 5.4, 1.18, undefined, { teller: true })
      for (const dx of [-1.8, 0, 1.8])
        add('mirror', x + dx, 17.34, 1.8, 0.13, 1, { pane: true })
      cart(x, 24)
    }
    for (const x of [20.4, 25.6]) {
      add('column', x, 12.7, 0.8, 0.8)
      cases(x, 6, 1.55)
    }
    cart(23, 3.3, true)

    // West wing. Fuel for the mail vans, narrow filing aisles and the payroll.
    for (const x of [1.35, 2.82, 10, 11.47]) crate(x, 34.5)
    for (const x of [7.7, 9.8]) add('barrel', x, 26.3, 0.94, 0.94, 1)
    crate(6.6, 30)
    crate(6.6, 31.45)
    add('desk', 2.8, 28.7, 3.5, 1.15)
    cases(4.1, 15.9, 6)
    cases(4.6, 18.5, 6.3)
    cases(8.4, 21.5, 6.3)
    cases(9, 24.1, 5.6)
    cases(6.5, 0.86, 10.8)
    for (const y of [4.2, 9.1]) {
      add('desk', 4.45, y, 4.9, 1.15)
      cart(9.45, y)
    }
    plant(1.2, 13.8)
    // East wing. Short-range fights give way to parallel lines of strongboxes.
    seat(37, 34.95, 1)
    seat(37, 26.05, -1)
    add('desk', 41, 30.65, 4.8, 1.22)
    plant(44.8, 26.25)
    plant(34.2, 34.75)
    add('desk', 39.5, 20, 6.25, 1.4)
    add('shelf', 42.2, 15.74, 5.1, 0.85)
    seat(36.7, 24, 1)
    for (const x of [35, 44]) {
      plant(x, 17.15)
      plant(x, 22.8)
    }
    cases(39.5, 0.87, 11)
    for (const y of [4, 8.2]) {
      cases(36.25, y, 3.6)
      cases(42.75, y, 3.6)
    }
    cart(41.9, 12.2)
    return props
  },
  guards: [
    // Teller hall and the reserve.
    ['Slug', [[15, 20], [21, 20]]],
    ['Vince', [[31, 20], [25, 20]]],
    ['Nell', [[18.8, 15.25]], 1.35],
    ['Bruno', [[27.5, 15.18]], 1.89],
    ['Vince', [[21.9, 11.5], [24.1, 11.5]]],
    ['Nell', [[15, 3], [18.7, 3], [18.7, 8.2], [18.7, 3]]],
    ['Bruno', [[23, 1.6]], Math.PI / 2],
    ['Slug', [[26, 4.4], [30, 4.4]]],
    ['Vince', [[27.5, 8.2]], 2.85],
    // West wing.
    ['Slug', [[8.8, 32.7], [8.8, 28.5]]],
    ['Vince', [[3, 32.4]], -0.22],
    ['Nell', [[11.35, 27.9]], 2.63],
    ['Slug', [[2, 23.2], [2, 20], [9, 20], [2, 20]]],
    ['Nell', [[10.8, 16.7], [10.8, 19.4]]],
    ['Vince', [[2.1, 11.5], [9, 11.5]]],
    ['Bruno', [[3.7, 7.55]], 1.04],
    ['Vince', [[11.6, 2.5], [11.6, 8.6]]],
    // East wing.
    ['Vince', [[39.4, 28.2], [43.4, 28.2]]],
    ['Slug', [[37.6, 32.8], [44, 32.8]]],
    ['Bruno', [[39.8, 17.5]], Math.PI / 2],
    ['Vince', [[36.5, 22], [43.3, 22], [43.3, 18.1], [43.3, 22]]],
    ['Nell', [[35.2, 19.1]], 0.36],
    ['Nell', [[39.45, 2.5], [39.45, 11.1]]],
    ['Slug', [[34.4, 6.2], [38, 6.2]]],
    ['Bruno', [[43.9, 10.4]], 2.65],
    ['Vince', [[43.2, 6.2]], 2.84],
  ],
})
