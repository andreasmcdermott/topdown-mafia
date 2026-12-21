import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, STEP, STUN_SECONDS, dist, dodgePose } from '../src/sim.js'
import { roomAt, rooms, bounds, rect } from '../src/level.js'

function advance(game, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.tick(input)
}
function put(o, x, y, yaw = 0) {
  Object.assign(o, { x, y, yaw })
  return o
}
function isolate(g, e) {
  g.enemies = [e]
  g.actors = [g.player, e]
}

test('patrols stay in their rooms and visit every waypoint while sentries hold their posts', () => {
  const g = new Game()
  assert.ok(g.enemies.some((e) => e.path.length === 1))
  const visited = g.enemies.map(() => new Set())
  for (const e of g.enemies)
    for (const p of e.path) assert.ok(g.clear(p, p, true), 'bad waypoint for guard ' + e.id)
  for (let i = 0; i < 36 / STEP; i++) {
    g.tick({})
    g.enemies.forEach((e, index) => {
      assert.equal(e.state, 'patrol')
      assert.equal(roomAt(e), roomAt(e.path[0]), 'left room ' + e.id)
      if (e.path.length === 1) assert.equal(dist(e, e.path[0]), 0)
      visited[index].add(e.leg)
    })
  }
  g.enemies.forEach((e, i) => assert.equal(visited[i].size, e.path.length, 'patrol ' + e.id))
})

test('every door stops vision and projectiles, opens on approach from both sides and closes again', () => {
  const g = new Game()
  g.actors = [g.player]
  g.enemies = []
  for (const d of g.doors) {
    const side = (t) => ({ x: d.x + (d.v ? t : 0), y: d.y + (d.v ? 0 : t) })
    for (const sign of [-1, 1]) {
      const start = side(1.94 * sign),
        end = side(-1.94 * sign)
      Object.assign(g.player, start)
      g.updateDoors(2)
      assert.equal(g.clear(start, end), false)
      g.shot(
        {
          x: start.x,
          y: start.y,
          owner: g.player,
          age: 0,
          dir: Math.atan2(end.y - start.y, end.x - start.x),
          speed: 32,
        },
        0.123,
      )
      assert.equal(g.events.at(-1).kind, 'door', JSON.stringify(d))
      advance(g, 0.8, { x: d.v ? -sign : 0, y: d.v ? 0 : -sign })
      assert.ok(dist(g.player, end) < 0.22, JSON.stringify({ start, end, x: g.player.x, y: g.player.y }))
      assert.equal(d.open, 1)
      assert.ok(g.clear(start, end))
      advance(g, 1.6)
      assert.equal(d.open, 0)
    }
  }
})
test('closed doors, walls and rear field mask the player while a card table does not', () => {
  const g = new Game(),
    e = g.enemies[0],
    p = g.player
  put(e, 6, 8, Math.PI / 2)
  put(p, 6, 12)
  assert.ok(!g.canSee(e))
  g.doors[4].open = 1
  g.doors[4].hold = 1
  g.updateDoors(0)
  assert.ok(g.canSee(e))
  put(e, 7.96, 8, Math.PI / 2)
  put(p, 7.96, 12)
  assert.ok(!g.canSee(e))
  put(e, 3.32, 6.1, -Math.PI / 2)
  put(p, 3.32, 2.2)
  assert.ok(g.canSee(e))
  assert.ok(!g.clear(p, e, true))
  put(e, 6, 6, -Math.PI / 2)
  put(p, 6, 8)
  assert.ok(!g.canSee(e))
  put(p, 6, 4)
  assert.ok(g.canSee(e))
})
test('gunfire travels through open doors but never more than one room', () => {
  const g = new Game()
  for (const door of g.doors) door.open = 1
  g.updateDoors(0)
  for (const [i, r] of rooms.entries()) {
    const from = { x: r.x + r.w / 2, y: r.y + r.h / 2 }
    for (const e of g.enemies) e.state = 'patrol'
    g.sound(from, g.player)
    for (const e of g.enemies) {
      const heard = roomAt(e) === i || g.doors.some((d) => d.rooms.includes(i) && d.rooms.includes(roomAt(e)))
      assert.equal(e.state, heard ? 'investigate' : 'patrol')
      if (heard) assert.deepEqual(e.goal, from)
    }
  }
})
test('patrols and sentries watch the actual firing direction, then resume their duties', () => {
  const g = new Game()
  const [patrol, shooter] = g.enemies
  const posted = g.enemies[7]
  put(shooter, 4, 6, Math.PI / 2)
  const listeners = [patrol, posted]
  const starts = listeners.map((e) => ({ ...e }))
  g.fire(shooter, 0)
  const acrossDoor = g.enemies[2]
  assert.equal(acrossDoor.state, 'patrol')
  for (const e of listeners) {
    assert.equal(e.state, 'watch')
    assert.equal(e.goal, null)
    assert.equal(e.scanDir, 0)
  }
  advance(g, 0.8)
  // The round breached the bar door. Its impact must not pull guards into the stream.
  assert.equal(acrossDoor.state, 'watch')
  assert.equal(acrossDoor.scanDir, 0)
  assert.equal(acrossDoor.goal, null)
  const alerts = g.events.filter((ev) => ev.type === 'heard').length
  g.sound(shooter, shooter, -Math.PI / 2)
  advance(g, 0.9)
  for (const [i, e] of listeners.entries()) {
    assert.equal(e.state, 'watch')
    assert.equal(dist(e, starts[i]), 0)
    assert.ok(Math.abs(e.yaw + Math.PI / 2) < 0.001)
    assert.ok(!e.seen)
  }
  assert.equal(g.events.filter((ev) => ev.type === 'heard').length, alerts)
  advance(g, 1.5)
  assert.equal(patrol.state, 'patrol')
  assert.ok(dist(patrol, starts[0]) > 0.5)
  assert.equal(posted.state, 'patrol')
  assert.ok(Math.cos(posted.yaw - posted.postYaw) > 0.999)
})

test('watching a teammate’s shot requires visual contact before aiming at Rook', () => {
  const g = new Game()
  const [listener, shooter] = g.enemies
  put(listener, 6, 7, -Math.PI / 2)
  put(shooter, 3, 6)
  put(g.player, 6, 13)
  g.sound(shooter, shooter, Math.PI / 2)
  advance(g, 0.8)
  assert.equal(listener.state, 'watch')
  assert.equal(listener.aim, 0)
  assert.equal(listener.goal, null)
  put(g.player, 6, 9.2)
  g.tick({})
  assert.equal(listener.state, 'attack')
  assert.ok(listener.seen)
  assert.deepEqual(listener.goal, { x: 6, y: 9.2 })
})

