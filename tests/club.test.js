import assert from 'node:assert/strict'
import test from 'node:test'
import { speakeasy } from '../src/speakeasy.js'
import { Game, STEP, dist, hitBox } from '../src/sim.js'

function assertRoute(g, from, target) {
  for (const point of g.route(from, target)) {
    assert.ok(g.clear(from, point, true), 'blocked path to guard ' + target.id)
    from = point
  }
}

test('all three Bluebird entrances are quiet and reach every guard without breaking the shelf', () => {
  for (const [entrance, spawn] of Object.entries(speakeasy.entrances)) {
    const g = new Game(1929, 'Hard', speakeasy, entrance)
    assert.deepEqual([g.player.x, g.player.y], spawn)
    assert.ok(g.clear(g.player, g.player, true))
    for (const e of g.enemies) assertRoute(g, g.player, e)
    for (let i = 0; i < 3 / STEP; i++) g.tick({})
    assert.equal(g.status, 'playing')
    assert.equal(g.panic, false)
    assert.ok(g.enemies.every((e) => e.state === 'patrol'))
  }
})

test('the band and guests have clear exit paths and every Speakeasy patrol completes its circuit', () => {
  const g = new Game(1929, 'Hard', speakeasy)
  for (const person of speakeasy.civilians) {
    let from = person
    for (const [x, y] of person.escape) {
      const to = { x, y }
      assert.ok(g.clear(from, to, true), 'blocked escape for ' + person.role)
      from = to
    }
  }
  for (const e of g.enemies)
    for (const point of e.path) assert.ok(g.clear(point, point, true), 'blocked waypoint for guard ' + e.id)
  const legs = g.enemies.map(() => new Set())
  for (let i = 0; i < 36 / STEP; i++) {
    g.tick({})
    g.enemies.forEach((e, j) => {
      assert.equal(speakeasy.roomAt(e), speakeasy.roomAt(e.path[0]))
      legs[j].add(e.leg)
    })
  }
  g.enemies.forEach((e, j) => assert.equal(legs[j].size, e.path.length, 'guard ' + e.id))
})

test('shooting the bookcase opens a shortcut through the distillery doors', () => {
  const g = new Game(1929, 'Medium', speakeasy)
  const shelf = g.solid.find((r) => r.secret)
  const start = { x: shelf.x, y: shelf.y + 1.8 }
  const target = { x: shelf.x, y: shelf.y - 2.47 }
  assert.ok(!g.clear(start, target, true))
  // Leave the room empty so this real shot hits only the case.
  for (const e of g.enemies) e.alive = false
  Object.assign(g.player, start)
  g.fire(g.player, -Math.PI / 2, shelf)
  for (let i = 0; i < 0.2 / STEP; i++) g.advanceShots(STEP)
  assert.ok(g.clear(start, target, true))
  assert.ok(g.events.some((e) => e.type === 'smash' && e.secret))
  for (let i = 0; i < 1.16 / STEP; i++) {
    g.updateDoors(STEP)
    g.movePlayer({ y: -1 }, STEP)
  }
  assert.equal(speakeasy.rooms[speakeasy.roomAt(g.player)].name, 'Distillery')
  assert.ok(!new Game(1929, 'Medium', speakeasy).clear(start, target, true))
})

test('clear the Bluebird from the front via the supper room, gallery and service court', () => {
  const goals = [
    [24, 29.5],
    [12, 29.5],
    [11.6, 31],
    [6.5, 31],
    [6.5, 25.5],
    [6.5, 21.2],
    [4, 20],
    [4, 16.8],
    [2.17, 16.6],
    [2.17, 12.8],
    [4, 12.8],
    [4, 6.5],
    [4.5, 3.7],
    [5, 2.72],
    [11.1, 2.7],
    [11.2, 4],
    [17.85, 4],
    [17.85, 11.7],
    [17.85, 14.7],
    [23.31, 14.7],
    [26.2, 15.5],
    [30.42, 15.5],
    [34.3, 15.5],
    [41.5, 15.5],
    [41.5, 23.3],
    [41.5, 28.6],
    [45.6, 29.5],
    [51, 29.5],
    [51, 23.7],
    [51, 5],
    [46.6, 5],
    [46.6, 2.4],
    // Sweep behind the stills for guards who held the distillery.
    [36, 2.3],
    [36, 5.6],
    [36, 7.35],
  ]

  const g = new Game(1929, 'Medium', speakeasy)
  const p = g.player
  const visited = new Set()
  let i = 0
  for (let t = 0; t < 6500 && g.status === 'playing'; t++) {
    const [x, y] = goals[i] ?? [p.x, p.y]
    const len = Math.hypot(x - p.x, y - p.y)
    if (len < 0.13 && i < goals.length) {
      i++
      continue
    }
    const target = g.enemies
      .filter((e) => e.alive && g.clear(p, e) && dist(p, e) < 11)
      .sort((a, b) => dist(p, a) - dist(p, b))[0]
    g.tick({
      x: (x - p.x) / (len || 1),
      y: (y - p.y) / (len || 1),
      dodge: !p.dodgeCool && g.shots.some((s) => s.owner.id && dist(s, p) < 2.4),
      pick: g.near?.ammo > p.ammo && g.near.ammo > 1,
      fire: !!target && !p.cool,
      target,
      yaw: target ? Math.atan2(target.y - p.y, target.x - p.x) : p.yaw,
    })
    visited.add(speakeasy.roomAt(p))
  }
  assert.equal(g.status, 'won')
  assert.equal(visited.size, speakeasy.rooms.length)
  assert.equal(g.enemies.filter((e) => !e.alive).length, 29)
  assert.ok(g.events.some((e) => e.type === 'equip'))
})

test('every guest and musician passes through the main room and leaves under the front canopy', () => {
  const g = new Game(1929, 'Medium', speakeasy)
  g.fire(g.player, -Math.PI / 2)
  const crossed = new Set()
  for (let i = 0; i < 9 / STEP; i++) {
    g.updateDoors(STEP)
    speakeasy.tick(g, STEP)
    for (const c of g.civilians) {
      if (!c.alive) continue
      if (speakeasy.roomAt(c) === 0) crossed.add(c)
      assert.ok(!g.panels.some((leaf) => hitBox(c, c, leaf, 0.3) <= 1), 'ran through a door panel')
    }
  }
  assert.equal(crossed.size, speakeasy.civilians.length)
  for (const c of g.civilians) {
    assert.ok(!c.alive && c.y > speakeasy.bounds.bottom)
    assert.ok(Math.abs(c.x - speakeasy.entrances.front[0]) < 2)
    assert.ok(!g.actors.includes(c))
  }
  assert.ok(g.doors.every((d) => !d.open))
  const retry = new Game(1929, 'Medium', speakeasy)
  assert.ok(retry.civilians.every((c, i) => c.alive && !c.leg && !dist(c, speakeasy.civilians[i])))
})
