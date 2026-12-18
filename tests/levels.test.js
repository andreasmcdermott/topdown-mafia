import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, STEP, dist, difficulties } from '../src/sim.js'
import { freight } from '../src/freight.js'
import { Crossing, Escape, river, getaway, reloadSeconds } from '../src/road.js'

test('terminal patrols and the two routes into dispatch are navigable', () => {
  const g = new Game(1929, 'Hard', freight)
  const visits = g.enemies.map(() => new Set())
  for (const e of g.enemies) {
    for (const p of e.path) assert.ok(g.clear(p, p, true), 'blocked waypoint for guard ' + e.id)
    let from = g.player
    for (const to of g.route(from, e)) {
      assert.ok(g.clear(from, to, true), 'unreachable guard ' + e.id)
      from = to
    }
  }
  for (let i = 0; i < 36 / STEP; i++) {
    g.tick({})
    g.enemies.forEach((e, j) => {
      assert.equal(freight.roomAt(e), freight.roomAt(e.path[0]))
      visits[j].add(e.leg)
    })
  }
  g.enemies.forEach((e, j) => assert.equal(visits[j].size, e.path.length))
  const scales = { x: 36, y: 6 }
  assert.ok(g.route(scales, { x: 36, y: 20 }).every((p) => freight.roomAt(p) === freight.roomAt(scales)))
})

test('Freight Terminal can be cleared via the loading floor, dispatch, stores and lockers', () => {
  const f = new Game(1929, 'Medium', freight)
  const p = f.player
  const goals = [
    [7, 7],
    [11, 7],
    [13, 5.4],
    [18.4, 5.7],
    [21, 8.5],
    [24, 10],
    [26, 10],
    [29, 6],
    [33, 7],
    [36, 6],
    [41, 6],
    [46, 6],
    [46, 13],
    [46, 15],
    [47, 17.8],
    [43.3, 18.4],
    [39, 19],
    [36, 18],
    [36, 21],
    [36, 18],
    [30, 18],
    [29.6, 21.4],
    [23, 21.5],
    [20, 21],
    [19.65, 19.45],
    [11, 19.45],
  ]
  let i = 0
  let visited = new Set()
  for (let tick = 0; tick < 6000 && f.status === 'playing'; tick++) {
    const [x, y] = goals[i] || [p.x, p.y]
    const len = Math.hypot(x - p.x, y - p.y)
    if (len < 0.11 && i < goals.length) {
      i++
      continue
    }
    const target = f.enemies
      .filter((e) => e.alive && f.clear(p, e) && dist(p, e) < 10)
      .sort((a, b) => dist(p, a) - dist(p, b))[0]
    const yaw = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.yaw
    const pick = f.near && f.near.ammo > p.ammo && f.near.ammo > 1
    f.tick({
      dodge: !p.dodgeCool && f.shots.some((s) => s.owner.id && dist(s, p) < 2.4),
      x: (x - p.x) / (len || 1),
      y: (y - p.y) / (len || 1),
      pick,
      fire: !!target && !p.cool,
      target,
      yaw,
    })
    visited.add(freight.roomAt(p))
  }
  assert.equal(f.status, 'won')
  assert.equal(visited.size, freight.rooms.length)
  assert.equal(f.hits, 17)
  assert.ok(f.events.some((e) => e.type === 'equip'))
})

test('the terminal uses its own breakables and vaultable pallets on every retry', () => {
  const g = new Game(1929, 'Hard', freight)
  const stack = g.solid.find((r) => r.kind === 'crate')
  stack.hp = 0
  const fresh = new Game(1929, 'Hard', freight)
  assert.equal(fresh.solid.find((r) => r.kind === 'crate').hp, 3)
  const p = g.player
  p.y = 10.2
  assert.ok(g.clear(p, { x: p.x, y: 7 }))
  assert.ok(!g.clear(p, { x: p.x, y: 7 }, true))
  for (let i = 0; i < 50; i++) g.tick({ y: -1, dodge: i === 0 })
  assert.ok(p.y < 7.5)
})