test('a friendly burst carries through one open door without overriding a player noise or reload', () => {
  const g = new Game()
  const [listener, shooter, reloading] = g.enemies
  const distant = g.enemies[8]
  put(shooter, 6, 14)
  put(reloading, 4, 6)
  reloading.reload = 1
  reloading.state = 'reload'
  g.sound(shooter, shooter, 0)
  assert.equal(listener.state, 'patrol')
  for (const door of g.doors) door.open = 1
  g.updateDoors(0)
  g.sound(shooter, shooter, 0)
  assert.equal(listener.state, 'watch')
  assert.equal(listener.scanDir, 0)
  assert.equal(reloading.state, 'reload')
  assert.equal(distant.state, 'patrol')
  g.sound(g.player, g.player)
  g.sound(shooter, shooter, Math.PI)
  assert.equal(listener.state, 'investigate')
  assert.deepEqual(listener.goal, { x: g.player.x, y: g.player.y })
})
test('a patrolling guard investigates a local noise and returns to patrol', () => {
  const g = new Game(),
    e = g.enemies[0]
  isolate(g, e)
  const from = { x: 6, y: 3 }
  g.sound(from, g.player)
  put(g.player, 30, 6)
  const states = new Set(),
    rooms = new Set()
  for (let i = 0; i < 18 / STEP; i++) {
    g.tick({})
    states.add(e.state)
    rooms.add(roomAt(e))
  }
  assert.deepEqual([...rooms], [0])
  assert.ok(states.has('search'))
  assert.equal(e.state, 'patrol')
  assert.equal(roomAt(e), 0)
})
test('enemy telegraphs a shot, then one hit ends the run', () => {
  const g = new Game(),
    e = g.enemies[1]
  isolate(g, e)
  put(e, 6, 12, Math.PI / 2)
  put(g.player, 6, 16)
  advance(g, g.difficulty.Orchestra * 0.75)
  assert.equal(e.state, 'attack')
  assert.ok(e.aim > 0.5)
  assert.equal(g.shots.length, 0)
  advance(g, 0.9)
  assert.equal(g.status, 'dead')
  assert.ok(!g.player.alive)
  assert.equal(g.events.filter((e) => e.type === 'blood').length, 1)
})
test('one hit kills, drops exact remaining rounds, and swap replaces instead of adding', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[1]
  put(p, 6.2, 17)
  put(e, 6.2, 14, Math.PI / 2)
  e.ammo = 9
  g.tick({ yaw: -Math.PI / 2, fire: true })
  advance(g, 0.18)
  assert.ok(!e.alive)
  assert.equal(p.ammo, 15)
  assert.equal(g.drops.length, 1)
  assert.equal(g.drops[0].ammo, 9)
  assert.equal(g.drops[0].gun, 'Orchestra')
  g.tick({ pick: true })
  assert.equal(p.gun, 'Twins')
  advance(g, 0.42, { y: -1 })
  g.tick({ pick: true })
  assert.equal(p.gun, 'Orchestra')
  assert.equal(p.ammo, 9)
  assert.equal(g.drops.length, 0)
  assert.ok(g.events.some((e) => e.type === 'equip'))
})
test('a single pellet can finish the level, with one drop per victim', () => {
  const g = new Game(),
    e = g.enemies[0]
  isolate(g, e)
  put(e, 6.55, 14)
  g.player.gun = 'Duet'
  g.tick({ fire: true, yaw: -Math.PI / 2 })
  advance(g, 0.3)
  assert.equal(g.status, 'won')
  assert.equal(g.drops.length, 1)
  assert.equal(g.events.filter((e) => e.type === 'blood').length, 1)
})
test('cover blocks a shot, breakable furniture produces debris and opens a clear lane', () => {
  const g = new Game(),
    p = g.player
  put(p, 2.3, 12.56)
  g.tick({ fire: true, yaw: -Math.PI / 2 })
  advance(g, 0.16)
  assert.ok(g.events.some((e) => e.type === 'impact' && e.kind === 'planter'))
  assert.ok(g.events.some((e) => e.type === 'smash'))
  assert.ok(g.clear(p, { x: 2.3, y: 10.48 }))
  put(p, 6.55, 16)
  p.cool = 0
  g.tick({ fire: true, yaw: Math.PI / 2 })
  advance(g, 0.23)
  assert.ok(g.events.some((e) => e.type === 'impact' && e.kind === 'wall'))
})
test('holding fire cannot replenish ammunition', () => {
  const g = new Game()
  g.actors = [g.player]
  g.enemies = []
  advance(g, 3, { fire: true, yaw: Math.PI / 2 })
  assert.equal(g.player.ammo, 0)
  assert.equal(g.events.filter((e) => e.type === 'fire').length, 16)
  advance(g, 3, { pick: true })
  assert.equal(g.player.ammo, 0)
})
test('bullet time slows actors and projectiles without delaying aim input', () => {
  const g = new Game(),
    h = new Game()
  for (const o of [g, h]) o.tick({ fire: true, yaw: Math.PI / 2 })
  advance(g, 0.05, { slow: true, x: 1, yaw: 0.25 })
  advance(h, 0.05, { x: 1, yaw: 0.25 })
  assert.equal(g.player.yaw, 0.25)
  assert.ok(g.shots[0].age < h.shots[0].age * 0.4)
  assert.ok(dist(g.player, { x: 6.55, y: 17.26 }) < dist(h.player, { x: 6.55, y: 17.26 }) * 0.3)
  assert.ok(g.slow)
  g.tick({})
  assert.ok(!g.slow)
})

test('bullet time lasts two real seconds, then stays off until the control is released', () => {
  const g = new Game()
  assert.equal(g.slowRemaining, 2)
  advance(g, 2 - STEP, { slow: true })
  assert.ok(g.slow)
  g.tick({ slow: true })
  assert.equal(g.slowRemaining, 0)
  assert.ok(!g.slow && g.slowExhausted)
  assert.ok(Math.abs(g.time - 0.54) < 1e-8)
  advance(g, 3, { slow: true })
  assert.ok(!g.slow && g.slowExhausted)
  assert.ok(Math.abs(g.time - 3.54) < 1e-8)
  assert.ok(Math.abs(g.slowRemaining - 1) < 1e-8)
  advance(g, 3)
  assert.equal(g.slowRemaining, 2)
  g.tick({ slow: true })
  assert.ok(g.slow)
})

test('partial charges can be saved and spent without a full refill', () => {
  const g = new Game()
  advance(g, 1.5, { slow: true })
  advance(g, 0.75)
  assert.ok(Math.abs(g.slowRemaining - 0.75) < 1e-8)
  advance(g, 0.75, { slow: true })
  assert.ok(!g.slow && g.slowExhausted)
  g.tick({})
  assert.ok(!g.slowExhausted)
  const before = g.time
  g.tick({ slow: true })
  // Only a third of a tick was available, so the rest runs at normal speed.
  assert.ok(Math.abs(g.time - before - (STEP * (0.27 + 2)) / 3) < 1e-8)
  assert.equal(g.slowRemaining, 0)
  advance(g, 10)
  assert.equal(g.slowRemaining, 2)
})

