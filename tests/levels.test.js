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

test('Freight Terminal can be cleared via Dispatch, the quay, Rum Row and the old warehouses', () => {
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
    [55.5, 6],
    [62.15, 5],
    [66.4, 6.1],
    [72, 5],
    [77.9, 5],
    [77.9, 12.45],
    [76, 12.45],
    [76, 17.24],
    [72.26, 17.24],
    [72.26, 19],
    [66, 19],
    [66, 12.13],
    [61.68, 12.13],
    [61.68, 17.85],
    [59.1, 19],
    [54, 19],
    [53.6, 18],
    [48, 18],
    [47, 17.8],
    [46.8, 15],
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
  assert.equal(f.hits, 29)
  assert.ok(f.events.some((e) => e.type === 'equip'))
})

test('a single shot down Rum Row blows out the first stack and leaves the far drums intact', () => {
  const g = new Game(1929, 'Medium', freight)
  Object.assign(g.player, { x: 67.6, y: 11.25 })
  g.tick({ fire: true, yaw: Math.PI, target: { x: 63.2, y: 10.98 } })
  for (let i = 0; i < 0.6 / STEP; i++) g.tick({})
  assert.equal(g.fired, 1)
  assert.deepEqual(g.events.filter((e) => e.type === 'explosion').map((e) => e.x), [63.2, 61.2, 59.2])
  assert.ok(g.events.some((e) => e.type === 'smash' && e.kind === 'crate'))
  assert.equal(g.solid.filter((r) => r.kind === 'barrel').length, 2)
  assert.equal(g.status, 'playing')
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

test('River Run can reload a partial pair while ducking without firing or restarting the timer', () => {
  const g = new Crossing({ ...river, waves: [] }, 'Hard')
  const p = g.player
  g.tick({ reload: true })
  assert.equal(p.reload, 0)
  g.tick({ fire: true })
  g.tick({ dodge: true, reload: true })
  assert.ok(p.duck)
  assert.equal(p.reload, reloadSeconds)
  for (let i = 0; i < 1 / STEP; i++) g.tick({ fire: true, reload: true })
  assert.equal(p.duck, 0)
  assert.equal(p.ammo, 15)
  assert.equal(g.fired, 1)
  assert.ok(Math.abs(p.reload - (reloadSeconds - 1)) < 1e-8)
  for (let i = 0; i < 0.3 / STEP; i++) g.tick({})
  assert.equal(p.ammo, 16)
  assert.equal(g.events.filter((e) => e.type === 'reload').length, 1)
  assert.equal(g.events.filter((e) => e.type === 'ready').length, 1)
  g.tick({ fire: true })
  assert.equal(g.fired, 2)
  assert.equal(p.side, 1)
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

test('River Run uses faster aim at each difficulty and a single duck covers a Tommy burst', () => {
  const wave = river.waves.find((w) => w[4] === 'Orchestra')
  for (const level of Object.keys(difficulties)) {
    const g = new Crossing({ ...river, passes: [], waves: [[0, ...wave.slice(1)]] }, level)
    const e = g.enemies[0]
    let alert, first
    for (let i = 0; i < 4 / STEP && g.player.car.holes.length < 3; i++) {
      g.tick({ dodge: e.aim > 0.7 && !e.remainingShots })
      if (e.aim) alert ??= g.time
      if (e.remainingShots) first ??= g.time
    }
    assert.ok(Math.abs(first - alert - river.aimSeconds[level]) < STEP * 1.01)
    assert.ok(river.aimSeconds[level] < difficulties[level].Revolver)
    assert.equal(g.events.filter((event) => event.type === 'Orchestra').length, 3)
    assert.equal(g.events.filter((event) => event.type === 'dodge').length, 1)
    assert.equal(g.player.car.holes.length, 3)
    assert.ok(g.player.alive)
  }
})

test('the two River Run passes clear live traffic and give Rook temporary cover', () => {
  const g = new Crossing(river, 'Medium')
  const passes = []
  for (let i = 0; i < 25 / STEP && g.status === 'playing'; i++) {
    g.tick({ dodge: g.enemies.some((e) => e.active && e.aim > 0.75) })
    const p = g.player
    const cars = [p.car, ...g.traffic, ...g.enemies.filter((e) => e.active).map((e) => e.car)]
    for (const [index, car] of cars.entries()) {
      for (const other of cars.slice(index + 1))
        assert.ok(Math.abs(car.x - other.x) > 4.5 || Math.abs(car.y - other.y) > 2)
      for (const b of g.booths)
        assert.ok(Math.abs(car.x - b.x) > 5.1 || Math.abs(car.y - b.y) > 1.4)
    }
    for (const car of g.traffic) {
      if (Math.abs(car.x) > 1e-6) continue
      const side = Math.sign(p.y)
      passes.push(side)
      assert.ok(Math.abs(p.car.y) > 3)
      assert.equal(g.advance({ x: p.x, y: p.y, vx: 0, vy: -side * 31, player: true }, 0.2), false)
      assert.equal(car.holes.length, 1)
      assert.ok(g.enemies.every((e) => !e.aim))
    }
  }
  assert.deepEqual(passes, [1, -1])
  assert.equal(g.status, 'won')
})

test('Getaway gunners warn, fire repeatedly and wreck a Lark that slows alongside', () => {
  for (const level of Object.keys(difficulties)) {
    const g = new Escape(getaway, level)
    const rival = g.rivals[0]
    let warning, first
    for (let i = 0; i < 8 / STEP && g.status === 'playing'; i++) {
      g.tick(g.distance < 28 ? { gas: 1 } : { brake: 1 })
      if (rival.gunner.aim) warning ??= g.time
      if (rival.gunner.flash) first ??= g.time
    }
    assert.ok(Math.abs(first - warning - getaway.aimSeconds[level]) < STEP * 1.01)
    assert.equal(g.status, 'dead')
    assert.equal(g.integrity, 0)
    assert.ok(g.player.car.wrecked)
    assert.equal(g.player.car.holes.length, getaway.integrity)
    assert.ok(g.events.filter((event) => event.type === 'Orchestra').length >= getaway.integrity)
    assert.ok(g.time < g.limit)
  }
})

test('a fast sideswipe preempts fire and a late one stops further damage', () => {
  for (const distance of [32, 45]) {
    const g = new Escape(getaway, 'Hard')
    const rival = g.rivals[0]
    for (let i = 0; i < 5 / STEP && !rival.hit; i++) g.tick({ gas: 1, x: g.distance >= distance ? 1 : 0 })
    assert.ok(rival.hit)
    assert.equal(g.integrity === getaway.integrity, distance === 32)
    assert.ok(g.integrity > 0)
    g.events.length = 0
    for (let i = 0; i < 1 / STEP; i++) g.tick({ gas: 1 })
    assert.equal(g.takedowns, 1)
    assert.ok(!g.events.some((event) => event.type === 'Orchestra'))
  }
})

test('escape timer starts on throttle, braking works and repeated collisions cost the race', () => {
  const g = new Escape({ ...getaway, rivals: [] }, 'Hard')
  for (let i = 0; i < 120; i++) g.tick({})
  assert.equal(g.time, 0)
  for (let i = 0; i < 120; i++) g.tick({ gas: 1 })
  const speed = g.speed
  g.tick({ brake: 1 })
  assert.ok(g.speed < speed)
  for (let i = 0; i < 36 / STEP; i++) g.tick({ gas: 1 })
  assert.equal(g.status, 'dead')
  assert.equal(g.time, g.limit)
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

test('River Run resolves a returning shot and a follow-up hit on the car after Rook dies', () => {
  const g = new Crossing({ ...river, passes: [] }, 'Hard')
  const e = g.enemies[0]
  g.time = 3.6
  g.tick({})
  g.shots.push({ x: e.x, y: -0.1, vx: 0, vy: 32 }, { x: e.x, y: -2, vx: 0, vy: 32 })
  g.tick({ fire: true, yaw: -Math.PI / 2, target: e })
  assert.equal(g.status, 'dead')
  assert.ok(!g.player.alive && e.alive)
  for (let i = 0; i < 1 / STEP; i++) g.afterDeath(STEP)
  assert.equal(g.shots.length, 0)
  assert.equal(g.hits, 1)
  assert.equal(g.player.car.holes.length, 1)
  assert.ok(e.car.wrecked)
  assert.equal(g.events.filter((event) => event.type === 'playerHit').length, 1)
})

test('remaining Tommy rounds strike a wrecked Lark without destroying it twice', () => {
  const g = new Escape(getaway, 'Hard')
  g.integrity = 1
  g.shots.push({ x: 0, y: 1, vx: 0, vy: -32 }, { x: 0, y: 4, vx: 0, vy: -32 })
  g.tick({ gas: 1 })
  assert.equal(g.status, 'dead')
  assert.equal(g.shots.length, 1)
  for (let i = 0; i < 30; i++) g.afterDeath(STEP)
  assert.equal(g.shots.length, 0)
  assert.equal(g.player.car.holes.length, 2)
  assert.equal(g.integrity, 0)
  assert.equal(g.events.filter((event) => event.type === 'crash').length, 1)
})

test('guards can turn down a wall on either side of open doors without circling the tip', () => {
  for (const g of [new Game(), new Game(1929, 'Hard', freight)]) {
    const e = g.enemies[0]
    g.actors = [e]
    for (const door of g.doors) {
      const at = (depth, offset) => ({
        x: door.x + (door.v ? depth : offset),
        y: door.y + (door.v ? offset : depth),
      })
      for (const side of [-1, 1]) {
        for (const turn of [-1, 1]) {
          const start = at(side * 1.9, turn * 0.6)
          const goal = at(-side * 0.66, turn * 2)
          // Some of the corners have permanent furniture in them.
          if (!g.clear(start, start, true) || !g.clear(goal, goal, true)) continue
          Object.assign(e, start, { repath: 0 })
          Object.assign(door, { direction: -side, open: 1, hold: 10 })
          g.updateDoors(0)
          for (const target of [goal, start]) {
            for (let i = 0; i < 6 / STEP && dist(e, target) > 0.15; i++) {
              const before = { x: e.x, y: e.y }
              g.navigate(e, target, STEP, 2.64)
              assert.ok(g.clear(before, e, true), 'crossed a wall or furniture')
            }
            assert.ok(dist(e, target) <= 0.15, g.map.name + ' door at ' + door.x + ', ' + door.y)
          }
          door.open = door.hold = 0
        }
      }
    }
  }
})

test('only one of the two bat guards follows a silent retreat out of the lockers', () => {
  const g = new Game(1929, 'Medium', freight)
  const room = freight.roomAt({ x: 12, y: 19 })
  g.enemies = g.enemies.filter((e) => freight.roomAt(e) === room)
  g.actors = [g.player, ...g.enemies]
  assert.equal(g.enemies.length, 2)
  assert.ok(g.enemies.every((e) => e.gun === 'Bat'))
  // Give both guards a clear view of the same retreat, with no gunshot to investigate.
  Object.assign(g.player, { x: 10, y: 19.5 })
  Object.assign(g.enemies[0], { x: 13, y: 19.2, yaw: Math.PI })
  Object.assign(g.enemies[1], { x: 14, y: 19.9, yaw: Math.PI })
  g.tick({ x: -1 })
  assert.ok(g.enemies.every((e) => e.seen))
  for (let i = 0; i < 1.6 / STEP; i++) g.tick({ x: -1 })
  assert.ok(g.player.alive)
  assert.equal(g.enemies.filter((e) => e.x < 9).length, 1)
  assert.ok(g.enemies.find((e) => e.x > 9).x > 11)
})