test('a single exposed hit ends River Run, ducking blocks fire, bullet time slows travel', () => {
  const g = new Crossing(river, 'Hard')
  g.tick({ dodge: true, fire: true, slow: true })
  assert.ok(g.player.duck)
  assert.equal(g.fired, 0)
  assert.ok(g.distance < river.speed * STEP)
  for (let i = 0; i < 4 / STEP; i++) g.tick({})
  assert.equal(g.status, 'dead')
  assert.ok(g.events.findIndex((e) => e.type === 'alert') < g.events.findIndex((e) => e.type === 'Revolver'))
  assert.ok(g.events.some((e) => e.type === 'playerHit'))
})

test('River Run reloads both magazines repeatedly on game time and allows ducking during the reload', () => {
  const g = new Crossing({ ...river, waves: [] }, 'Hard')
  const p = g.player
  for (let mag = 1; mag <= 3; mag++) {
    for (let i = 0; i < 4 / STEP && p.ammo; i++) g.tick({ fire: true })
    assert.equal(g.fired, 16 * mag)
    assert.equal(p.ammo, 0)
    assert.equal(p.reload, reloadSeconds)
    assert.equal(p.side, 1)
    g.tick({ fire: true, dodge: true })
    assert.ok(p.duck)
    for (let i = 0; i < 0.5 / STEP; i++) g.tick({ fire: true, slow: true })
    assert.ok(p.reload > reloadSeconds - 0.2)
    assert.equal(g.fired, 16 * mag)
    for (let i = 0; i < 2 / STEP && p.reload; i++) g.tick({})
    assert.equal(p.ammo, 16)
    assert.equal(p.reload, 0)
  }
  assert.equal(g.events.filter((e) => e.type === 'reload').length, 3)
  assert.equal(g.events.filter((e) => e.type === 'ready').length, 3)
})

test('hits on glass, metal, and headlamps persist per car without killing the gunman', () => {
  const g = new Crossing(river, 'Hard')
  const e = g.enemies[0]
  g.tick({})
  const strike = (x) => g.advance({ x: e.car.x + x, y: -2, vx: 0, vy: -31, player: true }, 0.05)
  assert.equal(strike(-1.2), false)
  assert.equal(g.events.at(-1).type, 'glass')
  assert.equal(strike(-1.2), false)
  assert.equal(g.events.at(-1).type, 'metal')
  assert.equal(strike(1.87), false)
  assert.equal(g.events.at(-1).type, 'glass')
  assert.deepEqual([...e.car.broken], ['side1', 'lamp1'])
  assert.equal(e.car.holes.length, 3)
  assert.equal(g.enemies[1].car.holes.length, 0)
  assert.equal(g.hits, 0)
  assert.ok(e.alive)
  g.tick({ dodge: true })
  assert.equal(g.advance({ x: 0.1, y: -1.2, vx: 0, vy: 31, player: false }, 0.03), false)
  assert.ok(g.player.car.broken.has('front'))
  assert.ok(g.player.alive)
  const retry = new Crossing(river, 'Hard')
  assert.equal(retry.player.car.broken.size, 0)
  assert.equal(retry.enemies[0].car.holes.length, 0)
})

test('six moving gunmen can be shot, each at most once, with the starting pair', () => {
  const g = new Crossing(river, 'Hard')
  for (let i = 0; i < 25 / STEP && g.status === 'playing'; i++) {
    const p = g.player
    const target = g.enemies.find((e) => e.active && e.alive && Math.abs(e.x) < 3.6)
    const yaw = target ? Math.atan2(target.y - p.y, target.x - p.x) : 0
    g.tick({ fire: !!target, yaw, target, dodge: g.enemies.some((e) => e.alive && e.active && e.aim > 0.76) })
  }
  assert.equal(g.status, 'won')
  assert.equal(g.hits, 6)
  assert.equal(g.breaches.length, 6)
  assert.equal(g.events.filter((e) => e.type === 'crash').length, 6)
  for (const e of g.enemies) {
    assert.ok(e.car.wrecked)
    assert.ok(e.car.y * e.lane > river.halfWidth)
    assert.ok(!e.active)
  }
  assert.equal(g.fired, 16 - g.player.ammo)
  assert.ok(g.fired >= g.hits)
})