test('sliding against both sides of partition walls cannot teleport a player', () => {
  const g = new Game()
  g.enemies = []
  g.actors = [g.player]
  for (const direction of [-1, 1]) {
    put(g.player, 24 + direction * 1.12, 6.05)
    for (let i = 0; i < 75; i++) {
      const previous = { ...g.player }
      g.tick({ x: -direction, y: 1 })
      assert.ok(dist(g.player, previous) < 0.04)
      assert.ok(Math.abs(g.player.x - 24) >= 0.5199)
    }
  }
})

test('full level can be cleared with movement, dodges, aim, fire, time control and dropped weapons', () => {
  const g = new Game(),
    visited = new Set()
  const p = g.player
  const route = [
    [6.15, 5],
    [6, 0],
    [6, -5],
    [7.8, -6.5],
    [10.8, -6.5],
    [13.4, -6.5],
    [18, -6.5],
    [20, -4],
    [21.9, -1.5],
    [22, 4.95],
    [18, 5.28],
    [18, 11.2],
    [18, 15],
    [22.96, 15.4],
    [25.59, 15.9],
    [30, 15.83],
    [30, 6.2],
    [33.3, 6],
    [39.3, 6],
    [39.3, 16],
    [49, 16],
    [49, 7],
    [49, -4.7],
    [45, -4.7],
    [40, -5],
    [32, -5],
    [27, -5],
  ]
  let index = 0,
    wait = 0,
    swapped = 0
  for (let i = 0; i < 55 / STEP && g.status === 'playing'; i++) {
    const [x, y] = route[index % route.length]
    const len = Math.hypot(x - p.x, y - p.y)
    if (len < 0.143) {
      index++
      continue
    }
    const target = g.enemies
      .filter((a) => a.alive && g.clear(p, a) && dist(a, p) < 9)
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
    const input = { x: (x - p.x) / len, y: (y - p.y) / len, slow: i < 600 }
    // With the office pillar gone, the last guard is visible from the doorway.
    // Enter the last room before finishing the run so the route exercises all 13.
    if (target && (visited.size < rooms.length - 1 || visited.has(roomAt(target)))) {
      input.yaw = Math.atan2(target.y - p.y, target.x - p.x)
      if (g.time > wait && !p.cool && p.ammo) {
        input.fire = true
        input.target = target
        wait = g.time + 0.25
      }
    }
    if (g.near && g.near.ammo > 0 && (p.ammo <= 3 || !swapped || g.near.ammo > p.ammo)) {
      input.pick = true
      swapped++
    }
    if (!p.dodgeCool && g.shots.some((s) => s.owner.id && dist(p, s) < 3)) {
      input.dodge = true
      input.x = 1
      input.y = 0
    }
    g.tick(input)

    visited.add(roomAt(p))
  }
  assert.equal(g.status, 'won')
  assert.equal(visited.size, rooms.length)
  assert.ok(g.events.some((e) => e.type === 'dodge'))
  assert.ok(g.events.some((e) => e.type === 'equip'))
  assert.equal(g.events.filter((e) => e.type === 'blood').length, g.enemies.length)
})

test('low furniture blocks feet and navigation but tall cover also stops sight, shots and throws', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[0]
  isolate(g, e)
  for (const kind of [
    'desk',
    'bar',
    'pool',
    'rugTable',
    'sofa',
    'column',
    'shelf',
    'wall',
    'piano',
    'crate',
    'planter',
  ]) {
    const tall = ['column', 'shelf', 'wall', 'piano', 'crate', 'planter'].includes(kind)
    g.solid = [rect(6, 14, 1, 0.9, kind)]
    g.updateDoors(0)
    put(p, 6, 16, -Math.PI / 2)
    put(e, 6, 12, Math.PI / 2)
    assert.equal(g.canSee(e), !tall, kind)
    assert.equal(g.clear(p, e, true), false, kind)
    for (const owner of [p, e]) {
      const s = { owner, x: owner.x, y: owner.y, dir: owner.yaw, speed: 32, age: 0 }
      const hit = g.trace(s, 0.14)
      assert.equal(hit, tall ? g.solid[0] : owner === p ? e : p, kind)
    }
    const s = { owner: p, x: p.x, y: p.y, dir: p.yaw, speed: 16, age: 0 }
    assert.equal(g.trace(s, 0.3), tall ? g.solid[0] : e, kind)
  }
  g.solid = [rect(6, 14, 1, 0.9, 'pool')]
  g.actors = [p]
  g.enemies = []
  advance(g, 0.7, { y: -1 })
  assert.ok(p.y > 14.8)
})

test('a throw across a table interrupts the first guard, preserves ammo and ends in a recoverable drop', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[0]
  isolate(g, e)
  put(p, 3.32, 6.1, -Math.PI / 2)
  put(e, 3.32, 2.2, Math.PI / 2)
  advance(g, g.difficulty.Duet * 0.4)
  assert.equal(e.state, 'attack')
  assert.ok(e.aim > 0)
  const rounds = e.ammo
  g.tick({ throw: true, fire: true, yaw: Math.atan2(e.y - p.y, e.x - p.x) })
  assert.equal(g.throws.length, 1)
  assert.equal(p.gun, null)
  advance(g, 0.27, { fire: true, throw: true })
  assert.equal(e.state, 'stunned')
  assert.equal(e.alive, true)
  assert.equal(e.seen, false)
  assert.equal(g.canSee(e), false)
  assert.equal(e.aim, 0)
  assert.equal(g.drops.length, 1)
  assert.equal(g.drops[0].gun, 'Twins')
  assert.equal(g.drops[0].ammo, 16)
  assert.ok(dist(g.drops[0], e) < 0.81)
  assert.equal(g.events.filter((ev) => ev.type === 'stun').length, 1)
  assert.equal(
    g.events.some((ev) => ev.type === 'blood' || ev.type === 'fire'),
    false,
  )
  const before = { ...e }
  g.sound(p, p)
  advance(g, STUN_SECONDS - 0.25)
  assert.equal(e.state, 'stunned')
  assert.equal(dist(before, e), 0)
  assert.equal(e.ammo, rounds)
  assert.equal(g.status, 'playing')
  advance(g, 0.35)
  assert.equal(e.state, 'attack')
  assert.ok(e.aim < 0.5)
  put(p, e.x, e.y + 0.5)
  g.tick({ pick: true })
  assert.equal(p.gun, 'Twins')
  assert.equal(p.ammo, 16)
  assert.equal(g.drops.length, 0)
})

test('a miss at a pillar lands in reach, stays silent and can be picked up and rethrown empty', () => {
  const g = new Game(),
    p = g.player
  put(p, 9.7, 15.57, -Math.PI / 2)
  p.ammo = 0
  g.tick({ throw: true })
  advance(g, 0.25)
  assert.equal(g.throws.length, 0)
  assert.equal(g.drops.length, 1)
  assert.ok(g.drops[0].y > 14.19)
  assert.ok(g.near)
  assert.ok(g.enemies.every((e) => e.state === 'patrol'))
  g.tick({ pick: true })
  assert.equal(p.ammo, 0)
  assert.equal(p.gun, 'Twins')
  g.tick({ throw: true, yaw: Math.PI })
  advance(g, 0.6)
  assert.equal(g.drops.length, 1)
  assert.equal(g.drops[0].ammo, 0)
  assert.ok(g.drops[0].x < 2)
})

test('a thrown replacement has a distinct ID and cannot pass through closed doors', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[1]
  put(p, 6, 12.25, -Math.PI / 2)
  put(e, 6.3, 12.25)
  e.ammo = 7
  g.kill(e, 0)
  g.tick({ pick: true })
  assert.equal(p.gun, 'Orchestra')
  g.tick({ throw: true })
  advance(g, 0.22)
  assert.equal(g.throws.length, 0)
  assert.equal(g.drops[0].id, e.id)
  assert.equal(g.drops[0].gun, 'Orchestra')
  assert.equal(g.drops[0].ammo, 7)
  assert.ok(g.drops[0].y > 10)
  assert.equal(g.enemies[0].stun, 0)
})
test('bullet time slows a throw and stun, and guards lose track of a player who leaves', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[0]
  isolate(g, e)
  put(e, 6.55, 14, Math.PI / 2)
  g.tick({ throw: true, slow: true })
  advance(g, 0.35, { slow: true })
  assert.equal(g.throws.length, 1)
  advance(g, 0.5, { slow: true })
  assert.equal(e.state, 'stunned')
  put(p, 30, 7)
  advance(g, 3, { slow: true })
  assert.equal(g.slow, false)
  assert.equal(e.state, 'stunned')
  advance(g, 0.4)
  assert.equal(e.state, 'investigate')
  assert.deepEqual(e.goal, { x: 6.55, y: 17.26 })
})

test('a disarmed guard routes around a low table while keeping the player in sight', () => {
  const g = new Game(),
    e = g.enemies[0]
  isolate(g, e)
  put(g.player, 3.32, 6.1, -Math.PI / 2)
  put(e, 3.32, 2.2, Math.PI / 2)
  e.gun = null
  e.ammo = 0
  advance(g, 1.45)
  assert.ok(Math.abs(e.x - 3.32) > 1.49)
  assert.equal(e.seen, true)
  advance(g, 2)
  assert.equal(g.status, 'dead')
})

test('a throw stuns only the nearest guard even if the farther one updates first', () => {
  const g = new Game(),
    [far, near] = g.enemies
  put(far, 6.55, 11.8, Math.PI / 2)
  put(near, 6.55, 14, Math.PI / 2)
  g.tick({ throw: true })
  advance(g, 0.45)
  assert.equal(near.state, 'stunned')
  assert.equal(far.state, 'attack')
  assert.equal(g.drops.length, 1)
})

test('stealing takes priority over a closer drop, transfers the remaining rounds once and leaves the guard unarmed', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[1]
  isolate(g, e)
  put(e, p.x, 14, Math.PI / 2)
  e.ammo = 6
  g.tick({ throw: true })
  advance(g, 0.4, { y: -1 })
  assert.equal(e.state, 'stunned')
  const thrown = g.drops[0]
  assert.ok(dist(p, thrown) < dist(p, e))
  assert.equal(g.near, e)
  g.tick({ pick: true })
  assert.equal(p.gun, 'Orchestra')
  assert.equal(p.ammo, 6)
  assert.equal(p.weaponId, e.id)
  assert.equal(e.gun, null)
  assert.equal(e.ammo, 0)
  assert.ok(e.stun > 0)
  assert.equal(g.near, thrown)
  assert.deepEqual(g.drops, [thrown])
  put(p, p.x, 18, -Math.PI / 2)
  advance(g, STUN_SECONDS + 0.4)
  assert.equal(e.state, 'attack')
  assert.ok(e.speed > 0)
  assert.equal(g.shots.length, 0)
  g.tick({ fire: true })
  advance(g, 0.2)
  assert.equal(g.status, 'won')
  assert.equal(p.ammo, 5)
  assert.deepEqual(g.drops, [thrown])
})

test('stealing requires a nearby, reachable guard who is still stunned', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[0]
  isolate(g, e)
  put(e, p.x, 14, Math.PI / 2)
  p.ammo = 0
  g.tick({ throw: true })
  advance(g, 0.3)
  g.tick({ pick: true })
  assert.equal(p.gun, null)
  put(p, e.x, 15.4)
  g.solid.push(rect(e.x, 14.7, 1, 0.5, 'desk'))
  g.tick({ pick: true })
  assert.equal(p.gun, null)
  assert.equal(g.near, null)
  g.solid.pop()
  g.tick({})
  assert.equal(g.near, e)
  advance(g, STUN_SECONDS)
  assert.equal(e.stun, 0)
  assert.equal(g.near, g.drops[0])
  g.tick({ pick: true })
  assert.equal(p.gun, 'Twins')
  assert.equal(e.gun, 'Duet')
})

test('an empty throw can be exchanged for a loaded weapon and the stolen weapon can be thrown again', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[0]
  isolate(g, e)
  put(e, p.x, 14, Math.PI / 2)
  p.ammo = 0
  e.ammo = 1
  g.tick({ throw: true })
  advance(g, 0.45, { y: -1 })
  g.tick({ pick: true })
  assert.equal(p.gun, 'Duet')
  assert.equal(p.ammo, 1)
  g.tick({ throw: true })
  advance(g, 0.2)
  assert.equal(g.drops.length, 2)
  assert.equal(g.near.gun, 'Duet')
  assert.equal(g.near.id, e.id)
  assert.equal(g.near.ammo, 1)
  assert.equal(e.gun, null)
})

test('posted guards investigate, return to their posts and maneuver when they spot Rook', () => {
  for (const i of [3, 6]) {
    const g = new Game(),
      e = g.enemies[i],
      post = e.path[0]
    isolate(g, e)
    g.sound({ x: e.x + 2, y: e.y }, g.player)
    advance(g, 1)
    assert.equal(e.state, 'search')
    assert.ok(dist(e, post) > 1.7)
    advance(g, 6)
    assert.ok(dist(e, post) < 0.025)
    assert.equal(e.state, 'patrol')
    assert.ok(Math.cos(e.yaw - e.postYaw) > 0.999999)
    put(g.player, e.x, 6)
    advance(g, 0.95)
    assert.equal(e.state, 'attack')
    assert.ok(g.events.some((event) => event.type === 'fire'))
    assert.ok(dist(e, post) > 0.3)
  }
})