test('toll booths block shots and crossing is survivable without firing at every difficulty', () => {
  for (const difficulty of Object.keys(difficulties)) {
    const g = new Crossing(river, difficulty)
    let covered = false
    for (let i = 0; i < 25 / STEP && g.status === 'playing'; i++) {
      g.tick({ dodge: g.enemies.some((e) => e.active && e.aim > 0.8) })
      if (!covered && Math.abs(g.booths[0].x) < 0.15) {
        covered = true
        assert.equal(g.advance({ x: 0, y: 0, vx: 0, vy: -31, player: true }, 0.12), false)
      }
    }
    assert.ok(covered)
    assert.equal(g.status, 'won', difficulty)
    assert.equal(g.fired, 0)
    assert.equal(g.hits, 0)
    assert.ok(g.events.some((e) => e.type === 'glass'))
  }
})

test('escape timer starts on throttle, braking works and repeated collisions cost the race', () => {
  const g = new Escape(getaway, 'Hard')
  for (let i = 0; i < 120; i++) g.tick({})
  assert.equal(g.time, 0)
  for (let i = 0; i < 120; i++) g.tick({ gas: 1 })
  const speed = g.speed
  g.tick({ brake: 1 })
  assert.ok(g.speed < speed)
  for (let i = 0; i < 36 / STEP; i++) g.tick({ gas: 1 })
  assert.equal(g.status, 'dead')
  assert.ok(g.crashes > 1)
  assert.ok(g.distance > 300 && g.distance < getaway.length)
})

test('reaching Port Mercy in time still requires taking out rivals', () => {
  const g = new Escape(getaway, 'Easy')
  for (const [difficulty, target] of [
    ['Hard', 3],
    ['Medium', 2],
    ['Easy', 1],
  ]) {
    g.setDifficulty(difficulty)
    assert.equal(g.required, target)
  }
  for (let i = 0; i < 36 / STEP && g.status === 'playing'; i++) g.tick({ gas: 1 })
  assert.equal(g.distance, getaway.length)
  assert.ok(g.time < g.limit)
  assert.equal(g.takedowns, 0)
  assert.equal(g.status, 'dead')
})

test('a struck civilian keeps sliding until it plunges through the water and never scores', () => {
  const g = new Escape({ ...getaway, barricades: [], rivals: [], traffic: [[4, 0, 7]] }, 'Hard')
  const car = g.obstacles[0]
  for (let i = 0; i < 4 / STEP && !car.hit; i++) g.tick({ gas: 1 })
  assert.ok(car.hit)
  const start = car.x
  for (let i = 0; i < 0.9 / STEP; i++) g.tick({ brake: 1 })
  assert.ok(car.active && car.wrecked && !car.sunk)
  assert.ok(car.x > start && Math.abs(car.y) > getaway.halfWidth && Math.abs(car.yaw) > 1)
  assert.equal(g.breaches.length, 1)
  for (let i = 0; i < 2 / STEP; i++) g.tick({ brake: 1 })
  assert.ok(car.sunk && !car.active && car.height < -1.32)
  assert.equal(g.events.filter((e) => e.type === 'splash').length, 1)
  assert.equal(g.takedowns, 0)
  assert.equal(g.crashes, 1)
})

test('steering at full throttle can take out all four rivals and clear every roadblock on Hard', () => {
  const g = new Escape(getaway, 'Hard')
  const lanes = [1, 1, -1, -1, 1, 0, 1, -1]
  for (let i = 0; i < 32 / STEP && g.status === 'playing'; i++) {
    const rival = g.rivals.find((o) => o.active && !o.hit && !o.repelled)
    const index = getaway.barricades.findIndex(([x]) => x > g.distance - 6)
    const next = getaway.barricades[index]
    let target = next && next[0] - g.distance < 35 ? lanes[index] * 4.4 : 0
    // Hold the lane until the rival pulls alongside, then steer into it.
    if (rival) target = rival.x < -0.4 ? g.player.y : rival.y
    const delta = target - g.player.y
    g.tick({ gas: 1, x: Math.abs(delta) > 0.46 ? Math.sign(delta) : 0 })
  }
  assert.equal(g.status, 'won')
  assert.equal(g.crashes, 0)
  assert.ok(g.time < g.limit)
  assert.equal(g.takedowns, 4)
  assert.equal(g.breaches.length, 4)
  assert.equal(g.events.filter((e) => e.type === 'splash').length, 4)
  const retry = new Escape(getaway, 'Hard')
  assert.equal(retry.breaches.length, 0)
  assert.equal(retry.takedowns, 0)
  assert.ok(retry.rivals.every((o) => !o.active && !o.wrecked))
})