test('directional dodge has a fixed range, independent aim and a cooldown in game time', () => {
  for (const slow of [false, true]) {
    const g = new Game(),
      p = g.player,
      start = { ...p }
    g.tick({ dodge: true })
    assert.equal(p.dodgeCool, 0)
    g.tick({ dodge: true, slow, x: 1, y: -1, yaw: Math.PI })
    assert.ok(p.evading)
    assert.equal(p.yaw, Math.PI)
    advance(g, slow ? 1.25 : 0.36, { slow })
    assert.equal(p.dodge, 0)
    assert.equal(p.evading, false)
    assert.ok(Math.abs(dist(start, p) - 2.7) < 0.001)
    assert.ok(Math.abs(p.x - start.x + p.y - start.y) < 0.001)
    g.tick({ dodge: true, x: -1, slow })
    assert.equal(p.dodge, 0)
    advance(g, slow ? 2 : 0.6, { slow })
    g.tick({ dodge: true, x: -1, slow })
    assert.ok(p.dodge > 0)
  }
})

test('a dodge crosses the lobby desk but stops at the exterior wall', () => {
  const g = new Game(),
    p = g.player
  put(p, 4.1, 16)
  g.tick({ dodge: true, y: -1 })
  advance(g, 1)
  assert.ok(p.y < 13.43 && p.y > 13)
  assert.ok(g.clear(p, p, true))
  put(p, 6.55, 18.8)
  g.tick({ dodge: true, y: 1 })
  advance(g, 0.5)
  assert.ok(p.y <= 19.48 && p.y > 19.47)
})

test('shots pass through during the leap and are lethal on landing', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[0]
  const shot = () => ({ x: p.x - 0.5, y: p.y, dir: 0, speed: 14, owner: e, age: 0 })
  g.tick({ dodge: true, y: -1 })
  const first = shot()
  assert.ok(g.shot(first, 0.08))
  assert.ok(p.alive)
  advance(g, 0.26)
  assert.ok(p.dodge > 0)
  assert.equal(g.shot(shot(), 0.08), false)
  assert.equal(g.status, 'dead')
})

test('floor plan fills the hotel, with reachable rooms and varied groups', () => {
  const g = new Game()
  for (let x = bounds.left + 0.5; x < bounds.right; x++) {
    for (let y = bounds.top + 0.5; y < bounds.bottom; y++) {
      const covering = rooms.filter((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)
      assert.equal(covering.length, 1, 'floor coverage at ' + [x, y])
      assert.equal(rooms[roomAt({ x, y })], covering[0])
    }
  }
  const counts = rooms.map((r, i) => g.enemies.filter((e) => roomAt(e) === i).length)
  assert.equal(counts[roomAt(g.player)], 0)
  assert.deepEqual([...new Set(counts)].sort(), [0, 1, 2, 3, 4])
  assert.ok(new Set(rooms.map((r) => r.w * r.h)).size >= 6)
  const visited = new Set([roomAt(g.player)])
  for (const e of g.enemies) {
    let from = g.player
    for (const to of g.route(from, e)) {
      assert.ok(g.clear(from, to, true), 'unreachable guard ' + e.id)
      from = to
    }
    visited.add(roomAt(e))
  }
  assert.equal(visited.size, rooms.length)
})

// Let shots leave the test arena so we can observe consecutive attack cycles.
function guardDrill(index) {
  const g = new Game(),
    e = g.enemies[index]
  isolate(g, e)
  put(e, 6.55, 12, Math.PI / 2)
  g.shot = () => false
  return { g, e, shots: () => g.events.filter((event) => event.type === 'fire') }
}

// Sample just after the last shot, before the guard has reached cover.
function startReload(g, e) {
  for (let i = 0; i < 6 / STEP && !e.reload; i++) g.tick({})
  assert.ok(e.reload > 0)
  advance(g, 0.1)
}

test('Nell empties the Duet, pauses to reload, then aims again while the player stays limited', () => {
  const { g, e, shots } = guardDrill(0)
  assert.equal(g.player.ammo, 16)
  assert.equal(e.ammo, 2)
  startReload(g, e)
  assert.equal(shots().length, 2)
  assert.equal(e.ammo, 0)
  assert.ok(e.reload > 1)
  const remaining = e.reload
  advance(g, 0.5, { slow: true })
  assert.ok(Math.abs(remaining - e.reload - 0.135) < 0.001)
  advance(g, e.reload + 0.1)
  assert.deepEqual(
    g.events.filter((event) => event.type === 'reload').map((event) => event.gun),
    ['Duet'],
  )
  assert.equal(e.ammo, 2)
  assert.equal(shots().length, 2)
  // Allow time to leave cover and reacquire the target.
  advance(g, 2.55)
  assert.equal(shots().length, 4)
  assert.ok(e.reload > 0)
  g.kill(e, 0)
  assert.equal(g.drops[0].ammo, 0)
})

test('Bruno fires a sustained sweeping stream after a warning, then reloads all 40 rounds', () => {
  const { g, e, shots } = guardDrill(1)
  assert.equal(e.ammo, 40)
  advance(g, g.difficulty.Orchestra - STEP)
  assert.equal(shots().length, 0)
  advance(g, 1.2)
  assert.ok(shots().length >= 10)
  assert.ok(Math.max(...shots().map((s) => s.yaw)) - Math.min(...shots().map((s) => s.yaw)) > 0.3)
  advance(g, 3)
  assert.equal(shots().length, 40)
  assert.equal(e.ammo, 0)
  assert.ok(e.reload > 2)
  advance(g, e.reload + 0.2)
  assert.equal(e.ammo, 40)
  advance(g, 1)
  assert.ok(shots().length > 40)
})

test('breaking sight interrupts sustained fire and requires another warning', () => {
  const { g, e, shots } = guardDrill(1)
  advance(g, 1.3)
  const n = shots().length
  assert.ok(n > 3)
  put(g.player, 3, 7)
  advance(g, 0.21)
  assert.equal(e.burst, 0)
  put(g.player, 6.55, 17.26)
  advance(g, g.difficulty.Orchestra - STEP)
  assert.equal(shots().length, n)
  advance(g, 0.6)
  assert.ok(shots().length > n)
})

test('a stun pauses a reload and stealing cancels it without granting fresh rounds', () => {
  const { g, e } = guardDrill(0)
  startReload(g, e)
  const timer = e.reload
  assert.ok(timer > 0)
  const p = g.player
  const lead = dist(p, e) / 16
  g.tick({ throw: true, yaw: Math.atan2(e.y + lead * e.vy - p.y, e.x + lead * e.vx - p.x) })
  advance(g, 0.45)
  assert.ok(e.stun > 0)
  const paused = e.reload
  advance(g, 0.4)
  assert.equal(e.reload, paused)
  put(g.player, e.x + 0.3, e.y)
  g.drops = []
  g.tick({ pick: true })
  assert.equal(e.gun, null)
  assert.equal(e.reload, 0)
  assert.equal(g.player.gun, 'Duet')
  advance(g, 2)
  assert.equal(g.player.ammo, 0)
  assert.equal(e.ammo, 0)
})

test('dual pistol shots alternate at the hands and reach the same mouse or gamepad reticle', () => {
  for (const yaw of [0, Math.PI / 4, -Math.PI / 2, Math.PI]) {
    const g = new Game(),
      p = g.player
    put(p, 6.5, 16, yaw)
    for (let i = 0; i < 4; i++) {
      const range = i < 2 ? 2.25 : 4
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const target = { x: p.x + range * c, y: p.y + range * s }
      g.fire(p, yaw, i < 2 ? target : undefined)
      const shot = g.shots.at(-1)
      const flash = g.events.findLast((e) => e.type === 'fire')
      assert.equal(dist(shot, flash), 0)
      assert.equal(shot.age, 0)
      const dx = shot.x - p.x,
        dy = shot.y - p.y
      assert.ok(Math.abs(dx * c + dy * s - 0.721) < 0.001)
      assert.ok(Math.abs(dy * c - dx * s - (i % 2 ? -0.285 : 0.285)) < 0.001)
      const travel = dist(shot, target)
      assert.ok(
        dist({ x: shot.x + travel * Math.cos(shot.dir), y: shot.y + travel * Math.sin(shot.dir) }, target) <
          1e-6,
      )
      g.fire(p, yaw) // A cooldown rejection must not switch hands.
      assert.equal(g.shots.length, i + 1)
      p.cool = 0
    }
  }
})

test('a pistol pressed against a wall or guard cannot launch past it', () => {
  const g = new Game(),
    p = g.player,
    e = g.enemies[0]
  put(p, 4, 10.6)
  g.fire(p, -Math.PI / 2)
  assert.equal(g.shots.length, 0)
  const hit = g.events.find((e) => e.type === 'impact')
  assert.equal(hit.kind, 'wall')
  assert.equal(
    dist(
      g.events.find((e) => e.type === 'fire'),
      hit,
    ),
    0,
  )
  put(p, 6, 15)
  put(e, 6.72, 15)
  p.cool = 0
  g.fire(p, 0)
  assert.equal(g.shots.length, 0)
  assert.equal(e.alive, false)
})

test('the east side of the Private Office desk is walkable from the doorway to the back aisle', () => {
  const g = new Game(),
    p = g.player
  g.enemies = []
  g.actors = [p]
  put(p, 34.85, -5)
  advance(g, 0.66, { y: -1 })
  assert.ok(p.y < -8)
  advance(g, 0.6, { x: -1 })
  assert.ok(p.x < 32.1)
  assert.ok(g.clear(p, p, true))
})

test('a vault clears low furniture, preserves aim and lands on free floor in normal and slow time', () => {
  for (const slow of [false, true]) {
    const g = new Game(),
      p = g.player
    g.enemies = []
    g.actors = [p]
    for (const [kind, x, y] of [
      ['desk', 4.1, 16],
      ['pool', 15.63, 15.5],
      ['rugTable', 3.32, 6.1],
      ['bar', 17.5, 4.8],
    ]) {
      put(p, x, y)
      const obstacle = g.solid.find((r) => r.kind === kind && r.x === x)
      g.tick({ y: -1, dodge: true, slow })
      assert.ok(p.vault, kind)
      const landing = y - p.vault.distance
      advance(g, slow ? 0.57 : 0.155, { x: 1, yaw: 0, slow })
      assert.ok(p.evading && p.vault)
      assert.ok(dodgePose(p).rise > 1.2)
      assert.equal(p.yaw, 0)
      assert.equal(p.x, x)
      advance(g, slow ? 0.7 : 0.18, { slow })
      assert.equal(p.vault, null)
      assert.equal(p.y, landing)
      assert.ok(p.y < obstacle.y - obstacle.h / 2 - 0.36, kind)
      assert.ok(g.clear(p, p, true), kind)
      assert.ok(p.dodgeCool > 0)
      advance(g, 6) // Recover both abilities before the next crossing.
    }
  }
})

test('diagonal vaults follow the takeoff direction and only clear one reachable obstacle', () => {
  const g = new Game(),
    p = g.player
  g.enemies = []
  g.actors = [p]
  for (const [kind, block, canCross] of [
    ['desk', null, true],
    ['sofa', null, true],
    ['desk', rect(6, 13, 3, 0.5, 'column'), false],
    ['desk', rect(6, 13, 3, 0.5, 'sofa'), false],
  ]) {
    g.solid = [rect(6, 14.5, 4, 1, kind)]
    if (block) g.solid.push(block)
    put(p, 5, 15.6)
    p.dodgeCool = 0
    g.tick({ dodge: true, x: 1, y: -1 })
    assert.equal(!!p.vault, canCross)
    advance(g, 0.4)
    assert.ok(g.clear(p, p, true))
    if (canCross) {
      assert.ok(p.y < 13.64)
      assert.ok(Math.abs(p.x - 5 - (15.6 - p.y)) < 1e-5)
    } else assert.ok(p.y >= 15.36 - 1e-6)
  }
})

test('a long bar, a tall obstacle or no space behind a sofa keeps the player on the near side', () => {
  const g = new Game(),
    p = g.player
  g.enemies = []
  g.actors = [p]
  for (const [x, y, dx, dy] of [
    [13.5, 3.1, 1, 0],
    [2.3, 15.1, 0, -1],
    [2.3, 17.6, 0, 1],
  ]) {
    put(p, x, y)
    p.dodgeCool = 0
    g.tick({ dodge: true, x: dx, y: dy })
    assert.equal(p.vault, null)
    advance(g, 0.4)
    assert.ok(dist(p, { x, y }) < 1)
    assert.ok(g.clear(p, p, true))
  }
})

test('difficulty scales the first aimed shot and bullet time capacity without changing recharge duration', () => {
  for (const [level, capacity, delays] of [
    ['Easy', 4, { Orchestra: 1, Duet: 1.15, Revolver: 1.05 }],
    ['Medium', 3, { Orchestra: 0.7, Duet: 0.82, Revolver: 0.75 }],
    ['Hard', 2, { Orchestra: 0.4, Duet: 0.5, Revolver: 0.45 }],
  ]) {
    const game = new Game(1929, level)
    assert.equal(game.slowRemaining, capacity)
    advance(game, capacity, { slow: true })
    assert.equal(game.slowRemaining, 0)
    advance(game, 6)
    assert.equal(game.slowRemaining, capacity)
    for (const index of [0, 1, 5]) {
      const { g, e, shots } = guardDrill(index)
      g.setDifficulty(level)
      const delay = delays[e.gun]
      advance(g, delay - STEP)
      assert.equal(shots().length, 0)
      advance(g, STEP * 2)
      assert.equal(shots().length, 1)
    }
  }
})

test('on Hard a four-metre shot is lethal inside a second but leaves time to dodge or slow down', () => {
  for (const index of [0, 1, 5]) {
    for (const response of ['stand', 'dodge', 'slow']) {
      const g = new Game(1929, 'Hard'), e = g.enemies[index]
      isolate(g, e)
      put(e, 6, 12, Math.PI / 2)
      put(g.player, 6, 16)
      advance(g, 0.25)
      assert.ok(e.aim > 0 && e.aim < 1)
      for (let i = 0; i < 0.7 / STEP; i++) {
        const dodge = response === 'dodge' && !g.player.dodgeCool && e.aim >= 0.9
        g.tick({ slow: response === 'slow', dodge, x: dodge ? 1 : 0 })
      }
      assert.equal(g.player.alive, response !== 'stand', e.gun + ' / ' + response)
    }
  }
})

test('changing difficulty preserves the fraction of bullet time already spent', () => {
  const game = new Game(1929, 'Easy')
  advance(game, 3, { slow: true })
  game.setDifficulty('Medium')
  assert.ok(Math.abs(game.slowRemaining - 0.75) < 1e-8)
  game.setDifficulty('Hard')
  assert.ok(Math.abs(game.slowRemaining - 0.5) < 1e-8)
})

test('a door shot pivots the pair away, exposes the middle and leaves the panels solid', () => {
  for (const index of [2, 4]) {
    const g = new Game(),
      d = g.doors[index]
    const at = (depth, along = 0) => ({ x: d.x + (d.v ? depth : along), y: d.y + (d.v ? along : depth) })
    g.actors = [g.player]
    g.enemies = []
    for (const side of [-1, 1]) {
      const start = at(side * 2.4),
        end = at(-side * 2.4)
      Object.assign(g.player, start)
      const shot = {
        ...start,
        age: 0,
        speed: 32,
        owner: g.player,
        dir: Math.atan2(end.y - start.y, end.x - start.x),
      }
      assert.equal(g.shot(shot, 0.15), false)
      assert.ok(dist(shot, d) < 0.11)
      assert.ok(!g.clear(start, end))
      advance(g, 0.05)
      const leaf = d.panels[0]
      assert.ok(leaf.rotated)
      assert.ok(Math.abs(dist(at(0, -1.2), leaf) - 0.6) < 1e-6)
      assert.ok(!g.clear(start, leaf))
      advance(g, 0.14)
      assert.equal(d.direction, -side)
      assert.equal(d.open, 1)
      assert.ok(g.clear(start, end))
      assert.ok(!g.clear(at(-side * 0.6), at(-side * 0.6, -1.6)))
      advance(g, 2)
      assert.equal(d.open, 0)
      assert.ok(!g.clear(start, end))
    }
  }
})

test('a breach alerts the far side, then gunshots cross just the open doorway until it shuts', () => {
  const g = new Game(),
    p = g.player,
    d = g.doors[4]
  const lounge = g.enemies[0],
    billiards = g.enemies[1],
    cloakroom = g.enemies[8]
  put(p, 6, 13, -Math.PI / 2)
  g.sound(p, p)
  assert.equal(lounge.state, 'patrol')
  g.fire(p, p.yaw, d)
  g.shot(g.shots[0], 0.12)
  assert.deepEqual(lounge.goal, { x: 6, y: 10 })
  assert.equal(billiards.state, 'patrol')
  g.updateDoors(0.2)
  g.sound(p, p)
  assert.deepEqual(lounge.goal, { x: 6, y: 13 })
  assert.equal(cloakroom.state, 'patrol')
  assert.equal(billiards.state, 'patrol')
  g.updateDoors(2)
  put(p, 7, 14)
  g.sound(p, p)
  assert.deepEqual(lounge.goal, { x: 6, y: 13 })
})

test('a pursuing guard shoots a reclosed door without seeing through it', () => {
  const g = new Game(),
    e = g.enemies[1],
    d = g.doors[4]
  isolate(g, e)
  put(e, 6, 7, Math.PI / 2)
  put(g.player, 6, 14)
  g.investigate(e, g.player)
  assert.ok(!g.canSee(e))
  advance(g, 0.27)
  assert.ok(d.open > 0 && d.direction === 1)
  assert.ok(g.events.some((event) => event.type === 'impact' && event.kind === 'door'))
  assert.equal(e.ammo, 39)
  assert.ok(g.player.alive)
})

test('a reloading guard takes real cover, loses sight and comes back out after the reload', () => {
  const { g, e, shots } = guardDrill(0)
  startReload(g, e)
  assert.ok(e.refuge)
  const start = { ...e }
  advance(g, 0.95)
  assert.ok(dist(start, e) > 1)
  assert.ok(!g.clear(e, g.player))
  assert.ok(e.reload && !e.seen)
  assert.equal(shots().length, 2)
  const remembered = { ...e.goal }
  g.player.x -= 0.2
  advance(g, 0.1)
  assert.deepEqual(e.goal, remembered)
  advance(g, e.reload + 0.6)
  assert.ok(e.seen && e.aim > 0)
  assert.equal(e.refuge, null)
  assert.equal(e.ammo, 2)
})

test('a guard steps around a teammate before opening fire', () => {
  const g = new Game(),
    e = g.enemies[1],
    ally = g.enemies[0]
  g.enemies = [e, ally]
  g.actors = [g.player, e, ally]
  put(e, 6.55, 12, Math.PI / 2)
  put(ally, 6.55, 14)
  ally.stun = 2
  e.aim = 0.99
  e.seen = true
  advance(g, 0.2)
  assert.equal(e.aim, 0)
  assert.ok(Math.abs(e.x - ally.x) > 0.3)
  assert.equal(e.ammo, 40)
  advance(g, 0.9)
  assert.ok(e.ammo < 40 && ally.alive)
})

test('a pursuer can investigate across the ballroom door and get back around its open leaf', () => {
  const g = new Game(),
    e = g.enemies[11]
  isolate(g, e)
  const d = g.doors[8]
  // Use the same fixed post to test the return route for an aggressive guard.
  e.role = 'pursuer'
  d.direction = -1
  d.open = d.hold = 1
  g.updateDoors(0)
  g.sound({ x: 10, y: -6.5 }, g.player)
  assert.equal(e.state, 'investigate')
  let crossed = false
  for (let i = 0; i < 16 / STEP; i++) {
    g.tick({})
    if (roomAt(e) === 6) crossed = true
  }
  assert.ok(crossed)
  assert.equal(e.state, 'patrol')
  assert.ok(dist(e, e.path[0]) < 0.025)
  assert.equal(d.open, 0)
})

test('the first pickup prompt after throwing empty pistols offers the stunned guard’s loaded gun', () => {
  const g = new Game(), p = g.player, e = g.enemies[0]
  isolate(g, e)
  put(e, p.x, 14, Math.PI / 2)
  p.ammo = 0
  e.ammo = 1
  g.tick({ throw: true })
  for (let i = 0; i < 60 && !g.near; i++) g.tick({ y: -1 })
  assert.ok(dist(p, g.drops[0]) < 1.55 && dist(p, e) > 1.55)
  assert.equal(g.near, e)
  g.tick({ pick: true })
  assert.equal(p.gun, 'Duet')
  assert.equal(p.ammo, 1)
  assert.equal(g.drops[0].ammo, 0)
  assert.equal(g.near, null)
})

test('a loaded floor weapon wins over a closer empty drop and an empty steal in either drop order', () => {
  const g = new Game(), p = g.player, e = g.enemies[0]
  isolate(g, e)
  p.gun = null
  p.ammo = 0
  put(e, p.x + 0.4, p.y)
  e.stun = 1
  e.ammo = 0
  const empty = { x: p.x, y: p.y, id: 0, gun: 'Twins', ammo: 0 }
  const loaded = { x: p.x + 1.5, y: p.y, id: 2, gun: 'Orchestra', ammo: 3 }
  g.drops = [empty, loaded]
  assert.equal(g.pickupTarget(), loaded)
  g.drops.reverse()
  assert.equal(g.pickupTarget(), loaded)
  g.tick({ pick: true })
  assert.equal(p.weaponId, loaded.id)
  assert.equal(p.ammo, 3)
  assert.deepEqual(g.drops, [empty])
  assert.equal(e.gun, 'Duet')
  assert.equal(g.near, null)
})

test('overlapping drops favor ammo at the edge of reach but cannot be picked up through cover', () => {
  const g = new Game(), p = g.player
  p.gun = null
  const empty = { x: p.x + 1.45, y: p.y, id: 0, gun: 'Twins', ammo: 0 }
  const loaded = { x: p.x + 1.8, y: p.y, id: 2, gun: 'Orchestra', ammo: 4 }
  g.drops = [empty, loaded]
  assert.equal(g.pickupTarget(), loaded)
  g.blocks.push(rect(p.x + 1.65, p.y, 0.1, 1))
  assert.equal(g.pickupTarget(), empty)
  g.blocks.pop()
  g.drops = [loaded]
  assert.equal(g.pickupTarget(), null)
})

test('a last shot can kill the final guard after death without changing the outcome or time', () => {
  const g = new Game()
  const e = put(g.enemies[1], 6.55, 13)
  isolate(g, e)
  g.fire(g.player, -Math.PI / 2, e)
  g.fire(e, Math.PI / 2)
  g.kill(g.player, 0)
  const first = g.shots[0]
  const start = first.y
  g.afterDeath(STEP)
  assert.ok(first.y < start && e.alive)
  for (let i = 0; i < 1 / STEP; i++) g.afterDeath(STEP)
  assert.equal(g.shots.length, 0)
  assert.equal(g.status, 'dead')
  assert.equal(g.time, 0)
  assert.equal(g.fired, 1)
  assert.equal(g.hits, 1)
  assert.equal(g.drops.length, 1)
  assert.equal(g.events.filter((event) => event.type === 'blood').length, 2)
  assert.equal(g.events.filter((event) => event.type === 'impact' && event.kind === 'wall').length, 1)
  assert.equal(g.events.filter((event) => event.type === 'fire').length, 2)
})

test('guards can step clear of an open leaf while it still blocks shots and player movement', () => {
  const g = new Game()
  const d = g.doors[4]
  const e = g.enemies[0]
  isolate(g, e)
  Object.assign(d, { open: 1, direction: 1, hold: 2 })
  g.updateDoors(0)
  const leaf = d.panels[0]
  const goal = { x: 6, y: leaf.y }
  put(e, leaf.x, leaf.y)
  for (let i = 0; i < 0.6 / STEP && dist(e, goal) > 0.1; i++) g.navigate(e, goal, STEP, 2.64)
  assert.ok(dist(e, goal) <= 0.1)
  put(e, 6, 13)
  put(g.player, 4, leaf.y)
  g.movePlayer({ x: 1 }, 0.4)
  assert.ok(g.player.x < leaf.x)
  assert.ok(!g.clear(g.player, goal))
  g.shot({ x: 4, y: leaf.y, owner: g.player, dir: 0, age: 0, speed: 32 }, 0.1)
  assert.equal(g.events.at(-1).kind, 'door')
  d.open = d.hold = 0
  g.updateDoors(0)
  put(e, 6, 11)
  e.repath = 0
  for (let i = 0; i < 60; i++) g.navigate(e, { x: 6, y: 9 }, STEP, 2.64)
  assert.ok(e.y > 10.4, 'closed panels still block guards')
})

test('a retreat from the ballroom draws one pursuer and leaves the others watching the entrance', () => {
  const g = new Game(1929, 'Medium')
  const door = g.doors[8]
  const ballroom = door.rooms[1]
  g.enemies = g.enemies.filter((e) => roomAt(e) === ballroom)
  g.actors = [g.player, ...g.enemies]
  put(g.player, 10.5, -6.5)
  // Keep Rook alive long enough to see what happens after the first guard falls.
  g.shot = () => false
  let crossed = 0
  for (let i = 0; i < 6 / STEP; i++) {
    if (i === 60 || i === 142 || i === 202) g.sound(g.player, g.player)
    g.tick(i < 68 ? { x: 1 } : i < 148 ? { x: -1 } : i < 205 ? { y: 1 } : {})
    if (i === 67) assert.equal(roomAt(g.player), ballroom)
    for (const e of g.enemies) {
      if (!e.alive || roomAt(e) === ballroom) continue
      assert.equal(e.role, 'pursuer')
      crossed++
      g.kill(e, 0)
    }
  }
  assert.equal(crossed, 1)
  const defenders = g.enemies.filter((e) => e.alive)
  assert.equal(defenders.length, 3)
  for (const e of defenders) {
    assert.equal(e.state, 'defend')
    assert.equal(e.entrance, door)
    assert.ok(dist(e, door) > 2)
    assert.ok(Math.cos(e.yaw - Math.atan2(door.y - e.y, door.x - e.x)) > 0.99)
  }
  advance(g, 6)
  assert.ok(defenders.every((e) => e.state === 'patrol'))
})

test('Nell hides behind ballroom cover, peeks out and fires only when she can see Rook again', () => {
  const g = new Game()
  const e = g.enemies[11]
  isolate(g, e)
  const door = g.doors[8]
  Object.assign(door, { direction: -1, open: 1, hold: 1 })
  g.updateDoors(0)
  g.sound({ x: 10, y: -6.5 }, g.player)
  advance(g, 1.4)
  const tall = g.solid.filter((b) => b.tall)
  assert.equal(e.role, 'ambush')
  assert.ok(!g.clear(e, door, false, tall))
  // More gunfire should keep her alert without resetting the peek timer.
  g.sound(door, g.player)
  advance(g, 1.4)
  assert.ok(g.clear(e, door, false, tall))
  assert.equal(e.ammo, 2)
  assert.equal(e.aim, 0)
  put(g.player, 13.7, -5.8)
  advance(g, 0.55)
  assert.ok(e.seen)
  assert.equal(e.ammo, 1)
})
